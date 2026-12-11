'use strict';
// Revisión de un .xlsx (que es un zip) ANTES de abrirlo (revisión de seguridad 2026-12-10, «zip bomb en la importación de XLSX»).
// Un archivo de pocos MB puede declarar (o traer) gigas al descomprimirse: al importarlo se llenaba la memoria y el servidor se caía. Aquí se revisa sin abrirlo:
//   1) el directorio central del zip: cuántas partes trae, cuánto ocupan ya descomprimidas y qué tan comprimidas están (razón);
//   2) que de verdad descompriman a lo que declaran (un zip puede mentir en su directorio): cada parte se descomprime contando bytes y se corta al pasarse.
// Devuelve null si el archivo es seguro o 'IMPORT_FILE' (el mismo error de «no se pudo leer el archivo» que ya existe) si no.
const zlib = require('zlib');

const MB = 1024 * 1024;
const DEFAULTS = {
    maxEntries: 2000,          // partes del zip (un Excel real trae unas diez)
    maxTotal: 100 * MB,        // descomprimido, todas las partes juntas
    maxSheet: 100 * MB,        // descomprimido, cada hoja (xl/worksheets/...)
    maxPart: 100 * MB,         // descomprimido, cada parte que no es hoja (textos compartidos, estilos...)
    maxRatio: 200,             // descomprimido / comprimido de una parte grande
    ratioFloor: 1 * MB,        // la razón solo se mira en partes de más de 1 MB descomprimidas
};
const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;

function findEocd(buf) {
    const min = Math.max(0, buf.length - 22 - 65535);
    for (let i = buf.length - 22; i >= min; i -= 1) if (buf.readUInt32LE(i) === EOCD_SIG) return i;
    return -1;
}

// Las partes del directorio central: [{ name, method, comp, size, local, flags }] o null si el zip no es de fiar.
function readDirectory(buf, limits) {
    if (!Buffer.isBuffer(buf) || buf.length < 22) return null;
    const eocd = findEocd(buf);
    if (eocd < 0) return null;
    const total = buf.readUInt16LE(eocd + 10);
    const cdSize = buf.readUInt32LE(eocd + 12);
    const cdOffset = buf.readUInt32LE(eocd + 16);
    if (total === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) return null; // zip64: un Excel normal nunca lo usa
    if (total > limits.maxEntries || total === 0) return null;
    if (cdOffset + cdSize > buf.length) return null;
    const entries = [];
    let pos = cdOffset;
    for (let i = 0; i < total; i += 1) {
        if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== CD_SIG) return null;
        const flags = buf.readUInt16LE(pos + 8);
        const method = buf.readUInt16LE(pos + 10);
        const comp = buf.readUInt32LE(pos + 20);
        const size = buf.readUInt32LE(pos + 24);
        const nameLen = buf.readUInt16LE(pos + 28);
        const extraLen = buf.readUInt16LE(pos + 30);
        const commentLen = buf.readUInt16LE(pos + 32);
        const local = buf.readUInt32LE(pos + 42);
        if (comp === 0xffffffff || size === 0xffffffff || local === 0xffffffff) return null;
        if (pos + 46 + nameLen > buf.length) return null;
        entries.push({ name: buf.toString('utf8', pos + 46, pos + 46 + nameLen), flags, method, comp, size, local });
        pos += 46 + nameLen + extraLen + commentLen;
        if (pos > buf.length) return null;
    }
    return entries;
}

// ¿Lo que declara el directorio cabe en los límites?
function declaredOk(entries, limits) {
    let sum = 0;
    for (const e of entries) {
        if (e.flags & 1) return false; // cifrado
        if (e.method !== 0 && e.method !== 8) return false;
        const isSheet = /^xl\/worksheets\//i.test(e.name);
        if (e.size > (isSheet ? limits.maxSheet : limits.maxPart)) return false;
        if (e.size > limits.ratioFloor && e.size / Math.max(e.comp, 1) > limits.maxRatio) return false;
        sum += e.size;
        if (sum > limits.maxTotal) return false;
    }
    return true;
}

// Descomprime los bytes de una parte contando lo que sale; se corta en cuanto pasa de `cap`. Devuelve los bytes que salieron o -1.
function inflateCount(data, cap) {
    return new Promise((resolve) => {
        const inf = zlib.createInflateRaw();
        let n = 0; let done = false;
        const finish = (ok) => { if (done) return; done = true; try { inf.destroy(); } catch { /* nada */ } resolve(ok ? n : -1); };
        inf.on('data', (chunk) => { n += chunk.length; if (n > cap) finish(false); });
        inf.on('end', () => finish(true));
        inf.on('error', () => finish(false));
        inf.end(data);
    });
}

// El mismo archivo se revisa varias veces en una carga (vista previa, inspección, carga): el resultado se recuerda por buffer y por límites, y se olvida solo con el buffer.
const memo = new WeakMap();
function checkZip(buffer, opts = {}) {
    const limits = { ...DEFAULTS, ...opts };
    if (!Buffer.isBuffer(buffer)) return Promise.resolve('IMPORT_FILE');
    const tag = JSON.stringify(limits);
    let byLimits = memo.get(buffer);
    if (!byLimits) { byLimits = new Map(); memo.set(buffer, byLimits); }
    if (!byLimits.has(tag)) byLimits.set(tag, checkZipNow(buffer, limits));
    return byLimits.get(tag);
}
async function checkZipNow(buffer, limits) {
    const entries = readDirectory(buffer, limits);
    if (!entries || !declaredOk(entries, limits)) return 'IMPORT_FILE';
    let budget = limits.maxTotal;
    for (const e of entries) {
        if (!e.size && !e.comp) continue;
        if (buffer.readUInt32LE(e.local) !== LOCAL_SIG || e.local + 30 > buffer.length) return 'IMPORT_FILE';
        const start = e.local + 30 + buffer.readUInt16LE(e.local + 26) + buffer.readUInt16LE(e.local + 28);
        const end = start + e.comp;
        if (end > buffer.length) return 'IMPORT_FILE';
        if (e.method === 0) {
            if (e.comp !== e.size) return 'IMPORT_FILE';
            budget -= e.size;
        } else {
            const got = await inflateCount(buffer.subarray(start, end), Math.min(e.size, budget));
            if (got !== e.size) return 'IMPORT_FILE'; // pasó de lo que declaraba (o no era un zip bien formado)
            budget -= got;
        }
        if (budget < 0) return 'IMPORT_FILE';
    }
    return null;
}

module.exports = { checkZip, DEFAULTS };
