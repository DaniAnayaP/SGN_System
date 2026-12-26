'use strict';
// ---------------------------------------------------------------------------
// LA TIENDA DE MIS ALIADOS (Daniel, 2026-12-26): comprar directo a un negocio aliado, con carrito. db.js lo carga con UNA línea y lo expone como `endStore`.
//   ec_products     lo que cada negocio vende: nombre, precio y en qué categoría de gasto entra (la de Finanzas). Oculto = no se ofrece
//   ec_orders       el pedido que una persona manda a un negocio: sent → confirmed → ready → delivered (el negocio), o rejected (el negocio) / cancelled (la persona). received_at = ella ya lo anotó en sus gastos
//   ec_order_lines  FOTO de lo pedido (nombre y precio del momento): si el producto cambia o se borra, el pedido no cambia
// SGN no cobra, no guarda tarjetas ni mueve dinero: se paga directo en el negocio. No hay envíos a domicilio: es para recoger.
// El negocio solo ve lo que le piden a él (nunca la lista de compras ni los gastos de la persona).
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

const NAME_MAX = 60;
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
    if (b.hidden !== undefined) {
        if (typeof b.hidden !== 'boolean') return { code: 'HIDDEN' };
        out.hidden = b.hidden;
    }
    return { fields: out };
}

module.exports = function createEndStoreDb(db, { endPersons }) {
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
    `);
    const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' '); // UTC, como las demás tablas ec_*
    const pid = (v) => Number(v) || 0;

    // ---- productos ----
    const ORDERED_SQL = "(SELECT COUNT(DISTINCT l.order_id) FROM ec_order_lines l JOIN ec_orders o ON o.id = l.order_id WHERE l.product_id = p.id AND o.client_id = p.client_id AND o.status NOT IN ('cancelled', 'rejected')) AS ordered";
    const mapProduct = (r) => (r ? {
        id: r.id, clientId: r.client_id, name: r.name, priceCents: r.price_cents, category: r.category, hidden: !!r.hidden, ordered: r.ordered || 0,
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at || '', updatedBy: r.updated_by,
    } : null);
    const listProductsOfClient = (clientId) => db.prepare(`SELECT p.*, ${ORDERED_SQL} FROM ec_products p WHERE p.client_id = ? ORDER BY p.id DESC`).all(pid(clientId)).map(mapProduct);
    const getProduct = (clientId, id) => mapProduct(db.prepare(`SELECT p.*, ${ORDERED_SQL} FROM ec_products p WHERE p.client_id = ? AND p.id = ?`).get(pid(clientId), pid(id)));
    function createProduct(clientId, f, by) {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_products WHERE client_id = ?').get(pid(clientId)).n >= MAX_PRODUCTS) return { error: 'TOO_MANY' };
        const at = nowIso();
        const id = db.prepare('INSERT INTO ec_products (client_id, name, price_cents, category, hidden, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(pid(clientId), f.name, f.priceCents, f.category, f.hidden ? 1 : 0, at, by || '').lastInsertRowid;
        return { product: getProduct(clientId, id) };
    }
    function updateProduct(clientId, id, f, by) {
        const before = getProduct(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        const next = { ...before, ...f };
        db.prepare('UPDATE ec_products SET name = ?, price_cents = ?, category = ?, hidden = ?, updated_at = ?, updated_by = ? WHERE client_id = ? AND id = ?')
            .run(next.name, next.priceCents, next.category, next.hidden ? 1 : 0, nowIso(), by || '', pid(clientId), before.id);
        return { before, product: getProduct(clientId, id) };
    }
    function deleteProduct(clientId, id) {
        const before = getProduct(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_products WHERE client_id = ? AND id = ?').run(pid(clientId), before.id);
        return { product: before };
    }
    // lo que ve un aliado: solo lo que no está oculto
    const listPublic = (clientId) => db.prepare('SELECT id, name, price_cents, category FROM ec_products WHERE client_id = ? AND hidden = 0 ORDER BY category, name COLLATE NOCASE LIMIT ?')
        .all(pid(clientId), MAX_PRODUCTS).map((r) => ({ id: r.id, name: r.name, priceCents: r.price_cents, category: r.category }));

    // ---- pedidos ----
    const linesOf = (orderId) => db.prepare('SELECT product_id, name, price_cents, category, qty FROM ec_order_lines WHERE order_id = ? ORDER BY id').all(orderId)
        .map((l) => ({ productId: l.product_id, name: l.name, priceCents: l.price_cents, category: l.category, qty: l.qty }));
    const mapOrder = (r) => (r ? {
        id: r.id, clientId: r.client_id, customerId: r.customer_id, personId: r.person_id, customerName: r.customer_name || '', status: r.status, totalCents: r.total_cents, category: r.category,
        reason: r.reason || '', movementId: r.movement_id || 0, createdAt: r.created_at, confirmedAt: r.confirmed_at || '', readyAt: r.ready_at || '', closedAt: r.closed_at || '', receivedAt: r.received_at || '',
        updatedAt: r.updated_at, updatedBy: r.updated_by, lines: linesOf(r.id),
    } : null);
    const SELECT_ORDER = 'SELECT o.*, c.name AS customer_name FROM ec_orders o LEFT JOIN ec_customers c ON c.id = o.customer_id';
    const listOrdersOfClient = (clientId, limit = 500) => db.prepare(`${SELECT_ORDER} WHERE o.client_id = ? ORDER BY o.id DESC LIMIT ?`).all(pid(clientId), limit).map(mapOrder);
    const getOrderOfClient = (clientId, id) => mapOrder(db.prepare(`${SELECT_ORDER} WHERE o.client_id = ? AND o.id = ?`).get(pid(clientId), pid(id)));
    // los de la persona: los abiertos y los más recientes
    const listOrdersOfPerson = (personId, limit = 30) => db.prepare(`${SELECT_ORDER} WHERE o.person_id = ? ORDER BY CASE WHEN o.status IN ('sent', 'confirmed', 'ready') THEN 0 ELSE 1 END, o.id DESC LIMIT ?`).all(pid(personId), limit).map(mapOrder);
    const getOrderOfPerson = (personId, id) => mapOrder(db.prepare(`${SELECT_ORDER} WHERE o.person_id = ? AND o.id = ?`).get(pid(personId), pid(id)));

    // input: { clientId, customerId, uid, lines: [{ productId, qty }] }. Los precios son SIEMPRE los de ahora en la base (lo que mande la pantalla no cuenta)
    const createOrder = db.transaction((personId, input) => {
        const { clientId, customerId, uid } = input;
        if (typeof uid !== 'string' || !UID_RE.test(uid)) return { error: 'UID' };
        const same = db.prepare('SELECT id FROM ec_orders WHERE person_id = ? AND client_id = ? AND uid = ?').get(pid(personId), pid(clientId), uid);
        if (same) return { order: getOrderOfPerson(personId, same.id), already: true };
        const asked = Array.isArray(input.lines) ? input.lines : [];
        if (!asked.length || asked.length > MAX_LINES) return { error: 'LINES' };
        const seen = new Set(); const lines = [];
        for (const l of asked) {
            const id = pid(l && l.productId); const qty = Number(l && l.qty);
            if (!id || seen.has(id) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { error: 'LINES' };
            seen.add(id);
            const p = db.prepare('SELECT id, name, price_cents, category FROM ec_products WHERE client_id = ? AND id = ? AND hidden = 0').get(pid(clientId), id);
            if (!p) return { error: 'GONE' };
            lines.push({ productId: p.id, name: p.name, priceCents: p.price_cents, category: p.category, qty });
        }
        if (db.prepare(`SELECT COUNT(*) AS n FROM ec_orders WHERE person_id = ? AND client_id = ? AND status IN (${OPEN.map(() => '?').join(',')})`).get(pid(personId), pid(clientId), ...OPEN).n >= MAX_OPEN_ORDERS) return { error: 'TOO_MANY_OPEN' };
        const total = lines.reduce((n, l) => n + l.priceCents * l.qty, 0);
        const byCat = new Map(); for (const l of lines) byCat.set(l.category, (byCat.get(l.category) || 0) + l.priceCents * l.qty);
        const category = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0][0]; // como gasto entra en la categoría donde más se va
        const at = nowIso();
        const id = db.prepare('INSERT INTO ec_orders (client_id, customer_id, person_id, uid, total_cents, category, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .run(pid(clientId), pid(customerId), pid(personId), uid, total, category, at, at).lastInsertRowid;
        const put = db.prepare('INSERT INTO ec_order_lines (order_id, product_id, name, price_cents, category, qty) VALUES (?, ?, ?, ?, ?, ?)');
        for (const l of lines) put.run(id, l.productId, l.name, l.priceCents, l.category, l.qty);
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
    // «Borrar mi cuenta»: el negocio conserva su venta (es su registro, como las citas); lo que aún no se entregaba se cancela y ya no queda ligado a la persona
    const deleteAll = (personId) => {
        const at = nowIso();
        db.prepare("UPDATE ec_orders SET status = 'cancelled', closed_at = ?, updated_at = ? WHERE person_id = ? AND status IN ('sent', 'confirmed', 'ready')").run(at, at, pid(personId));
        db.prepare('UPDATE ec_orders SET person_id = NULL, movement_id = NULL WHERE person_id = ?').run(pid(personId));
        return true;
    };
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    return {
        listProductsOfClient, getProduct, createProduct, updateProduct, deleteProduct, listPublic,
        listOrdersOfClient, getOrderOfClient, listOrdersOfPerson, getOrderOfPerson, createOrder, setStatus, cancelByPerson, receive, deleteAll,
        limits: { name: NAME_MAX, reason: REASON_MAX, maxProducts: MAX_PRODUCTS, maxLines: MAX_LINES, maxQty: MAX_QTY, maxOpen: MAX_OPEN_ORDERS },
    };
};
module.exports.readProduct = readProduct;
module.exports.BIZ_MOVES = BIZ_MOVES;
module.exports.CANCEL_FROM = CANCEL_FROM;
module.exports.RECEIVE_FROM = RECEIVE_FROM;
