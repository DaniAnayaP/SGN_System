// ---------------------------------------------------------------------------
// "Árbol de Permisos Maestro" — the GEIPSA-wide readiness status of every
// node in the ENTIRE system (every Departamento/Área/Apartado/Pantalla/
// Columna that could ever exist), independent of any one Giro de Negocio,
// Plan or client (see master_permission_status in db.js). Unlike Nuestros
// Sectores de Negocio / Nuestros Planes, there's exactly ONE of these trees
// -- no table of records, no per-row modal -- so the page body is just the
// tree itself, rendered directly, plus a Save button. Shell (sidebar, i18n,
// settings, logout) comes from Dashboard.js.
//
// A change here affects every Giro/Plan/client downstream at once, so
// "Guardar" never writes directly -- it opens a "pantalla alterna" summarizing
// exactly what's about to change (confirmed with the user), and only the
// PUT itself, once confirmed, shows the usual success/error toast.
// ---------------------------------------------------------------------------

const masterTreeContainer = document.getElementById('master-tree-container');
const masterTreeError = document.getElementById('master-tree-error');
const masterTreeSaveBtn = document.getElementById('master-tree-save');
const currencySelect = document.getElementById('master-currency-select');
const viewTreeBtn = document.getElementById('master-view-tree-btn');
const viewResumenBtn = document.getElementById('master-view-resumen-btn');
const masterTreeView = document.getElementById('master-tree-view');
const masterResumenView = document.getElementById('master-resumen-view');
const masterResumenGrid = document.getElementById('master-resumen-grid');

// Los controles de esta pantalla son accesos propios del catálogo (saas-master-permissions-tree > controles >
// a0..a12, ver SaasAdminCatalog.js): una cuenta solo usa los que tenga marcados y admin_saas (super admin)
// puede todos. El servidor lo vuelve a revisar en cada ruta (denyMasterPermissionsTreeControl en server.js).
const MASTER_PERMS_ITEM_ID = 'saas-master-permissions-tree';
const CONTROL_LEAF = {
    tabTree: 0, tabSummary: 1, save: 2, currency: 3, status: 4, platform: 5, costs: 6,
    classify: 7, colors: 8, reorder: 9, navigate: 10, history: 11, authorize: 12,
};
function canUse(control) {
    return Dashboard.hasSaasScreenGrant(MASTER_PERMS_ITEM_ID, `controles::a${CONTROL_LEAF[control]}`);
}
// Lo que se ve y se puede tocar según los accesos de la cuenta (la pantalla ya cargó sus accesos).
function applyControlAccess() {
    masterTreeSaveBtn.hidden = !canUse('save');
    currencySelect.disabled = !canUse('currency');
    viewTreeBtn.hidden = !canUse('tabTree');
    viewResumenBtn.hidden = !canUse('tabSummary');
}

// --- Columnas de GIROS (pieza G, Daniel 2026-12-09, «Sí a las recomendaciones») ------------------------------------------------------------------------------------
// Entre «Estatus» y «En Web» el árbol trae una columna por giro ACTIVO: ahí se marca de qué giro es cada acceso. La verdad sigue siendo sector_grants (la misma que el árbol «Accesos Globales»
// de cada giro y la que copia un Plan nuevo al crearse); los Planes ya creados y los clientes NO cambian al marcar aquí. Guardar manda primero el Estatus/orden/costos y después los giros
// (así el mínimo indispensable que entra solo se calcula con el Estatus que acaba de quedar). Editar las columnas pide poder guardar este árbol y también el permiso de «Accesos globales del giro».
const GIRO_SCREEN_ID = 'saas-business-sectors';
const giroToolbar = document.getElementById('master-giro-toolbar');
const giroViewSelect = document.getElementById('master-giro-view-select');
const giroUnassignedBtn = document.getElementById('master-giro-unassigned-btn');
const giroUnassignedCount = document.getElementById('master-giro-unassigned-count');
const giroCompareBtn = document.getElementById('master-giro-compare-btn');
const giroCollapseBtn = document.getElementById('master-giro-collapse-btn');
function canEditGiroColumns() {
    return canUse('save') && Dashboard.hasSaasScreenGrant(GIRO_SCREEN_ID, 'tabla::ta0');
}
// Los mensajes con `code` del servidor llegan en español fijo; aquí se ponen en el idioma de la interfaz (admin.giroErr<CÓDIGO>).
function giroErrorText(body, fallbackKey, status) {
    if (status === 403) return Dashboard.t('admin.giroColNoPermission');
    const code = body && body.code;
    if (code) {
        const key = `admin.giroErr${code}`;
        const text = Dashboard.t(key);
        if (text && text !== key) return text;
    }
    return Dashboard.t(fallbackKey || 'admin.giroColSaveError');
}
function giroToolbarRefresh() {
    if (!masterTree || !giroToolbar) return;
    const giros = masterTree.getGiroList();
    giroToolbar.hidden = !giros.length;
    if (!giros.length) return;
    const summary = masterTree.getGiroSummary() || { unassigned: 0, collapsed: false };
    const view = masterTree.getGiroView();
    giroUnassignedCount.textContent = String(summary.unassigned);
    giroUnassignedBtn.setAttribute('aria-pressed', view.unassigned ? 'true' : 'false');
    giroUnassignedBtn.classList.toggle('is-on', !!view.unassigned);
    giroUnassignedBtn.disabled = !summary.unassigned && !view.unassigned;
    giroCollapseBtn.setAttribute('aria-pressed', summary.collapsed ? 'true' : 'false');
    giroCollapseBtn.querySelector('span').textContent = Dashboard.t(summary.collapsed ? 'admin.giroColExpandBlock' : 'admin.giroColCollapseBlock');
    giroCollapseBtn.querySelector('i').className = `bx ${summary.collapsed ? 'bx-expand-horizontal' : 'bx-collapse-horizontal'}`;
    if (giroViewSelect.value !== String(view.onlyGiroId == null ? '' : view.onlyGiroId)) giroViewSelect.value = view.onlyGiroId == null ? '' : String(view.onlyGiroId);
}
function giroToolbarFill() {
    if (!masterTree) return;
    giroViewSelect.innerHTML = '';
    const all = document.createElement('option');
    all.value = '';
    all.textContent = Dashboard.t('admin.giroColViewAll');
    giroViewSelect.appendChild(all);
    masterTree.getGiroList().forEach((giro) => {
        const option = document.createElement('option');
        option.value = String(giro.id);
        option.textContent = giro.name;
        giroViewSelect.appendChild(option);
    });
    giroToolbarRefresh();
}
function setGiroViewFromToolbar(view) {
    if (!masterTree) return;
    masterTree.setGiroView(view, { expand: true });
    giroToolbarRefresh();
}
if (giroViewSelect) {
    giroViewSelect.addEventListener('change', () => {
        const value = giroViewSelect.value;
        setGiroViewFromToolbar({ onlyGiroId: value === '' ? null : Number(value), unassigned: false });
    });
    giroUnassignedBtn.addEventListener('click', () => {
        const view = masterTree ? masterTree.getGiroView() : { unassigned: false };
        setGiroViewFromToolbar({ onlyGiroId: null, unassigned: !view.unassigned });
    });
    giroCollapseBtn.addEventListener('click', () => {
        if (!masterTree) return;
        const summary = masterTree.getGiroSummary();
        masterTree.setGiroCollapsed(!(summary && summary.collapsed));
    });
    giroCompareBtn.addEventListener('click', () => {
        if (!masterTree || !window.GiroCompare) return;
        const view = masterTree.getGiroView();
        const list = masterTree.getGiroList();
        const first = view.onlyGiroId != null ? [view.onlyGiroId] : [];
        const rest = list.map((g) => g.id).filter((id) => !first.includes(id));
        window.GiroCompare.open({ giros: list, selectedIds: [...first, ...rest].slice(0, 2) });
    });
}
// Lo de giros que se va a guardar, tal como lo calcularía el servidor al guardar (sin guardar nada): por giro cuántos accesos entran, cuántos salen, lo que entra solo por «Relación de Accesos» y lo que no se pudo agregar.
async function previewGiroChanges() {
    const changed = masterTree.getGiroChanges();
    if (!changed.length) return [];
    const keys = masterTree.getGiroKeys();
    const res = await fetch('/api/admin/master-permission-giros', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ dryRun: true, giros: changed.map((g) => ({ id: g.id, keys: keys[g.id] || [] })) }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
        Dashboard.showToast(giroErrorText(body, 'admin.giroColSaveError', res.status), 'error');
        return null;
    }
    return body.giros || [];
}
// Guarda las columnas de giros (después de lo demás) y deja lo que el servidor de verdad dejó como «sin cambios».
async function saveGiroColumns() {
    const changed = masterTree.getGiroChanges();
    if (!changed.length) return;
    const keys = masterTree.getGiroKeys();
    const res = await fetch('/api/admin/master-permission-giros', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ giros: changed.map((g) => ({ id: g.id, keys: keys[g.id] || [] })) }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
        const error = new Error('giro save failed');
        error.giroMessage = giroErrorText(body, 'admin.giroColSaveError', res.status);
        throw error;
    }
    // las llaves ya guardadas de TODOS los giros (con lo que entró solo) pasan a ser el nuevo punto de partida
    // (el servidor devuelve solo los giros que se mandaron; los demás conservan lo que ya tenían)
    masterTree.setGiroBaseline({ ...keys, ...(body.keys || {}) });
    const combined = { autoEnabled: [], blocked: [] };
    (body.giros || []).forEach((g) => { combined.autoEnabled.push(...(g.autoEnabled || [])); combined.blocked.push(...(g.blocked || [])); });
    Dashboard.showMinimumAutoEnabledNotice(combined);
}

let masterTree = null;
// Snapshot from the last successful load/save -- the baseline
// describeChanges() diffs the tree's current in-memory state against.
let originalStatuses = [];
// Same idea, Departamento order (see getDepartmentOrder in
// PermissionTree.js / master_permission_order in db.js) -- a separate
// table from statuses, saved together on the same Guardar click.
let originalDepartmentOrder = [];
// Same idea one level down -- each department's own Área order, keyed by
// sectionId (see getAreaOrders in PermissionTree.js).
let originalAreaOrders = {};
// One level deeper still -- each área's own Apartado order, keyed by
// "sectionId::areaId" (see getApartadoOrders in PermissionTree.js).
let originalApartadoOrders = {};
// One level deeper still -- each apartado's own Pantalla order, keyed by
// "sectionId::areaId::apartadoId" (see getPantallaOrders in
// PermissionTree.js).
let originalPantallaOrders = {};
// One level deeper still -- each pantalla's own Columna order, PER
// Clasificación, keyed by "sectionId::areaId::apartadoId::pantallaId::
// classId" (see getColumnOrders in PermissionTree.js).
let originalColumnOrders = {};
// Árbol Maestro's own suggested/base cost per node (see getCosts in
// PermissionTree.js / master_permission_cost in db.js) -- a separate
// table from statuses/order, saved together on the same Guardar click.
let originalCosts = [];
// Currency the tree's $ Web/$ App values are CURRENTLY denominated in, and
// the last exchange rate GEIPSA used to get there (see master_cost_settings
// in db.js) -- suggested back the next time someone switches currency.
let currentCurrency = 'MXN';
let lastExchangeRate = 1;

function statusRowKey(row) {
    return `${row.sectionId}::${row.itemId || ''}::${row.submenuId || ''}`;
}
const DEFAULT_ROW = { status: 'habilitado', webEnabled: true, appEnabled: false };

// Every node the tree currently reports as non-default, compared against
// the snapshot from the last load/save -- a node missing from one side is
// treated as fully default there, same convention the tree/server already
// use to keep the override table small.
function describeChanges() {
    const before = new Map(originalStatuses.map((r) => [statusRowKey(r), r]));
    const after = masterTree.getStatuses();
    const afterMap = new Map(after.map((r) => [statusRowKey(r), r]));
    const changes = [];
    new Set([...before.keys(), ...afterMap.keys()]).forEach((key) => {
        const b = before.get(key) || DEFAULT_ROW;
        const a = afterMap.get(key) || DEFAULT_ROW;
        if (b.status === a.status && b.webEnabled === a.webEnabled && b.appEnabled === a.appEnabled) return;
        const sample = afterMap.get(key) || before.get(key);
        const label = masterTree.getStatusLabel(sample.sectionId, sample.itemId, sample.submenuId) || key;
        changes.push({ label, before: b, after: a });
    });
    return changes;
}

function orderArraysDiffer(before, after) {
    return before.length !== after.length || before.some((id, i) => id !== after[i]);
}

function departmentOrderChanged() {
    if (!masterTree) return false;
    return orderArraysDiffer(originalDepartmentOrder, masterTree.getDepartmentOrder());
}

// One { label, line } entry per order that actually changed since the last
// load/save -- Departamento (if it moved) plus one entry per department
// whose OWN Área order moved. getStatusLabel resolves any node key back to
// its i18n-translated label (see statusRow's statusLabelMap); a depth-0
// key (sectionId, null, null) names a Departamento, a depth-1 key
// (sectionId, areaId, null) names one of its Áreas -- no separate lookup
// needed for either.
function collectOrderChanges() {
    if (!masterTree) return [];
    const items = [];
    if (departmentOrderChanged()) {
        const names = masterTree.getDepartmentOrder().map((id) => masterTree.getStatusLabel(id, null, null) || id);
        items.push({
            label: Dashboard.t('admin.masterTreeOrderLabel'),
            line: Dashboard.t('admin.masterTreeOrderChangeLine', { order: names.join(' → ') }),
        });
    }
    const afterAreaOrders = masterTree.getAreaOrders();
    Object.keys(afterAreaOrders).forEach((sectionId) => {
        const before = originalAreaOrders[sectionId] || [];
        const after = afterAreaOrders[sectionId];
        if (!orderArraysDiffer(before, after)) return;
        const deptName = masterTree.getStatusLabel(sectionId, null, null) || sectionId;
        const names = after.map((id) => masterTree.getStatusLabel(sectionId, id, null) || id);
        items.push({
            label: Dashboard.t('admin.masterTreeAreaOrderLabel', { department: deptName }),
            line: Dashboard.t('admin.masterTreeOrderChangeLine', { order: names.join(' → ') }),
        });
    });
    const afterApartadoOrders = masterTree.getApartadoOrders();
    Object.keys(afterApartadoOrders).forEach((compoundKey) => {
        const before = originalApartadoOrders[compoundKey] || [];
        const after = afterApartadoOrders[compoundKey];
        if (!orderArraysDiffer(before, after)) return;
        const [sectionId, areaId] = compoundKey.split('::');
        const areaName = masterTree.getStatusLabel(sectionId, areaId, null) || areaId;
        const names = after.map((id) => masterTree.getStatusLabel(sectionId, areaId, id) || id);
        items.push({
            label: Dashboard.t('admin.masterTreeApartadoOrderLabel', { area: areaName }),
            line: Dashboard.t('admin.masterTreeOrderChangeLine', { order: names.join(' → ') }),
        });
    });
    const afterPantallaOrders = masterTree.getPantallaOrders();
    Object.keys(afterPantallaOrders).forEach((compoundKey) => {
        const before = originalPantallaOrders[compoundKey] || [];
        const after = afterPantallaOrders[compoundKey];
        if (!orderArraysDiffer(before, after)) return;
        const [sectionId, areaId, apartadoId] = compoundKey.split('::');
        const apartadoName = masterTree.getStatusLabel(sectionId, areaId, apartadoId) || apartadoId;
        const names = after.map((id) => masterTree.getStatusLabel(sectionId, areaId, `${apartadoId}/${id}`) || id);
        items.push({
            label: Dashboard.t('admin.masterTreePantallaOrderLabel', { apartado: apartadoName }),
            line: Dashboard.t('admin.masterTreeOrderChangeLine', { order: names.join(' → ') }),
        });
    });
    const afterColumnOrders = masterTree.getColumnOrders();
    Object.keys(afterColumnOrders).forEach((compoundKey) => {
        const before = originalColumnOrders[compoundKey] || [];
        const after = afterColumnOrders[compoundKey];
        if (!orderArraysDiffer(before, after)) return;
        const [sectionId, areaId, apartadoId, pantallaId, classId] = compoundKey.split('::');
        const classBase = `${apartadoId}/${pantallaId}/${classId}`;
        const className = masterTree.getStatusLabel(sectionId, areaId, classBase) || classId;
        const names = after.map((id) => masterTree.getStatusLabel(sectionId, areaId, `${classBase}/${id}`) || id);
        items.push({
            label: Dashboard.t('admin.masterTreeColumnOrderLabel', { classification: className }),
            line: Dashboard.t('admin.masterTreeOrderChangeLine', { order: names.join(' → ') }),
        });
    });
    return items;
}

// Same { label, line } shape as collectOrderChanges above, for $ Web/$ App
// (see getCosts in PermissionTree.js). getStatusLabel resolves any node key
// back to its i18n-translated label, same as every other cost-change
// summary on this screen.
function collectCostChanges() {
    if (!masterTree) return [];
    const before = new Map(originalCosts.map((r) => [statusRowKey(r), r]));
    const after = masterTree.getCosts();
    const afterMap = new Map(after.map((r) => [statusRowKey(r), r]));
    const items = [];
    new Set([...before.keys(), ...afterMap.keys()]).forEach((key) => {
        const b = before.get(key) || { web: 0, app: 0 };
        const a = afterMap.get(key) || { web: 0, app: 0 };
        if (b.web === a.web && b.app === a.app) return;
        const sample = afterMap.get(key) || before.get(key);
        const label = masterTree.getStatusLabel(sample.sectionId, sample.itemId, sample.submenuId) || key;
        const lines = [];
        if (b.web !== a.web) lines.push(`${Dashboard.t('admin.masterTreeColCostWeb')}: $${b.web.toFixed(2)} → $${a.web.toFixed(2)}`);
        if (b.app !== a.app) lines.push(`${Dashboard.t('admin.masterTreeColCostApp')}: $${b.app.toFixed(2)} → $${a.app.toFixed(2)}`);
        items.push({ label: Dashboard.t('admin.masterTreeCostChangeLabel', { node: label }), line: lines.join(' · ') });
    });
    return items;
}

// --- Resumen (read-only, grouped by Estatus) -- same idea as Giro de
// Negocio's own Resumen/Árbol toggle (Admin-BusinessSectors.js), but for
// the WHOLE system's catalog instead of one Giro's accesses, and with a
// per-status breakdown instead of just a count (the full catalog is much
// bigger than any one Giro's, so a bare count alone isn't enough to audit
// it). Built entirely from PermissionTree.js's already-exposed getters --
// no new tree-side API needed: getDepartmentOrder/getAreaOrders/
// getApartadoOrders/getPantallaOrders together already walk every real
// node menu.json defines, and getStatusLabel resolves any of them back to
// its human name. ------------------------------------------------------
const STATUS_GROUP_ORDER = ['construccion', 'mejoras', 'inhabilitado', 'habilitado'];

// Each status group is a small forest (one root per Departamento that has
// at least one matching node under it) instead of a flat list -- a node's
// own ancestors (which may well sit in a DIFFERENT status themselves)
// exist here purely as shared grouping structure, deduplicated by label at
// each level, so e.g. 900 Departamento/Área/Apartado/Pantalla nodes that
// are all "Habilitado" collapse into one real tree instead of 900 lines
// each repeating their own full breadcrumb (confirmed with the user after
// seeing the flat version live -- it got noisy fast).
function insertResumenPath(children, path) {
    const [head, ...rest] = path;
    let node = children.find((n) => n.label === head);
    if (!node) {
        // isMatch: whether THIS node itself is the thing that has this
        // status, as opposed to just being an ancestor another match
        // needed for structure -- a node can be both (e.g. a whole Área
        // marked this status while one of its own Pantallas is ALSO
        // independently marked it), so this can't just be "has no
        // children" -- see countResumenLeaves/buildResumenNode below.
        node = { label: head, children: [], isMatch: false };
        children.push(node);
    }
    if (rest.length) insertResumenPath(node.children, rest);
    else node.isMatch = true;
}

function buildResumenGroups() {
    const groups = { habilitado: [], inhabilitado: [], construccion: [], mejoras: [] };
    if (!masterTree) return groups;
    const statusByKey = new Map(masterTree.getStatuses().map((r) => [statusRowKey(r), r.status]));
    const areaOrders = masterTree.getAreaOrders();
    const apartadoOrders = masterTree.getApartadoOrders();
    const pantallaOrders = masterTree.getPantallaOrders();
    const push = (sectionId, itemId, submenuId, path) => {
        const status = statusByKey.get(`${sectionId}::${itemId || ''}::${submenuId || ''}`) || 'habilitado';
        insertResumenPath(groups[status] || groups.habilitado, path);
    };
    // 'main' ("General") and its own Inicio/Panel/Tablero items are
    // excluded from getDepartmentOrder (never reorderable, never a real
    // Área) -- but 'main' still has its own status like any other node, so
    // it needs its own separate push here or it never appears in ANY
    // Resumen card no matter what its actual status is (confirmed live: an
    // Inhabilitado "General" still showed 0 across every card).
    const mainLabel = masterTree.getNodeLabel('main', null, null) || 'main';
    push('main', null, null, [mainLabel]);
    masterTree.getGeneralItemIds().forEach((itemId) => {
        const itemLabel = masterTree.getNodeLabel('main', itemId, null) || itemId;
        push('main', itemId, null, [mainLabel, itemLabel]);
    });
    masterTree.getDepartmentOrder().forEach((sectionId) => {
        const deptLabel = masterTree.getNodeLabel(sectionId, null, null) || sectionId;
        push(sectionId, null, null, [deptLabel]);
        (areaOrders[sectionId] || []).forEach((areaId) => {
            const areaLabel = masterTree.getNodeLabel(sectionId, areaId, null) || areaId;
            push(sectionId, areaId, null, [deptLabel, areaLabel]);
            (apartadoOrders[`${sectionId}::${areaId}`] || []).forEach((apartadoId) => {
                const apartadoLabel = masterTree.getNodeLabel(sectionId, areaId, apartadoId) || apartadoId;
                push(sectionId, areaId, apartadoId, [deptLabel, areaLabel, apartadoLabel]);
                (pantallaOrders[`${sectionId}::${areaId}::${apartadoId}`] || []).forEach((pantallaId) => {
                    const pantallaLabel = masterTree.getNodeLabel(sectionId, areaId, `${apartadoId}/${pantallaId}`) || pantallaId;
                    push(sectionId, areaId, `${apartadoId}/${pantallaId}`, [deptLabel, areaLabel, apartadoLabel, pantallaLabel]);
                    // One level deeper still -- a Pantalla's own Columnas,
                    // each of which can carry its own status override too
                    // (confirmed live: without this, a Pantalla could
                    // never expand any further in Resumen).
                    masterTree.getColumnEntries(sectionId, areaId, apartadoId, pantallaId).forEach((col) => {
                        push(sectionId, areaId, col.submenuId, [deptLabel, areaLabel, apartadoLabel, pantallaLabel, col.label]);
                    });
                    // "Tabla X", each Clasificación (e.g. "Control
                    // Interno"), "Iconos Personalización" and each Ícono now
                    // all carry their own independent Estatus too -- same
                    // "otherwise invisible in Resumen" reasoning as the
                    // Columna push above. Kept as flat siblings of the
                    // Columnas above (not nested under each other) rather
                    // than reshaping every leaf's own path.
                    const tableEntry = masterTree.getTableEntry(sectionId, areaId, apartadoId, pantallaId);
                    if (tableEntry) push(sectionId, areaId, tableEntry.submenuId, [deptLabel, areaLabel, apartadoLabel, pantallaLabel, tableEntry.label]);
                    masterTree.getClassificationEntries(sectionId, areaId, apartadoId, pantallaId).forEach((cls) => {
                        push(sectionId, areaId, cls.submenuId, [deptLabel, areaLabel, apartadoLabel, pantallaLabel, cls.label]);
                    });
                    const iconsGroupEntry = masterTree.getIconsGroupEntry(sectionId, areaId, apartadoId, pantallaId);
                    if (iconsGroupEntry) push(sectionId, areaId, iconsGroupEntry.submenuId, [deptLabel, areaLabel, apartadoLabel, pantallaLabel, iconsGroupEntry.label]);
                    masterTree.getIconEntries(sectionId, areaId, apartadoId, pantallaId).forEach((icon) => {
                        push(sectionId, areaId, icon.submenuId, [deptLabel, areaLabel, apartadoLabel, pantallaLabel, icon.label]);
                    });
                });
            });
        });
    });
    return groups;
}

function countResumenLeaves(node) {
    const own = node.isMatch ? 1 : 0;
    return own + node.children.reduce((sum, child) => sum + countResumenLeaves(child), 0);
}

// One collapsible row per node, same all-collapsed-by-default convention
// as the Árbol itself (see renderStatusTree's own comment on that) --
// nothing here remembers what was open once Resumen closes.
function buildResumenNode(node, depth) {
    const wrap = document.createElement('div');
    wrap.className = 'mini-node';
    const row = document.createElement('div');
    row.className = 'mini-row';
    row.dataset.depth = String(depth);
    const hasChildren = node.children.length > 0;
    if (hasChildren) {
        row.classList.add('has-children');
        row.dataset.helpKey = 'saasArbol_resumenRow';
        const toggle = document.createElement('span');
        toggle.className = 'mini-toggle';
        toggle.textContent = '▶';
        toggle.setAttribute('aria-hidden', 'true');
        row.appendChild(toggle);
    } else {
        const spacer = document.createElement('span');
        spacer.className = 'mini-toggle-spacer';
        row.appendChild(spacer);
    }
    const label = document.createElement('span');
    label.className = 'mini-label';
    label.textContent = node.label;
    row.appendChild(label);
    if (node.isMatch && hasChildren) {
        // This node is a match in its own right, not just a path an actual
        // match sits under -- flag it, since otherwise it'd silently read
        // as pure grouping structure once it also has children.
        const selfMatch = document.createElement('span');
        selfMatch.className = 'mini-self-match';
        selfMatch.textContent = '●';
        selfMatch.setAttribute('aria-hidden', 'true');
        row.appendChild(selfMatch);
    }
    if (hasChildren) {
        // Sum of the CHILDREN's own counts only -- never node's own isMatch
        // (countResumenLeaves would include it) -- this badge promises "this
        // many rows appear once you expand", so it has to match exactly what
        // expanding actually reveals. The node's own match (if any) already
        // has its own visible signal right here on this same row (the dot
        // above), it doesn't need to also inflate the count of what's below.
        const childrenCount = node.children.reduce((sum, child) => sum + countResumenLeaves(child), 0);
        const count = document.createElement('span');
        count.className = 'mini-count';
        count.textContent = String(childrenCount);
        row.appendChild(count);
        row.addEventListener('click', () => wrap.classList.toggle('open'));
    }
    wrap.appendChild(row);
    if (hasChildren) {
        const childrenWrap = document.createElement('div');
        childrenWrap.className = 'mini-children';
        node.children.forEach((child) => childrenWrap.appendChild(buildResumenNode(child, depth + 1)));
        wrap.appendChild(childrenWrap);
    }
    return wrap;
}

// Re-built fresh every time the Resumen tab is opened (not cached) -- it
// reflects whatever's currently in the tree, including edits made on the
// Árbol tab that haven't been saved yet, same live-state convention as
// describeChanges()/collectOrderChanges() above.
function renderResumen() {
    masterResumenGrid.innerHTML = '';
    const groups = buildResumenGroups();
    STATUS_GROUP_ORDER.forEach((key) => {
        const roots = groups[key];
        const totalCount = roots.reduce((sum, root) => sum + countResumenLeaves(root), 0);
        const card = document.createElement('div');
        card.className = `status-card status-card-${key.slice(0, 3)}`;
        // Habilitado is the default status almost everything sits in, so
        // it starts collapsed (its own list is the longest, by far, and
        // rarely what an admin opens Resumen to check) -- the other 3
        // start expanded since those are exactly what's worth auditing.
        if (key !== 'habilitado') card.classList.add('expanded');
        const head = document.createElement('button');
        head.type = 'button';
        head.className = 'status-card-head';
        head.dataset.helpKey = 'saasArbol_resumenCard';
        const dot = document.createElement('span');
        dot.className = 'status-dot';
        const name = document.createElement('span');
        name.className = 'status-card-name';
        name.textContent = statusLabel(key);
        const count = document.createElement('span');
        count.className = 'status-card-count';
        count.textContent = String(totalCount);
        const chev = document.createElement('span');
        chev.className = 'status-card-chev';
        chev.textContent = '▶';
        chev.setAttribute('aria-hidden', 'true');
        head.append(dot, name, count, chev);
        head.addEventListener('click', () => card.classList.toggle('expanded'));
        card.appendChild(head);
        const list = document.createElement('div');
        list.className = 'status-card-list';
        if (!roots.length) {
            const empty = document.createElement('p');
            empty.className = 'admin-hint';
            empty.textContent = Dashboard.t('admin.masterResumenGroupEmpty');
            list.appendChild(empty);
        } else {
            roots.forEach((root) => list.appendChild(buildResumenNode(root, 0)));
        }
        card.appendChild(list);
        masterResumenGrid.appendChild(card);
    });
}

function showTreeView() {
    viewTreeBtn.classList.add('active');
    viewTreeBtn.setAttribute('aria-selected', 'true');
    viewResumenBtn.classList.remove('active');
    viewResumenBtn.setAttribute('aria-selected', 'false');
    masterTreeView.hidden = false;
    masterResumenView.hidden = true;
}
function showResumenView() {
    viewResumenBtn.classList.add('active');
    viewResumenBtn.setAttribute('aria-selected', 'true');
    viewTreeBtn.classList.remove('active');
    viewTreeBtn.setAttribute('aria-selected', 'false');
    masterResumenView.hidden = false;
    masterTreeView.hidden = true;
    renderResumen();
}
viewTreeBtn.addEventListener('click', showTreeView);
viewResumenBtn.addEventListener('click', showResumenView);

function statusLabel(status) {
    return Dashboard.t(`admin.masterTreeStatus${status.charAt(0).toUpperCase()}${status.slice(1)}`);
}
function boolLabel(value) {
    return Dashboard.t(value ? 'admin.masterTreeOn' : 'admin.masterTreeOff');
}

// One line per changed field, skipping whichever of the 3 didn't move --
// most edits only touch one of them, and showing all 3 every time would
// bury the actual change in noise.
function describeChangeLines(change) {
    const lines = [];
    if (change.before.status !== change.after.status) {
        lines.push(`${Dashboard.t('admin.masterTreeChangeStatus')}: ${statusLabel(change.before.status)} → ${statusLabel(change.after.status)}`);
    }
    if (change.before.webEnabled !== change.after.webEnabled) {
        lines.push(`${Dashboard.t('admin.masterTreePlatformWeb')}: ${boolLabel(change.before.webEnabled)} → ${boolLabel(change.after.webEnabled)}`);
    }
    if (change.before.appEnabled !== change.after.appEnabled) {
        lines.push(`${Dashboard.t('admin.masterTreePlatformApp')}: ${boolLabel(change.before.appEnabled)} → ${boolLabel(change.after.appEnabled)}`);
    }
    return lines;
}

// "Pantalla alterna" -- confirmed with the user: a change here affects
// every Giro/Plan/client downstream, so it never saves directly from the
// tree's own Guardar button. Built fresh each time (not static markup)
// since its content is entirely the diff computed above.
// giroPreview (pieza G): lo que el servidor dice que pasaría con cada giro cuyas columnas cambiaron ([] si no cambió ninguna).
function openConfirmModal(changes, orderChanges, onConfirm, giroPreview = []) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const panel = document.createElement('div');
    panel.className = 'modal-panel';
    panel.style.maxWidth = '38rem';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.innerHTML = `
        <h3>${Dashboard.t('admin.masterTreeConfirmTitle')}</h3>
        <p class="admin-hint">${Dashboard.t('admin.masterTreeConfirmHint')}</p>
        <div class="master-tree-confirm-list"></div>
        <div class="admin-form-actions">
            <button type="button" class="btn" id="master-tree-confirm-save">${Dashboard.t('admin.save')}</button>
            <button type="button" class="btn btn-secondary" id="master-tree-confirm-cancel">${Dashboard.t('admin.cancel')}</button>
        </div>
    `;
    const list = panel.querySelector('.master-tree-confirm-list');
    changes.forEach((change) => {
        const row = document.createElement('div');
        row.className = 'master-tree-confirm-row';
        const nameEl = document.createElement('div');
        nameEl.className = 'master-tree-confirm-name';
        // change.label comes from menu.json's own labelKeys (t()-resolved),
        // never free text someone typed -- textContent is just the
        // established convention here regardless.
        nameEl.textContent = change.label;
        row.appendChild(nameEl);
        describeChangeLines(change).forEach((line) => {
            const lineEl = document.createElement('div');
            lineEl.className = 'master-tree-confirm-line';
            lineEl.textContent = line;
            row.appendChild(lineEl);
        });
        list.appendChild(row);
    });
    orderChanges.forEach((change) => {
        const row = document.createElement('div');
        row.className = 'master-tree-confirm-row';
        const nameEl = document.createElement('div');
        nameEl.className = 'master-tree-confirm-name';
        nameEl.textContent = change.label;
        row.appendChild(nameEl);
        const lineEl = document.createElement('div');
        lineEl.className = 'master-tree-confirm-line';
        lineEl.textContent = change.line;
        row.appendChild(lineEl);
        list.appendChild(row);
    });
    // Columnas de giros (pieza G): cuántos giros cambian y, de cada uno, lo que entra, lo que sale, lo que entra solo por «Relación de Accesos» y lo que no se pudo agregar.
    if (giroPreview.length) {
        const head = document.createElement('div');
        head.className = 'master-tree-confirm-row master-tree-confirm-giro-head';
        const headName = document.createElement('div');
        headName.className = 'master-tree-confirm-name';
        headName.textContent = Dashboard.t('admin.giroConfirmHead', { count: String(giroPreview.length) });
        head.appendChild(headName);
        const headNote = document.createElement('div');
        headNote.className = 'master-tree-confirm-line';
        headNote.textContent = Dashboard.t('admin.giroConfirmPlansNote');
        head.appendChild(headNote);
        list.appendChild(head);
        const brief = (names) => `${names.slice(0, 4).join(', ')}${names.length > 4 ? ` +${names.length - 4}` : ''}`;
        const related = (entries) => [...new Set((entries || []).map((p) => p.related).filter(Boolean))];
        giroPreview.forEach((giro) => {
            const row = document.createElement('div');
            row.className = 'master-tree-confirm-row';
            const nameEl = document.createElement('div');
            nameEl.className = 'master-tree-confirm-name';
            nameEl.textContent = Dashboard.t('admin.giroConfirmGiroName', { giro: giro.name });
            row.appendChild(nameEl);
            const addLine = (text, cls) => {
                const lineEl = document.createElement('div');
                lineEl.className = `master-tree-confirm-line${cls ? ` ${cls}` : ''}`;
                lineEl.textContent = text;
                row.appendChild(lineEl);
            };
            const own = Math.max(0, giro.added - giro.addedByRules);
            if (own) addLine(Dashboard.t('admin.giroConfirmAdded', { count: String(own) }));
            if (giro.addedByRules) {
                const names = related(giro.autoEnabled);
                addLine(Dashboard.t('admin.giroConfirmAuto', { count: String(giro.addedByRules), list: names.length ? brief(names) : '—' }), 'master-tree-confirm-line-auto');
            }
            if (giro.removed) addLine(Dashboard.t('admin.giroConfirmRemoved', { count: String(giro.removed) }));
            const blockedNames = related(giro.blocked);
            if (blockedNames.length) addLine(Dashboard.t('admin.giroConfirmBlocked', { count: String(blockedNames.length), list: brief(blockedNames) }), 'master-tree-confirm-line-warn');
            list.appendChild(row);
        });
    }
    document.body.appendChild(overlay);
    overlay.appendChild(panel);
    function close() { overlay.remove(); }
    panel.querySelector('#master-tree-confirm-cancel').addEventListener('click', close);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    panel.querySelector('#master-tree-confirm-save').addEventListener('click', async () => {
        close();
        await onConfirm();
    });
}

async function loadMasterTree() {
    masterTreeError.hidden = true;
    masterTreeContainer.innerHTML = '';
    try {
        const [statusRes, orderRes, costRes, classificationsRes, girosRes] = await Promise.all([
            fetch('/api/admin/master-permission-status', { credentials: 'include' }),
            fetch('/api/admin/master-permission-order', { credentials: 'include' }),
            fetch('/api/admin/master-permission-costs', { credentials: 'include' }),
            fetch('/api/admin/master-permission-classifications', { credentials: 'include' }),
            // Las columnas de giros: si esta lectura falla (o no hay giros activos) el árbol sale como siempre, sin ese bloque.
            fetch('/api/admin/master-permission-giros', { credentials: 'include', cache: 'no-store' }).catch(() => null),
        ]);
        if (!statusRes.ok || !orderRes.ok || !costRes.ok || !classificationsRes.ok) throw new Error('load failed');
        const [statusData, orderData, costData, classificationsData] = await Promise.all([
            statusRes.json(), orderRes.json(), costRes.json(), classificationsRes.json(),
        ]);
        let giroData = null;
        if (girosRes && girosRes.ok) {
            try { giroData = await girosRes.json(); } catch { giroData = null; }
        }
        const giroColumns = giroData && Array.isArray(giroData.giros) && giroData.giros.length
            ? {
                giros: giroData.giros,
                keys: giroData.keys || {},
                editable: canEditGiroColumns(),
                // el bloque plegado se recuerda por persona (en este navegador)
                storageKey: `sgn.masterTree.giroBlockCollapsed:${Dashboard.userStorageId}`,
                onChange: giroToolbarRefresh,
            }
            : null;
        originalStatuses = statusData.statuses || [];
        currentCurrency = costData.currency || 'MXN';
        lastExchangeRate = costData.lastExchangeRate || 1;
        currencySelect.value = currentCurrency;
        masterTree = window.PermissionTree.create(masterTreeContainer, {
            statusMode: true,
            platformStyle: 'markers', // «En Web» y «En App» como círculos (tocar un nivel selecciona todo lo anidado); los otros árboles siguen igual hasta que se les pase esta opción
            statusNested: true, // el Estatus también anidado (tocar un nivel cambia lo de adentro; «Mixto» si lo de adentro es distinto); sin la columna «Aplicar a anidados»
            controlGrants: {
                status: canUse('status'), platform: canUse('platform'), costs: canUse('costs'), classify: canUse('classify'),
                colors: canUse('colors'), reorder: canUse('reorder'), navigate: canUse('navigate'), history: canUse('history'),
            },
            onColorRequested: notifyColorRequested,
            describeColorId,
            departmentOrder: orderData.departmentOrder || [],
            areaOrder: orderData.areaOrders || {},
            apartadoOrder: orderData.apartadoOrders || {},
            pantallaOrder: orderData.pantallaOrders || {},
            columnOrder: orderData.columnOrders || {},
            costCurrency: currentCurrency,
            giroColumns, // Pieza G: una columna por giro activo entre Estatus y «En Web» (null = sin bloque)
        });
        await masterTree.init(originalStatuses, costData.costs || [], classificationsData.overrides || []);
        giroToolbarFill();
        // The baseline is what the tree actually ends up SHOWING, not the
        // raw (possibly empty) server response -- when nothing has ever
        // been saved, the tree still renders menu.json's own natural order,
        // and that's what "unchanged" has to mean. Comparing against the
        // raw empty response instead would falsely flag every department/
        // área/apartado as "reordered" the very first time anyone hits
        // Guardar, purely because the snapshot started empty while the
        // tree was never empty -- confirmed live before this fix.
        originalDepartmentOrder = masterTree.getDepartmentOrder();
        originalAreaOrders = masterTree.getAreaOrders();
        originalApartadoOrders = masterTree.getApartadoOrders();
        originalPantallaOrders = masterTree.getPantallaOrders();
        originalColumnOrders = masterTree.getColumnOrders();
        originalCosts = masterTree.getCosts();
    } catch {
        masterTreeError.textContent = Dashboard.t('admin.loadError');
        masterTreeError.hidden = false;
    }
}

async function saveMasterTree() {
    masterTreeSaveBtn.disabled = true;
    try {
        const [statusRes, orderRes, costRes] = await Promise.all([
            fetch('/api/admin/master-permission-status', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ statuses: masterTree.getStatuses() }),
            }),
            // El orden y los costos solo los manda quien tiene su acceso (sin él el servidor los rechazaría).
            canUse('reorder')
                ? fetch('/api/admin/master-permission-order', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({
                        // Los nombres de las listas que se movieron (los mismos de la confirmación): el servidor los usa para avisar a los del árbol.
                        changes: collectOrderChanges().map((item) => item.label),
                        departmentOrder: masterTree.getDepartmentOrder(),
                        areaOrders: masterTree.getAreaOrders(),
                        apartadoOrders: masterTree.getApartadoOrders(),
                        pantallaOrders: masterTree.getPantallaOrders(),
                        columnOrders: masterTree.getColumnOrders(),
                    }),
                })
                : Promise.resolve({ ok: true, json: async () => ({}) }),
            canUse('costs')
                ? fetch('/api/admin/master-permission-costs', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ costs: masterTree.getCosts() }),
                })
                : Promise.resolve({ ok: true, json: async () => ({}) }),
        ]);
        if (!statusRes.ok || !orderRes.ok || !costRes.ok) throw new Error('save failed');
        const [statusData] = await Promise.all([statusRes.json(), orderRes.json(), costRes.json()]);
        originalStatuses = statusData.statuses || [];
        // Same reasoning as loadMasterTree's own baseline fix -- what was
        // just sent IS what the server now has, no need to round-trip
        // through its response to know that.
        originalDepartmentOrder = masterTree.getDepartmentOrder();
        originalAreaOrders = masterTree.getAreaOrders();
        originalApartadoOrders = masterTree.getApartadoOrders();
        originalPantallaOrders = masterTree.getPantallaOrders();
        originalColumnOrders = masterTree.getColumnOrders();
        originalCosts = masterTree.getCosts();
        // Resets the tree's own pending-added/pending-removed highlight
        // baseline to what just got saved -- otherwise a checkbox you
        // changed and saved would keep showing yellow/gray forever,
        // compared against the now-stale pre-save snapshot.
        masterTree.setBaseline(originalStatuses);
        // Columnas de giros (pieza G): después de lo demás, para que el mínimo que entra solo se calcule con el Estatus que acaba de quedar.
        if (masterTree.getGiroChanges().length) {
            try {
                await saveGiroColumns();
            } catch (error) {
                // lo anterior (Estatus, orden, costos) ya quedó guardado; solo faltaron los giros, y siguen marcados como pendientes
                Dashboard.showToast(error && error.giroMessage ? `${Dashboard.t('admin.giroColPartialSaved')} ${error.giroMessage}` : Dashboard.t('admin.giroColSaveError'), 'error');
                return;
            }
        }
        Dashboard.showToast(Dashboard.t('main.changeSaved'), 'success');
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    } finally {
        masterTreeSaveBtn.disabled = false;
    }
}

masterTreeSaveBtn.addEventListener('click', async () => {
    if (!masterTree || !canUse('save')) return;
    const changes = describeChanges();
    const extraChanges = [...collectOrderChanges(), ...collectCostChanges()];
    const giroPending = masterTree.getGiroChanges().length > 0;
    if (!changes.length && !extraChanges.length && !giroPending) {
        Dashboard.showToast(Dashboard.t('admin.masterTreeNoChanges'), 'info');
        return;
    }
    // Quien no puede cambiar los accesos de los giros no los guarda desde aquí (las columnas ya salen de solo lectura para esa cuenta).
    if (giroPending && !canEditGiroColumns()) {
        Dashboard.showToast(Dashboard.t('admin.giroColNoPermission'), 'error');
        return;
    }
    let giroPreview = [];
    if (giroPending) {
        masterTreeSaveBtn.disabled = true;
        try { giroPreview = await previewGiroChanges(); } finally { masterTreeSaveBtn.disabled = false; }
        if (giroPreview === null) return; // el aviso del error ya salió
        if (!changes.length && !extraChanges.length && !giroPreview.length) {
            Dashboard.showToast(Dashboard.t('admin.masterTreeNoChanges'), 'info');
            return;
        }
    }
    openConfirmModal(changes, extraChanges, saveMasterTree, giroPreview);
});

// --- Currency (see master_permission_cost/master_cost_settings in db.js)
// -- switching currency converts every already-saved $ Web/$ App value
// using an exchange rate the admin confirms (or overrides) in a dialog
// first, never silently. The rate is always "1 <the non-MXN side> = rate
// MXN", same convention shown in the dialog regardless of which direction
// the switch goes (MXN -> foreign or foreign -> MXN).
const currencyModal = document.getElementById('currency-modal');
const currencyModalTitle = document.getElementById('currency-modal-title');
const currencyRateValue = document.getElementById('currency-rate-value');
const currencyRateInputLabel = document.getElementById('currency-rate-input-label');
const currencyRateInput = document.getElementById('currency-rate-input');
const currencyPreviewBox = document.getElementById('currency-preview-box');
const currencyConfirmBtn = document.getElementById('currency-confirm-btn');
const currencyCancelBtn = document.getElementById('currency-cancel-btn');
let pendingCurrency = null;

// No per-node before/after preview here (unlike the mockup's hardcoded
// example) -- just how many already-priced nodes will move, since listing
// specific ones would mean re-deriving labels for an arbitrary subset of
// the tree for little real benefit.
function updateCurrencyPreview() {
    const count = masterTree ? masterTree.getCosts().length : 0;
    currencyPreviewBox.textContent = count
        ? Dashboard.t('admin.masterCostPreviewCount', { count: String(count) })
        : Dashboard.t('admin.masterCostPreviewEmpty');
}

currencySelect.addEventListener('change', () => {
    const to = currencySelect.value;
    if (!masterTree || to === currentCurrency) return;
    pendingCurrency = to;
    const foreign = to === 'MXN' ? currentCurrency : to;
    currencyModalTitle.textContent = Dashboard.t('admin.masterCostChangeCurrencyTitle', { from: currentCurrency, to });
    currencyRateValue.textContent = Dashboard.t('admin.masterCostRateLine', { foreign, rate: lastExchangeRate.toFixed(2) });
    currencyRateInputLabel.textContent = `1 ${foreign} =`;
    currencyRateInput.value = lastExchangeRate.toFixed(2);
    updateCurrencyPreview();
    currencyModal.hidden = false;
});
currencyCancelBtn.addEventListener('click', () => {
    currencySelect.value = currentCurrency;
    currencyModal.hidden = true;
});
currencyModal.addEventListener('click', (event) => { if (event.target === currencyModal) currencyCancelBtn.click(); });
currencyConfirmBtn.addEventListener('click', async () => {
    const rate = parseFloat(currencyRateInput.value) || 1;
    currencyConfirmBtn.disabled = true;
    try {
        const res = await fetch('/api/admin/master-permission-costs/currency', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ currency: pendingCurrency, exchangeRate: rate }),
        });
        if (!res.ok) throw new Error('save failed');
        currencyModal.hidden = true;
        // Every $ Web/$ App value just changed server-side -- simplest to
        // reload the whole tree fresh rather than try to rewrite each
        // input in place from here.
        await loadMasterTree();
        Dashboard.showToast(Dashboard.t('admin.masterCostCurrencySaved'), 'success');
    } catch {
        Dashboard.showToast(Dashboard.t('admin.masterCostSaveError'), 'error');
    } finally {
        currencyConfirmBtn.disabled = false;
    }
});

// --- Solicitudes de color de columna ---------------------------------------------------
// Quien puede personalizar colores pero no autorizarlos deja una solicitud (el servidor responde 202): el color no se pinta en las tablas reales hasta que lo
// autorice quien le toca (su jefe directo y, si ese no tiene el acceso, el siguiente, hasta quien lo tenga; ver resolveColorAuthorizer en db.js). A esa
// persona le llega en Notificaciones (la campana), ya no en un botón de esta pantalla.
async function notifyColorRequested(res) {
    const data = await res.json().catch(() => ({}));
    Dashboard.showToast(Dashboard.t('admin.colorRequestSent', { name: data.assignedTo?.name || '' }), 'info');
}
// "col-own:<sectionId>::<itemId>::<ruta>/<columna>" -> la columna (su texto, o su id si no tiene traducción); viaja con la solicitud para la campana.
function describeColorId(colorId) {
    const m = /^col-(own|nested):(.*)$/.exec(colorId || '');
    if (!m) return colorId || '';
    const colId = m[2].split('/').pop();
    const translated = Dashboard.t(`main.${colId}`);
    return translated && translated !== `main.${colId}` ? translated : colId;
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-master-permissions' });
        if (!role) return;
        if (role !== 'admin') {
            window.location.replace('Inicio-en.html');
            return;
        }
        applyControlAccess();
        await loadMasterTree();
        // «Editar en el Árbol Maestro →» de Giros de Negocio abre esta pantalla con ese giro ya elegido en «Ver solo el giro» (?giro=ID).
        const wantedGiro = new URLSearchParams(window.location.search).get('giro');
        if (wantedGiro && masterTree) {
            const found = masterTree.getGiroList().find((giro) => String(giro.id) === String(wantedGiro));
            if (found) setGiroViewFromToolbar({ onlyGiroId: found.id, unassigned: false });
            else if (masterTree.getGiroList().length) Dashboard.showToast(Dashboard.t('admin.giroColLinkMissing'), 'info');
        }
        // Sin la pestaña del árbol pero con la del resumen: se abre el resumen (ya con los datos cargados).
        if (viewTreeBtn.hidden && !viewResumenBtn.hidden) showResumenView();
    } catch (err) {
        console.error('Admin (Árbol de Permisos Maestro) failed to initialize:', err);
    }
})();
