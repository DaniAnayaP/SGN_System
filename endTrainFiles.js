'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN · pieza 3 (2026-12-21): ARCHIVOS. Aquí vive lo que no toca ni la base ni el almacenamiento: qué tipos se aceptan, cómo se reconoce el tipo REAL de un archivo
// (por sus primeros bytes, nunca por lo que diga el navegador o la extensión), cómo se limpia el nombre y cuánto puede pesar. Son funciones puras (se prueban solas).
//
// Lista BLANCA (todo lo demás se rechaza): PDF · imágenes JPG, PNG, WebP, HEIC · documentos Word, Excel y PowerPoint (.docx .xlsx .pptx, comprobados por dentro) · video MP4, MOV, WebM · audio MP3, M4A.
// NUNCA se aceptan: ejecutables, scripts, HTML, SVG, ZIP genéricos, documentos con macros ni nada que no esté en la lista, aunque se llame «.pdf».
// ---------------------------------------------------------------------------
const MB = 1024 * 1024;

// Tipo → lo que el SERVIDOR decide (el navegador no manda nada): extensión de la llave, tipo fijo con el que se guarda y se sirve, carpeta de la biblioteca y si se puede ver dentro del navegador.
const TYPES = {
    pdf: { mime: 'application/pdf', folder: 'docs', inline: true, exts: ['pdf'] },
    jpg: { mime: 'image/jpeg', folder: 'images', inline: true, exts: ['jpg', 'jpeg'] },
    png: { mime: 'image/png', folder: 'images', inline: true, exts: ['png'] },
    webp: { mime: 'image/webp', folder: 'images', inline: true, exts: ['webp'] },
    heic: { mime: 'image/heic', folder: 'images', inline: false, exts: ['heic', 'heif'] },
    docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', folder: 'docs', inline: false, exts: ['docx'] },
    xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', folder: 'docs', inline: false, exts: ['xlsx'] },
    pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', folder: 'docs', inline: false, exts: ['pptx'] },
    mp4: { mime: 'video/mp4', folder: 'videos', inline: true, exts: ['mp4', 'm4v'] },
    mov: { mime: 'video/quicktime', folder: 'videos', inline: true, exts: ['mov'] },
    webm: { mime: 'video/webm', folder: 'videos', inline: true, exts: ['webm'] },
    mp3: { mime: 'audio/mpeg', folder: 'other', inline: true, exts: ['mp3'] },
    m4a: { mime: 'audio/mp4', folder: 'other', inline: true, exts: ['m4a'] },
};
const FOLDERS = ['videos', 'docs', 'images', 'other'];
const EXT_TO_KIND = {};
Object.entries(TYPES).forEach(([kind, t]) => t.exts.forEach((e) => { EXT_TO_KIND[e] = kind; }));

// Topes (se pueden mover con variables de entorno: TRAIN_FILE_MAX_MB, TRAIN_QUOTA_MB; los valores de fábrica son una sugerencia, Daniel no los confirmó)
const DEFAULT_MAX_MB = 100;
const DEFAULT_QUOTA_MB = 1024;
const MAX_FILES_PER_PERSON = 500;
const MAX_MATERIAL_PER_ITEM = 5;
const MAX_MATERIAL_PER_PLAN = 10; // el material de TODO el plan (se ve desde cualquier actividad); aparte de los 5 de cada actividad
const NAME_MAX = 100;
const INSTITUTION_MAX = 80;
const PENDING_TTL_MS = 2 * 60 * 60 * 1000; // una subida que nunca se confirmó se descarta a las 2 horas
const envMb = (name, dflt) => { const n = Number(String(process.env[name] || '').trim()); return Number.isInteger(n) && n >= 1 && n <= 100000 ? n : dflt; };
const limits = () => ({ maxBytes: envMb('TRAIN_FILE_MAX_MB', DEFAULT_MAX_MB) * MB, quotaBytes: envMb('TRAIN_QUOTA_MB', DEFAULT_QUOTA_MB) * MB, maxFiles: MAX_FILES_PER_PERSON, maxMaterial: MAX_MATERIAL_PER_ITEM, maxPlanMaterial: MAX_MATERIAL_PER_PLAN });

// El nombre que se enseña: sin ruta, sin caracteres de control ni de ruta, sin la extensión (esa la pone el servidor), máximo 100.
function cleanName(raw) {
    let s = typeof raw === 'string' ? raw : '';
    s = s.normalize('NFC');
    // Una RUTA («C:\\fakepath\\a.pdf», «../../etc/x») se queda con su último tramo; un nombre normal con diagonal («Manual 1/2») la cambia por guion
    s = /^[a-zA-Z]:[\\/]|^[\\/]|\.\.[\\/]|[\\/]\.\./.test(s) ? (s.split(/[\\/]/).pop() || '') : s.replace(/[\\/]+/g, '-');
    s = s.replace(/[\u0000-\u001f\u007f\u0080-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[<>:"|?*]/g, ' ').replace(/\s+/g, ' ').trim();
    const dot = s.lastIndexOf('.');
    if (dot > 0 && dot >= s.length - 6 && EXT_TO_KIND[s.slice(dot + 1).toLowerCase()]) s = s.slice(0, dot); // «reporte.pdf» → «reporte»
    s = s.replace(/^\.+/, '').trim().slice(0, NAME_MAX).trim();
    return s;
}
const extOf = (raw) => { const s = typeof raw === 'string' ? raw.trim() : ''; const dot = s.lastIndexOf('.'); return dot > 0 ? s.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : ''; };
// Lo que se baja: nombre + extensión del servidor
const downloadName = (name, ext) => `${String(name || 'archivo').slice(0, NAME_MAX)}.${ext}`;

const asciiAt = (buf, start, text) => buf.length >= start + text.length && buf.toString('latin1', start, start + text.length) === text;
const FTYP_MP4 = new Set(['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'mp4v', 'avc1', 'M4V ', 'M4VH', 'M4VP', 'dash', '3gp4', '3gp5', '3gp6', '3gp7', '3g2a', 'msnv', 'NDAS']);
const FTYP_HEIC = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1']);
const FTYP_M4A = new Set(['M4A ', 'M4B ']);

// Reconoce el tipo por los primeros bytes. Devuelve el nombre del tipo («pdf», «jpg»…), «zip» (hay que mirar por dentro) o '' (no se acepta).
function sniff(head) {
    if (!Buffer.isBuffer(head) || head.length < 12) return '';
    if (asciiAt(head, 0, '%PDF-')) return 'pdf';
    if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpg';
    if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
    if (asciiAt(head, 0, 'RIFF') && asciiAt(head, 8, 'WEBP')) return 'webp';
    if (asciiAt(head, 4, 'ftyp')) {
        const brand = head.toString('latin1', 8, 12);
        if (FTYP_HEIC.has(brand)) return 'heic';
        if (brand === 'qt  ') return 'mov';
        if (FTYP_M4A.has(brand)) return 'm4a';
        if (FTYP_MP4.has(brand)) return 'mp4';
        return '';
    }
    if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return head.subarray(0, 64).includes(Buffer.from('webm')) ? 'webm' : '';
    if (asciiAt(head, 0, 'ID3') || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0 && (head[1] & 0x06) !== 0)) return 'mp3';
    if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return 'zip';
    return '';
}

// Los nombres de las entradas de un ZIP leyendo su directorio central (al final del archivo). `tail` = los últimos bytes (hasta 64 KB + 22), `size` = tamaño total,
// `readRange(start, end)` = trae otro pedazo si el directorio empieza antes de lo que ya se tiene. ZIP64 y directorios enormes se rechazan.
async function zipNames(tail, size, readRange) {
    if (!Buffer.isBuffer(tail) || tail.length < 22) return null;
    let e = -1;
    for (let i = tail.length - 22; i >= 0; i -= 1) { if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; } }
    if (e < 0) return null;
    const total = tail.readUInt16LE(e + 10);
    const cdSize = tail.readUInt32LE(e + 12);
    const cdOff = tail.readUInt32LE(e + 16);
    if (cdSize === 0xffffffff || cdOff === 0xffffffff || total === 0xffff || cdSize > 4 * MB || cdOff + cdSize > size || total > 20000) return null;
    const tailStart = size - tail.length;
    let cd;
    if (cdOff >= tailStart) cd = tail.subarray(cdOff - tailStart, cdOff - tailStart + cdSize);
    else cd = await readRange(cdOff, cdOff + cdSize - 1);
    if (!Buffer.isBuffer(cd) || cd.length < cdSize) return null;
    const names = [];
    let p = 0;
    while (p + 46 <= cd.length && names.length < total) {
        if (cd.readUInt32LE(p) !== 0x02014b50) return null;
        const n = cd.readUInt16LE(p + 28); const x = cd.readUInt16LE(p + 30); const c = cd.readUInt16LE(p + 32);
        if (p + 46 + n > cd.length) return null;
        names.push(cd.toString('utf8', p + 46, p + 46 + n));
        p += 46 + n + x + c;
    }
    return names.length === total ? names : null;
}
// ¿Es de verdad un Word, Excel o PowerPoint (OOXML) sin macros? Devuelve «docx», «xlsx», «pptx» o ''.
function ooxmlKind(names) {
    if (!Array.isArray(names) || !names.length) return '';
    if (!names.includes('[Content_Types].xml')) return '';
    if (names.some((n) => /(^|\/)vbaProject\.bin$/i.test(n) || n.includes('..') || n.startsWith('/') || n.includes('\\'))) return '';
    const has = (pre) => names.some((n) => n.startsWith(pre));
    const kinds = [has('word/') ? 'docx' : '', has('xl/') ? 'xlsx' : '', has('ppt/') ? 'pptx' : ''].filter(Boolean);
    return kinds.length === 1 ? kinds[0] : '';
}

// Decisión final con lo ya leído: { ok: true, kind, ext, mime, folder, inline } o { ok: false, code }. `ext` = la que escribió la persona (solo se usa para comparar).
// `needZip(kind)` lo resuelve quien llama (necesita leer el almacenamiento): se le pasa ya hecho en `zipKind`.
function decide(head, declaredExt, zipKind) {
    let kind = sniff(head);
    if (kind === 'zip') kind = zipKind || '';
    if (!kind || !TYPES[kind]) return { ok: false, code: 'FILE_TYPE' };
    if (!TYPES[kind].exts.includes(declaredExt)) return { ok: false, code: 'FILE_TYPE' }; // lo que dice el nombre no coincide con lo que el archivo es
    const t = TYPES[kind];
    return { ok: true, kind, ext: t.exts[0], mime: t.mime, folder: t.folder, inline: t.inline };
}

// Lo que acepta cada tipo de entrega de una actividad
const entregaAccepts = (entrega, folder) => (entrega === 'video' ? folder === 'videos' : entrega === 'file' ? folder !== 'videos' : false);

module.exports = { TYPES, FOLDERS, EXT_TO_KIND, MB, limits, cleanName, extOf, downloadName, sniff, zipNames, ooxmlKind, decide, entregaAccepts, NAME_MAX, INSTITUTION_MAX, PENDING_TTL_MS, MAX_MATERIAL_PER_ITEM, MAX_MATERIAL_PER_PLAN, MAX_FILES_PER_PERSON };
