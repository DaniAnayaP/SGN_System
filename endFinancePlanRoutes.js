// ---------------------------------------------------------------------------
// «Finanzas completas», partes 3 y 5 (Daniel, 2026-12-26): punto de equilibrio y tarjetas con su cuadre. /api/public/mi/fin/breakeven y /api/public/mi/fin/cards*.
// endFinanceRoutes.js las registra con UNA llamada y les pasa SU puerta (sesión de persona, servicio abierto y aviso aceptado).
// Ninguna guarda números de tarjeta ni mueve dinero: solo lo que la persona anota.
// ---------------------------------------------------------------------------
module.exports = function registerEndFinancePlanRoutes(app, deps) {
    const { fin, read, gate, mid, midWrite, writeLimiter, bad, idOf, personId } = deps;
    const ef = require('./endFinance');
    const todayOf = (raw) => (typeof raw === 'string' && ef.dateInRange(raw) ? raw : ef.todayUtc());
    const done = (res, out, status = 200) => (out.error ? bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 409) : res.status(status).json(out));

    app.get('/api/public/mi/fin/breakeven', ...mid(), (req, res) => {
        res.json(fin.breakEven(personId(req), todayOf(req.query.today), ef.readBookView(req.query.book)));
    });

    // «Mercancía que tengo» de un negocio (para el balance); no mueve dinero
    app.put('/api/public/mi/fin/stock', ...midWrite(), (req, res) => {
        const parsed = ef.readStock(req.body);
        if (parsed.code) return bad(res, parsed.code);
        return done(res, fin.setStock(personId(req), parsed.fields.book, parsed.fields.cents, todayOf((req.body || {}).today)));
    });

    app.get('/api/public/mi/fin/cards', ...mid(), (req, res) => {
        res.json({ cards: fin.cards.overview(personId(req), todayOf(req.query.today)) });
    });
    app.post('/api/public/mi/fin/cards', ...midWrite(), (req, res) => {
        const parsed = ef.readCard(req.body);
        if (parsed.code) return bad(res, parsed.code);
        return done(res, fin.cards.create(personId(req), parsed.fields, todayOf((req.body || {}).today)), 201);
    });
    app.put('/api/public/mi/fin/cards/:id', ...midWrite(), (req, res) => {
        const parsed = ef.readCard(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        return done(res, fin.cards.update(personId(req), idOf(req.params.id), parsed.fields, todayOf((req.body || {}).today)));
    });
    app.delete('/api/public/mi/fin/cards/:id', ...read, writeLimiter, gate(), (req, res) => done(res, fin.cards.remove(personId(req), idOf(req.params.id))));

    app.get('/api/public/mi/fin/cards/:id', ...mid(), (req, res) => {
        const cut = typeof req.query.cut === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(req.query.cut) ? req.query.cut : '';
        const out = fin.cards.detail(personId(req), idOf(req.params.id), cut, todayOf(req.query.today));
        if (!out) return bad(res, 'NOT_FOUND', 404);
        return res.json(out);
    });
    app.put('/api/public/mi/fin/cards/:id/total', ...midWrite(), (req, res) => {
        const parsed = ef.readCardTotal(req.body);
        if (parsed.code) return bad(res, parsed.code);
        return done(res, fin.cards.setTotal(personId(req), idOf(req.params.id), parsed.fields));
    });
    app.put('/api/public/mi/fin/cards/:id/check', ...midWrite(), (req, res) => {
        const b = req.body || {};
        return done(res, fin.cards.check(personId(req), idOf(req.params.id), idOf(b.movement), b.ok === true));
    });
    app.post('/api/public/mi/fin/cards/:id/pay', ...midWrite(), (req, res) => {
        const parsed = ef.readCardPay(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = fin.cards.pay(personId(req), idOf(req.params.id), parsed.fields);
        return done(res, out.ok || out.already ? { ok: true, already: !!out.already } : out, out.already ? 200 : 201);
    });
};
