// ---------------------------------------------------------------------------
// «Lista de precios» (Servicio a Cliente › Preparar, lado SaaS; Cobro, pieza 2; Daniel, 2026-12-13): SGN escribe aquí lo que cobra AL MES por cada apartado que un negocio contrata ADEMÁS de lo que ya trae su nivel (plan),
// la moneda de la lista y la cuota por cliente final («Parte de SGN», decisión A). NADA viene escrito de fábrica: un precio en «Sin definir» vale 0 y el estado de cuenta del negocio lo marca. SGN no guarda tarjetas ni mueve dinero.
// Pieza 3 (Daniel, 2026-12-13): también quién les cobra a los clientes finales («Cobra SGN» = la cuota fija; «Cobra el negocio» = el negocio vende su membresía y SGN se queda un porcentaje) y ese porcentaje (nace «Sin definir»).
// Datos: GET /api/admin/price-list y PUT /api/admin/price-list/item/:key | /currency | /final-fee | /final-mode | /sgn-percent (server.js → billingRoutes.js); historial en /api/admin/saas-table-changes/lista-precios.
// Cada botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/price-list';
const TABLE_KEY = 'lista-precios';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['group', 'module', 'price', 'currency', 'updated'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const state = { currency: 'MXN', finalCustomerFee: 0, finalMode: 'sgn', sgnPercent: 0, modes: ['sgn', 'biz'], maxPercent: 100, currencies: [], maxMoney: 1000000000, items: [], can: {}, loaded: false };

// ---- ventanas ----------------------------------------------------------------------------------------------------------------------------------------
function makeModal(html) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    return { overlay, close, $: (sel) => overlay.querySelector(sel) };
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla.
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.priceErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.priceErr_FORBIDDEN');
    const key = `admin.priceErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.priceErr_default') : text;
}
const showError = (message) => { const node = $('pr-error'); node.textContent = message || ''; node.hidden = !message; };
const noLeafTitle = () => t('admin.priceNoLeaf');
// Dinero: «Sin definir» cuando es 0; con moneda cuando tiene precio.
const moneyText = (amount, currency) => (Number(amount) > 0 ? Dashboard.formatCurrency(amount, currency || state.currency) : t('admin.priceUndefined'));
// Lo que escribe la persona (hasta 2 decimales, sin comas) como número; null si no es un dinero válido.
function parseMoney(text) {
    const clean = String(text == null ? '' : text).trim().replace(/,/g, '');
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) return null;
    const value = Number(clean);
    return value >= 0 && value <= state.maxMoney ? value : null;
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.currency = out.currency || 'MXN'; state.finalCustomerFee = out.finalCustomerFee || 0; state.currencies = out.currencies || ['MXN', 'USD'];
        state.finalMode = out.finalMode || 'sgn'; state.sgnPercent = out.sgnPercent || 0; state.modes = out.modes || ['sgn', 'biz']; state.maxPercent = out.maxPercent || 100;
        state.maxMoney = out.maxMoney || state.maxMoney; state.items = out.items || []; state.can = out.can || {}; state.loaded = true;
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}

// ---- la moneda y la cuota por cliente final ----------------------------------------------------------------------------------------------------------
function renderSettings() {
    $('pr-currency-state').textContent = state.currency;
    const currencyBtn = $('pr-currency-btn');
    currencyBtn.disabled = !state.can.currency;
    currencyBtn.title = state.can.currency ? '' : noLeafTitle();
    $('pr-currency-locked').hidden = !!state.can.currency;
    $('pr-fee-state').textContent = Number(state.finalCustomerFee) > 0 ? t('admin.priceFeeNow', { amount: Dashboard.formatCurrency(state.finalCustomerFee, state.currency) }) : t('admin.priceUndefined');
    const feeBtn = $('pr-fee-btn');
    feeBtn.disabled = !state.can.finalFee;
    feeBtn.title = state.can.finalFee ? '' : noLeafTitle();
    $('pr-fee-locked').hidden = !!state.can.finalFee;
    $('pr-mode-state').textContent = t(`admin.priceModeNow_${state.finalMode === 'biz' ? 'biz' : 'sgn'}`);
    const modeBtn = $('pr-mode-btn');
    modeBtn.disabled = !state.can.finalMode;
    modeBtn.title = state.can.finalMode ? '' : noLeafTitle();
    $('pr-mode-locked').hidden = !!state.can.finalMode;
    $('pr-percent-state').textContent = Number(state.sgnPercent) > 0 ? t('admin.pricePercentNow', { percent: state.sgnPercent }) : t('admin.priceUndefined');
    const percentBtn = $('pr-percent-btn');
    percentBtn.disabled = !state.can.sgnPercent;
    percentBtn.title = state.can.sgnPercent ? '' : noLeafTitle();
    $('pr-percent-locked').hidden = !!state.can.sgnPercent;
}
// «Cobra SGN» o «Cobra el negocio»
function modeForm() {
    const options = state.modes.map((mode) => `<option value="${esc(mode)}"${mode === state.finalMode ? ' selected' : ''}>${esc(t(`admin.priceModeOption_${mode}`))}</option>`).join('');
    const modal = makeModal(`<h3>${esc(t('admin.priceModeFormTitle'))}</h3>
        <label for="pr-f-mode">${esc(t('admin.priceModeFormLabel'))}</label>
        <select id="pr-f-mode">${options}</select>
        <div id="pr-f-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="pr-f-cancel">${esc(t('admin.priceCancel'))}</button><button type="button" class="btn" id="pr-f-save">${esc(t('admin.priceSave'))}</button></div>`);
    modal.$('#pr-f-cancel').addEventListener('click', modal.close);
    modal.$('#pr-f-mode').focus();
    modal.$('#pr-f-save').addEventListener('click', async () => {
        const errorEl = modal.$('#pr-f-error');
        modal.$('#pr-f-save').disabled = true;
        errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/final-mode`, { mode: modal.$('#pr-f-mode').value });
            modal.close();
            state.finalMode = out.finalMode;
            renderAll();
            Dashboard.showToast(t('admin.priceModeSaved'), 'success');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#pr-f-save').disabled = false;
        }
    });
}
// El porcentaje de SGN: 0–100 con hasta 2 decimales. «0» o vacío = «Sin definir».
function parsePercent(text) {
    const clean = String(text == null ? '' : text).trim().replace(/,/g, '');
    if (clean === '') return 0;
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(clean)) return null;
    const value = Number(clean);
    return value >= 0 && value <= state.maxPercent ? value : null;
}
function percentForm() {
    const modal = makeModal(`<h3>${esc(t('admin.pricePercentFormTitle'))}</h3>
        <label for="pr-f-percent">${esc(t('admin.pricePercentFormLabel'))}</label>
        <input type="text" id="pr-f-percent" inputmode="decimal" autocomplete="off" maxlength="6" value="${Number(state.sgnPercent) > 0 ? esc(state.sgnPercent) : ''}" placeholder="0">
        <p class="admin-hint">${esc(t('admin.pricePercentHint'))}</p>
        <div id="pr-f-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="pr-f-cancel">${esc(t('admin.priceCancel'))}</button><button type="button" class="btn" id="pr-f-save">${esc(t('admin.priceSave'))}</button></div>`);
    modal.$('#pr-f-cancel').addEventListener('click', modal.close);
    modal.$('#pr-f-percent').focus();
    modal.$('#pr-f-percent').select();
    const save = async () => {
        const errorEl = modal.$('#pr-f-error');
        const value = parsePercent(modal.$('#pr-f-percent').value);
        if (value === null) { errorEl.textContent = t('admin.priceErr_PERCENT'); errorEl.hidden = false; return; }
        modal.$('#pr-f-save').disabled = true;
        errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/sgn-percent`, { percent: value });
            modal.close();
            state.sgnPercent = out.sgnPercent;
            renderAll();
            Dashboard.showToast(t('admin.pricePercentSaved'), 'success');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#pr-f-save').disabled = false;
        }
    };
    modal.$('#pr-f-save').addEventListener('click', save);
    modal.$('#pr-f-percent').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); save(); } });
}
function currencyForm() {
    const options = state.currencies.map((code) => `<option value="${esc(code)}"${code === state.currency ? ' selected' : ''}>${esc(t(`admin.priceCurrencyOption_${code}`))}</option>`).join('');
    const modal = makeModal(`<h3>${esc(t('admin.priceCurrencyFormTitle'))}</h3>
        <label for="pr-f-currency">${esc(t('admin.priceCurrencyFormLabel'))}</label>
        <select id="pr-f-currency">${options}</select>
        <div id="pr-f-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="pr-f-cancel">${esc(t('admin.priceCancel'))}</button><button type="button" class="btn" id="pr-f-save">${esc(t('admin.priceSave'))}</button></div>`);
    modal.$('#pr-f-cancel').addEventListener('click', modal.close);
    modal.$('#pr-f-currency').focus();
    modal.$('#pr-f-save').addEventListener('click', async () => {
        const errorEl = modal.$('#pr-f-error');
        modal.$('#pr-f-save').disabled = true;
        errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/currency`, { currency: modal.$('#pr-f-currency').value });
            modal.close();
            state.currency = out.currency;
            renderAll();
            Dashboard.showToast(t('admin.priceCurrencySaved'), 'success');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#pr-f-save').disabled = false;
        }
    });
}
// Un formulario de «una cantidad de dinero»: lo usan el precio de un apartado y la cuota por cliente final.
function moneyForm({ title, label, current, onSave, savedText }) {
    const modal = makeModal(`<h3>${esc(title)}</h3>
        <label for="pr-f-money">${esc(label)}</label>
        <input type="text" id="pr-f-money" inputmode="decimal" autocomplete="off" maxlength="13" value="${Number(current) > 0 ? esc(current) : ''}" placeholder="0">
        <p class="admin-hint">${esc(t('admin.priceMoneyHint'))}</p>
        <div id="pr-f-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="pr-f-cancel">${esc(t('admin.priceCancel'))}</button><button type="button" class="btn" id="pr-f-save">${esc(t('admin.priceSave'))}</button></div>`);
    modal.$('#pr-f-cancel').addEventListener('click', modal.close);
    modal.$('#pr-f-money').focus();
    modal.$('#pr-f-money').select();
    const save = async () => {
        const errorEl = modal.$('#pr-f-error');
        const raw = modal.$('#pr-f-money').value.trim();
        const value = raw === '' ? 0 : parseMoney(raw);
        if (value === null) { errorEl.textContent = t('admin.priceErr_PRICE'); errorEl.hidden = false; return; }
        modal.$('#pr-f-save').disabled = true;
        errorEl.hidden = true;
        try {
            await onSave(value);
            modal.close();
            renderAll();
            Dashboard.showToast(savedText, 'success');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#pr-f-save').disabled = false;
        }
    };
    modal.$('#pr-f-save').addEventListener('click', save);
    modal.$('#pr-f-money').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); save(); } });
}
function feeForm() {
    moneyForm({
        title: t('admin.priceFeeFormTitle'), label: t('admin.priceFeeFormLabel', { currency: state.currency }), current: state.finalCustomerFee, savedText: t('admin.priceFeeSaved'),
        onSave: async (value) => { const out = await call('PUT', `${API}/final-fee`, { fee: value }); state.finalCustomerFee = out.finalCustomerFee; },
    });
}
function priceForm(item) {
    moneyForm({
        title: t('admin.priceEditTitle', { name: Dashboard.t(item.labelKey) }), label: t('admin.priceEditLabel', { currency: state.currency }), current: item.price, savedText: t('admin.priceSaved'),
        onSave: async (value) => { const out = await call('PUT', `${API}/item/${encodeURIComponent(item.key)}`, { price: value }); Object.assign(item, out.item); },
    });
}

// ---- la tabla (un renglón por apartado) ------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// «2026-12-13 10:20:30» (UTC, como lo guarda el servidor) → fecha y hora de quien mira.
const toLocalDate = (stamp) => { const d = stamp ? new Date(`${String(stamp).replace(' ', 'T')}Z`) : null; return d && !Number.isNaN(d.getTime()) ? d : null; };
// Las 13 columnas de Control Interno: de SGN (la lista vale para todos), la pantalla y el momento del último cambio de ese renglón (vacías mientras el apartado no tenga precio guardado).
function systemCells(updatedAt) {
    const d = toLocalDate(updatedAt);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const values = { colSysEmpresa: 'SGN', colSysArea: t('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasPrices'), colSysCentroCostos: '' };
    if (d) {
        const start = new Date(d.getFullYear(), 0, 1);
        const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
        Object.assign(values, {
            colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
            colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
        });
    }
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key] || '', 'col-system'));
}
function actionButton(icon, label, onClick, { disabled = false, title = '', helpKey = '' } = {}) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('aria-label', label);
    btn.title = title || label;
    btn.disabled = disabled;
    if (helpKey) btn.setAttribute('data-help-key', helpKey);
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    btn.addEventListener('click', onClick);
    return btn;
}
function actionsCell(item) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const name = Dashboard.t(item.labelKey);
    // sin la hoja «Cambiar el precio de un apartado» el lápiz se ve bloqueado, no oculto
    td.appendChild(actionButton('bx-edit', t('admin.priceEditBtn'), () => priceForm(item), { disabled: !state.can.price, title: state.can.price ? t('admin.priceEditBtn') : noLeafTitle(), helpKey: 'priceEdit' }));
    td.appendChild(actionButton('bx-history', t('main.solHistory'), () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(TABLE_KEY, item.key)), { helpKey: 'changeHistory' }));
    return td;
}
function buildRow(item) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = item.key;
    const updated = toLocalDate(item.updatedAt);
    tr.append(
        ...systemCells(item.updatedAt),
        cell('group', t(item.group === 'button' ? 'admin.priceGroupButton' : 'admin.priceGroupDepartment')),
        cell('module', Dashboard.t(item.labelKey)),
        cell('price', moneyText(item.price, state.currency), Number(item.price) > 0 ? '' : 'price-undefined'),
        cell('currency', state.currency),
        cell('updated', updated ? updated.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) : ''),
        actionsCell(item),
    );
    return tr;
}
function getTbody() { return document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0]; }
function ensureEmptyState(tbody) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll(`[data-table-id="${TABLE_KEY}"] table.data-table thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    if (!state.items.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.items.forEach((item) => fragment.appendChild(buildRow(item)));
    tbody.appendChild(fragment);
}
function applyFilters() {
    const text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    getTbody().querySelectorAll('tr').forEach((tr) => {
        if (tr.querySelector('td.data-table-empty-cell')) return;
        if (!text) { tr.hidden = false; return; }
        const haystack = SEARCH_COLUMNS.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
        tr.hidden = !SearchSyntax.matches('contains', text, haystack);
    });
}
function renderAll() {
    renderSettings();
    renderTable();
    applyFilters();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('pr-currency-btn').addEventListener('click', currencyForm);
    $('pr-fee-btn').addEventListener('click', feeForm);
    $('pr-mode-btn').addEventListener('click', modeForm);
    $('pr-percent-btn').addEventListener('click', percentForm);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-precios-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        const ok = await load();
        renderAll();
        if (!ok) return;
    } catch (err) {
        console.error('Lista de precios failed to initialize:', err);
    }
})();
})();
