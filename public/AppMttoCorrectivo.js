// ---------------------------------------------------------------------------
// Mtto. correctivo (App 1, la del equipo) — la misma pantalla de la Web (Operaciones > C. Distribución > Correctivo) hecha para el celular:
//   · Lista: una falla por tarjeta (folio MC-0001, activo con su código y número de serie, estatus Abierta / En reparación / Cerrada, prioridad, qué falló, si dejó de operar y cuántas fotos trae), con buscador
//     (la sintaxis de siempre: $ antes, @ después, la coma separa) y un filtro por estatus;
//   · Detalle de una falla: todos sus datos, sus fotos y, según las hojas del árbol de quien la mira, «Atender» (la pasa a En reparación y anota quién la atiende) y «Cerrar falla» (causa, qué se hizo, quién la reparó,
//     fecha de cierre y costo). El reloj del encabezado abre el historial de cambios de esa falla (AppRowHistory.js);
//   · «Reportar falla»: el activo, qué falló, ¿dejó de operar?, la prioridad y hasta 3 fotos. Si el activo ya tiene una falla abierta se muestra antes del formulario y hay que confirmar «Es otra falla distinta» (igual que el QR).
// Cada acción depende de su hoja del árbol (Reportar falla, Atender falla, Cerrar falla): aquí solo se muestran los botones que la cuenta puede usar, pero el SERVIDOR vuelve a revisar cada hoja en cada envío.
// Trabaja SIN señal: la última lista se guarda en el celular (por empresa) y lo que se reporte, atienda o cierre sin señal queda en la cola de AppOfflineSync.js («En tu celular») y se envía solo al volver la conexión.
// Cada falla nueva lleva la clave que le pone el celular (clientRef): si el envío se repite no se duplica. Lo que el servidor rechaza de verdad al reconectar (otra persona ya la cerró, ya no hay permiso…) queda en «No se aplicó»
// con su motivo. Las fotos viajan dentro del mismo envío de la falla (sin señal no se puede subir una foto aparte porque la falla todavía no tiene número); VER las fotos de una falla ya enviada sí necesita señal.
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
const API = '/api/business/maintenance/faults';
const PHOTO_URL = '/api/business/maintenance/photos/fault';
const RECORD_PREFIX = 'mtto-correctivo';
const TABLE_KEY = 'mtto-correctivo';
const SYSTEM_KEYS = ['colSysEmpresa', 'colSysArea', 'colSysModulo', 'colSysPantalla', 'colSysCentroCostos', 'colSysFecha', 'colSysDiaNum', 'colSysDiaTexto', 'colSysMesNum', 'colSysMesTexto', 'colSysAnio', 'colSysSemana', 'colSysHora'];
const PRIORITIES = ['high', 'medium', 'low'];
const STATUSES = ['open', 'repair', 'closed'];
const MAX_ROWS = 60;                          // las fallas que se dibujan a la vez: el buscador trae el resto
const PHOTO_MAX_BYTES = 600 * 1024;           // el servidor acepta hasta 700 KB por foto
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
let currentUser = null;
let isClientAdmin = false;
let effectiveGrants = [];
let faults = [];              // fallas del servidor (la más reciente primero)
let pickAssets = [];          // los activos que se pueden reportar
let people = [];              // personas del equipo (para «quién la atiende»)
let providers = [];           // proveedores que ya se usaron
let maxPhotos = 3;
let canCreate = false;
let canAttend = false;
let canClose = false;
let dataState = 'loading';    // 'loading' | 'online' | 'cached' | 'none' | 'forbidden'
let view = 'list';            // 'list' | 'detail' | 'new' | 'attend' | 'close'
let search = '';
let statusFilter = 'all';     // 'all' | 'open' | 'repair' | 'closed'
let openKey = null;           // la falla abierta
let listScroll = 0;
let siteBlocked = false;
let busy = false;             // se está enviando una acción desde el detalle

function isUnrestrictedClientAdmin() { return isClientAdmin && effectiveGrants.length === 0; }
function hasCostCenterPermission(ccId) {
    if (isUnrestrictedClientAdmin()) return true;
    return effectiveGrants.some((g) => g.sectionId === 'main' && g.itemId === 'cc-list' && g.submenuId === `cc-${ccId}`);
}
function selectedCostCenterIds() {
    try {
        const parsed = JSON.parse(localStorage.getItem('costCenterSelection') || 'null');
        if (Array.isArray(parsed)) return new Set(parsed.map(Number));
    } catch { /* se toma como "todos" */ }
    return null;
}
// Una falla o un activo se ve si su centro de costos se puede usar y está marcado en la App.
function centerAllowed(ccId) {
    if (!ccId) return true;
    if (!hasCostCenterPermission(ccId)) return false;
    const sel = selectedCostCenterIds();
    return !sel || sel.has(Number(ccId));
}
const sync = () => window.SgnOfflineSync;
// Lo que se desplaza es la página o el cuerpo de la pantalla según el celular: se guarda y se restaura el que se haya movido.
const getScroll = () => Math.max(window.scrollY || 0, bodyEl.scrollTop || 0);
const setScroll = (y) => { bodyEl.scrollTop = y; window.scrollTo(0, y); };
const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined && text !== null) node.textContent = text; return node; };
const userLabel = () => (currentUser && (currentUser.name || currentUser.username)) || '';

// --- Fechas (de calendario, AAAA-MM-DD, sin hora) ----------------------------------------------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const localeOf = () => (currentLang() === 'es' ? 'es-MX' : 'en-US');
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayNumber = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
// «2026-12-01» -> «01 dic 2026»
function dateText(iso) {
    if (!DAY_RE.test(iso || '')) return '';
    const d = new Date(`${iso}T00:00:00Z`);
    const mon = new Intl.DateTimeFormat(localeOf(), { timeZone: 'UTC', month: 'short' }).format(d).replace('.', '');
    return `${pad(d.getUTCDate())} ${mon} ${d.getUTCFullYear()}`;
}
const isoDateOk = (v) => {
    if (!DAY_RE.test(String(v || ''))) return false;
    const [y, m, d] = v.split('-').map(Number);
    const x = new Date(Date.UTC(y, m - 1, d));
    return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d && y >= 1990 && y <= 2100;
};
// el día de cierre que se propone (y el más tardío que se deja elegir): hoy; si la falla trae una fecha más adelante que hoy (por la diferencia de horario con el servidor) ese día, para que el calendario nunca quede al revés
const closeDayFor = (c) => (DAY_RE.test(c.reportedOn || '') && dayNumber(c.reportedOn) > dayNumber(todayIso()) ? c.reportedOn : todayIso());
const daysText = (n) => t(n === 1 ? 'main.mtDays1' : 'main.mtDays', { n });
const moneyText = (n) => { const v = Number(n); return Number.isFinite(v) && v > 0 ? new Intl.NumberFormat(localeOf(), { style: 'currency', currency: 'MXN' }).format(v) : ''; };

// --- Carga: lo último que se bajó se guarda en el celular (por empresa) para verlo también sin señal ----------------------------------------------------------------------
function cacheDb() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open('sgn-mtc-cache', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}
async function cacheSave() {
    try {
        const db = await cacheDb();
        const value = {
            clientId: currentUser ? (currentUser.clientId ?? null) : null, userId: currentUser ? (currentUser.sub ?? null) : null,
            faults, pickAssets, people, providers, maxPhotos, canCreate, canAttend, canClose, at: Date.now(),
        };
        await new Promise((resolve, reject) => {
            const tx = db.transaction('kv', 'readwrite');
            tx.objectStore('kv').put(value, 'data');
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } catch { /* sin almacenamiento: se bajan otra vez la próxima */ }
}
async function cacheRead() {
    const db = await cacheDb();
    return new Promise((resolve, reject) => {
        const req = db.transaction('kv', 'readonly').objectStore('kv').get('data');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
    });
}
// La lista del servidor; sin señal se usa la última guardada en este celular.
async function loadData() {
    const clientId = currentUser ? (currentUser.clientId ?? null) : null;
    try {
        const res = await fetch(apiUrl(API), { credentials: 'include' });
        if (res.status === 401) { window.location.replace('Login.html'); return; }
        if (res.ok) {
            const body = await res.json();
            faults = body.faults || [];
            pickAssets = body.assets || [];
            people = body.people || [];
            providers = body.providers || [];
            maxPhotos = body.maxPhotos || 3;
            canCreate = !!body.canCreate;
            canAttend = !!body.canAttend;
            canClose = !!body.canClose;
            dataState = 'online';
            cacheSave();
            return;
        }
        if (res.status === 403) {
            // la cuenta ya no tiene la pantalla en el árbol: no se enseña lo guardado de antes
            faults = [];
            pickAssets = [];
            canCreate = canAttend = canClose = false;
            dataState = 'forbidden';
            return;
        }
    } catch { /* sin señal: se usa lo guardado */ }
    try {
        const saved = await cacheRead();
        // lo guardado solo sirve si es de la misma empresa (otra cuenta en el mismo celular no ve fallas ajenas)
        if (saved && (saved.clientId ?? null) === clientId) {
            faults = saved.faults || [];
            pickAssets = saved.pickAssets || [];
            people = saved.people || [];
            providers = saved.providers || [];
            maxPhotos = saved.maxPhotos || 3;
            // lo que cada persona puede hacer lo decide su cuenta: lo guardado por otra persona de la misma empresa solo se ve
            const sameUser = (saved.userId ?? null) === (currentUser ? (currentUser.sub ?? null) : null);
            canCreate = sameUser && !!saved.canCreate;
            canAttend = sameUser && !!saved.canAttend;
            canClose = sameUser && !!saved.canClose;
            dataState = 'cached';
            return;
        }
    } catch { /* sin datos guardados */ }
    faults = [];
    pickAssets = [];
    dataState = 'none';
}

// --- Lo que se mandó sin señal y sigue en la cola: las fallas nuevas se ven como «En tu celular» y las acciones se ven ya aplicadas ----------------------------------------------------------
const CREATE_URL = /\/api\/business\/maintenance\/faults$/;
const ACTION_URL = /\/api\/business\/maintenance\/faults\/(\d+)\/(attend|close)$/;
let qCreates = [];            // fallas nuevas guardadas sin señal: { ref, body, queuedAt }
let qActions = new Map();     // id de la falla -> sus acciones guardadas sin señal (en orden): [{ type: 'attend' | 'close', body, queuedAt }]
let queueMineCount = 0;
async function readQueue() {
    try { return await sync().listOfflineQueue(); } catch { return []; }
}
const parseBody = (item) => { try { return JSON.parse(item.body || '{}'); } catch { return null; } };
async function refreshQueued() {
    const queue = await readQueue();
    qCreates = [];
    qActions = new Map();
    queue.forEach((item) => {
        if (!item.url || !item.method || item.method !== 'POST') return;
        const body = parseBody(item);
        if (!body) return;
        if (CREATE_URL.test(item.url) && typeof item.recordKey === 'string' && item.recordKey.startsWith(`${RECORD_PREFIX}-new:`)) {
            qCreates.push({ ref: item.recordKey.slice(`${RECORD_PREFIX}-new:`.length), body, queuedAt: item.queuedAt });
        } else if (ACTION_URL.test(item.url)) {
            const m = ACTION_URL.exec(item.url);
            const id = Number(m[1]);
            if (!qActions.has(id)) qActions.set(id, []);
            qActions.get(id).push({ type: m[2], body, queuedAt: item.queuedAt });
        }
    });
    queueMineCount = qCreates.length + [...qActions.values()].reduce((n, list) => n + list.length, 0);
}
// AppOfflineSync avisa cada 30 s aunque nada haya cambiado: solo se vuelve a dibujar si cambió lo que esta pantalla tenía en la cola, y nunca mientras se escribe (se perdería lo escrito).
document.addEventListener('sgn:offline-queue-changed', async () => {
    const before = queueMineCount;
    await refreshQueued();
    if (before === queueMineCount) return;
    // al reconectar la cola se vacía: se vuelve a pedir la lista para ver lo enviado ya con su folio
    if (queueMineCount < before && navigator.onLine) await loadData();
    if (view === 'list' || (view === 'detail' && !busy)) render();
});
document.addEventListener('sgn:offline-rejected', () => { if (view === 'list') render(); });

// Una acción guardada sin señal se ve ya aplicada sobre la falla.
function applyAction(rec, action) {
    if (action.type === 'attend') {
        rec.status = 'repair';
        rec.assignedTo = String(action.body.assignedTo || '').trim();
    } else if (action.type === 'close') {
        rec.status = 'closed';
        rec.cause = String(action.body.cause || '').trim();
        rec.actionDone = String(action.body.actionDone || '').trim();
        rec.repairedBy = String(action.body.repairedBy || '').trim();
        rec.closedOn = action.body.closedOn || '';
        rec.cost = Number(action.body.cost) || 0;
    }
}
// Las fallas que se muestran: las de este celular que siguen en la cola (primero) y las del servidor con sus acciones sin enviar ya aplicadas. Cada una trae, además de lo del servidor:
// { key, queued, ref, localEdits, queuedActions, photoCount }
function buildItems() {
    const out = [];
    qCreates.slice().reverse().forEach((q) => {
        const a = pickAssets.find((x) => x.id === q.body.assetId) || {};
        const sent = Array.isArray(q.body.photos) ? q.body.photos.length : 0;
        out.push({
            key: `q:${q.ref}`, queued: true, ref: q.ref, id: null, folio: '', assetId: q.body.assetId, assetCode: a.code || '', assetSerial: a.serialNumber || '', assetName: a.name || '', assetModel: a.modelLabel || '', typeName: a.typeName || '',
            description: q.body.description || '', priority: q.body.priority || 'medium', status: 'open', outOfService: !!q.body.outOfService, downDays: null, source: 'app', reportedBy: userLabel(), assignedTo: '', cause: '', actionDone: '',
            repairedBy: '', closedOn: '', cost: 0, photos: [], photoCount: sent, costCenterId: a.costCenterId || 0, reportedOn: q.body.reportedOn || '', pendingFields: [], localEdits: false, queuedActions: [],
        });
    });
    faults.forEach((f) => {
        const actions = qActions.get(f.id) || [];
        const rec = { ...f };
        actions.forEach((a) => applyAction(rec, a));
        out.push({ ...rec, key: `f:${f.id}`, queued: false, ref: '', localEdits: actions.length > 0, queuedActions: actions.map((a) => a.type), photoCount: (f.photos || []).length });
    });
    return out.filter((i) => i.queued || centerAllowed(i.costCenterId));
}
const currentItem = () => buildItems().find((x) => x.key === openKey);
const priorityLabel = (p) => t(`main.mtPriority_${p}`);
const statusLabel = (s) => t(`main.mtStatus_${s}`);
const sourceLabel = (s) => t(s === 'qr' ? 'main.mcOrigenQr' : (s === 'app' ? 'main.mcOrigenApp' : 'main.mcOrigenUsuario'));
function matchesSearch(c, text) {
    if (!text) return true;
    const haystack = [c.folio, c.assetCode, c.assetSerial, c.assetModel, c.assetName, c.description, c.reportedBy, c.assignedTo, c.cause, c.actionDone, c.repairedBy, priorityLabel(c.priority), statusLabel(c.status), c.reportedOn]
        .map((v) => String(v || '')).join(' ');
    return window.SearchSyntax ? window.SearchSyntax.matches('contains', text, haystack) : haystack.toLowerCase().includes(text.toLowerCase());
}
// Los activos que se pueden elegir al reportar (los de los centros que se ven).
const pickableAssets = () => pickAssets.filter((a) => centerAllowed(a.costCenterId));
// Lo que el servidor contesta mal, en el idioma de la pantalla.
const SERVER_ERRORS = {
    ASSET: 'main.mtPickAsset', DESC: 'main.mtNeedFault', PRIORITY: 'home.mtcErrPriority', CAUSE: 'main.mtNeedCause', ACTION: 'main.mtNeedAction', DATE: 'main.mtNeedClosedOn', FUTURE: 'home.mtcErrFuture',
    ORDER: 'home.mtcErrOrder', COST: 'home.mtcErrCost', LIMIT: 'home.mtcErrLimit', PHOTO: 'home.mtcErrPhotoServer', BATCH: 'home.mtcErrPhotoServer', REF: 'admin.saveError', COST_CENTER_REQUIRED: 'home.siteRequiredBody',
    STATUS: 'home.mtcErrStatus', CLOSED: 'home.mtcErrStatus',
};
function errorText(result, who) {
    const body = (result && result.body) || {};
    if (body.code === 'WHO') return t(who === 'close' ? 'main.mtNeedRepairedBy' : 'main.mtNeedAssigned');
    if (SERVER_ERRORS[body.code]) return t(SERVER_ERRORS[body.code]);
    if (result && result.status === 403) return t('home.mtcErrForbidden');
    if (result && result.status === 404) return t('home.mtcErrGone');
    return t('admin.saveError');
}

// --- Pantalla --------------------------------------------------------------------------------------------------------------------------
const titleEl = document.getElementById('carga-title');
const bodyEl = document.getElementById('carga-body');
document.getElementById('carga-progress-track').hidden = true;
document.getElementById('carga-progress-label').hidden = true;

function render() {
    bodyEl.innerHTML = '';
    if (siteBlocked) { window.AppSiteGate.show(bodyEl, t); titleEl.textContent = t('menu.opCentroDistMttoCorrectivo'); }
    else if (view === 'new') renderNew();
    else if (view === 'attend') renderAttend();
    else if (view === 'close') renderClose();
    else if (view === 'detail') renderDetail();
    else renderList();
    // el reloj del encabezado (historial de cambios de ESTA falla): solo con una falla ya guardada en el servidor abierta en su detalle
    if (window.AppRowHistory) {
        const open = !siteBlocked && (view === 'detail' || view === 'attend' || view === 'close') ? currentItem() : null;
        window.AppRowHistory.sync({ tableKey: TABLE_KEY, recordId: open && !open.queued ? open.id : null, t, titleEl });
    }
}

// El servidor contesta sus rechazos en español: lo de ESTA pantalla (la descripción empieza con «Correctivo · …») se ve en el idioma elegido según el tipo de rechazo; lo demás se deja como lo dijo el servidor.
const REJECT_BY_STATUS = { 400: 'admin.saveError', 403: 'home.mtcErrForbidden', 404: 'home.mtcErrGone', 409: 'home.mtcErrStatus', 422: 'home.mtcErrLimit' };
function rejectedText(r) {
    const mine = String(r.description || '').startsWith(`${t('menu.opCentroDistMttoCorrectivo')} · `);
    if (mine && currentLang() !== 'es' && REJECT_BY_STATUS[r.status]) return t(REJECT_BY_STATUS[r.status]);
    return r.message || '';
}
function renderRejectedBanner() {
    const rejected = sync().listRejected();
    if (!rejected.length) return;
    const box = document.createElement('div');
    box.className = 'relapp-rejected';
    box.innerHTML = `<b><i class="bx bx-error-circle" aria-hidden="true"></i> ${esc(t('home.relappRejectedTitle'))}</b>${rejected.map((r) => `<p>${esc(r.description)}${rejectedText(r) ? ` — ${esc(rejectedText(r))}` : ''}</p>`).join('')}<button type="button" class="home-carga-secondary-btn">${esc(t('home.relappRejectedOk'))}</button>`;
    box.querySelector('button').addEventListener('click', () => { sync().clearRejected(); });
    bodyEl.appendChild(box);
}
const queuedPill = () => el('span', 'pm-app-pill pm-app-pill-queued', t('home.incOnPhone'));
const statusChip = (s) => el('span', `mtc-chip mtc-st-${s}`, statusLabel(s));
const priorityChip = (p) => el('span', `mtc-chip mtc-pr-${p}`, priorityLabel(p));
const assetLine = (c) => [c.assetCode, c.assetSerial ? `S/N ${c.assetSerial}` : ''].filter(Boolean).join(' · ');

// --- La lista ------------------------------------------------------------------------------------------------------------------------------
function renderList() {
    titleEl.textContent = t('menu.opCentroDistMttoCorrectivo');
    renderRejectedBanner();
    if (dataState === 'cached') bodyEl.appendChild(el('p', 'pm-app-note', t('home.mtcCached')));
    if (dataState === 'none') bodyEl.appendChild(el('p', 'home-carga-empty-note', t('home.mtcNoData')));
    if (dataState === 'forbidden') { bodyEl.appendChild(el('p', 'home-carga-empty-note', t('home.mtcForbidden'))); return; }
    if (canCreate && (dataState === 'online' || dataState === 'cached')) {
        const newBtn = el('button', 'home-carga-new-btn');
        newBtn.type = 'button';
        newBtn.setAttribute('data-help-key', 'appMtcNueva');
        newBtn.innerHTML = `<i class="bx bx-plus" aria-hidden="true"></i><span>${esc(t('main.mtReport'))}</span>`;
        newBtn.addEventListener('click', startNew);
        bodyEl.appendChild(newBtn);
    }
    if (dataState === 'none' && !qCreates.length) return;
    // buscador (la sintaxis de siempre: $ antes, @ después, la coma separa)
    const input = el('input', 'pm-app-input seg-app-search');
    input.type = 'search';
    input.placeholder = t('home.mtcSearchHint');
    input.setAttribute('aria-label', t('main.aaBuscar'));
    input.setAttribute('data-help-key', 'appMtcBuscar');
    input.value = search;
    bodyEl.appendChild(input);
    const filterHost = el('div', 'pm-app-chips mtc-filters');
    filterHost.setAttribute('role', 'group');
    filterHost.setAttribute('aria-label', t('home.mtcFilterLabel'));
    filterHost.setAttribute('data-help-key', 'appMtcFiltro');
    bodyEl.appendChild(filterHost);
    const listEl = el('div', 'mtc-list');
    listEl.setAttribute('data-help-key', 'appMtcLista');
    listEl.setAttribute('aria-label', t('menu.opCentroDistMttoCorrectivo'));
    bodyEl.appendChild(listEl);
    let timer = 0;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { search = input.value; drawList(filterHost, listEl); }, 150); });
    drawList(filterHost, listEl);
    if (listScroll) { const y = listScroll; listScroll = 0; setTimeout(() => setScroll(y), 0); }
}
function drawList(filterHost, listEl) {
    filterHost.innerHTML = '';
    listEl.innerHTML = '';
    const text = search.trim();
    const matching = buildItems().filter((c) => matchesSearch(c, text));
    const counts = { all: matching.length, open: 0, repair: 0, closed: 0 };
    matching.forEach((c) => { counts[c.status] += 1; });
    ['all', ...STATUSES].forEach((key) => {
        const chip = el('button', 'pm-app-chip');
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(statusFilter === key));
        chip.textContent = `${key === 'all' ? t('home.mtcFilterAll') : statusLabel(key)} · ${counts[key]}`;
        chip.addEventListener('click', () => { statusFilter = key; drawList(filterHost, listEl); });
        filterHost.appendChild(chip);
    });
    const items = matching.filter((c) => statusFilter === 'all' || c.status === statusFilter);
    if (!items.length) {
        listEl.appendChild(el('p', 'home-carga-empty-note', t(text || statusFilter !== 'all' ? 'home.mtcNoMatch' : 'main.emptyStateText')));
        return;
    }
    items.slice(0, MAX_ROWS).forEach((c) => listEl.appendChild(cardNode(c)));
    if (items.length > MAX_ROWS) listEl.appendChild(el('p', 'pm-app-note', t('home.mtcShowing', { n: MAX_ROWS, total: items.length })));
}
// Una falla en la lista: el folio con su estatus, el activo con su prioridad, qué falló y lo que la distingue; un toque abre el detalle.
function cardNode(c) {
    const card = el('div', `pm-app-card mtc-card${c.status === 'closed' ? ' mtc-card-closed' : ''}`);
    const main = el('button', 'mtc-main');
    main.type = 'button';
    main.addEventListener('click', () => openDetail(c.key));
    const top = el('span', 'mtc-top');
    top.append(el('b', 'mtc-folio', c.folio || t('home.incOnPhone')), statusChip(c.status));
    main.appendChild(top);
    const asset = el('span', 'mtc-asset');
    asset.append(el('b', '', assetLine(c) || '—'), priorityChip(c.priority));
    main.appendChild(asset);
    main.appendChild(el('span', 'mtc-desc', c.description));
    const meta = el('span', 'mtc-meta');
    if (c.reportedOn) meta.appendChild(el('span', '', `${t('main.colMcFecha')} ${dateText(c.reportedOn)}`));
    if (c.outOfService) {
        const out = el('span', 'mtc-out');
        out.innerHTML = `<i class="bx bx-error" aria-hidden="true"></i>`;
        out.append(` ${t('main.colMcFuera')}`);
        meta.appendChild(out);
    }
    if (c.photoCount) {
        const ph = el('span', 'mtc-photos');
        ph.setAttribute('aria-label', t('main.mtPhotosOpen', { n: c.photoCount }));
        ph.innerHTML = `<i class="bx bx-image" aria-hidden="true"></i> ${c.photoCount}`;
        meta.appendChild(ph);
    }
    if (c.queued || c.localEdits) meta.appendChild(queuedPill());
    main.appendChild(meta);
    card.appendChild(main);
    return card;
}

// --- El detalle de una falla ----------------------------------------------------------------------------------------------------------------------
function openDetail(key) {
    listScroll = getScroll();
    openKey = key;
    view = 'detail';
    render();
    setScroll(0);
}
function metaRow(labelKey, valueNode, helpKey) {
    const row = el('div');
    if (helpKey) { row.setAttribute('data-help-key', helpKey); row.setAttribute('aria-label', t(labelKey)); }
    const value = el('b');
    if (typeof valueNode === 'string') value.textContent = valueNode || '—'; else value.appendChild(valueNode);
    row.append(el('span', '', t(labelKey)), value);
    return row;
}
const canAttendNow = (c) => !!c.id && c.status === 'open' && canAttend && !c.localEdits;
const canCloseNow = (c) => !!c.id && c.status !== 'closed' && canClose && !c.queuedActions.includes('close');
function renderDetail() {
    const c = currentItem();
    if (!c) { view = 'list'; render(); return; }
    titleEl.textContent = c.folio || c.assetCode || t('menu.opCentroDistMttoCorrectivo');
    if (c.queued || c.localEdits) {
        const top = el('div', 'cal-app-detail-top');
        top.appendChild(queuedPill());
        bodyEl.appendChild(top);
        bodyEl.appendChild(el('p', 'pm-app-note', t(c.queued ? 'home.mtcQueuedNote' : 'home.mtcQueuedChange')));
    }
    const meta = el('div', 'pm-app-meta');
    meta.appendChild(metaRow('main.colMcFolio', c.folio));
    meta.appendChild(metaRow('main.colMcEstatus', statusChip(c.status)));
    meta.appendChild(metaRow('main.colMcPrioridad', priorityChip(c.priority)));
    meta.appendChild(metaRow('main.colMcActivo', assetLine(c)));
    if (c.assetModel) meta.appendChild(metaRow('main.colCalModelo', c.assetModel));
    if (c.colSysCentroCostos) meta.appendChild(metaRow('home.incCenter', c.colSysCentroCostos));
    meta.appendChild(metaRow('main.colMcFalla', c.description));
    meta.appendChild(metaRow('main.colMcFecha', dateText(c.reportedOn)));
    meta.appendChild(metaRow('main.colMcReporto', c.reportedBy));
    meta.appendChild(metaRow('main.colMcOrigen', sourceLabel(c.source)));
    const down = c.outOfService ? `${t('home.mtcYes')}${c.downDays !== null && c.downDays !== undefined ? ` · ${daysText(c.downDays)}` : ''}` : t('main.mtDownNone');
    meta.appendChild(metaRow('main.colMcFuera', down));
    if (c.assignedTo) meta.appendChild(metaRow('main.colMcAtiende', c.assignedTo));
    if (c.status === 'closed') {
        meta.appendChild(metaRow('main.colMcCausa', c.cause));
        meta.appendChild(metaRow('main.colMcQueSeHizo', c.actionDone));
        meta.appendChild(metaRow('main.colMcReparo', c.repairedBy));
        meta.appendChild(metaRow('main.colMcCierre', dateText(c.closedOn)));
        meta.appendChild(metaRow('main.colMcCosto', moneyText(c.cost) || '—'));
    }
    bodyEl.appendChild(meta);

    // las fotos (verlas necesita señal: no se guardan en el celular)
    if (c.photoCount) {
        const box = el('div', 'pm-app-card');
        box.setAttribute('data-help-key', 'appMtcFotos');
        box.setAttribute('aria-label', t('main.mtPhotosOpen', { n: c.photoCount }));
        if (c.queued) box.appendChild(el('p', 'pm-app-note', t('main.mtPhotoCount', { n: c.photoCount, max: maxPhotos })));
        else {
            const btn = el('button', 'home-carga-secondary-btn');
            btn.type = 'button';
            btn.innerHTML = `<i class="bx bx-image" aria-hidden="true"></i> <span>${esc(t('main.mtPhotosOpen', { n: c.photoCount }))}</span>`;
            btn.addEventListener('click', () => openViewer(c, 0));
            box.appendChild(btn);
        }
        bodyEl.appendChild(box);
    }

    // lo que se puede hacer: solo los botones de las hojas que la cuenta tiene (el servidor las vuelve a revisar al enviar)
    if (canAttendNow(c)) {
        const btn = el('button', 'home-carga-new-btn');
        btn.type = 'button';
        btn.setAttribute('data-help-key', 'appMtcAtender');
        btn.innerHTML = `<i class="bx bx-wrench" aria-hidden="true"></i><span>${esc(t('main.mtAttend'))}</span>`;
        btn.addEventListener('click', () => { attendDraft = { who: '' }; view = 'attend'; render(); setScroll(0); });
        bodyEl.appendChild(btn);
    }
    if (canCloseNow(c)) {
        const btn = el('button', canAttendNow(c) ? 'home-carga-secondary-btn' : 'home-carga-new-btn');
        btn.type = 'button';
        btn.setAttribute('data-help-key', 'appMtcCerrar');
        btn.innerHTML = `<i class="bx bx-check-circle" aria-hidden="true"></i> <span>${esc(t('main.mtCloseFault'))}</span>`;
        btn.addEventListener('click', () => { closeDraft = { cause: '', actionDone: '', repairedBy: c.assignedTo || '', closedOn: closeDayFor(c), cost: '' }; view = 'close'; render(); setScroll(0); });
        bodyEl.appendChild(btn);
    }
    if (c.status === 'closed') bodyEl.appendChild(el('p', 'pm-app-note', t('home.mtcClosedNote')));

    if (!c.queued) {
        // Control Interno (lo que el servidor guarda de cada registro)
        const control = el('details', 'aa-app-control');
        control.appendChild(el('summary', '', t('menu.classControlInterno')));
        const list = el('div', 'pm-app-meta');
        const rows = [[t('main.colCatRegistroUnico'), c.registroUnico], ...SYSTEM_KEYS.map((key) => [t(`main.${key}`), c[key]])];
        list.innerHTML = rows.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v === undefined || v === null || v === '' ? '—' : String(v))}</b></div>`).join('');
        control.appendChild(list);
        bodyEl.appendChild(control);
    }
}

// El visor de las fotos de una falla (pantalla completa, con anterior y siguiente). Cada foto se baja al abrirla: necesita señal.
const readAsDataUrl = (blob) => new Promise((resolve, reject) => { const fr = new FileReader(); fr.onload = () => resolve(fr.result); fr.onerror = () => reject(fr.error); fr.readAsDataURL(blob); });
function openViewer(c, start) {
    if (navigator.onLine === false) { showToast(t('home.mtcPhotosNeedSignal')); return; }
    const photos = c.photos || [];
    if (!photos.length) return;
    let index = start;
    const scrim = el('div', 'inc-app-viewer');
    scrim.setAttribute('role', 'dialog');
    scrim.setAttribute('aria-modal', 'true');
    scrim.innerHTML = `<div class="inc-app-viewer-bar"><span id="mtc-vcount"></span><button type="button" id="mtc-vclose" aria-label="${esc(t('main.incFotoCerrar'))}"><i class="bx bx-x" aria-hidden="true"></i></button></div>
        <div class="inc-app-viewer-stage"><img id="mtc-vimg" alt=""></div>
        <div class="inc-app-viewer-nav"><button type="button" class="home-carga-secondary-btn" id="mtc-vprev">${esc(t('main.incFotoAnterior'))}</button><button type="button" class="home-carga-secondary-btn" id="mtc-vnext">${esc(t('main.incFotoSiguiente'))}</button></div>`;
    document.body.appendChild(scrim);
    const img = scrim.querySelector('#mtc-vimg');
    let token = 0;
    const draw = async () => {
        scrim.querySelector('#mtc-vcount').textContent = t('home.mtcPhotoOf', { n: index + 1, total: photos.length });
        scrim.querySelector('#mtc-vprev').disabled = index <= 0;
        scrim.querySelector('#mtc-vnext').disabled = index >= photos.length - 1;
        img.removeAttribute('src');
        const mine = ++token;
        try {
            const res = await fetch(apiUrl(`${PHOTO_URL}/${c.id}/${photos[index]}`), { credentials: 'include' });
            if (!res.ok) throw new Error('photo');
            const url = await readAsDataUrl(await res.blob());
            if (mine === token) img.src = url;   // una foto que llega tarde no pisa a la que ya se está viendo
        } catch {
            if (mine === token) showToast(t('home.mtcPhotosNeedSignal'));
        }
    };
    const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    scrim.querySelector('#mtc-vclose').addEventListener('click', close);
    scrim.querySelector('#mtc-vprev').addEventListener('click', () => { if (index > 0) { index -= 1; draw(); } });
    scrim.querySelector('#mtc-vnext').addEventListener('click', () => { if (index < photos.length - 1) { index += 1; draw(); } });
    draw();
    scrim.querySelector('#mtc-vclose').focus();
}

// --- Piezas de formulario ----------------------------------------------------------------------------------------------------------------------------
function fieldBlock(labelKey, helpKey, control, required, hintNode) {
    const wrap = el('label', 'aa-app-field');
    if (helpKey) wrap.setAttribute('data-help-key', helpKey);
    const label = el('span', '', t(labelKey));
    if (required) { const star = el('span', 'pm-app-req', ' *'); star.setAttribute('aria-hidden', 'true'); label.appendChild(star); }
    wrap.append(label, control);
    if (hintNode) wrap.appendChild(hintNode);
    return wrap;
}
// Un grupo de opciones (prioridad, sí / no): botones con aria-pressed.
function chipGroup(options, current, onPick, labelKey, helpKey) {
    const box = el('div', 'pm-app-chips');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', t(labelKey));
    if (helpKey) box.setAttribute('data-help-key', helpKey);
    const draw = (value) => {
        box.innerHTML = '';
        options.forEach(([val, label]) => {
            const chip = el('button', 'pm-app-chip', label);
            chip.type = 'button';
            chip.setAttribute('aria-pressed', String(value === val));
            chip.addEventListener('click', () => { onPick(val); draw(val); });
            box.appendChild(chip);
        });
    };
    draw(current);
    return box;
}
function peopleList(id) {
    const list = el('datalist');
    list.id = id;
    [...new Set([...people.map((p) => p.name), ...providers])].filter(Boolean).forEach((name) => { const o = el('option'); o.value = name; list.appendChild(o); });
    return list;
}
const textArea = (id, max, value, onInput) => {
    const area = el('textarea', 'pm-app-input seg-app-note-area');
    area.id = id;
    area.maxLength = max;
    area.rows = 3;
    area.value = value;
    area.addEventListener('input', () => onInput(area.value));
    return area;
};
const textInput = (id, max, value, onInput, listId) => {
    const input = el('input', 'pm-app-input');
    input.id = id;
    input.type = 'text';
    input.maxLength = max;
    input.autocomplete = 'off';
    if (listId) input.setAttribute('list', listId);
    input.value = value;
    input.addEventListener('input', () => onInput(input.value));
    return input;
};
function newRef() {
    const bytes = new Uint8Array(12);
    (window.crypto || {}).getRandomValues?.(bytes);
    const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') || Math.random().toString(16).slice(2).padEnd(24, '0');
    return `app-${Date.now().toString(36)}-${rand}`;
}

// --- Fotos de la falla nueva: se reducen en el celular (máx. 1280 px de lado, JPEG) para que quepan en el envío y suban rápido ---------------------------------------------------------
function loadBitmap(file) {
    if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => loadImageElement(file));
    return loadImageElement(file);
}
function loadImageElement(file) {
    // la política de seguridad del servidor solo deja cargar imágenes propias y data: (no blob:): la foto se lee como data:
    return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onerror = () => reject(new Error('image'));
        fr.onload = () => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('image'));
            img.src = fr.result;
        };
        fr.readAsDataURL(file);
    });
}
function thumbOf(canvas) {
    const k = Math.min(1, 160 / Math.max(canvas.width, canvas.height));
    const small = document.createElement('canvas');
    small.width = Math.max(1, Math.round(canvas.width * k));
    small.height = Math.max(1, Math.round(canvas.height * k));
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    return small.toDataURL('image/jpeg', 0.6);
}
async function preparePhoto(file) {
    const bmp = await loadBitmap(file);
    const w = bmp.width || bmp.naturalWidth;
    const h = bmp.height || bmp.naturalHeight;
    if (!w || !h) throw new Error('size');
    let scale = Math.min(1, 1280 / Math.max(w, h));
    for (let pass = 0; pass < 4; pass++) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
        for (const q of [0.78, 0.68, 0.58, 0.48, 0.38]) {
            const url = canvas.toDataURL('image/jpeg', q);
            if (url.length * 0.75 < PHOTO_MAX_BYTES) { if (bmp.close) bmp.close(); return { photo: url, thumb: thumbOf(canvas) }; }
        }
        scale *= 0.75;
    }
    throw new Error('too big');
}
let photoSeq = 0;
const newPhotoKey = () => `${Date.now().toString(36)}${(++photoSeq).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// --- Hoja para elegir el activo (con buscador) ---------------------------------------------------------------------------------------------------------
function openAssetSheet(current, onPick) {
    const scrim = el('div', 'home-select-scrim');
    const sheet = el('div', 'home-select-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.append(el('div', 'home-select-sheet-handle'), el('div', 'home-select-sheet-title', t('main.mtPickAsset')));
    const input = el('input', 'pm-app-input mtc-asset-search');
    input.type = 'search';
    input.placeholder = t('home.mtcAssetSearch');
    input.setAttribute('aria-label', t('home.mtcAssetSearch'));
    sheet.appendChild(input);
    const list = el('div', 'mtc-asset-list');
    sheet.appendChild(list);
    const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    const draw = () => {
        list.innerHTML = '';
        const text = input.value.trim();
        const found = pickableAssets().filter((a) => {
            const hay = [a.code, a.serialNumber, a.modelLabel, a.name, a.typeName].map((v) => String(v || '')).join(' ');
            return !text || (window.SearchSyntax ? window.SearchSyntax.matches('contains', text, hay) : hay.toLowerCase().includes(text.toLowerCase()));
        });
        if (!found.length) { list.appendChild(el('p', 'pm-app-note', t('home.mtcNoAssetMatch'))); return; }
        found.slice(0, 50).forEach((a) => {
            const active = a.id === current;
            const btn = el('button', `home-select-option${active ? ' active' : ''}`);
            btn.type = 'button';
            btn.innerHTML = `<span>${esc([a.code, a.serialNumber ? `S/N ${a.serialNumber}` : '', a.modelLabel].filter(Boolean).join(' · '))}</span>${active ? '<i class="bx bx-check" aria-hidden="true"></i>' : ''}`;
            btn.addEventListener('click', () => { close(); onPick(a.id); });
            list.appendChild(btn);
        });
        if (found.length > 50) list.appendChild(el('p', 'pm-app-note', t('home.mtcShowing', { n: 50, total: found.length })));
    };
    input.addEventListener('input', draw);
    scrim.addEventListener('click', (event) => { if (event.target === scrim) close(); });
    scrim.appendChild(sheet);
    document.body.appendChild(scrim);
    draw();
    input.focus();
}

// --- «Reportar falla» --------------------------------------------------------------------------------------------------------------------------------------
// draft: { assetId, description, priority, outOfService, photos: [{ key, photo, thumb }], preparing, otherConfirmed, saving, ref }
let draft = null;
const draftDirty = () => !!(draft && (draft.assetId || draft.description.trim() || draft.photos.length));
function startNew() {
    if (!pickableAssets().length) { showToast(t('main.mtNoAssets')); return; }
    draft = { assetId: 0, description: '', priority: 'medium', outOfService: false, photos: [], preparing: 0, otherConfirmed: false, saving: false, ref: newRef() };
    listScroll = getScroll();
    view = 'new';
    render();
    setScroll(0);
}
const openFaultsOf = (assetId) => buildItems().filter((c) => c.assetId === assetId && c.status !== 'closed');
function renderNew() {
    titleEl.textContent = t('main.mtReport');
    if (dataState === 'cached') bodyEl.appendChild(el('p', 'pm-app-note', t('home.mtcCached')));
    // el activo (con buscador)
    const assetBox = el('div', 'pm-app-card');
    bodyEl.appendChild(assetBox);
    const rest = el('div', 'mtc-rest');
    bodyEl.appendChild(rest);
    const assetDraw = () => {
        assetBox.innerHTML = '';
        const a = pickAssets.find((x) => x.id === draft.assetId);
        const row = el('button', 'home-carga-field-row pm-app-cc');
        row.type = 'button';
        row.id = 'mtc-asset';
        row.setAttribute('data-help-key', 'appMtcActivo');
        row.innerHTML = `<span class="home-carga-field-icon"><i class="bx bx-cube" aria-hidden="true"></i></span><span class="home-carga-field-label"><p>${esc(t('main.colMcActivo'))} <span class="pm-app-req" aria-hidden="true">*</span></p><span>${esc(a ? [a.code, a.serialNumber ? `S/N ${a.serialNumber}` : '', a.modelLabel].filter(Boolean).join(' · ') : t('main.mtPickAsset'))}</span></span><span class="home-carga-field-trailing"><i class="bx bx-chevron-right" aria-hidden="true"></i></span>`;
        row.addEventListener('click', () => openAssetSheet(draft.assetId, (id) => { if (id !== draft.assetId) { draft.assetId = id; draft.otherConfirmed = false; } assetDraw(); restDraw(); }));
        assetBox.appendChild(row);
    };
    const restDraw = () => {
        rest.innerHTML = '';
        if (!draft.assetId) return;
        // el activo ya tiene fallas abiertas: se enseñan antes del formulario y hay que confirmar que esta es otra (igual que el QR)
        const open = openFaultsOf(draft.assetId);
        if (open.length && !draft.otherConfirmed) {
            const warn = el('div', 'pm-app-card mtc-open-warn');
            warn.setAttribute('role', 'group');
            warn.appendChild(el('h4', 'pm-app-title', t('home.mtcOpenTitle', { n: open.length })));
            warn.appendChild(el('p', 'pm-app-note mtc-open-hint', t('home.mtcOpenHint')));
            open.forEach((c) => {
                const line = el('div', 'mtc-open-line');
                line.append(el('b', '', c.folio || t('home.incOnPhone')), statusChip(c.status));
                line.appendChild(el('span', 'mtc-desc', c.description));
                if (c.reportedOn) line.appendChild(el('span', 'mtc-meta', `${t('main.colMcFecha')} ${dateText(c.reportedOn)}${c.reportedBy ? ` · ${c.reportedBy}` : ''}`));
                warn.appendChild(line);
            });
            const other = el('button', 'home-carga-secondary-btn');
            other.type = 'button';
            other.id = 'mtc-other';
            other.setAttribute('data-help-key', 'appMtcOtra');
            other.textContent = t('home.mtcOtherFault');
            other.addEventListener('click', () => { draft.otherConfirmed = true; restDraw(); document.getElementById('mtc-desc')?.focus(); });
            warn.appendChild(other);
            rest.appendChild(warn);
            return;
        }
        const form = el('div', 'pm-app-card');
        const desc = textArea('mtc-desc', 300, draft.description, (v) => { draft.description = v; });
        form.appendChild(fieldBlock('main.colMcFalla', 'appMtcQueFallo', desc, true, el('small', 'mtc-fhint', t('home.mtcWhatHint'))));
        form.appendChild(el('h4', 'pm-app-title', t('main.colMcPrioridad')));
        form.appendChild(chipGroup(PRIORITIES.map((p) => [p, priorityLabel(p)]), draft.priority, (v) => { draft.priority = v; }, 'main.colMcPrioridad', 'appMtcPrioridad'));
        form.appendChild(el('p', 'pm-app-note mtc-hint', t('main.mtPriorityHint')));
        form.appendChild(el('h4', 'pm-app-title', t('main.mtOutOfServiceQ')));
        form.appendChild(chipGroup([[false, t('home.mtcNo')], [true, t('home.mtcYes')]], draft.outOfService, (v) => { draft.outOfService = v; }, 'main.mtOutOfServiceQ', 'appMtcFuera'));
        form.appendChild(el('p', 'pm-app-note mtc-hint', t('main.mtOutOfServiceHint')));
        rest.appendChild(form);

        const photoBox = el('div', 'pm-app-card');
        photoBox.setAttribute('data-help-key', 'appMtcFotos');
        rest.appendChild(photoBox);
        const send = el('button', 'home-carga-new-btn pm-app-send');
        send.type = 'button';
        send.innerHTML = `<i class="bx bx-send" aria-hidden="true"></i><span>${esc(t('main.mtReportSave'))}</span>`;
        const photoDraw = () => {
            photoBox.innerHTML = '';
            photoBox.appendChild(el('h4', 'pm-app-title', `${t('main.mtPhotosOpt')} · ${t('main.mtPhotoCount', { n: draft.photos.length, max: maxPhotos })}`));
            if (draft.photos.length) {
                const grid = el('div', 'inc-app-shots');
                draft.photos.forEach((p) => {
                    const cell = el('div', 'inc-app-shot');
                    const im = el('img');
                    im.alt = '';
                    im.src = p.thumb;
                    cell.appendChild(im);
                    const rm = el('button', 'inc-app-shot-rm');
                    rm.type = 'button';
                    rm.setAttribute('aria-label', t('main.mtPhotoRemove'));
                    rm.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';
                    rm.addEventListener('click', () => { draft.photos = draft.photos.filter((x) => x.key !== p.key); photoDraw(); });
                    cell.appendChild(rm);
                    grid.appendChild(cell);
                });
                photoBox.appendChild(grid);
            }
            if (draft.preparing) photoBox.appendChild(el('p', 'pm-app-note', t('home.mtcPreparing')));
            if (draft.photos.length + draft.preparing < maxPhotos) {
                const add = el('label', 'home-carga-secondary-btn inc-app-add');
                add.innerHTML = `<i class="bx bx-camera" aria-hidden="true"></i> <span>${esc(t('main.mtPhotoAdd'))}</span><input type="file" accept="image/*" multiple>`;
                add.querySelector('input').addEventListener('change', async (event) => {
                    const files = Array.from(event.target.files || []).slice(0, maxPhotos - draft.photos.length - draft.preparing);
                    event.target.value = ''; // así se puede volver a elegir la misma foto
                    if (!files.length) return;
                    draft.preparing += files.length;
                    photoDraw();
                    for (const file of files) {
                        try { draft.photos.push({ key: newPhotoKey(), ...(await preparePhoto(file)) }); } catch { showToast(t('home.mtcErrPhoto')); }
                        draft.preparing -= 1;
                        photoDraw();
                    }
                });
                photoBox.appendChild(add);
            }
            send.disabled = draft.preparing > 0 || draft.saving;
        };
        photoDraw();
        send.addEventListener('click', () => submitNew(send));
        rest.appendChild(send);
    };
    assetDraw();
    restDraw();
}
async function submitNew(sendBtn) {
    if (!draft || draft.saving) return;
    const description = draft.description.replace(/\s+/g, ' ').trim();
    if (!draft.assetId) { showToast(t('main.mtPickAsset')); document.getElementById('mtc-asset')?.focus(); return; }
    if (!description) { showToast(t('main.mtNeedFault')); document.getElementById('mtc-desc')?.focus(); return; }
    const body = {
        assetId: draft.assetId, description, priority: draft.priority, outOfService: !!draft.outOfService, reportedOn: todayIso(),
        clientRef: draft.ref, clientAt: new Date().toISOString(), photos: draft.photos.map((p) => p.photo),
    };
    const asset = pickAssets.find((a) => a.id === body.assetId) || {};
    const descriptionText = `${t('menu.opCentroDistMttoCorrectivo')} · ${asset.code || ''} · ${description.slice(0, 40)}`;
    draft.saving = true;
    sendBtn.disabled = true;
    try {
        // rejectable: si ya con señal el servidor lo rechaza (el activo ya no está, ya no hay permiso, tope del día) se anota en «No se aplicó» en vez de trabar la cola
        const result = await sync().offlineAwareFetch(
            API,
            { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) },
            descriptionText, `${RECORD_PREFIX}-new:${draft.ref}`, null, { rejectable: true },
        );
        if (!result.queued && !result.ok) {
            showToast(errorText(result));
            draft.saving = false;
            sendBtn.disabled = false;
            return;
        }
        if (result.queued) {
            await refreshQueued();
            showToast(t('home.mtcSavedNewOffline'));
        } else {
            const folio = (result.body && result.body.fault && result.body.fault.folio) || '';
            await loadData();
            showToast(t('main.mtFaultSaved', { folio }));
        }
        draft = null;
        listScroll = 0;
        view = 'list';
        render();
    } catch {
        showToast(t('admin.saveError'));
        if (draft) draft.saving = false;
        sendBtn.disabled = false;
    }
}

// --- «Atender» y «Cerrar falla»: cada uno va con su hoja; sin señal quedan en la cola y la falla se ve ya cambiada ------------------------------------------------------------------
let attendDraft = null;       // { who }
let closeDraft = null;        // { cause, actionDone, repairedBy, closedOn, cost }
function renderAttend() {
    const c = currentItem();
    if (!c || !c.id) { view = 'list'; render(); return; }
    titleEl.textContent = t('main.mtAttendTitle');
    bodyEl.appendChild(el('p', 'pm-app-note', `${c.folio} · ${assetLine(c)}`));
    const form = el('div', 'pm-app-card');
    const who = textInput('mtc-who', 120, attendDraft.who, (v) => { attendDraft.who = v; }, 'mtc-people');
    form.append(fieldBlock('main.colMcAtiende', 'appMtcQuien', who, true, el('small', 'mtc-fhint', t('main.mtAttendHint'))), peopleList('mtc-people'));
    const save = el('button', 'home-carga-new-btn pm-app-send');
    save.type = 'button';
    save.innerHTML = `<i class="bx bx-wrench" aria-hidden="true"></i><span>${esc(t('main.mtAttendSave'))}</span>`;
    save.addEventListener('click', () => submitAction(c, 'attend', save));
    const cancel = el('button', 'home-carga-secondary-btn', t('admin.cancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', goBack);
    form.append(save, cancel);
    bodyEl.appendChild(form);
}
function renderClose() {
    const c = currentItem();
    if (!c || !c.id) { view = 'list'; render(); return; }
    titleEl.textContent = t('main.mtCloseTitle');
    bodyEl.appendChild(el('p', 'pm-app-note', `${c.folio} · ${assetLine(c)}`));
    const form = el('div', 'pm-app-card');
    form.appendChild(fieldBlock('main.colMcCausa', 'appMtcCausa', textArea('mtc-cause', 300, closeDraft.cause, (v) => { closeDraft.cause = v; }), true));
    form.appendChild(fieldBlock('main.colMcQueSeHizo', 'appMtcQueSeHizo', textArea('mtc-action', 300, closeDraft.actionDone, (v) => { closeDraft.actionDone = v; }), true));
    form.append(fieldBlock('main.colMcReparo', 'appMtcQuien', textInput('mtc-by', 120, closeDraft.repairedBy, (v) => { closeDraft.repairedBy = v; }, 'mtc-people'), true, el('small', 'mtc-fhint', t('main.mtDoneByHint'))), peopleList('mtc-people'));
    const on = el('input', 'pm-app-input');
    on.id = 'mtc-on';
    on.type = 'date';
    on.max = closeDayFor(c);
    if (DAY_RE.test(c.reportedOn || '')) on.min = c.reportedOn;
    on.value = closeDraft.closedOn;
    const onDate = () => { closeDraft.closedOn = on.value; };
    on.addEventListener('input', onDate);
    on.addEventListener('change', onDate);
    form.appendChild(fieldBlock('main.colMcCierre', 'appMtcFecha', on, true));
    const cost = el('input', 'pm-app-input');
    cost.id = 'mtc-cost';
    cost.type = 'number';
    cost.min = '0';
    cost.step = '0.01';
    cost.inputMode = 'decimal';
    cost.value = closeDraft.cost;
    cost.addEventListener('input', () => { closeDraft.cost = cost.value; });
    form.appendChild(fieldBlock('main.mtCostOpt', 'appMtcCosto', cost, false));
    const save = el('button', 'home-carga-new-btn pm-app-send');
    save.type = 'button';
    save.innerHTML = `<i class="bx bx-check-circle" aria-hidden="true"></i><span>${esc(t('main.mtCloseSave'))}</span>`;
    save.addEventListener('click', () => submitAction(c, 'close', save));
    const cancel = el('button', 'home-carga-secondary-btn', t('admin.cancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', goBack);
    form.append(save, cancel);
    bodyEl.appendChild(form);
}
// Lo que falta o está mal antes de enviar (las mismas revisiones de la Web y del servidor); devuelve [el campo, el texto] o null.
function actionProblem(c, type) {
    if (type === 'attend') return attendDraft.who.trim() ? null : ['#mtc-who', t('main.mtNeedAssigned')];
    const d = closeDraft;
    if (!d.cause.trim()) return ['#mtc-cause', t('main.mtNeedCause')];
    if (!d.actionDone.trim()) return ['#mtc-action', t('main.mtNeedAction')];
    if (!d.repairedBy.trim()) return ['#mtc-by', t('main.mtNeedRepairedBy')];
    if (!isoDateOk(d.closedOn)) return ['#mtc-on', t('main.mtNeedClosedOn')];
    if (dayNumber(d.closedOn) > dayNumber(closeDayFor(c)) + 1) return ['#mtc-on', t('home.mtcErrFuture')];
    if (DAY_RE.test(c.reportedOn || '') && dayNumber(d.closedOn) < dayNumber(c.reportedOn)) return ['#mtc-on', t('home.mtcErrOrder')];
    if (d.cost !== '' && !(Number(d.cost) >= 0 && Number(d.cost) <= 1e9)) return ['#mtc-cost', t('home.mtcErrCost')];
    return null;
}
async function submitAction(c, type, saveBtn) {
    if (busy) return;
    const problem = actionProblem(c, type);
    if (problem) { showToast(problem[1]); bodyEl.querySelector(problem[0])?.focus(); return; }
    const body = type === 'attend'
        ? { assignedTo: attendDraft.who.trim() }
        : { cause: closeDraft.cause.trim(), actionDone: closeDraft.actionDone.trim(), repairedBy: closeDraft.repairedBy.trim(), closedOn: closeDraft.closedOn, cost: closeDraft.cost === '' ? 0 : Number(closeDraft.cost) };
    const description = `${t('menu.opCentroDistMttoCorrectivo')} · ${c.folio} · ${t(type === 'attend' ? 'main.mtAttend' : 'main.mtCloseFault')}`;
    busy = true;
    saveBtn.disabled = true;
    try {
        // rejectable: si ya con señal el servidor lo rechaza (otra persona ya la atendió o la cerró, ya no hay permiso) se anota en «No se aplicó» con su motivo
        const result = await sync().offlineAwareFetch(
            `${API}/${c.id}/${type}`,
            { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body) },
            description, `${RECORD_PREFIX}:${c.id}`, null, { rejectable: true },
        );
        if (!result.queued && !result.ok) {
            showToast(errorText(result, type));
            if ([404, 409].includes(result.status)) {
                // la falla ya cambió (otra persona la atendió o la cerró) o ya no existe: se vuelve a leer y se regresa al detalle
                attendDraft = null;
                closeDraft = null;
                await loadData();
                view = currentItem() ? 'detail' : 'list';
                busy = false;
                render();
                return;
            }
            busy = false;
            saveBtn.disabled = false;
            return;
        }
        if (result.queued) {
            await refreshQueued();
            showToast(t('home.mtcSavedOffline'));
        } else {
            await loadData();
            showToast(t(type === 'attend' ? 'main.mtAttended' : 'main.mtClosed', { folio: c.folio }));
        }
        attendDraft = null;
        closeDraft = null;
        view = 'detail';
        busy = false;
        render();
        setScroll(0);
    } catch {
        showToast(t('admin.saveError'));
        busy = false;
        saveBtn.disabled = false;
    }
}

// --- Regresar ---------------------------------------------------------------------------------------------------------------------------------------------------
function goBack() {
    if (view === 'list') { window.location.href = 'AppInicio.html'; return; }
    if (view === 'new') {
        if (draftDirty() && !window.confirm(t('home.mtcDiscard'))) return;
        draft = null;
        view = 'list';
    } else if (view === 'attend' || view === 'close') {
        const dirty = view === 'attend' ? !!(attendDraft && attendDraft.who.trim()) : !!(closeDraft && (closeDraft.cause.trim() || closeDraft.actionDone.trim() || closeDraft.cost !== ''));
        if (dirty && !window.confirm(t('home.mtcDiscard'))) return;
        attendDraft = null;
        closeDraft = null;
        view = 'detail';
    } else {
        view = 'list';
    }
    render();
}
document.getElementById('carga-back').addEventListener('click', goBack);

(async function init() {
    document.body.classList.add('mtc-screen');   // los estilos propios de esta pantalla (AppInicio.css) cuelgan de esta clase
    await loadLanguage();
    window.HelpMode?.init(t);
    try {
        const [meRes, businessProfileRes] = await Promise.all([
            fetch(apiUrl('/api/me'), { credentials: 'include' }),
            fetch(apiUrl('/api/me/business-profile'), { credentials: 'include' }),
        ]);
        if (!meRes.ok) { window.location.replace('Login.html'); return; }
        const { user } = await meRes.json();
        currentUser = user;
        isClientAdmin = !!user?.isClientAdmin;
        if (businessProfileRes.ok) {
            const { profile } = await businessProfileRes.json();
            effectiveGrants = profile?.effectiveGrants || [];
        }
        // Toda operación va ligada a un centro de costos completo (AppSiteGate); sin señal no se bloquea.
        siteBlocked = await window.AppSiteGate.blocked();
        await loadBrandingForTheme();
        applyStyle(getStoredStyle());
        await loadData();
        await refreshQueued();
        render();
    } catch (err) {
        console.error('Mtto. correctivo (App) failed to load:', err);
        showToast(t('admin.loadError'));
    }
})();
