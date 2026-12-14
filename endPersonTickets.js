'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · PEDIR SOPORTE (Daniel, 2026-12-14: «en ayuda y soporte… pedir soporte, como lo hacemos en el sistema web»). Lógica PURA: qué se le pide a la persona, qué tanto la frena, los estados y los topes.
//   La persona manda lo que escribe, dónde pasó y hasta 3 capturas; nadie de soporte abre su cuenta ni ve sus montos. Soporte de SGN responde desde la pantalla «Soporte de Mi cartera» (pestaña «Solicitudes»).
//   Estados: Recibida → En revisión → En trabajo → Por confirmar (soporte cree que ya quedó) → Cerrada (la persona confirma, o la cierra soporte). «Todavía no» la regresa a En revisión.
// ---------------------------------------------------------------------------
const IMPACTS = ['blocked', 'trouble', 'annoying', 'question']; // No puedo usar la app · Puedo seguir, pero con problemas · Me estorba, pero puede esperar · Es una duda o una mejora
const STATES = ['received', 'review', 'working', 'confirm', 'closed'];
const OPEN_STATES = ['received', 'review', 'working', 'confirm'];
const TEXT_MIN = 10;
const TEXT_MAX = 1000;
const WHERE_MAX = 60;
const REPLY_MAX = 1000;
const NOTE_MAX = 500;
const FILES_MAX = 3;
const FILE_MAX_BYTES = 6 * 1024 * 1024;           // lo que llega (la página ya lo reduce); el servidor lo vuelve a reducir y lo guarda en JPEG
const FILE_DATA_URL_MAX = Math.ceil(FILE_MAX_BYTES * 4 / 3) + 64;
const FILE_SIDE = 1280;                           // lado mayor al guardar la captura
const OPEN_MAX = 5;                               // solicitudes abiertas a la vez por persona
const PER_HOUR_MAX = 10;                          // solicitudes nuevas por hora por persona
const NOTICE_DAYS = 14;                           // cuánto tiempo sale en la campana lo que soporte contestó

const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
// Texto libre de varias líneas: sin caracteres de control (salvo el salto de línea), sin espacios al final de cada línea y máximo 2 saltos seguidos
const multiLine = (raw) => String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();

// Lo que manda la pantalla al pedir soporte. → { code } con el primer error, o { fields: { impact, where, text } }
function readNew(body) {
    const b = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
    if (!b) return { code: 'TEXT' };
    if (typeof b.impact !== 'string' || !IMPACTS.includes(b.impact)) return { code: 'IMPACT' };
    if (typeof b.text !== 'string') return { code: 'TEXT' };
    const text = multiLine(b.text);
    if (chars(text) < TEXT_MIN) return { code: 'TEXT' };
    if (chars(text) > TEXT_MAX) return { code: 'TEXT_LONG' };
    let where = '';
    if (b.where !== undefined && b.where !== null) {
        if (typeof b.where !== 'string') return { code: 'WHERE' };
        where = oneLine(b.where);
        if (chars(where) > WHERE_MAX) return { code: 'WHERE' };
    }
    return { fields: { impact: b.impact, where, text } };
}
// «¿Ya quedó resuelto?»: { resolved: true | false, note? } → { code } o { resolved, note }
function readResolve(body) {
    const b = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
    if (!b || typeof b.resolved !== 'boolean') return { code: 'RESOLVED' };
    let note = '';
    if (b.note !== undefined && b.note !== null) {
        if (typeof b.note !== 'string') return { code: 'NOTE' };
        note = multiLine(b.note);
        if (chars(note) > NOTE_MAX) return { code: 'NOTE' };
    }
    return { resolved: b.resolved, note: b.resolved ? '' : note };
}
// Lo que contesta soporte: texto y/o cambio de estado (al menos uno) → { code } o { body, status }
function readReply(body) {
    const b = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
    if (!b) return { code: 'EMPTY' };
    let text = '';
    if (b.body !== undefined && b.body !== null) {
        if (typeof b.body !== 'string') return { code: 'BODY' };
        text = multiLine(b.body);
        if (chars(text) > REPLY_MAX) return { code: 'BODY_LONG' };
    }
    let status = '';
    if (b.status !== undefined && b.status !== null && b.status !== '') {
        if (typeof b.status !== 'string' || !STATES.includes(b.status)) return { code: 'STATUS' };
        status = b.status;
    }
    if (!text && !status) return { code: 'EMPTY' };
    return { body: text, status };
}
const isOpen = (status) => OPEN_STATES.includes(status);

module.exports = {
    IMPACTS, STATES, OPEN_STATES, TEXT_MIN, TEXT_MAX, WHERE_MAX, REPLY_MAX, NOTE_MAX, FILES_MAX, FILE_MAX_BYTES, FILE_DATA_URL_MAX, FILE_SIDE, OPEN_MAX, PER_HOUR_MAX, NOTICE_DAYS,
    oneLine, chars, multiLine, readNew, readResolve, readReply, isOpen,
};
