// ---------------------------------------------------------------------------
// Verificador Código (SKU) (App) — la misma pantalla de la Web (Operaciones > C. Distribución) hecha para el celular y solo para CONSULTAR:
//   · se escanea un código de barras con la cámara o se escribe un SKU, UPC o descripción (con los mismos signos de búsqueda de todo el sistema: coma, $ y @);
//   · sale qué artículo es (UPC, descripciones, UDM, medidas, pesos y sus categorías) y DÓNDE ESTÁ, que viene de Relación Código: un bloque por lugar, con la ruta en vertical, el Localizador de 7 piezas y su clasificación;
//   · solo salen los códigos que TI habilitó para los centros de costos marcados en el selector de la pantalla de inicio de la App (Habilitación de Códigos), igual que en la Web.
// Sin señal (decisión de Daniel, 2026-12-11): cada artículo que se consulta con éxito se guarda en este celular (los 200 últimos, POR PERSONA) y la lista de códigos para poder buscar; sin señal se muestra lo último
// guardado con su fecha y un aviso de que la ubicación pudo cambiar. Un código que nunca se consultó en este celular dice que no hay dato guardado. La cámara sigue funcionando sin señal.
// Aquí no se edita nada; el servidor revisa el permiso en cada consulta (guardias de «código» en guardiasCodigos.js).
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
        // Se queda con el estilo fijo de cada tema (también sin señal).
    }
}

// --- Estado ----------------------------------------------------------------------------------------------------------------------------
const SECTION = 'supply-chain';
const ITEM = 'sc-area-distribution-center';
const PREFIX = 'cat-operaciones/cat-operaciones-centro-dist-verificador-sku';
const MAX_RECENT = 200;             // los artículos consultados que se guardan en el celular (los más recientes)
const bodyEl = document.getElementById('carga-body');
let owner = null;                   // { userId, clientId }: de quién es lo que se guarda en este celular (la caché va por persona)
let isClientAdmin = false;
let effectiveGrants = [];
let skus = [];                      // los códigos para buscar: [{ id, sku, upc, d (descripción), ea (en qué centros los habilitó TI) }]
let costCenters = [];               // [{ id, code, name }] solo para decir qué centros están marcados
let online = true;                  // false cuando la última petición no llegó
let siteBlocked = false;            // el centro de costos de la persona no está completo: el servidor no deja consultar (como en Relación Código)
let currentId = null;               // el artículo abierto
let searchTimer = null;

function isUnrestrictedClientAdmin() { return isClientAdmin && effectiveGrants.length === 0; }

// --- Lo guardado en el celular: una copia por persona (clave con su cliente y su usuario), así lo de una cuenta nunca se ve desde otra. Al cerrar sesión con el botón se borra todo (AppInicio.js). ---
const cacheKey = (name) => `sgn_app_vf_${owner.clientId}_${owner.userId}_${name}`;
function readCache(name) {
    if (!owner) return null;
    try { return JSON.parse(localStorage.getItem(cacheKey(name)) || 'null'); } catch { return null; }
}
function writeCache(name, value) {
    if (!owner) return false;
    try { localStorage.setItem(cacheKey(name), JSON.stringify(value)); return true; } catch { return false; } // sin espacio: se vuelve a pedir con señal
}

// Los centros de costos marcados en el selector de la pantalla de inicio de la App (la misma clave que usa la Web): null = todos; si no, la lista de ids.
function selectedCenterIds() {
    try {
        const raw = localStorage.getItem('costCenterSelection');
        if (!raw || raw === 'all') return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(String) : null;
    } catch { return null; }
}
// ¿Vale este código en los centros marcados? «ea» = dónde lo habilitó TI: '*' = en cualquier centro; si no, la lista de centros ([] = en ninguno). Una copia vieja sin «ea» no filtra.
function enabledForSelection(s) {
    if (s.ea === undefined || s.ea === '*') return true;
    const sel = selectedCenterIds();
    if (!sel) return s.ea.length > 0;
    return s.ea.some((id) => sel.includes(String(id)));
}

// ¿Se ve el botón de la cámara? Quien tiene la pantalla completa en la App, o la hoja «Escáner» de ella, lo ve; quien solo tiene la hoja «Consulta» puede escribir el código a mano.
const stripApp = (id) => String(id || '').replace(/#app$/, '');
function canScan() {
    if (isUnrestrictedClientAdmin()) return true;
    return effectiveGrants.some((g) => {
        if (g.sectionId !== SECTION || g.itemId !== ITEM || !g.submenuId || !g.submenuId.endsWith('#app')) return false;
        const base = stripApp(g.submenuId);
        return base === PREFIX || (base.startsWith(`${PREFIX}/`) && base.split('/').includes('colVerificadorEscaner'));
    });
}

// --- Datos: con señal se piden y se guardan; sin señal se usa la última copia ----------------------------------------------------------
function goLogin() { window.location.replace('Login.html'); }

async function loadIdentity() {
    let me = null;
    try {
        const res = await fetch(apiUrl('/api/me'), { credentials: 'include' });
        if (res.status === 401) { goLogin(); return false; }
        if (res.ok) me = (await res.json()).user;
    } catch {
        // sin señal: se sigue con lo recordado
    }
    if (me) {
        owner = { userId: String(me.sub), clientId: me.clientId === undefined || me.clientId === null ? '' : String(me.clientId) };
        isClientAdmin = !!me.isClientAdmin;
        online = true;
        try {
            const res = await fetch(apiUrl('/api/me/business-profile'), { credentials: 'include' });
            if (!res.ok) throw new Error('profile');
            const { profile } = await res.json();
            effectiveGrants = profile?.effectiveGrants || [];
            writeCache('me', { isClientAdmin, effectiveGrants });
        } catch {
            const saved = readCache('me');
            if (saved) { isClientAdmin = !!saved.isClientAdmin; effectiveGrants = saved.effectiveGrants || []; }
        }
        return true;
    }
    online = false;
    // quién tiene este celular (lo recuerda AppOfflineSync.js; se olvida al cerrar sesión con el botón)
    const remembered = window.SgnOfflineSync ? await window.SgnOfflineSync.refreshOwner(false) : null;
    if (!remembered) return false;
    owner = remembered;
    const saved = readCache('me');
    if (saved) { isClientAdmin = !!saved.isClientAdmin; effectiveGrants = saved.effectiveGrants || []; }
    return true;
}
async function loadCostCenters() {
    try {
        const res = await fetch(apiUrl('/api/business/cost-centers'), { credentials: 'include' });
        if (!res.ok) throw new Error('centers');
        const body = await res.json();
        costCenters = (body.costCenters || []).map((c) => ({ id: c.id, code: c.code || '', name: c.name || '' }));
        siteBlocked = body.siteReady === false;
        writeCache('centers', costCenters);
    } catch {
        costCenters = readCache('centers') || [];
    }
}
async function loadSkus() {
    const saved = readCache('skus');
    if (saved && Array.isArray(saved.list)) skus = saved.list;
    try {
        const res = await fetch(apiUrl('/api/business/code-relations/skus?all=1&ea=1'), { credentials: 'include' });
        if (res.status === 401) { goLogin(); return; }
        if (!res.ok) throw new Error('skus');
        const { skus: rows } = await res.json();
        skus = (rows || []).map((r) => ({ id: r.id, sku: r.sku, upc: r.upc || '', d: r.description || '', ea: r.ea }));
        writeCache('skus', { at: new Date().toISOString(), list: skus });
        online = true;
    } catch {
        online = false;
    }
}
// De lo que trae el servidor solo se guarda lo que la pantalla muestra (la ficha y, por cada lugar, su ruta), para que quepan muchos en el celular.
const LOC_KEYS = ['costCenterId', 'centroCostos', 'warehouseName', 'subWarehouseName', 'subKind', 'zoneName', 'footprintCode', 'spaceCode', 'locator', 'level', 'slot', 'position', 'positionCount', 'classification', 'status'];
function slim(data) {
    return {
        article: data.article || {},
        locations: (data.locations || []).map((l) => Object.fromEntries(LOC_KEYS.map((k) => [k, l[k]]))),
    };
}
function saveRecent(id, data) {
    const list = (readCache('recent') || []).filter((r) => r.id !== id);
    list.unshift({ id, at: new Date().toISOString(), data: slim(data) });
    for (const keep of [MAX_RECENT, 60, 20]) {
        if (writeCache('recent', list.slice(0, keep))) return;
    }
}
const findRecent = (id) => (readCache('recent') || []).find((r) => r.id === id) || null;

// --- La pantalla ---------------------------------------------------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const fmtWhen = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(currentLang() === 'es' ? 'es-MX' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
};
const centersText = () => {
    const sel = selectedCenterIds();
    if (!sel) return t('home.vfaCentroTodos');
    const names = sel.map((id) => costCenters.find((c) => String(c.id) === id)).filter(Boolean).map((c) => [c.code, c.name].filter(Boolean).join(' · '));
    if (!names.length) return t('home.vfaCentroTodos');
    return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ');
};
const SCAN_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8"/></svg>';

function render() {
    bodyEl.innerHTML = `<div class="vfa">
        <p class="vfa-centers" id="vfa-centers"><span class="vfa-dot" id="vfa-dot"></span><span>${esc(t('main.colRelCentroCostos'))}:</span> <b id="vfa-centers-text"></b></p>
        <p class="vfa-banner" id="vfa-offline" role="status" hidden></p>
        <div class="relapp-code vfa-search">
            <input type="search" id="vfa-q" class="relapp-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t('main.vfPlaceholder'))}" aria-label="${esc(t('main.vfPlaceholder'))}">
            ${canScan() && barcodeDetectionSupported() ? `<button type="button" id="vfa-scan" class="relapp-scan" aria-label="${esc(t('home.relappScan'))}" title="${esc(t('home.relappScan'))}">${SCAN_SVG}</button>` : ''}
        </div>
        <div class="relapp-results" id="vfa-results" hidden></div>
        <div class="vfa-detail" id="vfa-detail"></div>
    </div>`;
    $('vfa-q').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(search, 200); });
    // un lector de código de barras (o el teclado del celular) termina con Enter: si hay un solo resultado se abre solo
    $('vfa-q').addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        clearTimeout(searchTimer);
        const found = search();
        if (found.length === 1) openArticle(found[0].id);
    });
    $('vfa-results').addEventListener('click', (event) => {
        const btn = event.target.closest('[data-id]');
        if (btn) openArticle(Number(btn.dataset.id));
    });
    const scan = $('vfa-scan');
    if (scan) scan.addEventListener('click', openBarcodeScanner);
    refreshChrome();
    showEmpty();
}
// Lo que cambia con la señal y con los centros marcados: la línea de centros y el aviso de «sin señal».
function refreshChrome() {
    $('vfa-centers-text').textContent = centersText();
    $('vfa-dot').classList.toggle('is-off', !online);
    const banner = $('vfa-offline');
    // con un artículo abierto el aviso va dentro de su ficha (con la fecha de lo guardado); sin artículo, este
    banner.textContent = t('home.vfaSinSenalLista');
    banner.hidden = online || currentId !== null;
}
function showEmpty() {
    currentId = null;
    $('vfa-detail').innerHTML = `<div class="home-empty vfa-empty"><i class="bx bx-scan" aria-hidden="true"></i><p>${esc(t('home.vfaEmpty'))}</p></div>`;
    refreshChrome();
}
function showMessage(text) {
    $('vfa-detail').innerHTML = `<p class="vfa-muted vfa-msg">${esc(text)}</p>`;
}

// Lo escrito se lee con el mismo motor que las tablas y el servidor (SearchSyntax.js): comas = búsquedas independientes, $ = otra palabra ANTES, @ = otra palabra DESPUÉS. Hasta 80 letras y 6 búsquedas.
const searchTerms = (raw) => String(raw == null ? '' : raw).slice(0, 80).split(',').slice(0, 6).join(',');
function search() {
    const q = $('vfa-q').value.trim();
    const box = $('vfa-results');
    if (!q) { box.hidden = true; return []; }
    const query = searchTerms(q);
    const SS = window.SearchSyntax;
    const found = [];
    if (SS && SS.ready('contains', query)) {
        const test = SS.compile('contains', query);
        for (const s of skus) {
            if (!enabledForSelection(s)) continue;
            if ([s.sku, s.upc, s.d].some((v) => !!v && test(String(v)))) { found.push(s); if (found.length >= 20) break; }
        }
    }
    box.innerHTML = found.length
        ? found.map((s) => `<button type="button" class="relapp-result" data-id="${s.id}"><b>${esc(s.sku)}</b> ${esc(s.d)} <span>${esc(s.upc)}</span></button>`).join('')
        : `<span class="relapp-muted vfa-none">${esc(!skus.length && !online ? t('home.vfaSinLista') : t('main.vfNoResults'))}</span>`;
    box.hidden = false;
    return found;
}

// --- La ficha y «Dónde está» ---------------------------------------------------------------------------------------------------------
function fieldRow(labelKey, value, suffix) {
    const has = value !== null && value !== undefined && value !== '' && value !== 0;
    return `<div class="vfa-field"><span>${esc(t(labelKey))}</span><b>${has ? esc(value) + (suffix ? ` ${esc(suffix)}` : '') : '—'}</b></div>`;
}
const TYPE_KEYS = { 'articulo-terminado': 'main.articleTypeFinished', 'materia-prima': 'main.articleTypeRawMaterial' };

// Un lugar, con la ruta en vertical (en el celular no cabe en una fila): cada paso con su nombre; en un lugar a medias también los pasos que faltan, como en la Web.
function locationHtml(loc, saved) {
    const steps = [loc.centroCostos, loc.warehouseName, loc.subWarehouseName, loc.zoneName, loc.footprintCode, loc.spaceCode,
        loc.level ? t('main.relLevelN', { n: loc.level }) : '', loc.slot ? t('main.relSlotN', { n: loc.slot }) : '', loc.position && loc.positionCount > 1 ? t('main.relPositionN', { n: loc.position }) : ''];
    const labels = [t('main.colRelCentroCostos'), t('main.colRelAlmacen'), t('main.colRelSubAlmacen'), t('main.colRelZona'), t('main.colRelHuella'), t('main.colRelEstante'), t('main.colRelNivel'), t('main.colRelEspacio'), t('main.colRelProfundidad')];
    const rows = steps.map((value, i) => ({ label: labels[i], value })).filter((r) => r.value || loc.status !== 'located');
    const path = rows.map((r) => `<li${r.value ? '' : ' class="vfa-step-off"'}><span>${esc(r.label)}</span><b>${esc(r.value || '—')}</b></li>`).join('');
    const classKey = ['activo', 'cuarentena', 'aclaracion', 'consigna'].includes(loc.classification) ? loc.classification : 'activo';
    const pills = [
        loc.subKind === 'virtual' ? `<span class="vfa-pill vfa-pill-warn">${esc(t('main.whVirtual'))}</span>` : '',
        `<span class="vfa-pill vfa-pill-${classKey === 'activo' ? 'ok' : 'warn'}">${esc(t(`main.relClass_${classKey}`))}</span>`,
        `<span class="vfa-pill ${loc.status === 'located' ? 'vfa-pill-ok' : 'vfa-pill-warn'}">${esc(t(loc.status === 'located' ? 'main.relStatusLocated' : 'main.relStatusPartial'))}</span>`,
        saved ? `<span class="vfa-pill vfa-pill-n">${esc(t('home.vfaDatoGuardado'))}</span>` : '',
    ].join('');
    // El Localizador completo (las 7 piezas) siempre que el lugar ya está completo
    const locator = loc.locator ? `<div class="vfa-locator">${esc(loc.locator)}</div>` : '';
    return `<div class="vfa-loc"><ul class="vfa-steps">${path}</ul>${locator}<div class="vfa-pills">${pills}</div></div>`;
}
// «Dónde está» sigue a los centros de costos marcados: solo los lugares de esos centros (uno sin centro se ve siempre). Lo que queda fuera se avisa, sin enseñarlo.
function whereHtml(locations, saved) {
    const sel = selectedCenterIds();
    const shown = locations.filter((l) => !sel || !l.costCenterId || sel.includes(String(l.costCenterId)));
    const hidden = locations.length - shown.length;
    if (!shown.length) return `<p class="vfa-muted">${esc(hidden ? t('main.vfNoneInSelected', { n: hidden }) : t('main.vfNoLocation'))}</p>`;
    return shown.map((l) => locationHtml(l, saved)).join('') + (hidden ? `<p class="vfa-muted">${esc(t('main.vfAlsoElsewhere', { n: hidden }))}</p>` : '');
}
function renderArticle(data, savedAt) {
    const a = data.article;
    const saved = !!savedAt;
    const cats = [['main.colArticuloCategoriaInventario', a.categoryInventario], ['main.colArticuloCategoriaCompra', a.categoryCompra], ['main.colArticuloCategoriaAlmacenamiento', a.categoryAlmacenamiento],
        ['main.colArticuloCategoriaRotacion', a.categoryRotacion], ['main.colArticuloCategoriaManejo', a.categoryManejo], ['main.colArticuloCategoriaRiesgo', a.categoryRiesgo],
        ['main.colArticuloCategoriaVidautil', a.categoryVidautil], ['main.colArticuloCategoriaTipoCodigo', a.categoryTipoCodigo]];
    $('vfa-q').value = `${a.sku} · ${a.uniqueDescription || a.knownDescription || a.upc || ''}`;
    $('vfa-detail').innerHTML = `${saved ? `<p class="vfa-banner" role="status"><i class="bx bx-wifi-off" aria-hidden="true"></i><span>${esc(t('home.vfaSinSenal', { fecha: fmtWhen(savedAt) }))}</span></p>` : ''}
        <section class="vfa-card${saved ? ' is-saved' : ''}">
            <h3>${esc(a.sku)} · ${esc(a.uniqueDescription || a.knownDescription || a.customDescription || a.upc)}</h3>
            <div class="vfa-grid">
                ${fieldRow('main.colArticuloUpc', a.upc)}${fieldRow('main.colArticuloCodigoCliente', a.clientCode)}${fieldRow('main.colArticuloDescConocida', a.knownDescription)}${fieldRow('main.colArticuloDescPersonalizada', a.customDescription)}
                ${fieldRow('main.colArticuloUdm', a.mainUom)}${fieldRow('main.colArticuloTipo', TYPE_KEYS[a.articleType] ? t(TYPE_KEYS[a.articleType]) : a.articleType)}
                ${fieldRow('main.colArticuloAlto', a.height, 'cm')}${fieldRow('main.colArticuloLargo', a.length, 'cm')}${fieldRow('main.colArticuloAncho', a.width, 'cm')}
                ${fieldRow('main.colArticuloPesoArticulo', a.articleWeight, 'kg')}${fieldRow('main.colArticuloPesoEmpaque', a.packageWeight, 'kg')}
            </div>
            <div class="vfa-grid vfa-cats">${cats.map(([key, value]) => fieldRow(key, value)).join('')}</div>
        </section>
        <section class="vfa-card${saved ? ' is-saved' : ''}">
            <h3>${esc(t('main.vfWhere'))}${saved ? ` <small>· ${esc(t('home.vfaGuardado'))}</small>` : ''}</h3>
            ${whereHtml(data.locations || [], saved)}
        </section>`;
}
async function openArticle(id) {
    currentId = id;
    $('vfa-results').hidden = true;
    showMessage(t('home.vfaCargando'));
    let data = null;
    let savedAt = null;
    try {
        const res = await fetch(apiUrl(`/api/business/verificador/${id}`), { credentials: 'include' });
        if (res.status === 401) { goLogin(); return; }
        if (res.status === 409) { window.AppSiteGate.show($('vfa-detail'), t); return; }
        if (res.status === 403 || res.status === 404) { online = true; refreshChrome(); showMessage(t('main.vfLoadError')); return; }
        if (!res.ok) throw new Error('load failed');
        data = slim(await res.json());
        online = true;
        saveRecent(id, data);
    } catch {
        // no llegó: se muestra lo último que se consultó en este celular, con su fecha
        online = false;
        const rec = findRecent(id);
        if (rec) { data = rec.data; savedAt = rec.at; }
    }
    refreshChrome();
    if (!data) { showMessage(t('home.vfaSinGuardado')); return; }
    renderArticle(data, savedAt);
}

// --- Escáner de código de barras (la cámara del celular; sigue funcionando sin señal) ---------------------------------------------------------
function barcodeDetectionSupported() {
    return 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
}
// Un UPC-A de 12 números y su EAN-13 con un cero adelante son el mismo código; el SKU se compara sin ceros.
const stripZeros = (v) => String(v || '').replace(/^0+/, '');
function findSkuByScan(value) {
    const raw = String(value || '').trim();
    const list = skus.filter(enabledForSelection);
    return list.find((s) => s.upc === raw) || list.find((s) => s.upc && stripZeros(s.upc) === stripZeros(raw)) || list.find((s) => s.sku === raw || stripZeros(s.sku) === stripZeros(raw));
}
async function openBarcodeScanner() {
    const overlay = document.createElement('div');
    overlay.className = 'scan-overlay';
    overlay.innerHTML = `
        <div class="scan-topbar">
            <button type="button" class="scan-close" aria-label="${esc(t('admin.cancel'))}"><i class="bx bx-x" aria-hidden="true"></i></button>
            <span class="scan-title">${esc(t('home.articuloScanTitle'))}</span>
            <span class="scan-topbar-gap"></span>
        </div>
        <div class="scan-camera">
            <video autoplay playsinline muted></video>
            <div class="scan-frame"><span class="scan-corner tl"></span><span class="scan-corner tr"></span><span class="scan-corner bl"></span><span class="scan-corner br"></span></div>
            <p class="scan-hint">${esc(t('home.articuloScanHint'))}</p>
        </div>
        <div class="scan-bottombar"><button type="button" class="scan-manual">${esc(t('home.articuloScanManual'))}</button></div>`;
    document.body.appendChild(overlay);
    const video = overlay.querySelector('video');
    let stream = null;
    let rafId = null;
    let stopped = false;
    function stopAndClose() {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (stream) stream.getTracks().forEach((track) => track.stop());
        overlay.remove();
    }
    overlay.querySelector('.scan-close').addEventListener('click', stopAndClose);
    overlay.querySelector('.scan-manual').addEventListener('click', stopAndClose);
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; }
        video.srcObject = stream;
        await video.play();
    } catch (err) {
        console.error('Barcode scanner: camera access failed', err);
        showToast(t('home.articuloScanCameraError'));
        stopAndClose();
        return;
    }
    const detector = new window.BarcodeDetector({ formats: ['upc_a', 'upc_e', 'ean_13', 'ean_8', 'code_128', 'code_39'] });
    async function tick() {
        if (stopped) return;
        try {
            const codes = await detector.detect(video);
            if (codes.length) {
                const value = codes[0].rawValue;
                stopAndClose();
                const found = findSkuByScan(value);
                // al leer un código solo, abre su ficha sin tocar nada más
                if (found) openArticle(found.id); else showToast(t('home.vfaNoEncontrado', { code: value }));
                return;
            }
        } catch (err) {
            console.error('Barcode scanner: detect failed', err);
        }
        rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);
}

document.getElementById('carga-back').addEventListener('click', () => { window.location.href = 'AppInicio.html'; });
// Los centros marcados se cambian en la pantalla de inicio de la App: al volver aquí (o en otra pestaña) se vuelve a leer lo que se ve.
function onSelectionChanged() {
    if (!owner || !$('vfa-q')) return;
    refreshChrome();
    if ($('vfa-q').value.trim() && !$('vfa-results').hidden) search();
    if (currentId !== null) openArticle(currentId);
}
window.addEventListener('storage', (event) => { if (event.key === 'costCenterSelection') onSelectionChanged(); });
window.addEventListener('pageshow', (event) => { if (event.persisted) onSelectionChanged(); });

(async function init() {
    await loadLanguage();
    window.HelpMode?.init(t);
    try {
        const known = await loadIdentity();
        if (!known) {
            bodyEl.innerHTML = `<div class="home-empty" role="alert"><i class="bx bx-wifi-off" aria-hidden="true"></i><p>${esc(t('home.vfaSinSesion'))}</p></div>`;
            return;
        }
        await Promise.all([loadCostCenters(), loadSkus(), loadBrandingForTheme()]);
        applyStyle(getStoredStyle());
        if (siteBlocked) { window.AppSiteGate.show(bodyEl, t); return; }
        render();
    } catch (err) {
        console.error('Verificador (App) failed to load:', err);
        showToast(t('admin.loadError'));
    }
})();
