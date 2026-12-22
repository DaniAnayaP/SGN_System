'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 8 (lote 4): PERSONAS E INVITACIONES — las tablas y el acceso a la base. Las reglas puras viven en endConnectPeople.js; las rutas en endConnectPeopleRoutes.js.
//
//   ec_conn_invites    la invitación que una persona crea: SOLO la huella del código (nunca el código), «cómo le dices» a quien invitas (CIFRADO), cuándo vence (24 h) y si ya se usó. Un solo uso.
//   ec_conn_people     la CONEXIÓN entre dos personas (low_id < high_id: una sola fila por pareja). Guarda hasta qué mensaje leyó/recibió cada una, si cada una BLOQUEÓ a la otra y cuánto dice su aviso del teléfono.
//   ec_conn_pmessages  cada mensaje (texto y resumen de tarjeta CIFRADOS, AES-256-GCM, llave CONNECT_ENC_KEY; AAD = tabla|columna|id). Sin llave buena no se lee ni se escribe nada en claro.
//
// Son CAPTURAS de las personas: se van con ellas (ON DELETE CASCADE) y con el Reinicio del Sistema. Si una de las dos borra su cuenta, la conversación se borra para las dos (no queda texto huérfano).
// Toda función pide la persona y revisa que sea UNA DE LAS DOS de la conexión: si no, para ella esa conversación no existe (null / NOT_FOUND). Nadie adivina ids ajenos.
// ---------------------------------------------------------------------------
const cn = require('./endConnect');
const cs = require('./endConnectSpace');
const cp = require('./endConnectPeople');

module.exports = function createEndConnectPeopleDb(db, { replies, endPersons, endCalendar, endNotes, endNotesShare, endConnect: cx, receiptsOf } = {}) {
    const fc = cx.crypto;
    const AAD = (id) => `ec_conn_pmessages|body|${id}`;
    const AAD_CARD = (id) => `ec_conn_pmessages|card|${id}`;
    const AAD_LABEL = (id) => `ec_conn_invites|label|${id}`;
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_conn_invites (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            code_hash  TEXT NOT NULL UNIQUE,
            label      TEXT NOT NULL DEFAULT '',
            status     TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'used', 'cancelled')),
            used_by    INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            used_at    TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_invites_person ON ec_conn_invites(person_id, status);
        CREATE TABLE IF NOT EXISTS ec_conn_people (
            id                INTEGER PRIMARY KEY AUTOINCREMENT,
            low_id            INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            high_id           INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            created_at        TEXT NOT NULL,
            last_at           TEXT NOT NULL,
            low_read_id       INTEGER NOT NULL DEFAULT 0,
            high_read_id      INTEGER NOT NULL DEFAULT 0,
            low_delivered_id  INTEGER NOT NULL DEFAULT 0,
            high_delivered_id INTEGER NOT NULL DEFAULT 0,
            low_blocked       INTEGER NOT NULL DEFAULT 0,
            high_blocked      INTEGER NOT NULL DEFAULT 0,
            low_level         TEXT NOT NULL DEFAULT '',
            high_level        TEXT NOT NULL DEFAULT '',
            CHECK (low_id < high_id),
            UNIQUE (low_id, high_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_people_low ON ec_conn_people(low_id, last_at);
        CREATE INDEX IF NOT EXISTS idx_ec_conn_people_high ON ec_conn_people(high_id, last_at);
        CREATE TABLE IF NOT EXISTS ec_conn_pmessages (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            link_id    INTEGER NOT NULL REFERENCES ec_conn_people(id) ON DELETE CASCADE,
            sender_id  INTEGER NOT NULL,
            body       TEXT NOT NULL DEFAULT '',
            card_kind  TEXT NOT NULL DEFAULT '',
            card_ref   INTEGER NOT NULL DEFAULT 0,
            card       TEXT NOT NULL DEFAULT '',
            ckey       TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_pmessages_link ON ec_conn_pmessages(link_id, id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_conn_pmessages_ckey ON ec_conn_pmessages(link_id, sender_id, ckey) WHERE ckey <> '';
        -- «Voy / No puedo» de una tarjeta de evento (ec_conn_event_replies vive en endConnectReplyDb.js): si el mensaje se borra, sus votos también
        CREATE TRIGGER IF NOT EXISTS trg_ec_conn_pmsg_replies_del AFTER DELETE ON ec_conn_pmessages BEGIN DELETE FROM ec_conn_event_replies WHERE scope = 'person' AND msg_id = OLD.id; END;
        -- lo personalizado de una conversación con una persona (apodo, color…) vive en ec_conn_chat_prefs (kind = 'person'); al borrarse la conexión (también en cascada) se borra con ella
        CREATE TRIGGER IF NOT EXISTS trg_ec_conn_people_prefs_del AFTER DELETE ON ec_conn_people BEGIN DELETE FROM ec_conn_chat_prefs WHERE kind = 'person' AND ref_id = OLD.id; END;
    `);

    const pid = (v) => Number(v) || 0;
    const nowIso = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
    const cryptoReady = () => fc.ready();
    const person = (id) => (endPersons && endPersons.getPerson ? endPersons.getPerson(pid(id)) : null);
    // El nombre con que se ve a la otra persona: el de su perfil, SIEMPRE «Nombre I.» (la primera palabra y la inicial del apellido). Nunca su celular.
    const liveName = (id) => { const p = person(id); return p ? cp.shownName(p.name) : ''; };
    const receipts = (id) => (typeof receiptsOf === 'function' ? !!receiptsOf(pid(id)) : true);

    // ---- quién es de la conexión ----
    // La conexión SOLO si la persona es una de las dos; si no, null (para ella no existe). `me` y `other` dicen de qué lado está.
    function access(personId, linkId) {
        const r = db.prepare('SELECT * FROM ec_conn_people WHERE id = ?').get(pid(linkId));
        if (!r) return null;
        const me = pid(personId);
        if (r.low_id === me) return { link: r, side: 'low', otherId: r.high_id, mineBlocked: r.low_blocked === 1, theirBlocked: r.high_blocked === 1, myRead: r.low_read_id, level: r.low_level };
        if (r.high_id === me) return { link: r, side: 'high', otherId: r.low_id, mineBlocked: r.high_blocked === 1, theirBlocked: r.low_blocked === 1, myRead: r.high_read_id, level: r.high_level };
        return null;
    }
    const linkBetween = (a, b) => { const lo = Math.min(pid(a), pid(b)); const hi = Math.max(pid(a), pid(b)); return db.prepare('SELECT * FROM ec_conn_people WHERE low_id = ? AND high_id = ?').get(lo, hi) || null; };
    const countPeople = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_conn_people WHERE low_id = ? OR high_id = ?').get(pid(personId), pid(personId)).n;

    // ---- invitaciones ----
    const mapInvite = (r) => ({ id: r.id, label: r.label ? fc.open(r.label, AAD_LABEL(r.id)) : '', expiresAt: r.expires_at });
    function listInvites(personId, nowMs = Date.now()) {
        return db.prepare("SELECT * FROM ec_conn_invites WHERE person_id = ? AND status = 'open' AND expires_at > ? ORDER BY id DESC").all(pid(personId), nowIso(nowMs)).map(mapInvite);
    }
    // Crea UNA invitación: el código se devuelve ESTA vez y nunca más (en la base solo queda su huella). → { code, invite } o { error: 'MAX_INVITES' | 'PEOPLE_FULL' }
    function createInvite(personId, label, nowMs = Date.now()) {
        const me = pid(personId);
        return db.transaction(() => {
            db.prepare("UPDATE ec_conn_invites SET status = 'cancelled' WHERE person_id = ? AND status = 'open' AND expires_at <= ?").run(me, nowIso(nowMs)); // las vencidas se cierran
            if (countPeople(me) >= cp.MAX_PEOPLE) return { error: 'PEOPLE_FULL' };
            const open = db.prepare("SELECT COUNT(*) AS n FROM ec_conn_invites WHERE person_id = ? AND status = 'open'").get(me).n;
            if (open >= cp.MAX_OPEN_INVITES) return { error: 'MAX_INVITES' };
            const code = cp.newCode();
            const info = db.prepare('INSERT INTO ec_conn_invites (person_id, code_hash, label, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(me, cp.hashCode(code), '', nowIso(nowMs), nowIso(nowMs + cp.INVITE_TTL_MS));
            const id = Number(info.lastInsertRowid);
            if (label) db.prepare('UPDATE ec_conn_invites SET label = ? WHERE id = ?').run(fc.seal(label, AAD_LABEL(id)), id);
            return { code, invite: mapInvite(db.prepare('SELECT * FROM ec_conn_invites WHERE id = ?').get(id)) };
        })();
    }
    // Cancelar una invitación abierta: SOLO la de ella
    const cancelInvite = (personId, inviteId) => db.prepare("UPDATE ec_conn_invites SET status = 'cancelled' WHERE id = ? AND person_id = ? AND status = 'open'").run(pid(inviteId), pid(personId)).changes > 0;
    // Una invitación abierta por su código. Cualquier falla (no existe, vencida, ya usada, quien invitó ya no está) contesta LO MISMO: INVALID.
    function findOpenInvite(code, nowMs = Date.now()) {
        const inv = db.prepare('SELECT * FROM ec_conn_invites WHERE code_hash = ?').get(cp.hashCode(code));
        if (!inv || inv.status !== 'open' || inv.expires_at <= nowIso(nowMs)) return null;
        const from = person(inv.person_id);
        return from && !from.isDemo ? { inv, from } : null;
    }
    // Lo que se enseña ANTES de aceptar: solo el nombre (la primera palabra y la inicial del apellido) de quien invita. → { from: { name }, already } o { error }: INVALID, OWN, BLOCKED
    function peekInvite(personId, code, nowMs = Date.now()) {
        const hit = findOpenInvite(code, nowMs);
        if (!hit) return { error: 'INVALID' };
        const me = pid(personId); const other = hit.inv.person_id;
        const mine = person(me);
        if (!mine || mine.isDemo) return { error: 'INVALID' }; // una persona demo nunca se conecta con nadie
        if (other === me) return { error: 'OWN' };
        const link = linkBetween(me, other);
        if (link) {
            const a = access(me, link.id);
            if (a.theirBlocked) return { error: 'INVALID' };   // quien invitó la bloqueó: no se le dice
            if (a.mineBlocked) return { error: 'BLOCKED' };    // ella la bloqueó: primero la desbloquea
            return { from: { name: cp.shownName(hit.from.name) }, already: true, linkId: link.id, hit };
        }
        return { from: { name: cp.shownName(hit.from.name) }, already: false, hit };
    }
    // Aceptar: crea la conexión (una por pareja) y gasta la invitación. Si ya estaban conectadas, solo se gasta (no se duplica nada). → { linkId, already } o { error }: INVALID, OWN, BLOCKED, PEOPLE_FULL
    function acceptInvite(personId, code, nowMs = Date.now()) {
        const me = pid(personId);
        return db.transaction(() => {
            const peek = peekInvite(me, code, nowMs);
            if (peek.error) return peek;
            const other = peek.hit.inv.person_id;
            const spend = () => db.prepare("UPDATE ec_conn_invites SET status = 'used', used_by = ?, used_at = ? WHERE id = ? AND status = 'open'").run(me, nowIso(nowMs), peek.hit.inv.id);
            if (peek.already) { spend(); return { linkId: peek.linkId, already: true }; }
            if (countPeople(me) >= cp.MAX_PEOPLE) return { error: 'PEOPLE_FULL' };
            if (countPeople(other) >= cp.MAX_PEOPLE) return { error: 'INVALID' }; // no se le cuenta a quien acepta por qué
            const now = nowIso(nowMs);
            const info = db.prepare('INSERT INTO ec_conn_people (low_id, high_id, created_at, last_at) VALUES (?, ?, ?, ?)').run(Math.min(me, other), Math.max(me, other), now, now);
            spend();
            return { linkId: Number(info.lastInsertRowid), already: false };
        })();
    }

    // ---- mensajes ----
    const safeJson = (s) => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
    function mapMessage(r, viewerId) {
        const card = r.card_kind ? safeJson(fc.open(r.card, AAD_CARD(r.id))) : null;
        return { id: r.id, mine: !!viewerId && r.sender_id === pid(viewerId), text: r.body ? fc.open(r.body, AAD(r.id)) : '', at: r.created_at, card: card ? { kind: r.card_kind, id: r.card_ref, ...card } : null };
    }
    const lastIdOf = (linkId) => db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM ec_conn_pmessages WHERE link_id = ?').get(pid(linkId)).m;
    const unreadOf = (a) => db.prepare('SELECT COUNT(*) AS n FROM ec_conn_pmessages WHERE link_id = ? AND sender_id <> ? AND id > ?').get(a.link.id, pid(a.side === 'low' ? a.link.low_id : a.link.high_id), a.myRead).n;
    // Guarda un mensaje (y su tarjeta, ya validada por quien llama). → { message, duplicate } o { error }: NOT_FOUND, BLOCKED (ella bloqueó), PERSON_BLOCKED (la otra la bloqueó), DAY_LIMIT
    function addMessage(personId, linkId, { text, card, key }, nowMs = Date.now()) {
        const a = access(personId, linkId);
        if (!a) return { error: 'NOT_FOUND' };
        if (a.mineBlocked) return { error: 'BLOCKED' };
        if (a.theirBlocked) return { error: 'PERSON_BLOCKED' };
        if (key) {
            const dup = db.prepare('SELECT * FROM ec_conn_pmessages WHERE link_id = ? AND sender_id = ? AND ckey = ?').get(a.link.id, pid(personId), key);
            if (dup) return { message: mapMessage(dup, personId), duplicate: true };
        }
        if (sentToday(personId, a.link.id, nowMs) >= cn.PER_DAY_MAX) return { error: 'DAY_LIMIT' };
        const now = nowIso(nowMs); const col = a.side === 'low' ? 'low' : 'high';
        const id = db.transaction(() => {
            const info = db.prepare('INSERT INTO ec_conn_pmessages (link_id, sender_id, body, card_kind, card_ref, card, ckey, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(a.link.id, pid(personId), '', card ? card.kind : '', card ? card.id : 0, '', key || '', now);
            const rid = Number(info.lastInsertRowid);
            db.prepare('UPDATE ec_conn_pmessages SET body = ?, card = ? WHERE id = ?').run(text ? fc.seal(text, AAD(rid)) : '', card ? fc.seal(JSON.stringify(card.summary), AAD_CARD(rid)) : '', rid); // el id entra en el AAD: un texto copiado a otra fila ya no abre
            db.prepare(`UPDATE ec_conn_people SET last_at = ?, ${col}_read_id = MAX(${col}_read_id, ?), ${col}_delivered_id = MAX(${col}_delivered_id, ?) WHERE id = ?`).run(now, rid, rid, a.link.id); // quien escribe ya leyó hasta su mensaje
            return rid;
        })();
        return { message: mapMessage(db.prepare('SELECT * FROM ec_conn_pmessages WHERE id = ?').get(id), personId), duplicate: false };
    }
    const sentToday = (personId, linkId, nowMs = Date.now()) => db.prepare('SELECT COUNT(*) AS n FROM ec_conn_pmessages WHERE link_id = ? AND sender_id = ? AND created_at >= ?').get(pid(linkId), pid(personId), nowIso(nowMs - 86400000)).n;
    function markRead(personId, linkId) {
        const a = access(personId, linkId); if (!a) return 0;
        const last = lastIdOf(a.link.id); const col = a.side;
        db.prepare(`UPDATE ec_conn_people SET ${col}_read_id = MAX(${col}_read_id, ?), ${col}_delivered_id = MAX(${col}_delivered_id, ?) WHERE id = ?`).run(last, last, a.link.id);
        return last;
    }
    function markDelivered(personId, linkId) {
        const a = access(personId, linkId); if (!a) return;
        const last = lastIdOf(a.link.id);
        if (last > (a.side === 'low' ? a.link.low_delivered_id : a.link.high_delivered_id)) db.prepare(`UPDATE ec_conn_people SET ${a.side}_delivered_id = ? WHERE id = ?`).run(last, a.link.id); // solo escribe si hay algo nuevo (la bandeja se pide seguido)
    }
    // Las palomitas de un mensaje PROPIO: 'sent' (✓), 'delivered' (✓✓ gris) o 'seen' (✓✓ de color: la otra persona lo leyó Y deja ver cuándo lee; si ella apagó «Mostrar cuándo leí», nunca pasa de «entregado»)
    function ticksFor(a, ids, authorId) {
        const other = a.side === 'low' ? { read: a.link.high_read_id, delivered: a.link.high_delivered_id } : { read: a.link.low_read_id, delivered: a.link.low_delivered_id };
        const both = receipts(authorId) && receipts(a.otherId);
        const out = new Map();
        for (const id of ids) {
            let tick = 'sent';
            if (other.delivered >= id || other.read >= id) tick = 'delivered';
            if (both && other.read >= id) tick = 'seen';
            out.set(id, tick);
        }
        return out;
    }
    // Una página de mensajes (los más nuevos primero, devueltos en orden de lectura), con las palomitas de los propios. null si la conexión no es suya.
    function listMessages(personId, linkId, { before = 0, after = 0, limit = cn.PAGE_SIZE } = {}) {
        const a = access(personId, linkId); if (!a) return null;
        const lim = Math.max(1, Math.min(100, Number(limit) || cn.PAGE_SIZE));
        let rows; let hasMore = false;
        if (after > 0) rows = db.prepare('SELECT * FROM ec_conn_pmessages WHERE link_id = ? AND id > ? ORDER BY id LIMIT 100').all(a.link.id, after);
        else {
            const got = before > 0
                ? db.prepare('SELECT * FROM ec_conn_pmessages WHERE link_id = ? AND id < ? ORDER BY id DESC LIMIT ?').all(a.link.id, before, lim + 1)
                : db.prepare('SELECT * FROM ec_conn_pmessages WHERE link_id = ? ORDER BY id DESC LIMIT ?').all(a.link.id, lim + 1);
            hasMore = got.length > lim; rows = got.slice(0, lim).reverse();
        }
        const mine = rows.filter((r) => r.sender_id === pid(personId)).map((r) => r.id);
        const ticks = mine.length ? ticksFor(a, mine, personId) : new Map();
        const messages = rows.map((r) => { const m = mapMessage(r, personId); if (m.mine) m.tick = ticks.get(r.id); return m; });
        if (replies) replies.decorate('person', messages, personId); // conteos «Voy / No puedo» de las tarjetas de evento (sin nombres)
        return { messages, hasMore };
    }

    // ---- la bandeja: las conexiones de la persona ----
    // El estado de la OTRA persona, solo si ella lo deja ver a «mis personas» y no hay bloqueo de ningún lado (un negocio nunca llega aquí)
    function presenceOf(a) {
        if (a.mineBlocked || a.theirBlocked) return null;
        const st = cx.getStatus(a.otherId);
        return st.visibleTo === 'people' ? { state: st.state, until: st.until } : null;
    }
    function rowOf(personId, link) {
        const a = access(personId, link.id);
        const last = db.prepare('SELECT * FROM ec_conn_pmessages WHERE link_id = ? ORDER BY id DESC LIMIT 1').get(link.id);
        const lm = last ? mapMessage(last, personId) : null;
        const name = liveName(a.otherId);
        return {
            id: link.id, name, nameSet: !!name, at: lm ? lm.at : link.created_at, since: link.created_at, unread: a.mineBlocked ? 0 : unreadOf(a), level: a.level && cs.LEVELS.includes(a.level) ? a.level : '',
            iBlocked: a.mineBlocked, closed: a.theirBlocked, status: presenceOf(a),
            last: lm ? { mine: lm.mine, text: lm.text ? cn.preview(lm.text) : '', card: lm.card ? lm.card.kind : '', cardTitle: lm.card ? lm.card.title || '' : '', at: lm.at } : null,
        };
    }
    function listPeople(personId) {
        const me = pid(personId);
        const links = db.prepare('SELECT * FROM ec_conn_people WHERE low_id = ? OR high_id = ? ORDER BY last_at DESC, id DESC LIMIT ?').all(me, me, cp.MAX_PEOPLE);
        links.forEach((l) => markDelivered(me, l.id)); // le LLEGÓ todo lo que hay (no es que lo haya leído)
        return links.map((l) => rowOf(me, l));
    }
    const rowById = (personId, linkId) => { const a = access(personId, linkId); return a ? rowOf(personId, a.link) : null; };
    // Lo que cuenta el icono de Conecta: sin conversaciones silenciadas ni bloqueadas
    function unreadForPerson(personId) {
        let n = 0;
        for (const l of db.prepare('SELECT id FROM ec_conn_people WHERE low_id = ? OR high_id = ?').all(pid(personId), pid(personId))) {
            const a = access(personId, l.id);
            if (!a || a.mineBlocked || a.level === 'mute' || cx.mutedNow(personId, 'person', l.id)) continue;
            n += unreadOf(a);
        }
        return n;
    }
    // La campana y el teléfono: por cada conversación no silenciada ni bloqueada con mensajes sin leer de la otra persona, el último (el texto solo si ella pidió «completo»)
    function unreadNotices(personId) {
        const out = [];
        for (const l of db.prepare('SELECT id FROM ec_conn_people WHERE low_id = ? OR high_id = ?').all(pid(personId), pid(personId))) {
            const a = access(personId, l.id);
            if (!a || a.mineBlocked || a.theirBlocked || a.level === 'mute' || cx.mutedNow(personId, 'person', l.id)) continue;
            const m = db.prepare('SELECT * FROM ec_conn_pmessages WHERE link_id = ? AND sender_id <> ? AND id > ? ORDER BY id DESC LIMIT 1').get(l.id, pid(personId), a.myRead);
            if (!m) continue;
            const mm = mapMessage(m, personId); const body = mm.text ? cn.preview(mm.text) : (mm.card ? mm.card.title || '' : '');
            const level = a.level && cs.LEVELS.includes(a.level) ? a.level : cs.LEVEL_DEFAULT;
            out.push({ linkId: l.id, name: liveName(a.otherId), messageId: m.id, at: m.created_at, level, text: level === 'full' ? body : '' });
        }
        return out;
    }

    // ---- avisos y bloqueo ----
    const levelOf = (personId, linkId) => { const a = access(personId, linkId); return a && a.level && cs.LEVELS.includes(a.level) ? a.level : ''; };
    function setLevel(personId, linkId, level) {
        const a = access(personId, linkId); if (!a || !cs.LEVELS.includes(level)) return false;
        db.prepare(`UPDATE ec_conn_people SET ${a.side}_level = ? WHERE id = ?`).run(level, a.link.id);
        return true;
    }
    // Bloquear o desbloquear: solo SU bandera. → { link row } o null
    function setBlocked(personId, linkId, on) {
        const a = access(personId, linkId); if (!a) return null;
        db.prepare(`UPDATE ec_conn_people SET ${a.side}_blocked = ? WHERE id = ?`).run(on ? 1 : 0, a.link.id);
        return rowById(personId, linkId);
    }

    // ---- tarjetas: se validan AQUÍ con lo que la persona TIENE de verdad ----
    // → { card: { kind, id, summary } } o { error }: NOT_FOUND, NOT_SHARED (la nota aún no se comparte con esa persona), NO_SERVICE, BAD_CARD
    function buildCard(personId, linkId, kind, id) {
        const a = access(personId, linkId); if (!a) return { error: 'NOT_FOUND' };
        if (kind === 'event') {
            if (!endCalendar) return { error: 'NO_SERVICE' };
            const ev = endCalendar.getEvent(pid(personId), id);
            if (!ev) return { error: 'NOT_FOUND' };
            return { card: { kind, id: ev.id, summary: cs.cardSummary('event', ev) } };
        }
        if (kind === 'note') {
            if (!endNotes || !endNotesShare) return { error: 'NO_SERVICE' };
            const n = endNotes.getNote(pid(personId), id);
            if (!n) return { error: 'NOT_FOUND' };
            if (!endNotesShare.accessOf(a.otherId, n.id)) return { error: 'NOT_SHARED' };
            return { card: { kind, id: n.id, summary: cs.cardSummary('note', { title: n.title, list: n.kind === 'list' || (n.items && n.items.length > 0) }) } };
        }
        return { error: 'BAD_CARD' };
    }
    // Lo que SU Calendario y SUS Notas ofrecen para poner en una tarjeta: títulos y fechas (nunca el contenido de una nota); las notas, solo las que YA compartió con esa persona
    function shareables(personId, linkId, { today = '' } = {}) {
        const a = access(personId, linkId); if (!a) return null;
        const out = { events: [], notes: [], eventsOn: !!endCalendar, notesOn: !!(endNotes && endNotesShare) };
        if (endCalendar && /^\d{4}-\d{2}-\d{2}$/.test(today)) {
            const to = new Date(Date.parse(`${today}T00:00:00Z`) + 90 * 86400000).toISOString().slice(0, 10);
            out.events = endCalendar.eventsIn(pid(personId), today, to).slice(0, 25).map((e) => ({ id: e.id, title: cs.clipTitle(e.title), day: e.day, startTime: e.startTime || '' }));
        }
        if (endNotes && endNotesShare) {
            const list = endNotes.listNotes(pid(personId), { limit: 60 });
            const rows = Array.isArray(list) ? list : (list && list.notes) || [];
            out.notes = rows.filter((n) => endNotesShare.accessOf(a.otherId, n.id)).slice(0, 25).map((n) => ({ id: n.id, title: cs.clipTitle(n.title) }));
        }
        return out;
    }
    // La ficha: lo que se han compartido en ESTE chat (tarjetas de eventos y de notas, los últimos 8 de cada tipo, solo título y fecha)
    function sharedIn(personId, linkId) {
        const a = access(personId, linkId); if (!a) return null;
        const rows = db.prepare("SELECT * FROM ec_conn_pmessages WHERE link_id = ? AND card_kind <> '' ORDER BY id DESC LIMIT 40").all(a.link.id);
        const out = { events: [], notes: [] };
        for (const r of rows) {
            const m = mapMessage(r, personId); if (!m.card) continue;
            const bucket = m.card.kind === 'note' ? out.notes : out.events;
            if (bucket.length < 8) bucket.push({ id: m.card.id, title: m.card.title || '', day: m.card.day || '', startTime: m.card.startTime || '', list: !!m.card.list, mine: m.mine, at: m.at });
        }
        return out;
    }

    // ---- el buscador (solo sus conexiones; el texto se descifra aquí, con tope de mensajes revisados) ----
    function searchMessages(personId, norm, { perThread = cn.SEARCH_PER_THREAD, budget = cn.SEARCH_BUDGET, limit = cn.SEARCH_RESULTS } = {}) {
        const me = pid(personId); const hits = []; let left = budget;
        for (const l of db.prepare('SELECT * FROM ec_conn_people WHERE low_id = ? OR high_id = ? ORDER BY last_at DESC, id DESC LIMIT ?').all(me, me, cp.MAX_PEOPLE)) {
            if (left <= 0) break;
            const a = access(me, l.id); if (!a || a.mineBlocked) continue;
            const rows = db.prepare('SELECT * FROM ec_conn_pmessages WHERE link_id = ? ORDER BY id DESC LIMIT ?').all(l.id, Math.min(cn.SEARCH_SCAN, left));
            left -= rows.length;
            let n = 0;
            for (const r of rows) {
                const m = mapMessage(r, me);
                const hay = `${m.text || ''} ${m.card && m.card.title ? m.card.title : ''}`;
                if (!cn.fold(hay).includes(norm)) continue;
                hits.push({ linkId: l.id, name: liveName(a.otherId), messageId: m.id, at: m.at, mine: m.mine, text: m.text || (m.card && m.card.title) || '' });
                if (++n >= perThread) break;
            }
        }
        return hits.sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : y.messageId - x.messageId)).slice(0, limit);
    }
    // Las personas conectadas cuyo nombre coincide (el nombre de su perfil o el apodo que ELLA les puso)
    function searchPeople(personId, norm, nicks = {}) {
        return listPeople(personId).filter((p) => cn.fold(`${p.name} ${(nicks[p.id] || {}).nick || ''}`).includes(norm)).slice(0, 10).map((p) => ({ id: p.id, name: p.name, nick: (nicks[p.id] || {}).nick || '' }));
    }

    // ---- cuenta borrada, descarga y totales ----
    // Si UNA de las dos borra su cuenta, la conexión y sus mensajes se borran para las dos (la cascada ya lo hace; esto lo deja explícito y antes de que se borre la fila de la persona)
    const purgePerson = db.transaction((personId) => {
        const me = pid(personId);
        db.prepare('DELETE FROM ec_conn_people WHERE low_id = ? OR high_id = ?').run(me, me);
        db.prepare('DELETE FROM ec_conn_invites WHERE person_id = ?').run(me);
        return true;
    });
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(purgePerson);
    // «Descargar mis datos»: lo que la persona escribió (su propio texto y sus tarjetas, nunca lo que escribió la otra persona)
    // `limit` = tope de mensajes (los MÁS RECIENTES; en orden de lectura). El resumen del evento lleva su fecha y hora para que la descarga las cuente.
    function exportOf(personId, limit = 100000) {
        return db.prepare('SELECT * FROM (SELECT * FROM ec_conn_pmessages WHERE sender_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id').all(pid(personId), Math.max(1, Math.min(100000, Number(limit) || 100000))).map((r) => { const m = mapMessage(r, personId); return { connectionId: r.link_id, at: r.created_at, text: m.text, card: m.card ? { kind: m.card.kind, title: m.card.title || '', day: m.card.day || '', endDay: m.card.endDay || '', startTime: m.card.startTime || '', endTime: m.card.endTime || '' } : null }; });
    }
    // Sus respuestas «Voy / No puedo» a tarjetas de evento de las conexiones (el título y la fecha del evento + su respuesta)
    function exportReplies(personId, limit = 5000) {
        if (!replies) return [];
        return db.prepare("SELECT r.msg_id, r.answer, r.updated_at, m.link_id, m.card, m.id AS mid FROM ec_conn_event_replies r JOIN ec_conn_pmessages m ON m.id = r.msg_id WHERE r.scope = 'person' AND r.person_id = ? AND m.card_kind = 'event' ORDER BY r.updated_at DESC, r.msg_id DESC LIMIT ?").all(pid(personId), Math.max(1, Math.min(5000, Number(limit) || 5000))).reverse().map((r) => {
            const c = safeJson(fc.open(r.card, AAD_CARD(r.mid))) || {};
            return { connectionId: r.link_id, at: r.updated_at, answer: r.answer, title: c.title || '', day: c.day || '', endDay: c.endDay || '', startTime: c.startTime || '', endTime: c.endTime || '' };
        });
    }
    const hasData = (personId) => !!db.prepare('SELECT 1 FROM ec_conn_people WHERE low_id = ? OR high_id = ? LIMIT 1').get(pid(personId), pid(personId));
    const dataCounts = (personId) => ({ people: countPeople(personId), peopleMessages: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_pmessages WHERE sender_id = ?').get(pid(personId)).n });
    // Totales ANÓNIMOS para el equipo de SGN: jamás quién ni qué texto
    const aggregate = () => ({ people: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_people').get().n, messages: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_pmessages').get().n, invitesOpen: db.prepare("SELECT COUNT(*) AS n FROM ec_conn_invites WHERE status = 'open' AND expires_at > ?").get(nowIso()).n });

    // «Voy / No puedo»: solo en una tarjeta de EVENTO que mandó la OTRA persona de esta conexión. → { reply: {yes, no, mine} } o { error }: NOT_FOUND, OWN_CARD, BLOCKED, PERSON_BLOCKED, BAD_REPLY
    function setEventReply(personId, linkId, messageId, answer) {
        const a = access(personId, linkId); if (!a || !replies) return { error: 'NOT_FOUND' };
        if (a.mineBlocked) return { error: 'BLOCKED' };
        if (a.theirBlocked) return { error: 'PERSON_BLOCKED' };
        const r = db.prepare('SELECT id, sender_id, card_kind FROM ec_conn_pmessages WHERE id = ? AND link_id = ?').get(pid(messageId), a.link.id);
        if (!r || r.card_kind !== 'event') return { error: 'NOT_FOUND' };
        if (r.sender_id === pid(personId)) return { error: 'OWN_CARD' };
        const reply = replies.set('person', r.id, personId, answer);
        return reply ? { reply } : { error: 'BAD_REPLY' };
    }

    return {
        cryptoReady, access, linkBetween, countPeople, listInvites, createInvite, cancelInvite, peekInvite, acceptInvite, addMessage, sentToday, markRead, markDelivered, listMessages, listPeople, rowById, unreadForPerson, unreadNotices,
        levelOf, setLevel, setBlocked, buildCard, shareables, sharedIn, searchMessages, searchPeople, purgePerson, exportOf, exportReplies, dataCounts, hasData, aggregate, liveName, setEventReply,
    };
};
