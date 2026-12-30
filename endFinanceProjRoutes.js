// ---------------------------------------------------------------------------
// Finanzas personales (App 2, Umbral), 2026-12-28: «Mi reparto y clasificaciones», la proyección del mes y las tandas.
// Misma puerta que el resto de Finanzas (sesión de la persona, servicio abierto y aviso aceptado). Lo arma endFinanceRoutes.js.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');
const pj = require('./endFinanceProj');

module.exports = function endFinanceProjRoutes(app, { fin, read, gate, mid, midWrite, writeLimiter, bad, idOf, personId }) {
    const proj = fin.proj;
    const BASE = '/api/public/mi/fin';
    const body = (req) => (req.body && typeof req.body === 'object' ? req.body : {});
    const status = (code) => (code === 'NOT_FOUND' ? 404 : 409);
    const today = (raw) => (pj.isDate(raw) && ef.dateInRange(raw) ? raw : ef.todayUtc());
    const CASH = ['cash', 'debit', 'credit'];
    // La fecha con la que se anota: la del aparato, nunca en el futuro
    const moveDate = (raw) => (pj.isDate(raw) && ef.dateInRange(raw) ? raw : '');

    app.get(`${BASE}/proj`, ...mid(), (req, res) => {
        const now = today(req.query.today);
        const month = pj.isMonth(req.query.month) ? req.query.month : now.slice(0, 7);
        if (month > pj.monthShift(now.slice(0, 7), pj.AHEAD_MONTHS) || month < pj.monthShift(now.slice(0, 7), -24)) return bad(res, 'DATE');
        res.json({ ...fin.projView(personId(req), month, now), today: now, currency: req.fin.state.currency, holidays: pj.holidaysAround(month) });
    });
    app.put(`${BASE}/proj/config`, ...midWrite(), (req, res) => {
        const parsed = pj.readConfig(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const raw = body(req).income;
        const incomeCents = raw === undefined || raw === null || raw === '' ? null : ef.parseAmount(raw);
        if (raw !== undefined && raw !== null && raw !== '' && incomeCents === null) return bad(res, 'AMOUNT');
        res.json({ config: proj.saveConfig(personId(req), parsed.fields, incomeCents) });
    });
    app.put(`${BASE}/proj/opening`, ...midWrite(), (req, res) => {
        const b = body(req);
        if (!pj.isMonth(b.month)) return bad(res, 'DATE');
        const text = String(b.amount === undefined || b.amount === null ? '' : b.amount).trim();
        const cents = !text ? null : /^0+([.,]0{1,2})?$/.test(text) ? 0 : ef.parseAmount(text);
        if (text && cents === null) return bad(res, 'AMOUNT');
        proj.setOpening(personId(req), b.month, cents);
        res.json({ ok: true });
    });

    // ---- partidas ----
    app.post(`${BASE}/proj/items`, ...midWrite(), (req, res) => {
        const parsed = pj.readItem(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = proj.createPlan(personId(req), parsed.fields);
        if (out.error) return bad(res, out.error, 409);
        res.status(201).json(out);
    });
    app.put(`${BASE}/proj/items/:id`, ...midWrite(), (req, res) => {
        const parsed = pj.readItem(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = proj.updatePlan(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return bad(res, out.error, status(out.error));
        res.json(out);
    });
    app.delete(`${BASE}/proj/items/:id`, ...read, writeLimiter, gate(), (req, res) => {
        const out = proj.deletePlan(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, status(out.error));
        res.json(out);
    });
    // Solo ese día: otro monto (vacío = el de siempre) o «No aplica»
    app.put(`${BASE}/proj/items/:id/day`, ...midWrite(), (req, res) => {
        const b = body(req); const change = {};
        if (b.amount !== undefined) {
            const text = String(b.amount === null ? '' : b.amount).trim();
            change.amountCents = text ? ef.parseAmount(text) : null;
            if (text && change.amountCents === null) return bad(res, 'AMOUNT');
        }
        if (b.skip !== undefined) change.skip = b.skip === true;
        if (!Object.keys(change).length) return bad(res, 'NOTHING');
        const out = proj.setDay(personId(req), idOf(req.params.id), String(b.base || ''), change);
        if (out.error) return bad(res, out.error, status(out.error));
        res.json(out);
    });
    // «Ya pasó»: se anota en Mis movimientos (una sola vez)
    app.post(`${BASE}/proj/items/:id/done`, ...midWrite(), (req, res) => {
        const b = body(req);
        if (!CASH.includes(b.account)) return bad(res, 'ACCOUNT');
        const date = moveDate(b.date);
        if (!date) return bad(res, 'DATE');
        const out = proj.markDone(personId(req), idOf(req.params.id), String(b.base || ''), { account: b.account, date });
        if (out.error) return bad(res, out.error, status(out.error));
        res.status(out.already ? 200 : 201).json(out);
    });
    app.delete(`${BASE}/proj/items/:id/done`, ...read, writeLimiter, gate(), (req, res) => {
        const out = proj.undoDone(personId(req), idOf(req.params.id), String(req.query.base || ''));
        if (out.error) return bad(res, out.error, status(out.error));
        res.json(out);
    });

    // ---- tandas ----
    app.get(`${BASE}/tandas`, ...mid(), (req, res) => res.json({ tandas: proj.listTandas(personId(req)) }));
    app.post(`${BASE}/tandas`, ...midWrite(), (req, res) => {
        const parsed = pj.readTanda(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = proj.createTanda(personId(req), parsed.fields);
        if (out.error) return bad(res, out.error, 409);
        res.status(201).json(out);
    });
    app.delete(`${BASE}/tandas/:id`, ...read, writeLimiter, gate(), (req, res) => {
        const out = proj.deleteTanda(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, status(out.error));
        res.json(out);
    });
    app.post(`${BASE}/tandas/:id/events`, ...midWrite(), (req, res) => {
        const b = body(req);
        if (b.kind !== 'put' && b.kind !== 'get') return bad(res, 'NOTHING');
        if (b.account !== 'cash' && b.account !== 'debit') return bad(res, 'ACCOUNT');
        const date = moveDate(b.date);
        if (!date) return bad(res, 'DATE');
        const out = proj.tandaEvent(personId(req), idOf(req.params.id), { kind: b.kind, turn: idOf(b.turn), account: b.account, date });
        if (out.error) return bad(res, out.error, status(out.error));
        res.status(out.already ? 200 : 201).json(out);
    });
};
