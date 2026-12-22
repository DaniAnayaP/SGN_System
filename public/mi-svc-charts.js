// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · GRÁFICOS DE INICIO de INVERSIONES, PRÉSTAMOS, APRENDER y CAPACITACIÓN (Daniel, 2026-12-22: «entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// ESTE es el juego de piezas que comparten los cuatro paneles (mi-opp-charts.js, mi-ln-charts.js, mi-learn-charts.js, mi-train-charts.js); es el mismo estilo que ya usan Facturas (mi-inv-charts.js) y Finanzas.
// Este archivo NO hace nada al cargarse: solo define window.MiSvcCharts (y module.exports para las pruebas de Node).
//   · Las funciones de arriba son PURAS (números adentro, números afuera): porcentajes que suman 100, el ancho de una barra, el importe compacto, el periodo (de qué día a qué día) y su frase. Se prueban solas.
//   · `MiSvcCharts.kit(H, act)` devuelve las piezas de dibujo (tarjeta, anillo, cifra tocable, barra con su texto, selector, «Ver como tabla»…). Todo dibujo es CSS o SVG propio: sin librerías, y todo texto que no
//     sea nuestro pasa por esc().
//   · Regla de oro (la de Facturas y Finanzas): NINGÚN gráfico se entiende solo por color o por forma. Cada barra lleva su cifra escrita; lo malo (vencido, atrasado) lleva icono Y palabra y va rayado; SIN datos no se
//     dibujan ceros: se invita a capturar. Rojo SOLO para lo malo. Colores en mi-svc-charts.css (--sc-*), claro y oscuro.
//   · Los textos propios de cada panel viven en su archivo, con su prefijo (ioc_, lnc_, lrc_, trc_); aquí solo los comunes (svch_). La clave de ayuda de un botón es m_<su data-act con guiones bajos> (+ «_e», el ejemplo).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const PERIODS = ['month', '3m', 'year'];

const TXT = {
    es: {
        svch_table_show: 'Ver como tabla', svch_table_hide: 'Ocultar la tabla', svch_per_label: 'Periodo', svch_per_month: 'Este mes', svch_per_3m: '3 meses', svch_per_year: 'Año', svch_range_ab: 'de {a} a {b}', svch_range_year: 'enero a diciembre de {y}',
        svch_err_period: 'No pude cargar ese periodo. Revisa tu conexión e inténtalo otra vez.', svch_loading: 'Cargando tus gráficos', svch_n_one: '{n} elemento', svch_none: 'Ninguno', svch_retry: 'Reintentar', svch_err_load: 'No pude cargar tus gráficos.',
    },
    en: {
        svch_table_show: 'View as a table', svch_table_hide: 'Hide the table', svch_per_label: 'Period', svch_per_month: 'This month', svch_per_3m: '3 months', svch_per_year: 'Year', svch_range_ab: '{a} to {b}', svch_range_year: 'January to December {y}',
        svch_err_period: 'I could not load that period. Check your connection and try again.', svch_loading: 'Loading your charts', svch_n_one: '{n} item', svch_none: 'None', svch_retry: 'Retry', svch_err_load: 'I could not load your charts.',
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
const pctLabel = (p, amount) => (p === 0 && num(amount) > 0 ? '<1' : String(p));
// ancho de una barra dentro de su pista (0 a 100, un decimal); lo que existe nunca se ve más angosto que `min`
const barWidth = (value, max, min) => (num(value) > 0 && num(max) > 0 ? round1(clamp(Math.max(min || 0, value / max * 100), 0, 100)) : 0);
// el símbolo del peso como lo escribe el resto de la app en ese idioma («$» en español de México, «MX$» en inglés)
function pesoSign(en, locale) {
    try { const p = new Intl.NumberFormat(locale || (en ? 'en-US' : 'es-MX'), { style: 'currency', currency: 'MXN' }).formatToParts(1).find((x) => x.type === 'currency'); return p ? p.value : '$'; } catch { return '$'; }
}
// Importe compacto en PESOS: «$8,430» · «$12.4 mil» · «$1.2 M» (en inglés «$12.4K» · «$1.2M»)
function compactPesos(pesos, lang, locale, symbol) {
    const abs = Math.abs(num(pesos)); const sign = num(pesos) < 0 ? '-' : ''; const en = lang === 'en'; const $ = symbol || pesoSign(en, locale);
    const f1 = (n) => String(round1(n)).replace(/\.0$/, '');
    if (abs >= 1e6) return `${sign}${$}${f1(abs / 1e6)}${en ? 'M' : ' M'}`;
    if (abs >= 1e4) return `${sign}${$}${f1(abs / 1e3)}${en ? 'K' : ' mil'}`;
    let body; try { body = new Intl.NumberFormat(locale || (en ? 'en-US' : 'es-MX'), { maximumFractionDigits: 0 }).format(Math.round(abs)); } catch { body = String(Math.round(abs)); }
    return `${sign}${$}${body}`;
}
const pad2 = (n) => String(n).padStart(2, '0');
// El periodo como dos fechas «AAAA-MM-DD» (de la fecha de HOY de la persona): este mes → del 1.° a hoy · 3 meses → desde el 1.° de hace dos meses · año → desde el 1 de enero. Nunca pasa de hoy.
function rangeOf(period, today) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today || ''); if (!m) return null;
    const y = Number(m[1]); const mo = Number(m[2]);
    if (period === 'year') return { from: `${y}-01-01`, to: today };
    if (period === '3m') { const d = new Date(Date.UTC(y, mo - 3, 1)); return { from: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-01`, to: today }; }
    return { from: `${y}-${pad2(mo)}-01`, to: today };
}
const inRange = (date, range) => !!(range && date && date >= range.from && date <= range.to);
// El periodo en letras: «diciembre de 2026» · «de octubre a diciembre de 2026» · «enero a diciembre de 2026»
function rangeLabel(period, range, T, locale) {
    if (!range || !/^\d{4}-\d{2}-\d{2}$/.test(range.from || '') || !/^\d{4}-\d{2}-\d{2}$/.test(range.to || '')) return '';
    const dt = (d) => { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd)); };
    const fmt = (d, withYear) => dt(d).toLocaleDateString(locale, withYear ? { month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'long', timeZone: 'UTC' });
    if (period === 'year') return T('svch_range_year', { y: range.from.slice(0, 4) });
    if (period === '3m') return T('svch_range_ab', { a: fmt(range.from, range.from.slice(0, 4) !== range.to.slice(0, 4)), b: fmt(range.to, true) });
    return fmt(range.from, true);
}
// «26 dic» · «26 dec» a partir de «AAAA-MM-DD» (sin que la zona del teléfono la corra de día)
function dayLabel(date, locale, withYear) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); if (!m) return '';
    const s = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(locale, withYear ? { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' });
    return s.replace(/\.(?=\s|$)/g, '');
}
const shortMonth = (key, locale) => { const [y, m] = key.split('-').map(Number); const s = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' }).replace(/\.$/, ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const daysBetween = (a, b) => { const p = (d) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd); }; return Math.round((p(b) - p(a)) / 86400000); };

// ---------------------------------------------------------------- iconos (trazo simple, los de la maqueta)
const IC = {
    prev: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    warn: '<path d="M12 4 3 20h18z"/><path d="M12 10v4.5M12 17.4v.1"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>', hourglass: '<path d="M6 3h12M6 21h12M7 3v3.5a5 5 0 0 0 2 4L12 12l-3 1.5a5 5 0 0 0-2 4V21M17 3v3.5a5 5 0 0 1-2 4L12 12l3 1.5a5 5 0 0 1 2 4V21"/>', ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', mail: '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>', coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M9.5 9.5c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.6-1 1.5-2.5 2-2.5 1-2.5 2 1 1.6 2.5 1.6 2.5-.6 2.5-1.6"/>',
    book: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>', play: '<circle cx="12" cy="12" r="8.5"/><path d="m10 8.5 6 3.5-6 3.5z"/>', award: '<circle cx="12" cy="9" r="5"/><path d="m9 13.5-1.5 6.5 4.5-2.5 4.5 2.5-1.5-6.5"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', send: '<path d="m4 12 16-8-6 16-2.5-6.5z"/>', shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/>',
};
const ic = (name, cls) => `<svg class="sc-i${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[name] || ''}</svg>`;

// ---------------------------------------------------------------- las piezas de dibujo, atadas al idioma y a las funciones de la app (H)
// act = el prefijo de los botones de ESE panel («opp-ic», «ln-ic», …): sus clics llegan al panel por el despachador de cada servicio. st = el estado del panel (usa st.open para las tablas y st.busy).
function kit(H, act, st) {
    const { T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const lang = () => H.lang(); const loc = () => H.locale();
    const cp = (pesos) => compactPesos(pesos, lang(), loc(), '$'); // «$» a secas, como las pantallas de estos servicios (no «MX$» en inglés)
    const card = (title, body, cls, id) => `<section class="mi-card sc-card${cls ? ` ${cls}` : ''}"${id ? ` id="${id}"` : ''}${st && st.busy ? ' aria-busy="true"' : ''}>${title ? `<h2>${esc(title)}</h2>` : ''}${body}</section>`;
    const bar = (width, cls) => `<div class="sc-tr" aria-hidden="true"><i class="sc-fl ${cls}" style="width:${width}%"></i></div>`;
    const stack = (parts, widthPct) => `<div class="sc-tr" aria-hidden="true"><div class="sc-stk" style="width:${Math.max(4, widthPct)}%">${parts.filter(([, v]) => v > 0).map(([k, v]) => `<i class="${k}" style="flex:${v}"></i>`).join('')}</div></div>`;
    const sw = (cls) => `<i class="sc-sw ${cls}" aria-hidden="true"></i>`;
    const legend = (items) => `<div class="sc-lgd">${items.map(([cls, text]) => `<span>${sw(cls)}${esc(text)}</span>`).join('')}</div>`;
    const hint = (text) => `<p class="sc-hint">${ic('down', 'sc-ni')}${esc(text)}</p>`;
    const note = (text, icon) => `<p class="sc-note">${ic(icon || 'shield', 'sc-ni')}${esc(text)}</p>`;
    const seg = (a, label, items, on) => `<div class="sc-seg" role="group" aria-label="${esc(label)}">${items.map(([value, text]) => `<button type="button" data-act="${a}" data-value="${esc(value)}" aria-pressed="${value === on}">${esc(text)}</button>`).join('')}</div>`;
    // «Ver como tabla»: las MISMAS cifras del gráfico en una tabla (la filas ya llegan escapadas; head sin escapar)
    const table = (key, head, rows, noteText) => {
        const open = !!(st && st.open && st.open[key]);
        const btn = `<button type="button" class="sc-tbl-btn" data-act="${act}-table" data-value="${key}" aria-expanded="${open}">${esc(T(open ? 'svch_table_hide' : 'svch_table_show'))}</button>`;
        if (!open) return btn;
        return `${btn}<div class="sc-tbl-w"><table class="sc-tbl"><thead><tr>${head.map((h, i) => `<th scope="col"${i ? '' : ' class="sc-l"'}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row" class="sc-l">${r[0]}</th>${r.slice(1).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${noteText ? `<p class="sc-note">${esc(noteText)}</p>` : ''}`;
    };
    // Anillo (un avance real: nunca un porcentaje inventado). pct null = sin avance que contar.
    function ring(pct, word, aria, noneWord) {
        const r = 40; const c = 2 * Math.PI * r; const on = pct === null ? 0 : (clamp(pct, 0, 100) / 100) * c;
        const center = pct === null ? `<b>—</b><small>${esc(noneWord || '')}</small>` : `<b>${pct} %</b><small>${esc(word)}</small>`;
        return `<div class="sc-ringw"><svg viewBox="0 0 100 100" role="img" aria-label="${esc(aria)}"><circle cx="50" cy="50" r="${r}" class="sc-rtk"/>${on > 0 ? `<circle cx="50" cy="50" r="${r}" class="sc-rfl" stroke-dasharray="${on.toFixed(1)} ${(c - on).toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}</svg><div class="sc-rc">${center}</div></div>`;
    }
    // Una cifra que se puede tocar. o = { kind: 'b|g|v|r|n', icon, label, n, amount (texto o ''), value, bad, aria }. Sin nada (n = 0) se ve apagada y no se toca.
    const tile = (o) => {
        const on = o.n > 0;
        const inner = `<span class="sc-t">${ic(o.icon, `sc-${o.kind || 'n'}`)}${esc(o.label)}</span><span class="sc-n">${esc(o.nText !== undefined ? o.nText : o.n)}</span><span class="sc-a">${on && o.amount ? esc(o.amount) : on ? '' : '—'}</span>${on && o.value ? ic('next', 'sc-go') : ''}`;
        const cls = `sc-fc${o.bad ? ' bad' : ''}${on ? '' : ' z'}`;
        return on && o.value ? `<button type="button" class="${cls}" data-act="${o.act || `${act}-go`}" data-value="${esc(o.value)}"${o.extra || ''} aria-label="${esc(o.aria || `${o.label}: ${o.n}${o.amount ? ` · ${o.amount}` : ''}`)}">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
    };
    // Una fila con su barra. o = { label (ya escapado: puede llevar un icono), value (texto), width (0-100), cls (color), sub (ya escapado), attrs (' data-act="…" data-id="…"' → fila tocable), aria, zero }
    const row = (o) => {
        const inner = `<div class="sc-rl"><span>${o.label}</span><b>${esc(o.value)}</b></div>${bar(o.width, o.cls)}${o.sub ? `<div class="sc-sb">${o.sub}</div>` : ''}`;
        return o.attrs ? `<button type="button" class="sc-rb sc-tap"${o.attrs} aria-label="${esc(o.aria || '')}">${inner}</button>` : `<div class="sc-rb${o.zero ? ' z' : ''}">${inner}</div>`;
    };
    const periodHeader = (title, current, noteText, err) => `<div class="sc-per"><h2>${esc(title)}</h2>${seg(`${act}-period`, T('svch_per_label'), PERIODS.map((p) => [p, T(`svch_per_${p}`)]), current)}${noteText ? `<p class="sc-note">${ic('clock', 'sc-ni')}${esc(noteText)}</p>` : ''}${err ? `<p class="mi-err" role="alert">${esc(T('svch_err_period'))}</p>` : ''}</div>`;
    const periodLine = (period, range, total) => `<div class="sc-rl"><span class="sc-mu">${esc(T(`svch_per_${period}`))} · ${esc(rangeLabel(period, range, T, loc()))}</span>${total === undefined ? '' : `<b>${esc(total)}</b>`}</div>`;
    const loading = (title) => card(title, `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('svch_loading'))}"></div></div>`, 'sc-hero');
    // Sin datos: una invitación (nada de ceros). o = { title, body, ctaAct, ctaText }
    const empty = (title, o) => card(title, `<div class="sc-ghost" aria-hidden="true"><i></i></div><p class="sc-em"><b>${esc(o.title)}</b> ${esc(o.body)}</p>${o.ctaAct ? `<button type="button" class="mi-btn block" data-act="${o.ctaAct}">${esc(o.ctaText)}</button>` : ''}`, 'sc-hero');
    return { card, bar, stack, sw, legend, hint, note, seg, table, ring, tile, row, periodHeader, periodLine, loading, empty, cp, ic, esc, T, lang, loc };
}

const api = {
    TXT, PERIODS, IC,
    pure: { splitPercents, pctLabel, barWidth, compactPesos, pesoSign, rangeOf, inRange, rangeLabel, dayLabel, shortMonth, daysBetween, clamp },
    kit,
};
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiSvcCharts = api;
})();
