'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «gráficos de inicio ... para entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Es SOLO LECTURA: ninguna tabla nueva. Una sola lectura (`overview`) arma, de una vez, todo lo que dibuja «Mis espacios» (public/mi-space-charts.js), con el «hoy» de la persona, SOLO de los espacios activos donde ella está:
//   · cuánto le deben y cuánto debe en total (los saldos que ya calcula `listSpaces`, la misma cuenta de «Para quedar a mano»), cuántos pagos le toca confirmar y cuántos espera de la otra persona;
//   · por espacio: su saldo, los gastos de los últimos 7 días y sus metas;
//   · en un PERIODO (este mes · 3 meses · año): en qué se va SU parte (categorías) — `ec_space_parts.share_cents` de la persona, nunca el total del grupo —;
//   · los últimos 6 meses de SU parte y el avance de las metas compartidas.
// UNA moneda por espacio: todo lo que se SUMA (totales, categorías, meses) es de la moneda de Finanzas de la persona (o, si ningún espacio la usa, la del primero); los espacios en otra moneda salen en su renglón con su propia cifra y se cuentan aparte (`otherCurrency`).
// Nada de otras personas: solo cifras propias y de los espacios donde ya es integrante; nunca nombres de integrantes ni textos de gastos (las notas de un gasto no salen). Los nombres de espacio y de meta son de la persona y sus compañeras de espacio.
// ---------------------------------------------------------------------------
const kit = require('./endChartsKit');
const ef = require('./endFinance');

const MONTHS_BACK = 6;      // «Últimos 6 meses»
const TOP_GOALS = 12;       // metas que viajan (la pantalla dibuja 4 y deja el resto para «Ver como tabla»)
const WEEK_DAYS = 7;
const CATS = ef.EXPENSE_CATEGORIES;

const pctOf = (done, target) => { if (!(target > 0)) return 0; let p = Math.round((done / target) * 100); if (done < target && p >= 100) p = 99; if (done > 0 && p <= 0) p = 1; return Math.min(100, p); };

module.exports = function createEndSpacesChartsDb(db, { pid, listSpaces }) {
    const marks = (n) => Array(n).fill('?').join(',');

    // currency = la moneda de Finanzas de la persona (la que ve en todo lo demás)
    function overview(personId, today, period, currency) {
        const me = pid(personId); const p = kit.readPeriod(period); const range = kit.periodRange(p, today);
        const all = listSpaces(me).filter((s) => s.status === 'active');
        const base = { period: p, today, range, empty: all.length === 0, currency: String(currency || 'MXN'), spaces: [], totals: null, goals: { n: 0, done: 0, targetCents: 0, contributedCents: 0, pct: null, rows: [] }, categories: { totalCents: 0, n: 0, rows: [] }, months: kit.lastMonths(today, MONTHS_BACK).map((key) => ({ key, n: 0, cents: 0 })), week: { from: kit.addDays(today, -(WEEK_DAYS - 1)), to: today, n: 0, cents: 0 } };
        if (!all.length) return base;
        // la moneda de las sumas: la de Finanzas si algún espacio la usa; si no, la del primer espacio
        const cur = all.some((s) => s.currency === base.currency) ? base.currency : all[0].currency;
        base.currency = cur;
        const main = all.filter((s) => s.currency === cur); const ids = all.map((s) => s.id); const mainIds = main.map((s) => s.id);
        const weekFrom = base.week.from;

        // actividad de los últimos 7 días por espacio (gastos activos con su fecha en esos días; lo «movido a Solo yo» no cuenta)
        const wk = new Map(db.prepare(`SELECT space_id, COUNT(*) AS n, COALESCE(SUM(amount_cents), 0) AS cents FROM ec_space_expenses WHERE space_id IN (${marks(ids.length)}) AND status = 'active' AND occurred_on >= ? AND occurred_on <= ? GROUP BY space_id`)
            .all(...ids, weekFrom, today).map((r) => [r.space_id, r]));
        // pagos pendientes: los que me tocan confirmar (los inició la otra persona) y los que espero de la otra
        const pays = db.prepare(`SELECT space_id, amount_cents, initiated_by, created_at, id FROM ec_space_payments WHERE status = 'pending' AND space_id IN (${marks(ids.length)}) AND (from_person = ? OR to_person = ?) ORDER BY id`).all(...ids, me, me);
        const confirmBy = new Map(); const waitBy = new Map(); let toConfirmN = 0; let toConfirmCents = 0; let waitN = 0; let firstConfirmSpace = 0;
        const curOf = new Map(all.map((s) => [s.id, s.currency]));
        pays.forEach((r) => {
            if (r.initiated_by !== me) { toConfirmN += 1; if (curOf.get(r.space_id) === cur) toConfirmCents += r.amount_cents; confirmBy.set(r.space_id, (confirmBy.get(r.space_id) || 0) + 1); if (!firstConfirmSpace) firstConfirmSpace = r.space_id; } else { waitN += 1; waitBy.set(r.space_id, (waitBy.get(r.space_id) || 0) + 1); }
        });
        // metas compartidas con lo aportado a cada una
        const goalRows = db.prepare(`SELECT g.id, g.space_id, g.name, g.target_cents, COALESCE((SELECT SUM(c.amount_cents) FROM ec_space_contribs c WHERE c.goal_id = g.id), 0) AS got FROM ec_space_goals g WHERE g.space_id IN (${marks(ids.length)}) ORDER BY g.id`).all(...ids);
        const spaceName = new Map(all.map((s) => [s.id, s.name]));
        const goalsBy = new Map();
        const goalList = goalRows.map((g) => ({ id: g.id, spaceId: g.space_id, spaceName: spaceName.get(g.space_id) || '', currency: curOf.get(g.space_id) || cur, name: g.name, targetCents: g.target_cents, contributedCents: g.got, pct: pctOf(g.got, g.target_cents), done: g.got >= g.target_cents }));
        goalList.forEach((g) => { const e = goalsBy.get(g.spaceId) || { n: 0, done: 0 }; e.n += 1; if (g.done) e.done += 1; goalsBy.set(g.spaceId, e); });

        base.spaces = all.map((s) => {
            const w = wk.get(s.id) || { n: 0, cents: 0 }; const g = goalsBy.get(s.id) || { n: 0, done: 0 };
            return { id: s.id, name: s.name, currency: s.currency, members: s.memberCount, role: s.myRole, balanceCents: s.myBalanceCents, weekN: w.n, weekCents: w.cents, toConfirm: confirmBy.get(s.id) || 0, waiting: waitBy.get(s.id) || 0, goalsN: g.n, goalsDone: g.done, other: s.currency !== cur };
        });
        let owed = 0; let owe = 0; let owedN = 0; let oweN = 0; let evenN = 0;
        base.spaces.filter((s) => !s.other).forEach((s) => { if (s.balanceCents > 0) { owed += s.balanceCents; owedN += 1; } else if (s.balanceCents < 0) { owe += -s.balanceCents; oweN += 1; } else evenN += 1; });
        const weekMain = base.spaces.filter((s) => !s.other);
        base.week.n = weekMain.reduce((a, s) => a + s.weekN, 0); base.week.cents = weekMain.reduce((a, s) => a + s.weekCents, 0);
        base.totals = { spaces: all.length, mainSpaces: main.length, otherCurrency: all.length - main.length, owedCents: owed, owedN, oweCents: owe, oweN, evenN, toConfirm: { n: toConfirmN, cents: toConfirmCents, spaceId: firstConfirmSpace }, waiting: waitN };

        // metas: las de la moneda principal suman; todas salen en la lista (primero las que faltan, de más a menos avanzadas)
        const gm = goalList.filter((g) => g.currency === cur);
        const target = gm.reduce((a, g) => a + g.targetCents, 0); const got = gm.reduce((a, g) => a + Math.min(g.contributedCents, g.targetCents), 0);
        goalList.sort((a, b) => (a.done - b.done) || b.pct - a.pct || b.targetCents - a.targetCents || a.id - b.id);
        base.goals = { n: goalList.length, done: goalList.filter((g) => g.done).length, targetCents: target, contributedCents: got, pct: gm.length ? pctOf(got, target) : null, rows: goalList.slice(0, TOP_GOALS), restCount: Math.max(0, goalList.length - TOP_GOALS) };

        if (mainIds.length) {
            // SU parte por categoría en el periodo (gastos activos; lo movido a «Solo yo» no cuenta)
            const cat = db.prepare(`SELECT e.category AS category, COUNT(*) AS n, COALESCE(SUM(pt.share_cents), 0) AS cents FROM ec_space_expenses e JOIN ec_space_parts pt ON pt.expense_id = e.id AND pt.person_id = ?
                WHERE e.space_id IN (${marks(mainIds.length)}) AND e.status = 'active' AND e.occurred_on >= ? AND e.occurred_on <= ? AND pt.share_cents > 0 GROUP BY e.category`).all(me, ...mainIds, range.from, range.to);
            const merged = new Map();
            cat.forEach((r) => { const k = CATS.includes(r.category) ? r.category : 'other_exp'; const x = merged.get(k) || { key: k, n: 0, cents: 0 }; x.n += r.n; x.cents += r.cents; merged.set(k, x); });
            const rows = [...merged.values()].sort((a, b) => b.cents - a.cents || b.n - a.n || (a.key < b.key ? -1 : 1));
            base.categories = { totalCents: rows.reduce((a, r) => a + r.cents, 0), n: rows.reduce((a, r) => a + r.n, 0), rows };
            // SU parte por mes (últimos 6 meses)
            const first = `${base.months[0].key}-01`;
            const idx = new Map(base.months.map((m) => [m.key, m]));
            db.prepare(`SELECT substr(e.occurred_on, 1, 7) AS ym, COUNT(*) AS n, COALESCE(SUM(pt.share_cents), 0) AS cents FROM ec_space_expenses e JOIN ec_space_parts pt ON pt.expense_id = e.id AND pt.person_id = ?
                WHERE e.space_id IN (${marks(mainIds.length)}) AND e.status = 'active' AND e.occurred_on >= ? AND e.occurred_on <= ? AND pt.share_cents > 0 GROUP BY ym`).all(me, ...mainIds, first, `${base.months[base.months.length - 1].key}-31`)
                .forEach((r) => { const m = idx.get(r.ym); if (m) { m.n = r.n; m.cents = r.cents; } });
        }
        return base;
    }
    return { overview };
};
module.exports.pure = { pctOf, MONTHS_BACK, TOP_GOALS, WEEK_DAYS };
