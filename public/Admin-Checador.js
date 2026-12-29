// ---------------------------------------------------------------------------
// «Checador» (UMBRAL › Servicios, lado SaaS; Daniel, 2026-12-22): SGN abre o cierra aquí el servicio «Checador» (RH › Checador de la Web, «Mi checador» y el servicio de Umbral y de la App) para TODOS (cerrado por omisión).
// Para ABRIRLO hace falta la llave de cifrado (CHECADOR_ENC_KEY) buena en el servidor: la ubicación y las notas de cada checada se guardan cifradas. Esta pantalla NUNCA muestra ni guarda la llave: solo dice si está lista.
// La pantalla solo muestra totales ANÓNIMOS de todo el sistema: SGN nunca ve qué negocio, qué persona, a qué hora ni dónde checó alguien.
// Dos interruptores: el del Checador del NEGOCIO (tabla::a0) y el del Checador PERSONAL de Umbral (tabla::a1; 2026-12-22), cada uno con su botón del árbol.
// Datos: GET /api/admin/checador, PUT /api/admin/checador/switch y PUT /api/admin/checador/personal-switch (server.js → endChecadorAdmin.js); historial en /api/admin/saas-table-changes/checador-saas.
// El botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/checador';
const TABLE_KEY = 'checador-saas';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['total', 'last30', 'places', 'shifts', 'requests'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { enabled: false, personalEnabled: false, remindersEnabled: false, teamEnabled: false, photoEnabled: false, keyReady: false, keyState: '', can: {}, total: {}, loaded: false };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ck-no">${esc(t('admin.chkAdmCancel'))}</button><button type="button" class="btn" id="ck-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#ck-yes').addEventListener('click', () => finish(true));
        modal.$('#ck-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#ck-no').focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.chkAdmErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.chkAdmErr_FORBIDDEN');
    const key = `admin.chkAdmErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.chkAdmErr_default') : text;
}
const showError = (message) => { const el = $('ck-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.enabled = !!out.enabled; state.personalEnabled = !!out.personalEnabled; state.remindersEnabled = !!out.remindersEnabled; state.teamEnabled = !!out.teamEnabled; state.photoEnabled = !!out.photoEnabled; state.keyReady = !!out.keyReady; state.keyState = out.keyState || ''; state.can = out.can || {}; state.total = out.total || {}; state.loaded = true;
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}

// ---- el interruptor global (cerrado por omisión) -------------------------------------------------------------------------------------------------
function renderSwitch() {
    const on = state.enabled;
    const badge = $('ck-switch-state');
    badge.textContent = t(on ? 'admin.chkAdmOpen' : 'admin.chkAdmClosed');
    badge.classList.toggle('on', on);
    const btn = $('ck-switch-btn');
    btn.textContent = t(on ? 'admin.chkAdmCloseBtn' : 'admin.chkAdmOpenBtn');
    btn.disabled = !state.can.toggle;
    btn.title = state.can.toggle ? '' : t('admin.chkAdmNoLeaf');
    $('ck-switch-locked').hidden = !!state.can.toggle;
}
function renderPersonalSwitch() {
    const on = state.personalEnabled;
    const badge = $('ck-pswitch-state');
    badge.textContent = t(on ? 'admin.chkAdmOpen' : 'admin.chkAdmClosed');
    badge.classList.toggle('on', on);
    const btn = $('ck-pswitch-btn');
    btn.textContent = t(on ? 'admin.chkAdmPersonalCloseBtn' : 'admin.chkAdmPersonalOpenBtn');
    btn.disabled = !state.can.togglePersonal;
    btn.title = state.can.togglePersonal ? '' : t('admin.chkAdmNoLeaf');
    $('ck-pswitch-locked').hidden = !!state.can.togglePersonal;
}
function renderRemindersSwitch() {
    const on = state.remindersEnabled;
    const badge = $('ck-rswitch-state');
    badge.textContent = t(on ? 'admin.chkAdmOpen' : 'admin.chkAdmClosed');
    badge.classList.toggle('on', on);
    const btn = $('ck-rswitch-btn');
    btn.textContent = t(on ? 'admin.chkAdmRemCloseBtn' : 'admin.chkAdmRemOpenBtn');
    btn.disabled = !state.can.toggleReminders;
    btn.title = state.can.toggleReminders ? '' : t('admin.chkAdmNoLeaf');
    $('ck-rswitch-locked').hidden = !!state.can.toggleReminders;
}
function renderTeamSwitch() {
    const on = state.teamEnabled;
    const badge = $('ck-tswitch-state');
    badge.textContent = t(on ? 'admin.chkAdmOpen' : 'admin.chkAdmClosed');
    badge.classList.toggle('on', on);
    const btn = $('ck-tswitch-btn');
    btn.textContent = t(on ? 'admin.chkAdmTeamCloseBtn' : 'admin.chkAdmTeamOpenBtn');
    btn.disabled = !state.can.toggleTeam;
    btn.title = state.can.toggleTeam ? '' : t('admin.chkAdmNoLeaf');
    $('ck-tswitch-locked').hidden = !!state.can.toggleTeam;
}
// La «Foto al checar» de los grupos (cerrada de fábrica): su propio botón del árbol (tabla::a4)
function renderPhotoSwitch() {
    const on = state.photoEnabled;
    const badge = $('ck-hswitch-state');
    badge.textContent = t(on ? 'admin.chkAdmOpen' : 'admin.chkAdmClosed');
    badge.classList.toggle('on', on);
    const btn = $('ck-hswitch-btn');
    btn.textContent = t(on ? 'admin.chkAdmPhotoCloseBtn' : 'admin.chkAdmPhotoOpenBtn');
    btn.disabled = !state.can.togglePhoto;
    btn.title = state.can.togglePhoto ? '' : t('admin.chkAdmNoLeaf');
    $('ck-hswitch-locked').hidden = !!state.can.togglePhoto;
}
function renderKey() {
    const badge = $('ck-key-state');
    badge.textContent = t(state.keyReady ? 'admin.chkAdmKeyOk' : state.keyState === 'bad' ? 'admin.chkAdmKeyBad' : 'admin.chkAdmKeyMissing');
    badge.classList.toggle('on', state.keyReady);
}
// ---- la tarjeta «Estado del Checador»: lo que está abierto, la llave y qué ve la gente en Umbral (solo lee el estado que ya trae el servidor; nunca la llave) ----
function renderStatus() {
    const list = $('ck-status-list');
    const row = (label, cls, glyph, word) => {
        const li = document.createElement('li');
        const name = document.createElement('span'); name.className = 'ck-status-lbl'; name.textContent = label;
        const pill = document.createElement('span'); pill.className = `lg-fin-state ${cls}`; pill.textContent = `${glyph} ${word}`;
        li.append(name, pill);
        return li;
    };
    const openOrClosed = (on) => row('', on ? 'ok' : 'mu', on ? '✓' : '○', t(on ? 'admin.chkAdmOpen' : 'admin.chkAdmClosed'));
    const withLabel = (key, li) => { li.firstChild.textContent = t(key); return li; };
    const umbralOn = state.personalEnabled || state.teamEnabled;
    const keyWord = state.keyReady ? t('admin.chkAdmKeyOk') : state.keyState === 'bad' ? t('admin.chkAdmStKeyBad') : t('admin.chkAdmStKeyMissing');
    list.replaceChildren(
        withLabel('admin.chkAdmStRowKey', row('', state.keyReady ? 'ok' : 'no', state.keyReady ? '✓' : '✗', keyWord)),
        withLabel('admin.chkAdmStRowBiz', openOrClosed(state.enabled)),
        withLabel('admin.chkAdmStRowPersonal', openOrClosed(state.personalEnabled)),
        withLabel('admin.chkAdmStRowRem', openOrClosed(state.remindersEnabled)),
        withLabel('admin.chkAdmStRowTeam', openOrClosed(state.teamEnabled)),
        withLabel('admin.chkAdmStRowPhoto', openOrClosed(state.photoEnabled)),
        withLabel('admin.chkAdmStRowUmbral', row('', umbralOn ? 'ok' : 'mu', umbralOn ? '✓' : '○', t(umbralOn ? 'admin.chkAdmStUmbralOn' : 'admin.chkAdmStUmbralSoon'))),
    );
    // el siguiente paso, en una sola frase
    let next;
    if (!state.keyReady) next = t(state.keyState === 'bad' ? 'admin.chkAdmStNextKeyBad' : 'admin.chkAdmStNextKeyMissing');
    else if (!umbralOn && !state.can.togglePersonal && !state.can.toggleTeam) next = t('admin.chkAdmStNextNoButton');
    else if (!umbralOn) next = t('admin.chkAdmStNextOpen');
    else next = t('admin.chkAdmStNextDone');
    const el = $('ck-status-next'); el.textContent = next;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.chkAdmConfirmOpenTitle' : 'admin.chkAdmConfirmCloseTitle'), t(opening ? 'admin.chkAdmConfirmOpenText' : 'admin.chkAdmConfirmCloseText'), t(opening ? 'admin.chkAdmOpenBtn' : 'admin.chkAdmCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/switch`, { enabled: opening });
        state.enabled = !!out.enabled;
        showError('');
        renderSwitch();
        Dashboard.showToast(t(state.enabled ? 'admin.chkAdmOpened' : 'admin.chkAdmClosedToast'), 'success');
        await load();
        renderAll();
    } catch (err) { showError(explain(err)); }
}

// El interruptor del Checador «MI EQUIPO» de Umbral (los grupos de checadas de una persona con su equipo): su propio botón del árbol (tabla::a2) y su propia confirmación
async function toggleTeamSwitch() {
    const opening = !state.teamEnabled;
    const ok = await confirmBox(t(opening ? 'admin.chkAdmTeamConfirmOpenTitle' : 'admin.chkAdmTeamConfirmCloseTitle'), t(opening ? 'admin.chkAdmTeamConfirmOpenText' : 'admin.chkAdmTeamConfirmCloseText'), t(opening ? 'admin.chkAdmTeamOpenBtn' : 'admin.chkAdmTeamCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/team-switch`, { enabled: opening });
        state.teamEnabled = !!out.teamEnabled;
        showError('');
        renderTeamSwitch();
        Dashboard.showToast(t(state.teamEnabled ? 'admin.chkAdmTeamOpened' : 'admin.chkAdmTeamClosedToast'), 'success');
        await load();
        renderAll();
    } catch (err) { showError(explain(err)); }
}

// La «Foto al checar»: su propio botón del árbol y su propia confirmación
async function togglePhotoSwitch() {
    const opening = !state.photoEnabled;
    const ok = await confirmBox(t(opening ? 'admin.chkAdmPhotoConfirmOpenTitle' : 'admin.chkAdmPhotoConfirmCloseTitle'), t(opening ? 'admin.chkAdmPhotoConfirmOpenText' : 'admin.chkAdmPhotoConfirmCloseText'), t(opening ? 'admin.chkAdmPhotoOpenBtn' : 'admin.chkAdmPhotoCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/photo-switch`, { enabled: opening });
        state.photoEnabled = !!out.photoEnabled;
        showError('');
        renderPhotoSwitch();
        Dashboard.showToast(t(state.photoEnabled ? 'admin.chkAdmPhotoOpened' : 'admin.chkAdmPhotoClosedToast'), 'success');
        await load();
        renderAll();
    } catch (err) { showError(explain(err)); }
}

// El interruptor del Checador PERSONAL de Umbral (el de cada persona para ella sola): su propio botón del árbol y su propia confirmación
async function togglePersonalSwitch() {
    const opening = !state.personalEnabled;
    const ok = await confirmBox(t(opening ? 'admin.chkAdmPersonalConfirmOpenTitle' : 'admin.chkAdmPersonalConfirmCloseTitle'), t(opening ? 'admin.chkAdmPersonalConfirmOpenText' : 'admin.chkAdmPersonalConfirmCloseText'), t(opening ? 'admin.chkAdmPersonalOpenBtn' : 'admin.chkAdmPersonalCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/personal-switch`, { enabled: opening });
        state.personalEnabled = !!out.personalEnabled;
        showError('');
        renderPersonalSwitch();
        Dashboard.showToast(t(state.personalEnabled ? 'admin.chkAdmPersonalOpened' : 'admin.chkAdmPersonalClosedToast'), 'success');
        await load();
        renderAll();
    } catch (err) { showError(explain(err)); }
}

// El interruptor general de los AVISOS DE OLVIDO del Checador personal (Umbral): su propio botón del árbol (tabla::a3) y su propia confirmación
async function toggleRemindersSwitch() {
    const opening = !state.remindersEnabled;
    const ok = await confirmBox(t(opening ? 'admin.chkAdmRemConfirmOpenTitle' : 'admin.chkAdmRemConfirmCloseTitle'), t(opening ? 'admin.chkAdmRemConfirmOpenText' : 'admin.chkAdmRemConfirmCloseText'), t(opening ? 'admin.chkAdmRemOpenBtn' : 'admin.chkAdmRemCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/reminders-switch`, { enabled: opening });
        state.remindersEnabled = !!out.remindersEnabled;
        showError('');
        renderRemindersSwitch();
        Dashboard.showToast(t(state.remindersEnabled ? 'admin.chkAdmRemOpened' : 'admin.chkAdmRemClosedToast'), 'success');
        await load();
        renderAll();
    } catch (err) { showError(explain(err)); }
}

// ---- la tabla (totales anónimos de todo el sistema) -----------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los totales valen para todos), la pantalla y el día de hoy.
function systemCells() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasChecador'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key], 'col-system'));
}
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
function buildRow() {
    const tr = document.createElement('tr');
    tr.dataset.recordId = 'totales';
    const n = state.total || {};
    tr.append(
        ...systemCells(),
        cell('total', n.punches), cell('last30', n.punches30), cell('places', n.places), cell('shifts', n.shifts), cell('requests', n.requests),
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
    if (!state.loaded) { ensureEmptyState(tbody); return; }
    tbody.appendChild(buildRow());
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
    renderStatus();
    renderSwitch();
    renderPersonalSwitch();
    renderRemindersSwitch();
    renderTeamSwitch();
    renderPhotoSwitch();
    renderKey();
    renderTable();
    applyFilters();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('ck-switch-btn').addEventListener('click', toggleSwitch);
    $('ck-pswitch-btn').addEventListener('click', togglePersonalSwitch);
    $('ck-rswitch-btn').addEventListener('click', toggleRemindersSwitch);
    $('ck-tswitch-btn').addEventListener('click', toggleTeamSwitch);
    $('ck-hswitch-btn').addEventListener('click', togglePhotoSwitch);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-checador-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderAll();
    } catch (err) {
        console.error('Checador (SaaS) failed to initialize:', err);
    }
})();
})();
