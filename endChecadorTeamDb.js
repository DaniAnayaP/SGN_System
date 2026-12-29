'use strict';
// ---------------------------------------------------------------------------
// CHECADOR «MI EQUIPO» (Daniel, 2026-12-22: «que yo pueda tener un grupo de relación de checadas con ciertas personas… para mi equipo de trabajo o mi negocio en caso de que no haya contratado un negocio desde SGN»; «Sí a las recomendaciones»).
// Una PERSONA (con su Umbral y el servicio «Checador» en prueba o contratado) arma GRUPOS de checadas con las personas de su equipo. Cada integrante tiene SU Umbral, entra con un código de un solo uso, ACEPTA lo que se le va a ver y puede
// salirse cuando quiera. Quien administra el grupo (el «dueño») ve SOLO las checadas de cada integrante DENTRO de ese grupo (entrada, descanso, salida, horas y tiempo extra, y dónde estaba en el momento de checar); NUNCA ve el Checador
// personal de nadie, ni sus otros grupos, ni el checador de su negocio. El integrante ve EXACTAMENTE lo que ve el dueño de él (misma consulta: `visibleTo`).
//
// Es APARTE del Checador personal (endChecadorPersonalDb.js) y del del negocio (endChecadorDb.js): tablas propias, con la persona como dueña o integrante (sin client_id ni user_id):
//   chkt_groups   el grupo: dueño (owner_person_id), nombre y la tolerancia de entrada
//   chkt_shifts   el horario del grupo: por día de la semana, a qué hora empieza y cuántos minutos le tocan (0 = descanso). De aquí salen el retardo y el tiempo EXTRA (por día y por semana)
//   chkt_places   los lugares del grupo (un círculo: centro cifrado + radio). Fuera del lugar solo se MARCA; nunca se bloquea
//   chkt_members  los integrantes: el nombre con que el dueño los llama (label), su estado (activa / salió / la quitaron) y cuándo aceptó. person_id queda en NULL si borra su cuenta o sus datos («Persona que salió»)
//   chkt_invites  las invitaciones: un código de UN SOLO USO por persona, vale 7 días y el dueño la puede anular. Solo se guarda su huella (sha256), nunca el código
//   chkt_punches  cada checada del integrante en el grupo. La hora es la REAL del toque (UTC). La UBICACIÓN va CIFRADA (CHECADOR_ENC_KEY) y solo del momento de checar (aquí NO hay «abrió la app»)
// El interruptor global (system_state.chk_team_enabled) NACE APAGADO y, sin la llave de cifrado buena, no abre. El que PAGA es el dueño (su mes de prueba o su contrato del servicio «checador»); el integrante checa GRATIS.
//
// Decisiones (sugerencia mía*, para que Daniel las confirme): hasta 3 grupos por dueño y 50 integrantes por grupo · invitación de un solo uso, 7 días · el dueño pone el nombre con que ve a cada quien (no ve el nombre ni el celular de la persona) ·
// si el dueño deja de tener el servicio (se acaba la prueba) el grupo queda EN PAUSA: nadie checa, pero todos pueden ver su historial y salirse · al salirse o ser quitado, el dueño CONSERVA las horas ya trabajadas pero se borra la ubicación
// exacta · si el integrante borra su cuenta o sus datos, sus checadas quedan SIN su nombre («Persona que salió») y sin ubicación · si el dueño borra el grupo o su cuenta, se borra todo el grupo · sin «abrió la app» (ubicación solo al checar) ·
// tolerancia de entrada 0–60 min (de fábrica 10): llegar después de «hora de entrada + tolerancia» cuenta como retardo, ANTES no · el tiempo extra se cuenta por día y por semana, sin sumarse (igual que el personal).
// [POR CONFIRMAR con el abogado] el aviso corto de que, al salirse, el dueño conserva las horas ya trabajadas.
// FOTO AL CHECAR (opcional y apagada de fábrica): sus tablas, permisos y borrados están en endChecadorPhotoDb.js (store.photos).
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const { fromEnv } = require('./fieldCrypto');
const base = require('./endChecadorDb'); // solo las funciones sueltas de fecha y distancia (nada del negocio)
const PLAN = require('./endChecadorPlan'); // «el año»: descansos obligatorios y qué marca cada día
const personal = require('./endChecadorPersonalDb'); // solo las piezas PURAS del análisis (turnos, horas, extra)

const { addDays, daysBetween, isDate, hhmm, localOf, dowOf, haversine, clampInt, oneLine } = base;
const { rowsByShiftDay, rowsSince, rowsOfDay, dayPunch, analyze, weekStart, earlyOf, earlyList, markCovered, addColumns, EARLY_COLS, NOTE_MAX, sessionsOf, parseHm, localToMs } = personal;
const EXTRA = { backDays: 7, minMin: 15, maxMin: 720, maxPending: 20, listDays: 31 }; // «Agregar tiempo extra»: los mismos topes que el Checador del negocio
const GROUP_MARKS = ['work', 'rest', 'obl', 'fes', 'asu']; // para TODO el grupo; vacaciones, incapacidad y permiso son siempre de UNA persona
const EARLY_PENDING_DAYS = 31; // cuánto tiempo sigue en «Por autorizar»
const SWITCH_KEY = 'chk_team_enabled';
const SERVICE = 'checador';
const MIN_MS = 60000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const UNDO_MS = 30 * 1000;
const MAX_AGE_MS = 7 * DAY_MS;
const MAX_FUTURE_MS = 5 * MIN_MS;
const SKEW_MS = 2 * MIN_MS;
const LATE_SYNC_MS = 5 * MIN_MS;
const FORGOT_AFTER_H = 16;
const GPS_TOL_M = 30;
const MAX_GROUPS = 3;
const MAX_MEMBERS = 50;
const MAX_PLACES = 20;
const MAX_MEMBERSHIPS = 10;
const MAX_OPEN_INVITES = 100;
const INVITE_MS = 7 * DAY_MS;
const MAX_RANGE_DAYS = 62;
const MAX_PUNCHES_PER_DAY = 40;
const MAX_EXPORT_PUNCHES = 20000;
const GEO_REASONS = ['denied', 'unavailable', 'declined'];
const KINDS = ['in', 'out', 'break_start', 'break_end'];
const LIMITS = { name: 60, label: 40, radiusMin: 20, radiusMax: 2000, dayMaxMin: 960, stepMin: 5, tolMax: 60, defaultTol: 10, defaultStart: 540 };
const CONSENT_VERSION = 1;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin I, L, O, 0 ni 1: no se confunden al dictarlos
const CODE_LEN = 8;

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const isoOf = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const num = (v) => (typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN));
const normalizeCode = (raw) => {
    const s = typeof raw === 'string' ? raw.toUpperCase().replace(/[\s-]+/g, '') : '';
    return s.length === CODE_LEN && [...s].every((ch) => ALPHABET.includes(ch)) ? s : '';
};
const hashOf = (norm) => crypto.createHash('sha256').update(`chk-team:${norm}`).digest('hex');
const showCode = (norm) => `${norm.slice(0, 4)}-${norm.slice(4)}`;
const newCode = () => { let s = ''; for (let i = 0; i < CODE_LEN; i += 1) s += ALPHABET[crypto.randomInt(ALPHABET.length)]; return s; };

module.exports = function createEndChecadorTeamDb(db, deps = {}) {
    const fc = deps.crypto || fromEnv('CHECADOR_ENC_KEY');
    const AAD = (table, col, id) => `${table}|${col}|${id}`;
    db.exec(`
        CREATE TABLE IF NOT EXISTS chkt_groups (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name            TEXT NOT NULL,
            tol_min         INTEGER NOT NULL DEFAULT 10,
            created_at      TEXT NOT NULL,
            updated_at      TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_chkt_groups_owner ON chkt_groups(owner_person_id);
        CREATE TABLE IF NOT EXISTS chkt_shifts (
            group_id   INTEGER NOT NULL REFERENCES chkt_groups(id) ON DELETE CASCADE,
            dow        INTEGER NOT NULL CHECK (dow BETWEEN 0 AND 6),
            start_min  INTEGER NOT NULL DEFAULT 540,
            minutes    INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (group_id, dow)
        );
        CREATE TABLE IF NOT EXISTS chkt_places (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            group_id   INTEGER NOT NULL REFERENCES chkt_groups(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            geo        TEXT NOT NULL DEFAULT '',
            radius_m   INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chkt_places_name ON chkt_places(group_id, name COLLATE NOCASE);
        CREATE TABLE IF NOT EXISTS chkt_members (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            group_id        INTEGER NOT NULL REFERENCES chkt_groups(id) ON DELETE CASCADE,
            person_id       INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            label           TEXT NOT NULL DEFAULT '',
            state           TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'left', 'removed')),
            anonymized      INTEGER NOT NULL DEFAULT 0,
            consent_at      TEXT NOT NULL,
            consent_version INTEGER NOT NULL DEFAULT 1,
            joined_at       TEXT NOT NULL,
            left_at         TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chkt_members_person ON chkt_members(person_id);
        CREATE INDEX IF NOT EXISTS idx_chkt_members_group ON chkt_members(group_id, state);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chkt_members_one ON chkt_members(group_id, person_id) WHERE person_id IS NOT NULL;
        CREATE TABLE IF NOT EXISTS chkt_invites (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            group_id    INTEGER NOT NULL REFERENCES chkt_groups(id) ON DELETE CASCADE,
            code_hash   TEXT NOT NULL UNIQUE,
            label       TEXT NOT NULL,
            created_at  TEXT NOT NULL,
            expires_at  TEXT NOT NULL,
            used_at     TEXT NOT NULL DEFAULT '',
            revoked_at  TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chkt_invites_group ON chkt_invites(group_id);
        CREATE TABLE IF NOT EXISTS chkt_punches (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            group_id    INTEGER NOT NULL REFERENCES chkt_groups(id) ON DELETE CASCADE,
            member_id   INTEGER NOT NULL REFERENCES chkt_members(id) ON DELETE CASCADE,
            kind        TEXT NOT NULL CHECK (kind IN ('in', 'out', 'break_start', 'break_end')),
            at_utc      TEXT NOT NULL,
            tz_min      INTEGER NOT NULL,
            local_date  TEXT NOT NULL,
            received_at TEXT NOT NULL,
            place_id    INTEGER,
            inside      INTEGER,
            geo_state   TEXT NOT NULL DEFAULT 'none',
            geo         TEXT NOT NULL DEFAULT '',
            flags       TEXT NOT NULL DEFAULT '',
            action_id   TEXT NOT NULL DEFAULT '',
            voided_at   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chkt_punches_member ON chkt_punches(member_id, at_utc);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chkt_punches_action ON chkt_punches(member_id, action_id) WHERE action_id <> '';
        -- «El año del grupo» (2026-12-24): festivos, asuetos, vacaciones… member_id 0 = todo el grupo. Sin fila = como diga el horario (los obligatorios de ley salen solos)
        CREATE TABLE IF NOT EXISTS chkt_days (
            group_id    INTEGER NOT NULL REFERENCES chkt_groups(id) ON DELETE CASCADE,
            member_id   INTEGER NOT NULL DEFAULT 0,
            date        TEXT NOT NULL,
            mark        TEXT NOT NULL,
            updated_at  TEXT NOT NULL,
            PRIMARY KEY (group_id, member_id, date)
        );
        -- «Tiempo extra que no se checó»: lo pide quien trabaja y solo cuenta cuando quien administra lo autoriza (la nota va cifrada)
        CREATE TABLE IF NOT EXISTS chkt_extra (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            group_id    INTEGER NOT NULL REFERENCES chkt_groups(id) ON DELETE CASCADE,
            member_id   INTEGER NOT NULL REFERENCES chkt_members(id) ON DELETE CASCADE,
            date        TEXT NOT NULL,
            in_utc      TEXT NOT NULL,
            out_utc     TEXT NOT NULL,
            tz_min      INTEGER NOT NULL,
            note        TEXT NOT NULL DEFAULT '',
            status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
            asked_at    TEXT NOT NULL,
            decided_at  TEXT NOT NULL DEFAULT '',
            action_id   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chkt_extra_member ON chkt_extra(member_id, date);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chkt_extra_action ON chkt_extra(member_id, action_id) WHERE action_id <> '';
    `);

    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
    const cryptoReady = () => fc.ready();
    const cryptoState = () => fc.state();
    const keyError = () => ({ error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 });
    const id0 = (v) => Number(v) || 0;

    // ------------------------------------------------------------------ grupos (del DUEÑO)
    const ownedRow = (pid, gid) => db.prepare('SELECT * FROM chkt_groups WHERE id = ? AND owner_person_id = ?').get(id0(gid), id0(pid)) || null;
    const groupRow = (gid) => db.prepare('SELECT * FROM chkt_groups WHERE id = ?').get(id0(gid)) || null;
    const countOf = (sql, ...args) => db.prepare(sql).get(...args).n;
    const activeN = (gid) => countOf("SELECT COUNT(*) AS n FROM chkt_members WHERE group_id = ? AND state = 'active'", gid);
    const openInvitesN = (gid) => countOf("SELECT COUNT(*) AS n FROM chkt_invites WHERE group_id = ? AND used_at = '' AND revoked_at = '' AND expires_at > ?", gid, nowIso());
    const groupView = (g) => ({ id: g.id, name: g.name, tolMin: g.tol_min, members: activeN(g.id), pending: openInvitesN(g.id), createdAt: g.created_at });
    function readGroup(body, { partial = false } = {}) {
        const b = body && typeof body === 'object' ? body : {}; const f = {};
        if (!partial || 'name' in b) { const name = oneLine(b.name, LIMITS.name); if (!name) return { error: 'CHKT_NAME' }; f.name = name; }
        if ('tolMin' in b) { const t = clampInt(b.tolMin, 0, LIMITS.tolMax); if (t === null) return { error: 'CHKT_TOL' }; f.tolMin = t; }
        return { fields: f };
    }
    function createGroup(pid, f) {
        if (countOf('SELECT COUNT(*) AS n FROM chkt_groups WHERE owner_person_id = ?', id0(pid)) >= MAX_GROUPS) return { error: 'CHKT_GROUP_LIMIT', status: 409 };
        if (db.prepare('SELECT 1 FROM chkt_groups WHERE owner_person_id = ? AND name = ? COLLATE NOCASE').get(id0(pid), f.name)) return { error: 'CHKT_GROUP_DUP', status: 409 };
        const now = nowIso(); let gid = 0;
        db.transaction(() => {
            gid = db.prepare('INSERT INTO chkt_groups (owner_person_id, name, tol_min, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id0(pid), f.name, f.tolMin === undefined ? LIMITS.defaultTol : f.tolMin, now, now).lastInsertRowid;
        })();
        return { ok: true, group: groupView(groupRow(gid)) };
    }
    function updateGroup(pid, gid, f) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        if (f.name && db.prepare('SELECT 1 FROM chkt_groups WHERE owner_person_id = ? AND name = ? COLLATE NOCASE AND id <> ?').get(id0(pid), f.name, g.id)) return { error: 'CHKT_GROUP_DUP', status: 409 };
        db.prepare('UPDATE chkt_groups SET name = ?, tol_min = ?, updated_at = ? WHERE id = ?').run(f.name || g.name, f.tolMin === undefined ? g.tol_min : f.tolMin, nowIso(), g.id);
        return { ok: true, group: groupView(groupRow(g.id)) };
    }
    function deleteGroup(pid, gid) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        db.transaction(() => { photos.wipeGroup(g.id); db.prepare('DELETE FROM chkt_groups WHERE id = ?').run(g.id); })();
        return { ok: true };
    }
    const ownedOf = (pid) => db.prepare('SELECT * FROM chkt_groups WHERE owner_person_id = ? ORDER BY name COLLATE NOCASE, id').all(id0(pid)).map(groupView);

    // ------------------------------------------------------------------ el horario del grupo (jornada por día + hora de entrada)
    function scheduleOf(gid) {
        const minutes = [0, 0, 0, 0, 0, 0, 0]; const starts = [LIMITS.defaultStart, LIMITS.defaultStart, LIMITS.defaultStart, LIMITS.defaultStart, LIMITS.defaultStart, LIMITS.defaultStart, LIMITS.defaultStart];
        db.prepare('SELECT dow, start_min, minutes FROM chkt_shifts WHERE group_id = ?').all(id0(gid)).forEach((r) => { minutes[r.dow] = r.minutes; starts[r.dow] = r.start_min; });
        const weekMin = minutes.reduce((a, b) => a + b, 0);
        return { minutes, starts, defined: weekMin > 0, weekMin, daysPerWeek: minutes.filter((m) => m > 0).length };
    }
    // { days: [7 × { startMin, minutes }] } → { minutes, starts } o { error }
    function readSchedule(body) {
        const b = body && typeof body === 'object' ? body : {};
        if (!Array.isArray(b.days) || b.days.length !== 7) return { error: 'CHKT_SCHEDULE' };
        const minutes = []; const starts = [];
        for (const d of b.days) {
            const o = d && typeof d === 'object' ? d : {};
            const m = clampInt(o.minutes, 0, LIMITS.dayMaxMin); const s = clampInt(o.startMin === undefined ? LIMITS.defaultStart : o.startMin, 0, 1439);
            if (m === null || s === null || m % LIMITS.stepMin !== 0 || s % LIMITS.stepMin !== 0) return { error: 'CHKT_SCHEDULE' };
            minutes.push(m); starts.push(s);
        }
        return { minutes, starts };
    }
    function saveSchedule(pid, gid, minutes, starts) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        db.transaction(() => {
            db.prepare('DELETE FROM chkt_shifts WHERE group_id = ?').run(g.id);
            minutes.forEach((m, dow) => { if (m > 0) db.prepare('INSERT INTO chkt_shifts (group_id, dow, start_min, minutes) VALUES (?, ?, ?, ?)').run(g.id, dow, starts[dow], m); });
            db.prepare('UPDATE chkt_groups SET updated_at = ? WHERE id = ?').run(nowIso(), g.id);
        })();
        return { ok: true, schedule: scheduleOf(g.id) };
    }

    // ------------------------------------------------------------------ lugares del grupo
    const sealPlaceGeo = (id, obj) => fc.seal(JSON.stringify(obj), AAD('chkt_places', 'geo', id));
    const openPlaceGeo = (id, text) => { if (!text) return null; try { return JSON.parse(fc.open(text, AAD('chkt_places', 'geo', id))); } catch { return null; } };
    const placeView = (r) => { const g = fc.ready() ? openPlaceGeo(r.id, r.geo) : null; return { id: r.id, name: r.name, lat: g ? g.lat : null, lng: g ? g.lng : null, radiusM: r.radius_m, readable: !!g, createdAt: r.created_at }; };
    const placesOf = (gid) => db.prepare('SELECT * FROM chkt_places WHERE group_id = ? ORDER BY name COLLATE NOCASE, id').all(id0(gid)).map(placeView);
    function readPlace(body, { partial = false } = {}) {
        const b = body && typeof body === 'object' ? body : {}; const f = {};
        if (!partial || 'name' in b) { const name = oneLine(b.name, LIMITS.name); if (!name) return { error: 'CHKT_PLACE_NAME' }; f.name = name; }
        if (!partial || 'radiusM' in b) { const r = clampInt(b.radiusM, LIMITS.radiusMin, LIMITS.radiusMax); if (r === null) return { error: 'CHKT_PLACE_RADIUS' }; f.radiusM = r; }
        if (!partial || 'lat' in b || 'lng' in b) {
            const lat = num(b.lat); const lng = num(b.lng);
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return { error: 'CHKT_PLACE_GEO' };
            f.lat = Math.round(lat * 1e6) / 1e6; f.lng = Math.round(lng * 1e6) / 1e6;
        }
        return { fields: f };
    }
    function createPlace(pid, gid, f) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        if (!fc.ready()) return keyError();
        if (countOf('SELECT COUNT(*) AS n FROM chkt_places WHERE group_id = ?', g.id) >= MAX_PLACES) return { error: 'CHKT_PLACE_LIMIT', status: 409 };
        if (db.prepare('SELECT 1 FROM chkt_places WHERE group_id = ? AND name = ? COLLATE NOCASE').get(g.id, f.name)) return { error: 'CHKT_PLACE_DUP', status: 409 };
        const now = nowIso(); let id = 0;
        db.transaction(() => {
            id = db.prepare("INSERT INTO chkt_places (group_id, name, geo, radius_m, created_at, updated_at) VALUES (?, ?, '', ?, ?, ?)").run(g.id, f.name, f.radiusM, now, now).lastInsertRowid;
            db.prepare('UPDATE chkt_places SET geo = ? WHERE id = ?').run(sealPlaceGeo(id, { lat: f.lat, lng: f.lng }), id);
        })();
        return { ok: true, place: placeView(db.prepare('SELECT * FROM chkt_places WHERE id = ?').get(id)) };
    }
    function updatePlace(pid, gid, id, f) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        if (!fc.ready()) return keyError();
        const r = db.prepare('SELECT * FROM chkt_places WHERE id = ? AND group_id = ?').get(id0(id), g.id);
        if (!r) return { error: 'CHKT_NOT_FOUND', status: 404 };
        if (f.name && db.prepare('SELECT 1 FROM chkt_places WHERE group_id = ? AND name = ? COLLATE NOCASE AND id <> ?').get(g.id, f.name, r.id)) return { error: 'CHKT_PLACE_DUP', status: 409 };
        const cur = openPlaceGeo(r.id, r.geo) || { lat: 0, lng: 0 };
        db.prepare('UPDATE chkt_places SET name = ?, radius_m = ?, geo = ?, updated_at = ? WHERE id = ?').run(f.name || r.name, f.radiusM || r.radius_m, sealPlaceGeo(r.id, { lat: f.lat !== undefined ? f.lat : cur.lat, lng: f.lng !== undefined ? f.lng : cur.lng }), nowIso(), r.id);
        return { ok: true, place: placeView(db.prepare('SELECT * FROM chkt_places WHERE id = ?').get(r.id)) };
    }
    function deletePlace(pid, gid, id) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const r = db.prepare('DELETE FROM chkt_places WHERE id = ? AND group_id = ?').run(id0(id), g.id);
        return r.changes ? { ok: true } : { error: 'CHKT_NOT_FOUND', status: 404 };
    }

    // ------------------------------------------------------------------ integrantes e invitaciones
    const memberRow = (gid, mid) => db.prepare('SELECT * FROM chkt_members WHERE id = ? AND group_id = ?').get(id0(mid), id0(gid)) || null;
    const memberView = (m) => ({ id: m.id, label: m.anonymized ? '' : m.label, state: m.state, anonymized: !!m.anonymized, joinedAt: m.joined_at, leftAt: m.left_at });
    const membersOf = (gid) => db.prepare("SELECT * FROM chkt_members WHERE group_id = ? ORDER BY CASE state WHEN 'active' THEN 0 ELSE 1 END, label COLLATE NOCASE, id").all(id0(gid)).map(memberView);
    const activeMemberOf = (pid, gid) => db.prepare("SELECT * FROM chkt_members WHERE group_id = ? AND person_id = ? AND state = 'active'").get(id0(gid), id0(pid)) || null;
    // sus grupos como integrante (los activos)
    const membershipsOf = (pid) => db.prepare("SELECT m.id AS memberId, g.id AS groupId, g.name AS name FROM chkt_members m JOIN chkt_groups g ON g.id = m.group_id WHERE m.person_id = ? AND m.state = 'active' ORDER BY g.name COLLATE NOCASE").all(id0(pid));
    const wipeExtras = (mid) => { db.prepare("DELETE FROM chkt_extra WHERE member_id = ? AND status IN ('pending', 'cancelled')").run(id0(mid)); db.prepare("UPDATE chkt_extra SET note = '' WHERE member_id = ?").run(id0(mid)); };
    const wipeGeo = (mid) => db.prepare("UPDATE chkt_punches SET geo = '', note = '' WHERE member_id = ? AND (geo <> '' OR note <> '')").run(id0(mid)); // al terminar la pertenencia se borran la ubicación exacta y las observaciones; quedan las horas y «dentro/fuera»
    const inviteView = (r) => ({ id: r.id, label: r.label, createdAt: r.created_at, expiresAt: r.expires_at });
    function createInvite(pid, gid, labelRaw) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const label = oneLine(labelRaw, LIMITS.label); if (!label) return { error: 'CHKT_LABEL' };
        if (activeN(g.id) + openInvitesN(g.id) >= MAX_MEMBERS) return { error: 'CHKT_MEMBER_LIMIT', status: 409 };
        if (countOf("SELECT COUNT(*) AS n FROM chkt_invites WHERE group_id = ? AND used_at = '' AND revoked_at = ''", g.id) >= MAX_OPEN_INVITES) return { error: 'CHKT_MEMBER_LIMIT', status: 409 };
        db.prepare('DELETE FROM chkt_invites WHERE group_id = ? AND (used_at <> ? OR revoked_at <> ? OR expires_at < ?) AND created_at < ?').run(g.id, '', '', nowIso(), isoOf(Date.now() - 30 * DAY_MS)); // limpieza de lo viejo
        const norm = newCode(); const created = nowIso(); const expires = isoOf(Date.now() + INVITE_MS);
        const id = db.prepare('INSERT INTO chkt_invites (group_id, code_hash, label, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(g.id, hashOf(norm), label, created, expires).lastInsertRowid;
        return { ok: true, invite: { id, label, createdAt: created, expiresAt: expires }, code: showCode(norm) };
    }
    const invitesOf = (gid) => db.prepare("SELECT * FROM chkt_invites WHERE group_id = ? AND used_at = '' AND revoked_at = '' AND expires_at > ? ORDER BY id DESC").all(id0(gid), nowIso()).map(inviteView);
    function revokeInvite(pid, gid, id) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const r = db.prepare("UPDATE chkt_invites SET revoked_at = ? WHERE id = ? AND group_id = ? AND used_at = '' AND revoked_at = ''").run(nowIso(), id0(id), g.id);
        return r.changes ? { ok: true } : { error: 'CHKT_NOT_FOUND', status: 404 };
    }
    // ¿Vale este código? (sin gastarlo). Siempre el mismo «no» para uno mal escrito, vencido, usado o anulado: quien adivina no aprende nada.
    function peekInvite(code) {
        const norm = normalizeCode(code); if (!norm) return null;
        const r = db.prepare("SELECT i.*, g.name AS group_name, g.owner_person_id AS owner FROM chkt_invites i JOIN chkt_groups g ON g.id = i.group_id WHERE i.code_hash = ? AND i.used_at = '' AND i.revoked_at = '' AND i.expires_at > ?").get(hashOf(norm), nowIso());
        return r || null;
    }
    // Lo que la persona lee ANTES de aceptar: el grupo, cómo lo llama el dueño y el horario. (El texto de lo que el dueño ve lo pone la pantalla.)
    function previewJoin(pid, code) {
        const i = peekInvite(code); if (!i) return { error: 'CHKT_CODE_INVALID', status: 400 };
        if (i.owner === id0(pid)) return { error: 'CHKT_OWN_GROUP', status: 409 };
        return { ok: true, group: { name: i.group_name }, label: i.label, schedule: scheduleOf(i.group_id), tolMin: groupRow(i.group_id).tol_min, expiresAt: i.expires_at, places: placesOf(i.group_id).map((p) => ({ name: p.name, radiusM: p.radiusM })), ...(photos.activeFor(i.group_id) ? { photo: true } : {}) };
    }
    function join(pid, code, accept) {
        if (accept !== true) return { error: 'CHKT_CONSENT', status: 400 };
        const i = peekInvite(code); if (!i) return { error: 'CHKT_CODE_INVALID', status: 400 };
        if (i.owner === id0(pid)) return { error: 'CHKT_OWN_GROUP', status: 409 };
        if (countOf("SELECT COUNT(*) AS n FROM chkt_members WHERE person_id = ? AND state = 'active'", id0(pid)) >= MAX_MEMBERSHIPS) return { error: 'CHKT_MEMBERSHIP_LIMIT', status: 409 };
        const cur = db.prepare('SELECT * FROM chkt_members WHERE group_id = ? AND person_id = ?').get(i.group_id, id0(pid));
        if (cur && cur.state === 'active') return { error: 'CHKT_ALREADY_MEMBER', status: 409 };
        if (activeN(i.group_id) >= MAX_MEMBERS) return { error: 'CHKT_MEMBER_LIMIT', status: 409 };
        const now = nowIso(); let mid = 0;
        db.transaction(() => {
            if (cur) { // volvió: se reactiva SU fila (con su historial)
                mid = cur.id;
                db.prepare("UPDATE chkt_members SET state = 'active', label = ?, consent_at = ?, consent_version = ?, left_at = '' WHERE id = ?").run(i.label, now, CONSENT_VERSION, cur.id);
            } else mid = db.prepare('INSERT INTO chkt_members (group_id, person_id, label, state, consent_at, consent_version, joined_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(i.group_id, id0(pid), i.label, 'active', now, CONSENT_VERSION, now).lastInsertRowid;
            db.prepare('UPDATE chkt_invites SET used_at = ? WHERE id = ?').run(now, i.id);
        })();
        return { ok: true, group: { id: i.group_id, name: i.group_name }, memberId: mid };
    }
    // Si alguien sale (o lo quitan, o borra su cuenta) con el turno abierto, el turno se cierra en ese momento: así quien administra conserva las horas exactas y nadie queda «trabajando» para siempre.
    function closeOpenShift(mid, nowMs = Date.now()) {
        const last = db.prepare("SELECT * FROM chkt_punches WHERE member_id = ? AND voided_at = '' ORDER BY at_utc DESC, id DESC LIMIT 1").get(id0(mid));
        if (!last || last.kind === 'out') return; // sin turno abierto
        const lastMs = Date.parse(last.at_utc); if (nowMs - lastMs > FORGOT_AFTER_H * HOUR_MS) return; // turno olvidado: no se inventa una salida
        const atMs = Math.max(nowMs, lastMs); const at = isoOf(atMs); const loc = localOf(atMs, last.tz_min);
        const ins = "INSERT INTO chkt_punches (group_id, member_id, kind, at_utc, tz_min, local_date, received_at, geo_state, flags) VALUES (?, ?, ?, ?, ?, ?, ?, 'none', 'auto')";
        if (last.kind === 'break_start') { const r = db.prepare(ins).run(last.group_id, last.member_id, 'break_end', at, last.tz_min, loc.date, isoOf(nowMs)); if (last.meal) db.prepare('UPDATE chkt_punches SET meal = 1 WHERE id = ?').run(r.lastInsertRowid); }
        db.prepare(ins).run(last.group_id, last.member_id, 'out', at, last.tz_min, loc.date, isoOf(nowMs));
    }
    function leave(pid, gid) {
        const m = activeMemberOf(pid, gid); if (!m) return { error: 'CHKT_NOT_FOUND', status: 404 };
        db.transaction(() => { closeOpenShift(m.id); db.prepare("UPDATE chkt_members SET state = 'left', left_at = ? WHERE id = ?").run(nowIso(), m.id); wipeGeo(m.id); wipeExtras(m.id); photos.wipeMember(m.id); })();
        return { ok: true };
    }
    function removeMember(pid, gid, mid) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const m = memberRow(g.id, mid); if (!m || m.state !== 'active') return { error: 'CHKT_NOT_FOUND', status: 404 };
        db.transaction(() => { closeOpenShift(m.id); db.prepare("UPDATE chkt_members SET state = 'removed', left_at = ? WHERE id = ?").run(nowIso(), m.id); wipeGeo(m.id); wipeExtras(m.id); photos.wipeMember(m.id); })();
        return { ok: true };
    }
    function relabel(pid, gid, mid, labelRaw) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const m = memberRow(g.id, mid); if (!m || m.anonymized) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const label = oneLine(labelRaw, LIMITS.label); if (!label) return { error: 'CHKT_LABEL' };
        db.prepare('UPDATE chkt_members SET label = ? WHERE id = ?').run(label, m.id);
        return { ok: true, member: memberView(memberRow(g.id, m.id)) };
    }

    // ------------------------------------------------------------------ checadas del integrante
    addColumns(db, 'chkt_punches', [...EARLY_COLS, ['auth_state', "TEXT NOT NULL DEFAULT ''"], ['auth_at', "TEXT NOT NULL DEFAULT ''"]]);
    const photos = require('./endChecadorPhotoDb')(db, { fc, readSetting, writeSetting, teamEnabled: isEnabled, addColumns });
    const sealGeo = (id, obj) => fc.seal(JSON.stringify(obj), AAD('chkt_punches', 'geo', id));
    const sealNote = (id, text) => fc.seal(text, AAD('chkt_punches', 'note', id));
    const openNote = (r) => { if (!r.note || !fc.ready()) return ''; try { return fc.open(r.note, AAD('chkt_punches', 'note', r.id)); } catch { return ''; } };
    const openGeo = (id, text) => { if (!text) return null; try { return JSON.parse(fc.open(text, AAD('chkt_punches', 'geo', id))); } catch { return null; } };
    const punchView = (r, { withGeo = false } = {}) => {
        const l = localOf(Date.parse(r.at_utc), r.tz_min);
        const out = { id: r.id, kind: r.kind, at: r.at_utc, tz: r.tz_min, localDate: r.local_date, localMin: l.min, time: hhmm(l.min), placeId: r.place_id || null, inside: r.inside === null || r.inside === undefined ? null : !!r.inside, geoState: r.geo_state, flags: r.flags ? r.flags.split(',') : [], receivedAt: r.received_at, meal: !!r.meal, earlyMin: r.early_min || 0, note: openNote(r), auth: r.auth_state || '', photo: r.photo || '', review: r.photo_review || '' };
        if (withGeo) out.geo = r.geo && fc.ready() ? openGeo(r.id, r.geo) : null;
        return out;
    };
    const punchRows = (mid, fromDate, toDate) => db.prepare("SELECT * FROM chkt_punches WHERE member_id = ? AND voided_at = '' AND local_date >= ? AND local_date <= ? ORDER BY at_utc, id").all(id0(mid), fromDate, toDate);
    function stateBefore(mid, atIso) {
        const r = db.prepare("SELECT kind, at_utc FROM chkt_punches WHERE member_id = ? AND voided_at = '' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(id0(mid), atIso);
        if (!r) return { open: false, onBreak: false, since: '' };
        return { open: r.kind === 'in' || r.kind === 'break_start' || r.kind === 'break_end', onBreak: r.kind === 'break_start', since: r.kind === 'out' ? '' : r.at_utc };
    }
    const lastIn = (mid, atIso) => db.prepare("SELECT * FROM chkt_punches WHERE member_id = ? AND voided_at = '' AND kind = 'in' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(id0(mid), atIso);
    const lastPunchRow = (mid, atIso) => db.prepare("SELECT * FROM chkt_punches WHERE member_id = ? AND voided_at = '' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(id0(mid), atIso);
    const isForgot = (st, atMs) => !!(st.open && st.since && atMs - Date.parse(st.since) > FORGOT_AFTER_H * HOUR_MS);
    function placeAt(gid, geo) {
        const ps = placesOf(gid).filter((p) => p.readable);
        if (!ps.length || !geo) return { inside: null, place: null, dist: null };
        let best = null;
        ps.forEach((p) => { const d = haversine(geo.lat, geo.lng, p.lat, p.lng); const inn = d <= p.radiusM + GPS_TOL_M; if (!best || (inn && !best.inn) || (inn === best.inn && d < best.d)) best = { p, d, inn }; });
        return { inside: best.inn ? 1 : 0, place: best.p, dist: best.d };
    }
    const tolOf = (gid) => { const g = groupRow(gid); return g ? g.tol_min : LIMITS.defaultTol; };
    // ------------------------------------------------------------------ el año del grupo (2026-12-24)
    const dayMarks = (gid, mid, from, to) => new Map(db.prepare('SELECT date, mark FROM chkt_days WHERE group_id = ? AND member_id = ? AND date >= ? AND date <= ?').all(gid, mid, from, to).map((r) => [r.date, r.mark]));
    // El horario del grupo CON el año de esa persona (lo suyo manda sobre lo del grupo): en festivo, vacaciones… no le toca (ni falta ni retardo; lo que trabaje es extra)
    function planOf(m, from, to) {
        const sched = scheduleOf(m.group_id);
        const a = addDays(weekStart(from), -1); const z = addDays(weekStart(to), 7);
        const marks = dayMarks(m.group_id, 0, a, z); dayMarks(m.group_id, m.id, a, z).forEach((v, k) => marks.set(k, v));
        const first = sched.minutes.findIndex((x) => x > 0);
        const markAt = (d) => PLAN.markOn(marks, d);
        const on = (d) => (sched.defined ? PLAN.applyMark({ min: sched.minutes[dowOf(d)] }, markAt(d), first < 0 ? null : { min: sched.minutes[first] }) : null);
        // «Trabajo» en su descanso: entra a la hora del primer día con horario
        const startOn = (d) => (sched.minutes[dowOf(d)] > 0 || first < 0 ? sched.starts[dowOf(d)] : sched.starts[first]);
        return { sched, on, startOn, markAt };
    }
    // ------------------------------------------------------------------ «Agregar tiempo extra»: un rato que ya trabajó y no checó (2026-12-24)
    const extraNote = (r) => { if (!r.note || !fc.ready()) return ''; try { return fc.open(r.note, AAD('chkt_extra', 'note', r.id)); } catch { return ''; } };
    const extraView = (r) => {
        const a = localOf(Date.parse(r.in_utc), r.tz_min); const z = localOf(Date.parse(r.out_utc), r.tz_min);
        return { id: r.id, date: r.date, from: hhmm(a.min), to: hhmm(z.min), nextDay: z.date > r.date, minutes: Math.round((Date.parse(r.out_utc) - Date.parse(r.in_utc)) / MIN_MS), note: extraNote(r), status: r.status };
    };
    const extraRows = (mid, from, to) => db.prepare("SELECT * FROM chkt_extra WHERE member_id = ? AND status <> 'cancelled' AND date >= ? AND date <= ? ORDER BY in_utc, id").all(id0(mid), from, to);
    // los autorizados entran a las horas como un rato más: sin lugar y sin ser la entrada ni la salida del turno
    const asPunches = (x) => ['in', 'out'].map((kind) => { const at = kind === 'in' ? x.in_utc : x.out_utc; return { id: 0, kind, at_utc: at, tz_min: x.tz_min, local_date: localOf(Date.parse(at), x.tz_min).date, flags: 'extra', inside: null, geo_state: 'none', place_id: null, meal: 0, early_min: 0, auth_state: '', note: '', xnote: extraNote(x) }; });
    function withExtras(rows, approved) {
        if (!approved.length) return rows;
        const xs = approved.flatMap(asPunches).sort((p, q) => p.at_utc.localeCompare(q.at_utc) || (p.kind === 'out' ? 0 : 1) - (q.kind === 'out' ? 0 : 1));
        const out = []; let i = 0;
        xs.forEach((x) => { while (i < rows.length && (rows[i].at_utc < x.at_utc || (rows[i].at_utc === x.at_utc && x.kind === 'in'))) { out.push(rows[i]); i += 1; } out.push(x); });
        return out.concat(rows.slice(i));
    }
    // Cuánto pide el horario del grupo el día en que EMPEZÓ el turno y cuánto le falta (solo con lo CHECADO: un extra no cubre una salida temprana)
    function shiftLeft(m, date, nowMs) {
        const s = analyze({ rows: rangeRows(m.id, date, date), jornada: planOf(m, date, date).on, from: date, to: date, today: date, nowMs }).series[0];
        return { target: s.targetMin, left: s.targetMin - s.workedMin, tol: tolOf(m.group_id) };
    }
    // Una checada del integrante `m` (fila de chkt_members, ACTIVA). body = { kind, at, tz, geo, geoReason, actionId, offline, meal, note }. Fuera del lugar solo se MARCA (inside = 0); jamás se bloquea.
    function punch(m, body, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const b = body && typeof body === 'object' ? body : {};
        if (b.kind === 'open') return { ok: true, ignored: 'NOT_USED', state: stateOf(m, { tz: b.tz }, nowMs) }; // en el grupo la ubicación es SOLO al checar
        if (!KINDS.includes(b.kind)) return { error: 'CHK_KIND', status: 400 };
        const tz = clampInt(b.tz, -840, 840); if (tz === null) return { error: 'CHK_TZ', status: 400 };
        const actionId = b.actionId === undefined || b.actionId === null || b.actionId === '' ? '' : String(b.actionId);
        if (actionId && !/^[A-Za-z0-9_-]{8,64}$/.test(actionId)) return { error: 'CHK_ACTION_ID', status: 400 };
        if (actionId) {
            const again = db.prepare('SELECT * FROM chkt_punches WHERE member_id = ? AND action_id = ?').get(m.id, actionId);
            if (again) return { ok: true, replayed: true, punch: punchView(again), state: stateOf(m, { tz }, nowMs) };
        }
        let geo = null; let geoState = 'none';
        if (b.geo !== undefined && b.geo !== null) {
            const g = b.geo && typeof b.geo === 'object' ? b.geo : {};
            const lat = num(g.lat); const lng = num(g.lng); const acc = g.acc === undefined || g.acc === null ? 0 : num(g.acc);
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || !Number.isFinite(acc) || acc < 0 || acc > 100000) return { error: 'CHK_GEO', status: 400 };
            geo = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, acc: Math.round(acc) }; geoState = 'ok';
        } else if (GEO_REASONS.includes(b.geoReason)) geoState = b.geoReason;
        let atMs = nowMs; const flags = [];
        const claimed = b.at === undefined || b.at === null || b.at === '' ? NaN : Date.parse(String(b.at));
        if (b.at !== undefined && b.at !== null && b.at !== '' && !Number.isFinite(claimed)) return { error: 'CHK_AT', status: 400 };
        if (Number.isFinite(claimed)) {
            if (claimed > nowMs + MAX_FUTURE_MS) { atMs = nowMs; flags.push('clock'); }
            else if (b.offline === true) { if (claimed < nowMs - MAX_AGE_MS) return { error: 'CHK_TOO_OLD', status: 409 }; atMs = claimed; }
            else if (Math.abs(claimed - nowMs) <= SKEW_MS) atMs = claimed;
            else { atMs = nowMs; flags.push('clock'); }
        }
        if (nowMs - atMs > LATE_SYNC_MS) flags.push('late_sync');
        const atIso = isoOf(atMs);
        const loc = localOf(atMs, tz);
        const st = stateBefore(m.id, atIso);
        const forgot = isForgot(st, atMs);
        if (b.kind === 'in' && st.open && !forgot) return { error: 'CHK_ALREADY_IN', status: 409 };
        if (b.kind !== 'in' && forgot) return { error: 'CHKP_FORGOT', status: 409 };
        if (b.kind === 'out' && !st.open) return { error: 'CHK_NOT_IN', status: 409 };
        if (b.kind === 'break_start' && (!st.open || st.onBreak)) return { error: st.open ? 'CHK_ALREADY_BREAK' : 'CHK_NOT_IN', status: 409 };
        if (b.kind === 'break_end' && !st.onBreak) return { error: 'CHK_NOT_BREAK', status: 409 };
        if (countOf("SELECT COUNT(*) AS n FROM chkt_punches WHERE member_id = ? AND local_date = ? AND voided_at = ''", m.id, loc.date) >= MAX_PUNCHES_PER_DAY) return { error: 'CHKP_TOO_MANY', status: 429 };
        const hit = geo ? placeAt(m.group_id, geo) : { inside: null, place: null, dist: null };
        const received = isoOf(nowMs); let id = 0;
        const openBreak = st.onBreak ? db.prepare("SELECT meal FROM chkt_punches WHERE member_id = ? AND voided_at = '' AND kind = 'break_start' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(m.id, atIso) : null;
        const meal = b.kind === 'break_start' ? (b.meal === true ? 1 : 0) : b.kind === 'break_end' && openBreak ? openBreak.meal : 0;
        const openIn = b.kind === 'out' ? lastIn(m.id, atIso) : null; // el turno que se cierra
        db.transaction(() => {
            if (b.kind === 'out' && st.onBreak) db.prepare("INSERT INTO chkt_punches (group_id, member_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, meal) VALUES (?, ?, 'break_end', ?, ?, ?, ?, ?, NULL, 'none', 'auto', ?)").run(m.group_id, m.id, atIso, tz, loc.date, received, hit.place ? hit.place.id : null, openBreak ? openBreak.meal : 0);
            id = db.prepare('INSERT INTO chkt_punches (group_id, member_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, action_id, meal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(m.group_id, m.id, b.kind, atIso, tz, loc.date, received, hit.place ? hit.place.id : null, hit.inside, geoState, flags.join(','), actionId, meal).lastInsertRowid;
            if (geo) db.prepare('UPDATE chkt_punches SET geo = ? WHERE id = ?').run(sealGeo(id, { ...geo, d: hit.dist }), id);
            photos.markPunch(m.group_id, b.kind, id);
            // Salida antes de tiempo: queda «Por autorizar» con su observación. JAMÁS se rechaza la checada por no traerla.
            if (openIn) {
                const sh = shiftLeft(m, openIn.local_date, atMs);
                if (sh.target > 0 && sh.left > sh.tol) { const note = oneLine(b.note, NOTE_MAX); db.prepare("UPDATE chkt_punches SET early_min = ?, note = ?, auth_state = 'pending' WHERE id = ?").run(sh.left, note ? sealNote(id, note) : '', id); }
            }
        })();
        return { ok: true, punch: punchView(db.prepare('SELECT * FROM chkt_punches WHERE id = ?').get(id)), state: stateOf(m, { tz }, nowMs) };
    }
    function undo(m, punchId, nowMs = Date.now()) {
        const r = db.prepare("SELECT * FROM chkt_punches WHERE id = ? AND member_id = ? AND voided_at = ''").get(id0(punchId), m.id);
        if (!r) return { error: 'CHK_NOT_FOUND', status: 404 };
        const newer = db.prepare("SELECT 1 FROM chkt_punches WHERE member_id = ? AND voided_at = '' AND (at_utc > ? OR (at_utc = ? AND id > ?))").get(m.id, r.at_utc, r.at_utc, r.id);
        if (newer || nowMs - Date.parse(r.received_at) > UNDO_MS) return { error: 'CHK_UNDO_LATE', status: 409 };
        db.transaction(() => {
            db.prepare('UPDATE chkt_punches SET voided_at = ? WHERE id = ?').run(nowIso(), r.id);
            photos.wipePunch(r.id);
            if (r.kind === 'out') db.prepare("UPDATE chkt_punches SET voided_at = ? WHERE member_id = ? AND kind = 'break_end' AND flags = 'auto' AND at_utc = ? AND voided_at = ''").run(nowIso(), m.id, r.at_utc);
        })();
        return { ok: true, punchId: r.id, state: stateOf(m, { tz: r.tz_min }, nowMs) };
    }

    // ------------------------------------------------------------------ análisis: las horas del integrante contra el horario DEL GRUPO
    const rangeRows = (mid, from, to) => punchRows(mid, weekStart(from), addDays(addDays(weekStart(to), 6), 1));
    // retardos (después de «hora de entrada + tolerancia») y faltas (día con horario, ya pasado, desde que se unió, sin checadas)
    function decorate(out, startOn, tol, joinedDate, today) {
        const byDate = new Map(out.days.map((d) => [d.date, d])); let late = 0; let absent = 0;
        out.series.forEach((s) => {
            const d = byDate.get(s.date);
            if (d && d.in && d.targetMin > 0 && !d.extraOnly) {
                const inMin = localOf(Date.parse(d.in), d.inTz).min; const start = startOn(s.date);
                if (inMin > start + tol) { d.lateMin = inMin - start; late += 1; }
            }
            if (!d && s.targetMin > 0 && s.date < today && s.date >= joinedDate) absent += 1;
        });
        out.total.lateCount = late; out.total.absentCount = absent;
        return out;
    }
    function daysOf(m, from, to, today, nowMs = Date.now(), opts = {}) {
        const g = groupRow(m.group_id); const plan = planOf(m, from, to); const sched = plan.sched;
        const rows = rangeRows(m.id, from, to);
        const extras = extraRows(m.id, weekStart(from), addDays(weekStart(to), 6));
        const approved = extras.filter((x) => x.status === 'approved');
        const out = analyze({ rows: withExtras(rows, approved), jornada: plan.on, from, to, today, nowMs });
        // la entrada y la salida del día siguen siendo las de SUS checadas (un rato extra antes del turno no es su hora de llegada)
        if (approved.length) {
            const real = new Map(analyze({ rows, jornada: plan.on, from, to, today, nowMs }).days.map((d) => [d.date, d]));
            out.days.forEach((d) => { const r = real.get(d.date); if (!r) { d.extraOnly = true; return; } ['in', 'inTz', 'inTime', 'out', 'outTime', 'outNext', 'inRowId', 'outRowId'].forEach((k) => { d[k] = r[k]; }); });
        }
        out.jornada = sched; out.rules = { otOn: sched.defined, tolMin: g ? g.tol_min : LIMITS.defaultTol };
        out.extras = extras.filter((x) => x.date >= from && x.date <= to).map(extraView);
        out.early = earlyList(rangeRows(m.id, from, to), from, to, punchView, out.rules.tolMin); // salidas antes de tiempo, con su observación y su autorización
        if (opts.punches) { // «Mis checadas» de quien checa: cada registro con su sitio
            const names = new Map(placesOf(m.group_id).map((p) => [p.id, p.name])); const byDay = rowsByShiftDay(withExtras(punchRows(m.id, addDays(from, -1), addDays(to, 1)), approved));
            // un extra autorizado se lista con sus horas, marcado como agregado (y su nota)
            const shownAs = (r) => { const v = punchView(r, { withGeo: true }); if (r.xnote) v.note = r.xnote; return v; };
            const shots = photos.available(); // apagada, no se ve nada de fotos
            out.days.forEach((d) => { d.punches = (byDay.get(d.date) || []).map((r) => ({ ...dayPunch(shownAs(r), d.date, names.get(r.place_id)), ...(shots && r.photo ? { photo: r.photo, review: r.photo_review || '' } : {}) })); });
        }
        return decorate(out, plan.startOn, g ? g.tol_min : LIMITS.defaultTol, String(m.joined_at || '').slice(0, 10), today);
    }
    function stateOf(m, q = {}, nowMs = Date.now()) {
        const tz = clampInt(q.tz, -840, 840); const tzv = tz === null ? -360 : tz;
        const today = localOf(nowMs, tzv).date;
        const atIso = isoOf(nowMs + 1000);
        const st = stateBefore(m.id, atIso);
        const forgot = isForgot(st, nowMs);
        const li = st.open ? lastIn(m.id, atIso) : null;
        const shiftDate = shiftDateOf(m.id, st, li, forgot, today, atIso);
        const fromDate = li ? li.local_date : shiftDate;
        const rows = rowsSince(punchRows(m.id, addDays(fromDate, -1), addDays(today, 1)), fromDate);
        const list = markCovered(rows.map((r) => punchView(r)), rows, tolOf(m.group_id));
        const todayList = list.slice(-60);
        const last = todayList.length ? todayList[todayList.length - 1] : null;
        const day = daysOf(m, shiftDate, shiftDate, today, nowMs);
        const rec = day.series[0] || { workedMin: 0, targetMin: 0, extraMin: 0 };
        const j = day.jornada; const dayRec = day.days[0] || null;
        const sh = shiftLeft(m, shiftDate, nowMs); // la jornada que se ve (si cruzó la medianoche, la del día en que empezó), contada solo con lo checado
        const plan = planOf(m, shiftDate, shiftDate);
        return {
            today, shiftDate, tz: tzv, open: st.open && !forgot, onBreak: st.onBreak && !forgot, since: st.since, forgot, shift: null, isShiftDay: rec.targetMin > 0, dayMark: j.defined ? plan.markAt(shiftDate) : '', place: null, gpsTolM: GPS_TOL_M, placeMissing: false,
            last, punches: todayList, workedMin: rec.workedMin, targetMin: rec.targetMin, extraMin: rec.extraMin, jornadaDefined: j.defined, lateMin: dayRec ? dayRec.lateMin : 0, startMin: plan.startOn(shiftDate), tolMin: day.rules.tolMin,
            onMeal: !!(st.onBreak && !forgot && last && last.meal), ...photos.memberInfo(m), shiftTarget: sh.target, shiftLeftMin: sh.left, earlyTolMin: day.rules.tolMin,
            canUndoId: last && nowMs - Date.parse(last.receivedAt) <= UNDO_MS ? last.id : 0, consent: true, placesN: countOf('SELECT COUNT(*) AS n FROM chkt_places WHERE group_id = ?', m.group_id),
        };
    }
    function whereFor(m, date) {
        const rows = rowsOfDay(punchRows(m.id, addDays(date, -1), addDays(date, 1)), date);
        const pl = placesOf(m.group_id).filter((p) => p.readable);
        const withPlace = rows.find((r) => r.place_id); const place = withPlace ? pl.find((p) => p.id === withPlace.place_id) : null;
        const shown = place || pl[0] || null;
        return {
            date, place: shown ? { id: shown.id, name: shown.name, lat: shown.lat, lng: shown.lng, radiusM: shown.radiusM } : null, gpsTolM: GPS_TOL_M,
            points: rows.map((r) => { const v = punchView(r, { withGeo: true }); return { id: v.id, kind: v.kind, meal: v.meal, at: v.at, tz: v.tz, time: v.time, inside: v.inside, geoState: v.geoState, geo: v.geo ? { lat: v.geo.lat, lng: v.geo.lng, acc: v.geo.acc, d: v.geo.d == null ? null : v.geo.d } : null }; }),
        };
    }

    // ------------------------------------------------------------------ lo que ve el DUEÑO (y, con la MISMA consulta, el integrante de sí mismo)
    // `visibleTo(m, from, to)`: las horas, el extra y las checadas del integrante en ESTE grupo. Nada más. Es lo que muestran el detalle del dueño y «Lo que ve quien administra el grupo» del integrante.
    function visibleTo(m, from, to, today, nowMs = Date.now()) {
        const d = daysOf(m, from, to, today, nowMs);
        const shots = photos.available();
        const punches = punchRows(m.id, from, to).map((r) => { const v = punchView(r); const e = d.early.find((x) => x.punchId === v.id); return { id: v.id, kind: v.kind, localDate: v.localDate, time: v.time, inside: v.inside, geoState: v.geoState, flags: v.flags, meal: v.meal, earlyMin: v.earlyMin, note: v.note, auth: v.auth, covered: !!(e && e.covered), ...(shots && v.photo ? { photo: v.photo, review: v.review } : {}) }; });
        return { member: memberView(m), group: { id: m.group_id, name: (groupRow(m.group_id) || {}).name || '' }, from, to, total: d.total, days: d.days, weeks: d.weeks, series: d.series, jornada: d.jornada, rules: d.rules, early: d.early, extras: d.extras, punches };
    }
    // ¿De qué día es la jornada que se ve en «Hoy»? La abierta, del día en que empezó; la que se cerró hoy, también; si no, hoy.
    function shiftDateOf(mid, st, li, forgot, today, atIso) {
        if (st.open) return li && !forgot ? li.local_date : today;
        const last = lastPunchRow(mid, atIso);
        const inRow = last && last.kind === 'out' && last.local_date === today ? lastIn(mid, last.at_utc) : null;
        return inRow ? inRow.local_date : today;
    }
    function todayBoard(pid, gid, tzQ, nowMs = Date.now()) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const tz = clampInt(tzQ, -840, 840); const tzv = tz === null ? -360 : tz; const today = localOf(nowMs, tzv).date;
        const atIso = isoOf(nowMs + 1000);
        const rows = db.prepare("SELECT * FROM chkt_members WHERE group_id = ? AND state = 'active' ORDER BY label COLLATE NOCASE, id").all(g.id).map((m) => {
            const st = stateBefore(m.id, atIso); const forgot = isForgot(st, nowMs);
            const lastInRow = st.open ? lastIn(m.id, atIso) : null;
            const shiftDate = shiftDateOf(m.id, st, lastInRow, forgot, today, atIso); // quien trabaja de noche sigue saliendo «En turno» o «Ya salió», no «Sin checar»
            const day = daysOf(m, shiftDate, shiftDate, today, nowMs); const rec = day.series[0] || { workedMin: 0, extraMin: 0 }; const d = day.days[0] || null;
            const lastP = punchRows(m.id, shiftDate, addDays(today, 1)).slice(-1)[0] || null;
            const plan = planOf(m, today, today); const offToday = plan.sched.defined && !((plan.on(today) || {}).min > 0); // festivo, descanso, vacaciones…: hoy no le toca
            const status = forgot ? 'forgot' : st.onBreak ? 'break' : st.open ? 'in' : (d && !d.extraOnly ? 'out' : offToday ? 'off' : 'none');
            // para el panel «Hoy» (2026-12-22, paso 3): «desde cuándo» con la hora de la propia persona (la zona de su celular al checar): el turno abierto (puede ser de ayer) y el descanso en curso. Son campos NUEVOS; los demás no cambian.
            const localAt = (r) => (r ? { date: r.local_date, time: hhmm(localOf(Date.parse(r.at_utc), r.tz_min).min) } : { date: '', time: '' });
            const openAt = localAt(lastInRow); const brkAt = st.onBreak && !forgot ? localAt(lastPunchRow(m.id, atIso)) : { date: '', time: '' };
            return { memberId: m.id, label: m.label, status, mark: status === 'off' ? plan.markAt(today) : '', meal: status === 'break' && !!(lastPunchRow(m.id, atIso) || {}).meal, since: st.since, workedMin: rec.workedMin, extraMin: rec.extraMin, lateMin: d ? d.lateMin : 0, inTime: d ? d.inTime : '', outTime: d ? d.outTime : '', inside: lastInRow ? (lastInRow.inside === null ? null : !!lastInRow.inside) : (lastP && lastP.inside !== null ? !!lastP.inside : null), noLoc: d ? d.noLoc : false, sinceDate: openAt.date, sinceTime: openAt.time, breakTime: brkAt.time, breakMin: d ? d.breakMin : 0 };
        });
        const sum = { off: rows.filter((r) => r.status === 'off').length, in: rows.filter((r) => r.status === 'in').length, break: rows.filter((r) => r.status === 'break').length, out: rows.filter((r) => r.status === 'out').length, none: rows.filter((r) => r.status === 'none').length, forgot: rows.filter((r) => r.status === 'forgot').length };
        return { today, group: groupView(g), members: rows, summary: sum, pending: openInvitesN(g.id), early: pendingEarly(g, nowMs), extras: pendingExtras(g, nowMs), ...(photos.available() ? { photo: { on: !!g.photo_on } } : {}) };
    }
    // Salidas antes de tiempo que siguen «Por autorizar» (de quienes siguen en el grupo); las que ya se cubrieron trabajando después no salen
    function pendingEarly(g, nowMs) {
        const since = isoOf(nowMs - EARLY_PENDING_DAYS * DAY_MS); const out = [];
        db.prepare("SELECT DISTINCT m.* FROM chkt_members m JOIN chkt_punches p ON p.member_id = m.id WHERE m.group_id = ? AND m.state = 'active' AND p.auth_state = 'pending' AND p.voided_at = '' AND p.at_utc >= ?").all(g.id, since).forEach((m) => {
            const rows = db.prepare("SELECT * FROM chkt_punches WHERE member_id = ? AND voided_at = '' AND at_utc >= ? ORDER BY at_utc, id").all(m.id, isoOf(nowMs - (EARLY_PENDING_DAYS + 2) * DAY_MS));
            earlyOf(rows, g.tol_min).forEach((e) => {
                if (e.covered || e.row.auth_state !== 'pending' || e.row.at_utc < since) return;
                const v = punchView(e.row); out.push({ punchId: v.id, memberId: m.id, label: m.label, date: e.date, time: v.time, min: e.min, note: v.note });
            });
        });
        return out.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.punchId - b.punchId);
    }
    // Quien administra autoriza (o no) una salida antes de tiempo. No cambia ninguna hora: solo queda escrito qué decidió. Puede cambiar de opinión.
    function decide(pid, gid, punchId, yes) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const r = db.prepare("SELECT id FROM chkt_punches WHERE id = ? AND group_id = ? AND kind = 'out' AND early_min > 0 AND voided_at = ''").get(id0(punchId), g.id);
        if (!r) return { error: 'CHKT_NOT_FOUND', status: 404 };
        db.prepare('UPDATE chkt_punches SET auth_state = ?, auth_at = ? WHERE id = ?').run(yes ? 'yes' : 'no', nowIso(), r.id);
        return { ok: true, punchId: r.id, auth: yes ? 'yes' : 'no' };
    }
    // ---- tiempo extra: pedirlo, cancelarlo y decidirlo ----
    const NF = () => ({ error: 'CHKT_NOT_FOUND', status: 404 });
    function addExtra(m, body, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const b = body && typeof body === 'object' ? body : {};
        const tz = clampInt(b.tz, -840, 840); if (tz === null) return { error: 'CHK_TZ', status: 400 };
        const actionId = b.actionId === undefined || b.actionId === null || b.actionId === '' ? '' : String(b.actionId);
        if (actionId && !/^[A-Za-z0-9_-]{8,64}$/.test(actionId)) return { error: 'CHK_ACTION_ID', status: 400 };
        const done = (row, replayed) => ({ ok: true, ...(replayed ? { replayed: true } : {}), extra: extraView(row), state: stateOf(m, { tz }, nowMs) });
        if (actionId) { const again = db.prepare('SELECT * FROM chkt_extra WHERE member_id = ? AND action_id = ?').get(m.id, actionId); if (again) return done(again, true); }
        if (!isDate(b.date)) return { error: 'CHK_X_DATE' };
        const fromMin = parseHm(b.from); const toMin = parseHm(b.to);
        if (fromMin === null || toMin === null || fromMin === toMin) return { error: 'CHK_X_TIME' };
        const today = localOf(nowMs, tz).date;
        if (b.date > today) return { error: 'CHK_X_FUTURE', status: 409 };
        if (b.date < addDays(today, -EXTRA.backDays)) return { error: 'CHK_X_DATE', status: 409 };
        let a = localToMs(b.date, fromMin, tz); let z = localToMs(toMin > fromMin ? b.date : addDays(b.date, 1), toMin, tz);
        if (z > nowMs) return { error: 'CHK_X_FUTURE', status: 409 };
        if (z - a < EXTRA.minMin * MIN_MS || z - a > EXTRA.maxMin * MIN_MS) return { error: 'CHK_X_TIME' };
        const note = oneLine(b.note, NOTE_MAX); if (!note) return { error: 'CHK_X_NOTE' };
        const sessions = sessionsOf(punchRows(m.id, addDays(b.date, -2), addDays(b.date, 2)));
        // «desde la hora en que salí»: la salida real trae segundos, así que el rato empieza justo después de ella
        const touch = sessions.find((s) => s.outRow && s.outMs >= a && s.outMs - a < MIN_MS);
        if (touch) { const shift = touch.outMs + 1000 - a; a += shift; z = Math.min(z + shift, nowMs); }
        if (z - a < MIN_MS) return { error: 'CHK_X_TIME' };
        const busy = sessions.some((s) => {
            const end = s.outRow ? s.outMs : (nowMs - s.inMs <= FORGOT_AFTER_H * HOUR_MS ? nowMs : s.inMs); // un turno abierto llega hasta ahora; uno olvidado es solo su entrada
            return (a < end && z > s.inMs) || (a <= s.inMs && z >= s.inMs);
        }) || !!db.prepare("SELECT 1 FROM chkt_extra WHERE member_id = ? AND status IN ('pending', 'approved') AND in_utc < ? AND out_utc > ?").get(m.id, isoOf(z), isoOf(a));
        if (busy) return { error: 'CHK_X_OVERLAP', status: 409 };
        if (countOf("SELECT COUNT(*) AS n FROM chkt_extra WHERE member_id = ? AND status = 'pending'", m.id) >= EXTRA.maxPending) return { error: 'CHK_X_TOO_MANY', status: 429 };
        let id = 0;
        db.transaction(() => {
            id = Number(db.prepare('INSERT INTO chkt_extra (group_id, member_id, date, in_utc, out_utc, tz_min, asked_at, action_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(m.group_id, m.id, b.date, isoOf(a), isoOf(z), tz, isoOf(nowMs), actionId).lastInsertRowid);
            db.prepare('UPDATE chkt_extra SET note = ? WHERE id = ?').run(fc.seal(note, AAD('chkt_extra', 'note', id)), id);
        })();
        return done(db.prepare('SELECT * FROM chkt_extra WHERE id = ?').get(id), false);
    }
    function cancelExtra(m, extraId, tzQ, nowMs = Date.now()) {
        const r = db.prepare('SELECT id, status FROM chkt_extra WHERE id = ? AND member_id = ?').get(id0(extraId), m.id);
        if (!r) return NF();
        if (r.status !== 'pending') return { error: 'CHK_X_DECIDED', status: 409 };
        db.prepare("UPDATE chkt_extra SET status = 'cancelled' WHERE id = ?").run(r.id);
        return { ok: true, id: r.id, state: stateOf(m, { tz: tzQ }, nowMs) };
    }
    // Quien administra autoriza (o no) un tiempo extra: solo el autorizado cuenta en las horas. Puede cambiar de opinión.
    function decideExtra(pid, gid, extraId, yes) {
        const g = ownedRow(pid, gid); if (!g) return NF();
        const r = db.prepare("SELECT id FROM chkt_extra WHERE id = ? AND group_id = ? AND status <> 'cancelled'").get(id0(extraId), g.id);
        if (!r) return NF();
        const status = yes ? 'approved' : 'rejected';
        db.prepare('UPDATE chkt_extra SET status = ?, decided_at = ? WHERE id = ?').run(status, nowIso(), r.id);
        return { ok: true, id: r.id, status };
    }
    function pendingExtras(g, nowMs) {
        const since = addDays(isoOf(nowMs).slice(0, 10), -EARLY_PENDING_DAYS);
        return db.prepare("SELECT x.*, m.label AS label FROM chkt_extra x JOIN chkt_members m ON m.id = x.member_id WHERE x.group_id = ? AND x.status = 'pending' AND m.state = 'active' AND x.date >= ? ORDER BY x.date, x.in_utc, x.id").all(g.id, since).map((r) => ({ ...extraView(r), memberId: r.member_id, label: r.label }));
    }
    // ---- «El año»: qué es cada día, para el grupo (quien = 0) o para una persona ----
    function calendarData(gid, who, year) {
        const from = `${year}-01-01`; const to = `${year}-12-31`; const sched = scheduleOf(gid);
        let days = ''; for (let d = from; d <= to; d = addDays(d, 1)) days += !sched.defined ? '-' : sched.minutes[dowOf(d)] > 0 ? 'w' : 'r';
        const own = Object.fromEntries(dayMarks(gid, who, from, to));
        const marks = who ? { ...Object.fromEntries(dayMarks(gid, 0, from, to)), ...own } : own;
        return { year, memberId: who, marks, own, official: PLAN.officialDays(year), days };
    }
    const calYear = (raw, today) => { const y = clampInt(raw, 2000, 2200); return y !== null && Math.abs(y - Number(today.slice(0, 4))) <= 1 ? y : 0; };
    function calendarOf(pid, gid, mid, yearQ, today) {
        const g = ownedRow(pid, gid); if (!g) return NF();
        const who = id0(mid); if (who && !memberRow(g.id, who)) return NF();
        const year = calYear(yearQ, today); if (!year) return { error: 'CHK_CAL_DATES' };
        return calendarData(g.id, who, year);
    }
    const myCalendar = (m, yearQ, today) => { const year = calYear(yearQ, today); return year ? calendarData(m.group_id, m.id, year) : { error: 'CHK_CAL_DATES' }; };
    // Marcar de `from` a `to` (incluidos). mark '' = quitar la marca. Vacaciones de varios días: los descansos de en medio no se gastan.
    function setCalendar(pid, gid, body, today) {
        const g = ownedRow(pid, gid); if (!g) return NF();
        const b = body && typeof body === 'object' ? body : {};
        const who = id0(b.memberId); if (who) { const m = memberRow(g.id, who); if (!m || m.state !== 'active') return NF(); }
        const from = b.from; const to = b.to || b.from; const mark = b.mark;
        if (!isDate(from) || !isDate(to) || to < from || addDays(from, PLAN.YEAR_SPAN - 1) < to || !calYear(from.slice(0, 4), today) || !calYear(to.slice(0, 4), today)) return { error: 'CHK_CAL_DATES' };
        if (typeof mark !== 'string' || (mark !== '' && !(who ? PLAN.MARKS : GROUP_MARKS).includes(mark))) return { error: 'CHK_CAL_MARK' };
        const sched = scheduleOf(g.id); const grp = who ? dayMarks(g.id, 0, from, to) : new Map();
        const skip = (d) => mark === 'vac' && to > from && ((grp.get(d) ? grp.get(d) !== 'work' : PLAN.officialDays(d.slice(0, 4)).includes(d)) || (sched.defined && !(sched.minutes[dowOf(d)] > 0)));
        const put = db.prepare('INSERT INTO chkt_days (group_id, member_id, date, mark, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(group_id, member_id, date) DO UPDATE SET mark = excluded.mark, updated_at = excluded.updated_at');
        const del = db.prepare('DELETE FROM chkt_days WHERE group_id = ? AND member_id = ? AND date = ?');
        const at = nowIso(); const dates = [];
        db.transaction(() => {
            for (let d = from; d <= to; d = addDays(d, 1)) {
                if (skip(d)) continue;
                if (mark) put.run(g.id, who, d, mark, at); else if (!del.run(g.id, who, d).changes) continue;
                dates.push(d);
            }
        })();
        return { ok: true, memberId: who, from, to, mark, dates, days: dates.length };
    }
    function report(pid, gid, from, to, tzQ, nowMs = Date.now()) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const tz = clampInt(tzQ, -840, 840); const tzv = tz === null ? -360 : tz; const today = localOf(nowMs, tzv).date;
        const members = db.prepare('SELECT * FROM chkt_members WHERE group_id = ? ORDER BY label COLLATE NOCASE, id').all(g.id);
        const list = []; const tot = { workedMin: 0, extraDayMin: 0, extraWeekMin: 0, lateCount: 0, absentCount: 0 };
        members.forEach((m) => {
            const d = daysOf(m, from, to, today, nowMs); const t = d.total;
            if (m.state !== 'active' && t.workedMin === 0 && !d.days.length) return; // quien ya no está y no tiene horas en ese periodo no estorba
            list.push({ memberId: m.id, label: m.anonymized ? '' : m.label, state: m.state, anonymized: !!m.anonymized, workedMin: t.workedMin, targetMin: t.targetMin, extraDayMin: t.extraDayMin, extraWeekMin: t.extraWeekMin, daysWorked: t.daysWorked, lateCount: t.lateCount, absentCount: t.absentCount, outsideCount: t.outsideCount, noOutCount: t.noOutCount });
            tot.workedMin += t.workedMin; tot.extraDayMin += t.extraDayMin; tot.extraWeekMin += t.extraWeekMin; tot.lateCount += t.lateCount; tot.absentCount += t.absentCount;
        });
        return { from, to, today, group: groupView(g), schedule: scheduleOf(g.id), members: list, total: tot };
    }
    // ---- RESÚMENES DEL EQUIPO (2026-12-22, paso 5): las horas de cada persona y su «cumplimiento del horario». Es un dato NEUTRO: lo trabajado contra lo que el horario del grupo pedía desde que se unió y hasta hoy
    //      (tope 100 %); sin horario, sin %. Va en ORDEN ALFABÉTICO (nunca ranking). Quien ya no está no lleva %. Si se pide, trae lo mismo del periodo anterior pero SOLO del tramo equivalente (los mismos días transcurridos), para no comparar
    //      una quincena a medias contra una completa. Nada de pagos: es un registro de horas, no una nómina.
    const compliancePct = (worked, scheduled) => (scheduled > 0 ? Math.min(100, Math.round((Math.min(worked, scheduled) / scheduled) * 100)) : null);
    const COLLATOR = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
    function figuresOf(m, from, to, today, nowMs, nowLocalMin) {
        const d = daysOf(m, from, to, today, nowMs); const t = d.total; const active = m.state === 'active';
        const joined = String(m.joined_at || '').slice(0, 10); let scheduled = 0;
        // los días que ya pasaron cuentan completos; HOY solo lo que ya corrió desde la hora de entrada (para que a media jornada no parezca que falta lo que todavía no toca)
        if (active) d.series.forEach((s) => { if (s.date < today && s.date >= joined) scheduled += s.targetMin; else if (s.date === today && s.date >= joined) scheduled += Math.min(s.targetMin, Math.max(0, nowLocalMin - (d.jornada.starts[dowOf(today)] || 0))); });
        return { d, t, scheduledMin: scheduled, pct: active ? compliancePct(t.workedMin, scheduled) : null };
    }
    function summary(pid, gid, from, to, tzQ, prevRange, nowMs = Date.now()) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const tz = clampInt(tzQ, -840, 840); const tzv = tz === null ? -360 : tz; const nowLoc = localOf(nowMs, tzv); const today = nowLoc.date;
        // el tramo equivalente del periodo anterior: tantos días como han corrido de este (hasta hoy)
        let prev = null;
        if (prevRange && prevRange.from && prevRange.to) {
            const lastDay = to < today ? to : today; const elapsed = Math.max(1, daysBetween(from, lastDay) + 1);
            const pTo = addDays(prevRange.from, elapsed - 1); prev = { from: prevRange.from, to: pTo < prevRange.to ? pTo : prevRange.to };
        }
        const members = db.prepare('SELECT * FROM chkt_members WHERE group_id = ?').all(g.id);
        const list = []; const tot = { workedMin: 0, scheduledMin: 0, keptMin: 0, extraDayMin: 0, extraWeekMin: 0, lateCount: 0, absentCount: 0 };
        const ptot = { workedMin: 0, scheduledMin: 0, keptMin: 0, extraDayMin: 0, lateCount: 0, absentCount: 0 };
        members.forEach((m) => {
            const f = figuresOf(m, from, to, today, nowMs, nowLoc.min);
            if (m.state !== 'active' && f.t.workedMin === 0 && !f.d.days.length) return; // quien ya no está y no tiene horas en ese periodo no estorba
            const row = { memberId: m.id, label: m.anonymized ? '' : m.label, state: m.state, anonymized: !!m.anonymized, workedMin: f.t.workedMin, targetMin: f.t.targetMin, scheduledMin: f.scheduledMin, compliancePct: f.pct, extraDayMin: f.t.extraDayMin, extraWeekMin: f.t.extraWeekMin, daysWorked: f.t.daysWorked, lateCount: f.t.lateCount, absentCount: f.t.absentCount, outsideCount: f.t.outsideCount, prev: null };
            if (prev) {
                const p = figuresOf(m, prev.from, prev.to, today, nowMs, nowLoc.min);
                row.prev = { workedMin: p.t.workedMin, scheduledMin: p.scheduledMin, compliancePct: p.pct, extraDayMin: p.t.extraDayMin, lateCount: p.t.lateCount, absentCount: p.t.absentCount };
                if (m.state === 'active') { ptot.workedMin += p.t.workedMin; ptot.scheduledMin += p.scheduledMin; ptot.keptMin += Math.min(p.t.workedMin, p.scheduledMin); ptot.extraDayMin += p.t.extraDayMin; ptot.lateCount += p.t.lateCount; ptot.absentCount += p.t.absentCount; }
            }
            list.push(row);
            tot.workedMin += f.t.workedMin; tot.extraDayMin += f.t.extraDayMin; tot.extraWeekMin += f.t.extraWeekMin; tot.lateCount += f.t.lateCount; tot.absentCount += f.t.absentCount;
            if (m.state === 'active') { tot.scheduledMin += f.scheduledMin; tot.keptMin += Math.min(f.t.workedMin, f.scheduledMin); }
        });
        list.sort((a, b) => (a.anonymized || !a.label ? 1 : 0) - (b.anonymized || !b.label ? 1 : 0) || COLLATOR.compare(a.label, b.label) || a.memberId - b.memberId); // alfabético; quien salió sin nombre, al final
        const total = { workedMin: tot.workedMin, scheduledMin: tot.scheduledMin, compliancePct: compliancePct(tot.keptMin, tot.scheduledMin), extraDayMin: tot.extraDayMin, extraWeekMin: tot.extraWeekMin, lateCount: tot.lateCount, absentCount: tot.absentCount,
            prev: prev ? { workedMin: ptot.workedMin, scheduledMin: ptot.scheduledMin, compliancePct: compliancePct(ptot.keptMin, ptot.scheduledMin), extraDayMin: ptot.extraDayMin, lateCount: ptot.lateCount, absentCount: ptot.absentCount } : null };
        return { from, to, today, prev, group: groupView(g), schedule: scheduleOf(g.id), members: list, total };
    }
    function memberDetail(pid, gid, mid, from, to, tzQ, nowMs = Date.now()) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const m = memberRow(g.id, mid); if (!m) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const tz = clampInt(tzQ, -840, 840); const tzv = tz === null ? -360 : tz;
        return visibleTo(m, from, to, localOf(nowMs, tzv).date, nowMs);
    }
    function memberWhere(pid, gid, mid, date) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        const m = memberRow(g.id, mid); if (!m) return { error: 'CHKT_NOT_FOUND', status: 404 };
        return whereFor(m, date);
    }
    function ownerConfig(pid, gid) {
        const g = ownedRow(pid, gid); if (!g) return { error: 'CHKT_NOT_FOUND', status: 404 };
        return { group: groupView(g), schedule: scheduleOf(g.id), places: placesOf(g.id), members: membersOf(g.id), invites: invitesOf(g.id), limits: { maxMembers: MAX_MEMBERS, maxPlaces: MAX_PLACES, inviteDays: 7 }, ...(photos.available() ? { photo: { on: !!g.photo_on } } : {}) };
    }
    // el integrante: las reglas de SU grupo (solo lectura) y lo que el dueño ve de él
    function rulesFor(m) {
        const g = groupRow(m.group_id);
        return { group: { id: g.id, name: g.name }, tolMin: g.tol_min, schedule: scheduleOf(g.id), places: placesOf(g.id).map((p) => ({ id: p.id, name: p.name, radiusM: p.radiusM })), label: m.anonymized ? '' : m.label, joinedAt: m.joined_at };
    }

    // ------------------------------------------------------------------ «Mis datos» (dueño e integrante) y al borrar la cuenta
    function dataCounts(pid) {
        const id = id0(pid);
        const groups = countOf('SELECT COUNT(*) AS n FROM chkt_groups WHERE owner_person_id = ?', id);
        const memberships = countOf('SELECT COUNT(*) AS n FROM chkt_members WHERE person_id = ?', id);
        const punches = countOf('SELECT COUNT(*) AS n FROM chkt_punches p JOIN chkt_members m ON m.id = p.member_id WHERE m.person_id = ?', id);
        const ownerPunches = countOf('SELECT COUNT(*) AS n FROM chkt_punches p JOIN chkt_groups g ON g.id = p.group_id WHERE g.owner_person_id = ?', id);
        return { groups, memberships, punches, ownerPunches, total: groups + memberships };
    }
    // Todo lo suyo, ya descifrado: sus grupos de dueño (reglas, personas y checadas de ellas = lo que ya ve) y sus grupos de integrante (SUS checadas)
    const extrasAll = (mid) => db.prepare('SELECT * FROM chkt_extra WHERE member_id = ? ORDER BY in_utc, id').all(mid).map(extraView);
    const daysAll = (gid, who) => db.prepare('SELECT date, mark FROM chkt_days WHERE group_id = ? AND member_id = ? ORDER BY date').all(gid, who);
    function exportAll(pid) {
        const id = id0(pid);
        const owned = db.prepare('SELECT * FROM chkt_groups WHERE owner_person_id = ? ORDER BY id').all(id).map((g) => {
            const members = db.prepare('SELECT * FROM chkt_members WHERE group_id = ? ORDER BY id').all(g.id).map((m) => ({
                member: memberView(m), extras: extrasAll(m.id), days: daysAll(g.id, m.id),
                punches: db.prepare("SELECT * FROM chkt_punches WHERE member_id = ? AND voided_at = '' ORDER BY at_utc, id LIMIT ?").all(m.id, MAX_EXPORT_PUNCHES).map((r) => punchView(r, { withGeo: true })),
            }));
            return { group: groupView(g), schedule: scheduleOf(g.id), places: placesOf(g.id), members, days: daysAll(g.id, 0) };
        });
        const mine = db.prepare('SELECT * FROM chkt_members WHERE person_id = ? ORDER BY id').all(id).map((m) => ({
            group: { id: m.group_id, name: (groupRow(m.group_id) || {}).name || '' }, member: memberView(m), consentAt: m.consent_at, photoConsent: photos.faceInfo(m.id), schedule: scheduleOf(m.group_id), extras: extrasAll(m.id), days: daysAll(m.group_id, m.id), groupDays: daysAll(m.group_id, 0),
            punches: db.prepare("SELECT * FROM chkt_punches WHERE member_id = ? AND voided_at = '' ORDER BY at_utc, id LIMIT ?").all(m.id, MAX_EXPORT_PUNCHES).map((r) => punchView(r, { withGeo: true })),
        }));
        return { owned, mine };
    }
    // Se va de la vida del servicio: borra los grupos que administraba y deja SUS checadas de integrante sin su nombre y sin ubicación («Persona que salió»)
    function forgetPerson(pid) {
        const id = id0(pid); const at = nowIso();
        db.transaction(() => {
            db.prepare('SELECT id FROM chkt_groups WHERE owner_person_id = ?').all(id).forEach((g) => photos.wipeGroup(g.id));
            db.prepare('DELETE FROM chkt_groups WHERE owner_person_id = ?').run(id);
            db.prepare("SELECT id FROM chkt_members WHERE person_id = ? AND state = 'active'").all(id).forEach((m) => closeOpenShift(m.id));
            db.prepare('SELECT id FROM chkt_members WHERE person_id = ?').all(id).forEach((m) => { wipeGeo(m.id); wipeExtras(m.id); photos.wipeMember(m.id); db.prepare('DELETE FROM chkt_days WHERE member_id = ?').run(m.id); });
            db.prepare("UPDATE chkt_members SET person_id = NULL, label = '', anonymized = 1, state = CASE WHEN state = 'active' THEN 'left' ELSE state END, left_at = CASE WHEN left_at = '' THEN ? ELSE left_at END WHERE person_id = ?").run(at, id);
        })();
    }
    function eraseAll(pid) { const n = dataCounts(pid); forgetPerson(pid); return n; }
    if (deps.endPersons && typeof deps.endPersons.onDeletePerson === 'function') deps.endPersons.onDeletePerson(forgetPerson);

    // ------------------------------------------------------------------ cifrado: al arrancar, vuelve a cerrar con la llave de ahora (rotación)
    let last = { at: '', sealed: 0, resealed: 0, errors: 0, skipped: '' };
    const SEALED = [{ table: 'chkt_punches', cols: ['geo', 'note'] }, { table: 'chkt_places', cols: ['geo'] }, { table: 'chkt_extra', cols: ['note'] }];
    function unknownKids() {
        const kids = new Set();
        SEALED.forEach((p) => p.cols.forEach((c) => db.prepare(`SELECT DISTINCT substr(${c}, 8, 8) AS k FROM ${p.table} WHERE ${c} LIKE 'enc:v1:%'`).all().forEach((r) => { if (/^[0-9a-f]{8}$/.test(r.k)) kids.add(r.k); })));
        photos.kids().forEach((k) => kids.add(k));
        return [...kids].filter((k) => !fc.knows(k));
    }
    function boot(say = (line) => console.log(line)) {
        const stats = { at: nowIso(), sealed: 0, resealed: 0, errors: 0, skipped: '' };
        if (!fc.ready()) { stats.skipped = fc.state(); say(`[checador-equipo] cifrado: ${fc.state() === 'bad' ? `la llave ${fc.name} no sirve` : `falta la llave ${fc.name}`}; el servicio no abrirá hasta ponerla.`); last = stats; return stats; }
        const unknown = unknownKids();
        if (unknown.length) { fc.markBad('unknown_kid'); stats.skipped = 'unknown_kid'; say(`[checador-equipo] cifrado: hay datos cerrados con ${unknown.length} llave(s) que NO están en ${fc.name} ni en ${fc.name}_OLD; no se toca nada y el servicio no abrirá.`); last = stats; return stats; }
        SEALED.forEach((p) => {
            const rows = db.prepare(`SELECT id, ${p.cols.join(', ')} FROM ${p.table}`).all();
            db.transaction(() => rows.forEach((r) => p.cols.forEach((c) => {
                const v = r[c]; if (!v) return;
                try {
                    const aad = AAD(p.table, c, r.id);
                    if (fc.isSealed(v)) { if (!fc.textIsCurrent(v)) { db.prepare(`UPDATE ${p.table} SET ${c} = ? WHERE id = ?`).run(fc.seal(fc.open(v, aad), aad), r.id); stats.resealed += 1; } } else { db.prepare(`UPDATE ${p.table} SET ${c} = ? WHERE id = ?`).run(fc.seal(v, aad), r.id); stats.sealed += 1; }
                } catch { stats.errors += 1; }
            })))();
        });
        photos.reseal(stats); photos.purge();
        last = stats; return stats;
    }
    const status = () => ({ state: fc.state(), ready: fc.ready(), last });
    // Solo CONTEOS para el equipo de SGN: jamás una persona, un grupo, una hora ni una ubicación
    const aggregate = () => ({
        groups: countOf('SELECT COUNT(*) AS n FROM chkt_groups'),
        owners: countOf('SELECT COUNT(DISTINCT owner_person_id) AS n FROM chkt_groups'),
        members: countOf("SELECT COUNT(*) AS n FROM chkt_members WHERE state = 'active'"),
        punches: countOf("SELECT COUNT(*) AS n FROM chkt_punches WHERE voided_at = ''"),
        punches30: countOf("SELECT COUNT(*) AS n FROM chkt_punches WHERE voided_at = '' AND at_utc >= ?", new Date(Date.now() - 30 * DAY_MS).toISOString()),
        places: countOf('SELECT COUNT(*) AS n FROM chkt_places'),
    });

    return {
        photos, SWITCH_KEY, SERVICE, LIMITS, UNDO_MS, MAX_RANGE_DAYS, MAX_GROUPS, MAX_MEMBERS, MAX_PLACES, MAX_MEMBERSHIPS, GPS_TOL_M, FORGOT_AFTER_H, INVITE_MS, crypto: fc, isEnabled, setEnabled, cryptoReady, cryptoState, boot, status, aggregate,
        readGroup, createGroup, updateGroup, deleteGroup, ownedOf, ownedRow, groupRow, scheduleOf, readSchedule, saveSchedule, placesOf, readPlace, createPlace, updatePlace, deletePlace,
        memberRow, membersOf, activeMemberOf, membershipsOf, createInvite, invitesOf, revokeInvite, peekInvite, previewJoin, join, leave, removeMember, relabel,
        punch, undo, decide, addExtra, cancelExtra, decideExtra, calendarOf, myCalendar, setCalendar, stateOf, daysOf, whereFor, visibleTo, todayBoard, report, summary, memberDetail, memberWhere, ownerConfig, rulesFor, dataCounts, exportAll, forgetPerson, eraseAll, punchRows, punchView,
    };
};
Object.assign(module.exports, { normalizeCode, showCode, hashOf, LIMITS, SWITCH_KEY, MAX_GROUPS, MAX_MEMBERS, MAX_RANGE_DAYS, isDate, daysBetween });
