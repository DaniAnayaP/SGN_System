'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 1: INVERTIR. Las rutas del EQUIPO DE SGN (/api/admin/opportunities*) de la pantalla «Ofertas de inversión» (Admin-OfertasInversion.html, Servicio a Cliente).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endOpportunitiesRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Ofertas de inversión» (saas-invest-offers) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque
//     la pantalla ya la enseñe bloqueada). Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 crear una oferta · a1 editar · a2 publicar o cerrar · a3 abrir o cerrar «Oportunidades para clientes»;
//     intereses::a0 invitar a conversar · a1 «Sin cupo» · a2 registrar inversión.
//   · El emisor ve de una persona SOLO su nombre, su celular, el monto y el resultado de su perfil (la copia que se guardó al mandar el interés); nunca sus respuestas ni sus finanzas.
//   · «Registrar inversión» solo ANOTA que el emisor y la persona cerraron su trato fuera de la app: SGN no mueve dinero.
//   · Toda acción queda en el historial de su tabla (ofertas-inversion / intereses-inversion).
// ---------------------------------------------------------------------------
const eo = require('./endOpportunities');

const ITEM = 'saas-invest-offers';
const LEAVES = { create: 'tabla::a0', edit: 'tabla::a1', status: 'tabla::a2', toggle: 'tabla::a3', invite: 'intereses::a0', nocapacity: 'intereses::a1', invest: 'intereses::a2' };
const MESSAGES = {
    NAME: 'Escribe el nombre de la oferta (hasta 80 letras).', ISSUER: 'Elige quién hace la oferta.', ISSUER_NAME: 'Escribe el nombre del emisor (hasta 80 letras).', MIN: 'El mínimo va de $100 a $10,000,000, en pesos enteros.',
    TERM: 'El plazo va de 1 a 120 meses.', RETURN: 'El rendimiento objetivo va de 0.01 % a 60 % al año, con máximo dos decimales.', RISK: 'Elige el riesgo.', MODE: 'Elige si es abierta o por invitación.',
    CAPACITY: 'El cupo total debe ser un monto en pesos enteros, no menor al mínimo (o déjalo vacío).', WHAT: 'Escribe «Qué es» (hasta 600 letras).', USE: 'Escribe «En qué se usa» (hasta 600 letras).', EXIT: 'Escribe «Cómo sale la persona» (hasta 600 letras).',
    EXAMPLE: 'La marca de ejemplo no es válida.', NOTHING: 'No hay nada que cambiar.', NOT_FOUND: 'Esa oferta o ese interés no existe.', TOO_MANY_OFFERS: 'Ya hay el máximo de ofertas.',
    OFFER_LOCKED: 'Esta oferta ya tiene intereses o inversiones: no se puede cambiar quién la hace, el mínimo, el plazo, el rendimiento, el riesgo ni la modalidad. Ciérrala y publica otra.',
    CAPACITY_BELOW_INVESTED: 'El cupo no puede ser menor a lo ya registrado como inversión.', CAPACITY_BELOW_MIN: 'El cupo total no puede ser menor al mínimo.', STATUS: 'Ese cambio de estado no se puede hacer desde el estado actual.',
    ENABLED: 'Elige si «Oportunidades para clientes» queda abierto o cerrado.', ACTION: 'Esa acción no existe.', STATE: 'Ese interés ya no está en un estado que permita esa acción.', ANONYMOUS: 'La persona borró su cuenta: ese interés ya no se puede atender.',
    AMOUNT_MIN: 'El monto no puede ser menor al mínimo de la oferta.', AMOUNT: 'Escribe un monto en pesos enteros.', NO_CAPACITY: 'Con ese monto se pasaría el cupo de la oferta.', FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const RISK_ES = { low: 'Bajo', medium: 'Medio', high: 'Alto' };
const MODE_ES = { open: 'Abierta', invite: 'Por invitación' };
const OFFER_STATUS_ES = { draft: 'Borrador', published: 'Publicada', closed: 'Cerrada' };
const money = (cents) => `$${(cents / 100).toLocaleString('en-US')}`;
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
// Cómo se ve cada dato en el historial (que es texto) y la llave del nombre de su columna
const FIELD_LOG = {
    name: ['main.oppFieldName', (o) => o.name], issuerKind: ['main.oppFieldIssuer', (o) => o.issuerName], issuerName: ['main.oppFieldIssuer', (o) => o.issuerName], isExample: ['main.oppFieldExample', (o) => (o.isExample ? 'Sí' : 'No')],
    minCents: ['main.oppFieldMin', (o) => money(o.minCents)], termMonths: ['main.oppFieldTerm', (o) => `${o.termMonths} meses`], returnBp: ['main.oppFieldReturn', (o) => `${o.returnBp / 100} %`],
    risk: ['main.oppFieldRisk', (o) => RISK_ES[o.risk]], mode: ['main.oppFieldMode', (o) => MODE_ES[o.mode]], capacityCents: ['main.oppFieldCapacity', (o) => (o.capacityCents ? money(o.capacityCents) : 'Sin cupo total')],
    whatText: ['main.oppFieldWhat', (o) => clip(o.whatText)], useText: ['main.oppFieldUse', (o) => clip(o.useText)], exitText: ['main.oppFieldExit', (o) => clip(o.exitText)],
};

module.exports = function registerEndOpportunitiesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endOpportunities: opp } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a las Ofertas de inversión.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.', ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);

    const offerBody = (o) => ({
        id: o.id, name: o.name, issuerKind: o.issuerKind, issuerName: o.issuerName, isExample: o.isExample, minPesos: Math.ceil(o.minCents / 100), termMonths: o.termMonths, returnPct: o.returnBp / 100, risk: o.risk, mode: o.mode,
        capacityPesos: o.capacityCents ? Math.round(o.capacityCents / 100) : null, investedPesos: Math.round(o.investedCents / 100), usedPct: o.usedPct, what: o.whatText, use: o.useText, exit: o.exitText, status: o.status,
        liveInterests: opp.liveCount(o.id), locked: opp.lockingCount(o.id) > 0, createdAt: o.createdAt, createdBy: o.createdBy, updatedAt: o.updatedAt, updatedBy: o.updatedBy, publishedAt: o.publishedAt,
    });
    const interestBody = (i) => ({
        id: i.id, offerId: i.offerId, offerName: i.offerName, issuerName: i.issuerName, personName: i.personName, personPhone: i.personPhone, profile: i.profile, amountPesos: Math.round(i.amountCents / 100), status: i.status,
        createdAt: i.createdAt, handledBy: i.handledBy, handledAt: i.handledAt, consentVersion: i.consentVersion, consentAt: i.consentAt, anonymous: i.anonymous,
    });
    const capabilities = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const limits = () => ({ name: eo.NAME_MAX, issuerName: eo.ISSUER_NAME_MAX, text: eo.TEXT_MAX, minPesos: [eo.MIN_PESOS_MIN, eo.MIN_PESOS_MAX], termMonths: eo.TERM_MAX_MONTHS, capacityPesosMax: eo.CAPACITY_PESOS_MAX, withdrawDays: eo.WITHDRAW_DAYS });
    const full = (req) => ({ enabled: opp.isEnabled(), can: capabilities(req), offers: opp.listOffers().map(offerBody), interests: opp.listInterestsAdmin().map(interestBody), limits: limits() });
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    app.get('/api/admin/opportunities', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(full(req));
    });
    // El interruptor global (apagado por omisión): queda en el historial de las ofertas
    app.put('/api/admin/opportunities/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        const before = opp.isEnabled();
        const after = before === wanted ? before : opp.setEnabled(wanted);
        if (before !== after) logSaasChange(req, 'ofertas-inversion', 'mi-opp-switch', 'Oportunidades para clientes', 'main.oppFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json({ enabled: after });
    });
    app.post('/api/admin/opportunities/offers', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'create')) return noLeaf(res);
        const parsed = eo.readOffer(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const made = opp.createOffer(parsed.fields, changedByLabel(req));
        if (made.error) return fail(res, made.error, 409);
        logSaasChange(req, 'ofertas-inversion', made.offer.id, made.offer.name, 'main.oppFieldOffer', '', made.offer.name, 'create');
        noStore(res);
        res.status(201).json({ offer: offerBody(made.offer) });
    });
    app.put('/api/admin/opportunities/offers/:id', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'edit')) return noLeaf(res);
        const parsed = eo.readOffer(req.body, { partial: true });
        if (parsed.code) return fail(res, parsed.code);
        const done = opp.updateOffer(idOf(req.params.id), parsed.fields, changedByLabel(req));
        if (done.error) return fail(res, done.error, done.error === 'NOT_FOUND' ? 404 : done.error === 'NOTHING' ? 400 : 409);
        // un renglón por dato que cambió (cambiar el emisor mueve su nombre y su tipo juntos: un solo renglón)
        const seen = new Set();
        for (const key of done.changed) {
            const [fieldKey, show] = FIELD_LOG[key] || [];
            if (!fieldKey || seen.has(fieldKey)) continue;
            seen.add(fieldKey);
            logSaasChange(req, 'ofertas-inversion', done.offer.id, done.offer.name, fieldKey, show(done.before), show(done.offer), 'update');
        }
        noStore(res);
        res.json({ offer: offerBody(done.offer) });
    });
    // Publicar (borrador → publicada), cerrar (publicada → cerrada) o reabrir (cerrada → publicada)
    app.post('/api/admin/opportunities/offers/:id/status', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'status')) return noLeaf(res);
        const status = (req.body || {}).status;
        if (!['published', 'closed'].includes(status)) return fail(res, 'STATUS');
        const done = opp.setOfferStatus(idOf(req.params.id), status, changedByLabel(req));
        if (done.error) return fail(res, done.error, done.error === 'NOT_FOUND' ? 404 : 409);
        logSaasChange(req, 'ofertas-inversion', done.offer.id, done.offer.name, 'main.oppFieldStatus', OFFER_STATUS_ES[done.before.status], OFFER_STATUS_ES[done.offer.status], 'update');
        noStore(res);
        res.json({ offer: offerBody(done.offer) });
    });
    // Lo que hace el emisor con un interés: invitar a conversar, «Sin cupo» o registrar la inversión (solo anota)
    app.post('/api/admin/opportunities/interests/:id/action', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        const action = (req.body || {}).action;
        if (!eo.ACTIONS.includes(action)) return fail(res, 'ACTION');
        if (!can(req, action)) return noLeaf(res);
        let amountPesos = null;
        if ((req.body || {}).amount !== undefined && (req.body || {}).amount !== null && (req.body || {}).amount !== '') {
            if (action !== 'invest') return fail(res, 'AMOUNT');
            amountPesos = eo.parsePesos(req.body.amount);
            if (amountPesos === null) return fail(res, 'AMOUNT');
        }
        const done = opp.handleInterest(idOf(req.params.id), action, changedByLabel(req), amountPesos);
        if (done.error) return fail(res, done.error, done.error === 'NOT_FOUND' ? 404 : 409);
        const label = `#${done.interest.id} · ${done.interest.offerName}`;
        logSaasChange(req, 'intereses-inversion', done.interest.id, label, 'main.oppFieldStatus', eo.STATUS_ES[done.before.status], eo.STATUS_ES[done.interest.status], 'update');
        if (done.interest.amountCents !== done.before.amountCents) logSaasChange(req, 'intereses-inversion', done.interest.id, label, 'main.oppFieldAmount', money(done.before.amountCents), money(done.interest.amountCents), 'update');
        noStore(res);
        res.json({ interest: interestBody(done.interest), offer: offerBody(opp.getOffer(done.interest.offerId)) });
    });

    // Un error en estas rutas nunca enseña detalles
    return { hasScreen };
};
