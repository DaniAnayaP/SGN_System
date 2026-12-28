'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS · los estados del GRUPO (2026-12-27): Resultados, Balance, Flujo, cuentas T y el mínimo del mes de un espacio, en un periodo.
// Es SOLO LECTURA: ninguna tabla nueva. Lo lee endSpacesDb.js (que ya revisó que la persona sea miembro ACTIVA del espacio) con GET /api/public/mi/space/:id/statements.
//   · «Entró» al grupo = lo que cada quien puso en la cuenta compartida + lo que pagó de su bolsa por todos. «Se gastó» = los gastos del espacio + lo pagado desde la cuenta compartida.
//     La diferencia es lo que quedó en la cuenta compartida.
//   · La cuenta T de cada persona: Debe = lo que pagó por todos y lo que le pagó a otra; Haber = su parte y lo que le pagaron. Su saldo es el mismo de «Saldos».
// ---------------------------------------------------------------------------
const es = require('./endSpaces');
const ef = require('./endFinance');

module.exports = function endSpacesStatementsDb(db, { pid }) {
    const expensesOf = (spaceId) => db.prepare("SELECT id, paid_by, amount_cents, category, occurred_on FROM ec_space_expenses WHERE space_id = ? AND status = 'active'").all(spaceId);
    const partsOf = (spaceId) => db.prepare("SELECT p.expense_id, p.person_id, p.share_cents FROM ec_space_parts p JOIN ec_space_expenses e ON e.id = p.expense_id WHERE e.space_id = ? AND e.status = 'active'").all(spaceId);
    const potOf = (spaceId) => db.prepare('SELECT person_id, kind, amount_cents, category, occurred_on FROM ec_space_pot WHERE space_id = ?').all(spaceId);
    const paymentsOf = (spaceId) => db.prepare("SELECT from_person, to_person, amount_cents, substr(resolved_at, 1, 10) AS on_date FROM ec_space_payments WHERE space_id = ? AND status = 'confirmed'").all(spaceId);
    const goalsUpTo = (spaceId, date) => db.prepare('SELECT COALESCE(SUM(amount_cents), 0) AS c FROM ec_space_contribs WHERE space_id = ? AND substr(created_at, 1, 10) <= ?').get(spaceId, date).c;
    const add = (map, key, cents) => map.set(key, (map.get(key) || 0) + cents);
    const sorted = (map) => Array.from(map, ([category, cents]) => ({ category, cents })).filter((x) => x.cents).sort((a, b) => b.cents - a.cents);
    const sum = (list) => list.reduce((n, x) => n + x.amount_cents, 0);

    function statements(spaceId, { from, to }, today, activeIds) {
        const id = pid(spaceId);
        const asOf = today && today < to ? today : to;
        const expenses = expensesOf(id); const pot = potOf(id); const payments = paymentsOf(id);
        const parts = new Map();
        for (const p of partsOf(id)) { if (!parts.has(p.expense_id)) parts.set(p.expense_id, []); parts.get(p.expense_id).push({ personId: p.person_id, shareCents: p.share_cents }); }
        const inRange = (d) => d >= from && d <= to;

        // ---- lo del periodo ----
        const byCategory = new Map(); const paidDirect = new Map(); const potIn = new Map();
        for (const e of expenses) if (inRange(e.occurred_on)) { add(byCategory, e.category, e.amount_cents); add(paidDirect, e.paid_by, e.amount_cents); }
        let potInCents = 0; let potOutCents = 0;
        for (const p of pot) {
            if (!inRange(p.occurred_on)) continue;
            if (p.kind === 'in') { add(potIn, p.person_id, p.amount_cents); potInCents += p.amount_cents; } else { add(byCategory, p.category, p.amount_cents); potOutCents += p.amount_cents; }
        }
        const spent = sorted(byCategory);
        const spentCents = spent.reduce((n, x) => n + x.cents, 0);
        const directCents = Array.from(paidDirect.values()).reduce((n, c) => n + c, 0);

        // ---- la cuenta compartida: con lo que empezó y con lo que termina ----
        const potUpTo = (ok) => pot.filter((p) => ok(p.occurred_on)).reduce((n, p) => n + (p.kind === 'in' ? p.amount_cents : -p.amount_cents), 0);
        const potOpenCents = potUpTo((d) => d < from);
        const potCloseCents = potUpTo((d) => d <= to);

        // ---- la cuenta de cada persona ----
        const balancesAt = (ok) => es.balances(
            expenses.filter((e) => ok(e.occurred_on)).map((e) => ({ paidBy: e.paid_by, amountCents: e.amount_cents, parts: parts.get(e.id) || [] })),
            payments.filter((p) => ok(p.on_date)).map((p) => ({ fromPerson: p.from_person, toPerson: p.to_person, amountCents: p.amount_cents })),
        );
        const open = balancesAt((d) => d < from); const close = balancesAt((d) => d <= to);
        const share = new Map(); const sent = new Map(); const received = new Map();
        for (const e of expenses) if (inRange(e.occurred_on)) for (const p of parts.get(e.id) || []) add(share, p.personId, p.shareCents);
        for (const p of payments) if (inRange(p.on_date)) { add(sent, p.from_person, p.amount_cents); add(received, p.to_person, p.amount_cents); }
        const ids = new Set([...activeIds, ...open.keys(), ...close.keys(), ...paidDirect.keys(), ...share.keys(), ...potIn.keys()]);
        const people = Array.from(ids).sort((a, b) => a - b).map((personId) => ({
            personId, openCents: open.get(personId) || 0, closeCents: close.get(personId) || 0,
            paidCents: paidDirect.get(personId) || 0, potCents: potIn.get(personId) || 0, shareCents: share.get(personId) || 0,
            sentCents: sent.get(personId) || 0, receivedCents: received.get(personId) || 0,
        })).filter((p) => activeIds.includes(p.personId) || p.openCents || p.closeCents || p.paidCents || p.potCents || p.shareCents || p.sentCents || p.receivedCents);

        // ---- lo mínimo al mes: el promedio de los últimos 3 meses completos con gasto (si no hay, el que corre) ----
        const month = (today || to).slice(0, 7);
        const all = expenses.concat(pot.filter((p) => p.kind === 'out'));
        const monthRows = (m) => all.filter((x) => x.occurred_on.startsWith(m));
        const past = [1, 2, 3].map((n) => ef.monthShift(month, -n)).filter((m) => monthRows(m).length);
        const used = past.length ? past : [month];
        const needOf = (list) => list.filter((x) => ef.needOf(x.category, '') === 'need');
        const avg = (pick) => Math.round(used.reduce((n, m) => n + sum(pick(monthRows(m))), 0) / used.length);
        const minimum = {
            months: past.length, needCents: avg(needOf), totalCents: avg((list) => list), people: activeIds.length,
            thisMonthSpentCents: sum(monthRows(month)),
            thisMonthPutCents: sum(pot.filter((p) => p.kind === 'in' && p.occurred_on.startsWith(month))) + sum(expenses.filter((e) => e.occurred_on.startsWith(month))),
        };

        return {
            from, to, asOf,
            results: { inPotCents: potInCents, inDirectCents: directCents, spent, spentCents, leftCents: potInCents + directCents - spentCents },
            balance: { potCents: potCloseCents, goalsCents: goalsUpTo(id, asOf), owes: es.settle(close) },
            flow: { startCents: potOpenCents, inCents: potInCents, outCents: potOutCents, endCents: potCloseCents, directCents },
            people, minimum,
            need: { needCents: needOf(monthRows(month)).reduce((n, x) => n + x.amount_cents, 0), wantCents: sum(monthRows(month)) - sum(needOf(monthRows(month))) },
        };
    }
    return { statements };
};
