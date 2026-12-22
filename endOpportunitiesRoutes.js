'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 1: INVERTIR. Las rutas de la PERSONA (/api/public/mi/opp/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
// Las rutas del equipo de SGN (crear ofertas, ver los intereses, actuar) viven en endOpportunitiesAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Interruptor GLOBAL «Oportunidades para clientes» apagado (por omisión) => TODAS estas rutas contestan 403 OPP_OFF y /me dice opportunities.visible = false (la app ni muestra la pestaña).
//   · Toda ruta exige la sesión de la persona y filtra por SU id: nadie ve el perfil ni los intereses de otra persona. Ninguna ruta de un negocio, de administración o de SaaS lee su perfil.
//   · La persona solo ve ofertas PUBLICADAS (y las cerradas en las que ya mostró interés). El borrador, quién la creó y el historial no salen de aquí.
//   · «Me interesa» pide perfil, un monto entre el mínimo y el tope sugerido (10 % de sus ahorros), que el riesgo de la oferta no pase de su perfil y las dos casillas. Comparte con el emisor SOLO su nombre,
//     su celular, el monto y el resultado de su perfil (nunca sus respuestas ni nada de sus finanzas). Retirarlo es gratis dentro de 5 días.
//   · La app NUNCA pide ni mueve dinero ni guarda tarjetas o cuentas: invertir aquí es información. El contrato y el dinero se manejan fuera, entre la persona y el emisor.
//   · Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const eo = require('./endOpportunities');

module.exports = function registerEndOpportunitiesRoutes(app, deps) {
    const { rateLimit, endOpportunities: opp, endLoan: loan, access, withPerson, secure, pageLimiter, logSaasTableChange } = deps;
    const logAct = deps.logAct || (() => false); // Actividad: anota «cambiaste tu perfil de inversionista» (nunca cambia lo que responde la ruta)
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const interestLimiter = limiter(10 * 60 * 1000, 20);
    const profileLimiter = limiter(10 * 60 * 1000, 30);
    const smallLimiter = limiter(10 * 60 * 1000, 40);
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;

    // Puerta de cada ruta: apagado => 403 OPP_OFF
    // UMBRAL (2026-12-15): «Inversiones» lo abre la prueba o el contrato de la persona (no el interruptor global); el interruptor viejo en CERRADO ya no bloquea (solo cierra el botón «Cerrar este servicio a todas las personas»)
    const open = (personIdValue) => (access ? access.can(personIdValue, 'invest') : opp.isEnabled());
    const gate = (req, res, next) => (open(req.mi.person.id) ? next() : bad(res, 'OPP_OFF', 403));
    const read = [pageLimiter, secure, withPerson, gate];

    const sameCompany = (o) => o.issuerKind === 'geipsa' || o.issuerKind === 'sgn';
    const interestBody = (i, nowMs = Date.now()) => ({
        id: i.id, offerId: i.offerId, offerName: i.offerName, issuerName: i.issuerName, amountPesos: Math.round(i.amountCents / 100), status: i.status, createdAt: i.createdAt, updatedAt: i.updatedAt,
        canWithdraw: eo.canWithdraw(i, nowMs), withdrawUntil: eo.ACTIVE_INTEREST.includes(i.status) ? eo.withdrawUntil(i.createdAt) : '',
    });
    // La oferta como la ve la persona: nada del borrador, de quién la creó ni del cupo en dinero (solo el porcentaje usado)
    const offerBody = (o, mine) => ({
        id: o.id, name: o.name, issuerKind: o.issuerKind, issuerName: o.issuerName, isExample: o.isExample, sameCompany: sameCompany(o), minPesos: Math.ceil(o.minCents / 100), termMonths: o.termMonths,
        returnPct: o.returnBp / 100, risk: o.risk, mode: o.mode, usedPct: o.usedPct, full: !!(o.capacityCents && o.investedCents >= o.capacityCents), what: o.whatText, use: o.useText, exit: o.exitText, status: o.status,
        mine: mine ? interestBody(mine) : null,
    });
    const profileBody = (p) => (p ? { horizon: p.horizon, tolerance: p.tolerance, savings: p.savings, result: p.result, capPesos: eo.capPesos(p.savings) } : null);
    // Las ofertas que esta persona puede ver: las publicadas y las cerradas donde ya tiene un interés
    function visibleOffers(pid) {
        const mine = new Map();
        for (const i of opp.listInterestsOf(pid)) if (i.status !== 'withdrawn' && !mine.has(i.offerId)) mine.set(i.offerId, i);
        return opp.listOffers().filter((o) => o.status === 'published' || (o.status === 'closed' && mine.has(o.id))).map((o) => offerBody(o, mine.get(o.id)));
    }
    const limits = () => ({ withdrawDays: eo.WITHDRAW_DAYS, maxInterests: eo.MAX_INTERESTS_PER_PERSON, capPesos: eo.CAP_PESOS });

    app.get('/api/public/mi/opp/status', ...read, (req, res) => res.json({ enabled: true, profile: profileBody(opp.getProfile(personId(req))), limits: limits(), consentVersion: eo.CONSENT_VERSION }));
    app.get('/api/public/mi/opp/offers', ...read, (req, res) => res.json({ offers: visibleOffers(personId(req)), profile: profileBody(opp.getProfile(personId(req))), limits: limits(), prefs: { view: loan ? loan.viewPref(personId(req)) : '' } }));
    // la vista que la persona escoge para elegir su monto (Pestañas / Tarjetas / Botones): es UNA sola para Inversiones, Adelanto y Préstamos, guardada en su cuenta (endLoanDb.viewPref)
    app.post('/api/public/mi/opp/view', ...read, smallLimiter, (req, res) => {
        const view = req.body && typeof req.body.view === 'string' ? req.body.view : '';
        if (!loan || !loan.VIEWS.includes(view)) return bad(res, 'VIEW', 400);
        loan.setViewPref(req.mi.person.id, view);
        res.json({ prefs: { view: loan.viewPref(req.mi.person.id) } });
    });
    app.get('/api/public/mi/opp/offers/:id', ...read, (req, res) => {
        const id = idOf(req.params.id);
        const found = visibleOffers(personId(req)).find((o) => o.id === id);
        if (!found) return bad(res, 'NOT_FOUND', 404);
        res.json({ offer: found, profile: profileBody(opp.getProfile(personId(req))), limits: limits() });
    });

    // ---- mi perfil de inversionista (solo yo veo mis respuestas) ----
    app.put('/api/public/mi/opp/profile', ...read, profileLimiter, (req, res) => {
        const parsed = eo.readProfile(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const saved = opp.saveProfile(personId(req), parsed.fields);
        logAct(personId(req), 'profile_invest');
        res.json({ profile: profileBody(saved) });
    });

    // ---- «Me interesa» ----
    app.get('/api/public/mi/opp/interests', ...read, (req, res) => res.json({ interests: opp.listInterestsOf(personId(req)).map((i) => interestBody(i)) }));
    // gráficos de inicio (endOpportunitiesChartsRoutes.js; solo lectura, solo lo que la persona capturó)
    require('./endOpportunitiesChartsRoutes')(app, { opp, eo, read, personId });
    app.post('/api/public/mi/opp/offers/:id/interest', ...read, interestLimiter, (req, res) => {
        const offer = opp.getOffer(idOf(req.params.id));
        if (!offer || offer.status === 'draft') return bad(res, 'NOT_FOUND', 404); // un borrador no existe para la persona: ni su número se confirma
        if (offer.status !== 'published') return bad(res, 'OFFER_CLOSED', 409);
        const profile = opp.getProfile(personId(req));
        if (!profile) return bad(res, 'NO_PROFILE', 409);
        const parsed = eo.readInterest(req.body, offer, profile);
        if (parsed.code) return bad(res, parsed.code, parsed.code === 'RISK_BLOCK' ? 409 : 400, parsed.detail !== undefined ? { detail: parsed.detail } : {});
        const made = opp.createInterest(req.mi.person, offer.id, parsed.amountPesos, ec.showPhone(req.mi.person.phone));
        if (made.error) return bad(res, made.error, made.error === 'NOT_FOUND' ? 404 : 409);
        // Queda en el historial de «Intereses recibidos» (sin datos personales: solo el número del interés y el nombre de la oferta)
        try { logSaasTableChange({ tableKey: 'intereses-inversion', recordId: made.interest.id, recordLabel: `#${made.interest.id} · ${offer.name}`, action: 'create', fieldKey: 'main.oppFieldInterest', oldValue: '', newValue: `${eo.STATUS_ES.interest} · $${parsed.amountPesos.toLocaleString('en-US')}`, changedBy: 'Persona (app)' }); } catch { /* el historial no tumba el interés */ }
        res.status(201).json({ interest: interestBody(made.interest) });
    });
    app.post('/api/public/mi/opp/interests/:id/withdraw', ...read, interestLimiter, (req, res) => {
        const out = opp.withdrawInterest(personId(req), idOf(req.params.id), Date.now());
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 409);
        try { logSaasTableChange({ tableKey: 'intereses-inversion', recordId: out.interest.id, recordLabel: `#${out.interest.id} · ${out.interest.offerName}`, action: 'update', fieldKey: 'main.oppFieldStatus', oldValue: eo.STATUS_ES[out.before.status], newValue: eo.STATUS_ES.withdrawn, changedBy: 'Persona (app)' }); } catch { /* igual */ }
        res.json({ interest: interestBody(out.interest) });
    });

    // Un error en estas rutas nunca enseña detalles (endPersonsRoutes ya registra el manejador general de /api/public/mi)
    return { meSummary: (person) => ({ visible: !!person && open(person.id) }) };
};
