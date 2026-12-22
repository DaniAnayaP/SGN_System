// ---------------------------------------------------------------------------
// Configuración SaaS › Plataforma › «Fichas de acceso» (Daniel, maqueta «Material de apoyo por acceso» 2026-12-02; construido 2026-12-23): donde SGN escribe, UNA sola vez para todas las compañías, la ficha de cada pantalla del sistema y sus 15 preguntas de evaluación
// (3 opciones cada una, una correcta), y donde enciende o apaga las evaluaciones (APAGADAS por omisión: mientras estén apagadas, o una pantalla no tenga ficha publicada, nada se pregunta ni se bloquea). No se publica con menos de 15 preguntas completas.
// Datos: GET/POST/PUT/DELETE /api/admin/material-eval (server.js → materialEvalAdmin.js); historial en /api/admin/saas-table-changes/fichas-acceso-saas.
// Cada botón sin su hoja del árbol (saas-eval-sheets) se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco (menú, barra) lo pone Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/material-eval';
const TABLE_KEY = 'fichas-acceso-saas';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['screen', 'summary'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => localStorage.getItem('lang') === 'en';
const locale = () => (isEn() ? 'en-US' : 'es-MX');
const state = { loaded: false, can: {}, enabled: false, sheets: [], screens: [], missing: 0, limits: { questions: 15, options: 3, summary: 600, question: 200, option: 120 }, q: '', saving: false };
const nameOf = (label) => (label ? (isEn() ? (label.en || label.es) : label.es) : '');
const clip = (text, n) => { const s = String(text || ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

// ---- ventanas ----------------------------------------------------------------------------------------------------------------------------------------
function makeModal(html) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel ev-panel" role="dialog" aria-modal="true">${html}</div>`;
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
    const key = `admin.evsErr_${code}`;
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
        colSysEmpresa: 'SGN', colSysArea: t('menu.saasSgPlatform'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasEvalSheets'), colSysCentroCostos: '',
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
    td.appendChild(iconButton('bx-edit', 'admin.evsActEdit', 'evs_edit', !state.can.edit, () => openEditor(row)));
    td.appendChild(row.published
        ? iconButton('bx-hide', 'admin.evsActRetire', 'evs_publish', !state.can.publish, () => doPublish(row, false))
        : iconButton('bx-upload', 'admin.evsActPublish', 'evs_publish', !state.can.publish || row.questionCount !== state.limits.questions, () => doPublish(row, true), row.questionCount !== state.limits.questions ? t('admin.evsNeed15') : ''));
    td.appendChild(iconButton('bx-trash', 'admin.evsActRemove', 'evs_remove', !state.can.remove, () => doRemove(row)));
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
function buildRow(s) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(s.id);
    const qs = `${s.questionCount} / ${state.limits.questions}`;
    tr.append(...systemCells(s.updatedAt || s.createdAt || ''), cell('screen', nameOf(s.label)), cell('summary', clip((isEn() && s.summary.en) || s.summary.es, 110)), cell('questions', qs), cell('status', t(s.published ? 'admin.evsStatusPub' : 'admin.evsStatusDraft')), actionsCell(s));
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
    return q ? state.sheets.filter((s) => `${nameOf(s.label)} ${s.label.es} ${s.href}`.toLowerCase().includes(q)) : state.sheets;
};
function renderTable() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    const rows = visibleRows();
    $('fa-count').textContent = t('admin.evsCount', { shown: fmtNumber(rows.length), total: fmtNumber(state.sheets.length) });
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
function renderSwitch() {
    const btn = $('fa-switch');
    btn.textContent = t(state.enabled ? 'admin.evsSwitchOff' : 'admin.evsSwitchOn');
    btn.disabled = !state.can.switch;
    btn.title = state.can.switch ? '' : t('admin.fesNoLeaf');
    const note = $('fa-switchnote');
    note.className = `fa-switchnote ${state.enabled ? 'on' : 'off'}`;
    note.innerHTML = `<i class="bx ${state.enabled ? 'bx-check-shield' : 'bx-power-off'}" aria-hidden="true"></i><span>${esc(t(state.enabled ? 'admin.evsNoteOn' : 'admin.evsNoteOff'))}</span>`;
    const miss = $('fa-missing');
    miss.disabled = false;
    miss.textContent = t('admin.evsMissingN', { n: fmtNumber(missingList().length) });
}
const missingList = () => [
    ...state.sheets.filter((s) => !s.published).map((s) => ({ href: s.href, label: s.label, draft: s })),
    ...state.screens.map((s) => ({ href: s.href, label: s.label, where: s.where })),
];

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
    const ok = await confirmDialog({ title: t('admin.evsDlgRemoveTitle', { name: nameOf(row.label) }), text: t('admin.evsDlgRemoveText'), yesLabel: t('admin.fesDlgRemoveYes'), danger: true });
    if (!ok) return;
    try { await call('DELETE', `${API}/${row.id}`); await afterChange('admin.evsDone_removed'); } catch (err) { await failed(err); }
}
async function doPublish(row, on) {
    const ok = await confirmDialog({ title: t(on ? 'admin.evsDlgPublishTitle' : 'admin.evsDlgRetireTitle', { name: nameOf(row.label) }), text: t(on ? 'admin.evsDlgPublishText' : 'admin.evsDlgRetireText'), yesLabel: t(on ? 'admin.evsActPublish' : 'admin.evsActRetire') });
    if (!ok) return;
    try { await call('POST', `${API}/${row.id}/publish`, { published: on }); await afterChange(on ? 'admin.evsDone_published' : 'admin.evsDone_retired'); } catch (err) { await failed(err); }
}
async function doSwitch() {
    const turnOn = !state.enabled;
    const ok = await confirmDialog({ title: t(turnOn ? 'admin.evsDlgOnTitle' : 'admin.evsDlgOffTitle'), text: t(turnOn ? 'admin.evsDlgOnText' : 'admin.evsDlgOffText'), yesLabel: t(turnOn ? 'admin.evsSwitchOn' : 'admin.evsSwitchOff') });
    if (!ok) return;
    try { await call('POST', `${API}/enabled`, { enabled: turnOn }); await afterChange(turnOn ? 'admin.evsDone_on' : 'admin.evsDone_off'); } catch (err) { await failed(err); }
}
// Las pantallas que todavía no tienen una ficha publicada (para saber qué falta documentar); tocar una abre su ficha
function openMissing() {
    const list = missingList();
    const items = list.slice(0, 400).map((m, i) => `<li><button type="button" class="ev-miss-btn" data-i="${i}"><b>${esc(nameOf(m.label))}</b><small>${esc(m.draft ? t('admin.evsMissDraft', { n: m.draft.questionCount, max: state.limits.questions }) : (m.where || []).map(nameOf).join(' · '))}</small></button></li>`).join('');
    const modal = makeModal(`<h3>${esc(t('admin.evsMissingTitle'))}</h3><p class="exp-note">${esc(list.length ? t('admin.evsMissingText', { n: fmtNumber(list.length) }) : t('admin.evsMissingNone'))}</p>
        <ul class="ev-miss-list">${items}</ul>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="fa-miss-close">${esc(t('admin.evsClose'))}</button></div>`);
    modal.$('#fa-miss-close').addEventListener('click', modal.close);
    modal.overlay.querySelectorAll('.ev-miss-btn').forEach((b) => b.addEventListener('click', () => {
        const m = list[Number(b.dataset.i)];
        modal.close();
        if (m.draft) openEditor(m.draft); else openEditor(null, m.href);
    }));
}

// El formulario de una ficha (nueva o para cambiar), en una ventana: el resumen y las 15 preguntas (cada una en su plegable)
async function openEditor(row, presetHref) {
    let sheet = null;
    if (row) {
        try { sheet = (await call('GET', `${API}/${row.id}`)).sheet; } catch (err) { showError(explain(err)); return; }
    }
    const max = state.limits;
    const qs = (sheet && sheet.questions) || [];
    const blocks = [];
    for (let n = 0; n < max.questions; n += 1) {
        const q = qs[n] || { q: { es: '', en: '' }, options: [{ es: '', en: '' }, { es: '', en: '' }, { es: '', en: '' }], correct: -1 };
        const opts = [0, 1, 2].map((i) => {
            const o = q.options[i] || { es: '', en: '' };
            return `<div class="ev-opt"><label class="ev-radio" data-help-key="evs_correct"><input type="radio" name="ev-c-${n}" value="${i}"${q.correct === i ? ' checked' : ''} aria-label="${esc(t('admin.evsCorrect', { n: i + 1 }))}"><span>${esc(t('admin.evsCorrectShort'))}</span></label>
                <input type="text" class="ev-o-es" data-q="${n}" data-o="${i}" maxlength="${max.option}" autocomplete="off" placeholder="${esc(t('admin.evsLabelOptEs', { n: i + 1 }))}" value="${esc(o.es)}">
                <input type="text" class="ev-o-en" data-q="${n}" data-o="${i}" maxlength="${max.option}" autocomplete="off" placeholder="${esc(t('admin.evsLabelOptEn', { n: i + 1 }))}" value="${esc(o.en)}"></div>`;
        }).join('');
        blocks.push(`<details class="ev-q" data-n="${n}"><summary data-help-key="evs_q"><span class="ev-qn">${esc(t('admin.evsQ', { n: n + 1 }))}</span><span class="ev-qs" aria-hidden="true"></span></summary>
            <div class="admin-field"><label>${esc(t('admin.evsLabelQEs'))}</label><input type="text" class="ev-q-es" maxlength="${max.question}" autocomplete="off" value="${esc(q.q.es)}"></div>
            <div class="admin-field"><label>${esc(t('admin.evsLabelQEn'))}</label><input type="text" class="ev-q-en" maxlength="${max.question}" autocomplete="off" value="${esc(q.q.en)}"></div>
            <p class="admin-hint">${esc(t('admin.evsOptionsHint'))}</p>${opts}</details>`);
    }
    const screenField = sheet
        ? `<div class="admin-field"><label>${esc(t('admin.evsLabelScreen'))}</label><p class="ev-screen-fixed"><b>${esc(nameOf(sheet.label))}</b></p></div>`
        : `<div class="admin-field"><label for="ev-screen">${esc(t('admin.evsLabelScreen'))}</label><select id="ev-screen"><option value="">${esc(t('admin.evsScreenPick'))}</option>${state.screens.map((s) => `<option value="${esc(s.href)}"${presetHref === s.href ? ' selected' : ''}>${esc(nameOf(s.label))}${s.where && s.where[0] ? ` — ${esc(nameOf(s.where[0]))}` : ''}</option>`).join('')}</select></div>`;
    const modal = makeModal(`<h3>${esc(t(sheet ? 'admin.evsEditTitle' : 'admin.evsEditNew'))}</h3>
        <p class="admin-error" id="fa-form-error" role="alert" hidden></p>
        ${screenField}
        <div class="admin-field"><label for="ev-sum-es" data-help-key="evs_summary">${esc(t('admin.evsLabelSummaryEs'))}</label><textarea id="ev-sum-es" rows="3" maxlength="${max.summary}" autocomplete="off">${esc(sheet ? sheet.summary.es : '')}</textarea></div>
        <div class="admin-field"><label for="ev-sum-en">${esc(t('admin.evsLabelSummaryEn'))}</label><textarea id="ev-sum-en" rows="3" maxlength="${max.summary}" autocomplete="off">${esc(sheet ? sheet.summary.en : '')}</textarea><p class="admin-hint">${esc(t('admin.evsSummaryHint', { max: max.summary }))}</p></div>
        <div class="ev-progress" id="ev-progress" role="status"></div>
        <div class="ev-qlist">${blocks.join('')}</div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="fa-cancel">${esc(t('admin.fesCancel'))}</button><button type="button" class="btn" id="fa-save" data-help-key="evs_save">${esc(t('admin.evsSave'))}</button></div>`);
    const formError = (message) => { const el = modal.$('#fa-form-error'); el.textContent = message || ''; el.hidden = !message; };
    const read = () => [...modal.overlay.querySelectorAll('.ev-q')].map((d) => {
        const picked = d.querySelector('input[type="radio"]:checked');
        return {
            q: { es: d.querySelector('.ev-q-es').value, en: d.querySelector('.ev-q-en').value },
            options: [0, 1, 2].map((i) => ({ es: d.querySelector(`.ev-o-es[data-o="${i}"]`).value, en: d.querySelector(`.ev-o-en[data-o="${i}"]`).value })),
            correct: picked ? Number(picked.value) : -1,
        };
    });
    const complete = (q) => q.q.es.trim() && q.options.every((o) => o.es.trim()) && q.correct >= 0;
    const refresh = () => {
        const all = read();
        let done = 0;
        modal.overlay.querySelectorAll('.ev-q').forEach((d, n) => {
            const ok = complete(all[n]);
            if (ok) done += 1;
            const mark = d.querySelector('.ev-qs');
            mark.textContent = ok ? '✓' : (all[n].q.es.trim() || all[n].options.some((o) => o.es.trim()) ? '…' : '');
            d.classList.toggle('done', !!ok);
        });
        modal.$('#ev-progress').textContent = t('admin.evsDone', { done, total: max.questions });
    };
    modal.overlay.addEventListener('input', refresh);
    modal.overlay.addEventListener('change', refresh);
    refresh();
    modal.$('#fa-cancel').addEventListener('click', modal.close);
    modal.$('#fa-save').addEventListener('click', async () => {
        if (state.saving) return;
        const href = sheet ? sheet.href : (modal.$('#ev-screen') ? modal.$('#ev-screen').value : '');
        if (!href) { formError(explainCode('EV_SCREEN')); return; }
        const body = { href, summary: { es: modal.$('#ev-sum-es').value, en: modal.$('#ev-sum-en').value }, questions: read() };
        state.saving = true; modal.$('#fa-save').disabled = true;
        try {
            if (sheet) await call('PUT', `${API}/${sheet.id}`, body); else await call('POST', API, body);
            modal.close();
            await afterChange('admin.evsDone_saved');
        } catch (err) {
            formError(explain(err)); modal.$('#fa-save').disabled = false;
        } finally { state.saving = false; }
    });
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.can = out.can || {}; state.enabled = !!out.enabled; state.sheets = out.sheets || []; state.screens = out.screens || []; state.missing = out.missing || 0; state.limits = out.limits || state.limits; state.loaded = true;
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
function renderAll() {
    renderTable();
    applyFilters();
    renderSwitch();
    $('fa-new').disabled = !state.can.edit;
    $('fa-new').title = state.can.edit ? '' : t('admin.fesNoLeaf');
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('fa-refresh').addEventListener('click', async () => { if (await load()) renderAll(); });
    $('fa-new').addEventListener('click', () => openEditor(null));
    $('fa-switch').addEventListener('click', doSwitch);
    $('fa-missing').addEventListener('click', openMissing);
    $('fa-search').addEventListener('input', (event) => { state.q = event.target.value.trim(); renderTable(); applyFilters(); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', renderAll);
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-fichas-acceso-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderAll();
    } catch (err) {
        console.error('Access sheets screen failed to initialize:', err);
    }
})();
})();
