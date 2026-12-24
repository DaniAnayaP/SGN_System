'use strict';
// ---------------------------------------------------------------------------
// NOTICIAS DE LOS NEGOCIOS (Daniel, 2026-12-24). Las rutas del NEGOCIO (/api/business/news/*) de la pantalla «Noticias» (Mis clientes › Atención a clientes › Mi negocio). server.js las registra con UNA llamada.
//
//   · Con sesión del sistema (requireAuth) y el departamento «Mis clientes» contratado. Ver la pantalla = tener su hoja en el árbol (la administración del cliente entra siempre a lo contratado);
//     cada botón (agregar, cambiar u ocultar, borrar) pide SU hoja y el servidor la revisa aunque la pantalla ya la enseñe bloqueada. La hoja NO se reparte sola a nadie.
//   · El negocio ve y toca SOLO lo suyo. Toda acción queda en el historial de su tabla (ec-noticias).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const { wantsEnglish } = require('./endBizActions');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-noticias';
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes', pantalla: 'Noticias' };
const TABLE = 'ec-noticias';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    NEWS_TITLE: 'Escribe el título de la noticia (hasta 80 letras, sin números largos).',
    NEWS_BODY: 'Escribe la noticia (hasta 600 letras, sin números largos).',
    NEWS_FROM: 'Escribe desde qué día sale la noticia.',
    NEWS_TO: 'El último día de la noticia no es una fecha válida.',
    NEWS_DATES: 'El último día no puede ser antes del primero.',
    NEWS_AUDIENCE: 'Elige quién ve la noticia.',
    NEWS_NEEDS_LISTED: 'Para que la vea también quien aún no es tu aliado, prende «Aparecer en Mi cartera» en Código QR.',
    NEWS_HIDDEN: 'Elige si la noticia queda visible u oculta.',
    NEWS_NOT_FOUND: 'Esa noticia ya no existe.',
    NEWS_TOO_MANY: 'Ya llegaste al máximo de 20 noticias. Borra una para poder agregar otra.',
    NEWS_NOTHING: 'No hay nada que cambiar.',
    NEWS_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
};
// Los mismos mensajes en inglés: solo salen si quien llama manda lang=en
const MESSAGES_EN = {
    EC_FORBIDDEN: 'You do not have permission for this in My customers.',
    NEWS_TITLE: 'Write the news title (up to 80 letters, no long numbers).',
    NEWS_BODY: 'Write the news (up to 600 letters, no long numbers).',
    NEWS_FROM: 'Write the first day the news is shown.',
    NEWS_TO: 'The last day of the news is not a valid date.',
    NEWS_DATES: 'The last day cannot be before the first day.',
    NEWS_AUDIENCE: 'Choose who sees the news.',
    NEWS_NEEDS_LISTED: 'To let people who are not your allies yet see it too, turn on “Appear in My portfolio” in QR code.',
    NEWS_HIDDEN: 'Choose whether the news is visible or hidden.',
    NEWS_NOT_FOUND: 'That news item no longer exists.',
    NEWS_TOO_MANY: 'You reached the maximum of 20 news items. Delete one to add another.',
    NEWS_NOTHING: 'There is nothing to change.',
    NEWS_RATE: 'Too many actions in a row. Wait a moment.',
};
const fail = (res, code, status = 400) => res.status(status).json({ code, message: (wantsEnglish(res.req) && MESSAGES_EN[code]) || MESSAGES[code] || code });

// Cómo se escribe cada valor en el historial de cambios (en español, como el resto de los historiales del negocio)
const audienceText = (a) => (a === 'discover' ? 'Mis aliados y Descubre' : 'Solo mis aliados');
const FIELD_KEYS = { title: 'main.colBizNewsTitle', body: 'main.colBizNewsBody', from: 'main.colBizNewsFrom', to: 'main.colBizNewsTo', audience: 'main.colBizNewsAudience', hidden: 'main.colBizNewsState' };

module.exports = function registerEndBizNewsRoutes(app, deps) {
    const { requireAuth, rateLimit, endBizNews: store, endCustomers, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'NEWS_RATE', message: MESSAGES.NEWS_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);

    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false, canView: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const btn = (col) => admin || canCreateColumn(grants, TABLE, col);
        return { contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF), canAdd: btn('colBizNewsAddAuth'), canEdit: btn('colBizNewsEditAuth'), canDelete: btn('colBizNewsDeleteAuth') };
    }
    // null si ya se contestó el error. need = el botón que se exige (además de ver la pantalla)
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || !ab.canView || (need && !ab[need])) { fail(res, 'EC_FORBIDDEN', 403); return null; }
        return ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    // Las 13 columnas de Control Interno que lleva toda tabla (sin centro de costos)
    const ci = (req, createdAt) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, centroCostos: '', createdAt });
    const logChange = (req, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey: TABLE, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue, changedBy: changedByLabel(req),
    });
    const noStore = (res) => res.set('Cache-Control', 'no-store');

    const newsRow = (req, n) => ({ id: n.id, title: n.title, body: n.body, from: n.from, to: n.to, audience: n.audience, hidden: n.hidden, state: n.state, createdAt: n.createdAt, createdBy: n.createdBy, updatedAt: n.updatedAt, ...ci(req, n.createdAt) });
    function overview(req, ab) {
        const clientId = req.user.clientId;
        const settings = endCustomers.getSettings(clientId);
        return {
            abilities: ab, clientId, today: store.todayOf(clientId), listed: !!(settings && settings.listed),
            news: store.listOfClient(clientId).map((n) => newsRow(req, n)), limits: store.limits,
        };
    }
    const FAIL_STATUS = { NOT_FOUND: 404, TOO_MANY: 409 };
    const failFrom = (res, code) => fail(res, `NEWS_${code}`, FAIL_STATUS[code] || 400);

    app.get('/api/business/news/overview', requireAuth, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        noStore(res);
        res.json(overview(req, ab));
    });
    app.post('/api/business/news', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canAdd');
        if (!ab) return;
        const read = store.readNews(req.body);
        if (read.code) return failFrom(res, read.code);
        const out = store.create(req.user.clientId, read.fields, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        logChange(req, out.news.id, out.news.title, 'create', FIELD_KEYS.title, '', out.news.title);
        noStore(res);
        res.status(201).json(overview(req, ab));
    });
    app.put('/api/business/news/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canEdit');
        if (!ab) return;
        const read = store.readNews(req.body, { partial: true });
        if (read.code) return failFrom(res, read.code);
        if (!Object.keys(read.fields).length) return fail(res, 'NEWS_NOTHING');
        const out = store.update(req.user.clientId, idOf(req.params.id), read.fields, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        const { before, news } = out;
        const note = (key, a, b) => { if (String(a) !== String(b)) logChange(req, news.id, news.title, 'update', FIELD_KEYS[key], String(a), String(b)); };
        note('title', before.title, news.title); note('body', before.body, news.body); note('from', before.from, news.from); note('to', before.to || 'Sin fin', news.to || 'Sin fin');
        note('audience', audienceText(before.audience), audienceText(news.audience)); note('hidden', before.hidden ? 'Oculta' : 'Visible', news.hidden ? 'Oculta' : 'Visible');
        noStore(res);
        res.json(overview(req, ab));
    });
    app.delete('/api/business/news/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canDelete');
        if (!ab) return;
        const out = store.remove(req.user.clientId, idOf(req.params.id));
        if (out.error) return failFrom(res, out.error);
        logChange(req, out.news.id, out.news.title, 'delete', FIELD_KEYS.title, out.news.title, '');
        noStore(res);
        res.json(overview(req, ab));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/news', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[noticias-negocio] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE };
};
