'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OFERTAS DE MIS ALIADOS (Daniel, 2026-12-15). Las rutas del NEGOCIO (/api/business/offers/*) de la pantalla «Ofertas» (Mis clientes › Atención a clientes › Mi negocio).
// server.js las registra con UNA llamada. Lo que ve la persona sale en /api/public/mi/allies (endPersonsRoutes.js) y el precio de la cita lo pone endCustomersDb.book con endOffersDb.priceFor.
//
//   · Con sesión del sistema (requireAuth) y el departamento «Mis clientes» contratado. Ver la pantalla = tener su hoja en el árbol (la administración del cliente entra siempre a lo contratado);
//     cada botón (agregar, cambiar u ocultar, borrar) pide SU hoja y el servidor la revisa aunque la pantalla ya la enseñe bloqueada. La hoja NO se reparte sola a nadie.
//   · Sin interruptor de SGN: las ofertas nacen prendidas; el único tope es fijo (20 por negocio).
//   · El negocio ve y toca SOLO lo suyo. De cada oferta ve CUÁNTAS citas se pidieron (un número); NUNCA quiénes.
//   · La oferta lleva SU PROPIO PRECIO (un monto fijo menor al normal; 0 = gratis) y ese precio es el que queda en la cita. Aquí no se cobra ni se guardan tarjetas.
//   · Toda acción queda en el historial de su tabla (ec-ofertas).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const eo = require('./endOffers');
const { wantsEnglish } = require('./endBizActions');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-ofertas';
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes', pantalla: 'Ofertas' };
const TABLE = 'ec-ofertas';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    OFFER_TITLE: 'Escribe el título de la oferta (hasta 80 letras).',
    OFFER_DESC: 'La descripción puede tener hasta 280 letras.',
    OFFER_SERVICE: 'Escoge un servicio de tu negocio.',
    OFFER_SERVICE_OFF: 'Ese servicio está apagado. Préndelo en «Servicios» para poder hacerle una oferta.',
    OFFER_SERVICE_PRICE: 'Ese servicio no tiene precio. Ponle su precio normal en «Servicios» para poder hacerle una oferta.',
    OFFER_PRICE: 'Escribe el precio de la oferta: un monto en pesos (0 si es gratis), con hasta 2 decimales.',
    OFFER_PRICE_NOT_LOWER: 'El precio de la oferta debe ser menor al precio normal del servicio.',
    OFFER_FROM: 'Escribe desde qué día vale la oferta.',
    OFFER_TO: 'El último día de la oferta no es una fecha válida.',
    OFFER_DATES: 'El último día no puede ser antes del primero.',
    OFFER_DAYS: 'Los días de la semana no son válidos.',
    OFFER_CUPO: 'El cupo es un número entero de 1 a 9999 (o déjalo vacío para no poner límite).',
    OFFER_ONCE: 'Elige si la oferta vale una sola vez por persona.',
    OFFER_AUDIENCE: 'Elige quién ve la oferta.',
    OFFER_NEEDS_LISTED: 'Para que la vea también quien aún no es tu aliado, prende «Aparecer en Mi cartera» en Código QR.',
    OFFER_HIDDEN: 'Elige si la oferta queda visible u oculta.',
    OFFER_NOT_FOUND: 'Esa oferta ya no existe.',
    OFFER_TOO_MANY: 'Ya llegaste al máximo de 20 ofertas. Borra una para poder agregar otra.',
    OFFER_NOTHING: 'No hay nada que cambiar.',
    OFFER_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
};
// Los mismos mensajes en inglés: solo salen si quien llama manda lang=en; la Web no lo manda y todo sigue en español
const MESSAGES_EN = {
    EC_FORBIDDEN: 'You do not have permission for this in My customers.',
    OFFER_TITLE: 'Write the offer title (up to 80 letters).',
    OFFER_DESC: 'The description can have up to 280 letters.',
    OFFER_SERVICE: 'Choose a service from your business.',
    OFFER_SERVICE_OFF: 'That service is turned off. Turn it on in “Services” to make an offer on it.',
    OFFER_SERVICE_PRICE: 'That service has no price. Set its normal price in “Services” so you can make an offer on it.',
    OFFER_PRICE: 'Write the offer price: an amount (0 if it is free), with up to 2 decimals.',
    OFFER_PRICE_NOT_LOWER: 'The offer price must be lower than the service’s normal price.',
    OFFER_FROM: 'Write the first day the offer is valid.',
    OFFER_TO: 'The last day of the offer is not a valid date.',
    OFFER_DATES: 'The last day cannot be before the first day.',
    OFFER_DAYS: 'The days of the week are not valid.',
    OFFER_CUPO: 'The limit is a whole number from 1 to 9999 (or leave it empty for no limit).',
    OFFER_ONCE: 'Choose whether the offer is valid only once per person.',
    OFFER_AUDIENCE: 'Choose who sees the offer.',
    OFFER_NEEDS_LISTED: 'To let people who are not your allies yet see it too, turn on “Appear in My portfolio” in QR code.',
    OFFER_HIDDEN: 'Choose whether the offer is visible or hidden.',
    OFFER_NOT_FOUND: 'That offer no longer exists.',
    OFFER_TOO_MANY: 'You reached the maximum of 20 offers. Delete one to add another.',
    OFFER_NOTHING: 'There is nothing to change.',
    OFFER_RATE: 'Too many actions in a row. Wait a moment.',
};
const fail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: (wantsEnglish(res.req) && MESSAGES_EN[code]) || MESSAGES[code] || code, ...extra });

// Cómo se escribe cada valor en el historial de cambios (en español, como el resto de los historiales del negocio)
const DAY_ES = ['', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const daysText = (days) => (days && days.length ? days.map((d) => DAY_ES[d]).join(' ') : 'Todos los días');
const audienceText = (a) => (a === 'discover' ? 'Mis aliados y Descubre' : 'Solo mis aliados');
const FIELD_KEYS = { title: 'main.colOfferTitle', description: 'main.colOfferDesc', serviceName: 'main.colOfferService', price: 'main.colOfferPrice', from: 'main.colOfferFrom', to: 'main.colOfferTo', days: 'main.colOfferDays', once: 'main.colOfferOnce', cupo: 'main.colOfferCupo', audience: 'main.colOfferAudience', hidden: 'main.colOfferState' };

module.exports = function registerEndOffersBusinessRoutes(app, deps) {
    const { requireAuth, rateLimit, endOffers: offers, endCustomers, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'OFFER_RATE', message: MESSAGES.OFFER_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);

    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false, canView: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const btn = (col) => admin || canCreateColumn(grants, TABLE, col);
        return { contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF), canAdd: btn('colOfferAddAuth'), canEdit: btn('colOfferEditAuth'), canDelete: btn('colOfferDeleteAuth') };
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
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    const offerRow = (req, o) => ({
        id: o.id, title: o.title, description: o.description, serviceId: o.serviceId, serviceName: o.serviceName, servicePrice: o.servicePrice, price: o.price, from: o.from, to: o.to, days: o.days,
        oncePerPerson: o.oncePerPerson, cupo: o.cupo, audience: o.audience, hidden: o.hidden, state: o.state, taken: o.taken, createdAt: o.createdAt, createdBy: o.createdBy, updatedAt: o.updatedAt, ...ci(req, o.createdAt),
    });
    function overview(req, ab) {
        const clientId = req.user.clientId;
        const settings = endCustomers.getSettings(clientId);
        const today = ec.utcMsToLocal(endCustomers.zoneOf(clientId), Date.now()).date;
        return {
            abilities: ab, clientId, today, currency: endCustomers.currencyOf(clientId), listed: !!(settings && settings.listed),
            offers: offers.listOffersOfClient(clientId).map((o) => offerRow(req, o)), services: offers.listServices(clientId),
            limits: { title: eo.TITLE_MAX, description: eo.DESC_MAX, maxOffers: eo.MAX_OFFERS, cupo: eo.CUPO_MAX },
        };
    }
    const FAIL_STATUS = { NOT_FOUND: 404, TOO_MANY: 409 };
    const failFrom = (res, code) => fail(res, `OFFER_${code}`, FAIL_STATUS[code] || 400);

    app.get('/api/business/offers/overview', requireAuth, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        noStore(res);
        res.json(overview(req, ab));
    });
    app.post('/api/business/offers', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canAdd');
        if (!ab) return;
        const read = eo.readOffer(req.body);
        if (read.code) return failFrom(res, read.code);
        const out = offers.createOffer(req.user.clientId, read.fields, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        logChange(req, out.offer.id, out.offer.title, 'create', FIELD_KEYS.title, '', out.offer.title);
        noStore(res);
        res.status(201).json(overview(req, ab));
    });
    app.put('/api/business/offers/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canEdit');
        if (!ab) return;
        const read = eo.readOffer(req.body, { partial: true });
        if (read.code) return failFrom(res, read.code);
        if (!Object.keys(read.fields).length) return fail(res, 'OFFER_NOTHING');
        const out = offers.updateOffer(req.user.clientId, idOf(req.params.id), read.fields, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        const { before, offer } = out;
        const note = (key, a, b) => { if (String(a) !== String(b)) logChange(req, offer.id, offer.title, 'update', FIELD_KEYS[key], String(a), String(b)); };
        note('title', before.title, offer.title); note('description', before.description, offer.description); note('serviceName', before.serviceName, offer.serviceName);
        note('price', before.price, offer.price); note('from', before.from, offer.from); note('to', before.to || 'Sin fin', offer.to || 'Sin fin');
        note('days', daysText(before.days), daysText(offer.days)); note('once', before.oncePerPerson ? 'Sí' : 'No', offer.oncePerPerson ? 'Sí' : 'No');
        note('cupo', before.cupo === null ? 'Sin límite' : before.cupo, offer.cupo === null ? 'Sin límite' : offer.cupo); note('audience', audienceText(before.audience), audienceText(offer.audience));
        if (before.hidden !== offer.hidden) logChange(req, offer.id, offer.title, 'update', FIELD_KEYS.hidden, before.hidden ? 'Oculta' : 'Visible', offer.hidden ? 'Oculta' : 'Visible');
        noStore(res);
        res.json(overview(req, ab));
    });
    app.delete('/api/business/offers/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canDelete');
        if (!ab) return;
        const out = offers.deleteOffer(req.user.clientId, idOf(req.params.id));
        if (out.error) return failFrom(res, out.error);
        logChange(req, out.offer.id, out.offer.title, 'delete', FIELD_KEYS.title, out.offer.title, '');
        noStore(res);
        res.json(overview(req, ab));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/offers', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[ofertas] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE };
};
