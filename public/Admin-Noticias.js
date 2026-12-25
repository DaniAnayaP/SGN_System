// ---------------------------------------------------------------------------
// UMBRAL › «Noticias» (Daniel, 2026-12-24; «Novedades A · Escaparate»), en UMBRAL › Para todos › Administración: el equipo de SGN escribe aquí las noticias que ve TODA la gente en «Novedades» de la App 2.
// Cada noticia tiene título y texto (español obligatorio, inglés opcional), DESDE qué día sale y HASTA cuándo (vacío = sin fin). Solo las PUBLICADAS las ve la gente. Aquí solo escribe SGN; cada negocio escribe las suyas en su pantalla «Noticias» (CliNoticias.js).
// Datos: GET /api/admin/umbral-news, GET …/:id, POST/PUT/DELETE …, POST …/:id/status (server.js → endNewsAdmin.js); historial en /api/admin/saas-table-changes/noticias-umbral.
// Cada botón sin su hoja del árbol (saas-news) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/umbral-news';
const TABLE_KEY = 'noticias-umbral';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['title', 'body', 'when', 'status'];
const STATES = ['live', 'scheduled', 'draft', 'ended'];
const BIZ_STATE = { active: 'live', scheduled: 'scheduled', retired: 'retired' };
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = { loaded: false, can: {}, rows: [], biz: [], today: '', limits: {}, status: '', who: '', form: null, saving: false };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="nw-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="nw-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#nw-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#nw-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#nw-dlg-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla.
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.fesErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.fesErr_FORBIDDEN');
    const key = `admin.nwErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
const showError = (message) => { const el = $('nw-error'); el.textContent = message || ''; el.hidden = !message; };
const showFormError = (message) => { const el = $('nw-form-error'); if (!el) return; el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const fmtYmd = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const todayYmd = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const titleOf = (r) => (isEn() && r.titles.en ? r.titles.en : r.titles.es);
const bodyOf = (r) => (isEn() && r.bodies.en ? r.bodies.en : r.bodies.es);
const short = (s, max) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
const whenText = (r) => (r.endDate ? `${fmtYmd(r.startDate)} – ${fmtYmd(r.endDate)}` : t('admin.nwWhenFrom', { date: fmtYmd(r.startDate) }));
const stateText = (s) => t(`admin.nwState_${s}`);

// ---- los conteos y el filtro ---------------------------------------------------------------------------------------------------------------------------
function renderCounts() {
    const c = {};
    bySource().forEach((r) => { c[r.state] = (c[r.state] || 0) + 1; });
    STATES.forEach((s) => { $(`nw-count-${s}`).textContent = fmtNumber(c[s] || 0); });
}
function renderFilterOptions() {
    const st = $('nw-filter-status');
    st.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...[...STATES, 'retired'].map((s) => `<option value="${s}">${esc(stateText(s))}</option>`)].join('');
    st.value = state.status;
    const who = $('nw-filter-who');
    who.innerHTML = [['', 'admin.nwWhoAll'], ['sgn', 'admin.nwWhoSgn'], ['biz', 'admin.nwWhoBiz']].map(([v, k]) => `<option value="${v}">${esc(t(k))}</option>`).join('');
    who.value = state.who;
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y el momento en que se guardó la noticia.
function systemCells(iso, company) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: company || 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasNews'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, !iso || Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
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
    if (!locked) btn.addEventListener('click', onClick);
    return btn;
}
function actionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    td.appendChild(iconButton('bx-edit', 'admin.nwActEdit', 'nw_edit', !state.can.edit, () => openEditor(row.id)));
    if (row.status === 'published') td.appendChild(iconButton('bx-undo', 'admin.nwActUnpublish', 'nw_unpublish', !state.can.publish, () => doStatus(row, 'draft')));
    else td.appendChild(iconButton('bx-send', 'admin.nwActPublish', 'nw_publish', !state.can.publish, () => doStatus(row, 'published')));
    td.appendChild(iconButton('bx-trash', 'admin.nwActRemove', 'nw_remove', !state.can.remove, () => doRemove(row)));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada noticia escrita, publicada, retirada o eliminada), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
// Una noticia de un negocio: SGN solo la puede retirar o devolver (y ver el historial)
function bizActionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const off = row.state === 'retired';
    td.appendChild(iconButton(off ? 'bx-show' : 'bx-hide', off ? 'admin.nwActRestore' : 'admin.nwActRetire', off ? 'nw_restore' : 'nw_retire', !state.can.publish, () => doRetire(row, !off)));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    if (r.biz) {
        tr.dataset.recordId = `biz-${r.id}`;
        const tone = r.state === 'live' ? 'fe-live' : r.state === 'retired' ? 'fe-dim' : '';
        tr.append(...systemCells(r.updatedAt ? `${r.updatedAt.replace(' ', 'T')}Z` : '', r.company), cell('title', r.titles.es), cell('body', short(r.bodies.es.replace(/\s+/g, ' '), 80)), cell('when', whenText(r)), cell('status', stateText(r.state), tone), bizActionsCell(r));
        return tr;
    }
    tr.dataset.recordId = String(r.id);
    const cls = r.state === 'live' ? 'fe-live' : r.state === 'ended' ? 'fe-dim' : '';
    tr.append(...systemCells(r.updatedAt || r.createdAt || ''), cell('title', titleOf(r)), cell('body', short(bodyOf(r).replace(/\s+/g, ' '), 80)), cell('when', whenText(r)), cell('status', stateText(r.state), cls), actionsCell(r));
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
const bySource = () => [...(state.who === 'biz' ? [] : state.rows), ...(state.who === 'sgn' ? [] : state.biz)];
const visibleRows = () => bySource().filter((r) => !state.status || r.state === state.status);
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
        const haystack = ['colSysEmpresa', ...SEARCH_COLUMNS].map((col) => tr.querySelector(`[data-col="${col}"]`)?.textContent?.toLowerCase() || '').join(' ');
        tr.hidden = !SearchSyntax.matches('contains', text, haystack);
    });
}

// ---- las acciones de la lista --------------------------------------------------------------------------------------------------------------------------
async function afterChange(doneKey) {
    showError('');
    await load();
    renderAll();
    Dashboard.showToast(t(doneKey), 'success');
}
async function failed(err) {
    showError(explain(err));
    if (await load()) renderAll(); // la fila pudo cambiar (otra persona de SGN la movió): se vuelve a leer la lista
}
async function doStatus(row, status) {
    const name = short(titleOf(row), 50);
    const ok = await confirmDialog({
        title: t(status === 'published' ? 'admin.nwDlgPublishTitle' : 'admin.nwDlgUnpublishTitle', { name }),
        text: t(status === 'published' ? 'admin.nwDlgPublishText' : 'admin.nwDlgUnpublishText'),
        yesLabel: t(status === 'published' ? 'admin.nwPublishBtn' : 'admin.fesDlgUnpublishYes'),
    });
    if (!ok) return;
    try { await call('POST', `${API}/${row.id}/status`, { status }); await afterChange(status === 'published' ? 'admin.nwDone_published' : 'admin.nwDone_draft'); } catch (err) { await failed(err); }
}
async function doRemove(row) {
    const ok = await confirmDialog({ title: t('admin.nwDlgRemoveTitle', { name: short(titleOf(row), 50) }), text: t(row.status === 'published' ? 'admin.nwDlgRemoveLive' : 'admin.nwDlgRemoveText'), yesLabel: t('admin.fesDlgRemoveYes'), danger: true });
    if (!ok) return;
    try { await call('DELETE', `${API}/${row.id}`); await afterChange('admin.nwDone_removed'); } catch (err) { await failed(err); }
}

async function doRetire(row, retired) {
    const ok = await confirmDialog({
        title: t(retired ? 'admin.nwDlgRetireTitle' : 'admin.nwDlgRestoreTitle', { name: short(row.titles.es, 50) }),
        text: t(retired ? 'admin.nwDlgRetireText' : 'admin.nwDlgRestoreText', { company: row.company }),
        yesLabel: t(retired ? 'admin.nwRetireBtn' : 'admin.nwRestoreBtn'),
    });
    if (!ok) return;
    try { await call('POST', `${API}/biz/${row.id}/retire`, { retired }); await afterChange(retired ? 'admin.nwDone_retired' : 'admin.nwDone_restored'); } catch (err) { await failed(err); }
}

// ---- el editor -----------------------------------------------------------------------------------------------------------------------------------------
const lim = (key, fallback) => (state.limits && state.limits[key]) || fallback;
const newForm = () => ({ id: 0, status: 'draft', startDate: state.today || todayYmd(), endDate: '', titles: { es: '', en: '' }, bodies: { es: '', en: '' } });
const formFrom = (n) => ({ id: n.id, status: n.status, startDate: n.startDate || '', endDate: n.endDate || '', titles: { es: n.titles.es || '', en: n.titles.en || '' }, bodies: { es: n.bodies.es || '', en: n.bodies.en || '' } });
function editorHtml(form) {
    const isNew = !form.id;
    const tMax = lim('titleMax', 80);
    const bMax = lim('bodyMax', 600);
    const lockedPublish = !state.can.edit || !state.can.publish;
    const publishNote = !state.can.publish ? ` · ${t('admin.fesNoLeaf')}` : '';
    const published = form.status === 'published';
    const field = (kind, side, label, max, rows) => {
        const id = `nw-${kind}-${side}`;
        const val = form[kind === 'title' ? 'titles' : 'bodies'][side];
        const control = rows
            ? `<textarea id="${id}" data-field="${kind}" data-side="${side}" rows="${rows}" maxlength="${max}" autocomplete="off">${esc(val)}</textarea>`
            : `<input type="text" id="${id}" data-field="${kind}" data-side="${side}" maxlength="${max}" autocomplete="off" value="${esc(val)}">`;
        return `<div class="admin-field"><label for="${id}">${esc(t(label))}</label>${control}<p class="admin-hint ph-counter" id="${id}-count"></p></div>`;
    };
    return `<div class="fe-edit-head">
            <button type="button" class="btn btn-secondary" id="nw-back" data-help-key="nw_back"><i class="bx bx-arrow-back" aria-hidden="true"></i> ${esc(t('admin.fesBack'))}</button>
            <h3>${esc(t(isNew ? 'admin.nwEditNew' : 'admin.nwEditTitle'))}</h3>
            ${isNew ? '' : `<span class="fe-pill fe-pill-${published ? 'on' : 'draft'}">${esc(t(published ? 'admin.nwStatus_published' : 'admin.nwStatus_draft'))}</span>`}
        </div>
        ${published ? `<p class="exp-note">${esc(t('admin.nwLiveNote'))}</p>` : ''}
        <p class="admin-error" id="nw-form-error" role="alert" hidden></p>
        <div class="fe-edit-grid">
            <div class="fe-form">
                <section class="fe-sec" data-help-key="nw_texts"><h4>${esc(t('admin.nwSecText'))}</h4>
                    ${field('title', 'es', 'admin.nwTitleEs', tMax, 0)}
                    ${field('body', 'es', 'admin.nwBodyEs', bMax, 5)}
                    ${field('title', 'en', 'admin.nwTitleEn', tMax, 0)}
                    ${field('body', 'en', 'admin.nwBodyEn', bMax, 5)}
                    <p class="admin-hint">${esc(t('admin.nwTextHint'))}</p>
                </section>
                <section class="fe-sec" data-help-key="nw_when"><h4>${esc(t('admin.nwSecWhen'))}</h4>
                    <div class="ph-dates ph-dates-2">
                        <div class="admin-field"><label for="nw-start">${esc(t('admin.fesFrom'))}</label><input type="date" id="nw-start" value="${esc(form.startDate)}"></div>
                        <div class="admin-field"><label for="nw-end">${esc(t('admin.nwUntil'))}</label><input type="date" id="nw-end" value="${esc(form.endDate)}" min="${esc(form.startDate)}"></div>
                    </div>
                    <p class="admin-hint">${esc(t('admin.nwUntilHint'))}</p>
                </section>
            </div>
            <aside class="fe-preview-col" data-help-key="nw_preview"><h4>${esc(t('admin.nwPreviewTitle'))}</h4><div id="nw-preview"></div><p class="admin-hint">${esc(t('admin.nwPreviewHint'))}</p></aside>
        </div>
        <div class="admin-form-actions">
            <button type="button" class="btn btn-secondary" id="nw-cancel">${esc(t('admin.fesCancel'))}</button>
            <button type="button" class="btn${published ? '' : ' btn-secondary'}" id="nw-save" data-help-key="${published ? 'nw_save_changes' : 'nw_save_draft'}"${state.can.edit ? '' : ` disabled title="${esc(t('admin.fesNoLeaf'))}"`}>${esc(t(published ? 'admin.fesSaveChanges' : 'admin.fesSaveDraft'))}</button>
            ${published ? '' : `<button type="button" class="btn" id="nw-publish-btn" data-help-key="nw_save_publish"${lockedPublish ? ` disabled title="${esc(t('admin.fesNoLeaf'))}"` : ''}>${esc(t('admin.nwPublishBtn') + publishNote)}</button>`}
        </div>`;
}
// La vista previa: así se ve en «Novedades» (el renglón y, al tocarlo, la hoja). Todo el texto va escapado.
function previewHtml(form) {
    const title = form.titles.es.trim();
    const body = form.bodies.es.trim();
    return `<div class="fe-phone">
            <div class="fe-cele">
                <span class="fe-cele-cap">${esc(t('admin.nwPrevCap'))}</span>
                ${title ? `<div class="nw-row"><i class="bx bx-news" aria-hidden="true"></i><span><b>${esc(title)}</b><small>${esc(t('admin.nwPrevWho'))}</small></span></div>` : `<p class="fe-cele-empty">${esc(t('admin.nwPrevEmpty'))}</p>`}
                ${body ? `<p class="nw-body">${esc(body)}</p>` : ''}
            </div>
        </div>`;
}
function updatePreview() {
    const form = state.form;
    if (!form) return;
    const box = $('nw-preview');
    if (box) box.innerHTML = previewHtml(form);
    [['title', 'titles', lim('titleMax', 80)], ['body', 'bodies', lim('bodyMax', 600)]].forEach(([kind, key, max]) => {
        ['es', 'en'].forEach((side) => {
            const el = $(`nw-${kind}-${side}-count`);
            if (el) el.textContent = `${Array.from(form[key][side]).length} / ${max}`;
        });
    });
}
function bindEditor() {
    const form = state.form;
    const root = $('nw-edit-view');
    $('nw-back').addEventListener('click', closeEditor);
    $('nw-cancel').addEventListener('click', closeEditor);
    $('nw-start').addEventListener('input', (e) => { form.startDate = e.target.value; $('nw-end').min = form.startDate; updatePreview(); });
    $('nw-end').addEventListener('input', (e) => { form.endDate = e.target.value; updatePreview(); });
    root.querySelectorAll('[data-field]').forEach((el) => el.addEventListener('input', () => { form[el.dataset.field === 'title' ? 'titles' : 'bodies'][el.dataset.side] = el.value; updatePreview(); }));
    $('nw-save').addEventListener('click', () => save(false));
    $('nw-publish-btn')?.addEventListener('click', () => save(true));
}
function renderEditor() {
    $('nw-edit-view').innerHTML = editorHtml(state.form);
    bindEditor();
    updatePreview();
}
function closeEditor() {
    state.form = null;
    $('nw-edit-view').hidden = true;
    $('nw-edit-view').innerHTML = '';
    $('nw-list-view').hidden = false;
    showFormError('');
}
async function openEditor(id) {
    showError('');
    try {
        state.form = id ? formFrom((await call('GET', `${API}/${id}`)).news) : newForm();
    } catch (err) {
        showError(explain(err));
        if (await load()) renderAll();
        return;
    }
    $('nw-list-view').hidden = true;
    $('nw-edit-view').hidden = false;
    renderEditor();
    $('nw-title-es').focus();
    window.scrollTo({ top: 0 });
}
function bodyFrom(form, publish) {
    const body = { startDate: form.startDate, endDate: form.endDate, titles: { es: form.titles.es, en: form.titles.en }, bodies: { es: form.bodies.es, en: form.bodies.en } };
    if (publish) body.publish = true;
    return body;
}
// Lo que se revisa antes de mandar (el servidor lo revisa igual); devuelve el código del error o ''
function checkForm(form) {
    const ymd = /^\d{4}-\d{2}-\d{2}$/;
    if (!form.titles.es.trim()) return 'TITLE';
    if (!form.bodies.es.trim()) return 'BODY';
    if (!ymd.test(form.startDate) || (form.endDate && !ymd.test(form.endDate))) return 'DATE';
    if (form.endDate && form.endDate < form.startDate) return 'RANGE';
    return '';
}
async function save(publish) {
    const form = state.form;
    if (!form || state.saving) return;
    const bad = checkForm(form);
    if (bad) { showFormError(t(`admin.nwErr_${bad}`)); return; }
    state.saving = true;
    ['nw-save', 'nw-publish-btn'].forEach((id) => { const b = $(id); if (b) b.disabled = true; });
    try {
        const body = bodyFrom(form, publish);
        if (form.id) await call('PUT', `${API}/${form.id}`, body); else await call('POST', API, body);
        closeEditor();
        await afterChange(publish ? 'admin.nwDone_savedPublished' : 'admin.nwDone_saved');
    } catch (err) {
        showFormError(explain(err));
        ['nw-save', 'nw-publish-btn'].forEach((id) => { const b = $(id); if (b) b.disabled = id === 'nw-save' ? !state.can.edit : !(state.can.edit && state.can.publish); });
    } finally {
        state.saving = false;
    }
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.can = out.can || {};
    state.rows = out.rows || [];
    state.today = out.today || '';
    state.limits = out.limits || {};
    state.loaded = true;
}
const bizRow = (n) => ({ biz: true, id: n.id, company: n.company, titles: { es: n.title, en: '' }, bodies: { es: n.body, en: '' }, startDate: n.startDate, endDate: n.endDate, state: BIZ_STATE[n.state] || 'ended', updatedAt: n.updatedAt });
async function load() {
    try {
        const [own, biz] = await Promise.all([call('GET', API), call('GET', `${API}/biz`)]);
        state.biz = (biz.rows || []).map(bizRow);
        apply(own);
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
function renderAll() {
    renderCounts();
    renderTable();
    applyFilters();
    $('nw-new').disabled = !state.can.edit;
    $('nw-new').title = state.can.edit ? '' : t('admin.fesNoLeaf');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('nw-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('nw-new').addEventListener('click', () => openEditor(0));
    $('nw-filter-status').addEventListener('change', (event) => { state.status = event.target.value; renderTable(); applyFilters(); });
    $('nw-filter-who').addEventListener('change', (event) => { state.who = event.target.value; renderAll(); });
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
        const role = await Dashboard.initDashboard({ activePage: 'admin-noticias-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        renderFilterOptions();
        await load();
        renderAll();
    } catch (err) {
        console.error('News screen failed to initialize:', err);
    }
})();
})();
