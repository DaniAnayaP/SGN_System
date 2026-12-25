'use strict';
// ---------------------------------------------------------------------------
// CHECADOR (Daniel, 2026-12-22): las rutas del NEGOCIO (/api/business/checador/*) de «Recursos Humanos › Checador» (Web) y de «Mi checador» (Web y App 1). server.js las registra con UNA llamada. Los datos y las reglas viven
// en endChecadorDb.js; la parte de la persona en Umbral (App 2, «De mi negocio») es endChecadorPersonRoutes.js y entra a la MISMA lógica por checadorBridge.js (mismas reglas, mismos permisos del árbol, mismo historial).
//
//   · Con sesión del sistema (requireAuth), el departamento «Recursos Humanos» contratado y el INTERRUPTOR GLOBAL abierto (apagado de fábrica: 403 CHK_OFF). Sin la llave CHECADOR_ENC_KEY (o con una mala) el servicio NO abre (503).
//   · Cada pantalla pide SU hoja del árbol y cada botón la suya (la administración del cliente entra siempre a lo contratado); el servidor las revisa aunque la pantalla las enseñe bloqueadas.
//   · RH ve SOLO a las personas de su compañía y, si trae una «Asignación a laborar» con sitios, solo a las de esos sitios (la misma regla de Capacitación y Análisis). Pedir a alguien fuera de ese alcance da 404.
//   · La persona SIEMPRE puede ver sus propias checadas (con el departamento contratado y el servicio abierto); checar y pedir tiempo libre piden su botón del árbol.
//   · La ubicación: solo en cada checada y al abrir la app DENTRO del turno abierto, y solo si la persona aceptó el aviso; nada continuo con el celular bloqueado. Ver «dónde estuvo» una persona es un botón aparte y QUEDA en el historial.
//   · Lo legal (qué cuenta como tiempo extra, cuánto tiempo libre por hora extra) es del negocio: queda «Por definir» hasta que lo defina [POR CONFIRMAR con el abogado]. SGN no paga ni calcula nómina.
// ---------------------------------------------------------------------------
const { wantsEnglish } = require('./endBizActions');
const bridge = require('./checadorBridge');
const D = require('./endChecadorDb');

const DEPT = 'human-resources';
const AREA = 'hr-area-checador';
const CAT = 'cat-checador';
const LEAF = { checadas: `${CAT}/cat-checador-checadas`, analisis: `${CAT}/cat-checador-analisis`, tiempo: `${CAT}/cat-checador-tiempo`, lugares: `${CAT}/cat-checador-lugares`, turnos: `${CAT}/cat-checador-turnos`, reglas: `${CAT}/cat-checador-reglas`, mine: `${CAT}/cat-checador-mi` };
const T = { checadas: 'chk-checadas', analisis: 'chk-analisis', tiempo: 'chk-tiempo', lugares: 'chk-lugares', turnos: 'chk-turnos', reglas: 'chk-reglas', mine: 'chk-mi' };
const SCREEN = { area: 'Recursos Humanos', modulo: 'Checador', pantalla: 'Checadas' };
const PAGE_NAMES = { 'chk-checadas': 'Checadas', 'chk-analisis': 'Análisis de checadas', 'chk-tiempo': 'Tiempo por tiempo', 'chk-lugares': 'Lugares de checada', 'chk-turnos': 'Turnos', 'chk-reglas': 'Reglas del checador', 'chk-mi': 'Mi checador' };

const MESSAGES = {
    CHK_OFF: 'El Checador todavía no está abierto.',
    CHK_FORBIDDEN: 'No tienes permiso para esto en el Checador.',
    CHK_KEY_MISSING: 'El Checador no está listo: falta la llave de cifrado. Avisa a soporte.',
    CHK_KEY_BAD: 'El Checador no está listo: la llave de cifrado no sirve. Avisa a soporte.',
    CHK_NOT_PERSON: 'Tu cuenta todavía no está ligada a una persona en Mi Recurso Humano.',
    CHK_NOT_FOUND: 'Eso ya no existe.',
    CHK_NOTHING: 'No hay nada que cambiar.',
    CHK_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
    CHK_KIND: 'Esa checada no es válida.',
    CHK_TZ: 'No se pudo leer la zona horaria de tu celular.',
    CHK_ACTION_ID: 'La clave de esta acción no es válida.',
    CHK_GEO: 'La ubicación no es válida.',
    CHK_AT: 'La hora de la checada no es válida.',
    CHK_TOO_OLD: 'Esta checada es de hace más de 7 días y ya no se puede mandar. Pide a RH que la corrija.',
    CHK_ALREADY_IN: 'Ya tienes una entrada abierta. Checa tu salida primero.',
    CHK_NOT_IN: 'Primero checa tu entrada.',
    CHK_ALREADY_BREAK: 'Ya estás en descanso.',
    CHK_NOT_BREAK: 'No estás en descanso.',
    CHK_UNDO_LATE: 'Ya pasó el tiempo para deshacer esta checada. Pide a RH que la corrija.',
    CHK_RANGE: 'Elige un rango de fechas válido (hasta 62 días).',
    CHK_DATE: 'La fecha no es válida.',
    CHK_PLACE_NAME: 'Escribe el nombre del lugar (hasta 60 letras).',
    CHK_PLACE_GEO: 'Escribe una latitud y una longitud válidas.',
    CHK_PLACE_RADIUS: 'El radio debe estar entre 20 y 2000 metros.',
    CHK_PLACE_ACTIVE: 'El estado del lugar no es válido.',
    CHK_TOO_MANY_PLACES: 'Ya llegaste al máximo de lugares.',
    CHK_PLACE_TAKEN: 'Ya tienes un lugar con ese nombre.',
    CHK_PLACE_UNKNOWN: 'Ese lugar ya no existe.',
    CHK_SHIFT_USER: 'Elige a la persona.',
    CHK_SHIFT_TIME: 'Escribe una hora de entrada y una de salida distintas (HH:MM).',
    CHK_SHIFT_DAYS: 'Elige al menos un día de la semana.',
    CHK_CAL_DATES: 'Revisa las fechas: hasta 62 días, del año pasado, este o el que sigue.',
    CHK_CAL_MARK: 'Esa marca no vale aquí.',
    CHK_CAL_ALL: 'El calendario de toda la empresa lo cambia quien puede ver a todas las personas. Tú puedes cambiar el de tu gente, una por una.',
    CHK_SHIFT_PLACE: 'El lugar elegido no es válido.',
    CHK_PERSON_UNKNOWN: 'Esa persona no está disponible para ti.',
    CHK_RULE_LATE: 'La tolerancia de entrada debe estar entre 0 y 120 minutos.',
    CHK_RULE_GPS: 'La tolerancia del GPS debe estar entre 0 y 500 metros.',
    CHK_RULE_OT: 'El valor de «tiempo extra» no es válido.',
    CHK_RULE_OT_GRACE: 'El margen del tiempo extra debe estar entre 0 y 240 minutos.',
    CHK_RULE_TT: 'Las horas libres por cada hora extra deben estar entre 0.25 y 10, o vacío para dejarlo «Por definir».',
    CHK_RULE_FORGOT: 'El valor del aviso de salida olvidada no es válido.',
    CHK_RULE_FORGOT_H: 'Las horas del aviso de salida olvidada deben estar entre 4 y 48.',
    CHK_TT_DAY: 'Elige un día libre válido (de ayer a un año).',
    CHK_TT_MINUTES: 'El tiempo debe estar entre 15 minutos y 16 horas.',
    CHK_TT_UNDEFINED: 'Tu negocio todavía no define cuánto tiempo libre da cada hora extra. Pregúntale a RH.',
    CHK_TT_TOO_MANY: 'Ya tienes muchas solicitudes pendientes.',
    CHK_TT_DUP: 'Ya tienes una solicitud para ese día.',
    CHK_TT_BALANCE: 'No te alcanza el saldo de tiempo libre para esto.',
    CHK_TT_DECIDED: 'Esa solicitud ya fue decidida.',
    CHK_X_OFF: 'Tu negocio todavía no define qué cuenta como tiempo extra.',
    CHK_X_DATE: 'Elige un día de los últimos 7.',
    CHK_X_TIME: 'Escribe de qué hora a qué hora (de 15 minutos a 12 horas).',
    CHK_X_FUTURE: 'Ese rato todavía no pasa.',
    CHK_X_NOTE: 'Escribe qué hiciste: RH lo necesita para autorizarlo.',
    CHK_X_OVERLAP: 'Ese horario se encima con lo que ya checaste o ya pediste.',
    CHK_X_TOO_MANY: 'Ya tienes muchas solicitudes pendientes.',
    CHK_X_DECIDED: 'Ese tiempo extra ya fue decidido.',
    CHK_AUTH_DECIDED: 'Esa salida ya fue decidida.',
    CHK_FIX_DATE: 'La fecha de la corrección no es válida.',
    CHK_FIX_TIME: 'La hora de la corrección no es válida (HH:MM).',
    CHK_FIX_NOTE: 'Escribe el motivo (queda en el historial).',
    CHK_UMBRAL_LINKED: 'Tu cuenta ya está ligada a un Umbral. Quita la liga primero si quieres ligar otro.',
    CHK_UMBRAL_LINKED_OTHER: 'Esta persona ya tiene un Umbral enlazado. Primero quita ese enlace.',
    CHK_UMBRAL_RATE: 'Fueron muchos intentos. Espera unos minutos.',
    CHK_UMBRAL_OFF: 'Tu cuenta no está ligada a ningún Umbral.',
    CHK_UMBRAL_CODE: 'Ese código ya no sirve. Pide que te enseñe el que tiene ahora en su Umbral.',
    CHK_UMBRAL_HERE: 'Ese Umbral ya está enlazado a otra cuenta de este negocio.',
    CHK_UMBRAL_FULL: 'Ese Umbral ya tiene 5 empleos y no puede agregar otro.',
};
const MESSAGES_EN = {
    CHK_OFF: 'Time clock is not open yet.',
    CHK_FORBIDDEN: 'You do not have permission for this in Time clock.',
    CHK_KEY_MISSING: 'Time clock is not ready: the encryption key is missing. Tell support.',
    CHK_KEY_BAD: 'Time clock is not ready: the encryption key is not valid. Tell support.',
    CHK_NOT_PERSON: 'Your account is not linked to a person in My Human Resources yet.',
    CHK_NOT_FOUND: 'That no longer exists.',
    CHK_NOTHING: 'There is nothing to change.',
    CHK_RATE: 'Too many actions in a row. Wait a moment.',
    CHK_KIND: 'That punch is not valid.',
    CHK_TZ: 'Could not read your phone’s time zone.',
    CHK_ACTION_ID: 'This action’s key is not valid.',
    CHK_GEO: 'The location is not valid.',
    CHK_AT: 'The punch time is not valid.',
    CHK_TOO_OLD: 'This punch is more than 7 days old and can no longer be sent. Ask HR to correct it.',
    CHK_ALREADY_IN: 'You already have an open clock-in. Clock out first.',
    CHK_NOT_IN: 'Clock in first.',
    CHK_ALREADY_BREAK: 'You are already on break.',
    CHK_NOT_BREAK: 'You are not on break.',
    CHK_UNDO_LATE: 'The time to undo this punch has passed. Ask HR to correct it.',
    CHK_RANGE: 'Choose a valid date range (up to 62 days).',
    CHK_DATE: 'The date is not valid.',
    CHK_PLACE_NAME: 'Write the place name (up to 60 letters).',
    CHK_PLACE_GEO: 'Write a valid latitude and longitude.',
    CHK_PLACE_RADIUS: 'The radius must be between 20 and 2000 meters.',
    CHK_PLACE_ACTIVE: 'The place status is not valid.',
    CHK_TOO_MANY_PLACES: 'You reached the maximum number of places.',
    CHK_PLACE_TAKEN: 'You already have a place with that name.',
    CHK_PLACE_UNKNOWN: 'That place no longer exists.',
    CHK_SHIFT_USER: 'Choose the person.',
    CHK_SHIFT_TIME: 'Write different start and end times (HH:MM).',
    CHK_SHIFT_DAYS: 'Choose at least one day of the week.',
    CHK_CAL_DATES: 'Check the dates: up to 62 days, from last year, this one or the next.',
    CHK_CAL_MARK: 'That mark is not valid here.',
    CHK_CAL_ALL: 'The company-wide calendar is changed by someone who can see everyone. You can change your own people, one by one.',
    CHK_SHIFT_PLACE: 'The chosen place is not valid.',
    CHK_PERSON_UNKNOWN: 'That person is not available to you.',
    CHK_RULE_LATE: 'The clock-in tolerance must be between 0 and 120 minutes.',
    CHK_RULE_GPS: 'The GPS tolerance must be between 0 and 500 meters.',
    CHK_RULE_OT: 'The “overtime” value is not valid.',
    CHK_RULE_OT_GRACE: 'The overtime margin must be between 0 and 240 minutes.',
    CHK_RULE_TT: 'Free hours per overtime hour must be between 0.25 and 10, or empty to leave it “To be defined”.',
    CHK_RULE_FORGOT: 'The forgotten clock-out alert value is not valid.',
    CHK_RULE_FORGOT_H: 'The forgotten clock-out alert hours must be between 4 and 48.',
    CHK_TT_DAY: 'Choose a valid day off (from yesterday up to a year ahead).',
    CHK_TT_MINUTES: 'The time must be between 15 minutes and 16 hours.',
    CHK_TT_UNDEFINED: 'Your business has not defined yet how much free time each overtime hour gives. Ask HR.',
    CHK_TT_TOO_MANY: 'You already have many pending requests.',
    CHK_TT_DUP: 'You already have a request for that day.',
    CHK_TT_BALANCE: 'Your free-time balance is not enough for this.',
    CHK_TT_DECIDED: 'That request was already decided.',
    CHK_X_OFF: 'Your business has not defined yet what counts as overtime.',
    CHK_X_DATE: 'Choose a day within the last 7.',
    CHK_X_TIME: 'Write from what time to what time (15 minutes to 12 hours).',
    CHK_X_FUTURE: 'That time has not happened yet.',
    CHK_X_NOTE: 'Write what you did: HR needs it to approve it.',
    CHK_X_OVERLAP: 'That time overlaps what you already clocked or asked for.',
    CHK_X_TOO_MANY: 'You already have many pending requests.',
    CHK_X_DECIDED: 'That overtime was already decided.',
    CHK_AUTH_DECIDED: 'That clock-out was already decided.',
    CHK_FIX_DATE: 'The correction date is not valid.',
    CHK_FIX_TIME: 'The correction time is not valid (HH:MM).',
    CHK_FIX_NOTE: 'Write the reason (it stays in the history).',
    CHK_UMBRAL_LINKED: 'Your account is already linked to an Umbral. Remove the link first if you want to link another one.',
    CHK_UMBRAL_LINKED_OTHER: 'This person already has an Umbral linked. Remove that link first.',
    CHK_UMBRAL_RATE: 'Too many tries. Wait a few minutes.',
    CHK_UMBRAL_OFF: 'Your account is not linked to any Umbral.',
    CHK_UMBRAL_CODE: 'That code no longer works. Ask them to show the one their Umbral has now.',
    CHK_UMBRAL_HERE: 'That Umbral is already linked to another account of this business.',
    CHK_UMBRAL_FULL: 'That Umbral already has 5 jobs and cannot add another.',
};
const msgOf = (code, en) => (en && MESSAGES_EN[code]) || MESSAGES[code] || code;
const ACTION_ES = { fix: 'Corregir checada', void: 'Anular checada', decide: 'Decidir tiempo por tiempo' };

module.exports = function registerChecadorRoutes(app, deps) {
    const { requireAuth, rateLimit, chk, training, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel, umbral } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'CHK_RATE', message: MESSAGES.CHK_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const ok = (body, status = 200) => ({ status, body });
    const err = (code, status = 400, en = false, extra = {}) => ({ status, body: { code, message: msgOf(code, en), ...extra } });
    const fromChk = (out, en) => (out.error ? err(out.error, out.status || 400, en) : null);
    const send = (res, r) => { noStore(res); return res.status(r.status).json(r.body); };

    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // u = { id, name, clientId, isClientAdmin, isTest, by } (por la sesión de la Web / App 1, o por la liga de Umbral). Lo que puede hacer, sin tocar nada.
    function abilitiesOf(u) {
        if (!u.clientId || !contracted(u.clientId)) return { contracted: false };
        const admin = !!u.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(u.id);
        const sees = (leaf) => admin || isTupleGranted(grants, DEPT, AREA, leaf);
        const btn = (table, col) => admin || canCreateColumn(grants, table, col);
        return {
            contracted: true,
            canChecadas: sees(LEAF.checadas), canAnalisis: sees(LEAF.analisis), canTiempo: sees(LEAF.tiempo), canLugares: sees(LEAF.lugares), canTurnos: sees(LEAF.turnos), canReglas: sees(LEAF.reglas), canMine: sees(LEAF.mine),
            canFix: btn(T.checadas, 'colChkCorregirAuth'), canVoid: btn(T.checadas, 'colChkAnularAuth'), canWhere: btn(T.checadas, 'colChkDondeAuth'), canAuth: btn(T.checadas, 'colChkAutorizarAuth'), canDecide: btn(T.tiempo, 'colChkDecidirAuth'),
            canPlaceNew: btn(T.lugares, 'colChkLugarNuevoAuth'), canPlaceEdit: btn(T.lugares, 'colChkLugarEditarAuth'), canShiftSave: btn(T.turnos, 'colChkTurnoGuardarAuth'), canShiftRemove: btn(T.turnos, 'colChkTurnoQuitarAuth'), canShiftQr: btn(T.turnos, 'colChkTurnoQrAuth'),
            canRulesSave: btn(T.reglas, 'colChkReglasGuardarAuth'), canPunch: btn(T.mine, 'colChkChecarAuth'), canAsk: btn(T.mine, 'colChkPedirAuth'), canExtra: btn(T.mine, 'colChkExtraAuth'), canUmbral: btn(T.mine, 'colChkUmbralAuth'),
        };
    }
    // { error: {status, body} } o { ab }. need = la hoja o el botón exigido (null = solo estar contratado y abierto)
    function gateU(u, need, en) {
        if (!u.clientId) return { error: ok({ message: 'No client for this account.' }, 404) };
        const ab = abilitiesOf(u);
        if (!ab.contracted) return { error: err('CHK_FORBIDDEN', 403, en) };
        if (!chk.isEnabled()) return { error: err('CHK_OFF', 403, en) };
        if (!chk.cryptoReady()) return { error: err(chk.cryptoState() === 'bad' ? 'CHK_KEY_BAD' : 'CHK_KEY_MISSING', 503, en) };
        if (need && !ab[need]) return { error: err('CHK_FORBIDDEN', 403, en) };
        return { ab };
    }
    const userOf = (req) => ({ id: req.user.sub, name: req.user.name, clientId: req.user.clientId, isClientAdmin: !!req.user.isClientAdmin, isTest: !!req.user.isTestAccount, by: changedByLabel(req) });
    const enOf = (req) => wantsEnglish(req);
    function gate(req, res, need) {
        const g = gateU(userOf(req), need, enOf(req));
        if (g.error) { send(res, g.error); return null; }
        return g.ab;
    }
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    const ci = (u, createdAt, pantalla, timeZone) => getSystemColumnsForRecord({ companyName: clientName(u.clientId), ...SCREEN, ...(pantalla ? { pantalla } : {}), ...(timeZone ? { timeZone } : {}), centroCostos: '', createdAt: createdAt ? String(createdAt).replace('T', ' ').replace(/Z$/, '') : '' });
    const logChange = (u, table, recordId, recordLabel, action, fieldKey, oldValue, newValue, by) => logTableChange({ clientId: u.clientId, tableKey: table, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue, newValue, changedBy: by || u.by || u.name });
    const tzOf = (q) => { const n = D.clampInt(q && q.tz, -840, 840); return n === null ? -360 : n; };
    const todayFor = (tz) => D.localOf(Date.now(), tz).date;
    const whoLabel = (p) => (p ? p.name : '');
    const hhmmOf = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

    // Las personas que quien mira puede ver (con su recorte por sitio) y todas las del negocio
    const seeableOf = (u) => new Map(training.pickablePeople(u.clientId, u.isTest, u.id).map((p) => [p.userId, p]));
    const workerOf = (u) => training.workers(u.clientId, u.isTest).find((w) => w.userId === u.id) || null;
    function rangeOf(q, today, back, max = D.MAX_RANGE_DAYS) {
        const from = q && q.from ? String(q.from) : D.addDays(today, -back); const to = q && q.to ? String(q.to) : today;
        if (!D.isDate(from) || !D.isDate(to) || from > to || D.daysBetween(from, to) >= max) return null;
        return { from, to };
    }

    // ============================== lo de la PERSONA (Web «Mi checador», App 1 y, por el puente, Umbral) ==============================
    const rulesBrief = (u) => { const r = chk.rulesOf(u.clientId, u.isTest); return { otOn: r.otOn, ttDefined: r.ttRatioX100 != null, ttRatio: r.ttRatioX100 == null ? null : r.ttRatioX100 / 100, lateTolMin: r.lateTolMin, gpsTolM: r.gpsTolM }; };
    const mineGate = (u, need, en) => {
        const g = gateU(u, need, en); if (g.error) return g;
        if (!workerOf(u)) return { error: err('CHK_NOT_PERSON', 409, en) };
        return g;
    };
    // Lo de ver lo PROPIO no pide la hoja: solo el departamento contratado y el servicio abierto
    const mineView = (u, q, en) => {
        const g = mineGate(u, null, en); if (g.error) return g.error;
        const tz = tzOf(q); const st = chk.stateOf({ clientId: u.clientId, isTest: u.isTest, userId: u.id }, { tz });
        return ok({ ...st, consent: !!chk.consentOf(u.id), abilities: { canPunch: !!g.ab.canPunch, canAsk: !!g.ab.canAsk, canExtra: !!g.ab.canExtra, canMine: !!g.ab.canMine, canUmbral: !!g.ab.canUmbral }, rules: rulesBrief(u), balance: chk.balanceOf(u.id, u.clientId, u.isTest, st.today), extras: chk.listExtraOf(u.id, D.addDays(st.today, -7), st.today).filter((x) => x.status !== 'cancelled') });
    };
    function minePunch(u, body, en) {
        const g = mineGate(u, 'canPunch', en); if (g.error) return g.error;
        const b = body && typeof body === 'object' ? { ...body } : {};
        // sin aceptar el aviso NO se guarda ninguna ubicación (la checada sí se guarda, «Sin ubicación»)
        if (b.geo && !chk.consentOf(u.id)) { delete b.geo; b.geoReason = 'declined'; }
        const out = chk.punch({ clientId: u.clientId, isTest: u.isTest, userId: u.id }, b);
        const e = fromChk(out, en); if (e) return e;
        if (!out.replayed && !out.ignored) logChange(u, T.checadas, u.id, u.name, 'create', 'main.colChkKind', '', `${out.punch.kind}${out.punch.meal ? ' (comida)' : ''} · ${out.punch.localDate} ${out.punch.time}${out.punch.earlyMin ? ` · ${out.punch.earlyMin} min antes de su hora` : ''}${out.punch.inside === false ? ' · fuera del lugar' : ''}${out.punch.flags.includes('late_sync') ? ' · enviada después (sin señal)' : ''}`, u.by || u.name);
        return ok({ ok: true, punch: out.punch, ignored: out.ignored || '', replayed: !!out.replayed, state: out.state });
    }
    function mineUndo(u, id, en) {
        const g = mineGate(u, 'canPunch', en); if (g.error) return g.error;
        const out = chk.undo({ clientId: u.clientId, isTest: u.isTest, userId: u.id }, id);
        const e = fromChk(out, en); if (e) return e;
        logChange(u, T.checadas, u.id, u.name, 'update', 'main.colChkKind', 'Checada', 'Deshecha por la persona (en los primeros 30 segundos)', u.by || u.name);
        return ok({ ok: true, state: out.state });
    }
    function mineConsent(u, body, en) {
        const g = mineGate(u, null, en); if (g.error) return g.error;
        if (!body || typeof body.accept !== 'boolean') return err('CHK_KIND', 400, en);
        const before = !!chk.consentOf(u.id); const c = chk.setConsent(u.clientId, u.id, body.accept);
        if (before !== !!c) logChange(u, T.mine, u.id, u.name, 'update', 'main.colChkConsent', before ? 'Aceptado' : 'Sin aceptar', c ? 'Aceptado (ubicación al checar)' : 'Quitado', u.by || u.name);
        return ok({ ok: true, consent: !!c });
    }
    function mineDays(u, q, en) {
        const g = mineGate(u, null, en); if (g.error) return g.error;
        const tz = tzOf(q); const today = todayFor(tz); const r = rangeOf(q, today, 6, 367); // lo propio: hasta un año (Análisis › Año)
        if (!r) return err('CHK_RANGE', 400, en);
        const s = chk.summarize(u.id, u.clientId, u.isTest, r.from, r.to, today);
        return ok({ today, from: r.from, to: r.to, early: s.days.flatMap((d) => d.early || []), extras: chk.listExtraOf(u.id, r.from, r.to), days: chk.punchesByDay(u.id, u.clientId, u.isTest, s.days, r.from, r.to), total: s.total, shift: s.shift, rules: rulesBrief(u), balance: chk.balanceOf(u.id, u.clientId, u.isTest, today) });
    }
    function mineWhere(u, q, en) {
        const g = mineGate(u, null, en); if (g.error) return g.error;
        const date = String((q && q.date) || ''); if (!D.isDate(date)) return err('CHK_DATE', 400, en);
        return ok(chk.whereFor(u.id, u.clientId, u.isTest, date));
    }
    function mineTt(u, q, en) {
        const g = mineGate(u, null, en); if (g.error) return g.error;
        const today = todayFor(tzOf(q));
        return ok({ today, requests: chk.listRequestsOf(u.id), balance: chk.balanceOf(u.id, u.clientId, u.isTest, today), rules: rulesBrief(u), canAsk: !!g.ab.canAsk });
    }
    function mineTtCreate(u, body, en) {
        const g = mineGate(u, 'canAsk', en); if (g.error) return g.error;
        const today = todayFor(tzOf(body));
        const out = chk.createRequest({ clientId: u.clientId, isTest: u.isTest, userId: u.id }, body, today);
        const e = fromChk(out, en); if (e) return e;
        logChange(u, T.tiempo, out.request.id, u.name, 'create', 'main.colChkTtMinutes', '', `${out.request.day} · ${hhmmOf(out.request.minutes)} h`, u.by || u.name);
        return ok({ ok: true, request: out.request }, 201);
    }
    function mineTtCancel(u, id, en) {
        const g = mineGate(u, 'canAsk', en); if (g.error) return g.error;
        const out = chk.cancelRequest({ clientId: u.clientId, isTest: u.isTest, userId: u.id }, id);
        const e = fromChk(out, en); if (e) return e;
        logChange(u, T.tiempo, id, u.name, 'update', 'main.colChkTtStatus', 'Pendiente', 'Cancelada por la persona', u.by || u.name);
        return ok({ ok: true });
    }
    const span = (x) => `${x.date} · ${x.from}–${x.to} (${hhmmOf(x.minutes)} h)`;
    function mineExtraCreate(u, body, en) {
        const g = mineGate(u, 'canExtra', en); if (g.error) return g.error;
        const out = chk.createExtra({ clientId: u.clientId, isTest: u.isTest, userId: u.id }, body);
        const e = fromChk(out, en); if (e) return e;
        if (!out.replayed) logChange(u, T.checadas, u.id, u.name, 'create', 'main.colChkAuth', '', `Tiempo extra agregado · ${span(out.extra)} · ${out.extra.note}`, u.by || u.name);
        return ok({ ok: true, extra: out.extra }, 201);
    }
    function mineExtraCancel(u, id, en) {
        const g = mineGate(u, 'canExtra', en); if (g.error) return g.error;
        const out = chk.cancelExtra({ clientId: u.clientId, isTest: u.isTest, userId: u.id }, id);
        const e = fromChk(out, en); if (e) return e;
        logChange(u, T.checadas, u.id, u.name, 'update', 'main.colChkAuth', 'Tiempo extra pendiente', `Cancelado por la persona · ${span(out.extra)}`, u.by || u.name);
        return ok({ ok: true });
    }
    // solo a quien SÍ puede checar y con el servicio abierto
    function dueReminders(u, zone) {
        const g = mineGate(u, 'canPunch', false); if (g.error) return [];
        return chk.remindersDue(u.clientId, u.isTest, u.id, zone);
    }
    // El año que le armó la empresa, SOLO para leer: la persona lo ve en Umbral (Mi jornada › Empleos). No hay ruta de la Web ni de la App 1 para esto.
    function mineYear(u, q, en) {
        const g = mineGate(u, null, en); if (g.error) return g.error;
        const today = todayFor(tzOf(q)); const year = D.clampInt(q && q.y, 2000, 2100);
        if (year === null || Math.abs(year - Number(today.slice(0, 4))) > 1) return err('CHK_CAL_DATES', 400, en);
        const cal = chk.calendarOf(u.clientId, u.isTest, u.id, year);
        return ok({ year, today, days: cal.days, official: cal.official, marks: { ...cal.company, ...cal.marks } });
    }
    const core = { year: mineYear, abilitiesOf, state: mineView, punch: minePunch, undo: mineUndo, consent: mineConsent, days: mineDays, where: mineWhere, tt: mineTt, ttCreate: mineTtCreate, ttCancel: mineTtCancel, extraCreate: mineExtraCreate, extraCancel: mineExtraCancel, due: dueReminders };
    bridge.set({ ...core, user: (u) => ({ id: u.id, name: u.name, clientId: u.clientId, isClientAdmin: !!u.isClientAdmin, isTest: !!u.isTest, by: `${u.name} · Umbral` }), isOn: () => chk.isEnabled() && chk.cryptoReady() });

    // ---- la persona, con su sesión de la Web / App 1 ----
    app.get('/api/business/checador/mine/state', requireAuth, (req, res) => send(res, core.state(userOf(req), req.query, enOf(req))));
    app.post('/api/business/checador/mine/punch', requireAuth, writeLimiter, (req, res) => send(res, core.punch(userOf(req), req.body, enOf(req))));
    app.post('/api/business/checador/mine/undo', requireAuth, writeLimiter, (req, res) => send(res, core.undo(userOf(req), idOf((req.body || {}).punchId), enOf(req))));
    app.post('/api/business/checador/mine/consent', requireAuth, writeLimiter, (req, res) => send(res, core.consent(userOf(req), req.body, enOf(req))));
    app.get('/api/business/checador/mine/days', requireAuth, (req, res) => send(res, core.days(userOf(req), req.query, enOf(req))));
    app.get('/api/business/checador/mine/where', requireAuth, (req, res) => send(res, core.where(userOf(req), req.query, enOf(req))));
    app.get('/api/business/checador/mine/tt', requireAuth, (req, res) => send(res, core.tt(userOf(req), req.query, enOf(req))));
    app.post('/api/business/checador/mine/tt', requireAuth, writeLimiter, (req, res) => send(res, core.ttCreate(userOf(req), req.body, enOf(req))));
    app.post('/api/business/checador/mine/tt/:id/cancel', requireAuth, writeLimiter, (req, res) => send(res, core.ttCancel(userOf(req), idOf(req.params.id), enOf(req))));
    app.post('/api/business/checador/mine/extra', requireAuth, writeLimiter, (req, res) => send(res, core.extraCreate(userOf(req), req.body, enOf(req))));
    app.post('/api/business/checador/mine/extra/:id/cancel', requireAuth, writeLimiter, (req, res) => send(res, core.extraCancel(userOf(req), idOf(req.params.id), enOf(req))));

    // ---- Mi checador ↔ UMBRAL («De mi negocio»): la persona enseña «Mi código» de su Umbral, aquí se lee y ELLA acepta en su celular (Daniel, 2026-12-23: en lugar de que el negocio genere códigos) ----
    const umbralView = (u, ab) => { const l = umbral ? umbral.linkOfUser(u.id) : null; return { linked: !!l, linkedAt: l ? l.linkedAt : null, canLink: !!ab.canUmbral, request: umbral && !l ? umbral.requestStateOfUser(u.id) : null }; };
    // adivinar códigos: solo cuentan los intentos que fallan, 10 cada 15 minutos por usuario
    const codeTries = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, skipSuccessfulRequests: true, message: { code: 'CHK_UMBRAL_RATE', message: MESSAGES.CHK_UMBRAL_RATE }, keyGenerator: (req) => `chkl${req.user && req.user.sub}` });
    const LINK_ERR = { CODE_INVALID: ['CHK_UMBRAL_CODE', 400], ALREADY_LINKED: ['CHK_UMBRAL_LINKED_OTHER', 409], ALREADY_LINKED_HERE: ['CHK_UMBRAL_HERE', 409], TOO_MANY_LINKS: ['CHK_UMBRAL_FULL', 409] };
    app.get('/api/business/checador/umbral', requireAuth, (req, res) => { const u = userOf(req); const g = mineGate(u, null, enOf(req)); if (g.error) return send(res, g.error); send(res, ok(umbralView(u, g.ab))); });
    app.post('/api/business/checador/umbral/request', requireAuth, writeLimiter, codeTries, (req, res) => {
        const u = userOf(req); const en = enOf(req); const g = mineGate(u, 'canUmbral', en); if (g.error) return send(res, g.error);
        if (!umbral) return send(res, err('CHK_FORBIDDEN', 403, en));
        const out = umbral.requestLink((req.body || {}).code, u.id, u.clientId, u.id);
        if (out.error) return send(res, err(out.error === 'ALREADY_LINKED' ? 'CHK_UMBRAL_LINKED' : LINK_ERR[out.error][0], LINK_ERR[out.error][1], en));
        logChange(u, T.mine, u.id, 'Umbral', 'update', 'main.colChkUmbral', '', 'Solicitud de enlace enviada'); // el código NUNCA se anota
        send(res, ok(umbralView(u, g.ab), 201));
    });
    app.post('/api/business/checador/umbral/cancel', requireAuth, writeLimiter, (req, res) => {
        const u = userOf(req); const en = enOf(req); const g = mineGate(u, 'canUmbral', en); if (g.error) return send(res, g.error);
        if (umbral && umbral.cancelRequest(u.id)) logChange(u, T.mine, u.id, 'Umbral', 'update', 'main.colChkUmbral', 'Solicitud de enlace', 'Solicitud cancelada');
        send(res, ok(umbralView(u, g.ab)));
    });
    app.post('/api/business/checador/umbral/unlink', requireAuth, writeLimiter, (req, res) => {
        const u = userOf(req); const en = enOf(req); const g = mineGate(u, 'canUmbral', en); if (g.error) return send(res, g.error);
        if (!umbral || !umbral.unlinkByUser(u.id)) return send(res, err('CHK_UMBRAL_OFF', 404, en));
        logChange(u, T.mine, u.id, 'Umbral', 'update', 'main.colChkUmbral', 'Ligado a Umbral', 'Liga quitada');
        send(res, ok(umbralView(u, g.ab)));
    });

    // ============================== lo de RH ==============================
    // Una fila de «Checadas» por persona y día
    function dayRow(u, p, d) {
        const state = d.absent ? 'absent' : d.timeOff ? 'timeoff' : d.extraOnly ? 'extra' : d.ongoing ? 'ongoing' : d.noOut ? 'noout' : 'ok';
        return {
            userId: p.userId, name: p.name, positionName: p.positionName, site: p.allSites ? '' : p.site, date: d.date, inTime: d.inTime || '', outTime: d.outTime || '', workedMin: d.workedMin, breakMin: d.breakMin || 0, extraMin: d.extraMin, lateMin: d.lateMin,
            outside: !!d.outside, noLoc: !!d.noLoc, face: !!d.face, state, inRowId: d.inRowId || 0, outRowId: d.outRowId || 0,
            // Un día sin checada (falta o tiempo libre) es una FECHA del calendario, no una hora: sin convertir de zona, o se vería el día anterior
            ...ci(u, d.in || `${d.date}T00:00:00Z`, PAGE_NAMES[T.checadas], d.in ? '' : 'UTC'),
        };
    }
    app.get('/api/business/checador/checadas', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canChecadas'); if (!ab) return;
        const u = userOf(req); const tz = tzOf(req.query); const today = todayFor(tz); const r = rangeOf(req.query, today, 6);
        if (!r) return send(res, err('CHK_RANGE', 400, enOf(req)));
        const people = [...seeableOf(u).values()]; const rows = []; let truncated = false;
        // lo que se autoriza en la misma fila: la salida antes de tiempo y el tiempo extra que alguien agregó
        const extraBy = new Map();
        chk.listExtraRh(u.clientId, people.map((p) => p.userId), r.from, r.to).forEach((x) => { const k = `${x.userId}|${x.date}`; if (!extraBy.has(k)) extraBy.set(k, []); extraBy.get(k).push(x); });
        const DONE = { approved: 'yes', rejected: 'no', pending: 'pending' };
        const extraAuth = (x) => ({ kind: 'extra', id: x.id, min: x.minutes, from: x.from, to: x.to, note: x.note, auth: DONE[x.status], by: x.decidedBy, authNote: x.decisionNote });
        const push = (row) => { if (rows.length >= 3000) { truncated = true; return; } rows.push(row); };
        people.forEach((p) => {
            const s = chk.summarize(p.userId, u.clientId, u.isTest, r.from, r.to, today);
            s.days.forEach((d) => {
                const k = `${p.userId}|${d.date}`; const extras = extraBy.get(k) || []; extraBy.delete(k);
                push({ ...dayRow(u, p, d), auths: (d.early || []).map((e) => ({ kind: 'early', id: e.id, min: e.min, time: e.time, note: e.note, auth: e.auth, by: e.by, authNote: e.authNote })).concat(extras.map(extraAuth)) });
            });
        });
        extraBy.forEach((extras, k) => { // un día sin ninguna checada, solo con tiempo extra por autorizar
            const [uid, date] = k.split('|'); const p = people.find((x) => x.userId === Number(uid));
            if (p) push({ ...dayRow(u, p, { date, extraOnly: true, workedMin: 0, extraMin: 0, lateMin: 0 }), auths: extras.map(extraAuth) });
        });
        rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.name.localeCompare(b.name)));
        const kpis = { people: people.length, ongoing: rows.filter((x) => x.state === 'ongoing').length, late: rows.filter((x) => x.lateMin > 0).length, outside: rows.filter((x) => x.outside).length, noLoc: rows.filter((x) => x.noLoc && x.state !== 'absent').length, absent: rows.filter((x) => x.state === 'absent').length, noOut: rows.filter((x) => x.state === 'noout').length, pendingAuth: rows.reduce((n, x) => n + x.auths.filter((a) => a.auth === 'pending').length, 0) };
        send(res, ok({ abilities: ab, today, from: r.from, to: r.to, rows, kpis, truncated, people: people.map((p) => ({ userId: p.userId, name: p.name })) }));
    });
    app.get('/api/business/checador/analisis', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canAnalisis'); if (!ab) return;
        const u = userOf(req); const tz = tzOf(req.query); const today = todayFor(tz); const r = rangeOf(req.query, today, 29);
        if (!r) return send(res, err('CHK_RANGE', 400, enOf(req)));
        const rules = chk.rulesOf(u.clientId, u.isTest);
        const rows = [...seeableOf(u).values()].map((p) => {
            const s = chk.summarize(p.userId, u.clientId, u.isTest, r.from, r.to, today); const t = s.total; const bal = chk.balanceOf(p.userId, u.clientId, u.isTest, today);
            return { userId: p.userId, name: p.name, positionName: p.positionName, site: p.allSites ? '' : p.site, hasShift: !!s.shift, daysWorked: t.daysWorked, workedMin: t.workedMin, extraMin: t.extraMin, lateCount: t.lateCount, lateMin: t.lateMin, absentCount: t.absentCount, outsideCount: t.outsideCount, noLocCount: t.noLocCount, noOutCount: t.noOutCount, availableMin: bal.availableMin, ...ci(u, '', PAGE_NAMES[T.analisis]) };
        });
        const sum = (k) => rows.reduce((a, x) => a + x[k], 0);
        send(res, ok({ abilities: ab, today, from: r.from, to: r.to, rows, rules: { otOn: rules.otOn, ttDefined: rules.ttRatioX100 != null }, kpis: { people: rows.length, workedMin: sum('workedMin'), extraMin: sum('extraMin'), lateCount: sum('lateCount'), absentCount: sum('absentCount') } }));
    });
    app.get('/api/business/checador/tiempo', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canTiempo'); if (!ab) return;
        const u = userOf(req); const seeable = seeableOf(u); const status = ['pending', 'approved', 'rejected', 'cancelled'].includes(String(req.query.status)) ? String(req.query.status) : '';
        const rules = chk.rulesOf(u.clientId, u.isTest);
        const items = chk.listRequestsRh(u.clientId, u.isTest, [...seeable.keys()], status).map((r) => ({ ...r, name: whoLabel(seeable.get(r.userId)), ...ci(u, r.askedAt, PAGE_NAMES[T.tiempo]) }));
        send(res, ok({ abilities: ab, items, rules: { otOn: rules.otOn, ttDefined: rules.ttRatioX100 != null, ttRatio: rules.ttRatioX100 == null ? null : rules.ttRatioX100 / 100 }, kpis: { pending: items.filter((x) => x.status === 'pending').length } }));
    });
    app.post('/api/business/checador/tiempo/:id/decide', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canTiempo'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canDecide) return send(res, err('CHK_FORBIDDEN', 403, en));
        const id = idOf(req.params.id); const row = chk.listRequestsRh(u.clientId, u.isTest, [...seeableOf(u).keys()], '').find((x) => x.id === id);
        if (!row) return send(res, err('CHK_NOT_FOUND', 404, en));
        const b = req.body || {}; if (typeof b.approve !== 'boolean') return send(res, err('CHK_KIND', 400, en));
        const out = chk.decideRequest(u.clientId, u.isTest, id, b.approve, b.note, { name: u.by }, todayFor(tzOf(b)));
        const e = fromChk(out, en); if (e) return send(res, e);
        logChange(u, T.tiempo, id, whoLabel(seeableOf(u).get(row.userId)), 'update', 'main.colChkTtStatus', 'Pendiente', `${b.approve ? 'Autorizada' : 'Rechazada'} · ${row.day} · ${hhmmOf(row.minutes)} h`);
        send(res, ok({ ok: true, request: out.request }));
    });

    // ---- Autorizar una salida antes de tiempo o un tiempo extra agregado ----
    const decided = (req, res, run) => {
        const ab = gate(req, res, 'canChecadas'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canAuth) return send(res, err('CHK_FORBIDDEN', 403, en));
        const b = req.body || {}; if (typeof b.approve !== 'boolean') return send(res, err('CHK_KIND', 400, en));
        return run(u, en, b);
    };
    app.post('/api/business/checador/checadas/:id/auth', requireAuth, writeLimiter, (req, res) => decided(req, res, (u, en, b) => {
        const owner = chk.punchOwner(u.clientId, idOf(req.params.id)); const p = owner ? seeableOf(u).get(owner.user_id) : null;
        if (!p) return send(res, err('CHK_NOT_FOUND', 404, en));
        const out = chk.decideEarly(u.clientId, u.isTest, idOf(req.params.id), b.approve, b.note, { name: u.by }); const e = fromChk(out, en); if (e) return send(res, e);
        logChange(u, T.checadas, p.userId, p.name, 'update', 'main.colChkAuth', 'Pendiente', `${b.approve ? 'Autorizada' : 'No autorizada'} · salida antes de tiempo · ${out.early.date} · ${out.early.min} min`);
        send(res, ok({ ok: true }));
    }));
    app.post('/api/business/checador/extra/:id/decide', requireAuth, writeLimiter, (req, res) => decided(req, res, (u, en, b) => {
        const seeable = seeableOf(u);
        const row = chk.listExtraRh(u.clientId, [...seeable.keys()], '0000-01-01', '9999-12-31').find((x) => x.id === idOf(req.params.id));
        if (!row) return send(res, err('CHK_NOT_FOUND', 404, en));
        const out = chk.decideExtra(u.clientId, u.isTest, row.id, b.approve, b.note, { name: u.by }); const e = fromChk(out, en); if (e) return send(res, e);
        logChange(u, T.checadas, row.userId, whoLabel(seeable.get(row.userId)), 'update', 'main.colChkAuth', 'Pendiente', `${b.approve ? 'Autorizado' : 'No autorizado'} · tiempo extra · ${span(out.extra)}`);
        send(res, ok({ ok: true }));
    }));

    // ---- Lugares ----
    const placeRow = (u, p) => ({ ...p, people: chk.peopleAtPlace(u.clientId, p.id), ...ci(u, p.createdAt, PAGE_NAMES[T.lugares]) });
    app.get('/api/business/checador/lugares', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canLugares'); if (!ab) return;
        const u = userOf(req); const rules = chk.rulesOf(u.clientId, u.isTest);
        send(res, ok({ abilities: ab, items: chk.placesOf(u.clientId, u.isTest).map((p) => placeRow(u, p)), gpsTolM: rules.gpsTolM, limits: { name: chk.LIMITS.name, radiusMin: chk.LIMITS.radiusMin, radiusMax: chk.LIMITS.radiusMax } }));
    });
    app.post('/api/business/checador/lugares', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canLugares'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canPlaceNew) return send(res, err('CHK_FORBIDDEN', 403, en));
        const read = chk.readPlace(req.body); if (read.error) return send(res, err(read.error, 400, en));
        const out = chk.createPlace(u.clientId, u.isTest, read.fields, u.by); const e = fromChk(out, en); if (e) return send(res, e);
        logChange(u, T.lugares, out.place.id, out.place.name, 'create', 'main.colChkPlaceName', '', `${out.place.name} · ${out.place.radiusM} m`);
        send(res, ok({ ok: true, place: placeRow(u, out.place) }, 201));
    });
    app.put('/api/business/checador/lugares/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canLugares'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canPlaceEdit) return send(res, err('CHK_FORBIDDEN', 403, en));
        const read = chk.readPlace(req.body, { partial: true }); if (read.error) return send(res, err(read.error, 400, en));
        const out = chk.updatePlace(u.clientId, u.isTest, idOf(req.params.id), read.fields); const e = fromChk(out, en); if (e) return send(res, e);
        const KEYS = { name: 'main.colChkPlaceName', lat: 'main.colChkPlaceLat', lng: 'main.colChkPlaceLng', radiusM: 'main.colChkPlaceRadius', active: 'main.colChkPlaceStatus' };
        Object.keys(read.fields).forEach((k) => { if (String(out.before[k]) !== String(out.place[k])) logChange(u, T.lugares, out.place.id, out.place.name, 'update', KEYS[k], k === 'active' ? (out.before.active ? 'Activo' : 'Inactivo') : String(out.before[k]), k === 'active' ? (out.place.active ? 'Activo' : 'Inactivo') : String(out.place[k])); });
        send(res, ok({ ok: true, place: placeRow(u, out.place) }));
    });

    // ---- Turnos ----
    app.get('/api/business/checador/turnos', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canTurnos'); if (!ab) return;
        const u = userOf(req); const seeable = seeableOf(u); const shifts = new Map(chk.shiftsOf(u.clientId).map((s) => [s.userId, s]));
        const items = [...seeable.values()].map((p) => ({ userId: p.userId, name: p.name, positionName: p.positionName, site: p.allSites ? '' : p.site, shift: shifts.get(p.userId) || null, ...ci(u, (shifts.get(p.userId) || {}).updatedAt || '', PAGE_NAMES[T.turnos]) }));
        send(res, ok({ abilities: ab, items, places: chk.placesOf(u.clientId, u.isTest).filter((p) => p.active).map((p) => ({ id: p.id, name: p.name })) }));
    });
    app.put('/api/business/checador/turnos', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canTurnos'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canShiftSave) return send(res, err('CHK_FORBIDDEN', 403, en));
        const read = chk.readShift(req.body); if (read.error) return send(res, err(read.error, 400, en));
        const p = seeableOf(u).get(read.fields.userId); if (!p) return send(res, err('CHK_PERSON_UNKNOWN', 404, en));
        const out = chk.saveShift(u.clientId, u.isTest, read.fields, todayFor(tzOf(req.body))); const e = fromChk(out, en); if (e) return send(res, e);
        const text = (s) => (s ? `${s.start}–${s.end} · ${s.dayList.map((d) => 'LMXJVSD'[d]).join('')}${s.placeId ? ` · lugar ${s.placeId}` : ''}` : '');
        logChange(u, T.turnos, p.userId, p.name, out.before ? 'update' : 'create', 'main.colChkShift', text(out.before), text(out.shift));
        send(res, ok({ ok: true, shift: out.shift }));
    });
    app.delete('/api/business/checador/turnos/:userId', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canTurnos'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canShiftRemove) return send(res, err('CHK_FORBIDDEN', 403, en));
        const p = seeableOf(u).get(idOf(req.params.userId)); if (!p) return send(res, err('CHK_PERSON_UNKNOWN', 404, en));
        const out = chk.removeShift(u.clientId, u.isTest, p.userId); const e = fromChk(out, en); if (e) return send(res, e);
        logChange(u, T.turnos, p.userId, p.name, 'delete', 'main.colChkShift', `${out.before.start}–${out.before.end}`, '');
        send(res, ok({ ok: true }));
    });

    // ---- El calendario de la empresa (en la pantalla de Turnos): qué es cada día del año, para todos (userId 0) o para una persona ----
    const MARK_LABEL = { work: 'Trabajo', rest: 'Descanso', obl: 'Descanso obligatorio', fes: 'Festivo', asu: 'Asueto', vac: 'Vacaciones', inc: 'Incapacidad', per: 'Permiso', '': 'Sin marca' };
    // lo de TODA la empresa solo lo cambia quien ve a todas las personas (si no, un recorte por sitio movería los días de otros sitios)
    const seesAll = (u, seeable) => !!u.isClientAdmin || training.workers(u.clientId, u.isTest).every((w) => seeable.has(w.userId));
    app.get('/api/business/checador/calendario', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canTurnos'); if (!ab) return;
        const u = userOf(req); const en = enOf(req); const today = todayFor(tzOf(req.query)); const seeable = seeableOf(u);
        const year = D.clampInt(req.query.y, 2000, 2100);
        if (year === null || Math.abs(year - Number(today.slice(0, 4))) > 1) return send(res, err('CHK_CAL_DATES', 400, en));
        const userId = req.query.userId && req.query.userId !== '0' ? idOf(req.query.userId) : 0;
        if (req.query.userId && req.query.userId !== '0' && !seeable.has(userId)) return send(res, err('CHK_PERSON_UNKNOWN', 404, en));
        const people = [...seeable.values()].map((p) => ({ userId: p.userId, name: p.name }));
        send(res, ok({ ...chk.calendarOf(u.clientId, u.isTest, userId, year), today, people, canSave: !!ab.canShiftSave && (userId > 0 || seesAll(u, seeable)), canAll: seesAll(u, seeable) }));
    });
    app.put('/api/business/checador/calendario', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canTurnos'); if (!ab) return;
        const u = userOf(req); const en = enOf(req); const b = req.body || {};
        if (!ab.canShiftSave) return send(res, err('CHK_FORBIDDEN', 403, en));
        const seeable = seeableOf(u); let person = null;
        if (b.userId !== undefined && b.userId !== null && Number(b.userId) !== 0) { person = seeable.get(idOf(b.userId)); if (!person) return send(res, err('CHK_PERSON_UNKNOWN', 404, en)); }
        else if (!seesAll(u, seeable)) return send(res, err('CHK_CAL_ALL', 403, en));
        const out = chk.setCalendar(u.clientId, u.isTest, person ? person.userId : 0, b.from, b.to === undefined || b.to === '' ? b.from : b.to, b.mark, todayFor(tzOf(b)), u.by || u.name);
        const e = fromChk(out, en); if (e) return send(res, e);
        if (out.days) {
            const range = out.dates.length > 1 ? `${out.dates[0]} a ${out.dates[out.dates.length - 1]} (${out.days} días)` : out.dates[0];
            logChange(u, T.turnos, person ? person.userId : 0, person ? person.name : 'Toda la empresa', 'update', 'main.colChkCalendar', out.before.map((m) => MARK_LABEL[m]).join(', '), `${range}: ${MARK_LABEL[out.mark]}`);
        }
        send(res, ok({ ok: true, mark: out.mark, days: out.days, dates: out.dates }));
    });

    // ---- «Enlazar Umbral» (RH): se lee «Mi código» de la persona y ELLA acepta en su celular. Permiso propio (no viene con «Guardar turno»).
    //      El negocio solo sabe SI hay enlace o una solicitud esperando, nunca de quién es el Umbral. A una cuenta administradora solo la enlaza otro administrador.
    function qrGate(req, res) {
        const ab = gate(req, res, 'canTurnos'); if (!ab) return null;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canShiftQr || !umbral) { send(res, err('CHK_FORBIDDEN', 403, en)); return null; }
        const p = seeableOf(u).get(idOf(req.params.userId));
        if (!p) { send(res, err('CHK_PERSON_UNKNOWN', 404, en)); return null; }
        const target = umbral.employeeOf(p.userId);
        if (!target || target.clientId !== u.clientId) { send(res, err('CHK_PERSON_UNKNOWN', 404, en)); return null; }
        if (target.isClientAdmin && !u.isClientAdmin) { send(res, err('CHK_FORBIDDEN', 403, en)); return null; }
        return { u, en, p };
    }
    const linkState = (userId) => { const l = umbral.linkOfUser(userId); return { linked: !!l, linkedAt: l ? l.linkedAt : null, request: l ? null : umbral.requestStateOfUser(userId) }; };
    app.get('/api/business/checador/turnos/:userId/umbral', requireAuth, (req, res) => {
        const c = qrGate(req, res); if (c) send(res, ok(linkState(c.p.userId)));
    });
    app.post('/api/business/checador/turnos/:userId/umbral/request', requireAuth, writeLimiter, codeTries, (req, res) => {
        const c = qrGate(req, res); if (!c) return;
        const out = umbral.requestLink((req.body || {}).code, c.p.userId, c.u.clientId, c.u.id);
        if (out.error) return send(res, err(LINK_ERR[out.error][0], LINK_ERR[out.error][1], c.en));
        logChange(c.u, T.turnos, c.p.userId, c.p.name, 'update', 'main.colChkUmbralLink', '', 'Solicitud de enlace enviada');
        send(res, ok(linkState(c.p.userId), 201));
    });
    app.post('/api/business/checador/turnos/:userId/umbral/cancel', requireAuth, writeLimiter, (req, res) => {
        const c = qrGate(req, res); if (!c) return;
        if (umbral.cancelRequest(c.p.userId)) logChange(c.u, T.turnos, c.p.userId, c.p.name, 'update', 'main.colChkUmbralLink', 'Solicitud de enlace', 'Solicitud cancelada');
        send(res, ok(linkState(c.p.userId)));
    });
    app.post('/api/business/checador/turnos/:userId/umbral/unlink', requireAuth, writeLimiter, (req, res) => {
        const c = qrGate(req, res); if (!c) return;
        if (!umbral.unlinkByUser(c.p.userId)) return send(res, err('CHK_UMBRAL_OFF', 404, c.en));
        logChange(c.u, T.turnos, c.p.userId, c.p.name, 'update', 'main.colChkUmbralLink', 'Enlazado', 'Enlace quitado');
        send(res, ok(linkState(c.p.userId)));
    });

    // ---- Reglas ----
    app.get('/api/business/checador/reglas', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canReglas'); if (!ab) return;
        const u = userOf(req); const r = chk.rulesOf(u.clientId, u.isTest);
        send(res, ok({ abilities: ab, rules: { lateTolMin: r.lateTolMin, gpsTolM: r.gpsTolM, otOn: r.otOn, otGraceMin: r.otGraceMin, ttRatio: r.ttRatioX100 == null ? null : r.ttRatioX100 / 100, forgotAlert: r.forgotAlert, forgotAfterH: r.forgotAfterH, entryAlert: r.entryAlert, defined: r.defined, updatedAt: r.updatedAt }, defaults: { lateTolMin: chk.RULE_DEFAULTS.lateTolMin, gpsTolM: chk.RULE_DEFAULTS.gpsTolM } }));
    });
    app.put('/api/business/checador/reglas', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canReglas'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canRulesSave) return send(res, err('CHK_FORBIDDEN', 403, en));
        const read = chk.readRules(req.body); if (read.error) return send(res, err(read.error, 400, en));
        const out = chk.saveRules(u.clientId, u.isTest, read.fields);
        const KEYS = { lateTolMin: 'main.colChkRuleLate', gpsTolM: 'main.colChkRuleGps', otOn: 'main.colChkRuleOt', otGraceMin: 'main.colChkRuleOtGrace', ttRatioX100: 'main.colChkRuleTt', forgotAlert: 'main.colChkRuleForgot', forgotAfterH: 'main.colChkRuleForgotH', entryAlert: 'main.colChkRuleEntry' };
        const show = (k, v) => (v === null || v === undefined ? 'Por definir' : typeof v === 'boolean' ? (v ? 'Sí' : 'No') : k === 'ttRatioX100' ? String(v / 100) : String(v));
        Object.keys(read.fields).forEach((k) => { if (out.before[k] !== out.after[k]) logChange(u, T.reglas, 1, 'Reglas', 'update', KEYS[k], show(k, out.before[k]), show(k, out.after[k])); });
        send(res, ok({ ok: true }));
    });

    // ---- Corregir / anular una checada (RH) y «dónde estuvo» ----
    app.post('/api/business/checador/checadas/fix', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canChecadas'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canFix) return send(res, err('CHK_FORBIDDEN', 403, en));
        const p = seeableOf(u).get(idOf((req.body || {}).userId)); if (!p) return send(res, err('CHK_PERSON_UNKNOWN', 404, en));
        const out = chk.fixPunch(u.clientId, u.isTest, req.body, { name: u.by }); const e = fromChk(out, en); if (e) return send(res, e);
        logChange(u, T.checadas, p.userId, p.name, 'create', 'main.colChkKind', '', `${ACTION_ES.fix} · ${out.punch.kind} · ${out.punch.localDate} ${out.punch.time} · ${out.note}`);
        send(res, ok({ ok: true, punch: out.punch }, 201));
    });
    app.post('/api/business/checador/checadas/:id/void', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canChecadas'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canVoid) return send(res, err('CHK_FORBIDDEN', 403, en));
        const owner = chk.punchOwner(u.clientId, idOf(req.params.id)); const p = owner ? seeableOf(u).get(owner.user_id) : null;
        if (!p) return send(res, err('CHK_NOT_FOUND', 404, en));
        const out = chk.voidPunch(u.clientId, u.isTest, idOf(req.params.id), (req.body || {}).note, { name: u.by }); const e = fromChk(out, en); if (e) return send(res, e);
        logChange(u, T.checadas, p.userId, p.name, 'update', 'main.colChkKind', out.kind, `${ACTION_ES.void} · ${String(((req.body || {}).note) || '').slice(0, 200)}`);
        send(res, ok({ ok: true }));
    });
    // «Dónde estuvo» una persona un día: botón aparte y QUEDA en el historial quién lo vio
    app.get('/api/business/checador/where', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canChecadas'); if (!ab) return;
        const u = userOf(req); const en = enOf(req);
        if (!ab.canWhere) return send(res, err('CHK_FORBIDDEN', 403, en));
        const p = seeableOf(u).get(idOf(req.query.userId)); if (!p) return send(res, err('CHK_PERSON_UNKNOWN', 404, en));
        const date = String(req.query.date || ''); if (!D.isDate(date)) return send(res, err('CHK_DATE', 400, en));
        const out = chk.whereFor(p.userId, u.clientId, u.isTest, date);
        logChange(u, T.checadas, p.userId, p.name, 'update', 'main.colChkWhere', '', `Vio la ubicación · ${date}`);
        send(res, ok({ ...out, name: p.name }));
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/checador', (error, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(error && (error.status === 400 || error.status === 413))) console.error('[checador] error inesperado:', error && error.stack ? error.stack : error);
        res.status(error && (error.status === 400 || error.status === 413) ? error.status : 500).json({ code: 'ERROR' });
    });
    return { DEPT, AREA, LEAF, T, core };
};
module.exports.DEPT = DEPT;
module.exports.AREA = AREA;
module.exports.LEAF = LEAF;
module.exports.T = T;
module.exports.MESSAGES = MESSAGES;
module.exports.MESSAGES_EN = MESSAGES_EN;
