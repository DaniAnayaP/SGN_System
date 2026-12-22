'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 3: PRÉSTAMOS CON UN PRESTAMISTA ALIADO. Las rutas de la PERSONA (/api/public/mi/loan/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
// Las rutas del equipo de SGN (aliados, ajustes y lo que anota por el aliado) viven en endLoanAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor:
//   · DOS interruptores globales: «Oportunidades para clientes» (Invertir) Y «Préstamos con aliados». Con cualquiera apagado (así empiezan) TODAS estas rutas contestan 403 LOAN_OFF y /me dice opportunities.loan.visible = false
//     (la app ni muestra la sección: sin parpadeo).
//   · Toda ruta exige la sesión de la persona y filtra por SU id: nadie ve ni mueve los préstamos de otra persona (un número ajeno contesta igual que uno que no existe, 404).
//   · El nivel, el tope, el costo, la cuota y el tope por ingreso se calculan AQUÍ (endLoan.js) con el historial de la persona, sus ingresos y los ajustes de SGN; la pantalla solo los enseña.
//   · Pedir exige la casilla de consentimiento (el resumen de ingresos que se manda) y el PIN REAL de la persona (mismo límite de intentos y bloqueo que su cuenta). El PIN no se guarda ni sale en ningún historial.
//   · El aliado ve SOLO su nombre, su celular, su nivel, el monto y plazo, y un resumen de números de sus ingresos, 7 días y por solicitud. La persona puede quitar ese permiso cuando quiera.
//   · SGN y el aliado NO mueven dinero desde la app: el depósito y los pagos los anota el equipo de SGN cuando el aliado se lo dice. La persona puede cancelar mientras siga «Pedido».
//   · Los errores salen como códigos; la página los escribe en su idioma. Las respuestas no se guardan en caché (secure).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const ep = require('./endPersons');
const el = require('./endLoan');

const HTTP = { NOT_FOUND: 404, STATE: 409, ALREADY_LIVE: 409, ALLY: 409, ALLY_BELOW_MIN: 409, TOO_MANY: 409, ALREADY_ASKED: 409, DATA_GONE: 409, NO_DATA: 409, MONTHS: 409, INCOME_CAP: 409, INCOME_LOW: 409 };

module.exports = function registerEndLoanRoutes(app, deps) {
    const { rateLimit, endLoan: loan, endOpportunities: opp, access, endPersons: store, withPerson, secure, pageLimiter, verifyPassword, logSaasTableChange, verifyGate, verifyInfo } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const ipLimiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const askLimiter = limiter(10 * 60 * 1000, 30);
    const quoteLimiter = limiter(10 * 60 * 1000, 120);
    const askIpLimiter = ipLimiter(10 * 60 * 1000, 60);
    const smallLimiter = limiter(10 * 60 * 1000, 40);
    const bad = (res, code, status, extra = {}) => res.status(status || HTTP[code] || 400).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

    // Puerta de cada ruta: cualquiera de los dos interruptores apagado => 403 LOAN_OFF
    // UMBRAL (2026-12-15): «Préstamos» lo abre la prueba o el contrato de la persona (no los dos interruptores globales); los interruptores viejos (el suyo o el de Oportunidades) en CERRADO ya no bloquean (solo cierra el botón «Cerrar este servicio a todas las personas»)
    const serviceOpen = (personIdValue) => (access ? access.can(personIdValue, 'loans') : loan.isEnabled() && opp.isEnabled());
    const gate = (req, res, next) => (serviceOpen(req.mi.person.id) ? next() : bad(res, 'LOAN_OFF', 403));
    const read = [pageLimiter, secure, withPerson, gate];

    const utc = (ts) => (ts ? `${String(ts).replace(' ', 'T')}Z` : ''); // la base guarda «2026-12-12 10:30:00» en UTC; la página recibe la hora con su «Z»
    const eventBody = (e) => ({ kind: e.kind, at: utc(e.at), actor: e.actor === 'person' ? 'person' : e.actor === 'lender' ? 'lender' : 'system', detail: e.detail });
    // Las cuotas con lo que ya se pagó: la persona ve cuáles van cubiertas y cuál sigue (el calendario es una guía: la app no confirma pagos)
    function scheduleBody(r) {
        if (!r.depositOn) return { schedule: [], next: null };
        let covered = r.paidPesos;
        const schedule = el.schedule(r.totalPesos, r.terms, r.depositOn).map((s) => { const paid = covered >= s.pesos; if (paid) covered -= s.pesos; return { ...s, paid }; });
        return { schedule, next: schedule.find((s) => !s.paid) || null };
    }
    // El préstamo como lo ve la persona: nada de quién lo decidió ni de otras personas
    function requestBody(r, nowMs = Date.now(), full = false) {
        const sh = el.dataStillShared(r, nowMs) && r.summary;
        const sched = scheduleBody(r);
        const out = {
            id: r.id, allyName: r.allyName, level: r.level, amountPesos: r.amountPesos, terms: r.terms, costPesos: r.costPesos, totalPesos: r.totalPesos, cuotaPesos: r.cuotaPesos, status: r.status, requestedAt: utc(r.requestedAt),
            decidedAt: utc(r.decidedAt), rejectReason: r.status === 'rejected' ? r.rejectReason : '', depositOn: r.depositOn || '', paidPesos: r.paidPesos, remainingPesos: r.remainingPesos, lateCount: r.lateCount, closedAt: utc(r.closedAt),
            next: sched.next, canCancel: el.canTransition('cancel', r.status, 'person'), canRevoke: !!sh, canAskReview: r.status === 'rejected' && !r.humanReviewAt && !!sh, reviewAsked: !!r.humanReviewAt,
            dataUntil: sh ? utc(r.dataExpiresAt) : '', dataCleared: !sh, dataRevoked: !!r.dataRevokedAt, shared: sh ? r.summary : null,
        };
        if (full) { out.schedule = sched.schedule; out.payments = loan.listPaymentsOf(r.id).map((p) => ({ amountPesos: p.amountPesos, paidOn: p.paidOn })); out.events = loan.listEvents(r.id).map(eventBody); }
        return out;
    }
    const incomeBody = (i) => ({ months: i.months, avgPesos: i.avgPesos, minPesos: i.minPesos, maxPesos: i.maxPesos, employerConfirmed: i.employerConfirmed, employerNetPesos: i.employerNetPesos, usedPesos: i.usedPesos, enough: i.enough, minMonths: i.minMonths, window: i.window, series: i.series });
    // Un aliado como lo ve la persona, ya con lo que ELLA puede pedir (por su nivel y por sus ingresos) en cada plazo
    function allyBody(a, ctx) {
        const limit = Math.min(ctx.levelLimit, a.maxPesos);
        const minPesos = ctx.settings.levels[0];
        const byTerms = {};
        for (const t of a.terms) byTerms[t] = ctx.income.enough && limit >= minPesos ? el.maxAmountByIncome({ limitPesos: limit, minPesos, incomeMonthly: ctx.income.usedPesos, cuotaPct: ctx.settings.cuotaPct, costBp: a.costBp, terms: t }) : 0;
        return { id: a.id, name: a.name, isExample: a.isExample, costBp: a.costBp, costPct: a.costBp / 100, terms: a.terms, maxPesos: a.maxPesos, limitPesos: limit, maxByTerms: byTerms };
    }
    function stateBody(person) {
        loan.sweep();
        const ctx = loan.personContext(person.id);
        const live = loan.liveRequestOfPerson(person.id);
        const now = Date.now();
        return {
            settings: { levels: ctx.settings.levels, cuotaPct: ctx.settings.cuotaPct, minMonths: ctx.settings.minMonths, stepPesos: el.STEP_PESOS, dataDays: el.DATA_DAYS },
            level: { level: ctx.level, count: el.LEVEL_COUNT, limitPesos: ctx.levelLimit, bonus: ctx.bonus, loansPaid: ctx.loansPaid },
            income: incomeBody(ctx.income), allies: loan.listActiveAllies().map((a) => allyBody(a, ctx)), prefs: { view: loan.viewPref(person.id) },
            // Verificación del celular: solo cuenta con su interruptor abierto (apagado = { enabled: false } y la pantalla se ve como siempre)
            verify: verifyInfo ? verifyInfo(person) : { enabled: false },
            who: { name: person.name, phone: ec.showPhone(person.phone) }, consentVersion: el.CONSENT_VERSION, consentMarker: el.CONSENT_MARKER,
            current: live ? requestBody(live, now, true) : null, history: loan.listRequestsOfPerson(person.id, 12).filter((r) => !live || r.id !== live.id).map((r) => requestBody(r, now)),
        };
    }
    const logPerson = (r, action, fieldKey, oldValue, newValue) => {
        try {
            logSaasTableChange({ tableKey: 'prestamos-solicitudes', recordId: r.id, recordLabel: `#${r.id} · ${r.allyName}`, action, fieldKey, oldValue, newValue, changedBy: 'Persona (app)' });
        } catch { /* el historial no tumba el préstamo */ }
    };

    app.get('/api/public/mi/loan', ...read, (req, res) => res.json(stateBody(req.mi.person)));
    // gráficos de inicio (endLoanChartsRoutes.js; solo lectura). VA AQUÍ, antes de «/loan/:id», para que «overview» no se lea como un número de préstamo
    require('./endLoanChartsRoutes')(app, { loan, read, personId: (req) => req.mi.person.id, scheduleBody });
    // ---- el simulador: SIEMPRE lo calcula el servidor (costo total, cuota, tope por ingreso); no guarda nada ni pide el PIN ----
    app.get('/api/public/mi/loan/quote', ...read, quoteLimiter, (req, res) => {
        const q = req.query && typeof req.query === 'object' ? req.query : {};
        const pre = loan.checkRequest({ personId: req.mi.person.id, allyId: idOf(q.allyId), amountRaw: asText(q.amount), termsRaw: asText(q.terms) });
        if (pre.error) return bad(res, pre.error, undefined, pre.detail !== undefined ? { detail: pre.detail } : {});
        const c = pre.checked;
        res.json({ quote: { allyId: pre.ally.id, amountPesos: c.amount, terms: c.terms, costBp: pre.ally.costBp, costPesos: c.cost, totalPesos: c.total, cuotaPesos: c.cuota, monthlyPesos: c.burden, capPesos: c.cap } });
    });
    // ---- las cotizaciones de TODOS los plazos del aliado para un mismo monto (las vistas «Tarjetas» y «Botones» las enseñan juntas). Igual que /quote: lo calcula el servidor, no guarda nada ni pide el PIN.
    // Un plazo al que no le alcanza el ingreso sale con su código (ok:false); si el monto o el aliado no sirven para ninguno, contesta el error de siempre. ----
    app.get('/api/public/mi/loan/quotes', ...read, quoteLimiter, (req, res) => {
        const q = req.query && typeof req.query === 'object' ? req.query : {};
        const ally = loan.getAlly(idOf(q.allyId));
        if (!ally || ally.status !== 'active') return bad(res, 'ALLY');
        const quotes = [];
        for (const t of ally.terms) {
            const pre = loan.checkRequest({ personId: req.mi.person.id, allyId: ally.id, amountRaw: asText(q.amount), termsRaw: String(t) });
            if (pre.error) {
                if (pre.error === 'INCOME_CAP' || pre.error === 'INCOME_LOW') { quotes.push({ terms: t, ok: false, code: pre.error, ...(pre.detail !== undefined ? { detail: pre.detail } : {}) }); continue; }
                return bad(res, pre.error, undefined, pre.detail !== undefined ? { detail: pre.detail } : {});
            }
            const c = pre.checked;
            quotes.push({ terms: c.terms, ok: true, costPesos: c.cost, totalPesos: c.total, cuotaPesos: c.cuota, monthlyPesos: c.burden, capPesos: c.cap });
        }
        res.json({ allyId: ally.id, amountPesos: Number(asText(q.amount)) || 0, quotes });
    });
    // ---- la vista que la persona escoge para pedir (Pestañas / Tarjetas / Botones): una sola, en su cuenta ----
    app.post('/api/public/mi/loan/view', ...read, smallLimiter, (req, res) => {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const view = asText(body.view);
        if (!loan.VIEWS.includes(view)) return bad(res, 'VIEW', 400);
        loan.setViewPref(req.mi.person.id, view);
        res.json({ prefs: { view: loan.viewPref(req.mi.person.id) } });
    });
    app.get('/api/public/mi/loan/:id', ...read, (req, res) => {
        loan.sweep();
        const r = loan.getRequestOfPerson(req.mi.person.id, idOf(req.params.id));
        if (!r) return bad(res, 'NOT_FOUND');
        res.json({ request: requestBody(r, Date.now(), true) });
    });

    // ---- pedir mi préstamo: consentimiento + PIN real ----
    app.post('/api/public/mi/loan/request', ...read, askIpLimiter, askLimiter, async (req, res) => {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const person = req.mi.person;
        // Con la verificación del celular abierta, pedir un préstamo exige el celular verificado (sin proveedor queda bloqueado con su propio aviso); apagada, todo sigue como siempre
        const needVerify = verifyGate ? verifyGate(person) : null;
        if (needVerify) return bad(res, needVerify.code, needVerify.status);
        const allyId = idOf(body.allyId);
        if (!allyId) return bad(res, 'ALLY');
        if (body.ack !== true) return bad(res, 'ACK', 400);
        const pin = asText(body.pin);
        if (!ec.validPin(pin)) return bad(res, 'PIN', 400);
        // todo lo demás se revisa ANTES del PIN: un pedido inválido no gasta intentos
        const pre = loan.checkRequest({ personId: person.id, allyId, amountRaw: body.amount, termsRaw: body.terms });
        if (pre.error) return bad(res, pre.error, undefined, pre.detail !== undefined ? { detail: pre.detail } : {});
        if (store.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = store.registerFailedLogin(person);
            if (store.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_PIN', 401, { attemptsLeft: Math.max(0, ep.PIN_MAX_FAILS - after.failedAttempts) });
        }
        store.resetFailedLogin(person);
        const made = loan.createRequest({ person, allyId, amountRaw: body.amount, termsRaw: body.terms, shownPhone: ec.showPhone(person.phone) });
        if (made.error) return bad(res, made.error, undefined, made.detail !== undefined ? { detail: made.detail } : {});
        logPerson(made.request, 'create', 'main.lnFieldStatus', '', `${el.STATUS_ES.requested} · ${el.money(made.request.amountPesos)} · ${made.request.terms}`);
        res.status(201).json({ request: requestBody(made.request, Date.now(), true), ...stateBody(person) });
    });

    // ---- cancelar mientras siga «Pedido» ----
    app.post('/api/public/mi/loan/:id/cancel', ...read, smallLimiter, (req, res) => {
        const out = loan.cancelByPerson(req.mi.person.id, idOf(req.params.id));
        if (out.error) return bad(res, out.error);
        logPerson(out.request, 'update', 'main.lnFieldStatus', el.STATUS_ES[out.before.status], el.STATUS_ES.cancelled);
        res.json(stateBody(req.mi.person));
    });
    // ---- quitar el permiso de datos: el resumen se borra al instante ----
    app.post('/api/public/mi/loan/:id/revoke', ...read, smallLimiter, (req, res) => {
        const out = loan.revokeData(req.mi.person.id, idOf(req.params.id));
        if (out.error) return bad(res, out.error);
        logPerson(out.request, 'update', 'main.lnFieldData', 'Compartido', 'Quitado por la persona');
        res.json(stateBody(req.mi.person));
    });
    // ---- pedir que una persona revise lo rechazado ----
    app.post('/api/public/mi/loan/:id/review', ...read, smallLimiter, (req, res) => {
        const out = loan.askHumanReview(req.mi.person.id, idOf(req.params.id));
        if (out.error) return bad(res, out.error);
        logPerson(out.request, 'update', 'main.lnFieldReview', '', 'Pidió revisión humana');
        res.json(stateBody(req.mi.person));
    });

    // Lo que /me dice: la sección solo sale con los DOS interruptores abiertos
    const meSummary = (person) => ({ visible: !!person && serviceOpen(person.id) });
    return { meSummary };
};
