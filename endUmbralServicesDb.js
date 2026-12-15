'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · «Probar mes de prueba» y «Contratar» de cada servicio de la App 2 (Daniel, 2026-12-15: «que la opción de cada una diga probar mes de prueba y contratar, y al dar clic ya salga la opción de cobro»
// y «que no tenga que habilitar en SaaS para todos... sino usar su mes de prueba»). Dos tablas y UNA sola puerta:
//
//   umbral_service_settings   CONFIGURACIÓN de cada servicio (la captura el equipo de SGN en la Web › UMBRAL › «Cobro del servicio»): plan, precio al mes (sin precio = «Sin definir»), días de prueba (30 de fábrica,
//                             1 a 90), «cómo se paga» (texto libre que escribe SGN: aquí nunca hay números de tarjeta ni de cuenta) y «cerrar a todas las personas» (emergencia). Se CONSERVA en el Reinicio del Sistema.
//   umbral_service_access     LO QUE HIZO CADA PERSONA con cada servicio (una fila por persona y servicio): cuándo empezó su prueba (UNA sola vez; repetir no la reinicia), si pidió contratar, si el equipo lo confirmó
//                             o lo rechazó y hasta qué fecha quedó contratado. Son CAPTURAS: se borran con la persona (ON DELETE CASCADE) y con el Reinicio del Sistema.
//
// SGN no cobra ni guarda tarjetas aquí: «Contratar» solo crea una SOLICITUD que el equipo confirma a mano (con una fecha «hasta»). Nada de esto mueve dinero.
//
// LA PUERTA (`can(personId, service)`) = el servicio NO está cerrado (por el botón «cerrado a todas»; el interruptor viejo en CERRADO YA NO cierra: nació apagado y quedaba en «cerrado» con solo apagarlo una vez) Y la persona tiene (prueba vigente O contratado vigente O el servicio
// está abierto para todas con el interruptor viejo). Los interruptores globales viejos NO se borraron: «ausente» (nunca se tocó) ya no bloquea la prueba, «abierto» sigue significando «para todas las personas, sin
// prueba» y «cerrado» ya NO bloquea la prueba ni el contrato (solo se muestra en la pantalla de cobro; para cerrar un servicio se usa «Cerrar este servicio a todas las personas»). Al terminar la prueba el servicio queda CERRADO para esa persona sin borrar sus datos; «Mis datos» (descargar y borrar) nunca pasa por aquí.
//
// Horas en UTC al guardar. Un contrato «hasta el AAAA-MM-DD» vale hasta el FIN de ese día en la Ciudad de México (UTC-6, sin horario de verano): se guarda la fecha tal cual y se compara con ese corte.
// ---------------------------------------------------------------------------

// Los siete servicios que pidió Daniel, en el orden de la pantalla «Servicios». `ready` = ya hay algo que abrir; connect y gps todavía no.
const SERVICES = ['finance', 'invoices', 'connect', 'gps', 'invest', 'loans', 'spaces'];
const READY = { finance: true, invoices: true, connect: false, gps: false, invest: true, loans: true, spaces: true };
// El interruptor GLOBAL viejo de cada servicio (system_state: '1' = abierto para todas, '0' = apagado (ya NO bloquea nada: solo se muestra), sin fila = nunca se tocó). Préstamos cuelga además de «Oportunidades» (invest).
const OLD_SWITCH = { finance: 'mi_finance_enabled', invoices: 'mi_inv_enabled', invest: 'mi_opp_enabled', loans: 'mi_loan_enabled', spaces: 'mi_space_enabled' };
const PARENT_SWITCH = { loans: 'mi_opp_enabled' };

const TRIAL_DEFAULT = 30;
const TRIAL_MIN = 1;
const TRIAL_MAX = 90;
const PLAN_DEFAULT = 'Mensual';
const PLAN_MAX = 30;
const HOW_MAX = 300;
const PRICE_MAX_CENTS = 99999999; // 999,999.99
const CURRENCY = 'MXN';
const DAY_MS = 86400000;
const MX_OFFSET_MS = 6 * 3600 * 1000; // la Ciudad de México es UTC-6 todo el año

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
// El fin (UTC) del día «AAAA-MM-DD» en la Ciudad de México
const endOfMxDay = (date) => Date.parse(`${date}T23:59:59Z`) + MX_OFFSET_MS;

// «Cómo se paga» es un texto que escribe el equipo, pero nunca debe llevar un número de tarjeta o de cuenta: se rechaza 13 o más dígitos seguidos (con o sin espacios, puntos o guiones entre ellos).
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);

function readSettings(body) {
    const b = body && typeof body === 'object' ? body : {};
    const out = {};
    if (b.planName !== undefined) {
        if (typeof b.planName !== 'string') return { error: 'PLAN' }; // un objeto o un número no es un nombre de plan
        const v = oneLine(b.planName);
        if (!v || chars(v) > PLAN_MAX) return { error: 'PLAN' };
        out.planName = v;
    }
    if (b.price !== undefined) {
        if (b.price === null || b.price === '') out.priceCents = null;
        else {
            const t = String(b.price).trim().replace(/^\$/, '').replace(/,/g, '');
            if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return { error: 'PRICE' };
            const cents = Math.round(Number(t) * 100);
            if (!Number.isFinite(cents) || cents < 0 || cents > PRICE_MAX_CENTS) return { error: 'PRICE' };
            out.priceCents = cents;
        }
    }
    if (b.trialDays !== undefined) {
        const n = typeof b.trialDays === 'string' && /^\d{1,3}$/.test(b.trialDays.trim()) ? Number(b.trialDays) : b.trialDays;
        if (!Number.isInteger(n) || n < TRIAL_MIN || n > TRIAL_MAX) return { error: 'TRIAL_DAYS' };
        out.trialDays = n;
    }
    if (b.howToPay !== undefined) {
        if (b.howToPay !== null && typeof b.howToPay !== 'string') return { error: 'HOW' }; // solo texto (vacío o null = «Por definir»)
        const v = oneLine(b.howToPay);
        if (chars(v) > HOW_MAX) return { error: 'HOW_LONG' };
        if (looksLikeLongNumber(v)) return { error: 'HOW_NUMBER' };
        out.howToPay = v;
    }
    if (b.closedAll !== undefined) {
        if (typeof b.closedAll !== 'boolean') return { error: 'CLOSED' };
        out.closedAll = b.closedAll;
    }
    return { fields: out };
}

module.exports = function createEndUmbralServicesDb(db, { endPersons } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_service_settings (
            service      TEXT PRIMARY KEY,
            plan_name    TEXT NOT NULL DEFAULT '${PLAN_DEFAULT}',
            price_cents  INTEGER,
            currency     TEXT NOT NULL DEFAULT '${CURRENCY}',
            trial_days   INTEGER NOT NULL DEFAULT ${TRIAL_DEFAULT},
            how_to_pay   TEXT NOT NULL DEFAULT '',
            closed_all   INTEGER NOT NULL DEFAULT 0,
            updated_at   TEXT NOT NULL DEFAULT '',
            updated_by   TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS umbral_service_access (
            id               INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id        INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            service          TEXT NOT NULL,
            trial_started_at TEXT NOT NULL DEFAULT '',
            trial_ends_at    TEXT NOT NULL DEFAULT '',
            request_status   TEXT NOT NULL DEFAULT '',
            requested_at     TEXT NOT NULL DEFAULT '',
            decided_at       TEXT NOT NULL DEFAULT '',
            decided_by       TEXT NOT NULL DEFAULT '',
            contracted_until TEXT NOT NULL DEFAULT '',
            created_at       TEXT NOT NULL,
            updated_at       TEXT NOT NULL,
            UNIQUE (person_id, service)
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_access_service ON umbral_service_access (service, request_status);
    `);

    const isService = (svc) => typeof svc === 'string' && SERVICES.includes(svc);
    const mapSettings = (service, r) => ({
        service, planName: r ? r.plan_name : PLAN_DEFAULT, priceCents: r && r.price_cents != null ? r.price_cents : null, currency: CURRENCY, trialDays: r ? r.trial_days : TRIAL_DEFAULT,
        howToPay: r ? r.how_to_pay : '', closedAll: !!(r && r.closed_all), updatedAt: r ? r.updated_at : '', updatedBy: r ? r.updated_by : '', ready: !!READY[service],
    });
    const getSettings = (service) => mapSettings(service, db.prepare('SELECT * FROM umbral_service_settings WHERE service = ?').get(String(service)));
    function saveSettings(service, fields, by) {
        if (!isService(service)) return null;
        const cur = getSettings(service);
        const next = { ...cur, ...fields };
        db.prepare(`INSERT INTO umbral_service_settings (service, plan_name, price_cents, currency, trial_days, how_to_pay, closed_all, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(service) DO UPDATE SET plan_name = excluded.plan_name, price_cents = excluded.price_cents, trial_days = excluded.trial_days, how_to_pay = excluded.how_to_pay, closed_all = excluded.closed_all,
            updated_at = excluded.updated_at, updated_by = excluded.updated_by`).run(service, next.planName, next.priceCents, CURRENCY, next.trialDays, next.howToPay, next.closedAll ? 1 : 0, nowIso(), String(by || '').slice(0, 120));
        return getSettings(service);
    }

    // El interruptor global VIEJO de un servicio, solo para informar: 'open' (para todas), 'closed' (apagado; no bloquea) o 'unset' (nunca se tocó). SOLO 'open' cambia el acceso (open_all).
    const switchValue = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const stateOf = (key) => { const v = switchValue(key); return v === '1' ? 'open' : v === '0' ? 'closed' : 'unset'; };
    function oldSwitch(service) {
        const own = OLD_SWITCH[service] ? stateOf(OLD_SWITCH[service]) : 'unset';
        const parent = PARENT_SWITCH[service] ? stateOf(PARENT_SWITCH[service]) : null;
        if (own === 'closed' || parent === 'closed') return 'closed';
        if (own === 'open' && (parent === null || parent === 'open')) return 'open';
        return 'unset';
    }

    const getRow = (personId, service) => db.prepare('SELECT * FROM umbral_service_access WHERE person_id = ? AND service = ?').get(Number(personId) || 0, String(service)) || null;
    // Lo que se sabe de una persona con un servicio, AHORA. `access` es la puerta; `state` es lo que la ficha cuenta:
    //   closed (cerrado), open_all (abierto para todas), contracted, trial, requested (pidió contratar, sin acceso), trial_ended, contract_ended, rejected (le dijeron que no) o none (nunca ha hecho nada).
    function accessFor(personId, service, nowMs = Date.now()) {
        const set = getSettings(service);
        const row = getRow(personId, service);
        const sw = oldSwitch(service);
        const trialStarted = !!(row && row.trial_started_at);
        const trialEndsMs = trialStarted ? Date.parse(row.trial_ends_at) : 0;
        const trialLive = trialStarted && trialEndsMs > nowMs;
        const until = row ? row.contracted_until : '';
        const contractLive = !!until && endOfMxDay(until) > nowMs;
        const requestStatus = row ? row.request_status : '';
        const out = {
            service, ready: !!READY[service], closedAll: set.closedAll, oldSwitch: sw, trialUsed: trialStarted, trialDays: set.trialDays, trialDaysLeft: trialLive ? Math.max(1, Math.ceil((trialEndsMs - nowMs) / DAY_MS)) : 0,
            trialEndsAt: trialStarted ? row.trial_ends_at : '', contractedUntil: until, requested: requestStatus === 'requested', requestedAt: row ? row.requested_at : '', rejected: requestStatus === 'rejected',
        };
        if (!READY[service]) return { ...out, state: 'not_ready', access: false };
        if (set.closedAll) return { ...out, state: 'closed', access: false }; // el interruptor viejo apagado ('closed') NO cierra: la prueba y el contrato siguen disponibles
        if (sw === 'open') return { ...out, state: 'open_all', access: true };
        if (contractLive) return { ...out, state: 'contracted', access: true };
        if (trialLive) return { ...out, state: 'trial', access: true };
        if (requestStatus === 'requested') return { ...out, state: 'requested', access: false };
        if (until) return { ...out, state: 'contract_ended', access: false };
        if (trialStarted) return { ...out, state: requestStatus === 'rejected' ? 'rejected' : 'trial_ended', access: false };
        return { ...out, state: requestStatus === 'rejected' ? 'rejected' : 'none', access: false };
    }
    const can = (personId, service, nowMs) => (isService(service) ? accessFor(personId, service, nowMs).access : false);

    const upsertRow = (personId, service) => {
        const now = nowIso();
        db.prepare('INSERT OR IGNORE INTO umbral_service_access (person_id, service, created_at, updated_at) VALUES (?, ?, ?, ?)').run(personId, service, now, now);
        return getRow(personId, service);
    };
    // Empezar la prueba: UNA sola vez por persona y servicio. Repetir NO la reinicia ni la alarga (devuelve already:true con lo que ya había).
    const startTrial = db.transaction((personId, service, nowMs = Date.now()) => {
        if (!isService(service)) return { error: 'NOT_FOUND' };
        const cur = accessFor(personId, service, nowMs);
        if (!cur.ready) return { error: 'NOT_READY' };
        if (cur.state === 'closed') return { error: 'CLOSED' };
        if (cur.state === 'open_all') return { error: 'ALREADY_OPEN' };
        if (cur.state === 'contracted') return { error: 'ALREADY_CONTRACTED' };
        if (cur.trialUsed) return { already: true, access: cur };
        const set = getSettings(service);
        const row = upsertRow(personId, service);
        const startedAt = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const endsAt = new Date(nowMs + set.trialDays * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');
        db.prepare("UPDATE umbral_service_access SET trial_started_at = ?, trial_ends_at = ?, updated_at = ? WHERE id = ? AND trial_started_at = ''").run(startedAt, endsAt, nowIso(), row.id);
        return { started: true, access: accessFor(personId, service, nowMs) };
    });
    // «Contratar»: crea una SOLICITUD (no cobra nada). Repetir mientras está solicitada no cambia nada.
    const requestContract = db.transaction((personId, service, nowMs = Date.now()) => {
        if (!isService(service)) return { error: 'NOT_FOUND' };
        const cur = accessFor(personId, service, nowMs);
        if (!cur.ready) return { error: 'NOT_READY' };
        if (cur.state === 'closed') return { error: 'CLOSED' };
        if (cur.state === 'open_all') return { error: 'ALREADY_OPEN' };
        if (cur.state === 'contracted') return { error: 'ALREADY_CONTRACTED' };
        if (cur.requested) return { already: true, access: cur };
        const row = upsertRow(personId, service);
        const now = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        db.prepare("UPDATE umbral_service_access SET request_status = 'requested', requested_at = ?, decided_at = '', decided_by = '', updated_at = ? WHERE id = ?").run(now, now, row.id);
        return { requested: true, access: accessFor(personId, service, nowMs) };
    });

    // ---- lo que ve el equipo de SGN (pantalla «Cobro del servicio»): solo conteos y, para confirmar, el nombre y el celular tapado de la persona; nunca datos de sus servicios ----
    function counts(service, nowMs = Date.now()) {
        const now = new Date(nowMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const rows = db.prepare('SELECT * FROM umbral_service_access WHERE service = ?').all(String(service));
        let trialsActive = 0; let contracted = 0; let pending = 0; let expired = 0;
        for (const r of rows) {
            const contractLive = !!r.contracted_until && endOfMxDay(r.contracted_until) > nowMs;
            const trialLive = !!r.trial_started_at && r.trial_ends_at > now;
            if (contractLive) contracted += 1; else if (trialLive) trialsActive += 1;
            if (r.request_status === 'requested') pending += 1;
            if (!contractLive && !trialLive && (r.trial_started_at || r.contracted_until)) expired += 1;
        }
        return { trialsActive, contracted, pending, expired, people: rows.length };
    }
    // A quien atiende las solicitudes solo se le da lo MÍNIMO: el nombre y el celular TAPADO (••••1234), como en el Soporte de Mi cartera. Nunca el celular completo ni nada de lo que la persona captura.
    const hideDigits = (phone) => { const d = String(phone || '').replace(/\D+/g, ''); return d.length > 4 ? `••••${d.slice(-4)}` : '••••'; };
    const maskOf = endPersons && typeof endPersons.maskPhone === 'function' ? endPersons.maskPhone : hideDigits;
    const listPending = (service) => db.prepare(`SELECT a.id, a.requested_at, p.name, p.phone FROM umbral_service_access a JOIN ec_persons p ON p.id = a.person_id
        WHERE a.service = ? AND a.request_status = 'requested' ORDER BY a.requested_at, a.id LIMIT 200`).all(String(service)).map((r) => ({ id: r.id, name: r.name, phoneMasked: maskOf(r.phone), requestedAt: r.requested_at }));
    const getRequest = (id) => db.prepare("SELECT a.*, p.name FROM umbral_service_access a JOIN ec_persons p ON p.id = a.person_id WHERE a.id = ? AND a.request_status = 'requested'").get(Number(id) || 0) || null;
    function confirmRequest(id, until, by) {
        if (!isDate(until)) return { error: 'DATE' };
        const row = getRequest(id);
        if (!row) return { error: 'NOT_FOUND' };
        if (endOfMxDay(until) <= Date.now()) return { error: 'DATE_PAST' };
        if (Date.parse(`${until}T00:00:00Z`) > Date.now() + 3660 * DAY_MS) return { error: 'DATE_FAR' };
        const now = nowIso();
        db.prepare("UPDATE umbral_service_access SET request_status = 'confirmed', contracted_until = ?, decided_at = ?, decided_by = ?, updated_at = ? WHERE id = ?").run(until, now, String(by || '').slice(0, 120), now, row.id);
        return { ok: true, service: row.service, personId: row.person_id };
    }
    function rejectRequest(id, by) {
        const row = getRequest(id);
        if (!row) return { error: 'NOT_FOUND' };
        const now = nowIso();
        db.prepare("UPDATE umbral_service_access SET request_status = 'rejected', decided_at = ?, decided_by = ?, updated_at = ? WHERE id = ?").run(now, String(by || '').slice(0, 120), now, row.id);
        return { ok: true, service: row.service, personId: row.person_id };
    }
    // Borrar la cuenta: sus filas se van con ON DELETE CASCADE; el enganche es por si una base vieja no tuviera activas las llaves foráneas
    const deleteAllOf = (personId) => db.prepare('DELETE FROM umbral_service_access WHERE person_id = ?').run(personId);
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAllOf);

    return { SERVICES, READY, isService, getSettings, saveSettings, accessFor, can, startTrial, requestContract, oldSwitch, counts, listPending, getRequest, confirmRequest, rejectRequest, deleteAllOf };
};
module.exports.SERVICES = SERVICES;
module.exports.READY = READY;
module.exports.readSettings = readSettings;
module.exports.looksLikeLongNumber = looksLikeLongNumber;
module.exports.limits = { TRIAL_DEFAULT, TRIAL_MIN, TRIAL_MAX, PLAN_DEFAULT, PLAN_MAX, HOW_MAX, PRICE_MAX_CENTS, CURRENCY };
module.exports.isDate = isDate;
