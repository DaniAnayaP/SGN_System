'use strict';
// ---------------------------------------------------------------------------
// MERCADITO (Daniel, 2026-12-22). Las rutas del EQUIPO DE SGN (/api/admin/mercadito*) de la pantalla «Mercadito» (Admin-Mercadito.html, grupo UMBRAL). server.js las registra con UNA llamada.
//   · Ver la pantalla = tener cualquier hoja de «Mercadito» (saas-mercadito) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja; el servidor la revisa aunque la pantalla ya la
//     enseñe bloqueada: tabla::a0 abrir o cerrar el servicio (cerrado de fábrica) y tabla::a1 cambiar los ajustes. Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Abrir NO necesita ninguna llave: no se guarda nada secreto. Cerrar siempre se puede. El precio, el plan y el mes de prueba se capturan en «Cobro del servicio» (Admin-Cobro.html?servicio=mercadito).
//   · SGN nunca guarda tarjetas ni mueve dinero. Esta pantalla no muestra personas, publicaciones ni nombres: solo el estado del servicio y los ajustes de SGN.
//   · Toda acción queda en el historial de su tabla (mercadito-saas), una línea por ajuste que de verdad cambió.
// ---------------------------------------------------------------------------
const ITEM = 'saas-mercadito';
const TABLE_KEY = 'mercadito-saas';
const LEAVES = { toggle: 'tabla::a0', settings: 'tabla::a1' };
const MESSAGES = {
    ENABLED: 'Elige si «Mercadito» queda abierto o cerrado.', FORBIDDEN: 'No tienes permiso para hacer esto.',
    FIELDS: 'No se pudo guardar: llegó algo que Mercadito no conoce.', MAX_ITEMS: 'El tope de «muchas cosas» debe ser un número entero de 2 a 9999, o dejarlo vacío.',
    CONSTANT_REPEATS: 'Las repeticiones para «siempre lo mismo» deben ser un número entero de 2 a 99, o dejarlo vacío.', VALIDITY_DAYS: 'La vigencia debe ser un número entero de 1 a 365 días, o dejarla vacía.',
    FORBIDDEN_LIST: 'La lista de artículos no permitidos admite hasta 60 líneas de hasta 60 letras cada una.',
};
const FIELD_LABEL = { maxItems: ['mkt-max-items', 'Tope de «muchas cosas»', 'main.mercaditoFieldMaxItems'], constantRepeats: ['mkt-constant-repeats', 'Repeticiones para «siempre lo mismo»', 'main.mercaditoFieldConstantRepeats'], validityDays: ['mkt-validity-days', 'Vigencia de una publicación (días)', 'main.mercaditoFieldValidityDays'], forbidden: ['mkt-forbidden', 'Artículos no permitidos', 'main.mercaditoFieldForbidden'] };

module.exports = function registerEndMercaditoAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endMercadito: mkt } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Mercadito.' });
    const full = (req) => ({
        enabled: mkt.isEnabled(), settings: mkt.get(), limits: mkt.LIMITS,
        suggestions: { validityDays: mkt.SUGGESTED_VALIDITY_DAYS, forbidden: mkt.SUGGESTED_FORBIDDEN },
        can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])),
    });
    const text = (key, v) => {
        if (key === 'forbidden') { const n = mkt.linesOf(v).length; return n ? `${n}: ${mkt.linesOf(v).join(' · ')}`.slice(0, 280) : 'Vacía'; }
        return v === null || v === undefined || v === '' ? 'Sin definir' : String(v);
    };

    app.get('/api/admin/mercadito', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        return res.json(full(req));
    });
    // El interruptor global (cerrado de fábrica): queda en el historial de la tabla
    app.put('/api/admin/mercadito/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return res.status(400).json({ code: 'ENABLED', message: MESSAGES.ENABLED });
        const before = mkt.isEnabled();
        const after = before === wanted ? before : mkt.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mkt-switch', 'Mercadito', 'main.mercaditoFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ enabled: after });
    });
    // Los ajustes de SGN (todos empiezan sin definir): una línea de historial por cada ajuste que de verdad cambió
    app.put('/api/admin/mercadito/settings', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'settings')) return res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
        const read = mkt.readInput(req.body);
        if (read.error) return res.status(400).json({ code: read.error, message: MESSAGES[read.error] || MESSAGES.FIELDS });
        const by = (req.user && (req.user.email || req.user.username || req.user.sub)) || '';
        const out = mkt.update(read.value, by);
        for (const c of out.changes) {
            const [recordId, label, fieldKey] = FIELD_LABEL[c.key];
            logSaasChange(req, TABLE_KEY, recordId, label, fieldKey, text(c.key, c.before), text(c.key, c.after), 'update');
        }
        noStore(res);
        return res.json({ settings: out.settings, changed: out.changes.map((c) => c.key) });
    });
    app.use('/api/admin/mercadito', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[mercadito] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
