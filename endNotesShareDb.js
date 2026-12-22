'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS, PIEZA 3 (compartir, Daniel 2026-12-19): TODAS las reglas con datos de compartir una nota o una categoría. db.js lo carga con UNA línea y exporta `endNotesShare`.
// Las tablas (ec_note_shares, ec_note_invites, ec_note_log, ec_note_notices, ec_note_mutes) se crean en endNotesDb.js; los permisos y la validación son puros (endNotesShare.js).
//   · Quién ve qué: la dueña de la nota (siempre) + quien tenga una fila en ec_note_shares de ESA nota o de SU categoría (la categoría de la dueña). Si la dueña cambia la nota a otra categoría, la de la categoría deja de verla.
//   · Cómo se entra: (a) por la lista de las personas que comparten un espacio activo con la dueña (entra al instante, con un aviso) o (b) por un código de un solo uso y 24 h ligado al celular invitado (solo se guarda su huella).
//   · Avisos (campana y teléfono): dicen QUÉ pasó y quién, NUNCA copian el texto de la nota. Varios cambios seguidos de la misma persona se juntan en uno mientras no se haya visto. Cada quien puede silenciar una nota.
//   · El interruptor global «Compartir notas» (system_state `mi_notes_share_enabled`) viene APAGADO: sin él nadie ve notas ajenas y ninguna ruta de compartir contesta (las notas propias siguen igual).
//   · Lo que escribe quien edita se guarda con su nombre en el historial de la nota (ec_note_log): cada persona ve quién cambió qué. Si dos personas guardan el texto a la vez gana la última, y la respuesta lo dice.
// ---------------------------------------------------------------------------
const en = require('./endNotes');
const sh = require('./endNotesShare');

const SHARE_KEY = 'mi_notes_share_enabled';

module.exports = function createEndNotesShareDb(db, { endPersons, endNotes }) {
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
    const pid = (v) => Number(v) || 0;
    const tx = (fn) => db.transaction(fn)();
    const person = (id) => (endPersons && endPersons.getPerson ? endPersons.getPerson(id) : null);
    const nameOf = (id) => { const p = id ? person(id) : null; return p ? p.name || '' : ''; };
    const fold = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

    // ---- el interruptor global (sin fila = apagado de fábrica) ----
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const isEnabled = () => readSetting(SHARE_KEY) === '1';
    function setEnabled(on) { db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(SHARE_KEY, on ? '1' : '0'); return isEnabled(); }

    // ---- quién puede qué en una nota ----
    const noteRow = (id) => db.prepare('SELECT * FROM ec_notes WHERE id = ?').get(sh.readId(id));
    const catRow = (id) => db.prepare('SELECT * FROM ec_note_cats WHERE id = ?').get(sh.readId(id));
    // → { role: 'owner'|'edit'|'view', via: 'owner'|'note'|'cat', note } o null (la nota no existe para esa persona)
    function accessOf(personId, noteId) {
        const n = noteRow(noteId); if (!n) return null;
        if (n.person_id === pid(personId)) return { role: 'owner', via: 'owner', note: n };
        const rows = db.prepare("SELECT scope, role FROM ec_note_shares WHERE person_id = ? AND ((scope = 'note' AND note_id = ?) OR (scope = 'cat' AND cat_id = ? AND owner_id = ?))").all(pid(personId), n.id, n.cat_id || 0, n.person_id);
        if (!rows.length) return null;
        const role = rows.reduce((acc, r) => sh.best(acc, r.role), 'view');
        return { role, via: rows.some((r) => r.scope === 'note') ? 'note' : 'cat', note: n };
    }
    // Todas las personas con acceso a una nota (la dueña no cuenta aquí): [{ personId, role, via }]
    function peopleOf(note) {
        const rows = db.prepare("SELECT person_id, scope, role FROM ec_note_shares WHERE (scope = 'note' AND note_id = ?) OR (scope = 'cat' AND cat_id = ? AND owner_id = ?)").all(note.id, note.cat_id || 0, note.person_id);
        const map = new Map();
        rows.forEach((r) => { const cur = map.get(r.person_id); map.set(r.person_id, { personId: r.person_id, role: cur ? sh.best(cur.role, r.role) : r.role, via: cur && cur.via === 'note' ? 'note' : r.scope }); });
        return Array.from(map.values());
    }

    // ---- historial y avisos ----
    const logRow = (noteId, actorId, kind, subjectId, detail) => db.prepare('INSERT INTO ec_note_log (note_id, at, actor_id, kind, subject_id, detail) VALUES (?, ?, ?, ?, ?, ?)').run(noteId, nowIso(), actorId || null, kind, subjectId || null, detail ? JSON.stringify(detail) : '');
    const isMuted = (personId, noteId) => !!db.prepare('SELECT 1 FROM ec_note_mutes WHERE person_id = ? AND note_id = ?').get(pid(personId), noteId);
    // Un aviso para UNA persona. Varios seguidos de lo mismo (misma nota, mismo tipo, misma persona que lo hizo) se juntan en uno mientras no se haya visto.
    function notice(personId, noteId, kind, actorId, count, catId) {
        if (!personId || personId === actorId) return;
        const now = nowIso(); const since = iso(Date.now() - sh.COALESCE_MIN * 60000);
        if (kind === 'items' || kind === 'edited') {
            const cur = db.prepare('SELECT id FROM ec_note_notices WHERE person_id = ? AND note_id = ? AND kind = ? AND actor_id IS ? AND seen_at IS NULL AND updated_at >= ? ORDER BY id DESC LIMIT 1').get(pid(personId), noteId || null, kind, actorId || null, since);
            if (cur) { db.prepare('UPDATE ec_note_notices SET cnt = cnt + ?, updated_at = ? WHERE id = ?').run(Math.max(1, count || 1), now, cur.id); return; }
        }
        db.prepare('INSERT INTO ec_note_notices (person_id, note_id, cat_id, kind, actor_id, cnt, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(pid(personId), noteId || null, catId || null, kind, actorId || null, Math.max(1, count || 1), now, now);
        db.prepare('DELETE FROM ec_note_notices WHERE person_id = ? AND id NOT IN (SELECT id FROM ec_note_notices WHERE person_id = ? ORDER BY id DESC LIMIT 100)').run(pid(personId), pid(personId));
    }
    // Avisar a todas las personas de una nota (la dueña y con quienes se comparte) menos a quien lo hizo y a quien la silenció
    function notifyAll(note, actorId, kind, count) {
        const targets = new Set([note.person_id, ...peopleOf(note).map((p) => p.personId)]);
        targets.delete(pid(actorId));
        targets.forEach((id) => { if (!isMuted(id, note.id)) notice(id, note.id, kind, actorId, count); });
    }

    // ---- personas con quienes se puede compartir: las de sus espacios activos ----
    function contacts(personId, q, limit = 30) {
        let ids = [];
        try {
            ids = db.prepare(`SELECT DISTINCT m2.person_id AS id FROM ec_space_members m1 JOIN ec_space_members m2 ON m2.space_id = m1.space_id JOIN ec_space_spaces s ON s.id = m1.space_id
                WHERE m1.person_id = ? AND m1.status = 'active' AND m2.status = 'active' AND s.status = 'active' AND m2.person_id <> ?`).all(pid(personId), pid(personId)).map((r) => r.id);
        } catch (e) { ids = []; } // sin la tabla de Espacios no hay contactos
        const term = fold(q);
        return ids.map((id) => ({ personId: id, name: nameOf(id) })).filter((c) => c.name && (!term || fold(c.name).includes(term))).sort((a, b) => a.name.localeCompare(b.name)).slice(0, limit);
    }
    const isContact = (personId, otherId) => contacts(personId, '', 500).some((c) => c.personId === pid(otherId));

    // ---- el objetivo de compartir: una nota o una categoría de la dueña ----
    function targetOf(ownerId, { scope, noteId, catId }) {
        if (scope === 'note') { const n = noteRow(noteId); return n && n.person_id === pid(ownerId) ? { scope, note: n, noteId: n.id, catId: null } : null; }
        const c = catRow(catId); return c && c.person_id === pid(ownerId) ? { scope: 'cat', cat: c, noteId: null, catId: c.id } : null;
    }
    // Un renglón de «quién ve esto» para la dueña
    const shareLine = (r) => ({ id: r.id, personId: r.person_id, name: nameOf(r.person_id), role: r.role, via: r.scope, since: r.created_at });
    // Los accesos de una nota o categoría + las invitaciones abiertas. Solo la dueña los ve.
    function listAccess(ownerId, t) {
        const target = targetOf(ownerId, t); if (!target) return { error: 'NOT_FOUND' };
        const where = target.scope === 'note' ? "scope = 'note' AND note_id = ?" : "scope = 'cat' AND cat_id = ?";
        const own = db.prepare(`SELECT * FROM ec_note_shares WHERE ${where} ORDER BY id`).all(target.scope === 'note' ? target.noteId : target.catId).map(shareLine);
        let inherited = [];
        if (target.scope === 'note' && target.note.cat_id) inherited = db.prepare("SELECT * FROM ec_note_shares WHERE scope = 'cat' AND cat_id = ? ORDER BY id").all(target.note.cat_id).map(shareLine); // los de su categoría
        const ihave = new Set(own.map((x) => x.personId));
        const invWhere = target.scope === 'note' ? 'note_id = ?' : 'cat_id = ?';
        const invites = db.prepare(`SELECT id, phone, role, expires_at FROM ec_note_invites WHERE owner_id = ? AND status = 'open' AND expires_at > ? AND ${invWhere} ORDER BY id DESC`).all(pid(ownerId), nowIso(), target.scope === 'note' ? target.noteId : target.catId)
            .map((r) => ({ id: r.id, phoneEnd: r.phone.slice(-4), role: r.role, expiresAt: r.expires_at }));
        return { people: [...own, ...inherited.filter((x) => !ihave.has(x.personId))], invites };
    }
    const peopleCount = (target) => (target.scope === 'note'
        ? db.prepare("SELECT COUNT(DISTINCT person_id) AS n FROM (SELECT person_id FROM ec_note_shares WHERE scope = 'note' AND note_id = ? UNION SELECT person_id FROM ec_note_shares WHERE scope = 'cat' AND cat_id = ?)").get(target.noteId, target.note.cat_id || 0).n
        : db.prepare("SELECT COUNT(*) AS n FROM ec_note_shares WHERE scope = 'cat' AND cat_id = ?").get(target.catId).n);
    const openInvites = (ownerId) => db.prepare("SELECT COUNT(*) AS n FROM ec_note_invites WHERE owner_id = ? AND status = 'open' AND expires_at > ?").get(pid(ownerId), nowIso()).n;

    // Compartir con una persona de sus espacios: entra al instante. Si ya tenía acceso a ESO, solo cambia el rol.
    function shareWithPerson(ownerId, t, { personId, role }, canReceive) {
        const target = targetOf(ownerId, t); if (!target) return { error: 'NOT_FOUND' };
        if (pid(personId) === pid(ownerId)) return { error: 'SELF' };
        if (!person(personId) || !isContact(ownerId, personId)) return { error: 'NOT_A_CONTACT' };
        if (canReceive && !canReceive(personId)) return { error: 'RECIPIENT_NO_SERVICE' };
        return tx(() => {
            const q = target.scope === 'note' ? "scope = 'note' AND note_id = ? AND person_id = ?" : "scope = 'cat' AND cat_id = ? AND person_id = ?";
            const cur = db.prepare(`SELECT * FROM ec_note_shares WHERE ${q}`).get(target.scope === 'note' ? target.noteId : target.catId, pid(personId));
            if (cur) {
                if (cur.role !== role) { db.prepare('UPDATE ec_note_shares SET role = ? WHERE id = ?').run(role, cur.id); afterRole(target, ownerId, personId, role); }
                return { shared: shareLine(db.prepare('SELECT * FROM ec_note_shares WHERE id = ?').get(cur.id)), existing: true };
            }
            if (peopleCount(target) >= sh.MAX_PEOPLE) return { error: 'PEOPLE_LIMIT' };
            const info = db.prepare('INSERT INTO ec_note_shares (owner_id, scope, note_id, cat_id, person_id, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(pid(ownerId), target.scope, target.noteId, target.catId, pid(personId), role, nowIso());
            afterShare(target, ownerId, personId, role);
            return { shared: shareLine(db.prepare('SELECT * FROM ec_note_shares WHERE id = ?').get(info.lastInsertRowid)) };
        });
    }
    // el historial (de cada nota alcanzada) y el aviso a quien recibe
    function notesOfTarget(target) { return target.scope === 'note' ? [target.note] : db.prepare('SELECT * FROM ec_notes WHERE cat_id = ? AND person_id = ?').all(target.catId, target.cat.person_id); }
    function afterShare(target, ownerId, personId, role) {
        const notes = notesOfTarget(target);
        notes.forEach((n) => logRow(n.id, ownerId, 'shared', personId, { role, scope: target.scope }));
        notice(pid(personId), target.scope === 'note' ? target.noteId : null, 'shared', ownerId, 1, target.scope === 'cat' ? target.catId : null);
    }
    function afterRole(target, ownerId, personId, role) {
        notesOfTarget(target).forEach((n) => logRow(n.id, ownerId, 'role', personId, { role, scope: target.scope }));
        notice(pid(personId), target.scope === 'note' ? target.noteId : null, 'role', ownerId, 1, target.scope === 'cat' ? target.catId : null);
    }

    // ---- invitaciones por código ----
    function createInvite(ownerId, t, { phone, role }) {
        const target = targetOf(ownerId, t); if (!target) return { error: 'NOT_FOUND' };
        return tx(() => {
            const now = nowIso();
            db.prepare("UPDATE ec_note_invites SET status = 'cancelled' WHERE owner_id = ? AND status = 'open' AND expires_at <= ?").run(pid(ownerId), now); // las vencidas se cierran
            if (openInvites(ownerId) >= sh.MAX_OPEN_INVITES) return { error: 'TOO_MANY_INVITES' };
            const invitee = endPersons && endPersons.findByPhone ? endPersons.findByPhone(phone) : null;
            if (invitee && invitee.id === pid(ownerId)) return { error: 'SELF' };
            if (invitee && target.scope === 'note') { const a = accessOf(invitee.id, target.noteId); if (a) return { error: 'ALREADY_SHARED' }; }
            if (invitee && target.scope === 'cat' && db.prepare("SELECT 1 FROM ec_note_shares WHERE scope = 'cat' AND cat_id = ? AND person_id = ?").get(target.catId, invitee.id)) return { error: 'ALREADY_SHARED' };
            if (peopleCount(target) + db.prepare(`SELECT COUNT(*) AS n FROM ec_note_invites WHERE owner_id = ? AND status = 'open' AND expires_at > ? AND ${target.scope === 'note' ? 'note_id' : 'cat_id'} = ?`).get(pid(ownerId), now, target.scope === 'note' ? target.noteId : target.catId).n >= sh.MAX_PEOPLE) return { error: 'PEOPLE_LIMIT' };
            // una invitación abierta por celular y por lo compartido: la nueva reemplaza a la anterior (el código viejo deja de servir)
            db.prepare(`UPDATE ec_note_invites SET status = 'cancelled' WHERE owner_id = ? AND phone = ? AND status = 'open' AND ${target.scope === 'note' ? 'note_id' : 'cat_id'} = ?`).run(pid(ownerId), phone, target.scope === 'note' ? target.noteId : target.catId);
            const code = sh.newCode();
            const expires = iso(Date.now() + sh.INVITE_HOURS * 3600 * 1000);
            const id = db.prepare('INSERT INTO ec_note_invites (owner_id, scope, note_id, cat_id, code_hash, phone, role, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(pid(ownerId), target.scope, target.noteId, target.catId, sh.hashCode(code), phone, role, now, expires).lastInsertRowid;
            notesOfTarget(target).slice(0, 1).forEach((n) => logRow(n.id, ownerId, 'invite', null, { role, scope: target.scope }));
            return { code, invite: { id, role, expiresAt: expires, phoneEnd: phone.slice(-4) } };
        });
    }
    function cancelInvite(ownerId, inviteId) {
        const n = db.prepare("UPDATE ec_note_invites SET status = 'cancelled' WHERE id = ? AND owner_id = ? AND status = 'open'").run(sh.readId(inviteId), pid(ownerId)).changes;
        return n ? { ok: true } : { error: 'NOT_FOUND' };
    }
    // Aceptar: TODO falla igual («INVITE_INVALID») si el código no existe, ya se usó, venció, se canceló, es de otro celular o lo compartido ya no existe: nada se adivina
    function acceptInvite(me, code) {
        return tx(() => {
            const inv = db.prepare('SELECT * FROM ec_note_invites WHERE code_hash = ?').get(sh.hashCode(code));
            const now = nowIso();
            if (!inv || inv.status !== 'open' || inv.expires_at <= now || inv.phone !== String(me.phone || '') || inv.owner_id === me.id) return { error: 'INVITE_INVALID' };
            const target = targetOf(inv.owner_id, { scope: inv.scope, noteId: inv.note_id, catId: inv.cat_id });
            if (!target) return { error: 'INVITE_INVALID' };
            const have = db.prepare(`SELECT id FROM ec_note_shares WHERE ${inv.scope === 'note' ? "scope = 'note' AND note_id" : "scope = 'cat' AND cat_id"} = ? AND person_id = ?`).get(inv.scope === 'note' ? inv.note_id : inv.cat_id, me.id);
            if (have) { db.prepare("UPDATE ec_note_invites SET status = 'used', used_by = ?, used_at = ? WHERE id = ?").run(me.id, now, inv.id); return { error: 'ALREADY_SHARED' }; }
            if (peopleCount(target) >= sh.MAX_PEOPLE) return { error: 'PEOPLE_LIMIT' };
            db.prepare('INSERT INTO ec_note_shares (owner_id, scope, note_id, cat_id, person_id, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(inv.owner_id, inv.scope, inv.note_id, inv.cat_id, me.id, inv.role, now);
            db.prepare("UPDATE ec_note_invites SET status = 'used', used_by = ?, used_at = ? WHERE id = ? AND status = 'open'").run(me.id, now, inv.id);
            notesOfTarget(target).forEach((n) => logRow(n.id, me.id, 'joined', me.id, { role: inv.role, scope: inv.scope }));
            const firstNote = target.scope === 'note' ? target.noteId : (notesOfTarget(target)[0] || {}).id || null;
            notice(inv.owner_id, firstNote, 'joined', me.id, 1);
            return { scope: inv.scope, noteId: inv.note_id || 0, catId: inv.cat_id || 0, role: inv.role };
        });
    }

    // ---- cambiar el rol de alguien o quitarlo (solo la dueña) ----
    function shareRow(ownerId, shareId) { return db.prepare('SELECT * FROM ec_note_shares WHERE id = ? AND owner_id = ?').get(sh.readId(shareId), pid(ownerId)); }
    const targetOfShare = (row) => targetOf(row.owner_id, { scope: row.scope, noteId: row.note_id, catId: row.cat_id });
    function setRole(ownerId, shareId, role) {
        const row = shareRow(ownerId, shareId); if (!row) return { error: 'NOT_FOUND' };
        if (!sh.SHARE_ROLES.includes(role)) return { error: 'ROLE' };
        if (row.role !== role) { db.prepare('UPDATE ec_note_shares SET role = ? WHERE id = ?').run(role, row.id); const t = targetOfShare(row); if (t) afterRole(t, ownerId, row.person_id, role); }
        return { shared: shareLine(db.prepare('SELECT * FROM ec_note_shares WHERE id = ?').get(row.id)) };
    }
    function removeShare(ownerId, shareId) {
        const row = shareRow(ownerId, shareId); if (!row) return { error: 'NOT_FOUND' };
        const t = targetOfShare(row);
        tx(() => {
            db.prepare('DELETE FROM ec_note_shares WHERE id = ?').run(row.id);
            if (t) notesOfTarget(t).forEach((n) => logRow(n.id, ownerId, 'unshared', row.person_id, { scope: row.scope }));
            notice(row.person_id, row.note_id, 'removed', ownerId, 1, row.cat_id);
        });
        return { ok: true };
    }
    // Salirse de una nota: quita TODO lo que le daba acceso (la de la nota y la de su categoría). Dice si se salió también de una categoría.
    function leave(personId, noteId) {
        const a = accessOf(personId, noteId); if (!a || a.role === 'owner') return { error: 'NOT_FOUND' };
        const n = a.note; let leftCat = false;
        tx(() => {
            db.prepare("DELETE FROM ec_note_shares WHERE person_id = ? AND scope = 'note' AND note_id = ?").run(pid(personId), n.id);
            if (n.cat_id) leftCat = db.prepare("DELETE FROM ec_note_shares WHERE person_id = ? AND scope = 'cat' AND cat_id = ? AND owner_id = ?").run(pid(personId), n.cat_id, n.person_id).changes > 0;
            db.prepare('DELETE FROM ec_note_mutes WHERE person_id = ? AND note_id = ?').run(pid(personId), n.id);
            logRow(n.id, personId, 'left', personId, { cat: leftCat });
            if (!isMuted(n.person_id, n.id)) notice(n.person_id, n.id, 'left', personId, 1);
        });
        return { ok: true, leftCat };
    }
    // La dueña va a borrar una nota o una categoría: las personas con acceso reciben el aviso (después ya no hay nota que mirar)
    function noteDeleting(ownerId, noteId) {
        const n = noteRow(noteId); if (!n || n.person_id !== pid(ownerId)) return;
        peopleOf(n).forEach((p) => { if (!isMuted(p.personId, n.id)) notice(p.personId, null, 'removed', ownerId, 1); });
    }
    function catDeleting(ownerId, catId) {
        const c = catRow(catId); if (!c || c.person_id !== pid(ownerId)) return;
        db.prepare("SELECT person_id FROM ec_note_shares WHERE scope = 'cat' AND cat_id = ?").all(c.id).forEach((r) => notice(r.person_id, null, 'removed', ownerId, 1));
    }

    // ---- lo que ve la persona con quien se comparte ----
    const SHARED_FROM = `FROM ec_notes n WHERE n.person_id <> ? AND (
        EXISTS (SELECT 1 FROM ec_note_shares s WHERE s.person_id = ? AND s.scope = 'note' AND s.note_id = n.id)
        OR EXISTS (SELECT 1 FROM ec_note_shares s WHERE s.person_id = ? AND s.scope = 'cat' AND s.cat_id = n.cat_id AND s.owner_id = n.person_id))`;
    function listShared(personId, { q = '', limit = en.PAGE_SIZE_DEFAULT, offset = 0 } = {}) {
        const me = pid(personId); const args = [me, me, me]; let where = '';
        const search = en.readSearch(q);
        if (search) { const like = `%${en.likeEscape(search)}%`; where = " AND (n.title LIKE ? ESCAPE '\\' OR n.body LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM ec_note_items i WHERE i.note_id = n.id AND i.text LIKE ? ESCAPE '\\'))"; args.push(like, like, like); }
        const lim = Math.min(en.PAGE_SIZE_MAX, Math.max(1, Number(limit) || en.PAGE_SIZE_DEFAULT)); const off = Math.max(0, Number(offset) || 0);
        const total = db.prepare(`SELECT COUNT(*) AS n ${SHARED_FROM}${where}`).get(...args).n;
        const rows = db.prepare(`SELECT n.*, (SELECT COUNT(*) FROM ec_note_items i WHERE i.note_id = n.id) AS items_total, (SELECT COUNT(*) FROM ec_note_items i WHERE i.note_id = n.id AND i.done = 1) AS items_done ${SHARED_FROM}${where} ORDER BY n.updated_at DESC, n.id DESC LIMIT ? OFFSET ?`).all(...args, lim, off);
        return {
            total, limit: lim, offset: off,
            notes: rows.map((r) => {
                const a = accessOf(me, r.id); const cat = r.cat_id ? catRow(r.cat_id) : null;
                return { id: r.id, uid: r.uid, title: r.title, snippet: en.snippet(r.body), itemsTotal: r.items_total, itemsDone: r.items_done, kind: r.kind, status: r.status, priority: r.priority, startOn: r.start_on, endOn: r.end_on, startTime: r.start_time, place: r.place,
                    progress: en.progressOf(r.items_total, r.items_done, r.status), updatedAt: r.updated_at, ownerName: nameOf(r.person_id), role: a ? a.role : 'view', via: a ? a.via : 'note', catName: a && a.via === 'cat' && cat ? cat.name : '', catColor: a && a.via === 'cat' && cat ? cat.color : '', muted: isMuted(me, r.id) };
            }),
        };
    }
    const countShared = (personId) => db.prepare(`SELECT COUNT(*) AS n ${SHARED_FROM}`).get(pid(personId), pid(personId), pid(personId)).n;
    // Una nota compartida completa + qué puede hacer esta persona con ella
    function getShared(personId, noteId) {
        const a = accessOf(personId, noteId); if (!a || a.role === 'owner') return null;
        const note = endNotes.getNote(a.note.person_id, a.note.id); if (!note) return null;
        const row = noteRow(a.note.id);
        const cat = a.via === 'cat' && a.note.cat_id ? catRow(a.note.cat_id) : null;
        const people = [{ name: nameOf(a.note.person_id), role: 'owner', me: false }, ...peopleOf(row).map((p) => ({ name: nameOf(p.personId), role: p.role, me: p.personId === pid(personId) }))];
        return { ...note, pinned: false, catId: 0, importance: null, access: { role: a.role, via: a.via, ownerName: nameOf(a.note.person_id), catName: cat ? cat.name : '', can: sh.CAN[a.role], muted: isMuted(personId, a.note.id), updatedByName: nameOf(row.updated_by || row.person_id), people, doneBy: doneByNames(row) } };
    }
    // Para la dueña: con cuántas personas está compartida y si ella la silenció (su nota abierta)
    function ownerInfo(ownerId, noteId) {
        const n = noteRow(noteId); if (!n || n.person_id !== pid(ownerId)) return null;
        const t = { scope: 'note', note: n, noteId: n.id, catId: null };
        return { sharedWith: peopleCount(t), muted: isMuted(ownerId, n.id), doneBy: doneByNames(n), catShared: n.cat_id ? db.prepare("SELECT COUNT(*) AS n FROM ec_note_shares WHERE scope = 'cat' AND cat_id = ?").get(n.cat_id).n : 0 };
    }

    // Lo que cambió (comparando la nota de antes y la de después) queda en el historial y avisa a las demás personas de la nota. Lo usan quien edita y la dueña cuando cambia SU nota compartida.
    function recordEdit(actorId, noteRowNow, before, after, statusChanged) {
        const marked = after.items.filter((i) => i.done && !before.items.find((b) => b.id === i.id && b.done)).length;
        const otherChange = ['title', 'body', 'kind', 'status', 'priority', 'startOn', 'endOn', 'startTime', 'place'].some((k) => after[k] !== before[k])
            || after.items.length !== before.items.length || after.items.some((i) => { const b = before.items.find((x) => x.id === i.id); return !b || b.text !== i.text; });
        tx(() => {
            if (otherChange) { logRow(noteRowNow.id, actorId, 'edited', null, statusChanged ? { status: after.status } : null); notifyAll(noteRowNow, actorId, 'edited', 1); }
            if (marked) { logRow(noteRowNow.id, actorId, 'items', null, { n: marked }); notifyAll(noteRowNow, actorId, 'items', marked); }
        });
    }
    // La dueña cambió su propia nota (editor, estado, casillas): si está compartida, las demás personas se enteran
    function afterOwnerEdit(ownerId, before, after) {
        if (!before || !after) return;
        const n = noteRow(after.id); if (!n || n.person_id !== pid(ownerId)) return;
        recordEdit(ownerId, n, before, after, after.status !== before.status);
    }
    function afterOwnerToggle(ownerId, noteId, done) {
        const n = noteRow(noteId); if (!n || n.person_id !== pid(ownerId) || !done) return;
        tx(() => { logRow(n.id, ownerId, 'items', null, { n: 1 }); notifyAll(n, ownerId, 'items', 1); });
    }
    // Quién marcó cada casilla (solo las que marcó otra persona que no es la dueña): { itemId: nombre }
    function doneByNames(note) {
        const out = {};
        db.prepare('SELECT id, done_by FROM ec_note_items WHERE note_id = ? AND done = 1 AND done_by IS NOT NULL').all(note.id).forEach((r) => { if (r.done_by !== note.person_id) out[r.id] = nameOf(r.done_by); });
        return out;
    }

    // Escribir en una nota compartida. `base` = lo que la pantalla tenía (updatedAt y el último número de casilla que conocía) para no borrar lo que otra persona agregó mientras tanto.
    function updateShared(personId, noteId, fields, base) {
        const a = accessOf(personId, noteId); if (!a || a.role === 'owner') return { error: 'NOT_FOUND' };
        if (!sh.can(a.role, 'write')) return { error: 'READ_ONLY' };
        const picked = sh.pickEditorFields(fields);
        if (!Object.keys(picked).length) return { error: 'NOTHING' };
        const before = endNotes.getNote(a.note.person_id, a.note.id);
        const known = Number(base && base.knownItemMax) || 0;
        if (picked.items !== undefined && known) {
            const sent = new Set(picked.items.filter((i) => i.id).map((i) => i.id));
            before.items.filter((i) => i.id > known && !sent.has(i.id)).forEach((i) => picked.items.push({ id: i.id, text: i.text, done: i.done, dueOn: i.dueOn })); // lo agregado por otra persona después de que esta pantalla cargó se queda
        }
        const lastBy = a.note.updated_by || a.note.person_id;
        const conflict = !!(base && base.rev !== undefined && base.rev !== null && before.rev > base.rev && lastBy !== pid(personId)); // otra persona guardó después de que esta pantalla cargó la nota
        const conflictBy = conflict ? nameOf(lastBy) : '';
        const out = endNotes.updateNote(a.note.person_id, a.note.id, picked, personId);
        if (out.error) return out;
        const after = out.note;
        recordEdit(personId, a.note, before, after, picked.status !== undefined && picked.status !== before.status);
        return { note: getShared(personId, a.note.id), conflict, conflictBy };
    }
    function toggleShared(personId, noteId, itemId, done) {
        const a = accessOf(personId, noteId); if (!a || a.role === 'owner') return { error: 'NOT_FOUND' };
        if (!sh.can(a.role, 'mark')) return { error: 'READ_ONLY' };
        const out = endNotes.toggleItem(a.note.person_id, a.note.id, itemId, !!done, personId);
        if (out.error) return out;
        if (done) tx(() => { logRow(a.note.id, personId, 'items', null, { n: 1 }); notifyAll(a.note, personId, 'items', 1); });
        return { note: getShared(personId, a.note.id) };
    }
    // Lo que el dueño y las demás personas hicieron en la nota (quién cambió qué), sin copiar texto
    function activity(personId, noteId) {
        const a = accessOf(personId, noteId); if (!a) return null;
        return db.prepare('SELECT id, at, actor_id, kind, subject_id, detail FROM ec_note_log WHERE note_id = ? ORDER BY id DESC LIMIT ?').all(a.note.id, sh.ACTIVITY_MAX).map((r) => {
            let d = {}; try { d = r.detail ? JSON.parse(r.detail) : {}; } catch (e) { d = {}; }
            return { id: r.id, at: r.at, kind: r.kind, actorName: nameOf(r.actor_id), actorMe: r.actor_id === pid(personId), subjectName: nameOf(r.subject_id), subjectMe: r.subject_id === pid(personId), role: d.role || '', n: d.n || 0, scope: d.scope || '', cat: !!d.cat };
        });
    }
    function setMuted(personId, noteId, muted) {
        const a = accessOf(personId, noteId); if (!a) return { error: 'NOT_FOUND' };
        if (muted) db.prepare('INSERT OR IGNORE INTO ec_note_mutes (person_id, note_id) VALUES (?, ?)').run(pid(personId), a.note.id);
        else db.prepare('DELETE FROM ec_note_mutes WHERE person_id = ? AND note_id = ?').run(pid(personId), a.note.id);
        return { muted: !!muted };
    }

    // ---- avisos de la campana: SIN texto de la nota; el título solo sale si la persona todavía puede ver esa nota ----
    function noticesFor(personId) {
        return db.prepare('SELECT * FROM ec_note_notices WHERE person_id = ? ORDER BY id DESC LIMIT 30').all(pid(personId)).map((r) => {
            const a = r.note_id ? accessOf(personId, r.note_id) : null;
            const cat = r.cat_id ? catRow(r.cat_id) : null;
            return { id: r.id, noteId: a ? r.note_id : 0, kind: r.kind, actorName: nameOf(r.actor_id), title: a ? a.note.title : '', catName: cat && accessOfCat(personId, cat.id) ? cat.name : '', count: r.cnt, at: r.updated_at, seen: !!r.seen_at, role: a ? a.role : '' };
        });
    }
    const accessOfCat = (personId, catId) => !!db.prepare("SELECT 1 FROM ec_note_shares WHERE person_id = ? AND scope = 'cat' AND cat_id = ?").get(pid(personId), catId);
    const unseenCount = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_note_notices WHERE person_id = ? AND seen_at IS NULL').get(pid(personId)).n;
    const markSeen = (personId) => db.prepare('UPDATE ec_note_notices SET seen_at = ? WHERE person_id = ? AND seen_at IS NULL').run(nowIso(), pid(personId)).changes;

    return {
        isEnabled, setEnabled, accessOf, contacts, listAccess, shareWithPerson, createInvite, cancelInvite, acceptInvite, setRole, removeShare, leave, noteDeleting, catDeleting,
        listShared, countShared, getShared, ownerInfo, afterOwnerEdit, afterOwnerToggle, updateShared, toggleShared, activity, setMuted, noticesFor, unseenCount, markSeen,
    };
};
