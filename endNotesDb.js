'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS, PIEZA 1: las tablas y TODAS las reglas con datos. db.js lo carga con UNA línea y exporta `endNotes`. Reglas puras y validación: endNotes.js.
//   ec_note_cats    las categorías de la persona (nombre, color e ícono de listas fijas). Borrar una categoría NO borra sus notas: pasan a «Sin categoría»
//   ec_notes        las notas: título, texto, si está fijada y su categoría. `uid` lo genera el aparato: repetirlo no duplica (captura sin internet)
//   ec_note_items   las casillas (pendientes) de una nota, en orden; guardan QUIÉN las marcó y cuándo (hoy siempre la dueña; la pieza de compartir las comparte)
// Los datos son de la PERSONA: ninguna ruta de un negocio, de administración o de SaaS lee estas tablas (solo un agregado anónimo de conteos para el equipo de SGN). Toda lectura y escritura filtra por el id de la persona.
// El interruptor GLOBAL «Notas» y los topes (notas y categorías por persona) viven en system_state (apagado por omisión).
// ---------------------------------------------------------------------------
const en = require('./endNotes');

const SWITCH_KEY = 'mi_notes_enabled';
const MAX_NOTES_KEY = 'mi_notes_max_notes';
const MAX_CATS_KEY = 'mi_notes_max_cats';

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
    `);

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const pid = (personId) => Number(personId) || 0;

    // ---- el interruptor global y los topes (sin fila = de fábrica) ----
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
    const clampInt = (raw, min, max, fallback) => { const n = Number(raw); return Number.isInteger(n) && n >= min && n <= max ? n : fallback; };
    const getLimits = () => ({
        maxNotes: clampInt(readSetting(MAX_NOTES_KEY), 1, en.MAX_NOTES_CEIL, en.MAX_NOTES_DEFAULT),
        maxCats: clampInt(readSetting(MAX_CATS_KEY), 1, en.MAX_CATS_CEIL, en.MAX_CATS_DEFAULT),
    });
    function setLimits({ maxNotes, maxCats }) {
        const cur = getLimits();
        if (maxNotes !== undefined) writeSetting(MAX_NOTES_KEY, clampInt(maxNotes, 1, en.MAX_NOTES_CEIL, cur.maxNotes));
        if (maxCats !== undefined) writeSetting(MAX_CATS_KEY, clampInt(maxCats, 1, en.MAX_CATS_CEIL, cur.maxCats));
        return getLimits();
    }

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
        if (countCats(personId) >= getLimits().maxCats) return { error: 'TOO_MANY_CATS' };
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
    const itemsOf = (noteId) => db.prepare('SELECT id, text, done, done_by, done_at FROM ec_note_items WHERE note_id = ? ORDER BY pos, id').all(noteId)
        .map((r) => ({ id: r.id, text: r.text, done: !!r.done, doneBy: r.done_by || 0, doneAt: r.done_at || '' }));
    const fullBody = (r) => ({ id: r.id, uid: r.uid, catId: r.cat_id || 0, title: r.title, body: r.body, pinned: !!r.pinned, items: itemsOf(r.id), createdAt: r.created_at, updatedAt: r.updated_at });
    function getNote(personId, id) {
        const r = db.prepare('SELECT * FROM ec_notes WHERE id = ? AND person_id = ?').get(Number(id) || 0, pid(personId));
        return r ? fullBody(r) : null;
    }
    const getByUid = (personId, uid) => db.prepare('SELECT * FROM ec_notes WHERE person_id = ? AND uid = ?').get(pid(personId), uid);
    const catExists = (personId, catId) => !catId || !!getCatRow(personId, catId);

    // La lista: fijadas primero, luego lo más reciente. cat: '' = todas, 'none' = sin categoría o un número; filter: all | pinned | lists (las que tienen casillas)
    function listNotes(personId, { filter = 'all', cat = '', q = '', limit = en.PAGE_SIZE_DEFAULT, offset = 0 } = {}) {
        const where = ['n.person_id = ?']; const args = [pid(personId)];
        if (cat === 'none') where.push('n.cat_id IS NULL');
        else if (cat !== '' && en.readId(cat)) { where.push('n.cat_id = ?'); args.push(en.readId(cat)); }
        if (filter === 'pinned') where.push('n.pinned = 1');
        else if (filter === 'lists') where.push('EXISTS (SELECT 1 FROM ec_note_items i WHERE i.note_id = n.id)');
        const search = en.readSearch(q);
        if (search) {
            const like = `%${en.likeEscape(search)}%`;
            where.push("(n.title LIKE ? ESCAPE '\\' OR n.body LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM ec_note_items i WHERE i.note_id = n.id AND i.text LIKE ? ESCAPE '\\'))");
            args.push(like, like, like);
        }
        const lim = Math.min(en.PAGE_SIZE_MAX, Math.max(1, Number(limit) || en.PAGE_SIZE_DEFAULT)); const off = Math.max(0, Number(offset) || 0);
        const total = db.prepare(`SELECT COUNT(*) AS n FROM ec_notes n WHERE ${where.join(' AND ')}`).get(...args).n;
        const rows = db.prepare(`SELECT n.*, (SELECT COUNT(*) FROM ec_note_items i WHERE i.note_id = n.id) AS items_total, (SELECT COUNT(*) FROM ec_note_items i WHERE i.note_id = n.id AND i.done = 1) AS items_done
            FROM ec_notes n WHERE ${where.join(' AND ')} ORDER BY n.pinned DESC, n.updated_at DESC, n.id DESC LIMIT ? OFFSET ?`).all(...args, lim, off);
        return {
            total, limit: lim, offset: off,
            notes: rows.map((r) => ({ id: r.id, uid: r.uid, catId: r.cat_id || 0, title: r.title, snippet: en.snippet(r.body), pinned: !!r.pinned, itemsTotal: r.items_total, itemsDone: r.items_done, createdAt: r.created_at, updatedAt: r.updated_at })),
        };
    }

    // Guarda las casillas EXACTAMENTE como llegan: las que traen su número se quedan (y se actualizan, sin perder quién las marcó si no cambiaron), las nuevas se crean y las que ya no vienen se borran
    function syncItems(personId, noteId, items) {
        const existing = new Map(db.prepare('SELECT id, text, done, done_by, done_at FROM ec_note_items WHERE note_id = ?').all(noteId).map((r) => [r.id, r]));
        const keep = new Set();
        const now = nowIso();
        const upd = db.prepare('UPDATE ec_note_items SET pos = ?, text = ?, done = ?, done_by = ?, done_at = ? WHERE id = ? AND note_id = ?');
        const ins = db.prepare('INSERT INTO ec_note_items (note_id, person_id, pos, text, done, done_by, done_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
        items.forEach((it, pos) => {
            const cur = it.id ? existing.get(it.id) : null;
            if (cur) {
                keep.add(cur.id);
                const changed = !!cur.done !== it.done;
                upd.run(pos, it.text, it.done ? 1 : 0, changed ? (it.done ? pid(personId) : null) : cur.done_by, changed ? (it.done ? now : null) : cur.done_at, cur.id, noteId);
            } else ins.run(noteId, pid(personId), pos, it.text, it.done ? 1 : 0, it.done ? pid(personId) : null, it.done ? now : null);
        });
        for (const id of existing.keys()) if (!keep.has(id)) db.prepare('DELETE FROM ec_note_items WHERE id = ? AND note_id = ?').run(id, noteId);
    }

    function createNote(personId, fields) {
        const dup = getByUid(personId, fields.uid);
        if (dup) return { note: fullBody(dup), existing: true }; // la misma captura enviada otra vez (sin internet): no se duplica
        if (en.isEmptyNote(fields, null)) return { error: 'EMPTY' };
        if (!catExists(personId, fields.catId)) return { error: 'CAT_NOT_FOUND' };
        if (countNotes(personId) >= getLimits().maxNotes) return { error: 'TOO_MANY_NOTES' };
        const now = nowIso();
        let id = 0;
        db.transaction(() => {
            const info = db.prepare('INSERT INTO ec_notes (person_id, uid, cat_id, title, body, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                .run(pid(personId), fields.uid, fields.catId || null, fields.title, fields.body, fields.pinned ? 1 : 0, now, now);
            id = Number(info.lastInsertRowid);
            if (fields.items && fields.items.length) syncItems(personId, id, fields.items);
        })();
        return { note: getNote(personId, id) };
    }
    function updateNote(personId, id, fields) {
        const cur = getNote(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (en.isEmptyNote(fields, cur)) return { error: 'EMPTY' };
        if (fields.catId !== undefined && !catExists(personId, fields.catId)) return { error: 'CAT_NOT_FOUND' };
        db.transaction(() => {
            db.prepare('UPDATE ec_notes SET title = ?, body = ?, cat_id = ?, pinned = ?, updated_at = ? WHERE id = ? AND person_id = ?').run(
                fields.title !== undefined ? fields.title : cur.title, fields.body !== undefined ? fields.body : cur.body,
                (fields.catId !== undefined ? fields.catId : cur.catId) || null, (fields.pinned !== undefined ? fields.pinned : cur.pinned) ? 1 : 0, nowIso(), cur.id, pid(personId));
            if (fields.items !== undefined) syncItems(personId, cur.id, fields.items);
        })();
        return { note: getNote(personId, cur.id) };
    }
    // Fijar o soltar NO cambia la fecha de «editada»: la nota no salta de lugar en «Recientes» por eso
    function setPinned(personId, id, pinned) {
        const info = db.prepare('UPDATE ec_notes SET pinned = ? WHERE id = ? AND person_id = ?').run(pinned ? 1 : 0, Number(id) || 0, pid(personId));
        return info.changes ? { note: getNote(personId, id) } : { error: 'NOT_FOUND' };
    }
    // Marcar o desmarcar UNA casilla suelta (la persona toca la casilla sin abrir el editor); queda quién y cuándo
    function toggleItem(personId, noteId, itemId, done) {
        const note = db.prepare('SELECT id FROM ec_notes WHERE id = ? AND person_id = ?').get(Number(noteId) || 0, pid(personId));
        if (!note) return { error: 'NOT_FOUND' };
        const now = nowIso();
        const info = db.prepare('UPDATE ec_note_items SET done = ?, done_by = ?, done_at = ? WHERE id = ? AND note_id = ?').run(done ? 1 : 0, done ? pid(personId) : null, done ? now : null, Number(itemId) || 0, note.id);
        if (!info.changes) return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_notes SET updated_at = ? WHERE id = ?').run(now, note.id);
        return { note: getNote(personId, note.id) };
    }
    function deleteNote(personId, id) {
        const info = db.prepare('DELETE FROM ec_notes WHERE id = ? AND person_id = ?').run(Number(id) || 0, pid(personId));
        return info.changes ? { ok: true } : { error: 'NOT_FOUND' };
    }

    // ---- «Mis datos de Notas»: descargar y borrar todo (sirven aunque SGN apague el servicio) ----
    const dataCounts = (personId) => ({ notes: countNotes(personId), cats: countCats(personId), total: countNotes(personId) + countCats(personId) });
    function exportAll(personId) {
        const cats = listCats(personId);
        const notes = db.prepare('SELECT * FROM ec_notes WHERE person_id = ? ORDER BY id').all(pid(personId)).map(fullBody);
        return { categories: cats.map((c) => ({ id: c.id, name: c.name, color: c.color, icon: c.icon })), notes: notes.map((n) => ({ id: n.id, title: n.title, body: n.body, category: (cats.find((c) => c.id === n.catId) || {}).name || '', pinned: n.pinned, items: n.items.map((i) => ({ text: i.text, done: i.done })), createdAt: n.createdAt, updatedAt: n.updatedAt })) };
    }
    function eraseAll(personId) {
        const n = dataCounts(personId);
        db.transaction(() => {
            db.prepare('DELETE FROM ec_notes WHERE person_id = ?').run(pid(personId)); // sus casillas se van con ellas (ON DELETE CASCADE)
            db.prepare('DELETE FROM ec_note_cats WHERE person_id = ?').run(pid(personId));
        })();
        return { notes: n.notes, cats: n.cats };
    }

    // ---- lo único que ve el equipo de SGN: conteos ANÓNIMOS por mes (jamás qué persona, qué nota ni qué texto) ----
    function aggregate() {
        const one = (sql) => db.prepare(sql).get().n;
        const total = { people: one('SELECT COUNT(DISTINCT person_id) AS n FROM ec_notes'), notes: one('SELECT COUNT(*) AS n FROM ec_notes'), cats: one('SELECT COUNT(*) AS n FROM ec_note_cats'), lists: one('SELECT COUNT(DISTINCT note_id) AS n FROM ec_note_items') };
        const months = new Map();
        const row = (m) => { if (!months.has(m)) months.set(m, { month: m, people: 0, notes: 0, cats: 0 }); return months.get(m); };
        db.prepare('SELECT m, COUNT(*) AS n FROM (SELECT person_id, substr(MIN(created_at), 1, 7) AS m FROM ec_notes GROUP BY person_id) GROUP BY m').all().forEach((r) => { row(r.m).people = r.n; }); // personas que escribieron su primera nota ese mes
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_notes GROUP BY m').all().forEach((r) => { row(r.m).notes = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_note_cats GROUP BY m').all().forEach((r) => { row(r.m).cats = r.n; });
        return { total, months: Array.from(months.values()).sort((a, b) => (a.month < b.month ? 1 : -1)).slice(0, 12) };
    }

    return {
        isEnabled, setEnabled, getLimits, setLimits, listCats, createCat, updateCat, deleteCat, countCats, countNotes, listNotes, getNote, createNote, updateNote, setPinned, toggleItem, deleteNote, dataCounts, exportAll, eraseAll, aggregate,
    };
};
