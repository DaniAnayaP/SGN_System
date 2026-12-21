'use strict';
// ---------------------------------------------------------------------------
// El PROCESO HIJO del lector de comprobantes (lo arranca endProofOcr.js; nunca se ejecuta solo). Hace el trabajo pesado FUERA del servidor: la imagen se prepara (gris, contraste, más grande si es chica) y se lee con tesseract.js
// (WebAssembly) usando el modelo del idioma que va EMPAQUETADO en ocr-data/ (nada se baja de internet: langPath local y cacheMethod «none»). Si el motor se cae (un modelo dañado, poca memoria), solo se cae este proceso: el servidor
// de SGN sigue vivo y la revisión dice «no se pudo revisar». Este proceso no escribe NADA en la salida ni en los registros: el texto leído solo viaja de regreso por el canal de mensajes.
// ---------------------------------------------------------------------------
const path = require('path');

const LANG_DIR = process.env.PROOF_OCR_LANG_DIR || path.join(__dirname, 'ocr-data');
const MAX_PIXELS = 12e6;

let worker = null;
let starting = null;
async function getWorker() {
    if (worker) return worker;
    if (!starting) {
        starting = (async () => {
            const tess = require('tesseract.js');
            // oem 1 = solo LSTM (el modelo empaquetado es «best_int»)
            const w = await tess.createWorker('eng', 1, { langPath: LANG_DIR, gzip: true, cacheMethod: 'none', logger: () => {}, errorHandler: () => {} });
            await w.setParameters({ tessedit_pageseg_mode: String(tess.PSM ? tess.PSM.AUTO : 3), preserve_interword_spaces: '1', user_defined_dpi: '300' });
            worker = w;
            return w;
        })();
    }
    return starting;
}

// Lo que se le da al motor: gris, contraste parejo y, si la imagen es chica, más grande (el texto de una captura de pantalla reducida se lee mejor así)
async function prepare(buffer) {
    const sharp = require('sharp');
    const meta = await sharp(buffer, { failOn: 'error' }).metadata(); // solo lee el encabezado: el límite de píxeles se revisa aquí para poder decir «muy grande»
    if (!meta.width || !meta.height) return { error: 'BAD_IMAGE' };
    if (meta.width * meta.height > MAX_PIXELS) return { error: 'TOO_BIG' };
    let pipe = sharp(buffer, { limitInputPixels: MAX_PIXELS, failOn: 'error' }).rotate().flatten({ background: '#ffffff' }).grayscale().normalize();
    const longSide = Math.max(meta.width, meta.height);
    const scale = longSide < 1800 ? Math.min(2, 3200 / longSide) : 1;
    if (scale > 1.01) pipe = pipe.resize(Math.round(meta.width * scale), Math.round(meta.height * scale), { kernel: 'lanczos3' });
    const { data, info } = await pipe.png().toBuffer({ resolveWithObject: true });
    return { png: data, width: info.width, height: info.height };
}

const norm = (v, max) => Math.max(0, Math.min(1, v / max));
function wordsOf(data, width, height) {
    const out = [];
    let lineNo = 0;
    for (const block of data.blocks || []) {
        for (const para of block.paragraphs || []) {
            for (const line of para.lines || []) {
                lineNo += 1;
                for (const w of line.words || []) {
                    const text = String(w.text || '').trim();
                    if (!text || !w.bbox) continue;
                    out.push({ text, x0: norm(w.bbox.x0, width), y0: norm(w.bbox.y0, height), x1: norm(w.bbox.x1, width), y1: norm(w.bbox.y1, height), line: lineNo });
                }
            }
        }
    }
    return out;
}

async function handle(buffer) {
    let prep;
    try { prep = await prepare(buffer); } catch { return { ok: false, reason: 'BAD_IMAGE' }; }
    if (prep.error) return { ok: false, reason: prep.error };
    let w;
    try { w = await getWorker(); } catch { return { ok: false, reason: 'UNAVAILABLE' }; }
    try {
        const r = await w.recognize(prep.png, {}, { blocks: true });
        return { ok: true, width: prep.width, height: prep.height, words: wordsOf(r.data, prep.width, prep.height) };
    } catch { return { ok: false, reason: 'FAILED' }; }
}

process.on('message', async (msg) => {
    if (!msg || typeof msg.id !== 'number') return;
    let result;
    try { result = await handle(Buffer.from(msg.buffer)); } catch { result = { ok: false, reason: 'FAILED' }; }
    try { process.send({ id: msg.id, result }); } catch { /* el padre ya no está */ }
});
process.on('disconnect', () => process.exit(0));
process.on('uncaughtException', () => process.exit(1)); // sin detalles en ninguna salida
process.on('unhandledRejection', () => process.exit(1));
