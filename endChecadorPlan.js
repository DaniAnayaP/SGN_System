'use strict';
// ---------------------------------------------------------------------------
// «MI JORNADA» POR PERIODOS · Checador personal de Umbral (Daniel, 2026-12-23: «mi jornada es quincenal, mensual, semana, por catorcena, y dependiendo a eso, ya puedas agregar los días… esta es mi hora de entrada,
// mi hora de comida, mi hora de regreso de comer y mi salida… y un tiempo para poder tomar la comida, ejemplo desde las 10 am hasta las 3 pm solo 1 hr»; aceptó la maqueta: «Jornada así, hazlo»).
// Funciones PURAS (sin base de datos): revisan lo que manda la pantalla y dicen, para una fecha, cuántos minutos le tocan. Las usa endChecadorPersonalDb.js.
//   · period: 'week' | 'fortnight' se repiten solas (`days` = posiciones dentro del periodo: 0 = el lunes en que empieza) · 'half' | 'month' se marcan cada vez (`days` = fechas).
//   · hours = { in, out, meal: 'fixed'|'range'|'none', from, to, len } en minutos del día. 'fixed' = sale a comer a `from` y regresa a `to` · 'range' = puede salir entre `from` y `to`, `len` minutos.
//   · En `days`, el valor 0 = ese día usa el horario de siempre; un objeto hours = ese día es distinto.
//   · Lo que toca trabajar = de la entrada a la salida (puede pasar de la medianoche) menos la comida.
// ---------------------------------------------------------------------------
const PERIODS = ['week', 'fortnight', 'half', 'month'];
const MEALS = ['fixed', 'range', 'none'];
const KINDS = ['personal', 'team', 'biz', 'jobs'];
const LIMITS = { stepMin: 5, spanMax: 1080, workMax: 960, lenMin: 15, lenMax: 180, periodsPerSave: 4, farDays: 400 };

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const atStep = (v) => Number.isInteger(v) && v >= 0 && v <= 1435 && v % LIMITS.stepMin === 0;
const fwd = (a, b) => (b - a + 1440) % 1440; // minutos de `a` hasta `b`, pasando la medianoche si hace falta
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const dayNum = (ymd) => Math.round(Date.parse(`${ymd}T00:00:00Z`) / 86400000);
const fromNum = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const addDays = (ymd, n) => fromNum(dayNum(ymd) + n);
const dowOf = (ymd) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes

// el día en que empieza el periodo que contiene `date` (la catorcena se cuenta desde `anchor`, un lunes en que empieza una)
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
    const y = Number(start.slice(0, 4)); const m = Number(start.slice(5, 7));
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

// lo que manda la pantalla → { hours } limpio o { error }
function readHours(raw) {
    const h = isObj(raw) ? raw : {};
    if (!atStep(h.in) || !atStep(h.out) || h.in === h.out) return { error: 'CHKP_PLAN_HOURS' };
    const span = fwd(h.in, h.out);
    if (span > LIMITS.spanMax) return { error: 'CHKP_PLAN_HOURS' };
    if (!MEALS.includes(h.meal)) return { error: 'CHKP_PLAN_MEAL' };
    const out = { in: h.in, out: h.out, meal: h.meal, from: null, to: null, len: 0 };
    if (h.meal !== 'none') {
        if (!atStep(h.from) || !atStep(h.to)) return { error: 'CHKP_PLAN_MEAL' };
        const a = fwd(h.in, h.from); const b = fwd(h.in, h.to);
        if (!(a < b && b <= span)) return { error: 'CHKP_PLAN_MEAL' }; // la comida va dentro de la jornada
        const len = h.meal === 'fixed' ? b - a : h.len;
        if (!Number.isInteger(len) || len % LIMITS.stepMin !== 0 || len < LIMITS.lenMin || len > LIMITS.lenMax || len > b - a) return { error: 'CHKP_PLAN_MEAL' };
        Object.assign(out, { from: h.from, to: h.to, len });
    }
    const work = span - out.len;
    if (work <= 0 || work > LIMITS.workMax) return { error: 'CHKP_PLAN_HOURS' };
    return { hours: out };
}
const workOf = (h) => fwd(h.in, h.out) - (h.len || 0);

// los días marcados de un periodo; `valid` dice qué llaves se aceptan
function readDays(raw, valid, allowEmpty) {
    if (!isObj(raw)) return { error: 'CHKP_PLAN_DAYS' };
    const keys = Object.keys(raw);
    if ((!keys.length && !allowEmpty) || keys.length > 31 || !keys.every(valid)) return { error: 'CHKP_PLAN_DAYS' };
    const days = {};
    for (const k of keys.sort()) {
        if (raw[k] === 0) { days[k] = 0; continue; }
        const r = readHours(raw[k]); if (r.error) return r;
        days[k] = r.hours;
    }
    return { days };
}

// body = { period, anchor?, hours, days? (semana y catorcena), periods?: { inicio: days } (quincena y mes) } → { plan, periods } o { error }
function readPlan(body, today) {
    const b = isObj(body) ? body : {};
    if (!PERIODS.includes(b.period)) return { error: 'CHKP_PLAN_PERIOD' };
    const h = readHours(b.hours); if (h.error) return h;
    const plan = { period: b.period, anchor: '', hours: h.hours, days: {} };
    if (b.period === 'week' || b.period === 'fortnight') {
        const size = b.period === 'week' ? 7 : 14;
        if (b.period === 'fortnight') {
            if (!isDate(b.anchor) || dowOf(b.anchor) !== 0) return { error: 'CHKP_PLAN_PERIOD' };
            plan.anchor = b.anchor;
        }
        const d = readDays(b.days, (k) => /^\d{1,2}$/.test(k) && Number(k) < size && String(Number(k)) === k); if (d.error) return d;
        plan.days = d.days;
        return { plan, periods: {} };
    }
    if (!isObj(b.periods)) return { error: 'CHKP_PLAN_DAYS' };
    const starts = Object.keys(b.periods);
    if (!starts.length || starts.length > LIMITS.periodsPerSave) return { error: 'CHKP_PLAN_DAYS' };
    const periods = {};
    for (const s of starts) {
        if (!isDate(s) || periodStart(b.period, s) !== s || Math.abs(dayNum(s) - dayNum(today)) > LIMITS.farDays) return { error: 'CHKP_PLAN_PERIOD' };
        const end = periodEnd(b.period, s);
        const d = readDays(b.periods[s], (k) => isDate(k) && k >= s && k <= end, true); if (d.error) return d; // (vacío = todo ese periodo descansa, p. ej. vacaciones)
        periods[s] = d.days;
    }
    return { plan, periods };
}

// ¿Qué le toca ese día? null = ese periodo no está marcado (no hay jornada) · { min: 0, hours: null } = descanso · { min, hours }
function dayOn(plan, periods, date) {
    let days; let key;
    if (plan.period === 'week' || plan.period === 'fortnight') {
        days = plan.days; key = String(dayNum(date) - dayNum(periodStart(plan.period, date, plan.anchor)));
    } else {
        days = periods.get(periodStart(plan.period, date)); key = date;
        if (!days) return null;
    }
    if (!Object.prototype.hasOwnProperty.call(days, key)) return { min: 0, hours: null };
    const hours = days[key] || plan.hours;
    return { min: workOf(hours), hours };
}

// ---------------------------------------------------------------------------
// «TU AÑO» (Daniel, 2026-12-23: «al momento de crearla, me muestre todo el año, para así yo mismo poner en caso de días festivos… descanso obligatorio»; «si vengan marcados como descanso»).
// Cada día puede llevar una marca de la persona. 'work' = ese día sí trabaja; las demás = no le toca trabajar (no cuenta como falta ni retardo; lo que trabaje es extra).
const MARKS = ['work', 'rest', 'obl', 'fes', 'asu', 'vac', 'inc', 'per'];
const YEAR_SPAN = 62; // cuántos días seguidos se marcan de una sola vez

const nthMonday = (y, month, n) => { const first = `${y}-${String(month).padStart(2, '0')}-01`; return addDays(first, ((7 - dowOf(first)) % 7) + 7 * (n - 1)); };
// Descansos obligatorios (art. 74 de la Ley Federal del Trabajo) y la jornada electoral federal (primer domingo de junio, cada 3 años). Son una SUGERENCIA: la persona puede cambiarlos. [POR CONFIRMAR: revisión del abogado]
function officialDays(year) {
    const y = Number(year);
    const out = [`${y}-01-01`, nthMonday(y, 2, 1), nthMonday(y, 3, 3), `${y}-05-01`, `${y}-09-16`, nthMonday(y, 11, 3), `${y}-12-25`];
    if (y >= 2024 && (y - 2024) % 6 === 0) out.push(`${y}-10-01`); // cambio del Poder Ejecutivo Federal
    if (y >= 2024 && (y - 2024) % 3 === 0) { const first = `${y}-06-01`; out.push(addDays(first, (6 - dowOf(first)) % 7)); }
    return out.sort();
}
// la marca que manda ese día: la de la persona o, si no puso ninguna, «obligatorio» cuando la ley lo dice ('' = ninguna)
const markOn = (marks, date) => marks.get(date) || (officialDays(date.slice(0, 4)).includes(date) ? 'obl' : '');
// `due` = lo que dice su horario ese día (null = sin jornada: no se inventa) · `full` = un día normal suyo, para cuando marca «Trabajo» en su descanso
function applyMark(due, mark, full) {
    if (!mark || !due) return due;
    if (mark === 'work') return due.min > 0 ? due : full;
    return { min: 0, hours: null, mark };
}

module.exports = { PERIODS, MEALS, KINDS, LIMITS, MARKS, YEAR_SPAN, readHours, readPlan, workOf, dayOn, periodStart, periodEnd, addDays, dowOf, isDate, officialDays, markOn, applyMark };
