'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CALENDARIO: las rutas de la persona (/api/public/mi/calendar/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Los datos son de la PERSONA: toda ruta exige su sesión y filtra por SU id (endCalendarDb.js). Ninguna ruta de un negocio, de administración o de SaaS lee estas tablas.
//   · Calendario es un SERVICIO de UMBRAL (access.can(persona, 'calendar'), endUmbralServicesDb.js): lo abre SU prueba, su contrato o el interruptor «abierto para todas». Sin eso => 403 CALENDAR_OFF y /me dice
//     calendar.visible = false (la ficha de «Servicios» sí sale, para probarlo o contratarlo). Las ÚNICAS que siguen sirviendo sin esa puerta son las de SU dato: descargar y borrar (con su PIN).
//   · Las CAPAS que se juntan (Notas, y las que se vayan sumando) solo salen si la persona también tiene ese servicio (access.can); una capa sin permiso se omite en silencio y `layers` dice cuáles sí se leyeron.
//   · Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const cal = require('./endCalendar');

module.exports = function registerEndCalendarRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endCalendar: db, access, activity, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps; // activity = () => ({ store, ctxFor }) de la pestaña «Actividad» (se arma después que estas rutas, por eso es una función)
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120);
    const exportLimiter = limiter(60 * 60 * 1000, 10);
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

    const open = (person) => (access ? access.can(person.id, 'calendar') : false);
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(res, 'CALENDAR_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, gate];
    const midWrite = [...read, writeLimiter, gate];
    // Las capas que ESTA persona puede ver: sus eventos y cada servicio que tiene abierto
    const layersOf = (person) => cal.LAYERS.filter((l) => l === 'events' || !cal.LAYER_SERVICE[l] || (access && access.can(person.id, cal.LAYER_SERVICE[l])));

    // «Actividad» (2026-12-21; antes «Lo que pasó» solo contaba): QUÉ hizo y vio la persona cada día, de todos los tipos (mis servicios, aliados, celebraciones, frases, actualizaciones, mi perfil y la app en el celular). Solo hasta hoy y NUNCA montos
    // (la tarjeta lleva el código del hecho y sus datos sin dinero; la página lo escribe en su idioma con los mismos textos de la pestaña Actividad).
    const ACTIVITY_CAP = 400;
    function activityItems(person, range, today, tz) {
        const a = typeof activity === 'function' ? activity() : null;
        if (!a || !a.store || !a.eventsBetween) return [];
        const last = range.to < today ? range.to : today;
        if (range.from > last) return [];
        const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const lo = Date.parse(`${range.from}T00:00:00Z`) + tz * 60000; const hi = Date.parse(`${cal.dayAdd(last, 1)}T00:00:00Z`) + tz * 60000; // el día local de la persona, en UTC
        let cards = [];
        try { cards = a.eventsBetween(person, iso(lo), iso(hi), ACTIVITY_CAP); } catch (e) { console.error(`[calendario] «Actividad» falló: ${e && e.message ? e.message : e}`); return []; }
        return cards.map((c) => {
            const local = new Date(Date.parse(c.at) - tz * 60000).toISOString();
            return { layer: 'activity', kind: 'ev', id: 0, key: c.key, cat: c.cat, type: c.type, svc: c.svc || '', evKind: c.kind, astatus: c.status || '', attn: !!c.attn, params: c.params || {}, target: c.target || null, title: '', day: local.slice(0, 10), endDay: '', time: local.slice(11, 16), endTime: '', place: '', status: 'done', done: true };
        }).filter((x) => x.day >= range.from && x.day <= last);
    }

    const meSummary = (person) => { const n = db.dataCounts(person.id); return { visible: open(person), hasData: n.total > 0, events: n.events }; };

    app.get('/api/public/mi/calendar/status', ...mid, (req, res) => res.json({ enabled: true, layers: layersOf(req.mi.person), counts: { events: db.countEvents(personId(req)) }, sizes: { title: cal.TITLE_MAX, place: cal.PLACE_MAX, body: cal.BODY_MAX }, colors: cal.COLORS, rangeMax: cal.RANGE_MAX_DAYS }));

    // Lo que se ve entre dos días (mes, agenda, semana): ?from=AAAA-MM-DD&to=AAAA-MM-DD&today=AAAA-MM-DD&tz=minutos&layers=events,notes
    app.get('/api/public/mi/calendar/feed', ...mid, (req, res) => {
        const range = cal.readRange(req.query); if (range.code) return bad(res, range.code);
        const today = require('./endNotes').readToday(req.query.today);
        const allowed = layersOf(req.mi.person);
        const asked = typeof req.query.layers === 'string' ? req.query.layers.split(',').map((v) => v.trim()).filter(Boolean) : allowed;
        const layers = allowed.filter((l) => asked.includes(l));
        const tz = cal.readTz(req.query.tz);
        const extra = layers.includes('activity') ? activityItems(req.mi.person, range, today, tz) : [];
        res.json({ ...db.feed(personId(req), { from: range.from, to: range.to, today, tz, layers, extra }), layers, allowed });
    });

    // GRÁFICOS DE INICIO (2026-12-22): solo lectura; el resumen de hoy, mañana, los próximos 7 días y lo por atender, de las capas que la persona puede ver y tiene encendidas (sin «Actividad»)
    app.get('/api/public/mi/calendar/overview', ...mid, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const today = require('./endNotes').readToday(req.query.today);
        const allowed = layersOf(req.mi.person).filter((l) => l !== 'activity');
        const asked = typeof req.query.layers === 'string' ? req.query.layers.split(',').map((v) => v.trim()).filter(Boolean) : allowed;
        res.json({ ...db.overview(personId(req), { today, tz: cal.readTz(req.query.tz), layers: allowed.filter((l) => asked.includes(l)) }), allowed });
    });

    // ---- eventos propios ----
    app.get('/api/public/mi/calendar/events/:id', ...mid, (req, res) => {
        const event = db.getEvent(personId(req), idOf(req.params.id));
        if (!event) return bad(res, 'NOT_FOUND', 404);
        res.json({ event });
    });
    app.post('/api/public/mi/calendar/events', ...midWrite, (req, res) => {
        const parsed = cal.readEvent(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const made = db.createEvent(personId(req), parsed.fields);
        if (made.error) return bad(res, made.error);
        res.status(made.duplicate ? 200 : 201).json({ event: made.event, existing: !!made.duplicate });
    });
    app.put('/api/public/mi/calendar/events/:id', ...midWrite, (req, res) => {
        const parsed = cal.readEvent(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        delete parsed.fields.uid;
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = db.updateEvent(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 400);
        res.json({ event: out.event });
    });
    app.delete('/api/public/mi/calendar/events/:id', ...midWrite, (req, res) => {
        const out = db.deleteEvent(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });

    // ---- descargar mis eventos (SIN la puerta del servicio: es SU dato) ----
    app.get('/api/public/mi/calendar/export', ...read, exportLimiter, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-calendar' : 'mi-calendario'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(cal.buildText(db.exportAll(personId(req)), lang));
    });

    // ---- borrar TODOS mis eventos del Calendario (pide el PIN; se permite siempre con sesión). Lo que viene de otros servicios no se toca: es de ellos. ----
    app.delete('/api/public/mi/calendar/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        const out = db.eraseAll(person.id);
        res.json({ ok: true, events: out.events });
    });

    // Los avisos «Avisarme antes» que ya llegaron: la campana los suma (endNoticesRoutes.js) y de ahí salen al celular (endPersonsPush.js). Sin la puerta del servicio no hay avisos nuevos.
    const noticesFor = (person) => (open(person) ? db.remindersFor(person.id, Date.now()) : []);

    return { meSummary, noticesFor };
};
