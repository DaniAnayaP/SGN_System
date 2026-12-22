'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZAS 4 y 5 (lote 2): el CHAT DE UN ESPACIO y las TARJETAS dentro del chat. Las reglas PURAS (sin base de datos). endConnectSpaceDb.js las usa; las rutas viven en
// endConnectSpaceRoutes.js (las registra endConnectRoutes.js, así comparten el interruptor de Conecta y la llave de cifrado).
//
// Qué es (maqueta «Conecta en Umbral», decisiones 7 y 8 que Daniel aprobó, 2026-12-19): cada ESPACIO que ya existe en Umbral (Plan Equipo) se vuelve también una conversación de grupo dentro de Conecta.
//   · Escriben y leen SOLO las personas que SIGUEN dentro del espacio. Quien sale (o a quien quitan) deja de ver todo, lo nuevo y lo viejo; quien entra después NO ve lo que se dijo antes de entrar.
//   · Los mensajes se guardan CIFRADOS en el servidor (CONNECT_ENC_KEY, igual que en el chat con un negocio). No es cifrado de punta a punta y la app no lo promete.
//   · Aquí nunca se mueve dinero: un mensaje no puede llevar un número de tarjeta y NO existen tarjetas de gastos, saldos, facturas, préstamos ni inversiones (esos datos jamás van en un chat).
//   · «Visto»: cada persona puede apagar que los demás sepan cuándo leyó (y entonces ella tampoco ve el «visto» de los demás, como en un chat de todos los días). Con «visto» apagado queda ✓ enviado y ✓✓ entregado.
//   · TARJETAS (pieza 5): un evento de SU Calendario o una nota que YA compartió con el espacio. La tarjeta lleva solo una referencia y un resumen mínimo cifrado (título y fecha); abrirla lleva al servicio si la
//     persona lo tiene contratado y, si no, se ve con candado (nada se esconde).
// ---------------------------------------------------------------------------
const cn = require('./endConnect');

const PER_DAY_MAX = 300;                // mensajes que UNA persona manda a UN espacio en un día (tope contra abuso, no un límite del plan)
const CARD_KINDS = ['event', 'note'];   // las únicas tarjetas que existen: nunca de dinero
const CARD_TITLE_MAX = 80;              // letras del título que viaja dentro de la tarjeta
const LEVELS = ['name', 'full', 'one', 'mute']; // cuánto dice el aviso del teléfono de ESTE espacio; «mute» = ningún aviso
const LEVEL_DEFAULT = 'name';

const chars = (text) => Array.from(text).length;
const clipTitle = (raw) => { const a = Array.from(String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim()); return a.length > CARD_TITLE_MAX ? `${a.slice(0, CARD_TITLE_MAX - 1).join('')}…` : a.join(''); };

// Lo que manda la persona: { text } y/o { card: { kind, id } } y una clave de reintento. → { text, card, key } o { code }
//   EMPTY (nada que mandar), TOO_LONG (más de 1000 letras), CARD (parece un número de tarjeta bancaria), BAD_CARD (tarjeta que no existe)
function readSpaceMessage(body) {
    const b = body && typeof body === 'object' ? body : {};
    const key = typeof b.key === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(b.key) ? b.key : '';
    let card = null;
    if (b.card !== undefined && b.card !== null) {
        const c = b.card;
        if (typeof c !== 'object' || !CARD_KINDS.includes(c.kind) || !Number.isInteger(c.id) || c.id < 1) return { code: 'BAD_CARD' };
        card = { kind: c.kind, id: c.id };
    }
    let text = '';
    if (b.text !== undefined && b.text !== null && b.text !== '') {
        if (typeof b.text !== 'string') return { code: 'EMPTY' };
        text = cn.cleanText(b.text);
        if (chars(text) > cn.TEXT_MAX) return { code: 'TOO_LONG' };
        if (cn.looksLikeCard(text)) return { code: 'CARD' };
    }
    if (!text && !card) return { code: 'EMPTY' };
    return { text, card, key };
}
const readSpaceLevel = (body) => { const v = body && typeof body === 'object' ? body.level : undefined; return typeof v === 'string' && LEVELS.includes(v) ? { level: v } : { code: 'LEVEL' }; };
// «Voy / No puedo» (resto del lote 2): { messageId, answer } → { messageId, answer: 'yes' | 'no' | 'none' } o { code: 'BAD_REPLY' }
function readReply(body) {
    const b = body && typeof body === 'object' ? body : {};
    if (!Number.isInteger(b.messageId) || b.messageId < 1) return { code: 'BAD_REPLY' };
    if (b.answer !== 'yes' && b.answer !== 'no' && b.answer !== 'none') return { code: 'BAD_REPLY' };
    return { messageId: b.messageId, answer: b.answer };
}
const readReceipts = (body) => { const v = body && typeof body === 'object' ? body.receipts : undefined; return typeof v === 'boolean' ? { receipts: v } : { code: 'RECEIPTS' }; };

// El resumen mínimo de una tarjeta (lo único que se cifra y se guarda): solo texto corto y fechas, jamás montos ni contenido de notas
function cardSummary(kind, src) {
    if (kind === 'event') return { title: clipTitle(src.title), day: String(src.day || ''), endDay: String(src.endDay || ''), startTime: String(src.startTime || ''), endTime: String(src.endTime || ''), allDay: !src.startTime };
    return { title: clipTitle(src.title), list: !!src.list };
}

module.exports = { PER_DAY_MAX, CARD_KINDS, CARD_TITLE_MAX, LEVELS, LEVEL_DEFAULT, readSpaceMessage, readSpaceLevel, readReceipts, readReply, cardSummary, clipTitle };
