'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS, pieza 1. Las rutas del EQUIPO DE SGN (/api/admin/notes*) de la pantalla «Notas» (Admin-Notas.html, grupo UMBRAL).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endNotesRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Notas» (saas-notes) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque
//     la pantalla ya la enseñe bloqueada). Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 abrir o cerrar «Notas»; tabla::a1 abrir o cerrar «Compartir notas» (2026-12-19; apagado de fábrica: mientras esté cerrado nadie ve notas de otra persona). Lo nuevo va al final. (Notas NO tiene topes: Daniel, 2026-12-18.)
//   · Lo único que el equipo ve es un AGREGADO ANÓNIMO por mes (cuántas personas empezaron a usarlo, cuántas notas y cuántas categorías); jamás qué persona, qué nota ni qué texto.
//   · Sin topes de cantidad: el precio y cualquier límite comercial los define Daniel (no hay planes ni precios aquí).
//   · Toda acción queda en el historial de su tabla (notas-mi-cartera).
// ---------------------------------------------------------------------------
const ITEM = 'saas-notes';
const TABLE_KEY = 'notas-mi-cartera';
const LEAVES = { toggle: 'tabla::a0', share: 'tabla::a1' };
const MESSAGES = {
    ENABLED: 'Elige si «Notas» queda abierto o cerrado.', SHARE_ENABLED: 'Elige si «Compartir notas» queda abierto o cerrado.', FORBIDDEN: 'No tienes permiso para hacer esto.',
};

module.exports = function registerEndNotesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endNotes: notes, endNotesShare: share } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Notas.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.' });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    // Solo conteos: ni una persona, ni una nota, ni un texto
    const full = (req) => { const agg = notes.aggregate(); return { enabled: notes.isEnabled(), shareEnabled: !!(share && share.isEnabled()), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), total: agg.total, months: agg.months }; };

    app.get('/api/admin/notes', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        return res.json(full(req));
    });
    // El interruptor global (apagado por omisión): queda en el historial de la tabla
    app.put('/api/admin/notes/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        const before = notes.isEnabled();
        const after = before === wanted ? before : notes.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-notes-switch', 'Notas', 'main.notesFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ enabled: after });
    });
    // El interruptor global «Compartir notas» (apagado por omisión): sin él ninguna persona ve notas de otra. Queda en el historial de la tabla.
    app.put('/api/admin/notes/share-switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'share')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'SHARE_ENABLED');
        const before = share.isEnabled();
        const after = before === wanted ? before : share.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-notes-share-switch', 'Notas', 'main.notesFieldShareSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ shareEnabled: after });
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/notes', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[notas] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
module.exports.TABLE_KEY = TABLE_KEY;
