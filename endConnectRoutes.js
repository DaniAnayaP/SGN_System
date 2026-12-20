'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 1 (persona ↔ negocio): las rutas de la PERSONA (/api/public/mi/connect/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
// Las rutas del negocio (su bandeja en Mis clientes) viven en endConnectBusinessRoutes.js y las del equipo de SGN (el interruptor) en endConnectAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Conecta es un servicio de UMBRAL como Notas y Calendario, pero NACE APAGADO (Daniel, 2026-12-19): mientras el interruptor global esté cerrado el servicio sale «Próximamente» en Servicios (endUmbralServicesDb.js) y
//     TODAS estas rutas contestan 403 CONN_OFF. Abierto, lo habilita la prueba o el contrato de la persona (access.can(persona, 'connect')).
//   · Sin la llave de cifrado CONNECT_ENC_KEY buena nada se lee ni se escribe (falla cerrado: 503). Los mensajes se guardan cifrados en el servidor; NO se promete cifrado de punta a punta.
//   · La persona escribe SOLO a los negocios donde ya es cliente (el vínculo de siempre) y que siguen disponibles; nunca a otra persona (eso es la pieza «Personas e invitaciones», que espera al abogado).
//   · Toda ruta filtra por SU id de persona: ninguna ruta de un negocio, de administración o de SaaS lee estas tablas con otra identidad. Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const cn = require('./endConnect');
const ep = require('./endPersons'); // los nombres de cada giro (GIRO_LABELS), los mismos de Aliados
const ec = require('./endCustomers');

module.exports = function registerEndConnectRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endConnect: cx, access, ecApi, withPerson, secure, pageLimiter } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 30); // 30 mensajes por minuto por persona: de sobra para escribir, poco para el abuso
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;

    // Puerta de cada ruta: sin interruptor abierto + prueba/contrato => 403 CONN_OFF; sin llave de cifrado buena => 503
    const open = (person) => (access ? access.can(person.id, 'connect') : cx.isEnabled());
    const keyCode = () => (cx.cryptoState() === 'bad' ? 'CONN_KEY_BAD' : 'CONN_KEY_MISSING');
    const keyGate = (req, res, next) => (cx.cryptoReady() ? next() : bad(res, keyCode(), 503));
    const gate = (req, res, next) => (open(req.mi.person) ? keyGate(req, res, next) : bad(res, 'CONN_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, gate];
    const midWrite = [...read, writeLimiter, gate];

    // El negocio como lo ve la persona: su nombre y su marca PÚBLICOS (los mismos de su página). null = ya no está disponible
    function bizOf(clientId) {
        const view = ecApi ? ecApi.viewOfClient(clientId) : null;
        if (!view) return null;
        const giro = view.settings.giro;
        return { clientId, name: view.name, shortName: view.shortName, giro, giroLabel: ep.GIRO_LABELS[giro] || ep.GIRO_LABELS[ec.DEFAULT_GIRO], primary: view.primary, ink: view.ink, logoUrl: view.hasLogo ? `/n/${view.settings.token}/logo?v=${view.version}` : '' };
    }
    // El vínculo de esta persona con ese negocio y el negocio disponible; si no, ya contestó el error
    function linked(req, res) {
        const clientId = idOf(req.params.clientId);
        const link = clientId ? cx.linkOf(clientId, personId(req)) : null;
        if (!link) { bad(res, 'NOT_LINKED', 404); return null; }
        const biz = bizOf(clientId);
        if (!biz) { bad(res, 'BIZ_GONE', 409); return null; }
        return { link, biz, clientId };
    }
    const msgBody = (m) => ({ id: m.id, side: m.side, text: m.text, at: m.at, by: m.side === 'biz' ? m.senderName : '' });

    // Lo que /me le cuenta a la página: si debe enseñar el servicio y cuántos mensajes sin leer tiene (solo el número, nunca texto)
    const meSummary = (person) => {
        const on = open(person) && cx.cryptoReady();
        return { visible: on, unread: on ? cx.unreadForPerson(person.id) : 0 };
    };

    app.get('/api/public/mi/connect/status', ...mid, (req, res) => res.json({ enabled: true, unread: cx.unreadForPerson(personId(req)), sizes: { text: cn.TEXT_MAX, page: cn.PAGE_SIZE } }));

    // La bandeja: sus conversaciones (más reciente primero) y los negocios ligados con los que todavía no ha escrito
    app.get('/api/public/mi/connect/inbox', ...mid, (req, res) => {
        const id = personId(req);
        const rows = cx.inboxOfPerson(id);
        const threads = []; const talked = new Set();
        for (const r of rows) {
            const biz = bizOf(r.thread.clientId);
            if (!biz) continue; // un negocio que ya no está disponible no sale
            talked.add(r.thread.clientId);
            threads.push({ ...biz, unread: r.unread, last: r.last, at: r.thread.lastAt });
        }
        const starters = [];
        for (const link of persons.listLinks(id)) {
            if (talked.has(link.clientId)) continue;
            const biz = bizOf(link.clientId);
            if (biz) starters.push(biz);
        }
        res.json({ threads, starters, unread: threads.reduce((s, t) => s + t.unread, 0) });
    });

    // Una conversación: los últimos mensajes (o los anteriores a `before`, o los nuevos después de `after`). Abrirla (sin before/after) la marca como leída.
    app.get('/api/public/mi/connect/with/:clientId', ...mid, (req, res) => {
        const ctx = linked(req, res); if (!ctx) return;
        const thread = cx.getThread(ctx.clientId, personId(req));
        if (!thread) return res.json({ business: ctx.biz, messages: [], hasMore: false, unread: 0 });
        const before = idOf(req.query.before); const after = idOf(req.query.after);
        let messages; let hasMore = false;
        if (after) messages = cx.listAfter(thread.id, after);
        else { const page = cx.listMessages(thread.id, { before }); messages = page.messages; hasMore = page.hasMore; }
        if (!before) cx.markRead(thread.id, 'person');
        res.json({ business: ctx.biz, messages: messages.map(msgBody), hasMore, unread: 0 });
    });
    app.post('/api/public/mi/connect/with/:clientId/read', ...mid, (req, res) => {
        const ctx = linked(req, res); if (!ctx) return;
        const thread = cx.getThread(ctx.clientId, personId(req));
        if (thread) cx.markRead(thread.id, 'person');
        res.json({ ok: true });
    });
    // Escribir: crea la conversación con el primer mensaje
    app.post('/api/public/mi/connect/with/:clientId', ...midWrite, (req, res) => {
        const ctx = linked(req, res); if (!ctx) return;
        const parsed = cn.readMessage(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const thread = cx.ensureThread(ctx.clientId, personId(req), ctx.link.customerId);
        if (cx.sentToday(thread.id, 'person') >= cn.PER_DAY_MAX) return bad(res, 'DAY_LIMIT', 429);
        const out = cx.addMessage(thread.id, 'person', parsed.text, { key: parsed.key });
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 400);
        res.status(out.duplicate ? 200 : 201).json({ message: msgBody(out.message), duplicate: !!out.duplicate });
    });

    return { meSummary, open, bizOf };
};
