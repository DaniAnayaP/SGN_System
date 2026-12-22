// ---------------------------------------------------------------------------
// UMBRAL › Para todos › «Servicios próximos» (Daniel, 2026-12-22: «el logo en pequeño y al dar clic te mande a qué es, beneficios, etc.»): donde SGN escribe, por servicio que aún no abre, lo que dice la pantalla «Qué es» de la App 2 (Umbral):
// una línea de qué es, hasta tres beneficios y «Cuándo», en español y en inglés, y si su ficha se ve en el Inicio de la gente. QUÉ servicio sale como «Próximamente» NO se decide aquí (lo dice el sistema según sus interruptores).
// Una fila nunca se borra: se oculta su ficha. Todo es texto de UNA línea; la App 2 lo pinta siempre como texto. Mientras un «Qué es» esté vacío o diga «[POR DEFINIR …]», la fila marca «Falta escribir» y la gente solo ve el nombre y «Próximamente».
// Datos: GET /api/admin/soon-texts, POST/PUT …, POST …/:servicio/shown (server.js → endSoonAdmin.js); historial en /api/admin/saas-table-changes/servicios-proximos.
// Cada botón sin su hoja del árbol (saas-soon) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/soon-texts';
const TABLE_KEY = 'servicios-proximos';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['service', 'whatEs', 'whatEn', 'benefitsEs', 'benefitsEn', 'whenEs', 'whenEn', 'shown', 'status'];
const FILTERS = ['', 'missing', 'hidden', 'ready'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { loaded: false, can: {}, rows: [], available: [], limits: {}, filter: '', saving: false };
// El marcador «[POR DEFINIR …]» que deja SGN mientras Daniel no decide cuenta como vacío (igual que en el servidor)
const isMarker = (text) => /^\s*\[\s*(?:por\s+definir|por\s+confirmar|to\s+be\s+(?:defined|confirmed))/i.test(String(text || ''));
const serviceName = (service) => { const key = `admin.soonSvc_${service}`; const name = Dashboard.t(key); return name === key ? service : name; };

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
    const key = `admin.soonErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
const showError = (message) => { const el = $('soon-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const asDate = (iso) => { const d = new Date(iso || ''); return Number.isNaN(d.getTime()) ? null : d; };
// «Completo» o qué idioma falta: siempre ICONO y PALABRA (nunca solo color)
function statusOf(row) {
    if (!row.missingEs && !row.missingEn) return ['ok', 'bx-check-circle', t('admin.soonStatus_ok')];
    if (row.missingEs && row.missingEn) return ['missing', 'bx-pencil', t('admin.soonStatus_missing')];
    return ['half', 'bx-pencil', t(row.missingEs ? 'admin.soonStatus_missingEs' : 'admin.soonStatus_missingEn')];
}
const statusHtml = (row) => { const [cls, icon, text] = statusOf(row); return `<span class="soon-v soon-v-${cls}"><i class="bx ${icon}" aria-hidden="true"></i>${esc(text)}</span>`; };
const shownHtml = (row) => (row.shown
    ? `<span class="soon-v soon-v-ok"><i class="bx bx-show" aria-hidden="true"></i>${esc(t('admin.soonShown_yes'))}</span>`
    : `<span class="soon-v soon-v-off"><i class="bx bx-hide" aria-hidden="true"></i>${esc(t('admin.soonShown_no'))}</span>`);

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
            colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasSoon'), colSysCentroCostos: '',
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
    td.appendChild(iconButton('bx-edit', 'admin.soonActEdit', 'soon_edit', !state.can.edit, () => openEditor(row.service)));
    td.appendChild(row.shown
        ? iconButton('bx-hide', 'admin.soonActHide', 'soon_hide', !state.can.show, () => doShown(row, false))
        : iconButton('bx-show', 'admin.soonActShow', 'soon_show', !state.can.show, () => doShown(row, true)));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada fila creada, editada, oculta o mostrada), no el de una fila
    history.addEventListener('click', (event) => { event.stopPropagation(); Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)); });
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = r.service;
    if (!r.shown) tr.classList.add('soon-off');
    tr.append(...systemCells(r.updatedAt || r.createdAt || ''),
        cell('service', serviceName(r.service)), cell('whatEs', r.whatEs), cell('whatEn', r.whatEn),
        cell('benefitsEs', r.benefitsEs.join(' · ')), cell('benefitsEn', r.benefitsEn.join(' · ')),
        cell('whenEs', r.whenEs), cell('whenEn', r.whenEn),
        htmlCell('shown', shownHtml(r)), htmlCell('status', statusHtml(r)), actionsCell(r));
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
const visibleRows = () => state.rows.filter((r) => {
    if (state.filter === 'missing') return r.missingEs || r.missingEn;
    if (state.filter === 'hidden') return !r.shown;
    if (state.filter === 'ready') return !r.missingEs && !r.missingEn && r.shown;
    return true;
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
function renderCards() {
    $('soon-count-all').textContent = String(state.rows.length);
    $('soon-count-missing').textContent = String(state.rows.filter((r) => r.missingEs || r.missingEn).length);
    $('soon-count-hidden').textContent = String(state.rows.filter((r) => !r.shown).length);
}
function renderFilterOptions() {
    const sel = $('soon-filter');
    sel.innerHTML = FILTERS.map((f) => `<option value="${f}">${esc(t(f ? `admin.soonFilter_${f}` : 'admin.fesFilterAll'))}</option>`).join('');
    sel.value = state.filter;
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
async function doShown(row, shown) {
    try { await call('POST', `${API}/${encodeURIComponent(row.service)}/shown`, { shown }); await afterChange(shown ? 'admin.soonDone_shown' : 'admin.soonDone_hidden'); } catch (err) { await failed(err); }
}

// ---- el editor (una ventana) -----------------------------------------------------------------------------------------------------------------------------
function langBlock(lang, row, lim) {
    const L = lang === 'es' ? 'Es' : 'En';
    const what = row[`what${L}`]; const when = row[`when${L}`]; const benefits = row[`benefits${L}`] || [];
    const input = (id, label, value, max, extra) => `<div class="admin-field"><label for="${id}">${esc(label)}</label><input type="text" id="${id}" maxlength="${max}" autocomplete="off" value="${esc(isMarker(value) ? '' : value)}" placeholder="${esc(isMarker(value) ? t('admin.soonMarkerPlaceholder') : '')}"${extra || ''}></div>`;
    return `<fieldset class="soon-lang"><legend>${esc(t(`admin.soonLang_${lang}`))}</legend>
        ${input(`soon-f-what-${lang}`, t('admin.soonLabelWhat'), what, lim('whatMax', 200))}
        ${[0, 1, 2].map((i) => input(`soon-f-ben-${lang}-${i}`, t('admin.soonLabelBenefit', { n: i + 1 }), benefits[i] || '', lim('benefitMax', 160))).join('')}
        ${input(`soon-f-when-${lang}`, t('admin.soonLabelWhen'), when, lim('whenMax', 80))}
    </fieldset>`;
}
function openEditor(service) {
    showError('');
    const editing = !!service;
    const row = editing ? state.rows.find((r) => r.service === service) : { service: '', whatEs: '', whatEn: '', benefitsEs: [], benefitsEn: [], whenEs: '', whenEn: '' };
    if (!row) return;
    const lim = (key, fallback) => (state.limits && state.limits[key]) || fallback;
    const serviceField = editing
        ? `<p class="soon-fixed"><strong>${esc(serviceName(row.service))}</strong></p>`
        : `<div class="admin-field"><label for="soon-f-service">${esc(t('admin.soonLabelService'))}</label><select id="soon-f-service">${state.available.map((s) => `<option value="${esc(s)}">${esc(serviceName(s))}</option>`).join('')}</select></div>`;
    const modal = makeModal(`<h3>${esc(t(editing ? 'admin.soonDlgTitleEdit' : 'admin.soonDlgTitleNew'))}</h3>
        <p class="admin-error" id="soon-form-error" role="alert" hidden></p>
        ${serviceField}
        <p class="admin-hint">${esc(t('admin.soonHintEmpty'))}</p>
        <div class="soon-langs">${langBlock('es', row, lim)}${langBlock('en', row, lim)}</div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="soon-f-cancel">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn" id="soon-f-save" data-help-key="soon_save">${esc(t('admin.soonSave'))}</button></div>`);
    modal.overlay.firstElementChild.classList.add('soon-dlg');
    const showFormError = (message) => { const el = modal.$('#soon-form-error'); el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };
    modal.$('#soon-f-cancel').addEventListener('click', modal.close);
    const val = (id) => modal.$(`#${id}`).value;
    modal.$('#soon-f-save').addEventListener('click', async () => {
        if (state.saving) return;
        const body = {};
        for (const lang of ['es', 'en']) {
            const L = lang === 'es' ? 'Es' : 'En';
            body[`what${L}`] = val(`soon-f-what-${lang}`);
            body[`when${L}`] = val(`soon-f-when-${lang}`);
            body[`benefits${L}`] = [0, 1, 2].map((i) => val(`soon-f-ben-${lang}-${i}`)).filter((x) => x.trim());
        }
        if (!editing) { body.service = val('soon-f-service'); if (!body.service) { showFormError(t('admin.soonErr_SERVICE')); return; } }
        state.saving = true;
        const save = modal.$('#soon-f-save');
        save.disabled = true;
        try {
            if (editing) await call('PUT', `${API}/${encodeURIComponent(service)}`, body); else await call('POST', API, body);
            modal.close();
            await afterChange('admin.soonDone_saved');
        } catch (err) {
            showFormError(explain(err));
            save.disabled = false;
        } finally {
            state.saving = false;
        }
    });
    (modal.$('#soon-f-service') || modal.$('#soon-f-what-es')).focus();
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.can = out.can || {};
    state.rows = out.rows || [];
    state.available = out.available || [];
    state.limits = out.limits || {};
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
    renderCards();
    renderFilterOptions();
    renderTable();
    applyFilters();
    const canNew = !!state.can.edit && state.available.length > 0;
    $('soon-new').disabled = !canNew;
    $('soon-new').title = !state.can.edit ? t('admin.fesNoLeaf') : state.available.length ? '' : t('admin.soonNoneLeft');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('soon-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('soon-new').addEventListener('click', () => openEditor(''));
    $('soon-filter').addEventListener('change', (event) => { state.filter = event.target.value; renderTable(); applyFilters(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', renderAll);
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-servicios-proximos-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderAll();
    } catch (err) {
        console.error('Upcoming services screen failed to initialize:', err);
    }
})();
})();
