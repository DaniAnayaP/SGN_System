'use strict';
// ---------------------------------------------------------------------------
// FECHAS ESPECIALES · ALIADOS (Daniel, 2026-12-16/17; Pieza 4 de la maqueta «Servicios con encabezado festivo», pantalla «Permisos de aliados»).
// Un ALIADO es un negocio cliente de SGN (el departamento «Mis clientes») que la gente tiene en «Mis aliados» de la App 2. Puede tener SUS fechas en su apartado, con los permisos de SU PLAN y con la aprobación de SGN.
// Las fechas viven en la misma tabla de SGN (umbral_special_dates, level 'ally', target = el número del negocio; ver endDatesPlatformDb.js). Aquí van:
//
//   umbral_ally_plan_perms   lo que SGN permite a cada PLAN (los de «Planes y Paquetes»; clients.plan guarda el nombre): cuántas fechas al mes, cuántas programadas a la vez, qué plantillas, si usa su logo,
//                            si sale también en «Fechas especiales» de la persona y si SIEMPRE pasa por aprobación o solo la primera vez. SIN FILA = todo en blanco = el aliado NO puede crear fechas (Daniel: «todo apagado hasta que tú lo llenes»).
//   las reglas del aliado    crear (borrador) · editar (solo borrador o «cambios pedidos») · mandar a aprobar · retirar · borrar; y las de SGN: aprobar o pedir cambios.
//
// REGLAS:
//   · Es configuración de SGN (los permisos): el Reinicio del Sistema la conserva. Las fechas de un negocio que ya no existe se borran solas.
//   · «Cuántas al mes» cuenta las fechas que el ALIADO creó este mes (hora de la Ciudad de México) y siguen en su lista; las que crea SGN para él no cuentan. «A la vez» cuenta las programadas y aprobadas que aún no terminan.
//   · Con «solo la primera vez», la primera fecha del aliado la aprueba SGN y las siguientes se programan solas al mandarlas (siguen respetando los cupos). Con «siempre», todas pasan por SGN.
//   · Una fecha del aliado nunca sale en la app sin estar APROBADA; si el negocio deja de estar disponible (contrato vencido, apagado), sus fechas se apagan solas.
//   · Los textos van escapados al dibujarlos y nunca llevan números largos; SGN no cobra ni promete nada aquí.
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');

const MODULE_KEY = 'my-customers'; // el departamento «Mis clientes» (endCustomers.DEPARTMENT_KEY)
const DATES_MAX = 99; // tope de «fechas al mes» que SGN puede escribir
const ACTIVE_MAX = 20; // tope de «a la vez»
const PLAN_NAME_MAX = 120;
const MX_OFFSET_MS = 6 * 3600 * 1000;
const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const mxToday = (ms = Date.now()) => new Date(ms - MX_OFFSET_MS).toISOString().slice(0, 10);
const mxMonth = (ms = Date.now()) => mxToday(ms).slice(0, 7);
const monthOfIso = (iso) => mxMonth(Date.parse(iso) || 0);

const DEFAULT_PERMS = { dates: null, active: null, styles: [], logo: false, global: false, approval: 'always' };

module.exports = function createEndDatesAlliesDb(db, { platform }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_ally_plan_perms (
            plan_name  TEXT PRIMARY KEY,
            perms      TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            updated_by TEXT NOT NULL DEFAULT ''
        );
    `);

    // ---------- permisos por plan ----------
    // Un tope: null (en blanco: no se permite) · 'unlimited' · un entero de 1 a max. Devuelve { value } o { error }
    const readCap = (raw, max) => {
        if (raw === null || raw === undefined || raw === '' || raw === 0 || raw === '0') return { value: null };
        if (raw === 'unlimited') return { value: 'unlimited' };
        const n = typeof raw === 'number' ? raw : /^\d{1,3}$/.test(String(raw)) ? Number(raw) : NaN;
        return Number.isInteger(n) && n >= 1 && n <= max ? { value: n } : { error: 'PERM_VALUE' };
    };
    // { dates, active, styles:[ids], logo, global, approval } → { value } o { error }
    function readPerms(body) {
        const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
        const dates = readCap(b.dates, DATES_MAX); if (dates.error) return dates;
        const active = readCap(b.active, ACTIVE_MAX); if (active.error) return active;
        const styles = b.styles === undefined || b.styles === null ? [] : b.styles;
        if (!Array.isArray(styles) || styles.some((s) => !cal.STYLE_IDS.includes(s))) return { error: 'PERM_STYLES' };
        for (const k of ['logo', 'global']) if (b[k] !== undefined && typeof b[k] !== 'boolean') return { error: 'PERM_FLAG' };
        const approval = b.approval === undefined ? 'always' : b.approval;
        if (!['always', 'first'].includes(approval)) return { error: 'PERM_APPROVAL' };
        return { value: { dates: dates.value, active: active.value, styles: cal.STYLE_IDS.filter((s) => styles.includes(s)), logo: !!b.logo, global: !!b.global, approval } };
    }
    const parsePerms = (json) => { try { const r = readPerms(JSON.parse(json)); return r.value || { ...DEFAULT_PERMS }; } catch { return { ...DEFAULT_PERMS }; } };
    const permsOfPlan = (planName) => {
        const r = planName ? db.prepare('SELECT perms FROM umbral_ally_plan_perms WHERE plan_name = ?').get(String(planName)) : null;
        return r ? parsePerms(r.perms) : { ...DEFAULT_PERMS };
    };
    // Guarda lo de UN plan (debe existir en «Planes y Paquetes»). Devuelve { plan, perms, before } o { error }
    function setPerms(planName, body, by) {
        const name = typeof planName === 'string' ? planName.trim() : '';
        if (!name || name.length > PLAN_NAME_MAX || !db.prepare('SELECT 1 FROM plans WHERE name = ?').get(name)) return { error: 'PLAN' };
        const read = readPerms(body);
        if (read.error) return read;
        const before = permsOfPlan(name);
        db.prepare('INSERT INTO umbral_ally_plan_perms (plan_name, perms, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(plan_name) DO UPDATE SET perms = excluded.perms, updated_at = excluded.updated_at, updated_by = excluded.updated_by')
            .run(name, JSON.stringify(read.value), isoNow(), by || '');
        return { plan: name, perms: read.value, before };
    }
    // La lista de la pestaña «Permisos de aliados»: cada plan real con lo que se le permitió y cuántos aliados lo tienen
    function listPlans() {
        const saved = new Map(db.prepare('SELECT plan_name, perms, updated_at, updated_by FROM umbral_ally_plan_perms').all().map((r) => [r.plan_name, r]));
        const allyCount = new Map();
        for (const a of allyClients()) allyCount.set(a.plan, (allyCount.get(a.plan) || 0) + 1);
        return db.prepare('SELECT id, name FROM plans ORDER BY name COLLATE NOCASE').all().map((p) => {
            const s = saved.get(p.name);
            return { id: p.id, name: p.name, perms: s ? parsePerms(s.perms) : { ...DEFAULT_PERMS }, saved: !!s, updatedAt: s ? s.updated_at : '', updatedBy: s ? s.updated_by : '', allies: allyCount.get(p.name) || 0 };
        });
    }

    // ---------- los aliados ----------
    // Negocios activos con el departamento «Mis clientes» contratado (los que la gente puede tener en «Mis aliados»)
    const allyClients = () => db.prepare(`SELECT c.id, c.company_name AS name, c.plan FROM clients c JOIN client_modules m ON m.client_id = c.id AND m.module_key = ? AND m.enabled = 1
        WHERE lower(c.status) = 'activo' ORDER BY c.company_name COLLATE NOCASE`).all(MODULE_KEY).map((r) => ({ id: r.id, name: r.name || '', plan: r.plan || '' }));
    const getAlly = (clientId) => allyClients().find((a) => a.id === Number(clientId)) || null;
    const isAlly = (clientId) => !!getAlly(clientId);
    const clientName = (clientId) => { const r = db.prepare('SELECT company_name FROM clients WHERE id = ?').get(Number(clientId) || 0); return r ? r.company_name || '' : ''; };
    const clientPlan = (clientId) => { const r = db.prepare('SELECT plan FROM clients WHERE id = ?').get(Number(clientId) || 0); return r ? r.plan || '' : ''; };
    const permsOfClient = (clientId) => permsOfPlan(clientPlan(clientId));

    // ---------- cupos y estado ----------
    // Estado de una fecha del aliado: draft · pending · changes · active · scheduled · ended
    function stateOf(row, today) {
        if (row.status !== 'published') return row.review === 'pending' ? 'pending' : row.review === 'changes' ? 'changes' : 'draft';
        return cal.sgnActiveOn(row, today) ? 'active' : cal.sgnUpcoming(row, today) ? 'scheduled' : 'ended';
    }
    const capText = (v) => (v === 'unlimited' ? Infinity : v === null ? 0 : v);
    function usage(clientId, nowMs = Date.now()) {
        const today = mxToday(nowMs); const month = mxMonth(nowMs);
        const rows = platform.listAlly(clientId);
        return {
            month: rows.filter((r) => r.byAlly && monthOfIso(r.createdAt) === month).length,
            active: rows.filter((r) => r.status === 'published' && r.review === 'approved' && (cal.sgnActiveOn(r, today) || cal.sgnUpcoming(r, today))).length,
            saved: rows.length,
        };
    }
    // Lo que puede hacer este aliado ahora: su plan, sus permisos, su uso y por qué no puede crear (si no puede)
    function ability(clientId, nowMs = Date.now()) {
        const plan = clientPlan(clientId); const perms = permsOfPlan(plan); const use = usage(clientId, nowMs);
        let blocked = '';
        if (capText(perms.dates) === 0 || capText(perms.active) === 0) blocked = 'NOT_ALLOWED'; // con uno solo de los dos topes en blanco, el aliado no tendría cómo programar nada
        else if (!perms.styles.length) blocked = 'NO_STYLES';
        else if (use.month >= capText(perms.dates)) blocked = 'MONTH_LIMIT';
        return { plan, perms, usage: use, canCreate: !blocked, blocked };
    }
    // Para programar o aprobar: ¿le cabe una más «a la vez»? (excluye la propia fecha si ya cuenta)
    function activeRoom(clientId, perms, exceptId, nowMs = Date.now()) {
        const today = mxToday(nowMs);
        const n = platform.listAlly(clientId).filter((r) => r.id !== exceptId && r.status === 'published' && r.review === 'approved' && (cal.sgnActiveOn(r, today) || cal.sgnUpcoming(r, today))).length;
        return n < capText(perms.active);
    }
    const hasApprovedBefore = (clientId, exceptId) => platform.listAlly(clientId).some((r) => r.id !== exceptId && r.review === 'approved');

    // ---------- lo que hace el ALIADO desde su pantalla ----------
    const mine = (clientId, id) => { const r = platform.get(id); return r && r.level === 'ally' && r.target === String(clientId) ? r : null; };
    // Lo que el aliado manda: su negocio se pone aquí (nunca lo escoge él) y sus fechas no llevan tarjetas de tradiciones (es su promoción, no una celebración)
    const readFor = (clientId, body) => {
        const b = body && typeof body === 'object' ? body : {};
        const bl = b.blocks && typeof b.blocks === 'object' ? b.blocks : {};
        return platform.readInput({ ...b, traditions: [], blocks: { counter: bl.counter, traditions: false, share: bl.share }, level: 'ally', target: String(clientId) }, { allyOk: () => true });
    };
    function create(clientId, body, by, nowMs = Date.now()) {
        const ab = ability(clientId, nowMs);
        if (!ab.canCreate) return { error: ab.blocked };
        const read = readFor(clientId, body);
        if (read.error) return read;
        if (!ab.perms.styles.includes(read.value.style)) return { error: 'STYLE_NOT_ALLOWED' };
        return platform.create(read.value, by, false, mxToday(nowMs), { byAlly: true });
    }
    // Editar: solo borrador o «cambios pedidos» (una por aprobar o programada se retira primero)
    function update(clientId, id, body, by, nowMs = Date.now()) {
        const row = mine(clientId, id);
        if (!row) return { error: 'NOT_FOUND' };
        if (row.status === 'published' || row.review === 'pending') return { error: 'LOCKED' };
        const perms = permsOfClient(clientId);
        const read = readFor(clientId, body);
        if (read.error) return read;
        if (read.value.style !== row.style && !perms.styles.includes(read.value.style)) return { error: 'STYLE_NOT_ALLOWED' };
        const out = platform.update(row.id, read.value, by, false, mxToday(nowMs));
        return out.error ? out : { ...out };
    }
    // Mandarla a aprobar. Con «solo la primera vez» y una aprobada antes, se programa sola. Devuelve { row, auto } o { error }
    function submit(clientId, id, by, nowMs = Date.now()) {
        const row = mine(clientId, id);
        if (!row) return { error: 'NOT_FOUND' };
        if (row.status === 'published' || row.review === 'pending') return { error: 'LOCKED' };
        const perms = permsOfClient(clientId);
        if (!perms.styles.includes(row.style)) return { error: 'STYLE_NOT_ALLOWED' };
        if (row.repeat === 'once' && row.endDate < mxToday(nowMs)) return { error: 'PAST' };
        if (perms.approval === 'first' && hasApprovedBefore(clientId, row.id)) {
            if (!activeRoom(clientId, perms, row.id, nowMs)) return { error: 'ACTIVE_LIMIT' };
            const out = platform.setReview(row.id, 'approved', by);
            return out.error ? out : { row: out.row, auto: true };
        }
        const out = platform.setReview(row.id, 'pending', by);
        return out.error ? out : { row: out.row, auto: false };
    }
    // Retirar: una por aprobar o programada vuelve a borrador (se puede editar y mandar otra vez)
    function withdraw(clientId, id, by) {
        const row = mine(clientId, id);
        if (!row) return { error: 'NOT_FOUND' };
        if (row.status !== 'published' && row.review !== 'pending') return { error: 'STATUS' };
        const out = platform.setReview(row.id, '', by);
        return out.error ? out : { row: out.row, before: row };
    }
    function remove(clientId, id) {
        const row = mine(clientId, id);
        if (!row) return { error: 'NOT_FOUND' };
        if (row.status === 'published') return { error: 'LOCKED' };
        return platform.remove(row.id);
    }
    // La lista del aliado, con el estado de cada fecha
    function listOf(clientId, nowMs = Date.now()) {
        const today = mxToday(nowMs);
        return platform.listAlly(clientId).map((r) => ({ ...r, state: stateOf(r, today) })).sort((a, b) => b.id - a.id);
    }

    // ---------- lo que hace SGN ----------
    // Aprobar una que está por aprobar: queda programada (respeta «a la vez» del plan). Devuelve { row } o { error }
    function approve(id, by, nowMs = Date.now()) {
        const row = platform.get(id);
        if (!row || row.level !== 'ally') return { error: 'NOT_FOUND' };
        if (row.review !== 'pending') return { error: 'STATUS' };
        if (row.repeat === 'once' && row.endDate < mxToday(nowMs)) return { error: 'PAST' };
        if (!isAlly(row.target)) return { error: 'TARGET' };
        if (!activeRoom(row.target, permsOfClient(row.target), row.id, nowMs)) return { error: 'ACTIVE_LIMIT' };
        return platform.setReview(row.id, 'approved', by);
    }
    function requestChanges(id, by, note) {
        const row = platform.get(id);
        if (!row || row.level !== 'ally') return { error: 'NOT_FOUND' };
        if (row.review !== 'pending') return { error: 'STATUS' };
        if (typeof note !== 'string' || !note.trim()) return { error: 'NOTE' };
        return platform.setReview(row.id, 'changes', by, note);
    }

    return {
        DEFAULT_PERMS, readPerms, permsOfPlan, setPerms, listPlans, allyClients, getAlly, isAlly, clientName, clientPlan, permsOfClient, stateOf, usage, ability, activeRoom, mx: { today: mxToday }, readFor,
        create, update, submit, withdraw, remove, listOf, approve, requestChanges,
        limits: { DATES_MAX, ACTIVE_MAX },
    };
};
