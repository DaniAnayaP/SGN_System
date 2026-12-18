'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CALENDARIO: las tablas y TODAS las reglas con datos. db.js lo carga con UNA línea y exporta `endCalendar`. Reglas puras y validación: endCalendar.js.
//   ec_cal_events   los eventos PROPIOS de la persona (título, día y, si quiere, día final, hora, lugar, texto y color de una lista fija). `uid` lo genera el aparato: repetirlo no duplica (captura sin internet)
// Lo demás que muestra el Calendario NO se copia: se lee, al pedirlo, de lo que ya guardó cada servicio (hoy las Notas; las capas de los otros servicios se suman una por una) y siempre solo de la PERSONA que pregunta.
// Los datos son de la PERSONA: toda lectura y escritura filtra por su id; ninguna ruta de un negocio, de administración o de SaaS lee estas tablas. No hay topes de cantidad de eventos.
// El interruptor viejo no existe: Calendario es un servicio de UMBRAL desde su nacimiento (prueba, contrato; ver endUmbralServicesDb.js).
// ---------------------------------------------------------------------------
const cal = require('./endCalendar');

module.exports = function createEndCalendarDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_cal_events (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            uid        TEXT NOT NULL,
            title      TEXT NOT NULL,
            day        TEXT NOT NULL,
            end_day    TEXT NOT NULL DEFAULT '',
            start_time TEXT NOT NULL DEFAULT '',
            end_time   TEXT NOT NULL DEFAULT '',
            place      TEXT NOT NULL DEFAULT '',
            body       TEXT NOT NULL DEFAULT '',
            color      TEXT NOT NULL DEFAULT 'violet',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            UNIQUE (person_id, uid)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_cal_events_person_day ON ec_cal_events(person_id, day);
    `);
    const pid = (v) => Number(v) || 0;
    const nowIso = () => new Date().toISOString();
    const view = (r) => ({ id: r.id, uid: r.uid, title: r.title, day: r.day, endDay: r.end_day || '', startTime: r.start_time || '', endTime: r.end_time || '', place: r.place || '', body: r.body || '', color: r.color || 'violet', createdAt: r.created_at, updatedAt: r.updated_at });
    const rowOf = (personId, id) => db.prepare('SELECT * FROM ec_cal_events WHERE id = ? AND person_id = ?').get(pid(id), pid(personId));

    const countEvents = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_cal_events WHERE person_id = ?').get(pid(personId)).n;
    const getEvent = (personId, id) => { const r = rowOf(personId, id); return r ? view(r) : null; };
    function createEvent(personId, f) {
        const shape = cal.checkShape(f); if (shape) return { error: shape };
        const dup = db.prepare('SELECT * FROM ec_cal_events WHERE person_id = ? AND uid = ?').get(pid(personId), f.uid);
        if (dup) return { event: view(dup), duplicate: true }; // el mismo envío otra vez (cola sin internet): no se duplica
        const t = nowIso();
        const info = db.prepare('INSERT INTO ec_cal_events (person_id, uid, title, day, end_day, start_time, end_time, place, body, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(pid(personId), f.uid, f.title, f.day, f.endDay || '', f.startTime || '', f.endTime || '', f.place || '', f.body || '', f.color || 'violet', t, t);
        return { event: getEvent(personId, info.lastInsertRowid) };
    }
    function updateEvent(personId, id, f) {
        const cur = rowOf(personId, id); if (!cur) return { error: 'NOT_FOUND' };
        const next = { title: cur.title, day: cur.day, endDay: cur.end_day, startTime: cur.start_time, endTime: cur.end_time, place: cur.place, body: cur.body, color: cur.color, ...f };
        const shape = cal.checkShape(next); if (shape) return { error: shape };
        db.prepare('UPDATE ec_cal_events SET title = ?, day = ?, end_day = ?, start_time = ?, end_time = ?, place = ?, body = ?, color = ?, updated_at = ? WHERE id = ? AND person_id = ?')
            .run(next.title, next.day, next.endDay || '', next.startTime || '', next.endTime || '', next.place || '', next.body || '', next.color || 'violet', nowIso(), cur.id, pid(personId));
        return { event: getEvent(personId, cur.id) };
    }
    function deleteEvent(personId, id) {
        const cur = rowOf(personId, id); if (!cur) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_cal_events WHERE id = ? AND person_id = ?').run(cur.id, pid(personId));
        return { ok: true };
    }
    // Los eventos propios que tocan el rango (un evento de varios días entra si alguno de sus días cae dentro)
    function eventsIn(personId, from, to) {
        return db.prepare("SELECT * FROM ec_cal_events WHERE person_id = ? AND day <= ? AND (CASE WHEN end_day <> '' THEN end_day ELSE day END) >= ? ORDER BY day, start_time, id").all(pid(personId), to, from).map(view);
    }

    // ---- capa «Notas»: lo que las Notas de la persona ya guardaron con fecha (nada se copia) ----
    // Una nota con fechas ocupa de su inicio a su fin; un evento de Notas, su día; cada paso de un plan con fecha, ese día. Lo ya hecho en el rango también sale (para «Lo que pasó»).
    function notesIn(personId, from, to) {
        const out = [];
        const startExpr = "(CASE WHEN n.start_on <> '' THEN n.start_on ELSE n.end_on END)"; const endExpr = "(CASE WHEN n.end_on <> '' THEN n.end_on ELSE n.start_on END)";
        db.prepare(`SELECT n.id, n.title, n.kind, n.status, n.start_on, n.end_on, n.start_time, n.place, n.done_at FROM ec_notes n WHERE n.person_id = ? AND (n.start_on <> '' OR n.end_on <> '') AND ${startExpr} <= ? AND ${endExpr} >= ? ORDER BY ${startExpr}, n.id`)
            .all(pid(personId), to, from).forEach((n) => {
                const day = n.start_on || n.end_on; const endDay = n.end_on || n.start_on;
                out.push({ layer: 'notes', kind: n.kind || 'note', id: n.id, title: n.title || '', day, endDay: endDay !== day ? endDay : '', time: n.start_time || '', endTime: '', place: n.place || '', status: n.status || 'todo', done: n.status === 'done' });
            });
        db.prepare("SELECT i.id, i.text, i.done, i.due_on, n.id AS note_id, n.title AS note_title, n.status FROM ec_note_items i JOIN ec_notes n ON n.id = i.note_id WHERE i.person_id = ? AND i.due_on <> '' AND i.due_on >= ? AND i.due_on <= ? ORDER BY i.due_on, i.id")
            .all(pid(personId), from, to).forEach((i) => out.push({ layer: 'notes', kind: 'step', id: i.note_id, itemId: i.id, title: i.text, parent: i.note_title || '', day: i.due_on, endDay: '', time: '', endTime: '', place: '', status: i.status || 'todo', done: !!i.done }));
        return out;
    }
    // «Lo que pasó»: lo que la persona terminó en esos días en Notas (notas hechas y pasos marcados), en SU día local (tz = minutos de diferencia con UTC, como getTimezoneOffset)
    function notesDone(personId, from, to, tz) {
        const out = []; const lo = cal.dayAdd(from, -1); const hi = cal.dayAdd(to, 2);
        const local = (iso) => { const ms = Date.parse(iso); return Number.isFinite(ms) ? new Date(ms - tz * 60000).toISOString().slice(0, 10) : ''; };
        db.prepare("SELECT id, title, kind, done_at FROM ec_notes WHERE person_id = ? AND status = 'done' AND done_at IS NOT NULL AND done_at >= ? AND done_at < ? ORDER BY done_at, id").all(pid(personId), lo, hi).forEach((n) => {
            const day = local(n.done_at); if (day >= from && day <= to) out.push({ layer: 'notes', kind: 'done', id: n.id, title: n.title || '', parent: '', day, endDay: '', time: '', endTime: '', place: '', status: 'done', done: true, doneKind: n.kind || 'note' });
        });
        db.prepare("SELECT i.id, i.text, i.done_at, n.id AS note_id, n.title AS note_title FROM ec_note_items i JOIN ec_notes n ON n.id = i.note_id WHERE i.person_id = ? AND i.done = 1 AND i.done_at IS NOT NULL AND i.done_at >= ? AND i.done_at < ? ORDER BY i.done_at, i.id").all(pid(personId), lo, hi).forEach((i) => {
            const day = local(i.done_at); if (day >= from && day <= to) out.push({ layer: 'notes', kind: 'stepdone', id: i.note_id, itemId: i.id, title: i.text, parent: i.note_title || '', day, endDay: '', time: '', endTime: '', place: '', status: 'done', done: true });
        });
        return out;
    }

    // Todo lo que se ve en el rango, ya ordenado. `layers` = las capas que la persona puede ver y tiene encendidas (la ruta decide cuáles)
    function feed(personId, { from, to, today, tz = 0, layers = ['events', 'notes'] }) {
        let items = [];
        if (layers.includes('events')) eventsIn(personId, from, to).forEach((e) => items.push({ layer: 'events', kind: 'event', id: e.id, uid: e.uid, title: e.title, day: e.day, endDay: e.endDay && e.endDay !== e.day ? e.endDay : '', time: e.startTime, endTime: e.endTime, place: e.place, body: e.body, color: e.color, status: '', done: false }));
        if (layers.includes('notes')) {
            notesIn(personId, from, to).forEach((x) => items.push(x));
            if (from <= today) notesDone(personId, from, to < today ? to : today, tz).forEach((x) => items.push(x)); // lo que pasó solo hasta hoy
        }
        items.sort((a, b) => a.day.localeCompare(b.day) || (a.time || '99:99').localeCompare(b.time || '99:99') || a.layer.localeCompare(b.layer) || String(a.title).localeCompare(String(b.title)));
        const truncated = items.length > cal.ITEMS_CAP; if (truncated) items = items.slice(0, cal.ITEMS_CAP);
        return { from, to, today, items, truncated };
    }

    const dataCounts = (personId) => { const events = countEvents(personId); return { events, total: events }; };
    const exportAll = (personId) => db.prepare('SELECT * FROM ec_cal_events WHERE person_id = ? ORDER BY day, start_time, id').all(pid(personId)).map(view);
    function eraseAll(personId) { const n = countEvents(personId); db.prepare('DELETE FROM ec_cal_events WHERE person_id = ?').run(pid(personId)); return { events: n }; }

    return { countEvents, getEvent, createEvent, updateEvent, deleteEvent, eventsIn, feed, dataCounts, exportAll, eraseAll };
};
