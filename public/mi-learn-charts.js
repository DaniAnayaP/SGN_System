// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · APRENDER · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiLearnCharts (y module.exports para las pruebas de Node). mi-learn.js lo arma con lo que necesita (textos, pintado) y lo muestra arriba de la lista de videos.
//   · SIN LECTURA NUEVA: todo se calcula en el aparato con lo que GET /api/public/mi/learn ya trae (videos, si los vio y cuándo). Por eso no hay ruta ni tabla nueva, y el panel solo ve lo que la persona ya ve en su lista.
//   · NO INVENTA: no hay «racha» ni «meta»: solo cuántos videos vio, cuántos le faltan, cuáles son nuevos y en qué meses marcó videos como vistos (por el día que ella los marcó, en su hora).
//   · Aprender no tiene nada «malo» que pintar de rojo: lo pendiente va en azul y lo visto en verde azulado; «Nuevos» lleva su icono y su palabra. Sin videos publicados no se grafica nada (la pantalla ya invita: «tu negocio todavía no publica videos»).
//   · «Indagar»: tocar una cifra, un negocio o un servicio deja abajo solo esos videos (callbacks goFilter / goBiz / goSvc de mi-learn.js). Las piezas de dibujo son las compartidas (mi-svc-charts.js).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const MONTHS = 6;        // «Tu constancia»: los últimos 6 meses (con el actual)
const GROUP_TOP = 6;     // cuántos negocios/servicios se dibujan; los demás van en «Y N más» y en la tabla

const TXT = {
    es: {
        lrc_how: 'Cómo vas con tus videos', lrc_ring_word: 'visto', lrc_ring_aria: 'Has visto el {p} por ciento de los videos', lrc_left: 'Por ver', lrc_of_total: 'de {total} videos · ya viste {seen}',
        lrc_done: 'Estás al día: ya viste todo', lrc_seen_sub: '{seen} de {total} videos vistos', lrc_c_seen: 'Vistos', lrc_c_pending: 'Por ver', lrc_c_new: 'Nuevos', lrc_tap_tiles: 'Toca una cifra para ver esos videos abajo',
        lrc_biz_title: 'Por negocio', lrc_biz_sub: 'Cuántos videos de cada negocio ya viste', lrc_svc_title: 'Por servicio', lrc_svc_sub: 'Cuántos videos de cada servicio ya viste', lrc_general: 'General (sin servicio)',
        lrc_x_of_y: '{seen} de {total}', lrc_missing_one: 'Falta 1', lrc_missing_n: 'Faltan {n}', lrc_new_one: '1 nuevo', lrc_new_n: '{n} nuevos', lrc_up_to_date: 'Al día', lrc_more: 'Y {n} más (están en la tabla)',
        lrc_tap_biz: 'Toca un negocio para ver sus videos abajo', lrc_tap_svc: 'Toca un servicio para ver sus videos abajo',
        lrc_mo_title: 'Tu constancia', lrc_mo_sub: 'Videos que marcaste como vistos, mes por mes', lrc_mo_summary: 'Viste videos en {a} de los últimos {m} meses.', lrc_mo_note: 'Cuenta el día en que marcaste cada video como visto, en tu hora.',
        lrc_this_month: 'este mes', lrc_videos_one: '1 video', lrc_videos_many: '{n} videos', lrc_mo_none: 'Sin videos vistos',
        lrc_th_name: 'Nombre', lrc_th_seen: 'Vistos', lrc_th_total: 'Total', lrc_th_pending: 'Por ver', lrc_th_month: 'Mes', lrc_th_videos: 'Videos vistos',
        lrc_filter_on: 'Mostrando: {s}', lrc_filter_clear: 'Ver todos', lrc_filter_none: 'No hay videos en ese grupo.', lrc_f_new: 'Nuevos', lrc_f_pending: 'Por ver', lrc_f_seen: 'Vistos',
        // Modo ayuda (mi-help.js los enlaza por su data-act: BY_ACT['learn-ic-…'] = 'learn_ic_…')
        m_learn_ic_go: 'Deja abajo solo los videos de esa cifra: vistos, por ver o nuevos.', m_learn_ic_go_e: 'Tocas «Por ver» y ves lo que te falta.',
        m_learn_ic_biz: 'Deja abajo solo los videos de ese negocio.', m_learn_ic_biz_e: 'Tocas el negocio y ves sus videos.',
        m_learn_ic_svc: 'Deja abajo solo los videos de ese servicio.', m_learn_ic_svc_e: 'Quieres ver los videos del servicio que más usas.',
        m_learn_ic_clear: 'Quita el filtro y vuelve a mostrar todos los videos.', m_learn_ic_clear_e: 'Ya viste los nuevos y quieres ver todos.',
        m_learn_ic_table: 'Muestra u oculta las mismas cifras del gráfico en una tabla.', m_learn_ic_table_e: 'Para leer cada número con calma.',
    },
    en: {
        lrc_how: 'How you are doing with your videos', lrc_ring_word: 'watched', lrc_ring_aria: 'You have watched {p} percent of the videos', lrc_left: 'To watch', lrc_of_total: 'of {total} videos · you watched {seen}',
        lrc_done: 'You are up to date: you watched everything', lrc_seen_sub: '{seen} of {total} videos watched', lrc_c_seen: 'Watched', lrc_c_pending: 'To watch', lrc_c_new: 'New', lrc_tap_tiles: 'Tap a figure to see those videos below',
        lrc_biz_title: 'By business', lrc_biz_sub: 'How many videos of each business you already watched', lrc_svc_title: 'By service', lrc_svc_sub: 'How many videos of each service you already watched', lrc_general: 'General (no service)',
        lrc_x_of_y: '{seen} of {total}', lrc_missing_one: '1 left', lrc_missing_n: '{n} left', lrc_new_one: '1 new', lrc_new_n: '{n} new', lrc_up_to_date: 'Up to date', lrc_more: 'And {n} more (they are in the table)',
        lrc_tap_biz: 'Tap a business to see its videos below', lrc_tap_svc: 'Tap a service to see its videos below',
        lrc_mo_title: 'Your consistency', lrc_mo_sub: 'Videos you marked as watched, month by month', lrc_mo_summary: 'You watched videos in {a} of the last {m} months.', lrc_mo_note: 'It counts the day you marked each video as watched, in your time.',
        lrc_this_month: 'this month', lrc_videos_one: '1 video', lrc_videos_many: '{n} videos', lrc_mo_none: 'No videos watched',
        lrc_th_name: 'Name', lrc_th_seen: 'Watched', lrc_th_total: 'Total', lrc_th_pending: 'To watch', lrc_th_month: 'Month', lrc_th_videos: 'Videos watched',
        lrc_filter_on: 'Showing: {s}', lrc_filter_clear: 'See all', lrc_filter_none: 'There are no videos in that group.', lrc_f_new: 'New', lrc_f_pending: 'To watch', lrc_f_seen: 'Watched',
        // Help mode (mi-help.js links them by data-act: BY_ACT['learn-ic-…'] = 'learn_ic_…')
        m_learn_ic_go: 'Leaves below only the videos of that figure: watched, to watch or new.', m_learn_ic_go_e: 'You tap “To watch” and see what you still have left.',
        m_learn_ic_biz: 'Leaves below only the videos of that business.', m_learn_ic_biz_e: 'You tap the business and see its videos.',
        m_learn_ic_svc: 'Leaves below only the videos of that service.', m_learn_ic_svc_e: 'You want to see the videos of the service you use the most.',
        m_learn_ic_clear: 'Removes the filter and shows all the videos again.', m_learn_ic_clear_e: 'You saw the new ones and want to see them all.',
        m_learn_ic_table: 'Shows or hides the same figures of the chart as a table.', m_learn_ic_table_e: 'To read each number calmly.',
    },
};

// ---------------------------------------------------------------- piezas puras (se prueban solas)
// «AAAA-MM» de un instante en la zona de la persona (zona inválida o vacía → la del aparato)
function monthKey(ms, tz) {
    let parts;
    try { parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined, year: 'numeric', month: '2-digit' }).formatToParts(new Date(ms)); } catch (e) { parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit' }).formatToParts(new Date(ms)); }
    const get = (t) => (parts.find((p) => p.type === t) || {}).value;
    return `${get('year')}-${get('month')}`;
}
// Los últimos n meses terminando en el de «ahora», del más viejo al más nuevo
function lastMonths(nowMs, tz, n) {
    const [y, m] = monthKey(nowMs, tz).split('-').map(Number);
    const out = [];
    for (let i = n - 1; i >= 0; i -= 1) { const d = new Date(Date.UTC(y, m - 1 - i, 1)); out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`); }
    return out;
}
const byPendingThenName = (a, b) => (b.total - b.seen) - (a.total - a.seen) || String(a.name).localeCompare(String(b.name));
// Todo el panel sale de los videos de la lista. Devuelve números ya contados; no toca el DOM.
function summarize(videos, opts) {
    const o = opts || {}; const list = Array.isArray(videos) ? videos : [];
    const total = list.length; const seen = list.filter((v) => v.seen).length;
    const out = { total, seen, pending: total - seen, newN: list.filter((v) => v.isNew && !v.seen).length, pct: total ? Math.round((seen / total) * 100) : null };
    const biz = new Map(); const svc = new Map();
    for (const v of list) {
        const bk = String(v.linkId); const b = biz.get(bk) || { key: bk, name: v.businessName || '', total: 0, seen: 0, newN: 0 };
        b.total += 1; if (v.seen) b.seen += 1; else if (v.isNew) b.newN += 1; biz.set(bk, b);
        const name = String(v.serviceName || '').trim(); const s = svc.get(name) || { key: name, name, total: 0, seen: 0, newN: 0 };
        s.total += 1; if (v.seen) s.seen += 1; else if (v.isNew) s.newN += 1; svc.set(name, s);
    }
    out.biz = Array.from(biz.values()).sort(byPendingThenName);
    out.svc = Array.from(svc.values()).sort(byPendingThenName);
    const keys = lastMonths(o.nowMs === undefined ? Date.now() : o.nowMs, o.tz, o.months || MONTHS);
    const counts = new Map(keys.map((k) => [k, 0]));
    for (const v of list) {
        if (!v.seen || !v.seenAt) continue;
        const t = Date.parse(v.seenAt); if (Number.isNaN(t)) continue;
        const k = monthKey(t, o.tz); if (counts.has(k)) counts.set(k, counts.get(k) + 1);
    }
    out.months = keys.map((key) => ({ key, n: counts.get(key) }));
    out.monthsActive = out.months.filter((x) => x.n > 0).length;
    return out;
}
// ¿Este video entra en el filtro del panel? f = '' | 'new' | 'pending' | 'seen' | 'svc:<nombre>' («svc:» a secas = los de «General»)
function matches(v, f) {
    if (!f) return true;
    if (f === 'new') return !!v.isNew && !v.seen;
    if (f === 'pending') return !v.seen;
    if (f === 'seen') return !!v.seen;
    if (f.startsWith('svc:')) return String(v.serviceName || '').trim() === f.slice(4);
    return true;
}

// ---------------------------------------------------------------- el módulo que usa mi-learn.js
// C = { tz(), goFilter(kind), goBiz(linkId), goSvc(name) }
function MiLearnCharts(H, C) {
    const K = (typeof window !== 'undefined' && window.MiSvcCharts) || require('./mi-svc-charts.js');
    const { T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const ST = { open: {}, busy: false };
    const k = K.kit(H, 'learn-ic', ST); const P = K.pure;
    const videosTxt = (n) => T(n === 1 ? 'lrc_videos_one' : 'lrc_videos_many', { n });
    const groupName = (g, isSvc) => (isSvc && !g.name ? T('lrc_general') : g.name);
    const missingTxt = (n) => T(n === 1 ? 'lrc_missing_one' : 'lrc_missing_n', { n });
    const newTxt = (n) => T(n === 1 ? 'lrc_new_one' : 'lrc_new_n', { n });

    // ---- bloque 1: cómo vas (anillo + por ver + barra + cifras que se tocan)
    function hero(s) {
        const done = s.pending === 0;
        const right = `<div class="sc-rt"><small>${esc(T('lrc_left'))}</small><div class="sc-big">${esc(s.pending)}</div>${done ? `<span class="sc-st">${k.ic('check')}${esc(T('lrc_done'))}</span>` : ''}<span class="sc-mu">${esc(T('lrc_of_total', { total: s.total, seen: s.seen }))}</span></div>`;
        const tiles = [
            { kind: 'g', icon: 'check', label: T('lrc_c_seen'), n: s.seen, value: 'seen' },
            { kind: 'b', icon: 'hourglass', label: T('lrc_c_pending'), n: s.pending, value: 'pending' },
            { kind: 'v', icon: 'play', label: T('lrc_c_new'), n: s.newN, value: 'new' },
        ].filter((t) => t.n > 0).map((t) => k.tile({ ...t, act: 'learn-ic-go' })).join('');
        return k.card(T('lrc_how'), `<div class="sc-rh">${k.ring(s.pct, T('lrc_ring_word'), T('lrc_ring_aria', { p: s.pct }))}${right}</div><p class="sc-mu">${esc(T('lrc_seen_sub', { seen: s.seen, total: s.total }))}</p>${k.stack([['g', s.seen], ['b', s.pending]], 100)}${k.legend([['gg', T('lrc_c_seen')], ['bl', T('lrc_c_pending')]])}<div class="sc-fi">${tiles}</div>${k.hint(T('lrc_tap_tiles'))}`, 'sc-hero');
    }

    // ---- bloques 2 y 3: por negocio / por servicio (cuántos vio de cada uno). Solo cuando hay más de uno que comparar
    function groups(list, isSvc, act, title, sub, tapKey, tableKey) {
        if (list.length < 2) return '';
        const top = list.slice(0, GROUP_TOP);
        const rows = top.map((g) => {
            const pending = g.total - g.seen; const name = groupName(g, isSvc);
            const subTxt = pending > 0 ? `${esc(missingTxt(pending))}${g.newN ? ` · ${esc(newTxt(g.newN))}` : ''}` : `${k.ic('check', 'sc-g')}${esc(T('lrc_up_to_date'))}`;
            return k.row({
                label: esc(name), value: T('lrc_x_of_y', { seen: g.seen, total: g.total }), width: P.barWidth(g.seen, g.total, 6), cls: 'gg', sub: subTxt,
                attrs: ` data-act="${act}" data-value="${esc(isSvc ? `n:${g.name}` : g.key)}"`, aria: `${name}: ${T('lrc_x_of_y', { seen: g.seen, total: g.total })} · ${pending > 0 ? missingTxt(pending) : T('lrc_up_to_date')}`,
            });
        }).join('');
        const more = list.length > top.length ? `<p class="sc-mu">${esc(T('lrc_more', { n: list.length - top.length }))}</p>` : '';
        const table = k.table(tableKey, [T('lrc_th_name'), T('lrc_th_seen'), T('lrc_th_total'), T('lrc_th_pending')], list.map((g) => [esc(groupName(g, isSvc)), g.seen, g.total, g.total - g.seen]));
        return k.card(title, `<p class="sc-sub">${esc(sub)}</p>${rows}${more}${k.hint(T(tapKey))}${table}`);
    }

    // ---- bloque 4: tu constancia (videos marcados como vistos, mes por mes). Solo si ya hay alguno marcado en esos meses
    function months(s) {
        if (!s.monthsActive) return '';
        const max = Math.max(...s.months.map((x) => x.n), 0); const nowKey = s.months[s.months.length - 1].key;
        const label = (key) => { const sm = P.shortMonth(key, H.locale()); return `${sm} ${key.slice(0, 4)}${key === nowKey ? ` · ${T('lrc_this_month')}` : ''}`; };
        const rows = s.months.map((x) => k.row({ label: esc(label(x.key)), value: x.n ? videosTxt(x.n) : '—', width: P.barWidth(x.n, max, 6), cls: 'bl', sub: x.n ? '' : esc(T('lrc_mo_none')), zero: !x.n })).join('');
        const table = k.table('months', [T('lrc_th_month'), T('lrc_th_videos')], s.months.map((x) => [esc(label(x.key)), x.n]));
        return k.card(T('lrc_mo_title'), `<p class="sc-sub">${esc(T('lrc_mo_sub'))}</p><p class="sc-mu"><b>${esc(T('lrc_mo_summary', { a: s.monthsActive, m: s.months.length }))}</b></p>${rows}${k.note(T('lrc_mo_note'), 'clock')}${table}`);
    }

    // ---- el panel completo (arriba de la lista). '' = nada que dibujar (sin videos o sin lectura) → la pantalla queda como siempre
    function view(d) {
        if (!d || d.failed || !Array.isArray(d.videos) || !d.videos.length) return '';
        const s = summarize(d.videos, { nowMs: Date.now(), tz: C.tz() });
        return `<div class="sc-panel" id="mi-learn-panel">${hero(s)}${groups(s.biz, false, 'learn-ic-biz', T('lrc_biz_title'), T('lrc_biz_sub'), 'lrc_tap_biz', 'biz')}${groups(s.svc, true, 'learn-ic-svc', T('lrc_svc_title'), T('lrc_svc_sub'), 'lrc_tap_svc', 'svc')}${months(s)}</div>`;
    }
    function reset() { ST.open = {}; ST.busy = false; }

    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'learn-ic-go': if (['new', 'pending', 'seen'].includes(v)) C.goFilter(v); break;
            case 'learn-ic-biz': if (v) C.goBiz(v); break;
            case 'learn-ic-svc': if (typeof v === 'string' && v.startsWith('n:')) C.goSvc(v.slice(2)); break;
            case 'learn-ic-table': if (['biz', 'svc', 'months'].includes(v)) { ST.open[v] = !ST.open[v]; H.render(); } break;
            default: break;
        }
    }
    return { view, reset, click, pure: { matches }, state: () => ST };
}

const api = { TXT, MONTHS, pure: { monthKey, lastMonths, summarize, matches }, MiLearnCharts };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiLearnCharts = MiLearnCharts;
})();
