'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · «Probar mes de prueba» y «Contratar» (App 2): las rutas de la PERSONA (Bearer de persona, igual que el resto de /api/public/mi/*). La parte del equipo de SGN (la pantalla Web «Cobro del servicio») vive en el
// mismo archivo, más abajo, y solo la ve quien tenga la hoja `saas-charge-<servicio>` del árbol de Equipo SaaS. Las reglas, las tablas y la puerta (`can`) están en endUmbralServicesDb.js; léelo primero.
//
//   GET  /api/public/mi/umbral                    →  { services:[{ service, ready, planName, priceCents, currency, trialDays, howToPay, state, access, daysLeft, until, requested, trialUsed }] }
//   POST /api/public/mi/umbral/:service/trial     →  empieza el mes de prueba (UNA sola vez; repetir no la reinicia: already:true)
//   POST /api/public/mi/umbral/:service/request   →  «Contratar»: crea una SOLICITUD que el equipo de SGN confirma a mano (repetir no duplica). NO cobra nada.
//
// SGN jamás guarda tarjetas ni mueve dinero aquí: solo lleva el registro de quién probó o pidió contratar y cuándo. Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const us = require('./endUmbralServicesDb');

const STATUS_OF = { NOT_FOUND: 404, NOT_READY: 409, CLOSED: 403, ALREADY_OPEN: 409, ALREADY_CONTRACTED: 409 };

module.exports = function registerEndUmbralServicesRoutes(app, deps) {
    const { rateLimit, endUmbral: store, withPerson, secure, pageLimiter } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const bad = (res, code, extra = {}) => res.status(STATUS_OF[code] || 400).json({ code, ...extra });

    // El estado de UN servicio para UNA persona, chico (solo lo que pinta la ficha): sin precio ni textos de SGN
    const summaryOf = (a) => ({
        ready: a.ready, access: a.access, state: a.state, daysLeft: a.trialDaysLeft, until: a.contractedUntil, requested: a.requested, trialUsed: a.trialUsed, trialDays: a.trialDays,
    });
    const meSummary = (person) => Object.fromEntries(us.SERVICES.map((svc) => [svc, summaryOf(store.accessFor(person.id, svc))]));
    // El servicio con la hoja de cobro (plan, precio, días, «cómo se paga») y el estado de ESTA persona
    const fullOf = (person, svc) => {
        const set = store.getSettings(svc); const a = store.accessFor(person.id, svc);
        return { service: svc, planName: set.planName, priceCents: set.priceCents, currency: set.currency, howToPay: set.howToPay, ...summaryOf(a), trialDays: set.trialDays };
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

    return { meSummary };
};
