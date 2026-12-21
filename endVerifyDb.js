'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · VERIFICACIÓN DEL CELULAR (Daniel, 2026-12-12): las tablas y el acceso a ellas. db.js lo carga con UNA línea y exporta `endVerify`. Reglas puras: endVerify.js.
//   ec_verify_phones  qué celular verificó cada persona (y cuándo). La verificación VALE SOLO para ese número: si el celular de la cuenta cambia, deja de valer sola (no hace falta borrar nada).
//   ec_verify_codes   los códigos pedidos: solo su HMAC (nunca el código), la sal, el celular al que se mandó, los intentos y cómo terminó. Al usarse, cerrarse o vencer, el HMAC se borra.
//   ec_verify_sends   cada envío pedido, para los límites (por celular, por persona y general por día). Guarda la huella del celular (HMAC), NO el número, y no tiene texto del mensaje.
// El interruptor global «Verificación del celular» vive en system_state (apagado por omisión: sin fila = apagado). Migración: las tablas nacen vacías, así que TODAS las personas empiezan como no verificadas.
// ---------------------------------------------------------------------------
const ev = require('./endVerify');

const SWITCH_KEY = 'mi_verify_enabled';

module.exports = function createEndVerifyDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_verify_phones (
            person_id   INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            phone       TEXT NOT NULL,
            verified_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_verify_codes (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            purpose    TEXT NOT NULL,
            phone      TEXT NOT NULL,
            nonce      TEXT NOT NULL,
            code_hash  TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            attempts   INTEGER NOT NULL DEFAULT 0,
            used_at    TEXT,
            closed_at  TEXT,
            closed_why TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_verify_codes_person ON ec_verify_codes(person_id, purpose, id);
        CREATE TABLE IF NOT EXISTS ec_verify_sends (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            phone_key  TEXT NOT NULL,
            person_id  INTEGER,
            purpose    TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_verify_sends_phone ON ec_verify_sends(phone_key, purpose, created_at);
        CREATE INDEX IF NOT EXISTS idx_ec_verify_sends_person ON ec_verify_sends(person_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_ec_verify_sends_when ON ec_verify_sends(created_at);
    `);
    const nowIso = () => new Date().toISOString();
    const isoAgo = (ms) => new Date(Date.now() - ms).toISOString();

    // ---- el interruptor global (sin fila = apagado) ----
    const readSetting = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const isEnabled = () => readSetting(SWITCH_KEY) === '1';
    function setEnabled(on) {
        db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(SWITCH_KEY, on ? '1' : '0');
        return isEnabled();
    }

    // ---- celulares verificados: valen solo para el número que se verificó ----
    const getVerified = (person) => {
        if (!person) return null;
        const r = db.prepare('SELECT phone, verified_at FROM ec_verify_phones WHERE person_id = ?').get(person.id);
        return r && r.phone === person.phone ? { phone: r.phone, verifiedAt: r.verified_at } : null;
    };
    const isPhoneVerified = (person) => !!getVerified(person);
    function markVerified(personId, phone) {
        db.prepare('INSERT INTO ec_verify_phones (person_id, phone, verified_at) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET phone = excluded.phone, verified_at = excluded.verified_at').run(personId, phone, nowIso());
    }
    const unverify = (personId) => db.prepare('DELETE FROM ec_verify_phones WHERE person_id = ?').run(personId).changes;

    // ---- límites de envío ----
    const recordSend = (phoneKey, personId, purpose) => db.prepare('INSERT INTO ec_verify_sends (phone_key, person_id, purpose, created_at) VALUES (?, ?, ?, ?)').run(phoneKey, personId || null, purpose, nowIso());
    function sendStats(phoneKey, personId, purpose) {
        const hour = isoAgo(3600000); const day = isoAgo(86400000);
        const last = db.prepare('SELECT created_at FROM ec_verify_sends WHERE phone_key = ? AND purpose = ? ORDER BY id DESC LIMIT 1').get(phoneKey, purpose);
        return {
            lastAtMs: last ? Date.parse(last.created_at) : 0,
            phoneHour: db.prepare('SELECT COUNT(*) AS n FROM ec_verify_sends WHERE phone_key = ? AND created_at >= ?').get(phoneKey, hour).n,
            personHour: personId ? db.prepare('SELECT COUNT(*) AS n FROM ec_verify_sends WHERE person_id = ? AND created_at >= ?').get(personId, hour).n : 0,
            globalDay: db.prepare('SELECT COUNT(*) AS n FROM ec_verify_sends WHERE created_at >= ?').get(day).n,
        };
    }

    // ---- códigos ----
    const mapCode = (r) => (r ? { id: r.id, personId: r.person_id, purpose: r.purpose, phone: r.phone, nonce: r.nonce, codeHash: r.code_hash, createdAt: r.created_at, expiresAt: r.expires_at, attempts: r.attempts } : null);
    // Un código vigente por persona y propósito: el anterior (si lo había) se cierra y pierde su HMAC
    const issueCode = db.transaction((personId, purpose, phone, nonce, codeHash) => {
        db.prepare("UPDATE ec_verify_codes SET closed_at = ?, closed_why = 'replaced', code_hash = '' WHERE person_id = ? AND purpose = ? AND used_at IS NULL AND closed_at IS NULL").run(nowIso(), personId, purpose);
        const id = db.prepare('INSERT INTO ec_verify_codes (person_id, purpose, phone, nonce, code_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(personId, purpose, phone, nonce, codeHash, nowIso(), new Date(Date.now() + ev.CODE_TTL_MS).toISOString()).lastInsertRowid;
        return mapCode(db.prepare('SELECT * FROM ec_verify_codes WHERE id = ?').get(id));
    });
    const getLiveCode = (personId, purpose) => mapCode(db.prepare("SELECT * FROM ec_verify_codes WHERE person_id = ? AND purpose = ? AND used_at IS NULL AND closed_at IS NULL AND code_hash <> '' AND expires_at > ? ORDER BY id DESC LIMIT 1").get(personId, purpose, nowIso()));
    // Un intento fallido: se cuenta y, al llegar al tope, el código se cierra (hay que pedir otro)
    const registerAttempt = db.transaction((codeId) => {
        db.prepare('UPDATE ec_verify_codes SET attempts = attempts + 1 WHERE id = ? AND used_at IS NULL AND closed_at IS NULL').run(codeId);
        const row = db.prepare('SELECT attempts FROM ec_verify_codes WHERE id = ?').get(codeId);
        if (row && row.attempts >= ev.MAX_ATTEMPTS) db.prepare("UPDATE ec_verify_codes SET closed_at = ?, closed_why = 'attempts', code_hash = '' WHERE id = ? AND used_at IS NULL AND closed_at IS NULL").run(nowIso(), codeId);
        return row ? Math.max(0, ev.MAX_ATTEMPTS - row.attempts) : 0;
    });
    // Usar el código: UNA sola vez (el UPDATE solo pega si sigue vigente)
    const consumeCode = (codeId) => db.prepare("UPDATE ec_verify_codes SET used_at = ?, code_hash = '' WHERE id = ? AND used_at IS NULL AND closed_at IS NULL AND expires_at > ?").run(nowIso(), codeId, nowIso()).changes === 1;
    const closeCode = (codeId, why) => db.prepare("UPDATE ec_verify_codes SET closed_at = ?, closed_why = ?, code_hash = '' WHERE id = ? AND used_at IS NULL AND closed_at IS NULL").run(nowIso(), String(why || ''), codeId);

    // Recuperar el PIN con un código: se guarda el PIN nuevo, se cierran TODAS las sesiones de la persona (las suyas y las que /mi abrió hacia negocios) y se limpia su bloqueo por intentos.
    // El PIN temporal que dio soporte (Pulido) NO se toca: sigue su propio camino.
    const setPinByCode = db.transaction((personId, pinHash) => {
        db.prepare('UPDATE ec_persons SET pin_hash = ?, must_change_pin = 0, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?').run(pinHash, nowIso(), personId);
        endPersons.deleteAllSessions(personId);
        endPersons.revokeBusinessSessions(personId);
        db.prepare("UPDATE ec_verify_codes SET closed_at = ?, closed_why = 'pin_reset', code_hash = '' WHERE person_id = ? AND purpose = 'reset-pin' AND used_at IS NULL AND closed_at IS NULL").run(nowIso(), personId);
    });

    // Totales ANÓNIMOS para la pantalla del equipo de SGN: solo números (nunca quién ni qué celular)
    function totals() {
        const day = isoAgo(86400000); const month = isoAgo(30 * 86400000);
        const n = (sql, ...args) => db.prepare(sql).get(...args).n;
        return {
            people: n('SELECT COUNT(*) AS n FROM ec_persons WHERE is_demo = 0'), // (las personas DEMO de Umbral no cuentan)
            verified: n('SELECT COUNT(*) AS n FROM ec_verify_phones v JOIN ec_persons p ON p.id = v.person_id WHERE v.phone = p.phone AND p.is_demo = 0'),
            sentDay: n('SELECT COUNT(*) AS n FROM ec_verify_sends WHERE created_at >= ?', day),
            sentMonth: n('SELECT COUNT(*) AS n FROM ec_verify_sends WHERE created_at >= ?', month),
        };
    }
    // Lo viejo se borra (cada hora y al arrancar): códigos de hace más de un día y envíos de hace más de 35 días (el mes que se cuenta arriba)
    function purge() {
        db.prepare("UPDATE ec_verify_codes SET code_hash = '' WHERE code_hash <> '' AND expires_at <= ?").run(nowIso());
        db.prepare('DELETE FROM ec_verify_codes WHERE created_at < ?').run(isoAgo(86400000));
        db.prepare('DELETE FROM ec_verify_sends WHERE created_at < ?').run(isoAgo(35 * 86400000));
    }
    // Borrar la cuenta de la persona se lleva sus verificaciones, sus códigos y sus envíos en la MISMA transacción
    endPersons.onDeletePerson((personId) => {
        db.prepare('DELETE FROM ec_verify_codes WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_verify_phones WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_verify_sends WHERE person_id = ?').run(personId);
    });
    purge();
    return {
        isEnabled, setEnabled, getVerified, isPhoneVerified, markVerified, unverify, recordSend, sendStats, issueCode, getLiveCode, registerAttempt, consumeCode, closeCode, setPinByCode, totals, purge,
    };
};
module.exports.SWITCH_KEY = SWITCH_KEY;
