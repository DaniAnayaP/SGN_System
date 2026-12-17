'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · el ÍCONO de la pantalla de inicio de cada persona (Daniel, 2026-12-12). Una fila por persona (si la personalizó):
//   ec_person_icon   modo (initial/image/sgn; o «none» = SOLO el enlace de su página con nombre propio, sin ícono propio: la persona que cambió el nombre y no guardó ícono, Daniel 2026-12-17), color y letras (solo para volver a enseñar su elección), el ARTE BASE ya procesado (JPEG 512×512, sin la banda «by Geipsa»: esa la pone el servidor al servirlo),
//                    y un TOKEN al azar de 32 bytes: el iPhone pide el ícono SIN sesión al «Agregar a pantalla de inicio», así que la dirección pública es /mi/i/<token>/<tamaño>.png. El token NO lleva celular ni id.
//                    Cada vez que se guarda un ícono el token cambia: el enlace viejo deja de servir.
// El arte base es una imagen que la persona eligió para su ícono (NO su foto de perfil, que es privada): quien tenga el enlace del ícono la puede ver. Se borra con la cuenta (y se vacía con el Reinicio).
// ---------------------------------------------------------------------------
const epi = require('./endPersonIcon');

module.exports = function createEndPersonIconDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_icon (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            mode       TEXT NOT NULL,
            color      INTEGER NOT NULL DEFAULT 0,
            letters    TEXT NOT NULL DEFAULT '',
            base       BLOB,
            token      TEXT NOT NULL UNIQUE,
            version    INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
    `);
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    // Lo que la persona ve de SU ícono: nunca los bytes
    const mapMeta = (r) => (r && r.mode !== 'none' ? { mode: r.mode, color: r.color, letters: r.letters, token: r.token, version: r.version, updatedAt: r.updated_at } : null);
    const get = (personId) => mapMeta(db.prepare('SELECT mode, color, letters, token, version, updated_at FROM ec_person_icon WHERE person_id = ?').get(Number(personId) || 0));
    // Para servir el ícono y el manifiesto por su token: el arte base (null = el ícono neutral de SGN) y el nombre de la app de esa persona (solo eso sale hacia afuera)
    function getByToken(token) {
        if (typeof token !== 'string' || !epi.TOKEN_RE.test(token)) return null;
        const r = db.prepare('SELECT i.mode, i.base, i.token, i.version, p.app_name FROM ec_person_icon i JOIN ec_persons p ON p.id = i.person_id WHERE i.token = ?').get(token);
        return r ? { mode: r.mode, base: r.base || null, token: r.token, version: r.version, appName: r.app_name } : null;
    }
    // Guarda el ícono: token NUEVO cada vez (el enlace anterior deja de servir) y versión +1
    function save(personId, { mode, color, letters, base }) {
        const now = nowIso();
        const prev = db.prepare('SELECT version FROM ec_person_icon WHERE person_id = ?').get(personId);
        const token = epi.newToken();
        if (prev) db.prepare('UPDATE ec_person_icon SET mode = ?, color = ?, letters = ?, base = ?, token = ?, version = ?, updated_at = ? WHERE person_id = ?').run(mode, color, letters, base || null, token, prev.version + 1, now, personId);
        else db.prepare('INSERT INTO ec_person_icon (person_id, mode, color, letters, base, token, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)').run(personId, mode, color, letters, base || null, token, now, now);
        return get(personId);
    }
    const remove = (personId) => db.prepare('DELETE FROM ec_person_icon WHERE person_id = ?').run(Number(personId) || 0).changes;
    // El enlace de su página con nombre propio (/mi/a/<token>) para quien NO tiene ícono propio: una fila en modo «none» (sin arte, sin banda: el ícono sigue siendo el neutral de SGN). Si ya hay fila (con o sin ícono), se usa su token.
    function ensureLink(personId) {
        const id = Number(personId) || 0;
        const row = db.prepare('SELECT token FROM ec_person_icon WHERE person_id = ?').get(id);
        if (row) return row.token;
        const now = nowIso(); const token = epi.newToken();
        db.prepare("INSERT INTO ec_person_icon (person_id, mode, color, letters, base, token, version, created_at, updated_at) VALUES (?, 'none', 0, '', NULL, ?, 1, ?, ?)").run(id, token, now, now);
        return token;
    }
    const linkToken = (personId) => { const r = db.prepare('SELECT token FROM ec_person_icon WHERE person_id = ?').get(Number(personId) || 0); return r ? r.token : null; };
    // «Quitar mi ícono»: vuelve al neutral de SGN pero la fila se queda en modo «none» con token NUEVO (el enlace del ícono anterior deja de servir y la persona conserva su enlace con nombre propio)
    function clear(personId) {
        const id = Number(personId) || 0;
        const row = db.prepare('SELECT mode, token FROM ec_person_icon WHERE person_id = ?').get(id);
        if (!row) return null;
        if (row.mode === 'none') return row.token;
        const token = epi.newToken();
        db.prepare("UPDATE ec_person_icon SET mode = 'none', color = 0, letters = '', base = NULL, token = ?, version = version + 1, updated_at = ? WHERE person_id = ?").run(token, nowIso(), id);
        return token;
    }
    // Al borrar la cuenta de la persona se borra su ícono en la MISMA transacción
    if (endPersons && endPersons.onDeletePerson) endPersons.onDeletePerson((personId) => remove(personId));
    return { get, getByToken, save, remove, ensureLink, linkToken, clear };
};
