// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · Finanzas personales CON GRÁFICOS (Daniel, 2026-12-21: «algo elegante, práctico, entendible, fácil»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiFinCharts (y module.exports para las pruebas de Node). mi-fin.js lo usa para dibujar Análisis (General · En qué gasto · Tengo y debo), las metas y el total de Mis movimientos.
//   · Las funciones de arriba son PURAS (números adentro, números afuera): porcentajes, escala del eje, partir una barra en trozos, la frase del «mes más ajustado»… Se prueban solas.
//   · Las de abajo arman el HTML con lo que reciben (textos ya traducidos, dinero ya formateado, esc() para todo lo que escribió la persona). Todo dibujo es CSS o SVG propio: sin librerías de gráficos.
//   · Regla de oro: NINGÚN gráfico se entiende solo por color o por forma. Cada barra lleva su cifra escrita; los SVG llevan su texto para lector de pantalla y su tabla («Ver como tabla»).
//   · Colores (ver mi-app.css, --fc-*): ingresos AZUL, egresos NARANJA, ahorro VERDE-AZULADO, el ROJO solo para «te pasaste» y deudas (siempre con icono y palabras). Claro y oscuro.
// ---------------------------------------------------------------------------
(function () {
'use strict';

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

// ---- 1. Cuánto queda del periodo (quincena, mes o año): la cifra grande y lo que entró contra lo que salió, en la misma escala ----
function flowBars(incomeCents, expenseCents, c) {
    const k = makeKit(c); const { T, esc } = k;
    const inc = num(incomeCents); const exp = num(expenseCents); const scale = Math.max(inc, exp);
    return `<div class="fc-two">${k.line(`${k.sw('in')}${esc(T('fg_in'))}`, esc(c.money(inc)))}${k.track(k.fill(widthPct(inc, scale), 'in'))}${k.line(`${k.sw('out')}${esc(T('fg_out'))}`, esc(c.money(exp)))}${k.track(k.fill(widthPct(exp, scale), 'out'))}</div>`;
}
// o = { label, incomeCents, expenseCents }
function keptCard(o, c) {
    const k = makeKit(c); const { T, esc } = k;
    const inc = num(o.incomeCents); const exp = num(o.expenseCents); const bal = inc - exp;
    const rate = savedRate(inc, bal);
    const sub = rate !== null ? T('fg_of_income', { pct: rate }) : (bal < 0 && inc > 0 ? T('fg_overspent', { amount: c.money(-bal) }) : '');
    return k.card('', `${k.hero(o.label, bal, { sub })}${flowBars(inc, exp, c)}`, 'fc-hc');
}
// Todavía no hay nada en ese periodo: una silueta punteada y qué hacer. o = { title, body, button }
function emptyCard(o, c) {
    const k = makeKit(c); const { esc } = k;
    const ghost = '<div class="fc-ghost" aria-hidden="true"><i style="height:38%"></i><i style="height:62%"></i><i style="height:48%"></i><i style="height:80%"></i><i style="height:55%"></i><i style="height:70%"></i></div>';
    return k.card('', `${ghost}<p class="fc-em"><b>${esc(o.title)}</b>${o.body ? ` ${esc(o.body)}` : ''}</p>${o.button ? `<button type="button" class="mi-btn block" data-act="fin-sec" data-value="add">${esc(o.button)}</button>` : ''}`, 'fc-hc');
}

// ---- 2. Presupuesto usado en el mes, con la marca de hoy ----
function budgetCard(s, c, o) {
    if (!(s.budgetTotalCents > 0)) return '';
    const k = makeKit(c); const { T, esc } = k;
    const used = s.budgetTotalCents - s.budgetLeftCents; const usedPct = Math.round(pctOf(used, s.budgetTotalCents)); const over = used > s.budgetTotalCents;
    const prog = monthProgress(s.month, o && o.today);
    const marks = k.fill(widthPct(used, s.budgetTotalCents), 'out') + (over ? '<i class="fc-cap" aria-hidden="true"></i>' : '') + (prog ? k.tick(prog.pct, 'hoy') : '');
    const lines = `${over ? k.status('bad', T('fg_over', { amount: c.money(used - s.budgetTotalCents) })) : ''}<span class="fc-mu">${esc(T('fg_bud_of', { spent: c.money(used), total: c.money(s.budgetTotalCents) }))}${prog ? ` · ${esc(T('fg_today_mark', { pct: Math.round(prog.pct) }))}` : ''}</span>`;
    return k.card('', `${k.line(esc(T('fg_bud_used')), `${usedPct} %`)}${k.track(marks)}<div class="fc-sb fc-wrap">${lines}</div>`);
}

// ---- 3. En qué gasto: cada categoría contra SU tope (la barra llena = su tope); sin tope, contra la que más gastó ----
function capRows(categories) {
    return (categories || []).filter((x) => num(x.spentCents) > 0 || num(x.budgetCents) > 0)
        .map((x, i) => ({ category: x.category, spentCents: num(x.spentCents), budgetCents: num(x.budgetCents), idx: i }))
        .sort((a, b) => b.spentCents - a.spentCents || a.idx - b.idx);
}
function capCard(s, c) {
    const k = makeKit(c); const { T, esc } = k;
    const rows = capRows(s.categories);
    if (!rows.length) return k.card('', `<p class="mi-muted" style="margin:0">${esc(T('f_no_exp'))}</p>`);
    const most = Math.max(1, ...rows.map((r) => r.spentCents));
    return k.card('', rows.map((r) => {
        const st = budgetStatus(r.spentCents, r.budgetCents); const cap = r.budgetCents;
        let inner;
        // pasada: la parte hasta el tope en naranja y lo que sobró, con rayas rojas, en la misma barra
        if (st === 'over') inner = `${k.fill(widthPct(cap, r.spentCents), 'out')}<i class="fc-fl ov" style="left:${k.w(widthPct(cap, r.spentCents))}%;width:${k.w(widthPct(r.spentCents - cap, r.spentCents))}%"></i>`;
        else inner = k.fill(widthPct(r.spentCents, cap > 0 ? cap : most), cap > 0 ? 'out' : 'mu');
        const sub = st === 'over' ? k.status('bad', T('fg_over', { amount: c.money(r.spentCents - cap) }))
            : st === 'near' ? k.status('warn', T('fg_near_cap', { amount: c.money(cap) }))
                : cap > 0 || !c.noCap ? `<span class="fc-mu">${esc(cap > 0 ? T('fg_cap', { amount: c.money(cap) }) : T('fg_no_cap'))}</span>` : ''; // en un libro de negocio no hay topes
        return k.row(esc(c.catName(r.category)), esc(c.money(r.spentCents)), k.track(inner), sub);
    }).join(''));
}

// ---- 4. Ingresos por categoría: una barra partida y la lista con su porcentaje ----
function incomeCard(earned, c, order) {
    const k = makeKit(c); const { T, esc } = k;
    const seg = incomeSegments(earned, order);
    if (seg.items.length < 2) return ''; // con una sola fuente no dice nada nuevo: ya está en «Entró»
    const colors = ['s1', 's2', 's3', 's4', 's5'];
    const aria = seg.items.map((x) => `${c.catName(x.category)} ${pctLabel(x.pct, x.cents)} %`).join(', ');
    const bar = `<div class="fc-seg" role="img" aria-label="${esc(T('fg_inc_aria', { list: aria }))}">${seg.items.map((x, i) => `<i class="${colors[i % colors.length]}" style="flex:${x.cents}"></i>`).join('')}</div>`;
    const list = seg.items.map((x, i) => k.line(`${k.sw(colors[i % colors.length])}${esc(c.catName(x.category))}`, `${esc(c.money(x.cents))}<em>${esc(pctLabel(x.pct, x.cents))} %</em>`)).join('');
    return k.card(esc(T('f_inc_by_cat')), `${bar}${list}`);
}

// ---- 5. Meses: columnas azules (entró) y naranjas (salió) + «el mes más ajustado» + «Ver como tabla» ----
// o = { table, title }
function trendCard(trend, c, o) {
    if (!trend || !Array.isArray(trend.months) || !trend.months.some((m) => m.hasData)) return '';
    const k = makeKit(c); const { T, esc } = k;
    const months = trend.months; const g = trendGeometry(months); const last = months[months.length - 1];
    const title = esc((o && o.title) || T('fg_trend_title', { n: months.length }));
    const first = months[0].month;
    const legend = `<div class="fc-lgd"><span>${k.sw('in')}${esc(T('fg_in'))}</span><span>${k.sw('out')}${esc(T('fg_out'))}</span>${g.axis.unit !== 'u' ? `<span class="fc-mu">${esc(T(g.axis.unit === 'M' ? 'fg_trend_unit_m' : 'fg_trend_unit_k'))}</span>` : ''}</div>`;
    let body;
    if (o && o.table) {
        const cell = (m, cents) => (m.hasData ? esc(c.money(cents)) : '—');
        body = `<div class="fc-tw"><table class="fc-table"><caption class="fc-sr">${esc(T('fg_trend_aria', { from: c.monthLabel(first), to: c.monthLabel(last.month) }))}</caption><thead><tr><th scope="col">${esc(T('fg_th_month'))}</th><th scope="col">${esc(T('fg_in'))}</th><th scope="col">${esc(T('fg_out'))}</th><th scope="col">${esc(T('fg_th_balance'))}</th></tr></thead><tbody>${months.map((m) => `<tr><th scope="row">${esc(cap1(c.monthName(m.month)))}</th><td>${cell(m, m.incomeCents)}</td><td>${cell(m, m.expenseCents)}</td><td${m.hasData && m.balanceCents < 0 ? ' class="neg"' : ''}>${cell(m, m.balanceCents)}</td></tr>`).join('')}</tbody></table></div>`;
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
    const f = trendFacts(months); let sentence = '';
    if (f.tightest) sentence = `<div class="fc-sb">${esc(T(f.tightest.balanceCents >= 0 ? 'fg_trend_tight' : 'fg_trend_tight_neg', { month: c.monthName(f.tightest.month), amount: c.money(Math.abs(f.tightest.balanceCents)) }))}</div>`;
    return k.card(title, `${o && o.table ? '' : legend}${body}${sentence}${k.link('fin-trend-table', T(o && o.table ? 'fg_trend_chart' : 'fg_trend_table'))}`);
}

// ---- 6. Tengo y debo: lo disponible hoy, lo que está abierto con otras personas e instituciones, y las metas ----
function haveCard(s, c) {
    const k = makeKit(c); const { T, esc } = k;
    const a = s.accounts || { cash: 0, debit: 0, credit: 0 };
    const owe = Math.max(0, -num(a.credit)); const favor = Math.max(0, num(a.credit)); // a la tarjeta también le puede quedar saldo a favor
    const money = (v) => `${v < 0 ? '−' : ''}${c.money(Math.abs(v))}`;
    const card = favor > 0 ? k.line(esc(T('fg_credit_favor')), esc(c.money(favor))) : k.line(esc(T('fg_credit_owe')), esc(money(-owe)), owe > 0 ? 'neg' : '');
    return k.card('', `${k.hero(T('fg_avail'), available(a))}${k.line(esc(T('f_acc_cash')), esc(money(num(a.cash))), a.cash < 0 ? 'neg' : '')}${k.line(esc(T('f_acc_debit')), esc(money(num(a.debit))), a.debit < 0 ? 'neg' : '')}${card}<p class="fc-nt">${esc(T('fg_acc_note'))}</p>`);
}
function owedCard(pos, c) {
    const count = pos && pos.counts ? Object.values(pos.counts).reduce((x, y) => x + y, 0) : 0;
    if (!count) return '';
    const k = makeKit(c); const { T, esc } = k;
    const net = num(pos.netCents);
    return k.card('', `${k.line(esc(T('fg_inv_now')), esc(c.money(num(pos.investedValueCents))))}${k.line(esc(T('f_d_owed')), esc(c.money(num(pos.owedToMeCents))))}${k.line(esc(T('f_d_owe')), esc(`${pos.owedCents > 0 ? '−' : ''}${c.money(num(pos.owedCents))}`), pos.owedCents > 0 ? 'neg' : '')}<div class="fc-div"></div>${k.line(`<strong>${esc(T('f_d_net'))}</strong>`, esc(`${net < 0 ? '−' : ''}${c.money(Math.abs(net))}`), net < 0 ? 'neg' : '')}<p class="fc-nt">${esc(T('f_d_net_hint'))}</p>`);
}
function goalsCard(goals, c) {
    if (!goals || !goals.length) return '';
    const k = makeKit(c);
    return k.card('', goals.map((g) => goalRow(g, c, '', true)).join(''));
}
// Una meta. `extra` = botones de la pantalla; `short` = en Análisis, con «Meta:» delante
function goalRow(g, c, extra, short) {
    const k = makeKit(c); const { T, esc } = k;
    const p = Math.round(pctOf(g.savedCents, g.targetCents)); const done = p >= 100;
    return `<div class="fc-rb fin-cat">${k.line(esc(short ? T('fg_goal_name', { name: g.name }) : g.name), done ? k.status('ok', T('f_goal_done')) : `${p} %`)}${k.track(k.fill(widthPct(g.savedCents, g.targetCents), 's3'))}<div class="fc-sb"><span class="fc-mu">${esc(T('fg_goal_of', { saved: c.money(g.savedCents), target: c.money(g.targetCents) }))}</span></div>${extra || ''}</div>`;
}

const api = {
    NEAR_CAP,
    pctOf, widthPct, splitPercents, pctLabel, niceStep, axisScale, axisLabel, valueLabel, trendGeometry, trendFacts, budgetStatus, monthProgress, savedRate, available, incomeSegments, splitMoney, cap1, capRows,
    flowBars, keptCard, emptyCard, budgetCard, capCard, incomeCard, trendCard, haveCard, owedCard, goalsCard, goalRow,
};
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiFinCharts = api;
})();
