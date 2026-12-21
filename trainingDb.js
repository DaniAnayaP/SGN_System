'use strict';
// ---------------------------------------------------------------------------
// CAPACITACIÓN (Daniel, 2026-12-21): el servicio nuevo del NEGOCIO (Web + App 1). Un departamento propio, «Capacitación», con dos áreas como Análisis:
//   · CENTRALIZADA: la reciben solas todas las personas de un Sitio (obligatorio) y, si se elige, de uno o varios Puestos de trabajo. Se calcula al leerla con la «Asignación a laborar» de cada persona (hr_workers):
//     quien llegue después a ese sitio y puesto también la recibe; quien se cambie, deja de recibirla. Nada se copia.
//   · ESPECÍFICA: la reciben solo las personas elegidas (trn_people). Quien llegue después NO entra.
// Tablas (todas de UN cliente y de UN carril, real o de pruebas):
//   trn_trainings  la definición: nombre, descripción, material (liga, video o un archivo de «Material de apoyo»), fecha límite, si se repite cada año, el área, los sitios y los puestos.
//   trn_people     las personas de una Específica.
//   trn_progress   lo que cada persona hizo en cada RONDA: «Empezó» y «Ya la terminé», con fecha y quién la marcó. Solo se escribe cuando la persona hace algo (lo demás es «Pendiente»).
// Quién da por terminada una capacitación: LA PERSONA, con «Ya la terminé». «En curso» = abrió el material o tocó «Empezar». «Vencida» = pasó la fecha límite sin terminar (se calcula). Sin calificaciones.
// «Cada año»: al cumplirse un año de la ronda empieza otra, con la fecha límite un año después y el avance en cero (la ronda vieja queda guardada). Las fechas límite son días del calendario (zona de la Ciudad de México).
// Preparado para Recursos Humanos (después): la capacitación guarda los Puestos de trabajo y cada avance guarda el id de la persona (user_id), para que el plan base salga del Puesto y el historial vaya al expediente.
// Las lecturas y escrituras las hace trainingRoutes.js (con el árbol de permisos); aquí solo viven las tablas y las reglas.
// ---------------------------------------------------------------------------
const learn = require('./endLearn');

const NAME_MAX = 80;
const DESC_MAX = 500;
const URL_MAX = 500;
const MAX_TRAININGS = 200;      // por cliente y carril
const MAX_PEOPLE = 300;         // personas de una Específica
const SOON_DAYS = 7;            // «Vence pronto»
const AREAS = ['central', 'specific'];
const KINDS = ['none', 'link', 'video', 'support'];
const REPEATS = ['none', 'yearly'];
const MX_OFFSET_MS = 6 * 3600 * 1000; // la Ciudad de México es UTC-6 todo el año
const DAY_MS = 86400000;

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const mxToday = (now = Date.now()) => new Date(now - MX_OFFSET_MS).toISOString().slice(0, 10);
const dayNum = (ymd) => Date.parse(`${ymd}T00:00:00Z`) / DAY_MS;
const addDays = (ymd, n) => new Date((dayNum(ymd) + n) * DAY_MS).toISOString().slice(0, 10);
// +1 año (el 29 de febrero cae en el 28)
function addYear(ymd) {
    const [y, m, d] = ymd.split('-').map(Number);
    const maxDay = new Date(Date.UTC(y + 1, m, 0)).getUTCDate();
    return `${String(y + 1).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(Math.min(d, maxDay)).padStart(2, '0')}`;
}
// El «hoy» que vale: el que manda el aparato de la persona solo si está a un día del de la Ciudad de México (igual que Fechas especiales)
function readToday(raw, now = Date.now()) {
    const mx = mxToday(now);
    if (isDate(raw) && Math.abs(dayNum(raw) - dayNum(mx)) <= 1) return raw;
    return mx;
}
const upper = (v) => String(v === null || v === undefined ? '' : v).trim().toUpperCase();
const parseList = (text) => { try { const v = text ? JSON.parse(text) : []; return Array.isArray(v) ? v : []; } catch { return []; } };

// ---- validación (reglas puras) ----
// body = lo que manda la pantalla. partial = un cambio (solo lo que llega). → { fields } | { code }
function readTraining(body, { partial = false } = {}) {
    const b = body && typeof body === 'object' ? body : {};
    const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
    const out = {};
    if (!partial || has('name')) { const r = learn.cleanText(b.name, NAME_MAX, { required: true }); if (r.code) return { code: 'NAME' }; out.name = r.text; }
    if (!partial || has('description')) { const r = learn.cleanText(b.description, DESC_MAX); if (r.code) return { code: 'DESC' }; out.description = r.text; }
    if (!partial || has('area')) { if (!AREAS.includes(b.area)) return { code: 'AREA' }; out.area = b.area; }
    if (!partial || has('materialKind')) {
        const kind = b.materialKind === undefined || b.materialKind === null || b.materialKind === '' ? 'none' : b.materialKind;
        if (!KINDS.includes(kind)) return { code: 'MATERIAL' };
        out.materialKind = kind;
        out.materialUrl = ''; out.materialRef = '';
        if (kind === 'link' || kind === 'video') { const r = learn.readLink(b.materialUrl, { required: true }); if (r.code) return { code: 'URL' }; out.materialUrl = r.url; }
        if (kind === 'support') { const id = Number(b.materialRef); if (!Number.isInteger(id) || id <= 0) return { code: 'MATERIAL' }; out.materialRef = String(id); }
    }
    if (!partial || has('dueDate')) {
        const due = b.dueDate === undefined || b.dueDate === null ? '' : String(b.dueDate).trim();
        if (due && !isDate(due)) return { code: 'DUE' };
        out.dueDate = due;
    }
    if (!partial || has('repeat')) {
        const rep = b.repeat === undefined || b.repeat === null || b.repeat === '' ? 'none' : b.repeat;
        if (!REPEATS.includes(rep)) return { code: 'REPEAT' };
        out.repeat = rep;
    }
    if (!partial || has('sites')) {
        if (b.sites === 'all') out.sites = 'all';
        else if (Array.isArray(b.sites)) {
            const list = [...new Set(b.sites.map(upper).filter(Boolean))];
            if (list.length > 200 || list.some((c) => c.length > 40)) return { code: 'SITES' };
            out.sites = list;
        } else if (b.sites === undefined || b.sites === null || b.sites === '') out.sites = [];
        else return { code: 'SITES' };
    }
    if (!partial || has('positionIds')) {
        if (b.positionIds === undefined || b.positionIds === null) out.positionIds = [];
        else if (Array.isArray(b.positionIds)) {
            const list = [...new Set(b.positionIds.map(Number))];
            if (list.length > 200 || list.some((n) => !Number.isInteger(n) || n <= 0)) return { code: 'POSITIONS' };
            out.positionIds = list;
        } else return { code: 'POSITIONS' };
    }
    if (!partial || has('userIds')) {
        if (b.userIds === undefined || b.userIds === null) out.userIds = [];
        else if (Array.isArray(b.userIds)) {
            const list = [...new Set(b.userIds.map(Number))];
            if (list.length > MAX_PEOPLE) return { code: 'TOO_MANY_PEOPLE' };
            if (list.some((n) => !Number.isInteger(n) || n <= 0)) return { code: 'PEOPLE' };
            out.userIds = list;
        } else return { code: 'PEOPLE' };
    }
    return { fields: out };
}
// Reglas entre campos de una capacitación ya armada (alta, o el resultado de un cambio)
function checkShape(f) {
    if (f.area === 'central' && !(f.sites === 'all' || (Array.isArray(f.sites) && f.sites.length))) return 'SITES_REQUIRED';
    if (f.area === 'specific' && !(Array.isArray(f.userIds) && f.userIds.length)) return 'PEOPLE_REQUIRED';
    if (f.repeat === 'yearly' && !f.dueDate) return 'REPEAT_NEEDS_DUE';
    return '';
}

// Cómo está una persona con una capacitación en esta ronda: ok | venc | curso | pend
function personStatus(t, prog, today) {
    if (prog && prog.status === 'done') return 'ok';
    if (t.dueDate && today > t.dueDate) return 'venc';
    if (prog && prog.status === 'started') return 'curso';
    return 'pend';
}
// Cómo está la capacitación en conjunto: ok | venc | porvencer | curso | pend (sin personas = pend)
function overallStatus(t, counts, today) {
    const n = counts.n;
    if (!n) return 'pend';
    if (counts.ok === n) return 'ok';
    if (t.dueDate && today > t.dueDate) return 'venc';
    if (t.dueDate && dayNum(t.dueDate) - dayNum(today) <= SOON_DAYS) return 'porvencer';
    return counts.ok || counts.curso ? 'curso' : 'pend';
}

module.exports = function createTrainingDb(db, deps = {}) {
    const { getUserPlaceScope } = deps;
    db.exec(`
        CREATE TABLE IF NOT EXISTS trn_trainings (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id     INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            is_test_data  INTEGER NOT NULL DEFAULT 0,
            name          TEXT NOT NULL,
            description   TEXT NOT NULL DEFAULT '',
            area          TEXT NOT NULL DEFAULT 'central',
            material_kind TEXT NOT NULL DEFAULT 'none',
            material_url  TEXT NOT NULL DEFAULT '',
            material_ref  TEXT NOT NULL DEFAULT '',
            due_date      TEXT NOT NULL DEFAULT '',
            repeat_kind   TEXT NOT NULL DEFAULT 'none',
            round_no      INTEGER NOT NULL DEFAULT 1,
            round_start   TEXT NOT NULL DEFAULT '',
            sites         TEXT NOT NULL DEFAULT '',
            position_ids  TEXT NOT NULL DEFAULT '',
            status        TEXT NOT NULL DEFAULT 'active',
            created_by    TEXT NOT NULL DEFAULT '',
            created_by_id INTEGER,
            created_at    TEXT NOT NULL,
            updated_at    TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_trn_trainings_client ON trn_trainings(client_id, is_test_data, status);
        CREATE TABLE IF NOT EXISTS trn_people (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            training_id INTEGER NOT NULL REFERENCES trn_trainings(id) ON DELETE CASCADE,
            user_id     INTEGER NOT NULL,
            added_by    TEXT NOT NULL DEFAULT '',
            added_at    TEXT NOT NULL,
            UNIQUE (training_id, user_id)
        );
        CREATE TABLE IF NOT EXISTS trn_progress (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            training_id INTEGER NOT NULL REFERENCES trn_trainings(id) ON DELETE CASCADE,
            user_id     INTEGER NOT NULL,
            round_no    INTEGER NOT NULL DEFAULT 1,
            status      TEXT NOT NULL DEFAULT 'started',
            started_at  TEXT,
            done_at     TEXT,
            marked_by   INTEGER,
            updated_at  TEXT NOT NULL,
            UNIQUE (training_id, user_id, round_no)
        );
        CREATE INDEX IF NOT EXISTS idx_trn_progress_user ON trn_progress(user_id);
    `);

    const lane = (isTest) => (isTest ? 1 : 0);
    const view = (r) => ({
        id: r.id, name: r.name, description: r.description || '', area: r.area, materialKind: r.material_kind, materialUrl: r.material_url || '', materialRef: r.material_ref || '',
        dueDate: r.due_date || '', repeat: r.repeat_kind, round: r.round_no, roundStart: r.round_start || '',
        sites: r.sites === 'all' ? 'all' : parseList(r.sites).map(upper), positionIds: parseList(r.position_ids).map(Number),
        status: r.status, createdBy: r.created_by || '', createdById: r.created_by_id || null, createdAt: r.created_at, updatedAt: r.updated_at,
    });
    const rowOf = (clientId, isTest, id) => db.prepare('SELECT * FROM trn_trainings WHERE id = ? AND client_id = ? AND is_test_data = ?').get(Number(id) || 0, clientId, lane(isTest));
    const getTraining = (clientId, isTest, id) => { const r = rowOf(clientId, isTest, id); return r ? view(r) : null; };
    const listTrainings = (clientId, isTest, { includeArchived = true } = {}) => db.prepare(`SELECT * FROM trn_trainings WHERE client_id = ? AND is_test_data = ?${includeArchived ? '' : " AND status = 'active'"} ORDER BY name COLLATE NOCASE, id`).all(clientId, lane(isTest)).map(view);
    const nameTaken = (clientId, isTest, name, exceptId) => !!db.prepare('SELECT 1 FROM trn_trainings WHERE client_id = ? AND is_test_data = ? AND lower(name) = lower(?) AND id <> ?').get(clientId, lane(isTest), name, Number(exceptId) || 0);

    // ---- las personas (cuentas con «Asignación a laborar») ----
    // Una persona recibe capacitaciones si tiene cuenta activa y su estatus de Recursos Humanos no es «inactivo» (De vacaciones o Incapacidad solo la pausan: al volver su plan sigue ahí, igual que en Accesos).
    function workers(clientId, isTest) {
        const rows = db.prepare(`
            SELECT w.id AS workerId, w.user_id AS userId, w.full_name AS fullName, w.job_position_id AS positionId, w.assigned_sites AS sitesRaw, w.record_code AS recordCode,
                   p.name AS positionName, u.name AS userName
            FROM hr_workers w
            JOIN users u ON u.id = w.user_id AND u.active = 1
            LEFT JOIN job_positions p ON p.id = w.job_position_id
            LEFT JOIN hr_status_catalog s ON s.id = w.hr_status_id
            WHERE w.client_id = ? AND w.is_test_data = ? AND w.user_id IS NOT NULL AND COALESCE(s.operational_effect, 'active') <> 'inactive'
            ORDER BY w.full_name COLLATE NOCASE, w.id`).all(clientId, lane(isTest));
        return rows.map((r) => {
            const all = r.sitesRaw === 'all';
            return { userId: r.userId, workerId: r.workerId, name: r.fullName || r.userName || '', positionId: r.positionId || null, positionName: r.positionName || '', allSites: all, sites: all ? [] : parseList(r.sitesRaw).map(upper), recordCode: r.recordCode || '' };
        });
    }
    // ¿Esta persona recibe esta capacitación CENTRALIZADA? Sitio obligatorio (la persona tiene al menos un sitio y alguno coincide; «todos los sitios» coincide con cualquiera) y, si hay puestos elegidos, el suyo está entre ellos.
    function reachesCentral(t, w) {
        const hasSite = w.allSites || w.sites.length > 0;
        if (!hasSite) return false;
        const siteOk = t.sites === 'all' || w.allSites || t.sites.some((c) => w.sites.includes(c));
        if (!siteOk) return false;
        return !t.positionIds.length || (w.positionId && t.positionIds.includes(w.positionId));
    }
    const chosenIds = (trainingId) => new Set(db.prepare('SELECT user_id FROM trn_people WHERE training_id = ?').all(trainingId).map((r) => r.user_id));
    // Las personas de una capacitación hoy (con su ficha). `ws` = workers(...) ya leída (para no leerla cada vez)
    const chosenUserIds = (trainingId) => [...chosenIds(trainingId)];
    function recipients(t, ws) {
        if (t.area === 'specific') { const ids = chosenIds(t.id); return ws.filter((w) => ids.has(w.userId)); }
        return ws.filter((w) => reachesCentral(t, w));
    }
    const countReach = (clientId, isTest, shape) => workers(clientId, isTest).filter((w) => reachesCentral({ sites: shape.sites === 'all' ? 'all' : (shape.sites || []).map(upper), positionIds: shape.positionIds || [] }, w)).length;

    // ---- avance ----
    function progressMap(clientId, isTest) {
        const rows = db.prepare(`SELECT p.* FROM trn_progress p JOIN trn_trainings t ON t.id = p.training_id AND p.round_no = t.round_no WHERE t.client_id = ? AND t.is_test_data = ?`).all(clientId, lane(isTest));
        const map = new Map();
        rows.forEach((r) => map.set(`${r.training_id}:${r.user_id}`, r));
        return map;
    }
    const progOf = (t, userId) => db.prepare('SELECT * FROM trn_progress WHERE training_id = ? AND user_id = ? AND round_no = ?').get(t.id, userId, t.round);

    // «Cada año»: cada ronda que cumplió su año se vuelve a abrir (fecha límite +1 año, avance en cero). Devuelve las capacitaciones que cambió (para dejarlo en el historial).
    function rollRounds(clientId, isTest, today) {
        const changed = [];
        const rows = db.prepare("SELECT * FROM trn_trainings WHERE client_id = ? AND is_test_data = ? AND status = 'active' AND repeat_kind = 'yearly' AND due_date <> ''").all(clientId, lane(isTest));
        for (const r of rows) {
            let start = r.round_start || r.created_at.slice(0, 10); let due = r.due_date; let round = r.round_no; let moved = false;
            while (addYear(start) <= today && round < 500) { start = addYear(start); due = addYear(due); round += 1; moved = true; }
            if (moved) {
                db.prepare('UPDATE trn_trainings SET due_date = ?, round_no = ?, round_start = ?, updated_at = ? WHERE id = ?').run(due, round, start, nowIso(), r.id);
                changed.push({ id: r.id, name: r.name, area: r.area, round, dueDate: due, was: r.due_date });
            }
        }
        return changed;
    }

    // ---- alta, cambio y archivo ----
    function create(clientId, isTest, f, by, byId) {
        const shape = checkShape(f); if (shape) return { error: shape };
        if (nameTaken(clientId, isTest, f.name, 0)) return { error: 'NAME_TAKEN' };
        if (db.prepare('SELECT COUNT(*) AS n FROM trn_trainings WHERE client_id = ? AND is_test_data = ?').get(clientId, lane(isTest)).n >= MAX_TRAININGS) return { error: 'TOO_MANY' };
        const now = nowIso();
        const tx = db.transaction(() => {
            const info = db.prepare(`INSERT INTO trn_trainings (client_id, is_test_data, name, description, area, material_kind, material_url, material_ref, due_date, repeat_kind, round_no, round_start, sites, position_ids, status, created_by, created_by_id, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 'active', ?, ?, ?, ?)`)
                .run(clientId, lane(isTest), f.name, f.description || '', f.area, f.materialKind || 'none', f.materialUrl || '', f.materialRef || '', f.dueDate || '', f.repeat || 'none', mxToday(), f.area === 'central' ? (f.sites === 'all' ? 'all' : JSON.stringify(f.sites)) : '', f.area === 'central' ? JSON.stringify(f.positionIds || []) : '', by || '', byId || null, now, now);
            if (f.area === 'specific') setPeopleRaw(info.lastInsertRowid, f.userIds, by);
            return info.lastInsertRowid;
        });
        return { training: getTraining(clientId, isTest, tx()) };
    }
    function setPeopleRaw(trainingId, userIds, by) {
        const have = chosenIds(trainingId);
        const next = new Set(userIds);
        const add = db.prepare('INSERT OR IGNORE INTO trn_people (training_id, user_id, added_by, added_at) VALUES (?, ?, ?, ?)');
        const del = db.prepare('DELETE FROM trn_people WHERE training_id = ? AND user_id = ?');
        const added = []; const removed = [];
        next.forEach((id) => { if (!have.has(id)) { add.run(trainingId, id, by || '', nowIso()); added.push(id); } });
        have.forEach((id) => { if (!next.has(id)) { del.run(trainingId, id); removed.push(id); } });
        return { added, removed };
    }
    // Cambia lo que llegue en `f` (parcial). Devuelve { before, training, peopleDiff }.
    function update(clientId, isTest, id, f, by) {
        const cur = rowOf(clientId, isTest, id); if (!cur) return { error: 'NOT_FOUND' };
        const before = view(cur);
        const beforePeople = [...chosenIds(cur.id)];
        const next = { ...before, userIds: beforePeople, ...f };
        if (f.area === 'central' && f.positionIds === undefined) next.positionIds = before.positionIds;
        const shape = checkShape(next); if (shape) return { error: shape };
        if (f.name !== undefined && nameTaken(clientId, isTest, next.name, cur.id)) return { error: 'NAME_TAKEN' };
        const tx = db.transaction(() => {
            const central = next.area === 'central';
            db.prepare(`UPDATE trn_trainings SET name = ?, description = ?, area = ?, material_kind = ?, material_url = ?, material_ref = ?, due_date = ?, repeat_kind = ?, sites = ?, position_ids = ?, updated_at = ? WHERE id = ?`)
                .run(next.name, next.description || '', next.area, next.materialKind || 'none', next.materialUrl || '', next.materialRef || '', next.dueDate || '', next.repeat || 'none', central ? (next.sites === 'all' ? 'all' : JSON.stringify(next.sites)) : '', central ? JSON.stringify(next.positionIds || []) : '', nowIso(), cur.id);
            if (next.area === 'specific') return setPeopleRaw(cur.id, next.userIds, by);
            // pasa a Centralizada: las personas elegidas ya no valen (quien caiga en su sitio y puesto la recibe); su avance se conserva
            if (before.area === 'specific') db.prepare('DELETE FROM trn_people WHERE training_id = ?').run(cur.id);
            return { added: [], removed: [] };
        });
        const diff = tx();
        return { before, beforePeople, training: getTraining(clientId, isTest, cur.id), peopleDiff: diff };
    }
    function setStatus(clientId, isTest, id, status) {
        const cur = rowOf(clientId, isTest, id); if (!cur) return { error: 'NOT_FOUND' };
        if (status === 'active' && cur.status !== 'active' && db.prepare("SELECT COUNT(*) AS n FROM trn_trainings WHERE client_id = ? AND is_test_data = ? AND status = 'active'").get(clientId, lane(isTest)).n >= MAX_TRAININGS) return { error: 'TOO_MANY' };
        db.prepare('UPDATE trn_trainings SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), cur.id);
        return { before: view(cur), training: getTraining(clientId, isTest, cur.id) };
    }

    // ---- lo que hace la persona ----
    // action: 'start' | 'done' | 'undo' (quita «terminada»: vuelve a «en curso»). Solo si la capacitación es de esa persona hoy.
    function mark(clientId, isTest, trainingId, userId, action, today) {
        const t = getTraining(clientId, isTest, trainingId); if (!t || t.status !== 'active') return { error: 'NOT_FOUND' };
        const ws = workers(clientId, isTest);
        if (!recipients(t, ws).some((w) => w.userId === userId)) return { error: 'NOT_FOUND' };
        const cur = progOf(t, userId);
        const now = nowIso();
        const beforeStatus = personStatus(t, cur, today);
        if (action === 'start') {
            if (cur) { if (cur.status === 'done') return { training: t, status: beforeStatus, beforeStatus, unchanged: true }; return { training: t, status: beforeStatus, beforeStatus, unchanged: true }; }
            db.prepare("INSERT INTO trn_progress (training_id, user_id, round_no, status, started_at, updated_at) VALUES (?, ?, ?, 'started', ?, ?)").run(t.id, userId, t.round, now, now);
        } else if (action === 'done') {
            if (cur && cur.status === 'done') return { training: t, status: 'ok', beforeStatus, unchanged: true };
            if (cur) db.prepare("UPDATE trn_progress SET status = 'done', done_at = ?, marked_by = ?, updated_at = ? WHERE id = ?").run(now, userId, now, cur.id);
            else db.prepare("INSERT INTO trn_progress (training_id, user_id, round_no, status, started_at, done_at, marked_by, updated_at) VALUES (?, ?, ?, 'done', ?, ?, ?, ?)").run(t.id, userId, t.round, now, now, userId, now);
        } else if (action === 'undo') {
            if (!cur || cur.status !== 'done') return { training: t, status: beforeStatus, beforeStatus, unchanged: true };
            db.prepare("UPDATE trn_progress SET status = 'started', done_at = NULL, marked_by = NULL, updated_at = ? WHERE id = ?").run(now, cur.id);
        } else return { error: 'ACTION' };
        const after = progOf(t, userId);
        return { training: t, status: personStatus(t, after, today), beforeStatus, progress: after };
    }

    // «Mis capacitaciones»: las de ESTA persona hoy (centralizadas por su sitio y puesto, más las específicas donde está). Cada una con por qué le llegó y cómo va.
    function mineFor(clientId, isTest, userId, today, { sitesNames = {} } = {}) {
        const ws = workers(clientId, isTest);
        const me = ws.find((w) => w.userId === userId) || null;
        const out = [];
        listTrainings(clientId, isTest, { includeArchived: false }).forEach((t) => {
            let why = null;
            if (t.area === 'specific') { if (chosenIds(t.id).has(userId) && me) why = { kind: 'chosen' }; }
            else if (me && reachesCentral(t, me)) {
                const matched = t.sites === 'all' ? me.sites : me.allSites ? t.sites : me.sites.filter((c) => t.sites.includes(c));
                why = { kind: t.positionIds.length ? 'position' : 'all', position: me.positionName || '', site: (matched[0] && (sitesNames[matched[0]] || matched[0])) || '', allSites: t.sites === 'all' || me.allSites };
            }
            if (!why) return;
            const prog = progOf(t, userId);
            out.push({ ...t, why, myStatus: personStatus(t, prog, today), startedAt: prog ? prog.started_at : null, doneAt: prog ? prog.done_at : null });
        });
        return { person: me ? { userId: me.userId, name: me.name, positionName: me.positionName } : null, items: out };
    }
    // ¿Esta capacitación es de esta persona hoy? (para abrir el material)
    function isMine(clientId, isTest, trainingId, userId) {
        const t = getTraining(clientId, isTest, trainingId); if (!t || t.status !== 'active') return null;
        return recipients(t, workers(clientId, isTest)).some((w) => w.userId === userId) ? t : null;
    }

    // ---- lo que ve la administración ----
    // Recorte por Sitio de quien mira (la misma regla de Análisis: sin asignación no hay recorte; con sitios elegidos solo esos; «todos mis sitios» ve todo). viewerId = la cuenta que mira.
    function scopeOf(viewerId) {
        const place = viewerId && getUserPlaceScope ? getUserPlaceScope(viewerId) : { limited: false };
        if (!place.limited || place.allSites) return { limited: false };
        return { limited: true, sites: (place.sites || []).map(upper) };
    }
    const personInScope = (w, scope) => !scope.limited || (w.allSites ? scope.sites.length > 0 : w.sites.some((c) => scope.sites.includes(c)));
    function trainingInScope(t, scope, ctx) {
        if (!scope.limited) return true;
        if (t.createdById && t.createdById === ctx.viewerId) return true;
        if (t.area === 'central') return t.sites === 'all' ? scope.sites.length > 0 : t.sites.some((c) => scope.sites.includes(c));
        return recipients(t, ctx.ws).some((w) => personInScope(w, scope));
    }
    // Todo lo del «Plan de capacitación»: cada capacitación con su número de personas, su avance y su estatus. { items, kpis }
    function planFor(clientId, isTest, viewerId, today, areas) {
        const ws = workers(clientId, isTest);
        const scope = scopeOf(viewerId);
        const prog = progressMap(clientId, isTest);
        const ctx = { ws, viewerId };
        const items = [];
        listTrainings(clientId, isTest).forEach((t) => {
            if (areas && !areas.includes(t.area)) return;
            if (!trainingInScope(t, scope, ctx)) return;
            const people = recipients(t, ws).filter((w) => personInScope(w, scope));
            const counts = { n: people.length, ok: 0, curso: 0, venc: 0, pend: 0 };
            people.forEach((w) => { counts[personStatus(t, prog.get(`${t.id}:${w.userId}`), today)] += 1; });
            items.push({ ...t, preview: people.slice(0, 2).map((w) => w.name), people: counts.n, done: counts.ok, started: counts.curso, overdue: counts.venc, pending: counts.pend, pct: counts.n ? Math.round((counts.ok * 100) / counts.n) : 0, overall: t.status === 'archived' ? 'archived' : overallStatus(t, counts, today) });
        });
        const live = items.filter((i) => i.status === 'active');
        const peopleSet = new Set(); let totalSlots = 0; let doneSlots = 0;
        live.forEach((i) => { totalSlots += i.people; doneSlots += i.done; });
        live.forEach((t) => recipients(t, ws).filter((w) => personInScope(w, scope)).forEach((w) => peopleSet.add(w.userId)));
        const kpis = { trainings: live.length, people: peopleSet.size, pct: totalSlots ? Math.round((doneSlots * 100) / totalSlots) : 0, overdue: live.filter((i) => i.overall === 'venc').length, soon: live.filter((i) => i.overall === 'porvencer').length };
        return { items, kpis, ws, scope, prog };
    }
    // El seguimiento por persona: columnas = capacitaciones activas, renglones = personas; cada celda un estatus o null («no aplica»). Se corta en 40 capacitaciones y 500 personas.
    function trackingFor(clientId, isTest, viewerId, today, siteNames = {}, areas) {
        const { items, ws, scope, prog } = planFor(clientId, isTest, viewerId, today, areas);
        const cols = items.filter((i) => i.status === 'active').slice(0, 40);
        const rows = new Map();
        cols.forEach((t) => recipients(t, ws).filter((w) => personInScope(w, scope)).forEach((w) => {
            if (!rows.has(w.userId)) rows.set(w.userId, { userId: w.userId, name: w.name, positionName: w.positionName, site: w.allSites ? '' : w.sites.map((c) => siteNames[c] || c).slice(0, 2).join(', ') + (w.sites.length > 2 ? ` +${w.sites.length - 2}` : ''), allSites: w.allSites, cells: {}, ok: 0, n: 0, venc: 0 });
            const row = rows.get(w.userId);
            const st = personStatus(t, prog.get(`${t.id}:${w.userId}`), today);
            row.cells[t.id] = st; row.n += 1; if (st === 'ok') row.ok += 1; if (st === 'venc') row.venc += 1;
        }));
        const people = [...rows.values()].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 500).map((r) => ({ ...r, pct: r.n ? Math.round((r.ok * 100) / r.n) : 0 }));
        return { trainings: cols.map((t) => ({ id: t.id, name: t.name, area: t.area, dueDate: t.dueDate, overall: t.overall })), people, truncated: items.filter((i) => i.status === 'active').length > cols.length };
    }
    // Una capacitación con su gente: cada persona, cómo va y cuándo empezó / terminó
    function detailFor(clientId, isTest, viewerId, id, today, siteNames = {}) {
        const t = getTraining(clientId, isTest, id); if (!t) return null;
        const ws = workers(clientId, isTest);
        const scope = scopeOf(viewerId);
        if (!trainingInScope(t, scope, { ws, viewerId })) return null;
        const prog = progressMap(clientId, isTest);
        const people = recipients(t, ws).filter((w) => personInScope(w, scope)).map((w) => {
            const p = prog.get(`${t.id}:${w.userId}`) || null;
            const doneBy = p && p.marked_by ? (ws.find((x) => x.userId === p.marked_by) || {}).name || '' : '';
            return { userId: w.userId, name: w.name, positionName: w.positionName, site: w.allSites ? '' : w.sites.map((c) => siteNames[c] || c).join(', '), allSites: w.allSites, status: personStatus(t, p, today), startedAt: p ? p.started_at : null, doneAt: p ? p.done_at : null, doneBy };
        });
        const counts = { n: people.length, ok: people.filter((p) => p.status === 'ok').length, curso: people.filter((p) => p.status === 'curso').length };
        return { training: t, people, pct: counts.n ? Math.round((counts.ok * 100) / counts.n) : 0, overall: t.status === 'archived' ? 'archived' : overallStatus(t, counts, today) };
    }
    // La capacitación solo si quien administra puede verla (misma regla de recorte por Sitio): para editar, archivar o abrir su material
    function visibleTo(clientId, isTest, viewerId, id) {
        const t = getTraining(clientId, isTest, id); if (!t) return null;
        return trainingInScope(t, scopeOf(viewerId), { ws: workers(clientId, isTest), viewerId }) ? t : null;
    }
    // Las personas que se pueden elegir para una Específica (las de quien mira, recortadas por su sitio)
    const pickablePeople = (clientId, isTest, viewerId) => { const scope = scopeOf(viewerId); return workers(clientId, isTest).filter((w) => personInScope(w, scope)).map((w) => ({ userId: w.userId, name: w.name, positionName: w.positionName, site: w.allSites ? '' : w.sites.join(', '), allSites: w.allSites })); };
    // Para el aviso «N personas verían menos» al cambiar de área o de sitio/puesto: cuántas de las que la reciben hoy dejarían de recibirla con la forma nueva
    function losingIfChanged(clientId, isTest, id, next) {
        const t = getTraining(clientId, isTest, id); if (!t) return { reach: 0, losing: 0 };
        const ws = workers(clientId, isTest);
        const now = new Set(recipients(t, ws).map((w) => w.userId));
        const shape = { ...t, ...next };
        let future;
        if (shape.area === 'specific') { const ids = new Set(next.userIds || []); future = ws.filter((w) => ids.has(w.userId)); }
        else future = ws.filter((w) => reachesCentral({ sites: shape.sites === 'all' ? 'all' : (shape.sites || []).map(upper), positionIds: shape.positionIds || [] }, w));
        const keep = new Set(future.map((w) => w.userId));
        let losing = 0; now.forEach((u) => { if (!keep.has(u)) losing += 1; });
        return { reach: future.length, losing, current: now.size };
    }
    // «Material de apoyo» del cliente (solo para elegir cuál se liga a una capacitación): título, nombre del archivo y de dónde es. El archivo se entrega por trainingRoutes.js con la llave de SU carpeta.
    const supportMaterials = (clientId) => db.prepare('SELECT id, title, original_filename AS filename, department_label AS departmentLabel, area_label AS areaLabel, category FROM support_materials WHERE client_id = ? ORDER BY created_at DESC, id DESC LIMIT 300').all(clientId);
    const supportMaterialOf = (clientId, id) => db.prepare('SELECT id, title, original_filename AS filename FROM support_materials WHERE client_id = ? AND id = ?').get(clientId, Number(id) || 0) || null;
    // Al borrar la cuenta o la persona: nada que guardar aquí más allá de lo suyo (user_id sin llave: se limpia a mano si el cliente se borra; con el cliente se van las capacitaciones por cascada)
    function forgetUser(userId) {
        db.prepare('DELETE FROM trn_people WHERE user_id = ?').run(Number(userId) || 0);
        db.prepare('DELETE FROM trn_progress WHERE user_id = ?').run(Number(userId) || 0);
    }

    return {
        NAME_MAX, DESC_MAX, URL_MAX, MAX_TRAININGS, MAX_PEOPLE, SOON_DAYS,
        readTraining, checkShape, readToday, mxToday,
        listTrainings, getTraining, create, update, setStatus, workers, recipients, countReach, rollRounds, mark, mineFor, isMine,
        chosenUserIds, planFor, trackingFor, detailFor, visibleTo, pickablePeople, losingIfChanged, forgetUser, supportMaterials, supportMaterialOf, personStatus, overallStatus,
    };
};
module.exports.readTraining = readTraining;
module.exports.addYear = addYear;
module.exports.personStatus = personStatus;
module.exports.overallStatus = overallStatus;
module.exports.readToday = readToday;
module.exports.mxToday = mxToday;
