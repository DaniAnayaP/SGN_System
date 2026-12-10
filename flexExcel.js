'use strict';
// ---------------------------------------------------------------------------
// Cargas Manuales › Registros Información: el EXCEL con formato de una tabla libre (Daniel, 2026-11-26, «así lo manejo en Excel»).
// Un registro lleva UN formato de descarga (se guarda con el registro) que dice cómo sale su Excel:
//   · hoja «Datos»: encabezado (relleno, letra, negritas, filtro automático), una fila de apoyo arriba del encabezado (los días de cada mes, la suma o el promedio de cada columna),
//     el formato de cada columna (letra, colores, bordes, alineación y formato de número: General, Número, Moneda, Contabilidad, Fecha corta, Fecha larga, Hora, Porcentaje, Fracción, Científica),
//     paneles fijos y anchos de columna;
//   · hoja «Resumen»: título, datos generales (registro, última carga, quién y cuándo descargó, filtros, renglones y columnas) e indicadores.
// Sin formato guardado sale el de siempre de Daniel: encabezado morado con letra blanca, fila de días del mes (si hay columnas de mes), columnas llave en lila, montos como Moneda, fechas como Fecha corta, filtro y paneles fijos.
// Lógica pura (sin base de datos): lo que se guarda lo revisa cleanFormat; el libro lo arma writeWorkbook.
// ---------------------------------------------------------------------------
const ExcelJS = require('exceljs');
const manual = require('./manualRegistries.js');
const DL = require('./public/DownloadLines.js');
const xlsxBrand = require('./xlsxStreamBrand');
const RegColors = require('./public/RegColors.js'); // el color de la letra sobre cada relleno (Registros pieza 3)
const FlexTypes = require('./public/FlexTypes.js'); // «Tipo de dato» de cada columna (Daniel, 2026-12-03): cómo se LEE lo que trae

const FONTS = ['Aptos Narrow', 'Calibri', 'Arial', 'Cambria', 'Times New Roman', 'Verdana', 'Courier New', 'Consolas'];
const NUMBER_FORMATS = ['general', 'numero', 'moneda', 'contabilidad', 'fcorta', 'flarga', 'hora', 'porcentaje', 'fraccion', 'cientifica'];
const CURRENCIES = { MXN: '$', USD: 'US$', EUR: '€' };
const SUPPORT_KINDS = ['none', 'days', 'sum', 'avg'];
const KPI_KEYS = ['rows', 'distinct', 'last', 'change'];
const ALIGNS = ['left', 'center', 'right'];
const VALIGNS = ['top', 'middle', 'bottom'];
const MAX_COLUMN_FORMATS = 500;
const EMPTY_MODES = ['dash', 'blank', 'zero']; // las celdas sin dato del Excel: guion «—» (como la pantalla), vacías o cero (la personalización de Descarga lo elige; sin ella, guion)
const EMPTY_DASH = '—';
const HEX =/^#[0-9a-fA-F]{6}$/;
const fold = (v) => manual.fold(v);
// El nombre de una clasificación sin mayúsculas, acentos ni espacios de más (la llave de sus bordes; igual que manualAnalyses.classFold y foldCls de la pantalla) y los colores de las clasificaciones (los mismos de la pantalla)
const classFold = (v) => String(v == null ? '' : v).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').slice(0, 80);
const CLASS_PALETTE = ['#3f78ad', '#b23fb8', '#2b8456', '#b57a05', '#4f58c2', '#c4473a'];
// La franja de clasificación (Daniel, 2026-12-09, «que baje la franja»): los tramos de columnas seguidas de una misma clasificación { key, c1, c2, label, hex } (columnas desde 0); las que no tienen clasificación quedan fuera.
function classBandsOf(columns, labelOf, hexOf, textOf) {
    const bands = [];
    columns.forEach((c, i) => {
        const label = String(labelOf(c) || '').trim().slice(0, 80);
        if (!label) return;
        const key = classFold(label);
        const last = bands[bands.length - 1];
        if (last && last.key === key && last.c2 === i - 1) last.c2 = i;
        else bands.push({ key, c1: i, c2: i, label, hex: hexOf(c), tc: textOf ? textOf(c) : null });
    });
    return bands;
}
// El renglón de la franja sobre el encabezado: el nombre de cada clasificación combinado por tramo y con el color de su franja en pantalla (letra blanca u oscura según el color). Lo escribe y lo cierra.
function writeClassBand(sheet, ncols, bands) {
    const row = sheet.addRow(new Array(ncols).fill(null));
    bands.forEach((b) => {
        const hex = /^#[0-9a-f]{6}$/i.test(b.hex || '') ? b.hex : CLASS_PALETTE[0];
        const rgb = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
        const dark = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] < 160;
        for (let c = b.c1; c <= b.c2; c += 1) {
            row.getCell(c + 1).style = { font: { bold: true, color: { argb: /^#[0-9a-f]{6}$/i.test(b.tc || '') ? `FF${b.tc.slice(1).toUpperCase()}` : (dark ? 'FFFFFFFF' : 'FF1F1F1F') } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${hex.slice(1).toUpperCase()}` } }, alignment: { horizontal: 'center', vertical: 'middle' } };
        }
        row.getCell(b.c1 + 1).value = b.label;
        if (b.c2 > b.c1) sheet.mergeCells(row.number, b.c1 + 1, row.number, b.c2 + 1);
    });
    row.commit();
}

const DEFAULTS = {
    v: 1,
    header: { fill: '#9a3cc2', ink: '#ffffff', bold: true, filter: true },
    support: { kind: 'auto', fill: '#fbe3d3', ink: '#c00000', bold: true }, // auto = los días del mes si hay columnas de mes
    keyFill: '#ead0f0',
    freeze: { cols: 'auto', header: true }, // auto = hasta la última columna llave del principio
    cover: { on: true, kpis: ['rows', 'distinct', 'last', 'change'] },
    bands: false,
    widths: 'auto',
    columns: {},
};

const flexExcel_DEFAULT_FILL = DEFAULTS.header.fill;
const pickColor = (v) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : null);

// El formato de UNA columna: solo lo que se permite, con su tipo.
function cleanColumnFormat(raw) {
    const f = {};
    if (!raw || typeof raw !== 'object') return f;
    if (FONTS.includes(raw.fam)) f.fam = raw.fam;
    const size = Number(raw.size);
    if (Number.isFinite(size) && size >= 6 && size <= 36) f.size = Math.round(size * 2) / 2;
    ['b', 'i', 'u', 'miles'].forEach((k) => { if (raw[k] === true) f[k] = true; });
    // los bordes (Daniel, 2026-11-28): { t, b, l, r, i, st, co } o { clear: true }; `true` (el ▦ de antes) = todos los bordes finos negros
    { const bd = DL.bdOf(raw.bd); if (bd) f.bd = bd.clear ? { clear: true } : { t: bd.t, b: bd.b, l: bd.l, r: bd.r, i: bd.i, st: bd.st, co: bd.co }; }
    if (pickColor(raw.fill)) f.fill = pickColor(raw.fill);
    if (pickColor(raw.ink)) f.ink = pickColor(raw.ink);
    // el encabezado de ESTA columna (Daniel, 2026-11-26): relleno, letra y negritas; sin esto toma el encabezado de todo el registro
    if (pickColor(raw.hfill)) f.hfill = pickColor(raw.hfill);
    if (pickColor(raw.hink)) f.hink = pickColor(raw.hink);
    if (raw.hb === true) f.hb = true;
    if (ALIGNS.includes(raw.al)) f.al = raw.al;
    // «Ajustar texto» y la alineación vertical de las celdas (va, wrap) y del encabezado (hal, hva, hwrap) de ESTA columna (Daniel, 2026-11-27): mandan sobre lo que la persona puso para toda la tabla
    if (VALIGNS.includes(raw.va)) f.va = raw.va;
    if (raw.wrap === true) f.wrap = true;
    if (ALIGNS.includes(raw.hal)) f.hal = raw.hal;
    if (VALIGNS.includes(raw.hva)) f.hva = raw.hva;
    if (raw.hwrap === true) f.hwrap = true;
    if ((NUMBER_FORMATS.includes(raw.nf) && raw.nf !== 'general') || raw.nf === 'fhora') f.nf = raw.nf; // «Fecha y hora» solo la ofrece el tipo «Fecha y hora» de Registros
    // el TIPO de dato de la columna (Daniel, 2026-12-03): Texto, Número, Fecha, Fecha y hora u Hora; sin tipo = Automático (como siempre). Se guarda con el formato y vale para todas las cargas y para el Excel
    if (FlexTypes.TYPES.includes(raw.type)) f.type = raw.type;
    if (Number.isInteger(raw.dec) && raw.dec >= 0 && raw.dec <= 6) f.dec = raw.dec;
    if (CURRENCIES[raw.cur]) f.cur = raw.cur;
    if (raw.neg === 'rojo' || raw.neg === 'par') f.neg = raw.neg;
    return f;
}
// El contorno de UNA clasificación de cualquier tabla (TableFormat.js, clave «cls:…»): solo sus bordes, con la opción de usar el color de su franja (co 'cls').
function cleanClassFormat(raw) {
    const bd = raw && typeof raw === 'object' ? DL.bdOf(raw.bd, { cls: true }) : null;
    if (!bd) return {};
    return { bd: bd.clear ? { clear: true } : { t: bd.t, b: bd.b, l: bd.l, r: bd.r, i: bd.i, st: bd.st, co: bd.co } };
}
// El formato completo de un registro tal como lo manda el navegador, revisado. Lo que falte toma lo de siempre.
function cleanFormat(raw) {
    const out = { v: 1 };
    const r = raw && typeof raw === 'object' ? raw : {};
    const h = r.header && typeof r.header === 'object' ? r.header : {};
    out.header = { fill: pickColor(h.fill) || DEFAULTS.header.fill, ink: pickColor(h.ink) || DEFAULTS.header.ink, bold: h.bold !== false, filter: h.filter !== false };
    const s = r.support && typeof r.support === 'object' ? r.support : {};
    out.support = { kind: s.kind === 'auto' || SUPPORT_KINDS.includes(s.kind) ? s.kind : 'auto', fill: pickColor(s.fill) || DEFAULTS.support.fill, ink: pickColor(s.ink) || DEFAULTS.support.ink, bold: s.bold !== false };
    out.keyFill = r.keyFill === null || r.keyFill === '' ? null : (pickColor(r.keyFill) || DEFAULTS.keyFill);
    const fz = r.freeze && typeof r.freeze === 'object' ? r.freeze : {};
    out.freeze = { cols: fz.cols === 'auto' || fz.cols === undefined ? 'auto' : (Number.isInteger(fz.cols) && fz.cols >= 0 && fz.cols <= 50 ? fz.cols : 'auto'), header: fz.header !== false };
    const cv = r.cover && typeof r.cover === 'object' ? r.cover : {};
    out.cover = { on: cv.on !== false, kpis: Array.isArray(cv.kpis) ? cv.kpis.filter((k, i, a) => KPI_KEYS.includes(k) && a.indexOf(k) === i).slice(0, 4) : DEFAULTS.cover.kpis.slice() };
    out.bands = r.bands === true;
    // Los bordes de cada CLASIFICACIÓN (Daniel, 2026-11-30): { nombre sin acentos → { t, b, l, r, i, st, co } } (co 'cls' = el color de su franja); valen para todas sus columnas, como un recuadro del bloque
    out.classBd = {};
    const cbRaw = r.classBd && typeof r.classBd === 'object' && !Array.isArray(r.classBd) ? r.classBd : {};
    Object.keys(cbRaw).slice(0, 200).forEach((n) => {
        const key = classFold(n);
        const bd = DL.bdOf(cbRaw[n], { cls: true });
        if (key && bd) out.classBd[key] = bd.clear ? { clear: true } : { t: bd.t, b: bd.b, l: bd.l, r: bd.r, i: bd.i, st: bd.st, co: bd.co };
    });
    // La LETRA de la franja de cada clasificación (Daniel, 2026-12-09): { nombre sin acentos → #rrggbb }; sin entrada = automática (blanca u oscura según el color de la franja)
    out.classTx = {};
    const txRaw = r.classTx && typeof r.classTx === 'object' && !Array.isArray(r.classTx) ? r.classTx : {};
    Object.keys(txRaw).slice(0, 200).forEach((n) => {
        const key = classFold(n); const hex = String(txRaw[n] == null ? '' : txRaw[n]);
        if (key && /^#[0-9a-fA-F]{6}$/.test(hex)) out.classTx[key] = hex.toLowerCase();
    });
    out.widths = 'auto';
    out.columns = {};
    const cols = r.columns && typeof r.columns === 'object' ? r.columns : {};
    Object.keys(cols).slice(0, MAX_COLUMN_FORMATS).forEach((name) => {
        const key = fold(name).slice(0, 80); // se guarda por el nombre de la columna sin mayúsculas ni acentos: así vale también para las columnas nuevas de la siguiente carga
        const f = cleanColumnFormat(cols[name]);
        if (key && Object.keys(f).length) out.columns[key] = f;
    });
    return out;
}
const mergeFormat = (saved) => cleanFormat(saved || DEFAULTS);
// Los bordes de UNA clasificación: se guardan con el formato del registro. rawBd null/vacío los quita. Devuelve { format (revisado, para guardar), key, bd (lo que quedó o null) }.
function setClassBorders(savedFormat, name, rawBd) {
    const full = mergeFormat(savedFormat);
    const key = classFold(name);
    const bd = DL.bdOf(rawBd, { cls: true });
    if (key && bd) full.classBd[key] = bd; else delete full.classBd[key];
    const format = cleanFormat(full);
    return { format, key, bd: format.classBd[key] || null };
}
// La letra de la franja de UNA clasificación: se guarda con el formato del registro. hex vacío/inválido = automática. Devuelve { format (revisado, para guardar), key, tc (lo que quedó o null) }.
function setClassText(savedFormat, name, hex) {
    const full = mergeFormat(savedFormat);
    const key = classFold(name);
    if (key && /^#[0-9a-fA-F]{6}$/.test(String(hex || ''))) full.classTx[key] = String(hex).toLowerCase(); else delete full.classTx[key];
    const format = cleanFormat(full);
    return { format, key, tc: format.classTx[key] || null };
}
// El formato que se ve en la PANTALLA (Daniel, 2026-11-26, «menú en el encabezado»): solo lo que la persona dejó guardado para cada columna (las columnas se emparejan por el nombre sin mayúsculas ni acentos, como en el Excel).
// Lo automático del Excel (montos como Moneda, fechas como Fecha corta, llave en lila) no se aplica en pantalla: así la tabla no cambia sola. Devuelve un arreglo del mismo largo que `columns`, con null donde no hay formato.
const columnKey = (name) => fold(name).slice(0, 80);
function screenFormats(columns, savedFormat) {
    const fmt = mergeFormat(savedFormat);
    return columns.map((c) => { const f = fmt.columns[columnKey(c.name)]; return f && Object.keys(f).length ? { ...f } : null; });
}
// El tipo de dato de cada columna (arreglo del mismo largo que `columns`, null = Automático): el que la persona dejó guardado, si su clase lo admite.
function typesOf(columns, savedFormat) {
    const fmt = mergeFormat(savedFormat);
    return columns.map((c) => { const f = fmt.columns[columnKey(c.name)]; const t = f && f.type; return t && FlexTypes.typesFor(c.kind).includes(t) ? t : null; });
}
// Guarda (o borra, con un formato vacío) el formato de UNA columna dentro del formato completo del registro. Devuelve { format, key, fmt } con lo que de verdad quedó.
function setColumnFormat(savedFormat, name, rawColumnFormat) {
    const full = mergeFormat(savedFormat);
    const key = columnKey(name);
    const clean = cleanColumnFormat(rawColumnFormat);
    if (Object.keys(clean).length) full.columns[key] = clean; else delete full.columns[key];
    return { format: cleanFormat(full), key, fmt: Object.keys(clean).length ? clean : null };
}

// Cuando a una columna se le cambia el nombre, su formato guardado la sigue (si el nombre nuevo no tiene ya uno). Devuelve el formato nuevo, o null si no hay nada que mover.
function renameColumnFormat(savedFormat, oldName, newName) {
    if (!savedFormat) return null;
    const full = mergeFormat(savedFormat);
    const from = columnKey(oldName);
    const to = columnKey(newName);
    if (!from || !to || from === to || !full.columns[from] || full.columns[to]) return null;
    full.columns[to] = full.columns[from];
    delete full.columns[from];
    return cleanFormat(full);
}

// ---- cómo se escribe cada cosa en Excel ---------------------------------------------------------------------------------------------------------------------
const zeros = (n) => (n > 0 ? `.${'0'.repeat(n)}` : '');
function numFmtOf(f) {
    const dec = Number.isInteger(f.dec) ? f.dec : null;
    const sym = CURRENCIES[f.cur || 'MXN'];
    switch (f.nf) {
        case 'numero': {
            const base = (f.miles ? '#,##0' : '0') + zeros(dec === null ? 2 : dec);
            if (f.neg === 'rojo') return `${base};[Red]-${base}`;
            if (f.neg === 'par') return `${base}_);(${base})`;
            return base;
        }
        case 'moneda': {
            const base = `"${sym}"#,##0${zeros(dec === null ? 2 : dec)}`;
            if (f.neg === 'rojo') return `${base};[Red]-${base}`;
            if (f.neg === 'par') return `${base}_);(${base})`;
            return base;
        }
        case 'contabilidad': {
            const d = zeros(dec === null ? 2 : dec);
            return `_("${sym}"* #,##0${d}_);_("${sym}"* (#,##0${d});_("${sym}"* "-"??_);_(@_)`;
        }
        case 'fcorta': return 'dd/mm/yyyy';
        case 'fhora': return 'dd/mm/yyyy hh:mm';
        case 'flarga': return 'dddd, d "de" mmmm "de" yyyy';
        case 'hora': return 'hh:mm:ss';
        case 'porcentaje': return `0${zeros(dec === null ? 2 : dec)}%`;
        case 'fraccion': return '# ?/?';
        case 'cientifica': return `0${zeros(dec === null ? 2 : dec)}E+00`;
        default: return null;
    }
}
const argb = (hex) => `FF${hex.slice(1).toUpperCase()}`;
// La alineación del encabezado de una columna: lo que lleve en su panel (horizontal, vertical, «Ajustar texto») y, si no lleva, la de siempre (`horizontal`).
function headerAlignment(f, horizontal) {
    const a = { vertical: f.hva || 'middle' };
    const h = f.hal || horizontal;
    if (h) a.horizontal = h;
    if (f.hwrap) a.wrapText = true;
    return a;
}
function styleOf(f, extra = {}) {
    const style = {};
    const font = {};
    if (f.fam) font.name = f.fam;
    if (f.size) font.size = f.size;
    if (f.b || extra.bold) font.bold = true;
    if (f.i) font.italic = true;
    if (f.u) font.underline = true;
    if (f.ink || extra.ink) font.color = { argb: argb(f.ink || extra.ink) };
    if (Object.keys(font).length) style.font = font;
    const fill = f.fill || extra.fill;
    if (fill) style.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(fill) } };
    const al = f.al || extra.al;
    // sin pedir alineación ni «Ajustar texto» no se le pone estilo a las celdas (3 millones de celdas con estilo hacían la descarga el doble de lenta)
    if (al || f.va || f.wrap) {
        style.alignment = { vertical: f.va || 'middle' };
        if (al) style.alignment.horizontal = al;
        if (f.wrap) style.alignment.wrapText = true;
    }
    // los bordes de la columna ya no van aquí: son un RANGO (arriba del encabezado, abajo del último renglón…) y los dibuja la cuadrícula de líneas (writeWorkbook, igual que las líneas de «Mi personalización de Descarga»)
    if (extra.bd) { const side = { style: 'thin', color: { argb: 'FF000000' } }; style.border = { top: side, left: side, bottom: side, right: side }; }
    const nf = numFmtOf(f);
    if (nf) style.numFmt = nf;
    return style;
}

// ---- lo que dice cada texto del libro (es/en) --------------------------------------------------------------------------------------------------------------
const T = {
    es: { data: 'Datos', summary: 'Resumen', general: 'DATOS GENERALES', kpis: 'INDICADORES', registry: 'Registro', lastLoad: 'Última carga', file: 'Archivo cargado', loadedBy: 'Cargado por', downloadedBy: 'Descargado por', downloadedAt: 'Descargado el', filters: 'Filtros aplicados', none: 'Ninguno', search: 'Búsqueda', colFilters: 'Filtros de columna', rows: 'Renglones', columns: 'Columnas', visible: 'visibles', of: 'de', days: 'Días del mes', sum: 'Suma', avg: 'Promedio', distinct: 'distintos', total: 'Total', vs: 'Contra', up: 'sube', down: 'baja', same: 'igual', downloadedOn: 'Descargado el', at: 'a las', by: 'por', totals: 'Totales' },
    en: { data: 'Data', summary: 'Summary', general: 'GENERAL DATA', kpis: 'INDICATORS', registry: 'Record', lastLoad: 'Last load', file: 'Loaded file', loadedBy: 'Loaded by', downloadedBy: 'Downloaded by', downloadedAt: 'Downloaded on', filters: 'Filters applied', none: 'None', search: 'Search', colFilters: 'Column filters', rows: 'Rows', columns: 'Columns', visible: 'visible', of: 'of', days: 'Days in month', sum: 'Sum', avg: 'Average', distinct: 'distinct', total: 'Total', vs: 'Versus', up: 'up', down: 'down', same: 'same', downloadedOn: 'Downloaded on', at: 'at', by: 'by', totals: 'Totals' },
};
const MONTHS = { es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], en: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] };
const pad2 = (n) => String(n).padStart(2, '0');
// 'AAAA-MM-DD HH:MM:SS' (UTC) o un Date → «26/nov/2026 01:03» en la hora de quien mira (tz = minutos que va detrás de UTC)
function whenText(value, tz, lang) {
    const d = value instanceof Date ? value : new Date(`${String(value).replace(' ', 'T')}Z`);
    if (Number.isNaN(d.getTime())) return '';
    const local = new Date(d.getTime() - (Number(tz) || 0) * 60000);
    return `${pad2(local.getUTCDate())}/${MONTHS[lang][local.getUTCMonth()]}/${local.getUTCFullYear()} ${pad2(local.getUTCHours())}:${pad2(local.getUTCMinutes())}`;
}
const daysInMonth = (period) => { const m = /^(\d{4})-(\d{2})$/.exec(period || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate() : null; };
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/;
const TIME_ONLY = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;
// una hora suelta (tipo «Hora») se escribe como la parte del día que es (Excel la guarda como fracción de día)
const toDate = (text) => {
    const m = ISO_DATE.exec(text);
    if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0)));
    const h = TIME_ONLY.exec(text);
    return h ? new Date(Date.UTC(1899, 11, 30, Number(h[1]), Number(h[2]), Number(h[3] || 0))) : null;
};
const MONEY_NAME = /(costo|cost|precio|price|importe|monto|amount|valor total)/;

// El formato que de verdad se aplica a cada columna del libro: lo de siempre (llave en lila, montos como Moneda, fechas como Fecha corta, meses a la derecha) y, encima, lo que la persona dejó guardado.
// decOverride (0 a 6): los decimales que la persona eligió en pantalla (`Encabezados y celdas` › Celdas): valen para toda columna con números (también las que traen su formato propio); null = los de cada columna.
function effectiveColumns(columns, format, sampleRows, decOverride = null, numbers = null) {
    return columns.map((c, i) => {
        const base = {};
        if (format.keyFill && c.group === 'key') base.fill = format.keyFill;
        let dateLike = false;
        // con un TIPO de dato guardado ya no se adivina: Texto y Número se quedan como vienen; Fecha, Fecha y hora y Hora se escriben como fecha u hora de Excel
        const typedNf = c.group === 'value' ? null : ({ date: 'fcorta', datetime: 'fhora', time: 'hora' })[c.type] || null;
        if (c.group !== 'value' && !typedNf && c.type !== 'text' && c.type !== 'number') {
            let seen = 0; let ok = 0;
            for (const r of sampleRows) { const v = r[i]; if (v === null || v === undefined || v === '') continue; seen += 1; if (typeof v === 'string' && ISO_DATE.test(v)) ok += 1; }
            dateLike = seen > 0 && ok / seen >= 0.9;
        }
        if (dateLike) base.nf = 'fcorta';
        if (typedNf) base.nf = typedNf;
        if (c.group === 'value' && MONEY_NAME.test(fold(c.name))) { base.nf = 'moneda'; base.dec = 2; }
        const mine = format.columns[fold(c.name)] || {};
        const f = { ...base, ...mine };
        // un formato de número guardado «General» no existe (se borra); si la persona dejó la columna sin tipo se queda lo automático
        const isDate = f.nf === 'fcorta' || f.nf === 'flarga' || f.nf === 'hora' || f.nf === 'fhora';
        if (Number.isInteger(decOverride) && decOverride >= 0 && decOverride <= 6 && !(isDate && c.group !== 'value')) {
            let seen = 0; let numbers = 0;
            for (const r of sampleRows) { const v = r[i]; if (v === null || v === undefined || v === '') continue; seen += 1; if (typeof v === 'number') numbers += 1; }
            if (c.group === 'value' || (seen > 0 && numbers / seen >= 0.9)) { f.dec = decOverride; if (!f.nf) f.nf = 'numero'; }
        }
        // Mi personalización de Descarga: la coma de miles y los negativos valen para las columnas con números que no traen su propio formato (las que sí lo traen mandan)
        if (numbers && (numbers.miles || numbers.neg !== 'normal') && !(isDate && c.group !== 'value')) {
            let seen = 0; let nums = 0; let maxDec = 0;
            for (const r of sampleRows) { const v = r[i]; if (v === null || v === undefined || v === '') continue; seen += 1; if (typeof v === 'number') { nums += 1; const d = String(v).includes('e') ? 0 : (String(v).split('.')[1] || '').length; if (d > maxDec) maxDec = d; } }
            if (c.group === 'value' || (seen > 0 && nums / seen >= 0.9)) {
                if (!f.nf) { f.nf = 'numero'; f.dec = Number.isInteger(f.dec) ? f.dec : Math.min(maxDec, 4); }
                if (f.nf === 'numero' && numbers.miles && f.miles !== true) f.miles = true;
                if ((f.nf === 'numero' || f.nf === 'moneda') && numbers.neg !== 'normal' && !f.neg) f.neg = numbers.neg;
            }
        }
        return { f, isDate: isDate && c.group !== 'value' };
    });
}

// Arma el libro y lo escribe en `stream`. batches = lotes de renglones ya filtrados y con SOLO las columnas que se bajan, en su orden.
//   columns: [{ key, label, name, group ('key'|'data'|'value'|'load'), kind }]   meta: { lang, tz, registryName, by, lastLoad: { fileName, loadedBy, createdAt }|null, filtersText, totalColumns }
// Mismo cálculo que downloadPresets.colWidth (no se importa de allá: downloadPresets.js ya usa este archivo)
const DLP_colWidth = (cw, labelLength, defaultWidth) => (cw === 'header' ? Math.min(60, Math.max(8, Number(labelLength) + 4)) : (cw === 'min' ? 8 : defaultWidth));
// El renglón de totales de un Excel (los cálculos de la franja Σ de la pantalla): totals[i] = { fn, v } o null por columna. Va con el estilo del encabezado (headStyle(i) → { ink, fill } en #rrggbb), el formato de la columna
// (formatAt(i)) en las sumas, promedios, mínimos y máximos y entero con comas en los conteos; la etiqueta va en la primera columna sin cálculo; borderAt(i) (opcional) son los bordes que pide la cuadrícula de líneas.
function addTotalsRow(sheet, { totals, label, headStyle, formatAt, borderAt = null }) {
    const tRow = sheet.addRow(totals.map((x) => (x ? x.v : null)));
    const labelAt = totals.findIndex((x) => !x);
    if (labelAt >= 0) tRow.getCell(labelAt + 1).value = label;
    totals.forEach((t, i) => {
        const hs = headStyle(i);
        const ink = argb(hs.ink);
        const base = styleOf(formatAt(i)) || {};
        const numeric = !!t && ['sum', 'avg', 'min', 'max'].includes(t.fn);
        const bd = borderAt ? borderAt(i) : null;
        tRow.getCell(i + 1).style = {
            font: { bold: true, color: { argb: ink }, ...(base.font && base.font.name ? { name: base.font.name } : {}), ...(base.font && base.font.size ? { size: base.font.size } : {}) },
            ...(hs.fill ? { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(hs.fill) } } } : {}),
            numFmt: numeric ? (base.numFmt || '#,##0.##') : '#,##0',
            alignment: { horizontal: i === labelAt ? 'left' : 'right', vertical: 'middle' },
            border: { top: { style: 'thin', color: { argb: ink } }, ...(bd || {}) },
        };
    });
    tRow.commit();
}
// totals (opcional): una entrada por columna que se baja, { fn, v } (el cálculo que la persona eligió en la franja Σ y su resultado) o null; con alguno, el Excel lleva un último renglón de totales
// paint (opcional, Registros pieza 3): { res: RegColors.resolver(...), sids: [llave estable de cada columna que se baja] }; cada renglón trae su `rid` y la celda sale con el relleno que lleva en pantalla (celda › renglón › columna) y letra clara u oscura
async function writeWorkbook({ stream, batches, columns, format, meta, decOverride = null, totals = null, paint = null }) {
    // decOverride también puede venir en la personalización (format.numbers.dec); lo que la persona ve en pantalla manda sobre ella
    const lang = meta.lang === 'en' ? 'en' : 'es';
    const tt = T[lang];
    const fmt = format || mergeFormat(null);
    const sample = [];
    for (const b of batches) { for (const r of b) { sample.push(r); if (sample.length >= 500) break; } if (sample.length >= 500) break; }
    const numbers = fmt.numbers || null;
    if (decOverride === null && numbers && Number.isInteger(numbers.dec)) decOverride = numbers.dec;
    const eff = effectiveColumns(columns, fmt, sample, decOverride, numbers);

    // lo que sale en la portada y en la fila de apoyo, de un solo recorrido
    let rowCount = 0;
    const firstKey = columns.findIndex((c) => c.group === 'key');
    const distinct = new Set();
    const valueIdx = columns.map((c, i) => (c.group === 'value' ? i : -1)).filter((i) => i >= 0);
    const sums = new Array(columns.length).fill(0);
    const counts = new Array(columns.length).fill(0);
    for (const b of batches) {
        for (const r of b) {
            rowCount += 1;
            if (firstKey >= 0 && r[firstKey] !== null && r[firstKey] !== undefined && r[firstKey] !== '') distinct.add(r[firstKey]);
            valueIdx.forEach((i) => { const v = r[i]; if (typeof v === 'number') { sums[i] += v; counts[i] += 1; } });
        }
    }

    const wb = new ExcelJS.stream.xlsx.WorkbookWriter({ stream, useStyles: true, useSharedStrings: false });
    wb.creator = 'SGN';
    const monthOf = columns.map((c) => (c.group === 'value' ? manual.parsePeriodHeader(c.name) : null));
    let supportKind = fmt.support.kind;
    if (supportKind === 'auto') supportKind = monthOf.some(Boolean) ? 'days' : 'none';
    const hasSupport = supportKind !== 'none';
    const brand = meta.brand || null; // el logo y el nombre de la compañía arriba de la hoja «Datos» (cuando la personalización lo pide)
    const classBands = fmt.cband !== false ? classBandsOf(columns, (c) => c.cls, (c) => CLASS_PALETTE[Number.isInteger(c.color) ? c.color : 0], (c) => (fmt.classTx || {})[classFold(c.cls)] || null) : []; // la franja de clasificación sobre el encabezado (apagada por omisión)
    const headerRow = (hasSupport ? 2 : 1) + (classBands.length ? 1 : 0) + (brand ? xlsxBrand.rowsAbove(brand) : 0);
    const logo = xlsxBrand.prepareLogo(wb, brand);

    // ---- hoja «Datos»
    const dataName = tt.data;
    let frozenCols = fmt.freeze.cols;
    if (frozenCols === 'auto') { frozenCols = 0; while (frozenCols < columns.length && columns[frozenCols].group === 'key') frozenCols += 1; }
    // las líneas (bordes) de la personalización: la descarga es una cuadrícula (renglón 0 = encabezado); las columnas se buscan por el nombre que se ve o por el de la columna
    // los bordes que la persona le puso a cada columna van primero y las líneas de la personalización encima
    // primero el contorno de cada clasificación (un recuadro por tramo de columnas seguidas) y encima los de cada columna: lo más específico manda
    const classLayers = [];
    Object.keys(fmt.classBd || {}).forEach((name) => {
        const idx = columns.map((c, i) => (c.cls && classFold(c.cls) === name ? i : -1)).filter((i) => i >= 0);
        if (!idx.length) return;
        const color = CLASS_PALETTE[Number.isInteger(columns[idx[0]].color) ? columns[idx[0]].color : 0] || CLASS_PALETTE[0];
        DL.runsOf(idx).forEach((run) => { const layer = DL.layerOfBd(fmt.classBd[name], run.c1, run.c2, color); if (layer) classLayers.push(layer); });
    });
    const bdLayers = classLayers.concat(columns.map((c, i) => DL.layerOfBd(DL.bdOf(eff[i].f.bd), i, i)).filter(Boolean));
    const allLines = bdLayers.concat(fmt.lines && fmt.lines.length ? fmt.lines : []);
    const hasTotals = Array.isArray(totals) && totals.length === columns.length && totals.some(Boolean); // el renglón de totales cuenta en la cuadrícula: el contorno de una clasificación lo rodea igual que en pantalla
    const grid = allLines.length ? DL.createGrid(allLines, { rows: rowCount + (hasTotals ? 1 : 0), cols: columns.length, colIndex: (name) => { const f = fold(name); return columns.findIndex((c) => fold(c.label) === f || fold(c.name) === f); } }) : null;
    const sheet = wb.addWorksheet(dataName, { views: [{ state: 'frozen', xSplit: Math.min(frozenCols, columns.length), ySplit: fmt.freeze.header ? headerRow : 0 }] });
    // anchos: lo más largo del título y de los primeros renglones
    const approxLen = (c, e, v) => {
        if (v === null || v === undefined || v === '') return 0;
        if (typeof v === 'number') { const dec = Number.isInteger(e.f.dec) ? e.f.dec : 0; const t = e.f.nf === 'porcentaje' ? `${(v * 100).toFixed(dec)}%` : v.toFixed(Math.max(dec, Number.isInteger(v) ? 0 : Math.min(4, String(v).split('.')[1] ? String(v).split('.')[1].length : 0))); return t.length + (e.f.nf === 'moneda' || e.f.nf === 'contabilidad' ? 3 : 0) + (e.f.miles || e.f.nf === 'moneda' || e.f.nf === 'contabilidad' ? Math.floor(t.length / 3) : 0); }
        if (e.isDate) return e.f.nf === 'flarga' ? 30 : (e.f.nf === 'fhora' ? 17 : 10);
        return String(v).length;
    };
    const look = fmt.look || null; // colores de letra y renglones alternos y ancho de columnas de la personalización de la descarga (null = como siempre)
    const lookArgb = (hex) => `FF${String(hex).slice(1).toUpperCase()}`;
    sheet.columns = columns.map((c, i) => {
        let max = String(c.label).length + 3;
        for (const r of sample) max = Math.max(max, approxLen(c, eff[i], r[i]));
        const baseStyle = styleOf(eff[i].f);
        const style = look && look.bodyInk ? { ...(baseStyle || {}), font: { ...((baseStyle && baseStyle.font) || {}), color: { argb: lookArgb(look.bodyInk) } } } : baseStyle;
        // los números y las fechas ya van a la derecha en Excel: sin pedir alineación no se le pone estilo a las celdas (3 millones de celdas con estilo hacían la descarga el doble de lenta)
        const own = Math.min(60, Math.max(8, Math.round(max * 1.1 + 2)));
        let width = look ? DLP_colWidth(look.cw, String(c.label).length, own) : own;
        if (brand && brand.logo && i === 0) width = Math.max(width, 14); // la primera columna lleva el logo
        return { key: `c${i}`, width, style };
    });
    logo.attach(sheet);
    if (brand) xlsxBrand.writeBrandRows(sheet, brand, columns.length, sheet.columns.map((c) => c.width), look);
    if (hasSupport) {
        const row = sheet.addRow(columns.map(() => null));
        const firstMonth = monthOf.findIndex(Boolean);
        columns.forEach((c, i) => {
            const cell = row.getCell(i + 1);
            cell.style = {};
            let v = null;
            if (supportKind === 'days') v = monthOf[i] ? daysInMonth(monthOf[i]) : null;
            else if (c.group === 'value' && counts[i]) v = supportKind === 'sum' ? sums[i] : sums[i] / counts[i];
            if (v !== null) { cell.value = v; cell.style = { font: { bold: fmt.support.bold, color: { argb: argb(fmt.support.ink) } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(fmt.support.fill) } }, alignment: { horizontal: 'center', vertical: 'middle' }, numFmt: supportKind === 'avg' ? '#,##0.00' : '#,##0.##' }; }
        });
        // la etiqueta de la fila, pegada a la primera columna de valor
        const labelAt = (firstMonth > 0 ? firstMonth : (valueIdx[0] > 0 ? valueIdx[0] : 1)) - 1;
        const label = row.getCell(labelAt + 1);
        label.value = supportKind === 'days' ? tt.days : supportKind === 'sum' ? tt.sum : tt.avg;
        label.style = { font: { italic: true, color: { argb: 'FF7A5F7D' } }, alignment: { horizontal: 'right' } };
        row.commit();
    }
    if (classBands.length) writeClassBand(sheet, columns.length, classBands);
    const head = sheet.addRow(columns.map((c) => c.label));
    columns.forEach((c, i) => {
        const mine = eff[i].f; // el encabezado de esta columna (si la persona le puso uno) manda sobre el de todo el registro
        head.getCell(i + 1).style = { font: { bold: mine.hb === true || fmt.header.bold, color: { argb: argb(mine.hink || fmt.header.ink) } }, ...((mine.hfill || fmt.header.fill) ? { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(mine.hfill || fmt.header.fill) } } } : {}), alignment: headerAlignment(mine, c.group === 'value' ? 'center' : 'left') };
    });
    if (grid) columns.forEach((c, i) => { const bd = DL.excelBorder(grid.cell(0, i)); if (bd) head.getCell(i + 1).border = bd; });
    head.commit();
    // con renglón de totales el filtro abarca solo los datos: así ordenar o filtrar no revuelve los totales con los renglones
    if (fmt.header.filter) sheet.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: hasTotals ? headerRow + rowCount : headerRow, column: columns.length } };
    let gridRow = 0;
    let dataRow = 0;
    // Las celdas sin dato (Daniel, 2026-12-09: «si en sistema aparece la línea, así debe bajar»): como la pantalla, un guion «—»; la personalización de Descarga puede dejarlas vacías o con cero en las columnas de números
    const emptyMode = EMPTY_MODES.includes(fmt.empty) ? fmt.empty : 'dash';
    const numericAt = columns.map((c, i) => {
        if (eff[i].isDate) return false;
        if (c.group === 'value') return true;
        let seen = 0; let nums = 0;
        for (const r of sample) { const v = r[i]; if (v === null || v === undefined || v === '') continue; seen += 1; if (typeof v === 'number') nums += 1; }
        return seen > 0 && nums / seen >= 0.9;
    });
    const fillAt = columns.map((c, i) => (emptyMode === 'blank' ? undefined : (emptyMode === 'dash' ? EMPTY_DASH : (numericAt[i] ? 0 : undefined))));
    // el guion va a la derecha en las columnas de números y fechas (como sus datos) cuando la columna no trae su propia alineación
    const dashRightAt = columns.map((c, i) => fillAt[i] === EMPTY_DASH && !eff[i].f.al && (numericAt[i] || eff[i].isDate));
    const hasFill = fillAt.some((x) => x !== undefined);
    const colPaint = paint ? columns.map((c, i) => paint.res.col(paint.sids[i])) : []; // el color de cada columna (el de un renglón o una celda manda sobre él)
    for (const b of batches) {
        for (const r of b) {
            const values = r.map((v, i) => (eff[i].isDate && typeof v === 'string' ? toDate(v) || v : (fillAt[i] !== undefined && (v === null || v === undefined || v === '') ? fillAt[i] : v)));
            const row = sheet.addRow(values);
            if (hasFill) for (let i = 0; i < columns.length; i += 1) if (dashRightAt[i] && (r[i] === null || r[i] === undefined || r[i] === '')) row.getCell(i + 1).alignment = { vertical: eff[i].f.va || 'middle', horizontal: 'right' };
            if (paint) {
                const rid = r.rid || '';
                const rowHex = paint.res.row(rid);
                const cellsHere = paint.res.hasCells(rid);
                if (rowHex || cellsHere || colPaint.some(Boolean)) {
                    for (let i = 0; i < columns.length; i += 1) {
                        const hex = (cellsHere ? paint.res.cell(rid, paint.sids[i]) : null) || rowHex || colPaint[i];
                        if (!hex) continue;
                        const cell = row.getCell(i + 1);
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: lookArgb(hex) } };
                        cell.font = { ...(cell.font || {}), color: { argb: lookArgb(RegColors.inkFor(hex)) } };
                    }
                }
            }
            if (look && look.zebra && dataRow++ % 2 === 1) for (let i = 0; i < columns.length; i += 1) row.getCell(i + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: lookArgb(look.zebra) } }; // renglones alternos (cebra)
            if (grid) { gridRow += 1; for (let i = 0; i < columns.length; i += 1) { const bd = DL.excelBorder(grid.cell(gridRow, i)); if (bd) row.getCell(i + 1).border = bd; } }
            row.commit();
        }
    }
    // el renglón de totales (los cálculos de la franja Σ de la pantalla), con el estilo del encabezado; la etiqueta «Totales» va en la primera columna que no lleva cálculo
    if (hasTotals) {
        gridRow += 1;
        addTotalsRow(sheet, { totals, label: tt.totals, headStyle: (i) => ({ ink: eff[i].f.hink || fmt.header.ink, fill: eff[i].f.hfill || fmt.header.fill }), formatAt: (i) => eff[i].f, borderAt: grid ? (i) => DL.excelBorder(grid.cell(gridRow, i)) : null });
    }
    sheet.commit();

    // ---- hoja «Resumen» (portada)
    if (fmt.cover.on) {
        const cover = wb.addWorksheet(tt.summary, { views: [{ showGridLines: false }] });
        cover.columns = [{ width: 14 }, { width: 14 }, { width: 18 }, { width: 18 }, { width: 14 }, { width: 14 }, { width: 18 }, { width: 18 }];
        const purple = argb(fmt.header.fill || flexExcel_DEFAULT_FILL);
        // las celdas se combinan ANTES de cerrar el renglón (después Excel en flujo ya no las deja tocar)
        const put = (rowNo, fn, merges = []) => { const row = cover.getRow(rowNo); fn(row); merges.forEach((m) => cover.mergeCells(m)); row.commit(); };
        const lab = { font: { bold: true, color: { argb: 'FF555555' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF6FA' } }, alignment: { vertical: 'middle' } };
        const thin = { style: 'thin', color: { argb: 'FFD4D4D4' } };
        const box = { top: thin, left: thin, bottom: thin, right: thin };
        put(1, () => {});
        put(2, (row) => { row.height = 30; row.getCell(1).value = fmt.cover.title || meta.registryName; row.getCell(1).style = { font: { size: 20, bold: true, color: { argb: look && look.titleInk ? lookArgb(look.titleInk) : 'FF3A1B3D' } }, alignment: { vertical: 'middle' } }; }, ['A2:H2']);
        put(3, (row) => { if (fmt.cover.date === false) return; row.getCell(1).value = `${tt.downloadedOn} ${whenText(new Date(), meta.tz, lang)} ${tt.by} ${meta.by}`; row.getCell(1).style = { font: { color: { argb: 'FF666666' } } }; }, fmt.cover.date === false ? [] : ['A3:H3']);
        put(4, (row) => { for (let c = 1; c <= 8; c += 1) row.getCell(c).border = { bottom: { style: 'thick', color: { argb: purple } } }; row.height = 6; });
        if (fmt.cover.general !== false) put(6, (row) => { row.getCell(1).value = tt.general; row.getCell(1).style = { font: { bold: true, color: { argb: argb(fmt.header.ink) } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: purple } } }; }, ['A6:H6']);
        const ll = meta.lastLoad;
        const pairs = [
            [[tt.registry, meta.registryName], [tt.lastLoad, ll ? whenText(ll.createdAt, meta.tz, lang) : '—']],
            [[tt.file, ll && ll.fileName ? ll.fileName : '—'], [tt.loadedBy, ll && ll.loadedBy ? ll.loadedBy : '—']],
            [[tt.filters, [meta.searchText ? `${tt.search}: «${meta.searchText}»` : '', meta.hasColumnFilters ? tt.colFilters : ''].filter(Boolean).join(' · ') || tt.none], [tt.downloadedBy, meta.by]],
            [[tt.rows, rowCount], [tt.columns, `${columns.length} ${tt.of} ${meta.totalColumns} ${tt.visible}`]],
        ];
        (fmt.cover.general === false ? [] : pairs).forEach(([a, b], k) => {
            const n = 7 + k;
            put(n, (row) => {
                row.getCell(1).value = a[0]; row.getCell(1).style = { ...lab, border: box };
                row.getCell(3).value = a[1]; row.getCell(3).style = { alignment: { vertical: 'middle', horizontal: 'left' }, border: box, numFmt: typeof a[1] === 'number' ? '#,##0' : undefined };
                row.getCell(5).value = b[0]; row.getCell(5).style = { ...lab, border: box };
                row.getCell(7).value = b[1]; row.getCell(7).style = { alignment: { vertical: 'middle', horizontal: 'left' }, border: box };
            }, [`A${n}:B${n}`, `C${n}:D${n}`, `E${n}:F${n}`, `G${n}:H${n}`]);
        });
        // indicadores
        const lastTwo = valueIdx.slice(-2);
        const tiles = [];
        fmt.cover.kpis.forEach((k) => {
            if (k === 'rows') tiles.push({ label: tt.rows, value: rowCount, nf: '#,##0' });
            else if (k === 'distinct' && firstKey >= 0) tiles.push({ label: `${columns[firstKey].label} ${tt.distinct}`, value: distinct.size, nf: '#,##0' });
            else if (k === 'last' && lastTwo.length) { const i = lastTwo[lastTwo.length - 1]; tiles.push({ label: `${tt.total} ${columns[i].label}`, value: sums[i], nf: '#,##0.##' }); }
            else if (k === 'change' && lastTwo.length === 2 && sums[lastTwo[0]] !== 0) { const [a, b] = lastTwo; tiles.push({ label: `${tt.vs} ${columns[a].label}`, value: (sums[b] - sums[a]) / Math.abs(sums[a]), nf: '+0.0%;-0.0%;0.0%' }); }
        });
        if (tiles.length) {
            put(12, (row) => { row.getCell(1).value = tt.kpis; row.getCell(1).style = { font: { bold: true, color: { argb: argb(fmt.header.ink) } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: purple } } }; }, ['A12:H12']);
            const tile = { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF2FA' } }, alignment: { horizontal: 'center', vertical: 'middle' }, border: box };
            put(13, (row) => { row.height = 18; tiles.slice(0, 4).forEach((t, k) => { const c = row.getCell(1 + k * 2); c.value = t.label; c.style = { ...tile, font: { size: 10, color: { argb: 'FF7A5F7D' } } }; }); }, tiles.slice(0, 4).map((t, k) => `${String.fromCharCode(65 + k * 2)}13:${String.fromCharCode(66 + k * 2)}13`));
            put(14, (row) => { row.height = 30; tiles.slice(0, 4).forEach((t, k) => { const c = row.getCell(1 + k * 2); c.value = t.value; c.style = { ...tile, font: { size: 18, bold: true, color: { argb: 'FF3A1B3D' } }, numFmt: t.nf }; }); }, tiles.slice(0, 4).map((t, k) => `${String.fromCharCode(65 + k * 2)}14:${String.fromCharCode(66 + k * 2)}14`));
        }
        cover.commit();
    }
    await wb.commit();
}

module.exports = { DEFAULTS, setClassBorders, setClassText, classFold, FONTS, NUMBER_FORMATS, CURRENCIES, cleanFormat, cleanColumnFormat, cleanClassFormat, mergeFormat, columnKey, screenFormats, typesOf, setColumnFormat, renameColumnFormat, numFmtOf, styleOf, headerAlignment, classBandsOf, writeClassBand, writeWorkbook, addTotalsRow, daysInMonth, effectiveColumns };
