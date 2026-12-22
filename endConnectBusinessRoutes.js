'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZAS 1 y 2 (persona ↔ negocio): las rutas del NEGOCIO (/api/business/connect/*) de la pantalla «Mensajes de clientes» (Mis clientes › Atención a clientes › Mi negocio).
// server.js las registra con UNA llamada. PIEZA 2 = «Comunicados»: el negocio manda el mismo aviso a TODOS sus clientes ligados; ellos dan «Enterado» y el negocio solo ve CUÁNTOS lo dieron (nunca quién). El botón «Enviar comunicados»
// (colMsgAnnounceAuth) es otra hoja del árbol; hay un tope de comunicados por mes que define el equipo de SGN (sin cifra por omisión). Un comunicado queda en el historial de la tabla SIN su texto (solo cuántos clientes lo recibieron). Las rutas de la persona (la app /mi) viven en endConnectRoutes.js y las del equipo de SGN (el interruptor) en endConnectAdmin.js.
//
//   · Con sesión del sistema (requireAuth) y el departamento «Mis clientes» contratado. Ver la pantalla = tener su hoja en el árbol (la administración del cliente entra siempre a lo contratado); el botón «Responder»
//     pide SU hoja y el servidor la revisa aunque la pantalla ya la enseñe bloqueada.
//   · Con el interruptor global «Conecta» cerrado TODAS las rutas contestan 403 CONN_OFF. Sin la llave de cifrado CONNECT_ENC_KEY buena, 503 (falla cerrado).
//   · El negocio ve y toca SOLO lo suyo: las conversaciones de sus clientes ligados (todo se filtra por su cliente). De la persona ve solo el nombre y el celular (tapado) que ya le dio; NUNCA sus otros negocios,
//     sus finanzas ni sus espacios. En esta pieza el negocio NO escribe primero: solo contesta dentro de una conversación que la persona abrió (los comunicados con «Enterado» son la pieza 2).
//   · El texto de un mensaje nunca va a bitácoras ni al historial de cambios. Un mensaje no lleva números de tarjeta (SGN no guarda tarjetas ni mueve dinero).
//   · Reintento seguro de la App: «key» (la clave que el celular le puso al mensaje) evita duplicarlo si se manda dos veces o llega tarde después de estar sin internet.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const cn = require('./endConnect');
const cb = require('./endConnectBiz');
const { DEPT, LEAF, TABLE } = require('./endConnectBizAccess');

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    CONN_OFF: 'El servicio «Conecta» todavía no está abierto.',
    CONN_KEY_MISSING: 'Conecta no está disponible por ahora: falta la llave de cifrado en el servidor.',
    CONN_KEY_BAD: 'Conecta no está disponible por ahora: la llave de cifrado no sirve.',
    CONN_NOT_FOUND: 'Esa conversación ya no existe.',
    CONN_PERSON_BLOCKED: 'Esta persona ya no recibe mensajes por Conecta.',
    CONN_EMPTY: 'Escribe tu respuesta.',
    CONN_TOO_LONG: `El mensaje es muy largo (hasta ${cn.TEXT_MAX} letras).`,
    CONN_CARD: 'No escribas números de tarjeta aquí: Conecta no maneja pagos.',
    CONN_DAY_LIMIT: 'Ya mandaste muchos mensajes a este cliente hoy. Intenta mañana.',
    CONN_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
    CONN_TITLE: 'Escribe el título del comunicado.',
    CONN_TITLE_LONG: `El título es muy largo (hasta ${cn.ANN_TITLE_MAX} letras).`,
    CONN_ANN_CAP: 'Ya mandaste los {n} comunicados que puedes mandar este mes. El mes que entra se renueva.',
    CONN_ANN_NOBODY: 'Todavía no tienes clientes ligados a su cuenta de Umbral: no hay a quién mandarle el comunicado.',
    CONN_ANN_NOT_FOUND: 'Ese comunicado ya no existe.',
    CONN_META: 'Elige qué quieres cambiar de la conversación.', CONN_TAG: 'Esa etiqueta no existe.', CONN_ASSIGN: 'Elige a quién asignarla.', CONN_RESOLVED: 'Elige si queda resuelta o abierta.',
    CONN_ASSIGN_NOT_STAFF: 'Solo se puede asignar a una cuenta activa de tu negocio que pueda ver Mensajes de clientes.',
    CONN_MAX_CODES: 'Ya tienes {n} códigos abiertos. Espera a que venzan (15 minutos) o úsalos.', CONN_LINK_NOT_FOUND: 'Esa liga ya no existe.',
};
const MESSAGES_EN = {
    EC_FORBIDDEN: 'You do not have permission for this in My customers.',
    CONN_OFF: 'The “Conecta” service is not open yet.',
    CONN_KEY_MISSING: 'Conecta is not available right now: the encryption key is missing on the server.',
    CONN_KEY_BAD: 'Conecta is not available right now: the encryption key does not work.',
    CONN_NOT_FOUND: 'That conversation no longer exists.',
    CONN_PERSON_BLOCKED: 'This person no longer receives messages through Conecta.',
    CONN_EMPTY: 'Write your reply.',
    CONN_TOO_LONG: `The message is too long (up to ${cn.TEXT_MAX} letters).`,
    CONN_CARD: 'Do not write card numbers here: Conecta does not handle payments.',
    CONN_DAY_LIMIT: 'You already sent many messages to this customer today. Try again tomorrow.',
    CONN_RATE: 'Too many actions in a row. Wait a moment.',
    CONN_TITLE: 'Write the announcement title.',
    CONN_TITLE_LONG: `The title is too long (up to ${cn.ANN_TITLE_MAX} letters).`,
    CONN_ANN_CAP: 'You already sent the {n} announcements you can send this month. It renews next month.',
    CONN_ANN_NOBODY: 'You have no customers linked to their Umbral account yet: there is nobody to send the announcement to.',
    CONN_ANN_NOT_FOUND: 'That announcement no longer exists.',
    CONN_META: 'Choose what you want to change in the conversation.', CONN_TAG: 'That label does not exist.', CONN_ASSIGN: 'Choose who to assign it to.', CONN_RESOLVED: 'Choose whether it is resolved or open.',
    CONN_ASSIGN_NOT_STAFF: 'It can only be assigned to an active account of your business that can see Customer messages.',
    CONN_MAX_CODES: 'You already have {n} open codes. Wait for them to expire (15 minutes) or use them.', CONN_LINK_NOT_FOUND: 'That link no longer exists.',
};
const wantsEnglish = (req) => /^en/i.test(String((req && req.body && req.body.lang) || (req && req.query && req.query.lang) || ''));

module.exports = function registerEndConnectBusinessRoutes(app, deps) {
    const { requireAuth, rateLimit, endConnect: cx, endConnectBiz: bz, bizAccess, logTableChange, changedByLabel } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 200, standardHeaders: true, legacyHeaders: false, message: { code: 'CONN_RATE', message: MESSAGES.CONN_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const annLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { code: 'CONN_RATE', message: MESSAGES.CONN_RATE }, keyGenerator: (req) => `ua${req.user && req.user.sub}` }); // un comunicado llega a TODOS los clientes: 20 por hora y por usuario es de sobra
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status = 400, extra = {}, req = null) => res.status(status).json({ code, message: String(((req && wantsEnglish(req) ? MESSAGES_EN : MESSAGES)[code]) || MESSAGES[code] || 'No se pudo completar.').replace('{n}', extra.cap != null ? extra.cap : ''), ...extra });

    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente). El cálculo vive en endConnectBizAccess.js: la App 2 entra por la MISMA puerta.
    function abilities(req) { return bizAccess.abilitiesFor({ clientId: req.user.clientId, userId: req.user.sub, isClientAdmin: !!req.user.isClientAdmin }); }
    // null si ya se contestó el error. need = el botón que se exige (además de ver la pantalla)
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || !ab.canView || (need && !ab[need])) { fail(res, 'EC_FORBIDDEN', 403, {}, req); return null; }
        if (!cx.isEnabled()) { fail(res, 'CONN_OFF', 403, {}, req); return null; }
        if (!cx.cryptoReady()) { const code = cx.cryptoState() === 'bad' ? 'CONN_KEY_BAD' : 'CONN_KEY_MISSING'; fail(res, code, 503, {}, req); return null; }
        return ab;
    }

    const msgBody = (m) => ({ id: m.id, side: m.side, text: m.text, at: m.at, by: m.side === 'biz' ? m.senderName : '' });
    const threadRow = (r, meta) => ({ id: r.thread.id, name: r.customerName, phone: ec.maskPhone(r.customerPhone), unread: r.unread, last: r.last, at: r.thread.lastAt, blocked: !!r.blocked, meta: meta || { tag: '', assignedTo: null, assignedName: '', resolved: false } }); // blocked = la persona ya no recibe (no se dice quién ni por qué)
    // Las cuentas ACTIVAS del negocio que hoy pueden ver esta pantalla (para «asignada a»)
    const staffOf = (clientId) => bz.staffOf(clientId).filter((u) => bizAccess.canViewNow(u.id, clientId)).slice(0, 60).map((u) => ({ id: u.id, name: u.name }));
    function overview(req, ab) {
        const rows = cx.inboxOfBusiness(req.user.clientId);
        const metas = bz.metasOf(req.user.clientId);
        const threads = rows.map((r) => threadRow(r, metas.get(r.thread.id)));
        return { abilities: ab, threads, unread: rows.reduce((s, r) => s + r.unread, 0), me: req.user.sub, staff: staffOf(req.user.clientId), tags: cb.TAGS, counts: cb.countsOf(threads, req.user.sub), limits: { text: cn.TEXT_MAX, page: cn.PAGE_SIZE, perDay: cn.PER_DAY_MAX } };
    }

    app.get('/api/business/connect', requireAuth, (req, res) => {
        const ab = gate(req, res); if (!ab) return;
        noStore(res);
        res.json(overview(req, ab));
    });
    // Una conversación (los últimos mensajes, los anteriores a `before` o los nuevos después de `after`). Abrirla la marca como leída por el negocio.
    app.get('/api/business/connect/threads/:id', requireAuth, (req, res) => {
        const ab = gate(req, res); if (!ab) return;
        const ctx = cx.threadOfBusiness(req.user.clientId, idOf(req.params.id));
        if (!ctx) return fail(res, 'CONN_NOT_FOUND', 404, {}, req);
        const before = idOf(req.query.before); const after = idOf(req.query.after);
        let messages; let hasMore = false;
        if (after) messages = cx.listAfter(ctx.thread.id, after);
        else { const page = cx.listMessages(ctx.thread.id, { before }); messages = page.messages; hasMore = page.hasMore; }
        if (!before) cx.markRead(ctx.thread.id, 'biz');
        noStore(res);
        res.json({ thread: { id: ctx.thread.id, name: ctx.customerName, phone: ec.maskPhone(ctx.customerPhone), blocked: !!ctx.blocked, meta: bz.metaOf(ctx.thread.id) }, messages: messages.map(msgBody), hasMore, abilities: ab });
    });
    app.post('/api/business/connect/threads/:id/read', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res); if (!ab) return;
        const ctx = cx.threadOfBusiness(req.user.clientId, idOf(req.params.id));
        if (!ctx) return fail(res, 'CONN_NOT_FOUND', 404, {}, req);
        cx.markRead(ctx.thread.id, 'biz');
        res.json({ ok: true });
    });
    // Contestar (el botón «Responder»)
    app.post('/api/business/connect/threads/:id/messages', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canReply'); if (!ab) return;
        const ctx = cx.threadOfBusiness(req.user.clientId, idOf(req.params.id));
        if (!ctx) return fail(res, 'CONN_NOT_FOUND', 404, {}, req);
        if (ctx.blocked) return fail(res, 'CONN_PERSON_BLOCKED', 409, {}, req); // la persona bloqueó a este negocio: el servidor no le deja escribir (no solo la pantalla)
        const parsed = cn.readMessage(req.body);
        if (parsed.code) return fail(res, `CONN_${parsed.code}`, 400, {}, req);
        if (cx.sentToday(ctx.thread.id, 'biz') >= cn.PER_DAY_MAX) return fail(res, 'CONN_DAY_LIMIT', 429, {}, req);
        const out = cx.addMessage(ctx.thread.id, 'biz', parsed.text, { senderName: req.user.name, key: parsed.key });
        if (out.error) return fail(res, 'CONN_NOT_FOUND', 404, {}, req);
        noStore(res);
        res.status(out.duplicate ? 200 : 201).json({ message: msgBody(out.message), duplicate: !!out.duplicate });
    });
    // ---- PIEZA 9 (lote 4) · etiqueta, «asignada a» y «resuelta» (las mismas que ve la App 2) ----
    // Pide el botón «Responder» (es parte de atender). El historial guarda qué cambió y quién, nunca texto de mensajes.
    app.put('/api/business/connect/threads/:id/meta', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canReply'); if (!ab) return;
        const ctx = cx.threadOfBusiness(req.user.clientId, idOf(req.params.id));
        if (!ctx) return fail(res, 'CONN_NOT_FOUND', 404, {}, req);
        const parsed = cb.readMeta(req.body);
        if (parsed.code) return fail(res, `CONN_${parsed.code}`, 400, {}, req);
        if (parsed.change.assignedTo && !bizAccess.canViewNow(parsed.change.assignedTo, req.user.clientId)) return fail(res, 'CONN_ASSIGN_NOT_STAFF', 409, {}, req);
        const out = bz.setMeta(ctx.thread.id, parsed.change, req.user.name);
        cb.logMetaChange(logTableChange, { clientId: req.user.clientId, tableKey: TABLE, threadId: ctx.thread.id, before: out.before, after: out.meta, by: changedByLabel(req) });
        noStore(res);
        res.json({ meta: out.meta });
    });
    // ---- PIEZA 9 · ligar a una persona con ESTA cuenta para atender desde la App 2 ----
    // Pide un código de 15 minutos (un solo uso). Se muestra UNA vez; en la base solo queda su huella. Solo quien ve la pantalla puede pedirlo.
    const codeLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: cb.CODES_PER_HOUR, standardHeaders: true, legacyHeaders: false, message: { code: 'CONN_RATE', message: MESSAGES.CONN_RATE }, keyGenerator: (req) => `uc${req.user && req.user.sub}` });
    const linkRows = (req) => bz.linksOfBusiness({ id: req.user.sub, clientId: req.user.clientId }, !!req.user.isClientAdmin);
    app.post('/api/business/connect/link-code', requireAuth, writeLimiter, codeLimiter, (req, res) => {
        const ab = gate(req, res); if (!ab) return;
        const out = bz.createCode({ id: req.user.sub, clientId: req.user.clientId });
        if (out.error) return fail(res, 'CONN_MAX_CODES', 409, { cap: cb.MAX_OPEN_CODES }, req);
        noStore(res);
        res.status(201).json({ code: out.code, expiresAt: out.expiresAt, minutes: Math.round(cb.CODE_TTL_MS / 60000), links: linkRows(req) });
    });
    // A quién se le dio acceso (solo «Nombre I.»; la administración del cliente ve las de toda su compañía) y quitarlo
    app.get('/api/business/connect/links', requireAuth, (req, res) => {
        const ab = gate(req, res); if (!ab) return;
        noStore(res);
        res.json({ links: linkRows(req) });
    });
    app.delete('/api/business/connect/links/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res); if (!ab) return;
        if (!bz.removeByBusiness({ id: req.user.sub, clientId: req.user.clientId }, !!req.user.isClientAdmin, idOf(req.params.id))) return fail(res, 'CONN_LINK_NOT_FOUND', 404, {}, req);
        noStore(res);
        res.json({ links: linkRows(req) });
    });
    // ---- PIEZA 2 · comunicados con «Enterado» ----
    // Un comunicado como lo ve el negocio: su texto y CUÁNTOS dieron «Enterado» (el número; jamás quién)
    const annRow = (a) => ({ id: a.id, title: a.title, text: a.text, at: a.at, by: a.authorName, recipients: a.recipients, enterados: a.enterados || 0, retired: a.retired });
    const annOverview = (req, ab) => {
        const clientId = req.user.clientId; const cap = cx.annCap();
        return { perms: ab, announcements: cx.listAnnouncementsOfBusiness(clientId).map(annRow), // «perms» y no «abilities»: la App 1 reemplaza la pantalla con todo lo que traiga «abilities» y aquí no vienen las conversaciones
            audience: cx.audienceOf(clientId), cap: { limit: cap, used: cx.annSentThisMonth(clientId) }, limits: { title: cn.ANN_TITLE_MAX, text: cn.ANN_TEXT_MAX } };
    };
    // Sin el texto: solo qué se hizo y a cuántos clientes (el historial de la tabla nunca guarda lo que se escribió)
    const logAnn = (req, a, action, fieldKey, newValue) => { try { logTableChange({ clientId: req.user.clientId, tableKey: TABLE, recordId: a.id, recordLabel: `Comunicado #${a.id}`, action, fieldKey, oldValue: '', newValue, changedBy: changedByLabel(req) }); } catch (err) { console.error('[conecta] historial de comunicados:', err && err.message); } };
    app.get('/api/business/connect/announcements', requireAuth, (req, res) => {
        const ab = gate(req, res); if (!ab) return;
        noStore(res);
        res.json(annOverview(req, ab));
    });
    app.post('/api/business/connect/announcements', requireAuth, writeLimiter, annLimiter, (req, res) => {
        const ab = gate(req, res, 'canAnnounce'); if (!ab) return;
        const parsed = cn.readAnnouncement(req.body);
        if (parsed.code) return fail(res, `CONN_${parsed.code}`, 400, {}, req);
        const out = cx.createAnnouncement(req.user.clientId, { title: parsed.title, text: parsed.text, authorName: req.user.name, key: parsed.key });
        if (out.error === 'CAP') return fail(res, 'CONN_ANN_CAP', 429, { cap: out.cap }, req);
        if (out.error === 'NOBODY') return fail(res, 'CONN_ANN_NOBODY', 409, {}, req);
        if (!out.duplicate) logAnn(req, out.announcement, 'create', 'main.colConnectAnnSent', `${out.announcement.recipients} ${out.announcement.recipients === 1 ? 'cliente' : 'clientes'}`);
        noStore(res);
        res.status(out.duplicate ? 200 : 201).json({ announcement: annRow({ ...out.announcement, enterados: 0 }), duplicate: !!out.duplicate, ...annOverview(req, ab) });
    });
    // «Retirar»: deja de verse para los clientes (los que ya dieron «Enterado» no se tocan en las cuentas del negocio); no se devuelve al tope del mes
    app.post('/api/business/connect/announcements/:id/retire', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canAnnounce'); if (!ab) return;
        const before = cx.getAnnouncementOfBusiness(req.user.clientId, idOf(req.params.id));
        if (!before) return fail(res, 'CONN_ANN_NOT_FOUND', 404, {}, req);
        const after = cx.retireAnnouncement(req.user.clientId, before.id);
        if (!before.retired) logAnn(req, after, 'update', 'main.colConnectAnnRetired', 'Retirado');
        noStore(res);
        res.json(annOverview(req, ab));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/connect', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[conecta] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { abilities, LEAF, TABLE };
};
module.exports.LEAF = LEAF;
module.exports.TABLE = TABLE;
