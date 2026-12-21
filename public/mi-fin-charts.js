// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Finanzas personales CON GRÁFICOS (Daniel, 2026-12-21: «algo elegante, práctico, entendible, fácil»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiFinCharts (y module.exports para las pruebas de Node). mi-fin.js lo usa para dibujar el Resumen, el Presupuesto, las Metas y el total de Movimientos.
//   · Las funciones de arriba son PURAS (números adentro, números afuera): porcentajes, escala del eje, partir una barra en trozos, la frase del «mes más ajustado»… Se prueban solas.
//   · Las de abajo arman el HTML con lo que reciben (textos ya traducidos, dinero ya formateado, esc() para todo lo que escribió la persona). Todo dibujo es CSS o SVG propio: sin librerías de gráficos.
//   · Regla de oro: NINGÚN gráfico se entiende solo por color o por forma. Cada barra lleva su cifra escrita; los SVG llevan su texto para lector de pantalla y su tabla («Ver como tabla»).
//   · Colores (ver mi-app.css, --fc-*): ingresos AZUL, egresos NARANJA, ahorro VERDE-AZULADO, el ROJO solo para «te pasaste» y deudas (siempre con icono y palabras). Claro y oscuro.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TOP_CATEGORIES = 5;       // categorías de egreso que se ven; las demás se juntan en «Otras N categorías» (salvo las que se pasaron de su tope)
const NEAR_CAP = 0.85;          // desde aquí «Casi llegas al tope»
const BOLD_ON = '\u0002'; const BOLD_OFF = '\u0003';

// ---------------------------------------------------------------- piezas puras
const num = (n) => (Number.isFinite(n) ? n : 0);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, num(n)));
const round1 = (n) => Math.round(num(n) * 10) / 10;
// cuánto es `part` de `whole` en porcentaje (0 si no hay base o no hay parte; puede pasar de 100)
const pctOf = (part, whole) => (num(whole) > 0 && num(part) > 0 ? part / whole * 100 : 0);
// ancho de una barra dentro de su pista: 0 a 100, con un decimal
const widthPct = (part, scale) => round1(clamp(pctOf(part, scale), 0, 100));
// Reparte 100 % entre los valores sin que la suma se desvíe (método del resto mayor): [26000, 2000, 500] → [91, 7, 2]. Sin total, todo en 0.
function splitPercents(values) {
    const v = values.map((x) => Math.max(0, num(x)));
    const total = v.reduce((a, b) => a + b, 0);
    if (total <= 0) return v.map(() => 0);
    const exact = v.map((x) => x / total * 100);
    const floor = exact.map(Math.floor);
    let left = 100 - floor.reduce((a, b) => a + b, 0);
    const order = exact.map((x, i) => ({ i, frac: x - Math.floor(x) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
    for (let k = 0; left > 0 && k < order.length; k += 1, left -= 1) floor[order[k].i] += 1;
    return floor;
}
// «<1 %» cuando hay algo pero redondea a cero
const pctLabel = (p, cents) => (p === 0 && num(cents) > 0 ? '<1' : String(p));

// Eje del gráfico de meses: un paso «redondo» (1, 2 o 5 × 10^n) tal que haya a lo sumo 4 rayitas; la escala termina en la última rayita que cubre el dato más grande.
function niceStep(rawStep) {
    if (!(rawStep > 0)) return 1;
    const pow = 10 ** Math.floor(Math.log10(rawStep));
    for (const m of [1, 2, 5, 10]) if (m * pow >= rawStep * (1 - 1e-9)) return m * pow;
    return 10 * pow;
}
function axisScale(maxCents) {
    const maxPesos = Math.max(0, num(maxCents)) / 100;
    if (maxPesos <= 0) return { stepPesos: 1, topPesos: 1, ticks: [0, 1], unit: 'u' };
    const stepPesos = niceStep(maxPesos / 4);
    const steps = Math.max(1, Math.ceil(maxPesos / stepPesos - 1e-9));
    const topPesos = stepPesos * steps;
    const ticks = Array.from({ length: steps + 1 }, (_, i) => round1(stepPesos * i * 1000) / 1000);
    return { stepPesos, topPesos, ticks, unit: topPesos >= 1e6 ? 'M' : topPesos >= 1000 ? 'k' : 'u' };
}
// Un valor del eje o de las cifras sobre las columnas: «10 mil», «28.5», «1.2 M»… `c` pone los textos (num(n), unitText(unit, n)); sin `c` sale en inglés simple.
const plainNum = (n) => String(round1(n));
function unitValue(pesos, unit) { return unit === 'M' ? pesos / 1e6 : unit === 'k' ? pesos / 1000 : pesos; }
function axisLabel(pesos, unit, c) {
    const fmt = (c && c.num) || plainNum;
    const n = fmt(unitValue(pesos, unit));
    if (unit === 'u') return n;
    return c && c.unitText ? c.unitText(unit, n) : `${n}${unit === 'M' ? 'M' : 'k'}`;
}
const valueLabel = (pesos, unit, c) => ((c && c.num) || plainNum)(unitValue(pesos, unit));

// Geometría del SVG de «Últimos meses» (una columna azul de ingresos y una naranja de egresos por mes). viewBox fijo; todo en unidades del viewBox.
function trendGeometry(months, opts) {
    const o = { W: 340, H: 166, L: 56, R: 320, T: 20, B: 140, ...(opts || {}) };
    const maxCents = Math.max(0, ...months.map((m) => Math.max(num(m.incomeCents), num(m.expenseCents))));
    const axis = axisScale(maxCents);
    const topCents = axis.topPesos * 100;
    const y = (cents) => round1(o.B - (clamp(cents, 0, topCents) / topCents) * (o.B - o.T));
    const gw = (o.R - o.L) / Math.max(1, months.length);
    const bw = Math.round(clamp(Math.floor(gw / 2.7), 4, 15));
    const groups = months.map((m, i) => {
        const cx = round1(o.L + gw * i + gw / 2);
        const col = (cents, side) => {
            const yy = y(cents); const h = cents > 0 ? Math.max(2, round1(o.B - yy)) : 0;
            return { cents, x: round1(side === 'in' ? cx - bw - 1 : cx + 1), y: h ? round1(o.B - h) : o.B, h, w: bw };
        };
        return { month: m.month, hasData: !!m.hasData, cx, inc: col(num(m.incomeCents), 'in'), exp: col(num(m.expenseCents), 'out') };
    });
    return { ...o, axis, bw, gw, groups, ticks: axis.ticks.map((t) => ({ pesos: t, y: y(t * 100) })) };
}

// Lo que se dice con palabras debajo del gráfico: el mes más ajustado (hace falta tener al menos 3 meses con movimientos) y cómo va el último mes contra el anterior.
function trendFacts(months) {
    const data = months.filter((m) => m.hasData);
    const last = months[months.length - 1]; const prev = months[months.length - 2];
    let tightest = null;
    if (data.length >= 3) tightest = data.reduce((a, b) => (b.balanceCents < a.balanceCents ? b : a));
    let vs = null;
    if (last && prev && last.hasData && prev.hasData) vs = { prev: prev.month, kind: last.balanceCents > prev.balanceCents ? 'better' : last.balanceCents < prev.balanceCents ? 'worse' : 'same' };
    return { tightest, tightestIsLast: !!(tightest && last && tightest.month === last.month), dataMonths: data.length, vs };
}

// Egresos por categoría: de mayor a menor; se ven las 5 primeras MÁS cualquiera que se haya pasado de su tope; el resto se junta en una fila (nunca se junta UNA sola categoría).
function expenseSplit(categories, opts) {
    const o = { top: TOP_CATEGORIES, all: false, ...(opts || {}) };
    const rows = (categories || []).filter((x) => num(x.spentCents) > 0 || num(x.budgetCents) > 0)
        .map((x, i) => ({ category: x.category, spentCents: num(x.spentCents), budgetCents: num(x.budgetCents), idx: i }))
        .sort((a, b) => b.spentCents - a.spentCents || a.idx - b.idx);
    const over = (x) => x.budgetCents > 0 && x.spentCents > x.budgetCents;
    const canExpand = rows.length > o.top + 1;
    if (o.all || !canExpand) return { rows, rest: null, canExpand };
    const shown = rows.filter((x, i) => i < o.top || over(x));
    const hidden = rows.filter((x) => !shown.includes(x));
    if (hidden.length <= 1) return { rows, rest: null, canExpand };
    return { rows: shown, rest: { count: hidden.length, cents: hidden.reduce((a, x) => a + x.spentCents, 0), categories: hidden.map((x) => x.category) }, canExpand };
}
// Estado de una categoría contra su tope: sin tope, bien, casi (desde 85 %) o pasada
function budgetStatus(spent, cap) {
    if (!(num(cap) > 0)) return 'none';
    if (spent > cap) return 'over';
    return spent >= cap * NEAR_CAP ? 'near' : 'ok';
}
// Cuánto del mes ya pasó (solo para el mes que se está viviendo): { pct, day, days } o null
function monthProgress(month, todayText) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(month || '')); const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(todayText || ''));
    if (!m || !t || `${t[1]}-${t[2]}` !== month) return null;
    const days = new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate(); const day = clamp(+t[3], 1, days);
    return { pct: round1(day / days * 100), day, days };
}
// «Te quedó el 22 % de lo que ganaste»: solo si ganó algo y le sobró algo
const savedRate = (incomeCents, balanceCents) => (num(incomeCents) > 0 && num(balanceCents) > 0 ? clamp(Math.round(balanceCents / incomeCents * 100), 1, 100) : null);
// Lo que tiene a la mano hoy: efectivo + débito + lo de la tarjeta (que viene en negativo cuando la debe)
const available = (accounts) => num(accounts && accounts.cash) + num(accounts && accounts.debit) + num(accounts && accounts.credit);
// Ingresos del mes por categoría, de mayor a menor, con su porcentaje (la suma siempre da 100)
function incomeSegments(earned, order) {
    const list = (order || Object.keys(earned || {})).filter((k) => num(earned && earned[k]) > 0).map((k, i) => ({ category: k, cents: earned[k], idx: i })).sort((a, b) => b.cents - a.cents || a.idx - b.idx);
    const p = splitPercents(list.map((x) => x.cents));
    return { total: list.reduce((a, x) => a + x.cents, 0), items: list.map((x, i) => ({ category: x.category, cents: x.cents, pct: p[i] })) };
}
// Metas juntas: lo ahorrado (cada meta cuenta hasta su monto), lo que quieren juntar y el porcentaje
function goalsTotals(goals) {
    const list = (goals || []).filter((g) => num(g.targetCents) > 0);
    const saved = list.reduce((a, g) => a + Math.min(num(g.savedCents), g.targetCents), 0);
    const target = list.reduce((a, g) => a + g.targetCents, 0);
    return { count: list.length, savedCents: saved, targetCents: target, pct: target > 0 ? clamp(Math.round(saved / target * 100), 0, 100) : 0 };
}
// Orden del Presupuesto: primero lo que tiene tope (la más cercana o pasada arriba), al final lo que no tiene
function budgetOrder(list) {
    return list.map((x, i) => ({ ...x, idx: i, ratio: x.capCents > 0 ? x.spentCents / x.capCents : -1 }))
        .sort((a, b) => (b.ratio - a.ratio) || (b.spentCents - a.spentCents) || (a.idx - b.idx));
}
// Barra que sale del centro: lo negativo a la izquierda, lo positivo a la derecha
const divergent = (cents, scale) => ({ side: num(cents) < 0 ? 'l' : 'r', width: widthPct(Math.abs(num(cents)), scale) });
// «$6,360.00» → ['$6,360', '.00'] para poner los centavos más chicos (si no se reconoce, todo es la parte grande)
function splitMoney(text) { const m = /^(.*?)([.,]\d{2})$/.exec(String(text)); return m ? [m[1], m[2]] : [String(text), '']; }
const cap1 = (t) => { const s = String(t); return s.charAt(0).toUpperCase() + s.slice(1); };

// ---------------------------------------------------------------- HTML (todo texto de la persona pasa por esc)
const bold = (v) => `${BOLD_ON}${v}${BOLD_OFF}`;
const ICON = {
    check: '<svg class="fc-i" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    warn: '<svg class="fc-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 3 20h18z"/><path d="M12 10v4.5M12 17.4v.1"/></svg>',
};
// `c` = { T, esc, money, catName, monthLabel, monthName, monthShort, num, unitText }
function makeKit(c) {
    const esc = c.esc; const T = c.T;
    const rich = (text) => esc(text).replace(/\u0002/g, '<b>').replace(/\u0003/g, '</b>');
    const w = (n) => String(round1(n));
    const track = (inner, cls) => `<div class="fc-tr${cls ? ` ${cls}` : ''}" aria-hidden="true">${inner}</div>`;
    const fill = (width, color, extraStyle) => (width > 0 ? `<i class="fc-fl ${color}" style="width:${w(width)}%${extraStyle || ''}"></i>` : '');
    const tick = (pos, cls) => `<b class="fc-tk${cls ? ` ${cls}` : ''}" style="left:${w(clamp(pos, 0, 100))}%"></b>`;
    const status = (kind, text) => `<span class="fc-st ${kind}">${ICON[kind === 'ok' ? 'check' : 'warn']}${esc(text)}</span>`;
    const line = (left, right, rightCls) => `<div class="fc-rl"><span>${left}</span><b${rightCls ? ` class="${rightCls}"` : ''}>${right}</b></div>`;
    const sw = (cls) => `<i class="fc-sw ${cls}" aria-hidden="true"></i>`;
    const card = (title, body, cls) => `<section class="mi-card fc-card${cls ? ` ${cls}` : ''}">${title ? `<h2>${title}</h2>` : ''}${body}</section>`;
    const link = (act, text, value) => `<button type="button" class="fc-link" data-act="${act}"${value ? ` data-value="${value}"` : ''}>${esc(text)}</button>`;
    const hero = (label, cents, opts) => {
        const o = opts || {}; const [main, dec] = splitMoney(c.money(cents));
        return `<div class="fc-hero${o.small ? ' s' : ''}"><small>${esc(label)}</small><div class="fc-big${cents < 0 ? ' neg' : ''}">${esc(main)}${dec && !o.small ? `<span>${esc(dec)}</span>` : (dec ? esc(dec) : '')}</div>${o.sub ? `<small class="fc-mu">${esc(o.sub)}</small>` : ''}</div>`;
    };
    // fila con barra: nombre, cifra a la derecha, la barra y (opcional) una línea chica con estado
    const row = (name, value, bar, sub, valueCls) => `<div class="fc-rb">${line(name, value, valueCls)}${bar}${sub ? `<div class="fc-sb">${sub}</div>` : ''}</div>`;
    return { T, esc, c, rich, w, track, fill, tick, status, line, sw, card, link, hero, row };
}

// ---- 1. Resumen: saldo del mes, ingresos contra egresos y lo que queda del presupuesto (con la marca «Hoy») ----
// o = { today: 'YYYY-MM-DD', canAdd }
function summaryHero(s, c, o) {
    const k = makeKit(c); const { T, esc } = k;
    const title = esc(T('f_month_title', { month: c.monthLabel(s.month) }));
    if (!s.movementCount) { // todavía no hay NADA capturado: una silueta punteada y qué hacer
        const ghost = '<div class="fc-ghost" aria-hidden="true"><i style="height:38%"></i><i style="height:62%"></i><i style="height:48%"></i><i style="height:80%"></i><i style="height:55%"></i><i style="height:70%"></i></div>';
        return k.card(title, `${k.hero(T('f_balance'), 0)}${ghost}<p class="fc-em"><b>${esc(T('fg_empty_title'))}</b> ${esc(T('fg_empty_body'))}</p>${o && o.canAdd ? `<button type="button" class="mi-btn block" data-act="fin-add">${esc(T('fg_empty_btn'))}</button>` : ''}`, 'fc-hc');
    }
    const inc = s.incomeCents; const exp = s.expenseCents; const bal = s.balanceCents; const scale = Math.max(inc, exp);
    const two = `<div class="fc-two">${k.line(`${k.sw('in')}${esc(T('f_income'))}`, esc(c.money(inc)))}${k.track(k.fill(widthPct(inc, scale), 'in'))}${k.line(`${k.sw('out')}${esc(T('f_expense'))}`, esc(c.money(exp)))}${k.track(k.fill(widthPct(exp, scale), 'out'))}</div>`;
    const rate = savedRate(inc, bal);
    const chip = rate !== null ? `<div class="fc-chips"><span class="fc-chip">${ICON.check}${esc(T('fg_kept', { pct: rate }))}</span></div>`
        : (bal < 0 && inc > 0 ? `<div class="fc-chips"><span class="fc-chip warn">${ICON.warn}${esc(T('fg_overspent', { amount: c.money(-bal) }))}</span></div>` : '');
    const none = !inc && !exp ? `<p class="fc-em">${esc(T('fg_month_empty'))}</p>` : '';
    let budget = '';
    if (s.budgetTotalCents > 0) {
        const used = s.budgetTotalCents - s.budgetLeftCents; const usedPct = Math.round(pctOf(used, s.budgetTotalCents)); const left = s.budgetLeftCents;
        const prog = monthProgress(s.month, o && o.today);
        const marks = k.fill(widthPct(used, s.budgetTotalCents), 'out') + (used > s.budgetTotalCents ? '<i class="fc-cap" aria-hidden="true"></i>' : '') + (prog ? k.tick(prog.pct, 'hoy') : '');
        const sub = prog ? T('fg_budget_used_day', { pct: bold(String(usedPct)), mpct: bold(String(Math.round(prog.pct))), day: prog.day, days: prog.days }) : T('fg_budget_used', { pct: bold(String(usedPct)) });
        budget = `<div class="fc-div"></div>${k.line(esc(T(left >= 0 ? 'fg_budget_left' : 'fg_budget_over')), esc(c.money(Math.abs(left))), left < 0 ? 'neg' : '')}${k.track(marks)}<div class="fc-sb">${k.rich(sub)}</div>`;
    }
    return k.card(title, `${k.hero(T('f_balance'), bal)}${two}${chip}${none}${budget}`, 'fc-hc');
}

// ---- 2. Egresos por categoría (con la rayita del tope y lo que se pasó) ----
// o = { all } — «Ver todas las categorías»
function expenseCard(s, c, o) {
    const k = makeKit(c); const { T, esc } = k;
    const title = esc(T('f_by_cat'));
    const split = expenseSplit(s.categories, { all: !!(o && o.all) });
    if (!split.rows.length) return k.card(title, `<p class="mi-muted" style="margin:0">${esc(T('f_no_exp'))}</p>`);
    const scale = Math.max(1, ...split.rows.map((r) => Math.max(r.spentCents, r.budgetCents)), split.rest ? split.rest.cents : 0);
    const anyCap = split.rows.some((r) => r.budgetCents > 0);
    const rows = split.rows.map((r) => {
        const st = budgetStatus(r.spentCents, r.budgetCents); const cap = r.budgetCents;
        const upTo = st === 'over' ? cap : r.spentCents;
        let inner = k.fill(widthPct(upTo, scale), 'out');
        if (st === 'over') inner += `<i class="fc-fl ov" style="left:${k.w(widthPct(cap, scale))}%;width:${k.w(widthPct(r.spentCents - cap, scale))}%"></i>`;
        if (cap > 0) inner += k.tick(widthPct(cap, scale));
        const sub = (st === 'over' ? k.status('bad', T('fg_over', { amount: c.money(r.spentCents - cap) })) : (st === 'near' ? k.status('warn', T('fg_near')) : '')) + (cap > 0 ? `<span class="fc-mu">${esc(T('fg_cap', { amount: c.money(cap) }))}</span>` : '');
        return k.row(esc(c.catName(r.category)), esc(c.money(r.spentCents)), k.track(inner), sub);
    }).join('');
    const rest = split.rest ? k.row(esc(T('fg_rest', { n: split.rest.count })), esc(c.money(split.rest.cents)), k.track(k.fill(widthPct(split.rest.cents, scale), 'mu')), esc(split.rest.categories.map((x) => c.catName(x)).join(', '))) : '';
    const toggle = split.canExpand ? k.link('fin-cats-all', T(o && o.all ? 'fg_cats_less' : 'fg_cats_all')) : '';
    return k.card(title, `${anyCap ? `<p class="fc-lg"><i class="fc-tkm" aria-hidden="true"></i>${esc(T('fg_tope_legend'))}</p>` : ''}${rows}${rest}${toggle}`);
}

// ---- 3. Ingresos por categoría: una barra partida y la lista con su porcentaje ----
function incomeCard(s, c, order) {
    const k = makeKit(c); const { T, esc } = k;
    const title = esc(T('f_inc_by_cat'));
    const seg = incomeSegments(s.earned, order);
    if (!seg.items.length) return k.card(title, `<p class="mi-muted" style="margin:0">${esc(T('f_no_inc'))}</p>`);
    const colors = ['s1', 's2', 's3', 's4', 's5'];
    const aria = seg.items.map((x) => `${c.catName(x.category)} ${pctLabel(x.pct, x.cents)} %`).join(', ');
    const bar = `<div class="fc-seg" role="img" aria-label="${esc(T('fg_inc_aria', { list: aria }))}">${seg.items.map((x, i) => `<i class="${colors[i % colors.length]}" style="flex:${x.cents}"></i>`).join('')}</div>`;
    const list = seg.items.map((x, i) => k.line(`${k.sw(colors[i % colors.length])}${esc(c.catName(x.category))}`, `${esc(c.money(x.cents))}<em>${esc(pctLabel(x.pct, x.cents))} %</em>`)).join('');
    return k.card(title, `${k.line(esc(T('fg_inc_total')), esc(c.money(seg.total)))}${bar}${list}`);
}

// ---- 4. Últimos meses: columnas azules (ingresos) y naranjas (egresos) + una frase + «Ver como tabla» ----
// o = { table } — verdadero cuando la persona pidió la tabla
function trendCard(trend, c, o) {
    if (!trend || !Array.isArray(trend.months) || !trend.months.some((m) => m.hasData)) return '';
    const k = makeKit(c); const { T, esc } = k;
    const months = trend.months; const g = trendGeometry(months); const last = months[months.length - 1];
    const title = esc(T('fg_trend_title', { n: months.length }));
    const first = months[0].month;
    const legend = `<div class="fc-lgd"><span>${k.sw('in')}${esc(T('f_income'))}</span><span>${k.sw('out')}${esc(T('f_expense'))}</span>${g.axis.unit !== 'u' ? `<span class="fc-mu">${esc(T(g.axis.unit === 'M' ? 'fg_trend_unit_m' : 'fg_trend_unit_k'))}</span>` : ''}</div>`;
    let body;
    if (o && o.table) {
        const cell = (m, cents) => (m.hasData ? esc(c.money(cents)) : '—');
        body = `<div class="fc-tw"><table class="fc-table"><caption class="fc-sr">${esc(T('fg_trend_aria', { from: c.monthLabel(first), to: c.monthLabel(last.month) }))}</caption><thead><tr><th scope="col">${esc(T('fg_th_month'))}</th><th scope="col">${esc(T('f_income'))}</th><th scope="col">${esc(T('f_expense'))}</th><th scope="col">${esc(T('fg_th_balance'))}</th></tr></thead><tbody>${months.map((m) => `<tr><th scope="row">${esc(cap1(c.monthName(m.month)))}</th><td>${cell(m, m.incomeCents)}</td><td>${cell(m, m.expenseCents)}</td><td${m.hasData && m.balanceCents < 0 ? ' class="neg"' : ''}>${cell(m, m.balanceCents)}</td></tr>`).join('')}</tbody></table></div>`;
    } else {
        const grid = g.ticks.map((t) => `<line x1="${g.L}" x2="${g.R}" y1="${t.y}" y2="${t.y}" class="${t.pesos === 0 ? 'ax' : 'gr'}"/><text x="${g.L - 6}" y="${round1(t.y + 4)}" class="tx r">${esc(t.pesos === 0 ? '0' : axisLabel(t.pesos, g.axis.unit, c))}</text>`).join('');
        const cols = g.groups.map((gr, i) => {
            const isLast = i === g.groups.length - 1;
            const rect = (col, cls) => (col.h ? `<rect class="${cls}" x="${col.x}" y="${col.y}" width="${col.w}" height="${col.h}" rx="${col.w > 6 ? 3 : 1.5}"/>` : '');
            const lab = isLast && gr.hasData ? `${gr.inc.h ? `<text x="${round1(gr.cx - 2)}" y="${round1(gr.inc.y - 5)}" class="tx e b">${esc(valueLabel(gr.inc.cents / 100, g.axis.unit, c))}</text>` : ''}${gr.exp.h ? `<text x="${round1(gr.cx + 2)}" y="${round1(gr.exp.y - 5)}" class="tx s b">${esc(valueLabel(gr.exp.cents / 100, g.axis.unit, c))}</text>` : ''}` : '';
            return `${rect(gr.inc, 'b-in')}${rect(gr.exp, 'b-out')}${lab}<text x="${gr.cx}" y="${g.B + 17}" class="tx c${isLast ? ' b' : ''}">${esc(cap1(c.monthShort(gr.month)))}</text>`;
        }).join('');
        body = `<svg class="fc-trend${months.length > 8 ? ' dense' : ''}" viewBox="0 0 ${g.W} ${g.H}" role="img" aria-label="${esc(T('fg_trend_aria', { from: c.monthLabel(first), to: c.monthLabel(last.month) }))}">${grid}${cols}</svg>`;
    }
    const f = trendFacts(months); const sentences = [];
    if (f.tightest) {
        if (f.tightestIsLast) sentences.push(T('fg_trend_tight_this', { n: months.length }));
        else sentences.push(T(f.tightest.balanceCents >= 0 ? 'fg_trend_tight' : 'fg_trend_tight_neg', { month: c.monthName(f.tightest.month), amount: c.money(Math.abs(f.tightest.balanceCents)) }));
    }
    if (f.vs) sentences.push(cap1(T(`fg_vs_${f.vs.kind}${o && o.now ? '' : '_p'}`, { month: c.monthName(last.month), prev: c.monthName(f.vs.prev) })));
    const sentence = sentences.length ? `<div class="fc-sb">${esc(sentences.join(' '))}</div>` : '';
    return k.card(title, `${o && o.table ? '' : legend}${body}${sentence}${k.link('fin-trend-table', T(o && o.table ? 'fg_trend_chart' : 'fg_trend_table'))}`);
}

// ---- 5. Mis cuentas: lo disponible hoy y cada cuenta con su barra (la tarjeta en gris: es lo que se debe) ----
function accountsCard(s, c) {
    const k = makeKit(c); const { T, esc } = k;
    const a = s.accounts || { cash: 0, debit: 0, credit: 0 };
    const owe = Math.max(0, -num(a.credit));
    const scale = Math.max(Math.abs(num(a.cash)), Math.abs(num(a.debit)), owe, 1);
    const note = `<p class="fc-nt">${esc(T('f_acc_note'))}</p>`;
    const rows = `${k.row(esc(T('f_acc_cash')), esc(c.money(a.cash)), k.track(k.fill(widthPct(a.cash, scale), 's1')), '', a.cash < 0 ? 'neg' : '')}${k.row(esc(T('f_acc_debit')), esc(c.money(a.debit)), k.track(k.fill(widthPct(a.debit, scale), 's1')), '', a.debit < 0 ? 'neg' : '')}${k.row(`${esc(T('f_acc_credit'))} <em class="fc-mu">${esc(T('f_acc_credit_sub'))}</em>`, esc(c.money(owe)), k.track(k.fill(widthPct(owe, scale), 'mu')), '', owe > 0 ? 'neg' : '')}`;
    if (!s.movementCount) return k.card(esc(T('f_accounts')), `<p class="fc-em">${esc(T('fg_acc_empty'))}</p>${rows}${note}`);
    return k.card(esc(T('f_accounts')), `${k.hero(T('fg_avail'), available(a), { small: true, sub: T('fg_avail_sub') })}${rows}${note}`);
}

// ---- 6. Mi situación (deudas e inversiones): barras que salen del centro, azul lo que tengo y rojo lo que debo ----
function situationCard(pos, c) {
    const k = makeKit(c); const { T, esc } = k;
    const items = [[T('f_d_owed'), num(pos.owedToMeCents)], [T('f_d_inv'), num(pos.investedValueCents)], [T('f_d_owe'), -num(pos.owedCents)]];
    const scale = Math.max(1, ...items.map(([, v]) => Math.abs(v)), Math.abs(num(pos.netCents)));
    const dv = ([name, v], strong) => { const d = divergent(v, scale); const sign = v < 0 ? '−' : (v > 0 ? '+' : ''); return `<div class="fc-dv${strong ? ' sg' : ''}">${k.line(esc(name), `${sign}${esc(c.money(Math.abs(v)))}`, v < 0 ? 'neg' : '')}<div class="fc-dbar" aria-hidden="true"><div class="half l">${d.side === 'l' ? k.fill(d.width, 'crit') : ''}</div><div class="half r">${d.side === 'r' ? k.fill(d.width, 'in') : ''}</div></div></div>`; };
    return k.card(esc(T('f_d_sit')), `${items.map((x) => dv(x)).join('')}<div class="fc-div"></div>${dv([T('f_d_net'), num(pos.netCents)], true)}<p class="fc-nt">${esc(T('f_d_net_hint'))}</p>${k.link('fin-sub', T('f_d_sum_go'), 'debt')}`);
}

// ---- 7. Presupuesto: cuánto queda de todo y, por categoría, una barra contra su propio tope ----
function budgetHero(s, c, o) {
    if (!(s.budgetTotalCents > 0)) return '';
    const k = makeKit(c); const { T, esc } = k;
    const used = s.budgetTotalCents - s.budgetLeftCents; const left = s.budgetLeftCents; const prog = monthProgress(s.month, o && o.today);
    const marks = k.fill(widthPct(used, s.budgetTotalCents), 'out') + (used > s.budgetTotalCents ? '<i class="fc-cap" aria-hidden="true"></i>' : '') + (prog ? k.tick(prog.pct, 'hoy') : '');
    const sub = T('fg_bud_of_total', { total: c.money(s.budgetTotalCents), spent: c.money(used) });
    return k.card(esc(T('f_bud_title')), `${k.hero(T(left >= 0 ? 'fg_bud_left' : 'fg_bud_over_hero'), Math.abs(left), { small: true, sub })}${k.track(marks)}${prog ? `<div class="fc-sb">${k.rich(T('fg_bud_month', { pct: bold(String(Math.round(prog.pct))) }))}</div>` : ''}`, left < 0 ? 'over' : '');
}
// Una fila del Presupuesto. `extra` = botones y formulario de siempre (poner o cambiar el tope), que se conservan tal cual.
function budgetRow(r, c, extra) {
    const k = makeKit(c); const { T, esc } = k;
    const st = budgetStatus(r.spentCents, r.capCents); const name = esc(c.catName(r.category));
    if (st === 'none') return `<div class="fc-rb fin-cat">${k.line(name, esc(c.money(r.spentCents)))}<div class="fc-sb"><span class="fc-mu">${esc(T('f_bud_none', { spent: c.money(r.spentCents) }))}</span></div>${extra || ''}</div>`;
    const p = Math.round(pctOf(r.spentCents, r.capCents));
    const bar = k.track(k.fill(widthPct(r.spentCents, r.capCents), 'out') + (st === 'over' ? '<i class="fc-cap" aria-hidden="true"></i>' : ''));
    const sub = `<span class="fc-mu">${esc(T('fg_bud_row_of', { spent: c.money(r.spentCents), cap: c.money(r.capCents) }))}</span>${st === 'over' ? k.status('bad', T('fg_over', { amount: c.money(r.spentCents - r.capCents) })) : (st === 'near' ? k.status('warn', T('fg_near')) : '')}`;
    return `<div class="fc-rb fin-cat">${k.line(name, `${p} %`)}${bar}<div class="fc-sb">${sub}</div>${extra || ''}</div>`;
}
const budgetLegend = (c) => `<p class="fc-lg"><i class="fc-cp" aria-hidden="true"></i>${c.esc(c.T('fg_bud_cap_legend'))}</p>`;

// ---- 8. Metas: cuánto llevo ahorrado en todas y cada meta con su barra verde-azulada ----
function goalsHero(goals, c) {
    const t = goalsTotals(goals);
    if (t.count < 2) return '';
    const k = makeKit(c); const { T, esc } = k;
    return k.card(esc(T('f_goal_title')), `${k.hero(T('fg_goals_saved'), t.savedCents, { small: true, sub: T('fg_goals_of', { total: c.money(t.targetCents), n: t.count }) })}${k.track(k.fill(t.pct, 's3'))}<div class="fc-sb">${esc(T('fg_goals_pct', { pct: t.pct }))}</div>`);
}
// Una meta. `extra` = botones y formulario de abono de siempre.
function goalRow(g, c, extra) {
    const k = makeKit(c); const { T, esc } = k;
    const p = Math.round(pctOf(g.savedCents, g.targetCents)); const done = p >= 100;
    const left = Math.max(0, g.targetCents - g.savedCents);
    return `<div class="fc-rb fin-cat">${k.line(esc(g.name), done ? k.status('ok', T('f_goal_done')) : `${p} %`)}${k.track(k.fill(widthPct(g.savedCents, g.targetCents), 's3'))}<div class="fc-sb"><span class="fc-mu">${esc(T('fg_goal_of', { saved: c.money(g.savedCents), target: c.money(g.targetCents) }))}</span>${done ? '' : `<span class="fc-mu">${esc(T('fg_goal_left', { amount: c.money(left) }))}</span>`}</div>${extra || ''}</div>`;
}

// ---- 9. Movimientos: el total de arriba, ingresos contra egresos en la misma escala ----
function totalsBars(sums, c) {
    const k = makeKit(c); const { T, esc } = k;
    const inc = num(sums.incomeCents); const exp = num(sums.expenseCents); const scale = Math.max(inc, exp); const net = inc - exp;
    return `<div class="fc-two">${k.line(`${k.sw('in')}${esc(T('f_income'))}`, esc(c.money(inc)))}${k.track(k.fill(widthPct(inc, scale), 'in'))}${k.line(`${k.sw('out')}${esc(T('f_expense'))}`, esc(c.money(exp)))}${k.track(k.fill(widthPct(exp, scale), 'out'))}</div>${k.line(`<strong>${esc(T('f_hist_balance'))}</strong>`, esc(c.money(net)), net < 0 ? 'neg' : '')}`;
}

const api = {
    TOP_CATEGORIES, NEAR_CAP,
    pctOf, widthPct, splitPercents, pctLabel, niceStep, axisScale, axisLabel, valueLabel, trendGeometry, trendFacts, expenseSplit, budgetStatus, monthProgress, savedRate, available, incomeSegments, goalsTotals, budgetOrder, divergent, splitMoney, cap1,
    summaryHero, expenseCard, incomeCard, trendCard, accountsCard, situationCard, budgetHero, budgetRow, budgetLegend, goalsHero, goalRow, totalsBars,
};
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiFinCharts = api;
})();
