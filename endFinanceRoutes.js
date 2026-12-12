'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pieza 2: las rutas de FINANZAS PERSONALES «Solo yo» (/api/public/mi/fin/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Los datos son de la PERSONA: toda ruta exige su sesión y filtra por SU id (endFinanceDb.js). Ninguna ruta de un negocio, de administración o de SaaS lee estas tablas, y el asesor no ve nada.
//   · Interruptor GLOBAL apagado (por omisión) => TODAS estas rutas contestan 403 FIN_OFF y /me dice finance.visible = false (la app ni muestra el servicio).
//   · El servicio lo ofrece un NEGOCIO: hace falta tener ligado un negocio disponible que prendió «Ofrecer Finanzas personales». Si lo quita o se pausa, la persona conserva sus datos 90 días: puede ver, descargar y
//     borrar, no capturar (403 FIN_PAUSED). Pasados los 90 días se borran solos (al usar la app y cada hora).
//   · Sin aceptar el aviso (FIN_CONSENT) no se captura nada. El TEXTO del aviso lo publica Daniel con su abogado; aquí solo se guarda que la persona lo aceptó y cuándo.
//   · NUNCA números de tarjeta o de cuenta: la cuenta es solo el tipo (efectivo, débito, crédito) y la nota y el nombre de una meta rechazan cualquier número largo (endFinance.looksLikeCardNumber).
//   · Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

module.exports = function registerEndFinanceRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endCustomers, endFinance: fin, ecApi, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 90);                    // cada captura, edición o borrado (la cola sin internet manda de a una)
    const receiptLimiter = limiter(10 * 60 * 1000, 20);             // fotos de tickets
    const exportLimiter = limiter(60 * 60 * 1000, 10);              // descargas
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });

    // ---- el estado de Finanzas de una persona: interruptor, negocio que lo ofrece, aviso aceptado y pausa ----
    function info(person) {
        const enabled = fin.isEnabled();
        let state = fin.getState(person.id);
        const providers = [];
        if (enabled) {
            for (const link of persons.listLinks(person.id)) {
                const view = ecApi.viewOfClient(link.clientId);
                if (view && view.settings.finance) providers.push({ clientId: link.clientId, name: view.name });
            }
        }
        const active = enabled && providers.length > 0;
        if (enabled && state) {
            if (!active && fin.pauseExpired(state)) { fin.deleteAll(person.id); state = null; } // pasaron los 90 días: se borra solo
            else state = fin.syncPause(person.id, active);
        }
        const paused = enabled && !active && !!state;
        return { enabled, state, providers, active, paused, visible: active || paused };
    }
    const daysLeft = (state) => (state && state.pausedSince ? Math.max(0, Math.ceil((Date.parse(state.pausedSince) + ef.PAUSE_KEEP_DAYS * 86400000 - Date.now()) / 86400000)) : null);
    // Lo que /me le cuenta a la página: solo si debe mostrar el servicio y en qué modo. hasData/dataCount (Pulido de Mi cartera): lo que la persona guardó; con datos, «Yo» enseña «Mis datos de Finanzas»
    // (descargar y borrar) aunque el interruptor esté apagado y el servicio no se muestre. Con conteo 0 no sale nada.
    const meSummary = (person) => { const i = info(person); const n = fin.dataCounts(person.id).total; return { visible: i.visible, active: i.active, paused: i.paused, hasData: n > 0, dataCount: n }; };

    // Puerta de cada ruta: apagado => 403 FIN_OFF; sin negocio ni datos => 403 FIN_UNAVAILABLE; sin aviso aceptado => FIN_CONSENT; pausado y escribiendo => FIN_PAUSED
    const gate = ({ consent = true, write = false } = {}) => (req, res, next) => {
        const i = info(req.mi.person);
        if (!i.enabled) return bad(res, 'FIN_OFF', 403);
        if (!i.visible) return bad(res, 'FIN_UNAVAILABLE', 403);
        if (consent && !(i.state && i.state.consentAt)) return bad(res, 'FIN_CONSENT', 403);
        if (write && i.paused) return bad(res, 'FIN_PAUSED', 403);
        req.fin = i;
        next();
    };
    const read = [pageLimiter, secure, withPerson];
    const mid = (opts) => [...read, gate(opts)];
    const midWrite = (opts) => [...read, writeLimiter, gate({ ...opts, write: true })];
    const personId = (req) => req.mi.person.id;
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const movementJson = (m) => m;

    function statusBody(i) {
        return {
            enabled: i.enabled, active: i.active, paused: i.paused, pausedSince: i.state ? i.state.pausedSince : '', daysLeft: daysLeft(i.state), consent: !!(i.state && i.state.consentAt), consentAt: i.state ? i.state.consentAt : '',
            currency: (i.state && i.state.currency) || 'MXN', provider: i.providers[0] ? { name: i.providers[0].name } : null,
            categories: { expense: ef.EXPENSE_CATEGORIES, income: ef.INCOME_CATEGORIES }, accounts: ef.ACCOUNTS,
            limits: { note: ef.NOTE_MAX, goalName: ef.GOAL_NAME_MAX, goals: ef.MAX_GOALS, receipts: ef.MAX_RECEIPTS, movements: ef.MAX_MOVEMENTS, receiptBytes: ef.RECEIPT_MAX_BYTES, keepDays: ef.PAUSE_KEEP_DAYS },
        };
    }
    app.get('/api/public/mi/fin/status', ...mid({ consent: false }), (req, res) => res.json(statusBody(req.fin)));
    // Aceptar el aviso (el texto lo publica Daniel después de revisarlo con su abogado): se guarda cuándo, qué versión y la moneda del plan del negocio que ofrece el servicio
    app.post('/api/public/mi/fin/consent', ...midWrite({ consent: false }), (req, res) => {
        if (!req.body || req.body.accept !== true) return bad(res, 'CONSENT');
        const provider = req.fin.providers[0];
        const state = req.fin.state && req.fin.state.consentAt ? req.fin.state : fin.acceptConsent(personId(req), provider ? endCustomers.currencyOf(provider.clientId) : 'MXN');
        res.json(statusBody({ ...req.fin, state }));
    });

    // ---- resumen del mes ----
    app.get('/api/public/mi/fin/summary', ...mid(), (req, res) => {
        const month = ef.readMonth(req.query.month);
        res.json({ ...fin.summary(personId(req), month), currency: req.fin.state.currency });
    });

    // ---- movimientos ----
    app.get('/api/public/mi/fin/movements', ...mid(), (req, res) => {
        const month = ef.readMonth(req.query.month);
        res.json({ month, ...fin.listMovements(personId(req), month, { limit: req.query.limit, offset: req.query.offset }) });
    });
    app.post('/api/public/mi/fin/movements', ...midWrite(), (req, res) => {
        const parsed = ef.readMovement(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const f = parsed.fields;
        const already = fin.findByUid(personId(req), f.uid);
        if (already) return res.json({ movement: movementJson(already), already: true }); // la misma captura enviada otra vez (sin internet): no se duplica
        if (!(req.body || {}).force) {
            const suspect = fin.findSuspect(personId(req), f);
            if (suspect) return bad(res, 'DUPLICATE_SUSPECT', 409, { existing: movementJson(suspect) });
        }
        const made = fin.createMovement(personId(req), f);
        if (made.error) return bad(res, made.error, 409);
        res.status(made.already ? 200 : 201).json({ movement: movementJson(made.movement), already: !!made.already });
    });
    app.put('/api/public/mi/fin/movements/:id', ...midWrite(), (req, res) => {
        const cur = fin.getMovement(personId(req), idOf(req.params.id));
        if (!cur) return bad(res, 'NOT_FOUND', 404);
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        // lo que no viene se queda como estaba; todo se vuelve a revisar completo
        const merged = {
            uid: cur.uid, kind: b.kind !== undefined ? b.kind : cur.kind, amount: b.amount !== undefined ? b.amount : ef.centsText(cur.amountCents), category: b.category !== undefined ? b.category : cur.category,
            account: b.account !== undefined ? b.account : cur.account, date: b.date !== undefined ? b.date : cur.date, note: b.note !== undefined ? b.note : cur.note,
        };
        const parsed = ef.readMovement(merged, { nowMs: Date.now() });
        if (parsed.code) return bad(res, parsed.code);
        const out = fin.updateMovement(personId(req), cur.id, parsed.fields);
        if (out.error) return bad(res, out.error, 404);
        res.json({ movement: movementJson(out.movement) });
    });
    // Borrar un movimiento se permite aun con el servicio en pausa (es SU dato)
    app.delete('/api/public/mi/fin/movements/:id', ...read, writeLimiter, gate(), (req, res) => {
        const out = fin.deleteMovement(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });

    // ---- foto del ticket: solo de la persona; el servidor la revisa (imagen de verdad, hasta 5 MB), la reduce y la guarda en JPEG sin los datos ocultos de la cámara ----
    app.put('/api/public/mi/fin/receipts/:id', ...read, receiptLimiter, gate({ write: true }), async (req, res) => {
        const id = idOf(req.params.id);
        if (!fin.getMovement(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = ef.parseReceipt((req.body || {}).image);
        if (!parsed) return bad(res, 'RECEIPT');
        let data;
        try {
            data = await require('sharp')(parsed.data, { limitInputPixels: 50e6, failOn: 'error' }).rotate().resize(ef.RECEIPT_SIDE, ef.RECEIPT_SIDE, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 80 }).toBuffer();
        } catch { return bad(res, 'RECEIPT'); }
        const out = fin.saveReceipt(personId(req), id, { mime: 'image/jpeg', data });
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 409);
        res.json({ movement: movementJson(out.movement) });
    });
    app.get('/api/public/mi/fin/receipts/:id', ...mid(), (req, res) => {
        const photo = fin.getReceipt(personId(req), idOf(req.params.id));
        if (!photo) return bad(res, 'NO_RECEIPT', 404);
        res.json({ image: `data:${photo.mime};base64,${Buffer.from(photo.data).toString('base64')}` });
    });
    app.delete('/api/public/mi/fin/receipts/:id', ...read, writeLimiter, gate(), (req, res) => {
        const out = fin.removeReceipt(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ movement: movementJson(out.movement) });
    });

    // ---- presupuesto: el tope del mes por categoría de gasto ----
    app.get('/api/public/mi/fin/budgets', ...mid(), (req, res) => res.json({ budgets: fin.listBudgets(personId(req)) }));
    app.put('/api/public/mi/fin/budgets', ...midWrite(), (req, res) => {
        const parsed = ef.readBudget(req.body);
        if (parsed.code) return bad(res, parsed.code);
        res.json({ budgets: fin.setBudget(personId(req), parsed.category, parsed.cents) });
    });

    // ---- metas ----
    app.get('/api/public/mi/fin/goals', ...mid(), (req, res) => res.json({ goals: fin.listGoals(personId(req)) }));
    app.post('/api/public/mi/fin/goals', ...midWrite(), (req, res) => {
        const parsed = ef.readGoal(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = fin.createGoal(personId(req), parsed.fields);
        if (out.error) return bad(res, out.error, 409);
        res.status(201).json({ goal: out.goal });
    });
    app.put('/api/public/mi/fin/goals/:id', ...midWrite(), (req, res) => {
        const parsed = ef.readGoal(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = fin.updateGoal(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return bad(res, out.error, 404);
        res.json({ goal: out.goal });
    });
    app.delete('/api/public/mi/fin/goals/:id', ...read, writeLimiter, gate(), (req, res) => {
        const out = fin.deleteGoal(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });

    // ---- descargar mis movimientos (CSV para Excel; las celdas que empiezan con = + - @ van protegidas contra fórmulas) ----
    // SIN la puerta del servicio (Pulido de Mi cartera): es SU dato, así que se puede descargar SIEMPRE que haya sesión, aunque el interruptor global esté apagado, el servicio en pausa o no haya aceptado el aviso (capturar y ver siguen cerrados).
    app.get('/api/public/mi/fin/export', ...read, exportLimiter, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-movements' : 'mis-movimientos'}.csv"`, 'X-Content-Type-Options': 'nosniff' });
        res.send(ef.buildCsv(fin.allMovements(personId(req)), lang));
    });

    // ---- borrar TODOS mis datos de Finanzas (movimientos, tickets, presupuesto, metas y el aviso aceptado). Pide el PIN. Se permite SIEMPRE con sesión: con el servicio en pausa, con el interruptor global apagado y sin negocio que lo ofrezca (Pulido de Mi cartera). ----
    app.delete('/api/public/mi/fin/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        fin.deleteAll(person.id);
        res.json({ ok: true });
    });

    // Cada hora: quien lleva 90 días con el servicio en pausa pierde sus datos (también se revisa al usar la app); si el interruptor está apagado el reloj no corre
    const sweep = () => {
        if (!fin.isEnabled()) return;
        for (const st of fin.listStates()) {
            const person = persons.getPerson(st.personId);
            if (person) info(person);
        }
    };
    const timer = setInterval(() => { try { sweep(); } catch { /* se reintenta en una hora */ } }, 3600 * 1000);
    if (timer.unref) timer.unref();

    return { meSummary, info };
};
