// ---------------------------------------------------------------------------
// Registros Información (App) — la misma pantalla de la Web (Cargas Manuales > Registros Información) hecha para el celular, sin tablas (Daniel, 2026-11-25, «Sí a las propuestas»: tipo banco, intuitivo, pocos toques). PIEZA A (solo ver):
//   · Lista: un registro por tarjeta (los dos de siempre y los que agregó la empresa): su nombre, si es Mensual o Diario, cuándo se cargó por última vez y su tira de periodos (verde = cargado, ámbar punteado = falta en medio);
//   · Un registro: la última carga (fecha, hora, quién y de qué archivo), la tira de periodos, el buscador (la sintaxis de siempre: $ antes, @ después, la coma separa), dos filtros (categoría y unidad) y una tarjeta por código y unidad con su último valor;
//   · Un código: sus datos, las barras de sus valores por mes (o por día) con los periodos que faltan, la lista de periodos y Control Interno plegado;
//   · Pestaña Cargas (pieza B): las cargas del registro (lo más reciente arriba, con su estado Vigente / Anulada), el detalle de una carga con sus cifras y «Anular esta carga» (con motivo y confirmación; necesita señal y el botón del árbol).
// Mismos datos y mismos permisos que la Web (las rutas son las de la Web: ver los datos es de quien tiene la pantalla); en la App la da la «Visión APP». Sin señal se ve lo último que se bajó (guardado en el celular, por empresa).
//   · Pieza C: «Cargar registro» en tres pasos (cuatro con «Con mi Excel»): cómo (plantilla o mi Excel; y el día si el registro es diario) → el archivo (el del teléfono) → emparejar sus columnas (solo mi Excel) → la revisión sin guardar
//     nada y «Confirmar carga»; y «Plantilla», que se comparte con la hoja del teléfono. Mismas rutas y reglas de la Web (inspect / import en preview y commit; el servidor decide). Necesita señal y un centro de costos completo.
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
const API = '/api/business/manual-registries';
const MAX_ROWS = 40;                           // las tarjetas que se dibujan a la vez: «Mostrar más» y el buscador traen el resto
const SHOWN_PERIODS = 12;                      // los periodos que salen en la lista del detalle de un código (los demás con «Ver todos»)
const BAR_PERIODS = { month: 24, day: 30 };    // los periodos que dibujan las barras
const STRIP_DAYS = 45;                         // la tira de un registro diario cubre hasta los últimos 45 días
const DAY_MS = 86400000;
let currentUser = null;
// la persona de la preferencia «Buscar con Aceptar» (SearchApply.js: una sola para todas las cajas de búsqueda)
const searchUser = () => (currentUser ? String(currentUser.sub ?? currentUser.id ?? currentUser.username ?? '') : '');
let registries = [];          // los registros de la empresa (con sus periodos y su última carga)
let dataByKey = {};           // registro -> lo que el servidor contestó de sus datos
let dataState = 'loading';    // 'online' | 'cached' | 'none'
let view = 'list';            // 'list' | 'registry' | 'code' | 'load' | 'wizard' (Cargar registro) | 'columns' (Columnas del registro)
let regKey = null;
let rowId = null;
let search = '';
let catFilter = '';
let unitFilter = '';
let shown = MAX_ROWS;
let allPeriods = false;       // el detalle de un código lista todos sus periodos
let listScroll = 0;
let regScroll = 0;
let tab = 'data';             // en un registro: 'data' (sus códigos) | 'loads' (sus cargas)
let loadsByKey = {};          // registro -> { loads, canAnnul, state } lo que el servidor contestó de sus cargas
let loadId = null;
let loadSearch = '';
let loadsScroll = 0;

const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined && text !== null) node.textContent = text; return node; };
// Lo que se desplaza es la página o el cuerpo de la pantalla según el celular: se guarda y se restaura el que se haya movido.
const getScroll = () => Math.max(window.scrollY || 0, bodyEl.scrollTop || 0);
const setScroll = (y) => { bodyEl.scrollTop = y; window.scrollTo(0, y); };

// --- Periodos, fechas y números ---------------------------------------------------------------------------------------------------------------------
const localeOf = () => (currentLang() === 'es' ? 'es-MX' : 'en-US');
const MONTH_ABBR = { es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], en: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] };
// «2026-08» -> «ago-26»; «2026-08-14» -> «14/ago/2026» (igual que la pantalla de la Web)
function periodLabel(period) {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(period || '');
    if (!m) return String(period || '');
    const abbr = MONTH_ABBR[currentLang()][Number(m[2]) - 1];
    return m[3] ? `${m[3]}/${abbr}/${m[1]}` : `${abbr}-${m[1].slice(2)}`;
}
const num = (n) => Number(n || 0).toLocaleString(localeOf(), { maximumFractionDigits: 3 });
// Las horas del servidor son UTC («2026-11-25 16:42:00»): aquí se muestran en la hora de quien mira.
function utcDate(text) {
    const d = new Date(`${String(text || '').replace(' ', 'T')}Z`);
    return Number.isNaN(d.getTime()) ? null : d;
}
function dayText(text) {
    const d = utcDate(text);
    return d ? new Intl.DateTimeFormat(localeOf(), { day: '2-digit', month: 'short', year: 'numeric' }).format(d).replace(/\./g, '') : '';
}
function timeText(text) {
    const d = utcDate(text);
    return d ? new Intl.DateTimeFormat(localeOf(), { hour: '2-digit', minute: '2-digit' }).format(d) : '';
}
function monthsBetween(from, to) {
    const out = [];
    let [y, m] = from.split('-').map(Number);
    const [ty, tm] = to.split('-').map(Number);
    while (y < ty || (y === ty && m <= tm)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m += 1; if (m > 12) { m = 1; y += 1; } }
    return out;
}
const toMs = (p) => Date.parse(`${p}T00:00:00Z`);
// Todos los periodos del rango del registro (de menor a mayor): los meses entre el primero y el último; los días entre el primero y el último (hasta los últimos 45).
function rangeOf(reg, periods, limitDays) {
    if (!periods.length) return [];
    if (reg.kind === 'month') return monthsBetween(periods[0], periods[periods.length - 1]);
    const last = toMs(periods[periods.length - 1]);
    const first = Math.max(toMs(periods[0]), last - ((limitDays || STRIP_DAYS) - 1) * DAY_MS);
    const out = [];
    for (let ms = first; ms <= last; ms += DAY_MS) out.push(new Date(ms).toISOString().slice(0, 10));
    return out;
}
// Los que faltan en medio: del rango, los que ninguna carga trajo.
function missingOf(reg, periods) {
    const have = new Set(periods);
    return rangeOf(reg, periods).filter((p) => !have.has(p));
}

// --- Registros ---------------------------------------------------------------------------------------------------------------------------
const regName = (reg) => (reg && (reg.name || (reg.nameKey ? t(reg.nameKey) : ''))) || t('menu.cmRegistrosInformacion');
const kindText = (reg) => t(reg.kind === 'month' ? 'main.regKindMonth' : reg.kind === 'tabla' ? 'main.regKindTablaPill' : 'main.regKindDay');
const valueLabel = (reg) => (reg && (reg.valueName || (reg.valueNameKey ? t(reg.valueNameKey) : ''))) || '';
const currentReg = () => registries.find((r) => r.key === regKey) || null;
const currentData = () => dataByKey[regKey] || null;

// --- Carga: lo último que se bajó se guarda en el celular (por empresa) para verlo también sin señal ----------------------------------------------------------------------
function cacheDb() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open('sgn-reg-cache', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}
async function cacheSave() {
    try {
        const db = await cacheDb();
        const value = { clientId: currentUser ? (currentUser.clientId ?? null) : null, registries, data: dataByKey, loads: loadsByKey, at: Date.now() };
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
// Lo guardado solo sirve si es de la misma empresa (otra cuenta en el mismo celular no ve registros ajenos).
async function savedForThisClient() {
    try {
        const saved = await cacheRead();
        if (saved && (saved.clientId ?? null) === (currentUser ? (currentUser.clientId ?? null) : null)) return saved;
    } catch { /* sin datos guardados */ }
    return null;
}
async function loadRegistries() {
    try {
        const res = await fetch(apiUrl(API), { credentials: 'include' });
        if (res.status === 401) { window.location.replace('Login.html'); return; }
        if (res.ok) {
            const body = await res.json();
            registries = body.registries || [];
            dataState = 'online';
            // los datos que ya estaban guardados siguen sirviendo si luego se pierde la señal dentro de la pantalla
            const saved = await savedForThisClient();
            // lo guardado de la vez pasada solo completa lo que todavía no se bajó en esta sesión; sus cargas se ven pero no se anulan
            if (saved) {
                Object.values(saved.loads || {}).forEach((v) => { v.state = 'cached'; v.canAnnul = false; });
                dataByKey = { ...(saved.data || {}), ...dataByKey };
                loadsByKey = { ...(saved.loads || {}), ...loadsByKey };
            }
            cacheSave();
            return;
        }
    } catch { /* sin señal: se usa lo guardado */ }
    const saved = await savedForThisClient();
    if (saved) {
        registries = saved.registries || [];
        dataByKey = saved.data || {};
        loadsByKey = saved.loads || {};
        Object.values(loadsByKey).forEach((v) => { v.state = 'cached'; v.canAnnul = false; });
        dataState = 'cached';
        return;
    }
    registries = [];
    dataState = 'none';
}
// Los datos de un registro (sus periodos, su última carga y un renglón por unidad y código); sin señal se usa lo guardado.
async function loadRegistryData(key) {
    try {
        const res = await fetch(apiUrl(`${API}/${encodeURIComponent(key)}/data?lang=${currentLang()}&tz=${new Date().getTimezoneOffset()}`), { credentials: 'include' });
        if (res.status === 401) { window.location.replace('Login.html'); return false; }
        if (res.ok) {
            const body = await res.json();
            dataByKey[key] = body;
            const reg = registries.find((r) => r.key === key);
            if (reg) { reg.periods = body.periods; reg.lastLoad = body.lastLoad; }
            cacheSave();
            return true;
        }
    } catch { /* sin señal: se usa lo guardado */ }
    return !!dataByKey[key];
}

// Las cargas de un registro (con quién y cuándo, lo que trajeron y su estado); sin señal se usan las guardadas y entonces no se puede anular.
async function loadRegistryLoads(key) {
    try {
        const res = await fetch(apiUrl(`${API}/${encodeURIComponent(key)}/loads`), { credentials: 'include' });
        if (res.status === 401) { window.location.replace('Login.html'); return false; }
        if (res.ok) {
            const body = await res.json();
            loadsByKey[key] = { loads: body.loads || [], canAnnul: !!body.canAnnul, state: 'online' };
            cacheSave();
            return true;
        }
    } catch { /* sin señal: se usa lo guardado */ }
    if (loadsByKey[key]) { loadsByKey[key].state = 'cached'; loadsByKey[key].canAnnul = false; return true; }
    return false;
}

// --- Pantalla --------------------------------------------------------------------------------------------------------------------------
const titleEl = document.getElementById('carga-title');
const bodyEl = document.getElementById('carga-body');
document.getElementById('carga-progress-track').hidden = true;
document.getElementById('carga-progress-label').hidden = true;

function render() {
    bodyEl.innerHTML = '';
    if (view !== 'wizard') setProgress(null);
    if (view === 'wizard') { titleEl.textContent = t('main.regImport'); if (siteBlocked) window.AppSiteGate.show(bodyEl, t); else renderWizard(); }
    else if (view === 'load') renderLoad();
    else if (view === 'columns') renderColumns();
    else if (view === 'code') renderCode();
    else if (view === 'registry') renderRegistry();
    else renderList();
    if (totalsOk()) refreshTotals(); else paintTotals(); // la barra de totales (ver más abajo)
}
// La tira de periodos: uno verde por cada periodo cargado y uno ámbar con borde punteado por cada uno que falta en medio.
function stripNode(reg, periods) {
    const range = rangeOf(reg, periods);
    const have = new Set(periods);
    const wrap = el('div', 'rg-app-stripwrap');
    wrap.setAttribute('data-help-key', 'appRegStrip');
    const strip = el('div', 'rg-app-strip');
    range.forEach((p) => { const cell = el('i', have.has(p) ? 'rg-app-ok' : 'rg-app-miss'); cell.title = periodLabel(p); strip.appendChild(cell); });
    wrap.appendChild(strip);
    if (range.length > 1) wrap.appendChild(el('div', 'rg-app-stripl')).append(el('span', '', periodLabel(range[0])), el('span', '', periodLabel(range[range.length - 1])));
    const missing = missingOf(reg, periods);
    if (missing.length) {
        const chip = el('span', 'rg-app-warn');
        chip.innerHTML = '<i class="bx bx-error" aria-hidden="true"></i>';
        chip.append(t(missing.length === 1 ? 'home.regMissOne' : 'home.regMissMany', { period: periodLabel(missing[0]), n: missing.length }));
        wrap.appendChild(chip);
    }
    return wrap;
}

// --- La lista de registros -----------------------------------------------------------------------------------------------------------
function renderList() {
    titleEl.textContent = t('menu.cmRegistrosInformacion');
    if (dataState === 'cached') bodyEl.appendChild(el('p', 'pm-app-note', t('home.regCached')));
    if (dataState === 'none' || !registries.length) { bodyEl.appendChild(el('p', 'home-carga-empty-note', t(dataState === 'none' ? 'home.regNoData' : 'main.regCardNone'))); return; }
    const list = el('div', 'cal-app-list');
    list.setAttribute('data-help-key', 'appRegLista');
    registries.filter((reg) => !reg.obsolete).forEach((reg) => list.appendChild(registryCard(reg)));
    bodyEl.appendChild(list);
    // los registros que ya no se usan, en su apartado «Obsoletos» (cerrado)
    const old = registries.filter((reg) => reg.obsolete);
    if (old.length) {
        const det = el('details', 'aa-app-control rg-app-obsol');
        det.setAttribute('data-help-key', 'appRegObsoletos');
        det.appendChild(el('summary', '', `${t('home.regObsoleteTitle')} (${old.length})`));
        const oldList = el('div', 'cal-app-list');
        old.forEach((reg) => oldList.appendChild(registryCard(reg)));
        det.appendChild(oldList);
        bodyEl.appendChild(det);
    }
}
// Un registro: su nombre, si es mensual o diario, cuándo se cargó por última vez y su tira de periodos; un toque lo abre.
function registryCard(reg) {
    const periods = reg.periods || [];
    const card = el('button', `pm-app-card rg-app-reg${reg.status === 'active' ? '' : ' rg-app-off'}`);
    card.type = 'button';
    card.setAttribute('data-help-key', 'appRegCard');
    const top = el('span', 'rg-app-top');
    top.append(el('b', '', regName(reg)), el('i', 'rg-app-pill', kindText(reg)));
    if (reg.status !== 'active') top.appendChild(el('i', 'rg-app-pill rg-app-pill-off', t('main.regStatus_inactive')));
    card.appendChild(top);
    const load = reg.lastLoad;
    card.appendChild(el('span', 'rg-app-sub', load ? `${t('home.regLast')} ${dayText(load.createdAt)}${load.loadedBy ? ` · ${load.loadedBy}` : ''}` : t('main.regCardNone')));
    if (periods.length) card.appendChild(stripNode(reg, periods));
    card.addEventListener('click', () => openRegistry(reg.key, card));
    return card;
}
// La tarjeta que se toca se ve apagada con un giro mientras se traen los datos (con un registro grande tardaba y parecía que no pasaba nada).
async function openRegistry(key, card) {
    if (card) { if (card.classList.contains('rg-app-opening')) return; card.classList.add('rg-app-opening'); card.setAttribute('aria-busy', 'true'); }
    try {
        listScroll = getScroll();
        regKey = key;
        search = ''; catFilter = ''; unitFilter = ''; shown = MAX_ROWS; tab = 'data'; loadSearch = '';
        const [dataOk] = await Promise.all([loadRegistryData(key), loadRegistryLoads(key)]);
        if (!dataOk) { showToast(t('main.regLoadError')); return; }
        view = 'registry';
        render();
        setScroll(0);
    } finally {
        if (card) { card.classList.remove('rg-app-opening'); card.removeAttribute('aria-busy'); }
    }
}

// --- Un registro: la última carga y sus datos como tarjetas ------------------------------------------------------------------------------
function renderRegistry() {
    const reg = currentReg();
    const data = currentData();
    if (!reg || !data) { view = 'list'; render(); return; }
    titleEl.textContent = regName(reg);
    if (dataState === 'cached') bodyEl.appendChild(el('p', 'pm-app-note', t('home.regCached')));
    if (reg.kind === 'tabla') { renderFlexRegistry(reg, data); return; }
    const periods = data.periods || [];
    const loadsCount = loadsByKey[regKey] ? loadsByKey[regKey].loads.length : 0;
    // sin ninguna carga (ni siquiera una anulada) no hay nada que resumir, que buscar ni que anular
    if (!periods.length && !loadsCount) { bodyEl.appendChild(el('p', 'home-carga-empty-note', t('main.regCardNone'))); appendActions(); return; }
    if (tab === 'loads') { renderLoadsTab(); return; }
    // con todas las cargas anuladas ya no hay periodos: queda la pestaña para verlas
    if (!periods.length) { appendActions(); bodyEl.appendChild(tabsNode(loadsCount)); bodyEl.appendChild(el('p', 'home-carga-empty-note', t('main.regCardNone'))); return; }
    const load = data.lastLoad;
    const hero = el('div', 'pm-app-card rg-app-hero');
    hero.setAttribute('data-help-key', 'appRegHero');
    const heroTop = el('span', 'rg-app-top');
    heroTop.append(el('span', 'rg-app-lbl', t('home.regLastLoad')), el('i', 'rg-app-pill', kindText(reg)));
    hero.appendChild(heroTop);
    if (load) {
        hero.appendChild(el('b', 'rg-app-big', dayText(load.createdAt)));
        hero.appendChild(el('span', 'rg-app-sub', [timeText(load.createdAt), load.loadedBy, load.fileName].filter(Boolean).join(' · ')));
    }
    hero.appendChild(stripNode(reg, periods));
    bodyEl.appendChild(hero);
    appendActions();
    bodyEl.appendChild(tabsNode(loadsCount));

    // buscador (la sintaxis de siempre: $ antes, @ después, la coma separa) y los dos filtros
    const input = el('input', 'pm-app-input seg-app-search');
    input.type = 'search';
    input.placeholder = t('main.filterRegSearchHint');
    input.setAttribute('aria-label', t('main.aaBuscar'));
    input.setAttribute('data-help-key', 'appRegBuscar');
    input.value = search;
    const box = SearchApply.attach(input, { t, user: searchUser(), delay: 150, onApply: (value) => { search = value; shown = MAX_ROWS; drawRows(listEl); } });
    bodyEl.appendChild(box.el);
    const filters = el('div', 'rg-app-filters');
    filters.setAttribute('data-help-key', 'appRegFiltros');
    const filterSelect = (allKey, values, current, onChange) => {
        const select = el('select', 'pm-app-input rg-app-select');
        select.setAttribute('aria-label', t(allKey));
        const all = el('option', '', t(allKey)); all.value = '';
        select.appendChild(all);
        values.forEach((v) => { const o = el('option', '', v); o.value = v; select.appendChild(o); });
        select.value = values.includes(current) ? current : '';
        select.addEventListener('change', () => onChange(select.value));
        return select;
    };
    const rows = data.rows || [];
    const cats = [...new Set(rows.map((r) => r.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, localeOf()));
    const units = [...new Set(rows.map((r) => r.unidad).filter(Boolean))].sort((a, b) => a.localeCompare(b, localeOf()));
    const listEl = el('div', 'cal-app-list');
    listEl.setAttribute('data-help-key', 'appRegLista');
    if (cats.length > 1) filters.appendChild(filterSelect('home.regAllCategories', cats, catFilter, (v) => { catFilter = v; shown = MAX_ROWS; drawRows(listEl); }));
    if (units.length > 1) filters.appendChild(filterSelect('home.regAllUnits', units, unitFilter, (v) => { unitFilter = v; shown = MAX_ROWS; drawRows(listEl); }));
    if (filters.childNodes.length) bodyEl.appendChild(filters);
    bodyEl.appendChild(listEl);
    drawRows(listEl);
}
function visibleRows() {
    const data = currentData();
    const text = search.trim();
    const test = window.SearchSyntax ? window.SearchSyntax.compile('contains', text) : (v) => String(v).toLowerCase().includes(text.toLowerCase());
    return (data.rows || []).filter((r) => {
        if (catFilter && r.categoria !== catFilter) return false;
        if (unitFilter && r.unidad !== unitFilter) return false;
        if (!text) return true;
        return test([r.unidad, r.unidadNombre, r.codigo, r.descripcion, r.categoria, r.udm].join(' '));
    });
}
function drawRows(listEl) {
    refreshTotals();
    listEl.innerHTML = '';
    const items = visibleRows();
    if (!items.length) { listEl.appendChild(el('p', 'home-carga-empty-note', t(search.trim() || catFilter || unitFilter ? 'home.regNoMatch' : 'main.emptyStateText'))); return; }
    const periods = (currentData().periods || []).slice().reverse();
    items.slice(0, shown).forEach((r) => listEl.appendChild(rowCard(r, periods)));
    if (items.length > shown) {
        const more = el('button', 'home-carga-secondary-btn');
        more.type = 'button';
        more.textContent = t('home.regShowMore', { n: items.length - shown });
        more.addEventListener('click', () => { shown += MAX_ROWS; drawRows(listEl); });
        listEl.appendChild(more);
    }
}
// Un código en una unidad: su descripción, su categoría y UDM, y su último valor con el periodo; un toque abre el detalle.
function rowCard(r, periodsDesc) {
    const card = el('button', 'pm-app-card rg-app-row');
    card.type = 'button';
    card.setAttribute('data-help-key', 'appRegRow');
    const main = el('span', 'rg-app-main');
    main.appendChild(el('b', '', r.descripcion || r.codigo));
    main.appendChild(el('span', 'rg-app-sub', [r.codigo, [r.unidad, r.unidadNombre].filter(Boolean).join(' ')].filter(Boolean).join(' · ')));
    const pills = el('span', 'rg-app-pills');
    if (r.categoria) pills.appendChild(el('i', 'rg-app-pill', r.categoria));
    if (r.udm) pills.appendChild(el('i', 'rg-app-pill', r.udm));
    if (pills.childNodes.length) main.appendChild(pills);
    const last = periodsDesc.find((p) => r.values && r.values[p] !== undefined);
    const val = el('span', 'rg-app-val');
    val.append(el('b', '', last ? num(r.values[last]) : '—'), el('span', '', last ? periodLabel(last) : ''));
    card.append(main, val);
    card.addEventListener('click', () => openCode(r.id));
    return card;
}
function openCode(id) {
    regScroll = getScroll();
    rowId = id;
    allPeriods = false;
    view = 'code';
    render();
    setScroll(0);
}

// --- El detalle de un código: sus valores por mes (o por día) ----------------------------------------------------------------------------
function renderCode() {
    if (currentReg() && currentReg().kind === 'tabla') { renderFlexRow(); return; }
    const reg = currentReg();
    const data = currentData();
    const row = data && (data.rows || []).find((r) => r.id === rowId);
    if (!reg || !row) { view = 'registry'; render(); return; }
    titleEl.textContent = row.descripcion || row.codigo;
    const meta = el('div', 'pm-app-meta');
    const metaRow = (labelKey, value) => { const div = el('div'); div.append(el('span', '', t(labelKey)), el('b', '', value || '—')); return div; };
    meta.append(
        metaRow('main.colRegCodigo', row.codigo), metaRow('main.colRegUnidad', [row.unidad, row.unidadNombre].filter(Boolean).join(' · ')),
        metaRow('main.colRegCategoria', row.categoria), metaRow('main.colRegUdm', row.udm),
    );
    bodyEl.appendChild(meta);

    const range = rangeOf(reg, data.periods || [], BAR_PERIODS.day);
    const barRange = range.slice(-BAR_PERIODS[reg.kind === 'month' ? 'month' : 'day']);
    const values = row.values || {};
    const maxValue = Math.max(0, ...barRange.map((p) => (values[p] === undefined ? 0 : values[p])));
    const card = el('div', 'pm-app-card rg-app-values');
    card.setAttribute('data-help-key', 'appRegValores');
    card.appendChild(el('span', 'rg-app-lbl', valueLabel(reg) || t('home.regValues')));
    const bars = el('div', 'rg-app-bars');
    barRange.forEach((p) => {
        const has = values[p] !== undefined;
        const bar = el('i', has ? '' : 'rg-app-barmiss');
        bar.style.height = `${has ? Math.max(8, maxValue > 0 ? Math.round((values[p] / maxValue) * 100) : 8) : 46}%`;
        bar.title = `${periodLabel(p)}: ${has ? num(values[p]) : t('home.regNoLoad')}`;
        bars.appendChild(bar);
    });
    card.appendChild(bars);
    if (barRange.length > 1) card.appendChild(el('div', 'rg-app-stripl')).append(el('span', '', periodLabel(barRange[0])), el('span', '', periodLabel(barRange[barRange.length - 1])));
    bodyEl.appendChild(card);

    // la lista de periodos, el más reciente arriba
    const listAll = range.slice().reverse();
    const shownPeriods = allPeriods ? listAll : listAll.slice(0, SHOWN_PERIODS);
    const list = el('div', 'pm-app-meta rg-app-plist');
    shownPeriods.forEach((p) => {
        const has = values[p] !== undefined;
        const div = el('div', has ? '' : 'rg-app-none');
        div.append(el('span', '', periodLabel(p)), el('b', '', has ? num(values[p]) : t('home.regNoLoad')));
        list.appendChild(div);
    });
    bodyEl.appendChild(list);
    if (listAll.length > SHOWN_PERIODS) {
        const toggle = el('button', 'home-carga-secondary-btn');
        toggle.type = 'button';
        toggle.textContent = t(allPeriods ? 'home.regShowLess' : 'home.regShowAll', { n: listAll.length });
        toggle.addEventListener('click', () => { allPeriods = !allPeriods; const y = getScroll(); render(); setScroll(y); });
        bodyEl.appendChild(toggle);
    }

}

// --- Registros de TABLA LIBRE (Daniel, 2026-11-26): cada carga lleva su propia elección de columnas; la tabla es el Excel en su orden y con sus nombres ---------------------------------------------------
// Los datos llegan como columnas + renglones (cada renglón es una lista de celdas); la búsqueda se hace en el servidor (busca en TODOS los renglones, no solo en los que llegaron).
let flexFound = null;   // lo que trajo el servidor para lo que se buscó
let flexRow = null;     // el renglón abierto: { columns, row }
const flexText = (v) => (v === null || v === undefined || v === '' ? '' : String(v));
// el valor con el formato de número que la persona le puso a la columna en la Web (Moneda, decimales, fechas…); null = sin formato
const flexFormatted = (c, v) => { const out = window.FlexFormat && c && c.fmt ? window.FlexFormat.formatValue(v, c.fmt, currentLang()) : null; return out ? out.text : null; };
const flexModeText = (l) => t(l.flexMode === 'roles' ? 'home.flexWithRoles' : 'main.flexRole_asis');
const flexStampText = (l) => [dayText(l.stamp), timeText(l.stamp)].filter(Boolean).join(' · ');
function flexSource() { return search.trim() && flexFound ? flexFound : currentData(); }
// Sin señal solo se puede buscar en los renglones que hay guardados.
function flexLocal(text) {
    const data = currentData();
    const test = window.SearchSyntax ? window.SearchSyntax.compile('contains', text) : (v) => String(v).toLowerCase().includes(text.toLowerCase());
    const rows = (data.rows || []).filter((r) => test(r.map(flexText).join(' ')));
    return { ...data, rows, total: rows.length, truncated: false };
}
async function flexSearch(text, listEl) {
    const q = text.trim();
    if (!q) { flexFound = null; drawFlexRows(listEl); return; }
    if (dataState !== 'online') { flexFound = flexLocal(q); drawFlexRows(listEl); return; }
    try {
        const params = new URLSearchParams({ lang: currentLang(), tz: String(new Date().getTimezoneOffset()), text: q });
        const res = await fetch(apiUrl(`${API}/${encodeURIComponent(regKey)}/data?${params}`), { credentials: 'include' });
        if (!res.ok) throw new Error('search failed');
        const body = await res.json();
        if (search.trim() !== q) return; // llegó una búsqueda más nueva
        flexFound = body;
    } catch { flexFound = flexLocal(q); }
    drawFlexRows(listEl);
}
// El registro: la última carga, las acciones, las pestañas, el buscador y los renglones como tarjetas.
function renderFlexRegistry(reg, data) {
    const loadsCount = loadsByKey[regKey] ? loadsByKey[regKey].loads.length : 0;
    if (!data.lastLoad && !loadsCount) { bodyEl.appendChild(el('p', 'home-carga-empty-note', t('main.regCardNone'))); appendActions(); return; }
    if (tab === 'loads') { renderLoadsTab(); return; }
    const load = data.lastLoad;
    if (load) {
        const hero = el('div', 'pm-app-card rg-app-hero');
        hero.setAttribute('data-help-key', 'appRegHero');
        const heroTop = el('span', 'rg-app-top');
        heroTop.append(el('span', 'rg-app-lbl', t('home.regLastLoad')), el('i', 'rg-app-pill', kindText(reg)));
        hero.appendChild(heroTop);
        hero.appendChild(el('b', 'rg-app-big', dayText(load.createdAt)));
        hero.appendChild(el('span', 'rg-app-sub', [timeText(load.createdAt), load.loadedBy, load.fileName].filter(Boolean).join(' · ')));
        bodyEl.appendChild(hero);
    }
    appendActions();
    bodyEl.appendChild(tabsNode(loadsCount));
    const input = el('input', 'pm-app-input seg-app-search');
    input.type = 'search';
    input.placeholder = t('main.filterRegSearchHint');
    input.setAttribute('aria-label', t('main.aaBuscar'));
    input.setAttribute('data-help-key', 'appRegBuscar');
    input.value = search;
    const box = SearchApply.attach(input, { t, user: searchUser(), delay: 400, onApply: (value) => { search = value; shown = MAX_ROWS; flexSearch(search, listEl); } });
    bodyEl.appendChild(box.el);
    const listEl = el('div', 'cal-app-list');
    listEl.setAttribute('data-help-key', 'appRegLista');
    bodyEl.appendChild(listEl);
    if (search.trim()) flexSearch(search, listEl); else drawFlexRows(listEl);
}
function drawFlexRows(listEl) {
    refreshTotals();
    listEl.innerHTML = '';
    const body = flexSource();
    const rows = body.rows || [];
    if (!rows.length) { listEl.appendChild(el('p', 'home-carga-empty-note', t(search.trim() ? 'home.regNoMatch' : 'main.emptyStateText'))); return; }
    rows.slice(0, shown).forEach((r) => listEl.appendChild(flexCard(body.columns, r)));
    if (rows.length > shown) {
        const more = el('button', 'home-carga-secondary-btn');
        more.type = 'button';
        more.textContent = t('home.regShowMore', { n: rows.length - shown });
        more.addEventListener('click', () => { shown += MAX_ROWS; drawFlexRows(listEl); });
        listEl.appendChild(more);
    }
    if (body.truncated) listEl.appendChild(el('p', 'rg-app-note', t('main.regTruncated', { shown: num(rows.length), total: num(body.total) })));
}
// Un renglón: lo primero que trae (la llave), dos datos más y, a la derecha, su último valor con el nombre de su columna; un toque abre todo lo que trae.
function flexCard(columns, row) {
    const cellIdx = columns.map((c, i) => i).filter((i) => columns[i].group !== 'value' && columns[i].group !== 'load' && flexText(row[i]) !== '');
    // el valor de la derecha: el último de la PRIMERA columna con valor (p. ej. la existencia de la carga más reciente), no el de la última (el importe)
    const firstValue = columns.find((c) => c.group === 'value');
    const family = firstValue ? columns.map((c, i) => i).filter((i) => columns[i].group === 'value' && columns[i].name === firstValue.name && typeof row[i] === 'number') : [];
    const valueIdx = family.length ? family : columns.map((c, i) => i).filter((i) => (columns[i].group === 'value' || columns[i].num) && typeof row[i] === 'number');
    const card = el('button', 'pm-app-card rg-app-row');
    card.type = 'button';
    card.setAttribute('data-help-key', 'appRegRow');
    const main = el('span', 'rg-app-main');
    main.appendChild(el('b', '', cellIdx.length ? flexText(row[cellIdx[0]]) : '—'));
    const rest = cellIdx.slice(1, 3).map((i) => flexText(row[i])).filter(Boolean);
    if (rest.length) main.appendChild(el('span', 'rg-app-sub', rest.join(' · ')));
    const val = el('span', 'rg-app-val');
    const last = valueIdx[valueIdx.length - 1];
    val.append(el('b', '', last === undefined ? '—' : (flexFormatted(columns[last], row[last]) || num(row[last]))), el('span', '', last === undefined ? '' : columns[last].label));
    card.append(main, val);
    card.addEventListener('click', () => { regScroll = getScroll(); flexRow = { columns, row }; view = 'code'; render(); setScroll(0); });
    return card;
}
// El detalle de un renglón: todas sus columnas, en el orden del Excel.
function renderFlexRow() {
    if (!flexRow) { view = 'registry'; render(); return; }
    const { columns, row } = flexRow;
    const first = columns.findIndex((c, i) => c.group !== 'value' && c.group !== 'load' && flexText(row[i]) !== '');
    titleEl.textContent = first >= 0 ? flexText(row[first]) : regName(currentReg());
    const meta = el('div', 'pm-app-meta rg-app-plist');
    let lastCls = null;
    columns.forEach((c, i) => {
        if ((c.cls || '') !== lastCls) {
            lastCls = c.cls || '';
            if (lastCls) { const head = el('div', 'rg-app-clshead', lastCls); head.style.color = CLASS_COLORS[c.color] || CLASS_COLORS[0]; head.style.borderColor = CLASS_COLORS[c.color] || CLASS_COLORS[0]; meta.appendChild(head); }
        }
        const v = row[i];
        const div = el('div', v === null || v === undefined || v === '' ? 'rg-app-none' : '');
        div.append(el('span', '', c.label), el('b', '', v === null || v === undefined || v === '' ? '—' : (flexFormatted(c, v) || (typeof v === 'number' ? String(v) : v))));
        meta.appendChild(div);
    });
    bodyEl.appendChild(meta);
}

// --- Pestañas: Datos | Cargas -----------------------------------------------------------------------------------------------------------------
function tabsNode(loadsCount) {
    const seg = el('div', 'rg-app-seg');
    seg.setAttribute('role', 'tablist');
    seg.setAttribute('data-help-key', 'appRegTabs');
    [['data', 'main.regTabData', 0], ['loads', 'main.regTabLoads', loadsCount]].forEach(([key, labelKey, count]) => {
        const btn = el('button', `rg-app-seg-btn${tab === key ? ' rg-app-seg-on' : ''}`);
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', tab === key ? 'true' : 'false');
        btn.append(t(labelKey));
        if (count) btn.appendChild(el('em', '', String(count)));
        btn.addEventListener('click', () => { if (tab === key) return; tab = key; render(); setScroll(0); });
        seg.appendChild(btn);
    });
    return seg;
}

// --- Las cargas de un registro: lo más reciente arriba ----------------------------------------------------------------------------------------------
const newRowsText = (n) => t(n === 1 ? 'home.regNewRowOne' : 'home.regNewRowMany', { n: num(n) });
const errorsText = (n) => t(n === 1 ? 'home.regErrOne' : 'home.regErrMany', { n: num(n) });
function newPeriodsText(reg, l) {
    const n = (l.newPeriods || []).length;
    if (!n) return t('home.regNoNewPeriods');
    const day = !!reg && reg.kind === 'day';
    if (n === 1) return t(day ? 'home.regNewDayOne' : 'home.regNewMonthOne', { list: periodLabel(l.newPeriods[0]) });
    return t(day ? 'home.regNewDayMany' : 'home.regNewMonthMany', { n });
}
const whenText = (l) => [dayText(l.createdAt), timeText(l.createdAt), l.loadedBy].filter(Boolean).join(' · ');
const statusPill = (l) => el('i', `rg-app-pill ${l.status === 'vigente' ? 'rg-app-pill-ok' : 'rg-app-pill-off'}`, t(l.status === 'vigente' ? 'main.regStatus_vigente' : 'main.regStatus_anulada'));
function renderLoadsTab() {
    const info = loadsByKey[regKey] || { loads: [] };
    bodyEl.appendChild(tabsNode(info.loads.length));
    const input = el('input', 'pm-app-input seg-app-search');
    input.type = 'search';
    input.placeholder = t('home.regLoadsSearch');
    input.setAttribute('aria-label', t('main.aaBuscar'));
    input.setAttribute('data-help-key', 'appRegBuscarCargas');
    input.value = loadSearch;
    const box = SearchApply.attach(input, { t, user: searchUser(), delay: 150, onApply: (value) => { loadSearch = value; drawLoads(listEl); } });
    bodyEl.appendChild(box.el);
    const listEl = el('div', 'cal-app-list');
    listEl.setAttribute('data-help-key', 'appRegCargas');
    bodyEl.appendChild(listEl);
    drawLoads(listEl);
}
function loadHaystack(l) {
    return [l.fileName, l.loadedBy, t(`main.regSource_${l.source}`), t(l.status === 'vigente' ? 'main.regStatus_vigente' : 'main.regStatus_anulada'), l.annulNote, ...(l.newPeriods || []).map(periodLabel)].join(' ');
}
function drawLoads(listEl) {
    listEl.innerHTML = '';
    const info = loadsByKey[regKey] || { loads: [] };
    const text = loadSearch.trim();
    const test = window.SearchSyntax ? window.SearchSyntax.compile('contains', text) : (v) => String(v).toLowerCase().includes(text.toLowerCase());
    const items = info.loads.filter((l) => !text || test(loadHaystack(l)));
    if (!items.length) { listEl.appendChild(el('p', 'home-carga-empty-note', t(text ? 'home.regNoMatchLoads' : 'home.regLoadsNone'))); return; }
    items.forEach((l) => listEl.appendChild(loadCard(l)));
}
// Una carga: el archivo y su estado, cuándo y quién la hizo, cómo se cargó y lo que trajo; un toque abre su detalle.
function loadCard(l) {
    const reg = currentReg();
    const off = l.status !== 'vigente';
    const card = el('button', `pm-app-card rg-app-load${off ? ' rg-app-off' : ''}`);
    card.type = 'button';
    card.setAttribute('data-help-key', 'appRegCarga');
    const top = el('span', 'rg-app-top');
    const name = el('span', 'rg-app-fname');
    name.innerHTML = '<i class="bx bx-file" aria-hidden="true"></i>';
    name.appendChild(el('b', '', l.fileName || '—'));
    top.append(name, statusPill(l));
    card.appendChild(top);
    card.appendChild(el('span', 'rg-app-sub', whenText(l)));
    card.appendChild(el('span', 'rg-app-sub', t(`main.regSource_${l.source}`)));
    if (reg && reg.kind === 'tabla' && l.stamp) card.appendChild(el('span', 'rg-app-sub', t('home.flexLoadOf', { when: flexStampText(l) })));
    const chips = el('span', 'rg-app-chips');
    chips.append(el('i', 'rg-app-chip', reg && reg.kind === 'tabla' ? flexModeText(l) : newPeriodsText(reg, l)), el('i', 'rg-app-chip', newRowsText(l.newRows || 0)), el('i', `rg-app-chip ${l.errors ? 'rg-app-chip-bad' : 'rg-app-chip-ok'}`, errorsText(l.errors || 0)));
    card.appendChild(chips);
    if (off && l.annulNote) card.appendChild(el('span', 'rg-app-note', l.annulNote));
    card.addEventListener('click', () => openLoad(l.id));
    return card;
}
function openLoad(id) {
    loadsScroll = getScroll();
    loadId = id;
    view = 'load';
    render();
    setScroll(0);
}

// --- El detalle de una carga y «Anular esta carga» ---------------------------------------------------------------------------------------------------
function renderLoad() {
    const reg = currentReg();
    const info = loadsByKey[regKey];
    const l = info && info.loads.find((x) => x.id === loadId);
    if (!reg || !l) { view = 'registry'; tab = 'loads'; render(); return; }
    titleEl.textContent = l.fileName || regName(reg);
    if (dataState === 'cached' || info.state === 'cached') bodyEl.appendChild(el('p', 'pm-app-note', t('home.regCached')));
    const off = l.status !== 'vigente';
    const head = el('div', 'rg-app-top');
    head.append(el('span', 'rg-app-sub', whenText(l)), statusPill(l));
    bodyEl.appendChild(head);
    const grid = el('div', 'rg-app-grid2');
    grid.setAttribute('data-help-key', 'appRegCargaCifras');
    const cnt = (value, labelKey, cls) => { const box = el('div', `rg-app-cnt${cls ? ` rg-app-cnt-${cls}` : ''}`); box.append(el('b', '', num(value)), el('span', '', t(labelKey))); return box; };
    grid.append(
        reg.kind === 'tabla' ? cnt(l.rowsInFile, 'main.colRegCargaRenglones') : cnt((l.newPeriods || []).length, 'main.colRegCargaPeriodos'), cnt(l.newRows, 'main.colRegCargaNuevos'), cnt(l.valuesAdded, 'main.colRegCargaAgregados'),
        cnt(l.untouched, 'main.colRegCargaYaEstaba'), cnt(l.different, 'main.colRegCargaDistintos'), cnt(l.errors, 'main.colRegCargaErrores', l.errors ? 'bad' : 'ok'),
    );
    bodyEl.appendChild(grid);
    const meta = el('div', 'pm-app-meta');
    const metaRow = (label, value) => { const div = el('div'); div.append(el('span', '', label), el('b', '', value || '—')); meta.appendChild(div); };
    if (reg.kind === 'tabla') { metaRow(t('main.flexWhen'), flexStampText(l)); metaRow(t('main.flexModeLabel'), flexModeText(l)); } else metaRow(t('main.colRegCargaPeriodos'), (l.newPeriods || []).map(periodLabel).join(', '));
    metaRow(t('main.colRegCargaOrigen'), t(`main.regSource_${l.source}`));
    metaRow(t('main.colRegCargaRenglones'), num(l.rowsInFile));
    if (off) {
        metaRow(t('home.regAnnulledOn'), [dayText(l.annulledAt), timeText(l.annulledAt)].filter(Boolean).join(' · '));
        metaRow(t('home.regAnnulledBy'), l.annulledBy);
        if (l.annulNote) metaRow(t('home.regReason'), l.annulNote);
    }
    bodyEl.appendChild(meta);
    // anular: solo una carga vigente, con el botón del árbol y con señal (la decide el servidor, que también lo revisa)
    if (!off && info.canAnnul && info.state === 'online') {
        const btn = el('button', 'home-carga-secondary-btn rg-app-danger');
        btn.type = 'button';
        btn.setAttribute('data-help-key', 'appRegAnular');
        btn.innerHTML = `<i class="bx bx-block" aria-hidden="true"></i> <span>${esc(t('home.regAnnulThis'))}</span>`;
        btn.addEventListener('click', () => openAnnulSheet(l));
        bodyEl.appendChild(btn);
    }
}
// La hoja de confirmación: el motivo (opcional) y dos botones. Anular no borra nada: la carga deja de contar y queda en el historial.
function openAnnulSheet(l) {
    const backdrop = el('div', 'rg-app-sheet');
    const panel = el('div', 'rg-app-sheet-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('data-help-key', 'appRegAnular');
    panel.append(el('h3', '', t('main.regAnnulTitle', { file: l.fileName || '' })), el('p', 'pm-app-note', t('main.regAnnulHint')));
    const label = el('label', 'aa-app-field');
    const note = el('textarea', 'pm-app-input seg-app-note-area');
    note.maxLength = 300;
    label.append(el('span', '', t('main.regAnnulNote')), note);
    panel.appendChild(label);
    const ok = el('button', 'home-carga-new-btn rg-app-danger-fill');
    ok.type = 'button';
    ok.innerHTML = `<i class="bx bx-block" aria-hidden="true"></i><span>${esc(t('main.regAnnul'))}</span>`;
    const cancel = el('button', 'home-carga-secondary-btn', t('main.regCancel'));
    cancel.type = 'button';
    panel.append(ok, cancel);
    backdrop.appendChild(panel);
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(); });
    cancel.addEventListener('click', close);
    ok.addEventListener('click', () => submitAnnul(l, note.value, ok, close));
    document.body.appendChild(backdrop);
    note.focus();
}
async function refreshAfterAnnul() {
    await Promise.all([loadRegistries(), loadRegistryData(regKey), loadRegistryLoads(regKey)]);
    render();
}
async function submitAnnul(l, noteText, okBtn, close) {
    okBtn.disabled = true;
    let res;
    try {
        res = await fetch(apiUrl(`${API}/${encodeURIComponent(regKey)}/loads/${l.id}/annul`), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: noteText }) });
    } catch {
        showToast(t('home.regNeedSignal'));
        okBtn.disabled = false;
        return;
    }
    if (res.status === 401) { window.location.replace('Login.html'); return; }
    if (res.ok) { close(); await refreshAfterAnnul(); showToast(t('main.regAnnulled')); return; }
    okBtn.disabled = false;
    if (res.status === 409) { close(); await refreshAfterAnnul(); showToast(t('home.regLoadNotActive')); return; }
    showToast(t(res.status === 403 ? 'main.regErr_REG_FORBIDDEN' : 'admin.saveError'));
}

// --- Cargar registro: tres pasos (cuatro con «Con mi Excel») -----------------------------------------------------------------------------------------
// start (cómo: plantilla o mi Excel; y el día si el registro es diario) → file (elegir el archivo) → map (solo «Con mi Excel»: emparejar sus columnas) → review (la revisión, sin guardar nada) → done.
// Mismas rutas y mismas reglas de la Web (inspect, import en modo preview y commit): el servidor decide. Todo esto necesita señal.
const MAX_FILE_BYTES = 60 * 1024 * 1024;       // el servidor acepta hasta 60 MB
const ISSUES_SHOWN = 200;
const CHANGES_SHOWN = 30; // los datos que cambian que se enseñan antes de cargar (el resto solo se cuenta)
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const XLSX_ACCEPT = `.xlsx,${XLSX_MIME}`;
const DIM_KEYS = ['unidad', 'unidadNombre', 'codigo', 'descripcion', 'categoria', 'udm'];
let wiz = null;
let siteBlocked = false;
const todayText = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const stampText = () => { const d = new Date(); const p2 = (x) => String(x).padStart(2, '0'); return `${todayText()}_${p2(d.getHours())}-${p2(d.getMinutes())}-${p2(d.getSeconds())}`; }; // día y hora del reloj del celular, para el nombre de un archivo que se baja
const abilities = () => { const d = currentData() || {}; const reg = currentReg(); return { template: !!d.canTemplate, excel: !!d.canExcel, active: !!reg && reg.status === 'active' && !reg.obsolete }; };
const progTrack = document.getElementById('carga-progress-track');
const progFill = document.getElementById('carga-progress-fill');
const progLabel = document.getElementById('carga-progress-label');
function setProgress(pct, label) {
    const on = pct !== null;
    progTrack.hidden = !on;
    progLabel.hidden = !on;
    if (on) { progFill.style.width = `${pct}%`; progLabel.textContent = label; }
}
const wizSteps = () => (currentReg() && currentReg().kind === 'tabla' ? ['file', 'map', 'review'] : wiz.source === 'excel' ? ['start', 'file', 'map', 'review'] : ['start', 'file', 'review']);

// Un archivo se comparte con la hoja del teléfono (WhatsApp, correo, Drive…); si el sistema no puede compartir archivos se intenta bajar directo.
async function shareFile(file) {
    try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); return; }
    } catch (err) {
        if (err && err.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast(t('home.tplappDownloadHint'));
}
async function shareTemplate(btn) {
    if (btn) btn.disabled = true;
    try {
        const res = await fetch(apiUrl(`${API}/${encodeURIComponent(regKey)}/template?lang=${currentLang()}`), { credentials: 'include' });
        if (!res.ok) throw new Error('template failed');
        const blob = await res.blob();
        await shareFile(new File([blob], `${currentLang() === 'en' ? 'Template' : 'Plantilla'}-${regKey}.xlsx`, { type: XLSX_MIME }));
    } catch {
        showToast(t('main.regTplError'));
    } finally {
        if (btn) btn.disabled = false;
    }
}

// Los dos botones del registro: «Cargar registro» y «Plantilla» (solo con el botón del árbol, un registro activo y señal).
function appendActions() {
    const reg = currentReg();
    const a = abilities();
    if (!reg || !a.active || dataState === 'cached' || !(a.template || a.excel)) return;
    const row = el('div', 'rg-app-acts');
    const load = el('button', 'rg-app-act rg-app-act-pri');
    load.type = 'button';
    load.setAttribute('data-help-key', 'appRegCargar');
    load.innerHTML = `<i class="bx bx-upload" aria-hidden="true"></i> <span>${esc(t('main.regImport'))}</span>`;
    load.addEventListener('click', startLoad);
    const tpl = el('button', 'rg-app-act');
    tpl.type = 'button';
    tpl.setAttribute('data-help-key', 'appRegPlantilla');
    tpl.innerHTML = `<i class="bx bx-download" aria-hidden="true"></i> <span>${esc(t('home.regTemplateShort'))}</span>`;
    tpl.addEventListener('click', () => shareTemplate(tpl));
    // «Columnas del registro»: cambiar el nombre y la clasificación de las columnas que ya existen (solo con permiso de cargar y con algo ya cargado)
    const cols = el('button', 'rg-app-act');
    cols.type = 'button';
    cols.setAttribute('data-help-key', 'regColumnas');
    cols.innerHTML = `<i class="bx bx-columns" aria-hidden="true"></i> <span>${esc(t('main.regColsBtn'))}</span>`;
    cols.addEventListener('click', openColumns);
    if (reg.kind === 'tabla') { row.append(load); if (a.excel && loadsByKey[regKey] && loadsByKey[regKey].loads.length) row.append(cols); } else row.append(load, tpl); // un registro libre no tiene plantilla: se carga tu propio Excel
    bodyEl.appendChild(row);
}
// --- Columnas del registro (Daniel, 2026-11-26, opción B) -----------------------------------------------------------------------------------------
// Cambiar el nombre y la clasificación de las columnas que YA existen, una sola vez y para todas las cargas. El nombre solo se cambia en los valores con día y hora; en llaves, datos y valores de nombre fijo está fijo.
// El color es de la clasificación (todas las columnas que la llevan lo comparten). No toca ningún dato.
let colsState = null;
function openColumns() {
    regScroll = getScroll();
    const mine = { data: null, draft: new Map(), clsColor: {}, busy: false, error: '', saved: '', changed: false };
    colsState = mine;
    view = 'columns';
    render();
    setScroll(0);
    fetch(apiUrl(`${API}/${encodeURIComponent(regKey)}/columns?lang=${currentLang()}`), { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
        .then((data) => { mine.data = data; })
        .catch(() => { mine.error = t('admin.saveError'); mine.data = { columns: [], classes: [], loads: 0, rows: 0, canEdit: false }; })
        .then(() => { if (colsState === mine && view === 'columns') render(); });
}
async function leaveColumns() {
    if (colsState && colsState.busy) return;
    const changed = !!(colsState && colsState.changed);
    colsState = null;
    if (changed) await Promise.all([loadRegistryData(regKey), loadRegistryLoads(regKey)]);
    view = 'registry';
    tab = 'data';
    render();
    setScroll(regScroll);
}
const colsEff = (c) => { const d = colsState.draft.get(c.id); return { name: d ? d.name : c.name, cls: d ? d.cls : (c.cls || '') }; };
// el color de una clasificación: el que se eligió aquí, el que ya tiene, o el primero libre
function colsColorOf(cls) {
    const f = foldCls(cls);
    if (!f) return null;
    if (colsState.clsColor[f] !== undefined) return colsState.clsColor[f];
    const known = (colsState.data.classes || []).find((x) => foldCls(x.name) === f);
    if (known && Number.isInteger(known.color)) return known.color;
    const used = new Set([...(colsState.data.classes || []).map((x) => x.color), ...Object.values(colsState.clsColor)]);
    for (let i = 0; i < CLASS_COLORS.length; i += 1) if (!used.has(i)) return i;
    return 0;
}
function colsDirty(c) {
    const e = colsEff(c);
    const cls = e.cls.trim();
    if (c.editName && e.name.trim() !== c.name) return true;
    if (cls !== (c.cls || '')) return true;
    return !!cls && colsColorOf(cls) !== c.color;
}
function renderColumns() {
    titleEl.textContent = t('main.regColsBtn');
    const s = colsState;
    if (!s) { view = 'registry'; render(); return; }
    const body = el('div', 'rg-app-wiz');
    const bar = el('div', 'rg-app-bar');
    if (!s.data) {
        body.appendChild(el('p', 'rg-app-note', t('main.regColsLoading')));
        bar.appendChild(wizBtn('rg-app-btn-tx', t('main.regColsClose'), leaveColumns));
        bodyEl.append(body, bar);
        return;
    }
    const cols = s.data.columns || [];
    const canEdit = !!s.data.canEdit;
    if (s.data.loads) body.appendChild(el('p', 'rg-app-sub', s.data.loads === 1 ? t('main.regColsMeta1', { rows: num(s.data.rows) }) : t('main.regColsMeta', { loads: num(s.data.loads), rows: num(s.data.rows) })));
    if (s.saved) { const ok = el('p', 'rg-app-flash', s.saved); ok.setAttribute('role', 'status'); body.appendChild(ok); }
    if (!cols.length) body.appendChild(el('p', 'rg-app-note', t('main.regColsEmpty')));
    const refs = [];
    const saveBtnRef = { node: null, discard: null };
    const labelOf = () => { const n = cols.filter(colsDirty).length; return n === 0 ? t('main.regColsSave') : (n === 1 ? t('main.regColsSave1') : t('main.regColsSaveN', { n: num(n) })); };
    const fillDots = (box, c) => {
        box.innerHTML = '';
        const cls = colsEff(c).cls.trim();
        if (!cls) return;
        const color = colsColorOf(cls);
        CLASS_COLORS.forEach((hex, i) => {
            const dot = el('button', 'rg-app-dot');
            dot.type = 'button';
            dot.style.background = hex;
            dot.setAttribute('aria-pressed', color === i ? 'true' : 'false');
            dot.setAttribute('aria-label', t(`main.flexColor_${i}`));
            dot.addEventListener('click', () => { if (s.busy) return; s.clsColor[foldCls(cls)] = i; s.saved = ''; refresh(); });
            box.appendChild(dot);
        });
    };
    // lo que cambia al escribir o elegir sin volver a dibujar la lista (así no se pierde el cursor ni el toque en un punto de color)
    const refresh = () => {
        refs.forEach(({ c, card, state, dots }) => {
            const dirty = colsDirty(c);
            card.classList.toggle('rg-app-cd-dirty', dirty);
            state.textContent = dirty ? t('main.regColChanged') : '';
            state.hidden = !dirty;
            fillDots(dots, c);
        });
        const n = cols.filter(colsDirty).length;
        if (saveBtnRef.node) { saveBtnRef.node.querySelector('span').textContent = labelOf(); saveBtnRef.node.disabled = s.busy || n === 0; }
        if (saveBtnRef.discard) saveBtnRef.discard.disabled = s.busy || n === 0;
    };
    const list = el('div', 'rg-app-cdlist');
    list.setAttribute('data-help-key', 'regColumnasVentana');
    cols.forEach((c) => {
        const card = el('div', 'rg-app-cd');
        // el nombre: se escribe en los valores con día y hora; en los demás está fijo
        const nameRow = el('div', 'rg-app-cdrow');
        if (c.editName && canEdit) {
            const input = el('input', 'pm-app-input');
            input.type = 'text'; input.maxLength = 60; input.value = c.name;
            input.setAttribute('aria-label', t('main.regColName'));
            const strip = el('button', 'rg-app-cdlinkbtn', t('main.regColStrip'));
            strip.type = 'button';
            const showStrip = () => { strip.hidden = !c.nameNoDate || input.value.trim() === c.nameNoDate; };
            input.addEventListener('input', () => { const cur = colsEff(c); s.draft.set(c.id, { name: input.value, cls: cur.cls }); s.error = ''; s.saved = ''; showStrip(); refresh(); });
            strip.addEventListener('click', () => { const cur = colsEff(c); input.value = c.nameNoDate; s.draft.set(c.id, { name: c.nameNoDate, cls: cur.cls }); showStrip(); refresh(); });
            showStrip();
            nameRow.append(input, strip);
        } else {
            const ro = el('div', 'rg-app-cdro');
            ro.appendChild(el('b', '', c.name));
            if (!c.editName) { const lock = el('span', 'rg-app-role'); lock.setAttribute('data-help-key', 'regColumnasFijo'); lock.innerHTML = `<i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.regColFixed'))}`; ro.appendChild(lock); }
            nameRow.appendChild(ro);
        }
        card.appendChild(nameRow);
        const info = el('div', 'rg-app-cdchoice');
        const roleText = `${t(`main.flexRoleS_${c.role}`)}${c.role === 'value' && c.agg ? ` · ${t(`main.flexAgg_${c.agg}`)}` : ''}`;
        // «Llave o dato» (Daniel, 2026-11-28): el papel de una llave o un dato es un botón que abre la hoja con la REVISIÓN del cambio (no cambia nada hasta confirmar); el de una columna de valor se define al cargar
        if (canEdit && c.id.startsWith('c:') && (c.role === 'key' || c.role === 'data')) {
            const roleBtn = el('button', `rg-app-role rg-app-role-btn rg-app-role-${c.role}`, `${roleText} ▾`);
            roleBtn.type = 'button';
            roleBtn.setAttribute('aria-label', `${roleText}: ${t('main.regRoleBtnTitle')}`);
            roleBtn.setAttribute('data-help-key', 'regColumnasPapel');
            roleBtn.addEventListener('click', () => openRoleSheet(c));
            info.appendChild(roleBtn);
        } else info.appendChild(el('span', 'rg-app-role', roleText));
        info.appendChild(el('small', 'rg-app-sub', c.loads === 1 ? t('main.regColLoad1') : t('main.regColLoads', { n: num(c.loads) })));
        const state = el('span', 'rg-app-pill rg-app-pill-warn');
        state.hidden = true;
        info.appendChild(state);
        card.appendChild(info);
        // la clasificación y su color
        const clsRow = el('div', 'rg-app-clsrow');
        const clsInput = el('input', 'pm-app-input');
        clsInput.type = 'text'; clsInput.maxLength = 40; clsInput.value = c.cls || ''; clsInput.disabled = !canEdit;
        clsInput.placeholder = t('main.flexClsNone');
        clsInput.setAttribute('aria-label', t('main.regColClass'));
        clsInput.setAttribute('list', 'rg-app-cls-list');
        const dots = el('span', 'rg-app-dots');
        clsInput.addEventListener('input', () => { const cur = colsEff(c); s.draft.set(c.id, { name: cur.name, cls: clsInput.value }); s.error = ''; s.saved = ''; refresh(); });
        // al terminar de escribir una clasificación nueva se le guarda su color (así no cambia sola al seguir escribiendo otras)
        clsInput.addEventListener('change', () => { const f = foldCls(clsInput.value); if (f && s.clsColor[f] === undefined) s.clsColor[f] = colsColorOf(clsInput.value); refresh(); });
        clsRow.append(clsInput, dots);
        card.appendChild(clsRow);
        refs.push({ c, card, state, dots });
        list.appendChild(card);
    });
    if (cols.length) body.appendChild(list);
    // las clasificaciones que ya existen, para elegirlas al escribir
    const datalist = el('datalist');
    datalist.id = 'rg-app-cls-list';
    ((s.data && s.data.classes) || []).forEach((x) => { const o = el('option'); o.value = x.name; datalist.appendChild(o); });
    body.appendChild(datalist);
    if (s.error) { const err = el('p', 'rg-app-error', s.error); err.setAttribute('role', 'alert'); body.appendChild(err); }
    const save = async () => {
        const changes = [];
        for (const c of cols) {
            if (!colsDirty(c)) continue;
            const e = colsEff(c);
            const name = e.name.trim();
            if (c.editName && !name) { s.error = t('main.regColsErr_FLEX_NO_NAME'); s.saved = ''; render(); return; }
            const cls = e.cls.trim();
            const change = { id: c.id, cls, color: cls ? colsColorOf(cls) : null };
            if (c.editName && name !== c.name) change.name = name;
            changes.push(change);
        }
        if (!changes.length) return;
        s.busy = true; s.error = ''; s.saved = ''; refresh();
        try {
            const res = await fetch(apiUrl(`${API}/${encodeURIComponent(regKey)}/columns`), { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ changes }) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) { const code = out && out.code; throw Object.assign(new Error('failed'), { code }); }
            s.data = out; s.draft.clear(); s.clsColor = {}; s.changed = true;
            s.saved = out.changed === 1 ? t('main.regColsSaved1') : t('main.regColsSaved', { n: num(out.changed) });
        } catch (e) {
            s.error = ['FLEX_DUP_NAME', 'FLEX_NO_NAME', 'FLEX_NAME_LOCKED', 'REG_BUSY'].includes(e.code) ? t(`main.regColsErr_${e.code}`) : t('admin.saveError');
        }
        s.busy = false;
        render();
    };
    if (canEdit && cols.length) {
        saveBtnRef.node = wizBtn('rg-app-btn-ok', labelOf(), save, true, 'bx-save');
        saveBtnRef.discard = wizBtn('rg-app-btn-tx', t('main.regColsDiscard'), () => { s.draft.clear(); s.clsColor = {}; s.error = ''; render(); }, true);
        bar.append(saveBtnRef.node, saveBtnRef.discard);
    }
    bar.appendChild(wizBtn('rg-app-btn-tx', t('main.regColsClose'), leaveColumns));
    bodyEl.append(body, bar);
    refresh();
}
// --- «Llave o dato» en la App (Daniel, 2026-11-28, «Sí a las recomendadas»): cambiar el papel de una columna que ya existe, con la misma revisión y las mismas reglas de la Web (el servidor decide) ---------------------
// Tocar el papel abre una hoja desde abajo que REVISA (cuántos renglones se vuelven a identificar, si alguno se juntaría, cuántos no traen valor, qué análisis la usan) y no escribe nada hasta tocar el botón grande.
// Dato → llave nunca junta renglones; llave → dato se bloquea si algún renglón se juntaría (se muestran ejemplos y se puede compartir la lista completa en Excel). Siempre debe quedar al menos una llave.
function openRoleSheet(c) {
    const s = colsState;
    if (!s || s.busy) return;
    const to = c.role === 'key' ? 'data' : 'key';
    const roleName = (r) => t(r === 'key' ? 'main.regRoleKey' : 'main.regRoleData');
    const pl = (key, n, params) => t(n === 1 ? `${key}1` : key, params);
    const url = apiUrl(`${API}/${encodeURIComponent(regKey)}/columns/role`);
    const post = async (body, path = '', asBlob = false) => {
        let res;
        try { res = await fetch(`${url}${path}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw Object.assign(new Error('offline'), { offline: true }); }
        if (res.status === 401) { window.location.replace('Login.html'); throw new Error('session'); }
        if (!res.ok) throw Object.assign(new Error('failed'), { body: await res.json().catch(() => ({})) });
        return asBlob ? res.blob() : res.json();
    };
    const errText = (e) => {
        if (e && e.offline) return t('home.regNeedSignal');
        const code = e && e.body && e.body.code;
        return ['FLEX_LAST_KEY', 'FLEX_ROLE_LOCKED', 'FLEX_ROLE_SAME', 'FLEX_KEY_CLASH', 'REG_BUSY', 'BAD_COLUMN'].includes(code) ? t(`main.regRoleErr_${code}`) : t('admin.saveError');
    };
    const st = { step: 'check', chk: null, err: '' };
    const backdrop = el('div', 'rg-app-sheet');
    const panel = el('div', 'rg-app-sheet-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('data-help-key', 'regColumnasPapel');
    backdrop.appendChild(panel);
    const onKey = (event) => { if (event.key === 'Escape' && st.step !== 'work') close(); };
    const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', (event) => { if (event.target === backdrop && st.step !== 'work') close(); });
    const box = (kind, title, text) => { const b = el('div', `rg-app-rbox${kind ? ` rg-app-rbox-${kind}` : ''}`); b.appendChild(el('b', '', title)); if (text) b.appendChild(el('span', '', text)); return b; };
    const progress = () => { const bar = el('div', 'rg-app-rprog'); bar.setAttribute('aria-hidden', 'true'); bar.appendChild(el('i')); return bar; };
    const cancelBtn = (label) => wizBtn('rg-app-btn-tx', label || t('main.regCancel'), close);
    const apply = async (acceptEmpty) => {
        st.step = 'work'; s.busy = true; paint();
        try {
            const res = await post({ id: c.id, to, apply: true, acceptEmpty: !!acceptEmpty });
            s.changed = true; s.busy = false;
            s.saved = pl('main.regRoleDone', res.changing, { n: num(res.changing), name: res.column.name, role: roleName(res.column.to) });
            try { const fresh = await fetch(apiUrl(`${API}/${encodeURIComponent(regKey)}/columns?lang=${currentLang()}`), { credentials: 'include' }); if (fresh.ok) s.data = await fresh.json(); } catch { /* sin señal: la lista se actualiza al volver a entrar */ }
            close();
            if (colsState === s && view === 'columns') render();
            return;
        } catch (e) {
            if (e.body && e.body.rows !== undefined) { st.chk = e.body; st.step = 'result'; } // la revisión de ahora ya no dice lo mismo (algo cambió): se muestra otra vez
            else { st.step = 'error'; st.err = errText(e); }
        }
        s.busy = false; paint();
    };
    const shareClashes = async (btn) => {
        btn.disabled = true;
        try {
            const blob = await post({ id: c.id, to }, `/clashes?lang=${currentLang()}`, true);
            await shareFile(new File([blob], `${t('main.regRoleXlFile')}-${c.name}.xlsx`.replace(/[\\/:*?"<>|]+/g, ' '), { type: XLSX_MIME }));
        } catch (e) { showToast(errText(e)); }
        btn.disabled = false;
    };
    function paint() {
        panel.replaceChildren(el('h3', '', t('main.regRoleTitle', { name: c.name, from: roleName(c.role), to: roleName(to) })));
        if (st.step === 'check') { panel.append(box('', t('main.regRoleChecking'), t('main.regRoleCheckingNote')), progress()); return; }
        if (st.step === 'work') { panel.append(box('', t('main.regRoleWorking'), t('main.regRoleWorkingNote')), progress()); return; }
        if (st.step === 'error') { panel.append(box('bad', st.err, ''), cancelBtn(t('main.regRoleUnderstood'))); return; }
        const k = st.chk;
        if (k.clash > 0) {
            panel.append(box('bad', pl('main.regRoleClashTitle', k.clash, { n: num(k.clash) }), t('main.regRoleClashText', { name: c.name })));
            const ex = el('div', 'rg-app-rex');
            (k.examples || []).forEach((x) => { const row = el('div'); row.append(el('small', '', t('main.regRoleClashKey')), el('span', '', x.key), el('small', '', t('main.regRoleClashVals', { name: c.name })), el('span', '', x.values.map((v) => (v === '' ? '—' : v)).join(' · '))); ex.appendChild(row); });
            panel.append(ex, el('p', 'rg-app-note', t('main.regRoleClashNote', { shown: num((k.examples || []).length), n: num(k.clash) })));
            const share = wizBtn('rg-app-btn-out', t('main.regRoleShare'), () => shareClashes(share), false, 'bx-share-alt');
            panel.append(share, cancelBtn());
            return;
        }
        if (k.noKey > 0) { panel.append(box('bad', t('main.regRoleErr_FLEX_LAST_KEY'), ''), cancelBtn(t('main.regRoleUnderstood'))); return; }
        const lines = el('ul');
        lines.appendChild(el('li', '', pl(to === 'key' ? 'main.regRoleRowsKey' : 'main.regRoleRowsData', k.changing, { n: num(k.changing), name: c.name })));
        lines.appendChild(el('li', '', t('main.regRoleNoMerge')));
        if (k.analyses && k.analyses.length) lines.appendChild(el('li', '', t(k.analyses.length === 1 ? 'main.regRoleAnalyses1' : 'main.regRoleAnalyses', { n: num(k.analyses.length), names: k.analyses.slice(0, 4).join(', ') })));
        if (k.empty > 0) {
            const b = box('warn', pl('main.regRoleEmptyTitle', k.empty, { n: num(k.empty), name: c.name }), t('main.regRoleEmptyText'));
            b.appendChild(lines);
            panel.append(b, wizBtn('rg-app-btn-pri', t('main.regRoleGoAnyway'), () => apply(true)), cancelBtn());
            return;
        }
        const b = box('ok', t('main.regRoleOkTitle'), '');
        b.appendChild(lines);
        panel.append(b, wizBtn('rg-app-btn-pri', t(to === 'key' ? 'main.regRoleGoKey' : 'main.regRoleGoData'), () => apply(false)), cancelBtn(), el('p', 'rg-app-note rg-app-center', t('main.regRoleTakes')));
    }
    paint();
    document.body.appendChild(backdrop);
    post({ id: c.id, to }).then((chk) => { st.chk = chk; st.step = 'result'; }, (e) => { st.step = 'error'; st.err = errText(e); }).then(() => { if (backdrop.isConnected) paint(); });
}
async function startLoad() {
    const reg = currentReg();
    const a = abilities();
    if (!reg || !(a.template || a.excel)) return;
    regScroll = getScroll();
    // toda operación va ligada a un centro de costos completo (como en las demás pantallas de la App)
    siteBlocked = await window.AppSiteGate.blocked();
    // una tabla libre se carga siempre con tu Excel: no hay paso de «cómo» y se va directo al archivo
    const flexReg = reg.kind === 'tabla';
    wiz = { step: flexReg ? 'file' : 'start', source: a.template && !flexReg ? 'plantilla' : 'excel', file: null, buffer: null, info: null, sheet: null, include: new Set(), picks: {}, day: todayText(), preview: null, result: null, busy: false, error: '', mode: 'file', pasteText: '', fmode: 'asis', cols: [], time: nowTime(), classColors: {}, classSeeded: false, view: 'all', open: {} };
    view = 'wizard';
    render();
    setScroll(0);
}
function leaveWizard() {
    wiz = null;
    view = 'registry';
    tab = 'data';
    render();
    setScroll(regScroll);
}
function wizardBack() {
    if (!wiz) { leaveWizard(); return; }
    if (wiz.busy) return;
    if (wiz.step === 'done') { leaveWizard(); return; }
    const order = wizSteps();
    const i = order.indexOf(wiz.step);
    if (i <= 0) { leaveWizard(); return; }
    wiz.step = order[i - 1];
    wiz.error = '';
    wiz.preview = null;
    if (wiz.step === 'file') { wiz.file = null; wiz.buffer = null; wiz.info = null; }
    render();
    setScroll(0);
}

// --- Hablar con el servidor ------------------------------------------------------------------------------------------------------------------------
function errorTextOf(err) {
    const body = (err && err.body) || {};
    if (!err || !err.body) return t('home.regLoadNeedSignal');
    if (body.code === 'IMPORT_HEADERS') return t('main.regErr_IMPORT_HEADERS', { missing: (body.missing || []).map((k) => (k === 'value' ? t('main.regValueColumn') : t(`main.regDim_${k}`))).join(', ') });
    if (body.code === 'DISK_FULL' && Number.isFinite(body.freeMb)) return t('main.regErr_DISK_FULL_N', { free: body.freeMb, reusable: body.reusableMb || 0 });
    return ['IMPORT_FILE', 'IMPORT_EMPTY', 'IMPORT_TOO_BIG', 'IMPORT_DAY', 'IMPORT_DAY_FUTURE', 'REG_FORBIDDEN', 'REG_BUSY', 'COST_CENTER_REQUIRED', 'IMPORT_ERROR', 'DISK_FULL', 'FLEX_CONFIG', 'FLEX_DUP_NAME', 'FLEX_NO_KEY', 'IMPORT_STAMP', 'IMPORT_TOO_MANY_COLUMNS'].includes(body.code) ? t(`main.regErr_${body.code}`) : t('admin.saveError');
}
const problemText = (issue) => t(`main.regProb_${issue.problem}`);
async function post(path, query, body) {
    let res;
    try {
        res = await fetch(apiUrl(`${API}/${encodeURIComponent(regKey)}/${path}?${new URLSearchParams(query).toString()}`), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/octet-stream' }, body });
    } catch {
        throw new Error('network');
    }
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function currentMapping() {
    const reg = currentReg();
    const dims = {};
    Object.entries(wiz.picks).forEach(([col, dim]) => { if (dim && dim !== 'value' && dims[dim] === undefined) dims[dim] = Number(col); });
    const mapping = { dims, valueCols: [], valueCol: null };
    if (reg.kind === 'month') (wiz.info.mapping.valueCols || []).forEach((v) => { if (wiz.include.has(v.col)) mapping.valueCols.push(v); });
    else { const at = Object.entries(wiz.picks).find(([, dim]) => dim === 'value'); if (at) mapping.valueCol = Number(at[0]); }
    return mapping;
}
function importQuery(mode) {
    const reg = currentReg();
    if (reg.kind === 'tabla') return { mode, header: String(wiz.info.headerRow), sheet: wiz.sheet || '', file: wiz.file ? wiz.file.name : '', cfg: JSON.stringify(flexConfig()), stamp: flexStampIso() };
    const q = { mode, source: wiz.source, file: wiz.file ? wiz.file.name : '' };
    if (wiz.sheet) q.sheet = wiz.sheet;
    if (reg.kind === 'day') q.day = wiz.day;
    if (wiz.source === 'excel') { q.mapping = JSON.stringify(currentMapping()); q.header = String(wiz.info.headerRow); }
    return q;
}
async function inspect(sheet) {
    const reg = currentReg();
    const q = {};
    if (sheet) q.sheet = sheet;
    wiz.info = await post('inspect', q, wiz.buffer);
    wiz.sheet = wiz.info.sheet;
    if (reg.kind === 'tabla') {
        // si el registro ya tuvo cargas, cada título se reconoce solo (por el título que traía en una carga anterior) y toma lo ya definido: «ya existe». Uno que trae otro nombre pero se parece a una columna que ya existe
        // queda «por confirmar» (se decide si es esa o una nueva adicional); lo demás es una nueva adicional con la marca «Nueva».
        const prevRoles = wiz.info.prevMode === 'roles';
        const known = exMap();
        wiz.cols = wiz.info.headers.map((h, k) => {
            const p = h.prefill;
            if (p && p.cls && Number.isInteger(p.color) && wiz.classColors[foldCls(p.cls)] === undefined) wiz.classColors[foldCls(p.cls)] = p.color;
            const c = { i: h.index, text: h.text, example: wiz.info.sample[0] ? wiz.info.sample[0].values[k] : '', st: 'new', link: '', sug: '', sugState: '', isNew: !!wiz.info.prevMode, sel: false,
                role: p && prevRoles ? p.role : (prevRoles && h.suggest.role === 'key' ? 'data' : h.suggest.role), agg: p && prevRoles && p.agg ? p.agg : h.suggest.agg, stampName: p && prevRoles ? p.stampName !== false : h.suggest.stampName !== false,
                name: (p && p.name) || h.text, cls: (p && p.cls) || '', upd: p && prevRoles ? p.upd !== false : true }; // «ya existe»: Actualizar la que ya existe (omisión) o Agregar una nueva con día y hora si así se eligió la última vez
            if (prevRoles && p && p.role === 'skip') { c.st = 'skip'; c.isNew = false; c.role = h.suggest.role; c.name = h.text; }
            else if (prevRoles && p && known.has(p.name)) { c.st = 'exist'; c.link = p.name; c.isNew = false; }
            else if (prevRoles && p) c.isNew = false;
            else if (prevRoles && h.link && known.has(h.link.name)) {
                if (h.link.score >= 1) { c.st = 'exist'; c.link = h.link.name; c.isNew = false; } else { c.sug = h.link.name; c.sugState = 'pending'; }
            }
            return c;
        });
        if (wiz.info.prevMode && !wiz.prevApplied) { wiz.prevApplied = true; wiz.fmode = wiz.info.prevMode; }
        return;
    }
    wiz.include = new Set((wiz.info.mapping.valueCols || []).map((v) => v.col));
    wiz.picks = {};
    Object.entries(wiz.info.mapping.dims || {}).forEach(([dim, col]) => { wiz.picks[col] = dim; });
    if (reg.kind === 'day' && wiz.info.mapping.valueCol !== null && wiz.info.mapping.valueCol !== undefined) wiz.picks[wiz.info.mapping.valueCol] = 'value';
}
function failFile(text) {
    wiz.error = text;
    wiz.busy = false;
    wiz.step = 'file';
    wiz.file = null; wiz.buffer = null; wiz.info = null;
    render();
}
async function chooseFile(file) {
    if (!file || wiz.busy) return;
    wiz.error = '';
    if (file.size > MAX_FILE_BYTES) { wiz.error = t('main.regErr_IMPORT_TOO_BIG'); render(); return; }
    wiz.file = file;
    wiz.busy = true;
    render();
    try { wiz.buffer = await file.arrayBuffer(); } catch { failFile(t('main.regErr_IMPORT_FILE')); return; }
    try {
        await inspect(null);
        if (wiz.info.missing && wiz.info.missing.length && wiz.source === 'plantilla') { const err = new Error('headers'); err.body = { code: 'IMPORT_HEADERS', missing: wiz.info.missing }; throw err; }
        if (wiz.source === 'excel') { wiz.step = 'map'; wiz.busy = false; render(); setScroll(0); return; }
        await review();
    } catch (err) {
        failFile(errorTextOf(err));
    }
}
// La revisión: lo que haría la carga, sin guardar nada.
async function review() {
    const reg = currentReg();
    if (reg.kind === 'tabla') {
        const bad = flexProblem();
        if (bad) { wiz.error = bad; wiz.busy = false; render(); return; }
    } else if (wiz.source === 'excel') {
        const m = currentMapping();
        const noValue = reg.kind === 'month' ? !m.valueCols.length : m.valueCol === null;
        if (m.dims.unidad === undefined || m.dims.codigo === undefined || noValue) {
            wiz.error = t('main.regErr_IMPORT_HEADERS', { missing: [m.dims.unidad === undefined ? t('main.regDim_unidad') : '', m.dims.codigo === undefined ? t('main.regDim_codigo') : '', noValue ? t('main.regValueColumn') : ''].filter(Boolean).join(', ') });
            wiz.busy = false;
            render();
            return;
        }
    }
    wiz.busy = true;
    wiz.error = '';
    render();
    try {
        wiz.preview = await post('import', importQuery('preview'), wiz.buffer);
        wiz.step = 'review';
        wiz.busy = false;
        render();
        setScroll(0);
    } catch (err) {
        wiz.error = errorTextOf(err);
        wiz.busy = false;
        if (wiz.step === 'file') failFile(wiz.error); else render();
    }
}
async function commitLoad() {
    wiz.busy = true;
    wiz.error = '';
    render();
    try {
        wiz.result = await post('import', importQuery('commit'), wiz.buffer);
        await Promise.all([loadRegistries(), loadRegistryData(regKey), loadRegistryLoads(regKey)]);
        wiz.step = 'done';
        wiz.busy = false;
        render();
        setScroll(0);
    } catch (err) {
        wiz.error = errorTextOf(err);
        wiz.busy = false;
        render();
    }
}
async function downloadIssues() {
    const L = currentLang();
    const heads = L === 'en' ? ['Row', 'Unit', 'Code', 'Period', 'In the file', 'Saved', 'What happens'] : ['Fila', 'Unidad', 'Código', 'Periodo', 'En el archivo', 'Guardado', 'Qué pasa'];
    const rows = wiz.preview.issues.map((i) => [i.line, i.unidad, i.codigo, i.period ? periodLabel(i.period) : '', i.file === undefined ? '' : i.file, i.saved === undefined ? '' : i.saved, problemText(i)]);
    try {
        const filename = `${t('main.regIssuesFile')}_${stampText()}`;
        const res = await fetch(apiUrl('/api/business/export/xlsx'), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: t('main.regIssuesFile'), filename, columns: heads.map((label) => ({ label })), rows }) });
        if (!res.ok) throw new Error('export failed');
        await shareFile(new File([await res.blob()], `${filename}.xlsx`, { type: XLSX_MIME }));
    } catch {
        showToast(t('main.regTplError'));
    }
}

// --- Los pasos ---------------------------------------------------------------------------------------------------------------------------------
const wizBtn = (cls, text, onClick, disabled, iconClass) => {
    const btn = el('button', `rg-app-btn ${cls}`);
    btn.type = 'button';
    if (iconClass) btn.innerHTML = `<i class="bx ${iconClass}" aria-hidden="true"></i> <span>${esc(text)}</span>`; else btn.textContent = text;
    btn.disabled = !!disabled;
    btn.addEventListener('click', onClick);
    return btn;
};
function renderWizard() {
    titleEl.textContent = t('main.regImport');
    const steps = wizSteps();
    const idx = Math.max(0, steps.indexOf(wiz.step));
    const done = wiz.step === 'done';
    setProgress(done ? 100 : Math.round(((idx + 1) / steps.length) * 100), done ? t('home.regReady') : t('home.regStep', { n: idx + 1, total: steps.length }));
    const body = el('div', 'rg-app-wiz');
    const bar = el('div', 'rg-app-bar');
    ({ start: stepStart, file: stepFile, map: stepMap, review: stepReview, done: stepDone })[wiz.step](body, bar);
    if (wiz.error) { const err = el('p', 'rg-app-error', wiz.error); err.setAttribute('role', 'alert'); body.appendChild(err); }
    bodyEl.append(body, bar);
}
// Paso 1: cómo (con la plantilla o con mi Excel) y, si el registro es diario, de qué día son las existencias.
function stepStart(body, bar) {
    const reg = currentReg();
    const a = abilities();
    body.appendChild(el('h3', '', t('home.regWizHow')));
    const opt = (id, labelKey, enabled) => {
        const btn = el('button', `rg-app-opt${wiz.source === id ? ' rg-app-opt-on' : ''}${enabled ? '' : ' rg-app-opt-off'}`);
        btn.type = 'button';
        btn.disabled = !enabled;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', wiz.source === id ? 'true' : 'false');
        btn.innerHTML = '<span class="rg-app-optic"><i class="bx bxs-file" aria-hidden="true"></i></span>';
        btn.appendChild(el('b', '', t(labelKey)));
        btn.appendChild(el('span', `rg-app-rad${wiz.source === id ? ' rg-app-rad-on' : ''}`)).innerHTML = wiz.source === id ? '<i class="bx bx-check" aria-hidden="true"></i>' : '';
        btn.addEventListener('click', () => { wiz.source = id; wiz.error = ''; render(); });
        return btn;
    };
    const ways = el('div', 'rg-app-ways');
    ways.setAttribute('role', 'radiogroup');
    ways.setAttribute('data-help-key', 'appRegWizComo');
    ways.append(opt('plantilla', 'main.regWayTemplate', a.template), opt('excel', 'main.regWayExcel', a.excel));
    body.appendChild(ways);
    if (wiz.source === 'plantilla') {
        const link = el('button', 'rg-app-link');
        link.type = 'button';
        link.innerHTML = `<i class="bx bx-download" aria-hidden="true"></i> <span>${esc(t('main.regTemplate'))}</span>`;
        link.addEventListener('click', () => shareTemplate(link));
        body.appendChild(link);
    }
    if (reg.kind === 'day') {
        const field = el('label', 'aa-app-field');
        field.setAttribute('data-help-key', 'appRegWizDia');
        const input = el('input', 'pm-app-input');
        input.type = 'date';
        input.value = wiz.day;
        input.max = todayText();
        input.addEventListener('input', () => { wiz.day = input.value; });
        input.addEventListener('change', () => { wiz.day = input.value; });
        field.append(el('span', '', t('main.regDayLabel')), input);
        body.appendChild(field);
    }
    bar.appendChild(wizBtn('rg-app-btn-pri', t('home.regContinue'), () => {
        if (reg.kind === 'day' && !wiz.day) { wiz.error = t('main.regErr_IMPORT_DAY'); render(); return; }
        wiz.error = '';
        wiz.step = 'file';
        render();
        setScroll(0);
    }, !wiz.source || (wiz.source === 'plantilla' ? !a.template : !a.excel)));
}
// Lo pegado de Excel (celdas separadas por tabulador) se vuelve un .xlsx de una hoja y sigue el mismo camino que un archivo elegido (Daniel, 2026-11-25: «como cargábamos la plantilla que la podíamos pegar»).
function pastedFile(text) {
    const T = window.SkuTemplate;
    const X = window.SimpleXlsx;
    if (!T || !X) return null;
    const rows = T.parseDelimited(text);
    if (!rows.length) return null;
    return new File([X.writeXlsx([{ name: t('main.regPastedName'), rows }])], `${t('main.regPastedName')}.xlsx`, { type: XLSX_MIME });
}
function pasteGo() {
    const file = pastedFile(wiz.pasteText);
    if (!file) { wiz.error = t('main.tplNoRows'); render(); return; }
    chooseFile(file);
}
// Paso 2: el archivo. Se elige del teléfono o se pegan las celdas copiadas de Excel; al elegirlo se revisa solo (con la plantilla se pasa directo a la revisión).
function stepFile(body, bar) {
    body.appendChild(el('h3', '', t('home.regWizFile')));
    const seg = el('div', 'tplapp-seg');
    seg.setAttribute('role', 'group');
    [['file', 'main.tplModeFile', 'tplUpload'], ['paste', 'main.tplModePaste', 'tplPaste']].forEach(([mode, labelKey, help]) => {
        const btn = el('button', '', t(labelKey));
        btn.type = 'button';
        btn.setAttribute('aria-pressed', wiz.mode === mode ? 'true' : 'false');
        btn.setAttribute('data-help-key', help);
        btn.disabled = wiz.busy;
        btn.addEventListener('click', () => { wiz.mode = mode; wiz.error = ''; render(); });
        seg.appendChild(btn);
    });
    body.appendChild(seg);
    if (wiz.mode === 'paste') {
        const box = el('textarea', 'relapp-input tplapp-paste');
        box.spellcheck = false;
        box.placeholder = t('main.tplPastePlaceholder');
        box.value = wiz.pasteText;
        box.disabled = wiz.busy;
        box.setAttribute('data-help-key', 'tplPaste');
        box.addEventListener('input', () => { wiz.pasteText = box.value; });
        box.addEventListener('paste', () => setTimeout(() => { wiz.pasteText = box.value; if (wiz.pasteText.trim() && !wiz.busy) pasteGo(); }, 50));
        body.appendChild(box);
        bar.appendChild(wizBtn('rg-app-btn-pri', t(wiz.busy ? 'main.regReading' : 'main.tplPasteGo'), pasteGo, wiz.busy));
    } else {
        const pick = el('label', `rg-app-pick${wiz.busy ? ' rg-app-pick-busy' : ''}`);
        pick.setAttribute('for', 'rg-app-file');
        pick.setAttribute('data-help-key', 'appRegWizArchivo');
        pick.innerHTML = `<i class="bx ${wiz.busy ? 'bx-loader-alt bx-spin' : 'bx-upload'}" aria-hidden="true"></i>`;
        pick.appendChild(el('b', '', t(wiz.busy ? 'main.regReading' : 'home.regTapToPick')));
        const input = el('input');
        input.type = 'file';
        input.id = 'rg-app-file';
        input.accept = XLSX_ACCEPT;
        input.disabled = wiz.busy;
        input.addEventListener('change', () => { const file = (input.files || [])[0]; input.value = ''; chooseFile(file); });
        pick.appendChild(input);
        body.appendChild(pick);
    }
    if (wiz.file) {
        const card = el('div', 'pm-app-card rg-app-filecard');
        card.innerHTML = '<span class="rg-app-optic"><i class="bx bxs-file" aria-hidden="true"></i></span>';
        const text = el('span', 'rg-app-main');
        text.append(el('b', '', wiz.file.name), el('span', 'rg-app-sub', `${Math.max(1, Math.round(wiz.file.size / 1024))} KB`));
        card.appendChild(text);
        body.appendChild(card);
    }
    bar.appendChild(wizBtn('rg-app-btn-tx', t('home.regBack'), wizardBack, wiz.busy));
}
// Paso 3 de «Con mi Excel»: cada columna del archivo y cómo se carga (la unidad, el código y el valor son obligatorios).
function stepMap(body, bar) {
    const reg = currentReg();
    if (reg.kind === 'tabla') { stepMapFlex(body, bar); return; }
    const info = wiz.info;
    body.appendChild(el('h3', '', t('main.regMapTitle')));
    const monthCols = new Map((info.mapping.valueCols || []).map((v) => [v.col, v.period]));
    body.appendChild(el('p', 'pm-app-note', t(reg.kind === 'month' ? 'main.regMapRead' : 'main.regMapReadDay', { cols: info.headers.length, months: monthCols.size, rows: num(info.rowsDeclared) })));
    if ((info.sheets || []).length > 1) {
        const field = el('label', 'aa-app-field');
        const select = el('select', 'pm-app-input');
        info.sheets.forEach((sh) => { const o = el('option', '', sh.name); o.value = sh.name; select.appendChild(o); });
        select.value = wiz.sheet;
        select.addEventListener('change', async () => {
            wiz.busy = true; wiz.error = ''; render();
            try { await inspect(select.value); wiz.busy = false; render(); } catch (err) { wiz.error = errorTextOf(err); wiz.busy = false; render(); }
        });
        field.append(el('span', '', t('main.regSheet')), select);
        body.appendChild(field);
    }
    const list = el('div', 'rg-app-maplist');
    list.setAttribute('data-help-key', 'appRegWizMapeo');
    const dimOptions = (selected, includeValue) => {
        const opts = [['', t('main.regNotLoaded')], ...DIM_KEYS.map((d) => [d, t(`main.regDim_${d}`)])];
        if (includeValue) opts.push(['value', t('main.regValueColumn')]);
        return opts.map(([v, label]) => { const o = el('option', '', label); o.value = v; if (selected === v) o.selected = true; return o; });
    };
    info.headers.forEach((h, i) => {
        const row = el('div', 'rg-app-maprow');
        const name = el('span', 'rg-app-mapname');
        const sample = info.sample && info.sample[0] ? info.sample[0].values[i] : '';
        name.append(el('b', '', h.text), el('small', '', sample === undefined || sample === null ? '' : String(sample)));
        row.appendChild(name);
        if (reg.kind === 'month' && monthCols.has(h.index)) {
            const label = el('label', 'rg-app-switch');
            const box = el('input');
            box.type = 'checkbox';
            box.checked = wiz.include.has(h.index);
            box.addEventListener('change', () => { if (box.checked) wiz.include.add(h.index); else wiz.include.delete(h.index); });
            label.append(box, el('span', '', t('main.regAsMonth', { period: periodLabel(monthCols.get(h.index)) })));
            row.appendChild(label);
        } else {
            const select = el('select', 'pm-app-input rg-app-mapsel');
            select.setAttribute('aria-label', h.text);
            dimOptions(wiz.picks[h.index] || '', reg.kind === 'day').forEach((o) => select.appendChild(o));
            select.addEventListener('change', () => { wiz.picks[h.index] = select.value; });
            row.appendChild(select);
        }
        list.appendChild(row);
    });
    body.appendChild(list);
    bar.append(wizBtn('rg-app-btn-pri', t('main.regReview'), review, wiz.busy), wizBtn('rg-app-btn-tx', t('main.regChooseAnother'), () => { wiz.step = 'file'; wiz.file = null; wiz.buffer = null; wiz.info = null; wiz.error = ''; render(); setScroll(0); }, wiz.busy));
}
// --- Cargar a una TABLA LIBRE: «tal cual» o el papel de cada columna (llave, dato, columna nueva que se suma o se toma uno, no se carga); cada columna se puede renombrar; el día y la hora de la carga se eligen aquí ----------
// la paleta de las clasificaciones de columnas (la misma de la Web)
const CLASS_COLORS = ['#3f78ad', '#b23fb8', '#2b8456', '#b57a05', '#4f58c2', '#c4473a'];
const foldCls = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
const nextClassColor = () => { const used = new Set(Object.values(wiz.classColors)); for (let i = 0; i < CLASS_COLORS.length; i += 1) if (!used.has(i)) return i; return Object.keys(wiz.classColors).length % CLASS_COLORS.length; };
const ensureClassColor = (c) => { const f = foldCls(c.cls); if (f && wiz.classColors[f] === undefined) wiz.classColors[f] = nextClassColor(); };
const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
// lo que lleva la ventana de columnas de una tabla libre (App): una tarjeta por columna con UNA decisión (ya existe / nueva adicional / no se carga), igual que en la Web
const foldName = (v) => String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const exMap = () => new Map(((wiz.info && wiz.info.existing) || []).map((e) => [e.name, e]));
const hasExisting = () => !!(wiz.info && wiz.info.existing && wiz.info.existing.length);
// ¿esta columna que «ya existe» actualiza la que hay? Valor con día y hora: lo que se eligió (omisión: actualizar); Valor de nombre fijo o Dato: siempre; Llave: no aplica (Daniel, 2026-12-09)
const flexUpdOf = (c, e) => (e.role === 'value' ? (e.stampName ? c.upd !== false : true) : (e.role === 'data' ? true : undefined));
// lo que de verdad se manda de una columna: lo ya definido si «ya existe», lo que se escribió si es nueva
const flexEffective = (c) => {
    if (wiz.fmode === 'asis') return { name: c.name, role: 'data', agg: 'sum', stampName: true, cls: c.cls || '', color: c.cls ? wiz.classColors[foldCls(c.cls)] : null };
    if (c.st === 'skip') return { name: c.text, role: 'skip', agg: 'sum', stampName: true, cls: '', color: null };
    if (c.st === 'exist') {
        const e = exMap().get(c.link);
        if (e) return { name: e.name, role: e.role, agg: e.agg, stampName: e.stampName, cls: e.cls || '', color: Number.isInteger(e.color) ? e.color : null, upd: flexUpdOf(c, e) };
    }
    return { name: c.name, role: c.role, agg: c.agg, stampName: c.stampName, cls: c.cls || '', color: c.cls ? wiz.classColors[foldCls(c.cls)] : null };
};
// lo que se puede revisar sin ir al servidor: un día y una hora válidos, columnas por confirmar, una llave al menos y nombres sin repetir
function flexProblem() {
    const stamp = new Date(`${wiz.day}T${wiz.time || '00:00'}`);
    if (!wiz.day || Number.isNaN(stamp.getTime())) return t('main.regErr_IMPORT_STAMP');
    if (wiz.fmode === 'roles') {
        const pend = wiz.cols.filter((c) => c.st === 'new' && c.sugState === 'pending');
        if (pend.length) return t('main.flexErrPending', { list: pend.map((c) => `«${c.text}» → «${c.sug}»`).join(', ') });
        const noLink = wiz.cols.find((c) => c.st === 'exist' && !c.link);
        if (noLink) return t('main.flexErrNoLink', { name: noLink.text });
    }
    const noName = wiz.cols.find((c) => (wiz.fmode === 'asis' || c.st === 'new') && !String(c.name || '').trim());
    if (noName) return t('main.flexErrNoName', { name: noName.text });
    const used = wiz.cols.filter((c) => wiz.fmode === 'asis' || c.st !== 'skip').map(flexEffective);
    if (wiz.fmode === 'roles' && !used.some((c) => c.role === 'key')) return t('main.regErr_FLEX_NO_KEY');
    const seen = new Set();
    for (const c of used) { const f = foldName(c.name); if (seen.has(f)) return t('main.regErr_FLEX_DUP_NAME'); seen.add(f); }
    return '';
}
const flexConfig = () => ({ mode: wiz.fmode, columns: wiz.cols.map((c) => { const e = flexEffective(c); return { i: c.i, src: c.text, name: e.name, role: e.role, agg: e.agg, stampName: e.stampName, cls: e.cls, color: e.color, ...(wiz.fmode === 'roles' && typeof e.upd === 'boolean' ? { upd: e.upd } : {}) }; }) });
const flexStampIso = () => { const d = new Date(`${wiz.day}T${wiz.time || '00:00'}`); return Number.isNaN(d.getTime()) ? '' : d.toISOString(); };
function stepMapFlex(body, bar) {
    const info = wiz.info;
    const roles = wiz.fmode === 'roles';
    // las clasificaciones que ya tiene el registro (con su color): al escribir una igual se toma el mismo color
    if (!wiz.classSeeded) { wiz.classSeeded = true; ((currentData() && currentData().classes) || []).forEach((x) => { wiz.classColors[foldCls(x.name)] = x.color; }); }
    body.appendChild(el('h3', '', t('main.regMapTitle')));
    const ways = el('div', 'rg-app-ways');
    ways.setAttribute('role', 'radiogroup');
    ways.setAttribute('data-help-key', 'appRegFlexModo');
    [['asis', 'main.flexModeAsis'], ['roles', 'main.flexModeRoles']].forEach(([id, labelKey]) => {
        const on = wiz.fmode === id;
        const btn = el('button', `rg-app-opt${on ? ' rg-app-opt-on' : ''}`);
        btn.type = 'button';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', on ? 'true' : 'false');
        btn.innerHTML = '<span class="rg-app-optic"><i class="bx bxs-file" aria-hidden="true"></i></span>';
        btn.appendChild(el('b', '', t(labelKey)));
        btn.appendChild(el('span', `rg-app-rad${on ? ' rg-app-rad-on' : ''}`)).innerHTML = on ? '<i class="bx bx-check" aria-hidden="true"></i>' : '';
        btn.addEventListener('click', () => { wiz.fmode = id; wiz.error = ''; const y = getScroll(); render(); setScroll(y); });
        ways.appendChild(btn);
    });
    body.appendChild(ways);
    body.appendChild(el('p', 'pm-app-note', t('main.flexRead', { cols: info.headers.length, rows: num(info.rowsDeclared) })));
    if ((info.sheets || []).length > 1) {
        const field = el('label', 'aa-app-field');
        const select = el('select', 'pm-app-input');
        info.sheets.forEach((sh) => { const o = el('option', '', sh.name); o.value = sh.name; select.appendChild(o); });
        select.value = wiz.sheet;
        select.addEventListener('change', async () => {
            wiz.busy = true; wiz.error = ''; render();
            try { await inspect(select.value); wiz.busy = false; render(); } catch (err) { wiz.error = errorTextOf(err); wiz.busy = false; render(); }
        });
        field.append(el('span', '', t('main.regSheet')), select);
        body.appendChild(field);
    }
    // ---- la lista de columnas (Daniel, 2026-11-26, «La opción A, hazlo!»): un bloque por columna del Excel, todos a la vista y en el orden del archivo (antes: tarjetas en grupos cerrados), cada uno con UNA decisión ----
    const rerender = () => { const y = getScroll(); render(); setScroll(y); };
    const inView = (c) => wiz.view === 'all' || (roles && ((wiz.view === 'new' && c.st === 'new') || (wiz.view === 'skip' && c.st === 'skip')));
    const segBtn = (label, pressed, onClick, state, title) => { const b = el('button', '', label); b.type = 'button'; b.setAttribute('aria-pressed', pressed ? 'true' : 'false'); if (state) b.dataset.st = state; if (title) b.title = title; b.addEventListener('click', onClick); return b; };
    const seg = (buttons, full) => { const s = el('span', `rg-app-seg${full ? ' rg-app-segfull' : ''}`); s.setAttribute('role', 'group'); buttons.forEach((b) => s.appendChild(b)); return s; };
    // «＋ Escribir otro nombre»: la fila pasa a «nueva adicional» con el papel, cómo se junta y la clasificación de la columna a la que estaba unida, y el nombre en blanco para escribirlo
    const writeNewName = (c) => {
        const e = exMap().get(c.link);
        if (c.sugState === 'pending') c.sugState = 'rejected';
        c.st = 'new'; if (wiz.info.prevMode) c.isNew = true;
        if (e) { c.role = e.role; c.agg = e.agg; c.stampName = e.stampName; c.cls = e.cls || ''; if (c.cls && wiz.classColors[foldCls(c.cls)] === undefined && Number.isInteger(e.color)) wiz.classColors[foldCls(c.cls)] = e.color; }
        c.name = ''; wiz.error = ''; rerender();
        const inp = document.querySelector(`[data-name-for="${c.i}"]`); if (inp) inp.focus();
    };
    const setState = (c, to) => {
        if (to === 'exist') { c.st = 'exist'; if (!c.link) c.link = c.sug && exMap().has(c.sug) ? c.sug : ''; if (c.link && c.link === c.sug) c.sugState = 'accepted'; c.isNew = false; }
        else { if (c.sugState === 'pending') c.sugState = 'rejected'; c.st = to; if (to === 'new' && wiz.info.prevMode) c.isNew = true; }
        wiz.error = '';
    };
    const classRow = (c) => {
        const clsRow = el('div', 'rg-app-clsrow');
        const input = el('input', 'pm-app-input');
        input.type = 'text'; input.maxLength = 40; input.value = c.cls || '';
        input.placeholder = t('main.flexClsNone');
        input.setAttribute('aria-label', t('main.flexColClass'));
        input.setAttribute('list', 'rg-app-cls-list');
        input.addEventListener('input', () => { c.cls = input.value; });
        input.addEventListener('change', () => { c.cls = input.value.replace(/\s+/g, ' ').trim(); ensureClassColor(c); rerender(); });
        clsRow.appendChild(input);
        if (c.cls) {
            const color = wiz.classColors[foldCls(c.cls)];
            const dots = el('span', 'rg-app-dots');
            CLASS_COLORS.forEach((hex, i) => {
                const dot = el('button', 'rg-app-dot');
                dot.type = 'button';
                dot.style.background = hex;
                dot.setAttribute('aria-pressed', color === i ? 'true' : 'false');
                dot.setAttribute('aria-label', t(`main.flexColor_${i}`));
                dot.addEventListener('click', () => { wiz.classColors[foldCls(c.cls)] = i; rerender(); });
                dots.appendChild(dot);
            });
            const down = el('button', 'rg-app-down');
            down.type = 'button';
            down.title = t('main.flexClsDown');
            down.setAttribute('aria-label', t('main.flexClsDown'));
            down.innerHTML = '<i class="bx bx-down-arrow-alt" aria-hidden="true"></i>';
            down.addEventListener('click', () => {
                const at = wiz.cols.indexOf(c);
                for (let k = at + 1; k < wiz.cols.length; k += 1) { const n = wiz.cols[k]; if (n.cls || (roles && n.st === 'skip')) break; n.cls = c.cls; }
                rerender();
            });
            clsRow.append(dots, down);
        }
        return clsRow;
    };
    const cardNode = (c) => {
        const card = el('div', `rg-app-cd${roles && c.st === 'skip' ? ' rg-app-cd-off' : ''}${roles && c.isNew && c.st === 'new' ? ' rg-app-cd-new' : ''}${roles && c.st === 'new' && c.sugState === 'pending' ? ' rg-app-cd-pending' : ''}`);
        const head = el('div', 'rg-app-cdhead');
        const pick = el('input');
        pick.type = 'checkbox'; pick.checked = !!c.sel; pick.className = 'rg-app-pick';
        pick.setAttribute('aria-label', t('main.flexPick', { name: c.text }));
        pick.addEventListener('change', () => { c.sel = pick.checked; rerender(); });
        const name = el('span', 'rg-app-mapname');
        name.append(el('b', '', c.text), el('small', '', c.example === undefined || c.example === null ? '' : String(c.example)));
        if (roles && c.isNew && c.st === 'new') name.appendChild(el('em', 'rg-app-new', t('main.flexNewCol')));
        head.append(pick, name);
        card.appendChild(head);
        if (roles) {
            const buttons = [];
            if (hasExisting()) buttons.push(segBtn(t('main.flexStExist'), c.st === 'exist', () => { setState(c, 'exist'); rerender(); }, 'exist'));
            buttons.push(segBtn(t('main.flexStNew'), c.st === 'new', () => { setState(c, 'new'); rerender(); }, 'new'), segBtn(t('main.flexStSkip'), c.st === 'skip', () => { setState(c, 'skip'); rerender(); }, 'skip'));
            const choice = el('div', 'rg-app-cdchoice');
            choice.appendChild(seg(buttons, true));
            if (c.st === 'exist') {
                const ex = exMap();
                const link = el('label', 'rg-app-cdlink');
                link.appendChild(el('span', '', t('main.flexLinkTo')));
                const select = el('select', 'pm-app-input');
                select.setAttribute('aria-label', t('main.flexLinkTo'));
                if (!c.link) { const o = el('option', '', t('main.flexLinkPick')); o.value = ''; o.selected = true; select.appendChild(o); }
                [...ex.values()].forEach((e) => { const o = el('option', '', e.name); o.value = e.name; if (e.name === c.link) o.selected = true; select.appendChild(o); });
                { const o = el('option', '', t('main.flexWriteName')); o.value = '__new'; select.appendChild(o); } // «＋ Escribir otro nombre»
                select.addEventListener('change', () => { if (select.value === '__new') { writeNewName(c); return; } c.link = select.value; if (c.link && c.link === c.sug) c.sugState = 'accepted'; wiz.error = ''; rerender(); });
                link.appendChild(select);
                const cur = ex.get(c.link);
                if (cur) { const chip = el('span', 'rg-app-role', `${t(`main.flexRoleS_${cur.role}`)}${cur.role === 'value' && cur.agg ? ` · ${t(`main.flexAgg_${cur.agg}`)}` : ''}`); chip.title = t(`main.flexRole_${cur.role}`); link.appendChild(chip); }
                choice.appendChild(link);
                // Valor con día y hora que ya existe: «Actualizar la que ya existe» (omisión) o «Agregar una nueva con día y hora»; Valor de nombre fijo y Dato siempre actualizan lo que cambió (Daniel, 2026-12-09)
                if (cur && cur.role === 'value' && cur.stampName) {
                    const updRow = el('div', 'rg-app-upd');
                    updRow.setAttribute('data-help-key', 'appRegFlexActualizar');
                    updRow.append(el('b', '', t('main.flexUpdTitle')), seg([segBtn(t('main.flexUpd_yes'), c.upd !== false, () => { c.upd = true; wiz.error = ''; rerender(); }, null, t('main.flexUpd_yes_tip')), segBtn(t('main.flexUpd_no'), c.upd === false, () => { c.upd = false; wiz.error = ''; rerender(); }, null, t('main.flexUpd_no_tip'))], true));
                    choice.appendChild(updRow);
                } else if (cur && (cur.role === 'value' || cur.role === 'data')) choice.appendChild(el('small', 'rg-app-updnote', t('main.flexUpdNote')));
                // la clasificación de lo que ya existe, siempre a la vista (solo para leer)
                const ro = el('div', 'rg-app-cdro');
                ro.appendChild(el('span', '', t('main.flexColClass')));
                if (cur && cur.cls) { if (Number.isInteger(cur.color)) { const dot = el('i', 'rg-app-cdro-dot'); dot.style.background = CLASS_COLORS[cur.color]; ro.appendChild(dot); } ro.appendChild(el('b', '', cur.cls)); } else ro.appendChild(el('b', 'rg-app-cdro-none', t('main.flexClsNone')));
                choice.appendChild(ro);
            }
            card.appendChild(choice);
            if (c.st === 'new' && c.sugState === 'pending') {
                const sug = el('div', 'rg-app-cdsug');
                sug.appendChild(el('span', '', t('main.flexSugAsk', { name: c.sug })));
                sug.append(segBtn(t('main.flexSugYes'), false, () => { c.st = 'exist'; c.link = c.sug; c.sugState = 'accepted'; c.isNew = false; wiz.error = ''; rerender(); }), segBtn(t('main.flexSugNo'), false, () => { c.sugState = 'rejected'; wiz.error = ''; rerender(); }));
                card.appendChild(sug);
            }
        }
        if (!roles || c.st === 'new') {
            const det = el('div', 'rg-app-cddet');
            if (roles) {
                const roleRow = el('div', 'rg-app-cdrow');
                roleRow.append(el('b', '', t('main.flexColLoadAs')), seg(['key', 'data', 'value'].map((r) => segBtn(t(`main.flexRoleS_${r}`), c.role === r, () => { c.role = r; rerender(); }, null, t(`main.flexRole_${r}`))), true));
                det.appendChild(roleRow);
                if (c.role === 'value') {
                    const aggRow = el('div', 'rg-app-cdrow');
                    aggRow.append(el('b', '', t('main.flexColJoin')), seg(['sum', 'one'].map((a) => segBtn(t(`main.flexAgg_${a}`), c.agg === a, () => { c.agg = a; rerender(); })), true));
                    const label = el('label', 'rg-app-switch');
                    const box = el('input');
                    box.type = 'checkbox'; box.checked = !!c.stampName;
                    box.addEventListener('change', () => { c.stampName = box.checked; });
                    label.append(box, el('span', '', t('main.flexStampName')));
                    aggRow.appendChild(label);
                    det.appendChild(aggRow);
                }
            }
            const nameRow = el('div', 'rg-app-cdrow');
            const input = el('input', 'pm-app-input');
            input.type = 'text'; input.maxLength = 60; input.value = c.name;
            input.setAttribute('aria-label', t('main.flexColName'));
            input.setAttribute('data-name-for', c.i); input.placeholder = t('main.flexNamePh');
            input.addEventListener('input', () => { c.name = input.value; });
            nameRow.append(el('b', '', t('main.flexColName')), input);
            det.appendChild(nameRow);
            const clsBlock = el('div', 'rg-app-cdrow');
            clsBlock.append(el('b', '', t('main.flexColClass')), classRow(c));
            det.appendChild(clsBlock);
            card.appendChild(det);
        }
        return card;
    };
    // todas las columnas en una sola lista, en el orden del Excel (antes: grupos cerrados que había que abrir)
    const buildGroups = () => {
        const box = el('div', 'rg-app-cdgroups');
        box.setAttribute('data-help-key', 'appRegFlexMapeo');
        const cards = el('div', 'rg-app-cdlist');
        wiz.cols.filter(inView).forEach((c) => cards.appendChild(cardNode(c)));
        box.appendChild(cards);
        return box;
    };
    // el resumen, los filtros y la barra de las elegidas
    const top = el('div', 'rg-app-cdtop');
    if (roles) {
        const count = (st) => wiz.cols.filter((c) => c.st === st).length;
        const pend = wiz.cols.filter((c) => c.st === 'new' && c.sugState === 'pending').length;
        const sum = el('div', 'rg-app-cdsum');
        if (hasExisting()) sum.appendChild(el('span', 'rg-app-pill rg-app-pill-ok', t('main.flexSumExist', { n: num(count('exist')) })));
        sum.appendChild(el('span', 'rg-app-pill rg-app-pill-new', t('main.flexSumNew', { n: num(count('new') - pend) })));
        if (pend) sum.appendChild(el('span', 'rg-app-pill rg-app-pill-warn', t('main.flexSumPending', { n: num(pend) })));
        sum.appendChild(el('span', 'rg-app-pill rg-app-pill-off', t('main.flexSumSkip', { n: num(count('skip')) })));
        top.appendChild(sum);
        if (hasExisting()) {
            const views = el('div', 'rg-app-seg rg-app-cdviews');
            [['all', 'main.flexViewAll'], ['new', 'main.flexViewNew'], ['skip', 'main.flexViewSkip']].forEach(([v, k]) => views.appendChild(segBtn(t(k), wiz.view === v, () => { wiz.view = v; rerender(); })));
            top.appendChild(views);
        }
    }
    const nSel = wiz.cols.filter((c) => c.sel).length;
    const bulk = el('div', 'rg-app-cdbulk');
    bulk.appendChild(el('b', '', t('main.flexBulkCount', { n: num(nSel) })));
    const linkBtn = (label, fn) => { const b = el('button', 'rg-app-cdlinkbtn', label); b.type = 'button'; b.addEventListener('click', fn); return b; };
    bulk.append(linkBtn(t('main.flexBulkAll'), () => { wiz.cols.filter(inView).forEach((c) => { c.sel = true; }); rerender(); }), linkBtn(t('main.flexBulkNone'), () => { wiz.cols.forEach((c) => { c.sel = false; }); rerender(); }));
    if (nSel) {
        const chosen = () => wiz.cols.filter((c) => c.sel);
        const apply = (fn) => () => { chosen().forEach((c) => { if (c.sugState === 'pending') c.sugState = 'rejected'; fn(c); }); wiz.error = ''; rerender(); };
        const acts = [];
        if (roles) {
            acts.push(segBtn(t('main.flexStNew'), false, apply((c) => { c.st = 'new'; if (wiz.info.prevMode) c.isNew = true; })), segBtn(t('main.flexStSkip'), false, apply((c) => { c.st = 'skip'; })));
            ['key', 'data', 'value'].forEach((r) => acts.push(segBtn(t(`main.flexRole_${r}`), false, apply((c) => { c.st = 'new'; c.role = r; if (wiz.info.prevMode) c.isNew = true; }))));
        }
        bulk.appendChild(seg(acts));
        const clsBox = el('span', 'rg-app-cdbulkcls');
        const clsInput = el('input', 'pm-app-input');
        clsInput.type = 'text'; clsInput.maxLength = 40; clsInput.placeholder = t('main.flexClsNone'); clsInput.setAttribute('aria-label', t('main.flexColClass')); clsInput.setAttribute('list', 'rg-app-cls-list');
        clsBox.append(clsInput, segBtn(t('main.flexBulkApply'), false, () => { const v = clsInput.value.replace(/\s+/g, ' ').trim(); chosen().forEach((c) => { if (!roles || c.st === 'new') { c.cls = v; ensureClassColor(c); } }); rerender(); }));
        bulk.appendChild(clsBox);
    }
    top.appendChild(bulk);
    body.appendChild(top);
    const list = buildGroups();
    // las clasificaciones que ya existen en el registro y las que se escribieron aquí, para escogerlas al escribir
    const known = new Map();
    ((currentData() && currentData().classes) || []).forEach((x) => known.set(foldCls(x.name), x.name));
    wiz.cols.forEach((c) => { if (c.cls && !known.has(foldCls(c.cls))) known.set(foldCls(c.cls), c.cls); });
    const datalist = el('datalist');
    datalist.id = 'rg-app-cls-list';
    known.forEach((name) => { const o = el('option'); o.value = name; datalist.appendChild(o); });
    body.append(list, datalist);
    const when = el('div', 'aa-app-field rg-app-fxwhen');
    when.setAttribute('data-help-key', 'appRegFlexCuando');
    when.appendChild(el('span', '', t('main.flexWhen')));
    const dayInput = el('input', 'pm-app-input');
    dayInput.type = 'date'; dayInput.value = wiz.day; dayInput.max = todayText();
    dayInput.addEventListener('input', () => { wiz.day = dayInput.value; });
    dayInput.addEventListener('change', () => { wiz.day = dayInput.value; });
    const timeInput = el('input', 'pm-app-input');
    timeInput.type = 'time'; timeInput.value = wiz.time;
    timeInput.setAttribute('aria-label', t('main.flexWhenTime'));
    timeInput.addEventListener('input', () => { wiz.time = timeInput.value; });
    timeInput.addEventListener('change', () => { wiz.time = timeInput.value; });
    when.append(dayInput, timeInput);
    body.appendChild(when);
    bar.append(wizBtn('rg-app-btn-pri', t('main.regReview'), review, wiz.busy), wizBtn('rg-app-btn-tx', t('main.regChooseAnother'), () => { wiz.step = 'file'; wiz.file = null; wiz.buffer = null; wiz.info = null; wiz.error = ''; render(); setScroll(0); }, wiz.busy));
}
function stepReviewFlex(body, bar) {
    const sum = wiz.preview.summary;
    const issues = wiz.preview.issues || [];
    const roles = sum.mode === 'roles';
    body.appendChild(el('h3', '', wiz.file ? wiz.file.name : t('main.regImport')));
    body.appendChild(el('p', 'rg-app-sub', t('main.regRowsRead', { rows: num(sum.rowsInFile), sheet: sum.sheet || '' })));
    const grid = el('div', 'rg-app-grid2');
    grid.setAttribute('data-help-key', 'appRegWizRevision');
    const cnt = (value, label, cls) => { const box = el('div', `rg-app-cnt${cls ? ` rg-app-cnt-${cls}` : ''}`); box.append(el('b', '', num(value)), el('span', '', label)); return box; };
    grid.append(cnt(sum.newRows, t('main.colRegCargaNuevos'), sum.newRows ? 'ok' : ''));
    const updatedCells = (sum.valuesUpdated || 0) + (sum.cellsUpdated || 0);
    if (roles) grid.append(cnt(sum.valuesAdded, t('home.regToAdd'), sum.valuesAdded ? 'ok' : ''), cnt(updatedCells, t('main.flexByColUpd'), updatedCells ? 'ok' : ''), cnt(sum.merged, t('home.flexMerged')), cnt((sum.untouched || 0) + (sum.cellsSame || 0), t('main.colRegCargaYaEstaba')), cnt(sum.different, t('main.colRegCargaDistintos'), sum.different ? 'warn' : ''), cnt(sum.filledCells || 0, t('home.flexFilled'), sum.filledCells ? 'ok' : ''));
    grid.append(cnt(sum.errors, t('main.colRegCargaErrores'), sum.errors ? 'bad' : 'ok'));
    body.appendChild(grid);
    if (sum.blank) body.appendChild(el('p', 'rg-app-sub', t('main.flexSumBlank', { n: num(sum.blank) })));
    if (!sum.added) body.appendChild(el('p', 'rg-app-note', t('main.regSumNothing')));
    // ¿se crean columnas nuevas? (una columna «ya existe» con «Actualizar» no crea ninguna)
    if (roles && sum.newColumns && sum.newColumns.length) body.appendChild(el('p', 'rg-app-note', t('main.flexSumNewCols', { n: num(sum.newColumns.length), list: sum.newColumns.join(', ') })));
    else if (roles && sum.newColumns && (sum.byColumn || []).some((c) => c.mode === 'into')) body.appendChild(el('p', 'rg-app-sub', t('main.flexSumNoNewCols')));
    // qué pasa con cada columna: cuántas celdas se actualizan, se agregan o se llenan y cuántas ya estaban igual
    const perColumn = roles && Array.isArray(sum.byColumn) ? sum.byColumn.filter((c) => c.mode === 'into' || c.mode === 'update' || c.updated || c.added || c.same) : [];
    if (perColumn.length) {
        const det = el('details', 'aa-app-control');
        det.setAttribute('open', '');
        det.setAttribute('data-help-key', 'appRegFlexPorColumna');
        det.appendChild(el('summary', '', t('main.flexByColTitle')));
        perColumn.forEach((c) => {
            const card = el('div', 'rg-app-issue');
            card.appendChild(el('b', '', c.name));
            card.appendChild(el('small', '', t(`main.flexByColMode_${c.mode}`)));
            card.appendChild(el('span', '', `${t('main.flexByColUpd')}: ${num(c.updated)} · ${t('main.flexByColAdd')}: ${num(c.added)} · ${t('main.flexByColSame')}: ${num(c.same)}`));
            det.appendChild(card);
        });
        body.appendChild(det);
    }
    // los datos que cambian (antes y ahora), con la llave para encontrarlos
    const changes = wiz.preview.changes || [];
    if (changes.length) {
        const det = el('details', 'aa-app-control');
        det.setAttribute('open', '');
        det.setAttribute('data-help-key', 'appRegFlexCambian');
        det.appendChild(el('summary', '', t('main.flexChangesTitle')));
        changes.slice(0, CHANGES_SHOWN).forEach((c) => {
            const card = el('div', 'rg-app-issue');
            card.appendChild(el('b', '', [`${t('main.regIssueRow')} ${c.line}`, c.column].filter(Boolean).join(' · ')));
            if (Array.isArray(c.key) && c.key.length) card.appendChild(el('small', '', `${t('main.flexIssueKey')}: ${c.key.map((v) => (v === '' ? '—' : v)).join(' · ')}`));
            card.appendChild(el('span', '', `${t('main.flexChangeBefore')}: ${typeof c.before === 'number' ? num(c.before) : c.before} → ${t('main.flexChangeAfter')}: ${typeof c.after === 'number' ? num(c.after) : c.after}`));
            det.appendChild(card);
        });
        if ((sum.changesTotal || 0) > CHANGES_SHOWN) det.appendChild(el('p', 'rg-app-sub', t('main.flexChangesMore', { shown: CHANGES_SHOWN, total: num(sum.changesTotal) })));
        body.appendChild(det);
    }
    if (issues.length) {
        const det = el('details', 'aa-app-control');
        det.setAttribute('open', '');
        det.appendChild(el('summary', '', t('home.regIssuesTitle', { n: num(sum.issuesTotal || issues.length) })));
        issues.slice(0, ISSUES_SHOWN).forEach((i) => {
            const card = el('div', `rg-app-issue rg-app-issue-${i.kind === 'error' ? 'error' : 'warn'}`);
            card.appendChild(el('b', '', [`${t('main.regIssueRow')} ${i.line}`, i.column].filter(Boolean).join(' · ')));
            if (Array.isArray(i.key) && i.key.length) card.appendChild(el('small', '', `${t('main.flexIssueKey')}: ${i.key.map((v) => (v === '' ? '—' : v)).join(' · ')}`)); // la llave del renglón (Daniel, 2026-11-30)
            const fx = (v) => (v === undefined || v === null || v === '' ? '—' : (typeof v === 'number' ? num(v) : String(v)));
            const vars = { column: i.column || '', file: fx(i.file), saved: fx(i.saved), first: i.first === undefined ? i.line : i.first };
            card.appendChild(el('span', '', `${t(`main.flexProbT_${i.problem}`, vars)}. ${t(`main.flexProb_${i.problem}`, vars)}`)); // un título corto y la explicación con los datos del renglón (Daniel, 2026-11-30)
            if (i.file !== undefined || i.saved !== undefined) card.appendChild(el('small', '', [i.file === undefined ? '' : `${t('main.regIssueFile')}: ${i.file}`, i.saved === undefined ? '' : `${t('main.flexIssueStays')}: ${i.saved}`].filter(Boolean).join(' · ')));
            det.appendChild(card);
        });
        if ((sum.issuesTotal || 0) > ISSUES_SHOWN) det.appendChild(el('p', 'rg-app-sub', t('main.regIssuesMore', { shown: ISSUES_SHOWN, total: num(sum.issuesTotal) })));
        body.appendChild(det);
    }
    bar.appendChild(wizBtn('rg-app-btn-ok', !sum.added ? t('main.regLoadNothing') : t('main.regLoadGo'), commitLoad, !sum.added || wiz.busy, 'bx-upload'));
    bar.appendChild(wizBtn('rg-app-btn-out', t('main.flexBack'), () => { wiz.step = 'map'; wiz.preview = null; wiz.error = ''; render(); setScroll(0); }, wiz.busy));
    bar.appendChild(wizBtn('rg-app-btn-tx', t('main.regChooseAnother'), () => { wiz.step = 'file'; wiz.file = null; wiz.buffer = null; wiz.info = null; wiz.preview = null; wiz.error = ''; render(); setScroll(0); }, wiz.busy));
}

// Último paso: la revisión (no se ha guardado nada) y «Confirmar carga».
function stepReview(body, bar) {
    if (currentReg().kind === 'tabla') { stepReviewFlex(body, bar); return; }
    const sum = wiz.preview.summary;
    const issues = wiz.preview.issues || [];
    body.appendChild(el('h3', '', wiz.file ? wiz.file.name : t('main.regImport')));
    body.appendChild(el('p', 'rg-app-sub', t('main.regRowsRead', { rows: num(sum.rowsInFile), sheet: sum.sheet })));
    const grid = el('div', 'rg-app-grid2');
    grid.setAttribute('data-help-key', 'appRegWizRevision');
    const cnt = (value, label, cls) => { const box = el('div', `rg-app-cnt${cls ? ` rg-app-cnt-${cls}` : ''}`); box.append(el('b', '', num(value)), el('span', '', label)); return box; };
    grid.append(
        cnt((sum.newPeriods || []).length, t('main.colRegCargaPeriodos')), cnt(sum.newRows, t('main.colRegCargaNuevos')), cnt(sum.valuesAdded, t('home.regToAdd'), sum.valuesAdded ? 'ok' : ''),
        cnt(sum.untouched, t('main.colRegCargaYaEstaba')), cnt(sum.different, t('main.colRegCargaDistintos'), sum.different ? 'warn' : ''), cnt(sum.errors, t('main.colRegCargaErrores'), sum.errors ? 'bad' : 'ok'),
    );
    body.appendChild(grid);
    if ((sum.newPeriods || []).length) body.appendChild(el('p', 'rg-app-sub', t('main.regSumNewPeriods', { periods: sum.newPeriods.map(periodLabel).join(', ') })));
    if (sum.skippedFuture && sum.skippedFuture.length) body.appendChild(el('p', 'rg-app-note', t('main.regSumFuture', { periods: sum.skippedFuture.map(periodLabel).join(', ') })));
    if (!sum.valuesAdded) body.appendChild(el('p', 'rg-app-note', t('main.regSumNothing')));
    if ((sum.periods || []).length) {
        const det = el('details', 'aa-app-control');
        det.appendChild(el('summary', '', t('home.regByPeriod')));
        const list = el('div', 'pm-app-meta');
        list.innerHTML = sum.periods.map((p) => `<div><span>${esc(periodLabel(p.period))} · ${esc(t(p.status === 'new' ? 'main.regPeriodNew' : 'main.regPeriodExisting'))}</span><b>+${esc(num(p.added))}${p.untouched ? ` · ${esc(num(p.untouched))} =` : ''}${p.different ? ` · ${esc(num(p.different))} ≠` : ''}</b></div>`).join('');
        det.appendChild(list);
        body.appendChild(det);
    }
    if (issues.length) {
        const det = el('details', 'aa-app-control');
        det.setAttribute('open', '');
        det.appendChild(el('summary', '', t('home.regIssuesTitle', { n: num(sum.issuesTotal || issues.length) })));
        issues.slice(0, ISSUES_SHOWN).forEach((i) => {
            const card = el('div', `rg-app-issue rg-app-issue-${i.kind === 'error' ? 'error' : 'warn'}`);
            card.appendChild(el('b', '', [`${t('main.regIssueRow')} ${i.line}`, i.unidad, i.codigo, i.period ? periodLabel(i.period) : ''].filter(Boolean).join(' · ')));
            card.appendChild(el('span', '', problemText(i)));
            if (i.file !== undefined || i.saved !== undefined) card.appendChild(el('small', '', [i.file === undefined ? '' : `${t('main.regIssueFile')}: ${typeof i.file === 'number' ? num(i.file) : i.file}`, i.saved === undefined ? '' : `${t('main.regIssueSaved')}: ${num(i.saved)}`].filter(Boolean).join(' · ')));
            det.appendChild(card);
        });
        if ((sum.issuesTotal || 0) > ISSUES_SHOWN) det.appendChild(el('p', 'rg-app-sub', t('main.regIssuesMore', { shown: ISSUES_SHOWN, total: num(sum.issuesTotal) })));
        body.appendChild(det);
    }
    body.appendChild(el('p', 'rg-app-sub', t('main.regOnlyAdds')));
    const nothing = !sum.valuesAdded;
    bar.appendChild(wizBtn('rg-app-btn-ok', nothing ? t('main.regLoadNothing') : t('main.regLoadGo'), commitLoad, nothing || wiz.busy, 'bx-upload'));
    if (issues.length) bar.appendChild(wizBtn('rg-app-btn-out', t('main.regIssuesDownload'), downloadIssues, wiz.busy, 'bx-download'));
    bar.appendChild(wizBtn('rg-app-btn-tx', t('main.regChooseAnother'), () => { wiz.step = 'file'; wiz.file = null; wiz.buffer = null; wiz.info = null; wiz.preview = null; wiz.error = ''; render(); setScroll(0); }, wiz.busy));
}
function stepDone(body, bar) {
    const sum = wiz.result.summary;
    const big = el('div', 'rg-app-okbig');
    big.innerHTML = '<i class="bx bx-check" aria-hidden="true"></i>';
    body.append(big, el('h3', 'rg-app-center', t('main.regDoneTitle')), el('p', 'rg-app-sub rg-app-center', (currentReg().kind === 'tabla' ? t('main.flexDoneText', { rows: num(sum.newRows), values: num(sum.mode === 'roles' ? sum.valuesAdded : 0) }) : t('main.regDoneText', { n: num(sum.valuesAdded), rows: num(sum.newRows) }))));
    if (sum.filledCells) body.appendChild(el('p', 'rg-app-sub rg-app-center', t('main.flexDoneFilled', { cells: num(sum.filledCells), rows: num(sum.filledRows) })));
    if ((sum.valuesUpdated || 0) + (sum.cellsUpdated || 0)) body.appendChild(el('p', 'rg-app-sub rg-app-center', t('main.flexDoneUpdated', { n: num((sum.valuesUpdated || 0) + (sum.cellsUpdated || 0)) })));
    if (sum.newPeriods && sum.newPeriods.length) body.appendChild(el('p', 'rg-app-sub rg-app-center', t('main.regDoneNewPeriods', { periods: sum.newPeriods.map(periodLabel).join(', ') })));
    if (sum.different || sum.errors) body.appendChild(el('p', 'rg-app-sub rg-app-center', t('main.regDoneKept', { n: num(sum.different + sum.errors) })));
    const loadId = wiz.result.loadId;
    if (loadId) bar.appendChild(wizBtn('rg-app-btn-pri', t('home.regSeeLoad'), () => { wiz = null; tab = 'loads'; openLoad(loadId); }));
    bar.appendChild(wizBtn('rg-app-btn-tx', t('home.regBackToRegistry'), leaveWizard));
}

// --- Totales (Daniel, 2026-11-27, «Hazme la versión de la App móvil de los totales»; maqueta con las recomendadas): una barra pegada al pie con los totales elegidos y la Σ que abre una hoja con todas las columnas ---
// Lo mismo que en la Web (public/TotalsCalc.js): un toque en una columna pone el dato (suma en las de números, contar en las de texto) y un toque en un dato ya puesto abre todos los cálculos. Se calcula sobre lo que muestra la lista
// (la búsqueda): en un registro de tabla libre con señal lo hace el servidor sobre TODOS los renglones que encuentra el texto; sin señal, y en los registros mensuales y diarios, con los renglones que hay en el teléfono
// (con el aviso «de lo guardado» cuando es sin señal). Lo elegido se guarda en el teléfono, por empresa y por registro. Solo para quien tiene el botón «Totales de la tabla» del árbol (canTotals).
let totalsCalcs = {};
let totalsVals = {};
let totalsInfo = { rows: 0, total: 0, saved: false, partial: false };
let totalsSeq = 0;
let totalsKey = '';
let totalsBarNode = null;
let totalsSheet = null;
const totalsOk = () => view === 'registry' && tab === 'data' && !!currentReg() && !!currentData() && !!currentData().canTotals && !!window.TotalsCalc;
const totalsStoreKey = () => `appRegTotals:${currentUser ? (currentUser.clientId ?? 0) : 0}:${regKey}`;
function loadTotalsCalcs() {
    const out = {};
    try {
        const raw = JSON.parse(localStorage.getItem(totalsStoreKey()) || '{}');
        Object.keys(raw || {}).forEach((k) => { const spec = window.TotalsCalc.normalizeSpec(raw[k]); if (spec) out[k] = spec; });
    } catch { /* sin lo guardado: sin cálculos */ }
    return out;
}
function saveTotalsCalcs() {
    try { if (Object.keys(totalsCalcs).length) localStorage.setItem(totalsStoreKey(), JSON.stringify(totalsCalcs)); else localStorage.removeItem(totalsStoreKey()); } catch { /* sin almacenamiento */ }
}
// Las columnas del registro con la forma de leer cada una de un renglón (tabla libre: una lista de celdas; mensual y diario: unidad, código…, y un periodo por columna).
const FIXED_DIMS = [['colRegUnidad', 'unidad'], ['colRegUnidadNombre', 'unidadNombre'], ['colRegCodigo', 'codigo'], ['colRegDescripcion', 'descripcion'], ['colRegCategoria', 'categoria'], ['colRegUdm', 'udm']];
function totalsColumns() {
    const reg = currentReg(); const data = currentData();
    if (!reg || !data) return [];
    if (reg.kind === 'tabla') return (data.columns || []).map((c, i) => ({ key: c.key, label: c.label || c.name || c.key, num: !!c.num || c.group === 'value', get: (row) => row[i] }));
    return [
        ...FIXED_DIMS.map(([key, field]) => ({ key, label: t(`main.regDim_${field}`), num: false, get: (row) => row[field] })),
        ...(data.periods || []).map((p) => ({ key: `p_${String(p).replace(/-/g, '_')}`, label: periodLabel(p), num: true, get: (row) => (row.values ? row.values[p] : undefined) })),
    ];
}
const totalsRowsNow = () => { const reg = currentReg(); return reg && reg.kind === 'tabla' ? (flexSource().rows || []) : visibleRows(); };
function localTotals(cols, specs, rows) {
    const at = new Map(cols.map((c, i) => [c.key, i]));
    return window.TotalsCalc.compute(new Map(Object.entries(specs)), (k) => at.get(k), (onRow) => rows.forEach((row) => onRow((i) => cols[i].get(row))));
}
const totalsFmt = (v) => window.TotalsCalc.formatValue(v, localeOf());
function totalsSpecLabel(spec) {
    if (spec.fn !== 'where') return t(`main.totalsLabel_${spec.fn}`);
    const r = spec.rule;
    if (r.kind === 'range') {
        if (r.from !== null && r.to !== null) return t('main.totalsLabel_range', { from: totalsFmt(r.from), to: totalsFmt(r.to) });
        return r.from !== null ? t('main.totalsLabel_from', { from: totalsFmt(r.from) }) : t('main.totalsLabel_to', { to: totalsFmt(r.to) });
    }
    return t(`main.totalsLabel_${r.mode}`, { text: r.text });
}
const totalsInfoText = () => `${t('home.regTotalsOf', { n: num(totalsInfo.rows) })}${totalsInfo.saved ? t('home.regTotalsSaved') : ''}${totalsInfo.partial ? t('main.totalsPartial', { total: num(totalsInfo.total) }) : ''}`;
// Vuelve a calcular lo de la barra (solo si cambió la búsqueda, un filtro o los datos; force: también si no cambió nada).
async function refreshTotals(force) {
    if (!totalsOk()) { paintTotals(); return; }
    const key = [regKey, search.trim(), catFilter, unitFilter, dataState, flexFound ? 1 : 0, (currentData().lastLoad || {}).id || 0].join('|');
    if (!force && key === totalsKey) { paintTotals(); return; } // lo mismo de antes: solo se vuelve a mostrar la barra
    totalsKey = key;
    totalsCalcs = loadTotalsCalcs();
    const reg = currentReg(); const data = currentData(); const cols = totalsColumns();
    const specs = {};
    cols.forEach((c) => { if (totalsCalcs[c.key]) specs[c.key] = totalsCalcs[c.key]; });
    const seq = ++totalsSeq;
    const rows = totalsRowsNow();
    const src = reg.kind === 'tabla' ? flexSource() : data;
    const localInfo = { rows: rows.length, total: src.total || rows.length, saved: dataState !== 'online', partial: !!src.truncated };
    if (!Object.keys(specs).length) { totalsVals = {}; totalsInfo = localInfo; paintTotals(); return; }
    if (reg.kind === 'tabla' && dataState === 'online') {
        try {
            const params = new URLSearchParams({ lang: currentLang(), tz: String(new Date().getTimezoneOffset()), calcs: JSON.stringify(specs) });
            if (search.trim()) params.set('text', search.trim());
            const res = await fetch(apiUrl(`${API}/${encodeURIComponent(regKey)}/totals?${params}`), { credentials: 'include' });
            if (res.status === 401) { window.location.replace('Login.html'); return; }
            if (!res.ok) throw new Error('totals failed');
            const body = await res.json();
            if (seq !== totalsSeq) return;
            totalsVals = body.values || {};
            totalsInfo = { rows: body.rows, total: body.rows, saved: false, partial: false };
            paintTotals();
            return;
        } catch { /* sin señal o el servidor no pudo: se calcula con lo guardado */ }
    }
    if (seq !== totalsSeq) return;
    totalsVals = localTotals(cols, specs, rows).values;
    totalsInfo = { ...localInfo, saved: localInfo.saved || (reg.kind === 'tabla') };
    paintTotals();
}
function setTotalsCalc(key, spec) {
    if (spec) totalsCalcs[key] = spec; else delete totalsCalcs[key];
    saveTotalsCalcs();
    refreshTotals(true);
}
function totalsShortcut(kind) {
    const cols = totalsColumns();
    if (kind === 'clear') totalsCalcs = {}; else cols.forEach((c) => { if (c.num && !totalsCalcs[c.key]) totalsCalcs[c.key] = { fn: 'sum' }; });
    saveTotalsCalcs();
    refreshTotals(true);
}
const totalsDefault = (col) => ({ fn: col.num ? 'sum' : 'count' });
// La barra de abajo: cuántos renglones, el botón Σ y un cuadrito por cada cálculo elegido (un toque lo cambia).
function totalsBar() {
    if (!totalsBarNode) {
        totalsBarNode = el('div', 'rg-app-tbar');
        totalsBarNode.setAttribute('data-help-key', 'appRegTotales');
        document.querySelector('.home-subscreen').appendChild(totalsBarNode);
    }
    return totalsBarNode;
}
function paintTotals() {
    const screen = document.querySelector('.home-subscreen');
    const bar = totalsBar();
    if (!totalsOk()) { bar.hidden = true; if (screen) screen.classList.remove('rg-app-has-totals'); if (totalsSheet) totalsSheet.close(); return; }
    bar.hidden = false;
    screen.classList.add('rg-app-has-totals');
    bar.textContent = '';
    const cols = totalsColumns();
    const chosen = cols.filter((c) => totalsCalcs[c.key]);
    if (chosen.length) bar.appendChild(el('span', 'rg-app-tcount', `${num(totalsInfo.rows)}${totalsInfo.saved ? ' ⌂' : ''}`));
    const sig = el('button', 'rg-app-tsig', 'Σ');
    sig.type = 'button';
    sig.setAttribute('aria-label', t('home.regTotals'));
    sig.addEventListener('click', openTotalsSheet);
    bar.appendChild(sig);
    if (!chosen.length) { bar.appendChild(el('span', 'rg-app-thint', t('home.regTotalsHint'))); } else {
        const scroll = el('div', 'rg-app-tscroll');
        chosen.forEach((c) => {
            const chip = el('button', 'rg-app-tchip');
            chip.type = 'button';
            chip.title = `${c.label} · ${totalsSpecLabel(totalsCalcs[c.key])}`;
            chip.append(el('small', '', c.label), el('b', '', c.key in totalsVals ? totalsFmt(totalsVals[c.key]) : '…'));
            chip.addEventListener('click', () => openCalcPicker(c));
            scroll.appendChild(chip);
        });
        bar.appendChild(scroll);
    }
    if (totalsSheet) totalsSheet.paint();
}
function totalsBackdrop(extraClass) {
    const backdrop = el('div', `rg-app-sheet${extraClass ? ` ${extraClass}` : ''}`);
    const panel = el('div', 'rg-app-sheet-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('data-help-key', 'appRegTotales');
    backdrop.appendChild(panel);
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(); });
    document.body.appendChild(backdrop);
    return { backdrop, panel, close };
}
// La hoja «Totales»: todas las columnas; un toque pone el dato (o abre los cálculos si ya lo tiene).
function openTotalsSheet() {
    if (totalsSheet) totalsSheet.close();
    const { panel, close } = totalsBackdrop();
    panel.classList.add('rg-app-tsheet');
    const head = el('h3');
    const info = el('small', 'rg-app-tinfo');
    head.append(document.createTextNode(`${t('home.regTotals')} `), info);
    const acts = el('div', 'rg-app-tacts');
    const sum = el('button', 'rg-app-tpill rg-app-tpill-pri', t('main.totalsSumAll'));
    const clear = el('button', 'rg-app-tpill', t('main.totalsClearAll'));
    [sum, clear].forEach((b) => { b.type = 'button'; });
    sum.addEventListener('click', () => totalsShortcut('sum'));
    clear.addEventListener('click', () => totalsShortcut('clear'));
    acts.append(sum, clear);
    const list = el('div', 'rg-app-tlist');
    const done = el('button', 'home-carga-secondary-btn', t('main.regCancel'));
    done.type = 'button';
    done.addEventListener('click', close);
    panel.append(head, acts, list, done);
    const paint = () => {
        info.textContent = totalsInfoText();
        list.textContent = '';
        totalsColumns().forEach((c) => {
            const row = el('div', 'rg-app-trow');
            const name = el('span', 'rg-app-tname');
            name.append(el('b', '', c.label), el('span', '', t(c.num ? 'main.totalsKindNum' : 'main.totalsKindText')));
            const spec = totalsCalcs[c.key];
            const res = el('button', `rg-app-trs${spec ? '' : ' is-empty'}`);
            res.type = 'button';
            if (spec) { res.append(el('small', '', totalsSpecLabel(spec)), document.createTextNode(c.key in totalsVals ? totalsFmt(totalsVals[c.key]) : '…')); res.addEventListener('click', () => openCalcPicker(c)); }
            else { res.textContent = 'Σ'; res.addEventListener('click', () => setTotalsCalc(c.key, totalsDefault(c))); }
            row.append(name, res);
            list.appendChild(row);
        });
    };
    totalsSheet = { close: () => { close(); totalsSheet = null; }, paint };
    paint();
}
// Los cálculos de UNA columna.
function openCalcPicker(col) {
    const { panel, close } = totalsBackdrop('rg-app-sheet-top');
    const current = totalsCalcs[col.key] || null;
    panel.append(el('h3', '', `${col.label} `));
    panel.firstChild.appendChild(el('small', 'rg-app-tinfo', t(col.num ? 'main.totalsKindNum' : 'main.totalsKindText')));
    const apply = (spec) => { close(); setTotalsCalc(col.key, spec); };
    const group = (text) => panel.appendChild(el('div', 'rg-app-tgl', text));
    const opt = (fn, label, { hint, disabled } = {}) => {
        const b = el('button', `rg-app-topt${current && current.fn === fn ? ' is-on' : ''}`);
        b.type = 'button'; b.disabled = !!disabled;
        const text = el('span'); text.append(el('b', '', label)); if (hint) text.appendChild(el('small', '', hint));
        b.append(el('i'), text);
        panel.appendChild(b);
        return b;
    };
    group(t('main.totalsGroupCount'));
    [['count'], ['empty'], ['distinct', t('main.totalsHint_distinct')], ['once', t('main.totalsHint_once')]].forEach(([fn, hint]) => opt(fn, t(`main.totalsFn_${fn}`), { hint }).addEventListener('click', () => apply({ fn })));
    const whereBtn = opt('where', t('main.totalsFn_where'));
    const cond = el('div', 'rg-app-tcond');
    cond.hidden = !(current && current.fn === 'where');
    const rule = current && current.fn === 'where' ? current.rule : null;
    let mode = null; let text = null; let from = null; let to = null;
    if (col.num) {
        from = el('input', 'pm-app-input'); to = el('input', 'pm-app-input');
        [[from, 'main.totalsFrom', rule && rule.kind === 'range' ? rule.from : null], [to, 'main.totalsTo', rule && rule.kind === 'range' ? rule.to : null]].forEach(([i, k, v]) => { i.type = 'text'; i.inputMode = 'decimal'; i.placeholder = t(k); i.setAttribute('aria-label', t(k)); i.value = v === null || v === undefined ? '' : String(v); cond.appendChild(i); });
    } else {
        mode = el('select', 'pm-app-input');
        [['startsWith', 'main.filterModeStartsWith'], ['endsWith', 'main.filterModeEndsWith'], ['contains', 'main.filterModeContains'], ['equals', 'main.filterModeEquals']].forEach(([v, k]) => { const o = el('option', '', t(k)); o.value = v; mode.appendChild(o); });
        mode.value = rule && rule.kind === 'text' ? rule.mode : 'startsWith';
        text = el('input', 'pm-app-input'); text.type = 'text'; text.maxLength = 200; text.placeholder = t('main.totalsTextPlaceholder'); text.setAttribute('aria-label', t('main.totalsTextPlaceholder')); text.value = rule && rule.kind === 'text' ? rule.text : '';
        cond.append(mode, text);
    }
    const go = el('button', 'home-carga-new-btn', t('main.totalsApply'));
    go.type = 'button';
    cond.appendChild(go);
    const whereSpec = () => window.TotalsCalc.normalizeSpec({ fn: 'where', rule: col.num ? { kind: 'range', from: from.value, to: to.value } : { kind: 'text', mode: mode.value, text: text.value } });
    const sync = () => { go.disabled = !whereSpec(); };
    cond.addEventListener('input', sync); cond.addEventListener('change', sync); sync();
    go.addEventListener('click', () => { const s = whereSpec(); if (s) apply(s); });
    whereBtn.addEventListener('click', () => { cond.hidden = false; (text || from).focus(); });
    panel.appendChild(cond);
    group(t('main.totalsGroupNum'));
    ['sum', 'avg', 'min', 'max'].forEach((fn) => opt(fn, t(`main.totalsFn_${fn}`), { disabled: !col.num }).addEventListener('click', () => apply({ fn })));
    const none = opt('none', t('main.totalsNone'));
    none.addEventListener('click', () => apply(null));
    const cancel = el('button', 'home-carga-secondary-btn', t('main.regCancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', close);
    panel.appendChild(cancel);
}

document.getElementById('carga-back').addEventListener('click', () => {
    if (view === 'columns') { leaveColumns(); return; }
    if (view === 'wizard') { wizardBack(); return; }
    if (view === 'load') { view = 'registry'; tab = 'loads'; render(); setScroll(loadsScroll); return; }
    if (view === 'code') { view = 'registry'; render(); setScroll(regScroll); return; }
    if (view === 'registry') { view = 'list'; render(); setScroll(listScroll); return; }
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
        await loadRegistries();
        render();
        // ?registry=<llave>: abre ese registro directo (la llave que trae el menú)
        const wanted = new URLSearchParams(location.search).get('registry');
        if (wanted && registries.some((r) => r.key === wanted)) await openRegistry(wanted);
    } catch (err) {
        console.error('Registros (App) failed to load:', err);
        showToast(t('admin.loadError'));
    }
})();
