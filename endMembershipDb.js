'use strict';
// ---------------------------------------------------------------------------
// COBRO, PIEZA 3 (Daniel, 2026-12-13): la MEMBRESÍA del cliente final de un negocio («Mis clientes»). db.js lo carga con UNA línea y exporta `endMembership`.
//
//   ec_membership_settings   una fila por negocio: el precio de SU membresía (solo cuenta en el modo «Cobra el negocio») y los días de prueba gratis (decisión G: los fija el negocio, 7 por omisión)
//   ec_memberships           una fila por cliente final: hasta qué día llega su prueba y hasta qué día llega lo que pagó; y si ya avisó que pagará (fase 1: pago a mano)
//   ec_membership_payments   cada pago que el NEGOCIO registró (mes de cobro de SGN, fecha, monto, moneda y modo): de aquí sale la comisión de SGN del estado de cuenta. Sin nombres: si la persona borra su cuenta queda solo el monto
//
// REGLAS (decisiones 4, 5, 6, A, D y G aprobadas por Daniel; las cifras C y D siguen sin dato):
//   · FASE 1 = PAGO A MANO: el cliente paga en el mostrador y el negocio lo registra («Registrar pago» / «Confirmar pago»). SGN NO guarda tarjetas ni mueve dinero: no hay pasarela ni «pagar ahora» (eso es la fase 2).
//   · El precio NUNCA se inventa: en «Cobra SGN» es la cuota por cliente final de la Lista de precios (nace «sin definir» = 0) y en «Cobra el negocio» es el precio que el negocio escribe (nace 0). Con precio 0 la
//     membresía NO APLICA: la app del cliente final funciona como siempre (nadie paga, nadie se bloquea).
//   · Estados: «En prueba» (días gratis desde que la membresía le aplica por primera vez), «Activa» (pagó, hasta tal día), «Por confirmar pago» (avisó que pagará y el negocio todavía no lo registra), «Vencida» (se acabó
//     lo que tenía) y «Sin suscripción» (nunca tuvo prueba ni pago). Con prueba o suscripción activa puede pedir citas; en los otros estados no (las citas que ya tenía se quedan).
//   · Cada pago suma UN mes calendario (mismo día del mes siguiente; si no existe, el último). Pagar durante la prueba suma el mes DESPUÉS de la prueba. Cancelar = no volver a pagar: sigue hasta el último día pagado.
//   · Las fechas son del día de la zona horaria del negocio. El mes de cobro de SGN (para el estado de cuenta) es el de la zona de SGN.
//   · SGN ve CUÁNTOS pagos y cuánto sumaron (para su comisión), nunca quiénes son los clientes (decisión F).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');

const DEFAULT_TRIAL_DAYS = 7;
const MAX_TRIAL_DAYS = 60;
const MAX_PRICE = 999999.99;
const MAX_LIST = 5000;
const STATE_ORDER = { pending: 0, expired: 1, none: 2, trial: 3, active: 4 };
const pad = (n) => String(n).padStart(2, '0');

// Dinero del precio de la membresía: número finito de 0 a 999,999.99 con centavos como máximo (igual que el precio de un servicio, pero SIN redondear: lo que trae de más se rechaza). null si no es válido.
function cleanAmount(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_PRICE) return null;
    if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) return null;
    return Math.round(value * 100) / 100;
}
// Días de prueba: entero de 0 (sin prueba) a 60.
const cleanTrialDays = (value) => (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_TRIAL_DAYS ? value : null);
// «2026-12-10» + 1 mes = «2027-01-10»; el día que no existe en el mes siguiente se corre al último («2026-01-31» + 1 = «2026-02-28»).
function addMonths(date, n) {
    const [y, m, d] = date.split('-').map(Number);
    const idx = y * 12 + (m - 1) + n;
    const ty = Math.floor(idx / 12); const tm = idx % 12;
    const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    return `${ty}-${pad(tm + 1)}-${pad(Math.min(d, last))}`;
}
// El estado a la fecha de hoy: { state, until }. paid/trial = «YYYY-MM-DD» (último día cubierto) o null.
function stateOf(row, today) {
    if (row.paid_until && row.paid_until >= today) return { state: 'active', until: row.paid_until };
    if (row.trial_until && row.trial_until >= today) return { state: 'trial', until: row.trial_until };
    if (row.pay_requested_at) return { state: 'pending', until: row.paid_until || row.trial_until || '' };
    if (row.paid_until || row.trial_until) return { state: 'expired', until: row.paid_until || row.trial_until };
    return { state: 'none', until: '' };
}

module.exports = function createEndMembershipDb(db, { endCustomers: store, billing }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_membership_settings (
            client_id  INTEGER PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
            price      REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
            trial_days INTEGER NOT NULL DEFAULT ${DEFAULT_TRIAL_DAYS} CHECK (trial_days >= 0 AND trial_days <= ${MAX_TRIAL_DAYS}),
            updated_at TEXT,
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS ec_memberships (
            customer_id      INTEGER PRIMARY KEY REFERENCES ec_customers(id) ON DELETE CASCADE,
            client_id        INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            trial_until      TEXT,
            paid_until       TEXT,
            pay_requested_at TEXT,
            created_at       TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at       TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_memberships_client ON ec_memberships(client_id);
        CREATE TABLE IF NOT EXISTS ec_membership_payments (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id     INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            customer_id   INTEGER REFERENCES ec_customers(id) ON DELETE SET NULL,
            billing_month TEXT NOT NULL,
            paid_on       TEXT NOT NULL,
            amount        REAL NOT NULL CHECK (amount > 0),
            currency      TEXT NOT NULL DEFAULT 'MXN',
            mode          TEXT NOT NULL DEFAULT 'sgn',
            registered_by TEXT NOT NULL DEFAULT '',
            created_at    TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_ec_membership_payments_month ON ec_membership_payments(client_id, billing_month);
    `);

    const todayOf = (clientId) => ec.utcMsToLocal(store.zoneOf(clientId), Date.now()).date;

    // ---- los ajustes del negocio ----
    function getBusinessSettings(clientId) {
        const row = db.prepare('SELECT price, trial_days, updated_at, updated_by FROM ec_membership_settings WHERE client_id = ?').get(clientId);
        return row ? { price: row.price, trialDays: row.trial_days, updatedAt: row.updated_at, updatedBy: row.updated_by } : { price: 0, trialDays: DEFAULT_TRIAL_DAYS, updatedAt: null, updatedBy: '' };
    }
    // price y trialDays son opcionales: solo se cambia lo que viene. Devuelve { before, after } o { error }.
    function setBusinessSettings(clientId, { price, trialDays }, by) {
        const before = getBusinessSettings(clientId);
        let nextPrice = before.price; let nextTrial = before.trialDays;
        if (price !== undefined) { const clean = cleanAmount(price); if (clean === null) return { error: 'PRICE' }; nextPrice = clean; }
        if (trialDays !== undefined) { const clean = cleanTrialDays(trialDays); if (clean === null) return { error: 'TRIAL' }; nextTrial = clean; }
        db.prepare(`INSERT INTO ec_membership_settings (client_id, price, trial_days, updated_at, updated_by) VALUES (?, ?, ?, datetime('now'), ?)
            ON CONFLICT(client_id) DO UPDATE SET price = excluded.price, trial_days = excluded.trial_days, updated_at = datetime('now'), updated_by = excluded.updated_by`).run(clientId, nextPrice, nextTrial, by || '');
        return { before, after: getBusinessSettings(clientId) };
    }

    // ---- lo que cuesta y quién cobra (para este negocio, hoy) ----
    // «Cobra SGN»: el precio es la cuota por cliente final de la Lista de precios (en la moneda de la lista). «Cobra el negocio»: el precio es el del negocio (en la moneda de su plan). Sin precio (0) la membresía no aplica.
    function termsOf(clientId) {
        const global = billing.getSettings();
        const own = getBusinessSettings(clientId);
        const mode = global.finalMode;
        const price = mode === 'biz' ? own.price : global.finalCustomerFee;
        const currency = mode === 'biz' ? store.currencyOf(clientId) : global.currency;
        return { mode, price, currency, trialDays: own.trialDays, sgnPercent: global.sgnPercent, applies: price > 0 };
    }

    // ---- una membresía ----
    const getRow = (customerId) => db.prepare('SELECT * FROM ec_memberships WHERE customer_id = ?').get(customerId);
    // La prueba empieza la primera vez que la membresía le aplica a esa persona (al registrarse, al abrir la app o cuando el negocio ve su lista); nunca se repite. Sin precio no se crea nada.
    function ensure(clientId, customerId, terms) {
        const t = terms || termsOf(clientId);
        if (!t.applies) return null;
        let row = getRow(customerId);
        if (!row) {
            const today = todayOf(clientId);
            db.prepare('INSERT OR IGNORE INTO ec_memberships (customer_id, client_id, trial_until) VALUES (?, ?, ?)').run(customerId, clientId, t.trialDays > 0 ? ec.addDays(today, t.trialDays - 1) : null);
            row = getRow(customerId);
        }
        return row;
    }
    function viewOf(clientId, row, terms, today) {
        const base = { applies: terms.applies, price: terms.price, currency: terms.currency, trialDays: terms.trialDays };
        if (!terms.applies || !row) return { ...base, state: terms.applies ? 'none' : 'off', until: '', requested: false, canBook: !terms.applies };
        const s = stateOf(row, today);
        return { ...base, state: s.state, until: s.until, requested: !!row.pay_requested_at, canBook: s.state === 'active' || s.state === 'trial' };
    }
    // Lo que ve el propio cliente final (y lo que decide si puede pedir una cita).
    function membershipOf(clientId, customerId) {
        const terms = termsOf(clientId);
        return viewOf(clientId, ensure(clientId, customerId, terms), terms, todayOf(clientId));
    }
    const canBook = (clientId, customerId) => membershipOf(clientId, customerId).canBook;
    // «Pagaré en el negocio» / «Avisar que ya pagué»: solo avisa. No cambia lo que ya tiene (la prueba o lo pagado siguen), el negocio es quien confirma el pago.
    function requestPayment(clientId, customerId) {
        const terms = termsOf(clientId);
        const row = ensure(clientId, customerId, terms);
        if (!row) return { error: 'OFF' };
        const view = viewOf(clientId, row, terms, todayOf(clientId));
        if (view.state === 'active') return { error: 'ALREADY_ACTIVE', membership: view };
        db.prepare("UPDATE ec_memberships SET pay_requested_at = COALESCE(pay_requested_at, datetime('now')), updated_at = datetime('now') WHERE customer_id = ?").run(customerId);
        return { membership: membershipOf(clientId, customerId) };
    }
    // El negocio registra que este cliente pagó: suma un mes y anota el pago (el monto es el precio de hoy). Devuelve { membership, payment } o { error }.
    function registerPayment(clientId, customerId, by) {
        const customer = store.getCustomer(clientId, customerId);
        if (!customer) return { error: 'NOT_FOUND' };
        const terms = termsOf(clientId);
        const row = ensure(clientId, customerId, terms);
        if (!row) return { error: 'OFF' };
        const today = todayOf(clientId);
        const current = stateOf(row, today);
        if (current.state === 'active') return { error: 'ALREADY_ACTIVE' };
        const base = row.trial_until && row.trial_until > today ? row.trial_until : today;
        const paidUntil = addMonths(base, 1);
        const run = db.transaction(() => {
            db.prepare("UPDATE ec_memberships SET paid_until = ?, pay_requested_at = NULL, updated_at = datetime('now') WHERE customer_id = ?").run(paidUntil, customerId);
            return db.prepare('INSERT INTO ec_membership_payments (client_id, customer_id, billing_month, paid_on, amount, currency, mode, registered_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                .run(clientId, customerId, billing.currentMonth(), today, terms.price, terms.currency, terms.mode, by || '').lastInsertRowid;
        });
        const paymentId = run();
        return { membership: membershipOf(clientId, customerId), payment: { id: paymentId, amount: terms.price, currency: terms.currency, paidOn: today, paidUntil }, before: current.state };
    }

    // ---- la lista del negocio (nombre, celular, visitas y estado de cada cliente final) ----
    function listMembers(clientId) {
        const terms = termsOf(clientId);
        const today = todayOf(clientId);
        const zone = store.zoneOf(clientId);
        const customers = db.prepare('SELECT id, name, phone, created_at FROM ec_customers WHERE client_id = ? ORDER BY name COLLATE NOCASE, id LIMIT ?').all(clientId, MAX_LIST);
        const visits = new Map(db.prepare("SELECT customer_id AS id, COUNT(*) AS n, MAX(starts_at) AS last_at FROM ec_appointments WHERE client_id = ? AND status = 'done' AND customer_id IS NOT NULL GROUP BY customer_id").all(clientId).map((r) => [r.id, r]));
        const rows = db.transaction(() => customers.map((c) => {
            const v = viewOf(clientId, ensure(clientId, c.id, terms), terms, today);
            const stat = visits.get(c.id);
            return { id: c.id, name: c.name, phone: c.phone, createdAt: c.created_at, visits: stat ? stat.n : 0, lastVisit: stat && stat.last_at ? ec.utcMsToLocal(zone, ec.msFromIso(stat.last_at)).date : '', state: v.state, until: v.until, requested: v.requested };
        }))();
        rows.sort((a, b) => (STATE_ORDER[a.state] ?? 9) - (STATE_ORDER[b.state] ?? 9) || a.name.localeCompare(b.name, 'es') || a.id - b.id);
        const summary = { total: rows.length, active: 0, trial: 0, pending: 0, expired: 0, none: 0 };
        rows.forEach((r) => { if (summary[r.state] !== undefined) summary[r.state] += 1; });
        return { terms, today, summary, rows };
    }

    // ---- lo que ve SGN (solo números; nunca quiénes) ----
    // Lo que el negocio registró como cobrado en un mes de cobro de SGN en el modo «Cobra el negocio»: una fila por moneda { currency, count, total }.
    function paymentsOfMonth(clientId, month) {
        return db.prepare("SELECT currency, COUNT(*) AS count, ROUND(SUM(amount), 2) AS total FROM ec_membership_payments WHERE client_id = ? AND billing_month = ? AND mode = 'biz' GROUP BY currency ORDER BY currency").all(clientId, month);
    }

    return {
        DEFAULT_TRIAL_DAYS, MAX_TRIAL_DAYS, MAX_PRICE, cleanAmount, cleanTrialDays, addMonths, stateOf,
        getBusinessSettings, setBusinessSettings, termsOf, membershipOf, canBook, requestPayment, registerPayment, listMembers, paymentsOfMonth,
    };
};
