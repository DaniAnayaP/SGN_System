'use strict';
// ---------------------------------------------------------------------------
// ACCESOS DEL SISTEMA de SGN (Daniel, 2026-12-22; maqueta «Registro del sistema», cuadro 4 «Acceso por acceso»): el Registro del sistema acceso por acceso, sobre el árbol real de accesos (hoy 7,504).
// En Configuración SaaS › «Desarrollo Web»; una sola hoja en el árbol de Equipo SaaS: saas-dev-tree. Los datos y las reglas del avance y de la herencia viven en endDevTreeDb.js. PIEZA 2.
//
//   GET  /api/admin/dev-tree/summary?lang=                           → { can, summary:{total,byType,pantallas,general,…}, limits }
//   GET  /api/admin/dev-tree/list?parent=&q=&type=&offset=&limit=&lang= → { mode:'children'|'search', crumbs, rows, total, more, parentRow, can }   (un nivel por vez; con búsqueda o tipo, todo lo de adentro)
//   GET  /api/admin/dev-tree/node?key=&lang=                         → { row, rules:{own,inherited,global,pasteable}, can }
//   PUT  /api/admin/dev-tree/marks                { key, web?, app1?, app2?, tested?, on? }  cada una 'inherit' | 'na' | 0 | 0.5 | 1 → marca propia   «Marcar accesos» (a0)
//   POST /api/admin/dev-tree/marks/clear          { key }                                    → «Quitar marca propia»                    «Marcar accesos» (a0)
//   PUT  /api/admin/dev-tree/what                 { key, text }                              → la nota «qué hace»                       «Anotar qué hace y reglas» (a1)
//   GET  /api/admin/dev-tree/rules?lang=          → { rules:[…], can }
//   GET  /api/admin/dev-tree/rules/:id/links?lang= → { links:[…] }
//   POST /api/admin/dev-tree/rules                { text, key? }  crea una regla (y la pega al acceso)         «Anotar qué hace y reglas» (a1)
//   PUT  /api/admin/dev-tree/rules/:id            { text }                                                      (a1)
//   POST /api/admin/dev-tree/rules/:id/active     { active:boolean }  desactiva o reactiva (NUNCA se borra)    (a1)
//   POST /api/admin/dev-tree/rules/:id/link       { key }  pega la regla a un acceso                           (a1)
//   POST /api/admin/dev-tree/rules/:id/unlink     { key }  la quita de ese acceso (la regla queda)             (a1)
//
//   · Ver la pantalla = tener cualquier hoja de «saas-dev-tree» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0, a1 y a2 (comentar y dejar el acuerdo).
//   · Nunca se carga el árbol completo: cada lectura trae UN nivel (o una página de resultados de hasta 200). Todo cambio queda en el historial de su tabla (accesos-sistema).
// ---------------------------------------------------------------------------
const TABLE_KEY = 'accesos-sistema';
const ITEM = 'saas-dev-tree';
const LEAVES = { mark: 'tabla::a0', note: 'tabla::a1', comment: 'tabla::a2' }; // a2 «Comentar y dejar el acuerdo» (PIEZA 3): lo exige endDevNotesAdmin.js
const MESSAGES = {
    NOT_FOUND: 'Ese acceso o esa regla ya no existe.',
    NOT_FOUND_KEY: 'Ese acceso ya no existe.',
    MEASURE: 'Cada medida es «Listo», «A medias», «Falta», «No aplica» o «Heredar».',
    WHAT: 'La nota debe tener hasta 400 letras y no llevar números largos.',
    RULE_TEXT: 'Escribe la regla (hasta 300 letras, sin números largos).',
    QUERY: 'La búsqueda es muy larga (hasta 80 letras).',
    SHORT: 'Escribe al menos dos letras para buscar.',
    TYPE: 'Ese tipo de acceso no existe.',
    LIMIT: 'Ya se llegó al máximo.',
    STATUS: 'Ya estaba así.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, NOT_FOUND_KEY: 404, LIMIT: 409, STATUS: 409 };
const clip = (text, max = 200) => { const s = String(text == null ? '' : text); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };
// Cómo se lee una marca en el historial: «Listo», «A medias», «Falta», «No aplica», su porcentaje, o «Hereda» (sin marca propia)
const markText = (v) => (v === null || v === undefined ? 'Hereda' : v === -1 ? 'No aplica' : v >= 1 ? 'Listo' : v === 0.5 ? 'A medias' : v === 0 ? 'Falta' : `${Math.round(v * 100)} %`);
const FIELDS = [['web', 'main.devFieldWeb'], ['app1', 'main.devFieldApp1'], ['app2', 'main.devFieldApp2'], ['tested', 'main.devFieldTested'], ['on_state', 'main.devFieldOn']];

module.exports = function registerEndDevTreeAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endDevTree: store } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user.sub}` });
    const readLimiter = limiter(600);
    const writeLimiter = limiter(120);

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const canAll = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (req, res) => { if (!hasScreen(req)) { fail(res, 'FORBIDDEN', 403); return false; } store.ensureSeed(); return true; };
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const str = (v) => (typeof v === 'string' ? v : '');
    const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});
    const intOf = (v) => (typeof v === 'string' && /^\d{1,6}$/.test(v) ? Number(v) : undefined);
    const langOf = (req) => (str(req.query.lang) === 'en' ? 'en' : 'es');
    const labelOf = (key) => clip(store.shortRoute(key, 'es'), 100);

    const logMarks = (req, key, before, after) => {
        for (const [col, fieldKey] of FIELDS) {
            const was = before ? before[col] : null;
            const now = after ? after[col] : null;
            const a = was === undefined ? null : was; const b = now === undefined ? null : now;
            if (a !== b) logSaasChange(req, TABLE_KEY, key, labelOf(key), fieldKey, markText(a), markText(b), 'update');
        }
    };

    app.get('/api/admin/dev-tree/summary', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ can: canAll(req), summary: store.summary(), limits: store.constants });
    });
    app.get('/api/admin/dev-tree/list', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const out = store.list({ parent: str(req.query.parent), q: str(req.query.q), type: str(req.query.type), offset: intOf(str(req.query.offset)), limit: intOf(str(req.query.limit)), lang: langOf(req) });
        if (out.error) return fail(res, out.error);
        noStore(res);
        return res.json({ ...out, can: canAll(req) });
    });
    app.get('/api/admin/dev-tree/node', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const out = store.node(str(req.query.key), langOf(req));
        if (out.error) return fail(res, out.error);
        noStore(res);
        return res.json({ ...out, can: canAll(req) });
    });
    app.put('/api/admin/dev-tree/marks', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'mark')) return fail(res, 'FORBIDDEN', 403);
        const key = str(body(req).key);
        const parsed = store.readMarks(body(req));
        if (parsed.error) return fail(res, parsed.error);
        const done = store.setMarks(key, parsed.value, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logMarks(req, key, done.before, done.after);
        noStore(res);
        return res.json({ node: store.node(key, langOf(req)), can: canAll(req) });
    });
    app.post('/api/admin/dev-tree/marks/clear', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'mark')) return fail(res, 'FORBIDDEN', 403);
        const key = str(body(req).key);
        const done = store.clearMarks(key, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logMarks(req, key, done.before, done.after);
        noStore(res);
        return res.json({ node: store.node(key, langOf(req)), can: canAll(req) });
    });
    app.put('/api/admin/dev-tree/what', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'note')) return fail(res, 'FORBIDDEN', 403);
        const key = str(body(req).key);
        const done = store.setWhat(key, body(req).text, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        if (done.before !== done.after) logSaasChange(req, TABLE_KEY, key, labelOf(key), 'main.devTreeFieldWhat', clip(done.before), clip(done.after), 'update');
        noStore(res);
        return res.json({ node: store.node(key, langOf(req)), can: canAll(req) });
    });

    app.get('/api/admin/dev-tree/rules', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ rules: store.rulesList(langOf(req)), can: canAll(req) });
    });
    app.get('/api/admin/dev-tree/rules/:id(\\d+)/links', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        noStore(res);
        return res.json({ links: store.ruleLinks(idOf(req.params.id), langOf(req)) });
    });
    app.post('/api/admin/dev-tree/rules', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'note')) return fail(res, 'FORBIDDEN', 403);
        const b = body(req);
        const made = store.createRule(b.text, changedByLabel(req));
        if (made.error) return fail(res, made.error);
        logSaasChange(req, TABLE_KEY, `regla-${made.id}`, clip(made.text, 60), 'main.devTreeFieldRule', '', clip(made.text), 'create');
        const key = str(b.key);
        if (key) {
            const linked = store.linkRule(made.id, key, changedByLabel(req));
            if (!linked.error) logSaasChange(req, TABLE_KEY, `regla-${made.id}`, clip(made.text, 60), 'main.devTreeFieldRuleLink', '', labelOf(key), 'update');
        }
        noStore(res);
        return res.status(201).json({ id: made.id, rules: store.rulesList(langOf(req)), can: canAll(req) });
    });
    app.put('/api/admin/dev-tree/rules/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'note')) return fail(res, 'FORBIDDEN', 403);
        const done = store.updateRule(idOf(req.params.id), body(req).text, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        if (done.before !== done.after) logSaasChange(req, TABLE_KEY, `regla-${done.id}`, clip(done.after, 60), 'main.devTreeFieldRule', clip(done.before), clip(done.after), 'update');
        noStore(res);
        return res.json({ rules: store.rulesList(langOf(req)), can: canAll(req) });
    });
    app.post('/api/admin/dev-tree/rules/:id(\\d+)/active', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'note')) return fail(res, 'FORBIDDEN', 403);
        const b = body(req);
        if (typeof b.active !== 'boolean') return fail(res, 'STATUS', 400);
        const done = store.setRuleActive(idOf(req.params.id), b.active, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, `regla-${done.id}`, clip(done.text, 60), 'main.devTreeFieldRuleOn', b.active ? 'Desactivada' : 'Activa', b.active ? 'Activa' : 'Desactivada', 'update');
        noStore(res);
        return res.json({ rules: store.rulesList(langOf(req)), can: canAll(req) });
    });
    app.post('/api/admin/dev-tree/rules/:id(\\d+)/link', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'note')) return fail(res, 'FORBIDDEN', 403);
        const key = str(body(req).key);
        const done = store.linkRule(idOf(req.params.id), key, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, `regla-${done.id}`, clip(done.text, 60), 'main.devTreeFieldRuleLink', '', labelOf(key), 'update');
        noStore(res);
        return res.json({ node: store.node(key, langOf(req)), rules: store.rulesList(langOf(req)), can: canAll(req) });
    });
    app.post('/api/admin/dev-tree/rules/:id(\\d+)/unlink', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, 'note')) return fail(res, 'FORBIDDEN', 403);
        const key = str(body(req).key);
        const done = store.unlinkRule(idOf(req.params.id), key);
        if (done.error) return fail(res, done.error);
        logSaasChange(req, TABLE_KEY, `regla-${done.id}`, clip(done.text, 60), 'main.devTreeFieldRuleLink', labelOf(key), '', 'update');
        noStore(res);
        return res.json({ node: store.node(key, langOf(req)), rules: store.rulesList(langOf(req)), can: canAll(req) });
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/dev-tree', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[accesos-sistema] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
