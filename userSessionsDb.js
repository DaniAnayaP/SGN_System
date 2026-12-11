// ---------------------------------------------------------------------------
// Sesión única por cuenta (Daniel, 2026-12-10, maqueta «Sesión única por cuenta»): cada cuenta tiene UNA sesión abierta en la Web y UNA en la App del equipo
// (cada tipo se cierra solo con otro del mismo tipo). Aquí viven las dos tablas y sus funciones; server.js decide cuándo llamarlas (inicio y cierre de sesión,
// requireAuth, cambio de contraseña).
//
//   user_sessions       : UNA fila por (cuenta, tipo) con el identificador de la sesión que vale AHORA (`sid`, también va dentro del JWT), desde dónde se abrió
//                         (navegador y sistema sacados del User-Agent, dirección de red PARCIAL) y cuándo fue su última actividad. Una sesión que ya venció por
//                         inactividad (ttlSeconds) o por duración máxima (maxSeconds) NO cuenta como «otra sesión abierta».
//   user_session_events : HISTORIAL de inicios de sesión, reemplazos, cierres y cierres por cambio de contraseña (sin pantalla ni rutas todavía: lo usará la
//                         pieza futura «Detección de perfiles compartidos»). Nunca guarda la dirección de red completa: solo la parcial y un hash con sal
//                         (HMAC con un secreto del servidor) para poder contar «lugares distintos» sin poder recuperar la dirección.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const SESSION_KINDS = ['web', 'app'];
// 2fa_* = doble verificación (activada, desactivada, código malo, código de recuperación gastado, códigos de recuperación renovados, restablecida con TWOFA_RESET_USERS); session_closed = la propia persona cerró esa sesión desde «Mis sesiones».
const EVENT_NAMES = ['login', 'replace', 'logout', 'expired_seen', 'password_revoke', '2fa_enabled', '2fa_disabled', '2fa_failed', '2fa_recovery_used', '2fa_codes_renewed', '2fa_reset', 'session_closed'];
// Retención del historial: renglones de más de 180 días se borran al arrancar el servidor (y, como mucho una vez al día, mientras corre), y cada cuenta
// conserva a lo sumo los 500 más recientes: la tabla no crece sin límite.
const EVENTS_RETENTION_DAYS = 180;
const EVENTS_MAX_PER_USER = 500;
// La última actividad se escribe como mucho una vez por minuto por sesión (no en cada petición).
const TOUCH_EVERY_SECONDS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

const nowSeconds = () => Math.floor(Date.now() / 1000);

// «Chrome en Windows»: navegador y sistema sacados del User-Agent con reglas simples (sin dependencias). El texto «en» lo pone la pantalla en el idioma de la interfaz.
function describeUserAgent(userAgent) {
    const ua = String(userAgent || '').slice(0, 400);
    let os = '';
    if (/iPhone/i.test(ua)) os = 'iPhone';
    else if (/iPad/i.test(ua)) os = 'iPad';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/CrOS/i.test(ua)) os = 'ChromeOS';
    else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux|X11/i.test(ua)) os = 'Linux';
    let browser = '';
    if (/Edg(e|A|iOS)?\//i.test(ua)) browser = 'Edge';
    else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
    else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
    else if (/Firefox\/|FxiOS\//i.test(ua)) browser = 'Firefox';
    else if (/Chrome\/|CriOS\//i.test(ua)) browser = 'Chrome';
    else if (/Safari\//i.test(ua) && /Version\//i.test(ua)) browser = 'Safari';
    return { browser, os };
}

// La dirección de red que se MUESTRA: IPv4 con los dos últimos números ocultos (187.190.•••.•••), IPv6 solo con sus dos primeros grupos. Sin ciudad ni servicios externos.
function partialIp(ip) {
    let value = String(ip || '').trim();
    if (!value) return '';
    value = value.replace(/^::ffff:/i, '');
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) {
        const parts = value.split('.');
        return `${parts[0]}.${parts[1]}.•••.•••`;
    }
    if (value.includes(':')) {
        const groups = value.split(':');
        return `${groups[0]}:${groups[1] || ''}:•••`;
    }
    return '';
}

// El hash con sal de la dirección completa: HMAC-SHA256 con un secreto del servidor (derivado de JWT_SECRET en server.js). No se puede volver a la dirección sin ese
// secreto, pero la misma dirección da siempre el mismo hash (para contar lugares distintos).
function hashIp(secret, ip) {
    const value = String(ip || '').replace(/^::ffff:/i, '').trim();
    if (!value) return '';
    return crypto.createHmac('sha256', `sgn-session-ip:${secret}`).update(value).digest('hex').slice(0, 24);
}

function createUserSessions(db, { ttlSeconds = 8 * 60 * 60, maxSeconds = 24 * 60 * 60 } = {}) {
    // users.sessions_revoked_at: cuándo se cerraron a la fuerza TODAS las sesiones de la cuenta (cambio o restablecimiento de contraseña). Cubre también los tokens
    // sin `sid` (los emitidos antes de esta pieza y los de las cuentas de prueba, que no llevan fila): requireAuth rechaza los emitidos en ese segundo o antes.
    if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'sessions_revoked_at')) {
        db.exec('ALTER TABLE users ADD COLUMN sessions_revoked_at INTEGER NOT NULL DEFAULT 0');
    }
    db.exec(`
        CREATE TABLE IF NOT EXISTS user_sessions (
            user_id      INTEGER NOT NULL,
            kind         TEXT NOT NULL,
            sid          TEXT NOT NULL,
            browser      TEXT NOT NULL DEFAULT '',
            os           TEXT NOT NULL DEFAULT '',
            ip_partial   TEXT NOT NULL DEFAULT '',
            started_at   INTEGER NOT NULL,
            last_seen_at INTEGER NOT NULL,
            PRIMARY KEY (user_id, kind)
        );
        CREATE TABLE IF NOT EXISTS user_session_events (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id       INTEGER NOT NULL,
            client_id     INTEGER,
            kind          TEXT NOT NULL DEFAULT '',
            event         TEXT NOT NULL,
            sid           TEXT NOT NULL DEFAULT '',
            device_label  TEXT NOT NULL DEFAULT '',
            ip_partial    TEXT NOT NULL DEFAULT '',
            ip_hash       TEXT NOT NULL DEFAULT '',
            replaced_sid  TEXT NOT NULL DEFAULT '',
            at            INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_user_session_events_user ON user_session_events (user_id, id);
        CREATE INDEX IF NOT EXISTS idx_user_session_events_at ON user_session_events (at);
    `);

    const lastTouch = new Map(); // `${userId}:${kind}:${sid}` -> segundos de la última escritura de last_seen_at

    function isLive(row, now = nowSeconds()) {
        return !!row && now - row.last_seen_at < ttlSeconds && now - row.started_at < maxSeconds;
    }
    function getSession(userId, kind) {
        return db.prepare('SELECT * FROM user_sessions WHERE user_id = ? AND kind = ?').get(userId, kind) || null;
    }
    // La otra sesión abierta de ese tipo, o null si no hay o ya venció.
    function getLiveSession(userId, kind, now = nowSeconds()) {
        const row = getSession(userId, kind);
        return isLive(row, now) ? row : null;
    }
    // Lo que se le enseña a la persona de una sesión (sin sid y sin dirección completa).
    function publicInfo(row) {
        if (!row) return null;
        return {
            kind: row.kind,
            browser: row.browser,
            os: row.os,
            ipPartial: row.ip_partial,
            startedAt: new Date(row.started_at * 1000).toISOString(),
            lastSeenAt: new Date(row.last_seen_at * 1000).toISOString(),
        };
    }

    // Abre la sesión nueva de la cuenta: reemplaza la fila de ese tipo. Devuelve la fila anterior (viva o vencida) o null. Todo en una sola operación síncrona: dos
    // confirmaciones casi simultáneas se atienden una detrás de otra y gana la última (la otra queda reemplazada, sin estado a medias).
    function startSession({ userId, kind, sid, browser = '', os = '', ipPartial: ip = '', now = nowSeconds() }) {
        const run = db.transaction(() => {
            const previous = getSession(userId, kind);
            db.prepare(`
                INSERT INTO user_sessions (user_id, kind, sid, browser, os, ip_partial, started_at, last_seen_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, kind) DO UPDATE SET sid = excluded.sid, browser = excluded.browser, os = excluded.os, ip_partial = excluded.ip_partial,
                    started_at = excluded.started_at, last_seen_at = excluded.last_seen_at
            `).run(userId, kind, sid, String(browser).slice(0, 40), String(os).slice(0, 40), ip, now, now);
            return previous;
        });
        return run();
    }

    // ¿Esta sesión (JWT con sid) sigue siendo la vigente? { ok: true } | { ok: false, code: 'SESSION_REPLACED', by } | { ok: false, code: 'SESSION_REVOKED' }.
    // Sin fila = se cerró a la fuerza (cambio de contraseña, cierre de sesión o Reinicio): SESSION_REVOKED.
    function checkSession(userId, kind, sid) {
        const row = getSession(userId, kind);
        if (!row) return { ok: false, code: 'SESSION_REVOKED' };
        if (row.sid !== sid) return { ok: false, code: 'SESSION_REPLACED', by: publicInfo(row) };
        return { ok: true };
    }

    // Anota la actividad (como mucho una escritura por minuto por sesión).
    function touchSession(userId, kind, sid, now = nowSeconds()) {
        const key = `${userId}:${kind}:${sid}`;
        const last = lastTouch.get(key);
        if (last !== undefined && now - last < TOUCH_EVERY_SECONDS) return false;
        lastTouch.set(key, now);
        if (lastTouch.size > 5000) lastTouch.clear();
        db.prepare('UPDATE user_sessions SET last_seen_at = ? WHERE user_id = ? AND kind = ? AND sid = ? AND last_seen_at < ?').run(now, userId, kind, sid, now);
        return true;
    }

    // Cierre de sesión normal: quita la fila SOLO si sigue siendo la de esta sesión (si ya la reemplazaron, la de la otra persona no se toca).
    function endSession(userId, kind, sid) {
        return db.prepare('DELETE FROM user_sessions WHERE user_id = ? AND kind = ? AND sid = ?').run(userId, kind, sid).changes > 0;
    }

    function clientIdOf(userId) {
        const row = db.prepare('SELECT client_id AS clientId FROM users WHERE id = ?').get(userId);
        return row ? row.clientId : null;
    }

    // Historial: nunca rompe el inicio de sesión (si falla, se anota en consola sin datos de la persona y sigue). Recorta lo que sobre de la cuenta.
    function recordEvent({ userId, kind = '', event, sid = '', browser = '', os = '', ipPartial: ip = '', ipHash = '', replacedSid = '', now = nowSeconds() }) {
        try {
            if (!EVENT_NAMES.includes(event)) throw new Error(`evento desconocido: ${event}`);
            const label = [browser, os].filter(Boolean).join(' · ');
            db.prepare(`
                INSERT INTO user_session_events (user_id, client_id, kind, event, sid, device_label, ip_partial, ip_hash, replaced_sid, at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(userId, clientIdOf(userId), kind, event, sid, label, ip, ipHash, replacedSid, now);
            const total = db.prepare('SELECT COUNT(*) AS n FROM user_session_events WHERE user_id = ?').get(userId).n;
            if (total > EVENTS_MAX_PER_USER) {
                db.prepare('DELETE FROM user_session_events WHERE user_id = ? AND id IN (SELECT id FROM user_session_events WHERE user_id = ? ORDER BY id ASC LIMIT ?)')
                    .run(userId, userId, total - EVENTS_MAX_PER_USER);
            }
            maybePurge(now);
            return true;
        } catch (err) {
            console.error('[user-sessions] No se pudo anotar el historial de sesiones:', err && err.message);
            return false;
        }
    }

    // Los últimos N eventos de una cuenta (el más reciente primero). La usarán las pruebas y la pieza futura «Detección de perfiles compartidos».
    function listUserSessionEvents(userId, limit = 50) {
        const n = Math.max(1, Math.min(EVENTS_MAX_PER_USER, Number(limit) || 50));
        return db.prepare(`
            SELECT id, user_id AS userId, client_id AS clientId, kind, event, sid, device_label AS deviceLabel, ip_partial AS ipPartial, ip_hash AS ipHash,
                   replaced_sid AS replacedSid, at
            FROM user_session_events WHERE user_id = ? ORDER BY id DESC LIMIT ?
        `).all(userId, n);
    }

    let lastPurgeAt = 0;
    function purgeOldEvents(now = nowSeconds()) {
        lastPurgeAt = now;
        return db.prepare('DELETE FROM user_session_events WHERE at < ?').run(now - EVENTS_RETENTION_DAYS * 86400).changes;
    }
    function maybePurge(now) {
        if (now - lastPurgeAt >= 86400) purgeOldEvents(now);
    }

    // Cierre a la fuerza de TODAS las sesiones de la cuenta (cambio o restablecimiento de contraseña). Escribe un renglón de historial por sesión cerrada
    // (o uno solo, sin tipo, si no había ninguna). Devuelve cuántas sesiones con fila se cerraron.
    function revokeAllSessions(userId, { now = nowSeconds() } = {}) {
        const rows = db.prepare('SELECT * FROM user_sessions WHERE user_id = ?').all(userId);
        db.transaction(() => {
            db.prepare('UPDATE users SET sessions_revoked_at = ? WHERE id = ?').run(now, userId);
            db.prepare('DELETE FROM user_sessions WHERE user_id = ?').run(userId);
        })();
        if (rows.length) {
            for (const row of rows) recordEvent({ userId, kind: row.kind, event: 'password_revoke', sid: row.sid, browser: row.browser, os: row.os, ipPartial: row.ip_partial, now });
        } else {
            recordEvent({ userId, kind: '', event: 'password_revoke', now });
        }
        return rows.length;
    }

    // Al arrancar: quita lo vencido del historial y las filas de cuentas que ya no existen.
    try {
        db.prepare('DELETE FROM user_sessions WHERE user_id NOT IN (SELECT id FROM users)').run();
        purgeOldEvents();
    } catch (err) {
        console.error('[user-sessions] No se pudo limpiar al arrancar:', err && err.message);
    }

    return {
        isLive, getSession, getLiveSession, publicInfo, startSession, checkSession, touchSession, endSession, revokeAllSessions,
        recordEvent, listUserSessionEvents, purgeOldEvents,
        ttlSeconds, maxSeconds, EVENTS_RETENTION_DAYS, EVENTS_MAX_PER_USER, SESSION_KINDS, EVENT_NAMES,
    };
}

module.exports = createUserSessions;
module.exports.describeUserAgent = describeUserAgent;
module.exports.partialIp = partialIp;
module.exports.hashIp = hashIp;
module.exports.SESSION_KINDS = SESSION_KINDS;
