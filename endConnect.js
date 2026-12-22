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

// ---------------------------------------------------------------------------
// PIEZA 2 · COMUNICADOS CON «ENTERADO» (Daniel, 2026-12-19, decisión 10 de la maqueta «Conecta en Umbral»): el negocio manda el MISMO aviso a todos sus clientes ligados. NO se contesta dentro del comunicado: la persona da «Enterado» o
// se va a su chat con el negocio. El negocio solo ve CUÁNTOS dieron «Enterado» (nunca quién). Tope de comunicados por mes y por negocio: lo define el equipo de SGN en Web › UMBRAL › Conecta; SIN cifra por omisión (no se inventó ninguna).
// ---------------------------------------------------------------------------
const ANN_TITLE_MAX = 80;       // letras del título de un comunicado
const ANN_TEXT_MAX = 1000;      // letras del texto (el mismo tope que un mensaje)
const ANN_LIST_MAX = 100;       // comunicados que se devuelven por pantalla
const ANN_CAP_MAX = 1000;       // lo más alto que puede ponerse el tope mensual (para que un dedazo no deje un número absurdo)
const oneLine = (raw) => cleanText(raw).replace(/\s*\n+\s*/g, ' ').trim();
// { title, text, key } o { code }: TITLE (vacío), EMPTY (sin texto), TITLE_LONG, TOO_LONG (más de 1000 letras), CARD (parece un número de tarjeta)
function readAnnouncement(body) {
    const b = body && typeof body === 'object' ? body : {};
    const title = typeof b.title === 'string' ? oneLine(b.title) : '';
    if (!title) return { code: 'TITLE' };
    if (chars(title) > ANN_TITLE_MAX) return { code: 'TITLE_LONG' };
    const text = typeof b.text === 'string' ? cleanText(b.text) : '';
    if (!text) return { code: 'EMPTY' };
    if (chars(text) > ANN_TEXT_MAX) return { code: 'TOO_LONG' };
    if (looksLikeCard(title) || looksLikeCard(text)) return { code: 'CARD' };
    const key = typeof b.key === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(b.key) ? b.key : '';
    return { title, text, key };
}
// El tope mensual: '' o null = sin tope; un entero de 1 a ANN_CAP_MAX. → { cap: número | null } o { code: 'CAP' }
function readCap(raw) {
    if (raw === null || raw === undefined || raw === '') return { cap: null };
    const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d{1,5}$/.test(raw.trim()) ? Number(raw.trim()) : NaN);
    return Number.isInteger(n) && n >= 1 && n <= ANN_CAP_MAX ? { cap: n } : { code: 'CAP' };
}

// ---------------------------------------------------------------------------
// PIEZA 3 · AVISOS DE MENSAJES AL CELULAR (decisión 6): cuánto dice el aviso de la pantalla de bloqueo, POR CONVERSACIÓN. 'name' = «con el nombre» («Clínica Sonrisa Norte te escribió»; de fábrica en Conecta) · 'full' = «completo» (el nombre y
// las primeras palabras del mensaje) · 'one' = «solo un aviso» («Tienes un aviso nuevo», como el resto de Umbral). Un aviso de Conecta NUNCA lleva montos ni datos de dinero (un mensaje con número de tarjeta ni siquiera se guarda).
// ---------------------------------------------------------------------------
const NOTIFY_LEVELS = ['name', 'full', 'one'];
const NOTIFY_DEFAULT = 'name';
const PUSH_FULL_MAX = 90;       // letras del mensaje que salen en el aviso «completo»
const readLevel = (body) => { const v = body && typeof body === 'object' ? body.level : undefined; return typeof v === 'string' && NOTIFY_LEVELS.includes(v) ? { level: v } : { code: 'LEVEL' }; };

// ---------------------------------------------------------------------------
// PIEZA 6 · PERSONALIZAR UNA CONVERSACIÓN, FICHA, BLOQUEAR Y REPORTAR (lote 3, decisiones 6 y 9 de la maqueta «Conecta en Umbral»): lo que ves TÚ y nadie más. Apodo («Nombre que ves»), color y fondo de la conversación, fijarla arriba y
// silenciarla (por un rato o hasta que la cambies). Bloquear a un negocio = dejas de recibir sus mensajes, avisos y comunicados, y el equipo de Umbral recibe el reporte (sin tu nombre en la pantalla del equipo).
// PIEZA 7 · TU ESTADO Y «NO MOLESTAR» + EL BUSCADOR: el estado lo ven solo «tus personas» (o nadie); un negocio nunca lo ve. «No molestar» calla los avisos de Conecta hasta la hora que elijas. El buscador solo mira LO TUYO.
// Los topes y las opciones marcadas con * en la maqueta/informe son SUGERENCIA mía (no las pidió Daniel): apodo 40 letras, nota del reporte 300, mensajes que se revisan por conversación al buscar 500.
// ---------------------------------------------------------------------------
const NICK_MAX = 40;
const REPORT_NOTE_MAX = 300;
const COLORS = ['#7C4DCC', '#2A62C9', '#1F7A4D', '#B7791F', '#C43A3F', '#C0467A']; // los seis de la maqueta (pantalla 9); '' = el color de Apariencia
const BGS = ['', 'dots', 'soft'];                                                       // liso (de fábrica) · puntitos · degradado suave
const PREF_KINDS = ['biz', 'space', 'person'];
const FOREVER = '9999-12-31T00:00:00Z';                                                 // «silenciar hasta que yo lo cambie»
const MUTE_MAX_DAYS = 400;                                                              // lo más lejos que se puede fijar una hora de silencio (un dedazo no deja el chat mudo «para siempre» sin saberlo)
const REPORT_REASONS = ['spam', 'unknown', 'inappropriate', 'other'];                   // * motivos: sugerencia mía
const STATES = ['available', 'work', 'meeting', 'dnd'];                                 // Disponible · En el trabajo · En una junta · No molestar
const STATUS_VISIBLE = ['people', 'nobody'];                                            // «Mis personas» (de fábrica) o «Nadie»; los negocios nunca lo ven
const SEARCH_MIN = 2; const SEARCH_MAX = 60; const SEARCH_SCAN = 500; const SEARCH_RESULTS = 20; const SEARCH_PER_THREAD = 5; const SEARCH_BUDGET = 3000; // * topes míos: mensajes revisados por conversación y en total (se descifran uno a uno)
const isoOk = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(s) && !Number.isNaN(Date.parse(s));
const isoNorm = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
// Cambios PARCIALES de una conversación: solo lo que llega. → { change: { nick?, color?, bg?, pin?, mute?: { until } | { off: true } } } o { code }: PREF (nada que cambiar o algo no válido), NICK_LONG, MUTE (hora pasada o muy lejana)
function readPref(body, nowMs = Date.now()) {
    const b = body && typeof body === 'object' ? body : {};
    const change = {};
    if ('nick' in b) {
        if (typeof b.nick !== 'string') return { code: 'PREF' };
        const nick = oneLine(b.nick);
        if (chars(nick) > NICK_MAX) return { code: 'NICK_LONG' };
        if (looksLikeCard(nick)) return { code: 'CARD' };
        change.nick = nick;
    }
    if ('color' in b) { if (typeof b.color !== 'string' || (b.color !== '' && !COLORS.includes(b.color))) return { code: 'PREF' }; change.color = b.color; }
    if ('bg' in b) { if (typeof b.bg !== 'string' || !BGS.includes(b.bg)) return { code: 'PREF' }; change.bg = b.bg; }
    if ('pin' in b) { if (typeof b.pin !== 'boolean') return { code: 'PREF' }; change.pin = b.pin; }
    if ('mute' in b) {
        const m = b.mute;
        if (!m || typeof m !== 'object') return { code: 'PREF' };
        if (m.off === true) change.mute = { off: true };
        else if (m.forever === true) change.mute = { until: FOREVER };
        else {
            if (!isoOk(m.until)) return { code: 'MUTE' };
            const t = Date.parse(m.until);
            if (t <= nowMs || t > nowMs + MUTE_MAX_DAYS * 86400000) return { code: 'MUTE' };
            change.mute = { until: isoNorm(t) };
        }
    }
    return Object.keys(change).length ? { change } : { code: 'PREF' };
}
// ¿Sigue silenciada? (la hora de silencio aún no llega)
const muteActive = (until, nowMs = Date.now()) => !!until && Date.parse(until) > nowMs;
// Bloquear y reportar: el motivo y una nota opcional. → { reason, note } o { code }: REASON, NOTE_LONG, CARD
function readReport(body) {
    const b = body && typeof body === 'object' ? body : {};
    if (typeof b.reason !== 'string' || !REPORT_REASONS.includes(b.reason)) return { code: 'REASON' };
    const note = typeof b.note === 'string' ? cleanText(b.note) : '';
    if (chars(note) > REPORT_NOTE_MAX) return { code: 'NOTE_LONG' };
    if (note && looksLikeCard(note)) return { code: 'CARD' };
    return { reason: b.reason, note };
}
// Tu estado. «No molestar» (dnd) lleva hora de fin; los demás estados no caducan. → { state, until, visibleTo } o { code }: STATE, UNTIL (hora pasada, muy lejana o faltante en «No molestar»), VISIBLE
function readStatus(body, nowMs = Date.now()) {
    const b = body && typeof body === 'object' ? body : {};
    if (typeof b.state !== 'string' || !STATES.includes(b.state)) return { code: 'STATE' };
    const visibleTo = b.visibleTo === undefined ? 'people' : b.visibleTo;
    if (!STATUS_VISIBLE.includes(visibleTo)) return { code: 'VISIBLE' };
    let until = '';
    if (b.state === 'dnd') {
        if (!isoOk(b.until)) return { code: 'UNTIL' };
        const t = Date.parse(b.until);
        if (t <= nowMs || t > nowMs + 7 * 86400000) return { code: 'UNTIL' }; // * hasta 7 días: sugerencia mía
        until = isoNorm(t);
    }
    return { state: b.state, until, visibleTo };
}
// El buscador: sin mayúsculas ni acentos, y con el mínimo/máximo de letras. → { q (original limpio), norm } o { code: 'QUERY' }
const fold = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function readQuery(raw) {
    const q = oneLine(typeof raw === 'string' ? raw : '');
    const n = chars(q);
    if (n < SEARCH_MIN || n > SEARCH_MAX) return { code: 'QUERY' };
    return { q, norm: fold(q) };
}
// Un trozo del texto alrededor de la coincidencia (para enseñar por qué salió)
function snippet(text, norm, span = 60) {
    const flat = String(text || '').replace(/\s+/g, ' ').trim();
    const folded = fold(flat);
    const i = folded.indexOf(norm);
    if (i < 0) return preview(flat);
    const list = Array.from(flat);
    // fold() puede acortar letras sueltas; para el recorte se usa la misma posición (suficiente para un resumen)
    const from = Math.max(0, i - Math.floor(span / 3)); const to = Math.min(list.length, from + span);
    return `${from > 0 ? '…' : ''}${list.slice(from, to).join('')}${to < list.length ? '…' : ''}`;
}

module.exports = {
    TEXT_MAX, PREVIEW_MAX, PAGE_SIZE, PER_DAY_MAX, KEY_MAX, SENDER_MAX, SIDES, readMessage, cleanText, looksLikeCard, preview, firstName,
    ANN_TITLE_MAX, ANN_TEXT_MAX, ANN_LIST_MAX, ANN_CAP_MAX, readAnnouncement, readCap, NOTIFY_LEVELS, NOTIFY_DEFAULT, PUSH_FULL_MAX, readLevel,
    NICK_MAX, REPORT_NOTE_MAX, COLORS, BGS, PREF_KINDS, FOREVER, MUTE_MAX_DAYS, REPORT_REASONS, STATES, STATUS_VISIBLE, SEARCH_MIN, SEARCH_MAX, SEARCH_SCAN, SEARCH_RESULTS, SEARCH_PER_THREAD, SEARCH_BUDGET,
    readPref, muteActive, readReport, readStatus, readQuery, fold, snippet, oneLine,
};
