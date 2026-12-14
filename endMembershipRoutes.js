'use strict';
// ---------------------------------------------------------------------------
// COBRO, PIEZA 3 (Daniel, 2026-12-13): las rutas del NEGOCIO (/api/business/ec/members y /api/business/ec/membership/*) de la pantalla «Clientes» (Mis clientes › Atención a clientes › Mi negocio): la lista de sus clientes
// finales con el estado de su suscripción, el precio de SU membresía y los días de prueba, y «Registrar pago» / «Confirmar pago». server.js las registra con UNA llamada. La parte del propio cliente final
// (ver su suscripción y avisar que pagará) vive en endCustomersRoutes.js, con el resto de su app. Los datos y las reglas, en endMembershipDb.js.
//
//   · Con sesión del sistema (requireAuth) y el departamento «Mis clientes» contratado. Ver la pantalla = tener su hoja en el árbol (la administración del cliente entra siempre a lo contratado); cada botón
//     (registrar pago, cambiar la membresía) pide SU hoja y el servidor la revisa aunque la pantalla ya la enseñe bloqueada. El celular sale tapado si la cuenta no tiene la columna «Celular».
//   · El negocio ve y toca SOLO lo suyo: todo se filtra por el cliente de la sesión (nunca recibe un id de compañía).
//   · FASE 1 = PAGO A MANO: aquí solo se ANOTA que el cliente pagó en el mostrador. Nada de tarjetas ni de «pagar ahora»; SGN no mueve dinero.
//   · El precio de la membresía solo lo escribe el negocio en el modo «Cobra el negocio»; en «Cobra SGN» es la cuota de SGN (Lista de precios) y aquí se ve sin poder cambiarla. Todo nace «sin definir» (0).
//   · Toda acción queda en el historial de su tabla (ec-clientes).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-clientes';
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes', pantalla: 'Clientes' };
const TABLE = 'ec-clientes';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    EC_NOT_FOUND: 'Ese cliente ya no existe.',
    EC_PRICE: 'El precio debe ser un número de 0 a 999,999.99 con centavos como máximo (0 = sin definir).',
    EC_PRICE_FIXED: 'En este momento la cuota la fija SGN; tú no puedes cambiarla.',
    EC_TRIAL: 'Los días de prueba son un número entero de 0 a 60 (0 = sin prueba).',
    EC_MEMBERSHIP_OFF: 'Todavía no hay un precio definido para la membresía: nadie paga ni se bloquea.',
    EC_ALREADY_ACTIVE: 'Ese cliente ya tiene su suscripción activa.',
    EC_NOTHING: 'No hay nada que cambiar.',
    EC_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
};
const fail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: MESSAGES[code] || code, ...extra });
const STATE_ES = { off: 'No aplica', none: 'Sin suscripción', trial: 'En prueba', active: 'Activa', pending: 'Por confirmar pago', expired: 'Vencida' };
const MODE_ES = { sgn: 'Cobra SGN', biz: 'Cobra el negocio' };

module.exports = function registerEndMembershipRoutes(app, deps) {
    const { requireAuth, rateLimit, endMembership: membership, endCustomers: store, getUserEffectiveGrants, isTupleGranted, canCreateColumn, hasColumnGrant, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'EC_RATE', message: MESSAGES.EC_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false, canView: false, canPay: false, canConfigure: false, canSeePhone: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const btn = (col) => admin || canCreateColumn(grants, TABLE, col);
        return {
            contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF),
            canPay: btn('colEcClPagoAuth'), canConfigure: btn('colEcClConfigAuth'),
            // «Ver» de una columna del árbol: la cuenta tiene que tener ALGUNA hoja de esa columna (la administración del cliente siempre)
            canSeePhone: admin || hasColumnGrant(grants, TABLE, 'colEcClCelular'),
        };
    }
    // null si ya se contestó el error. need = el botón que se exige (además de ver la pantalla)
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || !ab.canView || (need && !ab[need])) { fail(res, 'EC_FORBIDDEN', 403); return null; }
        return ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    // Las 13 columnas de Control Interno que lleva toda tabla (sin centro de costos)
    const ci = (req, createdAt) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, centroCostos: '', createdAt });
    const logChange = (req, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey: TABLE, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue, changedBy: changedByLabel(req),
    });
    const FIELD_KEYS = { state: 'main.colEcClEstado', price: 'main.ecClFieldPrice', trial: 'main.ecClFieldTrial' };

    // La pantalla completa ya al día (las rutas de escritura contestan con esto mismo)
    function overview(req, ab) {
        const clientId = req.user.clientId;
        const list = membership.listMembers(clientId);
        const own = membership.getBusinessSettings(clientId);
        return {
            abilities: ab, clientId, today: list.today,
            terms: { mode: list.terms.mode, applies: list.terms.applies, price: list.terms.price, currency: list.terms.currency, trialDays: own.trialDays, ownPrice: own.price, sgnPercent: list.terms.sgnPercent, priceEditable: list.terms.mode === 'biz' },
            limits: { maxPrice: membership.MAX_PRICE, maxTrialDays: membership.MAX_TRIAL_DAYS },
            summary: list.summary,
            members: list.rows.map((r) => ({
                id: r.id, name: r.name, phone: ab.canSeePhone ? ec.showPhone(r.phone) : ec.maskPhone(r.phone), phoneHidden: !ab.canSeePhone, visits: r.visits, lastVisit: r.lastVisit, state: r.state, until: r.until, requested: r.requested,
                createdAt: r.createdAt, ...ci(req, r.createdAt),
            })),
        };
    }

    app.get('/api/business/ec/members', requireAuth, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        noStore(res);
        res.json(overview(req, ab));
    });
    // El precio de SU membresía (solo en «Cobra el negocio») y/o los días de prueba. Solo guarda y anota lo que de verdad cambió.
    app.put('/api/business/ec/membership/settings', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canConfigure');
        if (!ab) return;
        const body = req.body || {};
        if (body.price === undefined && body.trialDays === undefined) return fail(res, 'EC_NOTHING');
        if (body.price !== undefined && membership.termsOf(req.user.clientId).mode !== 'biz') return fail(res, 'EC_PRICE_FIXED');
        const out = membership.setBusinessSettings(req.user.clientId, { price: body.price, trialDays: body.trialDays }, changedByLabel(req));
        if (out.error) return fail(res, out.error === 'PRICE' ? 'EC_PRICE' : 'EC_TRIAL');
        const label = clientName(req.user.clientId);
        if (out.before.price !== out.after.price) logChange(req, 0, label, 'update', FIELD_KEYS.price, String(out.before.price), String(out.after.price));
        if (out.before.trialDays !== out.after.trialDays) logChange(req, 0, label, 'update', FIELD_KEYS.trial, String(out.before.trialDays), String(out.after.trialDays));
        noStore(res);
        res.json(overview(req, ab));
    });
    // «Registrar pago» / «Confirmar pago»: el cliente pagó en el mostrador. Suma un mes a su suscripción y anota el pago (con el precio de hoy).
    app.post('/api/business/ec/members/:id/payment', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canPay');
        if (!ab) return;
        const customerId = idOf(req.params.id);
        const out = membership.registerPayment(req.user.clientId, customerId, changedByLabel(req));
        if (out.error) return fail(res, `EC_${out.error === 'OFF' ? 'MEMBERSHIP_OFF' : out.error}`, out.error === 'NOT_FOUND' ? 404 : 409);
        const customer = store.getCustomer(req.user.clientId, customerId);
        logChange(req, customerId, customer ? customer.name : '', 'update', FIELD_KEYS.state, STATE_ES[out.before] || out.before, `${STATE_ES.active} · ${out.payment.paidUntil}`);
        noStore(res);
        res.status(201).json(overview(req, ab));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use(['/api/business/ec/members', '/api/business/ec/membership'], (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[membresia] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE, MODE_ES };
};
