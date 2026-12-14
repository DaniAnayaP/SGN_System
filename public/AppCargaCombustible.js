// ---------------------------------------------------------------------------
// Carga Combustible (App) — a practical, one-field-at-a-time form instead of
// Sistema Web's table (see OpTransVolCargaCombustible.js for the desktop
// version of this same data, same /api/business/fuel-loading-records
// backend). Two screens: the list of active (not-yet-complete) cargas + "+
// Nueva Carga", and the field-by-field form for whichever carga is open.
//
// "+ Nueva Carga" only opens an in-memory draft (no id yet) -- the record is
// only actually created on the server once its FIRST field is confirmed
// (see commitFieldValue), same draft pattern as Tipos de Unidad/Nuestras
// Cotizaciones/etc. Tapping "+ Nueva Carga" and backing out without typing
// anything never leaves a blank carga behind. From that first confirm
// onward, every one of its 12 fields, identifying ones included, is filled
// in one at a time via PATCH, each going through the exact same column-level
// permission/pending-approval workflow as every other table in this app
// (checkAndLogFieldChanges): confirming a field you have ver-y-operar/editar
// on saves it right away and locks it; touching an already-saved field again
// only works with editar, and goes to whoever holds Autorizar on that column
// instead of applying immediately. Once a field is confirmed for real it's
// on the server — leaving mid-way keeps it, ready to resume from "Cargas
// activas". Each
// field also locks until its own Regla de Orden de Llenado gate (if any) is
// filled — same enforcement model as the desktop table's own 🔗 icon
// (applyFieldFillRules), just read directly here instead of through a
// <table> cell. With no rules configured (the default), every field starts
// open — filling in any subset of them is always valid progress, never
// all-or-nothing.
// ---------------------------------------------------------------------------

const SUPPORTED_LANGS = ['en', 'es'];
const DEFAULT_LANG = 'en';
let dict = {};

function t(key, params = {}) {
    const value = key.split('.').reduce((obj, part) => obj?.[part], dict);
    if (typeof value !== 'string') return key;
    return value.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`);
}

async function loadLanguage() {
    const stored = localStorage.getItem('lang');
    const lang = SUPPORTED_LANGS.includes(stored) ? stored : DEFAULT_LANG;
    try {
        const res = await fetch(`i18n/${lang}.json`);
        if (res.ok) dict = await res.json();
    } catch {
        dict = {};
    }
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    const titleEl = document.querySelector('title[data-i18n]');
    if (titleEl) document.title = t(titleEl.dataset.i18n);
}

// Same shape as AppInicio.js's own showToast (icon, message, close X, timed
// progress bar) — duplicated rather than shared, same convention every
// other App page this session follows (plain <script> tags, no modules).
function showToast(message, duration = 4000) {
    const container = document.getElementById('home-toast-container');
    const toast = document.createElement('div');
    toast.className = 'home-toast';
    toast.setAttribute('role', 'status');
    const icon = document.createElement('span');
    icon.className = 'home-toast-icon';
    icon.innerHTML = '<i class="bx bx-info-circle" aria-hidden="true"></i>';
    const msgEl = document.createElement('p');
    msgEl.className = 'home-toast-message';
    msgEl.textContent = message;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'home-toast-close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
    const progress = document.createElement('div');
    progress.className = 'home-toast-progress';
    let dismissTimer = null;
    const close = () => {
        if (dismissTimer) clearTimeout(dismissTimer);
        toast.classList.remove('home-toast-visible');
        setTimeout(() => toast.remove(), 300);
    };
    closeBtn.addEventListener('click', close);
    toast.append(icon, msgEl, closeBtn, progress);
    container.appendChild(toast);
    void toast.offsetWidth;
    toast.classList.add('home-toast-visible');
    progress.style.transitionDuration = `${duration}ms`;
    progress.style.width = '0';
    dismissTimer = setTimeout(close, duration);
}

// --- Estilo (theme) — same mechanism as AppInicio.js, applied here too so
// switching styles there is reflected consistently across every App page. --
let clientColorPalette = null;
let clientPrimaryColor = null;
const INSTITUTIONAL_THEME_PROPS = [
    '--home-bg', '--home-bg-grad-1', '--home-bg-grad-2', '--home-tabbar-bg',
    '--home-surface', '--home-surface-2', '--home-neutral-soft',
    '--home-border', '--home-divider',
    '--home-text-primary', '--home-text-secondary', '--home-text-tertiary', '--home-text-muted',
    '--home-accent', '--home-accent-strong-1', '--home-accent-strong-2', '--home-on-accent',
    '--home-header-grad-1', '--home-header-grad-2', '--home-on-header',
];
function applyInstitutionalTheme() {
    const palette = clientColorPalette
        || (clientPrimaryColor && window.ColorPalette ? window.ColorPalette.suggestPalette(clientPrimaryColor) : null);
    if (!palette) return;
    const root = document.body.style;
    root.setProperty('--home-bg', palette.bg || '#0e1e33');
    root.setProperty('--home-bg-grad-1', palette.bg || '#0e1e33');
    root.setProperty('--home-bg-grad-2', palette.bg || '#0e1e33');
    root.setProperty('--home-tabbar-bg', palette.bg || '#0e1e33');
    root.setProperty('--home-surface', palette.surface || '#16304d');
    root.setProperty('--home-surface-2', palette.surface || '#16304d');
    root.setProperty('--home-neutral-soft', palette.surface || '#16304d');
    root.setProperty('--home-border', palette.border || '#2a4d70');
    root.setProperty('--home-divider', palette.border || '#2a4d70');
    root.setProperty('--home-text-primary', palette.textPrimary || '#ffffff');
    root.setProperty('--home-text-secondary', palette.textSecondary || '#c9d9e8');
    root.setProperty('--home-text-tertiary', palette.textSecondary || '#c9d9e8');
    root.setProperty('--home-text-muted', palette.textSecondary || '#c9d9e8');
    root.setProperty('--home-accent', palette.accent || '#7fd1ff');
    root.setProperty('--home-accent-strong-1', palette.accent || '#2f6fae');
    root.setProperty('--home-accent-strong-2', palette.accent || '#2f6fae');
    root.setProperty('--home-on-accent', palette.accentText || '#ffffff');
    root.setProperty('--home-header-grad-1', palette.tooltipBg || '#1c3a5e');
    root.setProperty('--home-header-grad-2', palette.tooltipBg || '#1c3a5e');
    root.setProperty('--home-on-header', palette.tooltipText || '#ffffff');
}
function getStoredStyle() {
    const stored = localStorage.getItem('style');
    return ['light', 'dark', 'institutional', 'futuristic'].includes(stored) ? stored : 'light';
}
function applyStyle(style) {
    document.body.classList.remove('institutional-mode', 'dark-mode', 'futuristic-mode');
    INSTITUTIONAL_THEME_PROPS.forEach((prop) => document.body.style.removeProperty(prop));
    if (style === 'institutional') { document.body.classList.add('institutional-mode'); applyInstitutionalTheme(); }
    else if (style === 'dark') document.body.classList.add('dark-mode');
    else if (style === 'futuristic') document.body.classList.add('futuristic-mode');
}
async function loadBrandingForTheme() {
    try {
        const res = await fetch(apiUrl('/api/business/branding'), { credentials: 'include' });
        if (!res.ok) return;
        const { branding } = await res.json();
        clientColorPalette = branding.colorPalette || null;
        clientPrimaryColor = branding.primaryColor || null;
        if (getStoredStyle() === 'institutional') applyInstitutionalTheme();
    } catch {
        // Falls back to the static per-theme CSS already applied.
    }
}

const TABLE_KEY = 'carga-combustible';

// --- Field catalog -----------------------------------------------------
// Every field's apiKey matches a real FUEL_LOADING_PATCHABLE_FIELDS key in
// db.js — including the identifying ones and centroCostos, all uniformly
// PATCHable now (see the file header note above).
const FIELDS = [
    { id: 'date', group: 'ident', apiKey: 'date', labelKey: 'main.colCargaFechaRegistro', hintKey: 'home.cargaHintFecha', type: 'date', icon: 'bx-calendar', colId: 'colCargaFechaRegistro' },
    { id: 'loadSite', group: 'ident', apiKey: 'loadSite', labelKey: 'main.colCargaSitio', hintKey: 'home.cargaHintSitio', type: 'text', icon: 'bx-pin', colId: 'colCargaSitio' },
    { id: 'operator', group: 'ident', apiKey: 'operator', labelKey: 'main.colCargaOperador', hintKey: 'home.cargaHintOperador', type: 'text', icon: 'bx-user', colId: 'colCargaOperador', autoFill: true },
    { id: 'coordinator', group: 'ident', apiKey: 'coordinator', labelKey: 'main.colCargaCoordinador', hintKey: 'home.cargaHintCoordinador', type: 'text', icon: 'bx-user-check', colId: 'colCargaCoordinador' },
    { id: 'ecoUnit', group: 'ident', apiKey: 'ecoUnit', labelKey: 'main.colCargaEcoUnidad', hintKey: 'home.cargaHintEcoUnidad', type: 'text', icon: 'bx-id-card', colId: 'colCargaEcoUnidad' },
    {
        id: 'fuelType', group: 'ident', apiKey: 'fuelType', labelKey: 'main.colFuelType', hintKey: 'home.cargaHintTipoCombustible', type: 'select', icon: 'bx-gas-pump', colId: 'colFuelType',
        optionGroups: [
            { labelKey: 'main.fuelTypeGasolineGroup', options: [{ value: 'magna', labelKey: 'main.fuelTypeMagna' }, { value: 'premium', labelKey: 'main.fuelTypePremium' }] },
            { options: [{ value: 'diesel', labelKey: 'main.fuelTypeDiesel' }] },
        ],
    },
    { id: 'centroCostos', group: 'ident', apiKey: 'centroCostos', labelKey: 'main.colSysCentroCostos', hintKey: 'home.cargaHintCentroCostos', type: 'costCenter', icon: 'bx-purchase-tag-alt', colId: 'colSysCentroCostos', autoFill: true },
    { id: 'tripBefore', group: 'op', apiKey: 'tripBefore', labelKey: 'main.colCargaTripAntes', hintKey: 'home.cargaHintTripAntes', type: 'number', icon: 'bx-tachometer', colId: 'colCargaTripAntes' },
    { id: 'tripBeforeEvidence', group: 'op', apiKey: 'tripBeforeEvidence', labelKey: 'main.colCargaTripAntesEvidencia', hintKey: 'home.cargaHintFoto', type: 'photo', icon: 'bx-camera', colId: 'colCargaTripAntesEvidencia' },
    { id: 'tripAfter', group: 'op', apiKey: 'tripAfter', labelKey: 'main.colCargaTripDespues', hintKey: 'home.cargaHintTripDespues', type: 'number', icon: 'bx-tachometer', colId: 'colCargaTripDespues' },
    { id: 'tripAfterEvidence', group: 'op', apiKey: 'tripAfterEvidence', labelKey: 'main.colCargaTripDespuesEvidencia', hintKey: 'home.cargaHintFoto', type: 'photo', icon: 'bx-camera', colId: 'colCargaTripDespuesEvidencia' },
    { id: 'totalCost', group: 'op', apiKey: 'totalCost', labelKey: 'main.colCargaCostoTotal', hintKey: 'home.cargaHintCosto', type: 'number', icon: 'bx-dollar-circle', colId: 'colCargaCostoTotal' },
    { id: 'totalCostEvidence', group: 'op', apiKey: 'totalCostEvidence', labelKey: 'main.colCargaCostoTotalEvidencia', hintKey: 'home.cargaHintTicket', type: 'photo', icon: 'bx-receipt', colId: 'colCargaCostoTotalEvidencia' },
];
const IDENT_FIELDS = FIELDS.filter((f) => f.group === 'ident');
const OP_FIELDS = FIELDS.filter((f) => f.group === 'op');
const GROUPS = [
    { key: 'ident', icon: 'bx-id-card', labelKey: 'home.cargaGroupIdent', fields: IDENT_FIELDS },
    { key: 'op', icon: 'bx-gas-pump', labelKey: 'home.cargaGroupOp', fields: OP_FIELDS },
];

// --- App state -----------------------------------------------------------
let currentUser = null;
let currentNickname = '';
let costCenters = []; // this user's own accessible cost centers
let gateMap = {}; // dependentColId -> gateColId, authorized rules only
let records = []; // real, persisted fuel-loading-records from the server
let openRecordId = null; // id of the record currently open, or null
let view = 'list'; // 'list' | 'record'
// "+ Nueva Carga" only opens this in-memory draft (no id yet) -- see
// commitFieldValue for where it actually becomes a real record.
let draftRecord = null;
function blankDraftRecord() {
    const blank = { id: null, colSysCentroCostos: '', pendingFields: [] };
    FIELDS.forEach((f) => { blank[f.apiKey] = f.type === 'number' ? 0 : ''; });
    return blank;
}

function isFieldFilled(value) {
    return value !== null && value !== undefined && value !== '' && value !== 0;
}
// Centro de Costos has no column of its own in the API response — the
// server flattens it into colSysCentroCostos (Control Interno), same as
// every other table on this system.
function fieldValueFromRecord(field, record) {
    if (!record) return '';
    if (field.id === 'centroCostos') return record.colSysCentroCostos || '';
    return record[field.apiKey];
}

// --- Permission plumbing (mirrors AppInicio.js's own, duplicated since this
// is a separate page/script with no shared module scope) ------------------
let effectiveGrants = [];
let isClientAdmin = false;
function isUnrestrictedClientAdmin() {
    return isClientAdmin && effectiveGrants.length === 0;
}
function hasCostCenterPermission(ccId) {
    if (isUnrestrictedClientAdmin()) return true;
    return effectiveGrants.some((g) => g.sectionId === 'main' && g.itemId === 'cc-list' && g.submenuId === `cc-${ccId}`);
}

async function loadGateMap() {
    try {
        const res = await fetch(apiUrl('/api/business/field-fill-rules?tableKey=carga-combustible'), { credentials: 'include' });
        if (!res.ok) return;
        const { rules } = await res.json();
        const map = {};
        (rules || []).filter((r) => r.authorized).forEach((r) => { map[r.dependentCol] = r.gateCol; });
        gateMap = map;
    } catch {
        gateMap = {};
    }
}

function fieldValueForGateCheck(colId, record) {
    const field = FIELDS.find((f) => f.colId === colId);
    if (!field) return true; // an unknown gate column can never block anything
    return isFieldFilled(fieldValueFromRecord(field, record));
}
function isFieldUnlocked(field, record) {
    const gateColId = gateMap[field.colId];
    if (!gateColId) return true;
    return fieldValueForGateCheck(gateColId, record);
}

// A record is "complete" (drops off Cargas activas) once every field —
// identifying ones included — has a value. With no rules configured that's
// entirely up to whoever's filling it in; nothing forces an order.
function isRecordComplete(record) {
    return FIELDS.every((f) => isFieldFilled(fieldValueFromRecord(f, record)));
}
function activeRecords() {
    return records.filter((r) => !isRecordComplete(r));
}
function recordLabel(record) {
    if (record.loadSite && record.ecoUnit) return `${record.loadSite} · ${record.ecoUnit}`;
    if (record.loadSite) return record.loadSite;
    if (!record.id) return t('home.cargaNewButton');
    return `${t('home.cargaFallbackLabel')} #${record.recordNumber}`;
}
function recordDoneCount(record) {
    return FIELDS.filter((f) => isFieldFilled(fieldValueFromRecord(f, record))).length;
}

// --- Data loading ----------------------------------------------------------
async function loadRecords() {
    try {
        const res = await fetch(apiUrl('/api/business/fuel-loading-records'), { credentials: 'include' });
        if (!res.ok) return;
        const { records: rows } = await res.json();
        records = rows || [];
    } catch {
        records = [];
    }
}
async function loadCostCenters() {
    try {
        const res = await fetch(apiUrl('/api/business/cost-centers'), { credentials: 'include' });
        if (!res.ok) return;
        const { costCenters: rows } = await res.json();
        costCenters = (rows || []).filter((cc) => hasCostCenterPermission(cc.id));
    } catch {
        costCenters = [];
    }
}

// --- Create + patch ---------------------------------------------------------
function createNewCarga() {
    if (!costCenters.length) {
        showToast(t('home.cargaNoCostCenter'));
        return;
    }
    draftRecord = blankDraftRecord();
    openRecordId = null;
    view = 'record';
    render();
}

// Records with at least one PATCH sitting in the offline queue right now
// (see AppOfflineSync.js) -- shown as a small cloud badge on the record's
// own list row (Fase 1 tracks this per RECORD, not per field; a field-level
// indicator is a reasonable Fase 2 refinement once this is proven out).
const offlinePendingRecordIds = new Set();
async function refreshOfflinePendingIds() {
    const items = await window.SgnOfflineSync.listOfflineQueue();
    offlinePendingRecordIds.clear();
    items.forEach((item) => { if (item.recordKey) offlinePendingRecordIds.add(item.recordKey); });
    render();
}
document.addEventListener('sgn:offline-queue-changed', refreshOfflinePendingIds);

async function patchRecord(id, patch) {
    const recordKey = `carga-combustible:${id}`;
    const before = currentRecord() || {};
    const description = `${t('menu.opTransVolCargaCombustible')} · ${recordLabel(before)}`;
    // Fase 3 (choques): what each field being patched looked like right
    // before this edit -- if the server's real value has moved past this
    // by the time the queue replays, that's someone else's real change
    // this offline edit would otherwise silently clobber (see
    // AppOfflineSync.js's flushOfflineQueue).
    const baseline = {};
    Object.keys(patch).forEach((key) => { baseline[key] = before[key]; });
    try {
        const result = await window.SgnOfflineSync.offlineAwareFetch(
            `/api/business/fuel-loading-records/${id}`,
            { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(patch) },
            description, recordKey, baseline,
        );
        if (result.queued) {
            // Optimistic: apply the patch to the local copy right away so
            // the field shows filled-in immediately -- same as if the
            // server had already confirmed it -- and flag the record as
            // having something still owed to the server.
            const idx = records.findIndex((r) => r.id === id);
            if (idx !== -1) records[idx] = { ...records[idx], ...patch };
            offlinePendingRecordIds.add(recordKey);
            showToast(t('home.cargaSavedOffline'));
            render();
            return;
        }
        const body = result.body;
        if (!result.ok) {
            showToast(body.message || t('admin.saveError'));
            await loadRecords();
            render();
            return;
        }
        if (body.rejectedFields?.length) {
            showToast(`${t('main.fieldLocked')}: ${body.rejectedFields.map((fk) => t(fk)).join(', ')}`);
        } else if (body.pendingFields?.length) {
            showToast(`${t('main.changePending')}: ${body.pendingFields.map((fk) => t(fk)).join(', ')}`);
        }
        const idx = records.findIndex((r) => r.id === id);
        if (idx !== -1) records[idx] = body.record;
        render();
    } catch {
        showToast(t('admin.saveError'));
    }
}

// --- Rendering -------------------------------------------------------------
const progressTrack = document.getElementById('carga-progress-track');
const progressFill = document.getElementById('carga-progress-fill');
const progressLabel = document.getElementById('carga-progress-label');
const titleEl = document.getElementById('carga-title');
const bodyEl = document.getElementById('carga-body');

function render() {
    bodyEl.innerHTML = '';
    if (view === 'list') renderListView();
    else renderFormView();
    // Historial de cambios de este registro (reloj del encabezado): solo con un registro ya guardado; en la lista y en un borrador sin id no sale (AppRowHistory.js).
    if (window.AppRowHistory) window.AppRowHistory.sync({ tableKey: 'carga-combustible', recordId: view === 'record' ? (currentRecord() || {}).id : null, t, titleEl, fields: FIELDS });
}

function renderListView() {
    titleEl.textContent = t('menu.opTransVolCargaCombustible');
    progressTrack.hidden = true;
    progressLabel.hidden = true;

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'home-carga-new-btn';
    newBtn.setAttribute('data-help-key', 'mobileNewRecord');
    newBtn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span>${t('home.cargaNewButton')}</span>`;
    newBtn.addEventListener('click', createNewCarga);
    bodyEl.appendChild(newBtn);

    const label = document.createElement('div');
    label.className = 'home-picker-section-label';
    label.textContent = t('home.cargaActiveSection');
    bodyEl.appendChild(label);

    const active = activeRecords();
    if (!active.length) {
        const empty = document.createElement('p');
        empty.className = 'home-carga-empty-note';
        empty.textContent = t('home.cargaActiveEmpty');
        bodyEl.appendChild(empty);
        return;
    }
    active.forEach((record) => {
        const done = recordDoneCount(record);
        const total = FIELDS.length;
        const pct = Math.round((done / total) * 100);
        const isOfflinePending = offlinePendingRecordIds.has(`carga-combustible:${record.id}`);
        const offlineBadge = isOfflinePending
            ? `<span class="home-carga-offline-badge" title="${t('home.cargaSavedOffline')}"><i class="bx bx-cloud-upload" aria-hidden="true"></i></span>`
            : '';
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'home-carga-active-row';
        row.innerHTML = `
            <span class="home-carga-active-row-icon"><i class="bx bx-gas-pump" aria-hidden="true"></i></span>
            <span class="home-carga-active-row-label"><p>${recordLabel(record)}</p><span>${t('home.cargaFieldsCount', { done, total })}</span></span>
            ${offlineBadge}
            <span class="home-carga-active-row-progress" style="--pct:${pct}"><span>${pct}%</span></span>
        `;
        row.addEventListener('click', () => { openRecordId = record.id; view = 'record'; render(); });
        bodyEl.appendChild(row);
    });
}

function currentRecord() {
    if (draftRecord) return draftRecord;
    return records.find((r) => r.id === openRecordId);
}

function renderFormView() {
    const record = currentRecord();
    const done = recordDoneCount(record);
    const total = FIELDS.length;
    titleEl.textContent = recordLabel(record);
    progressTrack.hidden = false;
    progressLabel.hidden = false;
    progressFill.style.width = `${Math.round((done / total) * 100)}%`;
    progressLabel.textContent = t('home.cargaFieldsCount', { done, total });

    GROUPS.forEach((group) => {
        const groupDone = group.fields.filter((f) => isFieldFilled(fieldValueFromRecord(f, record))).length;
        const header = document.createElement('div');
        header.className = 'home-carga-group-header';
        header.innerHTML = `<i class="bx ${group.icon}" aria-hidden="true"></i><span class="home-carga-group-label">${t(group.labelKey)}</span><span class="home-carga-group-tag">${groupDone}/${group.fields.length}</span>`;
        bodyEl.appendChild(header);
        group.fields.forEach((field) => bodyEl.appendChild(buildFieldEl(field, record)));
    });

    const allDone = done === total;
    const doneCard = document.createElement('div');
    doneCard.className = `home-carga-done-card${allDone ? ' show' : ''}`;
    doneCard.innerHTML = `<i class="bx bx-check-circle" aria-hidden="true"></i><p>${t('home.cargaAllDone')}</p><button type="button" id="carga-save-btn">${t('home.cargaSaveBtn')}</button>`;
    bodyEl.appendChild(doneCard);
    if (allDone) {
        doneCard.querySelector('#carga-save-btn').addEventListener('click', () => {
            view = 'list';
            render();
        });
    }
}

function fieldPreviewText(field, record) {
    const value = fieldValueFromRecord(field, record);
    if (field.type === 'photo') return t('home.cargaPhotoAttached');
    if (field.type === 'select') {
        for (const grp of field.optionGroups) {
            const opt = grp.options.find((o) => o.value === value);
            if (opt) return t(opt.labelKey);
        }
    }
    if (field.type === 'date' && value) {
        const d = new Date(`${value}T00:00:00`);
        return d.toLocaleDateString(document.documentElement.lang === 'es' ? 'es-MX' : 'en-US', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return String(value);
}

const expandedFieldIds = new Set();
const SHEET_FIELD_TYPES = ['select', 'costCenter'];

// select/costCenter fields open their sheet straight from the collapsed
// row's own tap -- unlike text/photo, there's no in-place body to reveal
// first, so the usual "tap to expand, tap again to interact" two-step
// would just be one pointless extra tap before the same sheet opens anyway.
function openSheetForField(field, record) {
    if (field.type === 'costCenter') {
        if (!costCenters.length) { showToast(t('home.cargaNoCostCenter')); return; }
        if (costCenters.length === 1) {
            const cc = costCenters[0];
            commitFieldValue(field, `${cc.code} - ${cc.name}`);
            return;
        }
        const currentValue = fieldValueFromRecord(field, record) || '';
        const groups = [{ options: costCenters.map((cc) => {
            const label = `${cc.code} - ${cc.name}`;
            return { value: label, label };
        }) }];
        openSelectSheet(t(field.labelKey), groups, currentValue, (value) => commitFieldValue(field, value));
        return;
    }
    const currentValue = fieldValueFromRecord(field, record) || '';
    openSelectSheet(t(field.labelKey), field.optionGroups, currentValue, (value) => commitFieldValue(field, value));
}

function buildFieldEl(field, record) {
    const done = isFieldFilled(fieldValueFromRecord(field, record));
    const unlocked = isFieldUnlocked(field, record);
    const expanded = expandedFieldIds.has(field.id);

    const wrap = document.createElement('div');
    wrap.className = `home-carga-field${!unlocked ? ' home-carga-field-locked' : ''}${done ? ' home-carga-field-done' : ''}`;

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'home-carga-field-row';
    row.setAttribute('data-help-hint', t(field.hintKey)); // lo lee HelpMode.js (Modo ayuda): la pista del campo es su explicación
    const autoTag = field.autoFill && done ? `<span class="home-carga-field-auto-tag">${t('home.cargaAutoTag')}</span>` : '';
    const subtitle = done ? fieldPreviewText(field, record) : (unlocked ? t(field.hintKey) : t('home.cargaLocked'));
    let trailing = '<i class="bx bx-chevron-down home-carga-field-trailing"></i>';
    if (!unlocked) trailing = '<i class="bx bx-lock-alt home-carga-field-trailing"></i>';
    else if (done) trailing = '<i class="bx bx-edit home-carga-field-trailing"></i>';
    else if (expanded) trailing = '<i class="bx bx-chevron-down home-carga-field-trailing icon-up"></i>';
    row.innerHTML = `
        <span class="home-carga-field-icon"><i class="bx ${field.icon}" aria-hidden="true"></i></span>
        <span class="home-carga-field-label"><p>${t(field.labelKey)}${autoTag}</p><span>${subtitle}</span></span>
        ${trailing}
    `;
    const opensSheet = SHEET_FIELD_TYPES.includes(field.type);
    if (unlocked) {
        row.addEventListener('click', () => {
            if (opensSheet) { openSheetForField(field, record); return; }
            if (expandedFieldIds.has(field.id)) expandedFieldIds.delete(field.id);
            else expandedFieldIds.add(field.id);
            render();
        });
    } else {
        row.disabled = true;
    }
    wrap.appendChild(row);

    if (unlocked && expanded && !opensSheet) {
        wrap.appendChild(buildFieldBody(field, record));
    }
    return wrap;
}

// ecoUnit -> fuelType lookup (Nuestras Unidades), built once at init — open/
// never blocking (confirmed product decision): an Económico with no match
// just yields no suggestion, the field stays a normal manual pick.
let fleetFuelSuggestions = {};
async function loadFleetFuelSuggestions() {
    try {
        const res = await fetch(apiUrl('/api/business/fleet-units'), { credentials: 'include' });
        if (!res.ok) return;
        const { fleetUnits } = await res.json();
        const map = {};
        (fleetUnits || []).forEach((u) => {
            if (u.ecoId && u.fuelType) map[u.ecoId.trim().toLowerCase()] = u.fuelType;
        });
        fleetFuelSuggestions = map;
    } catch {
        fleetFuelSuggestions = {};
    }
}

// Every confirm — identifying field or Operación field alike — is a real
// PATCH the moment it happens. Whether it actually applies, goes pending,
// or gets rejected is entirely the server's call (checkAndLogFieldChanges),
// same as it's always been for Trip antes/después/Costo Total. Confirming
// Económico also bundles a Tipo Combustible SUGGESTION in the same PATCH
// when Nuestras Unidades has a match and the field is still empty — still
// goes through the normal empty->filled permission check, just like any
// other confirm; never overwrites a value already set.
// The FIRST confirm on a draft is what actually creates the record on the
// server -- Operador (and Centro de Costos, when this user only has one)
// are bundled into that same first PATCH as convenience defaults, same
// "por default debe aparecer" behavior as before, just applied once there's
// a real record to patch instead of right after creation. Every confirm
// after that is a normal patch.
async function commitFieldValue(field, value) {
    expandedFieldIds.delete(field.id);
    const patch = { [field.apiKey]: value };
    if (field.id === 'ecoUnit') {
        const suggestion = fleetFuelSuggestions[String(value).trim().toLowerCase()];
        const record = currentRecord();
        if (suggestion && !fieldValueFromRecord(FIELDS.find((f) => f.id === 'fuelType'), record)) {
            patch.fuelType = suggestion;
        }
    }
    if (draftRecord) {
        try {
            const res = await fetch(apiUrl('/api/business/fuel-loading-records'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({}),
            });
            if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw new Error(body?.message || 'create failed');
            }
            const { record } = await res.json();
            records.push(record);
            openRecordId = record.id;
            draftRecord = null;
            const autoPatch = {
                operator: currentNickname ? `${currentUser.name} (${currentNickname})` : (currentUser?.name || ''),
            };
            if (costCenters.length === 1) {
                const cc = costCenters[0];
                autoPatch.centroCostos = `${cc.code} - ${cc.name}`;
            }
            await patchRecord(record.id, { ...autoPatch, ...patch });
        } catch (err) {
            showToast(err.message === 'create failed' ? t('admin.saveError') : err.message);
            draftRecord = null;
            view = 'list';
            render();
        }
        return;
    }
    patchRecord(openRecordId, patch);
}

// Bottom sheet for a 'select' field's options -- appended straight to
// <body>, so it escapes .home-carga-field's own overflow:hidden entirely
// (never a descendant of it) instead of needing position tricks. Tapping
// an option, or the dimmed scrim around the sheet, closes it.
function openSelectSheet(titleText, optionGroups, currentValue, onPick) {
    const scrim = document.createElement('div');
    scrim.className = 'home-select-scrim';
    const sheet = document.createElement('div');
    sheet.className = 'home-select-sheet';
    sheet.appendChild(Object.assign(document.createElement('div'), { className: 'home-select-sheet-handle' }));
    const title = document.createElement('div');
    title.className = 'home-select-sheet-title';
    title.textContent = titleText;
    sheet.appendChild(title);
    optionGroups.forEach((grp, i) => {
        if (i > 0) sheet.appendChild(Object.assign(document.createElement('div'), { className: 'home-select-divider' }));
        if (grp.labelKey) {
            const label = document.createElement('div');
            label.className = 'home-select-group-label';
            label.textContent = t(grp.labelKey);
            sheet.appendChild(label);
        }
        grp.options.forEach((opt) => {
            const isActive = opt.value === currentValue;
            const text = opt.labelKey ? t(opt.labelKey) : (opt.label || '');
            const optBtn = document.createElement('button');
            optBtn.type = 'button';
            optBtn.className = `home-select-option${grp.labelKey ? ' indent' : ''}${isActive ? ' active' : ''}`;
            optBtn.innerHTML = `<span>${text}</span>${isActive ? '<i class="bx bx-check" aria-hidden="true"></i>' : ''}`;
            optBtn.addEventListener('click', () => {
                scrim.remove();
                onPick(opt.value);
            });
            sheet.appendChild(optBtn);
        });
    });
    scrim.addEventListener('click', (event) => { if (event.target === scrim) scrim.remove(); });
    scrim.appendChild(sheet);
    document.body.appendChild(scrim);
}

function buildFieldBody(field, record) {
    const bodyWrap = document.createElement('div');
    bodyWrap.className = 'home-carga-field-body';

    if (field.type === 'photo') {
        const row = document.createElement('div');
        row.className = 'home-carga-photo-row';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'home-carga-photo-btn';
        btn.setAttribute('data-help-key', 'evidencePhoto');
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = 'image/*';
        fileInput.hidden = true;
        const hasPhoto = isFieldFilled(fieldValueFromRecord(field, record));
        function renderPhotoBtn(busy) {
            const icon = busy ? 'bx-loader-alt bx-spin' : 'bx-camera';
            const label = hasPhoto ? t('home.cargaChangePhoto') : t('home.cargaTakePhoto');
            btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i><span>${label}</span>`;
        }
        renderPhotoBtn(false);
        btn.addEventListener('click', () => fileInput.click());
        // Compressed client-side, then uploaded straight to R2 via a
        // presigned URL -- the photo bytes never pass through this Node
        // server and never get stored as base64 in SQLite (see the
        // "Nuestros Respaldos" plan). If that can't complete right now (no
        // signal, or the request itself drops mid-upload), the already-
        // compressed photo is queued in this device's own IndexedDB and
        // uploads on its own once connectivity returns -- same "en tu
        // celular" treatment every other offline field edit already gets,
        // see AppOfflineSync.js's flushOfflineQueue.
        fileInput.addEventListener('change', async () => {
            const file = fileInput.files?.[0];
            if (!file) return;
            const recordId = record.id;
            const recordKey = `carga-combustible:${recordId}`;
            const description = `${t('menu.opTransVolCargaCombustible')} · ${recordLabel(record)}`;
            btn.disabled = true;
            renderPhotoBtn(true);
            try {
                const blob = await window.SgnOfflineSync.compressImageToBlob(file);
                const contentType = blob.type || file.type || 'application/octet-stream';
                try {
                    const key = await window.SgnOfflineSync.uploadEvidenceNow(
                        { tableKey: TABLE_KEY, recordId, fieldKey: field.apiKey }, blob, contentType,
                    );
                    commitFieldValue(field, key);
                } catch {
                    await window.SgnOfflineSync.queueOfflineEvidence({
                        tableKey: TABLE_KEY, recordId, fieldKey: field.apiKey, blob, contentType,
                        patchUrl: `/api/business/fuel-loading-records/${recordId}`,
                        description, recordKey,
                    });
                    const idx = records.findIndex((r) => r.id === recordId);
                    if (idx !== -1) records[idx] = { ...records[idx], [field.apiKey]: 'pending-upload' };
                    offlinePendingRecordIds.add(recordKey);
                    showToast(t('home.cargaSavedOffline'));
                    render();
                }
            } finally {
                btn.disabled = false;
            }
        });
        row.append(btn, fileInput);
        bodyWrap.appendChild(row);
        return bodyWrap;
    }

    const input = document.createElement('input');
    input.type = field.type;
    input.value = fieldValueFromRecord(field, record) || '';
    input.placeholder = t(field.hintKey);
    const error = document.createElement('p');
    error.className = 'home-carga-field-error';
    error.textContent = t('login.fieldRequired');
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'home-carga-field-confirm';
    confirmBtn.textContent = t('home.cargaConfirm');
    confirmBtn.addEventListener('click', () => {
        if (!String(input.value).trim()) {
            error.classList.add('show');
            return;
        }
        commitFieldValue(field, field.type === 'number' ? parseFloat(input.value) || 0 : input.value.trim());
    });
    bodyWrap.append(input, error, confirmBtn);
    return bodyWrap;
}

document.getElementById('carga-back').addEventListener('click', () => {
    if (view === 'list') {
        window.location.href = 'AppInicio.html';
        return;
    }
    // Backing out of a still-blank draft discards it -- nothing was ever
    // persisted, so there's nothing to keep. Once at least one field is
    // confirmed for real, it's already saved server-side either way.
    draftRecord = null;
    view = 'list';
    render();
});

(async function init() {
    await loadLanguage();
    window.HelpMode?.init(t);
    try {
        const [meRes, profileRes, businessProfileRes] = await Promise.all([
            fetch(apiUrl('/api/me'), { credentials: 'include' }),
            fetch(apiUrl('/api/me/profile'), { credentials: 'include' }),
            fetch(apiUrl('/api/me/business-profile'), { credentials: 'include' }),
        ]);
        if (!meRes.ok) { window.location.replace('Login.html'); return; }
        const { user } = await meRes.json();
        currentUser = user;
        isClientAdmin = !!user?.isClientAdmin;
        if (profileRes.ok) {
            const { profile } = await profileRes.json();
            currentNickname = profile?.nickname || '';
        }
        if (businessProfileRes.ok) {
            const { profile } = await businessProfileRes.json();
            effectiveGrants = profile?.effectiveGrants || [];
        }
        await Promise.all([loadCostCenters(), loadGateMap(), loadRecords(), loadFleetFuelSuggestions(), loadBrandingForTheme()]);
        applyStyle(getStoredStyle());
        await refreshOfflinePendingIds();
    } catch (err) {
        console.error('Carga Combustible (App) failed to load:', err);
        showToast(t('admin.loadError'));
    }
})();
