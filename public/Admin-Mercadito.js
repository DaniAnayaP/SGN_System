// ---------------------------------------------------------------------------
// «Mercadito» (UMBRAL › Servicios, lado SaaS; Daniel, 2026-12-22): SGN abre o cierra aquí el servicio «Mercadito» (donde quien lo contrata sube lo que ya no quiere para venderlo o cambiarlo, y compra lo que le guste) para TODAS las
// personas de Umbral (cerrado de fábrica: en Umbral sale «Próximamente») y define sus ajustes (tope de «muchas cosas», repeticiones de «constante», vigencia y artículos no permitidos; todos nacen sin definir).
// Esta pantalla NO muestra personas ni publicaciones y SGN nunca guarda tarjetas ni mueve dinero. El precio, el plan y el mes de prueba se capturan en «Cobro · Mercadito».
// Datos: GET /api/admin/mercadito, PUT /api/admin/mercadito/switch y PUT /api/admin/mercadito/settings (server.js → endMercaditoAdmin.js); historial en /api/admin/saas-table-changes/mercadito-saas.
// Todo valor se pinta como TEXTO (textContent / esc), nunca como HTML. El botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/mercadito';
const TABLE_KEY = 'mercadito-saas';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['state', 'maxItems', 'repeats', 'validity', 'forbidden'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { enabled: false, settings: {}, limits: {}, suggestions: { validityDays: 30, forbidden: [] }, can: {}, loaded: false };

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
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="mk-no" data-help-key="mkt_adm_cancel">${esc(t('admin.mktCancel'))}</button><button type="button" class="btn" id="mk-yes" data-help-key="mkt_adm_confirm">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#mk-yes').addEventListener('click', () => finish(true));
        modal.$('#mk-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#mk-no').focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.mktErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.mktErr_FORBIDDEN');
    const key = `admin.mktErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.mktErr_default') : text;
}
const showError = (message) => { const el = $('mk-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.enabled = !!out.enabled; state.settings = out.settings || {}; state.limits = out.limits || {}; state.suggestions = out.suggestions || state.suggestions; state.can = out.can || {}; state.loaded = true;
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
// Cuántos de los cuatro ajustes siguen sin definir (los vacíos)
function undefinedCount() {
    const s = state.settings || {};
    return ['maxItems', 'constantRepeats', 'validityDays'].filter((k) => s[k] == null).length + (s.forbiddenCount ? 0 : 1);
}

// ---- la tarjeta «Estado de Mercadito» (solo lee lo que ya trae el servidor) ---------------------------------------------------------------------------------
function renderStatus() {
    const list = $('mk-status-list');
    const row = (label, cls, glyph, word) => {
        const li = document.createElement('li');
        const name = document.createElement('span'); name.className = 'ck-status-lbl'; name.textContent = label;
        const pill = document.createElement('span'); pill.className = `lg-fin-state ${cls}`; pill.textContent = `${glyph} ${word}`;
        li.append(name, pill);
        return li;
    };
    const left = undefinedCount();
    list.replaceChildren(
        row(t('admin.mktStRowSwitch'), state.enabled ? 'ok' : 'mu', state.enabled ? '✓' : '○', t(state.enabled ? 'admin.mktOpen' : 'admin.mktClosed')),
        row(t('admin.mktStRowUmbral'), state.enabled ? 'ok' : 'mu', state.enabled ? '✓' : '○', t(state.enabled ? 'admin.mktStUmbralOn' : 'admin.mktStUmbralSoon')),
        row(t('admin.mktStRowSettings'), left ? 'mu' : 'ok', left ? '○' : '✓', left ? t('admin.mktStSettingsSome', { n: left }) : t('admin.mktStSettingsNone')),
    );
    let next;
    if (!state.enabled && !state.can.toggle) next = t('admin.mktStNextNoButton');
    else if (!state.enabled) next = t('admin.mktStNextClosed');
    else next = t('admin.mktStNextOpen');
    $('mk-status-next').textContent = next;
}

// ---- el interruptor global (cerrado de fábrica) --------------------------------------------------------------------------------------------------------
function renderSwitch() {
    const on = state.enabled;
    const badge = $('mk-switch-state');
    badge.textContent = t(on ? 'admin.mktOpen' : 'admin.mktClosed');
    badge.classList.toggle('on', on);
    const btn = $('mk-switch-btn');
    btn.textContent = t(on ? 'admin.mktCloseBtn' : 'admin.mktOpenBtn');
    btn.disabled = !state.can.toggle;
    btn.title = state.can.toggle ? '' : t('admin.mktNoLeaf');
    $('mk-switch-locked').hidden = !!state.can.toggle;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.mktConfirmOpenTitle' : 'admin.mktConfirmCloseTitle'), t(opening ? 'admin.mktConfirmOpenText' : 'admin.mktConfirmCloseText'), t(opening ? 'admin.mktOpenBtn' : 'admin.mktCloseBtn'));
    if (!ok) return;
    try {
        const out = await call('PUT', `${API}/switch`, { enabled: opening });
        state.enabled = !!out.enabled;
        showError('');
        Dashboard.showToast(t(state.enabled ? 'admin.mktOpened' : 'admin.mktClosedToast'), 'success');
        await load();
        renderAll();
    } catch (err) { showError(explain(err)); }
}

// ---- los ajustes (todos nacen sin definir) -------------------------------------------------------------------------------------------------------------
function settingRows() {
    const s = state.settings || {};
    const unset = t('admin.mktUnset');
    const num = (v) => (v == null ? unset : String(v));
    return [
        [t('admin.mktFMax'), num(s.maxItems)],
        [t('admin.mktFRepeats'), num(s.constantRepeats)],
        [t('admin.mktFValidity'), num(s.validityDays)],
        [t('admin.mktFForbidden'), s.forbiddenCount ? t(s.forbiddenCount === 1 ? 'admin.mktForbiddenOne' : 'admin.mktForbiddenMany', { n: s.forbiddenCount }) : t('admin.mktForbiddenEmpty')],
    ];
}
function renderSettings() {
    const left = undefinedCount();
    const badge = $('mk-settings-state');
    badge.textContent = left ? t('admin.mktStSettingsSome', { n: left }) : t('admin.mktStSettingsNone');
    badge.classList.toggle('on', !left);
    const list = $('mk-settings-list');
    list.replaceChildren(...settingRows().map(([label, value]) => {
        const li = document.createElement('li');
        const name = document.createElement('span'); name.className = 'ck-status-lbl'; name.textContent = label;
        const pill = document.createElement('span'); pill.className = 'lg-fin-state'; pill.textContent = value;
        li.append(name, pill);
        return li;
    }));
    const btn = $('mk-settings-btn');
    btn.disabled = !state.can.settings;
    btn.title = state.can.settings ? '' : t('admin.mktNoLeaf');
    $('mk-settings-locked').hidden = !!state.can.settings;
}
function settingsForm() {
    const s = state.settings || {};
    const lim = state.limits || {};
    const sug = state.suggestions || {};
    const val = (v) => (v == null ? '' : String(v));
    const modal = makeModal(`<h3>${esc(t('admin.mktFormTitle'))}</h3>
        <label for="mk-f-max">${esc(t('admin.mktFMax'))}</label>
        <input type="text" id="mk-f-max" inputmode="numeric" autocomplete="off" maxlength="4" value="${esc(val(s.maxItems))}" placeholder="${esc(t('admin.mktUnset'))}">
        <p class="admin-hint">${esc(t('admin.mktFMaxHint', { min: lim.maxItems ? lim.maxItems.min : 2, max: lim.maxItems ? lim.maxItems.max : 9999 }))}</p>
        <label for="mk-f-repeats">${esc(t('admin.mktFRepeats'))}</label>
        <input type="text" id="mk-f-repeats" inputmode="numeric" autocomplete="off" maxlength="2" value="${esc(val(s.constantRepeats))}" placeholder="${esc(t('admin.mktUnset'))}">
        <p class="admin-hint">${esc(t('admin.mktFRepeatsHint', { min: lim.constantRepeats ? lim.constantRepeats.min : 2, max: lim.constantRepeats ? lim.constantRepeats.max : 99 }))}</p>
        <label for="mk-f-validity">${esc(t('admin.mktFValidity'))}</label>
        <input type="text" id="mk-f-validity" inputmode="numeric" autocomplete="off" maxlength="3" value="${esc(val(s.validityDays))}" placeholder="${esc(t('admin.mktUnset'))}">
        <p class="admin-hint">${esc(t('admin.mktFValidityHint', { min: lim.validityDays ? lim.validityDays.min : 1, max: lim.validityDays ? lim.validityDays.max : 365 }))}</p>
        <label for="mk-f-forbidden">${esc(t('admin.mktFForbidden'))}</label>
        <textarea id="mk-f-forbidden" rows="5" autocomplete="off" maxlength="4000">${esc(s.forbidden || '')}</textarea>
        <p class="admin-hint">${esc(t('admin.mktFForbiddenHint', { lines: lim.forbiddenLines || 60, chars: lim.forbiddenLineChars || 60 }))}</p>
        <div class="mk-suggest" data-help-key="mkt_adm_suggest"><strong>${esc(t('admin.mktSuggestTitle'))}</strong>
            <p class="admin-hint">${esc(t('admin.mktSuggestText', { days: sug.validityDays || 30, list: (sug.forbidden || []).join(', ') }))}</p>
            <button type="button" class="btn btn-secondary" id="mk-f-suggest" data-help-key="mkt_adm_suggest_btn">${esc(t('admin.mktSuggestBtn'))}</button></div>
        <div id="mk-f-error" class="admin-error" role="alert" hidden></div>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="mk-f-cancel" data-help-key="mkt_adm_cancel">${esc(t('admin.mktCancel'))}</button><button type="button" class="btn" id="mk-f-save" data-help-key="mkt_adm_save">${esc(t('admin.mktSave'))}</button></div>`);
    modal.$('#mk-f-cancel').addEventListener('click', modal.close);
    modal.$('#mk-f-max').focus();
    // La sugerencia solo llena los campos; nada se guarda hasta pulsar «Guardar»
    modal.$('#mk-f-suggest').addEventListener('click', () => {
        modal.$('#mk-f-validity').value = String(sug.validityDays || 30);
        modal.$('#mk-f-forbidden').value = (sug.forbidden || []).join('\n');
    });
    // Un número entero dentro de su rango, o vacío (= sin definir). Devuelve undefined si no vale.
    const numberOf = (text, range) => {
        const v = text.trim();
        if (!v) return null;
        if (!/^\d{1,4}$/.test(v)) return undefined;
        const n = Number(v);
        return n >= range.min && n <= range.max ? n : undefined;
    };
    modal.$('#mk-f-save').addEventListener('click', async () => {
        const errorEl = modal.$('#mk-f-error');
        const fail = (key) => { errorEl.textContent = t(key); errorEl.hidden = false; };
        const maxItems = numberOf(modal.$('#mk-f-max').value, lim.maxItems || { min: 2, max: 9999 });
        if (maxItems === undefined) return fail('admin.mktErr_MAX_ITEMS');
        const constantRepeats = numberOf(modal.$('#mk-f-repeats').value, lim.constantRepeats || { min: 2, max: 99 });
        if (constantRepeats === undefined) return fail('admin.mktErr_CONSTANT_REPEATS');
        const validityDays = numberOf(modal.$('#mk-f-validity').value, lim.validityDays || { min: 1, max: 365 });
        if (validityDays === undefined) return fail('admin.mktErr_VALIDITY_DAYS');
        modal.$('#mk-f-save').disabled = true;
        errorEl.hidden = true;
        try {
            const out = await call('PUT', `${API}/settings`, { maxItems, constantRepeats, validityDays, forbidden: modal.$('#mk-f-forbidden').value });
            modal.close();
            state.settings = out.settings || state.settings;
            showError('');
            Dashboard.showToast(t(out.changed && out.changed.length ? 'admin.mktSaved' : 'admin.mktSavedNone'), 'success');
            renderAll();
        } catch (err) {
            errorEl.textContent = explain(err);
            errorEl.hidden = false;
            modal.$('#mk-f-save').disabled = false;
        }
    });
}

// ---- la tabla (estado y ajustes; nada de personas ni de publicaciones) ----------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los valores valen para todos), la pantalla y el día de hoy.
function systemCells() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasMercadito'), colSysCentroCostos: '',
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
    // el historial de esta pantalla es el de TODA la tabla (el interruptor y los ajustes), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow() {
    const tr = document.createElement('tr');
    tr.dataset.recordId = 'estado';
    const s = state.settings || {};
    const unset = t('admin.mktUnset');
    tr.append(
        ...systemCells(),
        cell('state', t(state.enabled ? 'admin.mktOpen' : 'admin.mktClosed')),
        cell('maxItems', s.maxItems == null ? unset : s.maxItems),
        cell('repeats', s.constantRepeats == null ? unset : s.constantRepeats),
        cell('validity', s.validityDays == null ? unset : s.validityDays),
        cell('forbidden', s.forbiddenCount ? s.forbiddenCount : t('admin.mktForbiddenEmpty')),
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
    renderSettings();
    renderTable();
    applyFilters();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('mk-switch-btn').addEventListener('click', toggleSwitch);
    $('mk-settings-btn').addEventListener('click', settingsForm);
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-mercadito-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderAll();
    } catch (err) {
        console.error('Mercadito (SaaS) failed to initialize:', err);
    }
})();
})();
