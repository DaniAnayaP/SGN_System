'use strict';
// ---------------------------------------------------------------------------
// «Tienda» del NEGOCIO (Daniel, 2026-12-26): /api/business/store/* de la pantalla Mis clientes › Atención a clientes › Mi negocio › Tienda. server.js las registra con UNA llamada.
//   · Con sesión del sistema y «Mis clientes» contratado. Ver la pantalla = su hoja en el árbol (la administración del cliente entra siempre a lo contratado); cada botón pide SU hoja.
//   · La foto de un producto llega ya reducida por la pantalla y aquí se vuelve a procesar (JPEG de 1100 px como máximo); el negocio la pide en /products/:id/photo.
//   · Productos (ec-productos): agregar, cambiar u ocultar, borrar. Pedidos (ec-pedidos): confirmar, listo (o en camino), entregado, rechazar. Cada cambio queda en el historial de su tabla.
//   · «Cómo entregas» (ec-entrega): recoger en tienda y/o envío a domicilio y el costo del envío; los días y horas salen del horario del negocio (el de sus citas). Lo cambia quien puede cambiar productos.
//   · El negocio ve SOLO lo que le piden a él. SGN no cobra ni guarda tarjetas: se paga en el negocio.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const ef = require('./endFinance');
const es = require('./endStoreDb');
const { wantsEnglish } = require('./endBizActions');
const subcats = require('./public/ShopSubcats.js');
const { readImage } = require('./endMercaditoRoutes');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-tienda';
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes', pantalla: 'Tienda' };
const PRODUCTS = 'ec-productos';
const ORDERS = 'ec-pedidos';
const DELIVERY = 'ec-entrega';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    STORE_NAME: 'Escribe el nombre del producto (hasta 60 letras).',
    STORE_PRICE: 'Escribe el precio: un monto mayor a cero, con hasta 2 decimales.',
    STORE_CATEGORY: 'Escoge en qué categoría entra.',
    STORE_SUBCATEGORY: 'Esa subcategoría no es de la categoría que escogiste.',
    STORE_HIDDEN: 'Elige si el producto se ofrece o queda oculto.',
    STORE_DESCR: 'La descripción lleva hasta 300 letras y sin números de tarjeta.',
    STORE_PHOTO: 'No se pudo leer la foto. Escoge una imagen JPG, PNG o WebP.',
    STORE_NOT_FOUND: 'Ese registro ya no existe.',
    STORE_TOO_MANY: 'Ya llegaste al máximo de 200 productos.',
    STORE_NOTHING: 'No hay nada que cambiar.',
    STORE_STATE: 'Ese pedido ya cambió: vuelve a cargar la pantalla.',
    STORE_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
    STORE_MODES: 'Deja al menos una forma de entrega: recoger en tienda o a domicilio.',
    STORE_FEE: 'El costo del envío no es válido: déjalo vacío o escribe un monto con hasta 2 decimales.',
};
const MESSAGES_EN = {
    EC_FORBIDDEN: 'You do not have permission for this in My customers.',
    STORE_NAME: 'Write the product name (up to 60 letters).',
    STORE_PRICE: 'Write the price: an amount greater than zero, with up to 2 decimals.',
    STORE_CATEGORY: 'Choose the category it goes in.',
    STORE_SUBCATEGORY: 'That subcategory does not belong to the category you chose.',
    STORE_HIDDEN: 'Choose whether the product is offered or hidden.',
    STORE_DESCR: 'The description takes up to 300 letters and no card numbers.',
    STORE_PHOTO: 'The photo could not be read. Choose a JPG, PNG or WebP image.',
    STORE_NOT_FOUND: 'That record no longer exists.',
    STORE_TOO_MANY: 'You reached the maximum of 200 products.',
    STORE_NOTHING: 'There is nothing to change.',
    STORE_STATE: 'That order already changed: reload the screen.',
    STORE_RATE: 'Too many actions in a row. Wait a moment.',
    STORE_MODES: 'Keep at least one way to deliver: pick up in store or home delivery.',
    STORE_FEE: 'The delivery cost is not valid: leave it empty or type an amount with up to 2 decimals.',
};
const fail = (res, code, status = 400) => res.status(status).json({ code, message: (wantsEnglish(res.req) && MESSAGES_EN[code]) || MESSAGES[code] || code });

// cómo se escribe cada valor en el historial (en español, como los demás historiales del negocio)
const CATEGORY_ES = { food: 'Mi súper', eating_out: 'Comida hecha', transport: 'Transporte', home: 'Casa y servicios', health: 'Salud', fun: 'Diversión', clothes: 'Ropa y cuidado', education: 'Educación', other_exp: 'Otros gastos' };
const STATUS_ES = { sent: 'Nuevo', confirmed: 'Confirmado', ready: 'Listo para recoger', delivered: 'Entregado', rejected: 'Rechazado', cancelled: 'Cancelado' };
const pesos = (cents) => (cents / 100).toFixed(2);
const FIELD_KEYS = { name: 'main.colProdName', price: 'main.colProdPrice', category: 'main.colProdCategory', subcategory: 'main.colProdSub', hidden: 'main.colProdState', descr: 'main.colProdDesc', photo: 'main.colProdPhoto', status: 'main.colOrdState' };
// lo que venía de foto: nada (se queda como está), quitarla (null) o una nueva ya procesada
async function readPhoto(body) {
    const raw = body && typeof body === 'object' ? body.image : undefined;
    if (raw === undefined) return {};
    if (raw === null || raw === '') return { photo: null };
    const image = await readImage(raw);
    return image ? { photo: image.photo } : { code: 'PHOTO' };
}

module.exports = function registerEndStoreBusinessRoutes(app, deps) {
    const { requireAuth, rateLimit, endStore: store, endCustomers, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 240, standardHeaders: true, legacyHeaders: false, message: { code: 'STORE_RATE', message: MESSAGES.STORE_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    function abilities(req) {
        const clientId = req.user.clientId;
        if (!clientId || !contracted(clientId)) return { contracted: false, canView: false };
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const btn = (table, col) => admin || canCreateColumn(grants, table, col);
        return {
            contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF),
            canAdd: btn(PRODUCTS, 'colStoreAddAuth'), canEdit: btn(PRODUCTS, 'colStoreEditAuth'), canDelete: btn(PRODUCTS, 'colStoreDeleteAuth'), canAttend: btn(ORDERS, 'colStoreOrderAuth'),
        };
    }
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || !ab.canView || (need && !ab[need])) { fail(res, 'EC_FORBIDDEN', 403); return null; }
        return ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    const ci = (req, createdAt) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, centroCostos: '', createdAt });
    const log = (req, table, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey: table, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue, changedBy: changedByLabel(req),
    });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const orderLabel = (o) => `Pedido ${o.id}`;

    function overview(req, ab) {
        const clientId = req.user.clientId;
        const how = store.settingsOf(clientId);
        return {
            abilities: ab, currency: endCustomers.currencyOf(clientId), categories: ef.EXPENSE_CATEGORIES, clientId,
            delivery: { pickup: how.pickup, delivery: how.deliveryWanted, canDeliver: how.canDeliver, fee: how.feeCents / 100 }, schedule: endCustomers.ensureSettings(clientId).schedule,
            products: store.listProductsOfClient(clientId).map((p) => ({ id: p.id, name: p.name, price: p.priceCents / 100, category: p.category, subcategory: p.subcategory, descr: p.descr, photo: p.photo, hidden: p.hidden, ordered: p.ordered, createdAt: p.createdAt, ...ci(req, p.createdAt) })),
            orders: store.listOrdersOfClient(clientId).map((o) => ({
                id: o.id, customerName: o.customerName, status: o.status, total: o.totalCents / 100, reason: o.reason, createdAt: o.createdAt,
                mode: o.mode, slotDate: o.slotDate, slotFrom: o.slotFrom, slotTo: o.slotTo, address: o.address, fee: o.feeCents / 100,
                lines: o.lines.map((l) => ({ name: l.name, qty: l.qty, price: l.priceCents / 100 })), ...ci(req, o.createdAt),
            })),
            limits: store.limits,
        };
    }
    const failFrom = (res, code) => fail(res, `STORE_${code}`, code === 'NOT_FOUND' ? 404 : (code === 'TOO_MANY' || code === 'STATE') ? 409 : 400);

    app.get('/api/business/store/overview', requireAuth, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        noStore(res); res.json(overview(req, ab));
    });
    app.put('/api/business/store/settings', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canEdit');
        if (!ab) return;
        const read = es.readSettings(req.body);
        if (read.code) return failFrom(res, read.code);
        const { before, settings } = store.saveSettings(req.user.clientId, read.fields, changedByLabel(req));
        const note = (key, a, b) => { if (String(a) !== String(b)) log(req, DELIVERY, req.user.clientId, clientName(req.user.clientId), 'update', key, a, b); };
        const yes = (v) => (v ? 'Sí' : 'No');
        note('main.colStorePickup', yes(before.pickup), yes(settings.pickup)); note('main.colStoreDelivery', yes(before.deliveryWanted), yes(settings.deliveryWanted)); note('main.colStoreFee', pesos(before.feeCents), pesos(settings.feeCents));
        noStore(res); res.json(overview(req, ab));
    });
    // en el historial la foto se dice con palabras (la imagen no se guarda ahí)
    function logPhoto(req, before, product) {
        const a = before.photo ? 'Con foto' : 'Sin foto';
        const b = !product.photo ? 'Sin foto' : before.photo ? 'Foto nueva' : 'Con foto';
        if (a !== b) log(req, PRODUCTS, product.id, product.name, 'update', FIELD_KEYS.photo, a, b);
    }
    app.post('/api/business/store/products', requireAuth, writeLimiter, async (req, res, next) => {
        try {
            const ab = gate(req, res, 'canAdd');
            if (!ab) return;
            const read = es.readProduct(req.body);
            if (read.code) return failFrom(res, read.code);
            const image = await readPhoto(req.body);
            if (image.code) return failFrom(res, image.code);
            const out = store.createProduct(req.user.clientId, read.fields, changedByLabel(req));
            if (out.error) return failFrom(res, out.error);
            log(req, PRODUCTS, out.product.id, out.product.name, 'create', FIELD_KEYS.name, '', out.product.name);
            if (image.photo) logPhoto(req, out.product, store.setPhoto(req.user.clientId, out.product.id, image.photo, changedByLabel(req)).product);
            noStore(res); res.status(201).json(overview(req, ab));
        } catch (err) { next(err); }
    });
    app.put('/api/business/store/products/:id', requireAuth, writeLimiter, async (req, res, next) => {
        try {
            const ab = gate(req, res, 'canEdit');
            if (!ab) return;
            const read = es.readProduct(req.body, { partial: true });
            if (read.code) return failFrom(res, read.code);
            const image = await readPhoto(req.body);
            if (image.code) return failFrom(res, image.code);
            const fields = Object.keys(read.fields).length > 0;
            if (!fields && image.photo === undefined) return failFrom(res, 'NOTHING');
            const id = idOf(req.params.id);
            if (fields) {
                const out = store.updateProduct(req.user.clientId, id, read.fields, changedByLabel(req));
                if (out.error) return failFrom(res, out.error);
                const { before, product } = out;
                const note = (key, a, b) => { if (String(a) !== String(b)) log(req, PRODUCTS, product.id, product.name, 'update', FIELD_KEYS[key], String(a), String(b)); };
                note('name', before.name, product.name); note('price', pesos(before.priceCents), pesos(product.priceCents));
                note('category', CATEGORY_ES[before.category], CATEGORY_ES[product.category]); note('subcategory', subcats.name(before.subcategory, 'es'), subcats.name(product.subcategory, 'es'));
                note('descr', before.descr, product.descr); note('hidden', before.hidden ? 'Oculto' : 'Se ofrece', product.hidden ? 'Oculto' : 'Se ofrece');
            }
            if (image.photo !== undefined) {
                const out = store.setPhoto(req.user.clientId, id, image.photo, changedByLabel(req));
                if (out.error) return failFrom(res, out.error);
                logPhoto(req, out.before, out.product);
            }
            noStore(res); res.json(overview(req, ab));
        } catch (err) { next(err); }
    });
    app.get('/api/business/store/products/:id/photo', requireAuth, (req, res) => {
        if (!gate(req, res)) return;
        const photo = store.photoOf(req.user.clientId, idOf(req.params.id));
        if (!photo) return failFrom(res, 'NOT_FOUND');
        noStore(res); res.type('image/jpeg').send(photo);
    });
    app.delete('/api/business/store/products/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canDelete');
        if (!ab) return;
        const out = store.deleteProduct(req.user.clientId, idOf(req.params.id));
        if (out.error) return failFrom(res, out.error);
        log(req, PRODUCTS, out.product.id, out.product.name, 'delete', FIELD_KEYS.name, out.product.name, '');
        noStore(res); res.json(overview(req, ab));
    });
    app.put('/api/business/store/orders/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canAttend');
        if (!ab) return;
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const status = typeof body.status === 'string' ? body.status : '';
        if (!Object.prototype.hasOwnProperty.call(es.BIZ_MOVES, status)) return failFrom(res, 'STATE');
        const out = store.setStatus(req.user.clientId, idOf(req.params.id), status, { reason: typeof body.reason === 'string' ? body.reason : '', by: changedByLabel(req) });
        if (out.error) return failFrom(res, out.error);
        const { before, order } = out;
        const said = (s) => (s === 'ready' && order.mode === 'delivery' ? 'En camino' : STATUS_ES[s]);
        log(req, ORDERS, order.id, orderLabel(order), 'update', FIELD_KEYS.status, said(before.status), status === 'rejected' && order.reason ? `${said(status)}: ${order.reason}` : said(status));
        noStore(res); res.json(overview(req, ab));
    });

    app.use('/api/business/store', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[tienda] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    // Para la campana (solo Web): los pedidos nuevos que le tocan a quien puede atenderlos
    function newOrdersFor(req) {
        if (!req.user.clientId) return { n: 0 };
        const ab = abilities(req);
        return ab.contracted && ab.canView && ab.canAttend ? store.countNew(req.user.clientId) : { n: 0 };
    }
    return { PRODUCTS, ORDERS, newOrdersFor };
};
