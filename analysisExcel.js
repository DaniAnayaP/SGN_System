'use strict';
// ---------------------------------------------------------------------------
// El Excel del Análisis (Daniel, 2026-11-26: «que la descarga del Análisis salga con el mismo formato» y «que baje todos los renglones»): lo que se ve en pantalla (las columnas visibles en su orden y los renglones
// que pasan los filtros, en su orden) o, cuando el análisis trae más renglones de los que caben en pantalla, TODOS los renglones del análisis, con el MISMO formato de cada columna: el que la persona le dio con el menú ⋮
// del encabezado (el mismo modelo de Registros Información: número, estilo de las celdas, encabezado) y, debajo de ese, el aspecto y el formato que se pudieron poner dentro de «Agregar columna» (los formatos de número
// se vuelven formatos reales de Excel: el valor sigue siendo un número). Se escribe por partes (en flujo), así un análisis de cientos de miles de renglones no se arma entero en memoria.
// ---------------------------------------------------------------------------
const ExcelJS = require('exceljs');
const flexExcel = require('./flexExcel');
const DL = require('./public/DownloadLines.js');
const xlsxBrand = require('./xlsxStreamBrand');
const { addTotalsRow } = flexExcel;
const { PLACE, HEAD } = require('./analysisExcelFormulas');

const PALETTE = ['#3f78ad', '#b23fb8', '#2b8456', '#b57a05', '#4f58c2', '#c4473a']; // la misma de AnalysisKit.js
const HEX = /^#[0-9a-fA-F]{6}$/;
const HEADER = { fill: '#9a3cc2', ink: '#ffffff' }; // el encabezado de siempre de los Excel del sistema (Registros Información)
const colorOf = (c) => (Number.isInteger(c) && c >= 1 && c <= PALETTE.length ? PALETTE[c - 1] : (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : null));
// el sombreado de datos de la pantalla es el color al 22 % sobre el fondo: sobre blanco queda así
const soft = (hex) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.22 + 255 * 0.78).toString(16).padStart(2, '0')).join('')}`;
const argb = (hex) => `FF${hex.slice(1).toUpperCase()}`;
// El ancho de columna según la personalización de la descarga (el mismo cálculo de downloadPresets.colWidth; no se importa de allá para no cargar todo ese módulo aquí)
const DLP = { colWidth: (cw, labelLength, defaultWidth) => (cw === 'header' ? Math.min(60, Math.max(8, Number(labelLength) + 4)) : (cw === 'min' ? 8 : defaultWidth)) };
// los formatos de número de «Agregar columna» → los de Excel (el personalizado «pers» no tiene equivalente y sale como número general)
const LEGACY_NF = {
    int: { nf: 'numero', dec: 0 }, dec1: { nf: 'numero', dec: 1 }, d1: { nf: 'numero', dec: 1 }, dec2: { nf: 'numero', dec: 2 }, d2: { nf: 'numero', dec: 2 }, miles: { nf: 'numero', dec: 2 }, d4: { nf: 'numero', dec: 4 },
    money: { nf: 'moneda', dec: 2 }, pct: { nf: 'porcentaje', dec: 0 }, cient: { nf: 'cientifica', dec: 1 }, fecha: { nf: 'fcorta' }, fechahora: { nf: 'fcorta' }, hora: { nf: 'hora' },
};
// El aspecto y el formato de «Agregar columna» (fmt, style) y los decimales de una columna agregada con una fórmula, como formato de columna.
function legacyFormat(col) {
    const f = {};
    const nf = LEGACY_NF[String(col.fmt || '')];
    if (nf) { Object.assign(f, nf); if (f.nf === 'numero') f.miles = true; }
    else if (Number.isInteger(col.decimals) && col.decimals >= 0 && col.decimals <= 6) { f.nf = 'numero'; f.dec = col.decimals; f.miles = true; } // una columna agregada con decimales fijos (como se ve en pantalla)
    const s = col.style && typeof col.style === 'object' ? col.style : {};
    if (s.b === true) { f.b = true; f.hb = true; }
    if (s.i === true) f.i = true;
    if (s.u === true) f.u = true;
    const dc = colorOf(s.dc);
    if (dc) f.fill = soft(dc);
    const hc = colorOf(s.hc);
    if (hc) { f.hfill = hc; f.hink = '#ffffff'; }
    if (Array.isArray(s.bd) && s.bd.length) f.bd = true;
    return f;
}
// El formato que de verdad lleva una columna: lo de «Agregar columna» y, encima, lo del menú ⋮ del encabezado.
const formatOf = (col) => flexExcel.cleanColumnFormat({ ...legacyFormat(col), ...(col.ff && typeof col.ff === 'object' ? col.ff : {}) });
const ISO = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/;
const toDate = (text) => { const m = ISO.exec(String(text)); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0))) : null; };
const isDateFormat = (f) => f.nf === 'fcorta' || f.nf === 'flarga' || f.nf === 'hora';
const nextTurn = () => new Promise((resolve) => setImmediate(resolve));
// Las celdas sin dato (Daniel, 2026-12-08, «¿por qué el Excel trae celdas vacías si en el sistema aparece un guion?»): la pantalla pinta «—» donde no hay valor, y el Excel hace lo mismo por omisión.
// «Mi personalización de Descarga» › «Celdas sin dato»: 'dash' = «—» (la omisión), 'blank' = vacías (como salía antes), 'zero' = 0 en las columnas de números (las de texto quedan vacías).
// Las columnas de comentarios y de selección no llevan guion: tienen su propia celda en pantalla («＋ Agregar», «▾ Elegir») y en el Excel siguen como siempre.
const EMPTY_MODES = ['dash', 'blank', 'zero'];
const DASH = '—';
const isEmptyCell = (v) => v === null || v === undefined || v === '';
// ¿Es una columna de números? Lo que traen los datos (al menos 9 de cada 10 valores con dato son números) y, si ningún renglón trae dato, el tipo de la columna (consultada o agregada que no es de texto).
function numericColumn(col, f, rows, i) {
    if (col.own || col.text || col.group === 'reference' || col.fmt === 'texto' || isDateFormat(f)) return false;
    let seen = 0; let numbers = 0;
    for (let r = 0; r < rows.length && r < 200; r += 1) { const v = rows[r][i]; if (isEmptyCell(v)) continue; seen += 1; if (typeof v === 'number') numbers += 1; }
    if (seen > 0) return numbers / seen >= 0.9;
    return col.group === 'consulted' || col.group === 'added';
}

// Excel guarda 1,048,576 renglones por hoja (uno es el encabezado): si el análisis trae más, sigue en otra hoja («Análisis», «Análisis 2»…), cada una con su encabezado, su filtro y su formato.
const MAX_SHEET_ROWS = 1048575;
// Escribe el libro en `stream` (la respuesta). columns: [{ label, ff?, fmt?, style?, decimals? }]; rows: [[valor]] (números como números, textos, null). sheetRows: renglones de datos por hoja (solo para probar).
// preset (opcional): lo que dice la personalización de descarga de quien baja el Excel ({ header: { fill, ink, bold, filter }, numbers: { dec, miles, neg }, freezeHeader }, ver downloadPresets.analysisOptionsFor)
// brand (opcional): el logo y el nombre de la compañía arriba de cada hoja (la marca de server.js: exportBrandFor), cuando la personalización lo pide
// totals (opcional): una entrada por columna, { fn, v } (el cálculo de la franja Σ de la pantalla y su resultado) o null; con alguno, la última hoja lleva un renglón de totales al final (totalsLabel = su etiqueta)
// formulas (opcional, analysisExcelFormulas.plan): las columnas formuladas que bajan como FÓRMULAS VIVAS de Excel (cols[i].template, con el renglón de cada fila) y las columnas que esas fórmulas leen (blank: sus celdas sin dato van vacías,
// sin guion ni cero, porque un guion rompería la cuenta); el valor de siempre queda como resultado guardado de cada fórmula. refSheet (opcional): ({ headerRow, firstDataRow }) → la hoja «Referencia» al final (analysisExcelFormulas.referenceSheet).
async function writeWorkbook(stream, { columns, rows, title, sheetRows = MAX_SHEET_ROWS, dec = null, preset = null, brand = null, classBd = null, totals = null, totalsLabel = 'Totales', formulas = null, refSheet = null }) {
    const wb = new ExcelJS.stream.xlsx.WorkbookWriter({ stream, useStyles: true, useSharedStrings: false });
    wb.creator = 'SGN';
    const logo = xlsxBrand.prepareLogo(wb, brand);
    const name = String(title || 'Análisis').replace(/[\\/*?:[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Análisis';
    const fmts = columns.map(formatOf);
    // dec (0 a 6): los decimales que la persona ve en pantalla («Encabezados y celdas»): valen para toda columna con números, también las que traen su formato; la descarga baja lo que se ve (Daniel, 2026-11-28)
    const decAsked = dec === undefined || dec === null || dec === '' ? null : Number(dec);
    if (Number.isInteger(decAsked) && decAsked >= 0 && decAsked <= 6) {
        fmts.forEach((f, i) => {
            if (isDateFormat(f)) return;
            let seen = 0; let numbers = 0;
            for (let r = 0; r < rows.length && r < 200; r += 1) { const v = rows[r][i]; if (v === null || v === undefined || v === '') continue; seen += 1; if (typeof v === 'number') numbers += 1; }
            if (seen > 0 && numbers / seen >= 0.9) { f.dec = decAsked; if (!f.nf) { f.nf = 'numero'; f.miles = preset && preset.numbers && preset.numbers.miles !== null ? preset.numbers.miles : true; } }
        });
    }
    // la coma de miles y los negativos de la personalización valen para las columnas con números que no traen su propio formato (las que sí lo traen mandan)
    const nm = preset && preset.numbers ? preset.numbers : null;
    if (nm && (nm.miles || nm.neg !== 'normal')) {
        fmts.forEach((f, i) => {
            if (isDateFormat(f)) return;
            let seen = 0; let numbers = 0; let maxDec = 0;
            for (let r = 0; r < rows.length && r < 200; r += 1) { const v = rows[r][i]; if (v === null || v === undefined || v === '') continue; seen += 1; if (typeof v === 'number') { numbers += 1; const d = String(v).includes('e') ? 0 : (String(v).split('.')[1] || '').length; if (d > maxDec) maxDec = d; } }
            if (!(seen > 0 && numbers / seen >= 0.9)) return;
            if (!f.nf) { f.nf = 'numero'; f.dec = Number.isInteger(f.dec) ? f.dec : Math.min(maxDec, 4); }
            if (f.nf === 'numero' && nm.miles && f.miles !== true) f.miles = true;
            if ((f.nf === 'numero' || f.nf === 'moneda') && nm.neg !== 'normal' && !f.neg) f.neg = nm.neg;
        });
    }
    const head0 = preset && preset.header ? preset.header : null; // el encabezado de la personalización (sin ella, el de siempre)
    const titleRows = brand ? xlsxBrand.rowsAbove(brand) : (preset && preset.title ? 1 : 0); // renglones arriba del encabezado: la marca de la compañía (con su título) o solo el título de la personalización
    const classBands = !preset || preset.cband !== false ? flexExcel.classBandsOf(columns, (c) => c.clsName || c.cls, (c) => c.ccolor, (c) => c.ctc) : []; // la franja de clasificación sobre el encabezado (apagada por omisión)
    const bandRows = classBands.length ? 1 : 0;
    const dateAt = fmts.map(isDateFormat);
    // qué se escribe en la celda sin dato de cada columna (undefined = se deja vacía) y cuáles guiones van a la derecha (como los números de su columna, cuando la columna no trae alineación propia)
    const emptyMode = preset && EMPTY_MODES.includes(preset.empty) ? preset.empty : 'dash';
    const fillAt = columns.map((c, i) => {
        if (emptyMode === 'blank' || c.own) return undefined;
        if (emptyMode === 'dash') return DASH;
        return numericColumn(c, fmts[i], rows, i) ? 0 : undefined;
    });
    const dashRightAt = columns.map((c, i) => fillAt[i] === DASH && !fmts[i].al && (dateAt[i] || numericColumn(c, fmts[i], rows, i)));
    // las fórmulas vivas: cada columna formulada lleva su fórmula partida en el lugar del renglón; las columnas que leen quedan sin guion (vacías) para que Excel pueda calcular
    const liveAt = columns.map((c, i) => (formulas && formulas.cols && formulas.cols[i] && formulas.cols[i].mode === 'live' ? String(formulas.cols[i].template).split(HEAD).join(String(1 + titleRows + bandRows)).split(PLACE) : null));
    if (formulas && formulas.blank) formulas.blank.forEach((i) => { if (i >= 0 && i < columns.length && !liveAt[i]) { fillAt[i] = undefined; dashRightAt[i] = false; } });
    // «Selección»: la celda de cada renglón lleva el color de la opción elegida (relleno suave y letra del color)
    const selCols = columns.map((c, i) => (c.opts && c.opts.length ? { i, byText: new Map(c.opts.map((o) => [o.t, SELECT_HEX[o.c]])) } : null)).filter(Boolean);
    const look = preset && preset.look ? preset.look : null; // colores de letra y renglones y ancho de columnas de la personalización de la descarga (null = como siempre)
    const sheetColumns = columns.map((c, i) => {
        let max = String(c.label).length + 3;
        for (let r = 0; r < rows.length && r < 60; r += 1) { const v = rows[r][i]; if (v !== null && v !== undefined) max = Math.max(max, String(typeof v === 'number' ? v.toFixed(2) : v).length + 1); }
        const baseStyle = flexExcel.styleOf(fmts[i]);
        const style = look && look.bodyInk ? { ...(baseStyle || {}), font: { ...((baseStyle && baseStyle.font) || {}), color: { argb: argb(look.bodyInk) } } } : baseStyle;
        let width = look ? DLP.colWidth(look.cw, String(c.label).length, Math.min(60, Math.max(10, Math.round(max * 1.1 + 2)))) : Math.min(60, Math.max(10, Math.round(max * 1.1 + 2)));
        if (brand && brand.logo && i === 0) width = Math.max(width, 14); // la primera columna lleva el logo
        return { key: `c${i}`, width, style };
    });
    const parts = Math.max(1, Math.ceil(rows.length / sheetRows));
    const withTotals = Array.isArray(totals) && totals.length === columns.length && totals.some(Boolean);
    for (let p = 0; p < parts; p += 1) {
        const hasTotals = withTotals && p === parts - 1; // los totales son de todo el análisis: van al final de la última hoja
        const suffix = p === 0 ? '' : ` ${p + 1}`;
        // las líneas (bordes) de la personalización de esta hoja: renglón 0 = encabezado; las columnas se buscan por el nombre que se ve
        const gridFrom = p * sheetRows;
        const gridTo = Math.min(rows.length, gridFrom + sheetRows);
        // los bordes de cada columna y de cada clasificación (un recuadro por tramo de columnas seguidas) y, encima, las líneas de la personalización
        const bdLayers = [];
        columns.forEach((c, i) => { const spec = DL.bdOf(fmts[i].bd); if (spec) bdLayers.push(DL.layerOfBd(spec, i, i)); });
        if (classBd) {
            const names = [...new Set(columns.map((c) => c.cls).filter((n) => n && classBd[n]))];
            const classLayers = [];
            names.forEach((n) => DL.runsOf(columns.map((c, i) => (c.cls === n ? i : -1)).filter((i) => i >= 0)).forEach((rn) => { const first = columns.find((c) => c.cls === n); classLayers.push(DL.layerOfBd(classBd[n], rn.c1, rn.c2, first && first.ccolor)); }));
            bdLayers.unshift(...classLayers); // lo más específico manda: primero la clasificación y después cada columna
        }
        const allLines = bdLayers.concat(preset && preset.lines && preset.lines.length ? preset.lines : []);
        const grid = allLines.length ? DL.createGrid(allLines, { rows: gridTo - gridFrom + (hasTotals ? 1 : 0), cols: columns.length, colIndex: (name) => columns.findIndex((c) => DL.fold(c.label) === DL.fold(name)) }) : null;
        const sheet = wb.addWorksheet(`${name.slice(0, 31 - suffix.length)}${suffix}`, { views: [{ state: 'frozen', ySplit: preset && preset.freezeHeader === false ? 0 : 1 + titleRows + bandRows }] });
        sheet.columns = sheetColumns.map((c) => ({ ...c }));
        logo.attach(sheet);
        if (brand) xlsxBrand.writeBrandRows(sheet, brand, columns.length, sheetColumns.map((c) => c.width), look); // el logo y el nombre de la compañía arriba, con el título
        else if (titleRows) { const tr = sheet.addRow([preset.title]); tr.getCell(1).font = { bold: true, size: 14, ...(look && look.titleInk ? { color: { argb: argb(look.titleInk) } } : {}) }; tr.commit(); } // el título de la personalización, arriba del encabezado
        // el encabezado de cada columna: el de siempre del sistema y, encima, el que la persona le puso a esa columna
        if (classBands.length) flexExcel.writeClassBand(sheet, columns.length, classBands);
        const head = sheet.addRow(columns.map((c) => String(c.label)));
        columns.forEach((c, i) => {
            const f = fmts[i];
            const fill = f.hfill || (head0 ? head0.fill : HEADER.fill);
            head.getCell(i + 1).style = {
                font: { bold: f.hb === true || (head0 ? head0.bold : true), color: { argb: argb(f.hink || (head0 ? head0.ink : HEADER.ink)) } },
                ...(fill ? { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(fill) } } } : {}),
                alignment: flexExcel.headerAlignment(f),
            };
        });
        if (grid) columns.forEach((c, i) => { const bd = DL.excelBorder(grid.cell(0, i)); if (bd) head.getCell(i + 1).border = bd; });
        head.commit();
        // con renglón de totales el filtro abarca solo los datos: así ordenar o filtrar no revuelve los totales con los renglones
        if (columns.length && (!head0 || head0.filter)) sheet.autoFilter = { from: { row: 1 + titleRows + bandRows, column: 1 }, to: { row: 1 + titleRows + bandRows + (hasTotals ? gridTo - gridFrom : 0), column: columns.length } };
        const from = p * sheetRows;
        const to = Math.min(rows.length, from + sheetRows);
        const firstDataRow = 2 + titleRows + bandRows; // el primer renglón de datos (debajo del encabezado): de ahí cuentan las fórmulas vivas
        for (let n = from; n < to; n += 1) {
            const row = sheet.addRow(rows[n].map((v, i) => {
                const shown = dateAt[i] && typeof v === 'string' ? toDate(v) || v : (fillAt[i] !== undefined && isEmptyCell(v) ? fillAt[i] : v);
                if (!liveAt[i]) return shown;
                return { formula: liveAt[i].join(String(firstDataRow + n - from)), result: shown === null || shown === undefined ? undefined : shown }; // fórmula viva; lo que se veía queda como su resultado guardado
            }));
            for (let i = 0; i < columns.length; i += 1) if (dashRightAt[i] && isEmptyCell(rows[n][i])) row.getCell(i + 1).alignment = { ...((sheetColumns[i].style && sheetColumns[i].style.alignment) || {}), horizontal: 'right' }; // el guion queda a la derecha, como los números de su columna
            if (look && look.zebra && (n - from) % 2 === 1) for (let i = 0; i < columns.length; i += 1) row.getCell(i + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(look.zebra) } }; // renglones alternos (cebra)
            selCols.forEach(({ i, byText }) => { const hex = byText.get(rows[n][i]); if (hex) { const cell = row.getCell(i + 1); cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(soft(hex)) } }; cell.font = { bold: true, color: { argb: argb(hex) } }; } });
            if (grid) for (let i = 0; i < columns.length; i += 1) { const bd = DL.excelBorder(grid.cell(n - from + 1, i)); if (bd) row.getCell(i + 1).border = bd; }
            row.commit();
            if (n % 1000 === 999) await nextTurn(); // cada tanda deja atender a los demás usuarios (un análisis grande son muchos renglones)
        }
        // el renglón de totales (los cálculos de la franja Σ de la pantalla), con el estilo del encabezado
        if (hasTotals) {
            addTotalsRow(sheet, { totals, label: totalsLabel, headStyle: (i) => ({ ink: fmts[i].hink || (head0 ? head0.ink : HEADER.ink), fill: fmts[i].hfill || (head0 ? head0.fill : HEADER.fill) }), formatAt: (i) => fmts[i], borderAt: grid ? (i) => DL.excelBorder(grid.cell(gridTo - gridFrom + 1, i)) : null });
        }
        sheet.commit();
    }
    // la hoja «Referencia» (qué es cada columna, de qué registro sale y cada fórmula), con el mismo encabezado de siempre
    const ref = typeof refSheet === 'function' ? refSheet({ headerRow: 1 + titleRows + bandRows, firstDataRow: 2 + titleRows + bandRows }) : null;
    if (ref && Array.isArray(ref.rows) && ref.rows.length) {
        const taken = new Set(Array.from({ length: parts }, (_, p) => `${name.slice(0, 31 - (p === 0 ? 0 : ` ${p + 1}`.length))}${p === 0 ? '' : ` ${p + 1}`}`.toLowerCase()));
        let refName = String(ref.name || 'Referencia').slice(0, 31); let k = 1;
        while (taken.has(refName.toLowerCase())) { k += 1; refName = `${String(ref.name || 'Referencia').slice(0, 28)} ${k}`; }
        const rs = wb.addWorksheet(refName, { views: [{ state: 'frozen', ySplit: 1 }] });
        rs.columns = [{ width: 8 }, { width: 30 }, { width: 32 }, { width: 22 }, { width: 28 }, { width: 26 }, { width: 70 }, { width: 80 }];
        ref.rows.forEach((values, k2) => {
            const row = rs.addRow(values);
            if (k2 === 0) values.forEach((_, i) => { row.getCell(i + 1).style = { font: { bold: true, color: { argb: argb(HEADER.ink) } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(HEADER.fill) } } }; });
            else if (k2 === ref.titleRow) row.getCell(1).font = { bold: true }; // el título «Notas»
            if (k2 > 0) { row.getCell(7).alignment = { wrapText: true, vertical: 'top' }; row.getCell(8).alignment = { wrapText: true, vertical: 'top' }; }
            row.commit();
        });
        rs.commit();
    }
    await wb.commit();
}
const MAX_COLUMNS = 1000; // sin tope de renglones: solo se cuidan las columnas por seguridad (un análisis trae muchas menos)
const MAX_TEXT = 2000;
// Las opciones de una columna de «Selección» (texto y color) para pintar la celda de cada renglón en el Excel
const cleanOpts = (raw) => (Array.isArray(raw) ? raw.slice(0, 12).map((o) => ({ t: String(o && o.t || '').slice(0, 30), c: ['gris', 'azul', 'verde', 'ambar', 'rojo', 'morado'].includes(o && o.c) ? o.c : 'gris' })).filter((o) => o.t) : null);
const SELECT_HEX = { gris: '#6b7280', azul: '#2f6fb0', verde: '#2b8456', ambar: '#b57a05', rojo: '#c4473a', morado: '#9a3cc2' };
const classKey = (v) => String(v == null ? '' : v).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').slice(0, 80);
// el color de una clasificación: un número de la paleta (0 a 5) o un #rrggbb
const classHex = (v) => (Number.isInteger(v) && v >= 0 && v < PALETTE.length ? PALETTE[v] : (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : null));
// Los bordes por clasificación: { nombre sin mayúsculas ni acentos → { t, b, l, r, i, st, co } | { clear } } (el color 'cls' es el de la clasificación)
const cleanClassBd = (raw) => {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 200).forEach((k) => { const name = classKey(k); const bd = DL.bdOf(raw[k], { cls: true }); if (name && bd) out[name] = bd; });
    return out;
};
const cleanColumn = (c) => {
    const x = c && typeof c === 'object' ? c : {};
    return { key: typeof x.key === 'string' ? x.key.slice(0, 80) : '', cls: classKey(x.cls), clsName: x.cls ? String(x.cls).trim().slice(0, 80) : '', ccolor: x.cls ? (classHex(x.color) || classHex(x.ccolor)) : null, ctc: x.cls && typeof x.ctc === 'string' && HEX.test(x.ctc) ? x.ctc.toLowerCase() : null, label: String(x.label == null ? '' : x.label).slice(0, 120), ff: x.ff && typeof x.ff === 'object' ? x.ff : null, fmt: typeof x.fmt === 'string' ? x.fmt.slice(0, 12) : '', style: x.style && typeof x.style === 'object' ? x.style : null, decimals: Number.isInteger(x.decimals) ? x.decimals : null, opts: cleanOpts(x.opts || x.options), group: ['reference', 'consulted', 'added'].includes(x.group) ? x.group : '', text: x.text === true, own: x.kind === 'comment' || x.kind === 'select' || x.own === true || (Array.isArray(x.opts || x.options) && (x.opts || x.options).length > 0) }; // group, text y own (comentarios y selección) dicen qué clase de columna es, para las celdas sin dato
};
// Lo que manda la pantalla, revisado: { columns, rows, title } o { error }.
function cleanPayload(body) {
    const b = body && typeof body === 'object' ? body : {};
    if (!Array.isArray(b.columns) || !b.columns.length || !Array.isArray(b.rows)) return { error: 'columns and rows are required.' };
    if (b.columns.length > MAX_COLUMNS) return { error: 'Too many columns to export.' };
    const columns = b.columns.map(cleanColumn);
    const clean = (v) => (typeof v === 'number' ? (Number.isFinite(v) ? v : null) : (typeof v === 'string' ? v.slice(0, MAX_TEXT) : (typeof v === 'boolean' ? v : null)));
    const rows = b.rows.map((r) => (Array.isArray(r) ? columns.map((_, i) => clean(r[i])) : columns.map(() => null)));
    return { columns, rows, title: String(b.title || '').slice(0, 100), classBd: cleanClassBd(b.classBd) };
}

module.exports = { writeWorkbook, cleanPayload, cleanColumn, formatOf, legacyFormat, MAX_SHEET_ROWS, MAX_COLUMNS };
