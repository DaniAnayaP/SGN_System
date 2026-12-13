'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · APRENDER, pieza 3. Las rutas del EQUIPO DE SGN (/api/admin/learn*) de la pantalla «Aprender en Mi cartera» (Admin-Aprender.html, Servicio a Cliente).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endLearnRoutes.js y las del negocio en endLearnBusinessRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Aprender en Mi cartera» (saas-learn) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque
//     la pantalla ya la enseñe bloqueada). Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 abrir o cerrar «Aprender» · a1 cambiar el tope de videos por negocio. Lo nuevo va al final.
//   · Lo único que el equipo ve es un AGREGADO ANÓNIMO por mes (cuántos negocios publicaron, cuántos videos, cuántas personas y vistas); jamás qué negocio, qué persona ni qué video.
//   · Toda acción queda en el historial de su tabla (aprender-mi-cartera).
// ---------------------------------------------------------------------------
const el = require('./endLearn');

const ITEM = 'saas-learn';
const TABLE_KEY = 'aprender-mi-cartera';
const LEAVES = { toggle: 'tabla::a0', limits: 'tabla::a1' };
const MESSAGES = {
    ENABLED: 'Elige si «Aprender» queda abierto o cerrado.', LIMITS: 'El tope debe ser un número entero dentro del rango permitido.', NOTHING: 'No hay nada que cambiar.', FORBIDDEN: 'No tienes permiso para hacer esto.',
};

module.exports = function registerEndLearnAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endLearn: learn } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Aprender en Mi cartera.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.' });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const limitsBody = () => ({ ...learn.getLimits(), maxVideosCeil: el.MAX_VIDEOS_CEIL });
    const full = (req) => { const agg = learn.aggregate(); return { enabled: learn.isEnabled(), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), limits: limitsBody(), total: agg.total, months: agg.months }; };

    app.get('/api/admin/learn', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(full(req));
    });
    // El interruptor global (apagado por omisión): queda en el historial de la tabla
    app.put('/api/admin/learn/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        const before = learn.isEnabled();
        const after = before === wanted ? before : learn.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-learn-switch', 'Aprender en Mi cartera', 'main.learnFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json({ enabled: after });
    });
    // El tope: videos por negocio (con su techo fijo)
    app.put('/api/admin/learn/limits', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'limits')) return noLeaf(res);
        const body = req.body || {};
        const next = {};
        const isInt = (v, max) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max;
        if (body.maxVideos !== undefined) { if (!isInt(body.maxVideos, el.MAX_VIDEOS_CEIL)) return fail(res, 'LIMITS'); next.maxVideos = body.maxVideos; }
        if (!Object.keys(next).length) return fail(res, 'NOTHING');
        const before = learn.getLimits();
        const after = learn.setLimits(next);
        if (before.maxVideos !== after.maxVideos) logSaasChange(req, TABLE_KEY, 'mi-learn-limits', 'Aprender en Mi cartera', 'main.learnFieldMaxVideos', String(before.maxVideos), String(after.maxVideos), 'update');
        noStore(res);
        res.json({ limits: limitsBody() });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/learn', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[aprender] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
