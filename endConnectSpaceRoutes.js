'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZAS 4 y 5 (lote 2): las rutas del CHAT DE UN ESPACIO (/api/public/mi/connect/space/*). endConnectRoutes.js las registra con UNA llamada y le pasa lo que ya tiene (el interruptor de
// Conecta, la llave de cifrado, los topes de ritmo y la persona de la sesión). Reglas que se cumplen aquí, en el servidor:
//   · Conecta apagado => 403 CONN_OFF; sin la llave de cifrado buena => 503. Y además hace falta Espacios (Plan Equipo) a la vista para esa persona (su prueba o su contrato + el aviso de Finanzas aceptado): si no, 403 SPACES_OFF
//     (la página lo enseña con candado, no lo esconde).
//   · Toda ruta pregunta a Espacios si la persona SIGUE dentro de ese espacio ACTIVO. Si no (nunca entró, salió, la quitaron o el espacio ya no existe) la respuesta es la MISMA: 404 NOT_FOUND. Nadie adivina espacios ajenos.
//   · Una tarjeta se valida con lo que la persona TIENE de verdad (su evento, su nota ya compartida con TODO el espacio) y su servicio disponible. Nunca hay tarjetas de dinero.
//   · Una persona DEMO ve un espacio de mentiras que vive solo en la memoria (endConnectDemo.js); escribir o cambiar un aviso le contesta DEMO_LIMIT (lo decide endDemoRules.js, que no deja pasar estas rutas de escritura).
// ---------------------------------------------------------------------------
const cs = require('./endConnectSpace');

module.exports = function registerEndConnectSpaceRoutes(app, deps) {
    const { endConnectSpace: sx, spaceInfo, access, gate, read, midWrite, bad, idOf, personId, isDemo, demo, langOf, open } = deps;
    const STATUS = { NOT_FOUND: 404, BAD_CARD: 400, NOT_SHARED: 409, NO_SERVICE: 409, DAY_LIMIT: 429, EMPTY: 400, TOO_LONG: 400, CARD: 400, LEVEL: 400, RECEIPTS: 400, BAD_REPLY: 400, OWN_CARD: 409 };
    // Espacios a la vista para ESTA persona (su prueba o su contrato y su aviso aceptado); si no, la página enseña el candado y la razón
    const spacesOn = (person) => { try { return !!(spaceInfo && spaceInfo(person).visible); } catch (e) { return false; } };
    const spacesGate = (req, res, next) => (req.mi.person.isDemo || spacesOn(req.mi.person) ? next() : bad(res, 'SPACES_OFF', 403)); // la demo ve su espacio de mentiras sin pedir Espacios
    const mid = [...read, gate, spacesGate];
    const writeMid = [...midWrite, spacesGate]; // midWrite = [...read, writeLimiter, gate] (el ritmo y la puerta de Conecta) + la de Espacios
    // El servicio de la tarjeta (Calendario o Notas) tiene que estar a la vista para quien la manda; quien la recibe ve el resumen aunque no lo tenga (abrirla sí pide el servicio)
    const svcOn = (person, svc) => (access ? !!access.can(person.id, svc) : true);
    const SVC_OF = { event: 'calendar', note: 'notes' };
    const fail = (res, code) => bad(res, code, STATUS[code] || 400);

    // Los espacios de la persona para la bandeja (los que ya tienen mensajes salen como filas; todos sirven para «＋ Nuevo mensaje»), más lo que la página necesita para pintar el candado
    function inboxOf(person, lang) {
        if (person.isDemo) return { ...demo.spaceInbox(person, lang), spacesOn: true, receipts: true };
        const on = spacesOn(person);
        return { spaces: on ? sx.inbox(person.id) : [], spacesOn: on, receipts: sx.receiptsOf(person.id) };
    }
    const unreadOf = (person) => (!person.isDemo && spacesOn(person) ? sx.unreadForPerson(person.id) : 0);

    // Un espacio: sus mensajes (los últimos, o los anteriores a `before`, o los nuevos después de `after`). Abrirlo (sin before/after) lo marca como leído.
    app.get('/api/public/mi/connect/space/:id', ...mid, (req, res) => {
        if (isDemo(req)) return demo.isDemoSpace(idOf(req.params.id)) ? res.json(demo.space(req.mi.person, langOf(req))) : bad(res, 'NOT_FOUND', 404);
        const id = idOf(req.params.id); const pid = personId(req);
        const before = idOf(req.query.before); const after = idOf(req.query.after);
        const page = id ? sx.listMessages(pid, id, { before, after }) : null;
        if (!page) return bad(res, 'NOT_FOUND', 404);
        const a = sx.access(pid, id);
        sx.markDelivered(pid, id);
        if (!before && !after) sx.markRead(pid, id);
        const level = sx.levelOf(pid, id);
        res.json({ space: { id, name: a.space.name, members: page.members }, messages: page.messages, hasMore: page.hasMore, notify: { level: level || cs.LEVEL_DEFAULT, custom: !!level }, receipts: sx.receiptsOf(pid) });
    });
    // Mandar un mensaje y/o una tarjeta
    app.post('/api/public/mi/connect/space/:id', ...writeMid, (req, res) => {
        const id = idOf(req.params.id); const pid = personId(req);
        if (!id || !sx.access(pid, id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = cs.readSpaceMessage(req.body);
        if (parsed.code) return fail(res, parsed.code);
        let card = null;
        if (parsed.card) {
            if (!svcOn(req.mi.person, SVC_OF[parsed.card.kind])) return fail(res, 'NO_SERVICE');
            const built = sx.buildCard(pid, id, parsed.card.kind, parsed.card.id);
            if (built.error) return fail(res, built.error);
            card = built.card;
        }
        const out = sx.addMessage(pid, id, { text: parsed.text, card, key: parsed.key });
        if (out.error) return fail(res, out.error);
        res.status(out.duplicate ? 200 : 201).json({ message: out.message, duplicate: !!out.duplicate });
    });
    // «Voy / No puedo» en una tarjeta de EVENTO de otra persona de ESTE espacio: { messageId, answer: 'yes' | 'no' | 'none' } → los conteos (sin nombres) y su voto. Un voto por persona; se cambia o se quita con 'none'
    app.put('/api/public/mi/connect/space/:id/reply', ...writeMid, (req, res) => {
        const id = idOf(req.params.id); const pid = personId(req);
        if (!id || !sx.access(pid, id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = cs.readReply(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const out = sx.setEventReply(pid, id, parsed.messageId, parsed.answer);
        if (out.error) return fail(res, out.error);
        res.json({ reply: out.reply });
    });
    // Cuánto dice el aviso del teléfono de ESTE espacio: 'name' | 'full' | 'one' | 'mute'
    app.put('/api/public/mi/connect/space/:id/notify', ...writeMid, (req, res) => {
        const id = idOf(req.params.id); const pid = personId(req);
        if (!id || !sx.access(pid, id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = cs.readSpaceLevel(req.body);
        if (parsed.code) return fail(res, parsed.code);
        sx.setLevel(pid, id, parsed.level);
        res.json({ notify: { level: sx.levelOf(pid, id) || cs.LEVEL_DEFAULT, custom: true } });
    });
    // Lo que puede poner en una tarjeta de ESTE espacio (sus próximos eventos y sus notas ya compartidas con todo el espacio): títulos y fechas, nunca el contenido
    app.get('/api/public/mi/connect/space/:id/share', ...mid, (req, res) => {
        if (isDemo(req)) return demo.isDemoSpace(idOf(req.params.id)) ? res.json({ events: [], notes: [], eventsOn: false, notesOn: false }) : bad(res, 'NOT_FOUND', 404);
        const id = idOf(req.params.id); const pid = personId(req);
        const today = typeof req.query.today === 'string' ? req.query.today : '';
        const out = id ? sx.shareables(pid, id, { today }) : null;
        if (!out) return bad(res, 'NOT_FOUND', 404);
        if (!svcOn(req.mi.person, 'calendar')) { out.events = []; out.eventsOn = false; }
        if (!svcOn(req.mi.person, 'notes')) { out.notes = []; out.notesOn = false; }
        res.json(out);
    });
    // «Mostrar cuándo leí» (de toda la persona): apagado, los demás no saben cuándo leyó y ella tampoco ve el «visto» de los demás
    app.put('/api/public/mi/connect/receipts', ...writeMid, (req, res) => {
        const parsed = cs.readReceipts(req.body);
        if (parsed.code) return fail(res, parsed.code);
        res.json({ receipts: sx.setReceipts(personId(req), parsed.receipts) });
    });

    // La campana y el teléfono: lo nuevo de los espacios NO silenciados (uno por espacio). El texto solo viaja si ella pidió el aviso «completo» de ese espacio.
    function noticesFor(person) {
        if (!open(person) || !spacesOn(person)) return [];
        if (person.isDemo) return [];
        return sx.unreadNotices(person.id).map((m) => ({ key: `connect:s:${m.spaceId}:${m.messageId}`, source: 'connect', kind: 'space-message', at: m.at, read: false, spaceId: m.spaceId, businessName: m.spaceName, level: m.level, preview: m.text }));
    }
    return { inboxOf, unreadOf, noticesFor, spacesOn };
};
