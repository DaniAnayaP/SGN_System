'use strict';
// ---------------------------------------------------------------------------
// «MIS TRABAJOS» (Umbral, App 2) · rutas. Las reglas y las tablas están en endChecadorJobsDb.js. Las registra endPersonsRoutes.js con UNA llamada.
//   · Las de la persona (/api/public/mi/chkw/*) usan su sesión y las MISMAS puertas del Checador personal: su interruptor global y su prueba o contrato del Checador. Todo se filtra por SU id (lo ajeno = 404).
//   · La del CLIENTE (POST /api/public/visita) no tiene sesión: recibe el token del enlace en el cuerpo (en el enlace va después del «#», que no viaja al servidor ni queda en registros) y contesta SOLO esa visita.
//
//   GET    /api/public/mi/chkw/state?tz=            → hoy: la visita abierta, las de hoy, sus clientes
//   GET    /api/public/mi/chkw/visits?from=&to=     → historial y tiempo por cliente (hasta un año)
//   POST   /api/public/mi/chkw/arrive | pause | resume | leave   { actionId, at, tz, … }
//   POST   /api/public/mi/chkw/visits { actionId, date, inTime, outTime, … }   → agrega una visita olvidada (horas a mano)
//   PUT    /api/public/mi/chkw/visits/:id { inTime, outTime, pauseMin, … }     → corrige una visita terminada
//   POST   /api/public/mi/chkw/visits/:id/share { on }           → prende o apaga el enlace de esa visita
//   DELETE /api/public/mi/chkw/visits/:id · DELETE /api/public/mi/chkw/clients/:id · PUT /api/public/mi/chkw/name { name } · PUT /api/public/mi/chkw/site { on }
// ---------------------------------------------------------------------------
const MESSAGES = {
    es: {
        CHK_OFF: 'El Checador no está disponible ahora.', CHK_KEY_MISSING: 'El servicio todavía no está listo. Inténtalo más tarde.', CHK_KEY_BAD: 'El servicio todavía no está listo. Inténtalo más tarde.',
        CHK_ACTION_ID: 'La marca no se pudo identificar. Inténtalo de nuevo.', CHK_AT: 'La hora no es válida.', CHK_GEO: 'La ubicación no es válida.', CHK_TOO_OLD: 'Esa marca es de hace más de 7 días y ya no se puede guardar.',
        CHKW_CLIENT: 'Escribe el nombre del cliente.', CHKW_CLIENTS_FULL: 'Ya tienes demasiados clientes. Quita alguno.', CHKW_OPEN: 'Sigues en otra visita. Termínala primero.', CHKW_STALE: 'Dejaste una visita abierta. Pon a qué hora saliste.',
        CHKW_NOT_OPEN: 'Esa visita ya no está abierta.', CHKW_PAUSED: 'Ya estás en pausa.', CHKW_NOT_PAUSED: 'No estás en pausa.', CHKW_RESULT: 'Elige cómo quedó.', CHKW_TIME: 'Con esa hora la visita quedaría de más de un día. Revisa la hora.',
        CHKW_MANY: 'Ya registraste demasiadas visitas ese día.', CHKW_TIMES: 'Escribe la hora de llegada y la de salida.', CHKW_ORDER: 'La salida debe ser después de la llegada.', CHKW_FUTURE: 'Esa hora todavía no llega. Revisa el día y las horas.',
        CHKW_PAUSE_LONG: 'La pausa no puede ser igual o más larga que la visita.', CHKW_OVERLAP: 'A esa hora ya tienes otra visita. Revisa las horas.', CHKW_DATE: 'Puedes agregar visitas de los últimos 60 días.', CHKW_FIX_OPEN: 'Termina la visita antes de corregirla.', CHKW_FIX_OLD: 'Esa visita tiene más de un año y ya no se puede cambiar.',
        CHKW_NOT_FOUND: 'No lo encontramos.', BAD_INPUT: 'Algo de lo que mandaste no es válido.', RATE_LIMIT: 'Demasiadas acciones seguidas. Espera un momento.', GONE: 'Este enlace ya no está disponible.',
    },
    en: {
        CHK_OFF: 'The time clock is not available right now.', CHK_KEY_MISSING: 'The service is not ready yet. Try again later.', CHK_KEY_BAD: 'The service is not ready yet. Try again later.',
        CHK_ACTION_ID: 'The mark could not be identified. Try again.', CHK_AT: 'The time is not valid.', CHK_GEO: 'The location is not valid.', CHK_TOO_OLD: 'That mark is more than 7 days old and can no longer be saved.',
        CHKW_CLIENT: 'Write the name of the client.', CHKW_CLIENTS_FULL: 'You already have too many clients. Remove one.', CHKW_OPEN: 'You are still on another visit. Finish it first.', CHKW_STALE: 'You left a visit open. Set the time you left.',
        CHKW_NOT_OPEN: 'That visit is no longer open.', CHKW_PAUSED: 'You are already on a pause.', CHKW_NOT_PAUSED: 'You are not on a pause.', CHKW_RESULT: 'Choose how it ended.', CHKW_TIME: 'With that time the visit would be longer than a day. Check the time.',
        CHKW_MANY: 'You already registered too many visits that day.', CHKW_TIMES: 'Write the arrival and leaving times.', CHKW_ORDER: 'Leaving must be after arriving.', CHKW_FUTURE: 'That time has not come yet. Check the day and times.',
        CHKW_PAUSE_LONG: 'The pause cannot be as long as the visit or longer.', CHKW_OVERLAP: 'You already have another visit at that time. Check the times.', CHKW_DATE: 'You can add visits from the last 60 days.', CHKW_FIX_OPEN: 'Finish the visit before correcting it.', CHKW_FIX_OLD: 'That visit is more than a year old and can no longer be changed.',
        CHKW_NOT_FOUND: 'We could not find it.', BAD_INPUT: 'Something you sent is not valid.', RATE_LIMIT: 'Too many actions in a row. Wait a moment.', GONE: 'This link is no longer available.',
    },
};
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// lo PROPIO se puede consultar hasta un año de una vez (Análisis › Año); lo demás sigue con su tope de siempre
const VIEW_DAYS = 366;

module.exports = function registerEndChecadorJobsRoutes(app, deps) {
    const { rateLimit, jobs, personal, access, withPerson, secure, pageLimiter } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120);
    const readLimiter = limiter(60 * 1000, 240);
    const publicLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const langOf = (req) => (/^en/i.test(String((req.query && req.query.lang) || (req.body && req.body.lang) || '')) ? 'en' : 'es');
    const bad = (req, res, code, status = 400) => res.status(status).json({ code, message: (MESSAGES[langOf(req)] || MESSAGES.es)[code] || (MESSAGES[langOf(req)] || MESSAGES.es).BAD_INPUT });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const reply = (req, res, out, okStatus = 200) => { noStore(res); return out && out.error ? bad(req, res, out.error, out.status || 400) : res.status(okStatus).json(out); };
    const open = (person) => !!(access && personal.isEnabled() && access.can(person.id, 'checador'));
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(req, res, 'CHK_OFF', 403));
    const read = [pageLimiter, secure, withPerson, readLimiter, gate];
    const write = [pageLimiter, secure, withPerson, writeLimiter, gate];

    app.get('/api/public/mi/chkw/state', ...read, (req, res) => reply(req, res, jobs.stateOf(personId(req), { tz: typeof req.query.tz === 'string' ? req.query.tz : '' })));
    app.get('/api/public/mi/chkw/visits', ...read, (req, res) => {
        const from = String(req.query.from || ''); const to = String(req.query.to || '');
        const a = Date.parse(`${from}T00:00:00Z`); const b = Date.parse(`${to}T00:00:00Z`);
        if (!DATE_RE.test(from) || !DATE_RE.test(to) || !Number.isFinite(a) || !Number.isFinite(b) || b < a || b - a > VIEW_DAYS * 86400000) return bad(req, res, 'BAD_INPUT');
        return reply(req, res, jobs.history(personId(req), from, to));
    });
    ['arrive', 'pause', 'resume', 'leave'].forEach((what) => app.post(`/api/public/mi/chkw/${what}`, ...write, (req, res) => reply(req, res, jobs[what](personId(req), req.body))));
    app.post('/api/public/mi/chkw/visits', ...write, (req, res) => reply(req, res, jobs.addVisit(personId(req), req.body)));
    app.put('/api/public/mi/chkw/visits/:id(\\d+)', ...write, (req, res) => reply(req, res, jobs.fixVisit(personId(req), idOf(req.params.id), req.body)));
    app.post('/api/public/mi/chkw/visits/:id(\\d+)/share', ...write, (req, res) => {
        const on = (req.body || {}).on;
        if (typeof on !== 'boolean') return bad(req, res, 'BAD_INPUT');
        return reply(req, res, jobs.setShare(personId(req), idOf(req.params.id), on));
    });
    app.delete('/api/public/mi/chkw/visits/:id(\\d+)', ...write, (req, res) => reply(req, res, jobs.removeVisit(personId(req), idOf(req.params.id))));
    app.delete('/api/public/mi/chkw/clients/:id(\\d+)', ...write, (req, res) => reply(req, res, jobs.removeClient(personId(req), idOf(req.params.id))));
    app.put('/api/public/mi/chkw/name', ...write, (req, res) => reply(req, res, jobs.setName(personId(req), (req.body || {}).name)));
    app.put('/api/public/mi/chkw/site', ...write, (req, res) => {
        const on = (req.body || {}).on;
        if (typeof on !== 'boolean') return bad(req, res, 'BAD_INPUT');
        return reply(req, res, jobs.setSite(personId(req), on));
    });

    // ---- lo que ve el cliente (sin sesión) ----
    app.post('/api/public/visita', publicLimiter, secure, (req, res) => {
        const view = personal.isEnabled() ? jobs.publicView((req.body || {}).token) : null;
        if (!view) return bad(req, res, 'GONE', 404);
        noStore(res);
        return res.json(view);
    });

    return { open };
};
module.exports.MESSAGES = MESSAGES;
