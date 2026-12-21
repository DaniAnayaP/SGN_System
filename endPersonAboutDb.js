'use strict';
// ---------------------------------------------------------------------------
// «Mi perfil» · «Sobre mí» (Perfil único, Daniel 2026-12-20): la tabla de lo que cada persona cuenta de sí misma. Una fila por persona (si llenó algo o prendió el interruptor):
//   ec_person_about  fecha de nacimiento, etapa de vida, ocupación, ciudad, estado, gustos (JSON con claves del catálogo) y «Usar mi perfil para recomendarme cosas» (reco_opt_in, APAGADO de inicio).
// Reglas puras y validación: endPersonAbout.js. Rutas: endPersonAboutRoutes.js. Se borra con la cuenta (en la MISMA transacción, y además por ON DELETE CASCADE) y se vacía con el Reinicio del Sistema.
// Migración segura: solo CREATE TABLE IF NOT EXISTS (una base que ya existe no se toca).
// ---------------------------------------------------------------------------
const epa = require('./endPersonAbout');

module.exports = function createEndPersonAboutDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_about (
            person_id      INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            birth_date     TEXT NOT NULL DEFAULT '',
            life_stage     TEXT NOT NULL DEFAULT '',
            occupation     TEXT NOT NULL DEFAULT '',
            city           TEXT NOT NULL DEFAULT '',
            state          TEXT NOT NULL DEFAULT '',
            tastes         TEXT NOT NULL DEFAULT '[]',
            reco_opt_in    INTEGER NOT NULL DEFAULT 0,
            reco_opt_in_at TEXT,
            created_at     TEXT NOT NULL,
            updated_at     TEXT NOT NULL
        );
    `);
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    // lo guardado se vuelve a revisar al leerlo: una clave que ya no está en el catálogo no sale
    const readTastes = (json) => { try { const arr = JSON.parse(json || '[]'); return Array.isArray(arr) ? epa.TASTES.filter((t) => arr.includes(t)) : []; } catch { return []; } };
    const map = (r) => (r ? { birthDate: r.birth_date, lifeStage: r.life_stage, occupation: r.occupation, city: r.city, state: r.state, tastes: readTastes(r.tastes), recoOptIn: !!r.reco_opt_in, recoOptInAt: r.reco_opt_in_at || '', updatedAt: r.updated_at } : null);
    const get = (personId) => map(db.prepare('SELECT * FROM ec_person_about WHERE person_id = ?').get(Number(personId) || 0));
    const hasText = (a) => !!(a.birthDate || a.lifeStage || a.occupation || a.city || a.state || a.tastes.length);
    // «Tiene datos» = llenó algo (el interruptor solo no es un dato, pero se conserva mientras haya fila)
    const hasData = (personId) => { const a = get(personId); return !!(a && hasText(a)); };

    // Guarda SOLO las claves que vinieron (ya validadas por endPersonAbout.readAbout) mezcladas con lo que había; si queda todo vacío y el interruptor apagado, la fila se quita
    const save = db.transaction((personId, fields) => {
        const id = Number(personId) || 0;
        const prev = get(id);
        const next = { birthDate: '', lifeStage: '', occupation: '', city: '', state: '', tastes: [], recoOptIn: false, recoOptInAt: '', ...(prev || {}), ...fields };
        const turnedOn = fields.recoOptIn === true && !(prev && prev.recoOptIn);
        const at = fields.recoOptIn === false ? null : turnedOn ? nowIso() : (prev && prev.recoOptInAt) || null;
        if (!hasText(next) && !next.recoOptIn) { db.prepare('DELETE FROM ec_person_about WHERE person_id = ?').run(id); return null; }
        const now = nowIso();
        if (prev) {
            db.prepare('UPDATE ec_person_about SET birth_date = ?, life_stage = ?, occupation = ?, city = ?, state = ?, tastes = ?, reco_opt_in = ?, reco_opt_in_at = ?, updated_at = ? WHERE person_id = ?')
                .run(next.birthDate, next.lifeStage, next.occupation, next.city, next.state, JSON.stringify(next.tastes), next.recoOptIn ? 1 : 0, at, now, id);
        } else {
            db.prepare('INSERT INTO ec_person_about (person_id, birth_date, life_stage, occupation, city, state, tastes, reco_opt_in, reco_opt_in_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(id, next.birthDate, next.lifeStage, next.occupation, next.city, next.state, JSON.stringify(next.tastes), next.recoOptIn ? 1 : 0, at, now, now);
        }
        return get(id);
    });
    // Borrar TODO lo de «Sobre mí» de esta persona (también el interruptor: vuelve a apagado). Devuelve cuántas filas se quitaron
    const erase = (personId) => db.prepare('DELETE FROM ec_person_about WHERE person_id = ?').run(Number(personId) || 0).changes;
    // Lo que se descarga: SOLO lo suyo, en un formato que se puede leer y llevar a otro lado
    const exportAll = (personId) => { const a = get(personId); return { about: a ? { birthDate: a.birthDate, lifeStage: a.lifeStage, occupation: a.occupation, city: a.city, state: a.state, tastes: a.tastes } : null, recommendations: { optIn: !!(a && a.recoOptIn), since: (a && a.recoOptInAt) || '' } }; };
    // Al borrar la cuenta de la persona se borra con ella, en la MISMA transacción
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson((personId) => erase(personId));
    return { get, hasData, save, erase, exportAll };
};
