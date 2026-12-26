'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · LECTURA de la constancia de situación fiscal (Daniel, 2026-12-21). Recibe los bytes del archivo que subió la persona (PDF, JPG, PNG o WEBP) y entrega los 4 datos de su razón social
// y todo lo demás que trae (endConstancia.js). Todo corre EN EL SERVIDOR DE SGN: el archivo y su texto NUNCA salen a un servicio externo y el TEXTO leído no se guarda ni se anota en ningún registro.
// Daniel (2026-12-22): al guardar la razón social, los datos y el ARCHIVO se conservan como registro de la persona, CIFRADOS (endInvoicesCsfDb.js). Este módulo NO guarda nada en disco: lo que espera su guardado es solo
// la lectura (datos, en memoria, con topes); el archivo en espera lo guarda endInvoicesCsfDb.js, cifrado y con caducidad, para no sostener archivos de 7 MB en la memoria de este proceso.
//   · PDF  → pdf.js en un proceso aparte (endConstanciaPdfChild.js): solo el TEXTO, exacto. Un PDF escaneado (sin texto) se pide como foto.
//   · Foto → el lector local de imágenes (endConstanciaOcrChild.js, tesseract.js con el modelo empaquetado).
//   Un proceso lector por tarea, perezoso, uno a la vez, cola con tope (CS_BUSY si hay mucha espera), tiempo máximo por archivo y se termina solo sin trabajo: así devuelve toda su memoria.
// La lectura NO crea nada: devuelve los datos y un `readId` (aleatorio, ligado a la persona, caduca a los 15 minutos, vive en memoria con topes). Para guardar la razón social la persona lo manda junto con sus datos y el servidor
// revisa que coincidan con lo leído (si el origen fue un PDF). CS_OFF/CS_OCR=off apagan el lector de fotos (para pruebas); CS_JOB_MS, CS_IDLE_MS y CS_READ_TTL_MS bajan los tiempos (para pruebas).
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createWorker } = require('./endConstanciaWorker');
const parser = require('./endConstancia');

const PDF_MAX_BYTES = 6 * 1024 * 1024;
const IMG_MAX_BYTES = 7 * 1024 * 1024;
const BODY_MAX_BYTES = Math.max(PDF_MAX_BYTES, IMG_MAX_BYTES);
const JOB_MS = Number(process.env.CS_JOB_MS) || 25000;
const IDLE_MS = Number(process.env.CS_IDLE_MS) || 60000;
const MAX_QUEUE = Number(process.env.CS_MAX_QUEUE) || 6;
const READ_TTL_MS = Number(process.env.CS_READ_TTL_MS) || 15 * 60 * 1000;
const READ_PER_PERSON = 2; // igual que los archivos en espera en disco (endInvoicesCsfDb.js): cada lectura en espera tiene su archivo
const READ_GLOBAL = 500;
const LANG_DIR = process.env.CS_OCR_LANG_DIR || path.join(__dirname, 'ocr-data');

const resolvable = (name) => { try { require.resolve(name); return true; } catch { return false; } };
const pdfAvailable = () => resolvable('pdfjs-dist/package.json');
const ocrAvailable = () => String(process.env.CS_OCR || '').toLowerCase() !== 'off' && resolvable('tesseract.js') && resolvable('sharp') && (fs.existsSync(path.join(LANG_DIR, 'spa.traineddata.gz')) || fs.existsSync(path.join(LANG_DIR, 'eng.traineddata.gz')));

const pdfWorker = createWorker({ file: path.join(__dirname, 'endConstanciaPdfChild.js'), jobMs: JOB_MS, idleMs: IDLE_MS, maxQueue: MAX_QUEUE, tag: 'constancia-pdf' });
const ocrWorker = createWorker({ file: path.join(__dirname, 'endConstanciaOcrChild.js'), jobMs: JOB_MS, idleMs: IDLE_MS, maxQueue: MAX_QUEUE, env: { CS_OCR_LANG_DIR: LANG_DIR }, tag: 'constancia-ocr' });

// Qué es el archivo, por sus primeros bytes (no por lo que diga el navegador)
function detect(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
    if (buf.slice(0, 1024).includes('%PDF-')) return 'pdf';
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image';
    if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image';
    if (buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'image';
    return null; // incluye HEIC/HEIF: el aparato lo convierte a JPG antes de subirlo
}

// → { ok:true, data } | { ok:false, code }
async function read(buf) {
    const kind = detect(buf);
    if (!kind) return { ok: false, code: 'CS_FORMAT' };
    if (buf.length > (kind === 'pdf' ? PDF_MAX_BYTES : IMG_MAX_BYTES)) return { ok: false, code: 'CS_SIZE' };
    let text = ''; let source = 'pdf';
    if (kind === 'pdf') {
        if (!pdfAvailable()) return { ok: false, code: 'CS_UNAVAILABLE' };
        const r = await pdfWorker.run({ buffer: buf });
        if (!r.ok) return { ok: false, code: failCode(r.reason) };
        text = r.text;
        if (String(text).replace(/\s+/g, '').length < 60) return { ok: false, code: 'CS_UNREADABLE', scanned: true }; // un PDF que es una imagen: se pide como foto
    } else {
        if (!ocrAvailable()) return { ok: false, code: 'CS_UNAVAILABLE' };
        const r = await ocrWorker.run({ buffer: buf });
        if (!r.ok) return { ok: false, code: failCode(r.reason) };
        source = 'foto';
        text = parser.textFromWords(r.words);
    }
    const parsed = parser.parseConstancia(text, source);
    text = ''; // el texto leído no se conserva
    if (!parsed.ok) return { ok: false, code: parsed.code };
    return { ok: true, data: parsed, kind };
}
// El TEXTO de una foto o de un PDF, con el mismo lector local y la misma cola (lo usa «Por comprar» para leer tickets; endTicket.js saca los datos). → { ok:true, text, kind } | { ok:false, code }
async function text(buf) {
    const kind = detect(buf);
    if (!kind) return { ok: false, code: 'CS_FORMAT' };
    if (buf.length > (kind === 'pdf' ? PDF_MAX_BYTES : IMG_MAX_BYTES)) return { ok: false, code: 'CS_SIZE' };
    if (kind === 'pdf' ? !pdfAvailable() : !ocrAvailable()) return { ok: false, code: 'CS_UNAVAILABLE' };
    const r = await (kind === 'pdf' ? pdfWorker : ocrWorker).run({ buffer: buf });
    if (!r.ok) return { ok: false, code: failCode(r.reason) };
    return { ok: true, text: kind === 'pdf' ? String(r.text || '') : parser.textFromWords(r.words), kind };
}

function failCode(reason) {
    switch (reason) {
        case 'BUSY': return 'CS_BUSY';
        case 'PAGES': case 'TOO_BIG': return 'CS_SIZE';
        case 'UNAVAILABLE': return 'CS_UNAVAILABLE';
        default: return 'CS_UNREADABLE'; // TIMEOUT, FAILED, BAD_PDF, BAD_IMAGE, ENCRYPTED
    }
}

// ---- las lecturas que esperan su guardado (solo los DATOS, en memoria; el archivo espera cifrado en disco) ----
const reads = new Map(); // readId → { personId, at, data }
function sweep(now = Date.now()) { for (const [id, r] of reads) if (now - r.at > READ_TTL_MS) reads.delete(id); }
const sweepTimer = setInterval(sweep, 5 * 60 * 1000); if (sweepTimer.unref) sweepTimer.unref();
function put(personId, data) {
    sweep();
    const mine = [...reads.entries()].filter(([, r]) => r.personId === personId).sort((a, b) => a[1].at - b[1].at);
    while (mine.length >= READ_PER_PERSON) { reads.delete(mine.shift()[0]); }
    if (reads.size >= READ_GLOBAL) { const oldest = [...reads.entries()].sort((a, b) => a[1].at - b[1].at)[0]; if (oldest) reads.delete(oldest[0]); }
    const id = crypto.randomBytes(18).toString('base64url');
    reads.set(id, { personId, at: Date.now(), data });
    return id;
}
// Solo la propia persona; caduca a los 15 minutos
function get(personId, readId) {
    if (typeof readId !== 'string' || !/^[A-Za-z0-9_-]{20,40}$/.test(readId)) return null;
    const r = reads.get(readId);
    if (!r || r.personId !== personId) return null;
    if (Date.now() - r.at > READ_TTL_MS) { reads.delete(readId); return null; }
    return r.data;
}
const drop = (readId) => { reads.delete(readId); };

module.exports = {
    read, text, detect, put, get, drop, sweep, shutdown: async () => { await Promise.all([pdfWorker.shutdown(), ocrWorker.shutdown()]); },
    available: () => ({ pdf: pdfAvailable(), photo: ocrAvailable() }), stats: () => ({ reads: reads.size, pdf: pdfWorker.stats(), ocr: ocrWorker.stats() }),
    limits: { PDF_MAX_BYTES, IMG_MAX_BYTES, BODY_MAX_BYTES, READ_TTL_MS, READ_PER_PERSON, READ_GLOBAL, JOB_MS, MAX_QUEUE }, _reads: reads,
};
