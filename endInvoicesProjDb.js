'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas · PROYECTOS, VIAJES Y EMPRESAS (Daniel, 2026-12-22: «Sí, va así, todo lo recomendado»; «Sí, empieza proyectos, viajes y empresas»). App 2 (Umbral) solamente.
// Un PROYECTO agrupa los gastos de un trabajo y siempre es de UNA empresa (un RFC «Empresa donde trabajo») o de «Mi negocio». Un VIAJE cuelga de un proyecto. La empresa de un viaje es la de su proyecto.
//   · ec_inv_projects  el proyecto: nombre y nota CIFRADOS (AES-256-GCM, AAD = tabla|columna|id), llave ciega del nombre (única por persona y empresa), fechas opcionales, «facturar a la empresa» (la regla «Proyecto») y Activo/Cerrado.
//   · ec_inv_trips     el viaje: nombre y nota CIFRADOS, llave ciega del nombre (única por proyecto), fechas, tipo (Reembolso o Viático), el ANTICIPO recibido (solo viáticos) y la diferencia anotada como reembolso.
//   · Los gastos llevan (columnas nuevas de ec_inv_expenses): ámbito, proyecto, viaje, cómo se los paga la empresa (Es mío · Reembolso · Viático) y el estado del reembolso. Las crea endInvoicesDb.js.
//   · SGN SOLO ANOTA: no paga, no reembolsa, no se comunica con la empresa y no valida nada ante el SAT. Todo texto fiscal o laboral dice «[POR CONFIRMAR con contador]» donde toca.
//   · Un proyecto con gastos NO se borra (se cierra); un viaje que se borra deja sus gastos en el proyecto «sin viaje». Nunca queda un gasto huérfano.
//   · Todo filtra por el id de la persona: el proyecto o el viaje de otra persona (o uno que no existe) contesta «no encontrado», sin distinguir.
// endInvoicesDb.js lo carga con UNA línea, después de las reglas y antes del cifrado de arranque.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');
const ec = require('./endCustomers');
const charts = require('./endInvoicesChartsDb');

const PT = 'ec_inv_projects';
const TT = 'ec_inv_trips';
const NAME_MAX = 80; const NOTE_MAX = 120;
const TRIP_EXPENSES_MAX = 200;                       // gastos que se mandan en el detalle de un viaje (el resto, por la lista con ?trip=)
const PERIODS = ['all', 'month', '3m', 'year'];

// ---- lo que la persona escribe (puro: se prueba aparte) ----
function readName(raw, iv) {
    if (typeof raw !== 'string') return null;
    const name = ef.oneLine(raw);
    if (!name || Array.from(name).length > NAME_MAX || ef.looksLikeCardNumber(name) || !iv.merchantKey(name)) return null;
    return name;
}
function readNote(raw, code) {
    if (typeof raw !== 'string') return { code };
    const note = ef.oneLine(raw);
    if (Array.from(note).length > NOTE_MAX) return { code };
    if (ef.looksLikeCardNumber(note)) return { code: 'CARD_NUMBER' };
    return { value: note };
}
const readDay = (raw) => (raw === '' || raw === null ? '' : (typeof raw === 'string' && ec.isValidDate(raw) ? raw : null)); // null = no es una fecha
const readId = (raw) => { const n = Number(raw); return typeof raw === 'boolean' || typeof raw === 'object' || !Number.isInteger(n) || n < 1 || n > 1e12 ? 0 : n; };

const PROJECT_NEW = ['name', 'entityId', 'startOn', 'endOn', 'note', 'billTo']; const PROJECT_EDIT = ['name', 'startOn', 'endOn', 'note', 'billTo'];
// Un proyecto nuevo (partial = false) o una edición (partial = true: la empresa NO se cambia). Un campo de más se rechaza. → { fields } o { code }
function readProject(input, iv, { partial = false } = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return { code: 'PROJECT_FIELDS' };
    if (Object.keys(input).some((k) => !(partial ? PROJECT_EDIT : PROJECT_NEW).includes(k))) return { code: 'PROJECT_FIELDS' };
    const out = {};
    if (!partial || input.name !== undefined) { const name = readName(input.name, iv); if (!name) return { code: 'PROJECT_NAME' }; out.name = name; }
    if (!partial) { const id = readId(input.entityId); if (!id) return { code: 'ENTITY' }; out.entityId = id; }
    for (const k of ['startOn', 'endOn']) { if (input[k] !== undefined) { const d = readDay(input[k]); if (d === null) return { code: 'PROJECT_DATE' }; out[k] = d; } else if (!partial) out[k] = ''; }
    if (out.startOn && out.endOn && out.endOn < out.startOn) return { code: 'PROJECT_DATE' };
    if (input.note !== undefined) { const n = readNote(input.note, 'PROJECT_NOTE'); if (n.code) return n; out.note = n.value; } else if (!partial) out.note = '';
    if (input.billTo !== undefined) { if (typeof input.billTo !== 'boolean') return { code: 'PROJECT_BILL' }; out.billTo = input.billTo; } else if (!partial) out.billTo = true;
    return { fields: out };
}

const TRIP_FIELDS = ['name', 'startOn', 'endOn', 'payKind', 'advance', 'advanceOn', 'note'];
// Un viaje nuevo o su edición. advance = el anticipo recibido (solo viáticos); '', 0 o null = sin anticipo. → { fields } o { code }
function readTrip(input, iv, { partial = false } = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return { code: 'TRIP_FIELDS' };
    if (Object.keys(input).some((k) => !TRIP_FIELDS.includes(k))) return { code: 'TRIP_FIELDS' };
    const out = {};
    if (!partial || input.name !== undefined) { const name = readName(input.name, iv); if (!name) return { code: 'TRIP_NAME' }; out.name = name; }
    for (const k of ['startOn', 'endOn', 'advanceOn']) { if (input[k] !== undefined) { const d = readDay(input[k]); if (d === null) return { code: k === 'advanceOn' ? 'ADVANCE' : 'TRIP_DATE' }; out[k] = d; } else if (!partial) out[k] = ''; }
    if (out.startOn && out.endOn && out.endOn < out.startOn) return { code: 'TRIP_DATE' };
    if (input.payKind !== undefined) { if (input.payKind !== 'reimburse' && input.payKind !== 'viatic') return { code: 'TRIP_KIND' }; out.payKind = input.payKind; } else if (!partial) out.payKind = 'reimburse';
    if (input.advance !== undefined) {
        const raw = input.advance;
        if (raw === '' || raw === null || raw === 0 || raw === '0') out.advanceCents = 0;
        else { const cents = ef.parseAmount(raw); if (cents === null) return { code: 'ADVANCE' }; out.advanceCents = cents; }
    } else if (!partial) out.advanceCents = 0;
    if (input.note !== undefined) { const n = readNote(input.note, 'TRIP_NOTE'); if (n.code) return n; out.note = n.value; } else if (!partial) out.note = '';
    return { fields: out };
}

const REIMB_FIELDS = ['action', 'amount', 'on'];
// El reembolso a mano: pasar a «Por reembolsar» (pending), «Enviado a la empresa» (sent) o «Reembolsado» (paid, con cuánto y cuándo; sin monto = todo lo que falta). → { fields } o { code }
function readReimb(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return { code: 'REIMB_FIELDS' };
    if (Object.keys(input).some((k) => !REIMB_FIELDS.includes(k))) return { code: 'REIMB_FIELDS' };
    if (typeof input.action !== 'string' || !['pending', 'sent', 'paid'].includes(input.action)) return { code: 'REIMB_ACTION' };
    const out = { action: input.action };
    if (input.amount !== undefined && input.amount !== null && input.amount !== '') { const cents = ef.parseAmount(input.amount); if (cents === null) return { code: 'REIMB_AMOUNT' }; if (input.action !== 'paid') return { code: 'REIMB_AMOUNT' }; out.cents = cents; }
    if (input.on !== undefined && input.on !== null && input.on !== '') { if (typeof input.on !== 'string' || !ec.isValidDate(input.on) || input.action !== 'paid') return { code: 'REIMB_DATE' }; out.on = input.on; }
    return { fields: out };
}

const blankTotals = () => ({ n: 0, costCents: 0, invN: 0, invCents: 0, ppN: 0, ppCents: 0, lateN: 0, lateCents: 0, probN: 0, probCents: 0, sfN: 0, sfCents: 0,
    reimbN: 0, reimbPendingCents: 0, reimbSentCents: 0, reimbPaidCents: 0, viaticN: 0, viaticSpentCents: 0, advanceCents: 0 });
const OPEN = ['to_request', 'requested'];

module.exports = function createEndInvoicesProjDb(db, { iv, getEntity, selectExpense, mapExpense, nowIso, pid, seal, unseal, blind, maxProjects = iv.MAX_PROJECTS, maxTripsPerProject = iv.MAX_TRIPS_PER_PROJECT }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ${PT} (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            entity_id   INTEGER NOT NULL REFERENCES ec_inv_entities(id),
            scope       TEXT NOT NULL CHECK (scope IN ('business', 'company')),
            name        TEXT NOT NULL DEFAULT '',
            name_key    TEXT NOT NULL DEFAULT '',
            note        TEXT NOT NULL DEFAULT '',
            start_on    TEXT NOT NULL DEFAULT '',
            end_on      TEXT NOT NULL DEFAULT '',
            bill_to     INTEGER NOT NULL DEFAULT 1,
            status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
            closed_at   TEXT,
            created_at  TEXT NOT NULL,
            updated_at  TEXT,
            UNIQUE (person_id, entity_id, name_key)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_projects_person ON ${PT}(person_id);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_projects_entity ON ${PT}(entity_id);
        CREATE TABLE IF NOT EXISTS ${TT} (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id       INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            project_id      INTEGER NOT NULL REFERENCES ${PT}(id),
            name            TEXT NOT NULL DEFAULT '',
            name_key        TEXT NOT NULL DEFAULT '',
            note            TEXT NOT NULL DEFAULT '',
            start_on        TEXT NOT NULL DEFAULT '',
            end_on          TEXT NOT NULL DEFAULT '',
            pay_kind        TEXT NOT NULL DEFAULT 'reimburse' CHECK (pay_kind IN ('reimburse', 'viatic')),
            advance_cents   INTEGER NOT NULL DEFAULT 0,
            advance_on      TEXT NOT NULL DEFAULT '',
            diff_cents      INTEGER NOT NULL DEFAULT 0,
            diff_status     TEXT NOT NULL DEFAULT '',
            diff_paid_cents INTEGER NOT NULL DEFAULT 0,
            diff_on         TEXT NOT NULL DEFAULT '',
            created_at      TEXT NOT NULL,
            updated_at      TEXT,
            UNIQUE (person_id, project_id, name_key)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_trips_project ON ${TT}(project_id);
    `);
    const keyOf = (personId, scope, name) => blind(personId, scope, iv.merchantKey(name));

    const mapProject = (r) => (r ? {
        id: r.id, entityId: r.entity_id, scope: r.scope, name: unseal(PT, 'name', r.id, r.name), note: unseal(PT, 'note', r.id, r.note), startOn: r.start_on, endOn: r.end_on,
        billTo: !!r.bill_to, status: r.status, closedAt: r.closed_at || '', createdAt: r.created_at, updatedAt: r.updated_at || '',
    } : null);
    const mapTrip = (r) => (r ? {
        id: r.id, projectId: r.project_id, name: unseal(TT, 'name', r.id, r.name), note: unseal(TT, 'note', r.id, r.note), startOn: r.start_on, endOn: r.end_on, payKind: r.pay_kind,
        advanceCents: r.advance_cents, advanceOn: r.advance_on, diffCents: r.diff_cents, diffStatus: r.diff_status, diffPaidCents: r.diff_paid_cents, diffOn: r.diff_on, createdAt: r.created_at, updatedAt: r.updated_at || '',
    } : null);
    const getProject = (personId, id) => mapProject(db.prepare(`SELECT * FROM ${PT} WHERE person_id = ? AND id = ?`).get(pid(personId), Number(id) || 0));
    const getTrip = (personId, id) => mapTrip(db.prepare(`SELECT * FROM ${TT} WHERE person_id = ? AND id = ?`).get(pid(personId), Number(id) || 0));
    const countProjects = (personId) => db.prepare(`SELECT COUNT(*) AS n FROM ${PT} WHERE person_id = ?`).get(pid(personId)).n;
    const countTrips = (personId) => db.prepare(`SELECT COUNT(*) AS n FROM ${TT} WHERE person_id = ?`).get(pid(personId)).n;
    const projectExpenseCount = (personId, id) => db.prepare('SELECT COUNT(*) AS n FROM ec_inv_expenses WHERE person_id = ? AND project_id = ?').get(pid(personId), Number(id) || 0).n;
    const scopeOfEntity = (ent) => (ent.scope === 'work' ? 'company' : ent.scope === 'business' ? 'business' : '');
    const entityBrief = (personId, id, cache) => {
        if (cache && cache.has(id)) return cache.get(id);
        const e = getEntity(personId, id);
        const b = e ? { id: e.id, label: e.alias || e.name, rfc: e.rfc, kind: e.kind, scope: e.scope, workRel: e.workRel, archived: e.archived } : { id, label: '', rfc: '', kind: '', scope: '', workRel: '', archived: false };
        if (cache) cache.set(id, b);
        return b;
    };

    // ---- el TIPO de un RFC (Mi negocio · Empresa donde trabajo + Nómina o Consultoría · Otro). Lo llaman endInvoicesDb.js (al crear o editar la razón social) y la ruta del tipo. ----
    function applyEntityScope(personId, entityId, f) {
        const cur = getEntity(personId, entityId);
        if (!cur) return { error: 'NOT_FOUND' };
        if (f.scope === undefined && f.workRel === undefined) return { entity: cur };
        if (cur.isSelf) return { error: 'SCOPE_SELF' };                                   // «Mi RFC» ya es «Personal»: no se clasifica
        const scope = f.scope !== undefined ? f.scope : cur.scope; const workRel = scope === 'work' ? (f.workRel !== undefined ? f.workRel : cur.workRel) : '';
        if (scope === 'work' && !workRel) return { error: 'WORK_REL' };
        const mapOf = (s) => (s === 'work' ? 'company' : s === 'business' ? 'business' : '');
        if (mapOf(scope) !== mapOf(cur.scope) && db.prepare(`SELECT 1 FROM ${PT} WHERE person_id = ? AND entity_id = ?`).get(pid(personId), cur.id)) return { error: 'HAS_PROJECTS' }; // sus proyectos dependen del tipo
        if (scope === cur.scope && workRel === cur.workRel) return { entity: cur };
        db.prepare('UPDATE ec_inv_entities SET rfc_scope = ?, work_rel = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(scope, workRel, nowIso(), pid(personId), cur.id);
        return { entity: getEntity(personId, cur.id) };
    }
    const countForEntity = (personId, entityId) => db.prepare(`SELECT COUNT(*) AS n FROM ${PT} WHERE person_id = ? AND entity_id = ?`).get(pid(personId), Number(entityId) || 0).n;
    // cuántos proyectos y gastos usa cada RFC (para «Se usa en: N proyectos · M gastos» en «Mis RFC»)
    const projectCountByEntity = (personId) => Object.fromEntries(db.prepare(`SELECT entity_id, COUNT(*) AS n FROM ${PT} WHERE person_id = ? GROUP BY entity_id`).all(pid(personId)).map((r) => [r.entity_id, r.n]));

    // ---- proyectos ----
    function createProject(personId, f) {
        return db.transaction(() => {
            const ent = getEntity(personId, f.entityId);
            if (!ent) return { error: 'ENTITY' };
            if (ent.archived) return { error: 'ENTITY_ARCHIVED' };
            const scope = scopeOfEntity(ent);
            if (!scope) return { error: 'ENTITY_SCOPE' };                                  // un proyecto es de «Mi negocio» o de una «Empresa donde trabajo»
            if (countProjects(personId) >= maxProjects) return { error: 'TOO_MANY_PROJECTS' };
            const key = keyOf(personId, 'project', f.name);
            if (db.prepare(`SELECT 1 FROM ${PT} WHERE person_id = ? AND entity_id = ? AND name_key = ?`).get(pid(personId), ent.id, key)) return { error: 'PROJECT_EXISTS' };
            const id = db.prepare(`INSERT INTO ${PT} (person_id, entity_id, scope, name_key, start_on, end_on, bill_to, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
                .run(pid(personId), ent.id, scope, key, f.startOn || '', f.endOn || '', f.billTo === false ? 0 : 1, nowIso()).lastInsertRowid;
            db.prepare(`UPDATE ${PT} SET name = ?, note = ? WHERE id = ?`).run(seal(PT, 'name', id, f.name), seal(PT, 'note', id, f.note || ''), id);
            return { project: getProject(personId, id) };
        })();
    }
    function updateProject(personId, id, f) {
        return db.transaction(() => {
            const cur = getProject(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            const next = { name: f.name !== undefined ? f.name : cur.name, note: f.note !== undefined ? f.note : cur.note, startOn: f.startOn !== undefined ? f.startOn : cur.startOn, endOn: f.endOn !== undefined ? f.endOn : cur.endOn, billTo: f.billTo !== undefined ? f.billTo : cur.billTo };
            if (next.startOn && next.endOn && next.endOn < next.startOn) return { error: 'PROJECT_DATE' };
            if (Object.keys(next).every((k) => next[k] === cur[k])) return { project: cur, same: true };
            const key = keyOf(personId, 'project', next.name);
            if (next.name !== cur.name && db.prepare(`SELECT 1 FROM ${PT} WHERE person_id = ? AND entity_id = ? AND name_key = ? AND id <> ?`).get(pid(personId), cur.entityId, key, cur.id)) return { error: 'PROJECT_EXISTS' };
            db.prepare(`UPDATE ${PT} SET name = ?, name_key = ?, note = ?, start_on = ?, end_on = ?, bill_to = ?, updated_at = ? WHERE person_id = ? AND id = ?`)
                .run(seal(PT, 'name', cur.id, next.name), key, seal(PT, 'note', cur.id, next.note), next.startOn, next.endOn, next.billTo ? 1 : 0, nowIso(), pid(personId), cur.id);
            return { project: getProject(personId, cur.id) };
        })();
    }
    function setProjectStatus(personId, id, status) {
        const cur = getProject(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (cur.status === status) return { project: cur, same: true };
        db.prepare(`UPDATE ${PT} SET status = ?, closed_at = ?, updated_at = ? WHERE person_id = ? AND id = ?`).run(status, status === 'closed' ? nowIso() : null, nowIso(), pid(personId), cur.id);
        return { project: getProject(personId, cur.id) };
    }
    // Con gastos NO se borra (se cierra): nunca queda un gasto huérfano. Sin gastos se borra con sus viajes.
    function deleteProject(personId, id) {
        return db.transaction(() => {
            const cur = getProject(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            if (projectExpenseCount(personId, cur.id)) return { error: 'HAS_EXPENSES' };
            db.prepare(`DELETE FROM ${TT} WHERE person_id = ? AND project_id = ?`).run(pid(personId), cur.id);
            db.prepare(`DELETE FROM ${PT} WHERE person_id = ? AND id = ?`).run(pid(personId), cur.id);
            return { ok: true };
        })();
    }

    // ---- viajes ----
    function tripRules(project, f) {
        if (project.scope === 'business' && (f.payKind === 'viatic' || f.advanceCents > 0)) return 'TRIP_KIND';   // en «Mi negocio» no hay viáticos ni reembolsos de una empresa
        if (f.payKind !== 'viatic' && f.advanceCents > 0) return 'ADVANCE';                                        // el anticipo es solo de los viáticos
        return '';
    }
    function createTrip(personId, projectId, f) {
        return db.transaction(() => {
            const project = getProject(personId, projectId);
            if (!project) return { error: 'NOT_FOUND' };
            if (project.status === 'closed') return { error: 'PROJECT_CLOSED' };
            const bad = tripRules(project, f); if (bad) return { error: bad };
            if (db.prepare(`SELECT COUNT(*) AS n FROM ${TT} WHERE person_id = ? AND project_id = ?`).get(pid(personId), project.id).n >= maxTripsPerProject) return { error: 'TOO_MANY_TRIPS' };
            const key = keyOf(personId, 'trip', f.name);
            if (db.prepare(`SELECT 1 FROM ${TT} WHERE person_id = ? AND project_id = ? AND name_key = ?`).get(pid(personId), project.id, key)) return { error: 'TRIP_EXISTS' };
            const id = db.prepare(`INSERT INTO ${TT} (person_id, project_id, name_key, start_on, end_on, pay_kind, advance_cents, advance_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
                .run(pid(personId), project.id, key, f.startOn || '', f.endOn || '', f.payKind, f.advanceCents || 0, f.advanceCents ? (f.advanceOn || '') : '', nowIso()).lastInsertRowid;
            db.prepare(`UPDATE ${TT} SET name = ?, note = ? WHERE id = ?`).run(seal(TT, 'name', id, f.name), seal(TT, 'note', id, f.note || ''), id);
            return { trip: getTrip(personId, id), project };
        })();
    }
    function updateTrip(personId, id, f) {
        return db.transaction(() => {
            const cur = getTrip(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            const project = getProject(personId, cur.projectId);
            const next = {
                name: f.name !== undefined ? f.name : cur.name, note: f.note !== undefined ? f.note : cur.note, startOn: f.startOn !== undefined ? f.startOn : cur.startOn, endOn: f.endOn !== undefined ? f.endOn : cur.endOn,
                payKind: f.payKind !== undefined ? f.payKind : cur.payKind, advanceCents: f.advanceCents !== undefined ? f.advanceCents : cur.advanceCents, advanceOn: f.advanceOn !== undefined ? f.advanceOn : cur.advanceOn,
            };
            if (next.startOn && next.endOn && next.endOn < next.startOn) return { error: 'TRIP_DATE' };
            if (next.payKind !== 'viatic') { if (f.advanceCents > 0) return { error: 'ADVANCE' }; next.advanceCents = 0; next.advanceOn = ''; } // al dejar de ser viático el anticipo se quita
            else if (!next.advanceCents) next.advanceOn = '';
            const bad = tripRules(project, next); if (bad) return { error: bad };
            if (['name', 'note', 'startOn', 'endOn', 'payKind', 'advanceCents', 'advanceOn'].every((k) => next[k] === cur[k])) return { trip: cur, same: true };
            const key = keyOf(personId, 'trip', next.name);
            if (next.name !== cur.name && db.prepare(`SELECT 1 FROM ${TT} WHERE person_id = ? AND project_id = ? AND name_key = ? AND id <> ?`).get(pid(personId), cur.projectId, key, cur.id)) return { error: 'TRIP_EXISTS' };
            const dropDiff = next.payKind !== 'viatic' && cur.diffCents > 0 && cur.diffPaidCents === 0; // la diferencia anotada era de un viático
            if (next.payKind !== 'viatic' && cur.diffPaidCents > 0) return { error: 'STATE' };
            db.prepare(`UPDATE ${TT} SET name = ?, name_key = ?, note = ?, start_on = ?, end_on = ?, pay_kind = ?, advance_cents = ?, advance_on = ?, ${dropDiff ? "diff_cents = 0, diff_status = '', diff_on = ''," : ''} updated_at = ? WHERE person_id = ? AND id = ?`)
                .run(seal(TT, 'name', cur.id, next.name), key, seal(TT, 'note', cur.id, next.note), next.startOn, next.endOn, next.payKind, next.advanceCents, next.advanceOn, nowIso(), pid(personId), cur.id);
            return { trip: getTrip(personId, cur.id) };
        })();
    }
    // Borrar un viaje NO borra sus gastos: se quedan en el proyecto, «sin viaje»
    function deleteTrip(personId, id) {
        return db.transaction(() => {
            const cur = getTrip(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            const moved = db.prepare('UPDATE ec_inv_expenses SET trip_id = NULL, updated_at = ? WHERE person_id = ? AND trip_id = ?').run(nowIso(), pid(personId), cur.id).changes;
            db.prepare(`DELETE FROM ${TT} WHERE person_id = ? AND id = ?`).run(pid(personId), cur.id);
            return { ok: true, moved };
        })();
    }

    // ---- la coherencia de un gasto con su ámbito, su empresa, su proyecto y su viaje. → '' (todo bien) o el código del error. `projectChanged`: solo entonces cuenta que el proyecto esté cerrado. ----
    function linkCheck(personId, { scope, entity, projectId, tripId, payKind, projectChanged = true }) {
        if (!iv.SCOPES.includes(scope)) return 'SCOPE';
        if (payKind !== 'own' && scope !== 'company') return 'PAY_KIND';          // «Reembolso» y «Viático» son de las empresas donde se trabaja
        if (tripId && !projectId) return 'TRIP';
        if (projectId) {
            const project = getProject(personId, projectId);
            if (!project) return 'PROJECT';
            if (scope === 'personal' || project.scope !== scope) return 'PROJECT';
            if (projectChanged && project.status === 'closed') return 'PROJECT_CLOSED';
            if (tripId) { const trip = getTrip(personId, tripId); if (!trip || trip.projectId !== project.id) return 'TRIP'; }
        } else if (entity) {
            if (scope === 'company' && entity.scope !== 'work') return 'ENTITY_SCOPE';
            if (scope === 'business' && entity.scope !== 'business') return 'ENTITY_SCOPE';
            if (scope === 'personal' && (entity.scope === 'work' || entity.scope === 'business')) return 'ENTITY_SCOPE';
        }
        return '';
    }
    // La razón social que elige el proyecto (la regla «Proyecto»: va antes que viático, tarjeta y categoría). null = el proyecto no tiene la regla encendida o su RFC ya está archivado.
    function pickForProject(personId, projectId) {
        if (!projectId) return null;
        const p = getProject(personId, projectId);
        if (!p || !p.billTo) return null;
        const e = getEntity(personId, p.entityId);
        return e && !e.archived ? { entityId: e.id, via: 'project', rule: null } : null;
    }

    // ---- las sumas ----
    function tally(t, r, today, inRange) {
        // r = [project_id, trip_id, status, deadline_on, purchased_on, amount_cents, pay_kind, reimb_status, reimb_cents]
        const [, , status, deadline, , cents, payKind, reimbStatus, reimbCents] = r;
        if (payKind === 'viatic') { t.viaticN += 1; t.viaticSpentCents += cents; } // los viáticos se comparan siempre contra el anticipo del viaje entero (sin recortar por periodo)
        if (!inRange) return;
        const late = OPEN.includes(status) && deadline < today;
        t.n += 1; t.costCents += cents;
        if (late) { t.lateN += 1; t.lateCents += cents; }
        if (OPEN.includes(status)) { t.ppN += 1; t.ppCents += cents; } else if (status === 'invoiced') { t.invN += 1; t.invCents += cents; } else if (status === 'problem') { t.probN += 1; t.probCents += cents; } else { t.sfN += 1; t.sfCents += cents; }
        if (payKind === 'reimburse') {
            const out = Math.max(0, cents - (reimbCents || 0)); t.reimbN += 1; t.reimbPaidCents += Math.min(cents, reimbCents || 0);
            if (reimbStatus === 'sent') t.reimbSentCents += out; else if (reimbStatus !== 'paid') t.reimbPendingCents += out;
        }
    }
    function addDiff(t, tr) {
        if (tr.diffCents > 0) {
            const out = Math.max(0, tr.diffCents - tr.diffPaidCents); t.reimbN += 1; t.reimbPaidCents += Math.min(tr.diffCents, tr.diffPaidCents);
            if (tr.diffStatus === 'sent') t.reimbSentCents += out; else if (tr.diffStatus !== 'paid') t.reimbPendingCents += out;
        }
    }
    const finish = (t) => ({ ...t, pct: charts.pure.progressPct(t.invCents, t.invCents + t.ppCents + t.probCents), reimbOutstandingCents: t.reimbPendingCents + t.reimbSentCents, viaticBalanceCents: t.advanceCents - t.viaticSpentCents });
    // UNA pasada por los gastos con proyecto (sin descifrar nada) → totales por proyecto, por viaje y los gastos «sin viaje» de cada proyecto. period: all | month | 3m | year (por fecha de compra).
    function totals(personId, today, period = 'all', only = {}) {
        const p = PERIODS.includes(period) ? period : 'all'; const range = p === 'all' ? null : charts.pure.periodRange(p, today);
        const args = [pid(personId)]; let sql = 'SELECT project_id, trip_id, status, deadline_on, purchased_on, amount_cents, pay_kind, reimb_status, reimb_cents FROM ec_inv_expenses WHERE person_id = ? AND project_id IS NOT NULL';
        if (only.projectId) { sql += ' AND project_id = ?'; args.push(only.projectId); }
        const byProject = new Map(); const byTrip = new Map(); const noTrip = new Map();
        const get = (map, id) => { let t = map.get(id); if (!t) { t = blankTotals(); map.set(id, t); } return t; };
        for (const r of db.prepare(sql).raw().all(...args)) {
            const inRange = !range || (r[4] >= range.from && r[4] <= range.to);
            tally(get(byProject, r[0]), r, today, inRange);
            if (r[1]) tally(get(byTrip, r[1]), r, today, inRange); else tally(get(noTrip, r[0]), r, today, inRange);
        }
        const tsql = `SELECT * FROM ${TT} WHERE person_id = ?${only.projectId ? ' AND project_id = ?' : ''}`;
        const trips = db.prepare(tsql).all(...args).map(mapTrip);
        for (const tr of trips) {
            const pt = get(byProject, tr.projectId); const tt = get(byTrip, tr.id);
            pt.advanceCents += tr.advanceCents; tt.advanceCents += tr.advanceCents; addDiff(pt, tr); addDiff(tt, tr);
        }
        return { byProject, byTrip, noTrip, trips, period: p, range };
    }
    const projectBrief = (p, cache, personId) => ({
        id: p.id, name: p.name, note: p.note, scope: p.scope, entityId: p.entityId, entity: entityBrief(personId, p.entityId, cache), startOn: p.startOn, endOn: p.endOn, billTo: p.billTo, status: p.status, closedAt: p.closedAt, createdAt: p.createdAt,
    });
    const tripBrief = (t) => ({ id: t.id, projectId: t.projectId, name: t.name, note: t.note, startOn: t.startOn, endOn: t.endOn, payKind: t.payKind, advanceCents: t.advanceCents, advanceOn: t.advanceOn, diffCents: t.diffCents, diffStatus: t.diffStatus, diffPaidCents: t.diffPaidCents, diffOn: t.diffOn });

    // La lista de «Mis proyectos»: con sus sumas. status = active | closed | all; entityId = solo los de una empresa. Los de más actividad primero.
    function listProjects(personId, today, { status = 'all', entityId = 0, period = 'all' } = {}) {
        const rows = db.prepare(`SELECT * FROM ${PT} WHERE person_id = ?${status === 'active' || status === 'closed' ? ' AND status = ?' : ''}${entityId > 0 ? ' AND entity_id = ?' : ''} ORDER BY id DESC`)
            .all(pid(personId), ...(status === 'active' || status === 'closed' ? [status] : []), ...(entityId > 0 ? [entityId] : [])).map(mapProject);
        const tot = totals(personId, today, period); const cache = new Map();
        const tripCount = new Map(); tot.trips.forEach((t) => tripCount.set(t.projectId, (tripCount.get(t.projectId) || 0) + 1));
        const tripsOf = new Map(); tot.trips.forEach((t) => { const a = tripsOf.get(t.projectId) || []; a.push({ id: t.id, name: t.name, payKind: t.payKind, startOn: t.startOn, endOn: t.endOn }); tripsOf.set(t.projectId, a); });
        const list = rows.map((p) => ({ ...projectBrief(p, cache, personId), tripCount: tripCount.get(p.id) || 0, ...(p.status === 'active' ? { trips: (tripsOf.get(p.id) || []).sort((a, b) => (b.startOn || '') < (a.startOn || '') ? -1 : 1) } : {}), totals: finish(tot.byProject.get(p.id) || { ...blankTotals() }), lastOn: '' }));
        list.sort((a, b) => (a.status === b.status ? 0 : a.status === 'active' ? -1 : 1) || (b.totals.n - a.totals.n) || (b.id - a.id));
        const all = countProjects(personId);
        return { projects: list.slice(0, iv.PROJECTS_LIST_MAX), total: list.length, all, max: maxProjects, period: tot.period };
    }
    function projectDetail(personId, id, today, period = 'all') {
        const p = getProject(personId, id);
        if (!p) return null;
        const tot = totals(personId, today, period, { projectId: p.id }); const cache = new Map();
        const trips = tot.trips.filter((t) => t.projectId === p.id).sort((a, b) => (b.startOn || b.createdAt) < (a.startOn || a.createdAt) ? -1 : 1)
            .map((t) => ({ ...tripBrief(t), totals: finish(tot.byTrip.get(t.id) || blankTotals()) }));
        return { project: projectBrief(p, cache, personId), totals: finish(tot.byProject.get(p.id) || blankTotals()), trips, noTrip: finish(tot.noTrip.get(p.id) || blankTotals()), period: tot.period, range: tot.range, max: { trips: maxTripsPerProject } };
    }
    function tripDetail(personId, id, today) {
        const t = getTrip(personId, id);
        if (!t) return null;
        const p = getProject(personId, t.projectId); const cache = new Map();
        const tot = totals(personId, today, 'all', { projectId: p.id });
        const totalsOf = finish(tot.byTrip.get(t.id) || blankTotals());
        const expenses = db.prepare(`${selectExpense} WHERE e.person_id = ? AND e.trip_id = ? ORDER BY e.purchased_on DESC, e.id DESC LIMIT ${TRIP_EXPENSES_MAX}`).all(pid(personId), t.id).map(mapExpense);
        const out = totalsOf.reimbOutstandingCents;
        const step = totalsOf.reimbN === 0 ? 'none' : (out === 0 ? 'paid' : (totalsOf.reimbPaidCents > 0 ? 'partial' : (totalsOf.reimbPendingCents === 0 ? 'sent' : (totalsOf.reimbSentCents > 0 ? 'mixed' : 'pending'))));
        const overCents = Math.max(0, totalsOf.viaticSpentCents - t.advanceCents);
        return { trip: tripBrief(t), project: projectBrief(p, cache, personId), totals: totalsOf, expenses, expensesTotal: totalsOf.n, step, overCents, report: { invoiced: totalsOf.invN, total: totalsOf.n } };
    }

    // ---- el reembolso (SGN SOLO LO ANOTA: no mueve dinero ni avisa a la empresa) ----
    // Items reembolsables: los gastos «Reembolso» de un viaje (o uno solo) y, en un viaje, la diferencia del anticipo anotada. Lo más viejo se cubre primero.
    function reimbItems(personId, { expenseId = 0, tripId = 0 }) {
        const rows = db.prepare(`SELECT id, amount_cents, reimb_status, reimb_cents, purchased_on FROM ec_inv_expenses WHERE person_id = ? AND pay_kind = 'reimburse'${expenseId ? ' AND id = ?' : ''}${tripId ? ' AND trip_id = ?' : ''} ORDER BY purchased_on, id`)
            .all(pid(personId), ...(expenseId ? [expenseId] : []), ...(tripId ? [tripId] : []));
        const items = rows.map((r) => ({ kind: 'expense', id: r.id, amount: r.amount_cents, paid: r.reimb_cents, status: r.reimb_status || 'pending' }));
        if (tripId) { const t = getTrip(personId, tripId); if (t && t.diffCents > 0) items.push({ kind: 'diff', id: t.id, amount: t.diffCents, paid: t.diffPaidCents, status: t.diffStatus || 'pending' }); }
        return items;
    }
    function saveItem(personId, it, on, now) {
        if (it.kind === 'expense') db.prepare('UPDATE ec_inv_expenses SET reimb_status = ?, reimb_cents = ?, reimb_on = ?, updated_at = ? WHERE person_id = ? AND id = ?').run(it.status, it.paid, on, now, pid(personId), it.id);
        else db.prepare(`UPDATE ${TT} SET diff_status = ?, diff_paid_cents = ?, diff_on = ?, updated_at = ? WHERE person_id = ? AND id = ?`).run(it.status, it.paid, on, now, pid(personId), it.id);
    }
    // action: sent (todo lo que falta pasa a «Enviado a la empresa») · pending (lo enviado vuelve a «Por reembolsar»; en UN gasto también lo reembolsado) · paid (cents = cuánto te regresaron, sin monto = todo lo que falta; on = cuándo)
    function applyReimb(personId, items, { action, cents, on, single }, today) {
        const now = nowIso(); const day = on || today; let changed = 0;
        if (!items.length) return { error: 'STATE' };
        if (action === 'sent') {
            items.forEach((it) => { if (it.status === 'pending' && it.paid < it.amount) { it.status = 'sent'; saveItem(personId, it, '', now); changed += 1; } });
        } else if (action === 'pending') {
            items.forEach((it) => {
                if (it.status === 'sent') { it.status = 'pending'; saveItem(personId, it, '', now); changed += 1; }
                else if (single && it.status === 'paid') { it.status = 'pending'; it.paid = 0; saveItem(personId, it, '', now); changed += 1; } // corregir un «Reembolsado» puesto por error
            });
        } else {
            const open = items.filter((it) => it.status !== 'paid' && it.paid < it.amount);
            const outstanding = open.reduce((a, it) => a + (it.amount - it.paid), 0);
            if (!outstanding) return { error: 'STATE' };
            let left = cents === undefined ? outstanding : cents;
            if (left > outstanding) return { error: 'REIMB_AMOUNT' };
            for (const it of open) {
                if (left <= 0) break;
                const part = Math.min(left, it.amount - it.paid); it.paid += part; left -= part; if (it.paid >= it.amount) it.status = 'paid';
                saveItem(personId, it, day, now); changed += 1;
            }
        }
        return changed ? { ok: true, changed } : { error: 'STATE' };
    }
    function reimburseExpense(personId, expenseId, f, today) {
        return db.transaction(() => {
            const exists = db.prepare('SELECT pay_kind FROM ec_inv_expenses WHERE person_id = ? AND id = ?').get(pid(personId), Number(expenseId) || 0);
            if (!exists) return { error: 'NOT_FOUND' };
            if (exists.pay_kind !== 'reimburse') return { error: 'NOT_REIMBURSABLE' };
            return applyReimb(personId, reimbItems(personId, { expenseId: Number(expenseId) }), { ...f, single: true }, today);
        })();
    }
    function reimburseTrip(personId, tripId, f, today) {
        return db.transaction(() => {
            const t = getTrip(personId, tripId);
            if (!t) return { error: 'NOT_FOUND' };
            return applyReimb(personId, reimbItems(personId, { tripId: t.id }), f, today);
        })();
    }
    // «Anotar la diferencia como reembolso*»: lo que se gastó de más sobre el anticipo queda anotado en el viaje y cuenta como «Por reembolsar»
    function noteDifference(personId, tripId, on) {
        return db.transaction(() => {
            const t = getTrip(personId, tripId);
            if (!t) return { error: 'NOT_FOUND' };
            if (t.payKind !== 'viatic') return { error: 'TRIP_KIND' };
            if (!on) { if (t.diffPaidCents > 0) return { error: 'STATE' }; db.prepare(`UPDATE ${TT} SET diff_cents = 0, diff_status = '', diff_on = '', updated_at = ? WHERE person_id = ? AND id = ?`).run(nowIso(), pid(personId), t.id); return { trip: getTrip(personId, t.id) }; }
            const spent = db.prepare("SELECT COALESCE(SUM(amount_cents), 0) AS n FROM ec_inv_expenses WHERE person_id = ? AND trip_id = ? AND pay_kind = 'viatic'").get(pid(personId), t.id).n;
            const over = spent - t.advanceCents;
            if (over <= 0) return { error: 'STATE' };
            if (t.diffCents > 0 && t.diffPaidCents > 0) return { error: 'STATE' };
            db.prepare(`UPDATE ${TT} SET diff_cents = ?, diff_status = 'pending', diff_paid_cents = 0, diff_on = '', updated_at = ? WHERE person_id = ? AND id = ?`).run(over, nowIso(), pid(personId), t.id);
            return { trip: getTrip(personId, t.id) };
        })();
    }

    // ---- el reporte para entregar (lo mismo que «Mis datos», filtrado) y lo que lee la gráfica de inicio ----
    function expensesOf(personId, { projectId = 0, tripId = 0 }) {
        return db.prepare(`${selectExpense} WHERE e.person_id = ?${projectId ? ' AND e.project_id = ?' : ''}${tripId ? ' AND e.trip_id = ?' : ''} ORDER BY e.purchased_on, e.id`)
            .all(pid(personId), ...(projectId ? [projectId] : []), ...(tripId ? [tripId] : [])).map(mapExpense);
    }
    // Contrato de la gráfica «Costo por proyecto» (mi-inv-charts.js): { id, name, companyName, relation, period:{...}, whole:{...} }; relation = payroll | consulting | business
    function chartRows(personId, today, range) {
        const rows = db.prepare(`SELECT * FROM ${PT} WHERE person_id = ?`).all(pid(personId)).map(mapProject);
        if (!rows.length) return [];
        const per = new Map(); const whole = new Map(); const cache = new Map();
        const blank = () => ({ n: 0, totalCents: 0, cents: 0, invCents: 0, ppCents: 0, atCents: 0, sfCents: 0 });
        const add = (m, id, r) => {
            let t = m.get(id); if (!t) { t = blank(); m.set(id, t); }
            const [, , status, deadline, , cents] = r; const late = OPEN.includes(status) && deadline < today;
            t.n += 1; t.totalCents += cents; t.cents += cents;
            if (late || status === 'problem') t.atCents += cents; else if (status === 'invoiced') t.invCents += cents; else if (status === 'no_invoice') t.sfCents += cents; else t.ppCents += cents;
        };
        for (const r of db.prepare('SELECT project_id, trip_id, status, deadline_on, purchased_on, amount_cents FROM ec_inv_expenses WHERE person_id = ? AND project_id IS NOT NULL').raw().all(pid(personId))) {
            add(whole, r[0], r); if (r[4] >= range.from && r[4] <= range.to) add(per, r[0], r);
        }
        return rows.filter((p) => p.status === 'active' || whole.has(p.id)).map((p) => {
            const e = entityBrief(personId, p.entityId, cache);
            return { id: p.id, name: p.name, companyName: e.label, relation: p.scope === 'business' ? 'business' : (e.workRel || 'payroll'), period: per.get(p.id) || blank(), whole: whole.get(p.id) || blank() };
        }).sort((a, b) => b.whole.totalCents - a.whole.totalCents).slice(0, 100);
    }

    // ---- «Mis datos de Facturas»: lo que se descarga y lo que se borra ----
    const projCount = (personId) => countProjects(personId) + countTrips(personId);
    function projDeleteAll(personId) {
        db.prepare(`DELETE FROM ${TT} WHERE person_id = ?`).run(pid(personId));
        db.prepare(`DELETE FROM ${PT} WHERE person_id = ?`).run(pid(personId));
    }
    function projCsv(personId, lang) {
        const en = lang === 'en'; const cache = new Map();
        const head = en ? ['Project', 'Company', 'RFC', 'Type', 'Status', 'From', 'To', 'Bill to the company', 'Note'] : ['Proyecto', 'Empresa', 'RFC', 'Tipo', 'Estado', 'Desde', 'Hasta', 'Facturar a la empresa', 'Nota'];
        const lines = [head.map(ef.csvCell).join(',')];
        const typeText = (e, scope) => (scope === 'business' ? (en ? 'My business' : 'Mi negocio') : (e.workRel === 'consulting' ? (en ? 'Company · Consulting' : 'Empresa · Consultoría') : (en ? 'Company · Payroll' : 'Empresa · Nómina')));
        db.prepare(`SELECT * FROM ${PT} WHERE person_id = ? ORDER BY id`).all(pid(personId)).map(mapProject).forEach((p) => {
            const e = entityBrief(personId, p.entityId, cache);
            lines.push([p.name, e.label, e.rfc, typeText(e, p.scope), p.status === 'closed' ? (en ? 'Closed' : 'Cerrado') : (en ? 'Active' : 'Activo'), p.startOn, p.endOn, p.billTo ? (en ? 'Yes' : 'Sí') : 'No', p.note].map(ef.csvCell).join(','));
        });
        return `\uFEFF${lines.join('\r\n')}\r\n`;
    }
    function tripsCsv(personId, lang) {
        const en = lang === 'en';
        const head = en ? ['Project', 'Trip', 'From', 'To', 'Type', 'Advance received', 'Received on', 'Difference noted as reimbursement', 'Note'] : ['Proyecto', 'Viaje', 'Desde', 'Hasta', 'Tipo', 'Anticipo recibido', 'Recibido el', 'Diferencia anotada como reembolso', 'Nota'];
        const lines = [head.map(ef.csvCell).join(',')];
        const names = new Map(db.prepare(`SELECT * FROM ${PT} WHERE person_id = ?`).all(pid(personId)).map(mapProject).map((p) => [p.id, p.name]));
        db.prepare(`SELECT * FROM ${TT} WHERE person_id = ? ORDER BY id`).all(pid(personId)).map(mapTrip).forEach((t) => {
            lines.push([names.get(t.projectId) || '', t.name, t.startOn, t.endOn, t.payKind === 'viatic' ? (en ? 'Per diem' : 'Viático') : (en ? 'Reimbursement' : 'Reembolso'), t.advanceCents ? ef.centsText(t.advanceCents) : '', t.advanceOn, t.diffCents ? ef.centsText(t.diffCents) : '', t.note].map(ef.csvCell).join(','));
        });
        return `\uFEFF${lines.join('\r\n')}\r\n`;
    }

    return {
        projGet: getProject, projTripGet: getTrip, projCreate: createProject, projUpdate: updateProject, projSetStatus: setProjectStatus, projDelete: deleteProject, projList: listProjects, projDetail: projectDetail,
        tripCreate: createTrip, tripUpdate: updateTrip, tripDelete: deleteTrip, tripDetail, projLinkCheck: linkCheck, projPickFor: pickForProject,
        reimburseExpense, reimburseTrip, noteDifference, applyEntityScope, projCountForEntity: countForEntity, projCountByEntity: projectCountByEntity,
        projExpenses: expensesOf, projChartRows: chartRows, projCount, projDeleteAll, projCsv, tripsCsv, projProjects: countProjects, projTrips: countTrips,
    };
};
module.exports.readProject = readProject;
module.exports.readTrip = readTrip;
module.exports.readReimb = readReimb;
module.exports.PERIODS = PERIODS;
module.exports.NAME_MAX = NAME_MAX;
module.exports.NOTE_MAX = NOTE_MAX;
module.exports.TRIP_EXPENSES_MAX = TRIP_EXPENSES_MAX;
