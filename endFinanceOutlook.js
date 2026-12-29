// ---------------------------------------------------------------------------
// Finanzas personales (App 2, Umbral), 2026-12-28: el «Resumen» (cómo estoy hoy y cómo llego al cierre del mes o de la quincena).
// Aquí solo hay cuentas puras (sin base de datos): lo que junta los datos está en endFinanceDb.js y la ruta en endFinanceRoutes.js.
// Dinero en centavos enteros. «Dinero» = efectivo y débito del libro Personal. Nada de esto se guarda: se calcula cada vez.
// Ante la duda se peca de prudente: un cobro que ya pasó su día y no se marcó NO se cuenta; un pago sin marcar SÍ.
// ---------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const lastDayOf = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
const dayOf = (date) => Number(String(date).slice(8, 10));
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);

// month = 'AAAA-MM' (el de hoy o uno pasado; uno que viene solo con `future`: la pestaña «Proyección») · endDay = 15 para la primera quincena (0 = fin de mes)
// moves = lo anotado en el mes en efectivo y débito [{ date, kind, cents }] · startCents = lo que había antes del día 1
// entries = lo de la proyección del mes [{ key, date, dir, mineCents, done, skipped, late, category }] → `after[key]` = lo que queda después de ese renglón
// budgets = [{ category, cents }] · spent / plannedSpent = { categoria: centavos } (lo gastado y, de eso, lo que salió de una partida)
function buildOutlook({ month, today, endDay = 0, startCents = 0, moves = [], entries = [], budgets = [], spent = {}, plannedSpent = {}, setup = {}, future = false }) {
    const nowMonth = today.slice(0, 7);
    if (month > nowMonth && !future) return null;
    const days = lastDayOf(month);
    const end = endDay >= 1 && endDay < days ? endDay : days;
    const endDate = `${month}-${pad(end)}`;
    const past = endDate < today;
    const todayDay = month > nowMonth ? 0 : past ? end : dayOf(today); // un mes que viene: todavía no pasa ningún día
    const signed = (m) => (m.kind === 'income' ? m.cents : -m.cents);
    const actual = [];
    let bal = startCents;
    for (let d = 1; d <= todayDay; d += 1) { const date = `${month}-${pad(d)}`; bal += sum(moves.filter((m) => m.date === date), signed); actual.push({ d, c: bal }); }
    const nowCents = bal;
    const soFar = moves.filter((m) => dayOf(m.date) <= todayDay);
    const doneInCents = sum(soFar.filter((m) => m.kind === 'income'), (m) => m.cents);
    const doneOutCents = sum(soFar.filter((m) => m.kind === 'expense'), (m) => m.cents);
    const base = { month, days, end, endDate, today, todayDay, past, setup, startCents, nowCents, actual, doneInCents, doneOutCents };
    if (past) {
        const inside = moves.filter((m) => m.date <= endDate);
        const inCents = sum(inside.filter((m) => m.kind === 'income'), (m) => m.cents);
        const outCents = sum(inside.filter((m) => m.kind === 'expense'), (m) => m.cents);
        return { ...base, proj: [], inCents, outCents, closingCents: nowCents, status: nowCents < 0 ? 'short' : 'ok' };
    }

    // ---- lo que falta por entrar y por salir ----
    const left = end - todayDay;
    const events = {};   // día → { in, out }
    const put = (date, dir, cents, key) => { const d = left ? Math.max(dayOf(date), todayDay + 1) : end; const e = events[d] || (events[d] = { in: 0, out: 0, rows: [] }); e[dir] += cents; if (key) e.rows.push({ key, net: dir === 'in' ? cents : -cents }); };
    const after = {};
    const toReceive = { cents: 0, n: 0, next: '' }; const toPay = { cents: 0, n: 0, next: '' };
    const unmarked = { inN: 0, outN: 0 };
    const planned = {};   // categoria → lo que sus partidas todavía van a sacar este mes (para no contarlo otra vez en el día a día)
    const count = (bucket, date, dir, cents, key) => { bucket.cents += cents; bucket.n += 1; const when = date > today ? date : today; if (!bucket.next || when < bucket.next) bucket.next = when; put(date, dir, cents, key); };
    for (const e of entries) {
        if (e.done || e.skipped || !(e.mineCents > 0) || e.date.slice(0, 7) !== month) continue;
        if (e.dir === 'out' && e.category) planned[e.category] = (planned[e.category] || 0) + e.mineCents;
        if (e.date > endDate) continue;
        if (e.dir === 'in') {
            if (e.date < today || e.late) { unmarked.inN += 1; continue; }
            count(toReceive, e.date, 'in', e.mineCents, e.key);
        } else {
            if (e.date < today || e.late) unmarked.outN += 1;
            count(toPay, e.date, 'out', e.mineCents, e.key);
        }
    }
    // lo que ya anotó con fecha de después de hoy (dentro del periodo) también cuenta
    for (const m of moves) if (m.date > today && m.date <= endDate) count(m.kind === 'income' ? toReceive : toPay, m.date, m.kind === 'income' ? 'in' : 'out', m.cents);

    // ---- el día a día: lo que queda del presupuesto, repartido en los días que faltan ----
    // Lo que queda = presupuesto − lo gastado (igual que en el resto de Finanzas) − lo que sus partidas todavía van a sacar (ya va en «por pagar»)
    const budgetCents = sum(budgets, (b) => b.cents);
    const spentAll = sum(budgets, (b) => spent[b.category] || 0);
    const reserved = sum(budgets, (b) => Math.min(planned[b.category] || 0, Math.max(0, b.cents - (spent[b.category] || 0))));
    const remainingMonth = Math.max(0, budgetCents - spentAll - reserved);
    const spentCents = sum(budgets, (b) => Math.max(0, (spent[b.category] || 0) - (plannedSpent[b.category] || 0)));
    const monthLeft = days - todayDay;
    const dailyCents = monthLeft > 0 && left > 0 ? Math.round(remainingMonth * left / monthLeft) : 0;
    const daily = { cents: dailyCents, budgetCents, spentCents, totalCents: spentCents + remainingMonth };

    // ---- el camino del dinero de mañana al cierre ----
    const proj = [];
    let fixed = nowCents;   // sin contar el día a día: para saber si ni los pagos alcanzan
    let used = 0; let shortFixed = nowCents < 0; let perDay = null;
    const negatives = nowCents < 0 ? [{ d: todayDay || 1, c: nowCents }] : [];
    const steps = left > 0 ? Array.from({ length: left }, (_, i) => todayDay + 1 + i) : (events[end] ? [end] : []);
    for (const d of steps) {
        const e = events[d] || { in: 0, out: 0, rows: [] };
        const upTo = left > 0 ? Math.round(dailyCents * (d - todayDay) / left) : 0;
        bal += e.in - e.out - (upTo - used); used = upTo;
        fixed += e.in - e.out;
        if (fixed < 0) shortFixed = true;
        if (bal < 0) negatives.push({ d, c: bal });
        if (left > 0) { const max = Math.floor(fixed / (d - todayDay)); perDay = perDay === null ? max : Math.min(perDay, max); }
        proj.push({ d, c: bal, e: e.in - e.out });
        let run = bal - e.rows.reduce((n, r) => n + r.net, 0); // el último renglón del día queda igual que el saldo de ese día
        for (const r of e.rows) { run += r.net; after[r.key] = run; }
    }
    const closingCents = bal;
    const short = negatives.length ? { from: negatives[0].d, to: negatives[negatives.length - 1].d, cents: -Math.min(...negatives.map((x) => x.c)) } : null;
    const total = Math.max(0, nowCents) + toReceive.cents;
    const status = shortFixed ? 'short' : short ? 'budget' : closingCents < total / 10 ? 'tight' : 'ok';
    return { ...base, proj, after, toReceive, toPay, unmarked, daily, closingCents, short, status, perDayCents: perDay !== null && perDay > 0 && !short ? perDay : null };
}

module.exports = { buildOutlook, lastDayOf };
