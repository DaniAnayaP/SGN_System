// ---------------------------------------------------------------------------
// Mi Recurso Humano — same shell as every other dashboard page
// (Dashboard.initDashboard handles sidebar/i18n/settings/etc.), plus the
// page-specific "+ Nuevo Registro" button injected into this table's own
// zoom/pin/visibility toolbar (see Inicio-en.css .data-table-new-record-btn
// and Dashboard.js renderDataTableZoomControls — that toolbar is generic and
// shared by every .data-table, this button is not, so it's added here
// instead of in Dashboard.js).
//
// "+ Nuevo Registro" asks for Nombre(s)/Apellidos (separate, not one "Nombre
// Completo" — the auto-generated username needs to know exactly which words
// are given names vs. apellidos), Correo, Puesto, Fecha de Ingreso, and at
// least one Departamento; Centro de Costos is optional. Teléfono and Estatus
// still start empty and get filled in later from the table row.
//
// Persisted via /api/business/hr-workers (see server.js + db.js hr_workers
// table): POST on "+ Nuevo Registro" ALSO creates this worker's own login
// account in the same step (see createHrWorker in db.js) — inactive, with
// an auto-generated username, until "Activar" is clicked from the Estado de
// Usuario column (POST .../activate-user), which is the only place a real,
// usable password ever gets issued (shown once). Business-Usuarios.html no
// longer creates users directly — this screen is the only place that
// happens now.
// ---------------------------------------------------------------------------
(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'cat-operaciones-rrhh-mi-recurso-humano' });
        if (!role) return;
        renderNewRecordButton();
        await Promise.all([loadCostCenters(), loadJobPositions(), loadHrStatusCatalog(), loadAssignmentOptions()]);
        await refreshTable();
    } catch (err) {
        console.error('Mi Recurso Humano failed to initialize:', err);
    }
})();

const DEPARTMENT_LABEL_KEYS = {
    'steering-committee': 'menu.steeringCommittee',
    'general-management': 'menu.generalManagement',
    'management-control': 'menu.managementControl',
    'supply-chain': 'menu.supplyChain',
    purchasing: 'menu.purchasing',
    commercial: 'menu.commercial',
    marketing: 'menu.marketing',
    'human-resources': 'menu.humanResources',
    accounting: 'menu.accounting',
    finance: 'menu.finance',
    certifications: 'menu.certifications',
    'information-technology': 'menu.informationTechnology', analysis: 'menu.analysis', 'my-customers': 'menu.myCustomers', training: 'menu.training',
};

function pad(n, len = 2) {
    return String(n).padStart(len, '0');
}

function textCell(key, value) {
    const td = document.createElement('td');
    td.dataset.col = key;
    td.textContent = value || '—';
    return td;
}

// The 13 "Control Interno" columns — same as textCell, plus the muted
// col-system class that visually sets them apart (see OpTransVolCombustible.js,
// the original example this mirrors).
function textCellSystem(key, value) {
    const td = textCell(key, value);
    td.classList.add('col-system');
    return td;
}
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
function buildSystemCells(record) {
    return SYSTEM_COLUMN_KEYS.map((key) => textCellSystem(key, record[key]));
}

const TABLE_KEY = 'mi-recurso-humano';

// Whether `key` (a PATCH bodyKey, e.g. "area") has an outstanding approval
// request on this specific worker — comes straight from the server's GET
// response (see getPendingColumnsByRecord in db.js), never decided
// client-side.
function isPending(worker, key) {
    return (worker.pendingFields || []).includes(key);
}

async function patchWorker(id, patch) {
    try {
        const res = await fetch(`/api/business/hr-workers/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(patch),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            Dashboard.showToast(body.message || Dashboard.t('admin.saveError'), 'error');
            await refreshTable();
            return false;
        }
        const body = await res.json().catch(() => ({}));
        if (body.rejectedFields?.length) {
            Dashboard.showToast(`${Dashboard.t('main.fieldLocked')}: ${body.rejectedFields.map((fk) => Dashboard.t(fk)).join(', ')}`, 'warning');
        } else if (body.pendingFields?.length) {
            Dashboard.showToast(`${Dashboard.t('main.changePending')}: ${body.pendingFields.map((fk) => Dashboard.t(fk)).join(', ')}`, 'info');
        }
        await refreshTable();
        return true;
    } catch (err) {
        console.error('Mi Recurso Humano: failed to save change', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
        await refreshTable();
        return false;
    }
}

// --- Centros de Costo (for the Cost Center column/field — reused catalog,
// not owned by this screen) --------------------------------------------
let costCenters = [];
async function loadCostCenters() {
    try {
        const res = await fetch('/api/business/cost-centers', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        costCenters = data.costCenters || [];
    } catch (err) {
        console.error('Mi Recurso Humano: failed to load cost centers', err);
        costCenters = [];
    }
}
// allowedIds: optional array of cost center ids to restrict the options to
// (see the Puesto -> Centro de Costos wiring below) — omitted/null shows
// every cost center, same as before this existed.
function populateCostCenterSelect(select, selectedId, allowedIds) {
    select.innerHTML = '';
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = Dashboard.t('main.hrNoCostCenter');
    select.appendChild(noneOpt);
    costCenters
        .filter((cc) => !allowedIds || allowedIds.includes(cc.id))
        .forEach((cc) => {
            const opt = document.createElement('option');
            opt.value = cc.id;
            opt.textContent = `${cc.code} - ${cc.name}`;
            select.appendChild(opt);
        });
    select.value = selectedId ? String(selectedId) : '';
}

// --- Puestos de Trabajo (for the Puesto field — reused catalog, managed
// from Business-PuestosTrabajo.html, not owned by this screen). Only
// 'active' positions are offered here — a retired one stays on whichever
// worker already had it (position isn't inline-editable after creation),
// it just stops being selectable for anyone new.
let jobPositions = [];
async function loadJobPositions() {
    try {
        const res = await fetch('/api/business/job-positions', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        jobPositions = (data.jobPositions || []).filter((jp) => jp.status === 'active');
    } catch (err) {
        console.error('Mi Recurso Humano: failed to load job positions', err);
        jobPositions = [];
    }
}
// Option value is the Puesto's id (not its name) -- createHrWorker needs the
// real id to link job_position_id (see db.js), which is what Roles' own
// per-Puesto permissions key off. position (the frozen text label sent
// alongside it) is still derived from this same selection at save time.
function populateJobPositionSelect(select) {
    select.innerHTML = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = Dashboard.t('main.fuelSelectReason');
    select.appendChild(placeholder);
    jobPositions.forEach((jp) => {
        const opt = document.createElement('option');
        opt.value = jp.id;
        opt.textContent = jp.name;
        select.appendChild(opt);
    });
}

// --- Estatus RH (for the Estatus column/filter — reused catalog, managed
// from Business-EstatusRH.html, not owned by this screen). Only 'active'
// entries are offered here, same "retired one stays on whoever already had
// it" reasoning as Puestos de Trabajo above; the filter dropdown gets the
// same list appended at runtime since it's no longer a fixed Activo/
// Inactivo pair.
let hrStatusCatalog = [];
async function loadHrStatusCatalog() {
    try {
        const res = await fetch('/api/business/hr-status-catalog', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        hrStatusCatalog = (data.hrStatuses || []).filter((s) => s.status === 'active');
    } catch (err) {
        console.error('Mi Recurso Humano: failed to load HR status catalog', err);
        hrStatusCatalog = [];
    }
    populateHrStatusFilterOptions();
}
function populateHrStatusFilterOptions() {
    const select = document.getElementById('filter-status');
    if (!select) return;
    const current = select.value;
    select.querySelectorAll('option:not([value=""])').forEach((opt) => opt.remove());
    hrStatusCatalog.forEach((s) => {
        const opt = document.createElement('option');
        opt.value = String(s.id);
        opt.textContent = s.name;
        select.appendChild(opt);
    });
    select.value = current;
}

// A Puesto is enabled for 'all' cost centers or a specific set (see
// Business-PuestosTrabajo.js) — null here means "no restriction", not
// "empty set", so callers can tell the two apart.
function jobPositionCostCenterIds(jp) {
    if (!jp) return null;
    const raw = jp.cost_center_scope;
    if (!raw || raw === 'all') return null;
    try {
        const ids = JSON.parse(raw);
        return Array.isArray(ids) ? ids : null;
    } catch {
        return null;
    }
}

// --- Departamento(s) Asignado(s) — siempre un reflejo del Puesto de la persona
// (ver getJobPositionDepartments en db.js); en «Nuevo Registro» ya no se
// muestra (no se elige ahí y no hacía nada): se asigna después.
function formatDepartments(departments) {
    if (!departments || !departments.length) return '—';
    return departments.map((d) => Dashboard.t(DEPARTMENT_LABEL_KEYS[d] || d)).join(', ');
}

// Empty-state row shown when the table has zero workers — mirrors the
// static placeholder from OpRRHHMiRecursoHumano.html so deleting the last
// remaining row doesn't leave a headerless-looking empty tbody.
function ensureEmptyState() {
    const tbody = getTbody();
    if (tbody.querySelectorAll('tr').length) return;
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = getTbody().closest('table').querySelectorAll('thead tr:last-child th').length || 14;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}

// No hard-delete -- a worker leaving is a Rescisión de Contrato Estatus
// (see Business-EstatusRH.html), same "Activar/Desactivar only" rule as
// clients/cost centers/sectors, so their record_code/history/username
// stay intact instead of leaving a hole. buildStatusCell's own <select>
// (right below) is the only way to change that now.
function buildActionsCell(worker) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const historyBtn = document.createElement('button');
    historyBtn.type = 'button';
    historyBtn.className = 'admin-icon-btn';
    historyBtn.setAttribute('data-help-key', 'changeHistory');
    historyBtn.setAttribute('aria-label', Dashboard.t('main.changeHistoryTitleRecord'));
    historyBtn.title = Dashboard.t('main.changeHistoryTitleRecord');
    historyBtn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    historyBtn.addEventListener('click', () => Dashboard.openChangeHistory(TABLE_KEY, worker.id));
    td.appendChild(historyBtn);
    return td;
}

// Estatus — a real <select> sourced from the client's own Estatus RH
// catalog (Business-EstatusRH.html), always live in the cell (not
// click-to-edit), defaulting to Activo since a worker is, by definition,
// active the moment they're registered — still changeable inline
// afterwards. Picking an entry marked "Inactivo" in that catalog (e.g.
// Rescisión de Contrato) also revokes the worker's own login (see
// updateHrWorker's cascade in db.js) — the row refresh after the PATCH
// picks up the new Estado de Usuario automatically.
function formatStartDate(iso) {
    const [year, month, day] = String(iso).split('-').map(Number);
    return year && month && day ? `${pad(day)}/${pad(month)}/${year}` : String(iso);
}
// Puesto: con puesto es texto (no se cambia desde la fila: sus permisos por Puesto dependen de él); si la persona se dio de alta sin puesto, se elige aquí mismo.
function buildPositionCell(worker) {
    if (worker.jobPositionId || worker.position) return textCell('colHrPosition', worker.position);
    const td = document.createElement('td');
    td.dataset.col = 'colHrPosition';
    const select = document.createElement('select');
    select.className = 'editable-cell-select'; select.setAttribute('data-help-key', 'rrhh_puesto'); select.setAttribute('aria-label', Dashboard.t('main.colHrPosition'));
    populateJobPositionSelect(select);
    select.disabled = isPending(worker, 'position') || !Dashboard.canEditField(TABLE_KEY, 'colHrPosition', '');
    if (select.disabled) select.title = Dashboard.t(isPending(worker, 'position') ? 'main.changePending' : 'main.fieldLocked');
    select.addEventListener('change', () => { if (select.value) patchWorker(worker.id, { jobPositionId: Number(select.value) }); });
    td.appendChild(select);
    return td;
}

function buildStatusCell(worker) {
    const td = document.createElement('td');
    td.dataset.col = 'colHrStatus';
    const select = document.createElement('select');
    select.className = 'editable-cell-select'; select.setAttribute('data-help-key', 'rrhh_estatus'); select.setAttribute('aria-label', Dashboard.t('main.colHrStatus'));
    hrStatusCatalog.forEach((s) => {
        const opt = document.createElement('option');
        opt.value = String(s.id);
        opt.textContent = s.name;
        select.appendChild(opt);
    });
    select.value = worker.hrStatusId ? String(worker.hrStatusId) : '';
    select.disabled = isPending(worker, 'hrStatusId') || !Dashboard.canEditField(TABLE_KEY, 'colHrStatus', worker.hrStatusName || '');
    if (select.disabled) select.title = Dashboard.t(isPending(worker, 'hrStatusId') ? 'main.changePending' : 'main.fieldLocked');
    // Vista previa de impacto (Modelo vivo, pieza 3): enseña qué pasa con el nuevo estatus; si se cancela, el selector regresa al que tenía.
    select.addEventListener('change', async () => {
        const next = Number(select.value);
        const answer = await ImpactPreview.confirm({ change: 'personStatus', id: worker.id, statusId: next, apply: Dashboard.t('main.chgApplyStatus') });
        if (answer === false) { select.value = worker.hrStatusId ? String(worker.hrStatusId) : ''; return; }
        patchWorker(worker.id, { hrStatusId: next });
    });
    td.appendChild(select);
    return td;
}

// --- Asignación a laborar (clasificación de 3 columnas): dónde va a operar la persona, EN CADENA y de lo que el cliente tiene contratado ------------------
// Sitios -> Centros de costos, y aparte Departamentos -> Áreas. Cada una se puede dejar sin elegir, elegir uno, varios o TODOS; no hay áreas sin departamentos ni centros sin sitios (el sitio es lo mínimo del alta: el departamento se asigna después), y los centros que salen son los de los sitios
// elegidos. El servidor vuelve a revisar la cadena (resolveHrAssignment en db.js). Valores: null (sin asignar), 'all' o un arreglo (departamentos: claves; sitios: códigos de sitio; centros: ids).
let assignmentOptions = { departments: [], areas: {}, sites: [], costCenters: [], lockedCostCenters: [] };
async function loadAssignmentOptions() {
    try {
        const res = await fetch('/api/business/hr-assignment-options', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        assignmentOptions = await res.json();
    } catch (err) {
        console.error('Mi Recurso Humano: failed to load the assignment options', err);
        assignmentOptions = { departments: [], areas: {}, sites: [], costCenters: [], lockedCostCenters: [] };
    }
}
const ASSIGN_KINDS = {
    departments: { col: 'colHrAsigDepartamentos', field: 'assignedDepartments', titleKey: 'main.hrAssignTitleDepartments', helpKey: 'hrAssignDepartments' },
    areas: { col: 'colHrAsigAreas', field: 'assignedAreas', titleKey: 'main.hrAssignTitleAreas', helpKey: 'hrAssignAreas' },
    sites: { col: 'colHrAsigSitios', field: 'assignedSites', titleKey: 'main.hrAssignTitleSites', helpKey: 'hrAssignSites' },
    costCenters: { col: 'colHrAsigCentros', field: 'assignedCostCenters', titleKey: 'main.hrAssignTitleCenters', helpKey: 'hrAssignCenters' },
};
// Un área se guarda como «departamento/área»; se lee «Cadena de Suministro › C. Distribución».
function areaOptionLabel(value) {
    const [dept, ...rest] = String(value).split('/');
    const areaId = rest.join('/');
    const area = ((assignmentOptions.areas || {})[dept] || []).find((a) => a.id === areaId);
    return `${Dashboard.t(DEPARTMENT_LABEL_KEYS[dept] || dept)} › ${area ? Dashboard.t(area.labelKey, area.labelParams) : areaId}`;
}
function assignOptionLabel(kind, value) {
    if (kind === 'departments') return Dashboard.t(DEPARTMENT_LABEL_KEYS[value] || value);
    if (kind === 'areas') return areaOptionLabel(value);
    if (kind === 'sites') {
        const site = assignmentOptions.sites.find((x) => x.code === value);
        return site ? `${site.code}${site.sucursal ? ` · ${site.sucursal}` : ''}` : String(value);
    }
    const center = assignmentOptions.costCenters.find((x) => x.id === value);
    return center ? `${center.code} - ${center.name}` : String(value);
}
// Lo que se puede elegir en ese eslabón para esta persona: los departamentos contratados, los sitios del cliente y los centros de los sitios que ya tiene elegidos.
function assignChoicesFor(kind, worker) {
    if (kind === 'departments') return assignmentOptions.departments.map((value) => ({ value, label: assignOptionLabel(kind, value) }));
    if (kind === 'sites') return assignmentOptions.sites.map((site) => ({ value: site.code, label: assignOptionLabel(kind, site.code) }));
    // Las áreas son las de los departamentos que ya tiene elegidos (en el orden de los departamentos contratados).
    if (kind === 'areas') {
        const chosen = worker.assignedDepartments === 'all' ? assignmentOptions.departments : (Array.isArray(worker.assignedDepartments) ? assignmentOptions.departments.filter((d) => worker.assignedDepartments.includes(d)) : []);
        return chosen.flatMap((dept) => ((assignmentOptions.areas || {})[dept] || []).map((a) => ({ value: `${dept}/${a.id}`, label: areaOptionLabel(`${dept}/${a.id}`) })));
    }
    const sites = worker.assignedSites;
    return assignmentOptions.costCenters
        .filter((cc) => sites === 'all' || (Array.isArray(sites) && sites.includes(cc.siteCode)))
        .map((cc) => ({ value: cc.id, label: assignOptionLabel(kind, cc.id) }));
}
// Los centros de costos que ESTA persona no puede tener todavía y por qué, para mostrarlos bloqueados: el sitio del centro no está entre los que ya eligió, no tiene Código del sitio o está inactivo.
function lockedCenterChoices(worker) {
    const sites = worker.assignedSites;
    const siteChosen = (cc) => sites === 'all' || (Array.isArray(sites) && sites.includes(cc.siteCode));
    const byCode = (a, b) => String(a.code).localeCompare(String(b.code));
    const notChosen = assignmentOptions.costCenters.filter((cc) => !siteChosen(cc)).map((cc) => ({ code: cc.code, name: cc.name, reason: 'siteNotChosen' }));
    const other = (assignmentOptions.lockedCostCenters || []).map((cc) => ({ code: cc.code, name: cc.name, reason: cc.reason }));
    return [...notChosen, ...other].sort(byCode);
}
function assignSummary(kind, value) {
    if (value === 'all') return Dashboard.t('main.hrAssignAll');
    if (!Array.isArray(value) || !value.length) return '';
    return value.map((v) => assignOptionLabel(kind, v)).join(', ');
}
function buildAssignmentCell(worker, kind) {
    const meta = ASSIGN_KINDS[kind];
    const td = document.createElement('td');
    td.dataset.col = meta.col;
    const summary = assignSummary(kind, worker[meta.field]);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'data-table-select data-table-select-btn';
    btn.setAttribute('data-help-key', meta.helpKey);
    btn.textContent = summary || Dashboard.t('main.hrAssignPick');
    btn.classList.toggle('data-table-select-empty', !summary);
    btn.title = summary || '';
    btn.disabled = isPending(worker, meta.field) || !Dashboard.canEditField(TABLE_KEY, meta.col, summary);
    if (btn.disabled) btn.title = Dashboard.t(isPending(worker, meta.field) ? 'main.changePending' : 'main.fieldLocked');
    btn.addEventListener('click', () => openAssignModal(worker, kind));
    td.appendChild(btn);
    return td;
}
// Al cambiar un eslabón los de abajo se ajustan: sin departamentos no hay áreas; al quitar un sitio se quitan sus centros. Devuelve solo lo que cambia (mismo formato que el PATCH) y si se quitó algo que dependía.
function buildAssignmentPatch(worker, kind, value) {
    const current = { departments: worker.assignedDepartments, areas: worker.assignedAreas, sites: worker.assignedSites, costCenters: worker.assignedCostCenters };
    const next = { ...current, [kind]: value };
    if (kind === 'departments' && !value) next.areas = null;
    // Al quitar un departamento se quitan sus áreas (las que quedan son las de los departamentos que siguen elegidos).
    if (kind === 'departments' && value && Array.isArray(next.areas)) {
        const chosen = value === 'all' ? assignmentOptions.departments : value;
        const kept = next.areas.filter((a) => chosen.includes(String(a).split('/')[0]));
        next.areas = kept.length ? kept : null;
    }
    if (kind === 'sites') {
        if (!value) next.costCenters = null;
        else if (Array.isArray(next.costCenters)) {
            const allowed = new Set(assignmentOptions.costCenters.filter((cc) => value === 'all' || value.includes(cc.siteCode)).map((cc) => cc.id));
            const kept = next.costCenters.filter((id) => allowed.has(id));
            next.costCenters = kept.length ? kept : null;
        }
    }
    const names = { departments: 'assignedDepartments', areas: 'assignedAreas', sites: 'assignedSites', costCenters: 'assignedCostCenters' };
    const patch = {};
    let removedDependent = false;
    Object.keys(names).forEach((k) => {
        if (JSON.stringify(next[k]) === JSON.stringify(current[k])) return;
        patch[names[k]] = next[k];
        if (k !== kind && current[k]) removedDependent = true;
    });
    return { patch, removedDependent };
}
let assignModalEl = null;
function ensureAssignModal() {
    if (assignModalEl) return assignModalEl;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.hidden = true;
    overlay.innerHTML = '<div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="hr-assign-title"><h3 id="hr-assign-title"></h3><ul class="logout-mode-list" id="hr-assign-list"></ul>'
        + '<div class="admin-form-actions" style="margin-top: 1.25rem;"><button type="button" class="btn" id="hr-assign-save"></button><button type="button" class="btn btn-secondary" id="hr-assign-cancel"></button></div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) overlay.hidden = true; });
    overlay.querySelector('#hr-assign-cancel').addEventListener('click', () => { overlay.hidden = true; });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !overlay.hidden) overlay.hidden = true; });
    assignModalEl = overlay;
    return overlay;
}
function openAssignModal(worker, kind) {
    const meta = ASSIGN_KINDS[kind];
    if (kind === 'areas' && !worker.assignedDepartments) { Dashboard.showToast(Dashboard.t('main.hrAssignNeedDepartments'), 'warning'); return; }
    if (kind === 'costCenters' && !worker.assignedSites) { Dashboard.showToast(Dashboard.t('main.hrAssignNeedSites'), 'warning'); return; }
    const overlay = ensureAssignModal();
    const choices = assignChoicesFor(kind, worker);
    const current = worker[meta.field];
    overlay.querySelector('#hr-assign-title').textContent = `${Dashboard.t(meta.titleKey)} — ${worker.fullName}`;
    const list = overlay.querySelector('#hr-assign-list');
    list.innerHTML = '';
    const checkboxes = [];
    let allBox = null;
    const addRow = (label, checked, onChange, helpKey = 'rrhh_asignarOpcion') => {
        const li = document.createElement('li');
        const row = document.createElement('label');
        row.className = 'logout-mode-option'; row.setAttribute('data-help-key', helpKey);
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = checked;
        box.addEventListener('change', onChange);
        const span = document.createElement('span');
        span.textContent = label;
        row.append(box, span);
        li.appendChild(row);
        list.appendChild(li);
        return box;
    };
    if (!choices.length) {
        const empty = document.createElement('li');
        empty.className = 'layout-muted';
        empty.textContent = Dashboard.t('main.hrAssignNoOptions');
        list.appendChild(empty);
    } else {
        allBox = addRow(Dashboard.t('main.hrAssignAll'), current === 'all' || (Array.isArray(current) && choices.every((c) => current.includes(c.value))), () => { checkboxes.forEach((b) => { b.checked = allBox.checked; }); }, 'rrhh_asignarTodos');
        choices.forEach((choice) => {
            const box = addRow(choice.label, current === 'all' || (Array.isArray(current) && current.includes(choice.value)), () => { allBox.checked = checkboxes.every((b) => b.checked); });
            box.dataset.value = String(choice.value);
            checkboxes.push(box);
        });
    }
    // Lo que no se puede elegir se ve igual, bloqueado y con su motivo (así no hay que adivinar por qué falta un centro).
    if (kind === 'costCenters') {
        lockedCenterChoices(worker).forEach((cc) => {
            const li = document.createElement('li');
            const row = document.createElement('label');
            row.className = 'logout-mode-option hr-assign-locked'; row.setAttribute('data-help-key', 'rrhh_asignarBloqueada');
            row.title = Dashboard.t(`main.hrAssignLockHint_${cc.reason}`);
            const box = document.createElement('input');
            box.type = 'checkbox';
            box.disabled = true;
            const span = document.createElement('span');
            span.textContent = `${cc.code} - ${cc.name}`;
            const tag = document.createElement('span');
            tag.className = 'hr-assign-lock-tag';
            tag.textContent = Dashboard.t(`main.hrAssignLock_${cc.reason}`);
            row.append(box, span, tag);
            li.appendChild(row);
            list.appendChild(li);
        });
    }
    const saveBtn = overlay.querySelector('#hr-assign-save');
    saveBtn.textContent = Dashboard.t('admin.save');
    overlay.querySelector('#hr-assign-cancel').textContent = Dashboard.t('admin.cancel');
    saveBtn.disabled = !choices.length;
    saveBtn.onclick = async () => {
        const picked = choices.filter((c, i) => checkboxes[i].checked).map((c) => c.value);
        const value = picked.length && picked.length === choices.length ? 'all' : (picked.length ? picked : null);
        const { patch, removedDependent } = buildAssignmentPatch(worker, kind, value);
        if (!Object.keys(patch).length) { overlay.hidden = true; return; }
        if (removedDependent && !(await Dashboard.confirm(Dashboard.t('main.hrAssignCascadeConfirm')))) return;
        overlay.hidden = true;
        await patchWorker(worker.id, patch);
    };
    overlay.hidden = false;
}
// Los departamentos de la persona para el filtro de la pantalla: los que se le asignaron (todos los contratados si es «todos») y, mientras no tenga asignación, los de su Puesto.
function workerDepartments(worker) {
    if (worker.assignedDepartments === 'all') return assignmentOptions.departments;
    if (Array.isArray(worker.assignedDepartments)) return worker.assignedDepartments;
    return worker.departments || [];
}

// Usuario / Estado de Usuario — the login account auto-created alongside
// this worker (see createHrWorker). Estado de Usuario shows Activo/
// Inactivo plus an "Activar" icon that issues a brand-new password (see
// activateHrWorkerUser) — the only place that ever happens, shown exactly
// once in hr-credentials-modal.
function buildUserStatusCell(worker) {
    const td = document.createElement('td');
    td.dataset.col = 'colHrUserStatus';
    // En espera (Modelo vivo, pieza 2c): se dio de alta con la compañía en implementación y recibe su acceso al liberarla; mientras tanto no se activa
    if (worker.accessWaiting) {
        const waiting = document.createElement('span');
        waiting.className = 'admin-badge admin-badge-suspendido';
        waiting.textContent = Dashboard.t('main.hrAccessWaiting');
        const hint = document.createElement('button');
        hint.type = 'button';
        hint.className = 'admin-icon-btn';
        hint.disabled = true;
        hint.innerHTML = '<i class="bx bx-time-five" aria-hidden="true"></i>';
        hint.setAttribute('aria-label', Dashboard.t('main.hrAccessWaitingHint'));
        hint.title = Dashboard.t('main.hrAccessWaitingHint');
        hint.setAttribute('data-help-key', 'hrAccessWaiting');
        td.append(waiting, hint);
        return td;
    }
    const badge = document.createElement('span');
    badge.className = `admin-badge admin-badge-${worker.userActive ? 'activo' : 'inactivo'}`;
    badge.textContent = Dashboard.t(worker.userActive ? 'main.filterActive' : 'main.filterInactive');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.innerHTML = `<i class="bx ${worker.userActive ? 'bx-key' : 'bx-check-shield'}" aria-hidden="true"></i>`;
    btn.setAttribute('aria-label', Dashboard.t(worker.userActive ? 'main.hrResetPassword' : 'main.hrActivateUser'));
    btn.title = Dashboard.t(worker.userActive ? 'main.hrResetPassword' : 'main.hrActivateUser');
    btn.setAttribute('data-help-key', worker.userActive ? 'hrResetPassword' : 'hrActivateUser');
    btn.addEventListener('click', () => activateWorkerUser(worker.id));
    td.append(badge, btn);
    return td;
}

// Builds one <tr> from a worker record as returned by the API (GET, POST or
// freshly created) — the single source of truth for row markup.
function buildRow(worker) {
    // Fecha de ingreso: opcional en el alta. Con fecha es texto (como siempre); sin ella se llena aquí mismo, directo en la celda.
    const tdStart = worker.startDate
        ? textCell('colHrStartDate', formatStartDate(worker.startDate))
        : (() => {
            const cell = document.createElement('td');
            cell.dataset.col = 'colHrStartDate';
            Dashboard.attachInlineEdit(cell, {
                value: '', inputType: 'date', tableKey: TABLE_KEY, colKey: 'colHrStartDate',
                pending: isPending(worker, 'startDate'),
                formatDisplay: formatStartDate,
                onCommit: (val) => { if (val) patchWorker(worker.id, { startDate: val }); },
            });
            return cell;
        })();

    const tdEmail = document.createElement('td');
    tdEmail.dataset.col = 'colHrEmail';
    Dashboard.attachInlineEdit(tdEmail, {
        value: worker.email || '', inputType: 'email', tableKey: TABLE_KEY, colKey: 'colHrEmail',
        pending: isPending(worker, 'email'),
        onCommit: (val) => patchWorker(worker.id, { email: val }),
    });

    const tdPersonalEmail = document.createElement('td');
    tdPersonalEmail.dataset.col = 'colHrPersonalEmail';
    Dashboard.attachInlineEdit(tdPersonalEmail, {
        value: worker.personalEmail || '', inputType: 'email', tableKey: TABLE_KEY, colKey: 'colHrPersonalEmail',
        pending: isPending(worker, 'personalEmail'),
        onCommit: (val) => patchWorker(worker.id, { personalEmail: val }),
    });

    const tdPhone = document.createElement('td');
    tdPhone.dataset.col = 'colHrPhone';
    Dashboard.attachInlineEdit(tdPhone, {
        value: worker.phone || '', inputType: 'tel', tableKey: TABLE_KEY, colKey: 'colHrPhone',
        pending: isPending(worker, 'phone'),
        onCommit: (val) => patchWorker(worker.id, { phone: val }),
    });

    const tr = document.createElement('tr');
    tr.dataset.recordId = String(worker.id);
    tr.dataset.departments = JSON.stringify(workerDepartments(worker));
    tr.dataset.hrStatusId = worker.hrStatusId ? String(worker.hrStatusId) : '';
    tr.append(
        ...buildSystemCells(worker),
        textCell('colHrDbId', worker.dbId),
        textCell('colHrRecordId', worker.recordCode || String(worker.recordNumber)),
        textCell('colHrFullName', worker.fullName),
        buildPositionCell(worker),
        tdStart,
        buildAssignmentCell(worker, 'departments'),
        buildAssignmentCell(worker, 'areas'),
        buildAssignmentCell(worker, 'sites'),
        buildAssignmentCell(worker, 'costCenters'),
        tdEmail,
        tdPersonalEmail,
        tdPhone,
        buildStatusCell(worker),
        textCell('colHrUsername', worker.username),
        buildUserStatusCell(worker),
        buildActionsCell(worker),
    );
    // Row-editable legend (see Dashboard.js renderDataTableColumnControls) —
    // same reasoning as OpTransVolCombustible.js: a row counts as editable
    // if attachInlineEdit resolved at least one cell as unlocked, or a
    // <select>/click-to-edit cell isn't disabled/locked.
    tr.classList.toggle(
        'data-table-row-editable',
        !!tr.querySelector('td.editable-cell') || !!tr.querySelector('select:not(:disabled)') || !!tr.querySelector('.data-table-select-btn:not(:disabled)'),
    );
    return tr;
}

function getTbody() {
    return document.querySelector('[data-table-id="mi-recurso-humano"] table.data-table').tBodies[0];
}

async function refreshTable() {
    // Skip while the user has an <input> open in a different cell — this now
    // runs after every patch (not just failures), see OpTransVolCombustible.js's
    // refreshTable for the full rationale.
    const tbody = getTbody();
    if (tbody.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    try {
        const res = await fetch('/api/business/hr-workers', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const { workers } = await res.json();
        tbody.innerHTML = '';
        if (!workers.length) { ensureEmptyState(); return; }
        workers.forEach((worker) => tbody.appendChild(buildRow(worker)));
        applyHrFilters();
    } catch (err) {
        console.error('Mi Recurso Humano: failed to load records', err);
    }
}

// Filtro panel (see Dashboard.js for the Filtrar/Limpiar toolbar buttons and
// the generic open/close wiring — this page only owns what the fields mean).
// Client-side row hiding, re-applied after every refreshTable() so a filter
// stays active across inline edits instead of silently resetting.
function getHrFilterValues() {
    return {
        text: (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase(),
        department: document.getElementById('filter-department')?.value || '',
        status: document.getElementById('filter-status')?.value || '',
    };
}
function hrRowMatchesFilters(tr, filters) {
    if (filters.text) {
        const haystack = ['colHrFullName', 'colHrPosition', 'colHrEmail', 'colHrPhone']
            .map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '')
            .join(' ');
        if (!haystack.includes(filters.text)) return false;
    }
    if (filters.department) {
        const departments = JSON.parse(tr.dataset.departments || '[]');
        if (!departments.includes(filters.department)) return false;
    }
    if (filters.status && tr.dataset.hrStatusId !== filters.status) return false;
    return true;
}
function applyHrFilters() {
    const filters = getHrFilterValues();
    getTbody().querySelectorAll('tr').forEach((tr) => {
        if (tr.querySelector('td.data-table-empty-cell')) return;
        tr.hidden = !hrRowMatchesFilters(tr, filters);
    });
}
document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', applyHrFilters);
document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', applyHrFilters);

// --- "+ Nuevo Registro" ---------------------------------------------------
const newRecordModal = document.getElementById('new-record-modal');
const givenNamesInput = document.getElementById('new-record-given-names');
const surnamesInput = document.getElementById('new-record-surnames');
const emailInput = document.getElementById('new-record-email');
const personalEmailInput = document.getElementById('new-record-personal-email');
const positionInput = document.getElementById('new-record-position');
const startDateInput = document.getElementById('new-record-start-date');
const siteList = document.getElementById('new-record-sites');
const costCenterSelect = document.getElementById('new-record-cost-center');
const newRecordError = document.getElementById('new-record-error');
const newRecordSaveBtn = document.getElementById('new-record-save');
const newRecordCancelBtn = document.getElementById('new-record-cancel');

function closeNewRecordModal() {
    newRecordModal.hidden = true;
}

// Picking a Puesto narrows Centro de Costos down to whichever cost centers
// that position is enabled for (see jobPositionCostCenterIds) — a
// currently-selected cost center that falls outside the new set is
// cleared rather than silently kept. Attached once here (not inside
// openNewRecordModal, which re-runs every time the modal opens) so the
// listener never stacks duplicates.
positionInput.addEventListener('change', () => {
    refreshNewRecordCenters();
});

// Los sitios donde va a trabajar se eligen uno, varios o todos (la misma lista de casillas de «Asignación a laborar»). Es lo que se pide primero; el centro de costos es secundario y sale de esos sitios
// (y, si el Puesto lo limita, solo los centros de ese Puesto). Sin sitio elegido solo sale «Ninguno».
let siteBoxes = [];
let siteAllBox = null;
function populateSiteList() {
    siteList.innerHTML = '';
    siteBoxes = [];
    siteAllBox = null;
    const sites = assignmentOptions.sites || [];
    const addRow = (label, onChange, helpKey = 'rrhh_sitioAlta') => {
        const li = document.createElement('li');
        const row = document.createElement('label');
        row.className = 'logout-mode-option'; row.setAttribute('data-help-key', helpKey);
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.addEventListener('change', onChange);
        const span = document.createElement('span');
        span.textContent = label;
        row.append(box, span);
        li.appendChild(row);
        siteList.appendChild(li);
        return box;
    };
    if (!sites.length) {
        const empty = document.createElement('li');
        empty.className = 'layout-muted';
        empty.textContent = Dashboard.t('main.hrAssignNoOptions');
        siteList.appendChild(empty);
        return;
    }
    // «Todos» solo cuando hay más de un sitio; con uno solo basta su casilla.
    if (sites.length > 1) {
        siteAllBox = addRow(Dashboard.t('main.hrAssignAll'), () => {
            siteBoxes.forEach((b) => { b.checked = siteAllBox.checked; });
            refreshNewRecordCenters();
        }, 'rrhh_sitioAltaTodos');
    }
    sites.forEach((site) => {
        const box = addRow(assignOptionLabel('sites', site.code), () => {
            if (siteAllBox) siteAllBox.checked = siteBoxes.every((b) => b.checked);
            refreshNewRecordCenters();
        });
        box.dataset.value = site.code;
        siteBoxes.push(box);
    });
}
// Los códigos de sitio marcados, en el orden de la lista.
function pickedSites() {
    return siteBoxes.filter((b) => b.checked).map((b) => b.dataset.value);
}
function refreshNewRecordCenters() {
    const jp = jobPositions.find((p) => String(p.id) === positionInput.value);
    const byPosition = jobPositionCostCenterIds(jp);
    const sitesPicked = pickedSites();
    const bySite = sitesPicked.length ? (assignmentOptions.costCenters || []).filter((cc) => sitesPicked.includes(cc.siteCode)).map((cc) => cc.id) : [];
    const allowed = byPosition ? bySite.filter((id) => byPosition.includes(id)) : bySite;
    const currentValue = costCenterSelect.value ? Number(costCenterSelect.value) : null;
    populateCostCenterSelect(costCenterSelect, currentValue && allowed.includes(currentValue) ? currentValue : null, allowed);
}

function openNewRecordModal() {
    givenNamesInput.value = '';
    surnamesInput.value = '';
    emailInput.value = '';
    personalEmailInput.value = '';
    populateJobPositionSelect(positionInput);
    startDateInput.value = '';
    populateSiteList();
    // «Todos mis botones › Crear › + Nuevo Registro › Mi sitio ya puesto»: el alta ya trae el sitio (y el centro de costos) que la persona tiene elegido arriba, si es uno solo y está entre los que puede dar de alta
    if (Dashboard.getButtonMode && Dashboard.getButtonMode('createHr') === 'mine') {
        const code = Dashboard.getSingleSelectedSiteCode ? Dashboard.getSingleSelectedSiteCode() : null;
        const box = code ? siteBoxes.find((b) => b.dataset.value === code) : null;
        if (box) { box.checked = true; if (siteAllBox) siteAllBox.checked = siteBoxes.every((b) => b.checked); }
    }
    refreshNewRecordCenters();
    if (Dashboard.getButtonMode && Dashboard.getButtonMode('createHr') === 'mine' && pickedSites().length) {
        const ccId = Dashboard.getSingleSelectedCostCenterId ? Dashboard.getSingleSelectedCostCenterId() : null;
        if (ccId && Array.from(costCenterSelect.options).some((o) => Number(o.value) === Number(ccId))) costCenterSelect.value = String(ccId);
    }
    newRecordError.hidden = true;
    newRecordModal.hidden = false;
    givenNamesInput.focus();
}

async function saveNewRecord() {
    // Lo único obligatorio: nombre, apellido y sitio; el mensaje dice cuáles faltan.
    const sitesPicked = pickedSites();
    const missing = [['main.hrGivenNames', givenNamesInput.value], ['main.hrSurnames', surnamesInput.value], ['main.hrNewRecordSite', sitesPicked.length ? 'ok' : '']]
        .filter(([, value]) => !value.trim()).map(([key]) => Dashboard.t(key));
    if (missing.length) {
        newRecordError.textContent = Dashboard.t('main.hrNewRecordMissing', { fields: missing.join(', ') });
        newRecordError.hidden = false;
        return;
    }
    newRecordError.hidden = true;
    newRecordSaveBtn.disabled = true;
    const jobPositionId = Number(positionInput.value) || null;
    const selectedJobPosition = jobPositions.find((p) => p.id === jobPositionId);
    try {
        const res = await fetch('/api/business/hr-workers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                givenNames: givenNamesInput.value.trim(),
                surnames: surnamesInput.value.trim(),
                // todos los sitios marcados = «todos» (como en la lista de Asignación a laborar: los que se contraten después también entran)
                siteCodes: sitesPicked.length > 1 && sitesPicked.length === (assignmentOptions.sites || []).length ? 'all' : sitesPicked,
                email: emailInput.value.trim(),
                personalEmail: personalEmailInput.value.trim(),
                position: selectedJobPosition?.name || '',
                jobPositionId,
                startDate: startDateInput.value || '',
                costCenterId: costCenterSelect.value ? Number(costCenterSelect.value) : null,
            }),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            newRecordError.textContent = body.message || Dashboard.t('admin.saveError');
            newRecordError.hidden = false;
            return;
        }
        const { worker } = await res.json();
        const tbody = getTbody();
        const emptyRow = tbody.querySelector('td.data-table-empty-cell')?.closest('tr');
        if (emptyRow) emptyRow.remove();
        tbody.appendChild(buildRow(worker));
        closeNewRecordModal();
        Dashboard.showToast(Dashboard.t('main.recordSaved'), 'success');
    } catch (err) {
        newRecordError.textContent = Dashboard.t('admin.saveError');
        newRecordError.hidden = false;
    } finally {
        newRecordSaveBtn.disabled = false;
    }
}

newRecordSaveBtn.addEventListener('click', saveNewRecord);
newRecordCancelBtn.addEventListener('click', closeNewRecordModal);
newRecordModal.addEventListener('click', (event) => {
    if (event.target === newRecordModal) closeNewRecordModal();
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !newRecordModal.hidden) closeNewRecordModal();
});

// --- Activar Usuario / credenciales generadas -----------------------------
// The password only ever exists in this modal's own memory (never stored
// anywhere recoverable server-side — see activateHrWorkerUser's comment in
// db.js), so "Mostrar"/"Reenviar correo" both work purely off `current`
// below; neither survives a Close or page reload.
const credentialsModal = document.getElementById('hr-credentials-modal');
const credentialsUsername = document.getElementById('hr-credentials-username');
const credentialsPassword = document.getElementById('hr-credentials-password');
const credentialsReveal = document.getElementById('hr-credentials-reveal');
const credentialsEmailSent = document.getElementById('hr-credentials-email-sent');
const credentialsEmailTo = document.getElementById('hr-credentials-email-to');
const credentialsEmailFailed = document.getElementById('hr-credentials-email-failed');
const credentialsResendBtn = document.getElementById('hr-credentials-resend');
const credentialsCloseBtn = document.getElementById('hr-credentials-close');
let currentCredentials = null;
let credentialsRevealed = false;

function renderCredentialsPassword(revealed) {
    credentialsPassword.textContent = revealed ? currentCredentials.password : '••••••••••••';
    credentialsReveal.textContent = Dashboard.t(revealed ? 'admin.hidePassword' : 'admin.showPassword');
}

function showCredentials(workerId, generated) {
    currentCredentials = { workerId, username: generated.username, password: generated.password };
    credentialsRevealed = false;
    credentialsUsername.textContent = generated.username;
    const emailKnown = !!generated.emailTo;
    credentialsEmailSent.hidden = !(emailKnown && generated.emailSent);
    credentialsEmailFailed.hidden = !!generated.emailSent;
    credentialsEmailTo.textContent = generated.emailTo || '';
    credentialsReveal.hidden = !generated.emailSent;
    renderCredentialsPassword(!generated.emailSent);
    credentialsModal.hidden = false;
}

credentialsReveal.addEventListener('click', () => {
    credentialsRevealed = !credentialsRevealed;
    renderCredentialsPassword(credentialsRevealed);
});

// Security review, 2026-09-28 (finding #03): this used to resend the exact
// username/password the browser had cached, sent back up in the request
// body -- the server trusted whatever text the caller posted as "the
// credentials". Since the plaintext password is never stored server-side
// (only its hash), the only honest fix is for this to reissue a brand-new
// password itself (server-generated, same as Activar) and send that --
// req.body carries nothing now. That means clicking "Reenviar correo" more
// than once invalidates the previous password each time, same as clicking
// Activar again would.
credentialsResendBtn.addEventListener('click', async () => {
    if (!currentCredentials) return;
    credentialsResendBtn.disabled = true;
    try {
        const res = await fetch(`/api/business/hr-workers/${currentCredentials.workerId}/resend-credentials-email`, {
            method: 'POST',
            credentials: 'include',
        });
        if (!res.ok) throw new Error('resend failed');
        const { generated } = await res.json();
        Dashboard.showToast(Dashboard.t(generated.emailSent ? 'main.changeSaved' : 'admin.saveError'), generated.emailSent ? 'success' : 'error');
        if (generated.emailSent) showCredentials(currentCredentials.workerId, generated);
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    } finally {
        credentialsResendBtn.disabled = false;
    }
});

async function activateWorkerUser(workerId) {
    try {
        const res = await fetch(`/api/business/hr-workers/${workerId}/activate-user`, { method: 'POST', credentials: 'include' });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            Dashboard.showToast(body.code === 'WAITING' ? Dashboard.t('main.hrAccessWaitingHint') : (body.message || Dashboard.t('admin.saveError')), 'error');
            return;
        }
        const { generated } = await res.json();
        showCredentials(workerId, generated);
        await refreshTable();
    } catch (err) {
        console.error('Mi Recurso Humano: failed to activate user', err);
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}
credentialsCloseBtn.addEventListener('click', () => {
    credentialsModal.hidden = true;
    currentCredentials = null;
});
credentialsModal.addEventListener('click', (event) => {
    if (event.target === credentialsModal) credentialsModal.hidden = true;
});

// Inserted at the LEFT of the zoom/pin/visibility toolbar Dashboard.js
// already builds for this table (see renderDataTableZoomControls) — that
// bar is the .data-table-wrapper's previousElementSibling once rendered.
function renderNewRecordButton() {
    const wrapper = document.querySelector('[data-table-id="mi-recurso-humano"]');
    const toolbar = wrapper?.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom')) return;
    if (toolbar.querySelector('.data-table-new-record-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'data-table-new-record-btn';
    btn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span data-i18n="main.newHireRecord">${Dashboard.t('main.newHireRecord')}</span>`;
    btn.addEventListener('click', openNewRecordModal);
    toolbar.prepend(btn);
}
