'use strict';
// ---------------------------------------------------------------------------
// CHECADOR · «sigue sin jornada» (Daniel, 2026-12-23: «en caso de no tener las jornadas, me deben llegar alertas, de sigue sin jornada o falta actualizar»). Son avisos de la CAMPANA de Umbral:
// no guardan nada, salen mientras falte y desaparecen solos en cuanto se arregla. Vuelven a salir como nuevos cada lunes a las 8:00 del teléfono de la persona.
//   · nojor  · usa su Checador personal y no ha puesto su jornada.
//   · year   · en diciembre: ya tiene jornada pero no ha marcado nada del año que sigue (vacaciones, asuetos).
//   · bizshift · tiene un empleo ligado y su negocio todavía no le pone turno.
// Nunca llevan horas ni datos del negocio: solo su nombre.
// ---------------------------------------------------------------------------
const bridge = require('./checadorBridge');
const time = require('./endNewsTime');

module.exports = function createChecadorAlerts({ personal, access, biz, pushDevices }) {
    const openFor = (person) => !!(personal && access && personal.isEnabled() && access.can(person.id, 'checador'));

    // el lunes a las 8:00 (en su zona) más reciente, nunca antes de `since`
    function weekStamp(person, since, nowMs) {
        const tz = time.deviceTz(pushDevices ? pushDevices(person.id) : []);
        const today = time.localYmd(nowMs, tz);
        let monday = time.addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
        if (Date.parse(time.zonedIso(monday, time.MORNING, tz)) > nowMs) monday = time.addDays(monday, -7);
        const at = time.zonedIso(monday, time.MORNING, tz);
        const floor = Date.parse(since || '') || 0;
        return { week: monday, today, tz, at: floor > Date.parse(at) && floor <= nowMs ? new Date(floor).toISOString().replace(/\.\d{3}Z$/, 'Z') : at };
    }

    function own(person, nowMs) {
        if (!openFor(person)) return [];
        const w = weekStamp(person, person.createdAt, nowMs);
        if (!personal.jornadaOf(person.id).defined) return [{ key: `chk:nojor:${w.week}`, source: 'checador', kind: 'nojor', at: w.at }];
        if (w.today.slice(5, 7) !== '12') return [];
        const next = Number(w.today.slice(0, 4)) + 1;
        if (Object.keys(personal.yearView(person.id, next, 'personal', w.today).marks).length) return [];
        return [{ key: `chk:year:${next}`, source: 'checador', kind: 'year', year: next, at: time.zonedIso(`${next - 1}-12-01`, time.MORNING, w.tz) }];
    }

    // sus empleos sin turno: se le pregunta a la misma lógica del negocio (checadorBridge.js), con sus mismas puertas
    function jobs(person, nowMs) {
        const b = bridge.get();
        if (!biz || !b || !b.isOn()) return [];
        const out = [];
        for (const r of biz.rowsOf(person.id).slice(0, 5)) {
            const row = biz.linkOf(person.id, r.id); if (!row) continue;
            const e = biz.employeeOf(row.userId); if (!e || e.clientId !== row.clientId) continue;
            const st = b.state(b.user(e), { tz: -360 }, false);
            if (!st || st.status !== 200 || st.body.shift) continue;
            const w = weekStamp(person, r.linkedAt, nowMs);
            out.push({ key: `chk:biz:${r.id}:${w.week}`, source: 'checador', kind: 'bizshift', businessName: r.business, at: w.at });
        }
        return out;
    }

    // un fallo aquí nunca debe tumbar la campana de los demás servicios
    function noticesFor(person, nowMs = Date.now()) {
        try { return [...own(person, nowMs), ...jobs(person, nowMs)]; } catch (err) { console.error('[avisos] checador:', err && err.message); return []; }
    }

    return { noticesFor };
};
