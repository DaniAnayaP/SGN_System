'use strict';
// ---------------------------------------------------------------------------
// «Por comprar» de Finanzas personales, paso 1 (Daniel, 2026-12-26): la lista de compras y lo que se guarda al «Ya lo compré». endFinanceDb.js lo carga con UNA línea y lo expone como `endFinance.buy`.
//   ec_fin_wants      lo que la persona quiere comprar: qué, más o menos cuánto (puede ir vacío), para cuándo (fecha o vacío = «Después») y en qué categoría. Al comprarlo se liga a su movimiento y sale de la lista
//   ec_fin_buys       lo que Finanzas no guarda en el movimiento: dónde, a qué hora, ÚLTIMOS 4 de la tarjeta (jamás el número completo), qué era y si ya no va a pedir factura
//   ec_fin_buy_files  los 5 documentos (ticket de compra, ticket de pago, factura PDF, XML y foto), uno de cada uno, CIFRADOS enteros con la misma llave de Facturas (INVOICES_ENC_KEY). Sin llave no se guarda ninguno
//   ec_fin_buy_todo   «Por completar»: el gasto recién anotado, hasta tener sus 5 evidencias (o «No tengo») y los datos del ticket. Solo lo que se anota desde que existe esto (la fila se crea al anotar)
// Todo es de la PERSONA: ninguna ruta de un negocio, de administración o de SaaS lee estas tablas. Toda lectura y escritura filtra por su id. Borrar el movimiento borra su compra y sus documentos.
// ---------------------------------------------------------------------------
const { fromEnv } = require('./fieldCrypto');
const ef = require('./endFinance');

const MAX_OPEN_WANTS = 200;
const TODO_SHOW = 60; // cuántos pendientes se mandan al teléfono
const STORAGE_MAX_BYTES = 150 * 1024 * 1024; // documentos de compras por persona
const KINDS = ['ticket_buy', 'ticket_pay', 'pdf', 'xml', 'photo'];
const FILES = 'ec_fin_buy_files';

module.exports = function createEndFinanceBuyDb(db, { crypto: override } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_fin_wants (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            uid          TEXT NOT NULL,
            name         TEXT NOT NULL,
            amount_cents INTEGER,
            due_on       TEXT NOT NULL DEFAULT '',
            category     TEXT NOT NULL,
            movement_id  INTEGER,
            created_at   TEXT NOT NULL,
            updated_at   TEXT,
            UNIQUE (person_id, uid)
        );
        CREATE TABLE IF NOT EXISTS ec_fin_buys (
            movement_id INTEGER PRIMARY KEY REFERENCES ec_fin_movements(id) ON DELETE CASCADE,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            item        TEXT NOT NULL DEFAULT '',
            merchant    TEXT NOT NULL DEFAULT '',
            bought_time TEXT NOT NULL DEFAULT '',
            card_last4  TEXT NOT NULL DEFAULT '',
            no_invoice  INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_buys_person ON ec_fin_buys(person_id, movement_id);
        CREATE TABLE IF NOT EXISTS ec_fin_buy_files (
            movement_id INTEGER NOT NULL REFERENCES ec_fin_movements(id) ON DELETE CASCADE,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind        TEXT NOT NULL,
            mime        TEXT NOT NULL,
            data        BLOB NOT NULL,
            size        INTEGER NOT NULL,
            enc_kid     TEXT NOT NULL,
            created_at  TEXT NOT NULL,
            PRIMARY KEY (movement_id, kind)
        );
        CREATE TABLE IF NOT EXISTS ec_fin_buy_todo (
            movement_id INTEGER PRIMARY KEY REFERENCES ec_fin_movements(id) ON DELETE CASCADE,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            none_kinds  TEXT NOT NULL DEFAULT '',
            done_at     TEXT NOT NULL DEFAULT '',
            created_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_buy_todo_person ON ec_fin_buy_todo(person_id, done_at, movement_id);
    `);
    const hasCol = (table, col) => db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col);
    if (!hasCol('ec_fin_wants', 'need')) db.exec("ALTER TABLE ec_fin_wants ADD COLUMN need TEXT NOT NULL DEFAULT ''");
    // el enlace del producto que encontró en internet y la foto chica que tomó (2026-12-28)
    if (!hasCol('ec_fin_wants', 'url')) db.exec("ALTER TABLE ec_fin_wants ADD COLUMN url TEXT NOT NULL DEFAULT ''");
    if (!hasCol('ec_fin_wants', 'photo')) db.exec("ALTER TABLE ec_fin_wants ADD COLUMN photo TEXT NOT NULL DEFAULT ''");
    // dónde piensa comprarlo (Daniel, 2026-12-28: «¿ya sabes dónde comprar?»)
    if (!hasCol('ec_fin_wants', 'store')) db.exec("ALTER TABLE ec_fin_wants ADD COLUMN store TEXT NOT NULL DEFAULT ''");
    // lo que va dentro de una compra: para qué es y cada servicio o artículo (Daniel, 2026-12-28). Es UNA compra con un total; esto es el detalle
    if (!hasCol('ec_fin_wants', 'detail')) db.exec("ALTER TABLE ec_fin_wants ADD COLUMN detail TEXT NOT NULL DEFAULT ''");
    if (!hasCol('ec_fin_buys', 'detail')) db.exec("ALTER TABLE ec_fin_buys ADD COLUMN detail TEXT NOT NULL DEFAULT ''");
    const detailOf = (text) => { if (!text) return null; try { const d = JSON.parse(text); return d && Array.isArray(d.lines) && d.lines.length ? d : null; } catch { return null; } };
    const fc = override || fromEnv('INVOICES_ENC_KEY');
    const aad = (kind, movementId) => `${FILES}|${kind}|${movementId}`;
    const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
    const pid = (v) => Number(v) || 0;

    // si la llave se cambió (la nueva en INVOICES_ENC_KEY y la vieja en INVOICES_ENC_KEY_OLD), al arrancar los documentos se vuelven a cerrar con la nueva
    if (fc.ready()) {
        try {
            const old = db.prepare(`SELECT movement_id, kind, data FROM ${FILES} WHERE enc_kid <> ?`).all(fc.kid());
            const put = db.prepare(`UPDATE ${FILES} SET data = ?, enc_kid = ? WHERE movement_id = ? AND kind = ?`);
            let done = 0;
            for (const r of old) { try { put.run(fc.sealBuf(fc.openBuf(Buffer.from(r.data), aad(r.kind, r.movement_id)), aad(r.kind, r.movement_id)), fc.kid(), r.movement_id, r.kind); done += 1; } catch { /* se queda como está */ } }
            if (old.length) console.log(`[por comprar] documentos vueltos a cifrar: ${done} de ${old.length}`);
        } catch (err) { console.error('[por comprar] no se pudieron revisar los documentos:', err && err.code); }
    }

    // ---- la lista ----
    const mapWant = (r) => (r ? { id: r.id, uid: r.uid, name: r.name, amountCents: r.amount_cents, due: r.due_on || '', category: r.category, need: ef.needOf(r.category, r.need), url: r.url || '', photo: r.photo || '', store: r.store || '', detail: detailOf(r.detail), createdAt: r.created_at } : null);
    const listWants = (personId) => db.prepare("SELECT * FROM ec_fin_wants WHERE person_id = ? AND movement_id IS NULL ORDER BY CASE WHEN due_on = '' THEN 1 ELSE 0 END, due_on, id").all(pid(personId)).map(mapWant);
    const getWant = (personId, id) => mapWant(db.prepare('SELECT * FROM ec_fin_wants WHERE person_id = ? AND id = ? AND movement_id IS NULL').get(pid(personId), pid(id)));
    function createWant(personId, f) {
        const same = db.prepare('SELECT * FROM ec_fin_wants WHERE person_id = ? AND uid = ?').get(pid(personId), f.uid);
        if (same) return { want: mapWant(same), already: true };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_fin_wants WHERE person_id = ? AND movement_id IS NULL').get(pid(personId)).n >= MAX_OPEN_WANTS) return { error: 'TOO_MANY_WANTS' };
        const id = db.prepare('INSERT INTO ec_fin_wants (person_id, uid, name, amount_cents, due_on, category, need, url, photo, store, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(pid(personId), f.uid, f.name, f.amountCents, f.due, f.category, f.need || '', f.url || '', f.photo || '', f.store || '', f.detail || '', nowIso()).lastInsertRowid;
        return { want: getWant(personId, id) };
    }
    function updateWant(personId, id, f) {
        const cur = getWant(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        // el enlace, la foto, el lugar y el detalle se quedan como estaban si no se mandan (editar el nombre o el precio no los borra)
        const kept = cur.detail ? JSON.stringify(cur.detail) : '';
        db.prepare('UPDATE ec_fin_wants SET name = ?, amount_cents = ?, due_on = ?, category = ?, need = ?, url = ?, photo = ?, store = ?, detail = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(f.name, f.amountCents, f.due, f.category, f.need || '', f.url === undefined ? cur.url : f.url, f.photo === undefined ? cur.photo : f.photo, f.store === undefined ? cur.store : f.store, f.detail === undefined ? kept : f.detail, nowIso(), pid(personId), cur.id);
        return { want: getWant(personId, cur.id) };
    }
    function deleteWant(personId, id) {
        const out = db.prepare('DELETE FROM ec_fin_wants WHERE person_id = ? AND id = ? AND movement_id IS NULL').run(pid(personId), pid(id));
        return out.changes ? { ok: true } : { error: 'NOT_FOUND' };
    }

    // ---- las compras ----
    const docsOf = (personId, movementId) => db.prepare(`SELECT kind, mime, size FROM ${FILES} WHERE person_id = ? AND movement_id = ?`).all(pid(personId), pid(movementId))
        .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)).map((r) => ({ kind: r.kind, mime: r.mime, size: r.size }));
    const mapBuy = (personId, r) => ({ movementId: r.movement_id, item: r.item, merchant: r.merchant, time: r.bought_time, last4: r.card_last4, noInvoice: !!r.no_invoice, detail: detailOf(r.detail), docs: docsOf(personId, r.movement_id) });
    function getBuy(personId, movementId) {
        const r = db.prepare('SELECT * FROM ec_fin_buys WHERE person_id = ? AND movement_id = ?').get(pid(personId), pid(movementId));
        return r ? mapBuy(personId, r) : null;
    }
    // guarda lo de la compra y saca de la lista lo que se compró (todo junto)
    const saveBuy = db.transaction((personId, movementId, f) => {
        db.prepare(`INSERT INTO ec_fin_buys (movement_id, person_id, item, merchant, bought_time, card_last4, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(movement_id) DO UPDATE SET item = excluded.item, merchant = COALESCE(NULLIF(excluded.merchant, ''), merchant), bought_time = COALESCE(NULLIF(excluded.bought_time, ''), bought_time), card_last4 = COALESCE(NULLIF(excluded.card_last4, ''), card_last4), detail = COALESCE(NULLIF(excluded.detail, ''), detail)`)
            .run(pid(movementId), pid(personId), f.item, f.merchant, f.time, f.last4, f.detail || '', nowIso());
        // lo que ya había marcado en la lista (necesario o gusto) pasa al gasto, si sigue en la misma categoría
        // una compra puede sacar varios de la lista (un pedido a un aliado trae varios)
        for (const wantId of new Set([f.wantId, ...(f.wantIds || [])].map(pid).filter(Boolean))) {
            // si se compra algo de la lista, su detalle se va con la compra
            db.prepare(`UPDATE ec_fin_buys SET detail = COALESCE((SELECT w.detail FROM ec_fin_wants w WHERE w.person_id = ? AND w.id = ?), '') WHERE person_id = ? AND movement_id = ? AND detail = ''`)
                .run(pid(personId), wantId, pid(personId), pid(movementId));
            db.prepare(`UPDATE ec_fin_movements SET need = COALESCE((SELECT w.need FROM ec_fin_wants w WHERE w.person_id = ? AND w.id = ? AND w.category = ec_fin_movements.category), '') WHERE person_id = ? AND id = ? AND need = ''`)
                .run(pid(personId), wantId, pid(personId), pid(movementId));
            db.prepare('UPDATE ec_fin_wants SET movement_id = ?, updated_at = ? WHERE person_id = ? AND id = ? AND movement_id IS NULL').run(pid(movementId), nowIso(), pid(personId), wantId);
        }
        return getBuy(personId, movementId);
    });
    // las compras más recientes, con lo que traen (para ver qué documentos faltan); `since` = desde qué fecha del movimiento
    const recent = (personId, since, limit = 30) => db.prepare(`SELECT b.*, m.amount_cents AS cents, m.occurred_on AS date, m.category, m.account FROM ec_fin_buys b JOIN ec_fin_movements m ON m.id = b.movement_id AND m.person_id = b.person_id
        WHERE b.person_id = ? AND m.occurred_on >= ? ORDER BY m.occurred_on DESC, b.movement_id DESC LIMIT ?`).all(pid(personId), String(since || ''), Math.min(100, Math.max(1, limit)))
        .map((r) => ({ ...mapBuy(personId, r), amountCents: r.cents, date: r.date, category: r.category, account: r.account }));
    // cuántas compras de esas fechas siguen sin factura (ni PDF ni XML) y la persona no dijo «no voy a pedirla»
    const missingInvoice = (personId, since) => db.prepare(`SELECT COUNT(*) AS n, MIN(m.occurred_on) AS oldest FROM ec_fin_buys b JOIN ec_fin_movements m ON m.id = b.movement_id AND m.person_id = b.person_id
        WHERE b.person_id = ? AND m.occurred_on >= ? AND b.no_invoice = 0 AND NOT EXISTS (SELECT 1 FROM ${FILES} f WHERE f.movement_id = b.movement_id AND f.kind IN ('pdf', 'xml'))`).get(pid(personId), String(since || ''));
    function setNoInvoice(personId, movementId, on) {
        const out = db.prepare('UPDATE ec_fin_buys SET no_invoice = ? WHERE person_id = ? AND movement_id = ?').run(on ? 1 : 0, pid(personId), pid(movementId));
        return out.changes ? { buy: getBuy(personId, movementId) } : { error: 'NOT_FOUND' };
    }
    // movimiento → cuántos documentos (para marcar las compras en «Movimientos»). Los números ya vienen filtrados por persona desde endFinanceDb.js
    function marks(ids) {
        const list = (ids || []).map(pid).filter(Boolean);
        const out = new Map();
        for (let i = 0; i < list.length; i += 500) {
            const part = list.slice(i, i + 500); const q = part.map(() => '?').join(',');
            db.prepare(`SELECT b.movement_id AS id, (SELECT COUNT(*) FROM ${FILES} f WHERE f.movement_id = b.movement_id) AS n FROM ec_fin_buys b WHERE b.movement_id IN (${q})`).all(...part).forEach((r) => out.set(r.id, r.n));
        }
        return out;
    }

    // ---- documentos (cifrados) ----
    const used = (personId) => db.prepare(`SELECT COALESCE(SUM(size), 0) AS n FROM ${FILES} WHERE person_id = ?`).get(pid(personId)).n;
    function docPut(personId, movementId, kind, buf, mime) {
        if (!fc.ready()) return { error: 'BUY_DOCS_OFF' };
        if (!KINDS.includes(kind)) return { error: 'DOC_KIND' };
        return db.transaction(() => {
            if (!getBuy(personId, movementId)) return { error: 'NOT_FOUND' };
            const old = db.prepare(`SELECT size FROM ${FILES} WHERE movement_id = ? AND person_id = ? AND kind = ?`).get(pid(movementId), pid(personId), kind);
            if (used(personId) - (old ? old.size : 0) + buf.length > STORAGE_MAX_BYTES) return { error: 'STORAGE_FULL' };
            db.prepare(`INSERT INTO ${FILES} (movement_id, person_id, kind, mime, data, size, enc_kid, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(movement_id, kind) DO UPDATE SET mime = excluded.mime, data = excluded.data, size = excluded.size, enc_kid = excluded.enc_kid, created_at = excluded.created_at`)
                .run(pid(movementId), pid(personId), kind, mime, fc.sealBuf(buf, aad(kind, pid(movementId))), buf.length, fc.kid(), nowIso());
            return { buy: getBuy(personId, movementId) };
        })();
    }
    function docGet(personId, movementId, kind) {
        if (!fc.ready()) return null;
        const r = db.prepare(`SELECT data, mime FROM ${FILES} WHERE person_id = ? AND movement_id = ? AND kind = ?`).get(pid(personId), pid(movementId), kind);
        return r ? { data: fc.openBuf(Buffer.from(r.data), aad(kind, pid(movementId))), mime: r.mime } : null;
    }
    function docDelete(personId, movementId, kind) {
        const out = db.prepare(`DELETE FROM ${FILES} WHERE person_id = ? AND movement_id = ? AND kind = ?`).run(pid(personId), pid(movementId), kind);
        return out.changes ? { buy: getBuy(personId, movementId) } : { error: 'NO_FILE' };
    }

    // ---- «Por completar»: el gasto anotado que todavía no tiene sus evidencias y los datos del ticket ----
    const kindsOf = (text) => String(text || '').split(',').filter((k) => KINDS.includes(k));
    const TODO_SQL = `SELECT t.movement_id, t.none_kinds, t.done_at, m.amount_cents AS cents, m.occurred_on AS date, m.category, m.account, m.note, m.has_receipt, b.item, b.merchant, b.bought_time, b.card_last4
        FROM ec_fin_buy_todo t JOIN ec_fin_movements m ON m.id = t.movement_id AND m.person_id = t.person_id AND m.kind = 'expense'
        LEFT JOIN ec_fin_buys b ON b.movement_id = t.movement_id AND b.person_id = t.person_id`;
    function todoState(personId, r) {
        const saved = docsOf(personId, r.movement_id).map((d) => d.kind);
        // la foto del ticket que ya puso al anotar cuenta como «ticket de compra»: no se le pide dos veces
        const have = KINDS.filter((k) => saved.includes(k) || (k === 'ticket_buy' && !!r.has_receipt));
        const none = kindsOf(r.none_kinds).filter((k) => !have.includes(k));
        const item = r.item || r.note || ''; const merchant = r.merchant || '';
        return { movementId: r.movement_id, amountCents: r.cents, date: r.date, category: r.category, account: r.account, item, merchant, time: r.bought_time || '', last4: r.card_last4 || '',
            have, none, receipt: !!r.has_receipt && !saved.includes('ticket_buy'), settled: have.length + none.length, total: KINDS.length, dataMissing: !item || !merchant, closed: !!r.done_at };
    }
    const todoComplete = (s) => s.settled === s.total && !s.dataMissing;
    const todoDone = (personId, movementId, on) => db.prepare('UPDATE ec_fin_buy_todo SET done_at = ? WHERE person_id = ? AND movement_id = ?').run(on ? nowIso() : '', pid(personId), pid(movementId));
    const noInvoiceMark = (personId, movementId, on) => db.prepare('UPDATE ec_fin_buys SET no_invoice = ? WHERE person_id = ? AND movement_id = ?').run(on ? 1 : 0, pid(personId), pid(movementId));
    // al anotar un gasto: queda pendiente. Solo gastos propios; nunca el ajuste de saldo ni el pago de la tarjeta
    function todoAdd(personId, movementId) {
        db.prepare("INSERT OR IGNORE INTO ec_fin_buy_todo (movement_id, person_id, created_at) SELECT id, person_id, ? FROM ec_fin_movements WHERE id = ? AND person_id = ? AND kind = 'expense' AND category NOT IN ('opening', 'card_paid')").run(nowIso(), pid(movementId), pid(personId));
    }
    function todoGet(personId, movementId) {
        const r = db.prepare(`${TODO_SQL} WHERE t.person_id = ? AND t.movement_id = ?`).get(pid(personId), pid(movementId));
        return r ? todoState(personId, r) : null;
    }
    // si ya quedó completo (aquí o desde Compras), sale de la lista
    function todoFinish(personId, movementId) {
        const s = todoGet(personId, movementId);
        if (!s) return null;
        if (!s.closed && todoComplete(s)) { todoDone(personId, movementId, true); return { ...s, closed: true }; }
        return s;
    }
    function todoList(personId) {
        const rows = db.prepare(`${TODO_SQL} WHERE t.person_id = ? AND t.done_at = '' ORDER BY m.occurred_on DESC, t.movement_id DESC`).all(pid(personId));
        const items = [];
        for (const r of rows) {
            const s = todoState(personId, r);
            if (todoComplete(s)) todoDone(personId, r.movement_id, true); else items.push(s);
        }
        return { items: items.slice(0, TODO_SHOW), total: items.length };
    }
    // «No tengo» (o deshacerlo) en una evidencia; si no tiene ni PDF ni XML, ya no se le recuerda la factura
    function todoMark(personId, movementId, kind, on) {
        const s = todoGet(personId, movementId);
        if (!s) return { error: 'NOT_FOUND' };
        if (!KINDS.includes(kind)) return { error: 'DOC_KIND' };
        const set = new Set(s.none); if (on) set.add(kind); else set.delete(kind);
        db.prepare('UPDATE ec_fin_buy_todo SET none_kinds = ?, done_at = ? WHERE person_id = ? AND movement_id = ?').run(KINDS.filter((k) => set.has(k)).join(','), '', pid(personId), pid(movementId));
        if (kind === 'pdf' || kind === 'xml') noInvoiceMark(personId, movementId, set.has('pdf') && set.has('xml'));
        return { item: todoFinish(personId, movementId) };
    }
    // «No tengo nada más» (se cierra como esté) y «Volver a abrir»
    function todoClose(personId, movementId, on) {
        const s = todoGet(personId, movementId);
        if (!s) return { error: 'NOT_FOUND' };
        todoDone(personId, movementId, on);
        const hasInvoice = s.have.includes('pdf') || s.have.includes('xml');
        if (!hasInvoice) noInvoiceMark(personId, movementId, on || (s.none.includes('pdf') && s.none.includes('xml')));
        return { item: todoGet(personId, movementId) };
    }
    // antes de guardar un dato o un documento de un gasto anotado, se crea su «compra» (si no la tiene)
    function todoBuy(personId, movementId, f) {
        const s = todoGet(personId, movementId);
        if (!s) return { error: 'NOT_FOUND' };
        const data = f || { item: s.item, merchant: '', time: '', last4: '' };
        saveBuy(personId, movementId, { item: data.item || s.item, merchant: data.merchant, time: data.time, last4: s.account === 'debit' || s.account === 'credit' ? data.last4 : '' });
        if (s.none.includes('pdf') && s.none.includes('xml')) noInvoiceMark(personId, movementId, true);
        return { item: todoFinish(personId, movementId) };
    }
    // los lugares de compras anteriores, para elegirlos sin volver a escribir
    function todoPlaces(personId) {
        const rows = db.prepare(`SELECT b.merchant, b.item FROM ec_fin_buys b JOIN ec_fin_movements m ON m.id = b.movement_id AND m.person_id = b.person_id
            WHERE b.person_id = ? AND b.merchant <> '' ORDER BY m.occurred_on DESC, b.movement_id DESC LIMIT 80`).all(pid(personId));
        const seen = new Set(); const out = [];
        for (const r of rows) { const k = r.merchant.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ merchant: r.merchant, item: r.item }); } if (out.length >= 10) break; }
        return out;
    }

    // ---- borrado ----
    // al borrar un movimiento: su compra, sus documentos, y lo que se había marcado como comprado con él regresa a la lista (no se pierde lo que quería)
    function dropMovement(personId, movementId) {
        db.prepare(`DELETE FROM ${FILES} WHERE movement_id = ? AND person_id = ?`).run(pid(movementId), pid(personId));
        db.prepare('DELETE FROM ec_fin_buys WHERE movement_id = ? AND person_id = ?').run(pid(movementId), pid(personId));
        db.prepare('DELETE FROM ec_fin_buy_todo WHERE movement_id = ? AND person_id = ?').run(pid(movementId), pid(personId));
        db.prepare('UPDATE ec_fin_wants SET movement_id = NULL, updated_at = ? WHERE movement_id = ? AND person_id = ?').run(nowIso(), pid(movementId), pid(personId));
    }
    function deleteAll(personId) {
        db.prepare(`DELETE FROM ${FILES} WHERE person_id = ?`).run(pid(personId));
        db.prepare('DELETE FROM ec_fin_buys WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_fin_buy_todo WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_fin_wants WHERE person_id = ?').run(pid(personId));
    }
    const countWants = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_fin_wants WHERE person_id = ?').get(pid(personId)).n;

    return { listWants, getWant, createWant, updateWant, deleteWant, getBuy, saveBuy, recent, missingInvoice, setNoInvoice, marks, docsReady: () => fc.ready(), docPut, docGet, docDelete, used, dropMovement, deleteAll, countWants, todoAdd, todoGet, todoList, todoMark, todoClose, todoBuy, todoFinish, todoPlaces };
};
module.exports.KINDS = KINDS;
module.exports.STORAGE_MAX_BYTES = STORAGE_MAX_BYTES;
module.exports.MAX_OPEN_WANTS = MAX_OPEN_WANTS;
