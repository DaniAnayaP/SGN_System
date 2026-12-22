'use strict';
// ---------------------------------------------------------------------------
// MATERIAL DE APOYO › «MIS EVALUACIONES» (Daniel, maqueta «Material de apoyo por acceso», 2026-12-02; construido 2026-12-23): las rutas de cada PERSONA de una compañía (leer su ficha, hacer su evaluación de 15 preguntas)
// y de la administración de su compañía (elegir si es obligatoria, dispensar con un motivo, ver los resultados). Los datos y las reglas viven en materialEvalDb.js; la ficha y sus preguntas las escribe SGN (materialEvalAdmin.js).
// TODO está APAGADO por omisión: con el interruptor general apagado cada ruta contesta «apagado» y no guarda nada.
//
//   GET  /api/business/material-eval/me                → { enabled, items:[…lo mío], canManage, hasTeam }
//   GET  /api/business/material-eval/sheet?href=       → { sheet (sin preguntas), mine }        solo de una pantalla que tengo o que me piden revisar
//   POST /api/business/material-eval/attempt           → { href, lang } → las 15 preguntas en orden distinto cada vez (SIN la respuesta correcta)
//   POST /api/business/material-eval/attempt/:id/submit→ { answers:{ preguntaId: opciónMostrada } } → { score, total, passed, wrong:[números] }
//   GET  /api/business/material-eval/team              → { rows:[…] } la administración ve a toda la compañía; el jefe directo, a quienes le reportan
//   POST /api/business/material-eval/mode              → { userId, hrefs, mode } la administración elige opcional / obligatoria para esa pantalla / obligatoria para todo
//   POST /api/business/material-eval/dispense          → { userId, href, reason } la administración dispensa con su motivo (queda en el historial)
//   GET  /api/business/material-eval/history?userId=&href= → el historial de esa persona y pantalla (la administración, o la propia persona)
//
//   · Cada persona solo toca LO SUYO (su fila sale de su sesión, nunca de un parámetro); la administración solo ve y cambia a las personas de SU compañía. Las respuestas correctas nunca salen antes de calificar.
//   · No hay conteo de intentos ni espera: se puede repetir sin límite (el orden cambia), con un tope de peticiones por minuto contra abuso.
// ---------------------------------------------------------------------------
const MESSAGES = {
    EV_OFF: 'Las evaluaciones están apagadas.',
    EV_NO_SHEET: 'Esa pantalla todavía no tiene su ficha publicada.',
    EV_NOT_YOURS: 'Esa revisión no es tuya.',
    EV_NOT_PENDING: 'Esa revisión ya no está pendiente.',
    EV_ATTEMPT: 'Ese intento ya no existe. Empieza otro.',
    EV_ATTEMPT_DONE: 'Ese intento ya se calificó. Empieza otro.',
    EV_UNANSWERED: 'Falta contestar preguntas. Contesta las 15 para calificar.',
    EV_MODE: 'Elige una opción de la lista.',
    EV_REASON: 'Escribe el motivo (de 3 a 200 letras, sin enlaces ni correos).',
    EV_NOT_FOUND: 'No se encontró esa revisión.',
    EV_BAD: 'Los datos no son válidos.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { EV_OFF: 409, EV_NO_SHEET: 404, EV_NOT_YOURS: 403, EV_NOT_PENDING: 409, EV_ATTEMPT: 404, EV_ATTEMPT_DONE: 409, EV_NOT_FOUND: 404 };

module.exports = function registerMaterialEvalRoutes(app, deps) {
    const { requireAuth, requireClientAdmin, rateLimit, getUserById, getUserEffectiveGrantsRaw, matEval: store, changedByLabel } = deps;
    const limiter = (max, windowMs = 10 * 60 * 1000) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(300);
    const attemptLimiter = limiter(40);
    const writeLimiter = limiter(120);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    // Solo personas de una compañía (el equipo de SGN y las cuentas sin compañía no tienen evaluaciones)
    const person = (req, res, next) => (req.user && req.user.clientId ? next() : fail(res, 'FORBIDDEN', 403));
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const hrefOf = (raw) => (typeof raw === 'string' && raw.length <= 120 && /^[\w.-]+\.html(\?[\w=&.-]{1,40})?$/i.test(raw) ? raw : '');
    const langOf = (req) => (req.body && req.body.lang === 'en' ? 'en' : 'es');
    const hasTeam = (req) => !req.user.isClientAdmin && store.directReportIds(req.user.sub, req.user.clientId).length > 0;

    app.get('/api/business/material-eval/me', requireAuth, person, readLimiter, (req, res) => {
        noStore(res);
        const on = store.enabled();
        res.json({ enabled: on, items: on ? store.mine(req.user.sub) : [], canManage: !!req.user.isClientAdmin, hasTeam: on && hasTeam(req), total: store.QUESTIONS, passScore: store.PASS_SCORE });
    });

    app.get('/api/business/material-eval/sheet', requireAuth, person, readLimiter, (req, res) => {
        if (!store.enabled()) return fail(res, 'EV_OFF');
        const href = hrefOf(req.query.href);
        if (!href) return fail(res, 'EV_BAD');
        const mine = store.mine(req.user.sub).find((r) => r.href === href) || null;
        // la ficha la lee quien la debe revisar o quien ya tiene esa pantalla (la administración, también)
        const holds = !!req.user.isClientAdmin || !!mine || store.screensHeldBy(getUserEffectiveGrantsRaw(req.user.sub)).has(href);
        if (!holds) return fail(res, 'FORBIDDEN', 403);
        const sheet = store.sheetForPerson(href);
        if (!sheet) return fail(res, 'EV_NO_SHEET');
        noStore(res);
        return res.json({ sheet, mine });
    });

    app.post('/api/business/material-eval/attempt', requireAuth, person, attemptLimiter, (req, res) => {
        if (!store.enabled()) return fail(res, 'EV_OFF');
        const href = hrefOf(req.body && req.body.href);
        if (!href) return fail(res, 'EV_BAD');
        const out = store.startAttempt({ clientId: req.user.clientId, userId: req.user.sub, href, lang: langOf(req) });
        if (out.error) return fail(res, out.error);
        noStore(res);
        return res.status(201).json(out);
    });

    app.post('/api/business/material-eval/attempt/:id(\\d+)/submit', requireAuth, person, attemptLimiter, (req, res) => {
        if (!store.enabled()) return fail(res, 'EV_OFF');
        const out = store.submitAttempt({ clientId: req.user.clientId, userId: req.user.sub, attemptId: idOf(req.params.id), answers: req.body && req.body.answers });
        if (out.error) return res.status(out.error === 'EV_UNANSWERED' ? 400 : (HTTP[out.error] || 400)).json({ code: out.error, message: MESSAGES[out.error] || MESSAGES.FORBIDDEN, unanswered: out.unanswered || 0 });
        noStore(res);
        return res.json(out);
    });

    // La administración ve a toda su compañía; quien tiene gente a su cargo (el puesto de ellas reporta al suyo), solo a esa gente
    app.get('/api/business/material-eval/team', requireAuth, person, readLimiter, (req, res) => {
        if (!store.enabled()) return fail(res, 'EV_OFF');
        let ids = null;
        if (!req.user.isClientAdmin) {
            ids = store.directReportIds(req.user.sub, req.user.clientId);
            if (!ids.length) return fail(res, 'FORBIDDEN', 403);
        }
        noStore(res);
        return res.json({ rows: store.resultsFor(req.user.clientId, ids), canManage: !!req.user.isClientAdmin });
    });

    app.post('/api/business/material-eval/mode', requireAuth, requireClientAdmin, writeLimiter, (req, res) => {
        if (!store.enabled()) return fail(res, 'EV_OFF');
        const b = req.body || {};
        const userId = idOf(b.userId);
        const target = userId ? getUserById(userId, req.user.clientId) : null; // siempre de SU compañía
        if (!target || target.is_client_admin) return fail(res, 'EV_NOT_FOUND');
        const hrefs = Array.isArray(b.hrefs) ? b.hrefs.map(hrefOf).filter(Boolean).slice(0, 200) : [];
        if (!hrefs.length) return fail(res, 'EV_BAD');
        const out = store.setMode({ clientId: req.user.clientId, userId, hrefs, mode: String(b.mode || ''), actor: changedByLabel(req) });
        if (out.error) return fail(res, out.error);
        noStore(res);
        return res.json(out);
    });

    app.post('/api/business/material-eval/dispense', requireAuth, requireClientAdmin, writeLimiter, (req, res) => {
        if (!store.enabled()) return fail(res, 'EV_OFF');
        const b = req.body || {};
        const userId = idOf(b.userId);
        const target = userId ? getUserById(userId, req.user.clientId) : null;
        const href = hrefOf(b.href);
        if (!target || !href) return fail(res, 'EV_NOT_FOUND');
        const out = store.dispense({ clientId: req.user.clientId, userId, href, reason: b.reason, actor: changedByLabel(req) });
        if (out.error) return fail(res, out.error);
        noStore(res);
        return res.json(out);
    });

    app.get('/api/business/material-eval/history', requireAuth, person, readLimiter, (req, res) => {
        const userId = idOf(req.query.userId);
        const href = hrefOf(req.query.href);
        if (!userId || !href) return fail(res, 'EV_BAD');
        const own = userId === Number(req.user.sub);
        if (!own) {
            if (!req.user.isClientAdmin) return fail(res, 'FORBIDDEN', 403);
            if (!getUserById(userId, req.user.clientId)) return fail(res, 'EV_NOT_FOUND');
        }
        noStore(res);
        return res.json({ events: store.historyFor(req.user.clientId, userId, href) });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/material-eval', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[material-eval] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
};
