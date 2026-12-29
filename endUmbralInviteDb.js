'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · INVITAR A UN AMIGO (Daniel, 2026-12-29: «gana un servicio gratis, por periodo de 1 mes... en el que él escoja»).
//   umbral_invite_codes  el enlace de cada persona (un código al azar; no es su número ni su celular)
//   umbral_invites       quién llegó con el enlace de quién. Solo cuentas NUEVAS y una sola vez por persona. Quien invita ve CUÁNTOS, nunca quiénes.
//   umbral_gifts         los meses gratis ganados y en qué servicio se usaron
// El amigo «empieza» cuando activa su primer servicio (su prueba, un contrato o «Empezar» en la bienvenida). Se revisa al pedirlo (sin relojes ni ganchos).
// Tope: GIFTS_PER_YEAR meses ganados en los últimos 365 días. El mes gratis NO gasta la prueba del servicio y no se cambia por dinero. SGN no guarda tarjetas ni mueve dinero.
// Todo son capturas de las personas: se borra con ellas y con el Reinicio del Sistema.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I/L: se puede dictar
const CODE_LEN = 8;
const GIFT_DAYS = 30;
const GIFTS_PER_YEAR = 12;
const DAY_MS = 86400000;
const NO_GIFT = ['storage']; // «Espacio propio» solo vale contratado: no se regala
const nowIso = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const cleanCode = (raw) => { const s = String(raw == null ? '' : raw).trim().toUpperCase(); return s.length === CODE_LEN && [...s].every((c) => ALPHABET.includes(c)) ? s : ''; };

module.exports = function createEndUmbralInviteDb(db, { endPersons, endUmbral } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_invite_codes (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            code       TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS umbral_invites (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            inviter_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            invited_id INTEGER NOT NULL UNIQUE REFERENCES ec_persons(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            chosen     TEXT NOT NULL DEFAULT '',
            started_at TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_invites_inviter ON umbral_invites (inviter_id);
        CREATE TABLE IF NOT EXISTS umbral_gifts (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            invite_id INTEGER NOT NULL UNIQUE,
            earned_at TEXT NOT NULL,
            used_at   TEXT NOT NULL DEFAULT '',
            service   TEXT NOT NULL DEFAULT '',
            until_at  TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_gifts_person ON umbral_gifts (person_id, used_at);
    `);
    const personOk = db.prepare('SELECT id, name, nickname, is_demo FROM ec_persons WHERE id = ?');

    function codeFor(personId) {
        const had = db.prepare('SELECT code FROM umbral_invite_codes WHERE person_id = ?').get(personId);
        if (had) return had.code;
        for (let tries = 0; tries < 6; tries += 1) {
            const code = Array.from({ length: CODE_LEN }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
            const done = db.prepare('INSERT OR IGNORE INTO umbral_invite_codes (person_id, code, created_at) VALUES (?, ?, ?)').run(personId, code, nowIso());
            if (done.changes) return code;
            const now = db.prepare('SELECT code FROM umbral_invite_codes WHERE person_id = ?').get(personId);
            if (now) return now.code;
        }
        return '';
    }
    // De quién es un enlace (para «Ana te invita»): solo su apodo o su primer nombre
    function peek(raw) {
        const code = cleanCode(raw);
        if (!code) return null;
        const row = db.prepare('SELECT p.name, p.nickname FROM umbral_invite_codes c JOIN ec_persons p ON p.id = c.person_id WHERE c.code = ? AND p.is_demo = 0').get(code);
        if (!row) return null;
        return { name: String(row.nickname || row.name || '').trim().split(/\s+/)[0] || '' };
    }
    // Solo al CREAR la cuenta: deja anotado de quién era el enlace
    function link(invitedId, raw) {
        const code = cleanCode(raw);
        if (!code) return false;
        const owner = db.prepare('SELECT person_id FROM umbral_invite_codes WHERE code = ?').get(code);
        if (!owner || owner.person_id === invitedId) return false;
        const a = personOk.get(owner.person_id); const b = personOk.get(invitedId);
        if (!a || !b || a.is_demo || b.is_demo) return false;
        return db.prepare('INSERT OR IGNORE INTO umbral_invites (inviter_id, invited_id, created_at) VALUES (?, ?, ?)').run(owner.person_id, invitedId, nowIso()).changes > 0;
    }
    // La invitada tocó «Empezar» en la bienvenida
    const markChosen = (invitedId, service) => db.prepare("UPDATE umbral_invites SET chosen = ? WHERE invited_id = ? AND chosen = ''").run(String(service), invitedId).changes > 0;
    const invitedBy = (invitedId) => !!db.prepare('SELECT 1 FROM umbral_invites WHERE invited_id = ?').get(invitedId);

    const hasUsed = db.prepare("SELECT 1 FROM umbral_service_access WHERE person_id = ? AND (trial_started_at != '' OR contracted_until != '') LIMIT 1");
    // Marca a quienes ya empezaron y entrega el mes que corresponde (con el tope del año)
    const settle = db.transaction((inviterId, nowMs = Date.now()) => {
        const waiting = db.prepare("SELECT id, invited_id, chosen FROM umbral_invites WHERE inviter_id = ? AND started_at = ''").all(inviterId);
        for (const w of waiting) {
            if (!w.chosen && !hasUsed.get(w.invited_id)) continue;
            db.prepare('UPDATE umbral_invites SET started_at = ? WHERE id = ?').run(nowIso(nowMs), w.id);
            const year = db.prepare('SELECT COUNT(*) AS n FROM umbral_gifts WHERE person_id = ? AND earned_at >= ?').get(inviterId, nowIso(nowMs - 365 * DAY_MS)).n;
            if (year < GIFTS_PER_YEAR) db.prepare('INSERT OR IGNORE INTO umbral_gifts (person_id, invite_id, earned_at) VALUES (?, ?, ?)').run(inviterId, w.id, nowIso(nowMs));
        }
    });
    function available(personId, nowMs = Date.now()) {
        settle(personId, nowMs);
        return db.prepare("SELECT COUNT(*) AS n, MIN(earned_at) AS since FROM umbral_gifts WHERE person_id = ? AND used_at = ''").get(personId);
    }
    // Los servicios donde se puede usar un mes: abiertos, no cerrados y que no sean ya «para todos»
    const eligible = (personId) => endUmbral.SERVICES.filter((s) => !NO_GIFT.includes(s)).map((s) => endUmbral.accessFor(personId, s))
        .filter((a) => a.ready && a.state !== 'closed' && a.state !== 'open_all');

    function summaryFor(personId, nowMs = Date.now()) {
        settle(personId, nowMs);
        const counts = db.prepare("SELECT COUNT(*) AS all_, SUM(started_at != '') AS started FROM umbral_invites WHERE inviter_id = ?").get(personId);
        const gifts = db.prepare('SELECT earned_at, used_at, service, until_at FROM umbral_gifts WHERE person_id = ? ORDER BY id DESC LIMIT 24').all(personId);
        return {
            code: codeFor(personId), joined: counts.all_ || 0, started: counts.started || 0, available: gifts.filter((g) => !g.used_at).length,
            days: GIFT_DAYS, cap: GIFTS_PER_YEAR, trialDays: endUmbral.getSettings('finance').trialDays,
            gifts: gifts.map((g) => ({ earnedAt: g.earned_at, usedAt: g.used_at, service: g.service, until: g.until_at })),
        };
    }
    // Usar UN mes en el servicio que la persona escoge
    const redeem = db.transaction((personId, service, nowMs = Date.now()) => {
        settle(personId, nowMs);
        const gift = db.prepare("SELECT id FROM umbral_gifts WHERE person_id = ? AND used_at = '' ORDER BY id LIMIT 1").get(personId);
        if (!gift) return { error: 'NO_GIFT' };
        if (!eligible(personId).some((a) => a.service === service)) return { error: 'NOT_ELIGIBLE' };
        const until = endUmbral.giveDays(personId, service, GIFT_DAYS, nowMs);
        if (!until) return { error: 'NOT_ELIGIBLE' };
        db.prepare("UPDATE umbral_gifts SET used_at = ?, service = ?, until_at = ? WHERE id = ? AND used_at = ''").run(nowIso(nowMs), service, until, gift.id);
        return { ok: true, service, until };
    });

    const deleteAllOf = (personId) => {
        db.prepare('DELETE FROM umbral_gifts WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM umbral_invites WHERE inviter_id = ? OR invited_id = ?').run(personId, personId);
        db.prepare('DELETE FROM umbral_invite_codes WHERE person_id = ?').run(personId);
    };
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAllOf);

    return { codeFor, peek, link, markChosen, invitedBy, settle, available, eligible, summaryFor, redeem, deleteAllOf, GIFT_DAYS, GIFTS_PER_YEAR };
};
module.exports.cleanCode = cleanCode;
