'use strict';
// ---------------------------------------------------------------------------
// MI BIBLIOTECA y ANÁLISIS (Daniel, 2026-12-24). Las cuentas PURAS (sin base de datos): leer un Excel o CSV que sube la persona y resumir una tabla en cifras y un gráfico.
//   · Las usan los dos lados: lo que un negocio comparte con alguien de fuera (un análisis) y los reportes que la persona arma en «Análisis». Un solo resumen = una sola forma de verlo.
//   · Una columna es «de números» si al menos 8 de cada 10 celdas con algo son números ($, comas de miles y % se entienden).
//   · El gráfico es: agrupar por una columna y sumar (o promediar, o contar) otra. Se muestran las 8 barras mayores y el resto junto en «Otros».
//   · Todo texto de un archivo es DATO: se recorta y se quitan los caracteres de control; la pantalla lo escapa al pintarlo.
// ---------------------------------------------------------------------------
const zipSafe = require('./zipSafe');

const LIMITS = { fileBytes: 5 * 1024 * 1024, rows: 5000, cols: 30, cell: 120, bars: 8, sharedRows: 200 };

const clean = (v) => String(v === null || v === undefined ? '' : v).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMITS.cell);

// Un número escrito como sale en una hoja: 1234 · 1,234.50 · $1,234 · -12.5 · 35%. Lo demás (folios con ceros a la izquierda, fechas, texto) NO es número.
function toNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (v === null || v === undefined) return null;
    let s = String(v).trim();
    if (!s) return null;
    s = s.replace(/^(-?)\s*\$\s*/, '$1').replace(/\s*%$/, '');
    if (!/^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(s)) return null;
    if (/^-?0\d/.test(s)) return null; // «00123» es un código, no una cantidad
    const n = Number(s.replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
}

// columns = [{ key, name }] · rows = [[celda, …]] → las columnas con `numeric`
function typeColumns(columns, rows) {
    return columns.map((c, i) => {
        let filled = 0; let numbers = 0;
        for (const r of rows) {
            const v = r[i];
            if (v === null || v === undefined || v === '') continue;
            filled += 1;
            if (toNumber(v) !== null) numbers += 1;
        }
        return { key: c.key, name: c.name, numeric: filled > 0 && numbers / filled >= 0.8 };
    });
}

const ID_LIKE = /^(id|no\.?|n[uú]m(ero)?|c[oó]digo|code|folio|clave|a[nñ]o|year|sku|cp|tel[eé]fono)\b/i;

// Un gráfico razonable para empezar: agrupa por una columna de texto con pocas (2 a 50) cosas distintas —mejor si se repiten y si no parece un código— y suma la primera columna de números que no parezca un código
function suggestChart(columns, rows) {
    const distinct = (i) => { const set = new Set(); for (const r of rows) { set.add(clean(r[i])); if (set.size > 50) break; } return set.size; };
    let group = -1; let best = 0;
    for (let i = 0; i < columns.length; i += 1) {
        if (columns[i].numeric) continue;
        const n = distinct(i);
        if (n < 2 || n > 50) continue;
        const score = 1 + (ID_LIKE.test(columns[i].name) ? 0 : 2) + (n < rows.length ? 1 : 0);
        if (score > best) { best = score; group = i; }
    }
    if (group < 0) group = columns.findIndex((c) => !c.numeric);
    if (group < 0) group = 0;
    let value = -1;
    for (let i = 0; i < columns.length && value < 0; i += 1) { if (i !== group && columns[i].numeric && !ID_LIKE.test(columns[i].name)) value = i; }
    return { group: columns[group] ? columns[group].key : '', value: value < 0 ? '' : columns[value].key, agg: value < 0 ? 'count' : 'sum' };
}

// El gráfico pedido, revisado contra las columnas: lo que no exista se cambia por la sugerencia
function readChart(raw, columns, rows) {
    const base = suggestChart(columns, rows);
    const c = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const has = (k) => columns.some((x) => x.key === k);
    const group = typeof c.group === 'string' && has(c.group) ? c.group : base.group;
    let value = typeof c.value === 'string' && (c.value === '' || has(c.value)) ? c.value : base.value;
    let agg = ['sum', 'avg', 'count'].includes(c.agg) ? c.agg : (value ? 'sum' : 'count');
    const col = columns.find((x) => x.key === value);
    if (agg !== 'count' && !(col && col.numeric)) { agg = 'count'; value = ''; }
    if (agg === 'count') value = '';
    return { group, value, agg };
}

// → { groupName, valueName, agg, total, count, groups, bars: [{ label, value, n }, …, { other: true, value, n }] }
function summarize(columns, rows, chart) {
    const gi = columns.findIndex((c) => c.key === chart.group);
    const vi = chart.value ? columns.findIndex((c) => c.key === chart.value) : -1;
    const map = new Map();
    let sumAll = 0; let nAll = 0;
    for (const r of rows) {
        const label = gi >= 0 ? clean(r[gi]) : '';
        let item = map.get(label);
        if (!item) { item = { label, sum: 0, n: 0, rows: 0 }; map.set(label, item); }
        item.rows += 1;
        if (vi >= 0) { const v = toNumber(r[vi]); if (v !== null) { item.sum += v; item.n += 1; sumAll += v; nAll += 1; } }
    }
    const agg = vi >= 0 ? chart.agg : 'count';
    const valueOf = (it) => (agg === 'count' ? it.rows : agg === 'avg' ? (it.n ? it.sum / it.n : 0) : it.sum);
    const list = [...map.values()].map((it) => ({ label: it.label, value: valueOf(it), sum: it.sum, n: it.n, rows: it.rows })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
    const top = list.slice(0, LIMITS.bars);
    const rest = list.slice(LIMITS.bars);
    const round = (x) => Math.round(x * 100) / 100;
    const bars = top.map((x) => ({ label: x.label, value: round(x.value), n: x.rows }));
    if (rest.length) {
        const s = rest.reduce((a, x) => ({ sum: a.sum + x.sum, n: a.n + x.n, rows: a.rows + x.rows }), { sum: 0, n: 0, rows: 0 });
        bars.push({ other: true, label: '', value: round(valueOf(s)), n: s.rows, groups: rest.length });
    }
    const total = agg === 'count' ? rows.length : agg === 'avg' ? (nAll ? sumAll / nAll : 0) : sumAll;
    return {
        groupName: gi >= 0 ? columns[gi].name : '', valueName: vi >= 0 ? columns[vi].name : '', agg,
        total: round(total), count: rows.length, groups: map.size, bars,
    };
}

// ---- leer lo que sube la persona ----
function parseCsv(text) {
    const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    const first = src.slice(0, src.search(/\r|\n/) < 0 ? src.length : src.search(/\r|\n/));
    const counts = [',', ';', '\t'].map((d) => ({ d, n: first.split(d).length - 1 })).sort((a, b) => b.n - a.n);
    const delim = counts[0].n ? counts[0].d : ',';
    const out = [];
    let row = []; let cell = ''; let quoted = false;
    const endCell = () => { row.push(cell); cell = ''; };
    const endRow = () => { endCell(); if (row.some((c) => c.trim() !== '')) out.push(row); row = []; };
    for (let i = 0; i < src.length && out.length <= LIMITS.rows + 1; i += 1) {
        const ch = src[i];
        if (quoted) {
            if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false; } else cell += ch;
        } else if (ch === '"' && cell === '') quoted = true;
        else if (ch === delim) endCell();
        else if (ch === '\n') endRow();
        else if (ch === '\r') { if (src[i + 1] !== '\n') endRow(); } else cell += ch;
        if (cell.length > 2000) cell = cell.slice(0, 2000);
        if (row.length > 200) return null;
    }
    if (cell !== '' || row.length) endRow();
    return out;
}

const cellValue = (v) => {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10);
    if (typeof v === 'object') {
        if (v.richText) return v.richText.map((p) => p.text).join('');
        if (v.text !== undefined) return cellValue(v.text);
        if (v.result !== undefined) return cellValue(v.result);
        return '';
    }
    return v;
};

async function parseXlsx(buffer) {
    if (await zipSafe.checkZip(buffer)) return null; // una bomba de compresión no se abre
    const ExcelJS = require('exceljs');
    const book = new ExcelJS.Workbook();
    try { await book.xlsx.load(buffer); } catch { return null; }
    const sheet = book.worksheets.find((s) => s.state !== 'hidden' && s.state !== 'veryHidden' && s.actualRowCount > 0);
    if (!sheet) return [];
    const width = Math.min(Math.max(1, sheet.actualColumnCount || sheet.columnCount || 1), 200);
    const out = [];
    for (let n = 1; n <= sheet.rowCount && out.length <= LIMITS.rows + 1; n += 1) {
        const r = sheet.getRow(n);
        const cells = [];
        for (let c = 1; c <= width; c += 1) cells.push(cellValue(r.getCell(c).value));
        if (cells.some((x) => String(x).trim() !== '')) out.push(cells);
    }
    return out;
}

// → { columns: [{ key, name, numeric }], rows } o { error: 'FILE_TYPE' | 'FILE_BAD' | 'FILE_EMPTY' | 'FILE_BIG' | 'FILE_ROWS' | 'FILE_COLS' }
async function parseTable(name, buffer) {
    if (!Buffer.isBuffer(buffer) || !buffer.length) return { error: 'FILE_EMPTY' };
    if (buffer.length > LIMITS.fileBytes) return { error: 'FILE_BIG' };
    const ext = String(name || '').toLowerCase().split('.').pop();
    let grid = null;
    if (ext === 'xlsx') grid = await parseXlsx(buffer);
    else if (ext === 'csv') {
        if (buffer.includes(0)) return { error: 'FILE_BAD' };
        let text = buffer.toString('utf8');
        if (text.includes('\ufffd')) text = buffer.toString('latin1'); // el CSV que guarda Excel en Windows
        grid = parseCsv(text);
    } else return { error: 'FILE_TYPE' };
    if (!grid) return { error: 'FILE_BAD' };
    if (grid.length < 2) return { error: 'FILE_EMPTY' };
    if (grid.length - 1 > LIMITS.rows) return { error: 'FILE_ROWS' };
    // el primer renglón son los títulos; se toman las columnas hasta la última que tenga título o algún dato
    let width = 0;
    grid.forEach((r) => { for (let i = r.length - 1; i >= width; i -= 1) { if (String(r[i]).trim() !== '') { width = i + 1; break; } } });
    if (width > LIMITS.cols) return { error: 'FILE_COLS' };
    const seen = new Set();
    const columns = [];
    for (let i = 0; i < width; i += 1) {
        const base = clean(grid[0][i]).slice(0, 60) || `Columna ${i + 1}`;
        let title = base; let n = 2;
        while (seen.has(title.toLowerCase())) { title = `${base} (${n})`; n += 1; }
        seen.add(title.toLowerCase());
        columns.push({ key: `c${i}`, name: title });
    }
    const rows = grid.slice(1).map((r) => columns.map((_, i) => (typeof r[i] === 'number' && Number.isFinite(r[i]) ? r[i] : clean(r[i]))));
    return { columns: typeColumns(columns, rows), rows };
}

module.exports = { LIMITS, clean, toNumber, typeColumns, suggestChart, readChart, summarize, parseTable, parseCsv };
