'use strict';
// ---------------------------------------------------------------------------
// FECHAS ESPECIALES (App 2) · las rutas de la PERSONA (Bearer de persona, igual que el resto de /api/public/mi/*). Las reglas y las tablas están en endDatesDb.js; el calendario festivo, en endDatesCalendar.js.
// Todas las rutas aceptan `d` (la fecha de HOY en el celular, «AAAA-MM-DD») y `lang` (es|en): el servidor usa la fecha del celular solo si está a un día de la de la Ciudad de México.
//
//   GET    /api/public/mi/dates/today        →  { today, festiveOn, current, next }  lo del encabezado de Servicios: la fecha de HOY (la suya gana sobre la festiva; null = encabezado normal) y la próxima
//   GET    /api/public/mi/dates              →  { today, festiveOn, own:[…], festive:[…], limits, styles }  la pantalla «Fechas especiales»
//   PUT    /api/public/mi/dates/prefs        →  { festiveOn: true|false }  el interruptor «Fechas festivas automáticas»
//   POST   /api/public/mi/dates              →  { name, message?, style, repeat, date }  crea SU fecha (hasta 30). 201
//   PUT    /api/public/mi/dates/:id          →  lo mismo: la cambia (solo si es suya)
//   DELETE /api/public/mi/dates/:id          →  la borra (solo si es suya)
//   GET    /api/public/mi/dates/celebration  →  ?source=auto&ref=posadas | ?source=own&ref=3  { celebration, remind:{date,on}|null }  «Ver celebración»
//   PUT    /api/public/mi/dates/remind       →  { source, ref, on:true|false }  «Recordarme»: un aviso en la campana el día que vuelve
// Lo que la persona escribe es SUYO: nadie más lo ve. Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const STATUS_OF = { NOT_FOUND: 404, LIMIT: 409, NO_DATE: 409, NAME: 400, MESSAGE: 400, STYLE: 400, REPEAT: 400, DATE: 400, PREF: 400 };

module.exports = function registerEndDatesRoutes(app, deps) {
    const { rateLimit, endDates: store, withPerson, secure, pageLimiter } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `d${req.mi.person.id}` });
    const bad = (res, code) => res.status(STATUS_OF[code] || 400).json({ code });
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    const ctx = (req) => ({ id: req.mi.person.id, d: q(req, 'd'), lang: q(req, 'lang') });
    // Después de cambiar algo, la app recibe la lista y «hoy» ya al día (una sola ida)
    const fresh = (req, extra) => { const c = ctx(req); return { ...extra, list: store.listFor(c.id, c.d, c.lang), today: store.todayFor(c.id, c.d, c.lang) }; };

    app.get('/api/public/mi/dates/today', pageLimiter, secure, withPerson, (req, res) => { const c = ctx(req); res.json(store.todayFor(c.id, c.d, c.lang)); });
    app.get('/api/public/mi/dates/celebration', pageLimiter, secure, withPerson, (req, res) => {
        const c = ctx(req);
        const out = store.celebration(c.id, q(req, 'source'), q(req, 'ref'), c.d, c.lang);
        if (out.error) return bad(res, out.error);
        res.json(out);
    });
    app.put('/api/public/mi/dates/prefs', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        if (typeof b.festiveOn !== 'boolean') return bad(res, 'PREF');
        store.setFestiveOn(req.mi.person.id, b.festiveOn);
        res.json(fresh(req, { ok: true }));
    });
    app.put('/api/public/mi/dates/remind', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        if (typeof b.on !== 'boolean') return bad(res, 'PREF');
        const out = store.setReminder(req.mi.person.id, String(b.source || ''), String(b.ref == null ? '' : b.ref), b.on, q(req, 'd'));
        if (out.error) return bad(res, out.error);
        res.json({ ok: true, remind: out.remind });
    });
    app.get('/api/public/mi/dates', pageLimiter, secure, withPerson, (req, res) => { const c = ctx(req); res.json(store.listFor(c.id, c.d, c.lang)); });
    app.post('/api/public/mi/dates', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const read = store.readOwnInput(req.body);
        if (read.error) return bad(res, read.error);
        const out = store.createOwn(req.mi.person.id, read.value);
        if (out.error) return bad(res, out.error);
        res.status(201).json(fresh(req, { ok: true, date: out.date }));
    });
    app.put('/api/public/mi/dates/:id', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const read = store.readOwnInput(req.body);
        if (read.error) return bad(res, read.error);
        const out = store.updateOwn(req.mi.person.id, req.params.id, read.value);
        if (out.error) return bad(res, out.error);
        res.json(fresh(req, { ok: true, date: out.date }));
    });
    app.delete('/api/public/mi/dates/:id', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const out = store.deleteOwn(req.mi.person.id, req.params.id);
        if (out.error) return bad(res, out.error);
        res.json(fresh(req, { ok: true }));
    });

    return { noticesFor: (person) => store.noticesFor(person.id) };
};
