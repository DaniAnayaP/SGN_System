'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS, pieza 4. Las rutas del EQUIPO DE SGN (/api/admin/spaces*) de la pantalla «Espacios compartidos» (Admin-Espacios.html, Servicio a Cliente).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endSpacesRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Espacios compartidos» (saas-spaces) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque
//     la pantalla ya la enseñe bloqueada). Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 abrir o cerrar «Espacios compartidos» · a1 cambiar los topes (espacios por persona y personas por espacio). Lo nuevo va al final.
//   · Lo único que el equipo ve es un AGREGADO ANÓNIMO por mes (cuántos espacios, personas, gastos y pagos confirmados); jamás qué espacio, qué persona, qué monto ni qué comercio.
//   · Toda acción queda en el historial de su tabla (espacios-mi-cartera).
// ---------------------------------------------------------------------------
const es = require('./endSpaces');

const ITEM = 'saas-spaces';
const TABLE_KEY = 'espacios-mi-cartera';
const LEAVES = { toggle: 'tabla::a0', limits: 'tabla::a1' };
const MESSAGES = {
    ENABLED: 'Elige si «Espacios compartidos» queda abierto o cerrado.', LIMITS: 'Los topes deben ser números enteros dentro del rango permitido.', NOTHING: 'No hay nada que cambiar.', FORBIDDEN: 'No tienes permiso para hacer esto.',
};

module.exports = function registerEndSpacesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endSpaces: spaces } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Espacios compartidos.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.' });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const limitsBody = () => ({ ...spaces.getLimits(), maxSpacesCeil: es.MAX_SPACES_CEIL, maxMembersCeil: es.MAX_MEMBERS_CEIL, maxMembersFloor: 2 });
    const full = (req) => { const agg = spaces.aggregate(); return { enabled: spaces.isEnabled(), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), limits: limitsBody(), total: agg.total, months: agg.months }; };

    app.get('/api/admin/spaces', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        return res.json(full(req));
    });
    // El interruptor global (apagado por omisión): queda en el historial de la tabla
    app.put('/api/admin/spaces/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        const before = spaces.isEnabled();
        const after = before === wanted ? before : spaces.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-spaces-switch', 'Espacios compartidos', 'main.spacesFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ enabled: after });
    });
    // Los topes: espacios por persona y personas por espacio (cada uno con su techo fijo)
    app.put('/api/admin/spaces/limits', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'limits')) return noLeaf(res);
        const body = req.body || {};
        const next = {};
        const isInt = (v, min, max) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
        if (body.maxSpaces !== undefined) { if (!isInt(body.maxSpaces, 1, es.MAX_SPACES_CEIL)) return fail(res, 'LIMITS'); next.maxSpaces = body.maxSpaces; }
        if (body.maxMembers !== undefined) { if (!isInt(body.maxMembers, 2, es.MAX_MEMBERS_CEIL)) return fail(res, 'LIMITS'); next.maxMembers = body.maxMembers; }
        if (!Object.keys(next).length) return fail(res, 'NOTHING');
        const before = spaces.getLimits();
        const after = spaces.setLimits(next);
        if (before.maxSpaces !== after.maxSpaces) logSaasChange(req, TABLE_KEY, 'mi-spaces-limits', 'Espacios compartidos', 'main.spacesFieldMaxSpaces', String(before.maxSpaces), String(after.maxSpaces), 'update');
        if (before.maxMembers !== after.maxMembers) logSaasChange(req, TABLE_KEY, 'mi-spaces-limits', 'Espacios compartidos', 'main.spacesFieldMaxMembers', String(before.maxMembers), String(after.maxMembers), 'update');
        noStore(res);
        return res.json({ limits: limitsBody() });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/spaces', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[espacios] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
