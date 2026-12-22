'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 1 (persona ↔ negocio): las tablas y el acceso a la base. Las reglas puras viven en endConnect.js; las rutas en endConnectRoutes.js (la persona, App 2) y
// endConnectBusinessRoutes.js (el negocio, Mis clientes). El interruptor GLOBAL «Conecta» (apagado por omisión) vive en system_state: mientras esté cerrado el servicio sale «Próximamente» en Servicios y nadie escribe.
//
//   ec_conn_threads    UNA conversación por persona y negocio (client_id + person_id únicos). Guarda hasta qué mensaje leyó cada lado (para los «sin leer»); jamás texto.
//   ec_conn_messages   cada mensaje, con su lado ('person' o 'biz'), el nombre de pila de quien contestó por el negocio y el TEXTO CIFRADO (AES-256-GCM, llave CONNECT_ENC_KEY, fieldCrypto.js: AAD = tabla|columna|id).
//                      Sin llave buena NO se lee ni se escribe nada en claro (falla cerrado). El texto nunca va a bitácoras ni al historial.
//
//   ec_conn_chat_prefs / ec_conn_blocks / ec_conn_status / ec_conn_reports (piezas 6 y 7, lote 3): apodo (cifrado), color, fondo, fijar y silenciar POR CONVERSACIÓN; negocios bloqueados y sus reportes para el equipo de Umbral; tu estado y «No molestar».
//   ec_conn_announcements / ec_conn_ann_recipients (pieza 2): los comunicados con «Enterado» (título y texto cifrados) y quién los recibió y dio «Enterado»; ec_conn_prefs (pieza 3): cuánto dice el aviso del celular de cada conversación.
//
// Son CAPTURAS de las personas: se van con ellas (ON DELETE CASCADE) y con el Reinicio del Sistema. Un negocio que quita el vínculo con la persona deja la conversación oculta para los dos lados (no se borra): si se vuelven a ligar, reaparece.
// ---------------------------------------------------------------------------
const cn = require('./endConnect');
const { fromEnv } = require('./fieldCrypto');

const SWITCH_KEY = 'mi_connect_enabled';
const PEOPLE_SWITCH_KEY = require('./endConnectPeople').SWITCH_KEY; // 'mi_connect_people_enabled'

module.exports = function createEndConnectDb(db, { endPersons, crypto: cryptoOverride } = {}) {
    // La llave se lee UNA vez, del entorno (o la pasa una prueba). Nunca se guarda en otro lado ni se escribe en logs.
    const fc = cryptoOverride || fromEnv('CONNECT_ENC_KEY');
    const AAD = (id) => `ec_conn_messages|body|${id}`;
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_conn_threads (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            person_id      INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            customer_id    INTEGER NOT NULL REFERENCES ec_customers(id) ON DELETE CASCADE,
            created_at     TEXT NOT NULL,
            last_at        TEXT NOT NULL,
            person_read_id INTEGER NOT NULL DEFAULT 0,
            biz_read_id    INTEGER NOT NULL DEFAULT 0,
            UNIQUE(client_id, person_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_threads_person ON ec_conn_threads(person_id, last_at);
        CREATE INDEX IF NOT EXISTS idx_ec_conn_threads_client ON ec_conn_threads(client_id, last_at);
        CREATE TABLE IF NOT EXISTS ec_conn_messages (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            thread_id   INTEGER NOT NULL REFERENCES ec_conn_threads(id) ON DELETE CASCADE,
            side        TEXT NOT NULL CHECK (side IN ('person', 'biz')),
            sender_name TEXT NOT NULL DEFAULT '',
            body        TEXT NOT NULL DEFAULT '',
            ckey        TEXT NOT NULL DEFAULT '',
            created_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_messages_thread ON ec_conn_messages(thread_id, id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_conn_messages_ckey ON ec_conn_messages(thread_id, side, ckey) WHERE ckey <> '';
        -- Pieza 2 (comunicados con «Enterado»): lo que el negocio manda a TODOS sus clientes ligados (título y texto CIFRADOS, igual que los mensajes) y, por persona, si ya dio «Enterado». El negocio solo ve el CONTEO.
        CREATE TABLE IF NOT EXISTS ec_conn_announcements (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            title       TEXT NOT NULL DEFAULT '',
            body        TEXT NOT NULL DEFAULT '',
            author_name TEXT NOT NULL DEFAULT '',
            ckey        TEXT NOT NULL DEFAULT '',
            recipients  INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL,
            retired_at  TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_ann_client ON ec_conn_announcements(client_id, id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_conn_ann_ckey ON ec_conn_announcements(client_id, ckey) WHERE ckey <> '';
        CREATE TABLE IF NOT EXISTS ec_conn_ann_recipients (
            announcement_id INTEGER NOT NULL REFERENCES ec_conn_announcements(id) ON DELETE CASCADE,
            person_id       INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            enterado_at     TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (announcement_id, person_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_ann_rec_person ON ec_conn_ann_recipients(person_id, announcement_id);
        -- Pieza 3 (avisos de mensajes): cuánto dice el aviso de la pantalla de bloqueo, por conversación (persona + negocio). Sin fila = «con el nombre» (de fábrica).
        CREATE TABLE IF NOT EXISTS ec_conn_prefs (
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            notify_level TEXT NOT NULL DEFAULT '',
            updated_at   TEXT NOT NULL,
            PRIMARY KEY (person_id, client_id)
        );
        -- Piezas 6 y 7 (lote 3): lo que SOLO ve la persona. Apodo CIFRADO; color/fondo de una lista corta; fijar; silenciar hasta una hora. kind = 'biz' (ref_id = client_id), 'space' (ref_id = id del espacio) o, desde el lote 4, 'person' (ref_id = id de la conexión con esa persona).
        CREATE TABLE IF NOT EXISTS ec_conn_chat_prefs (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL CHECK (kind IN ('biz', 'space', 'person')),
            ref_id     INTEGER NOT NULL,
            nick       TEXT NOT NULL DEFAULT '',
            color      TEXT NOT NULL DEFAULT '',
            bg         TEXT NOT NULL DEFAULT '',
            pinned     INTEGER NOT NULL DEFAULT 0,
            mute_until TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL,
            UNIQUE(person_id, kind, ref_id)
        );
        -- Negocios que la persona bloqueó: no recibe sus mensajes, avisos ni comunicados (y ellos no le escriben).
        CREATE TABLE IF NOT EXISTS ec_conn_blocks (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            PRIMARY KEY (person_id, client_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_blocks_client ON ec_conn_blocks(client_id);
        -- Reportes al equipo de Umbral (al «Bloquear y reportar»). El equipo NUNCA ve quién reportó; si la persona borra su cuenta, sus reportes se borran con ella («Borrar mis datos» borra TODO lo suyo).
        CREATE TABLE IF NOT EXISTS ec_conn_reports (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id     INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id     INTEGER REFERENCES clients(id) ON DELETE SET NULL,
            business_name TEXT NOT NULL DEFAULT '',
            reason        TEXT NOT NULL,
            note          TEXT NOT NULL DEFAULT '',
            created_at    TEXT NOT NULL,
            handled_at    TEXT NOT NULL DEFAULT '',
            handled_by    TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_reports_at ON ec_conn_reports(created_at);
        -- Tu estado (Disponible, En el trabajo, En una junta, No molestar) y quién lo ve. Un negocio nunca lo ve.
        CREATE TABLE IF NOT EXISTS ec_conn_status (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            state      TEXT NOT NULL DEFAULT 'available',
            until      TEXT NOT NULL DEFAULT '',
            visible_to TEXT NOT NULL DEFAULT 'people',
            updated_at TEXT NOT NULL
        );
    `);

    // Lote 4 (pieza 8): una conversación con otra PERSONA también se personaliza. SQLite no cambia un CHECK: en una base que ya tenía la tabla se reconstruye UNA vez (mismas columnas, mismo orden, mismos datos).
    const prefsSql = (db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'ec_conn_chat_prefs'").get() || {}).sql || '';
    if (prefsSql && !prefsSql.includes("'person'")) {
        db.transaction(() => {
            db.exec(prefsSql.replace('ec_conn_chat_prefs', 'ec_conn_chat_prefs_new').replace("('biz', 'space')", "('biz', 'space', 'person')"));
            db.exec('INSERT INTO ec_conn_chat_prefs_new SELECT * FROM ec_conn_chat_prefs; DROP TABLE ec_conn_chat_prefs; ALTER TABLE ec_conn_chat_prefs_new RENAME TO ec_conn_chat_prefs;');
        })();
    }
    // Lote 4: los reportes también pueden ser de una PERSONA (kind = 'person'; el equipo ve su número, nunca su celular ni quién reportó)
    const repCols = db.prepare('PRAGMA table_info(ec_conn_reports)').all().map((c) => c.name);
    if (!repCols.includes('kind')) db.exec("ALTER TABLE ec_conn_reports ADD COLUMN kind TEXT NOT NULL DEFAULT 'biz'");
    if (!repCols.includes('target_person_id')) db.exec('ALTER TABLE ec_conn_reports ADD COLUMN target_person_id INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL');

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
    // Lote 4: el chat de persona con persona tiene su PROPIO interruptor (apagado por omisión): se abre aparte de Conecta, después de la revisión del abogado. Solo vale con Conecta abierto.
    const peopleEnabled = () => isEnabled() && readSetting(PEOPLE_SWITCH_KEY) === '1';
    const peopleSwitchOn = () => readSetting(PEOPLE_SWITCH_KEY) === '1';
    function setPeopleEnabled(on) { writeSetting(PEOPLE_SWITCH_KEY, on ? '1' : '0'); return peopleSwitchOn(); }
    const cryptoReady = () => fc.ready();
    const cryptoState = () => fc.state();

    const mapThread = (r) => (r ? { id: r.id, clientId: r.client_id, personId: r.person_id, customerId: r.customer_id, createdAt: r.created_at, lastAt: r.last_at, personReadId: r.person_read_id, bizReadId: r.biz_read_id } : null);
    const getThread = (clientId, personId) => mapThread(db.prepare('SELECT * FROM ec_conn_threads WHERE client_id = ? AND person_id = ?').get(Number(clientId) || 0, Number(personId) || 0));
    const getThreadById = (id) => mapThread(db.prepare('SELECT * FROM ec_conn_threads WHERE id = ?').get(Number(id) || 0));
    // El vínculo vigente persona ↔ negocio (sin él no hay conversación visible)
    const linkOf = (clientId, personId) => (endPersons ? endPersons.listLinks(personId).find((l) => l.clientId === Number(clientId)) || null : null);
    const linkedRow = (threadId) => db.prepare(`SELECT t.id FROM ec_conn_threads t JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id WHERE t.id = ?`).get(Number(threadId) || 0);

    const mapMessage = (r) => ({ id: r.id, threadId: r.thread_id, side: r.side, senderName: r.sender_name, text: fc.open(r.body, AAD(r.id)), at: r.created_at });
    const lastMessageOf = (threadId) => { const r = db.prepare('SELECT * FROM ec_conn_messages WHERE thread_id = ? ORDER BY id DESC LIMIT 1').get(threadId); return r ? mapMessage(r) : null; };

    // La conversación con ese negocio; si no existe, se crea (solo si la persona está ligada a él: lo revisa quien llama)
    function ensureThread(clientId, personId, customerId) {
        const cur = getThread(clientId, personId);
        const now = nowIso();
        if (cur) {
            if (cur.customerId !== customerId) db.prepare('UPDATE ec_conn_threads SET customer_id = ? WHERE id = ?').run(customerId, cur.id);
            return getThread(clientId, personId);
        }
        db.prepare('INSERT INTO ec_conn_threads (client_id, person_id, customer_id, created_at, last_at) VALUES (?, ?, ?, ?, ?)').run(clientId, personId, customerId, now, now);
        return getThread(clientId, personId);
    }

    // Guarda un mensaje (cifrado). La clave de reintento evita duplicarlo si la app lo manda dos veces. Devuelve { message, duplicate } o { error }.
    function addMessage(threadId, side, text, { senderName = '', key = '' } = {}) {
        if (!cn.SIDES.includes(side)) return { error: 'BAD_SIDE' };
        const t = getThreadById(threadId);
        if (!t) return { error: 'NOT_FOUND' };
        if (key) {
            const dup = db.prepare('SELECT * FROM ec_conn_messages WHERE thread_id = ? AND side = ? AND ckey = ?').get(threadId, side, key);
            if (dup) return { message: mapMessage(dup), duplicate: true };
        }
        const now = nowIso();
        const out = db.transaction(() => {
            const info = db.prepare('INSERT INTO ec_conn_messages (thread_id, side, sender_name, body, ckey, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(threadId, side, side === 'biz' ? cn.firstName(senderName) : '', '', key, now);
            const id = Number(info.lastInsertRowid);
            db.prepare('UPDATE ec_conn_messages SET body = ? WHERE id = ?').run(fc.seal(text, AAD(id)), id); // el id entra en el AAD: un texto copiado a otra fila ya no abre
            // quien escribe ya leyó hasta su propio mensaje
            db.prepare(`UPDATE ec_conn_threads SET last_at = ?, ${side === 'person' ? 'person_read_id' : 'biz_read_id'} = ? WHERE id = ?`).run(now, id, threadId);
            return id;
        })();
        return { message: mapMessage(db.prepare('SELECT * FROM ec_conn_messages WHERE id = ?').get(out)), duplicate: false };
    }
    // Cuántos mensajes mandó la persona a ese negocio en las últimas 24 horas (tope contra abuso)
    const sentToday = (threadId, side, nowMs = Date.now()) => db.prepare('SELECT COUNT(*) AS n FROM ec_conn_messages WHERE thread_id = ? AND side = ? AND created_at >= ?').get(threadId, side, new Date(nowMs - 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z')).n;

    // Una página de mensajes, de los más nuevos a los más viejos (se devuelven en orden de lectura). before = id del más viejo que ya se tiene.
    function listMessages(threadId, { before = 0, limit = cn.PAGE_SIZE } = {}) {
        const lim = Math.max(1, Math.min(100, Number(limit) || cn.PAGE_SIZE));
        const rows = before > 0
            ? db.prepare('SELECT * FROM ec_conn_messages WHERE thread_id = ? AND id < ? ORDER BY id DESC LIMIT ?').all(threadId, before, lim + 1)
            : db.prepare('SELECT * FROM ec_conn_messages WHERE thread_id = ? ORDER BY id DESC LIMIT ?').all(threadId, lim + 1);
        const hasMore = rows.length > lim;
        return { messages: rows.slice(0, lim).reverse().map(mapMessage), hasMore };
    }
    // Los mensajes más nuevos que el último que ya se tiene (para refrescar sin volver a pedir todo)
    const listAfter = (threadId, after) => db.prepare('SELECT * FROM ec_conn_messages WHERE thread_id = ? AND id > ? ORDER BY id LIMIT 100').all(threadId, Number(after) || 0).map(mapMessage);
    function markRead(threadId, side) {
        const col = side === 'person' ? 'person_read_id' : 'biz_read_id';
        const last = db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM ec_conn_messages WHERE thread_id = ?').get(threadId).m;
        db.prepare(`UPDATE ec_conn_threads SET ${col} = MAX(${col}, ?) WHERE id = ?`).run(last, threadId);
        return last;
    }
    const unreadOf = (t, forSide) => db.prepare('SELECT COUNT(*) AS n FROM ec_conn_messages WHERE thread_id = ? AND side = ? AND id > ?').get(t.id, forSide === 'person' ? 'biz' : 'person', forSide === 'person' ? t.personReadId : t.bizReadId).n;

    // La bandeja de la PERSONA: sus conversaciones con negocios a los que SIGUE ligada, la más reciente primero. Sin texto completo: solo la vista previa del último mensaje.
    function inboxOfPerson(personId) {
        const rows = db.prepare(`SELECT t.* FROM ec_conn_threads t JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id
            WHERE t.person_id = ? AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = t.person_id AND b.client_id = t.client_id) ORDER BY t.last_at DESC, t.id DESC LIMIT 200`).all(Number(personId) || 0).map(mapThread);
        return rows.map((t) => { const last = lastMessageOf(t.id); return { thread: t, unread: unreadOf(t, 'person'), last: last ? { side: last.side, text: cn.preview(last.text), at: last.at } : null }; });
    }
    // Lo que cuenta el icono de Conecta: sin lo de negocios bloqueados ni de conversaciones silenciadas (cada una sigue mostrando sus propios «sin leer» en la bandeja)
    const unreadForPerson = (personId) => db.prepare(`SELECT t.* FROM ec_conn_threads t JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id WHERE t.person_id = ?
        AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = t.person_id AND b.client_id = t.client_id)`).all(Number(personId) || 0)
        .map(mapThread).filter((t) => !mutedNow(personId, 'biz', t.clientId)).reduce((sum, t) => sum + unreadOf(t, 'person'), 0);

    // La bandeja del NEGOCIO: las conversaciones de sus clientes AÚN ligados, la más reciente primero (nombre y celular tapado de la persona, los que el negocio ya conoce)
    function inboxOfBusiness(clientId) {
        const rows = db.prepare(`SELECT t.*, c.name AS customer_name, c.phone AS customer_phone FROM ec_conn_threads t
            JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id JOIN ec_customers c ON c.id = t.customer_id AND c.client_id = t.client_id
            WHERE t.client_id = ? ORDER BY t.last_at DESC, t.id DESC LIMIT 300`).all(Number(clientId) || 0);
        return rows.map((r) => { const t = mapThread(r); const last = lastMessageOf(t.id); return { thread: t, customerName: r.customer_name, customerPhone: r.customer_phone, unread: unreadOf(t, 'biz'), blocked: isBlocked(t.personId, t.clientId), last: last ? { side: last.side, text: cn.preview(last.text), at: last.at } : null }; });
    }
    const unreadForBusiness = (clientId) => inboxOfBusiness(clientId).reduce((sum, r) => sum + r.unread, 0);
    // Una conversación del negocio por su id (solo si es de ESE negocio y la persona sigue ligada)
    function threadOfBusiness(clientId, threadId) {
        const t = getThreadById(threadId);
        if (!t || t.clientId !== Number(clientId) || !linkedRow(t.id)) return null;
        const c = db.prepare('SELECT name, phone FROM ec_customers WHERE id = ? AND client_id = ?').get(t.customerId, t.clientId);
        return c ? { thread: t, customerName: c.name, customerPhone: c.phone, blocked: isBlocked(t.personId, t.clientId) } : null;
    }

    // ---- PIEZA 2 · comunicados con «Enterado» ----
    // El tope de comunicados por mes y por negocio vive en system_state (KEEP en el Reinicio). Sin fila o vacío = SIN tope (no se inventó ninguna cifra); lo define el equipo de SGN en Web › UMBRAL › Conecta.
    const ANN_CAP_KEY = 'mi_connect_ann_cap';
    function annCap() { const v = readSetting(ANN_CAP_KEY); const r = cn.readCap(v == null ? '' : v); return r.cap || null; }
    function setAnnCap(cap) {
        if (cap == null) db.prepare('DELETE FROM system_state WHERE key = ?').run(ANN_CAP_KEY); else writeSetting(ANN_CAP_KEY, cap);
        return annCap();
    }
    const monthOf = (nowMs = Date.now()) => new Date(nowMs).toISOString().slice(0, 7); // el mes se cuenta en UTC, como los totales por mes
    const annSentThisMonth = (clientId, nowMs = Date.now()) => db.prepare('SELECT COUNT(*) AS n FROM ec_conn_announcements WHERE client_id = ? AND substr(created_at, 1, 7) = ?').get(Number(clientId) || 0, monthOf(nowMs)).n;
    const AAD_T = (id) => `ec_conn_announcements|title|${id}`;
    const AAD_B = (id) => `ec_conn_announcements|body|${id}`;
    const mapAnn = (r) => ({ id: r.id, clientId: r.client_id, title: fc.open(r.title, AAD_T(r.id)), text: fc.open(r.body, AAD_B(r.id)), authorName: r.author_name, recipients: r.recipients, at: r.created_at, retired: !!r.retired_at, enteradoAt: r.enterado_at || '' });
    // A cuántas personas les llegaría un comunicado AHORA: las que siguen ligadas al negocio (una persona demo nunca cuenta)
    const audienceOf = (clientId) => db.prepare('SELECT COUNT(*) AS n FROM ec_person_links l JOIN ec_persons p ON p.id = l.person_id WHERE l.client_id = ? AND p.is_demo = 0 AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = l.person_id AND b.client_id = l.client_id)').get(Number(clientId) || 0).n;
    // Manda un comunicado a TODOS los clientes ligados del negocio (un renglón por persona, fijado al momento de mandarlo). La clave de reintento evita duplicarlo. → { announcement, duplicate } | { error: 'CAP' | 'NOBODY' }
    function createAnnouncement(clientId, { title, text, authorName = '', key = '' }, nowMs = Date.now()) {
        const cid = Number(clientId) || 0;
        if (key) { const dup = db.prepare('SELECT * FROM ec_conn_announcements WHERE client_id = ? AND ckey = ?').get(cid, key); if (dup) return { announcement: mapAnn(dup), duplicate: true }; }
        return db.transaction(() => {
            const cap = annCap();
            if (cap && annSentThisMonth(cid, nowMs) >= cap) return { error: 'CAP', cap };
            const people = db.prepare('SELECT l.person_id FROM ec_person_links l JOIN ec_persons p ON p.id = l.person_id WHERE l.client_id = ? AND p.is_demo = 0 AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = l.person_id AND b.client_id = l.client_id)').all(cid).map((r) => r.person_id);
            if (!people.length) return { error: 'NOBODY' };
            const now = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
            const info = db.prepare('INSERT INTO ec_conn_announcements (client_id, title, body, author_name, ckey, recipients, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(cid, '', '', cn.firstName(authorName), key, people.length, now);
            const id = Number(info.lastInsertRowid);
            db.prepare('UPDATE ec_conn_announcements SET title = ?, body = ? WHERE id = ?').run(fc.seal(title, AAD_T(id)), fc.seal(text, AAD_B(id)), id);
            const ins = db.prepare('INSERT INTO ec_conn_ann_recipients (announcement_id, person_id) VALUES (?, ?)');
            people.forEach((pid) => ins.run(id, pid));
            return { announcement: mapAnn(db.prepare('SELECT * FROM ec_conn_announcements WHERE id = ?').get(id)), duplicate: false };
        })();
    }
    // Lo que ve el NEGOCIO: sus comunicados con cuántos dieron «Enterado» (solo el número; jamás quién)
    function listAnnouncementsOfBusiness(clientId) {
        const rows = db.prepare(`SELECT a.*, (SELECT COUNT(*) FROM ec_conn_ann_recipients r WHERE r.announcement_id = a.id AND r.enterado_at <> '') AS enterados
            FROM ec_conn_announcements a WHERE a.client_id = ? ORDER BY a.id DESC LIMIT ?`).all(Number(clientId) || 0, cn.ANN_LIST_MAX);
        return rows.map((r) => ({ ...mapAnn(r), enterados: r.enterados }));
    }
    const getAnnouncementOfBusiness = (clientId, id) => { const r = db.prepare('SELECT * FROM ec_conn_announcements WHERE id = ? AND client_id = ?').get(Number(id) || 0, Number(clientId) || 0); return r ? mapAnn(r) : null; };
    function retireAnnouncement(clientId, id, nowMs = Date.now()) {
        const a = getAnnouncementOfBusiness(clientId, id);
        if (!a) return null;
        if (!a.retired) db.prepare('UPDATE ec_conn_announcements SET retired_at = ? WHERE id = ?').run(new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z'), a.id);
        return getAnnouncementOfBusiness(clientId, id);
    }
    // Lo que ve la PERSONA: los comunicados que le mandaron los negocios a los que SIGUE ligada y que no fueron retirados; los que esperan su «Enterado» primero. Opcional: solo los de un negocio.
    function listAnnouncementsOfPerson(personId, { clientId = 0, limit = cn.ANN_LIST_MAX, onlyPending = false } = {}) {
        const rows = db.prepare(`SELECT a.*, r.enterado_at FROM ec_conn_ann_recipients r JOIN ec_conn_announcements a ON a.id = r.announcement_id
            JOIN ec_person_links l ON l.person_id = r.person_id AND l.client_id = a.client_id
            WHERE r.person_id = ? AND a.retired_at = '' AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = r.person_id AND b.client_id = a.client_id) ${onlyPending ? "AND r.enterado_at = ''" : ''} ${clientId ? 'AND a.client_id = ?' : ''} ORDER BY a.id DESC LIMIT ?`).all(...[Number(personId) || 0, ...(clientId ? [Number(clientId)] : []), Math.max(1, Math.min(cn.ANN_LIST_MAX, Number(limit) || cn.ANN_LIST_MAX))]);
        return rows.map(mapAnn);
    }
    const getAnnouncementOfPerson = (personId, id) => {
        const r = db.prepare(`SELECT a.*, r.enterado_at FROM ec_conn_ann_recipients r JOIN ec_conn_announcements a ON a.id = r.announcement_id
            JOIN ec_person_links l ON l.person_id = r.person_id AND l.client_id = a.client_id WHERE r.person_id = ? AND a.id = ? AND a.retired_at = ''
            AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = r.person_id AND b.client_id = a.client_id)`).get(Number(personId) || 0, Number(id) || 0);
        return r ? mapAnn(r) : null;
    };
    // «Enterado»: queda anotado una sola vez (volver a tocarlo no cambia la fecha). → el comunicado ya al día, o null si no es suyo
    function markEnterado(personId, id, nowMs = Date.now()) {
        const a = getAnnouncementOfPerson(personId, id);
        if (!a) return null;
        if (!a.enteradoAt) db.prepare("UPDATE ec_conn_ann_recipients SET enterado_at = ? WHERE announcement_id = ? AND person_id = ? AND enterado_at = ''").run(new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z'), a.id, Number(personId));
        return getAnnouncementOfPerson(personId, id);
    }
    const pendingAnnouncementsOf = (personId) => db.prepare(`SELECT COUNT(*) AS n FROM ec_conn_ann_recipients r JOIN ec_conn_announcements a ON a.id = r.announcement_id
        JOIN ec_person_links l ON l.person_id = r.person_id AND l.client_id = a.client_id WHERE r.person_id = ? AND a.retired_at = '' AND r.enterado_at = ''
        AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = r.person_id AND b.client_id = a.client_id)`).get(Number(personId) || 0).n;

    // ---- PIEZA 3 · cuánto dice el aviso de cada conversación ----
    const levelOf = (personId, clientId) => { const r = db.prepare('SELECT notify_level FROM ec_conn_prefs WHERE person_id = ? AND client_id = ?').get(Number(personId) || 0, Number(clientId) || 0); return r && cn.NOTIFY_LEVELS.includes(r.notify_level) ? r.notify_level : ''; };
    function setLevel(personId, clientId, level) {
        if (!cn.NOTIFY_LEVELS.includes(level)) return levelOf(personId, clientId);
        db.prepare(`INSERT INTO ec_conn_prefs (person_id, client_id, notify_level, updated_at) VALUES (?, ?, ?, ?)
            ON CONFLICT(person_id, client_id) DO UPDATE SET notify_level = excluded.notify_level, updated_at = excluded.updated_at`).run(Number(personId), Number(clientId), level, nowIso());
        return levelOf(personId, clientId);
    }
    // Para los avisos del teléfono y la campana: por cada conversación con mensajes del negocio que la persona todavía no lee, el último de ellos (sin el texto, salvo que ella pidiera el aviso «completo»)
    function unreadMessageNotices(personId) {
        const rows = db.prepare(`SELECT t.id AS thread_id, t.client_id, t.person_read_id, (SELECT MAX(m.id) FROM ec_conn_messages m WHERE m.thread_id = t.id AND m.side = 'biz') AS last_biz
            FROM ec_conn_threads t JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id WHERE t.person_id = ?
            AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = t.person_id AND b.client_id = t.client_id)`).all(Number(personId) || 0);
        const out = [];
        for (const r of rows) {
            if (!r.last_biz || r.last_biz <= r.person_read_id) continue;
            if (mutedNow(personId, 'biz', r.client_id)) continue; // silenciada: ni campana ni teléfono
            const m = db.prepare('SELECT * FROM ec_conn_messages WHERE id = ?').get(r.last_biz);
            const level = levelOf(personId, r.client_id);
            out.push({ threadId: r.thread_id, clientId: r.client_id, messageId: m.id, at: m.created_at, level, text: level === 'full' ? cn.preview(fc.open(m.body, AAD(m.id))) : '' });
        }
        return out;
    }

    // ---- PIEZAS 6 y 7 (lote 3) ----
    const AAD_NICK = (id) => `ec_conn_chat_prefs|nick|${id}`;
    const AAD_NOTE = (id) => `ec_conn_reports|note|${id}`;
    const mapPref = (r) => (r ? { kind: r.kind, refId: r.ref_id, nick: r.nick ? fc.open(r.nick, AAD_NICK(r.id)) : '', color: r.color, bg: r.bg, pin: r.pinned === 1, muteUntil: r.mute_until, muted: cn.muteActive(r.mute_until) } : null);
    const getPref = (personId, kind, refId) => mapPref(db.prepare('SELECT * FROM ec_conn_chat_prefs WHERE person_id = ? AND kind = ? AND ref_id = ?').get(Number(personId) || 0, kind, Number(refId) || 0));
    // Todo lo personalizado de la persona: { biz: { [clientId]: pref }, space: { [spaceId]: pref }, person: { [id de la conexión]: pref } } (solo las que tienen algo distinto a lo de fábrica)
    function listPrefs(personId) {
        const out = { biz: {}, space: {}, person: {} };
        for (const r of db.prepare('SELECT * FROM ec_conn_chat_prefs WHERE person_id = ?').all(Number(personId) || 0)) {
            const p = mapPref(r);
            if (!p.nick && !p.color && !p.bg && !p.pin && !p.muted) continue;
            out[r.kind][r.ref_id] = { nick: p.nick, color: p.color, bg: p.bg, pin: p.pin, muteUntil: p.muted ? p.muteUntil : '', muted: p.muted };
        }
        return out;
    }
    // Cambia SOLO lo que llega (ya validado por cn.readPref). Quien llama revisó que la conversación es suya.
    function setPref(personId, kind, refId, change) {
        const pidn = Number(personId) || 0; const rid = Number(refId) || 0;
        db.transaction(() => {
            db.prepare('INSERT OR IGNORE INTO ec_conn_chat_prefs (person_id, kind, ref_id, updated_at) VALUES (?, ?, ?, ?)').run(pidn, kind, rid, nowIso());
            const row = db.prepare('SELECT id FROM ec_conn_chat_prefs WHERE person_id = ? AND kind = ? AND ref_id = ?').get(pidn, kind, rid);
            const set = (col, val) => db.prepare(`UPDATE ec_conn_chat_prefs SET ${col} = ?, updated_at = ? WHERE id = ?`).run(val, nowIso(), row.id);
            if ('nick' in change) set('nick', change.nick ? fc.seal(change.nick, AAD_NICK(row.id)) : '');
            if ('color' in change) set('color', change.color);
            if ('bg' in change) set('bg', change.bg);
            if ('pin' in change) set('pinned', change.pin ? 1 : 0);
            if ('mute' in change) set('mute_until', change.mute.off ? '' : change.mute.until);
        })();
        return getPref(pidn, kind, rid);
    }
    const mutedNow = (personId, kind, refId, nowMs = Date.now()) => { const r = db.prepare('SELECT mute_until FROM ec_conn_chat_prefs WHERE person_id = ? AND kind = ? AND ref_id = ?').get(Number(personId) || 0, kind, Number(refId) || 0); return !!r && cn.muteActive(r.mute_until, nowMs); };

    // Bloquear a un negocio: deja de recibir (y de escribirle) y queda el reporte para el equipo de Umbral. Volver a bloquear no duplica el bloqueo ni el reporte del mismo día.
    const isBlocked = (personId, clientId) => !!db.prepare('SELECT 1 FROM ec_conn_blocks WHERE person_id = ? AND client_id = ?').get(Number(personId) || 0, Number(clientId) || 0);
    const blockedIds = (personId) => db.prepare('SELECT client_id FROM ec_conn_blocks WHERE person_id = ? ORDER BY created_at DESC').all(Number(personId) || 0).map((r) => r.client_id);
    function blockBusiness(personId, clientId, { reason, note = '', businessName = '', report = true }) {
        const pidn = Number(personId) || 0; const cid = Number(clientId) || 0;
        return db.transaction(() => {
            const now = nowIso();
            const fresh = db.prepare('INSERT OR IGNORE INTO ec_conn_blocks (person_id, client_id, created_at) VALUES (?, ?, ?)').run(pidn, cid, now).changes === 1;
            let reportId = 0;
            if (fresh && report) { // un reporte por cada bloqueo nuevo (si vuelve a bloquear tras desbloquear, es otro reporte); `report: false` = ya llegó al tope diario de reportes: el bloqueo SÍ se hace, el reporte no se agrega
                const info = db.prepare('INSERT INTO ec_conn_reports (person_id, client_id, business_name, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(pidn, cid, String(businessName || '').slice(0, 120), reason, '', now);
                reportId = Number(info.lastInsertRowid);
                if (note) db.prepare('UPDATE ec_conn_reports SET note = ? WHERE id = ?').run(fc.seal(note, AAD_NOTE(reportId)), reportId);
            }
            return { blocked: true, fresh, reportId, reported: reportId > 0 };
        })();
    }
    // Lote 4: reportar a una PERSONA (al bloquearla). El equipo ve «Persona #número» y el motivo, nunca el celular ni quién reportó. Un reporte por cada bloqueo nuevo.
    function reportPerson(personId, targetId, { reason, note = '' }) {
        const now = nowIso(); const tid = Number(targetId) || 0;
        const info = db.prepare("INSERT INTO ec_conn_reports (person_id, client_id, business_name, reason, note, created_at, kind, target_person_id) VALUES (?, NULL, ?, ?, '', ?, 'person', ?)").run(Number(personId) || 0, `Persona #${tid}`, reason, now, tid);
        const id = Number(info.lastInsertRowid);
        if (note) db.prepare('UPDATE ec_conn_reports SET note = ? WHERE id = ?').run(fc.seal(note, AAD_NOTE(id)), id);
        return id;
    }
    const unblockBusiness = (personId, clientId) => db.prepare('DELETE FROM ec_conn_blocks WHERE person_id = ? AND client_id = ?').run(Number(personId) || 0, Number(clientId) || 0).changes > 0;
    // Los reportes para la pantalla del equipo de Umbral: SIN quién reportó (solo fecha, negocio, motivo y nota)
    const mapReport = (r) => ({ id: r.id, at: r.created_at, kind: r.kind === 'person' ? 'person' : 'biz', businessName: r.business_name, reason: r.reason, note: r.note ? fc.open(r.note, AAD_NOTE(r.id)) : '', handled: !!r.handled_at, handledAt: r.handled_at, handledBy: r.handled_by });
    const listReports = (limit = 200) => db.prepare('SELECT * FROM ec_conn_reports ORDER BY id DESC LIMIT ?').all(Math.max(1, Math.min(500, Number(limit) || 200))).map(mapReport);
    const getReport = (id) => { const r = db.prepare('SELECT * FROM ec_conn_reports WHERE id = ?').get(Number(id) || 0); return r ? mapReport(r) : null; };
    function setReportHandled(id, handled, by = '', nowMs = Date.now()) {
        const r = db.prepare('SELECT * FROM ec_conn_reports WHERE id = ?').get(Number(id) || 0);
        if (!r) return null;
        db.prepare('UPDATE ec_conn_reports SET handled_at = ?, handled_by = ? WHERE id = ?').run(handled ? new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z') : '', handled ? String(by || '').slice(0, 80) : '', r.id);
        return mapReport(db.prepare('SELECT * FROM ec_conn_reports WHERE id = ?').get(r.id));
    }
    // Cuántos bloqueos nuevos (con su reporte) hizo la persona en las últimas 24 horas (para el tope diario)
    const reportsSince = (personId, nowMs = Date.now()) => db.prepare('SELECT COUNT(*) AS n FROM ec_conn_reports WHERE person_id = ? AND created_at >= ?').get(Number(personId) || 0, new Date(nowMs - 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z')).n;
    const reportCounts = () => ({ total: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_reports').get().n, open: db.prepare("SELECT COUNT(*) AS n FROM ec_conn_reports WHERE handled_at = ''").get().n });

    // PIEZA 7 · el buscador de mensajes: SOLO las conversaciones de la persona con negocios a los que sigue ligada y que no bloqueó. Se descifra en el servidor con un tope de mensajes revisados (los más nuevos primero).
    function searchMessages(personId, norm, { perThread = cn.SEARCH_PER_THREAD, budget = cn.SEARCH_BUDGET, limit = cn.SEARCH_RESULTS } = {}) {
        const threads = db.prepare(`SELECT t.* FROM ec_conn_threads t JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id
            WHERE t.person_id = ? AND NOT EXISTS (SELECT 1 FROM ec_conn_blocks b WHERE b.person_id = t.person_id AND b.client_id = t.client_id) ORDER BY t.last_at DESC, t.id DESC LIMIT 200`).all(Number(personId) || 0).map(mapThread);
        const hits = []; let left = budget;
        for (const t of threads) {
            if (left <= 0) break;
            const rows = db.prepare('SELECT * FROM ec_conn_messages WHERE thread_id = ? ORDER BY id DESC LIMIT ?').all(t.id, Math.min(cn.SEARCH_SCAN, left));
            left -= rows.length;
            let n = 0;
            for (const r of rows) {
                const m = mapMessage(r);
                if (!cn.fold(m.text).includes(norm)) continue;
                hits.push({ clientId: t.clientId, messageId: m.id, side: m.side, at: m.at, text: m.text });
                if (++n >= perThread) break;
            }
        }
        return hits.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : b.messageId - a.messageId)).slice(0, limit);
    }

    // Tu estado. «No molestar» vencido vuelve solo a «Disponible» (sin tocar la fila: se calcula al leer).
    function getStatus(personId, nowMs = Date.now()) {
        const r = db.prepare('SELECT * FROM ec_conn_status WHERE person_id = ?').get(Number(personId) || 0);
        if (!r) return { state: 'available', until: '', visibleTo: 'people', dnd: false };
        const live = r.state === 'dnd' && !(r.until && Date.parse(r.until) > nowMs) ? 'available' : r.state;
        return { state: live, until: live === 'dnd' ? r.until : '', visibleTo: cn.STATUS_VISIBLE.includes(r.visible_to) ? r.visible_to : 'people', dnd: live === 'dnd' };
    }
    function setStatus(personId, { state, until = '', visibleTo = 'people' }, nowMs = Date.now()) {
        db.prepare(`INSERT INTO ec_conn_status (person_id, state, until, visible_to, updated_at) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(person_id) DO UPDATE SET state = excluded.state, until = excluded.until, visible_to = excluded.visible_to, updated_at = excluded.updated_at`).run(Number(personId), state, until, visibleTo, new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z'));
        return getStatus(personId, nowMs);
    }
    const dndActive = (personId, nowMs = Date.now()) => getStatus(personId, nowMs).dnd;

    // Totales ANÓNIMOS por mes para la pantalla del equipo de SGN (cuántas conversaciones empezaron, cuántos mensajes y cuántos comunicados se mandaron): jamás quién, con qué negocio ni qué texto
    function aggregate() {
        const total = { threads: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_threads').get().n, messages: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_messages').get().n, announcements: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_announcements').get().n };
        const t = db.prepare("SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS n FROM ec_conn_threads GROUP BY month").all();
        const m = db.prepare("SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS n FROM ec_conn_messages GROUP BY month").all();
        const a = db.prepare("SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS n FROM ec_conn_announcements GROUP BY month").all();
        const months = new Map();
        const row = (month) => { if (!months.has(month)) months.set(month, { month, threads: 0, messages: 0, announcements: 0 }); return months.get(month); };
        t.forEach((r) => { row(r.month).threads = r.n; });
        m.forEach((r) => { row(r.month).messages = r.n; });
        a.forEach((r) => { row(r.month).announcements = r.n; });
        return { total, months: [...months.values()].sort((x, y) => (x.month < y.month ? 1 : -1)).slice(0, 12) };
    }
    // «Descargar mis datos»: lo que la persona escribió a los negocios (solo SU lado: nunca lo que contestó el negocio). Los MÁS RECIENTES hasta `limit`, en orden de lectura.
    function exportOf(personId, limit = 100000) {
        return db.prepare("SELECT * FROM (SELECT m.*, t.client_id AS client_id FROM ec_conn_messages m JOIN ec_conn_threads t ON t.id = m.thread_id WHERE t.person_id = ? AND m.side = 'person' ORDER BY m.id DESC LIMIT ?) ORDER BY id").all(Number(personId) || 0, Math.max(1, Math.min(100000, Number(limit) || 100000))).map((r) => ({ clientId: r.client_id, at: r.created_at, text: fc.open(r.body, AAD(r.id)) }));
    }
    // ¿Hay algo suyo aquí? (barato: lo usa /me para enseñar «Mis datos de Conecta»)
    const hasData = (personId) => !!db.prepare('SELECT 1 FROM ec_conn_threads WHERE person_id = ? LIMIT 1').get(Number(personId) || 0);
    const dataCounts = (personId) => ({ threads: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_threads WHERE person_id = ?').get(Number(personId) || 0).n, blocks: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_blocks WHERE person_id = ?').get(Number(personId) || 0).n });

    return {
        SWITCH_KEY, PEOPLE_SWITCH_KEY, crypto: fc, isEnabled, setEnabled, peopleEnabled, peopleSwitchOn, setPeopleEnabled, cryptoReady, cryptoState, getThread, getThreadById, linkOf, ensureThread, addMessage, sentToday, listMessages, listAfter, markRead,
        inboxOfPerson, unreadForPerson, inboxOfBusiness, unreadForBusiness, threadOfBusiness, aggregate, dataCounts, exportOf, hasData,
        // pieza 2 (comunicados con «Enterado») y pieza 3 (avisos de mensajes)
        annCap, setAnnCap, annSentThisMonth, audienceOf, createAnnouncement, listAnnouncementsOfBusiness, getAnnouncementOfBusiness, retireAnnouncement, listAnnouncementsOfPerson, getAnnouncementOfPerson, markEnterado, pendingAnnouncementsOf,
        levelOf, setLevel, unreadMessageNotices,
        // piezas 6 y 7 (lote 3): personalizar, bloquear y reportar, estado y «No molestar»
        getPref, listPrefs, setPref, mutedNow, searchMessages, isBlocked, blockedIds, blockBusiness, reportPerson, unblockBusiness, reportsSince, listReports, getReport, setReportHandled, reportCounts, getStatus, setStatus, dndActive,
    };
};
module.exports.SWITCH_KEY = SWITCH_KEY;
