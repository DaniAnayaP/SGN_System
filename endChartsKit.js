'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · GRÁFICOS DE INICIO de Espacios, Notas y Calendario (Daniel, 2026-12-22: «gráficos de inicio en todos los servicios… entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Aquí viven las ayudas PURAS de fechas que comparten las tres lecturas de solo lectura (endSpacesChartsDb.js, endNotesChartsDb.js, endCalendarChartsDb.js): sin base de datos, sin red, sin zona horaria escondida.
//   · Todas las fechas son DÍAS «AAAA-MM-DD» de la persona: el aparato manda su «hoy» (`today`) y la diferencia con UTC (`tz`, en minutos, como getTimezoneOffset) cuando hay que pasar una hora guardada en UTC a su día local.
//   · La semana empieza en LUNES (igual que el Calendario).
// ---------------------------------------------------------------------------
const notes = require('./endNotes');

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const PERIODS = ['month', '3m', 'year'];
const pad2 = (n) => String(n).padStart(2, '0');

const isDate = (s) => { const m = DATE_RE.exec(String(s || '')); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; };
// el «hoy» que manda el aparato; si no viene o es inválido, el día UTC (igual que Notas y Calendario)
const readToday = (raw) => notes.readToday(typeof raw === 'string' ? raw : '');
const dayNumber = (date) => { const m = DATE_RE.exec(date); return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000); };
const fromDayNumber = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const addDays = (date, n) => fromDayNumber(dayNumber(date) + n);
const daysBetween = (a, b) => dayNumber(b) - dayNumber(a); // b - a
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const ymOf = (date) => date.slice(0, 7);
// Suma `delta` meses a 'AAAA-MM' (puede ser negativo)
function addMonths(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const t = (y * 12 + (m - 1)) + delta;
    return `${Math.floor(t / 12)}-${pad2((t % 12) + 1)}`;
}
// El lunes de la semana de ese día
const weekStart = (date) => addDays(date, -((new Date(dayNumber(date) * 86400000).getUTCDay() + 6) % 7));
// El periodo con el calendario LOCAL de la persona: «Este mes» = el mes calendario; «3 meses» = este mes y los 2 anteriores; «Año» = el año calendario. Fechas inclusivas.
function periodRange(period, today) {
    if (!DATE_RE.test(today || '')) throw new Error('today');
    const y = +today.slice(0, 4); const mo = +today.slice(5, 7);
    if (period === '3m') { const from = addMonths(`${y}-${pad2(mo)}`, -2); return { from: `${from}-01`, to: `${y}-${pad2(mo)}-${pad2(lastDay(y, mo))}` }; }
    if (period === 'year') return { from: `${y}-01-01`, to: `${y}-12-31` };
    return { from: `${y}-${pad2(mo)}-01`, to: `${y}-${pad2(mo)}-${pad2(lastDay(y, mo))}` };
}
const readPeriod = (raw) => (PERIODS.includes(raw) ? raw : 'month');
// La diferencia con UTC en minutos (como getTimezoneOffset): de -840 a 840; cualquier otra cosa = 0
const readTz = (raw) => { const n = Number(raw); return Number.isInteger(n) && n >= -840 && n <= 840 ? n : 0; };
// Una hora guardada en UTC (ISO) → el día local de la persona; '' si no es una fecha
function localDay(iso, tz) {
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? new Date(ms - (tz || 0) * 60000).toISOString().slice(0, 10) : '';
}
// Los últimos `n` meses «AAAA-MM» (el más viejo primero) que terminan en el mes de `today`
function lastMonths(today, n) { const cur = ymOf(today); const keys = []; for (let i = n - 1; i >= 0; i -= 1) keys.push(addMonths(cur, -i)); return keys; }
// Los lunes de las últimas `n` semanas (la más vieja primero) que terminan en la semana de `today`
function lastWeeks(today, n) { const w = weekStart(today); const out = []; for (let i = n - 1; i >= 0; i -= 1) out.push(addDays(w, -7 * i)); return out; }

module.exports = { DATE_RE, PERIODS, isDate, readToday, dayNumber, fromDayNumber, addDays, daysBetween, lastDay, ymOf, addMonths, weekStart, periodRange, readPeriod, readTz, localDay, lastMonths, lastWeeks };
