'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN · CERTIFICADOS POR SECCIÓN CON DOS FIRMAS (Daniel, 2026-12-21): las herramientas que no tocan la base de datos.
//   · La FIRMA es un dibujo (un PNG) que llega como «data URL». Aquí se valida con el cuidado de un archivo que viene de afuera y se VUELVE A ESCRIBIR desde cero (solo lo necesario:
//     cabecera, píxeles, fin): así lo guardado y lo que luego incrusta el PDF nunca trae texto escondido, capas raras ni nada que no sea el dibujo.
//   · El PDF del certificado se arma al momento (pdfkit) y no se guarda; el QR lleva a la página pública de verificación y se dibuja como vector (también sirve para la tarjeta en pantalla).
//   · Es una firma DIBUJADA, no una firma electrónica avanzada: el certificado dice «Constancia sin valor oficial. [POR CONFIRMAR con el abogado]».
// ---------------------------------------------------------------------------
const zlib = require('zlib');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SIG_MAX_BYTES = 60 * 1024; // lo que pesa el PNG ya decodificado de base64
const SIG_MIN_W = 100; const SIG_MAX_W = 1200; const SIG_MIN_H = 40; const SIG_MAX_H = 500;
const MIN_INK = 60; // píxeles con tinta: menos que esto es un punto o un PNG vacío, no una firma
const MAX_INK_SHARE = 0.6; // si casi todo el cuadro está pintado tampoco es una firma (es un fondo)
const ALPHA_INK = 48;

const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
    const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(type, 4, 'latin1');
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, crc]);
}
// Un PNG nuevo (8 bits, RGBA, sin entrelazar) desde los píxeles
function encodePng(w, h, rgba) {
    const stride = w * 4;
    const raw = Buffer.alloc((stride + 1) * h);
    for (let y = 0; y < h; y += 1) { raw[y * (stride + 1)] = 0; rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride); }
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    return Buffer.concat([PNG_SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const paeth = (a, b, c) => { const p = a + b - c; const pa = Math.abs(p - a); const pb = Math.abs(p - b); const pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
// Lee un PNG de 8 bits con transparencia (RGBA o gris+alfa), sin entrelazar. Devuelve { w, h, rgba } o lanza 'FORMAT'.
function decodePng(buf) {
    let pos = 8; let w = 0; let h = 0; let colorType = -1; let sawIhdr = false; let ended = false;
    const idat = [];
    while (pos + 12 <= buf.length) {
        const len = buf.readUInt32BE(pos); const type = buf.toString('latin1', pos + 4, pos + 8);
        if (len > buf.length || pos + 12 + len > buf.length) throw new Error('FORMAT');
        const data = buf.subarray(pos + 8, pos + 8 + len);
        const crc = buf.readUInt32BE(pos + 8 + len);
        if (crc !== crc32(buf.subarray(pos + 4, pos + 8 + len))) throw new Error('FORMAT');
        if (!sawIhdr) {
            if (type !== 'IHDR' || len !== 13) throw new Error('FORMAT');
            w = data.readUInt32BE(0); h = data.readUInt32BE(4);
            if (data[8] !== 8 || data[10] !== 0 || data[11] !== 0 || data[12] !== 0) throw new Error('FORMAT'); // 8 bits, sin entrelazar
            colorType = data[9]; if (colorType !== 6 && colorType !== 4) throw new Error('FORMAT'); // con transparencia
            sawIhdr = true;
        } else if (type === 'IDAT') idat.push(data);
        else if (type === 'IEND') { ended = true; break; }
        pos += 12 + len;
    }
    if (!sawIhdr || !ended || !idat.length) throw new Error('FORMAT');
    const bpp = colorType === 6 ? 4 : 2;
    const stride = w * bpp; const expected = (stride + 1) * h;
    let raw;
    try { raw = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: expected + 64 }); } catch { throw new Error('FORMAT'); }
    if (raw.length !== expected) throw new Error('FORMAT');
    const px = Buffer.alloc(stride * h);
    for (let y = 0; y < h; y += 1) {
        const f = raw[y * (stride + 1)]; if (f > 4) throw new Error('FORMAT');
        const src = y * (stride + 1) + 1; const dst = y * stride; const up = dst - stride;
        for (let x = 0; x < stride; x += 1) {
            const a = x >= bpp ? px[dst + x - bpp] : 0; const b = y > 0 ? px[up + x] : 0; const c = x >= bpp && y > 0 ? px[up + x - bpp] : 0;
            const v = raw[src + x];
            px[dst + x] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1) : v + paeth(a, b, c)) & 255;
        }
    }
    let rgba = px;
    if (colorType === 4) { rgba = Buffer.alloc(w * h * 4); for (let i = 0, j = 0; i < px.length; i += 2, j += 4) { rgba[j] = px[i]; rgba[j + 1] = px[i]; rgba[j + 2] = px[i]; rgba[j + 3] = px[i + 1]; } }
    return { w, h, rgba };
}
// Una firma que llega de la pantalla. Devuelve { png, width, height } (el PNG ya vuelto a escribir) o { code }: SIG_FORMAT (no es un PNG válido), SIG_SIZE (pesa o mide demasiado/poco) o SIG_EMPTY (no se ve una firma).
function parseSignature(input) {
    if (typeof input !== 'string' || input.length > 90000) return { code: typeof input === 'string' ? 'SIG_SIZE' : 'SIG_FORMAT' };
    const m = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(input);
    if (!m) return { code: 'SIG_FORMAT' };
    const buf = Buffer.from(m[1], 'base64');
    if (buf.length > SIG_MAX_BYTES) return { code: 'SIG_SIZE' };
    if (buf.length < 60 || !buf.subarray(0, 8).equals(PNG_SIG)) return { code: 'SIG_FORMAT' };
    if (buf.readUInt32BE(8) !== 13 || buf.toString('latin1', 12, 16) !== 'IHDR') return { code: 'SIG_FORMAT' };
    const w = buf.readUInt32BE(16); const h = buf.readUInt32BE(20);
    if (w < SIG_MIN_W || w > SIG_MAX_W || h < SIG_MIN_H || h > SIG_MAX_H) return { code: 'SIG_SIZE' };
    let img;
    try { img = decodePng(buf); } catch { return { code: 'SIG_FORMAT' }; }
    let ink = 0;
    for (let i = 3; i < img.rgba.length; i += 4) if (img.rgba[i] >= ALPHA_INK) ink += 1;
    if (ink < MIN_INK || ink > img.w * img.h * MAX_INK_SHARE) return { code: 'SIG_EMPTY' };
    for (let i = 0; i < img.rgba.length; i += 4) if (img.rgba[i + 3] === 0) { img.rgba[i] = 0; img.rgba[i + 1] = 0; img.rgba[i + 2] = 0; }
    return { png: encodePng(img.w, img.h, img.rgba), width: img.w, height: img.h };
}
const toDataUrl = (buf) => (buf ? `data:image/png;base64,${Buffer.from(buf).toString('base64')}` : null);

// El QR como dibujo vectorial: un <svg> con un solo trazo (se pinta con el color del texto). Solo trae cifras y letras fijas: el texto de la dirección no entra al dibujo.
function qrSvg(url) {
    const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size; let d = '';
    for (let y = 0; y < n; y += 1) {
        let x = 0;
        while (x < n) {
            if (!qr.modules.get(y, x)) { x += 1; continue; }
            let run = 1; while (x + run < n && qr.modules.get(y, x + run)) run += 1;
            d += `M${x} ${y}h${run}v1h-${run}z`; x += run;
        }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
}

// ---- el PDF ----
const latin = (s) => String(s == null ? '' : s).replace(/[^\u0020-\u007e\u00a0-\u00ff]/g, '').replace(/\s+/g, ' ').trim();
const PDF_TXT = {
    es: { issuer: 'UMBRAL · CAPACITACIÓN', title: 'Certificado de capacitación', to: 'Se otorga a', done: 'por terminar la sección', plan: 'del plan', grade: (g) => `Calificación de la sección: ${g} de 100`, nograde: 'Sin calificación', trainer: 'Quien da la capacitación', person: 'Quien la tomó', only: 'Firma de quien tomó la capacitación', folio: 'Folio', scan: 'Escanea el QR para verificar', legal: 'Constancia sin valor oficial. [POR CONFIRMAR con el abogado]', secN: (n) => `Sección ${n}`, locale: 'es-MX' },
    en: { issuer: 'UMBRAL · TRAINING', title: 'Training certificate', to: 'Awarded to', done: 'for finishing the section', plan: 'of the plan', grade: (g) => `Section grade: ${g} out of 100`, nograde: 'No grade', trainer: 'Trainer', person: 'Trainee', only: 'Signature of the trainee', folio: 'Folio', scan: 'Scan the QR code to verify', legal: 'Statement with no official value. [TO BE CONFIRMED with the lawyer]', secN: (n) => `Section ${n}`, locale: 'en-US' },
};
function fmtDate(iso, locale, tz) {
    const t = Date.parse(iso); if (Number.isNaN(t)) return '';
    try { return new Date(t).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: tz || 'UTC' }); } catch { return new Date(t).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }); }
}
const validZone = (tz) => { if (typeof tz !== 'string' || tz.length > 60 || !/^[A-Za-z0-9_+\-/]+$/.test(tz)) return 'UTC'; try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return 'UTC'; } };
// cert = la fila de ec_train_certs. Devuelve un Buffer con el PDF. Si una firma no se puede incrustar, el PDF sale igual sin ella.
function buildPdf(cert, { en = false, url = '', tz = 'UTC', compress = true } = {}) {
    const X = en ? PDF_TXT.en : PDF_TXT.es;
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, compress, info: { Title: X.title, Producer: 'Umbral', Creator: 'Umbral' } });
        const chunks = []; doc.on('data', (c) => chunks.push(c)); doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject);
        const W = doc.page.width; const H = doc.page.height; const gold = '#c9a24b'; const ink = '#2b2416'; const muted = '#6a5d38';
        doc.rect(0, 0, W, H).fill('#fbf3dd');
        doc.lineWidth(2).strokeColor(gold).rect(22, 22, W - 44, H - 44).stroke();
        doc.lineWidth(0.7).strokeColor(gold).rect(30, 30, W - 60, H - 60).stroke();
        const center = (txt, y, font, size, color, opts) => { doc.font(font).fontSize(size).fillColor(color).text(latin(txt), 60, y, { width: W - 120, align: 'center', ...(opts || {}) }); };
        center(X.issuer, 58, 'Times-Bold', 11, muted, { characterSpacing: 2 });
        center(X.title, 80, 'Times-Bold', 34, ink);
        center(X.to, 134, 'Times-Roman', 12, muted);
        center(cert.person_name, 152, 'Times-Italic', 30, ink);
        doc.lineWidth(0.8).strokeColor(gold).moveTo(W / 2 - 160, 192).lineTo(W / 2 + 160, 192).stroke();
        center(X.done, 204, 'Times-Roman', 13, ink);
        const sec = cert.section_title ? cert.section_title : X.secN(cert.section_num || 1);
        center(`«${sec}»`, 222, 'Times-Bold', 22, ink);
        center(`${X.plan} «${cert.plan_name}»`, 252, 'Times-Roman', 14, ink);
        center(cert.grade === null || cert.grade === undefined ? X.nograde : X.grade(cert.grade), 274, 'Times-Roman', 13, ink);
        center(fmtDate(cert.issued_at, X.locale, validZone(tz)), 292, 'Times-Roman', 13, ink);
        // las firmas
        const sigY = 340; const boxW = 200; const boxH = 56;
        const sigBlock = (cx, buf, name, role) => {
            if (buf) { try { doc.image(Buffer.from(buf), cx - boxW / 2, sigY, { fit: [boxW, boxH], align: 'center', valign: 'bottom' }); } catch { /* una firma que no se puede dibujar: el certificado sale sin ella */ } }
            doc.lineWidth(0.8).strokeColor(gold).moveTo(cx - boxW / 2, sigY + boxH + 4).lineTo(cx + boxW / 2, sigY + boxH + 4).stroke();
            doc.font('Times-Bold').fontSize(12).fillColor(ink).text(latin(name), cx - boxW / 2 - 20, sigY + boxH + 10, { width: boxW + 40, align: 'center' });
            doc.font('Times-Roman').fontSize(10).fillColor(muted).text(latin(role), cx - boxW / 2 - 20, sigY + boxH + 26, { width: boxW + 40, align: 'center' });
        };
        if (cert.trainer_name) { sigBlock(W / 2 - 150, cert.trainer_sig, cert.trainer_name, X.trainer); sigBlock(W / 2 + 150, cert.person_sig, cert.person_name, X.person); }
        else sigBlock(W / 2, cert.person_sig, cert.person_name, X.only);
        // folio, QR y pie
        try {
            const qr = QRCode.create(url, { errorCorrectionLevel: 'M' }); const n = qr.modules.size; const cell = 2.4; const qx = 64; const qy = H - 64 - (n + 2) * cell;
            doc.fillColor('#fffdf6').rect(qx - cell, qy - cell, (n + 2) * cell, (n + 2) * cell).fill();
            doc.fillColor('#000000');
            for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.modules.get(y, x)) doc.rect(qx + x * cell, qy + y * cell, cell, cell).fill();
            const tx = qx + n * cell + 18;
            doc.font('Times-Roman').fontSize(10).fillColor(muted).text(latin(X.folio), tx, qy + 6, { width: 260 });
            doc.font('Times-Bold').fontSize(14).fillColor(ink).text(latin(cert.folio), tx, qy + 20, { width: 260 });
            doc.font('Times-Roman').fontSize(10).fillColor(muted).text(latin(X.scan), tx, qy + 40, { width: 260 });
        } catch { /* sin QR: el folio sale igual */ }
        center(X.legal, H - 58, 'Times-Italic', 9.5, muted, { width: W - 120 });
        doc.end();
    });
}
module.exports = { parseSignature, toDataUrl, encodePng, decodePng, qrSvg, buildPdf, validZone, LIMITS: { SIG_MAX_BYTES, SIG_MIN_W, SIG_MAX_W, SIG_MIN_H, SIG_MAX_H } };
