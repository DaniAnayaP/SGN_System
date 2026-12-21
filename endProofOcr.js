'use strict';
// ---------------------------------------------------------------------------
// Lector de comprobantes de pago (Daniel, 2026-12-21): lee EN EL SERVIDOR DE SGN el texto de la imagen que subió la persona y entrega las palabras con su lugar en la imagen.
// La imagen NUNCA sale a un servicio externo: el motor es tesseract.js (WebAssembly) con el modelo del idioma EMPAQUETADO en ocr-data/ (nada se baja de internet) y corre en un PROCESO APARTE (endProofOcrChild.js):
// si el motor se cae o se queda sin memoria, solo se cae ese proceso; el servidor sigue y la revisión dice «no se pudo revisar». Quien lo usa (endProofReview.js) solo guarda un resultado compacto;
// este archivo no guarda nada ni escribe el texto leído en ningún registro.
//
//   read(buffer) → { ok:true, width, height, words:[{ text, x0, y0, x1, y1, line }] }   (las cajas ya normalizadas 0-1 sobre la imagen)
//               o { ok:false, reason:'UNAVAILABLE' | 'BUSY' | 'TOO_BIG' | 'BAD_IMAGE' | 'TIMEOUT' | 'FAILED' }
//
// Cuidado de memoria (Railway): UN solo proceso lector, perezoso (nace con el primer comprobante y se TERMINA solo tras 60 s sin trabajo: así devuelve toda su memoria), trabajos uno por uno, hasta 20 esperando
// (los demás quedan «sin revisar»: se repite a mano), 25 s máximo por imagen (si se pasa, se termina el proceso) y 12 megapíxeles máximo. Si el motor no está o no arranca, no se reintenta de inmediato (5 min).
// PROOF_OCR=off apaga el lector (para pruebas); PROOF_OCR_LANG_DIR cambia la carpeta del modelo (para pruebas); PROOF_OCR_JOB_MS y PROOF_OCR_IDLE_MS bajan los tiempos (para pruebas).
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const { fork } = require('child_process');

const LANG_DIR = process.env.PROOF_OCR_LANG_DIR || path.join(__dirname, 'ocr-data');
const JOB_MS = Number(process.env.PROOF_OCR_JOB_MS) || 25000; // tiempo máximo por imagen
const IDLE_MS = Number(process.env.PROOF_OCR_IDLE_MS) || 60000; // sin trabajo, el proceso lector se termina
const MAX_QUEUE = 20;        // si hay más de 20 en espera, el comprobante queda «sin revisar» (se repite a mano)
const RETRY_AFTER_MS = 5 * 60 * 1000; // tras un fallo al arrancar el motor, no se reintenta de inmediato
const MAX_PIXELS = 12e6;     // más de 12 megapíxeles no se lee (lo revisa el proceso lector)

const resolvable = (name) => { try { require.resolve(name); return true; } catch { return false; } };
const off = () => String(process.env.PROOF_OCR || '').toLowerCase() === 'off';
const available = () => !off() && resolvable('tesseract.js') && resolvable('sharp') && fs.existsSync(path.join(LANG_DIR, 'eng.traineddata.gz'));

let child = null;
let idleTimer = null;
let seq = 0;
let pending = 0;               // trabajos esperando o corriendo
let chain = Promise.resolve(); // los trabajos se hacen de uno en uno
let brokenUntil = 0;
const waiting = new Map();     // id → resolve (solo el trabajo que corre ahora)

function failWaiting() { for (const [id, resolve] of waiting) { waiting.delete(id); resolve({ ok: false, reason: 'FAILED' }); } }
function killChild() {
    clearTimeout(idleTimer); idleTimer = null;
    const c = child; child = null;
    if (c) { try { c.removeAllListeners(); c.on('error', () => {}); c.kill(); } catch { /* ya terminó */ } }
    failWaiting();
}
const touchIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (!pending) killChild(); }, IDLE_MS); if (idleTimer.unref) idleTimer.unref(); };

function getChild() {
    if (child) return child;
    // Sin salida estándar ni de errores: el proceso lector no puede escribir el texto leído en ningún registro
    const c = fork(path.join(__dirname, 'endProofOcrChild.js'), [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], serialization: 'advanced', env: { ...process.env, PROOF_OCR_LANG_DIR: LANG_DIR } });
    let served = false;
    c.on('message', (msg) => {
        if (!msg || typeof msg.id !== 'number') return;
        const resolve = waiting.get(msg.id);
        if (!resolve) return;
        waiting.delete(msg.id);
        if (msg.result && msg.result.ok) served = true;
        resolve(msg.result || { ok: false, reason: 'FAILED' });
    });
    const gone = () => {
        if (child !== c) return;
        child = null;
        if (!served) { brokenUntil = Date.now() + RETRY_AFTER_MS; console.error('[comprobantes-ocr] el lector se detuvo antes de leer: se reintenta en 5 minutos'); }
        failWaiting();
    };
    c.on('exit', gone);
    c.on('error', gone);
    child = c;
    return c;
}

function job(buffer) {
    return new Promise((resolve) => {
        let c;
        try { c = getChild(); } catch { brokenUntil = Date.now() + RETRY_AFTER_MS; resolve({ ok: false, reason: 'UNAVAILABLE' }); return; }
        seq += 1;
        const id = seq;
        const timer = setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); killChild(); resolve({ ok: false, reason: 'TIMEOUT' }); } }, JOB_MS); // el motor se quedó pegado: se termina y el siguiente trabajo lo levanta de nuevo
        waiting.set(id, (result) => { clearTimeout(timer); resolve(result); });
        try { c.send({ id, buffer }); } catch { clearTimeout(timer); waiting.delete(id); killChild(); resolve({ ok: false, reason: 'FAILED' }); }
    });
}

function read(buffer) {
    if (!available() || Date.now() < brokenUntil) return Promise.resolve({ ok: false, reason: 'UNAVAILABLE' });
    if (!Buffer.isBuffer(buffer) || !buffer.length) return Promise.resolve({ ok: false, reason: 'BAD_IMAGE' });
    if (pending >= MAX_QUEUE) return Promise.resolve({ ok: false, reason: 'BUSY' });
    pending += 1;
    const run = chain.then(() => job(buffer));
    chain = run.catch(() => {}).then(() => { pending -= 1; touchIdle(); });
    return run.catch(() => ({ ok: false, reason: 'FAILED' }));
}

module.exports = { read, available, shutdown: async () => killChild(), stats: () => ({ pending, running: !!child }), limits: { MAX_PIXELS, JOB_MS, IDLE_MS, MAX_QUEUE } };
