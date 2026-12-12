'use strict';
// ---------------------------------------------------------------------------
// «Mis clientes» · app del CLIENTE FINAL (Daniel, 2026-12-10: «Sí, arrancamos con barbería y la web instalable por QR»).
// Aquí vive la lógica PURA (sin base de datos ni servidor): vocabulario por giro, validación de celular/PIN/horario, y el cálculo de las horas libres de una cita.
// Reglas que se respetan: toda fecha se guarda en UTC y se muestra en la zona del NEGOCIO (clients.time_zone), igual que el resto del sistema.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

// Cada giro cambia SOLO el vocabulario de la app (la base es la misma). Hoy solo barbería; la lista es extensible.
const EC_GIROS = {
    barber: {
        id: 'barber',
        vocab: {
            es: { staff: 'Barbero', staffPlural: 'Barberos', anyStaff: 'Cualquier barbero', service: 'Servicio', services: 'Servicios', appt: 'cita', apptPlural: 'citas', book: 'Agendar cita' },
            en: { staff: 'Barber', staffPlural: 'Barbers', anyStaff: 'Any barber', service: 'Service', services: 'Services', appt: 'appointment', apptPlural: 'appointments', book: 'Book appointment' },
        },
    },
};
const DEFAULT_GIRO = 'barber';
const giroOf = (id) => EC_GIROS[id] || EC_GIROS[DEFAULT_GIRO];

const DEPARTMENT_KEY = 'my-customers'; // el departamento «Mis clientes» (MODULE_CATALOG)
const SLOT_MINUTES = 30;               // paso de las horas que se ofrecen
const BOOKING_DAYS_AHEAD = 30;         // hasta cuántos días adelante se puede agendar
const MIN_LEAD_MINUTES = 30;           // una cita no se agenda con menos de esto de anticipación
const MAX_ACTIVE_APPOINTMENTS = 3;     // citas por confirmar o confirmadas que puede tener a la vez una persona
const SESSION_DAYS = 90;               // cuánto dura el token de un aparato
const PIN_MAX_FAILS = 5;               // intentos fallidos antes del bloqueo temporal
const PIN_LOCK_MINUTES = 15;
const NAME_MAX = 60;
const SERVICE_NAME_MAX = 60;
const MAX_SERVICES = 60;
const MAX_STAFF = 40;
const APPT_STATUSES = ['pending', 'confirmed', 'done', 'cancelled'];
const ACTIVE_STATUSES = ['pending', 'confirmed']; // los que ocupan la agenda

// El token del QR: aleatorio y permanente (solo cambia a propósito). 128 bits en base64url.
const newToken = () => crypto.randomBytes(16).toString('base64url');
const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;
const isToken = (value) => TOKEN_RE.test(String(value || ''));

// Sesión del aparato: el token va al celular y en la base solo queda su huella.
const newSessionToken = () => crypto.randomBytes(32).toString('base64url');
const hashSessionToken = (token) => crypto.createHash('sha256').update(String(token || '')).digest('hex');

// ---- celular, PIN, nombre ----
const cleanPhone = (raw) => String(raw == null ? '' : raw).replace(/\D+/g, '');
const validPhone = (digits) => /^\d{8,15}$/.test(digits);
const validPin = (pin) => /^\d{4,6}$/.test(String(pin == null ? '' : pin));
const cleanName = (raw) => String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
// Cómo se enseña un celular al negocio: 55 1234 5678 (si son 10 dígitos) o tal cual.
const showPhone = (digits) => (/^\d{10}$/.test(digits) ? `${digits.slice(0, 2)} ${digits.slice(2, 6)} ${digits.slice(6)}` : digits);
// Sin el acceso «ver el celular de los clientes» el celular sale tapado DESDE EL SERVIDOR (no solo escondido en la pantalla): 55 •••• 4821. Con menos de 8 dígitos todo se tapa.
const maskPhone = (digits) => { const d = String(digits || ''); if (!d) return ''; return d.length >= 8 ? `${d.slice(0, 2)} •••• ${d.slice(-4)}` : '••••'; };

// ---- fechas y horas ----
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
function isValidDate(text) {
    if (!DATE_RE.test(String(text || ''))) return false;
    const [y, m, d] = text.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
const weekdayOfDate = (date) => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }; // 0 = domingo
const addDays = (date, n) => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const toMinutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const validTime = (text) => TIME_RE.test(String(text || ''));
const fromMinutes = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// Zona horaria del negocio (IANA). Una zona que el servidor no conoce cae a México centro, la de siempre.
const DEFAULT_TIME_ZONE = 'America/Mexico_City';
// La moneda de lo que se cobra en el negocio es la de su plan (Planes solo permite estas dos; sin plan o con otra cosa, pesos como siempre).
const CURRENCIES = ['MXN', 'USD'];
const DEFAULT_CURRENCY = 'MXN';
const safeCurrency = (value) => (CURRENCIES.includes(value) ? value : DEFAULT_CURRENCY);
function safeZone(tz) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return tz; } catch { return DEFAULT_TIME_ZONE; }
}
function tzParts(tz, ms) {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const p = {};
    f.formatToParts(new Date(ms)).forEach((x) => { if (x.type !== 'literal') p[x.type] = x.value; });
    return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour) % 24, mi: Number(p.minute), s: Number(p.second) };
}
const tzOffsetMs = (tz, ms) => { const p = tzParts(tz, ms); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000; };
// «2026-12-14» + «16:00» en la zona del negocio → milisegundos UTC
function localToUtcMs(tz, date, time) {
    const [y, m, d] = date.split('-').map(Number);
    const [h, mi] = time.split(':').map(Number);
    const guess = Date.UTC(y, m - 1, d, h, mi, 0);
    const off = tzOffsetMs(tz, guess);
    let utc = guess - off;
    const off2 = tzOffsetMs(tz, utc);
    if (off2 !== off) utc = guess - off2;
    return utc;
}
// milisegundos UTC → { date: 'YYYY-MM-DD', time: 'HH:MM', weekday } en la zona del negocio
function utcMsToLocal(tz, ms) {
    const p = tzParts(tz, ms);
    const pad = (n) => String(n).padStart(2, '0');
    const date = `${p.y}-${pad(p.m)}-${pad(p.d)}`;
    return { date, time: `${pad(p.h)}:${pad(p.mi)}`, weekday: weekdayOfDate(date) };
}
const isoFromMs = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const msFromIso = (iso) => Date.parse(iso);

// ---- horario semanal ----
// 7 renglones (0 = domingo … 6 = sábado): { open: 'HH:MM', close: 'HH:MM' } o null (cerrado)
function defaultSchedule() {
    const day = { open: '10:00', close: '19:00' };
    return [null, { ...day }, { ...day }, { ...day }, { ...day }, { ...day }, { ...day }];
}
// → { schedule } o { error: 'SCHEDULE' }
function normalizeSchedule(raw) {
    if (!Array.isArray(raw) || raw.length !== 7) return { error: 'SCHEDULE' };
    const out = [];
    for (const day of raw) {
        if (day === null || day === undefined || day === false) { out.push(null); continue; }
        if (!day || typeof day !== 'object') return { error: 'SCHEDULE' };
        const open = String(day.open || ''); const close = String(day.close || '');
        if (!TIME_RE.test(open) || !TIME_RE.test(close)) return { error: 'SCHEDULE' };
        if (toMinutes(close) - toMinutes(open) < SLOT_MINUTES) return { error: 'SCHEDULE' };
        out.push({ open, close });
    }
    return { schedule: out };
}
function parseSchedule(text) {
    try { const r = normalizeSchedule(JSON.parse(text)); return r.schedule || defaultSchedule(); } catch { return defaultSchedule(); }
}

// ---- horas libres ----
// Las fechas que se ofrecen: de HOY (en la zona del negocio) hasta BOOKING_DAYS_AHEAD días, solo los días que el negocio abre.
function bookableDates(tz, schedule, nowMs) {
    const today = utcMsToLocal(tz, nowMs).date;
    const out = [];
    for (let i = 0; i <= BOOKING_DAYS_AHEAD; i += 1) {
        const date = addDays(today, i);
        if (schedule[weekdayOfDate(date)]) out.push(date);
    }
    return out;
}
// Las horas de inicio libres de UN día para un servicio. busy = [{ staffId, startMs, endMs }] de las citas que ocupan la agenda ese día.
// staffIds = quiénes pueden atender (uno si la persona eligió; todos los activos si eligió «cualquiera»). Con varios, a cada hora se le asigna el primero que esté libre.
// → [{ time: '16:00', startMs, endMs, staffId }]
function freeSlots({ tz, schedule, date, durationMin, staffIds, busy, nowMs }) {
    if (!isValidDate(date) || !Array.isArray(staffIds) || !staffIds.length) return [];
    const hours = schedule[weekdayOfDate(date)];
    if (!hours) return [];
    const earliest = nowMs + MIN_LEAD_MINUTES * 60000;
    const out = [];
    const openMin = toMinutes(hours.open); const closeMin = toMinutes(hours.close);
    for (let at = openMin; at + durationMin <= closeMin; at += SLOT_MINUTES) {
        const time = fromMinutes(at);
        const startMs = localToUtcMs(tz, date, time);
        const endMs = startMs + durationMin * 60000;
        if (startMs < earliest) continue;
        const free = staffIds.find((id) => !busy.some((b) => b.staffId === id && b.startMs < endMs && b.endMs > startMs));
        if (free !== undefined) out.push({ time, startMs, endMs, staffId: free });
    }
    return out;
}

// El nombre de un servicio/miembro del equipo: sin espacios de más y con tope
const cleanLabel = (raw, max) => String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, max);
// Duración (minutos enteros, de 5 a 480) y precio (de 0 a 999,999.99) de un servicio; null si no es válido.
const cleanDuration = (raw) => { const n = Number(raw); return Number.isInteger(n) && n >= 5 && n <= 480 ? n : null; };
const cleanPrice = (raw) => { const n = Number(raw); return Number.isFinite(n) && n >= 0 && n <= 999999.99 ? Math.round(n * 100) / 100 : null; };

// ---- Atender la cita (Daniel, 2026-12-11: «Sí a las recomendaciones» de la maqueta «Mi cartera de servicios») ----
// La parte operativa la hace el trabajador desde la App del equipo: confirma o rechaza, marca que el cliente LLEGÓ, toma fotos de antes y después, anota el servicio y lo cobra.
// SGN solo ANOTA el cobro (monto y forma): no procesa pagos ni guarda números de tarjeta.
const CHARGE_METHODS = ['cash', 'terminal', 'transfer'];       // efectivo · terminal (tarjeta) del negocio · transferencia
const PHOTO_KINDS = ['before', 'after'];
const PHOTO_MAX_BYTES = 450 * 1024;                            // una foto ya reducida en el celular; el tope se revisa en el SERVIDOR
const THUMB_MAX_BYTES = 40 * 1024;
const MAX_PHOTOS_PER_APPT = 12;
const NOTE_MAX = 500;
const ACTION_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;                  // la clave que el celular le pone a cada acción (reintentar con la misma no duplica nada)
const ACTION_BACK_MS = 30 * 86400000;                          // la hora real de una acción hecha sin internet puede ser de hasta 30 días atrás…
const ACTION_AHEAD_MS = 5 * 60000;                             // …y no del futuro (más de 5 min = reloj mal puesto)
const ON_MY_WAY_BEFORE_MS = 3 * 3600000;                       // «Voy en camino» solo se puede avisar de 3 horas antes de la cita…
const ON_MY_WAY_AFTER_MS = 2 * 3600000;                        // …a 2 horas después de que termina
const cleanNote = (raw) => String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
const cleanActionId = (raw) => (typeof raw === 'string' && ACTION_ID_RE.test(raw) ? raw : '');
const isChargeMethod = (value) => CHARGE_METHODS.includes(value);
// La hora real que dio el celular (ISO) → ISO limpio; si falta, no es una fecha o es imposible (futuro / muy vieja), vale la del servidor.
function actionTime(raw, nowMs) {
    const ms = typeof raw === 'string' && raw.length <= 40 ? Date.parse(raw) : NaN;
    if (!Number.isFinite(ms) || ms > nowMs + ACTION_AHEAD_MS || ms < nowMs - ACTION_BACK_MS) return isoFromMs(nowMs);
    return isoFromMs(ms);
}
// Una foto llega como «data URL» (jpeg, png o webp) ya reducida: se revisa el tipo, que los primeros bytes sean de una imagen de verdad y el tope de tamaño. → { mime, data } o null
function parseImage(raw, maxBytes) {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof raw === 'string' ? raw : '');
    if (!m) return null;
    const data = Buffer.from(m[2], 'base64');
    if (!data.length || data.length > maxBytes) return null;
    const ok = (m[1] === 'image/jpeg' && data[0] === 0xff && data[1] === 0xd8) || (m[1] === 'image/png' && data[0] === 0x89 && data[1] === 0x50) || (m[1] === 'image/webp' && data.subarray(0, 4).toString() === 'RIFF');
    return ok ? { mime: m[1], data } : null;
}

module.exports = {
    CHARGE_METHODS, PHOTO_KINDS, PHOTO_MAX_BYTES, THUMB_MAX_BYTES, MAX_PHOTOS_PER_APPT, NOTE_MAX, ON_MY_WAY_BEFORE_MS, ON_MY_WAY_AFTER_MS, cleanNote, cleanActionId, isChargeMethod, actionTime, parseImage,
    EC_GIROS, DEFAULT_GIRO, giroOf, DEPARTMENT_KEY, SLOT_MINUTES, BOOKING_DAYS_AHEAD, MIN_LEAD_MINUTES, MAX_ACTIVE_APPOINTMENTS, SESSION_DAYS, PIN_MAX_FAILS, PIN_LOCK_MINUTES,
    NAME_MAX, SERVICE_NAME_MAX, MAX_SERVICES, MAX_STAFF, APPT_STATUSES, ACTIVE_STATUSES,
    newToken, isToken, newSessionToken, hashSessionToken,
    cleanPhone, validPhone, validPin, cleanName, showPhone, maskPhone, cleanLabel, cleanDuration, cleanPrice,
    isValidDate, validTime, weekdayOfDate, addDays, toMinutes, fromMinutes, DEFAULT_TIME_ZONE, safeZone, CURRENCIES, DEFAULT_CURRENCY, safeCurrency, localToUtcMs, utcMsToLocal, isoFromMs, msFromIso,
    defaultSchedule, normalizeSchedule, parseSchedule, bookableDates, freeSlots,
};
