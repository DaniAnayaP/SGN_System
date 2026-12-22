'use strict';
// ---------------------------------------------------------------------------
// REGISTRO DEL SISTEMA de SGN (Daniel, 2026-12-22; maqueta «Registro del sistema»): la matriz de todo lo construido y lo que falta, con su % de avance.
// En Configuración SaaS › «Desarrollo Web»; una sola hoja en el árbol de Equipo SaaS: saas-dev-registry. Los datos y las reglas del avance viven en endDevRegistryDb.js. PIEZA 1: filas por parte del sistema.
//
//   GET    /api/admin/dev-registry              → { can:{edit,deactivate}, rows:[…], summary:{general,total,inactive,ready,build,test,on,groups:[…]}, limits }
//   GET    /api/admin/dev-registry/:id          → { row, can }
//   POST   /api/admin/dev-registry              → crea una fila                                             «Crear y editar filas del registro» (a0)
//   PUT    /api/admin/dev-registry/:id          → cambia sus textos y sus cinco medidas                     «Crear y editar filas del registro» (a0)
//   POST   /api/admin/dev-registry/:id/active   → { active:boolean } desactiva o reactiva la fila           «Desactivar y reactivar filas» (a1)
//
//   · NO hay ruta para borrar: una fila nunca se elimina (se desactiva y deja de contar en el avance). Es un registro interno de trabajo, NO un documento legal.
//   · Ver la pantalla = tener cualquier hoja de «saas-dev-registry» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0, a1 y a2 (comentar y dejar el acuerdo). Lo nuevo va al final.
//   · Todo cambio queda en el historial de su tabla (registro-sistema).
// ---------------------------------------------------------------------------
const TABLE_KEY = 'registro-sistema';
const ITEM = 'saas-dev-registry';
const LEAVES = { edit: 'tabla::a0', deactivate: 'tabla::a1', comment: 'tabla::a2' }; // a2 «Comentar y dejar el acuerdo» (PIEZA 3): lo exige endDevNotesAdmin.js
const MESSAGES = {
    NOT_FOUND: 'Esa fila ya no existe.',
    GROUP: 'Escribe la parte del sistema (hasta 90 letras, sin números largos).',
    ROUTE: 'Escribe la ruta: dónde se encuentra (hasta 140 letras, sin números largos).',
    MISSING: 'Lo que falta debe tener hasta 200 letras y no llevar números largos.',
    MEASURE: 'Cada medida es «Listo», «A medias», «Falta» o «No aplica».',
    LIMIT: 'Ya hay el máximo de filas guardadas.',
    STATUS: 'La fila ya estaba así.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, LIMIT: 409, STATUS: 409 };
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
// Cómo se lee una medida en el historial: «Listo», «A medias», «Falta», «No aplica» o su porcentaje
const measureText = (v) => (v === null || v === undefined ? 'No aplica' : v >= 1 ? 'Listo' : v === 0.5 ? 'A medias' : v === 0 ? 'Falta' : `${Math.round(v * 100)} %`);
// Cada dato que puede cambiar: [llave del nombre de su columna en el historial, cómo se ve su valor]
const FIELD_LOG = [
    ['main.devFieldGroup', (r) => clip(r.group)],
    ['main.devFieldRoute', (r) => clip(r.route)],
    ['main.devFieldWeb', (r) => measureText(r.web)],
    ['main.devFieldApp1', (r) => measureText(r.app1)],
    ['main.devFieldApp2', (r) => measureText(r.app2)],
    ['main.devFieldTested', (r) => measureText(r.tested)],
    ['main.devFieldOn', (r) => measureText(r.on)],
    ['main.devFieldMissing', (r) => clip(r.missing)],
];

module.exports = function registerEndDevRegistryAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endDevRegistry: store } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(240);
    const writeLimiter = limiter(120);

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const canAll = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (req, res) => { if (!hasScreen(req)) { fail(res, 'FORBIDDEN', 403); return false; } return true; };
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const labelOf = (r) => clip(r.route).slice(0, 60);
    const logDiff = (req, before, after) => {
        for (const [fieldKey, show] of FIELD_LOG) {
            const was = show(before); const now = show(after);
            if (was !== now) logSaasChange(req, TABLE_KEY, after.id, labelOf(after), fieldKey, was, now, 'update');
        }
        if (before.active !== after.active) logSaasChange(req, TABLE_KEY, after.id, labelOf(after), 'main.devFieldActive', before.active ? 'Activa' : 'Desactivada', after.active ? 'Activa' : 'Desactivada', 'update');
    };

    app.get('/api/admin/dev-registry', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ can: canAll(req), ...store.adminList() });
    });
    app.get('/api/admin/dev-registry/:id(\\d+)', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const row = store.get(idOf(req.params.id));
        if (!row) return fail(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ row, can: canAll(req) });
    });
    app.post('/api/admin/dev-registry', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const made = store.create(parsed.value, changedByLabel(req));
        if (made.error) return fail(res, made.error);
        logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.devFieldRoute', '', clip(made.row.route), 'create');
        noStore(res);
        return res.status(201).json({ row: made.row, can: canAll(req) });
    });
    app.put('/api/admin/dev-registry/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const done = store.update(idOf(req.params.id), parsed.value, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logDiff(req, done.before, done.row);
        noStore(res);
        return res.json({ row: done.row, can: canAll(req) });
    });
    app.post('/api/admin/dev-registry/:id(\\d+)/active', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'deactivate')) return fail(res, 'FORBIDDEN', 403);
        const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
        if (typeof body.active !== 'boolean') return fail(res, 'STATUS', 400);
        const done = store.setActive(idOf(req.params.id), body.active, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logDiff(req, done.before, done.row);
        noStore(res);
        return res.json({ row: done.row, can: canAll(req) });
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/dev-registry', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[registro-sistema] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
