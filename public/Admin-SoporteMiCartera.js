// ---------------------------------------------------------------------------
// «Soporte de Mi cartera» (Servicio a Cliente, lado SaaS; Pulido de Mi cartera de servicios, Daniel, 2026-12-12): aquí, y SOLO aquí, se restablece el PIN de una persona que lo perdió. Ni el administrador de un
// negocio ni nadie de una compañía puede: la cuenta es de la persona y guarda sus finanzas. Flujo: soporte escribe el celular completo → ve el nombre y el celular ENMASCARADO (••••1234) → marca la casilla
// OBLIGATORIA «Verifiqué su identidad» → «Generar PIN temporal»: 6 números, un solo uso, vence en 24 horas. Se muestra UNA vez en una ventana que no se cierra sola; al cerrarla desaparece de la pantalla (no se
// guarda en ningún lado de este navegador). La persona entra con él y la app le pide elegir un PIN nuevo antes de usar nada. Abajo, el historial: a quién (su número de persona, nunca su celular), quién de soporte y cuándo.
// Datos: GET /api/admin/wallet-support (lista + permisos), POST …/lookup y POST …/reset; historial de cambios en /api/admin/saas-table-changes/soporte-mi-cartera. Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const TABLE_KEY = 'soporte-mi-cartera';
const API = '/api/admin/wallet-support';
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['person', 'state', 'agent', 'createdAt', 'expiresAt', 'usedAt'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const whenText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const state = { canReset: false, hours: 24, perDay: 3, resets: [], found: null, person: null, pending: null, used24: 0, busy: false, verify: null };

// ---- ventanas ----------------------------------------------------------------------------------------------------------------------------------------
// persistent = no se cierra con Esc ni tocando afuera (la ventana del PIN: se muestra una sola vez, no debe perderse por un toque sin querer)
function makeModal(html, persistent) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay exp-overlay';
    overlay.innerHTML = `<div class="modal-panel exp-panel" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(overlay);
    const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape' && !persistent) close(); };
    document.addEventListener('keydown', onKey);
    if (!persistent) overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
    return { overlay, close, $: (sel) => overlay.querySelector(sel) };
}
function confirmBox(title, text, yesLabel) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ws-no">${esc(t('admin.walletCancel'))}</button><button type="button" class="btn" id="ws-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#ws-yes').addEventListener('click', () => finish(true));
        modal.$('#ws-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#ws-no').focus();
    });
}
async function call(method, path, body) {
    const res = await fetch(path, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
// Un error del servidor con su explicación en el idioma de la pantalla (el servidor manda un código; el texto sale de aquí).
function explain(err) {
    const code = err.body && err.body.code;
    const key = `admin.walletErr_${code}`;
    const text = Dashboard.t(key);
    if (code && text !== key) return text;
    if (err.status === 403) return t('admin.walletErr_NO_ACCESS');
    if (err.status === 429) return t('admin.walletErr_RATE_LIMIT');
    return t('admin.walletErr_default');
}
const showError = (message) => { const el = $('ws-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
async function load() {
    try {
        const out = await call('GET', API);
        state.canReset = !!out.canReset; state.hours = out.hours || 24; state.perDay = out.perDay || 3; state.resets = out.resets || []; state.verify = out.verify || null;
        showError('');
    } catch (err) { showError(explain(err)); return false; }
    return true;
}

// ---- la persona encontrada ------------------------------------------------------------------------------------------------------------------------
function renderLookup() {
    $('ws-locked').hidden = state.canReset;
    $('ws-search').disabled = !state.canReset || state.busy;
    $('ws-phone').disabled = !state.canReset;
}
function renderPerson() {
    const box = $('ws-person');
    if (state.found === null) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    if (state.found === false) { box.innerHTML = `<p class="admin-hint">${esc(t('admin.walletNotFound'))}</p>`; return; }
    const p = state.person;
    const facts = [t('admin.walletFactServices', { n: p.services })];
    if (p.lastLoginAt) facts.push(t('admin.walletFactLastLogin', { date: whenText(p.lastLoginAt) }));
    if (p.locked) facts.push(t('admin.walletFactLocked'));
    if (p.mustChangePin) facts.push(t('admin.walletFactMustChange'));
    if (state.pending && state.pending.state === 'pending') facts.push(t('admin.walletFactPending', { date: whenText(state.pending.expiresAt) }));
    facts.push(t('admin.walletFactResets', { n: state.used24, max: state.perDay }));
    const atLimit = state.used24 >= state.perDay;
    box.innerHTML = `<div class="ws-card">
        <div class="ws-card-head"><strong class="ws-name">${esc(p.name)}</strong><span class="ws-masked" data-help-key="wallet_masked">${esc(p.phoneMasked)}</span></div>
        <ul class="ws-facts">${facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
        ${atLimit ? `<p class="admin-error" role="alert">${esc(t('admin.walletErr_TOO_MANY_RESETS'))}</p>` : ''}
        <label class="ws-check" data-help-key="wallet_identity"><input type="checkbox" id="ws-identity"${atLimit ? ' disabled' : ''}> <span>${esc(t('admin.walletIdentity'))}</span></label>
        <p class="admin-hint">${esc(t('admin.walletIdentityHint'))}</p>
        <div class="admin-form-actions"><button type="button" class="btn" id="ws-generate" data-help-key="wallet_generate" disabled>${esc(t('admin.walletGenerate'))}</button></div>
    </div>`;
    $('ws-identity').addEventListener('change', syncGenerate);
    $('ws-generate').addEventListener('click', generate);
    syncGenerate();
}
function syncGenerate() {
    const btn = $('ws-generate'); const check = $('ws-identity');
    if (btn && check) btn.disabled = !state.canReset || !check.checked || state.busy;
}
async function search() {
    const phone = $('ws-phone').value.replace(/\D+/g, '');
    showError('');
    state.found = null; state.person = null; state.pending = null; renderPerson();
    if (phone.length < 8) { showError(t('admin.walletErr_PHONE')); return; }
    state.busy = true; renderLookup();
    try {
        const out = await call('POST', `${API}/lookup`, { phone });
        state.found = !!out.found;
        if (out.found) { state.person = out.person; state.pending = out.pending || null; state.used24 = out.resetsLast24h || 0; }
        renderPerson();
    } catch (err) { showError(explain(err)); } finally { state.busy = false; renderLookup(); }
}
// El PIN temporal se enseña UNA vez; al cerrar la ventana se borra de la pantalla y de la memoria de esta página.
function showPin(out) {
    let pin = out.pin;
    const modal = makeModal(`<h3>${esc(t('admin.walletPinTitle', { name: out.person.name }))}</h3>
        <p class="exp-note">${esc(t('admin.walletPinNote', { hours: out.hours, date: whenText(out.expiresAt) }))}</p>
        <div class="ws-pin" id="ws-pin-value" data-help-key="wallet_pin" aria-live="polite">${esc(pin)}</div>
        <p class="admin-hint">${esc(t('admin.walletPinOnce'))}</p>
        <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ws-pin-copy">${esc(t('admin.walletPinCopy'))}</button><button type="button" class="btn" id="ws-pin-done">${esc(t('admin.walletPinDone'))}</button></div>`, true);
    modal.$('#ws-pin-copy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(pin); Dashboard.showToast(t('admin.walletPinCopied'), 'success'); } catch { /* sin portapapeles: el PIN está a la vista */ }
    });
    modal.$('#ws-pin-done').addEventListener('click', () => { pin = ''; modal.$('#ws-pin-value').textContent = ''; modal.close(); });
    modal.$('#ws-pin-done').focus();
}
async function generate() {
    const check = $('ws-identity');
    if (!state.person || !check || !check.checked || state.busy) return;
    if (!(await confirmBox(t('admin.walletConfirmTitle'), t('admin.walletConfirmText', { name: state.person.name, hours: state.hours }), t('admin.walletGenerate')))) return;
    showError('');
    state.busy = true; syncGenerate();
    try {
        const out = await call('POST', `${API}/reset`, { personId: state.person.id, identityChecked: check.checked === true });
        state.found = null; state.person = null; state.pending = null;
        $('ws-phone').value = '';
        renderPerson();
        showPin(out);
        Dashboard.showToast(t('admin.walletGenerated'), 'success');
        await load();
        renderRows();
    } catch (err) { showError(explain(err)); } finally { state.busy = false; syncGenerate(); }
}

// ---- la verificación del celular (al final de la pantalla): el interruptor, el proveedor de mensajes y totales anónimos ------------------------------------------------
function renderVerify() {
    const v = state.verify;
    if (!v) return;
    const badge = $('ws-verify-state');
    badge.textContent = t(v.enabled ? 'admin.walletVerifyStateOpen' : 'admin.walletVerifyStateClosed');
    badge.classList.toggle('on', !!v.enabled);
    const btn = $('ws-verify-btn');
    btn.textContent = t(v.enabled ? 'admin.walletVerifyClose' : 'admin.walletVerifyOpen');
    btn.disabled = !v.canToggle || state.busy;
    $('ws-verify-locked').hidden = !!v.canToggle;
    const p = v.provider || {};
    $('ws-verify-provider-text').textContent = p.ready ? (p.testOnly ? t('admin.walletVerifyProviderTest') : t('admin.walletVerifyProviderReady', { name: p.name })) : t('admin.walletVerifyProviderNone');
    const tot = v.totals || {};
    $('ws-verify-totals-list').innerHTML = [['walletVerifyTotalPeople', tot.people], ['walletVerifyTotalVerified', tot.verified], ['walletVerifyTotalDay', tot.sentDay], ['walletVerifyTotalMonth', tot.sentMonth]]
        .map(([key, n]) => `<li>${esc(t(`admin.${key}`))}: <strong>${esc(String(Number(n) || 0))}</strong></li>`).join('');
}
async function toggleVerify() {
    const v = state.verify;
    if (!v || !v.canToggle || state.busy) return;
    const opening = !v.enabled;
    const text = opening ? t(v.provider && v.provider.ready ? 'admin.walletVerifyConfirmOpenText' : 'admin.walletVerifyConfirmOpenNoProvider') : t('admin.walletVerifyConfirmCloseText');
    if (!(await confirmBox(t(opening ? 'admin.walletVerifyConfirmOpenTitle' : 'admin.walletVerifyConfirmCloseTitle'), text, t(opening ? 'admin.walletVerifyOpen' : 'admin.walletVerifyClose')))) return;
    showError('');
    state.busy = true; renderVerify();
    try {
        const out = await call('PUT', `${API}/verify`, { enabled: opening });
        state.verify = out.verify;
        Dashboard.showToast(t(state.verify.enabled ? 'admin.walletVerifyOpened' : 'admin.walletVerifyClosed'), 'success');
        await load();
    } catch (err) { showError(explain(err)); } finally { state.busy = false; renderVerify(); }
}

// ---- la tabla de restablecimientos --------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (esta cuenta no es de ninguna compañía), la pantalla y el momento en que se generó el PIN temporal.
function systemCells(r) {
    const d = new Date(r.createdAt);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.customerService'), colSysModulo: 'SaaS', colSysPantalla: t('menu.saasWalletSupport'), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, values[key], 'col-system'));
}
function actionsCell(r) {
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
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitleRecord'), Dashboard.saasTableChangesLoader(TABLE_KEY, r.id)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    tr.append(
        ...systemCells(r),
        cell('person', t('admin.walletPersonCell', { id: r.personId })), cell('state', t(`admin.walletState_${r.state}`)), cell('agent', r.agent),
        cell('createdAt', whenText(r.createdAt)), cell('expiresAt', whenText(r.expiresAt)), cell('usedAt', r.usedAt ? whenText(r.usedAt) : ''),
        actionsCell(r),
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
function renderRows() {
    const tbody = getTbody();
    tbody.innerHTML = '';
    if (!state.resets.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.resets.forEach((r) => fragment.appendChild(buildRow(r)));
    tbody.appendChild(fragment);
    applyFilters();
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
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('ws-search').addEventListener('click', search);
    $('ws-verify-btn').addEventListener('click', toggleVerify);
    $('ws-phone').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); search(); } });
    // el celular se escribe solo con números (se aceptan espacios y guiones al pegar: se quitan)
    $('ws-phone').addEventListener('input', (event) => { event.target.value = event.target.value.replace(/[^\d\s-]/g, ''); });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderLookup(); renderPerson(); renderRows(); renderVerify(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-soporte-mi-cartera-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderLookup();
        renderRows();
        renderVerify();
    } catch (err) {
        console.error('Soporte de Mi cartera failed to initialize:', err);
    }
})();
})();
