'use strict';
// ---------------------------------------------------------------------------
// MENSAJES SALIENTES POR WHATSAPP (ADAPTADOR GENÉRICO). Lo usa «Facturas para personas» (pieza 6: pedir la factura por WhatsApp, enviado por SGN) y cualquier servicio futuro que necesite mandar un mensaje a un
// comercio. Es lo ÚNICO que sabría hablar con un proveedor de mensajes (WhatsApp Business u otro); el resto del sistema solo llama a `send(message)`.
// HOY NO HAY PROVEEDOR: SGN no contrató ninguno y ESTE archivo NO crea cuentas, llaves ni conexiones con nadie. Mismo estilo que endVerifyTransport.js (verificación del celular) y endMailAdapter.js (correo).
//
//   · MSG_TRANSPORT sin definir o =none  → NO HAY PROVEEDOR (lo de fábrica): `status().configured` es false y `send()` contesta { ok:false, code:'MSG_OFF' } sin tocar la red.
//   · MSG_TRANSPORT=test                  → SOLO PARA PRUEBAS. No manda nada a nadie: guarda el mensaje en memoria y, si existe MSG_TEST_OUTBOX_FILE, en ese archivo (una línea JSON por mensaje) para que una prueba lo lea.
//                                           Se niega a existir con NODE_ENV=production o con variables de Railway (RAILWAY_*), y exige NODE_ENV=test o MSG_TEST_TRANSPORT=1.
//                                           Un número que termina en 0000 simula un fallo definitivo del proveedor; uno que termina en 0001, un fallo temporal (vale reintentar).
//   · MSG_TRANSPORT=<nombre>              → un proveedor real, cuando exista: un archivo `msgProviders/<nombre>.js` que exporte `create(env)` y devuelva `{ send({ to, template, vars, text, lang, ref }) }` (async; lanza un error con
//                                           `code` si falla). Las llaves del proveedor van en variables de entorno que ESE archivo lee (nunca en el código ni en la base). Si el archivo no existe, se trata como «sin proveedor».
//                                           [POR CONFIRMAR con el proveedor] WhatsApp exige plantillas de mensaje aprobadas para el primer mensaje a un comercio: los nombres sugeridos viven en endInvoicesWaTemplate.js.
// Reglas de este archivo: nunca lanza; las respuestas JAMÁS llevan el número de destino, el cuerpo ni el texto del error del proveedor (pueden traer datos): solo un CÓDIGO corto y si vale la pena reintentar.
// Nada de lo que pasa por aquí se escribe en bitácoras.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');

const NAME_RE = /^[a-z][a-z0-9-]{1,23}$/;
const CODE_RE = /^[A-Z][A-Z0-9_]{1,23}$/;
// El número de destino: solo dígitos, con la clave del país (E.164 sin el +), de 8 a 15 dígitos. Nada de espacios, letras ni símbolos.
const PHONE_RE = /^\d{8,15}$/;
const isPhone = (value) => typeof value === 'string' && PHONE_RE.test(value);
// Lo que escribe una persona (con +, espacios, guiones o paréntesis) → solo dígitos, o '' si no sirve. Un número de 10 dígitos se toma como de México y se le pone el 52 (sugerencia mía*).
function normalizePhone(raw, { defaultCountry = '52' } = {}) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s || s.length > 30 || /[^\d\s().+-]/.test(s)) return '';
    const digits = s.replace(/\D/g, '');
    const full = digits.length === 10 ? `${defaultCountry}${digits}` : digits;
    return isPhone(full) ? full : '';
}
const maskPhone = (digits) => (isPhone(digits) ? `${digits.slice(0, Math.min(4, digits.length - 4))}***${digits.slice(-2)}` : '');

const coded = (code, retry) => Object.assign(new Error(code), { code, retry: !!retry });
const looksLikeProduction = (env) => String(env.NODE_ENV || '').toLowerCase() === 'production' || Object.keys(env).some((k) => /^RAILWAY_/i.test(k));

function createNone() { return { name: 'none', ready: false, testOnly: false, async send() { throw coded('MSG_OFF', false); } }; }

function createTest(env) {
    if (looksLikeProduction(env)) throw new Error('El transporte de prueba de los mensajes NO puede usarse en producción (MSG_TRANSPORT=test). Quítalo de las variables.');
    if (String(env.NODE_ENV || '').toLowerCase() !== 'test' && env.MSG_TEST_TRANSPORT !== '1') throw new Error('El transporte de prueba de los mensajes solo se permite con NODE_ENV=test o MSG_TEST_TRANSPORT=1.');
    const outbox = [];
    const file = env.MSG_TEST_OUTBOX_FILE ? path.resolve(String(env.MSG_TEST_OUTBOX_FILE)) : '';
    return {
        name: 'test', ready: true, testOnly: true, outbox,
        async send({ to, template, vars, text, lang, ref }) {
            const tail = String(to || '');
            if (tail.endsWith('0000')) throw coded('REJECTED', false);
            if (tail.endsWith('0001')) throw coded('TEMP', true);
            const entry = { to: tail, template: String(template || ''), vars: Array.isArray(vars) ? vars.map(String) : [], text: String(text || ''), lang: lang === 'en' ? 'en' : 'es', ref: String(ref || ''), at: new Date().toISOString() };
            outbox.push(entry); if (outbox.length > 200) outbox.shift();
            if (file) fs.appendFileSync(file, `${JSON.stringify(entry)}\n`);
            return { id: `test-${outbox.length}` };
        },
    };
}

function createNamed(name, env) {
    if (!NAME_RE.test(name)) return { ...createNone(), invalid: true };
    let mod = null;
    try { mod = require(path.join(__dirname, 'msgProviders', name)); } catch { mod = null; }
    if (!mod || typeof mod.create !== 'function') return { ...createNone(), name, missing: true };
    let impl = null;
    try { impl = mod.create(env); } catch { impl = null; }
    if (!impl || typeof impl.send !== 'function') return { ...createNone(), name, missing: true };
    return { name, ready: true, testOnly: false, async send(m) { return impl.send(m); } };
}

// El transporte se arma según las variables en el momento de usarlo (barato; así un cambio de variables no obliga a reiniciar las pruebas)
function transportFor(env = process.env) {
    const name = String(env.MSG_TRANSPORT || 'none').trim().toLowerCase();
    if (!name || name === 'none') return createNone();
    if (name === 'test') { try { return createTest(env); } catch { return { ...createNone(), name: 'test', refused: true }; } }
    return createNamed(name, env);
}
const testTransports = new Map(); // el de prueba guarda su buzón: se reutiliza por archivo para que una prueba lo pueda leer
function transport(env = process.env) {
    if (String(env.MSG_TRANSPORT || '').trim().toLowerCase() !== 'test') return transportFor(env);
    const key = String(env.MSG_TEST_OUTBOX_FILE || '');
    if (testTransports.has(key)) return testTransports.get(key);
    const made = transportFor(env);
    if (made.ready) testTransports.set(key, made); // solo se recuerda el que sí quedó listo: uno rechazado se vuelve a revisar con las variables de ese momento
    return made;
}

// Solo lo que se puede decir sin riesgo: si hay proveedor listo y cuál variable falta (por NOMBRE; nunca un valor)
function status(env = process.env) {
    const t = transport(env);
    return { configured: !!t.ready, testOnly: !!t.testOnly, missing: t.ready ? [] : ['MSG_TRANSPORT'] };
}

// message: { to (dígitos), template, vars[], text, lang, ref }. Devuelve { ok:true, id } o { ok:false, code, retry }. NO lanza.
async function send(message, env = process.env) {
    const t = transport(env);
    if (!t.ready) return { ok: false, code: 'MSG_OFF', retry: false };
    const m = message || {};
    if (!isPhone(m.to)) return { ok: false, code: 'BAD_PHONE', retry: false };
    try {
        const out = await t.send({ to: m.to, template: String(m.template || ''), vars: Array.isArray(m.vars) ? m.vars.map((v) => String(v)) : [], text: String(m.text || ''), lang: m.lang === 'en' ? 'en' : 'es', ref: String(m.ref || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 40) });
        return { ok: true, id: String((out && out.id) || '') };
    } catch (err) {
        const code = err && typeof err.code === 'string' && CODE_RE.test(err.code) ? err.code : 'ERROR';
        return { ok: false, code, retry: err && typeof err.retry === 'boolean' ? err.retry : code !== 'REJECTED' && code !== 'MSG_OFF' };
    }
}

module.exports = { status, send, isPhone, normalizePhone, maskPhone, transport };
