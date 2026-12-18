'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS (Daniel, 2026-12-18), PIEZA 1: notas y categorías solo de la persona, en la App 2 (/mi, «Umbral»). Aquí vive la lógica PURA (sin base de datos ni servidor): las listas permitidas,
// la lectura y validación de lo que llega de la pantalla y los topes. Las tablas y el interruptor global viven en endNotesDb.js, las rutas de la persona en endNotesRoutes.js y las del equipo de SGN en endNotesAdmin.js.
//
//   Reglas de producto (decididas por Daniel con «Me gusta, hazlo así»):
//   · Una nota tiene título, texto y/o una lista de pendientes (casillas) y puede estar en UNA categoría (o «Sin categoría») y fijada arriba.
//   · Las categorías llevan nombre, color e ícono de una lista fija (sin imágenes ni archivos: eso lo decide Daniel después).
//   · Nadie de SGN ni de ningún negocio lee las notas: el equipo de SGN solo ve conteos anónimos por mes.
//   · Los topes de fábrica (notas por persona, categorías por persona) son techos técnicos; SGN puede bajarlos o subirlos dentro de su techo fijo. No son parte de ningún plan (el precio y los límites comerciales los define Daniel).
//   · El aparato genera un `uid` por nota: repetirlo no duplica (captura sin internet).
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

const TITLE_MAX = 120;
const BODY_MAX = 20000;
const ITEM_MAX = 300;                       // texto de una casilla
const ITEMS_MAX = 200;                      // casillas por nota
const CAT_NAME_MAX = 30;
const MAX_NOTES_DEFAULT = 500;              // notas por persona (techo técnico, SGN lo cambia)
const MAX_NOTES_CEIL = 5000;
const MAX_CATS_DEFAULT = 12;                // categorías por persona
const MAX_CATS_CEIL = 40;
const PAGE_SIZE_DEFAULT = 50;
const PAGE_SIZE_MAX = 100;
const SNIPPET_MAX = 140;
const SEARCH_MAX = 60;
const UID_RE = ef.UID_RE;
// El color y el ícono de una categoría salen de listas fijas: la app los dibuja con su propia paleta (nunca texto libre ni imágenes)
const COLORS = ['blue', 'green', 'gold', 'red', 'violet', 'teal', 'pink', 'gray'];
const ICONS = ['home', 'briefcase', 'heart', 'cart', 'bulb', 'health', 'star', 'book'];
const FILTERS = ['all', 'pinned', 'lists'];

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

// ---- las casillas de una nota ----
// Cada casilla: { id (opcional: la que ya existe), text, done }. → { items } o { code }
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
        items.push({ id, text, done: it.done === true });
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
    es: { head: 'Mis notas de Umbral', exported: 'Descargado el', noCat: 'Sin categoría', pinned: 'fijada', noTitle: '(sin título)', created: 'Creada', edited: 'Editada', empty: 'No hay notas guardadas.', cats: 'Categorías' },
    en: { head: 'My Umbral notes', exported: 'Downloaded on', noCat: 'No category', pinned: 'pinned', noTitle: '(untitled)', created: 'Created', edited: 'Edited', empty: 'There are no saved notes.', cats: 'Categories' },
};
function buildText(data, lang, nowIso = new Date().toISOString()) {
    const w = TEXT_WORDS[lang === 'en' ? 'en' : 'es'];
    const lines = [`${w.head}`, `${w.exported} ${String(nowIso).slice(0, 10)}`, ''];
    if (data.categories.length) lines.push(`${w.cats}: ${data.categories.map((c) => c.name).join(', ')}`, '');
    if (!data.notes.length) lines.push(w.empty);
    for (const n of data.notes) {
        lines.push('--------------------------------', `${n.title || w.noTitle}${n.pinned ? ` (${w.pinned})` : ''}`, `[${n.category || w.noCat}]`);
        if (n.body) lines.push('', n.body);
        if (n.items.length) { lines.push(''); n.items.forEach((i) => lines.push(`  [${i.done ? 'x' : ' '}] ${i.text}`)); }
        lines.push('', `${w.created}: ${String(n.createdAt).slice(0, 10)} · ${w.edited}: ${String(n.updatedAt).slice(0, 10)}`, '');
    }
    return `﻿${lines.join('\r\n')}\r\n`;
}

module.exports = {
    buildText,
    TITLE_MAX, BODY_MAX, ITEM_MAX, ITEMS_MAX, CAT_NAME_MAX, MAX_NOTES_DEFAULT, MAX_NOTES_CEIL, MAX_CATS_DEFAULT, MAX_CATS_CEIL, PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX, SNIPPET_MAX, SEARCH_MAX,
    UID_RE, COLORS, ICONS, FILTERS,
    readId, cleanText, readCategory, readItems, readNote, isEmptyNote, snippet, readSearch, likeEscape,
};
