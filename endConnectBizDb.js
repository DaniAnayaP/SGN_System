'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 9 (lote 4): «TU NEGOCIO DESDE LA MISMA APP» — las tablas y el acceso a la base. Las reglas puras viven en endConnectBiz.js.
//
//   ec_conn_biz_codes   el código que pide una cuenta del negocio para ligar a una persona (SOLO la huella; dura 15 minutos; un solo uso).
//   ec_conn_biz_links   la LIGA entre una persona (cuenta de Umbral) y UNA cuenta del negocio. Con ella la persona usa «Mensajes de clientes» desde la App 2 con los permisos que esa cuenta tenga HOY (se recalculan en cada petición).
//   ec_conn_thread_meta lo que el NEGOCIO anota de una conversación: etiqueta, a quién está asignada y si ya se resolvió. Lo comparten la Web, la App 1 y la App 2. La persona (cliente) NUNCA lo ve.
//
// Son datos del negocio y de las personas: se van con ellos (ON DELETE CASCADE) y con el Reinicio del Sistema. Esta capa no decide permisos: eso lo hace endConnectBizAccess.js en las rutas.
// ---------------------------------------------------------------------------
const cb = require('./endConnectBiz');
const cp = require('./endConnectPeople');

module.exports = function createEndConnectBizDb(db, { endPersons } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_conn_biz_codes (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            code_hash  TEXT NOT NULL UNIQUE,
            status     TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'used', 'cancelled')),
            used_by    INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            used_at    TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_biz_codes_user ON ec_conn_biz_codes(user_id, status);
        CREATE TABLE IF NOT EXISTS ec_conn_biz_links (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            UNIQUE (person_id, user_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_biz_links_user ON ec_conn_biz_links(user_id);
        CREATE INDEX IF NOT EXISTS idx_ec_conn_biz_links_client ON ec_conn_biz_links(client_id);
        CREATE TABLE IF NOT EXISTS ec_conn_thread_meta (
            thread_id        INTEGER PRIMARY KEY REFERENCES ec_conn_threads(id) ON DELETE CASCADE,
            tag              TEXT NOT NULL DEFAULT '',
            assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            resolved_at      TEXT NOT NULL DEFAULT '',
            updated_at       TEXT NOT NULL,
            updated_by       TEXT NOT NULL DEFAULT ''
        );
    `);
    const nowIso = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
    const num = (v) => Number(v) || 0;

    // ---- el código para ligar ----
    // → { code, expiresAt } o { error: 'MAX_CODES' }. `user` = { id, clientId } de la cuenta del negocio (ya validada por la ruta).
    function createCode(user, nowMs = Date.now()) {
        return db.transaction(() => {
            db.prepare("UPDATE ec_conn_biz_codes SET status = 'cancelled' WHERE user_id = ? AND status = 'open' AND expires_at <= ?").run(num(user.id), nowIso(nowMs));
            const open = db.prepare("SELECT COUNT(*) AS n FROM ec_conn_biz_codes WHERE user_id = ? AND status = 'open'").get(num(user.id)).n;
            if (open >= cb.MAX_OPEN_CODES) return { error: 'MAX_CODES' };
            const code = cb.newCode();
            db.prepare('INSERT INTO ec_conn_biz_codes (user_id, client_id, code_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(num(user.id), num(user.clientId), cb.hashCode(code), nowIso(nowMs), nowIso(nowMs + cb.CODE_TTL_MS));
            return { code, expiresAt: nowIso(nowMs + cb.CODE_TTL_MS) };
        })();
    }
    // La liga que crea la persona al escribir el código. `canLink(userId, clientId)` = la cuenta del negocio todavía puede ver la pantalla (lo decide la ruta con los permisos de HOY).
    // → { link, already } o { error: 'INVALID' | 'MAX_LINKS' }. Cualquier falla del código (no existe, vencido, usado, cancelado, la cuenta ya no sirve) contesta LO MISMO: INVALID.
    function redeem(personId, code, canLink, nowMs = Date.now()) {
        const me = num(personId);
        return db.transaction(() => {
            const row = db.prepare('SELECT * FROM ec_conn_biz_codes WHERE code_hash = ?').get(cb.hashCode(code));
            if (!row || row.status !== 'open' || row.expires_at <= nowIso(nowMs) || !canLink(row.user_id, row.client_id)) return { error: 'INVALID' };
            const have = db.prepare('SELECT * FROM ec_conn_biz_links WHERE person_id = ? AND user_id = ?').get(me, row.user_id);
            const spend = () => db.prepare("UPDATE ec_conn_biz_codes SET status = 'used', used_by = ?, used_at = ? WHERE id = ? AND status = 'open'").run(me, nowIso(nowMs), row.id);
            if (have) { spend(); return { link: have, already: true }; }
            if (db.prepare('SELECT COUNT(*) AS n FROM ec_conn_biz_links WHERE person_id = ?').get(me).n >= cb.MAX_LINKS) return { error: 'MAX_LINKS' };
            const info = db.prepare('INSERT INTO ec_conn_biz_links (person_id, client_id, user_id, created_at) VALUES (?, ?, ?, ?)').run(me, row.client_id, row.user_id, nowIso(nowMs));
            spend();
            return { link: db.prepare('SELECT * FROM ec_conn_biz_links WHERE id = ?').get(Number(info.lastInsertRowid)), already: false };
        })();
    }

    // ---- las ligas ----
    const linksOfPerson = (personId) => db.prepare('SELECT * FROM ec_conn_biz_links WHERE person_id = ? ORDER BY id').all(num(personId));
    // SOLO si la liga es de esa persona; si no, null (para ella no existe)
    const linkOf = (personId, linkId) => db.prepare('SELECT * FROM ec_conn_biz_links WHERE id = ? AND person_id = ?').get(num(linkId), num(personId)) || null;
    const removeByPerson = (personId, linkId) => db.prepare('DELETE FROM ec_conn_biz_links WHERE id = ? AND person_id = ?').run(num(linkId), num(personId)).changes > 0;
    // Lo que ve la cuenta del negocio: a qué personas dio acceso (solo «Nombre I.», nunca el celular). La administración del cliente ve y quita las de TODA su compañía; el resto, solo las suyas.
    function linksOfBusiness(user, isAdmin) {
        const rows = isAdmin ? db.prepare('SELECT l.*, u.name AS user_name FROM ec_conn_biz_links l JOIN users u ON u.id = l.user_id WHERE l.client_id = ? ORDER BY l.id').all(num(user.clientId))
            : db.prepare('SELECT l.*, u.name AS user_name FROM ec_conn_biz_links l JOIN users u ON u.id = l.user_id WHERE l.user_id = ? AND l.client_id = ? ORDER BY l.id').all(num(user.id), num(user.clientId));
        return rows.map((r) => { const p = endPersons && endPersons.getPerson ? endPersons.getPerson(r.person_id) : null; return { id: r.id, person: p ? cp.shownName(p.name) : '', account: r.user_name || '', mine: r.user_id === num(user.id), at: r.created_at }; });
    }
    function removeByBusiness(user, isAdmin, linkId) {
        const row = db.prepare('SELECT * FROM ec_conn_biz_links WHERE id = ? AND client_id = ?').get(num(linkId), num(user.clientId));
        if (!row || (!isAdmin && row.user_id !== num(user.id))) return false;
        return db.prepare('DELETE FROM ec_conn_biz_links WHERE id = ?').run(row.id).changes > 0;
    }
    const removeAllOfUser = (userId) => db.prepare('DELETE FROM ec_conn_biz_links WHERE user_id = ?').run(num(userId)).changes;

    // ---- lo que el negocio anota de cada conversación ----
    const mapMeta = (r) => ({ tag: r ? r.tag : '', assignedTo: r && r.assigned_user_id ? r.assigned_user_id : null, assignedName: r && r.assigned_name ? r.assigned_name : '', resolved: !!(r && r.resolved_at), resolvedAt: r ? r.resolved_at : '', updatedBy: r ? r.updated_by : '' });
    // Todas las de un negocio de una vez: Map(thread_id → meta). Solo conversaciones de ESE negocio.
    function metasOf(clientId) {
        const rows = db.prepare('SELECT m.*, u.name AS assigned_name FROM ec_conn_thread_meta m JOIN ec_conn_threads t ON t.id = m.thread_id LEFT JOIN users u ON u.id = m.assigned_user_id WHERE t.client_id = ?').all(num(clientId));
        return new Map(rows.map((r) => [r.thread_id, mapMeta(r)]));
    }
    const metaOf = (threadId) => mapMeta(db.prepare('SELECT m.*, u.name AS assigned_name FROM ec_conn_thread_meta m LEFT JOIN users u ON u.id = m.assigned_user_id WHERE m.thread_id = ?').get(num(threadId)));
    // Cambia solo lo que viene en `change` (tag, assignedTo, resolved). La ruta ya validó que la conversación es del negocio y que la cuenta asignada es del mismo negocio. → { meta, before }
    function setMeta(threadId, change, byName, nowMs = Date.now()) {
        const id = num(threadId);
        return db.transaction(() => {
            const before = metaOf(id);
            const cur = db.prepare('SELECT * FROM ec_conn_thread_meta WHERE thread_id = ?').get(id);
            const tag = 'tag' in change ? change.tag : (cur ? cur.tag : '');
            const assigned = 'assignedTo' in change ? change.assignedTo : (cur ? cur.assigned_user_id : null);
            const resolvedAt = 'resolved' in change ? (change.resolved ? (cur && cur.resolved_at ? cur.resolved_at : nowIso(nowMs)) : '') : (cur ? cur.resolved_at : '');
            db.prepare(`INSERT INTO ec_conn_thread_meta (thread_id, tag, assigned_user_id, resolved_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(thread_id) DO UPDATE SET tag = excluded.tag, assigned_user_id = excluded.assigned_user_id, resolved_at = excluded.resolved_at, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
                .run(id, tag, assigned, resolvedAt, nowIso(nowMs), String(byName || '').slice(0, 80));
            return { meta: metaOf(id), before };
        })();
    }
    // Una conversación resuelta que el cliente vuelve a escribir se REABRE sola (si no, nadie la vería en «Todas»)
    const reopen = (threadId) => db.prepare("UPDATE ec_conn_thread_meta SET resolved_at = '' WHERE thread_id = ? AND resolved_at <> ''").run(num(threadId)).changes > 0;
    // Las cuentas ACTIVAS de un negocio (la ruta las filtra con los permisos de hoy para «asignada a»)
    const staffOf = (clientId) => db.prepare('SELECT id, name, is_client_admin AS admin FROM users WHERE client_id = ? AND active = 1 ORDER BY name COLLATE NOCASE LIMIT 200').all(num(clientId)).map((u) => ({ id: u.id, name: u.name || '', admin: !!u.admin }));
    const userName = (userId) => { const r = db.prepare('SELECT name FROM users WHERE id = ?').get(num(userId)); return r ? r.name || '' : ''; };

    const aggregate = () => ({ links: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_biz_links').get().n, tagged: db.prepare("SELECT COUNT(*) AS n FROM ec_conn_thread_meta WHERE tag <> ''").get().n });
    return { createCode, redeem, linksOfPerson, linkOf, removeByPerson, linksOfBusiness, removeByBusiness, removeAllOfUser, metasOf, metaOf, setMeta, reopen, staffOf, userName, aggregate };
};
