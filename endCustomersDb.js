'use strict';
// ---------------------------------------------------------------------------
// «Mis clientes» · app del cliente final: las tablas (ec_*) y el acceso a ellas. db.js lo carga con UNA línea y exporta `endCustomers` (ver el final de db.js).
//   ec_settings      una fila por negocio: el token aleatorio y permanente del QR, el giro y el horario semanal
//   ec_services      lo que el negocio ofrece (nombre, duración, precio)
//   ec_staff         quién atiende (barberos)
//   ec_customers     los clientes finales (celular + PIN con hash; NO son usuarios del sistema)
//   ec_sessions      un token por aparato (solo la huella); 90 días
//   ec_appointments  las citas, con una foto del nombre/precio/duración del momento (si luego cambian, la cita no)
// Las horas se guardan en UTC (starts_at/ends_at) y se muestran en la zona del negocio (clients.time_zone). Reglas de horas libres: endCustomers.js
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');

module.exports = function createEndCustomersDb(db, { getClientById }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_settings (
            client_id        INTEGER PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
            token            TEXT NOT NULL UNIQUE,
            giro             TEXT NOT NULL DEFAULT 'barber',
            schedule         TEXT NOT NULL DEFAULT '',
            created_at       TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at       TEXT,
            updated_by       TEXT NOT NULL DEFAULT '',
            token_changed_at TEXT,
            token_changed_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS ec_services (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            name         TEXT NOT NULL,
            duration_min INTEGER NOT NULL,
            price        REAL NOT NULL DEFAULT 0,
            active       INTEGER NOT NULL DEFAULT 1,
            created_at   TEXT NOT NULL DEFAULT (datetime('now')),
            created_by   TEXT NOT NULL DEFAULT '',
            updated_at   TEXT,
            updated_by   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_services_client ON ec_services(client_id);
        CREATE TABLE IF NOT EXISTS ec_staff (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            active     INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            created_by TEXT NOT NULL DEFAULT '',
            updated_at TEXT,
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_staff_client ON ec_staff(client_id);
        CREATE TABLE IF NOT EXISTS ec_customers (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id       INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            name            TEXT NOT NULL,
            phone           TEXT NOT NULL,
            pin_hash        TEXT NOT NULL,
            failed_attempts INTEGER NOT NULL DEFAULT 0,
            locked_until    TEXT,
            created_at      TEXT NOT NULL DEFAULT (datetime('now')),
            last_login_at   TEXT,
            UNIQUE(client_id, phone)
        );
        CREATE TABLE IF NOT EXISTS ec_sessions (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            customer_id  INTEGER NOT NULL REFERENCES ec_customers(id) ON DELETE CASCADE,
            token_hash   TEXT NOT NULL UNIQUE,
            created_at   TEXT NOT NULL DEFAULT (datetime('now')),
            expires_at   TEXT NOT NULL,
            last_used_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_sessions_customer ON ec_sessions(customer_id);
        CREATE TABLE IF NOT EXISTS ec_appointments (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            customer_id    INTEGER REFERENCES ec_customers(id) ON DELETE SET NULL,
            service_id     INTEGER,
            staff_id       INTEGER,
            starts_at      TEXT NOT NULL,
            ends_at        TEXT NOT NULL,
            status         TEXT NOT NULL DEFAULT 'pending',
            service_name   TEXT NOT NULL DEFAULT '',
            service_price  REAL NOT NULL DEFAULT 0,
            duration_min   INTEGER NOT NULL DEFAULT 0,
            staff_name     TEXT NOT NULL DEFAULT '',
            customer_name  TEXT NOT NULL DEFAULT '',
            customer_phone TEXT NOT NULL DEFAULT '',
            cancelled_by   TEXT NOT NULL DEFAULT '',
            created_at     TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at     TEXT,
            updated_by     TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_appt_client_time ON ec_appointments(client_id, starts_at);
        CREATE INDEX IF NOT EXISTS idx_ec_appt_customer ON ec_appointments(customer_id);
    `);

    // Sucursal y moneda de la cita (Daniel, 2026-12-11). Se guardan como foto del momento, igual que el nombre y el precio del servicio: si luego la sucursal cambia de nombre o el plan cambia de moneda, la cita no cambia.
    // Las citas anteriores quedan sin sucursal y en pesos (así se mostraban hasta hoy).
    const apptCols = db.prepare('PRAGMA table_info(ec_appointments)').all().map((c) => c.name);
    if (!apptCols.includes('site_id')) db.exec('ALTER TABLE ec_appointments ADD COLUMN site_id INTEGER');
    if (!apptCols.includes('site_name')) db.exec("ALTER TABLE ec_appointments ADD COLUMN site_name TEXT NOT NULL DEFAULT ''");
    if (!apptCols.includes('currency')) db.exec("ALTER TABLE ec_appointments ADD COLUMN currency TEXT NOT NULL DEFAULT 'MXN'");

    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const zoneOf = (clientId) => { const c = getClientById(clientId); return ec.safeZone((c && c.time_zone) || ec.DEFAULT_TIME_ZONE); };

    // ---- moneda y sucursales ----
    // La moneda es la del plan que tiene contratado el negocio (clients.plan guarda el NOMBRE del plan, como en el resto del sistema). Sin plan o con una moneda rara: pesos.
    function currencyOf(clientId) {
        const c = getClientById(clientId);
        if (!c || !c.plan) return ec.DEFAULT_CURRENCY;
        const row = db.prepare('SELECT currency FROM plans WHERE name = ?').get(c.plan);
        return ec.safeCurrency(row && row.currency);
    }
    // Las sucursales son los sitios ACTIVOS del negocio (client_sites; los de la cuenta de capacitación no cuentan). Se nombran por su sucursal y, si no tiene nombre, por su código.
    function listBranches(clientId) {
        return db.prepare("SELECT id, code, sucursal FROM client_sites WHERE client_id = ? AND is_test_data = 0 AND status = 'active'").all(clientId)
            .map((r) => ({ id: r.id, name: String(r.sucursal || '').trim() || r.code }))
            .sort((a, b) => a.name.localeCompare(b.name, 'es') || a.id - b.id);
    }

    // ---- ajustes del negocio ----
    function mapSettings(r) {
        if (!r) return null;
        return { clientId: r.client_id, token: r.token, giro: ec.EC_GIROS[r.giro] ? r.giro : ec.DEFAULT_GIRO, schedule: ec.parseSchedule(r.schedule), createdAt: r.created_at, updatedAt: r.updated_at, updatedBy: r.updated_by, tokenChangedAt: r.token_changed_at, tokenChangedBy: r.token_changed_by };
    }
    const getSettings = (clientId) => mapSettings(db.prepare('SELECT * FROM ec_settings WHERE client_id = ?').get(clientId));
    const getSettingsByToken = (token) => (ec.isToken(token) ? mapSettings(db.prepare('SELECT * FROM ec_settings WHERE token = ?').get(String(token))) : null);
    // La primera vez que el negocio abre su pantalla se le arma su QR (token) y su horario de partida.
    function ensureSettings(clientId) {
        const existing = getSettings(clientId);
        if (existing) return existing;
        db.prepare('INSERT INTO ec_settings (client_id, token, giro, schedule) VALUES (?, ?, ?, ?)').run(clientId, ec.newToken(), ec.DEFAULT_GIRO, JSON.stringify(ec.defaultSchedule()));
        return getSettings(clientId);
    }
    function saveSchedule(clientId, schedule, by) {
        db.prepare("UPDATE ec_settings SET schedule = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ?").run(JSON.stringify(schedule), by || '', clientId);
        return getSettings(clientId);
    }
    function saveGiro(clientId, giro, by) {
        db.prepare("UPDATE ec_settings SET giro = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ?").run(giro, by || '', clientId);
        return getSettings(clientId);
    }
    // «Cambiar el QR»: el token anterior deja de servir. Solo a propósito (el QR impreso no debe cambiar solo).
    function regenerateToken(clientId, by) {
        db.prepare("UPDATE ec_settings SET token = ?, token_changed_at = datetime('now'), token_changed_by = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ?").run(ec.newToken(), by || '', by || '', clientId);
        return getSettings(clientId);
    }

    // ---- servicios y equipo ----
    const mapService = (r) => (r ? { id: r.id, clientId: r.client_id, name: r.name, durationMin: r.duration_min, price: r.price, active: !!r.active, createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by } : null);
    const mapStaff = (r) => (r ? { id: r.id, clientId: r.client_id, name: r.name, active: !!r.active, createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by } : null);
    const listServices = (clientId, { onlyActive = false } = {}) => db.prepare(`SELECT * FROM ec_services WHERE client_id = ? ${onlyActive ? 'AND active = 1' : ''} ORDER BY active DESC, name COLLATE NOCASE, id`).all(clientId).map(mapService);
    const getService = (clientId, id) => mapService(db.prepare('SELECT * FROM ec_services WHERE client_id = ? AND id = ?').get(clientId, Number(id) || 0));
    function createService(clientId, { name, durationMin, price }, by) {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_services WHERE client_id = ?').get(clientId).n >= ec.MAX_SERVICES) return { error: 'TOO_MANY' };
        const id = db.prepare('INSERT INTO ec_services (client_id, name, duration_min, price, created_by) VALUES (?, ?, ?, ?, ?)').run(clientId, name, durationMin, price, by || '').lastInsertRowid;
        return { service: getService(clientId, id) };
    }
    function updateService(clientId, id, patch, by) {
        const cur = getService(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const next = { name: patch.name === undefined ? cur.name : patch.name, durationMin: patch.durationMin === undefined ? cur.durationMin : patch.durationMin, price: patch.price === undefined ? cur.price : patch.price, active: patch.active === undefined ? cur.active : !!patch.active };
        db.prepare("UPDATE ec_services SET name = ?, duration_min = ?, price = ?, active = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ? AND id = ?").run(next.name, next.durationMin, next.price, next.active ? 1 : 0, by || '', clientId, cur.id);
        return { before: cur, service: getService(clientId, cur.id) };
    }
    function deleteService(clientId, id) {
        const cur = getService(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (db.prepare('SELECT 1 FROM ec_appointments WHERE client_id = ? AND service_id = ? LIMIT 1').get(clientId, cur.id)) return { error: 'IN_USE', service: cur };
        db.prepare('DELETE FROM ec_services WHERE client_id = ? AND id = ?').run(clientId, cur.id);
        return { service: cur };
    }
    const listStaff = (clientId, { onlyActive = false } = {}) => db.prepare(`SELECT * FROM ec_staff WHERE client_id = ? ${onlyActive ? 'AND active = 1' : ''} ORDER BY active DESC, name COLLATE NOCASE, id`).all(clientId).map(mapStaff);
    const getStaff = (clientId, id) => mapStaff(db.prepare('SELECT * FROM ec_staff WHERE client_id = ? AND id = ?').get(clientId, Number(id) || 0));
    function createStaff(clientId, { name }, by) {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_staff WHERE client_id = ?').get(clientId).n >= ec.MAX_STAFF) return { error: 'TOO_MANY' };
        const id = db.prepare('INSERT INTO ec_staff (client_id, name, created_by) VALUES (?, ?, ?)').run(clientId, name, by || '').lastInsertRowid;
        return { member: getStaff(clientId, id) };
    }
    function updateStaff(clientId, id, patch, by) {
        const cur = getStaff(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const next = { name: patch.name === undefined ? cur.name : patch.name, active: patch.active === undefined ? cur.active : !!patch.active };
        db.prepare("UPDATE ec_staff SET name = ?, active = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ? AND id = ?").run(next.name, next.active ? 1 : 0, by || '', clientId, cur.id);
        return { before: cur, member: getStaff(clientId, cur.id) };
    }
    function deleteStaff(clientId, id) {
        const cur = getStaff(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (db.prepare('SELECT 1 FROM ec_appointments WHERE client_id = ? AND staff_id = ? LIMIT 1').get(clientId, cur.id)) return { error: 'IN_USE', member: cur };
        db.prepare('DELETE FROM ec_staff WHERE client_id = ? AND id = ?').run(clientId, cur.id);
        return { member: cur };
    }

    // ---- clientes finales y sus sesiones ----
    const mapCustomer = (r) => (r ? { id: r.id, clientId: r.client_id, name: r.name, phone: r.phone, pinHash: r.pin_hash, failedAttempts: r.failed_attempts, lockedUntil: r.locked_until, createdAt: r.created_at, lastLoginAt: r.last_login_at } : null);
    const getCustomer = (clientId, id) => mapCustomer(db.prepare('SELECT * FROM ec_customers WHERE client_id = ? AND id = ?').get(clientId, Number(id) || 0));
    const findCustomerByPhone = (clientId, phone) => mapCustomer(db.prepare('SELECT * FROM ec_customers WHERE client_id = ? AND phone = ?').get(clientId, phone));
    function createCustomer(clientId, { name, phone, pinHash }) {
        if (findCustomerByPhone(clientId, phone)) return { error: 'PHONE_TAKEN' };
        const id = db.prepare('INSERT INTO ec_customers (client_id, name, phone, pin_hash, last_login_at) VALUES (?, ?, ?, ?, datetime(\'now\'))').run(clientId, name, phone, pinHash).lastInsertRowid;
        return { customer: getCustomer(clientId, id) };
    }
    // Un intento fallido: a los PIN_MAX_FAILS se bloquea PIN_LOCK_MINUTES. Devuelve el cliente ya actualizado.
    function registerFailedLogin(customer) {
        const fails = customer.failedAttempts + 1;
        const lock = fails >= ec.PIN_MAX_FAILS ? new Date(Date.now() + ec.PIN_LOCK_MINUTES * 60000).toISOString() : null;
        db.prepare('UPDATE ec_customers SET failed_attempts = ?, locked_until = ? WHERE id = ?').run(lock ? 0 : fails, lock, customer.id);
        return getCustomer(customer.clientId, customer.id);
    }
    const resetFailedLogin = (customer) => db.prepare("UPDATE ec_customers SET failed_attempts = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?").run(customer.id);
    const isLocked = (customer) => !!(customer.lockedUntil && Date.parse(customer.lockedUntil) > Date.now());
    function updateCustomerPin(customer, pinHash) { db.prepare('UPDATE ec_customers SET pin_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?').run(pinHash, customer.id); }
    function createSession(clientId, customerId) {
        const token = ec.newSessionToken();
        const expires = new Date(Date.now() + ec.SESSION_DAYS * 86400000).toISOString();
        db.prepare('INSERT INTO ec_sessions (client_id, customer_id, token_hash, expires_at, last_used_at) VALUES (?, ?, ?, ?, datetime(\'now\'))').run(clientId, customerId, ec.hashSessionToken(token), expires);
        return token;
    }
    // El cliente de un token (solo del negocio del QR); null si no existe o venció.
    function getSessionCustomer(clientId, token) {
        if (!token || String(token).length > 100) return null;
        const row = db.prepare('SELECT * FROM ec_sessions WHERE token_hash = ? AND client_id = ?').get(ec.hashSessionToken(token), clientId);
        if (!row || Date.parse(row.expires_at) <= Date.now()) return null;
        return getCustomer(clientId, row.customer_id);
    }
    const deleteSession = (token) => db.prepare('DELETE FROM ec_sessions WHERE token_hash = ?').run(ec.hashSessionToken(token));
    const purgeExpiredSessions = () => db.prepare('DELETE FROM ec_sessions WHERE expires_at < ?').run(new Date().toISOString()).changes;

    // ---- citas ----
    function mapAppointment(r, tz) {
        if (!r) return null;
        const startMs = ec.msFromIso(r.starts_at); const endMs = ec.msFromIso(r.ends_at);
        const s = ec.utcMsToLocal(tz, startMs); const e = ec.utcMsToLocal(tz, endMs);
        return {
            id: r.id, clientId: r.client_id, customerId: r.customer_id, serviceId: r.service_id, staffId: r.staff_id, status: r.status, startsAt: r.starts_at, endsAt: r.ends_at,
            date: s.date, time: s.time, endTime: e.time, serviceName: r.service_name, price: r.service_price, durationMin: r.duration_min, staffName: r.staff_name,
            siteId: r.site_id || null, siteName: r.site_name || '', currency: ec.safeCurrency(r.currency),
            customerName: r.customer_name, customerPhone: r.customer_phone, cancelledBy: r.cancelled_by, createdAt: r.created_at, updatedAt: r.updated_at, updatedBy: r.updated_by,
        };
    }
    const getAppointment = (clientId, id) => mapAppointment(db.prepare('SELECT * FROM ec_appointments WHERE client_id = ? AND id = ?').get(clientId, Number(id) || 0), zoneOf(clientId));
    // Lo que ocupa la agenda en una ventana UTC (para calcular horas libres)
    function busyBetween(clientId, fromIso, toIso) {
        return db.prepare(`SELECT staff_id, starts_at, ends_at FROM ec_appointments WHERE client_id = ? AND status IN ('pending','confirmed') AND starts_at < ? AND ends_at > ?`).all(clientId, toIso, fromIso)
            .map((r) => ({ staffId: r.staff_id, startMs: ec.msFromIso(r.starts_at), endMs: ec.msFromIso(r.ends_at) }));
    }
    // Las horas libres de un día. staffId vacío = «cualquiera». → { slots } o { error }
    function slotsFor(clientId, { serviceId, staffId, date, nowMs = Date.now() }) {
        const settings = getSettings(clientId);
        if (!settings) return { error: 'NOT_FOUND' };
        if (!ec.isValidDate(date)) return { error: 'DATE' };
        const service = getService(clientId, serviceId);
        if (!service || !service.active) return { error: 'SERVICE' };
        let staff = listStaff(clientId, { onlyActive: true });
        if (staffId) { staff = staff.filter((s) => s.id === Number(staffId)); if (!staff.length) return { error: 'STAFF' }; }
        if (!staff.length) return { error: 'NO_STAFF' };
        const tz = zoneOf(clientId);
        if (!ec.bookableDates(tz, settings.schedule, nowMs).includes(date)) return { slots: [], tz };
        const dayStart = ec.localToUtcMs(tz, date, '00:00'); const dayEnd = ec.localToUtcMs(tz, ec.addDays(date, 1), '00:00');
        const busy = busyBetween(clientId, ec.isoFromMs(dayStart - 12 * 3600000), ec.isoFromMs(dayEnd + 12 * 3600000));
        const slots = ec.freeSlots({ tz, schedule: settings.schedule, date, durationMin: service.durationMin, staffIds: staff.map((s) => s.id), busy, nowMs });
        return { slots, service, staff, tz, settings };
    }
    // Pedir una cita. Todo en una transacción (la base atiende de uno en uno): se vuelve a revisar que la hora siga libre.
    // Sucursal: con 2 o más sucursales activas hay que escoger una; con una sola (o ninguna) no se pregunta y la cita queda sin sucursal. Una sucursal que no sea de este negocio, que esté inactiva o que no exista se rechaza igual: SITE.
    // El horario y el equipo son del negocio entero (no de cada sucursal): quien atiende no puede estar en dos lugares a la vez, así que la hora que ocupa queda ocupada en todas.
    const book = db.transaction((clientId, customer, { serviceId, staffId, siteId, date, time, nowMs = Date.now() }) => {
        if (!ec.validTime(time)) return { error: 'SLOT_TAKEN' };
        const branches = listBranches(clientId);
        let branch = null;
        if (siteId) { branch = branches.find((b) => b.id === Number(siteId)) || null; if (!branch) return { error: 'SITE' }; }
        else if (branches.length >= 2) return { error: 'SITE' };
        const active = db.prepare(`SELECT COUNT(*) AS n FROM ec_appointments WHERE client_id = ? AND customer_id = ? AND status IN ('pending','confirmed') AND starts_at > ?`).get(clientId, customer.id, ec.isoFromMs(nowMs)).n;
        if (active >= ec.MAX_ACTIVE_APPOINTMENTS) return { error: 'LIMIT' };
        const found = slotsFor(clientId, { serviceId, staffId, date, nowMs });
        if (found.error) return { error: found.error };
        const slot = found.slots.find((s) => s.time === time);
        if (!slot) return { error: 'SLOT_TAKEN' };
        const startsAt = ec.isoFromMs(slot.startMs); const endsAt = ec.isoFromMs(slot.endMs);
        const clash = db.prepare(`SELECT 1 FROM ec_appointments WHERE client_id = ? AND customer_id = ? AND status IN ('pending','confirmed') AND starts_at < ? AND ends_at > ?`).get(clientId, customer.id, endsAt, startsAt);
        if (clash) return { error: 'CUSTOMER_BUSY' };
        const member = found.staff.find((s) => s.id === slot.staffId);
        const id = db.prepare(`INSERT INTO ec_appointments (client_id, customer_id, service_id, staff_id, starts_at, ends_at, status, service_name, service_price, duration_min, staff_name, customer_name, customer_phone, site_id, site_name, currency)
            VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(clientId, customer.id, found.service.id, member.id, startsAt, endsAt, found.service.name, found.service.price, found.service.durationMin, member.name, customer.name, customer.phone, branch ? branch.id : null, branch ? branch.name : '', currencyOf(clientId)).lastInsertRowid;
        return { appointment: getAppointment(clientId, id) };
    });
    // Las citas de un cliente final: próximas (por confirmar o confirmadas que aún no pasan) y las anteriores (últimas 20)
    function listCustomerAppointments(clientId, customerId, nowMs = Date.now()) {
        const tz = zoneOf(clientId);
        const rows = db.prepare('SELECT * FROM ec_appointments WHERE client_id = ? AND customer_id = ? ORDER BY starts_at DESC LIMIT 200').all(clientId, customerId).map((r) => mapAppointment(r, tz));
        const nowIso = ec.isoFromMs(nowMs);
        const upcoming = rows.filter((a) => ec.ACTIVE_STATUSES.includes(a.status) && a.endsAt > nowIso).sort((a, b) => (a.startsAt < b.startsAt ? -1 : 1));
        const past = rows.filter((a) => !upcoming.includes(a)).slice(0, 20);
        return { upcoming, past };
    }
    // Las citas del negocio entre dos fechas locales (inclusive), de la más próxima a la más lejana
    function listAppointments(clientId, { from, to } = {}) {
        const tz = zoneOf(clientId);
        const today = ec.utcMsToLocal(tz, Date.now()).date;
        const f = ec.isValidDate(from) ? from : ec.addDays(today, -14);
        const t = ec.isValidDate(to) ? to : ec.addDays(today, 60);
        const fromIso = ec.isoFromMs(ec.localToUtcMs(tz, f, '00:00')); const toIso = ec.isoFromMs(ec.localToUtcMs(tz, ec.addDays(t, 1), '00:00'));
        return db.prepare('SELECT * FROM ec_appointments WHERE client_id = ? AND starts_at >= ? AND starts_at < ? ORDER BY starts_at, id LIMIT 3000').all(clientId, fromIso, toIso).map((r) => mapAppointment(r, tz));
    }
    // Cambiar el estado (negocio o cliente). Las reglas de cuál cambio vale las pone quien llama; aquí solo se escribe.
    function setAppointmentStatus(clientId, id, status, by, cancelledBy = '') {
        const cur = getAppointment(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        db.prepare("UPDATE ec_appointments SET status = ?, cancelled_by = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ? AND id = ?").run(status, status === 'cancelled' ? cancelledBy : '', by || '', clientId, cur.id);
        return { before: cur, appointment: getAppointment(clientId, cur.id) };
    }
    // «Borrar mi cuenta y mis datos»: lo que sigue por venir se cancela, las citas pierden nombre y celular (quedan para las cuentas del negocio) y el cliente y sus aparatos se borran.
    const deleteCustomer = db.transaction((clientId, customerId) => {
        const nowIso2 = ec.isoFromMs(Date.now());
        db.prepare("UPDATE ec_appointments SET status = 'cancelled', cancelled_by = 'customer', updated_at = datetime('now'), updated_by = '' WHERE client_id = ? AND customer_id = ? AND status IN ('pending','confirmed') AND starts_at > ?").run(clientId, customerId, nowIso2);
        db.prepare("UPDATE ec_appointments SET customer_name = '', customer_phone = '' WHERE client_id = ? AND customer_id = ?").run(clientId, customerId);
        // el historial de cambios también guardó el nombre en el renglón de la cita («Luis · 2026-12-12 13:30») y en quien canceló desde su app: se borra igual (borrar la cuenta = borrar sus datos)
        const scrub = db.prepare("UPDATE data_table_changes SET record_label = '(cuenta borrada)', changed_by = CASE WHEN changed_by LIKE '% (app del cliente)' THEN '(cuenta borrada) (app del cliente)' ELSE changed_by END WHERE client_id = ? AND table_key = 'ec-citas' AND record_id = ?");
        db.prepare('SELECT id FROM ec_appointments WHERE client_id = ? AND customer_id = ?').all(clientId, customerId).forEach((row) => scrub.run(clientId, row.id));
        db.prepare('DELETE FROM ec_customers WHERE client_id = ? AND id = ?').run(clientId, customerId);
    });
    const counts = (clientId) => ({
        customers: db.prepare('SELECT COUNT(*) AS n FROM ec_customers WHERE client_id = ?').get(clientId).n,
        appointments: db.prepare('SELECT COUNT(*) AS n FROM ec_appointments WHERE client_id = ?').get(clientId).n,
    });

    purgeExpiredSessions();
    return {
        getSettings, getSettingsByToken, ensureSettings, saveSchedule, saveGiro, regenerateToken, zoneOf, currencyOf, listBranches,
        listServices, getService, createService, updateService, deleteService, listStaff, getStaff, createStaff, updateStaff, deleteStaff,
        getCustomer, findCustomerByPhone, createCustomer, registerFailedLogin, resetFailedLogin, isLocked, updateCustomerPin, createSession, getSessionCustomer, deleteSession, purgeExpiredSessions,
        getAppointment, slotsFor, book, listCustomerAppointments, listAppointments, setAppointmentStatus, deleteCustomer, counts,
    };
};
