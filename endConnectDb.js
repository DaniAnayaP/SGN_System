'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 1 (persona ↔ negocio): las tablas y el acceso a la base. Las reglas puras viven en endConnect.js; las rutas en endConnectRoutes.js (la persona, App 2) y
// endConnectBusinessRoutes.js (el negocio, Mis clientes). El interruptor GLOBAL «Conecta» (apagado por omisión) vive en system_state: mientras esté cerrado el servicio sale «Próximamente» en Servicios y nadie escribe.
//
//   ec_conn_threads    UNA conversación por persona y negocio (client_id + person_id únicos). Guarda hasta qué mensaje leyó cada lado (para los «sin leer»); jamás texto.
//   ec_conn_messages   cada mensaje, con su lado ('person' o 'biz'), el nombre de pila de quien contestó por el negocio y el TEXTO CIFRADO (AES-256-GCM, llave CONNECT_ENC_KEY, fieldCrypto.js: AAD = tabla|columna|id).
//                      Sin llave buena NO se lee ni se escribe nada en claro (falla cerrado). El texto nunca va a bitácoras ni al historial.
//
//   ec_conn_announcements / ec_conn_ann_recipients (pieza 2): los comunicados con «Enterado» (título y texto cifrados) y quién los recibió y dio «Enterado»; ec_conn_prefs (pieza 3): cuánto dice el aviso del celular de cada conversación.
//
// Son CAPTURAS de las personas: se van con ellas (ON DELETE CASCADE) y con el Reinicio del Sistema. Un negocio que quita el vínculo con la persona deja la conversación oculta para los dos lados (no se borra): si se vuelven a ligar, reaparece.
// ---------------------------------------------------------------------------
const cn = require('./endConnect');
const { fromEnv } = require('./fieldCrypto');

const SWITCH_KEY = 'mi_connect_enabled';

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
    `);

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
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
            WHERE t.person_id = ? ORDER BY t.last_at DESC, t.id DESC LIMIT 200`).all(Number(personId) || 0).map(mapThread);
        return rows.map((t) => { const last = lastMessageOf(t.id); return { thread: t, unread: unreadOf(t, 'person'), last: last ? { side: last.side, text: cn.preview(last.text), at: last.at } : null }; });
    }
    const unreadForPerson = (personId) => db.prepare(`SELECT t.* FROM ec_conn_threads t JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id WHERE t.person_id = ?`).all(Number(personId) || 0)
        .map(mapThread).reduce((sum, t) => sum + unreadOf(t, 'person'), 0);

    // La bandeja del NEGOCIO: las conversaciones de sus clientes AÚN ligados, la más reciente primero (nombre y celular tapado de la persona, los que el negocio ya conoce)
    function inboxOfBusiness(clientId) {
        const rows = db.prepare(`SELECT t.*, c.name AS customer_name, c.phone AS customer_phone FROM ec_conn_threads t
            JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id JOIN ec_customers c ON c.id = t.customer_id AND c.client_id = t.client_id
            WHERE t.client_id = ? ORDER BY t.last_at DESC, t.id DESC LIMIT 300`).all(Number(clientId) || 0);
        return rows.map((r) => { const t = mapThread(r); const last = lastMessageOf(t.id); return { thread: t, customerName: r.customer_name, customerPhone: r.customer_phone, unread: unreadOf(t, 'biz'), last: last ? { side: last.side, text: cn.preview(last.text), at: last.at } : null }; });
    }
    const unreadForBusiness = (clientId) => inboxOfBusiness(clientId).reduce((sum, r) => sum + r.unread, 0);
    // Una conversación del negocio por su id (solo si es de ESE negocio y la persona sigue ligada)
    function threadOfBusiness(clientId, threadId) {
        const t = getThreadById(threadId);
        if (!t || t.clientId !== Number(clientId) || !linkedRow(t.id)) return null;
        const c = db.prepare('SELECT name, phone FROM ec_customers WHERE id = ? AND client_id = ?').get(t.customerId, t.clientId);
        return c ? { thread: t, customerName: c.name, customerPhone: c.phone } : null;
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
    const audienceOf = (clientId) => db.prepare('SELECT COUNT(*) AS n FROM ec_person_links l JOIN ec_persons p ON p.id = l.person_id WHERE l.client_id = ? AND p.is_demo = 0').get(Number(clientId) || 0).n;
    // Manda un comunicado a TODOS los clientes ligados del negocio (un renglón por persona, fijado al momento de mandarlo). La clave de reintento evita duplicarlo. → { announcement, duplicate } | { error: 'CAP' | 'NOBODY' }
    function createAnnouncement(clientId, { title, text, authorName = '', key = '' }, nowMs = Date.now()) {
        const cid = Number(clientId) || 0;
        if (key) { const dup = db.prepare('SELECT * FROM ec_conn_announcements WHERE client_id = ? AND ckey = ?').get(cid, key); if (dup) return { announcement: mapAnn(dup), duplicate: true }; }
        return db.transaction(() => {
            const cap = annCap();
            if (cap && annSentThisMonth(cid, nowMs) >= cap) return { error: 'CAP', cap };
            const people = db.prepare('SELECT l.person_id FROM ec_person_links l JOIN ec_persons p ON p.id = l.person_id WHERE l.client_id = ? AND p.is_demo = 0').all(cid).map((r) => r.person_id);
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
            WHERE r.person_id = ? AND a.retired_at = '' ${onlyPending ? "AND r.enterado_at = ''" : ''} ${clientId ? 'AND a.client_id = ?' : ''} ORDER BY a.id DESC LIMIT ?`).all(...[Number(personId) || 0, ...(clientId ? [Number(clientId)] : []), Math.max(1, Math.min(cn.ANN_LIST_MAX, Number(limit) || cn.ANN_LIST_MAX))]);
        return rows.map(mapAnn);
    }
    const getAnnouncementOfPerson = (personId, id) => {
        const r = db.prepare(`SELECT a.*, r.enterado_at FROM ec_conn_ann_recipients r JOIN ec_conn_announcements a ON a.id = r.announcement_id
            JOIN ec_person_links l ON l.person_id = r.person_id AND l.client_id = a.client_id WHERE r.person_id = ? AND a.id = ? AND a.retired_at = ''`).get(Number(personId) || 0, Number(id) || 0);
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
        JOIN ec_person_links l ON l.person_id = r.person_id AND l.client_id = a.client_id WHERE r.person_id = ? AND a.retired_at = '' AND r.enterado_at = ''`).get(Number(personId) || 0).n;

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
            FROM ec_conn_threads t JOIN ec_person_links l ON l.person_id = t.person_id AND l.client_id = t.client_id WHERE t.person_id = ?`).all(Number(personId) || 0);
        const out = [];
        for (const r of rows) {
            if (!r.last_biz || r.last_biz <= r.person_read_id) continue;
            const m = db.prepare('SELECT * FROM ec_conn_messages WHERE id = ?').get(r.last_biz);
            const level = levelOf(personId, r.client_id);
            out.push({ threadId: r.thread_id, clientId: r.client_id, messageId: m.id, at: m.created_at, level, text: level === 'full' ? cn.preview(fc.open(m.body, AAD(m.id))) : '' });
        }
        return out;
    }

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
    const dataCounts = (personId) => ({ threads: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_threads WHERE person_id = ?').get(Number(personId) || 0).n });

    return {
        SWITCH_KEY, crypto: fc, isEnabled, setEnabled, cryptoReady, cryptoState, getThread, getThreadById, linkOf, ensureThread, addMessage, sentToday, listMessages, listAfter, markRead,
        inboxOfPerson, unreadForPerson, inboxOfBusiness, unreadForBusiness, threadOfBusiness, aggregate, dataCounts,
        // pieza 2 (comunicados con «Enterado») y pieza 3 (avisos de mensajes)
        annCap, setAnnCap, annSentThisMonth, audienceOf, createAnnouncement, listAnnouncementsOfBusiness, getAnnouncementOfBusiness, retireAnnouncement, listAnnouncementsOfPerson, getAnnouncementOfPerson, markEnterado, pendingAnnouncementsOf,
        levelOf, setLevel, unreadMessageNotices,
    };
};
module.exports.SWITCH_KEY = SWITCH_KEY;
