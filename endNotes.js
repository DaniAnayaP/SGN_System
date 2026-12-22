'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS (Daniel, 2026-12-18), PIEZA 1: notas y categorías solo de la persona, en la App 2 (/mi, «Umbral»). Aquí vive la lógica PURA (sin base de datos ni servidor): las listas permitidas,
// la lectura y validación de lo que llega de la pantalla (el tamaño de cada campo). Las tablas y el interruptor global viven en endNotesDb.js, las rutas de la persona en endNotesRoutes.js y las del equipo de SGN en endNotesAdmin.js.
//
//   Reglas de producto (decididas por Daniel con «Me gusta, hazlo así»):
//   · Una nota tiene título, texto y/o una lista de pendientes (casillas) y puede estar en UNA categoría (o «Sin categoría») y fijada arriba.
//   · Las categorías llevan nombre, color e ícono de una lista fija (sin imágenes ni archivos: eso lo decide Daniel después).
//   · Nadie de SGN ni de ningún negocio lee las notas: el equipo de SGN solo ve conteos anónimos por mes.
//   · SIN topes de cantidad (Daniel, 2026-12-18: «No debe tener topes»): cada persona puede tener las notas y categorías que quiera. Solo se valida el TAMAÑO de cada campo (título, texto, pendientes), que protege a la base y no limita cuántas notas hay.
//   · El aparato genera un `uid` por nota: repetirlo no duplica (captura sin internet).
//   · PIEZA 2 (Daniel, 2026-12-18, «cronograma, avances, fechas, filtros, eventos»): cada nota tiene una FORMA (nota, lista, plan o evento), un ESTADO (por hacer, en curso, hecho, pausada), una prioridad (0-3), fechas de inicio y fin (día «AAAA-MM-DD»), hora y lugar (eventos)
//     y cada paso de un plan puede traer su fecha. «Atrasada» NUNCA se guarda: se calcula con el día de HOY del aparato (el aparato manda `today`; sin él, el día UTC). El avance sale de los pasos marcados y el historial se DERIVA (sin tabla nueva).
//     Las ventanas de fecha son «Hoy», «Próximos 7 días» y «Lo que falta del mes» (desde hoy, no semana de lunes a domingo).
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

const TITLE_MAX = 120;
const BODY_MAX = 20000;
const ITEM_MAX = 300;                       // texto de una casilla
const ITEMS_MAX = 200;                      // casillas por nota
const CAT_NAME_MAX = 30;
const PAGE_SIZE_DEFAULT = 50;
const PAGE_SIZE_MAX = 100;
const SNIPPET_MAX = 140;
const SEARCH_MAX = 60;
const UID_RE = ef.UID_RE;
// El color y el ícono de una categoría salen de listas fijas: la app los dibuja con su propia paleta (nunca texto libre ni imágenes)
const COLORS = ['blue', 'green', 'gold', 'red', 'violet', 'teal', 'pink', 'gray'];
const ICONS = ['home', 'briefcase', 'heart', 'cart', 'bulb', 'health', 'star', 'book'];
const FILTERS = ['all', 'pinned', 'lists'];
// Notas con fechas y avance (Daniel, 2026-12-18): la «forma» de una nota, su estado, su prioridad y sus fechas. Son listas fijas; «Atrasada» NO se guarda: se calcula con la fecha de hoy de la persona.
const KINDS = ['note', 'list', 'plan', 'event'];
const STATUSES = ['todo', 'doing', 'done', 'paused'];
const WHENS = ['late', 'today', 'week', 'month', 'none'];
// «¿Qué tan importante es?» (Inicio de Umbral, 2026-12-22): OTRO dato distinto de la prioridad de arriba. Lo decide la dueña al crear/editar una nota con fecha; NULL = «Automática» (Umbral decide con sus reglas). Es solo de la dueña: ni editores ni personas con quienes se comparte la nota la ven ni la cambian.
const IMPORTANCE = ['urgent', 'important', 'low'];
const PRIORITIES = [0, 1, 2, 3];            // 0 = sin prioridad, 1 = baja, 2 = media, 3 = alta
const PLACE_MAX = 120;

const oneLine = ef.oneLine;
const chars = ef.chars;
const readId = (raw) => (/^\d{1,12}$/.test(String(raw == null ? '' : raw)) ? Number(raw) : 0);
// El texto largo conserva sus saltos de línea; solo se quitan los caracteres de control raros y los espacios sobrantes al final de cada línea
const cleanText = (raw) => String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, '').replace(/[ \t]+\n/g, '\n').replace(/^\n+|\n+$/g, '');

// ---- una categoría ----
// input = lo que mandó la pantalla; partial = en una edición solo se revisa lo que venía. → { fields } o { code }
function readCategory(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial || b.name !== undefined) {
        if (typeof b.name !== 'string') return { code: 'CAT_NAME' };
        const name = oneLine(b.name);
        if (!name || chars(name) > CAT_NAME_MAX) return { code: 'CAT_NAME' };
        out.name = name;
    }
    if (!partial || b.color !== undefined) { if (typeof b.color !== 'string' || !COLORS.includes(b.color)) return { code: 'CAT_COLOR' }; out.color = b.color; }
    if (!partial || b.icon !== undefined) { if (typeof b.icon !== 'string' || !ICONS.includes(b.icon)) return { code: 'CAT_ICON' }; out.icon = b.icon; }
    return { fields: out };
}

// ---- fechas (día calendario, sin zona horaria: «2026-12-24» es el 24 de diciembre para quien lo escribió) ----
// '' = sin fecha; null = no es una fecha válida (año 2000 a 2100)
function readDay(raw) {
    if (raw === undefined || raw === null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (!m) return null;
    const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3]);
    if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1) return null;
    const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return d <= last ? raw : null;
}
// La hora «HH:MM» de 24 horas; '' = sin hora; null = no válida
function readClock(raw) {
    if (raw === undefined || raw === null || raw === '') return '';
    return typeof raw === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : null;
}
const dayAdd = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Las ventanas de fechas a partir del día de hoy de la persona (la pantalla lo manda; sin él, el día UTC): «hoy», «los próximos 7 días» (hoy y los 6 siguientes) y «lo que falta del mes» (de hoy al último día del mes). Lo ya pasado no entra: si no se terminó, es «atrasada».
function readToday(raw) { return readDay(raw) || new Date().toISOString().slice(0, 10); }
function windowOf(when, today) {
    if (when === 'today') return { from: today, to: today };
    if (when === 'week') return { from: today, to: dayAdd(today, 6) };
    if (when === 'month') { const y = Number(today.slice(0, 4)); const m = Number(today.slice(5, 7)); return { from: today, to: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) }; }
    return null;
}
// Lo que dicen las reglas entre campos: el fin no puede ser antes del inicio; un evento lleva su día; la hora necesita un día. → código o ''
function checkShape({ kind, startOn, endOn, startTime }) {
    if (startOn && endOn && endOn < startOn) return 'DATES';
    if (kind === 'event' && !startOn) return 'EVENT_DATE';
    if (startTime && !startOn) return 'TIME_NEEDS_DATE';
    return '';
}
// El día límite de una nota: su fin, o su inicio si no tiene fin ('' = sin fecha)
const dueOf = (n) => n.endOn || n.startOn || '';
// «Atrasada» no se guarda: una nota que no es evento, no está hecha ni en pausa y ya pasó su día límite
const isLate = (n, today) => n.kind !== 'event' && n.status !== 'done' && n.status !== 'paused' && !!dueOf(n) && dueOf(n) < today;
// Una nota «lleva seguimiento» si es plan o evento, tiene alguna fecha o ya no está en «Por hacer»: solo entonces se le pinta estado (así una lista del súper no se llena de etiquetas)
const isTracked = (n) => n.kind === 'plan' || n.kind === 'event' || !!n.startOn || !!n.endOn || n.status !== 'todo';
// El avance: por los pasos marcados; sin pasos, 100 si está hecha y 0 si no
const progressOf = (itemsTotal, itemsDone, status) => (itemsTotal ? Math.round((itemsDone / itemsTotal) * 100) : status === 'done' ? 100 : 0);
// El estado que se pone SOLO cuando se marcan pasos (solo a notas con seguimiento): el primer paso la pasa a «En curso», todos los pasos a «Hecho» y desmarcar uno de una «Hecha» la regresa a «En curso»
function autoStatus(status, itemsTotal, itemsDone) {
    if (!itemsTotal) return status;
    if (itemsDone === itemsTotal) return 'done';
    if (status === 'done') return 'doing';
    if (itemsDone > 0 && status === 'todo') return 'doing';
    return status;
}

// ---- las casillas de una nota ----
// Cada casilla: { id (opcional: la que ya existe), text, done, dueOn (opcional: su día) }. → { items } o { code }
function readItems(raw) {
    if (!Array.isArray(raw) || raw.length > ITEMS_MAX) return { code: 'ITEMS' };
    const items = [];
    const seen = new Set();
    for (const it of raw) {
        if (!it || typeof it !== 'object') return { code: 'ITEMS' };
        if (typeof it.text !== 'string') return { code: 'ITEM_TEXT' };
        const text = oneLine(it.text);
        if (!text) continue;                                   // una casilla vacía se descarta, no es un error
        if (chars(text) > ITEM_MAX) return { code: 'ITEM_TEXT' };
        const id = it.id === undefined || it.id === null || it.id === '' ? 0 : readId(it.id);
        if (it.id !== undefined && it.id !== null && it.id !== '' && !id) return { code: 'ITEMS' };
        if (id) { if (seen.has(id)) return { code: 'ITEMS' }; seen.add(id); }
        if (it.done !== undefined && typeof it.done !== 'boolean') return { code: 'ITEMS' };
        const dueOn = it.dueOn === undefined ? undefined : readDay(it.dueOn);   // sin dueOn = no se toca su día (una pantalla vieja no lo borra)
        if (dueOn === null) return { code: 'ITEM_DATE' };
        items.push({ id, text, done: it.done === true, dueOn });
    }
    return { items };
}

// ---- una nota ----
// → { fields: { uid?, title?, body?, catId? (0 = sin categoría), pinned?, items? } } o { code }
function readNote(input, { partial = false } = {}) {
    const b = input && typeof input === 'object' ? input : {};
    const out = {};
    if (!partial) {
        if (typeof b.uid !== 'string' || !UID_RE.test(b.uid)) return { code: 'UID' };
        out.uid = b.uid;
    }
    if (b.title !== undefined) {
        if (typeof b.title !== 'string') return { code: 'TITLE' };
        const title = oneLine(b.title);
        if (chars(title) > TITLE_MAX) return { code: 'TITLE' };
        out.title = title;
    } else if (!partial) out.title = '';
    if (b.body !== undefined) {
        if (typeof b.body !== 'string') return { code: 'BODY' };
        const body = cleanText(b.body);
        if (chars(body) > BODY_MAX) return { code: 'BODY' };
        out.body = body;
    } else if (!partial) out.body = '';
    if (b.catId !== undefined) {
        if (b.catId === null || b.catId === '' || b.catId === 0 || b.catId === '0') out.catId = 0;
        else { const id = readId(b.catId); if (!id) return { code: 'CAT' }; out.catId = id; }
    } else if (!partial) out.catId = 0;
    if (b.pinned !== undefined) { if (typeof b.pinned !== 'boolean') return { code: 'PINNED' }; out.pinned = b.pinned; }
    if (b.items !== undefined) { const r = readItems(b.items); if (r.code) return { code: r.code }; out.items = r.items; }
    // la forma, el estado, la prioridad y las fechas (sin ellos, una nota es «Nota», «Por hacer», sin prioridad ni fechas)
    if (b.kind !== undefined) { if (typeof b.kind !== 'string' || !KINDS.includes(b.kind)) return { code: 'KIND' }; out.kind = b.kind; }
    if (b.status !== undefined) { if (typeof b.status !== 'string' || !STATUSES.includes(b.status)) return { code: 'STATUS' }; out.status = b.status; }
    if (b.priority !== undefined) { if (!Number.isInteger(b.priority) || !PRIORITIES.includes(b.priority)) return { code: 'PRIORITY' }; out.priority = b.priority; }
    if (b.importance !== undefined) { if (b.importance === null || b.importance === '') out.importance = null; else if (typeof b.importance === 'string' && IMPORTANCE.includes(b.importance)) out.importance = b.importance; else return { code: 'IMPORTANCE' }; }
    if (b.startOn !== undefined) { const v = readDay(b.startOn); if (v === null) return { code: 'DATE' }; out.startOn = v; }
    if (b.endOn !== undefined) { const v = readDay(b.endOn); if (v === null) return { code: 'DATE' }; out.endOn = v; }
    if (b.startTime !== undefined) { const v = readClock(b.startTime); if (v === null) return { code: 'TIME' }; out.startTime = v; }
    if (b.place !== undefined) { if (typeof b.place !== 'string') return { code: 'PLACE' }; const place = oneLine(b.place); if (chars(place) > PLACE_MAX) return { code: 'PLACE' }; out.place = place; }
    return { fields: out };
}

// Una nota sin título, sin texto y sin casillas no se guarda (no hay nada que guardar)
const isEmptyNote = (fields, existing) => {
    const title = fields.title !== undefined ? fields.title : existing ? existing.title : '';
    const body = fields.body !== undefined ? fields.body : existing ? existing.body : '';
    const items = fields.items !== undefined ? fields.items : existing ? existing.items || [] : [];
    return !title && !body && !items.length;
};

// Un pedazo del texto para la lista (sin saltos de línea)
function snippet(body) {
    const flat = String(body || '').replace(/\s+/g, ' ').trim();
    const list = Array.from(flat);
    return list.length > SNIPPET_MAX ? `${list.slice(0, SNIPPET_MAX).join('')}…` : flat;
}

// Lo que se busca: sin comodines de SQL y con un tope de largo
function readSearch(raw) {
    const q = oneLine(typeof raw === 'string' ? raw : '');
    return Array.from(q).slice(0, SEARCH_MAX).join('');
}
const likeEscape = (text) => String(text).replace(/[\\%_]/g, (m) => `\\${m}`);

// «Descargar mis notas»: un texto simple que se lee en cualquier aparato (con BOM para que el Bloc de notas de Windows respete los acentos)
const TEXT_WORDS = {
    es: { head: 'Mis notas de Umbral', exported: 'Descargado el', noCat: 'Sin categoría', pinned: 'fijada', noTitle: '(sin título)', created: 'Creada', edited: 'Editada', empty: 'No hay notas guardadas.', cats: 'Categorías', starts: 'Empieza', ends: 'Termina', day: 'Día', place: 'Lugar', priority: 'Prioridad', due: 'para el',
        kind: { note: 'Nota', list: 'Lista', plan: 'Plan', event: 'Evento' }, status: { todo: 'Por hacer', doing: 'En curso', done: 'Hecho', paused: 'Pausada' }, prio: { 1: 'baja', 2: 'media', 3: 'alta' }, importance: 'Importancia', imp: { urgent: 'Urgente', important: 'Importante', low: 'No importante' } },
    en: { head: 'My Umbral notes', exported: 'Downloaded on', noCat: 'No category', pinned: 'pinned', noTitle: '(untitled)', created: 'Created', edited: 'Edited', empty: 'There are no saved notes.', cats: 'Categories', starts: 'Starts', ends: 'Ends', day: 'Day', place: 'Place', priority: 'Priority', due: 'due',
        kind: { note: 'Note', list: 'List', plan: 'Plan', event: 'Event' }, status: { todo: 'To do', doing: 'In progress', done: 'Done', paused: 'Paused' }, prio: { 1: 'low', 2: 'medium', 3: 'high' }, importance: 'Importance', imp: { urgent: 'Urgent', important: 'Important', low: 'Not important' } },
};
function buildText(data, lang, nowIso = new Date().toISOString()) {
    const w = TEXT_WORDS[lang === 'en' ? 'en' : 'es'];
    const lines = [`${w.head}`, `${w.exported} ${String(nowIso).slice(0, 10)}`, ''];
    if (data.categories.length) lines.push(`${w.cats}: ${data.categories.map((c) => c.name).join(', ')}`, '');
    if (!data.notes.length) lines.push(w.empty);
    for (const n of data.notes) {
        lines.push('--------------------------------', `${n.title || w.noTitle}${n.pinned ? ` (${w.pinned})` : ''}`, `[${n.category || w.noCat}] · ${w.kind[n.kind] || w.kind.note} · ${w.status[n.status] || w.status.todo}${n.priority ? ` · ${w.priority}: ${w.prio[n.priority]}` : ''}${n.importance ? ` · ${w.importance}: ${w.imp[n.importance]}` : ''}`);
        if (n.kind === 'event' && n.startOn) lines.push(`${w.day}: ${n.startOn}${n.startTime ? ` ${n.startTime}` : ''}${n.place ? ` · ${w.place}: ${n.place}` : ''}`);
        else if (n.startOn || n.endOn) lines.push(`${n.startOn ? `${w.starts}: ${n.startOn}` : ''}${n.startOn && n.endOn ? ' · ' : ''}${n.endOn ? `${w.ends}: ${n.endOn}` : ''}`);
        if (n.body) lines.push('', n.body);
        if (n.items.length) { lines.push(''); n.items.forEach((i) => lines.push(`  [${i.done ? 'x' : ' '}] ${i.text}${i.dueOn ? ` (${w.due} ${i.dueOn})` : ''}`)); }
        lines.push('', `${w.created}: ${String(n.createdAt).slice(0, 10)} · ${w.edited}: ${String(n.updatedAt).slice(0, 10)}`, '');
    }
    return `﻿${lines.join('\r\n')}\r\n`;
}

module.exports = {
    buildText,
    TITLE_MAX, BODY_MAX, ITEM_MAX, ITEMS_MAX, CAT_NAME_MAX, PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX, SNIPPET_MAX, SEARCH_MAX,
    UID_RE, COLORS, ICONS, FILTERS, KINDS, STATUSES, WHENS, PRIORITIES, IMPORTANCE, PLACE_MAX,
    readId, cleanText, readCategory, readItems, readNote, isEmptyNote, snippet, readSearch, likeEscape,
    readDay, readClock, readToday, dayAdd, windowOf, checkShape, dueOf, isLate, isTracked, progressOf, autoStatus,
};
