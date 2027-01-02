'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pieza 2: las tablas de FINANZAS PERSONALES «Solo yo» y el acceso a ellas. db.js lo carga con UNA línea y exporta `endFinance`.
//   ec_fin_state       una fila por persona que ya empezó: cuándo aceptó el aviso (el texto legal lo publica Daniel después), su moneda y, si el servicio se pausó, desde cuándo
//   ec_fin_movements   gastos e ingresos: monto en centavos, categoría (llave fija), cuenta (SOLO el tipo: efectivo, débito o crédito), nota, fecha. `space_id` NULL = «Solo yo»;
//                      queda listo para los espacios compartidos de la pieza 4 (hoy nunca se usa). `uid` es el id que genera el aparato: repetir el mismo uid no duplica (captura sin internet)
//   ec_fin_receipts    la foto del ticket de un movimiento (JPEG ya reducido); solo la lee su dueña
//   ec_fin_budgets     el tope mensual por categoría de gasto
//   ec_fin_goals       las metas: nombre, monto objetivo y lo ahorrado
//   ec_fin_items       deudas, inversiones y préstamos (adquiridos y ofrecidos): lo que se debe, se invirtió o se prestó; lo pagado, cobrado o retirado SIEMPRE se calcula de sus movimientos ligados (nunca se guarda aparte)
//   ec_fin_wants, ec_fin_buys, ec_fin_buy_files «Por comprar»: la lista de compras, lo de cada compra y sus documentos cifrados (endFinanceBuyDb.js)
//   ec_fin_item_events un abono / cobro / aporte / retiro: liga un registro con SU movimiento (se borra el movimiento y desaparece el evento; se borra el registro y los movimientos se quedan en el historial)
// Los datos son de la PERSONA: ninguna ruta de un negocio, de administración o de SaaS lee estas tablas. Toda lectura y escritura filtra por el id de la persona.
// El interruptor GLOBAL «Finanzas personales para clientes» vive en system_state (apagado por omisión). Reglas puras y validación: endFinance.js.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');
const ec = require('./endCustomers');
const pj = require('./endFinanceProj');
const { buildOutlook, lastDayOf } = require('./endFinanceOutlook');

const SWITCH_KEY = 'mi_finance_enabled';

module.exports = function createEndFinanceDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_fin_state (
            person_id       INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            consent_at      TEXT,
            consent_version TEXT NOT NULL DEFAULT '',
            currency        TEXT NOT NULL DEFAULT 'MXN',
            paused_since    TEXT,
            created_at      TEXT NOT NULL,
            updated_at      TEXT
        );
        CREATE TABLE IF NOT EXISTS ec_fin_movements (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            space_id     INTEGER,
            uid          TEXT NOT NULL,
            kind         TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            category     TEXT NOT NULL,
            account      TEXT NOT NULL,
            note         TEXT NOT NULL DEFAULT '',
            occurred_on  TEXT NOT NULL,
            has_receipt  INTEGER NOT NULL DEFAULT 0,
            created_at   TEXT NOT NULL,
            updated_at   TEXT,
            UNIQUE (person_id, uid)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_movements_person_date ON ec_fin_movements(person_id, occurred_on, id);
        CREATE TABLE IF NOT EXISTS ec_fin_receipts (
            movement_id INTEGER PRIMARY KEY REFERENCES ec_fin_movements(id) ON DELETE CASCADE,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            photo       BLOB NOT NULL,
            mime        TEXT NOT NULL,
            created_at  TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_fin_budgets (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            space_id     INTEGER,
            category     TEXT NOT NULL,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            updated_at   TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_fin_budgets_unique ON ec_fin_budgets(person_id, IFNULL(space_id, 0), category);
        CREATE TABLE IF NOT EXISTS ec_fin_goals (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            space_id     INTEGER,
            name         TEXT NOT NULL,
            target_cents INTEGER NOT NULL CHECK (target_cents > 0),
            saved_cents  INTEGER NOT NULL DEFAULT 0 CHECK (saved_cents >= 0),
            created_at   TEXT NOT NULL,
            updated_at   TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_goals_person ON ec_fin_goals(person_id);
        CREATE TABLE IF NOT EXISTS ec_fin_items (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind         TEXT NOT NULL CHECK (kind IN ('debt', 'invest', 'loan_in', 'loan_out')),
            name         TEXT NOT NULL,
            who          TEXT NOT NULL DEFAULT '',
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            value_cents  INTEGER CHECK (value_cents IS NULL OR value_cents >= 0),
            value_mark   INTEGER NOT NULL DEFAULT 0,
            start_on     TEXT NOT NULL,
            due_on       TEXT,
            note         TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL,
            updated_at   TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_items_person ON ec_fin_items(person_id, kind);
        CREATE TABLE IF NOT EXISTS ec_fin_item_events (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            item_id     INTEGER NOT NULL REFERENCES ec_fin_items(id) ON DELETE CASCADE,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            movement_id INTEGER NOT NULL UNIQUE REFERENCES ec_fin_movements(id) ON DELETE CASCADE,
            role        TEXT NOT NULL CHECK (role IN ('pay', 'collect', 'add', 'withdraw')),
            created_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_item_events_item ON ec_fin_item_events(item_id, id);
    `);
    // 2026-12-26: «necesario o gusto» de cada gasto (vacío = según su categoría) y «Mi reparto» de la persona
    const columnsOf = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!columnsOf('ec_fin_movements').includes('need')) db.exec("ALTER TABLE ec_fin_movements ADD COLUMN need TEXT NOT NULL DEFAULT ''");
    if (!columnsOf('ec_fin_state').includes('split')) db.exec("ALTER TABLE ec_fin_state ADD COLUMN split TEXT NOT NULL DEFAULT ''");

    // 2026-12-26 «Mis libros»: el libro 0 es el Personal (sin fila); `book_id` dice de qué libro es cada movimiento y `pair_id` liga los dos lados de «Pasar entre libros»
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_fin_books (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            kind       TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_books_person ON ec_fin_books(person_id);
    `);
    if (!columnsOf('ec_fin_movements').includes('book_id')) db.exec('ALTER TABLE ec_fin_movements ADD COLUMN book_id INTEGER NOT NULL DEFAULT 0');
    if (!columnsOf('ec_fin_movements').includes('pair_id')) db.exec("ALTER TABLE ec_fin_movements ADD COLUMN pair_id TEXT NOT NULL DEFAULT ''");
    // parte 2 (estados financieros): las deudas, préstamos e inversiones también pueden ser de un libro (el préstamo o el equipo del negocio)
    if (!columnsOf('ec_fin_items').includes('book_id')) db.exec('ALTER TABLE ec_fin_items ADD COLUMN book_id INTEGER NOT NULL DEFAULT 0');

    // parte 5 (tarjetas): de qué tarjeta es un movimiento y si ya se palomeó contra el estado de cuenta
    if (!columnsOf('ec_fin_movements').includes('card_id')) db.exec('ALTER TABLE ec_fin_movements ADD COLUMN card_id INTEGER NOT NULL DEFAULT 0');
    if (!columnsOf('ec_fin_movements').includes('card_ok')) db.exec('ALTER TABLE ec_fin_movements ADD COLUMN card_ok INTEGER NOT NULL DEFAULT 0');
    // 2026-12-27: el movimiento con que un préstamo o una inversión entró o salió de sus cuentas al registrarlo (0 = no movió nada)
    if (!columnsOf('ec_fin_items').includes('open_movement_id')) db.exec('ALTER TABLE ec_fin_items ADD COLUMN open_movement_id INTEGER NOT NULL DEFAULT 0');
    // ventas fiadas y mercancía fiada: al cobrarlas o pagarlas cuentan como venta o como costo
    if (!columnsOf('ec_fin_items').includes('trade')) db.exec('ALTER TABLE ec_fin_items ADD COLUMN trade INTEGER NOT NULL DEFAULT 0');
    // la mercancía que un negocio tiene (lo que vale), con la fecha en que la persona la escribió
    db.exec(`CREATE TABLE IF NOT EXISTS ec_fin_stock (
        person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
        book_id    INTEGER NOT NULL,
        on_date    TEXT NOT NULL,
        cents      INTEGER NOT NULL CHECK (cents >= 0),
        updated_at TEXT NOT NULL,
        PRIMARY KEY (person_id, book_id, on_date)
    )`);
    // y cuándo dijo «Con cuánto empiezo» (vacío = todavía no; con eso la campana deja de recordárselo)
    if (!columnsOf('ec_fin_state').includes('start_at')) db.exec("ALTER TABLE ec_fin_state ADD COLUMN start_at TEXT NOT NULL DEFAULT ''");
    // 2026-12-28: qué DÍA dijo cuánto tenía, por libro y cuenta ({"0:cash":"2026-12-28"}). Lo anotado con fecha anterior ya iba en esa cifra (ver keepDeclared)
    if (!columnsOf('ec_fin_state').includes('start_days')) db.transaction(() => {
        db.exec("ALTER TABLE ec_fin_state ADD COLUMN start_days TEXT NOT NULL DEFAULT ''");
        // para lo ya capturado: el día (hora del centro de México) de la última vez que guardó «Con cuánto empiezo»
        const rows = db.prepare("SELECT DISTINCT s.person_id AS p, m.book_id AS b, m.account AS a, date(s.start_at, '-6 hours') AS d FROM ec_fin_state s JOIN ec_fin_movements m ON m.person_id = s.person_id AND m.space_id IS NULL AND m.category = ? AND m.account IN ('cash', 'debit') WHERE s.start_at <> ''").all(ef.START_CATEGORY);
        const by = new Map();
        for (const r of rows) { if (!by.has(r.p)) by.set(r.p, {}); by.get(r.p)[`${r.b}:${r.a}`] = r.d; }
        const put = db.prepare('UPDATE ec_fin_state SET start_days = ? WHERE person_id = ?');
        by.forEach((days, person) => put.run(JSON.stringify(days), person));
    })();

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    // El pago de una tarjeta, el saldo inicial y el dinero de un préstamo mueven las cuentas, pero no son ingreso ni gasto: fuera de todos los totales (sí cuentan en los saldos)
    const NOT_FLOW = ef.NOT_FLOW_CATEGORIES.map((c) => `'${c}'`).join(', ');
    const NO_CARD = ` AND category NOT IN (${NOT_FLOW})`;

    // Qué movimientos se ven: un libro (con lo que le pasaron o sacó) o todo junto, donde pasar dinero entre libros propios no es ingreso ni gasto
    const bookScope = (book) => (book === 'all' || book === undefined ? { sql: " AND pair_id = ''", args: [] } : { sql: ' AND book_id = ?', args: [Number(book) || 0] });

    // ---- el interruptor global (apagado por omisión: sin fila = apagado) ----
    const isEnabled = () => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(SWITCH_KEY); return !!r && r.value === '1'; };
    function setEnabled(on) {
        db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(SWITCH_KEY, on ? '1' : '0');
        return isEnabled();
    }

    // ---- estado de la persona (aviso aceptado, moneda, pausa) ----
    const mapState = (r) => (r ? { personId: r.person_id, consentAt: r.consent_at || '', consentVersion: r.consent_version || '', currency: r.currency || 'MXN', pausedSince: r.paused_since || '', createdAt: r.created_at } : null);
    const getState = (personId) => mapState(db.prepare('SELECT * FROM ec_fin_state WHERE person_id = ?').get(Number(personId) || 0));
    function acceptConsent(personId, currency) {
        const now = nowIso();
        const cur = ['MXN', 'USD'].includes(currency) ? currency : 'MXN';
        db.prepare(`INSERT INTO ec_fin_state (person_id, consent_at, consent_version, currency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(person_id) DO UPDATE SET consent_at = excluded.consent_at, consent_version = excluded.consent_version, updated_at = excluded.updated_at`).run(personId, now, ef.CONSENT_VERSION, cur, now, now);
        return getState(personId);
    }
    // Pausa (HEREDADA): hasta 2026-12-12 Finanzas la ofrecía un negocio y, si lo quitaba, la persona quedaba en pausa. Ahora es un servicio de SGN para todas: endFinanceRoutes.info() solo LIMPIA la pausa que haya quedado (activo = true) y ya no la crea ni borra nada por ella.
    function syncPause(personId, active) {
        const st = getState(personId);
        if (!st) return null;
        if (active && st.pausedSince) db.prepare('UPDATE ec_fin_state SET paused_since = NULL, updated_at = ? WHERE person_id = ?').run(nowIso(), personId);
        else if (!active && !st.pausedSince) db.prepare('UPDATE ec_fin_state SET paused_since = ?, updated_at = ? WHERE person_id = ?').run(nowIso(), nowIso(), personId);
        return getState(personId);
    }
    const pauseExpired = (st, nowMs = Date.now()) => !!(st && st.pausedSince && Date.parse(st.pausedSince) + ef.PAUSE_KEEP_DAYS * 86400000 <= nowMs);
    const listStates = () => db.prepare('SELECT * FROM ec_fin_state').all().map(mapState);

    // ---- movimientos ----
    const mapMovement = (r) => (r ? {
        id: r.id, uid: r.uid, kind: r.kind, amountCents: r.amount_cents, category: r.category, need: r.kind === 'expense' ? ef.needOf(r.category, r.need) : '', account: r.account, note: r.note, date: r.occurred_on, hasReceipt: !!r.has_receipt, createdAt: r.created_at, updatedAt: r.updated_at || '', book: r.book_id || 0, pair: r.pair_id || '', card: r.card_id || 0, cardOk: !!r.card_ok,
    } : null);
    // «Por comprar» (2026-12-26): la lista de compras, lo de cada compra y sus documentos (endFinanceBuyDb.js)
    const buy = require('./endFinanceBuyDb')(db);
    // «Mi súper» (2027-01-01): el menú, la lista de la tienda y los precios de la persona (endFinanceSuperDb.js)
    const sup = require('./endFinanceSuperDb')(db);
    // Cada movimiento dice si viene de un registro de deuda / inversión / préstamo: item = { id, name, kind } o null; si fue una compra de «Por comprar», buyDocs = cuántos documentos tiene
    function attachItems(list) {
        const items = list.filter(Boolean);
        for (const m of items) m.item = null;
        const bought = buy.marks(items.map((m) => m.id));
        for (const m of items) if (bought.has(m.id)) m.buyDocs = bought.get(m.id);
        if (!items.length) return list;
        const ids = items.map((m) => m.id);
        const rows = db.prepare(`SELECT e.movement_id, i.id, i.name, i.kind FROM ec_fin_item_events e JOIN ec_fin_items i ON i.id = e.item_id WHERE e.movement_id IN (${ids.map(() => '?').join(',')})`).all(...ids);
        const by = new Map(rows.map((r) => [r.movement_id, { id: r.id, name: r.name, kind: r.kind }]));
        db.prepare(`SELECT open_movement_id AS movement_id, id, name, kind FROM ec_fin_items WHERE open_movement_id IN (${ids.map(() => '?').join(',')})`).all(...ids).forEach((r) => by.set(r.movement_id, { id: r.id, name: r.name, kind: r.kind }));
        for (const m of items) m.item = by.get(m.id) || null;
        for (const [movementId, mark] of proj.movementMarks(ids)) for (const m of items) if (m.id === movementId && !m.item) m.item = mark; // de una tanda o de la proyección
        // de qué tarjeta es (si es de alguna)
        for (const m of items) {
            if (!m.card) continue;
            const c = db.prepare('SELECT name FROM ec_fin_cards WHERE id = ?').get(m.card);
            m.cardName = c ? c.name : '';
        }
        // lo que se pasó entre libros dice cuál es el otro
        for (const m of items) {
            if (!m.pair) continue;
            const other = db.prepare('SELECT m.book_id AS book FROM ec_fin_movements m WHERE m.pair_id = ? AND m.id <> ? AND m.person_id = (SELECT person_id FROM ec_fin_movements WHERE id = ?)').get(m.pair, m.id, m.id);
            m.other = other ? other.book : 0;
        }
        return list;
    }
    const withItem = (m) => { if (m) attachItems([m]); return m; };
    const getMovement = (personId, id) => withItem(mapMovement(db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND id = ? AND space_id IS NULL').get(Number(personId) || 0, Number(id) || 0)));
    const findByUid = (personId, uid) => withItem(mapMovement(db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND uid = ?').get(personId, String(uid))));
    const countMovements = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_fin_movements WHERE person_id = ?').get(personId).n;
    const countReceipts = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_fin_receipts WHERE person_id = ?').get(personId).n;
    // ¿Ya hay uno igual? Mismo tipo, monto, categoría y día (la persona decide si es el mismo)
    const findSuspect = (personId, f) => mapMovement(db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND kind = ? AND amount_cents = ? AND category = ? AND occurred_on = ? AND book_id = ? ORDER BY id DESC LIMIT 1').get(personId, f.kind, f.amountCents, f.category, f.date, f.book || 0));
    // La tarjeta de un movimiento: solo si se pagó con tarjeta de crédito (o es el pago a una) y la tarjeta es suya; si no, ninguna
    const cardOf = (personId, f) => (f.card && (f.account === 'credit' || f.category === 'card_pay') && cards.owns(personId, f.card) ? Number(f.card) : 0);
    // ---- lo anotado ANTES del día en que dijo cuánto tenía (Daniel, 2026-12-28: el sueldo se sumaba dos veces) ----
    // «Con cuánto empiezo» es lo que había ESE día: un sueldo o un pago con fecha anterior ya iba dentro. Anotarlo, cambiarlo o
    // borrarlo no mueve el saldo: la diferencia se la lleva «con lo que empecé».
    const SIGNED = "COALESCE(SUM(CASE kind WHEN 'income' THEN amount_cents ELSE -amount_cents END), 0)";
    const startDays = (personId) => { const r = db.prepare('SELECT start_days FROM ec_fin_state WHERE person_id = ?').get(Number(personId) || 0); try { return JSON.parse((r && r.start_days) || '{}'); } catch { return {}; } };
    const saveStartDays = (personId, days) => db.prepare('UPDATE ec_fin_state SET start_days = ? WHERE person_id = ?').run(JSON.stringify(days), Number(personId) || 0);
    const forgetStartDays = (personId, drop) => { const days = startDays(personId); const keys = Object.keys(days).filter(drop); if (!keys.length) return; keys.forEach((k) => delete days[k]); saveStartDays(personId, days); };
    const beforeSum = (personId, book, account, day) => db.prepare(`SELECT ${SIGNED} AS c FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND category <> ? AND book_id = ? AND account = ? AND occurred_on < ?`).get(personId, ef.START_CATEGORY, book, account, day).c;
    const openingSum = (personId, book, account) => db.prepare(`SELECT ${SIGNED} AS c FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND category = ? AND book_id = ? AND account = ?`).get(personId, ef.START_CATEGORY, book, account).c;
    // Deja «con lo que empecé» de ese libro y cuenta en `cents`, fechado antes de lo primero anotado
    function writeOpening(personId, book, account, cents, day) {
        db.prepare('DELETE FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND category = ? AND book_id = ? AND account = ?').run(personId, ef.START_CATEGORY, book, account);
        if (!cents) return;
        const first = db.prepare('SELECT MIN(occurred_on) AS d FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND category <> ? AND book_id = ?').get(personId, ef.START_CATEGORY, book).d;
        const date = first && first <= day ? ec.addDays(first, -1) : day;
        insertMovement(personId, { uid: `opening-${personId}-${book}-${account}`, kind: cents > 0 ? 'income' : 'expense', amountCents: Math.abs(cents), category: ef.START_CATEGORY, account, note: '', date, book });
    }
    const keepDeclared = db.transaction((personId, write) => {
        const days = Object.entries(startDays(personId)).map(([key, day]) => {
            const [book, account] = key.split(':');
            return { book: Number(book), account, day, before: beforeSum(personId, Number(book), account, day) };
        });
        const out = write();
        for (const d of days) {
            const delta = beforeSum(personId, d.book, d.account, d.day) - d.before;
            if (delta) writeOpening(personId, d.book, d.account, openingSum(personId, d.book, d.account) - delta, d.day);
        }
        return out;
    });
    function createMovement(personId, f) { return keepDeclared(personId, () => insertMovement(personId, f)); }
    function insertMovement(personId, f) {
        const existing = findByUid(personId, f.uid);
        if (existing) return { movement: existing, already: true }; // el mismo id de captura: no se duplica
        if (countMovements(personId) >= ef.MAX_MOVEMENTS) return { error: 'TOO_MANY_MOVEMENTS' };
        const card = cardOf(personId, f);
        const id = db.prepare('INSERT INTO ec_fin_movements (person_id, space_id, uid, kind, amount_cents, category, account, note, occurred_on, created_at, book_id, pair_id, card_id) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(personId, f.uid, f.kind, f.amountCents, f.category, f.account, f.note || '', f.date, nowIso(), f.book || 0, f.pair || '', card).lastInsertRowid;
        return { movement: getMovement(personId, id) };
    }
    function updateMovement(personId, id, f) {
        const cur = getMovement(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const card = cardOf(personId, { account: f.account, category: f.category, card: f.card === undefined ? cur.card : f.card });
        const ok = card && card === cur.card && f.amountCents === cur.amountCents && cur.cardOk ? 1 : 0; // si cambió el monto o la tarjeta, hay que volver a palomearlo
        keepDeclared(personId, () => db.prepare('UPDATE ec_fin_movements SET kind = ?, amount_cents = ?, category = ?, account = ?, note = ?, occurred_on = ?, book_id = ?, card_id = ?, card_ok = ?, updated_at = ? WHERE person_id = ? AND id = ?')
            .run(f.kind, f.amountCents, f.category, f.account, f.note || '', f.date, f.book === undefined ? cur.book : f.book, card, ok, nowIso(), personId, cur.id));
        return { movement: getMovement(personId, cur.id) };
    }
    function dropOne(personId, id) {
        const row = db.prepare('SELECT category, book_id, account FROM ec_fin_movements WHERE id = ? AND person_id = ?').get(id, personId);
        // si borra su «con lo que empecé», ya no hay cifra declarada que cuidar en esa cuenta
        if (row && row.category === ef.START_CATEGORY) forgetStartDays(personId, (k) => k === `${row.book_id}:${row.account}`);
        keepDeclared(personId, () => dropRaw(personId, id));
    }
    function dropRaw(personId, id) {
        db.prepare('DELETE FROM ec_fin_receipts WHERE movement_id = ? AND person_id = ?').run(id, personId);
        db.prepare('DELETE FROM ec_fin_item_events WHERE movement_id = ? AND person_id = ?').run(id, personId);
        db.prepare('UPDATE ec_fin_items SET open_movement_id = 0 WHERE open_movement_id = ? AND person_id = ?').run(id, personId);
        buy.dropMovement(personId, id);
        proj.dropMovement(personId, id);
        db.prepare('DELETE FROM ec_fin_movements WHERE id = ? AND person_id = ?').run(id, personId);
    }
    const deleteMovement = db.transaction((personId, id) => {
        const cur = getMovement(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        // lo que se pasó entre libros se borra completo: sus dos lados
        const ids = cur.pair ? db.prepare('SELECT id FROM ec_fin_movements WHERE person_id = ? AND pair_id = ?').all(personId, cur.pair).map((r) => r.id) : [cur.id];
        ids.forEach((one) => dropOne(personId, one));
        return { ok: true };
    });

    // ---- «Mis libros» ----
    const mapBook = (r) => ({ id: r.id, name: r.name, kind: r.kind, count: r.n || 0, items: r.i || 0 });
    const listBooks = (personId) => db.prepare('SELECT b.*, (SELECT COUNT(*) FROM ec_fin_movements m WHERE m.person_id = b.person_id AND m.book_id = b.id) AS n, (SELECT COUNT(*) FROM ec_fin_items t WHERE t.person_id = b.person_id AND t.book_id = b.id) AS i FROM ec_fin_books b WHERE b.person_id = ? ORDER BY b.id').all(Number(personId) || 0).map(mapBook);
    const hasBook = (personId, id) => id === 0 || !!db.prepare('SELECT 1 FROM ec_fin_books WHERE person_id = ? AND id = ?').get(Number(personId) || 0, Number(id) || 0);
    const sameName = (personId, name, but) => listBooks(personId).some((b) => b.id !== but && b.name.toLocaleLowerCase('es') === name.toLocaleLowerCase('es'));
    function createBook(personId, f) {
        const all = listBooks(personId);
        if (all.length >= ef.MAX_BOOKS) return { error: 'TOO_MANY_BOOKS' };
        if (sameName(personId, f.name, 0)) return { error: 'BOOK_TAKEN' };
        const id = db.prepare('INSERT INTO ec_fin_books (person_id, name, kind, created_at) VALUES (?, ?, ?, ?)').run(personId, f.name, f.kind, nowIso()).lastInsertRowid;
        return { id: Number(id), books: listBooks(personId) };
    }
    function updateBook(personId, id, f) {
        const cur = listBooks(personId).find((b) => b.id === Number(id));
        if (!cur) return { error: 'NOT_FOUND' };
        const name = f.name !== undefined ? f.name : cur.name;
        if (sameName(personId, name, cur.id)) return { error: 'BOOK_TAKEN' };
        db.prepare('UPDATE ec_fin_books SET name = ?, kind = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(name, f.kind || cur.kind, nowIso(), personId, cur.id);
        return { id: cur.id, books: listBooks(personId) };
    }
    // Borrar un libro borra SUS movimientos; lo que se había pasado a otro libro (o desde otro) se queda ahí como un movimiento normal
    const deleteBook = db.transaction((personId, id) => {
        const cur = listBooks(personId).find((b) => b.id === Number(id));
        if (!cur) return { error: 'NOT_FOUND' };
        db.prepare("UPDATE ec_fin_movements SET pair_id = '' WHERE person_id = ? AND pair_id <> '' AND pair_id IN (SELECT pair_id FROM ec_fin_movements WHERE person_id = ? AND book_id = ? AND pair_id <> '')").run(personId, personId, cur.id);
        forgetStartDays(personId, (k) => k.startsWith(`${cur.id}:`));
        db.prepare('SELECT id FROM ec_fin_movements WHERE person_id = ? AND book_id = ?').all(personId, cur.id).forEach((r) => dropRaw(personId, r.id));
        db.prepare('DELETE FROM ec_fin_item_events WHERE person_id = ? AND item_id IN (SELECT id FROM ec_fin_items WHERE person_id = ? AND book_id = ?)').run(personId, personId, cur.id);
        db.prepare('DELETE FROM ec_fin_items WHERE person_id = ? AND book_id = ?').run(personId, cur.id);
        db.prepare('DELETE FROM ec_fin_stock WHERE person_id = ? AND book_id = ?').run(personId, cur.id);
        db.prepare('DELETE FROM ec_fin_books WHERE person_id = ? AND id = ?').run(personId, cur.id);
        return { books: listBooks(personId) };
    });
    // «Pasar entre libros»: el mismo dinero sale de uno y entra en el otro
    const createTransfer = db.transaction((personId, f) => {
        if (!hasBook(personId, f.from) || !hasBook(personId, f.to)) return { error: 'BOOK' };
        const same = findByUid(personId, f.uid);
        if (same) return same.pair === f.uid ? { already: true } : { error: 'UID_TAKEN' };
        if (countMovements(personId) + 2 > ef.MAX_MOVEMENTS) return { error: 'TOO_MANY_MOVEMENTS' };
        const base = { amountCents: f.amountCents, account: f.account, note: f.note, date: f.date, pair: f.uid };
        createMovement(personId, { ...base, uid: f.uid, kind: 'expense', category: ef.MOVE_CATEGORIES.expense, book: f.from });
        createMovement(personId, { ...base, uid: `${f.uid.slice(0, 60)}_in`, kind: 'income', category: ef.MOVE_CATEGORIES.income, book: f.to });
        return { ok: true };
    });
    // «necesario o gusto» de un gasto suyo (no de los abonos ni inversiones)
    function setNeed(personId, id, need) {
        const cur = getMovement(personId, id);
        if (!cur || cur.kind !== 'expense' || !ef.needOf(cur.category, need)) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_fin_movements SET need = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(need, nowIso(), personId, cur.id);
        return { movement: getMovement(personId, cur.id) };
    }
    // El historial de gastos para «Mi historial» y el análisis de cada compra: los de la lista manual desde una fecha, con el nombre de lo comprado (o la nota), el lugar y cuántos documentos tienen
    function spendHistory(personId, since) {
        const cats = ef.EXPENSE_CATEGORIES;
        return db.prepare(`SELECT m.id, m.amount_cents AS cents, m.category, m.account, m.note, m.occurred_on AS date, m.need, b.movement_id AS bought, b.item, b.merchant,
                (SELECT COUNT(*) FROM ec_fin_buy_files f WHERE f.movement_id = m.id) AS docs
            FROM ec_fin_movements m LEFT JOIN ec_fin_buys b ON b.movement_id = m.id AND b.person_id = m.person_id
            WHERE m.person_id = ? AND m.space_id IS NULL AND m.kind = 'expense' AND m.category IN (${cats.map(() => '?').join(',')}) AND m.occurred_on >= ?
            ORDER BY m.occurred_on DESC, m.id DESC LIMIT 1500`).all(Number(personId) || 0, ...cats, String(since || ''))
            .map((r) => ({ id: r.id, amountCents: r.cents, category: r.category, account: r.account, date: r.date, need: ef.needOf(r.category, r.need), name: r.item || r.note || '', merchant: r.merchant || '', docs: r.docs, bought: !!r.bought }));
    }
    function getSplit(personId) {
        const r = db.prepare('SELECT split FROM ec_fin_state WHERE person_id = ?').get(Number(personId) || 0);
        let saved = null; try { saved = r && r.split ? JSON.parse(r.split) : null; } catch { saved = null; }
        return { ...ef.SPLIT_DEFAULT, ...(saved && typeof saved === 'object' ? saved : {}), custom: !!saved };
    }
    function setSplit(personId, split) {
        // «La mía»: al escoger un reparto ya hecho (50-30-10-10 o 50-30-20) se guarda el propio para poder volver a él
        const parts = (s) => ({ need: s.need, want: s.want, save: s.save, invest: s.invest });
        const preset = (s) => ef.SPLIT_PRESETS.some((p) => Object.keys(p).every((k) => p[k] === s[k]));
        const cur = getSplit(personId);
        const mine = !preset(split) ? parts(split) : cur.custom && !preset(cur) ? parts(cur) : cur.mine || null;
        const names = split.names !== undefined ? split.names : cur.names;
        const next = { ...split };
        delete next.names;
        if (names && Object.values(names).some(Boolean)) next.names = names;
        db.prepare('UPDATE ec_fin_state SET split = ?, updated_at = ? WHERE person_id = ?').run(JSON.stringify(mine ? { ...next, mine } : next), nowIso(), Number(personId) || 0);
        return getSplit(personId);
    }
    // La lista de un mes (o de TODO el historial con month = 'all'), del más nuevo al más viejo, de a poco; con `kind` opcional ('income' | 'expense'). `totals` = ingresos y egresos de ese mismo alcance sin importar el filtro de tipo: son el encabezado del historial.
    function listMovements(personId, month, { limit = 100, offset = 0, kind = '', range = null, book = 'all' } = {}) {
        const lim = Math.min(ef.PAGE_SIZE_MAX, Math.max(1, Number(limit) || 100)); const off = Math.max(0, Math.min(1000000, Number(offset) || 0));
        const whole = !range && month === 'all';
        const scope = `person_id = ? AND space_id IS NULL${range ? ' AND occurred_on >= ? AND occurred_on <= ?' : whole ? '' : ' AND substr(occurred_on, 1, 7) = ?'}`;
        const scopeArgs = range ? [personId, range.from, range.to] : whole ? [personId] : [personId, month];
        const byKind = kind === 'income' || kind === 'expense';
        // en «Todo junto» el historial sí enseña lo pasado entre libros, pero no al filtrar por ingresos o gastos ni en los totales
        const only = bookScope(book);
        const listSql = book === 'all' && !byKind ? '' : only.sql;
        const kindSql = `${listSql}${byKind ? ` AND kind = ?${NO_CARD}` : ''}`;
        const kindArgs = [...(listSql ? only.args : []), ...(byKind ? [kind] : [])];
        const total = db.prepare(`SELECT COUNT(*) AS n FROM ec_fin_movements WHERE ${scope}${kindSql}`).get(...scopeArgs, ...kindArgs).n;
        const rows = attachItems(db.prepare(`SELECT * FROM ec_fin_movements WHERE ${scope}${kindSql} ORDER BY occurred_on DESC, id DESC LIMIT ? OFFSET ?`).all(...scopeArgs, ...kindArgs, lim, off).map(mapMovement));
        const totals = { incomeCents: 0, expenseCents: 0 };
        db.prepare(`SELECT kind, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE ${scope}${only.sql}${NO_CARD} GROUP BY kind`).all(...scopeArgs, ...only.args).forEach((r) => { if (r.kind === 'income') totals.incomeCents += r.cents; else totals.expenseCents += r.cents; });
        return { movements: rows, total, limit: lim, offset: off, totals };
    }
    const allMovements = (personId) => db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL ORDER BY occurred_on DESC, id DESC').all(personId).map(mapMovement);

    // Un periodo (quincena, mes o año) para Análisis y Mis movimientos: cuánto entró y salió CADA DÍA y en qué (solo lo personal; los movimientos se piden aparte, al abrir un día)
    function periodTotals(personId, { from, to }, book = 'all') {
        const only = bookScope(book);
        const rows = db.prepare(`SELECT occurred_on AS date, kind, category, SUM(amount_cents) AS cents, COUNT(*) AS n FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND occurred_on >= ? AND occurred_on <= ?${only.sql}${NO_CARD} GROUP BY occurred_on, kind, category ORDER BY occurred_on DESC`)
            .all(Number(personId) || 0, from, to, ...only.args);
        const days = new Map(); const totals = { incomeCents: 0, expenseCents: 0 }; const spent = {}; const earned = {};
        for (const r of rows) {
            if (!days.has(r.date)) days.set(r.date, { date: r.date, incomeCents: 0, expenseCents: 0, incomeCount: 0, expenseCount: 0 });
            const day = days.get(r.date);
            if (r.kind === 'income') { day.incomeCents += r.cents; day.incomeCount += r.n; totals.incomeCents += r.cents; earned[r.category] = (earned[r.category] || 0) + r.cents; }
            else { day.expenseCents += r.cents; day.expenseCount += r.n; totals.expenseCents += r.cents; spent[r.category] = (spent[r.category] || 0) + r.cents; }
        }
        // un día en que solo se movió dinero (entre libros, o el pago de una tarjeta) también se ve en el historial
        const fixed = ef.FIXED_CATEGORIES.map((c) => `'${c}'`).join(', ');   // saldo inicial y préstamos: pueden ser de entrada o de salida
        const movedSql = book === 'all' ? ` AND ((pair_id <> '' AND kind = 'expense') OR category IN (${fixed}))` : ` AND ((category = 'card_pay' AND kind = 'expense') OR category IN (${fixed})) AND book_id = ?`;
        db.prepare(`SELECT occurred_on AS date, ABS(SUM(CASE WHEN category = '${ef.START_CATEGORY}' AND kind = 'expense' THEN -amount_cents ELSE amount_cents END)) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND occurred_on >= ? AND occurred_on <= ?${movedSql} GROUP BY occurred_on`).all(Number(personId) || 0, from, to, ...(book === 'all' ? [] : [Number(book) || 0])).forEach((r) => {
            if (!days.has(r.date)) days.set(r.date, { date: r.date, incomeCents: 0, expenseCents: 0, incomeCount: 0, expenseCount: 0 });
            days.get(r.date).movedCents = r.cents;
        });
        return { from, to, days: Array.from(days.values()).sort((a, b) => (a.date < b.date ? 1 : -1)), totals, spent, earned, movementCount: countMovements(Number(personId) || 0) };
    }

    // ---- punto de equilibrio (parte 3): lo de los últimos 3 meses completos (si no hay, lo del que corre) y lo que va del mes ----
    function breakEven(personId, today, book = 'all') {
        const month = today.slice(0, 7);
        const rows = db.prepare(`SELECT substr(occurred_on, 1, 7) AS month, book_id AS book, kind, category, need, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND occurred_on >= ? AND occurred_on < ?${NO_CARD} GROUP BY month, book_id, kind, category, need`)
            .all(Number(personId) || 0, `${ef.monthShift(month, -3)}-01`, `${ef.monthShift(month, 1)}-01`);
        const scope = (ofBook, keys, add) => {
            const blank = () => Object.fromEntries(keys.map((k) => [k, 0]));
            const months = new Map();
            for (const r of rows) {
                if (!ofBook(r.book)) continue;
                if (!months.has(r.month)) months.set(r.month, blank());
                add(months.get(r.month), r);
            }
            const current = months.get(month) || blank();
            const past = Array.from(months).filter(([m, v]) => m < month && keys.some((k) => v[k])).map(([, v]) => v);
            const used = past.length ? past : [current];
            const base = Object.fromEntries(keys.map((k) => [k, Math.round(used.reduce((n, v) => n + v[k], 0) / used.length)]));
            return { months: past.length, base, current };
        };
        const notIncome = ['loan_back', 'invest_out'];
        const personal = book === 'all' || book === 0 ? scope((b) => b === 0, ['incomeCents', 'needCents', 'debtCents'], (x, r) => {
            if (r.kind === 'income') { if (!notIncome.includes(r.category)) x.incomeCents += r.cents; } else if (r.category === 'debt_pay') x.debtCents += r.cents; else if (ef.needOf(r.category, r.need) === 'need') x.needCents += r.cents;
        }) : null;
        const hasBiz = book === 'all' ? listBooks(personId).length > 0 : book > 0;
        const biz = hasBiz ? scope((b) => (book === 'all' ? b > 0 : b === book), ['salesCents', 'costCents', 'fixedCents'], (x, r) => {
            if (r.kind === 'income') { if (!notIncome.includes(r.category) && r.category !== 'move_in') x.salesCents += r.cents; } else if (ef.BIZ_CLASS[r.category] === 'cost') x.costCents += r.cents; else if (ef.BIZ_CLASS[r.category]) x.fixedCents += r.cents;
        }) : null;
        return { month, book, personal, biz };
    }

    // ---- tickets (foto) ----
    function saveReceipt(personId, movementId, { mime, data }) {
        const cur = getMovement(personId, movementId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!cur.hasReceipt && countReceipts(personId) >= ef.MAX_RECEIPTS) return { error: 'TOO_MANY_RECEIPTS' };
        db.transaction(() => {
            db.prepare('INSERT INTO ec_fin_receipts (movement_id, person_id, photo, mime, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(movement_id) DO UPDATE SET photo = excluded.photo, mime = excluded.mime, created_at = excluded.created_at').run(cur.id, personId, data, mime, nowIso());
            db.prepare('UPDATE ec_fin_movements SET has_receipt = 1, updated_at = ? WHERE id = ? AND person_id = ?').run(nowIso(), cur.id, personId);
        })();
        return { movement: getMovement(personId, cur.id) };
    }
    function removeReceipt(personId, movementId) {
        const cur = getMovement(personId, movementId);
        if (!cur) return { error: 'NOT_FOUND' };
        db.transaction(() => {
            db.prepare('DELETE FROM ec_fin_receipts WHERE movement_id = ? AND person_id = ?').run(cur.id, personId);
            db.prepare('UPDATE ec_fin_movements SET has_receipt = 0, updated_at = ? WHERE id = ? AND person_id = ?').run(nowIso(), cur.id, personId);
        })();
        return { movement: getMovement(personId, cur.id) };
    }
    const getReceipt = (personId, movementId) => { const r = db.prepare('SELECT photo AS data, mime FROM ec_fin_receipts WHERE person_id = ? AND movement_id = ?').get(Number(personId) || 0, Number(movementId) || 0); return r && r.data ? r : null; };

    // ---- resumen del mes ----
    function summary(personId, month, book = 'all') {
        const only = bookScope(book);
        const rows = db.prepare(`SELECT kind, category, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND substr(occurred_on, 1, 7) = ?${only.sql}${NO_CARD} GROUP BY kind, category`).all(personId, month, ...only.args);
        let income = 0; let expense = 0; const spent = {}; const earned = {};
        for (const r of rows) {
            if (r.kind === 'income') { income += r.cents; earned[r.category] = r.cents; } else { expense += r.cents; spent[r.category] = r.cents; }
        }
        const personal = book === 'all' || book === 0;   // los topes son del dinero personal
        const budgets = personal ? listBudgets(personId) : [];
        const budgetMap = Object.fromEntries(budgets.map((b) => [b.category, b.amountCents]));
        const cats = book === 'all' ? ef.EXPENSE_CATEGORIES.concat(ef.BIZ_EXPENSE, ef.LINKED_EXPENSE) : book === 0 ? ef.EXPENSE_CATEGORIES.concat(ef.LINKED_EXPENSE, ef.MOVE_CATEGORIES.expense) : ef.BIZ_EXPENSE;
        const categories = cats.map((c) => ({ category: c, spentCents: spent[c] || 0, budgetCents: budgetMap[c] || 0 }));
        const budgetTotal = budgets.reduce((n, b) => n + b.amountCents, 0);
        const budgetSpent = budgets.reduce((n, b) => n + (spent[b.category] || 0), 0);
        // saldo por cuenta (todo lo capturado): lo que la persona registró, no lo que diga un banco
        // (en «Todo junto» lo pasado entre libros se anula solo: sale y entra por la misma cuenta)
        const accRows = db.prepare(`SELECT account, kind, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL${book === 'all' ? '' : only.sql} GROUP BY account, kind`).all(personId, ...(book === 'all' ? [] : only.args));
        const accounts = Object.fromEntries(ef.ACCOUNTS.map((a) => [a, 0]));
        for (const r of accRows) accounts[r.account] = (accounts[r.account] || 0) + (r.kind === 'income' ? r.cents : -r.cents);
        const months = db.prepare(`SELECT COUNT(DISTINCT substr(occurred_on, 1, 7)) AS n FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND kind = 'income' AND book_id = 0${NO_CARD}`).get(personId).n;
        // lo que entró a SU libro Personal (con lo que sacó de sus negocios): con esto se calcula «Mi reparto»
        const mine = db.prepare(`SELECT SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND substr(occurred_on, 1, 7) = ? AND kind = 'income' AND book_id = 0${NO_CARD}`).get(personId, month).cents || 0;
        return { month, book, myIncomeCents: mine, split: getSplit(personId), incomeCents: income, expenseCents: expense, balanceCents: income - expense, categories, earned, budgetTotalCents: budgetTotal, budgetLeftCents: budgetTotal - budgetSpent, accounts, monthsWithIncome: months, movementCount: countMovements(personId), position: itemsTotals(listItems(personId)),
            // para la hoja de Inicio de Umbral: cuántos movimientos van este mes y cuántas metas faltan por completar (solo conteos)
            monthCount: db.prepare("SELECT COUNT(*) AS n FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND substr(occurred_on, 1, 7) = ?").get(personId, month).n,
            openGoals: listGoals(personId).filter((g) => g.savedCents < g.targetCents).length };
    }

    // ---- últimos meses (gráfico de Finanzas): ingresos y egresos de cada mes, con la MISMA cuenta que el resumen (solo lo personal, sin Espacios; todo movimiento cuenta, también los ligados a deudas e inversiones) ----
    // Una sola lectura con el índice (persona, fecha) sobre el rango completo; los meses sin movimientos salen en ceros y con hasData = false (el gráfico los deja vacíos).
    function trend(personId, to, count, book = 'all') {
        const months = ef.trendMonths(to, count);
        // en un libro de negocio la gráfica es de ventas y gastos: lo pasado entre libros no cuenta (en el Personal sí: es lo que se lleva a su casa)
        const only = book > 0 ? { sql: " AND book_id = ? AND pair_id = '' AND category NOT IN ('debt_pay', 'invest', 'loan_back', 'invest_out')", args: [book] } : bookScope(book);
        const rows = db.prepare(`SELECT substr(occurred_on, 1, 7) AS month, kind, SUM(amount_cents) AS cents, COUNT(*) AS n FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND occurred_on >= ? AND occurred_on < ?${only.sql}${NO_CARD} GROUP BY month, kind`)
            .all(personId, `${months[0]}-01`, `${ef.monthShift(to, 1)}-01`, ...only.args);
        const by = Object.fromEntries(months.map((m) => [m, { month: m, incomeCents: 0, expenseCents: 0, balanceCents: 0, hasData: false }]));
        for (const r of rows) {
            const x = by[r.month]; if (!x) continue;
            if (r.kind === 'income') x.incomeCents += r.cents; else x.expenseCents += r.cents;
            x.hasData = true;
        }
        for (const x of Object.values(by)) x.balanceCents = x.incomeCents - x.expenseCents;
        return { to, count, months: months.map((m) => by[m]) };
    }

    // ---- estados financieros, cuentas T e indicadores (parte 2 de «Finanzas completas») ----
    // Una sola lectura con todo lo que la pantalla necesita: el saldo de cada cuenta al empezar y al terminar el periodo, lo que entró y salió por cuenta y categoría, y cómo cambiaron deudas, préstamos e inversiones.
    // La mercancía a una fecha: lo último que escribió hasta ese día (en «Todo junto», la de todos sus negocios)
    function stockAt(personId, book, upTo) {
        const one = book !== 'all';
        const rows = db.prepare(`SELECT on_date, cents FROM ec_fin_stock s WHERE person_id = ?${one ? ' AND book_id = ?' : ''} AND on_date = (SELECT MAX(on_date) FROM ec_fin_stock x WHERE x.person_id = s.person_id AND x.book_id = s.book_id AND x.on_date <= ?)`)
            .all(...[Number(personId) || 0, ...(one ? [Number(book) || 0] : []), upTo]);
        return { cents: rows.reduce((n, r) => n + r.cents, 0), on: one && rows.length ? rows[0].on_date : '' };
    }
    function setStock(personId, book, cents, today) {
        if (!(book > 0) || !hasBook(personId, book)) return { error: 'BOOK' };
        db.prepare('INSERT INTO ec_fin_stock (person_id, book_id, on_date, cents, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(person_id, book_id, on_date) DO UPDATE SET cents = excluded.cents, updated_at = excluded.updated_at')
            .run(Number(personId) || 0, book, today, cents, nowIso());
        return { stockCents: cents, stockOn: today };
    }
    function statements(personId, { from, to }, book = 'all', today = '') {
        const scope = book === 'all' ? { sql: '', args: [] } : { sql: ' AND book_id = ?', args: [Number(book) || 0] };
        const paired = book === 'all' ? " AND category NOT IN ('move_in', 'move_out')" : '';   // en «Todo junto» lo pasado entre libros sale y entra: no se cuenta (el pago de una tarjeta sí: mueve el efectivo y la deuda)
        const money = (where, ...dates) => {
            const out = Object.fromEntries(ef.ACCOUNTS.map((a) => [a, 0]));
            db.prepare(`SELECT account, kind, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND (${where})${scope.sql} GROUP BY account, kind`)
                .all(personId, ...dates, ...scope.args).forEach((r) => { out[r.account] = (out[r.account] || 0) + (r.kind === 'income' ? r.cents : -r.cents); });
            return out;
        };
        const flows = new Map();
        db.prepare(`SELECT account, kind, category, need, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND occurred_on >= ? AND occurred_on <= ? AND category <> '${ef.START_CATEGORY}'${scope.sql}${paired} GROUP BY account, kind, category, need`)
            .all(personId, from, to, ...scope.args).forEach((r) => {
                const need = r.kind === 'expense' ? ef.needOf(r.category, r.need) : '';
                const key = `${r.account}|${r.kind}|${r.category}|${need}`;
                const x = flows.get(key) || { account: r.account, kind: r.kind, category: r.category, need, cents: 0 };
                x.cents += r.cents; flows.set(key, x);
            });
        const asOf = today && today < to ? today : to;
        const live = !today || asOf >= today;   // el periodo llega hasta hoy: las inversiones se toman a su valor de hoy
        const events = eventRowsOf(personId);
        const items = Object.fromEntries(ef.ITEM_KINDS.map((k) => [k, { open: 0, close: 0, up: 0, down: 0, count: 0 }]));
        for (const r of db.prepare(`SELECT * FROM ec_fin_items WHERE person_id = ?${scope.sql}`).all(personId, ...scope.args)) {
            const evs = events.filter((e) => e.item_id === r.id);
            const t = items[r.kind];
            const upRole = r.kind === 'invest' ? 'add' : '';
            const downRole = r.kind === 'invest' ? 'withdraw' : r.kind === 'loan_out' ? 'collect' : 'pay';
            const sum = (role, ok) => evs.filter((e) => e.role === role && ok(e.date)).reduce((n, e) => n + e.cents, 0);
            const at = (ok) => (ok(r.start_on) ? Math.max(0, r.amount_cents + (upRole ? sum(upRole, ok) : 0) - sum(downRole, ok)) : 0);
            const inside = (d) => d >= from && d <= asOf;
            const open = at((d) => d < from);
            let close = at((d) => d <= asOf);
            if (r.kind === 'invest' && live && r.start_on <= asOf) close = computeItem(r, evs).valueCents;
            t.open += open; t.close += close;
            t.up += (inside(r.start_on) ? r.amount_cents : 0) + (upRole ? sum(upRole, inside) : 0);
            t.down += sum(downRole, inside);
            if (open || close || inside(r.start_on)) t.count += 1;
        }
        // cuánto gasta en un mes (libro Personal): promedio de los últimos 3 meses con gastos, sin contar el que corre; si no hay, el que corre
        const nowMonth = (today || to).slice(0, 7);
        const spendRows = db.prepare(`SELECT substr(occurred_on, 1, 7) AS month, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND kind = 'expense' AND book_id = 0 AND pair_id = '' AND category <> 'invest'${NO_CARD} AND occurred_on >= ? AND occurred_on < ? GROUP BY month`)
            .all(personId, `${ef.monthShift(nowMonth, -3)}-01`, `${ef.monthShift(nowMonth, 1)}-01`);
        const past = spendRows.filter((r) => r.month < nowMonth);
        const used = past.length ? past : spendRows;
        const goalsSavedCents = listGoals(personId).reduce((n, g) => n + g.savedCents, 0);
        const stock = stockAt(personId, book, asOf);
        return {
            stockCents: stock.cents, stockOn: stock.on,
            from, to, asOf, live, book,
            open: money(`occurred_on < ? OR (category = '${ef.START_CATEGORY}' AND occurred_on <= ?)`, from, to), close: money('occurred_on <= ?', to), flows: Array.from(flows.values()), items,
            goalsSavedCents, avgSpendCents: used.length ? Math.round(used.reduce((n, r) => n + r.cents, 0) / used.length) : 0,
            movementCount: countMovements(personId),
        };
    }

    // ---- deudas, inversiones y préstamos (Daniel, 2026-12-15) ----
    const eventRowsOf = (personId, itemId) => db.prepare(`SELECT e.id, e.item_id, e.role, e.movement_id, m.amount_cents AS cents, m.occurred_on AS date, m.account, m.note
        FROM ec_fin_item_events e JOIN ec_fin_movements m ON m.id = e.movement_id WHERE e.person_id = ?${itemId ? ' AND e.item_id = ?' : ''} ORDER BY e.id`).all(...(itemId ? [personId, itemId] : [personId]));
    // Lo calculado de un registro: SIEMPRE sale de sus movimientos ligados, así borrar o corregir un abono no deja las cuentas descuadradas.
    // Inversión: valor = (valor que la persona escribió, o lo invertido al inicio) + aportes − retiros hechos DESPUÉS de esa captura (value_mark = último evento que ya cuenta dentro de ese valor).
    function computeItem(r, evs) {
        const sum = (roles, afterId = 0) => evs.filter((e) => roles.includes(e.role) && e.id > afterId).reduce((n, e) => n + e.cents, 0);
        const base = { id: r.id, kind: r.kind, name: r.name, who: r.who, amountCents: r.amount_cents, start: r.start_on, due: r.due_on || '', note: r.note, createdAt: r.created_at, updatedAt: r.updated_at || '', count: evs.length, book: r.book_id || 0, trade: !!r.trade };
        if (r.kind === 'invest') {
            const known = r.value_cents !== null && r.value_cents !== undefined;
            const mark = known ? r.value_mark : 0;
            const investedCents = r.amount_cents + sum(['add']);
            const withdrawnCents = sum(['withdraw']);
            const valueCents = Math.max(0, (known ? r.value_cents : r.amount_cents) + sum(['add'], mark) - sum(['withdraw'], mark));
            return { ...base, investedCents, withdrawnCents, valueCents, valueSet: known, gainCents: valueCents + withdrawnCents - investedCents, closed: valueCents === 0 && withdrawnCents > 0 };
        }
        const settledCents = sum([r.kind === 'loan_out' ? 'collect' : 'pay']);
        const remainingCents = Math.max(0, r.amount_cents - settledCents);
        return { ...base, settledCents, remainingCents, closed: remainingCents === 0 };
    }
    // Por qué cuenta entró o salió el dinero al registrarlo: 'cash' | 'debit' | 'none'
    const openRow = (personId, r) => (r.open_movement_id ? db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND id = ?').get(personId, r.open_movement_id) : null);
    const moveOf = (personId, r) => { const m = openRow(personId, r); return m ? m.account : 'none'; };
    // Deja el movimiento de apertura como diga el registro (monto, fecha, libro y nombre); `move` = 'cash' | 'debit' | 'none' | undefined (como estaba)
    function syncOpen(personId, id, move) {
        const r = itemRow(personId, id);
        const spec = ef.ITEM_OPEN[r.kind];
        const cur = openRow(personId, r);
        const want = !spec ? 'none' : move !== undefined ? move : cur ? cur.account : 'none';
        if (want === 'none') { if (cur) dropOne(personId, cur.id); return {}; }
        if (cur) {
            keepDeclared(personId, () => db.prepare('UPDATE ec_fin_movements SET amount_cents = ?, account = ?, note = ?, occurred_on = ?, book_id = ?, updated_at = ? WHERE person_id = ? AND id = ?')
                .run(r.amount_cents, want, r.name, r.start_on, r.book_id || 0, nowIso(), personId, cur.id));
            return {};
        }
        const made = createMovement(personId, { uid: `item-${r.id}-open`, kind: spec.kind, amountCents: r.amount_cents, category: spec.category, account: want, note: r.name, date: r.start_on, book: r.book_id || 0 });
        if (made.error) return { error: made.error };
        db.prepare('UPDATE ec_fin_items SET open_movement_id = ? WHERE id = ? AND person_id = ?').run(made.movement.id, r.id, personId);
        return {};
    }
    function listItems(personId) {
        const id = Number(personId) || 0;
        const byItem = new Map();
        for (const e of eventRowsOf(id)) { if (!byItem.has(e.item_id)) byItem.set(e.item_id, []); byItem.get(e.item_id).push(e); }
        return db.prepare('SELECT * FROM ec_fin_items WHERE person_id = ? ORDER BY id').all(id).map((r) => ({ ...computeItem(r, byItem.get(r.id) || []), move: moveOf(id, r) }))
            .sort((a, b) => (a.closed - b.closed) || String(a.due || '9999').localeCompare(String(b.due || '9999')) || b.id - a.id);
    }
    // Lo que se suma en el Resumen: solo lo que sigue abierto
    function itemsTotals(items) {
        const t = { owedCents: 0, owedToMeCents: 0, investedValueCents: 0, counts: { debt: 0, invest: 0, loan_in: 0, loan_out: 0 } };
        for (const it of items) {
            if (it.closed) continue;
            t.counts[it.kind] += 1;
            if (it.kind === 'debt' || it.kind === 'loan_in') t.owedCents += it.remainingCents;
            else if (it.kind === 'loan_out') t.owedToMeCents += it.remainingCents;
            else t.investedValueCents += it.valueCents;
        }
        t.netCents = t.owedToMeCents + t.investedValueCents - t.owedCents;
        return t;
    }
    const itemRow = (personId, id) => db.prepare('SELECT * FROM ec_fin_items WHERE person_id = ? AND id = ?').get(Number(personId) || 0, Number(id) || 0);
    function getItem(personId, id) {
        const r = itemRow(personId, id);
        if (!r) return null;
        const evs = eventRowsOf(personId, r.id);
        return { item: { ...computeItem(r, evs), move: moveOf(Number(personId) || 0, r) }, events: evs.slice().reverse().map((e) => ({ id: e.id, role: e.role, movementId: e.movement_id, amountCents: e.cents, date: e.date, account: e.account, note: e.note })) };
    }
    const tradeOf = (kind, book, trade) => ((kind === 'debt' || kind === 'loan_out') && book > 0 && trade ? 1 : 0);
    const createItem = db.transaction((personId, f) => {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_fin_items WHERE person_id = ?').get(personId).n >= ef.MAX_ITEMS) return { error: 'TOO_MANY_ITEMS' };
        if (ef.ITEM_OPEN[f.kind] && (f.move === 'cash' || f.move === 'debit') && countMovements(personId) >= ef.MAX_MOVEMENTS) return { error: 'TOO_MANY_MOVEMENTS' };
        const value = f.kind === 'invest' && f.valueCents !== undefined ? f.valueCents : null;
        const trade = tradeOf(f.kind, f.book || 0, f.trade);
        const id = db.prepare('INSERT INTO ec_fin_items (person_id, kind, name, who, amount_cents, value_cents, value_mark, start_on, due_on, note, created_at, book_id, trade) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)')
            .run(personId, f.kind, f.name, f.who || '', f.amountCents, value, f.start, f.kind === 'invest' ? null : (f.due || null), f.note || '', nowIso(), f.book || 0, trade).lastInsertRowid;
        syncOpen(personId, id, trade ? 'none' : f.move);
        return getItem(personId, id);
    });
    const updateItem = db.transaction((personId, id, f) => {
        const r = itemRow(personId, id);
        if (!r) return { error: 'NOT_FOUND' };
        if (ef.ITEM_OPEN[r.kind] && (f.move === 'cash' || f.move === 'debit') && !openRow(personId, r) && countMovements(personId) >= ef.MAX_MOVEMENTS) return { error: 'TOO_MANY_MOVEMENTS' };
        let value = r.value_cents; let mark = r.value_mark;
        if (r.kind === 'invest' && f.valueCents !== undefined) {
            value = f.valueCents;
            mark = f.valueCents === null ? 0 : (db.prepare('SELECT MAX(id) AS m FROM ec_fin_item_events WHERE item_id = ?').get(r.id).m || 0);
        }
        const due = r.kind === 'invest' ? null : (f.due !== undefined ? f.due : r.due_on);
        db.prepare('UPDATE ec_fin_items SET name = ?, who = ?, amount_cents = ?, value_cents = ?, value_mark = ?, start_on = ?, due_on = ?, note = ?, updated_at = ? WHERE id = ? AND person_id = ?')
            .run(f.name !== undefined ? f.name : r.name, f.who !== undefined ? f.who : r.who, f.amountCents !== undefined ? f.amountCents : r.amount_cents, value, mark, f.start !== undefined ? f.start : r.start_on, due, f.note !== undefined ? f.note : r.note, nowIso(), r.id, personId);
        const trade = tradeOf(r.kind, f.book !== undefined ? f.book : (r.book_id || 0), f.trade !== undefined ? f.trade : !!r.trade);
        if (trade !== (r.trade || 0)) {
            db.prepare('UPDATE ec_fin_items SET trade = ? WHERE id = ? AND person_id = ?').run(trade, r.id, personId);
            // lo ya cobrado o pagado cambia con él: venta/costo, o solo cobro/abono
            for (const role of ['collect', 'pay']) {
                const spec = specOf(role, trade);
                db.prepare('UPDATE ec_fin_movements SET category = ?, updated_at = ? WHERE person_id = ? AND id IN (SELECT movement_id FROM ec_fin_item_events WHERE item_id = ? AND person_id = ? AND role = ?)').run(spec.category, nowIso(), personId, r.id, personId, role);
            }
        }
        // si el registro cambia de libro, sus abonos y cobros se van con él
        if (f.book !== undefined && f.book !== (r.book_id || 0)) {
            db.prepare('UPDATE ec_fin_items SET book_id = ? WHERE id = ? AND person_id = ?').run(f.book, r.id, personId);
            keepDeclared(personId, () => db.prepare('UPDATE ec_fin_movements SET book_id = ? WHERE person_id = ? AND id IN (SELECT movement_id FROM ec_fin_item_events WHERE item_id = ? AND person_id = ?)').run(f.book, personId, r.id, personId));
        }
        syncOpen(personId, r.id, f.move);
        return getItem(personId, r.id);
    });
    // Borrar un registro NO borra sus abonos y cobros: son dinero que ya se anotó y se quedan en el historial (solo pierden la liga).
    // Si no tiene ninguno (se registró mal o por probar), también se quita el dinero que movió al crearlo.
    const deleteItem = db.transaction((personId, id) => {
        const r = itemRow(personId, id);
        if (!r) return { error: 'NOT_FOUND' };
        const open = openRow(personId, r);
        if (open && !db.prepare('SELECT 1 FROM ec_fin_item_events WHERE item_id = ? AND person_id = ? LIMIT 1').get(r.id, personId)) dropOne(personId, open.id);
        db.prepare('DELETE FROM ec_fin_item_events WHERE item_id = ? AND person_id = ?').run(r.id, personId);
        db.prepare('DELETE FROM ec_fin_items WHERE id = ? AND person_id = ?').run(r.id, personId);
        return { ok: true };
    });
    // En una venta o compra fiada, el cobro es una venta y el pago es mercancía (costo)
    function specOf(role, trade) {
        if (trade && role === 'collect') return { kind: 'income', category: 'sales' };
        if (trade && role === 'pay') return { kind: 'expense', category: 'merch' };
        return ef.ROLE_MOVEMENT[role];
    }
    // Un abono / cobro / aporte / retiro: crea su movimiento (egreso o ingreso con su categoría) y lo liga. Con el mismo uid no se duplica (sin internet no se manda, pero se cuida igual).
    const addItemEvent = db.transaction((personId, itemId, f) => {
        const r = itemRow(personId, itemId);
        if (!r) return { error: 'NOT_FOUND' };
        const spec = specOf(f.role, r.trade);
        if (!spec || !(ef.ITEM_ROLES[r.kind] || []).includes(f.role)) return { error: 'ROLE' };
        const same = findByUid(personId, f.uid);
        if (same) {
            const ev = db.prepare('SELECT item_id FROM ec_fin_item_events WHERE movement_id = ?').get(same.id);
            return ev && ev.item_id === r.id ? { ...getItem(personId, r.id), movement: same, already: true } : { error: 'UID_TAKEN' };
        }
        const cur = computeItem(r, eventRowsOf(personId, r.id));
        if ((f.role === 'pay' || f.role === 'collect') && f.amountCents > cur.remainingCents) return { error: 'OVER_REMAINING' };
        if (f.role === 'withdraw' && f.amountCents > cur.valueCents) return { error: 'OVER_VALUE' };
        const made = createMovement(personId, { uid: f.uid, kind: spec.kind, amountCents: f.amountCents, category: spec.category, account: f.account, note: f.note || r.name, date: f.date, book: r.book_id || 0 });
        if (made.error) return { error: made.error };
        db.prepare('INSERT INTO ec_fin_item_events (item_id, person_id, movement_id, role, created_at) VALUES (?, ?, ?, ?, ?)').run(r.id, personId, made.movement.id, f.role, nowIso());
        return { ...getItem(personId, r.id), movement: getMovement(personId, made.movement.id) };
    });
    function deleteItemEvent(personId, itemId, eventId) {
        const ev = db.prepare('SELECT movement_id FROM ec_fin_item_events WHERE id = ? AND item_id = ? AND person_id = ?').get(Number(eventId) || 0, Number(itemId) || 0, personId);
        if (!ev) return { error: 'NOT_FOUND' };
        const out = deleteMovement(personId, ev.movement_id);
        return out.error ? out : getItem(personId, itemId);
    }
    const allItems = (personId) => listItems(personId);

    // ---- «Con cuánto empiezo»: la persona escribe lo que tiene HOY y aquí se calcula con cuánto empezó (un movimiento 'opening' por libro y cuenta) ----
    const START_ACCOUNTS = ['cash', 'debit'];
    const startRows = (personId, book, account) => db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND category = ? AND book_id = ? AND account = ? ORDER BY id').all(personId, ef.START_CATEGORY, book, account);
    const restOf = (personId, book, account) => db.prepare("SELECT COALESCE(SUM(CASE kind WHEN 'income' THEN amount_cents ELSE -amount_cents END), 0) AS c FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND category <> ? AND book_id = ? AND account = ?").get(personId, ef.START_CATEGORY, book, account).c;
    function getStart(personId, book = 0) {
        const id = Number(personId) || 0; const b = Number(book) || 0;
        const out = { book: b, set: hasStart(id) };
        for (const account of START_ACCOUNTS) {
            const rows = startRows(id, b, account);
            const openingCents = rows.reduce((n, r) => n + (r.kind === 'income' ? r.amount_cents : -r.amount_cents), 0);
            out[account] = { openingCents, balanceCents: restOf(id, b, account) + openingCents };
        }
        return out;
    }
    const hasStart = (personId) => { const r = db.prepare('SELECT start_at FROM ec_fin_state WHERE person_id = ?').get(Number(personId) || 0); return !!(r && r.start_at); };
    const setStart = db.transaction((personId, book, have, today) => {
        const id = Number(personId) || 0; const b = Number(book) || 0;
        if (!hasBook(id, b)) return { error: 'BOOK' };
        const days = startDays(id);
        for (const account of START_ACCOUNTS) {
            if (have[account] === undefined) continue;
            const diff = have[account] - restOf(id, b, account);
            if (diff && countMovements(id) - startRows(id, b, account).length >= ef.MAX_MOVEMENTS) return { error: 'TOO_MANY_MOVEMENTS' };
            writeOpening(id, b, account, diff, today);   // si lo anotado ya cuadra solo, no deja movimiento
            days[`${b}:${account}`] = today;
        }
        db.prepare('UPDATE ec_fin_state SET start_days = ?, start_at = ?, updated_at = ? WHERE person_id = ?').run(JSON.stringify(days), nowIso(), nowIso(), id);
        return getStart(id, b);
    });

    // ---- topes ----
    const listBudgets = (personId) => db.prepare('SELECT category, amount_cents FROM ec_fin_budgets WHERE person_id = ? AND space_id IS NULL ORDER BY category').all(personId).map((r) => ({ category: r.category, amountCents: r.amount_cents }));
    function setBudget(personId, category, cents) {
        if (cents === null) db.prepare('DELETE FROM ec_fin_budgets WHERE person_id = ? AND space_id IS NULL AND category = ?').run(personId, category);
        else {
            const have = db.prepare('SELECT id FROM ec_fin_budgets WHERE person_id = ? AND space_id IS NULL AND category = ?').get(personId, category);
            if (have) db.prepare('UPDATE ec_fin_budgets SET amount_cents = ?, updated_at = ? WHERE id = ?').run(cents, nowIso(), have.id);
            else db.prepare('INSERT INTO ec_fin_budgets (person_id, space_id, category, amount_cents, updated_at) VALUES (?, NULL, ?, ?, ?)').run(personId, category, cents, nowIso());
        }
        return listBudgets(personId);
    }

    // Todos los topes de una vez (el «Guardar» de Mi presupuesto): o se guardan todos o ninguno
    const setBudgets = db.transaction((personId, list) => { for (const b of list) setBudget(personId, b.category, b.cents); return listBudgets(personId); });

    // ---- metas ----
    const mapGoal = (r) => (r ? { id: r.id, name: r.name, targetCents: r.target_cents, savedCents: r.saved_cents, createdAt: r.created_at, updatedAt: r.updated_at || '' } : null);
    const listGoals = (personId) => db.prepare('SELECT * FROM ec_fin_goals WHERE person_id = ? AND space_id IS NULL ORDER BY id').all(personId).map(mapGoal);
    const getGoal = (personId, id) => mapGoal(db.prepare('SELECT * FROM ec_fin_goals WHERE person_id = ? AND id = ? AND space_id IS NULL').get(Number(personId) || 0, Number(id) || 0));
    function createGoal(personId, f) {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_fin_goals WHERE person_id = ?').get(personId).n >= ef.MAX_GOALS) return { error: 'TOO_MANY_GOALS' };
        const saved = Math.min(f.savedCents || 0, f.targetCents);
        const id = db.prepare('INSERT INTO ec_fin_goals (person_id, space_id, name, target_cents, saved_cents, created_at) VALUES (?, NULL, ?, ?, ?, ?)').run(personId, f.name, f.targetCents, saved, nowIso()).lastInsertRowid;
        return { goal: getGoal(personId, id) };
    }
    function updateGoal(personId, id, f) {
        const cur = getGoal(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const name = f.name !== undefined ? f.name : cur.name;
        const target = f.targetCents !== undefined ? f.targetCents : cur.targetCents;
        let saved = f.savedCents !== undefined ? f.savedCents : cur.savedCents;
        if (f.addCents) saved += f.addCents;
        saved = Math.min(saved, target);
        db.prepare('UPDATE ec_fin_goals SET name = ?, target_cents = ?, saved_cents = ?, updated_at = ? WHERE id = ? AND person_id = ?').run(name, target, saved, nowIso(), cur.id, personId);
        return { goal: getGoal(personId, cur.id) };
    }
    const deleteGoal = (personId, id) => (db.prepare('DELETE FROM ec_fin_goals WHERE person_id = ? AND id = ? AND space_id IS NULL').run(personId, Number(id) || 0).changes ? { ok: true } : { error: 'NOT_FOUND' });

    // ---- «Mis datos de Finanzas» (Pulido de Mi cartera): cuánto guardó la persona, con el interruptor abierto o cerrado. Con conteo 0 la página no enseña nada. ----
    function dataCounts(personId) {
        const id = Number(personId) || 0;
        const one = (sql) => db.prepare(sql).get(id).n;
        const movements = one('SELECT COUNT(*) AS n FROM ec_fin_movements WHERE person_id = ?');
        const budgets = one('SELECT COUNT(*) AS n FROM ec_fin_budgets WHERE person_id = ?');
        const goals = one('SELECT COUNT(*) AS n FROM ec_fin_goals WHERE person_id = ?');
        const items = one('SELECT COUNT(*) AS n FROM ec_fin_items WHERE person_id = ?');
        const wants = buy.countWants(id);
        const groceries = sup.count(id);   // «Mi súper»
        const books = one('SELECT COUNT(*) AS n FROM ec_fin_books WHERE person_id = ?');
        const cardCount = cards.count(id);
        const plan = proj.count(id);   // partidas de la proyección, tandas y su reparto propio
        return { movements, budgets, goals, items, wants, books, cards: cardCount, plan, groceries, total: movements + budgets + goals + items + wants + books + cardCount + plan + groceries };
    }

    // ---- borrar todo lo de Finanzas de una persona (movimientos, tickets, topes, metas y su estado) ----
    const deleteAll = db.transaction((personId) => {
        buy.deleteAll(personId);
        sup.deleteAll(personId);
        cards.deleteAll(personId);
        proj.deleteAll(personId);
        db.prepare('DELETE FROM ec_fin_receipts WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_item_events WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_items WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_stock WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_movements WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_budgets WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_goals WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_books WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_state WHERE person_id = ?').run(personId);
        return true;
    });
    // «Borrar mi cuenta» (pieza 1) también borra Finanzas: se engancha a la transacción de endPersons
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    // Oportunidades · Préstamos (pieza 3): SOLO los ingresos de la persona (su espacio personal) sumados por mes «AAAA-MM», de un mes en adelante. Nada de categorías, notas, cuentas ni fotos: lo lee endLoanDb.js para el resumen que la persona decide compartir.
    const incomeByMonth = (personId, fromMonth) => db.prepare(`SELECT substr(occurred_on, 1, 7) AS month, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND kind = 'income' AND book_id = 0${NO_CARD} AND substr(occurred_on, 1, 7) >= ? AND id NOT IN (SELECT movement_id FROM ec_fin_item_events) GROUP BY month ORDER BY month`)
        .all(Number(personId) || 0, String(fromMonth || '')).map((r) => ({ month: r.month, cents: r.cents }));

    // El agregado ANÓNIMO para el equipo de SGN (pantalla «Finanzas personales»): solo CUENTAS por mes «AAAA-MM» (personas que empezaron, movimientos, tickets con foto y metas del espacio «Solo yo»); jamás quién, qué monto,
    // qué categoría, qué nota ni qué comercio. Se usa created_at / consent_at (guardados en UTC). Devuelve los últimos 12 meses, del más nuevo al más viejo, y el total de todo el tiempo.
    // (Las personas DEMO de Umbral —ec_persons.is_demo = 1— nunca cuentan aquí: son de mentiras y se borran a las 24 h.)
    function aggregate() {
        const one = (sql) => db.prepare(sql).get().n;
        const total = {
            people: one('SELECT COUNT(*) AS n FROM ec_fin_state WHERE consent_at IS NOT NULL AND person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1)'), movements: one('SELECT COUNT(*) AS n FROM ec_fin_movements WHERE space_id IS NULL AND person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1)'),
            receipts: one('SELECT COUNT(*) AS n FROM ec_fin_receipts WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1)'), goals: one('SELECT COUNT(*) AS n FROM ec_fin_goals WHERE space_id IS NULL AND person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1)'),
        };
        const months = new Map();
        const row = (m) => { if (!months.has(m)) months.set(m, { month: m, people: 0, movements: 0, receipts: 0, goals: 0 }); return months.get(m); };
        db.prepare('SELECT substr(consent_at, 1, 7) AS m, COUNT(*) AS n FROM ec_fin_state WHERE consent_at IS NOT NULL AND person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1) GROUP BY m').all().forEach((r) => { row(r.m).people = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_fin_movements WHERE space_id IS NULL AND person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1) GROUP BY m').all().forEach((r) => { row(r.m).movements = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_fin_receipts WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1) GROUP BY m').all().forEach((r) => { row(r.m).receipts = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_fin_goals WHERE space_id IS NULL AND person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1) GROUP BY m').all().forEach((r) => { row(r.m).goals = r.n; });
        return { total, months: Array.from(months.values()).sort((a, b) => (a.month < b.month ? 1 : -1)).slice(0, 12) };
    }

    // parte 5: las tarjetas y su cuadre (endFinanceCardsDb.js)
    const cards = require('./endFinanceCardsDb')(db, { ef, ec, nowIso, createMovement, findByUid, countMovements, hasBook, dropOne });
    // «Mi reparto y clasificaciones», la proyección del mes y las tandas (endFinanceProjDb.js)
    const proj = require('./endFinanceProjDb')(db, { ef, nowIso, createMovement, getMovement, countMovements, dropOne, getSplit, setSplit, hasStart: (id) => hasStart(id), listItems, cards });

    // «Resumen» (2026-12-28): cómo está hoy y cómo llega al cierre del mes o de la quincena. Junta lo que ya existe (movimientos, proyección, presupuesto);
    // las cuentas están en endFinanceOutlook.js. Solo el dinero del libro Personal en efectivo y débito. No guarda nada.
    function outlook(personId, { month, today, endDay = 0, future = false, startWith }) {
        const id = Number(personId) || 0;
        const mine = "person_id = ? AND space_id IS NULL AND book_id = 0 AND account IN ('cash', 'debit')";
        const started = hasStart(id);
        const startCents = startWith !== undefined ? startWith : started ? db.prepare(`SELECT COALESCE(SUM(CASE kind WHEN 'income' THEN amount_cents ELSE -amount_cents END), 0) AS c FROM ec_fin_movements WHERE ${mine} AND (occurred_on < ? OR category = ?)`).get(id, `${month}-01`, ef.START_CATEGORY).c : 0;
        const moves = db.prepare(`SELECT occurred_on AS date, kind, amount_cents AS cents FROM ec_fin_movements WHERE ${mine} AND category <> ? AND substr(occurred_on, 1, 7) = ?`).all(id, ef.START_CATEGORY, month);
        const view = proj.planMonth(id, month, today);
        const classes = (view.config && view.config.classes) || []; const dists = (view.config && view.config.dists) || [];
        const categoryOf = (e) => { if (e.src !== 'item' || e.dir !== 'out') return ''; const cls = classes.find((c) => c.id === e.classId); return pj.movementCategory('out', cls, cls && dists.find((d) => d.id === cls.dist)); };
        const entries = view.entries.map((e) => ({ key: e.key, date: e.date, dir: e.dir, mineCents: e.mineCents, done: e.done, skipped: e.skipped, late: !!e.late, category: categoryOf(e) }));
        const budgets = listBudgets(id).map((b) => ({ category: b.category, cents: b.amountCents }));
        const spent = Object.fromEntries(summary(id, month, 0).categories.map((c) => [c.category, c.spentCents]));
        const plannedSpent = Object.fromEntries(db.prepare("SELECT m.category, SUM(m.amount_cents) AS c FROM ec_fin_proj_marks k JOIN ec_fin_movements m ON m.id = k.movement_id AND m.person_id = k.person_id WHERE k.person_id = ? AND m.kind = 'expense' AND substr(m.occurred_on, 1, 7) = ? GROUP BY m.category").all(id, month).map((r) => [r.category, r.c]));
        const setup = {
            start: started,
            income: view.items.some((i) => i.dir === 'in'),
            fixed: view.items.some((i) => i.dir === 'out') || view.entries.some((e) => e.src !== 'item' && e.dir === 'out'),
            budget: budgets.some((b) => b.cents > 0),
        };
        return buildOutlook({ month, today, endDay, future, startCents, moves, entries, budgets, spent, plannedSpent, setup });
    }

    // ---- Análisis › Resumen (Daniel, 2026-12-30): semana, catorcena y comparar contra otro mes ----
    const dayIndex = (from, date) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1;
    const dayIn = (month, d) => `${month}-${String(d).padStart(2, '0')}`;
    const MINE_CASH = "person_id = ? AND space_id IS NULL AND book_id = 0 AND account IN ('cash', 'debit')";
    const SIGNED_SUM = "COALESCE(SUM(CASE kind WHEN 'income' THEN amount_cents ELSE -amount_cents END), 0)";

    // El mismo «Resumen» para CUALQUIER periodo corto, aunque cruce de mes. `line` va por posición dentro del periodo (i = 1 es `from`): lo real hasta hoy y lo que viene.
    // Junta los resúmenes de cada mes que toca; un mes que todavía no llega arranca con lo que quedaría al cierre de este. No guarda nada.
    function outlookRange(personId, { from, to, today }) {
        const id = Number(personId) || 0; const nowMonth = today.slice(0, 7); const lastMonth = to.slice(0, 7);
        const parts = [];
        for (let m = from.slice(0, 7); m <= lastMonth; m = pj.monthShift(m, 1)) {
            const endDay = m === lastMonth ? Number(to.slice(8)) : 0;
            const ahead = m > nowMonth ? { future: true, startWith: outlook(id, { month: nowMonth, today }).closingCents } : {};
            parts.push(outlook(id, { month: m, today, endDay, ...ahead }));
        }
        const n = dayIndex(from, to);
        const actual = []; const proj = [];
        for (const o of parts) {
            for (const [list, out] of [[o.actual, actual], [o.proj, proj]]) {
                for (const p of list) { const i = dayIndex(from, dayIn(o.month, p.d)); if (i >= 1 && i <= n) out.push({ i, c: p.c, e: p.e || 0 }); }
            }
        }
        const last = parts[parts.length - 1]; const past = to < today;
        const startCents = hasStart(id) ? db.prepare(`SELECT ${SIGNED_SUM} AS c FROM ec_fin_movements WHERE ${MINE_CASH} AND (occurred_on < ? OR category = ?)`).get(id, from, ef.START_CATEGORY).c : 0;
        const base = { from, to, month: lastMonth, end: Number(to.slice(8)), past, setup: last.setup, startCents, days: last.days, todayDay: last.todayDay };
        if (past) {
            const rows = db.prepare(`SELECT kind, SUM(amount_cents) AS c FROM ec_fin_movements WHERE ${MINE_CASH} AND category <> ? AND occurred_on >= ? AND occurred_on <= ? GROUP BY kind`).all(id, ef.START_CATEGORY, from, to);
            const of = (kind) => (rows.find((r) => r.kind === kind) || { c: 0 }).c;
            const inCents = of('income'); const outCents = of('expense'); const closingCents = startCents + inCents - outCents;
            return { ...base, inCents, outCents, closingCents, nowCents: closingCents, status: closingCents < 0 ? 'short' : 'ok', line: { n, todayIndex: n, actual, proj: [] } };
        }
        const now = parts.find((o) => o.month === nowMonth);
        const open = parts.filter((o) => !o.past);
        const sum = (f) => open.reduce((t, o) => t + f(o), 0);
        const bucket = (k) => ({ cents: sum((o) => o[k].cents), n: sum((o) => o[k].n), next: open.map((o) => o[k].next).filter(Boolean).sort()[0] || '' });
        const RANK = ['ok', 'tight', 'budget', 'short'];
        return {
            ...base, days: now.days, todayDay: now.todayDay, setup: now.setup, nowCents: now.nowCents, closingCents: last.closingCents,
            status: open.map((o) => o.status).sort((a, b) => RANK.indexOf(b) - RANK.indexOf(a))[0],
            short: (open.find((o) => o.short) || {}).short || null,
            toReceive: bucket('toReceive'), toPay: bucket('toPay'),
            unmarked: { inN: sum((o) => o.unmarked.inN), outN: sum((o) => o.unmarked.outN) },
            daily: { ...now.daily, cents: sum((o) => o.daily.cents) },
            perDayCents: open.length === 1 ? open[0].perDayCents : null,
            line: { n, todayIndex: Math.min(n, dayIndex(from, today)), actual, proj },
        };
    }

    // Su plan, día por día, con la misma cuenta que «Mi mes»: con cuánto inicia, más lo que proyecta que entre, menos lo que proyecta que salga
    function planLine(id, from, to, today) {
        const n = dayIndex(from, to); const out = Array(n).fill(null); let any = false;
        for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = pj.monthShift(m, 1)) {
            const v = proj.monthView(id, m, today);
            if (!v.items.length && !v.entries.length) continue;
            const since = (v.tally && v.tally.since) || ''; let bal = v.openingCents;
            const list = v.entries.filter((e) => !e.skipped && e.date >= since);
            for (let d = 1; d <= lastDayOf(m); d += 1) {
                const date = dayIn(m, d);
                bal += list.filter((e) => e.date === date).reduce((t, e) => t + (e.dir === 'in' ? e.mineCents : -e.mineCents), 0);
                const i = dayIndex(from, date);
                if (i >= 1 && i <= n && date >= since) { out[i - 1] = bal; any = true; }
            }
        }
        return any ? out : null;
    }

    // Con qué comparar la línea (Daniel: «con cualquier mes que yo elija, o con el mes en que más dinero me quedó y con el mes que más dinero derroché, y vs el promedio»):
    // los meses ya cerrados con algo anotado (lo que tenía al final de cada día) y la línea de su plan para el periodo que mira.
    function compareLines(personId, { from, to, today }) {
        const id = Number(personId) || 0;
        if (!hasStart(id)) return { months: [], plan: null };
        const nowMonth = today.slice(0, 7);
        const rows = db.prepare(`SELECT occurred_on AS date, kind, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE ${MINE_CASH} AND category <> ? AND occurred_on < ? GROUP BY occurred_on, kind ORDER BY occurred_on`).all(id, ef.START_CATEGORY, `${nowMonth}-01`);
        let bal = db.prepare(`SELECT ${SIGNED_SUM} AS c FROM ec_fin_movements WHERE ${MINE_CASH} AND category = ?`).get(id, ef.START_CATEGORY).c;
        const months = [];
        if (rows.length) {
            let i = 0;
            for (let m = rows[0].date.slice(0, 7); m < nowMonth; m = pj.monthShift(m, 1)) {
                const daily = []; let inCents = 0; let outCents = 0; let any = false;
                for (let d = 1; d <= lastDayOf(m); d += 1) {
                    const date = dayIn(m, d);
                    for (; i < rows.length && rows[i].date === date; i += 1) {
                        any = true;
                        if (rows[i].kind === 'income') { inCents += rows[i].cents; bal += rows[i].cents; } else { outCents += rows[i].cents; bal -= rows[i].cents; }
                    }
                    daily.push(bal);
                }
                if (any) months.push({ month: m, inCents, outCents, daily });
            }
        }
        return { months: months.slice(-24).reverse(), plan: planLine(id, from, to, today) };
    }

    // La pestaña «Proyección» da la MISMA cifra que el «Resumen» (Daniel, 2026-12-28): este mes parte de lo que tiene hoy y resta también el día a día;
    // uno que viene arranca con lo que quedaría al cierre del anterior (o con lo que ella haya escrito para ese mes). Lo nuevo va en `real` y en
    // `afterCents` de cada renglón; sin «Con cuánto empiezo» (o un mes pasado sin nada anotado) queda como siempre: solo el plan.
    function projView(personId, month, today) {
        const view = proj.monthView(personId, month, today);
        if (!view.spentOk) return view;
        const nowMonth = today.slice(0, 7);
        let o = outlook(personId, { month: month < nowMonth ? month : nowMonth, today });
        for (let m = nowMonth; m < month;) {
            m = pj.monthShift(m, 1);
            const set = view.config.opening[m];
            o = outlook(personId, { month: m, today, future: true, startWith: set !== undefined ? set : o.closingCents });
        }
        if (o.past && !o.inCents && !o.outCents) return view;
        const kind = o.past ? 'past' : month > nowMonth ? 'next' : 'now';
        const toIn = o.past ? 0 : o.toReceive.cents; const toOut = o.past ? 0 : o.toPay.cents; const daily = o.past ? 0 : o.daily.cents;
        const real = {
            kind, openingCents: o.startCents, nowCents: o.nowCents, toInCents: toIn, toOutCents: toOut, dailyCents: daily, closingCents: o.closingCents,
            inCents: o.past ? o.inCents : o.doneInCents + toIn, outCents: o.past ? o.outCents : o.doneOutCents + toOut + daily,
            short: o.past ? null : o.short, status: o.status,
        };
        const after = o.after || {};
        return { ...view, real, entries: view.entries.map((e) => ({ ...e, afterCents: after[e.key] === undefined ? null : after[e.key] })) };
    }

    return {
        outlook, outlookRange, compareLines, projView, proj, listBooks, hasBook, createBook, updateBook, deleteBook, createTransfer, statements, breakEven, cards, getStart, setStart, hasStart, setStock,
        setNeed, spendHistory, getSplit, setSplit, incomeByMonth, aggregate, isEnabled, setEnabled, getState, acceptConsent, syncPause, pauseExpired, listStates, getMovement, findByUid, findSuspect, createMovement, updateMovement, deleteMovement, listMovements, allMovements, countMovements,
        buy, sup, saveReceipt, removeReceipt, getReceipt, summary, trend, listItems, itemsTotals, getItem, createItem, updateItem, deleteItem, addItemEvent, deleteItemEvent, allItems, listBudgets, setBudget, setBudgets, periodTotals, listGoals, getGoal, createGoal, updateGoal, deleteGoal, deleteAll, dataCounts,
    };
};
