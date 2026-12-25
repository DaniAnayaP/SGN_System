// ---------------------------------------------------------------------------
// ARCHIVOS DE UN REPORTE (Daniel, 2026-12-24: «descargar diferentes tipos de archivos, Excel, pdf, Word, csv»). Todo se arma en el celular, sin librerías de fuera y sin mandar nada a ningún lado:
// CSV, Excel (.xlsx con las sumas vivas), Word (.docx), PDF e imagen. No sabe nada del Checador: recibe un «modelo» y sirve para cualquier servicio. Solo define `window.MiFiles`.
//   modelo = { title, sub, foot, sheet, cols: [{ id, label, type: 'text'|'date'|'clock'|'dur' }], lines: [{ k: 'group'|'row'|'sub'|'total', label?, v?: [...] }],
//              fmt(type, value) => texto, opts: { landscape, color, sign: [izq, der] | null, chart: [{ label, value }] | null, chartTitle } }
//   valores: date = 'AAAA-MM-DD' · clock y dur = minutos · money = centavos · num = número (o texto si la celda no lo era) · text = texto. Nada de eso es HTML: cada archivo escapa lo suyo.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const enc = (s) => new TextEncoder().encode(s);
const xml = (s) => String(s === null || s === undefined ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ACCENT = '6F46C2'; const SOFT = 'ECE5FA'; const GRAY = 'EDEEF1'; const BAR = '2A7DE1';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const labelAt = (m) => (m.labelCol === undefined ? 0 : m.labelCol); // dónde va «Total»: la primera columna que no se suma

// ---------------- CSV (para pasarlo a otro sistema: solo los renglones, sin totales) ----------------
// Un texto que empieza como fórmula se guarda como texto: si no, al abrirlo en una hoja de cálculo se ejecutaría (lugares y notas los escribe la gente)
const csvCell = (s, isText) => { let t = String(s === null || s === undefined ? '' : s); if (isText && /^[=+\-@\t\r]/.test(t)) t = `'${t}`; return /[",\r\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
function csv(m) {
    const value = (c, v) => (v === null || v === undefined || v === '' ? '' : c.type === 'date' ? v : c.type === 'text' || c.type === 'num' ? v : c.type === 'money' ? (v / 100).toFixed(2) : m.fmt(c.type, v));
    const head = m.cols.map((c) => csvCell(c.label, true)).join(',');
    const rows = m.lines.filter((l) => l.k === 'row').map((l) => m.cols.map((c, i) => csvCell(value(c, l.v[i]), c.type === 'text')).join(','));
    return enc(`﻿${[head, ...rows].join('\r\n')}\r\n`);
}

// ---------------- ZIP sin comprimir (lo que son por dentro .xlsx y .docx) ----------------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i += 1) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const join = (parts) => { const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0; parts.forEach((p) => { out.set(p, at); at += p.length; }); return out; };
const le = (values) => { const out = []; values.forEach(([v, n]) => { for (let i = 0; i < n; i += 1) out.push((v >>> (8 * i)) & 255); }); return Uint8Array.from(out); };
function zip(files) {
    const local = []; const central = []; let offset = 0;
    const DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
    files.forEach(([name, data]) => {
        const n = enc(name); const body = typeof data === 'string' ? enc(data) : data; const crc = crc32(body);
        const head = le([[0x04034b50, 4], [20, 2], [0x0800, 2], [0, 2], [0, 2], [DATE, 2], [crc, 4], [body.length, 4], [body.length, 4], [n.length, 2], [0, 2]]);
        local.push(head, n, body);
        central.push(le([[0x02014b50, 4], [20, 2], [20, 2], [0x0800, 2], [0, 2], [0, 2], [DATE, 2], [crc, 4], [body.length, 4], [body.length, 4], [n.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]), n);
        offset += head.length + n.length + body.length;
    });
    const dir = join(central);
    return join([...local, dir, le([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [dir.length, 4], [offset, 4], [0, 2]])]);
}

// ---------------- Excel ----------------
const colName = (i) => { let n = i + 1; let s = ''; while (n) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
const serial = (date) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000);
function xlsx(m) {
    const color = m.opts.color !== false;
    const rows = []; let r = 0;
    const cell = (i, style, inner, attrs) => `<c r="${colName(i)}${r}" s="${style}"${attrs || ''}>${inner}</c>`;
    const str = (i, style, text) => cell(i, style, `<is><t xml:space="preserve">${xml(text)}</t></is>`, ' t="inlineStr"');
    const push = (cells, height) => { rows.push(`<row r="${r}"${height ? ` ht="${height}" customHeight="1"` : ''}>${cells}</row>`); };
    r = 1; push(str(0, 1, m.title), 21); r = 2; push(str(0, 2, m.sub)); r = 4; push(m.cols.map((c, i) => str(i, 3, c.label)).join(''), 18);
    const all = []; let group = []; // renglones de datos: para que las sumas sean fórmulas y no números copiados
    const sumOf = (i, list) => { const L = colName(i); const parts = []; let a = null; let b = null; list.forEach((n) => { if (a === null) { a = n; b = n; } else if (n === b + 1) b = n; else { parts.push([a, b]); a = n; b = n; } }); if (a !== null) parts.push([a, b]); return parts.map(([x, y]) => (x === y ? `${L}${x}` : `${L}${x}:${L}${y}`)).join(','); };
    m.lines.forEach((l) => {
        r += 1;
        if (l.k === 'group') { group = []; push(str(0, 10, l.label)); return; }
        if (l.k === 'row') {
            all.push(r); group.push(r);
            push(m.cols.map((c, i) => {
                const v = l.v[i];
                if (v === null || v === undefined || v === '') return cell(i, 0, '');
                if (c.type === 'date') return cell(i, 4, `<v>${serial(v)}</v>`);
                if (c.type === 'clock') return cell(i, 5, `<v>${v / 1440}</v>`);
                if (c.type === 'dur') return cell(i, 6, `<v>${v / 1440}</v>`);
                if (c.type === 'money') return cell(i, 11, `<v>${v / 100}</v>`);
                if (c.type === 'num' && isNum(v)) return cell(i, 0, `<v>${v}</v>`);
                return str(i, 7, v);
            }).join(''));
            return;
        }
        const list = l.k === 'sub' ? group : all;
        push(m.cols.map((c, i) => {
            if (i === labelAt(m)) return str(i, 8, l.label);
            if (c.type === 'dur' && isNum(l.v[i])) return cell(i, 9, `<f>${list.length ? `SUM(${sumOf(i, list)})` : '0'}</f><v>${l.v[i] / 1440}</v>`);
            if (c.type === 'money' && isNum(l.v[i])) return cell(i, 12, `<f>${list.length ? `SUM(${sumOf(i, list)})` : '0'}</f><v>${l.v[i] / 100}</v>`);
            if (c.type === 'num' && isNum(l.v[i])) return cell(i, 8, `<f>${list.length ? `SUM(${sumOf(i, list)})` : '0'}</f><v>${l.v[i]}</v>`);
            return cell(i, 8, '');
        }).join(''));
    });
    const widths = m.cols.map((c, i) => { let w = c.label.length + 2; m.lines.forEach((l) => { if (!l.v) return; const v = l.v[i]; if (v === null || v === undefined || v === '') return; w = Math.max(w, (c.type === 'date' ? 14 : c.type === 'text' ? String(v).length : c.type === 'money' ? 12 : 7) + 2); }); return Math.min(46, Math.max(9, w)); });
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="1" orientation="${m.opts.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/></worksheet>`;
    const head = color ? ACCENT : GRAY; const soft = color ? SOFT : GRAY;
    const fill = (c) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
    const xf = (font, fillId, numFmt, extra) => `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fillId}" borderId="0" xfId="0"${numFmt ? ' applyNumberFormat="1"' : ''}${fillId ? ' applyFill="1"' : ''}${font ? ' applyFont="1"' : ''}>${extra || ''}</xf>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="4"><numFmt numFmtId="164" formatCode="ddd dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="h:mm"/><numFmt numFmtId="166" formatCode="[h]:mm"/><numFmt numFmtId="167" formatCode="$#,##0.00;-$#,##0.00"/></numFmts><fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF5F6672"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF${color ? 'FFFFFF' : '1D1F24'}"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill(head)}${fill(soft)}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13">${[xf(0, 0, 0), xf(1, 0, 0), xf(2, 0, 0), xf(3, 2, 0), xf(0, 0, 164), xf(0, 0, 165), xf(0, 0, 166), xf(0, 0, 0), xf(4, 3, 0), xf(4, 3, 166), xf(4, 0, 0), xf(0, 0, 167), xf(4, 3, 167)].join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const name = String(m.sheet || 'Reporte').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
    return zip([
        ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
        ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
        ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(name)}" sheetId="1" r:id="rId1"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>`],
        ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
        ['xl/styles.xml', styles],
        ['xl/worksheets/sheet1.xml', sheet],
    ]);
}

// ---------------- el acomodo de la hoja (carta): lo usan el PDF, la imagen y la vista «Hoja», así lo que se ve es lo que sale ----------------
// anchos de Helvetica (32 a 126), en milésimas
const W = '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number);
const WB = '278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584'.split(',').map(Number);
const widthOf = (text, size, bold) => {
    const table = bold ? WB : W; let total = 0;
    for (const ch of String(text)) { let code = ch.charCodeAt(0); if (code > 126) code = (ch.normalize('NFD').charCodeAt(0)); total += code >= 32 && code <= 126 ? table[code - 32] : 556; }
    return (total * size) / 1000;
};
const fit = (text, max, size, bold) => { let t = String(text); if (widthOf(t, size, bold) <= max) return t; while (t.length > 1 && widthOf(`${t}…`, size, bold) > max) t = t.slice(0, -1); return `${t}…`; };

function layout(m) {
    const land = !!m.opts.landscape; const PW = land ? 792 : 612; const PH = land ? 612 : 792; const M = 36; const avail = PW - M * 2;
    const color = m.opts.color !== false; const accent = color ? ACCENT : '1D1F24'; const soft = color ? SOFT : GRAY; const bar = color ? BAR : '8A909A';
    const pages = []; let page; let y;
    const text = (x, yy, s, size, o = {}) => page.push({ t: 'text', x, y: yy, s, size, bold: !!o.bold, color: o.color || '1D1F24', align: o.align || 'l' });
    const rect = (x, yy, w, h, fill) => page.push({ t: 'rect', x, y: yy, w, h, fill });
    const line = (x1, y1, x2, y2, c, width) => page.push({ t: 'line', x1, y1, x2, y2, color: c, width: width || 0.6 });
    const newPage = () => { page = []; pages.push(page); y = M; };
    const value = (c, v) => (v === null || v === undefined || v === '' ? '' : c.type === 'text' ? String(v) : m.fmt(c.type, v));
    // anchos: lo que mide cada columna con su contenido; si no caben, letra más chica y, al final, se recortan las de texto
    let size = 9.5; let widths = [];
    const measure = () => m.cols.map((c, i) => { let w = widthOf(c.label, size, true); m.lines.forEach((l) => { if (!l.v) return; const s = i === labelAt(m) && l.label && l.k !== 'row' ? l.label : value(c, l.v[i]); w = Math.max(w, widthOf(s, size, l.k !== 'row')); }); return Math.min(w, 190) + 10; });
    widths = measure();
    while (widths.reduce((a, b) => a + b, 0) > avail && size > 6.5) { size -= 0.5; widths = measure(); }
    let total = widths.reduce((a, b) => a + b, 0);
    if (total > avail) { const k = avail / total; widths = widths.map((w) => w * k); } else { const extra = (avail - total) / widths.length; widths = widths.map((w) => w + extra); }
    total = avail;
    const rowH = size + 7.5;
    const xs = widths.reduce((a, w) => { a.push(a[a.length - 1] + w); return a; }, [M]);
    const right = (c) => c.type === 'clock' || c.type === 'dur' || c.type === 'money' || c.type === 'num';
    const put = (i, s, yy, o) => { const c = m.cols[i]; const max = widths[i] - 8; const t = fit(s, max, size, o && o.bold); if (right(c)) text(xs[i + 1] - 4, yy, t, size, { ...o, align: 'r' }); else text(xs[i] + 4, yy, t, size, o); };
    const header = () => {
        rect(M, y, avail, rowH + 1, color ? soft : GRAY);
        m.cols.forEach((c, i) => put(i, c.label, y + rowH - 3.5, { bold: true, color: color ? '43287F' : '1D1F24' }));
        y += rowH + 1;
    };
    newPage();
    text(M, y + 15, fit(m.title, avail, 17, true), 17, { bold: true }); y += 22;
    if (m.sub) { text(M, y + 9, fit(m.sub, avail, 9.5), 9.5, { color: '5F6672' }); y += 14; }
    rect(M, y + 2, avail, 1.8, accent); y += 12;
    header();
    const bottom = PH - M - 16;
    m.lines.forEach((l) => {
        if (y + rowH > bottom) { newPage(); header(); }
        if (l.k === 'group') { text(M + 4, y + rowH - 3.5, l.label, size, { bold: true, color: accent }); y += rowH; line(M, y, M + avail, y, 'C9CCD3'); return; }
        if (l.k === 'row') m.cols.forEach((c, i) => { const s = value(c, l.v[i]); if (s) put(i, s, y + rowH - 3.5); else if (right(c)) put(i, '—', y + rowH - 3.5, { color: 'A0A5AE' }); });
        else {
            rect(M, y, avail, rowH, l.k === 'total' ? soft : 'F5F6F8');
            m.cols.forEach((c, i) => { const s = i === labelAt(m) ? l.label : value(c, l.v[i]); if (s) put(i, s, y + rowH - 3.5, { bold: true }); });
        }
        y += rowH; line(M, y, M + avail, y, 'E1E3E8');
    });
    const chart = m.opts.chart;
    if (chart && chart.length && chart.some((p) => p.value > 0)) {
        const H = 118; if (y + H + 16 > bottom) newPage();
        y += 16; if (m.opts.chartTitle) { text(M, y + 9, m.opts.chartTitle, 9.5, { bold: true }); y += 14; }
        const top = Math.max(...chart.map((p) => p.value)); const step = avail / chart.length; const bw = Math.min(30, step * 0.62); const base = y + H - 26;
        line(M, base, M + avail, base, '8A909A', 0.8);
        chart.forEach((p, i) => {
            const cx = M + step * i + step / 2; const h = p.value > 0 ? Math.max(1.5, (p.value / top) * (H - 40)) : 0;
            if (h) rect(cx - bw / 2, base - h, bw, h, bar);
            if (h && chart.length <= 16) text(cx, base - h - 3, m.fmt(m.opts.chartType || 'dur', p.value), 7, { align: 'c', bold: true });
            const every = Math.ceil(chart.length / Math.max(1, Math.floor(avail / 26))); if (i % every === 0) text(cx, base + 11, p.label, 7, { align: 'c', color: '5F6672' });
        });
        y += H - 12;
    }
    if (m.opts.sign) {
        if (y + 56 > bottom) newPage();
        y += 46; const w = (avail - 60) / 2;
        m.opts.sign.forEach((label, i) => { const x = M + i * (w + 60); line(x, y, x + w, y, '1D1F24', 0.7); text(x + w / 2, y + 11, label, 8.5, { align: 'c', color: '5F6672' }); });
        y += 16;
    }
    pages.forEach((p, i) => {
        page = p;
        if (m.foot) text(PW / 2, PH - M + 4, fit(m.foot, avail - 60, 7.5), 7.5, { align: 'c', color: '5F6672' });
        if (pages.length > 1) text(PW - M, PH - M + 4, `${i + 1} / ${pages.length}`, 7.5, { align: 'r', color: '5F6672' });
    });
    return { pages, width: PW, height: PH };
}

// ---------------- PDF (letra Helvetica de cualquier lector; acentos en WinAnsi) ----------------
const SPECIAL = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153 };
const winAnsi = (s) => { let out = ''; for (const ch of String(s).normalize('NFC')) { const c = ch.codePointAt(0); const b = c >= 32 && c < 127 ? c : c >= 160 && c <= 255 ? c : SPECIAL[ch] || 63; out += b === 40 || b === 41 || b === 92 ? `\\${String.fromCharCode(b)}` : String.fromCharCode(b); } return out; };
const bytesOf = (s) => { const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i) & 255; return out; };
const rgb = (hex) => [0, 2, 4].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
function pdf(m) {
    const { pages, width, height } = layout(m);
    const objs = [null, '<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
    const kids = [];
    pages.forEach((items) => {
        let s = '';
        items.forEach((it) => {
            if (it.t === 'rect') s += `${rgb(it.fill)} rg ${it.x.toFixed(2)} ${(height - it.y - it.h).toFixed(2)} ${it.w.toFixed(2)} ${it.h.toFixed(2)} re f\n`;
            else if (it.t === 'line') s += `${rgb(it.color)} RG ${it.width} w ${it.x1.toFixed(2)} ${(height - it.y1).toFixed(2)} m ${it.x2.toFixed(2)} ${(height - it.y2).toFixed(2)} l S\n`;
            else {
                const w = widthOf(it.s, it.size, it.bold); const x = it.align === 'r' ? it.x - w : it.align === 'c' ? it.x - w / 2 : it.x;
                s += `BT /F${it.bold ? 2 : 1} ${it.size} Tf ${rgb(it.color)} rg ${x.toFixed(2)} ${(height - it.y).toFixed(2)} Td (${winAnsi(it.s)}) Tj ET\n`;
            }
        });
        const content = objs.length; objs.push(`<< /Length ${s.length} >>\nstream\n${s}endstream`);
        kids.push(objs.length); objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${content} 0 R >>`);
    });
    objs[2] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n%âãÏÓ\n'; const offsets = [];
    for (let i = 1; i < objs.length; i += 1) { offsets.push(out.length); out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return bytesOf(out);
}

// ---------------- dibujo en lienzo: la vista «Hoja», la imagen y la impresión ----------------
function paintPage(canvas, items, width, height, scale) {
    canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
    const c = canvas.getContext('2d'); c.scale(scale, scale); c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, width, height);
    items.forEach((it) => {
        if (it.t === 'rect') { c.fillStyle = `#${it.fill}`; c.fillRect(it.x, it.y, it.w, it.h); } else if (it.t === 'line') { c.strokeStyle = `#${it.color}`; c.lineWidth = it.width; c.beginPath(); c.moveTo(it.x1, it.y1); c.lineTo(it.x2, it.y2); c.stroke(); } else {
            c.fillStyle = `#${it.color}`; c.font = `${it.bold ? 'bold ' : ''}${it.size}px Helvetica, Arial, sans-serif`; c.textAlign = it.align === 'r' ? 'right' : it.align === 'c' ? 'center' : 'left'; c.textBaseline = 'alphabetic'; c.fillText(it.s, it.x, it.y);
        }
    });
    return canvas;
}
function canvases(m, scale) { const { pages, width, height } = layout(m); return pages.map((items) => paintPage(document.createElement('canvas'), items, width, height, scale)); }
const fromDataUrl = (url) => { const bin = atob(url.split(',')[1]); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i); return out; };
// toda la hoja en UNA imagen (las páginas una debajo de otra). Es sincrónico a propósito: en iPhone «Compartir» solo abre justo después del toque
function png(m) {
    const { pages, width, height } = layout(m);
    const scale = Math.max(1, Math.min(2, Math.sqrt(14e6 / (width * height * pages.length)))); // los celulares no aceptan lienzos gigantes
    const big = document.createElement('canvas'); big.width = Math.round(width * scale); big.height = Math.round(height * scale) * pages.length;
    const c = big.getContext('2d');
    pages.forEach((items, i) => { c.drawImage(paintPage(document.createElement('canvas'), items, width, height, scale), 0, i * Math.round(height * scale)); });
    return fromDataUrl(big.toDataURL('image/png'));
}

// ---------------- Word ----------------
function chartImage(m) {
    const chart = m.opts.chart; if (!chart || !chart.some((p) => p.value > 0) || typeof document === 'undefined') return null;
    const only = layout({ ...m, title: '', sub: '', foot: '', lines: [], cols: m.cols.slice(0, 1), opts: { ...m.opts, sign: null, chartTitle: '' } });
    const rects = only.pages[0].filter((it) => it.t === 'rect' || it.t === 'line' || it.t === 'text');
    const base = rects.find((it) => it.t === 'line' && it.color === '8A909A'); if (!base) return null;
    const top = base.y1 - 100; const h = 118; const canvas = document.createElement('canvas'); const scale = 2;
    canvas.width = Math.round(only.width * scale); canvas.height = Math.round(h * scale);
    const all = paintPage(document.createElement('canvas'), rects, only.width, only.height, scale);
    canvas.getContext('2d').drawImage(all, 0, Math.round(top * scale), canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    return { bytes: fromDataUrl(canvas.toDataURL('image/png')), w: only.width, h };
}
function docx(m) {
    const color = m.opts.color !== false; const land = !!m.opts.landscape; const PW = land ? 15840 : 12240; const PH = land ? 12240 : 15840; const M = 720;
    const head = color ? ACCENT : GRAY; const soft = color ? SOFT : GRAY;
    const run = (s, o = {}) => `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>${o.bold ? '<w:b/>' : ''}<w:color w:val="${o.color || '1D1F24'}"/><w:sz w:val="${o.size || 18}"/></w:rPr><w:t xml:space="preserve">${xml(s)}</w:t></w:r>`;
    const para = (s, o = {}) => `<w:p><w:pPr><w:spacing w:before="${o.before || 0}" w:after="${o.after === undefined ? 0 : o.after}"/>${o.align ? `<w:jc w:val="${o.align}"/>` : ''}</w:pPr>${s ? run(s, o) : ''}</w:p>`;
    const count = m.cols.length; const size = count > 9 ? 15 : count > 7 ? 16 : 18;
    const weight = m.cols.map((c) => (c.type === 'text' ? 2 : c.type === 'date' ? 1.3 : 1)); const sum = weight.reduce((a, b) => a + b, 0);
    const wide = PW - M * 2; const widths = weight.map((w) => Math.floor((w / sum) * wide));
    const tc = (i, content, fill, span) => `<w:tc><w:tcPr><w:tcW w:w="${span ? wide : widths[i]}" w:type="dxa"/>${span ? `<w:gridSpan w:val="${count}"/>` : ''}${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}<w:vAlign w:val="center"/></w:tcPr>${content}</w:tc>`;
    const right = (c) => (c.type === 'clock' || c.type === 'dur' || c.type === 'money' || c.type === 'num' ? 'right' : '');
    const value = (c, v) => (v === null || v === undefined || v === '' ? '' : c.type === 'text' ? String(v) : m.fmt(c.type, v));
    const headRow = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${m.cols.map((c, i) => tc(i, para(c.label, { bold: true, color: color ? 'FFFFFF' : '1D1F24', size, align: right(c) }), head)).join('')}</w:tr>`;
    const body = m.lines.map((l) => {
        if (l.k === 'group') return `<w:tr>${tc(0, para(l.label, { bold: true, color: color ? ACCENT : '1D1F24', size }), '', true)}</w:tr>`;
        const fill = l.k === 'total' ? soft : l.k === 'sub' ? 'F5F6F8' : ''; const bold = l.k !== 'row';
        return `<w:tr>${m.cols.map((c, i) => tc(i, para(i === labelAt(m) && bold ? l.label : value(c, l.v[i]) || (l.k === 'row' && right(c) ? '—' : ''), { bold, size, align: right(c) }), fill)).join('')}</w:tr>`;
    }).join('');
    const border = (k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="D5D7DD"/>`;
    const table = `<w:tbl><w:tblPr><w:tblW w:w="${wide}" w:type="dxa"/><w:tblBorders>${['top', 'bottom', 'insideH'].map(border).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${headRow}${body}</w:tbl>`;
    const image = chartImage(m); let picture = '';
    if (image) {
        const cx = Math.round((wide / 1440) * 914400); const cy = Math.round(cx * (image.h / image.w));
        picture = `${m.opts.chartTitle ? para(m.opts.chartTitle, { bold: true, size: 19, before: 240 }) : para('', { before: 240 })}<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="chart" descr="${xml(m.opts.chartTitle || 'chart')}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="chart.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    }
    let sign = '';
    if (m.opts.sign) {
        const half = Math.floor(wide / 2) - 400;
        const cell = (label) => `<w:tc><w:tcPr><w:tcW w:w="${half}" w:type="dxa"/><w:tcBorders><w:top w:val="single" w:sz="8" w:space="0" w:color="1D1F24"/></w:tcBorders></w:tcPr>${para(label, { align: 'center', color: '5F6672', size: 17 })}</w:tc>`;
        const gap = `<w:tc><w:tcPr><w:tcW w:w="800" w:type="dxa"/></w:tcPr>${para('')}</w:tc>`;
        sign = `${para('', { before: 720 })}<w:tbl><w:tblPr><w:tblW w:w="${half * 2 + 800}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${half}"/><w:gridCol w:w="800"/><w:gridCol w:w="${half}"/></w:tblGrid><w:tr>${cell(m.opts.sign[0])}${gap}${cell(m.opts.sign[1])}</w:tr></w:tbl>`;
    }
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${para(m.title, { bold: true, size: 34, after: 40 })}${m.sub ? para(m.sub, { color: '5F6672', size: 19, after: 160 }) : ''}${table}${picture}${sign}${m.foot ? para(m.foot, { color: '5F6672', size: 15, align: 'center', before: 240 }) : para('')}<w:sectPr><w:pgSz w:w="${PW}" w:h="${PH}"${land ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${M}" w:right="${M}" w:bottom="${M}" w:left="${M}" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const files = [
        ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${image ? '<Default Extension="png" ContentType="image/png"/>' : ''}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`],
        ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
        ['word/document.xml', doc],
    ];
    if (image) files.push(['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/chart.png"/></Relationships>'], ['word/media/chart.png', image.bytes]);
    return zip(files);
}

const TYPES = {
    xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsx], pdf: ['application/pdf', pdf], docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx],
    csv: ['text/csv', csv], png: ['image/png', png],
};
const api = { csv, xlsx, docx, pdf, png, zip, layout, canvases, paintPage, TYPES };
if (typeof window !== 'undefined') window.MiFiles = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
