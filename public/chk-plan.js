// ---------------------------------------------------------------------------
// Checador de Umbral (App 2) · el editor de «Mi jornada» por periodos (Daniel, 2026-12-23: «mi jornada es quincenal, mensual, semana, por catorcena, y dependiendo a eso, ya puedas agregar los días… mi hora de entrada,
// mi hora de comida, de regreso y mi salida… y un tiempo para poder tomar la comida, ejemplo desde las 10 am hasta las 3 pm solo 1 hr»; aceptó la maqueta: «Jornada así, hazlo»).
// Este archivo NO hace nada al cargarse: solo define `window.ChkPlan`; lo arma chk-jor.js, uno por registro (Personal, Equipo, Empleos, Trabajos). Guarda con PUT /chkp/plan/:kind (ver endChecadorPlan.js).
// Lo que se escribe se va guardando aquí en memoria: si la pantalla se vuelve a pintar no se pierde nada.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        pl_every: 'Mi jornada va por', pl_week: 'Semana', pl_fortnight: 'Catorcena', pl_half: 'Quincena', pl_month: 'Mes',
        pl_tap: 'Toca los días que trabajas', pl_per_week: '{n} día(s) por semana', pl_per_14: '{n} día(s) cada 14', pl_marked: '{n} día(s) marcados', pl_none_marked: 'Sin marcar todavía',
        pl_rep_w: 'Se repite sola cada semana.', pl_rep_f: 'Se repite sola cada 2 semanas.', pl_note_half: 'Cada quincena la marcas, o copias la anterior.', pl_note_month: 'Cada mes lo marcas, o copias el anterior.',
        pl_cat_t: 'Catorcena del {a} al {b}', pl_half_t: 'Quincena del {a} al {b}', pl_shift: 'Mi catorcena empieza la otra semana',
        pl_copy_half: 'Copiar la quincena anterior', pl_copy_month: 'Copiar el mes anterior', pl_copy_no_half: 'La quincena anterior no tiene días marcados.', pl_copy_no_month: 'El mes anterior no tiene días marcados.', pl_copied: 'Copiado. Revísalo y guarda.',
        pl_mf: 'Marcar lunes a viernes', pl_prev: 'Anterior', pl_next: 'Siguiente',
        pl_sched: 'Mi horario', pl_in: 'Entro a las', pl_out: 'Salgo a las', pl_meal: 'Comida', pl_m_fixed: 'A una hora', pl_m_range: 'En un rango', pl_m_none: 'No tomo',
        pl_from: 'Salgo a comer', pl_to: 'Regreso de comer', pl_rfrom: 'Puedo salir desde', pl_rto: 'Hasta las', pl_len: 'Tiempo para comer', pl_none_t: 'Tu día se cuenta completo, sin descontar comida.', pl_nomeal: 'sin comida',
        pl_prev_h: 'Así se verá en «Tu día en 24 horas»', pl_prev_meal: 'Comida', pl_prev_win: 'Puedes salir a comer',
        pl_sum_none: 'Cada día: {w} de trabajo', pl_sum_fixed: 'Cada día: {s} · {m} de comida · {w} de trabajo', pl_sum_range: 'Cada día: {s} · {m} para comer entre {a} y {b} · {w} de trabajo',
        pl_warn_only: 'Si comes fuera de tu hora o te pasas, solo se te avisa: nunca se bloquea.',
        pl_err_hours: 'Revisa tu hora de entrada y de salida.', pl_err_meal: 'La comida debe caber dentro de tu jornada.', pl_err_days: 'Marca al menos un día.',
        pl_other: 'Un día con otro horario', pl_other_h: 'Otro horario para un día', pl_day: 'Día', pl_put: 'Poner a ese día', pl_cancel: 'Cancelar', pl_remove: 'Quitar', pl_need_days: 'Primero marca tus días.',
        pl_remind: 'Avisos (opcionales)', pl_save: 'Guardar mi jornada', pl_saving: 'Guardando…', pl_saved: 'Tu jornada quedó guardada.',
        pl_legal: 'Es tu cuenta personal: no es una nómina ni sustituye a tu contrato.',
        pl_loading: 'Cargando tu jornada…', pl_fail: 'No pudimos traer tu jornada.', pl_retry: 'Volver a intentar',
        m_chk_j_pl_period: 'Elige cada cuánto va tu jornada.', m_chk_j_pl_period_e: 'Semana y catorcena se repiten solas; quincena y mes se marcan cada vez.',
        m_chk_j_pl_day: 'Marca o quita ese día.', m_chk_j_pl_day_e: 'Si tu jornada toca lunes y martes, marcas esos dos.',
        m_chk_j_pl_prev: 'Ve la quincena o el mes de antes.', m_chk_j_pl_prev_e: 'Para revisar lo que marcaste.', m_chk_j_pl_next: 'Ve la quincena o el mes que sigue.', m_chk_j_pl_next_e: 'Puedes dejarlo marcado desde hoy.',
        m_chk_j_pl_copy: 'Marca los mismos días que la vez anterior.', m_chk_j_pl_copy_e: 'Los mismos lunes, martes… Luego guardas.', m_chk_j_pl_mf: 'Marca de lunes a viernes de un jalón.', m_chk_j_pl_mf_e: 'Después quitas o agregas lo que quieras.',
        m_chk_j_pl_shift: 'Mueve en qué semana empieza tu catorcena.', m_chk_j_pl_shift_e: 'Úsalo si las fechas no coinciden con tu trabajo.', m_chk_j_pl_meal: 'Elige cómo tomas tu comida.', m_chk_j_pl_meal_e: '«En un rango»: puedes salir de 10 a 3, solo 1 hora.',
        m_chk_j_pl_other: 'Pone otro horario a un solo día.', m_chk_j_pl_other_e: 'Ejemplo: el sábado sales a las 2.', m_chk_j_pl_add: 'Deja ese horario en el día escogido.', m_chk_j_pl_add_e: 'Se ve en la lista; después guardas.',
        m_chk_j_pl_cancel: 'Cierra sin cambiar nada.', m_chk_j_pl_cancel_e: 'Tu día se queda como estaba.', m_chk_j_pl_del: 'Ese día vuelve a tu horario de siempre.', m_chk_j_pl_del_e: 'Sigue marcado como día de trabajo.',
        m_chk_j_pl_save: 'Guarda tu jornada de este registro.', m_chk_j_pl_save_e: 'Con ella se mide tu avance y tu tiempo extra.', m_chk_j_pl_retry: 'Vuelve a pedir tu jornada.', m_chk_j_pl_retry_e: 'Cuando regresa la señal.',
    },
    en: {
        pl_every: 'My schedule goes by', pl_week: 'Week', pl_fortnight: '2 weeks', pl_half: 'Half month', pl_month: 'Month',
        pl_tap: 'Tap the days you work', pl_per_week: '{n} day(s) a week', pl_per_14: '{n} day(s) every 14', pl_marked: '{n} day(s) marked', pl_none_marked: 'Not marked yet',
        pl_rep_w: 'It repeats on its own every week.', pl_rep_f: 'It repeats on its own every 2 weeks.', pl_note_half: 'You mark each half month, or copy the previous one.', pl_note_month: 'You mark each month, or copy the previous one.',
        pl_cat_t: 'Two weeks: {a} – {b}', pl_half_t: 'Half month: {a} – {b}', pl_shift: 'My two weeks start on the other week',
        pl_copy_half: 'Copy the previous half month', pl_copy_month: 'Copy the previous month', pl_copy_no_half: 'The previous half month has no marked days.', pl_copy_no_month: 'The previous month has no marked days.', pl_copied: 'Copied. Check it and save.',
        pl_mf: 'Mark Monday to Friday', pl_prev: 'Previous', pl_next: 'Next',
        pl_sched: 'My hours', pl_in: 'Start at', pl_out: 'Finish at', pl_meal: 'Meal', pl_m_fixed: 'At a set time', pl_m_range: 'In a window', pl_m_none: 'None',
        pl_from: 'Leave for meal', pl_to: 'Back from meal', pl_rfrom: 'I can leave from', pl_rto: 'Until', pl_len: 'Meal time', pl_none_t: 'Your whole day counts, with no meal taken off.', pl_nomeal: 'no meal',
        pl_prev_h: 'How it looks in “Your day in 24 hours”', pl_prev_meal: 'Meal', pl_prev_win: 'You can leave for your meal',
        pl_sum_none: 'Each day: {w} of work', pl_sum_fixed: 'Each day: {s} · {m} meal · {w} of work', pl_sum_range: 'Each day: {s} · {m} to eat between {a} and {b} · {w} of work',
        pl_warn_only: 'If you eat outside your time or go over, you are only told: nothing is ever blocked.',
        pl_err_hours: 'Check your start and end time.', pl_err_meal: 'The meal has to fit inside your day.', pl_err_days: 'Mark at least one day.',
        pl_other: 'A day with other hours', pl_other_h: 'Other hours for one day', pl_day: 'Day', pl_put: 'Set on that day', pl_cancel: 'Cancel', pl_remove: 'Remove', pl_need_days: 'Mark your days first.',
        pl_remind: 'Reminders (optional)', pl_save: 'Save my schedule', pl_saving: 'Saving…', pl_saved: 'Your schedule was saved.',
        pl_legal: 'This is your personal account: it is not a payroll and does not replace your contract.',
        pl_loading: 'Loading your schedule…', pl_fail: 'We could not load your schedule.', pl_retry: 'Try again',
        m_chk_j_pl_period: 'Choose how often your schedule goes.', m_chk_j_pl_period_e: 'Weeks repeat on their own; half months and months are marked each time.',
        m_chk_j_pl_day: 'Marks or unmarks that day.', m_chk_j_pl_day_e: 'If you work Monday and Tuesday, mark those two.',
        m_chk_j_pl_prev: 'Shows the earlier half month or month.', m_chk_j_pl_prev_e: 'To check what you marked.', m_chk_j_pl_next: 'Shows the next half month or month.', m_chk_j_pl_next_e: 'You can leave it marked today.',
        m_chk_j_pl_copy: 'Marks the same days as last time.', m_chk_j_pl_copy_e: 'The same Mondays, Tuesdays… Then save.', m_chk_j_pl_mf: 'Marks Monday to Friday at once.', m_chk_j_pl_mf_e: 'Then add or remove as you like.',
        m_chk_j_pl_shift: 'Moves the week your two weeks start.', m_chk_j_pl_shift_e: 'Use it if the dates do not match your job.', m_chk_j_pl_meal: 'Choose how you take your meal.', m_chk_j_pl_meal_e: '“In a window”: leave between 10 and 3, just 1 hour.',
        m_chk_j_pl_other: 'Gives one day other hours.', m_chk_j_pl_other_e: 'For example: on Saturday you leave at 2.', m_chk_j_pl_add: 'Sets those hours on the chosen day.', m_chk_j_pl_add_e: 'It shows in the list; then save.',
        m_chk_j_pl_cancel: 'Closes without changing anything.', m_chk_j_pl_cancel_e: 'Your day stays as it was.', m_chk_j_pl_del: 'That day goes back to your usual hours.', m_chk_j_pl_del_e: 'It stays marked as a work day.',
        m_chk_j_pl_save: 'Saves the schedule of this record.', m_chk_j_pl_save_e: 'It measures your progress and overtime.', m_chk_j_pl_retry: 'Asks for your schedule again.', m_chk_j_pl_retry_e: 'When the signal is back.',
    },
};

const CAT_ANCHOR = '2025-12-29'; // el mismo lunes que usan las gráficas (chk-home.js)
const PERIODS = ['week', 'fortnight', 'half', 'month'];
const LENS = [30, 45, 60, 90, 120];
const SPAN_MAX = 1080; const WORK_MAX = 960;

// ---- fechas (todo en «AAAA-MM-DD») ----
const dayNum = (ymd) => Math.round(Date.parse(`${ymd}T00:00:00Z`) / 86400000);
const fromNum = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const addDays = (ymd, n) => fromNum(dayNum(ymd) + n);
const dowOf = (ymd) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7;
function periodStart(period, date, anchor) {
    if (period === 'week') return addDays(date, -dowOf(date));
    if (period === 'fortnight') { const a = dayNum(anchor); return fromNum(a + Math.floor((dayNum(date) - a) / 14) * 14); }
    if (period === 'half') return `${date.slice(0, 8)}${Number(date.slice(8)) > 15 ? '16' : '01'}`;
    return `${date.slice(0, 8)}01`;
}
function periodEnd(period, start) {
    if (period === 'week') return addDays(start, 6);
    if (period === 'fortnight') return addDays(start, 13);
    if (period === 'half' && start.slice(8) === '01') return `${start.slice(0, 8)}15`;
    return new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0)).toISOString().slice(0, 10);
}
// el periodo que está `n` periodos antes o después (quincena y mes)
function moveStart(period, start, n) {
    let s = start;
    for (let i = 0; i < Math.abs(n); i += 1) s = periodStart(period, n > 0 ? addDays(periodEnd(period, s), 1) : addDays(s, -1));
    return s;
}
const datesOf = (period, start) => { const out = []; const end = periodEnd(period, start); for (let d = start; d <= end; d = addDays(d, 1)) out.push(d); return out; };
// «copiar la anterior»: el primer lunes como el primer lunes, el segundo martes como el segundo martes… (si ya no hay, como el último de ese día)
function copyDays(period, start, prevDays) {
    const prevStart = moveStart(period, start, -1); const byDow = [[], [], [], [], [], [], []];
    datesOf(period, prevStart).forEach((d) => byDow[dowOf(d)].push(d));
    const seen = [0, 0, 0, 0, 0, 0, 0]; const out = {};
    datesOf(period, start).forEach((d) => {
        const w = dowOf(d); const list = byDow[w]; const n = seen[w]; seen[w] += 1;
        const from = list[Math.min(n, list.length - 1)];
        if (from && Object.prototype.hasOwnProperty.call(prevDays, from)) out[d] = prevDays[from];
    });
    return out;
}

// ---- horas ----
const fwd = (a, b) => (b - a + 1440) % 1440;
const toHm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const toMin = (v) => { const m = /^(\d{2}):(\d{2})/.exec(String(v || '')); return m ? (Math.round((Number(m[1]) * 60 + Number(m[2])) / 5) * 5) % 1440 : null; };
// '' si está bien; si no, la llave del texto del error (las mismas reglas que el servidor)
function check(h) {
    if (!Number.isInteger(h.in) || !Number.isInteger(h.out) || h.in === h.out || fwd(h.in, h.out) > SPAN_MAX) return 'pl_err_hours';
    const span = fwd(h.in, h.out); let len = 0;
    if (h.meal !== 'none') {
        if (!Number.isInteger(h.from) || !Number.isInteger(h.to)) return 'pl_err_meal';
        const a = fwd(h.in, h.from); const b = fwd(h.in, h.to);
        if (!(a < b && b <= span)) return 'pl_err_meal';
        len = h.meal === 'fixed' ? b - a : h.len;
        if (!(len >= 15 && len <= 180 && len <= b - a)) return 'pl_err_meal';
    }
    return span - len > 0 && span - len <= WORK_MAX ? '' : 'pl_err_hours';
}
// como lo guarda el servidor
const clean = (h) => (h.meal === 'none' ? { in: h.in, out: h.out, meal: 'none' } : h.meal === 'fixed' ? { in: h.in, out: h.out, meal: 'fixed', from: h.from, to: h.to } : { in: h.in, out: h.out, meal: 'range', from: h.from, to: h.to, len: h.len });
const lenOf = (h) => (h.meal === 'none' ? 0 : h.meal === 'fixed' ? fwd(h.from, h.to) : h.len);
const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));
// al cambiar de horario de comida (o de entrada) las horas de comida quedan dentro de la jornada
function mealDefaults(h) {
    const span = fwd(h.in, h.out); const room = Math.max(15, span - 30); // en una jornada muy corta, la comida no se la lleva toda
    const dur = Math.min(60, room); const at = Math.max(0, Math.min(span - dur, Math.floor(span / 2 / 30) * 30));
    const from = (h.in + at) % 1440;
    return h.meal === 'range' ? { from: (h.in + Math.max(0, at - 120)) % 1440, to: (h.in + Math.min(span, at + 180)) % 1440, len: Math.min(h.len || 60, room) } : { from, to: (from + dur) % 1440, len: dur };
}
// de la jornada de antes (minutos por día) y «Mi horario» a lo de ahora, para que no empiece en blanco
function fromLegacy(legacy) {
    const minutes = (legacy && legacy.minutes) || [0, 0, 0, 0, 0, 0, 0]; const had = minutes.some((m) => m > 0);
    const counts = new Map(); minutes.filter((m) => m > 0).forEach((m) => counts.set(m, (counts.get(m) || 0) + 1));
    const main = had ? [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0] : 480;
    const inn = legacy && Number.isInteger(legacy.entryMin) ? legacy.entryMin : 540;
    const set = legacy && Number.isInteger(legacy.exitMin) ? legacy.exitMin : null;
    let hours;
    if (set !== null && had && fwd(inn, set) - main >= 15 && fwd(inn, set) - main <= 180) {
        const len = fwd(inn, set) - main; const from = (inn + Math.floor((fwd(inn, set) - len) / 2 / 30) * 30) % 1440;
        hours = { in: inn, out: set, meal: 'fixed', from, to: (from + len) % 1440, len };
    } else if (had) hours = { in: inn, out: (inn + main) % 1440, meal: 'none', from: null, to: null, len: 0 };
    else {
        hours = { in: inn, out: set !== null ? set : (inn + 540) % 1440, meal: 'fixed', from: null, to: null, len: 60 };
        Object.assign(hours, set === null && inn === 540 ? { from: 840, to: 900 } : mealDefaults(hours));
    }
    const week = {};
    minutes.forEach((m, i) => {
        if (had ? m > 0 : i < 5) week[i] = had && m !== main ? { in: inn, out: (inn + m) % 1440, meal: 'none' } : 0;
    });
    return { hours, week };
}

const api = { make, copyDays, periodStart, periodEnd, moveStart, check, fromLegacy, mealDefaults };

function make(H, O) {
    const esc = H.esc; const T = (k, p) => H.T(k, p);
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const FXM = window.ChkFixes;
    if (FXM && FXM.TEXTS) { H.addTexts('es', FXM.TEXTS.es); H.addTexts('en', FXM.TEXTS.en); }
    let all = {}; let seq = 0; let fx = null;
    const reset = () => { all = {}; fx = null; seq += 1; };
    const hm = (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
    const clock = (min) => new Date(Date.UTC(2000, 0, 1, Math.floor(min / 60) % 24, min % 60)).toLocaleTimeString(H.locale(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
    const fmt = (ymd, o) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString(H.locale(), { timeZone: 'UTC', ...o });
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const dowName = (i, style) => cap(fmt(addDays('2024-01-01', i), { weekday: style }));
    const rangeText = (a, b) => [fmt(a, a.slice(0, 7) === b.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' }), fmt(b, { day: 'numeric', month: 'long' })];
    const warnIc = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4l9 16H3z M12 10v4.5M12 17.5h.01"/></svg>';
    const fxCtx = () => ({ T, esc, ICONS: { warn: warnIc }, L: () => H.lang(), S: {}, call: async (method, path) => { try { return { status: 200, json: await H.api(method, `/chkp${path}`) }; } catch (e) { H.fail(e, true); return { status: 400 }; } } });

    // ---------- cargar ----------
    function state(kind) {
        if (!all[kind]) all[kind] = { kind, loaded: false, loading: false, fail: false };
        return all[kind];
    }
    function fill(E, r) {
        const old = fromLegacy(r.legacy);
        let shift = 0; try { shift = localStorage.getItem('mi.chk.cat') === '1' ? 1 : 0; } catch { /* sin almacenamiento */ }
        const plan = r.plan;
        const hours = plan ? { from: null, to: null, len: 0, ...plan.hours } : old.hours;
        const week = plan && plan.period === 'week' ? { ...plan.days } : plan && plan.period === 'fortnight' ? Object.fromEntries(Object.entries(plan.days).filter(([k]) => Number(k) < 7)) : old.week;
        const fortnight = plan && plan.period === 'fortnight' ? { ...plan.days } : Object.fromEntries(Object.entries(week).flatMap(([k, v]) => [[k, v], [String(Number(k) + 7), v]]));
        const work = { half: {}, month: {} }; const stored = new Set();
        for (const p of ['half', 'month']) for (const [s, days] of Object.entries((r.periods && r.periods[p]) || {})) { work[p][s] = { ...days }; stored.add(`${p}|${s}`); }
        Object.assign(E, {
            loaded: true, fail: false, today: r.today, period: plan ? plan.period : 'week', anchor: (plan && plan.anchor) || addDays(CAT_ANCHOR, 7 * shift),
            hours, week, fortnight, work, stored, dirty: new Set(), off: 0, other: null, err: '', busy: false, opt: null,
        });
    }
    async function load(kind) {
        const E = state(kind); if (E.loading) return; E.loading = true; const mine = seq;
        try {
            if (kind === 'personal' && FXM) { fx = FXM.make({ scope: 'plan' }); await fx.loadPrefs(fxCtx()); }
            const r = await H.api('GET', `/chkp/plan/${kind}?tz=${-new Date().getTimezoneOffset()}`);
            if (mine !== seq) return;
            fill(E, r);
        } catch (e) {
            if (mine !== seq) return;
            if (!H.fail(e, true)) E.fail = true;
        }
        E.loading = false; redraw(kind);
    }

    // ---------- lo que se ve ----------
    const viewStart = (E) => moveStart(E.period, periodStart(E.period, E.today), E.off);
    const fnStart = (E) => periodStart('fortnight', E.today, E.anchor);
    // los días marcados de lo que se está viendo (para quincena y mes se crea al vuelo)
    function daysNow(E) {
        if (E.period === 'week') return E.week;
        if (E.period === 'fortnight') return E.fortnight;
        const s = viewStart(E); if (!E.work[E.period][s]) E.work[E.period][s] = {};
        return E.work[E.period][s];
    }
    // llave → fecha (la de esta semana o esta catorcena; en quincena y mes la llave ya es la fecha)
    const dateOfKey = (E, key) => (E.period === 'week' ? addDays(periodStart('week', E.today), Number(key)) : E.period === 'fortnight' ? addDays(fnStart(E), Number(key)) : key);
    const keyName = (E, key) => (E.period === 'week' ? dowName(Number(key), 'long') : cap(fmt(dateOfKey(E, key), { weekday: 'long', day: 'numeric', month: 'short' })));
    const touched = (E) => { if (E.period === 'half' || E.period === 'month') E.dirty.add(`${E.period}|${viewStart(E)}`); };

    function chip(E, days, key, label, full, today) {
        const on = Object.prototype.hasOwnProperty.call(days, key);
        const diff = on && days[key] ? '<i aria-hidden="true"></i>' : '';
        return `<button type="button" class="chkpl-d${today ? ' now' : ''}" data-act="chk-j-pl-day" data-v="${key}" aria-pressed="${on}" aria-label="${esc(full)}">${esc(label)}${diff}</button>`;
    }
    const weekHead = () => `<div class="chkpl-wh" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<span>${esc(dowName(i, 'narrow'))}</span>`).join('')}</div>`;
    function daysHtml(E) {
        const days = daysNow(E); const n = Object.keys(days).length;
        let top = ''; let grid = ''; let count = ''; let note = ''; let extra = '';
        if (E.period === 'week') {
            grid = `<div class="chkpl-grid week">${[0, 1, 2, 3, 4, 5, 6].map((i) => chip(E, days, String(i), dowName(i, 'short').replace('.', ''), dowName(i, 'long'), dowOf(E.today) === i)).join('')}</div>`;
            count = T('pl_per_week', { n }); note = T('pl_rep_w');
        } else if (E.period === 'fortnight') {
            const start = fnStart(E); const [a, b] = rangeText(start, addDays(start, 13));
            top = `<p class="chkpl-title">${esc(T('pl_cat_t', { a, b }))}</p>`;
            grid = `${weekHead()}<div class="chkpl-grid">${datesOf('fortnight', start).map((d, i) => chip(E, days, String(i), String(Number(d.slice(8))), keyName(E, String(i)), d === E.today)).join('')}</div>`;
            count = T('pl_per_14', { n }); note = T('pl_rep_f');
            extra = `<button type="button" class="chk-link chkpl-link" data-act="chk-j-pl-shift">${esc(T('pl_shift'))}</button>`;
        } else {
            const start = viewStart(E); const end = periodEnd(E.period, start); const [a, b] = rangeText(start, end);
            const title = E.period === 'half' ? T('pl_half_t', { a, b }) : cap(fmt(start, { month: 'long', year: 'numeric' }));
            top = `<div class="chkpl-nav"><button type="button" data-act="chk-j-pl-prev" aria-label="${esc(T('pl_prev'))}"${E.off <= -3 ? ' disabled' : ''}>‹</button><b>${esc(title)}</b><button type="button" data-act="chk-j-pl-next" aria-label="${esc(T('pl_next'))}"${E.off >= 2 ? ' disabled' : ''}>›</button></div>`;
            const blanks = '<span></span>'.repeat(dowOf(start));
            grid = `${weekHead()}<div class="chkpl-grid">${blanks}${datesOf(E.period, start).map((d) => chip(E, days, d, String(Number(d.slice(8))), cap(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })), d === E.today)).join('')}</div>`;
            count = n ? T('pl_marked', { n }) : T('pl_none_marked'); note = T(E.period === 'half' ? 'pl_note_half' : 'pl_note_month');
            extra = `<button type="button" class="mi-btn ghost block chkpl-copy" data-act="chk-j-pl-copy">${esc(T(E.period === 'half' ? 'pl_copy_half' : 'pl_copy_month'))}</button>${n ? '' : `<button type="button" class="chk-link chkpl-link" data-act="chk-j-pl-mf">${esc(T('pl_mf'))}</button>`}`;
        }
        return `<section class="mi-card"><h3>${esc(T('pl_tap'))}</h3>${top}${grid}<p class="chkpl-count"><b>${esc(count)}</b> <span class="chk-muted">${esc(note)}</span></p>${extra}</section>`;
    }

    const timeField = (attr, name, label, v) => `<label>${esc(label)}<input type="time" step="300" ${attr}="${name}" value="${Number.isInteger(v) ? toHm(v) : ''}"></label>`;
    const lenSelect = (attr, v) => `<label>${esc(T('pl_len'))}<select ${attr}="len">${(LENS.includes(v) || !v ? LENS : [...LENS, v].sort((a, b) => a - b)).map((m) => `<option value="${m}"${m === (v || 60) ? ' selected' : ''}>${esc(hm(m))}</option>`).join('')}</select></label>`;
    function mealFields(attr, h) {
        if (h.meal === 'none') return `<p class="chk-muted chk-small">${esc(T('pl_none_t'))}</p>`;
        const range = h.meal === 'range';
        return `<div class="chkpl-two">${timeField(attr, 'from', T(range ? 'pl_rfrom' : 'pl_from'), h.from)}${timeField(attr, 'to', T(range ? 'pl_rto' : 'pl_to'), h.to)}</div>${range ? lenSelect(attr, h.len) : ''}`;
    }
    // la barra de 24 horas y lo que suma cada día
    function previewHtml(E) {
        const h = E.hours; const err = check(h);
        if (err) return `<p class="chk-notice chk-warn" role="status">${warnIc}<span>${esc(T(err))}</span></p>`;
        const pc = (min) => Math.round((min / 14.4) * 100) / 100;
        const block = (a, b, cls) => (a < b ? [[a, b]] : [[0, b], [a, 1440]]).filter((x) => x[1] > x[0]).map((x) => `<i class="${cls}" style="left:${pc(x[0])}%;width:${pc(x[1] - x[0])}%"></i>`).join('');
        const span = fwd(h.in, h.out); const len = lenOf(h); const work = span - len;
        const bar = `${block(h.in, h.out, 'win')}${h.meal === 'none' ? '' : block(h.from, h.to, h.meal === 'fixed' ? 'meal' : 'range')}`;
        const sum = h.meal === 'none' ? T('pl_sum_none', { w: hm(work) }) : h.meal === 'fixed' ? T('pl_sum_fixed', { s: hm(span), m: hm(len), w: hm(work) }) : T('pl_sum_range', { s: hm(span), m: hm(len), a: clock(h.from), b: clock(h.to), w: hm(work) });
        const axis = [0, 6, 12, 18, 24].map((x) => `<span style="left:${pc(x * 60)}%">${x}</span>`).join('');
        const key = h.meal === 'none' ? '' : `<p class="chkpl-key" aria-hidden="true"><span><i class="${h.meal === 'fixed' ? 'meal' : 'range'}"></i>${esc(T(h.meal === 'fixed' ? 'pl_prev_meal' : 'pl_prev_win'))}</span></p>`;
        return `<p class="chkpl-ph">${esc(T('pl_prev_h'))}</p><div class="chkpl-bar" aria-hidden="true">${bar}</div><div class="chkpl-axis" aria-hidden="true">${axis}</div>${key}<p class="chkpl-sum">${esc(sum)}</p>`;
    }
    const hoursText = (h) => `${clock(h.in)} – ${clock(h.out)} · ${h.meal === 'none' ? T('pl_nomeal') : h.meal === 'fixed' ? `${T('pl_prev_meal').toLowerCase()} ${clock(h.from)} – ${clock(h.to)}` : `${hm(h.len)} ${clock(h.from)} – ${clock(h.to)}`}`;
    function otherHtml(E) {
        const days = daysNow(E); const keys = Object.keys(days).sort((a, b) => (E.period === 'week' || E.period === 'fortnight' ? Number(a) - Number(b) : a.localeCompare(b)));
        const list = keys.filter((k) => days[k]).map((k) => `<li><div><b>${esc(keyName(E, k))}</b><span>${esc(hoursText(days[k]))}</span></div><button type="button" class="chk-link" data-act="chk-j-pl-del" data-v="${k}">${esc(T('pl_remove'))}</button></li>`).join('');
        const ul = list ? `<ul class="chkpl-diff">${list}</ul>` : '';
        const o = E.other;
        if (!o) return `${ul}<button type="button" class="chk-link chkpl-link" data-act="chk-j-pl-other">＋ ${esc(T('pl_other'))}</button>`;
        const opts = keys.map((k) => `<option value="${k}"${k === o.key ? ' selected' : ''}>${esc(keyName(E, k))}</option>`).join('');
        const modes = ['fixed', 'range', 'none'].map((m) => `<option value="${m}"${m === o.hours.meal ? ' selected' : ''}>${esc(T(`pl_m_${m}`))}</option>`).join('');
        return `${ul}<div class="chkpl-other"><h4>${esc(T('pl_other_h'))}</h4><label>${esc(T('pl_day'))}<select data-o="key">${opts}</select></label>
            <div class="chkpl-two">${timeField('data-o', 'in', T('pl_in'), o.hours.in)}${timeField('data-o', 'out', T('pl_out'), o.hours.out)}</div>
            <label>${esc(T('pl_meal'))}<select data-o="meal">${modes}</select></label>${mealFields('data-o', o.hours)}
            ${o.err ? `<p class="chk-notice chk-warn" role="status">${warnIc}<span>${esc(T(o.err))}</span></p>` : ''}
            <div class="chkpl-two"><button type="button" class="mi-btn ghost" data-act="chk-j-pl-cancel">${esc(T('pl_cancel'))}</button><button type="button" class="mi-btn" data-act="chk-j-pl-add">${esc(T('pl_put'))}</button></div></div>`;
    }
    function inner(E) {
        if (E.fail) return `<p class="chk-muted">${esc(T('pl_fail'))}</p><button type="button" class="mi-btn ghost" data-act="chk-j-pl-retry">${esc(T('pl_retry'))}</button>`;
        if (!E.loaded) return `<p class="chk-muted" role="status">${esc(T('pl_loading'))}</p>`;
        const h = E.hours;
        const per = `<section class="mi-card"><h3>${esc(T('pl_every'))}</h3><div class="chkh-seg" role="group">${PERIODS.map((p) => `<button type="button" data-act="chk-j-pl-period" data-v="${p}" aria-pressed="${p === E.period}">${esc(T(`pl_${p}`))}</button>`).join('')}</div></section>`;
        const meal = `<h4>${esc(T('pl_meal'))}</h4><div class="chkh-seg" role="group" aria-label="${esc(T('pl_meal'))}">${['fixed', 'range', 'none'].map((m) => `<button type="button" data-act="chk-j-pl-meal" data-v="${m}" aria-pressed="${m === h.meal}">${esc(T(`pl_m_${m}`))}</button>`).join('')}</div>`;
        const sched = `<section class="mi-card"><h3>${esc(T('pl_sched'))}</h3><div class="chkpl-two">${timeField('data-f', 'in', T('pl_in'), h.in)}${timeField('data-f', 'out', T('pl_out'), h.out)}</div>
            ${meal}${mealFields('data-f', h)}<div class="chkpl-prev">${previewHtml(E)}</div>${otherHtml(E)}</section>`;
        const remind = E.kind === 'personal' && fx ? `<details class="chkpl-remind"${E.remindOpen ? ' open' : ''}><summary>${esc(T('pl_remind'))}</summary>${fx.optionsFields(fxCtx())}</details>` : '';
        const msg = E.err ? `<p class="chk-notice chk-warn" role="alert">${warnIc}<span>${esc(E.err)}</span></p>` : '';
        return `${per}${daysHtml(E)}${sched}${remind}${msg}<button type="button" class="mi-btn block" data-act="chk-j-pl-save"${E.busy ? ' disabled' : ''}>${esc(T(E.busy ? 'pl_saving' : 'pl_save'))}</button>
            <p class="chk-muted chk-small">${esc(T('pl_warn_only'))} ${esc(T('pl_legal'))}</p>`;
    }
    const view = (kind) => `<div class="chkpl" id="chkpl" data-kind="${kind}">${inner(state(kind))}</div>`;

    // ---------- pintar y escuchar ----------
    const rootOf = (kind) => { const r = document.getElementById('chkpl'); return r && r.dataset.kind === kind ? r : null; };
    function applyOpt(root, E) {
        if (!E.opt) return;
        Object.entries(E.opt).forEach(([name, v]) => { const el = root.querySelector(`[name="${name}"]`); if (!el) return; if (el.type === 'checkbox') el.checked = v; else el.value = v; });
    }
    function redraw(kind) {
        const root = rootOf(kind); if (!root) return;
        const E = state(kind); root.innerHTML = inner(E); applyOpt(root, E);
    }
    function onInput(ev) {
        const root = ev.currentTarget; const E = state(root.dataset.kind); const el = ev.target; if (!E.loaded || !el) return;
        const f = el.getAttribute('data-f'); const o = el.getAttribute('data-o');
        if (f) {
            const v = f === 'len' ? Number(el.value) : toMin(el.value);
            if (v === null) return;
            E.hours = { ...E.hours, [f]: v }; E.err = '';
            const box = root.querySelector('.chkpl-prev'); if (box) box.innerHTML = previewHtml(E);
        } else if (o && E.other) {
            if (o === 'key') { E.other.key = el.value; const d = daysNow(E)[el.value]; E.other.hours = { from: null, to: null, len: 60, ...(d || E.hours) }; E.other.err = ''; redraw(E.kind); return; }
            if (o === 'meal') { if (E.other.hours.meal === el.value) return; const h = { ...E.other.hours, meal: el.value }; E.other.hours = el.value === 'none' ? h : { ...h, ...mealDefaults(h) }; E.other.err = ''; redraw(E.kind); return; }
            const v = o === 'len' ? Number(el.value) : toMin(el.value);
            if (v !== null) E.other.hours = { ...E.other.hours, [o]: v };
        } else if (el.name) {
            E.opt = E.opt || {}; E.opt[el.name] = el.type === 'checkbox' ? el.checked : el.value;
        }
    }
    // después de cada pintada de la pantalla
    function bind(kind) {
        const E = state(kind);
        if (!E.loaded && !E.loading && !E.fail) load(kind);
        const root = rootOf(kind); if (!root || root.dataset.bound) return;
        root.dataset.bound = '1'; root.addEventListener('input', onInput); root.addEventListener('change', onInput);
        root.addEventListener('toggle', (ev) => { if (ev.target.classList && ev.target.classList.contains('chkpl-remind')) state(root.dataset.kind).remindOpen = ev.target.open; }, true);
        applyOpt(root, E);
    }

    // ---------- tocar ----------
    async function click(kind, act, el) {
        const E = state(kind); const v = el && el.dataset ? el.dataset.v : undefined;
        if (act === 'chk-j-pl-retry') { E.fail = false; redraw(kind); load(kind); return; }
        if (!E.loaded || E.busy) return;
        E.err = '';
        if (act === 'chk-j-pl-period' && PERIODS.includes(v)) { E.period = v; E.off = 0; E.other = null; redraw(kind); return; }
        if (act === 'chk-j-pl-day') {
            const days = daysNow(E);
            if (Object.prototype.hasOwnProperty.call(days, v)) delete days[v]; else days[v] = 0;
            touched(E); if (E.other && !Object.prototype.hasOwnProperty.call(days, E.other.key)) E.other = null;
            redraw(kind); return;
        }
        if (act === 'chk-j-pl-prev') { if (E.off > -3) E.off -= 1; E.other = null; redraw(kind); return; }
        if (act === 'chk-j-pl-next') { if (E.off < 2) E.off += 1; E.other = null; redraw(kind); return; }
        if (act === 'chk-j-pl-mf') {
            const days = daysNow(E); datesOf(E.period, viewStart(E)).forEach((d) => { if (dowOf(d) < 5) days[d] = 0; });
            touched(E); redraw(kind); return;
        }
        if (act === 'chk-j-pl-copy') {
            const prev = E.work[E.period][moveStart(E.period, viewStart(E), -1)] || {};
            if (!Object.keys(prev).length) { H.toast(T(E.period === 'half' ? 'pl_copy_no_half' : 'pl_copy_no_month')); return; }
            E.work[E.period][viewStart(E)] = copyDays(E.period, viewStart(E), prev);
            touched(E); E.other = null; H.toast(T('pl_copied')); redraw(kind); return;
        }
        if (act === 'chk-j-pl-shift') {
            // las fechas marcadas se quedan donde están: la semana A pasa a ser la B
            E.anchor = addDays(E.anchor, dayNum(E.anchor) - dayNum(CAT_ANCHOR) >= 7 ? -7 : 7);
            E.fortnight = Object.fromEntries(Object.entries(E.fortnight).map(([k, d]) => [String((Number(k) + 7) % 14), d]));
            E.other = null; redraw(kind); return;
        }
        if (act === 'chk-j-pl-meal') {
            if (v === E.hours.meal) return;
            const h = { ...E.hours, meal: v }; E.hours = v === 'none' ? h : { ...h, ...mealDefaults(h) };
            redraw(kind); return;
        }
        if (act === 'chk-j-pl-other') {
            const days = daysNow(E); const keys = Object.keys(days);
            if (!keys.length) { H.toast(T('pl_need_days')); return; }
            const key = keys.find((k) => !days[k]) || keys[0];
            E.other = { key, hours: { from: null, to: null, len: 60, ...(days[key] || E.hours) }, err: '' }; redraw(kind); return;
        }
        if (act === 'chk-j-pl-cancel') { E.other = null; redraw(kind); return; }
        if (act === 'chk-j-pl-add' && E.other) {
            const bad = check(E.other.hours); if (bad) { E.other.err = bad; redraw(kind); return; }
            daysNow(E)[E.other.key] = same(E.other.hours, E.hours) ? 0 : clean(E.other.hours);
            touched(E); E.other = null; redraw(kind); return;
        }
        if (act === 'chk-j-pl-del') { daysNow(E)[v] = 0; touched(E); redraw(kind); return; }
        if (act === 'chk-j-pl-save') await save(kind);
    }

    async function save(kind) {
        const E = state(kind);
        const bad = check(E.hours); if (bad) { E.err = T(bad); redraw(kind); return; }
        const body = { period: E.period, hours: clean(E.hours), tz: -new Date().getTimezoneOffset() };
        if (E.period === 'week' || E.period === 'fortnight') {
            const days = E.period === 'week' ? E.week : E.fortnight;
            if (!Object.keys(days).length) { E.err = T('pl_err_days'); redraw(kind); return; }
            body.days = days; if (E.period === 'fortnight') body.anchor = E.anchor;
        } else {
            const starts = new Set([viewStart(E)]); E.dirty.forEach((k) => { const [p, s] = k.split('|'); if (p === E.period) starts.add(s); });
            const periods = {};
            [...starts].sort().forEach((s) => { const d = E.work[E.period][s] || {}; if (Object.keys(d).length || E.stored.has(`${E.period}|${s}`)) periods[s] = d; });
            const keep = Object.keys(periods).slice(-4);
            if (!keep.length) { E.err = T('pl_err_days'); redraw(kind); return; }
            body.periods = Object.fromEntries(keep.map((s) => [s, periods[s]]));
        }
        E.busy = true; redraw(kind);
        try {
            const r = await H.api('PUT', `/chkp/plan/${kind}`, { ...body, lang: H.lang() });
            if (kind === 'personal' && fx) await savePrefs(E);
            const open = E.remindOpen; const off = E.off; const period = E.period;
            fill(E, r); E.remindOpen = open; if (E.period === period) E.off = off;
            if (E.period === 'fortnight') { try { localStorage.setItem('mi.chk.cat', String(((Math.round((dayNum(E.anchor) - dayNum(CAT_ANCHOR)) / 7) % 2) + 2) % 2)); } catch { /* sin almacenamiento */ } }
            H.toast(T('pl_saved'));
            if (O && O.saved) O.saved(kind);
        } catch (e) {
            E.busy = false; if (!H.fail(e, true)) E.err = H.errText(e);
        }
        redraw(kind);
    }
    // «Mi horario» de la persona (para el aviso de olvido) y sus avisos opcionales
    async function savePrefs(E) {
        const root = rootOf('personal'); if (!root) return;
        const on = (n) => { const el = root.querySelector(`[name="${n}"]`); return el ? el : null; };
        if (!on('forgetOn')) return;
        await H.api('PUT', '/chkp/prefs', {
            entryMin: E.hours.in, exitMin: E.hours.out, forgetOn: on('forgetOn').checked, forgetAfterH: Number(on('forgetAfterH').value), extraOn: on('extraOn').checked,
            extraLimitH: Number(on('extraLimitH').value), restOn: on('restOn').checked, restAfterH: Number(on('restAfterH').value), lang: H.lang(),
        });
        await fx.loadPrefs(fxCtx());
    }

    return { view, bind, click, reset };
}

if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ChkPlan = api;
})();
