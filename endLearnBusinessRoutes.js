'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · APRENDER, pieza 3. Las rutas del NEGOCIO (/api/business/learn/*) de la pantalla «Videos y guías» (Mis clientes › Atención a clientes › Mi negocio).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endLearnRoutes.js y las del equipo de SGN en endLearnAdmin.js.
//
//   · Con sesión del sistema (requireAuth) y el departamento «Mis clientes» contratado. Ver la pantalla = tener su hoja en el árbol (la administración del cliente entra siempre a lo contratado);
//     cada botón (agregar, cambiar u ocultar, borrar) pide SU hoja y el servidor la revisa aunque la pantalla ya la enseñe bloqueada.
//   · Con el interruptor global «Aprender» de SGN apagado TODAS las rutas contestan 403 LEARN_OFF.
//   · El negocio ve y toca SOLO lo suyo: todo se filtra por su cliente. De cada video ve cuántas personas lo vieron (un número); NUNCA quiénes, ni su dinero, ni nada de lo suyo.
//   · SGN no guarda videos ni PDF: aquí solo se guardan los ENLACES, revisados con endLearn.js (solo https, sin usuario, sin IP ni «localhost», sin letras raras en el sitio, sin espacios).
//   · Toda acción queda en el historial de su tabla (ec-learn-videos).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const el = require('./endLearn');
const { makeBizActions, wantsEnglish } = require('./endBizActions');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-videos';
const SCREEN = { area: 'Atención a clientes', modulo: 'Mis clientes', pantalla: 'Videos y guías' };
const TABLE = 'ec-learn-videos';

const MESSAGES = {
    EC_FORBIDDEN: 'No tienes permiso para esto en Mis clientes.',
    LEARN_OFF: 'El servicio «Aprender» todavía no está abierto.',
    LEARN_TITLE: 'Escribe el título del video (hasta 80 letras).',
    LEARN_DESC: 'La descripción puede tener hasta 280 letras.',
    LEARN_VIDEO_URL: 'Escribe el enlace del video completo, que empiece con https:// y sea de un sitio de Internet (sin IP, sin usuario ni espacios).',
    LEARN_GUIDE_URL: 'El enlace de la guía debe empezar con https:// y ser de un sitio de Internet (sin IP, sin usuario ni espacios), o quedar vacío.',
    LEARN_SORT: 'El orden es un número entero de 0 a 9999.',
    LEARN_HIDDEN: 'Elige si el video queda visible u oculto.',
    LEARN_SERVICE: 'Ese servicio no es de tu negocio.',
    LEARN_NOT_FOUND: 'Ese video ya no existe.',
    LEARN_TOO_MANY: 'Ya llegaste al máximo de videos.',
    LEARN_NOTHING: 'No hay nada que cambiar.',
    LEARN_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
    LEARN_ACTION_ID: 'La clave de esta acción no es válida.',
};
// Los mismos mensajes en inglés: solo salen si quien llama (la App) manda lang=en; la Web no lo manda y todo sigue en español
const MESSAGES_EN = {
    EC_FORBIDDEN: 'You do not have permission for this in My customers.',
    LEARN_OFF: 'The “Learn” service is not open yet.',
    LEARN_TITLE: 'Write the video title (up to 80 letters).',
    LEARN_DESC: 'The description can have up to 280 letters.',
    LEARN_VIDEO_URL: 'Write the full video link: it must start with https:// and be on an Internet site (no IP, no user, no spaces).',
    LEARN_GUIDE_URL: 'The guide link must start with https:// and be on an Internet site (no IP, no user, no spaces), or be left empty.',
    LEARN_SORT: 'The order is a whole number from 0 to 9999.',
    LEARN_HIDDEN: 'Choose whether the video is visible or hidden.',
    LEARN_SERVICE: 'That service does not belong to your business.',
    LEARN_NOT_FOUND: 'That video no longer exists.',
    LEARN_TOO_MANY: 'You reached the maximum number of videos.',
    LEARN_NOTHING: 'There is nothing to change.',
    LEARN_RATE: 'Too many actions in a row. Wait a moment.',
    LEARN_ACTION_ID: 'This action’s key is not valid.',
};
// Cómo se llama cada acción en el historial cuando ya no valió («Sin efecto»)
const ACTION_ES = { 'learn-create': 'Agregar video', 'learn-update': 'Cambiar u ocultar video', 'learn-delete': 'Borrar video' };
const fail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: (wantsEnglish(res.req) && MESSAGES_EN[code]) || MESSAGES[code] || code, ...extra });

module.exports = function registerEndLearnBusinessRoutes(app, deps) {
    const { requireAuth, rateLimit, endLearn: learn, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel, endCustomers } = deps;
    const acts = makeBizActions(endCustomers);
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'LEARN_RATE', message: MESSAGES.LEARN_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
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
        return { contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF), canAdd: btn('colLearnAddAuth'), canEdit: btn('colLearnEditAuth'), canDelete: btn('colLearnDeleteAuth') };
    }
    // null si ya se contestó el error. need = el botón que se exige (además de ver la pantalla)
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || !ab.canView || (need && !ab[need])) { fail(res, 'EC_FORBIDDEN', 403); return null; }
        if (!learn.isEnabled()) { fail(res, 'LEARN_OFF', 403); return null; }
        return ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    // Las 13 columnas de Control Interno que lleva toda tabla (sin centro de costos)
    const ci = (req, createdAt) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, centroCostos: '', createdAt });
    // lo que la App hizo sin conexión lleva «(hecho sin conexión)» al final del valor nuevo; la Web no lo trae
    const logChange = (req, recordId, recordLabel, action, fieldKey, oldValue, newValue) => logTableChange({
        clientId: req.user.clientId, tableKey: TABLE, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue: req.bizOfflineNote && typeof newValue === 'string' ? `${newValue}${req.bizOfflineNote}` : newValue, changedBy: changedByLabel(req),
    });
    // Reintento seguro de la App (ver endBizActions.js): true = ya se contestó (reintento o clave mala). Sin «actionId» (la Web) no hace nada.
    const once = (req, res, ab, action, recordId) => acts.begin(req, res, {
        action, recordId, actionIdCode: 'LEARN_ACTION_ID',
        fail: (code, status, extra) => fail(res, code, status, extra),
        replay: () => { noStore(res); res.json({ ...overview(req, ab), replayed: true }); },
        noEffect: recordId ? (code) => logChange(req, recordId, '', 'update', 'main.cliNoEffect', '', `${ACTION_ES[action] || action} · ${MESSAGES[code] || code}`) : null,
    });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const FIELD_KEYS = { title: 'main.colLearnTitle', description: 'main.colLearnDesc', videoUrl: 'main.colLearnVideoUrl', guideUrl: 'main.colLearnGuideUrl', serviceName: 'main.colLearnService', sort: 'main.colLearnOrder', hidden: 'main.colLearnState' };

    const videoRow = (req, v) => ({
        id: v.id, title: v.title, description: v.description, videoUrl: v.videoUrl, guideUrl: v.guideUrl, serviceId: v.serviceId, serviceName: v.serviceName, sort: v.sort, hidden: v.hidden, views: v.views,
        createdAt: v.createdAt, createdBy: v.createdBy, updatedAt: v.updatedAt, ...ci(req, v.createdAt),
    });
    function overview(req, ab) {
        const clientId = req.user.clientId;
        return {
            abilities: ab, clientId, videos: learn.listVideosOfClient(clientId).map((v) => videoRow(req, v)), services: learn.listServices(clientId),
            limits: { title: el.TITLE_MAX, description: el.DESC_MAX, url: el.URL_MAX, sort: el.SORT_MAX, maxVideos: learn.getLimits().maxVideos },
        };
    }
    const FAIL_STATUS = { NOT_FOUND: 404, TOO_MANY: 409, SERVICE: 400 };
    const failFrom = (res, code) => fail(res, `LEARN_${code}`, FAIL_STATUS[code] || 400);

    app.get('/api/business/learn/overview', requireAuth, (req, res) => {
        const ab = gate(req, res);
        if (!ab) return;
        noStore(res);
        res.json(overview(req, ab));
    });
    app.post('/api/business/learn/videos', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canAdd');
        if (!ab) return;
        if (once(req, res, ab, 'learn-create', 0)) return;
        const read = el.readVideo(req.body);
        if (read.code) return failFrom(res, read.code);
        const out = learn.createVideo(req.user.clientId, read.fields, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        logChange(req, out.video.id, out.video.title, 'create', FIELD_KEYS.title, '', out.video.title);
        noStore(res);
        res.status(201).json(overview(req, ab));
    });
    app.put('/api/business/learn/videos/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canEdit');
        if (!ab) return;
        if (once(req, res, ab, 'learn-update', idOf(req.params.id))) return;
        const read = el.readVideo(req.body, { partial: true });
        if (read.code) return failFrom(res, read.code);
        if (!Object.keys(read.fields).length) return fail(res, 'LEARN_NOTHING');
        const out = learn.updateVideo(req.user.clientId, idOf(req.params.id), read.fields, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        const { before, video } = out;
        const note = (key, a, b) => { if (String(a) !== String(b)) logChange(req, video.id, video.title, 'update', FIELD_KEYS[key], String(a), String(b)); };
        note('title', before.title, video.title); note('description', before.description, video.description); note('videoUrl', before.videoUrl, video.videoUrl); note('guideUrl', before.guideUrl, video.guideUrl);
        note('serviceName', before.serviceName, video.serviceName); note('sort', before.sort, video.sort);
        if (before.hidden !== video.hidden) logChange(req, video.id, video.title, 'update', FIELD_KEYS.hidden, before.hidden ? 'Oculto' : 'Visible', video.hidden ? 'Oculto' : 'Visible');
        noStore(res);
        res.json(overview(req, ab));
    });
    app.delete('/api/business/learn/videos/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canDelete');
        if (!ab) return;
        if (once(req, res, ab, 'learn-delete', idOf(req.params.id))) return;
        const out = learn.deleteVideo(req.user.clientId, idOf(req.params.id));
        if (out.error) return failFrom(res, out.error);
        logChange(req, out.video.id, out.video.title, 'delete', FIELD_KEYS.title, out.video.title, '');
        noStore(res);
        res.json(overview(req, ab));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/learn', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[aprender] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE };
};
