'use strict';
// ---------------------------------------------------------------------------
// CHECADOR PERSONAL (Daniel, 2026-12-22: «hay 2 opciones, un checador personal y un checador de un empleador»; «con prueba de 30 días, y con tiempo extra»). Es el servicio «Checador» de la persona en Umbral (App 2, /mi)
// PARA ELLA SOLA: checa su entrada, su descanso y su salida, define SU jornada (cuántas horas al día y cuántos días a la semana) y sus propios lugares, y ve su historial y su TIEMPO EXTRA = lo que trabaja por ENCIMA de
// SU jornada (por día y por semana). No es una nómina ni sustituye a su contrato; nadie más ve nada de esto: ni el negocio, ni el equipo de SGN (SGN solo ve CONTEOS anónimos).
//
// Es APARTE del Checador del negocio (endChecadorDb.js): tablas propias, con la persona como dueña (person_id → ec_persons, sin client_id ni user_id), de modo que ninguna ruta del negocio llega aquí ni al revés.
//   chkp_places    los lugares de la persona (un círculo: centro cifrado + radio). Hasta 20.
//   chkp_jornada   su jornada: una fila por día de la semana (0 = lunes … 6 = domingo) con los MINUTOS que le tocan ese día (0 = descanso).
//   chkp_punches   cada checada (entrada, salida, descanso, «abrió la app»). La hora es la REAL del toque (UTC). La UBICACIÓN va CIFRADA (AES-256-GCM, llave CHECADOR_ENC_KEY, AAD tabla|columna|id) y solo si aceptó el aviso.
//   chkp_consents  el aviso de la ubicación aceptado (sin él no se guarda ninguna ubicación).
// El interruptor global NACE APAGADO (system_state.chk_personal_enabled) y, sin la llave de cifrado buena, no abre (falla cerrado). El mes de prueba y el contrato salen de endUmbralServicesDb.js (servicio «checador»).
//
// Decisiones (sugerencia mía*, para que Daniel las confirme): un turno que cruza la medianoche cuenta TODO en el día en que empezó · un turno abierto más de 16 h se da por «olvidado» (no suma horas; «Entrada» empieza otro y
// «Salida» pide empezar de nuevo) · «Deshacer» 30 s · checada sin señal hasta 7 días después · «abrió la app» como máximo cada 5 min y solo dentro de un turno abierto · tolerancia del GPS 30 m · día de descanso = jornada
// de 0 min (todo lo trabajado ese día es extra) · sin jornada definida NO se calcula extra (no se afirma que todo es extra).
// ---------------------------------------------------------------------------
const { fromEnv } = require('./fieldCrypto');
const base = require('./endChecadorDb'); // solo las funciones sueltas de fecha y distancia (nada del negocio)

const { addDays, daysBetween, isDate, hhmm, localOf, dowOf, haversine, clampInt, oneLine, KINDS } = base;
const SWITCH_KEY = 'chk_personal_enabled';
const SERVICE = 'checador';
const MIN_MS = 60000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const UNDO_MS = 30 * 1000;
const MAX_AGE_MS = 7 * DAY_MS;
const MAX_FUTURE_MS = 5 * MIN_MS;
const SKEW_MS = 2 * MIN_MS;
const LATE_SYNC_MS = 5 * MIN_MS;
const OPEN_EVERY_MS = 5 * MIN_MS;
const FORGOT_AFTER_H = 16;
const GPS_TOL_M = 30;
const MAX_PLACES = 20;
const MAX_RANGE_DAYS = 62;
const MAX_PUNCHES_PER_DAY = 40;
const MAX_EXPORT_PUNCHES = 20000;
const GEO_REASONS = ['denied', 'unavailable', 'declined'];
const LIMITS = { name: 60, radiusMin: 20, radiusMax: 2000, dayMaxMin: 960, stepMin: 5 };
const CONSENT_VERSION = 1;

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const num = (v) => (typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN));
const weekStart = (ymd) => addDays(ymd, -dowOf(ymd)); // el lunes de esa semana

// ------------------------------------------------------------------ piezas PURAS (se prueban solas, sin base de datos)
// Agrupa las checadas de una persona (ya ordenadas) en TURNOS: cada «Entrada» con su «Salida» y sus descansos. Mismas columnas que chkp_punches.
function sessionsOf(rows) {
    const sessions = []; let cur = null; let brk = 0; let brkStart = null;
    rows.forEach((r) => {
        const ms = Date.parse(r.at_utc);
        if (r.kind === 'in') {
            if (cur) { cur.breakOpenMs = brkStart || 0; sessions.push(cur); }
            cur = { date: r.local_date, tz: r.tz_min, inRow: r, inMs: ms, outRow: null, outMs: 0, breakMin: 0, breakOpenMs: 0, outside: r.inside === 0, noLoc: r.geo_state !== 'ok' }; brk = 0; brkStart = null; return;
        }
        if (!cur) return;
        if (r.kind === 'break_start') brkStart = ms;
        else if (r.kind === 'break_end') { if (brkStart !== null) { brk += Math.max(0, Math.round((ms - brkStart) / MIN_MS)); brkStart = null; cur.breakMin = brk; } }
        else if (r.kind === 'out') { cur.outRow = r; cur.outMs = ms; cur.breakMin = brk; if (r.inside === 0) cur.outside = true; if (r.geo_state !== 'ok') cur.noLoc = true; sessions.push(cur); cur = null; brk = 0; brkStart = null; }
        else if (r.kind === 'open' && r.inside === 0) cur.outside = true;
    });
    if (cur) { cur.breakOpenMs = brkStart || 0; sessions.push(cur); }
    return sessions;
}
// Cuánto trabajó en un turno: cerrado = salida − entrada − descansos; abierto = hasta ahora (menos el descanso en curso) mientras no pase de `forgotMs`; olvidado = no suma.
function workedOf(s, isLastOpen, nowMs, forgotMs) {
    if (s.outRow) return { worked: Math.max(0, Math.round((s.outMs - s.inMs) / MIN_MS) - s.breakMin), ongoing: false, noOut: false };
    if (isLastOpen && nowMs - s.inMs <= forgotMs) {
        const open = s.breakOpenMs ? Math.max(0, Math.round((nowMs - s.breakOpenMs) / MIN_MS)) : 0;
        return { worked: Math.max(0, Math.round((nowMs - s.inMs) / MIN_MS) - s.breakMin - open), ongoing: true, noOut: false };
    }
    return { worked: 0, ongoing: false, noOut: true };
}
// EL ANÁLISIS: de las checadas y la jornada → días, semanas y totales. `jornada` = 7 números (minutos del lunes al domingo). `rows` = las checadas (sin las anuladas) desde el lunes de `from` hasta un día
// después del domingo de `to`. Un turno cuenta en el día en que EMPEZÓ (también si cruza la medianoche). Sin jornada definida no se calcula extra.
function analyze({ rows, jornada, from, to, today, nowMs, forgotAfterH = FORGOT_AFTER_H }) {
    const J = Array.isArray(jornada) && jornada.length === 7 ? jornada.map((m) => Math.max(0, Number(m) || 0)) : [0, 0, 0, 0, 0, 0, 0];
    const defined = J.some((m) => m > 0); const weekMin = J.reduce((a, b) => a + b, 0);
    const forgotMs = forgotAfterH * HOUR_MS;
    const wFrom = weekStart(from); const wTo = addDays(weekStart(to), 6);
    const all = sessionsOf(rows);
    let lastOpen = null; all.forEach((s) => { if (!s.outRow) lastOpen = s; });
    const sessions = all.filter((s) => s.date >= wFrom && s.date <= wTo);
    const byDate = new Map();
    sessions.forEach((s) => { if (!byDate.has(s.date)) byDate.set(s.date, []); byDate.get(s.date).push(s); });
    const rec = new Map();
    for (let d = wFrom; d <= wTo; d = addDays(d, 1)) {
        const list = byDate.get(d) || []; const target = J[dowOf(d)];
        let worked = 0; let ongoing = false; let noOut = false; let outside = false; let noLoc = false; let brk = 0; let closedOrLive = 0;
        list.forEach((s) => {
            const w = workedOf(s, s === lastOpen, nowMs, forgotMs);
            worked += w.worked; if (w.ongoing) ongoing = true; if (w.noOut) noOut = true; else closedOrLive += 1;
            if (s.outside) outside = true; if (s.noLoc) noLoc = true; brk += s.breakMin;
        });
        const first = list[0]; const last = list[list.length - 1];
        const extra = defined && closedOrLive ? Math.max(0, worked - target) : 0;
        rec.set(d, {
            date: d, dow: dowOf(d), targetMin: target, workedMin: worked, extraMin: extra, sessions: list.length, ongoing, noOut, outside, noLoc, breakMin: brk,
            in: first ? first.inRow.at_utc : '', inTz: first ? first.tz : 0, inTime: first ? hhmm(localOf(first.inMs, first.tz).min) : '', out: last && last.outRow ? last.outRow.at_utc : '', outTime: last && last.outRow ? hhmm(localOf(last.outMs, last.tz).min) : '',
            inRowId: first ? first.inRow.id : 0, outRowId: last && last.outRow ? last.outRow.id : 0, absent: false, lateMin: 0, shiftDay: target > 0,
        });
    }
    const weeks = [];
    for (let w = wFrom; w <= weekStart(to); w = addDays(w, 7)) {
        let worked = 0; let extraDay = 0;
        for (let i = 0; i < 7; i += 1) { const r = rec.get(addDays(w, i)); worked += r.workedMin; extraDay += r.extraMin; }
        weeks.push({ start: w, end: addDays(w, 6), workedMin: worked, targetMin: weekMin, extraDayMin: extraDay, extraMin: defined ? Math.max(0, worked - weekMin) : 0, inProgress: addDays(w, 6) >= today });
    }
    const days = []; const series = [];
    const total = { workedMin: 0, targetMin: 0, extraDayMin: 0, extraWeekMin: weeks.reduce((a, w) => a + w.extraMin, 0), extraDays: 0, daysWorked: 0, noOutCount: 0, lateCount: 0, absentCount: 0, outsideCount: 0, noLocCount: 0 };
    for (let d = from; d <= to; d = addDays(d, 1)) {
        const r = rec.get(d);
        series.push({ date: d, dow: r.dow, workedMin: r.workedMin, targetMin: r.targetMin, extraMin: r.extraMin });
        if (d <= today) total.targetMin += r.targetMin;
        total.workedMin += r.workedMin; total.extraDayMin += r.extraMin; if (r.extraMin > 0) total.extraDays += 1;
        if (!r.sessions) continue;
        total.daysWorked += 1; if (r.noOut) total.noOutCount += 1; if (r.outside) total.outsideCount += 1; if (r.noLoc) total.noLocCount += 1;
        days.push(r);
    }
    return { from, to, jornada: { minutes: J, defined, weekMin }, days, series, weeks, total };
}

module.exports = function createEndChecadorPersonalDb(db, deps = {}) {
    const fc = deps.crypto || fromEnv('CHECADOR_ENC_KEY');
    const AAD = (table, col, id) => `${table}|${col}|${id}`;
    db.exec(`
        CREATE TABLE IF NOT EXISTS chkp_places (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            geo        TEXT NOT NULL DEFAULT '',
            radius_m   INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chkp_places_name ON chkp_places(person_id, name COLLATE NOCASE);
        CREATE TABLE IF NOT EXISTS chkp_jornada (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            dow        INTEGER NOT NULL CHECK (dow BETWEEN 0 AND 6),
            minutes    INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (person_id, dow)
        );
        CREATE TABLE IF NOT EXISTS chkp_punches (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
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
            voided_at   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chkp_punches_person ON chkp_punches(person_id, at_utc);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chkp_punches_action ON chkp_punches(person_id, action_id) WHERE action_id <> '';
        CREATE TABLE IF NOT EXISTS chkp_consents (
            person_id INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            at_utc    TEXT NOT NULL,
            version   INTEGER NOT NULL DEFAULT 1
        );
    `);

    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const writeSetting = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return isEnabled(); }
    const cryptoReady = () => fc.ready();
    const cryptoState = () => fc.state();
    const keyError = () => ({ error: fc.state() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', status: 503 });

    // ------------------------------------------------------------------ el aviso de la ubicación
    const consentOf = (pid) => { const r = db.prepare('SELECT at_utc, version FROM chkp_consents WHERE person_id = ?').get(Number(pid) || 0); return r ? { at: r.at_utc, version: r.version } : null; };
    function setConsent(pid, on) {
        if (on) db.prepare('INSERT INTO chkp_consents (person_id, at_utc, version) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET at_utc = excluded.at_utc, version = excluded.version').run(Number(pid), nowIso(), CONSENT_VERSION);
        else db.prepare('DELETE FROM chkp_consents WHERE person_id = ?').run(Number(pid));
        return consentOf(pid);
    }

    // ------------------------------------------------------------------ su jornada
    function jornadaOf(pid) {
        const minutes = [0, 0, 0, 0, 0, 0, 0]; let at = '';
        db.prepare('SELECT dow, minutes, updated_at FROM chkp_jornada WHERE person_id = ?').all(Number(pid) || 0).forEach((r) => { minutes[r.dow] = r.minutes; if (r.updated_at > at) at = r.updated_at; });
        const weekMin = minutes.reduce((a, b) => a + b, 0);
        return { minutes, defined: weekMin > 0, weekMin, daysPerWeek: minutes.filter((m) => m > 0).length, updatedAt: at };
    }
    // { minutes: [7 enteros 0..960, de 5 en 5] } → { minutes } o { error }
    function readJornada(body) {
        const b = body && typeof body === 'object' ? body : {};
        if (!Array.isArray(b.minutes) || b.minutes.length !== 7) return { error: 'CHKP_JORNADA' };
        const minutes = [];
        for (const raw of b.minutes) {
            const n = clampInt(raw, 0, LIMITS.dayMaxMin);
            if (n === null || n % LIMITS.stepMin !== 0) return { error: 'CHKP_JORNADA' };
            minutes.push(n);
        }
        return { minutes };
    }
    function saveJornada(pid, minutes) {
        const now = nowIso();
        db.transaction(() => {
            db.prepare('DELETE FROM chkp_jornada WHERE person_id = ?').run(Number(pid));
            minutes.forEach((m, dow) => { if (m > 0) db.prepare('INSERT INTO chkp_jornada (person_id, dow, minutes, updated_at) VALUES (?, ?, ?, ?)').run(Number(pid), dow, m, now); });
        })();
        return jornadaOf(pid);
    }

    // ------------------------------------------------------------------ sus lugares
    const sealPlaceGeo = (id, obj) => fc.seal(JSON.stringify(obj), AAD('chkp_places', 'geo', id));
    const openPlaceGeo = (id, text) => { if (!text) return null; try { return JSON.parse(fc.open(text, AAD('chkp_places', 'geo', id))); } catch { return null; } };
    const placeView = (r) => { const g = fc.ready() ? openPlaceGeo(r.id, r.geo) : null; return { id: r.id, name: r.name, lat: g ? g.lat : null, lng: g ? g.lng : null, radiusM: r.radius_m, readable: !!g, createdAt: r.created_at }; };
    const placesOf = (pid) => db.prepare('SELECT * FROM chkp_places WHERE person_id = ? ORDER BY name COLLATE NOCASE, id').all(Number(pid) || 0).map(placeView);
    function readPlace(body, { partial = false } = {}) {
        const b = body && typeof body === 'object' ? body : {}; const f = {};
        if (!partial || 'name' in b) { const name = oneLine(b.name, LIMITS.name); if (!name) return { error: 'CHKP_PLACE_NAME' }; f.name = name; }
        if (!partial || 'radiusM' in b) { const r = clampInt(b.radiusM, LIMITS.radiusMin, LIMITS.radiusMax); if (r === null) return { error: 'CHKP_PLACE_RADIUS' }; f.radiusM = r; }
        if (!partial || 'lat' in b || 'lng' in b) {
            const lat = num(b.lat); const lng = num(b.lng);
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return { error: 'CHKP_PLACE_GEO' };
            f.lat = Math.round(lat * 1e6) / 1e6; f.lng = Math.round(lng * 1e6) / 1e6;
        }
        return { fields: f };
    }
    function createPlace(pid, f) {
        if (!fc.ready()) return keyError();
        if (db.prepare('SELECT COUNT(*) AS n FROM chkp_places WHERE person_id = ?').get(Number(pid)).n >= MAX_PLACES) return { error: 'CHKP_PLACE_LIMIT', status: 409 };
        if (db.prepare('SELECT 1 FROM chkp_places WHERE person_id = ? AND name = ? COLLATE NOCASE').get(Number(pid), f.name)) return { error: 'CHKP_PLACE_DUP', status: 409 };
        const now = nowIso(); let id = 0;
        db.transaction(() => {
            id = db.prepare("INSERT INTO chkp_places (person_id, name, geo, radius_m, created_at, updated_at) VALUES (?, ?, '', ?, ?, ?)").run(Number(pid), f.name, f.radiusM, now, now).lastInsertRowid;
            db.prepare('UPDATE chkp_places SET geo = ? WHERE id = ?').run(sealPlaceGeo(id, { lat: f.lat, lng: f.lng }), id);
        })();
        return { ok: true, place: placeView(db.prepare('SELECT * FROM chkp_places WHERE id = ?').get(id)) };
    }
    function updatePlace(pid, id, f) {
        if (!fc.ready()) return keyError();
        const r = db.prepare('SELECT * FROM chkp_places WHERE id = ? AND person_id = ?').get(Number(id) || 0, Number(pid) || 0);
        if (!r) return { error: 'CHKP_NOT_FOUND', status: 404 };
        if (f.name && db.prepare('SELECT 1 FROM chkp_places WHERE person_id = ? AND name = ? COLLATE NOCASE AND id <> ?').get(Number(pid), f.name, r.id)) return { error: 'CHKP_PLACE_DUP', status: 409 };
        const cur = openPlaceGeo(r.id, r.geo) || { lat: 0, lng: 0 };
        db.prepare('UPDATE chkp_places SET name = ?, radius_m = ?, geo = ?, updated_at = ? WHERE id = ?').run(f.name || r.name, f.radiusM || r.radius_m, sealPlaceGeo(r.id, { lat: f.lat !== undefined ? f.lat : cur.lat, lng: f.lng !== undefined ? f.lng : cur.lng }), nowIso(), r.id);
        return { ok: true, place: placeView(db.prepare('SELECT * FROM chkp_places WHERE id = ?').get(r.id)) };
    }
    function deletePlace(pid, id) {
        const r = db.prepare('DELETE FROM chkp_places WHERE id = ? AND person_id = ?').run(Number(id) || 0, Number(pid) || 0);
        return r.changes ? { ok: true } : { error: 'CHKP_NOT_FOUND', status: 404 };
    }

    // ------------------------------------------------------------------ checadas
    const sealGeo = (id, obj) => fc.seal(JSON.stringify(obj), AAD('chkp_punches', 'geo', id));
    const openGeo = (id, text) => { if (!text) return null; try { return JSON.parse(fc.open(text, AAD('chkp_punches', 'geo', id))); } catch { return null; } };
    const punchView = (r, { withGeo = false } = {}) => {
        const l = localOf(Date.parse(r.at_utc), r.tz_min);
        const out = { id: r.id, kind: r.kind, at: r.at_utc, tz: r.tz_min, localDate: r.local_date, localMin: l.min, time: hhmm(l.min), placeId: r.place_id || null, inside: r.inside === null || r.inside === undefined ? null : !!r.inside, geoState: r.geo_state, flags: r.flags ? r.flags.split(',') : [], receivedAt: r.received_at };
        if (withGeo) out.geo = r.geo && fc.ready() ? openGeo(r.id, r.geo) : null;
        return out;
    };
    const punchRows = (pid, fromDate, toDate) => db.prepare("SELECT * FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND local_date >= ? AND local_date <= ? ORDER BY at_utc, id").all(Number(pid) || 0, fromDate, toDate);
    // El estado del turno JUSTO ANTES de `atIso`: ¿hay entrada abierta? ¿en descanso? ¿desde cuándo?
    function stateBefore(pid, atIso) {
        const r = db.prepare("SELECT kind, at_utc FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind <> 'open' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(Number(pid) || 0, atIso);
        if (!r) return { open: false, onBreak: false, since: '' };
        return { open: r.kind === 'in' || r.kind === 'break_start' || r.kind === 'break_end', onBreak: r.kind === 'break_start', since: r.kind === 'out' ? '' : r.at_utc };
    }
    const lastIn = (pid, atIso) => db.prepare("SELECT * FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind = 'in' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(Number(pid) || 0, atIso);
    // ¿Quedó abierto más de 16 h? (un turno «olvidado»)
    const isForgot = (st, atMs) => !!(st.open && st.since && atMs - Date.parse(st.since) > FORGOT_AFTER_H * HOUR_MS);
    // El lugar donde cayó la checada: el primero cuyo círculo (más la tolerancia del GPS) la contiene; si ninguno, el más cercano (solo para informar la distancia)
    function placeAt(pid, geo) {
        const ps = placesOf(pid).filter((p) => p.readable);
        if (!ps.length || !geo) return { inside: null, place: null, dist: null };
        let best = null;
        ps.forEach((p) => { const d = haversine(geo.lat, geo.lng, p.lat, p.lng); const inn = d <= p.radiusM + GPS_TOL_M; if (!best || (inn && !best.inn) || (inn === best.inn && d < best.d)) best = { p, d, inn }; });
        return { inside: best.inn ? 1 : 0, place: best.p, dist: best.d };
    }

    // Una checada. body = { kind, at, tz, geo, geoReason, actionId, offline }. { ok, punch, state, ignored?, replayed? } o { error, status }
    function punch(pid, body, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const b = body && typeof body === 'object' ? body : {};
        if (!KINDS.includes(b.kind)) return { error: 'CHK_KIND', status: 400 };
        const tz = clampInt(b.tz, -840, 840); if (tz === null) return { error: 'CHK_TZ', status: 400 };
        const actionId = b.actionId === undefined || b.actionId === null || b.actionId === '' ? '' : String(b.actionId);
        if (actionId && !/^[A-Za-z0-9_-]{8,64}$/.test(actionId)) return { error: 'CHK_ACTION_ID', status: 400 };
        if (actionId) {
            const again = db.prepare('SELECT * FROM chkp_punches WHERE person_id = ? AND action_id = ?').get(pid, actionId);
            if (again) return { ok: true, replayed: true, punch: punchView(again), state: stateOf(pid, { tz }, nowMs) };
        }
        let geo = null; let geoState = 'none';
        if (b.geo !== undefined && b.geo !== null) {
            const g = b.geo && typeof b.geo === 'object' ? b.geo : {};
            const lat = num(g.lat); const lng = num(g.lng); const acc = g.acc === undefined || g.acc === null ? 0 : num(g.acc);
            if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || !Number.isFinite(acc) || acc < 0 || acc > 100000) return { error: 'CHK_GEO', status: 400 };
            geo = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, acc: Math.round(acc) }; geoState = 'ok';
            if (!consentOf(pid)) { geo = null; geoState = 'declined'; } // sin el aviso aceptado, la ubicación NO se guarda aunque llegue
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
        const atIso = new Date(atMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const loc = localOf(atMs, tz);
        const st = stateBefore(pid, atIso);
        const forgot = isForgot(st, atMs);
        if (b.kind === 'in' && st.open && !forgot) return { error: 'CHK_ALREADY_IN', status: 409 };
        if (b.kind !== 'in' && b.kind !== 'open' && forgot) return { error: 'CHKP_FORGOT', status: 409 }; // el turno quedó abierto desde hace más de 16 h: empieza otro con «Entrada»
        if (b.kind === 'out' && !st.open) return { error: 'CHK_NOT_IN', status: 409 };
        if (b.kind === 'break_start' && (!st.open || st.onBreak)) return { error: st.open ? 'CHK_ALREADY_BREAK' : 'CHK_NOT_IN', status: 409 };
        if (b.kind === 'break_end' && !st.onBreak) return { error: 'CHK_NOT_BREAK', status: 409 };
        if (b.kind === 'open') {
            if (!st.open || forgot) return { ok: true, ignored: 'NOT_IN_SHIFT', state: stateOf(pid, { tz }, nowMs) };
            if (!geo) return { ok: true, ignored: 'NO_GEO', state: stateOf(pid, { tz }, nowMs) };
            const last = db.prepare("SELECT at_utc FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind = 'open' ORDER BY at_utc DESC LIMIT 1").get(pid);
            if (last && atMs - Date.parse(last.at_utc) < OPEN_EVERY_MS) return { ok: true, ignored: 'RECENT', state: stateOf(pid, { tz }, nowMs) };
        }
        if (db.prepare("SELECT COUNT(*) AS n FROM chkp_punches WHERE person_id = ? AND local_date = ? AND voided_at = ''").get(pid, loc.date).n >= MAX_PUNCHES_PER_DAY) return { error: 'CHKP_TOO_MANY', status: 429 };
        const hit = geo ? placeAt(pid, geo) : { inside: null, place: null, dist: null };
        const received = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z'); let id = 0;
        db.transaction(() => {
            if (b.kind === 'out' && st.onBreak) { // salir en pleno descanso: el descanso termina al salir
                db.prepare("INSERT INTO chkp_punches (person_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags) VALUES (?, 'break_end', ?, ?, ?, ?, ?, NULL, 'none', 'auto')").run(pid, atIso, tz, loc.date, received, hit.place ? hit.place.id : null);
            }
            id = db.prepare('INSERT INTO chkp_punches (person_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, action_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(pid, b.kind, atIso, tz, loc.date, received, hit.place ? hit.place.id : null, hit.inside, geoState, flags.join(','), actionId).lastInsertRowid;
            if (geo) db.prepare('UPDATE chkp_punches SET geo = ? WHERE id = ?').run(sealGeo(id, { ...geo, d: hit.dist }), id);
        })();
        return { ok: true, punch: punchView(db.prepare('SELECT * FROM chkp_punches WHERE id = ?').get(id)), state: stateOf(pid, { tz }, nowMs) };
    }
    // «Deshacer»: la persona anula SU última checada si pasaron menos de 30 segundos (queda anulada, no se borra)
    function undo(pid, punchId, nowMs = Date.now()) {
        const r = db.prepare("SELECT * FROM chkp_punches WHERE id = ? AND person_id = ? AND voided_at = ''").get(Number(punchId) || 0, Number(pid) || 0);
        if (!r) return { error: 'CHK_NOT_FOUND', status: 404 };
        const newer = db.prepare("SELECT 1 FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND (at_utc > ? OR (at_utc = ? AND id > ?))").get(pid, r.at_utc, r.at_utc, r.id);
        if (newer || nowMs - Date.parse(r.received_at) > UNDO_MS) return { error: 'CHK_UNDO_LATE', status: 409 };
        db.transaction(() => {
            db.prepare('UPDATE chkp_punches SET voided_at = ? WHERE id = ?').run(nowIso(), r.id);
            if (r.kind === 'out') db.prepare("UPDATE chkp_punches SET voided_at = ? WHERE person_id = ? AND kind = 'break_end' AND flags = 'auto' AND at_utc = ? AND voided_at = ''").run(nowIso(), pid, r.at_utc);
        })();
        return { ok: true, punchId: r.id, state: stateOf(pid, { tz: r.tz_min }, nowMs) };
    }

    // ------------------------------------------------------------------ lo que ve la pantalla
    const rangeRows = (pid, from, to) => punchRows(pid, weekStart(from), addDays(addDays(weekStart(to), 6), 1));
    function daysOf(pid, from, to, today, nowMs = Date.now()) {
        const out = analyze({ rows: rangeRows(pid, from, to), jornada: jornadaOf(pid).minutes, from, to, today, nowMs });
        out.jornada = jornadaOf(pid);
        out.rules = { otOn: out.jornada.defined };
        return out;
    }
    // «Hoy»: lo que necesita la pantalla de checar (la misma forma que la del negocio, para usar la misma pantalla)
    function stateOf(pid, q = {}, nowMs = Date.now()) {
        const tz = clampInt(q.tz, -840, 840); const tzv = tz === null ? -360 : tz;
        const today = localOf(nowMs, tzv).date;
        const atIso = new Date(nowMs + 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const st = stateBefore(pid, atIso);
        const forgot = isForgot(st, nowMs);
        const li = st.open ? lastIn(pid, atIso) : null;
        const fromDate = li ? li.local_date : today;
        const list = punchRows(pid, fromDate, addDays(today, 1)).map((r) => punchView(r));
        const todayList = list.filter((p) => p.kind !== 'open').slice(-12);
        const last = todayList.length ? todayList[todayList.length - 1] : null;
        const day = daysOf(pid, today, today, today, nowMs);
        const rec = day.series[0] || { workedMin: 0, targetMin: 0, extraMin: 0 };
        const j = day.jornada;
        return {
            today, tz: tzv, open: st.open && !forgot, onBreak: st.onBreak && !forgot, since: st.since, forgot, shift: null, isShiftDay: j.minutes[dowOf(today)] > 0, place: null, gpsTolM: GPS_TOL_M, placeMissing: false,
            last, punches: todayList, workedMin: rec.workedMin, targetMin: rec.targetMin, extraMin: rec.extraMin, jornadaDefined: j.defined, lateMin: 0,
            canUndoId: last && nowMs - Date.parse(last.receivedAt) <= UNDO_MS ? last.id : 0, consent: !!consentOf(pid), placesN: db.prepare('SELECT COUNT(*) AS n FROM chkp_places WHERE person_id = ?').get(pid).n,
        };
    }
    // «Dónde estuve»: los puntos de UN día con su ubicación descifrada, y los lugares de la persona
    function whereFor(pid, date) {
        const rows = punchRows(pid, date, date);
        const pl = placesOf(pid).filter((p) => p.readable);
        const withPlace = rows.find((r) => r.place_id); const place = withPlace ? pl.find((p) => p.id === withPlace.place_id) : null;
        const shown = place || pl[0] || null;
        return {
            date, place: shown ? { id: shown.id, name: shown.name, lat: shown.lat, lng: shown.lng, radiusM: shown.radiusM } : null, gpsTolM: GPS_TOL_M,
            points: rows.map((r) => { const v = punchView(r, { withGeo: true }); return { id: v.id, kind: v.kind, at: v.at, tz: v.tz, time: v.time, inside: v.inside, geoState: v.geoState, geo: v.geo ? { lat: v.geo.lat, lng: v.geo.lng, acc: v.geo.acc, d: v.geo.d == null ? null : v.geo.d } : null }; }),
        };
    }

    // ------------------------------------------------------------------ «Mis datos» (descargar y borrar) y al borrar la cuenta
    function dataCounts(pid) {
        const id = Number(pid) || 0;
        const punches = db.prepare('SELECT COUNT(*) AS n FROM chkp_punches WHERE person_id = ?').get(id).n;
        const places = db.prepare('SELECT COUNT(*) AS n FROM chkp_places WHERE person_id = ?').get(id).n;
        const hasJornada = jornadaOf(id).defined;
        return { punches, places, jornada: hasJornada, total: punches + places + (hasJornada ? 1 : 0) };
    }
    // Todo lo suyo, ya descifrado, para el archivo de texto que descarga
    function exportAll(pid) {
        const id = Number(pid) || 0;
        const rows = db.prepare("SELECT * FROM chkp_punches WHERE person_id = ? AND voided_at = '' ORDER BY at_utc, id LIMIT ?").all(id, MAX_EXPORT_PUNCHES);
        return { jornada: jornadaOf(id), places: placesOf(id), punches: rows.map((r) => punchView(r, { withGeo: true })), consent: consentOf(id) };
    }
    function forgetPerson(pid) {
        const id = Number(pid) || 0;
        db.transaction(() => ['chkp_punches', 'chkp_places', 'chkp_jornada', 'chkp_consents'].forEach((t) => db.prepare(`DELETE FROM ${t} WHERE person_id = ?`).run(id)))();
    }
    function eraseAll(pid) { const n = dataCounts(pid); forgetPerson(pid); return n; }
    if (deps.endPersons && typeof deps.endPersons.onDeletePerson === 'function') deps.endPersons.onDeletePerson(forgetPerson);

    // ------------------------------------------------------------------ cifrado: al arrancar, vuelve a cerrar con la llave de ahora (rotación)
    let last = { at: '', sealed: 0, resealed: 0, errors: 0, skipped: '' };
    const SEALED = [{ table: 'chkp_punches', cols: ['geo'] }, { table: 'chkp_places', cols: ['geo'] }];
    function unknownKids() {
        const kids = new Set();
        SEALED.forEach((p) => p.cols.forEach((c) => db.prepare(`SELECT DISTINCT substr(${c}, 8, 8) AS k FROM ${p.table} WHERE ${c} LIKE 'enc:v1:%'`).all().forEach((r) => { if (/^[0-9a-f]{8}$/.test(r.k)) kids.add(r.k); })));
        return [...kids].filter((k) => !fc.knows(k));
    }
    function boot(say = (line) => console.log(line)) {
        const stats = { at: nowIso(), sealed: 0, resealed: 0, errors: 0, skipped: '' };
        if (!fc.ready()) { stats.skipped = fc.state(); say(`[checador-personal] cifrado: ${fc.state() === 'bad' ? `la llave ${fc.name} no sirve` : `falta la llave ${fc.name}`}; el servicio no abrirá hasta ponerla.`); last = stats; return stats; }
        const unknown = unknownKids();
        if (unknown.length) { fc.markBad('unknown_kid'); stats.skipped = 'unknown_kid'; say(`[checador-personal] cifrado: hay datos cerrados con ${unknown.length} llave(s) que NO están en ${fc.name} ni en ${fc.name}_OLD; no se toca nada y el servicio no abrirá.`); last = stats; return stats; }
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
        last = stats; return stats;
    }
    const status = () => ({ state: fc.state(), ready: fc.ready(), last });
    // Solo CONTEOS para el equipo de SGN: jamás una persona, una hora ni una ubicación
    const aggregate = () => ({
        punches: db.prepare("SELECT COUNT(*) AS n FROM chkp_punches WHERE voided_at = ''").get().n,
        punches30: db.prepare("SELECT COUNT(*) AS n FROM chkp_punches WHERE voided_at = '' AND at_utc >= ?").get(new Date(Date.now() - 30 * DAY_MS).toISOString()).n,
        people: db.prepare('SELECT COUNT(DISTINCT person_id) AS n FROM chkp_punches').get().n,
        places: db.prepare('SELECT COUNT(*) AS n FROM chkp_places').get().n,
        jornadas: db.prepare('SELECT COUNT(DISTINCT person_id) AS n FROM chkp_jornada').get().n,
    });

    return {
        SWITCH_KEY, SERVICE, LIMITS, UNDO_MS, MAX_RANGE_DAYS, MAX_PLACES, GPS_TOL_M, FORGOT_AFTER_H, crypto: fc, isEnabled, setEnabled, cryptoReady, cryptoState, boot, status, aggregate,
        consentOf, setConsent, jornadaOf, readJornada, saveJornada, placesOf, readPlace, createPlace, updatePlace, deletePlace, punch, undo, stateOf, daysOf, whereFor,
        dataCounts, exportAll, eraseAll, forgetPerson, punchRows, punchView,
    };
};
Object.assign(module.exports, { sessionsOf, analyze, weekStart, workedOf, LIMITS, SWITCH_KEY, FORGOT_AFTER_H, GPS_TOL_M, MAX_RANGE_DAYS, isDate, daysBetween });
