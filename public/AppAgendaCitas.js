// ---------------------------------------------------------------------------
// Agenda (App del equipo) — «Atender la cita» (Daniel, 2026-12-11): la misma Agenda de citas de la Web (Mis clientes › Atención a clientes › Agenda) hecha para el celular de quien atiende.
//   · la lista del día (anterior · hoy · siguiente) con el estatus de cada cita, la hora de llegada que MARCÓ el trabajador y el aviso «voy en camino» del cliente;
//   · en una cita: Confirmar o Rechazar (si está por confirmar), «Marcar: Llegó» (la hora la marca quien atiende, no el cliente), fotos de antes y después (solo del negocio; «mostrar al cliente» es a propósito),
//     la nota del servicio, el servicio que de verdad se hizo, la forma de cobro (efectivo, terminal del negocio o transferencia: SGN solo ANOTA el cobro) y «Terminar y cobrar»;
//   · los accesos que el administrador no dio SE VEN con candado y un mensaje (nunca escondidos); el servidor los revisa en cada acción: confirmar o rechazar, tomar fotos, registrar cobros, ver la agenda de todos y ver el celular;
//   · TODO sirve sin internet: cada acción lleva su clave, la hora real en que se hizo y el idioma de esta pantalla, queda en la cola de AppOfflineSync.js («En cola») y se manda sola al reconectar. Si la cita ya cambió
//     (la canceló el cliente, otra persona la tomó) el servidor contesta 409 y lo capturado queda en el historial como «sin efecto»; el aviso sale en «No se aplicó» de esta pantalla.
// Mis clientes es de toda la compañía (no de un centro de costos), por eso esta pantalla no pide centro de costos. Rutas: endCustomersRoutes.js (/api/business/ec/appointments).
// ---------------------------------------------------------------------------

const SUPPORTED_LANGS = ['en', 'es'];
const DEFAULT_LANG = 'en';
let dict = {};

function t(key, params = {}) {
    const value = key.split('.').reduce((obj, part) => obj?.[part], dict);
    if (typeof value !== 'string') return key;
    return value.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`);
}
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const currentLang = () => (SUPPORTED_LANGS.includes(localStorage.getItem('lang')) ? localStorage.getItem('lang') : DEFAULT_LANG);

async function loadLanguage() {
    const lang = currentLang();
    try {
        const res = await fetch(`i18n/${lang}.json`);
        if (res.ok) dict = await res.json();
    } catch {
        dict = {};
    }
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    const titleTag = document.querySelector('title[data-i18n]');
    if (titleTag) document.title = t(titleTag.dataset.i18n);
}

function showToast(message, duration = 4000) {
    const container = document.getElementById('home-toast-container');
    const toast = document.createElement('div');
    toast.className = 'home-toast';
    toast.setAttribute('role', 'status');
    const icon = document.createElement('span');
    icon.className = 'home-toast-icon';
    icon.innerHTML = '<i class="bx bx-info-circle" aria-hidden="true"></i>';
    const msgEl = document.createElement('p');
    msgEl.className = 'home-toast-message';
    msgEl.textContent = message;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'home-toast-close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
    const progress = document.createElement('div');
    progress.className = 'home-toast-progress';
    let dismissTimer = null;
    const close = () => {
        if (dismissTimer) clearTimeout(dismissTimer);
        toast.classList.remove('home-toast-visible');
        setTimeout(() => toast.remove(), 300);
    };
    closeBtn.addEventListener('click', close);
    toast.append(icon, msgEl, closeBtn, progress);
    container.appendChild(toast);
    void toast.offsetWidth;
    toast.classList.add('home-toast-visible');
    progress.style.transitionDuration = `${duration}ms`;
    progress.style.width = '0';
    dismissTimer = setTimeout(close, duration);
}

// --- Estilo (theme) — el mismo mecanismo de todas las páginas de la App. ----------------------------------------------------------------
let clientColorPalette = null;
let clientPrimaryColor = null;
const INSTITUTIONAL_THEME_PROPS = [
    '--home-bg', '--home-bg-grad-1', '--home-bg-grad-2', '--home-tabbar-bg',
    '--home-surface', '--home-surface-2', '--home-neutral-soft',
    '--home-border', '--home-divider',
    '--home-text-primary', '--home-text-secondary', '--home-text-tertiary', '--home-text-muted',
    '--home-accent', '--home-accent-strong-1', '--home-accent-strong-2', '--home-on-accent',
    '--home-header-grad-1', '--home-header-grad-2', '--home-on-header',
];
function applyInstitutionalTheme() {
    const palette = clientColorPalette
        || (clientPrimaryColor && window.ColorPalette ? window.ColorPalette.suggestPalette(clientPrimaryColor) : null);
    if (!palette) return;
    const root = document.body.style;
    root.setProperty('--home-bg', palette.bg || '#0e1e33');
    root.setProperty('--home-bg-grad-1', palette.bg || '#0e1e33');
    root.setProperty('--home-bg-grad-2', palette.bg || '#0e1e33');
    root.setProperty('--home-tabbar-bg', palette.bg || '#0e1e33');
    root.setProperty('--home-surface', palette.surface || '#16304d');
    root.setProperty('--home-surface-2', palette.surface || '#16304d');
    root.setProperty('--home-neutral-soft', palette.surface || '#16304d');
    root.setProperty('--home-border', palette.border || '#2a4d70');
    root.setProperty('--home-divider', palette.border || '#2a4d70');
    root.setProperty('--home-text-primary', palette.textPrimary || '#ffffff');
    root.setProperty('--home-text-secondary', palette.textSecondary || '#c9d9e8');
    root.setProperty('--home-text-tertiary', palette.textSecondary || '#c9d9e8');
    root.setProperty('--home-text-muted', palette.textSecondary || '#c9d9e8');
    root.setProperty('--home-accent', palette.accent || '#7fd1ff');
    root.setProperty('--home-accent-strong-1', palette.accent || '#2f6fae');
    root.setProperty('--home-accent-strong-2', palette.accent || '#2f6fae');
    root.setProperty('--home-on-accent', palette.accentText || '#ffffff');
    root.setProperty('--home-header-grad-1', palette.tooltipBg || '#1c3a5e');
    root.setProperty('--home-header-grad-2', palette.tooltipBg || '#1c3a5e');
    root.setProperty('--home-on-header', palette.tooltipText || '#ffffff');
}
function getStoredStyle() {
    const stored = localStorage.getItem('style');
    return ['light', 'dark', 'institutional', 'futuristic'].includes(stored) ? stored : 'light';
}
function applyStyle(style) {
    document.body.classList.remove('institutional-mode', 'dark-mode', 'futuristic-mode');
    INSTITUTIONAL_THEME_PROPS.forEach((prop) => document.body.style.removeProperty(prop));
    if (style === 'institutional') { document.body.classList.add('institutional-mode'); applyInstitutionalTheme(); }
    else if (style === 'dark') document.body.classList.add('dark-mode');
    else if (style === 'futuristic') document.body.classList.add('futuristic-mode');
}
async function loadBrandingForTheme() {
    try {
        const res = await fetch(apiUrl('/api/business/branding'), { credentials: 'include' });
        if (!res.ok) return;
        const { branding } = await res.json();
        clientColorPalette = branding.colorPalette || null;
        clientPrimaryColor = branding.primaryColor || null;
        if (getStoredStyle() === 'institutional') applyInstitutionalTheme();
    } catch {
        // Se queda con el estilo fijo de cada tema.
    }
}

// --- Estado ----------------------------------------------------------------------------------------------------------------------------
const API = '/api/business/ec/appointments';
const RECORD_PREFIX = 'ec-agenda';
const CACHE_PREFIX = 'sgn-ec-agenda-';
const STATUS_PILL = { pending: 'ag-st-pending', confirmed: 'ag-st-confirmed', done: 'ag-st-done', cancelled: 'ag-st-cancelled' };
const METHODS = ['cash', 'terminal', 'transfer'];
const PHOTO_LIMIT_BYTES = 440 * 1024;   // el servidor acepta hasta 450 KB por foto
let currentUser = null;
let ab = {};                  // lo que esta cuenta puede hacer (lo dice el servidor según el árbol)
let scope = 'all';            // 'all' = agenda de todos · 'mine' = solo las citas de la persona del equipo ligada a la cuenta
let linked = true;
let tz = 'America/Mexico_City';
let today = '';
let day = '';                 // el día que se está viendo (YYYY-MM-DD, en la hora del negocio)
let appointments = [];        // las citas de ese día, tal como las dio el servidor
let services = [];            // los servicios que se ofrecen (para escoger el que de verdad se hizo)
let queue = [];               // lo de esta pantalla que sigue en la cola de este celular
let offlineView = false;      // la lista que se ve es la guardada en este celular
let view = 'list';            // 'list' | 'detail'
let openId = null;
let detailPhotos = [];        // las fotos de la cita abierta (solo con el acceso «tomar fotos»)
let photosLocked = false;
let draft = null;             // lo que se está escribiendo para terminar la cita abierta (sobrevive a repintar la pantalla)
const sync = () => window.SgnOfflineSync;

function formatDay(date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    if (!m) return '';
    const text = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(currentLang() === 'es' ? 'es-MX' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    return text.charAt(0).toUpperCase() + text.slice(1);
}
const addDays = (date, n) => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
// La hora (HH:MM) en que se hizo algo, en la hora del negocio (no la del celular)
function timeIn(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d); } catch { return d.toTimeString().slice(0, 5); }
}
const money = (amount, currency) => {
    if (amount === null || amount === undefined || amount === '') return '—';
    try { return new Intl.NumberFormat(currentLang() === 'es' ? 'es-MX' : 'en-US', { style: 'currency', currency: currency || 'MXN' }).format(Number(amount)); } catch { return `$${Number(amount).toFixed(2)}`; }
};
const newActionId = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
const statusLabel = (s) => t(`main.cliStatus_${s}`);
const lang = () => (currentLang() === 'es' ? 'es' : 'en');

// --- La cola de este celular: lo que se hizo sin señal se ve ya aplicado y marcado «En cola» --------------------------------------------
const URL_RE = /\/api\/business\/ec\/appointments\/(\d+)\/(confirm|reject|arrive|finish|photos\/share|photos\/(\d+)\/remove|photos)$/;
const parseBody = (item) => { try { return JSON.parse(item.body || '{}'); } catch { return null; } };
async function readQueue() {
    try { return await sync().listOfflineQueue(); } catch { return []; }
}
// → { [citaId]: [{ action, body, queuedAt }] } solo de esta pantalla
function pendingMap(items) {
    const out = {};
    items.forEach((item) => {
        if (item.method !== 'POST' || !item.url) return;
        const m = URL_RE.exec(item.url.split('?')[0]);
        if (!m) return;
        const body = parseBody(item);
        if (!body) return;
        const action = m[2] === 'photos/share' ? 'share' : (m[2].endsWith('/remove') ? 'photo-remove' : (m[2] === 'photos' ? 'photo' : m[2]));
        (out[m[1]] = out[m[1]] || []).push({ action, body, queuedAt: item.queuedAt });
    });
    return out;
}
let pending = {};
const pendingOf = (id) => pending[String(id)] || [];
const queuedCount = () => Object.values(pending).reduce((n, list) => n + list.length, 0);
// La cita con lo que está en la cola ya aplicado (lo mismo que verá el servidor al reconectar)
function applyPending(a) {
    const out = { ...a, queued: false, localPhotos: [] };
    pendingOf(a.id).forEach((p) => {
        out.queued = true;
        if (p.action === 'confirm') out.status = 'confirmed';
        else if (p.action === 'reject') out.status = 'cancelled';
        else if (p.action === 'arrive') { out.arrivedAt = p.body.at; out.arrivedTime = timeIn(p.body.at); }
        else if (p.action === 'photo') out.localPhotos.push({ kind: p.body.kind, src: p.body.thumb || p.body.photo });
        else if (p.action === 'finish') {
            out.status = 'done'; out.serviceNote = p.body.note || '';
            const svc = services.find((s) => s.id === Number(p.body.serviceId));
            if (svc) out.finalServiceName = svc.name;
            out.chargeAmount = p.body.amount === undefined ? out.price : Number(p.body.amount); out.chargeMethod = p.body.method;
        }
    });
    return out;
}
const list = () => appointments.map(applyPending);

// --- Lo que se guarda en este celular para ver la agenda sin señal ------------------------------------------------------------------------------
function cacheKey() { return `${CACHE_PREFIX}${currentUser && currentUser.sub !== undefined && currentUser.sub !== null ? `${currentUser.clientId || 0}-${currentUser.sub}` : 'anon'}`; }
function saveCache(body) {
    try {
        const all = JSON.parse(localStorage.getItem(cacheKey()) || '{}');
        all[day] = { at: Date.now(), body };
        const keep = Object.keys(all).sort().slice(-4); // los 4 días más recientes
        const slim = {}; keep.forEach((k) => { slim[k] = all[k]; });
        localStorage.setItem(cacheKey(), JSON.stringify(slim));
    } catch { /* sin espacio: no se guarda */ }
}
function readCache() {
    try { const all = JSON.parse(localStorage.getItem(cacheKey()) || '{}'); return all[day] ? all[day].body : null; } catch { return null; }
}
function dropCache() { try { localStorage.removeItem(cacheKey()); } catch { /* igual */ } }

async function loadDay() {
    if (!day) day = today;
    offlineView = false;
    try {
        const res = await fetch(apiUrl(`${API}?from=${day}&to=${day}`), { credentials: 'include' });
        if (res.status === 401) { window.location.replace('Login.html'); return; }
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { ab = body.abilities || ab; if (res.status === 403) { ab = {}; appointments = []; scope = 'all'; return; } throw new Error('load'); }
        absorb(body);
        saveCache(body);
    } catch {
        // sin señal: se queda con lo último que se vio de ese día
        const cached = readCache();
        if (cached) { absorb(cached); offlineView = true; } else { appointments = []; offlineView = true; }
    }
}
function absorb(body) {
    ab = body.abilities || {}; scope = body.scope || 'all'; linked = body.linked !== false; tz = body.timeZone || tz; today = body.today || today;
    appointments = body.appointments || []; services = body.services || [];
    if (!day) day = today;
}

// --- Pantalla --------------------------------------------------------------------------------------------------------------------------
const titleEl = document.getElementById('carga-title');
const bodyEl = document.getElementById('carga-body');
document.getElementById('carga-progress-track').hidden = true;
document.getElementById('carga-progress-label').hidden = true;
const el = (tag, className, html) => { const e = document.createElement(tag); if (className) e.className = className; if (html !== undefined) e.innerHTML = html; return e; };

function render() {
    bodyEl.innerHTML = '';
    if (view === 'detail') { renderDetail(); return; }
    renderList();
}
function renderRejectedBanner() {
    const rejected = sync().listRejected();
    if (!rejected.length) return;
    const box = el('div', 'relapp-rejected', `<b><i class="bx bx-error-circle" aria-hidden="true"></i> ${esc(t('home.relappRejectedTitle'))}</b>${rejected.map((r) => `<p>${esc(r.description)}${r.message ? ` — ${esc(r.message)}` : ''}</p>`).join('')}<button type="button" class="home-carga-secondary-btn">${esc(t('home.relappRejectedOk'))}</button>`);
    box.querySelector('button').addEventListener('click', () => { sync().clearRejected(); });
    bodyEl.appendChild(box);
}
function queueBanner() {
    const n = queuedCount();
    if (!n && !offlineView) return null;
    const box = el('div', 'ag-banner');
    box.setAttribute('role', 'status');
    box.innerHTML = n ? `<b><i class="bx bx-cloud-upload" aria-hidden="true"></i> ${esc(t('home.agQueued', { n }))}</b> ${esc(t('home.agQueuedHint'))}` : `<b><i class="bx bx-wifi-off" aria-hidden="true"></i> ${esc(t('home.agOffline'))}</b> ${esc(t('home.agOfflineHint'))}`;
    return box;
}
function pill(cls, text) { return `<span class="pm-app-pill ${cls}">${esc(text)}</span>`; }
function rowPills(a) {
    const pills = [pill(STATUS_PILL[a.status] || '', statusLabel(a.status))];
    if (a.status === 'confirmed' && a.arrivedTime) pills.push(pill('ag-st-arrived', t('home.agArrivedAt', { time: a.arrivedTime })));
    else if (a.status === 'confirmed' && a.onMyWayTime) pills.push(pill('ag-st-onway', t('home.agOnWayAt', { time: a.onMyWayTime })));
    if (a.queued) pills.push(pill('pm-app-pill-queued', t('home.agInQueue')));
    return pills.join('');
}

function renderList() {
    titleEl.textContent = t('menu.cliAgendaCitas');
    renderRejectedBanner();
    const banner = queueBanner();
    if (banner) bodyEl.appendChild(banner);
    // el día: anterior · hoy · siguiente
    const nav = el('div', 'ag-daynav');
    nav.innerHTML = `<button type="button" class="ag-daybtn" id="ag-prev" aria-label="${esc(t('home.agPrevDay'))}"><i class="bx bx-chevron-left" aria-hidden="true"></i></button>
        <button type="button" class="ag-daylabel" id="ag-today" data-help-key="agDay"><b>${esc(formatDay(day))}</b><small>${esc(day === today ? t('home.agToday') : t('home.agGoToday'))}</small></button>
        <button type="button" class="ag-daybtn" id="ag-next" aria-label="${esc(t('home.agNextDay'))}"><i class="bx bx-chevron-right" aria-hidden="true"></i></button>`;
    bodyEl.appendChild(nav);
    nav.querySelector('#ag-prev').addEventListener('click', () => gotoDay(addDays(day, -1)));
    nav.querySelector('#ag-next').addEventListener('click', () => gotoDay(addDays(day, 1)));
    nav.querySelector('#ag-today').addEventListener('click', () => gotoDay(today));
    // de quién es la agenda que se ve
    const who = !ab.contracted ? t('home.agNoAccess') : (scope === 'mine' ? t(linked ? 'home.agScopeMine' : 'home.agScopeNoLink') : t('home.agScopeAll'));
    bodyEl.appendChild(el('p', 'pm-app-note', esc(who)));
    const items = list();
    if (!items.length) { bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.agEmptyDay')))); return; }
    items.forEach((a) => {
        const row = el('button', 'home-carga-active-row');
        row.type = 'button';
        row.innerHTML = `<span class="home-carga-active-row-icon"><i class="bx ${a.status === 'done' ? 'bx-check-double' : (a.status === 'cancelled' ? 'bx-x-circle' : 'bx-calendar-check')}" aria-hidden="true"></i></span>
            <span class="home-carga-active-row-label"><p>${esc(a.time)}–${esc(a.endTime)} · ${esc(a.customerName || t('main.cliDeletedCustomer'))}</p><span>${esc([a.finalServiceName || a.serviceName, scope === 'all' ? a.staffName : ''].filter(Boolean).join(' · '))}</span></span>
            <span class="inc-app-pills">${rowPills(a)}</span>`;
        row.addEventListener('click', () => openDetail(a.id));
        bodyEl.appendChild(row);
    });
}
async function gotoDay(next) {
    day = next;
    await loadDay();
    render();
}

// --- Detalle ---------------------------------------------------------------------------------------------------------------------------
async function openDetail(id) {
    openId = id; view = 'detail'; detailPhotos = []; photosLocked = !ab.canPhoto; draft = null;
    render();
    await loadPhotos();
    render();
}
async function loadPhotos() {
    if (!ab.canPhoto || !openId) return;
    try {
        const res = await fetch(apiUrl(`${API}/${openId}`), { credentials: 'include' });
        if (!res.ok) return;
        const body = await res.json();
        detailPhotos = body.photos || []; photosLocked = !!body.photosLocked;
        if (body.appointment) { const i = appointments.findIndex((x) => x.id === body.appointment.id); if (i >= 0) appointments[i] = body.appointment; }
    } catch { /* sin señal: quedan las fotos que ya se veían y las de la cola */ }
}
const photoCache = new Map();
const blobToDataUrl = (blob) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = () => reject(fr.error); fr.readAsDataURL(blob); });
async function photoUrl(apptId, photoId) {
    const key = `${apptId}/${photoId}`;
    if (photoCache.has(key)) return photoCache.get(key);
    const res = await fetch(apiUrl(`${API}/${apptId}/photos/${photoId}?thumb=1`), { credentials: 'include' });
    if (!res.ok) throw new Error('photo');
    const dataUrl = await blobToDataUrl(await res.blob());
    photoCache.set(key, dataUrl);
    return dataUrl;
}
function lockedButton(helpKey, labelKey) {
    const b = el('button', 'home-carga-secondary-btn ag-locked', `<i class="bx bx-lock-alt" aria-hidden="true"></i><span>${esc(t(labelKey))}</span>`);
    b.type = 'button'; b.setAttribute('aria-disabled', 'true'); b.setAttribute('data-help-key', helpKey);
    b.addEventListener('click', () => showToast(t('home.agLocked')));
    return b;
}
function actionButton(helpKey, icon, labelKey, onClick, secondary) {
    const b = el('button', secondary ? 'home-carga-secondary-btn' : 'home-carga-new-btn', `<i class="bx ${icon}" aria-hidden="true"></i><span>${esc(t(labelKey))}</span>`);
    b.type = 'button'; b.setAttribute('data-help-key', helpKey);
    b.addEventListener('click', () => { if (b.disabled) return; b.disabled = true; Promise.resolve(onClick()).finally(() => { b.disabled = false; }); });
    return b;
}
function renderDetail() {
    const a = list().find((x) => x.id === openId);
    if (!a) { view = 'list'; render(); return; }
    titleEl.textContent = a.customerName || t('main.cliDeletedCustomer');
    const q = pendingOf(a.id);
    if (q.length || offlineView) {
        bodyEl.appendChild(el('div', 'ag-banner', q.length
            ? `<b><i class="bx bx-cloud-upload" aria-hidden="true"></i> ${esc(t('home.agQueued', { n: q.length }))}:</b> ${esc(q.map((p) => t(`home.agQ_${p.action}`)).join(', '))}. ${esc(t('home.agQueuedHint'))}`
            : `<b><i class="bx bx-wifi-off" aria-hidden="true"></i> ${esc(t('home.agOffline'))}</b> ${esc(t('home.agOfflineHint'))}`));
    }
    // datos de la cita
    const phone = a.customerPhone ? (a.phoneHidden ? `${a.customerPhone} · ${t('home.agPhoneHidden')}` : a.customerPhone) : '—';
    const meta = el('div', 'pm-app-meta');
    const rows = [
        [t('main.colEcCitaCliente'), a.customerName || t('main.cliDeletedCustomer')], [t('main.colEcCitaCelular'), phone],
        [t('main.colEcCitaServicio'), `${a.serviceName} · ${money(a.price, a.currency)}`], [t('home.agWhen'), `${formatDay(a.date)} · ${a.time}–${a.endTime}`],
        scope === 'all' ? [t('main.colEcCitaAtiende'), a.staffName || '—'] : null, a.siteName ? [t('main.colEcCitaSucursal'), a.siteName] : null,
        a.onMyWayTime ? [t('home.agOnWayLabel'), a.onMyWayTime] : null, a.arrivedTime ? [t('main.colEcCitaLlegada'), a.arrivedTime] : null,
    ].filter(Boolean);
    meta.innerHTML = rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
    bodyEl.appendChild(meta);
    const st = el('div', 'pm-app-line');
    st.innerHTML = `<div class="pm-app-line-main"><p>${esc(t('main.colEcCitaEstatus'))}</p></div><span class="inc-app-pills">${rowPills(a)}</span>`;
    bodyEl.appendChild(st);

    const arrivedNow = a.status === 'confirmed' && !!a.arrivedAt;
    if (a.status === 'cancelled') { bodyEl.appendChild(el('div', 'ag-banner', esc(t('home.agCancelled')))); return; }
    if (a.status === 'pending') {
        if (ab.canConfirm) {
            const two = el('div', 'pm-app-two');
            two.append(actionButton('agConfirm', 'bx-check', 'home.agConfirm', () => act(a, 'confirm', 'confirm', {})), actionButton('agReject', 'bx-x', 'home.agReject', () => rejectAsk(a), true));
            bodyEl.appendChild(two);
        } else bodyEl.appendChild(lockedButton('agConfirm', 'home.agConfirmLocked'));
        return;
    }
    if (a.status === 'confirmed' && !arrivedNow) {
        bodyEl.appendChild(actionButton('agArrive', 'bx-log-in-circle', 'home.agArrive', () => act(a, 'arrive', 'arrive', {})));
        bodyEl.appendChild(el('p', 'pm-app-note', esc(t('home.agArriveHint'))));
        return;
    }
    if (arrivedNow) renderAttend(a);
    else if (a.status === 'done') renderDone(a);
}

// --- Atender: fotos, nota, servicio, cobro -------------------------------------------------------------------------------------------------
function ensureDraft(a) {
    if (!draft || draft.id !== a.id) {
        const svc = services.find((s) => s.id === a.serviceId) || services.find((s) => s.name === a.serviceName) || null;
        draft = { id: a.id, note: '', serviceId: svc ? svc.id : '', amount: String(svc ? svc.price : a.price), amountTouched: false, method: 'cash', share: false };
    }
    return draft;
}
function photoCard(a) {
    const card = el('div', 'pm-app-card');
    card.setAttribute('data-help-key', 'agPhotos');
    card.innerHTML = `<h4 class="pm-app-title">${esc(t('home.agPhotosTitle'))}</h4>`;
    if (!ab.canPhoto) { card.appendChild(lockedButton('agPhotos', 'home.agPhotosLocked')); return card; }
    const two = el('div', 'pm-app-two');
    ['before', 'after'].forEach((kind) => {
        const b = el('button', 'home-carga-secondary-btn', `<i class="bx bx-camera" aria-hidden="true"></i><span>${esc(t(kind === 'before' ? 'home.agPhotoBefore' : 'home.agPhotoAfter'))}</span>`);
        b.type = 'button';
        b.addEventListener('click', () => pickPhoto(a, kind));
        two.appendChild(b);
    });
    card.appendChild(two);
    const grid = el('div', 'ag-photos');
    detailPhotos.forEach((p) => {
        const fig = el('figure', '', `<img alt="" width="64" height="64"><figcaption>${esc(t(`main.cliPhotoKind_${p.kind}`))}${p.showToClient ? ' ✓' : ''}</figcaption>`);
        photoUrl(a.id, p.id).then((src) => { fig.querySelector('img').src = src; }).catch(() => { fig.querySelector('img').alt = '—'; });
        const rm = el('button', 'ag-photo-x', '<i class="bx bx-x" aria-hidden="true"></i>');
        rm.type = 'button'; rm.setAttribute('aria-label', t('home.agPhotoRemove'));
        rm.addEventListener('click', () => removePhoto(a, p));
        fig.appendChild(rm);
        grid.appendChild(fig);
    });
    a.localPhotos.forEach((p) => grid.appendChild(el('figure', 'ag-photo-queued', `<img alt="" src="${esc(p.src)}" width="64" height="64"><figcaption>${esc(t(`main.cliPhotoKind_${p.kind}`))} · ${esc(t('home.agInQueue'))}</figcaption>`)));
    if (grid.children.length) card.appendChild(grid);
    if (detailPhotos.length) {
        const allShown = detailPhotos.every((p) => p.showToClient);
        const share = el('label', 'ag-check', `<input type="checkbox" id="ag-share"${allShown ? ' checked' : ''}> <span>${esc(t('home.agShare'))}</span>`);
        share.setAttribute('data-help-key', 'agShare');
        share.querySelector('input').addEventListener('change', (ev) => shareAll(a, ev.target.checked));
        card.appendChild(share);
        card.appendChild(el('p', 'pm-app-note', esc(t('home.agShareHint'))));
    }
    return card;
}
function renderAttend(a) {
    const d = ensureDraft(a);
    bodyEl.appendChild(photoCard(a));
    const form = el('div', 'pm-app-card');
    const svcOptions = services.map((s) => `<option value="${s.id}"${String(d.serviceId) === String(s.id) ? ' selected' : ''}>${esc(s.name)} · ${esc(money(s.price, a.currency))}</option>`).join('');
    form.innerHTML = `<label class="ag-label" for="ag-note">${esc(t('main.colEcCitaNota'))}</label>
        <textarea id="ag-note" class="pm-app-input inc-app-textarea ag-note" maxlength="500" placeholder="${esc(t('home.agNotePh'))}"></textarea>
        <label class="ag-label" for="ag-svc">${esc(t('home.agServiceDone'))}</label>
        <select id="ag-svc" class="pm-app-input">${svcOptions || `<option value="">${esc(a.serviceName)}</option>`}</select>
        <label class="ag-label" for="ag-method">${esc(t('home.agMethod'))}</label>
        <select id="ag-method" class="pm-app-input">${METHODS.map((m) => `<option value="${m}"${d.method === m ? ' selected' : ''}>${esc(t(`main.cliMethod_${m}`))}</option>`).join('')}</select>
        <label class="ag-label" for="ag-amount">${esc(t('home.agAmount'))}</label>
        <input id="ag-amount" class="pm-app-input" type="number" inputmode="decimal" min="0" max="999999.99" step="0.01" value="${esc(d.amount)}">
        <p class="pm-app-note">${esc(t('home.agChargeHint'))}</p>`;
    form.querySelector('#ag-note').value = d.note;
    bodyEl.appendChild(form);
    form.querySelector('#ag-note').addEventListener('input', (ev) => { d.note = ev.target.value; });
    form.querySelector('#ag-method').addEventListener('change', (ev) => { d.method = ev.target.value; });
    form.querySelector('#ag-amount').addEventListener('input', (ev) => { d.amount = ev.target.value; d.amountTouched = true; });
    form.querySelector('#ag-svc').addEventListener('change', (ev) => {
        d.serviceId = ev.target.value;
        const svc = services.find((s) => String(s.id) === String(d.serviceId));
        if (svc && !d.amountTouched) { d.amount = String(svc.price); form.querySelector('#ag-amount').value = d.amount; }
    });
    if (ab.canCharge) bodyEl.appendChild(actionButton('agFinish', 'bx-check-double', 'home.agFinish', () => finish(a)));
    else bodyEl.appendChild(lockedButton('agFinish', 'home.agFinishLocked'));
}
function renderDone(a) {
    const meta = el('div', 'pm-app-meta');
    const rows = [
        [t('home.agServiceDone'), a.finalServiceName || a.serviceName], [t('main.colEcCitaCobro'), a.chargeAmount === null || a.chargeAmount === undefined ? '—' : `${money(a.chargeAmount, a.currency)} · ${t(`main.cliMethod_${a.chargeMethod}`)}`],
        a.serviceNote ? [t('main.colEcCitaNota'), a.serviceNote] : null, a.finishedBy ? [t('main.colEcCitaAtendio'), a.finishedBy] : null,
        [t('main.colEcCitaFotos'), a.photoCount ? t('main.cliPhotosCount', { n: a.photoCount, shared: a.photosShared }) : '—'],
    ].filter(Boolean);
    meta.innerHTML = rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
    bodyEl.appendChild(meta);
    if (a.photoCount && ab.canPhoto) bodyEl.appendChild(photoCard(a));
}

// --- Acciones --------------------------------------------------------------------------------------------------------------------------
// Toda acción lleva su clave (reintentar con la misma no duplica nada), la hora REAL en que se hizo (por si no había internet) y el idioma de esta pantalla (para los mensajes del servidor).
async function act(a, action, path, extra, { okKey, rejectable = true } = {}) {
    const description = `${t('menu.cliAgendaCitas')} · ${a.customerName || t('main.cliDeletedCustomer')} · ${t(`home.agQ_${action}`)}`;
    const body = { actionId: newActionId(), at: new Date().toISOString(), lang: lang(), ...extra };
    let result;
    try {
        result = await sync().offlineAwareFetch(`${API}/${a.id}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) }, description, `${RECORD_PREFIX}:${a.id}`, null, { rejectable });
    } catch { showToast(t('admin.saveError')); return null; }
    if (result.queued) { await refreshQueue(); showToast(t('home.agSavedOffline')); render(); return result; }
    if (!result.ok) {
        showToast(result.body.message || t('admin.saveError'));
        // la cita ya cambió (409) o ya no existe: se vuelve a leer el día para ver cómo quedó (lo que se capturó quedó anotado en el historial)
        if ([404, 409].includes(result.status)) { await loadDay(); await loadPhotos(); render(); }
        return result;
    }
    if (result.body.appointment) { const i = appointments.findIndex((x) => x.id === a.id); if (i >= 0) appointments[i] = result.body.appointment; }
    if (okKey) showToast(t(okKey));
    return result;
}
async function rejectAsk(a) {
    if (!window.confirm(t('home.agRejectAsk', { name: a.customerName || '' }))) return;
    const r = await act(a, 'reject', 'reject', {});
    if (r && r.ok) { render(); }
}
async function removePhoto(a, p) {
    if (!window.confirm(t('home.agPhotoRemoveAsk'))) return;
    const r = await act(a, 'photo-remove', `photos/${p.id}/remove`, {});
    if (r && r.ok && !r.queued) { detailPhotos = detailPhotos.filter((x) => x.id !== p.id); render(); }
    else if (r && r.queued) { detailPhotos = detailPhotos.filter((x) => x.id !== p.id); render(); }
}
async function shareAll(a, show) {
    const r = await act(a, 'share', 'photos/share', { show: !!show });
    if (r && r.ok) { detailPhotos.forEach((p) => { p.showToClient = !!show; }); if (draft) draft.share = !!show; render(); }
}
async function finish(a) {
    const d = ensureDraft(a);
    if (!METHODS.includes(d.method)) { showToast(t('home.agMethodMissing')); return; }
    const amount = d.amount === '' ? undefined : Number(d.amount);
    if (amount !== undefined && (!Number.isFinite(amount) || amount < 0)) { showToast(t('home.agAmountBad')); return; }
    const extra = { note: d.note.trim(), method: d.method, ...(d.serviceId ? { serviceId: Number(d.serviceId) } : {}), ...(amount === undefined ? {} : { amount }), sharePhotos: !!(detailPhotos.length && detailPhotos.every((p) => p.showToClient)) };
    const r = await act(a, 'finish', 'finish', extra, { okKey: 'home.agFinished' });
    if (r && (r.ok || r.queued)) { draft = null; view = 'list'; openId = null; if (!r.queued) await loadDay(); render(); }
}

// --- Fotos: se toman con la cámara (o de la galería), se reducen en el celular y viajan por la misma cola ------------------------------------
const fileInput = (() => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment'); i.hidden = true; document.body.appendChild(i); return i; })();
let pickKind = null; let pickAppt = null;
function pickPhoto(a, kind) { pickKind = kind; pickAppt = a; fileInput.value = ''; fileInput.click(); }
const blobToUrl = (blob) => blobToDataUrl(blob);
async function shrink(file) {
    // se prueba de más a menos calidad hasta que quepa en lo que acepta el servidor
    for (const [dim, q] of [[1280, 0.7], [1024, 0.6], [800, 0.5], [640, 0.45]]) {
        const blob = await sync().compressImageToBlob(file, dim, q);
        if (blob.size <= PHOTO_LIMIT_BYTES) return blobToUrl(blob);
    }
    return null;
}
fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    const a = pickAppt; const kind = pickKind;
    if (!file || !a) return;
    try {
        const photo = await shrink(file);
        if (!photo) { showToast(t('home.agPhotoBad')); return; }
        const thumb = await blobToUrl(await sync().compressImageToBlob(file, 160, 0.6));
        const r = await act(a, 'photo', 'photos', { kind, photo, thumb }, { okKey: 'home.agPhotoSaved' });
        if (r && r.ok && !r.queued && r.body.photo) { detailPhotos.push(r.body.photo); render(); }
    } catch { showToast(t('home.agPhotoBad')); }
});

// --- La cola cambió (se mandó algo, o se acaba de guardar): se vuelve a leer ---------------------------------------------------------------------
async function refreshQueue() { queue = await readQueue(); pending = pendingMap(queue); }
document.addEventListener('sgn:offline-queue-changed', async () => {
    const before = queuedCount();
    await refreshQueue();
    // al reconectar la cola se vacía: se vuelve a pedir el día para ver las citas ya como quedaron en el servidor
    if (before && !queuedCount() && navigator.onLine) { await loadDay(); if (view === 'detail') await loadPhotos(); }
    if (before !== queuedCount()) render();
});
document.addEventListener('sgn:offline-rejected', () => render());
window.addEventListener('online', async () => { if (offlineView) { await loadDay(); render(); } });

document.getElementById('carga-back').addEventListener('click', () => {
    if (view === 'detail') { view = 'list'; openId = null; draft = null; render(); return; }
    window.location.href = 'AppInicio.html';
});

(async function init() {
    await loadLanguage();
    window.HelpMode?.init(t);
    try {
        const meRes = await fetch(apiUrl('/api/me'), { credentials: 'include' });
        if (!meRes.ok) { window.location.replace('Login.html'); return; }
        const { user } = await meRes.json();
        currentUser = user;
        await loadBrandingForTheme();
        applyStyle(getStoredStyle());
        await refreshQueue();
        await loadDay();
        render();
    } catch (err) {
        console.error('Agenda (App) failed to load:', err);
        showToast(t('admin.loadError'));
    }
})();
