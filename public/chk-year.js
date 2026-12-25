// ---------------------------------------------------------------------------
// Checador de Umbral (App 2) · «Tu año» dentro de «Mi jornada» (Daniel, 2026-12-23: «al momento de crearla, me muestre todo el año, para así yo mismo poner en caso de días festivos, si es festivo, asueto,
// descanso obligatorio»; «si vengan marcados como descanso»). Este archivo NO hace nada al cargarse: solo define `window.ChkYear`; lo arma chk-jor.js.
// Se ve el año en 12 meses chiquitos → se toca un mes → se toca un día → «¿Qué es este día?». Se guarda solo (PUT /chkp/year). Un día marcado como descanso, festivo, vacaciones… no cuenta como falta.
// El mismo dibujo, SOLO PARA LEER (`readOnly` + `source`), enseña el año que le armó su negocio («solo lo ve el empleado aquí en la app Umbral»).
// «Mi equipo» lo reusa (chk-team.js) con `source` y `save` del grupo, sus `marks`, sus textos (`title`, `note`, `resetText`) y `reload` (lo de una persona se ve encima de lo del grupo: se vuelve a pedir).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        cy_t: 'Tu año {y}', cy_prev: 'Año anterior', cy_next: 'Año que sigue', cy_mprev: 'Mes anterior', cy_mnext: 'Mes que sigue', cy_back: 'Todo el año', cy_hint: 'Toca un mes para abrirlo.', cy_hint_m: 'Toca un día y di qué es.',
        cy_official: 'Los descansos obligatorios ya vienen marcados. Si alguno sí lo trabajas, tócalo y cámbialo.', cy_scope: 'Vale para las jornadas que pones tú. No cambia el horario de tu grupo ni de tu empresa.',
        cy_k_work: 'Trabajo', cy_k_rest: 'Descanso', cy_k_cal: 'Obligatorio · Festivo · Asueto', cy_k_per: 'Vacaciones · Incapacidad · Permiso',
        cy_m_work: 'Trabajo', cy_m_rest: 'Descanso', cy_m_obl: 'Descanso obligatorio', cy_m_fes: 'Festivo', cy_m_asu: 'Asueto', cy_m_vac: 'Vacaciones', cy_m_inc: 'Incapacidad', cy_m_per: 'Permiso',
        cy_q: '¿Qué es este día?', cy_to: 'Hasta', cy_multi: 'Marcar varios días seguidos', cy_reset: 'Dejarlo como dice mi horario', cy_close: 'Cerrar', cy_saved: 'Listo.', cy_saved_n: 'Listo: {n} días.', cy_none_vac: 'Esos días ya son de descanso: no gastan vacaciones.',
        cy_bad_to: 'La fecha final va después de la inicial (hasta 62 días).', cy_n_obl: '{n} obligatorio(s)', cy_n_fes: '{n} festivo o asueto', cy_n_vac: '{n} de vacaciones', cy_n_inc: '{n} de incapacidad o permiso',
        cy_ro: 'Lo arma {b}. Aquí solo lo ves; si algo no está bien, avísale a RH.', cy_ro_t: 'El año en {b}', cy_loading: 'Cargando tu año…', cy_fail: 'No pudimos traer tu año.', cy_retry: 'Volver a intentar', cy_change: 'Cambiar', cy_days_range: '{a} a {b}',
        cy_by_fortnight: 'Por catorcena', cy_by_half: 'Por quincena', cy_by_month: 'Por mes', cy_meal: 'Comida {m}', cy_meal_range: '{m} para comer entre {a} y {b}', cy_nomeal: 'Sin comida', cy_week: '{t} a la semana',
        m_chk_j_edit: 'Abre tu horario para cambiarlo.', m_chk_j_edit_e: 'Ahora entras a las 8 y antes a las 9.', m_chk_j_view: 'Regresa a tu año.', m_chk_j_view_e: 'Ya revisaste tu horario.',
        m_chk_y_prev: 'Ve el año anterior.', m_chk_y_prev_e: 'Para revisar lo que marcaste.', m_chk_y_next: 'Ve el año que sigue.', m_chk_y_next_e: 'Puedes marcar tus vacaciones desde hoy.',
        m_chk_y_month: 'Abre ese mes en grande.', m_chk_y_month_e: 'Tocas «Abr» para marcar Semana Santa.', m_chk_y_mprev: 'Ve el mes anterior.', m_chk_y_mprev_e: 'De septiembre a agosto.', m_chk_y_mnext: 'Ve el mes que sigue.', m_chk_y_mnext_e: 'De septiembre a octubre.',
        m_chk_y_back: 'Regresa a los 12 meses.', m_chk_y_back_e: 'Ya terminaste ese mes.', m_chk_y_day: 'Te pregunta qué es ese día.', m_chk_y_day_e: 'El 24 de diciembre es asueto.',
        m_chk_y_set: 'Marca el día con eso y lo guarda.', m_chk_y_set_e: '«Vacaciones»: ese día no cuenta como falta.', m_chk_y_multi: 'Deja marcar varios días seguidos de una vez.', m_chk_y_multi_e: 'Vacaciones del 19 al 30: tus descansos de en medio no se gastan.',
        m_chk_y_retry: 'Vuelve a pedir tu año.', m_chk_y_retry_e: 'Cuando regresa la señal.',
    },
    en: {
        cy_t: 'Your year {y}', cy_prev: 'Previous year', cy_next: 'Next year', cy_mprev: 'Previous month', cy_mnext: 'Next month', cy_back: 'Whole year', cy_hint: 'Tap a month to open it.', cy_hint_m: 'Tap a day and say what it is.',
        cy_official: 'Official holidays come already marked. If you do work one of them, tap it and change it.', cy_scope: 'Applies to the schedules you set yourself. It does not change your group’s or your company’s hours.',
        cy_k_work: 'Work', cy_k_rest: 'Rest', cy_k_cal: 'Official · Holiday · Day off given', cy_k_per: 'Vacation · Sick leave · Permission',
        cy_m_work: 'Work', cy_m_rest: 'Rest', cy_m_obl: 'Official holiday', cy_m_fes: 'Holiday', cy_m_asu: 'Day off given', cy_m_vac: 'Vacation', cy_m_inc: 'Sick leave', cy_m_per: 'Permission',
        cy_q: 'What is this day?', cy_to: 'Until', cy_multi: 'Mark several days in a row', cy_reset: 'Leave it as my schedule says', cy_close: 'Close', cy_saved: 'Done.', cy_saved_n: 'Done: {n} days.', cy_none_vac: 'Those days are already rest days: they use no vacation.',
        cy_bad_to: 'The end date goes after the start date (up to 62 days).', cy_n_obl: '{n} official', cy_n_fes: '{n} holiday or given', cy_n_vac: '{n} vacation', cy_n_inc: '{n} sick leave or permission',
        cy_ro: 'Set by {b}. You can only view it here; if something is wrong, tell HR.', cy_ro_t: 'Your year at {b}', cy_loading: 'Loading your year…', cy_fail: 'We could not load your year.', cy_retry: 'Try again', cy_change: 'Change', cy_days_range: '{a} to {b}',
        cy_by_fortnight: 'Every two weeks', cy_by_half: 'By half month', cy_by_month: 'By month', cy_meal: 'Meal {m}', cy_meal_range: '{m} to eat between {a} and {b}', cy_nomeal: 'No meal', cy_week: '{t} a week',
        m_chk_j_edit: 'Opens your hours to change them.', m_chk_j_edit_e: 'You now start at 8 instead of 9.', m_chk_j_view: 'Goes back to your year.', m_chk_j_view_e: 'You already checked your hours.',
        m_chk_y_prev: 'Shows the previous year.', m_chk_y_prev_e: 'To check what you marked.', m_chk_y_next: 'Shows the next year.', m_chk_y_next_e: 'You can mark your vacation today.',
        m_chk_y_month: 'Opens that month large.', m_chk_y_month_e: 'Tap “Apr” to mark Easter week.', m_chk_y_mprev: 'Shows the previous month.', m_chk_y_mprev_e: 'From September to August.', m_chk_y_mnext: 'Shows the next month.', m_chk_y_mnext_e: 'From September to October.',
        m_chk_y_back: 'Goes back to the 12 months.', m_chk_y_back_e: 'You finished that month.', m_chk_y_day: 'Asks you what that day is.', m_chk_y_day_e: 'December 24 is a day off given.',
        m_chk_y_set: 'Marks the day with that and saves it.', m_chk_y_set_e: '“Vacation”: that day is not an absence.', m_chk_y_multi: 'Lets you mark several days in a row at once.', m_chk_y_multi_e: 'Vacation from the 19th to the 30th: your rest days in between are not used.',
        m_chk_y_retry: 'Asks for your year again.', m_chk_y_retry_e: 'When the signal is back.',
    },
};

const MARKS = ['work', 'rest', 'obl', 'fes', 'asu', 'vac', 'inc', 'per'];
const LETTER = { obl: 'O', fes: 'F', asu: 'A', vac: 'V', inc: 'I', per: 'P' };
const FAM = { work: 'w', rest: 'r', obl: 'c', fes: 'c', asu: 'c', vac: 'p', inc: 'p', per: 'p' };
const SPAN = 62;

const pad = (n) => String(n).padStart(2, '0');
const dayNum = (ymd) => Math.round(Date.parse(`${ymd}T00:00:00Z`) / 86400000);
const addDays = (ymd, n) => new Date((dayNum(ymd) + n) * 86400000).toISOString().slice(0, 10);
const dowOf = (ymd) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
const monthDays = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICONS = {
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), work: svg('<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V5h6v3"/>'), rest: svg('<path d="M3 18v-8h13a5 5 0 0 1 5 5v3M3 14h18M3 18v2M21 18v2"/>'),
    obl: svg('<path d="M6 21V4h11l-2 4 2 4H6"/>'), fes: svg('<path d="m12 4 2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7z"/>'), asu: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'),
    vac: svg('<path d="m3 13 18-8-7 16-3-6z"/>'), inc: svg('<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>'), per: svg('<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5V5a1.5 1.5 0 0 1 3 0v6V7a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-13 3l-2-4a1.6 1.6 0 0 1 2.6-1.7z"/>'),
};

window.ChkYear = { make(H, O) {
    const { S, esc } = H; const T = (k, p) => H.T(k, p);
    const RO = !!(O && O.readOnly); let by = ''; // by = el negocio que armó el año (solo lectura)
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // en diciembre se abre el año que sigue: es el que hay que preparar
    const firstYear = () => { const d = new Date(); return d.getFullYear() + (!RO && d.getMonth() === 11 ? 1 : 0); }; // solo lectura: el año de hoy
    const fresh = () => ({ kind: 'personal', year: firstYear(), month: 0, data: {}, loading: {}, fail: {}, sel: null, busy: false });
    let X = fresh(); let seq = 0;
    const reset = () => { X = fresh(); seq += 1; };
    const thisYear = () => new Date().getFullYear();
    const canYear = (y) => Math.abs(y - thisYear()) <= 1;
    const keyOf = () => `${X.kind}|${X.year}`;
    const fmt = (ymd, o) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString(H.locale(), { timeZone: 'UTC', ...o });
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const dowName = (i, style) => cap(fmt(addDays('2024-01-01', i), { weekday: style }).replace('.', ''));
    const monthName = (m, style) => cap(fmt(`2026-${pad(m)}-15`, { month: style }).replace('.', ''));
    const clock = (min) => new Date(Date.UTC(2000, 0, 1, Math.floor(min / 60) % 24, min % 60)).toLocaleTimeString(H.locale(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
    const hm = (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
    const inView = () => (O && O.inView ? O.inView() : S.tab === 'me' && S.view === 'me-pf-jor');
    const paint = () => { if (inView()) H.render(); };

    async function load() {
        const key = keyOf(); if (X.loading[key]) return; X.loading[key] = true; const mine = seq; const kind = X.kind; const year = X.year;
        try {
            const tz = -new Date().getTimezoneOffset();
            const r = await H.api('GET', O && O.source ? O.source(kind, year, tz) : `/chkp/year?y=${year}&kind=${kind}&tz=${tz}`);
            if (mine !== seq) return;
            X.data[key] = r; delete X.fail[key];
        } catch (e) {
            if (mine !== seq) return;
            if (!H.fail(e, true)) X.fail[key] = true;
        }
        delete X.loading[key]; paint();
    }

    // la marca que se ve ese día: la suya, la de ley o lo que dice su horario
    function markOf(D, date) {
        if (D.marks[date]) return D.marks[date];
        if (D.official.includes(date)) return 'obl';
        const c = D.days[dayNum(date) - dayNum(`${D.year}-01-01`)];
        return c === 'w' ? 'work' : c === 'r' ? 'rest' : '';
    }
    const cls = (mark) => (mark ? `f-${FAM[mark]}` : 'f-x');

    function scheduleText(sc) {
        const w = sc.week || []; let days = '';
        if (sc.period === 'week' || sc.period === 'fortnight') {
            const run = w.length > 2 && w[w.length - 1] - w[0] === w.length - 1;
            days = run ? T('cy_days_range', { a: dowName(w[0], 'long'), b: dowName(w[w.length - 1], 'long').toLowerCase() }) : w.map((i) => dowName(i, 'short')).join(', ');
        }
        if (sc.period !== 'week') days = T(`cy_by_${sc.period}`);
        const h = sc.hours;
        if (!h) return { top: days, sub: sc.weekMin ? T('cy_week', { t: hm(sc.weekMin) }) : '' };
        const meal = h.meal === 'none' ? T('cy_nomeal') : h.meal === 'fixed' ? T('cy_meal', { m: hm(h.len) }) : T('cy_meal_range', { m: hm(h.len), a: clock(h.from), b: clock(h.to) });
        return { top: `${days}${days ? ' · ' : ''}${clock(h.in)} – ${clock(h.out)}`, sub: meal };
    }
    function summary(D) {
        if (!D.schedule) return '';
        const t = scheduleText(D.schedule);
        return `<section class="mi-card chky-sum"><span class="chky-ic">${ICONS.clock}</span><div><strong>${esc(t.top)}</strong>${t.sub ? `<span>${esc(t.sub)}</span>` : ''}</div><button type="button" class="chk-link" data-act="chk-j-edit">${esc(T('cy_change'))}</button></section>`;
    }

    const nav = (title, prevAct, nextAct, prevOn, nextOn, prevLabel, nextLabel) => `<div class="chkpl-nav"><button type="button" data-act="${prevAct}" aria-label="${esc(prevLabel)}"${prevOn ? '' : ' disabled'}>‹</button><b>${esc(title)}</b><button type="button" data-act="${nextAct}" aria-label="${esc(nextLabel)}"${nextOn ? '' : ' disabled'}>›</button></div>`;
    const legend = () => `<p class="chky-leg">${[['w', 'work'], ['r', 'rest'], ['c', 'cal'], ['p', 'per']].map(([f, k]) => `<span><i class="f-${f}" aria-hidden="true"></i>${esc(T(`cy_k_${k}`))}</span>`).join('')}</p>`;
    function counts(D) {
        const n = { obl: 0, fes: 0, vac: 0, inc: 0 };
        const all = new Set([...D.official, ...Object.keys(D.marks)]);
        all.forEach((d) => { const m = markOf(D, d); if (m === 'obl') n.obl += 1; else if (m === 'fes' || m === 'asu') n.fes += 1; else if (m === 'vac') n.vac += 1; else if (m === 'inc' || m === 'per') n.inc += 1; });
        const list = Object.entries(n).filter((x) => x[1]);
        return list.length ? `<p class="chky-chips">${list.map(([k, v]) => `<span>${esc(T(`cy_n_${k}`, { n: v }))}</span>`).join('')}</p>` : '';
    }

    function yearGrid(D) {
        const today = localToday();
        const mini = (m) => {
            const first = `${D.year}-${pad(m)}-01`;
            let cells = '<i></i>'.repeat(dowOf(first));
            for (let d = 1; d <= monthDays(D.year, m); d += 1) { const date = `${D.year}-${pad(m)}-${pad(d)}`; cells += `<i class="${cls(markOf(D, date))}${date === today ? ' now' : ''}">${d}</i>`; }
            return `<button type="button" class="chky-mini" data-act="chk-y-month" data-v="${m}" aria-label="${esc(monthName(m, 'long'))}"><b aria-hidden="true">${esc(monthName(m, 'short'))}</b><span class="chky-mg" aria-hidden="true">${cells}</span></button>`;
        };
        return `<p class="chk-muted chk-small">${esc(T('cy_hint'))}</p><div class="chky-year">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(mini).join('')}</div>`;
    }
    function monthGrid(D) {
        const m = X.month; const today = localToday(); const first = `${D.year}-${pad(m)}-01`;
        let cells = '<span></span>'.repeat(dowOf(first));
        for (let d = 1; d <= monthDays(D.year, m); d += 1) {
            const date = `${D.year}-${pad(m)}-${pad(d)}`; const mark = markOf(D, date);
            const label = `${cap(fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }))}${mark ? `: ${T(`cy_m_${mark}`)}` : ''}`;
            const inner = `${d}<small aria-hidden="true">${LETTER[mark] || ''}</small>`; const extra = `class="chky-d ${cls(mark)}${date === today ? ' now' : ''}"`;
            cells += RO ? `<span ${extra} role="img" aria-label="${esc(label)}">${inner}</span>` : `<button type="button" ${extra} data-act="chk-y-day" data-v="${date}" aria-label="${esc(label)}">${inner}</button>`;
        }
        const head = `<div class="chkpl-wh" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<span>${esc(dowName(i, 'narrow'))}</span>`).join('')}</div>`;
        return `<button type="button" class="chk-link chky-back" data-act="chk-y-back">‹ ${esc(T('cy_back'))}</button>${RO ? '' : `<p class="chk-muted chk-small">${esc(T('cy_hint_m'))}</p>`}${head}<div class="chky-month">${cells}</div>`;
    }

    // opts.summary = enseñar arriba su horario con «Cambiar»
    function view(kind, opts) {
        X.kind = kind; by = (opts && opts.by) || '';
        const key = keyOf(); const D = X.data[key];
        const title = X.month ? cap(fmt(`${X.year}-${pad(X.month)}-15`, { month: 'long', year: 'numeric' })) : O && O.title ? O.title(X.kind, X.year) : RO ? String(X.year) : T('cy_t', { y: X.year }); // solo lectura: arriba ya dice «El año en …»
        const owner = RO ? `<h3 class="chky-by">${esc(T('cy_ro_t', { b: by }))}</h3>` : '';
        const head = X.month
            ? nav(title, 'chk-y-mprev', 'chk-y-mnext', X.month > 1 || canYear(X.year - 1), X.month < 12 || canYear(X.year + 1), T('cy_mprev'), T('cy_mnext'))
            : nav(title, 'chk-y-prev', 'chk-y-next', canYear(X.year - 1), canYear(X.year + 1), T('cy_prev'), T('cy_next'));
        let body;
        if (X.fail[key]) body = `<p class="chk-muted">${esc(T('cy_fail'))}</p><button type="button" class="mi-btn ghost" data-act="chk-y-retry">${esc(T('cy_retry'))}</button>`;
        else if (!D) body = `<p class="chk-muted" role="status">${esc(T('cy_loading'))}</p>`;
        else body = `${X.month ? monthGrid(D) : yearGrid(D)}${legend()}${X.month ? '' : counts(D)}<p class="chk-muted chk-small">${esc(O && O.note ? O.note(X.kind, by) : RO ? T('cy_ro', { b: by }) : `${T('cy_official')} ${T('cy_scope')}`)}</p>`;
        return `${opts && opts.summary && D ? summary(D) : ''}<section class="mi-card chky" id="chky">${owner}${head}${body}</section>`;
    }
    // después de pintar: si falta el año que se ve, se pide
    function bind() { const key = keyOf(); if (!X.data[key] && !X.loading[key] && !X.fail[key]) load(); }

    function modal(m) {
        const D = X.data[keyOf()]; const sel = X.sel; if (RO || !D || !sel || m.type !== 'chk-y-day') return '';
        const now = markOf(D, sel.from);
        const title = cap(fmt(sel.from, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
        const opts = ((O && O.marks && O.marks(X.kind)) || MARKS).map((k) => `<button type="button" data-act="chk-y-set" data-v="${k}" aria-pressed="${k === now}"${X.busy ? ' disabled' : ''}>${ICONS[k]}<span>${esc(T(`cy_m_${k}`))}</span></button>`).join('');
        const many = sel.multi
            ? `<div class="mi-field"><label for="chky-to">${esc(T('cy_to'))}</label><input type="date" id="chky-to" min="${sel.from}" max="${addDays(sel.from, SPAN - 1)}" value="${sel.to}"></div>`
            : `<button type="button" class="chk-link" data-act="chk-y-multi">${esc(T('cy_multi'))}</button>`;
        const back = (D.own || D.marks)[sel.from] ? `<button type="button" class="chk-link" data-act="chk-y-set" data-v="">${esc(O && O.resetText ? O.resetText(X.kind) : T('cy_reset'))}</button>` : '';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal chky-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2><p class="mi-muted">${esc(T('cy_q'))}</p>
            <div class="chky-opts">${opts}</div>${many}${back}<button type="button" class="mi-btn ghost block" data-act="modal-close">${esc(T('cy_close'))}</button></div></div>`;
    }

    async function save(mark) {
        const sel = X.sel; if (!sel || X.busy) return;
        let to = sel.from;
        if (sel.multi) { const el = document.getElementById('chky-to'); to = (el && el.value) || sel.from; }
        if (to < sel.from || dayNum(to) - dayNum(sel.from) > SPAN - 1) { H.toast(T('cy_bad_to')); return; }
        sel.to = to; X.busy = true; H.render(); const mine = seq;
        try {
            const tz = -new Date().getTimezoneOffset();
            const dest = O && O.save ? O.save(X.kind) : { path: '/chkp/year', body: {} };
            const r = await H.api('PUT', dest.path, { ...dest.body, from: sel.from, to, mark, tz, lang: H.lang() });
            if (mine !== seq) return;
            if (O && O.reload) { // se trae de nuevo ANTES de cerrar la hoja (sin enseñar un estado a medias)
                const key = keyOf(); let fresh = null;
                try { fresh = await H.api('GET', O.source(X.kind, X.year, tz)); } catch { /* se pedirá al pintar */ }
                if (mine !== seq) return;
                X.data = fresh ? { [key]: fresh } : {};
            } else {
                // lo marcado es de la persona: se aplica a todo lo que ya se trajo
                Object.values(X.data).forEach((D) => { (r.dates || []).forEach((d) => { if (Number(d.slice(0, 4)) !== D.year) return; if (mark) D.marks[d] = mark; else delete D.marks[d]; }); });
            }
            X.sel = null; S.modal = null; H.toast(!r.days ? T('cy_none_vac') : r.days > 1 ? T('cy_saved_n', { n: r.days }) : T('cy_saved'));
            if (O && O.changed) O.changed();
        } catch (e) {
            if (mine !== seq) return;
            if (!H.fail(e, true)) H.toast(H.errText(e));
        }
        X.busy = false; H.render();
    }

    const intoView = () => { const el = document.getElementById('chky'); if (el) el.scrollIntoView({ block: 'start' }); };
    async function click(act, el) {
        const v = el && el.dataset ? el.dataset.v : undefined;
        if (act === 'chk-y-prev' || act === 'chk-y-next') { const y = X.year + (act === 'chk-y-next' ? 1 : -1); if (canYear(y)) { X.year = y; H.render(); } return; }
        if (act === 'chk-y-month') { X.month = Number(v) || 0; H.render(); intoView(); return; }
        if (act === 'chk-y-back') { X.month = 0; H.render(); intoView(); return; }
        if (act === 'chk-y-mprev' || act === 'chk-y-mnext') {
            let m = X.month + (act === 'chk-y-mnext' ? 1 : -1); let y = X.year;
            if (m < 1) { m = 12; y -= 1; } if (m > 12) { m = 1; y += 1; }
            if (canYear(y)) { X.year = y; X.month = m; H.render(); }
            return;
        }
        if (act === 'chk-y-day') { X.sel = { from: v, to: v, multi: false }; S.modal = { type: 'chk-y-day' }; H.render(); return; }
        if (act === 'chk-y-multi' && X.sel) { X.sel.multi = true; H.render(); return; }
        if (act === 'chk-y-set') { await save(v || ''); return; }
        if (act === 'chk-y-retry') { delete X.fail[keyOf()]; H.render(); return; }
    }
    // al entrar a la pantalla: datos de ahora, sin perder el año que estaba viendo
    function enter() { X.data = {}; X.loading = {}; X.fail = {}; X.month = 0; X.sel = null; X.busy = false; seq += 1; }
    // cuando cambia el horario, el año se vuelve a pedir (sin dejar la pantalla en blanco)
    function stale() { Object.keys(X.data).forEach((k) => { if (k !== keyOf()) delete X.data[k]; }); load(); }

    return { view, bind, click, modal, enter, stale, reset };
} };
})();
