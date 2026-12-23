'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN · pieza 4 (2026-12-21): «DE MI NEGOCIO». La liga entre una PERSONA de Umbral (App 2) y su cuenta de EMPLEADO en un negocio (Web / App 1).
// db.js lo carga con UNA línea y lo cuelga de `endTrain.biz` y de `training.umbral` (así las rutas del negocio y las de la persona lo comparten sin tocar sus listas de dependencias).
//
//   ec_train_biz_codes        el CÓDIGO de un solo uso que genera el empleado desde SU sesión (15 minutos). Solo se guarda su HUELLA (sha256), nunca el código. Un código nuevo anula el anterior.
//   ec_person_link_codes      «MI CÓDIGO» (Daniel, 2026-12-23): el código de la PERSONA que cambia cada minuto (solo su huella). El anterior sigue valiendo un minuto más, por si cambia mientras lo escriben.
//   ec_person_link_requests   el negocio leyó ese código: queda una SOLICITUD que la persona acepta o no. Sin su «Acepto» no se liga ni se comparte nada.
//   ec_person_employee_links  la liga ya hecha: persona ↔ (negocio, usuario). Un usuario del negocio solo puede estar ligado a UNA persona; una persona puede ligar varios negocios (uno por negocio).
//                             `consent_at` = cuándo la persona aceptó el aviso de qué se comparte.
//
// Reglas de privacidad (decisiones de Daniel, 2026-12-21):
//   · Nunca se liga por celular ni por correo: solo con el código, que el empleado da a quien él quiere.
//   · El negocio SOLO sabe que su empleado ligó su Umbral y desde cuándo; nunca quién es la persona, ni su biblioteca, ni sus planes, ni sus certificados.
//   · La persona ve SOLO lo que su negocio le asignó a ella (el mismo «Mis capacitaciones» de la Web y la App 1). Cualquiera de los dos lados puede quitar la liga.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const CODE_TTL_MS = 15 * 60 * 1000;
const CODES_PER_HOUR = 10; // cuántos códigos puede pedir un mismo empleado por hora (frena el abuso)
const MAX_LINKS_PER_PERSON = 5;
const MY_CODE_SECONDS = 60; // cada cuánto cambia «Mi código»
const MY_CODE_GRACE_SECONDS = 60; // lo que todavía vale el anterior
const REQUEST_TTL_MS = 24 * 60 * 60 * 1000; // lo que espera una solicitud a que la persona conteste
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin I, L, O, 0 ni 1: no se confunden al dictarlos
const CODE_LEN = 8;

const nowIso = () => new Date().toISOString();
// «abcd-efgh», «ABCD EFGH» o «ABCDEFGH» → «ABCDEFGH»; cualquier otra cosa → ''
const normalizeCode = (raw) => {
    const s = typeof raw === 'string' ? raw.toUpperCase().replace(/[\s-]+/g, '') : '';
    return s.length === CODE_LEN && [...s].every((ch) => ALPHABET.includes(ch)) ? s : '';
};
const hashOf = (norm) => crypto.createHash('sha256').update(`train-biz:${norm}`).digest('hex');
const showCode = (norm) => `${norm.slice(0, 4)}-${norm.slice(4)}`;
const newCode = () => { let s = ''; for (let i = 0; i < CODE_LEN; i += 1) s += ALPHABET[crypto.randomInt(ALPHABET.length)]; return s; };

module.exports = function createEndTrainBiz(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_train_biz_codes (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            code_hash  TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            used_at    TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_biz_codes_user ON ec_train_biz_codes(user_id, created_at);
        CREATE TABLE IF NOT EXISTS ec_person_employee_links (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            user_id    INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            linked_at  TEXT NOT NULL,
            consent_at TEXT NOT NULL,
            UNIQUE (person_id, client_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_employee_links_person ON ec_person_employee_links(person_id);
        CREATE TABLE IF NOT EXISTS ec_person_link_codes (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            code_hash  TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL,
            expires_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_link_codes_person ON ec_person_link_codes(person_id);
        CREATE TABLE IF NOT EXISTS ec_person_link_requests (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            requested_by INTEGER NOT NULL DEFAULT 0,
            status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
            created_at   TEXT NOT NULL,
            expires_at   TEXT NOT NULL,
            decided_at   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_link_requests_person ON ec_person_link_requests(person_id, status);
        CREATE INDEX IF NOT EXISTS idx_ec_person_link_requests_user ON ec_person_link_requests(user_id, id);
    `);

    // El usuario del negocio de un código (activo, de una compañía). null si ya no existe o está dado de baja.
    const userRow = (userId) => db.prepare('SELECT u.id, u.name, u.client_id AS clientId, u.is_client_admin AS isClientAdmin, u.is_test_account AS isTest, c.company_name AS business FROM users u JOIN clients c ON c.id = u.client_id WHERE u.id = ? AND u.active = 1').get(Number(userId) || 0) || null;
    const asUser = (r) => (r ? { id: r.id, name: r.name || '', clientId: r.clientId, isClientAdmin: !!r.isClientAdmin, isTest: !!r.isTest, business: r.business || '' } : null);

    // ---- del lado del NEGOCIO (el empleado, desde su sesión) ----
    // Solo dice si hay liga y desde cuándo: NUNCA con quién.
    const linkOfUser = (userId) => { const r = db.prepare('SELECT linked_at AS linkedAt FROM ec_person_employee_links WHERE user_id = ?').get(Number(userId) || 0); return r ? { linkedAt: r.linkedAt } : null; };
    function createCode(userId, clientId) {
        const uid = Number(userId) || 0;
        if (linkOfUser(uid)) return { error: 'ALREADY_LINKED' };
        const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_train_biz_codes WHERE user_id = ? AND created_at >= ?').get(uid, hourAgo).n >= CODES_PER_HOUR) return { error: 'CODE_RATE' };
        db.prepare('DELETE FROM ec_train_biz_codes WHERE created_at < ?').run(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()); // limpieza
        db.prepare('UPDATE ec_train_biz_codes SET used_at = ? WHERE user_id = ? AND used_at IS NULL').run(nowIso(), uid); // el código nuevo anula el anterior
        const norm = newCode();
        const created = nowIso(); const expires = new Date(Date.now() + CODE_TTL_MS).toISOString();
        db.prepare('INSERT INTO ec_train_biz_codes (user_id, client_id, code_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(uid, Number(clientId) || 0, hashOf(norm), created, expires);
        return { ok: true, code: showCode(norm), expiresAt: expires };
    }
    const unlinkByUser = (userId) => db.prepare('DELETE FROM ec_person_employee_links WHERE user_id = ?').run(Number(userId) || 0).changes;

    // ---- del lado de la PERSONA ----
    // ¿Vale este código? (sin gastarlo). Siempre el mismo «no» para código mal escrito, vencido, usado o de alguien que ya no está: quien adivina no aprende nada.
    function peek(code) {
        const norm = normalizeCode(code); if (!norm) return null;
        const r = db.prepare('SELECT id, user_id, client_id, expires_at FROM ec_train_biz_codes WHERE code_hash = ? AND used_at IS NULL').get(hashOf(norm));
        if (!r || r.expires_at <= nowIso()) return null;
        const u = asUser(userRow(r.user_id)); if (!u || u.clientId !== r.client_id) return null;
        if (linkOfUser(u.id)) return null;
        return { codeId: r.id, user: u };
    }
    const countLinks = (personId) => db.prepare('SELECT COUNT(*) AS n FROM ec_person_employee_links WHERE person_id = ?').get(Number(personId) || 0).n;
    // Gasta el código y crea la liga (una sola transacción: dos personas con el mismo código no pueden ligar las dos)
    function consume(personId, code) {
        const pidv = Number(personId) || 0;
        let out = { error: 'CODE_INVALID' };
        db.transaction(() => {
            const hit = peek(code); if (!hit) return;
            if (countLinks(pidv) >= MAX_LINKS_PER_PERSON) { out = { error: 'TOO_MANY_LINKS' }; return; }
            if (db.prepare('SELECT 1 FROM ec_person_employee_links WHERE person_id = ? AND client_id = ?').get(pidv, hit.user.clientId)) { out = { error: 'ALREADY_LINKED_HERE' }; return; }
            const at = nowIso();
            db.prepare('UPDATE ec_train_biz_codes SET used_at = ? WHERE id = ?').run(at, hit.codeId);
            const id = db.prepare('INSERT INTO ec_person_employee_links (person_id, client_id, user_id, linked_at, consent_at) VALUES (?, ?, ?, ?, ?)').run(pidv, hit.user.clientId, hit.user.id, at, at).lastInsertRowid;
            out = { ok: true, id, business: hit.user.business };
        })();
        return out;
    }
    // Sus ligas, cada una con el nombre del negocio y el usuario (para pedir su «Mis capacitaciones»); `userId` nunca sale hacia la App
    const rowsOf = (personId) => db.prepare('SELECT l.id, l.client_id AS clientId, l.user_id AS userId, l.linked_at AS linkedAt, c.company_name AS business FROM ec_person_employee_links l JOIN clients c ON c.id = l.client_id WHERE l.person_id = ? ORDER BY l.id').all(Number(personId) || 0);
    const linkOf = (personId, linkId) => db.prepare('SELECT l.id, l.client_id AS clientId, l.user_id AS userId, l.linked_at AS linkedAt, c.company_name AS business FROM ec_person_employee_links l JOIN clients c ON c.id = l.client_id WHERE l.person_id = ? AND l.id = ?').get(Number(personId) || 0, Number(linkId) || 0) || null;
    const unlinkByPerson = (personId, linkId) => db.prepare('DELETE FROM ec_person_employee_links WHERE person_id = ? AND id = ?').run(Number(personId) || 0, Number(linkId) || 0).changes > 0;
    // El usuario del negocio de una liga (con su compañía y si es de pruebas), para pedirle a la lógica de Capacitación del negocio SU «Mis capacitaciones»
    const employeeOf = (userId) => asUser(userRow(userId));

    // ---------- «MI CÓDIGO»: la persona enseña el suyo, el negocio lo lee y ella acepta ----------
    const after = (ms) => new Date(Date.now() + ms).toISOString();
    // Un código nuevo. Se conserva solo el anterior (hasta que venza): así, a lo más, valen dos a la vez
    function issueCode(personId) {
        const pidv = Number(personId) || 0;
        const norm = newCode();
        db.transaction(() => {
            db.prepare('DELETE FROM ec_person_link_codes WHERE expires_at <= ?').run(nowIso());
            db.prepare('DELETE FROM ec_person_link_codes WHERE person_id = ? AND id NOT IN (SELECT id FROM ec_person_link_codes WHERE person_id = ? ORDER BY id DESC LIMIT 1)').run(pidv, pidv);
            db.prepare('INSERT INTO ec_person_link_codes (person_id, code_hash, created_at, expires_at) VALUES (?, ?, ?, ?)').run(pidv, hashOf(norm), nowIso(), after((MY_CODE_SECONDS + MY_CODE_GRACE_SECONDS) * 1000));
        })();
        return { code: norm, seconds: MY_CODE_SECONDS };
    }
    // El negocio leyó un código para SU usuario `userId`. Nunca dice de quién es el código.
    function requestLink(code, userId, clientId, requestedBy) {
        const norm = normalizeCode(code); if (!norm) return { error: 'CODE_INVALID' };
        const uid = Number(userId) || 0; const cid = Number(clientId) || 0;
        let out = { error: 'CODE_INVALID' };
        db.transaction(() => {
            const row = db.prepare('SELECT person_id AS personId, expires_at AS expiresAt FROM ec_person_link_codes WHERE code_hash = ?').get(hashOf(norm));
            if (!row || row.expiresAt <= nowIso()) return;
            const u = userRow(uid); if (!u || u.clientId !== cid) return;
            if (linkOfUser(uid)) { out = { error: 'ALREADY_LINKED' }; return; }
            if (countLinks(row.personId) >= MAX_LINKS_PER_PERSON) { out = { error: 'TOO_MANY_LINKS' }; return; }
            if (db.prepare('SELECT 1 FROM ec_person_employee_links WHERE person_id = ? AND client_id = ?').get(row.personId, cid)) { out = { error: 'ALREADY_LINKED_HERE' }; return; }
            db.prepare('DELETE FROM ec_person_link_codes WHERE person_id = ?').run(row.personId); // el código se gasta
            db.prepare('DELETE FROM ec_person_link_requests WHERE created_at < ?').run(after(-30 * 24 * 60 * 60 * 1000)); // limpieza
            db.prepare("UPDATE ec_person_link_requests SET status = 'cancelled', decided_at = ? WHERE status = 'pending' AND (user_id = ? OR (person_id = ? AND client_id = ?))").run(nowIso(), uid, row.personId, cid);
            const expires = after(REQUEST_TTL_MS);
            db.prepare('INSERT INTO ec_person_link_requests (person_id, client_id, user_id, requested_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)').run(row.personId, cid, uid, Number(requestedBy) || 0, nowIso(), expires);
            out = { ok: true, expiresAt: expires };
        })();
        return out;
    }
    // Lo que ESTA persona tiene por contestar (negocio y el nombre con el que la están agregando)
    const requestsOf = (personId) => db.prepare("SELECT r.id, c.company_name AS business, u.name AS asName, r.created_at AS at FROM ec_person_link_requests r JOIN users u ON u.id = r.user_id AND u.active = 1 AND u.client_id = r.client_id JOIN clients c ON c.id = r.client_id WHERE r.person_id = ? AND r.status = 'pending' AND r.expires_at > ? AND NOT EXISTS (SELECT 1 FROM ec_person_employee_links l WHERE l.user_id = r.user_id) ORDER BY r.id").all(Number(personId) || 0, nowIso())
        .map((r) => ({ id: r.id, business: r.business || '', as: r.asName || '', at: r.at }));
    function answerRequest(personId, requestId, accept) {
        const pidv = Number(personId) || 0;
        let out = { error: 'REQUEST_GONE' };
        db.transaction(() => {
            const r = db.prepare("SELECT id, client_id AS clientId, user_id AS userId FROM ec_person_link_requests WHERE id = ? AND person_id = ? AND status = 'pending' AND expires_at > ?").get(Number(requestId) || 0, pidv, nowIso());
            if (!r) return;
            const at = nowIso();
            const decide = (status) => db.prepare('UPDATE ec_person_link_requests SET status = ?, decided_at = ? WHERE id = ?').run(status, at, r.id);
            if (!accept) { decide('rejected'); out = { ok: true, accepted: false }; return; }
            const u = userRow(r.userId); if (!u || u.clientId !== r.clientId || linkOfUser(r.userId)) return;
            if (countLinks(pidv) >= MAX_LINKS_PER_PERSON) { out = { error: 'TOO_MANY_LINKS' }; return; }
            if (db.prepare('SELECT 1 FROM ec_person_employee_links WHERE person_id = ? AND client_id = ?').get(pidv, r.clientId)) { out = { error: 'ALREADY_LINKED_HERE' }; return; }
            const id = db.prepare('INSERT INTO ec_person_employee_links (person_id, client_id, user_id, linked_at, consent_at) VALUES (?, ?, ?, ?, ?)').run(pidv, r.clientId, r.userId, at, at).lastInsertRowid;
            decide('accepted');
            out = { ok: true, accepted: true, id: Number(id), business: u.business || '' };
        })();
        return out;
    }
    // Para el negocio: ¿está esperando respuesta o la rechazaron? (la última solicitud de ese usuario)
    function requestStateOfUser(userId) {
        const r = db.prepare('SELECT status, created_at AS at, expires_at AS expiresAt FROM ec_person_link_requests WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(Number(userId) || 0);
        if (!r || r.expiresAt <= nowIso() || (r.status !== 'pending' && r.status !== 'rejected')) return null;
        return { status: r.status, at: r.at, expiresAt: r.expiresAt };
    }
    const cancelRequest = (userId) => db.prepare("UPDATE ec_person_link_requests SET status = 'cancelled', decided_at = ? WHERE user_id = ? AND status = 'pending'").run(nowIso(), Number(userId) || 0).changes;

    // ---- «Mis datos» de la persona ----
    const dataCount = (personId) => countLinks(personId);
    const exportOf = (personId) => rowsOf(personId).map((r) => ({ business: r.business, linkedAt: r.linkedAt }));
    const eraseOf = (personId) => {
        const id = Number(personId) || 0;
        db.prepare('DELETE FROM ec_person_link_codes WHERE person_id = ?').run(id);
        db.prepare('DELETE FROM ec_person_link_requests WHERE person_id = ?').run(id);
        return db.prepare('DELETE FROM ec_person_employee_links WHERE person_id = ?').run(id).changes;
    };

    return { CODE_TTL_MS, MAX_LINKS_PER_PERSON, MY_CODE_SECONDS, normalizeCode, linkOfUser, createCode, unlinkByUser, peek, consume, countLinks, rowsOf, linkOf, unlinkByPerson, employeeOf, dataCount, exportOf, eraseOf, issueCode, requestLink, requestsOf, answerRequest, requestStateOfUser, cancelRequest };
};
module.exports.normalizeCode = normalizeCode;
