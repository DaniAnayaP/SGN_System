'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · DOCUMENTOS DE CADA GASTO (2026-12-22): las rutas de la persona (/api/public/mi/inv/expenses/:id/docs*, /space, /docs-notice) y el .zip con una carpeta por gasto.
// endInvoicesRoutes.js lo registra con UNA línea. Las tablas y las consultas están en endInvoicesDocsDb.js; las reglas puras (tipos, tamaños, tipo real por contenido) en endInvoices.js.
//   · Mismas puertas que el resto de Facturas (sesión, interruptor y llave). Un gasto de OTRA persona contesta 404, igual que uno que no existe (no se distingue).
//   · El archivo llega CRUDO en el cuerpo (no en base64) con tipo application/octet-stream. El servidor decide qué es por sus primeros bytes (JPEG, PNG, WebP o PDF): jamás por su nombre ni por el tipo que diga el navegador.
//   · El XML NO se sube por aquí: sigue entrando por su revisión (PUT …/invoice). Aquí sí se puede VER y descargar.
//   · Todo archivo se baja como ADJUNTO, con el tipo que decidió el servidor, sin interpretarse ni guardarse en caché, y con el nombre que pone el servidor (jamás el que traía la persona).
//   · Nada de lo que se sube se lee ni se manda a otro servicio (sin reconocimiento de texto). Los errores son códigos, sin contenido.
// ---------------------------------------------------------------------------
const express = require('express');

module.exports = function registerEndInvoicesDocsRoutes(app, { iv, inv, read, gate, keyGate, mid, midWrite, limiter, bad, idOf, personId, todayFor, expenseBody, langOf }) {
    const docLimiter = limiter(10 * 60 * 1000, 120);                // subir documentos: hasta 120 cada 10 minutos por persona (un gasto trae hasta 12)
    const STATUS = { NOT_FOUND: 404, NO_FILE: 404, STORAGE_FULL: 409, DOC_PHOTOS_MAX: 409, DOC_NUMBER: 400, DOC_KIND: 400, DOC_BAD: 415, DOC_TYPE: 415, DOC_TOO_BIG: 413 };
    const failDoc = (res, code) => bad(res, code, STATUS[code] || 400);
    const kindOf = (raw) => (iv.DOC_KINDS.includes(String(raw)) ? String(raw) : '');
    // el número: «new» (la primera foto libre) o 1 a 8
    const numberOf = (raw) => (String(raw) === 'new' ? 0 : (/^[1-9]$/.test(String(raw)) ? Number(raw) : -1));
    const docBody = (d) => ({ kind: d.kind, number: d.number, mime: d.mime, size: d.size, createdAt: d.createdAt });
    const base = '/api/public/mi/inv/expenses/:id/docs';

    // lo que ve el servidor ANTES de leer el cuerpo: que el gasto sea de la persona y que el espacio exista (así no se lee un archivo de 4 MB de un gasto ajeno)
    const own = (req, res, next) => {
        if (!kindOf(req.params.kind) || !iv.DOC_UPLOAD_KINDS.includes(req.params.kind)) return failDoc(res, 'DOC_KIND');
        const n = numberOf(req.params.number); if (n < 0 || (n === 0 && req.params.kind !== 'photo')) return failDoc(res, 'DOC_NUMBER');
        if (!inv.getExpense(personId(req), idOf(req.params.id))) return failDoc(res, 'NOT_FOUND');
        return next();
    };
    const raw = express.raw({ type: () => true, limit: iv.DOC_BODY_MAX_BYTES });
    const rawBody = (req, res, next) => raw(req, res, (err) => (err ? failDoc(res, err.type === 'entity.too.large' ? 'DOC_TOO_BIG' : 'DOC_BAD') : next()));

    // ---- los documentos de un gasto (solo lo que dibuja la sección: nada de archivos) ----
    app.get(base, ...mid, (req, res) => {
        const e = inv.getExpense(personId(req), idOf(req.params.id));
        if (!e) return failDoc(res, 'NOT_FOUND');
        res.json({ docs: inv.docList(personId(req), e.id).map(docBody), photosMax: iv.DOC_PHOTO_MAX });
    });
    // ---- subir o reemplazar uno ----
    app.put(`${base}/:kind/:number`, ...read, docLimiter, gate, own, rawBody, (req, res) => {
        const buf = Buffer.isBuffer(req.body) ? req.body : null;
        if (!buf || !buf.length) return failDoc(res, 'DOC_BAD');
        const checked = iv.checkDoc(req.params.kind, buf);
        if (checked.code) return failDoc(res, checked.code);
        const out = inv.docPut(personId(req), idOf(req.params.id), req.params.kind, numberOf(req.params.number), buf, checked.mime);
        if (out.error) return failDoc(res, out.error);
        res.json({ doc: { kind: req.params.kind, number: out.number, mime: checked.mime, size: buf.length }, expense: expenseBody(out.expense, todayFor(req)) });
    });
    // ---- verlo o descargarlo (siempre como adjunto) ----
    app.get(`${base}/:kind/:number`, ...mid, (req, res) => {
        const kind = kindOf(req.params.kind); const number = numberOf(req.params.number);
        if (!kind || number < 1 || (kind !== 'photo' && number !== 1)) return failDoc(res, 'NOT_FOUND');
        const e = inv.getExpense(personId(req), idOf(req.params.id));
        const file = e ? inv.docGet(personId(req), e.id, kind, number) : null;
        if (!file) return failDoc(res, 'NO_FILE');
        res.set({
            'Content-Type': file.mime, 'Content-Disposition': `attachment; filename="gasto-${e.id}-${iv.docFileName(kind, number, file.mime, langOf(req))}"`,
            'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; sandbox",
        });
        res.send(file.data);
    });
    // ---- borrar uno (el XML se quita con la factura entera, no de aquí) ----
    app.delete(`${base}/:kind/:number`, ...midWrite, (req, res) => {
        const kind = kindOf(req.params.kind); const number = numberOf(req.params.number);
        if (!kind || !iv.DOC_UPLOAD_KINDS.includes(kind)) return failDoc(res, 'DOC_KIND');
        if (number < 1 || (kind !== 'photo' && number !== 1)) return failDoc(res, 'DOC_NUMBER');
        const out = inv.docDelete(personId(req), idOf(req.params.id), kind, number);
        if (out.error) return failDoc(res, out.error);
        res.json({ expense: expenseBody(out.expense, todayFor(req)) });
    });

    // ---- el medidor «Mi espacio» (es SU dato: sirve aunque el interruptor global esté apagado, igual que las descargas) ----
    app.get('/api/public/mi/inv/space', ...read, keyGate, (req, res) => {
        const u = inv.docUsage(personId(req));
        res.json({ used: u.used, max: u.max, files: u.files, by: u.by, photosMax: iv.DOC_PHOTO_MAX, imgBytes: iv.DOC_IMG_MAX_BYTES, pdfBytes: iv.PDF_MAX_BYTES });
    });
    // ---- el aviso discreto «Faltan documentos» (se prende y se apaga; viene prendido) ----
    app.put('/api/public/mi/inv/docs-notice', ...midWrite, (req, res) => {
        const on = (req.body || {}).on;
        if (typeof on !== 'boolean') return bad(res, 'DOC_NOTICE');
        res.json({ notice: inv.setDocsNotice(personId(req), on) });
    });

    // ---- el .zip con una carpeta por gasto, armado de a un archivo (nunca todo en memoria) ----
    // small = archivos chicos ya armados [{ name, data }]; docs = los documentos [{ expense, kind, number, mime }]; cada uno se abre solo cuando le toca.
    // Devuelve false si no se pudo (demasiados archivos): en ese caso NO se mandó nada todavía.
    const sendZip = (res, fileName, small, docs, lang) => {
        if (small.length + docs.length > iv.ZIP_MAX_ENTRIES) { bad(res, 'ZIP_TOO_MANY', 409); return false; }
        const z = iv.createZipWriter();
        res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${fileName}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        // se escriben TODOS los trozos de un archivo; si la conexión va lenta (res.write → false), se espera a que se vacíe (o a que la persona corte la descarga)
        const write = (chunks) => { let full = false; for (const c of chunks) if (res.write(c) === false) full = true; return full; };
        const drain = () => new Promise((resolve) => { const done = () => { res.off('drain', done); res.off('close', done); resolve(); }; res.once('drain', done); res.once('close', done); });
        (async () => {
            try {
                let pressure = false;
                for (const f of small) pressure = write(z.add(f.name, f.data)) || pressure;
                if (pressure) await drain();
                for (const d of docs) {
                    const file = inv.docGet(d.person, d.expense.id, d.kind, d.number);
                    if (!file) continue;
                    const text = d.kind === 'xml';
                    const wait = write(z.add(iv.docZipPath(lang, d.expense, { kind: d.kind, number: d.number, mime: file.mime }), file.data, { store: !text }));
                    if (wait) await drain();
                    if (res.destroyed || res.writableEnded) return;
                }
                res.end(z.finish());
            } catch { res.destroy(); } // algo falló a la mitad (p. ej. un archivo que ya no abre): se corta la descarga, jamás se manda un .zip a medias como si estuviera completo
        })();
        return true;
    };
    // lista de documentos [{ person, expense, kind, number }] de los gastos dados (solo metadatos; sin abrir nada)
    const docRefs = (pid, expenses) => {
        const byId = new Map(expenses.map((e) => [e.id, e])); const refs = [];
        for (const r of inv.docIndex(pid)) { const e = byId.get(r.expenseId); if (e) refs.push({ person: pid, expense: e, kind: r.kind, number: r.number }); }
        return refs;
    };
    return { sendZip, docRefs };
};
