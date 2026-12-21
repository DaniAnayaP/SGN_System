'use strict';
// ---------------------------------------------------------------------------
// ACTUALIZACIONES DEL SISTEMA de SGN (Daniel, 2026-12-20; maqueta «Perfil único y Actualizaciones», sección 2): la bitácora donde el equipo de SGN anota CADA cambio que se pone en producción: cuándo se autorizó, qué cambió y para qué sirve.
// En Configuración SaaS › Plataforma; una sola hoja en el árbol de Equipo SaaS: saas-updates. Los datos y las reglas viven en endUpdatesDb.js; lo que lee la persona de la App 2, en endUpdatesRoutes.js.
//
//   GET    /api/admin/system-updates              → { can:{edit,authorize}, rows:[…], counts, limits, defaultAuthorizer }
//   GET    /api/admin/system-updates/:id          → { update:{…con los dos idiomas}, can }
//   POST   /api/admin/system-updates              → crea una entrada «Por autorizar»                                       «Crear y editar» (a0)
//   PUT    /api/admin/system-updates/:id          → cambia sus textos y «dónde»; si ya se autorizó, también quién autorizó y las fechas (a1)   a0 [+ a1 si cambia la autorización]
//   POST   /api/admin/system-updates/:id/visibility → { visibleUsers?, visibleClients? }                                                «Autorizar, poner en producción, revertir y decidir quién la ve» (a1)
//   POST   /api/admin/system-updates/:id/status   → { status:'live'|'reverted', authorizedBy?, authorizedAt?, liveAt? }       «Autorizar, poner en producción, revertir y decidir quién la ve» (a1)
//
//   · NO hay ruta para borrar: una entrada nunca se elimina (si se quita del sistema, queda «Revertido»). Es una bitácora interna, NO una firma electrónica ni un documento legal.
//   · Ver la pantalla = tener cualquier hoja de «saas-updates» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 y a1. Lo nuevo va al final.
//   · Todo cambio queda en el historial de su tabla (actualizaciones-sistema).
// ---------------------------------------------------------------------------
const TABLE_KEY = 'actualizaciones-sistema';
const ITEM = 'saas-updates';
const LEAVES = { edit: 'tabla::a0', authorize: 'tabla::a1' };
const MESSAGES = {
    NOT_FOUND: 'Esa actualización ya no existe.',
    TITLE: 'Escribe el título en español (hasta 90 letras, sin números largos). El título en inglés es opcional.',
    TITLE_EN: 'El título en inglés debe tener hasta 90 letras y no llevar números largos.',
    WHAT: 'Explica qué cambió, en español (hasta 600 letras, sin números largos). En inglés es opcional.',
    WHAT_EN: 'Lo que cambió, en inglés, debe tener hasta 600 letras y no llevar números largos.',
    BENEFITS: 'Escribe hasta 6 beneficios en español, de hasta 160 letras cada uno y sin números largos.',
    BENEFITS_EN: 'Los beneficios en inglés son hasta 6, de hasta 160 letras cada uno y sin números largos.',
    SCOPES: 'Marca dónde se nota el cambio: Web, App 1 o App 2.',
    BY: 'Quién autorizó: hasta 60 letras, sin números largos.',
    DATE: 'Elige fechas y horas válidas.',
    FUTURE: 'Esa fecha todavía no llega: anota cuándo se autorizó o se puso en producción de verdad.',
    ORDER: 'Se pone en producción después de autorizarse, no antes.',
    NEED_BENEFITS: 'Antes de ponerla en producción escribe al menos un beneficio en español: para eso sirve la bitácora.',
    LIMIT: 'Ya hay el máximo de actualizaciones guardadas.',
    STATUS: 'Ese cambio de estado no se puede hacer desde el estado actual.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, LIMIT: 409, STATUS: 409 };
const STATUS_ES = { pending: 'Por autorizar', live: 'En producción', reverted: 'Revertido' };
const SCOPE_ES = { web: 'Web', app1: 'App 1', app2: 'App 2' };
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
const yesNo = (v) => (v ? 'Sí' : 'No');
const utc = (iso) => (iso ? iso.replace('T', ' ').replace(/:\d{2}Z$/, ' UTC') : '—'); // «2026-12-21 05:15 UTC»: se guarda en UTC y el historial lo dice así
// Cada dato que puede cambiar: [llave del nombre de su columna en el historial, cómo se ve su valor]
const FIELD_LOG = [
    ['main.updFieldTitle', (u) => clip(`${u.titles.es}${u.titles.en ? ` / ${u.titles.en}` : ''}`)],
    ['main.updFieldWhat', (u) => clip(`${u.what.es}${u.what.en ? ` / ${u.what.en}` : ''}`)],
    ['main.updFieldBenefits', (u) => clip(u.benefits.es.join(' · '))],
    ['main.updFieldScopes', (u) => u.scopes.map((s) => SCOPE_ES[s]).join(', ')],
    ['main.updFieldAuthBy', (u) => u.authorizedBy],
    ['main.updFieldAuthAt', (u) => utc(u.authorizedAt)],
    ['main.updFieldLiveAt', (u) => utc(u.liveAt)],
    ['main.updFieldUsers', (u) => yesNo(u.visibleUsers)],
    ['main.updFieldClients', (u) => yesNo(u.visibleClients)],
];

module.exports = function registerEndUpdatesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endUpdates: store } = deps;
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
    const labelOf = (u) => clip(u.titles.es).slice(0, 60);
    // Quién autorizó y cuándo (de una entrada que ya no está «Por autorizar») lo decide la hoja «Autorizar…»: quien solo puede «Crear y editar» no toca eso
    const touchesAuthorization = (before, v) => !!before && before.status !== 'pending' && (
        (v.authorizedBy !== undefined && v.authorizedBy !== before.authorizedBy)
        || (v.authorizedAt !== undefined && v.authorizedAt !== before.authorizedAt)
        || (v.liveAt !== undefined && v.liveAt !== before.liveAt));
    const logDiff = (req, before, after) => {
        for (const [fieldKey, show] of FIELD_LOG) {
            const was = show(before); const now = show(after);
            if (was !== now) logSaasChange(req, TABLE_KEY, after.id, labelOf(after), fieldKey, was, now, 'update');
        }
        if (before.status !== after.status) logSaasChange(req, TABLE_KEY, after.id, labelOf(after), 'main.updFieldStatus', STATUS_ES[before.status], STATUS_ES[after.status], 'update');
    };

    app.get('/api/admin/system-updates', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ can: canAll(req), ...store.adminList() });
    });
    app.get('/api/admin/system-updates/:id(\\d+)', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const update = store.get(idOf(req.params.id));
        if (!update) return fail(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ update, can: canAll(req) });
    });
    app.post('/api/admin/system-updates', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const made = store.create(parsed.value, changedByLabel(req));
        if (made.error) return fail(res, made.error);
        logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.updFieldTitle', '', labelOf(made.row), 'create');
        noStore(res);
        return res.status(201).json({ update: made.row, can: canAll(req) });
    });
    app.put('/api/admin/system-updates/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const id = idOf(req.params.id);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const current = store.get(id);
        if (!current) return fail(res, 'NOT_FOUND');
        if (touchesAuthorization(current, parsed.value) && !can(req, 'authorize')) return fail(res, 'FORBIDDEN', 403);
        const done = store.update(id, parsed.value, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logDiff(req, done.before, done.row);
        noStore(res);
        return res.json({ update: done.row, can: canAll(req) });
    });
    app.post('/api/admin/system-updates/:id(\\d+)/visibility', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'authorize')) return fail(res, 'FORBIDDEN', 403);
        const done = store.setVisibility(idOf(req.params.id), req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logDiff(req, done.before, done.row);
        noStore(res);
        return res.json({ update: done.row, can: canAll(req) });
    });
    app.post('/api/admin/system-updates/:id(\\d+)/status', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'authorize')) return fail(res, 'FORBIDDEN', 403);
        const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
        const done = store.setStatus(idOf(req.params.id), String(body.status || ''), body, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logDiff(req, done.before, done.row);
        noStore(res);
        return res.json({ update: done.row, can: canAll(req) });
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/system-updates', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[actualizaciones] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
