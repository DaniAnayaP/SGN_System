'use strict';
// ---------------------------------------------------------------------------
// CHECADOR (Daniel, 2026-12-22): el servicio de checadas del NEGOCIO. El empleado checa Entrada / Salida / Descanso desde Umbral (App 2, ligado con «De mi negocio»), desde la App 1 o desde la Web;
// RH (Web › Recursos Humanos › Checador) ve las checadas, el análisis, el tiempo extra, el «tiempo por tiempo», los lugares, los turnos y las reglas. Este archivo guarda las TABLAS y las REGLAS; las rutas
// del negocio viven en endChecadorRoutes.js, las de la persona (Umbral) en endChecadorPersonRoutes.js y el interruptor global en endChecadorAdmin.js. NACE APAGADO (system_state.chk_enabled).
//
//   chk_places      el LUGAR de trabajo: un círculo (centro + radio). Quien checa dentro del círculo (más la tolerancia del GPS) sale «Dentro».
//   chk_shifts      el TURNO de cada persona (hora de entrada y de salida, días, lugar). Una fila por persona.
//   chk_rules       las reglas del negocio (tolerancia de entrada y del GPS, tiempo extra, «tiempo por tiempo»). Lo legal queda «Por definir» hasta que el negocio lo decida: [POR CONFIRMAR con el abogado].
//   chk_punches     cada checada (entrada, salida, descanso, «abrió la app»). La hora es la REAL del toque (UTC). La UBICACIÓN va CIFRADA (AES-256-GCM, llave CHECADOR_ENC_KEY, AAD tabla|columna|id).
//   chk_tt_requests las solicitudes de «tiempo por tiempo» (tiempo libre a cambio de tiempo extra).
//
// Reglas de privacidad (decisiones de Daniel, 2026-12-22): la ubicación SOLO se guarda en cada checada y cuando la persona abre la app DENTRO de su turno abierto (entre «Entrada» y «Salida»); nunca antes de la
// entrada ni después de la salida; NUNCA se sigue a la persona con el celular bloqueado. Sin huella ni selfie. «Fuera del lugar» se permite y queda marcado. Sin llave buena de cifrado el servicio no abre (falla cerrado).
// Nada de esto paga ni calcula nómina: es solo el registro. SGN no afirma nada legal: lo legal es [POR CONFIRMAR con el abogado].
// ---------------------------------------------------------------------------
const { fromEnv } = require('./fieldCrypto');
const PLAN = require('./endChecadorPlan'); // las marcas del año y los descansos obligatorios, las mismas que usa el checador personal de Umbral

const SWITCH_KEY = 'chk_enabled';
const MIN_MS = 60000;
const DAY_MS = 86400000;
const UNDO_MS = 30 * 1000; // «Deshacer» una checada: 30 segundos (sugerencia mía)
const MAX_AGE_MS = 7 * DAY_MS; // una checada sin señal puede llegar hasta 7 días después (sugerencia mía)
const MAX_FUTURE_MS = 5 * MIN_MS;
const SKEW_MS = 2 * MIN_MS; // con señal, si la hora del celular difiere más de esto de la del servidor, vale la del servidor
const LATE_SYNC_MS = 5 * MIN_MS;
const OPEN_EVERY_MS = 5 * MIN_MS; // «abrió la app» se guarda como máximo cada 5 minutos (sugerencia mía)
const MAX_PLACES = 50;
const MAX_RANGE_DAYS = 62;
const MAX_PENDING_REQUESTS = 20;
const KINDS = ['in', 'out', 'break_start', 'break_end', 'open'];
const GEO_REASONS = ['denied', 'unavailable', 'declined'];
const LIMITS = { name: 60, radiusMin: 20, radiusMax: 2000, noteMax: 200, requestMinMin: 15, requestMinMax: 960 };
const FULL_DAY_OFF_MIN = 480; // lo más que la pantalla deja pedir de una vez: con esto aprobado el día cuenta como libre aunque el turno sea de 9 horas (la comida)
const EARLY_TOL_MIN = 10; // salir hasta 10 minutos antes de la hora de salida no pide autorización (sugerencia mía, igual que en el checador personal)
const EXTRA = { backDays: 7, minMin: 15, maxMin: 720, maxPending: 20 }; // «Agregar tiempo extra» que no se checó: hasta 7 días atrás, de 15 min a 12 h (sugerencia mía)
const ENTRY_GRACE_MIN = 30; // «¿Ya checaste tu entrada?» sale 30 min después de la hora de entrada del turno (sugerencia mía)
const ENTRY_WINDOW_MIN = 180; // y deja de salir 3 horas después: ya no es un olvido del momento
// minutos que se SUMAN a UTC en esa zona en ese instante (null = zona desconocida)
function offsetOf(zone, ms) {
    try {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
        return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(ms / MIN_MS) * MIN_MS) / MIN_MS);
    } catch { return null; }
}

// Una checada dentro de la lista de «Mis checadas»: hora, sitio y ubicación (`nextDay` = ya era el día siguiente al del turno)
const dayPunch = (v, date, place) => ({ id: v.id, kind: v.kind, meal: !!v.meal, time: v.time, nextDay: v.localDate > date, inside: v.inside, geoState: v.geoState, place: v.inside === null ? '' : (place || ''), geo: v.geo ? { lat: v.geo.lat, lng: v.geo.lng, acc: v.geo.acc } : null, ...(v.flags && v.flags.includes('extra') ? { extra: true, note: v.note || '' } : {}), ...(v.flags && v.flags.includes('face') ? { face: true } : {}) });
const pad2 = (n) => String(n).padStart(2, '0');
const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
const oneLine = (raw, max) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const hhmm = (min) => `${pad2(Math.floor(min / 60) % 24)}:${pad2(min % 60)}`;
const parseHhmm = (s) => { const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(s || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
// La hora local de un instante: `tz` = minutos que se SUMAN a UTC (México: -360)
function localOf(ms, tz) {
    const d = new Date(ms + tz * MIN_MS);
    return { date: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes(), dow: (d.getUTCDay() + 6) % 7 };
}
const dowOf = (ymd) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
function haversine(lat1, lng1, lat2, lng2) {
    const R = 6371000; const rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(lat2 - lat1); const dLng = rad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))));
}
const num = (v) => (typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN));
const clampInt = (v, lo, hi) => { const n = num(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };

const RULE_DEFAULTS = { lateTolMin: 10, gpsTolM: 30, otOn: false, otGraceMin: 0, ttRatioX100: null, forgotAlert: true, forgotAfterH: 16, entryAlert: true }; // 10 min y 30 m = cifras de ejemplo (sugerencia mía)

module.exports = function createEndChecadorDb(db, deps = {}) {
    const fc = deps.crypto || fromEnv('CHECADOR_ENC_KEY');
    const AAD = (table, col, id) => `${table}|${col}|${id}`;
    db.exec(`
        CREATE TABLE IF NOT EXISTS chk_places (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            lane       INTEGER NOT NULL DEFAULT 0,
            name       TEXT NOT NULL,
            lat        REAL NOT NULL,
            lng        REAL NOT NULL,
            radius_m   INTEGER NOT NULL,
            active     INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            created_by TEXT NOT NULL DEFAULT ''
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chk_places_name ON chk_places(client_id, lane, name COLLATE NOCASE);
        CREATE TABLE IF NOT EXISTS chk_shifts (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            user_id     INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            start_min   INTEGER NOT NULL,
            end_min     INTEGER NOT NULL,
            days        INTEGER NOT NULL,
            place_id    INTEGER REFERENCES chk_places(id) ON DELETE SET NULL,
            valid_from  TEXT NOT NULL,
            created_at  TEXT NOT NULL,
            updated_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_chk_shifts_client ON chk_shifts(client_id);
        CREATE TABLE IF NOT EXISTS chk_rules (
            client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            lane           INTEGER NOT NULL DEFAULT 0,
            late_tol_min   INTEGER NOT NULL DEFAULT 10,
            gps_tol_m      INTEGER NOT NULL DEFAULT 30,
            ot_on          INTEGER NOT NULL DEFAULT 0,
            ot_grace_min   INTEGER NOT NULL DEFAULT 0,
            tt_ratio_x100  INTEGER,
            forgot_alert   INTEGER NOT NULL DEFAULT 1,
            forgot_after_h INTEGER NOT NULL DEFAULT 16,
            updated_at     TEXT NOT NULL,
            PRIMARY KEY (client_id, lane)
        );
        CREATE TABLE IF NOT EXISTS chk_punches (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            kind        TEXT NOT NULL CHECK (kind IN ('in', 'out', 'break_start', 'break_end', 'open')),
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
            fixed_by    TEXT NOT NULL DEFAULT '',
            note        TEXT NOT NULL DEFAULT '',
            voided_at   TEXT NOT NULL DEFAULT '',
            voided_by   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chk_punches_user ON chk_punches(user_id, at_utc);
        CREATE INDEX IF NOT EXISTS idx_chk_punches_client ON chk_punches(client_id, local_date);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chk_punches_action ON chk_punches(user_id, action_id) WHERE action_id <> '';
        CREATE TABLE IF NOT EXISTS chk_tt_requests (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id     INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            day           TEXT NOT NULL,
            minutes       INTEGER NOT NULL,
            status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
            asked_at      TEXT NOT NULL,
            decided_at    TEXT NOT NULL DEFAULT '',
            decided_by    TEXT NOT NULL DEFAULT '',
            decision_note TEXT NOT NULL DEFAULT '',
            before_min    INTEGER,
            after_min     INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_chk_tt_user ON chk_tt_requests(user_id, id);
        CREATE INDEX IF NOT EXISTS idx_chk_tt_client ON chk_tt_requests(client_id, status, id);
        CREATE TABLE IF NOT EXISTS chk_days (
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            lane       INTEGER NOT NULL DEFAULT 0,
            user_id    INTEGER NOT NULL DEFAULT 0,
            date       TEXT NOT NULL,
            mark       TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            updated_by TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (client_id, lane, user_id, date)
        );
        CREATE TABLE IF NOT EXISTS chk_consents (
            user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            at_utc     TEXT NOT NULL,
            version    INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS chk_extra (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id     INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            date          TEXT NOT NULL,
            from_min      INTEGER NOT NULL,
            to_min        INTEGER NOT NULL,
            minutes       INTEGER NOT NULL,
            tz_min        INTEGER NOT NULL,
            note          TEXT NOT NULL DEFAULT '',
            status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
            asked_at      TEXT NOT NULL,
            decided_at    TEXT NOT NULL DEFAULT '',
            decided_by    TEXT NOT NULL DEFAULT '',
            decision_note TEXT NOT NULL DEFAULT '',
            action_id     TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chk_extra_user ON chk_extra(user_id, date);
        CREATE INDEX IF NOT EXISTS idx_chk_extra_client ON chk_extra(client_id, status, date);
    `);
    // columnas que se agregaron después (comida, salida antes de tiempo y su autorización, aviso de entrada)
    const addColumn = (table, name, def) => { if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`); };
    addColumn('chk_punches', 'meal', 'INTEGER NOT NULL DEFAULT 0');
    addColumn('chk_punches', 'early_min', 'INTEGER NOT NULL DEFAULT 0');
    ['early_note', 'auth_state', 'auth_at', 'auth_by', 'auth_note'].forEach((c) => addColumn('chk_punches', c, "TEXT NOT NULL DEFAULT ''"));
    addColumn('chk_rules', 'entry_alert', 'INTEGER NOT NULL DEFAULT 1');

    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
    const cryptoReady = () => fc.ready();
    const cryptoState = () => fc.state();
    const lane = (isTest) => (isTest ? 1 : 0);
    const workersOf = (clientId, isTest) => (deps.workers ? deps.workers(clientId, !!isTest) : []);

    // ------------------------------------------------------------------ reglas del negocio
    function rulesOf(clientId, isTest) {
        const r = db.prepare('SELECT * FROM chk_rules WHERE client_id = ? AND lane = ?').get(clientId, lane(isTest));
        if (!r) return { ...RULE_DEFAULTS, defined: false, updatedAt: '' };
        return { lateTolMin: r.late_tol_min, gpsTolM: r.gps_tol_m, otOn: !!r.ot_on, otGraceMin: r.ot_grace_min, ttRatioX100: r.tt_ratio_x100 == null ? null : r.tt_ratio_x100, forgotAlert: !!r.forgot_alert, forgotAfterH: r.forgot_after_h, entryAlert: !!r.entry_alert, defined: true, updatedAt: r.updated_at };
    }
    // Lee el cuerpo de «Reglas»: solo los campos que vienen. { fields } o { error }
    function readRules(body) {
        const b = body && typeof body === 'object' ? body : {}; const f = {};
        if ('lateTolMin' in b) { const n = clampInt(b.lateTolMin, 0, 120); if (n === null) return { error: 'CHK_RULE_LATE' }; f.lateTolMin = n; }
        if ('gpsTolM' in b) { const n = clampInt(b.gpsTolM, 0, 500); if (n === null) return { error: 'CHK_RULE_GPS' }; f.gpsTolM = n; }
        if ('otOn' in b) { if (typeof b.otOn !== 'boolean') return { error: 'CHK_RULE_OT' }; f.otOn = b.otOn; }
        if ('otGraceMin' in b) { const n = clampInt(b.otGraceMin, 0, 240); if (n === null) return { error: 'CHK_RULE_OT_GRACE' }; f.otGraceMin = n; }
        if ('ttRatio' in b) {
            if (b.ttRatio === null || b.ttRatio === '') f.ttRatioX100 = null;
            else { const x = num(b.ttRatio); if (!Number.isFinite(x) || x < 0.25 || x > 10) return { error: 'CHK_RULE_TT' }; f.ttRatioX100 = Math.round(x * 100); }
        }
        if ('forgotAlert' in b) { if (typeof b.forgotAlert !== 'boolean') return { error: 'CHK_RULE_FORGOT' }; f.forgotAlert = b.forgotAlert; }
        if ('forgotAfterH' in b) { const n = clampInt(b.forgotAfterH, 4, 48); if (n === null) return { error: 'CHK_RULE_FORGOT_H' }; f.forgotAfterH = n; }
        if ('entryAlert' in b) { if (typeof b.entryAlert !== 'boolean') return { error: 'CHK_RULE_FORGOT' }; f.entryAlert = b.entryAlert; }
        if (!Object.keys(f).length) return { error: 'CHK_NOTHING' };
        return { fields: f };
    }
    function saveRules(clientId, isTest, f) {
        const before = rulesOf(clientId, isTest); const next = { ...before, ...f };
        db.prepare(`INSERT INTO chk_rules (client_id, lane, late_tol_min, gps_tol_m, ot_on, ot_grace_min, tt_ratio_x100, forgot_alert, forgot_after_h, entry_alert, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(client_id, lane) DO UPDATE SET late_tol_min = excluded.late_tol_min, gps_tol_m = excluded.gps_tol_m, ot_on = excluded.ot_on, ot_grace_min = excluded.ot_grace_min, tt_ratio_x100 = excluded.tt_ratio_x100,
            forgot_alert = excluded.forgot_alert, forgot_after_h = excluded.forgot_after_h, entry_alert = excluded.entry_alert, updated_at = excluded.updated_at`)
            .run(clientId, lane(isTest), next.lateTolMin, next.gpsTolM, next.otOn ? 1 : 0, next.otGraceMin, next.ttRatioX100, next.forgotAlert ? 1 : 0, next.forgotAfterH, next.entryAlert ? 1 : 0, nowIso());
        return { before, after: rulesOf(clientId, isTest) };
    }

    // ------------------------------------------------------------------ lugares
    const placeView = (r) => (r ? { id: r.id, name: r.name, lat: r.lat, lng: r.lng, radiusM: r.radius_m, active: !!r.active, createdAt: r.created_at, updatedAt: r.updated_at, createdBy: r.created_by } : null);
    const placesOf = (clientId, isTest, { includeInactive = true } = {}) => db.prepare(`SELECT * FROM chk_places WHERE client_id = ? AND lane = ?${includeInactive ? '' : ' AND active = 1'} ORDER BY name COLLATE NOCASE, id`).all(clientId, lane(isTest)).map(placeView);
    const placeById = (clientId, isTest, id) => placeView(db.prepare('SELECT * FROM chk_places WHERE id = ? AND client_id = ? AND lane = ?').get(Number(id) || 0, clientId, lane(isTest)));
    function readPlace(body, { partial = false } = {}) {
        const b = body && typeof body === 'object' ? body : {}; const f = {};
        if (!partial || 'name' in b) { const name = oneLine(b.name, LIMITS.name); if (!name) return { error: 'CHK_PLACE_NAME' }; f.name = name; }
        if (!partial || 'lat' in b) { const n = num(b.lat); if (!Number.isFinite(n) || n < -90 || n > 90) return { error: 'CHK_PLACE_GEO' }; f.lat = Math.round(n * 1e6) / 1e6; }
        if (!partial || 'lng' in b) { const n = num(b.lng); if (!Number.isFinite(n) || n < -180 || n > 180) return { error: 'CHK_PLACE_GEO' }; f.lng = Math.round(n * 1e6) / 1e6; }
        if (!partial || 'radiusM' in b) { const n = clampInt(b.radiusM, LIMITS.radiusMin, LIMITS.radiusMax); if (n === null) return { error: 'CHK_PLACE_RADIUS' }; f.radiusM = n; }
        if ('active' in b) { if (typeof b.active !== 'boolean') return { error: 'CHK_PLACE_ACTIVE' }; f.active = b.active; }
        if (partial && !Object.keys(f).length) return { error: 'CHK_NOTHING' };
        return { fields: f };
    }
    function createPlace(clientId, isTest, f, by) {
        if (db.prepare('SELECT COUNT(*) AS n FROM chk_places WHERE client_id = ? AND lane = ?').get(clientId, lane(isTest)).n >= MAX_PLACES) return { error: 'CHK_TOO_MANY_PLACES', status: 409 };
        if (db.prepare('SELECT 1 FROM chk_places WHERE client_id = ? AND lane = ? AND lower(name) = lower(?)').get(clientId, lane(isTest), f.name)) return { error: 'CHK_PLACE_TAKEN', status: 409 };
        const at = nowIso();
        const id = db.prepare('INSERT INTO chk_places (client_id, lane, name, lat, lng, radius_m, active, created_at, updated_at, created_by) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)').run(clientId, lane(isTest), f.name, f.lat, f.lng, f.radiusM, at, at, oneLine(by, 80)).lastInsertRowid;
        return { ok: true, place: placeById(clientId, isTest, id) };
    }
    function updatePlace(clientId, isTest, id, f) {
        const cur = placeById(clientId, isTest, id); if (!cur) return { error: 'CHK_NOT_FOUND', status: 404 };
        if (f.name && f.name.toLowerCase() !== cur.name.toLowerCase() && db.prepare('SELECT 1 FROM chk_places WHERE client_id = ? AND lane = ? AND lower(name) = lower(?) AND id <> ?').get(clientId, lane(isTest), f.name, cur.id)) return { error: 'CHK_PLACE_TAKEN', status: 409 };
        const next = { ...cur, ...f };
        db.prepare('UPDATE chk_places SET name = ?, lat = ?, lng = ?, radius_m = ?, active = ?, updated_at = ? WHERE id = ?').run(next.name, next.lat, next.lng, next.radiusM, next.active ? 1 : 0, nowIso(), cur.id);
        return { ok: true, before: cur, place: placeById(clientId, isTest, cur.id) };
    }
    const peopleAtPlace = (clientId, placeId) => db.prepare('SELECT COUNT(*) AS n FROM chk_shifts WHERE client_id = ? AND place_id = ?').get(clientId, placeId).n;

    // ------------------------------------------------------------------ turnos
    const DAYS_ALL = 127;
    const shiftView = (r) => (r ? { id: r.id, userId: r.user_id, startMin: r.start_min, endMin: r.end_min, start: hhmm(r.start_min), end: hhmm(r.end_min), days: r.days, dayList: [0, 1, 2, 3, 4, 5, 6].filter((i) => r.days & (1 << i)), placeId: r.place_id || null, validFrom: r.valid_from, updatedAt: r.updated_at } : null);
    const shiftOf = (userId) => shiftView(db.prepare('SELECT * FROM chk_shifts WHERE user_id = ?').get(Number(userId) || 0));
    const shiftsOf = (clientId) => db.prepare('SELECT * FROM chk_shifts WHERE client_id = ?').all(clientId).map(shiftView);
    const scheduledMin = (s) => { const d = (s.endMin - s.startMin + 1440) % 1440; return d === 0 ? 1440 : d; };
    function readShift(body) {
        const b = body && typeof body === 'object' ? body : {};
        const uid = clampInt(b.userId, 1, 9007199254740991); if (uid === null) return { error: 'CHK_SHIFT_USER' };
        const start = parseHhmm(b.start); const end = parseHhmm(b.end);
        if (start === null || end === null) return { error: 'CHK_SHIFT_TIME' };
        if (start === end) return { error: 'CHK_SHIFT_TIME' };
        if (!Array.isArray(b.days) || !b.days.length || b.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) return { error: 'CHK_SHIFT_DAYS' };
        let mask = 0; b.days.forEach((d) => { mask |= (1 << d); });
        let placeId = null;
        if (b.placeId !== undefined && b.placeId !== null && b.placeId !== '') { placeId = clampInt(b.placeId, 1, 9007199254740991); if (placeId === null) return { error: 'CHK_SHIFT_PLACE' }; }
        return { fields: { userId: uid, startMin: start, endMin: end, days: mask, placeId } };
    }
    function saveShift(clientId, isTest, f, today) {
        const ws = workersOf(clientId, isTest);
        if (!ws.some((w) => w.userId === f.userId)) return { error: 'CHK_PERSON_UNKNOWN', status: 404 };
        if (f.placeId && !placeById(clientId, isTest, f.placeId)) return { error: 'CHK_PLACE_UNKNOWN', status: 404 };
        const before = shiftOf(f.userId); const at = nowIso();
        const validFrom = before && before.validFrom ? before.validFrom : today;
        db.prepare(`INSERT INTO chk_shifts (client_id, user_id, start_min, end_min, days, place_id, valid_from, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET start_min = excluded.start_min, end_min = excluded.end_min, days = excluded.days, place_id = excluded.place_id, updated_at = excluded.updated_at`)
            .run(clientId, f.userId, f.startMin, f.endMin, f.days, f.placeId, validFrom, at, at);
        return { ok: true, before, shift: shiftOf(f.userId) };
    }
    function removeShift(clientId, isTest, userId) {
        if (!workersOf(clientId, isTest).some((w) => w.userId === Number(userId))) return { error: 'CHK_PERSON_UNKNOWN', status: 404 };
        const before = shiftOf(userId); if (!before) return { error: 'CHK_NOT_FOUND', status: 404 };
        db.prepare('DELETE FROM chk_shifts WHERE user_id = ? AND client_id = ?').run(Number(userId), clientId);
        return { ok: true, before };
    }

    // ------------------------------------------------------------------ checadas
    const sealGeo = (id, obj) => fc.seal(JSON.stringify(obj), AAD('chk_punches', 'geo', id));
    const openGeo = (id, text) => { if (!text) return null; try { return JSON.parse(fc.open(text, AAD('chk_punches', 'geo', id))); } catch { return null; } };
    const punchView = (r, { withGeo = false } = {}) => {
        const at = Date.parse(r.at_utc); const l = localOf(at, r.tz_min);
        const out = { id: r.id, userId: r.user_id, kind: r.kind, at: r.at_utc, tz: r.tz_min, localDate: r.local_date, localMin: l.min, time: hhmm(l.min), placeId: r.place_id || null, inside: r.inside === null || r.inside === undefined ? null : !!r.inside, geoState: r.geo_state, flags: r.flags ? r.flags.split(',') : [], fixedBy: r.fixed_by, receivedAt: r.received_at, meal: !!r.meal, earlyMin: r.early_min || 0, auth: r.auth_state || '' };
        if (withGeo) out.geo = r.geo ? openGeo(r.id, r.geo) : null;
        return out;
    };
    const punchRows = (userId, fromDate, toDate) => db.prepare("SELECT * FROM chk_punches WHERE user_id = ? AND voided_at = '' AND local_date >= ? AND local_date <= ? ORDER BY at_utc, id").all(Number(userId) || 0, fromDate, toDate);
    // El estado del turno JUSTO ANTES de `atIso`: ¿hay entrada abierta? ¿está en descanso?
    function stateBefore(userId, atIso) {
        const r = db.prepare("SELECT kind, at_utc FROM chk_punches WHERE user_id = ? AND voided_at = '' AND kind <> 'open' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(Number(userId) || 0, atIso);
        if (!r) return { open: false, onBreak: false, since: '' };
        return { open: r.kind === 'in' || r.kind === 'break_start' || r.kind === 'break_end', onBreak: r.kind === 'break_start', since: r.kind === 'out' ? '' : r.at_utc };
    }
    const lastIn = (userId) => db.prepare("SELECT * FROM chk_punches WHERE user_id = ? AND voided_at = '' AND kind = 'in' ORDER BY at_utc DESC, id DESC LIMIT 1").get(Number(userId) || 0);
    function placeFor(clientId, isTest, userId) {
        const s = shiftOf(userId);
        const p = s && s.placeId ? placeById(clientId, isTest, s.placeId) : null;
        return p && p.active ? p : null;
    }

    // ------------------------------------------------------------------ salida antes de tiempo
    // La hora en que termina el turno de ese día (null = ese día no le toca trabajar)
    function shiftEndMs(ctx, shift, date, tz) {
        if (!shift || !isWorkDay(shift, markAt(marksFor(ctx.clientId, ctx.isTest, ctx.userId, date, date), officialIn(date, date), date), date)) return null;
        return Date.parse(`${date}T00:00:00Z`) + (shift.endMin + (shift.endMin <= shift.startMin ? 1440 : 0) - tz) * MIN_MS;
    }
    const approvedOff = (userId, date) => db.prepare("SELECT COALESCE(SUM(minutes), 0) AS m FROM chk_tt_requests WHERE user_id = ? AND day = ? AND status = 'approved'").get(userId, date).m;
    // ¿Sale antes? { min, state } o null. 'covered' = su tiempo libre ya autorizado de ese día lo cubre
    function earlyAt(ctx, atMs, atIso) {
        const li = db.prepare("SELECT local_date, tz_min FROM chk_punches WHERE user_id = ? AND voided_at = '' AND kind = 'in' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(ctx.userId, atIso);
        if (!li) return null;
        const end = shiftEndMs(ctx, shiftOf(ctx.userId), li.local_date, li.tz_min); if (end === null) return null;
        const left = Math.floor((end - atMs) / MIN_MS); if (left <= EARLY_TOL_MIN) return null;
        return { min: left, state: approvedOff(ctx.userId, li.local_date) >= left - EARLY_TOL_MIN ? 'covered' : 'pending' };
    }
    const openText = (table, col, id, sealed) => { if (!sealed) return ''; try { return fc.open(sealed, AAD(table, col, id)); } catch { return ''; } };
    const earlyView = (o) => ({ id: o.id, date: o.local_date, min: o.early_min, time: hhmm(localOf(Date.parse(o.at_utc), o.tz_min).min), note: openText('chk_punches', 'early_note', o.id, o.early_note), auth: o.auth_state, by: o.auth_by, authNote: openText('chk_punches', 'auth_note', o.id, o.auth_note), covered: o.auth_state === 'covered' });

    // Una checada. ctx = { clientId, isTest, userId }; body = { kind, at, tz, geo, geoReason, actionId, offline }. { ok, punch, state, ignored?, replayed? } o { error, status }
    function punch(ctx, body, nowMs = Date.now()) {
        if (!fc.ready()) return { error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 };
        const b = body && typeof body === 'object' ? body : {};
        if (!KINDS.includes(b.kind)) return { error: 'CHK_KIND', status: 400 };
        const tz = clampInt(b.tz, -840, 840); if (tz === null) return { error: 'CHK_TZ', status: 400 };
        const actionId = b.actionId === undefined || b.actionId === null || b.actionId === '' ? '' : String(b.actionId);
        if (actionId && !/^[A-Za-z0-9_-]{8,64}$/.test(actionId)) return { error: 'CHK_ACTION_ID', status: 400 };
        if (actionId) {
            const again = db.prepare('SELECT * FROM chk_punches WHERE user_id = ? AND action_id = ?').get(ctx.userId, actionId);
            if (again) return { ok: true, replayed: true, punch: punchView(again), state: stateOf(ctx, { tz }, nowMs) };
        }
        let geo = null; let geoState = 'none';
        if (b.geo !== undefined && b.geo !== null) {
            const g = b.geo && typeof b.geo === 'object' ? b.geo : {};
            const lat = num(g.lat); const lng = num(g.lng); const acc = g.acc === undefined || g.acc === null ? 0 : num(g.acc);
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || !Number.isFinite(acc) || acc < 0 || acc > 100000) return { error: 'CHK_GEO', status: 400 };
            geo = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, acc: Math.round(acc) }; geoState = 'ok';
        } else if (GEO_REASONS.includes(b.geoReason)) geoState = b.geoReason;
        // la hora REAL del toque: la del celular solo vale si llegó sin señal (cola) o si es casi la del servidor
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
        const atIso = new Date(atMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const loc = localOf(atMs, tz);
        const st = stateBefore(ctx.userId, atIso);
        if (b.kind === 'in' && st.open) return { error: 'CHK_ALREADY_IN', status: 409 };
        if (b.kind === 'out' && !st.open) return { error: 'CHK_NOT_IN', status: 409 };
        if (b.kind === 'break_start' && (!st.open || st.onBreak)) return { error: st.open ? 'CHK_ALREADY_BREAK' : 'CHK_NOT_IN', status: 409 };
        if (b.kind === 'break_end' && !st.onBreak) return { error: 'CHK_NOT_BREAK', status: 409 };
        if (b.kind === 'open') {
            // «Abrió la app»: solo cuenta DENTRO del turno abierto, con ubicación, y no más seguido que cada 5 minutos. Fuera del turno, nunca se guarda nada.
            if (!st.open) return { ok: true, ignored: 'NOT_IN_SHIFT', state: stateOf(ctx, { tz }, nowMs) };
            if (!geo) return { ok: true, ignored: 'NO_GEO', state: stateOf(ctx, { tz }, nowMs) };
            const last = db.prepare("SELECT at_utc FROM chk_punches WHERE user_id = ? AND voided_at = '' AND kind = 'open' ORDER BY at_utc DESC LIMIT 1").get(ctx.userId);
            if (last && atMs - Date.parse(last.at_utc) < OPEN_EVERY_MS) return { ok: true, ignored: 'RECENT', state: stateOf(ctx, { tz }, nowMs) };
        }
        const rules = rulesOf(ctx.clientId, ctx.isTest);
        const place = placeFor(ctx.clientId, ctx.isTest, ctx.userId);
        let inside = null; let dist = null;
        if (geo && place) { dist = haversine(geo.lat, geo.lng, place.lat, place.lng); inside = dist <= place.radiusM + rules.gpsTolM ? 1 : 0; }
        const received = nowIso();
        let id = 0;
        // «Comida» = un descanso marcado; el regreso hereda la marca. La salida antes de tiempo se guarda con lo que faltaba: JAMÁS se rechaza la checada por eso
        const openBreak = st.onBreak ? db.prepare("SELECT meal FROM chk_punches WHERE user_id = ? AND voided_at = '' AND kind = 'break_start' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(ctx.userId, atIso) : null;
        const meal = b.kind === 'break_start' ? (b.meal === true ? 1 : 0) : b.kind === 'break_end' && openBreak ? openBreak.meal : 0;
        const early = b.kind === 'out' ? earlyAt(ctx, atMs, atIso) : null;
        db.transaction(() => {
            if (b.kind === 'out' && st.onBreak) { // salir en pleno descanso: el descanso termina al salir
                db.prepare("INSERT INTO chk_punches (client_id, user_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, meal) VALUES (?, ?, 'break_end', ?, ?, ?, ?, ?, NULL, 'none', 'auto', ?)").run(ctx.clientId, ctx.userId, atIso, tz, loc.date, received, place ? place.id : null, openBreak ? openBreak.meal : 0);
            }
            id = db.prepare('INSERT INTO chk_punches (client_id, user_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, action_id, meal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(ctx.clientId, ctx.userId, b.kind, atIso, tz, loc.date, received, place ? place.id : null, inside, geoState, flags.join(','), actionId, meal).lastInsertRowid;
            if (geo) db.prepare('UPDATE chk_punches SET geo = ? WHERE id = ?').run(sealGeo(id, { ...geo, d: dist }), id);
            if (early) {
                const why = oneLine(b.note, LIMITS.noteMax);
                db.prepare('UPDATE chk_punches SET early_min = ?, auth_state = ?, early_note = ? WHERE id = ?').run(early.min, early.state, why ? fc.seal(why, AAD('chk_punches', 'early_note', id)) : '', id);
            }
        })();
        const row = db.prepare('SELECT * FROM chk_punches WHERE id = ?').get(id);
        return { ok: true, punch: punchView(row), state: stateOf(ctx, { tz }, nowMs) };
    }

    // «Deshacer»: la persona anula SU última checada si pasaron menos de 30 segundos (queda anulada, no se borra)
    function undo(ctx, punchId, nowMs = Date.now()) {
        const r = db.prepare("SELECT * FROM chk_punches WHERE id = ? AND user_id = ? AND client_id = ? AND voided_at = ''").get(Number(punchId) || 0, ctx.userId, ctx.clientId);
        if (!r) return { error: 'CHK_NOT_FOUND', status: 404 };
        const newer = db.prepare("SELECT 1 FROM chk_punches WHERE user_id = ? AND voided_at = '' AND (at_utc > ? OR (at_utc = ? AND id > ?))").get(ctx.userId, r.at_utc, r.at_utc, r.id);
        if (newer || r.fixed_by || nowMs - Date.parse(r.received_at) > UNDO_MS) return { error: 'CHK_UNDO_LATE', status: 409 };
        db.transaction(() => {
            db.prepare('UPDATE chk_punches SET voided_at = ?, voided_by = ? WHERE id = ?').run(nowIso(), 'self', r.id);
            if (r.kind === 'out') db.prepare("UPDATE chk_punches SET voided_at = ?, voided_by = 'self' WHERE user_id = ? AND kind = 'break_end' AND flags = 'auto' AND at_utc = ? AND voided_at = ''").run(nowIso(), ctx.userId, r.at_utc);
        })();
        return { ok: true, punchId: r.id, state: stateOf(ctx, { tz: r.tz_min }, nowMs) };
    }

    // ------------------------------------------------------------------ análisis (las checadas → días)
    // Agrupa las checadas de una persona en TURNOS ABIERTOS: cada «Entrada» con su «Salida» y sus descansos. { sessions }
    const faced = (r) => !r || String(r.flags || '').split(',').includes('face'); // sin fila de salida no resta: el turno sigue abierto
    function sessionsOf(rows) {
        const sessions = []; let cur = null; let brk = 0; let brkStart = null; let brkMeal = false;
        rows.forEach((r) => {
            const ms = Date.parse(r.at_utc);
            if (r.kind === 'in') { if (cur) sessions.push(cur); cur = { date: r.local_date, tz: r.tz_min, inRow: r, inMs: ms, outRow: null, outMs: 0, breakMin: 0, mealMin: 0, points: [r], outside: r.inside === 0, noLoc: r.geo_state !== 'ok' }; brk = 0; brkStart = null; return; }
            if (!cur) return;
            cur.points.push(r);
            if (r.kind === 'break_start') { brkStart = ms; brkMeal = !!r.meal; }
            else if (r.kind === 'break_end') { if (brkStart !== null) { const n = Math.max(0, Math.round((ms - brkStart) / MIN_MS)); brk += n; if (brkMeal) cur.mealMin += n; brkStart = null; cur.breakMin = brk; } }
            else if (r.kind === 'out') { cur.outRow = r; cur.outMs = ms; cur.breakMin = brk; if (r.inside === 0) cur.outside = true; if (r.geo_state !== 'ok') cur.noLoc = true; sessions.push(cur); cur = null; brk = 0; brkStart = null; }
            else if (r.kind === 'open' && r.inside === 0) cur.outside = true;
        });
        if (cur) sessions.push(cur);
        sessions.forEach((s, i) => { const o = s.outRow; s.early = o && o.early_min > 0 && !(sessions[i + 1] && sessions[i + 1].inMs < s.outMs + o.early_min * MIN_MS) ? o : null; });
        return sessions;
    }
    // Las checadas de cada día de TURNO (el día en que empezó: la salida de la madrugada va con la noche anterior)
    const rowsByShiftDay = (rows) => { const m = new Map(); sessionsOf(rows).forEach((s) => { if (!m.has(s.date)) m.set(s.date, []); m.get(s.date).push(...s.points); }); return m; };
    function rowsOfDay(rows, date) { // para el mapa de UN día: las de sus turnos y, si las hubiera, las sueltas de ese día (sin su «Entrada»)
        const all = sessionsOf(rows); const used = new Set(all.flatMap((s) => s.points.map((r) => r.id)));
        return all.filter((s) => s.date === date).flatMap((s) => s.points).concat(rows.filter((r) => r.local_date === date && !used.has(r.id))).sort((a, b) => a.at_utc.localeCompare(b.at_utc) || a.id - b.id);
    }
    // ------------------------------------------------------------------ el año de la empresa: qué es cada día (user_id 0 = toda la empresa; si no, esa persona)
    const COMPANY_MARKS = ['work', 'rest', 'obl', 'fes', 'asu', 'vac']; // incapacidad y permiso son siempre de UNA persona
    const ownMarks = (clientId, isTest, userId, from, to) => new Map(db.prepare('SELECT date, mark FROM chk_days WHERE client_id = ? AND lane = ? AND user_id = ? AND date >= ? AND date <= ?').all(clientId, lane(isTest), Number(userId) || 0, from, to).map((r) => [r.date, r.mark]));
    // lo que vale para UNA persona: lo suyo manda sobre lo de toda la empresa
    function marksFor(clientId, isTest, userId, from, to) {
        const out = ownMarks(clientId, isTest, 0, from, to);
        if (Number(userId)) ownMarks(clientId, isTest, userId, from, to).forEach((v, k) => out.set(k, v));
        return out;
    }
    function officialIn(from, to) {
        const out = new Set();
        for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y += 1) PLAN.officialDays(y).forEach((d) => out.add(d));
        return out;
    }
    const markAt = (marks, official, date) => marks.get(date) || (official.has(date) ? 'obl' : ''); // '' = sin marca: manda el turno
    const isWorkDay = (shift, mark, date) => !!shift && date >= shift.validFrom && (mark === 'work' ? true : mark ? false : !!(shift.days & (1 << dowOf(date))));
    // Lo que pinta el calendario de RH (userId 0 = toda la empresa) y, con una persona, lo que ella ve en Umbral
    function calendarOf(clientId, isTest, userId, year) {
        const uid = Number(userId) || 0; const from = `${year}-01-01`; const to = `${year}-12-31`;
        const shift = uid ? shiftOf(uid) : null;
        let days = ''; for (let d = from; d <= to; d = addDays(d, 1)) days += !shift ? '-' : (shift.days & (1 << dowOf(d))) ? 'w' : 'r';
        return { year: Number(year), userId: uid, marks: Object.fromEntries(ownMarks(clientId, isTest, uid, from, to)), company: uid ? Object.fromEntries(ownMarks(clientId, isTest, 0, from, to)) : {}, official: PLAN.officialDays(year), days };
    }
    // Marcar de `from` a `to` (incluidos). mark '' = quitar la marca (la persona vuelve a lo de la empresa). Vacaciones de varios días: los descansos de en medio no se gastan.
    function setCalendar(clientId, isTest, userId, from, to, mark, today, by) {
        if (!PLAN.isDate(from) || !PLAN.isDate(to) || to < from || addDays(from, PLAN.YEAR_SPAN - 1) < to) return { error: 'CHK_CAL_DATES' };
        const year = Number(today.slice(0, 4));
        if (Math.abs(Number(from.slice(0, 4)) - year) > 1 || Math.abs(Number(to.slice(0, 4)) - year) > 1) return { error: 'CHK_CAL_DATES' };
        const uid = Number(userId) || 0;
        if (typeof mark !== 'string' || (mark !== '' && !(uid ? PLAN.MARKS : COMPANY_MARKS).includes(mark))) return { error: 'CHK_CAL_MARK' };
        const shift = uid ? shiftOf(uid) : null; const official = officialIn(from, to);
        const skip = (d) => mark === 'vac' && to > from && (official.has(d) || !!(shift && !(shift.days & (1 << dowOf(d)))));
        const put = db.prepare(`INSERT INTO chk_days (client_id, lane, user_id, date, mark, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(client_id, lane, user_id, date) DO UPDATE SET mark = excluded.mark, updated_at = excluded.updated_at, updated_by = excluded.updated_by`);
        const del = db.prepare('DELETE FROM chk_days WHERE client_id = ? AND lane = ? AND user_id = ? AND date = ?');
        const before = ownMarks(clientId, isTest, uid, from, to); const at = nowIso(); const dates = [];
        db.transaction(() => {
            for (let d = from; d <= to; d = addDays(d, 1)) {
                if (skip(d)) continue;
                if (mark) put.run(clientId, lane(isTest), uid, d, mark, at, String(by || '').slice(0, 80)); else if (!del.run(clientId, lane(isTest), uid, d).changes) continue;
                dates.push(d);
            }
        })();
        return { ok: true, userId: uid, from, to, mark, days: dates.length, dates, before: [...new Set(before.values())] };
    }

    // El resumen de UNA persona entre dos fechas locales (incluidas). today = hoy local de quien mira (para saber qué es «en curso» y qué es «falta»).
    function summarize(userId, clientId, isTest, from, to, today, nowMs = Date.now()) {
        const rules = rulesOf(clientId, isTest); const shift = shiftOf(userId);
        const rows = punchRows(userId, from, addDays(to, 1));
        const all = sessionsOf(rows); const sessions = all.filter((s) => s.date >= from && s.date <= to);
        let lastOpen = null; all.forEach((s) => { if (!s.outRow) lastOpen = s; });
        const forgotMs = (rules.forgotAfterH || 16) * 3600000;
        const byDate = new Map();
        sessions.forEach((s) => { if (!byDate.has(s.date)) byDate.set(s.date, []); byDate.get(s.date).push(s); });
        const days = []; const total = { workedMin: 0, extraMin: 0, lateCount: 0, lateMin: 0, absentCount: 0, daysWorked: 0, outsideCount: 0, noLocCount: 0, noOutCount: 0 };
        const sched = shift ? scheduledMin(shift) : 0;
        const marks = marksFor(clientId, isTest, userId, from, to); const official = officialIn(from, to);
        // Días libres APROBADOS («tiempo por tiempo») que cubren la jornada: no son falta ni retardo. Si solo pidió unas horas y no fue, sigue siendo falta.
        const offDays = new Set(shift ? db.prepare("SELECT day FROM chk_tt_requests WHERE user_id = ? AND client_id = ? AND status = 'approved' AND day >= ? AND day <= ? AND minutes >= ?").all(userId, clientId, from, to, Math.min(sched, FULL_DAY_OFF_MIN)).map((r) => r.day) : []);
        const added = new Map(!rules.otOn ? [] : db.prepare("SELECT date, SUM(minutes) AS m FROM chk_extra WHERE user_id = ? AND client_id = ? AND status = 'approved' AND date >= ? AND date <= ? GROUP BY date").all(userId, clientId, from, to).map((r) => [r.date, r.m]));
        for (let d = from; d <= to; d = addDays(d, 1)) {
            const list = byDate.get(d) || [];
            const isShiftDay = isWorkDay(shift, markAt(marks, official, d), d); // un día marcado como descanso, festivo, vacaciones… no es falta ni retardo
            const plus = added.get(d) || 0;
            if (!list.length) {
                let row = null;
                if (isShiftDay && offDays.has(d) && d <= today) row = { date: d, absent: false, timeOff: true, workedMin: 0, extraMin: 0, lateMin: 0, sessions: 0 };
                else if (isShiftDay && d < today) { total.absentCount += 1; row = { date: d, absent: true, workedMin: 0, extraMin: 0, lateMin: 0, sessions: 0 }; }
                else if (plus) row = { date: d, absent: false, extraOnly: true, workedMin: 0, extraMin: 0, lateMin: 0, sessions: 0 };
                if (!row) continue;
                if (plus) { row.workedMin += plus; row.extraMin += plus; row.addedMin = plus; total.workedMin += plus; total.extraMin += plus; if (row.extraOnly) total.daysWorked += 1; }
                days.push(row);
                continue;
            }
            let worked = 0; let ongoing = false; let noOut = false; let outside = false; let noLoc = false;
            list.forEach((s) => {
                if (s.outRow) worked += Math.max(0, Math.round((s.outMs - s.inMs) / MIN_MS) - s.breakMin);
                else if (s.date >= today || (s === lastOpen && nowMs - s.inMs <= forgotMs)) { ongoing = true; worked += Math.max(0, Math.round((nowMs - s.inMs) / MIN_MS) - s.breakMin); }
                else noOut = true;
                if (s.outside) outside = true; if (s.noLoc) noLoc = true;
            });
            const first = list[0]; const last = list[list.length - 1];
            let lateMin = 0;
            if (isShiftDay && !offDays.has(d)) { const inMin = localOf(first.inMs, first.tz).min; if (inMin > shift.startMin + rules.lateTolMin) lateMin = inMin - shift.startMin; }
            let extra = 0;
            if (rules.otOn && shift && !ongoing && !noOut && worked >= sched + rules.otGraceMin && worked > sched) extra = worked - sched;
            worked += plus; extra += plus; // lo que agregó y RH autorizó
            total.workedMin += worked; total.extraMin += extra; total.daysWorked += 1;
            if (lateMin) { total.lateCount += 1; total.lateMin += lateMin; }
            if (outside) total.outsideCount += 1; if (noLoc) total.noLocCount += 1; if (noOut) total.noOutCount += 1;
            days.push({
                date: d, absent: false, in: first.inRow.at_utc, inTz: first.tz, inTime: hhmm(localOf(first.inMs, first.tz).min), out: last.outRow ? last.outRow.at_utc : '', outTime: last.outRow ? hhmm(localOf(last.outMs, last.tz).min) : '', ongoing, noOut,
                workedMin: worked, extraMin: extra, lateMin, outside, noLoc, sessions: list.length, breakMin: list.reduce((a, s) => a + s.breakMin, 0), mealMin: list.reduce((a, s) => a + s.mealMin, 0), addedMin: plus, face: list.every((s) => faced(s.inRow) && faced(s.outRow)), early: list.filter((s) => s.early).map((s) => ({ ...earlyView(s.early), date: d })), inRowId: first.inRow.id, outRowId: last.outRow ? last.outRow.id : 0, shiftDay: isShiftDay, outNext: !!(last.outRow && last.outRow.local_date > d),
            });
        }
        return { from, to, shift, rules, days, total };
    }
    // Todo el tiempo extra de una persona (último año) → su saldo de tiempo libre
    function balanceOf(userId, clientId, isTest, today, nowMs = Date.now()) {
        const rules = rulesOf(clientId, isTest);
        const earned = rules.otOn ? summarize(userId, clientId, isTest, addDays(today, -365), today, today, nowMs).total.extraMin : 0;
        const ratio = rules.ttRatioX100;
        const credit = ratio == null ? null : Math.floor((earned * ratio) / 100);
        const sum = (status) => db.prepare('SELECT COALESCE(SUM(minutes), 0) AS m FROM chk_tt_requests WHERE user_id = ? AND status = ?').get(userId, status).m;
        const used = sum('approved'); const pending = sum('pending');
        return { earnedExtraMin: earned, ratioX100: ratio, creditMin: credit, usedMin: used, pendingMin: pending, availableMin: credit == null ? null : credit - used - pending, definedOt: rules.otOn, definedTt: ratio != null };
    }

    // «Hoy»: lo que necesita la pantalla de checar
    function stateOf(ctx, q = {}, nowMs = Date.now()) {
        const tz = clampInt(q.tz, -840, 840); const tzv = tz === null ? -360 : tz;
        const today = localOf(nowMs, tzv).date;
        const shift = shiftOf(ctx.userId); const rules = rulesOf(ctx.clientId, ctx.isTest);
        const place = placeFor(ctx.clientId, ctx.isTest, ctx.userId);
        const st = stateBefore(ctx.userId, new Date(nowMs + 1000).toISOString().replace(/\.\d{3}Z$/, 'Z'));
        const li = st.open ? lastIn(ctx.userId) : null;
        // la jornada que se ve: la abierta (mientras no sea un olvido) o la que se cerró hoy, aunque haya empezado ayer
        let shiftDate = today;
        if (li) { if (nowMs - Date.parse(li.at_utc) <= (rules.forgotAfterH || 16) * 3600000) shiftDate = li.local_date; }
        else {
            const lastRow = db.prepare("SELECT kind, local_date FROM chk_punches WHERE user_id = ? AND voided_at = '' AND kind <> 'open' ORDER BY at_utc DESC, id DESC LIMIT 1").get(Number(ctx.userId) || 0);
            const inRow = lastRow && lastRow.kind === 'out' && lastRow.local_date === today ? lastIn(ctx.userId) : null;
            if (inRow) shiftDate = inRow.local_date;
        }
        const fromDate = li ? li.local_date : shiftDate;
        const near = punchRows(ctx.userId, addDays(fromDate, -1), addDays(today, 1));
        const list = sessionsOf(near).filter((s) => s.date >= fromDate).flatMap((s) => s.points).map((r) => punchView(r));
        const todayList = list.filter((p) => p.kind !== 'open').slice(-12);
        const dayMark = markAt(marksFor(ctx.clientId, ctx.isTest, ctx.userId, today, today), officialIn(today, today), today);
        const isShiftDay = isWorkDay(shift, dayMark, today);
        const last = todayList.length ? todayList[todayList.length - 1] : null;
        const sum = summarize(ctx.userId, ctx.clientId, ctx.isTest, shiftDate, shiftDate, today, nowMs);
        const day = sum.days[0] || null;
        const lastBrk = [...list].reverse().find((p) => p.kind === 'break_start');
        const endMs = st.open && li ? shiftEndMs(ctx, shift, li.local_date, li.tz_min) : shiftEndMs(ctx, shift, today, tzv);
        return {
            onMeal: !!(st.onBreak && lastBrk && lastBrk.meal), mealMarked: list.some((p) => p.kind === 'break_start' && p.meal), shiftEndAt: endMs === null ? '' : new Date(endMs).toISOString(), earlyTolMin: EARLY_TOL_MIN,
            today, shiftDate, tz: tzv, open: st.open, onBreak: st.onBreak, since: st.since, shift, isShiftDay, dayMark, place: place ? { id: place.id, name: place.name, lat: place.lat, lng: place.lng, radiusM: place.radiusM } : null, gpsTolM: rules.gpsTolM,
            placeMissing: !!(shift && shift.placeId && !place), last, punches: todayList, workedMin: day ? day.workedMin : 0, lateMin: day ? day.lateMin : 0, canUndoId: last && !last.fixedBy && nowMs - Date.parse(last.receivedAt) <= UNDO_MS ? last.id : 0,
        };
    }

    // ------------------------------------------------------------------ dónde estuve (con la ubicación abierta)
    // Los puntos de UN día de UNA persona (ya validado quién pide). Devuelve los puntos con su ubicación descifrada.
    // «Mis checadas»: cada registro de cada jornada, con su sitio (la salida de la madrugada va con la noche anterior)
    function punchesByDay(userId, clientId, isTest, days, from, to) {
        const names = new Map(placesOf(clientId, isTest).map((p) => [p.id, p.name])); const byDay = rowsByShiftDay(punchRows(userId, addDays(from, -1), addDays(to, 1)));
        return days.map((d) => (d.absent || d.timeOff ? d : { ...d, punches: (byDay.get(d.date) || []).filter((r) => r.kind !== 'open').map((r) => dayPunch(punchView(r, { withGeo: true }), d.date, names.get(r.place_id))) }));
    }
    function whereFor(userId, clientId, isTest, date) {
        const rows = rowsOfDay(punchRows(userId, addDays(date, -1), addDays(date, 1)), date);
        const p = rows.length ? (rows.find((r) => r.place_id) || {}).place_id : null;
        const place = p ? placeById(clientId, isTest, p) : null;
        const rules = rulesOf(clientId, isTest);
        return {
            date, place: place ? { id: place.id, name: place.name, lat: place.lat, lng: place.lng, radiusM: place.radiusM } : null, gpsTolM: rules.gpsTolM,
            points: rows.map((r) => { const v = punchView(r, { withGeo: true }); return { id: v.id, kind: v.kind, meal: v.meal, at: v.at, tz: v.tz, time: v.time, inside: v.inside, geoState: v.geoState, geo: v.geo ? { lat: v.geo.lat, lng: v.geo.lng, acc: v.geo.acc, d: v.geo.d == null ? null : v.geo.d } : null }; }),
        };
    }

    // ------------------------------------------------------------------ «tiempo por tiempo»
    const requestView = (r) => (r ? { id: r.id, userId: r.user_id, day: r.day, minutes: r.minutes, status: r.status, askedAt: r.asked_at, decidedAt: r.decided_at, decidedBy: r.decided_by, note: r.decision_note ? (() => { try { return fc.open(r.decision_note, AAD('chk_tt_requests', 'decision_note', r.id)); } catch { return ''; } })() : '', beforeMin: r.before_min, afterMin: r.after_min } : null);
    const listRequestsOf = (userId) => db.prepare('SELECT * FROM chk_tt_requests WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(Number(userId) || 0).map(requestView);
    function createRequest(ctx, body, today, nowMs = Date.now()) {
        if (!fc.ready()) return { error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 };
        const b = body && typeof body === 'object' ? body : {};
        if (!isDate(b.day) || b.day < addDays(today, -1) || b.day > addDays(today, 366)) return { error: 'CHK_TT_DAY', status: 400 };
        const minutes = clampInt(b.minutes, LIMITS.requestMinMin, LIMITS.requestMinMax); if (minutes === null) return { error: 'CHK_TT_MINUTES', status: 400 };
        const rules = rulesOf(ctx.clientId, ctx.isTest);
        if (rules.ttRatioX100 == null) return { error: 'CHK_TT_UNDEFINED', status: 409 };
        if (db.prepare("SELECT COUNT(*) AS n FROM chk_tt_requests WHERE user_id = ? AND status = 'pending'").get(ctx.userId).n >= MAX_PENDING_REQUESTS) return { error: 'CHK_TT_TOO_MANY', status: 409 };
        if (db.prepare("SELECT 1 FROM chk_tt_requests WHERE user_id = ? AND day = ? AND status IN ('pending','approved')").get(ctx.userId, b.day)) return { error: 'CHK_TT_DUP', status: 409 };
        const bal = balanceOf(ctx.userId, ctx.clientId, ctx.isTest, today, nowMs);
        if (minutes > (bal.availableMin || 0)) return { error: 'CHK_TT_BALANCE', status: 409 };
        const id = db.prepare('INSERT INTO chk_tt_requests (client_id, user_id, day, minutes, asked_at) VALUES (?, ?, ?, ?, ?)').run(ctx.clientId, ctx.userId, b.day, minutes, nowIso()).lastInsertRowid;
        return { ok: true, request: requestView(db.prepare('SELECT * FROM chk_tt_requests WHERE id = ?').get(id)) };
    }
    function cancelRequest(ctx, id) {
        const r = db.prepare('SELECT * FROM chk_tt_requests WHERE id = ? AND user_id = ? AND client_id = ?').get(Number(id) || 0, ctx.userId, ctx.clientId);
        if (!r) return { error: 'CHK_NOT_FOUND', status: 404 };
        if (r.status !== 'pending') return { error: 'CHK_TT_DECIDED', status: 409 };
        db.prepare("UPDATE chk_tt_requests SET status = 'cancelled', decided_at = ? WHERE id = ?").run(nowIso(), r.id);
        return { ok: true };
    }
    // RH autoriza o rechaza. `viewer` = { name }. Al autorizar queda el saldo de antes y de después.
    function decideRequest(clientId, isTest, id, approve, note, viewer, today, nowMs = Date.now()) {
        if (!fc.ready()) return { error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 };
        const r = db.prepare('SELECT * FROM chk_tt_requests WHERE id = ? AND client_id = ?').get(Number(id) || 0, clientId);
        if (!r || !workersOf(clientId, isTest).some((w) => w.userId === r.user_id)) return { error: 'CHK_NOT_FOUND', status: 404 };
        if (r.status !== 'pending') return { error: 'CHK_TT_DECIDED', status: 409 };
        const text = oneLine(note, LIMITS.noteMax);
        const bal = balanceOf(r.user_id, clientId, isTest, today, nowMs);
        const beforeMin = bal.creditMin == null ? null : bal.creditMin - bal.usedMin;
        if (approve && (bal.creditMin == null || beforeMin < r.minutes)) return { error: 'CHK_TT_BALANCE', status: 409 };
        db.prepare('UPDATE chk_tt_requests SET status = ?, decided_at = ?, decided_by = ?, decision_note = ?, before_min = ?, after_min = ? WHERE id = ?')
            .run(approve ? 'approved' : 'rejected', nowIso(), oneLine(viewer && viewer.name, 80), text ? fc.seal(text, AAD('chk_tt_requests', 'decision_note', r.id)) : '', beforeMin, approve && beforeMin != null ? beforeMin - r.minutes : beforeMin, r.id);
        return { ok: true, request: requestView(db.prepare('SELECT * FROM chk_tt_requests WHERE id = ?').get(r.id)) };
    }
    const listRequestsRh = (clientId, isTest, userIds, status) => {
        const ids = new Set(userIds);
        return db.prepare(`SELECT * FROM chk_tt_requests WHERE client_id = ?${status ? ' AND status = ?' : ''} ORDER BY id DESC LIMIT 500`).all(...(status ? [clientId, status] : [clientId])).filter((r) => ids.has(r.user_id)).map(requestView);
    };

    // ------------------------------------------------------------------ «Agregar tiempo extra»: un rato que trabajó y no checó. Queda PENDIENTE; solo cuenta cuando RH lo autoriza
    const extraView = (r) => (r ? { id: r.id, userId: r.user_id, date: r.date, from: hhmm(r.from_min), to: hhmm(r.to_min), minutes: r.minutes, note: openText('chk_extra', 'note', r.id, r.note), status: r.status, askedAt: r.asked_at, decidedBy: r.decided_by, decisionNote: openText('chk_extra', 'decision_note', r.id, r.decision_note) } : null);
    const extraById = (id) => extraView(db.prepare('SELECT * FROM chk_extra WHERE id = ?').get(id));
    const listExtraOf = (userId, from, to) => db.prepare('SELECT * FROM chk_extra WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date DESC, id DESC LIMIT 200').all(Number(userId) || 0, from, to).map(extraView);
    const listExtraRh = (clientId, userIds, from, to) => { const ids = new Set(userIds); return db.prepare("SELECT * FROM chk_extra WHERE client_id = ? AND date >= ? AND date <= ? AND status <> 'cancelled' ORDER BY date DESC, id DESC LIMIT 2000").all(clientId, from, to).filter((r) => ids.has(r.user_id)).map(extraView); };
    function createExtra(ctx, body, nowMs = Date.now()) {
        if (!fc.ready()) return { error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 };
        const b = body && typeof body === 'object' ? body : {};
        const tz = clampInt(b.tz, -840, 840); if (tz === null) return { error: 'CHK_TZ', status: 400 };
        const actionId = b.actionId === undefined || b.actionId === null || b.actionId === '' ? '' : String(b.actionId);
        if (actionId && !/^[A-Za-z0-9_-]{8,64}$/.test(actionId)) return { error: 'CHK_ACTION_ID', status: 400 };
        if (actionId) { const again = db.prepare('SELECT * FROM chk_extra WHERE user_id = ? AND action_id = ?').get(ctx.userId, actionId); if (again) return { ok: true, replayed: true, extra: extraView(again) }; }
        const rules = rulesOf(ctx.clientId, ctx.isTest);
        if (!rules.otOn) return { error: 'CHK_X_OFF', status: 409 };
        const today = localOf(nowMs, tz).date;
        if (!isDate(b.date) || b.date > today || b.date < addDays(today, -EXTRA.backDays)) return { error: 'CHK_X_DATE', status: 400 };
        const from = parseHhmm(b.from); const to = parseHhmm(b.to);
        const minutes = from === null || to === null ? 0 : (to - from + 1440) % 1440;
        if (minutes < EXTRA.minMin || minutes > EXTRA.maxMin) return { error: 'CHK_X_TIME', status: 400 };
        const startMs = Date.parse(`${b.date}T00:00:00Z`) + (from - tz) * MIN_MS; const endMs = startMs + minutes * MIN_MS;
        if (endMs > nowMs + MAX_FUTURE_MS) return { error: 'CHK_X_FUTURE', status: 409 };
        const note = oneLine(b.note, LIMITS.noteMax); if (!note) return { error: 'CHK_X_NOTE', status: 400 };
        // no puede encimarse con lo que ya checó (se contaría dos veces) ni con otra que ya pidió
        const forgotMs = (rules.forgotAfterH || 16) * 3600000;
        const worked = sessionsOf(punchRows(ctx.userId, addDays(b.date, -1), addDays(b.date, 1))).some((s) => s.inMs < endMs && (s.outRow ? s.outMs : Math.min(nowMs, s.inMs + forgotMs)) > startMs);
        const asked = db.prepare("SELECT date, from_min, minutes, tz_min FROM chk_extra WHERE user_id = ? AND status IN ('pending','approved') AND date >= ? AND date <= ?").all(ctx.userId, addDays(b.date, -1), addDays(b.date, 1))
            .some((o) => { const a = Date.parse(`${o.date}T00:00:00Z`) + (o.from_min - o.tz_min) * MIN_MS; return a < endMs && a + o.minutes * MIN_MS > startMs; });
        if (worked || asked) return { error: 'CHK_X_OVERLAP', status: 409 };
        if (db.prepare("SELECT COUNT(*) AS n FROM chk_extra WHERE user_id = ? AND status = 'pending'").get(ctx.userId).n >= EXTRA.maxPending) return { error: 'CHK_X_TOO_MANY', status: 409 };
        const id = db.prepare('INSERT INTO chk_extra (client_id, user_id, date, from_min, to_min, minutes, tz_min, asked_at, action_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(ctx.clientId, ctx.userId, b.date, from, to, minutes, tz, nowIso(), actionId).lastInsertRowid;
        db.prepare('UPDATE chk_extra SET note = ? WHERE id = ?').run(fc.seal(note, AAD('chk_extra', 'note', id)), id);
        return { ok: true, extra: extraById(id) };
    }
    function cancelExtra(ctx, id) {
        const r = db.prepare('SELECT * FROM chk_extra WHERE id = ? AND user_id = ? AND client_id = ?').get(Number(id) || 0, ctx.userId, ctx.clientId);
        if (!r) return { error: 'CHK_NOT_FOUND', status: 404 };
        if (r.status !== 'pending') return { error: 'CHK_X_DECIDED', status: 409 };
        db.prepare("UPDATE chk_extra SET status = 'cancelled', decided_at = ? WHERE id = ?").run(nowIso(), r.id);
        return { ok: true, extra: extraById(r.id) };
    }
    function decideExtra(clientId, isTest, id, approve, note, viewer) {
        if (!fc.ready()) return { error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 };
        const r = db.prepare('SELECT * FROM chk_extra WHERE id = ? AND client_id = ?').get(Number(id) || 0, clientId);
        if (!r || !workersOf(clientId, isTest).some((w) => w.userId === r.user_id)) return { error: 'CHK_NOT_FOUND', status: 404 };
        if (r.status !== 'pending') return { error: 'CHK_X_DECIDED', status: 409 };
        const text = oneLine(note, LIMITS.noteMax);
        db.prepare('UPDATE chk_extra SET status = ?, decided_at = ?, decided_by = ?, decision_note = ? WHERE id = ?').run(approve ? 'approved' : 'rejected', nowIso(), oneLine(viewer && viewer.name, 80), text ? fc.seal(text, AAD('chk_extra', 'decision_note', r.id)) : '', r.id);
        return { ok: true, extra: extraById(r.id) };
    }
    // RH autoriza (o no) una salida antes de tiempo. No cambia las horas: solo deja dicho si estaba autorizada
    function decideEarly(clientId, isTest, punchId, approve, note, viewer) {
        if (!fc.ready()) return { error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 };
        const r = db.prepare("SELECT * FROM chk_punches WHERE id = ? AND client_id = ? AND kind = 'out' AND voided_at = '' AND early_min > 0").get(Number(punchId) || 0, clientId);
        if (!r || !workersOf(clientId, isTest).some((w) => w.userId === r.user_id)) return { error: 'CHK_NOT_FOUND', status: 404 };
        const s = sessionsOf(punchRows(r.user_id, addDays(r.local_date, -2), addDays(r.local_date, 2))).find((x) => x.outRow && x.outRow.id === r.id);
        if (!s || !s.early) return { error: 'CHK_NOT_FOUND', status: 404 };
        if (r.auth_state !== 'pending') return { error: 'CHK_AUTH_DECIDED', status: 409 };
        const text = oneLine(note, LIMITS.noteMax);
        db.prepare('UPDATE chk_punches SET auth_state = ?, auth_at = ?, auth_by = ?, auth_note = ? WHERE id = ?').run(approve ? 'yes' : 'no', nowIso(), oneLine(viewer && viewer.name, 80), text ? fc.seal(text, AAD('chk_punches', 'auth_note', r.id)) : '', r.id);
        return { ok: true, userId: r.user_id, early: { ...earlyView(db.prepare('SELECT * FROM chk_punches WHERE id = ?').get(r.id)), date: s.date } };
    }
    // «¿Ya checaste?»: QUÉ toca avisarle ahora a esa persona (solo LEE; no guarda nada). zone = zona del teléfono; sin ella se usa la de su última checada
    function remindersDue(clientId, isTest, userId, zone, nowMs = Date.now()) {
        const rules = rulesOf(clientId, isTest); const shift = shiftOf(userId); const out = [];
        const li = lastIn(userId);
        let tz = zone ? offsetOf(zone, nowMs) : null;
        if (tz === null) tz = li ? li.tz_min : null;
        if (tz === null) return out;
        const st = stateBefore(userId, new Date(nowMs + 1000).toISOString().replace(/\.\d{3}Z$/, 'Z'));
        if (rules.forgotAlert && st.open && li) {
            const due = Date.parse(li.at_utc) + (rules.forgotAfterH || 16) * 3600000;
            if (nowMs >= due && nowMs - Date.parse(li.at_utc) <= 3 * DAY_MS) out.push({ kind: 'out', day: li.local_date, at: new Date(due).toISOString().replace(/\.\d{3}Z$/, 'Z') });
        }
        if (rules.entryAlert && shift && !st.open) {
            const today = localOf(nowMs, tz).date;
            [today, addDays(today, -1)].forEach((d) => { // un turno de noche empieza «ayer»
                const startMs = Date.parse(`${d}T00:00:00Z`) + (shift.startMin - tz) * MIN_MS;
                const from = startMs + ENTRY_GRACE_MIN * MIN_MS;
                if (nowMs < from || nowMs >= from + ENTRY_WINDOW_MIN * MIN_MS) return;
                if (!isWorkDay(shift, markAt(marksFor(clientId, isTest, userId, d, d), officialIn(d, d), d), d)) return;
                if (approvedOff(userId, d) >= Math.min(scheduledMin(shift), FULL_DAY_OFF_MIN)) return;
                if (db.prepare("SELECT 1 FROM chk_punches WHERE user_id = ? AND voided_at = '' AND kind = 'in' AND at_utc >= ?").get(userId, new Date(startMs - 4 * 3600000).toISOString())) return;
                out.push({ kind: 'in', day: d, at: new Date(from).toISOString().replace(/\.\d{3}Z$/, 'Z') });
            });
        }
        return out;
    }

    // ------------------------------------------------------------------ lo de RH
    // Corregir (sugerencia mía): agrega una checada que faltó (p. ej. una salida olvidada) con la hora local pedida; queda marcada «Corregida» y con quién la puso
    function fixPunch(clientId, isTest, body, viewer, nowMs = Date.now()) {
        if (!fc.ready()) return { error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 };
        const b = body && typeof body === 'object' ? body : {};
        const uid = clampInt(b.userId, 1, 9007199254740991);
        if (uid === null || !workersOf(clientId, isTest).some((w) => w.userId === uid)) return { error: 'CHK_PERSON_UNKNOWN', status: 404 };
        if (!['in', 'out'].includes(b.kind)) return { error: 'CHK_KIND', status: 400 };
        if (!isDate(b.date)) return { error: 'CHK_FIX_DATE', status: 400 };
        const min = parseHhmm(b.time); if (min === null) return { error: 'CHK_FIX_TIME', status: 400 };
        const tz = clampInt(b.tz, -840, 840); if (tz === null) return { error: 'CHK_TZ', status: 400 };
        const note = oneLine(b.note, LIMITS.noteMax); if (!note) return { error: 'CHK_FIX_NOTE', status: 400 };
        const atMs = Date.parse(`${b.date}T00:00:00Z`) + min * MIN_MS - tz * MIN_MS;
        if (atMs > nowMs + MAX_FUTURE_MS || atMs < nowMs - 400 * DAY_MS) return { error: 'CHK_FIX_DATE', status: 400 };
        const atIso = new Date(atMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const st = stateBefore(uid, atIso);
        if (b.kind === 'in' && st.open) return { error: 'CHK_ALREADY_IN', status: 409 };
        if (b.kind === 'out' && !st.open) return { error: 'CHK_NOT_IN', status: 409 };
        const loc = localOf(atMs, tz);
        const id = db.prepare("INSERT INTO chk_punches (client_id, user_id, kind, at_utc, tz_min, local_date, received_at, geo_state, flags, fixed_by, note) VALUES (?, ?, ?, ?, ?, ?, ?, 'none', 'fixed', ?, ?)")
            .run(clientId, uid, b.kind, atIso, tz, loc.date, nowIso(), oneLine(viewer && viewer.name, 80), '').lastInsertRowid;
        db.prepare('UPDATE chk_punches SET note = ? WHERE id = ?').run(fc.seal(note, AAD('chk_punches', 'note', id)), id);
        return { ok: true, punch: punchView(db.prepare('SELECT * FROM chk_punches WHERE id = ?').get(id)), note };
    }
    function voidPunch(clientId, isTest, id, note, viewer) {
        if (!fc.ready()) return { error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 };
        const r = db.prepare("SELECT * FROM chk_punches WHERE id = ? AND client_id = ? AND voided_at = ''").get(Number(id) || 0, clientId);
        if (!r || !workersOf(clientId, isTest).some((w) => w.userId === r.user_id)) return { error: 'CHK_NOT_FOUND', status: 404 };
        const text = oneLine(note, LIMITS.noteMax); if (!text) return { error: 'CHK_FIX_NOTE', status: 400 };
        db.prepare('UPDATE chk_punches SET voided_at = ?, voided_by = ?, note = ? WHERE id = ?').run(nowIso(), oneLine(viewer && viewer.name, 80), fc.seal(text, AAD('chk_punches', 'note', r.id)), r.id);
        return { ok: true, punchId: r.id, userId: r.user_id, kind: r.kind };
    }
    const punchOwner = (clientId, id) => db.prepare("SELECT user_id FROM chk_punches WHERE id = ? AND client_id = ?").get(Number(id) || 0, clientId);

    // ------------------------------------------------------------------ el aviso de la ubicación (aceptarlo o quitarlo): sin él NO se guarda ninguna ubicación. Texto legal: [POR CONFIRMAR con el abogado]
    const CONSENT_VERSION = 1;
    const consentOf = (userId) => { const r = db.prepare('SELECT at_utc, version FROM chk_consents WHERE user_id = ?').get(Number(userId) || 0); return r ? { at: r.at_utc, version: r.version } : null; };
    function setConsent(clientId, userId, on) {
        if (on) db.prepare('INSERT INTO chk_consents (user_id, client_id, at_utc, version) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET at_utc = excluded.at_utc, version = excluded.version').run(Number(userId), clientId, nowIso(), CONSENT_VERSION);
        else db.prepare('DELETE FROM chk_consents WHERE user_id = ?').run(Number(userId));
        return consentOf(userId);
    }

    // ------------------------------------------------------------------ al borrar a una persona o al hacer el Reinicio
    function forgetUser(userId) {
        const uid = Number(userId) || 0;
        db.prepare('DELETE FROM chk_consents WHERE user_id = ?').run(uid);
        db.prepare('DELETE FROM chk_punches WHERE user_id = ?').run(uid);
        db.prepare('DELETE FROM chk_tt_requests WHERE user_id = ?').run(uid);
        db.prepare('DELETE FROM chk_extra WHERE user_id = ?').run(uid);
        db.prepare('DELETE FROM chk_shifts WHERE user_id = ?').run(uid);
        if (uid) db.prepare('DELETE FROM chk_days WHERE user_id = ?').run(uid); // user_id 0 es el calendario de la empresa: ese no se toca
    }
    const dataCount = (userId) => db.prepare('SELECT COUNT(*) AS n FROM chk_punches WHERE user_id = ?').get(Number(userId) || 0).n;

    // ------------------------------------------------------------------ cifrado: al arrancar, vuelve a cerrar con la llave de ahora (rotación) y revisa que la llave sea la buena
    let last = { at: '', sealed: 0, resealed: 0, errors: 0, skipped: '' };
    const SEALED = [{ table: 'chk_punches', cols: ['geo', 'note', 'early_note', 'auth_note'] }, { table: 'chk_tt_requests', cols: ['decision_note'] }, { table: 'chk_extra', cols: ['note', 'decision_note'] }];
    function unknownKids() {
        const kids = new Set();
        SEALED.forEach((p) => p.cols.forEach((c) => db.prepare(`SELECT DISTINCT substr(${c}, 8, 8) AS k FROM ${p.table} WHERE ${c} LIKE 'enc:v1:%'`).all().forEach((r) => { if (/^[0-9a-f]{8}$/.test(r.k)) kids.add(r.k); })));
        return [...kids].filter((k) => !fc.knows(k));
    }
    function pending() {
        let total = 0;
        SEALED.forEach((p) => p.cols.forEach((c) => {
            total += db.prepare(`SELECT COUNT(*) AS n FROM ${p.table} WHERE ${c} <> '' AND ${c} NOT LIKE 'enc:v1:%'`).get().n;
            if (fc.ready()) total += db.prepare(`SELECT COUNT(*) AS n FROM ${p.table} WHERE ${c} LIKE 'enc:v1:%' AND substr(${c}, 8, 8) <> ?`).get(fc.kid()).n;
        }));
        return total;
    }
    function boot(say = (line) => console.log(line)) {
        const stats = { at: nowIso(), sealed: 0, resealed: 0, errors: 0, skipped: '' };
        if (!fc.ready()) { stats.skipped = fc.state(); say(`[checador] cifrado: ${fc.state() === 'bad' ? `la llave ${fc.name} no sirve (se espera 32 bytes en base64)` : `falta la llave ${fc.name}`}; el servicio no abrirá hasta ponerla.`); last = stats; return stats; }
        const unknown = unknownKids();
        if (unknown.length) { fc.markBad('unknown_kid'); stats.skipped = 'unknown_kid'; say(`[checador] cifrado: hay datos cerrados con ${unknown.length} llave(s) que NO están en ${fc.name} ni en ${fc.name}_OLD; no se toca nada y el servicio no abrirá.`); last = stats; return stats; }
        SEALED.forEach((p) => {
            const rows = db.prepare(`SELECT id, ${p.cols.join(', ')} FROM ${p.table}`).all();
            db.transaction(() => rows.forEach((r) => {
                p.cols.forEach((c) => {
                    const v = r[c]; if (!v) return;
                    try {
                        const aad = AAD(p.table, c, r.id);
                        if (fc.isSealed(v)) { if (!fc.textIsCurrent(v)) { db.prepare(`UPDATE ${p.table} SET ${c} = ? WHERE id = ?`).run(fc.seal(fc.open(v, aad), aad), r.id); stats.resealed += 1; } } else { db.prepare(`UPDATE ${p.table} SET ${c} = ? WHERE id = ?`).run(fc.seal(v, aad), r.id); stats.sealed += 1; }
                    } catch { stats.errors += 1; }
                });
            }))();
        });
        if (stats.sealed || stats.resealed) say(`[checador] cifrado listo. Se cifraron ${stats.sealed} datos y se volvieron a cifrar ${stats.resealed}${stats.errors ? `; ${stats.errors} con error` : ''}.`);
        last = stats; return stats;
    }
    const status = () => ({ state: fc.state(), ready: fc.ready(), hasOld: fc.hasOld(), pending: pending(), last });
    // Solo CONTEOS para el equipo de SGN: jamás una persona, un negocio, una hora ni una ubicación
    const aggregate = () => ({
        punches: db.prepare("SELECT COUNT(*) AS n FROM chk_punches WHERE voided_at = ''").get().n,
        punches30: db.prepare("SELECT COUNT(*) AS n FROM chk_punches WHERE voided_at = '' AND at_utc >= ?").get(new Date(Date.now() - 30 * DAY_MS).toISOString()).n,
        places: db.prepare('SELECT COUNT(*) AS n FROM chk_places').get().n,
        shifts: db.prepare('SELECT COUNT(*) AS n FROM chk_shifts').get().n,
        requests: db.prepare('SELECT COUNT(*) AS n FROM chk_tt_requests').get().n,
    });

    return {
        SWITCH_KEY, aggregate, LIMITS, UNDO_MS, MAX_RANGE_DAYS, RULE_DEFAULTS, crypto: fc, isEnabled, setEnabled, cryptoReady, cryptoState, boot, status,
        rulesOf, readRules, saveRules, placesOf, placeById, readPlace, createPlace, updatePlace, peopleAtPlace, shiftOf, shiftsOf, readShift, saveShift, removeShift, scheduledMin,
        consentOf, setConsent, calendarOf, setCalendar, marksFor, punch, undo, stateOf, summarize, punchesByDay, balanceOf, whereFor, listRequestsOf, createRequest, cancelRequest, decideRequest, listRequestsRh, fixPunch, voidPunch, punchOwner, punchRows, punchView, forgetUser, dataCount, sessionsOf,
        createExtra, cancelExtra, decideExtra, listExtraOf, listExtraRh, decideEarly, remindersDue,
    };
};
Object.assign(module.exports, { dayPunch, isDate, addDays, daysBetween, hhmm, parseHhmm, localOf, dowOf, haversine, clampInt, oneLine, KINDS, MAX_RANGE_DAYS });
