'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · INVITAR A UN AMIGO (App 2). Las reglas y las tablas están en endUmbralInviteDb.js; léelo primero.
//   GET  /api/public/mi/invite/peek?c=CODE  →  { name, days }         (sin sesión: «Ana te invita»; 404 si el enlace no existe)
//   GET  /api/public/mi/invite              →  { code, joined, started, available, days, cap, trialDays, gifts:[…], services:[…] }  (lo suyo; una demo recibe { demo:true })
//   POST /api/public/mi/invite/redeem       →  { service } usa un mes gratis en ese servicio
//   POST /api/public/mi/invite/welcome      →  { service } quien llegó invitada toca «Empezar»: arranca su prueba (si toca) y cuenta como «ya empezó»
//   PUT  /api/public/mi/invite/card         →  { variant, goal, lang, message, photo, image } guarda la tarjeta-regalo (la dibuja el celular) y devuelve su liga
//   GET  /i/:liga                           →  la página de Umbral con la VISTA PREVIA del chat (título e imagen) y los datos del regalo
//   GET  /i/:liga/card.jpg                  →  la imagen de la tarjeta (sin sesión: la pide el chat; sin tarjeta, el ícono de Umbral)
// Las escrituras de una demo las rechaza endDemoRules.js (no están en su lista).
// ---------------------------------------------------------------------------
const NAMES = {
    finance: ['Finanzas personales', 'Personal finance'], invoices: ['Facturas', 'Invoices'], connect: ['Conecta', 'Conecta'], gps: ['GPS', 'GPS'], invest: ['Inversiones', 'Investments'], loans: ['Préstamos', 'Loans'],
    spaces: ['Plan Equipo', 'Team plan'], notes: ['Notas', 'Notes'], calendar: ['Calendario', 'Calendar'], tips: ['Consejos', 'Tips'], frases: ['Frases', 'Quotes'], training: ['Capacitación', 'Training'], checador: ['Checador', 'Time clock'], mercadito: ['Mercadito', 'Mercadito'],
    library: ['Mi biblioteca', 'My library'], analysis: ['Análisis', 'Analysis'],
};
const escAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HEADLINE = {
    es: { all: 'Tu dinero, tus facturas y tus horas en un solo lugar.', finance: 'Sabe en qué se va tu dinero.', checador: 'Lleva tus horas de trabajo.', invoices: 'Ten tus facturas juntas.', notes: 'Que no se te olvide nada.' },
    en: { all: 'Your money, your invoices and your hours in one place.', finance: 'Know where your money goes.', checador: 'Keep track of your work hours.', invoices: 'Keep your invoices together.', notes: 'Never forget a thing.' },
};
// Lo que el chat (iMessage, WhatsApp…) lee para armar la tarjeta. La liga se vuelve a escribir desde los datos ya revisados (nada del pedido llega tal cual a la página).
function giftMeta(gift, days, base) {
    const en = gift.lang === 'en';
    const link = gift.variant ? `${gift.code}-${gift.variant}` : gift.code;
    const title = gift.name ? (en ? `🎁 ${gift.name} invites you to Umbral` : `🎁 ${gift.name} te invita a Umbral`) : (en ? '🎁 You are invited to Umbral' : '🎁 Te invitan a Umbral');
    const text = `${HEADLINE[gift.lang][gift.goal] || HEADLINE[gift.lang].all} ${en ? `${days} days free, no card.` : `${days} días gratis, sin tarjeta.`}`;
    const image = gift.hasImage ? `${base}/i/${link}/card.jpg` : `${base}/mi/icon-512.png`;
    const side = gift.hasImage ? 1080 : 512;
    const og = [['og:type', 'website'], ['og:site_name', 'Umbral'], ['og:title', title], ['og:description', text], ['og:url', `${base}/i/${link}`], ['og:image', image], ['og:image:width', side], ['og:image:height', side]]
        .map(([k, v]) => `<meta property="${k}" content="${escAttr(v)}">`).join('');
    const data = { code: gift.code, name: gift.name, goal: gift.goal, message: gift.message, days };
    return `${og}<meta name="twitter:card" content="${gift.hasImage ? 'summary_large_image' : 'summary'}"><meta name="mi-gift" content="${escAttr(JSON.stringify(data))}">`;
}
const named = (a) => ({ service: a.service, nameEs: (NAMES[a.service] || [a.service])[0], nameEn: (NAMES[a.service] || [a.service, a.service])[1], state: a.state, daysLeft: a.trialDaysLeft, until: a.contractedUntil });

module.exports = function registerEndUmbralInviteRoutes(app, deps) {
    const { rateLimit, endInvite, endUmbral, withPerson, secure, pageLimiter, umbralSummary, giftPage } = deps;
    const cardLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `invc${req.mi.person.id}` });
    const trialDays = () => endUmbral.getSettings('finance').trialDays;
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
    app.put('/api/public/mi/invite/card', pageLimiter, secure, withPerson, cardLimiter, (req, res) => {
        noStore(res);
        if (req.mi.person.isDemo) return res.status(403).json({ code: 'DEMO' });
        const out = endInvite.saveCard(req.mi.person.id, req.body);
        return out.error ? res.status(400).json({ code: out.error }) : res.json(out);
    });
    app.get('/i/:link', pageLimiter, (req, res) => {
        const gift = endInvite.gift(req.params.link);
        if (!gift) return res.redirect(302, '/mi');
        const host = String(req.get('host') || '');
        const base = /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) ? `${req.protocol}://${host}` : '';
        return giftPage(res, giftMeta(gift, trialDays(), base));
    });
    app.get('/i/:link/card.jpg', pageLimiter, (req, res) => {
        const image = endInvite.cardImage(req.params.link);
        if (!image) return res.redirect(302, '/mi/icon-512.png');
        res.set({ 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=300', 'Cross-Origin-Resource-Policy': 'cross-origin' });
        return res.send(Buffer.from(image));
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
