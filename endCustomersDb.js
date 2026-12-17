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

    // Atender la cita (Daniel, 2026-12-11): lo que el trabajador marca desde la App del equipo. Las citas anteriores quedan con todo vacío (nada cambia para ellas).
    //   arrived_*       la llegada la MARCA el trabajador (no el cliente): hora real (puede venir de un celular sin internet) y quién
    //   on_my_way_at    el aviso «voy en camino» del cliente; se guardan las dos horas
    //   service_note / final_*   la nota del servicio y el servicio que de verdad se hizo (puede ser otro que el agendado)
    //   charge_*        el cobro ANOTADO (monto y forma: efectivo / terminal del negocio / transferencia); SGN no procesa pagos ni guarda tarjetas
    //   finished_*      cuándo y quién terminó
    const attendCols = [
        ['arrived_at', 'TEXT'], ['arrived_by', "TEXT NOT NULL DEFAULT ''"], ['arrived_by_user_id', 'INTEGER'], ['on_my_way_at', 'TEXT'], ['service_note', "TEXT NOT NULL DEFAULT ''"],
        ['final_service_id', 'INTEGER'], ['final_service_name', "TEXT NOT NULL DEFAULT ''"], ['final_price', 'REAL'], ['charge_amount', 'REAL'], ['charge_method', "TEXT NOT NULL DEFAULT ''"],
        ['finished_at', 'TEXT'], ['finished_by', "TEXT NOT NULL DEFAULT ''"],
    ];
    const apptCols2 = db.prepare('PRAGMA table_info(ec_appointments)').all().map((c) => c.name);
    attendCols.forEach(([name, type]) => { if (!apptCols2.includes(name)) db.exec(`ALTER TABLE ec_appointments ADD COLUMN ${name} ${type}`); });
    // Ofertas de mis aliados (Daniel, 2026-12-15): la cita que se pidió con una oferta guarda la FOTO del momento (cuál oferta, su título y el precio normal), igual que el nombre y el precio del servicio: si luego la oferta o el precio
    // del servicio cambian, esa cita no cambia. `service_price` YA es el precio de oferta. Las citas anteriores quedan sin oferta (todo vacío).
    const offerCols = [['offer_id', 'INTEGER'], ['offer_title', "TEXT NOT NULL DEFAULT ''"], ['list_price', 'REAL']];
    const apptCols3 = db.prepare('PRAGMA table_info(ec_appointments)').all().map((c) => c.name);
    offerCols.forEach(([name, type]) => { if (!apptCols3.includes(name)) db.exec(`ALTER TABLE ec_appointments ADD COLUMN ${name} ${type}`); });
    db.exec('CREATE INDEX IF NOT EXISTS idx_ec_appt_offer ON ec_appointments(client_id, offer_id)');
    // Quién del sistema es cada persona del equipo (para que cada trabajador vea SOLO sus citas si no tiene «ver la agenda de todos»)
    if (!db.prepare('PRAGMA table_info(ec_staff)').all().some((c) => c.name === 'user_id')) db.exec('ALTER TABLE ec_staff ADD COLUMN user_id INTEGER');
    // «Aparecer en Mi cartera» (Mi cartera de servicios, pieza 1): apagado por omisión; el negocio lo prende a propósito desde «Código QR»
    if (!db.prepare('PRAGMA table_info(ec_settings)').all().some((c) => c.name === 'listed')) db.exec('ALTER TABLE ec_settings ADD COLUMN listed INTEGER NOT NULL DEFAULT 0');
    // «Ofrecer Finanzas personales» (Mi cartera de servicios, pieza 2): apagado por omisión; el negocio lo prende a propósito desde «Código QR». Sin un negocio que lo ofrezca, la persona no ve Finanzas.
    if (!db.prepare('PRAGMA table_info(ec_settings)').all().some((c) => c.name === 'finance')) db.exec('ALTER TABLE ec_settings ADD COLUMN finance INTEGER NOT NULL DEFAULT 0');
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_appointment_photos (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            appointment_id INTEGER NOT NULL REFERENCES ec_appointments(id) ON DELETE CASCADE,
            kind           TEXT NOT NULL,
            mime           TEXT NOT NULL,
            data           BLOB NOT NULL,
            thumb_mime     TEXT,
            thumb          BLOB,
            show_to_client INTEGER NOT NULL DEFAULT 0,
            taken_at       TEXT NOT NULL,
            taken_by       TEXT NOT NULL DEFAULT '',
            created_at     TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_ec_photos_appt ON ec_appointment_photos(client_id, appointment_id);
        CREATE TABLE IF NOT EXISTS ec_actions (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            action_id      TEXT NOT NULL,
            appointment_id INTEGER,
            action         TEXT NOT NULL,
            user_id        INTEGER,
            status         INTEGER NOT NULL,
            result         TEXT NOT NULL DEFAULT '',
            created_at     TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(client_id, action_id)
        );
    `);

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
        return { clientId: r.client_id, token: r.token, giro: ec.EC_GIROS[r.giro] ? r.giro : ec.DEFAULT_GIRO, schedule: ec.parseSchedule(r.schedule), createdAt: r.created_at, updatedAt: r.updated_at, updatedBy: r.updated_by, tokenChangedAt: r.token_changed_at, tokenChangedBy: r.token_changed_by, listed: !!r.listed, finance: !!r.finance };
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
    // «Aparecer en Mi cartera»: si el negocio aparece en la lista de «Negocios que puedes agregar» de las personas con cuenta (solo su nombre y su giro)
    function setListed(clientId, listed, by) {
        db.prepare("UPDATE ec_settings SET listed = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ?").run(listed ? 1 : 0, by || '', clientId);
        return getSettings(clientId);
    }
    const listListed = () => db.prepare('SELECT * FROM ec_settings WHERE listed = 1 ORDER BY client_id').all().map(mapSettings);
    // «Ofrecer Finanzas personales»: si las personas ligadas a este negocio pueden usar Finanzas «Solo yo» desde Mi cartera (el negocio NO ve nada de sus datos)
    function setFinance(clientId, finance, by) {
        db.prepare("UPDATE ec_settings SET finance = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ?").run(finance ? 1 : 0, by || '', clientId);
        return getSettings(clientId);
    }
    // «Cambiar el QR»: el token anterior deja de servir. Solo a propósito (el QR impreso no debe cambiar solo).
    function regenerateToken(clientId, by) {
        db.prepare("UPDATE ec_settings SET token = ?, token_changed_at = datetime('now'), token_changed_by = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ?").run(ec.newToken(), by || '', by || '', clientId);
        return getSettings(clientId);
    }

    // ---- servicios y equipo ----
    const mapService = (r) => (r ? { id: r.id, clientId: r.client_id, name: r.name, durationMin: r.duration_min, price: r.price, active: !!r.active, createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by } : null);
    const mapStaff = (r) => (r ? { id: r.id, clientId: r.client_id, name: r.name, userId: r.user_id || null, active: !!r.active, createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by } : null);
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
        const next = { name: patch.name === undefined ? cur.name : patch.name, active: patch.active === undefined ? cur.active : !!patch.active, userId: patch.userId === undefined ? cur.userId : (patch.userId || null) };
        db.prepare("UPDATE ec_staff SET name = ?, active = ?, user_id = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ? AND id = ?").run(next.name, next.active ? 1 : 0, next.userId, by || '', clientId, cur.id);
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
    // Fotos de cada cita (cuántas y cuántas se le muestran al cliente): una consulta agrupada, sin traer los bytes
    function photoCountsFor(clientId, ids) {
        const out = new Map();
        const rows = ids && ids.length === 1
            ? db.prepare('SELECT appointment_id AS id, COUNT(*) AS n, COALESCE(SUM(show_to_client), 0) AS shared FROM ec_appointment_photos WHERE client_id = ? AND appointment_id = ? GROUP BY appointment_id').all(clientId, ids[0])
            : db.prepare('SELECT appointment_id AS id, COUNT(*) AS n, COALESCE(SUM(show_to_client), 0) AS shared FROM ec_appointment_photos WHERE client_id = ? GROUP BY appointment_id').all(clientId);
        rows.forEach((r) => out.set(r.id, { n: r.n, shared: r.shared }));
        return out;
    }
    function mapAppointment(r, tz, photoCounts) {
        if (!r) return null;
        const startMs = ec.msFromIso(r.starts_at); const endMs = ec.msFromIso(r.ends_at);
        const s = ec.utcMsToLocal(tz, startMs); const e = ec.utcMsToLocal(tz, endMs);
        const at = (iso) => { const ms = iso ? ec.msFromIso(iso) : NaN; return Number.isFinite(ms) ? ec.utcMsToLocal(tz, ms) : null; };
        const arr = at(r.arrived_at); const way = at(r.on_my_way_at); const fin = at(r.finished_at);
        const pc = photoCounts && photoCounts.get(r.id);
        return {
            arrivedAt: r.arrived_at || null, arrivedDate: arr ? arr.date : '', arrivedTime: arr ? arr.time : '', arrivedBy: r.arrived_by || '', arrivedByUserId: r.arrived_by_user_id || null,
            onMyWayAt: r.on_my_way_at || null, onMyWayTime: way ? way.time : '',
            offerId: r.offer_id || null, offerTitle: r.offer_title || '', listPrice: r.offer_id && r.list_price !== null && r.list_price !== undefined ? r.list_price : null,
            serviceNote: r.service_note || '', finalServiceId: r.final_service_id || null, finalServiceName: r.final_service_name || '', finalPrice: r.final_price === null || r.final_price === undefined ? null : r.final_price,
            chargeAmount: r.charge_amount === null || r.charge_amount === undefined ? null : r.charge_amount, chargeMethod: r.charge_method || '',
            finishedAt: r.finished_at || null, finishedDate: fin ? fin.date : '', finishedTime: fin ? fin.time : '', finishedBy: r.finished_by || '',
            photoCount: pc ? pc.n : 0, photosShared: pc ? pc.shared : 0,
            id: r.id, clientId: r.client_id, customerId: r.customer_id, serviceId: r.service_id, staffId: r.staff_id, status: r.status, startsAt: r.starts_at, endsAt: r.ends_at,
            date: s.date, time: s.time, endTime: e.time, serviceName: r.service_name, price: r.service_price, durationMin: r.duration_min, staffName: r.staff_name,
            siteId: r.site_id || null, siteName: r.site_name || '', currency: ec.safeCurrency(r.currency),
            customerName: r.customer_name, customerPhone: r.customer_phone, cancelledBy: r.cancelled_by, createdAt: r.created_at, updatedAt: r.updated_at, updatedBy: r.updated_by,
        };
    }
    const getAppointment = (clientId, id) => {
        const row = db.prepare('SELECT * FROM ec_appointments WHERE client_id = ? AND id = ?').get(clientId, Number(id) || 0);
        return row ? mapAppointment(row, zoneOf(clientId), photoCountsFor(clientId, [row.id])) : null;
    };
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
    // Ofertas de mis aliados: «offerId» (opcional) pide la cita con el precio de una oferta. Quien sabe si vale es endOffersDb (db.js se lo enchufa con setOfferHook); aquí solo se revisa DENTRO de la misma transacción, justo antes
    // de guardar, para que el cupo y «una vez por persona» no se puedan pasar de largo. Si ya no vale contesta OFFER_NA con su motivo y NO crea la cita: la persona decide si la quiere al precio normal (la agenda se lo pregunta).
    let offerHook = null;
    const setOfferHook = (hook) => { offerHook = hook && typeof hook.priceFor === 'function' ? hook : null; };
    const book = db.transaction((clientId, customer, { serviceId, staffId, siteId, date, time, offerId, nowMs = Date.now() }) => {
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
        let deal = null;
        if (offerId) {
            const r = offerHook ? offerHook.priceFor(clientId, customer, { offerId, service: found.service, date }) : { error: 'NOT_FOUND' };
            if (r.error) return { error: 'OFFER_NA', reason: r.error };
            deal = r;
        }
        const id = db.prepare(`INSERT INTO ec_appointments (client_id, customer_id, service_id, staff_id, starts_at, ends_at, status, service_name, service_price, duration_min, staff_name, customer_name, customer_phone, site_id, site_name, currency, offer_id, offer_title, list_price)
            VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(clientId, customer.id, found.service.id, member.id, startsAt, endsAt, found.service.name, deal ? deal.price : found.service.price, found.service.durationMin, member.name, customer.name, customer.phone, branch ? branch.id : null, branch ? branch.name : '', currencyOf(clientId),
            deal ? deal.offerId : null, deal ? deal.title : '', deal ? found.service.price : null).lastInsertRowid;
        return { appointment: getAppointment(clientId, id) };
    });
    // Las citas de un cliente final: próximas (por confirmar o confirmadas que aún no pasan) y las anteriores (últimas 20)
    function listCustomerAppointments(clientId, customerId, nowMs = Date.now()) {
        const tz = zoneOf(clientId);
        const counts = photoCountsFor(clientId, null);
        const rows = db.prepare('SELECT * FROM ec_appointments WHERE client_id = ? AND customer_id = ? ORDER BY starts_at DESC LIMIT 200').all(clientId, customerId).map((r) => mapAppointment(r, tz, counts));
        const nowIso = ec.isoFromMs(nowMs);
        const upcoming = rows.filter((a) => ec.ACTIVE_STATUSES.includes(a.status) && a.endsAt > nowIso).sort((a, b) => (a.startsAt < b.startsAt ? -1 : 1));
        const past = rows.filter((a) => !upcoming.includes(a)).slice(0, 20);
        return { upcoming, past };
    }
    // «Aliados» (App 2, Daniel 2026-12-16): lo que la persona lleva con ESTE negocio, contado en la base y no sobre las últimas citas: las visitas (citas que el negocio dio por HECHAS), la última de ellas y el servicio que más ha pedido.
    // El servicio de una cita hecha es el que de verdad se dio (final_service_*) y, si el negocio no lo cambió, el que se agendó.
    // sinceIso (opcional): además cuenta las visitas hechas desde esa fecha (para «recurrente»: 3 o más en 90 días)
    function customerStats(clientId, customerId, sinceIso) {
        const tz = zoneOf(clientId); const cid = Number(customerId) || 0;
        const n = db.prepare(`SELECT COUNT(*) AS n FROM ec_appointments WHERE client_id = ? AND customer_id = ? AND status = 'done'`).get(clientId, cid);
        const lastRow = db.prepare(`SELECT * FROM ec_appointments WHERE client_id = ? AND customer_id = ? AND status = 'done' ORDER BY starts_at DESC, id DESC LIMIT 1`).get(clientId, cid);
        const fav = db.prepare(`SELECT COALESCE(NULLIF(final_service_name, ''), service_name) AS name, COUNT(*) AS n, MAX(starts_at) AS last FROM ec_appointments
            WHERE client_id = ? AND customer_id = ? AND status = 'done' GROUP BY 1 HAVING name <> '' ORDER BY n DESC, last DESC LIMIT 1`).get(clientId, cid);
        const rc = sinceIso ? db.prepare(`SELECT COUNT(*) AS n FROM ec_appointments WHERE client_id = ? AND customer_id = ? AND status = 'done' AND starts_at >= ?`).get(clientId, cid, String(sinceIso)) : null;
        return { visits: n ? n.n : 0, recent: rc ? rc.n : 0, last: lastRow ? mapAppointment(lastRow, tz, new Map()) : null, favorite: fav ? { name: fav.name, count: fav.n } : null };
    }
    // «Aliados» › «Este mes» (App 2, Daniel 2026-12-16): lo que la persona lleva con ESTE negocio en el mes y en el anterior, y su ritmo. Es SU propio registro (nunca de otros clientes) y solo cuenta citas HECHAS, por el día en que fueron.
    //   · bounds = { thisFrom, nextFrom, prevFrom }: el inicio del mes, del siguiente y del anterior, ya en ISO (los pone quien llama según la hora de la persona).
    //   · spent = lo que el negocio anotó que cobró (charge_amount; si no anotó cobro, el precio final). Si ninguna cita del mes trae monto, queda en null (la app dice «sin cobro anotado») en vez de inventar un 0.
    //   · cadenceDays = el promedio de días entre sus últimas visitas hechas (hacen falta al menos dos); doneCount = cuántas citas hechas hay.
    function customerMonthStats(clientId, customerId, bounds) {
        const rows = db.prepare(`SELECT starts_at AS at, COALESCE(charge_amount, final_price) AS amt FROM ec_appointments WHERE client_id = ? AND customer_id = ? AND status = 'done' ORDER BY starts_at DESC LIMIT 400`).all(clientId, Number(customerId) || 0);
        const bucket = (from, to) => {
            let visits = 0; let spent = 0; let known = false;
            for (const r of rows) { if (r.at >= from && r.at < to) { visits += 1; if (r.amt !== null && r.amt !== undefined) { spent += Number(r.amt) || 0; known = true; } } }
            return { visits, spent: known ? Math.round(spent * 100) / 100 : null };
        };
        const cur = bucket(bounds.thisFrom, bounds.nextFrom); const prev = bucket(bounds.prevFrom, bounds.thisFrom);
        const times = rows.slice(0, 7).map((r) => Date.parse(r.at)).filter((t) => !Number.isNaN(t)); // de la más reciente hacia atrás
        let cadenceDays = null;
        if (times.length >= 2) { let sum = 0; for (let i = 0; i < times.length - 1; i++) sum += times[i] - times[i + 1]; cadenceDays = Math.max(1, Math.round(sum / (times.length - 1) / 864e5)); }
        return { visits: cur.visits, spent: cur.spent, prevVisits: prev.visits, prevSpent: prev.spent, cadenceDays, doneCount: rows.length };
    }
    // Avisos de «Mi cartera»: lo que el NEGOCIO hizo con las citas de este cliente desde `sinceIso` (la confirmó o la canceló). Solo estado y hora, nunca montos.
    //   · confirmada: cuenta cuando la confirmó alguien del negocio (updated_by no vacío) y todavía no llegó ni la persona avisó «voy en camino» (esos cambios también mueven updated_at y no son avisos)
    //   · cancelada: solo si la canceló el negocio (si la canceló el propio cliente, ya lo sabe)
    function listCustomerAppointmentChanges(clientId, customerId, sinceIso) {
        const tz = zoneOf(clientId);
        return db.prepare(`SELECT * FROM ec_appointments WHERE client_id = ? AND customer_id = ? AND updated_at IS NOT NULL AND updated_at >= ?
            AND ((status = 'confirmed' AND updated_by <> '' AND arrived_at IS NULL AND on_my_way_at IS NULL) OR (status = 'cancelled' AND cancelled_by = 'business')) ORDER BY updated_at DESC LIMIT 20`)
            .all(clientId, customerId, String(sinceIso || '')).map((r) => mapAppointment(r, tz, new Map()));
    }
    // Las citas del negocio entre dos fechas locales (inclusive), de la más próxima a la más lejana
    // staffId: solo las citas de esa persona del equipo (quien no tiene «ver la agenda de todos» ve solo las suyas); 0 = ninguna cita (una cuenta sin persona del equipo ligada)
    function listAppointments(clientId, { from, to, staffId } = {}) {
        const tz = zoneOf(clientId);
        const today = ec.utcMsToLocal(tz, Date.now()).date;
        const f = ec.isValidDate(from) ? from : ec.addDays(today, -14);
        const t = ec.isValidDate(to) ? to : ec.addDays(today, 60);
        const fromIso = ec.isoFromMs(ec.localToUtcMs(tz, f, '00:00')); const toIso = ec.isoFromMs(ec.localToUtcMs(tz, ec.addDays(t, 1), '00:00'));
        const counts = photoCountsFor(clientId, null);
        const scoped = staffId !== undefined && staffId !== null;
        return db.prepare(`SELECT * FROM ec_appointments WHERE client_id = ? AND starts_at >= ? AND starts_at < ? ${scoped ? 'AND staff_id = ?' : ''} ORDER BY starts_at, id LIMIT 3000`)
            .all(...[clientId, fromIso, toIso, ...(scoped ? [Number(staffId) || 0] : [])]).map((r) => mapAppointment(r, tz, counts));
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
        // las fotos del servicio (pueden mostrar su cara) y la nota se borran con la cuenta; lo cobrado queda como registro del negocio
        db.prepare('DELETE FROM ec_appointment_photos WHERE client_id = ? AND appointment_id IN (SELECT id FROM ec_appointments WHERE client_id = ? AND customer_id = ?)').run(clientId, clientId, customerId);
        db.prepare("UPDATE ec_appointments SET service_note = '' WHERE client_id = ? AND customer_id = ?").run(clientId, customerId);
        // el historial de cambios también guardó el nombre en el renglón de la cita («Luis · 2026-12-12 13:30») y en quien canceló desde su app: se borra igual (borrar la cuenta = borrar sus datos)
        const scrub = db.prepare("UPDATE data_table_changes SET record_label = '(cuenta borrada)', changed_by = CASE WHEN changed_by LIKE '% (app del cliente)' THEN '(cuenta borrada) (app del cliente)' ELSE changed_by END, old_value = CASE WHEN field_key IN ('main.colEcCitaNota', 'main.colEcCitaSinEfecto') THEN '' ELSE old_value END, new_value = CASE WHEN field_key IN ('main.colEcCitaNota', 'main.colEcCitaSinEfecto') THEN '' ELSE new_value END WHERE client_id = ? AND table_key = 'ec-citas' AND record_id = ?");
        db.prepare('SELECT id FROM ec_appointments WHERE client_id = ? AND customer_id = ?').all(clientId, customerId).forEach((row) => scrub.run(clientId, row.id));
        db.prepare('DELETE FROM ec_customers WHERE client_id = ? AND id = ?').run(clientId, customerId);
    });
    // ---- Atender la cita: cada paso es UN UPDATE condicionado al estado que debe tener la cita (si ya cambió no escribe nada y devuelve CHANGED: así dos celulares no se pisan) ----
    function transition(clientId, id, fromStatuses, toStatus, by, cancelledBy = '') {
        const cur = getAppointment(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const marks = fromStatuses.map(() => '?').join(',');
        const info = db.prepare(`UPDATE ec_appointments SET status = ?, cancelled_by = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ? AND id = ? AND status IN (${marks})`)
            .run(toStatus, toStatus === 'cancelled' ? cancelledBy : '', by || '', clientId, cur.id, ...fromStatuses);
        if (!info.changes) return { error: 'CHANGED', before: cur, appointment: getAppointment(clientId, cur.id) };
        return { before: cur, appointment: getAppointment(clientId, cur.id) };
    }
    // «Llegó»: la marca el trabajador (quién y a qué hora real). Solo una cita confirmada que todavía no tenga llegada.
    function markArrived(clientId, id, { at, by, userId }) {
        const cur = getAppointment(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const info = db.prepare("UPDATE ec_appointments SET arrived_at = ?, arrived_by = ?, arrived_by_user_id = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ? AND id = ? AND status = 'confirmed' AND arrived_at IS NULL")
            .run(at, by || '', userId || null, by || '', clientId, cur.id);
        if (!info.changes) return { error: 'CHANGED', before: cur, appointment: cur };
        return { before: cur, appointment: getAppointment(clientId, cur.id) };
    }
    // «Voy en camino» del cliente: solo una vez, de una cita confirmada que aún no tiene llegada.
    function markOnMyWay(clientId, id, customerId, at) {
        const cur = getAppointment(clientId, id);
        if (!cur || cur.customerId !== customerId) return { error: 'NOT_FOUND' };
        const info = db.prepare("UPDATE ec_appointments SET on_my_way_at = ?, updated_at = datetime('now') WHERE client_id = ? AND id = ? AND customer_id = ? AND status = 'confirmed' AND arrived_at IS NULL AND on_my_way_at IS NULL")
            .run(at, clientId, cur.id, customerId);
        if (!info.changes) return { error: 'CHANGED', before: cur, appointment: cur };
        return { before: cur, appointment: getAppointment(clientId, cur.id) };
    }
    // «Terminar y cobrar»: la cita pasa a «Realizada» con la nota, el servicio que de verdad se hizo y el cobro ANOTADO. Solo si el cliente ya llegó.
    function finishAppointment(clientId, id, { at, by, note, serviceId, serviceName, finalPrice, amount, method }) {
        const cur = getAppointment(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const info = db.prepare(`UPDATE ec_appointments SET status = 'done', service_note = ?, final_service_id = ?, final_service_name = ?, final_price = ?, charge_amount = ?, charge_method = ?, finished_at = ?, finished_by = ?, updated_at = datetime('now'), updated_by = ?
            WHERE client_id = ? AND id = ? AND status = 'confirmed' AND arrived_at IS NOT NULL`).run(note || '', serviceId || null, serviceName || '', finalPrice === undefined ? null : finalPrice, amount, method, at, by || '', by || '', clientId, cur.id);
        if (!info.changes) return { error: 'CHANGED', before: cur, appointment: cur };
        return { before: cur, appointment: getAppointment(clientId, cur.id) };
    }
    // El administrador (o quien registra cobros) corrige lo anotado de una cita ya realizada
    function correctRecord(clientId, id, patch, by) {
        const cur = getAppointment(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (cur.status !== 'done') return { error: 'CHANGED', before: cur, appointment: cur };
        const next = {
            note: patch.note === undefined ? cur.serviceNote : patch.note,
            serviceId: patch.serviceId === undefined ? cur.finalServiceId : patch.serviceId, serviceName: patch.serviceName === undefined ? cur.finalServiceName : patch.serviceName, finalPrice: patch.finalPrice === undefined ? cur.finalPrice : patch.finalPrice,
            amount: patch.amount === undefined ? cur.chargeAmount : patch.amount, method: patch.method === undefined ? cur.chargeMethod : patch.method,
        };
        db.prepare("UPDATE ec_appointments SET service_note = ?, final_service_id = ?, final_service_name = ?, final_price = ?, charge_amount = ?, charge_method = ?, updated_at = datetime('now'), updated_by = ? WHERE client_id = ? AND id = ?")
            .run(next.note, next.serviceId || null, next.serviceName || '', next.finalPrice === undefined ? null : next.finalPrice, next.amount, next.method, by || '', clientId, cur.id);
        return { before: cur, appointment: getAppointment(clientId, cur.id) };
    }

    // ---- fotos del servicio (solo imágenes; por omisión SOLO del negocio: show_to_client = 0 hasta que el trabajador las muestre) ----
    const mapPhoto = (r) => ({ id: r.id, appointmentId: r.appointment_id, kind: r.kind, showToClient: !!r.show_to_client, takenAt: r.taken_at, takenBy: r.taken_by, hasThumb: !!r.thumb });
    const listPhotos = (clientId, appointmentId, { onlyShared = false } = {}) => db.prepare(`SELECT id, appointment_id, kind, show_to_client, taken_at, taken_by, thumb IS NOT NULL AS thumb FROM ec_appointment_photos WHERE client_id = ? AND appointment_id = ? ${onlyShared ? 'AND show_to_client = 1' : ''} ORDER BY id`)
        .all(clientId, Number(appointmentId) || 0).map(mapPhoto);
    // La cita tiene que estar con el cliente ya recibido (o ya realizada: una foto que llega tarde desde un celular sin señal igual se guarda). → { photo } | { error: NOT_FOUND | CHANGED | TOO_MANY }
    function addPhoto(clientId, appointmentId, { kind, image, thumb, at, by }) {
        const cur = getAppointment(clientId, appointmentId);
        if (!cur) return { error: 'NOT_FOUND' };
        const open = (cur.status === 'confirmed' && cur.arrivedAt) || cur.status === 'done';
        if (!open) return { error: 'CHANGED', appointment: cur };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_appointment_photos WHERE client_id = ? AND appointment_id = ?').get(clientId, cur.id).n >= ec.MAX_PHOTOS_PER_APPT) return { error: 'TOO_MANY', appointment: cur };
        const id = db.prepare('INSERT INTO ec_appointment_photos (client_id, appointment_id, kind, mime, data, thumb_mime, thumb, taken_at, taken_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(clientId, cur.id, kind, image.mime, image.data, thumb ? thumb.mime : null, thumb ? thumb.data : null, at, by || '').lastInsertRowid;
        return { photo: listPhotos(clientId, cur.id).find((p) => p.id === Number(id)), appointment: getAppointment(clientId, cur.id) };
    }
    function removePhoto(clientId, appointmentId, photoId) {
        const cur = getAppointment(clientId, appointmentId);
        if (!cur) return { error: 'NOT_FOUND' };
        const row = db.prepare('SELECT id, appointment_id, kind, show_to_client, taken_at, taken_by, thumb IS NOT NULL AS thumb FROM ec_appointment_photos WHERE client_id = ? AND appointment_id = ? AND id = ?').get(clientId, cur.id, Number(photoId) || 0);
        if (!row) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM ec_appointment_photos WHERE id = ?').run(row.id);
        return { photo: mapPhoto(row), appointment: getAppointment(clientId, cur.id) };
    }
    // Mostrar (o dejar de mostrar) fotos al cliente: photoIds vacío/null = todas las de la cita. → { changed } con cuántas cambiaron de estado
    function setPhotosShared(clientId, appointmentId, photoIds, show) {
        const cur = getAppointment(clientId, appointmentId);
        if (!cur) return { error: 'NOT_FOUND' };
        const value = show ? 1 : 0;
        let changed = 0;
        if (Array.isArray(photoIds) && photoIds.length) {
            const upd = db.prepare('UPDATE ec_appointment_photos SET show_to_client = ? WHERE client_id = ? AND appointment_id = ? AND id = ? AND show_to_client <> ?');
            photoIds.forEach((pid) => { changed += upd.run(value, clientId, cur.id, Number(pid) || 0, value).changes; });
        } else changed = db.prepare('UPDATE ec_appointment_photos SET show_to_client = ? WHERE client_id = ? AND appointment_id = ? AND show_to_client <> ?').run(value, clientId, cur.id, value).changes;
        return { changed, appointment: getAppointment(clientId, cur.id) };
    }
    // Los bytes de una foto (o su miniatura). onlyShared: la que ve el cliente solo si el trabajador se la mostró.
    function getPhoto(clientId, appointmentId, photoId, { thumb = false, onlyShared = false } = {}) {
        const where = `client_id = ? AND appointment_id = ? AND id = ? ${onlyShared ? 'AND show_to_client = 1' : ''}`;
        const args = [clientId, Number(appointmentId) || 0, Number(photoId) || 0];
        if (thumb) { const th = db.prepare(`SELECT thumb_mime AS mime, thumb AS data FROM ec_appointment_photos WHERE ${where} AND thumb IS NOT NULL`).get(...args); if (th) return th; }
        return db.prepare(`SELECT mime, data FROM ec_appointment_photos WHERE ${where}`).get(...args) || null;
    }

    // ---- acciones repetidas: el celular le pone una clave a cada acción; reintentarla con la misma NO duplica nada ----
    const getAction = (clientId, actionId) => db.prepare('SELECT * FROM ec_actions WHERE client_id = ? AND action_id = ?').get(clientId, actionId) || null;
    function recordAction(clientId, actionId, appointmentId, action, userId, status, result) {
        db.prepare('INSERT OR IGNORE INTO ec_actions (client_id, action_id, appointment_id, action, user_id, status, result) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(clientId, actionId, appointmentId || null, action, userId || null, status, result ? JSON.stringify(result) : '');
    }
    const purgeOldActions = () => db.prepare("DELETE FROM ec_actions WHERE created_at < datetime('now', '-90 days')").run().changes;
    // Quién del equipo es esta cuenta del sistema (para recortar la agenda a sus citas)
    const findStaffByUser = (clientId, userId) => mapStaff(db.prepare('SELECT * FROM ec_staff WHERE client_id = ? AND user_id = ? ORDER BY active DESC, id LIMIT 1').get(clientId, Number(userId) || 0));

    const counts = (clientId) => ({
        customers: db.prepare('SELECT COUNT(*) AS n FROM ec_customers WHERE client_id = ?').get(clientId).n,
        appointments: db.prepare('SELECT COUNT(*) AS n FROM ec_appointments WHERE client_id = ?').get(clientId).n,
    });

    purgeExpiredSessions(); purgeOldActions();
    return {
        getSettings, getSettingsByToken, ensureSettings, saveSchedule, saveGiro, regenerateToken, setListed, listListed, setFinance, zoneOf, currencyOf, listBranches,
        listServices, getService, createService, updateService, deleteService, listStaff, getStaff, createStaff, updateStaff, deleteStaff,
        getCustomer, findCustomerByPhone, createCustomer, registerFailedLogin, resetFailedLogin, isLocked, updateCustomerPin, createSession, getSessionCustomer, deleteSession, purgeExpiredSessions,
        getAppointment, slotsFor, book, setOfferHook, listCustomerAppointments, customerStats, customerMonthStats, listCustomerAppointmentChanges, listAppointments, setAppointmentStatus, deleteCustomer, counts,
        transition, markArrived, markOnMyWay, finishAppointment, correctRecord, listPhotos, addPhoto, removePhoto, setPhotosShared, getPhoto, getAction, recordAction, findStaffByUser,
    };
};
