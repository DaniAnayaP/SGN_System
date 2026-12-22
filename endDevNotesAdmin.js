'use strict';
// ---------------------------------------------------------------------------
// COMENTARIOS Y ACUERDO del Registro del sistema de SGN (Daniel, 2026-12-22; maqueta v6, marco 3; PIEZA 3): la línea de tiempo de lo que SGN recomienda (MI RECOMENDACIÓN), lo que Daniel responde (TU RESPUESTA)
// y el ACUERDO FINAL, por parte del sistema (la matriz «Registro del sistema») y por acceso («Accesos del sistema»). Los datos y las reglas viven en endDevNotesDb.js.
//
//   GET  /api/admin/dev-notes?scope=module|access&ref=&lang=   → { scope, ref, title, notes:[…de la más vieja a la más nueva…], current, summary, can:{add}, limits }   (ver = ver la pantalla)
//   POST /api/admin/dev-notes   { scope, ref, kind, text }     → 201 { …lo mismo… , note }                                   «Comentar y dejar el acuerdo» (a2 de la pantalla)
//
//   · NO hay ruta para editar ni para borrar una nota: solo se agrega (para corregir se escribe otra). Un acuerdo final nuevo marca el anterior como «Reemplazado por…»; el viejo se queda visible.
//   · scope 'module' = la matriz (hoja saas-dev-registry, a2) y ref = el id de la fila; scope 'access' = los Accesos del sistema (hoja saas-dev-tree, a2) y ref = la llave del acceso.
//     Ver las notas = ver la pantalla de ese scope; el administrador principal siempre. Agregar pide SU hoja a2 (el servidor la revisa aunque la pantalla ya la enseñe bloqueada). requireAdmin = solo el lado SaaS.
//   · Cada nota queda en el historial de su tabla (registro-sistema o accesos-sistema; el historial ya solo lo lee quien ve esa pantalla).
// ---------------------------------------------------------------------------
const registryScreen = require('./endDevRegistryAdmin');
const treeScreen = require('./endDevTreeAdmin');

const MESSAGES = {
    SCOPE: 'Esa pantalla no existe.',
    REF: 'Esa parte o ese acceso no existe.',
    NOT_FOUND: 'Esa parte o ese acceso ya no existe.',
    KIND: 'Elige «Mi recomendación», «Tu respuesta» o «Acuerdo final».',
    TEXT: 'Escribe la nota (hasta 600 letras, sin números largos).',
    LIMIT: 'Ya se llegó al máximo de notas.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { SCOPE: 400, REF: 404, NOT_FOUND: 404, LIMIT: 409 };
const clip = (text, max = 200) => { const s = String(text == null ? '' : text); return s.length > max ? `${s.slice(0, max - 1)}…` : s; };

module.exports = function registerEndDevNotesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endDevNotes: store, endDevRegistry: registry, endDevTree: tree } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(600);
    const writeLimiter = limiter(60);

    // Cada alcance: su pantalla (hoja del árbol de Equipo SaaS), su botón «Comentar y dejar el acuerdo» (a2) y su tabla de historial
    const SCOPES = {
        module: { item: registryScreen.ITEM, leaf: registryScreen.LEAVES.comment, table: registryScreen.TABLE_KEY },
        access: { item: treeScreen.ITEM, leaf: treeScreen.LEAVES.comment, table: treeScreen.TABLE_KEY },
    };
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const str = (v) => (typeof v === 'string' ? v : '');
    const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});
    const langOf = (req) => (str(req.query.lang) === 'en' ? 'en' : 'es');
    const scopeOf = (raw) => (raw === 'module' || raw === 'access' ? SCOPES[raw] : null);
    const hasScreen = (req, sc) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === sc.item);
    const canAdd = (req, sc) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), sc.item, sc.leaf);

    // Comprueba que la parte o el acceso existe y devuelve su ref normalizado y su nombre (para el título y el historial)
    function target(scope, raw, lang) {
        if (scope === 'module') {
            const id = /^\d{1,12}$/.test(str(raw)) ? Number(raw) : 0;
            const row = id ? registry.get(id) : null;
            return row ? { ref: String(row.id), title: row.route, group: row.group } : null;
        }
        const key = str(raw);
        if (!key || key.length > 400 || !tree.structure().index.has(key)) return null;
        return { ref: key, title: tree.shortRoute(key, lang), group: '' };
    }
    const view = (scope, t, req, sc, extra) => {
        const { notes, current } = store.list(scope, t.ref);
        return { scope, ref: t.ref, title: t.title, group: t.group, notes, current, summary: store.summaryOf(scope, t.ref), can: { add: canAdd(req, sc) }, limits: store.constants, ...extra };
    };
    // Todo lo que pasa antes de leer o escribir: la pantalla del alcance, y que la parte o el acceso exista
    function open(req, res, rawScope, rawRef) {
        const sc = scopeOf(rawScope);
        if (!sc) { fail(res, 'SCOPE'); return null; }
        if (!hasScreen(req, sc)) { fail(res, 'FORBIDDEN', 403); return null; }
        const t = target(rawScope, rawRef, langOf(req));
        if (!t) { fail(res, 'NOT_FOUND'); return null; }
        return { sc, t, scope: rawScope };
    }

    app.get('/api/admin/dev-notes', requireAuth, requireAdmin, readLimiter, (req, res) => {
        const ctx = open(req, res, str(req.query.scope), req.query.ref);
        if (!ctx) return undefined;
        noStore(res);
        return res.json(view(ctx.scope, ctx.t, req, ctx.sc, {}));
    });
    app.post('/api/admin/dev-notes', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        const b = body(req);
        const ctx = open(req, res, str(b.scope), b.ref);
        if (!ctx) return undefined;
        if (!canAdd(req, ctx.sc)) return fail(res, 'FORBIDDEN', 403);
        const done = store.add({ scope: ctx.scope, ref: ctx.t.ref, kind: str(b.kind), text: b.text, by: changedByLabel(req) });
        if (done.error) return fail(res, done.error);
        // al historial: «Mi recomendación» / «Tu respuesta» / «Acuerdo final»; un acuerdo que reemplaza a otro deja el texto del viejo como valor anterior
        const label = clip((target(ctx.scope, ctx.t.ref, 'es') || ctx.t).title, ctx.scope === 'access' ? 100 : 60); // el historial siempre se rotula en español, como el resto de la tabla
        logSaasChange(req, ctx.sc.table, ctx.t.ref, label, `main.devNoteKind_${done.note.kind}`, done.replaced.length ? clip(done.replaced[0].text) : '', clip(done.note.text), 'create');
        noStore(res);
        return res.status(201).json(view(ctx.scope, ctx.t, req, ctx.sc, { note: done.note }));
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/dev-notes', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[registro-sistema/notas] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { SCOPES };
};
