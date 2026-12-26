'use strict';
// ---------------------------------------------------------------------------
// «Tienda» de la PERSONA (Daniel, 2026-12-26): /api/public/mi/shop* dentro de Finanzas › Por comprar. Las registra endFinanceRoutes.js, así llevan la MISMA puerta de Finanzas.
//   · Solo los negocios a los que la persona está LIGADA (sus aliados), activos, y que publicaron algo. Se identifican por el enlace (linkId), que es de ella.
//   · Los precios salen SIEMPRE de la base; la pantalla solo dice qué producto y cuántos.
//   · «Ya lo recibí» anota el gasto en sus Finanzas (con su compra, para poder ponerle ticket o factura). SGN no cobra ni mueve dinero.
//   · Los avisos (campana): el negocio confirmó, ya está listo, lo entregó o no pudo. Nunca montos.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

const WINDOW_DAYS = 14;
const NOTICE_KINDS = ['confirmed', 'ready', 'delivered', 'rejected'];

module.exports = function registerEndStorePersonRoutes(app, { shop, fin, persons, endCustomers, ecApi, info, mid, midWrite, limiter, bad, idOf, personId }) {
    const orderLimiter = limiter(10 * 60 * 1000, 30);
    const isoOf = (stamp) => (stamp ? String(stamp).replace(' ', 'T') + 'Z' : '');

    // los aliados de la persona que están disponibles (una sola vuelta)
    function alliesOf(id) {
        const out = [];
        for (const link of persons.listLinks(id)) {
            const view = ecApi.viewOfClient(link.clientId);
            if (view) out.push({ link, view });
        }
        return out;
    }
    const orderJson = (o, allies) => {
        const a = allies.find((x) => x.link.clientId === o.clientId);
        const view = a ? a.view : ecApi.viewOfClient(o.clientId);
        return {
            id: o.id, linkId: a ? a.link.id : 0, businessName: view ? view.name : '', status: o.status, totalCents: o.totalCents, currency: endCustomers.currencyOf(o.clientId), category: o.category,
            reason: o.reason, createdAt: isoOf(o.createdAt), confirmedAt: isoOf(o.confirmedAt), readyAt: isoOf(o.readyAt), closedAt: isoOf(o.closedAt), receivedAt: isoOf(o.receivedAt), movementId: o.movementId,
            lines: o.lines.map((l) => ({ productId: l.productId, name: l.name, qty: l.qty, priceCents: l.priceCents, category: l.category })),
        };
    };
    function catalog(id) {
        const allies = alliesOf(id);
        const stores = [];
        for (const { link, view } of allies) {
            const products = shop.listPublic(link.clientId);
            if (!products.length) continue;
            stores.push({ linkId: link.id, name: view.name, color: view.primary, currency: endCustomers.currencyOf(link.clientId), products });
        }
        return { stores, orders: shop.listOrdersOfPerson(id).map((o) => orderJson(o, allies)) };
    }
    const failFrom = (res, code) => bad(res, `SHOP_${code}`, code === 'NOT_FOUND' ? 404 : (code === 'STATE' || code === 'GONE' || code === 'TOO_MANY_OPEN') ? 409 : 400);

    app.get('/api/public/mi/shop', ...mid(), (req, res) => res.json(catalog(personId(req))));

    app.post('/api/public/mi/shop/orders', ...midWrite(), orderLimiter, (req, res) => {
        const id = personId(req);
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const link = persons.listLinks(id).find((l) => l.id === idOf(b.linkId));
        if (!link || !ecApi.viewOfClient(link.clientId)) return failFrom(res, 'NOT_FOUND');
        const out = shop.createOrder(id, { clientId: link.clientId, customerId: link.customerId, uid: b.uid, lines: b.lines });
        if (out.error) return failFrom(res, out.error);
        res.status(out.already ? 200 : 201).json({ order: orderJson(out.order, alliesOf(id)) });
    });

    app.post('/api/public/mi/shop/orders/:id/cancel', ...midWrite(), (req, res) => {
        const id = personId(req);
        const out = shop.cancelByPerson(id, idOf(req.params.id));
        if (out.error) return failFrom(res, out.error);
        res.json({ order: orderJson(out.order, alliesOf(id)) });
    });

    // «Ya lo recibí»: lo que pagó (puede no ser igual al total del pedido), cómo pagó y la fecha
    app.post('/api/public/mi/shop/orders/:id/received', ...midWrite(), (req, res) => {
        const id = personId(req);
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const out = shop.receive(id, idOf(req.params.id), (order) => {
            const view = ecApi.viewOfClient(order.clientId);
            const merchant = Array.from(view ? view.name : '').slice(0, 60).join('');
            const first = order.lines[0];
            const item = Array.from(order.lines.length > 1 ? `${first.name} +${order.lines.length - 1}` : first.name).slice(0, 80).join('');
            const note = Array.from(merchant ? `${item} · ${merchant}` : item).slice(0, ef.NOTE_MAX).join('');
            const parsed = ef.readMovement({ uid: `pedido-recibido-${order.id}`, kind: 'expense', amount: b.amount, category: order.category, account: b.account, date: b.date, note: ef.looksLikeCardNumber(note) ? '' : note });
            if (parsed.code) return { error: parsed.code };
            const made = fin.createMovement(id, parsed.fields);
            if (made.error) return { error: made.error };
            fin.buy.saveBuy(id, made.movement.id, { item, merchant, time: '', last4: '', wantId: 0 });
            return { movementId: made.movement.id };
        });
        if (out.error) return ['NOT_FOUND', 'STATE'].includes(out.error) ? failFrom(res, out.error) : bad(res, out.error, out.error === 'TOO_MANY_MOVEMENTS' ? 409 : 400);
        res.json({ order: orderJson(out.order, alliesOf(id)), movementId: out.movementId });
    });

    // Para la campana: lo que el negocio hizo con sus pedidos en las últimas 2 semanas
    function noticesFor(person) {
        if (!info(person).enabled) return [];
        const since = Date.now() - WINDOW_DAYS * 86400000;
        const out = [];
        for (const o of shop.listOrdersOfPerson(person.id)) {
            if (!NOTICE_KINDS.includes(o.status) || o.receivedAt) continue;
            const at = isoOf(o.updatedAt);
            if (Date.parse(at) < since) continue;
            const view = ecApi.viewOfClient(o.clientId);
            if (view) out.push({ key: `shop:${o.id}:${o.status}`, source: 'shop', kind: o.status, at, orderId: o.id, businessName: view.name });
        }
        return out;
    }

    app.use('/api/public/mi/shop', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[tienda] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { noticesFor };
};
