'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · FRASES DEL DÍA de SGN (Daniel, 2026-12-16; maqueta «Novedades: frases del día»): donde el equipo de SGN escribe y programa las frases cortas que ve TODA la gente en «Novedades» de la App 2.
// Pieza 1: solo las de SGN. En UMBRAL › «Para todos» › Administración; una sola hoja en el árbol de Equipo SaaS: saas-phrases. Los datos y la regla de «qué frase toca hoy» viven en endPhrasesDb.js.
//
//   GET    /api/admin/umbral-phrases              → { can:{edit,publish,remove}, today, todayId, rows:[…], counts, limits }
//   GET    /api/admin/umbral-phrases/:id          → { phrase:{…con los dos idiomas}, can }
//   POST   /api/admin/umbral-phrases              → crea (borrador, o programada si { publish:true })        «Crear y editar» (a0) [+ «Programar y retirar» (a1) si programa]
//   PUT    /api/admin/umbral-phrases/:id          → cambia la frase (y la programa si { publish:true })      a0 [+ a1]
//   POST   /api/admin/umbral-phrases/:id/status   → { status:'published'|'draft' }                           «Programar y retirar» (a1)
//   DELETE /api/admin/umbral-phrases/:id          →                                                          «Eliminar» (a2)
//   PUT    /api/admin/umbral-phrases/factory/:key → { on:true|false }  enciende o apaga una frase de FÁBRICA (key «f01»… o «all» = todas)   «Programar y retirar» (a1)
//
//   · Ver la pantalla = tener cualquier hoja de «saas-phrases» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 a a2. Lo nuevo va al final.
//   · Solo las frases PROGRAMADAS (status 'published') las ve la gente; editar una programada cambia lo que se ve en el momento.
//   · Todo cambio queda en el historial de su tabla (frases-umbral). Los textos no llevan números largos (tarjetas o cuentas); SGN no cobra ni promete nada aquí.
// ---------------------------------------------------------------------------
const { mxToday } = require('./endDatesDb');
const factoryList = require('./endPhrasesFactory');

const TABLE_KEY = 'frases-umbral';
const ITEM = 'saas-phrases';
const LEAVES = { edit: 'tabla::a0', publish: 'tabla::a1', remove: 'tabla::a2' };
const MESSAGES = {
    NOT_FOUND: 'Esa frase ya no existe.',
    MODE: 'Elige cuándo sale la frase: cada día, un día concreto o varios días seguidos.',
    TEXT: 'Escribe la frase en español (hasta 140 letras, sin números largos). La frase en inglés es opcional.',
    TEXT_EN: 'La frase en inglés debe tener hasta 140 letras y no llevar números largos.',
    THEME: 'Elige una categoría de la lista.',
    DATE: 'Elige fechas válidas.',
    RANGE: 'La fecha «Hasta» no puede ser antes que «Desde».',
    LONG: 'Una frase puede salir hasta 31 días seguidos.',
    LIMIT: 'Ya hay el máximo de frases. Elimina alguna que ya no uses.',
    PAST: 'Esa fecha ya pasó: no se puede programar. Cambia los días o déjala como borrador.',
    STATUS: 'Ese cambio de estado no se puede hacer desde el estado actual.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, LIMIT: 409, PAST: 409, STATUS: 409 };
const MODE_ES = { daily: 'Cada día (rotación)', day: 'Un día concreto', range: 'Varios días seguidos' };
const STATUS_ES = { draft: 'Borrador', published: 'Programada' };
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
const whenText = (p) => (p.mode === 'daily' ? MODE_ES.daily : p.startDate === p.endDate ? `${MODE_ES.day}: ${p.startDate}` : `${MODE_ES.range}: ${p.startDate} → ${p.endDate}`);
// Cada dato que puede cambiar: [llave del nombre de su columna en el historial, cómo se ve su valor]
const FIELD_LOG = [
    ['main.phFieldText', (p) => clip(`${p.texts.es}${p.texts.en ? ` / ${p.texts.en}` : ''}`)],
    ['main.phFieldWhen', whenText],
    ['main.phFieldTheme', (p) => factoryList.themeName(p.theme, 'es')],
];

module.exports = function registerEndPhrasesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endPhrases: store } = deps;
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
    const labelOf = (p) => clip(p.texts.es).slice(0, 60);
    const publishFlag = (body) => !!(body && body.publish === true);

    app.get('/api/admin/umbral-phrases', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ can: canAll(req), ...store.adminList() });
    });
    app.get('/api/admin/umbral-phrases/:id(\\d+)', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const phrase = store.get(idOf(req.params.id));
        if (!phrase) return fail(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ phrase, can: canAll(req) });
    });
    app.post('/api/admin/umbral-phrases', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const publish = publishFlag(req.body);
        if (publish && !can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const made = store.create(parsed.value, changedByLabel(req), publish, mxToday());
        if (made.error) return fail(res, made.error);
        logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.phFieldText', '', labelOf(made.row), 'create');
        if (publish) logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.phFieldStatus', STATUS_ES.draft, STATUS_ES.published, 'update');
        noStore(res);
        return res.status(201).json({ phrase: made.row, can: canAll(req) });
    });
    app.put('/api/admin/umbral-phrases/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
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
        if (done.before.status !== done.row.status) logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.phFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ phrase: done.row, can: canAll(req) });
    });
    app.post('/api/admin/umbral-phrases/:id(\\d+)/status', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const done = store.setStatus(idOf(req.params.id), String((req.body || {}).status || ''), changedByLabel(req), mxToday());
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.phFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ phrase: done.row, can: canAll(req) });
    });
    app.delete('/api/admin/umbral-phrases/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'remove')) return fail(res, 'FORBIDDEN', 403);
        const done = store.remove(idOf(req.params.id));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, done.row.id, labelOf(done.row), 'main.phFieldText', labelOf(done.row), '', 'delete');
        noStore(res);
        return res.json({ ok: true, can: canAll(req) });
    });

    // Las frases de fábrica (endPhrasesFactory.js): se encienden o se apagan, no se editan. Retirar una es lo mismo que «Programar y retirar» una frase de SGN.
    app.put('/api/admin/umbral-phrases/factory/:key', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const key = String(req.params.key || '');
        const on = req.body && typeof req.body.on === 'boolean' ? req.body.on : null;
        if (on === null) return fail(res, 'STATUS');
        const done = store.setFactory(key, on, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        if (done.changed) {
            const one = factoryList.byKey(key);
            logSaasChange(req, TABLE_KEY, `factory-${key}`, one ? clip(one.es).slice(0, 60) : 'Todas las frases de fábrica', 'main.phFieldStatus', on ? 'Apagada' : 'Encendida', on ? 'Encendida' : 'Apagada', 'update');
        }
        noStore(res);
        return res.json({ ok: true, key, on, changed: done.changed, can: canAll(req), ...store.adminList() });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/umbral-phrases', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[umbral-frases] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
