// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CALENDARIO · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «gráficos de inicio ... entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiCalCharts (y module.exports para las pruebas de Node). mi-cal.js lo arma con lo que necesita (hoy, zona, capas encendidas, cómo se dice cada fila y cómo se abre un día)
// y lo pinta arriba de la vista Mes, antes del selector Año/Mes/Semana/Día (en las otras vistas no sale: la cuadrícula de horas necesita toda la pantalla):
//   · SIEMPRE visible (compacto): «Tu semana de un vistazo» = 4 cifras tocables: Hoy · Mañana · Próx. 7 días · Por atender (lo que ya venció y sigue sin hacerse).
//   · Con «Ver más gráficos» (se recuerda en este aparato): «Día por día» (7 columnas), «Lo que sigue» (las próximas cosas, ordenadas), «En qué se va tu semana» (por tipo) y «Por atender» (lo vencido, cada fila abre su servicio).
// Reglas: solo lectura (GET /api/public/mi/calendar/overview), solo sus cosas y NUNCA montos. «Pendiente» = no está hecho ni en pausa. Sin nada pendiente ni vencido no se pintan ceros: se dice «tu semana está libre».
// Lo vencido sale en rojo RAYADO con icono y palabra («Por atender», «Venció hace 3 días»): nunca solo con color. Sin internet no se pinta. Todo lo que viene del servidor pasa por esc().
// ---------------------------------------------------------------------------
(function () {
'use strict';

const K = typeof window !== 'undefined' ? window.MiSvcCharts : require('./mi-svc-charts.js');
const LAYER_ORDER = ['events', 'notes', 'finance', 'invoices', 'loans', 'advances'];
const THROTTLE_MS = 1500;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const TXT = {
    es: {
        ccs_title: 'Tu semana de un vistazo', ccs_sub: 'Lo pendiente de hoy, mañana y los próximos 7 días, y lo que ya se te pasó.',
        ccs_t_today: 'Hoy', ccs_t_tomorrow: 'Mañana', ccs_t_week: 'Próx. 7 días', ccs_t_late: 'Por atender',
        ccs_free: 'Tu semana está libre: no hay nada pendiente en los próximos 7 días ni nada vencido.',
        ccs_more: 'Ver más gráficos', ccs_less: 'Ocultar los gráficos', ccs_tap: 'Toca una cifra para ver ese día, la semana o lo vencido.',
        ccs_thing_one: '1 cosa', ccs_thing_many: '{n} cosas',
        ccs_days_title: 'Día por día', ccs_days_sub: 'Cuántas cosas pendientes tienes cada día de los próximos 7 días.', ccs_days_none: 'No hay nada pendiente en los próximos 7 días.',
        ccs_days_aria: 'Cosas pendientes por día, próximos 7 días: {list}', ccs_days_note: 'No cuenta lo que ya está hecho ni lo que dejaste en pausa. Algo de varios días cuenta en cada uno de sus días.', ccs_th_day: 'Día', ccs_th_n: 'Cosas', ccs_th_type: 'Tipo',
        ccs_next_title: 'Lo que sigue', ccs_next_sub: 'Las próximas cosas de tu calendario, en orden. Toca una para ver ese día.', ccs_next_none: 'No hay nada pendiente en los próximos 7 días.', ccs_next_more_one: 'y 1 más', ccs_next_more_many: 'y {n} más', ccs_all_day: 'Todo el día',
        ccs_type_title: 'En qué se va tu semana', ccs_type_sub: 'Cuántas cosas pendientes hay de cada tipo en los próximos 7 días.', ccs_type_note: 'Cada cosa cuenta una sola vez, aunque dure varios días.',
        ccs_late_title: 'Por atender', ccs_late_sub: 'Lo que ya venció y sigue sin hacerse. Toca una para abrirla en su servicio.', ccs_late_none: 'Estás al corriente: no hay nada vencido.', ccs_late_one: 'Venció hace 1 día', ccs_late_many: 'Venció hace {n} días',
        ccs_late_more_one: 'y 1 vencida más', ccs_late_more_many: 'y {n} vencidas más', ccs_late_note: 'Muestra lo que venció en los últimos {n} días y sigue sin hacerse: las más viejas primero.',
        m_cal_ch_tile: 'Te lleva a ver esas cosas: el día de hoy, el de mañana, la semana o lo que ya venció.', m_cal_ch_tile_e: 'Tocas «Hoy» y ves tu día hora por hora.',
        m_cal_ch_day: 'Abre ese día en la vista Día para ver todo lo que tienes.', m_cal_ch_day_e: 'Tocas «Junta» y ves el día de la junta.',
        m_cal_ch_more: 'Muestra u oculta los demás gráficos: día por día, lo que sigue, tipos y lo por atender.', m_cal_ch_more_e: 'Quieres ver qué día de la semana está más cargado.',
        m_cal_ch_table: 'Muestra u oculta los mismos números en una tabla, para leerlos con calma.', m_cal_ch_table_e: 'Prefieres ver cada día en renglones.',
    },
    en: {
        ccs_title: 'Your week at a glance', ccs_sub: 'What is pending today, tomorrow and over the next 7 days, and what has already slipped.',
        ccs_t_today: 'Today', ccs_t_tomorrow: 'Tomorrow', ccs_t_week: 'Next 7 days', ccs_t_late: 'To handle',
        ccs_free: 'Your week is free: nothing pending in the next 7 days and nothing overdue.',
        ccs_more: 'See more charts', ccs_less: 'Hide the charts', ccs_tap: 'Tap a figure to see that day, the week or what is overdue.',
        ccs_thing_one: '1 thing', ccs_thing_many: '{n} things',
        ccs_days_title: 'Day by day', ccs_days_sub: 'How many pending things you have on each of the next 7 days.', ccs_days_none: 'There is nothing pending in the next 7 days.',
        ccs_days_aria: 'Pending things per day, next 7 days: {list}', ccs_days_note: 'It does not count what is already done or what you put on hold. Something that lasts several days counts on each of its days.', ccs_th_day: 'Day', ccs_th_n: 'Things', ccs_th_type: 'Type',
        ccs_next_title: 'What is next', ccs_next_sub: 'The next things in your calendar, in order. Tap one to see that day.', ccs_next_none: 'There is nothing pending in the next 7 days.', ccs_next_more_one: 'and 1 more', ccs_next_more_many: 'and {n} more', ccs_all_day: 'All day',
        ccs_type_title: 'Where your week goes', ccs_type_sub: 'How many pending things there are of each type in the next 7 days.', ccs_type_note: 'Each thing counts once, even if it lasts several days.',
        ccs_late_title: 'To handle', ccs_late_sub: 'What is already overdue and still not done. Tap one to open it in its service.', ccs_late_none: 'You are up to date: nothing is overdue.', ccs_late_one: 'Overdue by 1 day', ccs_late_many: 'Overdue by {n} days',
        ccs_late_more_one: 'and 1 more overdue', ccs_late_more_many: 'and {n} more overdue', ccs_late_note: 'It shows what became overdue in the last {n} days and is still not done: the oldest first.',
        m_cal_ch_tile: 'Takes you to see those things: today, tomorrow, the week or what is already overdue.', m_cal_ch_tile_e: 'You tap “Today” and see your day hour by hour.',
        m_cal_ch_day: 'Opens that day in the Day view to see everything you have.', m_cal_ch_day_e: 'You tap “Meeting” and see the day of the meeting.',
        m_cal_ch_more: 'Shows or hides the other charts: day by day, what is next, types and what to handle.', m_cal_ch_more_e: 'You want to see which day of the week is the busiest.',
        m_cal_ch_table: 'Shows or hides the same numbers as a table, to read them calmly.', m_cal_ch_table_e: 'You prefer to see each day in rows.',
    },
};

function MiCalCharts(H, C) {
    if (!K) return null;
    const { T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', K.TXT.es); H.addTexts('en', K.TXT.en);
    const ST = { data: null, error: false, seq: 0, open: {}, last: 0, timer: 0, sig: '', stale: false, loading: false };
    const P = K.pure; const U = K.ui({ T, esc, lang: () => H.lang(), locale: () => H.locale() });
    const loc = () => H.locale(); const ic = U.ic;
    const things = (n) => T(n === 1 ? 'ccs_thing_one' : 'ccs_thing_many', { n });
    const ready = () => !!(ST.data && navigator.onLine !== false);
    const more = () => !!C.more();
    const sigNow = () => `${C.layers().join(',')}|${C.today()}`;
    const dot = (layer) => `<i class="cc-dot" style="background:${esc(C.layerColor(layer))}" aria-hidden="true"></i>`;
    const tagOf = (it) => (it.layer === 'loans' && it.title ? `${C.layerName(it.layer)} · ${it.title}` : C.layerName(it.layer)); // el préstamo dice con qué aliado
    const dayLabel = (day, today) => { const r = C.relDay(day, today); return r || C.fmtDay(day); };

    // una cifra compacta: nombre a la izquierda y número a la derecha (se toca si hay algo)
    function tile(o) {
        const on = o.n > 0; const label = `${o.label}: ${o.n}`;
        const inner = `<span class="ic-t">${ic(o.icon, `ic-${o.kind || 'b'}`)}${esc(o.label)}</span><span class="ic-n cc-n">${esc(o.n)}</span>`;
        const cls = `ic-fc cc-t${o.bad && on ? ' bad' : ''}${on ? '' : ' z'}`;
        return on ? `<button type="button" class="${cls}" data-act="cal-ch-tile" data-value="${o.value}" aria-label="${esc(label)}">${inner}</button>` : `<div class="${cls}" aria-label="${esc(label)}">${inner}</div>`;
    }

    // ---- siempre: Tu semana de un vistazo
    function hero() {
        if (navigator.onLine === false) return '';
        if (!ST.data && !ST.error) return C.ready() ? U.card(T('ccs_title'), '<div class="ic-ghost" aria-hidden="true"><i></i></div>', 'ic-hero', '', true) : '';
        if (!ready()) return '';
        const d = ST.data; const c = d.counts;
        if (d.empty) return U.card(T('ccs_title'), `<p class="ic-em">${esc(T('ccs_free'))}</p>`, 'ic-hero');
        const tiles = `<div class="ic-fi">${tile({ value: 'today', icon: 'cal', label: T('ccs_t_today'), n: c.today })}${tile({ value: 'tomorrow', icon: 'cal', label: T('ccs_t_tomorrow'), n: c.tomorrow })}${tile({ value: 'week', icon: 'list', label: T('ccs_t_week'), n: c.week })}${tile({ value: 'late', icon: c.late ? 'warn' : 'check', kind: c.late ? 'r' : 'g', bad: true, label: T('ccs_t_late'), n: c.late })}</div>`;
        const btn = `<button type="button" class="ic-link" data-act="cal-ch-more" aria-expanded="${more()}">${esc(T(more() ? 'ccs_less' : 'ccs_more'))}</button>`;
        return U.card(T('ccs_title'), `<p class="ic-sub">${esc(T('ccs_sub'))}</p>${tiles}${btn}`, 'ic-hero');
    }

    // ---- Día por día (7 columnas, una por día)
    function daysCard() {
        const d = ST.data; const head = `<p class="ic-sub">${esc(T('ccs_days_sub'))}</p>`;
        if (!d.counts.week) return U.card(T('ccs_days_title'), `${head}<p class="ic-em">${esc(T('ccs_days_none'))}</p>`);
        const max = Math.max(...d.days.map((x) => x.n));
        const cols = d.days.map((x) => ({ key: x.day, label: `${P.weekdayShort(x.day, loc())} ${Number(x.day.slice(8, 10))}`, values: { v: x.n }, bold: x.day === d.today }));
        const list = d.days.map((x) => `${P.dayLong(x.day, loc())}: ${x.n}`).join('; ');
        const svg = U.columns({ cols, series: [{ key: 'v', cls: 's1' }], scale: P.niceScale(max, true), fmt: (v) => String(Math.round(v)), tick: (v) => String(Math.round(v)), aria: T('ccs_days_aria', { list }), labels: 'all' });
        const table = U.tableBlock('cal-ch-table', 'days', ST.open.days, [T('ccs_th_day'), T('ccs_th_n')], d.days.map((x) => [esc(P.dayLong(x.day, loc())), x.n]), T('ccs_days_note'));
        return U.card(T('ccs_days_title'), `${head}<div class="sc-chart">${svg}</div>${table}`);
    }

    // ---- Lo que sigue (las próximas cosas; tocar abre ese día)
    function nextCard() {
        const d = ST.data; const head = `<p class="ic-sub">${esc(T('ccs_next_sub'))}</p>`;
        if (!d.next.rows.length) return U.card(T('ccs_next_title'), `${head}<p class="ic-em">${esc(T('ccs_next_none'))}</p>`);
        const rows = d.next.rows.map((it) => {
            const title = C.rowTitle(it) || '—'; const when = C.when(it) || (it.layer === 'events' ? T('ccs_all_day') : ''); const day = dayLabel(it.showDay, d.today);
            const sub = [when, tagOf(it)].filter(Boolean).join(' · ');
            return `<button type="button" class="ic-rb ic-tap" data-act="cal-ch-day" data-value="${esc(it.showDay)}" aria-label="${esc(`${title}. ${day}. ${sub}`)}"><div class="ic-rl"><span>${dot(it.layer)}${esc(title)}</span><b>${esc(day)}</b></div><div class="ic-sb">${esc(sub)}</div></button>`;
        }).join('');
        const rest = d.next.more ? `<p class="ic-mu">${esc(T(d.next.more === 1 ? 'ccs_next_more_one' : 'ccs_next_more_many', { n: d.next.more }))}</p>` : '';
        return U.card(T('ccs_next_title'), `${head}${rows}${rest}`);
    }

    // ---- En qué se va tu semana (por tipo)
    function typeCard() {
        const d = ST.data; const head = `<p class="ic-sub">${esc(T('ccs_type_sub'))}</p>`;
        if (!d.byLayer.length) return '';
        const max = Math.max(...d.byLayer.map((x) => x.n));
        const body = d.byLayer.map((x) => `<div class="ic-rb"><div class="ic-rl"><span>${dot(x.layer)}${esc(C.layerName(x.layer))}</span><b>${esc(things(x.n))}</b></div>${U.bar(P.barWidth(x.n, max, 3), 'nt2')}</div>`).join('');
        const table = U.tableBlock('cal-ch-table', 'type', ST.open.type, [T('ccs_th_type'), T('ccs_th_n')], d.byLayer.map((x) => [esc(C.layerName(x.layer)), x.n]), T('ccs_type_note'));
        return U.card(T('ccs_type_title'), `${head}${body}${table}`);
    }

    // ---- Por atender (lo vencido; cada fila abre su servicio)
    function lateCard() {
        const d = ST.data; const L = d.late; const head = `<p class="ic-sub">${esc(T('ccs_late_sub'))}</p>`;
        if (!d.counts.late) return U.card(T('ccs_late_title'), `<p class="ic-em">${ic('check', 'ic-g')} ${esc(T('ccs_late_none'))}</p><p class="ic-mu">${esc(T('ccs_late_note', { n: L.windowDays }))}</p>`, '', 'mi-cal-late');
        const rows = L.rows.map((it) => {
            const title = C.rowTitle(it) || '—'; const go = C.goAttrs(it); const late = T(it.daysLate === 1 ? 'ccs_late_one' : 'ccs_late_many', { n: it.daysLate });
            const inner = `<div class="ic-rl"><span>${dot(it.layer)}${esc(title)}</span>${go ? ic('next', 'ic-ni') : ''}</div><div class="ic-sb"><span class="ic-st bad">${ic('warn')}${esc(late)}</span><span>${esc(tagOf(it))}</span></div>`;
            return go ? `<button type="button" class="ic-rb ic-tap" ${go} aria-label="${esc(`${title}. ${late}. ${tagOf(it)}`)}">${inner}</button>` : `<div class="ic-rb">${inner}</div>`;
        }).join('');
        const rest = L.more ? `<p class="ic-mu">${esc(T(L.more === 1 ? 'ccs_late_more_one' : 'ccs_late_more_many', { n: L.more }))}</p>` : '';
        return U.card(T('ccs_late_title'), `${head}${rows}${rest}<p class="ic-mu">${esc(T('ccs_late_note', { n: L.windowDays }))}</p>`, '', 'mi-cal-late');
    }

    function rest() {
        if (!ready() || ST.data.empty || !more()) return '';
        return `${daysCard()}${nextCard()}${typeCard()}${lateCard()}`;
    }
    const view = () => `${hero()}${rest()}`;

    // ---- datos
    async function load() {
        if (navigator.onLine === false) return;
        const seq = ++ST.seq; ST.last = Date.now(); ST.sig = sigNow(); ST.stale = false; ST.loading = true;
        try {
            const out = await H.api('GET', `/calendar/overview?today=${encodeURIComponent(C.today())}&tz=${encodeURIComponent(C.tz())}&layers=${encodeURIComponent(C.layers().join(','))}`);
            if (seq !== ST.seq) return;
            if (out && out.counts && Array.isArray(out.days) && out.next && out.late) { ST.data = out; ST.error = false; } else ST.error = true;
        } catch (e) { if (seq !== ST.seq) return; ST.error = true; } finally { if (seq === ST.seq) ST.loading = false; }
    }
    // sync(): se llama al pintar la pantalla; lee por primera vez (cuando ya hay lo del mes), cuando cambian las capas o el día, o cuando algo cambió (stale), a lo más una vez cada 1.5 s
    function sync(repaint) {
        if (navigator.onLine === false || !C.ready() || ST.loading || ST.timer) return;
        if (ST.data && !ST.stale && ST.sig === sigNow()) return;
        if (ST.error && !ST.stale && ST.sig === sigNow()) return; // ya falló con esto: no se insiste solo
        const run = async () => { ST.timer = 0; await load(); repaint(); };
        const wait = ST.last + THROTTLE_MS - Date.now();
        if (wait > 0) ST.timer = setTimeout(run, wait); else run();
    }
    const stale = () => { ST.stale = true; };
    function reset() { ST.data = null; ST.error = false; ST.seq += 1; ST.open = {}; ST.last = 0; ST.sig = ''; ST.stale = false; ST.loading = false; if (ST.timer) clearTimeout(ST.timer); ST.timer = 0; }

    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'cal-ch-tile': {
                const today = C.today();
                if (v === 'today') await C.openDay(today);
                else if (v === 'tomorrow') await C.openDay(C.addDays(today, 1));
                else if (v === 'week') await C.openWeek(today);
                else if (v === 'late') { C.setMore(true); H.render(); const el2 = document.getElementById('mi-cal-late'); if (el2 && el2.scrollIntoView) el2.scrollIntoView({ block: 'start' }); }
                break;
            }
            case 'cal-ch-day': if (DAY_RE.test(v || '')) await C.openDay(v); break;
            case 'cal-ch-more': C.setMore(!more()); H.render(); break;
            case 'cal-ch-table': if (['days', 'type'].includes(v)) { ST.open[v] = !ST.open[v]; H.render(); } break;
            default: break;
        }
    }
    return { view, sync, stale, reset, click, load, state: () => ST };
}

const api = { TXT, LAYER_ORDER, MiCalCharts };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiCalCharts = MiCalCharts;
})();
