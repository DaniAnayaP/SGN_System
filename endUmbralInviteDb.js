'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · INVITAR A UN AMIGO (Daniel, 2026-12-29: «gana un servicio gratis, por periodo de 1 mes... en el que él escoja»).
//   umbral_invite_codes  el enlace de cada persona (un código al azar; no es su número ni su celular)
//   umbral_invites       quién llegó con el enlace de quién. Solo cuentas NUEVAS y una sola vez por persona. Quien invita ve CUÁNTOS, nunca quiénes.
//   umbral_gifts         los meses gratis ganados y en qué servicio se usaron
//   umbral_invite_cards  la TARJETA-REGALO de cada envío (Daniel, 2026-12-29: «algo sorprendente»): tema, mensaje y la imagen que se ve en el chat. La liga /i/CÓDIGO-variante
//                        enseña esa tarjeta a quien tenga la liga (por eso la foto es opcional y nace apagada). La imagen la dibuja el celular de quien invita.
// El amigo «empieza» cuando activa su primer servicio (su prueba, un contrato o «Empezar» en la bienvenida). Se revisa al pedirlo (sin relojes ni ganchos).
// Tope: GIFTS_PER_YEAR meses ganados en los últimos 365 días. El mes gratis NO gasta la prueba del servicio y no se cambia por dinero. SGN no guarda tarjetas ni mueve dinero.
// Todo son capturas de las personas: se borra con ellas y con el Reinicio del Sistema.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const { cleanJpeg } = require('./endChecadorPhotoDb'); // revisa que sea JPEG de la medida pedida y le quita los datos de cámara

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I/L: se puede dictar
const CODE_LEN = 8;
const GIFT_DAYS = 30;
const GIFTS_PER_YEAR = 12;
const DAY_MS = 86400000;
const NO_GIFT = ['storage']; // «Espacio propio» solo vale contratado: no se regala
const CARD_SIDE = 1080; // la tarjeta es cuadrada
const CARD_MAX_BYTES = 260 * 1024;
const CARDS_PER_PERSON = 12;
const MSG_MAX = 80;
const GOALS = ['all', 'finance', 'checador', 'invoices', 'notes'];
const PREFIX = 'data:image/jpeg;base64,';
const cleanMessage = (raw) => Array.from(String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, MSG_MAX).join('').trim();
function readCard(dataUrl) {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PREFIX) || dataUrl.length > PREFIX.length + Math.ceil(CARD_MAX_BYTES / 3) * 4) return null;
    const b64 = dataUrl.slice(PREFIX.length);
    if (b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
    const buf = Buffer.from(b64, 'base64');
    return buf.length > CARD_MAX_BYTES ? null : cleanJpeg(buf, { min: CARD_SIDE, max: CARD_SIDE });
}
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
        CREATE TABLE IF NOT EXISTS umbral_invite_cards (
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            variant    TEXT NOT NULL,
            goal       TEXT NOT NULL DEFAULT 'all',
            lang       TEXT NOT NULL DEFAULT 'es',
            message    TEXT NOT NULL DEFAULT '',
            with_photo INTEGER NOT NULL DEFAULT 0,
            image      BLOB,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (person_id, variant)
        );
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

    // ---- la tarjeta-regalo ----
    function saveCard(personId, body) {
        const b = body || {};
        const variant = String(b.variant || '');
        if (!/^[a-z0-9]{6}$/.test(variant)) return { error: 'BAD_CARD' };
        const image = readCard(b.image);
        if (!image) return { error: 'BAD_IMAGE' };
        const code = codeFor(personId);
        if (!code) return { error: 'BAD_CARD' };
        const goal = GOALS.includes(b.goal) ? b.goal : 'all';
        db.prepare(`INSERT INTO umbral_invite_cards (person_id, variant, goal, lang, message, with_photo, image, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(person_id, variant) DO UPDATE SET goal = excluded.goal, lang = excluded.lang, message = excluded.message, with_photo = excluded.with_photo, image = excluded.image, updated_at = excluded.updated_at`)
            .run(personId, variant, goal, b.lang === 'en' ? 'en' : 'es', cleanMessage(b.message), b.photo ? 1 : 0, image, new Date().toISOString());
        db.prepare('DELETE FROM umbral_invite_cards WHERE person_id = ? AND variant NOT IN (SELECT variant FROM umbral_invite_cards WHERE person_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT ?)').run(personId, personId, CARDS_PER_PERSON);
        return { ok: true, link: `${code}-${variant}` };
    }
    // «CÓDIGO» o «CÓDIGO-variante»
    function parseLink(raw) {
        const m = /^([A-Za-z0-9]{8})(?:-([a-z0-9]{6}))?$/.exec(String(raw == null ? '' : raw));
        const code = m ? cleanCode(m[1]) : '';
        return code ? { code, variant: m[2] || '' } : null;
    }
    const cardRow = (code, variant) => (variant ? db.prepare('SELECT k.person_id, k.goal, k.lang, k.message, k.with_photo, k.image FROM umbral_invite_cards k JOIN umbral_invite_codes c ON c.person_id = k.person_id WHERE c.code = ? AND k.variant = ?').get(code, variant) : null);
    // Lo que enseña la liga: el nombre corto de quien invita y lo de SU tarjeta. Sin tarjeta guardada (no alcanzó a subir o ya se recortó) la invitación sirve igual.
    function gift(raw) {
        const at = parseLink(raw);
        const who = at ? peek(at.code) : null;
        if (!who) return null;
        const card = cardRow(at.code, at.variant);
        return { code: at.code, variant: at.variant, name: who.name, goal: card ? card.goal : 'all', lang: card && card.lang === 'en' ? 'en' : 'es', message: card ? card.message : '', hasImage: !!imageOf(card) };
    }
    // Con foto: si la persona ya quitó su foto de perfil, esa tarjeta deja de enseñarse
    function imageOf(card) {
        if (!card || !card.image) return null;
        if (card.with_photo && !(endPersons && endPersons.getPhoto && endPersons.getPhoto(card.person_id))) return null;
        return card.image;
    }
    function cardImage(raw) {
        const at = parseLink(raw);
        return at && peek(at.code) ? imageOf(cardRow(at.code, at.variant)) : null;
    }

    const deleteAllOf = (personId) => {
        db.prepare('DELETE FROM umbral_invite_cards WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM umbral_gifts WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM umbral_invites WHERE inviter_id = ? OR invited_id = ?').run(personId, personId);
        db.prepare('DELETE FROM umbral_invite_codes WHERE person_id = ?').run(personId);
    };
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAllOf);

    return { codeFor, peek, link, markChosen, invitedBy, settle, available, eligible, summaryFor, redeem, saveCard, gift, cardImage, deleteAllOf, GIFT_DAYS, GIFTS_PER_YEAR };
};
Object.assign(module.exports, { cleanCode, cleanMessage, CARD_SIDE, CARD_MAX_BYTES });
