'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · GRÁFICOS DE INICIO de Inversiones, Préstamos y Capacitación (2026-12-22): las piezas PURAS que comparten sus lecturas (endOpportunitiesChartsRoutes.js, endLoanChartsRoutes.js, endTrainChartsRoutes.js).
// Aquí no hay base de datos ni rutas: solo fechas. Todo se guarda en UTC; para agrupar por día o por mes se mira en la ZONA HORARIA de la persona (la manda su teléfono en ?tz=; una zona que no existe vuelve a Ciudad de México).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');

const PERIODS = ['month', '3m', 'year'];
const periodOf = (raw) => (PERIODS.includes(raw) ? raw : 'month');
// La zona que manda el teléfono (solo letras, números y «/ _ + -»; de cualquier otra cosa → Ciudad de México)
const tzOf = (raw) => (typeof raw === 'string' && raw.length <= 64 && /^[A-Za-z0-9_+\-/]+$/.test(raw) ? ec.safeZone(raw) : ec.DEFAULT_TIME_ZONE);
// «2026-12-14T10:30:00Z» y «2026-12-14 10:30:00» (las dos formas en que las tablas guardan la hora UTC) → milisegundos; lo que no sea una hora → NaN
function parseUtc(s) {
    const t = String(s || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?(\.\d+)?Z?$/.test(t)) return NaN;
    return Date.parse(`${t.replace(' ', 'T')}${/Z$/.test(t) ? '' : 'Z'}`);
}
const todayIn = (tz, nowMs) => ec.utcMsToLocal(tz, nowMs).date;
// el día (AAAA-MM-DD) en que cae esa hora UTC, visto en la zona de la persona; '' si no es una hora
const localDay = (tz, utcStamp) => { const ms = parseUtc(utcStamp); return Number.isNaN(ms) ? '' : ec.utcMsToLocal(tz, ms).date; };
const pad2 = (n) => String(n).padStart(2, '0');
// El periodo como dos fechas «AAAA-MM-DD»: este mes → del 1.° a hoy · 3 meses → desde el 1.° de hace dos meses · año → desde el 1 de enero. Nunca pasa de hoy.
function rangeOf(period, today) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today || ''); if (!m) return null;
    const y = Number(m[1]); const mo = Number(m[2]);
    if (period === 'year') return { from: `${y}-01-01`, to: today };
    if (period === '3m') { const d = new Date(Date.UTC(y, mo - 3, 1)); return { from: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-01`, to: today }; }
    return { from: `${y}-${pad2(mo)}-01`, to: today };
}
const inRange = (day, range) => !!(range && day && day >= range.from && day <= range.to);
// días enteros de una fecha a otra (negativo si ya pasó)
const daysBetween = (a, b) => { const p = (d) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd); }; return Math.round((p(b) - p(a)) / 86400000); };
const sumBy = (list, f) => list.reduce((a, x) => a + (Number(f(x)) || 0), 0);

module.exports = { PERIODS, periodOf, tzOf, parseUtc, todayIn, localDay, rangeOf, inRange, daysBetween, sumBy };
