// ---------------------------------------------------------------------------
// Nuestras Cotizaciones (App) — same one-field-at-a-time shell as Tipos de
// Unidad (see AppTiposUnidad.js for the original of this pattern): a rate
// never "graduates out" the way a finished operational record does, so
// there's just one flat list (nothing ever disappears), tap any row to
// edit. Costo Total is never a field here -- it's server-derived (Costo por
// KM × Distancia Estimada, see mapFreightQuoteRecord in server.js) and just
// displayed once both of those are set.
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
// unitTypeName's options come from the same catalog Nuestras Unidades
// already reads from -- fetched once at load (see loadUnitTypeOptions).
const FIELDS = [
    { id: 'routeName', apiKey: 'routeName', labelKey: 'main.colCotRuta', hintKey: 'home.freightQuoteHintRuta', type: 'text', icon: 'bx-map' },
    { id: 'unitTypeName', apiKey: 'unitTypeName', labelKey: 'main.colCotTipoUnidad', hintKey: 'home.freightQuoteHintTipoUnidad', type: 'select', icon: 'bx-car', optionGroups: [{ options: [] }] },
    { id: 'costPerKm', apiKey: 'costPerKm', labelKey: 'main.colCotCostoKm', hintKey: 'home.freightQuoteHintCostoKm', type: 'number', icon: 'bx-dollar' },
    { id: 'distanceKm', apiKey: 'distanceKm', labelKey: 'main.colCotDistanciaKm', hintKey: 'home.freightQuoteHintDistanciaKm', type: 'number', icon: 'bx-ruler' },
    { id: 'validityDate', apiKey: 'validityDate', labelKey: 'main.colCotVigencia', hintKey: 'home.freightQuoteHintVigencia', type: 'text', icon: 'bx-calendar' },
    { id: 'customerName', apiKey: 'customerName', labelKey: 'main.colCotCliente', hintKey: 'home.freightQuoteHintCliente', type: 'text', icon: 'bx-buildings' },
    {
        id: 'status', apiKey: 'status', labelKey: 'main.colCotEstatus', hintKey: 'home.freightQuoteHintEstatus', type: 'select', icon: 'bx-toggle-left',
        optionGroups: [{ options: [{ value: 'active', labelKey: 'admin.statusActivo' }, { value: 'inactive', labelKey: 'admin.statusInactivo' }] }],
    },
];

async function loadUnitTypeOptions() {
    try {
        const res = await fetch(apiUrl('/api/business/unit-types'), { credentials: 'include' });
        if (!res.ok) return;
        const { unitTypes } = await res.json();
        const active = (unitTypes || []).filter((u) => u.status === 'active' && u.name).map((u) => u.name);
        const field = FIELDS.find((f) => f.id === 'unitTypeName');
        field.optionGroups = [{ options: active.map((name) => ({ value: name, label: name })) }];
    } catch (err) {
        console.error('Nuestras Cotizaciones: failed to load unit type options', err);
    }
}

// --- App state -----------------------------------------------------------
let currentUser = null;
let isClientAdmin = false;
let effectiveGrants = [];
let records = [];
let openRecordId = null;
let view = 'list'; // 'list' | 'record'
let draftRecord = null;
function blankDraftRecord() {
    return { id: null, folio: '', routeName: '', unitTypeName: '', costPerKm: '', distanceKm: '', totalCost: 0, validityDate: '', customerName: '', status: '', pendingFields: [] };
}

function isFieldFilled(value) {
    return value !== null && value !== undefined && value !== '' && value !== 0;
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
    if (record.routeName) return record.routeName;
    if (!record.id) return t('home.freightQuoteNewButton');
    return `${t('home.freightQuoteFallbackLabel')} ${record.folio}`;
}

// --- Data loading ------------------------------------------------------
async function loadRecords() {
    try {
        const res = await fetch(apiUrl('/api/business/freight-quotes'), { credentials: 'include' });
        if (!res.ok) return;
        const { freightQuotes } = await res.json();
        records = freightQuotes || [];
    } catch {
        records = [];
    }
}

// --- Create + patch ------------------------------------------------------
function createNewFreightQuote() {
    draftRecord = blankDraftRecord();
    openRecordId = null;
    view = 'record';
    render();
}

const offlinePendingRecordIds = new Set();
async function refreshOfflinePendingIds() {
    const items = await window.SgnOfflineSync.listOfflineQueue();
    offlinePendingRecordIds.clear();
    items.forEach((item) => { if (item.recordKey) offlinePendingRecordIds.add(item.recordKey); });
    render();
}
document.addEventListener('sgn:offline-queue-changed', refreshOfflinePendingIds);

async function patchRecord(id, patch) {
    const recordKey = `nuestras-cotizaciones:${id}`;
    const before = currentRecord() || {};
    const description = `${t('menu.opTransVolCotizaciones')} · ${recordLabel(before)}`;
    const baseline = {};
    Object.keys(patch).forEach((key) => { baseline[key] = before[key]; });
    try {
        const result = await window.SgnOfflineSync.offlineAwareFetch(
            `/api/business/freight-quotes/${id}`,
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
        if (idx !== -1) records[idx] = body.freightQuote;
        render();
    } catch {
        showToast(t('admin.saveError'));
    }
}

async function deleteRecord(id) {
    try {
        const res = await fetch(apiUrl(`/api/business/freight-quotes/${id}`), { method: 'DELETE', credentials: 'include' });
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
    if (window.AppRowHistory) window.AppRowHistory.sync({ tableKey: 'nuestras-cotizaciones', recordId: view === 'record' ? (currentRecord() || {}).id : null, t, titleEl, fields: FIELDS });
}

function renderListView() {
    titleEl.textContent = t('menu.opTransVolCotizaciones');
    progressTrack.hidden = true;
    progressLabel.hidden = true;

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'home-carga-new-btn';
    newBtn.setAttribute('data-help-key', 'mobileNewRecord');
    newBtn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span>${t('home.freightQuoteNewButton')}</span>`;
    newBtn.addEventListener('click', createNewFreightQuote);
    bodyEl.appendChild(newBtn);

    if (!records.length) {
        const empty = document.createElement('p');
        empty.className = 'home-carga-empty-note';
        empty.textContent = t('home.freightQuoteListEmpty');
        bodyEl.appendChild(empty);
        return;
    }
    records.forEach((record) => {
        const done = recordDoneCount(record);
        const total = FIELDS.length;
        const pct = Math.round((done / total) * 100);
        const offlineBadge = offlinePendingRecordIds.has(`nuestras-cotizaciones:${record.id}`)
            ? `<span class="home-carga-offline-badge" title="${t('home.cargaSavedOffline')}"><i class="bx bx-cloud-upload" aria-hidden="true"></i></span>`
            : '';
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'home-carga-active-row';
        row.innerHTML = `
            <span class="home-carga-active-row-icon"><i class="bx bx-receipt" aria-hidden="true"></i></span>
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

    const codeRow = document.createElement('p');
    codeRow.className = 'home-carga-progress-label';
    codeRow.hidden = false;
    codeRow.style.margin = '0 0 0.6rem';
    codeRow.textContent = `${t('main.colCotFolio')}: ${record.folio || '—'}`;
    bodyEl.appendChild(codeRow);

    // Read-only, server-derived -- shown but never opens a field body.
    if (record.costPerKm && record.distanceKm) {
        const totalRow = document.createElement('p');
        totalRow.className = 'home-carga-progress-label';
        totalRow.hidden = false;
        totalRow.style.margin = '0 0 0.8rem';
        totalRow.style.fontWeight = '700';
        const amount = (record.totalCost || (record.costPerKm * record.distanceKm) || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        totalRow.textContent = `${t('main.colCotCostoTotal')}: $${amount}`;
        bodyEl.appendChild(totalRow);
    }

    FIELDS.forEach((field) => bodyEl.appendChild(buildFieldEl(field, record)));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'home-carga-photo-btn';
    deleteBtn.setAttribute('data-help-key', 'delete');
    deleteBtn.style.marginTop = '0.8rem';
    deleteBtn.innerHTML = `<i class="bx bx-trash" aria-hidden="true"></i><span>${t('admin.delete')}</span>`;
    deleteBtn.addEventListener('click', () => {
        if (!record.id) { draftRecord = null; view = 'list'; render(); return; }
        if (window.confirm(t('main.recordDeleteConfirm'))) deleteRecord(record.id);
    });
    bodyEl.appendChild(deleteBtn);
}

function fieldPreviewText(field, record) {
    const value = fieldValueFromRecord(field, record);
    if (field.type === 'select') {
        for (const grp of field.optionGroups) {
            const opt = grp.options.find((o) => o.value === value);
            if (opt) return opt.labelKey ? t(opt.labelKey) : opt.label;
        }
    }
    return String(value);
}

const expandedFieldIds = new Set();

function openSheetForField(field, record) {
    const currentValue = fieldValueFromRecord(field, record) || '';
    openSelectSheet(t(field.labelKey), field.optionGroups, currentValue, (value) => commitFieldValue(field, value));
}

function buildFieldEl(field, record) {
    const done = isFieldFilled(fieldValueFromRecord(field, record));
    const expanded = expandedFieldIds.has(field.id);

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
        if (field.type === 'select') { openSheetForField(field, record); return; }
        if (expandedFieldIds.has(field.id)) expandedFieldIds.delete(field.id);
        else expandedFieldIds.add(field.id);
        render();
    });
    wrap.appendChild(row);

    if (expanded && field.type !== 'select') wrap.appendChild(buildFieldBody(field, record));
    return wrap;
}

async function commitFieldValue(field, value) {
    expandedFieldIds.delete(field.id);
    if (draftRecord) {
        try {
            const res = await fetch(apiUrl('/api/business/freight-quotes'), { method: 'POST', credentials: 'include' });
            if (!res.ok) {
                const body = await res.json().catch(() => null);
                throw new Error(body?.message || 'create failed');
            }
            const { freightQuote } = await res.json();
            records.push(freightQuote);
            openRecordId = freightQuote.id;
            draftRecord = null;
            await patchRecord(freightQuote.id, { [field.apiKey]: value });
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
        await Promise.all([loadRecords(), loadBrandingForTheme(), loadUnitTypeOptions()]);
        applyStyle(getStoredStyle());
        await refreshOfflinePendingIds();
    } catch (err) {
        console.error('Nuestras Cotizaciones (App) failed to load:', err);
        showToast(t('admin.loadError'));
    }
})();
