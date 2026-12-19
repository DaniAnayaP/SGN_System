'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 2: ADELANTO DE QUINCENA. Las rutas de la PERSONA (/api/public/mi/adv/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
// Las rutas de la empresa (confirmar la quincena, aprobar, aplicar el descuento) viven en endAdvanceBusinessRoutes.js y las del equipo de SGN (el interruptor y los ajustes) en endAdvanceAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor:
//   · DOS interruptores globales: «Oportunidades para clientes» (Invertir) Y «Adelanto de quincena». Con cualquiera apagado TODAS estas rutas contestan 403 ADV_OFF y /me dice opportunities.advance.visible = false
//     (la app ni muestra la sección: sin parpadeo). Los dos se apagan por omisión.
//   · Toda ruta exige la sesión de la persona y filtra por SU id y por SUS vínculos con los negocios: el trabajador sale de ec_person_links, así que nadie pide con la quincena de otra persona ni de otro negocio,
//     ni lee adelantos ajenos. Un número que no es suyo contesta igual que uno que no existe (404).
//   · El tope y el costo se calculan AQUÍ con la quincena que confirmó la empresa y los ajustes de SGN; la pantalla solo los enseña. Múltiplos de $50, mínimo, un adelanto vigente a la vez y una quincena no se usa dos veces.
//   · Pedir exige la casilla de autorización por escrito del descuento y el PIN REAL de la persona (mismo límite de intentos y bloqueo que su cuenta). El PIN no se guarda ni sale en ningún historial.
//   · SGN no mueve dinero: solo anota. La empresa aprueba y descuenta de su nómina; la persona puede cancelar mientras siga «Pedido».
//   · Los errores salen como códigos; la página los escribe en su idioma. Las respuestas no se guardan en caché (secure).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const ep = require('./endPersons');
const ea = require('./endAdvance');

const HTTP = {
    NOT_FOUND: 404, STATE: 409, IN_USE: 409, PERIOD_PAST: 409, DISPUTED: 409, ALREADY_LIVE: 409, PERIOD_USED: 409, CAP_BELOW_MIN: 409,
};

module.exports = function registerEndAdvanceRoutes(app, deps) {
    const { rateLimit, endAdvance: adv, endOpportunities: opp, endLoan: loan, access, endPersons: store, ecApi, getClientById, withPerson, secure, pageLimiter, verifyPassword, logTableChange } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const ipLimiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const askLimiter = limiter(10 * 60 * 1000, 20);
    const askIpLimiter = ipLimiter(10 * 60 * 1000, 60);
    const smallLimiter = limiter(10 * 60 * 1000, 40);
    const bad = (res, code, status, extra = {}) => res.status(status || HTTP[code] || 400).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

    // Puerta de cada ruta: cualquiera de los dos interruptores apagado => 403 ADV_OFF
    // UMBRAL (2026-12-15): Adelanto de quincena NO es una de las siete fichas: sigue necesitando SU interruptor global abierto (no se abre con una prueba), y además la persona debe tener abierto Inversiones o Préstamos
    // (las pestañas de Oportunidades donde vive); el interruptor viejo de Oportunidades en CERRADO ya no bloquea (solo cierra el botón «Cerrar este servicio a todas las personas»).
    const serviceOpen = (personIdValue) => adv.isEnabled() && (access ? (access.can(personIdValue, 'invest') || access.can(personIdValue, 'loans')) : opp.isEnabled());
    const gate = (req, res, next) => (serviceOpen(req.mi.person.id) ? next() : bad(res, 'ADV_OFF', 403));
    const read = [pageLimiter, secure, withPerson, gate];

    const businessName = (clientId) => {
        const view = ecApi && ecApi.viewOfClient ? ecApi.viewOfClient(clientId) : null;
        const client = getClientById ? getClientById(clientId) : null;
        return view ? view.name : (client ? client.company_name : '');
    };
    const utc = (ts) => (ts ? `${String(ts).replace(' ', 'T')}Z` : ''); // la base guarda «2026-12-12 10:30:00» en UTC; la página recibe la hora con su «Z»
    // El adelanto como lo ve la persona: nada de quién lo decidió ni de otras personas
    const requestBody = (r) => ({
        id: r.id, businessName: businessName(r.clientId), payDate: r.payDate, amountPesos: r.amountPesos, costPesos: r.costPesos, totalPesos: r.totalPesos, status: r.status, requestedAt: utc(r.requestedAt),
        decidedAt: utc(r.decidedAt), rejectReason: r.status === 'rejected' ? r.rejectReason : '', deductedAt: utc(r.deductedAt), canCancel: ea.canTransition('cancel', r.status, 'person'),
    });
    const settingsBody = (s) => ({ capPct: s.capPct, costPct: s.costBp / 100, costBp: s.costBp, minPesos: s.minPesos, stepPesos: ea.STEP_PESOS });
    // Cada lugar donde la persona trabaja (con su negocio ya ligado) y la quincena que la empresa confirmó, o que no la ha confirmado
    function workplacesBody(personId, settings) {
        return adv.personWorkplaces(personId).map((w) => {
            const conf = adv.openConfirmation(w.id);
            return {
                workerId: w.id, businessName: businessName(w.clientId), state: !conf ? 'none' : conf.disputedAt ? 'disputed' : 'confirmed',
                confirmation: conf ? { id: conf.id, payDate: conf.payDate, netPesos: conf.netPesos, maxPesos: ea.maxPesos(conf.netPesos, settings.capPct), disputed: !!conf.disputedAt } : null,
            };
        });
    }
    function stateBody(personId) {
        const settings = adv.getSettings();
        const live = adv.liveRequestOfPerson(personId);
        return {
            settings: settingsBody(settings), authVersion: ea.AUTH_VERSION, authMarker: ea.AUTH_MARKER, workplaces: workplacesBody(personId, settings),
            prefs: { view: loan ? loan.viewPref(personId) : '' }, current: live ? requestBody(live) : null, history: adv.listRequestsOfPerson(personId, 12).filter((r) => !live || r.id !== live.id).map(requestBody),
        };
    }
    // El trabajador de ESTA persona dueño de una confirmación (por sus vínculos): si no es suyo, no existe
    function ownConfirmation(personId, confirmationId) {
        for (const w of adv.personWorkplaces(personId)) {
            const conf = adv.getConfirmation(w.clientId, confirmationId);
            if (conf && conf.workerId === w.id) return { worker: w, conf };
        }
        return null;
    }
    const logPerson = (r, action, fieldKey, oldValue, newValue) => {
        try {
            logTableChange({ clientId: r.clientId, tableKey: 'ec-adv-pedidos', recordId: r.id, recordLabel: `#${r.id} · ${r.workerName || ''}`.trim(), action, fieldKey, oldValue, newValue, changedBy: 'Persona (app)' });
        } catch { /* el historial no tumba el adelanto */ }
    };
    const money = (n) => `$${Number(n).toLocaleString('en-US')}`;

    app.get('/api/public/mi/adv', ...read, (req, res) => res.json(stateBody(req.mi.person.id)));

    // ---- la vista que la persona escoge para pedir (Pestañas / Tarjetas / Botones): es UNA sola para Préstamos y Adelanto, guardada en su cuenta (endLoanDb.viewPref) ----
    app.post('/api/public/mi/adv/view', ...read, smallLimiter, (req, res) => {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const view = asText(body.view);
        if (!loan || !loan.VIEWS.includes(view)) return bad(res, 'VIEW', 400);
        loan.setViewPref(req.mi.person.id, view);
        res.json({ prefs: { view: loan.viewPref(req.mi.person.id) } });
    });

    // ---- pedir mi adelanto: casilla de autorización + PIN real ----
    app.post('/api/public/mi/adv/request', ...read, askIpLimiter, askLimiter, async (req, res) => {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const person = req.mi.person;
        const confirmationId = idOf(body.confirmationId);
        if (!confirmationId) return bad(res, 'NOT_FOUND');
        if (body.ack !== true) return bad(res, 'ACK', 400);
        const pin = asText(body.pin);
        if (!ec.validPin(pin)) return bad(res, 'PIN', 400);
        const own = ownConfirmation(person.id, confirmationId);
        if (!own) return bad(res, 'NOT_FOUND');
        // todo lo demás se revisa ANTES del PIN: un pedido inválido no gasta intentos
        const pre = adv.checkRequest({ personId: person.id, worker: own.worker, confirmationId, amountRaw: body.amount });
        if (pre.error) return bad(res, pre.error, undefined, pre.detail !== undefined ? { detail: pre.detail } : {});
        if (store.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = store.registerFailedLogin(person);
            if (store.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_PIN', 401, { attemptsLeft: Math.max(0, ep.PIN_MAX_FAILS - after.failedAttempts) });
        }
        store.resetFailedLogin(person);
        const made = adv.createRequest({ personId: person.id, worker: own.worker, confirmationId, amountRaw: body.amount });
        if (made.error) return bad(res, made.error, undefined, made.detail !== undefined ? { detail: made.detail } : {});
        logPerson(made.request, 'create', 'main.colAdvReqStatus', '', `${ea.STATUS_ES.requested} · ${money(made.request.amountPesos)} + ${money(made.request.costPesos)}`);
        res.status(201).json({ request: requestBody(made.request), ...stateBody(person.id) });
    });

    // ---- cancelar mientras siga «Pedido» ----
    app.post('/api/public/mi/adv/:id/cancel', ...read, smallLimiter, (req, res) => {
        const out = adv.cancelByPerson(req.mi.person.id, idOf(req.params.id));
        if (out.error) return bad(res, out.error);
        logPerson(out.request, 'update', 'main.colAdvReqStatus', ea.STATUS_ES[out.before.status], ea.STATUS_ES.cancelled);
        res.json({ request: requestBody(out.request), ...stateBody(req.mi.person.id) });
    });

    // ---- «mi quincena no es esa»: queda anotado para la empresa y mientras tanto no se pide sobre esa quincena ----
    app.post('/api/public/mi/adv/dispute', ...read, smallLimiter, (req, res) => {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const confirmationId = idOf(body.confirmationId);
        const own = confirmationId ? ownConfirmation(req.mi.person.id, confirmationId) : null;
        if (!own) return bad(res, 'NOT_FOUND');
        const note = ea.readShortText(body.note, ea.NOTE_MAX, { required: false });
        if (note.code) return bad(res, note.code, 400);
        const out = adv.dispute(own.worker.clientId, confirmationId, note.text);
        if (out.error) return bad(res, out.error);
        try {
            logTableChange({ clientId: own.worker.clientId, tableKey: 'ec-adv-quincenas', recordId: out.confirmation.id, recordLabel: `${own.worker.name} · ${out.confirmation.payDate}`, action: 'update', fieldKey: 'main.colAdvConfState', oldValue: out.before.disputedAt ? 'La persona avisó' : 'Confirmada', newValue: 'La persona avisó que no es esa', changedBy: 'Persona (app)' });
        } catch { /* igual */ }
        res.json(stateBody(req.mi.person.id));
    });

    // Lo que /me dice: la sección solo sale con los DOS interruptores abiertos y si la persona tiene un negocio donde la empresa la dio de alta (o un adelanto en curso)
    const meSummary = (person) => ({ visible: !!(person && serviceOpen(person.id) && (adv.personWorkplaces(person.id).length > 0 || adv.liveRequestOfPerson(person.id))) });
    return { meSummary };
};
