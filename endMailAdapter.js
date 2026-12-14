'use strict';
// ---------------------------------------------------------------------------
// CORREO SALIENTE GENÉRICO (SMTP), lo usa «Facturas para personas» (pieza 3: pedir la factura por correo) y cualquier servicio futuro que necesite mandar un correo.
// Todo sale de variables de ENTORNO (Railway); SGN no guarda ni muestra ninguna de ellas, y ESTE archivo no abre ninguna conexión mientras falten:
//   SMTP_HOST        servidor de correo                    (las mismas variables que ya usa mailer.js para el correo de las claves de administrador; se REUTILIZAN)
//   SMTP_PORT        puerto (465 por omisión)
//   SMTP_USER        usuario del buzón (opcional: sin usuario ni clave se manda sin autenticar; el usuario y la clave van JUNTOS o ninguno)
//   SMTP_PASS        clave del buzón
//   MAIL_FROM        dirección del remitente (OBLIGATORIA y sin valor por omisión: SGN no manda correos «a nombre de» nadie hasta que alguien decida desde qué dirección)
//   MAIL_FROM_NAME   nombre que se ve como remitente (opcional; por omisión «SGN»)
//   MAIL_SECURE      cifrado: ssl (SMTPS, puerto 465) · starttls (587) · none (solo para pruebas locales). Por omisión: ssl si el puerto es 465, si no starttls
// SIN host o SIN remitente = APAGADO: `status().configured` es false y `send()` contesta { ok:false, code:'MAIL_OFF' } sin tocar la red. Nunca lanza: devuelve un código.
// Las respuestas JAMÁS llevan el destinatario, el cuerpo ni el texto del error del servidor (pueden traer datos): solo un CÓDIGO corto y si vale la pena reintentar.
// ---------------------------------------------------------------------------
const nodemailer = require('nodemailer');

const SECURE_MODES = ['ssl', 'starttls', 'none'];
// UNA dirección, sin saltos de línea ni comas/punto y coma (que abrirían otro destinatario o un encabezado nuevo). Mismo criterio que el correo de una razón social.
const ADDRESS_RE = /^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[A-Za-z]{2,}$/;
const EMAIL_MAX = 254;
const isAddress = (value) => typeof value === 'string' && value.length <= EMAIL_MAX && ADDRESS_RE.test(value);

function readConfig(env = process.env) {
    const host = String(env.SMTP_HOST || '').trim();
    const port = Number(env.SMTP_PORT) || 465;
    const user = String(env.SMTP_USER || '');
    const pass = String(env.SMTP_PASS || '');
    const from = String(env.MAIL_FROM || '').trim();
    const rawMode = String(env.MAIL_SECURE || '').trim().toLowerCase();
    const secure = SECURE_MODES.includes(rawMode) ? rawMode : (port === 465 ? 'ssl' : 'starttls');
    const missing = [];
    if (!host) missing.push('SMTP_HOST');
    if (!from || !isAddress(from)) missing.push('MAIL_FROM');
    if ((user && !pass) || (!user && pass)) missing.push(user ? 'SMTP_PASS' : 'SMTP_USER'); // el usuario y la clave van juntos
    return { host, port, user, pass, from, fromName: String(env.MAIL_FROM_NAME || 'SGN').replace(/[\r\n"<>]/g, ' ').trim().slice(0, 60) || 'SGN', secure, missing };
}

// Solo lo que se puede decir sin riesgo: si está listo y qué variables faltan (por NOMBRE; nunca un valor)
function status(env = process.env) {
    const c = readConfig(env);
    return { configured: c.missing.length === 0, missing: c.missing, secure: c.secure, port: c.port, auth: !!(c.user && c.pass) };
}

// De un error de nodemailer a un código nuestro: { code, retry }. `retry` = vale la pena intentar otra vez más tarde.
function classify(err) {
    const c = err && err.code; const rc = Number(err && err.responseCode) || 0;
    if (c === 'EAUTH') return { code: 'AUTH', retry: false };                       // usuario o clave mal: no se arregla solo
    if (c === 'ETLS' || (c === 'ESOCKET' && /tls|ssl|certificate/i.test(String(err.message)))) return { code: 'TLS', retry: false };
    if (c === 'EENVELOPE' || (rc >= 500 && rc < 600)) return { code: 'REJECTED', retry: false }; // el destinatario o el mensaje no se aceptan
    if (rc >= 400 && rc < 500) return { code: 'TEMP', retry: true };               // «inténtalo más tarde»
    if (c === 'ETIMEDOUT') return { code: 'TIMEOUT', retry: true };
    const msg = String((err && err.message) || ''); // solo para decidir el código: el texto del error jamás se guarda ni se devuelve
    if (!c && /time(d)? ?out|greeting never received/i.test(msg)) return { code: 'TIMEOUT', retry: true };
    if (!c && /socket close|connection closed|closed unexpectedly|reset by peer/i.test(msg)) return { code: 'CONNECT', retry: true };
    if (['ECONNECTION', 'ECONNREFUSED', 'ECONNRESET', 'EDNS', 'ENOTFOUND', 'ESOCKET', 'EPROTOCOL'].includes(c)) return { code: 'CONNECT', retry: true };
    return { code: 'ERROR', retry: true };
}

// message: { to, subject, text, replyTo?, ref? }. Devuelve { ok:true, id } o { ok:false, code, retry }. NO lanza y NO escribe nada en consola con datos de la persona.
async function send(message, env = process.env) {
    const c = readConfig(env);
    if (c.missing.length) return { ok: false, code: 'MAIL_OFF', retry: false };
    const m = message || {};
    if (!isAddress(m.to) || (m.replyTo && !isAddress(m.replyTo))) return { ok: false, code: 'BAD_ADDRESS', retry: false };
    const subject = String(m.subject || '').replace(/[\r\n]+/g, ' ').slice(0, 200);
    let transport;
    try {
        transport = nodemailer.createTransport({
            host: c.host, port: c.port, secure: c.secure === 'ssl', requireTLS: c.secure === 'starttls', ignoreTLS: c.secure === 'none',
            auth: c.user ? { user: c.user, pass: c.pass } : undefined, tls: { minVersion: 'TLSv1.2' },
            connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000, // jamás se queda colgado
        });
        const info = await transport.sendMail({
            from: { name: c.fromName, address: c.from }, to: m.to, subject, text: String(m.text || ''), replyTo: m.replyTo || undefined,
            headers: m.ref ? { 'X-SGN-Ref': String(m.ref).replace(/[^A-Za-z0-9-]/g, '').slice(0, 40) } : undefined,
            envelope: { from: c.from, to: [m.to] },
        });
        return { ok: true, id: String((info && info.messageId) || '') };
    } catch (err) {
        return { ok: false, ...classify(err) };
    } finally {
        if (transport && typeof transport.close === 'function') { try { transport.close(); } catch { /* ya cerrado */ } }
    }
}

module.exports = { status, send, classify, readConfig, isAddress, EMAIL_MAX, SECURE_MODES };
