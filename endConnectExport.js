'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, resto del lote 2: la descarga «Mis datos de Conecta» (texto). Solo reglas puras, sin base de datos (las rutas arman los datos en endConnectRoutes.js).
// Trae SOLO lo que la persona escribió (en espacios, en chats con otras personas y en chats con negocios), agrupado por conversación con el nombre que ella ya ve, más sus respuestas «Voy / No puedo».
// NUNCA trae lo que escribieron las demás personas ni los negocios, ni cuántas personas respondieron, ni celulares o correos. Las horas van en UTC (así se guardan); la tarjeta de un evento va con su fecha.
// ---------------------------------------------------------------------------
const EXPORT_CAP = 10000; // mensajes por tipo de conversación (los más recientes); de sobra para una persona y evita descargas gigantes
const REPLIES_CAP = 2000;

const TXT = {
    es: {
        title: 'Mis datos de Conecta (Umbral)',
        intro: 'Esto es lo que TÚ escribiste en Conecta, junto a cada conversación. No incluye lo que escribieron las demás personas ni los negocios.',
        spaces: 'Espacios', people: 'Chats con personas', biz: 'Chats con negocios', replies: 'Mis respuestas «Voy / No puedo»',
        none: '(nada)', gone: '(conversación que ya no está disponible)', goneSpace: '(espacio al que ya no perteneces)', goneBiz: '(negocio que ya no está disponible)', noName: '(sin nombre)',
        nick: 'tu apodo', event: 'Evento', note: 'Nota', yes: 'Voy', no: 'No puedo', cap: (n) => `(Se muestran solo los ${n} más recientes de este grupo.)`, utc: 'UTC',
    },
    en: {
        title: 'My Connect data (Umbral)',
        intro: 'This is what YOU wrote in Connect, next to each conversation. It does not include what other people or businesses wrote.',
        spaces: 'Spaces', people: 'Chats with people', biz: 'Chats with businesses', replies: 'My “Going / Can’t go” answers',
        none: '(nothing)', gone: '(conversation no longer available)', goneSpace: '(space you no longer belong to)', goneBiz: '(business no longer available)', noName: '(no name)',
        nick: 'your nickname', event: 'Event', note: 'Note', yes: 'Going', no: 'Can’t go', cap: (n) => `(Only the ${n} most recent of this group are shown.)`, utc: 'UTC',
    },
};

// «2026-12-22T10:15:00Z» → «2026-12-22 10:15 UTC»
const stamp = (iso, X) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(String(iso || '')) ? `${String(iso).slice(0, 10)} ${String(iso).slice(11, 16)} ${X.utc}` : '');
// Cuándo es un evento: «2026-12-30 19:00–21:00» (o el rango de días)
function whenOf(c) {
    if (!c || !c.day) return '';
    return `${c.day}${c.endDay && c.endDay !== c.day ? ` → ${c.endDay}` : ''}${c.startTime ? ` ${c.startTime}${c.endTime ? `–${c.endTime}` : ''}` : ''}`;
}
const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const cardLine = (c, X) => {
    if (!c) return '';
    const kind = c.kind === 'event' ? X.event : c.kind === 'note' ? X.note : String(c.kind || '');
    const when = c.kind === 'event' ? whenOf(c) : '';
    return `[${kind}] ${oneLine(c.title)}${when ? ` — ${when}` : ''}`;
};
// Una conversación: su nombre y sus mensajes (cada línea: fecha + texto y/o tarjeta; el texto de varias líneas se sangra)
function groupLines(g, X) {
    const out = [g.name, ...(g.nick ? [`  (${X.nick}: ${g.nick})`] : [])];
    g.items.forEach((it) => {
        const parts = [];
        if (it.text) parts.push(String(it.text).replace(/\r?\n/g, '\n      '));
        const c = cardLine(it.card, X);
        if (c) parts.push(c);
        out.push(`  ${stamp(it.at, X)}  ${parts.join('\n      ')}`);
    });
    out.push('');
    return out;
}
// data = { spaces: [{ name, nick, items:[{at,text,card}] }], people: [...], biz: [...], replies: [{ name, at, answer, title, day, endDay, startTime, endTime }], capped: { spaces, people, biz, replies } }
function buildText(data, lang) {
    const X = TXT[lang === 'en' ? 'en' : 'es'];
    const d = data || {};
    const lines = [X.title, '', X.intro, ''];
    const section = (label, groups, capped) => {
        lines.push(`== ${label} ==`, '');
        if (!groups || !groups.length) lines.push(X.none, '');
        else groups.forEach((g) => groupLines(g, X).forEach((l) => lines.push(l)));
        if (capped) lines.push(X.cap(capped), '');
    };
    const cap = d.capped || {};
    section(X.spaces, d.spaces, cap.spaces);
    section(X.people, d.people, cap.people);
    section(X.biz, d.biz, cap.biz);
    lines.push(`== ${X.replies} ==`, '');
    if (!d.replies || !d.replies.length) lines.push(X.none, '');
    else {
        d.replies.forEach((r) => lines.push(`  ${stamp(r.at, X)}  ${r.answer === 'yes' ? X.yes : X.no} — ${oneLine(r.title)}${whenOf(r) ? ` (${whenOf(r)})` : ''} · ${r.name}`));
        lines.push('');
    }
    if (cap.replies) lines.push(X.cap(cap.replies), '');
    return `\uFEFF${lines.join('\r\n')}\r\n`;
}
// Agrupa mensajes por conversación en el ORDEN en que apareció cada una por primera vez (ya vienen en orden de lectura)
function group(rows, keyOf, describe) {
    const map = new Map();
    rows.forEach((r) => {
        const k = keyOf(r);
        if (!map.has(k)) map.set(k, { ...describe(k), items: [] });
        map.get(k).items.push({ at: r.at, text: r.text, card: r.card });
    });
    return [...map.values()];
}

module.exports = { EXPORT_CAP, REPLIES_CAP, TXT, buildText, group, whenOf, stamp };
