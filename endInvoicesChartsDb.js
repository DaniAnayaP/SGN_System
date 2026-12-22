'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «gráficos de inicio ... para entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Es SOLO LECTURA: ninguna tabla nueva. Una sola lectura (`overview`) arma, de una vez, todo lo que dibuja el inicio de Facturas (public/mi-inv-charts.js), con el «hoy» de la persona:
//   · estados: Por pedir, Vencidos, Con problema, Facturados y Sin factura (cuenta e importe) y el avance (% facturado) — con las MISMAS definiciones que el Resumen (`summary`), los filtros de la lista y `iv.effectiveStatus`;
//   · tramos de días que le quedan para pedir la factura (solo lo que sigue abierto);
//   · los últimos 6 meses por fecha de compra (facturado / por pedir / necesitan atención = vencidos + con problema / sin factura);
//   · por categoría y por negocio en un PERIODO (este mes · 3 meses · año, con el calendario local de la persona) y lo pendiente por negocio (siempre de hoy).
// Todo se SUMA en una sola pasada por los gastos de la persona (sin descifrar nada); lo único que se descifra son los nombres de los negocios que salen en pantalla (a lo más 30 + 30 por llamada), con el mismo cifrado que ya tienen los gastos.
// Un negocio es lo que ya agrupa la pantalla de gastos: el índice ciego `merchant_key` (iv.merchantKey normaliza mayúsculas, acentos y espacios).
// PROYECTOS (2026-12-22): `projectsEnabled` sale en true cuando la persona tiene al menos un proyecto y `projects` trae sus sumas (endInvoicesProjDb.js · projChartRows); sin proyectos sale false y [] (la pantalla no dibuja el bloque).
// El inicio también se puede ver por ÁMBITO (Personal · Mi negocio · Empresas) o por empresa: `filter` = { scope, entityId } recorta los gastos antes de sumar.
// ---------------------------------------------------------------------------
const PERIODS = ['month', '3m', 'year'];
const TRAMOS = ['overdue', 'd3', 'd7', 'd15', 'd30', 'later'];
const TOP_ROWS = 30;      // negocios que viajan por periodo (la pantalla dibuja 6 y deja el resto para «Ver como tabla»)
const MONTHS_BACK = 6;    // «Últimos 6 meses»

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad2 = (n) => String(n).padStart(2, '0');
const ymOf = (date) => date.slice(0, 7);
function lastDay(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
// Suma `delta` meses a 'AAAA-MM' (puede ser negativo)
function addMonths(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const t = (y * 12 + (m - 1)) + delta;
    return `${Math.floor(t / 12)}-${pad2((t % 12) + 1)}`;
}
// El periodo con calendario LOCAL de la persona (`today` ya viene en su zona): «Este mes» = el mes calendario; «3 meses» = este mes y los 2 anteriores; «Año» = el año calendario. Fechas inclusivas.
function periodRange(period, today) {
    const m = DATE_RE.exec(today || '');
    if (!m) throw new Error('today');
    const y = +m[1]; const mo = +m[2];
    if (period === '3m') { const from = addMonths(`${y}-${pad2(mo)}`, -2); return { from: `${from}-01`, to: `${y}-${pad2(mo)}-${pad2(lastDay(y, mo))}` }; }
    if (period === 'year') return { from: `${y}-01-01`, to: `${y}-12-31` };
    return { from: `${y}-${pad2(mo)}-01`, to: `${y}-${pad2(mo)}-${pad2(lastDay(y, mo))}` };
}
const readPeriod = (raw) => (PERIODS.includes(raw) ? raw : 'month');

function dayNumber(date) { const m = DATE_RE.exec(date); return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000); }
// En qué tramo cae un gasto que sigue abierto: vencido (ya pasó), hasta 3 días (hoy incluido), 4–7, 8–15, 16–30, más de 30 o «sin límite» (9999-12-31)
function tramoOf(deadlineOn, today) {
    if (!DATE_RE.test(deadlineOn || '')) return 'later';
    if (deadlineOn < today) return 'overdue';
    if (deadlineOn >= '9999-01-01') return 'later';
    const left = dayNumber(deadlineOn) - dayNumber(today);
    if (left <= 3) return 'd3';
    if (left <= 7) return 'd7';
    if (left <= 15) return 'd15';
    if (left <= 30) return 'd30';
    return 'later';
}
// Avance: lo facturado entre (facturado + por pedir + vencido + con problema), por IMPORTE; los «Sin factura» no cuentan. Nunca dice 100 % si aún falta algo, ni 0 % si ya hay algo facturado.
function progressPct(invoiced, den) {
    if (!(den > 0)) return null;
    let p = Math.round((invoiced / den) * 100);
    if (invoiced < den && p >= 100) p = 99;
    if (invoiced > 0 && p <= 0) p = 1;
    return p;
}

// UNA sola pasada por los gastos de la persona (solo las columnas que se necesitan, sin descifrar nada) y todo se suma en memoria: con 5,000 gastos tarda unos 25 ms (ocho consultas con GROUP BY, una por bloque, tardaban ~90 ms
// porque cada una recorre los 5,000 renglones). Los nombres de los negocios se descifran solo para los que salen en pantalla.
// rows: [id, status, deadline_on, purchased_on, category, merchant_key, amount_cents]
function aggregate(rows, today, range) {
    const cur = ymOf(today);
    const keys = []; for (let i = MONTHS_BACK - 1; i >= 0; i -= 1) keys.push(addMonths(cur, -i));
    const monthBy = new Map(keys.map((k) => [k, { key: k, n: 0, invCents: 0, invN: 0, ppCents: 0, ppN: 0, atCents: 0, atN: 0, sfCents: 0, sfN: 0, totalCents: 0, pct: null }]));
    const s = { toRequest: { n: 0, cents: 0, nToRequest: 0, nRequested: 0 }, overdue: { n: 0, cents: 0 }, problem: { n: 0, cents: 0 }, invoiced: { n: 0, cents: 0 }, noInvoice: { n: 0, cents: 0 } };
    const tr = new Map(TRAMOS.map((id) => [id, { id, n: 0, cents: 0 }]));
    const cat = new Map(); const spent = new Map(); const pend = new Map();
    const lat = new Map(); // negocio → su compra más reciente de TODAS (con ese nombre se escribe en pantalla, igual que la lista de «Negocios»)
    const cats = { totalCents: 0, n: 0 }; const sp = { totalCents: 0, n: 0 }; const pe = { totalCents: 0, n: 0 };
    for (let i = 0; i < rows.length; i += 1) {
        const [id, status, deadline, purchased, category, mkey, cents] = rows[i];
        const open = status === 'to_request' || status === 'requested'; const late = open && deadline < today;
        const attention = late || status === 'problem';
        const L = lat.get(mkey); if (!L) lat.set(mkey, { on: purchased, id }); else if (purchased > L.on || (purchased === L.on && id > L.id)) { L.on = purchased; L.id = id; }
        // estados (las mismas definiciones que el Resumen: vencido = abierto con fecha límite ya pasada)
        if (late) { s.overdue.n += 1; s.overdue.cents += cents; } else if (open) { s.toRequest.n += 1; s.toRequest.cents += cents; if (status === 'requested') s.toRequest.nRequested += 1; else s.toRequest.nToRequest += 1; } else if (status === 'problem') { s.problem.n += 1; s.problem.cents += cents; } else if (status === 'invoiced') { s.invoiced.n += 1; s.invoiced.cents += cents; } else { s.noInvoice.n += 1; s.noInvoice.cents += cents; }
        if (open) {
            const t = tr.get(tramoOf(deadline, today)); t.n += 1; t.cents += cents;
            // pendiente por negocio (siempre de hoy)
            pe.n += 1; pe.totalCents += cents;
            let g = pend.get(mkey); if (!g) { g = { ref: mkey, n: 0, cents: 0, late: 0, mid: 0 }; pend.set(mkey, g); }
            g.n += 1; g.cents += cents; if (late) g.late += 1; if (id > g.mid) g.mid = id;
        }
        const m = monthBy.get(ymOf(purchased));
        if (m) { m.n += 1; m.totalCents += cents; if (attention) { m.atCents += cents; m.atN += 1; } else if (status === 'invoiced') { m.invCents += cents; m.invN += 1; } else if (status === 'no_invoice') { m.sfCents += cents; m.sfN += 1; } else { m.ppCents += cents; m.ppN += 1; } }
        if (purchased >= range.from && purchased <= range.to) {
            cats.n += 1; cats.totalCents += cents; sp.n += 1; sp.totalCents += cents;
            let c = cat.get(category); if (!c) { c = { key: category, n: 0, cents: 0 }; cat.set(category, c); } c.n += 1; c.cents += cents;
            let g = spent.get(mkey); if (!g) { g = { ref: mkey, n: 0, cents: 0, mid: 0 }; spent.set(mkey, g); }
            g.n += 1; g.cents += cents; if (id > g.mid) g.mid = id;
        }
    }
    s.pendingCents = s.toRequest.cents + s.overdue.cents; // «Por facturar»: por pedir + vencido (igual que el `pendingCents` del Resumen)
    s.total = s.toRequest.n + s.overdue.n + s.problem.n + s.invoiced.n + s.noInvoice.n;
    s.progressPct = progressPct(s.invoiced.cents, s.invoiced.cents + s.toRequest.cents + s.overdue.cents + s.problem.cents);
    const months = keys.map((k) => { const m = monthBy.get(k); m.pct = progressPct(m.invCents, m.invCents + m.ppCents + m.atCents); return m; });
    for (const g of spent.values()) g.nid = lat.get(g.ref).id;
    for (const g of pend.values()) g.nid = lat.get(g.ref).id;
    const byCents = (a, b) => b.cents - a.cents || b.mid - a.mid; // mayor importe primero; con empate, el de la captura más reciente (orden estable)
    const byCat = (a, b) => b.cents - a.cents || b.n - a.n || (a.key < b.key ? -1 : 1);
    return {
        states: s, tramos: TRAMOS.map((id) => tr.get(id)), months,
        categories: { ...cats, rows: [...cat.values()].sort(byCat) },
        spent: { ...sp, groups: [...spent.values()].sort(byCents) }, pending: { ...pe, groups: [...pend.values()].sort(byCents) },
    };
}

module.exports = function createEndInvoicesChartsDb(db, { pid, unseal, projects = null, hasProjects = () => false }) {
    const X = 'ec_inv_expenses';
    const readRows = db.prepare(`SELECT id, status, deadline_on, purchased_on, category, merchant_key, amount_cents, scope, entity_id FROM ${X} WHERE person_id = ?`).raw();
    // Los nombres de negocio que saldrán en pantalla: se descifran por id de gasto (uno por negocio: su compra más reciente, la misma que usa «Negocios» para escribir su nombre)
    function namesOf(personId, ids) {
        const out = new Map();
        if (!ids.length) return out;
        const rows = db.prepare(`SELECT id, merchant FROM ${X} WHERE person_id = ? AND id IN (${ids.map(() => '?').join(',')})`).all(pid(personId), ...ids);
        rows.forEach((r) => out.set(r.id, unseal(X, 'merchant', r.id, r.merchant)));
        return out;
    }
    // un bloque de negocios: los TOP_ROWS primeros con su nombre; el resto va junto («Otros N negocios»)
    function placesBlock(personId, block, withLate) {
        const top = block.groups.slice(0, TOP_ROWS); const names = namesOf(personId, top.map((g) => g.nid));
        const list = top.map((g) => ({ ref: g.ref, name: names.get(g.nid) || '', n: g.n, cents: g.cents, ...(withLate ? { late: g.late } : {}) }));
        const shownN = list.reduce((a, r) => a + r.n, 0); const shownC = list.reduce((a, r) => a + r.cents, 0);
        return { totalCents: block.totalCents, n: block.n, placeCount: block.groups.length, rows: list, rest: { count: Math.max(0, block.groups.length - list.length), n: block.n - shownN, cents: block.totalCents - shownC } };
    }

    // Contrato de `projects`: [{ id, name, companyName, relation: 'payroll'|'consulting'|'business', period: { n, totalCents, cents, invCents, ppCents, atCents, sfCents }, whole: { ...lo mismo desde su primer gasto } }], los de más costo primero.
    function overview(personId, today, period, filter = {}) {
        const p = readPeriod(period); const range = periodRange(p, today);
        const sc = ['personal', 'business', 'company'].includes(filter.scope) ? filter.scope : ''; const en = Number(filter.entityId) > 0 ? Number(filter.entityId) : 0;
        const all = readRows.all(pid(personId));
        const rows = sc || en ? all.filter((r) => (!sc || r[7] === sc) && (!en || r[8] === en)) : all;
        const a = aggregate(rows, today, range);
        const rowsProjects = projects && hasProjects(personId) ? projects(personId, today, range) : [];
        return {
            period: p, today, range, empty: a.states.total === 0,
            states: a.states, tramos: a.tramos, months: a.months,
            categories: { totalCents: a.categories.totalCents, n: a.categories.n, rows: a.categories.rows },
            places: { spent: placesBlock(personId, a.spent, false), pending: placesBlock(personId, a.pending, true) },
            projectsEnabled: !!(projects && hasProjects(personId)), projects: rowsProjects,
        };
    }

    return { overview };
};
module.exports.pure = { PERIODS, TRAMOS, TOP_ROWS, MONTHS_BACK, addMonths, periodRange, readPeriod, tramoOf, progressPct, aggregate };
