'use strict';
// ---------------------------------------------------------------------------
// CHECADOR «MI EQUIPO» (App 2) · las rutas de la PERSONA (/api/public/mi/chkt/*), con su sesión de persona (Bearer, sin cookies). endPersonsRoutes.js las registra con UNA llamada. Las reglas y las tablas están en endChecadorTeamDb.js.
//
//   Quién puede qué (todo se decide aquí, en el servidor):
//   · DUEÑO (administra un grupo): el interruptor global chk_team_enabled Y el servicio «checador» abierto para él (mes de prueba o contrato, endUmbralServicesDb.js). Sin eso => 403 CHKT_OFF.
//   · INTEGRANTE: el interruptor global Y ser integrante ACTIVO de ese grupo. El servicio lo paga el dueño; el integrante checa gratis. Si el dueño ya no tiene el servicio, el grupo queda EN PAUSA (403 CHKT_PAUSED al checar;
//     su historial, «lo que ve el dueño» y salirse SIEMPRE se pueden).
//   · IDOR: todo se filtra por la persona de la sesión. Un grupo, integrante, lugar o invitación que no es suyo contesta 404, igual que uno que no existe. Un integrante NO tiene ruta alguna para ver a otros integrantes,
//     y un dueño no tiene ninguna para ver el Checador personal ni los otros grupos de nadie.
//   · La ubicación va cifrada con CHECADOR_ENC_KEY (sin llave buena: 503) y solo se guarda al CHECAR.
//   · Las ÚNICAS rutas que sirven sin la puerta del servicio: descargar («Descargar mis datos»), borrar (con su PIN) y SALIRSE de un grupo.
//
//   DUEÑO
//   GET    /api/public/mi/chkt/groups                                    → { owned, member, owner, max }   (sus grupos y en los que es integrante)
//   POST   /api/public/mi/chkt/groups { name, tolMin? }                  · GET /groups/:gid (todo el grupo) · PUT /groups/:gid { name?, tolMin? } · DELETE /groups/:gid
//   PUT    /api/public/mi/chkt/groups/:gid/schedule { days:[7 × {startMin, minutes}] }
//   POST   /api/public/mi/chkt/groups/:gid/places · PUT /places/:id · DELETE /places/:id
//   POST   /api/public/mi/chkt/groups/:gid/invites { label } → { code }  (el código se ve UNA vez) · DELETE /invites/:id
//   PUT    /api/public/mi/chkt/groups/:gid/members/:mid { label } · DELETE /members/:mid
//   GET    /api/public/mi/chkt/groups/:gid/today?tz= · /report?from=&to=&tz= · /report.csv?from=&to=&tz=&lang= · /members/:mid/days?from=&to=&tz= · /members/:mid/where?date=
//   GET    /api/public/mi/chkt/groups/:gid/summary?from=&to=&tz=[&pfrom=&pto=] · /summary.csv?…&lang=   (resúmenes con «cumplimiento del horario» y el tramo equivalente del periodo anterior; el /report y su CSV NO cambian)
//   INTEGRANTE
//   POST   /api/public/mi/chkt/join/preview { code } → lo que va a aceptar · POST /api/public/mi/chkt/join { code, accept:true }
//   GET    /api/public/mi/chkt/g/:gid/state|days|where|rules|visible      · POST /g/:gid/punch|undo|consent|leave
//   TODOS
//   GET    /api/public/mi/chkt/export?lang=  · DELETE /api/public/mi/chkt/data { pin }
//   FOTO AL CHECAR (endChecadorPhotoDb.js; apagada de fábrica: sin el interruptor de SGN todo lo que acepta o entrega fotos contesta 403 CHKT_PHOTO_OFF; retirar el permiso siempre se puede)
//   DUEÑO       PUT  /groups/:gid/photo { on } · GET /groups/:gid/faces?tz= · GET /groups/:gid/faces/:pid (la foto) · GET /groups/:gid/members/:mid/face (su foto) · POST /groups/:gid/faces/:pid/review { review:'ok'|'no' }
//   INTEGRANTE  GET|PUT|DELETE /g/:gid/face · POST /g/:gid/punch/:pid/photo { img }
// ---------------------------------------------------------------------------
const PERSONAL = require('./endChecadorPersonalRoutes').MESSAGES;

const MESSAGES = {
    es: {
        ...PERSONAL.es, CHKT_OFF: 'El Checador de equipo no está disponible ahora.', CHKT_PAUSED: 'Este grupo está en pausa: quien lo administra ya no tiene el servicio. Puedes ver tu historial o salirte.',
        CHKT_NOT_FOUND: 'No lo encontramos.', CHKT_NAME: 'Escribe un nombre para el grupo.', CHKT_TOL: 'La tolerancia debe ser de 0 a 60 minutos.', CHKT_GROUP_LIMIT: 'Ya tienes 3 grupos. Borra uno para crear otro.', CHKT_GROUP_DUP: 'Ya tienes un grupo con ese nombre.',
        CHKT_SCHEDULE: 'El horario no es válido: cada día va de 0 a 16 horas, de 5 en 5 minutos, y la hora de entrada también de 5 en 5.', CHKT_PLACE_NAME: 'Escribe un nombre para el lugar.', CHKT_PLACE_RADIUS: 'El radio debe ser de 20 a 2000 metros.',
        CHKT_PLACE_GEO: 'La ubicación del lugar no es válida.', CHKT_PLACE_LIMIT: 'El grupo ya tiene 20 lugares. Quita uno para agregar otro.', CHKT_PLACE_DUP: 'Ya hay un lugar con ese nombre en el grupo.', CHKT_LABEL: 'Escribe el nombre de la persona (hasta 40 letras).',
        CHKT_MEMBER_LIMIT: 'El grupo ya tiene el máximo de 50 personas entre integrantes e invitaciones pendientes.', CHKT_CODE_INVALID: 'Ese código no sirve: está mal escrito, ya se usó, venció o lo anularon.', CHKT_OWN_GROUP: 'Este grupo es tuyo: no puedes unirte como integrante.',
        CHKT_ALREADY_MEMBER: 'Ya eres integrante de ese grupo.', CHKT_MEMBERSHIP_LIMIT: 'Ya estás en 10 grupos. Sal de uno para unirte a otro.', CHKT_CONSENT: 'Para unirte tienes que aceptar lo que se va a ver.', CHKT_RANGE: 'Ese periodo no es válido (hasta 62 días).',
        CHK_X_DATE: 'Elige un día de los últimos 7.', CHK_X_TIME: 'Escribe de qué hora a qué hora (de 15 minutos a 12 horas).', CHK_X_FUTURE: 'Ese rato todavía no pasa.', CHK_X_NOTE: 'Escribe qué hiciste: se necesita para autorizarlo.',
        CHK_X_OVERLAP: 'Ese horario se encima con lo que ya checaste o ya pediste.', CHK_X_TOO_MANY: 'Ya tienes muchas solicitudes pendientes.', CHK_X_DECIDED: 'Ese tiempo extra ya fue decidido.',
        CHK_CAL_DATES: 'Revisa las fechas: hasta 62 días, del año pasado, este o el que sigue.', CHK_CAL_MARK: 'Esa marca no vale aquí.',
        CHKT_PHOTO_OFF: 'La foto al checar no está disponible ahora.', CHKT_PHOTO_BAD: 'Esa foto no se pudo usar. Intenta tomarla otra vez.', CHKT_PHOTO_CONSENT: 'Primero tienes que aceptar la foto al checar.', CHKT_PHOTO_LATE: 'Esa checada ya no admite foto.',
    },
    en: {
        ...PERSONAL.en, CHKT_OFF: 'The team time clock is not available right now.', CHKT_PAUSED: 'This group is paused: the person who runs it no longer has the service. You can see your history or leave.',
        CHKT_NOT_FOUND: 'We could not find it.', CHKT_NAME: 'Write a name for the group.', CHKT_TOL: 'The tolerance must be 0 to 60 minutes.', CHKT_GROUP_LIMIT: 'You already have 3 groups. Delete one to create another.', CHKT_GROUP_DUP: 'You already have a group with that name.',
        CHKT_SCHEDULE: 'The schedule is not valid: each day goes from 0 to 16 hours, in 5-minute steps, and the start time too.', CHKT_PLACE_NAME: 'Write a name for the place.', CHKT_PLACE_RADIUS: 'The radius must be 20 to 2000 meters.',
        CHKT_PLACE_GEO: 'The location of the place is not valid.', CHKT_PLACE_LIMIT: 'The group already has 20 places. Remove one to add another.', CHKT_PLACE_DUP: 'There is already a place with that name in the group.', CHKT_LABEL: 'Write the name of the person (up to 40 letters).',
        CHKT_MEMBER_LIMIT: 'The group already has the maximum of 50 people between members and pending invitations.', CHKT_CODE_INVALID: 'That code does not work: it is misspelled, already used, expired or cancelled.', CHKT_OWN_GROUP: 'This group is yours: you cannot join as a member.',
        CHKT_ALREADY_MEMBER: 'You are already a member of that group.', CHKT_MEMBERSHIP_LIMIT: 'You are already in 10 groups. Leave one to join another.', CHKT_CONSENT: 'To join you have to accept what will be seen.', CHKT_RANGE: 'That period is not valid (up to 62 days).',
        CHK_X_DATE: 'Choose a day within the last 7.', CHK_X_TIME: 'Write from what time to what time (15 minutes to 12 hours).', CHK_X_FUTURE: 'That time has not happened yet.', CHK_X_NOTE: 'Write what you did: it is needed to approve it.',
        CHK_X_OVERLAP: 'That time overlaps what you already clocked or asked for.', CHK_X_TOO_MANY: 'You already have many pending requests.', CHK_X_DECIDED: 'That overtime was already decided.',
        CHK_CAL_DATES: 'Check the dates: up to 62 days, from last year, this one or the next.', CHK_CAL_MARK: 'That mark is not valid here.',
        CHKT_PHOTO_OFF: 'The photo when clocking is not available right now.', CHKT_PHOTO_BAD: 'That photo could not be used. Try taking it again.', CHKT_PHOTO_CONSENT: 'First you have to accept the photo when clocking.', CHKT_PHOTO_LATE: 'That punch no longer accepts a photo.',
    },
};

// lo PROPIO se puede consultar hasta un año de una vez (Análisis › Año); lo demás sigue con su tope de siempre
const VIEW_DAYS = 366;

module.exports = function registerEndChecadorTeamRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endChecadorTeam: store, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword, face } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const punchLimiter = limiter(60 * 1000, 120);
    const editLimiter = limiter(60 * 1000, 60);
    const readLimiter = limiter(60 * 1000, 240);
    const codeLimiter = limiter(15 * 60 * 1000, 20); // adivinar códigos: 20 intentos por persona cada 15 minutos
    const inviteLimiter = limiter(60 * 60 * 1000, 60);
    const exportLimiter = limiter(60 * 60 * 1000, 10);
    const langOf = (req) => (/^en/i.test(String((req.query && req.query.lang) || (req.body && req.body.lang) || '')) ? 'en' : 'es');
    const bad = (req, res, code, status = 400, extra = {}) => res.status(status).json({ code, message: (MESSAGES[langOf(req)] || MESSAGES.es)[code] || (MESSAGES[langOf(req)] || MESSAGES.es).BAD_INPUT, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name].slice(0, 80) : '');
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const read = [pageLimiter, secure, withPerson];
    const reply = (req, res, out, okStatus = 200) => { noStore(res); return out && out.error ? bad(req, res, out.error, out.status || 400) : res.status(okStatus).json(out); };
    const hasService = (pid) => !!(access && access.can(pid, 'checador'));
    // DUEÑO: el interruptor global + su servicio abierto
    const ownerOpen = (person) => !!(store.isEnabled() && hasService(person.id));
    const ownerGate = (req, res, next) => (ownerOpen(req.mi.person) ? next() : bad(req, res, 'CHKT_OFF', 403));
    const gateOn = (req, res, next) => (store.isEnabled() ? next() : bad(req, res, 'CHKT_OFF', 403));
    const owner = [...read, readLimiter, ownerGate];
    const ownerWrite = [...read, editLimiter, ownerGate];
    const dateOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
    const rangeOf = (req, max = store.MAX_RANGE_DAYS) => {
        const from = q(req, 'from'); const to = q(req, 'to');
        if (!dateOk(from) || !dateOk(to)) return null;
        const span = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
        return span < 0 || span > max ? { error: 'CHKT_RANGE' } : { from, to };
    };

    // INTEGRANTE: la fila ACTIVA de esa persona en ese grupo (o 404 igual que si no existe) y, para checar, que el dueño tenga el servicio
    const memberCtx = (req, res, { needOn = true, needService = false } = {}) => {
        const m = store.activeMemberOf(personId(req), idOf(req.params.gid));
        if (!m) { bad(req, res, 'CHKT_NOT_FOUND', 404); return null; }
        if (needOn && !store.isEnabled()) { bad(req, res, 'CHKT_OFF', 403); return null; }
        if (needService) { const g = store.groupRow(m.group_id); if (!g || !hasService(g.owner_person_id)) { bad(req, res, 'CHKT_PAUSED', 403); return null; } }
        return m;
    };

    // Lo que /me le cuenta a la página: solo conteos y nombres de SUS grupos (nunca una hora, una persona ni una ubicación)
    const meSummary = (person) => {
        const n = store.dataCounts(person.id);
        const member = store.membershipsOf(person.id).map((r) => { const g = store.groupRow(r.groupId); return { id: r.groupId, name: r.name, paused: !g || !hasService(g.owner_person_id) }; });
        return { on: store.isEnabled(), owner: ownerOpen(person), owned: n.groups, member, hasData: n.total > 0, punches: n.punches, ...(store.photos.available() ? { photo: true } : {}) };
    };

    // ---- grupos ----
    app.get('/api/public/mi/chkt/groups', ...read, readLimiter, gateOn, (req, res) => {
        noStore(res);
        const person = req.mi.person; const own = ownerOpen(person);
        const member = store.membershipsOf(person.id).map((r) => { const g = store.groupRow(r.groupId); return { id: r.groupId, name: r.name, paused: !g || !hasService(g.owner_person_id) }; });
        res.json({ owner: own, owned: own ? store.ownedOf(person.id) : [], member, max: store.MAX_GROUPS });
    });
    app.post('/api/public/mi/chkt/groups', ...ownerWrite, (req, res) => {
        const r = store.readGroup(req.body); if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.createGroup(personId(req), r.fields), 201);
    });
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)', ...owner, (req, res) => reply(req, res, store.ownerConfig(personId(req), idOf(req.params.gid))));
    app.put('/api/public/mi/chkt/groups/:gid(\\d+)', ...ownerWrite, (req, res) => {
        const r = store.readGroup(req.body, { partial: true }); if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.updateGroup(personId(req), idOf(req.params.gid), r.fields));
    });
    // «Autorizar» (o no) una salida antes de tiempo de su grupo
    app.post('/api/public/mi/chkt/groups/:gid(\\d+)/punches/:pid(\\d+)/auth', ...ownerWrite, (req, res) => {
        const yes = (req.body || {}).yes; if (typeof yes !== 'boolean') return bad(req, res, 'BAD_INPUT');
        return reply(req, res, store.decide(personId(req), idOf(req.params.gid), idOf(req.params.pid), yes));
    });
    // «Autorizar» (o no) un tiempo extra que no se checó
    app.post('/api/public/mi/chkt/groups/:gid(\\d+)/extra/:xid(\\d+)/decide', ...ownerWrite, (req, res) => {
        const yes = (req.body || {}).yes; if (typeof yes !== 'boolean') return bad(req, res, 'BAD_INPUT');
        return reply(req, res, store.decideExtra(personId(req), idOf(req.params.gid), idOf(req.params.xid), yes));
    });
    // «El año» del grupo: qué es cada día, para todos o para una persona
    const todayOf = (raw) => { const tz = Number(raw); const tzv = Number.isInteger(tz) && tz >= -840 && tz <= 840 ? tz : -360; return new Date(Date.now() + tzv * 60000).toISOString().slice(0, 10); };
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/year', ...owner, (req, res) => reply(req, res, store.calendarOf(personId(req), idOf(req.params.gid), idOf(q(req, 'member') || '0'), q(req, 'y'), todayOf(q(req, 'tz')))));
    app.put('/api/public/mi/chkt/groups/:gid(\\d+)/year', ...ownerWrite, (req, res) => reply(req, res, store.setCalendar(personId(req), idOf(req.params.gid), req.body, todayOf((req.body || {}).tz))));
    app.delete('/api/public/mi/chkt/groups/:gid(\\d+)', ...ownerWrite, (req, res) => reply(req, res, store.deleteGroup(personId(req), idOf(req.params.gid))));
    app.put('/api/public/mi/chkt/groups/:gid(\\d+)/schedule', ...ownerWrite, (req, res) => {
        const r = store.readSchedule(req.body); if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.saveSchedule(personId(req), idOf(req.params.gid), r.minutes, r.starts));
    });

    // ---- lugares del grupo ----
    app.post('/api/public/mi/chkt/groups/:gid(\\d+)/places', ...ownerWrite, (req, res) => {
        const r = store.readPlace(req.body); if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.createPlace(personId(req), idOf(req.params.gid), r.fields), 201);
    });
    app.put('/api/public/mi/chkt/groups/:gid(\\d+)/places/:id(\\d+)', ...ownerWrite, (req, res) => {
        const r = store.readPlace(req.body, { partial: true }); if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.updatePlace(personId(req), idOf(req.params.gid), idOf(req.params.id), r.fields));
    });
    app.delete('/api/public/mi/chkt/groups/:gid(\\d+)/places/:id(\\d+)', ...ownerWrite, (req, res) => reply(req, res, store.deletePlace(personId(req), idOf(req.params.gid), idOf(req.params.id))));

    // ---- invitaciones e integrantes ----
    app.post('/api/public/mi/chkt/groups/:gid(\\d+)/invites', ...ownerWrite, inviteLimiter, (req, res) => reply(req, res, store.createInvite(personId(req), idOf(req.params.gid), (req.body || {}).label), 201));
    app.delete('/api/public/mi/chkt/groups/:gid(\\d+)/invites/:id(\\d+)', ...ownerWrite, (req, res) => reply(req, res, store.revokeInvite(personId(req), idOf(req.params.gid), idOf(req.params.id))));
    app.put('/api/public/mi/chkt/groups/:gid(\\d+)/members/:mid(\\d+)', ...ownerWrite, (req, res) => reply(req, res, store.relabel(personId(req), idOf(req.params.gid), idOf(req.params.mid), (req.body || {}).label)));
    app.delete('/api/public/mi/chkt/groups/:gid(\\d+)/members/:mid(\\d+)', ...ownerWrite, (req, res) => reply(req, res, store.removeMember(personId(req), idOf(req.params.gid), idOf(req.params.mid))));

    // ---- lo que ve el dueño ----
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/today', ...owner, (req, res) => reply(req, res, store.todayBoard(personId(req), idOf(req.params.gid), q(req, 'tz'))));
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/report', ...owner, (req, res) => {
        const r = rangeOf(req); if (!r) return bad(req, res, 'BAD_INPUT'); if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.report(personId(req), idOf(req.params.gid), r.from, r.to, q(req, 'tz')));
    });
    // El CSV de horas (para el contador o para sacar la quincena). Las celdas que empiezan con = + - @ se marcan para que Excel no las tome por fórmula.
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/report.csv', ...owner, exportLimiter, (req, res) => {
        const r = rangeOf(req); if (!r) return bad(req, res, 'BAD_INPUT'); if (r.error) return bad(req, res, r.error);
        const out = store.report(personId(req), idOf(req.params.gid), r.from, r.to, q(req, 'tz'));
        if (out.error) return bad(req, res, out.error, out.status || 400);
        const en = langOf(req) === 'en';
        const H = en ? ['Person', 'Status', 'Hours worked', 'Scheduled hours', 'Overtime per day (h)', 'Overtime of the week (h)', 'Days worked', 'Late arrivals', 'Absences', 'Punches outside the place']
            : ['Persona', 'Estado', 'Horas trabajadas', 'Horas de horario', 'Extra por día (h)', 'Extra de la semana (h)', 'Días trabajados', 'Retardos', 'Faltas', 'Checadas fuera del lugar'];
        const ST = en ? { active: 'Active', left: 'Left', removed: 'Removed' } : { active: 'Activo', left: 'Salió', removed: 'Quitado' };
        const gone = en ? 'Person who left' : 'Persona que salió';
        const h = (m) => (Math.round((m / 60) * 100) / 100).toFixed(2);
        const cell = (v) => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
        const rows = out.members.map((m) => [m.anonymized || !m.label ? gone : m.label, ST[m.state] || m.state, h(m.workedMin), h(m.targetMin), h(m.extraDayMin), h(m.extraWeekMin), m.daysWorked, m.lateCount, m.absentCount, m.outsideCount]);
        const total = [en ? 'TOTAL' : 'TOTAL', '', h(out.total.workedMin), '', h(out.total.extraDayMin), h(out.total.extraWeekMin), '', out.total.lateCount, out.total.absentCount, ''];
        const csv = `\uFEFF${[H, ...rows, total].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${en ? 'team-hours' : 'horas-equipo'}-${r.from}-${r.to}.csv"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(csv);
    });
    // Resúmenes del equipo (paso 5): lo mismo que /report + «cumplimiento del horario» (neutro, alfabético) y, con pfrom/pto, el tramo equivalente del periodo anterior. Solo lectura; solo quien administra ese grupo.
    const prevOf = (req) => {
        const pf = q(req, 'pfrom'); const pt = q(req, 'pto');
        if (!pf && !pt) return { prev: null };
        if (!dateOk(pf) || !dateOk(pt)) return null;
        const span = Math.round((Date.parse(`${pt}T00:00:00Z`) - Date.parse(`${pf}T00:00:00Z`)) / 86400000);
        return span < 0 || span > store.MAX_RANGE_DAYS ? { error: 'CHKT_RANGE' } : { prev: { from: pf, to: pt } };
    };
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/summary', ...owner, (req, res) => {
        const r = rangeOf(req, VIEW_DAYS); if (!r) return bad(req, res, 'BAD_INPUT'); if (r.error) return bad(req, res, r.error);
        const p = prevOf(req); if (!p) return bad(req, res, 'BAD_INPUT'); if (p.error) return bad(req, res, p.error);
        return reply(req, res, store.summary(personId(req), idOf(req.params.gid), r.from, r.to, q(req, 'tz'), p.prev));
    });
    // El CSV del resumen es un SEGUNDO archivo (el de horas de siempre no cambia): persona, estado, horas, horas de horario a la fecha y cumplimiento (y lo del periodo anterior si se pidió)
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/summary.csv', ...owner, exportLimiter, (req, res) => {
        const r = rangeOf(req); if (!r) return bad(req, res, 'BAD_INPUT'); if (r.error) return bad(req, res, r.error);
        const p = prevOf(req); if (!p) return bad(req, res, 'BAD_INPUT'); if (p.error) return bad(req, res, p.error);
        const out = store.summary(personId(req), idOf(req.params.gid), r.from, r.to, q(req, 'tz'), p.prev);
        if (out.error) return bad(req, res, out.error, out.status || 400);
        const en = langOf(req) === 'en';
        const H = en ? ['Person', 'Status', 'Hours worked', 'Scheduled hours so far', 'Schedule met (%)'] : ['Persona', 'Estado', 'Horas trabajadas', 'Horas de horario a la fecha', 'Cumplimiento del horario (%)'];
        if (out.prev) H.push(...(en ? [`Previous period (${out.prev.from} to ${out.prev.to}): hours worked`, 'Previous period: schedule met (%)'] : [`Periodo anterior (${out.prev.from} a ${out.prev.to}): horas trabajadas`, 'Periodo anterior: cumplimiento (%)']));
        const ST = en ? { active: 'Active', left: 'Left', removed: 'Removed' } : { active: 'Activo', left: 'Salió', removed: 'Quitado' };
        const gone = en ? 'Person who left' : 'Persona que salió';
        const h = (m) => (Math.round((m / 60) * 100) / 100).toFixed(2);
        const pct = (v) => (v === null || v === undefined ? '' : String(v));
        const cell = (v) => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
        const rows = out.members.map((m) => { const row = [m.anonymized || !m.label ? gone : m.label, ST[m.state] || m.state, h(m.workedMin), h(m.scheduledMin), pct(m.compliancePct)]; if (out.prev) row.push(m.prev ? h(m.prev.workedMin) : '', m.prev ? pct(m.prev.compliancePct) : ''); return row; });
        const t = out.total; const total = ['TOTAL', '', h(t.workedMin), h(t.scheduledMin), pct(t.compliancePct)]; if (out.prev) total.push(t.prev ? h(t.prev.workedMin) : '', t.prev ? pct(t.prev.compliancePct) : '');
        const csv = `\uFEFF${[H, ...rows, total].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${en ? 'team-summary' : 'resumen-equipo'}-${r.from}-${r.to}.csv"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(csv);
    });
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/members/:mid(\\d+)/days', ...owner, (req, res) => {
        const r = rangeOf(req); if (!r) return bad(req, res, 'BAD_INPUT'); if (r.error) return bad(req, res, r.error);
        return reply(req, res, store.memberDetail(personId(req), idOf(req.params.gid), idOf(req.params.mid), r.from, r.to, q(req, 'tz')));
    });
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/members/:mid(\\d+)/where', ...owner, (req, res) => {
        const date = q(req, 'date'); if (!dateOk(date)) return bad(req, res, 'BAD_INPUT');
        return reply(req, res, store.memberWhere(personId(req), idOf(req.params.gid), idOf(req.params.mid), date));
    });

    // ---- unirse (el integrante) ----
    app.post('/api/public/mi/chkt/join/preview', ...read, codeLimiter, gateOn, (req, res) => reply(req, res, store.previewJoin(personId(req), asText((req.body || {}).code))));
    app.post('/api/public/mi/chkt/join', ...read, codeLimiter, gateOn, (req, res) => reply(req, res, store.join(personId(req), asText((req.body || {}).code), (req.body || {}).accept)));

    // ---- el integrante, dentro de SU grupo ----
    app.get('/api/public/mi/chkt/g/:gid(\\d+)/state', ...read, readLimiter, (req, res) => { const m = memberCtx(req, res); if (!m) return undefined; noStore(res); const st = store.stateOf(m, { tz: q(req, 'tz') }); const g = store.groupRow(m.group_id); return res.json({ ...st, paused: !hasService(g.owner_person_id) }); });
    app.get('/api/public/mi/chkt/g/:gid(\\d+)/days', ...read, readLimiter, (req, res) => {
        const m = memberCtx(req, res); if (!m) return undefined;
        const r = rangeOf(req, VIEW_DAYS); if (!r) return bad(req, res, 'BAD_INPUT'); if (r.error) return bad(req, res, r.error);
        const tz = Number(q(req, 'tz')); const tzv = Number.isInteger(tz) && tz >= -840 && tz <= 840 ? tz : -360;
        // viendo un año, la jornada del grupo se cuenta desde que se unió y no desde enero
        const joined = String(m.joined_at || '').slice(0, 10); const long = (Date.parse(`${r.to}T00:00:00Z`) - Date.parse(`${r.from}T00:00:00Z`)) / 86400000 > store.MAX_RANGE_DAYS;
        const start = long && joined > r.from ? (joined <= r.to ? joined : r.to) : r.from;
        noStore(res); return res.json(store.daysOf(m, start, r.to, new Date(Date.now() + tzv * 60000).toISOString().slice(0, 10), Date.now(), { punches: true }));
    });
    app.get('/api/public/mi/chkt/g/:gid(\\d+)/where', ...read, readLimiter, (req, res) => {
        const m = memberCtx(req, res); if (!m) return undefined;
        const date = q(req, 'date'); if (!dateOk(date)) return bad(req, res, 'BAD_INPUT');
        noStore(res); return res.json(store.whereFor(m, date));
    });
    app.get('/api/public/mi/chkt/g/:gid(\\d+)/rules', ...read, readLimiter, (req, res) => { const m = memberCtx(req, res); if (!m) return undefined; noStore(res); return res.json(store.rulesFor(m)); });
    // «Lo que ve quien administra el grupo»: la MISMA consulta que usa el dueño para verla a ella/él (visibleTo)
    app.get('/api/public/mi/chkt/g/:gid(\\d+)/visible', ...read, readLimiter, (req, res) => {
        const m = memberCtx(req, res); if (!m) return undefined;
        const r = rangeOf(req); if (!r) return bad(req, res, 'BAD_INPUT'); if (r.error) return bad(req, res, r.error);
        const tz = Number(q(req, 'tz')); const tzv = Number.isInteger(tz) && tz >= -840 && tz <= 840 ? tz : -360;
        noStore(res); return res.json(store.visibleTo(m, r.from, r.to, new Date(Date.now() + tzv * 60000).toISOString().slice(0, 10)));
    });
    app.post('/api/public/mi/chkt/g/:gid(\\d+)/punch', ...read, punchLimiter, (req, res) => { const m = memberCtx(req, res, { needService: true }); if (!m) return undefined; const out = store.punch(m, req.body); if (face && out && !out.error) face.confirm(personId(req), 'chkt_punches', req.body, out, { host: req.hostname }); return reply(req, res, out); });
    app.post('/api/public/mi/chkt/g/:gid(\\d+)/undo', ...read, punchLimiter, (req, res) => { const m = memberCtx(req, res, { needService: true }); if (!m) return undefined; return reply(req, res, store.undo(m, idOf((req.body || {}).punchId))); });
    // tiempo extra que no checó: pedirlo (con el grupo en pausa no) y cancelarlo mientras nadie lo decida
    app.post('/api/public/mi/chkt/g/:gid(\\d+)/extra', ...read, punchLimiter, (req, res) => { const m = memberCtx(req, res, { needService: true }); if (!m) return undefined; return reply(req, res, store.addExtra(m, req.body), 201); });
    app.post('/api/public/mi/chkt/g/:gid(\\d+)/extra/:xid(\\d+)/cancel', ...read, punchLimiter, (req, res) => { const m = memberCtx(req, res); if (!m) return undefined; return reply(req, res, store.cancelExtra(m, idOf(req.params.xid), (req.body || {}).tz)); });
    // «El año» como le toca a ella/él (solo para leer)
    app.get('/api/public/mi/chkt/g/:gid(\\d+)/year', ...read, readLimiter, (req, res) => { const m = memberCtx(req, res); if (!m) return undefined; return reply(req, res, store.myCalendar(m, q(req, 'y'), todayOf(q(req, 'tz')))); });
    app.post('/api/public/mi/chkt/g/:gid(\\d+)/consent', ...read, punchLimiter, (req, res) => { const m = memberCtx(req, res); if (!m) return undefined; return reply(req, res, { ok: true, consent: true }); }); // al unirse ya aceptó; la pantalla de checar lo pregunta igual
    app.post('/api/public/mi/chkt/g/:gid(\\d+)/leave', ...read, editLimiter, (req, res) => { const m = memberCtx(req, res, { needOn: false }); if (!m) return undefined; return reply(req, res, store.leave(personId(req), m.group_id)); });

    // ---- FOTO AL CHECAR: las fotos van cifradas en la base, salen solo en JSON (data:) con no-store y solo para quien administra ESE grupo o para la propia persona ----
    const photos = store.photos;
    const imageLimiter = limiter(60 * 1000, 300);
    const uploadLimiter = limiter(15 * 60 * 1000, 40);
    const photoGate = (req, res, next) => (photos.available() ? next() : bad(req, res, 'CHKT_PHOTO_OFF', 403));
    const ownerPhoto = [...read, imageLimiter, ownerGate, photoGate];
    const ownGroup = (req, res) => { const g = store.ownedRow(personId(req), idOf(req.params.gid)); if (!g) bad(req, res, 'CHKT_NOT_FOUND', 404); return g; };
    app.put('/api/public/mi/chkt/groups/:gid(\\d+)/photo', ...ownerWrite, photoGate, (req, res) => {
        const on = (req.body || {}).on; if (typeof on !== 'boolean') return bad(req, res, 'BAD_INPUT');
        const g = ownGroup(req, res); return g ? reply(req, res, photos.setGroup(g, on)) : undefined;
    });
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/faces', ...ownerPhoto, (req, res) => { const g = ownGroup(req, res); return g ? reply(req, res, photos.board(g, todayOf(q(req, 'tz')))) : undefined; });
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/faces/:pid(\\d+)', ...ownerPhoto, (req, res) => { const g = ownGroup(req, res); return g ? reply(req, res, photos.punchImage(g, idOf(req.params.pid))) : undefined; });
    app.get('/api/public/mi/chkt/groups/:gid(\\d+)/members/:mid(\\d+)/face', ...ownerPhoto, (req, res) => { const g = ownGroup(req, res); return g ? reply(req, res, photos.refImage(g.id, idOf(req.params.mid))) : undefined; });
    app.post('/api/public/mi/chkt/groups/:gid(\\d+)/faces/:pid(\\d+)/review', ...ownerWrite, photoGate, (req, res) => { const g = ownGroup(req, res); return g ? reply(req, res, photos.review(g, idOf(req.params.pid), asText((req.body || {}).review))) : undefined; });
    app.get('/api/public/mi/chkt/g/:gid(\\d+)/face', ...read, imageLimiter, photoGate, (req, res) => {
        const m = memberCtx(req, res); if (!m) return undefined;
        const info = photos.faceInfo(m.id); const ref = info.refAt ? photos.refImage(m.group_id, m.id) : {};
        noStore(res); return res.json({ on: photos.activeFor(m.group_id), ...info, img: ref.img || '', days: photos.RETENTION_DAYS, flagged: photos.flaggedOf(m) });
    });
    // accept:true guarda el permiso y la foto de referencia; accept:false es «No, gracias» (borra lo que hubiera)
    app.put('/api/public/mi/chkt/g/:gid(\\d+)/face', ...read, uploadLimiter, photoGate, (req, res) => {
        const accept = (req.body || {}).accept; if (typeof accept !== 'boolean') return bad(req, res, 'CHKT_CONSENT');
        const m = memberCtx(req, res); if (!m) return undefined;
        return reply(req, res, accept ? photos.accept(m, (req.body || {}).img) : photos.withdraw(m));
    });
    app.delete('/api/public/mi/chkt/g/:gid(\\d+)/face', ...read, editLimiter, (req, res) => { const m = memberCtx(req, res, { needOn: false }); return m ? reply(req, res, photos.withdraw(m)) : undefined; }); // retirar el permiso y borrar: SIEMPRE
    app.post('/api/public/mi/chkt/g/:gid(\\d+)/punch/:pid(\\d+)/photo', ...read, uploadLimiter, photoGate, (req, res) => { const m = memberCtx(req, res, { needService: true }); return m ? reply(req, res, photos.attach(m, idOf(req.params.pid), (req.body || {}).img)) : undefined; });

    // ---- descargar mis datos (texto). SIN la puerta del servicio: es SU dato, se puede SIEMPRE con sesión ----
    app.get('/api/public/mi/chkt/export', ...read, exportLimiter, (req, res) => {
        const en = langOf(req) === 'en';
        const all = store.exportAll(personId(req));
        const DAYS = en ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] : ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
        const KIND = en ? { in: 'Clock in', out: 'Clock out', break_start: 'Break', break_end: 'Back from break' } : { in: 'Entrada', out: 'Salida', break_start: 'Descanso', break_end: 'Regreso del descanso' };
        const L = en
            ? { head: 'My team time clock data', note: 'It is a record of hours between you and your team; it is not a payroll and does not replace a contract.', owned: 'Groups I run', mine: 'Groups where I clock', none: '(nothing)', sched: 'Schedule', rest: 'rest', places: 'Places', members: 'People', punches: 'Punches', state: { active: 'active', left: 'left', removed: 'removed' }, gone: 'Person who left', inside: 'inside', outside: 'outside', noLoc: 'no location', radius: 'radius', loc: 'location', joined: 'Joined', consent: 'Accepted on', tol: 'Entry tolerance (min)', from: 'at' }
            : { head: 'Mis datos del Checador de equipo', note: 'Es un registro de horas entre tú y tu equipo; no es una nómina ni sustituye un contrato.', owned: 'Grupos que administro', mine: 'Grupos donde checo', none: '(nada)', sched: 'Horario', rest: 'descanso', places: 'Lugares', members: 'Personas', punches: 'Checadas', state: { active: 'activa', left: 'salió', removed: 'la quitaron' }, gone: 'Persona que salió', inside: 'dentro', outside: 'fuera', noLoc: 'sin ubicación', radius: 'radio', loc: 'ubicación', joined: 'Se unió', consent: 'Aceptó el', tol: 'Tolerancia de entrada (min)', from: 'a las' };
        const hm = (m) => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
        const sched = (s) => (s.defined ? s.minutes.map((m, i) => `   · ${DAYS[i]}: ${m ? `${hm(m)} (${en ? 'starts' : 'entra'} ${String(Math.floor(s.starts[i] / 60)).padStart(2, '0')}:${String(s.starts[i] % 60).padStart(2, '0')})` : L.rest}`).join('\n') : `   ${L.none}`);
        const kindText = (p) => (p.meal && p.kind === 'break_start' ? (en ? 'Meal' : 'Salida a comer') : p.meal && p.kind === 'break_end' ? (en ? 'Back from the meal' : 'Regreso de comer') : KIND[p.kind] || p.kind);
        const AUTH = en ? { pending: 'waiting for approval', yes: 'approved', no: 'not approved' } : { pending: 'por autorizar', yes: 'autorizada', no: 'no autorizada' };
        const early = (p) => (p.earlyMin > 0 ? ` — ${en ? 'left early by' : 'salida antes de tiempo, faltaron'} ${hm(p.earlyMin)}${p.note ? `: “${p.note}”` : ''}${AUTH[p.auth] ? ` (${AUTH[p.auth]})` : ''}` : '');
        const XT = en ? { pending: 'waiting for approval', approved: 'approved', rejected: 'not approved', cancelled: 'cancelled' } : { pending: 'por autorizar', approved: 'autorizado', rejected: 'no autorizado', cancelled: 'cancelado' };
        const MK = en ? { work: 'Work', rest: 'Rest', obl: 'Official holiday', fes: 'Holiday', asu: 'Day off given', vac: 'Vacation', inc: 'Sick leave', per: 'Permission' } : { work: 'Trabajo', rest: 'Descanso', obl: 'Descanso obligatorio', fes: 'Festivo', asu: 'Asueto', vac: 'Vacaciones', inc: 'Incapacidad', per: 'Permiso' };
        const extraLines = (list) => (list || []).map((x) => `\n      · ${en ? 'Overtime added' : 'Tiempo extra agregado'}: ${x.date} ${x.from}–${x.to} (${XT[x.status] || x.status})${x.note ? `: “${x.note}”` : ''}`).join('');
        const dayLines = (title, list) => (list && list.length ? `\n    ${title}: ${list.map((d) => `${d.date} ${MK[d.mark] || d.mark}`).join(' · ')}` : '');
        // de las fotos solo la palabra: «Con foto», «Sin foto» o «No coincide» (la imagen nunca sale en un archivo)
        const shotWord = (p) => (p.photo ? ` — ${p.review === 'no' ? (en ? 'Does not match' : 'No coincide') : p.photo === 'yes' ? (en ? 'With photo' : 'Con foto') : (en ? 'No photo' : 'Sin foto')}` : '');
        const pun = (list) => (list.length ? list.map((p) => `   · ${p.localDate} ${p.time} ${kindText(p)} — ${p.inside === true ? L.inside : p.inside === false ? L.outside : L.noLoc}${p.geo ? ` (${L.loc}: ${p.geo.lat}, ${p.geo.lng})` : ''}${early(p)}${(p.flags || []).includes('face') ? ` — ${en ? 'confirmed with Face ID or fingerprint' : 'confirmada con Face ID o huella'}` : ''}${shotWord(p)}`).join('\n') : `   ${L.none}`);
        const owned = all.owned.length ? all.owned.map((g) => `■ ${g.group.name} — ${L.tol}: ${g.group.tolMin}\n  ${L.sched}\n${sched(g.schedule)}\n  ${L.places}\n${g.places.length ? g.places.map((p) => `   · ${p.name} (${L.radius} ${p.radiusM} m)${p.readable ? ` ${p.lat}, ${p.lng}` : ''}`).join('\n') : `   ${L.none}`}\n  ${L.members}\n${g.members.length ? g.members.map((m) => `   ▸ ${m.member.anonymized || !m.member.label ? L.gone : m.member.label} (${L.state[m.member.state] || m.member.state})\n${pun(m.punches).replace(/^ {3}/gm, '      ')}${extraLines(m.extras)}${dayLines(en ? 'Their days' : 'Sus días', m.days)}`).join('\n') : `   ${L.none}`}${dayLines(en ? 'Days for the whole group' : 'Días de todo el grupo', g.days)}`).join('\n\n') : `  ${L.none}`;
        const mine = all.mine.length ? all.mine.map((g) => `■ ${g.group.name} (${L.state[g.member.state] || g.member.state}) — ${L.joined}: ${String(g.member.joinedAt).slice(0, 10)} · ${L.consent}: ${String(g.consentAt).slice(0, 10)}${g.photoConsent && g.photoConsent.state ? `\n  ${en ? 'Photo when clocking' : 'Foto al checar'}: ${g.photoConsent.state === 'accepted' ? (en ? 'accepted on' : 'aceptaste el') : (en ? 'you said no on' : 'dijiste que no el')} ${String(g.photoConsent.answeredAt).slice(0, 10)}` : ''}\n  ${L.sched}\n${sched(g.schedule)}\n  ${L.punches}\n${pun(g.punches)}${extraLines(g.extras)}${dayLines(en ? 'Days for the whole group' : 'Días de todo el grupo', g.groupDays)}${dayLines(en ? 'Your days' : 'Tus días', g.days)}`).join('\n\n') : `  ${L.none}`;
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${en ? 'my-team-time-clock' : 'mi-checador-equipo'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(`${L.head}\n${L.note}\n\n${L.owned}\n${owned}\n\n${L.mine}\n${mine}\n`);
    });

    // ---- borrar MIS datos del Checador de equipo (pide el PIN; SIEMPRE con sesión): los grupos que administro se borran; mis checadas como integrante quedan sin mi nombre y sin ubicación ----
    app.delete('/api/public/mi/chkt/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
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
        return res.json({ ok: true, groups: out.groups, memberships: out.memberships });
    });

    return { meSummary, ownerOpen };
};
module.exports.MESSAGES = MESSAGES;
