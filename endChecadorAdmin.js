'use strict';
// ---------------------------------------------------------------------------
// CHECADOR (Daniel, 2026-12-22). Las rutas del EQUIPO DE SGN (/api/admin/checador*) del interruptor global «Checador» (Admin-Checador.html, grupo UMBRAL). server.js las registra con UNA llamada.
// Las rutas del negocio (RH › Checador, Mi checador) viven en endChecadorRoutes.js y las de la persona (Umbral) en endChecadorPersonRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Checador» (saas-checador) en el árbol de Equipo SaaS; el administrador principal siempre. La acción pide SU hoja (tabla::a0, abrir o cerrar); el servidor la revisa aunque la pantalla
//     ya la enseñe bloqueada. Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · ABRIR exige la llave de cifrado (CHECADOR_ENC_KEY) buena en el servidor: sin ella no se abre (409). Cerrar siempre se puede. Nace CERRADO.
//   · El equipo solo ve CONTEOS (checadas, lugares, turnos, solicitudes); jamás una persona, un negocio, una hora ni una ubicación. Toda acción queda en el historial de su tabla (checador-saas).
// ---------------------------------------------------------------------------
const ITEM = 'saas-checador';
const TABLE_KEY = 'checador-saas';
const LEAVES = { toggle: 'tabla::a0' };
const MESSAGES = {
    ENABLED: 'Elige si «Checador» queda abierto o cerrado.', FORBIDDEN: 'No tienes permiso para hacer esto.',
    CHK_KEY_MISSING: 'No se puede abrir: falta la llave de cifrado (CHECADOR_ENC_KEY). Ponla en el servidor y vuelve a intentar.',
    CHK_KEY_BAD: 'No se puede abrir: la llave de cifrado (CHECADOR_ENC_KEY) no sirve. Debe ser de 32 bytes en base64.',
};

module.exports = function registerEndChecadorAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endChecador: chk } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const keyCode = () => (chk.cryptoState() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING');
    const full = (req) => ({ enabled: chk.isEnabled(), keyReady: chk.cryptoReady(), keyState: chk.cryptoState(), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), total: chk.aggregate() });

    app.get('/api/admin/checador', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Checador.' });
        noStore(res);
        return res.json(full(req));
    });
    // El interruptor global (cerrado por omisión): queda en el historial de la tabla
    app.put('/api/admin/checador/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Checador.' });
        if (!can(req, 'toggle')) return res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return res.status(400).json({ code: 'ENABLED', message: MESSAGES.ENABLED });
        if (wanted && !chk.cryptoReady()) { const code = keyCode(); return res.status(409).json({ code, message: MESSAGES[code] }); }
        const before = chk.isEnabled();
        const after = before === wanted ? before : chk.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'chk-switch', 'Checador', 'main.checadorFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ enabled: after });
    });
    app.use('/api/admin/checador', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[checador] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
