'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 8 (lote 4): PERSONAS E INVITACIONES. Las reglas PURAS (sin base de datos). endConnectPeopleDb.js las usa; las rutas viven en endConnectPeopleRoutes.js
// (las registra endConnectRoutes.js, así comparten el interruptor de Conecta y la llave de cifrado).
//
// Qué es (maqueta «Conecta en Umbral», pantalla 4 y decisión 2, 2026-12-19): el chat de una PERSONA con otra PERSONA. Reglas, todas puestas en el servidor:
//   · SOLO por invitación aceptada: la persona crea un enlace de UN solo uso que dura 24 horas (o lo enseña como código para escanear en persona); quien lo recibe lo acepta o lo ignora. Nadie recibe mensajes sin aceptar antes.
//   · NO se lee la agenda del teléfono y NADIE encuentra a nadie por su número: el celular de una persona no sale jamás hacia la otra. Se ve su nombre (el que ella puso en su perfil) y, si lo deja ver, su estado.
//   · Cualquiera de las dos puede BLOQUEAR (y reportar al equipo de Umbral): deja de recibir y de poder escribir; la otra ve un aviso neutro («ya no recibe mensajes por Conecta») sin decir quién ni por qué.
//   · Los mensajes (y el resumen de una tarjeta) se guardan CIFRADOS en el servidor (CONNECT_ENC_KEY). NO es cifrado de punta a punta y la app no lo promete. Aquí nunca se mueve dinero ni hay tarjetas de dinero.
//   · Este chat nace APAGADO con su propio interruptor (aparte del de Conecta): decisión 8 de la maqueta («persona con persona al final, después del abogado»). Los topes marcados con * son SUGERENCIA mía.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const cn = require('./endConnect');

const INVITE_TTL_MS = 24 * 3600 * 1000;   // el enlace dura 24 horas (como en Espacios)
const MAX_OPEN_INVITES = 10;              // * invitaciones abiertas a la vez por persona
const INVITES_PER_HOUR = 20;              // * invitaciones que una persona puede crear por hora
const TRIES_PER_HOUR = 30;                // * veces que una persona puede probar un código por hora (contra adivinar)
const MAX_PEOPLE = 200;                   // * personas conectadas por persona
const LABEL_MAX = 40;                     // letras de «cómo le dices» a quien invitas
const CODE_LEN = 16;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I: 32 letras × 16 = 80 bits
const SWITCH_KEY = 'mi_connect_people_enabled';

// ---- el código de invitación: se genera al azar, se muestra UNA vez y en la base solo se guarda su huella ----
function newCode() {
    let out = '';
    for (let i = 0; i < CODE_LEN; i += 1) out += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    return out;
}
// Lo que llega («ab3k-9xqm…», con espacios, en minúsculas o con el enlace pegado) → el código en mayúsculas, o null si no tiene la forma
function normalizeCode(raw) {
    if (typeof raw !== 'string' || raw.length > 120) return null;
    let s = raw.trim();
    const hash = /#persona=([A-Za-z0-9-]{4,40})/.exec(s); if (hash) s = hash[1];
    const code = s.replace(/[\s-]+/g, '').toUpperCase();
    return code.length === CODE_LEN && Array.from(code).every((ch) => CODE_ALPHABET.includes(ch)) ? code : null;
}
const hashCode = (code) => crypto.createHash('sha256').update(`mi-conn-invite:${code}`).digest('hex');

// La invitación que crea la persona: { label } (cómo le dice a quien invita; opcional). → { label } o { code }: LABEL_LONG, CARD
function readInvite(body) {
    const b = body && typeof body === 'object' ? body : {};
    const label = typeof b.label === 'string' ? cn.oneLine(b.label) : '';
    if (Array.from(label).length > LABEL_MAX) return { code: 'LABEL_LONG' };
    if (label && cn.looksLikeCard(label)) return { code: 'CARD' };
    return { label };
}
// Un código que llega en el cuerpo: { code } (ya normalizado) o { code: 'CODE' } si no tiene la forma
function readCode(body) {
    const c = body && typeof body === 'object' ? normalizeCode(body.code) : null;
    return c ? { value: c } : { code: 'CODE' };
}

// El nombre con que una persona ve a otra: el de su perfil (la primera palabra y la inicial del apellido si lo hay), nunca el celular ni el apodo privado
function shownName(raw) {
    const parts = String(raw == null ? '' : raw).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '';
    const first = Array.from(parts[0]).slice(0, 30).join('');
    const last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] : '';
    return last ? `${first} ${last.toUpperCase()}.` : first;
}

module.exports = { INVITE_TTL_MS, MAX_OPEN_INVITES, INVITES_PER_HOUR, TRIES_PER_HOUR, MAX_PEOPLE, LABEL_MAX, CODE_LEN, CODE_ALPHABET, SWITCH_KEY, newCode, normalizeCode, hashCode, readInvite, readCode, shownName };
