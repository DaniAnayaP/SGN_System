'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 3: PRÉSTAMOS CON UN PRESTAMISTA ALIADO. Las tablas y los ajustes globales; db.js lo carga con UNA línea y exporta `endLoan`.
//   ec_loan_allies     los prestamistas aliados que SGN da de alta (de ejemplo): nombre, costo por quincena, plazos permitidos y el monto más alto que atienden. Son de SGN, no de una persona
//   ec_loan_people     una sola marca por persona: cuándo se le sumó el nivel por la quincena que su empresa confirmó (se suma una vez y se queda)
//   ec_loan_requests   cada solicitud y, si se aprueba y se deposita, el préstamo: monto, costo, cuota, plazo, nivel, el RESUMEN DE INGRESOS compartido (vigente 7 días), el estado y quién lo movió. Guarda una COPIA del nombre
//                      y el celular de la persona (lo único que ve el prestamista además del resumen) y la versión del aviso que aceptó
//   ec_loan_payments   los pagos que el prestamista le dice a SGN que recibió (la app NO confirma pagos: el equipo de SGN los anota)
//   ec_loan_events     el historial de cada préstamo (lo que la persona ve como «Historial del préstamo»)
// El interruptor GLOBAL «Préstamos con aliados» y sus ajustes (los 5 niveles, la cuota máxima y los meses mínimos) viven en system_state (apagado por omisión: sin fila = apagado).
// El nivel de la persona NUNCA se guarda a mano: sale siempre del historial de sus préstamos (endLoan.levelFrom). SGN no presta ni mueve dinero. Reglas puras y validación: endLoan.js.
// Los ingresos salen de Finanzas por el ayudante `finance` (solo ingresos de la persona, por mes) y de las quincenas que su empresa confirmó por `advance`: este archivo no toca esas tablas.
// ---------------------------------------------------------------------------
const el = require('./endLoan');

const KEYS = { enabled: 'mi_loan_enabled', levels: 'mi_loan_levels', cuotaPct: 'mi_loan_cuota_pct', minMonths: 'mi_loan_min_months' };
const MAX_REQUESTS_PER_PERSON = 200;

module.exports = function createEndLoanDb(db, { endPersons, finance, advance }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_loan_allies (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            name       TEXT NOT NULL,
            status     TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused')),
            is_example INTEGER NOT NULL DEFAULT 1,
            cost_bp    INTEGER NOT NULL CHECK (cost_bp >= 0),
            terms      TEXT NOT NULL,
            max_pesos  INTEGER NOT NULL CHECK (max_pesos > 0),
            created_at TEXT NOT NULL,
            created_by TEXT NOT NULL DEFAULT '',
            updated_at TEXT,
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS ec_loan_people (
            person_id         INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            employer_bonus_at TEXT,
            created_at        TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_loan_requests (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            ally_id         INTEGER NOT NULL REFERENCES ec_loan_allies(id),
            ally_name       TEXT NOT NULL DEFAULT '',
            person_id       INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            person_name     TEXT NOT NULL DEFAULT '',
            person_phone    TEXT NOT NULL DEFAULT '',
            level           INTEGER NOT NULL,
            amount_pesos    INTEGER NOT NULL CHECK (amount_pesos > 0),
            terms           INTEGER NOT NULL CHECK (terms > 0),
            cost_bp         INTEGER NOT NULL,
            cost_pesos      INTEGER NOT NULL CHECK (cost_pesos >= 0),
            total_pesos     INTEGER NOT NULL CHECK (total_pesos > 0),
            cuota_pesos     INTEGER NOT NULL CHECK (cuota_pesos > 0),
            summary         TEXT NOT NULL DEFAULT '',
            consent_version TEXT NOT NULL,
            consent_marker  TEXT NOT NULL,
            consent_at      TEXT NOT NULL,
            consent_shared  TEXT NOT NULL,
            data_expires_at TEXT NOT NULL,
            data_cleared_at TEXT,
            data_revoked_at TEXT,
            status          TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'review', 'approved', 'deposited', 'current', 'late', 'paid', 'rejected', 'cancelled')),
            requested_at    TEXT NOT NULL,
            reviewed_at     TEXT,
            reviewed_by     TEXT NOT NULL DEFAULT '',
            decided_at      TEXT,
            decided_by      TEXT NOT NULL DEFAULT '',
            reject_reason   TEXT NOT NULL DEFAULT '',
            human_review_at TEXT,
            deposit_on      TEXT,
            deposited_at    TEXT,
            deposited_by    TEXT NOT NULL DEFAULT '',
            late_count      INTEGER NOT NULL DEFAULT 0,
            paid_pesos      INTEGER NOT NULL DEFAULT 0,
            closed_at       TEXT,
            cancelled_at    TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_loan_req_person ON ec_loan_requests(person_id, id);
        CREATE INDEX IF NOT EXISTS idx_ec_loan_req_ally ON ec_loan_requests(ally_id, status);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_loan_req_one_live ON ec_loan_requests(person_id) WHERE person_id IS NOT NULL AND status IN ('requested', 'review', 'approved', 'deposited', 'current', 'late');
        CREATE TABLE IF NOT EXISTS ec_loan_payments (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            request_id    INTEGER NOT NULL REFERENCES ec_loan_requests(id) ON DELETE CASCADE,
            amount_pesos  INTEGER NOT NULL CHECK (amount_pesos > 0),
            paid_on       TEXT NOT NULL,
            registered_at TEXT NOT NULL,
            registered_by TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_loan_pay_req ON ec_loan_payments(request_id, id);
        CREATE TABLE IF NOT EXISTS ec_loan_events (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            request_id INTEGER NOT NULL REFERENCES ec_loan_requests(id) ON DELETE CASCADE,
            at         TEXT NOT NULL,
            kind       TEXT NOT NULL,
            actor      TEXT NOT NULL DEFAULT '',
            detail     TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_loan_ev_req ON ec_loan_events(request_id, id);
    `);
    // La vista que la persona eligió para pedir (Pestañas / Tarjetas / Botones): una sola por persona, en su cuenta; '' = todavía no eligió
    { const have = db.prepare('PRAGMA table_info(ec_loan_people)').all().map((c) => c.name);
        if (!have.includes('view_pref')) db.exec("ALTER TABLE ec_loan_people ADD COLUMN view_pref TEXT NOT NULL DEFAULT ''"); }

    const stamp =(ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' '); // «2026-12-12 10:30:00» en UTC, como el resto de las tablas ec_*
    const nowIso = () => stamp(Date.now());
    const getState = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const setState = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));

    // ---- el interruptor global y los ajustes (los valores de la maqueta son de EJEMPLO: SGN los cambia) ----
    const isEnabled = () => getState(KEYS.enabled) === '1';
    function setEnabled(on) { setState(KEYS.enabled, on ? '1' : '0'); return isEnabled(); }
    function getLevels() {
        const raw = getState(KEYS.levels);
        if (raw === null) return el.DEFAULT_LEVELS.slice();
        const parsed = el.readLevels(raw.split(',').map(Number));
        return parsed.levels || el.DEFAULT_LEVELS.slice();
    }
    function numberSetting(key, fallback, [min, max]) {
        const raw = getState(key);
        const n = raw === null ? NaN : Number(raw);
        return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
    }
    const getSettings = () => ({ levels: getLevels(), cuotaPct: numberSetting(KEYS.cuotaPct, el.DEFAULTS.cuotaPct, el.RANGES.cuotaPct), minMonths: numberSetting(KEYS.minMonths, el.DEFAULTS.minMonths, el.RANGES.minMonths) });
    const setSettings = db.transaction((fields) => {
        if (fields.levels) setState(KEYS.levels, fields.levels.join(','));
        if (fields.cuotaPct !== undefined) setState(KEYS.cuotaPct, fields.cuotaPct);
        if (fields.minMonths !== undefined) setState(KEYS.minMonths, fields.minMonths);
        return getSettings();
    });

    // ---- aliados ----
    const mapAlly = (r) => (r ? {
        id: r.id, name: r.name, status: r.status, isExample: !!r.is_example, costBp: r.cost_bp, terms: String(r.terms).split(',').map(Number), maxPesos: r.max_pesos,
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at || '', updatedBy: r.updated_by,
    } : null);
    const getAlly = (id) => mapAlly(db.prepare('SELECT * FROM ec_loan_allies WHERE id = ?').get(Number(id) || 0));
    const listAllies = () => db.prepare('SELECT * FROM ec_loan_allies ORDER BY id DESC').all().map(mapAlly);
    const listActiveAllies = () => db.prepare("SELECT * FROM ec_loan_allies WHERE status = 'active' ORDER BY id").all().map(mapAlly);
    const liveCountOfAlly = (id) => db.prepare("SELECT COUNT(*) AS n FROM ec_loan_requests WHERE ally_id = ? AND status IN ('requested', 'review', 'approved', 'deposited', 'current', 'late')").get(id).n;
    const anyCountOfAlly = (id) => db.prepare('SELECT COUNT(*) AS n FROM ec_loan_requests WHERE ally_id = ?').get(id).n;
    function createAlly(f, by) {
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_loan_allies').get().n >= el.MAX_ALLIES) return { error: 'TOO_MANY_ALLIES' };
        const id = db.prepare('INSERT INTO ec_loan_allies (name, status, is_example, cost_bp, terms, max_pesos, created_at, created_by) VALUES (?, \'draft\', ?, ?, ?, ?, ?, ?)')
            .run(f.name, f.isExample ? 1 : 0, f.costBp, f.terms.join(','), f.maxPesos, nowIso(), by || '').lastInsertRowid;
        return { ally: getAlly(id) };
    }
    // Las condiciones (costo, plazos, monto más alto) no se tocan con solicitudes o préstamos en curso: lo que la persona vio al pedir no puede cambiar. Ya estando todo cerrado se pueden cambiar (cada solicitud guarda su copia).
    const LOCKED_FIELDS = ['costBp', 'terms', 'maxPesos'];
    function updateAlly(id, f, by) {
        const cur = getAlly(id);
        if (!cur) return { error: 'NOT_FOUND' };
        const changed = Object.keys(f).filter((k) => f[k] !== undefined && JSON.stringify(f[k]) !== JSON.stringify(cur[k]));
        if (!changed.length) return { error: 'NOTHING' };
        if (changed.some((k) => LOCKED_FIELDS.includes(k)) && liveCountOfAlly(cur.id) > 0) return { error: 'ALLY_LOCKED' };
        const next = { ...cur, ...f };
        db.prepare('UPDATE ec_loan_allies SET name = ?, is_example = ?, cost_bp = ?, terms = ?, max_pesos = ?, updated_at = ?, updated_by = ? WHERE id = ?')
            .run(next.name, next.isExample ? 1 : 0, next.costBp, next.terms.join(','), next.maxPesos, nowIso(), by || '', cur.id);
        return { ally: getAlly(cur.id), before: cur, changed };
    }
    function setAllyStatus(id, status, by) {
        const cur = getAlly(id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!(el.ALLY_FLOW[cur.status] || []).includes(status)) return { error: 'STATUS' };
        db.prepare('UPDATE ec_loan_allies SET status = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(status, nowIso(), by || '', cur.id);
        return { ally: getAlly(cur.id), before: cur };
    }

    // ---- solicitudes y préstamos ----
    const parseSummary = (text) => { try { const o = JSON.parse(text); return o && typeof o === 'object' ? o : null; } catch { return null; } };
    function mapRequest(r) {
        if (!r) return null;
        return {
            id: r.id, allyId: r.ally_id, allyName: r.ally_name, personId: r.person_id, personName: r.person_name, personPhone: r.person_phone, level: r.level, amountPesos: r.amount_pesos, terms: r.terms, costBp: r.cost_bp,
            costPesos: r.cost_pesos, totalPesos: r.total_pesos, cuotaPesos: r.cuota_pesos, summary: r.summary ? parseSummary(r.summary) : null, consentVersion: r.consent_version, consentAt: r.consent_at,
            dataExpiresAt: r.data_expires_at, dataClearedAt: r.data_cleared_at, dataRevokedAt: r.data_revoked_at, status: r.status, requestedAt: r.requested_at, reviewedAt: r.reviewed_at, reviewedBy: r.reviewed_by,
            decidedAt: r.decided_at, decidedBy: r.decided_by, rejectReason: r.reject_reason, humanReviewAt: r.human_review_at, depositOn: r.deposit_on, depositedAt: r.deposited_at, depositedBy: r.deposited_by,
            lateCount: r.late_count, paidPesos: r.paid_pesos, remainingPesos: Math.max(0, r.total_pesos - r.paid_pesos), closedAt: r.closed_at, cancelledAt: r.cancelled_at, anonymous: r.person_id == null,
        };
    }
    const getRequest = (id) => mapRequest(db.prepare('SELECT * FROM ec_loan_requests WHERE id = ?').get(Number(id) || 0));
    const getRequestOfPerson = (personId, id) => mapRequest(db.prepare('SELECT * FROM ec_loan_requests WHERE person_id = ? AND id = ?').get(Number(personId) || 0, Number(id) || 0));
    const listRequestsOfPerson = (personId, limit = 20) => db.prepare('SELECT * FROM ec_loan_requests WHERE person_id = ? ORDER BY id DESC LIMIT ?').all(Number(personId) || 0, limit).map(mapRequest);
    const liveRequestOfPerson = (personId) => mapRequest(db.prepare("SELECT * FROM ec_loan_requests WHERE person_id = ? AND status IN ('requested', 'review', 'approved', 'deposited', 'current', 'late') ORDER BY id DESC LIMIT 1").get(Number(personId) || 0));
    const listPre = () => db.prepare("SELECT * FROM ec_loan_requests WHERE status IN ('requested', 'review', 'approved', 'rejected', 'cancelled') ORDER BY id DESC LIMIT 2000").all().map(mapRequest);
    const listLoans = () => db.prepare("SELECT * FROM ec_loan_requests WHERE status IN ('approved', 'deposited', 'current', 'late', 'paid') ORDER BY id DESC LIMIT 2000").all().map(mapRequest);
    const listPaymentsOf = (requestId) => db.prepare('SELECT * FROM ec_loan_payments WHERE request_id = ? ORDER BY id').all(requestId).map((p) => ({ id: p.id, requestId: p.request_id, amountPesos: p.amount_pesos, paidOn: p.paid_on, registeredAt: p.registered_at, registeredBy: p.registered_by }));
    const listPaymentsAdmin = () => db.prepare(`SELECT p.*, r.ally_name AS ally_name, r.person_name AS person_name, r.person_id AS person_id FROM ec_loan_payments p JOIN ec_loan_requests r ON r.id = p.request_id ORDER BY p.id DESC LIMIT 2000`).all()
        .map((p) => ({ id: p.id, requestId: p.request_id, allyName: p.ally_name, personName: p.person_name, anonymous: p.person_id == null, amountPesos: p.amount_pesos, paidOn: p.paid_on, registeredAt: p.registered_at, registeredBy: p.registered_by }));
    const listEvents = (requestId) => db.prepare('SELECT * FROM ec_loan_events WHERE request_id = ? ORDER BY id').all(requestId).map((e) => ({ id: e.id, at: e.at, kind: e.kind, actor: e.actor, detail: e.detail }));
    const addEvent = (requestId, kind, actor, detail, at = nowIso()) => db.prepare('INSERT INTO ec_loan_events (request_id, at, kind, actor, detail) VALUES (?, ?, ?, ?, ?)').run(requestId, at, kind, actor || '', detail || '');

    // ---- lo que la persona tiene para pedir: su nivel, sus ingresos y los ajustes de SGN ----
    // La quincena que la empresa confirmó: la más reciente de sus lugares de trabajo. La primera vez que existe una, se suma el nivel (queda marcado y no se pierde si la confirmación caduca).
    function employerNet(personId) {
        let best = null;
        try {
            for (const w of advance ? advance.personWorkplaces(personId) : []) {
                for (const c of advance.listConfirmations(w.clientId)) if (c.workerId === w.id && (!best || c.payDate > best.payDate)) best = c;
            }
        } catch { /* sin Adelanto no hay quincena confirmada */ }
        return best ? best.netPesos : 0;
    }
    function ensureBonus(personId, hasConfirmation) {
        const row = db.prepare('SELECT * FROM ec_loan_people WHERE person_id = ?').get(personId);
        if (row && row.employer_bonus_at) return true;
        if (!hasConfirmation) return false;
        const now = nowIso();
        if (row) db.prepare('UPDATE ec_loan_people SET employer_bonus_at = ? WHERE person_id = ?').run(now, personId);
        else db.prepare('INSERT INTO ec_loan_people (person_id, employer_bonus_at, created_at) VALUES (?, ?, ?)').run(personId, now, now);
        return true;
    }
    const VIEWS = ['tabs', 'cards', 'chips'];
    function viewPref(personId) {
        const row = db.prepare('SELECT view_pref FROM ec_loan_people WHERE person_id = ?').get(Number(personId) || 0);
        return row && VIEWS.includes(row.view_pref) ? row.view_pref : '';
    }
    function setViewPref(personId, view) {
        const pid = Number(personId) || 0;
        if (!pid || !VIEWS.includes(view)) return false;
        db.prepare('INSERT INTO ec_loan_people (person_id, created_at, view_pref) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET view_pref = excluded.view_pref').run(pid, nowIso(), view);
        return true;
    }
    function personContext(personId, nowMs = Date.now()) {
        const pid = Number(personId) || 0;
        const settings = getSettings();
        const netPesos = employerNet(pid);
        const bonus = ensureBonus(pid, netPesos > 0);
        const loans = db.prepare("SELECT status, late_count FROM ec_loan_requests WHERE person_id = ? AND status = 'paid' ORDER BY id").all(pid).map((r) => ({ status: r.status, lateCount: r.late_count }));
        const level = el.levelFrom({ bonus, loans });
        const oldest = el.windowMonths(nowMs)[el.WINDOW_MONTHS - 1];
        const financeRows = finance ? finance.incomeByMonth(pid, oldest).map((r) => ({ month: r.month, pesos: Math.round(r.cents / 100) })) : [];
        const income = el.summarizeIncome({ financeRows, employerNetPesos: netPesos, nowMs, minMonths: settings.minMonths });
        return { settings, level, bonus, loansPaid: loans.length, levelLimit: el.levelLimit(settings.levels, level), income };
    }

    // ---- caducar lo que ya pasó de 7 días: el resumen se borra y lo que seguía sin atender se cancela ----
    const sweep = db.transaction((nowMs = Date.now()) => {
        const now = stamp(nowMs);
        const stale = db.prepare("SELECT id, status FROM ec_loan_requests WHERE summary != '' AND data_expires_at <= ?").all(now);
        for (const r of stale) {
            if (r.status === 'requested' || r.status === 'review') {
                db.prepare("UPDATE ec_loan_requests SET status = 'cancelled', cancelled_at = ?, summary = '', data_cleared_at = ? WHERE id = ?").run(now, now, r.id);
                addEvent(r.id, 'expired', 'system', '', now);
            } else db.prepare("UPDATE ec_loan_requests SET summary = '', data_cleared_at = ? WHERE id = ?").run(now, r.id);
        }
        return stale.length;
    });

    // ---- pedir ----
    // Todas las revisiones, SIN guardar nada (el servidor las hace antes de pedir el PIN, para que un pedido inválido no gaste intentos), y otra vez dentro de la transacción al guardar.
    function checkRequest({ personId, allyId, amountRaw, termsRaw, nowMs = Date.now() }) {
        sweep(nowMs);
        const ally = getAlly(allyId);
        if (!ally || ally.status !== 'active') return { error: 'ALLY' };
        if (liveRequestOfPerson(personId)) return { error: 'ALREADY_LIVE' };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_loan_requests WHERE person_id = ?').get(Number(personId) || 0).n >= MAX_REQUESTS_PER_PERSON) return { error: 'TOO_MANY' };
        const ctx = personContext(personId, nowMs);
        const checked = el.checkRequest({ amountRaw, termsRaw, ally, levels: ctx.settings.levels, level: ctx.level, income: ctx.income, settings: ctx.settings });
        if (checked.code) return { error: checked.code, detail: checked.detail };
        return { ally, ctx, checked };
    }
    const createRequest = db.transaction(({ person, allyId, amountRaw, termsRaw, shownPhone, nowMs = Date.now() }) => {
        const found = checkRequest({ personId: person.id, allyId, amountRaw, termsRaw, nowMs });
        if (found.error) return found;
        const { ally, ctx, checked } = found;
        const now = stamp(nowMs);
        const expires = stamp(nowMs + el.DATA_DAYS * 86400000);
        try {
            const id = db.prepare(`INSERT INTO ec_loan_requests (ally_id, ally_name, person_id, person_name, person_phone, level, amount_pesos, terms, cost_bp, cost_pesos, total_pesos, cuota_pesos, summary,
                consent_version, consent_marker, consent_at, consent_shared, data_expires_at, status, requested_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'requested', ?)`)
                .run(ally.id, ally.name, person.id, person.name, shownPhone, ctx.level, checked.amount, checked.terms, ally.costBp, checked.cost, checked.total, checked.cuota, JSON.stringify(el.shareable(ctx.income)),
                    el.CONSENT_VERSION, el.CONSENT_MARKER, now, el.SHARED_FIELDS, expires, now).lastInsertRowid;
            addEvent(id, 'requested', 'person', `${el.money(checked.amount)} · ${checked.terms}`, now);
            return { request: getRequest(id), ctx };
        } catch (err) {
            if (/UNIQUE/i.test(String(err && err.message))) return { error: 'ALREADY_LIVE' };
            throw err;
        }
    });

    // ---- lo que anota el equipo de SGN por el aliado ----
    // action: review | approve | reject | deposit | pay | late. opts: { reason, depositOn, amountPesos, paidOn } ya validados. Devuelve { request, before, event } o { error }.
    const act = db.transaction((id, action, by, opts = {}, nowMs = Date.now()) => {
        sweep(nowMs);
        const cur = getRequest(id);
        if (!cur) return { error: 'NOT_FOUND' };
        const now = stamp(nowMs);
        const reopen = action === 'review' && cur.status === 'rejected' && !!cur.humanReviewAt && el.dataStillShared(cur, nowMs);
        if (!reopen && !el.canTransition(action, cur.status, 'lender')) return { error: 'STATE' };
        if (cur.anonymous && !el.OPEN_LOAN.includes(cur.status)) return { error: 'ANONYMOUS' };
        try {
            if (action === 'review') {
                db.prepare("UPDATE ec_loan_requests SET status = 'review', reviewed_at = ?, reviewed_by = ?, decided_at = NULL, decided_by = '', reject_reason = '' WHERE id = ?").run(now, by || '', cur.id);
                addEvent(cur.id, reopen ? 'reopened' : 'review', 'lender', '', now);
            } else if (action === 'approve') {
                db.prepare("UPDATE ec_loan_requests SET status = 'approved', decided_at = ?, decided_by = ? WHERE id = ?").run(now, by || '', cur.id);
                addEvent(cur.id, 'approved', 'lender', '', now);
            } else if (action === 'reject') {
                db.prepare("UPDATE ec_loan_requests SET status = 'rejected', decided_at = ?, decided_by = ?, reject_reason = ? WHERE id = ?").run(now, by || '', opts.reason || '', cur.id);
                addEvent(cur.id, 'rejected', 'lender', opts.reason || '', now);
            } else if (action === 'deposit') {
                db.prepare("UPDATE ec_loan_requests SET status = 'deposited', deposit_on = ?, deposited_at = ?, deposited_by = ? WHERE id = ?").run(opts.depositOn, now, by || '', cur.id);
                addEvent(cur.id, 'deposited', 'lender', opts.depositOn, now);
            } else if (action === 'late') {
                db.prepare("UPDATE ec_loan_requests SET status = 'late', late_count = late_count + 1 WHERE id = ?").run(cur.id);
                addEvent(cur.id, 'late', 'lender', '', now);
            } else if (action === 'pay') {
                if (opts.amountPesos > cur.remainingPesos) return { error: 'PAY_OVER', detail: cur.remainingPesos };
                if (cur.depositOn && opts.paidOn < cur.depositOn) return { error: 'PAY_DATE_BEFORE' };
                db.prepare('INSERT INTO ec_loan_payments (request_id, amount_pesos, paid_on, registered_at, registered_by) VALUES (?, ?, ?, ?, ?)').run(cur.id, opts.amountPesos, opts.paidOn, now, by || '');
                const paid = cur.paidPesos + opts.amountPesos;
                if (paid >= cur.totalPesos) {
                    db.prepare("UPDATE ec_loan_requests SET status = 'paid', paid_pesos = ?, closed_at = ? WHERE id = ?").run(paid, now, cur.id);
                    addEvent(cur.id, 'payment', 'lender', `${opts.amountPesos}|${opts.paidOn}`, now);
                    addEvent(cur.id, 'paid', 'system', '', now);
                } else {
                    db.prepare("UPDATE ec_loan_requests SET status = 'current', paid_pesos = ? WHERE id = ?").run(paid, cur.id);
                    addEvent(cur.id, 'payment', 'lender', `${opts.amountPesos}|${opts.paidOn}`, now);
                }
            } else return { error: 'ACTION' };
        } catch (err) {
            if (/UNIQUE/i.test(String(err && err.message))) return { error: 'ALREADY_LIVE' };
            throw err;
        }
        return { request: getRequest(cur.id), before: cur };
    });

    // ---- lo que hace la persona ----
    const cancelByPerson = db.transaction((personId, id, nowMs = Date.now()) => {
        sweep(nowMs);
        const cur = getRequestOfPerson(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!el.canTransition('cancel', cur.status, 'person')) return { error: 'STATE' };
        const now = stamp(nowMs);
        db.prepare("UPDATE ec_loan_requests SET status = 'cancelled', cancelled_at = ?, summary = '', data_cleared_at = ? WHERE id = ? AND person_id = ? AND status = 'requested'").run(now, now, cur.id, personId);
        addEvent(cur.id, 'cancelled', 'person', '', now);
        return { request: getRequestOfPerson(personId, id), before: cur };
    });
    // Quitar el permiso de datos: el resumen se borra ya. Si todavía no se depositaba nada, la solicitud se cancela (sin datos no se puede decidir); un préstamo en curso sigue su camino.
    const revokeData = db.transaction((personId, id, nowMs = Date.now()) => {
        sweep(nowMs);
        const cur = getRequestOfPerson(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (cur.dataRevokedAt || cur.dataClearedAt || !cur.summary) return { error: 'NO_DATA' };
        const now = stamp(nowMs);
        if (el.PRE.includes(cur.status)) {
            db.prepare("UPDATE ec_loan_requests SET summary = '', data_revoked_at = ?, data_cleared_at = ?, status = 'cancelled', cancelled_at = ? WHERE id = ? AND person_id = ?").run(now, now, now, cur.id, personId);
        } else db.prepare("UPDATE ec_loan_requests SET summary = '', data_revoked_at = ?, data_cleared_at = ? WHERE id = ? AND person_id = ?").run(now, now, cur.id, personId);
        addEvent(cur.id, 'revoked', 'person', '', now);
        return { request: getRequestOfPerson(personId, id), before: cur };
    });
    // Pedir que una persona revise una solicitud rechazada (una sola vez y mientras el resumen siga vigente)
    const askHumanReview = db.transaction((personId, id, nowMs = Date.now()) => {
        sweep(nowMs);
        const cur = getRequestOfPerson(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (cur.status !== 'rejected') return { error: 'STATE' };
        if (cur.humanReviewAt) return { error: 'ALREADY_ASKED' };
        if (!el.dataStillShared(cur, nowMs)) return { error: 'DATA_GONE' };
        const now = stamp(nowMs);
        db.prepare('UPDATE ec_loan_requests SET human_review_at = ? WHERE id = ? AND person_id = ?').run(now, cur.id, personId);
        addEvent(cur.id, 'human_review', 'person', '', now);
        return { request: getRequestOfPerson(personId, id), before: cur };
    });

    // Lo que ve SGN de todo esto en la pantalla pequeña: solo cuentas
    const counts = () => ({
        allies: db.prepare("SELECT COUNT(*) AS n FROM ec_loan_allies WHERE status = 'active'").get().n,
        pending: db.prepare("SELECT COUNT(*) AS n FROM ec_loan_requests WHERE status IN ('requested', 'review', 'approved')").get().n,
        open: db.prepare("SELECT COUNT(*) AS n FROM ec_loan_requests WHERE status IN ('deposited', 'current', 'late')").get().n,
    });

    // Borrar mi cuenta: lo que seguía sin depositarse se cancela y se borra; un préstamo ya depositado conserva el nombre y el celular (el aliado todavía tiene que cobrarlo; [POR CONFIRMAR con abogado] por cuánto tiempo);
    // en todos los casos el resumen de ingresos se borra y lo demás queda anónimo.
    const deleteAll = db.transaction((personId) => {
        const now = nowIso();
        db.prepare("UPDATE ec_loan_requests SET status = 'cancelled', cancelled_at = ? WHERE person_id = ? AND status IN ('requested', 'review', 'approved')").run(now, personId);
        db.prepare("UPDATE ec_loan_requests SET summary = '', data_cleared_at = COALESCE(data_cleared_at, ?) WHERE person_id = ?").run(now, personId);
        db.prepare("UPDATE ec_loan_requests SET person_name = '', person_phone = '' WHERE person_id = ? AND status NOT IN ('deposited', 'current', 'late')").run(personId);
        db.prepare('UPDATE ec_loan_requests SET person_id = NULL WHERE person_id = ?').run(personId);
        db.prepare('DELETE FROM ec_loan_people WHERE person_id = ?').run(personId);
        return true;
    });
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(deleteAll);

    return {
        isEnabled, setEnabled, getSettings, setSettings, getAlly, listAllies, listActiveAllies, liveCountOfAlly, anyCountOfAlly, createAlly, updateAlly, setAllyStatus, personContext, sweep, checkRequest, createRequest, act,
        getRequest, getRequestOfPerson, listRequestsOfPerson, liveRequestOfPerson, listPre, listLoans, listPaymentsOf, listPaymentsAdmin, listEvents, cancelByPerson, revokeData, askHumanReview, counts, deleteAll, stamp,
        viewPref, setViewPref, VIEWS,
    };
};
