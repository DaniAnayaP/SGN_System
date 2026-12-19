'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 1 (persona ↔ negocio): las reglas PURAS (sin base de datos). endConnectDb.js las usa; las rutas (endConnectRoutes.js, endConnectBusinessRoutes.js) leen aquí lo que llega.
//
// Qué es (Daniel, 2026-12-19, «Sí» a las 11 recomendaciones de la maqueta «Conecta en Umbral»): la conversación entre una PERSONA (App 2) y un NEGOCIO donde ya es cliente. Reglas de quién escribe a quién:
//   · La persona escribe SOLO a los negocios donde ya es cliente (el vínculo de siempre: código del negocio + su PIN). Un negocio contesta SOLO dentro de una conversación que la persona abrió: en esta pieza el negocio no escribe primero
//     (los comunicados con «Enterado» son la pieza 2).
//   · Los mensajes se guardan CIFRADOS en el servidor (llave CONNECT_ENC_KEY, fieldCrypto.js). Eso NO es cifrado de punta a punta y la app lo dice así: no se promete.
//   · Conecta NO mueve dinero: un mensaje no puede llevar un número de tarjeta (13 a 19 dígitos seguidos) ni nada de pagos; SGN nunca guarda tarjetas.
//   · El negocio ve de la persona solo el nombre y el celular que ya le dio (celular tapado); la persona ve del negocio su nombre y el nombre de pila de quien contesta.
// ---------------------------------------------------------------------------

const TEXT_MAX = 1000;          // letras por mensaje
const PREVIEW_MAX = 80;         // letras de la vista previa en la bandeja
const PAGE_SIZE = 40;           // mensajes por página al abrir una conversación
const PER_DAY_MAX = 300;        // mensajes que UNA persona manda a UN negocio en un día (tope contra abuso, no un límite del plan)
const KEY_MAX = 64;             // largo de la clave de reintento
const SENDER_MAX = 40;          // el nombre de pila de quien contesta por el negocio
const SIDES = ['person', 'biz'];

const chars = (text) => Array.from(text).length;
// Un número de tarjeta: 13 a 19 dígitos, juntos o separados por espacios o guiones. Con el algoritmo de Luhn para no rechazar un teléfono o un folio cualquiera.
function looksLikeCard(text) {
    const matches = String(text).match(/\d(?:[ -]?\d){12,18}/g) || [];
    return matches.some((m) => {
        const digits = m.replace(/\D/g, '');
        if (digits.length < 13 || digits.length > 19) return false;
        let sum = 0;
        for (let i = 0; i < digits.length; i += 1) {
            let d = Number(digits[digits.length - 1 - i]);
            if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
            sum += d;
        }
        return sum % 10 === 0;
    });
}

// Un mensaje: sin caracteres de control (salvo el salto de línea), sin espacios de más, sin más de dos saltos seguidos.
function cleanText(raw) {
    return String(raw == null ? '' : raw)
        .replace(/\r\n?/g, '\n')
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
        .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
// { text } o { code }: EMPTY (vacío), TOO_LONG (más de 1000 letras), CARD (parece un número de tarjeta)
function readMessage(body) {
    const b = body && typeof body === 'object' ? body : {};
    if (typeof b.text !== 'string') return { code: 'EMPTY' };
    const text = cleanText(b.text);
    if (!text) return { code: 'EMPTY' };
    if (chars(text) > TEXT_MAX) return { code: 'TOO_LONG' };
    if (looksLikeCard(text)) return { code: 'CARD' };
    const key = typeof b.key === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(b.key) ? b.key : '';
    return { text, key };
}
const preview = (text) => { const one = String(text).replace(/\s+/g, ' ').trim(); const list = Array.from(one); return list.length > PREVIEW_MAX ? `${list.slice(0, PREVIEW_MAX - 1).join('')}…` : one; };
// El nombre de pila de quien contesta por el negocio (la persona no ve el apellido ni el usuario)
const firstName = (raw) => Array.from(String(raw == null ? '' : raw).trim().split(/\s+/)[0] || '').slice(0, SENDER_MAX).join('');

module.exports = { TEXT_MAX, PREVIEW_MAX, PAGE_SIZE, PER_DAY_MAX, KEY_MAX, SENDER_MAX, SIDES, readMessage, cleanText, looksLikeCard, preview, firstName };
