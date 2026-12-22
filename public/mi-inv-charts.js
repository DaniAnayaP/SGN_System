// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «gráficos de inicio ... entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiInvCharts (y module.exports para las pruebas de Node). mi-inv.js lo arma con lo que necesita (textos, API, pintado) y lo usa en lugar del Resumen de siempre.
//   · Las funciones de arriba son PURAS (números adentro, números afuera): porcentajes que suman 100, top + «Otras», la escala del eje, el importe compacto, la frase de los meses, el periodo en letras. Se prueban solas.
//   · Las de abajo arman el HTML con lo que reciben (textos ya traducidos con T(), dinero ya formateado, esc() para todo lo que escribió la persona o vino del servidor). Todo dibujo es CSS o SVG propio: sin librerías.
//   · Regla de oro (la misma de Finanzas): NINGÚN gráfico se entiende solo por color o por forma. Cada barra lleva su cifra escrita; lo que necesita atención lleva icono Y palabra; los SVG llevan su texto y su «Ver como tabla».
//   · Colores (mi-inv-charts.css, --ic-*): facturado VERDE-AZULADO, por pedir AZUL, lo que necesita atención ROJO rayado, sin factura GRIS. El rojo solo sale en lo que requiere atención. Claro y oscuro.
//   · Los datos vienen de UNA lectura: GET /api/public/mi/inv/overview?period=… (endInvoicesChartsRoutes.js). El anillo y lo que se vence son de HOY y de todo lo capturado; el periodo (este mes · 3 meses · año) solo
//     mueve «Por categoría», «Dónde más he gastado» y «Costo por proyecto». Los PROYECTOS todavía no existen: mientras `projects` venga vacío ese bloque no se dibuja.
//   · «Indagar»: tocar una cifra o una barra lleva a la lista de «Mis gastos» ya filtrada (callback goList de mi-inv.js). Los negocios se abren en «Negocios» SOLO si esa pantalla está enchufada (callbacks bizOpen / bizList).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const CATEGORIES = ['food', 'transport', 'fuel', 'health', 'education', 'home', 'services', 'clothes', 'fun', 'work', 'other'];
const TOP_CATEGORIES = 5;   // categorías que se ven; las demás se juntan en «Otras» (si sobra una sola, se ve completa)
const TOP_PLACES = 6;       // negocios que se ven; el resto queda en «Ver como tabla»
const TOP_PROJECTS = 5;
const PERIODS = ['month', '3m', 'year'];
const TRAMOS = ['overdue', 'd3', 'd7', 'd15', 'd30', 'later'];
const BOLD_ON = '\u0002'; const BOLD_OFF = '\u0003';

const TXT = {
    es: {
        ic_how: 'Cómo vas', ic_ring_aria: '{p} por ciento de lo capturado ya está facturado', ic_ring_word: 'facturado', ic_ring_none: 'sin avance', ic_to_bill: 'Por facturar', ic_incl_overdue: 'Incluye {amount} vencidos', ic_already: 'Ya facturado: {amount}',
        ic_allgood: 'Todo al día: no tienes gastos por pedir ni vencidos.', ic_tap_tiles: 'Toca una cifra para ver esos gastos', ic_no_inv_one: '{n} gasto marcado «Sin factura» ({amount}): no cuenta en el avance.', ic_no_inv_many: '{n} gastos marcados «Sin factura» ({amount}): no cuentan en el avance.',
        ic_n_one: '{n} gasto', ic_n_many: '{n} gastos', ic_none: 'Ninguno', ic_empty_title: 'Aquí verás cómo vas con tus facturas.', ic_empty_body: 'Captura tu primer gasto y este resumen se arma solo: cuánto te falta pedir, qué se vence y cuánto ya te facturaron.',
        ic_err_period: 'No pude cargar ese periodo. Revisa tu conexión e inténtalo otra vez.', ic_empty_nothing: 'Aún no hay nada que graficar.', ic_empty_btn: '＋ Capturar mi primer gasto', ic_loading: 'Cargando tus gráficos',
        ic_soon_title: 'Se vencen pronto', ic_soon_sub: 'Lo que aún no te facturan, por los días que te quedan para pedirlo', ic_tap_bars: 'Toca una barra para ver esos gastos',
        ic_tr_overdue: 'Vencidos', ic_tr_d3: 'Hasta 3 días', ic_tr_d7: '4 a 7 días', ic_tr_d15: '8 a 15 días', ic_tr_d30: '16 a 30 días', ic_tr_later: 'Más de 30 o sin límite',
        ic_per_h: 'En qué y dónde gasto', ic_per_label: 'Periodo', ic_per_month: 'Este mes', ic_per_3m: '3 meses', ic_per_year: 'Año',
        ic_per_note: 'Vale para «Por categoría», «Dónde más he gastado» y «Costo por proyecto». Lo pendiente y lo que se vence siempre es de hoy.', ic_range_ab: 'de {a} a {b}', ic_range_year: 'enero a diciembre de {y}', ic_no_period: 'No hay gastos en este periodo. Prueba con otro.',
        ic_cat_title: 'Por categoría', ic_cat_note: 'Cuenta todo lo capturado en el periodo, esté o no facturado.', ic_others: 'Otras', ic_others_n: '{n} categorías',
        ic_where_spent: 'Dónde más he gastado', ic_where_pending: 'Dónde tienes más pendiente', ic_sw_label: 'Qué ver', ic_sw_spent: 'Gastado', ic_sw_pending: 'Pendiente', ic_pending_sub: 'Lo que aún falta facturar, por negocio · siempre de hoy',
        ic_pending_none: 'No tienes nada pendiente por negocio. Todo al día.', ic_pct_total: '{p} % del total', ic_more_one: 'Y {n} negocio más', ic_more_many: 'Y {n} negocios más', ic_tap_biz: 'Toca un negocio para abrirlo en Negocios', ic_all_biz: 'Ver todos mis negocios',
        ic_late_one: '{n} vencido', ic_late_many: '{n} vencidos',
        ic_proj_title: 'Costo por proyecto', ic_proj_invite: 'Aún no tienes proyectos: créalos para ver cuánto cuesta cada uno.', ic_proj_period: 'Del periodo ({p})', ic_proj_whole: 'Todo el proyecto', ic_proj_whole_note: 'Desde que empezó cada proyecto',
        ic_proj_companies: 'Cada proyecto es de una empresa (Nómina o Consultoría). Toca una para ver solo sus proyectos.', ic_proj_all_co: 'Todas las empresas', ic_proj_payroll: 'Nómina', ic_proj_consulting: 'Consultoría', ic_proj_business: 'Mi negocio', ic_proj_need: '{amount} necesita atención',
        ic_proj_none_period: 'Ningún proyecto tuvo gastos en este periodo. Prueba con «Todo el proyecto» u otro periodo.', ic_proj_tap: 'Toca un proyecto para abrirlo', ic_proj_all: 'Ver todos mis proyectos', ic_proj_more_one: 'Y {n} proyecto más', ic_proj_more_many: 'Y {n} proyectos más', ic_proj_co_label: 'Empresa',
        ic_lg_inv: 'Facturado', ic_lg_pp: 'Por pedir', ic_lg_at: 'Necesita atención', ic_lg_sf: 'Sin factura',
        ic_trend_title: 'Últimos 6 meses', ic_trend_sub: 'Lo que compraste cada mes · cifras en pesos', ic_trend_aria: 'Lo que compraste cada mes, por estado de su factura. {list}', ic_lg_inv_m: 'Facturados', ic_lg_at_m: 'Necesitan atención',
        ic_ph_full: 'Todo lo que compraste en los últimos 6 meses ya está {b}facturado{/b}.', ic_ph_cmp: '{m} va {b}{w}{/b} que {pm}: {b}{p} %{/b} ya facturado contra {q} %.', ic_ph_only_now: 'Este mes llevas {b}{p} %{/b} facturado.', ic_ph_only: '{m}: {b}{p} %{/b} ya facturado.',
        ic_w_better: 'mejor', ic_w_worse: 'más atrasado', ic_w_same: 'igual',
        ic_table_show: 'Ver como tabla', ic_table_hide: 'Ocultar la tabla', ic_th_month: 'Mes', ic_th_inv: 'Facturados', ic_th_pp: 'Por pedir', ic_th_at: 'Necesitan atención', ic_th_sf: 'Sin factura', ic_th_cat: 'Categoría', ic_th_n: 'Gastos', ic_th_amount: 'Importe', ic_th_pct: '%',
        ic_th_biz: 'Negocio', ic_th_tobill: 'Por facturar', ic_th_proj: 'Proyecto', ic_th_total: 'Total', ic_th_att: 'Atención', ic_att_note: 'Necesitan atención = Vencidos + Con problema. Los importes son por fecha de compra.', ic_tobill_note: 'Por facturar = por pedir + vencido.',
        ic_rest_biz: 'Otros {n} negocios', ic_att_note_proj: 'Necesita atención = Vencidos + Con problema.', ic_all_time: 'Todo',
        // Modo ayuda (mi-help.js los enlaza por su data-act: BY_ACT['inv-ic-…'] = 'inv_ic_…')
        m_inv_ic_go: 'Muestra abajo, en «Mis gastos», los gastos de esta cifra.', m_inv_ic_go_e: 'Tocas «Vencidos» y ves cuáles son.',
        m_inv_ic_days: 'Muestra los gastos que se vencen en ese tramo de días.', m_inv_ic_days_e: 'Tocas «Hasta 3 días» y ves qué pedir primero.',
        m_inv_ic_period: 'Cambia el periodo de «Por categoría», «Dónde más he gastado» y «Costo por proyecto»: este mes, 3 meses o el año.', m_inv_ic_period_e: 'Quieres ver en qué gastaste en todo el año.',
        m_inv_ic_places: 'Cambia entre lo que más has gastado y lo que tienes pendiente por facturar, por negocio.', m_inv_ic_places_e: 'Ver en qué negocios te falta pedir facturas.',
        m_inv_ic_whole: 'Cambia entre los gastos del periodo y todo el proyecto desde que empezó.', m_inv_ic_whole_e: 'Ver cuánto ha costado un proyecto en total.',
        m_inv_ic_company: 'Muestra solo los proyectos de una empresa.', m_inv_ic_company_e: 'Solo los de tu empresa de Nómina.',
        m_inv_ic_table: 'Muestra u oculta las mismas cifras del gráfico en una tabla.', m_inv_ic_table_e: 'Para leer cada importe con calma.',
        m_inv_ic_biz: 'Abre ese negocio en «Negocios».', m_inv_ic_biz_e: 'Tocas una cafetería para ver sus datos.', m_inv_ic_biz_all: 'Abre la lista de todos tus negocios.', m_inv_ic_biz_all_e: 'Buscar un negocio que no sale entre los primeros.',
        m_inv_ic_proj: 'Abre ese proyecto.', m_inv_ic_proj_e: 'Ver los gastos de un proyecto.', m_inv_ic_proj_all: 'Abre la lista de todos tus proyectos.', m_inv_ic_proj_all_e: 'Ver los proyectos que no salen entre los primeros.',
    },
    en: {
        ic_how: 'How you are doing', ic_ring_aria: '{p} percent of what you entered is already invoiced', ic_ring_word: 'invoiced', ic_ring_none: 'no progress', ic_to_bill: 'Still to invoice', ic_incl_overdue: 'Includes {amount} overdue', ic_already: 'Already invoiced: {amount}',
        ic_allgood: 'All up to date: nothing to request and nothing overdue.', ic_tap_tiles: 'Tap a figure to see those expenses', ic_no_inv_one: '{n} expense marked “No invoice” ({amount}): it does not count in the progress.', ic_no_inv_many: '{n} expenses marked “No invoice” ({amount}): they do not count in the progress.',
        ic_n_one: '{n} expense', ic_n_many: '{n} expenses', ic_none: 'None', ic_empty_title: 'Here you will see how you are doing with your invoices.', ic_empty_body: 'Enter your first expense and this summary builds itself: how much is left to request, what is about to expire and how much is already invoiced.',
        ic_err_period: 'I could not load that period. Check your connection and try again.', ic_empty_nothing: 'There is nothing to chart yet.', ic_empty_btn: '＋ Enter my first expense', ic_loading: 'Loading your charts',
        ic_soon_title: 'Expiring soon', ic_soon_sub: 'What is not invoiced yet, by the days you have left to request it', ic_tap_bars: 'Tap a bar to see those expenses',
        ic_tr_overdue: 'Overdue', ic_tr_d3: 'Up to 3 days', ic_tr_d7: '4 to 7 days', ic_tr_d15: '8 to 15 days', ic_tr_d30: '16 to 30 days', ic_tr_later: 'More than 30 or no limit',
        ic_per_h: 'What and where I spend', ic_per_label: 'Period', ic_per_month: 'This month', ic_per_3m: '3 months', ic_per_year: 'Year',
        ic_per_note: 'It applies to “By category”, “Where I spent the most” and “Cost per project”. What is pending and what is about to expire is always as of today.', ic_range_ab: '{a} to {b}', ic_range_year: 'January to December {y}', ic_no_period: 'There are no expenses in this period. Try another one.',
        ic_cat_title: 'By category', ic_cat_note: 'Counts everything you entered in the period, invoiced or not.', ic_others: 'Others', ic_others_n: '{n} categories',
        ic_where_spent: 'Where I spent the most', ic_where_pending: 'Where you have the most pending', ic_sw_label: 'What to see', ic_sw_spent: 'Spent', ic_sw_pending: 'Pending', ic_pending_sub: 'What is still to invoice, by merchant · always as of today',
        ic_pending_none: 'You have nothing pending by merchant. All up to date.', ic_pct_total: '{p} % of the total', ic_more_one: 'And {n} more merchant', ic_more_many: 'And {n} more merchants', ic_tap_biz: 'Tap a merchant to open it in Merchants', ic_all_biz: 'See all my merchants',
        ic_late_one: '{n} overdue', ic_late_many: '{n} overdue',
        ic_proj_title: 'Cost per project', ic_proj_invite: 'You have no projects yet: create them to see what each one costs.', ic_proj_period: 'Of the period ({p})', ic_proj_whole: 'Whole project', ic_proj_whole_note: 'Since each project started',
        ic_proj_companies: 'Each project belongs to a company (Payroll or Consulting). Tap one to see only its projects.', ic_proj_all_co: 'All companies', ic_proj_payroll: 'Payroll', ic_proj_consulting: 'Consulting', ic_proj_business: 'My business', ic_proj_need: '{amount} needs attention',
        ic_proj_none_period: 'No project had expenses in this period. Try “Whole project” or another period.', ic_proj_tap: 'Tap a project to open it', ic_proj_all: 'See all my projects', ic_proj_more_one: 'And {n} more project', ic_proj_more_many: 'And {n} more projects', ic_proj_co_label: 'Company',
        ic_lg_inv: 'Invoiced', ic_lg_pp: 'To request', ic_lg_at: 'Needs attention', ic_lg_sf: 'No invoice',
        ic_trend_title: 'Last 6 months', ic_trend_sub: 'What you bought each month · figures in pesos', ic_trend_aria: 'What you bought each month, by the status of its invoice. {list}', ic_lg_inv_m: 'Invoiced', ic_lg_at_m: 'Need attention',
        ic_ph_full: 'Everything you bought in the last 6 months is already {b}invoiced{/b}.', ic_ph_cmp: '{m} is {b}{w}{/b} than {pm}: {b}{p} %{/b} already invoiced against {q} %.', ic_ph_only_now: 'This month you are at {b}{p} %{/b} invoiced.', ic_ph_only: '{m}: {b}{p} %{/b} already invoiced.',
        ic_w_better: 'better', ic_w_worse: 'more behind', ic_w_same: 'the same',
        ic_table_show: 'View as a table', ic_table_hide: 'Hide the table', ic_th_month: 'Month', ic_th_inv: 'Invoiced', ic_th_pp: 'To request', ic_th_at: 'Need attention', ic_th_sf: 'No invoice', ic_th_cat: 'Category', ic_th_n: 'Expenses', ic_th_amount: 'Amount', ic_th_pct: '%',
        ic_th_biz: 'Merchant', ic_th_tobill: 'To invoice', ic_th_proj: 'Project', ic_th_total: 'Total', ic_th_att: 'Attention', ic_att_note: 'Need attention = Overdue + Problem. Amounts are by purchase date.', ic_tobill_note: 'To invoice = to request + overdue.',
        ic_rest_biz: 'Other {n} merchants', ic_att_note_proj: 'Needs attention = Overdue + Problem.', ic_all_time: 'All',
        // Help mode (mi-help.js links them by data-act: BY_ACT['inv-ic-…'] = 'inv_ic_…')
        m_inv_ic_go: 'Shows below, in “My expenses”, the expenses behind this figure.', m_inv_ic_go_e: 'You tap “Overdue” and see which ones they are.',
        m_inv_ic_days: 'Shows the expenses that expire in that range of days.', m_inv_ic_days_e: 'You tap “Up to 3 days” and see what to request first.',
        m_inv_ic_period: 'Changes the period of “By category”, “Where I spent the most” and “Cost per project”: this month, 3 months or the year.', m_inv_ic_period_e: 'You want to see what you spent on during the whole year.',
        m_inv_ic_places: 'Switches between where you spent the most and what is still pending to invoice, by merchant.', m_inv_ic_places_e: 'See which merchants still owe you invoices.',
        m_inv_ic_whole: 'Switches between the expenses of the period and the whole project since it started.', m_inv_ic_whole_e: 'See what a project has cost in total.',
        m_inv_ic_company: 'Shows only the projects of one company.', m_inv_ic_company_e: 'Only those of your Payroll company.',
        m_inv_ic_table: 'Shows or hides the same figures of the chart as a table.', m_inv_ic_table_e: 'To read each amount calmly.',
        m_inv_ic_biz: 'Opens that merchant in “Merchants”.', m_inv_ic_biz_e: 'You tap a coffee shop to see its details.', m_inv_ic_biz_all: 'Opens the list of all your merchants.', m_inv_ic_biz_all_e: 'Find a merchant that is not among the first ones.',
        m_inv_ic_proj: 'Opens that project.', m_inv_ic_proj_e: 'See the expenses of a project.', m_inv_ic_proj_all: 'Opens the list of all your projects.', m_inv_ic_proj_all_e: 'See the projects that are not among the first ones.',
    },
};

// ---------------------------------------------------------------- piezas puras
const num = (n) => (Number.isFinite(n) ? n : 0);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, num(n)));
const round1 = (n) => Math.round(num(n) * 10) / 10;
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
// «<1» cuando hay algo pero redondea a cero
const pctLabel = (p, cents) => (p === 0 && num(cents) > 0 ? '<1' : String(p));
// ancho de una barra dentro de su pista (0 a 100, un decimal); lo que existe nunca se ve más angosto que `min`
const barWidth = (value, max, min) => (num(value) > 0 && num(max) > 0 ? round1(clamp(Math.max(min || 0, value / max * 100), 0, 100)) : 0);
// Importe compacto en pesos (en centavos adentro): «$8,430» · «$12.4 mil» · «$1.2 M» (en inglés «$12.4K» · «$1.2M»)
// El símbolo del peso como lo escribe el resto de Facturas en ese idioma («$» en español de México, «MX$» en inglés), para que el inicio y la lista no se contradigan
function pesoSign(en, locale) {
    try { const p = new Intl.NumberFormat(locale || (en ? 'en-US' : 'es-MX'), { style: 'currency', currency: 'MXN' }).formatToParts(1).find((x) => x.type === 'currency'); return p ? p.value : '$'; } catch { return '$'; }
}
function compactMoney(cents, lang, locale) {
    const pesos = Math.abs(num(cents)) / 100; const sign = num(cents) < 0 ? '-' : ''; const en = lang === 'en'; const $ = pesoSign(en, locale);
    const f1 = (n) => String(round1(n)).replace(/\.0$/, '');
    if (pesos >= 1e6) return `${sign}${$}${f1(pesos / 1e6)}${en ? 'M' : ' M'}`;
    if (pesos >= 1e4) return `${sign}${$}${f1(pesos / 1e3)}${en ? 'K' : ' mil'}`;
    let body; try { body = new Intl.NumberFormat(locale || (en ? 'en-US' : 'es-MX'), { maximumFractionDigits: 0 }).format(Math.round(pesos)); } catch { body = String(Math.round(pesos)); }
    return `${sign}${$}${body}`;
}
// Categorías: las TOP_CATEGORIES mayores y «Otras» (solo si sobran 2 o más; si sobra 1 se ve completa). Los porcentajes se reparten UNA vez entre todas (suman 100) y «Otras» suma los de las suyas.
function categoryRows(rows, keep) {
    const k = keep || TOP_CATEGORIES;
    const list = rows.map((r) => ({ key: CATEGORIES.includes(r.key) ? r.key : 'other', n: num(r.n), cents: num(r.cents) }));
    // si el servidor trajo claves raras se juntan en «other» (no se pierde importe)
    const merged = []; const idx = new Map();
    list.forEach((r) => { if (idx.has(r.key)) { const t = merged[idx.get(r.key)]; t.n += r.n; t.cents += r.cents; } else { idx.set(r.key, merged.length); merged.push({ ...r }); } });
    merged.sort((a, b) => b.cents - a.cents || b.n - a.n);
    const pcts = splitPercents(merged.map((r) => r.cents));
    const all = merged.map((r, i) => ({ ...r, pct: pcts[i] }));
    if (all.length <= k + 1) return { shown: all, all, others: null };
    const rest = all.slice(k);
    const others = { key: '_others', n: rest.reduce((a, r) => a + r.n, 0), cents: rest.reduce((a, r) => a + r.cents, 0), pct: rest.reduce((a, r) => a + r.pct, 0), count: rest.length };
    return { shown: [...all.slice(0, k), others], all, others };
}
// Negocios: los TOP_PLACES mayores; porcentajes repartidos entre TODOS los que llegan (+ el resto sin nombre) para que lo que se ve y la tabla digan lo mismo
function placeRows(block) {
    const rows = (block && block.rows) || []; const rest = (block && block.rest) || { count: 0, n: 0, cents: 0 };
    const pcts = splitPercents([...rows.map((r) => r.cents), Math.max(0, rest.cents)]);
    const all = rows.map((r, i) => ({ ...r, pct: pcts[i] }));
    return { shown: all.slice(0, TOP_PLACES), all, rest: { ...rest, pct: pcts[rows.length] }, moreCount: Math.max(0, num(block && block.placeCount) - TOP_PLACES) };
}
// Eje del gráfico de meses (en pesos): un paso «redondo» (1, 2, 2.5, 5 × 10^n) con a lo sumo 4 rayitas; termina en la rayita que cubre el dato más grande
function trendScale(maxCents) {
    const max = Math.max(num(maxCents) / 100, 1);
    const mag = 10 ** Math.floor(Math.log10(max / 3));
    let step = 10 * mag; for (const s of [1, 2, 2.5, 5, 10]) { if (max / (s * mag) <= 4) { step = s * mag; break; } }
    const top = Math.max(step, Math.ceil(max / step - 1e-9) * step);
    const ticks = []; for (let v = 0; v <= top + 1e-6; v += step) ticks.push(Math.round(v * 100) / 100);
    return { step, top, ticks };
}
const tickLabel = (v, lang) => { const en = lang === 'en'; if (v === 0) return '0'; if (v >= 1e6) return `${round1(v / 1e6)}${en ? 'M' : ' M'}`; if (v >= 1000) return `${round1(v / 1000)}${en ? 'K' : ' mil'}`; return String(Math.round(v)); };
// Lo que dice la frase bajo el gráfico de meses: { kind: 'full' | 'cmp' | 'only', ... } o null si no hay de qué hablar. Usa solo los meses que tienen algo capturado (pct no nulo).
function trendFacts(months, todayKey) {
    const withData = (months || []).filter((m) => m && m.pct !== null && m.pct !== undefined);
    if (!withData.length) return null;
    if (withData.every((m) => m.pct === 100)) return { kind: 'full', n: withData.length };
    const cur = withData[withData.length - 1]; const prev = withData[withData.length - 2];
    if (cur && prev) return { kind: 'cmp', cur, prev, rel: cur.pct > prev.pct ? 'better' : cur.pct < prev.pct ? 'worse' : 'same' };
    return { kind: 'only', cur, now: cur.key === todayKey };
}
// Los tramos con su barra: la más grande es el 100 % (nunca menos de 4 % si hay algo); lo vencido va aparte (rayado)
function tramoRows(tramos) {
    const list = TRAMOS.map((id) => { const t = (tramos || []).find((x) => x && x.id === id) || { n: 0, cents: 0 }; return { id, n: num(t.n), cents: num(t.cents) }; });
    const max = Math.max(...list.map((t) => t.cents), 0);
    return list.map((t) => ({ ...t, width: t.n ? barWidth(t.cents, max, 4) : 0 }));
}
// El periodo en letras: «diciembre de 2026» · «de octubre a diciembre de 2026» · «enero a diciembre de 2026»
function rangeLabel(period, range, T, locale) {
    if (!range || !/^\d{4}-\d{2}-\d{2}$/.test(range.from || '') || !/^\d{4}-\d{2}-\d{2}$/.test(range.to || '')) return '';
    const dt = (d) => { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd)); };
    const fmt = (d, withYear) => dt(d).toLocaleDateString(locale, withYear ? { month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'long', timeZone: 'UTC' });
    if (period === 'year') return T('ic_range_year', { y: range.from.slice(0, 4) });
    if (period === '3m') return T('ic_range_ab', { a: fmt(range.from, range.from.slice(0, 4) !== range.to.slice(0, 4)), b: fmt(range.to, true) });
    return fmt(range.from, true);
}
const shortMonth = (key, locale) => { const [y, m] = key.split('-').map(Number); const s = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' }).replace(/\.$/, ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const longMonth = (key, locale) => { const [y, m] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, { month: 'long', timeZone: 'UTC' }); };

// ---------------------------------------------------------------- iconos (los de la maqueta)
const IC = {
    prev: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    warn: '<path d="M12 4 3 20h18z"/><path d="M12 10v4.5M12 17.4v.1"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>', hourglass: '<path d="M6 3h12M6 21h12M7 3v3.5a5 5 0 0 0 2 4L12 12l-3 1.5a5 5 0 0 0-2 4V21M17 3v3.5a5 5 0 0 1-2 4L12 12l3 1.5a5 5 0 0 1 2 4V21"/>', ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
};
const ic = (name, cls) => `<svg class="ic-i${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[name]}</svg>`;

// ---------------------------------------------------------------- el módulo que usa mi-inv.js
// C = { money(cents), canAdd(), goList(filter, sort), soonRows(), bizOpen(ref, name) | null, bizList() | null, projOpen(id) | null, projList() | null }
function MiInvCharts(H, C) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const ST = { period: 'month', places: 'spent', whole: false, company: '', open: {}, data: null, error: false, periodErr: false, busy: false, seq: 0 };
    const lang = () => H.lang(); const loc = () => H.locale();
    const cm = (cents) => compactMoney(cents, lang(), loc());
    // la cifra grande lleva centavos hasta $99,999.99; de ahí en adelante va compacta («$1.2 M») para que no se parta en dos renglones
    const big = (cents) => (Math.abs(cents) < 10000000 ? C.money(cents) : cm(cents));
    const nTxt = (n) => T(n === 1 ? 'ic_n_one' : 'ic_n_many', { n });
    const bold = (s) => esc(s).split(BOLD_ON).join('<b>').split(BOLD_OFF).join('</b>');
    // las frases con {b}...{/b} (negritas) se arman con marcas y se escapan al final
    const withBold = (key, params) => bold(T(key, { ...params, b: BOLD_ON, '/b': BOLD_OFF }).replace(/\{\/b\}/g, BOLD_OFF).replace(/\{b\}/g, BOLD_ON));

    // ---- piezas de dibujo
    const card = (title, body, cls, id) => `<section class="mi-card ic-card${cls ? ` ${cls}` : ''}"${id ? ` id="${id}"` : ''}${ST.busy ? ' aria-busy="true"' : ''}>${title ? `<h2>${esc(title)}</h2>` : ''}${body}</section>`;
    const bar = (width, cls) => `<div class="ic-tr" aria-hidden="true"><i class="ic-fl ${cls}" style="width:${width}%"></i></div>`;
    const sw = (cls) => `<i class="ic-sw ${cls}" aria-hidden="true"></i>`;
    const hint = (text) => `<p class="ic-hint">${ic('down', 'ic-ni')}${esc(text)}</p>`;
    const seg = (act, label, items, on) => `<div class="ic-seg" role="group" aria-label="${esc(label)}">${items.map(([value, text]) => `<button type="button" data-act="${act}" data-value="${esc(value)}" aria-pressed="${value === on}">${esc(text)}</button>`).join('')}</div>`;
    const tableBlock = (key, head, rows, note) => {
        const open = !!ST.open[key];
        const btn = `<button type="button" class="ic-tbl-btn" data-act="inv-ic-table" data-value="${key}" aria-expanded="${open}">${esc(T(open ? 'ic_table_hide' : 'ic_table_show'))}</button>`;
        if (!open) return btn;
        return `${btn}<div class="ic-tbl-w"><table class="ic-tbl"><thead><tr>${head.map((h, i) => `<th scope="col"${i ? '' : ' class="ic-l"'}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row" class="ic-l">${r[0]}</th>${r.slice(1).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${note ? `<p class="ic-note">${esc(note)}</p>` : ''}`;
    };
    const biz = () => !!C.bizOpen;
    const bizRowAttrs = (r) => ` data-act="inv-ic-biz" data-ref="${esc(r.ref)}" data-name="${esc(r.name)}"`;

    // ---- bloque 1: Cómo vas (anillo + 4 cifras tocables)
    function ring(pct) {
        const r = 40; const c = 2 * Math.PI * r; const on = pct === null ? 0 : (clamp(pct, 0, 100) / 100) * c;
        const center = pct === null ? `<b>—</b><small>${esc(T('ic_ring_none'))}</small>` : `<b>${pct} %</b><small>${esc(T('ic_ring_word'))}</small>`;
        const label = pct === null ? T('ic_ring_none') : T('ic_ring_aria', { p: pct });
        return `<div class="ic-ringw"><svg viewBox="0 0 100 100" role="img" aria-label="${esc(label)}"><circle cx="50" cy="50" r="${r}" class="ic-rtk"/>${on > 0 ? `<circle cx="50" cy="50" r="${r}" class="ic-rfl" stroke-dasharray="${on.toFixed(1)} ${(c - on).toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}</svg><div class="ic-rc${pct === 100 ? ' w3' : ''}">${center}</div></div>`;
    }
    const tile = (kind, icon, label, st, value, bad) => {
        const on = st.n > 0;
        const inner = `<span class="ic-t">${ic(icon, `ic-${kind}`)}${esc(label)}</span><span class="ic-n">${st.n}</span><span class="ic-a">${on ? esc(cm(st.cents)) : '—'}</span>${on ? ic('next', 'ic-go') : ''}`;
        const cls = `ic-fc${bad ? ' bad' : ''}${on ? '' : ' z'}`;
        return on ? `<button type="button" class="${cls}" data-act="inv-ic-go" data-value="${value}" aria-label="${esc(`${label}: ${st.n} · ${cm(st.cents)}`)}">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
    };
    function hero(d) {
        const s = d.states;
        if (d.empty) {
            const btn = C.canAdd() ? `<button type="button" class="mi-btn block" data-act="inv-add">${esc(T('ic_empty_btn'))}</button>` : '';
            return card(T('ic_how'), `<div class="ic-ghost" aria-hidden="true"><i></i></div><p class="ic-em"><b>${esc(T('ic_empty_title'))}</b> ${esc(T('ic_empty_body'))}</p><p class="ic-em">${esc(T('ic_empty_nothing'))}</p>${btn}`, 'ic-hero');
        }
        const allGood = !s.toRequest.n && !s.overdue.n && !s.problem.n;
        const right = allGood
            ? `<div class="ic-rt"><small>${esc(T('ic_to_bill'))}</small><div class="ic-big">${esc(big(0))}</div><span class="ic-mu">${esc(T('ic_already', { amount: cm(s.invoiced.cents) }))}</span></div>`
            : `<div class="ic-rt"><small>${esc(T('ic_to_bill'))}</small><div class="ic-big">${esc(big(s.pendingCents))}</div>${s.overdue.n ? `<span class="ic-st bad">${ic('clock')}${esc(T('ic_incl_overdue', { amount: cm(s.overdue.cents) }))}</span>` : ''}<span class="ic-mu">${esc(T('ic_already', { amount: cm(s.invoiced.cents) }))}</span></div>`;
        const msg = allGood ? `<div class="ic-chips"><span class="ic-chip">${ic('check')}${esc(T('ic_allgood'))}</span></div>` : '';
        const sf = s.noInvoice.n ? `<p class="ic-note">${ic('ban', 'ic-ni')}${esc(T(s.noInvoice.n === 1 ? 'ic_no_inv_one' : 'ic_no_inv_many', { n: s.noInvoice.n, amount: cm(s.noInvoice.cents) }))}</p>` : '';
        const tiles = `<div class="ic-fi">${tile('b', 'hourglass', T('i_sum_open'), s.toRequest, 'open')}${tile('r', 'clock', T('i_sum_overdue'), s.overdue, 'overdue', s.overdue.n > 0)}${tile('r', 'warn', T('i_sum_problem'), s.problem, 'problem')}${tile('g', 'check', T('i_sum_invoiced'), s.invoiced, 'invoiced')}</div>`;
        return card(T('ic_how'), `<div class="ic-rh">${ring(s.progressPct)}${right}</div>${msg}${tiles}${hint(T('ic_tap_tiles'))}${sf}`, 'ic-hero');
    }

    // ---- bloque 2: Se vencen pronto (tramos de días)
    function soon(d) {
        const s = d.states; if (d.empty || (!s.toRequest.n && !s.overdue.n)) return '';
        const rows = tramoRows(d.tramos).map((t) => {
            const late = t.id === 'overdue';
            const label = `<span>${late ? ic('clock', 'ic-ni ic-bad') : ''}${esc(T(`ic_tr_${t.id}`))}</span><b>${t.n ? esc(cm(t.cents)) : '—'}</b>`;
            const inner = `<div class="ic-rl">${label}</div>${bar(t.width, late ? 'hat' : 'bl')}<div class="ic-sb">${t.n ? esc(nTxt(t.n)) : esc(T('ic_none'))}</div>`;
            return t.n ? `<button type="button" class="ic-rb ic-tap" data-act="inv-ic-days" data-value="${t.id}" aria-label="${esc(`${T(`ic_tr_${t.id}`)}: ${cm(t.cents)} · ${nTxt(t.n)}`)}">${inner}</button>` : `<div class="ic-rb z">${inner}</div>`;
        }).join('');
        const list = C.soonRows ? C.soonRows() : '';
        return card(T('ic_soon_title'), `<p class="ic-sub">${esc(T('ic_soon_sub'))}</p>${rows}${hint(T('ic_tap_bars'))}${list ? `<div class="ic-div"></div>${list}` : ''}`);
    }

    // ---- el periodo y su selector (vale para categoría, lugares y proyectos)
    function periodHeader(d) {
        if (d.empty) return '';
        const items = PERIODS.map((p) => [p, T(`ic_per_${p === '3m' ? '3m' : p}`)]);
        return `<div class="ic-per"><h2>${esc(T('ic_per_h'))}</h2>${seg('inv-ic-period', T('ic_per_label'), items, ST.period)}<p class="ic-note">${esc(T('ic_per_note'))}</p>${ST.periodErr ? `<p class="mi-err" role="alert">${esc(T('ic_err_period'))}</p>` : ''}</div>`;
    }
    const periodLine = (d, total) => `<div class="ic-rl"><span class="ic-mu">${esc(T(`ic_per_${ST.period}`))} · ${esc(rangeLabel(ST.period, d.range, T, loc()))}</span><b>${esc(cm(total))}</b></div>`;
    const noPeriod = () => `<p class="ic-em">${esc(T('ic_no_period'))}</p>`;

    // ---- bloque: Por categoría
    function byCategory(d) {
        if (d.empty) return '';
        const c = d.categories; if (!c.rows.length) return card(T('ic_cat_title'), noPeriod());
        const { shown, all } = categoryRows(c.rows);
        const max = Math.max(...shown.map((r) => r.cents));
        const name = (r) => (r.key === '_others' ? T('ic_others') : T(`i_c_${r.key}`));
        const rows = shown.map((r) => `<div class="ic-rb"><div class="ic-rl"><span>${esc(name(r))}</span><b>${esc(cm(r.cents))} <em>${esc(pctLabel(r.pct, r.cents))} %</em></b></div>${bar(barWidth(r.cents, max, 3), 'nt2')}<div class="ic-sb">${esc(nTxt(r.n))}${r.key === '_others' ? ` · ${esc(T('ic_others_n', { n: r.count }))}` : ''}</div></div>`).join('');
        const table = tableBlock('cat', [T('ic_th_cat'), T('ic_th_n'), T('ic_th_amount'), T('ic_th_pct')], all.map((r) => [esc(T(`i_c_${r.key}`)), r.n, esc(C.money(r.cents)), `${esc(pctLabel(r.pct, r.cents))} %`]), T('ic_cat_note'));
        return card(T('ic_cat_title'), `${periodLine(d, c.totalCents)}${rows}${table}`);
    }

    // ---- bloque: Dónde más he gastado | Pendiente (un solo bloque con interruptor)
    function places(d) {
        if (d.empty) return '';
        const swc = seg('inv-ic-places', T('ic_sw_label'), [['spent', T('ic_sw_spent')], ['pending', T('ic_sw_pending')]], ST.places);
        const tail = (moreCount) => `${moreCount > 0 ? `<p class="ic-mu">${esc(T(moreCount === 1 ? 'ic_more_one' : 'ic_more_many', { n: moreCount }))}</p>` : ''}${biz() ? `<p class="ic-hint">${ic('next', 'ic-ni')}${esc(T('ic_tap_biz'))}</p>` : ''}${C.bizList ? `<button type="button" class="ic-link" data-act="inv-ic-biz-all">${esc(T('ic_all_biz'))}</button>` : ''}`;
        const rowEl = (r, inner) => (biz() ? `<button type="button" class="ic-rb ic-tap"${bizRowAttrs(r)} aria-label="${esc(`${r.name}: ${cm(r.cents)}`)}">${inner}</button>` : `<div class="ic-rb">${inner}</div>`);
        const nm = (r) => esc(r.name || '—');
        if (ST.places === 'pending') {
            const p = d.places.pending; if (!p.rows.length) return card(T('ic_where_pending'), `${swc}<p class="ic-em">${esc(T('ic_pending_none'))}</p>`);
            const pr = placeRows(p); const max = pr.shown[0].cents;
            const rows = pr.shown.map((r) => rowEl(r, `<div class="ic-rl"><span>${nm(r)}</span><b>${esc(cm(r.cents))}</b></div>${bar(barWidth(r.cents, max, 4), 'bl')}<div class="ic-sb">${esc(nTxt(r.n))}${r.late ? `<span class="ic-st bad">${ic('clock')}${esc(T(r.late === 1 ? 'ic_late_one' : 'ic_late_many', { n: r.late }))}</span>` : ''}</div>`)).join('');
            const trs = pr.all.map((r) => [nm(r), r.n, esc(C.money(r.cents))]); if (pr.rest.count > 0) trs.push([esc(T('ic_rest_biz', { n: pr.rest.count })), pr.rest.n, esc(C.money(pr.rest.cents))]);
            return card(T('ic_where_pending'), `${swc}<p class="ic-mu">${esc(T('ic_pending_sub'))}</p>${rows}${tail(pr.moreCount)}${tableBlock('pend', [T('ic_th_biz'), T('ic_th_n'), T('ic_th_tobill')], trs, T('ic_tobill_note'))}`);
        }
        const sp = d.places.spent; if (!sp.rows.length) return card(T('ic_where_spent'), `${swc}${noPeriod()}`);
        const pr = placeRows(sp); const max = pr.shown[0].cents;
        const rows = pr.shown.map((r) => rowEl(r, `<div class="ic-rl"><span>${nm(r)}</span><b>${esc(cm(r.cents))}</b></div>${bar(barWidth(r.cents, max, 3), 'nt2')}<div class="ic-sb">${esc(nTxt(r.n))} · ${esc(T('ic_pct_total', { p: pctLabel(r.pct, r.cents) }))}</div>`)).join('');
        const trs = pr.all.map((r) => [nm(r), r.n, esc(C.money(r.cents)), `${esc(pctLabel(r.pct, r.cents))} %`]); if (pr.rest.count > 0) trs.push([esc(T('ic_rest_biz', { n: pr.rest.count })), pr.rest.n, esc(C.money(pr.rest.cents)), `${esc(pctLabel(pr.rest.pct, pr.rest.cents))} %`]);
        return card(T('ic_where_spent'), `${swc}${periodLine(d, sp.totalCents)}${rows}${tail(pr.moreCount)}${tableBlock('spent', [T('ic_th_biz'), T('ic_th_n'), T('ic_th_amount'), T('ic_th_pct')], trs)}`);
    }

    // ---- bloque: Costo por proyecto (solo si el servidor ya manda proyectos; hoy no existen)
    function stackBar(r, max) {
        const parts = [['g', r.invCents], ['p', r.ppCents], ['a', r.atCents], ['s', r.sfCents]].filter(([, v]) => v > 0);
        return `<div class="ic-tr" aria-hidden="true"><div class="ic-stk" style="width:${Math.max(6, barWidth(r.totalCents, max, 6))}%">${parts.map(([k, v]) => `<i class="${k}" style="flex:${v}"></i>`).join('')}</div></div>`;
    }
    const relName = (rel) => T(rel === 'consulting' ? 'ic_proj_consulting' : rel === 'business' ? 'ic_proj_business' : 'ic_proj_payroll'); // «Mi negocio» también tiene proyectos (2026-12-22)
    function projects(d) {
        if (d.empty) return '';
        const list = Array.isArray(d.projects) ? d.projects : [];
        if (!list.length) return d.projectsEnabled ? card(T('ic_proj_title'), `<p class="ic-em">${esc(T('ic_proj_invite'))}</p>${C.projList ? `<button type="button" class="ic-link" data-act="inv-ic-proj-all">${esc(T('ic_proj_all'))}</button>` : ''}`) : '';
        const lbl = T('ic_proj_period', { p: T(`ic_per_${ST.period}`).toLowerCase() });
        const swc = seg('inv-ic-whole', T('ic_proj_title'), [['period', lbl], ['whole', T('ic_proj_whole')]], ST.whole ? 'whole' : 'period');
        const pick = (p) => (ST.whole ? p.whole : p.period);
        const companies = [...new Map(list.map((p) => [p.companyName, p.relation])).entries()];
        const chips = `<div class="ic-chips2" role="group" aria-label="${esc(T('ic_proj_co_label'))}">${[['', T('ic_proj_all_co')], ...companies.map(([nm, rel]) => [nm, `${nm} · ${relName(rel)}`])].map(([v, t]) => `<button type="button" data-act="inv-ic-company" data-value="${esc(v)}" aria-pressed="${v === ST.company}">${esc(t)}</button>`).join('')}</div><p class="ic-mu">${esc(T('ic_proj_companies'))}</p>`;
        const rows0 = list.filter((p) => !ST.company || p.companyName === ST.company).map((p) => ({ p, t: pick(p) })).filter((x) => x.t && x.t.n > 0).sort((a, b) => b.t.totalCents - a.t.totalCents);
        if (!rows0.length) return card(T('ic_proj_title'), `${swc}${chips}<p class="ic-em">${esc(T('ic_proj_none_period'))}</p>`);
        const top = rows0.slice(0, TOP_PROJECTS); const max = top[0].t.totalCents; const more = rows0.length - top.length; const total = rows0.reduce((a, x) => a + x.t.totalCents, 0);
        const lg = `<div class="ic-lgd"><span>${sw('gg')}${esc(T('ic_lg_inv'))}</span><span>${sw('pb')}${esc(T('ic_lg_pp'))}</span><span>${sw('at')}${esc(T('ic_lg_at'))}</span><span>${sw('sf')}${esc(T('ic_lg_sf'))}</span></div>`;
        const rowsHtml = top.map(({ p, t }) => {
            const inner = `<div class="ic-rl"><span>${esc(p.name)}</span><b>${esc(cm(t.totalCents))}</b></div>${stackBar(t, max)}<div class="ic-sb">${esc(p.companyName)} · ${esc(relName(p.relation))} · ${esc(nTxt(t.n))}${t.atCents ? `<span class="ic-st bad">${ic('warn')}${esc(T('ic_proj_need', { amount: cm(t.atCents) }))}</span>` : ''}</div>`;
            return C.projOpen ? `<button type="button" class="ic-rb ic-tap" data-act="inv-ic-proj" data-id="${esc(p.id)}">${inner}</button>` : `<div class="ic-rb">${inner}</div>`;
        }).join('');
        const table = tableBlock('proj', [T('ic_th_proj'), T('ic_th_total'), T('ic_th_inv'), T('ic_th_pp'), T('ic_th_att'), T('ic_th_sf')], rows0.map(({ p, t }) => [esc(p.name), esc(C.money(t.totalCents)), esc(C.money(t.invCents)), esc(C.money(t.ppCents)), esc(C.money(t.atCents)), esc(C.money(t.sfCents))]), T('ic_att_note_proj'));
        return card(T('ic_proj_title'), `${swc}${chips}<div class="ic-rl"><span class="ic-mu">${esc(ST.whole ? T('ic_proj_whole_note') : `${T(`ic_per_${ST.period}`)} · ${rangeLabel(ST.period, d.range, T, loc())}`)}</span><b>${esc(cm(total))}</b></div>${lg}${rowsHtml}${more > 0 ? `<p class="ic-mu">${esc(T(more === 1 ? 'ic_proj_more_one' : 'ic_proj_more_many', { n: more }))}</p>` : ''}${C.projOpen ? hint(T('ic_proj_tap')) : ''}${C.projList ? `<button type="button" class="ic-link" data-act="inv-ic-proj-all">${esc(T('ic_proj_all'))}</button>` : ''}${table}`);
    }

    // ---- bloque: Últimos 6 meses (columnas apiladas) + frase + tabla
    function trend(d) {
        if (d.empty) return '';
        const months = d.months; const l = lang();
        const W = 340; const Hh = 176; const L = 40; const R = 336; const Tp = 16; const Bm = 142;
        const maxV = Math.max(...months.map((m) => m.totalCents), 0); const sc = trendScale(maxV); const top = sc.top * 100;
        const y = (cents) => Bm - (cents / top) * (Bm - Tp);
        const grid = sc.ticks.map((v) => `<line x1="${L}" x2="${R}" y1="${y(v * 100).toFixed(1)}" y2="${y(v * 100).toFixed(1)}" class="${v === 0 ? 'ax' : 'gr'}"/><text x="${L - 6}" y="${(y(v * 100) + 3.5).toFixed(1)}" class="tx r">${esc(tickLabel(v, l))}</text>`).join('');
        const gw = (R - L) / months.length; const bw = 28;
        const cols = months.map((m, i) => {
            const cx = L + gw * i + gw / 2; const x = (cx - bw / 2).toFixed(1); const last = i === months.length - 1;
            const lbl = `<text x="${cx.toFixed(1)}" y="${Bm + 16}" class="tx c${last ? ' b' : ''}">${esc(shortMonth(m.key, loc()))}</text>`;
            if (!m.totalCents) return `<line x1="${(cx - 8).toFixed(1)}" x2="${(cx + 8).toFixed(1)}" y1="${Bm - 2}" y2="${Bm - 2}" class="ex"/>${lbl}`;
            let acc = 0;
            const segs = [['invCents', 'sg'], ['ppCents', 'sp'], ['atCents', 'sa'], ['sfCents', 'sx']].map(([k, cl]) => {
                const v = m[k]; if (!v) return ''; const y0 = y(acc + v); const h = y(acc) - y0; acc += v;
                return `<rect x="${x}" y="${y0.toFixed(1)}" width="${bw}" height="${Math.max(1.5, h).toFixed(1)}" rx="2" class="${cl}"/>`;
            }).join('');
            const tot = last ? `<text x="${cx.toFixed(1)}" y="${(y(m.totalCents) - 5).toFixed(1)}" class="tx c b">${esc(cm(m.totalCents))}</text>` : '';
            return `${segs}${tot}${lbl}`;
        }).join('');
        const defs = '<defs><pattern id="ic-hat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="hb1"/><rect width="3" height="6" class="hb2"/></pattern></defs>';
        const aria = months.filter((m) => m.totalCents).map((m) => `${shortMonth(m.key, loc())}: ${cm(m.totalCents)}`).join('; ');
        const svg = `<svg class="ic-trend" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(T('ic_trend_aria', { list: aria }))}">${defs}${grid}${cols}</svg>`;
        const f = trendFacts(months, String(d.today || '').slice(0, 7));
        let phrase = '';
        if (f) {
            if (f.kind === 'full') phrase = withBold('ic_ph_full', {});
            else if (f.kind === 'cmp') phrase = withBold('ic_ph_cmp', { m: cap1(longMonth(f.cur.key, loc())), w: T(`ic_w_${f.rel}`), pm: longMonth(f.prev.key, loc()), p: f.cur.pct, q: f.prev.pct });
            else phrase = f.now ? withBold('ic_ph_only_now', { p: f.cur.pct }) : withBold('ic_ph_only', { m: cap1(longMonth(f.cur.key, loc())), p: f.cur.pct });
        }
        const lgd = `<div class="ic-lgd"><span>${sw('gg')}${esc(T('ic_lg_inv_m'))}</span><span>${sw('pb')}${esc(T('ic_lg_pp'))}</span><span>${sw('at')}${esc(T('ic_lg_at_m'))}</span><span>${sw('sf')}${esc(T('ic_lg_sf'))}</span></div>`;
        const money = (n, c) => (n ? esc(C.money(c)) : '—');
        const table = tableBlock('trend', [T('ic_th_month'), T('ic_th_inv'), T('ic_th_pp'), T('ic_th_at'), T('ic_th_sf')], months.map((m) => [esc(shortMonth(m.key, loc())), money(m.invN, m.invCents), money(m.ppN, m.ppCents), money(m.atN, m.atCents), money(m.sfN, m.sfCents)]), T('ic_att_note'));
        return card(T('ic_trend_title'), `${lgd}<p class="ic-mu">${esc(T('ic_trend_sub'))}</p>${svg}${phrase ? `<p class="ic-tx2">${phrase}</p>` : ''}${table}`);
    }
    const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

    // ---- el panel completo (lo que reemplaza al «Resumen» de siempre). '' = no hay nada que dibujar todavía → mi-inv.js usa el Resumen simple
    function view() {
        if (ST.error && !ST.data) return '';
        if (!ST.data) return card(T('ic_how'), `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('ic_loading'))}"></div></div>`, 'ic-hero');
        const d = ST.data;
        return `${hero(d)}${soon(d)}${periodHeader(d)}${byCategory(d)}${places(d)}${projects(d)}${trend(d)}`;
    }

    // ---- datos
    async function load() {
        const seq = ++ST.seq;
        try {
            const out = await H.api('GET', `/inv/overview?period=${encodeURIComponent(ST.period)}${C.scopeQuery ? C.scopeQuery() : ''}`);
            if (seq !== ST.seq) return;
            if (out && out.states && Array.isArray(out.months)) { ST.data = out; ST.error = false; } else ST.error = true;
        } catch (e) { if (seq !== ST.seq) return; ST.error = true; }
    }
    function reset() { ST.data = null; ST.error = false; ST.periodErr = false; ST.busy = false; ST.seq += 1; ST.period = 'month'; ST.places = 'spent'; ST.whole = false; ST.company = ''; ST.open = {}; }

    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'inv-ic-period':
                if (!PERIODS.includes(v) || v === ST.period) break;
                ST.period = v; ST.busy = true; H.render();
                await load(); ST.busy = false;
                // si no cargó: se queda el periodo que SÍ se ve (no un botón marcado con cifras de otro periodo) y se avisa
                ST.periodErr = !!(ST.error && ST.data && ST.data.period !== ST.period); if (ST.periodErr) ST.period = ST.data.period;
                H.render(); break;
            case 'inv-ic-places': ST.places = v === 'pending' ? 'pending' : 'spent'; H.render(); break;
            case 'inv-ic-whole': ST.whole = v === 'whole'; H.render(); break;
            case 'inv-ic-company': ST.company = String(v || ''); H.render(); break;
            case 'inv-ic-table': if (['cat', 'spent', 'pend', 'proj', 'trend'].includes(v)) { ST.open[v] = !ST.open[v]; H.render(); } break;
            case 'inv-ic-go': if (['open', 'overdue', 'problem', 'invoiced'].includes(v)) await C.goList(v, ''); break;
            case 'inv-ic-days': if (TRAMOS.includes(v)) await (v === 'overdue' ? C.goList('overdue', '') : C.goList('open', 'due')); break;
            case 'inv-ic-biz': if (C.bizOpen) C.bizOpen(el.dataset.ref || '', el.dataset.name || ''); break;
            case 'inv-ic-biz-all': if (C.bizList) C.bizList(); break;
            case 'inv-ic-proj': if (C.projOpen) C.projOpen(el.dataset.id || ''); break;
            case 'inv-ic-proj-all': if (C.projList) C.projList(); break;
            default: break;
        }
    }
    return { view, load, reset, click, state: () => ST };
}

const api = {
    TXT, TOP_CATEGORIES, TOP_PLACES, TOP_PROJECTS, PERIODS, TRAMOS,
    pure: { splitPercents, pctLabel, barWidth, compactMoney, categoryRows, placeRows, trendScale, tickLabel, trendFacts, tramoRows, rangeLabel, shortMonth, longMonth },
    MiInvCharts,
};
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiInvCharts = MiInvCharts;
})();
