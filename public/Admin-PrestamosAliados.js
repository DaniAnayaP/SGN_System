// ---------------------------------------------------------------------------
// «Préstamos con aliados» (Servicio a Cliente, lado SaaS; Oportunidades de Mi cartera, pieza 3; Daniel, 2026-12-12): SGN da de alta a los prestamistas ALIADOS (de ejemplo), abre o cierra el interruptor global «Préstamos con aliados»
// (apagado por omisión; solo funciona con «Oportunidades para clientes» abierto), ajusta las reglas generales (5 niveles, cuota máxima y meses mínimos) y ANOTA lo que el aliado le dice a SGN: revisar, aprobar o rechazar una solicitud,
// el depósito, los pagos y los atrasos. SGN NO presta, NO capta y NO mueve dinero; la app NO confirma pagos. Del interesado el equipo ve SOLO lo que la persona aceptó compartir (nombre, celular, nivel, monto, plazo y un resumen de números
// de sus ingresos, 7 días). Datos: GET /api/admin/loans y las rutas de escritura de /api/admin/loans/* (server.js → endLoanAdmin.js); historial en /api/admin/saas-table-changes/prestamos-*.
// Cada botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/loans';
const KEYS = { allies: 'prestamos-aliados', requests: 'prestamos-solicitudes', loans: 'prestamos-prestamos', payments: 'prestamos-pagos' };
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH = {
    [KEYS.allies]: ['name', 'cost', 'terms', 'max', 'live', 'status'],
    [KEYS.requests]: ['ally', 'person', 'phone', 'level', 'amount', 'terms', 'cuota', 'total', 'income', 'status', 'requestedAt', 'dataUntil'],
    [KEYS.loans]: ['ally', 'person', 'phone', 'amount', 'total', 'paid', 'remaining', 'nextDue', 'late', 'status', 'depositOn'],
    [KEYS.payments]: ['loan', 'ally', 'person', 'amount', 'paidOn', 'registeredAt', 'registeredBy'],
};
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
// La base guarda «2026-12-12 10:30:00» en UTC: se muestra en la hora del equipo.
const asDate = (stamp) => new Date(`${String(stamp).replace(' ', 'T')}Z`);
const whenText = (stamp) => { if (!stamp) return ''; const d = asDate(stamp); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const dayText = (iso) => { if (!iso) return ''; const d = new Date(`${iso}T12:00:00`); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(locale(), { dateStyle: 'medium' }); };
const money = (pesos) => `$${Number(pesos).toLocaleString(locale())}`;
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const state = { tab: 'allies', enabled: false, investEnabled: false, can: {}, settings: null, defaults: null, allies: [], requests: [], loans: [], payments: [], limits: {}, loaded: false };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ln-no">${esc(t('admin.lnCancel'))}</button><button type="button" class="btn" id="ln-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#ln-yes').addEventListener('click', () => finish(true));
        modal.$('#ln-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#ln-no').focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.lnErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.lnErr_FORBIDDEN');
    const key = `admin.lnErr_${code}`;
    const text = Dashboard.t(key);
    if (text === key) return t('admin.lnErr_default');
    return text.split('{n}').join(err.body && err.body.detail !== undefined ? money(err.body.detail) : '');
}
const showError = (message) => { const el = $('ln-error'); el.textContent = message || ''; el.hidden = !message; };
const noLeafTitle = () => t('admin.lnNoLeaf');

// ---- nombres que se ven ----------------------------------------------------------------------------------------------------------------------------
const statusText = (s) => t(`admin.lnStatus_${s}`);
const allyStatusText = (s) => t(`admin.lnAllyStatus_${s}`);
const allyName = (a) => `${a.name}${a.isExample ? ` · ${t('admin.lnExampleTag')}` : ''}`;
const personText = (r) => (r.anonymous && !r.personName ? t('admin.lnDeletedPerson') : r.personName);

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.enabled = !!out.enabled; state.investEnabled = !!out.investEnabled; state.can = out.can || {}; state.settings = out.settings; state.defaults = out.defaults; state.allies = out.allies || [];
        state.requests = out.requests || []; state.loans = out.loans || []; state.payments = out.payments || []; state.limits = out.limits || {}; state.loaded = true;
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
    const badge = $('ln-switch-state');
    badge.textContent = t(on ? 'admin.lnOpen' : 'admin.lnClosed');
    badge.classList.toggle('on', on);
    const btn = $('ln-switch-btn');
    btn.textContent = t(on ? 'admin.lnCloseBtn' : 'admin.lnOpenBtn');
    btn.disabled = !state.can.toggle;
    btn.title = state.can.toggle ? '' : noLeafTitle();
    $('ln-switch-locked').hidden = !!state.can.toggle;
    $('ln-invest-note').hidden = state.investEnabled;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.lnConfirmOpenTitle' : 'admin.lnConfirmCloseTitle'), t(opening ? 'admin.lnConfirmOpenText' : 'admin.lnConfirmCloseText'), t(opening ? 'admin.lnOpenBtn' : 'admin.lnCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/switch`, { enabled: opening });
        state.enabled = !!out.enabled; state.investEnabled = !!out.investEnabled;
        showError('');
        renderSwitch();
        Dashboard.showToast(t(state.enabled ? 'admin.lnOpened' : 'admin.lnClosedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- reglas generales: los 5 niveles, la cuota máxima y los meses mínimos -----------------------------------------------------------------------
function renderSettings() {
    const s = state.settings || { levels: [], cuotaPct: '', minMonths: '' };
    const can = !!state.can.settings;
    [1, 2, 3, 4, 5].forEach((n) => { const input = $(`ln-level-${n}`); input.value = s.levels[n - 1] === undefined ? '' : String(s.levels[n - 1]); input.disabled = !can; });
    $('ln-cuota').value = String(s.cuotaPct); $('ln-cuota').disabled = !can;
    $('ln-months').value = String(s.minMonths); $('ln-months').disabled = !can;
    $('ln-settings-save').disabled = !can;
    $('ln-settings-save').title = can ? '' : noLeafTitle();
    $('ln-settings-locked').hidden = can;
    const d = state.defaults;
    $('ln-defaults').textContent = d ? t('admin.lnDefaults', { levels: d.levels.map(money).join(' · '), cuota: d.cuotaPct, months: d.minMonths }) : '';
}
async function saveSettings(event) {
    event.preventDefault();
    if (!state.can.settings) return;
    const btn = $('ln-settings-save');
    btn.disabled = true;
    try {
        const out = await call('PUT', `${API}/settings`, { levels: [1, 2, 3, 4, 5].map((n) => $(`ln-level-${n}`).value.trim()), cuotaPct: $('ln-cuota').value.trim(), minMonths: $('ln-months').value.trim() });
        state.settings = out.settings; state.defaults = out.defaults;
        showError('');
        renderSettings();
        Dashboard.showToast(t('admin.lnSettingsSaved'), 'success');
    } catch (err) { showError(explain(err)); }
    renderSettings();
}

// ---- tablas ------------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los aliados valen para todos), la pantalla y el momento en que se creó o se pidió.
function systemCells(stamp) {
    const d = asDate(stamp);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasLoans'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
function miniButton(td, label, act, id, allowed, helpKey, extra) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary sc-mini';
    btn.dataset.lnAct = act;
    btn.dataset.lnId = String(id);
    if (extra) Object.entries(extra).forEach(([k, v]) => { btn.dataset[k] = v; });
    btn.dataset.helpKey = helpKey;
    btn.textContent = label;
    btn.disabled = !allowed;
    if (!allowed) btn.title = noLeafTitle();
    td.appendChild(btn);
    return btn;
}
function historyButton(td, tableKey, id) {
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(tableKey, id)));
    td.appendChild(history);
}
function actionsCell() {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    return td;
}
function allyActions(a) {
    const td = actionsCell();
    miniButton(td, t('admin.lnEdit'), 'edit-ally', a.id, !!state.can.editAlly, 'ln_rowEdit');
    const next = a.status === 'active' ? 'paused' : 'active';
    miniButton(td, t(a.status === 'draft' ? 'admin.lnActivate' : a.status === 'active' ? 'admin.lnPause' : 'admin.lnReactivate'), 'status-ally', a.id, !!state.can.statusAlly, 'ln_rowStatus', { lnNext: next });
    historyButton(td, KEYS.allies, a.id);
    return td;
}
function buildAllyRow(a) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(a.id);
    tr.append(...systemCells(a.createdAt), cell('name', allyName(a)), cell('cost', `${a.costPct} %`), cell('terms', a.terms.join(', ')), cell('max', money(a.maxPesos)), cell('live', a.live), cell('status', allyStatusText(a.status)), allyActions(a));
    return tr;
}
function incomeText(r) {
    if (!r.summary) return t('admin.lnSummaryGone');
    return t('admin.lnIncomeText', { avg: money(r.summary.avgPesos), months: r.summary.months });
}
function requestActions(r) {
    const td = actionsCell();
    const open = ['requested', 'review'].includes(r.status);
    miniButton(td, t('admin.lnReview'), 'review', r.id, (r.status === 'requested' || r.canReopen) && !!state.can.review, 'ln_rowReview');
    miniButton(td, t('admin.lnApprove'), 'approve', r.id, open && !!state.can.approve, 'ln_rowApprove');
    miniButton(td, t('admin.lnReject'), 'reject', r.id, open && !!state.can.reject, 'ln_rowReject');
    historyButton(td, KEYS.requests, r.id);
    return td;
}
function buildRequestRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    const asked = r.humanReview && r.status === 'rejected' ? ` · ${t('admin.lnAskedReview')}` : '';
    tr.append(
        ...systemCells(r.requestedAt),
        cell('ally', r.allyName), cell('person', personText(r)), cell('phone', r.personPhone), cell('level', r.level), cell('amount', money(r.amountPesos)), cell('terms', r.terms), cell('cuota', money(r.cuotaPesos)), cell('total', money(r.totalPesos)),
        cell('income', incomeText(r)), cell('status', `${statusText(r.status)}${asked}`), cell('requestedAt', whenText(r.requestedAt)), cell('dataUntil', r.summary ? whenText(r.dataUntil) : ''),
        requestActions(r),
    );
    return tr;
}
function loanActions(l) {
    const td = actionsCell();
    miniButton(td, t('admin.lnDeposit'), 'deposit', l.id, l.status === 'approved' && !l.anonymous && !!state.can.deposit, 'ln_rowDeposit');
    miniButton(td, t('admin.lnPay'), 'pay', l.id, ['deposited', 'current', 'late'].includes(l.status) && !!state.can.pay, 'ln_rowPay');
    miniButton(td, t('admin.lnLate'), 'late', l.id, ['deposited', 'current'].includes(l.status) && !!state.can.late, 'ln_rowLate');
    historyButton(td, KEYS.loans, l.id);
    return td;
}
function buildLoanRow(l) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(l.id);
    tr.append(
        ...systemCells(l.requestedAt),
        cell('ally', l.allyName), cell('person', personText(l)), cell('phone', l.personPhone), cell('amount', money(l.amountPesos)), cell('total', money(l.totalPesos)), cell('paid', money(l.paidPesos)), cell('remaining', money(l.remainingPesos)),
        cell('nextDue', l.nextDue ? `${dayText(l.nextDue)} · ${money(l.nextPesos)}` : ''), cell('late', l.lateCount), cell('status', statusText(l.status)), cell('depositOn', dayText(l.depositOn)),
        loanActions(l),
    );
    return tr;
}
function buildPaymentRow(p) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(p.id);
    const td = actionsCell();
    historyButton(td, KEYS.payments, p.requestId);
    tr.append(...systemCells(p.registeredAt), cell('loan', `#${p.requestId}`), cell('ally', p.allyName), cell('person', personText(p)), cell('amount', money(p.amountPesos)), cell('paidOn', dayText(p.paidOn)), cell('registeredAt', whenText(p.registeredAt)), cell('registeredBy', p.registeredBy), td);
    return tr;
}
function getTbody(tableKey) { return document.querySelector(`[data-table-id="${tableKey}"] table.data-table`).tBodies[0]; }
function ensureEmptyState(tbody, tableKey) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.className = 'data-table-empty-cell';
    td.colSpan = document.querySelectorAll(`[data-table-id="${tableKey}"] table.data-table thead th`).length;
    const inner = document.createElement('div');
    inner.className = 'data-table-empty-inner';
    inner.textContent = Dashboard.t('main.emptyStateText');
    td.appendChild(inner);
    tr.appendChild(td);
    tbody.appendChild(tr);
}
function renderTable(tableKey, rows, build) {
    const tbody = getTbody(tableKey);
    tbody.innerHTML = '';
    if (!rows.length) { ensureEmptyState(tbody, tableKey); return; }
    const fragment = document.createDocumentFragment();
    rows.forEach((row) => fragment.appendChild(build(row)));
    tbody.appendChild(fragment);
}
function applyFilters() {
    const text = ($('filter-search-text')?.value || '').trim().toLowerCase();
    Object.entries(SEARCH).forEach(([key, columns]) => {
        getTbody(key).querySelectorAll('tr').forEach((tr) => {
            if (tr.querySelector('td.data-table-empty-cell')) return;
            if (!text) { tr.hidden = false; return; }
            const haystack = columns.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
            tr.hidden = !SearchSyntax.matches('contains', text, haystack);
        });
    });
}
function renderTabs() {
    document.querySelectorAll('[data-ln-tab]').forEach((btn) => {
        const on = btn.dataset.lnTab === state.tab;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
    });
    ['allies', 'requests', 'loans', 'payments'].forEach((name) => {
        $(`ln-pane-${name}`).hidden = state.tab !== name;
        $(`ln-count-${name}`).textContent = String(state[name].length);
    });
}
function renderAll() {
    renderSwitch();
    renderSettings();
    renderTabs();
    $('ln-new').disabled = !state.can.createAlly;
    $('ln-new').title = state.can.createAlly ? '' : noLeafTitle();
    renderTable(KEYS.allies, state.allies, buildAllyRow);
    renderTable(KEYS.requests, state.requests, buildRequestRow);
    renderTable(KEYS.loans, state.loans, buildLoanRow);
    renderTable(KEYS.payments, state.payments, buildPaymentRow);
    applyFilters();
}
Object.values(KEYS).forEach((key) => Dashboard.registerSaasTableHistory(key, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(key)));
async function reload(toastKey) {
    await load();
    renderAll();
    if (toastKey) Dashboard.showToast(t(toastKey), 'success');
}

// ---- crear y editar un aliado ----------------------------------------------------------------------------------------------------------------------
const FIELD_ERROR_IDS = { NAME: 'al-name', COST_PCT: 'al-cost', TERMS: 'al-terms', MAX_PESOS: 'al-max' };
function allyForm(ally) {
    const editing = !!ally;
    const lock = editing && ally.locked;
    const lim = state.limits;
    const dis = lock ? ' disabled' : '';
    const modal = makeModal(`<h3>${esc(t(editing ? 'admin.lnFormEdit' : 'admin.lnFormNew'))}</h3>
        ${lock ? `<p class="exp-note">${esc(t('admin.lnLockedNote'))}</p>` : ''}
        <label for="al-name">${esc(t('admin.lnF_name'))}</label>
        <input type="text" id="al-name" maxlength="${lim.name || 80}" autocomplete="off" value="${esc(editing ? ally.name : '')}">
        <label><input type="checkbox" id="al-example"${!editing || ally.isExample ? ' checked' : ''}> ${esc(t('admin.lnF_example'))}</label>
        <label for="al-cost">${esc(t('admin.lnF_cost'))}</label>
        <input type="text" id="al-cost" inputmode="decimal" autocomplete="off" maxlength="5" value="${esc(editing ? ally.costPct : 3)}"${dis}>
        <label for="al-terms">${esc(t('admin.lnF_terms'))}</label>
        <input type="text" id="al-terms" autocomplete="off" maxlength="24" value="${esc(editing ? ally.terms.join(', ') : '2, 4, 6')}"${dis}>
        <label for="al-max">${esc(t('admin.lnF_max'))}</label>
        <input type="text" id="al-max" inputmode="numeric" autocomplete="off" maxlength="7" value="${esc(editing ? ally.maxPesos : 8000)}"${dis}>
        <div id="al-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="al-cancel">${esc(t('admin.lnCancel'))}</button><button type="button" class="btn" id="al-save">${esc(t('admin.lnSave'))}</button></div>`);
    modal.$('#al-cancel').addEventListener('click', modal.close);
    modal.$('#al-name').focus();
    modal.$('#al-save').addEventListener('click', async () => {
        const errorEl = modal.$('#al-error');
        const body = { name: modal.$('#al-name').value, isExample: modal.$('#al-example').checked, costPct: modal.$('#al-cost').value.trim(), terms: modal.$('#al-terms').value, maxPesos: modal.$('#al-max').value.trim() };
        if (lock) { delete body.costPct; delete body.terms; delete body.maxPesos; }
        modal.$('#al-save').disabled = true;
        errorEl.hidden = true;
        try {
            await (editing ? call('PUT', `${API}/allies/${ally.id}`, body) : call('POST', `${API}/allies`, body));
            modal.close();
            await reload(editing ? 'admin.lnSaved' : 'admin.lnCreated');
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#al-save').disabled = false;
            const field = err.body && FIELD_ERROR_IDS[err.body.code] && modal.$(`#${FIELD_ERROR_IDS[err.body.code]}`);
            if (field) field.focus();
        }
    });
}
async function changeAllyStatus(id, next) {
    const ally = state.allies.find((a) => a.id === id);
    if (!ally) return;
    const key = ally.status === 'draft' ? 'Activate' : next === 'paused' ? 'Pause' : 'Reactivate';
    const ok = await confirmBox(t(`admin.ln${key}Title`, { name: ally.name }), t(`admin.ln${key}Text`), t(`admin.ln${key}Yes`));
    if (!ok) return;
    try {
        await call('POST', `${API}/allies/${id}/status`, { status: next });
        await reload(`admin.ln${key}Done`);
    } catch (err) { showError(explain(err)); }
}

// ---- lo que anota el equipo: revisar, aprobar, rechazar, depósito, pago, atraso -------------------------------------------------------------
async function send(id, action, extra, modal) {
    try {
        await call('POST', `${API}/requests/${id}/action`, { action, ...(extra || {}) });
        if (modal) modal.close();
        showError('');
        await reload(`admin.ln_done_${action}`);
        return true;
    } catch (err) {
        if (modal) { const el = modal.$('#ln-form-error'); el.textContent = explain(err); el.hidden = false; const btn = modal.$('#ln-form-yes'); if (btn) btn.disabled = false; } else showError(explain(err));
        return false;
    }
}
function formModal(title, bodyHtml, yesLabel, onYes) {
    const modal = makeModal(`<h3>${esc(title)}</h3>${bodyHtml}
        <div id="ln-form-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ln-form-no">${esc(t('admin.lnCancel'))}</button><button type="button" class="btn" id="ln-form-yes">${esc(yesLabel)}</button></div>`);
    modal.$('#ln-form-no').addEventListener('click', modal.close);
    modal.$('#ln-form-yes').addEventListener('click', () => { modal.$('#ln-form-yes').disabled = true; modal.$('#ln-form-error').hidden = true; onYes(modal); });
    return modal;
}
async function handleRequest(id, action) {
    const r = (['deposit', 'pay', 'late'].includes(action) ? state.loans : state.requests).find((x) => x.id === id);
    if (!r) return;
    showError('');
    const who = personText(r);
    if (action === 'reject') {
        const modal = formModal(t('admin.lnRejectTitle'), `<p class="exp-note">${esc(t('admin.lnRejectText', { name: who }))}</p>
            <label for="ln-reason">${esc(t('admin.lnReasonLabel'))}</label>
            <input type="text" id="ln-reason" maxlength="${state.limits.reason || 140}" autocomplete="off">`, t('admin.lnReject'), (m) => send(id, 'reject', { reason: m.$('#ln-reason').value }, m));
        modal.$('#ln-reason').focus();
        return;
    }
    if (action === 'deposit') {
        const modal = formModal(t('admin.lnDepositTitle'), `<p class="exp-note">${esc(t('admin.lnDepositText', { name: who, amount: money(r.amountPesos) }))}</p>
            <label for="ln-date">${esc(t('admin.lnDepositDate'))}</label>
            <input type="date" id="ln-date" value="${todayIso()}" max="${todayIso()}">`, t('admin.lnDeposit'), (m) => send(id, 'deposit', { date: m.$('#ln-date').value }, m));
        modal.$('#ln-date').focus();
        return;
    }
    if (action === 'pay') {
        const modal = formModal(t('admin.lnPayTitle'), `<p class="exp-note">${esc(t('admin.lnPayText', { name: who, left: money(r.remainingPesos) }))}</p>
            <label for="ln-amount">${esc(t('admin.lnPayAmount'))}</label>
            <input type="text" id="ln-amount" inputmode="numeric" autocomplete="off" value="${esc(r.nextPesos || r.remainingPesos)}">
            <label for="ln-date">${esc(t('admin.lnPayDate'))}</label>
            <input type="date" id="ln-date" value="${todayIso()}" max="${todayIso()}">`, t('admin.lnPay'), (m) => send(id, 'pay', { amount: m.$('#ln-amount').value, date: m.$('#ln-date').value }, m));
        modal.$('#ln-amount').focus();
        return;
    }
    const key = action === 'review' ? 'Review' : action === 'approve' ? 'Approve' : 'Late';
    const ok = await confirmBox(t(`admin.ln${key}Title`), t(`admin.ln${key}Text`, { name: who }), t(`admin.ln${key}Yes`));
    if (ok) await send(id, action);
}

function wire() {
    document.querySelector('.ss-tabs').addEventListener('click', (event) => {
        const btn = event.target.closest('[data-ln-tab]');
        if (!btn || btn.dataset.lnTab === state.tab) return;
        state.tab = btn.dataset.lnTab;
        renderTabs();
        window.dispatchEvent(new Event('resize')); // una tabla que estaba oculta al cargar necesita medirse al mostrarse
    });
    $('ln-switch-btn').addEventListener('click', toggleSwitch);
    $('ln-settings-form').addEventListener('submit', saveSettings);
    $('ln-new').addEventListener('click', () => allyForm(null));
    $('ln-history').addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(KEYS.allies)));
    document.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-ln-act]');
        if (!btn || btn.disabled) return;
        const id = Number(btn.dataset.lnId);
        const act = btn.dataset.lnAct;
        if (act === 'edit-ally') { const ally = state.allies.find((a) => a.id === id); if (ally) allyForm(ally); }
        else if (act === 'status-ally') changeAllyStatus(id, btn.dataset.lnNext);
        else handleRequest(id, act);
    });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-prestamos-aliados-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        const ok = await load();
        if (!ok) { renderAll(); return; }
        renderAll();
    } catch (err) {
        console.error('Préstamos con aliados failed to initialize:', err);
    }
})();
})();
