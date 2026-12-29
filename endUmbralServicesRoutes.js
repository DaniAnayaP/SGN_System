'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · «Probar mes de prueba» y «Contratar» (App 2): las rutas de la PERSONA (Bearer de persona, igual que el resto de /api/public/mi/*). La parte del equipo de SGN (la pantalla Web «Cobro del servicio») vive en el
// mismo archivo, más abajo, y solo la ve quien tenga la hoja `saas-charge-<servicio>` del árbol de Equipo SaaS. Las reglas, las tablas y la puerta (`can`) están en endUmbralServicesDb.js; léelo primero.
//
//   GET  /api/public/mi/umbral                    →  { services:[{ service, ready, planName, priceCents, currency, trialDays, howToPay, state, access, daysLeft, until, requested, trialUsed }] }
//   POST /api/public/mi/umbral/:service/trial     →  empieza el mes de prueba (UNA sola vez; repetir no la reinicia: already:true)
//   POST /api/public/mi/umbral/:service/request   →  «Contratar»: crea una SOLICITUD que el equipo de SGN confirma a mano (repetir no duplica). NO cobra nada.
//   GET  /api/public/mi/umbral/:service/payment   →  { payment: { defined, account:{bank,holder,clabe,clabeText}|null, concept, requestId, requestedAt, proof:{status,uploadedAt}|null, note, keepDays }, service }: la cuenta de depósito (solo si el equipo ya
//                                                    la capturó completa) y el concepto de SU solicitud (UMBRAL + servicio + número). SGN no cobra: la persona paga por su banco.
//   PUT  /api/public/mi/umbral/:service/proof     →  { image: 'data:image/…;base64,…' } sube (o cambia) el comprobante de su solicitud: el servidor revisa que sea una imagen de verdad (hasta 5 MB), la reduce y la guarda en JPEG
//                                                    sin los datos ocultos de la cámara. Con una solicitud rechazada la vuelve a abrir. 409 NO_REQUEST / ACCOUNT_UNDEFINED; 400 PROOF.
//   GET  /api/public/mi/umbral/:service/proof     →  { image } su propio comprobante (nadie más lo ve aparte del equipo que confirma pagos en la Web)
//
//   GET    /api/public/mi/umbral/:service/contact →  { contact:{ state:'none'|'requested'|'contacted'|'withdrawn', requestedAt, pref, contactedAt, email }, service }: «Que me contacten» (Daniel, 2026-12-16): SU solicitud de que SGN la contacte por este servicio.
//   POST   /api/public/mi/umbral/:service/contact →  { consent:true, pref?:'morning'|'afternoon'|'night', email? } deja a SGN su nombre y celular (ya están en su cuenta) como PROSPECTO. Sin consent:true → 400 CONSENT. Repetir actualiza lo que escribió.
//   DELETE /api/public/mi/umbral/:service/contact →  retira su solicitud: SGN deja de contactarla y se borran su correo y su horario.
//   Solo los servicios listos (no Conecta ni GPS) y nada de esto cuesta ni compromete. SGN solo contacta a quien lo pidió, lo aceptó y no lo retiró (endUmbralProspectsDb.js).
//
// SGN jamás guarda tarjetas ni mueve dinero aquí: solo lleva el registro de quién probó o pidió contratar y cuándo. Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const us = require('./endUmbralServicesDb');
const ec = require('./endCustomers');

const STATUS_OF = { NOT_FOUND: 404, NOT_READY: 409, CLOSED: 403, ALREADY_OPEN: 409, ALREADY_CONTRACTED: 409, NO_REQUEST: 409, ACCOUNT_UNDEFINED: 409, PROOF: 400, CONSENT: 400, PREF: 400, EMAIL: 400 };
const PROOF_SIDE = 1600; // la imagen se reduce a este lado máximo (un comprobante se lee bien, y pesa poco)

module.exports = function registerEndUmbralServicesRoutes(app, deps) {
    const { rateLimit, endUmbral: store, endUmbralProspects: prospects, endProofReview: reviewer, withPerson, secure, pageLimiter, extraSummary } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const proofLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `pp${req.mi.person.id}` });
    const bad = (res, code, extra = {}) => res.status(STATUS_OF[code] || 400).json({ code, ...extra });

    // El estado de UN servicio para UNA persona, chico (solo lo que pinta la ficha): sin precio ni textos de SGN
    const summaryOf = (a) => ({
        ready: a.ready, access: a.access, state: a.state, daysLeft: a.trialDaysLeft, until: a.contractedUntil, requested: a.requested, trialUsed: a.trialUsed, trialDays: a.trialDays, gift: !!a.gift,
        proof: a.proofStatus || '', note: a.decisionNote || '', // «proof»: pending, confirmed, rejected o '' (aún no sube comprobante); «note»: el motivo con que el equipo rechazó el pago
    });
    // «contact»: el estado de SU solicitud de que SGN la contacte (sin correo; el correo solo lo ve en su hoja de contacto)
    const contactOf = (person, svc) => { if (!prospects) return { state: 'none', requestedAt: '', pref: '', contactedAt: '' }; const c = prospects.contactFor(person.id, svc); return { state: c.state, requestedAt: c.requestedAt, pref: c.pref, contactedAt: c.contactedAt }; };
    // `extraSummary(person)`: gancho para sumar al resumen un servicio que NO pase por prueba ni contrato (hoy ninguno: Consejos ya es un servicio como los demás, desde 2026-12-21)
    const meSummary = (person) => ({ ...Object.fromEntries(us.SERVICES.map((svc) => [svc, { ...summaryOf(store.accessFor(person.id, svc)), contact: contactOf(person, svc) }])), ...(extraSummary ? extraSummary(person) : {}) });
    // El servicio con la hoja de cobro (plan, precio, días, «cómo se paga») y el estado de ESTA persona
    const fullOf = (person, svc) => {
        const set = store.getSettings(svc); const a = store.accessFor(person.id, svc);
        return { service: svc, planName: set.planName, priceCents: set.priceCents, currency: set.currency, howToPay: set.howToPay, ...summaryOf(a), trialDays: set.trialDays, contact: contactOf(person, svc) };
    };

    app.get('/api/public/mi/umbral', pageLimiter, secure, withPerson, (req, res) => res.json({ services: us.SERVICES.map((svc) => fullOf(req.mi.person, svc)) }));

    const act = (name) => (req, res) => {
        const svc = String(req.params.service || '');
        if (!store.isService(svc)) return bad(res, 'NOT_FOUND');
        const out = name === 'trial' ? store.startTrial(req.mi.person.id, svc) : store.requestContract(req.mi.person.id, svc);
        if (out.error) return bad(res, out.error);
        res.status(out.already ? 200 : 201).json({ ok: true, already: !!out.already, service: fullOf(req.mi.person, svc), umbral: meSummary(req.mi.person) });
    };
    app.post('/api/public/mi/umbral/:service/trial', pageLimiter, secure, withPerson, writeLimiter, act('trial'));
    app.post('/api/public/mi/umbral/:service/request', pageLimiter, secure, withPerson, writeLimiter, act('request'));

    // ---- «Que me contacten» (Daniel, 2026-12-16): la persona deja sus datos a SGN como prospecto, con su permiso; puede retirarlos cuando quiera ----
    const contactLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `pc${req.mi.person.id}` });
    const contactBody = (person, svc) => ({ contact: prospects.contactFor(person.id, svc), service: fullOf(person, svc), umbral: meSummary(person) });
    app.get('/api/public/mi/umbral/:service/contact', pageLimiter, secure, withPerson, (req, res) => {
        const svc = String(req.params.service || '');
        if (!prospects || !store.isService(svc)) return bad(res, 'NOT_FOUND');
        res.set('Cache-Control', 'no-store');
        return res.json(contactBody(req.mi.person, svc));
    });
    app.post('/api/public/mi/umbral/:service/contact', pageLimiter, secure, withPerson, contactLimiter, (req, res) => {
        const svc = String(req.params.service || '');
        if (!prospects || !store.isService(svc)) return bad(res, 'NOT_FOUND');
        const out = prospects.requestContact(req.mi.person.id, svc, req.body);
        if (out.error) return bad(res, out.error);
        res.set('Cache-Control', 'no-store');
        return res.status(201).json({ ok: true, ...contactBody(req.mi.person, svc) });
    });
    app.delete('/api/public/mi/umbral/:service/contact', pageLimiter, secure, withPerson, contactLimiter, (req, res) => {
        const svc = String(req.params.service || '');
        if (!prospects || !store.isService(svc)) return bad(res, 'NOT_FOUND');
        const out = prospects.withdrawContact(req.mi.person.id, svc);
        if (out.error) return bad(res, out.error);
        res.set('Cache-Control', 'no-store');
        return res.json({ ok: true, already: !!out.already, ...contactBody(req.mi.person, svc) });
    });

    // ---- pago por transferencia: la cuenta, el concepto y el comprobante ----
    const serviceOf = (req, res) => { const svc = String(req.params.service || ''); if (!store.isService(svc)) { bad(res, 'NOT_FOUND'); return null; } return svc; };
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    app.get('/api/public/mi/umbral/:service/payment', pageLimiter, secure, withPerson, (req, res) => {
        const svc = serviceOf(req, res); if (!svc) return undefined;
        noStore(res);
        return res.json({ payment: store.paymentFor(req.mi.person.id, svc), service: fullOf(req.mi.person, svc) });
    });
    app.put('/api/public/mi/umbral/:service/proof', pageLimiter, secure, withPerson, proofLimiter, async (req, res) => {
        const svc = serviceOf(req, res); if (!svc) return undefined;
        const raw = (req.body || {}).image;
        // el tamaño se revisa ANTES de decodificar (un base64 de 5 MB mide unos 6.7 millones de letras)
        const parsed = typeof raw === 'string' && raw.length <= Math.ceil(us.payLimits.PROOF_MAX_BYTES * 4 / 3) + 64 ? ec.parseImage(raw, us.payLimits.PROOF_MAX_BYTES) : null;
        if (!parsed) return bad(res, 'PROOF');
        let data;
        try {
            data = await require('sharp')(parsed.data, { limitInputPixels: 50e6, failOn: 'error' }).rotate().resize(PROOF_SIDE, PROOF_SIDE, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 80 }).toBuffer();
        } catch { return bad(res, 'PROOF'); }
        const out = store.saveProof(req.mi.person.id, svc, { mime: 'image/jpeg', data });
        if (out.error) return bad(res, out.error);
        // La revisión automática del comprobante se hace DESPUÉS, en segundo plano: la respuesta de la persona no espera nada de esto ni cambia (jamás se le enseña el resultado; es un aviso para el equipo)
        if (reviewer && out.accessId) { try { reviewer.queue(out.accessId); } catch { /* sin revisión automática el comprobante igual llegó */ } }
        noStore(res);
        return res.json({ ok: true, payment: store.paymentFor(req.mi.person.id, svc), service: fullOf(req.mi.person, svc), umbral: meSummary(req.mi.person) });
    });
    app.get('/api/public/mi/umbral/:service/proof', pageLimiter, secure, withPerson, (req, res) => {
        const svc = serviceOf(req, res); if (!svc) return undefined;
        const photo = store.getProof(req.mi.person.id, svc);
        if (!photo) return bad(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ image: `data:${photo.mime};base64,${Buffer.from(photo.data).toString('base64')}` });
    });

    return { meSummary, noticesFor: (person) => store.noticesFor(person.id) };
};
