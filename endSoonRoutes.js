'use strict';
// ---------------------------------------------------------------------------
// «PRÓXIMAMENTE» en Umbral (App 2): lo que la persona lee y pide en la pantalla «Qué es» de un servicio que aún no abre (Daniel, 2026-12-22). Los textos los escribe SGN (SaaS › UMBRAL › Servicios próximos; endSoonAdmin.js);
// la lógica y las tablas viven en endSoonDb.js.
//   GET    /api/public/mi/soon?lang=es|en            → { items:[{ service, shown, what, benefits[], when, notify }] }: SOLO los servicios que aún no abren PARA ELLA, con los textos en su idioma
//   POST   /api/public/mi/soon/:service/notify       → «Avísame cuando esté»: 200 { notify:true }; 400 SERVICE; 409 OPEN (ese servicio ya abrió para ella)
//   DELETE /api/public/mi/soon/:service/notify       → quita el aviso: 200 { notify:false }
// Cada persona solo ve y cambia lo suyo (todo se pide con la persona de SU sesión). Una persona de DEMO puede leer pero no pedir el aviso (la puerta de endDemoRules.js bloquea sus escrituras por omisión).
// Nunca lleva montos ni datos de la persona. Todo texto sale como TEXTO plano: la app lo pinta siempre escapado.
// ---------------------------------------------------------------------------
module.exports = function registerEndSoonRoutes(app, deps) {
    const { rateLimit, endSoon: store, withPerson, secure, pageLimiter } = deps;
    const limiter = (windowMs, max, prefix) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `${prefix}${req.mi.person.id}` });
    const readLimiter = limiter(60 * 1000, 60, 'soonr');
    const writeLimiter = limiter(15 * 60 * 1000, 60, 'soonw');
    const serviceOf = (raw) => (typeof raw === 'string' && /^[a-z]{1,20}$/.test(raw) && store.SERVICES.includes(raw) ? raw : '');
    const bad = (res, code, status) => res.status(status || 400).json({ code });

    app.get('/api/public/mi/soon', pageLimiter, secure, withPerson, readLimiter, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set('Cache-Control', 'no-store');
        res.json({ items: store.publicFor(req.mi.person, lang) });
    });
    app.post('/api/public/mi/soon/:service/notify', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const service = serviceOf(req.params.service);
        if (!service) return bad(res, 'SERVICE');
        const done = store.notifyAdd(req.mi.person.id, service);
        if (done.error === 'OPEN') return bad(res, 'OPEN', 409);
        if (done.error) return bad(res, done.error);
        return res.json({ notify: true });
    });
    app.delete('/api/public/mi/soon/:service/notify', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const service = serviceOf(req.params.service);
        if (!service) return bad(res, 'SERVICE');
        store.notifyRemove(req.mi.person.id, service);
        return res.json({ notify: false });
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/soon', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[proximamente] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    // Para la campana (endNoticesRoutes.js): el aviso «ya abrió» de lo que ella pidió
    return { noticesFor: (person) => store.noticesFor(person) };
};
