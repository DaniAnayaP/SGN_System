'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · INVITAR A UN AMIGO (App 2). Las reglas y las tablas están en endUmbralInviteDb.js; léelo primero.
//   GET  /api/public/mi/invite/peek?c=CODE  →  { name, days }         (sin sesión: «Ana te invita»; 404 si el enlace no existe)
//   GET  /api/public/mi/invite              →  { code, joined, started, available, days, cap, trialDays, gifts:[…], services:[…] }  (lo suyo; una demo recibe { demo:true })
//   POST /api/public/mi/invite/redeem       →  { service } usa un mes gratis en ese servicio
//   POST /api/public/mi/invite/welcome      →  { service } quien llegó invitada toca «Empezar»: arranca su prueba (si toca) y cuenta como «ya empezó»
// Las escrituras de una demo las rechaza endDemoRules.js (no están en su lista).
// ---------------------------------------------------------------------------
const NAMES = {
    finance: ['Finanzas personales', 'Personal finance'], invoices: ['Facturas', 'Invoices'], connect: ['Conecta', 'Conecta'], gps: ['GPS', 'GPS'], invest: ['Inversiones', 'Investments'], loans: ['Préstamos', 'Loans'],
    spaces: ['Plan Equipo', 'Team plan'], notes: ['Notas', 'Notes'], calendar: ['Calendario', 'Calendar'], tips: ['Consejos', 'Tips'], frases: ['Frases', 'Quotes'], training: ['Capacitación', 'Training'], checador: ['Checador', 'Time clock'], mercadito: ['Mercadito', 'Mercadito'],
    library: ['Mi biblioteca', 'My library'], analysis: ['Análisis', 'Analysis'],
};
const named = (a) => ({ service: a.service, nameEs: (NAMES[a.service] || [a.service])[0], nameEn: (NAMES[a.service] || [a.service, a.service])[1], state: a.state, daysLeft: a.trialDaysLeft, until: a.contractedUntil });

module.exports = function registerEndUmbralInviteRoutes(app, deps) {
    const { rateLimit, endInvite, endUmbral, withPerson, secure, pageLimiter, umbralSummary } = deps;
    const peekLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `inv${req.mi.person.id}` });
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    app.get('/api/public/mi/invite/peek', peekLimiter, secure, (req, res) => {
        noStore(res);
        const who = endInvite.peek(req.query.c);
        return who ? res.json({ ...who, days: endUmbral.getSettings('finance').trialDays }) : res.status(404).json({ code: 'NOT_FOUND' });
    });
    // Los servicios donde puede usar un mes, y los que puede presumir (los que están abiertos)
    const bodyOf = (person) => {
        const ready = endUmbral.SERVICES.filter((s) => s !== 'storage').map((s) => endUmbral.accessFor(person.id, s)).filter((a) => a.ready && a.state !== 'closed');
        return { ...endInvite.summaryFor(person.id), services: endInvite.eligible(person.id).map(named), ready: ready.map(named), invited: endInvite.invitedBy(person.id) };
    };
    app.get('/api/public/mi/invite', pageLimiter, secure, withPerson, (req, res) => {
        noStore(res);
        if (req.mi.person.isDemo) return res.json({ demo: true });
        return res.json(bodyOf(req.mi.person));
    });
    app.post('/api/public/mi/invite/redeem', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        noStore(res);
        const service = String((req.body || {}).service || '');
        if (!endUmbral.isService(service)) return res.status(404).json({ code: 'NOT_FOUND' });
        const out = endInvite.redeem(req.mi.person.id, service);
        if (out.error) return res.status(409).json({ code: out.error });
        return res.json({ ok: true, service: out.service, until: out.until, invite: bodyOf(req.mi.person), umbral: umbralSummary ? umbralSummary(req.mi.person) : null });
    });
    app.post('/api/public/mi/invite/welcome', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        noStore(res);
        const service = String((req.body || {}).service || '');
        if (!endUmbral.isService(service)) return res.status(404).json({ code: 'NOT_FOUND' });
        const access = endUmbral.accessFor(req.mi.person.id, service);
        if (!access.ready || access.state === 'closed') return res.status(409).json({ code: 'NOT_READY' });
        if (!access.access && !access.trialUsed) { const out = endUmbral.startTrial(req.mi.person.id, service); if (out.error) return res.status(409).json({ code: out.error }); }
        endInvite.markChosen(req.mi.person.id, service);
        return res.json({ ok: true, umbral: umbralSummary ? umbralSummary(req.mi.person) : null });
    });
};
