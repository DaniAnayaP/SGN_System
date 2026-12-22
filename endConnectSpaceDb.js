'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZAS 4 y 5 (lote 2): el chat de un ESPACIO. Las tablas y TODAS las reglas con datos. Las reglas puras viven en endConnectSpace.js; las rutas en endConnectSpaceRoutes.js.
// Quién es del espacio, su rol y cuándo entró lo sigue decidiendo Espacios (endSpacesDb.js): este archivo NUNCA lo copia, solo pregunta `activeMember` en cada lectura y cada escritura.
//
//   ec_conn_space_messages  cada mensaje de un espacio: quién lo mandó (por número, sin llave foránea, como en Espacios), el TEXTO y el RESUMEN DE LA TARJETA cifrados (AES-256-GCM, CONNECT_ENC_KEY; AAD = tabla|columna|id).
//                           Una tarjeta es una REFERENCIA (tipo + id del evento o de la nota) y un resumen mínimo cifrado (título y fecha). Nunca montos.
//   ec_conn_space_reads     hasta qué mensaje leyó y hasta cuál le LLEGÓ a cada persona de cada espacio (para los «sin leer» y las palomitas ✓ ✓✓)
//   ec_conn_space_prefs     cuánto dice el aviso del teléfono de ESE espacio para ESA persona (con el nombre, completo, solo un aviso o silenciado)
//   ec_conn_person_prefs    «Mostrar cuándo leí»: apagado, los demás no saben cuándo ella leyó y ella tampoco ve el «visto» de los demás
//
// Las personas se guardan por número sin llave foránea (como Espacios). Al borrar una cuenta se borran SUS mensajes, sus lecturas y sus avisos de los espacios; lo que dijeron las demás personas se queda.
// Quien SALE de un espacio (o a quien quitan) deja de ver todo; quien entra después NO ve lo anterior a su entrada (su fecha de entrada es la de Espacios).
// ---------------------------------------------------------------------------
const cs = require('./endConnectSpace');
const cn = require('./endConnect');
const { fromEnv } = require('./fieldCrypto');

module.exports = function createEndConnectSpaceDb(db, { replies, endSpaces, endPersons, endCalendar, endNotes, endNotesShare, crypto: cryptoOverride, muted } = {}) {
    const isMuted = typeof muted === 'function' ? muted : () => false; // lote 3: «Silenciar hasta…» de un espacio (la tabla vive en endConnectDb.js)
    const fc = cryptoOverride || fromEnv('CONNECT_ENC_KEY');
    const AAD = (id) => `ec_conn_space_messages|body|${id}`;
    const AAD_CARD = (id) => `ec_conn_space_messages|card|${id}`;
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_conn_space_messages (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            space_id  INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            person_id INTEGER NOT NULL,
            body      TEXT NOT NULL DEFAULT '',
            card_kind TEXT NOT NULL DEFAULT '',
            card_ref  INTEGER NOT NULL DEFAULT 0,
            card      TEXT NOT NULL DEFAULT '',
            ckey      TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_space_messages_space ON ec_conn_space_messages(space_id, id);
        CREATE INDEX IF NOT EXISTS idx_ec_conn_space_messages_person ON ec_conn_space_messages(person_id, created_at);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_conn_space_messages_ckey ON ec_conn_space_messages(space_id, person_id, ckey) WHERE ckey <> '';
        -- «Voy / No puedo» de una tarjeta de evento (ec_conn_event_replies vive en endConnectReplyDb.js): si el mensaje se borra, sus votos también
        CREATE TRIGGER IF NOT EXISTS trg_ec_conn_space_msg_replies_del AFTER DELETE ON ec_conn_space_messages BEGIN DELETE FROM ec_conn_event_replies WHERE scope = 'space' AND msg_id = OLD.id; END;
        CREATE TABLE IF NOT EXISTS ec_conn_space_reads (
            space_id     INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            person_id    INTEGER NOT NULL,
            read_id      INTEGER NOT NULL DEFAULT 0,
            delivered_id INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (space_id, person_id)
        );
        CREATE TABLE IF NOT EXISTS ec_conn_space_prefs (
            space_id     INTEGER NOT NULL REFERENCES ec_space_spaces(id) ON DELETE CASCADE,
            person_id    INTEGER NOT NULL,
            notify_level TEXT NOT NULL,
            updated_at   TEXT NOT NULL,
            PRIMARY KEY (space_id, person_id)
        );
        CREATE TABLE IF NOT EXISTS ec_conn_person_prefs (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            receipts   INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );
    `);

    const pid = (v) => Number(v) || 0;
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const toIso = (stamp) => (stamp ? `${String(stamp).replace(' ', 'T')}Z` : '');
    const cryptoReady = () => fc.ready();

    // ---- quién puede ver qué ----
    // La persona como miembro ACTIVO de un espacio ACTIVO + desde cuándo puede ver (su entrada); si no, null: para ella ese espacio no existe
    function access(personId, spaceId) {
        const a = endSpaces.activeMember(spaceId, personId);
        return a ? { space: a.space, member: a.member, since: toIso(a.member.joined_at) } : null;
    }
    const nameOf = (m) => cn.firstName(endSpaces.nameOfMember(m));

    function mapMessage(r, ctx, viewerId) {
        const card = r.card_kind ? safeJson(fc.open(r.card, AAD_CARD(r.id))) : null;
        const m = ctx && ctx.members.get(r.person_id);
        return { id: r.id, mine: !!viewerId && r.person_id === pid(viewerId), text: r.body ? fc.open(r.body, AAD(r.id)) : '', at: r.created_at, by: m ? nameOf(m) : '', anonymous: !!(m && m.anonymous) || !m, card: card ? { kind: r.card_kind, id: r.card_ref, ...card } : null };
    }
    function safeJson(s) { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
    // Todas las personas que alguna vez estuvieron en el espacio, por número (para el nombre de quien escribió; quien salió como «Persona que salió» queda sin nombre)
    function memberMap(spaceId) {
        const map = new Map();
        for (const m of db.prepare('SELECT * FROM ec_space_members WHERE space_id = ?').all(pid(spaceId))) map.set(m.person_id, m);
        return { members: map };
    }

    // ---- ajustes de cada persona ----
    const receiptsOf = (personId) => { const r = db.prepare('SELECT receipts FROM ec_conn_person_prefs WHERE person_id = ?').get(pid(personId)); return r ? r.receipts === 1 : true; };
    function setReceipts(personId, on) {
        db.prepare(`INSERT INTO ec_conn_person_prefs (person_id, receipts, updated_at) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET receipts = excluded.receipts, updated_at = excluded.updated_at`).run(pid(personId), on ? 1 : 0, nowIso());
        return receiptsOf(personId);
    }
    const levelOf = (personId, spaceId) => { const r = db.prepare('SELECT notify_level FROM ec_conn_space_prefs WHERE person_id = ? AND space_id = ?').get(pid(personId), pid(spaceId)); return r && cs.LEVELS.includes(r.notify_level) ? r.notify_level : ''; };
    function setLevel(personId, spaceId, level) {
        if (!cs.LEVELS.includes(level)) return levelOf(personId, spaceId);
        db.prepare(`INSERT INTO ec_conn_space_prefs (space_id, person_id, notify_level, updated_at) VALUES (?, ?, ?, ?)
            ON CONFLICT(space_id, person_id) DO UPDATE SET notify_level = excluded.notify_level, updated_at = excluded.updated_at`).run(pid(spaceId), pid(personId), level, nowIso());
        return levelOf(personId, spaceId);
    }

    // ---- lecturas (los «sin leer» y las palomitas) ----
    const readRow = (spaceId, personId) => db.prepare('SELECT * FROM ec_conn_space_reads WHERE space_id = ? AND person_id = ?').get(pid(spaceId), pid(personId)) || { read_id: 0, delivered_id: 0 };
    const lastIdOf = (spaceId) => db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM ec_conn_space_messages WHERE space_id = ?').get(pid(spaceId)).m;
    function markRead(personId, spaceId) {
        const last = lastIdOf(spaceId);
        db.prepare(`INSERT INTO ec_conn_space_reads (space_id, person_id, read_id, delivered_id) VALUES (?, ?, ?, ?)
            ON CONFLICT(space_id, person_id) DO UPDATE SET read_id = MAX(read_id, excluded.read_id), delivered_id = MAX(delivered_id, excluded.delivered_id)`).run(pid(spaceId), pid(personId), last, last);
        return last;
    }
    // Le LLEGÓ todo lo que hay hasta ahora en el espacio (se anota al pedir la bandeja o la conversación; no es que lo haya leído)
    function markDelivered(personId, spaceId) {
        const last = lastIdOf(spaceId);
        db.prepare(`INSERT INTO ec_conn_space_reads (space_id, person_id, read_id, delivered_id) VALUES (?, ?, 0, ?)
            ON CONFLICT(space_id, person_id) DO UPDATE SET delivered_id = MAX(delivered_id, excluded.delivered_id)`).run(pid(spaceId), pid(personId), last);
    }
    // Los mensajes de OTRAS personas que ella todavía no lee y que puede ver (desde su entrada)
    function unreadOf(personId, spaceId, since) {
        const r = readRow(spaceId, personId);
        return db.prepare('SELECT COUNT(*) AS n FROM ec_conn_space_messages WHERE space_id = ? AND person_id <> ? AND id > ? AND created_at >= ?').get(pid(spaceId), pid(personId), r.read_id, since).n;
    }
    // Las palomitas de un mensaje PROPIO: 'sent' (✓), 'delivered' (✓✓ gris: le llegó a alguien) o 'seen' (✓✓ de color: lo leyeron todas las demás personas que dejan ver cuándo leen).
    // Si quien lo mandó apagó «Mostrar cuándo leí», nunca pasa de «entregado».
    function ticksFor(authorId, spaceId, ids) {
        const others = endSpaces.activeMembers(spaceId).filter((m) => m.person_id !== pid(authorId));
        const rows = others.map((m) => ({ ...readRow(spaceId, m.person_id), shows: receiptsOf(m.person_id) }));
        const authorShows = receiptsOf(authorId);
        const out = new Map();
        for (const id of ids) {
            let tick = 'sent';
            if (rows.some((r) => r.delivered_id >= id || r.read_id >= id)) tick = 'delivered';
            const watchers = rows.filter((r) => r.shows);
            if (authorShows && watchers.length && watchers.every((r) => r.read_id >= id)) tick = 'seen';
            out.set(id, tick);
        }
        return out;
    }

    // ---- mensajes ----
    // Guarda un mensaje (y su tarjeta, ya validada por quien llama). Devuelve { message, duplicate } o { error }.
    function addMessage(personId, spaceId, { text, card, key }) {
        const a = access(personId, spaceId);
        if (!a) return { error: 'NOT_FOUND' };
        if (key) {
            const dup = db.prepare('SELECT * FROM ec_conn_space_messages WHERE space_id = ? AND person_id = ? AND ckey = ?').get(pid(spaceId), pid(personId), key);
            if (dup) return { message: mapMessage(dup, memberMap(spaceId), personId), duplicate: true };
        }
        if (sentToday(personId, spaceId) >= cs.PER_DAY_MAX) return { error: 'DAY_LIMIT' };
        const now = nowIso();
        const id = db.transaction(() => {
            const info = db.prepare('INSERT INTO ec_conn_space_messages (space_id, person_id, body, card_kind, card_ref, card, ckey, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                .run(pid(spaceId), pid(personId), '', card ? card.kind : '', card ? card.id : 0, '', key || '', now);
            const rid = Number(info.lastInsertRowid);
            db.prepare('UPDATE ec_conn_space_messages SET body = ?, card = ? WHERE id = ?').run(text ? fc.seal(text, AAD(rid)) : '', card ? fc.seal(JSON.stringify(card.summary), AAD_CARD(rid)) : '', rid); // el id entra en el AAD: un texto copiado a otra fila ya no abre
            db.prepare(`INSERT INTO ec_conn_space_reads (space_id, person_id, read_id, delivered_id) VALUES (?, ?, ?, ?)
                ON CONFLICT(space_id, person_id) DO UPDATE SET read_id = MAX(read_id, excluded.read_id), delivered_id = MAX(delivered_id, excluded.delivered_id)`).run(pid(spaceId), pid(personId), rid, rid); // quien escribe ya leyó hasta su mensaje
            return rid;
        })();
        return { message: mapMessage(db.prepare('SELECT * FROM ec_conn_space_messages WHERE id = ?').get(id), memberMap(spaceId), personId), duplicate: false };
    }
    const sentToday = (personId, spaceId, nowMs = Date.now()) => db.prepare('SELECT COUNT(*) AS n FROM ec_conn_space_messages WHERE space_id = ? AND person_id = ? AND created_at >= ?')
        .get(pid(spaceId), pid(personId), new Date(nowMs - 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z')).n;

    // Una página de mensajes (los más nuevos primero, devueltos en orden de lectura) SOLO desde que la persona entró; con las palomitas de los suyos
    function listMessages(personId, spaceId, { before = 0, after = 0, limit = cn.PAGE_SIZE } = {}) {
        const a = access(personId, spaceId);
        if (!a) return null;
        const lim = Math.max(1, Math.min(100, Number(limit) || cn.PAGE_SIZE));
        let rows; let hasMore = false;
        if (after > 0) rows = db.prepare('SELECT * FROM ec_conn_space_messages WHERE space_id = ? AND id > ? AND created_at >= ? ORDER BY id LIMIT 100').all(pid(spaceId), after, a.since);
        else {
            const got = before > 0
                ? db.prepare('SELECT * FROM ec_conn_space_messages WHERE space_id = ? AND id < ? AND created_at >= ? ORDER BY id DESC LIMIT ?').all(pid(spaceId), before, a.since, lim + 1)
                : db.prepare('SELECT * FROM ec_conn_space_messages WHERE space_id = ? AND created_at >= ? ORDER BY id DESC LIMIT ?').all(pid(spaceId), a.since, lim + 1);
            hasMore = got.length > lim; rows = got.slice(0, lim).reverse();
        }
        const ctx = memberMap(spaceId);
        const mine = rows.filter((r) => r.person_id === pid(personId)).map((r) => r.id);
        const ticks = mine.length ? ticksFor(personId, spaceId, mine) : new Map();
        const showSeen = receiptsOf(personId);
        const messages = rows.map((r) => { const m = mapMessage(r, ctx, personId); if (m.mine) m.tick = !showSeen && ticks.get(r.id) === 'seen' ? 'delivered' : ticks.get(r.id); return m; });
        if (replies) replies.decorate('space', messages, personId); // conteos «Voy / No puedo» de las tarjetas de evento (sin nombres)
        return { messages, hasMore, members: endSpaces.activeMembers(spaceId).length };
    }

    // «Voy / No puedo»: solo en una tarjeta de EVENTO que mandó OTRA persona, de un espacio donde la persona SIGUE dentro y desde que entró (igual que leer). → { reply: {yes, no, mine} } o { error }: NOT_FOUND, OWN_CARD
    function setEventReply(personId, spaceId, messageId, answer) {
        const a = access(personId, spaceId); if (!a || !replies) return { error: 'NOT_FOUND' };
        const r = db.prepare('SELECT id, person_id, card_kind, created_at FROM ec_conn_space_messages WHERE id = ? AND space_id = ?').get(pid(messageId), pid(spaceId));
        if (!r || r.card_kind !== 'event' || r.created_at < a.since) return { error: 'NOT_FOUND' };
        if (r.person_id === pid(personId)) return { error: 'OWN_CARD' };
        const reply = replies.set('space', r.id, personId, answer);
        return reply ? { reply } : { error: 'BAD_REPLY' };
    }

    // ---- la bandeja: los espacios de la persona con su último mensaje y lo que le falta por leer ----
    function inbox(personId) {
        const rows = db.prepare(`SELECT s.* FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND m.status = 'active' AND s.status = 'active' ORDER BY s.id`).all(pid(personId));
        const out = [];
        for (const s of rows) {
            const a = access(personId, s.id); if (!a) continue;
            const last = db.prepare('SELECT * FROM ec_conn_space_messages WHERE space_id = ? AND created_at >= ? ORDER BY id DESC LIMIT 1').get(s.id, a.since);
            const ctx = last ? memberMap(s.id) : null;
            const lm = last ? mapMessage(last, ctx, personId) : null;
            markDelivered(personId, s.id);
            out.push({
                spaceId: s.id, name: s.name, members: endSpaces.activeMembers(s.id).length, unread: unreadOf(personId, s.id, a.since), level: levelOf(personId, s.id), at: lm ? lm.at : '',
                last: lm ? { mine: lm.mine, by: lm.by, text: lm.text ? cn.preview(lm.text) : '', card: lm.card ? lm.card.kind : '', cardTitle: lm.card ? lm.card.title || '' : '', at: lm.at } : null,
            });
        }
        return out;
    }
    // Lo que el icono de Conecta cuenta: lo que le falta por leer en los espacios NO silenciados (solo el número)
    function unreadForPerson(personId) {
        let n = 0;
        for (const s of db.prepare(`SELECT s.id FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND m.status = 'active' AND s.status = 'active'`).all(pid(personId))) {
            if (levelOf(personId, s.id) === 'mute' || isMuted(personId, s.id)) continue;
            const a = access(personId, s.id); if (a) n += unreadOf(personId, s.id, a.since);
        }
        return n;
    }
    // Para los avisos del teléfono y la campana: por cada espacio NO silenciado con mensajes de otras personas sin leer, el último de ellos (el texto solo si ella pidió el aviso «completo» de ese espacio)
    function unreadNotices(personId) {
        const out = [];
        for (const s of db.prepare(`SELECT s.id, s.name FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND m.status = 'active' AND s.status = 'active'`).all(pid(personId))) {
            const level = levelOf(personId, s.id);
            if (level === 'mute' || isMuted(personId, s.id)) continue;
            const a = access(personId, s.id); if (!a) continue;
            const r = readRow(s.id, personId);
            const m = db.prepare('SELECT * FROM ec_conn_space_messages WHERE space_id = ? AND person_id <> ? AND id > ? AND created_at >= ? ORDER BY id DESC LIMIT 1').get(s.id, pid(personId), r.read_id, a.since);
            if (!m) continue;
            const ctx = memberMap(s.id); const mm = mapMessage(m, ctx);
            const body = mm.text ? cn.preview(mm.text) : (mm.card ? mm.card.title || '' : '');
            out.push({ spaceId: s.id, spaceName: s.name, messageId: m.id, at: m.created_at, level: level || cs.LEVEL_DEFAULT, text: (level === 'full' && body) ? `${mm.by ? `${mm.by}: ` : ''}${body}` : '' });
        }
        return out;
    }

    // ---- tarjetas (pieza 5): se validan AQUÍ, en el servidor, con lo que la persona tiene de verdad ----
    // → { card: { kind, id, summary } } o { error }: NOT_FOUND (no es suyo / no existe), NOT_SHARED (la nota aún no se comparte con todo el espacio), NO_SERVICE (el servicio no está disponible)
    function buildCard(personId, spaceId, kind, id) {
        if (kind === 'event') {
            if (!endCalendar) return { error: 'NO_SERVICE' };
            const ev = endCalendar.getEvent(personId, id);
            if (!ev) return { error: 'NOT_FOUND' };
            return { card: { kind, id: ev.id, summary: cs.cardSummary('event', ev) } };
        }
        if (kind === 'note') {
            if (!endNotes || !endNotesShare) return { error: 'NO_SERVICE' };
            const n = endNotes.getNote(personId, id);
            if (!n) return { error: 'NOT_FOUND' };
            const others = endSpaces.activeMembers(spaceId).filter((m) => m.person_id !== pid(personId));
            if (!others.length || !others.every((m) => endNotesShare.accessOf(m.person_id, n.id))) return { error: 'NOT_SHARED' };
            return { card: { kind, id: n.id, summary: cs.cardSummary('note', { title: n.title, list: n.kind === 'list' || (n.items && n.items.length > 0) }) } };
        }
        return { error: 'BAD_CARD' };
    }
    // Lo que SU Calendario y SUS Notas ofrecen para poner en una tarjeta (títulos y fechas, nunca el contenido de una nota): los próximos eventos y las notas ya compartidas con TODO el espacio
    function shareables(personId, spaceId, { today = '' } = {}) {
        const a = access(personId, spaceId); if (!a) return null;
        const out = { events: [], notes: [], eventsOn: !!endCalendar, notesOn: !!(endNotes && endNotesShare) };
        if (endCalendar && /^\d{4}-\d{2}-\d{2}$/.test(today)) {
            const to = new Date(Date.parse(`${today}T00:00:00Z`) + 90 * 86400000).toISOString().slice(0, 10);
            out.events = endCalendar.eventsIn(personId, today, to).slice(0, 25).map((e) => ({ id: e.id, title: cs.clipTitle(e.title), day: e.day, startTime: e.startTime || '' }));
        }
        if (endNotes && endNotesShare) {
            const others = endSpaces.activeMembers(spaceId).filter((m) => m.person_id !== pid(personId));
            if (others.length) {
                const list = endNotes.listNotes(personId, { limit: 60 });
                const rows = Array.isArray(list) ? list : (list && list.notes) || [];
                out.notes = rows.filter((n) => others.every((m) => endNotesShare.accessOf(m.person_id, n.id))).slice(0, 25).map((n) => ({ id: n.id, title: cs.clipTitle(n.title) }));
            }
        }
        return out;
    }

    // ---- PIEZA 7 · el buscador: mensajes de los espacios a los que la persona pertenece (solo desde que entró), con tope de mensajes revisados ----
    function searchMessages(personId, norm, { perSpace = cn.SEARCH_PER_THREAD, budget = cn.SEARCH_BUDGET, limit = cn.SEARCH_RESULTS } = {}) {
        const rows = db.prepare(`SELECT s.* FROM ec_space_members m JOIN ec_space_spaces s ON s.id = m.space_id WHERE m.person_id = ? AND m.status = 'active' AND s.status = 'active' ORDER BY s.id`).all(pid(personId));
        const hits = []; let left = budget;
        for (const s of rows) {
            if (left <= 0) break;
            const a = access(personId, s.id); if (!a) continue;
            const got = db.prepare('SELECT * FROM ec_conn_space_messages WHERE space_id = ? AND created_at >= ? ORDER BY id DESC LIMIT ?').all(s.id, a.since, Math.min(cn.SEARCH_SCAN, left));
            left -= got.length;
            const ctx = memberMap(s.id);
            let n = 0;
            for (const r of got) {
                const m = mapMessage(r, ctx, personId);
                const hay = `${m.text || ''} ${m.card && m.card.title ? m.card.title : ''}`;
                if (!cn.fold(hay).includes(norm)) continue;
                hits.push({ spaceId: s.id, spaceName: s.name, messageId: m.id, at: m.at, by: m.mine ? '' : m.by, mine: m.mine, text: m.text || (m.card && m.card.title) || '' });
                if (++n >= perSpace) break;
            }
        }
        return hits.sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : y.messageId - x.messageId)).slice(0, limit);
    }

    // ---- cuenta borrada ----
    const purgePerson = db.transaction((personId) => {
        db.prepare('DELETE FROM ec_conn_space_messages WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_conn_space_reads WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_conn_space_prefs WHERE person_id = ?').run(pid(personId));
        return true;
    });
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(purgePerson);

    // Totales ANÓNIMOS por mes para el equipo de SGN: cuántos mensajes de espacios; jamás de qué espacio ni de quién
    const aggregate = () => ({ messages: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_space_messages').get().n });
    // «Descargar mis datos»: lo que la persona escribió en espacios (su propio texto y sus tarjetas, nunca lo de las demás)
    // `limit` = tope de mensajes (los MÁS RECIENTES; en orden de lectura). El resumen del evento lleva su fecha y hora para que la descarga las cuente.
    function exportOf(personId, limit = 100000) {
        return db.prepare('SELECT * FROM (SELECT * FROM ec_conn_space_messages WHERE person_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id').all(pid(personId), Math.max(1, Math.min(100000, Number(limit) || 100000))).map((r) => {
            const m = mapMessage(r, null);
            return { spaceId: r.space_id, at: r.created_at, text: m.text, card: m.card ? { kind: m.card.kind, title: m.card.title || '', day: m.card.day || '', endDay: m.card.endDay || '', startTime: m.card.startTime || '', endTime: m.card.endTime || '' } : null };
        });
    }
    // Sus respuestas «Voy / No puedo» a tarjetas de evento de ESTE módulo (el título y la fecha del evento + su respuesta; nada de lo que otras personas respondieron)
    function exportReplies(personId, limit = 5000) {
        if (!replies) return [];
        return db.prepare("SELECT r.msg_id, r.answer, r.updated_at, m.space_id, m.card, m.id AS mid FROM ec_conn_event_replies r JOIN ec_conn_space_messages m ON m.id = r.msg_id WHERE r.scope = 'space' AND r.person_id = ? AND m.card_kind = 'event' ORDER BY r.updated_at DESC, r.msg_id DESC LIMIT ?").all(pid(personId), Math.max(1, Math.min(5000, Number(limit) || 5000))).reverse().map((r) => {
            const c = safeJson(fc.open(r.card, AAD_CARD(r.mid))) || {};
            return { spaceId: r.space_id, at: r.updated_at, answer: r.answer, title: c.title || '', day: c.day || '', endDay: c.endDay || '', startTime: c.startTime || '', endTime: c.endTime || '' };
        });
    }
    const hasData = (personId) => !!db.prepare('SELECT 1 FROM ec_conn_space_messages WHERE person_id = ? LIMIT 1').get(pid(personId));
    const dataCounts = (personId) => ({ spaceMessages: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_space_messages WHERE person_id = ?').get(pid(personId)).n });

    return { cryptoReady, searchMessages, access, addMessage, sentToday, listMessages, inbox, unreadForPerson, unreadNotices, markRead, markDelivered, levelOf, setLevel, receiptsOf, setReceipts, buildCard, shareables, purgePerson, aggregate, exportOf, exportReplies, dataCounts, hasData, setEventReply };
};
