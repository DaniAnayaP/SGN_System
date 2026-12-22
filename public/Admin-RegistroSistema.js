// ---------------------------------------------------------------------------
// Configuración SaaS › Desarrollo Web › «Registro del sistema» (Daniel, 2026-12-22): la MATRIZ de todo lo que se ha construido y lo que falta, con su % de avance.
// Una fila por parte del sistema (una pantalla o un servicio completo) con cinco medidas: Web, App 1, App 2, Tu prueba y Encendida (Listo · A medias · Falta · No aplica).
// El avance de una fila es el promedio de las medidas que SÍ aplican; el avance general, el promedio de las filas activas (cada fila pesa lo mismo). Las cuentas las hace el servidor (endDevRegistryDb.js);
// aquí solo se pintan: la cifra general, los conteos, el avance por grupo y la tabla estándar con sus 13 columnas de Control Interno.
// Una fila NUNCA se borra: se desactiva y deja de contar. «Comentarios y acuerdo» (pieza 3, DevNotes.js): lo que SGN recomienda, lo que responde Daniel y el acuerdo final; solo se agrega.
// Datos: GET /api/admin/dev-registry, GET …/:id, POST/PUT …, POST …/:id/active (server.js → endDevRegistryAdmin.js); historial en /api/admin/saas-table-changes/registro-sistema.
// Cada botón sin su hoja del árbol (saas-dev-registry) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/dev-registry';
const TABLE_KEY = 'registro-sistema';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['group', 'route', 'web', 'app1', 'app2', 'tested', 'on', 'progress', 'missing', 'comments'];
const NOTE_FILTERS = [['', 'bx-list-ul', 'admin.devNoteFilterAll'], ['agreed', 'bx-check-shield', 'admin.devNoteFilterAgreed'], ['noagreement', 'bx-message-x', 'admin.devNoteFilterNoAgreement'], ['pending', 'bx-message-dots', 'admin.devNoteFilterPending']];
const MEASURE_KEYS = ['web', 'app1', 'app2', 'tested', 'on'];
const STATES = ['ready', 'build', 'test', 'on', 'inactive'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = { loaded: false, can: {}, rows: [], summary: {}, limits: {}, group: '', state: '', notes: '', saving: false };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="dev-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="dev-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#dev-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#dev-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#dev-dlg-no').focus();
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
    const key = `admin.devErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
const showError = (message) => { const el = $('dev-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const asDate = (iso) => { const d = new Date(iso || ''); return Number.isNaN(d.getTime()) ? null : d; };
const pctText = (n) => (n === null || n === undefined ? '—' : `${n} %`);
// Una medida con ICONO y PALABRA (nunca solo color): [clase, icono, texto]
function measureView(v) {
    if (v === null || v === undefined) return ['na', 'bx-minus', t('admin.devVal_na')];
    if (v >= 1) return ['done', 'bx-check-circle', t('admin.devVal_done')];
    if (v === 0.5) return ['half', 'bx-adjust', t('admin.devVal_half')];
    if (v === 0) return ['missing', 'bx-x-circle', t('admin.devVal_missing')];
    return ['half', 'bx-adjust', `${Math.round(v * 100)} %`];
}
const measureHtml = (v) => { const [cls, icon, text] = measureView(v); return `<span class="dev-v dev-v-${cls}"><i class="bx ${icon}" aria-hidden="true"></i>${esc(text)}</span>`; };

// ---- la cifra general, los conteos y los grupos --------------------------------------------------------------------------------------------------------
function renderSummary() {
    const s = state.summary || {};
    const general = $('dev-general-pct');
    general.textContent = s.general === null || s.general === undefined ? t('admin.devGeneralNone') : `${s.general} %`;
    $('dev-count-ready').textContent = fmtNumber(s.ready);
    $('dev-count-build').textContent = fmtNumber(s.build);
    $('dev-count-test').textContent = fmtNumber(s.test);
    $('dev-count-on').textContent = fmtNumber(s.on);
    $('dev-count-inactive').textContent = fmtNumber(s.inactive);
}
function renderGroups() {
    const box = $('dev-groups-list');
    const groups = (state.summary && state.summary.groups) || [];
    box.innerHTML = groups.map((g) => `<button type="button" class="dev-gbar" data-group="${esc(g.name)}" aria-pressed="${state.group === g.name ? 'true' : 'false'}">
            <span class="dev-gname">${esc(g.name)}</span>
            <span class="dev-meter" aria-hidden="true"><i style="width:${g.progress === null ? 0 : g.progress}%"></i></span>
            <b>${esc(pctText(g.progress))}</b>
            <span class="dev-gcount">${esc(t('admin.devGroupRows', { count: fmtNumber(g.count) }))}</span>
        </button>`).join('');
    box.querySelectorAll('[data-group]').forEach((btn) => btn.addEventListener('click', () => {
        state.group = state.group === btn.dataset.group ? '' : btn.dataset.group;
        renderFilterOptions();
        renderGroups();
        renderTable();
        applyFilters();
    }));
}
// Los chips de «Comentarios y acuerdo»: Todos · Con acuerdo final · Sin acuerdo · Con comentarios sin acuerdo (con sus conteos; «Sin acuerdo» incluye también lo que aún no tiene comentarios)
function renderNoteFilters() {
    const box = $('dev-note-filters');
    box.setAttribute('aria-label', t('admin.devNoteTitle'));
    const live = state.rows.filter((r) => r.active);
    const count = (id) => (id === '' ? live.length : live.filter((r) => { const s = DevNotes.stateOf(r.notes); return id === 'agreed' ? s === 'agreed' : id === 'pending' ? s === 'pending' : s !== 'agreed'; }).length);
    box.innerHTML = NOTE_FILTERS.map(([id, icon, label]) => `<button type="button" class="dt-chip" data-note="${id}" aria-pressed="${state.notes === id ? 'true' : 'false'}"><i class="bx ${icon}" aria-hidden="true"></i><span>${esc(t(label))}</span><b>${esc(fmtNumber(count(id)))}</b></button>`).join('');
    box.querySelectorAll('[data-note]').forEach((btn) => btn.addEventListener('click', () => {
        state.notes = state.notes === btn.dataset.note ? '' : btn.dataset.note;
        renderNoteFilters();
        renderTable();
        applyFilters();
    }));
}
function renderFilterOptions() {
    const gr = $('dev-filter-group');
    const st = $('dev-filter-state');
    const names = ((state.summary && state.summary.groups) || []).map((g) => g.name);
    gr.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`)].join('');
    st.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...STATES.map((s) => `<option value="${s}">${esc(t(`admin.devState_${s}`))}</option>`)].join('');
    gr.value = state.group;
    st.value = state.state;
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function htmlCell(col, html, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.innerHTML = html;
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y el momento en que se guardó la fila.
function systemCells(iso) {
    const d = asDate(iso);
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const values = d ? (() => {
        const start = new Date(d.getFullYear(), 0, 1);
        const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
        return {
            colSysEmpresa: 'SGN', colSysArea: t('menu.saasConfig'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasDevRegistry'), colSysCentroCostos: '',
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
function actionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    td.appendChild(iconButton('bx-edit', 'admin.devActEdit', 'dev_edit', !state.can.edit, () => openEditor(row.id)));
    td.appendChild(row.active
        ? iconButton('bx-hide', 'admin.devActDeactivate', 'dev_deactivate', !state.can.deactivate, () => doDeactivate(row))
        : iconButton('bx-show', 'admin.devActReactivate', 'dev_reactivate', !state.can.deactivate, () => doReactivate(row)));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada fila creada, editada, desactivada o reactivada), no el de una fila
    history.addEventListener('click', (event) => { event.stopPropagation(); Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)); });
    td.appendChild(history);
    return td;
}
function progressHtml(row) {
    if (!row.active) return `<span class="dev-v dev-v-off"><i class="bx bx-hide" aria-hidden="true"></i>${esc(t('admin.devInactiveTag'))}</span>`;
    if (row.progress === null) return '<span class="dev-v dev-v-na">—</span>';
    return `<span class="dev-prog"><b>${esc(pctText(row.progress))}</b><span class="dev-meter dev-meter-sm" aria-hidden="true"><i style="width:${row.progress}%"></i></span></span>`;
}
// PIEZA 3: «Comentarios y acuerdo» de la fila. Un botón con el estado de un vistazo (icono + palabra); abre la línea de tiempo de ESTA parte del sistema.
function commentsCell(r) {
    const td = htmlCell('comments', '', 'dn-cell');
    td.appendChild(DevNotes.statusButton(r.notes, r.route, () => openNotes(r)));
    return td;
}
function openNotes(row) {
    DevNotes.open({ scope: 'module', ref: String(row.id), onChange: (summary) => { row.notes = summary; renderTable(); applyFilters(); renderNoteFilters(); } });
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    if (!r.active) tr.classList.add('dev-off');
    tr.append(...systemCells(r.updatedAt || r.createdAt || ''),
        cell('group', r.group), cell('route', r.route),
        ...MEASURE_KEYS.map((k) => htmlCell(k, measureHtml(r[k]))),
        htmlCell('progress', progressHtml(r)), cell('missing', r.missing),
        commentsCell(r), actionsCell(r));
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
// En qué estado están los comentarios de una fila: 'agreed' (acuerdo final vigente) · 'pending' (comentarios sin acuerdo) · 'none' (sin comentarios)
const noteStateOf = (r) => { const s = DevNotes.stateOf(r.notes); return s === 'none' ? 'noagreement' : s; };
// «Todas» muestra las filas activas; «Desactivadas» solo las que se desactivaron; cada estado, las activas que lo cumplen
const visibleRows = () => state.rows.filter((r) => {
    if (state.group && r.group !== state.group) return false;
    if (state.state === 'inactive') return !r.active;
    if (!r.active) return false;
    if (state.notes && noteStateOf(r) !== state.notes) return false;
    return !state.state || r.flags.includes(state.state);
});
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
async function doDeactivate(row) {
    const ok = await confirmDialog({ title: t('admin.devDlgDeactTitle'), text: t('admin.devDlgDeactText'), yesLabel: t('admin.devDlgDeactYes'), danger: true });
    if (!ok) return;
    try { await call('POST', `${API}/${row.id}/active`, { active: false }); await afterChange('admin.devDone_deactivated'); } catch (err) { await failed(err); }
}
async function doReactivate(row) {
    try { await call('POST', `${API}/${row.id}/active`, { active: true }); await afterChange('admin.devDone_reactivated'); } catch (err) { await failed(err); }
}

// ---- el editor (una ventana) -----------------------------------------------------------------------------------------------------------------------------
const MEASURE_OPTIONS = [['', 'admin.devVal_na'], ['1', 'admin.devVal_done'], ['0.5', 'admin.devVal_half'], ['0', 'admin.devVal_missing']];
function measureSelect(id, labelKey, value) {
    const current = value === null || value === undefined ? '' : String(value);
    const known = MEASURE_OPTIONS.some(([v]) => v === current);
    const options = MEASURE_OPTIONS.map(([v, key]) => `<option value="${v}"${v === current ? ' selected' : ''}>${esc(t(key))}</option>`);
    if (!known) options.push(`<option value="${esc(current)}" selected>${esc(`${Math.round(Number(current) * 100)} %`)}</option>`); // un valor que ya traía la fila (p. ej. 95 %): se conserva
    return `<div class="admin-field"><label for="${id}">${esc(t(labelKey))}</label><select id="${id}">${options.join('')}</select></div>`;
}
const measureValue = (id) => { const v = $(id).value; return v === '' ? null : Number(v); };
function groupNames() { return ((state.summary && state.summary.groups) || []).map((g) => g.name); }
async function openEditor(id) {
    showError('');
    let row = { id: 0, group: state.group || '', route: '', web: null, app1: null, app2: null, tested: null, on: null, missing: '' };
    if (id) {
        try { row = (await call('GET', `${API}/${id}`)).row; } catch (err) { await failed(err); return; }
    }
    const lim = (key, fallback) => (state.limits && state.limits[key]) || fallback;
    const modal = makeModal(`<h3>${esc(t(id ? 'admin.devDlgTitleEdit' : 'admin.devDlgTitleNew'))}</h3>
        <p class="admin-error" id="dev-form-error" role="alert" hidden></p>
        <div class="admin-field"><label for="dev-f-group">${esc(t('admin.devLabelGroup'))}</label><input type="text" id="dev-f-group" list="dev-f-groups" maxlength="${lim('groupMax', 90)}" autocomplete="off" value="${esc(row.group)}"><datalist id="dev-f-groups">${groupNames().map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></div>
        <div class="admin-field"><label for="dev-f-route">${esc(t('admin.devLabelRoute'))}</label><input type="text" id="dev-f-route" maxlength="${lim('routeMax', 140)}" autocomplete="off" value="${esc(row.route)}"></div>
        <div class="dev-measures" data-help-key="dev_measures">
            ${measureSelect('dev-f-web', 'admin.devLabelWeb', row.web)}${measureSelect('dev-f-app1', 'admin.devLabelApp1', row.app1)}${measureSelect('dev-f-app2', 'admin.devLabelApp2', row.app2)}
            ${measureSelect('dev-f-tested', 'admin.devLabelTested', row.tested)}${measureSelect('dev-f-on', 'admin.devLabelOn', row.on)}
        </div>
        <p class="admin-hint">${esc(t('admin.devMeasureHint'))}</p>
        <div class="admin-field"><label for="dev-f-missing">${esc(t('admin.devLabelMissing'))}</label><input type="text" id="dev-f-missing" maxlength="${lim('missingMax', 200)}" autocomplete="off" value="${esc(row.missing)}"></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="dev-f-cancel">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn" id="dev-f-save" data-help-key="dev_save">${esc(t('admin.devSave'))}</button></div>`);
    modal.overlay.firstElementChild.classList.add('dev-dlg'); // un poco más ancha que las ventanas de aviso: caben las palabras de las listas
    const showFormError = (message) => { const el = modal.$('#dev-form-error'); el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };
    modal.$('#dev-f-cancel').addEventListener('click', modal.close);
    modal.$('#dev-f-save').addEventListener('click', async () => {
        if (state.saving) return;
        const body = { group: $('dev-f-group').value, route: $('dev-f-route').value, missing: $('dev-f-missing').value };
        MEASURE_KEYS.forEach((k) => { body[k] = measureValue(`dev-f-${k}`); });
        if (!body.group.trim()) { showFormError(t('admin.devErr_GROUP')); return; }
        if (!body.route.trim()) { showFormError(t('admin.devErr_ROUTE')); return; }
        state.saving = true;
        const save = modal.$('#dev-f-save');
        save.disabled = true;
        try {
            if (id) await call('PUT', `${API}/${id}`, body); else await call('POST', API, body);
            modal.close();
            await afterChange('admin.devDone_saved');
        } catch (err) {
            showFormError(explain(err));
            save.disabled = false;
        } finally {
            state.saving = false;
        }
    });
    modal.$('#dev-f-group').focus();
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.can = out.can || {};
    state.rows = out.rows || [];
    state.summary = out.summary || {};
    state.limits = out.limits || {};
    // un filtro de grupo que ya no existe (se desactivó su última fila) se quita
    if (state.group && !groupNames().includes(state.group) && !state.rows.some((r) => r.group === state.group)) state.group = '';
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
    renderSummary();
    renderGroups();
    renderFilterOptions();
    renderNoteFilters();
    renderTable();
    applyFilters();
    $('dev-new').disabled = !state.can.edit;
    $('dev-new').title = state.can.edit ? '' : t('admin.fesNoLeaf');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('dev-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('dev-new').addEventListener('click', () => openEditor(0));
    $('dev-filter-group').addEventListener('change', (event) => { state.group = event.target.value; renderGroups(); renderTable(); applyFilters(); });
    $('dev-filter-state').addEventListener('change', (event) => { state.state = event.target.value; renderTable(); applyFilters(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', renderAll);
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-registro-sistema-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderAll();
    } catch (err) {
        console.error('System registry screen failed to initialize:', err);
    }
})();
})();
