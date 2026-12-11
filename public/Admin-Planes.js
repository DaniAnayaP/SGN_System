// ---------------------------------------------------------------------------
// "Nuestros Planes" (formerly "Planes Registrados"/"Mis Planes") — view/
// edit/delete GEIPSA's existing plan/package catalog, plus configure each
// plan's OWN access tree (which departamentos/áreas/apartados/pantallas/
// columnas it bundles in — same PermissionTree.js component
// Business-Roles.js already uses for a client's profiles, mounted here
// against a plan instead). These names are what populate the "Plan /
// paquete" select on Clientes Nuevos (Admin-SaaS.html). The edit modal
// (#plan-edit-modal) does double duty as the create modal too — see
// openEditModal() vs openCreateModal(), both just populate/clear the same
// form and open it; the submit handler branches POST vs PATCH on whether
// an id is set. Shell (sidebar, i18n, settings, logout) comes from
// Dashboard.js.
//
// Lifecycle: a new plan starts in Revisión. Its access tree is editable
// (any number of saves) while it stays in Revisión. Moving to Activo only
// happens through the dedicated "Activar" action (POST .../activate),
// gated server-side by the 'activate' SaaS grant under 'saas-plans' (see
// Admin-EquipoSaaS.js) — NOT a plain status edit. The moment a plan goes
// Activo, its definition (name/description/modules/costCentersLimit) AND
// its access tree lock for good (`locked`) — status can still freely
// toggle Activo <-> Inactivo afterward (a lifecycle flag, not a
// redefinition), but the tree/definition never unlock again. While the
// project is still in development, the server relaxes the lock itself
// (see DEV_MODE_ALLOW_LOCKED_PLAN_EDITS in server.js) — `devModeOverride`
// (from GET /api/admin/plans) reflects that here so the UI can say so
// instead of silently allowing edits with no explanation.
//
// "Editar"/"+ Agregar Plan Nuevo" only ever touch ROW DATA (name/
// description/createdAt/createdBy/endDate/costCentersLimit) — the access
// tree is a completely separate flow (the shield icon), never reachable
// from this form. Both edit and create open as their own modal ("pantalla
// alterna"), not a panel stacked under the table — same pattern as
// "Accesos del Administrador" on Nuestros Clientes.
//
// Access note: the sidebar only shows this page's link to admins with the
// 'saas-clients'/'saas-plans' grant (see SAAS_SCREEN_GRANT_PATHS in
// Dashboard.js), and initDashboard() redirects anyone who lands here
// directly without it — real enforcement either way is server-side
// (requireAdmin + the grant checks on every /api/admin/* route below).
// ---------------------------------------------------------------------------

const editModal = document.getElementById('plan-edit-modal');
const editModalTitle = document.getElementById('plan-edit-modal-title');
const editOnlyFields = document.getElementById('plan-edit-only-fields');
const form = document.getElementById('plan-form');
const idField = document.getElementById('plan-id');
const nameField = document.getElementById('plan-name');
const descriptionField = document.getElementById('plan-description');
const createdAtField = document.getElementById('plan-created-at');
const createdByField = document.getElementById('plan-created-by');
const endDateField = document.getElementById('plan-end-date');
const costCentersLimitField = document.getElementById('plan-cost-centers-limit');
const sitesLimitField = document.getElementById('plan-sites-limit');
const currencyField = document.getElementById('plan-currency');
const costPerCostCenterField = document.getElementById('plan-cost-per-cost-center');
const businessSectorField = document.getElementById('plan-sector');
const errorBanner = document.getElementById('plan-form-error');
const submitBtn = document.getElementById('plan-form-submit');
const cancelBtn = document.getElementById('plan-form-cancel');
const tableBody = document.getElementById('plan-table-body');
const emptyMsg = document.getElementById('plan-empty');

// The 13 "Control Interno" system columns (see getSystemColumnsForRecord
// in db.js) — same key order as the table's own <th data-col="colSys...">.
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
function buildSystemColumnCells(record) {
    return SYSTEM_COLUMN_KEYS.map((k) => {
        const td = document.createElement('td');
        td.dataset.col = k;
        td.className = 'col-system';
        td.textContent = record[k] || '—';
        return td;
    });
}

const treeModal = document.getElementById('plan-tree-modal');
const treeModalTitle = document.getElementById('plan-tree-modal-title');
const treeContainer = document.getElementById('plan-tree-container');
const treeLockedNote = document.getElementById('plan-tree-locked-note');
const treeError = document.getElementById('plan-tree-error');
const treeSaveBtn = document.getElementById('plan-tree-save');
const treeCloseBtn = document.getElementById('plan-tree-close');
const treeEqualizeBtn = document.getElementById('plan-tree-equalize-app');
const treeFillMissingBtn = document.getElementById('plan-tree-fill-missing-app');
const treeSaveStatus = document.getElementById('plan-tree-save-status');

let plans = [];
let devModeOverride = false;
let selectedPlanId = null;
let tree = null;
let businessSectors = [];

function businessSectorName(id) {
    return businessSectors.find((s) => s.id === id)?.name || '';
}

async function loadBusinessSectors() {
    try {
        const res = await fetch('/api/admin/business-sectors', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        businessSectors = data.sectors || [];
        businessSectorField.querySelectorAll('option:not([value=""])').forEach((opt) => opt.remove());
        businessSectors.forEach((sector) => {
            const opt = document.createElement('option');
            opt.value = sector.id;
            opt.textContent = sector.name;
            businessSectorField.appendChild(opt);
        });
    } catch {
        businessSectors = [];
    }
}

function showError(message) {
    errorBanner.textContent = message;
    errorBanner.hidden = false;
}
function clearError() {
    errorBanner.hidden = true;
    errorBanner.textContent = '';
}

function closeEditModal() {
    editModal.hidden = true;
    form.reset();
    idField.value = '';
    costCentersLimitField.value = 0;
    clearError();
}

function formatDate(value) {
    if (!value) return '—';
    return value.slice(0, 10);
}

// A plan's definition/tree is frozen for good once `locked` — dev mode
// (DEV_MODE_ALLOW_LOCKED_PLAN_EDITS in server.js) relaxes that server-side
// while the project's still being built, `devModeOverride` mirrors it here.
function isHardLocked(plan) {
    return plan.locked && !devModeOverride;
}

async function patchPlanField(plan, patch) {
    try {
        const res = await fetch(`/api/admin/plans/${plan.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(patch),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            Dashboard.showToast(planErrorText(body), 'error');
            await loadPlans();
            return;
        }
        const { plan: updated } = await res.json();
        plans = plans.map((p) => (p.id === updated.id ? updated : p));
        renderPlans();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        await loadPlans();
    }
}

// Cobro, Pieza 1 (niveles): los errores de los tres precios del nivel llegan con un `code`; el texto sale en el idioma de la pantalla (no el del servidor).
const PLAN_ERROR_KEYS = {
    PLAN_MONTHLY_FEE_INVALID: 'admin.planMonthlyFeeInvalid',
    PLAN_USERS_LIMIT_INVALID: 'admin.planUsersLimitInvalid',
    PLAN_EXTRA_USER_PRICE_INVALID: 'admin.planExtraUserPriceInvalid',
};
function planErrorText(body) {
    const key = body && PLAN_ERROR_KEYS[body.code];
    return key ? Dashboard.t(key) : ((body && body.message) || Dashboard.t('admin.saveError'));
}

// A plan still in Revisión has no status cell to edit directly — just a
// static badge. Only a plan that's already gone through Activar at least
// once (`locked`) gets the free-toggling Activo/Inactivo <select> (its
// definition is already final by then, so this is a lifecycle flag, not a
// new decision needing authorization — see server.js's PATCH guard).
function buildStatusCell(plan) {
    const td = document.createElement('td');
    td.dataset.col = 'status';
    if (!plan.locked) {
        const badge = document.createElement('span');
        badge.textContent = Dashboard.t('admin.planStatusRevision');
        td.appendChild(badge);
        return td;
    }
    const select = document.createElement('select');
    select.className = 'editable-cell-select';
    select.setAttribute('aria-label', Dashboard.t('admin.planStatus'));
    select.setAttribute('data-help-key', 'saasPlanes_status');
    [['active', 'admin.planStatusActive'], ['inactive', 'admin.planStatusInactive']].forEach(([val, key]) => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = Dashboard.t(key);
        select.appendChild(opt);
    });
    select.value = plan.status || 'active';
    select.addEventListener('change', () => patchPlanField(plan, { status: select.value }));
    td.appendChild(select);
    return td;
}

function buildEndDateCell(plan) {
    const td = document.createElement('td');
    td.dataset.col = 'endDate';
    Dashboard.attachInlineEdit(td, {
        value: plan.endDate || '',
        inputType: 'date',
        formatDisplay: formatDate,
        onCommit: (val) => patchPlanField(plan, { endDate: val || null }),
    });
    return td;
}

// Costo Accesos-Permisos columns — Límite Centros de Costos still follows
// the normal definition lock (same field the Editar modal already edits),
// unlike accessPermCost/costCenterTotal below, which are pure display of
// values that stay editable forever from Costo Accesos-Permisos.
function buildCostCentersLimitCell(plan) {
    const td = document.createElement('td');
    td.dataset.col = 'costCentersLimit';
    Dashboard.attachInlineEdit(td, {
        value: plan.costCentersLimit ? String(plan.costCentersLimit) : '',
        inputType: 'number',
        disabled: isHardLocked(plan),
        disabledText: String(plan.costCentersLimit || 0),
        onCommit: (val) => patchPlanField(plan, { costCentersLimit: Math.max(0, parseInt(val, 10) || 0) }),
    });
    return td;
}

// Cobro, Pieza 1 (niveles sobre los Planes): el plan es el nivel (su nombre es el nombre del nivel) y suma tres precios que SGN escribe a mano. Son PRECIOS, así que se editan siempre, también con el plan
// bloqueado (igual que la moneda y el costo por centro de costos); solo los apaga no tener el permiso «Editar». Vacío = sin definir (se guarda 0); el servidor vuelve a validar todo.
const PLAN_LEVEL_COLUMNS = [
    { col: 'monthlyFee', money: true, max: 1000000000, helpKey: 'saasPlanes_monthlyFee', errorKey: 'admin.planMonthlyFeeInvalid' },
    { col: 'usersLimit', money: false, max: 1000000, helpKey: 'saasPlanes_usersLimit', errorKey: 'admin.planUsersLimitInvalid' },
    { col: 'extraUserPrice', money: true, max: 1000000000, helpKey: 'saasPlanes_extraUserPrice', errorKey: 'admin.planExtraUserPriceInvalid' },
];
// El número que escribió la persona, o null si no vale (texto, negativo, decimales donde va un entero, o más del tope). Vacío = 0 (sin definir).
function parsePlanLevelValue(column, raw) {
    const text = String(raw ?? '').trim();
    if (text === '') return 0;
    const value = Number(text);
    if (!Number.isFinite(value) || value < 0 || value > column.max) return null;
    if (!column.money && !Number.isInteger(value)) return null;
    return column.money ? Math.round(value * 100) / 100 : value;
}
function buildPlanLevelCell(plan, column, canEdit) {
    const td = document.createElement('td');
    td.dataset.col = column.col;
    td.setAttribute('data-help-key', column.helpKey);
    const current = Number(plan[column.col]) || 0;
    const show = (value) => (column.money ? Dashboard.formatCurrency(value, plan.currency) : String(value));
    Dashboard.attachInlineEdit(td, {
        value: current ? String(current) : '',
        inputType: 'number',
        step: column.money ? '0.01' : '1',
        formatDisplay: (value) => show(Number(value) || 0),
        disabled: !canEdit,
        disabledText: current ? show(current) : '—',
        onCommit: (val) => {
            const parsed = parsePlanLevelValue(column, val);
            if (parsed === null) {
                Dashboard.showToast(Dashboard.t(column.errorKey), 'error');
                renderPlans();
                return;
            }
            if (parsed === current) return;
            patchPlanField(plan, { [column.col]: parsed });
        },
    });
    return td;
}

function buildLockedCell(plan) {
    const td = document.createElement('td');
    td.dataset.col = 'locked';
    const span = document.createElement('span');
    const icon = document.createElement('i');
    icon.className = plan.locked ? 'bx bx-lock-alt' : 'bx bx-lock-open-alt';
    icon.setAttribute('aria-hidden', 'true');
    span.append(icon, document.createTextNode(` ${Dashboard.t(plan.locked ? 'admin.planLockedYes' : 'admin.planLockedNo')}`));
    if (plan.locked && devModeOverride) span.title = Dashboard.t('admin.planLockedDevNote');
    td.appendChild(span);
    return td;
}

async function activatePlan(plan) {
    if (!(await Dashboard.confirm(Dashboard.t('admin.planActivateConfirm')))) return;
    try {
        const res = await fetch(`/api/admin/plans/${plan.id}/activate`, { method: 'POST', credentials: 'include' });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            Dashboard.showToast(body.message || Dashboard.t('admin.saveError'), 'error');
            return;
        }
        const { plan: updated } = await res.json();
        plans = plans.map((p) => (p.id === updated.id ? updated : p));
        renderPlans();
        Dashboard.showToast(Dashboard.t('main.changeSaved'), 'success');
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}

// --- Orden y clasificación del plan ------------------------------------------
// Mismo modal que el del Giro (LevelLayoutModal.js): réplica del árbol de este plan filtrada a lo que ya tiene asignado, con arrastre para reordenar y selector
// de clasificación por columna. Lo que se cambia solo les llega a los clientes de este plan (y a los de abajo de ellos); restablecer vuelve a lo del giro del plan.
// Se puede cambiar aunque el plan ya esté activo: no toca lo que el plan incluye, solo cómo se ve.
const planLayoutModal = window.LevelLayoutModal.create({
    idPrefix: 'plan-layout',
    stateUrl: (plan) => `/api/admin/plans/${plan.id}/layout-order`,
    grantsUrl: (plan) => `/api/admin/plans/${plan.id}/grants`,
    subtitle: (plan) => plan.name || '',
    hintKey: 'admin.layoutDownHintPlan',
    resetBodyKey: 'admin.layoutResetBodyPlan',
    resetBodyRequestKey: 'admin.layoutResetBodyRequestPlan',
});

function renderPlans() {
    tableBody.innerHTML = '';
    emptyMsg.hidden = plans.length > 0;
    const canActivate = Dashboard.hasSaasScreenGrant('saas-plans', 'activate');
    const canEditPlans = Dashboard.hasSaasScreenGrant('saas-plans', 'editar');
    const canPersonalizeLayout = Dashboard.hasSaasScreenGrant('saas-plans', 'tabla::ta5');
    plans.forEach((plan) => {
        const tr = document.createElement('tr');
        tr.dataset.planStatus = !plan.locked ? 'revision' : (plan.status || 'active');
        // Mirrors editBtn's own disabled condition below (isHardLocked AND
        // the Editar grant) — that's the one real "can this row still be
        // edited" signal on this screen; everything else here is either
        // always-on or gated by its own separate per-action grant (Crear/
        // Activar) rather than per-row editability.
        tr.classList.toggle('data-table-row-editable', !isHardLocked(plan) && canEditPlans);

        const tdName = document.createElement('td');
        tdName.dataset.col = 'name';
        tdName.textContent = plan.name;
        const tdDescription = document.createElement('td');
        tdDescription.dataset.col = 'description';
        tdDescription.textContent = plan.description || '—';
        const tdBusinessSector = document.createElement('td');
        tdBusinessSector.dataset.col = 'businessSector';
        tdBusinessSector.textContent = businessSectorName(plan.businessSectorId) || '—';
        const tdCreatedAt = document.createElement('td');
        tdCreatedAt.dataset.col = 'createdAt';
        Dashboard.renderLocalDate(tdCreatedAt, plan.created_at);
        const tdCreatedBy = document.createElement('td');
        tdCreatedBy.dataset.col = 'createdBy';
        tdCreatedBy.textContent = plan.createdBy || '—';

        const tdAccessPermCost = document.createElement('td');
        tdAccessPermCost.dataset.col = 'accessPermCost';
        tdAccessPermCost.textContent = Dashboard.formatCurrency(plan.accessPermissionsCost, plan.currency);

        const tdCostCenterTotal = document.createElement('td');
        tdCostCenterTotal.dataset.col = 'costCenterTotal';
        tdCostCenterTotal.textContent = Dashboard.formatCurrency((plan.costCentersLimit || 0) * (plan.costPerCostCenter || 0), plan.currency);

        const tdActions = document.createElement('td');
        tdActions.dataset.col = 'actions';
        tdActions.className = 'admin-table-actions';
        const treeBtn = document.createElement('button');
        treeBtn.type = 'button';
        treeBtn.className = 'admin-icon-btn';
        treeBtn.setAttribute('aria-label', Dashboard.t('admin.planTreeTitle'));
        treeBtn.title = Dashboard.t('admin.planTreeTitle');
        treeBtn.setAttribute('data-help-key', 'planTree');
        treeBtn.innerHTML = '<i class="bx bx-shield" aria-hidden="true"></i>';
        treeBtn.addEventListener('click', () => selectPlanForTree(plan));
        const costBtn = document.createElement('button');
        costBtn.type = 'button';
        costBtn.className = 'admin-icon-btn';
        costBtn.setAttribute('aria-label', Dashboard.t('admin.sectorCostAdjustTitle'));
        costBtn.title = Dashboard.t('admin.sectorCostAdjustTitle');
        costBtn.setAttribute('data-help-key', 'sectorCostAdjust');
        costBtn.innerHTML = '<i class="bx bx-dollar-circle" aria-hidden="true"></i>';
        costBtn.addEventListener('click', () => openPlanCostModal(plan));
        // "Orden y clasificación" del plan: solo para quien tiene la hoja Personalizar (ta5) en el Árbol de Permisos SaaS; el servidor lo vuelve a exigir.
        const orderBtn = document.createElement('button');
        orderBtn.type = 'button';
        orderBtn.className = 'admin-icon-btn';
        orderBtn.setAttribute('aria-label', Dashboard.t('admin.layoutTitle'));
        orderBtn.title = Dashboard.t('admin.layoutTitle');
        orderBtn.setAttribute('data-help-key', 'planReordenPersonalizado');
        orderBtn.innerHTML = '<i class="bx bx-sort-alt-2" aria-hidden="true"></i>';
        orderBtn.addEventListener('click', () => planLayoutModal.open(plan));
        const historyBtn = document.createElement('button');
        historyBtn.type = 'button';
        historyBtn.className = 'admin-icon-btn';
        historyBtn.setAttribute('aria-label', Dashboard.t('admin.planChangeHistory'));
        historyBtn.title = Dashboard.t('admin.planChangeHistory');
        // Reuses the same generic help.changeHistory content every other
        // change-history icon in the system does (Dashboard.js's own
        // table-toolbar version, Admin-SaaS.js's future ones) -- the concept
        // is identical everywhere, only this button's own name (aria-label
        // above) differs per screen.
        historyBtn.setAttribute('data-help-key', 'changeHistory');
        historyBtn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
        historyBtn.addEventListener('click', () => Dashboard.openPlanChangeHistory(plan));
        tdActions.append(treeBtn, costBtn, ...(canPersonalizeLayout ? [orderBtn] : []), historyBtn);
        if (!isHardLocked(plan)) {
            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'admin-icon-btn';
            editBtn.innerHTML = '<i class="bx bx-edit" aria-hidden="true"></i>';
            editBtn.setAttribute('data-help-key', 'edit');
            if (canEditPlans) {
                editBtn.setAttribute('aria-label', Dashboard.t('admin.edit'));
                editBtn.addEventListener('click', () => openEditModal(plan));
            } else {
                editBtn.disabled = true;
                editBtn.title = Dashboard.t('admin.planEditNoPermission');
            }
            tdActions.appendChild(editBtn);
        }

        if (!plan.locked) {
            const activateBtn = document.createElement('button');
            activateBtn.type = 'button';
            activateBtn.className = 'admin-icon-btn';
            activateBtn.innerHTML = '<i class="bx bx-check-shield" aria-hidden="true"></i>';
            activateBtn.setAttribute('data-help-key', 'activate');
            if (canActivate) {
                activateBtn.setAttribute('aria-label', Dashboard.t('admin.planActivate'));
                activateBtn.title = Dashboard.t('admin.planActivate');
                activateBtn.addEventListener('click', () => activatePlan(plan));
            } else {
                activateBtn.disabled = true;
                activateBtn.title = Dashboard.t('admin.planActivateNoPermission');
            }
            tdActions.appendChild(activateBtn);
        }

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'admin-icon-btn admin-icon-btn-danger';
        deleteBtn.innerHTML = '<i class="bx bx-trash" aria-hidden="true"></i>';
        deleteBtn.setAttribute('data-help-key', 'delete');
        if (canEditPlans) {
            deleteBtn.setAttribute('aria-label', Dashboard.t('admin.delete'));
            deleteBtn.addEventListener('click', () => removePlan(plan));
        } else {
            deleteBtn.disabled = true;
            deleteBtn.title = Dashboard.t('admin.planEditNoPermission');
        }
        tdActions.appendChild(deleteBtn);

        tr.append(
            tdName, tdDescription, tdBusinessSector, tdCreatedAt, tdCreatedBy,
            buildCostCentersLimitCell(plan), tdAccessPermCost, tdCostCenterTotal,
            ...PLAN_LEVEL_COLUMNS.map((column) => buildPlanLevelCell(plan, column, canEditPlans)),
            buildEndDateCell(plan), buildStatusCell(plan), buildLockedCell(plan),
            ...buildSystemColumnCells(plan), tdActions,
        );
        tableBody.appendChild(tr);
    });
    applyPlanFilters();
}

// Filtro panel (see Dashboard.js for the Filtrar/Limpiar toolbar buttons and
// the generic open/close wiring — this page only owns what the fields mean).
// Client-side row hiding, re-applied after every renderPlans() so a filter
// stays active across edits instead of silently resetting.
function applyPlanFilters() {
    const text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
    const status = document.getElementById('filter-status')?.value || '';
    tableBody.querySelectorAll('tr').forEach((tr) => {
        let visible = true;
        if (text) {
            const haystack = ['name', 'description', 'businessSector', 'createdBy']
                .map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '')
                .join(' ');
            if (!SearchSyntax.matches('contains', text, haystack)) visible = false;
        }
        if (status && tr.dataset.planStatus !== status) visible = false;
        tr.hidden = !visible;
    });
}
document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', applyPlanFilters);
document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', applyPlanFilters);

function openEditModal(plan) {
    idField.value = plan.id;
    nameField.value = plan.name;
    descriptionField.value = plan.description || '';
    businessSectorField.value = plan.businessSectorId || '';
    createdAtField.value = Dashboard.formatLocalDate(plan.created_at);
    createdByField.value = plan.createdBy || '';
    endDateField.value = plan.endDate || '';
    costCentersLimitField.value = plan.costCentersLimit || 0;
    sitesLimitField.value = plan.sitesLimit || 0;
    currencyField.value = plan.currency || 'MXN';
    costPerCostCenterField.value = plan.costPerCostCenter || 0;
    editOnlyFields.hidden = false;
    editModalTitle.textContent = Dashboard.t('admin.planEditTitle');
    submitBtn.textContent = Dashboard.t('admin.save');
    clearError();
    editModal.hidden = false;
}

// "+ Agregar Plan Nuevo" — same modal as Editar, "pantalla alterna" style,
// but only asks for name/description (see #plan-edit-only-fields' own
// comment in Admin-Planes.html for why the rest doesn't apply yet).
function openCreateModal() {
    form.reset();
    idField.value = '';
    costCentersLimitField.value = 0;
    sitesLimitField.value = 0;
    editOnlyFields.hidden = true;
    editModalTitle.textContent = Dashboard.t('admin.addPlan');
    submitBtn.textContent = Dashboard.t('admin.addPlan');
    clearError();
    editModal.hidden = false;
}

async function removePlan(plan) {
    if (!(await Dashboard.confirm(Dashboard.t('admin.confirmDeletePlan')))) return;
    try {
        const res = await fetch(`/api/admin/plans/${plan.id}`, {
            method: 'DELETE',
            credentials: 'include',
        });
        if (!res.ok) throw new Error('delete failed');
        plans = plans.filter((p) => p.id !== plan.id);
        renderPlans();
        if (selectedPlanId === plan.id) {
            selectedPlanId = null;
            treeModal.hidden = true;
        }
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}

async function loadPlans() {
    try {
        const res = await fetch('/api/admin/plans', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        plans = data.plans || [];
        devModeOverride = !!data.devModeOverride;
        renderPlans();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.loadError'), 'error');
    }
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();

    const name = nameField.value.trim();
    if (!name) {
        showError(Dashboard.t('admin.requiredFields'));
        return;
    }
    const description = descriptionField.value.trim();
    const businessSectorId = businessSectorField.value ? Number(businessSectorField.value) : null;
    const costCentersLimit = Math.max(0, parseInt(costCentersLimitField.value, 10) || 0);
    const sitesLimit = Math.max(0, parseInt(sitesLimitField.value, 10) || 0);
    const createdAt = createdAtField.value || null;
    const createdBy = createdByField.value.trim();
    const endDate = endDateField.value || null;

    const editingId = idField.value;
    const isCreate = !editingId;
    // currency/costPerCostCenter only apply once a plan exists (same reason
    // the rest of #plan-edit-only-fields is create-only hidden) -- moved
    // here from the old Costo Accesos-Permisos screen now that it's gone.
    const currency = isCreate ? undefined : currencyField.value;
    const costPerCostCenter = isCreate ? undefined : Math.max(0, parseFloat(costPerCostCenterField.value) || 0);

    submitBtn.disabled = true;
    try {
        const res = await fetch(isCreate ? '/api/admin/plans' : `/api/admin/plans/${editingId}`, {
            method: isCreate ? 'POST' : 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ name, description, businessSectorId, costCentersLimit, sitesLimit, createdAt, createdBy, endDate, currency, costPerCostCenter }),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            if (body.message === 'A plan with that name already exists.') {
                showError(Dashboard.t('admin.planNameExists'));
            } else {
                showError(body.message || Dashboard.t('admin.saveError'));
            }
            return;
        }
        if (isCreate) {
            // POST's response plan is missing the computed fields (like
            // accessPermissionsCost) PATCH's response includes — reload
            // instead of splicing in an incomplete object.
            await loadPlans();
        } else {
            const { plan } = await res.json();
            plans = plans.map((p) => (p.id === plan.id ? plan : p));
            renderPlans();
        }
        closeEditModal();
        Dashboard.showToast(Dashboard.t(isCreate ? 'main.recordSaved' : 'main.changeSaved'), 'success');
    } catch {
        showError(Dashboard.t('admin.saveError'));
    } finally {
        submitBtn.disabled = false;
    }
});

cancelBtn.addEventListener('click', closeEditModal);
editModal.addEventListener('click', (event) => { if (event.target === editModal) closeEditModal(); });

// --- Access tree per plan (mirrors Business-Roles.js's per-profile panel,
// opened as a modal instead of an inline panel — "pantalla alterna") ------
async function selectPlanForTree(plan) {
    selectedPlanId = plan.id;
    treeModalTitle.textContent = `${Dashboard.t('admin.planTreeTitle')} — ${plan.name}`;
    treeSaveStatus.textContent = '';
    treeError.hidden = true;
    const locked = isHardLocked(plan);
    treeLockedNote.hidden = !plan.locked;
    if (plan.locked) {
        treeLockedNote.textContent = Dashboard.t(locked ? 'admin.planTreeLockedActive' : 'admin.planLockedDevNote');
    }
    treeSaveBtn.hidden = locked;
    try {
        const [grantsRes, costsRes] = await Promise.all([
            fetch(`/api/admin/plans/${plan.id}/grants`, { credentials: 'include' }),
            fetch(`/api/admin/plans/${plan.id}/cascaded-costs`, { credentials: 'include' }),
        ]);
        if (!grantsRes.ok || !costsRes.ok) throw new Error('load failed');
        const grantsData = await grantsRes.json();
        const costsData = await costsRes.json();
        // Checkboxes here are exactly as interactive as before (nothing
        // about granting changes) — the only difference from the old plain
        // PermissionTree.js is a read-only cost value shown alongside each
        // row, sourced from this plan's own cascaded cost (Árbol Maestro's
        // base -> this plan's own Giro -> this plan's own adjustment, see
        // the $ icon's cost-adjust modal below). NOT mounted with readOnly:true — that mode
        // shows a contracted/blocked module badge instead of the actual
        // grantSet checked-state, the opposite of what a locked plan needs
        // to display (exactly what it grants, just non-editable) — so it
        // stays fully interactive and a CSS class disables interaction
        // instead, when locked.
        treeContainer.innerHTML = '';
        const order = await fetch(`/api/admin/permission-order?level=plan&entityId=${plan.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const classOverrides = await fetch(`/api/admin/permission-classifications?level=plan&entityId=${plan.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.overrides) || null).catch(() => null);
        // Lo que no está habilitado para servicio en el Árbol Maestro se ve con candado y no se puede incluir en el plan (lo que ya traía se queda): al intentarlo avisa por qué.
        const masterStatuses = await fetch('/api/admin/master-permission-status', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.statuses) || []).catch(() => []);
        // Relación de Accesos: lo mínimo de cada acceso se marca solo y queda bloqueado, y lo que toca sale recomendado (sin reglas, el árbol funciona como siempre)
        const accessRules = await fetch('/api/admin/access-relations/rules', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.rules) || []).catch(() => []);
        tree = window.PermissionCostTree.create(treeContainer, { accessRules, mode: 'grantReadonlyCost', currency: costsData.currency || plan.currency || 'MXN', order, classOverrides, grantLimits: window.PermissionCostTree.serviceLimits(masterStatuses) });
        // sectorGrants (from the same response) tags each leaf this plan's
        // own Sector already covers as "(Default)" -- purely informational,
        // see PermissionCostTree.js's sectorDefaultSet.
        await tree.init(grantsData.grants || [], costsData.costs || [], null, grantsData.sectorGrants || []);
        treeContainer.classList.toggle('perm-tree-view-only', locked);
        treeEqualizeBtn.disabled = locked;
        treeModal.hidden = false;
    } catch {
        Dashboard.showToast(Dashboard.t('admin.loadError'), 'error');
    }
}

function closeTreeModal() {
    treeModal.hidden = true;
}
treeCloseBtn.addEventListener('click', closeTreeModal);
treeModal.addEventListener('click', (event) => { if (event.target === treeModal) closeTreeModal(); });
treeEqualizeBtn.addEventListener('click', () => tree?.equalizeAllAppToWeb());
treeFillMissingBtn.addEventListener('click', () => tree?.fillAllMissingAppToWeb());

treeSaveBtn.addEventListener('click', async () => {
    if (!selectedPlanId || !tree) return;
    treeSaveBtn.disabled = true;
    treeError.hidden = true;
    try {
        const res = await fetch(`/api/admin/plans/${selectedPlanId}/grants`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ grants: tree.getGrants() }),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            showTreeError(treeError, body.message || Dashboard.t('admin.saveError'));
            return;
        }
        const saved = await res.json().catch(() => ({}));
        await loadPlans();
        Dashboard.showToast(Dashboard.t('main.changeSaved'), 'success');
        // El mínimo indispensable de lo que se habilitó entró solo (Relación de Accesos): se avisa y el árbol se vuelve a leer para verlo marcado.
        const savedPlan = plans.find((p) => p.id === selectedPlanId);
        if (Dashboard.showMinimumAutoEnabledNotice(saved) && savedPlan) await selectPlanForTree(savedPlan);
    } catch {
        showTreeError(treeError, Dashboard.t('admin.saveError'));
    } finally {
        treeSaveBtn.disabled = false;
    }
});

function showTreeError(el, message) {
    el.textContent = message;
    el.hidden = false;
}

// --- Cost cascade -- this Plan's own default discount/increase + per-node
// exceptions, applied on top of whatever its own Giro already produced (see
// PermissionCostAdjustTree.js and db.js's resolveCostAdjustment/
// computeSectorCascadedCost). Replaces Costo Accesos-Permisos entirely.
const planCostModal = document.getElementById('plan-cost-modal');
const planCostModalTitle = document.getElementById('plan-cost-modal-title');
const planCostContainer = document.getElementById('plan-cost-container');
const planCostError = document.getElementById('plan-cost-error');
const planCostSaveBtn = document.getElementById('plan-cost-save');
const planCostCloseBtn = document.getElementById('plan-cost-close');
const planCostDefaultType = document.getElementById('plan-cost-default-type');
const planCostDefaultWeb = document.getElementById('plan-cost-default-web');
const planCostDefaultApp = document.getElementById('plan-cost-default-app');

let planCostTree = null;
let selectedPlanCostId = null;

function readPlanCostDefaultInputs() {
    return {
        type: planCostDefaultType.value === 'flat' ? 'flat' : 'percent',
        valueWeb: parseFloat(planCostDefaultWeb.value) || 0,
        valueApp: parseFloat(planCostDefaultApp.value) || 0,
    };
}

async function openPlanCostModal(plan) {
    selectedPlanCostId = plan.id;
    planCostModalTitle.textContent = `${Dashboard.t('admin.sectorCostAdjustTitle')} — ${plan.name}`;
    planCostError.hidden = true;
    planCostContainer.innerHTML = '';
    planCostModal.hidden = false;
    try {
        const res = await fetch(`/api/admin/plans/${plan.id}/cost-adjust`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        planCostDefaultType.value = data.default.type;
        planCostDefaultWeb.value = data.default.valueWeb;
        planCostDefaultApp.value = data.default.valueApp;
        planCostTree = window.PermissionCostAdjustTree.create(planCostContainer, { ownerType: 'plan' });
        await planCostTree.init(data);
        const onDefaultChange = () => planCostTree && planCostTree.setDefault(readPlanCostDefaultInputs());
        planCostDefaultType.onchange = onDefaultChange;
        planCostDefaultWeb.onchange = onDefaultChange;
        planCostDefaultApp.onchange = onDefaultChange;
    } catch {
        planCostError.textContent = Dashboard.t('admin.loadError');
        planCostError.hidden = false;
    }
}

function closePlanCostModal() {
    planCostModal.hidden = true;
    planCostTree = null;
    selectedPlanCostId = null;
}
planCostCloseBtn.addEventListener('click', closePlanCostModal);
planCostModal.addEventListener('click', (event) => { if (event.target === planCostModal) closePlanCostModal(); });

planCostSaveBtn.addEventListener('click', async () => {
    if (!selectedPlanCostId || !planCostTree) return;
    planCostSaveBtn.disabled = true;
    try {
        const res = await fetch(`/api/admin/plans/${selectedPlanCostId}/cost-adjust`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ default: readPlanCostDefaultInputs(), overrides: planCostTree.getOverrides() }),
        });
        if (!res.ok) throw new Error('save failed');
        await loadPlans();
        Dashboard.showToast(Dashboard.t('main.changeSaved'), 'success');
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    } finally {
        planCostSaveBtn.disabled = false;
    }
});

// Costo de los planes: de hoy y por accesos incluidos (solo lectura; lo que se cobra no cambia). Una fila por plan y, debajo, el «Costo Contratado» de cada cliente con ese plan en los dos casos.
const costCompareModal = document.getElementById('plan-cost-compare-modal');
const costCompareBody = document.getElementById('plan-cost-compare-body');
const costCompareError = document.getElementById('plan-cost-compare-error');
document.getElementById('plan-cost-compare-close').addEventListener('click', () => { costCompareModal.hidden = true; });
costCompareModal.addEventListener('click', (event) => { if (event.target === costCompareModal) costCompareModal.hidden = true; });
function costCompareCell(text, className) {
    const td = document.createElement('td');
    td.textContent = text;
    if (className) td.className = className;
    return td;
}
function renderCostCompare(plans) {
    costCompareBody.innerHTML = '';
    if (!plans.length) { const p = document.createElement('p'); p.className = 'admin-hint'; p.textContent = Dashboard.t('admin.costCompareNone'); costCompareBody.appendChild(p); return; }
    const money = (amount, currency) => Dashboard.formatCurrency(amount, currency);
    const signedMoney = (amount, currency) => `${amount < 0 ? '−' : amount > 0 ? '+' : ''}${Dashboard.formatCurrency(Math.abs(amount), currency)}`;
    const diffClass = (delta) => (delta < 0 ? 'plan-cmp-down' : delta > 0 ? 'plan-cmp-up' : '');
    const table = document.createElement('table');
    table.className = 'plan-cmp';
    const head = document.createElement('thead');
    const headRow = document.createElement('tr');
    [['admin.costCompareColPlan', ''], ['admin.costCompareColNow', 'num'], ['admin.costCompareColNew', 'num'], ['admin.costCompareColDelta', 'num']].forEach(([key, cls]) => {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = Dashboard.t(key);
        if (cls) th.className = cls;
        headRow.appendChild(th);
    });
    head.appendChild(headRow);
    table.appendChild(head);
    const body = document.createElement('tbody');
    const totals = new Map(); // moneda -> { now, next }
    plans.forEach((plan) => {
        const row = document.createElement('tr');
        row.className = 'plan-cmp-plan';
        const name = document.createElement('td');
        const strong = document.createElement('b');
        strong.textContent = plan.name;
        name.appendChild(strong);
        const small = document.createElement('small');
        small.textContent = ' · ' + Dashboard.t(plan.clients.length === 1 ? 'admin.costCompareOneClient' : 'admin.costCompareClients', { n: plan.clients.length });
        name.appendChild(small);
        row.append(name, costCompareCell(money(plan.current, plan.currency), 'num'), costCompareCell(money(plan.proposed, plan.currency), 'num'), costCompareCell(signedMoney(plan.delta, plan.currency), `num ${diffClass(plan.delta)}`));
        body.appendChild(row);
        plan.clients.forEach((client) => {
            const sub = document.createElement('tr');
            sub.className = 'plan-cmp-client';
            sub.append(costCompareCell(`${client.name} · ${Dashboard.t('admin.costCompareContracted')}`), costCompareCell(money(client.contractedNow, plan.currency), 'num'), costCompareCell(money(client.contractedNew, plan.currency), 'num'), costCompareCell(signedMoney(client.contractedNew - client.contractedNow, plan.currency),`num ${diffClass(client.contractedNew - client.contractedNow)}`));
            body.appendChild(sub);
            const sum = totals.get(plan.currency) || { now: 0, next: 0 };
            sum.now += client.contractedNow;
            sum.next += client.contractedNew;
            totals.set(plan.currency, sum);
        });
    });
    table.appendChild(body);
    if (totals.size) {
        const foot = document.createElement('tfoot');
        totals.forEach((sum, currency) => {
            const row = document.createElement('tr');
            row.append(costCompareCell(`${Dashboard.t('admin.costCompareTotal')} (${currency})`), costCompareCell(money(sum.now, currency), 'num'), costCompareCell(money(sum.next, currency), 'num'), costCompareCell(signedMoney(sum.next - sum.now, currency),`num ${diffClass(sum.next - sum.now)}`));
            foot.appendChild(row);
        });
        table.appendChild(foot);
    }
    costCompareBody.appendChild(table);
}
async function openCostCompareModal() {
    costCompareError.hidden = true;
    costCompareBody.innerHTML = '';
    costCompareModal.hidden = false;
    try {
        const res = await fetch('/api/admin/plans/cost-comparison', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        renderCostCompare((await res.json()).plans || []);
    } catch {
        costCompareError.textContent = Dashboard.t('admin.loadError');
        costCompareError.hidden = false;
    }
}
function renderCostCompareButton() {
    const wrapper = document.querySelector('[data-table-id="mis-planes"]');
    const toolbar = wrapper?.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom')) return;
    if (toolbar.querySelector('.plan-cmp-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'data-table-new-record-btn plan-cmp-btn';
    btn.setAttribute('data-help-key', 'planCostCompare');
    btn.innerHTML = `<i class="bx bx-git-compare" aria-hidden="true"></i><span>${Dashboard.t('admin.costCompareBtn')}</span>`;
    btn.addEventListener('click', openCostCompareModal);
    toolbar.prepend(btn);
}

// Per-plan change history modal -- see Dashboard.openPlanChangeHistory (Dashboard.js).

// "+ Nuevo Plan" — same toolbar-button placement/style as "+ Nuevo
// Registro" on Registro Combustible (Inicio-en.css .data-table-new-record-btn,
// prepended into the .data-table-zoom bar Dashboard.js already renders for
// every .data-table-wrapper) — opens the same edit modal in create mode
// ("pantalla alterna"), same pattern as Editar, instead of navigating to a
// separate page (Admin-PlanNuevo.html/.js, now removed).
function renderNewPlanButton() {
    if (!Dashboard.hasSaasScreenGrant('saas-plans', 'crear')) return;
    const wrapper = document.querySelector('[data-table-id="mis-planes"]');
    const toolbar = wrapper?.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom')) return;
    if (toolbar.querySelector('.data-table-new-record-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'data-table-new-record-btn';
    btn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span data-i18n="menu.addPlanNew">${Dashboard.t('menu.addPlanNew')}</span>`;
    btn.addEventListener('click', openCreateModal);
    toolbar.prepend(btn);
}

document.addEventListener('dashboard:language-changed', () => {
    renderPlans();
    if (!editModal.hidden) {
        const isCreate = !idField.value;
        editModalTitle.textContent = Dashboard.t(isCreate ? 'admin.addPlan' : 'admin.planEditTitle');
        submitBtn.textContent = Dashboard.t(isCreate ? 'admin.addPlan' : 'admin.save');
    }
});

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-planes' });
        if (!role) return;
        if (role !== 'admin') {
            window.location.replace('Inicio-en.html');
            return;
        }
        renderNewPlanButton();
        renderCostCompareButton();
        await loadBusinessSectors();
        await loadPlans();
    } catch (err) {
        console.error('Admin (Planes) failed to initialize:', err);
    }
})();

// Historial del icono de la barra: los cambios de todos los planes.
Dashboard.registerSaasTableHistory('mis-planes', 'main.changeHistoryTitle', async () => {
    const res = await fetch('/api/admin/plans/changes', { credentials: 'include' });
    if (!res.ok) throw new Error('load failed');
    const { changes } = await res.json();
    return (changes || []).map((change) => Dashboard.saasHistoryRow(change));
});
