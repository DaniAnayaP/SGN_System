'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 4 («Comercios con SGN»): las rutas de la PERSONA y del QR del ticket. Toda la lógica vive en endInvoicesQrDb.js; las rutas del comercio (Punto Venta › Gestión › Facturas de tickets)
// en endInvoicesQrBizRoutes.js y el interruptor global y el directorio (equipo de SGN) en endInvoicesAdmin.js.
//
//   · registerPublic (server.js): la página del QR del ticket SIN cuenta: /api/public/ticket/:token/invoice-request, /invoice y /invoice/file/:kind. Se entra solo con el token ALEATORIO del QR (jamás con el código corto), se pide el TOTAL del ticket
//     (la página no lo enseña), y quien pide recibe una CLAVE propia de esa solicitud (solo se guarda su huella) con la que ve cómo va y baja sus archivos. Con el servicio apagado, sin la llave de cifrado o con el ticket vencido, TODO contesta lo
//     mismo (QR_CLOSED / QR_EXPIRED): nada dice qué falta. Topes por IP y por ticket.
//   · registerPerson (endInvoicesRoutes.js, sesión de persona): «Facturar un ticket con QR» con la cuenta (crea su gasto «Pedida» con los datos de la razón social que elija), sus solicitudes, el directorio de comercios y proponer uno nuevo.
//   · El DIRECTORIO sirve solo datos públicos del comercio (nombre, página https y plazo); proponer uno manda nombre y página, jamás nada de quien lo propone, y nadie lo ve hasta que SGN lo revisa.
//   · SGN no emite facturas ni valida nada ante el SAT: el comercio emite con su facturador. [POR CONFIRMAR con abogado/contador]
// ---------------------------------------------------------------------------
const ef = require('./endFinance');
const iv = require('./endInvoices');

const pad2 = (n) => String(n).padStart(2, '0');
const TOKEN_RE = /^[a-f0-9]{32}$/;
const MESSAGES = {
    QR_CLOSED: 'La factura de este ticket no se puede pedir por aquí.', QR_EXPIRED: 'Ya pasó el mes de este ticket: ya no se puede pedir su factura.', QR_TAKEN: 'Ya se pidió la factura de este ticket.',
    QR_TOTAL: 'El total no coincide con el del ticket.', QR_FORM: 'Revisa tus datos.', QR_SECRET: 'No encontramos esa solicitud.', QR_RETRY_MAX: 'Ya llegaste al máximo de intentos. Habla con el comercio.', QR_STATE: 'Ese cambio ya no aplica.',
    QR_RATE: 'Demasiados intentos. Espera un momento.', QR_TOO_MANY: 'El comercio tiene demasiadas solicitudes por atender. Intenta más tarde.', NOT_FOUND: 'Eso ya no existe.', QR_FILE_GONE: 'Los archivos de esta factura ya no están disponibles.',
};
const STATUS = { QR_CLOSED: 403, QR_EXPIRED: 410, QR_TAKEN: 409, QR_TOTAL: 400, QR_FORM: 400, QR_SECRET: 403, QR_RETRY_MAX: 409, QR_STATE: 409, QR_RATE: 429, QR_TOO_MANY: 409, NOT_FOUND: 404, QR_FILE_GONE: 410 };

// ---- el ticket por su token (se arma una vez con las funciones de db.js y se usa en las rutas del QR y de la persona) ----
let lookup = null;
function makeSaleLookup({ getPosSaleByToken, getClientById, getSiteByCode, posSaleLocalTime, getCostCenterAnyLane }) {
    return function saleOf(token) {
        const sale = typeof token === 'string' && TOKEN_RE.test(token) ? getPosSaleByToken(token) : null;
        if (!sale) return null;
        const client = getClientById(sale.client_id);
        if (!client) return null;
        const tz = client.time_zone;
        const local = posSaleLocalTime(sale.sold_at, tz);
        const site = getSiteByCode(sale.client_id, !!sale.is_test_data, sale.site_code);
        const center = sale.cost_center_id && getCostCenterAnyLane ? getCostCenterAnyLane(sale.cost_center_id, sale.client_id) : null;
        return {
            id: sale.id, clientId: sale.client_id, isTest: !!sale.is_test_data, folio: String(sale.folio || ''), code: sale.public_code, soldAt: sale.sold_at, centerCode: center ? String(center.code || '') : '',
            totalCents: Math.round(Number(sale.total) * 100), expiresOn: `${local.validUntil.y}-${pad2(local.validUntil.m)}-${pad2(local.validUntil.d)}`, purchasedOn: `${local.y}-${pad2(local.m)}-${pad2(local.d)}`,
            today: iv.todayIn(tz), brand: String(client.company_nickname || client.company_name || '').trim(), branch: site && site.sucursal ? site.sucursal : '',
        };
    };
}
const brandOfClient = (getClientById) => (clientId) => { const c = getClientById(clientId); return c ? String(c.company_nickname || c.company_name || '').trim() : ''; };
function configure(saleOf, brandOf) { lookup = { saleOf, brandOf }; }

// Lo que la página del QR necesita saber para ofrecer «Facturar mi consumo» (sin importes ni datos de nadie). Con todo apagado o sin llave: closed.
function ticketInfo(inv, sale) {
    const open = inv.cryptoReady() && inv.qrMerchantOpen(sale.clientId);
    if (!open) return { state: 'closed' };
    if (sale.expiresOn < sale.today) return { state: 'expired', expiresOn: sale.expiresOn };
    return { state: inv.qrBySale(sale.id) ? 'taken' : 'open', expiresOn: sale.expiresOn, maxAttempts: inv.QR_LIMITS.maxAttempts };
}

// Topes por ticket (no por IP), cada uno con su propia cuenta por hora: 'w' = cualquier intento de pedir (generoso: quien se equivoca en un dato puede corregir), 'tot' = totales EQUIVOCADOS (a la fuerza se podría adivinar el total:
// a los 10 fallos se corta la hora de ESE ticket, aunque después llegue el total bueno), 'r' = leer (ver cómo va y bajar: la página consulta cada 15 s mientras espera y eso no debe gastar los intentos de quien tiene que volver a pedir).
const TRIES = new Map();
function bucket(token, kind) {
    const now = Date.now();
    if (TRIES.size > 5000) for (const [k, v] of TRIES) if (v.until < now) TRIES.delete(k);
    const key = `${kind}|${token}`;
    let t = TRIES.get(key);
    if (!t || t.until < now) { t = { n: 0, until: now + 60 * 60 * 1000 }; TRIES.set(key, t); }
    return t;
}
function hit(token, max = 40, kind = 'w') { const t = bucket(token, kind); t.n += 1; return t.n > max; }
const over = (token, max, kind) => bucket(token, kind).n >= max;
const WRONG_TOTAL_MAX = 10;
const noStore = (res) => res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' });
const failJson = (res, code, extra = {}) => res.status(STATUS[code] || 400).json({ code, message: MESSAGES[code] || code, ...extra });
const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});
// El total que escribió la persona contra el del ticket (en centavos); un total mal escrito y uno que no coincide dicen lo mismo
const totalOk = (raw, sale) => { const cents = typeof raw === 'string' || typeof raw === 'number' ? ef.parseAmount(raw) : null; return cents !== null && cents === sale.totalCents; };
// El estado de una solicitud, sin ningún dato fiscal (la clave y el RFC no salen nunca de aquí)
const requestBody = (r, expired) => ({
    state: r.state, attempts: r.attempts, maxAttempts: 3, rejectCode: r.rejectCode, expiresOn: r.expiresOn, requestedAt: r.requestedAt, deliveredAt: r.deliveredAt, filesUntil: r.filesUntil, hasXml: r.hasXml, hasPdf: r.hasPdf,
    canRetry: r.state === 'rejected' && r.attempts < 3 && !expired,
});

// ---------------------------------------------------------------------------
// La página del QR, SIN cuenta
// ---------------------------------------------------------------------------
function registerPublic(app, { rateLimit, endInvoices: inv, saleOf }) {
    const createLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { code: 'QR_RATE', message: MESSAGES.QR_RATE } });
    const readLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'QR_RATE', message: MESSAGES.QR_RATE } });
    const closedFor = (sale) => {
        const info = ticketInfo(inv, sale);
        return info.state === 'closed' ? 'QR_CLOSED' : info.state === 'expired' ? 'QR_EXPIRED' : '';
    };
    // Pedir la factura (la primera vez) o volver a mandar los datos tras un rechazo (con la clave en x-inv-secret)
    app.post('/api/public/ticket/:token/invoice-request', createLimiter, (req, res) => {
        noStore(res);
        const sale = saleOf(req.params.token);
        if (!sale) return failJson(res, 'NOT_FOUND');
        if (hit(req.params.token, 40) || over(req.params.token, WRONG_TOTAL_MAX, 'tot')) return failJson(res, 'QR_RATE');
        const secret = String(req.get('x-inv-secret') || '');
        const closed = closedFor(sale);
        if (closed) return failJson(res, closed);
        const b = body(req);
        if (!totalOk(b.total, sale)) { hit(req.params.token, WRONG_TOTAL_MAX, 'tot'); return failJson(res, 'QR_TOTAL'); }
        const form = inv.qrReadForm(b);
        if (form.code) return failJson(res, form.code, { field: form.field });
        const out = secret ? inv.qrResubmitAnon(sale, secret, form.fields) : inv.qrCreateAnon(sale, form.fields);
        if (out.error) return failJson(res, out.error);
        res.status(secret ? 200 : 201).json({ ...(out.secret ? { secret: out.secret } : {}), ...requestBody(out.request, false) });
    });
    // Cómo va (con la clave de esa solicitud)
    app.get('/api/public/ticket/:token/invoice', readLimiter, (req, res) => {
        noStore(res);
        const sale = saleOf(req.params.token);
        if (!sale || !inv.cryptoReady()) return failJson(res, 'NOT_FOUND');
        if (hit(req.params.token, 300, 'r')) return failJson(res, 'QR_RATE');
        const r = inv.qrAnonStatus(sale, String(req.get('x-inv-secret') || ''));
        if (!r) return failJson(res, 'QR_SECRET');
        res.json(requestBody(r, sale.expiresOn < sale.today));
    });
    // Bajar el XML o el PDF (la clave va en el encabezado: la página lo baja con fetch y lo guarda; jamás en la dirección)
    app.get('/api/public/ticket/:token/invoice/file/:kind', readLimiter, (req, res) => {
        noStore(res);
        const sale = saleOf(req.params.token);
        const kind = req.params.kind === 'xml' ? 'xml' : req.params.kind === 'pdf' ? 'pdf' : '';
        if (!sale || !kind || !inv.cryptoReady()) return failJson(res, 'NOT_FOUND');
        if (hit(req.params.token, 300, 'r')) return failJson(res, 'QR_RATE');
        const r = inv.qrAnonStatus(sale, String(req.get('x-inv-secret') || ''));
        if (!r) return failJson(res, 'QR_SECRET');
        if (r.state !== 'delivered') return failJson(res, 'QR_STATE');
        const f = inv.qrFile(r.id, kind);
        if (!f) return failJson(res, 'QR_FILE_GONE');
        const name = `factura-${String(r.folio || r.id).replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 30)}.${kind}`;
        res.set({ 'Content-Type': kind === 'xml' ? 'application/xml; charset=utf-8' : 'application/pdf', 'Content-Disposition': `attachment; filename="${name}"`, 'X-Content-Type-Options': 'nosniff' });
        res.send(f.data);
    });
    app.use('/api/public/ticket', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (err && err.name === 'FieldCryptoError') return res.status(403).json({ code: 'QR_CLOSED', message: MESSAGES.QR_CLOSED });
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[facturas-qr] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
}

// ---------------------------------------------------------------------------
// La persona con cuenta (Umbral)
// ---------------------------------------------------------------------------
function registerPerson(app, { inv, mid, midWrite, bad, idOf, personId, limiter }) {
    const lookLimiter = limiter(60 * 60 * 1000, 60);
    const claimLimiter = limiter(60 * 60 * 1000, 30);
    const suggestLimiter = limiter(24 * 60 * 60 * 1000, 5);
    const dirLimiter = limiter(60 * 1000, 40);
    const writeQr = [...midWrite, claimLimiter];
    const fail = (res, out) => { const code = out.error; const status = code === 'ENTITY' || code === 'QR_EXPENSE' ? 400 : STATUS[code] || (['ENTITY_ARCHIVED', 'DUPLICATE', 'TOO_MANY_TOTAL', 'TOO_MANY_MONTH'].includes(code) ? 409 : 400); return bad(res, code, status, out.field ? { field: out.field } : {}); };
    const sale = (token) => (lookup ? lookup.saleOf(token) : null);
    const view = (r) => ({ id: r.id, state: r.state, attempts: r.attempts, rejectCode: r.rejectCode, expenseId: r.expenseId, folio: r.folio, expiresOn: r.expiresOn, deliveredAt: r.deliveredAt, filesUntil: r.filesUntil, hasXml: r.hasXml, hasPdf: r.hasPdf, amountCents: r.amountCents });

    // Ver de qué ticket es (por su token) antes de pedir: el comercio, la sucursal, el folio y hasta cuándo se puede
    app.get('/api/public/mi/inv/qr/lookup', ...mid, lookLimiter, (req, res) => {
        const s = sale(String(req.query.token || ''));
        if (!s) return bad(res, 'NOT_FOUND', 404);
        const info = ticketInfo(inv, s);
        const mine = inv.qrBySale(s.id);
        res.set('Cache-Control', 'no-store');
        res.json({ brand: s.brand, branch: s.branch, folio: s.folio, expiresOn: s.expiresOn, state: info.state, maxAttempts: inv.QR_LIMITS.maxAttempts, request: mine && mine.personId === personId(req) ? view(mine) : null, taken: !!mine && mine.personId !== personId(req) });
    });
    // Pedir la factura con mi cuenta: { token, total, entityId, payMethod }. Crea mi gasto «Pedida» con los datos de esa razón social; cuando el comercio entregue, queda «Facturada».
    app.post('/api/public/mi/inv/qr/claim', ...writeQr, (req, res) => {
        const b = body(req);
        const s = sale(typeof b.token === 'string' ? b.token : '');
        if (!s) return bad(res, 'NOT_FOUND', 404);
        if (hit(b.token, 40) || over(b.token, WRONG_TOTAL_MAX, 'tot')) return bad(res, 'QR_RATE', 429);
        if (!totalOk(b.total, s)) { hit(b.token, WRONG_TOTAL_MAX, 'tot'); return bad(res, 'QR_TOTAL', 400); }
        const entityId = idOf(b.entityId);
        if (!entityId) return bad(res, 'ENTITY', 400);
        const payMethod = typeof b.payMethod === 'string' && iv.PAY_METHODS.includes(b.payMethod) ? b.payMethod : 'cash';
        const uid = `qr${require('crypto').randomBytes(12).toString('hex')}`;
        const out = inv.qrClaim(personId(req), { ...s, personToday: inv.todayOf(personId(req)), brand: s.brand || 'Ticket' }, { entityId, payMethod, uid });
        if (out.error) return fail(res, out);
        res.status(201).json({ request: view(out.request), expenseId: out.expense ? out.expense.id : out.request.expenseId });
    });
    // Mis solicitudes por QR (sin datos fiscales)
    app.get('/api/public/mi/inv/qr/mine', ...mid, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json({ requests: inv.qrMine(personId(req)).map(view) });
    });
    // Bajar lo que entregó el comercio (por si el gasto no pudo archivarlo): solo el dueño de esa solicitud
    app.get('/api/public/mi/inv/qr/:id/file/:kind', ...mid, (req, res) => {
        const kind = req.params.kind === 'xml' ? 'xml' : req.params.kind === 'pdf' ? 'pdf' : '';
        const r = kind ? inv.qrMineGet(personId(req), idOf(req.params.id)) : null;
        if (!r) return bad(res, 'NOT_FOUND', 404);
        if (r.state !== 'delivered') return bad(res, 'QR_STATE', 409);
        const f = inv.qrFile(r.id, kind);
        if (!f) return bad(res, 'QR_FILE_GONE', 410);
        const name = `factura-${String(r.folio || r.id).replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 30)}.${kind}`;
        res.set({ 'Content-Type': kind === 'xml' ? 'application/xml; charset=utf-8' : 'application/pdf', 'Content-Disposition': `attachment; filename="${name}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(f.data);
    });
    // El directorio: los comercios con SGN que eligieron aparecer y los que SGN ya revisó. Solo datos públicos del comercio.
    app.get('/api/public/mi/inv/qr/directory', ...mid, dirLimiter, (req, res) => {
        const key = iv.merchantKey(String(req.query.q || '').slice(0, 80));
        res.set('Cache-Control', 'no-store');
        if (key.length < 2) return res.json({ items: [] });
        const items = [];
        const seen = new Set();
        if (lookup) {
            for (const clientId of inv.qrListedClientIds()) {
                const name = lookup.brandOf(clientId);
                const k = iv.merchantKey(name);
                if (k && k.includes(key) && !seen.has(k)) { seen.add(k); items.push({ kind: 'sgn', name }); }
                if (items.length >= inv.QR_LIMITS.searchMax) break;
            }
        }
        for (const e of inv.qrDirSearch(req.query.q)) {
            const k = iv.merchantKey(e.name);
            if (seen.has(k) || items.length >= inv.QR_LIMITS.searchMax) continue;
            seen.add(k); items.push({ kind: 'curated', name: e.name, url: e.url, windowKind: e.windowKind, windowDays: e.windowDays });
        }
        res.json({ items });
    });
    // Proponer un comercio: { name, url? }. Solo eso; queda por revisar y no queda ligado a nadie. Siempre contesta lo mismo (no dice si ya existía).
    app.post('/api/public/mi/inv/qr/directory/suggest', ...midWrite, suggestLimiter, (req, res) => {
        const b = body(req);
        const out = inv.qrDirSuggest(b.name, b.url);
        if (out.error) return bad(res, out.error, out.error === 'QR_DIR_FULL' ? 409 : 400);
        res.status(201).json({ ok: true });
    });
}

module.exports = { registerPublic, registerPerson, makeSaleLookup, brandOfClient, configure, ticketInfo, MESSAGES, TOKEN_RE };
