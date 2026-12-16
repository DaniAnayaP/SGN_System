'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · PROSPECTOS de SGN (Daniel, 2026-12-16: «Sí, hazlo la parte de SGN» de «Descubrir y pedir»; maqueta «Servicios: descubrir y pedir, sin revolver nada»).
//
// Lo que ofrece SGN (los servicios de Umbral) llega a SGN como PROSPECTO con seguimiento; lo que ofrece OTRO negocio NO pasa por aquí (eso es una cita que atiende ese negocio, no un prospecto).
// Dos tablas:
//
//   umbral_prospects        una fila por persona y servicio: cómo llegó (origin: «contact» pidió que la contacten · «trial» probó el servicio · «contract» pidió contratar), su estado de seguimiento,
//                           el PERMISO de que SGN la contacte (consent_at; solo existe cuando la persona toca «Quiero que me contacten» y marca que acepta), su horario y correo (opcionales) y el próximo seguimiento.
//   umbral_prospect_events  el historial de cada prospecto (qué pasó y quién lo hizo); se borra con el prospecto.
//
// REGLAS DE PRIVACIDAD (no se negocian):
//   · Solo SE PUEDE CONTACTAR a quien lo pidió y lo aceptó (consent_at) y no se ha retirado (withdrawn_at). El celular completo y el correo solo se ven en esos casos; de quien solo probó o pidió contratar se ve el nombre
//     y el celular TAPADO (••••1234), igual que en «Cobro del servicio». Registrar contacto, programar seguimiento y cambiar el estado SOLO se permiten con permiso vigente.
//   · La persona puede retirar su solicitud cuando quiera: se marca «retiró», se borran su correo y su horario, y SGN deja de contactarla.
//   · SGN no cobra ni mueve dinero aquí. «Contratado» se calcula del propio contrato confirmado en «Cobro del servicio»; el botón «Marcar contratado» de la pantalla solo cambia el estado de SEGUIMIENTO (no da acceso).
//   · El texto del permiso y el aviso de privacidad están «POR CONFIRMAR con el abogado»: aquí no se publica texto legal.
//   · Son CAPTURAS: se borran con la persona (ON DELETE CASCADE) y con el Reinicio del Sistema.
//
// Horas en UTC al guardar. Fechas de seguimiento «AAAA-MM-DD» (el día en la Ciudad de México, UTC-6 todo el año).
// ---------------------------------------------------------------------------
const { SERVICES, READY } = require('./endUmbralServicesDb');

const PREFS = ['morning', 'afternoon', 'night'];
const STATUSES = ['new', 'contacted', 'trial', 'contracted', 'no_interest', 'withdrawn'];
const SET_STATUSES = ['new', 'contracted', 'no_interest']; // los que el equipo puede poner a mano (Nuevo = reabrir)
const ORIGINS = ['contact', 'trial', 'contract'];
const EMAIL_MAX = 120;
const NOTE_MAX = 200;
const EVENTS_SHOWN = 60;
const LIST_MAX = 500;
const FOLLOW_MAX_DAYS = 365;
const DAY_MS = 86400000;
const MX_OFFSET_MS = 6 * 3600 * 1000; // la Ciudad de México es UTC-6 todo el año

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const mxToday = (ms = Date.now()) => new Date(ms - MX_OFFSET_MS).toISOString().slice(0, 10);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const endOfMxDay = (date) => Date.parse(`${date}T23:59:59Z`) + MX_OFFSET_MS;
// Un texto libre nunca debe llevar un número largo (13 o más dígitos seguidos: tarjetas o cuentas)
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const digitsOf = (phone) => String(phone || '').replace(/\D+/g, '');
const maskPhone = (phone) => { const d = digitsOf(phone); return d.length > 4 ? `••••${d.slice(-4)}` : '••••'; };
const showPhone = (phone) => { const d = digitsOf(phone); return d.length === 10 ? `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}` : d; };

// Lo que la persona manda al pedir que la contacten
function readContactInput(body) {
    const b = body && typeof body === 'object' ? body : {};
    if (b.consent !== true) return { error: 'CONSENT' };
    const pref = b.pref == null || b.pref === '' ? '' : String(b.pref);
    if (pref && !PREFS.includes(pref)) return { error: 'PREF' };
    let email = '';
    if (b.email != null && String(b.email).trim() !== '') {
        email = oneLine(b.email).toLowerCase();
        if (chars(email) > EMAIL_MAX || !EMAIL_RE.test(email)) return { error: 'EMAIL' };
    }
    return { pref, email };
}
// Una nota corta del equipo (opcional)
function readNote(raw) {
    if (raw == null || raw === '') return { note: '' };
    if (typeof raw !== 'string') return { error: 'NOTE' };
    const v = oneLine(raw);
    if (chars(v) > NOTE_MAX || looksLikeLongNumber(v)) return { error: 'NOTE' };
    return { note: v };
}

module.exports = function createEndUmbralProspectsDb(db, { endPersons, endUmbral } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_prospects (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id      INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            service        TEXT NOT NULL,
            origin         TEXT NOT NULL DEFAULT 'contact',
            status         TEXT NOT NULL DEFAULT 'new',
            consent_at     TEXT NOT NULL DEFAULT '',
            withdrawn_at   TEXT NOT NULL DEFAULT '',
            contact_pref   TEXT NOT NULL DEFAULT '',
            email          TEXT NOT NULL DEFAULT '',
            next_follow_up TEXT NOT NULL DEFAULT '',
            contacted_at   TEXT NOT NULL DEFAULT '',
            created_at     TEXT NOT NULL,
            updated_at     TEXT NOT NULL,
            UNIQUE (person_id, service)
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_prospects_status ON umbral_prospects (status, service);
        CREATE TABLE IF NOT EXISTS umbral_prospect_events (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            prospect_id INTEGER NOT NULL REFERENCES umbral_prospects(id) ON DELETE CASCADE,
            kind        TEXT NOT NULL,
            detail      TEXT NOT NULL DEFAULT '',
            by_label    TEXT NOT NULL DEFAULT '',
            at          TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_prospect_events ON umbral_prospect_events (prospect_id, id);
    `);

    const isService = (svc) => typeof svc === 'string' && SERVICES.includes(svc);
    const isReady = (svc) => isService(svc) && !!READY[svc];
    const getRow = (personId, service) => db.prepare('SELECT * FROM umbral_prospects WHERE person_id = ? AND service = ?').get(personId, service) || null;
    const getById = (id) => db.prepare('SELECT * FROM umbral_prospects WHERE id = ?').get(Number(id) || 0) || null;
    const addEvent = (prospectId, kind, detail, by, at) => db.prepare('INSERT INTO umbral_prospect_events (prospect_id, kind, detail, by_label, at) VALUES (?, ?, ?, ?, ?)').run(prospectId, kind, String(detail || '').slice(0, NOTE_MAX), String(by || '').slice(0, 120), at || isoNow());
    // ¿Se puede contactar? Solo con permiso vigente (lo pidió, lo aceptó y no lo retiró)
    const contactable = (r) => !!(r && r.consent_at && !r.withdrawn_at);

    // ---- lo que hace la PERSONA (App 2) ----
    // Pedir que la contacten: crea o actualiza su prospecto con su permiso, su horario y su correo (opcionales). Repetir actualiza lo que escribió; no duplica.
    const requestContact = db.transaction((personId, service, input, nowMs = Date.now()) => {
        if (!isService(service)) return { error: 'NOT_FOUND' };
        if (!isReady(service)) return { error: 'NOT_READY' };
        const read = readContactInput(input);
        if (read.error) return { error: read.error };
        const now = isoNow(nowMs);
        const cur = getRow(personId, service);
        if (!cur) {
            const id = db.prepare("INSERT INTO umbral_prospects (person_id, service, origin, status, consent_at, contact_pref, email, created_at, updated_at) VALUES (?, ?, 'contact', 'new', ?, ?, ?, ?, ?)").run(personId, service, now, read.pref, read.email, now, now).lastInsertRowid;
            addEvent(id, 'received', read.pref, '', now);
            return { requested: true, contact: contactFor(personId, service) };
        }
        // Ya tenía su permiso vigente: solo cambia lo que escribió (horario y correo). Su permiso conserva la fecha en que lo dio y su estado no se mueve (salvo «sin interés», que vuelve a «nuevo»).
        if (cur.consent_at && !cur.withdrawn_at) {
            db.prepare('UPDATE umbral_prospects SET contact_pref = ?, email = ?, status = ?, updated_at = ? WHERE id = ?').run(read.pref, read.email, cur.status === 'no_interest' ? 'new' : cur.status, now, cur.id);
            addEvent(cur.id, 'updated', read.pref, '', now);
            return { requested: true, contact: contactFor(personId, service) };
        }
        // Sin permiso todavía (llegó por su prueba o por pedir contratar) o lo había retirado: lo da ahora, y el seguimiento vuelve a «nuevo»
        db.prepare("UPDATE umbral_prospects SET consent_at = ?, withdrawn_at = '', contact_pref = ?, email = ?, status = 'new', contacted_at = '', updated_at = ? WHERE id = ?").run(now, read.pref, read.email, now, cur.id);
        addEvent(cur.id, cur.withdrawn_at ? 'reopened' : 'received', read.pref, '', now);
        return { requested: true, contact: contactFor(personId, service) };
    });
    // Retirar su solicitud: SGN deja de contactarla y se borran su correo y su horario
    const withdrawContact = db.transaction((personId, service, nowMs = Date.now()) => {
        if (!isService(service)) return { error: 'NOT_FOUND' };
        const cur = getRow(personId, service);
        if (!cur || !cur.consent_at) return { error: 'NO_REQUEST' };
        if (cur.withdrawn_at) return { already: true, contact: contactFor(personId, service) };
        const now = isoNow(nowMs);
        db.prepare("UPDATE umbral_prospects SET withdrawn_at = ?, status = 'withdrawn', email = '', contact_pref = '', next_follow_up = '', updated_at = ? WHERE id = ?").run(now, now, cur.id);
        addEvent(cur.id, 'withdrawn', '', '', now);
        return { withdrawn: true, contact: contactFor(personId, service) };
    });
    // Lo que la persona ve de SU solicitud: none · requested · contacted · withdrawn
    function contactFor(personId, service) {
        const r = isService(service) ? getRow(personId, service) : null;
        if (!r || !r.consent_at) return { state: 'none', requestedAt: '', pref: '', contactedAt: '' };
        if (r.withdrawn_at) return { state: 'withdrawn', requestedAt: r.consent_at, pref: '', contactedAt: '', withdrawnAt: r.withdrawn_at };
        const contacted = !!(r.contacted_at && r.contacted_at >= r.consent_at);
        return { state: contacted ? 'contacted' : 'requested', requestedAt: r.consent_at, pref: r.contact_pref, contactedAt: contacted ? r.contacted_at : '', email: r.email };
    }

    // ---- enganches: probar y pedir contratar también dejan al prospecto (sin permiso de contacto) ----
    // Nunca deben impedir la prueba ni la solicitud: si algo falla aquí, el servicio sigue y el error queda en el registro del servidor.
    function onTrial(personId, service, nowMs = Date.now()) {
        try {
            if (!isReady(service)) return;
            const now = isoNow(nowMs); const cur = getRow(personId, service);
            if (!cur) { const id = db.prepare("INSERT INTO umbral_prospects (person_id, service, origin, status, created_at, updated_at) VALUES (?, ?, 'trial', 'trial', ?, ?)").run(personId, service, now, now).lastInsertRowid; addEvent(id, 'trial', '', '', now); return; }
            if (cur.status !== 'contracted') db.prepare("UPDATE umbral_prospects SET status = CASE WHEN status = 'withdrawn' THEN status ELSE 'trial' END, updated_at = ? WHERE id = ?").run(now, cur.id);
            addEvent(cur.id, 'trial', '', '', now);
        } catch (e) { console.error('[umbral-prospectos] no se pudo anotar la prueba:', e && e.message); }
    }
    function onContractRequest(personId, service, nowMs = Date.now()) {
        try {
            if (!isReady(service)) return;
            const now = isoNow(nowMs); const cur = getRow(personId, service);
            if (!cur) { const id = db.prepare("INSERT INTO umbral_prospects (person_id, service, origin, status, created_at, updated_at) VALUES (?, ?, 'contract', 'new', ?, ?)").run(personId, service, now, now).lastInsertRowid; addEvent(id, 'contract_request', '', '', now); return; }
            // pedir contratar es algo por atender: vuelve a «nuevo» salvo que ya esté contratado o la persona haya retirado su permiso
            if (cur.status !== 'contracted' && cur.status !== 'withdrawn') db.prepare("UPDATE umbral_prospects SET status = 'new', updated_at = ? WHERE id = ?").run(now, cur.id);
            addEvent(cur.id, 'contract_request', '', '', now);
        } catch (e) { console.error('[umbral-prospectos] no se pudo anotar la solicitud de contratar:', e && e.message); }
    }
    if (endUmbral && typeof endUmbral.setHooks === 'function') endUmbral.setHooks({ onTrial, onContractRequest });

    // ---- lo que ve y hace el EQUIPO de SGN (Web › UMBRAL › Prospectos) ----
    // «Contratado» sale del contrato confirmado de verdad (umbral_service_access): vale hasta el FIN del día «hasta» en la Ciudad de México
    const isContracted = (a, nowMs) => !!(a && a.request_status === 'confirmed' && a.contracted_until && isDate(a.contracted_until) && endOfMxDay(a.contracted_until) >= nowMs);
    const effectiveStatus = (r, a, nowMs) => (r.status !== 'withdrawn' && isContracted(a, nowMs) ? 'contracted' : r.status);
    const rowOf = (r, nowMs) => {
        const ok = contactable(r);
        return {
            id: r.id, person: r.name, service: r.service, origin: r.origin, status: effectiveStatus(r, r, nowMs), storedStatus: r.status,
            contactable: ok, withdrawn: !!r.withdrawn_at,
            phone: ok ? showPhone(r.phone) : maskPhone(r.phone), phoneFull: ok,
            email: ok ? r.email : '', pref: ok ? r.contact_pref : '',
            consentAt: r.consent_at, createdAt: r.created_at, updatedAt: r.updated_at, contactedAt: r.contacted_at, nextFollowUp: r.next_follow_up, withdrawnAt: r.withdrawn_at,
            overdue: !!(r.next_follow_up && r.next_follow_up <= mxToday(nowMs) && ok),
        };
    };
    const SELECT = `SELECT p.*, pe.name, pe.phone, a.request_status, a.contracted_until FROM umbral_prospects p JOIN ec_persons pe ON pe.id = p.person_id
        LEFT JOIN umbral_service_access a ON a.person_id = p.person_id AND a.service = p.service`;
    function list({ service = '', nowMs = Date.now() } = {}) {
        const rows = (isService(service)
            ? db.prepare(`${SELECT} WHERE p.service = ? ORDER BY p.updated_at DESC, p.id DESC LIMIT ?`).all(service, LIST_MAX)
            : db.prepare(`${SELECT} ORDER BY p.updated_at DESC, p.id DESC LIMIT ?`).all(LIST_MAX)).map((r) => rowOf(r, nowMs));
        const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
        rows.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
        counts.due = rows.filter((r) => r.overdue && r.status !== 'no_interest' && r.status !== 'contracted').length;
        return { rows, counts, total: rows.length, truncated: rows.length >= LIST_MAX };
    }
    function detail(id, nowMs = Date.now()) {
        const r = db.prepare(`${SELECT} WHERE p.id = ?`).get(Number(id) || 0);
        if (!r) return null;
        const events = db.prepare('SELECT kind, detail, by_label, at FROM umbral_prospect_events WHERE prospect_id = ? ORDER BY id DESC LIMIT ?').all(r.id, EVENTS_SHOWN)
            .map((e) => ({ kind: e.kind, detail: e.detail, by: e.by_label, at: e.at }));
        return { ...rowOf(r, nowMs), events };
    }
    // Las acciones del equipo piden permiso VIGENTE (la persona lo dio y no lo retiró). Devuelven { error } o { ok, prospect }.
    const guardAct = (id) => {
        const r = getById(id);
        if (!r) return { error: 'NOT_FOUND' };
        if (r.withdrawn_at) return { error: 'WITHDRAWN' };
        if (!r.consent_at) return { error: 'NO_CONSENT' };
        return { row: r };
    };
    const markContact = db.transaction((id, note, by, nowMs = Date.now()) => {
        const g = guardAct(id); if (g.error) return g;
        const n = readNote(note); if (n.error) return n;
        const now = isoNow(nowMs);
        db.prepare("UPDATE umbral_prospects SET contacted_at = ?, status = CASE WHEN status IN ('new', 'no_interest') THEN 'contacted' ELSE status END, updated_at = ? WHERE id = ?").run(now, now, g.row.id);
        addEvent(g.row.id, 'contact', n.note, by, now);
        return { ok: true, prospect: detail(g.row.id, nowMs) };
    });
    const scheduleFollowUp = db.transaction((id, date, note, by, nowMs = Date.now()) => {
        const g = guardAct(id); if (g.error) return g;
        const n = readNote(note); if (n.error) return n;
        const d = date == null ? '' : String(date);
        if (d !== '') {
            if (!isDate(d)) return { error: 'DATE' };
            if (d < mxToday(nowMs)) return { error: 'DATE_PAST' };
            if (Date.parse(`${d}T00:00:00Z`) > nowMs + FOLLOW_MAX_DAYS * DAY_MS) return { error: 'DATE_FAR' };
        }
        const now = isoNow(nowMs);
        db.prepare('UPDATE umbral_prospects SET next_follow_up = ?, updated_at = ? WHERE id = ?').run(d, now, g.row.id);
        addEvent(g.row.id, 'follow_up', d ? `${d}${n.note ? ` · ${n.note}` : ''}` : n.note, by, now);
        return { ok: true, prospect: detail(g.row.id, nowMs) };
    });
    // El estado de SEGUIMIENTO que pone el equipo a mano: contratado, sin interés o nuevo (reabrir). No da acceso a nada: el acceso se confirma en «Cobro del servicio».
    const setStatus = db.transaction((id, status, note, by, nowMs = Date.now()) => {
        const g = guardAct(id); if (g.error) return g;
        if (!SET_STATUSES.includes(status)) return { error: 'STATUS' };
        const n = readNote(note); if (n.error) return n;
        const now = isoNow(nowMs);
        db.prepare("UPDATE umbral_prospects SET status = ?, next_follow_up = CASE WHEN ? IN ('contracted', 'no_interest') THEN '' ELSE next_follow_up END, updated_at = ? WHERE id = ?").run(status, status, now, g.row.id);
        addEvent(g.row.id, 'status', `${status}${n.note ? ` · ${n.note}` : ''}`, by, now);
        return { ok: true, prospect: detail(g.row.id, nowMs) };
    });

    // Borrar la cuenta: sus filas se van con ON DELETE CASCADE; el enganche es por si una base vieja no tuviera activas las llaves foráneas
    const deleteAllOf = (personId) => {
        db.prepare('DELETE FROM umbral_prospect_events WHERE prospect_id IN (SELECT id FROM umbral_prospects WHERE person_id = ?)').run(personId);
        return db.prepare('DELETE FROM umbral_prospects WHERE person_id = ?').run(personId);
    };
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAllOf);

    // Los prospectos que ya existían antes de esta pieza (pruebas y solicitudes de contratar hechas antes) se anotan UNA vez, sin permiso de contacto
    const backfill = () => {
        const now = isoNow();
        db.prepare(`INSERT OR IGNORE INTO umbral_prospects (person_id, service, origin, status, created_at, updated_at)
            SELECT a.person_id, a.service, CASE WHEN a.request_status != '' THEN 'contract' ELSE 'trial' END, CASE WHEN a.request_status = 'requested' THEN 'new' ELSE 'trial' END, ?, ?
            FROM umbral_service_access a WHERE a.service IN (${SERVICES.filter((s) => READY[s]).map((s) => `'${s}'`).join(',')}) AND (a.trial_started_at != '' OR a.request_status != '')`).run(now, now);
    };
    backfill();

    return { SERVICES, isService, isReady, requestContact, withdrawContact, contactFor, onTrial, onContractRequest, list, detail, markContact, scheduleFollowUp, setStatus, deleteAllOf };
};
module.exports.STATUSES = STATUSES;
module.exports.SET_STATUSES = SET_STATUSES;
module.exports.ORIGINS = ORIGINS;
module.exports.PREFS = PREFS;
module.exports.limits = { EMAIL_MAX, NOTE_MAX, LIST_MAX, FOLLOW_MAX_DAYS };
module.exports.readContactInput = readContactInput;
module.exports.readNote = readNote;
module.exports.maskPhone = maskPhone;
module.exports.showPhone = showPhone;
