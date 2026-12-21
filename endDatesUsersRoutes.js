'use strict';
// ---------------------------------------------------------------------------
// FECHAS ESPECIALES del EQUIPO · las rutas de «Mis fechas» de quien usa el sistema por dentro (equipo de SGN y usuarios de cada negocio; las usan la App 1 y la Web). Sesión del sistema (requireAuth), no la de una persona
// de la App 2. Las reglas y las tablas están en endDatesUsersDb.js; el calendario festivo, en endDatesCalendar.js. Daniel, 2026-12-17.
// Todas aceptan `d` (la fecha de HOY en el equipo del usuario, «AAAA-MM-DD») y `lang` (es|en): el servidor usa la fecha del usuario solo si está a un día de la de la Ciudad de México.
//
//   GET    /api/my-dates/today        →  { today, festiveOn, current, next, celebration }  lo del encabezado festivo: la fecha de HOY (la suya gana sobre la de SGN y la festiva; null = encabezado normal) y la próxima. `celebration` = { on, phrase, brandMode }:
//                                         los interruptores del negocio y de la persona (endCelebrationDb.js); con ellos apagados la festiva no sale.
//   GET    /api/my-dates/overview     →  { abilities, hero:{today,festiveOn,current,next}, today, festiveOn, own:[…], festive:[…], limits, styles }  la pantalla «Fechas especiales» (la App la pide con este nombre)
//   GET    /api/my-dates              →  lo mismo sin `abilities` ni `hero`
//   PUT    /api/my-dates/prefs        →  { festiveOn: true|false }  el interruptor «Fechas festivas automáticas»
//   POST   /api/my-dates              →  { name, message?, style, repeat, date }  crea SU fecha (hasta 30). 201
//   PUT    /api/my-dates/:id          →  lo mismo: la cambia (solo si es suya)
//   DELETE /api/my-dates/:id          →  la borra (solo si es suya)
//   GET    /api/my-dates/celebration  →  ?source=auto&ref=posadas | ?source=sgn&ref=12 | ?source=own&ref=3  { celebration }  «Ver celebración»
//   Lo que cambia contesta { ok, date?, …overview } (la pantalla queda al día en una sola ida).
//
//   · Entra quien tiene la hoja del árbol (Árbol Maestro del cliente: main/fechas-especiales con su Estatus habilitado; Árbol Maestro SaaS: saas-nav-dates) o es administrador sin límite; `canUse(req)` la arma server.js. Sin ella: 403 {code:'FORBIDDEN'}
//     aunque la pantalla ya la muestre bloqueada.
//   · La App del equipo sirve sin internet: cada acción puede traer `actionId` (la clave que el celular le puso: reintentarla con la misma NO repite nada; mismo trato de endBizActions.js, con su tabla propia porque el equipo de SGN
//     no tiene compañía). Con la clave repetida contesta lo mismo de la primera vez. La Web no manda clave y todo sigue igual.
//   · Lo que el usuario escribe es SUYO: nadie más lo ve. Los errores salen como códigos; la pantalla los escribe en su idioma.
// ---------------------------------------------------------------------------
const STATUS_OF = { FORBIDDEN: 403, NOT_FOUND: 404, LIMIT: 409, ACTION: 409, NAME: 400, MESSAGE: 400, STYLE: 400, REPEAT: 400, DATE: 400, PREF: 400 };
const cleanActionId = (raw) => (typeof raw === 'string' && /^[A-Za-z0-9_.-]{1,80}$/.test(raw) ? raw : '');
// todo lo que el usuario puede hacer en su pantalla (no hay botones sueltos en el árbol: quien entra, hace todo lo suyo)
const ABILITIES = { canAdd: true, canEdit: true, canDelete: true, canToggle: true };

module.exports = function registerEndDatesUsersRoutes(app, deps) {
    const { requireAuth, rateLimit, endDatesUsers: store, canUse, celebrationAdjust } = deps;
    const gate = (req, res, next) => (canUse(req) ? next() : res.status(403).json({ code: 'FORBIDDEN' }));
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `md${req.user.sub}` });
    const readLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `mr${req.user.sub}` });
    const bad = (res, code) => res.status(STATUS_OF[code] || 400).json({ code });
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    const ctx = (req) => ({ id: req.user.sub, d: q(req, 'd') || (req.body && typeof req.body.d === 'string' ? req.body.d : ''), lang: q(req, 'lang') || (req.body && typeof req.body.lang === 'string' ? req.body.lang : '') });
    // La pantalla completa «al día»: lo de arriba (hoy y próxima) y la lista
    const overview = (req, extra) => { const c = ctx(req); return { ...extra, abilities: ABILITIES, hero: store.todayFor(c.id, c.d, c.lang), ...store.listFor(c.id, c.d, c.lang) }; };

    // Reintentos seguros (App sin internet). → true si ya contestó (clave mal escrita o reintento); false = la ruta sigue normal y lo que conteste queda guardado con su clave
    function begin(req, res, action) {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        if (body.actionId === undefined) return false; // la Web: sin clave, nada cambia
        const actionId = cleanActionId(body.actionId);
        if (!actionId) { bad(res, 'ACTION'); return true; }
        const userId = req.user.sub;
        const prior = store.getAction(userId, actionId);
        if (prior) {
            if (prior.action !== action) { bad(res, 'ACTION'); return true; }
            if (prior.status >= 400) { res.status(prior.status).json({ code: prior.code || 'ACTION', replayed: true }); return true; }
            res.json(overview(req, { ok: true, replayed: true }));
            return true;
        }
        const sendJson = res.json.bind(res);
        res.json = (payload) => {
            res.json = sendJson;
            try {
                const status = res.statusCode || 200;
                if (status < 300) store.recordAction(userId, actionId, action, 200, '');
                else if ([400, 404, 409].includes(status) && payload && payload.code) store.recordAction(userId, actionId, action, status, payload.code); // solo errores que se repetirían igual (un 403 o un 429 no)
            } catch { /* guardar la clave nunca frena la respuesta */ }
            return sendJson(payload);
        };
        return false;
    }

    // celebrationAdjust: lo festivo de hoy solo sale si el negocio y la persona lo dejan (Fechas celebres como estilo, 2026-12-21); una fecha PROPIA de la persona sale siempre
    app.get('/api/my-dates/today', requireAuth, readLimiter, gate, (req, res) => { const c = ctx(req); const data = store.todayFor(c.id, c.d, c.lang); res.json(celebrationAdjust ? celebrationAdjust(req, data, c) : data); });
    app.get('/api/my-dates/overview', requireAuth, readLimiter, gate, (req, res) => res.json(overview(req)));
    app.get('/api/my-dates/celebration', requireAuth, readLimiter, gate, (req, res) => {
        const c = ctx(req);
        const out = store.celebration(c.id, q(req, 'source'), q(req, 'ref'), c.d, c.lang);
        if (out.error) return bad(res, out.error);
        res.json(out);
    });
    app.put('/api/my-dates/prefs', requireAuth, writeLimiter, gate, (req, res) => {
        if (begin(req, res, 'prefs')) return;
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        if (typeof b.festiveOn !== 'boolean') return bad(res, 'PREF');
        store.setFestiveOn(req.user.sub, b.festiveOn);
        res.json(overview(req, { ok: true }));
    });
    app.get('/api/my-dates', requireAuth, readLimiter, gate, (req, res) => { const c = ctx(req); res.json(store.listFor(c.id, c.d, c.lang)); });
    app.post('/api/my-dates', requireAuth, writeLimiter, gate, (req, res) => {
        if (begin(req, res, 'create')) return;
        const read = store.readOwnInput(req.body);
        if (read.error) return bad(res, read.error);
        const out = store.createOwn(req.user.sub, read.value);
        if (out.error) return bad(res, out.error);
        res.status(201).json(overview(req, { ok: true, date: out.date }));
    });
    app.put('/api/my-dates/:id', requireAuth, writeLimiter, gate, (req, res) => {
        if (begin(req, res, 'update')) return;
        const read = store.readOwnInput(req.body);
        if (read.error) return bad(res, read.error);
        const out = store.updateOwn(req.user.sub, req.params.id, read.value);
        if (out.error) return bad(res, out.error);
        res.json(overview(req, { ok: true, date: out.date }));
    });
    app.delete('/api/my-dates/:id', requireAuth, writeLimiter, gate, (req, res) => {
        if (begin(req, res, 'delete')) return;
        const out = store.deleteOwn(req.user.sub, req.params.id);
        if (out.error) return bad(res, out.error);
        res.json(overview(req, { ok: true }));
    });
};
