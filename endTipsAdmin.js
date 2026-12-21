'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · CONSEJOS de SGN (Daniel, 2026-12-20; maqueta «Consejos en Umbral»): donde el equipo de SGN escribe, revisa y publica los consejos que ve TODA la gente en el servicio «Consejos» de la App 2.
// En UMBRAL › Consejos › Administración (desde 2026-12-21, cuando Consejos pasó a ser un servicio con su prueba y su contrato; antes iba en «Para todos»); la hoja del árbol de Equipo SaaS sigue siendo una sola: saas-tips (el cobro y la base de datos llevan las suyas: saas-charge-tips y saas-db-tips). Los datos y las reglas viven en endTipsDb.js; las rutas de la persona, en endTipsRoutes.js.
//
//   GET    /api/admin/umbral-tips              → { can, today, todayId, openAll, notices, rows:[…], counts, catalog, limits }
//   GET    /api/admin/umbral-tips/:id          → { tip:{…con los dos idiomas}, can }
//   POST   /api/admin/umbral-tips              → crea (borrador, o con { status:'review'|'published' })     «Crear y editar» (a0) [+ «Publicar y retirar» (a1) si no es borrador]
//   PUT    /api/admin/umbral-tips/:id          → cambia el consejo (y su estado si viene { status })        a0 [+ a1 si cambia el estado]
//   POST   /api/admin/umbral-tips/:id/status   → { status:'draft'|'review'|'published' }                     «Publicar y retirar» (a1)
//   DELETE /api/admin/umbral-tips/:id          →                                                             «Eliminar» (a2)
//   POST   /api/admin/umbral-tips/import       → { rows:[[…]] } crea BORRADORES desde un Excel               a0
//   PUT    /api/admin/umbral-tips/settings     → { openAll?, notices?:{es,en} }  «abierto para todas las personas» (sin prueba ni contrato) o vuelve a lo normal, y cambia el aviso   «Abrir o cerrar y cambiar el aviso» (a3)
//
//   · Ver la pantalla = tener cualquier hoja de «saas-tips» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 a a3. Lo nuevo va al final.
//   · REGLA DE CUIDADO: un tema delicado (salud, leyes, dinero) no se publica sin «Revisado por un profesional» con su nombre; el servidor lo exige aunque la pantalla lo avise.
//   · Solo los PUBLICADOS los ve la gente. Todo cambio queda en el historial de su tabla (consejos-umbral). Los consejos no llevan enlaces, correos ni números largos.
// ---------------------------------------------------------------------------
const { mxToday } = require('./endDatesDb');

const TABLE_KEY = 'consejos-umbral';
const ITEM = 'saas-tips';
const LEAVES = { edit: 'tabla::a0', publish: 'tabla::a1', remove: 'tabla::a2', settings: 'tabla::a3' };
const MESSAGES = {
    NOT_FOUND: 'Ese consejo ya no existe.',
    KIND: 'Elige si es un «Consejo» o un «Paso a paso».',
    TOPIC: 'Elige el tema del consejo.',
    SUB: 'Ese apartado no es de ese tema.',
    STAGE: 'Elige etapas válidas o déjalas vacías (vale para todas).',
    TITLE: 'Escribe el título en español (hasta 120 letras, sin enlaces ni números largos).',
    TITLE_EN: 'Si escribes algo en inglés, el título en inglés es obligatorio (hasta 120 letras, sin enlaces ni números largos).',
    BODY: 'Escribe el texto del consejo (hasta 1,200 letras, sin enlaces ni números largos).',
    BODY_EN: 'El texto en inglés debe tener hasta 1,200 letras y no llevar enlaces ni números largos.',
    MATERIALS: 'Los materiales: hasta 10, de 80 letras cada uno, sin enlaces ni números largos.',
    STEPS: 'Un «Paso a paso» necesita al menos un paso (hasta 12, de 240 letras cada uno, sin enlaces ni números largos).',
    WATCH: 'El «Ojo» tiene hasta 240 letras y no lleva enlaces ni números largos.',
    DATE: 'Elige una fecha válida para el consejo del día, o déjala vacía.',
    REVIEWER: 'El nombre de quien revisó tiene hasta 60 letras y no lleva enlaces ni números largos.',
    REVIEW: 'Este tema es delicado (salud, leyes o dinero): para publicarlo escribe el nombre del profesional que lo revisó.',
    NOTICE: 'El aviso lleva hasta 140 letras y no lleva enlaces ni números largos.',
    LIMIT: 'Ya hay el máximo de consejos. Elimina alguno que ya no uses.',
    STATUS: 'Ese cambio de estado no se puede hacer desde el estado actual.',
    IMPORT_SIZE: 'El archivo trae demasiados renglones (hasta 200 por vez).',
    IMPORT_EMPTY: 'El archivo no trae renglones para importar.',
    ENABLED: 'Elige si el servicio queda abierto para todas las personas o no.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, LIMIT: 409, STATUS: 409 };
const STATUS_ES = { draft: 'Borrador', review: 'En revisión', published: 'Publicado' };
const KIND_ES = { tip: 'Consejo', steps: 'Paso a paso' };
const clip = (text, n = 200) => { const s = String(text == null ? '' : text); return s.length > n ? `${s.slice(0, n - 3)}…` : s; };

module.exports = function registerEndTipsAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endTips: store } = deps;
    const NAMES = store.NAMES;
    const nameOf = (group, key) => (NAMES[group][key] ? NAMES[group][key].es : key);
    const topicText = (t) => `${nameOf('topics', t.topic)}${t.sub ? ` › ${nameOf('subs', t.sub)}` : ''}`;
    const stageText = (t) => (t.stages.length ? t.stages.map((s) => nameOf('stages', s)).join(', ') : 'Todas');
    const contentText = (t) => clip(`${t.es.body || t.es.steps.join(' · ')}${t.en.title ? ' / EN' : ''}`);
    // Cada dato que puede cambiar: [llave del nombre de su columna en el historial, cómo se ve su valor]
    const FIELD_LOG = [
        ['main.tpFieldTitle', (t) => clip(`${t.es.title}${t.en.title ? ` / ${t.en.title}` : ''}`)],
        ['main.tpFieldTopic', topicText],
        ['main.tpFieldStage', stageText],
        ['main.tpFieldKind', (t) => KIND_ES[t.kind]],
        ['main.tpFieldText', contentText],
        ['main.tpFieldReviewed', (t) => t.reviewedBy || '—'],
        ['main.tpFieldFeature', (t) => t.featureDate || '—'],
    ];
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(240);
    const writeLimiter = limiter(90);
    const importLimiter = limiter(10);

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const canAll = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (req, res) => { if (!hasScreen(req)) { fail(res, 'FORBIDDEN', 403); return false; } return true; };
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const labelOf = (t) => clip(t.es.title, 60);
    const statusOf = (body) => { const s = body && body.status; return typeof s === 'string' && store.STATUSES.includes(s) ? s : ''; };

    app.get('/api/admin/umbral-tips', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ can: canAll(req), ...store.adminList() });
    });
    app.get('/api/admin/umbral-tips/:id(\\d+)', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const tip = store.get(idOf(req.params.id));
        if (!tip) return fail(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ tip, can: canAll(req) });
    });
    app.post('/api/admin/umbral-tips', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const status = statusOf(req.body) || 'draft';
        if (status !== 'draft' && !can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const made = store.create(parsed.value, changedByLabel(req), status);
        if (made.error) return fail(res, made.error);
        logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.tpFieldTitle', '', labelOf(made.row), 'create');
        if (status !== 'draft') logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.tpFieldStatus', STATUS_ES.draft, STATUS_ES[status], 'update');
        noStore(res);
        return res.status(201).json({ tip: made.row, can: canAll(req) });
    });
    // «Importar de Excel»: solo borradores. Cada renglón con error se avisa con su número; los buenos se crean.
    app.post('/api/admin/umbral-tips/import', requireAuth, requireAdmin, importLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const rows = req.body && req.body.rows;
        if (!Array.isArray(rows) || !rows.length) return fail(res, 'IMPORT_EMPTY');
        const done = store.importRows(rows, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        for (const t of done.created) logSaasChange(req, TABLE_KEY, t.id, labelOf(t), 'main.tpFieldTitle', '', labelOf(t), 'create');
        noStore(res);
        return res.status(done.created.length ? 201 : 200).json({ created: done.created.length, errors: done.errors, can: canAll(req) });
    });
    app.put('/api/admin/umbral-tips/settings', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'settings')) return fail(res, 'FORBIDDEN', 403);
        const body = req.body || {};
        if (body.openAll !== undefined && typeof body.openAll !== 'boolean') return fail(res, 'ENABLED');
        if (body.notices !== undefined) {
            const before = store.notices();
            const done = store.setNotices(body.notices);
            if (done.error) return fail(res, done.error);
            for (const l of ['es', 'en']) if (before[l] !== done.notices[l]) logSaasChange(req, TABLE_KEY, `tips-notice-${l}`, store.SERVICE_NAME.es, 'main.tpFieldNotice', clip(before[l]), clip(done.notices[l]), 'update');
        }
        if (typeof body.openAll === 'boolean') {
            const before = store.isOpenAll();
            const after = before === body.openAll ? before : store.setOpenAll(body.openAll);
            if (before !== after) logSaasChange(req, TABLE_KEY, 'tips-switch', store.SERVICE_NAME.es, 'main.tpFieldSwitch', before ? 'Abierto para todas' : 'Con prueba y contrato', after ? 'Abierto para todas' : 'Con prueba y contrato', 'update');
        }
        noStore(res);
        return res.json({ openAll: store.isOpenAll(), notices: store.notices(), can: canAll(req) });
    });
    app.put('/api/admin/umbral-tips/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const wanted = statusOf(req.body);
        const current = store.get(idOf(req.params.id));
        if (!current) return fail(res, 'NOT_FOUND');
        if (wanted && wanted !== current.status && !can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const done = store.update(current.id, parsed.value, changedByLabel(req), wanted);
        if (done.error) return fail(res, done.error);
        for (const [fieldKey, show] of FIELD_LOG) {
            const was = show(done.before); const now = show(done.row);
            if (was !== now) logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), fieldKey, was, now, 'update');
        }
        if (done.before.status !== done.row.status) logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.tpFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ tip: done.row, can: canAll(req) });
    });
    app.post('/api/admin/umbral-tips/:id(\\d+)/status', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const done = store.setStatus(idOf(req.params.id), String((req.body || {}).status || ''), changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.tpFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ tip: done.row, can: canAll(req) });
    });
    app.delete('/api/admin/umbral-tips/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'remove')) return fail(res, 'FORBIDDEN', 403);
        const done = store.remove(idOf(req.params.id));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.tpFieldTitle', labelOf(done.row), '', 'delete');
        noStore(res);
        return res.json({ ok: true, can: canAll(req) });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/umbral-tips', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[umbral-consejos] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    void mxToday;
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
