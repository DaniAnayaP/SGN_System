'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · FRASES de SGN (Daniel, 2026-12-21 «catálogo inmenso de frases, poemas y poesía»; construido 2026-12-22): donde el equipo de SGN arma el CATÁLOGO y sus AUTORES que ve quien usa el servicio «Frases» de la App 2
// (con su mes de prueba o su contrato). Dos pantallas en UMBRAL › Frases › Administración, cada una con su hoja en el árbol de Equipo SaaS (el cobro y la base de datos llevan las suyas: saas-charge-frases y saas-db-frases);
// la tercera, «Frase del día», es la de siempre (endPhrasesAdmin.js). Los datos y las reglas viven en endFrasesDb.js; las rutas de la persona, en endFrasesRoutes.js.
//
//   CATÁLOGO (hoja saas-frases-catalog · tabla frases-catalogo-umbral)
//   GET    /api/admin/umbral-frases?q=&legal=&status=&kind=&offset=  → { can, rows, counts, authors, catalog, limits }
//   GET    /api/admin/umbral-frases/:id          → { entry, can }
//   POST   /api/admin/umbral-frases              → crea (borrador, o con { status:'published' })    «Crear y editar» (a0) [+ «Publicar y retirar» (a1) si publica]
//   PUT    /api/admin/umbral-frases/:id          → cambia el texto (y su estado si viene { status })  a0 [+ a1 si cambia el estado]
//   POST   /api/admin/umbral-frases/:id/status   → { status:'draft'|'published' }                     «Publicar y retirar» (a1)
//   DELETE /api/admin/umbral-frases/:id          →                                                    «Eliminar» (a2)
//   POST   /api/admin/umbral-frases/import       → { rows:[[…]] } crea BORRADORES «Por revisar» de un Excel   «Importar de Excel» (a3)
//   AUTORES (hoja saas-frases-authors · tabla frases-autores-umbral)
//   GET    /api/admin/umbral-frases/authors      → { can, authors:[…], catalog }
//   POST   /api/admin/umbral-frases/authors      → crea un autor                                      «Crear y editar autores» (a0)
//   PUT    /api/admin/umbral-frases/authors/:id  → cambia un autor                                    a0
//   DELETE /api/admin/umbral-frases/authors/:id  → lo elimina (solo si no tiene textos)               «Eliminar autores» (a1)
//
//   · Ver una pantalla = tener cualquier hoja de ella en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 a a3. Lo nuevo va al final.
//   · REGLA DE ORO: lo que entra por Excel nace «Por revisar» y NO se publica solo; un texto «Por revisar» no se puede publicar, uno de «Dominio público» pide fuente y que el autor haya fallecido hace 100 años o más (regla de México,
//     «[POR CONFIRMAR con el abogado]»), una «Cita breve» pide autor, fuente y hasta 300 letras, y «Con permiso» pide quién lo dio. El servidor lo exige aunque la pantalla ya lo avise. Nunca letras de canciones.
//   · Las frases de fábrica del «Frase del día» (≈90) aparecen aquí como «Propia de SGN» y solo se leen: se prenden y se apagan en «Frase del día».
//   · Todo cambio queda en el historial de su tabla. Los textos no llevan enlaces, correos ni números largos.
// ---------------------------------------------------------------------------
const CATALOG = { TABLE_KEY: 'frases-catalogo-umbral', ITEM: 'saas-frases-catalog', LEAVES: { edit: 'tabla::a0', publish: 'tabla::a1', remove: 'tabla::a2', import: 'tabla::a3' } };
const AUTHORS = { TABLE_KEY: 'frases-autores-umbral', ITEM: 'saas-frases-authors', LEAVES: { edit: 'tabla::a0', remove: 'tabla::a1' } };
const MESSAGES = {
    NOT_FOUND: 'Ese texto ya no existe.',
    KIND: 'Elige si es una frase, un poema, poesía, un refrán o un proverbio.',
    LANG: 'Elige el idioma del texto.',
    TEXT: 'Escribe el texto (hasta 4,000 letras y 80 renglones, sin enlaces ni números largos).',
    TEXT_EN: 'El texto en inglés debe tener hasta 4,000 letras y no llevar enlaces ni números largos.',
    AUTHOR: 'Elige un autor de la lista o déjalo vacío.',
    NOTE: 'La nota del autor (por ejemplo «Tradición popular») tiene hasta 60 letras.',
    WORK: 'La obra tiene hasta 120 letras y no lleva enlaces ni números largos.',
    WORK_YEAR: 'El año de la obra debe ser un año válido.',
    SOURCE: 'La fuente tiene hasta 200 letras y no lleva enlaces ni números largos.',
    PERMISSION: 'El permiso (quién lo dio y cuándo) tiene hasta 160 letras.',
    LEGAL: 'Elige el estado legal del texto.',
    EPOCH: 'Elige una época válida o déjala vacía.',
    COUNTRY: 'El país tiene hasta 40 letras.',
    THEMES: 'Elige hasta 6 temas de la lista.',
    OCCASIONS: 'Elige hasta 6 ocasiones de la lista.',
    REVIEW: 'Un texto «Por revisar» no se publica. Primero elige su estado legal.',
    SOURCE_REQ: 'Para publicarlo escribe su fuente (de dónde sale el texto).',
    PD_UNKNOWN: 'Para publicarlo como «Dominio público», el autor debe tener su año de fallecimiento.',
    PD_RULE: 'El autor falleció hace menos de 100 años: aquí no es dominio público. Elige «Cita breve», «Con permiso» o déjalo en borrador.',
    AUTHOR_REQ: 'Para publicarlo elige un autor o escribe «Tradición popular» en la nota.',
    QUOTE_LONG: 'Una «Cita breve» tiene hasta 300 letras y 3 renglones.',
    PERMISSION_REQ: 'Para publicarlo «Con permiso» escribe quién lo dio y cuándo.',
    DAILY_LONG: 'Para entrar a la frase del día debe ser de un renglón y de hasta 140 letras.',
    LEGACY: 'Esta frase es de fábrica del «Frase del día»: se prende o se apaga allá y no se edita aquí.',
    LIMIT: 'Ya hay el máximo de textos. Elimina alguno que ya no uses.',
    STATUS: 'Ese cambio de estado no se puede hacer desde el estado actual.',
    IMPORT_SIZE: 'El archivo trae demasiados renglones (hasta 300 por vez).',
    IMPORT_EMPTY: 'El archivo no trae renglones para importar.',
    IMPORT_HEADER: 'No se encontró la columna «Texto» en el archivo. Usa la plantilla.',
    A_NAME: 'Escribe el nombre del autor (hasta 80 letras, sin enlaces ni números largos).',
    A_YEARS: 'Los años deben ser válidos y el de fallecimiento no puede ser anterior al de nacimiento.',
    A_COUNTRY: 'El país tiene hasta 40 letras.',
    A_EPOCH: 'Elige una época válida o déjala vacía.',
    A_BIO: 'La ficha corta tiene hasta 400 letras y 4 renglones.',
    A_LIMIT: 'Ya hay el máximo de autores.',
    A_EXISTS: 'Ya hay un autor con ese nombre.',
    A_NOT_FOUND: 'Ese autor ya no existe.',
    A_SYSTEM: 'Este autor lo usa el sistema y no se cambia ni se elimina.',
    A_USED: 'Ese autor todavía tiene textos. Elimina o cambia primero sus textos.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};
const HTTP = { NOT_FOUND: 404, A_NOT_FOUND: 404, LIMIT: 409, A_LIMIT: 409, STATUS: 409, A_EXISTS: 409, A_USED: 409, LEGACY: 409, A_SYSTEM: 409 };
const STATUS_ES = { draft: 'Borrador', published: 'Publicado' };
const clip = (text, n = 200) => { const s = String(text == null ? '' : text); return s.length > n ? `${s.slice(0, n - 3)}…` : s; };

module.exports = function registerEndFrasesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endFrases: store } = deps;
    const NAMES = store.NAMES;
    const nameOf = (group, key) => (NAMES[group][key] ? NAMES[group][key].es : key);
    const listOf = (group, keys) => (keys.length ? keys.map((k) => nameOf(group, k)).join(', ') : '—');
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(240);
    const writeLimiter = limiter(90);
    const importLimiter = limiter(10);

    const hasScreen = (req, screen) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === screen.ITEM);
    const can = (req, screen, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), screen.ITEM, screen.LEAVES[key]);
    const canAll = (req, screen) => Object.fromEntries(Object.keys(screen.LEAVES).map((k) => [k, can(req, screen, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (screen) => (req, res, next) => (hasScreen(req, screen) ? next() : fail(res, 'FORBIDDEN', 403));
    const guardCatalog = guard(CATALOG);
    const guardAuthors = guard(AUTHORS);
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const labelOf = (r) => clip(r.text, 60);
    const statusOf = (body) => { const s = body && body.status; return typeof s === 'string' && store.STATUSES.includes(s) ? s : ''; };
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name].slice(0, 80) : '');

    // Cada dato que puede cambiar: [llave del nombre de su columna en el historial, cómo se ve su valor]
    const FIELD_LOG = [
        ['main.frFieldText', (r) => clip(r.text)],
        ['main.frFieldAuthor', (r) => r.authorName || r.authorNote || '—'],
        ['main.frFieldKind', (r) => nameOf('kinds', r.kind)],
        ['main.frFieldLegal', (r) => nameOf('legals', r.legal)],
        ['main.frFieldSource', (r) => clip(`${r.source}${r.work ? ` · ${r.work}` : ''}` || '—', 120)],
        ['main.frFieldThemes', (r) => `${listOf('themes', r.themes)}${r.occasions.length ? ` / ${listOf('occasions', r.occasions)}` : ''}`],
        ['main.frFieldDaily', (r) => (r.inDaily ? 'Sí' : 'No')],
    ];
    const AUTHOR_LOG = [
        ['main.frFieldName', (a) => a.name],
        ['main.frFieldYears', (a) => `${a.born || '?'} – ${a.died || '?'}`],
        ['main.frFieldCountry', (a) => a.country || '—'],
        ['main.frFieldEpoch', (a) => (a.epoch ? nameOf('epochs', a.epoch) : '—')],
        ['main.frFieldBio', (a) => clip(a.bio.es || '—', 120)],
    ];

    // ---------------- autores (van antes de «:id» para que «authors» no se confunda con un número) ----------------
    app.get('/api/admin/umbral-frases/authors', requireAuth, requireAdmin, readLimiter, guardAuthors, (req, res) => {
        noStore(res);
        res.json({ can: canAll(req, AUTHORS), authors: store.authorsAdmin(), catalog: store.catalog(), limits: { ...store.limits } });
    });
    app.post('/api/admin/umbral-frases/authors', requireAuth, requireAdmin, writeLimiter, guardAuthors, (req, res) => {
        if (!can(req, AUTHORS, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readAuthor(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const made = store.createAuthor(parsed.value, changedByLabel(req));
        if (made.error) return fail(res, made.error);
        logSaasChange(req, AUTHORS.TABLE_KEY, made.author.id, made.author.name, 'main.frFieldName', '', made.author.name, 'create');
        noStore(res);
        return res.status(201).json({ author: made.author, can: canAll(req, AUTHORS) });
    });
    app.put('/api/admin/umbral-frases/authors/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, guardAuthors, (req, res) => {
        if (!can(req, AUTHORS, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readAuthor(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const done = store.updateAuthor(idOf(req.params.id), parsed.value, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        for (const [fieldKey, show] of AUTHOR_LOG) {
            const was = show(done.before); const now = show(done.author);
            if (was !== now) logSaasChange(req, AUTHORS.TABLE_KEY, done.author.id, done.author.name, fieldKey, was, now, 'update');
        }
        noStore(res);
        return res.json({ author: done.author, can: canAll(req, AUTHORS) });
    });
    app.delete('/api/admin/umbral-frases/authors/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, guardAuthors, (req, res) => {
        if (!can(req, AUTHORS, 'remove')) return fail(res, 'FORBIDDEN', 403);
        const done = store.removeAuthor(idOf(req.params.id));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, AUTHORS.TABLE_KEY, done.author.id, done.author.name, 'main.frFieldName', done.author.name, '', 'delete');
        noStore(res);
        return res.json({ ok: true, can: canAll(req, AUTHORS) });
    });

    // ---------------- catálogo ----------------
    app.get('/api/admin/umbral-frases', requireAuth, requireAdmin, readLimiter, guardCatalog, (req, res) => {
        noStore(res);
        res.json({ can: canAll(req, CATALOG), ...store.adminList({ q: q(req, 'q'), legal: q(req, 'legal'), status: q(req, 'status'), kind: q(req, 'kind'), offset: q(req, 'offset') }) });
    });
    app.get('/api/admin/umbral-frases/:id(\\d+)', requireAuth, requireAdmin, readLimiter, guardCatalog, (req, res) => {
        const entry = store.get(idOf(req.params.id));
        if (!entry) return fail(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ entry, can: canAll(req, CATALOG) });
    });
    app.post('/api/admin/umbral-frases', requireAuth, requireAdmin, writeLimiter, guardCatalog, (req, res) => {
        if (!can(req, CATALOG, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const status = statusOf(req.body) || 'draft';
        if (status !== 'draft' && !can(req, CATALOG, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const made = store.create(parsed.value, changedByLabel(req), status);
        if (made.error) return fail(res, made.error);
        logSaasChange(req, CATALOG.TABLE_KEY, made.row.id, labelOf(made.row), 'main.frFieldText', '', labelOf(made.row), 'create');
        if (status !== 'draft') logSaasChange(req, CATALOG.TABLE_KEY, made.row.id, labelOf(made.row), 'main.frFieldStatus', STATUS_ES.draft, STATUS_ES[status], 'update');
        noStore(res);
        return res.status(201).json({ entry: made.row, can: canAll(req, CATALOG) });
    });
    // «Importar de Excel»: solo borradores «Por revisar». Cada renglón con error se avisa con su número; los buenos se crean.
    app.post('/api/admin/umbral-frases/import', requireAuth, requireAdmin, importLimiter, guardCatalog, (req, res) => {
        if (!can(req, CATALOG, 'import')) return fail(res, 'FORBIDDEN', 403);
        const rows = req.body && req.body.rows;
        if (!Array.isArray(rows) || !rows.length) return fail(res, 'IMPORT_EMPTY');
        const done = store.importRows(rows, changedByLabel(req));
        if (done.error) return fail(res, done.error);
        for (const r of done.created) logSaasChange(req, CATALOG.TABLE_KEY, r.id, labelOf(r), 'main.frFieldText', '', labelOf(r), 'create');
        noStore(res);
        return res.status(done.created.length ? 201 : 200).json({ created: done.created.length, authorsCreated: done.authorsCreated, errors: done.errors.slice(0, 50), errorCount: done.errors.length, duplicates: done.duplicates.slice(0, 50), duplicateCount: done.duplicates.length, can: canAll(req, CATALOG) });
    });
    // «Publicar los borradores que cumplen» (lote): publica solo los borradores con estado legal distinto de «Por revisar» que cumplen todo lo que ese estado exige; el resto se queda como está y se cuenta por motivo
    app.post('/api/admin/umbral-frases/publish-drafts', requireAuth, requireAdmin, importLimiter, guardCatalog, (req, res) => {
        if (!can(req, CATALOG, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const b = req.body || {};
        const done = store.publishDrafts({ legal: typeof b.legal === 'string' ? b.legal : '', kind: typeof b.kind === 'string' ? b.kind : '', q: typeof b.q === 'string' ? b.q.slice(0, 80) : '' }, changedByLabel(req));
        if (done.published) logSaasChange(req, CATALOG.TABLE_KEY, 'bulk-publish', 'Publicación en lote', 'main.frFieldStatus', STATUS_ES.draft, `${STATUS_ES.published} (${done.published})`, 'update');
        noStore(res);
        return res.json({ ...done, can: canAll(req, CATALOG) });
    });
    app.put('/api/admin/umbral-frases/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, guardCatalog, (req, res) => {
        if (!can(req, CATALOG, 'edit')) return fail(res, 'FORBIDDEN', 403);
        const wanted = statusOf(req.body);
        const current = store.get(idOf(req.params.id));
        if (!current) return fail(res, 'NOT_FOUND');
        if (wanted && wanted !== current.status && !can(req, CATALOG, 'publish')) return fail(res, 'FORBIDDEN', 403);
        // un texto YA publicado que se edita sigue publicado: debe seguir cumpliendo todo lo que se exige para publicar (el servidor lo revisa igual)
        const parsed = store.readInput(req.body);
        if (parsed.error) return fail(res, parsed.error);
        const done = store.update(current.id, parsed.value, changedByLabel(req), wanted);
        if (done.error) return fail(res, done.error);
        for (const [fieldKey, show] of FIELD_LOG) {
            const was = show(done.before); const now = show(done.row);
            if (was !== now) logSaasChange(req, CATALOG.TABLE_KEY, done.row.id, labelOf(done.row), fieldKey, was, now, 'update');
        }
        if (done.before.status !== done.row.status) logSaasChange(req, CATALOG.TABLE_KEY, done.row.id, labelOf(done.row), 'main.frFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ entry: done.row, can: canAll(req, CATALOG) });
    });
    app.post('/api/admin/umbral-frases/:id(\\d+)/status', requireAuth, requireAdmin, writeLimiter, guardCatalog, (req, res) => {
        if (!can(req, CATALOG, 'publish')) return fail(res, 'FORBIDDEN', 403);
        const done = store.setStatus(idOf(req.params.id), String((req.body || {}).status || ''), changedByLabel(req));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, CATALOG.TABLE_KEY, done.row.id, labelOf(done.row), 'main.frFieldStatus', STATUS_ES[done.before.status], STATUS_ES[done.row.status], 'update');
        noStore(res);
        return res.json({ entry: done.row, can: canAll(req, CATALOG) });
    });
    app.delete('/api/admin/umbral-frases/:id(\\d+)', requireAuth, requireAdmin, writeLimiter, guardCatalog, (req, res) => {
        if (!can(req, CATALOG, 'remove')) return fail(res, 'FORBIDDEN', 403);
        const done = store.remove(idOf(req.params.id));
        if (done.error) return fail(res, done.error);
        logSaasChange(req, CATALOG.TABLE_KEY, done.row.id, labelOf(done.row), 'main.frFieldText', labelOf(done.row), '', 'delete');
        noStore(res);
        return res.json({ ok: true, can: canAll(req, CATALOG) });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/umbral-frases', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[umbral-frases] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { CATALOG, AUTHORS, TABLE_KEYS: [CATALOG.TABLE_KEY, AUTHORS.TABLE_KEY], hasCatalog: (req) => hasScreen(req, CATALOG), hasAuthors: (req) => hasScreen(req, AUTHORS), hasScreenFor: (req, key) => (key === CATALOG.TABLE_KEY ? hasScreen(req, CATALOG) : hasScreen(req, AUTHORS)) };
};
