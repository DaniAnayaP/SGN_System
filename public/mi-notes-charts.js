// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «gráficos de inicio ... entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiNotesCharts (y module.exports para las pruebas de Node). mi-notes.js lo arma con lo que necesita (hoy, zona, abrir un estado o una categoría de la lista) y lo pinta
// arriba de la lista de Notas, antes de los tres números de siempre (Atrasadas · Para hoy · Próximos 7 días), que se quedan donde están:
//   · SIEMPRE visible: «Cómo van tus notas» = anillo con el % hecho de las notas con seguimiento (fecha, estado, plan o evento) y 4 cifras tocables (Por hacer · En curso · Hecho · En pausa) que filtran la lista de abajo.
//   · Con «Ver más gráficos» (se recuerda en este aparato): «Lo que viene» (7 columnas, una por día), «Tu actividad» (8 semanas: creadas y hechas) y «Por categoría» (toca una y filtra la lista).
// Reglas: solo lectura (GET /api/public/mi/notes/overview) y solo CUENTAS: ningún texto de ninguna nota viaja ni se dibuja aquí. Sin notas no se pinta nada (la pantalla ya dice «Nueva nota»); sin seguimiento no hay ceros:
// se invita a ponerle fecha o estado a una nota. Lo atrasado ya lo muestra el número rojo de siempre. Sin internet no se pinta. Todo lo que viene del servidor pasa por esc(); el color de una categoría siempre va con su nombre.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const K = typeof window !== 'undefined' ? window.MiSvcCharts : require('./mi-svc-charts.js');
const STATES = ['todo', 'doing', 'done', 'paused'];
const STATE_ICON = { todo: 'list', doing: 'play', done: 'check', paused: 'pause' };
const STATE_KIND = { todo: 'b', doing: 'b', done: 'g', paused: 'b' };
const TOP_CATS = 6;

const TXT = {
    es: {
        ncs_how: 'Cómo van tus notas', ncs_sub: 'Las notas con fecha, estado, plan o evento: cuántas hay por hacer, en curso, hechas o en pausa.', ncs_prog: 'Avance de tus notas', ncs_ring: 'hecho', ncs_ring_none: 'sin avance', ncs_done_of: '{done} de {n} hechas',
        ncs_loose_one: 'y 1 nota suelta, sin seguimiento', ncs_loose_many: 'y {n} notas sueltas, sin seguimiento', ncs_s_todo: 'Por hacer', ncs_s_doing: 'En curso', ncs_s_done: 'Hecho', ncs_s_paused: 'En pausa',
        ncs_tap: 'Toca un estado para ver esas notas abajo.', ncs_none_tracked: 'Todavía no hay notas con seguimiento. Ponle una fecha o un estado a una nota y aquí verás cómo avanza.', ncs_none_loose_one: 'Tienes 1 nota suelta.', ncs_none_loose_many: 'Tienes {n} notas sueltas.',
        ncs_more: 'Ver más gráficos', ncs_less: 'Ocultar los gráficos', ncs_note_one: '1 nota', ncs_note_many: '{n} notas',
        ncs_next_title: 'Lo que viene', ncs_next_sub: 'Cuántas notas con fecha tocan cada día de esta semana y la próxima.', ncs_next_none: 'No hay notas con fecha en los próximos 7 días.', ncs_next_aria: 'Notas por día, próximos 7 días: {list}', ncs_next_note: 'Cuenta las notas que siguen activas (ni hechas ni en pausa).', ncs_th_day: 'Día', ncs_th_notes: 'Notas',
        ncs_act_title: 'Tu actividad', ncs_act_sub: 'Notas que creaste y notas que terminaste en las últimas 8 semanas (cada semana va de lunes a domingo).', ncs_act_none: 'Todavía no hay movimiento en estas 8 semanas.', ncs_created: 'Creadas', ncs_finished: 'Hechas', ncs_act_aria: 'Notas creadas y hechas por semana, últimas 8 semanas: {list}',
        ncs_act_fact: 'Esta semana — creadas: {created}, hechas: {done}.', ncs_th_week: 'Semana del', ncs_week_of: 'Semana del {day}', ncs_act_note: 'Una nota «hecha» cuenta en la semana en que la terminaste.',
        ncs_cat_title: 'Por categoría', ncs_cat_sub: 'Cuántas notas tienes en cada categoría. Toca una para ver solo esas.', ncs_cat_none: 'Todavía no hay categorías con notas.', ncs_pending_one: '1 sin terminar', ncs_pending_many: '{n} sin terminar', ncs_pending_zero: 'nada sin terminar', ncs_no_cat: 'Sin categoría', ncs_th_cat: 'Categoría', ncs_th_pending: 'Sin terminar', ncs_cats_more: 'Junta {n} categorías', ncs_cat_note: 'Sin terminar = notas con seguimiento que están por hacer o en curso.',
        m_nt_ch_state: 'Muestra abajo, en tu lista, solo las notas que están en ese estado.', m_nt_ch_state_e: 'Tocas «En curso» y ves en qué estás trabajando.',
        m_nt_ch_cat: 'Muestra abajo, en tu lista, solo las notas de esa categoría.', m_nt_ch_cat_e: 'Tocas «Casa» y ves solo las notas de la casa.',
        m_nt_ch_more: 'Muestra u oculta los demás gráficos: lo que viene, tu actividad y tus categorías.', m_nt_ch_more_e: 'Quieres ver cuántas notas tienes esta semana por día.',
        m_nt_ch_table: 'Muestra u oculta los mismos números en una tabla, para leerlos con calma.', m_nt_ch_table_e: 'Prefieres ver cada semana en renglones.',
    },
    en: {
        ncs_how: 'How your notes are doing', ncs_sub: 'Notes with a date, status, plan or event: how many are to do, in progress, done or on hold.', ncs_prog: 'Progress of your notes', ncs_ring: 'done', ncs_ring_none: 'no progress', ncs_done_of: '{done} of {n} done',
        ncs_loose_one: 'and 1 loose note, not tracked', ncs_loose_many: 'and {n} loose notes, not tracked', ncs_s_todo: 'To do', ncs_s_doing: 'In progress', ncs_s_done: 'Done', ncs_s_paused: 'On hold',
        ncs_tap: 'Tap a status to see those notes below.', ncs_none_tracked: 'There are no tracked notes yet. Give a note a date or a status and you will see here how it moves along.', ncs_none_loose_one: 'You have 1 loose note.', ncs_none_loose_many: 'You have {n} loose notes.',
        ncs_more: 'See more charts', ncs_less: 'Hide the charts', ncs_note_one: '1 note', ncs_note_many: '{n} notes',
        ncs_next_title: 'Coming up', ncs_next_sub: 'How many dated notes fall on each day of this week and the next.', ncs_next_none: 'There are no dated notes in the next 7 days.', ncs_next_aria: 'Notes per day, next 7 days: {list}', ncs_next_note: 'It counts the notes that are still active (not done or on hold).', ncs_th_day: 'Day', ncs_th_notes: 'Notes',
        ncs_act_title: 'Your activity', ncs_act_sub: 'Notes you created and notes you finished over the last 8 weeks (each week runs Monday to Sunday).', ncs_act_none: 'There has been no activity in these 8 weeks yet.', ncs_created: 'Created', ncs_finished: 'Done', ncs_act_aria: 'Notes created and done per week, last 8 weeks: {list}',
        ncs_act_fact: 'This week — created: {created}, done: {done}.', ncs_th_week: 'Week of', ncs_week_of: 'Week of {day}', ncs_act_note: 'A “done” note counts in the week you finished it.',
        ncs_cat_title: 'By category', ncs_cat_sub: 'How many notes you have in each category. Tap one to see only those.', ncs_cat_none: 'There are no categories with notes yet.', ncs_pending_one: '1 unfinished', ncs_pending_many: '{n} unfinished', ncs_pending_zero: 'nothing unfinished', ncs_no_cat: 'No category', ncs_th_cat: 'Category', ncs_th_pending: 'Unfinished', ncs_cats_more: 'Adds up {n} categories', ncs_cat_note: 'Unfinished = tracked notes that are to do or in progress.',
        m_nt_ch_state: 'Shows below, in your list, only the notes in that status.', m_nt_ch_state_e: 'You tap “In progress” and see what you are working on.',
        m_nt_ch_cat: 'Shows below, in your list, only the notes of that category.', m_nt_ch_cat_e: 'You tap “Home” and see only the home notes.',
        m_nt_ch_more: 'Shows or hides the other charts: what is coming up, your activity and your categories.', m_nt_ch_more_e: 'You want to see how many notes you have each day this week.',
        m_nt_ch_table: 'Shows or hides the same numbers as a table, to read them calmly.', m_nt_ch_table_e: 'You prefer to see each week in rows.',
    },
};

const THROTTLE_MS = 1500;

function MiNotesCharts(H, C) {
    if (!K) return null;
    const { T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', K.TXT.es); H.addTexts('en', K.TXT.en);
    const ST = { data: null, error: false, seq: 0, open: {}, busy: false, last: 0, timer: 0, again: false };
    const P = K.pure; const U = K.ui({ T, esc, lang: () => H.lang(), locale: () => H.locale() });
    const loc = () => H.locale(); const ic = U.ic;
    const nTxt = (n) => T(n === 1 ? 'ncs_note_one' : 'ncs_note_many', { n });
    const ready = () => !!(ST.data && !ST.data.empty && navigator.onLine !== false);
    const more = () => !!C.more();
    const dayLbl = (day) => `${P.weekdayShort(day, loc())} ${Number(day.slice(8, 10))}`;

    // ---- siempre: Cómo van tus notas
    function hero() {
        if (navigator.onLine === false) return '';
        if (!ST.data && !ST.error) return U.card(T('ncs_how'), '<div class="ic-ghost" aria-hidden="true"><i></i></div>', 'ic-hero', '', true);
        if (!ready()) return '';
        const d = ST.data; const s = d.states;
        let body;
        if (!d.tracked) {
            body = `<p class="ic-em">${esc(T('ncs_none_tracked'))}</p>${d.loose ? `<p class="ic-mu">${esc(T(d.loose === 1 ? 'ncs_none_loose_one' : 'ncs_none_loose_many', { n: d.loose }))}</p>` : ''}`;
        } else {
            const ringEl = U.ring(d.pct, T('ncs_ring'), T('ncs_ring_none'), d.pct === null ? T('ncs_ring_none') : `${d.pct} % ${T('ncs_ring')}`);
            const right = `<div class="ic-rt"><small>${esc(T('ncs_prog'))}</small><div class="ic-big">${esc(T('ncs_done_of', { done: s.done, n: d.tracked }))}</div>${d.loose ? `<span class="ic-mu">${esc(T(d.loose === 1 ? 'ncs_loose_one' : 'ncs_loose_many', { n: d.loose }))}</span>` : ''}</div>`;
            const tiles = `<div class="ic-fi">${STATES.map((k) => U.tile({ act: 'nt-ch-state', value: k, icon: STATE_ICON[k], kind: STATE_KIND[k], label: T(`ncs_s_${k}`), n: s[k], sub: s[k] ? nTxt(s[k]) : '' })).join('')}</div>`;
            body = `<div class="ic-rh">${ringEl}${right}</div>${tiles}${STATES.some((k) => s[k] > 0) ? U.hint(T('ncs_tap')) : ''}`;
        }
        const btn = `<button type="button" class="ic-link" data-act="nt-ch-more" aria-expanded="${more()}">${esc(T(more() ? 'ncs_less' : 'ncs_more'))}</button>`;
        return U.card(T('ncs_how'), `<p class="ic-sub">${esc(T('ncs_sub'))}</p>${body}${btn}`, 'ic-hero');
    }

    // ---- Lo que viene (7 columnas, una por día)
    function upcoming() {
        const d = ST.data; const sum = d.next.reduce((a, x) => a + x.n, 0);
        const head = `<p class="ic-sub">${esc(T('ncs_next_sub'))}</p>`;
        if (!sum) return U.card(T('ncs_next_title'), `${head}<p class="ic-em">${esc(T('ncs_next_none'))}</p>`);
        const max = Math.max(...d.next.map((x) => x.n));
        const cols = d.next.map((x) => ({ key: x.day, label: dayLbl(x.day), values: { v: x.n }, bold: x.day === d.today }));
        const list = d.next.map((x) => `${P.dayLong(x.day, loc())}: ${x.n}`).join('; ');
        const svg = U.columns({ cols, series: [{ key: 'v', cls: 's1' }], scale: P.niceScale(max, true), fmt: (v) => String(Math.round(v)), tick: (v) => String(Math.round(v)), aria: T('ncs_next_aria', { list }), labels: 'all' });
        const table = U.tableBlock('nt-ch-table', 'next', ST.open.next, [T('ncs_th_day'), T('ncs_th_notes')], d.next.map((x) => [esc(P.dayLong(x.day, loc())), x.n]), T('ncs_next_note'));
        return U.card(T('ncs_next_title'), `${head}<div class="sc-chart">${svg}</div>${table}`);
    }

    // ---- Tu actividad (8 semanas: creadas y hechas)
    function activity() {
        const d = ST.data; const w = d.weeks; const any = w.some((x) => x.created || x.done);
        const head = `<p class="ic-sub">${esc(T('ncs_act_sub'))}</p>`;
        if (!any) return U.card(T('ncs_act_title'), `${head}<p class="ic-em">${esc(T('ncs_act_none'))}</p>`);
        const max = Math.max(...w.map((x) => Math.max(x.created, x.done)));
        const lbl = (x, i) => (i === 0 || x.from.slice(5, 7) !== w[i - 1].from.slice(5, 7) ? P.dayMonth(x.from, loc()) : String(Number(x.from.slice(8, 10))));
        const cols = w.map((x, i) => ({ key: x.from, label: lbl(x, i), values: { c: x.created, d: x.done }, bold: i === w.length - 1 }));
        const list = w.map((x) => `${T('ncs_week_of', { day: P.dayMonth(x.from, loc()) })}: ${T('ncs_created')} ${x.created}, ${T('ncs_finished')} ${x.done}`).join('; ');
        const svg = U.columns({ cols, series: [{ key: 'c', cls: 's1' }, { key: 'd', cls: 's2' }], scale: P.niceScale(max, true), fmt: (v) => String(Math.round(v)), tick: (v) => String(Math.round(v)), aria: T('ncs_act_aria', { list }), labels: 'all' });
        const legend = `<p class="sc-lg"><span>${U.sw('pb')}${esc(T('ncs_created'))}</span><span>${U.sw('gg')}${esc(T('ncs_finished'))}</span></p>`;
        const now = w[w.length - 1]; const fact = now.created || now.done ? `<p class="ic-tx2">${esc(T('ncs_act_fact', { created: now.created, done: now.done }))}</p>` : '';
        const table = U.tableBlock('nt-ch-table', 'act', ST.open.act, [T('ncs_th_week'), T('ncs_created'), T('ncs_finished')], w.map((x) => [esc(P.dayMonth(x.from, loc())), x.created, x.done]), T('ncs_act_note'));
        return U.card(T('ncs_act_title'), `${head}${legend}<div class="sc-chart">${svg}</div>${fact}${table}`);
    }

    // ---- Por categoría (tocable: filtra la lista)
    function byCategory() {
        const d = ST.data;
        const rows = d.cats.map((c) => ({ key: String(c.id), name: c.name, color: c.color, icon: c.icon, n: c.n, pending: c.pending, value: c.n }));
        if (d.noCat.n) rows.push({ key: 'none', name: T('ncs_no_cat'), color: 'gray', icon: '', n: d.noCat.n, pending: d.noCat.pending, value: d.noCat.n });
        const head = `<p class="ic-sub">${esc(T('ncs_cat_sub'))}</p>`;
        if (!rows.length) return U.card(T('ncs_cat_title'), `${head}<p class="ic-em">${esc(T('ncs_cat_none'))}</p>`);
        rows.sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
        const { shown, all } = P.topRows(rows, TOP_CATS, (r) => r.n);
        const max = Math.max(...shown.map((r) => r.n));
        const pend = (r) => (r.pending ? T(r.pending === 1 ? 'ncs_pending_one' : 'ncs_pending_many', { n: r.pending }) : T('ncs_pending_zero'));
        const body = shown.map((r) => {
            if (r.key === '_others') return `<div class="ic-rb"><div class="ic-rl"><span>${esc(T('sc_others'))}</span><b>${esc(nTxt(r.n))}</b></div>${U.bar(P.barWidth(r.n, max, 3), 'nt2')}<div class="ic-sb">${esc(T('ncs_cats_more', { n: r.count }))}</div></div>`;
            const inner = `<div class="ic-rl"><span>${C.catDot({ color: r.color })}${esc(r.name)}</span><b>${esc(nTxt(r.n))}</b></div>${U.bar(P.barWidth(r.n, max, 3), 'nt2')}<div class="ic-sb">${esc(pend(r))}</div>`;
            return `<button type="button" class="ic-rb ic-tap" data-act="nt-ch-cat" data-value="${esc(r.key)}" aria-label="${esc(`${r.name}: ${nTxt(r.n)} · ${pend(r)}`)}">${inner}</button>`;
        }).join('');
        const table = U.tableBlock('nt-ch-table', 'cat', ST.open.cat, [T('ncs_th_cat'), T('ncs_th_notes'), T('ncs_th_pending')], all.map((r) => [esc(r.name), r.n, r.pending]), T('ncs_cat_note'));
        return U.card(T('ncs_cat_title'), `${head}${body}${table}`);
    }

    function rest() {
        if (!ready() || !more()) return '';
        return `${upcoming()}${activity()}${byCategory()}`;
    }
    const view = () => `${hero()}${rest()}`;

    // ---- datos (se vuelven a leer cuando la lista cambia, sin ráfagas)
    async function load() {
        if (navigator.onLine === false) return;
        const seq = ++ST.seq; ST.last = Date.now();
        try {
            const out = await H.api('GET', `/notes/overview?today=${encodeURIComponent(C.today())}&tz=${encodeURIComponent(C.tz())}`);
            if (seq !== ST.seq) return;
            if (out && out.states && Array.isArray(out.weeks) && Array.isArray(out.next) && Array.isArray(out.cats)) { ST.data = out; ST.error = false; } else ST.error = true;
        } catch (e) { if (seq !== ST.seq) return; ST.error = true; }
    }
    // touch(): «algo cambió en la lista»: vuelve a leer, a lo más una vez cada 1.5 s (si llegan varios avisos juntos, uno solo al final), y repinta con `repaint`
    function touch(repaint) {
        if (navigator.onLine === false) return;
        const run = async () => { ST.timer = 0; await load(); repaint(); };
        const wait = ST.last + THROTTLE_MS - Date.now();
        if (ST.timer) return;
        if (wait > 0) ST.timer = setTimeout(run, wait); else run();
    }
    function reset() { ST.data = null; ST.error = false; ST.seq += 1; ST.open = {}; ST.last = 0; if (ST.timer) clearTimeout(ST.timer); ST.timer = 0; }

    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'nt-ch-state': if (STATES.includes(v)) await C.setStatus(v); break;
            case 'nt-ch-cat': if (v === 'none' || /^\d{1,12}$/.test(v || '')) await C.openCat(v); break;
            case 'nt-ch-more': C.setMore(!more()); H.render(); break;
            case 'nt-ch-table': if (['next', 'act', 'cat'].includes(v)) { ST.open[v] = !ST.open[v]; H.render(); } break;
            default: break;
        }
    }
    return { view, load, touch, reset, click, state: () => ST };
}

const api = { TXT, STATES, TOP_CATS, MiNotesCharts };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiNotesCharts = MiNotesCharts;
})();
