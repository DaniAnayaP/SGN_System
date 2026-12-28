'use strict';
// ---------------------------------------------------------------------------
// «Por comprar» de Finanzas personales, paso 1 (Daniel, 2026-12-26): /api/public/mi/fin/buy*. endFinanceRoutes.js las registra con UNA llamada y les pasa SU puerta (sesión de persona, servicio abierto y aviso aceptado).
//   · La LECTURA del ticket corre en el servidor de SGN (mismo lector local de imágenes y de PDF de la constancia; el XML se lee directo). Nada sale a un servicio externo, el texto leído no se guarda ni se anota y
//     lo que se lee solo SUGIERE: la persona revisa y confirma. Leer NO guarda nada.
//   · Los documentos se revisan por su CONTENIDO (no por su nombre), se guardan CIFRADOS y solo los baja su dueña.
//   · Guardar la compra crea un gasto normal en «Movimientos» (con las mismas reglas y el mismo aviso de «¿es el mismo?») y saca de la lista lo que se compró.
// ---------------------------------------------------------------------------
const express = require('express');
const ef = require('./endFinance');
const iv = require('./endInvoices');
const ec = require('./endCustomers');
const ticket = require('./endTicket');

const NAME_MAX = 80;
const STORE_MAX = 40;
const RECENT_DAYS = 90;
const READ_KINDS = ['ticket_buy', 'ticket_pay', 'pdf', 'xml'];
const DUE_AHEAD_DAYS = 800;
const URL_MAX = 600;
const PHOTO_MAX = 40000; // la foto chica del artículo, como texto
const LINES_MAX = 12; // servicios y artículos dentro de una compra
const WHY = ['fix', 'out', 'care', 'gift', 'treat', 'other']; // para qué es la compra

module.exports = function registerEndFinanceBuyRoutes(app, { fin, read, gate, mid, midWrite, limiter, bad, idOf, personId, reader }) {
    const buy = fin.buy;
    const readLimiter = limiter(10 * 60 * 1000, 40);       // lecturas de ticket (el lector de fotos es caro)
    const docLimiter = limiter(10 * 60 * 1000, 80);        // subir documentos (una compra trae hasta 5)
    const raw = express.raw({ type: () => true, limit: iv.DOC_BODY_MAX_BYTES });
    const rawBody = (req, res, next) => raw(req, res, (err) => (err ? bad(res, err.type === 'entity.too.large' ? 'DOC_TOO_BIG' : 'DOC_BAD', err.type === 'entity.too.large' ? 413 : 400) : next()));
    const textOf = (v, max) => { if (v === undefined || v === null || v === '') return ''; if (typeof v !== 'string') return null; const s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim(); return Array.from(s).length > max || ef.looksLikeCardNumber(v) ? null : s; };
    const todayUtc = () => new Date().toISOString().slice(0, 10);
    const daysAgo = (n) => ec.addDays(todayUtc(), -n);

    const badText = (v, code) => (typeof v === 'string' && ef.looksLikeCardNumber(v) ? 'CARD_NUMBER' : code);
    // lo que va dentro de una compra. value: undefined = no se mandó (se deja como estaba) · '' = sin detalle · texto = lo que se guarda
    function readDetail(v) {
        if (v === undefined) return { value: undefined };
        if (v === null || v === '') return { value: '' };
        if (typeof v !== 'object' || Array.isArray(v) || !Array.isArray(v.lines) || v.lines.length < 1 || v.lines.length > LINES_MAX) return { code: 'BUY_DETAIL' };
        const reason = textOf(v.reason, NAME_MAX);
        if (reason === null) return { code: badText(v.reason, 'BUY_DETAIL') };
        const lines = [];
        for (const l of v.lines) {
            if (!l || typeof l !== 'object') return { code: 'BUY_DETAIL' };
            const name = textOf(l.name, NAME_MAX);
            if (name === null || !name) return { code: badText(l.name, 'WANT_NAME') };
            const store = textOf(l.store, STORE_MAX);
            if (store === null) return { code: badText(l.store, 'MERCHANT') };
            let amountCents = null;
            if (l.amount !== undefined && l.amount !== null && String(l.amount).trim() !== '') { amountCents = ef.parseAmount(l.amount); if (amountCents === null) return { code: 'AMOUNT' }; }
            lines.push({ kind: l.kind === 'service' ? 'service' : 'article', name, amountCents, store });
        }
        return { value: JSON.stringify({ why: WHY.includes(v.why) ? v.why : '', reason, lines }) };
    }

    function readWant(input) {
        const b = input && typeof input === 'object' ? input : {};
        const name = textOf(b.name, NAME_MAX);
        if (name === null) return { code: typeof b.name === 'string' && ef.looksLikeCardNumber(b.name) ? 'CARD_NUMBER' : 'WANT_NAME' };
        if (!name) return { code: 'WANT_NAME' };
        let amountCents = null;
        if (b.amount !== undefined && b.amount !== null && String(b.amount).trim() !== '') { amountCents = ef.parseAmount(b.amount); if (amountCents === null) return { code: 'AMOUNT' }; }
        const due = b.due === undefined || b.due === null ? '' : b.due;
        if (due !== '' && (typeof due !== 'string' || !ec.isValidDate(due) || due < daysAgo(DUE_AHEAD_DAYS) || due > ec.addDays(todayUtc(), DUE_AHEAD_DAYS))) return { code: 'DATE' };
        if (!ef.EXPENSE_CATEGORIES.includes(b.category)) return { code: 'CATEGORY' };
        const url = linkOf(b.url); if (url === null) return { code: 'LINK' };
        const photo = photoOf(b.photo); if (photo === null) return { code: 'DOC_BAD' };
        // dónde piensa comprarlo: puede ir vacío y nunca un número de tarjeta. undefined = no se mandó (se deja como estaba)
        const store = b.store === undefined ? undefined : textOf(b.store, STORE_MAX);
        if (store === null) return { code: typeof b.store === 'string' && ef.looksLikeCardNumber(b.store) ? 'CARD_NUMBER' : 'MERCHANT' };
        const detail = readDetail(b.detail); if (detail.code) return { code: detail.code };
        return { fields: { name, amountCents, due, category: b.category, need: ef.NEEDS.includes(b.need) ? b.need : '', url, photo, store, detail: detail.value } };
    }
    // el enlace: solo http/https, sin usuario ni contraseña. undefined = no se mandó (se deja como estaba); null = no sirve
    function linkOf(v) {
        if (v === undefined) return undefined;
        if (v === null || v === '') return '';
        if (typeof v !== 'string' || v.length > URL_MAX) return null;
        try { const u = new URL(v); return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password ? u.href : null; } catch { return null; }
    }
    function photoOf(v) {
        if (v === undefined) return undefined;
        if (v === null || v === '') return '';
        return typeof v === 'string' && v.length <= PHOTO_MAX && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
    }

    // ---- la lista y las compras recientes ----
    app.get('/api/public/mi/fin/buy', ...mid(), (req, res) => {
        const id = personId(req);
        // el historial: los últimos 12 meses completos (con ese se arman «Mi historial» y el análisis de cada compra en el teléfono)
        res.json({ wants: buy.listWants(id), buys: buy.recent(id, daysAgo(RECENT_DAYS)), history: fin.spendHistory(id, `${ef.monthShift(todayUtc().slice(0, 7), -11)}-01`), docsReady: buy.docsReady(), read: reader.available() });
    });
    app.post('/api/public/mi/fin/buy/wants', ...midWrite(), (req, res) => {
        const uid = (req.body || {}).uid;
        if (typeof uid !== 'string' || !ef.UID_RE.test(uid)) return bad(res, 'UID');
        const parsed = readWant(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = buy.createWant(personId(req), { uid, ...parsed.fields });
        if (out.error) return bad(res, out.error, 409);
        res.status(out.already ? 200 : 201).json(out);
    });
    app.put('/api/public/mi/fin/buy/wants/:id', ...midWrite(), (req, res) => {
        const parsed = readWant(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = buy.updateWant(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return bad(res, out.error, 404);
        res.json(out);
    });
    app.delete('/api/public/mi/fin/buy/wants/:id', ...read, gate(), (req, res) => {
        const out = buy.deleteWant(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });

    // ---- leer un ticket o una factura (no guarda nada) ----
    let reading = 0;
    app.post('/api/public/mi/fin/buy/read', ...read, readLimiter, gate({ write: true }), rawBody, async (req, res) => {
        const kind = String(req.query.kind || '');
        const buf = req.body;
        if (!READ_KINDS.includes(kind)) return bad(res, 'DOC_KIND');
        if (!Buffer.isBuffer(buf) || !buf.length) return bad(res, 'DOC_BAD');
        if (kind === 'xml') {
            const out = iv.readCfdi(buf);
            if (out.code) return bad(res, out.code);
            return res.json({ fields: ticket.fromCfdi(out.cfdi), source: 'xml' });
        }
        const checked = iv.checkDoc(kind, buf);
        if (checked.code) return bad(res, checked.code);
        if (reading >= 4) return bad(res, 'READ_BUSY', 503);
        reading += 1;
        try {
            const out = await reader.text(buf);
            if (!out.ok) return bad(res, out.code === 'CS_BUSY' ? 'READ_BUSY' : out.code === 'CS_UNAVAILABLE' ? 'READ_OFF' : out.code === 'CS_SIZE' ? 'DOC_TOO_BIG' : 'READ_FAIL', out.code === 'CS_BUSY' || out.code === 'CS_UNAVAILABLE' ? 503 : 422);
            res.json({ fields: ticket.fromText(out.text), source: out.kind === 'pdf' ? 'pdf' : 'photo' });
        } catch { bad(res, 'READ_FAIL', 422); } finally { reading -= 1; }
    });

    // ---- «Ya lo compré»: el gasto, lo de la compra y la lista, juntos ----
    app.post('/api/public/mi/fin/buy/buys', ...midWrite(), (req, res) => {
        const id = personId(req);
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const item = textOf(b.item, NAME_MAX); const merchant = textOf(b.merchant, ticket.MERCHANT_MAX);
        if (item === null || !item) return bad(res, 'WANT_NAME');
        if (merchant === null) return bad(res, 'MERCHANT');
        const time = b.time === undefined || b.time === null ? '' : b.time;
        if (time !== '' && !(typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return bad(res, 'TIME');
        const last4 = b.last4 === undefined || b.last4 === null ? '' : b.last4;
        if (last4 !== '' && !(typeof last4 === 'string' && /^\d{4}$/.test(last4))) return bad(res, 'CARD_LAST4');
        const note = Array.from(merchant ? `${item} · ${merchant}` : item).slice(0, ef.NOTE_MAX).join('');
        const parsed = ef.readMovement({ uid: b.uid, kind: 'expense', amount: b.amount, category: b.category, account: b.account, date: b.date, note });
        if (parsed.code) return bad(res, parsed.code);
        const f = parsed.fields;
        const detail = readDetail(b.detail); if (detail.code) return bad(res, detail.code);
        const wantId = idOf(b.wantId) || 0;
        let movement = fin.findByUid(id, f.uid);
        // «Sí, es ese»: la persona ya lo había anotado; lo de la compra y sus documentos se le ponen a ese gasto (uno suyo y de gasto, aunque ya tuviera datos de compra)
        const attach = idOf(b.attachTo);
        if (!movement && attach) {
            const own = fin.getMovement(id, attach);
            if (!own || own.kind !== 'expense') return bad(res, 'NOT_FOUND', 404);
            movement = own;
        }
        let already = !!movement;
        if (!movement) {
            if (!b.force) { const suspect = fin.findSuspect(id, f); if (suspect) return bad(res, 'DUPLICATE_SUSPECT', 409, { existing: suspect }); }
            const made = fin.createMovement(id, f);
            if (made.error) return bad(res, made.error, 409);
            movement = made.movement; already = !!made.already;
        }
        const saved = buy.saveBuy(id, movement.id, { item, merchant, time, last4: f.account === 'cash' ? '' : last4, wantId, detail: detail.value || '' });
        buy.todoAdd(id, movement.id); // lo que falte de sus evidencias se queda en «Por completar»
        res.status(already ? 200 : 201).json({ movement, buy: saved, docsReady: buy.docsReady() });
    });
    app.get('/api/public/mi/fin/buy/buys/:id', ...mid(), (req, res) => {
        const id = personId(req);
        const got = buy.getBuy(id, idOf(req.params.id));
        const movement = got ? fin.getMovement(id, got.movementId) : null;
        if (!got || !movement) return bad(res, 'NOT_FOUND', 404);
        res.json({ movement, buy: got, docsReady: buy.docsReady() });
    });
    app.put('/api/public/mi/fin/buy/buys/:id', ...midWrite(), (req, res) => {
        const on = (req.body || {}).noInvoice;
        if (typeof on !== 'boolean') return bad(res, 'NOTHING');
        const out = buy.setNoInvoice(personId(req), idOf(req.params.id), on);
        if (out.error) return bad(res, out.error, 404);
        res.json(out);
    });

    // ---- «Por completar» (2026-12-28): lo anotado que todavía no tiene sus evidencias y los datos del ticket ----
    app.get('/api/public/mi/fin/buy/todo', ...mid(), (req, res) => {
        res.json({ ...buy.todoList(personId(req)), docsReady: buy.docsReady() });
    });
    app.get('/api/public/mi/fin/buy/todo/:id', ...mid(), (req, res) => {
        const id = personId(req);
        const item = buy.todoGet(id, idOf(req.params.id));
        if (!item) return bad(res, 'NOT_FOUND', 404);
        res.json({ item, places: buy.todoPlaces(id), docsReady: buy.docsReady(), read: reader.available() });
    });
    app.put('/api/public/mi/fin/buy/todo/:id', ...midWrite(), (req, res) => {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        let out;
        if (typeof b.closed === 'boolean') out = buy.todoClose(personId(req), idOf(req.params.id), b.closed);
        else if (typeof b.kind === 'string' && typeof b.none === 'boolean') out = buy.todoMark(personId(req), idOf(req.params.id), b.kind, b.none);
        else return bad(res, 'NOTHING');
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 400);
        res.json(out);
    });
    app.put('/api/public/mi/fin/buy/todo/:id/data', ...midWrite(), (req, res) => {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const item = textOf(b.item, NAME_MAX); const merchant = textOf(b.merchant, ticket.MERCHANT_MAX);
        if (item === null) return bad(res, ef.looksLikeCardNumber(b.item) ? 'CARD_NUMBER' : 'BUY_ITEM');
        if (merchant === null) return bad(res, ef.looksLikeCardNumber(b.merchant) ? 'CARD_NUMBER' : 'MERCHANT');
        const time = b.time === undefined || b.time === null ? '' : b.time;
        if (time !== '' && !(typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return bad(res, 'TIME');
        const last4 = b.last4 === undefined || b.last4 === null ? '' : b.last4;
        if (last4 !== '' && !(typeof last4 === 'string' && /^\d{4}$/.test(last4))) return bad(res, 'CARD_LAST4');
        const out = buy.todoBuy(personId(req), idOf(req.params.id), { item, merchant, time, last4 });
        if (out.error) return bad(res, out.error, 404);
        res.json(out);
    });

    // ---- los documentos de una compra ----
    app.put('/api/public/mi/fin/buy/buys/:id/docs/:kind', ...read, docLimiter, gate({ write: true }), rawBody, (req, res) => {
        const kind = String(req.params.kind || ''); const buf = req.body;
        if (!buy.docsReady()) return bad(res, 'BUY_DOCS_OFF', 503);
        if (!Buffer.isBuffer(buf) || !buf.length) return bad(res, 'DOC_BAD');
        let mime;
        if (kind === 'xml') { const out = iv.readCfdi(buf); if (out.code) return bad(res, out.code); mime = iv.DOC_MIMES.xml; } else { const out = iv.checkDoc(kind, buf); if (out.code) return bad(res, out.code); mime = out.mime; }
        const id = personId(req); const movementId = idOf(req.params.id);
        // un gasto anotado que aún no tiene «compra» la estrena con su primer documento (solo si está en «Por completar» y el archivo ya pasó la revisión)
        if (!buy.getBuy(id, movementId) && buy.todoGet(id, movementId)) buy.todoBuy(id, movementId);
        const out = buy.docPut(id, movementId, kind, buf, mime);
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 409);
        buy.todoFinish(id, movementId);
        res.json(out);
    });
    app.get('/api/public/mi/fin/buy/buys/:id/docs/:kind', ...mid(), (req, res) => {
        const kind = String(req.params.kind || '');
        let doc = null;
        try { doc = buy.docGet(personId(req), idOf(req.params.id), kind); } catch { return bad(res, 'DOC_BAD', 500); }
        if (!doc && kind === 'ticket_buy') doc = fin.getReceipt(personId(req), idOf(req.params.id)); // la foto que puso al anotar
        if (!doc) return bad(res, 'NO_FILE', 404);
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': doc.mime, 'Content-Disposition': `${kind === 'xml' ? 'attachment' : 'inline'}; filename="${iv.docFileName(kind, 1, doc.mime, lang)}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' });
        res.send(doc.data);
    });
    app.delete('/api/public/mi/fin/buy/buys/:id/docs/:kind', ...read, gate(), (req, res) => {
        const out = buy.docDelete(personId(req), idOf(req.params.id), String(req.params.kind || ''));
        if (out.error) return bad(res, out.error, 404);
        res.json(out);
    });
};
