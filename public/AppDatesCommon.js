// ---------------------------------------------------------------------------
// App · lo que comparten las pantallas de «Fechas especiales» del EQUIPO (Daniel, 2026-12-17): el dibujo de cada fecha, los íconos de las tradiciones, el conteo («Noche 1 de 9 · 16 al 24 dic»), la tarjeta grande y la
// pantalla «Ver celebración». Lo usan la App (AppInicio.js y AppFechasEspeciales.js) y, después, la Web. Solo DIBUJA: el calendario y las reglas viven en el servidor (endDatesCalendar.js / endDatesUsersDb.js).
// El dibujo y los íconos son los mismos de la App 2 (mi-dates.js). Todo lo que viene del servidor se escapa antes de pintarlo.
// window.AppDates.create({ t, lang, locale }) → { localDate, qs, heroHtml, celebHtml, counterLine, subtitle, artOf, share, … }
// ---------------------------------------------------------------------------
(function () {
const HEX = /^#[0-9a-fA-F]{6}$/;
const svg = (inner, sw) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/><circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none"/>'),
    chev: svg('<path d="M9 5l7 7-7 7"/>', 2.4),
    share: svg('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
    music: svg('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    star: svg('<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>'),
    cup: svg('<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 3v2M12 3v2"/>'),
    gift: svg('<rect x="3" y="9" width="18" height="11" rx="1.5"/><path d="M12 9v11M3 13h18"/><path d="M12 9c-2-4-6-3-5 0 .5 1.5 3 1 5 0zM12 9c2-4 6-3 5 0-.5 1.5-3 1-5 0z"/>'),
    flower: svg('<circle cx="12" cy="12" r="2.4"/><path d="M12 9.6C10.5 6.600 11 3.500 12 3.500s1.500 3.100 0 6.100zM14.400 12c3-1.500 6.100-1 6.100 0s-3.100 1.500-6.100 0zM12 14.400c1.500 3 1 6.100 0 6.100s-1.500-3.100 0-6.100zM9.600 12c-3 1.500-6.100 1-6.100 0s3.100-1.500 6.100 0z"/>'),
    bread: svg('<path d="M4 11a4 4 0 0 1 3-3.900A5 5 0 0 1 17 7a4 4 0 0 1 3 4v1H4z"/><path d="M5 12v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
    heart: svg('<path d="M12 20s-7-4.400-9-9.200C1.800 7.600 3.800 4.500 7 4.500c2 0 3.600 1 5 3 1.400-2 3-3 5-3 3.200 0 5.200 3.100 4 6.300C19 15.600 12 20 12 20z"/>'),
    home: svg('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>'),
    moon: svg('<path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z"/>'),
    flag: svg('<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>'),
    candle: svg('<rect x="9" y="10" width="6" height="11" rx="1"/><path d="M12 3c2 2.500 2 4.500 0 6-2-1.500-2-3.500 0-6z"/>'),
    sparkle: svg('<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z"/>'),
};
// El dibujo de cada estilo (decorativo, arriba a la derecha del encabezado): usa el color de acento de la fecha
const ART = {
    papel: () => { let s = '<path d="M0 6h180" stroke="currentColor" stroke-width="1.5" fill="none" opacity=".7"/>'; for (let i = 0; i < 9; i += 1) { const x = 4 + i * 20; s += `<path d="M${x} 6h16l-8 24z" fill="${i % 2 ? '#fff' : 'currentColor'}" opacity="${i % 2 ? '.85' : '.95'}"/>`; } return s; },
    confetti: () => [[18, 14, 5], [44, 40, 3.5], [70, 12, 4], [98, 34, 5.5], [124, 10, 3.5], [150, 38, 4.5], [168, 16, 3], [30, 64, 3], [86, 62, 4], [140, 70, 3.5], [162, 56, 5], [60, 88, 3]]
        .map(([x, y, r], i) => (i % 3 === 0 ? `<rect x="${x - r}" y="${y - r / 2}" width="${r * 2.4}" height="${r}" rx="1" fill="currentColor" transform="rotate(${i * 27} ${x} ${y})"/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 3 === 1 ? '#fff' : 'currentColor'}" opacity="${i % 3 === 1 ? '.8' : '.95'}"/>`)).join(''),
    rayos: () => { let s = ''; for (let i = 0; i < 9; i += 1) { const a = (Math.PI / 2) * (0.1 + i * 0.1125); s += `<path d="M180 0L${(180 - 150 * Math.cos(a)).toFixed(1)} ${(150 * Math.sin(a)).toFixed(1)}" stroke="${i % 2 ? '#fff' : 'currentColor'}" stroke-width="${i % 2 ? 2 : 3.5}" stroke-linecap="round" opacity="${i % 2 ? '.55' : '.85'}"/>`; } return `${s}<circle cx="180" cy="0" r="18" fill="currentColor" opacity=".9"/>`; },
    pinata: () => `<path d="M120 0v26" stroke="currentColor" stroke-width="2" opacity=".9"/><path d="M120 26l9.500 13 15.500-2.500-5.500 15 12 11-15.500 1-7 14.500-9-12.500-15 3 4-15.500L90 40l15.500 2.500z" fill="currentColor"/><path d="M120 34l5 12-10 0z" fill="#fff" opacity=".75"/><circle cx="120" cy="52" r="6" fill="#fff" opacity=".85"/><circle cx="164" cy="60" r="4" fill="currentColor" opacity=".9"/><rect x="30" y="64" width="9" height="4.500" rx="1" fill="currentColor" transform="rotate(-24 34 66)"/><rect x="150" y="14" width="9" height="4.500" rx="1" fill="#fff" opacity=".8" transform="rotate(30 154 16)"/>`,
    liso: () => '<circle cx="168" cy="14" r="46" fill="currentColor" opacity=".16"/><circle cx="168" cy="14" r="26" fill="currentColor" opacity=".14"/>',
};
const STYLE_IDS = ['fiesta', 'celebracion', 'metas', 'sobrio'];
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const parts = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null; };
const utc = (s) => { const p = parts(s); return p ? Date.UTC(p.y, p.m - 1, p.d) : NaN; };
const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
// «hoy» en el calendario del equipo (el servidor solo lo acepta si está a un día de la fecha de la Ciudad de México)
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// ctx = { t(key, params), lang() → 'es'|'en', locale() → 'es-MX'|'en-US' }. Los textos son los de main.myDates* (los mismos de la Web).
function create(ctx) {
    const T = (k, p) => ctx.t(`main.myDates${k}`, p);
    const fmt = (s, opts) => { const x = utc(s); return Number.isNaN(x) ? '' : new Date(x).toLocaleDateString(ctx.locale(), { ...opts, timeZone: 'UTC' }); };
    const shortDate = (s) => fmt(s, { day: 'numeric', month: 'short' });
    const longDate = (s) => fmt(s, { day: 'numeric', month: 'short', year: 'numeric' });
    const rangeText = (a, b) => {
        const p = parts(a); const q = parts(b);
        if (!p || !q || a === b) return shortDate(a);
        if (p.y === q.y && p.m === q.m) { const mon = fmt(a, { month: 'short' }); return ctx.lang() === 'en' ? `${mon} ${p.d}–${q.d}` : `${p.d} al ${q.d} ${mon}`; }
        return ctx.lang() === 'en' ? `${shortDate(a)} – ${shortDate(b)}` : `${shortDate(a)} al ${shortDate(b)}`;
    };
    const qs = () => `d=${localDate()}&lang=${ctx.lang()}`;
    const kindOf = (c) => T(c.source === 'own' ? 'KindOwn' : c.source === 'sgn' ? 'KindSgn' : 'KindFestive');
    const look = (c) => (c && HEX.test(c.bg || '') && HEX.test(c.accent || '') ? { bg: c.bg, accent: c.accent } : { bg: '#4a5ad8', accent: '#ffffff' });
    const unitOf = (c) => T(c.unit === 'night' ? 'UnitNight' : 'UnitDay');
    // la línea de abajo del título: el conteo si dura varios días; si no, la frase de la fecha
    const subtitle = (c) => (c.active && c.days > 1 && c.counter !== false ? T('Counter', { unit: unitOf(c), i: c.dayIndex, n: c.days, range: rangeText(c.startDate, c.endDate) }) : (c.tagline || ''));
    // dónde va, cuánto falta y hasta cuándo
    const counterLine = (c, today) => {
        if (c.counter === false) return c.tagline || '';
        const now = today || localDate();
        if (c.active && c.days > 1) {
            const left = c.days - c.dayIndex;
            return [T('CounterS', { unit: unitOf(c), i: c.dayIndex, n: c.days }), left > 0 ? (left === 1 ? T('Left1') : T('Left', { n: left })) : T(c.unit === 'night' ? 'LastNight' : 'LastDay'), shortDate(c.endDate)].join(' · ');
        }
        if (c.active) return `${T('Today')} · ${shortDate(c.startDate)}`;
        const n = diffDays(now, c.startDate);
        return [n === 1 ? T('Tomorrow') : n > 1 ? T('InDays', { n }) : '', rangeText(c.startDate, c.endDate)].filter(Boolean).join(' · ');
    };
    const artOf = (c, cls) => { const f = ART[c && c.art] || ART.liso; return `<svg class="${cls || 'fd-art'}" viewBox="0 0 180 100" aria-hidden="true" focusable="false">${f()}</svg>`; };
    // La tarjeta grande de una fecha: dibujo, «16 dic · Fecha festiva», título y conteo
    function heroHtml(c, today) {
        const l = look(c);
        return `<section class="fd-hero" style="--fb:${l.bg};--fa:${l.accent}" aria-label="${esc(c.headline || c.name)}">${artOf(c)}
            <small class="fd-kind">${esc(`${shortDate(c.startDate)} · ${kindOf(c)}`)}</small>
            <h3 class="fd-head">${esc(c.headline || c.name)}</h3>
            <p class="fd-sub">${esc(counterLine(c, today))}</p></section>`;
    }
    // «Ver celebración»: la tarjeta, qué se celebra, tradiciones y a quién pertenece
    function celebHtml(c, today) {
        const trad = (c.traditions || []).map((x) => `<li><i class="fd-trad-ic" aria-hidden="true">${ICON[x.icon] || ICON.sparkle}</i><div><b>${esc(x.title)}</b><span>${esc(x.text)}</span></div></li>`).join('');
        const foot = T(c.source === 'own' ? 'CFootOwn' : c.source === 'sgn' ? 'CFootSgn' : 'CFootAuto');
        return `${heroHtml(c, today)}
            ${c.message ? `<section class="fd-card"><h4>${esc(T('CWhat'))}</h4><p>${esc(c.message)}</p></section>` : ''}
            ${trad ? `<section class="fd-card"><h4>${esc(T('CTrad'))}</h4><ul class="fd-trad">${trad}</ul></section>` : ''}
            <p class="fd-foot">${esc(foot)}</p>`;
    }
    const shareText = (c) => [c.name, c.headline && c.headline !== c.name ? c.headline : '', c.tagline, c.message].filter(Boolean).join('\n');
    // Compartir: la hoja del teléfono si existe; si no, se copia el texto. → 'shared' | 'copied' | 'cancelled' | 'failed'
    async function share(c) {
        const text = shareText(c);
        try { if (navigator.share) { await navigator.share({ title: c.name, text }); return 'shared'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
        try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'failed'; }
    }
    const repeatName = (r) => T(r === 'once' ? 'ROnce' : r === 'monthly' ? 'RMonthly' : 'RYearly');
    const styleName = (id) => T(`S${id.charAt(0).toUpperCase()}${id.slice(1)}`);
    return { localDate, qs, fmt, shortDate, longDate, rangeText, kindOf, look, subtitle, counterLine, artOf, heroHtml, celebHtml, share, shareText, repeatName, styleName, T, esc };
}
window.AppDates = { create, ICON, ART, HEX, STYLE_IDS, localDate };
})();
