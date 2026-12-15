// ---------------------------------------------------------------------------
// UMBRAL › «Cobro del servicio» (Daniel, 2026-12-15). UNA página para los 7 servicios de la App 2 (?servicio=finance|invoices|connect|gps|invest|loans|spaces), en el apartado «Administración» de cada uno: el equipo de SGN captura
// lo que la persona ve en la hoja de cobro de su app (plan, precio al mes, días de prueba y «cómo se paga»), puede cerrar el servicio a TODAS las personas (emergencia) y atiende las solicitudes de «Contratar»
// (confirmar con una fecha «hasta» o rechazar). Son solo conteos y, para confirmar, el nombre y el celular TAPADO de la persona: nunca datos de lo que captura en sus servicios. SGN no cobra ni guarda tarjetas.
// Datos: GET /api/admin/umbral-charge/:servicio, PUT …/settings y POST …/requests/:id/confirm|reject (server.js → endUmbralChargeAdmin.js); historial en /api/admin/saas-table-changes/charge-<servicio>.
// Cada servicio tiene su propia hoja en el árbol (saas-charge-<servicio>; Dashboard.js la pide con el id de página admin-charge-<servicio>). El botón sin su hoja se ve BLOQUEADO (no oculto) y el servidor lo rechaza igual.
// Shell comes from Dashboard.js.
// ---------------------------------------------------------------------------
// Envuelto en una función: Dashboard.js ya declara globales como t, y chocarían con los de esta pantalla.
(function () {
const SERVICES = ['finance', 'invoices', 'connect', 'gps', 'invest', 'loans', 'spaces'];
const WITH_OLD_SWITCH = ['finance', 'invoices', 'invest', 'loans', 'spaces']; // Conecta y GPS nunca tuvieron un interruptor global anterior
const requested = new URLSearchParams(window.location.search).get('servicio');
const service = SERVICES.includes(requested) ? requested : null;
const TABLE_KEY = `charge-${service || 'finance'}`;
const SCREEN_LABEL_KEY = service ? `menu.saasCharge${service[0].toUpperCase()}${service.slice(1)}` : 'menu.umbCharge';
const API = `/api/admin/umbral-charge/${service || 'finance'}`;
const SYSTEM_COLUMN_KEYS = [
    'colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos',
    'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto',
    'colSysAnio', 'colSysSemana', 'colSysHora',
];
const SEARCH_COLUMNS = ['person', 'phone', 'requestedAt'];
const t = (key, params) => {
    let text = Dashboard.t(key);
    Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
    return text;
};
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
const state = { loaded: false, ready: true, can: {}, settings: { planName: '', priceCents: null, trialDays: 30, howToPay: '', closedAll: false, updatedAt: '' }, oldSwitch: 'unset', counts: { trialsActive: 0, contracted: 0, pending: 0, expired: 0 }, pending: [] };

// La tabla de esta página lleva el id del servicio ANTES de que el tablero arme sus iconos y columnas (el id decide qué hojas del árbol la gobiernan), y el título y el saludo salen del nombre del servicio.
const wrapper = $('ch-table-wrapper');
if (wrapper) wrapper.setAttribute('data-table-id', TABLE_KEY);
document.querySelector('title')?.setAttribute('data-i18n', SCREEN_LABEL_KEY);
document.querySelector('.welcome-text')?.setAttribute('data-i18n', SCREEN_LABEL_KEY);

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
// Una ventana con un cuerpo (opcional), dos botones y, si hace falta, un campo de fecha; devuelve una promesa con { ok, value } (ok=false si cancela).
function dialog({ title, text, yesLabel, withDate }) {
    return new Promise((resolve) => {
        const dateField = withDate
            ? `<div class="admin-field"><label for="ch-until">${esc(t('admin.chargeUntil'))}</label><input type="date" id="ch-until" min="${esc(withDate.min)}" value="${esc(withDate.value)}" required></div>`
            : '';
        const modal = makeModal(`<h3>${esc(title)}</h3><p class="exp-note">${esc(text)}</p>${dateField}<p class="admin-error" id="ch-dlg-error" role="alert" hidden></p>
            <div class="admin-form-actions"><button type="button" class="btn btn-secondary" id="ch-dlg-no">${esc(t('admin.chargeCancel'))}</button><button type="button" class="btn" id="ch-dlg-yes">${esc(yesLabel)}</button></div>`);
        let done = false;
        const finish = (value) => { if (done) return; done = true; modal.close(); resolve(value); };
        modal.$('#ch-dlg-yes').addEventListener('click', () => {
            if (!withDate) { finish({ ok: true }); return; }
            const value = modal.$('#ch-until').value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) { const err = modal.$('#ch-dlg-error'); err.textContent = t('admin.chargeErr_DATE'); err.hidden = false; return; }
            finish({ ok: true, value });
        });
        modal.$('#ch-dlg-no').addEventListener('click', () => finish({ ok: false }));
        modal.overlay.addEventListener('click', (event) => { if (event.target === modal.overlay) finish({ ok: false }); });
        document.addEventListener('keydown', function onEsc(event) { if (event.key === 'Escape') { document.removeEventListener('keydown', onEsc); finish({ ok: false }); } });
        (withDate ? modal.$('#ch-until') : modal.$('#ch-dlg-no')).focus();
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
    if (err.status === 429 || code === 'RATE_LIMIT') return t('admin.chargeErr_RATE_LIMIT');
    if (err.status === 403) return t('admin.chargeErr_FORBIDDEN');
    const key = `admin.chargeErr_${code}`;
    const text = Dashboard.t(key);
    return text === key ? t('admin.chargeErr_default') : text;
}
const showError = (message) => { const el = $('ch-error'); el.textContent = message || ''; el.hidden = !message; };

// ---- formatos ------------------------------------------------------------------------------------------------------------------------------------------
const fmtNumber = (n) => Number(n || 0).toLocaleString(locale());
// Fechas y horas: el servidor las guarda en UTC (ISO) y aquí se muestran en la hora local de quien mira.
const fmtDateTime = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
const priceToInput = (cents) => (cents == null ? '' : (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)));
const todayPlus = (days) => { const d = new Date(); d.setDate(d.getDate() + days); const pad = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// ---- los conteos ---------------------------------------------------------------------------------------------------------------------------------------
function renderCounts() {
    const c = state.counts;
    $('ch-count-trials').textContent = state.loaded ? fmtNumber(c.trialsActive) : '—';
    $('ch-count-contracted').textContent = state.loaded ? fmtNumber(c.contracted) : '—';
    $('ch-count-pending').textContent = state.loaded ? fmtNumber(c.pending) : '—';
    $('ch-count-expired').textContent = state.loaded ? fmtNumber(c.expired) : '—';
    $('ch-notready').hidden = !(state.loaded && !state.ready);
}

// ---- lo que ve la persona (plan, precio, días de prueba, «cómo se paga») ------------------------------------------------------------------------
// Los campos se llenan SOLO al cargar o guardar (no al cambiar de idioma): así no se pisa lo que alguien está escribiendo.
function fillForm() {
    const s = state.settings;
    $('ch-plan').value = s.planName || '';
    $('ch-price').value = priceToInput(s.priceCents);
    $('ch-trial').value = String(s.trialDays || '');
    $('ch-how').value = s.howToPay || '';
}
function renderForm() {
    const can = !!state.can.settings;
    ['ch-plan', 'ch-price', 'ch-trial', 'ch-how'].forEach((id) => { $(id).disabled = !can; });
    const save = $('ch-save');
    save.disabled = !can;
    save.title = can ? '' : t('admin.chargeNoLeaf');
    $('ch-form-locked').hidden = can || !state.loaded;
    const untouched = state.loaded && !state.settings.updatedAt;
    $('ch-updated').textContent = !state.loaded ? '' : (untouched ? t('admin.chargeNeverSet') : t('admin.chargeUpdated', { date: fmtDateTime(state.settings.updatedAt) }));
}
async function saveForm() {
    const body = { plan: $('ch-plan').value, price: $('ch-price').value, trialDays: $('ch-trial').value, howToPay: $('ch-how').value };
    try {
        const out = await call('PUT', `${API}/settings`, body);
        apply(out);
        fillForm();
        showError('');
        renderAll();
        Dashboard.showToast(t('admin.chargeSaved'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- cerrar el servicio a todas las personas (emergencia) ---------------------------------------------------------------------------------------
function renderClose() {
    const closed = !!state.settings.closedAll;
    const badge = $('ch-close-state');
    badge.textContent = t(closed ? 'admin.chargeStateClosed' : 'admin.chargeStateOpen');
    badge.classList.toggle('on', !closed);
    const btn = $('ch-close-btn');
    btn.textContent = t(closed ? 'admin.chargeOpenBtn' : 'admin.chargeCloseBtn');
    btn.disabled = !state.can.close;
    btn.title = state.can.close ? '' : t('admin.chargeNoLeaf');
    $('ch-close-locked').hidden = !!state.can.close || !state.loaded;
    // el interruptor global ANTERIOR del SaaS: solo se muestra (se cambia en su pantalla de siempre)
    const old = WITH_OLD_SWITCH.includes(service) ? state.oldSwitch : 'none';
    $('ch-old').textContent = state.loaded ? `${t('admin.chargeOldTitle')}: ${t(`admin.chargeOld_${old}`)}` : '';
}
async function toggleClose() {
    const closing = !state.settings.closedAll;
    const answer = await dialog({
        title: t(closing ? 'admin.chargeConfirmCloseTitle' : 'admin.chargeConfirmOpenTitle'), text: t(closing ? 'admin.chargeConfirmCloseText' : 'admin.chargeConfirmOpenText'), yesLabel: t(closing ? 'admin.chargeCloseBtn' : 'admin.chargeOpenBtn'),
    });
    if (!answer.ok) return;
    try {
        const out = await call('PUT', `${API}/settings`, { closedAll: closing });
        apply(out);
        showError('');
        renderAll();
        Dashboard.showToast(t(state.settings.closedAll ? 'admin.chargeClosedToast' : 'admin.chargeOpenedToast'), 'success');
    } catch (err) { showError(explain(err)); }
}

// ---- las solicitudes pendientes (la tabla) ------------------------------------------------------------------------------------------------------------
function cell(col, value, extraClass) {
    const td = document.createElement('td');
    td.dataset.col = col;
    td.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    if (extraClass) td.className = extraClass;
    return td;
}
// Las 13 columnas de Control Interno: de SGN (los conteos valen para todos), la pantalla y el momento en que la persona pidió contratar.
function systemCells(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const start = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((Math.floor((d - start) / 86400000) + start.getDay() + 1) / 7);
    const values = {
        colSysEmpresa: 'SGN', colSysArea: t('menu.umbral'), colSysModulo: 'SaaS', colSysPantalla: t(SCREEN_LABEL_KEY), colSysCentroCostos: '',
        colSysFecha: `${pad(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}`, colSysDiaNum: pad(d.getDate()), colSysDiaTexto: days[d.getDay()], colSysMesNum: pad(d.getMonth() + 1), colSysMesTexto: months[d.getMonth()],
        colSysAnio: String(d.getFullYear()), colSysSemana: `Sem${week}_${d.getFullYear()}`, colSysHora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    };
    return SYSTEM_COLUMN_KEYS.map((key) => cell(key, Number.isNaN(d.getTime()) ? '' : values[key], 'col-system'));
}
function iconButton(icon, labelKey, helpKey, enabled, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'admin-icon-btn';
    btn.setAttribute('data-help-key', helpKey);
    const label = enabled ? t(labelKey) : `${t(labelKey)} · ${t('admin.chargeNoLeaf')}`;
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.disabled = !enabled;
    btn.innerHTML = `<i class="bx ${icon}" aria-hidden="true"></i>`;
    if (enabled) btn.addEventListener('click', onClick);
    return btn;
}
function actionsCell(row) {
    const td = document.createElement('td');
    td.dataset.col = 'actions';
    td.className = 'admin-table-actions';
    const can = !!state.can.decide;
    td.appendChild(iconButton('bx-check', 'admin.chargeActConfirm', 'charge_confirm', can, () => decide(row, true)));
    td.appendChild(iconButton('bx-x', 'admin.chargeActReject', 'charge_reject', can, () => decide(row, false)));
    const history = document.createElement('button');
    history.type = 'button';
    history.className = 'admin-icon-btn';
    history.setAttribute('data-help-key', 'changeHistory');
    history.setAttribute('aria-label', t('main.solHistory'));
    history.title = t('main.solHistory');
    history.innerHTML = '<i class="bx bx-history" aria-hidden="true"></i>';
    // el historial de esta pantalla es el de TODA la tabla (cambios del cobro y decisiones de este servicio), no el de una fila
    history.addEventListener('click', () => Dashboard.openChangeHistoryWithRows(t('main.changeHistoryTitle'), Dashboard.saasTableChangesLoader(TABLE_KEY)));
    td.appendChild(history);
    return td;
}
function buildRow(r) {
    const tr = document.createElement('tr');
    tr.dataset.recordId = String(r.id);
    tr.append(...systemCells(r.requestedAt), cell('person', r.name), cell('phone', r.phoneMasked), cell('requestedAt', fmtDateTime(r.requestedAt)), actionsCell(r));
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
    if (!state.pending.length) { ensureEmptyState(tbody); return; }
    const fragment = document.createDocumentFragment();
    state.pending.forEach((row) => fragment.appendChild(buildRow(row)));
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
// Confirmar (con una fecha «hasta») o rechazar una solicitud
async function decide(row, confirming) {
    const answer = confirming
        ? await dialog({ title: t('admin.chargeReqTitle', { name: row.name }), text: t('admin.chargeReqText'), yesLabel: t('admin.chargeConfirmBtn'), withDate: { min: todayPlus(0), value: todayPlus(Math.max(1, state.settings.trialDays || 30)) } })
        : await dialog({ title: t('admin.chargeRejectTitle', { name: row.name }), text: t('admin.chargeRejectText'), yesLabel: t('admin.chargeRejectBtn') });
    if (!answer.ok) return;
    try {
        const out = await call('POST', `${API}/requests/${row.id}/${confirming ? 'confirm' : 'reject'}`, confirming ? { until: answer.value } : {});
        apply(out);
        showError('');
        renderAll();
        Dashboard.showToast(t(confirming ? 'admin.chargeConfirmed' : 'admin.chargeRejected'), 'success');
    } catch (err) {
        showError(explain(err));
        if (err.status === 404) { if (await load()) renderAll(); } // la solicitud ya no estaba pendiente: se vuelve a leer la lista
    }
}

// ---- datos ---------------------------------------------------------------------------------------------------------------------------------------------
function apply(out) {
    state.ready = out.ready !== false;
    state.can = out.can || {};
    state.settings = out.settings || state.settings;
    state.oldSwitch = out.oldSwitch || 'unset';
    state.counts = out.counts || state.counts;
    state.pending = out.pending || [];
    state.loaded = true;
}
async function load() {
    try {
        apply(await call('GET', API));
        showError('');
    } catch (err) {
        showError(explain(err));
        return false;
    }
    return true;
}
function renderAll() {
    renderCounts();
    renderForm();
    renderClose();
    renderTable();
    applyFilters();
}
Dashboard.registerSaasTableHistory(TABLE_KEY, 'main.changeHistoryTitle', Dashboard.saasTableChangesLoader(TABLE_KEY));

function wire() {
    $('ch-save').addEventListener('click', saveForm);
    $('ch-close-btn').addEventListener('click', toggleClose);
    $('ch-refresh').addEventListener('click', async () => { if (await load()) { fillForm(); renderAll(); } });
    $('filter-bar')?.addEventListener('data-table:filter-apply', applyFilters);
    $('filter-bar')?.addEventListener('data-table:filter-clear', applyFilters);
    document.addEventListener('dashboard:language-changed', () => { renderAll(); });
}

(async function init() {
    try {
        const role = await Dashboard.initDashboard({ activePage: service ? `admin-charge-${service}` : undefined });
        if (!role) return;
        if (role !== 'admin') { window.location.replace('Inicio-en.html'); return; }
        wire();
        if (!service) { showError(t('admin.chargeErr_SERVICE')); renderAll(); return; }
        const ok = await load();
        if (ok) fillForm();
        renderAll();
    } catch (err) {
        console.error('Service billing screen failed to initialize:', err);
    }
})();
})();
