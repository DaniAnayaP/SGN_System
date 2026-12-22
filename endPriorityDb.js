'use strict';
// ---------------------------------------------------------------------------
// INICIO DE UMBRAL: HOY · MAÑANA · LO PRÓXIMO (Daniel, 2026-12-22: «poder filtrar por urgente / importante / no importante»). La prioridad de cada renglón sale AUTOMÁTICA por reglas (en el teléfono,
// con la hora local: public/mi-prio.js) y la persona manda con el «⋮»: lo que ELLA elige se guarda aquí, una fila por cosa:
//   ec_person_priority_marks  person_id · ref_key (la llave estable de la cosa: «cal:12:2026-12-22», «fin:7»…) · level ('urgent' | 'important' | 'low') · updated_at
// Sin fila = automático. «Volver a automático» borra la fila. Se borra con «Borrar mis datos» de Mi perfil, con la cuenta (en la MISMA transacción y por ON DELETE CASCADE) y con el Reinicio del Sistema.
// Nunca guarda el nombre de la cosa ni montos: solo su llave. Tope por persona (MAX_MARKS): al pasarse se quita la más vieja. Migración segura: solo CREATE TABLE IF NOT EXISTS.
// Rutas: endPriorityRoutes.js (/api/public/mi/priority). Modelo: endActivityPrefsDb.js.
// ---------------------------------------------------------------------------
const LEVELS = ['urgent', 'important', 'low'];
const MAX_MARKS = 300;                       // lo más que se guarda por persona (hay unas decenas de renglones a la vez; el tope es contra abusos)
const KEY_MAX = 100;
const KEY_RE = /^[a-z]{2,8}:[A-Za-z0-9_.:-]{1,90}$/; // «tipo:resto»: solo letras sin acento, números y _ . : -  (el nombre de la cosa nunca viaja: va en un resumen corto)

module.exports = function createEndPriorityDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_priority_marks (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            ref_key    TEXT NOT NULL,
            level      TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (person_id, ref_key)
        );
        CREATE INDEX IF NOT EXISTS ix_ec_person_priority_marks_upd ON ec_person_priority_marks(person_id, updated_at);
    `);
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const pid = (v) => Number(v) || 0;
    const validKey = (k) => typeof k === 'string' && k.length <= KEY_MAX && KEY_RE.test(k);
    const validLevel = (l) => typeof l === 'string' && LEVELS.includes(l);
    // { llave: nivel } de esa persona (lo guardado se vuelve a revisar al leerlo)
    const list = (personId) => {
        const out = {};
        db.prepare('SELECT ref_key, level FROM ec_person_priority_marks WHERE person_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT ?').all(pid(personId), MAX_MARKS)
            .forEach((r) => { if (validKey(r.ref_key) && validLevel(r.level)) out[r.ref_key] = r.level; });
        return out;
    };
    // Guarda (o cambia) la elección de UN renglón. Si ya hay MAX_MARKS, se quita la más vieja. Todo en una transacción
    const set = db.transaction((personId, key, level) => {
        const id = pid(personId);
        if (!id || !validKey(key) || !validLevel(level)) return false;
        const now = nowIso();
        db.prepare('INSERT INTO ec_person_priority_marks (person_id, ref_key, level, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(person_id, ref_key) DO UPDATE SET level = excluded.level, updated_at = excluded.updated_at').run(id, key, level, now);
        const n = db.prepare('SELECT COUNT(*) AS n FROM ec_person_priority_marks WHERE person_id = ?').get(id).n;
        if (n > MAX_MARKS) db.prepare('DELETE FROM ec_person_priority_marks WHERE rowid IN (SELECT rowid FROM ec_person_priority_marks WHERE person_id = ? ORDER BY updated_at ASC, rowid ASC LIMIT ?)').run(id, n - MAX_MARKS);
        return true;
    });
    // «Volver a automático»: quita la fila de ese renglón. Devuelve cuántas quitó
    const clear = (personId, key) => (validKey(key) ? db.prepare('DELETE FROM ec_person_priority_marks WHERE person_id = ? AND ref_key = ?').run(pid(personId), key).changes : 0);
    // «Borrar mis datos» y la cuenta: todo lo suyo
    const erase = (personId) => db.prepare('DELETE FROM ec_person_priority_marks WHERE person_id = ?').run(pid(personId)).changes;
    // Lo que se descarga: SOLO lo suyo (la llave y el nivel; sin nombres ni montos)
    const exportAll = (personId) => ({ priorityMarks: Object.entries(list(personId)).map(([key, level]) => ({ key, level })) });
    // Al borrar la cuenta de la persona se borra con ella, en la MISMA transacción
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson((personId) => erase(personId));
    return { list, set, clear, erase, exportAll, validKey, validLevel, LEVELS, MAX_MARKS };
};
module.exports.LEVELS = LEVELS;
module.exports.KEY_RE = KEY_RE;
module.exports.MAX_MARKS = MAX_MARKS;
