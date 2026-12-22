'use strict';
// ---------------------------------------------------------------------------
// CONFIGURACIÓN SaaS › PLATAFORMA › «FICHAS DE ACCESO» (Daniel, maqueta «Material de apoyo por acceso», 2026-12-02; construido 2026-12-23): donde el equipo de SGN escribe, UNA sola vez para todas las compañías,
// la ficha de cada pantalla del sistema y sus 15 preguntas de evaluación, y donde enciende o apaga las evaluaciones. TODO nace APAGADO. Los datos y las reglas viven en materialEvalDb.js; las rutas de las personas y de
// la administración de cada compañía, en materialEvalRoutes.js.
//
//   GET    /api/admin/material-eval                → { can, enabled, sheets:[…], screens:[…las pantallas sin ficha], missing, limits }
//   GET    /api/admin/material-eval/:id            → { sheet (con sus preguntas y la respuesta correcta), can }
//   POST   /api/admin/material-eval                → crea la ficha (borrador)                          «Crear y editar fichas» (a0)
//   PUT    /api/admin/material-eval/:id            → cambia la ficha y sus preguntas (borrador o publicada)  a0
//   POST   /api/admin/material-eval/:id/publish    → { published:true|false }                          «Publicar y retirar fichas» (a1)
//   DELETE /api/admin/material-eval/:id            →                                                   «Eliminar fichas» (a2)
//   POST   /api/admin/material-eval/enabled        → { enabled:true|false }                            «Encender y apagar las evaluaciones» (a3)
//
//   · Ver la pantalla = tener cualquier hoja de ella en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada). Hojas por posición en
//     SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 a a3. Lo nuevo va al final. Ninguna ruta de un negocio llega aquí (requireAdmin = solo el lado SaaS).
//   · No se publica con menos de 15 preguntas completas (texto, 3 opciones y la correcta) ni sin resumen en español; el servidor lo exige aunque la pantalla ya lo avise. El inglés es opcional (cae al español).
//   · Una ficha publicada que se edita y deja de tener sus 15 preguntas vuelve sola a borrador. Quitar una ficha libera a quien tenía su revisión pendiente.
//   · Todo cambio queda en el historial de la tabla (fichas-acceso-saas). Los textos no llevan enlaces, correos ni números largos.
// ---------------------------------------------------------------------------
const SCREEN = { TABLE_KEY: 'fichas-acceso-saas', ITEM: 'saas-eval-sheets', LEAVES: { edit: 'tabla::a0', publish: 'tabla::a1', remove: 'tabla::a2', switch: 'tabla::a3' } };
const MESSAGES = {
    EV_SCREEN: 'Elige una pantalla de la lista.',
    EV_SUMMARY: 'El resumen en español tiene hasta 600 letras y no lleva enlaces, correos ni números largos.',
    EV_SUMMARY_EN: 'El resumen en inglés tiene hasta 600 letras y no lleva enlaces, correos ni números largos.',
    EV_TOO_MANY: 'Una ficha lleva 15 preguntas, no más.',
    EV_QUESTION: 'Cada pregunta tiene hasta 200 letras y no lleva enlaces, correos ni números largos.',
    EV_OPTION: 'Cada opción tiene hasta 120 letras y no lleva enlaces, correos ni números largos.',
    EV_INCOMPLETE: 'Una pregunta necesita su texto y sus 3 opciones. Complétala o déjala en blanco.',
    EV_CORRECT: 'Marca cuál de las 3 opciones es la correcta.',
    EV_DUPLICATE: 'Las 3 opciones de una pregunta deben ser distintas.',
    EV_EXISTS: 'Esa pantalla ya tiene su ficha. Ábrela para cambiarla.',
    EV_LIMIT: 'Ya hay el máximo de fichas.',
    EV_NOT_FOUND: 'Esa ficha ya no existe.',
    EV_PUB_SUMMARY: 'Para publicarla escribe el resumen en español.',
    EV_PUB_15: 'Para publicarla necesita exactamente 15 preguntas completas.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { EV_NOT_FOUND: 404, EV_EXISTS: 409, EV_LIMIT: 409 };
const clip = (text, n = 120) => { const s = String(text == null ? '' : text); return s.length > n ? `${s.slice(0, n - 3)}…` : s; };

module.exports = function registerMaterialEvalAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, matEval: store } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(240);
    const writeLimiter = limiter(90);

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === SCREEN.ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), SCREEN.ITEM, SCREEN.LEAVES[key]);
    const canAll = (req) => Object.fromEntries(Object.keys(SCREEN.LEAVES).map((k) => [k, can(req, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (req, res, next) => (hasScreen(req) ? next() : fail(res, 'FORBIDDEN', 403));
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const labelOf = (sheet) => clip((sheet.label && sheet.label.es) || sheet.href);
    const statusText = (sheet) => (sheet.published ? 'Publicada' : 'Borrador');

    app.get('/api/admin/material-eval', requireAuth, requireAdmin, readLimiter, guard, (req, res) => {
        noStore(res);
        const sheets = store.listSheets();
        const taken = new Set(sheets.map((s) => s.href));
        res.json({
            can: canAll(req), enabled: store.enabled(), sheets,
            screens: store.menuIndex().screens.filter((s) => !taken.has(s.href)).map((s) => ({ href: s.href, label: s.label, where: s.where })),
            missing: store.missingDocs().length, limits: { questions: store.QUESTIONS, options: store.OPTIONS, summary: store.LIMITS.summary, question: store.LIMITS.question, option: store.LIMITS.option },
        });
    });
    app.get('/api/admin/material-eval/:id(\\d+)', requireAuth, requireAdmin, readLimiter, guard, (req, res) => {
        const sheet = store.getSheet(idOf(req.params.id));
        if (!sheet) return fail(res, 'EV_NOT_FOUND');
        noStore(res);
        return res.json({ sheet, can: canAll(req) });
    });
    app.post('/api/admin/material-eval', requireAuth, requireAdmin, writeLimiter, guard, (req, res) => {
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readSheetInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const dup = store.createCheck(parsed.value.href);
        if (dup) return fail(res, dup);
        const done = store.saveSheet(parsed.value, changedByLabel(req));
        logSaasChange(req, SCREEN.TABLE_KEY, done.sheet.id, labelOf(done.sheet), 'main.efFieldScreen', '', labelOf(done.sheet), 'create');
        noStore(res);
        return res.status(201).json({ sheet: done.sheet, can: canAll(req) });
    });
    app.put('/api/admin/material-eval/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, guard, (req, res) => {
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const current = store.getSheet(idOf(req.params.id));
        if (!current) return fail(res, 'EV_NOT_FOUND');
        const parsed = store.readSheetInput({ ...(req.body || {}), href: current.href }); // la pantalla de una ficha no cambia
        if (parsed.error) return fail(res, parsed.error);
        const done = store.saveSheet(parsed.value, changedByLabel(req));
        const after = done.sheet;
        if (current.summary.es !== after.summary.es || current.summary.en !== after.summary.en) logSaasChange(req, SCREEN.TABLE_KEY, after.id, labelOf(after), 'main.efFieldSummary', clip(current.summary.es), clip(after.summary.es), 'update');
        const qSig = (s) => JSON.stringify((s.questions || []).map((q) => [q.q, q.options, q.correct]));
        if (qSig(current) !== qSig(after)) logSaasChange(req, SCREEN.TABLE_KEY, after.id, labelOf(after), 'main.efFieldQuestions', `${current.questionCount}`, `${after.questionCount}`, 'update');
        if (current.published !== after.published) logSaasChange(req, SCREEN.TABLE_KEY, after.id, labelOf(after), 'main.efFieldStatus', statusText(current), statusText(after), 'update');
        noStore(res);
        return res.json({ sheet: after, can: canAll(req) });
    });
    app.post('/api/admin/material-eval/:id(\\d+)/publish', requireAuth, requireAdmin, writeLimiter, guard, (req, res) => {
        if (!can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const on = !!(req.body && req.body.published === true);
        const done = store.setPublished(idOf(req.params.id), on, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        if (done.before.published !== done.sheet.published) logSaasChange(req, SCREEN.TABLE_KEY, done.sheet.id, labelOf(done.sheet), 'main.efFieldStatus', statusText(done.before), statusText(done.sheet), 'update');
        noStore(res);
        return res.json({ sheet: done.sheet, can: canAll(req) });
    });
    app.delete('/api/admin/material-eval/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, guard, (req, res) => {
        if (!can(req, 'remove')) return fail(res, 'FORBIDDEN', 403);
        const done = store.removeSheet(idOf(req.params.id));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, SCREEN.TABLE_KEY, done.sheet.id, labelOf(done.sheet), 'main.efFieldScreen', labelOf(done.sheet), '', 'delete');
        noStore(res);
        return res.json({ ok: true, can: canAll(req) });
    });
    app.post('/api/admin/material-eval/enabled', requireAuth, requireAdmin, writeLimiter, guard, (req, res) => {
        if (!can(req, 'switch')) return fail(res, 'FORBIDDEN', 403);
        const before = store.enabled();
        const on = !!(req.body && req.body.enabled === true);
        store.setEnabled(on, changedByLabel(req));
        if (before !== on) logSaasChange(req, SCREEN.TABLE_KEY, 'switch', 'Evaluaciones', 'main.efFieldSwitch', before ? 'Encendidas' : 'Apagadas', on ? 'Encendidas' : 'Apagadas', 'update');
        noStore(res);
        return res.json({ enabled: store.enabled(), can: canAll(req) });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/material-eval', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[material-eval] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { SCREEN, TABLE_KEY: SCREEN.TABLE_KEY, hasScreen };
};
