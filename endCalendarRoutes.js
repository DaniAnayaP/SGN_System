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
//   · DETALLE y AÑO (2026-12-22, solo lectura): GET /calendar/item (los pasos de UNA tarjeta de Actividad o los pasos de UNA nota, siempre de la persona de la sesión; lo ajeno contesta 404 igual que lo que no existe) y GET /calendar/year (cuántas cosas hay cada día del año, por capa; sin títulos).
// ---------------------------------------------------------------------------
const cal = require('./endCalendar');
const notesLib = require('./endNotes');

module.exports = function registerEndCalendarRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endCalendar: db, access, activity, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps; // activity = () => ({ store, ctxFor }) de la pestaña «Actividad» (se arma después que estas rutas, por eso es una función)
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120);
    const exportLimiter = limiter(60 * 60 * 1000, 10);
    const readLimiter = limiter(60 * 1000, 240);
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    // Lectura ESTRICTA de la zona y del «hoy» (las rutas nuevas de 2026-12-22 rechazan lo raro en vez de adivinar): sin valor = 0 / hoy del servidor; con valor raro = null
    const strictTz = (raw) => { if (raw === undefined || raw === '') return 0; const n = /^-?\d{1,4}$/.test(String(raw)) ? Number(raw) : NaN; return Number.isInteger(n) && n >= -840 && n <= 840 ? n : null; };
    const strictToday = (raw) => { if (raw === undefined || raw === '') return notesLib.readToday(''); return notesLib.readDay(raw) || null; };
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
    function activityItems(person, range, today, tz, capOf) {
        const a = typeof activity === 'function' ? activity() : null;
        if (!a || !a.store || !a.eventsBetween) return [];
        const last = range.to < today ? range.to : today;
        if (range.from > last) return [];
        const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const lo = Date.parse(`${range.from}T00:00:00Z`) + tz * 60000; const hi = Date.parse(`${cal.dayAdd(last, 1)}T00:00:00Z`) + tz * 60000; // el día local de la persona, en UTC
        let cards = [];
        try { cards = a.eventsBetween(person, iso(lo), iso(hi), capOf || ACTIVITY_CAP); } catch (e) { console.error(`[calendario] «Actividad» falló: ${e && e.message ? e.message : e}`); return []; }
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

    // DETALLE AL TOCAR (2026-12-22, solo lectura): lo que la fila del calendario no trae. activity = los PASOS de esa tarjeta (códigos y horas; nunca montos, la página los escribe en su idioma); notes = la nota o plan con sus pasos.
    // El resto de las capas ya trae todo lo que muestra en su fila. Lo que no es de la persona de la sesión (o no existe) contesta 404.
    const ITEM_ACTIVITY_CAP = 1000;
    const YEAR_ACTIVITY_CAP = 6000;
    app.get('/api/public/mi/calendar/item', ...mid, readLimiter, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const person = req.mi.person; const layer = asText(req.query.layer);
        if (!cal.LAYERS.includes(layer) || !layersOf(person).includes(layer)) return bad(res, 'LAYER');
        if (layer === 'notes') {
            const note = db.noteDetail(personId(req), idOf(req.query.id)); if (!note) return bad(res, 'NOT_FOUND', 404);
            return res.json({ layer, note });
        }
        if (layer !== 'activity') return bad(res, 'LAYER');
        const key = asText(req.query.key).slice(0, 160); const day = notesLib.readDay(req.query.day);
        if (!key || !day) return bad(res, 'RANGE');
        const a = typeof activity === 'function' ? activity() : null;
        if (!a || !a.store || !a.eventsBetween) return bad(res, 'NOT_FOUND', 404);
        const tz = strictTz(req.query.tz); if (tz === null) return bad(res, 'RANGE');
        const lo = Date.parse(`${day}T00:00:00Z`) + tz * 60000; const hi = lo + 86400000; // el día local de la persona, en UTC
        const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
        let card = null; let steps = [];
        try {
            card = a.eventsBetween(person, iso(lo), iso(hi), ITEM_ACTIVITY_CAP).find((c) => c.key === key) || null;
            if (card && typeof a.ctxFor === 'function') {
                const row = a.store.list(person.id, { since: iso(lo), until: iso(hi), attn: 'all', limit: ITEM_ACTIVITY_CAP, ctx: a.ctxFor(person) }).find((r) => r.key === key);
                steps = ((row && row.steps) || []).slice(0, 12).map((s) => ({ code: String(s.code || '').slice(0, 40), at: String(s.at || '').slice(0, 24) }));
            }
        } catch (e) { console.error(`[calendario] el detalle de «Actividad» falló: ${e && e.message ? e.message : e}`); return bad(res, 'ERROR', 500); }
        if (!card) return bad(res, 'NOT_FOUND', 404);
        res.json({ layer, item: { key: card.key, cat: card.cat, type: card.type, svc: card.svc || '', kind: card.kind, status: card.status || '', attn: !!card.attn, at: card.at, params: card.params || {}, target: card.target || null, steps } });
    });

    // VISTA AÑO (2026-12-22, solo lectura): cuántas cosas hay cada día de un año, por capa (y, en Actividad, por tipo y servicio). Sin títulos y sin el tope de filas de /feed; la página enciende o apaga capas sin volver a pedir nada.
    app.get('/api/public/mi/calendar/year', ...mid, readLimiter, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const person = req.mi.person; const year = /^\d{4}$/.test(String(req.query.year || '')) ? Number(req.query.year) : 0;
        if (year < 2000 || year > 2100) return bad(res, 'RANGE');
        const today = strictToday(req.query.today); const tz = strictTz(req.query.tz); if (!today || tz === null) return bad(res, 'RANGE');
        const allowed = layersOf(person);
        const act = allowed.includes('activity') ? activityItems(person, { from: `${year}-01-01`, to: `${year}-12-31` }, today, tz, YEAR_ACTIVITY_CAP) : [];
        const out = db.yearCounts(personId(req), { year, today, tz, layers: allowed, activity: act });
        res.json({ ...out, allowed, truncated: act.length >= YEAR_ACTIVITY_CAP });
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

    // Avisos al teléfono solo para lo Urgente (2026-12-22, pieza 3C; endUrgentPush.js): lo mínimo para decidir qué es urgente HOY con las mismas reglas del Inicio. Solo LECTURA y solo lo de esta persona; respeta las mismas puertas
    // (Calendario abierto para eventos y notas; Finanzas y Facturas, cada una la suya). Nunca devuelve títulos, lugares, textos ni montos: solo id, día, hora e importancia (y de Finanzas, solo las deudas). Una capa que falle se omite y se anota.
    // `back` y `ahead` (2026-12-24): cuántos días atrás y adelante; los avisos de lo pendiente miran más lejos que «lo Urgente» de hoy
    function urgentSource(person, today, { back: backDays = 7, ahead = 0, owed = ['debt'] } = {}) {
        const id = person.id; const can = (svc) => !!(access && access.can(id, svc));
        const out = { events: [], notes: [], finance: [], invoices: [] };
        const grab = (layers, from, to) => { try { return db.feed(id, { from, to, today, tz: 0, layers }).items; } catch (e) { console.error(`[avisos de lo urgente] la capa falló: ${e && e.message ? e.message : e}`); return []; } };
        if (open(person)) {
            grab(can('notes') ? ['events', 'notes'] : ['events'], today, today).forEach((x) => {
                if (x.layer === 'events') out.events.push({ id: x.id, day: x.day, endDay: x.endDay || '', time: x.time || '', endTime: x.endTime || '', importance: x.importance || null });
                else if (x.layer === 'notes') out.notes.push({ id: x.id, itemId: x.itemId || '', kind: x.kind || '', day: x.day, endDay: x.endDay || '', time: x.time || '', importance: x.importance || null, done: !!x.done });
            });
        }
        const back = cal.dayAdd(today, -backDays); // lo atrasado cuenta hasta `back` días (no se avisa para siempre de algo viejo)
        const to = ahead ? cal.dayAdd(today, ahead) : today;
        if (can('finance')) out.finance = grab(['finance'], back, to).filter((x) => x.layer === 'finance' && owed.includes(x.kind)).map((x) => ({ id: x.id, day: x.day }));
        if (can('invoices')) out.invoices = grab(['invoices'], back, to).filter((x) => x.layer === 'invoices').map((x) => ({ day: x.day, n: x.count }));
        return out;
    }

    return { meSummary, noticesFor, urgentSource };
};
