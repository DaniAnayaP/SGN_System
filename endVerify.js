'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · VERIFICACIÓN DEL CELULAR (Daniel, 2026-12-12): las reglas PURAS (sin base de datos ni red). Las tablas están en endVerifyDb.js, las rutas en endVerifyRoutes.js y el envío en endVerifyTransport.js.
//
//   · El código es de 6 números, sale de crypto.randomInt (CSPRNG) y NUNCA se guarda: solo su HMAC-SHA256 con una llave derivada del secreto del servidor (HKDF con una etiqueta propia) y una sal por código.
//     Así, quien viera la base no puede sacar los códigos (son solo un millón) sin el secreto del servidor.
//   · Vence en 10 minutos, se acepta una sola vez, tiene 5 intentos y se compara en tiempo constante. Hay UN código vigente por persona y propósito: pedir otro cierra el anterior.
//   · Se puede pedir otro cada 60 segundos, hasta 5 por hora por celular y 6 por hora por persona; además hay un tope general por día para que nadie pueda gastar el proveedor (cada mensaje cuesta).
//   · Propósitos: `verify-phone` (verificar el celular de la cuenta) y `reset-pin` (recuperar el PIN con un código, solo si el celular ya estaba verificado).
//   · El mensaje no lleva datos personales: ni nombre, ni correo, ni el nombre de ningún negocio.
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const PURPOSES = ['verify-phone', 'reset-pin'];
const CODE_DIGITS = 6;
const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_MS = 60 * 1000;
const PER_PHONE_PER_HOUR = 5;
const PER_PERSON_PER_HOUR = 6;
const GLOBAL_PER_DAY = 2000;

const generateCode = () => String(crypto.randomInt(0, 10 ** CODE_DIGITS)).padStart(CODE_DIGITS, '0');
const validCode = (value) => typeof value === 'string' && /^\d{6}$/.test(value);
const cleanLang = (value) => (value === 'en' ? 'en' : 'es');

// Dos llaves independientes derivadas del secreto del servidor: una para los códigos y otra para reconocer un celular en los conteos sin guardar el número
function deriveKeys(secret) {
    const base = Buffer.from(String(secret || ''), 'utf8');
    const salt = Buffer.from('sgn-mi-verify-salt-v1');
    const one = (info) => Buffer.from(crypto.hkdfSync('sha256', base, salt, Buffer.from(info), 32));
    return { code: one('mi-verify-code-hmac-v1'), phone: one('mi-verify-phone-key-v1') };
}
const hmac = (key, parts) => crypto.createHmac('sha256', key).update(parts.join('|')).digest('hex');
const hashCode = (keys, { purpose, personId, phone, nonce, code }) => hmac(keys.code, ['v1', purpose, personId, phone, nonce, code]);
const phoneKey = (keys, phone) => hmac(keys.phone, ['phone', phone]);
const newNonce = () => crypto.randomBytes(16).toString('hex');
function safeEqualHex(a, b) {
    const x = Buffer.from(String(a || ''), 'utf8'); const y = Buffer.from(String(b || ''), 'utf8');
    if (x.length !== y.length) { crypto.timingSafeEqual(x, x); return false; }
    return crypto.timingSafeEqual(x, y);
}

const MESSAGES = {
    es: {
        'verify-phone': 'Tu código para verificar tu celular en Mi cartera es {code}. Vence en 10 minutos. Si no lo pediste, ignora este mensaje y no compartas el código.',
        'reset-pin': 'Tu código para recuperar tu PIN de Mi cartera es {code}. Vence en 10 minutos. Si no lo pediste, ignora este mensaje y no compartas el código.',
    },
    en: {
        'verify-phone': 'Your code to verify your mobile number in My wallet is {code}. It expires in 10 minutes. If you did not ask for it, ignore this message and do not share the code.',
        'reset-pin': 'Your code to recover your My wallet PIN is {code}. It expires in 10 minutes. If you did not ask for it, ignore this message and do not share the code.',
    },
};
const messageFor = (purpose, code, lang) => (MESSAGES[cleanLang(lang)][purpose] || MESSAGES.es['verify-phone']).replace('{code}', code);

module.exports = {
    PURPOSES, CODE_DIGITS, CODE_TTL_MS, MAX_ATTEMPTS, RESEND_MS, PER_PHONE_PER_HOUR, PER_PERSON_PER_HOUR, GLOBAL_PER_DAY,
    generateCode, validCode, cleanLang, deriveKeys, hashCode, phoneKey, newNonce, safeEqualHex, messageFor,
};
