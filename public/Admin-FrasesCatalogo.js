// ---------------------------------------------------------------------------
// UMBRAL › «Frases» › «Catálogo» (Daniel, 2026-12-21 «catálogo inmenso de frases, poemas y poesía»; construido 2026-12-22, maqueta «Frases: catálogo y frase del día»), en UMBRAL › Frases › Administración:
// el equipo de SGN arma aquí el catálogo que ve quien usa el servicio «Frases» de la App 2 (con su mes de prueba o su contrato): frases, poemas, poesía, refranes y proverbios, cada uno con su autor, sus temas, su fuente y su ESTADO LEGAL.
// REGLA DE ORO: solo lo PUBLICADO con un estado legal permitido (dominio público, cita breve con fuente, con permiso o propia de SGN) lo ve la gente; «Por revisar» no se publica nunca; lo que entra por Excel nace borrador y nada se publica solo.
// Dominio público = el autor falleció hace 100 años o más (regla de México, «[POR CONFIRMAR con el abogado]»). Nunca letras de canciones. Las frases de fábrica del «Frase del día» salen aquí como «Propia de SGN» y solo se leen.
// Datos: GET /api/admin/umbral-frases (con filtros y «Ver más»), GET …/:id, POST/PUT/DELETE …, POST …/:id/status, POST …/import, POST …/publish-drafts (server.js → endFrasesAdmin.js); historial en /api/admin/saas-table-changes/frases-catalogo-umbral.
// Cada botón sin su hoja del árbol (saas-frases-catalog) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/umbral-frases';
const TABLE_KEY = 'frases-catalogo-umbral';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['text', 'author', 'kind', 'themes', 'lang', 'legal', 'status'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const empty = () => ({ kinds: [], legals: [], themes: [], occasions: [], epochs: [], langs: [], names: { kinds: {}, legals: {}, themes: {}, occasions: {}, epochs: {} }, popular: { es: '', en: '' } });
const state = { loaded: false, can: {}, rows: [], counts: {}, authors: [], authorsTruncated: false, catalog: empty(), limits: {}, q: '', legal: '', status: '', kind: '', form: null, saving: false, searchTimer: 0 };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="fr-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="fr-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#fr-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#fr-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#fr-dlg-no').focus();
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
    const key = `admin.frsErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
function explain(err) {
    const code = err.body && err.body.code;
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.fesErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.fesErr_FORBIDDEN');
    return explainCode(code);
}
const showError = (message) => { const el = $('fr-error'); el.textContent = message || ''; el.hidden = !message; };
const showFormError = (message) => { const el = $('fr-form-error'); if (!el) return; el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };

// ---- nombres y formatos ----------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const nameOf = (group, key) => { const n = state.catalog.names[group] && state.catalog.names[group][key]; return n ? (isEn() ? n.en : n.es) : String(key || ''); };
const themesText = (r) => (r.themes && r.themes.length ? r.themes.map((k) => nameOf('themes', k)).join(', ') : '');
const authorText = (r) => r.author || '';
const shortText = (r) => { const s = String(r.text || '').replace(/\s+/g, ' '); return s.length > 50 ? `${s.slice(0, 47)}…` : s; };
// Cómo está el texto: publicado, borrador o de fábrica (se maneja en «Frase del día»)
const stateKey = (r) => (r.legacy ? (r.status === 'published' ? 'legacyOn' : 'legacyOff') : (r.status === 'published' ? 'published' : 'draft'));
const stateText = (r) => t(`admin.frsState_${stateKey(r)}${r.inDaily && r.status === 'published' ? 'Daily' : ''}`);

// ---- los conteos y los filtros -------------------------------------------------------------------------------------------------------------------------
function renderCounts() {
    const c = state.counts || {};
    $('fr-count-published').textContent = fmtNumber(c.published);
    $('fr-count-review').textContent = fmtNumber(c.review);
    $('fr-count-drafts').textContent = fmtNumber(c.drafts);
    $('fr-count-daily').textContent = fmtNumber(c.daily);
    $('fr-count-authors').textContent = fmtNumber(c.authors);
    const shown = state.rows.length;
    $('fr-showing').textContent = t('admin.frsShowing', { shown: fmtNumber(shown), total: fmtNumber(c.matching) });
    $('fr-more').hidden = shown >= (c.matching || 0);
}
function renderFilterOptions() {
    const all = `<option value="">${esc(t('admin.fesFilterAll'))}</option>`;
    $('fr-filter-legal').innerHTML = all + state.catalog.legals.map((k) => `<option value="${esc(k)}">${esc(nameOf('legals', k))}</option>`).join('');
    $('fr-filter-status').innerHTML = all + ['published', 'draft'].map((k) => `<option value="${k}">${esc(t(`admin.frsStatus_${k}`))}</option>`).join('');
    $('fr-filter-kind').innerHTML = all + state.catalog.kinds.map((k) => `<option value="${esc(k)}">${esc(nameOf('kinds', k))}</option>`).join('');
    $('fr-filter-legal').value = state.legal; $('fr-filter-status').value = state.status; $('fr-filter-kind').value = state.kind;
    if (document.activeElement !== $('fr-search')) $('fr-search').value = state.q;
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y el momento en que se guardó el texto.
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasFrasesCatalog'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, !iso || Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
// Un botón de la columna Acciones. Bloqueado (no oculto) si falta su hoja del árbol; su título dice cuál es el caso.
function iconButton(icon, labelKey, helpKey, locked, onClick, why) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey);
    const label = locked ? `${t(labelKey)} · ${why || t('admin.fesNoLeaf')}` : t(labelKey);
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
    const fab = t('admin.frsLegacyWhy');
    td.appendChild(iconButton('bx-edit', 'admin.frsActEdit', 'frs_edit', !state.can.edit || row.legacy, () => openEditor(row.id), row.legacy ? fab : ''));
    if (row.status !== 'published') td.appendChild(iconButton('bx-send', 'admin.frsActPublish', 'frs_publish', !state.can.publish || row.legacy, () => doStatus(row, 'published'), row.legacy ? fab : ''));
    else td.appendChild(iconButton('bx-undo', 'admin.frsActUnpublish', 'frs_unpublish', !state.can.publish || row.legacy, () => doStatus(row, 'draft'), row.legacy ? fab : ''));
    td.appendChild(iconButton('bx-trash', 'admin.frsActRemove', 'frs_remove', !state.can.remove || row.legacy, () => doRemove(row), row.legacy ? fab : ''));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada texto escrito, importado, publicado, retirado o eliminado), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    const live = r.status === 'published' ? 'fe-live' : '';
    tr.append(...systemCells(r.updatedAt || r.createdAt || ''), cell('text', r.text.replace(/\s*\n+\s*/g, ' / ')), cell('author', authorText(r)), cell('kind', nameOf('kinds', r.kind)), cell('themes', themesText(r)), cell('lang', r.lang.toUpperCase()),
        cell('legal', nameOf('legals', r.legal), r.legal === 'review' ? 'fr-legal-review' : ''), cell('status', stateText(r), live), actionsCell(r));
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
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    if (!state.rows.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.rows.forEach((row) => fragment.appendChild(buildRow(row)));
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
async function afterChange(doneKey, params) {
    showError('');
    await load();
    renderAll();
    Dashboard.showToast(t(doneKey, params), 'success');
}
async function failed(err) {
    showError(explain(err));
    if (await load()) renderAll(); // la fila pudo cambiar (otra persona de SGN la movió): se vuelve a leer la lista
}
async function doStatus(row, status) {
    const name = shortText(row);
    const ok = await confirmDialog({
        title: t(status === 'published' ? 'admin.frsDlgPublishTitle' : 'admin.frsDlgUnpublishTitle', { name }),
        text: t(status === 'published' ? 'admin.frsDlgPublishText' : 'admin.frsDlgUnpublishText'),
        yesLabel: t(status === 'published' ? 'admin.fesDlgPublishYes' : 'admin.fesDlgUnpublishYes'),
    });
    if (!ok) return;
    try { await call('POST', `${API}/${row.id}/status`, { status }); await afterChange(`admin.frsDone_${status}`); } catch (err) { await failed(err); }
}
async function doRemove(row) {
    const ok = await confirmDialog({ title: t('admin.frsDlgRemoveTitle', { name: shortText(row) }), text: t(row.status === 'published' ? 'admin.frsDlgRemoveLive' : 'admin.frsDlgRemoveText'), yesLabel: t('admin.fesDlgRemoveYes'), danger: true });
    if (!ok) return;
    try { await call('DELETE', `${API}/${row.id}`); await afterChange('admin.frsDone_removed'); } catch (err) { await failed(err); }
}
// «Publicar los borradores que cumplen»: el servidor publica solo los que cumplen todo lo de su estado legal; los «Por revisar» nunca
async function doPublishDrafts() {
    const ok = await confirmDialog({ title: t('admin.frsDlgBulkTitle'), text: t('admin.frsDlgBulkText'), yesLabel: t('admin.frsDlgBulkYes') });
    if (!ok) return;
    try {
        const out = await call('POST', `${API}/publish-drafts`, { legal: state.legal, kind: state.kind, q: state.q });
        const skipped = Object.entries(out.skipped || {});
        await load(); renderAll();
        const box = $('fr-import-result');
        const parts = [`<strong>${esc(t('admin.frsBulkDone', { n: fmtNumber(out.published) }))}</strong>`];
        if (skipped.length) parts.push(`<span class="fe-bad">${esc(t('admin.frsBulkSkipped', { n: fmtNumber(skipped.reduce((s, [, n]) => s + n, 0)) }))}</span><ul>${skipped.map(([code, n]) => `<li>${esc(`${explainCode(code)} (${n})`)}</li>`).join('')}</ul>`);
        if (out.more) parts.push(`<span>${esc(t('admin.frsBulkMore'))}</span>`);
        box.innerHTML = parts.join(' '); box.hidden = false;
        Dashboard.showToast(t('admin.frsBulkDone', { n: fmtNumber(out.published) }), 'success');
    } catch (err) { await failed(err); }
}

// ---- «Importar de Excel» y la plantilla ----------------------------------------------------------------------------------------------------------------
const IMPORT_HEAD = ['kind', 'lang', 'text', 'author', 'born', 'died', 'authorCountry', 'work', 'workYear', 'source', 'themes', 'occasions', 'epoch', 'country', 'legal'];
function templateFile() {
    const X = window.SimpleXlsx;
    const head = IMPORT_HEAD.map((k) => t(`admin.frsTplHead_${k}`));
    const list = (group) => state.catalog[group].map((k) => nameOf(group, k)).join(', ');
    const help = [[t('admin.frsTplHelp1')], [t('admin.frsTplHelp2')], [t('admin.frsTplHelp3')], [t('admin.frsTplHelp4')], [''],
        [`${t('admin.frsTplHead_kind')}: ${list('kinds')}`], [`${t('admin.frsTplHead_themes')}: ${list('themes')}`], [`${t('admin.frsTplHead_occasions')}: ${list('occasions')}`],
        [`${t('admin.frsTplHead_epoch')}: ${list('epochs')}`], [`${t('admin.frsTplHead_legal')}: ${list('legals')}`], [`${t('admin.frsTplHead_lang')}: Español, English`]];
    const bytes = X.writeXlsx([
        { name: t('admin.frsTplSheet'), rows: [head], widths: head.map((h) => Math.max(18, h.length + 4)), headerRow: true },
        { name: t('admin.frsTplHelp'), rows: help, widths: [110] },
    ]);
    return new File([bytes], `${t('admin.frsTplFile')}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function downloadTemplate() {
    if (!window.SimpleXlsx) { showError(t('admin.frsImportUnreadable')); return; }
    const file = templateFile();
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function showImportResult(out) {
    const box = $('fr-import-result');
    const parts = [];
    if (out.created) parts.push(`<strong>${esc(t(out.created === 1 ? 'admin.frsDone_imported1' : 'admin.frsDone_imported', { n: fmtNumber(out.created) }))}</strong>`);
    if (out.authorsCreated) parts.push(`<span>${esc(t('admin.frsImportAuthors', { n: fmtNumber(out.authorsCreated) }))}</span>`);
    if (out.duplicateCount) parts.push(`<span>${esc(t('admin.frsImportDuplicates', { n: fmtNumber(out.duplicateCount) }))}</span>`);
    if (out.errorCount) {
        parts.push(`<span class="fe-bad">${esc(t('admin.frsImportErrors', { n: fmtNumber(out.errorCount) }))}</span><ul>${(out.errors || []).slice(0, 12).map((e) => `<li>${esc(t('admin.frsImportRowErr', { row: e.row, msg: explainCode(e.code) }))}</li>`).join('')}</ul>`);
    }
    if (out.created) parts.push(`<span>${esc(t('admin.frsImportReview'))}</span>`);
    box.innerHTML = parts.join(' ');
    box.hidden = !parts.length;
}
async function importFile(file) {
    showError(''); $('fr-import-result').hidden = true;
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { showError(t('admin.frsImportBig')); return; }
    if (!/\.xlsx$/i.test(file.name) || !window.SimpleXlsx) { showError(t('admin.frsImportUnreadable')); return; }
    let matrix;
    try { matrix = await window.SimpleXlsx.readXlsx(await file.arrayBuffer()); } catch (err) { console.error('Frases: no se pudo leer el archivo', err); showError(t('admin.frsImportUnreadable')); return; }
    try {
        const out = await call('POST', `${API}/import`, { rows: matrix });
        showImportResult(out);
        await load(); renderAll();
        if (out.created) Dashboard.showToast(t(out.created === 1 ? 'admin.frsDone_imported1' : 'admin.frsDone_imported', { n: fmtNumber(out.created) }), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- el editor -----------------------------------------------------------------------------------------------------------------------------------------
const lim = (key, fallback) => (state.limits && state.limits[key]) || fallback;
function newForm() {
    return { id: 0, status: 'draft', kind: 'frase', lang: 'es', text: '', textEn: '', authorId: 0, authorNote: '', work: '', workYear: '', source: '', legal: 'review', permission: '', epoch: '', country: '', themes: [], occasions: [], inDaily: false };
}
function formFrom(p) {
    return { id: p.id, status: p.status, kind: p.kind, lang: p.lang, text: p.text || '', textEn: p.textEn || '', authorId: p.authorId || 0, authorNote: p.authorNote || '', work: p.work || '', workYear: p.workYear ? String(p.workYear) : '', source: p.source || '', legal: p.legal,
        permission: p.permission || '', epoch: p.epoch || '', country: p.country || '', themes: (p.themes || []).slice(), occasions: (p.occasions || []).slice(), inDaily: !!p.inDaily };
}
function kindCards(form) {
    const pick = (id) => { const on = form.kind === id; return `<button type="button" class="fe-level pick${on ? ' on' : ''}" data-kind="${id}" aria-pressed="${on ? 'true' : 'false'}"><strong>${esc(nameOf('kinds', id))}</strong><span>${esc(t(`admin.frsKindHint_${id}`))}</span>${on ? `<em class="fe-level-tag">${esc(t('admin.frsKindPicked'))}</em>` : ''}</button>`; };
    return `<div class="fe-levels fr-kinds" role="group" aria-label="${esc(t('admin.frsSecKind'))}">${state.catalog.kinds.map(pick).join('')}</div>`;
}
const checks = (group, keys, picked) => keys.map((k) => `<label class="tp-check"><input type="checkbox" data-${group}="${esc(k)}"${picked.includes(k) ? ' checked' : ''}><span>${esc(nameOf(group === 'theme' ? 'themes' : 'occasions', k))}</span></label>`).join('');
function authorOptions(form) {
    const list = state.authors.filter((a) => !a.system);
    return [`<option value="0">${esc(t('admin.frsAuthorNone'))}</option>`, ...list.map((a) => `<option value="${a.id}"${Number(form.authorId) === a.id ? ' selected' : ''}>${esc(a.name)}${a.born || a.died ? ` (${a.born || '?'}–${a.died || '?'})` : ''}</option>`)].join('');
}
function editorHtml(form) {
    const isNew = !form.id;
    const canPublish = !!(state.can.edit && state.can.publish);
    const saveLabel = form.status === 'published' ? t('admin.frsSaveChanges') : t('admin.frsSaveDraft');
    const noLeaf = ` disabled title="${esc(t('admin.fesNoLeaf'))}"`;
    const reviewBlock = form.legal === 'review';
    return `<div class="fe-edit-head">
            <button type="button" class="btn btn-secondary" id="fr-back" data-help-key="frs_back"><i class="bx bx-arrow-back" aria-hidden="true"></i> ${esc(t('admin.fesBack'))}</button>
            <h3>${esc(t(isNew ? 'admin.frsEditNew' : 'admin.frsEditTitle'))}</h3>
            ${isNew ? '' : `<span class="fe-pill fe-pill-${form.status === 'published' ? 'on' : 'draft'}">${esc(t(`admin.frsStatus_${form.status}`))}</span>`}
        </div>
        ${form.status === 'published' ? `<p class="exp-note">${esc(t('admin.frsLiveNote'))}</p>` : ''}
        <p class="admin-error" id="fr-form-error" role="alert" hidden></p>
        <div class="fe-edit-grid">
            <div class="fe-form">
                <section class="fe-sec" data-help-key="frs_kind"><h4>${esc(t('admin.frsSecKind'))}</h4>${kindCards(form)}</section>
                <section class="fe-sec" data-help-key="frs_text"><h4>${esc(t('admin.frsSecText'))}</h4>
                    <div class="admin-field"><label for="fr-lang">${esc(t('admin.frsLabelLang'))}</label><select id="fr-lang">${state.catalog.langs.map((l) => `<option value="${l}"${form.lang === l ? ' selected' : ''}>${l === 'es' ? 'Español' : 'English'}</option>`).join('')}</select></div>
                    <div class="admin-field"><label for="fr-text">${esc(t('admin.frsLabelText'))}</label><textarea id="fr-text" rows="${form.kind === 'poema' || form.kind === 'poesia' ? 12 : 4}" maxlength="${lim('text', 4000)}" autocomplete="off">${esc(form.text)}</textarea><p class="admin-hint fr-counter" id="fr-text-count"></p></div>
                    <div class="admin-field"><label for="fr-text-en">${esc(t('admin.frsLabelTextEn'))}</label><textarea id="fr-text-en" rows="3" maxlength="${lim('text', 4000)}" autocomplete="off">${esc(form.textEn)}</textarea><p class="admin-hint">${esc(t('admin.frsTextEnHint'))}</p></div>
                    <p class="admin-hint">${esc(t('admin.frsTextHint', { max: fmtNumber(lim('text', 4000)) }))}</p>
                </section>
                <section class="fe-sec" data-help-key="frs_author"><h4>${esc(t('admin.frsSecAuthor'))}</h4>
                    <div class="tp-row2">
                        <div class="admin-field"><label for="fr-author">${esc(t('admin.frsLabelAuthor'))}</label><select id="fr-author">${authorOptions(form)}</select>${state.authorsTruncated ? `<p class="admin-hint">${esc(t('admin.frsAuthorsTruncated'))}</p>` : ''}</div>
                        <div class="admin-field"><label for="fr-note">${esc(t('admin.frsLabelNote'))}</label><input type="text" id="fr-note" maxlength="${lim('note', 60)}" autocomplete="off" value="${esc(form.authorNote)}" placeholder="${esc(isEn() ? state.catalog.popular.en : state.catalog.popular.es)}"><p class="admin-hint">${esc(t('admin.frsNoteHint'))}</p></div>
                    </div>
                    <p class="admin-hint"><a href="Admin-FrasesAutores.html" data-help-key="frs_author_link">${esc(t('admin.frsNewAuthorLink'))}</a></p>
                    <div class="tp-row2">
                        <div class="admin-field"><label for="fr-work">${esc(t('admin.frsLabelWork'))}</label><input type="text" id="fr-work" maxlength="${lim('work', 120)}" autocomplete="off" value="${esc(form.work)}"></div>
                        <div class="admin-field"><label for="fr-work-year">${esc(t('admin.frsLabelWorkYear'))}</label><input type="number" id="fr-work-year" min="-3000" max="2100" step="1" inputmode="numeric" value="${esc(form.workYear)}"></div>
                    </div>
                </section>
                <section class="fe-sec" data-help-key="frs_legal"><h4>${esc(t('admin.frsSecLegal'))}</h4>
                    <div class="admin-field"><label for="fr-legal">${esc(t('admin.frsLabelLegal'))}</label><select id="fr-legal">${state.catalog.legals.filter((k) => k !== 'sgn' || form.legal === 'sgn').map((k) => `<option value="${k}"${form.legal === k ? ' selected' : ''}>${esc(nameOf('legals', k))}</option>`).join('')}</select><p class="admin-hint${reviewBlock ? ' fe-bad' : ''}" id="fr-legal-hint">${esc(t(`admin.frsLegalHint_${form.legal}`))}</p></div>
                    <div class="admin-field"><label for="fr-source">${esc(t('admin.frsLabelSource'))}</label><input type="text" id="fr-source" maxlength="${lim('source', 200)}" autocomplete="off" value="${esc(form.source)}"><p class="admin-hint">${esc(t('admin.frsSourceHint'))}</p></div>
                    <div class="admin-field" id="fr-permission-box"${form.legal === 'permission' ? '' : ' hidden'}><label for="fr-permission">${esc(t('admin.frsLabelPermission'))}</label><input type="text" id="fr-permission" maxlength="${lim('permission', 160)}" autocomplete="off" value="${esc(form.permission)}"><p class="admin-hint">${esc(t('admin.frsPermissionHint'))}</p></div>
                    <p class="admin-hint fr-lawyer">${esc(t('admin.frsLawyerNote'))}</p>
                </section>
                <section class="fe-sec" data-help-key="frs_tags"><h4>${esc(t('admin.frsSecTags'))}</h4>
                    <fieldset class="tp-stages"><legend>${esc(t('admin.frsLabelThemes'))}</legend>${checks('theme', state.catalog.themes, form.themes)}</fieldset>
                    <fieldset class="tp-stages"><legend>${esc(t('admin.frsLabelOccasions'))}</legend>${checks('occasion', state.catalog.occasions, form.occasions)}</fieldset>
                    <p class="admin-hint">${esc(t('admin.frsTagsHint', { max: lim('tags', 6) }))}</p>
                    <div class="tp-row2">
                        <div class="admin-field"><label for="fr-epoch">${esc(t('admin.frsLabelEpoch'))}</label><select id="fr-epoch"><option value="">${esc(t('admin.frsEpochAuto'))}</option>${state.catalog.epochs.map((k) => `<option value="${k}"${form.epoch === k ? ' selected' : ''}>${esc(nameOf('epochs', k))}</option>`).join('')}</select></div>
                        <div class="admin-field"><label for="fr-country">${esc(t('admin.frsLabelCountry'))}</label><input type="text" id="fr-country" maxlength="${lim('country', 40)}" autocomplete="off" value="${esc(form.country)}"><p class="admin-hint">${esc(t('admin.frsCountryHint'))}</p></div>
                    </div>
                </section>
                <section class="fe-sec" data-help-key="frs_daily"><h4>${esc(t('admin.frsSecDaily'))}</h4>
                    <label class="tp-check"><input type="checkbox" id="fr-daily"${form.inDaily ? ' checked' : ''}><span>${esc(t('admin.frsLabelDaily'))}</span></label>
                    <p class="admin-hint">${esc(t('admin.frsDailyHint'))}</p>
                </section>
            </div>
            <aside class="fe-preview-col" data-help-key="frs_preview"><h4>${esc(t('admin.frsPreviewTitle'))}</h4><div id="fr-preview"></div><p class="admin-hint">${esc(t('admin.frsPreviewHint'))}</p></aside>
        </div>
        <div class="admin-form-actions">
            <button type="button" class="btn btn-secondary" id="fr-cancel">${esc(t('admin.fesCancel'))}</button>
            <button type="button" class="btn${form.status === 'published' ? '' : ' btn-secondary'}" id="fr-save" data-help-key="${form.status === 'published' ? 'frs_save_changes' : 'frs_save_draft'}"${state.can.edit ? '' : noLeaf}>${esc(saveLabel)}</button>
            ${form.status === 'published' ? '' : `<button type="button" class="btn" id="fr-publish" data-help-key="frs_save_publish"${canPublish ? '' : noLeaf}>${esc(t('admin.frsSavePublish'))}</button>`}
        </div>`;
}
// La vista previa: así se ve el texto en el lector del servicio Frases. Todo el texto va escapado.
function previewHtml(form) {
    const en = isEn();
    const text = (en && form.textEn.trim() ? form.textEn : form.text).trim();
    const author = (state.authors.find((a) => a.id === Number(form.authorId)) || {}).name || form.authorNote.trim();
    const meta = [form.work.trim(), form.workYear].filter(Boolean).join(', ');
    const seal = form.legal === 'review' ? '' : `<span class="fr-seal fr-seal-${esc(form.legal)}">${esc(nameOf('legals', form.legal))}</span>`;
    const tags = [nameOf('kinds', form.kind), ...form.themes.map((k) => nameOf('themes', k))].map((x) => `<span class="fr-chip">${esc(x)}</span>`).join('');
    return `<div class="fe-phone"><div class="fe-cele fr-card">
            <span class="fe-cele-cap">${esc(nameOf('kinds', form.kind))}</span>
            ${text ? `<p class="fr-ptext">${esc(text).replace(/\n/g, '<br>')}</p>` : `<p class="fe-cele-empty">${esc(t('admin.frsPrevEmpty'))}</p>`}
            ${author ? `<p class="fr-pauthor">— ${esc(author)}</p>` : ''}
            ${meta ? `<p class="fr-pmeta">${esc(meta)}</p>` : ''}
            ${seal}
            ${form.source.trim() ? `<p class="fr-psource">${esc(t('admin.frsPrevSource'))} ${esc(form.source.trim())}</p>` : ''}
            <div class="fr-chips">${tags}</div>
            ${form.legal === 'review' ? `<p class="fr-pwarn">${esc(t('admin.frsPrevReview'))}</p>` : ''}
        </div></div>`;
}
function updatePreview() {
    const form = state.form;
    if (!form) return;
    const box = $('fr-preview');
    if (box) box.innerHTML = previewHtml(form);
    const el = $('fr-text-count');
    if (el) el.textContent = `${Array.from(form.text).length} / ${lim('text', 4000)}`;
}
function bindEditor() {
    const form = state.form;
    const root = $('fr-edit-view');
    $('fr-back').addEventListener('click', closeEditor);
    $('fr-cancel').addEventListener('click', closeEditor);
    root.querySelectorAll('[data-kind]').forEach((btn) => btn.addEventListener('click', () => {
        if (form.kind === btn.dataset.kind) return;
        form.kind = btn.dataset.kind;
        renderEditor();
        root.querySelector(`[data-kind="${form.kind}"]`)?.focus();
    }));
    $('fr-lang').addEventListener('change', (e) => { form.lang = e.target.value; });
    $('fr-text').addEventListener('input', (e) => { form.text = e.target.value; updatePreview(); });
    $('fr-text-en').addEventListener('input', (e) => { form.textEn = e.target.value; updatePreview(); });
    $('fr-author').addEventListener('change', (e) => { form.authorId = Number(e.target.value) || 0; updatePreview(); });
    $('fr-note').addEventListener('input', (e) => { form.authorNote = e.target.value; updatePreview(); });
    $('fr-work').addEventListener('input', (e) => { form.work = e.target.value; updatePreview(); });
    $('fr-work-year').addEventListener('input', (e) => { form.workYear = e.target.value; updatePreview(); });
    $('fr-legal').addEventListener('change', (e) => {
        form.legal = e.target.value;
        const hint = $('fr-legal-hint');
        hint.textContent = t(`admin.frsLegalHint_${form.legal}`);
        hint.classList.toggle('fe-bad', form.legal === 'review');
        $('fr-permission-box').hidden = form.legal !== 'permission';
        updatePreview();
    });
    $('fr-source').addEventListener('input', (e) => { form.source = e.target.value; updatePreview(); });
    $('fr-permission').addEventListener('input', (e) => { form.permission = e.target.value; });
    const limit = lim('tags', 6);
    ['theme', 'occasion'].forEach((group) => {
        root.querySelectorAll(`[data-${group}]`).forEach((box) => box.addEventListener('change', () => {
            const key = group === 'theme' ? 'themes' : 'occasions';
            const value = box.dataset[group];
            const next = box.checked ? [...form[key].filter((k) => k !== value), value] : form[key].filter((k) => k !== value);
            if (next.length > limit) { box.checked = false; showFormError(explainCode(group === 'theme' ? 'THEMES' : 'OCCASIONS')); return; }
            form[key] = next; showFormError(''); updatePreview();
        }));
    });
    $('fr-epoch').addEventListener('change', (e) => { form.epoch = e.target.value; });
    $('fr-country').addEventListener('input', (e) => { form.country = e.target.value; });
    $('fr-daily').addEventListener('change', (e) => { form.inDaily = e.target.checked; });
    $('fr-save').addEventListener('click', () => save(form.status));
    $('fr-publish')?.addEventListener('click', () => save('published'));
}
function renderEditor() {
    const root = $('fr-edit-view');
    root.innerHTML = editorHtml(state.form);
    bindEditor();
    updatePreview();
}
function closeEditor() {
    state.form = null;
    $('fr-edit-view').hidden = true;
    $('fr-edit-view').innerHTML = '';
    $('fr-list-view').hidden = false;
    showFormError('');
}
async function openEditor(id) {
    showError('');
    try {
        if (id) {
            const out = await call('GET', `${API}/${id}`);
            state.form = formFrom(out.entry);
        } else {
            state.form = newForm();
        }
    } catch (err) {
        showError(explain(err));
        if (await load()) renderAll();
        return;
    }
    $('fr-list-view').hidden = true;
    $('fr-edit-view').hidden = false;
    renderEditor();
    $('fr-text').focus();
    window.scrollTo({ top: 0 });
}
function bodyFrom(form, status) {
    return { kind: form.kind, lang: form.lang, text: form.text, textEn: form.textEn, authorId: Number(form.authorId) || 0, authorNote: form.authorNote, work: form.work, workYear: form.workYear === '' ? 0 : Number(form.workYear), source: form.source,
        legal: form.legal, permission: form.legal === 'permission' ? form.permission : '', epoch: form.epoch, country: form.country, themes: form.themes, occasions: form.occasions, inDaily: form.inDaily, status };
}
// Lo que se revisa antes de mandar (el servidor lo revisa igual); devuelve el código del error o ''
function checkForm(form, status) {
    if (!form.text.trim()) return 'TEXT';
    if (status === 'published') {
        if (form.legal === 'review') return 'REVIEW';
        if (form.legal !== 'sgn' && !form.source.trim()) return 'SOURCE_REQ';
        if (form.legal === 'permission' && !form.permission.trim()) return 'PERMISSION_REQ';
        if ((form.legal === 'quote' || form.legal === 'public') && !Number(form.authorId) && !form.authorNote.trim()) return 'AUTHOR_REQ';
    }
    return '';
}
async function save(status) {
    const form = state.form;
    if (!form || state.saving) return;
    const bad = checkForm(form, status);
    if (bad) { showFormError(explainCode(bad)); return; }
    state.saving = true;
    ['fr-save', 'fr-publish'].forEach((id) => { const b = $(id); if (b) b.disabled = true; });
    try {
        const body = bodyFrom(form, status);
        if (form.id) await call('PUT', `${API}/${form.id}`, body); else await call('POST', API, body);
        closeEditor();
        await afterChange(status === 'published' ? 'admin.frsDone_savedPublished' : 'admin.frsDone_saved');
    } catch (err) {
        showFormError(explain(err));
        const canPublish = !!(state.can.edit && state.can.publish);
        ['fr-save', 'fr-publish'].forEach((id) => { const b = $(id); if (b) b.disabled = id === 'fr-save' ? !state.can.edit : !canPublish; });
    } finally {
        state.saving = false;
    }
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out, append) {
    state.can = out.can || {};
    state.rows = append ? state.rows.concat(out.rows || []) : (out.rows || []);
    state.counts = out.counts || {};
    state.authors = out.authors || [];
    state.authorsTruncated = !!out.authorsTruncated;
    state.catalog = out.catalog || state.catalog;
    state.limits = out.limits || {};
    state.loaded = true;
}
const queryString = (offset) => {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.legal) p.set('legal', state.legal);
    if (state.status) p.set('status', state.status);
    if (state.kind) p.set('kind', state.kind);
    if (offset) p.set('offset', String(offset));
    const s = p.toString();
    return s ? `?${s}` : '';
};
async function load(append) {
    try {
        apply(await call('GET', `${API}${queryString(append ? state.rows.length : 0)}`), !!append);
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
    const set = (id, ok) => { const el = $(id); el.disabled = !ok; el.title = ok ? '' : t('admin.fesNoLeaf'); };
    set('fr-new', state.can.edit); set('fr-import', state.can.import); set('fr-bulk', state.can.publish);
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

const reload = async () => { if (await load()) renderAll(); };
function wire() {
    $('fr-refresh').addEventListener('click', reload);
    $('fr-new').addEventListener('click', () => openEditor(0));
    $('fr-template').addEventListener('click', downloadTemplate);
    $('fr-import').addEventListener('click', () => { $('fr-file').value = ''; $('fr-file').click(); });
    $('fr-file').addEventListener('change', (event) => importFile(event.target.files && event.target.files[0]));
    $('fr-bulk').addEventListener('click', doPublishDrafts);
    $('fr-more').addEventListener('click', async () => { if (await load(true)) renderAll(); });
    $('fr-filter-legal').addEventListener('change', (event) => { state.legal = event.target.value; reload(); });
    $('fr-filter-status').addEventListener('change', (event) => { state.status = event.target.value; reload(); });
    $('fr-filter-kind').addEventListener('change', (event) => { state.kind = event.target.value; reload(); });
    $('fr-search').addEventListener('input', (event) => { state.q = event.target.value.trim(); clearTimeout(state.searchTimer); state.searchTimer = setTimeout(reload, 350); });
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
        const role = await Dashboard.initDashboard({ activePage: 'admin-frases-catalogo-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderFilterOptions();
        renderAll();
    } catch (err) {
        console.error('Phrases catalog screen failed to initialize:', err);
    }
})();
})();
