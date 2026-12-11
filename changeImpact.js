'use strict';
// Modelo vivo · pieza 3 (Daniel, 2026-12-03, «Sí, sigue con la pieza 3»): la TABLA DE REGLAS DE CAMBIO y la VISTA PREVIA DE IMPACTO.
// Antes de aplicar un cambio que mueve piezas conectadas (desactivar un sitio, un centro de costos o un activo, eliminar un puesto, cambiar el Estatus RH de una persona)
// la pantalla enseña qué pasa: lo que se ajusta solo, a quién se avisa y qué NO deja hacerlo. La tabla (CHANGE_RULES) la define SGN y la compañía solo la ve.
// Regla de oro: cada renglón dice SOLO lo que el sistema ya hace (o ya exige) hoy; nada se promete que no esté programado. Por eso aquí no hay «una persona cambia de puesto»
// ni «un activo cambia de sitio»: hoy esos cambios no existen en el sistema (el puesto de una persona y el centro de un activo ya no se cambian una vez guardados).
//
// Un renglón de la tabla = un cambio. Cada uno apunta a EFECTOS (EFFECTS) por su clave: adjusts (se ajusta solo), notifies (avisa) y blocks (no deja si…). Un efecto solo sale
// en la vista previa si su `when(hechos)` se cumple; el texto de cada efecto vive en i18n (main.chgM_<clave> en la vista previa, main.chgG_<clave> en la tabla).

const CHANGE_RULES = [
    { key: 'siteDeactivate', ficha: 'site', adjusts: ['siteFreesQuota'], notifies: ['siteHistory'], blocks: ['siteActiveCenters'] },
    // 3c (Daniel, 2026-12-03, «Sí, hazla con las recomendaciones»): el centro de costos no tenía NINGUNA guardia al desactivarse; ahora no deja con activos o personas que siguen en la compañía (como el sitio con sus centros)
    { key: 'centerDeactivate', ficha: 'costCenter', adjusts: ['centerOperationsStop', 'centerLinksOrphans', 'centerSiteLoose', 'centerKeepsHistory', 'centerNoQuota'], notifies: ['centerHistory'], blocks: ['centerHasAssets', 'centerHasPeople'] },
    { key: 'positionDelete', ficha: 'position', adjusts: ['positionLosesAccess', 'positionLosesLinks'], notifies: ['positionHistory'], blocks: ['positionHasPeople', 'positionHasReports'] },
    { key: 'personStatus', ficha: 'person', adjusts: ['personLoginOff', 'personOperativeBlock'], notifies: ['personNeedsApproval', 'personNeedsActivate', 'personOpenWork', 'personNotice'], blocks: [] },
    { key: 'assetDeactivate', ficha: 'asset', adjusts: ['assetKeepsHistory', 'assetCodeKept'], notifies: ['assetNotice'], blocks: ['assetPlaced'] },
];

const NAMES_SHOWN = 6;
// «A, B, C» y, si hay más, la cuenta de los que faltan aparte (el texto la pone en su idioma).
function namesOf(list) {
    const items = (list || []).filter(Boolean);
    return { names: items.slice(0, NAMES_SHOWN).join(', '), more: Math.max(0, items.length - NAMES_SHOWN) };
}

// Cada efecto: when(hechos) = ¿aplica a este caso?; params(hechos) = lo que el texto necesita; href = pantalla donde se arregla (solo los que no dejan).
const EFFECTS = {
    // --- Sitio · se desactiva ---------------------------------------------------------------------------------------------
    siteActiveCenters: { when: (f) => f.activeCenters.length > 0, params: (f) => ({ n: f.activeCenters.length, ...namesOf(f.activeCenters) }), href: 'Business-CentrosCosto.html' },
    siteFreesQuota: { when: (f) => f.status === 'active' && f.sitesLimit > 0, params: (f) => ({ used: f.activeSites, limit: f.sitesLimit, after: Math.max(0, f.activeSites - 1) }) },
    siteHistory: { when: () => true, params: () => ({}) },
    // --- Centro de costos · se desactiva ----------------------------------------------------------------------------------
    centerHasAssets: { when: (f) => f.assets.length > 0, params: (f) => ({ n: f.assets.length, ...namesOf(f.assets) }), href: 'OpCentroDistAltaActivos.html' },
    centerHasPeople: { when: (f) => f.people.length > 0, params: (f) => ({ n: f.people.length, ...namesOf(f.people) }), href: 'OpRRHHMiRecursoHumano.html' },
    // sin ningún centro COMPLETO las pantallas de operación no guardan (requireCostCenter): si este es el único listo para operar, se paran hasta que haya otro
    centerOperationsStop: { when: (f) => f.status === 'active' && f.complete && f.completeLeft === 0, params: () => ({}) },
    // al quedar UN solo centro completo, lo capturado sin centro (almacenes, relaciones de códigos, Layout) se liga a ese (linkOrphansToFirstCostCenter)
    centerLinksOrphans: { when: (f) => f.status === 'active' && f.complete && f.completeLeft === 1 && f.orphans > 0, params: (f) => ({ n: f.orphans, to: f.linkTo }) },
    // un sitio activo sin ningún centro activo sale en el Modelo como «Sitio sin centro de costos» (regla siteNoCenter)
    centerSiteLoose: { when: (f) => f.siteLoose, params: (f) => ({ site: f.siteLabel }) },
    centerKeepsHistory: { when: (f) => f.status === 'active', params: (f) => ({ code: f.code }) },
    // el límite de centros del plan cuenta TAMBIÉN los inactivos (countCostCenters): desactivar no libera lugar
    centerNoQuota: { when: (f) => f.status === 'active' && f.limit > 0, params: (f) => ({ used: f.used, limit: f.limit }) },
    centerHistory: { when: () => true, params: () => ({}) },
    // --- Puesto · se elimina ----------------------------------------------------------------------------------------------
    positionHasPeople: { when: (f) => f.people.length > 0, params: (f) => ({ n: f.people.length, ...namesOf(f.people) }), href: 'OpRRHHMiRecursoHumano.html' },
    positionHasReports: { when: (f) => f.reports.length > 0, params: (f) => ({ n: f.reports.length, ...namesOf(f.reports) }) },
    positionLosesAccess: { when: (f) => f.grants > 0, params: (f) => ({ n: f.grants }) },
    positionLosesLinks: { when: (f) => f.altLinks > 0, params: (f) => ({ n: f.altLinks }) },
    positionHistory: { when: () => true, params: () => ({}) },
    // --- Persona · cambia su Estatus RH -----------------------------------------------------------------------------------
    personLoginOff: { when: (f) => !!f.to && f.to.effect === 'inactive' && f.hasUser && f.userActive, params: (f) => ({ status: f.to.name }) },
    personOperativeBlock: { when: (f) => !!f.to && f.to.effect === 'suspended', params: (f) => ({ status: f.to.name }) },
    // quien no es administrador y cambia un estatus que ya tenía no lo aplica: se manda a aprobación (checkAndLogFieldChanges, nivel «Editar»)
    personNeedsApproval: { when: (f) => f.needsApproval && !f.same, params: () => ({}) },
    personNeedsActivate: { when: (f) => !!f.to && f.to.effect === 'active' && f.hasUser && !f.userActive, params: (f) => ({ status: f.to.name }) },
    // Decisión 3 del Modelo vivo (Daniel, 2026-12-10): dar de baja o suspender a una persona NO se bloquea; solo se AVISA lo que esa persona deja abierto, con hechos que el sistema ya tiene:
    // planes de trabajo propios activos, renglones de planes activos que le tocan (responsable o ejecutor) sin terminar y actividades de equipo suyas sin terminar. Con un estatus que la deja operando no sale.
    personOpenWork: { when: (f) => !f.same && !!f.to && (f.to.effect === 'inactive' || f.to.effect === 'suspended') && !!f.openWork && f.openWork.total > 0, params: (f) => ({ plans: f.openWork.plans, items: f.openWork.items, activities: f.openWork.activities, names: namesOf(f.openWork.names).names, more: Math.max(0, f.openWork.total - Math.min(f.openWork.names.length, NAMES_SHOWN)) }) },
    personNotice: { when: (f) => f.noticeRecipients > 0, params: (f) => ({ n: f.noticeRecipients }) },
    // --- Activo · se desactiva --------------------------------------------------------------------------------------------
    assetPlaced: { when: (f) => !!f.placed, params: (f) => ({ code: f.code, where: f.placed }), href: 'OpCentroDistLayout.html' },
    assetKeepsHistory: { when: (f) => f.status === 'active', params: () => ({}) },
    assetCodeKept: { when: (f) => f.status === 'active', params: (f) => ({ code: f.code }) },
    assetNotice: { when: (f) => f.noticeRecipients > 0, params: (f) => ({ n: f.noticeRecipients }) },
};

function ruleOf(key) {
    return CHANGE_RULES.find((r) => r.key === key) || null;
}

// Lo que SGN cambió desde «Reglas de cambio» (Modelo vivo, decisión 2; ver changeRulesAdmin.js): { overrides: { [efecto]: { es, en, hidden } }, notes: { [regla]: [{ id, es, en, hidden }] } }.
// Sin config todo sale como siempre. Una línea oculta ya no sale, PERO un «No deja si…» nunca se oculta (lo hace cumplir el sistema, no el texto): aquí se ignora `hidden` en los bloqueos aunque la base lo diga.
const isHidden = (config, key, isBlock) => !isBlock && !!(config && config.overrides && config.overrides[key] && config.overrides[key].hidden);
// El texto propio de una línea (solo los idiomas que SGN escribió); sin texto propio, la pantalla usa el de i18n de siempre.
function ownText(config, key) {
    const o = config && config.overrides && config.overrides[key];
    if (!o) return null;
    const text = {};
    if (o.es) text.es = o.es;
    if (o.en) text.en = o.en;
    return Object.keys(text).length ? text : null;
}
// Las notas de SGN visibles de una regla: { id, text: { es, en? } }.
function visibleNotes(config, ruleKey) {
    return ((config && config.notes && config.notes[ruleKey]) || []).filter((n) => !n.hidden && n.es)
        .map((n) => ({ id: n.id, text: { es: n.es, ...(n.en ? { en: n.en } : {}) } }));
}

// De los hechos de un caso a los grupos de la vista previa: [{ key, params, href?, text? }] y las notas de SGN.
function describe(ruleKey, facts, config) {
    const rule = ruleOf(ruleKey);
    if (!rule) return null;
    const pick = (keys, isBlock) => keys
        .filter((k) => EFFECTS[k] && !isHidden(config, k, isBlock) && EFFECTS[k].when(facts))
        .map((k) => ({ key: k, params: EFFECTS[k].params(facts), ...(EFFECTS[k].href ? { href: EFFECTS[k].href } : {}), ...(ownText(config, k) ? { text: ownText(config, k) } : {}) }));
    const blocks = pick(rule.blocks, true);
    return { rule: rule.key, adjusts: pick(rule.adjusts, false), notifies: pick(rule.notifies, false), blocks, notes: visibleNotes(config, rule.key), canApply: blocks.length === 0 };
}

// La tabla para la pantalla del Modelo (solo lectura): por cada cambio, las claves de sus efectos (sin las líneas que SGN ocultó) y las notas de SGN.
function rulesTable(config) {
    return CHANGE_RULES.map((r) => ({
        key: r.key, ficha: r.ficha,
        adjusts: r.adjusts.filter((k) => !isHidden(config, k, false)), notifies: r.notifies.filter((k) => !isHidden(config, k, false)), blocks: [...r.blocks],
        notes: visibleNotes(config, r.key),
    }));
}

// --- Recolectar los hechos de cada caso (consultas de solo lectura; `d` es el módulo db.js) -------------------------------
const lane = (forTest) => (forTest ? 1 : 0);

function siteFacts(d, clientId, forTest, id) {
    const site = d.getSiteById(id, clientId, forTest);
    if (!site) return null;
    const centers = d.db.prepare("SELECT code, name FROM cost_centers WHERE client_id = ? AND is_test_data = ? AND site_code = ? AND status = 'active' ORDER BY code").all(clientId, lane(forTest), site.code || '');
    const client = d.getClientById(clientId);
    return {
        label: site.sucursal ? `${site.code} · ${site.sucursal}` : site.code, status: site.status,
        activeCenters: centers.map((c) => `${c.code}${c.name ? ` · ${c.name}` : ''}`),
        activeSites: d.countSites(clientId, forTest), sitesLimit: Number(client && client.sites_limit) || 0,
    };
}

// Lo que hoy cuelga de un centro de costos: activos y personas ACTIVOS ligados a él (lo mismo que cuenta el Modelo), su sitio, los centros listos para operar y el límite del plan.
function centerFacts(d, clientId, forTest, id) {
    const center = d.getCostCenterById(id, clientId, forTest);
    if (!center) return null;
    const fl = lane(forTest);
    const assets = d.db.prepare("SELECT code_letter AS letter, code_number AS num, custom_name AS customName, purchase_name AS purchaseName FROM fixed_assets WHERE client_id = ? AND is_test_data = ? AND cost_center_id = ? AND status = 'active' ORDER BY code_letter, code_number").all(clientId, fl, center.id)
        .map((a) => { const code = `${a.letter || ''}${String(a.num || 0).padStart(3, '0')}`; const name = a.customName || a.purchaseName || ''; return name ? `${code} · ${name}` : code; });
    // Personas que siguen en la compañía: su Estatus RH no es de baja (efecto «inactive», p. ej. Rescisión de contrato). La columna `status` vieja de hr_workers ya no se usa (queda 'active' siempre).
    const people = d.db.prepare("SELECT w.full_name AS name FROM hr_workers w LEFT JOIN hr_status_catalog s ON s.id = w.hr_status_id WHERE w.client_id = ? AND w.is_test_data = ? AND w.cost_center_id = ? AND COALESCE(s.operational_effect, 'active') <> 'inactive' ORDER BY w.full_name").all(clientId, fl, center.id).map((r) => r.name);
    const site = center.site_code ? d.getSiteByCode(clientId, forTest, center.site_code) : null;
    const othersInSite = site ? d.db.prepare("SELECT COUNT(*) AS n FROM cost_centers WHERE client_id = ? AND is_test_data = ? AND site_code = ? AND status = 'active' AND id <> ?").get(clientId, fl, site.code, center.id).n : 0;
    const completeIds = d.listCompleteCostCenterIds(clientId, forTest);
    const complete = completeIds.includes(center.id);
    const left = completeIds.filter((x) => x !== center.id);
    let orphans = 0; let linkTo = '';
    if (complete && left.length === 1) {
        const one = (sql, ...args) => d.db.prepare(sql).get(...args).n;
        orphans = one("SELECT COUNT(*) AS n FROM article_categories WHERE client_id = ? AND is_test_data = ? AND category_type = 'almacenes' AND (parent_id IS NULL OR parent_id = 0)", clientId, fl)
            + one('SELECT COUNT(*) AS n FROM code_relations WHERE client_id = ? AND is_test_data = ? AND cost_center_id IS NULL', clientId, fl)
            + (forTest ? 0 : one('SELECT COUNT(*) AS n FROM client_layouts WHERE client_id = ? AND cost_center_id = 0', clientId));
        const next = d.getCostCenterById(left[0], clientId, forTest);
        linkTo = next ? next.code : '';
    }
    const client = d.getClientById(clientId);
    return {
        label: center.name ? `${center.code} · ${center.name}` : center.code, code: center.code, status: center.status, same: center.status !== 'active',
        assets, people, complete, completeLeft: left.length, orphans, linkTo,
        siteLabel: site ? (site.sucursal ? `${site.code} · ${site.sucursal}` : site.code) : '', siteLoose: !!(site && site.status === 'active' && center.status === 'active' && othersInSite === 0),
        used: d.countCostCenters(clientId, forTest), limit: Number(client && client.cost_centers_limit) || 0,
    };
}

function positionFacts(d, clientId, forTest, id) {
    const position = d.getJobPositionById(id, clientId, forTest);
    if (!position) return null;
    const people = d.db.prepare('SELECT full_name AS name FROM hr_workers WHERE client_id = ? AND job_position_id = ? ORDER BY full_name').all(clientId, position.id).map((r) => r.name);
    const reports = d.db.prepare('SELECT name FROM job_positions WHERE client_id = ? AND reports_to_job_position_id = ? ORDER BY name').all(clientId, position.id).map((r) => r.name);
    const grants = d.db.prepare('SELECT COUNT(*) AS n FROM job_position_grants WHERE job_position_id = ?').get(position.id).n;
    const altLinks = d.db.prepare('SELECT COUNT(*) AS n FROM job_position_alt_supervisors WHERE job_position_id = ? OR alt_job_position_id = ?').get(position.id, position.id).n;
    return { label: position.name, people, reports, grants, altLinks };
}

function personFacts(d, clientId, forTest, id, toStatusId, actorUserId, actorIsAdmin) {
    const worker = d.getHrWorkerById(id, clientId, forTest);
    if (!worker) return null;
    const from = worker.hr_status_id ? d.getHrStatusCatalogById(worker.hr_status_id, clientId, forTest) : null;
    const to = toStatusId ? d.getHrStatusCatalogById(toStatusId, clientId, forTest) : null;
    const user = worker.user_id ? d.db.prepare('SELECT active FROM users WHERE id = ?').get(worker.user_id) : null;
    const effectOf = (s) => (s ? { name: s.name, effect: s.operational_effect } : null);
    const recipients = d.listColumnNotifyRecipientUserIds(clientId, 'mi-recurso-humano', 'colHrStatus', 'change', [actorUserId]);
    return {
        label: worker.full_name, from: effectOf(from), to: effectOf(to), toFound: !!to, same: !!(to && worker.hr_status_id === to.id),
        hasUser: !!user, userActive: !!(user && user.active), noticeRecipients: recipients.length, needsApproval: !actorIsAdmin && !!worker.hr_status_id,
        openWork: openWorkOf(d, clientId, forTest, worker.user_id),
    };
}

// Lo que una persona deja ABIERTO hoy (decisión 3 del Modelo vivo): solo hechos que el sistema ya guarda y que se ligan a su cuenta de usuario.
//  · planes de trabajo propios activos (work_plans.owner_user_id, status 'active');
//  · renglones de planes de trabajo activos donde es responsable o ejecutora y que no están hechos (solo los renglones hoja: un renglón con sub-renglones lo marca lo que cuelga de él);
//  · actividades de equipo activas con ella asignada y su parte sin terminar (team_activity_assignees.status distinto de 'done', como lo cuenta teamActivityState).
// Sin cuenta de usuario no hay nada ligado. Los nombres (planes y actividades) salen para el texto «Por ejemplo: …».
function openWorkOf(d, clientId, forTest, userId) {
    const empty = { plans: 0, items: 0, activities: 0, total: 0, names: [] };
    const uid = Number(userId) || 0;
    if (!uid) return empty;
    const plans = d.db.prepare("SELECT title FROM work_plans WHERE client_id = ? AND owner_user_id = ? AND status = 'active' ORDER BY title").all(clientId, uid).map((r) => r.title);
    const itemWhere = `FROM work_plan_items i JOIN work_plans p ON p.id = i.plan_id
        WHERE p.client_id = ? AND p.status = 'active' AND i.status <> 'done' AND (i.responsible_user_id = ? OR i.executor_user_id = ?)
        AND NOT EXISTS (SELECT 1 FROM work_plan_items c WHERE c.parent_id = i.id)`;
    const items = d.db.prepare(`SELECT COUNT(*) AS n ${itemWhere}`).get(clientId, uid, uid).n;
    const itemTitles = d.db.prepare(`SELECT i.title AS title ${itemWhere} ORDER BY p.id, i.id LIMIT ${NAMES_SHOWN}`).all(clientId, uid, uid).map((r) => r.title);
    const activities = d.db.prepare(`SELECT t.title AS title FROM team_activity_assignees a JOIN team_activities t ON t.id = a.activity_id
        WHERE t.client_id = ? AND t.is_test_data = ? AND t.status = 'active' AND a.user_id = ? AND a.status <> 'done' ORDER BY t.title`).all(clientId, lane(forTest), uid).map((r) => r.title);
    return { plans: plans.length, items, activities: activities.length, total: plans.length + items + activities.length, names: [...plans, ...itemTitles, ...activities] };
}

// El activo: lo que depende de server.js (dónde está dibujado en el Layout) lo pone quien llama en `placed`.
function assetFacts(d, clientId, forTest, id, code, placed, actorUserId) {
    const asset = d.getFixedAssetById(id, clientId, forTest);
    if (!asset) return null;
    const recipients = d.listColumnNotifyRecipientUserIds(clientId, 'alta-activos', 'colActEstatus', 'change', [actorUserId]);
    return { label: code, code, status: asset.status, placed: placed || '', noticeRecipients: recipients.length };
}

module.exports = { CHANGE_RULES, EFFECTS, describe, rulesTable, ruleOf, siteFacts, centerFacts, positionFacts, personFacts, assetFacts, namesOf, openWorkOf };
