'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Pieza 2: las tablas de FINANZAS PERSONALES «Solo yo» y el acceso a ellas. db.js lo carga con UNA línea y exporta `endFinance`.
//   ec_fin_state       una fila por persona que ya empezó: cuándo aceptó el aviso (el texto legal lo publica Daniel después), su moneda y, si el servicio se pausó, desde cuándo
//   ec_fin_movements   gastos e ingresos: monto en centavos, categoría (llave fija), cuenta (SOLO el tipo: efectivo, débito o crédito), nota, fecha. `space_id` NULL = «Solo yo»;
//                      queda listo para los espacios compartidos de la pieza 4 (hoy nunca se usa). `uid` es el id que genera el aparato: repetir el mismo uid no duplica (captura sin internet)
//   ec_fin_receipts    la foto del ticket de un movimiento (JPEG ya reducido); solo la lee su dueña
//   ec_fin_budgets     el tope mensual por categoría de gasto
//   ec_fin_goals       las metas: nombre, monto objetivo y lo ahorrado
// Los datos son de la PERSONA: ninguna ruta de un negocio, de administración o de SaaS lee estas tablas. Toda lectura y escritura filtra por el id de la persona.
// El interruptor GLOBAL «Finanzas personales para clientes» vive en system_state (apagado por omisión). Reglas puras y validación: endFinance.js.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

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
    `);

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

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
        id: r.id, uid: r.uid, kind: r.kind, amountCents: r.amount_cents, category: r.category, account: r.account, note: r.note, date: r.occurred_on, hasReceipt: !!r.has_receipt, createdAt: r.created_at, updatedAt: r.updated_at || '',
    } : null);
    const getMovement = (personId, id) => mapMovement(db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND id = ? AND space_id IS NULL').get(Number(personId) || 0, Number(id) || 0));
    const findByUid = (personId, uid) => mapMovement(db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND uid = ?').get(personId, String(uid)));
    const countMovements = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_fin_movements WHERE person_id = ?').get(personId).n;
    const countReceipts = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_fin_receipts WHERE person_id = ?').get(personId).n;
    // ¿Ya hay uno igual? Mismo tipo, monto, categoría y día (la persona decide si es el mismo)
    const findSuspect = (personId, f) => mapMovement(db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND kind = ? AND amount_cents = ? AND category = ? AND occurred_on = ? ORDER BY id DESC LIMIT 1').get(personId, f.kind, f.amountCents, f.category, f.date));
    function createMovement(personId, f) {
        const existing = findByUid(personId, f.uid);
        if (existing) return { movement: existing, already: true }; // el mismo id de captura: no se duplica
        if (countMovements(personId) >= ef.MAX_MOVEMENTS) return { error: 'TOO_MANY_MOVEMENTS' };
        const id = db.prepare('INSERT INTO ec_fin_movements (person_id, space_id, uid, kind, amount_cents, category, account, note, occurred_on, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(personId, f.uid, f.kind, f.amountCents, f.category, f.account, f.note || '', f.date, nowIso()).lastInsertRowid;
        return { movement: getMovement(personId, id) };
    }
    function updateMovement(personId, id, f) {
        const cur = getMovement(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_fin_movements SET kind = ?, amount_cents = ?, category = ?, account = ?, note = ?, occurred_on = ?, updated_at = ? WHERE person_id = ? AND id = ?')
            .run(f.kind, f.amountCents, f.category, f.account, f.note || '', f.date, nowIso(), personId, cur.id);
        return { movement: getMovement(personId, cur.id) };
    }
    const deleteMovement = db.transaction((personId, id) => {
        const cur = getMovement(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_fin_receipts WHERE movement_id = ? AND person_id = ?').run(cur.id, personId);
        db.prepare('DELETE FROM ec_fin_movements WHERE id = ? AND person_id = ?').run(cur.id, personId);
        return { ok: true };
    });
    // La lista de un mes (o de TODO el historial con month = 'all'), del más nuevo al más viejo, de a poco; con `kind` opcional ('income' | 'expense'). `totals` = ingresos y egresos de ese mismo alcance sin importar el filtro de tipo: son el encabezado del historial.
    function listMovements(personId, month, { limit = 100, offset = 0, kind = '' } = {}) {
        const lim = Math.min(ef.PAGE_SIZE_MAX, Math.max(1, Number(limit) || 100)); const off = Math.max(0, Math.min(1000000, Number(offset) || 0));
        const whole = month === 'all';
        const scope = `person_id = ? AND space_id IS NULL${whole ? '' : ' AND substr(occurred_on, 1, 7) = ?'}`;
        const scopeArgs = whole ? [personId] : [personId, month];
        const byKind = kind === 'income' || kind === 'expense';
        const kindSql = byKind ? ' AND kind = ?' : '';
        const kindArgs = byKind ? [kind] : [];
        const total = db.prepare(`SELECT COUNT(*) AS n FROM ec_fin_movements WHERE ${scope}${kindSql}`).get(...scopeArgs, ...kindArgs).n;
        const rows = db.prepare(`SELECT * FROM ec_fin_movements WHERE ${scope}${kindSql} ORDER BY occurred_on DESC, id DESC LIMIT ? OFFSET ?`).all(...scopeArgs, ...kindArgs, lim, off).map(mapMovement);
        const totals = { incomeCents: 0, expenseCents: 0 };
        db.prepare(`SELECT kind, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE ${scope} GROUP BY kind`).all(...scopeArgs).forEach((r) => { if (r.kind === 'income') totals.incomeCents += r.cents; else totals.expenseCents += r.cents; });
        return { movements: rows, total, limit: lim, offset: off, totals };
    }
    const allMovements = (personId) => db.prepare('SELECT * FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL ORDER BY occurred_on DESC, id DESC').all(personId).map(mapMovement);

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
    function summary(personId, month) {
        const rows = db.prepare("SELECT kind, category, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND substr(occurred_on, 1, 7) = ? GROUP BY kind, category").all(personId, month);
        let income = 0; let expense = 0; const spent = {}; const earned = {};
        for (const r of rows) {
            if (r.kind === 'income') { income += r.cents; earned[r.category] = r.cents; } else { expense += r.cents; spent[r.category] = r.cents; }
        }
        const budgets = listBudgets(personId);
        const budgetMap = Object.fromEntries(budgets.map((b) => [b.category, b.amountCents]));
        const categories = ef.EXPENSE_CATEGORIES.map((c) => ({ category: c, spentCents: spent[c] || 0, budgetCents: budgetMap[c] || 0 }));
        const budgetTotal = budgets.reduce((n, b) => n + b.amountCents, 0);
        const budgetSpent = budgets.reduce((n, b) => n + (spent[b.category] || 0), 0);
        // saldo por cuenta (todo lo capturado): lo que la persona registró, no lo que diga un banco
        const accRows = db.prepare("SELECT account, kind, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL GROUP BY account, kind").all(personId);
        const accounts = Object.fromEntries(ef.ACCOUNTS.map((a) => [a, 0]));
        for (const r of accRows) accounts[r.account] = (accounts[r.account] || 0) + (r.kind === 'income' ? r.cents : -r.cents);
        const months = db.prepare("SELECT COUNT(DISTINCT substr(occurred_on, 1, 7)) AS n FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND kind = 'income'").get(personId).n;
        return { month, incomeCents: income, expenseCents: expense, balanceCents: income - expense, categories, earned, budgetTotalCents: budgetTotal, budgetLeftCents: budgetTotal - budgetSpent, accounts, monthsWithIncome: months, movementCount: countMovements(personId) };
    }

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
        return { movements, budgets, goals, total: movements + budgets + goals };
    }

    // ---- borrar todo lo de Finanzas de una persona (movimientos, tickets, topes, metas y su estado) ----
    const deleteAll = db.transaction((personId) => {
        db.prepare('DELETE FROM ec_fin_receipts WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_movements WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_budgets WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_goals WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_fin_state WHERE person_id = ?').run(personId);
        return true;
    });
    // «Borrar mi cuenta» (pieza 1) también borra Finanzas: se engancha a la transacción de endPersons
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    // Oportunidades · Préstamos (pieza 3): SOLO los ingresos de la persona (su espacio personal) sumados por mes «AAAA-MM», de un mes en adelante. Nada de categorías, notas, cuentas ni fotos: lo lee endLoanDb.js para el resumen que la persona decide compartir.
    const incomeByMonth = (personId, fromMonth) => db.prepare("SELECT substr(occurred_on, 1, 7) AS month, SUM(amount_cents) AS cents FROM ec_fin_movements WHERE person_id = ? AND space_id IS NULL AND kind = 'income' AND substr(occurred_on, 1, 7) >= ? GROUP BY month ORDER BY month")
        .all(Number(personId) || 0, String(fromMonth || '')).map((r) => ({ month: r.month, cents: r.cents }));

    // El agregado ANÓNIMO para el equipo de SGN (pantalla «Finanzas personales»): solo CUENTAS por mes «AAAA-MM» (personas que empezaron, movimientos, tickets con foto y metas del espacio «Solo yo»); jamás quién, qué monto,
    // qué categoría, qué nota ni qué comercio. Se usa created_at / consent_at (guardados en UTC). Devuelve los últimos 12 meses, del más nuevo al más viejo, y el total de todo el tiempo.
    function aggregate() {
        const one = (sql) => db.prepare(sql).get().n;
        const total = {
            people: one('SELECT COUNT(*) AS n FROM ec_fin_state WHERE consent_at IS NOT NULL'), movements: one('SELECT COUNT(*) AS n FROM ec_fin_movements WHERE space_id IS NULL'),
            receipts: one('SELECT COUNT(*) AS n FROM ec_fin_receipts'), goals: one('SELECT COUNT(*) AS n FROM ec_fin_goals WHERE space_id IS NULL'),
        };
        const months = new Map();
        const row = (m) => { if (!months.has(m)) months.set(m, { month: m, people: 0, movements: 0, receipts: 0, goals: 0 }); return months.get(m); };
        db.prepare('SELECT substr(consent_at, 1, 7) AS m, COUNT(*) AS n FROM ec_fin_state WHERE consent_at IS NOT NULL GROUP BY m').all().forEach((r) => { row(r.m).people = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_fin_movements WHERE space_id IS NULL GROUP BY m').all().forEach((r) => { row(r.m).movements = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_fin_receipts GROUP BY m').all().forEach((r) => { row(r.m).receipts = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_fin_goals WHERE space_id IS NULL GROUP BY m').all().forEach((r) => { row(r.m).goals = r.n; });
        return { total, months: Array.from(months.values()).sort((a, b) => (a.month < b.month ? 1 : -1)).slice(0, 12) };
    }

    return {
        incomeByMonth, aggregate, isEnabled, setEnabled, getState, acceptConsent, syncPause, pauseExpired, listStates, getMovement, findByUid, findSuspect, createMovement, updateMovement, deleteMovement, listMovements, allMovements, countMovements,
        saveReceipt, removeReceipt, getReceipt, summary, listBudgets, setBudget, listGoals, getGoal, createGoal, updateGoal, deleteGoal, deleteAll, dataCounts,
    };
};
