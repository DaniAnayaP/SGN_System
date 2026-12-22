'use strict';
// ---------------------------------------------------------------------------
// «SERVICIOS PRÓXIMOS» de SGN (UMBRAL › Para todos; Daniel, 2026-12-22): donde el equipo de SGN escribe, por servicio que aún no abre, lo que dice la pantalla «Qué es» de la App 2 (Umbral): una línea de qué es, hasta 3 beneficios y
// «Cuándo», en español y en inglés, y si su ficha sale en el Inicio. Qué servicio sale como «Próximamente» NO se decide aquí (lo dice el sistema según sus interruptores); aquí solo se escriben los textos. Los datos viven en endSoonDb.js.
//
//   GET    /api/admin/soon-texts               → { can:{edit,show}, rows:[…], available:[servicios sin fila], limits }
//   POST   /api/admin/soon-texts               → agrega el texto de un servicio                              «Escribir los textos» (a0)
//   PUT    /api/admin/soon-texts/:service      → cambia sus textos                                           «Escribir los textos» (a0)
//   POST   /api/admin/soon-texts/:service/shown → { shown:boolean } muestra u oculta su ficha del Inicio    «Mostrar u ocultar la ficha» (a1)
//
//   · NO hay ruta para borrar: una fila no se elimina (se oculta su ficha). Todo texto es de UNA línea y plano (nunca HTML): la pantalla y la app lo pintan siempre como texto.
//   · Ver la pantalla = tener cualquier hoja de «saas-soon» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 y a1. Lo nuevo va al final.
//   · Todo cambio queda en el historial de su tabla (servicios-proximos).
// ---------------------------------------------------------------------------
const TABLE_KEY = 'servicios-proximos';
const ITEM = 'saas-soon';
const LEAVES = { edit: 'tabla::a0', show: 'tabla::a1' };
const MESSAGES = {
    NOT_FOUND: 'Ese servicio todavía no tiene textos.',
    EXISTS: 'Ese servicio ya tiene sus textos: edítalos desde su renglón.',
    SERVICE: 'Elige un servicio de la lista.',
    WHAT: 'Cada «Qué es» debe tener hasta 200 letras, en una línea y sin números largos.',
    BENEFITS: 'Los beneficios son hasta 3 por idioma, de hasta 160 letras cada uno y sin números largos.',
    WHEN: 'Cada «Cuándo» debe tener hasta 80 letras y sin números largos.',
    SHOWN: 'Elige si la ficha se muestra o se oculta.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, EXISTS: 409 };
const clip = (text) => { const s = String(text == null ? '' : text); return s.length > 200 ? `${s.slice(0, 197)}…` : s; };
// Cada dato que puede cambiar: [llave del nombre de su columna en el historial, cómo se ve su valor]
const FIELD_LOG = [
    ['main.soonFieldWhatEs', (r) => clip(r.whatEs)],
    ['main.soonFieldWhatEn', (r) => clip(r.whatEn)],
    ['main.soonFieldBenefitsEs', (r) => clip(r.benefitsEs.join(' · '))],
    ['main.soonFieldBenefitsEn', (r) => clip(r.benefitsEn.join(' · '))],
    ['main.soonFieldWhenEs', (r) => clip(r.whenEs)],
    ['main.soonFieldWhenEn', (r) => clip(r.whenEn)],
    ['main.soonFieldShown', (r) => (r.shown ? 'Sí' : 'No')],
];

module.exports = function registerEndSoonAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endSoon: store } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(240);
    const writeLimiter = limiter(120);

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const canAll = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (req, res) => { if (!hasScreen(req)) { fail(res, 'FORBIDDEN', 403); return false; } return true; };
    const serviceOf = (raw) => (typeof raw === 'string' && store.SERVICES.includes(raw) ? raw : '');
    const labelOf = (r) => (store.NAMES[r.service] || [r.service])[0];
    const logDiff = (req, before, after) => {
        for (const [fieldKey, show] of FIELD_LOG) {
            const was = show(before); const now = show(after);
            if (was !== now) logSaasChange(req, TABLE_KEY, after.id, labelOf(after), fieldKey, was, now, 'update');
        }
    };

    app.get('/api/admin/soon-texts', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ can: canAll(req), ...store.adminList() });
    });
    app.post('/api/admin/soon-texts', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body, { creating: true });
        if (parsed.error) return fail(res, parsed.error);
        const made = store.create(parsed.value, changedByLabel(req));
        if (made.error) return fail(res, made.error);
        logSaasChange(req, TABLE_KEY, made.row.id, labelOf(made.row), 'main.soonFieldWhatEs', '', clip(made.row.whatEs), 'create');
        noStore(res);
        return res.status(201).json({ row: made.row, can: canAll(req) });
    });
    app.put('/api/admin/soon-texts/:service', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const service = serviceOf(req.params.service);
        if (!service) return fail(res, 'NOT_FOUND');
        const parsed = store.readInput({ ...(req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {}), shown: undefined });
        if (parsed.error) return fail(res, parsed.error);
        const done = store.update(service, parsed.value, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logDiff(req, done.before, done.row);
        noStore(res);
        return res.json({ row: done.row, can: canAll(req) });
    });
    app.post('/api/admin/soon-texts/:service/shown', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'show')) return fail(res, 'FORBIDDEN', 403);
        const service = serviceOf(req.params.service);
        if (!service) return fail(res, 'NOT_FOUND');
        const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
        if (typeof body.shown !== 'boolean') return fail(res, 'SHOWN', 400);
        const done = store.update(service, { shown: body.shown }, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logDiff(req, done.before, done.row);
        noStore(res);
        return res.json({ row: done.row, can: canAll(req) });
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/soon-texts', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[servicios-proximos] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
