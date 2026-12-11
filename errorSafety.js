'use strict';
// ---- Red de seguridad contra errores (revisión de seguridad, 2026-12-10) -------------------------------------------------------------------------------------------
// Causa raíz de varios hallazgos: Express 4 NO atrapa las promesas rechazadas de los manejadores `async`, y el proceso no tenía ni `unhandledRejection` ni un manejador de errores
// final. Un solo POST mal formado (un usuario que es número, una exportación con una columna vacía, un Excel corrupto…) dejaba un rechazo sin atender y Node (>= 20) cerraba el
// proceso ENTERO: se caían todos los clientes hasta que Railway lo reiniciaba, y repetido desde internet lo dejaba caído.
//  1) installAsyncSafety(app): todo manejador de app.get/post/put/patch/delete/all que devuelva una promesa rechazada manda el error a next(err) (en vez de quedar sin atender).
//  2) errorMiddleware: el manejador de errores final. Responde JSON genérico (400/413/415 para lo que el cliente mandó mal, 500 para el resto), SIN pila ni detalle interno, y anota en
//     el registro una sola línea («método ruta código mensaje corto»): nunca cuerpos, cabeceras, cookies, tokens ni direcciones con llaves.
//  3) installProcessGuards(): un rechazo sin atender (de algo que no pasó por una ruta) se anota y el proceso SIGUE; un error fatal se anota y se sale (Railway reinicia limpio).
// Nada de esto cambia lo que hace una ruta que funciona: solo lo que pasaba cuando fallaba.

const MESSAGES = {
    BAD_REQUEST: 'La solicitud no es válida.',
    TOO_LARGE: 'Lo que enviaste es demasiado grande.',
    UNSUPPORTED: 'El tipo de contenido enviado no es compatible.',
    SERVER_ERROR: 'Algo salió mal en el servidor. Intenta de nuevo.',
};

// Una línea corta y sin datos: sin saltos de línea, y lo que parece una llave, token o contraseña larga queda tapado.
function scrub(text, max = 160) {
    return String(text === undefined || text === null ? '' : text)
        .replace(/\s+/g, ' ')
        .replace(/[A-Za-z0-9+/=_-]{24,}/g, '[…]')
        .slice(0, max);
}
// Nombre del error, mensaje corto y el primer lugar del código donde pasó (solo para el registro del servidor, nunca para la respuesta).
function describe(err) {
    if (!err || typeof err !== 'object') return scrub(err);
    const frame = typeof err.stack === 'string' ? (err.stack.split('\n').slice(1).find((l) => /^\s*at /.test(l)) || '').trim() : '';
    return `${scrub(err.name || 'Error', 40)}: ${scrub(err.message)}${frame ? ` @ ${scrub(frame, 200)}` : ''}`;
}

// El estado HTTP de un error: los de cliente que ya traen su estado (body-parser: JSON mal formado, cuerpo demasiado grande…) se respetan; todo lo demás es 500.
function statusOf(err) {
    const raw = err && (err.status || err.statusCode);
    const n = Number(raw);
    return Number.isInteger(n) && n >= 400 && n <= 499 ? n : 500;
}
function codeOf(status) {
    if (status === 413) return 'TOO_LARGE';
    if (status === 415) return 'UNSUPPORTED';
    if (status >= 400 && status <= 499) return 'BAD_REQUEST';
    return 'SERVER_ERROR';
}

// Máximo 30 líneas por minuto en el registro (un atacante no puede inundarlo), con una línea de resumen del minuto siguiente.
let logWindowAt = 0;
let logWindowLines = 0;
let logWindowHidden = 0;
function logLine(line) {
    const now = Date.now();
    if (now - logWindowAt >= 60 * 1000) {
        if (logWindowHidden) console.error(`[error] … ${logWindowHidden} errores más en el último minuto (no se anotan uno por uno)`);
        logWindowAt = now;
        logWindowLines = 0;
        logWindowHidden = 0;
    }
    if (logWindowLines >= 30) { logWindowHidden += 1; return; }
    logWindowLines += 1;
    console.error(line);
}

function routeLabel(req) {
    if (req && req.route && typeof req.route.path === 'string') return `${req.baseUrl || ''}${req.route.path}`.slice(0, 120);
    return '(sin ruta)';
}

// Express reconoce un manejador de errores por tener EXACTAMENTE 4 parámetros: no se les quita ninguno.
function errorMiddleware(err, req, res, next) {
    const status = statusOf(err);
    // el cliente que se desconecta a medias no es un error del servidor
    if (!(err && err.type === 'request.aborted')) {
        const what = err && err.type ? `${err.name || 'Error'}: ${scrub(err.type, 60)}` : describe(err);
        logLine(`[error] ${scrub(req && req.method, 8)} ${routeLabel(req)} ${status} ${what}`);
    }
    if (res.headersSent) {
        // ya se respondió completa: no hay nada que decirle al cliente; a medias (una descarga): se corta la conexión para que no la dé por buena
        if (!res.writableEnded) res.destroy();
        return undefined;
    }
    const code = codeOf(status);
    return res.status(status).json({ code, message: MESSAGES[code] });
}

// Envuelve un manejador: si devuelve una promesa que se rechaza, el error va a next(err). Los manejadores de error (4 parámetros) se dejan tal cual.
function wrapHandler(fn) {
    if (typeof fn !== 'function' || fn.length >= 4) return fn;
    const wrapped = function wrappedHandler(req, res, next) {
        const result = fn.call(this, req, res, next);
        if (result && typeof result.then === 'function') {
            result.then(undefined, (err) => next(err instanceof Error ? err : new Error(scrub(err) || 'rechazo sin detalle')));
        }
    };
    try { Object.defineProperty(wrapped, 'name', { value: fn.name, configurable: true }); } catch { /* el nombre solo sirve para depurar */ }
    return wrapped;
}

function installAsyncSafety(app) {
    ['get', 'post', 'put', 'patch', 'delete', 'all'].forEach((method) => {
        const original = app[method].bind(app);
        app[method] = function patchedRoute(...args) {
            // app.get('ajuste') con un solo argumento lee un ajuste de Express: no registra ninguna ruta
            if (method === 'get' && args.length === 1) return original(...args);
            return original(...args.map((arg) => (Array.isArray(arg) ? arg.map(wrapHandler) : wrapHandler(arg))));
        };
    });
}

let guardsInstalled = false;
function installProcessGuards() {
    if (guardsInstalled) return;
    guardsInstalled = true;
    process.on('unhandledRejection', (reason) => {
        console.error(`[unhandledRejection] ${describe(reason)}`);
    });
    process.on('uncaughtException', (err) => {
        console.error(`[uncaughtException] ${describe(err)}`);
        process.exit(1);
    });
}

module.exports = { installAsyncSafety, installProcessGuards, errorMiddleware, wrapHandler, scrub, describe, statusOf, MESSAGES };
