'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 2: ADELANTO DE QUINCENA. Las tablas y los ajustes globales; db.js lo carga con UNA línea y exporta `endAdvance`.
//   ec_adv_workers        quién de las personas ligadas a un negocio es TRABAJADOR de ese negocio (lo da de alta la empresa). Sin renglón aquí la persona no ve nada de este servicio
//   ec_adv_confirmations  la quincena que la empresa CONFIRMA de cada trabajador: el día de pago y el NETO. «Quitar la confirmación» la marca como quitada (el renglón queda)
//   ec_adv_requests       cada adelanto: el monto, el costo, el tope y el costo vigentes al pedirlo (copia), el estado y quién lo decidió. Guarda una copia del nombre del trabajador
//   ec_adv_acceptances    la autorización por escrito del descuento: qué versión del borrador aceptó, qué montos y cuándo. [POR CONFIRMAR con abogado] el tiempo que debe conservarse
// El interruptor GLOBAL «Adelanto de quincena» y sus tres ajustes (tope %, costo %, mínimo) viven en system_state (apagado por omisión: sin fila = apagado).
// Al borrar la cuenta de la persona se conserva el adelanto VIGENTE (pedido o aprobado) y su autorización; todo lo demás queda anónimo. SGN no mueve dinero: solo anota.
// Reglas puras y validación: endAdvance.js.
// ---------------------------------------------------------------------------
const ea = require('./endAdvance');

const KEYS = { enabled: 'mi_adv_enabled', capPct: 'mi_adv_cap_pct', costBp: 'mi_adv_cost_bp', minPesos: 'mi_adv_min_pesos' };
const MAX_WORKERS = 500;
const MAX_OPEN_CONFIRMATIONS = 12;
const SHOW_BACK_DAYS = 45;

module.exports = function createEndAdvanceDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_adv_workers (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            customer_id INTEGER NOT NULL REFERENCES ec_customers(id) ON DELETE CASCADE,
            active      INTEGER NOT NULL DEFAULT 1,
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            updated_at  TEXT,
            updated_by  TEXT NOT NULL DEFAULT '',
            UNIQUE(client_id, customer_id)
        );
        CREATE TABLE IF NOT EXISTS ec_adv_confirmations (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            worker_id    INTEGER NOT NULL REFERENCES ec_adv_workers(id) ON DELETE CASCADE,
            pay_date     TEXT NOT NULL,
            net_pesos    INTEGER NOT NULL CHECK (net_pesos > 0),
            confirmed_at TEXT NOT NULL,
            confirmed_by TEXT NOT NULL DEFAULT '',
            removed_at   TEXT,
            removed_by   TEXT NOT NULL DEFAULT '',
            disputed_at  TEXT,
            dispute_note TEXT NOT NULL DEFAULT '',
            UNIQUE(worker_id, pay_date)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_adv_conf_client ON ec_adv_confirmations(client_id, pay_date);
        CREATE TABLE IF NOT EXISTS ec_adv_requests (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id       INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            worker_id       INTEGER NOT NULL REFERENCES ec_adv_workers(id) ON DELETE CASCADE,
            confirmation_id INTEGER NOT NULL REFERENCES ec_adv_confirmations(id) ON DELETE CASCADE,
            person_id       INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            worker_name     TEXT NOT NULL DEFAULT '',
            pay_date        TEXT NOT NULL,
            net_pesos       INTEGER NOT NULL,
            amount_pesos    INTEGER NOT NULL CHECK (amount_pesos > 0),
            cost_pesos      INTEGER NOT NULL CHECK (cost_pesos >= 0),
            cap_pct         INTEGER NOT NULL,
            cost_bp         INTEGER NOT NULL,
            status          TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'deducted', 'rejected', 'cancelled')),
            requested_at    TEXT NOT NULL,
            decided_at      TEXT,
            decided_by      TEXT NOT NULL DEFAULT '',
            reject_reason   TEXT NOT NULL DEFAULT '',
            deducted_at     TEXT,
            deducted_by     TEXT NOT NULL DEFAULT '',
            cancelled_at    TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_adv_req_client ON ec_adv_requests(client_id, id);
        CREATE INDEX IF NOT EXISTS idx_ec_adv_req_person ON ec_adv_requests(person_id, id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_adv_req_one_live ON ec_adv_requests(person_id) WHERE person_id IS NOT NULL AND status IN ('requested', 'approved');
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_adv_req_one_per_period ON ec_adv_requests(confirmation_id) WHERE status IN ('requested', 'approved', 'deducted');
        CREATE TABLE IF NOT EXISTS ec_adv_acceptances (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            request_id   INTEGER NOT NULL UNIQUE REFERENCES ec_adv_requests(id) ON DELETE CASCADE,
            person_id    INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            version      TEXT NOT NULL,
            marker       TEXT NOT NULL,
            pay_date     TEXT NOT NULL,
            amount_pesos INTEGER NOT NULL,
            cost_pesos   INTEGER NOT NULL,
            accepted_at  TEXT NOT NULL
        );
    `);

    const stamp = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' '); // «2026-12-12 10:30:00» en UTC, como el resto de las tablas ec_*
    const nowIso = () => stamp(Date.now());
    const getState = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const setState = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));

    // ---- el interruptor global y los tres ajustes (los valores de la maqueta son de EJEMPLO: SGN los cambia) ----
    const isEnabled = () => getState(KEYS.enabled) === '1';
    function setEnabled(on) { setState(KEYS.enabled, on ? '1' : '0'); return isEnabled(); }
    function numberSetting(key, fallback, [min, max]) {
        const raw = getState(key);
        const n = raw === null ? NaN : Number(raw);
        return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
    }
    const getSettings = () => ({
        capPct: numberSetting(KEYS.capPct, ea.DEFAULTS.capPct, ea.RANGES.capPct),
        costBp: numberSetting(KEYS.costBp, ea.DEFAULTS.costBp, ea.RANGES.costBp),
        minPesos: numberSetting(KEYS.minPesos, ea.DEFAULTS.minPesos, ea.RANGES.minPesos),
    });
    const setSettings = db.transaction((fields) => {
        Object.keys(fields).forEach((k) => { if (KEYS[k]) setState(KEYS[k], fields[k]); });
        return getSettings();
    });

    // ---- trabajadores ----
    const WORKER_SQL = `SELECT w.*, c.name AS customer_name, c.phone AS customer_phone,
        (SELECT l.person_id FROM ec_person_links l WHERE l.client_id = w.client_id AND l.customer_id = w.customer_id) AS person_id
        FROM ec_adv_workers w JOIN ec_customers c ON c.id = w.customer_id`;
    const mapWorker = (r) => (r ? {
        id: r.id, clientId: r.client_id, customerId: r.customer_id, active: !!r.active, name: r.customer_name, phone: r.customer_phone, personLinked: r.person_id !== null && r.person_id !== undefined,
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by,
    } : null);
    const listWorkers = (clientId) => db.prepare(`${WORKER_SQL} WHERE w.client_id = ? ORDER BY w.id`).all(clientId).map(mapWorker);
    const getWorker = (clientId, id) => mapWorker(db.prepare(`${WORKER_SQL} WHERE w.client_id = ? AND w.id = ?`).get(clientId, Number(id) || 0));
    // Las personas ligadas a este negocio que todavía no son trabajadores (de ahí elige la empresa)
    const listCandidates = (clientId) => db.prepare(`SELECT c.id, c.name, c.phone FROM ec_person_links l JOIN ec_customers c ON c.id = l.customer_id
        WHERE l.client_id = ? AND NOT EXISTS (SELECT 1 FROM ec_adv_workers w WHERE w.client_id = l.client_id AND w.customer_id = l.customer_id) ORDER BY c.name COLLATE NOCASE, c.id LIMIT 300`).all(clientId)
        .map((r) => ({ customerId: r.id, name: r.name, phone: r.phone }));
    function addWorker(clientId, customerId, by) {
        const linked = db.prepare('SELECT 1 AS ok FROM ec_person_links WHERE client_id = ? AND customer_id = ?').get(clientId, Number(customerId) || 0);
        if (!linked) return { error: 'NOT_LINKED' };
        if (db.prepare('SELECT 1 AS ok FROM ec_adv_workers WHERE client_id = ? AND customer_id = ?').get(clientId, customerId)) return { error: 'EXISTS' };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_adv_workers WHERE client_id = ?').get(clientId).n >= MAX_WORKERS) return { error: 'TOO_MANY' };
        const id = db.prepare('INSERT INTO ec_adv_workers (client_id, customer_id, created_at, created_by) VALUES (?, ?, ?, ?)').run(clientId, customerId, nowIso(), by || '').lastInsertRowid;
        return { worker: getWorker(clientId, id) };
    }
    function setWorkerActive(clientId, id, active, by) {
        const before = getWorker(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        if (before.active === !!active) return { worker: before, before };
        db.prepare('UPDATE ec_adv_workers SET active = ?, updated_at = ?, updated_by = ? WHERE id = ? AND client_id = ?').run(active ? 1 : 0, nowIso(), by || '', before.id, clientId);
        return { worker: getWorker(clientId, id), before };
    }
    // Los trabajadores ACTIVOS de una persona, sacados de SUS vínculos: por aquí pasa todo lo que la persona puede ver o pedir (nunca el trabajador de otra persona ni de un negocio sin vínculo)
    const personWorkplaces = (personId) => db.prepare(`SELECT w.*, c.name AS customer_name, c.phone AS customer_phone, l.person_id AS person_id, l.id AS link_id
        FROM ec_person_links l JOIN ec_adv_workers w ON w.client_id = l.client_id AND w.customer_id = l.customer_id JOIN ec_customers c ON c.id = w.customer_id
        WHERE l.person_id = ? AND w.active = 1 ORDER BY l.id`).all(Number(personId) || 0).map((r) => ({ ...mapWorker(r), linkId: r.link_id }));

    // ---- quincenas confirmadas ----
    const USED_SQL = "(SELECT q.status FROM ec_adv_requests q WHERE q.confirmation_id = c.id AND q.status IN ('requested', 'approved', 'deducted') LIMIT 1)";
    const mapConfirmation = (r) => (r ? {
        id: r.id, clientId: r.client_id, workerId: r.worker_id, payDate: r.pay_date, netPesos: r.net_pesos, confirmedAt: r.confirmed_at, confirmedBy: r.confirmed_by, removedAt: r.removed_at, removedBy: r.removed_by,
        disputedAt: r.disputed_at, disputeNote: r.dispute_note, usedStatus: r.used_status || '',
    } : null);
    const CONF_SQL = `SELECT c.*, ${USED_SQL} AS used_status FROM ec_adv_confirmations c`;
    const getConfirmation = (clientId, id) => mapConfirmation(db.prepare(`${CONF_SQL} WHERE c.client_id = ? AND c.id = ?`).get(clientId, Number(id) || 0));
    // Las confirmaciones vigentes (no quitadas) de la quincena de hace unos días en adelante
    const listConfirmations = (clientId, nowMs = Date.now()) => db.prepare(`${CONF_SQL} WHERE c.client_id = ? AND c.removed_at IS NULL AND c.pay_date >= ? ORDER BY c.pay_date, c.id`)
        .all(clientId, ea.addDays(ea.todayIso(nowMs), -SHOW_BACK_DAYS)).map(mapConfirmation);
    // La quincena que la persona puede usar ahora: la primera confirmada, vigente, que no ha pasado y que ningún adelanto ha usado
    const openConfirmation = (workerId, nowMs = Date.now()) => mapConfirmation(db.prepare(`${CONF_SQL} WHERE c.worker_id = ? AND c.removed_at IS NULL AND c.pay_date >= ? AND ${USED_SQL} IS NULL ORDER BY c.pay_date, c.id LIMIT 1`)
        .get(Number(workerId) || 0, ea.earliestUsable(nowMs)));
    const confirmWorker = db.transaction((clientId, workerId, payDate, netPesos, by) => {
        const worker = getWorker(clientId, workerId);
        if (!worker) return { error: 'NOT_FOUND' };
        if (!worker.active) return { error: 'WORKER_INACTIVE' };
        const existing = db.prepare(`${CONF_SQL} WHERE c.worker_id = ? AND c.pay_date = ?`).get(worker.id, payDate);
        const now = nowIso();
        if (existing) {
            const before = mapConfirmation(existing);
            if (before.usedStatus) return { error: 'IN_USE' };
            db.prepare("UPDATE ec_adv_confirmations SET net_pesos = ?, confirmed_at = ?, confirmed_by = ?, removed_at = NULL, removed_by = '', disputed_at = NULL, dispute_note = '' WHERE id = ?").run(netPesos, now, by || '', before.id);
            return { confirmation: getConfirmation(clientId, before.id), before: before.removedAt ? null : before, worker };
        }
        const open = db.prepare('SELECT COUNT(*) AS n FROM ec_adv_confirmations WHERE worker_id = ? AND removed_at IS NULL AND pay_date >= ?').get(worker.id, ea.earliestUsable()).n;
        if (open >= MAX_OPEN_CONFIRMATIONS) return { error: 'TOO_MANY' };
        const id = db.prepare('INSERT INTO ec_adv_confirmations (client_id, worker_id, pay_date, net_pesos, confirmed_at, confirmed_by) VALUES (?, ?, ?, ?, ?, ?)').run(clientId, worker.id, payDate, netPesos, now, by || '').lastInsertRowid;
        return { confirmation: getConfirmation(clientId, id), before: null, worker };
    });
    function removeConfirmation(clientId, id, by) {
        const before = getConfirmation(clientId, id);
        if (!before || before.removedAt) return { error: 'NOT_FOUND' };
        if (before.usedStatus) return { error: 'IN_USE' };
        db.prepare('UPDATE ec_adv_confirmations SET removed_at = ?, removed_by = ? WHERE id = ? AND client_id = ?').run(nowIso(), by || '', before.id, clientId);
        return { confirmation: before, worker: getWorker(clientId, before.workerId) };
    }
    // «Mi quincena no es esa»: la persona avisa y la empresa lo ve; mientras esté el aviso no se puede pedir sobre esa quincena
    function dispute(clientId, id, note) {
        const before = getConfirmation(clientId, id);
        if (!before || before.removedAt) return { error: 'NOT_FOUND' };
        if (before.usedStatus) return { error: 'IN_USE' };
        db.prepare('UPDATE ec_adv_confirmations SET disputed_at = ?, dispute_note = ? WHERE id = ? AND client_id = ?').run(nowIso(), note || '', before.id, clientId);
        return { confirmation: getConfirmation(clientId, id), before };
    }

    // ---- adelantos ----
    const mapRequest = (r) => (r ? {
        id: r.id, clientId: r.client_id, workerId: r.worker_id, confirmationId: r.confirmation_id, personId: r.person_id, workerName: r.worker_name, payDate: r.pay_date, netPesos: r.net_pesos, amountPesos: r.amount_pesos,
        costPesos: r.cost_pesos, totalPesos: r.amount_pesos + r.cost_pesos, capPct: r.cap_pct, costBp: r.cost_bp, status: r.status, requestedAt: r.requested_at, decidedAt: r.decided_at, decidedBy: r.decided_by,
        rejectReason: r.reject_reason, deductedAt: r.deducted_at, deductedBy: r.deducted_by, cancelledAt: r.cancelled_at,
    } : null);
    const getRequest = (clientId, id) => mapRequest(db.prepare('SELECT * FROM ec_adv_requests WHERE client_id = ? AND id = ?').get(clientId, Number(id) || 0));
    const getRequestOfPerson = (personId, id) => mapRequest(db.prepare('SELECT * FROM ec_adv_requests WHERE person_id = ? AND id = ?').get(Number(personId) || 0, Number(id) || 0));
    const listRequestsOfClient = (clientId) => db.prepare('SELECT * FROM ec_adv_requests WHERE client_id = ? ORDER BY id DESC LIMIT 500').all(clientId).map(mapRequest);
    const listRequestsOfPerson = (personId, limit = 20) => db.prepare('SELECT * FROM ec_adv_requests WHERE person_id = ? ORDER BY id DESC LIMIT ?').all(Number(personId) || 0, limit).map(mapRequest);
    const liveRequestOfPerson = (personId) => mapRequest(db.prepare("SELECT * FROM ec_adv_requests WHERE person_id = ? AND status IN ('requested', 'approved') ORDER BY id DESC LIMIT 1").get(Number(personId) || 0));

    // Todas las revisiones de un pedido, SIN guardar nada (el servidor las hace antes de pedir el PIN, para que un pedido inválido no gaste intentos del PIN, y otra vez dentro de la transacción al guardar).
    // El tope y el costo se calculan con la quincena confirmada y los ajustes de SGN de este momento, nunca con lo que mandó la pantalla.
    function checkRequest({ personId, worker, confirmationId, amountRaw, nowMs = Date.now() }) {
        const conf = getConfirmation(worker.clientId, confirmationId);
        if (!conf || conf.workerId !== worker.id || conf.removedAt) return { error: 'NOT_FOUND' };
        if (conf.payDate < ea.earliestUsable(nowMs)) return { error: 'PERIOD_PAST' };
        if (conf.disputedAt) return { error: 'DISPUTED' };
        if (liveRequestOfPerson(personId)) return { error: 'ALREADY_LIVE' };
        if (conf.usedStatus) return { error: 'PERIOD_USED' };
        const settings = getSettings();
        const checked = ea.checkAmount(amountRaw, conf.netPesos, settings);
        if (checked.code) return { error: checked.code, detail: checked.detail };
        return { conf, settings, checked };
    }
    // Pedir un adelanto: dentro de una transacción
    const createRequest = db.transaction(({ personId, worker, confirmationId, amountRaw, nowMs = Date.now() }) => {
        const found = checkRequest({ personId, worker, confirmationId, amountRaw, nowMs });
        if (found.error) return found;
        const { conf, settings, checked } = found;
        const now = stamp(nowMs);
        try {
            const id = db.prepare(`INSERT INTO ec_adv_requests (client_id, worker_id, confirmation_id, person_id, worker_name, pay_date, net_pesos, amount_pesos, cost_pesos, cap_pct, cost_bp, status, requested_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'requested', ?)`).run(worker.clientId, worker.id, conf.id, personId, worker.name, conf.payDate, conf.netPesos, checked.amount, checked.cost, settings.capPct, settings.costBp, now).lastInsertRowid;
            db.prepare('INSERT INTO ec_adv_acceptances (request_id, person_id, version, marker, pay_date, amount_pesos, cost_pesos, accepted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                .run(id, personId, ea.AUTH_VERSION, ea.AUTH_MARKER, conf.payDate, checked.amount, checked.cost, now);
            return { request: getRequest(worker.clientId, id), confirmation: conf };
        } catch (err) {
            // los índices únicos son la red de seguridad (un adelanto vigente por persona y uno por quincena)
            if (/UNIQUE/i.test(String(err && err.message))) return { error: liveRequestOfPerson(personId) ? 'ALREADY_LIVE' : 'PERIOD_USED' };
            throw err;
        }
    });
    // La empresa decide (aprobar, rechazar con motivo, aplicar el descuento); la persona solo puede cancelar mientras siga «Pedido»
    const decide = db.transaction((clientId, id, action, by, reason) => {
        const before = getRequest(clientId, id);
        if (!before) return { error: 'NOT_FOUND' };
        if (!ea.canTransition(action, before.status, 'business')) return { error: 'STATE' };
        const now = nowIso();
        if (action === 'approve') db.prepare("UPDATE ec_adv_requests SET status = 'approved', decided_at = ?, decided_by = ? WHERE id = ? AND client_id = ? AND status = 'requested'").run(now, by || '', before.id, clientId);
        else if (action === 'reject') db.prepare("UPDATE ec_adv_requests SET status = 'rejected', decided_at = ?, decided_by = ?, reject_reason = ? WHERE id = ? AND client_id = ? AND status = 'requested'").run(now, by || '', reason || '', before.id, clientId);
        else db.prepare("UPDATE ec_adv_requests SET status = 'deducted', deducted_at = ?, deducted_by = ? WHERE id = ? AND client_id = ? AND status = 'approved'").run(now, by || '', before.id, clientId);
        return { request: getRequest(clientId, id), before };
    });
    const cancelByPerson = db.transaction((personId, id) => {
        const before = getRequestOfPerson(personId, id);
        if (!before) return { error: 'NOT_FOUND' };
        if (!ea.canTransition('cancel', before.status, 'person')) return { error: 'STATE' };
        db.prepare("UPDATE ec_adv_requests SET status = 'cancelled', cancelled_at = ? WHERE id = ? AND person_id = ? AND status = 'requested'").run(nowIso(), before.id, personId);
        return { request: getRequestOfPerson(personId, id), before };
    });

    // Lo que ve SGN de todo esto: solo cuentas, nada de personas (para la pantalla pequeña del interruptor)
    const counts = () => ({
        workers: db.prepare('SELECT COUNT(*) AS n FROM ec_adv_workers WHERE active = 1').get().n,
        live: db.prepare("SELECT COUNT(*) AS n FROM ec_adv_requests WHERE status IN ('requested', 'approved')").get().n,
        deducted: db.prepare("SELECT COUNT(*) AS n FROM ec_adv_requests WHERE status = 'deducted'").get().n,
    });

    // Borrar mi cuenta: el adelanto VIGENTE y su autorización se quedan (la empresa todavía tiene que descontarlo; [POR CONFIRMAR con abogado] por cuánto tiempo se conservan); lo demás queda anónimo
    const deleteAll = db.transaction((personId) => {
        db.prepare("UPDATE ec_adv_requests SET worker_name = '' WHERE person_id = ? AND status NOT IN ('requested', 'approved')").run(personId);
        db.prepare("UPDATE ec_adv_confirmations SET dispute_note = '' WHERE worker_id IN (SELECT w.id FROM ec_person_links l JOIN ec_adv_workers w ON w.client_id = l.client_id AND w.customer_id = l.customer_id WHERE l.person_id = ?)").run(personId);
        db.prepare('UPDATE ec_adv_acceptances SET person_id = NULL WHERE person_id = ?').run(personId);
        db.prepare('UPDATE ec_adv_requests SET person_id = NULL WHERE person_id = ?').run(personId);
    });
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    return {
        isEnabled, setEnabled, getSettings, setSettings, listWorkers, getWorker, listCandidates, addWorker, setWorkerActive, personWorkplaces, listConfirmations, getConfirmation, openConfirmation,
        confirmWorker, removeConfirmation, dispute, getRequest, getRequestOfPerson, listRequestsOfClient, listRequestsOfPerson, liveRequestOfPerson, checkRequest, createRequest, decide, cancelByPerson, counts, deleteAll,
    };
};
