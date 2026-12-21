// ---------------------------------------------------------------------------
// Configuración SaaS › Plataforma › «Actualizaciones del sistema» (Daniel, 2026-12-20): la BITÁCORA de cada cambio que se pone en producción. El equipo de SGN anota aquí qué cambió, para qué sirve (beneficios y ventajas),
// dónde se nota (Web / App 1 / App 2), quién lo autorizó y cuándo, y quién lo ve: SGN siempre; las personas de la App 2 (versión corta, Cuenta › Actualizaciones) solo si SGN marca la casilla de esa entrada;
// los administradores de los clientes, solo si SGN la marca (la casilla guarda la decisión; su pantalla todavía no existe).
// Estados: Por autorizar → En producción → Revertido. Una entrada NUNCA se borra: si se quita del sistema, queda «Revertido». Es una bitácora interna: NO es una firma electrónica ni un documento legal («Autorizó» es texto libre, por omisión «Dirección»).
// Las fechas se guardan en UTC y aquí se ven en la hora de este aparato. Español obligatorio; inglés opcional (vacío = se muestra el español).
// Datos: GET /api/admin/system-updates, GET …/:id, POST/PUT …, POST …/:id/status, POST …/:id/visibility (server.js → endUpdatesAdmin.js); historial en /api/admin/saas-table-changes/actualizaciones-sistema.
// Cada botón sin su hoja del árbol (saas-updates) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/system-updates';
const TABLE_KEY = 'actualizaciones-sistema';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['authorizedAt', 'authorizedBy', 'change', 'scopes', 'status'];
const SCOPES = ['web', 'app1', 'app2'];
const STATUSES = ['pending', 'live', 'reverted'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = { loaded: false, can: {}, rows: [], counts: {}, limits: {}, defaultAuthorizer: '', status: '', scope: '', selectedId: 0, form: null, saving: false };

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
// Una ventana con un texto y dos botones; devuelve una promesa con true (sí) o false (cancela).
function confirmDialog({ title, text, yesLabel, danger }) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="upd-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="upd-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#upd-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#upd-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#upd-dlg-no').focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.fesErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.fesErr_FORBIDDEN');
    const key = `admin.updErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
const showError = (message) => { const el = $('upd-error'); el.textContent = message || ''; el.hidden = !message; };
const showFormError = (message) => { const el = $('upd-form-error'); if (!el) return; el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const asDate = (iso) => { const d = new Date(iso || ''); return Number.isNaN(d.getTime()) ? null : d; };
const fmtDate = (iso) => { const d = asDate(iso); return d ? d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
const fmtTime = (iso) => { const d = asDate(iso); return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : ''; };
const fmtDateTime = (iso) => (asDate(iso) ? `${fmtDate(iso)} · ${fmtTime(iso)}` : '');
// «AAAA-MM-DDTHH:mm» en la hora de este aparato (lo que pide un campo datetime-local) y de vuelta a UTC
const toLocalInput = (iso) => { const d = asDate(iso); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` : ''; };
const fromLocalInput = (value) => { if (!value) return ''; const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d.toISOString().replace(/\.\d{3}Z$/, 'Z'); };
// Lo escrito en el idioma de la pantalla; si falta el inglés, el español
const pick = (pair) => (isEn() && pair.en ? pair.en : pair.es);
const titleOf = (r) => pick(r.titles);
const benefitsOf = (r) => (isEn() && r.benefits.en.length ? r.benefits.en : r.benefits.es);
const statusText = (s) => t(`admin.updStatus_${s}`);
const scopesText = (r) => r.scopes.map((s) => t(`admin.updScope_${s}`)).join(', ');
const shortTitle = (r) => { const s = titleOf(r); return s.length > 50 ? `${s.slice(0, 47)}…` : s; };

// ---- los conteos y los filtros -------------------------------------------------------------------------------------------------------------------------
function renderCounts() {
    const c = state.counts || {};
    $('upd-count-live').textContent = fmtNumber(c.live);
    $('upd-count-pending').textContent = fmtNumber(c.pending);
    $('upd-count-reverted').textContent = fmtNumber(c.reverted);
    $('upd-count-users').textContent = fmtNumber(c.users);
}
function renderFilterOptions() {
    const st = $('upd-filter-status');
    const sc = $('upd-filter-scope');
    st.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...STATUSES.map((s) => `<option value="${s}">${esc(statusText(s))}</option>`)].join('');
    sc.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...SCOPES.map((s) => `<option value="${s}">${esc(t(`admin.updScope_${s}`))}</option>`)].join('');
    st.value = state.status;
    sc.value = state.scope;
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y el momento en que se guardó la entrada.
function systemCells(iso) {
    const d = asDate(iso);
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const values = d ? (() => {
        const start = new Date(d.getFullYear(), 0, 1);
        const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
        return {
            colSysEmpresa: 'SGN', colSysArea: t('menu.saasConfig'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasUpdates'), colSysCentroCostos: '',
            colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
            colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
        };
    })() : {};
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key] || '', 'col-system'));
}
// Un botón de la columna Acciones. Bloqueado (no oculto) si falta su hoja del árbol; su título dice cuál es el caso.
function iconButton(icon, labelKey, helpKey, locked, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey);
    const label = locked ? `${t(labelKey)} · ${t('admin.fesNoLeaf')}` : t(labelKey);
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.disabled = !!locked;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    if (!locked) btn.addEventListener('click', (event) => { event.stopPropagation(); onClick(); });
    return btn;
}
// Lo que se puede hacer con una entrada según su estado: [icono, texto, ayuda, acción]
function stepOf(row) {
    if (row.status === 'live') return { icon: 'bx-undo', label: 'admin.updActRevert', help: 'upd_revert', run: () => doRevert(row) };
    return { icon: row.status === 'reverted' ? 'bx-refresh' : 'bx-check-shield', label: row.status === 'reverted' ? 'admin.updActRestore' : 'admin.updActAuthorize', help: row.status === 'reverted' ? 'upd_restore' : 'upd_authorize', run: () => doAuthorize(row) };
}
function actionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    td.appendChild(iconButton('bx-edit', 'admin.updActEdit', 'upd_edit', !state.can.edit, () => openEditor(row.id)));
    const step = stepOf(row);
    td.appendChild(iconButton(step.icon, step.label, step.help, !state.can.authorize, step.run));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada entrada anotada, autorizada, puesta en producción o revertida), no el de una fila
    history.addEventListener('click', (event) => { event.stopPropagation(); Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)); });
    td.appendChild(history);
    return td;
}
function statusCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'status';
    td.innerHTML = `<span class="upd-pill upd-pill-${esc(row.status)}">${esc(statusText(row.status))}</span>`;
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    tr.className = 'upd-row';
    if (r.id === state.selectedId) tr.classList.add('upd-sel');
    tr.append(...systemCells(r.updatedAt || r.createdAt || ''), cell('authorizedAt', fmtDateTime(r.authorizedAt)), cell('authorizedBy', r.authorizedBy), cell('change', titleOf(r)), cell('scopes', scopesText(r)), statusCell(r), actionsCell(r));
    tr.addEventListener('click', () => selectRow(r.id));
    return tr;
}
const getTbody = () => document.querySelector(`[data-table-id="${TABLE_KEY}"] table.data-table`).tBodies[0];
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
const visibleRows = () => state.rows.filter((r) => (!state.status || r.status === state.status) && (!state.scope || r.scopes.includes(state.scope)));
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const rows = visibleRows();
    if (!rows.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    rows.forEach((row) => fragment.appendChild(buildRow(row)));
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

// ---- el detalle de la fila elegida ---------------------------------------------------------------------------------------------------------------------
function selectRow(id) {
    state.selectedId = id;
    getTbody().querySelectorAll('tr.upd-row').forEach((tr) => tr.classList.toggle('upd-sel', tr.dataset.recordId === String(id)));
    renderDetail();
}
function whoBox(row) {
    const locked = !state.can.authorize;
    const note = locked ? ` title="${esc(t('admin.fesNoLeaf'))}"` : '';
    const box = (key, labelKey, hintKey, on) => `<label class="upd-who${locked ? ' upd-who-off' : ''}"${note}><input type="checkbox" data-vis="${key}" ${on ? 'checked' : ''} ${locked ? 'disabled' : ''}><span><strong>${esc(t(labelKey))}</strong>${hintKey ? `<small>${esc(t(hintKey))}</small>` : ''}</span></label>`;
    return `<div class="upd-who-list" data-help-key="upd_who">
            <label class="upd-who upd-who-off"><input type="checkbox" checked disabled><span><strong>${esc(t('admin.updWhoSgn'))}</strong></span></label>
            ${box('users', 'admin.updWhoUsers', row.status === 'live' ? '' : 'admin.updWhoPendingHint', row.visibleUsers)}
            ${box('clients', 'admin.updWhoClients', 'admin.updWhoClientsHint', row.visibleClients)}
        </div>`;
}
function renderDetail() {
    const box = $('upd-detail');
    const row = state.rows.find((r) => r.id === state.selectedId);
    if (!row) { box.hidden = true; box.innerHTML = ''; return; }
    const benefits = benefitsOf(row);
    const authLine = row.authorizedAt ? t('admin.updAuthLine', { date: fmtDateTime(row.authorizedAt), by: row.authorizedBy || state.defaultAuthorizer }) : t('admin.updNotAuthorized');
    let liveLine = t('admin.updNotLive');
    if (row.status === 'live') liveLine = t('admin.updLiveLine', { date: fmtDateTime(row.liveAt), where: scopesText(row) });
    else if (row.status === 'reverted') liveLine = t('admin.updRevertedLine', { date: fmtDateTime(row.revertedAt), where: scopesText(row) });
    const step = stepOf(row);
    const lockedStep = !state.can.authorize;
    box.innerHTML = `<div class="upd-dh"><h3>${esc(titleOf(row))}</h3><span class="upd-pill upd-pill-${esc(row.status)}">${esc(statusText(row.status))}</span>
            <span class="upd-dh-btns"><button type="button" class="btn btn-secondary" id="upd-d-edit" data-help-key="upd_edit"${state.can.edit ? '' : ` disabled title="${esc(t('admin.fesNoLeaf'))}"`}><i class="bx bx-edit" aria-hidden="true"></i> ${esc(t('admin.updActEdit'))}</button>
            <button type="button" class="btn" id="upd-d-step" data-help-key="${esc(step.help)}"${lockedStep ? ` disabled title="${esc(t('admin.fesNoLeaf'))}"` : ''}><i class="bx ${esc(step.icon)}" aria-hidden="true"></i> ${esc(t(step.label))}</button></span></div>
        <div class="upd-grid">
            <div><small>${esc(t('admin.updDetailWhat'))}</small><p>${esc(pick(row.what))}</p></div>
            <div><small>${esc(t('admin.updDetailBenefits'))}</small>${benefits.length ? `<ul>${benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : `<p class="admin-hint">${esc(t('admin.updNoBenefits'))}</p>`}</div>
            <div><small>${esc(t('admin.updDetailAuth'))}</small><p>${esc(authLine)}</p></div>
            <div><small>${esc(t('admin.updDetailLive'))}</small><p>${esc(liveLine)}</p></div>
            <div class="upd-grid-who"><small>${esc(t('admin.updDetailWho'))}</small>${whoBox(row)}</div>
        </div>`;
    box.hidden = false;
    $('upd-d-edit').addEventListener('click', () => openEditor(row.id));
    $('upd-d-step').addEventListener('click', step.run);
    box.querySelectorAll('input[data-vis]').forEach((input) => input.addEventListener('change', () => doVisibility(row, input)));
}
async function doVisibility(row, input) {
    const body = input.dataset.vis === 'users' ? { visibleUsers: input.checked } : { visibleClients: input.checked };
    try { await call('POST', `${API}/${row.id}/visibility`, body); await afterChange('admin.updDone_vis'); } catch (err) { await failed(err); }
}

// ---- las acciones de la lista --------------------------------------------------------------------------------------------------------------------------
async function afterChange(doneKey) {
    showError('');
    await load();
    renderAll();
    if (doneKey) Dashboard.showToast(t(doneKey), 'success');
}
async function failed(err) {
    showError(explain(err));
    if (await load()) renderAll(); // la fila pudo cambiar (otra persona de SGN la movió): se vuelve a leer la lista
}
// «Autorizar y poner en producción» (o volver a ponerla): pide quién autorizó, cuándo y quién la ve; las horas arrancan en «ahora» (se pueden corregir)
function authorizeDialog(row) {
    return new Promise((resolve) => {
        const nowLocal = toLocalInput(new Date().toISOString());
        const maxBy = (state.limits && state.limits.nameMax) || 60;
        const restoring = row.status === 'reverted';
        const modal = makeModal(`<h3>${esc(t(restoring ? 'admin.updDlgRestoreTitle' : 'admin.updDlgAuthTitle', { name: shortTitle(row) }))}</h3>
            <p class="exp-note">${esc(t('admin.updDlgAuthText'))}</p>
            <p class="admin-error" id="upd-dlg-error" role="alert" hidden></p>
            <div class="admin-field"><label for="upd-dlg-by">${esc(t('admin.updLabelBy'))}</label><input type="text" id="upd-dlg-by" maxlength="${maxBy}" autocomplete="off" value="${esc(row.authorizedBy || state.defaultAuthorizer)}"></div>
            <div class="upd-dlg-dates">
                <div class="admin-field"><label for="upd-dlg-auth">${esc(t('admin.updLabelAuthAt'))}</label><input type="datetime-local" id="upd-dlg-auth" value="${esc(toLocalInput(row.authorizedAt) || nowLocal)}"></div>
                <div class="admin-field"><label for="upd-dlg-live">${esc(t('admin.updLabelLiveAt'))}</label><input type="datetime-local" id="upd-dlg-live" value="${esc(nowLocal)}"></div>
            </div>
            <p class="admin-hint">${esc(t('admin.updDlgAuthTz'))}</p>
            <fieldset class="upd-dlg-who"><legend>${esc(t('admin.updDetailWho'))}</legend>
                <label class="upd-who upd-who-off"><input type="checkbox" checked disabled><span><strong>${esc(t('admin.updWhoSgn'))}</strong></span></label>
                <label class="upd-who"><input type="checkbox" id="upd-dlg-users" ${restoring ? (row.visibleUsers ? 'checked' : '') : (row.scopes.includes('app2') ? 'checked' : '')}><span><strong>${esc(t('admin.updWhoUsers'))}</strong></span></label>
                <label class="upd-who"><input type="checkbox" id="upd-dlg-clients" ${row.visibleClients ? 'checked' : ''}><span><strong>${esc(t('admin.updWhoClients'))}</strong><small>${esc(t('admin.updWhoClientsHint'))}</small></span></label>
            </fieldset>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="upd-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn" id="upd-dlg-yes">${esc(t('admin.updDlgAuthYes'))}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#upd-dlg-no').addEventListener('click', () => finish(false));
        modal.$('#upd-dlg-yes').addEventListener('click', async () => {
            const authorizedAt = fromLocalInput(modal.$('#upd-dlg-auth').value);
            const liveAt = fromLocalInput(modal.$('#upd-dlg-live').value);
            const err = modal.$('#upd-dlg-error');
            if (authorizedAt === null || liveAt === null || !authorizedAt || !liveAt) { err.textContent = t('admin.updErr_DATE'); err.hidden = false; return; }
            const yes = modal.$('#upd-dlg-yes');
            yes.disabled = true;
            try {
                await call('POST', `${API}/${row.id}/status`, { status: 'live', authorizedBy: modal.$('#upd-dlg-by').value, authorizedAt, liveAt, visibleUsers: modal.$('#upd-dlg-users').checked, visibleClients: modal.$('#upd-dlg-clients').checked });
                finish(true);
            } catch (e) {
                yes.disabled = false;
                err.textContent = explain(e);
                err.hidden = false;
            }
        });
        modal.$('#upd-dlg-by').focus();
    });
}
async function doAuthorize(row) {
    if (await authorizeDialog(row)) { state.selectedId = row.id; await afterChange('admin.updDone_live'); }
}
async function doRevert(row) {
    const ok = await confirmDialog({ title: t('admin.updDlgRevertTitle', { name: shortTitle(row) }), text: t('admin.updDlgRevertText'), yesLabel: t('admin.updDlgRevertYes'), danger: true });
    if (!ok) return;
    try { await call('POST', `${API}/${row.id}/status`, { status: 'reverted' }); state.selectedId = row.id; await afterChange('admin.updDone_reverted'); } catch (err) { await failed(err); }
}

// ---- el editor -----------------------------------------------------------------------------------------------------------------------------------------
const lim = (key, fallback) => (state.limits && state.limits[key]) || fallback;
function newForm() {
    return { id: 0, status: 'pending', titles: { es: '', en: '' }, what: { es: '', en: '' }, benefits: { es: '', en: '' }, scopes: [], authorizedBy: '', authorizedAt: '', liveAt: '', orig: null };
}
function formFrom(u) {
    return {
        id: u.id, status: u.status, titles: { es: u.titles.es || '', en: u.titles.en || '' }, what: { es: u.what.es || '', en: u.what.en || '' },
        benefits: { es: u.benefits.es.join('\n'), en: u.benefits.en.join('\n') }, scopes: u.scopes.slice(), authorizedBy: u.authorizedBy || '', authorizedAt: toLocalInput(u.authorizedAt), liveAt: toLocalInput(u.liveAt),
        orig: { authorizedBy: u.authorizedBy || '', authorizedAt: toLocalInput(u.authorizedAt), liveAt: toLocalInput(u.liveAt) }, // para mandar solo lo que SÍ cambió (los campos de hora no llevan segundos)
    };
}
const lines = (text) => String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
function scopeChecks(form) {
    return `<div class="upd-scopes" role="group" aria-label="${esc(t('admin.updSecWhere'))}">${SCOPES.map((s) => `<label class="upd-who"><input type="checkbox" data-scope="${s}" ${form.scopes.includes(s) ? 'checked' : ''}><span><strong>${esc(t(`admin.updScope_${s}`))}</strong></span></label>`).join('')}</div>`;
}
function authFields(form) {
    if (form.status === 'pending') return '';
    const locked = !state.can.authorize;
    const off = locked ? ` disabled title="${esc(t('admin.fesNoLeaf'))}"` : '';
    return `<section class="fe-sec" data-help-key="upd_auth_fields"><h4>${esc(t('admin.updSecAuth'))}</h4>
            <div class="admin-field"><label for="upd-by">${esc(t('admin.updLabelBy'))}</label><input type="text" id="upd-by" data-auth="authorizedBy" maxlength="${lim('nameMax', 60)}" autocomplete="off" value="${esc(form.authorizedBy)}"${off}></div>
            <div class="upd-dlg-dates">
                <div class="admin-field"><label for="upd-auth-at">${esc(t('admin.updLabelAuthAt'))}</label><input type="datetime-local" id="upd-auth-at" data-auth="authorizedAt" value="${esc(form.authorizedAt)}"${off}></div>
                ${form.status === 'live' ? `<div class="admin-field"><label for="upd-live-at">${esc(t('admin.updLabelLiveAt'))}</label><input type="datetime-local" id="upd-live-at" data-auth="liveAt" value="${esc(form.liveAt)}"${off}></div>` : ''}
            </div>
            <p class="admin-hint">${esc(t('admin.updDlgAuthTz'))}</p></section>`;
}
function editorHtml(form) {
    const isNew = !form.id;
    const titleMax = lim('titleMax', 90);
    const whatMax = lim('whatMax', 600);
    const benMax = lim('benefitMax', 160);
    const benCount = lim('benefitsMax', 6);
    return `<div class="fe-edit-head">
            <button type="button" class="btn btn-secondary" id="upd-back" data-help-key="upd_back"><i class="bx bx-arrow-back" aria-hidden="true"></i> ${esc(t('admin.fesBack'))}</button>
            <h3>${esc(t(isNew ? 'admin.updEditNew' : 'admin.updEditTitle'))}</h3>
            ${isNew ? '' : `<span class="upd-pill upd-pill-${esc(form.status)}">${esc(statusText(form.status))}</span>`}
        </div>
        ${form.status === 'live' ? `<p class="exp-note">${esc(t('admin.updLiveNote'))}</p>` : ''}
        <p class="admin-error" id="upd-form-error" role="alert" hidden></p>
        <div class="fe-edit-grid">
            <div class="fe-form">
                <section class="fe-sec" data-help-key="upd_texts"><h4>${esc(t('admin.updSecText'))}</h4>
                    <div class="admin-field"><label for="upd-title-es">${esc(t('admin.updLabelTitleEs'))}</label><input type="text" id="upd-title-es" data-f="titles.es" maxlength="${titleMax}" autocomplete="off" value="${esc(form.titles.es)}"></div>
                    <div class="admin-field"><label for="upd-title-en">${esc(t('admin.updLabelTitleEn'))}</label><input type="text" id="upd-title-en" data-f="titles.en" maxlength="${titleMax}" autocomplete="off" value="${esc(form.titles.en)}" placeholder="${esc(form.titles.es)}"></div>
                    <div class="admin-field"><label for="upd-what-es">${esc(t('admin.updLabelWhatEs'))}</label><textarea id="upd-what-es" data-f="what.es" rows="3" maxlength="${whatMax}" autocomplete="off">${esc(form.what.es)}</textarea><p class="admin-hint upd-counter" id="upd-what-es-count"></p></div>
                    <div class="admin-field"><label for="upd-what-en">${esc(t('admin.updLabelWhatEn'))}</label><textarea id="upd-what-en" data-f="what.en" rows="3" maxlength="${whatMax}" autocomplete="off" placeholder="${esc(form.what.es)}">${esc(form.what.en)}</textarea><p class="admin-hint upd-counter" id="upd-what-en-count"></p></div>
                    <p class="admin-hint">${esc(t('admin.updTextHint'))}</p>
                </section>
                <section class="fe-sec" data-help-key="upd_benefits"><h4>${esc(t('admin.updDetailBenefits'))}</h4>
                    <div class="admin-field"><label for="upd-ben-es">${esc(t('admin.updLabelBenefitsEs'))}</label><textarea id="upd-ben-es" data-f="benefits.es" rows="3" autocomplete="off">${esc(form.benefits.es)}</textarea></div>
                    <div class="admin-field"><label for="upd-ben-en">${esc(t('admin.updLabelBenefitsEn'))}</label><textarea id="upd-ben-en" data-f="benefits.en" rows="3" autocomplete="off">${esc(form.benefits.en)}</textarea></div>
                    <p class="admin-hint">${esc(t('admin.updBenefitsHint', { count: benCount, max: benMax }))}</p>
                </section>
                <section class="fe-sec" data-help-key="upd_where"><h4>${esc(t('admin.updSecWhere'))}</h4>${scopeChecks(form)}<p class="admin-hint">${esc(t('admin.updWhereHint'))}</p></section>
                ${authFields(form)}
            </div>
            <aside class="fe-preview-col" data-help-key="upd_preview"><h4>${esc(t('admin.updPreviewTitle'))}</h4><div id="upd-preview"></div><p class="admin-hint">${esc(t('admin.updPreviewHint'))}</p></aside>
        </div>
        <div class="admin-form-actions">
            <button type="button" class="btn btn-secondary" id="upd-cancel">${esc(t('admin.fesCancel'))}</button>
            <button type="button" class="btn" id="upd-save" data-help-key="upd_save"${state.can.edit ? '' : ` disabled title="${esc(t('admin.fesNoLeaf'))}"`}>${esc(t(form.status === 'pending' ? 'admin.updSaveEntry' : 'admin.fesSaveChanges'))}</button>
        </div>`;
}
// La vista previa: así lo lee la persona en la App 2 (Cuenta › Actualizaciones). Todo el texto va escapado.
function previewHtml(form) {
    const en = isEn();
    const title = (en && form.titles.en.trim()) || form.titles.es.trim();
    const what = (en && form.what.en.trim()) || form.what.es.trim();
    const bens = en && lines(form.benefits.en).length ? lines(form.benefits.en) : lines(form.benefits.es);
    const when = form.liveAt ? fmtDate(fromLocalInput(form.liveAt)) : fmtDate(new Date().toISOString());
    return `<div class="fe-phone"><div class="upd-card">
            <small class="upd-card-date">${esc(when)}</small>
            ${title ? `<b>${esc(title)}</b>` : `<p class="fe-cele-empty">${esc(t('admin.updPrevEmpty'))}</p>`}
            ${what ? `<div class="upd-card-sec"><u>${esc(t('admin.updPrevWhat'))}</u>${esc(what)}</div>` : ''}
            ${bens.length ? `<div class="upd-card-sec"><u>${esc(t('admin.updPrevWhy'))}</u>${bens.length > 1 ? `<ul>${bens.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : esc(bens[0])}</div>` : ''}
        </div></div>`;
}
function updatePreview() {
    const form = state.form;
    if (!form) return;
    const box = $('upd-preview');
    if (box) box.innerHTML = previewHtml(form);
    const max = lim('whatMax', 600);
    [['es', 'upd-what-es-count'], ['en', 'upd-what-en-count']].forEach(([side, id]) => {
        const el = $(id);
        if (el) el.textContent = `${Array.from(form.what[side]).length} / ${max}`;
    });
}
function setPath(form, path, value) {
    const [a, b] = path.split('.');
    form[a][b] = value;
}
function bindEditor() {
    const form = state.form;
    const root = $('upd-edit-view');
    $('upd-back').addEventListener('click', closeEditor);
    $('upd-cancel').addEventListener('click', closeEditor);
    root.querySelectorAll('[data-f]').forEach((el) => el.addEventListener('input', () => { setPath(form, el.dataset.f, el.value); updatePreview(); }));
    root.querySelectorAll('[data-scope]').forEach((el) => el.addEventListener('change', () => {
        form.scopes = SCOPES.filter((s) => (s === el.dataset.scope ? el.checked : form.scopes.includes(s)));
    }));
    root.querySelectorAll('[data-auth]').forEach((el) => el.addEventListener('input', () => { form[el.dataset.auth] = el.value; updatePreview(); }));
    $('upd-save').addEventListener('click', save);
}
function renderEditor() {
    const root = $('upd-edit-view');
    root.innerHTML = editorHtml(state.form);
    bindEditor();
    updatePreview();
}
function closeEditor() {
    state.form = null;
    $('upd-edit-view').hidden = true;
    $('upd-edit-view').innerHTML = '';
    $('upd-list-view').hidden = false;
    showFormError('');
}
async function openEditor(id) {
    showError('');
    try {
        if (id) {
            const out = await call('GET', `${API}/${id}`);
            state.form = formFrom(out.update);
        } else {
            state.form = newForm();
        }
    } catch (err) {
        showError(explain(err));
        if (await load()) renderAll();
        return;
    }
    $('upd-list-view').hidden = true;
    $('upd-edit-view').hidden = false;
    renderEditor();
    $('upd-title-es').focus();
    window.scrollTo({ top: 0 });
}
function bodyFrom(form) {
    const body = {
        titles: { es: form.titles.es, en: form.titles.en }, what: { es: form.what.es, en: form.what.en },
        benefits: { es: lines(form.benefits.es), en: lines(form.benefits.en) }, scopes: form.scopes.slice(),
    };
    // quién autorizó y cuándo solo se corrige con la hoja «Autorizar…»; sin ella ni se manda (el servidor lo deja como estaba)
    if (form.id && form.status !== 'pending' && state.can.authorize && form.orig) {
        if (form.authorizedBy !== form.orig.authorizedBy) body.authorizedBy = form.authorizedBy;
        if (form.authorizedAt !== form.orig.authorizedAt) body.authorizedAt = fromLocalInput(form.authorizedAt);
        if (form.status === 'live' && form.liveAt !== form.orig.liveAt) body.liveAt = fromLocalInput(form.liveAt);
    }
    return body;
}
// Lo que se revisa antes de mandar (el servidor lo revisa igual); devuelve el código del error o ''
function checkForm(form, body) {
    if (!form.titles.es.trim()) return 'TITLE';
    if (!form.what.es.trim()) return 'WHAT';
    if (!form.scopes.length) return 'SCOPES';
    if (body.authorizedAt === null || body.liveAt === null) return 'DATE';
    if (form.status === 'live' && !lines(form.benefits.es).length) return 'NEED_BENEFITS';
    return '';
}
async function save() {
    const form = state.form;
    if (!form || state.saving) return;
    const body = bodyFrom(form);
    const bad = checkForm(form, body);
    if (bad) { showFormError(t(`admin.updErr_${bad}`)); return; }
    state.saving = true;
    $('upd-save').disabled = true;
    try {
        const out = form.id ? await call('PUT', `${API}/${form.id}`, body) : await call('POST', API, body);
        if (out.update) state.selectedId = out.update.id;
        closeEditor();
        await afterChange('admin.updDone_saved');
    } catch (err) {
        showFormError(explain(err));
        $('upd-save').disabled = !state.can.edit;
    } finally {
        state.saving = false;
    }
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.can = out.can || {};
    state.rows = out.rows || [];
    state.counts = out.counts || {};
    state.limits = out.limits || {};
    state.defaultAuthorizer = out.defaultAuthorizer || '';
    state.loaded = true;
}
async function load() {
    try {
        apply(await call('GET', API));
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
function renderAll() {
    // la fila elegida sigue elegida; si ya no está (o no se ve con los filtros), se elige la primera que se ve
    const shown = visibleRows();
    if (!shown.some((r) => r.id === state.selectedId)) state.selectedId = shown.length ? shown[0].id : 0;
    renderCounts();
    renderTable();
    applyFilters();
    renderDetail();
    $('upd-new').disabled = !state.can.edit;
    $('upd-new').title = state.can.edit ? '' : t('admin.fesNoLeaf');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('upd-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('upd-new').addEventListener('click', () => openEditor(0));
    $('upd-filter-status').addEventListener('change', (event) => { state.status = event.target.value; renderAll(); });
    $('upd-filter-scope').addEventListener('change', (event) => { state.scope = event.target.value; renderAll(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => {
        renderFilterOptions();
        renderAll();
        if (state.form) renderEditor();
    });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-actualizaciones-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        renderFilterOptions();
        await load();
        renderAll();
    } catch (err) {
        console.error('System updates screen failed to initialize:', err);
    }
})();
})();
