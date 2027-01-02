'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pieza 2: las rutas de FINANZAS PERSONALES «Solo yo» (/api/public/mi/fin/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Los datos son de la PERSONA: toda ruta exige su sesión y filtra por SU id (endFinanceDb.js). Ninguna ruta de un negocio, de administración o de SaaS lee estas tablas, y el asesor no ve nada.
//   · Interruptor GLOBAL apagado (por omisión) => TODAS estas rutas contestan 403 FIN_OFF y /me dice finance.visible = false (la app ni muestra el servicio).
//   · Finanzas es un servicio de SGN PARA TODAS las personas (Daniel, 2026-12-12: «Sí, Finanzas para todos»): ya NO depende de ningún negocio. Solo el interruptor global lo abre o lo cierra. El viejo interruptor del negocio
//     «Ofrecer Finanzas personales» se conserva guardado (con su historial) pero ya no gobierna nada, y la pausa de 90 días por «el negocio lo quitó» ya no existe: nadie pierde datos por eso (borrar es decisión de la persona).
//     Quien venía con una pausa heredada la pierde al entrar (no se borra nada). Con el interruptor global apagado se puede descargar y borrar lo propio (rutas de abajo, sin puerta).
//   · Sin aceptar el aviso (FIN_CONSENT) no se captura nada. El TEXTO del aviso lo publica Daniel con su abogado; aquí solo se guarda que la persona lo aceptó y cuándo.
//   · NUNCA números de tarjeta o de cuenta: la cuenta es solo el tipo (efectivo, débito, crédito) y la nota y el nombre de una meta rechazan cualquier número largo (endFinance.looksLikeCardNumber).
//   · Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

module.exports = function registerEndFinanceRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endCustomers, endFinance: fin, endStore, places, access, ecApi, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 90);                    // cada captura, edición o borrado (la cola sin internet manda de a una)
    const receiptLimiter = limiter(10 * 60 * 1000, 20);             // fotos de tickets
    const exportLimiter = limiter(60 * 60 * 1000, 10);              // descargas
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });

    // ---- el estado de Finanzas de una persona: interruptor global y aviso aceptado (ya no hay negocio que lo ofrezca ni pausa) ----
    // UMBRAL (2026-12-15): ya no depende del interruptor global para ABRIRSE: lo abre la prueba o el contrato de la persona (endUmbralServicesDb.js `can`); el interruptor viejo en CERRADO ya no bloquea (solo cierra el botón «Cerrar este servicio a todas las personas»).
    function info(person) {
        const enabled = access ? access.can(person.id, 'finance') : fin.isEnabled();
        let state = fin.getState(person.id);
        // Servicio de SGN para todas: activo = interruptor abierto. Una pausa que venía de antes (su negocio lo había quitado) se limpia al entrar; no se borra nada.
        if (enabled && state) state = fin.syncPause(person.id, true);
        return { enabled, state, providers: [], active: enabled, paused: false, visible: enabled, spacesOpen: !enabled && !!access && access.can(person.id, 'spaces') };
    }
    const daysLeft = (state) => (state && state.pausedSince ? Math.max(0, Math.ceil((Date.parse(state.pausedSince) + ef.PAUSE_KEEP_DAYS * 86400000 - Date.now()) / 86400000)) : null);
    // Lo que /me le cuenta a la página: solo si debe mostrar el servicio y en qué modo. hasData/dataCount (Pulido de Mi cartera): lo que la persona guardó; con datos, «Yo» enseña «Mis datos de Finanzas»
    // (descargar y borrar) aunque el interruptor esté apagado y el servicio no se muestre. Con conteo 0 no sale nada.
    const meSummary = (person) => { const i = info(person); const n = fin.dataCounts(person.id).total; return { visible: i.visible, active: i.active, paused: i.paused, hasData: n > 0, dataCount: n }; };

    // Puerta de cada ruta: apagado => 403 FIN_OFF; sin negocio ni datos => 403 FIN_UNAVAILABLE; sin aviso aceptado => FIN_CONSENT; pausado y escribiendo => FIN_PAUSED
    const gate = ({ consent = true, write = false } = {}) => (req, res, next) => {
        const i = info(req.mi.person);
        // Plan Equipo (Espacios) pide el MISMO aviso de privacidad: quien tiene abierto Plan Equipo puede ver el estado y aceptar el aviso (consent:false), nada más de Finanzas
        const viaSpaces = !consent && i.spacesOpen;
        if (!i.enabled && !viaSpaces) return bad(res, 'FIN_OFF', 403);
        if (!i.visible && !viaSpaces) return bad(res, 'FIN_UNAVAILABLE', 403);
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

    function statusBody(i, id) {
        return {
            books: id && i.state && i.state.consentAt ? fin.listBooks(id) : [],
            cards: id && i.state && i.state.consentAt ? fin.cards.list(id) : [],
            plan: id && i.state && i.state.consentAt ? fin.proj.planState(id, ef.todayUtc()) : null, // ¿ya completó su proyección? (abre el resto de Finanzas)
            payAnchor: id && i.state && i.state.consentAt ? (fin.proj.listPlan(id).find((it) => it.dir === 'in' && it.freq === 'biweek' && it.start) || {}).start || '' : '', // desde qué día se cuenta su catorcena
            enabled: i.enabled, active: i.active, paused: i.paused, pausedSince: i.state ? i.state.pausedSince : '', daysLeft: daysLeft(i.state), consent: !!(i.state && i.state.consentAt), consentAt: i.state ? i.state.consentAt : '',
            currency: (i.state && i.state.currency) || 'MXN', provider: null, // (sin negocio que lo ofrezca: la página ya no pone «Lo ofrece …»)
            categories: { expense: ef.EXPENSE_CATEGORIES, income: ef.INCOME_CATEGORIES }, accounts: ef.ACCOUNTS,
            limits: { note: ef.NOTE_MAX, goalName: ef.GOAL_NAME_MAX, goals: ef.MAX_GOALS, items: ef.MAX_ITEMS, itemName: ef.ITEM_NAME_MAX, receipts: ef.MAX_RECEIPTS, movements: ef.MAX_MOVEMENTS, receiptBytes: ef.RECEIPT_MAX_BYTES, keepDays: ef.PAUSE_KEEP_DAYS },
        };
    }
    app.get('/api/public/mi/fin/status', ...mid({ consent: false }), (req, res) => res.json(statusBody(req.fin, personId(req))));
    // Aceptar el aviso (el texto lo publica Daniel después de revisarlo con su abogado): se guarda cuándo, qué versión y la moneda (MXN: es un servicio de SGN, sin plan de negocio de por medio)
    app.post('/api/public/mi/fin/consent', ...midWrite({ consent: false }), (req, res) => {
        if (!req.body || req.body.accept !== true) return bad(res, 'CONSENT');
        const state = req.fin.state && req.fin.state.consentAt ? req.fin.state : fin.acceptConsent(personId(req), 'MXN');
        res.json(statusBody({ ...req.fin, state }, personId(req)));
    });

    // ---- resumen del mes ----
    app.get('/api/public/mi/fin/summary', ...mid(), (req, res) => {
        const month = ef.readMonth(req.query.month);
        res.json({ ...fin.summary(personId(req), month, ef.readBookView(req.query.book)), currency: req.fin.state.currency, plan: fin.proj.planState(personId(req), ef.todayUtc()) });
    });

    // un periodo corto pedido por pantalla: false = no vino · null = mal pedido · { from, to } = hasta 31 días que ya empezaron
    const shortRange = (query, today) => {
        if (query.from === undefined && query.to === undefined) return false;
        const range = ef.readRange(query.from, query.to);
        if (!range || range.from > today || range.from < `${Number(today.slice(0, 4)) - 6}-01-01`) return null;
        return Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`) < 31 * 86400000 ? range : null;
    };

    // ---- «Resumen»: cómo estoy hoy y cómo llego al cierre (mismo permiso y mismo límite que el resumen del mes; solo lectura) ----
    app.get('/api/public/mi/fin/outlook', ...mid(), (req, res) => {
        const today = ef.readRange(req.query.today, req.query.today) ? String(req.query.today) : '';
        if (!today) return bad(res, 'DATE');
        // «from» y «to» = una semana, una catorcena o una quincena (hasta 31 días, puede cruzar de mes); sin ellos, el mes de siempre
        const range = shortRange(req.query, today);
        if (range === null) return bad(res, 'DATE');
        if (range) return res.json({ ...fin.outlookRange(personId(req), { ...range, today }), currency: req.fin.state.currency });
        const month = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(String(req.query.month)) ? String(req.query.month) : today.slice(0, 7);
        const out = fin.outlook(personId(req), { month, today, endDay: req.query.end === '15' ? 15 : 0 });
        if (!out) return bad(res, 'DATE'); // un mes que todavía no llega se ve en «Proyección»
        res.json({ ...out, currency: req.fin.state.currency });
    });

    // ---- con qué comparar la línea del «Resumen»: los meses ya cerrados y el plan del periodo (solo lectura) ----
    app.get('/api/public/mi/fin/compare', ...mid(), (req, res) => {
        const today = ef.readRange(req.query.today, req.query.today) ? String(req.query.today) : '';
        const range = today ? shortRange(req.query, today) : null;
        if (!range) return bad(res, 'DATE');
        res.json({ ...fin.compareLines(personId(req), { ...range, today }), currency: req.fin.state.currency });
    });

    // ---- últimos meses para el gráfico del Resumen (solo lectura; misma puerta y mismo límite que el resumen) ----
    app.get('/api/public/mi/fin/trend', ...mid(), (req, res) => {
        const to = ef.readTrendTo(req.query.to);
        const count = ef.readTrendMonths(req.query.months);
        res.json({ ...fin.trend(personId(req), to, count, ef.readBookView(req.query.book)), currency: req.fin.state.currency });
    });

    // ---- movimientos ----
    app.get('/api/public/mi/fin/movements', ...mid(), (req, res) => {
        const month = ef.readMonthOrAll(req.query.month);
        const range = ef.readRange(req.query.from, req.query.to); // «from» y «to» (un día o un periodo) mandan sobre «month»
        res.json({ month: range ? '' : month, ...fin.listMovements(personId(req), month, { limit: req.query.limit, offset: req.query.offset, kind: ef.readKindFilter(req.query.kind), range, book: ef.readBookView(req.query.book) }) });
    });

    // ---- un periodo por días (quincena, mes o año) para Análisis y Mis movimientos ----
    app.get('/api/public/mi/fin/days', ...mid(), (req, res) => {
        const range = ef.readRange(req.query.from, req.query.to);
        if (!range) return bad(res, 'DATE');
        res.json({ ...fin.periodTotals(personId(req), range, ef.readBookView(req.query.book)), currency: req.fin.state.currency });
    });
    // ---- estados financieros, cuentas T e indicadores de un periodo (parte 2) ----
    app.get('/api/public/mi/fin/statements', ...mid(), (req, res) => {
        const range = ef.readRange(req.query.from, req.query.to);
        if (!range) return bad(res, 'DATE');
        const today = ef.readRange(req.query.today, req.query.today) ? req.query.today : '';
        res.json({ ...fin.statements(personId(req), range, ef.readBookView(req.query.book), today), currency: req.fin.state.currency });
    });
    app.post('/api/public/mi/fin/movements', ...midWrite(), (req, res) => {
        const book = ef.readBookId((req.body || {}).book);
        if (book < 0) return bad(res, 'BOOK');
        const parsed = ef.readMovement(req.body, { biz: book > 0 });
        if (parsed.code) return bad(res, parsed.code);
        const f = { ...parsed.fields, book, card: idOf((req.body || {}).card) };
        // un movimiento personal puede decir de qué día proyectado es: queda ligado a él
        const plan = book === 0 && req.body && typeof req.body.plan === 'object' ? req.body.plan : null;
        const already = fin.findByUid(personId(req), f.uid);
        if (already) { if (plan) fin.proj.linkPlan(personId(req), already.id, plan); return res.json({ movement: movementJson(already), already: true }); } // la misma captura enviada otra vez (sin internet): no se duplica
        // «take» (Registro rápido): queda con la clasificación y el nombre de la proyección, igual que con «Ya pasó»
        const target = plan && plan.take ? fin.proj.planTarget(personId(req), f.kind, plan) : null;
        if (target) { f.category = target.category; if (!f.note) f.note = target.name; }
        if (!fin.hasBook(personId(req), book)) return bad(res, 'BOOK'); // el libro ya no existe
        if (!(req.body || {}).force) {
            const suspect = fin.findSuspect(personId(req), f);
            if (suspect) return bad(res, 'DUPLICATE_SUSPECT', 409, { existing: movementJson(suspect) });
        }
        const made = fin.createMovement(personId(req), f);
        if (made.error) return bad(res, made.error, 409);
        if (plan) fin.proj.linkPlan(personId(req), made.movement.id, plan);
        if (f.kind === 'expense' && !made.already) fin.buy.todoAdd(personId(req), made.movement.id); // queda en «Por completar» (sus evidencias y los datos del ticket)
        res.status(made.already ? 200 : 201).json({ movement: movementJson(made.movement), already: !!made.already });
    });
    app.put('/api/public/mi/fin/movements/:id', ...midWrite(), (req, res) => {
        const cur = fin.getMovement(personId(req), idOf(req.params.id));
        if (!cur) return bad(res, 'NOT_FOUND', 404);
        if (cur.item) return bad(res, 'LINKED', 409);
        if (cur.pair) return bad(res, 'PAIR', 409);
        if (ef.FIXED_CATEGORIES.includes(cur.category)) return bad(res, 'LINKED', 409); // el saldo inicial y el dinero de un préstamo se cambian donde se anotaron
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const book = b.book === undefined ? cur.book : ef.readBookId(b.book);
        if (book < 0 || !fin.hasBook(personId(req), book)) return bad(res, 'BOOK');
        // lo que no viene se queda como estaba; todo se vuelve a revisar completo
        const merged = {
            uid: cur.uid, kind: b.kind !== undefined ? b.kind : cur.kind, amount: b.amount !== undefined ? b.amount : ef.centsText(cur.amountCents), category: b.category !== undefined ? b.category : cur.category,
            account: b.account !== undefined ? b.account : cur.account, date: b.date !== undefined ? b.date : cur.date, note: b.note !== undefined ? b.note : cur.note,
        };
        const parsed = ef.readMovement(merged, { nowMs: Date.now(), biz: book > 0 });
        if (parsed.code) return bad(res, parsed.code);
        const out = fin.updateMovement(personId(req), cur.id, { ...parsed.fields, book, card: b.card === undefined ? cur.card : idOf(b.card) });
        if (out.error) return bad(res, out.error, 404);
        if (parsed.fields.kind !== cur.kind || book !== cur.book) fin.proj.unlinkMovement(personId(req), cur.id);
        res.json({ movement: movementJson(out.movement) });
    });
    // Borrar un movimiento se permite aun con el servicio en pausa (es SU dato)
    app.delete('/api/public/mi/fin/movements/:id', ...read, writeLimiter, gate(), (req, res) => {
        const out = fin.deleteMovement(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });

    // ---- «Mis libros» y «Pasar entre libros» (2026-12-26) ----
    app.post('/api/public/mi/fin/books', ...midWrite(), (req, res) => {
        const parsed = ef.readBook(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = fin.createBook(personId(req), parsed.fields);
        if (out.error) return bad(res, out.error, 409);
        res.status(201).json(out);
    });
    app.put('/api/public/mi/fin/books/:id', ...midWrite(), (req, res) => {
        const parsed = ef.readBook(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = fin.updateBook(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 409);
        res.json(out);
    });
    app.delete('/api/public/mi/fin/books/:id', ...read, writeLimiter, gate(), (req, res) => {
        const out = fin.deleteBook(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json(out);
    });
    app.post('/api/public/mi/fin/transfers', ...midWrite(), (req, res) => {
        const parsed = ef.readTransfer(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = fin.createTransfer(personId(req), parsed.fields);
        if (out.error) return bad(res, out.error, 409);
        res.status(out.already ? 200 : 201).json({ ok: true, already: !!out.already });
    });

    // ---- «necesario o gusto» de un gasto y «Mi reparto» (2026-12-26) ----
    app.put('/api/public/mi/fin/movements/:id/need', ...midWrite(), (req, res) => {
        const need = (req.body || {}).need;
        if (!ef.NEEDS.includes(need)) return bad(res, 'NOTHING');
        const out = fin.setNeed(personId(req), idOf(req.params.id), need);
        if (out.error) return bad(res, out.error, 404);
        res.json({ movement: movementJson(out.movement) });
    });
    app.put('/api/public/mi/fin/split', ...midWrite(), (req, res) => {
        const parsed = ef.readSplit(req.body);
        if (parsed.code) return bad(res, parsed.code);
        res.json({ split: fin.setSplit(personId(req), parsed.split) });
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
        const all = req.body && typeof req.body === 'object' ? req.body.budgets : undefined; // «Mi presupuesto»: todos los topes en un solo Guardar
        if (all !== undefined) {
            const many = ef.readBudgets(all);
            if (many.code) return bad(res, many.code, 400, { category: many.category });
            return res.json({ budgets: fin.setBudgets(personId(req), many.list) });
        }
        const parsed = ef.readBudget(req.body);
        if (parsed.code) return bad(res, parsed.code);
        res.json({ budgets: fin.setBudget(personId(req), parsed.category, parsed.cents) });
    });

    // ---- «Con cuánto empiezo»: lo que tiene hoy en efectivo y en débito; el servidor calcula con cuánto empezó ----
    app.get('/api/public/mi/fin/opening', ...mid(), (req, res) => {
        const book = ef.readBookId(req.query.book);
        if (book < 0 || !fin.hasBook(personId(req), book)) return bad(res, 'BOOK');
        res.json(fin.getStart(personId(req), book));
    });
    app.put('/api/public/mi/fin/opening', ...midWrite(), (req, res) => {
        const book = ef.readBookId((req.body || {}).book);
        if (book < 0) return bad(res, 'BOOK');
        const parsed = ef.readStart(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const today = String((req.body || {}).today || '');
        const out = fin.setStart(personId(req), book, parsed.fields, ef.dateInRange(today, Date.now()) ? today : ef.todayUtc());
        if (out.error) return bad(res, out.error, 409);
        res.json(out);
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

    // ---- deudas, inversiones y préstamos (Daniel, 2026-12-15) ----
    app.get('/api/public/mi/fin/items', ...mid(), (req, res) => { const items = fin.listItems(personId(req)); res.json({ items, totals: fin.itemsTotals(items) }); });
    app.post('/api/public/mi/fin/items', ...midWrite(), (req, res) => {
        const parsed = ef.readItem(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const book = ef.readBookId((req.body || {}).book);
        if (book < 0 || !fin.hasBook(personId(req), book)) return bad(res, 'BOOK');
        const out = fin.createItem(personId(req), { ...parsed.fields, book });
        if (out.error) return bad(res, out.error, 409);
        res.status(201).json(out);
    });
    app.get('/api/public/mi/fin/items/:id', ...mid(), (req, res) => {
        const out = fin.getItem(personId(req), idOf(req.params.id));
        if (!out) return bad(res, 'NOT_FOUND', 404);
        res.json(out);
    });
    app.put('/api/public/mi/fin/items/:id', ...midWrite(), (req, res) => {
        const parsed = ef.readItem(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if ((req.body || {}).book !== undefined) {
            const book = ef.readBookId(req.body.book);
            if (book < 0 || !fin.hasBook(personId(req), book)) return bad(res, 'BOOK');
            parsed.fields.book = book;
        }
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = fin.updateItem(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 409);
        res.json(out);
    });
    // Borrar es decisión de la persona: se permite siempre con sesión (los movimientos que ya se anotaron se quedan en el historial)
    app.delete('/api/public/mi/fin/items/:id', ...read, writeLimiter, gate(), (req, res) => {
        const out = fin.deleteItem(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });
    app.post('/api/public/mi/fin/items/:id/events', ...midWrite(), (req, res) => {
        const id = idOf(req.params.id);
        const cur = fin.getItem(personId(req), id);
        if (!cur) return bad(res, 'NOT_FOUND', 404);
        const parsed = ef.readItemEvent(req.body, cur.item.kind);
        if (parsed.code) return bad(res, parsed.code);
        const out = fin.addItemEvent(personId(req), id, parsed.fields);
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 409);
        res.status(out.already ? 200 : 201).json(out);
    });
    app.delete('/api/public/mi/fin/items/:id/events/:eid', ...read, writeLimiter, gate(), (req, res) => {
        const out = fin.deleteItemEvent(personId(req), idOf(req.params.id), idOf(req.params.eid));
        if (out.error) return bad(res, out.error, 404);
        res.json(out);
    });
    app.get('/api/public/mi/fin/export-items', ...read, exportLimiter, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-debts-and-investments' : 'mis-deudas-e-inversiones'}.csv"`, 'X-Content-Type-Options': 'nosniff' });
        res.send(ef.buildItemsCsv(fin.listItems(personId(req)), lang));
    });

    // La proyección y las tandas: también son suyas, así que se pueden bajar siempre que haya sesión (igual que los movimientos)
    app.get('/api/public/mi/fin/export-plan', ...read, exportLimiter, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-projection' : 'mi-proyeccion'}.csv"`, 'X-Content-Type-Options': 'nosniff' });
        res.send(ef.buildPlanCsv(fin.proj.listPlan(personId(req)), fin.proj.listTandas(personId(req)), lang));
    });

    // ---- descargar mis movimientos (CSV para Excel; las celdas que empiezan con = + - @ van protegidas contra fórmulas) ----
    // SIN la puerta del servicio (Pulido de Mi cartera): es SU dato, así que se puede descargar SIEMPRE que haya sesión, aunque el interruptor global esté apagado, el servicio en pausa o no haya aceptado el aviso (capturar y ver siguen cerrados).
    app.get('/api/public/mi/fin/export', ...read, exportLimiter, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-movements' : 'mis-movimientos'}.csv"`, 'X-Content-Type-Options': 'nosniff' });
        res.send(ef.buildCsv(fin.allMovements(personId(req)), lang, fin.listBooks(personId(req))));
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

    // «Por comprar» (2026-12-26): la lista de compras, leer el ticket y «Ya lo compré» (endFinanceBuyRoutes.js), con la misma puerta de Finanzas
    require('./endFinanceBuyRoutes')(app, { fin, read, gate, mid, midWrite, limiter, bad, idOf, personId, reader: require('./endConstanciaReader') });
    // «Mi súper» (2027-01-01): el menú de la semana y la lista para la tienda (endFinanceSuperRoutes.js), con la misma puerta
    require('./endFinanceSuperRoutes')(app, { fin, mid, midWrite, bad, personId });
    // Punto de equilibrio y tarjetas con su cuadre (partes 3 y 5 de «Finanzas completas»; endFinancePlanRoutes.js), con la misma puerta
    require('./endFinancePlanRoutes')(app, { fin, read, gate, mid, midWrite, writeLimiter, bad, idOf, personId });
    // «Mi reparto y clasificaciones», proyección del mes y tandas (endFinanceProjRoutes.js), con la misma puerta
    require('./endFinanceProjRoutes')(app, { fin, read, gate, mid, midWrite, writeLimiter, bad, idOf, personId });
    // «Tienda» (2026-12-26): comprar directo a los aliados; lleva la misma puerta de Finanzas (endStorePersonRoutes.js)
    const shopRoutes = endStore ? require('./endStorePersonRoutes')(app, { shop: endStore, fin, persons, endCustomers, ecApi, places, info, mid, midWrite, limiter, bad, idOf, personId }) : null;

    // (Ya no hay barrido cada hora: antes borraba a quien llevaba 90 días con el servicio en pausa; sin pausa por negocio nadie pierde sus datos solo.)

    return { meSummary, info, shop: shopRoutes };
};
