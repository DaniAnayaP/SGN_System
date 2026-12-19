'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 1 (persona ↔ negocio): las rutas del NEGOCIO (/api/business/connect/*) de la pantalla «Mensajes de clientes» (Mis clientes › Atención a clientes › Mi negocio).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endConnectRoutes.js y las del equipo de SGN (el interruptor) en endConnectAdmin.js.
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

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-mensajes';
const TABLE = 'ec-mensajes';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    CONN_OFF: 'El servicio «Conecta» todavía no está abierto.',
    CONN_KEY_MISSING: 'Conecta no está disponible por ahora: falta la llave de cifrado en el servidor.',
    CONN_KEY_BAD: 'Conecta no está disponible por ahora: la llave de cifrado no sirve.',
    CONN_NOT_FOUND: 'Esa conversación ya no existe.',
    CONN_EMPTY: 'Escribe tu respuesta.',
    CONN_TOO_LONG: `El mensaje es muy largo (hasta ${cn.TEXT_MAX} letras).`,
    CONN_CARD: 'No escribas números de tarjeta aquí: Conecta no maneja pagos.',
    CONN_DAY_LIMIT: 'Ya mandaste muchos mensajes a este cliente hoy. Intenta mañana.',
    CONN_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
};
const MESSAGES_EN = {
    EC_FORBIDDEN: 'You do not have permission for this in My customers.',
    CONN_OFF: 'The “Conecta” service is not open yet.',
    CONN_KEY_MISSING: 'Conecta is not available right now: the encryption key is missing on the server.',
    CONN_KEY_BAD: 'Conecta is not available right now: the encryption key does not work.',
    CONN_NOT_FOUND: 'That conversation no longer exists.',
    CONN_EMPTY: 'Write your reply.',
    CONN_TOO_LONG: `The message is too long (up to ${cn.TEXT_MAX} letters).`,
    CONN_CARD: 'Do not write card numbers here: Conecta does not handle payments.',
    CONN_DAY_LIMIT: 'You already sent many messages to this customer today. Try again tomorrow.',
    CONN_RATE: 'Too many actions in a row. Wait a moment.',
};
const wantsEnglish = (req) => /^en/i.test(String((req && req.body && req.body.lang) || (req && req.query && req.query.lang) || ''));

module.exports = function registerEndConnectBusinessRoutes(app, deps) {
    const { requireAuth, rateLimit, endConnect: cx, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 200, standardHeaders: true, legacyHeaders: false, message: { code: 'CONN_RATE', message: MESSAGES.CONN_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status = 400, extra = {}, req = null) => res.status(status).json({ code, message: ((req && wantsEnglish(req) ? MESSAGES_EN : MESSAGES)[code]) || MESSAGES[code] || 'No se pudo completar.', ...extra });

    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false, canView: false, canReply: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        return { contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF), canReply: admin || canCreateColumn(grants, TABLE, 'colMsgReplyAuth') };
    }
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
    const threadRow = (r) => ({ id: r.thread.id, name: r.customerName, phone: ec.maskPhone(r.customerPhone), unread: r.unread, last: r.last, at: r.thread.lastAt });
    function overview(req, ab) {
        const rows = cx.inboxOfBusiness(req.user.clientId);
        return { abilities: ab, threads: rows.map(threadRow), unread: rows.reduce((s, r) => s + r.unread, 0), limits: { text: cn.TEXT_MAX, page: cn.PAGE_SIZE, perDay: cn.PER_DAY_MAX } };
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
        res.json({ thread: { id: ctx.thread.id, name: ctx.customerName, phone: ec.maskPhone(ctx.customerPhone) }, messages: messages.map(msgBody), hasMore, abilities: ab });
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
        const parsed = cn.readMessage(req.body);
        if (parsed.code) return fail(res, `CONN_${parsed.code}`, 400, {}, req);
        if (cx.sentToday(ctx.thread.id, 'biz') >= cn.PER_DAY_MAX) return fail(res, 'CONN_DAY_LIMIT', 429, {}, req);
        const out = cx.addMessage(ctx.thread.id, 'biz', parsed.text, { senderName: req.user.name, key: parsed.key });
        if (out.error) return fail(res, 'CONN_NOT_FOUND', 404, {}, req);
        noStore(res);
        res.status(out.duplicate ? 200 : 201).json({ message: msgBody(out.message), duplicate: !!out.duplicate });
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
