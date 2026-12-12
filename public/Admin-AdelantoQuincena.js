// ---------------------------------------------------------------------------
// «Adelanto de quincena» (Servicio a Cliente, lado SaaS; Oportunidades de Mi cartera, pieza 2; Daniel, 2026-12-12): SGN abre o cierra el servicio (APAGADO por omisión; solo funciona con «Oportunidades para clientes» abierto)
// y fija los tres números de ejemplo: el tope (% de la quincena confirmada), el costo (% del adelanto) y el mínimo. Nada de esto está quemado en el programa.
// SGN solo ve cuentas (cuántos trabajadores, cuántos adelantos en curso): nunca personas ni montos. Datos: GET /api/admin/advance y PUT /api/admin/advance/switch|settings (server.js → endAdvanceAdmin.js);
// historial en /api/admin/saas-table-changes/adelanto-quincena. Cada botón sin su hoja del árbol se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual. El marco de la página viene de Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const API = '/api/admin/advance';
const TABLE_KEY = 'adelanto-quincena';
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const state = { enabled: false, investEnabled: false, can: {}, settings: {}, counts: {}, ranges: null, defaults: {}, loaded: false };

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
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Una pregunta de «¿seguro?» con dos botones; devuelve una promesa con true/false.
function confirmBox(title, text, yesLabel) {
    return new Promise((resolve) => {
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="adv-no">${esc(t('admin.advCancel'))}</button><button type="button" class="btn" id="adv-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#adv-yes').addEventListener('click', () => finish(true));
        modal.$('#adv-no').addEventListener('click', () => finish(false));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish(false); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish(false); } });
        modal.$('#adv-no').focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.advErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.advErr_FORBIDDEN');
    const key = `admin.advErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.advErr_default') : text;
}
const showError = (message) => { const el = $('adv-error'); el.textContent = message || ''; el.hidden = !message; };
const money = (n) => `$${Number(n).toLocaleString(localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX')}`;

function take(out) {
    state.enabled = !!out.enabled; state.investEnabled = !!out.investEnabled; state.can = out.can || {}; state.settings = out.settings || {}; state.counts = out.counts || {};
    state.ranges = out.ranges || null; state.defaults = out.defaults || {}; state.loaded = true;
}
async function load() {
    try { take(await call('GET', API)); showError(''); } catch (err) { showError(explain(err)); return false; }
    return true;
}

// ---- el interruptor (apagado por omisión) ----
function renderSwitch() {
    const on = state.enabled;
    const badge = $('adv-switch-state');
    badge.textContent = t(on ? 'admin.advOpen' : 'admin.advClosed');
    badge.classList.toggle('on', on);
    const btn = $('adv-switch-btn');
    btn.textContent = t(on ? 'admin.advCloseBtn' : 'admin.advOpenBtn');
    btn.disabled = !state.can.toggle;
    btn.title = state.can.toggle ? '' : t('admin.advNoLeaf');
    $('adv-switch-locked').hidden = !!state.can.toggle;
    // el servicio solo funciona si «Oportunidades para clientes» también está abierto
    $('adv-invest-note').hidden = !state.loaded || state.investEnabled;
}
async function toggleSwitch() {
    const opening = !state.enabled;
    const ok = await confirmBox(t(opening ? 'admin.advConfirmOpenTitle' : 'admin.advConfirmCloseTitle'), t(opening ? 'admin.advConfirmOpenText' : 'admin.advConfirmCloseText'), t(opening ? 'admin.advOpenBtn' : 'admin.advCloseBtn'));
    if (!ok) return;
    try {
        take(await call('PUT', `${API}/switch`, { enabled: opening }));
        showError('');
        renderAll();
        Dashboard.showToast(t(state.enabled ? 'admin.advOpened' : 'admin.advClosedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- los tres números de ejemplo ----
function renderSettings() {
    const s = state.settings; const r = state.ranges;
    if (!r) return;
    $('adv-cap').value = s.capPct; $('adv-cap').min = r.capPct[0]; $('adv-cap').max = r.capPct[1];
    $('adv-cost').value = s.costPct; $('adv-min').value = s.minPesos; $('adv-min').min = r.minPesos[0]; $('adv-min').max = r.minPesos[1]; $('adv-min').step = r.stepPesos;
    const can = !!state.can.settings;
    ['adv-cap', 'adv-cost', 'adv-min'].forEach((id) => { $(id).disabled = !can; });
    $('adv-settings-save').disabled = !can;
    $('adv-settings-save').title = can ? '' : t('admin.advNoLeaf');
    $('adv-settings-locked').hidden = can;
    $('adv-defaults').textContent = t('admin.advDefaultsLine', { cap: state.defaults.capPct, cost: state.defaults.costPct, min: money(state.defaults.minPesos) });
}
async function saveSettings(event) {
    event.preventDefault();
    if (!state.can.settings) return;
    try {
        take(await call('PUT', `${API}/settings`, { capPct: $('adv-cap').value, costPct: $('adv-cost').value, minPesos: $('adv-min').value }));
        showError('');
        renderAll();
        Dashboard.showToast(t('admin.advSettingsSaved'), 'success');
    } catch (err) { showError(explain(err)); }
}
function renderCounts() {
    $('adv-counts').textContent = t('admin.advCounts', { workers: state.counts.workers || 0, live: state.counts.live || 0, done: state.counts.deducted || 0 });
}
function renderAll() { renderSwitch(); renderSettings(); renderCounts(); }

function wire() {
    $('adv-switch-btn').addEventListener('click', toggleSwitch);
    $('adv-settings-form').addEventListener('submit', saveSettings);
    $('adv-history').addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('admin.advHistory'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: 'admin-adelanto-quincena-saas' });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        await load();
        renderAll();
    } catch (err) {
        console.error('Adelanto de quincena failed to initialize:', err);
    }
})();
})();
