// ---------------------------------------------------------------------------
// UMBRAL › «Frases del día» (Daniel, 2026-12-16), en UMBRAL › Para todos › Administración: el equipo de SGN escribe aquí las frases cortas que ve TODA la gente en «Novedades» de la App 2 (la tarjeta «Frase de hoy» y «Frases anteriores»).
// Una frase puede salir CADA DÍA (las de «cada día» se turnan: una por día, en el orden en que se escribieron), UN DÍA CONCRETO o VARIOS DÍAS SEGUIDOS (hasta 31). Si para un día hay una frase concreta, gana a la rotación; si hay dos, la de menos días y, si empatan, la más nueva.
// Solo las frases PROGRAMADAS las ve la gente. Español obligatorio (hasta 140 letras, sin números largos); inglés opcional (vacío = se muestra el español). Pieza 1: solo las de SGN; las de los negocios y el aviso a la campana vendrán después.
// Datos: GET /api/admin/umbral-phrases, GET …/:id, POST/PUT/DELETE …, POST …/:id/status (server.js → endPhrasesAdmin.js); historial en /api/admin/saas-table-changes/frases-umbral.
// Cada botón sin su hoja del árbol (saas-phrases) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/umbral-phrases';
const TABLE_KEY = 'frases-umbral';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['text', 'theme', 'when', 'status', 'origin'];
const MODES = ['daily', 'day', 'range'];
const STATE_FILTERS = ['today', 'rotation', 'scheduled', 'draft', 'ended'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = { loaded: false, can: {}, rows: [], counts: {}, today: '', todayId: 0, limits: {}, mode: '', status: '', theme: '', themes: [], form: null, saving: false };
// El nombre de una categoría en el idioma de la pantalla (la lista la manda el servidor)
const themeName = (key) => { const th = state.themes.find((x) => x.key === key); return th ? (isEn() ? th.en : th.es) : ''; };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ph-dlg-no">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn${danger ? ' btn-danger' : ''}" id="ph-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#ph-dlg-yes').addEventListener('click', () => finish(true));
        modal.$('#ph-dlg-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#ph-dlg-no').focus();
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
    const key = `admin.phsErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.fesErr_default') : text;
}
const showError = (message) => { const el = $('ph-error'); el.textContent = message || ''; el.hidden = !message; };
const showFormError = (message) => { const el = $('ph-form-error'); if (!el) return; el.textContent = message || ''; el.hidden = !message; if (message) el.scrollIntoView({ block: 'nearest' }); };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
const fmtYmd = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const ymdMs = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
// La frase en el idioma de la pantalla; si falta el inglés, el español
const textOf = (r) => (isEn() && r.texts.en ? r.texts.en : r.texts.es);
const whenText = (r) => {
    if (r.mode === 'daily') return t('admin.phsMode_daily');
    if (r.mode === 'day' || r.startDate === r.endDate) return fmtYmd(r.startDate);
    return `${fmtYmd(r.startDate)} – ${fmtYmd(r.endDate)}`;
};
// Cómo está la frase hoy: se ve hoy, entra en la rotación, está programada (viene o la tapa otra), es borrador o ya pasó
function stateOf(r) {
    if (r.status !== 'published') return 'draft';
    if (r.showsToday) return 'today';
    if (r.mode === 'daily') return 'rotation';
    if (r.endDate && state.today && r.endDate < state.today) return 'ended';
    return 'scheduled';
}
const stateText = (s) => t(`admin.phsState_${s}`);

// ---- los conteos y los filtros -------------------------------------------------------------------------------------------------------------------------
function renderCounts() {
    const c = state.counts || {};
    $('ph-count-published').textContent = fmtNumber(c.published);
    $('ph-count-drafts').textContent = fmtNumber(c.drafts);
    $('ph-count-rotation').textContent = fmtNumber(c.rotation);
    $('ph-count-dated').textContent = fmtNumber(c.scheduled);
    const cur = state.rows.find((r) => r.showsToday);
    const fac = (state.factory || []).find((f) => f.showsToday);
    if (cur) {
        $('ph-today-text').textContent = textOf(cur);
        $('ph-today-sub').textContent = t(cur.mode === 'daily' ? 'admin.phsTodayRotation' : 'admin.phsTodayDated');
    } else if (fac) {
        $('ph-today-text').textContent = isEn() ? fac.en : fac.es;
        $('ph-today-sub').textContent = t('admin.phsTodayFactory');
    } else {
        $('ph-today-text').textContent = t('admin.phsTodayNone');
        $('ph-today-sub').textContent = t('admin.phsTodayNoneSub');
    }
}
// Las frases de fábrica: una lista corta con su interruptor (encendida = entra a la rotación)
function renderFactory() {
    const list = state.factory || [];
    const on = list.filter((f) => f.on).length;
    const shown = state.theme ? list.filter((f) => f.theme === state.theme) : list;
    $('ph-factory-count').textContent = t('admin.phsFactoryCount', { on: fmtNumber(on), total: fmtNumber(list.length) });
    $('ph-factory-on').disabled = !state.can.publish || on === list.length;
    $('ph-factory-off').disabled = !state.can.publish || on === 0;
    const ul = $('ph-factory-list');
    ul.innerHTML = shown.map((f) => {
        const txt = isEn() ? f.en : f.es;
        return `<li class="${f.on ? '' : 'off'}${f.showsToday ? ' today' : ''}" data-key="${esc(f.key)}"><span class="ph-f-txt">${esc(txt)} <small class="admin-hint">· ${esc(themeName(f.theme))}</small></span>${f.showsToday ? `<span class="ph-f-today">${esc(t('admin.phsFactoryToday'))}</span>` : ''}<label class="ph-f-sw"><input type="checkbox" data-factory="${esc(f.key)}" ${f.on ? 'checked' : ''} ${state.can.publish ? '' : 'disabled'} aria-label="${esc(t('admin.phsFactorySwitch', { text: txt }))}"><span>${esc(t(f.on ? 'admin.phsFactoryOn' : 'admin.phsFactoryOff'))}</span></label></li>`;
    }).join('');
    ul.querySelectorAll('input[data-factory]').forEach((box) => box.addEventListener('change', () => doFactory(box.dataset.factory, box.checked)));
}
async function doFactory(key, on) {
    if (key === 'all' && !on) {
        const ok = await confirmDialog({ title: t('admin.phsDlgFactoryOffTitle'), text: t('admin.phsDlgFactoryOffText'), yesLabel: t('admin.phsDlgFactoryOffYes'), danger: true });
        if (!ok) return;
    }
    try { apply(await call('PUT', `${API}/factory/${encodeURIComponent(key)}`, { on })); showError(''); renderAll(); Dashboard.showToast(t(on ? 'admin.phsDone_factoryOn' : 'admin.phsDone_factoryOff'), 'success'); } catch (err) { await failed(err); }
}
function renderFilterOptions() {
    const md = $('ph-filter-mode');
    const st = $('ph-filter-status');
    md.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...MODES.map((m) => `<option value="${m}">${esc(t(`admin.phsMode_${m}`))}</option>`)].join('');
    st.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...STATE_FILTERS.map((s) => `<option value="${s}">${esc(stateText(s))}</option>`)].join('');
    md.value = state.mode;
    st.value = state.status;
    const th = $('ph-filter-theme');
    th.innerHTML = [`<option value="">${esc(t('admin.fesFilterAll'))}</option>`, ...state.themes.map((x) => `<option value="${esc(x.key)}">${esc(themeName(x.key))}</option>`)].join('');
    th.value = state.theme;
}

// ---- la tabla ------------------------------------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (vale para todos), la pantalla y el momento en que se guardó la frase.
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasPhrases'), colSysCentroCostos: '',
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
    td.appendChild(iconButton('bx-edit', 'admin.phsActEdit', 'phs_edit', !state.can.edit, () => openEditor(row.id)));
    if (row.status === 'published') td.appendChild(iconButton('bx-undo', 'admin.phsActUnpublish', 'phs_unpublish', !state.can.publish, () => doStatus(row, 'draft')));
    else td.appendChild(iconButton('bx-send', 'admin.phsActPublish', 'phs_publish', !state.can.publish, () => doStatus(row, 'published')));
    td.appendChild(iconButton('bx-trash', 'admin.phsActRemove', 'phs_remove', !state.can.remove, () => doRemove(row)));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cada frase escrita, programada, retirada o eliminada), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    const s = stateOf(r);
    const cls = s === 'today' ? 'fe-live' : s === 'ended' ? 'fe-dim' : '';
    tr.append(...systemCells(r.updatedAt || r.createdAt || ''), cell('text', textOf(r)), cell('theme', themeName(r.theme)), cell('when', whenText(r)), cell('status', stateText(s), cls), cell('origin', t('admin.phsOrigin_sgn')), actionsCell(r));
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
const visibleRows = () => state.rows.filter((r) => (!state.mode || r.mode === state.mode) && (!state.status || stateOf(r) === state.status) && (!state.theme || r.theme === state.theme));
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
const shortText = (r) => { const s = textOf(r); return s.length > 50 ? `${s.slice(0, 47)}…` : s; };
async function doStatus(row, status) {
    const name = shortText(row);
    const ok = await confirmDialog({
        title: t(status === 'published' ? 'admin.phsDlgPublishTitle' : 'admin.phsDlgUnpublishTitle', { name }),
        text: t(status === 'published' ? 'admin.phsDlgPublishText' : 'admin.phsDlgUnpublishText'),
        yesLabel: t(status === 'published' ? 'admin.fesDlgPublishYes' : 'admin.fesDlgUnpublishYes'),
    });
    if (!ok) return;
    try { await call('POST', `${API}/${row.id}/status`, { status }); await afterChange(status === 'published' ? 'admin.phsDone_published' : 'admin.phsDone_draft'); } catch (err) { await failed(err); }
}
async function doRemove(row) {
    const ok = await confirmDialog({ title: t('admin.phsDlgRemoveTitle', { name: shortText(row) }), text: t(row.status === 'published' ? 'admin.phsDlgRemoveLive' : 'admin.phsDlgRemoveText'), yesLabel: t('admin.fesDlgRemoveYes'), danger: true });
    if (!ok) return;
    try { await call('DELETE', `${API}/${row.id}`); await afterChange('admin.phsDone_removed'); } catch (err) { await failed(err); }
}

// ---- el editor -----------------------------------------------------------------------------------------------------------------------------------------
const lim = (key, fallback) => (state.limits && state.limits[key]) || fallback;
function newForm() {
    return { id: 0, status: 'draft', mode: 'daily', startDate: '', endDate: '', theme: '', texts: { es: '', en: '' } };
}
function formFrom(p) {
    return { id: p.id, status: p.status, mode: p.mode, startDate: p.startDate || '', endDate: p.mode === 'range' ? (p.endDate || '') : '', theme: p.theme || '', texts: { es: p.texts.es || '', en: p.texts.en || '' } };
}
// Cuántos días dura la ventana que se está escribiendo (0 si faltan o están mal las fechas)
function durationDays(form) {
    if (form.mode === 'daily') return 0;
    const a = ymdMs(form.startDate);
    const b = form.mode === 'day' ? a : ymdMs(form.endDate);
    if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
    return Math.round((b - a) / 86400000) + 1;
}
function modeCards(form) {
    const pick = (id) => { const on = form.mode === id; return `<button type="button" class="fe-level pick${on ? ' on' : ''}" data-mode="${id}" aria-pressed="${on ? 'true' : 'false'}"><strong>${esc(t(`admin.phsMode_${id}`))}</strong><span>${esc(t(`admin.phsModeHint_${id}`))}</span>${on ? `<em class="fe-level-tag">${esc(t('admin.phsModePicked'))}</em>` : ''}</button>`; };
    return `<div class="fe-levels" role="group" aria-label="${esc(t('admin.phsSecWhen'))}">${MODES.map(pick).join('')}</div>`;
}
function datesFields(form) {
    if (form.mode === 'daily') return `<p class="admin-hint" id="ph-dur">${esc(t('admin.phsDurDaily'))}</p>`;
    const range = form.mode === 'range';
    return `<div class="ph-dates${range ? ' ph-dates-2' : ''}">
            <div class="admin-field"><label for="ph-start">${esc(t(range ? 'admin.fesFrom' : 'admin.phsDay'))}</label><input type="date" id="ph-start" value="${esc(form.startDate)}"></div>
            ${range ? `<div class="admin-field"><label for="ph-end">${esc(t('admin.phsTo'))}</label><input type="date" id="ph-end" value="${esc(form.endDate)}" min="${esc(form.startDate)}"></div>` : ''}
        </div>
        <p class="admin-hint" id="ph-dur"></p>`;
}
function editorHtml(form) {
    const isNew = !form.id;
    const max = lim('textMax', 140);
    const lockedPublish = !state.can.edit || !state.can.publish;
    const publishNote = !state.can.publish ? ` · ${t('admin.fesNoLeaf')}` : '';
    const saveLabel = form.status === 'published' ? t('admin.fesSaveChanges') : t('admin.fesSaveDraft');
    const saveHelp = form.status === 'published' ? 'phs_save_changes' : 'phs_save_draft';
    return `<div class="fe-edit-head">
            <button type="button" class="btn btn-secondary" id="ph-back" data-help-key="phs_back"><i class="bx bx-arrow-back" aria-hidden="true"></i> ${esc(t('admin.fesBack'))}</button>
            <h3>${esc(t(isNew ? 'admin.phsEditNew' : 'admin.phsEditTitle'))}</h3>
            ${isNew ? '' : `<span class="fe-pill fe-pill-${form.status === 'published' ? 'on' : 'draft'}">${esc(t(form.status === 'published' ? 'admin.phsStatus_published' : 'admin.phsStatus_draft'))}</span>`}
        </div>
        ${form.status === 'published' ? `<p class="exp-note">${esc(t('admin.phsLiveNote'))}</p>` : ''}
        <p class="admin-error" id="ph-form-error" role="alert" hidden></p>
        <div class="fe-edit-grid">
            <div class="fe-form">
                <section class="fe-sec" data-help-key="phs_texts"><h4>${esc(t('admin.phsSecText'))}</h4>
                    <div class="admin-field"><label for="ph-es">${esc(t('admin.phsLabelEs'))}</label><textarea id="ph-es" data-text="es" rows="3" maxlength="${max}" autocomplete="off">${esc(form.texts.es)}</textarea><p class="admin-hint ph-counter" id="ph-es-count"></p></div>
                    <div class="admin-field"><label for="ph-en">${esc(t('admin.phsLabelEn'))}</label><textarea id="ph-en" data-text="en" rows="3" maxlength="${max}" autocomplete="off" placeholder="${esc(form.texts.es)}">${esc(form.texts.en)}</textarea><p class="admin-hint ph-counter" id="ph-en-count"></p></div>
                    <p class="admin-hint">${esc(t('admin.phsTextHint', { max }))}</p>
                    <div class="admin-field"><label for="ph-theme">${esc(t('admin.phsLabelTheme'))}</label><select id="ph-theme"><option value="">${esc(t('admin.phsThemeNone'))}</option>${state.themes.map((x) => `<option value="${esc(x.key)}"${form.theme === x.key ? ' selected' : ''}>${esc(themeName(x.key))}</option>`).join('')}</select></div>
                </section>
                <section class="fe-sec" data-help-key="phs_when"><h4>${esc(t('admin.phsSecWhen'))}</h4>${modeCards(form)}<div id="ph-dates">${datesFields(form)}</div></section>
            </div>
            <aside class="fe-preview-col" data-help-key="phs_preview"><h4>${esc(t('admin.phsPreviewTitle'))}</h4><div id="ph-preview"></div><p class="admin-hint">${esc(t('admin.phsPreviewHint'))}</p></aside>
        </div>
        <div class="admin-form-actions">
            <button type="button" class="btn btn-secondary" id="ph-cancel">${esc(t('admin.fesCancel'))}</button>
            <button type="button" class="btn${form.status === 'published' ? '' : ' btn-secondary'}" id="ph-save" data-help-key="${saveHelp}"${state.can.edit ? '' : ` disabled title="${esc(t('admin.fesNoLeaf'))}"`}>${esc(saveLabel)}</button>
            ${form.status === 'published' ? '' : `<button type="button" class="btn" id="ph-publish" data-help-key="phs_save_publish"${lockedPublish ? ` disabled title="${esc(t('admin.fesNoLeaf'))}"` : ''}>${esc(t('admin.fesPublish') + publishNote)}</button>`}
        </div>`;
}
// La vista previa: así se ve la tarjeta «Frase de hoy» en «Novedades» de la app. Todo el texto va escapado.
function previewHtml(form) {
    const phrase = form.texts.es.trim();
    const en = form.texts.en.trim();
    return `<div class="fe-phone">
            <div class="fe-cele">
                <span class="fe-cele-cap">${esc(t('admin.phsPrevCap'))}</span>
                ${phrase ? `<blockquote class="ph-quote">${esc(phrase)}</blockquote>` : `<p class="fe-cele-empty">${esc(t('admin.phsPrevEmpty'))}</p>`}
                <div class="ph-sign"><span>${esc(t('admin.phsPrevSign'))}</span><span class="fe-cele-chip"><i class="bx bx-share-alt" aria-hidden="true"></i> ${esc(t('admin.phsPrevShare'))}</span></div>
                ${phrase ? `<p class="ph-en"><b>EN</b> ${en ? esc(en) : `<i>${esc(t('admin.phsPrevEnEmpty'))}</i>`}</p>` : ''}
            </div>
        </div>`;
}
function updatePreview() {
    const form = state.form;
    if (!form) return;
    const box = $('ph-preview');
    if (box) box.innerHTML = previewHtml(form);
    const max = lim('textMax', 140);
    [['es', 'ph-es-count'], ['en', 'ph-en-count']].forEach(([side, id]) => {
        const el = $(id);
        if (!el) return;
        const n = Array.from(form.texts[side]).length;
        el.textContent = `${n} / ${max}`;
    });
    const dur = $('ph-dur');
    if (dur && form.mode !== 'daily') {
        const days = durationDays(form);
        const filled = form.mode === 'day' ? !!form.startDate : !!(form.startDate && form.endDate);
        const bad = days > lim('maxDays', 31) || (filled && days === 0);
        dur.textContent = !filled ? t('admin.phsDurNone') : bad ? t(days === 0 ? 'admin.phsErr_RANGE' : 'admin.phsErr_LONG') : t(days === 1 ? 'admin.phsDurOne' : 'admin.phsDurMany', { days });
        dur.classList.toggle('fe-bad', !!bad);
    }
}
function bindEditor() {
    const form = state.form;
    const root = $('ph-edit-view');
    $('ph-back').addEventListener('click', closeEditor);
    $('ph-cancel').addEventListener('click', closeEditor);
    root.querySelectorAll('[data-mode]').forEach((btn) => btn.addEventListener('click', () => {
        if (form.mode === btn.dataset.mode) return;
        form.mode = btn.dataset.mode;
        if (form.mode !== 'range') form.endDate = '';
        renderEditor();
        root.querySelector(`[data-mode="${form.mode}"]`)?.focus();
    }));
    $('ph-start')?.addEventListener('input', (e) => { form.startDate = e.target.value; const end = $('ph-end'); if (end) end.min = form.startDate; updatePreview(); });
    $('ph-end')?.addEventListener('input', (e) => { form.endDate = e.target.value; updatePreview(); });
    root.querySelectorAll('[data-text]').forEach((el) => el.addEventListener('input', () => { form.texts[el.dataset.text] = el.value; updatePreview(); }));
    $('ph-theme').addEventListener('change', (e) => { form.theme = e.target.value; });
    $('ph-save').addEventListener('click', () => save(false));
    $('ph-publish')?.addEventListener('click', () => save(true));
}
function renderEditor() {
    const root = $('ph-edit-view');
    root.innerHTML = editorHtml(state.form);
    bindEditor();
    updatePreview();
}
function closeEditor() {
    state.form = null;
    $('ph-edit-view').hidden = true;
    $('ph-edit-view').innerHTML = '';
    $('ph-list-view').hidden = false;
    showFormError('');
}
async function openEditor(id) {
    showError('');
    try {
        if (id) {
            const out = await call('GET', `${API}/${id}`);
            state.form = formFrom(out.phrase);
        } else {
            state.form = newForm();
        }
    } catch (err) {
        showError(explain(err));
        if (await load()) renderAll();
        return;
    }
    $('ph-list-view').hidden = true;
    $('ph-edit-view').hidden = false;
    renderEditor();
    $('ph-es').focus();
    window.scrollTo({ top: 0 });
}
function bodyFrom(form, publish) {
    const body = { mode: form.mode, startDate: form.mode === 'daily' ? '' : form.startDate, endDate: form.mode === 'range' ? form.endDate : (form.mode === 'day' ? form.startDate : ''), theme: form.theme, texts: { es: form.texts.es, en: form.texts.en } };
    if (publish) body.publish = true;
    return body;
}
// Lo que se revisa antes de mandar (el servidor lo revisa igual); devuelve el código del error o ''
function checkForm(form) {
    if (!form.texts.es.trim()) return 'TEXT';
    if (form.mode === 'daily') return '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.startDate)) return 'DATE';
    if (form.mode === 'range' && !/^\d{4}-\d{2}-\d{2}$/.test(form.endDate)) return 'DATE';
    const days = durationDays(form);
    if (!days) return 'RANGE';
    if (days > lim('maxDays', 31)) return 'LONG';
    return '';
}
async function save(publish) {
    const form = state.form;
    if (!form || state.saving) return;
    const bad = checkForm(form);
    if (bad) { showFormError(t(`admin.phsErr_${bad}`)); return; }
    state.saving = true;
    ['ph-save', 'ph-publish'].forEach((id) => { const b = $(id); if (b) b.disabled = true; });
    try {
        const body = bodyFrom(form, publish);
        if (form.id) await call('PUT', `${API}/${form.id}`, body); else await call('POST', API, body);
        closeEditor();
        await afterChange(publish ? 'admin.phsDone_savedPublished' : 'admin.phsDone_saved');
    } catch (err) {
        showFormError(explain(err));
        ['ph-save', 'ph-publish'].forEach((id) => { const b = $(id); if (b) b.disabled = id === 'ph-save' ? !state.can.edit : !(state.can.edit && state.can.publish); });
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
    state.factory = out.factory || [];
    if (out.themes) state.themes = out.themes;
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
    renderFilterOptions();
    renderCounts();
    renderFactory();
    renderTable();
    applyFilters();
    $('ph-new').disabled = !state.can.edit;
    $('ph-new').title = state.can.edit ? '' : t('admin.fesNoLeaf');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('ph-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('ph-new').addEventListener('click', () => openEditor(0));
    $('ph-factory-on').addEventListener('click', () => doFactory('all', true));
    $('ph-factory-off').addEventListener('click', () => doFactory('all', false));
    $('ph-filter-mode').addEventListener('change', (event) => { state.mode = event.target.value; renderTable(); applyFilters(); });
    $('ph-filter-status').addEventListener('change', (event) => { state.status = event.target.value; renderTable(); applyFilters(); });
    $('ph-filter-theme').addEventListener('change', (event) => { state.theme = event.target.value; renderFactory(); renderTable(); applyFilters(); });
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
        const role = await Dashboard.initDashboard({ activePage: 'admin-frases-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        renderFilterOptions();
        await load();
        renderAll();
    } catch (err) {
        console.error('Phrases of the day screen failed to initialize:', err);
    }
})();
})();
