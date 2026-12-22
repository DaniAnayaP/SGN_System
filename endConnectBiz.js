'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 9 (lote 4): «TU NEGOCIO DESDE LA MISMA APP» — las reglas PURAS (sin base de datos). endConnectBizDb.js las usa; las rutas viven en endConnectBizRoutes.js (App 2) y en endConnectBusinessRoutes.js (Web y App 1).
//
// Qué es (maqueta «Conecta en Umbral», pantalla 8): quien atiende a los clientes de un negocio puede ver la bandeja de «Mensajes de clientes» desde la App 2, con un interruptor arriba «Particular | Mi negocio». La bandeja del lado Negocio
// tiene etiquetas, «asignada a» y «resuelta». Las etiquetas, la asignación y «resuelta» son del NEGOCIO (las ven y las cambian la Web, la App 1 y la App 2: es la MISMA información).
//
// Cómo se liga una persona con una cuenta del negocio (la parte delicada):
//   1. Quien tiene la cuenta del negocio (con su hoja «Mensajes de clientes» en el árbol) pide un CÓDIGO en la Web o en la App 1: dura 15 minutos y sirve UNA vez. En la base solo queda su huella.
//   2. La persona lo escribe en la App 2 (Conecta › Mi negocio). Queda una LIGA entre su cuenta de Umbral y ESA cuenta del negocio.
//   3. En CADA petición el servidor vuelve a leer la cuenta del negocio (activa, misma compañía, sin cierre forzado de sesiones) y recalcula sus permisos con el árbol de HOY. El negocio y el cliente salen SOLO de la liga: nada viene del navegador.
//   Cualquiera de los dos lados puede deshacer la liga. Los topes marcados con * son SUGERENCIA mía.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const cn = require('./endConnect');

const CODE_TTL_MS = 15 * 60 * 1000;     // el código dura 15 minutos
const MAX_OPEN_CODES = 3;               // * códigos abiertos a la vez por cuenta del negocio
const CODES_PER_HOUR = 10;              // * códigos que una cuenta puede pedir por hora
const TRIES_PER_HOUR = 20;              // * veces que una persona puede probar un código por hora (contra adivinar)
const MAX_LINKS = 10;                   // * ligas por persona
const CODE_LEN = 12;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I: 32 letras × 12 = 60 bits, con 20 intentos por hora y 15 minutos de vida
const TAGS = ['cita', 'urgente', 'duda', 'factura']; // * la lista fija de etiquetas (las de la maqueta)

function newCode() {
    let out = '';
    for (let i = 0; i < CODE_LEN; i += 1) out += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    return out;
}
// Lo que llega («ab3k-9xqm-…», en minúsculas, con espacios) → el código en mayúsculas, o null si no tiene la forma
function normalizeCode(raw) {
    if (typeof raw !== 'string' || raw.length > 60) return null;
    const code = raw.replace(/[\s-]+/g, '').toUpperCase();
    return code.length === CODE_LEN && Array.from(code).every((ch) => CODE_ALPHABET.includes(ch)) ? code : null;
}
const hashCode = (code) => crypto.createHash('sha256').update(`mi-conn-biz-link:${code}`).digest('hex');
const readCode = (body) => { const c = body && typeof body === 'object' ? normalizeCode(body.code) : null; return c ? { value: c } : { code: 'CODE' }; };

// El cambio de etiqueta / asignación / resuelta de una conversación. Cualquier combinación de: tag ('' quita la etiqueta), assignedTo (id de una cuenta del negocio; null quita), resolved (true/false).
// → { change } o { code: 'META' | 'TAG' | 'ASSIGN' | 'RESOLVED' }
function readMeta(body) {
    const b = body && typeof body === 'object' ? body : {};
    const change = {};
    if ('tag' in b) { if (typeof b.tag !== 'string' || (b.tag !== '' && !TAGS.includes(b.tag))) return { code: 'TAG' }; change.tag = b.tag; }
    if ('assignedTo' in b) {
        if (b.assignedTo !== null && !(Number.isInteger(b.assignedTo) && b.assignedTo > 0 && b.assignedTo < 1e12)) return { code: 'ASSIGN' };
        change.assignedTo = b.assignedTo;
    }
    if ('resolved' in b) { if (typeof b.resolved !== 'boolean') return { code: 'RESOLVED' }; change.resolved = b.resolved; }
    return Object.keys(change).length ? { change } : { code: 'META' };
}

// Los filtros de la bandeja del negocio: «Todas · Sin leer · Mías · Resueltas». «Mías» = asignadas a quien mira. Resueltas salen aparte: «Todas» y «Sin leer» no las traen.
function matchesFilter(row, filter, userId) {
    const m = row.meta || {};
    if (filter === 'resolved') return !!m.resolved;
    if (m.resolved) return false;
    if (filter === 'unread') return row.unread > 0;
    if (filter === 'mine') return m.assignedTo === userId;
    return true;
}
const countsOf = (rows, userId) => ({ all: rows.filter((r) => matchesFilter(r, 'all', userId)).length, unread: rows.filter((r) => matchesFilter(r, 'unread', userId)).length, mine: rows.filter((r) => matchesFilter(r, 'mine', userId)).length, resolved: rows.filter((r) => matchesFilter(r, 'resolved', userId)).length });

// El historial de la tabla «Mensajes de clientes» (ec-mensajes) cuando el negocio cambia una etiqueta, la asignación o «resuelta»: qué cambió y quién, NUNCA el texto de ningún mensaje.
// `log` = logTableChange del servidor (se inyecta para que esta capa siga sin depender del servidor). Lo usan la Web, la App 1 y la App 2: la misma anotación deja el mismo rastro.
const TAG_LABEL = { '': 'Sin etiqueta', cita: 'Cita', urgente: 'Urgente', duda: 'Duda', factura: 'Factura' };
function logMetaChange(log, { clientId, tableKey, threadId, before, after, by }) {
    if (typeof log !== 'function') return;
    const put = (fieldKey, oldValue, newValue) => { try { log({ clientId, tableKey, recordId: threadId, recordLabel: `Conversación #${threadId}`, action: 'update', fieldKey, oldValue, newValue, changedBy: by }); } catch (err) { console.error('[conecta] historial de etiquetas:', err && err.message); } };
    if (before.tag !== after.tag) put('main.colConnectMetaTag', TAG_LABEL[before.tag] || 'Sin etiqueta', TAG_LABEL[after.tag] || 'Sin etiqueta');
    if (before.assignedTo !== after.assignedTo) put('main.colConnectMetaAssigned', before.assignedName || 'Sin asignar', after.assignedName || 'Sin asignar');
    if (before.resolved !== after.resolved) put('main.colConnectMetaResolved', before.resolved ? 'Resuelta' : 'Abierta', after.resolved ? 'Resuelta' : 'Abierta');
}

module.exports = { logMetaChange, TAG_LABEL, CODE_TTL_MS, MAX_OPEN_CODES, CODES_PER_HOUR, TRIES_PER_HOUR, MAX_LINKS, CODE_LEN, CODE_ALPHABET, TAGS, newCode, normalizeCode, hashCode, readCode, readMeta, matchesFilter, countsOf, TEXT_MAX: cn.TEXT_MAX };
