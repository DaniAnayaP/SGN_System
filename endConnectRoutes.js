'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA (piezas 1, 2 y 3): las rutas de la PERSONA (/api/public/mi/connect/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
// Las rutas del negocio (su bandeja y sus comunicados en Mis clientes) viven en endConnectBusinessRoutes.js y las del equipo de SGN (el interruptor y el tope de comunicados) en endConnectAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Conecta es un servicio de UMBRAL como Notas y Calendario, pero NACE APAGADO (Daniel, 2026-12-19): mientras el interruptor global esté cerrado el servicio sale «Próximamente» en Servicios (endUmbralServicesDb.js) y
//     TODAS estas rutas contestan 403 CONN_OFF. Abierto, lo habilita la prueba o el contrato de la persona (access.can(persona, 'connect')).
//   · Sin la llave de cifrado CONNECT_ENC_KEY buena nada se lee ni se escribe (falla cerrado: 503). Los mensajes y los comunicados se guardan cifrados en el servidor; NO se promete cifrado de punta a punta.
//   · La persona escribe SOLO a los negocios donde ya es cliente (el vínculo de siempre) y que siguen disponibles; nunca a otra persona (eso es la pieza «Personas e invitaciones»).
//   · PIEZA 2 · comunicados: el negocio manda el mismo aviso a todos sus clientes ligados; la persona NO contesta dentro de él: da «Enterado» (queda anotado una sola vez) o se va a su chat. Solo ve los de negocios a los que SIGUE ligada.
//   · PIEZA 3 · avisos del teléfono: lo nuevo de Conecta (un mensaje del negocio, un comunicado sin «Enterado») sale en la campana y, si ella activó los avisos, en la pantalla de bloqueo con el nivel que eligió POR CONVERSACIÓN
//     («con el nombre», de fábrica; «completo»; «solo un aviso»). Nunca montos. El envío lo hace endPersonsPush.js con lo que `noticesFor` junta aquí.
//   · Toda ruta filtra por SU id de persona: ninguna ruta de un negocio, de administración o de SaaS lee estas tablas con otra identidad. Los errores salen como códigos; la página los escribe en su idioma.
//   · Una persona DEMO (endConnectDemo.js) ve un negocio de mentiras que vive solo en la memoria; nunca toca datos reales.
// ---------------------------------------------------------------------------
const cn = require('./endConnect');
const ep = require('./endPersons'); // los nombres de cada giro (GIRO_LABELS), los mismos de Aliados
const ec = require('./endCustomers');
const createDemo = require('./endConnectDemo');
const ce = require('./endConnectExport');

module.exports = function registerEndConnectRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endConnect: cx, endConnectSpace, endConnectPeople, endConnectBiz, bizAccess, logTableChange, endCustomers, endLearn, endCalendar, endNotes, spaceInfo, access, ecApi, withPerson, secure, pageLimiter } = deps;
    const demo = createDemo();
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 30); // 30 mensajes por minuto por persona: de sobra para escribir, poco para el abuso
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const langOf = (req) => (req.query && req.query.lang === 'en' ? 'en' : 'es'); // solo lo usa la demo (sus textos de mentira van en el idioma de la pantalla)
    const isDemo = (req) => !!req.mi.person.isDemo;

    // Puerta de cada ruta: sin interruptor abierto + prueba/contrato => 403 CONN_OFF; sin llave de cifrado buena => 503
    const open = (person) => (access ? access.can(person.id, 'connect') : cx.isEnabled());
    const keyCode = () => (cx.cryptoState() === 'bad' ? 'CONN_KEY_BAD' : 'CONN_KEY_MISSING');
    const keyGate = (req, res, next) => (cx.cryptoReady() ? next() : bad(res, keyCode(), 503));
    const gate = (req, res, next) => (open(req.mi.person) ? keyGate(req, res, next) : bad(res, 'CONN_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, gate];
    const midWrite = [...read, writeLimiter, gate];
    // PIEZAS 4 y 5 (lote 2): el chat de cada espacio y sus tarjetas; sus rutas viven en endConnectSpaceRoutes.js (usan estas mismas puertas)
    const sp = endConnectSpace ? require('./endConnectSpaceRoutes')(app, { endConnectSpace, spaceInfo, access, gate, read, midWrite, bad, idOf, personId, isDemo, demo, langOf, open }) : null;
    const spacesBody = (person, lang) => (sp ? sp.inboxOf(person, lang) : { spaces: [], spacesOn: false, receipts: true });

    // El negocio como lo ve la persona: su nombre y su marca PÚBLICOS (los mismos de su página). null = ya no está disponible
    function bizOf(clientId) {
        const view = ecApi ? ecApi.viewOfClient(clientId) : null;
        if (!view) return null;
        const giro = view.settings.giro;
        return { clientId, name: view.name, shortName: view.shortName, giro, giroLabel: ep.GIRO_LABELS[giro] || ep.GIRO_LABELS[ec.DEFAULT_GIRO], primary: view.primary, ink: view.ink, logoUrl: view.hasLogo ? `/n/${view.settings.token}/logo?v=${view.version}` : '' };
    }
    // El vínculo de esta persona con ese negocio y el negocio disponible; si no, ya contestó el error
    // Lote 3: un negocio que la persona BLOQUEÓ contesta 409 BLOCKED en todo (leer, escribir, avisos) salvo en la ficha, bloquear y desbloquear (allowBlocked)
    function linked(req, res, { allowBlocked = false } = {}) {
        const clientId = idOf(req.params.clientId);
        const link = clientId ? cx.linkOf(clientId, personId(req)) : null;
        if (!link) { bad(res, 'NOT_LINKED', 404); return null; }
        const biz = bizOf(clientId);
        if (!biz) { bad(res, 'BIZ_GONE', 409); return null; }
        if (!allowBlocked && cx.isBlocked(personId(req), clientId)) { bad(res, 'BLOCKED', 409); return null; }
        return { link, biz, clientId };
    }
    const msgBody = (m) => ({ id: m.id, side: m.side, text: m.text, at: m.at, by: m.side === 'biz' ? m.senderName : '' });
    // Un comunicado como lo ve la persona (full = con el texto completo; si no, solo una vista previa para la bandeja)
    const annBody = (a, biz, full) => ({ id: a.id, clientId: a.clientId, business: biz, title: a.title, ...(full ? { text: a.text } : { preview: cn.preview(a.text) }), at: a.at, enterado: !!a.enteradoAt, enteradoAt: a.enteradoAt });
    const notifyOf = (req, clientId) => { const custom = cx.levelOf(personId(req), clientId); return { level: custom || cn.NOTIFY_DEFAULT, custom: !!custom }; };
    // PIEZAS 6 y 7 (lote 3): personalizar, ficha, bloquear y reportar, estado y «No molestar», buscador (endConnectPrefRoutes.js, con estas mismas puertas)
    const pf = require('./endConnectPrefRoutes')(app, { endConnect: cx, endConnectSpace, endConnectPeople, endCustomers, endLearn, endCalendar, endNotes, access, gate, read, midWrite, bad, idOf, personId, isDemo, demo, langOf, linked, bizOf, notifyOf, listLinks: (id) => persons.listLinks(id), spacesOn: (person) => (sp ? sp.spacesOn(person) : false) });
    // PIEZA 8 (lote 4): personas e invitaciones — el chat de una persona con otra, solo por invitación aceptada y con su PROPIO interruptor (apagado por omisión). Sus rutas viven en endConnectPeopleRoutes.js
    const pp = endConnectPeople ? require('./endConnectPeopleRoutes')(app, { endConnect: cx, endConnectPeople, access, gate, read, midWrite, writeLimiter, bad, idOf, personId, isDemo, limiter, open, prefBody: pf.prefBody, REPORTS_PER_DAY: pf.REPORTS_PER_DAY, receiptsOf: (id) => (endConnectSpace ? endConnectSpace.receiptsOf(id) : true), setReceipts: (id, on) => (endConnectSpace ? endConnectSpace.setReceipts(id, on) : true) }) : null;
    // PIEZA 9 (lote 4): «Tu negocio desde la misma app» — la persona que ligó una cuenta del negocio con un código atiende «Mensajes de clientes» desde la App 2. Sus rutas viven en endConnectBizRoutes.js
    const bzr = endConnectBiz && bizAccess ? require('./endConnectBizRoutes')(app, { endConnect: cx, endConnectBiz, bizAccess, logTableChange, gate, read, midWrite, writeLimiter, bad, idOf, personId, isDemo, limiter, bizOf }) : null;

    // Lo que /me le cuenta a la página: si debe enseñar el servicio y cuántas cosas esperan (mensajes sin leer + comunicados sin «Enterado»; solo el número, nunca texto)
    // ¿Tiene algo suyo en Conecta? (para enseñar «Mis datos de Conecta» en Almacenamiento y datos, AUNQUE el servicio esté apagado: es SU dato). La demo no guarda nada real.
    const hasOwnData = (person) => { if (person.isDemo) return false; try { return cx.hasData(person.id) || (endConnectSpace ? endConnectSpace.hasData(person.id) : false) || (endConnectPeople ? endConnectPeople.hasData(person.id) : false); } catch (e) { return false; } };
    const meSummary = (person) => {
        const on = open(person) && cx.cryptoReady();
        if (!on) return { visible: false, unread: 0, hasData: hasOwnData(person) };
        if (person.isDemo) return { visible: true, unread: demo.unread(person), hasData: false };
        return { visible: true, hasData: hasOwnData(person), unread: cx.unreadForPerson(person.id) + cx.pendingAnnouncementsOf(person.id) + (sp ? sp.unreadOf(person) : 0) + (pp ? pp.unreadOf(person) : 0) };
    };

    app.get('/api/public/mi/connect/status', ...mid, (req, res) => res.json({ enabled: true, unread: isDemo(req) ? demo.unread(req.mi.person) : cx.unreadForPerson(personId(req)) + (sp ? sp.unreadOf(req.mi.person) : 0) + (pp ? pp.unreadOf(req.mi.person) : 0), peopleOn: cx.peopleEnabled(), pending: isDemo(req) ? 0 : cx.pendingAnnouncementsOf(personId(req)), sizes: { text: cn.TEXT_MAX, page: cn.PAGE_SIZE, announcement: cn.ANN_TEXT_MAX } }));

    // La bandeja: sus conversaciones (más reciente primero), los comunicados de sus negocios y los negocios ligados con los que todavía no ha escrito
    app.get('/api/public/mi/connect/inbox', ...mid, (req, res) => {
        if (isDemo(req)) return res.json({ ...demo.inbox(req.mi.person, langOf(req)), ...spacesBody(req.mi.person, langOf(req)), ...(pp ? pp.inboxBody(req.mi.person) : {}), prefs: { biz: {}, space: {}, person: {} }, blocked: [], presence: pf.presenceBody({ state: 'available', until: '', visibleTo: 'people', dnd: false }) });
        const id = personId(req);
        const rows = cx.inboxOfPerson(id);
        const blockedSet = new Set(cx.blockedIds(id));
        const threads = []; const talked = new Set();
        for (const r of rows) {
            const biz = bizOf(r.thread.clientId);
            if (!biz) continue; // un negocio que ya no está disponible no sale
            talked.add(r.thread.clientId);
            threads.push({ ...biz, unread: r.unread, last: r.last, at: r.thread.lastAt });
        }
        const starters = [];
        const blocked = [];
        for (const link of persons.listLinks(id)) {
            if (blockedSet.has(link.clientId)) { const b = bizOf(link.clientId); if (b) blocked.push(b); continue; } // los bloqueados salen en su propia lista (para desbloquear)
            if (talked.has(link.clientId)) continue;
            const biz = bizOf(link.clientId);
            if (biz) starters.push(biz);
        }
        const bizCache = new Map(); const bizFor = (clientId) => { if (!bizCache.has(clientId)) bizCache.set(clientId, bizOf(clientId)); return bizCache.get(clientId); };
        const announcements = [];
        for (const a of cx.listAnnouncementsOfPerson(id)) { const biz = bizFor(a.clientId); if (biz) announcements.push(annBody(a, biz, false)); }
        res.json({ threads, starters, unread: threads.reduce((s, t) => s + t.unread, 0), announcements, pending: announcements.filter((a) => !a.enterado).length, ...spacesBody(req.mi.person, langOf(req)), ...(pp ? pp.inboxBody(req.mi.person) : {}), prefs: cx.listPrefs(id), blocked, presence: pf.presenceBody(cx.getStatus(id)) });
    });

    // Una conversación: los últimos mensajes (o los anteriores a `before`, o los nuevos después de `after`). Abrirla (sin before/after) la marca como leída.
    app.get('/api/public/mi/connect/with/:clientId', ...mid, (req, res) => {
        if (isDemo(req)) return demo.isDemoClient(idOf(req.params.clientId)) ? res.json(demo.thread(req.mi.person, langOf(req))) : bad(res, 'NOT_LINKED', 404);
        const ctx = linked(req, res); if (!ctx) return;
        const thread = cx.getThread(ctx.clientId, personId(req));
        const notify = notifyOf(req, ctx.clientId);
        if (!thread) return res.json({ business: ctx.biz, messages: [], hasMore: false, unread: 0, notify });
        const before = idOf(req.query.before); const after = idOf(req.query.after);
        let messages; let hasMore = false;
        if (after) messages = cx.listAfter(thread.id, after);
        else { const page = cx.listMessages(thread.id, { before }); messages = page.messages; hasMore = page.hasMore; }
        if (!before) cx.markRead(thread.id, 'person');
        res.json({ business: ctx.biz, messages: messages.map(msgBody), hasMore, unread: 0, notify });
    });
    app.post('/api/public/mi/connect/with/:clientId/read', ...mid, (req, res) => {
        if (isDemo(req)) return res.json({ ok: true });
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
        if (!out.duplicate && endConnectBiz) endConnectBiz.reopen(thread.id); // lote 4: si el negocio ya la daba por «resuelta» y el cliente vuelve a escribir, se reabre sola
        res.status(out.duplicate ? 200 : 201).json({ message: msgBody(out.message), duplicate: !!out.duplicate });
    });

    // PIEZA 3 · cuánto dice el aviso del teléfono de ESTA conversación: { level: 'name' | 'full' | 'one' } (de fábrica «con el nombre»)
    app.put('/api/public/mi/connect/with/:clientId/notify', ...midWrite, (req, res) => {
        const ctx = linked(req, res); if (!ctx) return;
        const parsed = cn.readLevel(req.body);
        if (parsed.code) return bad(res, parsed.code);
        cx.setLevel(personId(req), ctx.clientId, parsed.level);
        res.json({ notify: notifyOf(req, ctx.clientId) });
    });

    // PIEZA 2 · los comunicados de UN negocio (con su texto completo), los más nuevos primero. Aquí no se contesta: la pantalla enseña «Enterado» y un atajo a la conversación.
    app.get('/api/public/mi/connect/with/:clientId/announcements', ...mid, (req, res) => {
        if (isDemo(req)) return demo.isDemoClient(idOf(req.params.clientId)) ? res.json(demo.announcements(req.mi.person, langOf(req))) : bad(res, 'NOT_LINKED', 404);
        const ctx = linked(req, res); if (!ctx) return;
        res.json({ business: ctx.biz, announcements: cx.listAnnouncementsOfPerson(personId(req), { clientId: ctx.clientId, limit: 30 }).map((a) => annBody(a, ctx.biz, true)) });
    });
    app.get('/api/public/mi/connect/announcements/:id', ...mid, (req, res) => {
        if (isDemo(req)) { const out = demo.announcement(req.mi.person, idOf(req.params.id), langOf(req)); return out ? res.json(out) : bad(res, 'NOT_FOUND', 404); }
        const a = cx.getAnnouncementOfPerson(personId(req), idOf(req.params.id));
        if (!a) return bad(res, 'NOT_FOUND', 404);
        const biz = bizOf(a.clientId);
        if (!biz) return bad(res, 'BIZ_GONE', 409);
        res.json({ announcement: annBody(a, biz, true) });
    });
    // «Enterado»: se anota una sola vez (volver a tocarlo no cambia nada). Devuelve el comunicado ya al día.
    app.post('/api/public/mi/connect/announcements/:id/enterado', ...midWrite, (req, res) => {
        if (isDemo(req)) { const out = demo.enterado(req.mi.person, idOf(req.params.id), langOf(req)); return out ? res.json(out) : bad(res, 'NOT_FOUND', 404); }
        const a = cx.markEnterado(personId(req), idOf(req.params.id));
        if (!a) return bad(res, 'NOT_FOUND', 404);
        const biz = bizOf(a.clientId);
        if (!biz) return bad(res, 'BIZ_GONE', 409);
        res.json({ announcement: annBody(a, biz, true) });
    });

    // PIEZA 3 · lo nuevo de Conecta para la campana y el teléfono (lo junta endNoticesRoutes.js y lo manda endPersonsPush.js): un mensaje del negocio sin leer por conversación y los comunicados sin «Enterado».
    // Lo leído en el chat o con «Enterado» deja de salir. El texto del mensaje solo viaja si la persona pidió el aviso «completo» de esa conversación.
    function noticesFor(person) {
        if (!open(person) || !cx.cryptoReady()) return [];
        if (person.isDemo) return demo.notices(person);
        if (cx.dndActive(person.id)) return []; // «No molestar» (pieza 7): ni campana ni teléfono hasta la hora que ella eligió; lo que llegó se ve al abrir Conecta
        const out = []; const cache = new Map();
        const bizFor = (clientId) => { if (!cache.has(clientId)) cache.set(clientId, bizOf(clientId)); return cache.get(clientId); };
        for (const m of cx.unreadMessageNotices(person.id)) {
            const biz = bizFor(m.clientId); if (!biz) continue;
            out.push({ key: `connect:m:${m.threadId}:${m.messageId}`, source: 'connect', kind: 'message', at: m.at, read: false, clientId: m.clientId, businessName: biz.name, level: m.level, preview: m.text });
        }
        for (const a of cx.listAnnouncementsOfPerson(person.id, { onlyPending: true, limit: 20 })) {
            const biz = bizFor(a.clientId); if (!biz) continue;
            out.push({ key: `connect:a:${a.id}`, source: 'connect', kind: 'announcement', at: a.at, read: false, clientId: a.clientId, businessName: biz.name, level: cx.levelOf(person.id, a.clientId), title: a.title });
        }
        if (sp) out.push(...sp.noticesFor(person));
        if (pp) out.push(...pp.noticesFor(person));
        return out;
    }

    // ---- «Mis datos de Conecta»: descargar lo que la persona escribió (texto). SIN la puerta del servicio (es SU dato: sirve aunque Conecta esté apagado), pero con la llave de cifrado buena (sin ella no se puede leer) ----
    const exportLimiter = limiter(60 * 60 * 1000, 10);
    const nickOf = (id, kind, ref) => { try { const p = cx.getPref(id, kind, ref); return p && p.nick ? p.nick : ''; } catch (e) { return ''; } };
    function exportData(person, lang) {
        const X = ce.TXT[lang];
        const id = person.id;
        const empty = { spaces: [], people: [], biz: [], replies: [], capped: {} };
        if (person.isDemo) return empty; // la demo no guarda nada real
        const CAP = ce.EXPORT_CAP;
        const out = { ...empty };
        // Espacios: solo su texto y sus tarjetas; el nombre del espacio solo mientras siga dentro (si ya salió, no se le enseña)
        const spRows = endConnectSpace ? endConnectSpace.exportOf(id, CAP) : [];
        const spName = new Map();
        const spaceNameOf = (sid) => { if (!spName.has(sid)) { const a = endConnectSpace.access(id, sid); spName.set(sid, a && a.space && a.space.name ? String(a.space.name) : X.goneSpace); } return spName.get(sid); };
        out.spaces = ce.group(spRows, (r) => r.spaceId, (k) => ({ name: spaceNameOf(k), nick: nickOf(id, 'space', k) }));
        if (spRows.length >= CAP) out.capped.spaces = CAP;
        // Chats con personas: el nombre con el que la otra persona sale hoy en la bandeja
        const ppRows = endConnectPeople ? endConnectPeople.exportOf(id, CAP) : [];
        const ppName = new Map();
        const personNameOf = (lid) => { if (!ppName.has(lid)) { const a = endConnectPeople.access(id, lid); ppName.set(lid, a ? (endConnectPeople.liveName(a.otherId) || X.noName) : X.gone); } return ppName.get(lid); };
        out.people = ce.group(ppRows, (r) => r.connectionId, (k) => ({ name: personNameOf(k), nick: nickOf(id, 'person', k) }));
        if (ppRows.length >= CAP) out.capped.people = CAP;
        // Chats con negocios: el nombre PÚBLICO del negocio (el mismo de su página)
        const bzRows = cx.exportOf(id, CAP);
        const bzName = new Map();
        const bizNameOf = (cid) => { if (!bzName.has(cid)) { const b = bizOf(cid); bzName.set(cid, b ? b.name : X.goneBiz); } return bzName.get(cid); };
        out.biz = ce.group(bzRows, (r) => r.clientId, (k) => ({ name: bizNameOf(k), nick: nickOf(id, 'biz', k) }));
        if (bzRows.length >= CAP) out.capped.biz = CAP;
        // Sus respuestas «Voy / No puedo» (solo SU respuesta; nunca cuántas personas respondieron ni quiénes)
        const rp = [];
        if (endConnectSpace) endConnectSpace.exportReplies(id, ce.REPLIES_CAP).forEach((r) => rp.push({ ...r, name: spaceNameOf(r.spaceId) }));
        if (endConnectPeople) endConnectPeople.exportReplies(id, ce.REPLIES_CAP).forEach((r) => rp.push({ ...r, name: personNameOf(r.connectionId) }));
        rp.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
        out.replies = rp.slice(-ce.REPLIES_CAP);
        if (rp.length > ce.REPLIES_CAP) out.capped.replies = ce.REPLIES_CAP;
        return out;
    }
    app.get('/api/public/mi/connect/export', ...read, exportLimiter, keyGate, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        let text;
        try { text = ce.buildText(exportData(req.mi.person, lang), lang); } catch (e) { return bad(res, 'ERROR', 500); }
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-connect-data' : 'mis-datos-de-conecta'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(text);
    });

    return { meSummary, open, bizOf, noticesFor };
};
