// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · GRÁFICOS DE INICIO de Espacios, Notas y Calendario (Daniel, 2026-12-22: «gráficos de inicio ... entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiSvcCharts (y module.exports para las pruebas de Node). Cada servicio (mi-space-charts.js, mi-notes-charts.js, mi-cal-charts.js) lo usa para no repetir lo común:
//   · `pure` = funciones PURAS (números adentro, números afuera): porcentajes que suman 100, ancho de barra, importe compacto, escala del eje, el periodo en letras, nombres de mes y de día. Se prueban solas.
//   · `ui(H)` = piezas de dibujo (tarjeta, barra, cifra tocable, anillo, interruptor, «Ver como tabla» y gráfico de columnas en SVG propio). Reciben textos ya traducidos y escapan todo con esc(). Sin librerías.
//   · Regla de oro (la misma de Finanzas y de Facturas): NINGÚN gráfico se entiende solo por color o por forma. Cada barra lleva su cifra escrita; lo que necesita atención lleva icono Y palabra; los SVG llevan su texto y su «Ver como tabla».
//   · Los estilos son los de mi-inv-charts.css (clases `ic-*`, colores `--ic-*`: azul, verde-azulado, rojo rayado SOLO para lo malo, gris) más los de mi-svc-charts.css (`sc-*`).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        sc_table_show: 'Ver como tabla', sc_table_hide: 'Ocultar la tabla', sc_loading: 'Cargando tus gráficos', sc_others: 'Otras', sc_range_ab: 'de {a} a {b}', sc_range_year: 'enero a diciembre de {y}',
        sc_per_label: 'Periodo', sc_per_month: 'Este mes', sc_per_3m: '3 meses', sc_per_year: 'Año', sc_err_period: 'No pude cargar ese periodo. Revisa tu conexión e inténtalo otra vez.', sc_no_period: 'No hay nada en este periodo. Prueba con otro.',
        sc_pct_total: '{p} % del total', sc_today: 'Hoy',
    },
    en: {
        sc_table_show: 'View as a table', sc_table_hide: 'Hide the table', sc_loading: 'Loading your charts', sc_others: 'Others', sc_range_ab: '{a} to {b}', sc_range_year: 'January to December {y}',
        sc_per_label: 'Period', sc_per_month: 'This month', sc_per_3m: '3 months', sc_per_year: 'Year', sc_err_period: 'I could not load that period. Check your connection and try again.', sc_no_period: 'There is nothing in this period. Try another one.',
        sc_pct_total: '{p} % of the total', sc_today: 'Today',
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
// El símbolo del peso como lo escribe el resto de la app en ese idioma («$» en español de México, «MX$» en inglés); con otra moneda, el símbolo que le toque
function currencySign(en, locale, currency) {
    try { const p = new Intl.NumberFormat(locale || (en ? 'en-US' : 'es-MX'), { style: 'currency', currency: currency || 'MXN' }).formatToParts(1).find((x) => x.type === 'currency'); return p ? p.value : '$'; } catch { return '$'; }
}
// Importe compacto (en centavos adentro): «$8,430» · «$12.4 mil» · «$1.2 M» (en inglés «$12.4K» · «$1.2M»)
function compactMoney(cents, lang, locale, currency) {
    const pesos = Math.abs(num(cents)) / 100; const sign = num(cents) < 0 ? '-' : ''; const en = lang === 'en'; let $ = currencySign(en, locale, currency);
    if (/[A-Za-z]$/.test($)) $ += '\u00a0'; // «USD 100» (un símbolo en letras lleva su espacio; «$» y «US$» no)
    const f1 = (n) => String(round1(n)).replace(/\.0$/, '');
    if (pesos >= 1e6) return `${sign}${$}${f1(pesos / 1e6)}${en ? 'M' : ' M'}`;
    if (pesos >= 1e4) return `${sign}${$}${f1(pesos / 1e3)}${en ? 'K' : ' mil'}`;
    let body; try { body = new Intl.NumberFormat(locale || (en ? 'en-US' : 'es-MX'), { maximumFractionDigits: 0 }).format(Math.round(pesos)); } catch { body = String(Math.round(pesos)); }
    return `${sign}${$}${body}`;
}
// Escala de un eje: un paso «redondo» (1, 2, 2.5, 5 × 10^n) con a lo sumo 4 rayitas; termina en la rayita que cubre el dato más grande. `integer` = solo pasos enteros (conteos).
function niceScale(maxValue, integer) {
    const max = Math.max(num(maxValue), integer ? 1 : 0.01);
    const mag = 10 ** Math.floor(Math.log10(max / 3));
    let step = 10 * mag;
    for (const s of (integer ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10])) { const st = s * mag; if (st >= (integer ? 1 : 0) && max / st <= 4) { step = st; break; } }
    if (integer) step = Math.max(1, Math.round(step));
    const top = Math.max(step, Math.ceil(max / step - 1e-9) * step);
    const ticks = []; for (let v = 0; v <= top + 1e-6; v += step) ticks.push(Math.round(v * 100) / 100);
    return { step, top, ticks };
}
// el eje en pesos (cifras ya divididas entre 100)
const moneyScale = (maxCents) => niceScale(num(maxCents) / 100, false);
const tickLabel = (v, lang) => { const en = lang === 'en'; if (v === 0) return '0'; if (v >= 1e6) return `${round1(v / 1e6)}${en ? 'M' : ' M'}`; if (v >= 1000) return `${round1(v / 1000)}${en ? 'K' : ' mil'}`; return String(Math.round(v * 10) / 10); };
const MONTHS_RE = /^\d{4}-\d{2}$/;
const shortMonth = (key, locale) => { if (!MONTHS_RE.test(key)) return ''; const [y, m] = key.split('-').map(Number); const s = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' }).replace(/\.$/, ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const longMonth = (key, locale) => { if (!MONTHS_RE.test(key)) return ''; const [y, m] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, { month: 'long', timeZone: 'UTC' }); };
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const dayDate = (day) => { const m = DAY_RE.exec(day || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
// «lun» · «mar»… (letras cortas del día de la semana de esa fecha) y «22 dic»
const weekdayShort = (day, locale) => { const d = dayDate(day); if (!d) return ''; const s = d.toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' }).replace(/\.$/, ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const dayMonth = (day, locale) => { const d = dayDate(day); return d ? d.toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\.$/, '') : ''; };
const dayLong = (day, locale) => { const d = dayDate(day); return d ? d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''; };
// El periodo en letras: «diciembre de 2026» · «de octubre a diciembre de 2026» · «enero a diciembre de 2026»
function rangeLabel(period, range, T, locale) {
    if (!range || !DAY_RE.test(range.from || '') || !DAY_RE.test(range.to || '')) return '';
    const fmt = (d, withYear) => dayDate(d).toLocaleDateString(locale, withYear ? { month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'long', timeZone: 'UTC' });
    if (period === 'year') return T('sc_range_year', { y: range.from.slice(0, 4) });
    if (period === '3m') return T('sc_range_ab', { a: fmt(range.from, range.from.slice(0, 4) !== range.to.slice(0, 4)), b: fmt(range.to, true) });
    return fmt(range.from, true);
}
// Las N mayores y «Otras» (solo si sobran 2 o más; si sobra una sola se ve completa). Los porcentajes se reparten UNA vez entre todas (suman 100) y «Otras» suma los de las suyas.
function topRows(rows, keep, amountOf) {
    const get = amountOf || ((r) => r.cents);
    const pcts = splitPercents(rows.map(get));
    const all = rows.map((r, i) => ({ ...r, pct: pcts[i] }));
    if (all.length <= keep + 1) return { shown: all, all, others: null };
    const rest = all.slice(keep);
    const others = { key: '_others', n: rest.reduce((a, r) => a + num(r.n), 0), cents: rest.reduce((a, r) => a + num(r.cents), 0), value: rest.reduce((a, r) => a + num(r.value), 0), pct: rest.reduce((a, r) => a + r.pct, 0), count: rest.length };
    return { shown: [...all.slice(0, keep), others], all, others };
}

// ---------------------------------------------------------------- iconos
const IC = {
    prev: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    warn: '<path d="M12 4 3 20h18z"/><path d="M12 10v4.5M12 17.4v.1"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', hourglass: '<path d="M6 3h12M6 21h12M7 3v3.5a5 5 0 0 0 2 4L12 12l-3 1.5a5 5 0 0 0-2 4V21M17 3v3.5a5 5 0 0 1-2 4L12 12l3 1.5a5 5 0 0 1 2 4V21"/>', ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
    users: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.5-3 2.7-4.6 5.5-4.6s5 1.6 5.5 4.6"/><path d="M16 5.8a3 3 0 0 1 0 5.4M17.5 14.6c1.8.5 3 1.9 3.3 4.4"/>',
    flag: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>', pin: '<path d="M9 4h6l-1 5 3 3v1.5H7V12l3-3z"/><path d="M12 13.5V20"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.1M4.5 12h.1M4.5 18h.1"/>',
    cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>', pause: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6M14 9v6"/>', play: '<circle cx="12" cy="12" r="8.5"/><path d="m10.5 8.8 5 3.2-5 3.2z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.7-2.5 1.8s1 1.6 2.5 2 2.5.9 2.5 2-1.1 1.8-2.5 1.8c-1.1 0-2-.4-2.5-1.2M12 6.8V8M12 16v1.2"/>',
    even: '<circle cx="12" cy="12" r="8.5"/><path d="M8 10h8M8 14h8"/>',
};
const iconSvg = (name, cls) => `<svg class="ic-i${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[name] || ''}</svg>`;

// ---------------------------------------------------------------- piezas de dibujo
// H = { T, esc, lang(), locale() }. Todo lo que escribió la persona o vino del servidor pasa por esc().
function ui(H) {
    const { T, esc } = H;
    const lang = () => H.lang(); const loc = () => H.locale();
    const ic = iconSvg;
    const card = (title, body, cls, id, busy) => `<section class="mi-card ic-card${cls ? ` ${cls}` : ''}"${id ? ` id="${id}"` : ''}${busy ? ' aria-busy="true"' : ''}>${title ? `<h2>${esc(title)}</h2>` : ''}${body}</section>`;
    const bar = (width, cls) => `<div class="ic-tr" aria-hidden="true"><i class="ic-fl ${cls}" style="width:${width}%"></i></div>`;
    const sw = (cls) => `<i class="ic-sw ${cls}" aria-hidden="true"></i>`;
    const hint = (text) => `<p class="ic-hint">${ic('down', 'ic-ni')}${esc(text)}</p>`;
    const note = (text) => `<p class="ic-note">${esc(text)}</p>`;
    const seg = (act, label, items, on) => `<div class="ic-seg" role="group" aria-label="${esc(label)}">${items.map(([value, text]) => `<button type="button" data-act="${act}" data-value="${esc(value)}" aria-pressed="${value === on}">${esc(text)}</button>`).join('')}</div>`;
    // «Ver como tabla»: `open` = si ya está abierta; el botón lleva su acción y su clave en data-value
    const tableBlock = (act, key, open, head, rows, noteText) => {
        const btn = `<button type="button" class="ic-tbl-btn" data-act="${act}" data-value="${key}" aria-expanded="${!!open}">${esc(T(open ? 'sc_table_hide' : 'sc_table_show'))}</button>`;
        if (!open) return btn;
        return `${btn}<div class="ic-tbl-w"><table class="ic-tbl"><thead><tr>${head.map((h, i) => `<th scope="col"${i ? '' : ' class="ic-l"'}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row" class="ic-l">${r[0]}</th>${r.slice(1).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${noteText ? `<p class="ic-note">${esc(noteText)}</p>` : ''}`;
    };
    // Anillo con su porcentaje (null = «sin avance»)
    function ring(pct, word, noneWord, ariaText) {
        const r = 40; const c = 2 * Math.PI * r; const on = pct === null ? 0 : (clamp(pct, 0, 100) / 100) * c;
        const center = pct === null ? `<b>—</b><small>${esc(noneWord)}</small>` : `<b>${pct} %</b><small>${esc(word)}</small>`;
        return `<div class="ic-ringw"><svg viewBox="0 0 100 100" role="img" aria-label="${esc(ariaText)}"><circle cx="50" cy="50" r="${r}" class="ic-rtk"/>${on > 0 ? `<circle cx="50" cy="50" r="${r}" class="ic-rfl" stroke-dasharray="${on.toFixed(1)} ${(c - on).toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}</svg><div class="ic-rc">${center}</div></div>`;
    }
    // Una cifra con su nombre; si hay algo y trae acción, se toca. { act, value, icon, kind (b|g|r), label, n, sub, bad, aria, extra }
    function tile(o) {
        const on = o.n > 0; const live = on || !!o.always; // `always`: se puede tocar aunque la cifra sea 0 (p. ej. «0 de 3 metas logradas» sí lleva a las metas)
        const inner = `<span class="ic-t">${ic(o.icon, `ic-${o.kind || 'b'}`)}${esc(o.label)}</span><span class="ic-n">${esc(o.n)}</span><span class="ic-a">${o.sub ? esc(o.sub) : '—'}</span>${live && o.act ? ic('next', 'ic-go') : ''}`;
        const cls = `ic-fc${o.bad && on ? ' bad' : ''}${live ? '' : ' z'}`;
        const label = o.aria || `${o.label}: ${o.n}${o.sub ? ` · ${o.sub}` : ''}`;
        return live && o.act ? `<button type="button" class="${cls}" data-act="${o.act}" data-value="${esc(o.value == null ? '' : o.value)}"${o.extra || ''} aria-label="${esc(label)}">${inner}</button>` : `<div class="${cls}">${inner}</div>`;
    }
    // Gráfico de columnas en SVG propio. opts = { cols: [{ key, label, values: { serie: n }, bold, hat }], series: [{ key, cls, label }], scale: { top, ticks }, fmt(v) → texto de la cifra, tick(v) → texto del eje, aria, labels: 'all' | 'last' | 'none', hatSeries }
    // Las columnas con `hat` (atención) se rayan; la leyenda va aparte (la arma el servicio). Un valor 0 no dibuja barra: se ve una rayita punteada.
    function columns(o) {
        const cols = o.cols; const series = o.series; const ns = series.length;
        const W = 340; const Hh = 176; const L = 34; const R = 336; const Tp = 18; const Bm = 142;
        const top = o.scale.top; const y = (v) => Bm - (v / top) * (Bm - Tp);
        const grid = o.scale.ticks.map((v) => `<line x1="${L}" x2="${R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="${v === 0 ? 'ax' : 'gr'}"/><text x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" class="tx r">${esc(o.tick(v))}</text>`).join('');
        const gw = (R - L) / cols.length; const bw = clamp((gw * 0.78) / ns, 7, 28);
        const body = cols.map((c, i) => {
            const cx = L + gw * i + gw / 2; const x0 = cx - (bw * ns) / 2;
            const lbl = `<text x="${cx.toFixed(1)}" y="${Bm + 16}" class="tx c${c.bold ? ' b' : ''}">${esc(c.label)}</text>`;
            const bars = series.map((s, k) => {
                const v = num((c.values || {})[s.key]); const x = (x0 + bw * k).toFixed(1);
                if (!(v > 0)) return `<line x1="${(x0 + bw * k + 1).toFixed(1)}" x2="${(x0 + bw * (k + 1) - 1).toFixed(1)}" y1="${Bm - 2}" y2="${Bm - 2}" class="ex"/>`;
                const y0 = y(v); const h = Bm - y0; const cls = c.hat && (s.hatOk === undefined || s.hatOk) ? 'sh' : s.cls;
                const val = o.labels === 'none' || (o.labels === 'last' && i !== cols.length - 1) ? '' : `<text x="${(x0 + bw * k + bw / 2).toFixed(1)}" y="${(y0 - 4).toFixed(1)}" class="tx c${c.bold ? ' b' : ''}">${esc(o.fmt(v))}</text>`;
                return `<rect x="${x}" y="${y0.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, h).toFixed(1)}" rx="2" class="${cls}"/>${val}`;
            }).join('');
            return `${bars}${lbl}`;
        }).join('');
        const defs = '<defs><pattern id="sc-hat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="hb1"/><rect width="3" height="6" class="hb2"/></pattern></defs>';
        return `<svg class="sc-cols" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(o.aria)}">${defs}${grid}${body}</svg>`;
    }
    return { ic, card, bar, sw, hint, note, seg, tableBlock, ring, tile, columns, lang, loc };
}

const api = {
    TXT, IC,
    pure: { num, clamp, round1, splitPercents, pctLabel, barWidth, currencySign, compactMoney, niceScale, moneyScale, tickLabel, shortMonth, longMonth, weekdayShort, dayMonth, dayLong, rangeLabel, topRows },
    ui,
};
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiSvcCharts = api;
})();
