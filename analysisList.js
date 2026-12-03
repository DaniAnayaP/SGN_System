'use strict';
// ---------------------------------------------------------------------------
// Análisis con LLAVE PROPIA (Daniel, 2026-12-03, «Sí, constrúyelo con las recomendaciones»): en vez de sacar los renglones y las llaves de un archivo (registro), la persona carga SU lista (pegada desde Excel o un .xlsx/.csv, la primera fila trae los
// nombres de las columnas) y el análisis solo revisa esos renglones; después consulta, por la llave, lo que quiera de los archivos.
// El motor (analysisBuild.js) no cambia: la lista se ve como un archivo más —el «archivo virtual» @lista— con sus columnas y renglones; las columnas base del análisis son columnas de la lista y las marcadas «llave» identifican cada renglón.
// Este archivo es lógica pura (sin base de datos): limpiar lo que manda la pantalla, armar la tabla del motor, agregar / reemplazar / quitar renglones y las cuentas de la vista previa.
// Las columnas se llaman por su nombre (l_sitio, l_codigo…): así, al reemplazar la lista por otra con los mismos encabezados, las llaves y las columnas ligadas se conservan.
// ---------------------------------------------------------------------------
const LIST_KEY = '@lista';
const MAX_LIST_ROWS = 20000;
const MAX_LIST_COLS = 30;
const MAX_CELL = 200;
const MAX_LABEL = 60;
const LIST_COL_RE = /^l_[a-z0-9_]{1,38}$/;
const SAMPLE_ROWS = 8;
const norm = (v) => String(v == null ? '' : v).trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const text = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').replace(/\r?\n/g, ' ').trim().slice(0, max);
// El nombre de una columna → su clave estable (sin acentos ni signos, en minúsculas): «Sub inventario» → l_sub_inventario. La pantalla usa EXACTAMENTE el mismo código (public/AnLista.js) para hablar de la misma columna.
const AnLista = require('./public/AnLista.js');
const { slugOf } = AnLista;
const isListKey = (key) => key === LIST_KEY;
const isListDesign = (design) => !!design && design.baseRegistry === LIST_KEY;

// Lo que manda la pantalla: { columns: ['Sitio', …] (o [{ label }]), rows: [[celda, …], …] }. Devuelve { list: { columns: [{ key, label }], rows }, skipped } o { error }.
// Cada celda queda como texto (un código como 0100013 no pierde su cero); un renglón sin ninguna celda con algo se salta (skipped).
function cleanList(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    if (!src || !Array.isArray(src.columns) || !src.columns.length) return { error: 'LIST_EMPTY' };
    if (src.columns.length > MAX_LIST_COLS) return { error: 'LIST_TOO_MANY_COLS' };
    const columns = AnLista.columnKeys(src.columns);
    const rowsIn = Array.isArray(src.rows) ? src.rows : [];
    if (rowsIn.length > MAX_LIST_ROWS + 5000) return { error: 'LIST_TOO_MANY_ROWS' };
    const rows = [];
    let skipped = 0;
    for (const r of rowsIn) {
        if (!Array.isArray(r)) { skipped += 1; continue; }
        const cells = columns.map((_, i) => text(r[i], MAX_CELL));
        if (cells.every((c) => c === '')) { skipped += 1; continue; }
        rows.push(cells);
    }
    if (!rows.length) return { error: 'LIST_EMPTY' };
    if (rows.length > MAX_LIST_ROWS) return { error: 'LIST_TOO_MANY_ROWS' };
    return { list: { columns, rows }, skipped };
}
// La parte del diseño que dice qué hay en la lista (sin los renglones, que se guardan aparte): { columns, count, rev }. null si no es válida.
function cleanMeta(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.columns) || !raw.columns.length || raw.columns.length > MAX_LIST_COLS) return null;
    const seen = new Set();
    const columns = [];
    for (const c of raw.columns) {
        const key = String(c && c.key || '');
        const label = text(c && c.label, MAX_LABEL);
        if (!LIST_COL_RE.test(key) || seen.has(key) || !label) return null;
        seen.add(key);
        columns.push({ key, label });
    }
    const count = Math.max(0, Math.min(MAX_LIST_ROWS, Math.floor(Number(raw.count)) || 0));
    const rev = Math.max(1, Math.floor(Number(raw.rev)) || 1);
    return { columns, count, rev };
}
const metaOf = (list, rev = 1) => ({ columns: list.columns.map((c) => ({ key: c.key, label: c.label })), count: list.rows.length, rev });
// La tabla que lee el motor (la misma forma que cualquier archivo).
const toTable = (list) => ({ columns: list.columns.map((c) => ({ key: c.key, label: c.label, kind: 'text' })), rows: list.rows });
// Las columnas de la lista que ya vienen marcadas como llave en el diseño → sus posiciones.
const keyIndexes = (list, base) => (base || []).filter((b) => b.key).map((b) => list.columns.findIndex((c) => c.key === b.col)).filter((i) => i >= 0);
const tupleOf = (row, idx) => idx.map((i) => norm(row[i])).join('\u0001');
const tupleBlank = (row, idx) => idx.every((i) => norm(row[i]) === '');

// Una vista previa de la lista con las llaves elegidas: cuántos renglones salen sin duplicados y con duplicados, y los primeros renglones de la lista, cada uno diciendo si su llave ya apareció antes.
// Es el mismo código que usa la pantalla para contar al instante (public/AnLista.js). base = [{ col, key }] (las columnas que se quedan en el análisis); devuelve { distinct, total, repeated, columns: [{ key, label, isKey }], sample: [{ n, dup, cells }] }.
const preview = (list, base, limit = SAMPLE_ROWS) => AnLista.preview(list, base, limit);

// Agregar más códigos: los renglones nuevos se suman a los que ya hay. Cada columna de la lista toma lo que trae la columna del mismo nombre de lo nuevo (si no la trae, queda vacía); las columnas nuevas que la lista no tenía se ignoran.
// Devuelve { list, added, ignoredColumns: [labels], missingKeys: [labels] } (missingKeys: llaves del análisis que lo nuevo no trae; si hay, no se agrega nada: sería mezclar renglones sin llave).
function addRows(list, incoming, base) {
    const have = new Map(incoming.columns.map((c, i) => [c.key, i]));
    const missingKeys = (base || []).filter((b) => b.key && !have.has(b.col)).map((b) => (list.columns.find((c) => c.key === b.col) || { label: b.col }).label);
    const ignoredColumns = incoming.columns.filter((c) => !list.columns.some((x) => x.key === c.key)).map((c) => c.label);
    if (missingKeys.length) return { missingKeys, ignoredColumns, added: 0, list };
    const mapped = incoming.rows.map((r) => list.columns.map((c) => (have.has(c.key) ? r[have.get(c.key)] : '')));
    const rows = [...list.rows, ...mapped];
    if (rows.length > MAX_LIST_ROWS) return { error: 'LIST_TOO_MANY_ROWS' };
    return { list: { columns: list.columns, rows }, added: mapped.length, ignoredColumns, missingKeys: [] };
}
// Reemplazar la lista: lo nuevo es la lista completa. Las columnas base se conservan si la lista nueva trae una columna del mismo nombre; una columna base que ya no viene se quita (dropped) y,
// si era una llave, no se puede reemplazar (missingKeys): el análisis se quedaría sin cómo ligar sus columnas. Devuelve { list, base, dropped: [labels], missingKeys: [labels] }.
function replaceList(current, incoming, base) {
    const have = new Set(incoming.columns.map((c) => c.key));
    const label = (key) => (current.columns.find((c) => c.key === key) || { label: key }).label;
    const missingKeys = (base || []).filter((b) => b.key && !have.has(b.col)).map((b) => label(b.col));
    const dropped = (base || []).filter((b) => !b.key && !have.has(b.col)).map((b) => label(b.col));
    if (missingKeys.length) return { missingKeys, dropped, list: current, base };
    const nextBase = (base || []).filter((b) => have.has(b.col)).map((b) => ({ col: b.col, key: !!b.key }));
    return { list: incoming, base: nextBase, dropped, missingKeys: [] };
}
// Quitar códigos: saca los renglones que se eligieron (sus posiciones, de 0). Devuelve { list, removed }.
function removeRows(list, positions) {
    const drop = new Set((positions || []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < list.rows.length));
    return { list: { columns: list.columns, rows: list.rows.filter((_, i) => !drop.has(i)) }, removed: drop.size };
}
// Los renglones de la lista que se ven en «Quitar códigos» (con su posición): una búsqueda de texto sobre todas las columnas y un tramo.
function listRows(list, { q = '', offset = 0, limit = 200 } = {}) {
    const needle = norm(q);
    const out = [];
    let total = 0;
    list.rows.forEach((row, i) => {
        if (needle && !row.some((c) => norm(c).includes(needle))) return;
        if (total >= offset && out.length < limit) out.push({ at: i, cells: row });
        total += 1;
    });
    return { total, rows: out };
}

module.exports = { LIST_KEY, MAX_LIST_ROWS, MAX_LIST_COLS, LIST_COL_RE, SAMPLE_ROWS, slugOf, isListKey, isListDesign, cleanList, cleanMeta, metaOf, toTable, keyIndexes, preview, addRows, replaceList, removeRows, listRows };
