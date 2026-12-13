// ---------------------------------------------------------------------------
// «Facturas para personas» (Servicio a Cliente, lado SaaS; Mi cartera de servicios, pieza 1 de Facturas; Daniel, 2026-12-12): SGN abre o cierra aquí el servicio «Facturas» para TODAS las personas (apagado por omisión) y fija sus topes
// (razones sociales activas por persona y gastos por mes). La pantalla solo muestra totales ANÓNIMOS por mes: SGN nunca ve nombres, RFC, comercios, importes, UUID ni archivos de las personas.
// Datos: GET /api/admin/invoices y PUT /api/admin/invoices/switch | /limits (server.js → endInvoicesAdmin.js); historial en /api/admin/saas-table-changes/facturas-personas.
// Cada botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/invoices';
const TABLE_KEY = 'facturas-personas';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['month', 'people', 'entities', 'expenses', 'open', 'overdue', 'invoiced', 'problem', 'noInvoice', 'files', 'size'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const state = { enabled: false, can: {}, limits: {}, total: {}, months: [], crypto: null, loaded: false };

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
// Una pregunta de «¿seguro?» con dos botones; devuelve una promesa con true/false.
function confirmBox(title, text, yesLabel) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-no">${esc(t('admin.invCancel'))}</button><button type="button" class="btn" id="iv-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#iv-yes').addEventListener('click', () => finish(true));
        modal.$('#iv-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#iv-no').focus();
    });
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.invErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.invErr_FORBIDDEN');
    const key = `admin.invErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.invErr_default') : text;
}
const showError = (message) => { const el = $('iv-error'); el.textContent = message || ''; el.hidden = !message; };
const noLeafTitle = () => t('admin.invNoLeaf');

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.enabled = !!out.enabled; state.can = out.can || {}; state.limits = out.limits || {}; state.total = out.total || {}; state.months = out.months || []; state.crypto = out.crypto || null; state.loaded = true;
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}

// ---- el interruptor global (apagado por omisión) ------------------------------------------------------------------------------------------------
function renderSwitch() {
    const on = state.enabled;
    const badge = $('iv-switch-state');
    badge.textContent = t(on ? 'admin.invOpen' : 'admin.invClosed');
    badge.classList.toggle('on', on);
    const btn = $('iv-switch-btn');
    btn.textContent = t(on ? 'admin.invCloseBtn' : 'admin.invOpenBtn');
    btn.disabled = !state.can.toggle;
    btn.title = state.can.toggle ? '' : noLeafTitle();
    $('iv-switch-locked').hidden = !!state.can.toggle;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.invConfirmOpenTitle' : 'admin.invConfirmCloseTitle'), t(opening ? 'admin.invConfirmOpenText' : 'admin.invConfirmCloseText'), t(opening ? 'admin.invOpenBtn' : 'admin.invCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/switch`, { enabled: opening });
        state.enabled = !!out.enabled;
        showError('');
        renderSwitch();
        Dashboard.showToast(t(state.enabled ? 'admin.invOpened' : 'admin.invClosedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- los topes -----------------------------------------------------------------------------------------------------------------------------------------
function renderLimits() {
    const lim = state.limits;
    $('iv-limits-state').textContent = `${t('admin.invLimitsNow', { entities: lim.maxEntities == null ? '—' : lim.maxEntities, month: lim.maxPerMonth == null ? '—' : lim.maxPerMonth })} · ${t('admin.invLimitsNowRules', { rules: lim.maxRules == null ? '—' : lim.maxRules })}`;
    const btn = $('iv-limits-btn');
    btn.disabled = !state.can.limits;
    btn.title = state.can.limits ? '' : noLeafTitle();
    $('iv-limits-locked').hidden = !!state.can.limits;
}
function limitsForm() {
    const lim = state.limits;
    const modal = makeModal(`<h3>${esc(t('admin.invLimitsFormTitle'))}</h3>
        <label for="iv-f-entities">${esc(t('admin.invF_entities', { max: lim.maxEntitiesCeil }))}</label>
        <input type="text" id="iv-f-entities" inputmode="numeric" autocomplete="off" maxlength="4" value="${esc(lim.maxEntities)}">
        <label for="iv-f-month">${esc(t('admin.invF_month', { max: lim.maxPerMonthCeil }))}</label>
        <input type="text" id="iv-f-month" inputmode="numeric" autocomplete="off" maxlength="5" value="${esc(lim.maxPerMonth)}">
        <label for="iv-f-rules">${esc(t('admin.invF_rules', { max: lim.maxRulesCeil }))}</label>
        <input type="text" id="iv-f-rules" inputmode="numeric" autocomplete="off" maxlength="4" value="${esc(lim.maxRules)}">
        <div id="iv-f-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="iv-f-cancel">${esc(t('admin.invCancel'))}</button><button type="button" class="btn" id="iv-f-save">${esc(t('admin.invSave'))}</button></div>`);
    modal.$('#iv-f-cancel').addEventListener('click', modal.close);
    modal.$('#iv-f-entities').focus();
    modal.$('#iv-f-save').addEventListener('click', async () => {
        const errorEl = modal.$('#iv-f-error');
        const entities = modal.$('#iv-f-entities').value.trim(); const month = modal.$('#iv-f-month').value.trim(); const rules = modal.$('#iv-f-rules').value.trim();
        const inRange = (text, max) => /^\d{1,5}$/.test(text) && Number(text) >= 1 && Number(text) <= max;
        if (!inRange(entities, lim.maxEntitiesCeil) || !inRange(month, lim.maxPerMonthCeil) || !inRange(rules, lim.maxRulesCeil)) { errorEl.textContent = t('admin.invErr_LIMITS'); errorEl.hidden = false; return; }
        modal.$('#iv-f-save').disabled = true;
        errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/limits`, { maxEntities: Number(entities), maxPerMonth: Number(month), maxRules: Number(rules) });
            modal.close();
            state.limits = { ...state.limits, ...(out.limits || {}) };
            renderLimits();
            Dashboard.showToast(t('admin.invLimitsSaved'), 'success');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#iv-f-save').disabled = false;
        }
    });
}

// ---- la tabla (totales anónimos por mes) -------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los totales valen para todos), la pantalla y el primer día del mes que resume la fila.
function systemCells(month) {
    const m = /^(\d{4})-(\d{2})$/.exec(month || '');
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date(NaN);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasInvoices'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
const monthText = (month) => { const m = /^(\d{4})-(\d{2})$/.exec(month || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }) : month; };
const megabytes = (bytes) => (Number(bytes || 0) / 1048576).toFixed(2);
function actionsCell() {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (el interruptor y los topes), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.month);
    tr.append(
        ...systemCells(r.month),
        cell('month', monthText(r.month)), cell('people', r.people), cell('entities', r.entities), cell('expenses', r.expenses), cell('open', r.open), cell('overdue', r.overdue), cell('invoiced', r.invoiced), cell('problem', r.problem),
        cell('noInvoice', r.noInvoice), cell('files', r.files), cell('size', megabytes(r.bytes)),
        actionsCell(),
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
    if (!state.months.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.months.forEach((row) => fragment.appendChild(buildRow(row)));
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
// ---- el cifrado (al final de la pantalla): solo dice si la llave está puesta y cuánto falta por cifrar; la llave jamás se ve ni se escribe aquí ----------------------------------
function renderCrypto() {
    const c = state.crypto;
    const badge = $('iv-crypto-state'); const extra = $('iv-crypto-extra');
    if (!badge || !extra) return;
    if (!c) { badge.textContent = ''; extra.hidden = true; return; }
    badge.textContent = t(c.ready ? 'admin.invCryptoReady' : c.state === 'bad' ? 'admin.invCryptoBad' : 'admin.invCryptoMissing');
    badge.classList.toggle('on', !!c.ready);
    const lines = [];
    lines.push(c.pending > 0 ? t('admin.invCryptoPending', { n: c.pending }) : t('admin.invCryptoDone'));
    if (c.hasOld) lines.push(t('admin.invCryptoOld'));
    extra.textContent = lines.join(' ');
    extra.hidden = false;
}
function renderAll() {
    renderSwitch();
    renderLimits();
    renderTable();
    applyFilters();
    renderCrypto();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('iv-switch-btn').addEventListener('click', toggleSwitch);
    $('iv-limits-btn').addEventListener('click', limitsForm);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-facturas-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        const ok = await load();
        if (!ok) { renderAll(); return; }
        renderAll();
    } catch (err) {
        console.error('Facturas para personas failed to initialize:', err);
    }
})();
})();
