// ---------------------------------------------------------------------------
// UMBRAL › «Frases» › «Autores» (2026-12-22; maqueta «Frases: catálogo y frase del día»), en UMBRAL › Frases › Administración: los autores del catálogo de Frases. Cada autor lleva su nombre, años, país, época y una ficha corta (español obligatorio,
// inglés opcional). Un autor solo se enseña a la gente cuando tiene al menos un texto publicado; la ficha NO inventa datos: lo que SGN no escriba queda vacío. Los años de nacimiento y de fallecimiento deciden si un texto puede publicarse como
// «Dominio público» (100 años o más, regla de México, «[POR CONFIRMAR con el abogado]»). No se elimina un autor que todavía tiene textos.
// Datos: GET/POST/PUT/DELETE /api/admin/umbral-frases/authors (server.js → endFrasesAdmin.js); historial en /api/admin/saas-table-changes/frases-autores-umbral.
// Cada botón sin su hoja del árbol (saas-frases-authors) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/umbral-frases/authors';
const TABLE_KEY = 'frases-autores-umbral';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['name', 'years', 'country', 'epoch'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = { loaded: false, can: {}, rows: [], catalog: { epochs: [], names: { epochs: {} } }, limits: {}, q: '', saving: false };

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
function confirmDialog({ title, text, yesLabel, danger }) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="fa-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="fa-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#fa-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#fa-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#fa-dlg-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' || method === 'DELETE' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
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
const showError = (message) => { const el = $('fa-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const epochName = (key) => { const n = state.catalog.names.epochs[key]; return n ? (isEn() ? n.en : n.es) : ''; };
const yearsText = (a) => (a.born || a.died ? `${a.born || '?'} – ${a.died || '?'}` : '');

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasFrasesAuthors'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, !iso || Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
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
    td.appendChild(iconButton('bx-edit', 'admin.frsaActEdit', 'fra_edit', !state.can.edit || row.isSystem, () => openEditor(row), row.isSystem ? t('admin.frsErr_A_SYSTEM') : ''));
    td.appendChild(iconButton('bx-trash', 'admin.frsaActRemove', 'fra_remove', !state.can.remove || row.isSystem || row.entries > 0, () => doRemove(row), row.isSystem ? t('admin.frsErr_A_SYSTEM') : (row.entries > 0 ? t('admin.frsaHasTexts') : '')));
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
function buildRow(a) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(a.id);
    tr.append(...systemCells(a.updatedAt || a.createdAt || ''), cell('name', a.name), cell('years', yearsText(a)), cell('country', a.country), cell('epoch', epochName(a.epoch)), cell('texts', fmtNumber(a.entries)), cell('published', fmtNumber(a.published)), actionsCell(a));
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
const visibleRows = () => {
    const q = state.q.toLowerCase();
    return q ? state.rows.filter((a) => a.name.toLowerCase().includes(q) || a.country.toLowerCase().includes(q)) : state.rows;
};
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const rows = visibleRows();
    $('fa-count').textContent = t('admin.frsaCount', { shown: fmtNumber(rows.length), total: fmtNumber(state.rows.length) });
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

// ---- acciones --------------------------------------------------------------------------------------------------------------------------------------------
async function afterChange(doneKey) {
    showError('');
    await load();
    renderAll();
    Dashboard.showToast(t(doneKey), 'success');
}
async function failed(err) {
    showError(explain(err));
    if (await load()) renderAll();
}
async function doRemove(row) {
    const ok = await confirmDialog({ title: t('admin.frsaDlgRemoveTitle', { name: row.name }), text: t('admin.frsaDlgRemoveText'), yesLabel: t('admin.fesDlgRemoveYes'), danger: true });
    if (!ok) return;
    try { await call('DELETE', `${API}/${row.id}`); await afterChange('admin.frsaDone_removed'); } catch (err) { await failed(err); }
}
// El formulario de un autor (nuevo o para cambiar), en una ventana
function openEditor(row) {
    const a = row || { id: 0, name: '', born: 0, died: 0, country: '', epoch: '', bio: { es: '', en: '' } };
    const bmax = (state.limits && state.limits.bio) || 400;
    const modal = makeModal(`<h3>${esc(t(a.id ? 'admin.frsaEditTitle' : 'admin.frsaEditNew'))}</h3>
        <p class="admin-error" id="fa-form-error" role="alert" hidden></p>
        <div class="admin-field"><label for="fa-name">${esc(t('admin.frsaLabelName'))}</label><input type="text" id="fa-name" maxlength="${(state.limits && state.limits.name) || 80}" autocomplete="off" value="${esc(a.name)}"></div>
        <div class="tp-row2">
            <div class="admin-field"><label for="fa-born">${esc(t('admin.frsaLabelBorn'))}</label><input type="number" id="fa-born" min="-3000" max="2100" step="1" inputmode="numeric" value="${a.born ? esc(a.born) : ''}"></div>
            <div class="admin-field"><label for="fa-died">${esc(t('admin.frsaLabelDied'))}</label><input type="number" id="fa-died" min="-3000" max="2100" step="1" inputmode="numeric" value="${a.died ? esc(a.died) : ''}"></div>
        </div>
        <p class="admin-hint">${esc(t('admin.frsaYearsHint'))}</p>
        <div class="tp-row2">
            <div class="admin-field"><label for="fa-country">${esc(t('admin.frsaLabelCountry'))}</label><input type="text" id="fa-country" maxlength="${(state.limits && state.limits.country) || 40}" autocomplete="off" value="${esc(a.country)}"></div>
            <div class="admin-field"><label for="fa-epoch">${esc(t('admin.frsaLabelEpoch'))}</label><select id="fa-epoch"><option value="">${esc(t('admin.frsaEpochNone'))}</option>${state.catalog.epochs.map((k) => `<option value="${k}"${a.epoch === k ? ' selected' : ''}>${esc(epochName(k))}</option>`).join('')}</select></div>
        </div>
        <div class="admin-field"><label for="fa-bio-es">${esc(t('admin.frsaLabelBioEs'))}</label><textarea id="fa-bio-es" rows="3" maxlength="${bmax}" autocomplete="off">${esc(a.bio.es)}</textarea></div>
        <div class="admin-field"><label for="fa-bio-en">${esc(t('admin.frsaLabelBioEn'))}</label><textarea id="fa-bio-en" rows="3" maxlength="${bmax}" autocomplete="off">${esc(a.bio.en)}</textarea><p class="admin-hint">${esc(t('admin.frsaBioHint', { max: bmax }))}</p></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="fa-cancel">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn" id="fa-save" data-help-key="fra_save">${esc(t('admin.frsaSave'))}</button></div>`);
    const formError = (message) => { const el = modal.$('#fa-form-error'); el.textContent = message || ''; el.hidden = !message; };
    modal.$('#fa-cancel').addEventListener('click', modal.close);
    modal.$('#fa-name').focus();
    modal.$('#fa-save').addEventListener('click', async () => {
        if (state.saving) return;
        const name = modal.$('#fa-name').value.trim();
        if (!name) { formError(explainCode('A_NAME')); return; }
        const num = (id) => { const v = modal.$(id).value.trim(); return v === '' ? 0 : Number(v); };
        const body = { name, born: num('#fa-born'), died: num('#fa-died'), country: modal.$('#fa-country').value, epoch: modal.$('#fa-epoch').value, bio: { es: modal.$('#fa-bio-es').value, en: modal.$('#fa-bio-en').value } };
        state.saving = true; modal.$('#fa-save').disabled = true;
        try {
            if (a.id) await call('PUT', `${API}/${a.id}`, body); else await call('POST', API, body);
            modal.close();
            await afterChange('admin.frsaDone_saved');
        } catch (err) {
            formError(explain(err)); modal.$('#fa-save').disabled = false;
        } finally { state.saving = false; }
    });
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.can = out.can || {}; state.rows = out.authors || []; state.catalog = out.catalog || state.catalog; state.limits = out.limits || {}; state.loaded = true;
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
function renderAll() {
    renderTable();
    applyFilters();
    $('fa-new').disabled = !state.can.edit;
    $('fa-new').title = state.can.edit ? '' : t('admin.fesNoLeaf');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('fa-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('fa-new').addEventListener('click', () => openEditor(null));
    $('fa-search').addEventListener('input', (event) => { state.q = event.target.value.trim(); renderTable(); applyFilters(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', renderAll);
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-frases-autores-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderAll();
    } catch (err) {
        console.error('Phrases authors screen failed to initialize:', err);
    }
})();
})();
