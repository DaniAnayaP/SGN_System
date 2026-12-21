'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OFERTAS DE MIS ALIADOS (Daniel, 2026-12-15). Las tablas y las cuentas; db.js lo carga con UNA línea y exporta `endOffers`. Reglas puras y validación: endOffers.js.
//   ec_offers       lo que publica cada negocio: título, descripción corta, el servicio, el PRECIO DE OFERTA (un monto fijo menor al normal; 0 = gratis), desde–hasta, los días de la semana, «una vez por persona», el cupo de
//                   citas, quién la ve («allies» = solo sus aliados; «discover» = también Descubre) y si está oculta
//   ec_offer_seen   «ya la vi»: la marca la propia persona (una fila por persona y oferta); sirve para el aviso de «oferta nueva» y es de la persona: el negocio solo recibe cuántas citas se pidieron con su oferta
// No hay interruptor global de SGN (decisión de Daniel): las ofertas nacen prendidas y el único tope es fijo, 20 por negocio.
// Una cita pedida con una oferta guarda su FOTO (offer_id, offer_title, list_price y service_price = precio de oferta) en ec_appointments (endCustomersDb.js): si la oferta cambia después, esa cita no cambia.
// «Pedidas» = citas pedidas con la oferta que no se cancelaron; solo el número, nunca quiénes. Esta persona solo ve ofertas de los negocios a los que está LIGADA (y las de Descubre de negocios que prendieron «Aparecer en Mi cartera»).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const eo = require('./endOffers');

module.exports = function createEndOffersDb(db, { endPersons, endCustomers }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_offers (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id       INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            service_id      INTEGER NOT NULL REFERENCES ec_services(id) ON DELETE CASCADE,
            title           TEXT NOT NULL,
            description     TEXT NOT NULL DEFAULT '',
            price           REAL NOT NULL,
            valid_from      TEXT NOT NULL,
            valid_to        TEXT NOT NULL DEFAULT '',
            days            TEXT NOT NULL DEFAULT '',
            once_per_person INTEGER NOT NULL DEFAULT 0,
            cupo            INTEGER,
            audience        TEXT NOT NULL DEFAULT 'allies',
            hidden          INTEGER NOT NULL DEFAULT 0,
            created_at      TEXT NOT NULL,
            created_by      TEXT NOT NULL DEFAULT '',
            updated_at      TEXT,
            updated_by      TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_offers_client ON ec_offers(client_id, hidden, id);
        CREATE TABLE IF NOT EXISTS ec_offer_seen (
            offer_id  INTEGER NOT NULL REFERENCES ec_offers(id) ON DELETE CASCADE,
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            seen_at   TEXT NOT NULL,
            PRIMARY KEY (offer_id, person_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_offer_seen_person ON ec_offer_seen(person_id);
    `);
    const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' '); // «2026-12-15 10:30:00» en UTC, como el resto de las tablas ec_*
    const toMs = (stamp) => Date.parse(String(stamp || '').replace(' ', 'T') + 'Z');
    const pid = (v) => Number(v) || 0;
    const todayOf = (clientId) => ec.utcMsToLocal(endCustomers.zoneOf(clientId), Date.now()).date;

    // «Pedidas» y «mías» se cuentan sobre las citas que NO se cancelaron (una cita cancelada devuelve su lugar)
    const TAKEN_SQL = "(SELECT COUNT(*) FROM ec_appointments a WHERE a.client_id = o.client_id AND a.offer_id = o.id AND a.status <> 'cancelled') AS taken";
    const SELECT_OFFER = `SELECT o.*, s.name AS service_name, s.price AS service_price, s.active AS service_active, ${TAKEN_SQL} FROM ec_offers o JOIN ec_services s ON s.id = o.service_id`;

    const mapOffer = (r, today) => (r ? {
        id: r.id, clientId: r.client_id, serviceId: r.service_id, serviceName: r.service_name || '', servicePrice: r.service_price, serviceActive: !!r.service_active,
        title: r.title, description: r.description, price: r.price, from: r.valid_from, to: r.valid_to || '', days: eo.daysList(r.days), oncePerPerson: !!r.once_per_person,
        cupo: r.cupo === null || r.cupo === undefined ? null : r.cupo, audience: r.audience, hidden: !!r.hidden, taken: r.taken || 0,
        state: eo.stateOf({ hidden: !!r.hidden, from: r.valid_from, to: r.valid_to }, today),
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at || '', updatedBy: r.updated_by,
    } : null);

    // ---- ofertas del negocio ----
    const listOffersOfClient = (clientId) => { const today = todayOf(clientId); return db.prepare(`${SELECT_OFFER} WHERE o.client_id = ? ORDER BY o.id DESC`).all(pid(clientId)).map((r) => mapOffer(r, today)); };
    const getOfferOfClient = (clientId, id) => mapOffer(db.prepare(`${SELECT_OFFER} WHERE o.client_id = ? AND o.id = ?`).get(pid(clientId), pid(id)), todayOf(clientId));
    const countOffers = (clientId) => db.prepare('SELECT COUNT(*) AS n FROM ec_offers WHERE client_id = ?').get(pid(clientId)).n;
    // Los servicios del negocio con su precio, para elegir a cuál va la oferta (los activos primero)
    const listServices = (clientId) => endCustomers.listServices(pid(clientId)).map((s) => ({ id: s.id, name: s.name, price: s.price, active: s.active }));

    // Las reglas que no son de un solo campo: el servicio es del negocio y tiene precio, el precio de oferta es MENOR al normal, y «también en Descubre» solo si el negocio prendió «Aparecer en Mi cartera»
    // requireActive: al crear una oferta o cambiarle el servicio, el servicio tiene que estar prendido (una oferta vieja sí se puede ocultar o corregir aunque su servicio se haya apagado)
    function checkRules(clientId, next, { requireActive = false } = {}) {
        const service = endCustomers.getService(pid(clientId), next.serviceId);
        if (!service) return 'SERVICE';
        if (requireActive && !service.active) return 'SERVICE_OFF';
        if (!(service.price > 0)) return 'SERVICE_PRICE';
        if (!(next.price < service.price)) return 'PRICE_NOT_LOWER';
        if (next.to && next.to < next.from) return 'DATES';
        if (next.audience === 'discover') { const st = endCustomers.getSettings(pid(clientId)); if (!st || !st.listed) return 'NEEDS_LISTED'; }
        return '';
    }
    function createOffer(clientId, fields, by) {
        if (countOffers(clientId) >= eo.MAX_OFFERS) return { error: 'TOO_MANY' };
        const next = { serviceId: fields.serviceId, price: fields.price, from: fields.from || todayOf(clientId), to: fields.to || '', audience: fields.audience || 'allies' };
        const bad = checkRules(clientId, next, { requireActive: true });
        if (bad) return { error: bad };
        const id = db.prepare(`INSERT INTO ec_offers (client_id, service_id, title, description, price, valid_from, valid_to, days, once_per_person, cupo, audience, hidden, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(pid(clientId), next.serviceId, fields.title, fields.description || '', next.price, next.from, next.to, fields.days || '', fields.oncePerPerson ? 1 : 0, fields.cupo === undefined ? null : fields.cupo, next.audience, fields.hidden ? 1 : 0, nowIso(), by || '').lastInsertRowid;
        return { offer: getOfferOfClient(clientId, id) };
    }
    function updateOffer(clientId, id, fields, by) {
        const before = getOfferOfClient(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        const pick = (k, cur) => (fields[k] === undefined ? cur : fields[k]);
        const next = {
            serviceId: pick('serviceId', before.serviceId), title: pick('title', before.title), description: pick('description', before.description), price: pick('price', before.price),
            from: pick('from', before.from) || before.from, to: pick('to', before.to), days: fields.days === undefined ? before.days.join(',') : fields.days, oncePerPerson: pick('oncePerPerson', before.oncePerPerson),
            cupo: pick('cupo', before.cupo), audience: pick('audience', before.audience), hidden: pick('hidden', before.hidden),
        };
        // Solo se vuelven a revisar las reglas cuando cambia algo que las toca (así una oferta vieja se puede ocultar aunque el precio del servicio ya haya bajado)
        const touches = ['serviceId', 'price', 'from', 'to', 'audience'].some((k) => fields[k] !== undefined);
        if (touches) { const bad = checkRules(clientId, next, { requireActive: fields.serviceId !== undefined && fields.serviceId !== before.serviceId }); if (bad) return { error: bad }; }
        db.prepare('UPDATE ec_offers SET service_id = ?, title = ?, description = ?, price = ?, valid_from = ?, valid_to = ?, days = ?, once_per_person = ?, cupo = ?, audience = ?, hidden = ?, updated_at = ?, updated_by = ? WHERE client_id = ? AND id = ?')
            .run(next.serviceId, next.title, next.description, next.price, next.from, next.to || '', next.days, next.oncePerPerson ? 1 : 0, next.cupo === undefined ? null : next.cupo, next.audience, next.hidden ? 1 : 0, nowIso(), by || '', pid(clientId), before.id);
        return { before, offer: getOfferOfClient(clientId, id) };
    }
    function deleteOffer(clientId, id) {
        const before = getOfferOfClient(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_offers WHERE client_id = ? AND id = ?').run(pid(clientId), before.id);
        return { offer: before };
    }

    // ---- el precio al agendar (lo llama endCustomersDb.book DENTRO de su transacción) ----
    // Devuelve { offerId, title, price } o { error: motivo }. Motivos: NOT_FOUND, HIDDEN, SERVICE, NOT_ALLY, NOT_YET, EXPIRED, DAY, PRICE, FULL, USED.
    // `date` es el DÍA de la cita en la zona del negocio. Se exige estar LIGADA a una persona de Mi cartera: las ofertas son de «mis aliados».
    function priceFor(clientId, customer, { offerId, service, date }) {
        const r = db.prepare(`${SELECT_OFFER} WHERE o.client_id = ? AND o.id = ?`).get(pid(clientId), pid(offerId));
        if (!r) return { error: 'NOT_FOUND' };
        if (r.hidden) return { error: 'HIDDEN' };
        if (r.service_id !== service.id || !service.active) return { error: 'SERVICE' };
        if (!db.prepare('SELECT 1 FROM ec_person_links WHERE client_id = ? AND customer_id = ?').get(pid(clientId), pid(customer.id))) return { error: 'NOT_ALLY' };
        if (date < r.valid_from) return { error: 'NOT_YET' };
        if (r.valid_to && date > r.valid_to) return { error: 'EXPIRED' };
        if (!eo.dayOk(r.days, date)) return { error: 'DAY' };
        if (!(service.price > 0 && r.price < service.price)) return { error: 'PRICE' };
        if (r.cupo !== null && r.cupo !== undefined && r.taken >= r.cupo) return { error: 'FULL' };
        if (r.once_per_person && db.prepare("SELECT COUNT(*) AS n FROM ec_appointments WHERE client_id = ? AND offer_id = ? AND customer_id = ? AND status <> 'cancelled'").get(pid(clientId), r.id, pid(customer.id)).n > 0) return { error: 'USED' };
        return { offerId: r.id, title: r.title, price: r.price };
    }

    // ---- lo que ve la persona ----
    // La oferta en la forma que sale hacia la app (nunca lleva quién la pidió ni cuántas se han pedido: solo los lugares que quedan).
    const publicOffer = (r, today) => {
        const remaining = r.cupo === null || r.cupo === undefined ? null : Math.max(0, r.cupo - r.taken);
        return {
            id: r.id, title: r.title, description: r.description, serviceId: r.service_id, serviceName: r.service_name, price: r.price, listPrice: r.service_price,
            from: r.valid_from, to: r.valid_to || '', days: eo.daysList(r.days), once: !!r.once_per_person, remaining, audience: r.audience,
            seen: !!r.seen_at, isNew: !r.seen_at && Date.now() - toMs(r.created_at) < eo.NEW_DAYS * 86400000, createdAt: r.created_at, today,
        };
    };
    // Las ofertas ACTIVAS de un negocio que esta persona puede usar ahora: no ocultas, de un servicio activo, vigentes hoy, con precio realmente menor, con lugar y que no haya usado ya («una vez por persona»).
    // `discover` = la ve alguien que todavía no está ligada: solo las marcadas «también en Descubre».
    function listPublic(clientId, { personId, customerId = 0, discover = false }) {
        const today = todayOf(clientId);
        const rows = db.prepare(`SELECT o.*, s.name AS service_name, s.price AS service_price, s.active AS service_active, ${TAKEN_SQL},
            (SELECT x.seen_at FROM ec_offer_seen x WHERE x.offer_id = o.id AND x.person_id = ?) AS seen_at,
            (SELECT COUNT(*) FROM ec_appointments m WHERE m.client_id = o.client_id AND m.offer_id = o.id AND m.customer_id = ? AND m.status <> 'cancelled') AS mine
            FROM ec_offers o JOIN ec_services s ON s.id = o.service_id WHERE o.client_id = ? AND o.hidden = 0 AND s.active = 1 ${discover ? "AND o.audience = 'discover'" : ''} ORDER BY o.id DESC`).all(pid(personId), pid(customerId), pid(clientId));
        return rows
            .filter((r) => eo.stateOf({ hidden: false, from: r.valid_from, to: r.valid_to }, today) === 'active')
            .filter((r) => r.service_price > 0 && r.price < r.service_price)
            .filter((r) => r.cupo === null || r.cupo === undefined || r.taken < r.cupo)
            .filter((r) => !(r.once_per_person && r.mine > 0))
            .slice(0, eo.MAX_OFFERS)
            .map((r) => publicOffer(r, today));
    }
    // Las promociones que TERMINARON en los últimos `days` días (Daniel, 2026-12-20: «Novedades › Antes» las deja unos días, marcadas «terminó»). Solo título y fecha: nunca precio ni cupos.
    // El día se cuenta en la zona del negocio (`todayOf`); una oferta oculta o de un servicio apagado no sale.
    function listEnded(clientId, days = 7) {
        const today = todayOf(clientId); const base = Date.parse(`${today}T00:00:00Z`); if (!Number.isFinite(base)) return [];
        const iso = (n) => new Date(base - n * 86400000).toISOString().slice(0, 10);
        return db.prepare("SELECT o.id, o.title, o.valid_to AS valid_to FROM ec_offers o JOIN ec_services s ON s.id = o.service_id WHERE o.client_id = ? AND o.hidden = 0 AND s.active = 1 AND o.valid_to <> '' AND o.valid_to >= ? AND o.valid_to < ? ORDER BY o.valid_to DESC, o.id DESC LIMIT 5")
            .all(pid(clientId), iso(days), today).map((r) => ({ id: r.id, title: r.title, to: r.valid_to }));
    }
    // Una oferta vista desde la agenda del negocio (el cliente con sesión): lo que hace falta para pintar el precio. No dice nada del día (lo escoge la persona en la agenda; el servidor lo revisa al confirmar).
    function viewForCustomer(clientId, customer, offerId) {
        const link = db.prepare('SELECT person_id FROM ec_person_links WHERE client_id = ? AND customer_id = ?').get(pid(clientId), pid(customer.id));
        if (!link) return { error: 'NOT_ALLY' };
        const today = todayOf(clientId);
        const r = db.prepare(`SELECT o.*, s.name AS service_name, s.price AS service_price, s.active AS service_active, ${TAKEN_SQL},
            (SELECT x.seen_at FROM ec_offer_seen x WHERE x.offer_id = o.id AND x.person_id = ?) AS seen_at,
            (SELECT COUNT(*) FROM ec_appointments m WHERE m.client_id = o.client_id AND m.offer_id = o.id AND m.customer_id = ? AND m.status <> 'cancelled') AS mine
            FROM ec_offers o JOIN ec_services s ON s.id = o.service_id WHERE o.client_id = ? AND o.id = ?`).get(link.person_id, pid(customer.id), pid(clientId), pid(offerId));
        if (!r) return { error: 'NOT_FOUND' };
        if (r.hidden) return { error: 'HIDDEN' };
        if (!r.service_active) return { error: 'SERVICE' };
        const st = eo.stateOf({ hidden: false, from: r.valid_from, to: r.valid_to }, today);
        if (st === 'expired') return { error: 'EXPIRED' };
        if (!(r.service_price > 0 && r.price < r.service_price)) return { error: 'PRICE' };
        if (r.cupo !== null && r.cupo !== undefined && r.taken >= r.cupo) return { error: 'FULL' };
        if (r.once_per_person && r.mine > 0) return { error: 'USED' };
        return { offer: publicOffer(r, today) };
    }

    // «Ya la vi»: idempotente (la primera vez guarda la hora y las demás no cambian nada). Solo de una oferta de un negocio al que la persona está ligada.
    function markSeen(personId, offerId) {
        const ok = db.prepare('SELECT 1 FROM ec_offers o JOIN ec_person_links l ON l.client_id = o.client_id WHERE o.id = ? AND l.person_id = ?').get(pid(offerId), pid(personId));
        if (!ok) return false;
        db.prepare('INSERT OR IGNORE INTO ec_offer_seen (offer_id, person_id, seen_at) VALUES (?, ?, ?)').run(pid(offerId), pid(personId), nowIso());
        return true;
    }
    const deleteAll = (personId) => { db.prepare('DELETE FROM ec_offer_seen WHERE person_id = ?').run(pid(personId)); return true; };
    // «Borrar mi cuenta» (pieza 1 de Mi cartera) también borra lo que la persona marcó
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    // Las citas de un negocio se enlazan a su oferta por offer_id; el hook le dice a endCustomersDb cómo poner el precio
    if (endCustomers && typeof endCustomers.setOfferHook === 'function') endCustomers.setOfferHook({ priceFor });

    return {
        listOffersOfClient, getOfferOfClient, countOffers, listServices, createOffer, updateOffer, deleteOffer, priceFor, listPublic, listEnded, viewForCustomer, markSeen, deleteAll,
        limits: { title: eo.TITLE_MAX, description: eo.DESC_MAX, maxOffers: eo.MAX_OFFERS, cupo: eo.CUPO_MAX },
    };
};
