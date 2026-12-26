'use strict';
// ---------------------------------------------------------------------------
// CHECADOR PERSONAL (App 2) · las rutas de la PERSONA (/api/public/mi/chkp/*), con su sesión de persona (Bearer, sin cookies), igual que el resto de /api/public/mi/*. endPersonsRoutes.js las registra con UNA llamada.
// Las reglas y las tablas están en endChecadorPersonalDb.js. Es el checador de la persona PARA ELLA: nadie más ve nada (ni el negocio, ni el equipo de SGN, que solo ve conteos).
//
//   Reglas que se cumplen aquí, en el servidor:
//   · El servicio «checador» es de UMBRAL como Notas o Frases: lo abre SU mes de prueba o su contrato (endUmbralServicesDb.js) Y el interruptor global del Checador personal (chk_personal_enabled, cerrado de fábrica).
//     Sin eso => 403 CHK_OFF (la pantalla ya sabe leerlo). Las ÚNICAS rutas que siguen sirviendo sin esa puerta son las de SU dato: descargar («Descargar mis datos del Checador») y borrar («Borrar mis datos», con su PIN).
//   · Todo se filtra por SU id de persona (IDOR): un número de checada o de lugar de otra persona contesta 404, igual que uno que no existe. Ninguna ruta toma la persona de la petición.
//   · La ubicación solo se guarda si aceptó el aviso (el servidor lo revisa) y va cifrada con CHECADOR_ENC_KEY; sin llave buena el servicio no abre (503).
//   · Los errores salen como { code, message } con el mensaje en el idioma de la pantalla (?lang= o lang en el cuerpo).
//
//   GET    /api/public/mi/chkp/state?tz=&lang=                      → «Hoy»: { open, onBreak, workedMin, canUndoId, consent, … }
//   GET    /api/public/mi/chkp/days?from=&to=&tz=&lang=             → { days, series, weeks, total, jornada }   el análisis de un periodo (hasta 62 días)
//   GET    /api/public/mi/chkp/where?date=&lang=                    → los puntos de ese día con su ubicación
//   POST   /api/public/mi/chkp/punch { kind, at, tz, geo?, geoReason?, actionId, offline?, lang }
//   POST   /api/public/mi/chkp/undo { punchId }                     → anula SU última checada si pasaron menos de 30 s
//   POST   /api/public/mi/chkp/consent { accept }                   → acepta o quita el aviso de la ubicación
//   GET    /api/public/mi/chkp/jornada · PUT { minutes:[7] }        → su jornada (minutos del lunes al domingo)
//   GET    /api/public/mi/chkp/jornadas?from=&to= · PUT /jornadas/:kind { minutes:[7] }   → la de Equipo, Empleos y Trabajos (con from/to, además los minutos de cada fecha)
//   GET    /api/public/mi/chkp/plan/:kind?tz= · PUT { period, anchor?, hours, days?, periods?, tz } → «Mi jornada» por semana, catorcena, quincena o mes (ver endChecadorPlan.js)
//   GET    /api/public/mi/chkp/places · POST · PUT /:id · DELETE /:id   → sus lugares (hasta 20)
//   GET    /api/public/mi/chkp/prefs · PUT { entryMin?, exitMin?, extraOn?, extraLimitH?, restOn?, restAfterH?, forgetOn?, forgetAfterH? }   → las opciones de Mi jornada (todo apagado de fábrica; solo opciones cerradas)
//   GET    /api/public/mi/chkp/fixes?tz=   → qué checada se le puede corregir · POST { kind, date, time, tz, reason, note?, actionId? } corrige (hasta 7 días atrás, queda marcada «Corregida por ti») · DELETE /:id quita una corrección (queda en el historial)
//   GET    /api/public/mi/chkp/extra?tz=   → a qué hora salió cada día y lo que agregó · POST { date, from, to, tz, note?, actionId? } agrega tiempo extra ya trabajado (hasta 7 días atrás, sin encimarse) · DELETE /:id lo quita
//   GET    /api/public/mi/chkp/export?lang=                         → texto con TODO lo suyo (siempre se puede)
//   DELETE /api/public/mi/chkp/data { pin }                         → borra TODO lo suyo del Checador personal (siempre se puede; pide el PIN)
// ---------------------------------------------------------------------------
const PLAN = require('./endChecadorPlan');

const MESSAGES = {
    es: {
        CHK_OFF: 'El Checador personal no está disponible ahora.', CHK_KEY_MISSING: 'El servicio todavía no está listo. Inténtalo más tarde.', CHK_KEY_BAD: 'El servicio todavía no está listo. Inténtalo más tarde.',
        CHK_KIND: 'Esa checada no se entiende.', CHK_TZ: 'La zona horaria no es válida.', CHK_ACTION_ID: 'La checada no se pudo identificar. Inténtalo de nuevo.', CHK_GEO: 'La ubicación no es válida.', CHK_AT: 'La hora de la checada no es válida.',
        CHK_TOO_OLD: 'Esa checada es de hace más de 7 días y ya no se puede guardar.', CHK_ALREADY_IN: 'Ya tienes una entrada abierta. Checa tu salida primero.', CHK_NOT_IN: 'Primero checa tu entrada.', CHK_ALREADY_BREAK: 'Ya estás en descanso.', CHK_NOT_BREAK: 'No estás en descanso.',
        CHK_NOT_FOUND: 'No encontramos esa checada.', CHK_UNDO_LATE: 'Ya no se puede deshacer: pasaron más de 30 segundos o ya hay otra checada después.', CHKP_FORGOT: 'Tu turno anterior quedó abierto desde hace más de 16 horas. Empieza uno nuevo con «Entrada».',
        CHKP_TOO_MANY: 'Ya hiciste demasiadas checadas hoy.', CHKP_JORNADA: 'Tu jornada no es válida: cada día va de 0 a 16 horas, de 5 en 5 minutos.', CHKP_PLACE_NAME: 'Escribe un nombre para el lugar.', CHKP_PLACE_RADIUS: 'El radio debe ser de 20 a 2000 metros.',
        CHKP_PLACE_GEO: 'La ubicación del lugar no es válida.', CHKP_PLACE_LIMIT: 'Ya tienes 20 lugares. Quita uno para agregar otro.', CHKP_PLACE_DUP: 'Ya tienes un lugar con ese nombre.', CHKP_PLACE_ADDRESS: 'La dirección no es válida: no escribas números de tarjeta.', CHKP_NOT_FOUND: 'No lo encontramos.', BAD_INPUT: 'Algo de lo que mandaste no es válido.',
        CHKP_YEAR_DATES: 'Revisa las fechas: hasta 62 días seguidos, del año pasado al que sigue.', CHKP_YEAR_MARK: 'Elige qué es ese día.', CHKP_PLAN_PERIOD: 'Escoge si tu jornada va por semana, catorcena, quincena o mes.', CHKP_PLAN_DAYS: 'Marca al menos un día.', CHKP_PLAN_HOURS: 'Revisa tu hora de entrada y de salida.', CHKP_PLAN_MEAL: 'Revisa la hora de comida: debe caber dentro de tu jornada.',
        CHKP_X_INPUT: 'Escoge el día y escribe de qué hora a qué hora.', CHKP_X_FUTURE: 'Esa hora todavía no pasa. Anota solo lo que ya trabajaste.', CHKP_X_OLD: 'Solo puedes agregar hasta 7 días atrás.', CHKP_X_OVERLAP: 'A esa hora ya tienes algo registrado. Revisa las horas.', CHKP_X_LONG: 'Son más de 16 horas seguidas. Revisa las horas.', CHKP_X_MANY: 'Ya agregaste varios hoy. Inténtalo mañana.',
        CHKP_PREFS: 'Esa opción no es válida. Escoge una de la lista.', CHKP_FIX_INPUT: 'Escoge el día y escribe la hora real.', CHKP_FIX_REASON: 'Escoge el motivo de la corrección.', CHKP_FIX_FUTURE: 'Esa hora todavía no llega. Escribe la hora real que ya pasó.', CHKP_FIX_OLD: 'Solo se puede corregir hasta 7 días atrás.',
        CHKP_FIX_ORDER: 'Esa hora no cuadra con tus otras checadas (por ejemplo, ya tenías una entrada abierta o una salida después). Revisa la hora.', CHKP_FIX_LONG: 'Con esa hora el turno quedaría de más de 16 horas. Revisa la hora.', CHKP_FIX_MANY: 'Ya hiciste varias correcciones hoy. Inténtalo mañana.',
        PIN: 'Escribe tu PIN de 4 a 6 números.', BAD_CREDENTIALS: 'El PIN no es correcto.', LOCKED: 'Demasiados intentos. Espera un momento.', RATE_LIMIT: 'Demasiadas acciones seguidas. Espera un momento.',
    },
    en: {
        CHK_OFF: 'The personal time clock is not available right now.', CHK_KEY_MISSING: 'The service is not ready yet. Try again later.', CHK_KEY_BAD: 'The service is not ready yet. Try again later.',
        CHK_KIND: 'That punch is not understood.', CHK_TZ: 'The time zone is not valid.', CHK_ACTION_ID: 'The punch could not be identified. Try again.', CHK_GEO: 'The location is not valid.', CHK_AT: 'The time of the punch is not valid.',
        CHK_TOO_OLD: 'That punch is more than 7 days old and can no longer be saved.', CHK_ALREADY_IN: 'You already have an open clock-in. Clock out first.', CHK_NOT_IN: 'Clock in first.', CHK_ALREADY_BREAK: 'You are already on break.', CHK_NOT_BREAK: 'You are not on break.',
        CHK_NOT_FOUND: 'We could not find that punch.', CHK_UNDO_LATE: 'It can no longer be undone: more than 30 seconds passed or there is another punch after it.', CHKP_FORGOT: 'Your previous shift stayed open for more than 16 hours. Start a new one with “Clock in”.',
        CHKP_TOO_MANY: 'You already made too many punches today.', CHKP_JORNADA: 'Your schedule is not valid: each day goes from 0 to 16 hours, in 5-minute steps.', CHKP_PLACE_NAME: 'Write a name for the place.', CHKP_PLACE_RADIUS: 'The radius must be 20 to 2000 meters.',
        CHKP_PLACE_GEO: 'The location of the place is not valid.', CHKP_PLACE_LIMIT: 'You already have 20 places. Remove one to add another.', CHKP_PLACE_DUP: 'You already have a place with that name.', CHKP_PLACE_ADDRESS: 'The address is not valid: do not type card numbers.', CHKP_NOT_FOUND: 'We could not find it.', BAD_INPUT: 'Something you sent is not valid.',
        CHKP_YEAR_DATES: 'Check the dates: up to 62 days in a row, from last year to next year.', CHKP_YEAR_MARK: 'Choose what that day is.', CHKP_PLAN_PERIOD: 'Choose whether your schedule goes by week, two weeks, half month or month.', CHKP_PLAN_DAYS: 'Mark at least one day.', CHKP_PLAN_HOURS: 'Check your start and end time.', CHKP_PLAN_MEAL: 'Check the meal time: it has to fit inside your day.',
        CHKP_X_INPUT: 'Pick the day and write from what time to what time.', CHKP_X_FUTURE: 'That time has not passed yet. Add only what you already worked.', CHKP_X_OLD: 'You can only add up to 7 days back.', CHKP_X_OVERLAP: 'You already have something recorded at that time. Check the times.', CHKP_X_LONG: 'That is more than 16 hours in a row. Check the times.', CHKP_X_MANY: 'You already added several today. Try again tomorrow.',
        CHKP_PREFS: 'That option is not valid. Pick one from the list.', CHKP_FIX_INPUT: 'Pick the day and write the real time.', CHKP_FIX_REASON: 'Pick the reason for the correction.', CHKP_FIX_FUTURE: 'That time has not arrived yet. Write the real time that already passed.', CHKP_FIX_OLD: 'You can only correct up to 7 days back.',
        CHKP_FIX_ORDER: 'That time does not fit with your other punches (for example, you already had an open clock-in or a clock-out after it). Check the time.', CHKP_FIX_LONG: 'With that time the shift would be longer than 16 hours. Check the time.', CHKP_FIX_MANY: 'You already made several corrections today. Try again tomorrow.',
        PIN: 'Write your PIN of 4 to 6 digits.', BAD_CREDENTIALS: 'The PIN is not correct.', LOCKED: 'Too many attempts. Wait a moment.', RATE_LIMIT: 'Too many actions in a row. Wait a moment.',
    },
};

// lo PROPIO se puede consultar hasta un año de una vez (Análisis › Año); lo demás sigue con su tope de siempre
const VIEW_DAYS = 366;

module.exports = function registerEndChecadorPersonalRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endChecadorPersonal: store, jobs, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword, face } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120); // cada checada (la cola sin internet manda de a una)
    const exportLimiter = limiter(60 * 60 * 1000, 10);
    const readLimiter = limiter(60 * 1000, 240);
    const langOf = (req) => (/^en/i.test(String((req.query && req.query.lang) || (req.body && req.body.lang) || '')) ? 'en' : 'es');
    const bad = (req, res, code, status = 400, extra = {}) => res.status(status).json({ code, message: (MESSAGES[langOf(req)] || MESSAGES.es)[code] || (MESSAGES[langOf(req)] || MESSAGES.es).BAD_INPUT, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name].slice(0, 80) : '');
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    // El servicio lo abre su prueba o su contrato (endUmbralServicesDb.js) Y el interruptor global del Checador personal
    const open = (person) => !!(access && store.isEnabled() && access.can(person.id, 'checador'));
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(req, res, 'CHK_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, readLimiter, gate];
    const midWrite = [...read, writeLimiter, gate];
    // La respuesta de una operación de la base: { error, status } → su error con mensaje; si no, lo que haya
    const reply = (req, res, out, okStatus = 200) => { noStore(res); return out && out.error ? bad(req, res, out.error, out.status || 400) : res.status(okStatus).json(out); };

    // Lo que /me le cuenta a la página: si el servicio está abierto para ella y si hay datos guardados (con datos, Cuenta enseña «Mis datos del Checador» aunque el servicio esté apagado)
    const meSummary = (person) => {
        const n = store.dataCounts(person.id);
        const w = jobs ? jobs.dataCounts(person.id) : { total: 0, visits: 0 }; // «Mis trabajos» también son «mis datos del Checador»
        return { on: store.isEnabled(), visible: open(person), hasData: n.total > 0 || w.total > 0, punches: n.punches, places: n.places, jornada: n.jornada, visits: w.visits };
    };

    app.get('/api/public/mi/chkp/state', ...mid, (req, res) => { noStore(res); res.json(store.stateOf(personId(req), { tz: q(req, 'tz') })); });
    app.get('/api/public/mi/chkp/days', ...mid, (req, res) => {
        const from = q(req, 'from'); const to = q(req, 'to');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || Number.isNaN(Date.parse(`${from}T00:00:00Z`)) || Number.isNaN(Date.parse(`${to}T00:00:00Z`))) return bad(req, res, 'BAD_INPUT');
        const span = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
        if (span < 0 || span > VIEW_DAYS) return bad(req, res, 'BAD_INPUT'); // hasta un año: solo es consultar lo propio
        const tz = Number(q(req, 'tz')); const tzv = Number.isInteger(tz) && tz >= -840 && tz <= 840 ? tz : -360;
        const today = new Date(Date.now() + tzv * 60000).toISOString().slice(0, 10);
        noStore(res);
        let start = from;
        if (span > store.MAX_RANGE_DAYS) { const first = store.firstDay(personId(req)); start = !first || first > to ? to : first > from ? first : from; }
        return res.json(store.daysOf(personId(req), start, to, today, Date.now(), { punches: true }));
    });
    app.get('/api/public/mi/chkp/where', ...mid, (req, res) => {
        const date = q(req, 'date');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return bad(req, res, 'BAD_INPUT');
        noStore(res); return res.json(store.whereFor(personId(req), date));
    });
    app.post('/api/public/mi/chkp/punch', ...midWrite, (req, res) => {
        const out = store.punch(personId(req), req.body);
        if (face && out && !out.error) face.confirm(personId(req), 'chkp_punches', req.body, out, { host: req.hostname }); // con Face ID o huella queda «confirmada»
        return reply(req, res, out);
    });
    app.post('/api/public/mi/chkp/undo', ...midWrite, (req, res) => reply(req, res, store.undo(personId(req), idOf((req.body || {}).punchId))));
    app.post('/api/public/mi/chkp/consent', ...midWrite, (req, res) => {
        const accept = (req.body || {}).accept;
        if (typeof accept !== 'boolean') return bad(req, res, 'BAD_INPUT');
        return reply(req, res, { ok: true, consent: !!store.setConsent(personId(req), accept) });
    });

    // ---- su jornada ----
    app.get('/api/public/mi/chkp/jornada', ...mid, (req, res) => { noStore(res); res.json({ jornada: store.jornadaOf(personId(req)) }); });
    app.put('/api/public/mi/chkp/jornada', ...midWrite, (req, res) => {
        const r = store.readJornada(req.body);
        if (r.error) return bad(req, res, r.error);
        return reply(req, res, { jornada: store.saveJornada(personId(req), r.minutes) });
    });

    // ---- la jornada que pone para sus otros registros (Equipo, Empleos, Trabajos) ----
    app.get('/api/public/mi/chkp/jornadas', ...mid, (req, res) => {
        const from = q(req, 'from'); const to = q(req, 'to');
        if ((from || to) && !(PLAN.isDate(from) && PLAN.isDate(to) && from <= to && PLAN.addDays(from, VIEW_DAYS) >= to)) return bad(req, res, 'BAD_INPUT');
        noStore(res); return res.json({ kinds: store.kindsOf(personId(req), from ? { from, to } : null) });
    });
    app.put('/api/public/mi/chkp/jornadas/:kind(team|biz|jobs)', ...midWrite, (req, res) => {
        const r = store.readJornada(req.body);
        if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.saveKind(personId(req), req.params.kind, r.minutes));
    });

    // ---- «Mi jornada» por periodos: una por registro ----
    const todayOf = (raw) => { const tz = Number(raw); const tzv = Number.isInteger(tz) && tz >= -840 && tz <= 840 ? tz : -360; return new Date(Date.now() + tzv * 60000).toISOString().slice(0, 10); };
    app.get('/api/public/mi/chkp/plan/:kind(personal|team|biz|jobs)', ...mid, (req, res) => reply(req, res, store.planFor(personId(req), req.params.kind, todayOf(q(req, 'tz')))));
    app.put('/api/public/mi/chkp/plan/:kind(personal|team|biz|jobs)', ...midWrite, (req, res) => {
        const today = todayOf((req.body || {}).tz);
        const r = PLAN.readPlan(req.body, today);
        if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.savePlan(personId(req), req.params.kind, r, today));
    });

    // ---- «Tu año»: ver el año con sus días marcados y marcar uno o varios días seguidos ----
    app.get('/api/public/mi/chkp/year', ...mid, (req, res) => {
        const today = todayOf(q(req, 'tz')); const year = Number(q(req, 'y')); const kind = q(req, 'kind') || 'personal';
        if (!PLAN.KINDS.includes(kind) || !Number.isInteger(year) || Math.abs(year - Number(today.slice(0, 4))) > 1) return bad(req, res, 'BAD_INPUT');
        noStore(res); return res.json(store.yearView(personId(req), year, kind, today));
    });
    app.put('/api/public/mi/chkp/year', ...midWrite, (req, res) => {
        const b = req.body || {};
        return reply(req, res, store.setMarks(personId(req), b.from, b.to, typeof b.mark === 'string' ? b.mark : null, todayOf(b.tz)));
    });

    // ---- las opciones de Mi jornada (pasos 2 y 4): todo apagado de fábrica; los avisos de olvido solo funcionan si SGN dejó prendido su interruptor general ----
    const prefsBody = (id) => ({ prefs: store.prefsOf(id), remindersOn: store.remindersOn(), options: store.PREF_OPTIONS, graceMin: store.ENTRY_GRACE_MIN });
    app.get('/api/public/mi/chkp/prefs', ...mid, (req, res) => { noStore(res); res.json(prefsBody(personId(req))); });
    app.put('/api/public/mi/chkp/prefs', ...midWrite, (req, res) => {
        const id = personId(req); const r = store.readPrefs(req.body, store.prefsOf(id));
        if (r.error) return bad(req, res, r.error);
        store.savePrefs(id, r.prefs);
        return reply(req, res, prefsBody(id));
    });

    // ---- «Corregir una checada» (paso 4): se AGREGA la hora real de la entrada o la salida que se olvidó; queda marcada «Corregida por ti» y con su motivo ----
    app.get('/api/public/mi/chkp/fixes', ...mid, (req, res) => { noStore(res); res.json(store.fixCandidates(personId(req), q(req, 'tz'))); });
    app.post('/api/public/mi/chkp/fixes', ...midWrite, (req, res) => reply(req, res, store.fixPunch(personId(req), req.body), 201));
    app.delete('/api/public/mi/chkp/fixes/:id(\\d+)', ...midWrite, (req, res) => reply(req, res, store.removeFix(personId(req), idOf(req.params.id), (req.body || {}).tz)));

    // ---- «Agregar tiempo extra»: un bloque desde–hasta que ya trabajó y no checó; queda «Agregado por ti» y se puede quitar ----
    app.get('/api/public/mi/chkp/extra', ...mid, (req, res) => { noStore(res); res.json(store.extraInfo(personId(req), q(req, 'tz'))); });
    app.post('/api/public/mi/chkp/extra', ...midWrite, (req, res) => reply(req, res, store.addExtra(personId(req), req.body), 201));
    app.delete('/api/public/mi/chkp/extra/:id(\\d+)', ...midWrite, (req, res) => reply(req, res, store.removeExtra(personId(req), idOf(req.params.id), (req.body || {}).tz)));

    // ---- sus lugares ----
    app.get('/api/public/mi/chkp/places', ...mid, (req, res) => { noStore(res); res.json({ places: store.placesOf(personId(req)), max: store.MAX_PLACES }); });
    app.post('/api/public/mi/chkp/places', ...midWrite, (req, res) => {
        const r = store.readPlace(req.body);
        if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.createPlace(personId(req), r.fields), 201);
    });
    app.put('/api/public/mi/chkp/places/:id(\\d+)', ...midWrite, (req, res) => {
        const r = store.readPlace(req.body, { partial: true });
        if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.updatePlace(personId(req), idOf(req.params.id), r.fields));
    });
    app.delete('/api/public/mi/chkp/places/:id(\\d+)', ...midWrite, (req, res) => reply(req, res, store.deletePlace(personId(req), idOf(req.params.id))));

    // ---- descargar mis datos (texto para leer en cualquier aparato). SIN la puerta del servicio: es SU dato, se puede SIEMPRE con sesión ----
    app.get('/api/public/mi/chkp/export', ...read, exportLimiter, (req, res) => {
        const en = langOf(req) === 'en';
        const all = store.exportAll(personId(req));
        const DAYS = en ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] : ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
        const KIND = en ? { in: 'Clock in', out: 'Clock out', break_start: 'Break', break_end: 'Back from break', open: 'Opened the app' } : { in: 'Entrada', out: 'Salida', break_start: 'Descanso', break_end: 'Regreso del descanso', open: 'Abrió la app' };
        const hm = (m) => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
        const L = en
            ? { head: 'My personal time clock data', note: 'This is your personal account: it is not a payroll and does not replace your contract.', jor: 'My schedule', rest: 'rest', places: 'My places', none: '(nothing)', punches: 'My punches', consent: 'Location notice accepted', no: 'no', loc: 'location', inside: 'inside', outside: 'outside', noLoc: 'no location', radius: 'radius', opts: 'My options', fixes: 'My corrections', entry: 'My start time', on: 'on', off: 'off', extra: 'Alert over {h} h of overtime a week', rest: 'Rest reminder after {h} h in a row', forget: 'Ask me if I forget to clock (after {h} h open)', corrected: 'corrected by you', removed: 'removed', reasons: { forgot: 'I forgot', nosignal: 'I had no signal', other: 'Other' } }
            : { head: 'Mis datos del Checador personal', note: 'Es tu cuenta personal: no es una nómina ni sustituye a tu contrato.', jor: 'Mi jornada', rest: 'descanso', places: 'Mis lugares', none: '(nada)', punches: 'Mis checadas', consent: 'Aviso de ubicación aceptado', no: 'no', loc: 'ubicación', inside: 'dentro', outside: 'fuera', noLoc: 'sin ubicación', radius: 'radio', opts: 'Mis opciones', fixes: 'Mis correcciones', entry: 'Mi hora de entrada', on: 'prendido', off: 'apagado', extra: 'Avisar si paso de {h} h extra a la semana', rest: 'Recordar descansar tras {h} h seguidas', forget: 'Preguntarme si se me olvida checar (tras {h} h abierto)', corrected: 'corregida por ti', removed: 'quitada', reasons: { forgot: 'Se me olvidó', nosignal: 'No tuve señal', other: 'Otro' } };
        const jor = all.jornada.minutes.map((m, i) => `· ${DAYS[i]}: ${m ? hm(m) : L.rest}`).join('\n');
        // «Mi jornada» por periodos, en palabras
        const clock = (v) => `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
        const PER = en ? { week: 'by week', fortnight: 'every two weeks', half: 'by half month', month: 'by month' } : { week: 'por semana', fortnight: 'por catorcena', half: 'por quincena', month: 'por mes' };
        const REG = en ? { personal: 'Personal', team: 'Team', biz: 'Jobs', jobs: 'Gigs' } : { personal: 'Personal', team: 'Equipo', biz: 'Empleos', jobs: 'Trabajos' };
        const hoursText = (h) => `${clock(h.in)}–${clock(h.out)}${h.meal === 'none' ? '' : h.meal === 'fixed' ? `, ${en ? 'meal' : 'comida'} ${clock(h.from)}–${clock(h.to)}` : `, ${en ? 'meal' : 'comida'} ${h.len} min ${en ? 'between' : 'entre'} ${clock(h.from)} ${en ? 'and' : 'y'} ${clock(h.to)}`}`;
        const dayName = (p, k) => (p === 'week' ? DAYS[Number(k)] : p === 'fortnight' ? `${DAYS[Number(k) % 7]} ${en ? 'week' : 'semana'} ${Number(k) < 7 ? 1 : 2}` : k);
        const daysText = (p, days) => Object.entries(days).map(([k, v]) => `${dayName(p, k)}${v ? ` (${hoursText(v)})` : ''}`).join(', ');
        const plans = all.plans.map((p) => [`· ${REG[p.kind]} ${PER[p.period]}: ${hoursText(p.hours)}`, ...(p.period === 'week' || p.period === 'fortnight' ? [`  ${daysText(p.period, p.days)}`] : Object.keys(p.periods).sort().map((s) => `  ${s}: ${daysText(p.period, p.periods[s])}`))].join('\n')).join('\n');
        const places = all.places.length ? all.places.map((p) => `· ${p.name} (${L.radius} ${p.radiusM} m)${p.readable ? ` ${p.lat}, ${p.lng}` : ''}${p.address ? ` · ${p.address}` : ''}`).join('\n') : `  ${L.none}`;
        const fixedIds = new Set(all.punches.filter((p) => p.flags.includes('fixed')).map((p) => p.id));
        const kindText = (p) => (p.meal && p.kind === 'break_start' ? (en ? 'Meal' : 'Salida a comer') : p.meal && p.kind === 'break_end' ? (en ? 'Back from the meal' : 'Regreso de comer') : KIND[p.kind] || p.kind);
        const added = (p) => (p.flags.includes('extra') ? ` — ${en ? 'overtime you added' : 'tiempo extra que agregaste'}${p.note ? `: “${p.note}”` : ''}` : '');
        const early = (p) => (p.earlyMin > 0 ? ` — ${en ? 'left early by' : 'salida antes de tiempo, faltaron'} ${hm(p.earlyMin)}${p.note ? `: “${p.note}”` : ''}` : '');
        const lines = all.punches.length ? all.punches.map((p) => `· ${p.localDate} ${p.time} ${kindText(p)} ${p.flags.includes('extra') ? '' : `— ${p.inside === true ? L.inside : p.inside === false ? L.outside : L.noLoc}`}${p.geo ? ` (${L.loc}: ${p.geo.lat}, ${p.geo.lng})` : ''}${fixedIds.has(p.id) ? ` — ${L.corrected}` : ''}${added(p)}${early(p)}${p.flags.includes('face') ? ` — ${en ? 'confirmed with Face ID or fingerprint' : 'confirmada con Face ID o huella'}` : ''}`).join('\n') : `  ${L.none}`;
        const pf = all.prefs; const oo = (v) => (v ? L.on : L.off);
        const hhmmOf = (v) => (v === null ? L.none : `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`);
        const opts = pf.custom ? [`· ${L.entry}: ${hhmmOf(pf.entryMin)}`, `· ${en ? 'My end time' : 'Mi hora de salida'}: ${hhmmOf(pf.exitMin)}`, `· ${L.extra.replace('{h}', pf.extraLimitH)}: ${oo(pf.extraOn)}`, `· ${L.rest.replace('{h}', pf.restAfterH)}: ${oo(pf.restOn)}`, `· ${L.forget.replace('{h}', pf.forgetAfterH)}: ${oo(pf.forgetOn)}`].join('\n') : `  ${L.none}`;
        const fixes = all.fixes.length ? all.fixes.map((f) => `· ${f.date} ${f.time} ${KIND[f.kind] || f.kind} — ${(L.reasons[f.reason] || f.reason)}${f.note ? `: ${f.note}` : ''}${f.removed ? ` (${L.removed})` : ''}`).join('\n') : `  ${L.none}`;
        const MARK = en ? { work: 'Work', rest: 'Rest', obl: 'Official holiday', fes: 'Holiday', asu: 'Day off given', vac: 'Vacation', inc: 'Sick leave', per: 'Permission' }
            : { work: 'Trabajo', rest: 'Descanso', obl: 'Descanso obligatorio', fes: 'Festivo', asu: 'Asueto', vac: 'Vacaciones', inc: 'Incapacidad', per: 'Permiso' };
        const marks = all.marks.length ? all.marks.map(([d, m]) => `· ${d}: ${MARK[m] || m}`).join('\n') : `  ${L.none}`;
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${en ? 'my-time-clock' : 'mi-checador'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(`${L.head}\n${L.note}\n\n${L.consent}: ${all.consent ? all.consent.at.slice(0, 10) : L.no}\n${face ? face.keysOf(personId(req)).map((k) => `${en ? 'Face ID or fingerprint to clock: on since' : 'Face ID o huella para checar: activado el'} ${k.created_at.slice(0, 10)}\n`).join('') : ''}\n${L.jor}\n${plans || (all.jornada.defined ? jor : `  ${L.none}`)}\n\n${en ? 'Days I marked in my year' : 'Días que marqué en mi año'}\n${marks}\n\n${L.places}\n${places}\n\n${L.punches}\n${lines}\n\n${L.fixes}\n${fixes}\n\n${L.opts}\n${opts}\n${jobs ? `\n${jobs.exportText(personId(req), en)}` : ''}`);
    });

    // ---- borrar TODOS mis datos del Checador personal. Pide el PIN. Se permite SIEMPRE con sesión. ----
    app.delete('/api/public/mi/chkp/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) return bad(req, res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(req, res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(req, res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(req, res, 'BAD_CREDENTIALS', 401);
        }
        const out = store.eraseAll(person.id);
        if (jobs) jobs.forgetPerson(person.id);
        if (face) face.forgetPerson(person.id);
        return res.json({ ok: true, punches: out.punches, places: out.places });
    });

    return { meSummary, open };
};
module.exports.MESSAGES = MESSAGES;
