// ---------------------------------------------------------------------------
// «Mi biblioteca y Análisis» (UMBRAL › Servicios, lado SaaS; Daniel, 2026-12-24): SGN abre o cierra aquí cada parte para las personas y los negocios (todas CERRADAS de fábrica).
// Esta pantalla NO muestra personas ni archivos y SGN nunca guarda tarjetas ni mueve dinero. El precio, el plan y el mes de prueba se capturan en su «Cobro del servicio».
// Datos: GET /api/admin/biblioteca y PUT /api/admin/biblioteca/switch (endLibraryAdmin.js); historial en /api/admin/saas-table-changes/biblioteca-saas.
// Todo valor se pinta como TEXTO. El botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
(function () {
const API = '/api/admin/biblioteca';
const TABLE_KEY = 'biblioteca-saas';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['part', 'about', 'state'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const state = { parts: [], can: {}, loaded: false, busy: '' };

async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.status = res.status; err.body = out; throw err; }
    return out;
}
const explain = (err) => t(err.status === 429 ? 'admin.libErr_RATE_LIMIT' : err.status === 403 ? 'admin.libErr_FORBIDDEN' : 'admin.libErr_default');
const showError = (message) => { const el = $('lb-error'); el.textContent = message || ''; el.hidden = !message; };

// Una pregunta de «¿seguro?»; devuelve una promesa con true/false
function confirmBox(title, text, yesLabel) {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay exp-overlay';
        const panel = document.createElement('div');
        panel.className = 'modal-panel exp-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
        const h = document.createElement('h3'); h.textContent = title;
        const p = document.createElement('p'); p.className = 'exp-note'; p.textContent = text;
        const actions = document.createElement('div'); actions.className = 'admin-form-actions';
        const no = document.createElement('button'); no.type = 'button'; no.className = 'btn btn-secondary'; no.textContent = t('admin.libCancel'); no.setAttribute('data-help-key', 'lib_adm_cancel');
        const yes = document.createElement('button'); yes.type = 'button'; yes.className = 'btn'; yes.textContent = yesLabel; yes.setAttribute('data-help-key', 'lib_adm_confirm');
        actions.append(no, yes); panel.append(h, p, actions); overlay.appendChild(panel); document.body.appendChild(overlay);
        let done = false;
        const onKey = (event) => { if (event.key === 'Escape') finish(false); };
        function finish(value) { if (done) return; done = true; overlay.remove(); document.removeEventListener('keydown', onKey); resolve(value); }
        document.addEventListener('keydown', onKey);
        overlay.addEventListener('click', (event) => { if (event.target === overlay) finish(false); });
        yes.addEventListener('click', () => finish(true));
        no.addEventListener('click', () => finish(false));
        no.focus();
    });
}

async function load() {
    try {
        const out = await call('GET', API);
        state.parts = out.parts || []; state.can = out.can || {}; state.loaded = true;
        showError('');
    } catch (err) { showError(explain(err)); }
}

async function toggle(part) {
    const cur = state.parts.find((p) => p.key === part);
    if (!cur || state.busy || !state.can.toggle) return;
    const open = !cur.enabled;
    const name = t(`admin.libPart_${part}`);
    const note = open && part === 'outside' ? `${t('admin.libAskOpen', { name })} ${t('admin.libAskOutside')}` : t(open ? 'admin.libAskOpen' : 'admin.libAskClose', { name });
    if (!await confirmBox(name, note, t(open ? 'admin.libOpenBtn' : 'admin.libCloseBtn'))) return;
    state.busy = part; renderTable();
    try {
        const out = await call('PUT', `${API}/switch`, { part, enabled: open });
        state.parts = out.parts || state.parts;
        showError('');
        Dashboard.showToast(t('admin.libSaved'), 'success');
    } catch (err) { showError(explain(err)); }
    state.busy = ''; renderTable(); applyFilters();
}

function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN, la pantalla y el día de hoy
function systemCells() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasBiblioteca'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key], 'col-system'));
}
function actionsCell(part) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary';
    btn.textContent = t(part.enabled ? 'admin.libCloseBtn' : 'admin.libOpenBtn');
    btn.disabled = !state.can.toggle || !!state.busy;
    btn.title = state.can.toggle ? '' : t('admin.libNoLeaf');
    btn.setAttribute('data-help-key', 'lib_adm_switch');
    btn.addEventListener('click', () => toggle(part.key));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.append(btn, history);
    return td;
}
function getTbody() { return document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0]; }
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    if (!state.loaded) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.className = 'data-table-empty-cell';
        td.colSpan = document.querySelectorAll(`[data-table-id="${TABLE_KEY}"] table.data-table thead th`).length;
        const inner = document.createElement('div'); inner.className = 'data-table-empty-inner'; inner.textContent = Dashboard.t('main.emptyStateText');
        td.appendChild(inner); tr.appendChild(td); tbody.appendChild(tr);
        return;
    }
    state.parts.forEach((part) => {
        const tr = document.createElement('tr');
        tr.dataset.recordId = `lib-${part.key}`;
        tr.append(...systemCells(), cell('part', t(`admin.libPart_${part.key}`)), cell('about', t(`admin.libAbout_${part.key}`)), cell('state', t(part.enabled ? 'admin.libOpen' : 'admin.libClosed')), actionsCell(part));
        tbody.appendChild(tr);
    });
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
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-biblioteca-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
        $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
        document.addEventListener('dashboard:language-changed', () => { renderTable(); applyFilters(); });
        await load();
        renderTable();
        applyFilters();
    } catch (err) {
        console.error('Mi biblioteca (SaaS) failed to initialize:', err);
    }
})();
})();
