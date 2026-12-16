'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OFERTAS DE MIS ALIADOS (Daniel, 2026-12-15). Lo que toca a la PERSONA además de /api/public/mi/allies (que ya trae `offers` de cada negocio):
//   · el AVISO de «oferta nueva» para la campana y para Actividad (noticesFor): solo de los negocios a los que la persona está LIGADA, mientras la oferta sea nueva (menos de 14 días) y ella no la haya visto;
//     lleva el título y el negocio, NUNCA el precio ni cuántas se han pedido;
//   · POST /api/public/mi/offers/:id/seen → «ya la vi» (idempotente; solo de una oferta de un negocio al que está ligada). El negocio no recibe quién la vio.
// Sin interruptor de SGN: las ofertas nacen prendidas. La sesión es la de siempre de /mi (Bearer, sin cookies). Las respuestas no se guardan en caché (secure).
// ---------------------------------------------------------------------------
module.exports = function registerEndOffersPersonRoutes(app, deps) {
    const { rateLimit, endOffers: offers, endPersons: store, ecApi, withPerson, secure, pageLimiter } = deps;
    const smallLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 240, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    // las horas se guardan como «2026-12-15 10:30:00» (UTC); a la persona le llegan en ISO con Z para que su aparato las muestre en su hora
    const isoOf = (stamp) => (stamp ? String(stamp).replace(' ', 'T') + 'Z' : '');

    // Para el centro de avisos de «Mi cartera»: las ofertas NUEVAS y sin ver de los negocios ligados y disponibles (hasta 20)
    function noticesFor(person) {
        const out = [];
        for (const link of store.listLinks(person.id)) {
            const view = ecApi.viewOfClient(link.clientId);
            if (!view) continue;
            for (const o of offers.listPublic(link.clientId, { personId: person.id, customerId: link.customerId })) {
                if (!o.isNew) continue;
                out.push({ key: `offer:${o.id}`, source: 'offer', kind: 'offer', at: isoOf(o.createdAt), businessName: view.name, title: o.title, linkId: link.id });
            }
        }
        return out.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 20);
    }

    app.post('/api/public/mi/offers/:id/seen', pageLimiter, secure, withPerson, smallLimiter, (req, res) => {
        const id = idOf(req.params.id);
        if (!id || !offers.markSeen(req.mi.person.id, id)) return res.status(404).json({ code: 'NOT_FOUND' });
        res.json({ ok: true });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/offers', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[ofertas] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { noticesFor };
};
