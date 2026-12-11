// ---------------------------------------------------------------------------
// Doble verificación (2FA) con código de aplicación (TOTP, RFC 6238), Daniel 2026-12-10 («2FA para administradores»). Es VOLUNTARIA: cada persona la activa desde «Seguridad de mi cuenta»
// y, una vez activa, el inicio de sesión pide además el código de 6 dígitos de su aplicación (Google Authenticator, Microsoft Authenticator, Authy, 1Password…). Aquí viven las tablas y
// las funciones; server.js decide cuándo llamarlas (rutas /api/me/2fa/* y el segundo paso /api/auth/2fa).
//
//   user_totp          : UNA fila por cuenta con el secreto (base32), si ya está activa (enabled_at), el último intervalo de 30 s aceptado (last_step: un mismo código no sirve dos veces)
//                        y cuándo se creó. Mientras `enabled_at` es 0 el secreto está «pendiente» (la persona escaneó el QR pero aún no confirmó el primer código): NO exige nada al iniciar sesión.
//                        El secreto solo sale por la API en el instante en que se prepara (QR y clave manual); después ninguna ruta lo devuelve.
//   user_totp_recovery : los códigos de recuperación (8, de un solo uso) guardados como hash con sal; se muestran UNA vez, al activar.
// Sin dependencias nuevas: HMAC-SHA1 y comparaciones en tiempo constante con `crypto` de Node.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const STEP_SECONDS = 30;
const DIGITS = 6;
const WINDOW_STEPS = 1; // se aceptan el intervalo actual, el anterior y el siguiente (relojes un poco desfasados)
const SECRET_BYTES = 20; // 160 bits (lo que recomienda el RFC 4226)
const RECOVERY_COUNT = 8;
// Sin 0/O ni 1/I/L (se confunden al copiarlos a mano): 31 símbolos, 10 por código = ~49 bits.
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const nowSeconds = () => Math.floor(Date.now() / 1000);

function base32Encode(buffer) {
    let bits = 0;
    let value = 0;
    let out = '';
    for (const byte of buffer) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            out += B32[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) out += B32[(value << (5 - bits)) & 31];
    return out;
}
function base32Decode(text) {
    const clean = String(text || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    let bits = 0;
    let value = 0;
    const bytes = [];
    for (const ch of clean) {
        value = (value << 5) | B32.indexOf(ch);
        bits += 5;
        if (bits >= 8) {
            bytes.push((value >>> (bits - 8)) & 255);
            bits -= 8;
        }
    }
    return Buffer.from(bytes);
}

// El código de 6 dígitos de un intervalo (RFC 6238 con HMAC-SHA1).
function totpAtStep(secretBase32, step) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const hmac = crypto.createHmac('sha1', base32Decode(secretBase32)).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 15;
    const binary = ((hmac[offset] & 127) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
    return String(binary % (10 ** DIGITS)).padStart(DIGITS, '0');
}
const stepOf = (seconds = nowSeconds()) => Math.floor(seconds / STEP_SECONDS);

// Comparación en tiempo constante de dos textos (de cualquier largo: se comparan sus hashes).
function safeEqual(a, b) {
    const ha = crypto.createHash('sha256').update(String(a)).digest();
    const hb = crypto.createHash('sha256').update(String(b)).digest();
    return crypto.timingSafeEqual(ha, hb);
}

// ¿Este código es el de alguno de los intervalos permitidos? Devuelve el intervalo que coincidió (para guardarlo como «ya usado») o null. Siempre revisa los tres intervalos (mismo trabajo acierte o no).
function matchStep(secretBase32, code, now = nowSeconds()) {
    const clean = String(code == null ? '' : code).replace(/\s+/g, '');
    if (!/^\d{6}$/.test(clean)) return null;
    const center = stepOf(now);
    let found = null;
    for (let delta = -WINDOW_STEPS; delta <= WINDOW_STEPS; delta += 1) {
        const step = center + delta;
        if (safeEqual(totpAtStep(secretBase32, step), clean) && found === null) found = step;
    }
    return found;
}

function generateSecret() {
    return base32Encode(crypto.randomBytes(SECRET_BYTES));
}

// «ABCDE-FGHJK»: 10 símbolos del alfabeto sin ambiguos, con guion en medio para leerlos mejor.
function generateRecoveryCode() {
    let raw = '';
    for (let i = 0; i < 10; i += 1) raw += RECOVERY_ALPHABET[crypto.randomInt(RECOVERY_ALPHABET.length)];
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}
const normalizeRecoveryCode = (code) => String(code == null ? '' : code).toUpperCase().replace(/[^A-Z0-9]/g, '');
function hashRecoveryCode(code, salt) {
    return crypto.createHash('sha256').update(`${salt}:${normalizeRecoveryCode(code)}`).digest('hex');
}

// «otpauth://totp/SGN:usuario?secret=…&issuer=SGN&algorithm=SHA1&digits=6&period=30» (lo que lee el QR de las aplicaciones).
function otpauthUri({ secret, account, issuer = 'SGN' }) {
    const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(String(account || '').slice(0, 100))}`;
    return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${DIGITS}&period=${STEP_SECONDS}`;
}

function createUserTotp(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS user_totp (
            id          INTEGER PRIMARY KEY AUTOINCREMENT, -- el Reinicio del Sistema (tablas parciales) ajusta la secuencia por esta columna
            user_id     INTEGER NOT NULL UNIQUE,
            secret      TEXT NOT NULL,
            created_at  INTEGER NOT NULL,
            enabled_at  INTEGER NOT NULL DEFAULT 0,
            last_step   INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS user_totp_recovery (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    INTEGER NOT NULL,
            salt       TEXT NOT NULL,
            code_hash  TEXT NOT NULL,
            used_at    INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_user_totp_recovery_user ON user_totp_recovery (user_id);
    `);

    const getRow = (userId) => db.prepare('SELECT * FROM user_totp WHERE user_id = ?').get(userId) || null;
    const isEnabled = (userId) => { const row = getRow(userId); return !!(row && row.enabled_at > 0); };
    const recoveryRemaining = (userId) => db.prepare('SELECT COUNT(*) AS n FROM user_totp_recovery WHERE user_id = ? AND used_at = 0').get(userId).n;

    // Estado que SÍ se puede enseñar (nunca el secreto).
    function status(userId) {
        const row = getRow(userId);
        const enabled = !!(row && row.enabled_at > 0);
        return { enabled, enabledAt: enabled ? new Date(row.enabled_at * 1000).toISOString() : null, recoveryRemaining: enabled ? recoveryRemaining(userId) : 0 };
    }

    // Prepara (o reemplaza) el secreto PENDIENTE de una cuenta que aún no la tiene activa. Devuelve el secreto para el QR, o null si ya está activa.
    function prepare(userId, now = nowSeconds()) {
        const row = getRow(userId);
        if (row && row.enabled_at > 0) return null;
        const secret = generateSecret();
        db.prepare(`
            INSERT INTO user_totp (user_id, secret, created_at, enabled_at, last_step) VALUES (?, ?, ?, 0, 0)
            ON CONFLICT(user_id) DO UPDATE SET secret = excluded.secret, created_at = excluded.created_at, enabled_at = 0, last_step = 0
        `).run(userId, secret, now);
        return secret;
    }

    // Confirma el primer código del secreto pendiente, activa la 2FA y deja 8 códigos de recuperación nuevos (se devuelven en claro UNA vez). null = código malo / no hay secreto pendiente.
    function enable(userId, code, now = nowSeconds()) {
        const row = getRow(userId);
        if (!row || row.enabled_at > 0) return null;
        const step = matchStep(row.secret, code, now);
        if (step === null) return null;
        const codes = [];
        db.transaction(() => {
            db.prepare('UPDATE user_totp SET enabled_at = ?, last_step = ? WHERE user_id = ?').run(now, step, userId);
            db.prepare('DELETE FROM user_totp_recovery WHERE user_id = ?').run(userId);
            for (let i = 0; i < RECOVERY_COUNT; i += 1) {
                const plain = generateRecoveryCode();
                const salt = crypto.randomBytes(8).toString('hex');
                db.prepare('INSERT INTO user_totp_recovery (user_id, salt, code_hash) VALUES (?, ?, ?)').run(userId, salt, hashRecoveryCode(plain, salt));
                codes.push(plain);
            }
        })();
        return codes;
    }

    // Verifica el código de la aplicación de una cuenta con 2FA ACTIVA. Un intervalo ya usado (o anterior al último aceptado) no vale: el mismo código no sirve dos veces.
    function verifyCode(userId, code, now = nowSeconds()) {
        const row = getRow(userId);
        if (!row || row.enabled_at <= 0) return false;
        const step = matchStep(row.secret, code, now);
        if (step === null || step <= row.last_step) return false;
        return db.prepare('UPDATE user_totp SET last_step = ? WHERE user_id = ? AND last_step < ?').run(step, userId, step).changes > 0;
    }

    // Gasta un código de recuperación (de un solo uso). Compara todos con tiempo constante y marca el que coincide.
    function useRecoveryCode(userId, code, now = nowSeconds()) {
        const clean = normalizeRecoveryCode(code);
        if (clean.length !== 10) return false;
        const rows = db.prepare('SELECT id, salt, code_hash FROM user_totp_recovery WHERE user_id = ? AND used_at = 0').all(userId);
        let hit = null;
        for (const r of rows) {
            if (safeEqual(hashRecoveryCode(clean, r.salt), r.code_hash) && hit === null) hit = r.id;
        }
        if (hit === null) return false;
        return db.prepare('UPDATE user_totp_recovery SET used_at = ? WHERE id = ? AND used_at = 0').run(now, hit).changes > 0;
    }

    // Códigos de recuperación NUEVOS para una cuenta con la 2FA activa: los anteriores dejan de valer. Devuelve los 8 códigos en claro (se enseñan UNA vez) o null si la 2FA no está activa.
    function regenerateRecovery(userId) {
        const row = getRow(userId);
        if (!row || row.enabled_at <= 0) return null;
        const codes = [];
        db.transaction(() => {
            db.prepare('DELETE FROM user_totp_recovery WHERE user_id = ?').run(userId);
            for (let i = 0; i < RECOVERY_COUNT; i += 1) {
                const plain = generateRecoveryCode();
                const salt = crypto.randomBytes(8).toString('hex');
                db.prepare('INSERT INTO user_totp_recovery (user_id, salt, code_hash) VALUES (?, ?, ?)').run(userId, salt, hashRecoveryCode(plain, salt));
                codes.push(plain);
            }
        })();
        return codes;
    }

    function disable(userId) {
        db.transaction(() => {
            db.prepare('DELETE FROM user_totp WHERE user_id = ?').run(userId);
            db.prepare('DELETE FROM user_totp_recovery WHERE user_id = ?').run(userId);
        })();
    }
    // El secreto PENDIENTE (para confirmar el primer código). Solo lo usa server.js al activar; nunca sale por una ruta.
    const getPendingSecret = (userId) => { const row = getRow(userId); return row && row.enabled_at === 0 ? row.secret : null; };

    // Al arrancar: quita lo de cuentas que ya no existen.
    try {
        db.prepare('DELETE FROM user_totp WHERE user_id NOT IN (SELECT id FROM users)').run();
        db.prepare('DELETE FROM user_totp_recovery WHERE user_id NOT IN (SELECT id FROM users)').run();
    } catch (err) {
        console.error('[user-totp] No se pudo limpiar al arrancar:', err && err.message);
    }

    return { isEnabled, status, prepare, enable, verifyCode, useRecoveryCode, regenerateRecovery, disable, getPendingSecret, recoveryRemaining };
}

module.exports = createUserTotp;
module.exports.totpAtStep = totpAtStep;
module.exports.matchStep = matchStep;
module.exports.base32Encode = base32Encode;
module.exports.base32Decode = base32Decode;
module.exports.otpauthUri = otpauthUri;
module.exports.generateRecoveryCode = generateRecoveryCode;
module.exports.stepOf = stepOf;
module.exports.STEP_SECONDS = STEP_SECONDS;
