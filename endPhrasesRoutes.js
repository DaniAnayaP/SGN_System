'use strict';
// ---------------------------------------------------------------------------
// FRASES DEL DÍA (App 2) · la ruta de la PERSONA (Bearer de persona, igual que el resto de /api/public/mi/*). Las reglas y la tabla están en endPhrasesDb.js; la pantalla del equipo de SGN, en endPhrasesAdmin.js.
//
//   GET /api/public/mi/phrases  →  { today, phrase:{ id, text, source:'sgn', kind }|null, previous:[{ id, date, text, source }] }   lo de «Novedades»: la frase de hoy y las de los días anteriores
//
// Acepta `d` (la fecha de HOY en el celular, «AAAA-MM-DD»; se usa solo si está a un día de la de la Ciudad de México) y `lang` (es|en; el inglés vacío cae al español).
// La persona SOLO ve: no hay rutas que escriban. Lo que sale es lo que SGN dejó PROGRAMADO (y las frases de fábrica, una por día).
//
// AVISOS (Daniel, 2026-12-17: «todas las novedades deben llegar como notificaciones, y quedar en el historial»): noticesFor(person) devuelve los avisos de la campana de la frase del día —la de hoy y la de ayer— con
// el texto en los dos idiomas. Llega a las 8:00 de la mañana del teléfono de la persona (endNewsTime.js); la campana, el aviso del teléfono (endPersonsPush.js) y «Actividad» salen de este mismo aviso.
// ---------------------------------------------------------------------------
const time = require('./endNewsTime');
const NOTICE_DAYS = 2; // hoy y ayer

module.exports = function registerEndPhrasesRoutes(app, deps) {
    const { endPhrases: store, endPersons, withPerson, secure, pageLimiter } = deps;
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    app.get('/api/public/mi/phrases', pageLimiter, secure, withPerson, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json(store.todayFor(q(req, 'd'), q(req, 'lang')));
    });
    // Los avisos de la frase del día de UNA persona. Nada antes de que ella existiera (una cuenta nueva no recibe las frases de días pasados).
    function noticesFor(person, nowMs = Date.now(), days = NOTICE_DAYS) { // `days`: la campana y el teléfono usan hoy y ayer; Actividad pide más días atrás
        const out = [];
        try {
            const tz = time.deviceTz(endPersons ? endPersons.pushDevices(person.id) : []);
            const today = time.localYmd(nowMs, tz);
            const created = Date.parse(person.createdAt || '') || 0;
            for (let i = 0; i < days; i += 1) {
                const date = time.addDays(today, -i);
                const at = time.zonedIso(date, time.MORNING, tz);
                if (Date.parse(at) > nowMs || Date.parse(at) < created) continue; // todavía no es su hora, o la cuenta es más nueva
                const ph = store.phraseOn(date);
                if (ph) out.push({ key: `phrase:${date}`, source: 'phrase', kind: 'daily', at, date, textEs: ph.es, textEn: ph.en });
            }
        } catch (err) { console.error('[frases] avisos:', err && err.message); }
        return out;
    }
    return { noticesFor };
};
