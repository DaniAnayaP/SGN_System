'use strict';
// ---------------------------------------------------------------------------
// PROCESO HIJO que saca el TEXTO de un PDF de constancia (lo arranca endConstanciaWorker.js; nunca se ejecuta solo). Usa pdf.js (pdfjs-dist 4.10.38, Apache-2.0) en su versión «legacy» y SOLO pide el texto: no dibuja páginas,
// no ejecuta JavaScript del PDF (isEvalSupported:false, sin XFA), no usa fuentes del sistema, no abre ligas ni baja nada de internet. Un PDF con más de MAX_PAGES páginas, cifrado o dañado se rechaza. Si el proceso se cae o se
// pasa de tiempo, el padre lo termina; el servidor de SGN sigue vivo. No escribe NADA en la salida ni en los registros: el texto solo viaja de regreso por el canal de mensajes.
// ---------------------------------------------------------------------------
const path = require('path');
const { pathToFileURL } = require('url');

const MAX_PAGES = 6;
const MAX_CHARS = 200000;

let pdfjs = null;
async function lib() {
    if (pdfjs) return pdfjs;
    const entry = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'legacy', 'build', 'pdf.mjs');
    pdfjs = await import(pathToFileURL(entry).href);
    return pdfjs;
}

// Los trozos de texto de una página → renglones (se juntan los de la misma altura, de izquierda a derecha)
function pageLines(items) {
    const rows = [];
    for (const it of items) {
        if (!it || typeof it.str !== 'string' || !it.str.trim() && !it.str.length) continue;
        const t = it.transform || [1, 0, 0, 1, 0, 0];
        const h = Math.abs(it.height) || Math.abs(t[3]) || 10;
        let row = rows.find((r) => Math.abs(r.y - t[5]) <= Math.max(1.5, h * 0.35));
        if (!row) { row = { y: t[5], parts: [] }; rows.push(row); }
        row.parts.push({ x: t[4], w: it.width || 0, h, str: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    return rows.map((r) => {
        r.parts.sort((a, b) => a.x - b.x);
        let out = ''; let endX = null;
        for (const p of r.parts) {
            if (endX !== null && p.x - endX > p.h * 0.18 && !/\s$/.test(out) && !/^\s/.test(p.str)) out += ' ';
            out += p.str; endX = p.x + p.w;
        }
        return out;
    });
}

async function handle(buffer) {
    const pdf = await lib();
    let doc;
    try {
        doc = await pdf.getDocument({
            data: new Uint8Array(buffer), isEvalSupported: false, useSystemFonts: false, disableFontFace: true, enableXfa: false, verbosity: 0, stopAtErrors: false, maxImageSize: 1024 * 1024,
            disableAutoFetch: true, disableStream: true, useWorkerFetch: false, isOffscreenCanvasSupported: false,
        }).promise;
    } catch (e) { return { ok: false, reason: e && e.name === 'PasswordException' ? 'ENCRYPTED' : 'BAD_PDF' }; }
    try {
        if (doc.numPages > MAX_PAGES) return { ok: false, reason: 'PAGES' };
        const out = [];
        let chars = 0;
        for (let n = 1; n <= doc.numPages; n += 1) {
            const page = await doc.getPage(n);
            const tc = await page.getTextContent({ includeMarkedContent: false });
            const lines = pageLines(tc.items);
            for (const l of lines) { chars += l.length; if (chars > MAX_CHARS) return { ok: false, reason: 'TOO_BIG' }; out.push(l); }
            page.cleanup();
        }
        return { ok: true, text: out.join('\n'), pages: doc.numPages };
    } finally { try { await doc.destroy(); } catch { /* ya */ } }
}

process.on('message', async (msg) => {
    if (!msg || typeof msg.id !== 'number') return;
    let result;
    try { result = await handle(Buffer.from(msg.buffer)); } catch { result = { ok: false, reason: 'FAILED' }; }
    try { process.send({ id: msg.id, result }); } catch { /* el padre ya no está */ }
});
process.on('disconnect', () => process.exit(0));
process.on('uncaughtException', () => process.exit(1));
process.on('unhandledRejection', () => process.exit(1));
