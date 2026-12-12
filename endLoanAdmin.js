'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 3: PRÉSTAMOS CON UN PRESTAMISTA ALIADO. Las rutas del EQUIPO DE SGN (/api/admin/loans*) de la pantalla «Préstamos con aliados» (Admin-PrestamosAliados.html, Servicio a Cliente):
// abrir o cerrar el interruptor global (APAGADO por omisión), cambiar los niveles, la cuota máxima y los meses mínimos, dar de alta a los aliados (prestamistas) y anotar lo que el aliado le dice a SGN: revisar, aprobar,
// rechazar, depósito, pagos y atrasos. server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endLoanRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Préstamos con aliados» (saas-loans) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la
//     enseñe bloqueada). Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): controles::a0 abrir o cerrar el servicio · a1 cambiar niveles, cuota máxima y meses mínimos · aliados::a0 crear · a1 editar · a2 activar o pausar ·
//     solicitudes::a0 pasar a revisión · a1 aprobar · a2 rechazar · prestamos::a0 anotar el depósito · a1 anotar un pago · a2 marcar un atraso.
//   · El servicio solo funciona con ESTE interruptor Y el de «Oportunidades para clientes» (Invertir) abiertos.
//   · PRIVACIDAD: del interesado el equipo ve SOLO lo que la persona aceptó compartir: su nombre, su celular, su nivel, el monto, el plazo y un resumen de NÚMEROS de sus ingresos (7 días). Nunca la Finanzas completa, notas,
//     categorías, fotos, espacios compartidos, sexo, edad ni apodo. Pasados los 7 días (o si la persona lo quita) el resumen se borra.
//   · SGN y el aliado NO mueven dinero: el depósito y los pagos solo se ANOTAN, y cada uno queda en el historial de su tabla.
// ---------------------------------------------------------------------------
const el = require('./endLoan');

const ITEM = 'saas-loans';
const TABLE_KEYS = { allies: 'prestamos-aliados', requests: 'prestamos-solicitudes', loans: 'prestamos-prestamos', payments: 'prestamos-pagos' };
const LEAVES = {
    toggle: 'controles::a0', settings: 'controles::a1', createAlly: 'aliados::a0', editAlly: 'aliados::a1', statusAlly: 'aliados::a2',
    review: 'solicitudes::a0', approve: 'solicitudes::a1', reject: 'solicitudes::a2', deposit: 'prestamos::a0', pay: 'prestamos::a1', late: 'prestamos::a2',
};
const MESSAGES = {
    ENABLED: 'Elige si «Préstamos con aliados» queda abierto o cerrado.', LEVELS: 'Los 5 niveles van de menor a mayor, en múltiplos de $50 y hasta $100,000.', CUOTA_PCT: 'La cuota máxima va de 5 % a 50 % del ingreso mensual, en números enteros.',
    MIN_MONTHS: 'Los meses mínimos van de 1 a 12.', NOTHING: 'No hay nada que cambiar.', FORBIDDEN: 'No tienes permiso para hacer esto.', NAME: 'Escribe el nombre del aliado (hasta 80 letras).',
    COST_PCT: 'El costo va de 0 % a 10 % por quincena, con máximo dos decimales.', TERMS: 'Escribe de 1 a 6 plazos distintos, en quincenas (de 1 a 12), separados por comas.', MAX_PESOS: 'El monto más alto va de $50 a $100,000, en múltiplos de $50.',
    EXAMPLE: 'La marca de ejemplo no es válida.', NOT_FOUND: 'Eso ya no existe.', TOO_MANY_ALLIES: 'Ya hay el máximo de aliados.', STATUS: 'Ese cambio de estado no se puede hacer desde el estado actual.',
    ALLY_LOCKED: 'Este aliado tiene solicitudes o préstamos en curso: no se puede cambiar el costo, los plazos ni el monto más alto. Pausa al aliado y espera a que se cierren.', ACTION: 'Esa acción no existe.',
    STATE: 'Esa solicitud ya no está en un estado que permita esa acción.', ANONYMOUS: 'La persona borró su cuenta: esa solicitud ya no se puede atender.', REASON: 'Escribe el motivo (hasta 140 letras).',
    DEPOSIT_DATE: 'Escribe la fecha del depósito (como mucho 60 días atrás, no del futuro).', DEPOSIT_DATE_BEFORE: 'La fecha del depósito no puede ser anterior a lo ya anotado.', PAY_AMOUNT: 'Escribe el pago en pesos enteros, mayor a cero.',
    PAY_OVER: 'El pago es mayor a lo que falta pagar.', PAY_DATE: 'Escribe la fecha del pago (como mucho 60 días atrás, no del futuro).', PAY_DATE_BEFORE: 'El pago no puede ser anterior al depósito.', ALREADY_LIVE: 'La persona ya tiene otra solicitud o préstamo en curso.',
};
const ALLY_STATUS_ES = el.ALLY_STATUS_ES;
const pctText = (bp) => `${bp / 100} %`;
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
const ALLY_LOG = {
    name: ['main.lnFieldName', (a) => a.name], costBp: ['main.lnFieldCost', (a) => pctText(a.costBp)], terms: ['main.lnFieldTerms', (a) => a.terms.join(', ')],
    maxPesos: ['main.lnFieldMax', (a) => el.money(a.maxPesos)], isExample: ['main.lnFieldExample', (a) => (a.isExample ? 'Sí' : 'No')],
};
const ACTION_EVENT = { review: 'review', approve: 'approved', reject: 'rejected', deposit: 'deposited', pay: 'payment', late: 'late' };

module.exports = function registerEndLoanAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endLoan: loan, endOpportunities: opp } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a los Préstamos con aliados.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.', ...extra });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const statusOf = (done) => (done === 'NOT_FOUND' ? 404 : done === 'NOTHING' ? 400 : 409);

    const allyBody = (a) => {
        const live = loan.liveCountOfAlly(a.id);
        return { id: a.id, name: a.name, status: a.status, isExample: a.isExample, costPct: a.costBp / 100, terms: a.terms, maxPesos: a.maxPesos, live, locked: live > 0, createdAt: a.createdAt, createdBy: a.createdBy, updatedAt: a.updatedAt, updatedBy: a.updatedBy };
    };
    // Lo que el equipo ve de una persona: lo que ella aceptó compartir (nombre, celular, nivel, monto, plazo y el resumen de números), nada más
    const personBody = (r) => ({ personName: r.anonymous && !el.OPEN_LOAN.includes(r.status) ? '' : r.personName, personPhone: r.anonymous && !el.OPEN_LOAN.includes(r.status) ? '' : r.personPhone, anonymous: r.anonymous });
    const shown = (r, nowMs = Date.now()) => (el.dataStillShared(r, nowMs) && r.summary ? r.summary : null);
    const requestBody = (r) => ({
        id: r.id, allyId: r.allyId, allyName: r.allyName, ...personBody(r), level: r.level, amountPesos: r.amountPesos, terms: r.terms, cuotaPesos: r.cuotaPesos, costPesos: r.costPesos, totalPesos: r.totalPesos, status: r.status,
        requestedAt: r.requestedAt, summary: shown(r), dataUntil: shown(r) ? r.dataExpiresAt : '', dataRevoked: !!r.dataRevokedAt, humanReview: !!r.humanReviewAt, reviewedBy: r.reviewedBy, decidedBy: r.decidedBy, rejectReason: r.rejectReason,
        canReopen: r.status === 'rejected' && !!r.humanReviewAt && el.dataStillShared(r),
    });
    const loanBody = (r) => {
        let next = null;
        if (r.depositOn && r.status !== 'paid') {
            let covered = r.paidPesos;
            next = el.schedule(r.totalPesos, r.terms, r.depositOn).find((s) => { if (covered >= s.pesos) { covered -= s.pesos; return false; } return true; }) || null;
        }
        return {
            id: r.id, allyName: r.allyName, ...personBody(r), level: r.level, amountPesos: r.amountPesos, terms: r.terms, cuotaPesos: r.cuotaPesos, totalPesos: r.totalPesos, requestedAt: r.requestedAt, paidPesos: r.paidPesos, remainingPesos: r.remainingPesos,
            status: r.status, lateCount: r.lateCount, depositOn: r.depositOn || '', depositedAt: r.depositedAt || '', depositedBy: r.depositedBy, nextDue: next ? next.dueOn : '', nextPesos: next ? next.pesos : 0, closedAt: r.closedAt || '',
        };
    };
    const paymentBody = (p) => ({ id: p.id, requestId: p.requestId, allyName: p.allyName, personName: p.anonymous ? '' : p.personName, anonymous: p.anonymous, amountPesos: p.amountPesos, paidOn: p.paidOn, registeredAt: p.registeredAt, registeredBy: p.registeredBy });
    const settingsBody = (s) => ({ levels: s.levels, cuotaPct: s.cuotaPct, minMonths: s.minMonths });
    const capabilities = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const limits = () => ({ name: el.NAME_MAX, levelCount: el.LEVEL_COUNT, stepPesos: el.STEP_PESOS, levelPesos: el.RANGES.levelPesos, cuotaPct: el.RANGES.cuotaPct, minMonths: el.RANGES.minMonths, costPct: [el.ALLY_RANGES.costBp[0] / 100, el.ALLY_RANGES.costBp[1] / 100], termsCount: el.ALLY_RANGES.termsCount, term: el.ALLY_RANGES.term, maxPesos: el.ALLY_RANGES.maxPesos, dataDays: el.DATA_DAYS, reason: el.REASON_MAX, window: el.WINDOW_MONTHS });
    const full = (req) => {
        loan.sweep();
        return {
            enabled: loan.isEnabled(), investEnabled: opp.isEnabled(), can: capabilities(req), settings: settingsBody(loan.getSettings()), defaults: { levels: el.DEFAULT_LEVELS, cuotaPct: el.DEFAULTS.cuotaPct, minMonths: el.DEFAULTS.minMonths },
            counts: loan.counts(), allies: loan.listAllies().map(allyBody), requests: loan.listPre().map(requestBody), loans: loan.listLoans().map(loanBody), payments: loan.listPaymentsAdmin().map(paymentBody), limits: limits(),
        };
    };

    app.get('/api/admin/loans', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(full(req));
    });
    // El interruptor global (apagado por omisión)
    app.put('/api/admin/loans/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        const before = loan.isEnabled();
        const after = before === wanted ? before : loan.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEYS.allies, 'mi-loan-switch', 'Préstamos con aliados', 'main.lnFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json(full(req));
    });
    // Los 5 niveles, la cuota máxima y los meses mínimos: valores de ejemplo que SGN ajusta
    app.put('/api/admin/loans/settings', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'settings')) return noLeaf(res);
        const parsed = el.readSettings(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const before = loan.getSettings();
        const after = loan.setSettings(parsed.fields);
        const label = 'Reglas generales';
        if (before.levels.join() !== after.levels.join()) logSaasChange(req, TABLE_KEYS.allies, 'mi-loan-settings', label, 'main.lnFieldLevels', before.levels.map(el.money).join(' · '), after.levels.map(el.money).join(' · '), 'update');
        if (before.cuotaPct !== after.cuotaPct) logSaasChange(req, TABLE_KEYS.allies, 'mi-loan-settings', label, 'main.lnFieldCuota', `${before.cuotaPct} %`, `${after.cuotaPct} %`, 'update');
        if (before.minMonths !== after.minMonths) logSaasChange(req, TABLE_KEYS.allies, 'mi-loan-settings', label, 'main.lnFieldMonths', String(before.minMonths), String(after.minMonths), 'update');
        noStore(res);
        res.json(full(req));
    });

    // ---- aliados ----
    app.post('/api/admin/loans/allies', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'createAlly')) return noLeaf(res);
        const parsed = el.readAlly(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const made = loan.createAlly(parsed.fields, changedByLabel(req));
        if (made.error) return fail(res, made.error, 409);
        logSaasChange(req, TABLE_KEYS.allies, made.ally.id, made.ally.name, 'main.lnFieldAlly', '', made.ally.name, 'create');
        noStore(res);
        res.status(201).json({ ally: allyBody(made.ally) });
    });
    app.put('/api/admin/loans/allies/:id', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'editAlly')) return noLeaf(res);
        const parsed = el.readAlly(req.body, { partial: true });
        if (parsed.code) return fail(res, parsed.code);
        const done = loan.updateAlly(idOf(req.params.id), parsed.fields, changedByLabel(req));
        if (done.error) return fail(res, done.error, statusOf(done.error));
        for (const key of done.changed) {
            const [fieldKey, show] = ALLY_LOG[key] || [];
            if (fieldKey) logSaasChange(req, TABLE_KEYS.allies, done.ally.id, done.ally.name, fieldKey, show(done.before), show(done.ally), 'update');
        }
        noStore(res);
        res.json({ ally: allyBody(done.ally) });
    });
    // Activar (borrador → activo), pausar (activo → en pausa) o reactivar (en pausa → activo)
    app.post('/api/admin/loans/allies/:id/status', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'statusAlly')) return noLeaf(res);
        const status = (req.body || {}).status;
        if (!['active', 'paused'].includes(status)) return fail(res, 'STATUS');
        const done = loan.setAllyStatus(idOf(req.params.id), status, changedByLabel(req));
        if (done.error) return fail(res, done.error, statusOf(done.error));
        logSaasChange(req, TABLE_KEYS.allies, done.ally.id, done.ally.name, 'main.lnFieldStatus', ALLY_STATUS_ES[done.before.status], ALLY_STATUS_ES[done.ally.status], 'update');
        noStore(res);
        res.json({ ally: allyBody(done.ally) });
    });

    // ---- lo que el aliado le dice a SGN: revisar, aprobar, rechazar, depósito, pago y atraso (solo se ANOTA) ----
    app.post('/api/admin/loans/requests/:id/action', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const action = body.action;
        if (!el.LENDER_ACTIONS.includes(action)) return fail(res, 'ACTION');
        if (!can(req, action)) return noLeaf(res);
        const id = idOf(req.params.id);
        const cur = loan.getRequest(id);
        if (!cur) return fail(res, 'NOT_FOUND', 404);
        if (action !== 'review' && !el.canTransition(action, cur.status, 'lender')) return fail(res, 'STATE', 409);
        const opts = {};
        if (action === 'reject') { const r = el.readReason(body.reason); if (r.code) return fail(res, r.code); opts.reason = r.text; }
        if (action === 'deposit') { const d = el.readDate(body.date, { code: 'DEPOSIT_DATE' }); if (d.code) return fail(res, d.code); opts.depositOn = d.date; }
        if (action === 'pay') {
            const p = el.readPayment(body.amount, cur.remainingPesos);
            if (p.code) return fail(res, p.code, 400, p.detail !== undefined ? { detail: p.detail } : {});
            const d = el.readDate(body.date, { notBefore: cur.depositOn || '', code: 'PAY_DATE' });
            if (d.code) return fail(res, d.code);
            opts.amountPesos = p.amount; opts.paidOn = d.date;
        }
        const done = loan.act(id, action, changedByLabel(req), opts);
        if (done.error) return fail(res, done.error, statusOf(done.error), done.detail !== undefined ? { detail: done.detail } : {});
        const label = `#${done.request.id} · ${done.request.allyName}`;
        const key = ['deposit', 'pay', 'late'].includes(action) ? TABLE_KEYS.loans : TABLE_KEYS.requests;
        logSaasChange(req, key, done.request.id, label, 'main.lnFieldStatus', el.STATUS_ES[done.before.status], el.STATUS_ES[done.request.status], 'update');
        if (action === 'reject') logSaasChange(req, key, done.request.id, label, 'main.lnFieldReason', '', clip(opts.reason), 'update');
        if (action === 'deposit') logSaasChange(req, key, done.request.id, label, 'main.lnFieldDeposit', '', `${el.money(done.request.amountPesos)} · ${opts.depositOn}`, 'update');
        if (action === 'late') logSaasChange(req, key, done.request.id, label, 'main.lnFieldLate', String(done.before.lateCount), String(done.request.lateCount), 'update');
        if (action === 'pay') {
            logSaasChange(req, TABLE_KEYS.payments, done.request.id, label, 'main.lnFieldPayment', '', `${el.money(opts.amountPesos)} · ${opts.paidOn}`, 'create');
            logSaasChange(req, key, done.request.id, label, 'main.lnFieldPaid', el.money(done.before.paidPesos), el.money(done.request.paidPesos), 'update');
        }
        noStore(res);
        res.json({ request: requestBody(done.request), loan: loanBody(done.request), event: ACTION_EVENT[action] });
    });

    return { hasScreen, TABLE_KEYS };
};
