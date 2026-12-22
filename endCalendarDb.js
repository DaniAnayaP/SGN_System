'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CALENDARIO: las tablas y TODAS las reglas con datos. db.js lo carga con UNA línea y exporta `endCalendar`. Reglas puras y validación: endCalendar.js.
//   ec_cal_events   los eventos PROPIOS de la persona (título, día y, si quiere, día final, hora, lugar, texto y color de una lista fija). `uid` lo genera el aparato: repetirlo no duplica (captura sin internet)
// Lo demás que muestra el Calendario NO se copia: se lee, al pedirlo, de lo que ya guardó cada servicio (hoy las Notas; las capas de los otros servicios se suman una por una) y siempre solo de la PERSONA que pregunta.
// Los datos son de la PERSONA: toda lectura y escritura filtra por su id; ninguna ruta de un negocio, de administración o de SaaS lee estas tablas. No hay topes de cantidad de eventos.
// El interruptor viejo no existe: Calendario es un servicio de UMBRAL desde su nacimiento (prueba, contrato; ver endUmbralServicesDb.js).
// ---------------------------------------------------------------------------
const cal = require('./endCalendar');
const loan = require('./endLoan');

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
    // Pieza 4 (avisos «Avisarme antes»): columnas nuevas por ALTER seguro (la tabla ya está clasificada en el Reinicio). remind_min = minutos antes (NULL = sin aviso); tz_min = la zona del aparato al guardar
    { const have = db.prepare('PRAGMA table_info(ec_cal_events)').all().map((c) => c.name);
        if (!have.includes('remind_min')) db.exec('ALTER TABLE ec_cal_events ADD COLUMN remind_min INTEGER');
        if (!have.includes('tz_min')) db.exec('ALTER TABLE ec_cal_events ADD COLUMN tz_min INTEGER NOT NULL DEFAULT 0');
        // «¿Qué tan importante es?» al crear: 'urgent' | 'important' | 'low' | NULL (= «Automática»: Umbral decide). Columna aditiva y sin valor por defecto: los eventos de antes quedan en NULL y se comportan igual que siempre.
        if (!have.includes('importance')) db.exec('ALTER TABLE ec_cal_events ADD COLUMN importance TEXT'); }
    const pid = (v) => Number(v) || 0;
    const nowIso = () => new Date().toISOString();
    const view = (r) => ({ id: r.id, uid: r.uid, title: r.title, day: r.day, endDay: r.end_day || '', startTime: r.start_time || '', endTime: r.end_time || '', place: r.place || '', body: r.body || '', color: r.color || 'violet', remind: r.remind_min === null || r.remind_min === undefined ? null : r.remind_min, importance: cal.IMPORTANCE.includes(r.importance) ? r.importance : null, tz: r.tz_min || 0, createdAt: r.created_at, updatedAt: r.updated_at });
    const rowOf = (personId, id) => db.prepare('SELECT * FROM ec_cal_events WHERE id = ? AND person_id = ?').get(pid(id), pid(personId));

    const countEvents = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_cal_events WHERE person_id = ?').get(pid(personId)).n;
    const getEvent = (personId, id) => { const r = rowOf(personId, id); return r ? view(r) : null; };
    function createEvent(personId, f) {
        const shape = cal.checkShape(f); if (shape) return { error: shape };
        const dup = db.prepare('SELECT * FROM ec_cal_events WHERE person_id = ? AND uid = ?').get(pid(personId), f.uid);
        if (dup) return { event: view(dup), duplicate: true }; // el mismo envío otra vez (cola sin internet): no se duplica
        const t = nowIso();
        const info = db.prepare('INSERT INTO ec_cal_events (person_id, uid, title, day, end_day, start_time, end_time, place, body, color, remind_min, importance, tz_min, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(pid(personId), f.uid, f.title, f.day, f.endDay || '', f.startTime || '', f.endTime || '', f.place || '', f.body || '', f.color || 'violet', f.remind === undefined ? null : f.remind, cal.IMPORTANCE.includes(f.importance) ? f.importance : null, f.tz || 0, t, t);
        return { event: getEvent(personId, info.lastInsertRowid) };
    }
    function updateEvent(personId, id, f) {
        const cur = rowOf(personId, id); if (!cur) return { error: 'NOT_FOUND' };
        const next = { title: cur.title, day: cur.day, endDay: cur.end_day, startTime: cur.start_time, endTime: cur.end_time, place: cur.place, body: cur.body, color: cur.color, remind: cur.remind_min === undefined ? null : cur.remind_min, importance: cur.importance || null, tz: cur.tz_min || 0, ...f };
        const shape = cal.checkShape(next); if (shape) return { error: shape };
        db.prepare('UPDATE ec_cal_events SET title = ?, day = ?, end_day = ?, start_time = ?, end_time = ?, place = ?, body = ?, color = ?, remind_min = ?, importance = ?, tz_min = ?, updated_at = ? WHERE id = ? AND person_id = ?')
            .run(next.title, next.day, next.endDay || '', next.startTime || '', next.endTime || '', next.place || '', next.body || '', next.color || 'violet', next.remind === undefined ? null : next.remind, cal.IMPORTANCE.includes(next.importance) ? next.importance : null, next.tz || 0, nowIso(), cur.id, pid(personId));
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

    // ---- avisos «Avisarme antes»: se CALCULAN al pedirlos (no se guarda nada aparte): los eventos cuyo aviso ya llegó en los últimos 3 días. Un evento guardado DESPUÉS de la hora de su aviso no avisa (no tiene sentido avisar lo que ya pasó). ----
    function remindersFor(personId, nowMs) {
        const lo = new Date(nowMs - 6 * 86400000).toISOString().slice(0, 10); const hi = new Date(nowMs + 3 * 86400000).toISOString().slice(0, 10);
        const out = [];
        db.prepare('SELECT * FROM ec_cal_events WHERE person_id = ? AND remind_min IS NOT NULL AND day >= ? AND day <= ? ORDER BY day, start_time, id').all(pid(personId), lo, hi).map(view).forEach((e) => {
            const fire = cal.fireAt(e);
            if (fire === null || fire > nowMs || fire < nowMs - 3 * 86400000) return;
            if (Date.parse(e.updatedAt) > fire) return;
            out.push({ key: `cal:${e.id}:${fire}`, source: 'calendar', kind: 'reminder', at: new Date(fire).toISOString().replace(/\.\d{3}Z$/, 'Z'), eventId: e.id, title: e.title, day: e.day, time: e.startTime, remind: e.remind });
        });
        return out;
    }

    // ---- capa «Notas»: lo que las Notas de la persona ya guardaron con fecha (nada se copia) ----
    // Una nota con fechas ocupa de su inicio a su fin; un evento de Notas, su día; cada paso de un plan con fecha, ese día. Lo ya hecho en el rango también sale (para «Lo que pasó»).
    function notesIn(personId, from, to) {
        const out = [];
        const startExpr = "(CASE WHEN n.start_on <> '' THEN n.start_on ELSE n.end_on END)"; const endExpr = "(CASE WHEN n.end_on <> '' THEN n.end_on ELSE n.start_on END)";
        db.prepare(`SELECT n.id, n.title, n.kind, n.status, n.importance, n.start_on, n.end_on, n.start_time, n.place, n.done_at FROM ec_notes n WHERE n.person_id = ? AND (n.start_on <> '' OR n.end_on <> '') AND ${startExpr} <= ? AND ${endExpr} >= ? ORDER BY ${startExpr}, n.id`)
            .all(pid(personId), to, from).forEach((n) => {
                const day = n.start_on || n.end_on; const endDay = n.end_on || n.start_on;
                out.push({ layer: 'notes', kind: n.kind || 'note', id: n.id, title: n.title || '', day, endDay: endDay !== day ? endDay : '', time: n.start_time || '', endTime: '', place: n.place || '', importance: cal.IMPORTANCE.includes(n.importance) ? n.importance : null, status: n.status || 'todo', done: n.status === 'done' });
            });
        db.prepare("SELECT i.id, i.text, i.done, i.due_on, n.id AS note_id, n.title AS note_title, n.status, n.importance FROM ec_note_items i JOIN ec_notes n ON n.id = i.note_id WHERE i.person_id = ? AND i.due_on <> '' AND i.due_on >= ? AND i.due_on <= ? ORDER BY i.due_on, i.id")
            .all(pid(personId), from, to).forEach((i) => out.push({ layer: 'notes', kind: 'step', id: i.note_id, itemId: i.id, title: i.text, parent: i.note_title || '', day: i.due_on, endDay: '', time: '', endTime: '', place: '', importance: cal.IMPORTANCE.includes(i.importance) ? i.importance : null, status: i.status || 'todo', done: !!i.done }));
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

    // ---- capas de otros servicios: se LEEN al pedirlas, no se copian; todas filtran por la persona y NUNCA llevan montos ----
    // Finanzas: deudas y préstamos (te deben / debes) con fecha límite que siguen abiertos. Título = el nombre que la persona les puso.
    function financeIn(personId, from, to) {
        return db.prepare(`SELECT i.id, i.kind, i.name, i.due_on FROM ec_fin_items i WHERE i.person_id = ? AND i.kind IN ('debt', 'loan_in', 'loan_out') AND i.due_on IS NOT NULL AND i.due_on >= ? AND i.due_on <= ?
            AND i.amount_cents > COALESCE((SELECT SUM(m.amount_cents) FROM ec_fin_item_events e JOIN ec_fin_movements m ON m.id = e.movement_id WHERE e.item_id = i.id AND e.role = CASE i.kind WHEN 'loan_out' THEN 'collect' ELSE 'pay' END), 0)
            ORDER BY i.due_on, i.id`).all(pid(personId), from, to)
            .map((r) => ({ layer: 'finance', kind: r.kind, id: r.id, title: r.name || '', day: r.due_on, endDay: '', time: '', endTime: '', place: '', status: 'todo', done: false }));
    }
    // Facturas: los plazos para pedir la factura de compras que siguen por pedir o pedidas. UNA fila por día con cuántas son (el comercio va cifrado y aquí no se abre); los «sin límite» no salen.
    function invoicesIn(personId, from, to) {
        return db.prepare("SELECT deadline_on AS day, COUNT(*) AS n FROM ec_inv_expenses WHERE person_id = ? AND status IN ('to_request', 'requested') AND deadline_on >= ? AND deadline_on <= ? AND deadline_on <> ? GROUP BY deadline_on ORDER BY deadline_on")
            .all(pid(personId), from, to, cal.NO_LIMIT)
            .map((r) => ({ layer: 'invoices', kind: 'invoice', id: 0, title: '', count: r.n, day: r.day, endDay: '', time: '', endTime: '', place: '', status: 'todo', done: false }));
    }
    // Préstamo con aliado: las cuotas que todavía no cubre lo pagado (el calendario de cuotas es una guía: la app no confirma pagos). Título = el nombre del aliado.
    function loansIn(personId, from, to) {
        const out = [];
        db.prepare("SELECT id, ally_name, total_pesos, terms, deposit_on, paid_pesos FROM ec_loan_requests WHERE person_id = ? AND status IN ('deposited', 'current', 'late') AND deposit_on IS NOT NULL AND deposit_on <> '' ORDER BY id").all(pid(personId)).forEach((r) => {
            let covered = r.paid_pesos || 0;
            loan.schedule(r.total_pesos, r.terms, String(r.deposit_on).slice(0, 10)).forEach((s) => {
                const paid = covered >= s.pesos; if (paid) covered -= s.pesos;
                if (!paid && s.dueOn && s.dueOn >= from && s.dueOn <= to) out.push({ layer: 'loans', kind: 'loan_due', id: r.id, title: r.ally_name || '', n: s.n, of: r.terms, day: s.dueOn, endDay: '', time: '', endTime: '', place: '', status: 'todo', done: false });
            });
        });
        return out;
    }
    // Adelantos de quincena: el día de pago en que se descuenta (pedido o aprobado) y, ya descontado, queda como hecho
    function advancesIn(personId, from, to) {
        return db.prepare("SELECT id, pay_date, status FROM ec_adv_requests WHERE person_id = ? AND status IN ('requested', 'approved', 'deducted') AND pay_date >= ? AND pay_date <= ? ORDER BY pay_date, id").all(pid(personId), from, to)
            .map((r) => ({ layer: 'advances', kind: 'advance', id: r.id, title: '', day: r.pay_date, endDay: '', time: '', endTime: '', place: '', status: r.status === 'deducted' ? 'done' : 'todo', done: r.status === 'deducted' }));
    }

    // Todo lo que se ve en el rango, ya ordenado. `layers` = las capas que la persona puede ver y tiene encendidas (la ruta decide cuáles). `extra` = filas ya armadas por la ruta («Lo que pasó» de Actividad)
    function feed(personId, { from, to, today, tz = 0, layers = ['events', 'notes'], extra = [] }) {
        let items = [];
        // una capa de OTRO servicio que falle no tumba el Calendario: se omite y se anota en el registro del servidor
        const other = (name, read) => { try { read().forEach((x) => items.push(x)); } catch (e) { console.error(`[calendario] la capa «${name}» falló: ${e && e.message ? e.message : e}`); } };
        if (layers.includes('finance')) other('finance', () => financeIn(personId, from, to));
        if (layers.includes('invoices')) other('invoices', () => invoicesIn(personId, from, to));
        if (layers.includes('loans')) other('loans', () => loansIn(personId, from, to));
        if (layers.includes('advances')) other('advances', () => advancesIn(personId, from, to));
        if (layers.includes('events')) eventsIn(personId, from, to).forEach((e) => items.push({ layer: 'events', kind: 'event', id: e.id, uid: e.uid, title: e.title, day: e.day, endDay: e.endDay && e.endDay !== e.day ? e.endDay : '', remind: e.remind, importance: e.importance, time: e.startTime, endTime: e.endTime, place: e.place, body: e.body, color: e.color, status: '', done: false }));
        if (layers.includes('notes')) {
            notesIn(personId, from, to).forEach((x) => items.push(x));
            if (from <= today) notesDone(personId, from, to < today ? to : today, tz).forEach((x) => items.push(x)); // lo que pasó solo hasta hoy
        }
        // Actividad entra al final y solo en lo que sobre del tope: nunca desplaza a tus eventos ni a lo de Notas
        if (layers.includes('activity')) extra.slice(0, Math.max(0, cal.ITEMS_CAP - items.length)).forEach((x) => items.push(x));
        items.sort((a, b) => a.day.localeCompare(b.day) || (a.time || '99:99').localeCompare(b.time || '99:99') || a.layer.localeCompare(b.layer) || String(a.title).localeCompare(String(b.title)));
        const truncated = items.length > cal.ITEMS_CAP; if (truncated) items = items.slice(0, cal.ITEMS_CAP);
        return { from, to, today, items, truncated };
    }

    // DETALLE AL TOCAR (2026-12-22, solo lectura): una nota o plan de la persona con SUS pasos (texto corto de cada paso, nunca el cuerpo de la nota). null = no existe o no es suya (la ruta contesta 404 igual que si no existiera).
    function noteDetail(personId, id) {
        const n = db.prepare('SELECT id, title, kind, status, start_on, end_on, start_time, place, done_at FROM ec_notes WHERE id = ? AND person_id = ?').get(pid(id), pid(personId));
        if (!n) return null;
        const sum = db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(done), 0) AS d FROM ec_note_items WHERE note_id = ? AND person_id = ?').get(n.id, pid(personId));
        const steps = db.prepare('SELECT id, text, done, due_on FROM ec_note_items WHERE note_id = ? AND person_id = ? ORDER BY pos, id LIMIT 60').all(n.id, pid(personId))
            .map((i) => ({ id: i.id, text: String(i.text || '').slice(0, 160), done: !!i.done, dueOn: i.due_on || '' }));
        return { id: n.id, kind: n.kind || 'note', title: n.title || '', status: n.status || 'todo', startOn: n.start_on || '', endOn: n.end_on || '', startTime: n.start_time || '', place: n.place || '', doneAt: n.done_at || '', steps, total: sum.n, doneN: sum.d };
    }

    // VISTA AÑO (2026-12-22, solo lectura, sin tablas): cuántas cosas hay cada día del año, por capa (y, en Actividad, por tipo y servicio), SIN el tope de 600 filas de `feed` y sin mandar los títulos (el año es un panorama; el detalle se ve en Mes, Semana y Día).
    // `activity` = las tarjetas de Actividad ya armadas por la ruta (misma forma que `extra` de `feed`); `layers` = las capas que la persona puede ver. Un evento o nota de varios días cuenta en cada día que ocupa.
    function yearCounts(personId, { year, today, tz = 0, layers = ['events', 'notes'], activity = [] }) {
        const from = `${year}-01-01`; const to = `${year}-12-31`;
        const days = {};
        const slot = (day) => days[day] || (days[day] = {});
        const spread = (it) => {
            const a = it.day < from ? from : it.day; const last = it.endDay || it.day; const b = last > to ? to : last;
            for (let d = a; d <= b; d = cal.dayAdd(d, 1)) { const o = slot(d); o[it.layer] = (o[it.layer] || 0) + 1; }
        };
        const other = (name, read) => { try { read().forEach(spread); } catch (e) { console.error(`[calendario] el año, capa «${name}» falló: ${e && e.message ? e.message : e}`); } };
        if (layers.includes('finance')) other('finance', () => financeIn(personId, from, to));
        if (layers.includes('invoices')) other('invoices', () => invoicesIn(personId, from, to));
        if (layers.includes('loans')) other('loans', () => loansIn(personId, from, to));
        if (layers.includes('advances')) other('advances', () => advancesIn(personId, from, to));
        if (layers.includes('events')) eventsIn(personId, from, to).forEach((e) => spread({ layer: 'events', day: e.day, endDay: e.endDay }));
        if (layers.includes('notes')) {
            other('notes', () => notesIn(personId, from, to));
            if (from <= today) other('notes', () => notesDone(personId, from, to < today ? to : today, tz));
        }
        if (layers.includes('activity')) {
            activity.forEach((x) => { const o = slot(x.day); const k = `${x.type || ''}${x.type === 'sv' && x.svc ? `:${x.svc}` : ''}`; o.act = o.act || {}; o.act[k] = (o.act[k] || 0) + 1; });
        }
        return { year, days };
    }

    const dataCounts = (personId) => { const events = countEvents(personId); return { events, total: events }; };
    const exportAll = (personId) => db.prepare('SELECT * FROM ec_cal_events WHERE person_id = ? ORDER BY day, start_time, id').all(pid(personId)).map(view);
    function eraseAll(personId) { const n = countEvents(personId); db.prepare('DELETE FROM ec_cal_events WHERE person_id = ?').run(pid(personId)); return { events: n }; }

    // GRÁFICOS DE INICIO (2026-12-22, solo lectura, sin tablas): el resumen que dibuja la pantalla del Calendario vive en endCalendarChartsDb.js y reutiliza esta misma `feed`
    const chartsX = require('./endCalendarChartsDb')(db, { pid, feed });

    return { remindersFor, countEvents, getEvent, createEvent, updateEvent, deleteEvent, eventsIn, feed, noteDetail, yearCounts, overview: chartsX.overview, dataCounts, exportAll, eraseAll };
};
