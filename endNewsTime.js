'use strict';
// ---------------------------------------------------------------------------
// «Novedades» · LA HORA DE LOS AVISOS (Daniel, 2026-12-17: «deben llegar como notificaciones todas las novedades»). La frase del día y las celebraciones que empiezan llegan por la MAÑANA, a la hora del teléfono de la persona
// (la zona del aparato que ya guarda ec_person_push.tz; sin ella, la Ciudad de México): así no suena a medianoche y el aviso y la pestaña de Novedades hablan del mismo día.
// Este archivo solo hace cuentas de fecha y hora; no toca la base.
// ---------------------------------------------------------------------------
const TZ_DEFAULT = 'America/Mexico_City';
const MORNING = '08:00';

const validTz = (tz) => { if (typeof tz !== 'string' || !tz || tz.length > 64) return false; try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };
const zoneOr = (tz) => (validTz(tz) ? tz : TZ_DEFAULT);
const parts = (ms, tz) => {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const o = {};
    for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
    return o;
};
// «2026-12-17» en esa zona para ese instante
const localYmd = (ms, tz) => { const o = parts(ms, zoneOr(tz)); return `${o.year}-${o.month}-${o.day}`; };
const offsetMs = (ms, tz) => { const o = parts(ms, tz); return Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute, +o.second) - Math.floor(ms / 1000) * 1000; };
// La hora de pared «ymd hm» de esa zona, como instante UTC en ISO con «Z» (dos pasadas: cubre el cambio de horario)
function zonedIso(ymd, hm, tz) {
    const zone = zoneOr(tz);
    const [y, m, d] = String(ymd).split('-').map(Number); const [h, mi] = String(hm || MORNING).split(':').map(Number);
    const wall = Date.UTC(y, m - 1, d, h, mi);
    let ms = wall - offsetMs(wall, zone);
    ms = wall - offsetMs(ms, zone);
    return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}
const addDays = (ymd, n) => { const [y, m, d] = String(ymd).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
// La zona del aparato más reciente de la persona con avisos activos (si ninguno la guardó, la de México)
const deviceTz = (devices) => { for (let i = (devices || []).length - 1; i >= 0; i -= 1) if (validTz(devices[i].tz)) return devices[i].tz; return TZ_DEFAULT; };

module.exports = { TZ_DEFAULT, MORNING, validTz, zoneOr, localYmd, zonedIso, addDays, deviceTz };
