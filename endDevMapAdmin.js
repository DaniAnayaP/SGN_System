'use strict';
// ---------------------------------------------------------------------------
// «MAPA DE RELACIONES» y «SUELTOS» de SGN (Configuración SaaS › Desarrollo Web; Daniel, 2026-12-22; Registro del sistema PIEZA 4). Dos pantallas de SOLO LECTURA: no guardan nada (por eso no hay
// historial de cambios ni tablas nuevas). Las cuentas viven en endDevMapDb.js; aquí van las rutas y los permisos.
//
//   GET  /api/admin/dev-map                la cadena por servicio de UMBRAL (con su hora de cálculo)               hoja: saas-dev-map   (ver la pantalla)
//   POST /api/admin/dev-map/refresh        recalcula la cadena                                                      hoja: saas-dev-map   tabla::a0 «Ver y actualizar el cálculo»
//   GET  /api/admin/dev-loose?lang=        los hallazgos de «Sueltos», por regla (con su hora de cálculo)          hoja: saas-dev-loose (ver la pantalla)
//   POST /api/admin/dev-loose/refresh      recalcula los hallazgos                                                  hoja: saas-dev-loose tabla::a0 «Ver y actualizar el cálculo»
//
// Ver una pantalla = tener su hoja (cualquier acceso de ella en el árbol de Equipo SaaS); el administrador principal siempre. El servidor lo revisa en CADA ruta. Solo el lado SaaS (requireAdmin).
// Todo sale con Cache-Control: no-store. Lo calculado se guarda ~5 minutos; «Actualizar» recalcula pero nunca más de una vez cada 10 segundos y con límite de ritmo por persona.
// ---------------------------------------------------------------------------
const ITEM_MAP = 'saas-dev-map';
const ITEM_LOOSE = 'saas-dev-loose';
const LEAVES = { refresh: 'tabla::a0' }; // «Ver y actualizar el cálculo»: el botón 0 de la tabla de cada pantalla (por posición en SaasAdminCatalog.js; NO cambiar el orden)

module.exports = function registerEndDevMapAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, endDevMap: store, endDevTree: tree } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(300);
    const refreshLimiter = limiter(12);
    const hasScreen = (req, item) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === item);
    const can = (req, item) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), item, LEAVES.refresh);
    const forbid = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes permiso para hacer esto.' });
    const langOf = (req) => (req.query && req.query.lang === 'en' ? 'en' : 'es');
    const ageOf = (at) => Math.max(0, Math.round((Date.now() - at) / 1000));

    const chainBody = (req, out) => ({ computedAt: out.data.computedAt, ageSeconds: ageOf(out.at), recalculated: out.recalculated, rows: out.data.rows, can: { refresh: can(req, ITEM_MAP) }, limits: store.constants });
    // Los hallazgos con el nombre de cada acceso en el idioma de la pantalla (las llaves del árbol se traducen aquí; lo demás lo traduce la página)
    function looseBody(req, out) {
        const lang = langOf(req);
        const rules = out.data.rules.map((r) => ({
            ...r,
            items: r.items.map((it) => {
                const o = { ...it };
                if (it.k && (r.id === 'help' || r.id === 'relNone')) { o.name = tree.shortRoute(it.k, lang); o.where = it.k; delete o.k; }
                else if (it.k) { o.name = it.name; o.where = it.where; o.related = tree.shortRoute(it.k, lang); delete o.k; }
                return o;
            }),
        }));
        return { computedAt: out.data.computedAt, ageSeconds: ageOf(out.at), recalculated: out.recalculated, rules, summary: out.data.summary, can: { refresh: can(req, ITEM_LOOSE) }, limits: store.constants };
    }
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    app.get('/api/admin/dev-map', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!hasScreen(req, ITEM_MAP)) return forbid(res);
        noStore(res);
        try { return res.json(chainBody(req, store.chain(false))); } catch (e) { return res.status(500).json({ code: 'ERROR' }); }
    });
    app.post('/api/admin/dev-map/refresh', requireAuth, requireAdmin, refreshLimiter, (req, res) => {
        if (!can(req, ITEM_MAP)) return forbid(res);
        noStore(res);
        try { return res.json(chainBody(req, store.chain(true))); } catch (e) { return res.status(500).json({ code: 'ERROR' }); }
    });
    app.get('/api/admin/dev-loose', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!hasScreen(req, ITEM_LOOSE)) return forbid(res);
        noStore(res);
        try { return res.json(looseBody(req, store.loose(false))); } catch (e) { return res.status(500).json({ code: 'ERROR' }); }
    });
    app.post('/api/admin/dev-loose/refresh', requireAuth, requireAdmin, refreshLimiter, (req, res) => {
        if (!can(req, ITEM_LOOSE)) return forbid(res);
        noStore(res);
        try { return res.json(looseBody(req, store.loose(true))); } catch (e) { return res.status(500).json({ code: 'ERROR' }); }
    });
    // Un error en estas rutas nunca enseña detalles
    app.use(['/api/admin/dev-map', '/api/admin/dev-loose'], (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        console.error('[registro-sistema/mapa-sueltos] error inesperado:', err && err.stack ? err.stack : err);
        res.status(500).json({ code: 'ERROR' });
    });
    return { ITEM_MAP, ITEM_LOOSE, LEAVES };
};
module.exports.ITEM_MAP = ITEM_MAP;
module.exports.ITEM_LOOSE = ITEM_LOOSE;
module.exports.LEAVES = LEAVES;
