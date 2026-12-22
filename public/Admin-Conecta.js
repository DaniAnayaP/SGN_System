// ---------------------------------------------------------------------------
// «Conecta» en Umbral (grupo UMBRAL, lado SaaS; Mi cartera de servicios, Conecta pieza 1; Daniel, 2026-12-19): el chat entre una persona (App 2) y los negocios con los que trata. SGN abre o cierra aquí el servicio para
// TODAS las personas (apagado por omisión: cerrado, en «Servicios» de la App 2 sale «Próximamente»). Conecta no tiene topes. Los mensajes se guardan CIFRADOS con la llave CONNECT_ENC_KEY del servidor: sin ella no se puede
// ABRIR (el servidor contesta 409 y esta pantalla lo avisa de frente); cerrar siempre se puede. La pantalla solo muestra totales ANÓNIMOS por mes (conversaciones nuevas y mensajes): SGN nunca ve qué persona, qué negocio
// ni qué dijeron.
// Pieza 2 (2026-12-21): además, el TOPE de comunicados por mes y por negocio (PUT /api/admin/connect/ann-cap; sin cifra de fábrica: lo define SGN) y la columna «Comunicados» del total por mes.
// Datos: GET /api/admin/connect y PUT /api/admin/connect/switch (server.js → endConnectAdmin.js); historial en /api/admin/saas-table-changes/conecta-mi-cartera.
// Lote 3 (2026-12-22): además, la tabla de REPORTES de «Bloquear y reportar» (GET /api/admin/connect/reports; PUT .../reports/:id para marcar atendido): fecha, negocio, motivo y la nota; NUNCA quién reportó. Historial en /api/admin/saas-table-changes/conecta-reportes.
// Cada botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/connect';
const TABLE_KEY = 'conecta-mi-cartera';
const REPORTS_KEY = 'conecta-reportes';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['month', 'threads', 'messages', 'announcements'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const state = { enabled: false, peopleEnabled: false, annCap: null, keyReady: true, keyState: 'ok', can: {}, total: {}, months: [], loaded: false, reports: [], repCounts: { total: 0, open: 0 }, repLoaded: false };
const REP_SEARCH = ['date', 'business', 'reason', 'note', 'status'];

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="lr-no">${esc(t('admin.connectCancel'))}</button><button type="button" class="btn" id="lr-yes">${esc(yesLabel)}</button></div>`);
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
// Un error del servidor con su explicación en el idioma de la pantalla (nunca el texto crudo del servidor).
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.connectErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.connectErr_FORBIDDEN');
    const key = `admin.connectErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.connectErr_default') : text;
}
const showError = (message) => { const el = $('lr-error'); el.textContent = message || ''; el.hidden = !message; };
const noLeafTitle = () => t('admin.connectNoLeaf');

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.enabled = !!out.enabled; state.peopleEnabled = !!out.peopleEnabled; state.annCap = out.annCap || null; state.keyReady = out.keyReady !== false; state.keyState = out.keyState || (state.keyReady ? 'ok' : 'missing');
        state.can = out.can || {}; state.total = out.total || {}; state.months = out.months || []; state.loaded = true;
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    try { // los reportes: si algo falla aquí no se cae el resto de la pantalla
        const rep = await call('GET', `${API}/reports`);
        state.reports = rep.reports || []; state.repCounts = rep.counts || { total: 0, open: 0 }; state.repLoaded = true;
        if (rep.can) state.can.handle = !!rep.can.handle;
    } catch (err) { state.repLoaded = false; }
    return true;
}

// ---- el aviso de la llave de cifrado: sin ella Conecta no se puede abrir ---------------------------------------------------------------------------
function renderKey() {
    const box = $('lr-key');
    if (!state.loaded || state.keyReady) { box.textContent = ''; box.hidden = true; return; }
    const base = t(state.keyState === 'bad' ? 'admin.connectKeyBad' : 'admin.connectKeyMissing');
    box.textContent = state.enabled ? `${base} ${t('admin.connectKeyOpenNote')}` : base;
    box.hidden = false;
}

// ---- el interruptor global (apagado por omisión) ------------------------------------------------------------------------------------------------
function renderSwitch() {
    const on = state.enabled;
    const badge = $('lr-switch-state');
    badge.textContent = t(on ? 'admin.connectOpen' : 'admin.connectClosed');
    badge.classList.toggle('on', on);
    const btn = $('lr-switch-btn');
    btn.textContent = t(on ? 'admin.connectCloseBtn' : 'admin.connectOpenBtn');
    // abrir sin la llave de cifrado no se puede (el servidor también lo rechaza con 409); cerrar siempre se puede
    const keyBlocks = !on && state.loaded && !state.keyReady;
    btn.disabled = !state.can.toggle || keyBlocks;
    btn.title = !state.can.toggle ? noLeafTitle() : (keyBlocks ? t(state.keyState === 'bad' ? 'admin.connectKeyBad' : 'admin.connectKeyMissing') : '');
    $('lr-switch-locked').hidden = !!state.can.toggle;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.connectConfirmOpenTitle' : 'admin.connectConfirmCloseTitle'), t(opening ? 'admin.connectConfirmOpenText' : 'admin.connectConfirmCloseText'), t(opening ? 'admin.connectOpenBtn' : 'admin.connectCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/switch`, { enabled: opening });
        state.enabled = !!out.enabled;
        showError('');
        renderAll();
        Dashboard.showToast(t(state.enabled ? 'admin.connectOpened' : 'admin.connectClosedToast'), 'success');
    } catch (err) {
        showError(explain(err));
        // si la llave faltaba, que la pantalla vuelva a preguntar el estado real al servidor
        if (err.status === 409) { await load(); showError(explain(err)); renderAll(); }
    }
}

// ---- el interruptor del chat entre personas (lote 4; aparte del de Conecta, apagado por omisión; usa la misma hoja de abrir o cerrar) --------------------------------
function renderPeople() {
    const on = state.peopleEnabled;
    const badge = $('lr-people-state');
    badge.textContent = t(on ? 'admin.connectOpen' : 'admin.connectClosed');
    badge.classList.toggle('on', on);
    const btn = $('lr-people-btn');
    btn.textContent = t(on ? 'admin.connectPeopleCloseBtn' : 'admin.connectPeopleOpenBtn');
    const blocks = !on && state.loaded && !state.keyReady; // abrir sin la llave de cifrado no se puede (el servidor también lo rechaza con 409)
    btn.disabled = !state.can.toggle || blocks;
    btn.title = !state.can.toggle ? noLeafTitle() : (blocks ? t(state.keyState === 'bad' ? 'admin.connectKeyBad' : 'admin.connectKeyMissing') : '');
    $('lr-people-locked').hidden = !!state.can.toggle;
}
async function togglePeople() {
    const opening = !state.peopleEnabled;
    const ok = await confirmBox(t(opening ? 'admin.connectPeopleConfirmOpenTitle' : 'admin.connectPeopleConfirmCloseTitle'), t(opening ? 'admin.connectPeopleConfirmOpenText' : 'admin.connectPeopleConfirmCloseText'), t(opening ? 'admin.connectPeopleOpenBtn' : 'admin.connectPeopleCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/people-switch`, { enabled: opening });
        state.peopleEnabled = !!out.peopleEnabled;
        showError('');
        renderAll();
        Dashboard.showToast(t(state.peopleEnabled ? 'admin.connectPeopleOpened' : 'admin.connectPeopleClosedToast'), 'success');
    } catch (err) {
        showError(explain(err));
        if (err.status === 409) { await load(); showError(explain(err)); renderAll(); }
    }
}

// ---- el total y la tabla (totales anónimos por mes) ----------------------------------------------------------------------------------------------
function renderTotals() {
    const total = state.total || {};
    $('lr-totals').textContent = state.loaded ? t('admin.connectTotals3', { threads: total.threads || 0, messages: total.messages || 0, announcements: total.announcements || 0 }) : '';
}
// ---- el tope de comunicados por mes (sin cifra de fábrica) -------------------------------------------------------------------------------------------
function renderCap() {
    $('lr-cap-state').textContent = !state.loaded ? '' : (state.annCap ? t('admin.connectCapN', { n: state.annCap }) : t('admin.connectCapNone'));
    $('lr-cap-state').classList.toggle('on', !!state.annCap);
    const btn = $('lr-cap-btn');
    btn.disabled = !state.can.cap || !state.loaded;
    btn.title = !state.can.cap ? noLeafTitle() : '';
    $('lr-cap-locked').hidden = !!state.can.cap || !state.loaded;
}
function editCap() {
    const modal = makeModal(`<h3>${esc(t('admin.connectCapModalTitle'))}</h3>
        <label class="exp-note" for="lr-cap-input">${esc(t('admin.connectCapLabel'))}</label>
        <input type="number" id="lr-cap-input" min="1" max="1000" step="1" inputmode="numeric" value="${state.annCap ? esc(state.annCap) : ''}" style="width:100%">
        <p class="admin-hint">${esc(t('admin.connectCapHint'))}</p>
        <p class="admin-error" id="lr-cap-error" role="alert" hidden></p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="lr-cap-cancel">${esc(t('admin.connectCancel'))}</button><button type="button" class="btn" id="lr-cap-save">${esc(t('admin.connectCapSave'))}</button></div>`);
    modal.$('#lr-cap-cancel').addEventListener('click', modal.close);
    modal.$('#lr-cap-input').focus();
    modal.$('#lr-cap-save').addEventListener('click', async () => {
        const raw = modal.$('#lr-cap-input').value.trim();
        try {
            const out = await call('PUT', `${API}/ann-cap`, { cap: raw === '' ? null : raw });
            state.annCap = out.annCap || null;
            modal.close();
            showError('');
            renderCap();
            Dashboard.showToast(t('admin.connectCapSaved'), 'success');
        } catch (err) {
            const box = modal.$('#lr-cap-error'); box.textContent = explain(err); box.hidden = false;
        }
    });
}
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
    return systemCellsOf(m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date(NaN));
}
function systemCellsOf(d) {
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasConnect'), colSysCentroCostos: '',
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
    // el historial de esta pantalla es el de TODA la tabla (el interruptor), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.month);
    tr.append(
        ...systemCells(r.month),
        cell('month', monthText(r.month)), cell('threads', r.threads), cell('messages', r.messages), cell('announcements', r.announcements || 0),
        actionsCell(),
    );
    return tr;
}
function getTbody(key) { return document.querySelector(`[data-table-id="${key || TABLE_KEY}"] table.data-table`).tBodies[0]; }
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
    [[TABLE_KEY, SEARCH_COLUMNS], [REPORTS_KEY, REP_SEARCH]].forEach(([key, cols]) => {
        getTbody(key).querySelectorAll('tr').forEach((tr) => {
            if (tr.querySelector('td.data-table-empty-cell')) return;
            if (!text) { tr.hidden = false; return; }
            const haystack = cols.map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
            tr.hidden = !SearchSyntax.matches('contains', text, haystack);
        });
    });
}
// ---- los reportes de «Bloquear y reportar» (sin quién los mandó) ----
const REASONS = ['spam', 'unknown', 'inappropriate', 'other'];
const reasonText = (r) => (REASONS.includes(r) ? t(`admin.connectRepReason_${r}`) : String(r || ''));
const stamp = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? null : d; };
const repSystemCells = (iso) => systemCellsOf(stamp(iso) || new Date(NaN));
function repActionsCell(r) {
    const td = document.createElement('td');
    td.dataset.col = 'actions'; td.className = 'admin-table-actions';
    const mark = document.createElement('button');
    mark.type = 'button'; mark.className = 'admin-icon-btn';
    mark.setAttribute('data-help-key', 'connect_rep_mark');
    const label = t(r.handled ? 'admin.connectRepUnmark' : 'admin.connectRepMark');
    mark.setAttribute('aria-label', label); mark.title = state.can.handle ? label : noLeafTitle();
    mark.innerHTML = `<i class="bx ${r.handled ? 'bx-undo' : 'bx-check-circle'}" aria-hidden="true"></i>`;
    mark.disabled = !state.can.handle;
    mark.addEventListener('click', () => toggleHandled(r));
    const history = document.createElement('button');
    history.type = 'button'; history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory'); history.setAttribute('aria-label', t('main.solHistory')); history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(REPORTS_KEY, String(r.id))));
    td.append(mark, history);
    return td;
}
function buildRepRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    tr.append(
        ...repSystemCells(r.at),
        cell('date', stamp(r.at) ? stamp(r.at).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) : r.at),
        cell('business', r.businessName), cell('reason', reasonText(r.reason)), cell('note', r.note),
        cell('status', t(r.handled ? 'admin.connectRepHandled' : 'admin.connectRepPending')),
        repActionsCell(r),
    );
    return tr;
}
function renderReports() {
    const tbody = getTbody(REPORTS_KEY);
    tbody.innerHTML = '';
    $('lr-rep-sum').textContent = state.repLoaded ? t('admin.connectRepSum', { open: state.repCounts.open || 0, total: state.repCounts.total || 0 }) : '';
    if (!state.reports.length) {
        const tr = document.createElement('tr'); const td = document.createElement('td');
        td.className = 'data-table-empty-cell'; td.colSpan = document.querySelectorAll(`[data-table-id="${REPORTS_KEY}"] table.data-table thead th`).length;
        const inner = document.createElement('div'); inner.className = 'data-table-empty-inner'; inner.textContent = Dashboard.t('main.emptyStateText');
        td.appendChild(inner); tr.appendChild(td); tbody.appendChild(tr);
        return;
    }
    const fragment = document.createDocumentFragment();
    state.reports.forEach((r) => fragment.appendChild(buildRepRow(r)));
    tbody.appendChild(fragment);
}
async function toggleHandled(r) {
    if (!state.can.handle) return;
    try {
        const out = await call('PUT', `${API}/reports/${r.id}`, { handled: !r.handled });
        const i = state.reports.findIndex((x) => x.id === r.id);
        if (i >= 0 && out.report) state.reports[i] = out.report;
        state.repCounts = out.counts || state.repCounts;
        showError('');
        renderReports(); applyFilters();
        Dashboard.showToast(t('admin.connectRepSaved'), 'success');
    } catch (err) { showError(explain(err)); }
}
function renderAll() {
    renderKey();
    renderSwitch();
    renderPeople();
    renderCap();
    renderTotals();
    renderTable();
    renderReports();
    applyFilters();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));
Dashboard.registerSaasTableHistory(REPORTS_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(REPORTS_KEY));

function wire() {
    $('lr-switch-btn').addEventListener('click', toggleSwitch);
    $('lr-people-btn').addEventListener('click', togglePeople);
    $('lr-cap-btn').addEventListener('click', editCap);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-conecta-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderAll();
    } catch (err) {
        console.error('Connect in Umbral failed to initialize:', err);
    }
})();
})();
