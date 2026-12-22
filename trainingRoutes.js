'use strict';
// ---------------------------------------------------------------------------
// CAPACITACIÓN (Daniel, 2026-12-21): las rutas del NEGOCIO (/api/business/training/*) de las pantallas del departamento «Capacitación» (Web) y de «Mis capacitaciones» (Web y App 1). server.js las registra con UNA llamada.
// Los datos y las reglas viven en trainingDb.js; la parte de la persona en la App 2 (Umbral) es otra cosa (endTrainRoutes.js).
//
//   · Con sesión del sistema (requireAuth) y el departamento «Capacitación» contratado. Cada pantalla pide SU hoja del árbol (la administración del cliente entra siempre a lo contratado) y cada botón la suya; el servidor las revisa
//     aunque la pantalla ya las enseñe bloqueadas. Hojas: Plan de capacitación, Seguimiento, Centralizadas, Específicas y Mis capacitaciones.
//   · Quien mira ve SOLO lo de su compañía y, si trae una «Asignación a laborar» con sitios, solo lo de esos sitios (la misma regla de Análisis; sin asignación no hay recorte).
//   · La persona da por terminada SU capacitación («Ya la terminé»): queda con fecha y quién la marcó, en el seguimiento y en el historial de cambios. Sin calificaciones.
//   · Material: una liga https, un video (liga https) o un archivo de «Material de apoyo» del propio cliente; no se sube nada nuevo desde aquí.
//   · Toda acción queda en el historial de su tabla; los reintentos de la App 1 (actionId) no repiten nada (endBizActions.js).
// ---------------------------------------------------------------------------
const { makeBizActions, wantsEnglish } = require('./endBizActions');

const DEPT = 'training';
const AREA = 'tr-capacitacion';
const CAT = 'cat-capacitacion';
const LEAF = { plan: `${CAT}/cat-capacitacion-plan`, track: `${CAT}/cat-capacitacion-seguimiento`, central: `${CAT}/cat-capacitacion-centralizadas`, specific: `${CAT}/cat-capacitacion-especificas`, mine: `${CAT}/cat-capacitacion-mias` };
const T = { plan: 'capacitacion-plan', track: 'capacitacion-seguimiento', central: 'capacitacion-centralizada', specific: 'capacitacion-especifica', mine: 'capacitacion-mias' };
const SCREEN = { area: 'Capacitación', modulo: 'Capacitación', pantalla: 'Plan de capacitación' };
const PAGE_NAMES = { 'capacitacion-plan': 'Plan de capacitación', 'capacitacion-seguimiento': 'Seguimiento', 'capacitacion-centralizada': 'Capacitación centralizada', 'capacitacion-especifica': 'Capacitación específica', 'capacitacion-mias': 'Mis capacitaciones' };

const MESSAGES = {
    TRN_FORBIDDEN: 'No tienes permiso para esto en Capacitación.',
    TRN_NAME: 'Escribe el nombre de la capacitación (hasta 80 letras).',
    TRN_DESC: 'La descripción puede tener hasta 500 letras.',
    TRN_AREA: 'Elige si la capacitación es Centralizada o Específica.',
    TRN_MATERIAL: 'Elige un material válido para la capacitación.',
    TRN_URL: 'Escribe la liga completa, que empiece con https:// y sea de un sitio de Internet (sin IP, sin usuario ni espacios).',
    TRN_DUE: 'La fecha límite no es válida.',
    TRN_REPEAT: 'Elige si la capacitación se repite cada año o no.',
    TRN_SITES: 'Los sitios elegidos no son válidos.',
    TRN_POSITIONS: 'Los puestos elegidos no son válidos.',
    TRN_PEOPLE: 'Las personas elegidas no son válidas.',
    TRN_TOO_MANY_PEOPLE: 'Elegiste demasiadas personas para una sola capacitación.',
    TRN_SITES_REQUIRED: 'Una capacitación centralizada necesita al menos un sitio (o «Todos los sitios»).',
    TRN_PEOPLE_REQUIRED: 'Una capacitación específica necesita al menos una persona.',
    TRN_REPEAT_NEEDS_DUE: 'Para que se repita cada año, ponle una fecha límite.',
    TRN_NAME_TAKEN: 'Ya tienes una capacitación con ese nombre.',
    TRN_NOT_FOUND: 'Esa capacitación ya no existe.',
    TRN_TOO_MANY: 'Ya llegaste al máximo de capacitaciones.',
    TRN_NOTHING: 'No hay nada que cambiar.',
    TRN_RATE: 'Demasiadas acciones seguidas. Espera un momento.',
    TRN_ACTION_ID: 'La clave de esta acción no es válida.',
    TRN_LOSING: 'Con este cambio algunas personas dejarían de recibir la capacitación. Confírmalo para seguir.',
    TRN_SITE_UNKNOWN: 'Alguno de los sitios elegidos no es de tu compañía.',
    TRN_POSITION_UNKNOWN: 'Alguno de los puestos elegidos no es de tu compañía.',
    TRN_PERSON_UNKNOWN: 'Alguna de las personas elegidas no está disponible para ti.',
    TRN_MATERIAL_UNKNOWN: 'Ese archivo de Material de apoyo ya no existe.',
    TRN_MATERIAL_OFF: 'El almacenamiento de archivos no está configurado todavía.',
    TRN_NO_MATERIAL: 'Esta capacitación no tiene material.',
    TRN_NOT_PERSON: 'Tu cuenta todavía no está ligada a una persona en Mi Recurso Humano.',
    TRN_ACTION: 'Esa acción no es válida.',
    TRN_UMBRAL_LINKED: 'Tu cuenta ya está ligada a un Umbral. Quita la liga primero si quieres ligar otro.',
    TRN_UMBRAL_RATE: 'Pediste muchos códigos seguidos. Espera un rato e inténtalo de nuevo.',
    TRN_UMBRAL_OFF: 'Tu cuenta no está ligada a ningún Umbral.',
};
const MESSAGES_EN = {
    TRN_FORBIDDEN: 'You do not have permission for this in Training.',
    TRN_NAME: 'Write the training name (up to 80 letters).',
    TRN_DESC: 'The description can have up to 500 letters.',
    TRN_AREA: 'Choose whether the training is Centralized or Specific.',
    TRN_MATERIAL: 'Choose a valid material for the training.',
    TRN_URL: 'Write the full link: it must start with https:// and be on an Internet site (no IP, no user, no spaces).',
    TRN_DUE: 'The due date is not valid.',
    TRN_REPEAT: 'Choose whether the training repeats every year or not.',
    TRN_SITES: 'The chosen sites are not valid.',
    TRN_POSITIONS: 'The chosen positions are not valid.',
    TRN_PEOPLE: 'The chosen people are not valid.',
    TRN_TOO_MANY_PEOPLE: 'You chose too many people for a single training.',
    TRN_SITES_REQUIRED: 'A centralized training needs at least one site (or “All sites”).',
    TRN_PEOPLE_REQUIRED: 'A specific training needs at least one person.',
    TRN_REPEAT_NEEDS_DUE: 'To repeat every year, give it a due date.',
    TRN_NAME_TAKEN: 'You already have a training with that name.',
    TRN_NOT_FOUND: 'That training no longer exists.',
    TRN_TOO_MANY: 'You reached the maximum number of trainings.',
    TRN_NOTHING: 'There is nothing to change.',
    TRN_RATE: 'Too many actions in a row. Wait a moment.',
    TRN_ACTION_ID: 'This action’s key is not valid.',
    TRN_LOSING: 'With this change some people would stop receiving the training. Confirm to continue.',
    TRN_SITE_UNKNOWN: 'One of the chosen sites is not from your company.',
    TRN_POSITION_UNKNOWN: 'One of the chosen positions is not from your company.',
    TRN_PERSON_UNKNOWN: 'One of the chosen people is not available to you.',
    TRN_MATERIAL_UNKNOWN: 'That Support material file no longer exists.',
    TRN_MATERIAL_OFF: 'File storage is not set up yet.',
    TRN_NO_MATERIAL: 'This training has no material.',
    TRN_NOT_PERSON: 'Your account is not linked to a person in My Human Resources yet.',
    TRN_ACTION: 'That action is not valid.',
    TRN_UMBRAL_LINKED: 'Your account is already linked to an Umbral. Remove the link first if you want to link another one.',
    TRN_UMBRAL_RATE: 'You asked for many codes in a row. Wait a while and try again.',
    TRN_UMBRAL_OFF: 'Your account is not linked to any Umbral.',
};
const ACTION_ES = { 'trn-create': 'Crear capacitación', 'trn-update': 'Editar capacitación', 'trn-archive': 'Archivar capacitación', 'trn-restore': 'Reactivar capacitación', 'trn-start': 'Empezar capacitación', 'trn-done': 'Marcar capacitación terminada', 'trn-undo': 'Quitar «terminada»' };
const STATUS_ES = { ok: 'Terminada', venc: 'Vencida', curso: 'En curso', pend: 'Pendiente' };
const fail = (res, code, status = 400, extra = {}) => res.status(status).json({ code, message: (wantsEnglish(res.req) && MESSAGES_EN[code]) || MESSAGES[code] || code, ...extra });

module.exports = function registerTrainingRoutes(app, deps) {
    const { requireAuth, rateLimit, training, getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getClientById, logTableChange, getSystemColumnsForRecord, changedByLabel, endCustomers,
        listSites, listJobPositions, getDownloadUrl, getSupportMaterialById, isStoredMaterialKeyOf } = deps;
    const acts = makeBizActions(endCustomers);
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'TRN_RATE', message: MESSAGES.TRN_RATE }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const todayOf = (req) => training.readToday((req.body && req.body.today) || (req.query && req.query.today));

    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    // Lo que puede hacer esta cuenta. Sin el departamento contratado, nada (ni la administración del cliente).
    function abilities(req) {
        const clientId = req.user.clientId;
        const none = { contracted: false };
        if (!clientId || !contracted(clientId)) return none;
        const admin = !!req.user.isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(req.user.sub);
        const sees = (leaf) => admin || isTupleGranted(grants, DEPT, AREA, leaf);
        const btn = (table, col) => admin || canCreateColumn(grants, table, col);
        return {
            contracted: true, canPlan: sees(LEAF.plan), canTrack: sees(LEAF.track), canCentral: sees(LEAF.central), canSpecific: sees(LEAF.specific), canMine: sees(LEAF.mine),
            canCreate: btn(T.plan, 'colTrCrearAuth'), canEdit: btn(T.plan, 'colTrEditarAuth'), canArchive: btn(T.plan, 'colTrArchivarAuth'),
            canStart: btn(T.mine, 'colTrEmpezarAuth'), canFinish: btn(T.mine, 'colTrTerminarAuth'), canUmbral: btn(T.mine, 'colTrUmbralAuth'),
        };
    }
    // null si ya se contestó el error. need = la pantalla (hoja) o el botón que se exige
    function gate(req, res, need) {
        if (!req.user.clientId) { res.status(404).json({ message: 'No client for this account.' }); return null; }
        const ab = abilities(req);
        if (!ab.contracted || (need && !ab[need])) { fail(res, 'TRN_FORBIDDEN', 403); return null; }
        return ab;
    }
    const areasOf = (ab) => ['central', 'specific'].filter((a) => (a === 'central' ? ab.canCentral : ab.canSpecific));
    const clientName = (clientId) => { const c = getClientById(clientId); return c ? c.company_name : ''; };
    const isTest = (req) => !!req.user.isTestAccount;
    // createdAt: la hora en UTC como la guarda trainingDb («2026-12-21T10:00:00Z»); getSystemColumnsForRecord la quiere como «2026-12-21 10:00:00»
    const ci = (req, createdAt, pantalla) => getSystemColumnsForRecord({ companyName: clientName(req.user.clientId), ...SCREEN, ...(pantalla ? { pantalla } : {}), centroCostos: '', createdAt: createdAt ? String(createdAt).replace('T', ' ').replace(/Z$/, '') : '' });
    const siteNamesOf = (req) => Object.fromEntries(listSites(req.user.clientId, isTest(req)).filter((s) => (s.status || 'active') === 'active').map((s) => [String(s.code).trim().toUpperCase(), s.sucursal || s.code]));
    const positionsOf = (req) => listJobPositions(req.user.clientId, isTest(req)).filter((p) => (p.status || 'active') === 'active').map((p) => ({ id: p.id, name: p.name }));

    const logChange = (req, table, recordId, recordLabel, action, fieldKey, oldValue, newValue, by) => logTableChange({
        clientId: req.user.clientId, tableKey: table, recordId, recordLabel: recordLabel || '', action, fieldKey: fieldKey || '', oldValue,
        newValue: req.bizOfflineNote && typeof newValue === 'string' ? `${newValue}${req.bizOfflineNote}` : newValue, changedBy: by || changedByLabel(req),
    });
    const once = (req, res, ab, action, recordId, table, again) => acts.begin(req, res, {
        action, recordId, actionIdCode: 'TRN_ACTION_ID',
        fail: (code, status, extra) => fail(res, code, status, extra),
        replay: () => { noStore(res); res.json({ ...again(), replayed: true }); },
        noEffect: recordId ? (code) => logChange(req, table, recordId, '', 'update', 'main.cliNoEffect', '', `${ACTION_ES[action] || action} · ${MESSAGES[code] || code}`) : null,
    });

    const FIELD_KEYS = { name: 'main.colTrName', description: 'main.colTrDescription', area: 'main.colTrArea', material: 'main.colTrMaterial', dueDate: 'main.colTrDue', repeat: 'main.colTrRepeat', sites: 'main.colTrSites', positions: 'main.colTrPositions', people: 'main.colTrPeople', status: 'main.colTrStatus', progress: 'main.colTrProgress', umbral: 'main.colTrUmbral' };
    const AREA_ES = { central: 'Centralizada', specific: 'Específica' };
    const MATERIAL_ES = { none: 'Sin material', link: 'Liga', video: 'Video', support: 'Material de apoyo' };

    // El material como lo ve quien lo abre: { kind, url, name } (la liga ya viene lista; un archivo de Material de apoyo se pide aparte porque la dirección dura poco)
    const materialView = (req, t) => {
        if (t.materialKind === 'link' || t.materialKind === 'video') return { kind: t.materialKind, url: t.materialUrl };
        if (t.materialKind === 'support') { const m = training.supportMaterialOf(req.user.clientId, t.materialRef); return { kind: 'support', name: m ? (m.title || m.filename) : '', missing: !m }; }
        return { kind: 'none' };
    };
    const planRow = (req, i, siteNames, positionNames) => ({
        id: i.id, name: i.name, description: i.description, area: i.area, material: materialView(req, i), materialKind: i.materialKind, materialUrl: i.materialUrl, materialRef: i.materialRef, positionIds: i.positionIds,
        dueDate: i.dueDate, repeat: i.repeat, round: i.round, status: i.status, overall: i.overall,
        sites: i.sites === 'all' ? 'all' : i.sites.map((c) => ({ code: c, name: siteNames[c] || c })), positions: i.positionIds.map((id) => ({ id, name: positionNames[id] || '' })).filter((p) => p.name),
        people: i.people, preview: i.preview || [], done: i.done, started: i.started, overdue: i.overdue, pending: i.pending, pct: i.pct,
        createdAt: i.createdAt, createdBy: i.createdBy, updatedAt: i.updatedAt, ...ci(req, i.createdAt),
    });
    const namesOf = (positions) => Object.fromEntries(positions.map((p) => [p.id, p.name]));
    // Las capacitaciones cuyo año ya se cumplió empiezan su siguiente ronda (y se anota en el historial)
    function rollAndLog(req, today) {
        const done = training.rollRounds(req.user.clientId, isTest(req), today);
        done.forEach((d) => logChange(req, d.area === 'specific' ? T.specific : T.central, d.id, d.name, 'update', FIELD_KEYS.dueDate, d.was, `${d.dueDate} · ronda ${d.round}`, 'Sistema'));
    }

    function overview(req, ab) {
        const today = todayOf(req);
        rollAndLog(req, today);
        const plan = training.planFor(req.user.clientId, isTest(req), req.user.sub, today, areasOf(ab));
        const siteNames = siteNamesOf(req); const positionNames = namesOf(positionsOf(req));
        return { abilities: ab, today, items: plan.items.map((i) => planRow(req, i, siteNames, positionNames)), kpis: plan.kpis, limits: { name: training.NAME_MAX, description: training.DESC_MAX, url: training.URL_MAX, maxTrainings: training.MAX_TRAININGS, maxPeople: training.MAX_PEOPLE } };
    }
    function optionsFor(req, ab) {
        const siteNames = siteNamesOf(req);
        return {
            sites: Object.entries(siteNames).map(([code, name]) => ({ code, name })).sort((a, b) => a.code.localeCompare(b.code)),
            positions: positionsOf(req), people: ab.canSpecific ? training.pickablePeople(req.user.clientId, isTest(req), req.user.sub) : [],
            support: training.supportMaterials(req.user.clientId).map((m) => ({ id: m.id, title: m.title || m.filename, filename: m.filename, area: m.areaLabel || '', department: m.departmentLabel || '' })),
        };
    }
    // Revisa que sitios, puestos, personas y material elegidos sean de ESTA compañía (y las personas, de las que el que mira puede ver)
    function checkRefs(req, f, ab) {
        const siteNames = siteNamesOf(req);
        if (Array.isArray(f.sites) && f.sites.some((c) => !siteNames[c])) return 'TRN_SITE_UNKNOWN';
        if (Array.isArray(f.positionIds) && f.positionIds.length) { const have = new Set(positionsOf(req).map((p) => p.id)); if (f.positionIds.some((id) => !have.has(id))) return 'TRN_POSITION_UNKNOWN'; }
        if (Array.isArray(f.userIds) && f.userIds.length) { const have = new Set(training.pickablePeople(req.user.clientId, isTest(req), req.user.sub).map((p) => p.userId)); if (f.userIds.some((id) => !have.has(id))) return 'TRN_PERSON_UNKNOWN'; }
        if (f.materialKind === 'support' && !training.supportMaterialOf(req.user.clientId, f.materialRef)) return 'TRN_MATERIAL_UNKNOWN';
        return '';
    }
    const FAIL_STATUS = { NOT_FOUND: 404, TOO_MANY: 409, NAME_TAKEN: 409 };
    const failFrom = (res, code) => fail(res, `TRN_${code}`, FAIL_STATUS[code] || 400);
    const areaAllowed = (ab, area) => (area === 'central' ? ab.canCentral : ab.canSpecific);
    // todo el historial de una capacitación (cambios, personas, avance) queda en la tabla del Plan; las pantallas de detalle (centralizada y específica) leen el mismo (ver el alias en server.js)
    const tableOfArea = () => T.plan;
    const pageOfArea = (area) => PAGE_NAMES[area === 'specific' ? T.specific : T.central];

    // ---- lecturas ----
    app.get('/api/business/training/overview', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canPlan'); if (!ab) return;
        noStore(res); res.json(overview(req, ab));
    });
    app.get('/api/business/training/options', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canPlan'); if (!ab) return;
        noStore(res); res.json({ abilities: ab, ...optionsFor(req, ab) });
    });
    // «Le llegaría a N personas hoy»: sin guardar nada
    app.post('/api/business/training/reach', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canPlan'); if (!ab) return;
        const read = training.readTraining({ ...req.body, name: 'x', area: 'central', materialKind: 'none' });
        if (read.code) return failFrom(res, read.code);
        const f = read.fields;
        const bad = checkRefs(req, f, ab); if (bad) return fail(res, bad);
        noStore(res);
        res.json({ count: Array.isArray(f.sites) && !f.sites.length ? 0 : training.countReach(req.user.clientId, isTest(req), { sites: f.sites, positionIds: f.positionIds }) });
    });
    app.get('/api/business/training/tracking', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canTrack'); if (!ab) return;
        const today = todayOf(req); rollAndLog(req, today);
        const out = training.trackingFor(req.user.clientId, isTest(req), req.user.sub, today, siteNamesOf(req), areasOf(ab));
        noStore(res);
        res.json({ abilities: ab, today, ...out, people: out.people.map((p) => ({ ...p, ...ci(req, '', PAGE_NAMES[T.track]) })) });
    });
    // Una capacitación con su gente. kind = 'central' | 'specific' (la pantalla que la abre); si la capacitación es de la otra área, no existe para esa pantalla.
    function detailRoute(kind) {
        return (req, res) => {
            const ab = gate(req, res, kind === 'central' ? 'canCentral' : 'canSpecific'); if (!ab) return;
            const today = todayOf(req); rollAndLog(req, today);
            const out = training.detailFor(req.user.clientId, isTest(req), req.user.sub, idOf(req.params.id), today, siteNamesOf(req));
            if (!out || out.training.area !== kind) return fail(res, 'TRN_NOT_FOUND', 404);
            const siteNames = siteNamesOf(req);
            const t = out.training;
            noStore(res);
            res.json({
                abilities: ab, today, overall: out.overall, pct: out.pct,
                training: { id: t.id, name: t.name, description: t.description, area: t.area, material: materialView(req, t), materialKind: t.materialKind, materialUrl: t.materialUrl, materialRef: t.materialRef, dueDate: t.dueDate, repeat: t.repeat, round: t.round, status: t.status,
                    sites: t.sites === 'all' ? 'all' : t.sites.map((c) => ({ code: c, name: siteNames[c] || c })), positionIds: t.positionIds, createdAt: t.createdAt, createdBy: t.createdBy, ...ci(req, t.createdAt, pageOfArea(kind)) },
                people: out.people.map((p) => ({ ...p, ...ci(req, t.createdAt, pageOfArea(kind)) })),
            });
        };
    }
    app.get('/api/business/training/central/:id', requireAuth, detailRoute('central'));
    app.get('/api/business/training/specific/:id', requireAuth, detailRoute('specific'));
    // La lista del menú lateral (Centralizadas / Específicas): nombre y estatus, nada más
    app.get('/api/business/training/menu', requireAuth, (req, res) => {
        if (!req.user.clientId) return res.status(404).json({ message: 'No client for this account.' });
        const ab = abilities(req);
        if (!ab.contracted || (!ab.canCentral && !ab.canSpecific)) return res.json({ central: [], specific: [], abilities: { canCreate: false, canCentral: false, canSpecific: false } });
        const today = todayOf(req);
        const plan = training.planFor(req.user.clientId, isTest(req), req.user.sub, today, areasOf(ab));
        const pick = (area) => plan.items.filter((i) => i.area === area && i.status === 'active').map((i) => ({ id: i.id, name: i.name, overall: i.overall }));
        noStore(res);
        res.json({ central: ab.canCentral ? pick('central') : [], specific: ab.canSpecific ? pick('specific') : [], abilities: { canCreate: ab.canCreate && ab.canPlan, canCentral: ab.canCentral, canSpecific: ab.canSpecific } });
    });
    // El material de una capacitación para quien la ADMINISTRA (para probarlo); la persona usa «mine/:id/material»
    app.get('/api/business/training/:id/material', requireAuth, async (req, res) => {
        const ab = gate(req, res); if (!ab) return;
        const t = training.visibleTo(req.user.clientId, isTest(req), req.user.sub, idOf(req.params.id));
        if (!t || !areaAllowed(ab, t.area)) return fail(res, 'TRN_NOT_FOUND', 404);
        return sendMaterial(req, res, t);
    });
    // El material de una capacitación como { status, body } (la Web, la App 1 y «De mi negocio» de Umbral lo piden igual; una liga o un video se abren tal cual, un archivo de Material de apoyo con una dirección corta)
    const failBody = (req, code) => ({ code, message: (wantsEnglish(req) && MESSAGES_EN[code]) || MESSAGES[code] || code });
    async function materialOf(req, t) {
        if (t.materialKind === 'link' || t.materialKind === 'video') return { status: 200, body: { kind: t.materialKind, url: t.materialUrl } };
        if (t.materialKind !== 'support') return { status: 404, body: failBody(req, 'TRN_NO_MATERIAL') };
        const material = getSupportMaterialById(Number(t.materialRef), req.user.clientId);
        if (!material || !isStoredMaterialKeyOf(material.storage_key, req.user.clientId)) return { status: 404, body: failBody(req, 'TRN_MATERIAL_UNKNOWN') };
        try { const url = await getDownloadUrl(material.storage_key, material.title || material.original_filename); return { status: 200, body: { kind: 'support', url, name: material.title || material.original_filename } }; } catch (err) {
            console.error('[capacitacion] material:', err && err.message);
            return { status: 503, body: failBody(req, 'TRN_MATERIAL_OFF') };
        }
    }
    async function sendMaterial(req, res, t) { const r = await materialOf(req, t); return res.status(r.status).json(r.body); }

    // ---- altas y cambios ----
    const describeSites = (req, v) => (v === 'all' ? 'Todos los sitios' : (v || []).map((c) => (siteNamesOf(req)[c] ? `${c} · ${siteNamesOf(req)[c]}` : c)).join(', '));
    const describePositions = (req, ids) => { const names = namesOf(positionsOf(req)); return (ids || []).map((id) => names[id] || `#${id}`).join(', '); };
    const describeMaterial = (req, t) => (t.materialKind === 'support' ? `${MATERIAL_ES.support}: ${(training.supportMaterialOf(req.user.clientId, t.materialRef) || {}).title || '—'}` : t.materialKind === 'none' ? MATERIAL_ES.none : `${MATERIAL_ES[t.materialKind]}: ${t.materialUrl}`);
    const personNames = (req, ids) => { const by = new Map(training.workers(req.user.clientId, isTest(req)).map((w) => [w.userId, w.name])); return ids.map((id) => by.get(id) || `#${id}`).join(', '); };

    app.post('/api/business/training/trainings', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canPlan'); if (!ab) return;
        if (!ab.canCreate) return fail(res, 'TRN_FORBIDDEN', 403);
        if (once(req, res, ab, 'trn-create', 0, T.plan, () => overview(req, ab))) return;
        const read = training.readTraining(req.body);
        if (read.code) return failFrom(res, read.code);
        const f = read.fields;
        if (!areaAllowed(ab, f.area)) return fail(res, 'TRN_FORBIDDEN', 403);
        const bad = checkRefs(req, f, ab); if (bad) return fail(res, bad);
        const out = training.create(req.user.clientId, isTest(req), f, changedByLabel(req), req.user.sub);
        if (out.error) return failFrom(res, out.error);
        const t = out.training; const table = tableOfArea(t.area);
        logChange(req, table, t.id, t.name, 'create', FIELD_KEYS.name, '', t.name);
        logChange(req, table, t.id, t.name, 'update', FIELD_KEYS.area, '', AREA_ES[t.area]);
        if (t.area === 'central') { logChange(req, table, t.id, t.name, 'update', FIELD_KEYS.sites, '', describeSites(req, t.sites)); if (t.positionIds.length) logChange(req, table, t.id, t.name, 'update', FIELD_KEYS.positions, '', describePositions(req, t.positionIds)); }
        else logChange(req, table, t.id, t.name, 'update', FIELD_KEYS.people, '', personNames(req, f.userIds));
        noStore(res);
        res.status(201).json({ ...overview(req, ab), created: { id: t.id, area: t.area } });
    });
    app.put('/api/business/training/trainings/:id', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canPlan'); if (!ab) return;
        if (!ab.canEdit) return fail(res, 'TRN_FORBIDDEN', 403);
        const id = idOf(req.params.id);
        if (once(req, res, ab, 'trn-update', id, T.plan, () => overview(req, ab))) return;
        const cur = training.visibleTo(req.user.clientId, isTest(req), req.user.sub, id);
        if (!cur || !areaAllowed(ab, cur.area)) return fail(res, 'TRN_NOT_FOUND', 404);
        const read = training.readTraining(req.body, { partial: true });
        if (read.code) return failFrom(res, read.code);
        const f = read.fields;
        if (!Object.keys(f).length) return fail(res, 'TRN_NOTHING');
        if (f.area && !areaAllowed(ab, f.area)) return fail(res, 'TRN_FORBIDDEN', 403);
        const bad = checkRefs(req, f, ab); if (bad) return fail(res, bad);
        // quien mira con sitios asignados solo ve a las personas de sus sitios: las demás elegidas antes se quedan (guardar no las quita)
        if (cur.area === 'specific' && (f.area === undefined || f.area === 'specific') && Array.isArray(f.userIds)) {
            const seen = new Set(training.pickablePeople(req.user.clientId, isTest(req), req.user.sub).map((p) => p.userId));
            const chosen = new Set(training.chosenUserIds(id));
            training.workers(req.user.clientId, isTest(req)).forEach((w) => { if (chosen.has(w.userId) && !seen.has(w.userId)) f.userIds.push(w.userId); });
            f.userIds = [...new Set(f.userIds)];
        }
        // ¿Cambiar esto deja a alguien sin la capacitación? Se avisa y hay que confirmarlo
        const shapeChanges = ['area', 'sites', 'positionIds', 'userIds'].some((k) => f[k] !== undefined);
        if (shapeChanges && req.body.confirm !== true) {
            const next = { ...f }; if (f.area === 'specific' && f.userIds === undefined) next.userIds = [];
            const check = training.losingIfChanged(req.user.clientId, isTest(req), id, next);
            if (check.losing > 0) return fail(res, 'TRN_LOSING', 409, { losing: check.losing, reach: check.reach, current: check.current });
        }
        const out = training.update(req.user.clientId, isTest(req), id, f, changedByLabel(req));
        if (out.error) return failFrom(res, out.error);
        const { before, training: t, peopleDiff } = out; const table = tableOfArea(t.area);
        const note = (key, a, b) => { if (String(a) !== String(b)) logChange(req, table, t.id, t.name, 'update', FIELD_KEYS[key], String(a), String(b)); };
        note('name', before.name, t.name); note('description', before.description, t.description); note('area', AREA_ES[before.area], AREA_ES[t.area]);
        note('material', describeMaterial(req, before), describeMaterial(req, t)); note('dueDate', before.dueDate || '—', t.dueDate || '—'); note('repeat', before.repeat === 'yearly' ? 'Cada año' : 'No', t.repeat === 'yearly' ? 'Cada año' : 'No');
        if (before.area === 'central' || t.area === 'central') { note('sites', before.area === 'central' ? describeSites(req, before.sites) : '', t.area === 'central' ? describeSites(req, t.sites) : ''); note('positions', before.area === 'central' ? describePositions(req, before.positionIds) : '', t.area === 'central' ? describePositions(req, t.positionIds) : ''); }
        if (peopleDiff && (peopleDiff.added.length || peopleDiff.removed.length)) {
            if (peopleDiff.added.length) logChange(req, table, t.id, t.name, 'update', FIELD_KEYS.people, '', `+ ${personNames(req, peopleDiff.added)}`);
            if (peopleDiff.removed.length) logChange(req, table, t.id, t.name, 'update', FIELD_KEYS.people, personNames(req, peopleDiff.removed), '');
        }
        noStore(res);
        res.json(overview(req, ab));
    });
    function archiveRoute(action, status) {
        return (req, res) => {
            const ab = gate(req, res, 'canPlan'); if (!ab) return;
            if (!ab.canArchive) return fail(res, 'TRN_FORBIDDEN', 403);
            const id = idOf(req.params.id);
            if (once(req, res, ab, action, id, T.plan, () => overview(req, ab))) return;
            const cur = training.visibleTo(req.user.clientId, isTest(req), req.user.sub, id);
            if (!cur || !areaAllowed(ab, cur.area)) return fail(res, 'TRN_NOT_FOUND', 404);
            const out = training.setStatus(req.user.clientId, isTest(req), id, status);
            if (out.error) return failFrom(res, out.error);
            if (out.before.status !== out.training.status) logChange(req, tableOfArea(cur.area), id, cur.name, 'update', FIELD_KEYS.status, out.before.status === 'active' ? 'Activa' : 'Archivada', status === 'active' ? 'Activa' : 'Archivada');
            noStore(res); res.json(overview(req, ab));
        };
    }
    app.post('/api/business/training/trainings/:id/archive', requireAuth, writeLimiter, archiveRoute('trn-archive', 'archived'));
    app.post('/api/business/training/trainings/:id/restore', requireAuth, writeLimiter, archiveRoute('trn-restore', 'active'));

    // ---- «Mis capacitaciones» (Web y App 1): lo de ESTA persona ----
    function mineView(req, ab) {
        const today = todayOf(req); rollAndLog(req, today);
        const out = training.mineFor(req.user.clientId, isTest(req), req.user.sub, today, { sitesNames: siteNamesOf(req) });
        return {
            abilities: ab, today, person: out.person,
            items: out.items.map((t) => ({ id: t.id, name: t.name, description: t.description, area: t.area, material: materialView(req, t), dueDate: t.dueDate, repeat: t.repeat, round: t.round, why: t.why, status: t.myStatus, startedAt: t.startedAt, doneAt: t.doneAt, ...ci(req, t.createdAt, PAGE_NAMES[T.mine]) })),
        };
    }
    app.get('/api/business/training/mine', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canMine'); if (!ab) return;
        noStore(res); res.json(mineView(req, ab));
    });
    const WHO = { start: ['canStart', 'trn-start'], done: ['canFinish', 'trn-done'], undo: ['canFinish', 'trn-undo'] };
    // Empezar / terminar / deshacer (la misma lógica para la Web, la App 1 y «De mi negocio» de Umbral): { error, status } o { ok: true }
    function applyMark(req, ab, id, action) {
        const today = todayOf(req);
        const out = training.mark(req.user.clientId, isTest(req), id, req.user.sub, action, today);
        if (out.error) return { error: out.error === 'ACTION' ? 'TRN_ACTION' : 'TRN_NOT_FOUND', status: out.error === 'ACTION' ? 400 : 404 };
        if (!out.unchanged) {
            const mineName = (training.workers(req.user.clientId, isTest(req)).find((w) => w.userId === req.user.sub) || {}).name || req.user.name;
            logChange(req, tableOfArea(out.training.area), out.training.id, out.training.name, 'update', FIELD_KEYS.progress, STATUS_ES[out.beforeStatus] || '', STATUS_ES[out.status] || '', mineName);
        }
        return { ok: true };
    }
    app.post('/api/business/training/mine/:id/:action(start|done|undo)', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canMine'); if (!ab) return;
        const [need, action] = WHO[req.params.action];
        if (!ab[need]) return fail(res, 'TRN_FORBIDDEN', 403);
        const id = idOf(req.params.id);
        if (once(req, res, ab, action, id, T.mine, () => mineView(req, ab))) return;
        const r = applyMark(req, ab, id, req.params.action);
        if (r.error) return fail(res, r.error, r.status);
        noStore(res); res.json(mineView(req, ab));
    });
    // Abrir el material (la persona): si todavía no había empezado, queda «En curso». { status, body } (la Web y la App 1 lo mandan tal cual; «De mi negocio» de Umbral lo pide con el usuario ligado)
    async function openMine(req, ab, id) {
        const t = training.isMine(req.user.clientId, isTest(req), id, req.user.sub);
        if (!t) return { status: 404, body: failBody(req, 'TRN_NOT_FOUND') };
        if (ab.canStart) {
            const out = training.mark(req.user.clientId, isTest(req), id, req.user.sub, 'start', todayOf(req));
            if (out && !out.error && !out.unchanged) {
                const mineName = (training.workers(req.user.clientId, isTest(req)).find((w) => w.userId === req.user.sub) || {}).name || req.user.name;
                logChange(req, tableOfArea(t.area), t.id, t.name, 'update', FIELD_KEYS.progress, STATUS_ES[out.beforeStatus] || '', STATUS_ES[out.status] || '', mineName);
            }
        }
        return materialOf(req, t);
    }
    app.post('/api/business/training/mine/:id/material', requireAuth, writeLimiter, async (req, res) => {
        const ab = gate(req, res, 'canMine'); if (!ab) return;
        const r = await openMine(req, ab, idOf(req.params.id));
        return res.status(r.status).json(r.body);
    });

    // ---- «Mis capacitaciones» ↔ UMBRAL (pieza 4, «De mi negocio»): el empleado liga SU cuenta con SU Umbral (App 2) con un código de un solo uso de 15 minutos ----
    // El negocio solo sabe que hay liga y desde cuándo; la persona de Umbral jamás se le enseña (ni su biblioteca, ni sus planes, ni sus certificados). Cada lado puede quitarla.
    const umbral = training.umbral;
    const umbralView = (req, ab) => { const l = umbral ? umbral.linkOfUser(req.user.sub) : null; return { linked: !!l, linkedAt: l ? l.linkedAt : null, canLink: !!ab.canUmbral, ttlMinutes: Math.round((umbral ? umbral.CODE_TTL_MS : 900000) / 60000) }; };
    app.get('/api/business/training/umbral', requireAuth, (req, res) => {
        const ab = gate(req, res, 'canMine'); if (!ab) return;
        noStore(res); res.json(umbralView(req, ab));
    });
    app.post('/api/business/training/umbral/code', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canMine'); if (!ab) return;
        if (!ab.canUmbral || !umbral) return fail(res, 'TRN_FORBIDDEN', 403);
        if (!training.mineFor(req.user.clientId, isTest(req), req.user.sub, todayOf(req), {}).person) return fail(res, 'TRN_NOT_PERSON', 409);
        const out = umbral.createCode(req.user.sub, req.user.clientId);
        if (out.error === 'ALREADY_LINKED') return fail(res, 'TRN_UMBRAL_LINKED', 409);
        if (out.error) return fail(res, 'TRN_UMBRAL_RATE', 429);
        logChange(req, T.mine, req.user.sub, 'Umbral', 'update', FIELD_KEYS.umbral, '', 'Código de un solo uso generado para ligar Umbral'); // el código NUNCA se anota
        noStore(res); res.status(201).json({ code: out.code, expiresAt: out.expiresAt, ...umbralView(req, ab) });
    });
    app.post('/api/business/training/umbral/unlink', requireAuth, writeLimiter, (req, res) => {
        const ab = gate(req, res, 'canMine'); if (!ab) return;
        if (!ab.canUmbral || !umbral) return fail(res, 'TRN_FORBIDDEN', 403);
        if (!umbral.unlinkByUser(req.user.sub)) return fail(res, 'TRN_UMBRAL_OFF', 404);
        logChange(req, T.mine, req.user.sub, 'Umbral', 'update', FIELD_KEYS.umbral, 'Ligado a Umbral', 'Liga quitada');
        noStore(res); res.json(umbralView(req, ab));
    });

    // El PUENTE hacia la App 2: «De mi negocio» le pide a ESTA misma lógica (las mismas reglas, los mismos permisos del árbol y el mismo historial) lo de un empleado ligado. u = { id, name, clientId, isClientAdmin, isTest }
    const employeeReq = (u, today, lang) => ({ user: { sub: u.id, name: u.name, clientId: u.clientId, isClientAdmin: !!u.isClientAdmin, isTestAccount: !!u.isTest }, query: { today, lang }, body: {}, headers: {}, bizOfflineNote: ' · desde Umbral' });
    const MINE_KEYS = ['id', 'name', 'description', 'area', 'material', 'dueDate', 'repeat', 'round', 'why', 'status', 'startedAt', 'doneAt'];
    function employeeMine(u, today, lang) {
        const req = employeeReq(u, today, lang); const ab = abilities(req);
        if (!ab.contracted || !ab.canMine) return { state: 'off' };
        const v = mineView(req, ab);
        if (v.person === null) return { state: 'notperson' };
        return { state: 'ok', canStart: !!ab.canStart, canFinish: !!ab.canFinish, today: v.today, items: v.items.map((i) => Object.fromEntries(MINE_KEYS.map((k) => [k, i[k]]))) };
    }
    function employeeMark(u, id, action, today, lang) {
        const req = employeeReq(u, today, lang); const ab = abilities(req);
        if (!ab.contracted || !ab.canMine || !WHO[action] || !ab[WHO[action][0]]) return { error: 'TRN_FORBIDDEN', status: 403 };
        const r = applyMark(req, ab, id, action);
        return r.error ? r : employeeMine(u, today, lang);
    }
    async function employeeMaterial(u, id, today, lang) {
        const req = employeeReq(u, today, lang); const ab = abilities(req);
        if (!ab.contracted || !ab.canMine) return { status: 403, body: failBody(req, 'TRN_FORBIDDEN') };
        return openMine(req, ab, id);
    }
    require('./trainingBridge').set({ mine: employeeMine, mark: employeeMark, material: employeeMaterial });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/business/training', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[capacitacion] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { DEPT, AREA, LEAF, T };
};
module.exports.DEPT = DEPT;
module.exports.AREA = AREA;
module.exports.LEAF = LEAF;
module.exports.T = T;
