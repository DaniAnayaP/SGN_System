'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZAS 6 y 7 (lote 3): personalizar una conversación, la ficha del negocio, bloquear y reportar, tu estado y «No molestar», y el buscador.
// endConnectRoutes.js las registra con UNA llamada (como las del chat de los espacios) y le pasa sus puertas: Conecta apagado => 403 CONN_OFF; sin la llave de cifrado buena => 503.
//
//   · Todo lo de aquí es SOLO de la persona de la sesión (su apodo, color, fondo, silencio, fijadas, bloqueos y estado). Nadie más lo ve: ni el negocio, ni el equipo de Umbral (el equipo solo ve los REPORTES, sin quién los mandó).
//   · Una conversación o un espacio que no es de ella (otro negocio, un espacio donde no está) contesta SIEMPRE lo mismo: 404 (NOT_LINKED / NOT_FOUND). Nadie adivina ids ajenos.
//   · Bloquear a un negocio = deja de recibir sus mensajes, avisos y comunicados (el servidor los filtra: no es solo cosa de la pantalla) y no le puede escribir hasta desbloquearlo; queda un reporte para el equipo de Umbral.
//   · Un negocio NUNCA ve el estado de la persona (decisión 9 de la maqueta); «Mis personas» llega con las invitaciones.
//   · El buscador mira SOLO lo de ella: sus conversaciones con negocios no bloqueados, sus espacios (desde que entró) y los títulos de lo suyo en Calendario y Notas. Nada de otras personas.
//   · Una persona DEMO solo puede leer (la ficha y la búsqueda salen vacías); escribir lo decide endDemoRules.js y bloquea estas rutas.
// ---------------------------------------------------------------------------
const cn = require('./endConnect');
const ec = require('./endCustomers');

module.exports = function registerEndConnectPrefRoutes(app, deps) {
    const { endConnect: cx, endConnectSpace: sx, endConnectPeople: px, endCustomers, endLearn, endCalendar, endNotes, access, gate, read, midWrite, bad, idOf, personId, isDemo, demo, langOf, linked, bizOf, spacesOn, notifyOf } = deps;
    const mid = [...read, gate];
    const STATUS = { PREF: 400, NICK_LONG: 400, CARD: 400, MUTE: 400, REASON: 400, NOTE_LONG: 400, STATE: 400, UNTIL: 400, VISIBLE: 400, QUERY: 400, NOT_FOUND: 404 };
    const fail = (res, code) => bad(res, code, STATUS[code] || 400);
    const spacesGate = (req, res, next) => (spacesOn(req.mi.person) ? next() : bad(res, 'SPACES_OFF', 403));
    const svcOn = (person, svc) => (access ? !!access.can(person.id, svc) : false);
    const REPORTS_PER_DAY = 5; // * tope mío: reportes nuevos al equipo por persona por día (el bloqueo en sí no tiene tope)

    const prefBody = (p) => (p ? { nick: p.nick, color: p.color, bg: p.bg, pin: p.pin, muteUntil: p.muted ? p.muteUntil : '', muted: p.muted } : { nick: '', color: '', bg: '', pin: false, muteUntil: '', muted: false });
    const presenceBody = (st) => ({ state: st.state, until: st.until, visibleTo: st.visibleTo, dnd: st.dnd });

    // ---- PIEZA 6 · lo que ve SOLO ella de cada conversación: apodo, color, fondo, fijar, silenciar ----
    app.put('/api/public/mi/connect/with/:clientId/pref', ...midWrite, (req, res) => {
        const ctx = linked(req, res); if (!ctx) return;
        const parsed = cn.readPref(req.body);
        if (parsed.code) return fail(res, parsed.code);
        res.json({ pref: prefBody(cx.setPref(personId(req), 'biz', ctx.clientId, parsed.change)) });
    });
    app.put('/api/public/mi/connect/space/:id/pref', ...midWrite, spacesGate, (req, res) => {
        const id = idOf(req.params.id); const pid = personId(req);
        if (!id || !sx || !sx.access(pid, id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = cn.readPref(req.body);
        if (parsed.code) return fail(res, parsed.code);
        res.json({ pref: prefBody(cx.setPref(pid, 'space', id, parsed.change)) });
    });

    // ---- La ficha del negocio (maqueta 13): lo que ella ya le dio, lo que tiene ligado a sus servicios con ese negocio y las acciones. «Mis facturas» no sale: Facturas todavía no se liga a un negocio de Conecta. ----
    app.get('/api/public/mi/connect/card/:clientId', ...mid, (req, res) => {
        if (isDemo(req)) {
            if (!demo.isDemoClient(idOf(req.params.clientId))) return bad(res, 'NOT_LINKED', 404);
            return res.json({ business: demo.business(langOf(req)), shared: { name: '', phone: '' }, appointments: { count: 0, items: [] }, videos: { count: 0, items: [] }, pref: prefBody(null), blocked: false, notify: { level: cn.NOTIFY_DEFAULT, custom: false } });
        }
        const ctx = linked(req, res, { allowBlocked: true }); if (!ctx) return;
        const person = req.mi.person; const nowMs = Date.now();
        const customer = endCustomers ? endCustomers.getCustomer(ctx.clientId, ctx.link.customerId) : null;
        let appts = { count: 0, items: [] };
        if (endCustomers && customer) {
            const { upcoming } = endCustomers.listCustomerAppointments(ctx.clientId, ctx.link.customerId, nowMs);
            appts = { count: upcoming.length, items: upcoming.slice(0, 3).map((a) => ({ id: a.id, status: a.status, date: a.date, time: a.time, startsAt: a.startsAt, serviceName: a.serviceName, staffName: a.staffName, siteName: a.siteName })) };
        }
        let vids = { count: 0, items: [] };
        if (endLearn) {
            const list = endLearn.listForPerson(person.id, new Set([ctx.clientId]));
            vids = { count: list.length, items: list.slice(0, 3).map((v) => ({ id: v.id, title: v.title })) };
        }
        res.json({
            business: ctx.biz, shared: { name: customer ? customer.name : '', phone: customer ? ec.maskPhone(customer.phone) : '' },
            appointments: appts, videos: vids, pref: prefBody(cx.getPref(person.id, 'biz', ctx.clientId)), blocked: cx.isBlocked(person.id, ctx.clientId), notify: notifyOf(req, ctx.clientId),
        });
    });

    // ---- Bloquear y reportar / desbloquear ----
    app.post('/api/public/mi/connect/with/:clientId/block', ...midWrite, (req, res) => {
        const ctx = linked(req, res, { allowBlocked: true }); if (!ctx) return;
        const parsed = cn.readReport(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const pid = personId(req);
        // Bloquear NUNCA se le niega a la persona (es su protección). El tope diario es solo de REPORTES para el equipo: pasado el tope, el bloqueo se hace igual y no se agrega otro reporte.
        const out = cx.blockBusiness(pid, ctx.clientId, { reason: parsed.reason, note: parsed.note, businessName: ctx.biz.name, report: cx.reportsSince(pid) < REPORTS_PER_DAY });
        res.status(out.fresh ? 201 : 200).json({ blocked: true, business: ctx.biz, reported: out.reported });
    });
    app.delete('/api/public/mi/connect/with/:clientId/block', ...midWrite, (req, res) => {
        const ctx = linked(req, res, { allowBlocked: true }); if (!ctx) return;
        cx.unblockBusiness(personId(req), ctx.clientId);
        res.json({ blocked: false, business: ctx.biz });
    });

    // ---- PIEZA 7 · tu estado y «No molestar» ----
    app.get('/api/public/mi/connect/presence', ...mid, (req, res) => res.json({ presence: isDemo(req) ? presenceBody({ state: 'available', until: '', visibleTo: 'people', dnd: false }) : presenceBody(cx.getStatus(personId(req))) }));
    app.put('/api/public/mi/connect/presence', ...midWrite, (req, res) => {
        const parsed = cn.readStatus(req.body);
        if (parsed.code) return fail(res, parsed.code);
        res.json({ presence: presenceBody(cx.setStatus(personId(req), parsed)) });
    });

    // ---- PIEZA 7 · el buscador: mensajes (negocios y espacios), negocios por nombre o apodo, y títulos de lo suyo en Calendario y Notas ----
    app.get('/api/public/mi/connect/search', ...mid, (req, res) => {
        const parsed = cn.readQuery(typeof req.query.q === 'string' ? req.query.q : '');
        if (parsed.code) return fail(res, parsed.code);
        const empty = { q: parsed.q, messages: [], spaces: [], businesses: [], people: [], peopleMessages: [], services: { events: [], notes: [], locked: [] } };
        if (isDemo(req)) return res.json(empty);
        const person = req.mi.person; const pid = person.id; const norm = parsed.norm;
        const prefs = cx.listPrefs(pid);
        // los negocios de la persona (para el nombre y la marca de cada resultado)
        const cache = new Map(); const biz = (clientId) => { if (!cache.has(clientId)) cache.set(clientId, bizOf(clientId)); return cache.get(clientId); };
        const messages = [];
        for (const h of cx.searchMessages(pid, norm)) {
            const b = biz(h.clientId); if (!b) continue;
            messages.push({ clientId: h.clientId, business: b, nick: (prefs.biz[h.clientId] || {}).nick || '', messageId: h.messageId, side: h.side, at: h.at, snippet: cn.snippet(h.text, norm) });
        }
        const spaces = spacesOn(person) && sx ? sx.searchMessages(pid, norm).map((h) => ({ spaceId: h.spaceId, name: h.spaceName, messageId: h.messageId, at: h.at, by: h.by, mine: h.mine, snippet: cn.snippet(h.text, norm) })) : [];
        // negocios (no bloqueados) cuyo nombre o apodo coincide
        const businesses = [];
        const blocked = new Set(cx.blockedIds(pid));
        for (const link of (deps.listLinks ? deps.listLinks(pid) : [])) {
            if (blocked.has(link.clientId)) continue;
            const b = biz(link.clientId); if (!b) continue;
            const nick = (prefs.biz[link.clientId] || {}).nick || '';
            if (cn.fold(`${b.name} ${b.shortName || ''} ${nick}`).includes(norm)) businesses.push({ ...b, nick });
        }
        // lote 4: las personas conectadas (por nombre o apodo) y sus mensajes; solo con el chat de personas abierto
        const peopleOn = !!(px && cx.peopleEnabled());
        const people = peopleOn ? px.searchPeople(pid, norm, prefs.person) : [];
        const peopleMessages = peopleOn ? px.searchMessages(pid, norm).map((h) => ({ id: h.linkId, name: h.name, nick: (prefs.person[h.linkId] || {}).nick || '', messageId: h.messageId, mine: h.mine, at: h.at, snippet: cn.snippet(h.text, norm) })) : [];
        const services = { events: [], notes: [], locked: [] };
        if (endCalendar && svcOn(person, 'calendar')) {
            const day = (ms) => new Date(ms).toISOString().slice(0, 10); const now = Date.now();
            services.events = endCalendar.eventsIn(pid, day(now - 60 * 86400000), day(now + 366 * 86400000)).filter((e) => cn.fold(e.title).includes(norm)).slice(0, 5)
                .map((e) => ({ id: e.id, title: e.title, day: e.day, time: e.startTime || '' }));
        }
        if (endNotes && svcOn(person, 'notes')) {
            services.notes = endNotes.listNotes(pid, { q: parsed.q, limit: 5 }).notes.map((n) => ({ id: n.id, title: n.title, snippet: n.snippet }));
        }
        if (access && !svcOn(person, 'invoices')) services.locked.push('invoices'); // Facturas sin contratar: sale con candado (no se esconde)
        res.json({ q: parsed.q, messages, spaces, businesses, people, peopleMessages, services });
    });

    return { prefBody, presenceBody, REPORTS_PER_DAY };
};
