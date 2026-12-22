'use strict';
// ---------------------------------------------------------------------------
// ACTIVIDAD RECURRENTE (Daniel, 2026-12-22): lo que la persona elige en Mi perfil › «Actividad recurrente». UNA fila por persona, solo si cambió algo de lo de inicio:
//   ec_person_activity_prefs  min_count = cuántas veces cuenta como recurrente (2–10, de inicio 2) · kinds = JSON { kind: true|false } SOLO de lo que ella cambió (lo demás sigue como viene de inicio: ver endActivityGroups.js).
// Sin fila = todo de inicio. Se borra con «Restablecer», con «Borrar mis datos» de Mi perfil y con la cuenta (en la MISMA transacción y por ON DELETE CASCADE); el Reinicio del Sistema la vacía (systemReset.js).
// Reglas puras y validación: endActivityGroups.js. Rutas: endActivityRoutes.js (/api/public/mi/activity/recurrence). Migración segura: solo CREATE TABLE IF NOT EXISTS.
// ---------------------------------------------------------------------------
const groups = require('./endActivityGroups');
const { catOfKind } = require('./endActivityDb');

module.exports = function createEndActivityPrefsDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_activity_prefs (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            min_count  INTEGER NOT NULL DEFAULT 2,
            kinds      TEXT NOT NULL DEFAULT '{}',
            updated_at TEXT NOT NULL
        );
    `);
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    // Lo guardado se vuelve a revisar al leerlo: un kind que ya no existe, o que ya no se puede juntar, no sale
    const readKinds = (json) => {
        const out = {};
        try {
            const obj = JSON.parse(json || '{}');
            if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
            for (const [k, v] of Object.entries(obj)) if (typeof v === 'boolean' && kindOk(k)) out[k] = v;
        } catch { /* sin elecciones */ }
        return out;
    };
    const kindOk = (kind) => { const cat = catOfKind(kind); return !!cat && !groups.noGroup(kind); };
    const clampMin = (n) => (Number.isInteger(n) && n >= groups.MIN_MIN && n <= groups.MIN_MAX ? n : groups.MIN_DEFAULT);
    const row = (personId) => db.prepare('SELECT * FROM ec_person_activity_prefs WHERE person_id = ?').get(Number(personId) || 0);
    // Lo que vale para esa persona: sin fila = lo de inicio. { minCount, kinds (solo lo que cambió), custom }
    const effective = (personId) => {
        const r = row(personId);
        return r ? { minCount: clampMin(r.min_count), kinds: readKinds(r.kinds), custom: true, updatedAt: r.updated_at } : { minCount: groups.MIN_DEFAULT, kinds: {}, custom: false, updatedAt: '' };
    };
    // Guarda SOLO lo que llegó (ya revisado por groups.readBody) mezclado con lo que había. Lo que queda igual que de inicio no se guarda; si todo queda de inicio, la fila se quita
    const save = db.transaction((personId, fields) => {
        const id = Number(personId) || 0;
        const prev = effective(id);
        const kinds = { ...prev.kinds };
        for (const [k, v] of Object.entries(fields.kinds || {})) {
            if (!kindOk(k)) continue;
            if (v === groups.defaultOn(catOfKind(k))) delete kinds[k]; else kinds[k] = v;
        }
        const minCount = fields.minCount !== undefined ? clampMin(fields.minCount) : prev.minCount;
        if (minCount === groups.MIN_DEFAULT && !Object.keys(kinds).length) { db.prepare('DELETE FROM ec_person_activity_prefs WHERE person_id = ?').run(id); return effective(id); }
        const now = nowIso();
        const json = JSON.stringify(kinds);
        if (row(id)) db.prepare('UPDATE ec_person_activity_prefs SET min_count = ?, kinds = ?, updated_at = ? WHERE person_id = ?').run(minCount, json, now, id);
        else db.prepare('INSERT INTO ec_person_activity_prefs (person_id, min_count, kinds, updated_at) VALUES (?, ?, ?, ?)').run(id, minCount, json, now);
        return effective(id);
    });
    // «Restablecer» y «Borrar mis datos»: vuelve a lo de inicio. Devuelve cuántas filas se quitaron
    const erase = (personId) => db.prepare('DELETE FROM ec_person_activity_prefs WHERE person_id = ?').run(Number(personId) || 0).changes;
    // Lo que se descarga: SOLO lo suyo
    const exportAll = (personId) => { const e = effective(personId); return { activityRecurrence: { minCount: e.minCount, kinds: e.kinds, custom: e.custom } }; };
    // Al borrar la cuenta de la persona se borra con ella, en la MISMA transacción
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson((personId) => erase(personId));
    return { effective, save, erase, exportAll, kindOk, catOfKind };
};
