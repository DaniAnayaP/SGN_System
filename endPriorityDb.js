'use strict';
// ---------------------------------------------------------------------------
// INICIO DE UMBRAL: HOY · MAÑANA · LO PRÓXIMO (Daniel, 2026-12-22: «poder filtrar por urgente / importante / no importante»). La prioridad de cada renglón sale AUTOMÁTICA por reglas (en el teléfono,
// con la hora local: public/mi-prio.js) y la persona manda con el «⋮»: lo que ELLA elige se guarda aquí, una fila por cosa:
//   ec_person_priority_marks  person_id · ref_key (la llave estable de la cosa: «cal:12:2026-12-22», «fin:7»…) · level ('urgent' | 'important' | 'low') · updated_at
// Sin fila = automático. «Volver a automático» borra la fila. Se borra con «Borrar mis datos» de Mi perfil, con la cuenta (en la MISMA transacción y por ON DELETE CASCADE) y con el Reinicio del Sistema.
// Nunca guarda el nombre de la cosa ni montos: solo su llave. Tope por persona (MAX_MARKS): al pasarse se quita la más vieja. Migración segura: solo CREATE TABLE IF NOT EXISTS.
// Rutas: endPriorityRoutes.js (/api/public/mi/priority). Modelo: endActivityPrefsDb.js.
//
// «QUÉ ES URGENTE PARA MÍ» (Daniel, 2026-12-22; Cuenta › Mi perfil): las TRES reglas que la persona ajusta con opciones cortas; la tabla guarda UNA fila por persona SOLO si cambió algo de lo de fábrica:
//   ec_person_priority_rules  person_id · pay_days (0 | 1 | 3: cuántos días ANTES de vencer un pago o factura ya es Urgente; 0 = el día que vence) · event_minutes (60 | 180 | 1440: cuánto antes de la hora una cita o evento con hora
//   es Urgente; 1440 = todo el día) · own_level ('important' | 'low': la importancia de sus fechas especiales) · updated_at.   Las fechas festivas NO se cambian: siempre son No importantes.
//
// «AVISOS SOLO PARA LO URGENTE» (2026-12-22, pieza 3C; endUrgentPush.js + endPersonsPush.js): ec_person_urgent_push guarda QUÉ avisos ya se mandaron, para no repetirlos:
//   person_id · day (el día LOCAL de la persona, AAAA-MM-DD) · slot ('summary' = el resumen de la mañana · 'alert' = el aviso de «algo urgente empieza pronto») · sent_at.   Una fila por persona, día y tipo: como mucho 2 avisos al día y nunca el mismo dos veces.
//   No guarda ningún texto ni nombre ni cifra. Se limpia sola (14 días), con «Borrar mis datos», con la cuenta y con el Reinicio del Sistema.
// Sin fila = lo de fábrica (RULE_DEFAULTS: es lo que hace public/mi-prio.js desde siempre). Cualquier otro valor se rechaza (CHECK en la tabla y validación en rulesRead). Se borra con «Restablecer», con «Borrar mis datos» y con la cuenta.
// ---------------------------------------------------------------------------
const LEVELS = ['urgent', 'important', 'low'];
const MAX_MARKS = 300;                       // lo más que se guarda por persona (hay unas decenas de renglones a la vez; el tope es contra abusos)
const KEY_MAX = 100;
const RULE_DEFAULTS = { payDays: 0, eventMinutes: 180, ownLevel: 'important' }; // lo de fábrica (igual que FACTORY en public/mi-prio.js)
const RULE_OPTIONS = { payDays: [0, 1, 3], eventMinutes: [60, 180, 1440], ownLevel: ['important', 'low'] }; // las únicas opciones (nada de números sueltos)
const RULE_COLUMNS = { payDays: 'pay_days', eventMinutes: 'event_minutes', ownLevel: 'own_level' };
const URGENT_SLOTS = ['summary', 'alert'];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const KEY_RE = /^[a-z]{2,8}:[A-Za-z0-9_.:-]{1,90}$/; // «tipo:resto»: solo letras sin acento, números y _ . : -  (el nombre de la cosa nunca viaja: va en un resumen corto)

module.exports = function createEndPriorityDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_priority_marks (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            ref_key    TEXT NOT NULL,
            level      TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (person_id, ref_key)
        );
        CREATE INDEX IF NOT EXISTS ix_ec_person_priority_marks_upd ON ec_person_priority_marks(person_id, updated_at);
        CREATE TABLE IF NOT EXISTS ec_person_priority_rules (
            person_id     INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            pay_days      INTEGER NOT NULL DEFAULT 0 CHECK (pay_days IN (0, 1, 3)),
            event_minutes INTEGER NOT NULL DEFAULT 180 CHECK (event_minutes IN (60, 180, 1440)),
            own_level     TEXT NOT NULL DEFAULT 'important' CHECK (own_level IN ('important', 'low')),
            updated_at    TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_person_urgent_push (
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            day       TEXT NOT NULL,
            slot      TEXT NOT NULL CHECK (slot IN ('summary', 'alert')),
            sent_at   TEXT NOT NULL,
            PRIMARY KEY (person_id, day, slot)
        );
    `);
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const pid = (v) => Number(v) || 0;
    const validKey = (k) => typeof k === 'string' && k.length <= KEY_MAX && KEY_RE.test(k);
    const validLevel = (l) => typeof l === 'string' && LEVELS.includes(l);
    // { llave: nivel } de esa persona (lo guardado se vuelve a revisar al leerlo)
    const list = (personId) => {
        const out = {};
        db.prepare('SELECT ref_key, level FROM ec_person_priority_marks WHERE person_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT ?').all(pid(personId), MAX_MARKS)
            .forEach((r) => { if (validKey(r.ref_key) && validLevel(r.level)) out[r.ref_key] = r.level; });
        return out;
    };
    // Guarda (o cambia) la elección de UN renglón. Si ya hay MAX_MARKS, se quita la más vieja. Todo en una transacción
    const set = db.transaction((personId, key, level) => {
        const id = pid(personId);
        if (!id || !validKey(key) || !validLevel(level)) return false;
        const now = nowIso();
        db.prepare('INSERT INTO ec_person_priority_marks (person_id, ref_key, level, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(person_id, ref_key) DO UPDATE SET level = excluded.level, updated_at = excluded.updated_at').run(id, key, level, now);
        const n = db.prepare('SELECT COUNT(*) AS n FROM ec_person_priority_marks WHERE person_id = ?').get(id).n;
        if (n > MAX_MARKS) db.prepare('DELETE FROM ec_person_priority_marks WHERE rowid IN (SELECT rowid FROM ec_person_priority_marks WHERE person_id = ? ORDER BY updated_at ASC, rowid ASC LIMIT ?)').run(id, n - MAX_MARKS);
        return true;
    });
    // ---------- «Qué es urgente para mí»: las tres reglas de la persona ----------
    const optOk = (k, v) => RULE_OPTIONS[k].includes(v); // includes compara de verdad (0 no es '0')
    // Lo que vale para esa persona: { rules: { payDays, eventMinutes, ownLevel }, custom }. Lo guardado se vuelve a revisar al leerlo (un valor raro vuelve a lo de fábrica)
    const rulesOf = (personId) => {
        const r = db.prepare('SELECT pay_days, event_minutes, own_level FROM ec_person_priority_rules WHERE person_id = ?').get(pid(personId));
        const rules = { ...RULE_DEFAULTS };
        if (r) {
            if (optOk('payDays', r.pay_days)) rules.payDays = r.pay_days;
            if (optOk('eventMinutes', r.event_minutes)) rules.eventMinutes = r.event_minutes;
            if (optOk('ownLevel', r.own_level)) rules.ownLevel = r.own_level;
        }
        return { rules, custom: !!r };
    };
    // Lo que llega en PUT: un objeto con SOLO esas tres claves (al menos una) y valores de la lista cerrada → { value } o { code }
    const rulesRead = (body) => {
        if (!body || typeof body !== 'object' || Array.isArray(body)) return { code: 'BAD_BODY' };
        const keys = Object.keys(body);
        if (!keys.length || keys.some((k) => !Object.prototype.hasOwnProperty.call(RULE_OPTIONS, k))) return { code: 'BAD_BODY' };
        const value = {};
        for (const k of keys) { if (!optOk(k, body[k])) return { code: 'BAD_VALUE' }; value[k] = body[k]; }
        return { value };
    };
    // Guarda lo que llegó mezclado con lo que había. Si todo queda como de fábrica, la fila se quita. Todo en una transacción
    const rulesSave = db.transaction((personId, patch) => {
        const id = pid(personId);
        const next = { ...rulesOf(id).rules, ...patch };
        if (Object.keys(RULE_DEFAULTS).every((k) => next[k] === RULE_DEFAULTS[k])) { db.prepare('DELETE FROM ec_person_priority_rules WHERE person_id = ?').run(id); return rulesOf(id); }
        const now = nowIso();
        db.prepare(`INSERT INTO ec_person_priority_rules (person_id, ${RULE_COLUMNS.payDays}, ${RULE_COLUMNS.eventMinutes}, ${RULE_COLUMNS.ownLevel}, updated_at) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(person_id) DO UPDATE SET pay_days = excluded.pay_days, event_minutes = excluded.event_minutes, own_level = excluded.own_level, updated_at = excluded.updated_at`).run(id, next.payDays, next.eventMinutes, next.ownLevel, now);
        return rulesOf(id);
    });
    // «Restablecer a lo recomendado»: vuelve a lo de fábrica. Devuelve cuántas filas quitó
    const rulesErase = (personId) => db.prepare('DELETE FROM ec_person_priority_rules WHERE person_id = ?').run(pid(personId)).changes;

    // «Volver a automático»: quita la fila de ese renglón. Devuelve cuántas quitó
    const clear = (personId, key) => (validKey(key) ? db.prepare('DELETE FROM ec_person_priority_marks WHERE person_id = ? AND ref_key = ?').run(pid(personId), key).changes : 0);
    // ---------- avisos de lo urgente: lo que ya se mandó ----------
    // Los tipos de aviso ya mandados ese día local (['summary', 'alert'] o menos)
    const urgentSlots = (personId, day) => (pid(personId) && DAY_RE.test(String(day)) ? db.prepare('SELECT slot FROM ec_person_urgent_push WHERE person_id = ? AND day = ?').all(pid(personId), String(day)).map((r) => r.slot) : []);
    // Apunta que ese aviso ya salió. true = lo apuntó ahora (es el primero: se puede mandar); false = ya estaba apuntado o algo no es válido (NO se manda). Se apunta ANTES de mandar: un fallo nunca repite el aviso
    const urgentClaim = (personId, day, slot) => {
        const id = pid(personId);
        if (!id || !DAY_RE.test(String(day)) || !URGENT_SLOTS.includes(slot)) return false;
        return db.prepare('INSERT OR IGNORE INTO ec_person_urgent_push (person_id, day, slot, sent_at) VALUES (?, ?, ?, ?)').run(id, String(day), slot, nowIso()).changes === 1;
    };
    const urgentPrune = (keepDays) => db.prepare('DELETE FROM ec_person_urgent_push WHERE day < ?').run(new Date(Date.now() - (Number(keepDays) || 14) * 86400000).toISOString().slice(0, 10)).changes;
    const urgentErase = (personId) => db.prepare('DELETE FROM ec_person_urgent_push WHERE person_id = ?').run(pid(personId)).changes;

    // «Borrar mis datos» y la cuenta: todo lo suyo
    const erase = (personId) => db.prepare('DELETE FROM ec_person_priority_marks WHERE person_id = ?').run(pid(personId)).changes + rulesErase(personId) + urgentErase(personId); // las marcas del «⋮», sus tres reglas de Mi perfil y el registro de avisos de lo urgente
    // Lo que se descarga: SOLO lo suyo (la llave y el nivel; sin nombres ni montos)
    const exportAll = (personId) => {
        const o = rulesOf(personId);
        return { priorityMarks: Object.entries(list(personId)).map(([key, level]) => ({ key, level })), priorityRules: { ...o.rules, custom: o.custom }, urgentNoticesSent: db.prepare('SELECT day, slot, sent_at AS sentAt FROM ec_person_urgent_push WHERE person_id = ? ORDER BY day, slot').all(pid(personId)) };
    };
    // Al borrar la cuenta de la persona se borra con ella, en la MISMA transacción
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson((personId) => erase(personId));
    return { list, set, clear, erase, exportAll, validKey, validLevel, LEVELS, MAX_MARKS, rulesOf, rulesRead, rulesSave, rulesErase, RULE_DEFAULTS, RULE_OPTIONS, urgentSlots, urgentClaim, urgentPrune, urgentErase };
};
module.exports.LEVELS = LEVELS;
module.exports.KEY_RE = KEY_RE;
module.exports.MAX_MARKS = MAX_MARKS;
module.exports.RULE_DEFAULTS = RULE_DEFAULTS;
module.exports.RULE_OPTIONS = RULE_OPTIONS;
