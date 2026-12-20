// ---------------------------------------------------------------------------
// App · lo que comparten las pantallas que ESPEJAN una pantalla del NEGOCIO de la Web (Daniel, 2026-12-12): «Adelantos de quincena» (AppAdelantos.js), «Videos y guías» (AppVideos.js) y «Mensajes de clientes» (AppMensajes.js).
// Es la misma regla de todas las pantallas de la App: la App SIEMPRE es el espejo de una pantalla de la Web (mismos datos, mismos criterios, mismo árbol de permisos) y nunca se puede abrir sin la de la Web.
//   · idioma y estilo (claro, oscuro, institucional, futurista) como el resto de las pantallas de la App; el aviso de «sin señal» y la cola de AppOfflineSync.js;
//   · cada acción lleva su clave (reintentarla no repite nada), la hora REAL en que se hizo y el idioma de la pantalla; si ya no vale (409/404) el servidor la anota en el historial como «Sin efecto» y aquí sale en «No se aplicó»;
//   · los accesos que el administrador no dio SE VEN con candado y un mensaje (nunca escondidos); el servidor los revisa igual en cada acción. Con el servicio cerrado por SGN solo se ve el aviso «todavía no está abierto».
//   · lo último que se vio queda guardado en este celular, por cuenta, para ver la pantalla sin señal.
// Las rutas son las mismas de la Web (/api/business/adv/* y /api/business/learn/*): aquí no hay rutas ni reglas nuevas.
// ---------------------------------------------------------------------------
(function () {
const SUPPORTED_LANGS = ['en', 'es'];
const DEFAULT_LANG = 'en';
let dict = {};

function t(key, params = {}) {
    const value = String(key).split('.').reduce((obj, part) => obj?.[part], dict);
    if (typeof value !== 'string') return key;
    return value.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`);
}
window.t = t; // AppOfflineSync.js busca window.t para sus avisos
const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const currentLang = () => (SUPPORTED_LANGS.includes(localStorage.getItem('lang')) ? localStorage.getItem('lang') : DEFAULT_LANG);
const lang = () => (currentLang() === 'es' ? 'es' : 'en');
const hasKey = (key) => t(key) !== key;

async function loadLanguage() {
    const l = currentLang();
    try {
        const res = await fetch(`i18n/${l}.json`);
        if (res.ok) dict = await res.json();
    } catch {
        dict = {};
    }
    document.documentElement.lang = l;
    document.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = t(node.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach((node) => { node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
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

// --- Estilo (theme) — el mismo mecanismo de todas las páginas de la App. ------------------------------------------------------------------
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

const el = (tag, className, html) => { const e = document.createElement(tag); if (className) e.className = className; if (html !== undefined) e.innerHTML = html; return e; };
const sync = () => window.SgnOfflineSync;
const newActionId = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
const money = (n) => (n === null || n === undefined || n === '' ? '—' : `$${Number(n).toLocaleString(currentLang() === 'es' ? 'es-MX' : 'en-US')}`);
// «2026-12-12 10:30:00» (UTC) → fecha y hora en la hora de quien mira
const whenText = (raw) => { if (!raw) return '—'; const d = new Date(`${String(raw).replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString(currentLang() === 'es' ? 'es-MX' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }); };
// «2026-12-15» → «15 dic 2026»
function dayText(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return iso || '—';
    return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(currentLang() === 'es' ? 'es-MX' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
const pill = (cls, text) => `<span class="pm-app-pill ${cls || ''}">${esc(text)}</span>`;

// Lo que sale en un aviso cuando el servidor dice que no: el código en el idioma de la pantalla (igual que la Web)
function errorText(result) {
    const code = result && result.body && result.body.code;
    const key = `main.cliErr_${code}`;
    if (code && hasKey(key)) return t(key);
    return (result && result.body && result.body.message) || t('main.cliSaveError');
}

// --- Una pantalla de estas ------------------------------------------------------------------------------------------------------------------
// cfg = { api, cachePrefix, recordPrefix, titleKey, offCode, noLeafKey, closedTitleKey, closedTextKey, historyTable, query, overviewPath, unavailableTitleKey, unavailableTextKey }   (query() → «d=2026-12-17»: lo que se agrega al pedir la pantalla; «Fechas especiales» manda ahí el día del celular;
//   overviewPath: la ruta que trae la pantalla completa, «/overview» si no se dice —«Mensajes de clientes» la trae en la raíz, ''—; unavailable*: con un 503 el servidor dice «no disponible por ahora» (falta la llave de cifrado de Conecta) y solo sale ese aviso)
function createScreen(cfg) {
    const titleEl = document.getElementById('carga-title');
    const bodyEl = document.getElementById('carga-body');
    document.getElementById('carga-progress-track').hidden = true;
    document.getElementById('carga-progress-label').hidden = true;
    const S = { cfg, user: null, data: null, ab: {}, mode: 'loading', offlineView: false, queue: [], titleEl, bodyEl, onBack: null, render: () => {} };

    // lo que se guarda en este celular, por cuenta, para ver la pantalla sin señal
    const cacheKey = () => `${cfg.cachePrefix}${S.user && S.user.sub !== undefined && S.user.sub !== null ? `${S.user.clientId || 0}-${S.user.sub}` : 'anon'}`;
    const saveCache = (body) => { try { localStorage.setItem(cacheKey(), JSON.stringify({ at: Date.now(), body })); } catch { /* sin espacio: no se guarda */ } };
    const readCache = () => { try { const c = JSON.parse(localStorage.getItem(cacheKey()) || 'null'); return c ? c.body : null; } catch { return null; } };
    S.absorb = (body) => { S.data = body; S.ab = body.abilities || {}; S.mode = 'ok'; };

    S.load = async function load() {
        S.offlineView = false;
        try {
            const res = await fetch(apiUrl(`${cfg.api}${cfg.overviewPath === undefined ? '/overview' : cfg.overviewPath}?lang=${lang()}${cfg.query ? `&${cfg.query()}` : ''}`), { credentials: 'include' });
            if (res.status === 401) { window.location.replace('Login.html'); return; }
            const body = await res.json().catch(() => ({}));
            if (res.ok) { S.absorb(body); saveCache(body); return; }
            if (res.status === 403) { S.data = null; S.ab = {}; S.mode = body.code === cfg.offCode ? 'closed' : 'forbidden'; return; }
            if (res.status === 503 && cfg.unavailableTitleKey) { S.data = null; S.ab = {}; S.mode = 'unavailable'; return; }
            throw new Error('load');
        } catch {
            // sin señal: se queda con lo último que se vio
            const cached = readCache();
            if (cached) { S.absorb(cached); } else { S.data = null; S.ab = {}; S.mode = 'ok'; }
            S.offlineView = true;
        }
    };

    // --- la cola de este celular: lo que se hizo sin señal y todavía no llega ---
    S.refreshQueue = async function refreshQueue() {
        let all = [];
        try { all = await sync().listOfflineQueue(); } catch { all = []; }
        S.queue = all.filter((i) => i.url && i.url.split('?')[0].includes(`${cfg.api}/`)).map((i) => {
            const path = i.url.split('?')[0];
            let body = {};
            try { body = JSON.parse(i.body || '{}') || {}; } catch { body = {}; }
            return { method: i.method, rel: path.slice(path.indexOf(cfg.api) + cfg.api.length), body, queuedAt: i.queuedAt };
        });
    };

    // Manda una acción (con su clave, su hora real y el idioma). → { ok, queued, status, body }
    S.act = async function act({ method, path, body = {}, description, recordKey }) {
        const payload = { ...body, actionId: newActionId(), at: new Date().toISOString(), lang: lang() };
        let result;
        try {
            result = await sync().offlineAwareFetch(`${cfg.api}${path}`, { method, headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(payload) }, description, `${cfg.recordPrefix}:${recordKey}`, null, { rejectable: true });
        } catch { showToast(t('admin.saveError')); return { ok: false, status: 0, body: {} }; }
        if (result.queued) { await S.refreshQueue(); return result; }
        if (result.status === 401) { window.location.replace('Login.html'); return result; }
        if (!result.ok) {
            const code = result.body && result.body.code;
            if (code === cfg.offCode) S.mode = 'closed';
            else if ([404, 409].includes(result.status)) await S.load(); // ya cambió: se vuelve a leer para ver cómo quedó
            return result;
        }
        if (result.body && result.body.abilities) { S.absorb(result.body); saveCache(result.body); }
        return result;
    };
    S.queuedCount = () => S.queue.length;

    // --- piezas de pantalla ---
    S.banners = function banners() {
        const rejected = sync().listRejected();
        if (rejected.length) {
            const box = el('div', 'relapp-rejected', `<b><i class="bx bx-error-circle" aria-hidden="true"></i> ${esc(t('home.relappRejectedTitle'))}</b>${rejected.map((r) => `<p>${esc(r.description)}${r.message ? ` — ${esc(r.message)}` : ''}</p>`).join('')}<button type="button" class="home-carga-secondary-btn">${esc(t('home.relappRejectedOk'))}</button>`);
            box.querySelector('button').addEventListener('click', () => { sync().clearRejected(); });
            bodyEl.appendChild(box);
        }
        const n = S.queuedCount();
        if (!n && !S.offlineView) return;
        const box = el('div', 'ag-banner');
        box.setAttribute('role', 'status');
        box.innerHTML = n ? `<b><i class="bx bx-cloud-upload" aria-hidden="true"></i> ${esc(t('home.amQueued', { n }))}</b> ${esc(t('home.amQueuedHint'))}` : `<b><i class="bx bx-wifi-off" aria-hidden="true"></i> ${esc(t('home.amOffline'))}</b> ${esc(t('home.amOfflineHint'))}`;
        bodyEl.appendChild(box);
    };
    // true si ya pintó el aviso de «servicio cerrado» o de «sin acceso» (en vez de la pantalla)
    S.gate = function gate() {
        if (S.mode === 'closed') {
            titleEl.textContent = t(cfg.titleKey);
            bodyEl.appendChild(el('div', 'pm-app-card', `<div class="pm-app-line-main"><p><i class="bx bx-time-five" aria-hidden="true"></i> ${esc(t(cfg.closedTitleKey))}</p></div><p class="pm-app-note">${esc(t(cfg.closedTextKey))}</p>`));
            return true;
        }
        if (S.mode === 'unavailable') {
            titleEl.textContent = t(cfg.titleKey);
            bodyEl.appendChild(el('div', 'pm-app-card', `<div class="pm-app-line-main"><p><i class="bx bx-error-circle" aria-hidden="true"></i> ${esc(t(cfg.unavailableTitleKey))}</p></div><p class="pm-app-note">${esc(t(cfg.unavailableTextKey))}</p>`));
            return true;
        }
        if (S.mode === 'forbidden') {
            titleEl.textContent = t(cfg.titleKey);
            bodyEl.appendChild(el('div', 'pm-app-card ag-locked', `<div class="pm-app-line-main"><p><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('home.amNoAccessTitle'))}</p></div><p class="pm-app-note">${esc(t('home.amNoAccessText', { name: t(cfg.titleKey) }))}</p>`));
            return true;
        }
        return false;
    };
    // Un botón de acción: si falta su hoja en el árbol se ve BLOQUEADO (con candado y un aviso), nunca escondido
    S.button = function button({ helpKey, icon, label, allowed, onClick, secondary }) {
        if (!allowed) {
            const b = el('button', 'home-carga-secondary-btn ag-locked', `<i class="bx bx-lock-alt" aria-hidden="true"></i><span>${esc(label)}</span>`);
            b.type = 'button'; b.setAttribute('aria-disabled', 'true'); if (helpKey) b.setAttribute('data-help-key', helpKey);
            b.addEventListener('click', () => showToast(t('home.amLocked')));
            return b;
        }
        const b = el('button', secondary ? 'home-carga-secondary-btn' : 'home-carga-new-btn', `<i class="bx ${icon}" aria-hidden="true"></i><span>${esc(label)}</span>`);
        b.type = 'button'; if (helpKey) b.setAttribute('data-help-key', helpKey);
        b.addEventListener('click', () => { if (b.disabled) return; b.disabled = true; Promise.resolve(onClick()).finally(() => { b.disabled = false; }); });
        return b;
    };
    // El historial de un registro (la misma lista de la Web): solo con señal
    S.history = async function history(tableKey, recordId, label) {
        titleEl.textContent = t('home.amHistory');
        bodyEl.innerHTML = '';
        bodyEl.appendChild(el('p', 'pm-app-note', esc(label || '')));
        let changes = null;
        try {
            const res = await fetch(apiUrl(`/api/business/table-changes/${encodeURIComponent(tableKey)}${recordId ? `?recordId=${encodeURIComponent(recordId)}` : ''}`), { credentials: 'include' });
            if (res.status === 401) { window.location.replace('Login.html'); return; }
            if (res.ok) changes = (await res.json()).changes || [];
            else if (res.status === 403) { bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amLocked')))); return; }
        } catch { changes = null; }
        if (changes === null) { bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amHistoryOffline')))); return; }
        if (!changes.length) { bodyEl.appendChild(el('p', 'home-carga-empty-note', esc(t('home.amHistoryEmpty')))); return; }
        changes.forEach((c) => {
            let what;
            if (c.action === 'create') what = t('main.changeHistoryCreated');
            else if (c.action === 'delete') what = t('main.changeHistoryDeleted');
            else what = (!c.old_value && !c.new_value) ? t(c.field_key) : `${t(c.field_key)}: "${c.old_value || '—'}" → "${c.new_value || '—'}"`;
            bodyEl.appendChild(el('div', 'pm-app-card', `<div class="pm-app-line-main"><p>${esc(what)}</p></div><div class="pm-app-meta pm-app-meta-flat"><div><span>${esc(whenText(c.changed_at))}</span><b>${esc(c.changed_by || '—')}</b></div></div>`));
        });
    };

    S.boot = async function boot(render) {
        S.render = render;
        await loadLanguage();
        window.HelpMode?.init(t);
        document.getElementById('carga-back').addEventListener('click', () => {
            if (S.onBack && S.onBack()) return;
            window.location.href = 'AppInicio.html';
        });
        document.addEventListener('sgn:offline-queue-changed', async () => {
            const before = S.queuedCount();
            await S.refreshQueue();
            // al reconectar la cola se vacía: se vuelve a pedir la pantalla para verla como quedó en el servidor
            if (before && !S.queuedCount() && navigator.onLine) await S.load();
            if (before !== S.queuedCount()) S.render();
        });
        document.addEventListener('sgn:offline-rejected', () => S.render());
        window.addEventListener('online', async () => { if (S.offlineView) { await S.load(); S.render(); } });
        try {
            const meRes = await fetch(apiUrl('/api/me'), { credentials: 'include' });
            if (!meRes.ok) { window.location.replace('Login.html'); return; }
            S.user = (await meRes.json()).user;
            await loadBrandingForTheme();
            applyStyle(getStoredStyle());
            await S.refreshQueue();
            await S.load();
            S.render();
        } catch (err) {
            console.error('App mirror screen failed to load:', err);
            showToast(t('admin.loadError'));
        }
    };
    return S;
}

window.AppBiz = { t, esc, lang, currentLang, hasKey, showToast, el, sync, money, whenText, dayText, pill, errorText, createScreen, newActionId };
})();
