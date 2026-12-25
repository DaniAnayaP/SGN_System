'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · NOTICIAS de SGN (Daniel, 2026-12-24; «Novedades A · Escaparate»): donde el equipo de SGN escribe y publica las noticias que ve TODA la gente en «Novedades» de la App 2.
// En UMBRAL › «Para todos» › Administración; una sola hoja en el árbol de Equipo SaaS: saas-news. Los datos y las reglas viven en endNewsDb.js; lo que lee la persona, en endNewsRoutes.js.
//
//   GET    /api/admin/umbral-news              → { can:{edit,publish,remove}, today, rows:[…con state], counts, limits }
//   GET    /api/admin/umbral-news/:id          → { news:{…con los dos idiomas}, can }
//   POST   /api/admin/umbral-news              → crea (borrador, o publicada si { publish:true })        «Crear y editar» (a0) [+ «Publicar y retirar» (a1) si publica]
//   PUT    /api/admin/umbral-news/:id          → cambia la noticia (y la publica si { publish:true })    a0 [+ a1]
//   POST   /api/admin/umbral-news/:id/status   → { status:'published'|'draft' }                         «Publicar y retirar» (a1)
//   DELETE /api/admin/umbral-news/:id          →                                                        «Eliminar» (a2)
//
//   · Ver la pantalla = tener cualquier hoja de «saas-news» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 a a2. Lo nuevo va al final.
//   · Editar una publicada cambia lo que se ve en el momento. Todo cambio queda en el historial de su tabla (noticias-umbral).
// ---------------------------------------------------------------------------
const { mxToday } = require('./endDatesDb');

const TABLE_KEY = 'noticias-umbral';
const ITEM = 'saas-news';
const LEAVES = { edit: 'tabla::a0', publish: 'tabla::a1', remove: 'tabla::a2' };
const MESSAGES = {
    NOT_FOUND: 'Esa noticia ya no existe.',
    TITLE: 'Escribe el título en español (hasta 80 letras, sin números largos). El título en inglés es opcional.',
    TITLE_EN: 'El título en inglés debe tener hasta 80 letras y no llevar números largos.',
    BODY: 'Escribe la noticia en español (hasta 600 letras, sin números largos). En inglés es opcional.',
    BODY_EN: 'La noticia en inglés debe tener hasta 600 letras y no llevar números largos.',
    DATE: 'Elige fechas válidas.',
    RANGE: 'La fecha «Hasta» no puede ser antes que «Desde».',
    LIMIT: 'Ya hay el máximo de noticias. Elimina alguna que ya no uses.',
    PAST: 'Esa fecha ya pasó: no se puede publicar. Cambia los días o déjala como borrador.',
    STATUS: 'Ese cambio de estado no se puede hacer desde el estado actual.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, LIMIT: 409, PAST: 409, STATUS: 409 };
const STATUS_ES = { draft: 'Borrador', published: 'Publicada' };
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
const both = (pair) => clip(`${pair.es}${pair.en ? ` / ${pair.en}` : ''}`);
// Cada dato que puede cambiar: [llave del nombre de su columna en el historial, cómo se ve su valor]
const FIELD_LOG = [
    ['main.nwFieldTitle', (n) => both(n.titles)],
    ['main.nwFieldBody', (n) => both(n.bodies)],
    ['main.nwFieldWhen', (n) => (n.endDate ? `${n.startDate} → ${n.endDate}` : n.startDate)],
];

module.exports = function registerEndNewsAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endNews: store, endBizNews: biz, logTableChange } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(240);
    const writeLimiter = limiter(90);

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const canAll = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (req, res) => { if (!hasScreen(req)) { fail(res, 'FORBIDDEN', 403); return false; } return true; };
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const labelOf = (n) => clip(n.titles.es).slice(0, 60);
    const publishFlag = (body) => !!(body && body.publish === true);

    app.get('/api/admin/umbral-news', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ can: canAll(req), ...store.adminList() });
    });
    app.get('/api/admin/umbral-news/:id(\\d+)', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const news = store.get(idOf(req.params.id));
        if (!news) return fail(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ news, can: canAll(req) });
    });
    app.post('/api/admin/umbral-news', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const publish = publishFlag(req.body);
        if (publish && !can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const made = store.create(parsed.value, changedByLabel(req), publish, mxToday());
        if (made.error) return fail(res, made.error);
        logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.nwFieldTitle', '', labelOf(made.row), 'create');
        if (publish) logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.nwFieldStatus', STATUS_ES.draft, STATUS_ES.published, 'update');
        noStore(res);
        return res.status(201).json({ news: made.row, can: canAll(req) });
    });
    app.put('/api/admin/umbral-news/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const publish = publishFlag(req.body);
        if (publish && !can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const done = store.update(idOf(req.params.id), parsed.value, changedByLabel(req), publish, mxToday());
        if (done.error) return fail(res, done.error);
        for (const [fieldKey, show] of FIELD_LOG) {
            const was = show(done.before); const now = show(done.row);
            if (was !== now) logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), fieldKey, was, now, 'update');
        }
        if (done.before.status !== done.row.status) logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.nwFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ news: done.row, can: canAll(req) });
    });
    app.post('/api/admin/umbral-news/:id(\\d+)/status', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const done = store.setStatus(idOf(req.params.id), String((req.body || {}).status || ''), changedByLabel(req), mxToday());
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.nwFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ news: done.row, can: canAll(req) });
    });
    app.delete('/api/admin/umbral-news/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'remove')) return fail(res, 'FORBIDDEN', 403);
        const done = store.remove(idOf(req.params.id));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.nwFieldTitle', labelOf(done.row), '', 'delete');
        noStore(res);
        return res.json({ ok: true, can: canAll(req) });
    });

    // ---- las noticias que escriben los NEGOCIOS: SGN las ve y puede retirarlas (y devolverlas). No las cambia ni las borra: eso es del negocio. ----
    const bizView = (n) => ({ id: n.id, company: n.company, title: n.title, body: n.body, startDate: n.from, endDate: n.to, audience: n.audience, state: n.state, createdAt: n.createdAt, updatedAt: n.retiredAt || n.updatedAt || n.createdAt });
    app.get('/api/admin/umbral-news/biz', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ rows: biz.listForSgn().map(bizView), can: canAll(req) });
    });
    app.post('/api/admin/umbral-news/biz/:id(\\d+)/retire', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const retired = (req.body || {}).retired;
        if (typeof retired !== 'boolean') return fail(res, 'STATUS');
        const done = biz.setRetired(idOf(req.params.id), retired, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        const n = done.news; const was = retired ? 'Visible' : 'Retirada por SGN'; const now = retired ? 'Retirada por SGN' : 'Visible';
        const company = (biz.listForSgn().find((x) => x.id === n.id) || {}).company || `Negocio ${n.clientId}`;
        logSaasChange(req, TABLE_KEY, n.id, clip(`${company}: ${n.title}`).slice(0, 60), 'main.nwFieldStatus', was, now, 'update');
        logTableChange({ clientId: n.clientId, tableKey: 'ec-noticias', recordId: n.id, recordLabel: n.title, action: 'update', fieldKey: 'main.colBizNewsState', oldValue: was, newValue: now, changedBy: 'SGN' }); // el negocio también lo ve en su historial
        noStore(res);
        return res.json({ rows: biz.listForSgn().map(bizView), can: canAll(req) });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/umbral-news', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[umbral-noticias] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
