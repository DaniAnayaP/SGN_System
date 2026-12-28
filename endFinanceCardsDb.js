// ---------------------------------------------------------------------------
// «Finanzas completas», parte 5 (Daniel, 2026-12-26): tarjetas de crédito por banco y su cuadre. App 2 (Umbral).
// SGN no se conecta al banco ni guarda números de tarjeta: de cada una solo nombre, banco, últimos 4 (opcionales), día de corte y día de pago.
// La persona copia del estado de cuenta el total de cargos del corte, palomea lo que coincide y anota lo que falte. Aquí no se mueve dinero.
// Lo arma endFinanceDb.js, que le presta sus funciones de movimientos.
// ---------------------------------------------------------------------------
module.exports = function endFinanceCardsDb(db, deps) {
    const { ef, nowIso, createMovement, findByUid, countMovements, hasBook, dropOne } = deps;
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_fin_cards (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            bank       TEXT NOT NULL DEFAULT '',
            last4      TEXT NOT NULL DEFAULT '',
            cut_day    INTEGER NOT NULL,
            pay_day    INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_fin_cards_person ON ec_fin_cards(person_id);
        CREATE TABLE IF NOT EXISTS ec_fin_card_totals (
            card_id     INTEGER NOT NULL REFERENCES ec_fin_cards(id) ON DELETE CASCADE,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            cut_on      TEXT NOT NULL,
            total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
            updated_at  TEXT NOT NULL,
            PRIMARY KEY (card_id, cut_on)
        );
    `);
    const pid = (v) => Number(v) || 0;
    const rowOf = (personId, id) => db.prepare('SELECT * FROM ec_fin_cards WHERE person_id = ? AND id = ?').get(pid(personId), pid(id));
    const rows = (personId) => db.prepare('SELECT * FROM ec_fin_cards WHERE person_id = ? ORDER BY id').all(pid(personId));
    const plain = (r) => ({ id: r.id, name: r.name, bank: r.bank, last4: r.last4, cutDay: r.cut_day, payDay: r.pay_day });
    const list = (personId) => rows(personId).map(plain);
    const owns = (personId, id) => !!rowOf(personId, id);

    // Lo que se debe hoy de la tarjeta: cargos menos devoluciones y pagos
    const owedOf = (personId, id) => db.prepare("SELECT COALESCE(SUM(CASE kind WHEN 'expense' THEN amount_cents ELSE -amount_cents END), 0) AS c FROM ec_fin_movements WHERE person_id = ? AND card_id = ? AND account = 'credit' AND space_id IS NULL").get(pid(personId), id).c;
    // Los cargos de un periodo (menos devoluciones; los pagos a la tarjeta no son cargos)
    const inCycle = (personId, id, from, to) => db.prepare("SELECT * FROM ec_fin_movements WHERE person_id = ? AND card_id = ? AND account = 'credit' AND space_id IS NULL AND category NOT IN ('card_paid', 'opening') AND occurred_on >= ? AND occurred_on <= ? ORDER BY occurred_on, id").all(pid(personId), id, from, to);
    const signed = (m) => (m.kind === 'expense' ? m.amount_cents : -m.amount_cents);
    const totalOf = (id, cut) => { const r = db.prepare('SELECT total_cents AS c FROM ec_fin_card_totals WHERE card_id = ? AND cut_on = ?').get(id, cut); return r ? r.c : null; };
    const paidIn = (personId, id, after, upTo) => db.prepare("SELECT COALESCE(SUM(amount_cents), 0) AS c FROM ec_fin_movements WHERE person_id = ? AND card_id = ? AND category = 'card_paid' AND space_id IS NULL AND occurred_on > ? AND occurred_on <= ?").get(pid(personId), id, after, upTo).c;

    // «Lo que ya debías»: un movimiento de saldo inicial en la tarjeta (cuenta en lo que se debe; no es un cargo del corte ni un gasto)
    const openingRows = (personId, id) => db.prepare("SELECT id, kind, amount_cents FROM ec_fin_movements WHERE person_id = ? AND card_id = ? AND category = 'opening' AND space_id IS NULL").all(pid(personId), id);
    const openingOf = (personId, id) => openingRows(personId, id).reduce((n, m) => n + (m.kind === 'expense' ? m.amount_cents : -m.amount_cents), 0);
    function setOpening(personId, card, cents, today) {
        if (cents === openingOf(personId, card.id)) return {};
        openingRows(personId, card.id).forEach((m) => dropOne(pid(personId), m.id));
        if (!cents) return {};
        // queda dentro del último corte si todavía se puede pagar a tiempo (así la campana lo recuerda); si no, con fecha de hoy
        const cycle = ef.cardCycle(card.cut_day, card.pay_day, ef.shiftCut(card.cut_day, ef.nextCut(card.cut_day, today), -1));
        const made = createMovement(pid(personId), { uid: `cardopen_${card.id}_${Date.now()}`, kind: 'expense', amountCents: cents, category: ef.START_CATEGORY, account: 'credit', note: '', date: cycle.payOn >= today ? cycle.to : today, card: card.id });
        return made.error ? { error: made.error } : {};
    }

    // La lista con lo que se ve de cada una: lo que se debe y cómo va el cuadre del último corte cerrado
    function overview(personId, today) {
        return rows(personId).map((r) => {
            const open = ef.nextCut(r.cut_day, today);
            const last = ef.shiftCut(r.cut_day, open, -1);
            const cycle = ef.cardCycle(r.cut_day, r.pay_day, last);
            const charges = inCycle(personId, r.id, cycle.from, cycle.to).reduce((n, m) => n + signed(m), 0);
            const total = totalOf(r.id, last);
            return { ...plain(r), owedCents: owedOf(personId, r.id), openingCents: openingOf(personId, r.id), lastCut: last, nextCut: open, payOn: cycle.payOn, lastCents: charges, totalCents: total, status: total !== null ? (total === charges ? 'ok' : 'diff') : charges > 0 ? 'todo' : '' };
        });
    }

    // Las tarjetas que tienen algo por pagar del último corte, con su fecha de pago (para la campana). «Por pagar» = lo anotado hasta el corte menos todos los pagos
    function dueList(personId, today) {
        const upTo = db.prepare("SELECT COALESCE(SUM(CASE WHEN category = 'card_paid' THEN -amount_cents WHEN occurred_on > ? THEN 0 WHEN kind = 'expense' THEN amount_cents ELSE -amount_cents END), 0) AS c FROM ec_fin_movements WHERE person_id = ? AND card_id = ? AND account = 'credit' AND space_id IS NULL");
        return rows(personId).map((r) => {
            const last = ef.shiftCut(r.cut_day, ef.nextCut(r.cut_day, today), -1);
            const cycle = ef.cardCycle(r.cut_day, r.pay_day, last);
            return { id: r.id, payOn: cycle.payOn, pendingCents: upTo.get(cycle.to, pid(personId), r.id).c };
        }).filter((x) => x.pendingCents > 0);
    }

    function detail(personId, id, cut, today) {
        const r = rowOf(personId, id);
        if (!r) return null;
        const open = ef.nextCut(r.cut_day, today);
        const last = ef.shiftCut(r.cut_day, open, -1);
        const oldest = ef.shiftCut(r.cut_day, open, -24);
        let at = cut ? ef.dayIn(String(cut).slice(0, 7), r.cut_day) : '';
        if (!at) {
            // sin pedir un corte: el último cerrado; si ahí no hay nada y en el abierto sí, el abierto
            const a = ef.cardCycle(r.cut_day, r.pay_day, last); const b = ef.cardCycle(r.cut_day, r.pay_day, open);
            at = !inCycle(personId, r.id, a.from, a.to).length && totalOf(r.id, last) === null && inCycle(personId, r.id, b.from, b.to).length ? open : last;
        }
        if (at > open) at = open;
        if (at < oldest) at = oldest;
        const cycle = ef.cardCycle(r.cut_day, r.pay_day, at);
        const movements = inCycle(personId, r.id, cycle.from, cycle.to).map((m) => ({ id: m.id, date: m.occurred_on, cents: signed(m), category: m.category, kind: m.kind, note: m.note, ok: !!m.card_ok }));
        const chargesCents = movements.reduce((n, m) => n + m.cents, 0);
        return {
            card: { ...plain(r), owedCents: owedOf(personId, r.id), openingCents: openingOf(personId, r.id) },
            cycle: { ...cycle, closed: at < today },
            movements, chargesCents, checkedCents: movements.filter((m) => m.ok).reduce((n, m) => n + m.cents, 0), totalCents: totalOf(r.id, at),
            paidCents: paidIn(personId, r.id, cycle.to, ef.shiftCut(r.cut_day, at, 1)),
            prevCut: at > oldest ? ef.shiftCut(r.cut_day, at, -1) : '', nextCut: at < open ? ef.shiftCut(r.cut_day, at, 1) : '',
        };
    }

    function create(personId, f, today = ef.todayUtc()) {
        if (rows(personId).length >= ef.MAX_CARDS) return { error: 'TOO_MANY_CARDS' };
        const id = db.prepare('INSERT INTO ec_fin_cards (person_id, name, bank, last4, cut_day, pay_day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(pid(personId), f.name, f.bank || '', f.last4 || '', f.cutDay, f.payDay, nowIso()).lastInsertRowid;
        if (f.owedCents) { const out = setOpening(personId, rowOf(personId, id), f.owedCents, today); if (out.error) return out; }
        return { id: Number(id), cards: list(personId) };
    }
    function update(personId, id, f, today = ef.todayUtc()) {
        const cur = rowOf(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_fin_cards SET name = ?, bank = ?, last4 = ?, cut_day = ?, pay_day = ?, updated_at = ? WHERE id = ?')
            .run(f.name !== undefined ? f.name : cur.name, f.bank !== undefined ? f.bank : cur.bank, f.last4 !== undefined ? f.last4 : cur.last4, f.cutDay || cur.cut_day, f.payDay || cur.pay_day, nowIso(), cur.id);
        // con otro día de corte, los totales anotados ya no corresponden a ningún periodo
        if (f.cutDay && f.cutDay !== cur.cut_day) db.prepare('DELETE FROM ec_fin_card_totals WHERE card_id = ?').run(cur.id);
        if (f.owedCents !== undefined) { const out = setOpening(personId, rowOf(personId, cur.id), f.owedCents, today); if (out.error) return out; }
        return { id: cur.id, cards: list(personId) };
    }
    // Borrar una tarjeta NO borra sus movimientos (el dinero sí se gastó): solo dejan de decir de qué tarjeta son
    const remove = db.transaction((personId, id) => {
        const cur = rowOf(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        // sin pagos, «lo que ya debías» se va con la tarjeta; con pagos se queda, para que las cuentas sigan cuadrando
        const paid = db.prepare("SELECT 1 FROM ec_fin_movements WHERE person_id = ? AND card_id = ? AND category = 'card_paid' LIMIT 1").get(pid(personId), cur.id);
        if (!paid) openingRows(personId, cur.id).forEach((m) => dropOne(pid(personId), m.id));
        db.prepare('UPDATE ec_fin_movements SET card_id = 0, card_ok = 0 WHERE person_id = ? AND card_id = ?').run(pid(personId), cur.id);
        db.prepare('DELETE FROM ec_fin_card_totals WHERE card_id = ?').run(cur.id);
        db.prepare('DELETE FROM ec_fin_cards WHERE id = ?').run(cur.id);
        return { cards: list(personId) };
    });
    function check(personId, id, movementId, ok) {
        const n = db.prepare("UPDATE ec_fin_movements SET card_ok = ? WHERE person_id = ? AND id = ? AND card_id = ? AND account = 'credit'").run(ok ? 1 : 0, pid(personId), pid(movementId), pid(id)).changes;
        return n ? { ok: true } : { error: 'NOT_FOUND' };
    }
    function setTotal(personId, id, { cut, cents }) {
        const cur = rowOf(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const at = ef.dayIn(cut.slice(0, 7), cur.cut_day);
        if (cents === null) db.prepare('DELETE FROM ec_fin_card_totals WHERE card_id = ? AND cut_on = ?').run(cur.id, at);
        else db.prepare('INSERT INTO ec_fin_card_totals (card_id, person_id, cut_on, total_cents, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(card_id, cut_on) DO UPDATE SET total_cents = excluded.total_cents, updated_at = excluded.updated_at').run(cur.id, pid(personId), at, cents, nowIso());
        return { ok: true };
    }
    // «Pagar la tarjeta»: sale de efectivo o débito y entra a la tarjeta (dos movimientos ligados; no es gasto ni ingreso)
    const pay = db.transaction((personId, id, f) => {
        const cur = rowOf(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!hasBook(personId, f.book)) return { error: 'BOOK' };
        const same = findByUid(personId, f.uid);
        if (same) return same.pair === f.uid ? { already: true } : { error: 'UID_TAKEN' };
        if (countMovements(personId) + 2 > ef.MAX_MOVEMENTS) return { error: 'TOO_MANY_MOVEMENTS' };
        const base = { amountCents: f.amountCents, note: '', date: f.date, pair: f.uid, book: f.book, card: cur.id };
        createMovement(personId, { ...base, uid: f.uid, kind: 'expense', category: ef.CARD_CATEGORIES.expense, account: f.account });
        createMovement(personId, { ...base, uid: `${f.uid.slice(0, 60)}_in`, kind: 'income', category: ef.CARD_CATEGORIES.income, account: 'credit' });
        return { ok: true };
    });
    function deleteAll(personId) {
        db.prepare('DELETE FROM ec_fin_card_totals WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_fin_cards WHERE person_id = ?').run(pid(personId));
    }
    const count = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_fin_cards WHERE person_id = ?').get(pid(personId)).n;

    return { list, owns, overview, dueList, detail, create, update, remove, check, setTotal, pay, deleteAll, count };
};
