'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 9 (lote 4): «TU NEGOCIO DESDE LA MISMA APP» — las rutas de la PERSONA que ligó una cuenta del negocio (/api/public/mi/connect/biz/*). endConnectRoutes.js las registra con UNA llamada.
//
// Esto es la bandeja de «Mensajes de clientes» vista desde la App 2. La persona NO es el negocio: usa la cuenta del negocio que ligó con un código. Por eso las reglas son estas, todas en el servidor:
//   · La liga es de UNA persona: toda ruta con :linkId pregunta si esa liga es suya. Si no (id ajeno, inventado o borrado) contesta SIEMPRE 404 NOT_FOUND.
//   · En CADA petición se vuelve a leer la cuenta del negocio (activa, misma compañía, sin cierre forzado de sesiones) y se recalculan sus permisos con el árbol de HOY (endConnectBizAccess.js). Si ya no sirve: 403 BIZ_ACCESS_LOST (la pantalla ofrece «Quitar»).
//   · El negocio sale SOLO de la liga; la conversación se busca con threadOfBusiness(clientId de la liga, id): una conversación de otro negocio es 404 aunque se adivine su id. Nada del negocio viene del navegador.
//   · Escribir pide la hoja «Responder» de esa cuenta, igual que en la Web; etiquetar, asignar y resolver también (son parte de atender). Si el cliente bloqueó a este negocio, el servidor no deja escribir (409 CONN_PERSON_BLOCKED).
//   · Del cliente se ve el nombre y el celular TAPADO que ya ve la Web (nunca más), y NADA de sus otros negocios, finanzas, espacios ni estado.
//   · Conecta apagado => 403 CONN_OFF (la misma puerta de la persona). Una persona demo no tiene ligas. El texto de un mensaje nunca va al historial de cambios.
//   · Todo texto del servidor sale como código; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const cn = require('./endConnect');
const cb = require('./endConnectBiz');

module.exports = function registerEndConnectBizRoutes(app, deps) {
    const { endConnect: cx, endConnectBiz: bz, bizAccess, logTableChange, gate, read, midWrite, writeLimiter, bad, idOf, personId, isDemo, limiter, bizOf } = deps;
    const STATUS = { NOT_FOUND: 404, LINK_INVALID: 404, BIZ_ACCESS_LOST: 403, EC_FORBIDDEN: 403, CODE: 400, MAX_LINKS: 409, EMPTY: 400, TOO_LONG: 400, CARD: 400, DAY_LIMIT: 429, CONN_PERSON_BLOCKED: 409, META: 400, TAG: 400, ASSIGN: 400, RESOLVED: 400, ASSIGN_NOT_STAFF: 409 };
    const fail = (res, code) => bad(res, code, STATUS[code] || 400);
    const tryLimiter = limiter(60 * 60 * 1000, cb.TRIES_PER_HOUR);
    const mid = [...read, gate];

    // Resuelve la liga de ESTA persona y revisa que la cuenta del negocio siga sirviendo. Si no, ya contestó el error.
    function resolve(req, res, need) {
        const link = isDemo(req) ? null : bz.linkOf(personId(req), idOf(req.params.linkId));
        if (!link) { fail(res, 'NOT_FOUND'); return null; }
        const live = bizAccess.liveAbilities(link);
        if (!live) { fail(res, 'BIZ_ACCESS_LOST'); return null; }
        if (need && !live.ab[need]) { fail(res, 'EC_FORBIDDEN'); return null; }
        return { link, ab: live.ab, clientId: link.client_id, userId: link.user_id };
    }
    const msgBody = (m) => ({ id: m.id, side: m.side, text: m.text, at: m.at, by: m.side === 'biz' ? m.senderName : '' });
    const threadRow = (r, meta) => ({ id: r.thread.id, name: r.customerName, phone: ec.maskPhone(r.customerPhone), unread: r.unread, last: r.last, at: r.thread.lastAt, blocked: !!r.blocked, meta: meta || { tag: '', assignedTo: null, assignedName: '', resolved: false } });
    const fold = cn.fold;
    // Las cuentas del negocio a quienes se les puede asignar una conversación: activas y con permiso de ver la pantalla HOY
    const staffFor = (clientId) => bz.staffOf(clientId).filter((u) => bizAccess.canViewNow(u.id, clientId)).slice(0, 60).map((u) => ({ id: u.id, name: u.name }));

    // La lista de ligas de la persona (el interruptor «Particular | Mi negocio»): una por cuenta ligada, con lo que no leyó y si todavía sirve
    app.get('/api/public/mi/connect/biz', ...mid, (req, res) => {
        if (isDemo(req)) return res.json({ links: [], max: cb.MAX_LINKS });
        const links = bz.linksOfPerson(personId(req)).map((l) => {
            const live = bizAccess.liveAbilities(l); const biz = bizOf(l.client_id);
            return { id: l.id, ok: !!live, business: biz ? { name: biz.name, shortName: biz.shortName, primary: biz.primary, ink: biz.ink, logoUrl: biz.logoUrl } : { name: '', shortName: '', primary: '', ink: '', logoUrl: '' }, account: bz.userName(l.user_id), canReply: live ? live.ab.canReply : false, unread: live ? cx.unreadForBusiness(l.client_id) : 0, at: l.created_at };
        });
        res.json({ links, max: cb.MAX_LINKS, tags: cb.TAGS });
    });
    // Ligar: el código que la cuenta del negocio pidió en la Web o en la App 1 (15 minutos, un solo uso)
    app.post('/api/public/mi/connect/biz/link', ...read, writeLimiter, tryLimiter, gate, (req, res) => {
        const parsed = cb.readCode(req.body);
        if (parsed.code) return fail(res, 'CODE');
        const out = bz.redeem(personId(req), parsed.value, (userId, clientId) => bizAccess.canViewNow(userId, clientId));
        if (out.error) return fail(res, out.error === 'MAX_LINKS' ? 'MAX_LINKS' : 'LINK_INVALID');
        const live = bizAccess.liveAbilities(out.link); const biz = bizOf(out.link.client_id);
        res.status(out.already ? 200 : 201).json({ link: { id: out.link.id, ok: !!live, business: biz ? { name: biz.name, shortName: biz.shortName, primary: biz.primary, ink: biz.ink, logoUrl: biz.logoUrl } : null, account: bz.userName(out.link.user_id), canReply: live ? live.ab.canReply : false, unread: 0, at: out.link.created_at }, already: !!out.already });
    });
    // Quitar la liga (la persona deja de ver ese negocio; la cuenta del negocio no se toca)
    app.delete('/api/public/mi/connect/biz/:linkId(\\d+)', ...midWrite, (req, res) => {
        if (isDemo(req) || !bz.removeByPerson(personId(req), idOf(req.params.linkId))) return fail(res, 'NOT_FOUND');
        res.json({ ok: true });
    });

    // La bandeja del negocio: filtros «Todas · Sin leer · Mías · Resueltas» y el buscador «nombre, celular o etiqueta» (el celular, tal como ya se ve tapado)
    app.get('/api/public/mi/connect/biz/:linkId(\\d+)/inbox', ...mid, (req, res) => {
        const ctx = resolve(req, res); if (!ctx) return;
        const metas = bz.metasOf(ctx.clientId);
        const rows = cx.inboxOfBusiness(ctx.clientId).map((r) => threadRow(r, metas.get(r.thread.id)));
        const filter = ['all', 'unread', 'mine', 'resolved'].includes(req.query.filter) ? req.query.filter : 'all';
        const q = typeof req.query.q === 'string' ? fold(req.query.q.slice(0, 60)) : '';
        const shown = rows.filter((r) => cb.matchesFilter(r, filter, ctx.userId) && (!q || fold(`${r.name} ${r.phone} ${r.meta.tag ? cb.TAG_LABEL[r.meta.tag] : ''}`).includes(q)));
        res.set('Cache-Control', 'no-store');
        res.json({ threads: shown, counts: cb.countsOf(rows, ctx.userId), me: ctx.userId, abilities: ctx.ab, staff: staffFor(ctx.clientId), tags: cb.TAGS, limits: { text: cn.TEXT_MAX, page: cn.PAGE_SIZE, perDay: cn.PER_DAY_MAX } });
    });
    // Una conversación (los últimos mensajes, los anteriores a `before` o los nuevos después de `after`). Abrirla la marca como leída por el negocio.
    app.get('/api/public/mi/connect/biz/:linkId(\\d+)/threads/:tid(\\d+)', ...mid, (req, res) => {
        const ctx = resolve(req, res); if (!ctx) return;
        const t = cx.threadOfBusiness(ctx.clientId, idOf(req.params.tid));
        if (!t) return fail(res, 'NOT_FOUND');
        const before = idOf(req.query.before); const after = idOf(req.query.after);
        let messages; let hasMore = false;
        if (after) messages = cx.listAfter(t.thread.id, after);
        else { const page = cx.listMessages(t.thread.id, { before }); messages = page.messages; hasMore = page.hasMore; }
        if (!before) cx.markRead(t.thread.id, 'biz');
        res.set('Cache-Control', 'no-store');
        res.json({ thread: { id: t.thread.id, name: t.customerName, phone: ec.maskPhone(t.customerPhone), blocked: !!t.blocked, meta: bz.metaOf(t.thread.id) }, messages: messages.map(msgBody), hasMore, abilities: ctx.ab });
    });
    app.post('/api/public/mi/connect/biz/:linkId(\\d+)/threads/:tid(\\d+)/read', ...midWrite, (req, res) => {
        const ctx = resolve(req, res); if (!ctx) return;
        const t = cx.threadOfBusiness(ctx.clientId, idOf(req.params.tid));
        if (!t) return fail(res, 'NOT_FOUND');
        cx.markRead(t.thread.id, 'biz');
        res.json({ ok: true });
    });
    // Contestar (la hoja «Responder» de la cuenta ligada). Firma el mensaje con el nombre de esa cuenta, como en la Web.
    app.post('/api/public/mi/connect/biz/:linkId(\\d+)/threads/:tid(\\d+)/messages', ...midWrite, (req, res) => {
        const ctx = resolve(req, res, 'canReply'); if (!ctx) return;
        const t = cx.threadOfBusiness(ctx.clientId, idOf(req.params.tid));
        if (!t) return fail(res, 'NOT_FOUND');
        if (t.blocked) return fail(res, 'CONN_PERSON_BLOCKED'); // el cliente bloqueó a este negocio: el servidor no deja escribir (no solo la pantalla)
        const parsed = cn.readMessage(req.body);
        if (parsed.code) return fail(res, parsed.code);
        if (cx.sentToday(t.thread.id, 'biz') >= cn.PER_DAY_MAX) return fail(res, 'DAY_LIMIT');
        const out = cx.addMessage(t.thread.id, 'biz', parsed.text, { senderName: bz.userName(ctx.userId), key: parsed.key });
        if (out.error) return fail(res, 'NOT_FOUND');
        res.set('Cache-Control', 'no-store');
        res.status(out.duplicate ? 200 : 201).json({ message: msgBody(out.message), duplicate: !!out.duplicate });
    });
    // Etiqueta, «asignada a» y «resuelta». El historial de la tabla guarda qué cambió y quién (nunca texto de mensajes).
    app.put('/api/public/mi/connect/biz/:linkId(\\d+)/threads/:tid(\\d+)/meta', ...midWrite, (req, res) => {
        const ctx = resolve(req, res, 'canReply'); if (!ctx) return;
        const t = cx.threadOfBusiness(ctx.clientId, idOf(req.params.tid));
        if (!t) return fail(res, 'NOT_FOUND');
        const parsed = cb.readMeta(req.body);
        if (parsed.code) return fail(res, parsed.code);
        if (parsed.change.assignedTo && !bizAccess.canViewNow(parsed.change.assignedTo, ctx.clientId)) return fail(res, 'ASSIGN_NOT_STAFF'); // solo a cuentas ACTIVAS de este negocio que pueden ver la pantalla
        const out = bz.setMeta(t.thread.id, parsed.change, bz.userName(ctx.userId));
        cb.logMetaChange(logTableChange, { clientId: ctx.clientId, tableKey: bizAccess.TABLE, threadId: t.thread.id, before: out.before, after: out.meta, by: `${bz.userName(ctx.userId)} (Umbral)` });
        res.set('Cache-Control', 'no-store');
        res.json({ meta: out.meta });
    });
    return { staffFor };
};
