'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 3 (pedir la factura POR CORREO al comercio; APAGADO por omisión): las rutas de la persona /api/public/mi/inv/mail/*. endInvoicesRoutes.js las registra con UNA llamada
// y le pasa sus ayudantes (sesión de persona, puerta del interruptor global de Facturas, límites). Toda la lógica vive en endInvoicesMailDb.js; el correo sale por endMailAdapter.js.
//   · Todo es de la PERSONA y filtra por SU id: el gasto de otra persona contesta 404 igual que uno que no existe.
//   · LEER (estado, qué falta) siempre contesta 200 con «available» y «reason»: así la app explica «apagado» sin tratarlo como error.
//   · LO QUE MANDA O AUTORIZA un correo (dar el consentimiento, pedir) contesta 503 MAIL_OFF mientras el correo no esté disponible (sin proveedor, sin textos revisados o con un interruptor cerrado).
//   · LO QUE PROTEGE a la persona (quitar su consentimiento, cancelar los recordatorios) funciona SIEMPRE, aunque el correo esté apagado.
//   · El consentimiento es EXPRESO, por razón social y con la versión del texto: sin él, pedir contesta 409 NO_CONSENT.
//   · Los errores salen como códigos; la página los escribe en su idioma. Jamás se devuelve un correo completo (solo enmascarado) ni el texto de un error del servidor de correo.
//   · Los datos que llegan en la URL no llevan nada personal: pedir y dar el consentimiento van por POST.
// ---------------------------------------------------------------------------
const { isAddress } = require('./endMailAdapter');

module.exports = function registerEndInvoicesMailRoutes(app, { inv, mid, midWrite, bad, idOf, personId, limiter }) {
    const mailLimiter = limiter(60 * 60 * 1000, 30);   // pedir un correo o dar el consentimiento: 30 por hora y por persona
    const writeMail = [...midWrite, mailLimiter];
    const STATUS = { NOT_FOUND: 404, NOT_ACTIVE: 409, STATE: 409, INCOMPLETE: 409, EXPIRED: 409, NO_CONSENT: 409, ALREADY_ACTIVE: 409, TOO_MANY_REQUESTS: 409, ENTITY_ARCHIVED: 409, CONSENT_VERSION: 409, MAIL_CAP_PERSON: 429, MAIL_CAP_GLOBAL: 429, MAIL_OFF: 503 };
    const fail = (res, out) => bad(res, out.error, STATUS[out.error] || 400, out.reason ? { reason: out.reason } : {});
    // Puerta de lo que manda o autoriza un correo
    const mailGate = (req, res, next) => { const av = inv.mailAvailability(); return av.available ? next() : bad(res, 'MAIL_OFF', 503, { reason: av.reason }); };
    const text = (v) => (typeof v === 'string' ? v.trim() : '');

    app.get('/api/public/mi/inv/mail/status', ...mid, (req, res) => res.json(inv.mailStatus(personId(req))));

    // El estado de un gasto: qué botón y qué explicación enseñar (apagado, sin consentimiento, enviado, recordatorio programado…)
    app.get('/api/public/mi/inv/mail/expenses/:id', ...mid, (req, res) => {
        const out = inv.mailExpenseState(personId(req), idOf(req.params.id));
        if (!out) return bad(res, 'NOT_FOUND', 404);
        res.json({ mail: out });
    });

    // El consentimiento EXPRESO para mandar correos en nombre de la persona con los datos de UNA razón social
    app.post('/api/public/mi/inv/mail/consent', ...writeMail, mailGate, (req, res) => {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        if (b.accept !== true) return bad(res, 'ACCEPT');
        const out = inv.mailGrantConsent(personId(req), idOf(b.entityId), text(b.version));
        if (out.error) return fail(res, out);
        res.json({ consent: { entityId: out.consent.entityId, version: out.consent.version, grantedAt: out.consent.grantedAt } });
    });
    // Quitarlo: se detienen sus solicitudes activas y los recordatorios. Siempre se puede.
    app.delete('/api/public/mi/inv/mail/consent/:entityId', ...midWrite, (req, res) => {
        const entityId = idOf(req.params.entityId);
        if (!inv.getEntity(personId(req), entityId)) return bad(res, 'NOT_FOUND', 404);
        const out = inv.mailRevokeConsent(personId(req), entityId);
        res.json({ ok: true, stopped: out.stopped });
    });

    // Pedir la factura por correo: el correo del comercio, el correo donde la persona quiere recibirla y el idioma del mensaje
    app.post('/api/public/mi/inv/mail/expenses/:id/request', ...writeMail, mailGate, (req, res) => {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const toEmail = text(b.toEmail); const replyEmail = text(b.replyEmail);
        if (!isAddress(toEmail)) return bad(res, 'MAIL_TO');
        if (!isAddress(replyEmail)) return bad(res, 'MAIL_REPLY');
        const out = inv.mailCreateRequest(personId(req), idOf(req.params.id), { toEmail, replyEmail, lang: b.lang === 'en' ? 'en' : 'es' });
        if (out.error) return fail(res, out);
        inv.mailKick(); // se manda en seguida; si el servidor de correo falla, la cola reintenta sola
        res.status(201).json({ mail: inv.mailExpenseState(personId(req), idOf(req.params.id)) });
    });
    // Dejar de insistir: cancela la solicitud y sus recordatorios (lo que ya salió no se puede recoger)
    app.post('/api/public/mi/inv/mail/expenses/:id/cancel', ...midWrite, (req, res) => {
        const out = inv.mailCancelRequest(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ mail: inv.mailExpenseState(personId(req), idOf(req.params.id)) });
    });
};
