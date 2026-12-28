'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS, pieza 4: las tablas y TODAS las reglas con datos. db.js lo carga con UNA línea y exporta `endSpaces`. Reglas puras y validación: endSpaces.js.
//   ec_space_spaces    el espacio: nombre, dueña, moneda (una sola) y si está activo o archivado (la única persona que sale lo archiva 30 días antes de borrarse)
//   ec_space_members   quién está (o estuvo): rol (dueña / ve y captura / solo ve), estado (activa / salió / la quitaron) y cómo quedó su nombre al salir. Una fila por persona y espacio
//   ec_space_invites   invitaciones: SOLO la huella del código (nunca el código), el celular invitado, el rol y cuándo vence (24 h); un solo uso
//   ec_space_expenses  los gastos del espacio: quién pagó, cuánto, categoría, descripción y fecha. `status` = activo o «movido a Solo yo» (queda el renglón, sin monto en los saldos)
//   ec_space_parts     quiénes participaban en cada gasto Y cuánto le tocó a cada quien (así quien entra después no paga lo anterior); la suma es SIEMPRE el total del gasto
//   ec_space_payments  pagos que alguien anota para saldar; cuentan en los saldos solo cuando la OTRA persona los confirma. La app no mueve dinero
//   ec_space_goals     metas compartidas;  ec_space_contribs  los aportes a cada meta (solo se anotan, no se mueve dinero)
//   ec_space_log       historial del espacio que ven SUS personas (quién registró, editó, saldó, salió)
//   ec_space_notices   avisos para una persona; salen SIN montos ni nombres («Tienes un aviso de Finanzas»)
// Las personas se guardan por número sin llave foránea: al borrar una cuenta se anonimiza y el espacio sigue para las demás (purgePerson). El interruptor global y los topes viven en system_state (apagado por omisión).
// ---------------------------------------------------------------------------
const es = require('./endSpaces');

const SWITCH_KEY = 'mi_space_enabled';
const MAX_SPACES_KEY = 'mi_space_max_spaces';
const MAX_MEMBERS_KEY = 'mi_space_max_members';

module.exports = function createEndSpacesDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_space_spaces (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT NOT NULL,
            owner_id    INTEGER NOT NULL,
            currency    TEXT NOT NULL DEFAULT 'MXN',
            status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
            archived_at TEXT,
            purge_at    TEXT,
            created_by  INTEGER NOT NULL,
            created_at  TEXT NOT NULL,
            updated_at  TEXT
        );
        CREATE TABLE IF NOT EXISTS ec_space_members (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id     INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            person_id    INTEGER NOT NULL,
            role         TEXT NOT NULL CHECK (role IN ('owner', 'edit', 'view')),
            status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'left', 'removed')),
            anonymous    INTEGER NOT NULL DEFAULT 0,
            display_name TEXT NOT NULL DEFAULT '',
            joined_at    TEXT NOT NULL,
            left_at      TEXT,
            UNIQUE (space_id, person_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_space_members_person ON ec_space_members(person_id, status);
        CREATE TABLE IF NOT EXISTS ec_space_invites (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id   INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            code_hash  TEXT NOT NULL UNIQUE,
            phone      TEXT NOT NULL,
            role       TEXT NOT NULL CHECK (role IN ('edit', 'view')),
            status     TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'used', 'cancelled')),
            created_by INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            used_by    INTEGER,
            used_at    TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_space_invites_space ON ec_space_invites(space_id, status);
        CREATE TABLE IF NOT EXISTS ec_space_expenses (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id     INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            uid          TEXT NOT NULL,
            created_by   INTEGER NOT NULL,
            paid_by      INTEGER NOT NULL,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            category     TEXT NOT NULL,
            note         TEXT NOT NULL DEFAULT '',
            occurred_on  TEXT NOT NULL,
            status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'moved_out')),
            created_at   TEXT NOT NULL,
            updated_at   TEXT,
            UNIQUE (space_id, uid)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_space_expenses_space ON ec_space_expenses(space_id, occurred_on, id);
        CREATE TABLE IF NOT EXISTS ec_space_parts (
            expense_id  INTEGER NOT NULL REFERENCES ec_space_expenses(id) ON DELETE CASCADE,
            person_id   INTEGER NOT NULL,
            share_cents INTEGER NOT NULL CHECK (share_cents >= 0),
            PRIMARY KEY (expense_id, person_id)
        );
        CREATE TABLE IF NOT EXISTS ec_space_payments (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id     INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            uid          TEXT NOT NULL,
            from_person  INTEGER NOT NULL,
            to_person    INTEGER NOT NULL,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled')),
            initiated_by INTEGER NOT NULL,
            created_at   TEXT NOT NULL,
            resolved_at  TEXT,
            resolved_by  INTEGER,
            UNIQUE (space_id, uid)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_space_payments_space ON ec_space_payments(space_id, status);
        CREATE TABLE IF NOT EXISTS ec_space_goals (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id     INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            name         TEXT NOT NULL,
            target_cents INTEGER NOT NULL CHECK (target_cents > 0),
            created_by   INTEGER NOT NULL,
            created_at   TEXT NOT NULL,
            updated_at   TEXT
        );
        CREATE TABLE IF NOT EXISTS ec_space_contribs (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            goal_id      INTEGER NOT NULL REFERENCES ec_space_goals(id) ON DELETE CASCADE,
            space_id     INTEGER NOT NULL,
            person_id    INTEGER NOT NULL,
            uid          TEXT NOT NULL,
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            created_at   TEXT NOT NULL,
            UNIQUE (goal_id, uid)
        );
        CREATE TABLE IF NOT EXISTS ec_space_wants (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id     INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            uid          TEXT NOT NULL,
            name         TEXT NOT NULL,
            amount_cents INTEGER,
            category     TEXT NOT NULL,
            buyer_id     INTEGER NOT NULL DEFAULT 0,
            created_by   INTEGER NOT NULL,
            created_at   TEXT NOT NULL,
            done_at      TEXT,
            expense_id   INTEGER,
            pot_id       INTEGER,
            UNIQUE (space_id, uid)
        );
        CREATE TABLE IF NOT EXISTS ec_space_pot (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id     INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            uid          TEXT NOT NULL,
            person_id    INTEGER NOT NULL,
            kind         TEXT NOT NULL CHECK (kind IN ('in', 'out')),
            amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
            category     TEXT NOT NULL DEFAULT '',
            note         TEXT NOT NULL DEFAULT '',
            occurred_on  TEXT NOT NULL,
            created_at   TEXT NOT NULL,
            UNIQUE (space_id, uid)
        );
        CREATE TABLE IF NOT EXISTS ec_space_log (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id   INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            at         TEXT NOT NULL,
            actor_id   INTEGER,
            kind       TEXT NOT NULL,
            subject_id INTEGER,
            detail     TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_space_log_space ON ec_space_log(space_id, id);
        CREATE TABLE IF NOT EXISTS ec_space_notices (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL,
            space_id   INTEGER,
            kind       TEXT NOT NULL,
            created_at TEXT NOT NULL,
            seen_at    TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_space_notices_person ON ec_space_notices(person_id, seen_at);
        CREATE TABLE IF NOT EXISTS ec_space_erasures (
            person_id    INTEGER PRIMARY KEY,
            mode         TEXT NOT NULL,
            requested_at TEXT NOT NULL,
            purge_at     TEXT NOT NULL
        );
    `);
    const stamp = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 19).replace('T', ' '); // «2026-12-12 10:30:00» en UTC, como el resto de las tablas ec_*
    const toMs = (s) => Date.parse(String(s || '').replace(' ', 'T') + 'Z');
    const iso = (s) => (s ? String(s).replace(' ', 'T') + 'Z' : '');
    const pid = (v) => Number(v) || 0;
    const tx = (fn) => db.transaction(fn)();

    // ---- el interruptor global y los topes (sin fila = de fábrica) ----
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
    const clampInt = (raw, min, max, fallback) => { const n = Number(raw); return Number.isInteger(n) && n >= min && n <= max ? n : fallback; };
    const getLimits = () => ({ maxSpaces: clampInt(readSetting(MAX_SPACES_KEY), 1, es.MAX_SPACES_CEIL, es.MAX_SPACES_DEFAULT), maxMembers: clampInt(readSetting(MAX_MEMBERS_KEY), 2, es.MAX_MEMBERS_CEIL, es.MAX_MEMBERS_DEFAULT) });
    function setLimits({ maxSpaces, maxMembers }) {
        const cur = getLimits();
        if (maxSpaces !== undefined) writeSetting(MAX_SPACES_KEY, clampInt(maxSpaces, 1, es.MAX_SPACES_CEIL, cur.maxSpaces));
        if (maxMembers !== undefined) writeSetting(MAX_MEMBERS_KEY, clampInt(maxMembers, 2, es.MAX_MEMBERS_CEIL, cur.maxMembers));
        return getLimits();
    }

    // ---- historial y avisos ----
    const logRow = (spaceId, actorId, kind, subjectId, detail) => db.prepare('INSERT INTO ec_space_log (space_id, at, actor_id, kind, subject_id, detail) VALUES (?, ?, ?, ?, ?, ?)').run(spaceId, stamp(), actorId || null, kind, subjectId || null, detail ? JSON.stringify(detail) : '');
    function notice(personId, spaceId, kind) {
        db.prepare('INSERT INTO ec_space_notices (person_id, space_id, kind, created_at) VALUES (?, ?, ?, ?)').run(pid(personId), spaceId || null, kind, stamp());
        db.prepare('DELETE FROM ec_space_notices WHERE person_id = ? AND id NOT IN (SELECT id FROM ec_space_notices WHERE person_id = ? ORDER BY id DESC LIMIT 100)').run(pid(personId), pid(personId));
    }
    const unseenCount = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_space_notices WHERE person_id = ? AND seen_at IS NULL').get(pid(personId)).n;
    const listNotices = (personId) => db.prepare('SELECT id, space_id, kind, created_at, seen_at FROM ec_space_notices WHERE person_id = ? ORDER BY id DESC LIMIT 30').all(pid(personId))
        .map((r) => ({ id: r.id, spaceId: r.space_id, kind: r.kind, createdAt: iso(r.created_at), seen: !!r.seen_at }));
    const markNoticesSeen = (personId) => db.prepare('UPDATE ec_space_notices SET seen_at = ? WHERE person_id = ? AND seen_at IS NULL').run(stamp(), pid(personId)).changes;

    // ---- espacios y personas ----
    const mapSpace = (r) => (r ? { id: r.id, name: r.name, ownerId: r.owner_id, currency: r.currency, status: r.status, archivedAt: iso(r.archived_at), purgeAt: iso(r.purge_at), createdAt: iso(r.created_at) } : null);
    const getSpaceRow = (id) => db.prepare('SELECT * FROM ec_space_spaces WHERE id = ?').get(pid(id));
    const memberRow = (spaceId, personId) => db.prepare('SELECT * FROM ec_space_members WHERE space_id = ? AND person_id = ?').get(pid(spaceId), pid(personId));
    // La persona como miembro ACTIVO de un espacio ACTIVO (para escribir y para ver); si no, nada: el espacio no existe para ella
    function activeMember(spaceId, personId) {
        const m = memberRow(spaceId, personId); const s = getSpaceRow(spaceId);
        return m && s && m.status === 'active' && s.status === 'active' ? { member: m, space: s } : null;
    }
    const activeMembers = (spaceId) => db.prepare("SELECT * FROM ec_space_members WHERE space_id = ? AND status = 'active' ORDER BY person_id").all(pid(spaceId));
    const countSpacesOfPerson = (personId) => db.prepare("SELECT COUNT(*) AS n FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND m.status = 'active' AND s.status = 'active'").get(pid(personId)).n;
    const liveName = (personId) => { const p = endPersons && endPersons.getPerson ? endPersons.getPerson(personId) : null; return p ? p.name : ''; };
    // El nombre con que otros ven a una persona: vacío si salió como «Persona que salió» o si su cuenta ya no existe
    const nameOfMember = (m) => (m.anonymous ? '' : (liveName(m.person_id) || m.display_name || ''));

    function createSpace(personId, name, currency) {
        const lim = getLimits();
        return tx(() => {
            if (countSpacesOfPerson(personId) >= lim.maxSpaces) return { error: 'SPACE_LIMIT_PERSON' };
            const now = stamp();
            const id = db.prepare('INSERT INTO ec_space_spaces (name, owner_id, currency, created_by, created_at) VALUES (?, ?, ?, ?, ?)').run(name, pid(personId), es.CURRENCIES.includes(currency) ? currency : 'MXN', pid(personId), now).lastInsertRowid;
            db.prepare("INSERT INTO ec_space_members (space_id, person_id, role, status, display_name, joined_at) VALUES (?, ?, 'owner', 'active', ?, ?)").run(id, pid(personId), liveName(personId), now);
            logRow(id, personId, 'space_created', null, { name });
            return { space: mapSpace(getSpaceRow(id)) };
        });
    }
    function renameSpace(personId, spaceId, name) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (a.member.role !== 'owner') return { error: 'OWNER_ONLY' };
        db.prepare('UPDATE ec_space_spaces SET name = ?, updated_at = ? WHERE id = ?').run(name, stamp(), a.space.id);
        logRow(a.space.id, personId, 'space_renamed', null, { name });
        return { space: mapSpace(getSpaceRow(a.space.id)) };
    }
    // Los espacios de la persona: los activos donde está, y el que ella archivó (los 30 días en que puede recuperarlo)
    function listSpaces(personId) {
        const rows = db.prepare(`SELECT s.*, m.role AS my_role, m.status AS my_status FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id
            WHERE m.person_id = ? AND ((m.status = 'active' AND s.status = 'active') OR (s.status = 'archived' AND s.owner_id = m.person_id)) ORDER BY s.status, s.id`).all(pid(personId));
        return rows.map((r) => ({ ...mapSpace(r), myRole: r.my_role, memberCount: activeMembers(r.id).length, myBalanceCents: r.status === 'active' ? (balanceMap(r.id).get(pid(personId)) || 0) : 0 }));
    }
    const countMembersAndInvites = (spaceId) => activeMembers(spaceId).length + db.prepare("SELECT COUNT(*) AS n FROM ec_space_invites WHERE space_id = ? AND status = 'open' AND expires_at > ?").get(pid(spaceId), stamp()).n;

    // ---- invitaciones: el código se muestra UNA vez; aquí solo queda su huella ----
    function createInvite(personId, spaceId, { phone, role }) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (a.member.role !== 'owner') return { error: 'OWNER_ONLY' };
        const lim = getLimits();
        return tx(() => {
            const now = stamp();
            db.prepare("UPDATE ec_space_invites SET status = 'cancelled' WHERE space_id = ? AND status = 'open' AND expires_at <= ?").run(a.space.id, now); // las vencidas se cierran
            if (countMembersAndInvites(a.space.id) >= lim.maxMembers) return { error: 'SPACE_FULL' };
            const open = db.prepare("SELECT COUNT(*) AS n FROM ec_space_invites WHERE space_id = ? AND status = 'open'").get(a.space.id).n;
            if (open >= es.MAX_OPEN_INVITES) return { error: 'TOO_MANY_INVITES' };
            const invitee = endPersons && endPersons.findByPhone ? endPersons.findByPhone(phone) : null;
            if (invitee && activeMember(a.space.id, invitee.id)) return { error: 'ALREADY_MEMBER' };
            // una invitación abierta por celular y espacio: la nueva reemplaza a la anterior (el código viejo deja de servir)
            db.prepare("UPDATE ec_space_invites SET status = 'cancelled' WHERE space_id = ? AND phone = ? AND status = 'open'").run(a.space.id, phone);
            const code = es.newCode();
            const expires = stamp(Date.now() + es.INVITE_HOURS * 3600 * 1000);
            const id = db.prepare('INSERT INTO ec_space_invites (space_id, code_hash, phone, role, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(a.space.id, es.hashCode(code), phone, role, pid(personId), now, expires).lastInsertRowid;
            logRow(a.space.id, personId, 'invite_created', null, { role });
            return { code, invite: { id, role, expiresAt: iso(expires), phoneEnd: phone.slice(-4) } };
        });
    }
    function listInvites(personId, spaceId) {
        const a = activeMember(spaceId, personId);
        if (!a || a.member.role !== 'owner') return [];
        return db.prepare("SELECT id, phone, role, expires_at FROM ec_space_invites WHERE space_id = ? AND status = 'open' AND expires_at > ? ORDER BY id DESC").all(a.space.id, stamp())
            .map((r) => ({ id: r.id, phoneEnd: r.phone.slice(-4), role: r.role, expiresAt: iso(r.expires_at) }));
    }
    function cancelInvite(personId, spaceId, inviteId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (a.member.role !== 'owner') return { error: 'OWNER_ONLY' };
        const n = db.prepare("UPDATE ec_space_invites SET status = 'cancelled' WHERE id = ? AND space_id = ? AND status = 'open'").run(pid(inviteId), a.space.id).changes;
        if (!n) return { error: 'NOT_FOUND' };
        logRow(a.space.id, personId, 'invite_cancelled', null, null);
        return { ok: true };
    }
    // Aceptar: TODO falla igual («INVITE_INVALID») si el código no existe, ya se usó, venció, se canceló o es de otro celular: nada se adivina. Los topes solo se dicen cuando el código y el celular SÍ coinciden.
    function acceptInvite(person, code) {
        const lim = getLimits();
        return tx(() => {
            const inv = db.prepare('SELECT * FROM ec_space_invites WHERE code_hash = ?').get(es.hashCode(code));
            const now = stamp();
            if (!inv || inv.status !== 'open' || inv.expires_at <= now || inv.phone !== String(person.phone || '')) return { error: 'INVITE_INVALID' };
            const space = getSpaceRow(inv.space_id);
            if (!space || space.status !== 'active') return { error: 'INVITE_INVALID' };
            const mem = memberRow(space.id, person.id);
            if (mem && mem.status === 'active') return { error: 'ALREADY_MEMBER' };
            if (activeMembers(space.id).length >= lim.maxMembers) return { error: 'SPACE_FULL' };
            if (countSpacesOfPerson(person.id) >= lim.maxSpaces) return { error: 'SPACE_LIMIT_PERSON' };
            if (mem) db.prepare("UPDATE ec_space_members SET role = ?, status = 'active', anonymous = 0, display_name = ?, joined_at = ?, left_at = NULL WHERE id = ?").run(inv.role, person.name || '', now, mem.id);
            else db.prepare("INSERT INTO ec_space_members (space_id, person_id, role, status, display_name, joined_at) VALUES (?, ?, ?, 'active', ?, ?)").run(space.id, person.id, inv.role, person.name || '', now);
            db.prepare("UPDATE ec_space_invites SET status = 'used', used_by = ?, used_at = ? WHERE id = ? AND status = 'open'").run(person.id, now, inv.id);
            logRow(space.id, person.id, 'member_joined', person.id, { role: inv.role });
            notice(space.owner_id, space.id, 'joined');
            return { spaceId: space.id };
        });
    }

    // ---- miembros ----
    function setRole(personId, spaceId, targetId, role) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (a.member.role !== 'owner') return { error: 'OWNER_ONLY' };
        if (!es.INVITE_ROLES.includes(role)) return { error: 'ROLE' };
        const t = memberRow(a.space.id, targetId);
        if (!t || t.status !== 'active' || t.role === 'owner') return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_space_members SET role = ? WHERE id = ?').run(role, t.id);
        logRow(a.space.id, personId, 'role_changed', t.person_id, { role });
        return { ok: true };
    }
    // Quitar a alguien: sale al instante; lo que registró se queda a su nombre y, si debía, la deuda queda anotada como «ya no está». Recibe un aviso.
    function removeMember(personId, spaceId, targetId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (a.member.role !== 'owner') return { error: 'OWNER_ONLY' };
        const t = memberRow(a.space.id, targetId);
        if (!t || t.status !== 'active') return { error: 'NOT_FOUND' };
        if (t.role === 'owner') return { error: 'CANNOT_REMOVE_OWNER' };
        return tx(() => {
            db.prepare("UPDATE ec_space_members SET status = 'removed', display_name = ?, left_at = ? WHERE id = ?").run(nameOfMember(t), stamp(), t.id);
            // sus pagos pendientes se cierran: ya no puede confirmarlos
            db.prepare("UPDATE ec_space_payments SET status = 'cancelled', resolved_at = ?, resolved_by = ? WHERE space_id = ? AND status = 'pending' AND (from_person = ? OR to_person = ?)").run(stamp(), pid(personId), a.space.id, t.person_id, t.person_id);
            logRow(a.space.id, personId, 'member_removed', t.person_id, null);
            notice(t.person_id, a.space.id, 'removed');
            return { ok: true };
        });
    }
    function transferOwnership(personId, spaceId, targetId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (a.member.role !== 'owner') return { error: 'OWNER_ONLY' };
        const t = memberRow(a.space.id, targetId);
        if (!t || t.status !== 'active' || t.person_id === pid(personId)) return { error: 'NOT_FOUND' };
        return tx(() => {
            db.prepare("UPDATE ec_space_members SET role = 'edit' WHERE id = ?").run(a.member.id);
            db.prepare("UPDATE ec_space_members SET role = 'owner' WHERE id = ?").run(t.id);
            db.prepare('UPDATE ec_space_spaces SET owner_id = ?, updated_at = ? WHERE id = ?').run(t.person_id, stamp(), a.space.id);
            logRow(a.space.id, personId, 'ownership_transferred', t.person_id, null);
            notice(t.person_id, a.space.id, 'ownership');
            return { ok: true };
        });
    }
    // Salir: inmediato y sin aprobación (también con deudas). mode = 'keep' (sus gastos siguen con su nombre) o 'anonymous' («Persona que salió»). Si es la dueña y quedan otras personas, antes pasa la propiedad;
    // si es la única persona, el espacio se archiva ARCHIVE_DAYS días (puede recuperarlo) y después se borra.
    function leave(personId, spaceId, mode, newOwnerId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (!es.LEAVE_MODES.includes(mode)) return { error: 'LEAVE_MODE' };
        return tx(() => {
            const others = activeMembers(a.space.id).filter((m) => m.person_id !== pid(personId));
            if (a.member.role === 'owner' && others.length) {
                const next = others.find((m) => m.person_id === pid(newOwnerId));
                if (!next) return { error: 'OWNER_MUST_TRANSFER' };
                db.prepare("UPDATE ec_space_members SET role = 'owner' WHERE id = ?").run(next.id);
                db.prepare('UPDATE ec_space_spaces SET owner_id = ?, updated_at = ? WHERE id = ?').run(next.person_id, stamp(), a.space.id);
                logRow(a.space.id, personId, 'ownership_transferred', next.person_id, null);
                notice(next.person_id, a.space.id, 'ownership');
            }
            const now = stamp();
            db.prepare("UPDATE ec_space_members SET status = 'left', anonymous = ?, display_name = ?, left_at = ?, role = CASE WHEN role = 'owner' AND ? = 0 THEN 'owner' WHEN role = 'owner' THEN 'edit' ELSE role END WHERE id = ?")
                .run(mode === 'anonymous' ? 1 : 0, mode === 'anonymous' ? '' : nameOfMember(a.member), now, others.length ? 1 : 0, a.member.id);
            db.prepare("UPDATE ec_space_payments SET status = 'cancelled', resolved_at = ?, resolved_by = ? WHERE space_id = ? AND status = 'pending' AND (from_person = ? OR to_person = ?)").run(now, pid(personId), a.space.id, pid(personId), pid(personId));
            logRow(a.space.id, personId, 'member_left', personId, { mode });
            if (!others.length) {
                db.prepare("UPDATE ec_space_spaces SET status = 'archived', archived_at = ?, purge_at = ?, updated_at = ? WHERE id = ?").run(now, stamp(Date.now() + es.ARCHIVE_DAYS * 86400000), now, a.space.id);
                logRow(a.space.id, personId, 'space_archived', null, null);
                return { ok: true, archived: true };
            }
            others.filter((m) => m.role === 'owner' || m.person_id === (a.space.owner_id === pid(personId) ? pid(newOwnerId) : a.space.owner_id)).forEach((m) => notice(m.person_id, a.space.id, 'left'));
            return { ok: true, archived: false };
        });
    }
    // Recuperar el espacio que archivó (dentro de los 30 días): vuelve a estar activo con ella dentro
    function restoreSpace(personId, spaceId) {
        const s = getSpaceRow(spaceId); const m = memberRow(spaceId, personId);
        if (!s || !m || s.status !== 'archived' || s.owner_id !== pid(personId)) return { error: 'NOT_FOUND' };
        if (toMs(s.purge_at) <= Date.now()) return { error: 'NOT_FOUND' };
        return tx(() => {
            if (countSpacesOfPerson(personId) >= getLimits().maxSpaces) return { error: 'SPACE_LIMIT_PERSON' };
            db.prepare("UPDATE ec_space_members SET status = 'active', left_at = NULL, role = 'owner' WHERE id = ?").run(m.id);
            db.prepare("UPDATE ec_space_spaces SET status = 'active', archived_at = NULL, purge_at = NULL, updated_at = ? WHERE id = ?").run(stamp(), s.id);
            logRow(s.id, personId, 'space_restored', null, null);
            return { ok: true };
        });
    }

    // ---- gastos ----
    function partsOf(expenseId) { return db.prepare('SELECT person_id, share_cents FROM ec_space_parts WHERE expense_id = ? ORDER BY person_id').all(expenseId).map((r) => ({ personId: r.person_id, shareCents: r.share_cents })); }
    function mapExpense(r, parts) {
        return r ? { id: r.id, uid: r.uid, createdBy: r.created_by, paidBy: r.paid_by, amountCents: r.amount_cents, category: r.category, note: r.note, date: r.occurred_on, status: r.status, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at), parts: parts || partsOf(r.id) } : null;
    }
    const getExpense = (spaceId, id) => mapExpense(db.prepare('SELECT * FROM ec_space_expenses WHERE space_id = ? AND id = ?').get(pid(spaceId), pid(id)));
    const findExpenseByUid = (spaceId, uid) => mapExpense(db.prepare('SELECT * FROM ec_space_expenses WHERE space_id = ? AND uid = ?').get(pid(spaceId), String(uid)));
    const canWrite = (member) => member.role === 'owner' || member.role === 'edit';
    function writeParts(expenseId, shares) {
        db.prepare('DELETE FROM ec_space_parts WHERE expense_id = ?').run(expenseId);
        const ins = db.prepare('INSERT INTO ec_space_parts (expense_id, person_id, share_cents) VALUES (?, ?, ?)');
        shares.forEach((s) => ins.run(expenseId, s.personId, s.shareCents));
    }
    // Quién participa y quién pagó, ya revisados contra las personas ACTIVAS del espacio; solo la dueña puede elegir quiénes participan (los demás: todas las personas activas)
    function resolveWho(a, f, cur) {
        const active = activeMembers(a.space.id);
        const activeIds = new Set(active.map((m) => m.person_id));
        const paidBy = f.paidBy !== undefined ? f.paidBy : (cur ? cur.paidBy : pid(a.member.person_id));
        if (!activeIds.has(paidBy)) return { error: 'PAID_BY' };
        let participants;
        if (f.participants !== undefined) {
            const everyone = active.map((m) => m.person_id).sort((x, y) => x - y);
            const same = f.participants.length === everyone.length && f.participants.every((id, i) => id === everyone[i]);
            if (!same && a.member.role !== 'owner') return { error: 'OWNER_ONLY' };
            if (!f.participants.every((id) => activeIds.has(id))) return { error: 'PARTICIPANTS' };
            participants = f.participants;
        } else participants = cur ? cur.parts.map((p) => p.personId) : active.map((m) => m.person_id);
        // al editar sin elegir de nuevo, quien ya no está sale del reparto solo si es un gasto nuevo; en una edición se conserva lo que ya tenía
        return { paidBy, participants };
    }
    // Un gasto nuevo. `force` salta el aviso de «algo parecido». Con el mismo uid de la misma persona no se duplica.
    function createExpense(personId, spaceId, f, { force = false } = {}) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        return tx(() => {
            const same = findExpenseByUid(a.space.id, f.uid);
            if (same) return same.createdBy === pid(personId) ? { expense: same, already: true } : { error: 'UID_TAKEN' };
            if (db.prepare('SELECT COUNT(*) AS n FROM ec_space_expenses WHERE space_id = ?').get(a.space.id).n >= es.MAX_EXPENSES) return { error: 'TOO_MANY_EXPENSES' };
            const who = resolveWho(a, f, null);
            if (who.error) return who;
            if (!force) {
                const near = db.prepare("SELECT * FROM ec_space_expenses WHERE space_id = ? AND status = 'active' AND amount_cents = ? ORDER BY id DESC LIMIT 20").all(a.space.id, f.amountCents).map((r) => mapExpense(r, []));
                const hit = near.find((e) => es.looksLikeDuplicate({ amountCents: f.amountCents, date: f.date, note: f.note || '', category: f.category }, e));
                if (hit) return { error: 'DUPLICATE_SUSPECT', existing: { id: hit.id, createdBy: hit.createdBy, date: hit.date, note: hit.note, category: hit.category } };
            }
            const now = stamp();
            const id = db.prepare('INSERT INTO ec_space_expenses (space_id, uid, created_by, paid_by, amount_cents, category, note, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(a.space.id, f.uid, pid(personId), who.paidBy, f.amountCents, f.category, f.note || '', f.date, now).lastInsertRowid;
            writeParts(id, es.splitShares(f.amountCents, who.participants, who.paidBy));
            logRow(a.space.id, personId, 'expense_added', null, { expenseId: id, amountCents: f.amountCents });
            return { expense: getExpense(a.space.id, id) };
        });
    }
    function updateExpense(personId, spaceId, expenseId, f) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        const cur = getExpense(a.space.id, expenseId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        if (cur.status !== 'active') return { error: 'NOT_FOUND' };
        if (cur.createdBy !== pid(personId) && a.member.role !== 'owner') return { error: 'NOT_YOURS' };
        return tx(() => {
            const who = resolveWho(a, f, cur);
            if (who.error) return who;
            const next = { amountCents: f.amountCents !== undefined ? f.amountCents : cur.amountCents, category: f.category !== undefined ? f.category : cur.category, note: f.note !== undefined ? f.note : cur.note, date: f.date !== undefined ? f.date : cur.date };
            db.prepare('UPDATE ec_space_expenses SET paid_by = ?, amount_cents = ?, category = ?, note = ?, occurred_on = ?, updated_at = ? WHERE id = ?').run(who.paidBy, next.amountCents, next.category, next.note, next.date, stamp(), cur.id);
            writeParts(cur.id, es.splitShares(next.amountCents, who.participants, who.paidBy));
            logRow(a.space.id, personId, 'expense_edited', null, { expenseId: cur.id, amountCents: next.amountCents });
            return { expense: getExpense(a.space.id, cur.id) };
        });
    }
    function deleteExpense(personId, spaceId, expenseId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        const cur = getExpense(a.space.id, expenseId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        if (cur.createdBy !== pid(personId) && a.member.role !== 'owner') return { error: 'NOT_YOURS' };
        return tx(() => {
            db.prepare('DELETE FROM ec_space_parts WHERE expense_id = ?').run(cur.id);
            db.prepare('DELETE FROM ec_space_expenses WHERE id = ?').run(cur.id);
            db.prepare('UPDATE ec_space_wants SET done_at = NULL, expense_id = NULL WHERE space_id = ? AND expense_id = ?').run(a.space.id, cur.id); // si venía de «Por comprar juntos», vuelve a estar pendiente
            logRow(a.space.id, personId, 'expense_deleted', null, { expenseId: cur.id, amountCents: cur.amountCents });
            return { ok: true };
        });
    }
    // De un espacio a «Solo yo»: solo quien lo registró, y solo si participaba. El renglón se queda visible para las demás personas (sin monto) y deja de contar en los saldos. Devuelve lo que le tocó a ella, para su gasto personal.
    function moveOut(personId, spaceId, expenseId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        const cur = getExpense(a.space.id, expenseId);
        if (!cur || cur.status !== 'active') return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        if (cur.createdBy !== pid(personId)) return { error: 'NOT_YOURS' };
        const mine = cur.parts.find((p) => p.personId === pid(personId));
        if (!mine) return { error: 'NOT_PARTICIPANT' };
        db.prepare("UPDATE ec_space_expenses SET status = 'moved_out', updated_at = ? WHERE id = ?").run(stamp(), cur.id);
        logRow(a.space.id, personId, 'expense_moved_out', null, { expenseId: cur.id });
        return { expense: getExpense(a.space.id, cur.id), myShareCents: mine.shareCents };
    }

    // ---- saldos y pagos ----
    function balanceMap(spaceId) {
        const exps = db.prepare("SELECT id, paid_by, amount_cents FROM ec_space_expenses WHERE space_id = ? AND status = 'active'").all(pid(spaceId))
            .map((r) => ({ paidBy: r.paid_by, amountCents: r.amount_cents, parts: partsOf(r.id) }));
        const pays = db.prepare("SELECT from_person, to_person, amount_cents FROM ec_space_payments WHERE space_id = ? AND status = 'confirmed'").all(pid(spaceId))
            .map((r) => ({ fromPerson: r.from_person, toPerson: r.to_person, amountCents: r.amount_cents }));
        return es.balances(exps, pays);
    }
    const mapPayment = (r) => (r ? { id: r.id, uid: r.uid, from: r.from_person, to: r.to_person, amountCents: r.amount_cents, status: r.status, initiatedBy: r.initiated_by, createdAt: iso(r.created_at), resolvedAt: iso(r.resolved_at) } : null);
    const getPayment = (spaceId, id) => mapPayment(db.prepare('SELECT * FROM ec_space_payments WHERE space_id = ? AND id = ?').get(pid(spaceId), pid(id)));
    // Anotar un pago propio: solo quien paga o quien recibe lo anota (nunca un pago entre otras dos personas) y queda PENDIENTE hasta que la OTRA persona lo confirma
    function createPayment(personId, spaceId, f) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        if (pid(personId) !== f.from && pid(personId) !== f.to) return { error: 'NOT_YOUR_PAYMENT' };
        return tx(() => {
            const same = db.prepare('SELECT * FROM ec_space_payments WHERE space_id = ? AND uid = ?').get(a.space.id, f.uid);
            if (same) return same.initiated_by === pid(personId) ? { payment: mapPayment(same), already: true } : { error: 'UID_TAKEN' };
            const other = pid(personId) === f.from ? f.to : f.from;
            const om = memberRow(a.space.id, other);
            if (!om || om.status !== 'active') return { error: 'NOT_FOUND' };
            if (!canWrite(om)) return { error: 'READ_ONLY' };
            if (db.prepare('SELECT COUNT(*) AS n FROM ec_space_payments WHERE space_id = ?').get(a.space.id).n >= es.MAX_PAYMENTS) return { error: 'TOO_MANY_PAYMENTS' };
            if (!es.paymentAllowed(balanceMap(a.space.id), f.from, f.to, f.amountCents)) return { error: 'PAYMENT_NOT_ALLOWED' };
            const id = db.prepare("INSERT INTO ec_space_payments (space_id, uid, from_person, to_person, amount_cents, initiated_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(a.space.id, f.uid, f.from, f.to, f.amountCents, pid(personId), stamp()).lastInsertRowid;
            logRow(a.space.id, personId, 'payment_marked', other, { paymentId: id, amountCents: f.amountCents });
            notice(other, a.space.id, 'payment_pending');
            return { payment: getPayment(a.space.id, id) };
        });
    }
    // Confirmar: solo la OTRA persona (no quien lo anotó). Es idempotente (confirmar dos veces no suma dos veces) y vuelve a revisar los saldos de ese momento.
    function resolvePayment(personId, spaceId, paymentId, action) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        return tx(() => {
            const cur = db.prepare('SELECT * FROM ec_space_payments WHERE space_id = ? AND id = ?').get(a.space.id, pid(paymentId));
            if (!cur || (cur.from_person !== pid(personId) && cur.to_person !== pid(personId))) return { error: 'NOT_FOUND' };
            const initiator = cur.initiated_by === pid(personId);
            if (action === 'cancel') {
                if (!initiator) return { error: 'NOT_YOURS' };
                if (cur.status === 'cancelled') return { payment: mapPayment(cur), already: true };
            } else {
                if (initiator) return { error: 'NOT_YOURS' };               // quien lo anotó no se lo confirma a sí mismo
                if (cur.status === (action === 'confirm' ? 'confirmed' : 'rejected')) return { payment: mapPayment(cur), already: true };
            }
            if (cur.status !== 'pending') return { error: 'PAYMENT_CLOSED' };
            if (action === 'confirm' && !es.paymentAllowed(balanceMap(a.space.id), cur.from_person, cur.to_person, cur.amount_cents)) return { error: 'PAYMENT_STALE' };
            const status = action === 'confirm' ? 'confirmed' : action === 'reject' ? 'rejected' : 'cancelled';
            const n = db.prepare("UPDATE ec_space_payments SET status = ?, resolved_at = ?, resolved_by = ? WHERE id = ? AND status = 'pending'").run(status, stamp(), pid(personId), cur.id).changes;
            if (!n) return { error: 'PAYMENT_CLOSED' };
            logRow(a.space.id, personId, `payment_${status}`, cur.initiated_by, { paymentId: cur.id, amountCents: cur.amount_cents });
            // el aviso «un pago espera tu confirmación» ya no aplica cuando el pago se cerró (confirmado, rechazado o cancelado)
            db.prepare("UPDATE ec_space_notices SET seen_at = ? WHERE space_id = ? AND kind = 'payment_pending' AND seen_at IS NULL AND person_id IN (?, ?)").run(stamp(), a.space.id, cur.from_person, cur.to_person);
            if (action !== 'cancel') notice(cur.initiated_by, a.space.id, action === 'confirm' ? 'payment_confirmed' : 'payment_rejected');
            return { payment: getPayment(a.space.id, cur.id) };
        });
    }

    // ---- metas compartidas ----
    const mapGoal = (r) => {
        if (!r) return null;
        const saved = db.prepare('SELECT COALESCE(SUM(amount_cents), 0) AS s FROM ec_space_contribs WHERE goal_id = ?').get(r.id).s;
        const contribs = db.prepare('SELECT id, person_id, amount_cents, created_at FROM ec_space_contribs WHERE goal_id = ? ORDER BY id DESC LIMIT 20').all(r.id).map((c) => ({ id: c.id, personId: c.person_id, amountCents: c.amount_cents, createdAt: iso(c.created_at) }));
        return { id: r.id, name: r.name, targetCents: r.target_cents, savedCents: saved, createdBy: r.created_by, createdAt: iso(r.created_at), contribs };
    };
    const getGoal = (spaceId, id) => mapGoal(db.prepare('SELECT * FROM ec_space_goals WHERE space_id = ? AND id = ?').get(pid(spaceId), pid(id)));
    const listGoals = (spaceId) => db.prepare('SELECT * FROM ec_space_goals WHERE space_id = ? ORDER BY id').all(pid(spaceId)).map(mapGoal);
    function createGoal(personId, spaceId, f) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_space_goals WHERE space_id = ?').get(a.space.id).n >= es.MAX_GOALS) return { error: 'TOO_MANY_GOALS' };
        const id = db.prepare('INSERT INTO ec_space_goals (space_id, name, target_cents, created_by, created_at) VALUES (?, ?, ?, ?, ?)').run(a.space.id, f.name, f.targetCents, pid(personId), stamp()).lastInsertRowid;
        logRow(a.space.id, personId, 'goal_added', null, { goalId: id });
        return { goal: getGoal(a.space.id, id) };
    }
    function updateGoal(personId, spaceId, goalId, f) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        const cur = getGoal(a.space.id, goalId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        if (cur.createdBy !== pid(personId) && a.member.role !== 'owner') return { error: 'NOT_YOURS' };
        db.prepare('UPDATE ec_space_goals SET name = ?, target_cents = ?, updated_at = ? WHERE id = ?').run(f.name !== undefined ? f.name : cur.name, f.targetCents !== undefined ? f.targetCents : cur.targetCents, stamp(), cur.id);
        logRow(a.space.id, personId, 'goal_edited', null, { goalId: cur.id });
        return { goal: getGoal(a.space.id, cur.id) };
    }
    function deleteGoal(personId, spaceId, goalId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        const cur = getGoal(a.space.id, goalId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        if (cur.createdBy !== pid(personId) && a.member.role !== 'owner') return { error: 'NOT_YOURS' };
        return tx(() => {
            db.prepare('DELETE FROM ec_space_contribs WHERE goal_id = ?').run(cur.id);
            db.prepare('DELETE FROM ec_space_goals WHERE id = ?').run(cur.id);
            logRow(a.space.id, personId, 'goal_deleted', null, { goalId: cur.id });
            return { ok: true };
        });
    }
    function contribute(personId, spaceId, goalId, f) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        const cur = getGoal(a.space.id, goalId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!canWrite(a.member)) return { error: 'READ_ONLY' };
        return tx(() => {
            const same = db.prepare('SELECT person_id FROM ec_space_contribs WHERE goal_id = ? AND uid = ?').get(cur.id, f.uid);
            if (same) return same.person_id === pid(personId) ? { goal: getGoal(a.space.id, cur.id), already: true } : { error: 'UID_TAKEN' };
            db.prepare('INSERT INTO ec_space_contribs (goal_id, space_id, person_id, uid, amount_cents, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(cur.id, a.space.id, pid(personId), f.uid, f.amountCents, stamp());
            logRow(a.space.id, personId, 'goal_contribution', null, { goalId: cur.id, amountCents: f.amountCents });
            return { goal: getGoal(a.space.id, cur.id) };
        });
    }
    function removeContribution(personId, spaceId, goalId, contribId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        const row = db.prepare('SELECT * FROM ec_space_contribs WHERE id = ? AND goal_id = ? AND space_id = ?').get(pid(contribId), pid(goalId), a.space.id);
        if (!row) return { error: 'NOT_FOUND' };
        if (row.person_id !== pid(personId) && a.member.role !== 'owner') return { error: 'NOT_YOURS' };
        db.prepare('DELETE FROM ec_space_contribs WHERE id = ?').run(row.id);
        logRow(a.space.id, personId, 'goal_contribution_removed', row.person_id, { goalId: row.goal_id });
        return { goal: getGoal(a.space.id, row.goal_id) };
    }

    // ---- «Por comprar juntos» y la «Cuenta compartida» (parte 6) ----
    const mapWant = (r) => ({ id: r.id, name: r.name, amountCents: r.amount_cents, category: r.category, buyer: r.buyer_id, createdBy: r.created_by, done: !!r.done_at });
    // lo pendiente primero; de lo ya comprado, lo último
    const listWants = (spaceId) => db.prepare('SELECT * FROM ec_space_wants WHERE space_id = ? AND done_at IS NULL ORDER BY id DESC').all(pid(spaceId))
        .concat(db.prepare('SELECT * FROM ec_space_wants WHERE space_id = ? AND done_at IS NOT NULL ORDER BY done_at DESC, id DESC LIMIT 8').all(pid(spaceId))).map(mapWant);
    const potBalance = (spaceId) => db.prepare("SELECT COALESCE(SUM(CASE kind WHEN 'in' THEN amount_cents ELSE -amount_cents END), 0) AS c FROM ec_space_pot WHERE space_id = ?").get(pid(spaceId)).c;
    function potOf(spaceId, personId) {
        const sums = db.prepare('SELECT kind, person_id, SUM(amount_cents) AS c FROM ec_space_pot WHERE space_id = ? GROUP BY kind, person_id').all(pid(spaceId));
        const total = (kind) => sums.filter((r) => r.kind === kind).reduce((n, r) => n + r.c, 0);
        const entries = db.prepare('SELECT * FROM ec_space_pot WHERE space_id = ? ORDER BY occurred_on DESC, id DESC LIMIT 60').all(pid(spaceId))
            .map((r) => ({ id: r.id, kind: r.kind, personId: r.person_id, amountCents: r.amount_cents, category: r.category, note: r.note, date: r.occurred_on }));
        const mine = sums.find((r) => r.kind === 'in' && r.person_id === personId);
        return { balanceCents: total('in') - total('out'), inCents: total('in'), outCents: total('out'), myInCents: mine ? mine.c : 0, byPerson: sums.filter((r) => r.kind === 'in').map((r) => ({ personId: r.person_id, cents: r.c })).sort((x, y) => y.cents - x.cents), entries };
    }
    // Lo gastado entre todos: los gastos del espacio y lo pagado desde la cuenta compartida, por categoría, por mes y por quién lo puso
    function statsOf(spaceId) {
        const id = pid(spaceId);
        const spent = "SELECT category, occurred_on, amount_cents FROM ec_space_expenses WHERE space_id = ? AND status = 'active' UNION ALL SELECT category, occurred_on, amount_cents FROM ec_space_pot WHERE space_id = ? AND kind = 'out'";
        const byCategory = db.prepare(`SELECT category, SUM(amount_cents) AS cents FROM (${spent}) GROUP BY category ORDER BY cents DESC`).all(id, id);
        const byMonth = db.prepare(`SELECT substr(occurred_on, 1, 7) AS month, SUM(amount_cents) AS cents FROM (${spent}) GROUP BY month ORDER BY month DESC LIMIT 6`).all(id, id).reverse();
        const paid = new Map();
        const add = (person, cents) => paid.set(person, (paid.get(person) || 0) + cents);
        db.prepare("SELECT paid_by AS person, SUM(amount_cents) AS cents FROM ec_space_expenses WHERE space_id = ? AND status = 'active' GROUP BY paid_by").all(id).forEach((r) => add(r.person, r.cents));
        db.prepare("SELECT person_id AS person, SUM(amount_cents) AS cents FROM ec_space_pot WHERE space_id = ? AND kind = 'in' GROUP BY person_id").all(id).forEach((r) => add(r.person, r.cents));
        return { byCategory, byMonth, byPerson: Array.from(paid, ([personId, cents]) => ({ personId, cents })).sort((x, y) => y.cents - x.cents), totalCents: byCategory.reduce((n, r) => n + r.cents, 0) };
    }
    // quien escribe en el espacio, o por qué no puede
    function writer(personId, spaceId) {
        const a = activeMember(spaceId, personId);
        if (!a) return { error: 'NOT_FOUND' };
        return canWrite(a.member) ? { a } : { error: 'READ_ONLY' };
    }
    const wantRow = (spaceId, id) => db.prepare('SELECT * FROM ec_space_wants WHERE space_id = ? AND id = ?').get(pid(spaceId), pid(id));
    const buyerOk = (spaceId, buyer) => !buyer || activeMembers(spaceId).some((m) => m.person_id === buyer);
    function createWant(personId, spaceId, f) {
        const w = writer(personId, spaceId);
        if (w.error) return w;
        const id = w.a.space.id;
        if (db.prepare('SELECT id FROM ec_space_wants WHERE space_id = ? AND uid = ?').get(id, f.uid)) return { ok: true, already: true };
        if (!buyerOk(id, f.buyer)) return { error: 'PAID_BY' };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_space_wants WHERE space_id = ?').get(id).n >= es.MAX_WANTS) return { error: 'TOO_MANY_WANTS' };
        db.prepare('INSERT INTO ec_space_wants (space_id, uid, name, amount_cents, category, buyer_id, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, f.uid, f.name, f.amountCents, f.category, f.buyer || 0, pid(personId), stamp());
        logRow(id, personId, 'want_added', null, { name: f.name });
        return { ok: true };
    }
    function updateWant(personId, spaceId, wantId, f) {
        const w = writer(personId, spaceId);
        if (w.error) return w;
        const cur = wantRow(w.a.space.id, wantId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (cur.done_at) return { error: 'WANT_DONE' };
        // «Yo la compro» lo puede tocar cualquiera que capture; cambiar lo demás, quien la puso o la dueña
        const onlyBuyer = Object.keys(f).every((k) => k === 'buyer');
        if (!onlyBuyer && cur.created_by !== pid(personId) && w.a.member.role !== 'owner') return { error: 'NOT_YOURS' };
        if (f.buyer !== undefined && !buyerOk(w.a.space.id, f.buyer)) return { error: 'PAID_BY' };
        db.prepare('UPDATE ec_space_wants SET name = ?, amount_cents = ?, category = ?, buyer_id = ? WHERE id = ?')
            .run(f.name !== undefined ? f.name : cur.name, f.amountCents !== undefined ? f.amountCents : cur.amount_cents, f.category !== undefined ? f.category : cur.category, f.buyer !== undefined ? f.buyer : cur.buyer_id, cur.id);
        return { ok: true };
    }
    function deleteWant(personId, spaceId, wantId) {
        const w = writer(personId, spaceId);
        if (w.error) return w;
        const cur = wantRow(w.a.space.id, wantId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (cur.created_by !== pid(personId) && w.a.member.role !== 'owner') return { error: 'NOT_YOURS' };
        db.prepare('DELETE FROM ec_space_wants WHERE id = ?').run(cur.id);
        return { ok: true };
    }
    // Un movimiento de la cuenta compartida (sin dejarla en negativo)
    function addPot(personId, spaceId, f) {
        const w = writer(personId, spaceId);
        if (w.error) return w;
        const id = w.a.space.id;
        return tx(() => {
            const same = db.prepare('SELECT id, person_id FROM ec_space_pot WHERE space_id = ? AND uid = ?').get(id, f.uid);
            if (same) return same.person_id === pid(personId) ? { ok: true, already: true, id: same.id } : { error: 'UID_TAKEN' };
            if (db.prepare('SELECT COUNT(*) AS n FROM ec_space_pot WHERE space_id = ?').get(id).n >= es.MAX_POT) return { error: 'TOO_MANY_POT' };
            if (f.kind === 'out' && f.amountCents > potBalance(id)) return { error: 'POT_SHORT' };
            const made = db.prepare('INSERT INTO ec_space_pot (space_id, uid, person_id, kind, amount_cents, category, note, occurred_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(id, f.uid, pid(personId), f.kind, f.amountCents, f.category, f.note, f.date, stamp()).lastInsertRowid;
            logRow(id, personId, f.kind === 'in' ? 'pot_in' : 'pot_out', null, { amountCents: f.amountCents });
            return { ok: true, id: Number(made) };
        });
    }
    function deletePot(personId, spaceId, entryId) {
        const w = writer(personId, spaceId);
        if (w.error) return w;
        const id = w.a.space.id;
        return tx(() => {
            const cur = db.prepare('SELECT * FROM ec_space_pot WHERE space_id = ? AND id = ?').get(id, pid(entryId));
            if (!cur) return { error: 'NOT_FOUND' };
            if (cur.person_id !== pid(personId) && w.a.member.role !== 'owner') return { error: 'NOT_YOURS' };
            if (cur.kind === 'in' && cur.amount_cents > potBalance(id)) return { error: 'POT_SHORT' };
            db.prepare('UPDATE ec_space_wants SET done_at = NULL, pot_id = NULL WHERE space_id = ? AND pot_id = ?').run(id, cur.id);
            db.prepare('DELETE FROM ec_space_pot WHERE id = ?').run(cur.id);
            logRow(id, personId, 'pot_deleted', null, { amountCents: cur.amount_cents });
            return { ok: true };
        });
    }
    // «Ya se compró»: lo pagué yo (queda como gasto del espacio, repartido entre todas las personas) o salió de la cuenta compartida
    function buyWant(personId, spaceId, wantId, f) {
        const w = writer(personId, spaceId);
        if (w.error) return w;
        const id = w.a.space.id;
        return tx(() => {
            const cur = wantRow(id, wantId);
            if (!cur) return { error: 'NOT_FOUND' };
            if (cur.done_at) return { error: 'WANT_DONE' };
            let expenseId = null; let potId = null;
            if (f.from === 'pot') {
                const out = addPot(personId, id, { uid: f.uid, kind: 'out', amountCents: f.amountCents, category: cur.category, note: cur.name, date: f.date });
                if (out.error) return out;
                potId = out.id;
            } else {
                const out = createExpense(personId, id, { uid: f.uid, amountCents: f.amountCents, category: cur.category, note: cur.name, date: f.date }, { force: true });
                if (out.error) return out;
                expenseId = out.expense.id;
            }
            db.prepare('UPDATE ec_space_wants SET done_at = ?, expense_id = ?, pot_id = ? WHERE id = ?').run(stamp(), expenseId, potId, cur.id);
            return { ok: true };
        });
    }

    // ---- lo que ve una persona de un espacio ----
    function detail(personId, spaceId, { limit = es.PAGE_SIZE, offset = 0 } = {}) {
        const a = activeMember(spaceId, personId);
        if (!a) return null;
        const lim = Math.min(200, Math.max(1, Number(limit) || es.PAGE_SIZE)); const off = Math.max(0, Math.min(1000000, Number(offset) || 0));
        const net = balanceMap(a.space.id);
        const rows = db.prepare('SELECT * FROM ec_space_members WHERE space_id = ? ORDER BY CASE role WHEN \'owner\' THEN 0 ELSE 1 END, person_id').all(a.space.id);
        const members = rows.filter((m) => m.status === 'active' || (net.get(m.person_id) || 0) !== 0 || m.person_id === pid(personId))
            .map((m) => ({ personId: m.person_id, name: nameOfMember(m), anonymous: !!m.anonymous, role: m.role, status: m.status, joinedAt: iso(m.joined_at), leftAt: iso(m.left_at), balanceCents: net.get(m.person_id) || 0, gone: m.status !== 'active' }));
        const total = db.prepare('SELECT COUNT(*) AS n FROM ec_space_expenses WHERE space_id = ?').get(a.space.id).n;
        const expenses = db.prepare('SELECT * FROM ec_space_expenses WHERE space_id = ? ORDER BY occurred_on DESC, id DESC LIMIT ? OFFSET ?').all(a.space.id, lim, off).map((r) => {
            const e = mapExpense(r);
            if (e.status === 'moved_out') return { id: e.id, createdBy: e.createdBy, date: e.date, note: e.note, category: e.category, status: e.status, parts: [], amountCents: 0, paidBy: e.paidBy, createdAt: e.createdAt }; // el renglón se ve, sin dinero
            const mine = e.parts.find((p) => p.personId === pid(personId));
            return { ...e, myShareCents: mine ? mine.shareCents : 0 };
        });
        const payRows = db.prepare("SELECT * FROM ec_space_payments WHERE space_id = ? ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, id DESC LIMIT 40").all(a.space.id).map(mapPayment)
            .map((p) => ({ ...p, canConfirm: p.status === 'pending' && p.initiatedBy !== pid(personId) && (p.from === pid(personId) || p.to === pid(personId)), canCancel: p.status === 'pending' && p.initiatedBy === pid(personId) }));
        return {
            space: { ...mapSpace(a.space), myRole: a.member.role, limits: getLimits() }, me: { personId: pid(personId), role: a.member.role },
            members, expenses: { items: expenses, total, limit: lim, offset: off }, suggestions: es.settle(net), payments: payRows, goals: listGoals(a.space.id),
            wants: listWants(a.space.id), pot: potOf(a.space.id, pid(personId)), stats: statsOf(a.space.id),
            invites: a.member.role === 'owner' ? listInvites(personId, a.space.id) : [],
        };
    }
    function listLog(personId, spaceId, limit = 100) {
        const m = memberRow(spaceId, personId);
        if (!m) return null; // quien alguna vez estuvo ve el historial SOLO hasta el momento en que salió (o la quitaron); quien nunca estuvo no ve nada
        const upTo = m.status !== 'active' && m.left_at ? m.left_at : '';
        const rows = db.prepare(`SELECT id, at, actor_id, kind, subject_id, detail FROM ec_space_log WHERE space_id = ?${upTo ? ' AND at <= ?' : ''} ORDER BY id DESC LIMIT ?`).all(...[pid(spaceId), ...(upTo ? [upTo] : []), Math.min(200, Math.max(1, Number(limit) || 100))]);
        const names = new Map();
        const nameFor = (id) => { if (!id) return ''; if (!names.has(id)) { const mm = memberRow(spaceId, id); names.set(id, mm ? nameOfMember(mm) : ''); } return names.get(id); };
        return rows.map((r) => { let d = {}; try { d = r.detail ? JSON.parse(r.detail) : {}; } catch { d = {}; } return { id: r.id, at: iso(r.at), kind: r.kind, actor: nameFor(r.actor_id), actorId: r.actor_id || 0, subject: nameFor(r.subject_id), subjectId: r.subject_id || 0, ...d }; });
    }
    // Lo mío de un espacio para el CSV: lo que pagué o en lo que participé. Sirve aunque ya haya salido o el servicio esté apagado (es SU dato).
    function exportRows(personId, spaceId) {
        const m = memberRow(spaceId, personId);
        if (!m) return null;
        const nameOfId = (id) => { const mm = memberRow(spaceId, id); return mm ? nameOfMember(mm) : ''; };
        return db.prepare("SELECT * FROM ec_space_expenses WHERE space_id = ? AND status = 'active' ORDER BY occurred_on, id").all(pid(spaceId)).map((r) => mapExpense(r))
            .filter((e) => e.paidBy === pid(personId) || e.parts.some((p) => p.personId === pid(personId)))
            .map((e) => ({ date: e.date, note: e.note, category: e.category, paidByName: e.paidBy === pid(personId) ? nameOfMember(m) : nameOfId(e.paidBy), amountCents: e.amountCents, myShareCents: (e.parts.find((p) => p.personId === pid(personId)) || { shareCents: 0 }).shareCents, iPaid: e.paidBy === pid(personId) }));
    }
    const memberships = (personId) => db.prepare("SELECT m.space_id AS id, s.name, m.status, s.status AS space_status FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND s.status = 'active' AND m.status = 'active' ORDER BY s.id").all(pid(personId)).map((r) => ({ id: r.id, name: r.name }));
    const memberCount = (personId) => db.prepare("SELECT COUNT(*) AS n FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND m.status = 'active' AND s.status = 'active'").get(pid(personId)).n;
    // Todos los espacios en los que la persona estuvo alguna vez (solo número y nombre): sirve para que pueda DESCARGAR lo suyo aunque el servicio esté apagado o ya haya salido
    const myAll = (personId) => db.prepare('SELECT m.space_id AS id, s.name, m.status AS my_status, s.status AS space_status FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? ORDER BY s.id').all(pid(personId)).map((r) => ({ id: r.id, name: r.name, mine: r.my_status, status: r.space_status }));
    // ¿La persona estuvo alguna vez? (para dejarla descargar su CSV con el interruptor apagado)
    const hasMembership = (personId, spaceId) => !!memberRow(spaceId, personId);

    // ---- cuenta borrada o espacios archivados que ya vencieron ----
    // Al borrar una cuenta, la persona sale de cada espacio como «Persona que salió» (la dueña pasa la propiedad a quien lleva más tiempo; si era la única, se archiva) y sus avisos se borran
    const purgePerson = db.transaction((personId) => {
        const spaces = db.prepare("SELECT s.* FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND m.status = 'active' AND s.status = 'active'").all(pid(personId));
        for (const s of spaces) {
            const others = activeMembers(s.id).filter((m) => m.person_id !== pid(personId));
            if (s.owner_id === pid(personId) && others.length) {
                const next = others.slice().sort((x, y) => (x.joined_at < y.joined_at ? -1 : x.joined_at > y.joined_at ? 1 : x.id - y.id))[0];
                db.prepare("UPDATE ec_space_members SET role = 'owner' WHERE id = ?").run(next.id);
                db.prepare('UPDATE ec_space_spaces SET owner_id = ?, updated_at = ? WHERE id = ?').run(next.person_id, stamp(), s.id);
                notice(next.person_id, s.id, 'ownership');
            }
            db.prepare("UPDATE ec_space_members SET status = 'left', anonymous = 1, display_name = '', left_at = ?, role = CASE WHEN role = 'owner' THEN 'edit' ELSE role END WHERE space_id = ? AND person_id = ?").run(stamp(), s.id, pid(personId));
            db.prepare("UPDATE ec_space_payments SET status = 'cancelled', resolved_at = ?, resolved_by = ? WHERE space_id = ? AND status = 'pending' AND (from_person = ? OR to_person = ?)").run(stamp(), pid(personId), s.id, pid(personId), pid(personId));
            logRow(s.id, null, 'member_left', pid(personId), { mode: 'anonymous', account: 'deleted' });
            if (!others.length) db.prepare("UPDATE ec_space_spaces SET status = 'archived', archived_at = ?, purge_at = ?, updated_at = ? WHERE id = ?").run(stamp(), stamp(Date.now() + es.ARCHIVE_DAYS * 86400000), stamp(), s.id);
        }
        // lo que la persona dejó en otros espacios ya salió de ella: nombre vacío en lo que alguna vez estuvo
        db.prepare("UPDATE ec_space_members SET anonymous = 1, display_name = '' WHERE person_id = ?").run(pid(personId));
        db.prepare('DELETE FROM ec_space_notices WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_space_erasures WHERE person_id = ?').run(pid(personId));
        db.prepare("UPDATE ec_space_invites SET status = 'cancelled' WHERE status = 'open' AND (created_by = ? OR phone IN (SELECT phone FROM ec_persons WHERE id = ?))").run(pid(personId), pid(personId));
        return true;
    });
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(purgePerson);
    // ---- «Borrar mis datos» de los espacios: lo registrado dentro de cada espacio se queda hasta que la persona salga y elija; al pedir el borrado sale de TODOS sus espacios (con la misma elección) y 30 días después se borra su nombre
    // de lo que dejó (queda como «Persona que salió»). Dentro de esos 30 días puede cancelar la solicitud (los espacios de los que salió solo se recuperan con una invitación nueva).
    const getErasure = (personId) => { const r = db.prepare('SELECT * FROM ec_space_erasures WHERE person_id = ?').get(pid(personId)); return r ? { mode: r.mode, requestedAt: iso(r.requested_at), purgeAt: iso(r.purge_at) } : null; };
    function requestErase(personId, mode) {
        if (!es.LEAVE_MODES.includes(mode)) return { error: 'LEAVE_MODE' };
        return tx(() => {
            const mine = db.prepare("SELECT s.id, s.owner_id FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND m.status = 'active' AND s.status = 'active' ORDER BY s.id").all(pid(personId));
            const blocking = mine.filter((s) => s.owner_id === pid(personId) && activeMembers(s.id).some((m) => m.person_id !== pid(personId))).map((s) => s.id);
            if (blocking.length) return { error: 'OWNER_MUST_TRANSFER', spaces: blocking };
            for (const s of mine) { const out = leave(personId, s.id, mode, 0); if (out.error) throw Object.assign(new Error('erase'), { code: out.error }); }
            db.prepare('INSERT OR REPLACE INTO ec_space_erasures (person_id, mode, requested_at, purge_at) VALUES (?, ?, ?, ?)').run(pid(personId), mode, stamp(), stamp(Date.now() + es.ARCHIVE_DAYS * 86400000));
            return { erasure: getErasure(personId), left: mine.length };
        });
    }
    const cancelErase = (personId) => db.prepare('DELETE FROM ec_space_erasures WHERE person_id = ?').run(pid(personId)).changes > 0;

    // Los espacios archivados que pasaron sus 30 días se borran con todo lo suyo; las invitaciones viejas también
    function sweep(nowMs = Date.now()) {
        for (const e of db.prepare('SELECT person_id FROM ec_space_erasures WHERE purge_at <= ?').all(stamp(nowMs))) {
            db.prepare("UPDATE ec_space_members SET anonymous = 1, display_name = '' WHERE person_id = ?").run(e.person_id);
            db.prepare('DELETE FROM ec_space_notices WHERE person_id = ?').run(e.person_id);
            db.prepare('DELETE FROM ec_space_erasures WHERE person_id = ?').run(e.person_id);
        }
        const due =db.prepare("SELECT id FROM ec_space_spaces WHERE status = 'archived' AND purge_at <= ?").all(stamp(nowMs));
        for (const s of due) db.prepare('DELETE FROM ec_space_spaces WHERE id = ?').run(s.id); // en cascada: miembros, invitaciones, gastos, partes, pagos, metas, historial
        db.prepare('DELETE FROM ec_space_contribs WHERE space_id NOT IN (SELECT id FROM ec_space_spaces)').run();
        db.prepare('DELETE FROM ec_space_notices WHERE space_id IS NOT NULL AND space_id NOT IN (SELECT id FROM ec_space_spaces)').run();
        db.prepare("DELETE FROM ec_space_invites WHERE status != 'open' AND created_at < ?").run(stamp(nowMs - 7 * 86400000));
        return due.length;
    }

    // ---- el agregado ANÓNIMO para el equipo de SGN: solo conteos por mes; jamás quién ni de qué espacio ----
    function aggregate() {
        const one = (sql) => db.prepare(sql).get().n;
        const total = {
            spaces: one("SELECT COUNT(*) AS n FROM ec_space_spaces WHERE status = 'active'"), people: one("SELECT COUNT(DISTINCT m.person_id) AS n FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.status = 'active' AND s.status = 'active'"),
            expenses: one('SELECT COUNT(*) AS n FROM ec_space_expenses'), payments: one("SELECT COUNT(*) AS n FROM ec_space_payments WHERE status = 'confirmed'"),
        };
        const months = new Map();
        const row = (m) => { if (!months.has(m)) months.set(m, { month: m, spaces: 0, people: 0, expenses: 0, payments: 0 }); return months.get(m); };
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_space_spaces GROUP BY m').all().forEach((r) => { row(r.m).spaces = r.n; });
        db.prepare('SELECT substr(joined_at, 1, 7) AS m, COUNT(DISTINCT person_id) AS n FROM ec_space_members GROUP BY m').all().forEach((r) => { row(r.m).people = r.n; });
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(*) AS n FROM ec_space_expenses GROUP BY m').all().forEach((r) => { row(r.m).expenses = r.n; });
        db.prepare("SELECT substr(resolved_at, 1, 7) AS m, COUNT(*) AS n FROM ec_space_payments WHERE status = 'confirmed' GROUP BY m").all().forEach((r) => { row(r.m).payments = r.n; });
        return { total, months: Array.from(months.values()).sort((a, b) => (a.month < b.month ? 1 : -1)).slice(0, 12) };
    }

    const chartsX = require('./endSpacesChartsDb')(db, { pid, listSpaces });
    // los estados del grupo (endSpacesStatementsDb.js): solo para quien está ACTIVA en ese espacio
    const statementsX = require('./endSpacesStatementsDb')(db, { pid });
    function statements(personId, spaceId, range, today) {
        const a = activeMember(spaceId, personId);
        return a ? statementsX.statements(a.space.id, range, today, activeMembers(a.space.id).map((m) => m.person_id)) : null;
    }

    return {
        tx, isEnabled, setEnabled, getLimits, setLimits, notice, unseenCount, listNotices, markNoticesSeen, createSpace, renameSpace, listSpaces, createInvite, listInvites, cancelInvite, acceptInvite, setRole, removeMember, transferOwnership, leave, restoreSpace,
        createWant, updateWant, deleteWant, addPot, deletePot, buyWant,
        createExpense, updateExpense, deleteExpense, moveOut, createPayment, resolvePayment, createGoal, updateGoal, deleteGoal, contribute, removeContribution, detail, listLog, exportRows, memberships, memberCount, hasMembership, myAll, purgePerson, sweep, aggregate, getErasure, requestErase, cancelErase,
        // para las pruebas y para el chat de Conecta (lote 2): quién sigue dentro del espacio y con qué nombre lo ven los demás
        balanceMap, getExpense, getPayment, activeMember, activeMembers, nameOfMember,
        // GRÁFICOS DE INICIO (2026-12-22, solo lectura, sin tablas): la lectura única que dibuja «Mis espacios» vive en endSpacesChartsDb.js
        overview: chartsX.overview, statements,
    };
};
