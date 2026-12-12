// ---------------------------------------------------------------------------
// "Nuestros Sectores de Negocio" (Giros de Negocio) — the catalog Nuestras
// APPs' own Sector de Negocio field picks from (see Admin-NuestrasApps.js's
// populateSectorSelect). Full edit now (icon/type/description), unlike the
// original name-only version: a Giro's name is still permanent (delete-and-
// recreate on a typo, same reasoning as before), but everything else can be
// corrected in place. Shell (sidebar, i18n, settings, logout) comes from
// Dashboard.js.
// ---------------------------------------------------------------------------

// The 13 "Control Interno" system columns (see getSystemColumnsForRecord
// in db.js) — same key order as the table's own <th data-col="colSys...">.
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];

const tableBody = document.getElementById('sectors-table-body');
const emptyMsg = document.getElementById('sectors-empty');

const addModal = document.getElementById('sector-add-modal');
const addModalTitle = document.getElementById('sector-add-modal-title');
const form = document.getElementById('sector-form');
const nameField = document.getElementById('sector-name');
const iconPickerContainer = document.getElementById('sector-icon-picker');
const typeSelect = document.getElementById('sector-type');
const typeNewBtn = document.getElementById('sector-type-new');
const typeEditBtn = document.getElementById('sector-type-edit');
const descriptionField = document.getElementById('sector-description');
const formError = document.getElementById('sector-form-error');
const submitBtn = document.getElementById('sector-form-submit');
const cancelBtn = document.getElementById('sector-form-cancel');

let sectors = [];
let sectorTypes = [];
let editingSectorId = null; // null while creating, a real id while editing

function showError(message) {
    formError.textContent = message;
    formError.hidden = false;
}
function clearError() {
    formError.hidden = true;
    formError.textContent = '';
}

// --- Icon picker -------------------------------------------------------------
// BusinessSectorIcons.js's own searchable, category-filtered grid (see
// data/business-sector-icons.json) — replaces the old fixed 8-icon set.
// One instance lives for the lifetime of the page; openAddModal/
// openEditModal just re-seed its value each time the modal (re)opens.
let sectorIconPicker = null;
function typeIconCategory(typeId) {
    const type = sectorTypes.find((t) => t.id === typeId);
    return type ? type.iconCategory : null;
}

// --- Sector type (Tipo Giro) — flat admin-created catalog, no approval ------
// workflow (see the server-side comment: every account on this screen is
// already role='admin', so there's no one to escalate to).
async function loadSectorTypes() {
    try {
        const res = await fetch('/api/admin/business-sector-types', { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        sectorTypes = data.types || [];
    } catch {
        sectorTypes = [];
    }
    renderTypeSelect();
}
function renderTypeSelect(selectedId) {
    const current = selectedId !== undefined ? selectedId : Number(typeSelect.value) || null;
    typeSelect.innerHTML = '';
    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent = Dashboard.t('admin.businessSectorTypeNone');
    typeSelect.appendChild(blank);
    sectorTypes.forEach((type) => {
        const opt = document.createElement('option');
        opt.value = String(type.id);
        opt.textContent = type.name;
        typeSelect.appendChild(opt);
    });
    if (current) typeSelect.value = String(current);
    typeEditBtn.hidden = !typeSelect.value;
}
// Picking a Tipo de Giro jumps the icon grid straight to that type's own
// rubro (see BusinessSectorIcons.js's setCategory) — a pure convenience,
// never overrides an icon already chosen.
typeSelect.addEventListener('change', () => {
    typeEditBtn.hidden = !typeSelect.value;
    if (sectorIconPicker) sectorIconPicker.setCategory(typeIconCategory(Number(typeSelect.value) || null));
});

const typeModal = document.getElementById('sector-type-modal');
const typeForm = document.getElementById('sector-type-form');
const typeNameField = document.getElementById('sector-type-name');
const typeCategorySelect = document.getElementById('sector-type-category');
const typeFormError = document.getElementById('sector-type-form-error');
const typeFormSubmit = document.getElementById('sector-type-form-submit');
const typeFormCancel = document.getElementById('sector-type-form-cancel');
const typeModalTitle = document.getElementById('sector-type-modal-title');

let editingTypeId = null; // null while creating a type, a real id while editing one

async function renderTypeCategoryOptions(selected) {
    typeCategorySelect.innerHTML = '';
    const none = document.createElement('option');
    none.value = '';
    none.textContent = Dashboard.t('admin.sectorTypeCategoryNone');
    typeCategorySelect.appendChild(none);
    const categories = await window.BusinessSectorIcons.getCategories(Dashboard.t);
    categories.forEach((cat) => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = cat.label;
        typeCategorySelect.appendChild(opt);
    });
    typeCategorySelect.value = selected || '';
}
function openTypeModal(type) {
    editingTypeId = type ? type.id : null;
    typeModalTitle.textContent = Dashboard.t(type ? 'admin.businessSectorEditType' : 'admin.businessSectorNewType');
    typeForm.reset();
    typeNameField.value = type ? type.name : '';
    renderTypeCategoryOptions(type ? type.iconCategory : '');
    typeFormError.hidden = true;
    typeModal.hidden = false;
    typeNameField.focus();
}
function closeTypeModal() {
    typeModal.hidden = true;
}
typeNewBtn.addEventListener('click', () => openTypeModal(null));
typeEditBtn.addEventListener('click', () => {
    const current = sectorTypes.find((t) => t.id === Number(typeSelect.value));
    if (current) openTypeModal(current);
});
typeFormCancel.addEventListener('click', closeTypeModal);
typeModal.addEventListener('click', (event) => { if (event.target === typeModal) closeTypeModal(); });
typeForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    typeFormError.hidden = true;
    const name = typeNameField.value.trim();
    if (!name) {
        typeFormError.textContent = Dashboard.t('admin.requiredFields');
        typeFormError.hidden = false;
        return;
    }
    typeFormSubmit.disabled = true;
    try {
        const url = editingTypeId ? `/api/admin/business-sector-types/${editingTypeId}` : '/api/admin/business-sector-types';
        const res = await fetch(url, {
            method: editingTypeId ? 'PATCH' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ name, iconCategory: typeCategorySelect.value || null }),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            typeFormError.textContent = body.message || Dashboard.t('admin.saveError');
            typeFormError.hidden = false;
            return;
        }
        const { type } = await res.json();
        sectorTypes = editingTypeId
            ? sectorTypes.map((t) => (t.id === type.id ? type : t))
            : [...sectorTypes, type].sort((a, b) => a.name.localeCompare(b.name));
        renderTypeSelect(type.id);
        if (sectorIconPicker) sectorIconPicker.setCategory(typeIconCategory(type.id));
        closeTypeModal();
    } catch {
        typeFormError.textContent = Dashboard.t('admin.saveError');
        typeFormError.hidden = false;
    } finally {
        typeFormSubmit.disabled = false;
    }
});

// --- Table ---------------------------------------------------------------
function statusLabelKey(status) {
    // Not the "...Med" variant -- confirmed live it only exists for
    // Habilitado/Construcción, not Inhabilitado/Mejoras (those two only
    // have the base key), so using it unconditionally left the raw i18n
    // key showing on screen for those two statuses. The base key exists
    // for all 4 and is fine at this size (a standalone summary row, not a
    // tight table cell that needed the shorter wording).
    return `admin.masterTreeStatus${status.charAt(0).toUpperCase()}${status.slice(1)}`;
}

// Pieza G (Daniel 2026-12-09): «Permisos asignados» ya NO se arma aquí, solo se lee. Lo marcado para el giro se ve como «N de M accesos» (el detalle por Estatus sigue en el botón de puntos) y
// el enlace «Editar en el Árbol Maestro →» abre esa pantalla con este giro ya elegido en «Ver solo el giro».
const MASTER_TREE_SCREEN_ID = 'saas-master-permissions-tree';
function masterTreeLinkFor(sector) {
    const link = document.createElement('a');
    link.className = 'giro-perms-link';
    link.textContent = Dashboard.t('admin.giroEditInMasterTree');
    link.setAttribute('data-help-key', 'giroEditInMasterTree');
    // Bloqueado, no oculto: sin acceso a la pantalla del Árbol Maestro el enlace se ve, pero apagado y con su motivo.
    if (Dashboard.hasSaasScreenGrant(MASTER_TREE_SCREEN_ID)) {
        link.href = `Admin-ArbolMaestro.html?giro=${encodeURIComponent(sector.id)}`;
    } else {
        link.setAttribute('aria-disabled', 'true');
        link.title = Dashboard.t('admin.giroEditInMasterTreeLocked');
        link.classList.add('is-locked');
        link.addEventListener('click', (event) => event.preventDefault());
    }
    return link;
}
function renderPermSummary(sector) {
    const wrap = document.createElement('div');
    wrap.className = 'giro-perms-readonly';
    wrap.setAttribute('data-help-key', 'saasSectores_perms');
    const access = sector.giroAccess;
    const count = document.createElement('button');
    count.type = 'button';
    count.className = 'perm-dot-summary giro-perms-count';
    count.setAttribute('aria-label', Dashboard.t('admin.businessSectorPermsAssigned'));
    count.textContent = access ? Dashboard.t('admin.giroPermsCount', { assigned: access.assigned.toLocaleString(), total: access.total.toLocaleString() }) : '—';
    count.addEventListener('click', () => openSectorPermsModal(sector));
    wrap.append(count, masterTreeLinkFor(sector));
    return wrap;
}

function renderSectors() {
    tableBody.innerHTML = '';
    emptyMsg.hidden = sectors.length > 0;
    sectors.forEach((sector) => {
        const tr = document.createElement('tr');

        const tdIcon = document.createElement('td');
        tdIcon.dataset.col = 'icon';
        tdIcon.innerHTML = `<i class="bx ${sector.icon || 'bx-briefcase'}" aria-hidden="true"></i>`;

        const tdName = document.createElement('td');
        tdName.dataset.col = 'name';
        tdName.textContent = sector.name;

        const tdType = document.createElement('td');
        tdType.dataset.col = 'type';
        tdType.textContent = sector.typeName || '—';

        const tdDescription = document.createElement('td');
        tdDescription.dataset.col = 'description';
        tdDescription.textContent = sector.description || '—';

        const tdPerms = document.createElement('td');
        tdPerms.dataset.col = 'permsAssigned';
        tdPerms.appendChild(renderPermSummary(sector));

        const tdStatus = document.createElement('td');
        tdStatus.dataset.col = 'status';
        const statusBadge = document.createElement('span');
        statusBadge.className = `admin-badge admin-badge-${sector.status === 'inactive' ? 'inactivo' : 'activo'}`;
        statusBadge.textContent = Dashboard.t(sector.status === 'inactive' ? 'admin.businessSectorStatusInactive' : 'admin.businessSectorStatusActive');
        tdStatus.appendChild(statusBadge);

        const tdCreatedBy = document.createElement('td');
        tdCreatedBy.dataset.col = 'createdBy';
        tdCreatedBy.textContent = sector.createdBy || '—';

        const tdCreatedAt = document.createElement('td');
        tdCreatedAt.dataset.col = 'createdAt';
        tdCreatedAt.textContent = sector.createdAt ? sector.createdAt.slice(0, 10) : '—';

        const systemCols = SYSTEM_COLUMN_KEYS.map((k) => {
            const td = document.createElement('td');
            td.className = 'col-system';
            td.dataset.col = k;
            td.textContent = sector[k] || '—';
            return td;
        });

        const tdActions = document.createElement('td');
        tdActions.dataset.col = 'actions';
        tdActions.className = 'admin-table-actions';

        const treeBtn = document.createElement('button');
        treeBtn.type = 'button';
        treeBtn.className = 'admin-icon-btn';
        treeBtn.setAttribute('aria-label', Dashboard.t('admin.giroAccesosGlobalesTitle'));
        treeBtn.title = Dashboard.t('admin.giroAccesosGlobalesTitle');
        treeBtn.setAttribute('data-help-key', 'giroAccesosGlobales');
        treeBtn.innerHTML = '<i class="bx bx-shield" aria-hidden="true"></i>';
        treeBtn.addEventListener('click', () => openSectorTreeModal(sector));

        const costBtn = document.createElement('button');
        costBtn.type = 'button';
        costBtn.className = 'admin-icon-btn';
        costBtn.setAttribute('aria-label', Dashboard.t('admin.sectorCostAdjustTitle'));
        costBtn.title = Dashboard.t('admin.sectorCostAdjustTitle');
        costBtn.setAttribute('data-help-key', 'sectorCostAdjust');
        costBtn.innerHTML = '<i class="bx bx-dollar-circle" aria-hidden="true"></i>';
        costBtn.addEventListener('click', () => openSectorCostModal(sector));

        const orderBtn = document.createElement('button');
        orderBtn.type = 'button';
        orderBtn.className = 'admin-icon-btn';
        orderBtn.setAttribute('aria-label', Dashboard.t('admin.giroReordenPersonalizadoTitle'));
        orderBtn.title = Dashboard.t('admin.giroReordenPersonalizadoTitle');
        orderBtn.setAttribute('data-help-key', 'giroReordenPersonalizado');
        orderBtn.innerHTML = '<i class="bx bx-sort-alt-2" aria-hidden="true"></i>';
        orderBtn.addEventListener('click', () => openSectorOrderModal(sector));

        const previewBtn = document.createElement('button');
        previewBtn.type = 'button';
        previewBtn.className = 'admin-icon-btn';
        previewBtn.setAttribute('aria-label', Dashboard.t('admin.businessSectorPreview'));
        previewBtn.title = Dashboard.t('admin.businessSectorPreview');
        previewBtn.setAttribute('data-help-key', 'businessSectorPreview');
        previewBtn.innerHTML = '<i class="bx bx-compass" aria-hidden="true"></i>';
        previewBtn.addEventListener('click', () => Dashboard.showToast(Dashboard.t('admin.underConstruction'), 'info'));

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'admin-icon-btn';
        editBtn.setAttribute('aria-label', Dashboard.t('admin.edit'));
        editBtn.title = Dashboard.t('admin.edit');
        editBtn.setAttribute('data-help-key', 'edit');
        editBtn.innerHTML = '<i class="bx bx-edit" aria-hidden="true"></i>';
        editBtn.addEventListener('click', () => openEditModal(sector));

        const historyBtn = document.createElement('button');
        historyBtn.type = 'button';
        historyBtn.className = 'admin-icon-btn';
        historyBtn.setAttribute('aria-label', Dashboard.t('admin.businessSectorChangeHistory'));
        historyBtn.title = Dashboard.t('admin.businessSectorChangeHistory');
        historyBtn.setAttribute('data-help-key', 'changeHistory');
        historyBtn.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
        historyBtn.addEventListener('click', () => openSectorHistoryModal(sector));

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'admin-icon-btn';
        toggleBtn.innerHTML = `<i class="bx ${sector.status === 'inactive' ? 'bx-check-circle' : 'bx-x-circle'}" aria-hidden="true"></i>`;
        toggleBtn.setAttribute('aria-label', Dashboard.t(sector.status === 'inactive' ? 'admin.activate' : 'admin.deactivate'));
        toggleBtn.title = Dashboard.t(sector.status === 'inactive' ? 'admin.activate' : 'admin.deactivate');
        toggleBtn.setAttribute('data-help-key', sector.status === 'inactive' ? 'activate' : 'deactivate');
        toggleBtn.addEventListener('click', () => toggleSectorStatus(sector));

        // "Orden y clasificación" solo para quien tiene la hoja Personalizar (ta1) en el Árbol de Permisos SaaS; el servidor lo vuelve a exigir.
        const canPersonalizeLayout = Dashboard.hasSaasScreenGrant('saas-business-sectors', 'tabla::ta1');
        tdActions.append(treeBtn, costBtn, ...(canPersonalizeLayout ? [orderBtn] : []), previewBtn, editBtn, historyBtn, toggleBtn);
        tr.append(tdIcon, tdName, tdType, tdDescription, tdPerms, tdStatus, tdCreatedBy, tdCreatedAt, ...systemCols, tdActions);
        tableBody.appendChild(tr);
    });
}

async function loadSectors() {
    try {
        const res = await fetch('/api/admin/business-sectors?withCounts=1', { credentials: 'include', cache: 'no-store' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        sectors = data.sectors || [];
        renderSectors();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.loadError'), 'error');
    }
}

async function toggleSectorStatus(sector) {
    const nextStatus = sector.status === 'inactive' ? 'active' : 'inactive';
    try {
        const res = await fetch(`/api/admin/business-sectors/${sector.id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ status: nextStatus }),
        });
        if (!res.ok) throw new Error('save failed');
        const { sector: updated } = await res.json();
        sectors = sectors.map((s) => (s.id === updated.id ? updated : s));
        renderSectors();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}

// --- «Empezar copiando de otro giro» (pieza G) ------------------------------------------------------------------------------------------------------------------
// Un giro nuevo nace con su columna VACÍA en el Árbol Maestro; aquí se puede arrancar con los accesos de otro giro (se copian una sola vez y después cada uno se ajusta por su cuenta). En la edición solo
// se ofrece mientras el giro no tenga ningún acceso marcado; con accesos, se cambian en el Árbol Maestro. Copiar pide el mismo permiso que cambiar los accesos globales del giro (bloqueado, no oculto).
const copyField = document.getElementById('sector-copy-field');
const copySelect = document.getElementById('sector-copy-from');
const copyHint = document.getElementById('sector-copy-hint');
function canCopyGiroGrants() {
    return Dashboard.hasSaasScreenGrant('saas-business-sectors', 'tabla::ta0');
}
function renderCopyOptions(editingSector) {
    copySelect.innerHTML = '';
    const none = document.createElement('option');
    none.value = '';
    none.textContent = Dashboard.t('admin.giroCopyNone');
    copySelect.appendChild(none);
    sectors.filter((s) => !editingSector || s.id !== editingSector.id).forEach((s) => {
        const option = document.createElement('option');
        option.value = String(s.id);
        const count = s.giroAccess ? ` — ${Dashboard.t('admin.giroPermsCount', { assigned: s.giroAccess.assigned.toLocaleString(), total: s.giroAccess.total.toLocaleString() })}` : '';
        option.textContent = `${s.name}${count}`;
        copySelect.appendChild(option);
    });
    const hasGrants = !!(editingSector && editingSector.giroAccess && editingSector.giroAccess.any);
    // en la edición de un giro que ya tiene accesos no se ofrece copiar (se cambia en el Árbol Maestro); con la lista vacía tampoco hay de dónde copiar
    copyField.hidden = hasGrants || copySelect.options.length < 2;
    const allowed = canCopyGiroGrants();
    copySelect.disabled = !allowed;
    copyHint.textContent = Dashboard.t(allowed ? 'admin.giroCopyHint' : 'admin.giroCopyLocked');
    copySelect.value = '';
}
// Lo que se copió (o por qué no): los mensajes con `code` del servidor se ponen en el idioma de la interfaz.
function giroServerMessage(body, fallbackKey) {
    const code = body && body.code;
    if (code) {
        const key = `admin.giroErr${code}`;
        const text = Dashboard.t(key);
        if (text && text !== key) return text;
    }
    return (body && body.message) || Dashboard.t(fallbackKey);
}

// --- Create / Edit modal (same modal doubles as both) -----------------------
function openAddModal() {
    editingSectorId = null;
    addModalTitle.textContent = Dashboard.t('menu.addBusinessSectorNew');
    form.reset();
    renderTypeSelect(null);
    renderCopyOptions(null);
    sectorIconPicker = window.BusinessSectorIcons.create(iconPickerContainer, { t: Dashboard.t });
    clearError();
    addModal.hidden = false;
    nameField.focus();
}
function openEditModal(sector) {
    editingSectorId = sector.id;
    addModalTitle.textContent = Dashboard.t('admin.businessSectorEditTitle');
    nameField.value = sector.name;
    renderTypeSelect(sector.typeId);
    renderCopyOptions(sector);
    sectorIconPicker = window.BusinessSectorIcons.create(iconPickerContainer, {
        t: Dashboard.t,
        selected: sector.icon || null,
        category: typeIconCategory(sector.typeId),
    });
    descriptionField.value = sector.description || '';
    clearError();
    addModal.hidden = false;
    nameField.focus();
}
function closeAddModal() {
    addModal.hidden = true;
}
cancelBtn.addEventListener('click', closeAddModal);
addModal.addEventListener('click', (event) => { if (event.target === addModal) closeAddModal(); });

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();
    const name = nameField.value.trim();
    if (!name) {
        showError(Dashboard.t('admin.requiredFields'));
        return;
    }
    const payload = {
        name,
        icon: sectorIconPicker ? sectorIconPicker.getValue() : null,
        typeId: typeSelect.value ? Number(typeSelect.value) : null,
        description: descriptionField.value.trim(),
    };
    // «Empezar copiando de otro giro»: solo viaja si se eligió uno (y el campo está a la vista y permitido)
    if (!copyField.hidden && !copySelect.disabled && copySelect.value) payload.copyGrantsFromId = Number(copySelect.value);
    submitBtn.disabled = true;
    try {
        const url = editingSectorId ? `/api/admin/business-sectors/${editingSectorId}` : '/api/admin/business-sectors';
        const res = await fetch(url, {
            method: editingSectorId ? 'PATCH' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            showError(giroServerMessage(body, 'admin.saveError'));
            return;
        }
        const { sector, copied } = await res.json();
        sectors = editingSectorId
            ? sectors.map((s) => (s.id === sector.id ? sector : s))
            : [...sectors, sector].sort((a, b) => a.name.localeCompare(b.name));
        renderSectors();
        closeAddModal();
        Dashboard.showToast(Dashboard.t('main.recordSaved'), 'success');
        if (copied) Dashboard.showToast(Dashboard.t('admin.giroCopyDone', { count: String(copied.count), from: copied.from }), 'info');
        // la cuenta «N de M accesos» (y la copia de accesos, si hubo) se vuelve a leer del servidor
        await loadSectors();
    } catch {
        showError(Dashboard.t('admin.saveError'));
    } finally {
        submitBtn.disabled = false;
    }
});

// "+ Crear Nuevo Giro" — same toolbar-button placement/style as "+ Nuevo
// Plan"/"+ Crear Nueva App" (see renderNewAppButton in Admin-NuestrasApps.js).
function renderNewSectorButton() {
    const wrapper = document.querySelector('[data-table-id="business-sectors"]');
    const toolbar = wrapper?.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom')) return;
    if (toolbar.querySelector('.data-table-new-record-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'data-table-new-record-btn';
    btn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span data-i18n="menu.addBusinessSectorNew">${Dashboard.t('menu.addBusinessSectorNew')}</span>`;
    btn.addEventListener('click', openAddModal);
    toolbar.prepend(btn);
}
// «Comparar giros» (pieza G): junto a «Crear Nuevo Giro»; elige de 2 a 4 giros y los pone lado a lado (GiroCompare.js).
function renderCompareButton() {
    const wrapper = document.querySelector('[data-table-id="business-sectors"]');
    const toolbar = wrapper?.previousElementSibling;
    if (!toolbar || !toolbar.classList.contains('data-table-zoom')) return;
    if (toolbar.querySelector('.giro-compare-open-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'data-table-new-record-btn giro-compare-open-btn';
    btn.setAttribute('data-help-key', 'giroCompare');
    btn.innerHTML = `<i class="bx bx-git-compare" aria-hidden="true"></i><span data-i18n="admin.giroCompareBtn">${Dashboard.t('admin.giroCompareBtn')}</span>`;
    btn.addEventListener('click', () => {
        if (!window.GiroCompare) return;
        window.GiroCompare.open({ giros: sectors.map((s) => ({ id: s.id, name: s.name, icon: s.icon, status: s.status })) });
    });
    const first = toolbar.querySelector('.data-table-new-record-btn');
    if (first && first.nextSibling) toolbar.insertBefore(btn, first.nextSibling);
    else toolbar.prepend(btn);
}

// --- Accesos Globales -- a réplica of Árbol de Permisos Maestro's own
// full-depth tree (PermissionTree.js's grantMode:'giro'), gated by
// whatever Árbol Maestro currently allows (GET master-permission-status)
// instead of the old ungated checkbox tree this replaced. No reorder here
// on purpose (see openSectorOrderModal below for that) -- the removed
// equalize/fill-missing-APP buttons belonged to showAppTab's own
// App-eligibility pipeline, which never actually worked for a GEIPSA admin
// session anyway (GET /api/business/app-screens 404s with no clientId) --
// grantMode's own Web/App icons don't go through that pipeline at all. ---
const sectorTreeModal = document.getElementById('sector-tree-modal');
const sectorTreeModalTitle = document.getElementById('sector-tree-modal-title');
const sectorTreeContainer = document.getElementById('sector-tree-container');
const sectorTreeError = document.getElementById('sector-tree-error');
const sectorTreeSaveBtn = document.getElementById('sector-tree-save');
const sectorTreeCloseBtn = document.getElementById('sector-tree-close');

let sectorTree = null;
let selectedSectorId = null;
let selectedSector = null;

async function openSectorTreeModal(sector) {
    selectedSectorId = sector.id;
    selectedSector = sector;
    sectorTreeModalTitle.textContent = `${Dashboard.t('admin.giroAccesosGlobalesTitle')} — ${sector.name}`;
    sectorTreeError.hidden = true;
    sectorTreeContainer.innerHTML = '';
    sectorTreeModal.hidden = false;
    try {
        const [grantsRes, statusRes, costsRes] = await Promise.all([
            fetch(`/api/admin/business-sectors/${sector.id}/grants`, { credentials: 'include' }),
            fetch('/api/admin/master-permission-status', { credentials: 'include' }),
            fetch('/api/admin/master-permission-costs', { credentials: 'include' }),
        ]);
        if (!grantsRes.ok || !statusRes.ok || !costsRes.ok) throw new Error('load failed');
        const grantsData = await grantsRes.json();
        const statusData = await statusRes.json();
        const costsData = await costsRes.json();
        const order = await fetch(`/api/admin/permission-order?level=giro&entityId=${sector.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const classificationOverrides = await fetch(`/api/admin/permission-classifications?level=giro&entityId=${sector.id}`, { credentials: 'include' })
            .then((r) => (r.ok ? r.json() : null)).then((data) => (data && data.overrides) || []).catch(() => []);
        // Relación de Accesos: lo mínimo de cada acceso se marca solo y queda bloqueado, y lo que toca sale recomendado (si no hay reglas o no se leen, el árbol funciona como siempre)
        const accessRules = await fetch('/api/admin/access-relations/rules', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.rules) || []).catch(() => []);
        sectorTree = window.PermissionTree.create(sectorTreeContainer, {
            order,
            accessRules,
            grantMode: 'giro',
            platformStyle: 'markers', // «En Web» / «En App» como círculos, igual que el Árbol Maestro (lo que se guarda no cambia)
            masterGate: statusData.statuses || [],
            masterCosts: costsData.costs || [],
            costCurrency: costsData.currency || 'MXN',
        });
        await sectorTree.init(grantsData.grants || [], [], classificationOverrides);
    } catch {
        sectorTreeError.textContent = Dashboard.t('admin.loadError');
        sectorTreeError.hidden = false;
    }
}

function closeSectorTreeModal() {
    sectorTreeModal.hidden = true;
    sectorTree = null;
    selectedSectorId = null;
}
sectorTreeCloseBtn.addEventListener('click', closeSectorTreeModal);
sectorTreeModal.addEventListener('click', (event) => { if (event.target === sectorTreeModal) closeSectorTreeModal(); });

sectorTreeSaveBtn.addEventListener('click', async () => {
    if (!selectedSectorId || !sectorTree) return;
    sectorTreeSaveBtn.disabled = true;
    try {
        const res = await fetch(`/api/admin/business-sectors/${selectedSectorId}/grants`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ grants: sectorTree.getGrants() }),
        });
        if (!res.ok) throw new Error('save failed');
        const saved = await res.json().catch(() => ({}));
        Dashboard.showToast(Dashboard.t('main.changeSaved'), 'success');
        if (sectorTree && typeof sectorTree.markGrantsSaved === 'function') sectorTree.markGrantsSaved(); // apaga los anillos de «sin guardar»
        // El mínimo indispensable de lo que se habilitó entró solo (Relación de Accesos): se avisa y el árbol se vuelve a leer para verlo marcado.
        if (Dashboard.showMinimumAutoEnabledNotice(saved) && selectedSector) await openSectorTreeModal(selectedSector);
        // The color-dot summary counts what THIS tree just changed -- refresh
        // the list so it reflects the save without needing a full reload.
        await loadSectors();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    } finally {
        sectorTreeSaveBtn.disabled = false;
    }
});

// --- Cost cascade -- this Giro's own default discount/increase + per-node
// exceptions, applied on top of Árbol Maestro's base cost (see
// PermissionCostAdjustTree.js and db.js's resolveCostAdjustment). Replaces
// Costo Accesos-Permisos entirely.
const sectorCostModal = document.getElementById('sector-cost-modal');
const sectorCostContainer = document.getElementById('sector-cost-container');
const sectorCostError = document.getElementById('sector-cost-error');
const sectorCostSaveBtn = document.getElementById('sector-cost-save');
const sectorCostCloseBtn = document.getElementById('sector-cost-close');
const sectorCostDefaultType = document.getElementById('sector-cost-default-type');
const sectorCostDefaultWeb = document.getElementById('sector-cost-default-web');
const sectorCostDefaultApp = document.getElementById('sector-cost-default-app');

let sectorCostTree = null;
let selectedSectorCostId = null;

function readSectorCostDefaultInputs() {
    return {
        type: sectorCostDefaultType.value === 'flat' ? 'flat' : 'percent',
        valueWeb: parseFloat(sectorCostDefaultWeb.value) || 0,
        valueApp: parseFloat(sectorCostDefaultApp.value) || 0,
    };
}

async function openSectorCostModal(sector) {
    selectedSectorCostId = sector.id;
    sectorCostError.hidden = true;
    sectorCostContainer.innerHTML = '';
    sectorCostModal.hidden = false;
    try {
        const res = await fetch(`/api/admin/business-sectors/${sector.id}/cost-adjust`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        sectorCostDefaultType.value = data.default.type;
        sectorCostDefaultWeb.value = data.default.valueWeb;
        sectorCostDefaultApp.value = data.default.valueApp;
        sectorCostTree = window.PermissionCostAdjustTree.create(sectorCostContainer, { ownerType: 'sector' });
        await sectorCostTree.init(data);
        const onDefaultChange = () => sectorCostTree && sectorCostTree.setDefault(readSectorCostDefaultInputs());
        sectorCostDefaultType.onchange = onDefaultChange;
        sectorCostDefaultWeb.onchange = onDefaultChange;
        sectorCostDefaultApp.onchange = onDefaultChange;
    } catch {
        sectorCostError.textContent = Dashboard.t('admin.loadError');
        sectorCostError.hidden = false;
    }
}

function closeSectorCostModal() {
    sectorCostModal.hidden = true;
    sectorCostTree = null;
    selectedSectorCostId = null;
}
sectorCostCloseBtn.addEventListener('click', closeSectorCostModal);
sectorCostModal.addEventListener('click', (event) => { if (event.target === sectorCostModal) closeSectorCostModal(); });

sectorCostSaveBtn.addEventListener('click', async () => {
    if (!selectedSectorCostId || !sectorCostTree) return;
    sectorCostSaveBtn.disabled = true;
    try {
        const res = await fetch(`/api/admin/business-sectors/${selectedSectorCostId}/cost-adjust`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ default: readSectorCostDefaultInputs(), overrides: sectorCostTree.getOverrides() }),
        });
        if (!res.ok) throw new Error('save failed');
        Dashboard.showToast(Dashboard.t('main.changeSaved'), 'success');
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    } finally {
        sectorCostSaveBtn.disabled = false;
    }
});

// --- Registro de Cambios ----------------------------------------------------
// business_sectors is GEIPSA-wide (no client_id), so it can't go through
// Dashboard.openChangeHistory (client-scoped only): it uses the same dialog as
// every other history (rejilla + embudo de filtro en cada columna) through
// Dashboard.openChangeHistoryWithRows. Registro = this same Giro's own name on
// every row (the dialog is already scoped to one sector); Solicitó/Autorizó are
// always "—": business_sector_changes has no requested_by/authorized_by at all.
// Historial del icono de la barra: los cambios de todos los giros.
Dashboard.registerSaasTableHistory('business-sectors', 'main.changeHistoryTitle', async () => {
    const res = await fetch('/api/admin/business-sectors/changes', { credentials: 'include' });
    if (!res.ok) throw new Error('load failed');
    const { changes } = await res.json();
    return (changes || []).map((change) => Dashboard.saasHistoryRow(change));
});

function openSectorHistoryModal(sector) {
    return Dashboard.openChangeHistoryWithRows(Dashboard.t('admin.businessSectorChangeHistory'), async () => {
        const res = await fetch(`/api/admin/business-sectors/${sector.id}/changes`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const { changes } = await res.json();
        return (changes || []).map((change) => {
            return Dashboard.saasHistoryRow(change, sector.name);
        });
    });
}

// --- "Permisos Asignados" — read-only counts (see the color-dot summary) ---
// Grouped by the exact same Estatus values Árbol de Permisos Maestro uses.
// A full per-item labeled breakdown would need to walk data/menu.json the
// same way PermissionTree.js already does internally -- deliberately not
// duplicated here to avoid a second, easily-drifting copy of that logic;
// "Ver árbol completo" below opens the real tree instead, which already
// shows every label correctly.
const sectorPermsModal = document.getElementById('sector-perms-modal');
const sectorPermsList = document.getElementById('sector-perms-list');
const sectorPermsClose = document.getElementById('sector-perms-close');
sectorPermsClose.addEventListener('click', () => { sectorPermsModal.hidden = true; });
sectorPermsModal.addEventListener('click', (event) => { if (event.target === sectorPermsModal) sectorPermsModal.hidden = true; });

function openSectorPermsModal(sector) {
    sectorPermsList.innerHTML = '';
    const s = sector.permSummary || {};
    const groups = [
        { key: 'habilitado', count: s.habilitado || 0 },
        { key: 'construccion', count: s.construccion || 0 },
        { key: 'mejoras', count: s.mejoras || 0 },
        { key: 'inhabilitado', count: s.inhabilitado || 0 },
    ].filter((g) => g.count > 0);
    if (!groups.length) {
        const empty = document.createElement('p');
        empty.className = 'admin-hint';
        empty.textContent = Dashboard.t('admin.businessSectorPermsEmpty');
        sectorPermsList.appendChild(empty);
    } else {
        groups.forEach((g) => {
            const row = document.createElement('div');
            row.className = 'perm-status-row';
            const label = document.createElement('span');
            label.textContent = Dashboard.t(statusLabelKey(g.key));
            const count = document.createElement('span');
            count.className = 'perm-status-tag perm-status-tag-on';
            count.textContent = String(g.count);
            row.append(label, count);
            sectorPermsList.appendChild(row);
        });
    }
    // Pieza G: esta ventana es de solo lectura; para cambiar lo marcado se va al Árbol Maestro (columna de este giro).
    const countLine = document.getElementById('sector-perms-count-line');
    if (countLine) {
        countLine.textContent = sector.giroAccess
            ? Dashboard.t('admin.giroPermsCountDetail', { assigned: sector.giroAccess.assigned.toLocaleString(), total: sector.giroAccess.total.toLocaleString() })
            : '';
    }
    const goToTree = masterTreeLinkFor(sector);
    goToTree.classList.remove('giro-perms-link');
    goToTree.classList.add('btn', 'btn-secondary');
    goToTree.style.marginTop = '1rem';
    goToTree.style.display = 'inline-block';
    sectorPermsList.appendChild(goToTree);
    sectorPermsModal.hidden = false;
}

// --- Orden y clasificación del Giro --------------------------------------------
// El modal (réplica de Accesos Globales filtrada a lo que este Giro ya tiene asignado, con arrastre para reordenar y selector de clasificación por columna,
// "Propio/Hereda", "Restablecer orden original" y "Enviar solicitud" para quien no puede autorizar) es el mismo de todos los niveles: LevelLayoutModal.js.
const sectorLayoutModal = window.LevelLayoutModal.create({
    idPrefix: 'sector-order',
    stateUrl: (sector) => `/api/admin/business-sectors/${sector.id}/department-order`,
    grantsUrl: (sector) => `/api/admin/business-sectors/${sector.id}/grants`,
    titleKey: 'admin.giroReordenPersonalizadoTitle',
    subtitle: (sector) => sector.name || '',
    hintKey: 'admin.layoutDownHint',
    resetBodyKey: 'admin.layoutResetBody',
    resetBodyRequestKey: 'admin.layoutResetBodyRequest',
});
function openSectorOrderModal(sector) {
    return sectorLayoutModal.open(sector);
}

document.addEventListener('dashboard:language-changed', renderSectors);

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-business-sectors' });
        if (!role) return;
        if (role !== 'admin') {
            window.location.replace('Inicio-en.html');
            return;
        }
        renderNewSectorButton();
        renderCompareButton();
        await Promise.all([loadSectors(), loadSectorTypes()]);
    } catch (err) {
        console.error('Admin (Business Sectors) failed to initialize:', err);
    }
})();
