'use strict';
// ---------------------------------------------------------------------------
// Cifrado de CAMPOS y ARCHIVOS guardados en la base (Daniel, 2026-12-12: «Sí, cífralos»). Genérico: hoy lo usa SOLO «Facturas para personas» (llave INVOICES_ENC_KEY); otra área lo usaría con su propia llave y su propio nombre.
//
//   · AES-256-GCM con el módulo `crypto` de Node (nada de librerías ni de algoritmos inventados). Un nonce NUEVO de 12 bytes (CSPRNG) en cada cifrado; etiqueta de 16 bytes; AAD = «tabla|columna|id» (o «tabla|xml|id»),
//     así un texto cifrado copiado a OTRA fila, columna o tabla ya no abre.
//   · Texto:   enc:v1:<kid>:<nonce>:<etiqueta>:<texto cifrado>   (base64url).   Archivo:  «SGNF» + versión + kid + nonce + etiqueta + datos.   El texto vacío NO se cifra (queda vacío).
//   · La llave de CIFRAR y la del ÍNDICE CIEGO salen de la llave maestra con HKDF (etiquetas distintas): la maestra jamás se usa directa y las dos no se pueden confundir.
//   · Índice ciego = HMAC-SHA256 recortado: sirve para «¿ya existe?» (RFC repetido, folio repetido, UUID repetido) sin guardar el dato; incluye la persona, así el mismo RFC de dos personas no coincide.
//   · «kid» = huella corta de la llave (no se puede volver a la llave). Rotar: la llave NUEVA en la variable principal y la VIEJA en <variable>_OLD (solo sirve para abrir); al arrancar todo se vuelve a cifrar con la nueva.
//   · FALLA CERRADO: sin llave (o con una llave que no sirve) nada se lee ni se escribe en claro: `ready()` es falso y cualquier `seal`/`open` lanza un FieldCryptoError con su código. Jamás se deriva de JWT_SECRET ni de otra llave.
//   · Los errores y los logs NUNCA llevan el dato ni la llave: solo códigos y conteos.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const TEXT_PREFIX = 'enc:v1:';
const FILE_MAGIC = Buffer.from('SGNF');
const FILE_VERSION = 1;
const NONCE_LEN = 12; const TAG_LEN = 16; const KID_LEN = 4;
const FILE_HEADER = FILE_MAGIC.length + 1 + KID_LEN + NONCE_LEN + TAG_LEN;
const HKDF_SALT = Buffer.from('sgn-field-crypto-v1');
const TEXT_RE = /^enc:v1:([0-9a-f]{8}):([A-Za-z0-9_-]{16}):([A-Za-z0-9_-]{22}):([A-Za-z0-9_-]*)$/;

class FieldCryptoError extends Error {
    constructor(code) { super(code); this.name = 'FieldCryptoError'; this.code = code; }
}

// La llave: 32 bytes en base64 (o base64url). Cualquier otra cosa, o una llave «de juguete» (todos los bytes iguales), no sirve.
function parseKey(raw) {
    if (typeof raw !== 'string') return null;
    const text = raw.trim();
    if (!/^[A-Za-z0-9+/_-]{43}={0,1}$/.test(text)) return null;
    const buf = Buffer.from(text.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    if (buf.length !== 32 || buf.every((b) => b === buf[0])) return null;
    return buf;
}
const kidOf = (key) => crypto.createHash('sha256').update('sgn-kid|').update(key).digest('hex').slice(0, 8);
const derive = (key, label) => Buffer.from(crypto.hkdfSync('sha256', key, HKDF_SALT, Buffer.from(label), 32));

function makeEntry(key) { return { kid: kidOf(key), enc: derive(key, 'enc'), blind: derive(key, 'blind') }; }

// options: { name: 'INVOICES_ENC_KEY', key: '<base64>', oldKeys: '<base64>,<base64>' }  (el que llama le pasa lo que leyó de process.env)
function createFieldCrypto({ name = 'ENC_KEY', key, oldKeys } = {}) {
    let state = 'missing'; // missing | bad | ready
    let current = null;
    const ring = new Map();
    const hasKey = typeof key === 'string' && key.trim() !== '';
    if (hasKey) {
        const parsed = parseKey(key);
        if (parsed) { current = makeEntry(parsed); ring.set(current.kid, current); state = 'ready'; } else state = 'bad';
    }
    if (state === 'ready' && typeof oldKeys === 'string' && oldKeys.trim()) {
        for (const piece of oldKeys.split(',')) {
            if (!piece.trim()) continue;
            const parsed = parseKey(piece);
            if (!parsed) { state = 'bad'; current = null; ring.clear(); break; } // una llave vieja mal escrita: se avisa en vez de callar
            const entry = makeEntry(parsed);
            if (!ring.has(entry.kid)) ring.set(entry.kid, entry);
        }
    }
    let reason = state === 'ready' ? '' : state === 'bad' ? 'malformed' : 'absent';

    const need = () => { if (state === 'ready') return; throw new FieldCryptoError(state === 'bad' ? 'INV_KEY_BAD' : 'INV_KEY_MISSING'); };
    const aadOf = (aad) => Buffer.from(String(aad), 'utf8');

    function seal(plain, aad) {
        need();
        const text = plain === null || plain === undefined ? '' : String(plain);
        if (text === '') return '';
        const nonce = crypto.randomBytes(NONCE_LEN);
        const cipher = crypto.createCipheriv('aes-256-gcm', current.enc, nonce, { authTagLength: TAG_LEN });
        cipher.setAAD(aadOf(aad));
        const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
        return `${TEXT_PREFIX}${current.kid}:${nonce.toString('base64url')}:${cipher.getAuthTag().toString('base64url')}:${body.toString('base64url')}`;
    }
    const isSealed = (stored) => typeof stored === 'string' && TEXT_RE.test(stored);
    const kidOfText = (stored) => { const m = isSealed(stored) ? TEXT_RE.exec(stored) : null; return m ? m[1] : ''; };
    function open(stored, aad) {
        need();
        if (stored === null || stored === undefined || stored === '') return '';
        const m = typeof stored === 'string' ? TEXT_RE.exec(stored) : null;
        if (!m) throw new FieldCryptoError('INV_NOT_SEALED'); // un valor en claro donde debía haber uno cifrado: no se entrega
        const entry = ring.get(m[1]);
        if (!entry) throw new FieldCryptoError('INV_KEY_BAD');
        try {
            const decipher = crypto.createDecipheriv('aes-256-gcm', entry.enc, Buffer.from(m[2], 'base64url'), { authTagLength: TAG_LEN });
            decipher.setAAD(aadOf(aad));
            decipher.setAuthTag(Buffer.from(m[3], 'base64url'));
            return Buffer.concat([decipher.update(Buffer.from(m[4], 'base64url')), decipher.final()]).toString('utf8');
        } catch { throw new FieldCryptoError('INV_DECRYPT'); }
    }

    function sealBuf(buf, aad) {
        need();
        const nonce = crypto.randomBytes(NONCE_LEN);
        const cipher = crypto.createCipheriv('aes-256-gcm', current.enc, nonce, { authTagLength: TAG_LEN });
        cipher.setAAD(aadOf(aad));
        const body = Buffer.concat([cipher.update(buf), cipher.final()]);
        return Buffer.concat([FILE_MAGIC, Buffer.from([FILE_VERSION]), Buffer.from(current.kid, 'hex'), nonce, cipher.getAuthTag(), body]);
    }
    const isSealedBuf = (buf) => Buffer.isBuffer(buf) && buf.length >= FILE_HEADER && buf.subarray(0, FILE_MAGIC.length).equals(FILE_MAGIC) && buf[FILE_MAGIC.length] === FILE_VERSION;
    const kidOfBuf = (buf) => (isSealedBuf(buf) ? buf.subarray(FILE_MAGIC.length + 1, FILE_MAGIC.length + 1 + KID_LEN).toString('hex') : '');
    function openBuf(buf, aad) {
        need();
        if (!isSealedBuf(buf)) throw new FieldCryptoError('INV_NOT_SEALED');
        const entry = ring.get(kidOfBuf(buf));
        if (!entry) throw new FieldCryptoError('INV_KEY_BAD');
        let at = FILE_MAGIC.length + 1 + KID_LEN;
        const nonce = buf.subarray(at, at + NONCE_LEN); at += NONCE_LEN;
        const tag = buf.subarray(at, at + TAG_LEN); at += TAG_LEN;
        try {
            const decipher = crypto.createDecipheriv('aes-256-gcm', entry.enc, nonce, { authTagLength: TAG_LEN });
            decipher.setAAD(aadOf(aad));
            decipher.setAuthTag(tag);
            return Buffer.concat([decipher.update(buf.subarray(at)), decipher.final()]);
        } catch { throw new FieldCryptoError('INV_DECRYPT'); }
    }

    // Índice ciego: «<kid>.<32 hex>». `scope` dice de qué dato es (y de qué persona); el valor vacío no tiene índice.
    function blind(scope, value) {
        need();
        const text = value === null || value === undefined ? '' : String(value);
        if (text === '') return '';
        return `${current.kid}.${crypto.createHmac('sha256', current.blind).update(String(scope)).update('\0').update(text).digest('hex').slice(0, 32)}`;
    }
    const blindIsCurrent = (idx) => typeof idx === 'string' && current !== null && idx.startsWith(`${current.kid}.`);
    // ¿Este valor ya está cifrado con la llave de ahora? (si no: hay que cifrarlo o volver a cifrarlo)
    const textIsCurrent = (stored) => stored === '' || (current !== null && kidOfText(stored) === current.kid);
    const bufIsCurrent = (buf) => current !== null && kidOfBuf(buf) === current.kid;
    // ¿Todas las huellas de llave que aparecen en los datos las tengo? (si no, la llave puesta NO es la que cifró)
    const knows = (kid) => ring.has(kid);

    return {
        name, ready: () => state === 'ready', state: () => state, reason: () => reason, kid: () => (current ? current.kid : ''), hasOld: () => ring.size > 1,
        seal, open, isSealed, kidOfText, sealBuf, openBuf, isSealedBuf, kidOfBuf, blind, blindIsCurrent, textIsCurrent, bufIsCurrent, knows, markBad: (why) => { state = 'bad'; reason = why || 'unusable'; },
    };
}

// Lee la llave del entorno (sin guardarla en ningún otro lado)
const fromEnv = (name, env = process.env) => createFieldCrypto({ name, key: env[name], oldKeys: env[`${name}_OLD`] });

module.exports = { createFieldCrypto, fromEnv, FieldCryptoError, parseKey };
