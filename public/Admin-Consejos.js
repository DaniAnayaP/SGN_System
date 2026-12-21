// ---------------------------------------------------------------------------
// UMBRAL › «Consejos» (Daniel, 2026-12-20; maqueta «Consejos en Umbral»), en UMBRAL › Consejos › Administración: el equipo de SGN escribe, revisa y publica aquí los consejos que ve quien usa el servicio «Consejos» de la App 2 (con su mes de prueba o su contrato; desde 2026-12-21 ya no es «para todos»)
// (Hoy, Temas y Guardados). Dos tipos: «Consejo» (se lee en un minuto) y «Paso a paso» (lo que necesitas, los pasos y un «Ojo»). Estados: borrador → en revisión → publicado; solo los PUBLICADOS los ve la gente que lo usa.
// REGLA DE CUIDADO: los temas delicados (salud, leyes, dinero) no se publican sin «Revisado por» un profesional, con su nombre (aquí se avisa y el servidor lo exige igual).
// Español obligatorio; inglés opcional por consejo (vacío = se muestra el español). El tiempo de lectura sale solo. «Importar de Excel» crea BORRADORES (nunca publica). «Abierto para todas las personas» (sin prueba ni contrato) y el aviso corto se cambian en la tarjeta de abajo; el precio y los días de prueba, en «Cobro · Consejos».
// Datos: GET /api/admin/umbral-tips, GET …/:id, POST/PUT/DELETE …, POST …/:id/status, POST …/import, PUT …/settings (server.js → endTipsAdmin.js); historial en /api/admin/saas-table-changes/consejos-umbral.
// Cada botón sin su hoja del árbol (saas-tips) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/umbral-tips';
const TABLE_KEY = 'consejos-umbral';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['title', 'topic', 'stages', 'kind', 'status', 'when', 'reviewed'];
const STATE_FILTERS = ['today', 'published', 'review', 'draft'];
const IMPORT_HEAD = ['kind', 'topic', 'sub', 'stages', 'titleEs', 'bodyEs', 'materialsEs', 'stepsEs', 'watchEs', 'titleEn', 'bodyEn', 'materialsEn', 'stepsEn', 'watchEn', 'featureDate'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = { loaded: false, can: {}, rows: [], counts: {}, today: '', todayId: 0, todayKind: '', openAll: false, notices: { es: '', en: '' }, noticeDefault: { es: '', en: '' }, catalog: { topics: [], stages: [], kinds: [] }, limits: {}, topic: '', status: '', form: null, saving: false };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="tp-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="tp-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#tp-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#tp-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#tp-dlg-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla.
function explainCode(code) {
    const key = `admin.tpsErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.fesErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.fesErr_FORBIDDEN');
    return explainCode(code);
}
const showError = (message) => { const el = $('tp-error'); el.textContent = message || ''; el.hidden = !message; };
const showFormError = (message) => { const el = $('tp-form-error'); if (!el) return; el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const fmtYmd = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
// El texto de un consejo en el idioma de la pantalla; si falta el inglés, el español
const titleOf = (r) => (isEn() && r.en.title ? r.en.title : r.es.title);
const topicText = (r) => `${t(`admin.tpsTopic_${r.topic}`)}${r.sub ? ` › ${t(`admin.tpsSub_${r.sub}`)}` : ''}`;
const stagesText = (r) => (r.stages.length ? r.stages.map((s) => t(`admin.tpsStage_${s}`)).join(', ') : t('admin.tpsStageAll'));
const isSensitive = (topic) => !!(state.catalog.topics.find((x) => x.key === topic) || {}).sensitive;
// Cómo está el consejo hoy: se ve hoy, publicado, en revisión o borrador
function stateOf(r) {
    if (r.status === 'published') return r.showsToday ? 'today' : 'published';
    return r.status === 'review' ? 'review' : 'draft';
}
const stateText = (s) => t(`admin.tpsState_${s}`);
const whenText = (r) => (r.featureDate ? fmtYmd(r.featureDate) : (r.status === 'published' ? t('admin.tpsWhenRotation') : ''));
const shortTitle = (r) => { const s = titleOf(r); return s.length > 50 ? `${s.slice(0, 47)}…` : s; };

// ---- los conteos y los filtros -------------------------------------------------------------------------------------------------------------------------
function renderCounts() {
    const c = state.counts || {};
    $('tp-count-published').textContent = fmtNumber(c.published);
    $('tp-count-review').textContent = fmtNumber(c.review);
    $('tp-count-drafts').textContent = fmtNumber(c.drafts);
    $('tp-count-examples').textContent = fmtNumber(c.examples);
    $('tp-count-useful').textContent = fmtNumber(c.useful);
    const cur = state.rows.find((r) => r.showsToday);
    if (cur) {
        $('tp-today-text').textContent = titleOf(cur);
        $('tp-today-sub').textContent = t(state.todayKind === 'scheduled' ? 'admin.tpsTodayScheduled' : 'admin.tpsTodayRotation');
    } else {
        $('tp-today-text').textContent = t('admin.tpsTodayNone');
        $('tp-today-sub').textContent = t('admin.tpsTodayNoneSub');
    }
}
function renderFilterOptions() {
    const tp = $('tp-filter-topic');
    const st = $('tp-filter-status');
    tp.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...state.catalog.topics.map((x) => `<option value="${esc(x.key)}">${esc(t(`admin.tpsTopic_${x.key}`))}</option>`)].join('');
    st.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...STATE_FILTERS.map((s) => `<option value="${s}">${esc(stateText(s))}</option>`)].join('');
    tp.value = state.topic;
    st.value = state.status;
}

// ---- el servicio y su aviso ----------------------------------------------------------------------------------------------------------------------------
function renderSettings() {
    const sw = $('tp-switch');
    sw.checked = !!state.openAll;
    sw.disabled = !state.can.settings;
    sw.title = state.can.settings ? '' : t('admin.fesNoLeaf');
    $('tp-switch-state').textContent = t(state.openAll ? 'admin.tpsSetOn' : 'admin.tpsSetOff');
    const es = $('tp-notice-es');
    const en = $('tp-notice-en');
    if (document.activeElement !== es) es.value = state.notices.es || '';
    if (document.activeElement !== en) en.value = state.notices.en || '';
    es.placeholder = state.noticeDefault.es || '';
    en.placeholder = state.noticeDefault.en || '';
    es.disabled = !state.can.settings;
    en.disabled = !state.can.settings;
    $('tp-notice-save').disabled = !state.can.settings;
    $('tp-notice-save').title = state.can.settings ? '' : t('admin.fesNoLeaf');
}
async function doSwitch(on) {
    // Abrir para todas (sin prueba ni contrato) y volver a lo normal piden confirmación, como Notas (Daniel, 2026-12-21: Consejos es un servicio con su prueba y su contrato)
    const ok = await confirmDialog(on
        ? { title: t('admin.tpsDlgOpenTitle'), text: t('admin.tpsDlgOpenText'), yesLabel: t('admin.tpsDlgOpenYes'), danger: false }
        : { title: t('admin.tpsDlgCloseTitle'), text: t('admin.tpsDlgCloseText'), yesLabel: t('admin.tpsDlgCloseYes'), danger: true });
    if (!ok) { renderSettings(); return; }
    try {
        const out = await call('PUT', `${API}/settings`, { openAll: on });
        state.openAll = out.openAll; state.notices = out.notices || state.notices;
        showError(''); renderSettings();
        Dashboard.showToast(t(out.openAll ? 'admin.tpsDone_open' : 'admin.tpsDone_closed'), 'success');
    } catch (err) { showError(explain(err)); await load(); renderSettings(); }
}
async function saveNotice() {
    try {
        const out = await call('PUT', `${API}/settings`, { notices: { es: $('tp-notice-es').value, en: $('tp-notice-en').value } });
        state.notices = out.notices || state.notices;
        showError(''); renderSettings();
        Dashboard.showToast(t('admin.tpsDone_notice'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y el momento en que se guardó el consejo.
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasTips'), colSysCentroCostos: '',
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
    td.appendChild(iconButton('bx-edit', 'admin.tpsActEdit', 'tps_edit', !state.can.edit, () => openEditor(row.id)));
    if (row.status === 'draft') td.appendChild(iconButton('bx-search-alt', 'admin.tpsActReview', 'tps_review', !state.can.publish, () => doStatus(row, 'review')));
    if (row.status !== 'published') td.appendChild(iconButton('bx-send', 'admin.tpsActPublish', 'tps_publish', !state.can.publish, () => doStatus(row, 'published')));
    else td.appendChild(iconButton('bx-undo', 'admin.tpsActUnpublish', 'tps_unpublish', !state.can.publish, () => doStatus(row, 'draft')));
    if (row.status === 'review') td.appendChild(iconButton('bx-undo', 'admin.tpsActUnpublish', 'tps_unpublish', !state.can.publish, () => doStatus(row, 'draft')));
    td.appendChild(iconButton('bx-trash', 'admin.tpsActRemove', 'tps_remove', !state.can.remove, () => doRemove(row)));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada consejo escrito, publicado, retirado o eliminado), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function titleCell(r) {
    const td = cell('title', titleOf(r));
    if (r.isExample) {
        const tag = document.createElement('span');
        tag.className = 'tp-ex';
        tag.textContent = t('admin.tpsExampleTag');
        td.append(' ', tag);
    }
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    const s = stateOf(r);
    const cls = s === 'today' ? 'fe-live' : '';
    const reviewed = r.reviewedBy || (isSensitive(r.topic) ? t('admin.tpsNoReview') : '');
    tr.append(...systemCells(r.updatedAt || r.createdAt || ''), titleCell(r), cell('topic', topicText(r)), cell('stages', stagesText(r)), cell('kind', t(`admin.tpsKind_${r.kind}`)), cell('status', stateText(s), cls), cell('when', whenText(r)), cell('reviewed', reviewed), cell('useful', fmtNumber(r.useful)), actionsCell(r));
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
const visibleRows = () => state.rows.filter((r) => (!state.topic || r.topic === state.topic) && (!state.status || stateOf(r) === state.status || (state.status === 'published' && stateOf(r) === 'today')));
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
    Dashboard.showToast(t(doneKey), 'success');
}
async function failed(err) {
    showError(explain(err));
    if (await load()) renderAll(); // la fila pudo cambiar (otra persona de SGN la movió): se vuelve a leer la lista
}
async function doStatus(row, status) {
    if (status === 'published' && isSensitive(row.topic) && !row.reviewedBy) { showError(explainCode('REVIEW')); return; }
    if (status !== 'review') {
        const name = shortTitle(row);
        const ok = await confirmDialog({
            title: t(status === 'published' ? 'admin.tpsDlgPublishTitle' : 'admin.tpsDlgUnpublishTitle', { name }),
            text: t(status === 'published' ? 'admin.tpsDlgPublishText' : 'admin.tpsDlgUnpublishText'),
            yesLabel: t(status === 'published' ? 'admin.fesDlgPublishYes' : 'admin.fesDlgUnpublishYes'),
        });
        if (!ok) return;
    }
    try { await call('POST', `${API}/${row.id}/status`, { status }); await afterChange(`admin.tpsDone_${status}`); } catch (err) { await failed(err); }
}
async function doRemove(row) {
    const ok = await confirmDialog({ title: t('admin.tpsDlgRemoveTitle', { name: shortTitle(row) }), text: t(row.status === 'published' ? 'admin.tpsDlgRemoveLive' : 'admin.tpsDlgRemoveText'), yesLabel: t('admin.fesDlgRemoveYes'), danger: true });
    if (!ok) return;
    try { await call('DELETE', `${API}/${row.id}`); await afterChange('admin.tpsDone_removed'); } catch (err) { await failed(err); }
}

// ---- «Importar de Excel» y la plantilla ----------------------------------------------------------------------------------------------------------------
function templateFile() {
    const X = window.SimpleXlsx;
    const head = IMPORT_HEAD.map((k) => t(`admin.tpsTplHead_${k}`));
    const help = [[t('admin.tpsTplHelp1')], [t('admin.tpsTplHelp2')], [t('admin.tpsTplHelp3')]];
    const bytes = X.writeXlsx([
        { name: t('admin.tpsTplSheet'), rows: [head], widths: head.map((h) => Math.max(18, h.length + 4)), headerRow: true },
        { name: t('admin.tpsTplHelp'), rows: help, widths: [110] },
    ]);
    return new File([bytes], `${t('admin.tpsTplFile')}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function downloadTemplate() {
    if (!window.SimpleXlsx) { showError(t('admin.tpsImportUnreadable')); return; }
    const file = templateFile();
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function showImportResult(out) {
    const box = $('tp-import-result');
    const parts = [];
    if (out.created) parts.push(`<strong>${esc(t(out.created === 1 ? 'admin.tpsDone_imported1' : 'admin.tpsDone_imported', { n: out.created }))}</strong>`);
    if (out.errors && out.errors.length) {
        parts.push(`<span class="fe-bad">${esc(t('admin.tpsImportErrors', { n: out.errors.length }))}</span><ul>${out.errors.slice(0, 12).map((e) => `<li>${esc(t('admin.tpsImportRowErr', { row: e.row, msg: explainCode(e.code) }))}</li>`).join('')}</ul>`);
    }
    box.innerHTML = parts.join('');
    box.hidden = !parts.length;
}
async function importFile(file) {
    showError(''); $('tp-import-result').hidden = true;
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showError(t('admin.tpsImportBig')); return; }
    if (!/\.xlsx$/i.test(file.name) || !window.SimpleXlsx) { showError(t('admin.tpsImportUnreadable')); return; }
    let matrix;
    try { matrix = await window.SimpleXlsx.readXlsx(await file.arrayBuffer()); } catch (err) { console.error('Consejos: no se pudo leer el archivo', err); showError(t('admin.tpsImportUnreadable')); return; }
    try {
        const out = await call('POST', `${API}/import`, { rows: matrix });
        showImportResult(out);
        await load(); renderAll();
        if (out.created) Dashboard.showToast(t(out.created === 1 ? 'admin.tpsDone_imported1' : 'admin.tpsDone_imported', { n: out.created }), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- el editor -----------------------------------------------------------------------------------------------------------------------------------------
const lim = (key, fallback) => (state.limits && state.limits[key]) || fallback;
const lines = (arr) => (arr || []).join('\n');
const sideForm = (s) => ({ title: s.title || '', body: s.body || '', materials: lines(s.materials), steps: lines(s.steps), watch: s.watch || '' });
function newForm() {
    return { id: 0, status: 'draft', kind: 'tip', topic: 'life', sub: '', stages: [], featureDate: '', reviewedBy: '', isExample: false, es: sideForm({}), en: sideForm({}) };
}
function formFrom(p) {
    return { id: p.id, status: p.status, kind: p.kind, topic: p.topic, sub: p.sub || '', stages: (p.stages || []).slice(), featureDate: p.featureDate || '', reviewedBy: p.reviewedBy || '', isExample: !!p.isExample, es: sideForm(p.es), en: sideForm(p.en) };
}
const toList = (text) => String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);
const subsOf = (topic) => (state.catalog.topics.find((x) => x.key === topic) || { subs: [] }).subs;
function kindCards(form) {
    const pick = (id) => { const on = form.kind === id; return `<button type="button" class="fe-level pick${on ? ' on' : ''}" data-kind="${id}" aria-pressed="${on ? 'true' : 'false'}"><strong>${esc(t(`admin.tpsKind_${id}`))}</strong><span>${esc(t(`admin.tpsKindHint_${id}`))}</span>${on ? `<em class="fe-level-tag">${esc(t('admin.tpsKindPicked'))}</em>` : ''}</button>`; };
    return `<div class="fe-levels tp-kinds" role="group" aria-label="${esc(t('admin.tpsSecKind'))}">${(state.catalog.kinds.length ? state.catalog.kinds : ['tip', 'steps']).map(pick).join('')}</div>`;
}
function subOptions(form) {
    return [`<option value="">${esc(t('admin.tpsSubNone'))}</option>`, ...subsOf(form.topic).map((s) => `<option value="${esc(s)}"${form.sub === s ? ' selected' : ''}>${esc(t(`admin.tpsSub_${s}`))}</option>`)].join('');
}
function sideFields(form, side) {
    const f = form[side];
    const tmax = lim('title', 120);
    const bmax = lim('body', 1200);
    const ph = side === 'en' ? (k) => ` placeholder="${esc(form.es[k])}"` : () => '';
    const steps = form.kind === 'steps';
    return `<div class="admin-field"><label for="tp-${side}-title">${esc(t('admin.tpsLabelTitle'))}</label><input type="text" id="tp-${side}-title" data-side="${side}" data-key="title" maxlength="${tmax}" autocomplete="off" value="${esc(f.title)}"${ph('title')}></div>
        <div class="admin-field"><label for="tp-${side}-body">${esc(t('admin.tpsLabelBody'))}</label><textarea id="tp-${side}-body" data-side="${side}" data-key="body" rows="${steps ? 3 : 6}" maxlength="${bmax}" autocomplete="off"${ph('body')}>${esc(f.body)}</textarea><p class="admin-hint tp-counter" id="tp-${side}-body-count"></p></div>
        ${steps ? `<div class="admin-field"><label for="tp-${side}-materials">${esc(t('admin.tpsLabelMaterials'))}</label><textarea id="tp-${side}-materials" data-side="${side}" data-key="materials" rows="3" autocomplete="off"${ph('materials')}>${esc(f.materials)}</textarea><p class="admin-hint">${esc(t('admin.tpsPerLine'))}</p></div>
        <div class="admin-field"><label for="tp-${side}-steps">${esc(t('admin.tpsLabelSteps'))}</label><textarea id="tp-${side}-steps" data-side="${side}" data-key="steps" rows="6" autocomplete="off"${ph('steps')}>${esc(f.steps)}</textarea><p class="admin-hint">${esc(t('admin.tpsPerLine'))}</p></div>
        <div class="admin-field"><label for="tp-${side}-watch">${esc(t('admin.tpsLabelWatch'))}</label><input type="text" id="tp-${side}-watch" data-side="${side}" data-key="watch" maxlength="${lim('watch', 240)}" autocomplete="off" value="${esc(f.watch)}"${ph('watch')}></div>` : ''}`;
}
function editorHtml(form) {
    const isNew = !form.id;
    const canPublish = !!(state.can.edit && state.can.publish);
    const saveLabel = form.status === 'published' ? t('admin.tpsSaveChanges') : t('admin.tpsSaveDraft');
    const saveHelp = form.status === 'published' ? 'tps_save_changes' : 'tps_save_draft';
    const noLeaf = ` disabled title="${esc(t('admin.fesNoLeaf'))}"`;
    const sensitive = isSensitive(form.topic);
    return `<div class="fe-edit-head">
            <button type="button" class="btn btn-secondary" id="tp-back" data-help-key="tps_back"><i class="bx bx-arrow-back" aria-hidden="true"></i> ${esc(t('admin.fesBack'))}</button>
            <h3>${esc(t(isNew ? 'admin.tpsEditNew' : 'admin.tpsEditTitle'))}</h3>
            ${isNew ? '' : `<span class="fe-pill fe-pill-${form.status === 'published' ? 'on' : 'draft'}">${esc(t(`admin.tpsStatus_${form.status}`))}</span>`}
            ${form.isExample ? `<span class="tp-ex">${esc(t('admin.tpsExampleTag'))}</span>` : ''}
        </div>
        ${form.status === 'published' ? `<p class="exp-note">${esc(t('admin.tpsLiveNote'))}</p>` : ''}
        <p class="admin-error" id="tp-form-error" role="alert" hidden></p>
        <div class="fe-edit-grid">
            <div class="fe-form">
                <section class="fe-sec" data-help-key="tps_kind"><h4>${esc(t('admin.tpsSecKind'))}</h4>${kindCards(form)}</section>
                <section class="fe-sec" data-help-key="tps_where"><h4>${esc(t('admin.tpsSecWhere'))}</h4>
                    <div class="tp-row2">
                        <div class="admin-field"><label for="tp-topic">${esc(t('admin.tpsLabelTopic'))}</label><select id="tp-topic">${state.catalog.topics.map((x) => `<option value="${esc(x.key)}"${form.topic === x.key ? ' selected' : ''}>${esc(t(`admin.tpsTopic_${x.key}`))}</option>`).join('')}</select></div>
                        <div class="admin-field"><label for="tp-sub">${esc(t('admin.tpsLabelSub'))}</label><select id="tp-sub">${subOptions(form)}</select></div>
                    </div>
                    <fieldset class="tp-stages"><legend>${esc(t('admin.tpsLabelStages'))}</legend>${state.catalog.stages.map((s) => `<label class="tp-check"><input type="checkbox" data-stage="${esc(s)}"${form.stages.includes(s) ? ' checked' : ''}><span>${esc(t(`admin.tpsStage_${s}`))}</span></label>`).join('')}</fieldset>
                    <p class="admin-hint">${esc(t('admin.tpsStagesHint'))}</p>
                </section>
                <section class="fe-sec" data-help-key="tps_texts"><h4>${esc(t('admin.tpsSecEs'))}</h4>${sideFields(form, 'es')}
                    <p class="admin-hint">${esc(t('admin.tpsTextHint', { title: lim('title', 120), body: lim('body', 1200) }))}</p></section>
                <section class="fe-sec" data-help-key="tps_texts"><h4>${esc(t('admin.tpsSecEn'))}</h4>${sideFields(form, 'en')}</section>
                <section class="fe-sec"><h4>${esc(t('admin.tpsSecExtra'))}</h4>
                    <div class="admin-field" data-help-key="tps_feature"><label for="tp-feature">${esc(t('admin.tpsLabelFeature'))}</label><input type="date" id="tp-feature" value="${esc(form.featureDate)}"><p class="admin-hint">${esc(t('admin.tpsFeatureHint'))}</p></div>
                    <div class="admin-field" data-help-key="tps_reviewed"><label for="tp-reviewed">${esc(t('admin.tpsLabelReviewed'))}</label><input type="text" id="tp-reviewed" maxlength="${lim('reviewer', 60)}" autocomplete="off" value="${esc(form.reviewedBy)}"><p class="admin-hint${sensitive ? ' fe-bad' : ''}" id="tp-reviewed-hint">${esc(t(sensitive ? 'admin.tpsReviewedNeeded' : 'admin.tpsReviewedHint'))}</p></div>
                </section>
            </div>
            <aside class="fe-preview-col" data-help-key="tps_preview"><h4>${esc(t('admin.tpsPreviewTitle'))}</h4><div id="tp-preview"></div><p class="admin-hint">${esc(t('admin.tpsPreviewHint'))}</p></aside>
        </div>
        <div class="admin-form-actions">
            <button type="button" class="btn btn-secondary" id="tp-cancel">${esc(t('admin.fesCancel'))}</button>
            <button type="button" class="btn${form.status === 'published' ? '' : ' btn-secondary'}" id="tp-save" data-help-key="${saveHelp}"${state.can.edit ? '' : noLeaf}>${esc(saveLabel)}</button>
            ${form.status === 'draft' ? `<button type="button" class="btn btn-secondary" id="tp-review" data-help-key="tps_save_review"${canPublish ? '' : noLeaf}>${esc(t('admin.tpsSaveReview'))}</button>` : ''}
            ${form.status === 'published' ? '' : `<button type="button" class="btn" id="tp-publish" data-help-key="tps_save_publish"${canPublish ? '' : noLeaf}>${esc(t('admin.tpsSavePublish'))}</button>`}
        </div>`;
}
// Los minutos de lectura: las mismas palabras y la misma cuenta que el servidor (170 palabras por minuto)
function minutesOf(side) {
    const words = [side.title, side.body, side.watch, ...toList(side.materials), ...toList(side.steps)].join(' ').split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 170));
}
// La vista previa: así se ve el consejo en el servicio Consejos de la app. Todo el texto va escapado.
function previewHtml(form) {
    const en = isEn();
    const pick = (k) => (en && form.en[k] ? form.en[k] : form.es[k]);
    const side = { title: pick('title'), body: pick('body'), materials: pick('materials'), steps: pick('steps'), watch: pick('watch') };
    const notice = (en ? state.notices.en : state.notices.es) || (en ? state.noticeDefault.en : state.noticeDefault.es) || t('admin.tpsPrevNotice');
    const paras = side.body.split('\n').filter((p) => p.trim());
    const mats = toList(side.materials);
    const steps = toList(side.steps);
    return `<div class="fe-phone"><div class="fe-cele tp-card">
            <span class="fe-cele-cap">${esc(t('admin.tpsPrevCap'))}</span>
            ${side.title ? `<h5 class="tp-ptitle">${esc(side.title)}</h5><p class="tp-pmeta">${esc(t(`admin.tpsKind_${form.kind}`))} · ${esc(t('admin.tpsMinutes', { n: minutesOf(side) }))}${form.isExample ? ` · <b class="tp-ex">${esc(t('admin.tpsExampleTag'))}</b>` : ''}</p>` : `<p class="fe-cele-empty">${esc(t('admin.tpsPrevEmpty'))}</p>`}
            ${paras.map((p) => `<p class="tp-ppar">${esc(p)}</p>`).join('')}
            ${form.kind === 'steps' && mats.length ? `<p class="tp-psec">${esc(t('admin.tpsPrevNeeds'))}</p><ul class="tp-plist">${mats.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
            ${form.kind === 'steps' && steps.length ? `<p class="tp-psec">${esc(t('admin.tpsPrevSteps'))}</p><ol class="tp-plist">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
            ${form.kind === 'steps' && side.watch ? `<p class="tp-pwatch"><b>${esc(t('admin.tpsPrevWatch'))}</b> ${esc(side.watch)}</p>` : ''}
            ${side.title ? `<p class="tp-pnotice">${esc(notice)}</p>` : ''}
            ${side.title && !form.en.title ? `<p class="ph-en"><b>EN</b> <i>${esc(t('admin.tpsPrevEnEmpty'))}</i></p>` : ''}
        </div></div>`;
}
function updatePreview() {
    const form = state.form;
    if (!form) return;
    const box = $('tp-preview');
    if (box) box.innerHTML = previewHtml(form);
    const bmax = lim('body', 1200);
    ['es', 'en'].forEach((side) => {
        const el = $(`tp-${side}-body-count`);
        if (el) el.textContent = `${Array.from(form[side].body).length} / ${bmax}`;
    });
}
function bindEditor() {
    const form = state.form;
    const root = $('tp-edit-view');
    $('tp-back').addEventListener('click', closeEditor);
    $('tp-cancel').addEventListener('click', closeEditor);
    root.querySelectorAll('[data-kind]').forEach((btn) => btn.addEventListener('click', () => {
        if (form.kind === btn.dataset.kind) return;
        form.kind = btn.dataset.kind;
        renderEditor();
        root.querySelector(`[data-kind="${form.kind}"]`)?.focus();
    }));
    $('tp-topic').addEventListener('change', (e) => {
        form.topic = e.target.value;
        if (!subsOf(form.topic).includes(form.sub)) form.sub = '';
        $('tp-sub').innerHTML = subOptions(form);
        const hint = $('tp-reviewed-hint');
        const sensitive = isSensitive(form.topic);
        hint.textContent = t(sensitive ? 'admin.tpsReviewedNeeded' : 'admin.tpsReviewedHint');
        hint.classList.toggle('fe-bad', sensitive);
    });
    $('tp-sub').addEventListener('change', (e) => { form.sub = e.target.value; });
    root.querySelectorAll('[data-stage]').forEach((box) => box.addEventListener('change', () => {
        form.stages = state.catalog.stages.filter((s) => (s === box.dataset.stage ? box.checked : form.stages.includes(s)));
    }));
    root.querySelectorAll('[data-side]').forEach((el) => el.addEventListener('input', () => { form[el.dataset.side][el.dataset.key] = el.value; updatePreview(); }));
    $('tp-feature').addEventListener('input', (e) => { form.featureDate = e.target.value; });
    $('tp-reviewed').addEventListener('input', (e) => { form.reviewedBy = e.target.value; });
    $('tp-save').addEventListener('click', () => save(form.status));
    $('tp-review')?.addEventListener('click', () => save('review'));
    $('tp-publish')?.addEventListener('click', () => save('published'));
}
function renderEditor() {
    const root = $('tp-edit-view');
    root.innerHTML = editorHtml(state.form);
    bindEditor();
    updatePreview();
}
function closeEditor() {
    state.form = null;
    $('tp-edit-view').hidden = true;
    $('tp-edit-view').innerHTML = '';
    $('tp-list-view').hidden = false;
    showFormError('');
}
async function openEditor(id) {
    showError('');
    try {
        if (id) {
            const out = await call('GET', `${API}/${id}`);
            state.form = formFrom(out.tip);
        } else {
            state.form = newForm();
        }
    } catch (err) {
        showError(explain(err));
        if (await load()) renderAll();
        return;
    }
    $('tp-list-view').hidden = true;
    $('tp-edit-view').hidden = false;
    renderEditor();
    $('tp-es-title').focus();
    window.scrollTo({ top: 0 });
}
function bodyFrom(form, status) {
    const side = (s) => ({ title: s.title, body: s.body, materials: form.kind === 'steps' ? toList(s.materials) : [], steps: form.kind === 'steps' ? toList(s.steps) : [], watch: form.kind === 'steps' ? s.watch : '' });
    return { kind: form.kind, topic: form.topic, sub: form.sub, stages: form.stages, es: side(form.es), en: side(form.en), featureDate: form.featureDate, reviewedBy: form.reviewedBy, status };
}
// Lo que se revisa antes de mandar (el servidor lo revisa igual); devuelve el código del error o ''
function checkForm(form, status) {
    if (!form.es.title.trim()) return 'TITLE';
    if (form.kind === 'tip' && !form.es.body.trim()) return 'BODY';
    if (form.kind === 'steps' && !toList(form.es.steps).length) return 'STEPS';
    if (status === 'published' && isSensitive(form.topic) && !form.reviewedBy.trim()) return 'REVIEW';
    return '';
}
async function save(status) {
    const form = state.form;
    if (!form || state.saving) return;
    const bad = checkForm(form, status);
    if (bad) { showFormError(explainCode(bad)); return; }
    state.saving = true;
    ['tp-save', 'tp-review', 'tp-publish'].forEach((id) => { const b = $(id); if (b) b.disabled = true; });
    try {
        const body = bodyFrom(form, status);
        if (form.id) await call('PUT', `${API}/${form.id}`, body); else await call('POST', API, body);
        closeEditor();
        await afterChange(status === 'published' ? 'admin.tpsDone_savedPublished' : (status === 'review' && form.status === 'draft' ? 'admin.tpsDone_review' : 'admin.tpsDone_saved'));
    } catch (err) {
        showFormError(explain(err));
        const canPublish = !!(state.can.edit && state.can.publish);
        ['tp-save', 'tp-review', 'tp-publish'].forEach((id) => { const b = $(id); if (b) b.disabled = id === 'tp-save' ? !state.can.edit : !canPublish; });
    } finally {
        state.saving = false;
    }
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.can = out.can || {};
    state.rows = out.rows || [];
    state.counts = out.counts || {};
    state.today = out.today || '';
    state.todayId = out.todayId || 0;
    state.todayKind = out.todayKind || '';
    state.openAll = out.openAll === true;
    state.notices = out.notices || state.notices;
    state.noticeDefault = out.noticeDefault || state.noticeDefault;
    state.catalog = out.catalog || state.catalog;
    state.limits = out.limits || {};
    state.rows.forEach((r) => { r.showsToday = !!r.showsToday; });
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
    renderCounts();
    renderSettings();
    renderTable();
    applyFilters();
    $('tp-new').disabled = !state.can.edit;
    $('tp-new').title = state.can.edit ? '' : t('admin.fesNoLeaf');
    $('tp-import').disabled = !state.can.edit;
    $('tp-import').title = state.can.edit ? '' : t('admin.fesNoLeaf');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('tp-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('tp-new').addEventListener('click', () => openEditor(0));
    $('tp-template').addEventListener('click', downloadTemplate);
    $('tp-import').addEventListener('click', () => { $('tp-file').value = ''; $('tp-file').click(); });
    $('tp-file').addEventListener('change', (event) => importFile(event.target.files && event.target.files[0]));
    $('tp-switch').addEventListener('change', (event) => doSwitch(event.target.checked));
    $('tp-notice-save').addEventListener('click', saveNotice);
    $('tp-filter-topic').addEventListener('change', (event) => { state.topic = event.target.value; renderTable(); applyFilters(); });
    $('tp-filter-status').addEventListener('change', (event) => { state.status = event.target.value; renderTable(); applyFilters(); });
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
        const role = await Dashboard.initDashboard({ activePage: 'admin-consejos-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderFilterOptions();
        renderAll();
    } catch (err) {
        console.error('Tips screen failed to initialize:', err);
    }
})();
})();
