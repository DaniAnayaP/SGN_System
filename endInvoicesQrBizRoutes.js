'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 4 («Comercios con SGN»): las rutas del COMERCIO (/api/business/inv-qr/*) de la pantalla «Facturas de tickets» (Cadena de Suministro › Punto Venta › Gestión).
// server.js las registra con UNA llamada. Las rutas de la persona y del QR del ticket viven en endInvoicesQrRoutes.js, el interruptor global y el directorio de SGN en endInvoicesAdmin.js; toda la lógica en endInvoicesQrDb.js.
//
//   · Con sesión del sistema (requireAuth) y la hoja de la pantalla en el árbol (requireScreenRead; la administración del cliente entra siempre); cada botón (activar, ver datos, subir la factura, rechazar, liberar) pide SU hoja y el servidor
//     la revisa aunque la pantalla ya la enseñe bloqueada.
//   · Con el interruptor global de SGN apagado la pantalla contesta 403 QR_OFF y sin la llave de cifrado de Facturas 503: jamás se abre un dato sin ella. APAGAR (salir) siempre se puede.
//   · El comercio ve y toca SOLO lo suyo (su cliente y su carril: prueba o real). Los datos para facturar de cada solicitud (RFC, nombre, CP, régimen, uso, correo) salen SOLO al pedirlos con su botón, y cada consulta queda en el historial de la tabla;
//     a los 30 días de entregada, rechazada o vencida la solicitud, SGN los borra. SGN no emite facturas ni valida nada ante el SAT: el comercio emite con su facturador y aquí solo entrega el XML y el PDF. [POR CONFIRMAR con abogado/contador]
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');

const TABLE = 'ec-inv-qr-requests';
const SCREEN = { area: 'Punto Venta', modulo: 'Cadena de Suministro', pantalla: 'Facturas de tickets' };
const MESSAGES = {
    QR_OFF: 'El servicio «Facturas de tickets» todavía no está abierto.', INV_KEY_MISSING: 'Facturas todavía no está listo en el servidor.', INV_KEY_BAD: 'Facturas todavía no está listo en el servidor.',
    FORBIDDEN: 'No tienes permiso para esto.', NOT_FOUND: 'Eso ya no existe.', QR_ENABLED: 'Elige si queda activado o apagado.', QR_LISTED: 'Elige si apareces o no en el directorio.', QR_NOTHING: 'No hay nada que cambiar.',
    QR_STATE: 'Esa solicitud ya no está pendiente.', QR_PURGED: 'Los datos de esta solicitud ya se borraron (pasaron 30 días).', QR_XML: 'Sube el XML de la factura (CFDI 4.0).', QR_PDF: 'El PDF no es válido o pesa demasiado.',
    QR_MISMATCH: 'La factura no coincide con lo que pidió la persona.', QR_UUID_USED: 'Ese UUID ya está en otra factura de tu comercio.', QR_REJECT_CODE: 'Elige el motivo del rechazo.', QR_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
    COST_CENTER_REQUIRED: 'Primero crea un centro de costos completo en Nuestros Centros Costos: toda operación va ligada a uno.',
};
const REJECT_TEXT = { data: 'datos fiscales incorrectos', not_found: 'ticket no encontrado', total: 'el total no coincide', other: 'otro motivo' }; // lo que queda en el historial (en el idioma de la base)
const STATUS = { QR_OFF: 403, FORBIDDEN: 403, NOT_FOUND: 404, QR_STATE: 409, QR_PURGED: 410, QR_MISMATCH: 422, QR_RATE: 429, COST_CENTER_REQUIRED: 409, INV_KEY_MISSING: 503, INV_KEY_BAD: 503 };
const fail = (res, code, status, extra = {}) => res.status(status || STATUS[code] || 400).json({ code, message: MESSAGES[code] || code, ...extra });
const FIELD = { enabled: 'main.invQrFldEnabled', listed: 'main.invQrFldListed', data: 'main.invQrFldData', deliver: 'main.invQrFldDeliver', reject: 'main.invQrFldReject', release: 'main.invQrFldRelease' };

module.exports = function registerEndInvoicesQrBizRoutes(app, deps) {
    const { requireAuth, requireScreenRead, rateLimit, endInvoices: inv, getUserEffectiveGrants, canCreateColumn, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel, hasCompleteCostCenter } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 200, standardHeaders: true, legacyHeaders: false, message: { code: 'QR_RATE', message: MESSAGES.QR_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const guard = requireScreenRead([TABLE]);
    const lane = (req) => !!req.user.isTestAccount;
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };

    function abilities(req) {
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const btn = (col) => admin || canCreateColumn(grants, TABLE, col);
        return { canSwitch: btn('colInvQrSwitchAuth'), canData: btn('colInvQrDataAuth'), canDeliver: btn('colInvQrDeliverAuth'), canReject: btn('colInvQrRejectAuth'), canRelease: btn('colInvQrReleaseAuth') };
    }
    // null si ya se contestó el error. need = el botón que se exige (además de ver la pantalla). open = la acción necesita el servicio abierto y la llave (apagar no la necesita)
    function gate(req, res, need, open = true) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (need && !ab[need]) { fail(res, 'FORBIDDEN'); return null; }
        if (open) {
            if (!inv.qrGlobalOn()) { fail(res, 'QR_OFF'); return null; }
            if (!inv.cryptoReady()) { fail(res, inv.cryptoState() === 'bad' ? 'INV_KEY_BAD' : 'INV_KEY_MISSING'); return null; }
            // Toda operación va ligada a un centro de costos: sin uno COMPLETO no se guarda nada en esta pantalla de operación (ver la pantalla: data-requires-site). Ver el listado sí; apagar siempre se puede.
            if (req.method !== 'GET' && hasCompleteCostCenter && !hasCompleteCostCenter(req.user.clientId, req.user.isTestAccount)) { fail(res, 'COST_CENTER_REQUIRED'); return null; }
        }
        return ab;
    }
    const logChange = (req, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey: TABLE, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue, changedBy: changedByLabel(req),
    });
    const rowOf = (req, r) => ({
        id: r.id, saleId: r.saleId, folio: r.folio, soldAt: r.soldAt, amountCents: r.amountCents, expiresOn: r.expiresOn, state: r.state, attempts: r.attempts, via: r.anonymous ? 'qr' : 'account',
        rfcKind: r.rfcKind, rfcTail: r.rfcTail, rejectCode: r.rejectCode, requestedAt: r.requestedAt, deliveredAt: r.deliveredAt, hasData: r.hasData, hasXml: r.hasXml, hasPdf: r.hasPdf, purgeAfter: r.purgeAfter,
        ...getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, centroCostos: r.centerCode || '', createdAt: r.soldAt }),
    });
    function overview(req, ab) {
        const clientId = req.user.clientId;
        const cfg = inv.qrCfg(clientId) || { enabled: false, listed: false };
        const rows = inv.qrList(clientId, lane(req));
        return { abilities: ab, globalOn: inv.qrGlobalOn(), cfg: { enabled: cfg.enabled, listed: cfg.listed }, rows: rows.map((r) => rowOf(req, r)), total: inv.qrCount(clientId, lane(req)), limits: { maxAttempts: inv.QR_LIMITS.maxAttempts, dataDays: inv.QR_LIMITS.dataDays, filesDays: inv.QR_LIMITS.filesDays, xmlBytes: iv.XML_MAX_BYTES, pdfBytes: iv.PDF_MAX_BYTES }, rejectCodes: inv.QR_REJECT_CODES };
    }
    // La solicitud debe ser de ESTE comercio y de este carril (prueba o real); si no, 404 como si no existiera
    const own = (req, id) => { const r = inv.qrGet(req.user.clientId, id); return r && r.isTest === lane(req) ? r : null; };

    app.get('/api/business/inv-qr/overview', requireAuth, guard, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        inv.qrPurge();
        noStore(res);
        res.json(overview(req, ab));
    });
    // Activar o apagar «Facturar por QR» y aparecer o no en el directorio: { enabled?, listed? }. Apagar siempre se puede.
    app.put('/api/business/inv-qr/settings', requireAuth, guard, writeLimiter, (req, res) => {
        const read = inv.qrReadCfg(req.body);
        if (read.code) return fail(res, read.code);
        const f = read.fields;
        if (!Object.keys(f).length) return fail(res, 'QR_NOTHING');
        const turningOn = f.enabled === true || f.listed === true;
        const ab = gate(req, res, 'canSwitch', turningOn);
        if (!ab) return;
        const { before, cfg } = inv.qrSetCfg(req.user.clientId, f, changedByLabel(req));
        const yn = (v) => (v ? 'Activado' : 'Apagado');
        if (before.enabled !== cfg.enabled) logChange(req, 0, clientName(req.user.clientId), 'update', FIELD.enabled, yn(before.enabled), yn(cfg.enabled));
        if (before.listed !== cfg.listed) logChange(req, 0, clientName(req.user.clientId), 'update', FIELD.listed, before.listed ? 'Aparece' : 'No aparece', cfg.listed ? 'Aparece' : 'No aparece');
        noStore(res);
        res.json(overview(req, ab));
    });
    // Los datos para facturar de UNA solicitud (abre lo cifrado); cada consulta queda en el historial
    app.post('/api/business/inv-qr/requests/:id/data', requireAuth, guard, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canData');
        if (!ab) return;
        const r = own(req, idOf(req.params.id));
        if (!r) return fail(res, 'NOT_FOUND');
        const data = inv.qrData(req.user.clientId, r.id);
        if (!data || data.purged) return fail(res, 'QR_PURGED');
        logChange(req, r.id, r.folio, 'update', FIELD.data, '', 'Consultó los datos');
        noStore(res);
        res.json({ data: { rfc: data.rfc, name: data.name, zip: data.zip, regime: data.regime, use: data.use, email: data.email, amountCents: data.amountCents }, folio: r.folio });
    });
    // Entregar la factura: { xml: texto, pdf?: base64 }. Se revisa contra lo que pidió la persona; si no coincide NO se guarda nada y se dicen las razones.
    app.post('/api/business/inv-qr/requests/:id/deliver', requireAuth, guard, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canDeliver');
        if (!ab) return;
        const r = own(req, idOf(req.params.id));
        if (!r) return fail(res, 'NOT_FOUND');
        const b = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
        const xml = iv.xmlFromText(b.xml);
        if (!xml) return fail(res, 'QR_XML');
        const read = iv.readCfdi(xml);
        if (!read.cfdi) return fail(res, 'QR_XML', 400, { reason: read.code || '' });
        let pdf = null;
        if (b.pdf !== undefined && b.pdf !== null && b.pdf !== '') { const p = iv.readPdf(b.pdf); if (p.code) return fail(res, 'QR_PDF', 400, { reason: p.code }); pdf = p.buf; }
        const out = inv.qrDeliver(req.user.clientId, r.id, { xml, pdf, cfdi: read.cfdi }, changedByLabel(req));
        if (out.error) return fail(res, out.error, undefined, out.problems ? { problems: out.problems } : {});
        logChange(req, r.id, r.folio, 'update', FIELD.deliver, 'Pendiente', 'Entregada');
        noStore(res);
        res.json({ ...overview(req, ab), linked: out.linked || '' });
    });
    // Rechazar con un motivo de la lista: { code }
    app.post('/api/business/inv-qr/requests/:id/reject', requireAuth, guard, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canReject');
        if (!ab) return;
        const r = own(req, idOf(req.params.id));
        if (!r) return fail(res, 'NOT_FOUND');
        const code = req.body && typeof req.body.code === 'string' ? req.body.code : '';
        const out = inv.qrReject(req.user.clientId, r.id, code, changedByLabel(req));
        if (out.error) return fail(res, out.error);
        logChange(req, r.id, r.folio, 'update', FIELD.reject, 'Pendiente', `Rechazada (${REJECT_TEXT[code] || code})`);
        noStore(res);
        res.json(overview(req, ab));
    });
    // «Liberar»: quita la solicitud para que ese ticket pueda pedirse otra vez
    app.post('/api/business/inv-qr/requests/:id/release', requireAuth, guard, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canRelease');
        if (!ab) return;
        const r = own(req, idOf(req.params.id));
        if (!r) return fail(res, 'NOT_FOUND');
        const out = inv.qrRelease(req.user.clientId, r.id);
        if (out.error) return fail(res, out.error);
        logChange(req, r.id, r.folio, 'update', FIELD.release, r.state, 'Liberada');
        noStore(res);
        res.json(overview(req, ab));
    });

    app.use('/api/business/inv-qr', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (err && err.name === 'FieldCryptoError') return res.status(503).json({ code: 'INV_KEY_BAD' });
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[facturas-qr] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE };
};
