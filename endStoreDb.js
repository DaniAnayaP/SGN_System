'use strict';
// ---------------------------------------------------------------------------
// LA TIENDA DE MIS ALIADOS (Daniel, 2026-12-26): comprar directo a un negocio aliado, con carrito. db.js lo carga con UNA línea y lo expone como `endStore`.
//   ec_products     lo que cada negocio vende: nombre, precio, descripción y en qué categoría de gasto entra (la de Finanzas). Oculto = no se ofrece
//   ec_product_photos  la foto de cada producto (JPEG ya reducido en el servidor), aparte para que las listas no la carguen
//   ec_orders       el pedido que una persona manda a un negocio: sent → confirmed → ready → delivered (el negocio), o rejected (el negocio) / cancelled (la persona). received_at = ella ya lo anotó en sus gastos
//   ec_order_lines  FOTO de lo pedido (nombre y precio del momento): si el producto cambia o se borra, el pedido no cambia
//   ec_store_settings  cómo entrega cada negocio: recoger en tienda y/o envío a domicilio, y cuánto cobra por el envío (lo pone él). Sin fila = solo recoger
// El pedido lleva cómo se entrega (recoger o a domicilio), el día y la hora (de las que salen del horario del negocio, el mismo de sus citas) y, a domicilio, la dirección CIFRADA (CHECADOR_ENC_KEY, AAD ec_orders|address|id).
// SGN no cobra, no guarda tarjetas ni mueve dinero: se paga directo en el negocio.
// El negocio solo ve lo que le piden a él (nunca la lista de compras ni los gastos de la persona).
// ---------------------------------------------------------------------------
const ef = require('./endFinance');
const ec = require('./endCustomers');
const { fromEnv } = require('./fieldCrypto');
const subcats = require('./public/ShopSubcats.js');

const NAME_MAX = 60;
const DESCR_MAX = 300;
const REASON_MAX = 120;
const MAX_PRODUCTS = 200;
const MAX_LINES = 30;
const MAX_QTY = 99;
const MAX_OPEN_ORDERS = 5; // pedidos abiertos de una persona en un mismo negocio
const PRICE_MAX_CENTS = 100000000;
const OPEN = ['sent', 'confirmed', 'ready'];
const BIZ_MOVES = { confirmed: ['sent'], ready: ['confirmed'], delivered: ['confirmed', 'ready'], rejected: ['sent', 'confirmed'] };
const CANCEL_FROM = ['sent', 'confirmed'];
const RECEIVE_FROM = ['confirmed', 'ready', 'delivered'];
const UID_RE = /^[A-Za-z0-9-]{8,64}$/;
const MODES = ['pickup', 'delivery'];
const SLOT_WINDOW_MIN = 60; // cada horario que se escoge es de una hora
const SLOT_DAYS = 7;        // de hoy a 6 días adelante
const ADDRESS_MIN = 8;
const ADDRESS_MAX = 200;
const FEE_MAX_CENTS = 1000000;
const ADDRESS_AAD = (id) => `ec_orders|address|${id}`;

const clean = (v) => String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (v) => Array.from(v).length;

// Lo que manda la pantalla del negocio de un producto → { fields } o { code }. partial = solo lo que venía
function readProduct(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    const need = (k) => !partial || b[k] !== undefined;
    if (need('name')) {
        const name = typeof b.name === 'string' ? clean(b.name) : '';
        if (!name || chars(name) > NAME_MAX || /\d{13,}/.test(name)) return { code: 'NAME' };
        out.name = name;
    }
    if (need('price')) {
        const cents = ef.parseAmount(b.price);
        if (cents === null || cents > PRICE_MAX_CENTS) return { code: 'PRICE' };
        out.priceCents = cents;
    }
    if (need('category')) {
        if (typeof b.category !== 'string' || !ef.EXPENSE_CATEGORIES.includes(b.category)) return { code: 'CATEGORY' };
        out.category = b.category;
    }
    // la subcategoría es opcional; que sea de SU categoría se revisa al guardar (al cambiar solo una de las dos hace falta lo que ya estaba)
    if (b.subcategory !== undefined) {
        if (typeof b.subcategory !== 'string' || b.subcategory.length > 20) return { code: 'SUBCATEGORY' };
        out.subcategory = b.subcategory;
    }
    // la descripción es opcional (vacía = sin ella); como en las notas, sin números de tarjeta
    if (b.descr !== undefined) {
        const descr = typeof b.descr === 'string' ? clean(b.descr) : null;
        if (descr === null || chars(descr) > DESCR_MAX || ef.looksLikeCardNumber(descr)) return { code: 'DESCR' };
        out.descr = descr;
    }
    if (b.hidden !== undefined) {
        if (typeof b.hidden !== 'boolean') return { code: 'HIDDEN' };
        out.hidden = b.hidden;
    }
    return { fields: out };
}

// Los días y horas que se pueden escoger, sacados del horario semanal del negocio (en SU zona): [{ date: 'YYYY-MM-DD', slots: [['10:00', '11:00'], …] }]
function slotDays(timeZone, schedule, nowMs) {
    const today = ec.utcMsToLocal(timeZone, nowMs).date;
    const earliest = nowMs + ec.MIN_LEAD_MINUTES * 60000;
    const out = [];
    for (let i = 0; i < SLOT_DAYS; i += 1) {
        const date = ec.addDays(today, i);
        const hours = schedule[ec.weekdayOfDate(date)];
        if (!hours) continue;
        const close = ec.toMinutes(hours.close);
        const slots = [];
        for (let at = ec.toMinutes(hours.open); close - at >= 30; at += SLOT_WINDOW_MIN) {
            const from = ec.fromMinutes(at);
            if (ec.localToUtcMs(timeZone, date, from) >= earliest) slots.push([from, ec.fromMinutes(Math.min(at + SLOT_WINDOW_MIN, close))]);
        }
        if (slots.length) out.push({ date, slots });
    }
    return out;
}

// Lo que manda la pantalla del negocio sobre cómo entrega → { fields } o { code }. El costo del envío vacío o 0 = no se cobra envío
function readSettings(input) {
    const b = input && typeof input === 'object' ? input : {};
    if (typeof b.pickup !== 'boolean' || typeof b.delivery !== 'boolean' || (!b.pickup && !b.delivery)) return { code: 'MODES' };
    const none = b.fee === undefined || b.fee === null || String(b.fee).trim() === '' || Number(b.fee) === 0;
    const feeCents = none ? 0 : ef.parseAmount(b.fee);
    if (feeCents === null || feeCents > FEE_MAX_CENTS) return { code: 'FEE' };
    return { fields: { pickup: b.pickup, delivery: b.delivery, feeCents } };
}

module.exports = function createEndStoreDb(db, { endPersons, crypto: cryptoOverride }) {
    const fc = cryptoOverride || fromEnv('CHECADOR_ENC_KEY');
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_products (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            name        TEXT NOT NULL,
            price_cents INTEGER NOT NULL,
            category    TEXT NOT NULL,
            hidden      INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            updated_at  TEXT,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_products_client ON ec_products(client_id, hidden);
        CREATE TABLE IF NOT EXISTS ec_product_photos (
            product_id INTEGER PRIMARY KEY REFERENCES ec_products(id) ON DELETE CASCADE,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            photo      BLOB NOT NULL,
            updated_at TEXT NOT NULL,
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS ec_orders (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            customer_id  INTEGER NOT NULL REFERENCES ec_customers(id) ON DELETE CASCADE,
            person_id    INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            uid          TEXT NOT NULL,
            status       TEXT NOT NULL DEFAULT 'sent',
            total_cents  INTEGER NOT NULL,
            category     TEXT NOT NULL,
            reason       TEXT NOT NULL DEFAULT '',
            movement_id  INTEGER,
            created_at   TEXT NOT NULL,
            confirmed_at TEXT,
            ready_at     TEXT,
            closed_at    TEXT,
            received_at  TEXT,
            updated_at   TEXT NOT NULL,
            updated_by   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_orders_client ON ec_orders(client_id, id);
        CREATE INDEX IF NOT EXISTS idx_ec_orders_person ON ec_orders(person_id, id);
        CREATE TABLE IF NOT EXISTS ec_order_lines (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id    INTEGER NOT NULL REFERENCES ec_orders(id) ON DELETE CASCADE,
            product_id  INTEGER NOT NULL,
            name        TEXT NOT NULL,
            price_cents INTEGER NOT NULL,
            category    TEXT NOT NULL,
            qty         INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_order_lines ON ec_order_lines(order_id);
        CREATE TABLE IF NOT EXISTS ec_store_settings (
            client_id  INTEGER PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
            pickup     INTEGER NOT NULL DEFAULT 1,
            delivery   INTEGER NOT NULL DEFAULT 0,
            fee_cents  INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL,
            updated_by TEXT NOT NULL DEFAULT ''
        );
    `);
    // columnas nuevas en una tabla que ya existe en producción (ALTER TABLE no tiene «IF NOT EXISTS»)
    const orderCols = new Set(db.prepare('PRAGMA table_info(ec_orders)').all().map((c) => c.name));
    [['mode', "TEXT NOT NULL DEFAULT 'pickup'"], ['slot_date', "TEXT NOT NULL DEFAULT ''"], ['slot_from', "TEXT NOT NULL DEFAULT ''"], ['slot_to', "TEXT NOT NULL DEFAULT ''"],
        ['slot_at', "TEXT NOT NULL DEFAULT ''"], ['address', "TEXT NOT NULL DEFAULT ''"], ['fee_cents', 'INTEGER NOT NULL DEFAULT 0']]
        .forEach(([name, def]) => { if (!orderCols.has(name)) db.exec(`ALTER TABLE ec_orders ADD COLUMN ${name} ${def}`); });
    // subcategoría del producto (lista en public/ShopSubcats.js; vacía = sin ella)
    if (!db.prepare('PRAGMA table_info(ec_products)').all().some((c) => c.name === 'subcategory')) db.exec("ALTER TABLE ec_products ADD COLUMN subcategory TEXT NOT NULL DEFAULT ''");
    if (!db.prepare('PRAGMA table_info(ec_products)').all().some((c) => c.name === 'descr')) db.exec("ALTER TABLE ec_products ADD COLUMN descr TEXT NOT NULL DEFAULT ''");
    // qué deseo de «Mi lista» de la persona pidió cada renglón (0 = ninguno). Es de ella: el negocio nunca lo recibe
    if (!db.prepare('PRAGMA table_info(ec_order_lines)').all().some((c) => c.name === 'want_id')) db.exec('ALTER TABLE ec_order_lines ADD COLUMN want_id INTEGER NOT NULL DEFAULT 0');
    // rotación de la llave: las direcciones se vuelven a cerrar con la llave de ahora
    if (fc.ready()) {
        db.prepare("SELECT id, address FROM ec_orders WHERE address <> ''").all().forEach((r) => {
            try { if (!fc.textIsCurrent(r.address)) db.prepare('UPDATE ec_orders SET address = ? WHERE id = ?').run(fc.seal(fc.open(r.address, ADDRESS_AAD(r.id)), ADDRESS_AAD(r.id)), r.id); } catch { /* se queda como está */ }
        });
    }
    const openAddress = (r) => { if (!r.address || !fc.ready()) return ''; try { return fc.open(r.address, ADDRESS_AAD(r.id)); } catch { return ''; } };
    const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' '); // UTC, como las demás tablas ec_*
    const pid = (v) => Number(v) || 0;

    // ---- cómo entrega el negocio ----
    // delivery = lo que el negocio prendió Y se puede guardar la dirección cifrada (sin llave, a domicilio queda apagado)
    function settingsOf(clientId) {
        const r = db.prepare('SELECT * FROM ec_store_settings WHERE client_id = ?').get(pid(clientId));
        const wanted = !!(r && r.delivery);
        return { pickup: r ? !!r.pickup : true, delivery: wanted && fc.ready(), deliveryWanted: wanted, canDeliver: fc.ready(), feeCents: r ? r.fee_cents : 0 };
    }
    function saveSettings(clientId, f, by) {
        const before = settingsOf(clientId);
        db.prepare(`INSERT INTO ec_store_settings (client_id, pickup, delivery, fee_cents, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(client_id) DO UPDATE SET pickup = excluded.pickup, delivery = excluded.delivery, fee_cents = excluded.fee_cents, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
            .run(pid(clientId), f.pickup ? 1 : 0, f.delivery ? 1 : 0, f.feeCents, nowIso(), by || '');
        return { before, settings: settingsOf(clientId) };
    }

    // ---- productos ----
    const ORDERED_SQL = "(SELECT COUNT(DISTINCT l.order_id) FROM ec_order_lines l JOIN ec_orders o ON o.id = l.order_id WHERE l.product_id = p.id AND o.client_id = p.client_id AND o.status NOT IN ('cancelled', 'rejected')) AS ordered";
    const mapProduct = (r) => (r ? {
        id: r.id, clientId: r.client_id, name: r.name, priceCents: r.price_cents, category: r.category, subcategory: r.subcategory || '', hidden: !!r.hidden, ordered: r.ordered || 0,
        descr: r.descr || '', photo: r.photo_v || '', // photo = versión de su foto ('' = sin foto)
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at || '', updatedBy: r.updated_by,
    } : null);
    // la versión cambia con cada foto nueva: la pantalla sabe cuándo volver a pedirla
    const PHOTO_SQL = "(SELECT f.updated_at FROM ec_product_photos f WHERE f.product_id = p.id) AS photo_v";
    const listProductsOfClient = (clientId) => db.prepare(`SELECT p.*, ${PHOTO_SQL}, ${ORDERED_SQL} FROM ec_products p WHERE p.client_id = ? ORDER BY p.id DESC`).all(pid(clientId)).map(mapProduct);
    const getProduct = (clientId, id) => mapProduct(db.prepare(`SELECT p.*, ${PHOTO_SQL}, ${ORDERED_SQL} FROM ec_products p WHERE p.client_id = ? AND p.id = ?`).get(pid(clientId), pid(id)));
    function createProduct(clientId, f, by) {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_products WHERE client_id = ?').get(pid(clientId)).n >= MAX_PRODUCTS) return { error: 'TOO_MANY' };
        const at = nowIso();
        const sub = f.subcategory || '';
        if (!subcats.valid(f.category, sub)) return { error: 'SUBCATEGORY' };
        const id = db.prepare('INSERT INTO ec_products (client_id, name, price_cents, category, subcategory, descr, hidden, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(pid(clientId), f.name, f.priceCents, f.category, sub, f.descr || '', f.hidden ? 1 : 0, at, by || '').lastInsertRowid;
        return { product: getProduct(clientId, id) };
    }
    function updateProduct(clientId, id, f, by) {
        const before = getProduct(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        const next = { ...before, ...f };
        // si cambia la categoría y no se escogió otra subcategoría, la de antes ya no aplica
        if (f.subcategory === undefined && !subcats.valid(next.category, next.subcategory)) next.subcategory = '';
        if (!subcats.valid(next.category, next.subcategory)) return { error: 'SUBCATEGORY' };
        db.prepare('UPDATE ec_products SET name = ?, price_cents = ?, category = ?, subcategory = ?, descr = ?, hidden = ?, updated_at = ?, updated_by = ? WHERE client_id = ? AND id = ?')
            .run(next.name, next.priceCents, next.category, next.subcategory, next.descr, next.hidden ? 1 : 0, nowIso(), by || '', pid(clientId), before.id);
        return { before, product: getProduct(clientId, id) };
    }
    function deleteProduct(clientId, id) {
        const before = getProduct(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_product_photos WHERE client_id = ? AND product_id = ?').run(pid(clientId), before.id);
        db.prepare('DELETE FROM ec_products WHERE client_id = ? AND id = ?').run(pid(clientId), before.id);
        return { product: before };
    }
    // ---- la foto ----
    // photo = Buffer JPEG ya procesado, o null para quitarla. Devuelve el producto como queda
    function setPhoto(clientId, id, photo, by) {
        const before = getProduct(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        if (photo) {
            // la versión lleva milisegundos: dos fotos en el mismo segundo no pueden verse como la misma
            db.prepare(`INSERT INTO ec_product_photos (product_id, client_id, photo, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(product_id) DO UPDATE SET photo = excluded.photo, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
                .run(before.id, pid(clientId), photo, String(Date.now()), by || '');
        } else db.prepare('DELETE FROM ec_product_photos WHERE client_id = ? AND product_id = ?').run(pid(clientId), before.id);
        return { before, product: getProduct(clientId, id) };
    }
    // la del negocio (cualquiera de las suyas) y la que puede ver un aliado (nunca la de un producto oculto)
    const photoOf = (clientId, id) => { const r = db.prepare('SELECT f.photo FROM ec_product_photos f JOIN ec_products p ON p.id = f.product_id WHERE p.client_id = ? AND p.id = ?').get(pid(clientId), pid(id)); return r ? r.photo : null; };
    const publicPhotoOf = (clientId, id) => { const r = db.prepare('SELECT f.photo FROM ec_product_photos f JOIN ec_products p ON p.id = f.product_id WHERE p.client_id = ? AND p.id = ? AND p.hidden = 0').get(pid(clientId), pid(id)); return r ? r.photo : null; };
    // lo que ve un aliado: solo lo que no está oculto
    const listPublic = (clientId) => db.prepare(`SELECT p.id, p.name, p.price_cents, p.category, p.subcategory, p.descr, ${PHOTO_SQL} FROM ec_products p WHERE p.client_id = ? AND p.hidden = 0 ORDER BY p.category, p.name COLLATE NOCASE LIMIT ?`)
        .all(pid(clientId), MAX_PRODUCTS).map((r) => ({ id: r.id, name: r.name, priceCents: r.price_cents, category: r.category, subcategory: r.subcategory || '', descr: r.descr || '', photo: r.photo_v || '' }));

    // ---- pedidos ----
    const linesOf = (orderId) => db.prepare('SELECT product_id, name, price_cents, category, qty, want_id FROM ec_order_lines WHERE order_id = ? ORDER BY id').all(orderId)
        .map((l) => ({ productId: l.product_id, name: l.name, priceCents: l.price_cents, category: l.category, qty: l.qty, wantId: l.want_id || 0 }));
    const mapOrder = (r) => (r ? {
        id: r.id, clientId: r.client_id, customerId: r.customer_id, personId: r.person_id, customerName: r.customer_name || '', status: r.status, totalCents: r.total_cents, category: r.category,
        reason: r.reason || '', movementId: r.movement_id || 0, createdAt: r.created_at, confirmedAt: r.confirmed_at || '', readyAt: r.ready_at || '', closedAt: r.closed_at || '', receivedAt: r.received_at || '',
        updatedAt: r.updated_at, updatedBy: r.updated_by, lines: linesOf(r.id),
        mode: r.mode || 'pickup', slotDate: r.slot_date || '', slotFrom: r.slot_from || '', slotTo: r.slot_to || '', address: openAddress(r), feeCents: r.fee_cents || 0,
    } : null);
    const SELECT_ORDER = 'SELECT o.*, c.name AS customer_name FROM ec_orders o LEFT JOIN ec_customers c ON c.id = o.customer_id';
    const listOrdersOfClient = (clientId, limit = 500) => db.prepare(`${SELECT_ORDER} WHERE o.client_id = ? ORDER BY o.id DESC LIMIT ?`).all(pid(clientId), limit).map(mapOrder);
    const getOrderOfClient = (clientId, id) => mapOrder(db.prepare(`${SELECT_ORDER} WHERE o.client_id = ? AND o.id = ?`).get(pid(clientId), pid(id)));
    // los de la persona: los abiertos y los más recientes
    const listOrdersOfPerson = (personId, limit = 30) => db.prepare(`${SELECT_ORDER} WHERE o.person_id = ? ORDER BY CASE WHEN o.status IN ('sent', 'confirmed', 'ready') THEN 0 ELSE 1 END, o.id DESC LIMIT ?`).all(pid(personId), limit).map(mapOrder);
    const getOrderOfPerson = (personId, id) => mapOrder(db.prepare(`${SELECT_ORDER} WHERE o.person_id = ? AND o.id = ?`).get(pid(personId), pid(id)));

    // input: { clientId, customerId, uid, lines: [{ productId, qty }], mode, date, from, address, timeZone, schedule }. Los precios y el costo del envío son SIEMPRE los de ahora en la base (lo que mande la pantalla no cuenta)
    const createOrder = db.transaction((personId, input) => {
        const { clientId, customerId, uid } = input;
        if (typeof uid !== 'string' || !UID_RE.test(uid)) return { error: 'UID' };
        const same = db.prepare('SELECT id FROM ec_orders WHERE person_id = ? AND client_id = ? AND uid = ?').get(pid(personId), pid(clientId), uid);
        if (same) return { order: getOrderOfPerson(personId, same.id), already: true };
        const asked = Array.isArray(input.lines) ? input.lines : [];
        if (!asked.length || asked.length > MAX_LINES) return { error: 'LINES' };
        const seen = new Set(); const lines = []; const taken = new Set();
        for (const l of asked) {
            const id = pid(l && l.productId); const qty = Number(l && l.qty);
            if (!id || seen.has(id) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { error: 'LINES' };
            seen.add(id);
            const p = db.prepare('SELECT id, name, price_cents, category FROM ec_products WHERE client_id = ? AND id = ? AND hidden = 0').get(pid(clientId), id);
            if (!p) return { error: 'GONE' };
            // solo vale un deseo abierto de ESTA persona (lo dice quien llama) y una vez por pedido
            const want = pid(l && l.wantId); const wantId = want && !taken.has(want) && input.wantOk && input.wantOk(want) ? want : 0;
            if (wantId) taken.add(wantId);
            lines.push({ productId: p.id, name: p.name, priceCents: p.price_cents, category: p.category, qty, wantId });
        }
        if (db.prepare(`SELECT COUNT(*) AS n FROM ec_orders WHERE person_id = ? AND client_id = ? AND status IN (${OPEN.map(() => '?').join(',')})`).get(pid(personId), pid(clientId), ...OPEN).n >= MAX_OPEN_ORDERS) return { error: 'TOO_MANY_OPEN' };
        const how = settingsOf(clientId); const mode = input.mode;
        if (!MODES.includes(mode) || !how[mode]) return { error: 'MODE' };
        const day = slotDays(input.timeZone, input.schedule, Date.now()).find((d) => d.date === input.date);
        const slot = day && day.slots.find((s) => s[0] === input.from);
        if (!slot) return { error: 'SLOT' };
        let address = '';
        if (mode === 'delivery') {
            address = typeof input.address === 'string' ? clean(input.address) : '';
            if (chars(address) < ADDRESS_MIN || chars(address) > ADDRESS_MAX || ef.looksLikeCardNumber(address)) return { error: 'ADDRESS' };
        }
        const fee = mode === 'delivery' ? how.feeCents : 0;
        const slotAt = new Date(ec.localToUtcMs(input.timeZone, input.date, slot[0])).toISOString().slice(0, 19).replace('T', ' ');
        const total = lines.reduce((n, l) => n + l.priceCents * l.qty, 0) + fee;
        const byCat = new Map(); for (const l of lines) byCat.set(l.category, (byCat.get(l.category) || 0) + l.priceCents * l.qty);
        const category = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0][0]; // como gasto entra en la categoría donde más se va
        const at = nowIso();
        const id = db.prepare('INSERT INTO ec_orders (client_id, customer_id, person_id, uid, total_cents, category, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .run(pid(clientId), pid(customerId), pid(personId), uid, total, category, at, at).lastInsertRowid;
        const put = db.prepare('INSERT INTO ec_order_lines (order_id, product_id, name, price_cents, category, qty, want_id) VALUES (?, ?, ?, ?, ?, ?, ?)');
        for (const l of lines) put.run(id, l.productId, l.name, l.priceCents, l.category, l.qty, l.wantId);
        db.prepare('UPDATE ec_orders SET mode = ?, slot_date = ?, slot_from = ?, slot_to = ?, slot_at = ?, address = ?, fee_cents = ? WHERE id = ?')
            .run(mode, input.date, slot[0], slot[1], slotAt, address ? fc.seal(address, ADDRESS_AAD(id)) : '', fee, id);
        return { order: getOrderOfPerson(personId, id) };
    });

    // el negocio mueve el pedido; rechazar puede llevar el motivo
    const setStatus = db.transaction((clientId, id, status, { reason = '', by = '' } = {}) => {
        const before = getOrderOfClient(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        if (!BIZ_MOVES[status] || !BIZ_MOVES[status].includes(before.status)) return { error: 'STATE' };
        const why = status === 'rejected' ? Array.from(clean(reason)).slice(0, REASON_MAX).join('') : before.reason;
        const at = nowIso();
        db.prepare(`UPDATE ec_orders SET status = ?, reason = ?, updated_at = ?, updated_by = ?, confirmed_at = CASE WHEN ? = 'confirmed' THEN ? ELSE confirmed_at END,
            ready_at = CASE WHEN ? = 'ready' THEN ? ELSE ready_at END, closed_at = CASE WHEN ? IN ('delivered', 'rejected') THEN ? ELSE closed_at END WHERE client_id = ? AND id = ?`)
            .run(status, why, at, by, status, at, status, at, status, at, pid(clientId), before.id);
        return { before, order: getOrderOfClient(clientId, id) };
    });
    function cancelByPerson(personId, id) {
        const cur = getOrderOfPerson(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!CANCEL_FROM.includes(cur.status)) return { error: 'STATE' };
        const at = nowIso();
        db.prepare("UPDATE ec_orders SET status = 'cancelled', closed_at = ?, updated_at = ?, updated_by = '' WHERE person_id = ? AND id = ?").run(at, at, pid(personId), cur.id);
        return { before: cur, order: getOrderOfPerson(personId, id) };
    }
    // «Ya lo recibí»: `record(order)` anota el gasto y devuelve { movementId } o { error }. Todo en una sola transacción
    const receive = db.transaction((personId, id, record) => {
        const cur = getOrderOfPerson(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (cur.receivedAt) return { order: cur, movementId: cur.movementId, already: true };
        if (!RECEIVE_FROM.includes(cur.status)) return { error: 'STATE' };
        const made = record(cur);
        if (made.error) return made;
        const at = nowIso();
        db.prepare("UPDATE ec_orders SET status = 'delivered', movement_id = ?, received_at = ?, closed_at = COALESCE(closed_at, ?), updated_at = ? WHERE person_id = ? AND id = ?")
            .run(pid(made.movementId), at, at, at, pid(personId), cur.id);
        return { before: cur, order: getOrderOfPerson(personId, id), movementId: made.movementId };
    });
    // los pedidos que el negocio todavía no atiende (para su campana)
    const countNew = (clientId) => db.prepare("SELECT COUNT(*) AS n, MAX(created_at) AS last FROM ec_orders WHERE client_id = ? AND status = 'sent'").get(pid(clientId));
    // «Borrar mi cuenta»: el negocio conserva su venta (es su registro, como las citas); lo que aún no se entregaba se cancela y ya no queda ligado a la persona ni a su dirección
    const deleteAll = (personId) => {
        const at = nowIso();
        db.prepare("UPDATE ec_orders SET status = 'cancelled', closed_at = ?, updated_at = ? WHERE person_id = ? AND status IN ('sent', 'confirmed', 'ready')").run(at, at, pid(personId));
        db.prepare('UPDATE ec_order_lines SET want_id = 0 WHERE order_id IN (SELECT id FROM ec_orders WHERE person_id = ?)').run(pid(personId));
        db.prepare("UPDATE ec_orders SET person_id = NULL, movement_id = NULL, address = '' WHERE person_id = ?").run(pid(personId));
        return true;
    };
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    return {
        listProductsOfClient, getProduct, createProduct, updateProduct, deleteProduct, listPublic, setPhoto, photoOf, publicPhotoOf,
        listOrdersOfClient, getOrderOfClient, listOrdersOfPerson, getOrderOfPerson, createOrder, setStatus, cancelByPerson, receive, deleteAll,
        settingsOf, saveSettings, countNew,
        limits: { name: NAME_MAX, descr: DESCR_MAX, reason: REASON_MAX, address: ADDRESS_MAX, maxProducts: MAX_PRODUCTS, maxLines: MAX_LINES, maxQty: MAX_QTY, maxOpen: MAX_OPEN_ORDERS },
    };
};
module.exports.readProduct = readProduct;
module.exports.readSettings = readSettings;
module.exports.slotDays = slotDays;
module.exports.BIZ_MOVES = BIZ_MOVES;
module.exports.CANCEL_FROM = CANCEL_FROM;
module.exports.RECEIVE_FROM = RECEIVE_FROM;
