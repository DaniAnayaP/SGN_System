// ---------------------------------------------------------------------------
// «Espacios compartidos en Mi cartera» (Servicio a Cliente, lado SaaS; Mi cartera de servicios, pieza 4; Daniel, 2026-12-12): SGN abre o cierra aquí el servicio para TODAS las personas (apagado por omisión; además necesita «Finanzas personales para clientes» abierto) y fija
// los topes: cuántos espacios por persona y cuántas personas por espacio. La pantalla solo muestra totales ANÓNIMOS por mes: SGN nunca ve nombres, celulares, montos ni nada de lo que hay DENTRO de un espacio.
// Datos: GET /api/admin/spaces y PUT /api/admin/spaces/switch | /limits (server.js → endSpacesAdmin.js); historial en /api/admin/saas-table-changes/espacios-mi-cartera.
// Cada botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/spaces';
const TABLE_KEY = 'espacios-mi-cartera';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['month', 'spaces', 'people', 'expenses', 'payments'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const state = { enabled: false, can: {}, limits: {}, total: {}, months: [], loaded: false };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="lr-no">${esc(t('admin.spacesCancel'))}</button><button type="button" class="btn" id="lr-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#lr-yes').addEventListener('click', () => finish(true));
        modal.$('#lr-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#lr-no').focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.spacesErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.spacesErr_FORBIDDEN');
    const key = `admin.spacesErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.spacesErr_default') : text;
}
const showError = (message) => { const el = $('lr-error'); el.textContent = message || ''; el.hidden = !message; };
const noLeafTitle = () => t('admin.spacesNoLeaf');

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.enabled = !!out.enabled; state.can = out.can || {}; state.limits = out.limits || {}; state.total = out.total || {}; state.months = out.months || []; state.loaded = true;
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
    const badge = $('lr-switch-state');
    badge.textContent = t(on ? 'admin.spacesOpen' : 'admin.spacesClosed');
    badge.classList.toggle('on', on);
    const btn = $('lr-switch-btn');
    btn.textContent = t(on ? 'admin.spacesCloseBtn' : 'admin.spacesOpenBtn');
    btn.disabled = !state.can.toggle;
    btn.title = state.can.toggle ? '' : noLeafTitle();
    $('lr-switch-locked').hidden = !!state.can.toggle;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.spacesConfirmOpenTitle' : 'admin.spacesConfirmCloseTitle'), t(opening ? 'admin.spacesConfirmOpenText' : 'admin.spacesConfirmCloseText'), t(opening ? 'admin.spacesOpenBtn' : 'admin.spacesCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/switch`, { enabled: opening });
        state.enabled = !!out.enabled;
        showError('');
        renderSwitch();
        Dashboard.showToast(t(state.enabled ? 'admin.spacesOpened' : 'admin.spacesClosedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- el tope -------------------------------------------------------------------------------------------------------------------------------------------
function renderLimits() {
    const lim = state.limits;
    $('lr-limits-state').textContent = t('admin.spacesLimitsNow', { spaces: lim.maxSpaces == null ? '—' : lim.maxSpaces, members: lim.maxMembers == null ? '—' : lim.maxMembers });
    const btn = $('lr-limits-btn');
    btn.disabled = !state.can.limits;
    btn.title = state.can.limits ? '' : noLeafTitle();
    $('lr-limits-locked').hidden = !!state.can.limits;
}
function limitsForm() {
    const lim = state.limits;
    const modal = makeModal(`<h3>${esc(t('admin.spacesLimitsFormTitle'))}</h3>
        <label for="lr-f-spaces">${esc(t('admin.spacesF_spaces', { max: lim.maxSpacesCeil }))}</label>
        <input type="text" id="lr-f-spaces" inputmode="numeric" autocomplete="off" maxlength="2" value="${esc(lim.maxSpaces)}">
        <label for="lr-f-members">${esc(t('admin.spacesF_members', { min: lim.maxMembersFloor, max: lim.maxMembersCeil }))}</label>
        <input type="text" id="lr-f-members" inputmode="numeric" autocomplete="off" maxlength="2" value="${esc(lim.maxMembers)}">
        <div id="lr-f-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="lr-f-cancel">${esc(t('admin.spacesCancel'))}</button><button type="button" class="btn" id="lr-f-save">${esc(t('admin.spacesSave'))}</button></div>`);
    modal.$('#lr-f-cancel').addEventListener('click', modal.close);
    modal.$('#lr-f-spaces').focus();
    modal.$('#lr-f-save').addEventListener('click', async () => {
        const errorEl = modal.$('#lr-f-error');
        const spaces = modal.$('#lr-f-spaces').value.trim();
        const members = modal.$('#lr-f-members').value.trim();
        const okSpaces = /^\d{1,2}$/.test(spaces) && Number(spaces) >= 1 && Number(spaces) <= lim.maxSpacesCeil;
        const okMembers = /^\d{1,2}$/.test(members) && Number(members) >= lim.maxMembersFloor && Number(members) <= lim.maxMembersCeil;
        if (!okSpaces || !okMembers) { errorEl.textContent = t('admin.spacesErr_LIMITS'); errorEl.hidden = false; return; }
        modal.$('#lr-f-save').disabled = true;
        errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/limits`, { maxSpaces: Number(spaces), maxMembers: Number(members) });
            modal.close();
            state.limits = { ...state.limits, ...(out.limits || {}) };
            renderLimits();
            Dashboard.showToast(t('admin.spacesLimitsSaved'), 'success');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#lr-f-save').disabled = false;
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
        colSysEmpresa: 'SGN', colSysArea: t('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasSpaces'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
const monthText = (month) => { const m = /^(\d{4})-(\d{2})$/.exec(month || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }) : month; };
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
    // el historial de esta pantalla es el de TODA la tabla (el interruptor y el tope), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.month);
    tr.append(
        ...systemCells(r.month),
        cell('month', monthText(r.month)), cell('spaces', r.spaces), cell('people', r.people), cell('expenses', r.expenses), cell('payments', r.payments),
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
function renderAll() {
    renderSwitch();
    renderLimits();
    renderTable();
    applyFilters();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('lr-switch-btn').addEventListener('click', toggleSwitch);
    $('lr-limits-btn').addEventListener('click', limitsForm);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-espacios-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        const ok = await load();
        if (!ok) { renderAll(); return; }
        renderAll();
    } catch (err) {
        console.error('Shared spaces in My wallet failed to initialize:', err);
    }
})();
})();
