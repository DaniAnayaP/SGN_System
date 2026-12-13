'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · APRENDER, pieza 3: videos y guías del NEGOCIO para SUS clientes. Las tablas y los ajustes globales; db.js lo carga con UNA línea y exporta `endLearn`.
//   ec_learn_videos   lo que publica cada negocio: título, descripción corta, el ENLACE del video y el de su guía (SGN no guarda videos ni PDF), el servicio al que pertenece (opcional), el orden y si está oculto
//   ec_learn_seen     «ya lo vi»: lo marca la propia persona (una fila por persona y video). Es de la persona: el negocio solo recibe el CONTEO, nunca quiénes
// El interruptor GLOBAL «Aprender» y su tope (videos por negocio) viven en system_state (apagado por omisión: sin fila = apagado).
// Una persona solo ve lo de los negocios a los que está ligada (ec_person_links) y que siguen disponibles; si deja de estar ligada o el negocio ya no tiene el servicio, deja de verlo al instante (nada se copia).
// Reglas puras y validación: endLearn.js.
// ---------------------------------------------------------------------------
const el = require('./endLearn');

const SWITCH_KEY = 'mi_learn_enabled';
const MAX_VIDEOS_KEY = 'mi_learn_max_videos';

module.exports = function createEndLearnDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_learn_videos (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            service_id  INTEGER REFERENCES ec_services(id) ON DELETE SET NULL,
            title       TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            video_url   TEXT NOT NULL,
            guide_url   TEXT NOT NULL DEFAULT '',
            sort_order  INTEGER NOT NULL DEFAULT 0,
            hidden      INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            updated_at  TEXT,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_learn_videos_client ON ec_learn_videos(client_id, hidden, sort_order, id);
        CREATE TABLE IF NOT EXISTS ec_learn_seen (
            video_id  INTEGER NOT NULL REFERENCES ec_learn_videos(id) ON DELETE CASCADE,
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            seen_at   TEXT NOT NULL,
            PRIMARY KEY (video_id, person_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_learn_seen_person ON ec_learn_seen(person_id);
    `);
    const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' '); // «2026-12-12 10:30:00» en UTC, como el resto de las tablas ec_*
    const toMs = (stamp) => Date.parse(String(stamp || '').replace(' ', 'T') + 'Z');
    const pid = (v) => Number(v) || 0;

    // ---- el interruptor global y el tope (sin fila = de fábrica) ----
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
    const clampInt = (raw, min, max, fallback) => { const n = Number(raw); return Number.isInteger(n) && n >= min && n <= max ? n : fallback; };
    const getLimits = () => ({ maxVideos: clampInt(readSetting(MAX_VIDEOS_KEY), 1, el.MAX_VIDEOS_CEIL, el.MAX_VIDEOS_DEFAULT) });
    function setLimits({ maxVideos }) {
        const cur = getLimits();
        if (maxVideos !== undefined) writeSetting(MAX_VIDEOS_KEY, clampInt(maxVideos, 1, el.MAX_VIDEOS_CEIL, cur.maxVideos));
        return getLimits();
    }

    // ---- videos del negocio ----
    const mapVideo = (r) => (r ? {
        id: r.id, clientId: r.client_id, serviceId: r.service_id === null || r.service_id === undefined ? null : r.service_id, serviceName: r.service_name || '', title: r.title, description: r.description,
        videoUrl: r.video_url, guideUrl: r.guide_url, sort: r.sort_order, hidden: !!r.hidden, createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at || '', updatedBy: r.updated_by,
        views: r.views === undefined ? 0 : r.views, seenAt: r.seen_at || '',
    } : null);
    // «Vistas» = cuántas personas que SIGUEN ligadas al negocio ya lo vieron (solo el número)
    const VIEWS_SQL = '(SELECT COUNT(*) FROM ec_learn_seen x JOIN ec_person_links l ON l.person_id = x.person_id AND l.client_id = v.client_id WHERE x.video_id = v.id) AS views';
    const SELECT_OF_CLIENT = `SELECT v.*, s.name AS service_name, ${VIEWS_SQL} FROM ec_learn_videos v LEFT JOIN ec_services s ON s.id = v.service_id`;
    const listVideosOfClient = (clientId) => db.prepare(`${SELECT_OF_CLIENT} WHERE v.client_id = ? ORDER BY v.sort_order, v.id DESC`).all(pid(clientId)).map(mapVideo);
    const getVideoOfClient = (clientId, id) => mapVideo(db.prepare(`${SELECT_OF_CLIENT} WHERE v.client_id = ? AND v.id = ?`).get(pid(clientId), pid(id)));
    const countVideos = (clientId) => db.prepare('SELECT COUNT(*) AS n FROM ec_learn_videos WHERE client_id = ?').get(pid(clientId)).n;
    const serviceOk = (clientId, serviceId) => serviceId === null || serviceId === undefined || !!db.prepare('SELECT 1 FROM ec_services WHERE id = ? AND client_id = ?').get(pid(serviceId), pid(clientId));
    // Los servicios del negocio, para elegir a cuál pertenece un video
    const listServices = (clientId) => db.prepare('SELECT id, name FROM ec_services WHERE client_id = ? ORDER BY active DESC, name COLLATE NOCASE, id').all(pid(clientId)).map((r) => ({ id: r.id, name: r.name }));

    function createVideo(clientId, fields, by) {
        if (countVideos(clientId) >= getLimits().maxVideos) return { error: 'TOO_MANY' };
        if (!serviceOk(clientId, fields.serviceId)) return { error: 'SERVICE' };
        const id = db.prepare(`INSERT INTO ec_learn_videos (client_id, service_id, title, description, video_url, guide_url, sort_order, hidden, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(pid(clientId), fields.serviceId === undefined ? null : fields.serviceId, fields.title, fields.description || '', fields.videoUrl, fields.guideUrl || '', fields.sort || 0, fields.hidden ? 1 : 0, nowIso(), by || '').lastInsertRowid;
        return { video: getVideoOfClient(clientId, id) };
    }
    function updateVideo(clientId, id, fields, by) {
        const before = getVideoOfClient(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        if (fields.serviceId !== undefined && !serviceOk(clientId, fields.serviceId)) return { error: 'SERVICE' };
        const next = {
            serviceId: fields.serviceId === undefined ? before.serviceId : fields.serviceId, title: fields.title === undefined ? before.title : fields.title, description: fields.description === undefined ? before.description : fields.description,
            videoUrl: fields.videoUrl === undefined ? before.videoUrl : fields.videoUrl, guideUrl: fields.guideUrl === undefined ? before.guideUrl : fields.guideUrl, sort: fields.sort === undefined ? before.sort : fields.sort,
            hidden: fields.hidden === undefined ? before.hidden : fields.hidden,
        };
        db.prepare('UPDATE ec_learn_videos SET service_id = ?, title = ?, description = ?, video_url = ?, guide_url = ?, sort_order = ?, hidden = ?, updated_at = ?, updated_by = ? WHERE client_id = ? AND id = ?')
            .run(next.serviceId, next.title, next.description, next.videoUrl, next.guideUrl, next.sort, next.hidden ? 1 : 0, nowIso(), by || '', pid(clientId), before.id);
        return { before, video: getVideoOfClient(clientId, id) };
    }
    function deleteVideo(clientId, id) {
        const before = getVideoOfClient(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_learn_videos WHERE client_id = ? AND id = ?').run(pid(clientId), before.id);
        return { video: before };
    }

    // ---- lo que ve la persona: SOLO los videos visibles de los negocios a los que está ligada y que siguen disponibles (`availableClientIds`, un Set que arma la ruta con ecApi) ----
    const SELECT_OF_PERSON = `SELECT v.*, s.name AS service_name, (SELECT x.seen_at FROM ec_learn_seen x WHERE x.video_id = v.id AND x.person_id = ?) AS seen_at
        FROM ec_person_links l JOIN ec_learn_videos v ON v.client_id = l.client_id AND v.hidden = 0 LEFT JOIN ec_services s ON s.id = v.service_id WHERE l.person_id = ?`;
    const listForPerson = (personId, availableClientIds) => db.prepare(`${SELECT_OF_PERSON} ORDER BY v.sort_order, v.id DESC`).all(pid(personId), pid(personId)).map(mapVideo)
        .filter((v) => availableClientIds.has(v.clientId));
    const getForPerson = (personId, id, availableClientIds) => {
        const v = mapVideo(db.prepare(`${SELECT_OF_PERSON} AND v.id = ?`).get(pid(personId), pid(personId), pid(id)));
        return v && availableClientIds.has(v.clientId) ? v : null;
    };
    const isNew = (v, nowMs = Date.now()) => !v.seenAt && nowMs - toMs(v.createdAt) < el.NEW_DAYS * 86400000;
    // Marcar «visto» es idempotente: la primera vez guarda la hora y las demás no cambian nada
    function markSeen(personId, videoId) {
        db.prepare('INSERT OR IGNORE INTO ec_learn_seen (video_id, person_id, seen_at) VALUES (?, ?, ?)').run(pid(videoId), pid(personId), nowIso());
        return db.prepare('SELECT seen_at FROM ec_learn_seen WHERE video_id = ? AND person_id = ?').get(pid(videoId), pid(personId)).seen_at;
    }
    const unmarkSeen = (personId, videoId) => db.prepare('DELETE FROM ec_learn_seen WHERE video_id = ? AND person_id = ?').run(pid(videoId), pid(personId)).changes > 0;
    const deleteAll = (personId) => { db.prepare('DELETE FROM ec_learn_seen WHERE person_id = ?').run(pid(personId)); return true; };
    // «Borrar mi cuenta» (pieza 1 de Mi cartera) también borra lo que la persona marcó
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    // ---- el agregado ANÓNIMO para el equipo de SGN: solo conteos por mes; jamás quién ni de qué negocio ----
    function aggregate() {
        const total = {
            businesses: db.prepare('SELECT COUNT(DISTINCT client_id) AS n FROM ec_learn_videos').get().n,
            videos: db.prepare('SELECT COUNT(*) AS n FROM ec_learn_videos').get().n,
            people: db.prepare('SELECT COUNT(DISTINCT person_id) AS n FROM ec_learn_seen').get().n,
            views: db.prepare('SELECT COUNT(*) AS n FROM ec_learn_seen').get().n,
        };
        const months = new Map();
        const row = (m) => { if (!months.has(m)) months.set(m, { month: m, businesses: 0, videos: 0, people: 0, views: 0 }); return months.get(m); };
        db.prepare('SELECT substr(created_at, 1, 7) AS m, COUNT(DISTINCT client_id) AS businesses, COUNT(*) AS videos FROM ec_learn_videos GROUP BY m').all().forEach((r) => { Object.assign(row(r.m), { businesses: r.businesses, videos: r.videos }); });
        db.prepare('SELECT substr(seen_at, 1, 7) AS m, COUNT(DISTINCT person_id) AS people, COUNT(*) AS views FROM ec_learn_seen GROUP BY m').all().forEach((r) => { Object.assign(row(r.m), { people: r.people, views: r.views }); });
        return { total, months: Array.from(months.values()).sort((a, b) => (a.month < b.month ? 1 : -1)).slice(0, 12) };
    }

    return {
        isEnabled, setEnabled, getLimits, setLimits, listVideosOfClient, getVideoOfClient, countVideos, listServices, createVideo, updateVideo, deleteVideo,
        listForPerson, getForPerson, isNew, markSeen, unmarkSeen, deleteAll, aggregate,
    };
};
