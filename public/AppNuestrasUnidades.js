// ---------------------------------------------------------------------------
// Nuestras Unidades (App) — same one-field-at-a-time architecture as Carga
// Combustible (see AppCargaCombustible.js's own header note for the full
// reasoning). Tipo de Unidad is a live reference into the Tipos de Unidad
// catalog (see AppTiposUnidad.js) — Carga Combustible reads a unit's
// Económico here to SUGGEST its Tipo Combustible, never forcing it. Like
// Tipos de Unidad, every created unit always stays in the list — no
// active/complete split, just one flat list, tap any row to edit.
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

// --- Estilo (theme) — same mechanism as every other App page. --------------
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

// --- Field catalog -----------------------------------------------------
// apiKey matches a real FLEET_UNIT_PATCHABLE_FIELDS key in db.js. unitTypeId
// is a dedicated field type ('unitType') since its options come live from
// the Tipos de Unidad catalog, not a fixed list (see unitTypesCache below).
const FIELDS = [
    { id: 'ecoId', apiKey: 'ecoId', labelKey: 'main.colFleetEco', hintKey: 'home.fleetHintEco', type: 'text', icon: 'bx-id-card' },
    { id: 'unitTypeId', apiKey: 'unitTypeId', labelKey: 'main.colFleetUnitType', hintKey: 'home.fleetHintUnitType', type: 'unitType', icon: 'bx-car' },
    { id: 'plates', apiKey: 'plates', labelKey: 'main.colFleetPlates', hintKey: 'home.fleetHintPlates', type: 'text', icon: 'bx-id-card' },
    { id: 'brandModel', apiKey: 'brandModel', labelKey: 'main.colFleetBrandModel', hintKey: 'home.fleetHintBrandModel', type: 'text', icon: 'bx-car' },
    { id: 'year', apiKey: 'year', labelKey: 'main.colFleetYear', hintKey: 'home.fleetHintYear', type: 'text', icon: 'bx-calendar' },
    {
        id: 'status', apiKey: 'status', labelKey: 'main.colFleetStatus', hintKey: 'home.fleetHintStatus', type: 'select', icon: 'bx-toggle-left',
        optionGroups: [{ options: [{ value: 'active', labelKey: 'admin.statusActivo' }, { value: 'inactive', labelKey: 'admin.statusInactivo' }] }],
    },
];
let unitTypesCache = [];
async function loadUnitTypesCache() {
    try {
        const res = await fetch(apiUrl('/api/business/unit-types'), { credentials: 'include' });
        if (!res.ok) return;
        const { unitTypes } = await res.json();
        unitTypesCache = unitTypes || [];
    } catch {
        unitTypesCache = [];
    }
}

// --- App state -----------------------------------------------------------
let currentUser = null;
let isClientAdmin = false;
let effectiveGrants = [];
let records = [];
let openRecordId = null;
let view = 'list'; // 'list' | 'record'
// A record only actually gets created on the server once its FIRST field is
// confirmed (see commitFieldValue) — "+ Nueva Unidad" just opens this
// in-memory draft (no id yet), so tapping it and backing out without typing
// anything never leaves a blank unit behind. Never appears in `records`/the
// list until it's real.
let draftRecord = null;
function blankDraftRecord() {
    return { id: null, ecoId: '', unitTypeId: null, unitTypeName: '', fuelType: '', plates: '', brandModel: '', year: '', status: '', pendingFields: [] };
}

function isFieldFilled(value) {
    return value !== null && value !== undefined && value !== '';
}
function fieldValueFromRecord(field, record) {
    return record ? record[field.apiKey] : '';
}
function isUnrestrictedClientAdmin() {
    return isClientAdmin && effectiveGrants.length === 0;
}
function recordDoneCount(record) {
    return FIELDS.filter((f) => isFieldFilled(fieldValueFromRecord(f, record))).length;
}
function recordLabel(record) {
    if (record.ecoId) return record.ecoId;
    if (!record.id) return t('home.newFleetUnitButton');
    return `${t('home.fleetFallbackLabel')} #${record.id}`;
}

// --- Data loading ------------------------------------------------------
async function loadRecords() {
    try {
        const res = await fetch(apiUrl('/api/business/fleet-units'), { credentials: 'include' });
        if (!res.ok) return;
        const { fleetUnits } = await res.json();
        records = fleetUnits || [];
    } catch {
        records = [];
    }
}

// --- Create + patch ------------------------------------------------------
function createNewFleetUnit() {
    draftRecord = blankDraftRecord();
    openRecordId = null;
    view = 'record';
    render();
}

// See AppCargaCombustible.js's own patchRecord for the reference write-up
// of this pattern (AppOfflineSync.js) -- kept identical here.
const offlinePendingRecordIds = new Set();
async function refreshOfflinePendingIds() {
    const items = await window.SgnOfflineSync.listOfflineQueue();
    offlinePendingRecordIds.clear();
    items.forEach((item) => { if (item.recordKey) offlinePendingRecordIds.add(item.recordKey); });
    render();
}
document.addEventListener('sgn:offline-queue-changed', refreshOfflinePendingIds);

async function patchRecord(id, patch) {
    const recordKey = `nuestras-unidades:${id}`;
    const before = currentRecord() || {};
    const description = `${t('menu.opTransVolNuestrasUnidades')} · ${recordLabel(before)}`;
    // Fase 3 (choques) -- see AppCargaCombustible.js's own patchRecord.
    const baseline = {};
    Object.keys(patch).forEach((key) => { baseline[key] = before[key]; });
    try {
        const result = await window.SgnOfflineSync.offlineAwareFetch(
            `/api/business/fleet-units/${id}`,
            { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(patch) },
            description, recordKey, baseline,
        );
        if (result.queued) {
            const idx = records.findIndex((r) => r.id === id);
            if (idx !== -1) records[idx] = { ...records[idx], ...patch };
            offlinePendingRecordIds.add(recordKey);
            showToast(t('home.cargaSavedOffline'));
            render();
            return;
        }
        const body = result.body;
        if (!result.ok) {
            showToast(body.message === 'That Económico is already registered to another unit.' ? t('main.fleetEcoDuplicate') : (body.message || t('admin.saveError')));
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
        if (idx !== -1) records[idx] = body.fleetUnit;
        render();
    } catch {
        showToast(t('admin.saveError'));
    }
}

async function deleteRecord(id) {
    try {
        const res = await fetch(apiUrl(`/api/business/fleet-units/${id}`), { method: 'DELETE', credentials: 'include' });
        if (!res.ok) throw new Error('delete failed');
        records = records.filter((r) => r.id !== id);
        view = 'list';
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
    if (window.AppRowHistory) window.AppRowHistory.sync({ tableKey: 'nuestras-unidades', recordId: view === 'record' ? (currentRecord() || {}).id : null, t, titleEl, fields: FIELDS });
}

function renderListView() {
    titleEl.textContent = t('menu.opTransVolNuestrasUnidades');
    progressTrack.hidden = true;
    progressLabel.hidden = true;

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'home-carga-new-btn';
    newBtn.setAttribute('data-help-key', 'mobileNewRecord');
    newBtn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span>${t('home.newFleetUnitButton')}</span>`;
    newBtn.addEventListener('click', createNewFleetUnit);
    bodyEl.appendChild(newBtn);

    if (!records.length) {
        const empty = document.createElement('p');
        empty.className = 'home-carga-empty-note';
        empty.textContent = t('home.fleetListEmpty');
        bodyEl.appendChild(empty);
        return;
    }
    records.forEach((record) => {
        const done = recordDoneCount(record);
        const total = FIELDS.length;
        const pct = Math.round((done / total) * 100);
        const offlineBadge = offlinePendingRecordIds.has(`nuestras-unidades:${record.id}`)
            ? `<span class="home-carga-offline-badge" title="${t('home.cargaSavedOffline')}"><i class="bx bx-cloud-upload" aria-hidden="true"></i></span>`
            : '';
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'home-carga-active-row';
        row.innerHTML = `
            <span class="home-carga-active-row-icon"><i class="bx bx-car" aria-hidden="true"></i></span>
            <span class="home-carga-active-row-label"><p>${recordLabel(record)}</p><span>${record.unitTypeName || t('home.cargaFieldsCount', { done, total })}</span></span>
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

    FIELDS.forEach((field) => bodyEl.appendChild(buildFieldEl(field, record)));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'home-carga-photo-btn';
    deleteBtn.setAttribute('data-help-key', 'delete');
    deleteBtn.style.marginTop = '0.8rem';
    deleteBtn.innerHTML = `<i class="bx bx-trash" aria-hidden="true"></i><span>${t('admin.delete')}</span>`;
    deleteBtn.addEventListener('click', () => {
        // A draft was never persisted -- nothing to confirm, just discard it.
        if (!record.id) { draftRecord = null; view = 'list'; render(); return; }
        if (window.confirm(t('main.recordDeleteConfirm'))) deleteRecord(record.id);
    });
    bodyEl.appendChild(deleteBtn);
}

function fieldPreviewText(field, record) {
    if (field.type === 'unitType') return record.unitTypeName || '';
    const value = fieldValueFromRecord(field, record);
    if (field.type === 'select') {
        for (const grp of field.optionGroups) {
            const opt = grp.options.find((o) => o.value === value);
            if (opt) return t(opt.labelKey);
        }
    }
    return String(value);
}

const expandedFieldIds = new Set();
const SHEET_FIELD_TYPES = ['select', 'unitType'];

// select/unitType fields open their sheet straight from the collapsed
// row's own tap -- unlike a plain text field, there's no in-place body to
// reveal first, so the usual "tap to expand, tap again to interact"
// two-step would just be one pointless extra tap before the same sheet
// opens anyway.
function openSheetForField(field, record) {
    if (field.type === 'unitType') {
        if (!unitTypesCache.length) { showToast(t('home.fleetNoUnitTypes')); return; }
        const currentValue = record.unitTypeId ? String(record.unitTypeId) : '';
        const groups = [{ options: unitTypesCache.map((ut) => ({ value: String(ut.id), label: ut.name || ut.code })) }];
        openSelectSheet(t(field.labelKey), groups, currentValue, (value) => commitFieldValue(field, Number(value)));
        return;
    }
    const currentValue = fieldValueFromRecord(field, record) || '';
    openSelectSheet(t(field.labelKey), field.optionGroups, currentValue, (value) => commitFieldValue(field, value));
}

function buildFieldEl(field, record) {
    const done = isFieldFilled(fieldValueFromRecord(field, record));
    const expanded = expandedFieldIds.has(field.id);
    const opensSheet = SHEET_FIELD_TYPES.includes(field.type);

    const wrap = document.createElement('div');
    wrap.className = `home-carga-field${done ? ' home-carga-field-done' : ''}`;

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'home-carga-field-row';
    row.setAttribute('data-help-hint', t(field.hintKey)); // lo lee HelpMode.js (Modo ayuda): la pista del campo es su explicación
    const subtitle = done ? fieldPreviewText(field, record) : t(field.hintKey);
    let trailing = '<i class="bx bx-chevron-down home-carga-field-trailing"></i>';
    if (done) trailing = '<i class="bx bx-edit home-carga-field-trailing"></i>';
    else if (expanded) trailing = '<i class="bx bx-chevron-down home-carga-field-trailing icon-up"></i>';
    row.innerHTML = `
        <span class="home-carga-field-icon"><i class="bx ${field.icon}" aria-hidden="true"></i></span>
        <span class="home-carga-field-label"><p>${t(field.labelKey)}</p><span>${subtitle}</span></span>
        ${trailing}
    `;
    row.addEventListener('click', () => {
        if (opensSheet) { openSheetForField(field, record); return; }
        if (expandedFieldIds.has(field.id)) expandedFieldIds.delete(field.id);
        else expandedFieldIds.add(field.id);
        render();
    });
    wrap.appendChild(row);

    if (expanded && !opensSheet) wrap.appendChild(buildFieldBody(field, record));
    return wrap;
}

// The FIRST confirm on a draft is what actually creates the record --
// creates it for real, then immediately applies this same field, same as if
// it had always existed. Every confirm after that is a normal patch.
async function commitFieldValue(field, value) {
    expandedFieldIds.delete(field.id);
    if (draftRecord) {
        try {
            const res = await fetch(apiUrl('/api/business/fleet-units'), { method: 'POST', credentials: 'include' });
            if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw new Error(body?.message || 'create failed');
            }
            const { fleetUnit } = await res.json();
            records.push(fleetUnit);
            openRecordId = fleetUnit.id;
            draftRecord = null;
            await patchRecord(fleetUnit.id, { [field.apiKey]: value });
        } catch (err) {
            showToast(err.message === 'create failed' ? t('admin.saveError') : err.message);
            draftRecord = null;
            view = 'list';
            render();
        }
        return;
    }
    patchRecord(openRecordId, { [field.apiKey]: value });
}

// Bottom sheet for a field's options -- appended straight to <body>, so it
// escapes .home-carga-field's own overflow:hidden entirely (never a
// descendant of it) instead of needing position tricks. Tapping an option,
// or the dimmed scrim around the sheet, closes it. optionGroups entries take
// EITHER labelKey (i18n, the fixed fuelType/status catalogs) or a literal
// label (free-text data, e.g. a unit type's own name) -- never both.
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
        commitFieldValue(field, input.value.trim());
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
    // persisted, so there's nothing to keep.
    draftRecord = null;
    view = 'list';
    render();
});

(async function init() {
    await loadLanguage();
    window.HelpMode?.init(t);
    try {
        const [meRes, businessProfileRes] = await Promise.all([
            fetch(apiUrl('/api/me'), { credentials: 'include' }),
            fetch(apiUrl('/api/me/business-profile'), { credentials: 'include' }),
        ]);
        if (!meRes.ok) { window.location.replace('Login.html'); return; }
        const { user } = await meRes.json();
        currentUser = user;
        isClientAdmin = !!user?.isClientAdmin;
        if (businessProfileRes.ok) {
            const { profile } = await businessProfileRes.json();
            effectiveGrants = profile?.effectiveGrants || [];
        }
        await Promise.all([loadRecords(), loadUnitTypesCache(), loadBrandingForTheme()]);
        applyStyle(getStoredStyle());
        await refreshOfflinePendingIds();
    } catch (err) {
        console.error('Nuestras Unidades (App) failed to load:', err);
        showToast(t('admin.loadError'));
    }
})();
