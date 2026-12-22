'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 8 (lote 4): PERSONAS E INVITACIONES — las rutas del chat de una persona con otra (/api/public/mi/connect/people/*). endConnectRoutes.js las registra con UNA llamada y le pasa sus puertas.
//
//   · Conecta apagado => 403 CONN_OFF; sin la llave de cifrado buena => 503; y el chat de personas tiene su PROPIO interruptor (apagado por omisión): cerrado, 403 PEOPLE_OFF (la pantalla lo enseña con candado, no lo esconde).
//   · SOLO por invitación aceptada: el enlace lo crea una persona (un solo uso, 24 horas) y la otra lo acepta. Nadie se busca por celular ni por agenda: el celular de una persona jamás sale hacia la otra.
//   · Toda ruta con :id pregunta si la persona es UNA DE LAS DOS de esa conexión. Si no (id ajeno, inventado o ya borrado) contesta SIEMPRE lo mismo: 404 NOT_FOUND. Un código de invitación malo, vencido o ya usado contesta SIEMPRE lo mismo: 404 INVITE_INVALID.
//   · Bloquear: cada persona decide por sí misma. Quien bloquea deja de recibir y de poder escribir (409 BLOCKED hasta desbloquear); a la otra se le dice solo «ya no recibe mensajes por Conecta» (409 PERSON_BLOCKED) sin decir quién ni por qué. El reporte llega al equipo de Umbral sin quién reportó.
//   · Una persona DEMO solo puede mirar (su lista sale vacía); escribir lo decide endDemoRules.js y bloquea estas rutas.
//   · Todo texto del servidor sale como código; la página los escribe en su idioma. Los mensajes y tarjetas se guardan cifrados (no de punta a punta).
// ---------------------------------------------------------------------------
const cn = require('./endConnect');
const cs = require('./endConnectSpace');
const cp = require('./endConnectPeople');

module.exports = function registerEndConnectPeopleRoutes(app, deps) {
    const { endConnect: cx, endConnectPeople: px, access, gate, read, midWrite, writeLimiter, bad, idOf, personId, isDemo, limiter, open, prefBody, REPORTS_PER_DAY } = deps;
    const STATUS = { NOT_FOUND: 404, INVITE_INVALID: 404, BAD_CARD: 400, NOT_SHARED: 409, NO_SERVICE: 409, DAY_LIMIT: 429, EMPTY: 400, TOO_LONG: 400, CARD: 400, LEVEL: 400, LABEL_LONG: 400, CODE: 400, MAX_INVITES: 409, PEOPLE_FULL: 409, OWN_INVITE: 409, BLOCKED: 409, PERSON_BLOCKED: 409, REASON: 400, NOTE_LONG: 400, PREF: 400, NICK_LONG: 400, MUTE: 400, RECEIPTS: 400, BAD_REPLY: 400, OWN_CARD: 409 };
    const fail = (res, code) => bad(res, code, STATUS[code] || 400);
    const svcOn = (person, svc) => (access ? !!access.can(person.id, svc) : true);
    const SVC_OF = { event: 'calendar', note: 'notes' };
    // Puertas: las de Conecta + el interruptor propio del chat de personas
    const peopleGate = (req, res, next) => (cx.peopleEnabled() ? next() : bad(res, 'PEOPLE_OFF', 403));
    const mid = [...read, gate, peopleGate];
    const writeMid = [...midWrite, peopleGate];
    const inviteLimiter = limiter(60 * 60 * 1000, cp.INVITES_PER_HOUR);
    const tryLimiter = limiter(60 * 60 * 1000, cp.TRIES_PER_HOUR); // contra adivinar códigos: 30 por hora y por persona (el código tiene 80 bits)
    const wrap = (...chain) => [...read, ...chain, gate, peopleGate]; // los limitadores propios de cada ruta van antes de la puerta (ya con la persona de la sesión)

    // Lo que viaja con la bandeja (GET /connect/inbox): las conexiones y las invitaciones abiertas. Apagado o demo = vacío (con la bandera para pintar el candado)
    function inboxBody(person) {
        const on = cx.peopleEnabled();
        if (!on || person.isDemo) return { people: [], peopleInvites: [], peopleOn: on };
        return { people: px.listPeople(person.id), peopleInvites: px.listInvites(person.id), peopleOn: true };
    }
    const unreadOf = (person) => (!person.isDemo && cx.peopleEnabled() ? px.unreadForPerson(person.id) : 0);
    // La campana y el teléfono: lo nuevo de las conexiones NO silenciadas ni bloqueadas
    function noticesFor(person) {
        if (!open(person) || !cx.peopleEnabled() || person.isDemo) return [];
        return px.unreadNotices(person.id).map((m) => ({ key: `connect:p:${m.linkId}:${m.messageId}`, source: 'connect', kind: 'person-message', at: m.at, read: false, linkId: m.linkId, businessName: m.name, level: m.level, preview: m.text }));
    }
    const rowBody = (r) => r; // la fila ya sale armada por la base: nunca lleva celular, correo ni apodo privado
    // Una conexión del día a día: nada si es demo o si no es suya (404)
    const mineOr404 = (req, res) => {
        const id = idOf(req.params.id);
        const a = !isDemo(req) && id ? px.access(personId(req), id) : null;
        if (!a) { bad(res, 'NOT_FOUND', 404); return null; }
        return { id, a };
    };

    // ---- invitaciones ----
    // Crear: el código sale UNA vez (la página arma el enlace y el código para escanear); en la base solo queda su huella
    app.post('/api/public/mi/connect/people/invites', ...wrap(writeLimiter, inviteLimiter), (req, res) => {
        const parsed = cp.readInvite(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const out = px.createInvite(personId(req), parsed.label);
        if (out.error) return fail(res, out.error);
        res.status(201).json({ code: out.code, invite: out.invite, invites: px.listInvites(personId(req)) });
    });
    app.delete('/api/public/mi/connect/people/invites/:id(\\d+)', ...writeMid, (req, res) => {
        if (!px.cancelInvite(personId(req), idOf(req.params.id))) return bad(res, 'NOT_FOUND', 404);
        res.json({ invites: px.listInvites(personId(req)) });
    });
    // Antes de aceptar: solo el nombre de quien invita (la primera palabra y la inicial del apellido)
    app.post('/api/public/mi/connect/people/invite/preview', ...wrap(writeLimiter, tryLimiter), (req, res) => {
        const parsed = cp.readCode(req.body);
        if (parsed.code) return fail(res, 'CODE');
        const out = px.peekInvite(personId(req), parsed.value);
        if (out.error) return fail(res, out.error === 'OWN' ? 'OWN_INVITE' : out.error === 'BLOCKED' ? 'BLOCKED' : 'INVITE_INVALID');
        res.json({ from: out.from, already: out.already });
    });
    app.post('/api/public/mi/connect/people/invite/accept', ...wrap(writeLimiter, tryLimiter), (req, res) => {
        const parsed = cp.readCode(req.body);
        if (parsed.code) return fail(res, 'CODE');
        const out = px.acceptInvite(personId(req), parsed.value);
        if (out.error) return fail(res, out.error === 'OWN' ? 'OWN_INVITE' : out.error === 'BLOCKED' ? 'BLOCKED' : out.error === 'PEOPLE_FULL' ? 'PEOPLE_FULL' : 'INVITE_INVALID');
        res.status(out.already ? 200 : 201).json({ person: rowBody(px.rowById(personId(req), out.linkId)), already: !!out.already });
    });

    // «Mostrar cuándo leí» (de toda la persona, igual que en los Espacios; aquí se cambia sin necesitar Espacios): apagado, la otra persona no sabe cuándo leíste y tú tampoco ves su «visto»
    app.put('/api/public/mi/connect/people/receipts', ...writeMid, (req, res) => {
        const parsed = cs.readReceipts(req.body);
        if (parsed.code) return fail(res, parsed.code);
        res.json({ receipts: deps.setReceipts(personId(req), parsed.receipts) });
    });

    // ---- una conversación ----
    // Los mensajes (los últimos, o los anteriores a `before`, o los nuevos después de `after`). Abrirla (sin before/after) la marca como leída.
    app.get('/api/public/mi/connect/people/:id(\\d+)', ...mid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        const pid = personId(req); const before = idOf(req.query.before); const after = idOf(req.query.after);
        const page = px.listMessages(pid, ctx.id, { before, after });
        if (!page) return bad(res, 'NOT_FOUND', 404);
        px.markDelivered(pid, ctx.id);
        if (!before && !after && !ctx.a.mineBlocked) px.markRead(pid, ctx.id);
        const row = px.rowById(pid, ctx.id);
        const lv = px.levelOf(pid, ctx.id);
        res.json({ person: rowBody(row), messages: page.messages, hasMore: page.hasMore, notify: { level: lv || cs.LEVEL_DEFAULT, custom: !!lv }, receipts: deps.receiptsOf(pid) });
    });
    // Mandar un mensaje y/o una tarjeta
    app.post('/api/public/mi/connect/people/:id(\\d+)', ...writeMid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        const parsed = cs.readSpaceMessage(req.body);
        if (parsed.code) return fail(res, parsed.code);
        let card = null;
        if (parsed.card) {
            if (!svcOn(req.mi.person, SVC_OF[parsed.card.kind])) return fail(res, 'NO_SERVICE');
            const built = px.buildCard(personId(req), ctx.id, parsed.card.kind, parsed.card.id);
            if (built.error) return fail(res, built.error);
            card = built.card;
        }
        const out = px.addMessage(personId(req), ctx.id, { text: parsed.text, card, key: parsed.key });
        if (out.error) return fail(res, out.error);
        res.status(out.duplicate ? 200 : 201).json({ message: out.message, duplicate: !!out.duplicate });
    });
    // «Voy / No puedo» en una tarjeta de EVENTO que mandó la OTRA persona: { messageId, answer: 'yes' | 'no' | 'none' } → los conteos y su voto (un voto por persona; se cambia o se quita con 'none')
    app.put('/api/public/mi/connect/people/:id(\\d+)/reply', ...writeMid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        const parsed = cs.readReply(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const out = px.setEventReply(personId(req), ctx.id, parsed.messageId, parsed.answer);
        if (out.error) return fail(res, out.error);
        res.json({ reply: out.reply });
    });
    // Cuánto dice el aviso del teléfono de ESTA conversación: 'name' | 'full' | 'one' | 'mute'
    app.put('/api/public/mi/connect/people/:id(\\d+)/notify', ...writeMid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        const parsed = cs.readSpaceLevel(req.body);
        if (parsed.code) return fail(res, parsed.code);
        px.setLevel(personId(req), ctx.id, parsed.level);
        res.json({ notify: { level: px.levelOf(personId(req), ctx.id) || cs.LEVEL_DEFAULT, custom: true } });
    });
    // Lo que ve SOLO ella de esta conversación: apodo, color, fondo, fijar, silenciar (la misma personalización que en los negocios y los espacios)
    app.put('/api/public/mi/connect/people/:id(\\d+)/pref', ...writeMid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        const parsed = cn.readPref(req.body);
        if (parsed.code) return fail(res, parsed.code);
        res.json({ pref: prefBody(cx.setPref(personId(req), 'person', ctx.id, parsed.change)) });
    });
    // Lo que puede poner en una tarjeta de ESTA conversación: sus próximos eventos y SUS notas que ya compartió con esa persona (títulos y fechas, nunca el contenido)
    app.get('/api/public/mi/connect/people/:id(\\d+)/share', ...mid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        const today = typeof req.query.today === 'string' ? req.query.today : '';
        const out = px.shareables(personId(req), ctx.id, { today });
        if (!out) return bad(res, 'NOT_FOUND', 404);
        if (!svcOn(req.mi.person, 'calendar')) { out.events = []; out.eventsOn = false; }
        if (!svcOn(req.mi.person, 'notes')) { out.notes = []; out.notesOn = false; }
        res.json(out);
    });

    // ---- la ficha de la persona (maqueta 12): su nombre, su estado (si lo deja ver), lo que se han compartido en el chat y las acciones ----
    app.get('/api/public/mi/connect/people/:id(\\d+)/card', ...mid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        const pid = personId(req); const row = px.rowById(pid, ctx.id);
        const lv = px.levelOf(pid, ctx.id);
        res.json({ person: rowBody(row), shared: px.sharedIn(pid, ctx.id), pref: prefBody(cx.getPref(pid, 'person', ctx.id)), blocked: !!row.iBlocked, notify: { level: lv || cs.LEVEL_DEFAULT, custom: !!lv } });
    });

    // ---- bloquear y reportar / desbloquear ----
    app.post('/api/public/mi/connect/people/:id(\\d+)/block', ...writeMid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        const parsed = cn.readReport(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const pid = personId(req);
        const fresh = !ctx.a.mineBlocked;
        const row = px.setBlocked(pid, ctx.id, true);
        let reported = false;
        // Bloquear NUNCA se le niega (es su protección). El tope diario es solo de REPORTES para el equipo: pasado el tope, el bloqueo se hace igual y no se agrega otro reporte.
        if (fresh && cx.reportsSince(pid) < REPORTS_PER_DAY) { cx.reportPerson(pid, ctx.a.otherId, { reason: parsed.reason, note: parsed.note }); reported = true; }
        res.status(fresh ? 201 : 200).json({ blocked: true, person: rowBody(row), reported });
    });
    app.delete('/api/public/mi/connect/people/:id(\\d+)/block', ...writeMid, (req, res) => {
        const ctx = mineOr404(req, res); if (!ctx) return;
        res.json({ blocked: false, person: rowBody(px.setBlocked(personId(req), ctx.id, false)) });
    });

    return { inboxBody, unreadOf, noticesFor, peopleGate };
};
