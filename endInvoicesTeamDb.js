'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 5: «FACTURAS DEL EQUIPO» (Daniel, 2026-12-23; maqueta facturacion-automatica-v1, decisión 7). Una EMPRESA (un negocio de SGN, en «Mis clientes») ve cómo van las
// facturas de los VIÁTICOS de las personas que trabajan en ella. La activa la EMPRESA; la persona acepta (consentimiento por escrito) y marca qué gastos son viáticos; la empresa ve SOLO esos. Tablas:
//   ec_inv_team_cfg      una fila por empresa: si activó «Facturas del equipo» y los datos de SU razón social (nombre, RFC, CP y régimen; CIFRADOS) que comparte con quien acepta para que le facturen bien
//   ec_inv_team_members  una fila por persona invitada: invitada → activa (con la razón social «de mi empresa» que ELLA eligió) → o rechazó / salió / la empresa la quitó
//   ec_inv_team_nudges   los «Recordar» de la empresa: un aviso dentro de la app para la persona («tu empresa te recuerda pedir la factura de X»)
//
//   LO QUE LA EMPRESA VE (y NADA más; todo en UNA consulta, `visibleRows`, que usan la pantalla de la empresa, la vista previa de la persona y el .zip del contador):
//     de cada gasto marcado «Viático», comprado a nombre de la razón social que la persona eligió para esa empresa: quién (el nombre con que la empresa ya la tiene), comercio, categoría, monto, fecha, estado y fecha límite.
//     NO ve: finanzas personales, otras razones sociales, gastos no marcados como viático, notas, folios, tarjetas, tickets ni fotos, ni los gastos «por completar». En el .zip del contador solo van el XML y el PDF de las facturas YA
//     obtenidas de esos viáticos (más un resumen en CSV); ni tickets ni fotos.
//   · Apagado por omisión DOS veces: el interruptor global (SaaS) y la activación de cada empresa. Sin el global la persona no ve nada, la empresa tampoco, y no se comparte nada; salir SIEMPRE se puede.
//   · SGN no emite facturas ni valida nada ante el SAT: esto solo MUESTRA cómo van las facturas que la persona ya pidió; el .zip junta los archivos que la persona ya subió. [POR CONFIRMAR con abogado/contador]
//   · Topes (sugerencia mía*): 200 personas por empresa, 500 filas en pantalla, un «Recordar» por gasto cada 24 horas, 20 avisos sin ver por persona y 400 facturas por .zip.
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');

const SWITCH_KEY = 'mi_inv_team_enabled';
const CONSENT_VERSION = 'equipo-2026-12-23';
const LIMITS = { maxMembers: 200, maxRows: 500, nudgeHours: 24, maxUnseenNudges: 20, zipMaxFiles: 400, reinviteDays: 7 };
const OPEN_STATES = ['to_request', 'requested'];
const CAT_FILE_KINDS = ['xml', 'pdf'];

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const isoSec = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

module.exports = function createEndInvoicesTeamDb(db, deps) {
    const { getEntity, createEntity, getFile, todayOf, addLog, pid, seal, unseal, readSetting, writeSetting, nowIso } = deps;
    const C = 'ec_inv_team_cfg';

    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_inv_team_cfg (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id  INTEGER NOT NULL UNIQUE REFERENCES clients(id) ON DELETE CASCADE,
            enabled    INTEGER NOT NULL DEFAULT 0,
            co_name    TEXT NOT NULL DEFAULT '',
            co_rfc     TEXT NOT NULL DEFAULT '',
            co_zip     TEXT NOT NULL DEFAULT '',
            co_regime  TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            created_by TEXT NOT NULL DEFAULT '',
            updated_at TEXT,
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS ec_inv_team_members (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id       INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            customer_id     INTEGER NOT NULL REFERENCES ec_customers(id) ON DELETE CASCADE,
            person_id       INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            state           TEXT NOT NULL DEFAULT 'invited' CHECK (state IN ('invited', 'active', 'declined', 'left', 'removed')),
            entity_id       INTEGER REFERENCES ec_inv_entities(id) ON DELETE SET NULL,
            consent_version TEXT NOT NULL DEFAULT '',
            invited_at      TEXT NOT NULL,
            invited_by      TEXT NOT NULL DEFAULT '',
            accepted_at     TEXT,
            ended_at        TEXT,
            ended_by        TEXT NOT NULL DEFAULT '',
            UNIQUE (client_id, customer_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_team_members_person ON ec_inv_team_members(person_id, state);
        CREATE TABLE IF NOT EXISTS ec_inv_team_nudges (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            member_id  INTEGER NOT NULL REFERENCES ec_inv_team_members(id) ON DELETE CASCADE,
            expense_id INTEGER NOT NULL REFERENCES ec_inv_expenses(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            created_by TEXT NOT NULL DEFAULT '',
            seen_at    TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_team_nudges_member ON ec_inv_team_nudges(member_id, seen_at);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_team_nudges_expense ON ec_inv_team_nudges(expense_id, created_at);
    `);

    // ---- el interruptor global (SaaS); apagado por omisión ----
    const teamGlobalOn = () => readSetting(SWITCH_KEY) === '1';
    function teamSetGlobal(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return teamGlobalOn(); }

    // ---- los datos y la activación de cada empresa ----
    const mapCfg = (r) => (r ? {
        id: r.id, clientId: r.client_id, enabled: !!r.enabled, coName: unseal(C, 'co_name', r.id, r.co_name), coRfc: unseal(C, 'co_rfc', r.id, r.co_rfc), coZip: unseal(C, 'co_zip', r.id, r.co_zip), coRegime: r.co_regime,
        updatedAt: r.updated_at || '', updatedBy: r.updated_by || '',
    } : null);
    const getCfg = (clientId) => mapCfg(db.prepare('SELECT * FROM ec_inv_team_cfg WHERE client_id = ?').get(Number(clientId) || 0));
    const blankCfg = () => ({ enabled: false, coName: '', coRfc: '', coZip: '', coRegime: '' });
    // Lee lo que manda la pantalla de la empresa; solo lo que viene, y todo con su forma (el RFC con su fecha válida y sin ser genérico, 5 números de CP, un régimen del catálogo)
    function readCompany(b) {
        const body = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
        const out = {};
        if (body.enabled !== undefined) { if (typeof body.enabled !== 'boolean') return { code: 'TEAM_ENABLED' }; out.enabled = body.enabled; }
        if (body.coName !== undefined) { const name = typeof body.coName === 'string' ? iv.oneLine(body.coName) : null; if (name === null || iv.chars(name) > iv.NAME_MAX) return { code: 'TEAM_NAME' }; out.coName = name; }
        if (body.coRfc !== undefined) {
            if (typeof body.coRfc !== 'string') return { code: 'TEAM_RFC' };
            if (body.coRfc.trim() === '') out.coRfc = ''; else { const p = iv.parseRfc(body.coRfc); if (!p || p.generic) return { code: 'TEAM_RFC' }; out.coRfc = p.rfc; }
        }
        if (body.coZip !== undefined) { const z = typeof body.coZip === 'string' || typeof body.coZip === 'number' ? String(body.coZip).trim() : null; if (z === null || (z !== '' && !/^\d{5}$/.test(z))) return { code: 'TEAM_ZIP' }; out.coZip = z; }
        if (body.coRegime !== undefined) { const r = typeof body.coRegime === 'string' || typeof body.coRegime === 'number' ? String(body.coRegime).trim() : null; if (r === null || (r !== '' && !iv.REGIMES.includes(r))) return { code: 'TEAM_REGIME' }; out.coRegime = r; }
        return { fields: out };
    }
    const setCfg = db.transaction((clientId, f, by) => {
        const before = getCfg(clientId);
        const now = nowIso();
        if (!before) db.prepare('INSERT INTO ec_inv_team_cfg (client_id, enabled, created_at, created_by, updated_at, updated_by) VALUES (?, 0, ?, ?, ?, ?)').run(clientId, now, by || '', now, by || '');
        const cur = before || getCfg(clientId);
        const next = {
            enabled: f.enabled !== undefined ? f.enabled : cur.enabled, coName: f.coName !== undefined ? f.coName : cur.coName, coRfc: f.coRfc !== undefined ? f.coRfc : cur.coRfc,
            coZip: f.coZip !== undefined ? f.coZip : cur.coZip, coRegime: f.coRegime !== undefined ? f.coRegime : cur.coRegime,
        };
        db.prepare('UPDATE ec_inv_team_cfg SET enabled = ?, co_name = ?, co_rfc = ?, co_zip = ?, co_regime = ?, updated_at = ?, updated_by = ? WHERE id = ?')
            .run(next.enabled ? 1 : 0, seal(C, 'co_name', cur.id, next.coName), seal(C, 'co_rfc', cur.id, next.coRfc), seal(C, 'co_zip', cur.id, next.coZip), next.coRegime, now, by || '', cur.id);
        return { cfg: getCfg(clientId), before: before || blankCfg() };
    });
    const companyOpen = (clientId) => { const g = getCfg(clientId); return teamGlobalOn() && !!g && g.enabled; };

    // ---- las personas del equipo ----
    const MEMBER_SQL = `SELECT m.*, c.name AS customer_name, c.phone AS customer_phone,
        EXISTS (SELECT 1 FROM ec_person_links l WHERE l.client_id = m.client_id AND l.customer_id = m.customer_id AND l.person_id = m.person_id) AS linked
        FROM ec_inv_team_members m JOIN ec_customers c ON c.id = m.customer_id`;
    const mapMember = (r) => (r ? {
        id: r.id, clientId: r.client_id, customerId: r.customer_id, personId: r.person_id, state: r.state, entityId: r.entity_id || null, consentVersion: r.consent_version, invitedAt: r.invited_at, invitedBy: r.invited_by,
        acceptedAt: r.accepted_at || '', endedAt: r.ended_at || '', endedBy: r.ended_by || '', name: r.customer_name, phone: r.customer_phone, linked: !!r.linked,
    } : null);
    const listMembers = (clientId) => db.prepare(`${MEMBER_SQL} WHERE m.client_id = ? ORDER BY m.id`).all(Number(clientId) || 0).map(mapMember);
    const getMember = (clientId, id) => mapMember(db.prepare(`${MEMBER_SQL} WHERE m.client_id = ? AND m.id = ?`).get(Number(clientId) || 0, Number(id) || 0));
    const getMemberOfPerson = (personId, id) => mapMember(db.prepare(`${MEMBER_SQL} WHERE m.person_id = ? AND m.id = ?`).get(pid(personId), Number(id) || 0));
    // Las personas ligadas a este negocio a las que se les puede invitar: las que no tienen una invitación vigente ni son parte del equipo
    const candidates = (clientId) => db.prepare(`SELECT c.id, c.name, c.phone FROM ec_person_links l JOIN ec_customers c ON c.id = l.customer_id
        WHERE l.client_id = ? AND NOT EXISTS (SELECT 1 FROM ec_inv_team_members m WHERE m.client_id = l.client_id AND m.customer_id = l.customer_id AND m.state IN ('invited', 'active'))
        ORDER BY c.name COLLATE NOCASE, c.id LIMIT 300`).all(Number(clientId) || 0).map((r) => ({ customerId: r.id, name: r.name, phone: r.phone }));

    // Invitar: la persona debe estar ligada a la empresa (por su vínculo en «Mis servicios»); la empresa debe tener activado «Facturas del equipo»
    const invite = db.transaction((clientId, customerId, by) => {
        const cfg = getCfg(clientId);
        if (!cfg || !cfg.enabled) return { error: 'TEAM_COMPANY_OFF' };
        const link = db.prepare('SELECT person_id FROM ec_person_links WHERE client_id = ? AND customer_id = ?').get(Number(clientId) || 0, Number(customerId) || 0);
        if (!link) return { error: 'TEAM_NOT_LINKED' };
        const cur = db.prepare('SELECT * FROM ec_inv_team_members WHERE client_id = ? AND customer_id = ?').get(clientId, customerId);
        const now = nowIso();
        if (cur && ['invited', 'active'].includes(cur.state)) return { error: 'TEAM_EXISTS' };
        if (cur && cur.ended_at && cur.ended_by === 'person' && cur.ended_at > isoSec(Date.now() - LIMITS.reinviteDays * 86400000)) return { error: 'TEAM_REINVITE_SOON' }; // quien dijo que no no recibe otra invitación enseguida
        if (!cur && db.prepare('SELECT COUNT(*) AS n FROM ec_inv_team_members WHERE client_id = ?').get(clientId).n >= LIMITS.maxMembers) return { error: 'TEAM_TOO_MANY' };
        if (cur) {
            db.prepare("UPDATE ec_inv_team_members SET person_id = ?, state = 'invited', entity_id = NULL, consent_version = '', invited_at = ?, invited_by = ?, accepted_at = NULL, ended_at = NULL, ended_by = '' WHERE id = ?").run(link.person_id, now, by || '', cur.id);
            db.prepare('DELETE FROM ec_inv_team_nudges WHERE member_id = ?').run(cur.id);
        } else db.prepare("INSERT INTO ec_inv_team_members (client_id, customer_id, person_id, state, invited_at, invited_by) VALUES (?, ?, ?, 'invited', ?, ?)").run(clientId, customerId, link.person_id, now, by || '');
        const member = getMember(clientId, (cur || db.prepare('SELECT id FROM ec_inv_team_members WHERE client_id = ? AND customer_id = ?').get(clientId, customerId)).id);
        addLog(link.person_id, 'team_invited', String(member.id));
        return { member };
    });
    // Quitar a una persona (o retirar una invitación): desde ese momento la empresa deja de ver cualquier cosa suya
    const removeMember = db.transaction((clientId, id, by) => {
        const cur = getMember(clientId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!['invited', 'active'].includes(cur.state)) return { error: 'TEAM_STATE' };
        db.prepare("UPDATE ec_inv_team_members SET state = 'removed', entity_id = NULL, ended_at = ?, ended_by = 'company' WHERE id = ?").run(nowIso(), cur.id);
        db.prepare('DELETE FROM ec_inv_team_nudges WHERE member_id = ?').run(cur.id);
        addLog(cur.personId, 'team_removed', String(cur.id));
        return { member: getMember(clientId, cur.id), before: cur, by };
    });

    // ---- lo que la empresa ve ----
    // UNA sola consulta para todo (pantalla, vista previa de la persona y .zip): sin la empresa activada, sin el interruptor global o sin el vínculo de la persona con la empresa NO sale ninguna fila
    const VISIBLE_FROM = `FROM ec_inv_team_members m
        JOIN ec_inv_team_cfg g ON g.client_id = m.client_id AND g.enabled = 1
        JOIN ec_person_links l ON l.client_id = m.client_id AND l.customer_id = m.customer_id AND l.person_id = m.person_id
        JOIN ec_inv_entities en ON en.id = m.entity_id AND en.person_id = m.person_id AND en.rfc_scope = 'work'
        JOIN ec_inv_expenses e ON e.person_id = m.person_id AND e.entity_id = en.id AND e.pay_kind = 'viatic' AND e.scope = 'company' AND e.incomplete = 0
        JOIN ec_customers c ON c.id = m.customer_id
        WHERE m.state = 'active' AND m.client_id = ?`;
    // opts: { memberId, expenseId, month 'AAAA-MM' (mes de la compra), invoicedOnly, limit, withUuid }
    function visibleRows(clientId, opts = {}) {
        if (!teamGlobalOn()) return [];
        const where = []; const args = [Number(clientId) || 0];
        if (opts.memberId) { where.push('m.id = ?'); args.push(Number(opts.memberId) || 0); }
        if (opts.expenseId) { where.push('e.id = ?'); args.push(Number(opts.expenseId) || 0); }
        if (opts.month) { where.push('substr(e.purchased_on, 1, 7) = ?'); args.push(String(opts.month)); }
        if (opts.invoicedOnly) where.push("e.status = 'invoiced'");
        const limit = Math.min(LIMITS.maxRows, Math.max(1, Number(opts.limit) || LIMITS.maxRows));
        const rows = db.prepare(`SELECT e.id, e.person_id, e.merchant, e.category, e.amount_cents, e.purchased_on, e.deadline_on, e.status, e.requested_at, e.invoiced_at, e.uuid, m.id AS member_id, c.name AS who
            ${VISIBLE_FROM}${where.length ? ` AND ${where.join(' AND ')}` : ''} ORDER BY e.purchased_on DESC, e.id DESC LIMIT ?`).all(...args, limit);
        const today = new Map();
        const todayFor = (personId) => { if (!today.has(personId)) today.set(personId, todayOf(personId)); return today.get(personId); };
        return rows.map((r) => {
            const noLimit = iv.isNoLimit(r.deadline_on);
            const out = {
                id: r.id, memberId: r.member_id, personId: r.person_id, who: r.who, merchant: unseal('ec_inv_expenses', 'merchant', r.id, r.merchant), category: r.category, amountCents: r.amount_cents, purchasedOn: r.purchased_on,
                deadlineOn: noLimit ? '' : r.deadline_on, noLimit, status: r.status, state: iv.effectiveStatus(r.status, r.deadline_on, todayFor(r.person_id)), requestedAt: r.requested_at || '', invoicedAt: r.invoiced_at || '',
            };
            if (opts.withUuid) out.uuid = unseal('ec_inv_expenses', 'uuid', r.id, r.uuid);
            return out;
        });
    }
    const visibleCount = (clientId, memberId) => (!teamGlobalOn() ? 0 : db.prepare(`SELECT COUNT(*) AS n ${VISIBLE_FROM}${memberId ? ' AND m.id = ?' : ''}`).get(...(memberId ? [Number(clientId) || 0, Number(memberId) || 0] : [Number(clientId) || 0])).n);
    const visibleCounts = (clientId) => (!teamGlobalOn() ? {} : Object.fromEntries(db.prepare(`SELECT m.id AS id, COUNT(*) AS n ${VISIBLE_FROM} GROUP BY m.id`).all(Number(clientId) || 0).map((r) => [r.id, r.n])));
    function summarize(rows, total) {
        const s = { total, shown: rows.length, truncated: total > rows.length, open: 0, overdue: 0, invoiced: 0, problem: 0, noInvoice: 0, amountCents: 0, openCents: 0 };
        for (const r of rows) {
            s.amountCents += r.amountCents;
            if (r.state === 'overdue') { s.overdue += 1; s.openCents += r.amountCents; } else if (OPEN_STATES.includes(r.state)) { s.open += 1; s.openCents += r.amountCents; } else if (r.state === 'invoiced') s.invoiced += 1; else if (r.state === 'problem') s.problem += 1; else if (r.state === 'no_invoice') s.noInvoice += 1;
        }
        return s;
    }

    // «Recordar»: un aviso DENTRO de la app para la persona. Solo de un gasto que la empresa ve y que sigue sin factura; uno por gasto cada 24 horas; la persona no recibe más de 20 sin ver.
    const remind = db.transaction((clientId, expenseId, by) => {
        const r = visibleRows(clientId, { expenseId, limit: 1 })[0];
        if (!r) return { error: 'NOT_FOUND' };
        if (!OPEN_STATES.includes(r.status)) return { error: 'TEAM_NUDGE_STATE' };
        if (db.prepare('SELECT 1 FROM ec_inv_team_nudges WHERE expense_id = ? AND member_id = ? AND created_at > ?').get(r.id, r.memberId, isoSec(Date.now() - LIMITS.nudgeHours * 3600000))) return { error: 'TEAM_NUDGE_RECENT' };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_inv_team_nudges WHERE member_id = ? AND seen_at IS NULL').get(r.memberId).n >= LIMITS.maxUnseenNudges) return { error: 'TEAM_NUDGE_MANY' };
        const id = db.prepare('INSERT INTO ec_inv_team_nudges (member_id, expense_id, created_at, created_by) VALUES (?, ?, ?, ?)').run(r.memberId, r.id, nowIso(), by || '').lastInsertRowid;
        return { id, row: r };
    });

    // ---- el .zip para el contador: SOLO el XML y el PDF de las facturas ya obtenidas de los viáticos del mes (por fecha de compra) + un resumen en CSV ----
    function zipPlan(clientId, month) {
        if (!MONTH_RE.test(String(month || ''))) return { error: 'TEAM_MONTH' };
        const total = visibleCount(clientId, 0);
        const rows = visibleRows(clientId, { month, invoicedOnly: true, limit: LIMITS.zipMaxFiles, withUuid: true });
        if (!rows.length) return { error: 'TEAM_ZIP_EMPTY' };
        const sameMonth = db.prepare(`SELECT COUNT(*) AS n ${VISIBLE_FROM} AND substr(e.purchased_on, 1, 7) = ? AND e.status = 'invoiced'`).get(Number(clientId) || 0, month).n;
        return { rows, truncated: sameMonth > rows.length, total };
    }
    // Un archivo (xml o pdf) de un viático que la empresa ve y que ya está facturado; cualquier otro tipo o gasto no sale
    function zipFile(row, kind) {
        if (!row || !CAT_FILE_KINDS.includes(kind)) return null;
        return getFile(row.personId, row.id, kind, 1);
    }

    // ---- la persona ----
    function personList(personId) {
        const on = teamGlobalOn();
        const rows = db.prepare(`SELECT m.* FROM ec_inv_team_members m WHERE m.person_id = ? AND m.state IN ('invited', 'active')
            AND EXISTS (SELECT 1 FROM ec_person_links l WHERE l.person_id = m.person_id AND l.client_id = m.client_id AND l.customer_id = m.customer_id) ORDER BY m.id`).all(pid(personId));
        const items = rows.map((r) => {
            const cfg = getCfg(r.client_id);
            const open = on && !!cfg && cfg.enabled;
            return {
                id: r.id, clientId: r.client_id, state: r.state, entityId: r.entity_id || null, paused: !open, invitedAt: r.invited_at, acceptedAt: r.accepted_at || '', consentVersion: CONSENT_VERSION,
                company: { name: cfg ? cfg.coName : '', rfc: cfg ? cfg.coRfc : '', zip: cfg ? cfg.coZip : '', regime: cfg ? cfg.coRegime : '' }, sharedCount: r.state === 'active' && open ? visibleCount(r.client_id, r.id) : 0,
            };
        });
        const nudges = !on ? [] : db.prepare(`SELECT n.id, n.created_at, e.id AS expense_id, e.merchant, e.amount_cents FROM ec_inv_team_nudges n JOIN ec_inv_team_members m ON m.id = n.member_id
            JOIN ec_inv_expenses e ON e.id = n.expense_id AND e.person_id = m.person_id JOIN ec_inv_team_cfg g ON g.client_id = m.client_id AND g.enabled = 1
            WHERE m.person_id = ? AND m.state = 'active' AND n.seen_at IS NULL AND e.status IN ('to_request', 'requested') ORDER BY n.id DESC LIMIT ?`).all(pid(personId), LIMITS.maxUnseenNudges)
            .map((r) => ({ id: r.id, at: r.created_at, expenseId: r.expense_id, merchant: unseal('ec_inv_expenses', 'merchant', r.expense_id, r.merchant), amountCents: r.amount_cents }));
        return { open: on, members: items, nudges };
    }
    // Las razones sociales de la persona que le sirven para «mi empresa»: de tipo «Empresa donde trabajo», sin archivar y que no estén ya con otra empresa
    function personEntityChoices(personId, memberId) {
        const m = getMemberOfPerson(personId, memberId);
        const cfg = m ? getCfg(m.clientId) : null;
        if (!m || !cfg) return [];
        const used = new Set(db.prepare("SELECT entity_id FROM ec_inv_team_members WHERE person_id = ? AND state = 'active' AND id <> ? AND entity_id IS NOT NULL").all(pid(personId), m.id).map((r) => r.entity_id));
        return db.prepare("SELECT id FROM ec_inv_entities WHERE person_id = ? AND archived_at IS NULL AND is_self = 0 AND rfc_scope = 'work' ORDER BY id").all(pid(personId)).map((r) => getEntity(personId, r.id))
            .filter((e) => e && !used.has(e.id)).map((e) => ({ id: e.id, name: e.name, rfc: e.rfc, alias: e.alias, workRel: e.workRel, matches: !cfg.coRfc || e.rfc === cfg.coRfc }));
    }
    // Aceptar: la persona elige CUÁL de sus razones sociales es la de su empresa y acepta por escrito que la empresa vea sus viáticos
    const accept = db.transaction((personId, memberId, entityId, version) => {
        if (version !== CONSENT_VERSION) return { error: 'TEAM_CONSENT_VERSION' };
        const m = getMemberOfPerson(personId, memberId);
        if (!m || !m.linked) return { error: 'NOT_FOUND' };
        if (m.state !== 'invited') return { error: 'TEAM_STATE' };
        const cfg = getCfg(m.clientId);
        if (!teamGlobalOn() || !cfg || !cfg.enabled) return { error: 'TEAM_OFF' };
        const ent = getEntity(personId, entityId);
        if (!ent) return { error: 'ENTITY' };
        if (ent.archived) return { error: 'ENTITY_ARCHIVED' };
        if (ent.isSelf || ent.scope !== 'work') return { error: 'TEAM_ENTITY_SCOPE' };
        if (cfg.coRfc && ent.rfc !== cfg.coRfc) return { error: 'TEAM_ENTITY_MISMATCH' };
        if (db.prepare("SELECT 1 FROM ec_inv_team_members WHERE person_id = ? AND entity_id = ? AND state = 'active' AND id <> ?").get(pid(personId), ent.id, m.id)) return { error: 'TEAM_ENTITY_IN_USE' };
        db.prepare("UPDATE ec_inv_team_members SET state = 'active', entity_id = ?, consent_version = ?, accepted_at = ?, ended_at = NULL, ended_by = '' WHERE id = ?").run(ent.id, CONSENT_VERSION, nowIso(), m.id);
        addLog(personId, 'team_joined', String(m.id));
        return { member: getMemberOfPerson(personId, m.id) };
    });
    // Crear la razón social de la empresa con los datos que la empresa compartió (nombre, RFC, CP y régimen). Es una razón social normal de la persona, de tipo «Empresa donde trabajo».
    function createCompanyEntity(personId, memberId, workRel) {
        const m = getMemberOfPerson(personId, memberId);
        if (!m || !m.linked) return { error: 'NOT_FOUND' };
        if (m.state !== 'invited') return { error: 'TEAM_STATE' };
        const cfg = getCfg(m.clientId);
        if (!teamGlobalOn() || !cfg || !cfg.enabled) return { error: 'TEAM_OFF' };
        if (!cfg.coRfc || !cfg.coName || !cfg.coZip || !cfg.coRegime) return { error: 'TEAM_COMPANY_DATA' };
        if (!iv.WORK_RELS.includes(workRel)) return { error: 'WORK_REL' };
        const read = iv.readEntity({ rfc: cfg.coRfc, name: cfg.coName, zip: cfg.coZip, regime: cfg.coRegime });
        if (read.code) return { error: 'TEAM_COMPANY_DATA' };
        return createEntity(personId, { ...read.fields, scope: 'work', workRel });
    }
    // Salir (o decir que no): siempre se puede, con el servicio abierto o cerrado. La empresa deja de ver todo y sus avisos se borran.
    const leave = db.transaction((personId, memberId) => {
        const m = getMemberOfPerson(personId, memberId);
        if (!m) return { error: 'NOT_FOUND' };
        if (!['invited', 'active'].includes(m.state)) return { error: 'TEAM_STATE' };
        const next = m.state === 'invited' ? 'declined' : 'left';
        db.prepare('UPDATE ec_inv_team_members SET state = ?, entity_id = NULL, ended_at = ?, ended_by = ? WHERE id = ?').run(next, nowIso(), 'person', m.id);
        db.prepare('DELETE FROM ec_inv_team_nudges WHERE member_id = ?').run(m.id);
        addLog(personId, next === 'declined' ? 'team_declined' : 'team_left', String(m.id));
        return { state: next };
    });
    // Lo que la empresa ve de esta persona, tal cual (para que la persona lo revise antes de aceptar y mientras sea parte del equipo)
    function preview(personId, memberId) {
        const m = getMemberOfPerson(personId, memberId);
        if (!m || m.state !== 'active') return null;
        const rows = visibleRows(m.clientId, { memberId: m.id, limit: 100 });
        return { rows: rows.map((r) => ({ id: r.id, merchant: r.merchant, category: r.category, amountCents: r.amountCents, purchasedOn: r.purchasedOn, state: r.state, deadlineOn: r.deadlineOn, noLimit: r.noLimit })), total: visibleCount(m.clientId, m.id) };
    }
    function nudgeSeen(personId, id) {
        const now = nowIso();
        if (id === 'all') return { count: db.prepare('UPDATE ec_inv_team_nudges SET seen_at = ? WHERE seen_at IS NULL AND member_id IN (SELECT id FROM ec_inv_team_members WHERE person_id = ?)').run(now, pid(personId)).changes };
        const r = db.prepare('UPDATE ec_inv_team_nudges SET seen_at = COALESCE(seen_at, ?) WHERE id = ? AND member_id IN (SELECT id FROM ec_inv_team_members WHERE person_id = ?)').run(now, Number(id) || 0, pid(personId));
        return r.changes ? { count: 1 } : { error: 'NOT_FOUND' };
    }
    // Borrar mi cuenta o mis datos de Facturas: mis membresías y sus avisos se van
    function deleteAll(personId) { db.prepare('DELETE FROM ec_inv_team_members WHERE person_id = ?').run(pid(personId)); }

    // El agregado ANÓNIMO para el equipo de SGN: solo conteos; jamás una empresa, una persona, un comercio ni un monto
    function aggregate() {
        const one = (sql, ...args) => db.prepare(sql).get(...args).n;
        return {
            companies: one('SELECT COUNT(*) AS n FROM ec_inv_team_cfg WHERE enabled = 1'), invited: one("SELECT COUNT(*) AS n FROM ec_inv_team_members WHERE state = 'invited'"), active: one("SELECT COUNT(*) AS n FROM ec_inv_team_members WHERE state = 'active'"),
            shared: one(`SELECT COUNT(*) AS n ${VISIBLE_FROM.replace('AND m.client_id = ?', '')}`.replace('WHERE m.state', 'WHERE m.state')), nudgesMonth: one('SELECT COUNT(*) AS n FROM ec_inv_team_nudges WHERE substr(created_at, 1, 7) = ?', new Date().toISOString().slice(0, 7)),
        };
    }

    return {
        TEAM_LIMITS: LIMITS, TEAM_CONSENT_VERSION: CONSENT_VERSION, teamGlobalOn, teamSetGlobal, teamCfg: getCfg, teamReadCompany: readCompany, teamSetCfg: setCfg, teamCompanyOpen: companyOpen,
        teamMembers: listMembers, teamMember: getMember, teamCandidates: candidates, teamInvite: invite, teamRemoveMember: removeMember,
        teamVisible: visibleRows, teamVisibleCount: visibleCount, teamVisibleCounts: visibleCounts, teamSummary: summarize, teamRemind: remind, teamZipPlan: zipPlan, teamZipFile: zipFile,
        teamPersonList: personList, teamEntityChoices: personEntityChoices, teamAccept: accept, teamCreateCompanyEntity: createCompanyEntity, teamLeave: leave, teamPreview: preview, teamNudgeSeen: nudgeSeen,
        teamDeleteAll: deleteAll, teamAggregate: aggregate,
    };
};
