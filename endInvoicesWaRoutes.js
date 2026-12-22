'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 6 (pedir la factura POR WHATSAPP al comercio): las rutas de la persona /api/public/mi/inv/wa/*. endInvoicesRoutes.js las registra con UNA llamada y le pasa
// sus ayudantes (sesión de persona, límites). Toda la lógica vive en endInvoicesWaDb.js; el mensaje saldría por endMsgAdapter.js (HOY no hay proveedor).
//   · DOS partes, con puertas distintas:
//       A) «ABRIR WHATSAPP CON EL MENSAJE LISTO» (/manual, /manual/done): NO manda nada; SGN solo redacta el mensaje y la dirección wa.me. Va con Facturas (la puerta global de Facturas ya la cierra) y no depende de ningún
//          proveedor ni interruptor. Va por POST para que el número y el texto NUNCA viajen en una dirección (URL).
//       B) «QUE SGN SE LO MANDE» (/consent, /expenses/:id/request): contesta 503 MSG_OFF mientras no esté disponible (sin proveedor de mensajes, sin correo de soporte, sin textos revisados o con un interruptor cerrado).
//   · Todo es de la PERSONA y filtra por SU id: el gasto de otra persona contesta 404 igual que uno que no existe.
//   · LEER (estado) siempre contesta 200 con «available» y «reason»: la app explica «apagado» sin tratarlo como error.
//   · LO QUE PROTEGE a la persona (quitar su consentimiento, cancelar los recordatorios) funciona SIEMPRE, aunque lo de SGN esté apagado.
//   · Los errores salen como códigos; la página los escribe en su idioma. Jamás se devuelve un número completo (solo enmascarado) ni el texto de un error del proveedor.
// ---------------------------------------------------------------------------
const { isAddress } = require('./endMailAdapter');
const { normalizePhone } = require('./endMsgAdapter');

module.exports = function registerEndInvoicesWaRoutes(app, { inv, mid, midWrite, bad, idOf, personId, limiter }) {
    const waLimiter = limiter(60 * 60 * 1000, 30);   // lo que manda o autoriza SGN (pedir, dar el consentimiento): 30 por hora y por persona
    const manualLimiter = limiter(60 * 60 * 1000, 60); // preparar el mensaje y anotar «ya lo mandé» (no mandan nada: solo redactan y anotan): 60 por hora y por persona
    const writeWa = [...midWrite, waLimiter];
    const writeManual = [...midWrite, manualLimiter];
    const STATUS = { NOT_FOUND: 404, NOT_ACTIVE: 409, STATE: 409, INCOMPLETE: 409, EXPIRED: 409, NO_CONSENT: 409, ALREADY_ACTIVE: 409, TOO_MANY_REQUESTS: 409, ENTITY_ARCHIVED: 409, CONSENT_VERSION: 409, MSG_CAP_PERSON: 429, MSG_CAP_GLOBAL: 429, MSG_OFF: 503 };
    const fail = (res, out) => bad(res, out.error, STATUS[out.error] || 400, out.reason ? { reason: out.reason } : {});
    // Puerta de lo que manda o autoriza SGN por WhatsApp
    const waGate = (req, res, next) => { const av = inv.waAvailability(); return av.available ? next() : bad(res, 'MSG_OFF', 503, { reason: av.reason }); };
    const text = (v) => (typeof v === 'string' ? v.trim() : '');
    const lang = (b) => (b.lang === 'en' ? 'en' : 'es');
    const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});

    app.get('/api/public/mi/inv/wa/status', ...mid, (req, res) => res.json(inv.waStatus(personId(req))));

    // El estado de un gasto: lo que ve la persona para abrir WhatsApp ella misma (manual) y lo de SGN (auto)
    app.get('/api/public/mi/inv/wa/expenses/:id', ...mid, (req, res) => {
        const out = inv.waExpenseState(personId(req), idOf(req.params.id));
        if (!out) return bad(res, 'NOT_FOUND', 404);
        res.json({ wa: out });
    });

    // A) El mensaje listo para abrir WhatsApp: { phone, lang, kind: 'request'|'reminder' } → { phone, kind, lang, text, url }. No cambia nada del gasto.
    app.post('/api/public/mi/inv/wa/expenses/:id/manual', ...writeManual, (req, res) => {
        const b = body(req);
        if (!normalizePhone(b.phone)) return bad(res, 'WA_TO');
        const out = inv.waManualPrepare(personId(req), idOf(req.params.id), { phone: b.phone, lang: lang(b), kind: b.kind === 'reminder' ? 'reminder' : 'request' });
        if (out.error) return fail(res, out);
        res.json({ phone: out.phone, kind: out.kind, lang: out.lang, text: out.text, url: out.url });
    });
    // A) «Ya lo mandé»: el gasto pasa a «Pedida» y queda una línea en su historial. Con saveNumber:true, el número se guarda en «Negocios».
    app.post('/api/public/mi/inv/wa/expenses/:id/manual/done', ...writeManual, (req, res) => {
        const b = body(req);
        if (b.saveNumber === true && !normalizePhone(b.phone)) return bad(res, 'WA_TO');
        const out = inv.waManualDone(personId(req), idOf(req.params.id), { kind: b.kind === 'reminder' ? 'reminder' : 'request', saveNumber: b.saveNumber === true, phone: b.phone });
        if (out.error) return fail(res, out);
        res.json({ saved: out.saved || '', expense: inv.getExpense(personId(req), idOf(req.params.id)), wa: inv.waExpenseState(personId(req), idOf(req.params.id)) });
    });

    // B) El consentimiento EXPRESO para que SGN mande mensajes en nombre de la persona con los datos de UNA razón social
    app.post('/api/public/mi/inv/wa/consent', ...writeWa, waGate, (req, res) => {
        const b = body(req);
        if (b.accept !== true) return bad(res, 'ACCEPT');
        const out = inv.waGrantConsent(personId(req), idOf(b.entityId), text(b.version));
        if (out.error) return fail(res, out);
        res.json({ consent: { entityId: out.consent.entityId, version: out.consent.version, grantedAt: out.consent.grantedAt } });
    });
    // Quitarlo: se detienen sus solicitudes activas y los recordatorios. Siempre se puede.
    app.delete('/api/public/mi/inv/wa/consent/:entityId', ...midWrite, (req, res) => {
        const entityId = idOf(req.params.entityId);
        if (!inv.getEntity(personId(req), entityId)) return bad(res, 'NOT_FOUND', 404);
        const out = inv.waRevokeConsent(personId(req), entityId);
        res.json({ ok: true, stopped: out.stopped });
    });

    // B) Pedir la factura por WhatsApp (SGN lo manda): el WhatsApp del comercio, el correo donde la persona quiere recibirla y el idioma
    app.post('/api/public/mi/inv/wa/expenses/:id/request', ...writeWa, waGate, (req, res) => {
        const b = body(req);
        const toPhone = normalizePhone(b.toPhone);
        const replyEmail = text(b.replyEmail);
        if (!toPhone) return bad(res, 'WA_TO');
        if (!isAddress(replyEmail)) return bad(res, 'MAIL_REPLY');
        const out = inv.waCreateRequest(personId(req), idOf(req.params.id), { toPhone, replyEmail, lang: lang(b) });
        if (out.error) return fail(res, out);
        inv.waKick(); // se manda en seguida; si el proveedor falla, la cola reintenta sola
        res.status(201).json({ wa: inv.waExpenseState(personId(req), idOf(req.params.id)) });
    });
    // B) Dejar de insistir: cancela la solicitud y sus recordatorios (lo que ya salió no se puede recoger)
    app.post('/api/public/mi/inv/wa/expenses/:id/cancel', ...midWrite, (req, res) => {
        const out = inv.waCancelRequest(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ wa: inv.waExpenseState(personId(req), idOf(req.params.id)) });
    });
};
