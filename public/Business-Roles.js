// ---------------------------------------------------------------------------
// "Roles" — Administración del Negocio: configure what each Puesto de
// Trabajo (job_positions, catalog owned by Business-PuestosTrabajo.html)
// grants by default, using the shared PermissionTree component. Anyone
// hired into a Puesto (Mi Recurso Humano) inherits exactly this set the
// moment their account activates — see hr_workers.job_position_id and
// getUserEffectiveGrants in db.js. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------

const tableBody = document.getElementById('job-positions-table-body');
const emptyMsg = document.getElementById('job-positions-empty');

const permissionsHeading = document.getElementById('permissions-heading');
const permissionsModal = document.getElementById('permissions-modal');
const treeContainer = document.getElementById('permission-tree-container');
const permissionsSaveBtn = document.getElementById('permissions-save');
const permissionsSaveStatus = document.getElementById('permissions-save-status');
const permissionsEqualizeBtn = document.getElementById('permissions-equalize-app');
permissionsEqualizeBtn.addEventListener('click', () => tree?.equalizeAllAppToWeb());
const permissionsFillMissingBtn = document.getElementById('permissions-fill-missing-app');
permissionsFillMissingBtn.addEventListener('click', () => tree?.fillAllMissingAppToWeb());

let jobPositions = [];
let selectedJobPositionId = null;
let tree = null;
let allowedSectionIds = null;
let costCenters = [];

async function loadContractedModules() {
    try {
        const res = await fetch('/api/business/contracted-modules', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        allowedSectionIds = data.moduleKeys || [];
    } catch {
        allowedSectionIds = [];
    }
}

async function loadCostCentersForTree() {
    try {
        const res = await fetch('/api/business/cost-centers', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        costCenters = data.costCenters || [];
    } catch {
        costCenters = [];
    }
}

const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];

// --- Orden y clasificación del perfil ----------------------------------------
// Mismo modal que el de los demás niveles (LevelLayoutModal.js). Lo que se cambia le llega a las personas con este puesto; restablecer vuelve a lo del administrador. Lo ve el
// administrador del cliente y quien tenga Personalizar para los perfiles que están debajo de él en el organigrama; sin Autorizar, el cambio se pide a su jefe.
const perfilLayoutModal = window.LevelLayoutModal.create({
    idPrefix: 'perfil-layout',
    titleKey: 'admin.layoutTitlePerfil',
    stateUrl: (jp) => `/api/business/level-layout/perfil/${jp.id}`,
    statusUrl: '/api/business/master-permission-status',
    costsUrl: null,
    subtitle: (jp) => jp.name || '',
    hintKey: 'admin.layoutDownHintPerfil',
    resetBodyKey: 'admin.layoutResetBodyPerfil',
    resetBodyRequestKey: 'admin.layoutResetBodyRequestPerfil',
});

function renderJobPositions() {
    tableBody.innerHTML = '';
    emptyMsg.hidden = jobPositions.length > 0;
    jobPositions.forEach((jp) => {
        const tr = document.createElement('tr');

        const tdName = document.createElement('td');
        tdName.dataset.col = 'name';
        tdName.textContent = jp.name;
        const tdAbbreviation = document.createElement('td');
        tdAbbreviation.dataset.col = 'abbreviation';
        tdAbbreviation.textContent = jp.abbreviation || '—';
        const tdStatus = document.createElement('td');
        tdStatus.dataset.col = 'status';
        const badge = document.createElement('span');
        badge.className = `admin-badge admin-badge-${jp.status === 'inactive' ? 'inactivo' : 'activo'}`;
        badge.textContent = Dashboard.t(jp.status === 'inactive' ? 'main.filterInactive' : 'main.filterActive');
        tdStatus.appendChild(badge);
        const systemCols = SYSTEM_COLUMN_KEYS.map((k) => {
            const td = document.createElement('td');
            td.className = 'col-system';
            td.dataset.col = k;
            td.textContent = jp[k] || '—';
            return td;
        });

        const tdActions = document.createElement('td');
        tdActions.dataset.col = 'actions';
        tdActions.className = 'admin-table-actions';
        // Historial de cambios de ESTA fila (el servidor ya registra esta tabla).
        const historyBtn = document.createElement('button');
        historyBtn.type = 'button';
        historyBtn.className = 'admin-icon-btn';
        historyBtn.setAttribute('data-help-key', 'changeHistory');
        historyBtn.setAttribute('aria-label', Dashboard.t('main.changeHistoryTitleRecord'));
        historyBtn.title = Dashboard.t('main.changeHistoryTitleRecord');
        historyBtn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
        historyBtn.addEventListener('click', () => Dashboard.openChangeHistory('business-roles', jp.id));
        tdActions.appendChild(historyBtn);
        const configureBtn = document.createElement('button');
        configureBtn.type = 'button';
        configureBtn.className = 'admin-icon-btn';
        configureBtn.setAttribute('aria-label', Dashboard.t('business.permissionsTitle'));
        configureBtn.setAttribute('data-help-key', 'jobPositionPermissions');
        configureBtn.innerHTML = '<i class="bx bx-shield" aria-hidden="true"></i>';
        configureBtn.addEventListener('click', () => selectJobPositionForPermissions(jp));
        tdActions.appendChild(configureBtn);
        if (jp.layoutCanPersonalize) {
            const layoutBtn = document.createElement('button');
            layoutBtn.type = 'button';
            layoutBtn.className = 'admin-icon-btn';
            layoutBtn.setAttribute('aria-label', Dashboard.t('admin.layoutTitlePerfil'));
            layoutBtn.title = Dashboard.t('admin.layoutTitlePerfil');
            layoutBtn.setAttribute('data-help-key', 'perfilReordenPersonalizado');
            layoutBtn.innerHTML = '<i class="bx bx-sort-alt-2" aria-hidden="true"></i>';
            layoutBtn.addEventListener('click', () => perfilLayoutModal.open(jp));
            tdActions.appendChild(layoutBtn);
        }

        tr.append(tdName, tdAbbreviation, tdStatus, ...systemCols, tdActions);
        tableBody.appendChild(tr);
    });
}

async function loadJobPositions() {
    try {
        const res = await fetch('/api/business/job-positions', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        jobPositions = data.jobPositions || [];
        renderJobPositions();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.loadError'), 'error');
    }
}

async function selectJobPositionForPermissions(jp) {
    selectedJobPositionId = jp.id;
    permissionsHeading.textContent = `${Dashboard.t('business.permissionsTitle')} — ${jp.name}`;
    permissionsSaveStatus.textContent = '';
    treeContainer.innerHTML = '';
    permissionsModal.hidden = false;
    try {
        const res = await fetch(`/api/business/job-positions/${jp.id}/grants`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        const order = await fetch(`/api/business/permission-order?level=perfil&entityId=${jp.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const classOverrides = await fetch(`/api/business/permission-classifications?level=perfil&entityId=${jp.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.overrides) || null).catch(() => null);
        const contractData = await fetch('/api/business/contract-grants', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const contractGrants = contractData ? contractData.contractGrants : null;
        // Relación de Accesos para personas: el candado del mínimo y el «Recomendado» en vivo (si no cargan, el árbol funciona igual y el servidor aplica lo mismo al guardar)
        const personAccessRules = await fetch('/api/business/access-rules', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.rules) || null).catch(() => null);
        tree = window.PermissionTree.create(treeContainer, { allowedSectionIds, costCenters, showAppTab: true, platformStyle: 'markers', order, classOverrides, grantLimits: Dashboard.buildGrantLimits(contractGrants, contractData ? contractData.mainContractGrants : null), personAccessRules });
        await tree.init(data.grants || []);
    } catch {
        permissionsSaveStatus.textContent = Dashboard.t('admin.loadError');
    }
}

function closePermissionsModal() {
    permissionsModal.hidden = true;
    tree = null;
    selectedJobPositionId = null;
}

document.getElementById('permissions-cancel').addEventListener('click', closePermissionsModal);
permissionsModal.addEventListener('click', (event) => { if (event.target === permissionsModal) closePermissionsModal(); });
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !permissionsModal.hidden) closePermissionsModal();
});

permissionsSaveBtn.addEventListener('click', async () => {
    if (!selectedJobPositionId || !tree) return;
    permissionsSaveBtn.disabled = true;
    try {
        const res = await fetch(`/api/business/job-positions/${selectedJobPositionId}/grants`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ grants: tree.getGrants() }),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            const err = new Error('save failed');
            err.limitMessage = Dashboard.limitErrorMessage(body);
            throw err;
        }
        const saved = await res.json().catch(() => ({}));
        Dashboard.showToast(Dashboard.t('main.changeSaved'), 'success');
        const droppedNotice = Dashboard.limitDroppedMessage(saved.dropped);
        if (droppedNotice) Dashboard.showToast(droppedNotice, 'warning');
        // Relación de Accesos: si el mínimo de lo que el puesto opera entró solo, se avisa y se vuelve a abrir el árbol para que se vea marcado
        const reopenFor = Dashboard.showMinimumAutoEnabledNotice(saved, { person: true }) ? jobPositions.find((p) => p.id === selectedJobPositionId) : null;
        closePermissionsModal();
        if (reopenFor) await selectJobPositionForPermissions(reopenFor);
    } catch (err) {
        Dashboard.showToast((err && err.limitMessage) || Dashboard.t('admin.saveError'), 'error');
    } finally {
        permissionsSaveBtn.disabled = false;
    }
});

document.addEventListener('dashboard:language-changed', () => {
    renderJobPositions();
});

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'business-roles' });
        if (!role) return;
        await Promise.all([loadJobPositions(), loadContractedModules(), loadCostCentersForTree()]);
    } catch (err) {
        console.error('Business (Roles) failed to initialize:', err);
    }
})();
