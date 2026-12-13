'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FINANZAS PERSONALES, pantalla propia del equipo de SGN (Daniel, 2026-12-13, «Sí»). Las rutas (/api/admin/finance*) de la pantalla «Finanzas personales» (Admin-Finanzas.html, Servicio a Cliente › Servicios generales).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endFinanceRoutes.js. Antes el interruptor vivía dentro de «Textos legales» (PUT /api/admin/mi-finance, que se conserva igual y mueve el MISMO interruptor).
//
//   · Ver la pantalla = tener cualquier hoja de «Finanzas personales» (saas-finance) en el árbol de Equipo SaaS; el administrador principal siempre. Abrir o cerrar pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 abrir o cerrar «Finanzas personales». Lo nuevo va al final.
//   · Lo único que el equipo ve es un AGREGADO ANÓNIMO por mes (cuántas personas empezaron, movimientos, tickets con foto y metas); jamás quién, qué monto, qué categoría ni qué comercio.
//   · Además dice si el Aviso de privacidad ya está publicado (solo informa: abrir el servicio sigue siendo decisión de quien tiene el botón).
//   · Toda acción queda en el historial de su tabla (finanzas-mi-cartera).
// ---------------------------------------------------------------------------
const legalDocs = require('./legalDocs');

const ITEM = 'saas-finance';
const TABLE_KEY = 'finanzas-mi-cartera';
const LEAVES = { toggle: 'tabla::a0' };
const MESSAGES = { ENABLED: 'Elige si «Finanzas personales» queda abierto o cerrado.', FORBIDDEN: 'No tienes permiso para hacer esto.' };

module.exports = function registerEndFinanceAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endFinance: finance, impactDb } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Finanzas personales.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    // ¿Ya hay un Aviso de privacidad publicado? Solo informa (la versión y nada más: ni el texto ni quién lo publicó)
    const privacyInfo = () => { const p = legalDocs.status(impactDb).privacy; return p ? { published: true, version: p.version } : { published: false, version: null }; };
    const full = (req) => { const agg = finance.aggregate(); return { enabled: finance.isEnabled(), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), privacy: privacyInfo(), total: agg.total, months: agg.months }; };

    app.get('/api/admin/finance', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        return res.json(full(req));
    });
    // El interruptor global (apagado por omisión): queda en el historial de la tabla. Mueve el MISMO interruptor que usaba Textos legales.
    app.put('/api/admin/finance/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return res.status(400).json({ code: 'ENABLED', message: MESSAGES.ENABLED });
        const before = finance.isEnabled();
        const after = before === wanted ? before : finance.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-finance-switch', 'Finanzas personales', 'main.finFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        return res.json({ enabled: after });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/finance', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[finanzas] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
