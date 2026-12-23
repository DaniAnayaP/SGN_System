'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS, PIEZA 1: las tablas y TODAS las reglas con datos. db.js lo carga con UNA línea y exporta `endNotes`. Reglas puras y validación: endNotes.js.
//   ec_note_cats    las categorías de la persona (nombre, color e ícono de listas fijas). Borrar una categoría NO borra sus notas: pasan a «Sin categoría»
//   ec_notes        las notas: título, texto, si está fijada y su categoría. `uid` lo genera el aparato: repetirlo no duplica (captura sin internet)
//   ec_note_items   las casillas (pendientes) de una nota, en orden; guardan QUIÉN las marcó y cuándo (hoy siempre la dueña; la pieza de compartir las comparte) y, en un plan, la fecha del paso (`due_on`)
//   Pieza 2: `ec_notes` ganó kind/status/priority/start_on/end_on/start_time/place/done_at con ALTER TABLE ADD COLUMN seguros (una base vieja se actualiza sola; las notas viejas con casillas pasan a «lista», las demás a «nota»). Sin tablas nuevas.
//   Pieza 3 (compartir, 2026-12-19): ec_note_shares (quién más ve o edita una nota o una categoría entera), ec_note_invites (códigos de un solo uso y 24 h, SOLO su huella), ec_note_log (quién cambió qué),
//     ec_note_notices (avisos para la campana y el teléfono, SIN copiar el texto) y ec_note_mutes (quién apagó los avisos de una nota). Las reglas viven en endNotesShareDb.js; aquí solo se crean las tablas.
// Los datos son de la PERSONA: ninguna ruta de un negocio, de administración o de SaaS lee estas tablas (solo un agregado anónimo de conteos para el equipo de SGN). Toda lectura y escritura filtra por el id de la persona.
// El interruptor GLOBAL «Notas» vive en system_state (apagado por omisión). No hay topes de cantidad de notas ni de categorías.
// ---------------------------------------------------------------------------
const en = require('./endNotes');

const SWITCH_KEY = 'mi_notes_enabled';

const fold = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

module.exports = function createEndNotesDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_note_cats (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            name_key   TEXT NOT NULL,
            color      TEXT NOT NULL DEFAULT 'blue',
            icon       TEXT NOT NULL DEFAULT 'star',
            created_at TEXT NOT NULL,
            updated_at TEXT,
            UNIQUE (person_id, name_key)
        );
        CREATE TABLE IF NOT EXISTS ec_notes (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            uid        TEXT NOT NULL,
            cat_id     INTEGER REFERENCES ec_note_cats(id) ON DELETE SET NULL,
            title      TEXT NOT NULL DEFAULT '',
            body       TEXT NOT NULL DEFAULT '',
            pinned     INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            UNIQUE (person_id, uid)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_notes_person ON ec_notes(person_id, pinned, updated_at);
        CREATE INDEX IF NOT EXISTS idx_ec_notes_cat ON ec_notes(cat_id);
        CREATE TABLE IF NOT EXISTS ec_note_items (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            note_id   INTEGER NOT NULL REFERENCES ec_notes(id) ON DELETE CASCADE,
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            pos       INTEGER NOT NULL,
            text      TEXT NOT NULL,
            done      INTEGER NOT NULL DEFAULT 0,
            done_by   INTEGER,
            done_at   TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_note_items_note ON ec_note_items(note_id, pos);
        CREATE TABLE IF NOT EXISTS ec_note_shares (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            scope      TEXT NOT NULL CHECK (scope IN ('note', 'cat')),
            note_id    INTEGER REFERENCES ec_notes(id) ON DELETE CASCADE,
            cat_id     INTEGER REFERENCES ec_note_cats(id) ON DELETE CASCADE,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            role       TEXT NOT NULL CHECK (role IN ('edit', 'view')),
            created_at TEXT NOT NULL,
            CHECK ((scope = 'note' AND note_id IS NOT NULL AND cat_id IS NULL) OR (scope = 'cat' AND cat_id IS NOT NULL AND note_id IS NULL))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS uq_ec_note_shares_note ON ec_note_shares(note_id, person_id) WHERE scope = 'note';
        CREATE UNIQUE INDEX IF NOT EXISTS uq_ec_note_shares_cat ON ec_note_shares(cat_id, person_id) WHERE scope = 'cat';
        CREATE INDEX IF NOT EXISTS idx_ec_note_shares_person ON ec_note_shares(person_id);
        CREATE TABLE IF NOT EXISTS ec_note_invites (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            scope      TEXT NOT NULL CHECK (scope IN ('note', 'cat')),
            note_id    INTEGER REFERENCES ec_notes(id) ON DELETE CASCADE,
            cat_id     INTEGER REFERENCES ec_note_cats(id) ON DELETE CASCADE,
            code_hash  TEXT NOT NULL UNIQUE,
            phone      TEXT NOT NULL,
            role       TEXT NOT NULL CHECK (role IN ('edit', 'view')),
            status     TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'used', 'cancelled')),
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            used_by    INTEGER,
            used_at    TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_note_invites_owner ON ec_note_invites(owner_id, status);
        CREATE TABLE IF NOT EXISTS ec_note_log (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            note_id    INTEGER NOT NULL REFERENCES ec_notes(id) ON DELETE CASCADE,
            at         TEXT NOT NULL,
            actor_id   INTEGER,
            kind       TEXT NOT NULL,
            subject_id INTEGER,
            detail     TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_note_log_note ON ec_note_log(note_id, id);
        CREATE TABLE IF NOT EXISTS ec_note_notices (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            note_id    INTEGER,
            cat_id     INTEGER,
            kind       TEXT NOT NULL,
            actor_id   INTEGER,
            cnt        INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            seen_at    TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_note_notices_person ON ec_note_notices(person_id, seen_at);
        CREATE TABLE IF NOT EXISTS ec_note_mutes (
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            note_id   INTEGER NOT NULL REFERENCES ec_notes(id) ON DELETE CASCADE,
            PRIMARY KEY (person_id, note_id)
        );
    `);
    // Notas con fechas y avance (Daniel, 2026-12-18): columnas nuevas en las MISMAS tablas (no hay tabla nueva, así que el Reinicio del Sistema ya las cubre). Las notas que ya existían quedan como «Nota» (o «Lista» si tienen casillas), «Por hacer», sin fechas.
    const colsOf = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    const addCols = (table, defs) => { const have = colsOf(table); let added = false; for (const [name, ddl] of defs) if (!have.includes(name)) { db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl}`); added = true; } return added; };
    const kindAdded = !colsOf('ec_notes').includes('kind');
    addCols('ec_notes', [['kind', "TEXT NOT NULL DEFAULT 'note'"], ['status', "TEXT NOT NULL DEFAULT 'todo'"], ['priority', 'INTEGER NOT NULL DEFAULT 0'], ['start_on', "TEXT NOT NULL DEFAULT ''"], ['end_on', "TEXT NOT NULL DEFAULT ''"], ['start_time', "TEXT NOT NULL DEFAULT ''"], ['place', "TEXT NOT NULL DEFAULT ''"], ['done_at', 'TEXT']]);
    addCols('ec_notes', [['importance', 'TEXT']]); // «¿Qué tan importante es?» (Inicio de Umbral): 'urgent' | 'important' | 'low' | NULL = «Automática». Aditivo: las notas de antes quedan en NULL y todo se ve igual que siempre
    addCols('ec_note_items', [['due_on', "TEXT NOT NULL DEFAULT ''"]]);
    addCols('ec_notes', [['updated_by', 'INTEGER'], ['rev', 'INTEGER NOT NULL DEFAULT 0']]); // quién la cambió por última vez y cuántas veces se ha guardado (compartir, 2026-12-19: así se nota si otra persona guardó antes); updated_by vacío = la dueña
    if (kindAdded) db.exec("UPDATE ec_notes SET kind = 'list' WHERE kind = 'note' AND id IN (SELECT note_id FROM ec_note_items)");

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const pid = (personId) => Number(personId) || 0;

    // ---- el interruptor global (sin fila = apagado de fábrica) ----
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }

    // ---- categorías ----
    const catOf = (r, noteCount) => ({ id: r.id, name: r.name, color: r.color, icon: r.icon, noteCount: noteCount === undefined ? undefined : noteCount, createdAt: r.created_at });
    function listCats(personId) {
        const rows = db.prepare('SELECT * FROM ec_note_cats WHERE person_id = ? ORDER BY id').all(pid(personId));
        const counts = new Map(db.prepare('SELECT cat_id, COUNT(*) AS n FROM ec_notes WHERE person_id = ? AND cat_id IS NOT NULL GROUP BY cat_id').all(pid(personId)).map((r) => [r.cat_id, r.n]));
        return rows.map((r) => catOf(r, counts.get(r.id) || 0));
    }
    const getCatRow = (personId, id) => db.prepare('SELECT * FROM ec_note_cats WHERE id = ? AND person_id = ?').get(Number(id) || 0, pid(personId));
    const countCats = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_note_cats WHERE person_id = ?').get(pid(personId)).n;
    function createCat(personId, fields) {
        const key = fold(fields.name);
        if (db.prepare('SELECT 1 FROM ec_note_cats WHERE person_id = ? AND name_key = ?').get(pid(personId), key)) return { error: 'CAT_EXISTS' };
        const now = nowIso();
        const info = db.prepare('INSERT INTO ec_note_cats (person_id, name, name_key, color, icon, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(pid(personId), fields.name, key, fields.color, fields.icon, now);
        return { category: catOf(getCatRow(personId, info.lastInsertRowid), 0) };
    }
    function updateCat(personId, id, fields) {
        const cur = getCatRow(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const name = fields.name !== undefined ? fields.name : cur.name;
        const key = fold(name);
        if (key !== cur.name_key && db.prepare('SELECT 1 FROM ec_note_cats WHERE person_id = ? AND name_key = ? AND id <> ?').get(pid(personId), key, cur.id)) return { error: 'CAT_EXISTS' };
        db.prepare('UPDATE ec_note_cats SET name = ?, name_key = ?, color = ?, icon = ?, updated_at = ? WHERE id = ? AND person_id = ?')
            .run(name, key, fields.color !== undefined ? fields.color : cur.color, fields.icon !== undefined ? fields.icon : cur.icon, nowIso(), cur.id, pid(personId));
        const n = db.prepare('SELECT COUNT(*) AS n FROM ec_notes WHERE person_id = ? AND cat_id = ?').get(pid(personId), cur.id).n;
        return { category: catOf(getCatRow(personId, cur.id), n) };
    }
    // Borrar una categoría NO borra sus notas: pasan a «Sin categoría» (ON DELETE SET NULL); se dice cuántas
    function deleteCat(personId, id) {
        const cur = getCatRow(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const moved = db.prepare('SELECT COUNT(*) AS n FROM ec_notes WHERE person_id = ? AND cat_id = ?').get(pid(personId), cur.id).n;
        db.prepare('DELETE FROM ec_note_cats WHERE id = ? AND person_id = ?').run(cur.id, pid(personId));
        return { ok: true, moved };
    }

    // ---- notas ----
    const countNotes = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_notes WHERE person_id = ?').get(pid(personId)).n;
    const itemsOf = (noteId) => db.prepare('SELECT id, text, done, done_by, done_at, due_on FROM ec_note_items WHERE note_id = ? ORDER BY pos, id').all(noteId)
        .map((r) => ({ id: r.id, text: r.text, done: !!r.done, doneBy: r.done_by || 0, doneAt: r.done_at || '', dueOn: r.due_on || '' }));
    // El historial de una nota sale de lo que ya se guarda (cuándo se creó, cuándo se marcó cada paso y cuándo se terminó): sin tabla nueva
    const historyOf = (r, items) => {
        const h = [{ at: r.created_at, type: 'created', text: '' }];
        items.forEach((i) => { if (i.done && i.doneAt) h.push({ at: i.doneAt, type: 'step', text: i.text, itemId: i.id, other: !!(i.doneBy && i.doneBy !== r.person_id) }); }); // other = lo marcó otra persona (nota compartida)
        if (r.status === 'done' && r.done_at) h.push({ at: r.done_at, type: 'done', text: '' });
        return h.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, 30);
    };
    const shapeOf = (r) => ({ kind: r.kind, status: r.status, priority: r.priority, importance: en.IMPORTANCE.includes(r.importance) ? r.importance : null, startOn: r.start_on, endOn: r.end_on, startTime: r.start_time, place: r.place });
    const fullBody = (r) => {
        const items = itemsOf(r.id);
        return { id: r.id, uid: r.uid, catId: r.cat_id || 0, title: r.title, body: r.body, pinned: !!r.pinned, items, ...shapeOf(r), doneAt: r.done_at || '', progress: en.progressOf(items.length, items.filter((i) => i.done).length, r.status), history: historyOf(r, items), createdAt: r.created_at, updatedAt: r.updated_at, rev: r.rev || 0 };
    };
    function getNote(personId, id) {
        const r = db.prepare('SELECT * FROM ec_notes WHERE id = ? AND person_id = ?').get(Number(id) || 0, pid(personId));
        return r ? fullBody(r) : null;
    }
    const getByUid = (personId, uid) => db.prepare('SELECT * FROM ec_notes WHERE person_id = ? AND uid = ?').get(pid(personId), uid);
    const catExists = (personId, catId) => !catId || !!getCatRow(personId, catId);

    // Las reglas de fechas en SQL (las mismas de endNotes.js: dueOf, isLate, isTracked): «día límite» = fin o, si no hay, inicio; «atrasada» = no es evento, no está hecha ni en pausa y su día límite ya pasó
    const DUE = "COALESCE(NULLIF(n.end_on, ''), NULLIF(n.start_on, ''))";
    const TRACKED = "(n.kind IN ('plan', 'event') OR n.start_on <> '' OR n.end_on <> '' OR n.status <> 'todo')";
    const LATE = `(n.kind <> 'event' AND n.status NOT IN ('done', 'paused') AND ${DUE} IS NOT NULL AND ${DUE} < ?)`;
    const ACTIVE = "n.status NOT IN ('done', 'paused')";
    const inWindow = "(n.start_on <> '' OR n.end_on <> '') AND COALESCE(NULLIF(n.start_on, ''), n.end_on) <= ? AND COALESCE(NULLIF(n.end_on, ''), n.start_on) >= ?";
    const only = (list, allowed) => Array.from(new Set((Array.isArray(list) ? list : []).filter((v) => allowed.includes(v))));

    // La lista: fijadas primero, luego lo más reciente (con una fecha elegida, por día límite). cat: '' = todas, 'none' = sin categoría o un número; filter: all | pinned | lists (las que tienen casillas)
    // Filtros nuevos (todos opcionales y combinables): status = varios de todo/doing/done/paused/late; when = late/today/week/month/none; kind = varios de note/list/plan/event; prio = varios de 1/2/3; today = el día de hoy de la persona (AAAA-MM-DD)
    function listNotes(personId, { filter = 'all', cat = '', q = '', status = [], when = '', kind = [], prio = [], today = '', limit = en.PAGE_SIZE_DEFAULT, offset = 0 } = {}) {
        const where = ['n.person_id = ?']; const args = [pid(personId)];
        const day = en.readToday(today);
        if (cat === 'none') where.push('n.cat_id IS NULL');
        else if (cat !== '' && en.readId(cat)) { where.push('n.cat_id = ?'); args.push(en.readId(cat)); }
        if (filter === 'pinned') where.push('n.pinned = 1');
        else if (filter === 'lists') where.push('EXISTS (SELECT 1 FROM ec_note_items i WHERE i.note_id = n.id)');
        const states = only(status, [...en.STATUSES, 'late']);
        if (states.length) {
            const real = states.filter((s) => s !== 'late'); const parts = []; const pargs = [];
            if (real.length) { parts.push(`(${TRACKED} AND n.status IN (${real.map(() => '?').join(', ')}))`); pargs.push(...real); }
            if (states.includes('late')) { parts.push(LATE); pargs.push(day); }
            where.push(`(${parts.join(' OR ')})`); args.push(...pargs);
        }
        const kinds = only(kind, en.KINDS);
        if (kinds.length) { where.push(`n.kind IN (${kinds.map(() => '?').join(', ')})`); args.push(...kinds); }
        const prios = Array.from(new Set((Array.isArray(prio) ? prio : []).map(Number).filter((p) => p >= 1 && p <= 3)));
        if (prios.length) { where.push(`n.priority IN (${prios.map(() => '?').join(', ')})`); args.push(...prios); }
        const byDate = en.WHENS.includes(when) && when !== 'none';
        if (when === 'late') { where.push(LATE); args.push(day); }
        else if (when === 'none') where.push("n.start_on = '' AND n.end_on = ''");
        else if (byDate) {
            const w = en.windowOf(when, day);
            where.push(inWindow); args.push(w.to, w.from);
            if (!states.length) where.push(ACTIVE); // con una fecha y sin estado elegido solo se ven las que siguen activas (ni hechas ni en pausa)
        }
        const search = en.readSearch(q);
        if (search) {
            const like = `%${en.likeEscape(search)}%`;
            where.push("(n.title LIKE ? ESCAPE '\\' OR n.body LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM ec_note_items i WHERE i.note_id = n.id AND i.text LIKE ? ESCAPE '\\'))");
            args.push(like, like, like);
        }
        const lim = Math.min(en.PAGE_SIZE_MAX, Math.max(1, Number(limit) || en.PAGE_SIZE_DEFAULT)); const off = Math.max(0, Number(offset) || 0);
        const total = db.prepare(`SELECT COUNT(*) AS n FROM ec_notes n WHERE ${where.join(' AND ')}`).get(...args).n;
        const order = byDate || when === 'late' || states.includes('late') ? `n.pinned DESC, ${DUE} IS NULL, ${DUE} ASC, n.id DESC` : 'n.pinned DESC, n.updated_at DESC, n.id DESC';
        const rows = db.prepare(`SELECT n.*, (SELECT COUNT(*) FROM ec_note_items i WHERE i.note_id = n.id) AS items_total, (SELECT COUNT(*) FROM ec_note_items i WHERE i.note_id = n.id AND i.done = 1) AS items_done
            , (SELECT COUNT(*) FROM ec_note_shares s WHERE (s.scope = 'note' AND s.note_id = n.id) OR (s.scope = 'cat' AND n.cat_id IS NOT NULL AND s.cat_id = n.cat_id)) AS shared_with
            FROM ec_notes n WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args, lim, off);
        return {
            total, limit: lim, offset: off,
            notes: rows.map((r) => ({
                id: r.id, uid: r.uid, catId: r.cat_id || 0, title: r.title, snippet: en.snippet(r.body), pinned: !!r.pinned, itemsTotal: r.items_total, itemsDone: r.items_done, sharedWith: r.shared_with,
                ...shapeOf(r), doneAt: r.done_at || '', progress: en.progressOf(r.items_total, r.items_done, r.status), createdAt: r.created_at, updatedAt: r.updated_at,
            })),
        };
    }

    // Los tres números de arriba de la lista: atrasadas, para hoy y de esta semana (no cuentan las hechas ni las en pausa). Mismas reglas que los filtros de la lista
    function summary(personId, today) {
        const day = en.readToday(today); const wk = en.windowOf('week', day);
        const one = (sql, ...a) => db.prepare(`SELECT COUNT(*) AS n FROM ec_notes n WHERE n.person_id = ? AND ${sql}`).get(pid(personId), ...a).n;
        return { today: day, late: one(LATE, day), dueToday: one(`${inWindow} AND ${ACTIVE}`, day, day), week: one(`${inWindow} AND ${ACTIVE}`, wk.to, wk.from), tracked: one(TRACKED) };
    }

    // Para la tarjeta de Notas en Inicio (Daniel, 2026-12-22): SOLO conteos (nunca un título ni un texto): las notas con seguimiento por estado y cuántas son sueltas. Mismas reglas de «con seguimiento» de la lista (TRACKED)
    function trackedCounts(personId) {
        const by = { todo: 0, doing: 0, done: 0, paused: 0 };
        for (const r of db.prepare(`SELECT n.status AS s, COUNT(*) AS c FROM ec_notes n WHERE n.person_id = ? AND ${TRACKED} GROUP BY n.status`).all(pid(personId))) if (Object.prototype.hasOwnProperty.call(by, r.s)) by[r.s] = r.c;
        const tracked = by.todo + by.doing + by.done + by.paused;
        return { ...by, tracked, loose: Math.max(0, countNotes(personId) - tracked) };
    }

    // Guarda las casillas EXACTAMENTE como llegan: las que traen su número se quedan (y se actualizan, sin perder quién las marcó si no cambiaron), las nuevas se crean y las que ya no vienen se borran
    function syncItems(personId, noteId, items, actor) {
        const by = Number(actor) || pid(personId); // quién marca: la dueña, o la persona con quien se comparte la nota
        const existing = new Map(db.prepare('SELECT id, text, done, done_by, done_at, due_on FROM ec_note_items WHERE note_id = ?').all(noteId).map((r) => [r.id, r]));
        const keep = new Set();
        const now = nowIso();
        const upd = db.prepare('UPDATE ec_note_items SET pos = ?, text = ?, done = ?, done_by = ?, done_at = ?, due_on = ? WHERE id = ? AND note_id = ?');
        const ins = db.prepare('INSERT INTO ec_note_items (note_id, person_id, pos, text, done, done_by, done_at, due_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        items.forEach((it, pos) => {
            const cur = it.id ? existing.get(it.id) : null;
            if (cur) {
                keep.add(cur.id);
                const changed = !!cur.done !== it.done;
                upd.run(pos, it.text, it.done ? 1 : 0, changed ? (it.done ? by : null) : cur.done_by, changed ? (it.done ? now : null) : cur.done_at, it.dueOn === undefined ? cur.due_on : it.dueOn, cur.id, noteId);
            } else ins.run(noteId, pid(personId), pos, it.text, it.done ? 1 : 0, it.done ? by : null, it.done ? now : null, it.dueOn || '');
        });
        for (const id of existing.keys()) if (!keep.has(id)) db.prepare('DELETE FROM ec_note_items WHERE id = ? AND note_id = ?').run(id, noteId);
    }

    // La forma, el estado y las fechas de una nota (con lo que ya tenía + lo que llega) cumplen las reglas entre campos: fin no antes que inicio, un evento lleva su día, la hora necesita un día
    const shapeError = (merged) => en.checkShape(merged);
    const setStatus = (noteId, status, prevStatus, prevDoneAt, now) => {
        const doneAt = status === 'done' ? (prevStatus === 'done' && prevDoneAt ? prevDoneAt : now) : null;
        db.prepare('UPDATE ec_notes SET status = ?, done_at = ? WHERE id = ?').run(status, doneAt, noteId);
    };

    function createNote(personId, fields) {
        const dup = getByUid(personId, fields.uid);
        if (dup) return { note: fullBody(dup), existing: true }; // la misma captura enviada otra vez (sin internet): no se duplica
        if (en.isEmptyNote(fields, null)) return { error: 'EMPTY' };
        if (!catExists(personId, fields.catId)) return { error: 'CAT_NOT_FOUND' };
        const hasItems = !!(fields.items && fields.items.length);
        const shape = { kind: fields.kind || (hasItems ? 'list' : 'note'), status: fields.status || 'todo', priority: fields.priority || 0, importance: en.IMPORTANCE.includes(fields.importance) ? fields.importance : null, startOn: fields.startOn || '', endOn: fields.endOn || '', startTime: fields.startTime || '', place: fields.place || '' };
        const bad = shapeError(shape); if (bad) return { error: bad };
        const now = nowIso();
        let id = 0;
        db.transaction(() => {
            const info = db.prepare('INSERT INTO ec_notes (person_id, uid, cat_id, title, body, pinned, kind, status, priority, importance, start_on, end_on, start_time, place, done_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(pid(personId), fields.uid, fields.catId || null, fields.title, fields.body, fields.pinned ? 1 : 0, shape.kind, shape.status, shape.priority, shape.importance, shape.startOn, shape.endOn, shape.startTime, shape.place, shape.status === 'done' ? now : null, now, now);
            id = Number(info.lastInsertRowid);
            if (hasItems) syncItems(personId, id, fields.items);
        })();
        return { note: getNote(personId, id) };
    }
    function updateNote(personId, id, fields, actor) {
        const by = Number(actor) || pid(personId);
        const cur = getNote(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (en.isEmptyNote(fields, cur)) return { error: 'EMPTY' };
        if (fields.catId !== undefined && !catExists(personId, fields.catId)) return { error: 'CAT_NOT_FOUND' };
        const pick = (k) => (fields[k] !== undefined ? fields[k] : cur[k]);
        const shape = { kind: pick('kind'), status: pick('status'), priority: pick('priority'), importance: pick('importance'), startOn: pick('startOn'), endOn: pick('endOn'), startTime: pick('startTime'), place: pick('place') };
        const bad = shapeError(shape); if (bad) return { error: bad };
        const now = nowIso();
        db.transaction(() => {
            db.prepare('UPDATE ec_notes SET title = ?, body = ?, cat_id = ?, pinned = ?, kind = ?, priority = ?, importance = ?, start_on = ?, end_on = ?, start_time = ?, place = ?, updated_at = ?, updated_by = ?, rev = rev + 1 WHERE id = ? AND person_id = ?').run(
                fields.title !== undefined ? fields.title : cur.title, fields.body !== undefined ? fields.body : cur.body,
                (fields.catId !== undefined ? fields.catId : cur.catId) || null, (fields.pinned !== undefined ? fields.pinned : cur.pinned) ? 1 : 0,
                shape.kind, shape.priority, shape.importance, shape.startOn, shape.endOn, shape.startTime, shape.place, now, by, cur.id, pid(personId));
            if (fields.items !== undefined) syncItems(personId, cur.id, fields.items, by);
            // El estado: el que la persona eligió; si no eligió ninguno y cambió los pasos de una nota con seguimiento, el que dicen los pasos (todos hechos = «Hecho»)
            let status = shape.status;
            if (fields.status === undefined && fields.items !== undefined && en.isTracked({ ...shape, status: cur.status })) {
                const items = itemsOf(cur.id); status = en.autoStatus(cur.status, items.length, items.filter((i) => i.done).length);
            }
            if (status !== cur.status) setStatus(cur.id, status, cur.status, cur.doneAt, now);
        })();
        return { note: getNote(personId, cur.id) };
    }
    // Fijar o soltar NO cambia la fecha de «editada»: la nota no salta de lugar en «Recientes» por eso
    function setPinned(personId, id, pinned) {
        const info = db.prepare('UPDATE ec_notes SET pinned = ? WHERE id = ? AND person_id = ?').run(pinned ? 1 : 0, Number(id) || 0, pid(personId));
        return info.changes ? { note: getNote(personId, id) } : { error: 'NOT_FOUND' };
    }
    // Marcar o desmarcar UNA casilla suelta (la persona toca la casilla sin abrir el editor); queda quién y cuándo. Si la nota lleva seguimiento, el estado la sigue: el primer paso la pasa a «En curso» y todos los pasos a «Hecho»
    function toggleItem(personId, noteId, itemId, done, actor) {
        const by = Number(actor) || pid(personId);
        const note = db.prepare('SELECT * FROM ec_notes WHERE id = ? AND person_id = ?').get(Number(noteId) || 0, pid(personId));
        if (!note) return { error: 'NOT_FOUND' };
        const now = nowIso();
        const info = db.prepare('UPDATE ec_note_items SET done = ?, done_by = ?, done_at = ? WHERE id = ? AND note_id = ?').run(done ? 1 : 0, done ? by : null, done ? now : null, Number(itemId) || 0, note.id);
        if (!info.changes) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_notes SET updated_at = ?, updated_by = ?, rev = rev + 1 WHERE id = ?').run(now, by, note.id);
        if (en.isTracked({ kind: note.kind, status: note.status, startOn: note.start_on, endOn: note.end_on })) {
            const items = itemsOf(note.id); const status = en.autoStatus(note.status, items.length, items.filter((i) => i.done).length);
            if (status !== note.status) setStatus(note.id, status, note.status, note.done_at, now);
        }
        return { note: getNote(personId, note.id) };
    }
    function deleteNote(personId, id) {
        const info = db.prepare('DELETE FROM ec_notes WHERE id = ? AND person_id = ?').run(Number(id) || 0, pid(personId));
        return info.changes ? { ok: true } : { error: 'NOT_FOUND' };
    }

    // ---- «Mis datos de Notas»: descargar y borrar todo (sirven aunque SGN apague el servicio) ----
    const countJoined = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_note_shares WHERE person_id = ?').get(pid(personId)).n; // las notas o categorías de otras personas que ve
    const dataCounts = (personId) => ({ notes: countNotes(personId), cats: countCats(personId), joined: countJoined(personId), total: countNotes(personId) + countCats(personId) + countJoined(personId) });
    function exportAll(personId) {
        const cats = listCats(personId);
        const notes = db.prepare('SELECT * FROM ec_notes WHERE person_id = ? ORDER BY id').all(pid(personId)).map(fullBody);
        return { categories: cats.map((c) => ({ id: c.id, name: c.name, color: c.color, icon: c.icon })), notes: notes.map((n) => ({ id: n.id, title: n.title, body: n.body, category: (cats.find((c) => c.id === n.catId) || {}).name || '', pinned: n.pinned, kind: n.kind, status: n.status, priority: n.priority, importance: n.importance, startOn: n.startOn, endOn: n.endOn, startTime: n.startTime, place: n.place, items: n.items.map((i) => ({ text: i.text, done: i.done, dueOn: i.dueOn })), createdAt: n.createdAt, updatedAt: n.updatedAt })) };
    }
    function eraseAll(personId) {
        const n = dataCounts(personId);
        db.transaction(() => {
            db.prepare('DELETE FROM ec_notes WHERE person_id = ?').run(pid(personId)); // sus casillas se van con ellas (ON DELETE CASCADE)
            db.prepare('DELETE FROM ec_note_cats WHERE person_id = ?').run(pid(personId));
            // Compartir: las personas con quienes compartía se quedan sin esas notas (ya se fueron en cascada); ella sale de lo que otras le compartieron y se borran sus códigos, avisos y silencios.
            // Lo que ella cambió en notas de otras personas se queda en su historial, pero sin su nombre.
            db.prepare('DELETE FROM ec_note_shares WHERE person_id = ? OR owner_id = ?').run(pid(personId), pid(personId));
            db.prepare('DELETE FROM ec_note_invites WHERE owner_id = ?').run(pid(personId));
            db.prepare('DELETE FROM ec_note_notices WHERE person_id = ?').run(pid(personId));
            db.prepare('DELETE FROM ec_note_mutes WHERE person_id = ?').run(pid(personId));
            db.prepare('UPDATE ec_note_log SET actor_id = NULL WHERE actor_id = ?').run(pid(personId));
            db.prepare('UPDATE ec_note_log SET subject_id = NULL WHERE subject_id = ?').run(pid(personId));
        })();
        return { notes: n.notes, cats: n.cats, joined: n.joined };
    }

    // ---- lo único que ve el equipo de SGN: conteos ANÓNIMOS por mes (jamás qué persona, qué nota ni qué texto) ----
    function aggregate() {
        const one = (sql) => db.prepare(sql).get().n;
        // (Las personas DEMO de Umbral —ec_persons.is_demo = 1— nunca cuentan aquí.)
        const total = { people: one('SELECT COUNT(DISTINCT person_id) AS n FROM ec_notes WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1)'), notes: one('SELECT COUNT(*) AS n FROM ec_notes WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1)'), cats: one('SELECT COUNT(*) AS n FROM ec_note_cats WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1)'), lists: one('SELECT COUNT(DISTINCT note_id) AS n FROM ec_note_items WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1)') };
        const months = new Map();
        const row = (m) => { if (!months.has(m)) months.set(m, { month: m, people: 0, notes: 0, cats: 0 }); return months.get(m); };
        db.prepare('SELECT m, COUNT(*) AS n FROM (SELECT person_id, substr(MIN(created_at), 1, 7) AS m FROM ec_notes WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1) GROUP BY person_id) GROUP BY m').all().forEach((r) => { row(r.m).people = r.n; }); // personas que escribieron su primera nota ese mes
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_notes WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1) GROUP BY m').all().forEach((r) => { row(r.m).notes = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_note_cats WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1) GROUP BY m').all().forEach((r) => { row(r.m).cats = r.n; });
        return { total, months: Array.from(months.values()).sort((a, b) => (a.month < b.month ? 1 : -1)).slice(0, 12) };
    }

    // GRÁFICOS DE INICIO (2026-12-22, solo lectura, sin tablas): la lectura única que dibuja la pantalla de Notas vive en endNotesChartsDb.js y usa las mismas reglas de fechas de arriba
    const chartsX = require('./endNotesChartsDb')(db, { pid, sql: { TRACKED, LATE, ACTIVE, inWindow } });

    return {
        isEnabled, setEnabled, listCats, createCat, updateCat, deleteCat, countCats, countNotes, listNotes, summary, trackedCounts, getNote, createNote, updateNote, setPinned, toggleItem, deleteNote, dataCounts, exportAll, eraseAll, aggregate,
        overview: chartsX.overview,
    };
};
