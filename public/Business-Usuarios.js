// ---------------------------------------------------------------------------
// "Usuarios" — Administración del Negocio: every account auto-created from
// Mi Recurso Humano (never from here), with 2 actions per row:
//   - Permisos Activados (read-only): what this user can ACTUALLY see today
//     — their own Puesto de Trabajo's default grants (green) + Permisos
//     Adicionales (yellow) + neither (red/locked), same PermissionCostTree
//     "clientTricolor" tree Nuestros Clientes' own "Permisos Contratados"
//     modal already uses.
//   - Permisos Adicionales (editable): grant extra modules/apartados/
//     pantallas on top of whatever this user's Puesto already gives them —
//     same idea as a client's own Permisos Adicionales in Admin-SaaS. Never
//     removes access, only adds.
// No profile-assignment UI here anymore: a user's baseline access comes
// straight from the Puesto they were hired into (see Roles). This screen
// used to be split across Usuarios + Accesos y Permisos; they're merged
// here now, one table instead of two showing overlapping data.
// Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------

// Las tres clasificaciones de fábrica de la tabla (franjas de arriba del encabezado): solo traen su color; el nombre sale del idioma de la pantalla.
if (Dashboard.setColumnClassMeta) {
    Dashboard.setColumnClassMeta('menu.classUsuPersona', '', '#2f6aa5');
    Dashboard.setColumnClassMeta('menu.classUsuEstatus', '', '#2a7a48');
    Dashboard.setColumnClassMeta('menu.classUsuAccesos', '', '#4f58c2');
}

let users = [];
let allowedSectionIds = null;
let costCenters = [];
let activeUserId = null;
let grantTree = null;

const tableBody = document.getElementById('users-table-body');
const emptyMsg = document.getElementById('users-empty');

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

// --- Permisos Activados (read-only, Puesto vs. adicional vs. ninguno) ------
const activePermsModal = document.getElementById('active-perms-modal');
const activePermsSubtitle = document.getElementById('active-perms-subtitle');
const activePermsContainer = document.getElementById('active-perms-container');
const activePermsNotice = document.getElementById('active-perms-notice');
const activePermsError = document.getElementById('active-perms-error');

let activePermsUser = null;
async function openActivePermsModal(user) {
    activePermsUser = user;
    activePermsNotice.hidden = true;
    activePermsSubtitle.textContent = `${user.name} (${user.username})`;
    activePermsError.hidden = true;
    activePermsContainer.innerHTML = '';
    activePermsModal.hidden = false;
    try {
        const res = await fetch(`/api/business/users/${user.id}/grants`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        showMissingAssignmentNotice(data.accessStatus, activePermsNotice);
        const order = await fetch(`/api/business/permission-order?level=usuario&entityId=${user.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const classOverrides = await fetch(`/api/business/permission-classifications?level=usuario&entityId=${user.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.overrides) || null).catch(() => null);
        const tree = window.PermissionCostTree.create(activePermsContainer, {
            order, classOverrides, mode: 'clientTricolor', interactive: false, columnLevels: true, costCenters,
            // Solo lo que la empresa contrató: lo que el perfil o los extras le dan sale normal y el resto de lo contratado, bloqueado.
            visibleGrants: data.contractGrants,
            historyEndpoint: '/api/business/user-grant-change-log', historyParams: { userId: user.id },
        });
        await tree.init(data.jobPositionGrants || [], [], data.grants || []);
    } catch {
        activePermsError.textContent = Dashboard.t('admin.loadError');
        activePermsError.hidden = false;
    }
}

function closeActivePermsModal() {
    activePermsModal.hidden = true;
}

document.getElementById('active-perms-close').addEventListener('click', closeActivePermsModal);
// «Permisos Activados» es solo para ver; de aquí se pasa directo a la ventana donde sí se otorgan (la llave de la fila)
document.getElementById('active-perms-grant').addEventListener('click', () => { const user = activePermsUser; closeActivePermsModal(); if (user) openGrantAccessModal(user); });
activePermsModal.addEventListener('click', (event) => { if (event.target === activePermsModal) closeActivePermsModal(); });

// --- Permisos Adicionales (editable extra grants) ---------------------------
const grantAccessModal = document.getElementById('grant-access-modal');
const grantAccessSubtitle = document.getElementById('grant-access-subtitle');
const grantAccessContainer = document.getElementById('grant-access-container');
const grantAccessNotice = document.getElementById('grant-access-notice');
const grantAccessVisibleStatuses = document.getElementById('grant-access-visible-statuses');
const grantAccessError = document.getElementById('grant-access-error');
const grantAccessSaveBtn = document.getElementById('grant-access-save');
const grantAccessLegendBtn = document.getElementById('grant-access-legend-btn');
const grantAccessLegend = document.getElementById('grant-access-legend');
const grantAccessStatusesBtn = document.getElementById('grant-access-statuses-btn');
const grantAccessStatusesPop = document.getElementById('grant-access-statuses-pop');

// Las dos ventanitas de la barra de arriba de «Otorgar Accesos» (la Simbología ⓘ y los Estatus): se abren una a la vez, sobre la tabla, sin mover los botones.
function setGrantAccessPop(which) {
    const pops = [[grantAccessLegendBtn, grantAccessLegend, 'legend'], [grantAccessStatusesBtn, grantAccessStatusesPop, 'statuses']];
    pops.forEach(([btn, pop, name]) => {
        const open = which === name && pop.hidden;
        pop.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        btn.classList.toggle('active', open);
    });
}
const GRANT_STATUS_LABEL_KEYS = { habilitado: 'admin.masterTreeStatusHabilitado', inhabilitado: 'admin.masterTreeStatusInhabilitado', construccion: 'admin.masterTreeStatusConstruccion', mejoras: 'admin.masterTreeStatusMejoras' };
function refreshGrantStatusesPill() {
    // con los 4 Estatus (el Usuario de Pruebas) basta decir «todos»; así la pastilla no ocupa toda la barra
    const names = pendingVisibleStatuses.length >= Object.keys(GRANT_STATUS_LABEL_KEYS).length
        ? [Dashboard.t('business.grantStatusAll')]
        : pendingVisibleStatuses.map((s) => Dashboard.t(GRANT_STATUS_LABEL_KEYS[s] || s));
    grantAccessStatusesBtn.textContent = '';
    const text = document.createElement('span');
    text.textContent = Dashboard.t('business.grantStatusPill', { list: names.join(', ') });
    const caret = document.createElement('i');
    caret.className = 'bx bx-chevron-down';
    caret.setAttribute('aria-hidden', 'true');
    grantAccessStatusesBtn.append(text, caret);
}
// Buscar un acceso, «Expandir todo» y el contador (Daniel, 2026-11-30): el buscador abre todo el árbol y deja solo las filas que coinciden con lo que contienen (sus pantallas, columnas…) y las que las llevan (su área, su departamento);
// lo que se dibuja de nuevo al marcar algo vuelve a pasar por el filtro.
const grantAccessSearch = document.getElementById('grant-access-search');
const grantAccessExpandBtn = document.getElementById('grant-access-expand-btn');
const grantAccessCounts = document.getElementById('grant-access-counts');
let grantAllExpanded = false;
let grantFilterTimer = 0;
const grantFold = (text) => String(text == null ? '' : text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function applyGrantFilter() {
    const q = grantFold(grantAccessSearch.value);
    const rows = Array.from(grantAccessContainer.querySelectorAll('.perm-tree-row'));
    const depthOf = (row) => { const m = /perm-tree-depth-(\d+)/.exec(row.className); return m ? Number(m[1]) : 0; };
    rows.forEach((row) => { row.hidden = false; });
    let none = false;
    if (q) {
        const keep = new Set();
        const stack = []; // los renglones que llevan al actual (su departamento, su área…)
        let matchDepth = -1; // mientras se está dentro de algo que coincide, todo lo de adentro se queda
        rows.forEach((row, i) => {
            const d = depthOf(row);
            while (stack.length && stack[stack.length - 1].d >= d) stack.pop();
            const label = row.querySelector('.perm-tree-cell-name');
            const hit = grantFold((label || row).textContent).includes(q);
            if (matchDepth >= 0 && d > matchDepth) keep.add(i);
            else matchDepth = -1;
            if (hit) { keep.add(i); stack.forEach((a) => keep.add(a.i)); matchDepth = d; }
            stack.push({ d, i });
        });
        rows.forEach((row, i) => { row.hidden = !keep.has(i); });
        none = !keep.size;
    }
    let note = grantAccessContainer.querySelector('.perm-tree-nomatch');
    if (none) {
        if (!note) { note = document.createElement('p'); note.className = 'admin-hint perm-tree-nomatch'; grantAccessContainer.appendChild(note); }
        note.textContent = Dashboard.t('business.grantNoMatches');
    } else if (note) note.remove();
}
function refreshGrantCounts() {
    if (!grantTree) { grantAccessCounts.textContent = ''; return; }
    const c = grantTree.getCounts();
    grantAccessCounts.textContent = Dashboard.t('business.grantCounts', { plan: c.plan, extra: c.extra });
}
function refreshGrantExpandBtn() {
    grantAccessExpandBtn.textContent = Dashboard.t(grantAllExpanded ? 'business.grantCollapseAll' : 'business.grantExpandAll');
    grantAccessExpandBtn.setAttribute('aria-pressed', String(grantAllExpanded));
}
grantAccessExpandBtn.addEventListener('click', () => {
    if (!grantTree) return;
    if (grantAllExpanded) grantTree.collapseAll(); else grantTree.expandAll();
    grantAllExpanded = !grantAllExpanded;
    refreshGrantExpandBtn();
    applyGrantFilter();
});
let grantSearchHad = false;
grantAccessSearch.addEventListener('input', () => {
    if (!grantTree) return;
    const has = !!grantAccessSearch.value.trim();
    // al empezar a escribir se abre todo (aunque se hubiera cerrado a mano algo después de «Expandir todo»)
    if (has && !grantSearchHad) { grantTree.expandAll(); grantAllExpanded = true; refreshGrantExpandBtn(); }
    grantSearchHad = has;
    applyGrantFilter();
});
// cada vez que el árbol se dibuja otra vez (marcar, abrir una fila) se vuelve a aplicar el filtro y se pone al día el contador
new MutationObserver(() => {
    clearTimeout(grantFilterTimer);
    grantFilterTimer = setTimeout(() => { if (!grantAccessModal.hidden) { if (grantAccessSearch.value.trim()) applyGrantFilter(); refreshGrantCounts(); } }, 40);
}).observe(grantAccessContainer, { childList: true });
// El párrafo que explica los Estatus vive en la Simbología (hint: false); aquí solo las fichas, dentro de la ventanita de la pastilla de arriba.
function renderGrantStatusChips() {
    window.VisibleStatusesChips.render(grantAccessVisibleStatuses, pendingVisibleStatuses, (next) => { pendingVisibleStatuses = next; refreshGrantStatusesPill(); }, { allowed: grantAssignableStatuses, hint: false });
    refreshGrantStatusesPill();
}
// La Simbología: todo lo que antes ocupaba la parte de arriba (qué significa cada marcador y cómo se usa) vive aquí, con los mismos marcadores de la tabla.
function renderGrantLegend() {
    const t = (k) => Dashboard.t(k);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const item = (marker, key) => `<span class="grant-legend-mark">${marker}</span><span>${esc(t(key))}</span>`;
    const tog = (kind, icon) => `<span class="perm-tree-status perm-tree-toggle-badge perm-tree-toggle-${kind}"><i class="bx ${icon}" aria-hidden="true"></i></span>`;
    grantAccessLegend.innerHTML = `<h4>${esc(t('business.grantLegendBtn'))}</h4>
        <p class="admin-hint">${esc(t('business.extraAccessHint'))}</p>
        <div class="grant-legend-grid">
            ${item(tog('green', 'bx-check'), 'business.grantLegendPlan')}
            ${item(tog('on', 'bx-plus-circle'), 'business.grantLegendExtra')}
            ${item(tog('off', 'bx-plus-circle'), 'business.grantLegendOff')}
            ${item(tog('mixed', 'bx-minus'), 'business.grantLegendMixed')}
            ${item('<span class="perm-tree-status perm-tree-status-blocked"><i class="bx bx-lock-alt" aria-hidden="true"></i></span>', 'business.grantLegendLock')}
            ${item('<span class="perm-tree-app-status perm-tree-app-status-green"><i class="bx bx-mobile-alt" aria-hidden="true"></i></span>', 'business.grantLegendApp')}
        </div>
        <p class="admin-hint"><b>${esc(t('admin.visibleStatusesLabel'))}</b> ${esc(t('admin.visibleStatusesHint'))}</p>
        <p class="admin-hint">${esc(t('business.grantLegendReplicate'))}</p>`;
}
grantAccessLegendBtn.addEventListener('click', () => { renderGrantLegend(); setGrantAccessPop('legend'); });
grantAccessStatusesBtn.addEventListener('click', () => setGrantAccessPop('statuses'));

// --- Replicar los accesos de otra persona (Daniel, 2026-11-30) ----------------------------------------------------------------------
// Se elige a la persona, qué copiar y cómo; la vista previa dice cuántos accesos entran y cuáles no se pueden dar (con su motivo). Nada se guarda: lo copiado queda marcado «Nuevo · sin guardar» en la tabla
// y se guarda con Guardar (la ventana también se puede deshacer). El puesto, el sitio, los departamentos y los centros de costos no cambian: eso se asigna en Mi Recurso Humano.
const replicateModal = document.getElementById('grant-replicate-modal');
const replicateSearch = document.getElementById('grant-replicate-search');
const replicatePeople = document.getElementById('grant-replicate-people');
const replicatePreview = document.getElementById('grant-replicate-preview');
const replicateApplyBtn = document.getElementById('grant-replicate-apply');
const replicateStatusesCheck = document.getElementById('grant-replicate-statuses');
const replicatedBanner = document.getElementById('grant-access-replicated');
let replicateSource = null; // { id, name, username, data }: lo que devolvió GET .../grants de la otra persona
let replicateUndo = null; // lo que hay que volver a poner si se presiona «Deshacer»
let replicatedFrom = null; // { id, name }: se manda al guardar para que el historial diga «Replicado de …»
let grantAssignableStatuses = ['habilitado'];

const replicateOpts = () => ({
    what: (document.querySelector('input[name="grant-rep-what"]:checked') || {}).value || 'all',
    how: (document.querySelector('input[name="grant-rep-how"]:checked') || {}).value || 'add',
});
function replicateCandidates(query) {
    const q = String(query || '').trim().toLowerCase();
    return users
        .filter((u) => !u.layoutOnly && u.id !== activeUserId && !u.is_client_admin && !u.isClientAdmin)
        .filter((u) => !q || `${u.name || ''} ${u.username || ''} ${u.jobPositionLabel || ''}`.toLowerCase().includes(q))
        .slice(0, 40);
}
function renderReplicatePeople() {
    const list = replicateCandidates(replicateSearch.value);
    replicatePeople.innerHTML = '';
    if (!list.length) {
        const empty = document.createElement('p');
        empty.className = 'admin-hint';
        empty.textContent = Dashboard.t('business.replicateNoPeople');
        replicatePeople.appendChild(empty);
        return;
    }
    list.forEach((u) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'grant-rep-person';
        btn.setAttribute('role', 'option');
        const selected = !!(replicateSource && replicateSource.id === u.id);
        btn.setAttribute('aria-selected', String(selected));
        btn.classList.toggle('selected', selected);
        const name = document.createElement('b');
        name.textContent = u.name || u.username;
        const meta = document.createElement('small');
        meta.textContent = [u.username, u.jobPositionLabel].filter(Boolean).join(' · ');
        btn.append(name, meta);
        btn.addEventListener('click', () => selectReplicateSource(u));
        replicatePeople.appendChild(btn);
    });
}
async function selectReplicateSource(u) {
    replicatePreview.textContent = Dashboard.t('business.replicateLoading');
    replicateApplyBtn.disabled = true;
    try {
        const res = await fetch(`/api/business/users/${u.id}/grants`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        replicateSource = { id: u.id, name: u.name || u.username, username: u.username, data: await res.json() };
    } catch {
        replicateSource = null;
        replicatePreview.textContent = Dashboard.t('business.replicateLoadError');
        renderReplicatePeople();
        return;
    }
    renderReplicatePeople();
    updateReplicatePreview();
}
function updateReplicatePreview() {
    replicatePreview.innerHTML = '';
    if (!replicateSource || !grantTree) {
        replicatePreview.textContent = Dashboard.t('business.replicatePickFirst');
        replicateApplyBtn.disabled = true;
        return;
    }
    const target = (users.find((u) => u.id === activeUserId) || {}).name || '';
    const r = grantTree.previewReplicate(replicateSource.data, replicateOpts());
    const line = (text) => { const p = document.createElement('p'); p.textContent = text; replicatePreview.appendChild(p); return p; };
    const heading = document.createElement('b');
    heading.textContent = Dashboard.t('business.replicatePreview');
    replicatePreview.appendChild(heading);
    if (!r.add && !r.remove) line(Dashboard.t('business.replicateNothing', { name: replicateSource.name }));
    if (r.add) line(Dashboard.t('business.replicateWillAdd', { n: r.add, name: target }));
    if (r.remove) line(Dashboard.t('business.replicateWillRemove', { n: r.remove }));
    if (r.blocked.length) {
        line(Dashboard.t('business.replicateBlocked', { n: r.blocked.length }));
        const chips = document.createElement('div');
        chips.className = 'grant-rep-chips';
        r.blocked.slice(0, 12).forEach((b) => {
            const chip = document.createElement('span');
            chip.className = 'grant-rep-chip';
            chip.textContent = `${b.label} · ${b.reason}`;
            chips.appendChild(chip);
        });
        if (r.blocked.length > 12) { const more = document.createElement('span'); more.className = 'grant-rep-chip'; more.textContent = `+${r.blocked.length - 12}`; chips.appendChild(more); }
        replicatePreview.appendChild(chips);
    }
    replicateApplyBtn.disabled = !(r.add || r.remove);
}
function openReplicateDialog() {
    if (!grantTree || !activeUserId) return;
    replicateSource = null;
    replicateSearch.value = '';
    document.querySelector('input[name="grant-rep-what"][value="all"]').checked = true;
    document.querySelector('input[name="grant-rep-how"][value="add"]').checked = true;
    replicateStatusesCheck.checked = true;
    renderReplicatePeople();
    updateReplicatePreview();
    replicateModal.hidden = false;
    replicateSearch.focus();
}
function closeReplicateDialog() { replicateModal.hidden = true; }
function hideReplicatedBanner() { replicatedBanner.hidden = true; replicatedFrom = null; replicateUndo = null; }
function applyReplicate() {
    if (!replicateSource || !grantTree) return;
    const opts = replicateOpts();
    const snapshot = { tree: grantTree.getState(), statuses: pendingVisibleStatuses.slice() };
    const r = grantTree.replicateFrom(replicateSource.data, opts);
    // los Estatus que ve la otra persona (solo los que quien da el acceso puede dar)
    if (replicateStatusesCheck.checked) {
        const theirs = (replicateSource.data.visibleStatuses || []).filter((s) => grantAssignableStatuses.includes(s));
        if (theirs.length) { pendingVisibleStatuses = theirs; renderGrantStatusChips(); }
    }
    replicateUndo = snapshot;
    replicatedFrom = { id: replicateSource.id, name: replicateSource.name };
    document.getElementById('grant-access-replicated-text').textContent = Dashboard.t('business.replicatedBanner', { name: replicateSource.name, n: r.add, blocked: r.blocked.length });
    replicatedBanner.hidden = false;
    closeReplicateDialog();
}
document.getElementById('grant-access-replicate').addEventListener('click', openReplicateDialog);
document.getElementById('grant-replicate-cancel').addEventListener('click', closeReplicateDialog);
replicateModal.addEventListener('click', (event) => { if (event.target === replicateModal) closeReplicateDialog(); });
replicateApplyBtn.addEventListener('click', applyReplicate);
replicateSearch.addEventListener('input', renderReplicatePeople);
document.querySelectorAll('input[name="grant-rep-what"], input[name="grant-rep-how"]').forEach((el) => el.addEventListener('change', updateReplicatePreview));
document.getElementById('grant-access-replicated-undo').addEventListener('click', () => {
    if (replicateUndo && grantTree) {
        grantTree.setState(replicateUndo.tree);
        pendingVisibleStatuses = replicateUndo.statuses;
        renderGrantStatusChips();
    }
    hideReplicatedBanner();
});
// Tracks the chip row's current selection between renders -- VisibleStatusesChips
// itself is stateless (see its own onChange callback), this is just where
// that state actually lives while the modal is open, same role activeUserId
// plays for which user it's open for.
let pendingVisibleStatuses = ['habilitado'];

// Los límites de siempre (Estatus y contrato) y uno más de esta persona: un centro de costos que no está en su «Asignación a laborar» (Mi Recurso Humano) no se puede dar aquí; sale con candado y su motivo.
// Sin asignación (assignedCostCenterIds null) no hay límite. El servidor aplica la misma regla al guardar (clampNewGrantsToLimits).
function grantLimitsForUser(data) {
    const base = Dashboard.buildGrantLimits(data.contractGrants, data.mainContractGrants);
    const assigned = Array.isArray(data.assignedCostCenterIds) ? data.assignedCostCenterIds : null;
    if (!assigned) return base;
    return {
        reason(sectionId, itemId, submenuId) {
            if (sectionId === 'main' && itemId === 'cc-list' && /^cc-\d+$/.test(String(submenuId || '')) && !assigned.includes(Number(String(submenuId).slice(3)))) return 'assignment';
            return base.reason(sectionId, itemId, submenuId);
        },
    };
}

// Lo que le falta a la persona (Mi Recurso Humano) para que sus accesos tengan efecto: puesto, sitio, departamentos o centros de costos.
function showMissingAssignmentNotice(status, target = grantAccessNotice) {
    const missing = [];
    if (status) {
        if (!status.hasPosition) missing.push(Dashboard.t('business.grantMissingPosition'));
        if (status.missingSites) missing.push(Dashboard.t('business.grantMissingSites'));
        if (status.missingDepartments) missing.push(Dashboard.t('business.grantMissingDepartments'));
        if (status.missingCenters) missing.push(Dashboard.t('business.grantMissingCenters'));
    }
    target.textContent = missing.length ? Dashboard.t('business.grantAccessMissing', { list: missing.join(', ') }) : '';
    target.hidden = !missing.length;
}

async function openGrantAccessModal(user) {
    activeUserId = user.id;
    grantAccessSubtitle.textContent = `${user.name} (${user.username})`;
    grantAccessError.hidden = true;
    grantAccessNotice.hidden = true;
    grantAccessContainer.innerHTML = '';
    grantAccessVisibleStatuses.innerHTML = '';
    hideReplicatedBanner();
    grantAccessLegend.hidden = true; grantAccessStatusesPop.hidden = true;
    grantAccessLegendBtn.setAttribute('aria-expanded', 'false'); grantAccessStatusesBtn.setAttribute('aria-expanded', 'false');
    grantAccessLegendBtn.title = Dashboard.t('business.grantLegendBtn');
    pendingVisibleStatuses = ['habilitado'];
    refreshGrantStatusesPill();
    grantAccessModal.hidden = false;
    try {
        const res = await fetch(`/api/business/users/${user.id}/grants`, { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        showMissingAssignmentNotice(data.accessStatus);
        // Tricolor, same as Nuestros Clientes' own Permisos Adicionales
        // (Admin-SaaS.js): what the Puesto already grants shows green/locked
        // instead of an indistinguishable blank checklist, so this reads as
        // "add something EXTRA" rather than "reassign everything from
        // scratch" -- restricted to allowedSectionIds so a user can never be
        // offered a módulo their own client hasn't contracted.
        const order = await fetch(`/api/business/permission-order?level=usuario&entityId=${user.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const classOverrides = await fetch(`/api/business/permission-classifications?level=usuario&entityId=${user.id}`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.overrides) || null).catch(() => null);
        // Relación de Accesos para personas: el candado del mínimo y el «Recomendado» en vivo (si no cargan, el árbol funciona igual y el servidor aplica lo mismo al guardar)
        const personAccessRules = await fetch('/api/business/access-rules', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.rules) || null).catch(() => null);
        grantTree = window.PermissionCostTree.create(grantAccessContainer, {
            order, classOverrides, mode: 'clientTricolor', interactive: true, allowRemove: true, allowedSectionIds, columnLevels: true, costCenters, tableLayout: true,
            grantLimits: grantLimitsForUser(data), personAccessRules,
            historyEndpoint: '/api/business/user-grant-change-log', historyParams: { userId: user.id },
        });
        await grantTree.init(data.jobPositionGrants || [], [], data.grants || [], null, data.exclusions || []);
        grantAccessSearch.value = ''; grantSearchHad = false; grantAllExpanded = false; refreshGrantExpandBtn(); refreshGrantCounts();
        // Solo los Estatus que la cuenta del administrador puede ver se pueden dar; si el usuario tenía de más, queda en lo permitido.
        const assignable = Array.isArray(data.assignableStatuses) && data.assignableStatuses.length ? data.assignableStatuses : ['habilitado'];
        const currentStatuses = (data.visibleStatuses && data.visibleStatuses.length ? data.visibleStatuses : ['habilitado']).filter((s) => assignable.includes(s));
        pendingVisibleStatuses = currentStatuses.length ? currentStatuses : ['habilitado'];
        grantAssignableStatuses = assignable;
        renderGrantStatusChips();
    } catch {
        grantAccessError.textContent = Dashboard.t('admin.loadError');
        grantAccessError.hidden = false;
    }
}

function closeGrantAccessModal() {
    grantAccessModal.hidden = true;
    closeReplicateDialog();
    hideReplicatedBanner();
    grantTree = null;
    activeUserId = null;
}

document.getElementById('grant-access-cancel').addEventListener('click', closeGrantAccessModal);
grantAccessModal.addEventListener('click', (event) => { if (event.target === grantAccessModal) closeGrantAccessModal(); });

grantAccessSaveBtn.addEventListener('click', async () => {
    if (!activeUserId || !grantTree) return;
    grantAccessSaveBtn.disabled = true;
    try {
        // Both saved together under this one Guardar (confirmed live,
        // 2026-09-27: "Sí, ahí mismo en el modal") -- 2 independent rows
        // server-side (user_grants vs. users.visible_statuses), but one
        // save action from here.
        const [grantsRes, statusesRes] = await Promise.all([
            fetch(`/api/business/users/${activeUserId}/grants`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ grants: grantTree.getClientGrants(), exclusions: grantTree.getExclusions(), keep: grantTree.getKeepGrants(), replicatedFrom }),
            }),
            fetch(`/api/business/users/${activeUserId}/visible-statuses`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ statuses: pendingVisibleStatuses }),
            }),
        ]);
        if (!grantsRes.ok || !statusesRes.ok) {
            const failed = !grantsRes.ok ? grantsRes : statusesRes;
            const body = await failed.json().catch(() => ({}));
            const err = new Error('save failed');
            err.limitMessage = Dashboard.limitErrorMessage(body);
            throw err;
        }
        const saved = await grantsRes.json().catch(() => ({}));
        const savedUser = users.find((u) => u.id === activeUserId) || null;
        closeGrantAccessModal();
        Dashboard.showToast(Dashboard.t('main.changeSaved'), 'success');
        const droppedNotice = Dashboard.limitDroppedMessage(saved.dropped);
        if (droppedNotice) Dashboard.showToast(droppedNotice, 'warning');
        // Evaluación de 15 preguntas (apagada por omisión): si lo que se acaba de dar ya tiene su ficha publicada, se pregunta si es obligatorio revisarla y aprobarla (el servidor ya la dejó como «recomendada»)
        if (savedUser && Array.isArray(saved.evalAsk) && saved.evalAsk.length) await askEvalRequired(savedUser, saved.evalAsk);
        // Relación de Accesos: si el mínimo de lo que esta persona opera entró solo, se avisa y se vuelve a abrir el árbol para que se vea marcado
        if (Dashboard.showMinimumAutoEnabledNotice(saved, { person: true }) && savedUser) await openGrantAccessModal(savedUser);
    } catch (err) {
        grantAccessError.textContent = (err && err.limitMessage) || Dashboard.t('admin.saveError');
        grantAccessError.hidden = false;
    } finally {
        grantAccessSaveBtn.disabled = false;
    }
});

// «¿Es obligatorio que revise la documentación y apruebe la evaluación?» (Material de apoyo › Mis evaluaciones): tres opciones, la recomendada primero; cerrar sin elegir la deja como «recomendada» (nadie se bloquea por accidente).
function askEvalRequired(user, items) {
    return new Promise((resolve) => {
        const en = localStorage.getItem('lang') === 'en';
        const names = items.map((i) => (en ? (i.label.en || i.label.es) : i.label.es));
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        const panel = document.createElement('div');
        panel.className = 'modal-panel';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.dataset.helpKey = 'evPreguntaAdmin';
        const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };
        const choices = [['screen', 'main.evAskScreen'], ['optional', 'main.evAskOptional'], ['system', 'main.evAskSystem']];
        const form = make('div', 'ev-ask-choices');
        choices.forEach(([value, key], n) => {
            const label = make('label', 'ev-choice');
            const input = document.createElement('input');
            input.type = 'radio'; input.name = 'ev-ask'; input.value = value; input.checked = n === 0;
            label.append(input, make('span', '', Dashboard.t(key)));
            form.appendChild(label);
        });
        const error = make('p', 'admin-error'); error.setAttribute('role', 'alert'); error.hidden = true;
        const no = make('button', 'btn btn-secondary', Dashboard.t('main.evAskLater')); no.type = 'button';
        const yes = make('button', 'btn', Dashboard.t('main.evAskAccept')); yes.type = 'button';
        const actions = make('div', 'admin-form-actions'); actions.append(no, yes);
        const list = names.slice(0, 6).join(', ') + (names.length > 6 ? ` +${names.length - 6}` : '');
        panel.append(make('h3', '', Dashboard.t('main.evAskTitle')), make('p', 'exp-note', Dashboard.t('main.evAskText', { person: user.name || user.username, list })), form, error, actions);
        overlay.appendChild(panel);
        document.body.appendChild(overlay);
        const finish = () => { overlay.remove(); document.removeEventListener('keydown', onKey); resolve(); };
        const onKey = (event) => { if (event.key === 'Escape') finish(); };
        document.addEventListener('keydown', onKey);
        overlay.addEventListener('click', (event) => { if (event.target === overlay) finish(); });
        no.addEventListener('click', finish);
        yes.addEventListener('click', async () => {
            const mode = (panel.querySelector('input[name="ev-ask"]:checked') || {}).value || 'optional';
            if (mode === 'optional') { finish(); return; }
            yes.disabled = true;
            try {
                const res = await fetch('/api/business/material-eval/mode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ userId: user.id, hrefs: items.map((i) => i.href), mode }) });
                if (!res.ok) throw new Error('mode failed');
                Dashboard.showToast(Dashboard.t('main.evAskDone'), 'success');
                finish();
            } catch { error.textContent = Dashboard.t('admin.saveError'); error.hidden = false; yes.disabled = false; }
        });
        yes.focus();
    });
}

document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!activePermsModal.hidden) closeActivePermsModal();
    // Escape cierra primero la ventanita abierta (Simbología o Estatus) y, con otro Escape, la ventana
    if (!replicateModal.hidden) { closeReplicateDialog(); return; }
    if (!grantAccessModal.hidden) {
        if (!grantAccessLegend.hidden || !grantAccessStatusesPop.hidden) setGrantAccessPop(null);
        else closeGrantAccessModal();
    }
});

// --- Activar / Inactivar -----------------------------------------------------
async function toggleUserActive(user) {
    try {
        const res = await fetch(`/api/business/users/${user.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ active: !user.active }),
        });
        if (!res.ok) throw new Error('save failed');
        await loadUsers();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}

// --- Reestablecer Rol (individual / masivo) ----------------------------------
// Wipes Permisos Adicionales (user_grants is purely additive — see
// setUserGrants in db.js) so effective access goes back to exactly what
// the user's Puesto de Trabajo (Roles) defines, nothing more.
async function resetUserRole(user) {
    if (!(await Dashboard.confirm(Dashboard.t('business.resetRoleConfirm', { name: user.name })))) return;
    try {
        const res = await fetch(`/api/business/users/${user.id}/reset-role`, { method: 'POST', credentials: 'include' });
        if (!res.ok) throw new Error('reset failed');
        Dashboard.showToast(Dashboard.t('business.resetRoleSuccess'), 'success');
        await loadUsers();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
}

document.getElementById('reset-all-roles-btn').addEventListener('click', async () => {
    if (!(await Dashboard.confirm(Dashboard.t('business.resetAllRolesConfirm')))) return;
    try {
        const res = await fetch('/api/business/users/reset-all-roles', { method: 'POST', credentials: 'include' });
        if (!res.ok) throw new Error('reset failed');
        const { count } = await res.json();
        Dashboard.showToast(Dashboard.t('business.resetAllRolesSuccess', { count }), 'success');
        await loadUsers();
    } catch {
        Dashboard.showToast(Dashboard.t('admin.saveError'), 'error');
    }
});

// --- Table --------------------------------------------------------------
function operationalBadgeClass(status) {
    if (status === 'active') return 'admin-badge-activo';
    if (status === 'inactive') return 'admin-badge-inactivo';
    return 'admin-badge-suspendido';
}
function operationalLabelKey(status) {
    if (status === 'active') return 'business.hrStatusEffectActive';
    if (status === 'inactive') return 'business.hrStatusEffectInactive';
    return 'business.hrStatusEffectSuspended';
}

// --- Orden y clasificación de la persona -------------------------------------
// Mismo modal que el de los demás niveles (LevelLayoutModal.js). Lo que se cambia le llega solo a esa persona; restablecer vuelve a lo de su perfil (su puesto). Lo ve el
// administrador del cliente y quien tenga Personalizar para las personas que están debajo de él en el organigrama; sin Autorizar, el cambio se pide a su jefe.
const usuarioLayoutModal = window.LevelLayoutModal.create({
    idPrefix: 'usuario-layout',
    titleKey: 'admin.layoutTitleUsuario',
    stateUrl: (user) => `/api/business/level-layout/usuario/${user.id}`,
    statusUrl: '/api/business/master-permission-status',
    costsUrl: null,
    subtitle: (user) => user.name || '',
    hintKey: 'admin.layoutDownHintUsuario',
    resetBodyKey: 'admin.layoutResetBodyUsuario',
    resetBodyRequestKey: 'admin.layoutResetBodyRequestUsuario',
});
function buildUserLayoutButton(user) {
    const layoutBtn = document.createElement('button');
    layoutBtn.type = 'button';
    layoutBtn.className = 'admin-icon-btn';
    layoutBtn.setAttribute('aria-label', Dashboard.t('admin.layoutTitleUsuario'));
    layoutBtn.title = Dashboard.t('admin.layoutTitleUsuario');
    layoutBtn.setAttribute('data-help-key', 'usuarioReordenPersonalizado');
    layoutBtn.innerHTML = '<i class="bx bx-sort-alt-2" aria-hidden="true"></i>';
    layoutBtn.addEventListener('click', () => usuarioLayoutModal.open(user));
    return layoutBtn;
}

function renderUsersTable() {
    tableBody.innerHTML = '';
    emptyMsg.hidden = users.length > 0;
    users.forEach((user) => {
        const tr = document.createElement('tr');
        if (user.layoutOnly) {
            // Quien no es administrador del cliente: solo el nombre, el puesto y su botón; las demás columnas son del administrador (cada celda lleva su columna para que la tabla las acomode).
            const cell = (col, text) => {
                const td = document.createElement('td');
                td.dataset.col = col;
                td.textContent = text || '—';
                return td;
            };
            const tdLayoutActions = document.createElement('td');
            tdLayoutActions.dataset.col = 'actions';
            tdLayoutActions.className = 'admin-table-actions';
            tdLayoutActions.appendChild(buildUserLayoutButton(user));
            tr.append(
                cell('accUsername', ''), cell('accName', user.name), cell('accEmail', ''), cell('accJobPosition', user.positionName), cell('accCreated', ''),
                cell('accHrStatus', ''), cell('accOperationalStatus', ''), cell('accActivePerms', ''), tdLayoutActions,
            );
            tableBody.appendChild(tr);
            return;
        }
        tr.dataset.operationalStatus = user.operationalStatus || 'active';

        const tdUsername = document.createElement('td');
        tdUsername.dataset.col = 'accUsername';
        tdUsername.textContent = user.username;
        const tdName = document.createElement('td');
        tdName.dataset.col = 'accName';
        tdName.textContent = user.name;
        const tdEmail = document.createElement('td');
        tdEmail.dataset.col = 'accEmail';
        tdEmail.textContent = /@sgn\.invalid$/i.test(user.email || '') ? '' : user.email; // el correo de relleno de quien se dio de alta sin correo no se muestra
        // Nombre del Puesto: la columna existe desde el principio pero la fila nunca llevaba su celda, y todo lo demás se recorría una columna a la izquierda (bajo «Nombre del Puesto» salía la fecha de creación).
        const tdJobPosition = document.createElement('td');
        tdJobPosition.dataset.col = 'accJobPosition';
        tdJobPosition.textContent = user.jobPositionLabel || '';
        const tdCreated = document.createElement('td');
        tdCreated.dataset.col = 'accCreated';
        Dashboard.renderLocalDate(tdCreated, user.created_at);

        // Estatus RH — read-only here, sourced from Recursos Humanos /
        // Administración de Personal / Mi Recurso Humano (Business-EstatusRH
        // catalog). Never editable from this screen.
        const tdHrStatus = document.createElement('td');
        tdHrStatus.dataset.col = 'accHrStatus';
        if (user.hrStatusName) {
            const badge = document.createElement('span');
            badge.className = `admin-badge ${operationalBadgeClass(user.hrStatusEffect)}`;
            badge.textContent = user.hrStatusName;
            tdHrStatus.appendChild(badge);
        } else {
            tdHrStatus.textContent = '—';
        }

        // Estatus Operativo — derived from Estatus RH (see
        // computeOperationalStatus in db.js). The manual toggle is only
        // clickable when Estatus RH is Activo (or this user has no HR
        // record at all) — any other Estatus RH value forces Suspendido/
        // Inactivo here and the toggle shows locked instead.
        const tdOperationalStatus = document.createElement('td');
        tdOperationalStatus.dataset.col = 'accOperationalStatus';
        const opBadge = document.createElement('span');
        opBadge.className = `admin-badge ${operationalBadgeClass(user.operationalStatus)}`;
        opBadge.textContent = Dashboard.t(operationalLabelKey(user.operationalStatus));
        const opToggleBtn = document.createElement('button');
        opToggleBtn.type = 'button';
        opToggleBtn.className = 'admin-icon-btn';
        const isForcedByHr = user.hrStatusEffect === 'suspended' || user.hrStatusEffect === 'inactive';
        if (user.accessWaiting) {
            // En espera (Modelo vivo, pieza 2c): recibe su acceso al liberar la compañía, no se habilita a mano
            opToggleBtn.disabled = true;
            opToggleBtn.innerHTML = '<i class="bx bx-time-five" aria-hidden="true"></i>';
            opToggleBtn.setAttribute('aria-label', Dashboard.t('main.hrAccessWaitingHint'));
            opToggleBtn.title = Dashboard.t('main.hrAccessWaitingHint');
            opToggleBtn.setAttribute('data-help-key', 'hrAccessWaiting');
        } else if (isForcedByHr) {
            opToggleBtn.disabled = true;
            opToggleBtn.innerHTML = '<i class="bx bx-lock-alt" aria-hidden="true"></i>';
            opToggleBtn.setAttribute('aria-label', Dashboard.t('business.accesosOperationalLocked'));
            opToggleBtn.title = Dashboard.t('business.accesosOperationalLocked');
            opToggleBtn.setAttribute('data-help-key', 'operationalStatusLocked');
        } else {
            opToggleBtn.innerHTML = `<i class="bx ${user.active ? 'bx-x-circle' : 'bx-check-circle'}" aria-hidden="true"></i>`;
            opToggleBtn.setAttribute('aria-label', Dashboard.t(user.active ? 'admin.deactivate' : 'admin.activate'));
            opToggleBtn.title = Dashboard.t(user.active ? 'admin.deactivate' : 'admin.activate');
            opToggleBtn.setAttribute('data-help-key', user.active ? 'deactivate' : 'activate');
            opToggleBtn.addEventListener('click', () => toggleUserActive(user));
        }
        tdOperationalStatus.append(opBadge, opToggleBtn);

        const tdActivePerms = document.createElement('td');
        tdActivePerms.dataset.col = 'accActivePerms';
        const activePermsBtn = document.createElement('button');
        activePermsBtn.type = 'button';
        activePermsBtn.className = 'admin-icon-btn';
        activePermsBtn.setAttribute('data-help-key', 'activePermissionsTree');
        activePermsBtn.setAttribute('aria-label', Dashboard.t('business.accesosActivePermsBtn'));
        activePermsBtn.title = Dashboard.t('business.accesosActivePermsBtn');
        activePermsBtn.innerHTML = '<i class="bx bx-sitemap" aria-hidden="true"></i>';
        activePermsBtn.addEventListener('click', () => openActivePermsModal(user));
        tdActivePerms.appendChild(activePermsBtn);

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
        historyBtn.addEventListener('click', () => Dashboard.openChangeHistory('usuarios', user.id));
        tdActions.appendChild(historyBtn);
        const grantBtn = document.createElement('button');
        grantBtn.type = 'button';
        grantBtn.className = 'admin-icon-btn';
        grantBtn.setAttribute('data-help-key', 'grantAccess');
        grantBtn.setAttribute('aria-label', Dashboard.t('business.accesosGrantTitle'));
        grantBtn.title = Dashboard.t('business.accesosGrantTitle');
        grantBtn.innerHTML = '<i class="bx bx-key" aria-hidden="true"></i>';
        grantBtn.addEventListener('click', () => openGrantAccessModal(user));
        tdActions.appendChild(grantBtn);

        const resetRoleBtn = document.createElement('button');
        resetRoleBtn.type = 'button';
        resetRoleBtn.className = 'admin-icon-btn';
        resetRoleBtn.setAttribute('data-help-key', 'resetRole');
        resetRoleBtn.setAttribute('aria-label', Dashboard.t('business.resetRoleBtn'));
        resetRoleBtn.title = Dashboard.t('business.resetRoleBtn');
        resetRoleBtn.innerHTML = '<i class="bx bx-reset" aria-hidden="true"></i>';
        resetRoleBtn.addEventListener('click', () => resetUserRole(user));
        tdActions.appendChild(resetRoleBtn);
        tdActions.appendChild(buildUserLayoutButton(user));

        tr.append(tdUsername, tdName, tdEmail, tdJobPosition, tdCreated, tdHrStatus, tdOperationalStatus, tdActivePerms, tdActions);
        tableBody.appendChild(tr);
    });
    applyUsersFilters();
}

// Filtro panel (see Dashboard.js for the Filtrar/Limpiar toolbar buttons and
// the generic open/close wiring — this page only owns what the fields mean).
function applyUsersFilters() {
    const text = (document.getElementById('filter-search-text')?.value || '').trim().toLowerCase();
    const operationalStatus = document.getElementById('filter-operational-status')?.value || '';
    tableBody.querySelectorAll('tr').forEach((tr) => {
        let visible = true;
        if (text) {
            const haystack = ['accUsername', 'accName', 'accEmail']
                .map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '')
                .join(' ');
            if (!SearchSyntax.matches('contains', text, haystack)) visible = false;
        }
        if (operationalStatus && tr.dataset.operationalStatus !== operationalStatus) visible = false;
        tr.hidden = !visible;
    });
}
document.getElementById('filter-bar')?.addEventListener('data-table:filter-apply', applyUsersFilters);
document.getElementById('filter-bar')?.addEventListener('data-table:filter-clear', applyUsersFilters);

async function loadUsers() {
    try {
        const res = await fetch('/api/business/users', { credentials: 'include' });
        if (res.status === 403) {
            // No es administrador del cliente: solo las personas a las que puede cambiarles el orden y la clasificación (las de abajo en el organigrama).
            const mine = await fetch('/api/business/layout-targets/usuario', { credentials: 'include' });
            if (!mine.ok) throw new Error('load failed');
            users = ((await mine.json()).users || []).map((u) => ({ ...u, layoutOnly: true }));
            renderUsersTable();
            return;
        }
        if (!res.ok) throw new Error('load failed');
        const data = await res.json();
        users = data.users || [];
        renderUsersTable();
    } catch {
        emptyMsg.textContent = Dashboard.t('admin.loadError');
        emptyMsg.hidden = false;
    }
}

document.addEventListener('dashboard:language-changed', () => {
    renderUsersTable();
});

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'business-users' });
        if (!role) return;
        await Promise.all([loadUsers(), loadContractedModules(), loadCostCentersForTree()]);
        // Descargar (Excel, CSV o PDF): baja SOLO lo que se ve, o sea los renglones que pasan los filtros y las columnas que no están ocultas (Daniel, 2026-11-30: «solo lo filtrado»).
        if (Dashboard.attachTableDownloadButton) Dashboard.attachTableDownloadButton('usuarios', { getTitle: () => `${Dashboard.t('business.usersTitle')}_${Dashboard.fileStamp()}` });
    } catch (err) {
        console.error('Business (Usuarios) failed to initialize:', err);
    }
})();
