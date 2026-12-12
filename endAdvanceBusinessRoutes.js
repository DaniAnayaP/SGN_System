'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 2: ADELANTO DE QUINCENA. Las rutas de la EMPRESA (/api/business/adv/*) de la pantalla «Adelantos de quincena» (Mis clientes › Atención a clientes › Mi negocio).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endAdvanceRoutes.js y las del equipo de SGN en endAdvanceAdmin.js.
//
//   · Con sesión del sistema (requireAuth) y el departamento «Mis clientes» contratado. Ver la pantalla = tener su hoja en el árbol (la administración del cliente entra siempre a lo contratado);
//     cada botón (agregar trabajador, confirmar quincena, aprobar, rechazar, aplicar el descuento) pide SU hoja y el servidor la revisa aunque la pantalla ya la enseñe bloqueada.
//   · Con cualquiera de los dos interruptores de SGN apagado («Oportunidades para clientes» o «Adelanto de quincena») TODAS las rutas contestan 403 ADV_OFF.
//   · La empresa ve y toca SOLO lo suyo: sus trabajadores, sus quincenas y sus adelantos (todo se filtra por su cliente). NUNCA ve las finanzas personales de la persona, su perfil de inversionista ni otros préstamos.
//   · La empresa confirma el NETO de la quincena de cada trabajador con cuenta ligada: sin esa confirmación la persona no puede pedir. Aprobar anota el descuento de ESA quincena; «Aplicar el descuento» solo marca que
//     la empresa ya lo descontó de su nómina. SGN no mueve dinero: solo ANOTA.
//   · Toda acción queda en el historial de su tabla (ec-adv-quincenas / ec-adv-pedidos), sin PIN ni datos de más.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const ea = require('./endAdvance');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-adelantos';
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes', pantalla: 'Adelantos de quincena' };
const TABLE_Q = 'ec-adv-quincenas';
const TABLE_R = 'ec-adv-pedidos';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    ADV_OFF: 'El servicio «Adelanto de quincena» todavía no está abierto.',
    ADV_PERIOD: 'Escribe la fecha de pago de la quincena (día, mes y año).',
    ADV_PERIOD_RANGE: 'La fecha de pago no puede ser de una quincena que ya pasó ni estar a más de 45 días.',
    ADV_NET: 'El neto de la quincena va en pesos enteros, mayor a cero.',
    ADV_NOT_FOUND: 'Eso ya no existe.',
    ADV_NOT_LINKED: 'Esa persona ya no tiene su cuenta ligada a tu negocio.',
    ADV_EXISTS: 'Esa persona ya está en la lista de trabajadores.',
    ADV_TOO_MANY: 'Ya llegaste al máximo.',
    ADV_WORKER_INACTIVE: 'Ese trabajador está inactivo.',
    ADV_IN_USE: 'Esa quincena ya tiene un adelanto: no se puede cambiar ni quitar.',
    ADV_STATE: 'Ese adelanto ya no está en un estado que permita esa acción.',
    ADV_REASON: 'Escribe el motivo del rechazo (hasta 140 letras).',
    ADV_ACTIVE: 'Elige si el trabajador queda activo o inactivo.',
    ADV_ACTION: 'Esa acción no existe.',
    ADV_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
};
const fail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: MESSAGES[code] || code, ...extra });

module.exports = function registerEndAdvanceBusinessRoutes(app, deps) {
    const {
        requireAuth, rateLimit, endAdvance: adv, endOpportunities: opp, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel,
    } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 200, standardHeaders: true, legacyHeaders: false, message: { code: 'ADV_RATE', message: MESSAGES.ADV_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const serviceOpen = () => adv.isEnabled() && opp.isEnabled();

    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false, canView: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const btn = (table, col) => admin || canCreateColumn(grants, table, col);
        return {
            contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF),
            canAddWorker: btn(TABLE_Q, 'colAdvAddWorkerAuth'), canConfirm: btn(TABLE_Q, 'colAdvConfirmAuth'),
            canApprove: btn(TABLE_R, 'colAdvApproveAuth'), canReject: btn(TABLE_R, 'colAdvRejectAuth'), canDeduct: btn(TABLE_R, 'colAdvDeductAuth'),
        };
    }
    // null si ya se contestó el error. need = el botón que se exige (además de ver la pantalla)
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || !ab.canView || (need && !ab[need])) { fail(res, 'EC_FORBIDDEN', 403); return null; }
        if (!serviceOpen()) { fail(res, 'ADV_OFF', 403); return null; }
        return ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    // Las 13 columnas de Control Interno que lleva toda tabla (sin centro de costos)
    const ci = (req, createdAt) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, centroCostos: '', createdAt });
    const logChange = (req, tableKey, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue, changedBy: changedByLabel(req),
    });
    const money = (n) => `$${Number(n).toLocaleString('en-US')}`;
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    // ---- cómo sale cada cosa (la persona aparece con su nombre y su celular tapado: lo mismo que la empresa ya conoce de un cliente) ----
    const stateOfConfirmation = (c) => (c.usedStatus ? 'used' : c.disputedAt ? 'disputed' : 'confirmed');
    const confirmationRow = (req, c, workerName) => ({
        id: c.id, kind: 'confirmation', workerId: c.workerId, workerName, payDate: c.payDate, netPesos: c.netPesos, confirmedBy: c.confirmedBy, confirmedAt: c.confirmedAt, state: stateOfConfirmation(c),
        usedStatus: c.usedStatus, disputeNote: c.disputeNote, ...ci(req, c.confirmedAt),
    });
    const placeholderRow = (req, w) => ({
        id: `w${w.id}`, kind: 'worker', workerId: w.id, workerName: w.name, payDate: '', netPesos: null, confirmedBy: '', confirmedAt: '', state: w.active ? 'none' : 'inactive', usedStatus: '', disputeNote: '', ...ci(req, w.createdAt),
    });
    const requestRow = (req, r) => ({
        id: r.id, workerId: r.workerId, workerName: r.workerName, payDate: r.payDate, netPesos: r.netPesos, amountPesos: r.amountPesos, costPesos: r.costPesos, totalPesos: r.totalPesos, status: r.status, requestedAt: r.requestedAt,
        decidedBy: r.decidedBy, decidedAt: r.decidedAt, rejectReason: r.rejectReason, deductedBy: r.deductedBy, deductedAt: r.deductedAt, ...ci(req, r.requestedAt),
    });
    function overview(req, ab) {
        const clientId = req.user.clientId;
        const workers = adv.listWorkers(clientId);
        const names = new Map(workers.map((w) => [w.id, w.name]));
        const rows = adv.listConfirmations(clientId).map((c) => confirmationRow(req, c, names.get(c.workerId) || ''));
        workers.forEach((w) => { if (!w.active || !adv.openConfirmation(w.id)) rows.push(placeholderRow(req, w)); });
        const s = adv.getSettings();
        return {
            abilities: ab, clientId, settings: { capPct: s.capPct, costPct: s.costBp / 100, minPesos: s.minPesos, stepPesos: ea.STEP_PESOS },
            workers: workers.map((w) => ({ id: w.id, name: w.name, phone: ec.maskPhone(w.phone), active: w.active, personLinked: w.personLinked })),
            candidates: ab.canAddWorker ? adv.listCandidates(clientId).map((c) => ({ customerId: c.customerId, name: c.name, phone: ec.maskPhone(c.phone) })) : [],
            confirmations: rows, requests: adv.listRequestsOfClient(clientId).map((r) => requestRow(req, r)),
            limits: { netMax: ea.NET_MAX_PESOS, reason: ea.REASON_MAX, daysAhead: ea.CONFIRM_DAYS_AHEAD }, today: ea.todayIso(),
        };
    }
    const FAIL_STATUS = { NOT_FOUND: 404, NOT_LINKED: 409, EXISTS: 409, TOO_MANY: 409, WORKER_INACTIVE: 409, IN_USE: 409, STATE: 409 };
    const failFrom = (res, code) => fail(res, `ADV_${code}`, FAIL_STATUS[code] || 400);

    app.get('/api/business/adv/overview', requireAuth, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        noStore(res);
        res.json(overview(req, ab));
    });

    // ---- trabajadores ----
    app.post('/api/business/adv/workers', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canAddWorker');
        if (!ab) return;
        const customerId = idOf((req.body || {}).customerId);
        if (!customerId) return failFrom(res, 'NOT_FOUND');
        const made = adv.addWorker(req.user.clientId, customerId, changedByLabel(req));
        if (made.error) return failFrom(res, made.error);
        logChange(req, TABLE_Q, `w${made.worker.id}`, made.worker.name, 'create');
        noStore(res);
        res.status(201).json(overview(req, ab));
    });
    app.put('/api/business/adv/workers/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canAddWorker');
        if (!ab) return;
        const active = (req.body || {}).active;
        if (typeof active !== 'boolean') return fail(res, 'ADV_ACTIVE');
        const out = adv.setWorkerActive(req.user.clientId, idOf(req.params.id), active, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        if (out.before.active !== out.worker.active) logChange(req, TABLE_Q, `w${out.worker.id}`, out.worker.name, 'update', 'main.colAdvConfState', out.before.active ? 'Activo' : 'Inactivo', out.worker.active ? 'Activo' : 'Inactivo');
        noStore(res);
        res.json(overview(req, ab));
    });

    // ---- la quincena que la empresa confirma (el NETO) o deja de confirmar ----
    app.put('/api/business/adv/confirmations', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canConfirm');
        if (!ab) return;
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const workerId = idOf(body.workerId);
        if (!workerId) return failFrom(res, 'NOT_FOUND');
        const read = ea.readConfirmation(body);
        if (read.code) return fail(res, read.code === 'PERIOD' ? 'ADV_PERIOD' : read.code === 'PERIOD_RANGE' ? 'ADV_PERIOD_RANGE' : 'ADV_NET');
        const out = adv.confirmWorker(req.user.clientId, workerId, read.fields.payDate, read.fields.netPesos, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        const label = `${out.worker.name} · ${out.confirmation.payDate}`;
        if (out.before) { if (out.before.netPesos !== out.confirmation.netPesos) logChange(req, TABLE_Q, out.confirmation.id, label, 'update', 'main.colAdvNet', money(out.before.netPesos), money(out.confirmation.netPesos)); }
        else logChange(req, TABLE_Q, out.confirmation.id, label, 'create', 'main.colAdvNet', '', money(out.confirmation.netPesos));
        noStore(res);
        res.json(overview(req, ab));
    });
    app.delete('/api/business/adv/confirmations/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canConfirm');
        if (!ab) return;
        const out = adv.removeConfirmation(req.user.clientId, idOf(req.params.id), changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        logChange(req, TABLE_Q, out.confirmation.id, `${out.worker ? out.worker.name : ''} · ${out.confirmation.payDate}`, 'delete', 'main.colAdvNet', money(out.confirmation.netPesos), '');
        noStore(res);
        res.json(overview(req, ab));
    });

    // ---- los adelantos que pidieron: aprobar (y anotar el descuento de esa quincena), rechazar con motivo, aplicar el descuento ----
    const ACTION_BUTTON = { approve: 'canApprove', reject: 'canReject', deduct: 'canDeduct' };
    app.post('/api/business/adv/requests/:id/:action', requireAuth, writeLimiter, (req, res) => {
        const action = String(req.params.action);
        if (!ea.BUSINESS_ACTIONS.includes(action)) return fail(res, 'ADV_ACTION');
        const ab = gate(req, res, ACTION_BUTTON[action]);
        if (!ab) return;
        let reason = '';
        if (action === 'reject') {
            const r = ea.readShortText((req.body || {}).reason, ea.REASON_MAX, { required: true });
            if (r.code) return fail(res, 'ADV_REASON');
            reason = r.text;
        }
        const out = adv.decide(req.user.clientId, idOf(req.params.id), action, changedByLabel(req), reason);
        if (out.error) return failFrom(res, out.error);
        const label = `#${out.request.id} · ${out.request.workerName}`;
        logChange(req, TABLE_R, out.request.id, label, 'update', 'main.colAdvReqStatus', ea.STATUS_ES[out.before.status], ea.STATUS_ES[out.request.status]);
        if (action === 'approve') logChange(req, TABLE_R, out.request.id, label, 'update', 'main.colAdvReqDeduct', '', out.request.payDate);
        if (action === 'reject') logChange(req, TABLE_R, out.request.id, label, 'update', 'main.colAdvReqReason', '', reason);
        noStore(res);
        res.json(overview(req, ab));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/adv', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
};
