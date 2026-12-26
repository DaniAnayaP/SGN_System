'use strict';
// ---------------------------------------------------------------------------
// CHECADOR PERSONAL (Daniel, 2026-12-22: «hay 2 opciones, un checador personal y un checador de un empleador»; «con prueba de 30 días, y con tiempo extra»). Es el servicio «Checador» de la persona en Umbral (App 2, /mi)
// PARA ELLA SOLA: checa su entrada, su descanso y su salida, define SU jornada (cuántas horas al día y cuántos días a la semana) y sus propios lugares, y ve su historial y su TIEMPO EXTRA = lo que trabaja por ENCIMA de
// SU jornada (por día y por semana). No es una nómina ni sustituye a su contrato; nadie más ve nada de esto: ni el negocio, ni el equipo de SGN (SGN solo ve CONTEOS anónimos).
//
// Es APARTE del Checador del negocio (endChecadorDb.js): tablas propias, con la persona como dueña (person_id → ec_persons, sin client_id ni user_id), de modo que ninguna ruta del negocio llega aquí ni al revés.
//   chkp_places    los lugares de la persona (un círculo: centro cifrado + radio). Hasta 20. address = dirección escrita, opcional y cifrada (para entregas a domicilio, 2026-12-26).
//   chkp_jornada   su jornada DE ANTES: una fila por día de la semana (0 = lunes … 6 = domingo) con los MINUTOS que le tocan ese día (0 = descanso). Se conserva para los días anteriores a su plan.
//   chkp_plans     «Mi jornada» de ahora, una por registro: cada cuánto va (semana, catorcena, quincena o mes), su horario con la comida y los días que se repiten. chkp_plan_periods = los días de cada quincena o mes.
//   chkp_punches   cada checada (entrada, salida, descanso, «abrió la app»). La hora es la REAL del toque (UTC). La UBICACIÓN va CIFRADA (AES-256-GCM, llave CHECADOR_ENC_KEY, AAD tabla|columna|id) y solo si aceptó el aviso.
//   chkp_consents  el aviso de la ubicación aceptado (sin él no se guarda ninguna ubicación).
// El interruptor global NACE APAGADO (system_state.chk_personal_enabled) y, sin la llave de cifrado buena, no abre (falla cerrado). El mes de prueba y el contrato salen de endUmbralServicesDb.js (servicio «checador»).
//
// Decisiones (sugerencia mía*, para que Daniel las confirme): un turno que cruza la medianoche cuenta TODO en el día en que empezó · un turno abierto más de 16 h se da por «olvidado» (no suma horas; «Entrada» empieza otro y
// «Salida» pide empezar de nuevo) · «Deshacer» 30 s · checada sin señal hasta 7 días después · «abrió la app» como máximo cada 5 min y solo dentro de un turno abierto · tolerancia del GPS 30 m · día de descanso = jornada
// de 0 min (todo lo trabajado ese día es extra) · sin jornada definida NO se calcula extra (no se afirma que todo es extra).
// ---------------------------------------------------------------------------
const { fromEnv } = require('./fieldCrypto');
const { looksLikeCardNumber } = require('./endFinance');
const base = require('./endChecadorDb'); // solo las funciones sueltas de fecha y distancia (nada del negocio)
const PLAN = require('./endChecadorPlan'); // «Mi jornada» por semana, catorcena, quincena o mes (funciones puras)
const { dayPunch } = base;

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
const LIMITS = { name: 60, address: 200, radiusMin: 20, radiusMax: 2000, dayMaxMin: 960, stepMin: 5 };
const CONSENT_VERSION = 1;
// PASOS 2 Y 4 (2026-12-22, «Sigue con los pasos 2 a 5 del Checador»): opciones de Mi jornada, avisos de olvido y «Corregir una checada». Todo APAGADO de fábrica y de OPCIONES CERRADAS (nada de números sueltos).
// Las cifras son EJEMPLOS de la maqueta, [POR DEFINIR por Daniel]: los valores de fábrica son solo una propuesta y la persona escoge dentro de las opciones.
const REMIND_SWITCH_KEY = 'chk_personal_reminders_enabled'; // el interruptor GENERAL de SGN de los avisos de olvido (cerrado de fábrica)
const PREF_OPTIONS = { extraLimitH: [2, 3, 5, 8, 10], restAfterH: [3, 4, 5, 6], forgetAfterH: [8, 10, 12] }; // horas
const PREF_DEFAULTS = { entryMin: null, exitMin: null, extraOn: false, extraLimitH: 5, restOn: false, restAfterH: 5, forgetOn: false, forgetAfterH: 10 };
const ENTRY_GRACE_MIN = 30; // «¿Ya checaste hoy?» sale 30 min después de su hora de entrada [POR DEFINIR por Daniel]
const NOTICE_KINDS = ['forgot_in', 'forgot_out', 'extra', 'rest'];
const FIX_REASONS = ['forgot', 'nosignal', 'other'];
const FIX_MAX_AGE_MS = 7 * DAY_MS; // se corrige hasta 7 días atrás (igual que una checada sin señal)
const FIX_MAX_PER_DAY = 10;
const FIX_NOTE_MAX = 80;
// «AGREGAR TIEMPO EXTRA» (Daniel, 2026-12-23: «a veces después de la salida se puede tener horas extras»): un bloque desde–hasta que la persona anota a mano. Son dos checadas (entrada y salida) marcadas flags = 'extra'.
const EXTRA_MAX_PER_DAY = 10; // cuántos puede agregar en 24 horas
const EXTRA_LIST_DAYS = 31; // los que se le enseñan para quitar
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const hasFlag = (r, f) => !!r && String(r.flags || '').split(',').includes(f);
// minutos del día → texto, y de un «HH:MM» a minutos (o null)
const parseHm = (s) => { const m = /^(\d{2}):(\d{2})$/.exec(String(s == null ? '' : s)); if (!m) return null; const h = Number(m[1]); const mi = Number(m[2]); return h <= 23 && mi <= 59 ? h * 60 + mi : null; };
// la hora de RELOJ de esa persona (fecha «AAAA-MM-DD» + minutos del día, con su zona en minutos al este de UTC) → milisegundos reales
const localToMs = (date, min, tz) => { const [y, mo, d] = date.split('-').map(Number); return Date.UTC(y, mo - 1, d, Math.floor(min / 60), min % 60) - tz * 60000; };

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const num = (v) => (typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN));
const weekStart = (ymd) => addDays(ymd, -dowOf(ymd)); // el lunes de esa semana

// ------------------------------------------------------------------ piezas PURAS (se prueban solas, sin base de datos)
// Agrupa las checadas de una persona (ya ordenadas) en TURNOS: cada «Entrada» con su «Salida» y sus descansos. Mismas columnas que chkp_punches.
function sessionsOf(rows) {
    const sessions = []; let cur = null; let brk = 0; let brkStart = null; let meal = 0; let mealOpen = false; // «Comida» (2026-12-23) = un descanso marcado con meal = 1
    rows.forEach((r) => {
        const ms = Date.parse(r.at_utc);
        if (r.kind === 'in') {
            if (cur) { cur.breakOpenMs = brkStart || 0; sessions.push(cur); }
            const extra = hasFlag(r, 'extra'); // lo anotó a mano: no tiene ubicación y eso no es una falta
            cur = { date: r.local_date, tz: r.tz_min, inRow: r, inMs: ms, outRow: null, outMs: 0, breakMin: 0, mealMin: 0, breakOpenMs: 0, outside: r.inside === 0, noLoc: !extra && r.geo_state !== 'ok', extra, rows: [r] }; brk = 0; brkStart = null; meal = 0; mealOpen = false; return;
        }
        if (!cur) return;
        cur.rows.push(r);
        if (r.kind === 'break_start') { brkStart = ms; mealOpen = !!r.meal; }
        else if (r.kind === 'break_end') { if (brkStart !== null) { const d = Math.max(0, Math.round((ms - brkStart) / MIN_MS)); brk += d; brkStart = null; cur.breakMin = brk; if (mealOpen) { meal += d; cur.mealMin = meal; } } }
        else if (r.kind === 'out') { cur.outRow = r; cur.outMs = ms; cur.breakMin = brk; if (r.inside === 0) cur.outside = true; if (!cur.extra && r.geo_state !== 'ok') cur.noLoc = true; sessions.push(cur); cur = null; brk = 0; brkStart = null; }
        else if (r.kind === 'open' && r.inside === 0) cur.outside = true;
    });
    if (cur) { cur.breakOpenMs = brkStart || 0; sessions.push(cur); }
    return sessions;
}
// JORNADAS QUE PASAN DE LA MEDIANOCHE (2026-12-23): una jornada es del día en que EMPEZÓ, así que la salida de la madrugada va con la noche anterior (en la lista, en la pantalla de hoy y en el mapa).
const rowsByShiftDay = (rows) => { const m = new Map(); sessionsOf(rows).forEach((s) => { if (!m.has(s.date)) m.set(s.date, []); m.get(s.date).push(...s.rows); }); return m; };
const rowsSince = (rows, date) => sessionsOf(rows).filter((s) => s.date >= date).flatMap((s) => s.rows); // las checadas de los turnos que empezaron ese día o después
function rowsOfDay(rows, date) { // para el mapa de UN día: las de sus turnos y, si las hubiera, las sueltas de ese día (sin su «Entrada»)
    const all = sessionsOf(rows); const used = new Set(all.flatMap((s) => s.rows.map((r) => r.id)));
    return all.filter((s) => s.date === date).flatMap((s) => s.rows).concat(rows.filter((r) => r.local_date === date && !used.has(r.id))).sort((a, b) => a.at_utc.localeCompare(b.at_utc) || a.id - b.id);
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
// EL ANÁLISIS: de las checadas y la jornada → días, semanas y totales. `jornada` = 7 números (minutos del lunes al domingo) o una función fecha → { min } | null (null = ese día no hay jornada). `rows` = las checadas (sin las anuladas) desde el lunes de `from` hasta un día
// después del domingo de `to`. Un turno cuenta en el día en que EMPEZÓ (también si cruza la medianoche). Sin jornada definida no se calcula extra.
function analyze({ rows, jornada, from, to, today, nowMs, forgotAfterH = FORGOT_AFTER_H }) {
    const J = Array.isArray(jornada) && jornada.length === 7 ? jornada.map((m) => Math.max(0, Number(m) || 0)) : [0, 0, 0, 0, 0, 0, 0];
    const anyJ = J.some((m) => m > 0);
    const on = typeof jornada === 'function' ? jornada : (d) => (anyJ ? { min: J[dowOf(d)] } : null);
    const forgotMs = forgotAfterH * HOUR_MS;
    const wFrom = weekStart(from); const wTo = addDays(weekStart(to), 6);
    const all = sessionsOf(rows);
    let lastOpen = null; all.forEach((s) => { if (!s.outRow) lastOpen = s; });
    const sessions = all.filter((s) => s.date >= wFrom && s.date <= wTo);
    const byDate = new Map();
    sessions.forEach((s) => { if (!byDate.has(s.date)) byDate.set(s.date, []); byDate.get(s.date).push(s); });
    const rec = new Map();
    for (let d = wFrom; d <= wTo; d = addDays(d, 1)) {
        const list = byDate.get(d) || []; const due = on(d); const target = due ? due.min : 0;
        let worked = 0; let ongoing = false; let noOut = false; let outside = false; let noLoc = false; let brk = 0; let meal = 0; let closedOrLive = 0; let added = 0;
        list.forEach((s) => {
            const w = workedOf(s, s === lastOpen, nowMs, forgotMs);
            worked += w.worked; if (s.extra) added += w.worked; if (w.ongoing) ongoing = true; if (w.noOut) noOut = true; else closedOrLive += 1;
            if (s.outside) outside = true; if (s.noLoc) noLoc = true; brk += s.breakMin; meal += s.mealMin || 0;
        });
        const first = list[0]; const last = list[list.length - 1];
        const extra = due && closedOrLive ? Math.max(0, worked - target) : 0;
        rec.set(d, {
            date: d, dow: dowOf(d), defined: !!due, targetMin: target, workedMin: worked, extraMin: extra, sessions: list.length, ongoing, noOut, outside, noLoc, breakMin: brk, mealMin: meal, addedMin: added,
            in: first ? first.inRow.at_utc : '', inTz: first ? first.tz : 0, inTime: first ? hhmm(localOf(first.inMs, first.tz).min) : '', out: last && last.outRow ? last.outRow.at_utc : '', outTime: last && last.outRow ? hhmm(localOf(last.outMs, last.tz).min) : '',
            inRowId: first ? first.inRow.id : 0, outRowId: last && last.outRow ? last.outRow.id : 0, outNext: !!(last && last.outRow && last.outRow.local_date > d), absent: false, lateMin: 0, shiftDay: target > 0,
            fixed: list.some((s) => hasFlag(s.inRow, 'fixed') || hasFlag(s.outRow, 'fixed')), // alguna de sus checadas la puso la persona con «Corregir una checada»
        });
    }
    const weeks = [];
    for (let w = wFrom; w <= weekStart(to); w = addDays(w, 7)) {
        let worked = 0; let extraDay = 0; let weekMin = 0; let whole = true; // el extra de la semana solo se dice si los 7 días tienen jornada
        for (let i = 0; i < 7; i += 1) { const r = rec.get(addDays(w, i)); worked += r.workedMin; extraDay += r.extraMin; weekMin += r.targetMin; if (!r.defined) whole = false; }
        weeks.push({ start: w, end: addDays(w, 6), workedMin: worked, targetMin: weekMin, extraDayMin: extraDay, extraMin: whole ? Math.max(0, worked - weekMin) : 0, inProgress: addDays(w, 6) >= today });
    }
    const days = []; const series = []; let defined = false;
    const total = { workedMin: 0, targetMin: 0, extraDayMin: 0, extraWeekMin: weeks.reduce((a, w) => a + w.extraMin, 0), extraDays: 0, daysWorked: 0, noOutCount: 0, lateCount: 0, absentCount: 0, outsideCount: 0, noLocCount: 0, metDays: 0, goalDays: 0, breakMin: 0 };
    for (let d = from; d <= to; d = addDays(d, 1)) {
        const r = rec.get(d);
        if (r.defined) defined = true;
        series.push({ date: d, dow: r.dow, workedMin: r.workedMin, targetMin: r.targetMin, extraMin: r.extraMin, breakMin: r.breakMin });
        if (d <= today) total.targetMin += r.targetMin;
        total.breakMin += r.breakMin;
        // «Días cumplidos» (positivo, sin regaños): de los días con jornada que ya pasaron, en cuántos llegó a sus horas. Hoy solo cuenta si ya las cumplió (un día en curso no «debe» nada)
        if (r.defined && d <= today && r.targetMin > 0) {
            if (d < today) { total.goalDays += 1; if (r.workedMin >= r.targetMin && !r.noOut) total.metDays += 1; } else if (r.workedMin >= r.targetMin) { total.goalDays += 1; total.metDays += 1; }
        }
        total.workedMin += r.workedMin; total.extraDayMin += r.extraMin; if (r.extraMin > 0) total.extraDays += 1;
        if (!r.sessions) continue;
        total.daysWorked += 1; if (r.noOut) total.noOutCount += 1; if (r.outside) total.outsideCount += 1; if (r.noLoc) total.noLocCount += 1;
        days.push(r);
    }
    return { from, to, jornada: { minutes: J, defined, weekMin: J.reduce((a, b) => a + b, 0) }, days, series, weeks, total };
}

// SALIDA ANTES DE TIEMPO (2026-12-23): cada «Salida» que se registró faltándole minutos al día (early_min > 0). «Cubierta» = después, ese mismo día, trabajó lo que le faltaba (con la tolerancia `tol`).
function earlyOf(rows, tol = 0) {
    const sessions = sessionsOf(rows); const list = [];
    sessions.forEach((s) => {
        const o = s.outRow; if (!o || !(o.early_min > 0)) return;
        const after = sessions.reduce((a, x) => (x !== s && x.date === s.date && x.outRow && x.inMs >= s.outMs ? a + workedOf(x, false, 0, 0).worked : a), 0);
        list.push({ row: o, date: s.date, min: o.early_min, covered: after >= o.early_min - tol });
    });
    return list;
}
// Lo que se manda a la pantalla de esas salidas, de un periodo. `view` = punchView del servicio (trae la observación ya descifrada).
const earlyList = (rows, from, to, view, tol) => earlyOf(rows, tol).filter((e) => e.date >= from && e.date <= to).map((e) => { const v = view(e.row); return { punchId: v.id, date: e.date, time: v.time, min: e.min, note: v.note, auth: v.auth || '', covered: e.covered }; });
// Marca en las checadas de «Hoy» las salidas tempranas que ya se cubrieron después
const markCovered = (views, rows, tol) => { earlyOf(rows, tol).forEach((e) => { const v = views.find((p) => p.id === e.row.id); if (v) v.covered = e.covered; }); return views; };
// Columnas nuevas en tablas que ya existen en producción (ALTER TABLE no tiene «IF NOT EXISTS»)
function addColumns(db, table, cols) {
    const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    cols.forEach(([name, def]) => { if (!have.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`); });
}
const EARLY_COLS = [['meal', 'INTEGER NOT NULL DEFAULT 0'], ['early_min', 'INTEGER NOT NULL DEFAULT 0'], ['note', "TEXT NOT NULL DEFAULT ''"]];
const EARLY_TOL_MIN = 10; // en el Checador personal (el de equipo usa la tolerancia del grupo)
const NOTE_MAX = 200;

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
        -- la jornada que la persona pone para sus OTROS registros (Equipo, Empleos y Trabajos); la personal es chkp_jornada
        CREATE TABLE IF NOT EXISTS chkp_jornada_kinds (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL CHECK (kind IN ('team', 'biz', 'jobs')),
            dow        INTEGER NOT NULL CHECK (dow BETWEEN 0 AND 6),
            minutes    INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (person_id, kind, dow)
        );
        -- «Mi jornada» por periodo (2026-12-23): UNA por persona y registro. hours = su horario de siempre (JSON); days = los días que se repiten (semana y catorcena); since = desde qué día manda este plan
        CREATE TABLE IF NOT EXISTS chkp_plans (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL CHECK (kind IN ('personal', 'team', 'biz', 'jobs')),
            period     TEXT NOT NULL CHECK (period IN ('week', 'fortnight', 'half', 'month')),
            anchor     TEXT NOT NULL DEFAULT '',
            since      TEXT NOT NULL,
            hours      TEXT NOT NULL,
            days       TEXT NOT NULL DEFAULT '{}',
            updated_at TEXT NOT NULL,
            PRIMARY KEY (person_id, kind)
        );
        -- «Tu año» (2026-12-24): los días que la persona marcó (festivo, asueto, vacaciones, incapacidad, permiso…). Sin fila = como diga su horario (los obligatorios de ley salen solos)
        CREATE TABLE IF NOT EXISTS chkp_days (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            date       TEXT NOT NULL,
            mark       TEXT NOT NULL CHECK (mark IN ('work', 'rest', 'obl', 'fes', 'asu', 'vac', 'inc', 'per')),
            updated_at TEXT NOT NULL,
            PRIMARY KEY (person_id, date)
        );
        -- quincena y mes se marcan cada vez: una fila por periodo marcado
        CREATE TABLE IF NOT EXISTS chkp_plan_periods (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL CHECK (kind IN ('personal', 'team', 'biz', 'jobs')),
            period     TEXT NOT NULL CHECK (period IN ('half', 'month')),
            start      TEXT NOT NULL,
            days       TEXT NOT NULL DEFAULT '{}',
            updated_at TEXT NOT NULL,
            PRIMARY KEY (person_id, kind, period, start)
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
        -- Opciones de «Mi jornada» (pasos 2 y 4): UNA fila por persona SOLO si guardó algo; sin fila = todo apagado y lo de fábrica (PREF_DEFAULTS)
        CREATE TABLE IF NOT EXISTS chkp_prefs (
            person_id     INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            entry_min     INTEGER,
            exit_min      INTEGER,
            extra_on      INTEGER NOT NULL DEFAULT 0 CHECK (extra_on IN (0, 1)),
            extra_limit_h INTEGER NOT NULL DEFAULT 5,
            rest_on       INTEGER NOT NULL DEFAULT 0 CHECK (rest_on IN (0, 1)),
            rest_after_h  INTEGER NOT NULL DEFAULT 5,
            forget_on     INTEGER NOT NULL DEFAULT 0 CHECK (forget_on IN (0, 1)),
            forget_after_h INTEGER NOT NULL DEFAULT 10,
            updated_at    TEXT NOT NULL
        );
        -- «Corregir una checada» (paso 4): una fila por corrección, con el motivo. La checada corregida se AGREGA (flags = 'fixed'); nunca se edita ni se borra una anterior. Quitar una corrección la anula (removed_at), no la borra
        CREATE TABLE IF NOT EXISTS chkp_corrections (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            punch_id   INTEGER NOT NULL,
            kind       TEXT NOT NULL CHECK (kind IN ('in', 'out')),
            at_utc     TEXT NOT NULL,
            local_date TEXT NOT NULL,
            reason     TEXT NOT NULL CHECK (reason IN ('forgot', 'nosignal', 'other')),
            note       TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            removed_at TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_chkp_corr_person ON chkp_corrections(person_id, local_date);
        -- Qué avisos de olvido ya se mandaron (uno por persona, día y tipo; el de «extra» usa el lunes de la semana). Sin textos ni cifras; se limpia a los 14 días
        CREATE TABLE IF NOT EXISTS chkp_notice_sent (
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            day       TEXT NOT NULL,
            kind      TEXT NOT NULL CHECK (kind IN ('forgot_in', 'forgot_out', 'extra', 'rest')),
            sent_at   TEXT NOT NULL,
            PRIMARY KEY (person_id, day, kind)
        );
    `);

    addColumns(db, 'chkp_places', [['address', "TEXT NOT NULL DEFAULT ''"]]);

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
    const OTHER_KINDS = ['team', 'biz', 'jobs'];
    const mxToday = () => new Date(Date.now() - 6 * HOUR_MS).toISOString().slice(0, 10); // solo para los resúmenes (la pantalla de checar usa la zona del teléfono)
    const fromJson = (s) => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
    // la de ANTES (minutos por día de la semana)
    function legacyMinutes(pid, kind) {
        const minutes = [0, 0, 0, 0, 0, 0, 0];
        const rows = kind === 'personal' ? db.prepare('SELECT dow, minutes FROM chkp_jornada WHERE person_id = ?').all(Number(pid) || 0) : db.prepare('SELECT dow, minutes FROM chkp_jornada_kinds WHERE person_id = ? AND kind = ?').all(Number(pid) || 0, kind);
        rows.forEach((r) => { minutes[r.dow] = r.minutes; });
        return minutes;
    }
    function planRow(pid, kind) {
        const r = db.prepare('SELECT * FROM chkp_plans WHERE person_id = ? AND kind = ?').get(Number(pid) || 0, kind);
        return r ? { period: r.period, anchor: r.anchor, since: r.since, hours: fromJson(r.hours), days: fromJson(r.days), updatedAt: r.updated_at } : null;
    }
    const periodsOf = (pid, kind, period) => new Map(db.prepare('SELECT start, days FROM chkp_plan_periods WHERE person_id = ? AND kind = ? AND period = ?').all(Number(pid) || 0, kind, period).map((r) => [r.start, fromJson(r.days)]));
    // fecha → { min, hours } o null (sin jornada ese día). Antes de que existiera su plan manda la jornada de antes, para no cambiarle el pasado.
    function scheduleOf(pid, kind = 'personal') {
        const legacy = legacyMinutes(pid, kind); const anyLegacy = legacy.some((m) => m > 0);
        const before = (d) => (anyLegacy ? { min: legacy[dowOf(d)], hours: null } : null);
        const plan = planRow(pid, kind);
        if (!plan) return before;
        const periods = plan.period === 'half' || plan.period === 'month' ? periodsOf(pid, kind, plan.period) : new Map();
        return (d) => (d < plan.since && anyLegacy ? before(d) : PLAN.dayOn(plan, periods, d));
    }
    // sus días marcados en «Tu año»: son de la persona, valen para todas las jornadas que ella pone
    const marksOf = (pid) => new Map(db.prepare('SELECT date, mark FROM chkp_days WHERE person_id = ?').all(Number(pid) || 0).map((r) => [r.date, r.mark]));
    // lo que de verdad le toca ese día: su horario con las marcas encima
    function targetsOf(pid, kind = 'personal') {
        const base = scheduleOf(pid, kind); const marks = marksOf(pid);
        const plan = planRow(pid, kind);
        const full = plan ? { min: PLAN.workOf(plan.hours), hours: plan.hours } : { min: Math.max(0, ...legacyMinutes(pid, kind)), hours: null };
        return (d) => PLAN.applyMark(base(d), PLAN.markOn(marks, d), full);
    }
    function yearView(pid, year, kind, today) {
        const base = scheduleOf(pid, kind); const from = `${year}-01-01`; const to = `${year}-12-31`;
        let days = ''; for (let d = from; d <= to; d = PLAN.addDays(d, 1)) { const due = base(d); days += !due ? '-' : due.min > 0 ? 'w' : 'r'; }
        const marks = Object.fromEntries(db.prepare('SELECT date, mark FROM chkp_days WHERE person_id = ? AND date BETWEEN ? AND ?').all(Number(pid) || 0, from, to).map((r) => [r.date, r.mark]));
        const plan = planRow(pid, kind); const legacy = legacyMinutes(pid, kind);
        const monday = PLAN.periodStart('week', today);
        const week = [0, 1, 2, 3, 4, 5, 6].filter((i) => { const due = base(PLAN.addDays(monday, i)); return !!due && due.min > 0; });
        const schedule = plan ? { period: plan.period, hours: plan.hours, week } : legacy.some((m) => m > 0) ? { period: 'week', hours: null, week, weekMin: legacy.reduce((a, b) => a + b, 0) } : null;
        return { year, today, kind, days, marks, official: PLAN.officialDays(year), schedule };
    }
    // `mark` vacío = quitar la marca (queda como diga su horario)
    function setMarks(pid, from, to, mark, today) {
        if (!PLAN.isDate(from) || !PLAN.isDate(to) || to < from || PLAN.addDays(from, PLAN.YEAR_SPAN - 1) < to) return { error: 'CHKP_YEAR_DATES' };
        const year = Number(today.slice(0, 4));
        if (Number(from.slice(0, 4)) < year - 1 || Number(to.slice(0, 4)) > year + 1) return { error: 'CHKP_YEAR_DATES' };
        if (mark !== '' && !PLAN.MARKS.includes(mark)) return { error: 'CHKP_YEAR_MARK' };
        const put = db.prepare('INSERT INTO chkp_days (person_id, date, mark, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(person_id, date) DO UPDATE SET mark = excluded.mark, updated_at = excluded.updated_at');
        const del = db.prepare('DELETE FROM chkp_days WHERE person_id = ? AND date = ?');
        // vacaciones de varios días: sus descansos y los obligatorios de en medio no se gastan de sus vacaciones
        const base = scheduleOf(pid); const none = new Map();
        const skip = (d) => mark === 'vac' && to > from && ((base(d) && base(d).min === 0) || PLAN.markOn(none, d) === 'obl');
        const now = nowIso(); const dates = [];
        db.transaction(() => { for (let d = from; d <= to; d = PLAN.addDays(d, 1)) { if (skip(d)) continue; if (mark) put.run(Number(pid), d, mark, now); else del.run(Number(pid), d); dates.push(d); } })();
        return { ok: true, from, to, mark, days: dates.length, dates };
    }
    // Por QUINCENA o por MES la jornada no se repite sola («falta actualizar»): cuáles de las que ella pone (Personal y Trabajos) no tienen marcados los días del periodo de hoy.
    // Equipo y Empleos no entran: ahí manda la del grupo o la del negocio. Trabajos deja de insistir si lleva 2 meses sin tocarla.
    function pendingPeriods(pid, today) {
        const recent = PLAN.addDays(today, -62);
        return ['personal', 'jobs'].map((kind) => {
            const plan = planRow(pid, kind);
            if (!plan || (plan.period !== 'half' && plan.period !== 'month')) return null;
            const start = PLAN.periodStart(plan.period, today);
            if (periodsOf(pid, kind, plan.period).has(start)) return null;
            if (kind !== 'personal' && String(plan.updatedAt).slice(0, 10) < recent) return null;
            return { kind, period: plan.period, start };
        }).filter(Boolean);
    }
    const shapeJornada = (minutes) => { const weekMin = minutes.reduce((a, b) => a + b, 0); return { minutes, defined: weekMin > 0, weekMin, daysPerWeek: minutes.filter((m) => m > 0).length }; };
    // el resumen de un plan: esta semana, y cuántos días trabaja en el periodo de hoy
    function planSummary(pid, kind, plan, today) {
        const on = scheduleOf(pid, kind); const minOn = (d) => (on(d) || { min: 0 }).min;
        const monday = PLAN.periodStart('week', today);
        const out = shapeJornada([0, 1, 2, 3, 4, 5, 6].map((i) => minOn(PLAN.addDays(monday, i))));
        const start = PLAN.periodStart(plan.period, today, plan.anchor); const end = PLAN.periodEnd(plan.period, start);
        let days = 0; for (let d = start; d <= end; d = PLAN.addDays(d, 1)) if (minOn(d) > 0) days += 1;
        return { ...out, defined: true, period: plan.period, days, marked: !!on(today) };
    }
    function jornadaOf(pid) {
        const plan = planRow(pid, 'personal');
        if (plan) return { ...planSummary(pid, 'personal', plan, mxToday()), updatedAt: plan.updatedAt };
        const r = db.prepare('SELECT MAX(updated_at) AS at FROM chkp_jornada WHERE person_id = ?').get(Number(pid) || 0);
        return { ...shapeJornada(legacyMinutes(pid, 'personal')), updatedAt: (r && r.at) || '' };
    }
    // Las de sus otros registros. Si su empresa o quien administra su grupo ya le puso horario, la pantalla enseña ese; esta es la SUYA. Con `range`, además, los minutos de cada fecha (para las gráficas)
    function kindsOf(pid, range) {
        return Object.fromEntries(OTHER_KINDS.map((k) => {
            const plan = planRow(pid, k);
            const out = plan ? planSummary(pid, k, plan, mxToday()) : shapeJornada(legacyMinutes(pid, k));
            if (range && out.defined) {
                const on = targetsOf(pid, k); out.dates = {};
                for (let d = range.from; d <= range.to; d = PLAN.addDays(d, 1)) { const due = on(d); if (due && due.min > 0) out.dates[d] = due.min; }
            }
            return [k, out];
        }));
    }
    const dropPlan = (pid, kind) => { db.prepare('DELETE FROM chkp_plans WHERE person_id = ? AND kind = ?').run(Number(pid), kind); db.prepare('DELETE FROM chkp_plan_periods WHERE person_id = ? AND kind = ?').run(Number(pid), kind); };
    function saveKind(pid, kind, minutes) {
        if (!OTHER_KINDS.includes(kind)) return { error: 'CHKP_JORNADA' };
        const now = nowIso();
        db.transaction(() => {
            dropPlan(pid, kind); // una pantalla de antes que guarda por día: manda lo último que guardó
            db.prepare('DELETE FROM chkp_jornada_kinds WHERE person_id = ? AND kind = ?').run(Number(pid), kind);
            minutes.forEach((m, dow) => { if (m > 0) db.prepare('INSERT INTO chkp_jornada_kinds (person_id, kind, dow, minutes, updated_at) VALUES (?, ?, ?, ?, ?)').run(Number(pid), kind, dow, m, now); });
        })();
        return { kinds: kindsOf(pid) };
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
            dropPlan(pid, 'personal');
            db.prepare('DELETE FROM chkp_jornada WHERE person_id = ?').run(Number(pid));
            minutes.forEach((m, dow) => { if (m > 0) db.prepare('INSERT INTO chkp_jornada (person_id, dow, minutes, updated_at) VALUES (?, ?, ?, ?)').run(Number(pid), dow, m, now); });
        })();
        return jornadaOf(pid);
    }
    // lo que necesita la pantalla «Mi jornada» de un registro: su plan, los días de las quincenas y meses recientes, y lo de antes (para llenarla la primera vez)
    function planFor(pid, kind, today) {
        if (!PLAN.KINDS.includes(kind)) return { error: 'CHKP_PLAN_PERIOD' };
        const plan = planRow(pid, kind); const periods = { half: {}, month: {} };
        db.prepare('SELECT period, start, days FROM chkp_plan_periods WHERE person_id = ? AND kind = ? AND start >= ?').all(Number(pid) || 0, kind, PLAN.addDays(today, -120)).forEach((r) => { periods[r.period][r.start] = fromJson(r.days); });
        const pf = kind === 'personal' ? prefsOf(pid) : PREF_DEFAULTS;
        return { today, plan: plan ? { period: plan.period, anchor: plan.anchor, hours: plan.hours, days: plan.days } : null, periods, legacy: { minutes: legacyMinutes(pid, kind), entryMin: pf.entryMin, exitMin: pf.exitMin } };
    }
    // `read` = lo que devolvió PLAN.readPlan ({ plan, periods }). La jornada de antes NO se borra: sigue contando para los días anteriores a `since`
    function savePlan(pid, kind, read, today) {
        if (!PLAN.KINDS.includes(kind)) return { error: 'CHKP_PLAN_PERIOD' };
        const { plan, periods } = read; const now = nowIso(); const cur = planRow(pid, kind);
        const since = [cur ? cur.since : PLAN.periodStart(plan.period, today, plan.anchor), ...Object.keys(periods)].sort()[0];
        db.transaction(() => {
            db.prepare(`INSERT INTO chkp_plans (person_id, kind, period, anchor, since, hours, days, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(person_id, kind) DO UPDATE SET period = excluded.period, anchor = excluded.anchor, since = excluded.since, hours = excluded.hours, days = excluded.days, updated_at = excluded.updated_at`)
                .run(Number(pid), kind, plan.period, plan.anchor, since, JSON.stringify(plan.hours), JSON.stringify(plan.days), now);
            Object.entries(periods).forEach(([start, days]) => db.prepare(`INSERT INTO chkp_plan_periods (person_id, kind, period, start, days, updated_at) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(person_id, kind, period, start) DO UPDATE SET days = excluded.days, updated_at = excluded.updated_at`).run(Number(pid), kind, plan.period, start, JSON.stringify(days), now));
        })();
        return { ok: true, ...planFor(pid, kind, today) };
    }

    // ------------------------------------------------------------------ las opciones de «Mi jornada» (todo apagado de fábrica) y el interruptor GENERAL de los avisos de olvido
    const remindersOn = () => readSetting(REMIND_SWITCH_KEY) === '1';
    function setRemindersOn(on) { writeSetting(REMIND_SWITCH_KEY, on ? '1' : '0'); return remindersOn(); }
    function prefsOf(pid) {
        const r = db.prepare('SELECT * FROM chkp_prefs WHERE person_id = ?').get(Number(pid) || 0);
        if (!r) return { ...PREF_DEFAULTS, custom: false };
        return { entryMin: Number.isInteger(r.entry_min) ? r.entry_min : null, exitMin: Number.isInteger(r.exit_min) ? r.exit_min : null, extraOn: !!r.extra_on, extraLimitH: r.extra_limit_h, restOn: !!r.rest_on, restAfterH: r.rest_after_h, forgetOn: !!r.forget_on, forgetAfterH: r.forget_after_h, custom: true };
    }
    // { entryMin, exitMin: null | 0..1435 (de 5 en 5), extraOn, extraLimitH, restOn, restAfterH, forgetOn, forgetAfterH } → { prefs } o { error }. Solo las opciones cerradas; lo que no llega se queda como estaba
    function readPrefs(body, current) {
        const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
        const cur = current || PREF_DEFAULTS; const next = { ...cur };
        const keys = ['entryMin', 'exitMin', 'extraOn', 'extraLimitH', 'restOn', 'restAfterH', 'forgetOn', 'forgetAfterH'];
        if (!keys.some((k) => k in b)) return { error: 'CHKP_PREFS' };
        for (const k of ['entryMin', 'exitMin']) {
            if (!(k in b)) continue;
            if (b[k] === null) next[k] = null;
            else { const n = typeof b[k] === 'number' ? clampInt(b[k], 0, 1435) : null; if (n === null || n % LIMITS.stepMin !== 0) return { error: 'CHKP_PREFS' }; next[k] = n; }
        }
        for (const k of ['extraOn', 'restOn', 'forgetOn']) if (k in b) { if (typeof b[k] !== 'boolean') return { error: 'CHKP_PREFS' }; next[k] = b[k]; }
        for (const k of Object.keys(PREF_OPTIONS)) if (k in b) { const n = typeof b[k] === 'number' ? clampInt(b[k], 1, 100) : null; if (n === null || !PREF_OPTIONS[k].includes(n)) return { error: 'CHKP_PREFS' }; next[k] = n; }
        return { prefs: next };
    }
    function savePrefs(pid, p) {
        db.prepare(`INSERT INTO chkp_prefs (person_id, entry_min, exit_min, extra_on, extra_limit_h, rest_on, rest_after_h, forget_on, forget_after_h, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(person_id) DO UPDATE SET entry_min = excluded.entry_min, exit_min = excluded.exit_min, extra_on = excluded.extra_on, extra_limit_h = excluded.extra_limit_h, rest_on = excluded.rest_on, rest_after_h = excluded.rest_after_h, forget_on = excluded.forget_on, forget_after_h = excluded.forget_after_h, updated_at = excluded.updated_at`)
            .run(Number(pid), p.entryMin, p.exitMin === undefined ? null : p.exitMin, p.extraOn ? 1 : 0, p.extraLimitH, p.restOn ? 1 : 0, p.restAfterH, p.forgetOn ? 1 : 0, p.forgetAfterH, nowIso());
        return prefsOf(pid);
    }

    // ------------------------------------------------------------------ sus lugares
    const sealPlaceGeo = (id, obj) => fc.seal(JSON.stringify(obj), AAD('chkp_places', 'geo', id));
    const openPlaceGeo = (id, text) => { if (!text) return null; try { return JSON.parse(fc.open(text, AAD('chkp_places', 'geo', id))); } catch { return null; } };
    const sealAddress = (id, text) => (text ? fc.seal(text, AAD('chkp_places', 'address', id)) : '');
    const openAddress = (r) => { if (!r.address || !fc.ready()) return ''; try { return fc.open(r.address, AAD('chkp_places', 'address', r.id)); } catch { return ''; } };
    const placeView = (r) => { const g = fc.ready() ? openPlaceGeo(r.id, r.geo) : null; return { id: r.id, name: r.name, lat: g ? g.lat : null, lng: g ? g.lng : null, radiusM: r.radius_m, readable: !!g, address: openAddress(r), createdAt: r.created_at }; };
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
        if ('address' in b) { const address = oneLine(b.address, LIMITS.address); if (looksLikeCardNumber(address)) return { error: 'CHKP_PLACE_ADDRESS' }; f.address = address; }
        return { fields: f };
    }
    function createPlace(pid, f) {
        if (!fc.ready()) return keyError();
        if (db.prepare('SELECT COUNT(*) AS n FROM chkp_places WHERE person_id = ?').get(Number(pid)).n >= MAX_PLACES) return { error: 'CHKP_PLACE_LIMIT', status: 409 };
        if (db.prepare('SELECT 1 FROM chkp_places WHERE person_id = ? AND name = ? COLLATE NOCASE').get(Number(pid), f.name)) return { error: 'CHKP_PLACE_DUP', status: 409 };
        const now = nowIso(); let id = 0;
        db.transaction(() => {
            id = db.prepare("INSERT INTO chkp_places (person_id, name, geo, radius_m, created_at, updated_at) VALUES (?, ?, '', ?, ?, ?)").run(Number(pid), f.name, f.radiusM, now, now).lastInsertRowid;
            db.prepare('UPDATE chkp_places SET geo = ?, address = ? WHERE id = ?').run(sealPlaceGeo(id, { lat: f.lat, lng: f.lng }), sealAddress(id, f.address), id);
        })();
        return { ok: true, place: placeView(db.prepare('SELECT * FROM chkp_places WHERE id = ?').get(id)) };
    }
    function updatePlace(pid, id, f) {
        if (!fc.ready()) return keyError();
        const r = db.prepare('SELECT * FROM chkp_places WHERE id = ? AND person_id = ?').get(Number(id) || 0, Number(pid) || 0);
        if (!r) return { error: 'CHKP_NOT_FOUND', status: 404 };
        if (f.name && db.prepare('SELECT 1 FROM chkp_places WHERE person_id = ? AND name = ? COLLATE NOCASE AND id <> ?').get(Number(pid), f.name, r.id)) return { error: 'CHKP_PLACE_DUP', status: 409 };
        const cur = openPlaceGeo(r.id, r.geo) || { lat: 0, lng: 0 };
        const geo = f.lat === undefined && f.lng === undefined ? r.geo : sealPlaceGeo(r.id, { lat: f.lat !== undefined ? f.lat : cur.lat, lng: f.lng !== undefined ? f.lng : cur.lng }); // cambiar solo el nombre o la dirección no toca el punto
        db.prepare('UPDATE chkp_places SET name = ?, radius_m = ?, geo = ?, address = ?, updated_at = ? WHERE id = ?').run(f.name || r.name, f.radiusM || r.radius_m, geo, f.address === undefined ? r.address : sealAddress(r.id, f.address), nowIso(), r.id);
        return { ok: true, place: placeView(db.prepare('SELECT * FROM chkp_places WHERE id = ?').get(r.id)) };
    }
    function deletePlace(pid, id) {
        const r = db.prepare('DELETE FROM chkp_places WHERE id = ? AND person_id = ?').run(Number(id) || 0, Number(pid) || 0);
        return r.changes ? { ok: true } : { error: 'CHKP_NOT_FOUND', status: 404 };
    }

    // ------------------------------------------------------------------ checadas
    addColumns(db, 'chkp_punches', EARLY_COLS);
    addColumns(db, 'chkp_prefs', [['exit_min', 'INTEGER']]); // «Salgo a las» (2026-12-23): junto con la hora de entrada sombrea «Tu día en 24 horas»
    const sealGeo = (id, obj) => fc.seal(JSON.stringify(obj), AAD('chkp_punches', 'geo', id));
    const sealNote = (id, text) => fc.seal(text, AAD('chkp_punches', 'note', id));
    const openNote = (r) => { if (!r.note || !fc.ready()) return ''; try { return fc.open(r.note, AAD('chkp_punches', 'note', r.id)); } catch { return ''; } };
    const openGeo = (id, text) => { if (!text) return null; try { return JSON.parse(fc.open(text, AAD('chkp_punches', 'geo', id))); } catch { return null; } };
    const punchView = (r, { withGeo = false } = {}) => {
        const l = localOf(Date.parse(r.at_utc), r.tz_min);
        const out = { id: r.id, kind: r.kind, at: r.at_utc, tz: r.tz_min, localDate: r.local_date, localMin: l.min, time: hhmm(l.min), placeId: r.place_id || null, inside: r.inside === null || r.inside === undefined ? null : !!r.inside, geoState: r.geo_state, flags: r.flags ? r.flags.split(',') : [], receivedAt: r.received_at, meal: !!r.meal, earlyMin: r.early_min || 0, note: openNote(r) };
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

    // Cuánto pide la jornada el día en que EMPEZÓ el turno y cuánto le falta (puede salir negativo)
    function shiftLeft(pid, date, nowMs) {
        const s = analyze({ rows: rangeRows(pid, date, date), jornada: targetsOf(pid), from: date, to: date, today: date, nowMs }).series[0];
        return { target: s.targetMin, left: s.targetMin - s.workedMin };
    }
    // Una checada. body = { kind, at, tz, geo, geoReason, actionId, offline, meal (en «Descanso»), note (en una «Salida» antes de tiempo) }. { ok, punch, state, ignored?, replayed? } o { error, status }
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
        const openBreak = st.onBreak ? db.prepare("SELECT meal FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind = 'break_start' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(pid, atIso) : null;
        const meal = b.kind === 'break_start' ? (b.meal === true ? 1 : 0) : b.kind === 'break_end' && openBreak ? openBreak.meal : 0;
        const openIn = b.kind === 'out' ? lastIn(pid, atIso) : null; // el turno que se cierra
        db.transaction(() => {
            if (b.kind === 'out' && st.onBreak) { // salir en pleno descanso: el descanso termina al salir
                db.prepare("INSERT INTO chkp_punches (person_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, meal) VALUES (?, 'break_end', ?, ?, ?, ?, ?, NULL, 'none', 'auto', ?)").run(pid, atIso, tz, loc.date, received, hit.place ? hit.place.id : null, openBreak ? openBreak.meal : 0);
            }
            id = db.prepare('INSERT INTO chkp_punches (person_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, action_id, meal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                .run(pid, b.kind, atIso, tz, loc.date, received, hit.place ? hit.place.id : null, hit.inside, geoState, flags.join(','), actionId, meal).lastInsertRowid;
            if (geo) db.prepare('UPDATE chkp_punches SET geo = ? WHERE id = ?').run(sealGeo(id, { ...geo, d: hit.dist }), id);
            // Salida antes de tiempo: se guarda cuántos minutos faltaban y la observación. JAMÁS se rechaza la checada por no traerla.
            if (openIn) {
                const sh = shiftLeft(pid, openIn.local_date, atMs);
                if (sh.target > 0 && sh.left > EARLY_TOL_MIN) { const note = oneLine(b.note, NOTE_MAX); db.prepare('UPDATE chkp_punches SET early_min = ?, note = ? WHERE id = ?').run(sh.left, note ? sealNote(id, note) : '', id); }
            }
        })();
        return { ok: true, punch: punchView(db.prepare('SELECT * FROM chkp_punches WHERE id = ?').get(id)), state: stateOf(pid, { tz }, nowMs) };
    }
    // «Deshacer»: la persona anula SU última checada si pasaron menos de 30 segundos (queda anulada, no se borra)
    function undo(pid, punchId, nowMs = Date.now()) {
        const r = db.prepare("SELECT * FROM chkp_punches WHERE id = ? AND person_id = ? AND voided_at = ''").get(Number(punchId) || 0, Number(pid) || 0);
        if (!r) return { error: 'CHK_NOT_FOUND', status: 404 };
        if (r.flags === 'extra') return { error: 'CHK_UNDO_LATE', status: 409 }; // un tiempo extra agregado se quita entero (removeExtra)
        const newer = db.prepare("SELECT 1 FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND (at_utc > ? OR (at_utc = ? AND id > ?))").get(pid, r.at_utc, r.at_utc, r.id);
        if (newer || nowMs - Date.parse(r.received_at) > UNDO_MS) return { error: 'CHK_UNDO_LATE', status: 409 };
        db.transaction(() => {
            db.prepare('UPDATE chkp_punches SET voided_at = ? WHERE id = ?').run(nowIso(), r.id);
            if (r.kind === 'out') db.prepare("UPDATE chkp_punches SET voided_at = ? WHERE person_id = ? AND kind = 'break_end' AND flags = 'auto' AND at_utc = ? AND voided_at = ''").run(nowIso(), pid, r.at_utc);
        })();
        return { ok: true, punchId: r.id, state: stateOf(pid, { tz: r.tz_min }, nowMs) };
    }

    // ------------------------------------------------------------------ «Corregir una checada» (paso 4): la persona AGREGA la hora real de la entrada o de la salida que se le olvidó, con un motivo.
    // Nunca se edita ni se borra una checada anterior: la nueva lleva la marca 'fixed' («Corregida por ti») y queda su fila en chkp_corrections. Hasta 7 días atrás, nunca en el futuro, y la secuencia debe seguir teniendo sentido (entrada → salida).
    const isoOf = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
    const nextAfter = (pid, atIso) => db.prepare("SELECT * FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind <> 'open' AND at_utc > ? ORDER BY at_utc, id LIMIT 1").get(Number(pid) || 0, atIso);
    const prevBefore = (pid, atIso) => db.prepare("SELECT * FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind <> 'open' AND at_utc < ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(Number(pid) || 0, atIso);
    // ¿Se puede poner esa checada en ese instante? → { ok, prev } o { error }
    function fixCheck(pid, kind, atMs, nowMs) {
        if (atMs > nowMs) return { error: 'CHKP_FIX_FUTURE' };
        if (atMs < nowMs - FIX_MAX_AGE_MS) return { error: 'CHKP_FIX_OLD' };
        const atIso = isoOf(atMs);
        if (db.prepare("SELECT 1 FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind <> 'open' AND at_utc = ?").get(pid, atIso)) return { error: 'CHKP_FIX_ORDER' };
        const prev = prevBefore(pid, atIso); const next = nextAfter(pid, atIso);
        const prevOpen = !!prev && (prev.kind === 'in' || prev.kind === 'break_start' || prev.kind === 'break_end');
        if (kind === 'out') {
            if (!prevOpen) return { error: 'CHKP_FIX_ORDER' };
            if (next && next.kind !== 'in') return { error: 'CHKP_FIX_ORDER' };
            const li = lastIn(pid, atIso);
            if (!li || atMs - Date.parse(li.at_utc) > FORGOT_AFTER_H * HOUR_MS) return { error: 'CHKP_FIX_LONG' };
        } else {
            const prevForgot = prevOpen && atMs - Date.parse(prev.at_utc) > FORGOT_AFTER_H * HOUR_MS; // un turno viejo que quedó abierto no estorba (igual que al checar en vivo)
            if (prevOpen && !prevForgot) return { error: 'CHKP_FIX_ORDER' };
            const added = !!next && next.kind === 'in' && next.flags === 'extra'; // lo que sigue es un tiempo extra agregado, no la salida de este turno
            if (next && !added && next.kind !== 'out' && next.kind !== 'break_start') return { error: 'CHKP_FIX_ORDER' };
            if (next && next.kind === 'out' && Date.parse(next.at_utc) - atMs > FORGOT_AFTER_H * HOUR_MS) return { error: 'CHKP_FIX_LONG' };
            if ((!next || added) && atMs < nowMs - FORGOT_AFTER_H * HOUR_MS) return { error: 'CHKP_FIX_LONG' }; // una entrada sin salida de hace más de 16 h ya nacería «olvidada»
        }
        return { ok: true, prev };
    }
    const fixView = (r) => { const p = db.prepare('SELECT tz_min FROM chkp_punches WHERE id = ?').get(r.punch_id); const l = localOf(Date.parse(r.at_utc), p ? p.tz_min : 0); return { id: r.id, kind: r.kind, date: r.local_date, time: hhmm(l.min), reason: r.reason, note: r.note, createdAt: r.created_at, removed: !!r.removed_at }; };
    const correctionsOf = (pid, fromDate, toDate) => db.prepare("SELECT * FROM chkp_corrections WHERE person_id = ? AND removed_at = '' AND local_date >= ? AND local_date <= ? ORDER BY local_date DESC, at_utc DESC, id DESC").all(Number(pid) || 0, fromDate, toDate).map(fixView);
    // Lo que se le puede ofrecer corregir: la SALIDA de cada turno de los últimos 7 días que quedó sin salida y la ENTRADA de hoy si todavía no hay ninguna
    function fixCandidates(pid, tz, nowMs = Date.now()) {
        const tzv = clampInt(tz, -840, 840); const z = tzv === null ? -360 : tzv;
        const today = localOf(nowMs, z).date; const from = addDays(today, -8);
        const sessions = sessionsOf(punchRows(pid, from, addDays(today, 1)));
        const out = [];
        sessions.filter((s) => !s.outRow && s.date >= addDays(today, -7)).forEach((s) => {
            const inLocal = localOf(s.inMs, s.tz);
            out.push({ id: `out:${s.date}:${s.inRow.id}`, kind: 'out', date: s.date, dateAlt: s.date < today ? addDays(s.date, 1) : '', inTime: hhmm(inLocal.min), inMin: inLocal.min });
        });
        const st = stateBefore(pid, isoOf(nowMs + 1000));
        const idle = !st.open || isForgot(st, nowMs);
        // la ENTRADA que se olvidó solo es la de HOY (una entrada de otro día sin su salida nacería «olvidada»; la salida ya trae su día en la lista de arriba)
        if (idle && !sessions.some((s) => s.date === today && !s.extra)) out.push({ id: `in:${today}`, kind: 'in', date: today, dateAlt: '', inTime: '', inMin: 0 });
        return { today, candidates: out, max: FIX_MAX_PER_DAY, reasons: FIX_REASONS };
    }
    // body = { kind: 'in'|'out', date, time: 'HH:MM', tz, reason, note?, actionId? } → { ok, correction, state } o { error, status }
    function fixPunch(pid, body, nowMs = Date.now()) {
        const b = body && typeof body === 'object' ? body : {};
        if (b.kind !== 'in' && b.kind !== 'out') return { error: 'CHK_KIND', status: 400 };
        const tz = clampInt(b.tz, -840, 840); if (tz === null) return { error: 'CHK_TZ', status: 400 };
        if (!isDate(b.date)) return { error: 'CHKP_FIX_INPUT', status: 400 };
        const min = parseHm(b.time); if (min === null) return { error: 'CHKP_FIX_INPUT', status: 400 };
        if (!FIX_REASONS.includes(b.reason)) return { error: 'CHKP_FIX_REASON', status: 400 };
        const actionId = b.actionId === undefined || b.actionId === null || b.actionId === '' ? '' : String(b.actionId);
        if (actionId && !/^[A-Za-z0-9_-]{8,64}$/.test(actionId)) return { error: 'CHK_ACTION_ID', status: 400 };
        if (actionId) {
            const again = db.prepare('SELECT id FROM chkp_punches WHERE person_id = ? AND action_id = ?').get(pid, actionId);
            if (again) { const c = db.prepare('SELECT * FROM chkp_corrections WHERE person_id = ? AND punch_id = ?').get(pid, again.id); return { ok: true, replayed: true, correction: c ? fixView(c) : null, state: stateOf(pid, { tz }, nowMs) }; }
        }
        const today = localOf(nowMs, tz).date;
        if (b.date > today) return { error: 'CHKP_FIX_FUTURE', status: 409 };
        if (b.date < addDays(today, -7)) return { error: 'CHKP_FIX_OLD', status: 409 };
        if (db.prepare('SELECT COUNT(*) AS n FROM chkp_corrections WHERE person_id = ? AND created_at >= ?').get(pid, isoOf(nowMs - DAY_MS)).n >= FIX_MAX_PER_DAY) return { error: 'CHKP_FIX_MANY', status: 429 };
        const atMs = localToMs(b.date, min, tz);
        const chk = fixCheck(pid, b.kind, atMs, nowMs);
        if (chk.error) return { error: chk.error, status: 409 };
        if (db.prepare("SELECT COUNT(*) AS n FROM chkp_punches WHERE person_id = ? AND local_date = ? AND voided_at = ''").get(pid, b.date).n >= MAX_PUNCHES_PER_DAY) return { error: 'CHKP_TOO_MANY', status: 429 };
        const atIso = isoOf(atMs); const received = isoOf(nowMs); const note = b.reason === 'other' ? oneLine(b.note, FIX_NOTE_MAX) : '';
        let id = 0; let corrId = 0;
        db.transaction(() => {
            if (b.kind === 'out' && chk.prev && chk.prev.kind === 'break_start') { // salir en pleno descanso: el descanso termina al salir (igual que al checar en vivo)
                db.prepare("INSERT INTO chkp_punches (person_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags) VALUES (?, 'break_end', ?, ?, ?, ?, NULL, NULL, 'none', 'auto')").run(pid, atIso, tz, b.date, received);
            }
            id = db.prepare("INSERT INTO chkp_punches (person_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, action_id) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, 'none', 'fixed', ?)").run(pid, b.kind, atIso, tz, b.date, received, actionId).lastInsertRowid;
            corrId = db.prepare('INSERT INTO chkp_corrections (person_id, punch_id, kind, at_utc, local_date, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(pid, id, b.kind, atIso, b.date, b.reason, note, received).lastInsertRowid;
        })();
        return { ok: true, correction: fixView(db.prepare('SELECT * FROM chkp_corrections WHERE id = ?').get(corrId)), state: stateOf(pid, { tz }, nowMs) };
    }
    // «Quitar corrección»: la anula (queda en el historial con su fecha de baja; no se borra)
    function removeFix(pid, id, tz, nowMs = Date.now()) {
        const r = db.prepare("SELECT * FROM chkp_corrections WHERE id = ? AND person_id = ? AND removed_at = ''").get(Number(id) || 0, Number(pid) || 0);
        if (!r) return { error: 'CHKP_NOT_FOUND', status: 404 };
        db.transaction(() => {
            db.prepare("UPDATE chkp_punches SET voided_at = ? WHERE id = ? AND person_id = ? AND voided_at = ''").run(isoOf(nowMs), r.punch_id, pid);
            db.prepare("UPDATE chkp_punches SET voided_at = ? WHERE person_id = ? AND kind = 'break_end' AND flags = 'auto' AND at_utc = ? AND voided_at = ''").run(isoOf(nowMs), pid, r.at_utc);
            db.prepare('UPDATE chkp_corrections SET removed_at = ? WHERE id = ?').run(isoOf(nowMs), r.id);
        })();
        return { ok: true, id: r.id, state: stateOf(pid, { tz }, nowMs) };
    }

    // ------------------------------------------------------------------ «Agregar tiempo extra»: un bloque que ya trabajó y no checó. No puede encimarse con nada de lo registrado; se quita entero.
    const extraView = (s) => ({ id: s.outRow.id, date: s.date, from: hhmm(localOf(s.inMs, s.tz).min), to: hhmm(localOf(s.outMs, s.tz).min), nextDay: s.outRow.local_date > s.date, min: Math.round((s.outMs - s.inMs) / MIN_MS), note: openNote(s.outRow) });
    const dayTotals = (pid, date, today, nowMs) => {
        const r = analyze({ rows: rangeRows(pid, date, date), jornada: targetsOf(pid), from: date, to: date, today, nowMs }).series[0];
        return { date, workedMin: r.workedMin, targetMin: r.targetMin, extraMin: r.extraMin, defined: !!targetsOf(pid)(date) };
    };
    // lo que necesita el formulario: a qué hora salió cada día (para proponer el «Desde») y lo que ya agregó
    function extraInfo(pid, tz, nowMs = Date.now()) {
        const tzv = clampInt(tz, -840, 840); const z = tzv === null ? -360 : tzv;
        const today = localOf(nowMs, z).date; const from = addDays(today, -EXTRA_LIST_DAYS);
        const rows = punchRows(pid, addDays(from, -1), addDays(today, 1));
        const lastOut = {}; rows.filter((r) => r.kind === 'out').forEach((r) => { lastOut[r.local_date] = hhmm(localOf(Date.parse(r.at_utc), r.tz_min).min); });
        const list = sessionsOf(rows).filter((s) => s.extra && s.outRow && s.date >= from).map(extraView).reverse();
        const days = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const d = addDays(today, -i); return { date: d, lastOut: lastOut[d] || '' }; });
        return { today, days, list };
    }
    // body = { date, from: 'HH:MM', to: 'HH:MM' (si es menor que from, termina al día siguiente), tz, note?, actionId? } → { ok, block, day, state } o { error, status }
    function addExtra(pid, body, nowMs = Date.now()) {
        if (!fc.ready()) return keyError();
        const b = body && typeof body === 'object' ? body : {};
        const tz = clampInt(b.tz, -840, 840); if (tz === null) return { error: 'CHK_TZ', status: 400 };
        const fromMin = parseHm(b.from); const toMin = parseHm(b.to);
        if (!isDate(b.date) || fromMin === null || toMin === null || fromMin === toMin) return { error: 'CHKP_X_INPUT', status: 400 };
        const actionId = b.actionId === undefined || b.actionId === null || b.actionId === '' ? '' : String(b.actionId);
        if (actionId && !/^[A-Za-z0-9_-]{8,64}$/.test(actionId)) return { error: 'CHK_ACTION_ID', status: 400 };
        const today = localOf(nowMs, tz).date;
        const done = (outRow, replayed) => {
            const s = sessionsOf(punchRows(pid, addDays(outRow.local_date, -2), addDays(outRow.local_date, 1))).find((x) => x.outRow && x.outRow.id === outRow.id);
            return { ok: true, ...(replayed ? { replayed: true } : {}), block: s ? extraView(s) : null, day: dayTotals(pid, s ? s.date : outRow.local_date, today, nowMs), state: stateOf(pid, { tz }, nowMs) };
        };
        if (actionId) {
            const again = db.prepare('SELECT * FROM chkp_punches WHERE person_id = ? AND action_id = ?').get(pid, actionId);
            if (again) { const out = db.prepare("SELECT * FROM chkp_punches WHERE person_id = ? AND id > ? AND kind = 'out' AND flags = 'extra' ORDER BY id LIMIT 1").get(pid, again.id); if (out) return done(out, true); return { error: 'CHKP_X_INPUT', status: 409 }; }
        }
        if (b.date > today) return { error: 'CHKP_X_FUTURE', status: 409 };
        if (b.date < addDays(today, -7)) return { error: 'CHKP_X_OLD', status: 409 };
        let a = localToMs(b.date, fromMin, tz); let z = localToMs(toMin > fromMin ? b.date : addDays(b.date, 1), toMin, tz);
        if (z > nowMs) return { error: 'CHKP_X_FUTURE', status: 409 };
        if (z - a > FORGOT_AFTER_H * HOUR_MS) return { error: 'CHKP_X_LONG', status: 409 };
        const sessions = sessionsOf(punchRows(pid, addDays(b.date, -2), addDays(b.date, 2)));
        // «Desde la hora en que salí»: la salida real trae segundos (17:00:35), así que el bloque empieza justo ahí y conserva su duración
        const touch = sessions.find((s) => s.outRow && s.outMs > a && s.outMs - a < MIN_MS);
        if (touch) { const shift = touch.outMs - a; a += shift; z = Math.min(z + shift, nowMs); }
        if (z - a < 1000) return { error: 'CHKP_X_INPUT', status: 400 };
        const hit = sessions.some((s) => {
            const end = s.outRow ? s.outMs : (nowMs - s.inMs <= FORGOT_AFTER_H * HOUR_MS ? nowMs : s.inMs); // un turno abierto llega hasta ahora; uno olvidado es solo su entrada
            return (a < end && z > s.inMs) || (a <= s.inMs && z >= s.inMs);
        });
        if (hit) return { error: 'CHKP_X_OVERLAP', status: 409 };
        if (db.prepare("SELECT COUNT(*) AS n FROM chkp_punches WHERE person_id = ? AND kind = 'in' AND flags = 'extra' AND received_at >= ?").get(pid, isoOf(nowMs - DAY_MS)).n >= EXTRA_MAX_PER_DAY) return { error: 'CHKP_X_MANY', status: 429 };
        if (db.prepare("SELECT COUNT(*) AS n FROM chkp_punches WHERE person_id = ? AND local_date = ? AND voided_at = ''").get(pid, b.date).n + 2 > MAX_PUNCHES_PER_DAY) return { error: 'CHKP_TOO_MANY', status: 429 };
        const note = oneLine(b.note, NOTE_MAX); const received = isoOf(nowMs); let outId = 0;
        db.transaction(() => {
            const ins = db.prepare("INSERT INTO chkp_punches (person_id, kind, at_utc, tz_min, local_date, received_at, place_id, inside, geo_state, flags, action_id) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, 'none', 'extra', ?)");
            ins.run(pid, 'in', isoOf(a), tz, b.date, received, actionId);
            outId = ins.run(pid, 'out', isoOf(z), tz, localOf(z, tz).date, received, '').lastInsertRowid;
            if (note) db.prepare('UPDATE chkp_punches SET note = ? WHERE id = ?').run(sealNote(outId, note), outId);
        })();
        return done(db.prepare('SELECT * FROM chkp_punches WHERE id = ?').get(outId), false);
    }
    // «Quitar»: anula las dos checadas del bloque (quedan en la base, no se borran)
    function removeExtra(pid, id, tz, nowMs = Date.now()) {
        const out = db.prepare("SELECT * FROM chkp_punches WHERE id = ? AND person_id = ? AND voided_at = '' AND kind = 'out' AND flags = 'extra'").get(Number(id) || 0, Number(pid) || 0);
        if (!out) return { error: 'CHKP_NOT_FOUND', status: 404 };
        const inn = db.prepare("SELECT id FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind = 'in' AND flags = 'extra' AND at_utc < ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(pid, out.at_utc);
        db.transaction(() => [out.id, inn ? inn.id : 0].forEach((pk) => db.prepare("UPDATE chkp_punches SET voided_at = ? WHERE id = ? AND person_id = ? AND voided_at = ''").run(isoOf(nowMs), pk, pid)))();
        return { ok: true, id: out.id, state: stateOf(pid, { tz }, nowMs) };
    }

    // ------------------------------------------------------------------ avisos de olvido (paso 4): QUÉ toca avisar ahora a esa persona. Esta función solo LEE; el envío y el «ya se mandó» viven en endPersonsPush.js (pollChk)
    // Todo apagado de fábrica: hace falta el interruptor general de SGN, la opción de la persona en Mi jornada y un nivel en Cuenta › Notificaciones. `tz` = su zona en el formato del teléfono (minutos al este de UTC)
    function remindersDue(pid, nowMs, tzMin) {
        if (!remindersOn()) return [];
        const id = Number(pid) || 0; const pf = prefsOf(id);
        if (!pf.custom || !(pf.forgetOn || pf.extraOn || pf.restOn)) return [];
        const tz = clampInt(tzMin, -840, 840); if (tz === null) return [];
        const loc = localOf(nowMs, tz); const due = [];
        const st = stateBefore(id, isoOf(nowMs + 1000)); const forgot = isForgot(st, nowMs);
        const open = st.open && !forgot;
        if (pf.forgetOn && st.open) { // también un turno que ya quedó «olvidado» (más de 16 h): justo ese es el que más conviene avisar; solo si es de los últimos 3 días, para no repetir avisos viejos
            const li = lastIn(id, isoOf(nowMs + 1000));
            const age = li ? nowMs - Date.parse(li.at_utc) : 0;
            if (li && age >= pf.forgetAfterH * HOUR_MS && age <= 3 * DAY_MS) due.push({ kind: 'forgot_out', day: li.local_date, hours: Math.floor(age / HOUR_MS) });
        }
        const due0 = targetsOf(id)(loc.date); const entry = due0 && due0.hours ? due0.hours.in : pf.entryMin; // su hora de entrada de ese día
        if (pf.forgetOn && !open && entry !== null && due0 && due0.min > 0 && loc.min >= entry + ENTRY_GRACE_MIN && loc.min < entry + ENTRY_GRACE_MIN + 240) {
            const any = db.prepare("SELECT 1 FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind = 'in' AND flags <> 'extra' AND local_date = ?").get(id, loc.date);
            if (!any) due.push({ kind: 'forgot_in', day: loc.date, entryMin: entry });
        }
        if (pf.restOn && open && !st.onBreak) {
            const last = db.prepare("SELECT at_utc FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind IN ('in', 'break_end') AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(id, isoOf(nowMs + 1000));
            if (last && nowMs - Date.parse(last.at_utc) >= pf.restAfterH * HOUR_MS) due.push({ kind: 'rest', day: loc.date, hours: pf.restAfterH });
        }
        if (pf.extraOn && open) {
            const wk = weekStart(loc.date);
            const w = analyze({ rows: rangeRows(id, wk, loc.date), jornada: targetsOf(id), from: wk, to: loc.date, today: loc.date, nowMs }).weeks[0];
            if (w && w.extraMin >= pf.extraLimitH * 60) due.push({ kind: 'extra', day: wk, hours: pf.extraLimitH });
        }
        return due;
    }
    // Apunta que ese aviso ya salió. true = lo apuntó ahora (es el primero: se puede mandar); false = ya estaba apuntado o algo no es válido (NO se manda). Se apunta ANTES de mandar: un fallo nunca repite el aviso
    function claimNotice(pid, day, kind) {
        const id = Number(pid) || 0;
        if (!id || !DAY_RE.test(String(day)) || !NOTICE_KINDS.includes(kind)) return false;
        return db.prepare('INSERT OR IGNORE INTO chkp_notice_sent (person_id, day, kind, sent_at) VALUES (?, ?, ?, ?)').run(id, String(day), kind, nowIso()).changes === 1;
    }
    const noticesPrune = (keepDays) => db.prepare('DELETE FROM chkp_notice_sent WHERE day < ?').run(new Date(Date.now() - (Number(keepDays) || 14) * DAY_MS).toISOString().slice(0, 10)).changes;

    // ------------------------------------------------------------------ lo que ve la pantalla
    const rangeRows =(pid, from, to) => punchRows(pid, weekStart(from), addDays(addDays(weekStart(to), 6), 1));
    // el día de su primera checada: viendo un año, la jornada se cuenta desde ahí y no desde enero
    const firstDay = (pid) => (db.prepare("SELECT MIN(local_date) AS d FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind <> 'open'").get(Number(pid) || 0) || {}).d || '';
    function daysOf(pid, from, to, today, nowMs = Date.now(), opts = {}) {
        const out = analyze({ rows: rangeRows(pid, from, to), jornada: targetsOf(pid), from, to, today, nowMs });
        out.jornada = { ...jornadaOf(pid), defined: out.jornada.defined }; // «con jornada» = algún día de ese periodo la tiene
        out.rules = { otOn: out.jornada.defined };
        out.corrections = correctionsOf(pid, from, to); // las correcciones de ese periodo (la marca «Corregida por ti» de cada día)
        out.early = earlyList(rangeRows(pid, from, to), from, to, punchView, EARLY_TOL_MIN); // salidas antes de tiempo, con su observación
        if (opts.punches) { // «Mis checadas»: cada registro con su sitio
            const names = new Map(placesOf(pid).map((p) => [p.id, p.name])); const byDay = rowsByShiftDay(punchRows(pid, addDays(from, -1), addDays(to, 1)));
            out.days.forEach((d) => { d.punches = (byDay.get(d.date) || []).filter((r) => r.kind !== 'open').map((r) => dayPunch(punchView(r, { withGeo: true }), d.date, names.get(r.place_id))); });
        }
        return out;
    }
    // ¿De qué día es la jornada que se ve en «Hoy»? La abierta, del día en que empezó; la que se cerró hoy, también; si no, hoy.
    function shiftDateOf(pid, st, li, forgot, today, atIso) {
        if (st.open) return li && !forgot ? li.local_date : today;
        const last = db.prepare("SELECT kind, at_utc, local_date FROM chkp_punches WHERE person_id = ? AND voided_at = '' AND kind <> 'open' AND flags <> 'extra' AND at_utc <= ? ORDER BY at_utc DESC, id DESC LIMIT 1").get(Number(pid) || 0, atIso);
        const inRow = last && last.kind === 'out' && last.local_date === today ? lastIn(pid, last.at_utc) : null;
        return inRow ? inRow.local_date : today;
    }
    // «Hoy»: lo que necesita la pantalla de checar (la misma forma que la del negocio, para usar la misma pantalla)
    function stateOf(pid, q = {}, nowMs = Date.now()) {
        const tz = clampInt(q.tz, -840, 840); const tzv = tz === null ? -360 : tz;
        const today = localOf(nowMs, tzv).date;
        const atIso = new Date(nowMs + 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const st = stateBefore(pid, atIso);
        const forgot = isForgot(st, nowMs);
        const li = st.open ? lastIn(pid, atIso) : null;
        const shiftDate = shiftDateOf(pid, st, li, forgot, today, atIso);
        const fromDate = li ? li.local_date : shiftDate;
        const rows = rowsSince(punchRows(pid, addDays(fromDate, -1), addDays(today, 1)), fromDate);
        const list = markCovered(rows.map((r) => punchView(r)), rows, EARLY_TOL_MIN);
        const todayList = list.filter((p) => p.kind !== 'open').slice(-60); // todos los del día: la línea de 24 horas y la lista
        const last = [...todayList].reverse().find((p) => !p.flags.includes('extra')) || null;
        const day = daysOf(pid, shiftDate, shiftDate, today, nowMs);
        const rec = day.series[0] || { workedMin: 0, targetMin: 0, extraMin: 0 };
        const pf = prefsOf(pid);
        const on = targetsOf(pid); const tShift = on(shiftDate); const tToday = on(today); const plan = planRow(pid, 'personal');
        const h = tShift && tShift.hours;
        // su horario del día que se ve: el del plan (con su comida) o, sin plan, el que puso en «Mi horario»
        const sched = h ? { startMin: h.in, endMin: h.out, meal: h.meal === 'none' ? null : { mode: h.meal, from: h.from, to: h.to, len: h.len } }
            : plan && shiftDate >= plan.since ? { startMin: null, endMin: null } : { startMin: pf.entryMin, endMin: pf.exitMin };
        const sh = { target: rec.targetMin, left: rec.targetMin - rec.workedMin }; // `rec` ya es la jornada que se ve (si cruzó la medianoche, la del día en que empezó)
        return {
            ask: { on: remindersOn() && pf.forgetOn, afterH: pf.forgetAfterH, openMin: li && st.open && !forgot ? Math.max(0, Math.floor((nowMs - Date.parse(li.at_utc)) / 60000)) : 0, inId: li && st.open && !forgot ? li.id : 0 }, // «¿Sigues trabajando?» dentro de Checar: solo si SGN dejó el interruptor general abierto Y la persona lo prendió en Mi jornada
            today, shiftDate, tz: tzv, open: st.open && !forgot, onBreak: st.onBreak && !forgot, since: st.since, forgot, shift: null, isShiftDay: !!(tToday && tToday.min > 0), place: null, gpsTolM: GPS_TOL_M, placeMissing: false,
            last, punches: todayList, workedMin: rec.workedMin, targetMin: rec.targetMin, extraMin: rec.extraMin, jornadaDefined: !!tShift, dayMark: (tShift && tShift.mark) || '', planUnmarked: plan && !tShift ? plan.period : '', lateMin: 0, sched,
            onMeal: !!(st.onBreak && !forgot && last && last.meal), shiftTarget: sh.target, shiftLeftMin: sh.left, earlyTolMin: EARLY_TOL_MIN,
            canUndoId: last && nowMs - Date.parse(last.receivedAt) <= UNDO_MS ? last.id : 0, consent: !!consentOf(pid), placesN: db.prepare('SELECT COUNT(*) AS n FROM chkp_places WHERE person_id = ?').get(pid).n,
        };
    }
    // «Dónde estuve»: los puntos de UN día con su ubicación descifrada, y los lugares de la persona
    function whereFor(pid, date) {
        const rows = rowsOfDay(punchRows(pid, addDays(date, -1), addDays(date, 1)), date).filter((r) => r.flags !== 'extra');
        const pl = placesOf(pid).filter((p) => p.readable);
        const withPlace = rows.find((r) => r.place_id); const place = withPlace ? pl.find((p) => p.id === withPlace.place_id) : null;
        const shown = place || pl[0] || null;
        return {
            date, place: shown ? { id: shown.id, name: shown.name, lat: shown.lat, lng: shown.lng, radiusM: shown.radiusM } : null, gpsTolM: GPS_TOL_M,
            points: rows.map((r) => { const v = punchView(r, { withGeo: true }); return { id: v.id, kind: v.kind, meal: v.meal, at: v.at, tz: v.tz, time: v.time, inside: v.inside, geoState: v.geoState, geo: v.geo ? { lat: v.geo.lat, lng: v.geo.lng, acc: v.geo.acc, d: v.geo.d == null ? null : v.geo.d } : null }; }),
        };
    }

    // ------------------------------------------------------------------ «Mis datos» (descargar y borrar) y al borrar la cuenta
    function dataCounts(pid) {
        const id = Number(pid) || 0;
        const punches = db.prepare('SELECT COUNT(*) AS n FROM chkp_punches WHERE person_id = ?').get(id).n;
        const places = db.prepare('SELECT COUNT(*) AS n FROM chkp_places WHERE person_id = ?').get(id).n;
        const hasJornada = jornadaOf(id).defined || Object.values(kindsOf(id)).some((k) => k.defined);
        const hasPrefs = prefsOf(id).custom;
        const marked = db.prepare('SELECT COUNT(*) AS n FROM chkp_days WHERE person_id = ?').get(id).n;
        return { punches, places, jornada: hasJornada, total: punches + places + (hasJornada ? 1 : 0) + (hasPrefs ? 1 : 0) + (marked ? 1 : 0) };
    }
    // Todo lo suyo, ya descifrado, para el archivo de texto que descarga
    function exportAll(pid) {
        const id = Number(pid) || 0;
        const rows = db.prepare("SELECT * FROM chkp_punches WHERE person_id = ? AND voided_at = '' ORDER BY at_utc, id LIMIT ?").all(id, MAX_EXPORT_PUNCHES);
        const fixes = db.prepare('SELECT * FROM chkp_corrections WHERE person_id = ? ORDER BY local_date, at_utc, id').all(id).map(fixView);
        const plans = PLAN.KINDS.map((kind) => ({ kind, plan: planRow(id, kind) })).filter((x) => x.plan)
            .map((x) => ({ kind: x.kind, ...x.plan, periods: x.plan.period === 'half' || x.plan.period === 'month' ? Object.fromEntries(periodsOf(id, x.kind, x.plan.period)) : {} }));
        return { jornada: jornadaOf(id), otherSchedules: kindsOf(id), plans, places: placesOf(id), punches: rows.map((r) => punchView(r, { withGeo: true })), consent: consentOf(id), prefs: prefsOf(id), fixes, marks: [...marksOf(id)].sort((a, b) => a[0].localeCompare(b[0])) };
    }
    function forgetPerson(pid) {
        const id = Number(pid) || 0;
        db.transaction(() => ['chkp_punches', 'chkp_places', 'chkp_jornada', 'chkp_jornada_kinds', 'chkp_plans', 'chkp_plan_periods', 'chkp_days', 'chkp_consents', 'chkp_prefs', 'chkp_corrections', 'chkp_notice_sent'].forEach((t) => db.prepare(`DELETE FROM ${t} WHERE person_id = ?`).run(id)))();
    }
    function eraseAll(pid) { const n = dataCounts(pid); forgetPerson(pid); return n; }
    if (deps.endPersons && typeof deps.endPersons.onDeletePerson === 'function') deps.endPersons.onDeletePerson(forgetPerson);

    // ------------------------------------------------------------------ cifrado: al arrancar, vuelve a cerrar con la llave de ahora (rotación)
    let last = { at: '', sealed: 0, resealed: 0, errors: 0, skipped: '' };
    const SEALED = [{ table: 'chkp_punches', cols: ['geo', 'note'] }, { table: 'chkp_places', cols: ['geo', 'address'] }];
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
        jornadas: db.prepare("SELECT COUNT(*) AS n FROM (SELECT person_id FROM chkp_jornada UNION SELECT person_id FROM chkp_plans WHERE kind = 'personal')").get().n,
    });

    return {
        SWITCH_KEY, REMIND_SWITCH_KEY, SERVICE, LIMITS, UNDO_MS, MAX_RANGE_DAYS, MAX_PLACES, GPS_TOL_M, FORGOT_AFTER_H, PREF_OPTIONS, PREF_DEFAULTS, ENTRY_GRACE_MIN, FIX_REASONS, FIX_NOTE_MAX, FIX_MAX_PER_DAY, crypto: fc, isEnabled, setEnabled, remindersOn, setRemindersOn, cryptoReady, cryptoState, boot, status, aggregate,
        prefsOf, readPrefs, savePrefs, fixCandidates, fixPunch, removeFix, extraInfo, addExtra, removeExtra, correctionsOf, remindersDue, claimNotice, noticesPrune,
        consentOf, setConsent, jornadaOf, pendingPeriods, readJornada, saveJornada, kindsOf, saveKind, planFor, savePlan, targetsOf, yearView, setMarks, placesOf, readPlace, createPlace, updatePlace, deletePlace, punch, undo, stateOf, daysOf, firstDay, whereFor,
        dataCounts, exportAll, eraseAll, forgetPerson, punchRows, punchView,
    };
};
Object.assign(module.exports, { rowsByShiftDay, rowsSince, rowsOfDay, dayPunch, sessionsOf, analyze, weekStart, workedOf, earlyOf, earlyList, markCovered, addColumns, EARLY_COLS, NOTE_MAX, parseHm, localToMs, PREF_OPTIONS, PREF_DEFAULTS, NOTICE_KINDS, FIX_REASONS, LIMITS, SWITCH_KEY, FORGOT_AFTER_H, GPS_TOL_M, MAX_RANGE_DAYS, isDate, daysBetween });
