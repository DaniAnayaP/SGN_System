'use strict';
// ---------------------------------------------------------------------------
// INICIO DE UMBRAL: la prioridad que la persona elige con el «⋮» (Daniel, 2026-12-22). Solo ELLA la lee y la cambia; las llaves y su tabla viven en endPriorityDb.js.
//   GET    /api/public/mi/priority          → { marks: { llave: 'urgent'|'important'|'low' }, max }
//   PUT    /api/public/mi/priority          { key, level }   → { ok, key, level }     (elige la importancia de UN renglón)
//   DELETE /api/public/mi/priority          { key }          → { ok, key }            («Volver a automático»)
//   GET    /api/public/mi/priority/rules    → { rules: { payDays, eventMinutes, ownLevel }, custom, defaults, options }        (Mi perfil › «Qué es urgente para mí»: las TRES reglas de la persona)
//   PUT    /api/public/mi/priority/rules    { payDays? | eventMinutes? | ownLevel? } (al menos una; solo valores de la lista cerrada de `options`) → lo mismo que el GET
//   DELETE /api/public/mi/priority/rules    → lo mismo que el GET, ya con lo de fábrica («Restablecer a lo recomendado»)
//   GET /priority también lleva `rules` (las que valen para ella): el Inicio las lee junto con sus marcas, sin una petición de más.
// Una persona demo LEE pero no cambia (estas rutas de escritura no están en la lista blanca de endDemoRules.js: contestan 403 DEMO_LIMIT en la puerta). Estas rutas no dejan renglón en Actividad
// (es un ajuste de la misma pantalla). Un error nunca enseña detalles.
// ---------------------------------------------------------------------------
module.exports = function registerEndPriorityRoutes(app, deps) {
    const { rateLimit, endPriority: store, withPerson, secure } = deps;
    const noLimit = (req, res, next) => next();
    const mk = (windowMs, max, prefix) => (typeof rateLimit === 'function' ? rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `${prefix}${req.mi.person.id}` }) : noLimit);
    const readLimiter = mk(60 * 1000, 60, 'prr');
    const saveLimiter = mk(15 * 60 * 1000, 120, 'prs');
    const rulesLimiter = mk(15 * 60 * 1000, 60, 'prl'); // guardar o restablecer las reglas: 60 cada 15 minutos por persona
    const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
    const bad = (res, code) => res.status(400).json({ code });
    // Solo las claves que se esperan, y con su tipo de verdad (nunca objetos ni listas)
    const readBody = (body, needLevel) => {
        if (!body || typeof body !== 'object' || Array.isArray(body)) return { code: 'BAD_BODY' };
        const keys = Object.keys(body);
        if (keys.some((k) => k !== 'key' && k !== 'level') || !has(body, 'key') || (needLevel !== has(body, 'level'))) return { code: 'BAD_BODY' };
        if (!store.validKey(body.key)) return { code: 'BAD_KEY' };
        if (needLevel && !store.validLevel(body.level)) return { code: 'BAD_LEVEL' };
        return { key: body.key, level: body.level };
    };

    app.get('/api/public/mi/priority', secure, withPerson, readLimiter, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json({ marks: store.list(req.mi.person.id), max: store.MAX_MARKS, rules: store.rulesOf(req.mi.person.id).rules });
    });
    app.put('/api/public/mi/priority', secure, withPerson, saveLimiter, (req, res) => {
        const r = readBody(req.body, true);
        if (r.code) return bad(res, r.code);
        if (!store.set(req.mi.person.id, r.key, r.level)) return bad(res, 'BAD_BODY');
        res.json({ ok: true, key: r.key, level: r.level });
    });
    app.delete('/api/public/mi/priority', secure, withPerson, saveLimiter, (req, res) => {
        const r = readBody(req.body, false);
        if (r.code) return bad(res, r.code);
        store.clear(req.mi.person.id, r.key);
        res.json({ ok: true, key: r.key });
    });
    // «Qué es urgente para mí»: solo ELLA las lee y las cambia (siempre con la persona de SU sesión). Una persona de demo las LEE pero no las cambia (403 en la puerta de endDemoRules.js)
    const rulesBody = (o) => ({ rules: o.rules, custom: o.custom, defaults: store.RULE_DEFAULTS, options: store.RULE_OPTIONS });
    app.get('/api/public/mi/priority/rules', secure, withPerson, readLimiter, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json(rulesBody(store.rulesOf(req.mi.person.id)));
    });
    app.put('/api/public/mi/priority/rules', secure, withPerson, rulesLimiter, (req, res) => {
        const r = store.rulesRead(req.body);
        if (r.code) return bad(res, r.code);
        res.set('Cache-Control', 'no-store');
        res.json(rulesBody(store.rulesSave(req.mi.person.id, r.value)));
    });
    app.delete('/api/public/mi/priority/rules', secure, withPerson, rulesLimiter, (req, res) => {
        store.rulesErase(req.mi.person.id);
        res.set('Cache-Control', 'no-store');
        res.json(rulesBody(store.rulesOf(req.mi.person.id)));
    });
    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/priority', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        const st = Number(err && (err.status || err.statusCode)); // un cuerpo roto o demasiado grande (lo detecta el lector de JSON) es culpa de quien lo mandó: 4xx, no 500
        if (st >= 400 && st < 500) return res.status(st).json({ code: st === 413 ? 'TOO_LARGE' : 'BAD_BODY' });
        console.error('[prioridad] error inesperado:', err && err.stack ? err.stack : err);
        res.status(500).json({ code: 'ERROR' });
    });
    return { store };
};
