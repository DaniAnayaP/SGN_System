'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CALENDARIO · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «gráficos de inicio ... entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// SOLO LECTURA, sin tablas nuevas: una lectura (`overview`) junta, con el «hoy» y la zona de la persona, lo MISMO que ya dibuja el Calendario (la misma función `feed` y las mismas capas que ella puede ver), pero ya resumido:
//   · cuántas cosas pendientes tiene hoy, mañana y en los próximos 7 días, y cuántas por día;
//   · lo que sigue (las próximas cosas, ya ordenadas) y en qué se le va la semana (por tipo: eventos, notas, facturas…);
//   · lo POR ATENDER: lo que ya venció y sigue sin hacerse (facturas por pedir, deudas y préstamos abiertos, cuotas sin cubrir, adelantos sin descontar y notas atrasadas), de los últimos 90 días.
// Reglas: solo sus cosas (todas las lecturas filtran por su id), nunca montos (el `feed` no los lleva), sin la capa «Actividad» (ya pasó: no es del futuro) y solo de las capas que la persona tiene encendidas y puede ver.
// «Pendiente» = no está hecha ni en pausa. Un evento de varios días cuenta en cada uno de sus días dentro de la gráfica «día por día» y UNA sola vez en los totales.
// «Atrasada» de Notas usa la misma regla de endNotesDb.js (no es evento, no está hecha ni en pausa y su día límite ya pasó).
// ---------------------------------------------------------------------------
const cal = require('./endCalendar');
const kit = require('./endChartsKit');

const NEXT_DAYS = 7;
const LATE_DAYS = 90;
const NEXT_ROWS = 6;
const LATE_ROWS = 5;
const LAYER_ORDER = ['events', 'notes', 'finance', 'invoices', 'loans', 'advances'];
const LATE_LAYERS = ['finance', 'invoices', 'loans', 'advances'];

module.exports = function createEndCalendarChartsDb(db, { pid, feed }) {
    const lastDay = (it) => it.endDay || it.day;
    const pending = (it) => !it.done && it.status !== 'paused';
    const onDay = (it, d) => it.day <= d && lastDay(it) >= d;

    // Notas atrasadas (misma regla que el número rojo de Notas), de los últimos 90 días
    function lateNotes(personId, today, from) {
        return db.prepare(`SELECT n.id, n.title, n.kind, n.status, COALESCE(NULLIF(n.end_on, ''), NULLIF(n.start_on, '')) AS due FROM ec_notes n
            WHERE n.person_id = ? AND n.kind <> 'event' AND n.status NOT IN ('done', 'paused') AND COALESCE(NULLIF(n.end_on, ''), NULLIF(n.start_on, '')) < ? AND COALESCE(NULLIF(n.end_on, ''), NULLIF(n.start_on, '')) >= ?
            ORDER BY due, n.id`).all(pid(personId), today, from)
            .map((n) => ({ layer: 'notes', kind: n.kind || 'note', id: n.id, title: n.title || '', day: n.due, endDay: '', time: '', endTime: '', place: '', status: n.status || 'todo', done: false }));
    }

    // layers = las capas que la persona puede ver y tiene encendidas (la ruta ya las filtró); «activity» nunca entra
    function overview(personId, { today, tz = 0, layers = ['events', 'notes'] }) {
        const use = layers.filter((l) => LAYER_ORDER.includes(l));
        const to = kit.addDays(today, NEXT_DAYS - 1);
        const out = { today, from: today, to, layers: use, empty: true, counts: { today: 0, tomorrow: 0, week: 0, late: 0 }, days: Array.from({ length: NEXT_DAYS }, (_, i) => ({ day: kit.addDays(today, i), n: 0 })), byLayer: [], next: { rows: [], more: 0 }, late: { rows: [], more: 0, windowDays: LATE_DAYS, byLayer: [] } };
        if (!use.length) return out;
        // lo que viene (hoy y 6 días más)
        const week = feed(personId, { from: today, to, today, tz, layers: use }).items.filter(pending);
        const tomorrow = kit.addDays(today, 1);
        out.days.forEach((d) => { d.n = week.filter((it) => onDay(it, d.day)).length; });
        out.counts.today = week.filter((it) => onDay(it, today)).length;
        out.counts.tomorrow = week.filter((it) => onDay(it, tomorrow)).length;
        out.counts.week = week.length;
        const by = {}; week.forEach((it) => { by[it.layer] = (by[it.layer] || 0) + 1; });
        out.byLayer = LAYER_ORDER.filter((l) => by[l]).map((l) => ({ layer: l, n: by[l] }));
        const upcoming = week.map((it) => ({ ...it, showDay: it.day < today ? today : it.day })).sort((a, b) => a.showDay.localeCompare(b.showDay) || (a.time || '99:99').localeCompare(b.time || '99:99') || LAYER_ORDER.indexOf(a.layer) - LAYER_ORDER.indexOf(b.layer) || String(a.title).localeCompare(String(b.title)));
        out.next = { rows: upcoming.slice(0, NEXT_ROWS), more: Math.max(0, upcoming.length - NEXT_ROWS) };
        // lo por atender (ya venció y sigue sin hacerse), de los últimos 90 días
        const yesterday = kit.addDays(today, -1); const from = kit.addDays(today, -LATE_DAYS);
        const lateLayers = use.filter((l) => LATE_LAYERS.includes(l));
        let late = lateLayers.length ? feed(personId, { from, to: yesterday, today, tz, layers: lateLayers }).items.filter((it) => !it.done && lastDay(it) < today) : [];
        if (use.includes('notes')) late = late.concat(lateNotes(personId, today, from));
        late.sort((a, b) => lastDay(a).localeCompare(lastDay(b)) || LAYER_ORDER.indexOf(a.layer) - LAYER_ORDER.indexOf(b.layer) || String(a.title).localeCompare(String(b.title)));
        out.counts.late = late.length;
        const lb = {}; late.forEach((it) => { lb[it.layer] = (lb[it.layer] || 0) + 1; });
        out.late = { rows: late.slice(0, LATE_ROWS).map((it) => ({ ...it, daysLate: Math.max(1, cal.diffDays(today, lastDay(it))) })), more: Math.max(0, late.length - LATE_ROWS), windowDays: LATE_DAYS, byLayer: LAYER_ORDER.filter((l) => lb[l]).map((l) => ({ layer: l, n: lb[l] })) };
        out.empty = out.counts.week === 0 && out.counts.late === 0;
        return out;
    }
    return { overview };
};
module.exports.pure = { NEXT_DAYS, LATE_DAYS, NEXT_ROWS, LATE_ROWS };
