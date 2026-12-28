// ---------------------------------------------------------------------------
// Native-app home screen (captura 4 of the Acceder flow) — greeting, and
// "Accesos rápidos" tiles built from this client's assigned App screens
// (see GET /api/business/app-screens, same data the "Aplicación Móvil"
// permission tab uses). If the client has no App assigned, or its App has
// no screens yet, the tiles stay empty — nothing invented.
// ---------------------------------------------------------------------------

const SUPPORTED_LANGS = ['en', 'es'];
const DEFAULT_LANG = 'en';
let dict = {};

function t(key, params = {}) {
    const value = key.split('.').reduce((obj, part) => obj?.[part], dict);
    if (typeof value !== 'string') return key;
    return value.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`);
}

async function loadLanguage() {
    const stored = localStorage.getItem('lang');
    const lang = SUPPORTED_LANGS.includes(stored) ? stored : DEFAULT_LANG;
    try {
        const res = await fetch(`i18n/${lang}.json`);
        if (res.ok) dict = await res.json();
    } catch {
        dict = {};
    }
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder)); });
    const titleEl = document.querySelector('title[data-i18n]');
    if (titleEl) document.title = t(titleEl.dataset.i18n);
    renderMenuUserCard();
}

// --- Quién tiene la sesión abierta ---------------------------------------------------------------------------------------
// Tarjeta dentro del menú, encima de «Cerrar sesión»: la misma idea que la de la barra lateral de la web (renderSidebarUserCard en Dashboard.js).
// Círculo con las iniciales, nombre, tipo de cuenta y, si es una cuenta de práctica, la etiqueta «Pruebas». No depende de ningún permiso.
let sessionUser = null;

function userCardInitials(name) {
    const words = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    const first = words[0][0];
    const second = words.length > 1 ? words[words.length - 1][0] : (words[0][1] || '');
    return (first + second).toUpperCase();
}

function renderMenuUserCard() {
    const card = document.getElementById('home-menu-user-card');
    if (!card || !sessionUser) return;
    const name = sessionUser.name || sessionUser.username || '';
    let kind = 'user';
    let roleKey = 'main.userCardRoleUser';
    if (sessionUser.isSaasSuperAdmin) { kind = 'saas'; roleKey = 'main.userCardRoleSaasMain'; }
    else if (!sessionUser.clientId) { kind = 'saas'; roleKey = 'main.userCardRoleSaasTeam'; }
    else if (sessionUser.isClientAdmin) { kind = 'client'; roleKey = 'main.userCardRoleClientAdmin'; }
    card.dataset.kind = kind;
    card.setAttribute('aria-label', t('main.userCardLabel', { name }));
    card.title = sessionUser.username && sessionUser.username !== name ? `${name} (${sessionUser.username})` : name;

    const avatar = document.createElement('span');
    avatar.className = 'user-card-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = userCardInitials(name);

    const nameEl = document.createElement('b');
    nameEl.className = 'user-card-name';
    nameEl.textContent = name;
    const roleText = document.createElement('span');
    roleText.className = 'user-card-role-text';
    roleText.textContent = t(roleKey);
    const roleEl = document.createElement('span');
    roleEl.className = 'user-card-role';
    roleEl.appendChild(roleText);
    if (sessionUser.isTestAccount) {
        const badge = document.createElement('span');
        badge.className = 'user-card-badge';
        badge.textContent = t('main.userCardTestBadge');
        roleEl.appendChild(badge);
    }
    const text = document.createElement('div');
    text.className = 'user-card-text';
    text.append(nameEl, roleEl);

    card.replaceChildren(avatar, text);
    card.hidden = false;
}

// Same structure/behavior as login.js's showToast (icon, message, close X,
// timed progress bar), just the dark palette this page already uses —
// "pegada a un costado" (top-right corner), not the old full-width bottom
// banner.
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

// webScreenKey -> the real Web page it fills (same keys WEB_SCREEN_CATALOG
// in db.js defines) plus a tile icon/color. Kept here (not fetched) since
// it's about THIS page's own navigation, not app-screen data itself —
// mirrors how every other screen's own column list in this codebase is a
// small hand-kept catalog rather than a server round trip.
// No per-screen color here on purpose — every tile icon uses the theme's
// own accent gradient (.home-tile-icon's CSS, var(--home-accent-strong-1/2))
// so it stays legible and consistent across Claro/Oscuro/Institucional/
// Futurista instead of a hardcoded hex fighting whichever theme is active.
const WEB_SCREEN_PAGES = {
    'centros-costo': { href: 'Business-CentrosCosto.html', icon: 'bx-purchase-tag-alt' },
    'registro-combustible': { href: 'OpTransVolCombustible.html', icon: 'bx-gas-pump' },
    'carga-combustible': { href: 'AppCargaCombustible.html', icon: 'bx-gas-pump' },
    'tipos-unidad': { href: 'AppTiposUnidad.html', icon: 'bx-car' },
    'nuestras-unidades': { href: 'AppNuestrasUnidades.html', icon: 'bx-car' },
    'mi-recurso-humano': { href: 'OpRRHHMiRecursoHumano.html', icon: 'bx-id-card' },
    'transacciones-inteligentes': { href: 'NegocioInteligente-Transacciones.html', icon: 'bx-line-chart' },
    'reglas-orden-llenado': { href: 'Business-ReglasOrden.html', icon: 'bx-link' },
    'roles': { href: 'AppRoles.html', icon: 'bx-shield' },
    'nuestros-articulos': { href: 'AppNuestrosArticulos.html', icon: 'bx-package' },
    'relacion-codigo': { href: 'AppRelacionCodigo.html', icon: 'bx-map-pin' },
    'verificador-sku': { href: 'AppVerificador.html', icon: 'bx-scan' },
    'pedir-alta-codigo': { href: 'AppPedirAltaCodigo.html', icon: 'bx-barcode' },
    'categorias-inventario': { href: 'AppCategoriasInventario.html', icon: 'bx-package' },
    'categorias-compra': { href: 'AppCategoriasCompra.html', icon: 'bx-cart-alt' },
    'categorias-almacenamiento': { href: 'AppCategoriasAlmacenamiento.html', icon: 'bx-buildings' },
    'categorias-rotacion': { href: 'AppCategoriasRotacion.html', icon: 'bx-refresh' },
    'categorias-manejo': { href: 'AppCategoriasManejoEspecial.html', icon: 'bx-move' },
    'categorias-riesgo': { href: 'AppCategoriasRiesgo.html', icon: 'bx-error' },
    'categorias-vidautil': { href: 'AppCategoriasVidaUtil.html', icon: 'bx-time-five' },
    'unidad-medida': { href: 'AppUnidadMedida.html', icon: 'bx-ruler' },
    'nuestras-cotizaciones': { href: 'AppCotizaciones.html', icon: 'bx-receipt' },
    'nuestros-traslados': { href: 'AppTraslados.html', icon: 'bx-transfer-alt' },
    'pedido-manual': { href: 'AppPedidoManual.html', icon: 'bx-cart' },
    'incidentes': { href: 'AppIncidentes.html', icon: 'bx-error-circle' },
    'ec-citas': { href: 'AppAgendaCitas.html', icon: 'bx-calendar-check' },
    'ec-adv-quincenas': { href: 'AppAdelantos.html', icon: 'bx-money-withdraw' },
    'ec-learn-videos': { href: 'AppVideos.html', icon: 'bx-play-circle' },
    'ec-mensajes': { href: 'AppMensajes.html', icon: 'bx-message-rounded-dots' },
    'capacitacion-mias': { href: 'AppCapacitacion.html', icon: 'bx-book-reader' },
    'chk-mi': { href: 'AppChecador.html', icon: 'bx-time-five' },
    'seguridad': { href: 'AppSeguridad.html', icon: 'bx-shield-quarter' },
    'limpieza': { href: 'AppLimpieza.html', icon: 'bx-brush-alt' },
    'temperaturas': { href: 'AppTemperaturas.html', icon: 'bx-fridge' },
    'actividades-activos': { href: 'AppActividadesActivos.html', icon: 'bx-calendar-check' },
    'calibraciones': { href: 'AppCalibraciones.html', icon: 'bx-badge-check' },
    'mtto-correctivo': { href: 'AppMttoCorrectivo.html', icon: 'bx-wrench' },
    'capacidad-almacenamiento': { href: 'AppCapacidadAlmacenamiento.html', icon: 'bx-package' },
    'soportes-cerrados': { href: 'AppSoportesCerrados.html', icon: 'bx-check-shield' },
    'casos-soporte': { href: 'AppCasosSoporte.html', icon: 'bx-support' },
    'registros': { href: 'AppRegistros.html', icon: 'bx-data' },
    'layout': { href: 'AppLayout.html', icon: 'bx-building-house' },
};

// menu.json pantalla id -> its WEB_SCREEN_PAGES key, for the category
// screen picker below (renderCategoryScreens) — only needed for pantallas
// that have curated tile info; anything missing here just falls back to
// its own menu.json href (the desktop page) with a generic icon.
const PANTALLA_ID_TO_WEB_SCREEN_KEY = {
    'cat-operaciones-transporte-vol-combustible': 'registro-combustible',
    'cat-operaciones-transporte-vol-carga-combustible': 'carga-combustible',
    'cat-catalogos-transporte-vol-tipos-unidades': 'tipos-unidad',
    'cat-operaciones-transporte-vol-nuestras-unidades': 'nuestras-unidades',
    'cat-operaciones-centro-dist-alta-articulos': 'nuestros-articulos',
    'cat-operaciones-centro-dist-relacion-codigo': 'relacion-codigo',
    'cat-operaciones-centro-dist-verificador-sku': 'verificador-sku',
    'cat-operaciones-pedir-alta-codigo': 'pedir-alta-codigo', // existe en cada área: se abre desde el área elegida arriba (no es acceso rápido)
    'cat-catalogos-centro-dist-categorias-inventario': 'categorias-inventario',
    'cat-catalogos-centro-dist-categorias-compra': 'categorias-compra',
    'cat-catalogos-centro-dist-categorias-almacenamiento': 'categorias-almacenamiento',
    'cat-catalogos-centro-dist-categorias-rotacion': 'categorias-rotacion',
    'cat-catalogos-centro-dist-categorias-manejo': 'categorias-manejo',
    'cat-catalogos-centro-dist-categorias-riesgo': 'categorias-riesgo',
    'cat-catalogos-centro-dist-categorias-vidautil': 'categorias-vidautil',
    'cat-catalogos-centro-dist-unidad-medida': 'unidad-medida',
    'cat-operaciones-transporte-vol-cotizaciones': 'nuestras-cotizaciones',
    'cat-operaciones-transporte-vol-nuestros-traslados': 'nuestros-traslados',
    'cat-operaciones-centro-dist-pedido-manual': 'pedido-manual',
    'cat-operaciones-centro-dist-incidentes': 'incidentes',
    'cat-clientes-agenda-citas': 'ec-citas',
    'cat-clientes-negocio-adelantos': 'ec-adv-quincenas',
    'cat-clientes-negocio-videos': 'ec-learn-videos',
    'cat-clientes-negocio-mensajes': 'ec-mensajes',
    'cat-capacitacion-mias': 'capacitacion-mias',
    'cat-checador-mi': 'chk-mi',
    'cat-operaciones-centro-dist-seguridad': 'seguridad',
    'cat-operaciones-centro-dist-limpieza': 'limpieza',
    'cat-operaciones-centro-dist-temperaturas': 'temperaturas',
    'cat-gestion-centro-dist-actividades-activos': 'actividades-activos',
    'cat-operaciones-centro-dist-calibraciones': 'calibraciones',
    'cat-operaciones-centro-dist-mtto-correctivo': 'mtto-correctivo',
    'cat-operaciones-centro-dist-capacidad-almacenamiento': 'capacidad-almacenamiento',
    'cat-gestion-ti-soportes-cerrados': 'soportes-cerrados',
    'cat-operaciones-ti-casos-soporte': 'casos-soporte',
    'cat-cargas-manuales-registros': 'registros',
    'cat-operaciones-centro-dist-layout': 'layout',
};

// grantedAppScreens (from GET /api/business/app-screens) is the CLIENT's
// whole App configuration -- every screen the App has, regardless of
// which of them THIS user was actually granted. Nothing here ever
// narrowed it down before, so every App user saw a tile for every screen
// the client had configured, whether or not their own Puesto/Permisos
// Adicionales actually gave them "Visión APP" on it -- same gap already
// fixed on the category-screen picker (see isPantallaAppVisible), just
// never applied to these home-screen tiles too.
function isAppScreenGrantedForTile(screen) {
    if (isUnrestrictedClientAdmin()) {
        // un botón de General (Mensajes, Notificaciones…) lo ve el administrador solo si su contrato se lo asigna (igual que la Web)
        if (screen.sectionId === 'main' && screen.itemId && !screen.submenuPrefix) return hasMainButtonPermission(screen.itemId);
        return true;
    }
    if (!screen.sectionId || !screen.itemId) return false;
    if (!screen.submenuPrefix) {
        // A general-button "screen" (Mensajes, Notificaciones...) has no
        // App-vision toggle of its own -- gated the same way its
        // hamburger-menu/tab-bar counterpart already is.
        return hasMainButtonPermission(screen.itemId);
    }
    // A real catalog screen's App-vision grant may sit on the pantalla
    // itself OR on any column/classification nested under it (checking
    // "Ver y Operar" on one column and turning on Visión APP just for that
    // column is a normal, valid grant shape) -- same "any descendant
    // counts" rule as Dashboard.js's own hasScreenGrant.
    return effectiveGrants.some((g) => {
        if (g.sectionId !== screen.sectionId || g.itemId !== screen.itemId || !g.submenuId) return false;
        if (!g.submenuId.endsWith('#app')) return false;
        const base = g.submenuId.slice(0, -'#app'.length);
        return base === screen.submenuPrefix || base.startsWith(`${screen.submenuPrefix}/`);
    });
}

// Compañía «en implementación» (Modelo vivo, pieza 2b; Daniel, 2026-12-03): igual que en la Web (Dashboard.js › implementationLock), Operaciones y Gestión se ven con candado hasta liberarla y no abren. Siguen abiertas las pantallas con las que se arma
// la compañía (exceptHrefs, las manda el servidor en el perfil, por el archivo de la pantalla en la Web) y todo Tecnologías de la Información. Es solo de la vista. Una compañía que ya operaba no trae candado.
let companyLock = null;
const IMPLEMENTATION_LOCKED_CATS = new Set(['cat-operaciones', 'cat-gestion']);
let pantallaHrefIndex = null;
function pantallaWebHref(pantallaId) {
    if (!pantallaHrefIndex || pantallaHrefIndex.menu !== menuData) {
        const byId = new Map();
        const walk = (node) => {
            if (Array.isArray(node)) { node.forEach(walk); return; }
            if (node && typeof node === 'object') {
                if (typeof node.id === 'string' && typeof node.href === 'string' && node.href !== '#' && !byId.has(node.id)) byId.set(node.id, node.href);
                Object.values(node).forEach(walk);
            }
        };
        walk(menuData?.areaCategories);
        walk(menuData?.areaOverrides);
        pantallaHrefIndex = { menu: menuData, byId };
    }
    return pantallaHrefIndex.byId.get(pantallaId) || null;
}
function lockedByImplementation(sectionId, categoryId, pantallaId) {
    if (!companyLock || !companyLock.locked || sectionId === 'information-technology' || !IMPLEMENTATION_LOCKED_CATS.has(categoryId)) return false;
    const href = pantallaWebHref(pantallaId);
    if (!href) return false; // una pantalla sin dirección todavía no abre nada: queda como está
    return !companyLock.exceptHrefs.includes(String(href).split(/[?#]/)[0].split('/').pop());
}
// un acceso rápido trae su pantalla como «cat-operaciones/cat-operaciones-…» (submenuPrefix)
function tileLockedByImplementation(screen) {
    const [categoryId, pantallaId] = String(screen.submenuPrefix || '').split('/');
    return !!pantallaId && lockedByImplementation(screen.sectionId, categoryId, pantallaId);
}

function renderTiles(screens) {
    const tilesEl = document.getElementById('home-tiles');
    const emptyEl = document.getElementById('home-empty');
    tilesEl.innerHTML = '';
    // las pantallas que existen en cada área (areaScoped) se abren desde el área elegida arriba, no como acceso rápido
    const visibleScreens = screens.filter((screen) => !screen.areaScoped).filter(isAppScreenGrantedForTile);
    if (!visibleScreens.length) {
        tilesEl.hidden = true;
        emptyEl.hidden = false;
        return;
    }
    tilesEl.hidden = false;
    emptyEl.hidden = true;
    visibleScreens.forEach((screen) => {
        const page = WEB_SCREEN_PAGES[screen.webScreenKey];
        const locked = tileLockedByImplementation(screen);
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = `home-tile${locked ? ' soon locked' : ''}`;
        tile.innerHTML = `
            ${locked ? '<span class="home-tile-soon-tag"><i class="bx bx-lock-alt" aria-hidden="true"></i></span>' : ''}
            <span class="home-tile-icon">
                <i class="bx ${page ? page.icon : 'bx-mobile-alt'}" aria-hidden="true"></i>
            </span>
            <span>${screen.name}</span>
        `;
        tile.addEventListener('click', () => {
            if (locked) {
                showToast(t('main.implLockedToast'));
            } else if (page) {
                window.location.href = page.href;
            } else {
                showToast(t('home.screenUnavailable'));
            }
        });
        tilesEl.appendChild(tile);
    });
}

// --- Hamburger menu: top-bar icons (same ones Sistema Web has) + logout ---
const hamburgerBtn = document.getElementById('home-hamburger-btn');
const hamburgerMenu = document.getElementById('home-hamburger-menu');
function closeHamburgerMenu() {
    hamburgerMenu.hidden = true;
    hamburgerBtn.setAttribute('aria-expanded', 'false');
}
hamburgerBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const willOpen = hamburgerMenu.hidden;
    hamburgerMenu.hidden = !willOpen;
    hamburgerBtn.setAttribute('aria-expanded', String(willOpen));
});
document.addEventListener('click', closeHamburgerMenu);
['home-menu-others'].forEach((id) => {
    document.getElementById(id).addEventListener('click', () => {
        closeHamburgerMenu();
        showToast(t('home.comingSoon'));
    });
});
// Marcadores (2026-12-23): la hoja «Mis accesos» (AppBookmarks.js, lo carga AppConfig.js). Los que más uso + favoritos, los mismos datos que el icono Marcadores de la Web.
// El nombre de cada pantalla sale del menú en el idioma de AHORA (lo guardado se escribió con el del momento); si no está ahí, se usa el guardado.
function bookmarkLabelFor(href) {
    const file = String(href || '').split(/[?#]/)[0];
    if (!menuData) return '';
    const groups = [menuData.areaCategories || []];
    Object.values(menuData.areaOverrides || {}).forEach((overrides) => Object.values(overrides || {}).forEach((submenu) => groups.push([{ submenu }])));
    for (const categories of groups) {
        for (const cat of categories) {
            for (const pantalla of (cat.submenu || [])) {
                const key = PANTALLA_ID_TO_WEB_SCREEN_KEY[pantalla.id];
                if (key && WEB_SCREEN_PAGES[key] && WEB_SCREEN_PAGES[key].href === file && pantalla.labelKey) return t(pantalla.labelKey, pantalla.labelParams || {});
            }
        }
    }
    return '';
}
document.getElementById('home-menu-bookmarks').addEventListener('click', async () => {
    closeHamburgerMenu();
    const bookmarks = await (window.SgnBookmarksReady || Promise.resolve(null));
    if (!bookmarks) { showToast(t('admin.saveError')); return; }
    bookmarks.open({ t, notify: showToast, labelFor: bookmarkLabelFor });
});
// Database / Business Intelligence are collapsible groups here too — same
// shape as Sistema Web's own Settings dropdown (a toggle that reveals its
// real item(s) instead of navigating straight there itself). Both currently
// have exactly one child (mirrors the desktop submenu 1:1); more can be
// added later the same way "Administración del Negocio" nests many.
function wireMenuGroupToggle(toggleId, submenuId) {
    const toggle = document.getElementById(toggleId);
    const submenu = document.getElementById(submenuId);
    toggle.addEventListener('click', (event) => {
        event.stopPropagation();
        const willOpen = submenu.hidden;
        submenu.hidden = !willOpen;
        toggle.setAttribute('aria-expanded', String(willOpen));
    });
}
wireMenuGroupToggle('home-menu-database', 'home-database-submenu');
wireMenuGroupToggle('home-menu-business-intelligence', 'home-business-intelligence-submenu');

// Their own screens aren't built for the App yet (Base Datos Global /
// Transacciones Inteligentes de Negocio are desktop-only for now) — so
// unlike Administración del Negocio's leaves, these show "Próximamente"
// instead of navigating to Sistema Web's page.
['home-database-company-item', 'home-business-intelligence-item'].forEach((id) => {
    document.getElementById(id).addEventListener('click', () => {
        closeHamburgerMenu();
        showToast(t('home.comingSoon'));
    });
});

// "Administración del Negocio" / "Configuración de Botones" / "Base de
// Datos" / "Negocio Inteligente" are gated by the same hasSettingsSubPermission
// check Dashboard.js's top-bar Settings dropdown uses (mirrors
// syncSettingsSubmenuVisibility) — hidden until effectiveGrants loads (see
// syncSettingsMenuVisibility, called once initDeptAreaCc() resolves), same
// "unrestricted client admin sees everything" bypass as every other
// permission check on this page.
function hasSettingsSubPermission(submenuId) {
    if (!isEstatusVisible('main', 'btn-configuracion', submenuId)) return false;
    if (isUnrestrictedClientAdmin()) return adminMainCovers('btn-configuracion', submenuId);
    if (effectiveGrants.some((g) => g.sectionId === 'main' && g.itemId === 'btn-configuracion' && !g.submenuId)) return true;
    return effectiveGrants.some((g) => g.submenuId === submenuId || (g.submenuId && g.submenuId.startsWith(`${submenuId}/`)));
}

// Mirrors Dashboard.js's own hasMainButtonPermission/hasSettingsAccess/
// TOP_BAR_BUTTONS exactly — this page never had them at all, so its
// hamburger menu (Mensajes/Chatbot/Notificaciones/Marcadores/Configuración/
// Datos de Usuario/Datos de Usuario del Negocio) and bottom tab bar's
// Inicio/Panel/Tablero (the 3 tabs HOME_TAB_CATEGORY_IDS never covered,
// unlike Catálogos/Operaciones/etc.) always showed regardless of what was
// actually granted. 'home'/'panel'/'dashboard' aren't in MODULE_CATALOG, so
// they're grant-only, no contract check.
function hasMainButtonPermission(itemId) {
    if (!isEstatusVisible('main', itemId, null)) return false;
    if (isUnrestrictedClientAdmin()) return adminMainCovers(itemId, null);
    return effectiveGrants.some((g) => g.sectionId === 'main' && g.itemId === itemId);
}
const SETTINGS_SUBITEM_IDS = ['btn-idioma', 'btn-estilo', 'btn-tamano-sistema', 'btn-admin-negocio', 'btn-config-botones', 'btn-base-datos', 'btn-negocio-inteligente', 'btn-otros'];
function hasSettingsAccess() {
    if (!isEstatusVisible('main', 'btn-configuracion', null)) return false;
    if (isUnrestrictedClientAdmin()) return adminMainCovers('btn-configuracion', null) || adminButtonConfigHasShortcut();
    return effectiveGrants.some((g) => {
        if (g.sectionId !== 'main' || g.itemId !== 'btn-configuracion') return false;
        if (!g.submenuId) return true;
        return SETTINGS_SUBITEM_IDS.some((id) => g.submenuId === id || g.submenuId.startsWith(`${id}/`));
    }) || adminButtonConfigHasShortcut();
}
// Soporte (App): lo ve quien tiene la pestaña Soporte de la campana (Notificaciones › Soporte en el árbol) o el icono Notificaciones completo, o el administrador de la empresa: la misma regla que aplica el servidor en /api/business/my-support.
function hasSupportTabPermission() {
    if (!(sessionUser && sessionUser.clientId)) return false;
    if (isUnrestrictedClientAdmin()) return adminMainCovers('btn-notificaciones', 'notif-soporte');
    return effectiveGrants.some((g) => g.sectionId === 'main' && g.itemId === 'btn-notificaciones' && (!g.submenuId || g.submenuId === 'notif-soporte'));
}
// La entrada «Soporte» del menú también la ve quien atiende en la Mesa de ayuda (la hoja «Mi cola» del árbol, en cualquiera de sus niveles) aunque no tenga la pestaña Soporte: ahí tiene su cola (AppSoporte.js).
function hasMiColaGrant() {
    if (!(sessionUser && sessionUser.clientId)) return false;
    return effectiveGrants.some((g) => typeof g.submenuId === 'string' && /(^|\/)colSpMiCola\/(solo-ver|ver-y-operar|editar)$/.test(g.submenuId));
}
const TOP_BAR_MENU_ITEMS = [
    { moduleKey: 'btn-mensajes', elementId: 'home-menu-messages', check: () => hasMainButtonPermission('btn-mensajes') },
    { moduleKey: 'btn-chatbot', elementId: 'home-menu-chatbot', check: () => hasMainButtonPermission('btn-chatbot') },
    { moduleKey: 'btn-notificaciones', elementId: 'home-menu-notifications', check: () => hasMainButtonPermission('btn-notificaciones') },
    // Planes de trabajo (después de Notificaciones, igual que el icono de la barra de arriba de la Web): no es un módulo contratado, solo la hoja del árbol; las cuentas de SaaS no tienen planes
    // Soporte (después de Notificaciones, igual que su pestaña en la campana de la Web): no es un módulo contratado, solo la hoja del árbol; las cuentas de SaaS tienen su Soporte en la Web
    { moduleKey: 'soporte', elementId: 'home-menu-support', noContract: true, check: () => hasSupportTabPermission() || hasMiColaGrant() },
    { moduleKey: 'planes-trabajo', elementId: 'home-menu-work-plans', noContract: true, check: () => hasMainButtonPermission('planes-trabajo') && !!(sessionUser && sessionUser.clientId) },
    // Administración de Equipo de Trabajo (después de Planes, igual que en la Web): tampoco es un módulo contratado, solo la hoja del árbol; las cuentas de SaaS no la tienen
    { moduleKey: 'equipo-trabajo', elementId: 'home-menu-team-work', noContract: true, check: () => hasMainButtonPermission('equipo-trabajo') && !!(sessionUser && sessionUser.clientId) },
    { moduleKey: 'btn-marcadores', elementId: 'home-menu-bookmarks', check: () => hasMainButtonPermission('btn-marcadores') },
    { moduleKey: 'btn-configuracion', elementId: 'home-menu-settings', check: hasSettingsAccess },
    { moduleKey: 'btn-datos-usuario', elementId: 'home-menu-user-info', check: () => hasMainButtonPermission('btn-datos-usuario') },
    { moduleKey: 'btn-datos-usuario-negocio', elementId: 'home-menu-business-profile', check: () => hasMainButtonPermission('btn-datos-usuario-negocio') },
];
function syncTopBarMenuVisibility() {
    TOP_BAR_MENU_ITEMS.forEach(({ moduleKey, elementId, check, noContract }) => {
        const el = document.getElementById(elementId);
        if (!el) return;
        el.hidden = !((noContract || contractedModuleKeys.includes(moduleKey)) && check());
    });
    // Marcadores: las pantallas sueltas (AppBookmarks.js) pintan su ★ solo si esta persona tiene la hoja; Inicio lo calcula aquí (contrato, Estatus y árbol) y se lo recuerda en este celular.
    const bookmarksEntry = document.getElementById('home-menu-bookmarks');
    if (bookmarksEntry && sessionUser && sessionUser.sub !== undefined && sessionUser.sub !== null) {
        try { localStorage.setItem('sgn_bm_gate', JSON.stringify({ u: String(sessionUser.sub), ok: !bookmarksEntry.hidden })); } catch { /* sin almacenamiento: las pantallas sueltas no pintan la ★ */ }
    }
}

function getAdminBusinessItem() {
    const mainSection = menuData?.sections?.find((s) => s.id === 'main');
    return mainSection?.items?.find((i) => i.id === 'admin-business') || null;
}

function syncSettingsMenuVisibility() {
    const languageBtn = document.getElementById('home-menu-language');
    const styleBtn = document.getElementById('home-menu-style');
    const othersBtn = document.getElementById('home-menu-others');
    // Tamaño del Sistema isn't nested inside home-settings-submenu at all --
    // same as Dashboard.js's own #ui-scale-menu, it's its own separate
    // hamburger row, sibling to "Configuración" itself, so it never went
    // through this function and showed for every user regardless of grant.
    const uiScaleBtn = document.getElementById('home-menu-ui-scale');
    if (languageBtn) languageBtn.hidden = !hasSettingsSubPermission('btn-idioma');
    if (styleBtn) styleBtn.hidden = !hasSettingsSubPermission('btn-estilo');
    if (othersBtn) othersBtn.hidden = !hasSettingsSubPermission('btn-otros');
    if (uiScaleBtn) uiScaleBtn.hidden = !hasSettingsSubPermission('btn-tamano-sistema');
    const adminBusinessBtn = document.getElementById('home-menu-admin-business');
    const buttonConfigBtn = document.getElementById('home-menu-button-config');
    const databaseBtn = document.getElementById('home-menu-database');
    const biBtn = document.getElementById('home-menu-business-intelligence');
    const navigableAdminItems = (getAdminBusinessItem()?.submenu || []).filter((i) => !i.permissionOnly);
    if (adminBusinessBtn) adminBusinessBtn.hidden = !hasSettingsSubPermission('btn-admin-negocio') || !navigableAdminItems.length;
    if (buttonConfigBtn) buttonConfigBtn.hidden = !(hasSettingsSubPermission('btn-config-botones') || adminButtonConfigHasShortcut());
    if (databaseBtn) {
        databaseBtn.hidden = !hasSettingsSubPermission('btn-base-datos');
        if (databaseBtn.hidden) {
            databaseBtn.setAttribute('aria-expanded', 'false');
            document.getElementById('home-database-submenu').hidden = true;
        }
    }
    if (biBtn) {
        biBtn.hidden = !hasSettingsSubPermission('btn-negocio-inteligente');
        if (biBtn.hidden) {
            biBtn.setAttribute('aria-expanded', 'false');
            document.getElementById('home-business-intelligence-submenu').hidden = true;
        }
    }
}

// "Configuración" expands into its own sub-list (same 7 items Sistema Web's
// settings-dropdown has) instead of being one more flat action — Language
// is the one entry actually wired up (reuses the same toggleLanguage idea
// as the Acceder splash's own language button); the rest stay honest stubs.
const settingsToggle = document.getElementById('home-menu-settings');
const settingsSubmenu = document.getElementById('home-settings-submenu');
settingsToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    const willOpen = settingsSubmenu.hidden;
    settingsSubmenu.hidden = !willOpen;
    settingsToggle.setAttribute('aria-expanded', String(willOpen));
});
document.getElementById('home-menu-language').addEventListener('click', async () => {
    if (appScreenLocked('language')) { showToast(t('main.cbrLockedToast')); return; } // la compañía fijó el idioma (TI › Configuración de botones)
    const next = (localStorage.getItem('lang') === 'en') ? 'es' : 'en';
    localStorage.setItem('lang', next);
    await loadLanguage();
    updateDatabaseCompanyLabel();
    recordAppScreenChoice('language', next);
});
document.getElementById('home-menu-logout').addEventListener('click', async () => {
    closeHamburgerMenu();
    try {
        // este celular deja de recibir los avisos de esta persona (se vuelven a registrar cuando ella vuelva a entrar); no debe tardar más de un par de segundos
        if (window.AppNativePush) await Promise.race([window.AppNativePush.release(), new Promise((resolve) => setTimeout(resolve, 2500))]);
        await fetch(apiUrl('/api/auth/logout'), { method: 'POST', credentials: 'include' });
    } finally {
        // Clears the native access-screen's "trust an offline session"
        // marker (see access-screen.js) -- an explicit logout must not
        // leave that flag around to let the lock screen wave someone back
        // in the next time the app opens with no signal.
        localStorage.removeItem('sgnHadSession');
        if (window.SgnWidget) window.SgnWidget.clear(); // el widget deja de enseñar la jornada de esta persona
        localStorage.removeItem(APP_SCREEN_CACHE_KEY); // lo que la compañía dejó puesto para esta persona (idioma, estilo, vista) no pasa a la siguiente cuenta de este celular
        if (window.SgnOfflineSync && window.SgnOfflineSync.forgetOwner) window.SgnOfflineSync.forgetOwner(); // su cola NO se borra: queda aislada por dueño
        // lo que el Verificador (AppVerificador.js) guardó de esta persona en el celular (los últimos artículos consultados y su lista de códigos) se va con su sesión
        Object.keys(localStorage).filter((k) => k.startsWith('sgn_app_vf_')).forEach((k) => localStorage.removeItem(k));
        // los mensajes de clientes que «Mensajes de clientes» (AppMensajes.js) guardó de esta persona (la lista y lo último de cada conversación) también se van con su sesión
        Object.keys(localStorage).filter((k) => k.startsWith('sgn-am-connect-')).forEach((k) => localStorage.removeItem(k));
        window.location.replace('Login.html');
    }
});

// --- Connectivity indicator --------------------------------------------
// Icon only (no label) next to the hamburger button -- quiet/neutral when
// online with nothing queued, amber + spinning while AppOfflineSync.js's
// flushOfflineQueue is working through the queue, red with a count badge
// when offline. Tapping it opens a sheet with the real detail: what's
// uploading right now, what's still waiting, or what's saved on this
// device and hasn't gone up yet -- reads the exact same IndexedDB queue
// Carga Combustible/Nuestros Traslados/etc. already write to via
// offlineAwareFetch, nothing new for those screens to wire up.
const CONN_ICON_WIFI = 'M2 8.82a15 15 0 0 1 20 0M5 12.86a10 10 0 0 1 14 0M8.5 16.9a5 5 0 0 1 7 0M12 20h.01';
const CONN_ICON_WIFI_OFF = 'M2 2l20 20 M8.5 16.5a5 5 0 0 1 7 0 M5 12.9a10 10 0 0 1 3.3-2.2 M12.6 7.05A10 10 0 0 1 19 9.5 M2.3 6.8A15 15 0 0 1 6.8 4 M22 9.5a15 15 0 0 0-4-2.7 M12 20h.01';
const CONN_ICON_SYNC = 'M21 12a9 9 0 1 1-3-6.7 M21 3v6h-6';
const CONN_ICON_CHECK = 'M20 6 9 17l-5-5';
const CONN_ICON_UPLOAD = 'M12 3v12 M7 8l5-5 5 5 M5 21h14';
const CONN_ICON_CLOCK = 'M12 8v4l3 3 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z';

function connPathsToSvg(d) {
    return d.split(' M').map((seg, i) => (i === 0 ? seg : `M${seg}`)).map((seg) => `<path d="${seg.trim()}"/>`).join('');
}
function connSvg(d) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${connPathsToSvg(d)}</svg>`;
}
function connRelativeTime(isoString) {
    const minutes = Math.floor((Date.now() - new Date(isoString).getTime()) / 60000);
    if (minutes < 1) return t('home.connJustNow');
    if (minutes < 60) return t('home.connMinutesAgo', { n: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return t('home.connHoursAgo', { n: hours });
    return t('home.connDaysAgo', { n: Math.floor(hours / 24) });
}

const connBtn = document.getElementById('home-conn-btn');
const connIconEl = document.getElementById('home-conn-icon');
const connBadge = document.getElementById('home-conn-badge');
const connOverlay = document.getElementById('home-conn-overlay');
const connHeadIcon = document.getElementById('home-conn-head-icon');
const connTitleEl = document.getElementById('home-conn-title');
const connSubtitleEl = document.getElementById('home-conn-subtitle');
const connBodyEl = document.getElementById('home-conn-body');

// item.description (set by whichever screen queued it, e.g. "Nuestros
// Traslados · Constructora del Valle") can contain a free-text value a user
// typed into a record -- built via textContent here, never innerHTML, same
// XSS-safety convention as every other screen rendering client-entered text.
function connItemRow(icon, cls, title, meta) {
    const row = document.createElement('div');
    row.className = 'home-conn-item';
    const iconEl = document.createElement('span');
    iconEl.className = `home-conn-item-icon ${cls || ''}`;
    iconEl.innerHTML = connSvg(icon);
    const textWrap = document.createElement('span');
    textWrap.className = 'home-conn-item-text';
    const titleEl = document.createElement('div');
    titleEl.className = 'home-conn-item-title';
    titleEl.textContent = title;
    const metaEl = document.createElement('div');
    metaEl.className = 'home-conn-item-meta';
    metaEl.textContent = meta;
    textWrap.append(titleEl, metaEl);
    row.append(iconEl, textWrap);
    return row;
}

function renderConnSheet(online, queue) {
    connBodyEl.innerHTML = '';
    if (online && !queue.length) {
        connHeadIcon.className = 'home-conn-head-icon';
        connHeadIcon.innerHTML = connSvg(CONN_ICON_CHECK);
        connTitleEl.textContent = t('home.connOnlineTitle');
        connSubtitleEl.textContent = t('home.connOnlineSubtitle');
        const empty = document.createElement('div');
        empty.className = 'home-conn-empty';
        empty.innerHTML = connSvg(CONN_ICON_WIFI);
        const p = document.createElement('p');
        p.textContent = t('home.connOnlineEmptyTitle');
        const span = document.createElement('span');
        span.textContent = t('home.connOnlineEmptySubtitle');
        empty.append(p, span);
        connBodyEl.appendChild(empty);
        return;
    }
    if (online) {
        connHeadIcon.className = 'home-conn-head-icon syncing';
        connHeadIcon.innerHTML = connSvg(CONN_ICON_SYNC);
        connTitleEl.textContent = t('home.connSyncingTitle');
        connSubtitleEl.textContent = t('home.connSyncingSubtitle');
        const uploadingSection = document.createElement('div');
        uploadingSection.className = 'home-conn-section';
        const uploadingLabel = document.createElement('div');
        uploadingLabel.className = 'home-conn-section-label';
        uploadingLabel.textContent = t('home.connUploadingNow');
        uploadingSection.appendChild(uploadingLabel);
        uploadingSection.appendChild(connItemRow(CONN_ICON_UPLOAD, 'uploading', queue[0].description || t('home.connFallbackItem'), t('home.connUploadingLabel')));
        connBodyEl.appendChild(uploadingSection);
        if (queue.length > 1) {
            const waitingSection = document.createElement('div');
            waitingSection.className = 'home-conn-section';
            const waitingLabel = document.createElement('div');
            waitingLabel.className = 'home-conn-section-label';
            waitingLabel.textContent = t('home.connWaiting', { count: queue.length - 1 });
            waitingSection.appendChild(waitingLabel);
            queue.slice(1).forEach((item) => {
                waitingSection.appendChild(connItemRow(CONN_ICON_CLOCK, 'waiting', item.description || t('home.connFallbackItem'), t('home.connWaitingTurn')));
            });
            connBodyEl.appendChild(waitingSection);
        }
        const footnote = document.createElement('p');
        footnote.className = 'home-conn-footnote';
        footnote.textContent = t('home.connSyncingFootnote');
        connBodyEl.appendChild(footnote);
        return;
    }
    connHeadIcon.className = 'home-conn-head-icon offline';
    connHeadIcon.innerHTML = connSvg(CONN_ICON_WIFI_OFF);
    connTitleEl.textContent = t('home.connOfflineTitle');
    connSubtitleEl.textContent = t('home.connOfflineSubtitle');
    if (queue.length) {
        const section = document.createElement('div');
        section.className = 'home-conn-section';
        const label = document.createElement('div');
        label.className = 'home-conn-section-label';
        label.textContent = t('home.connPendingCount', { count: queue.length });
        section.appendChild(label);
        queue.forEach((item) => {
            section.appendChild(connItemRow(CONN_ICON_CLOCK, 'waiting', item.description || t('home.connFallbackItem'), t('home.connSavedAgo', { when: connRelativeTime(item.queuedAt) })));
        });
        connBodyEl.appendChild(section);
    } else {
        const empty = document.createElement('div');
        empty.className = 'home-conn-empty';
        empty.innerHTML = connSvg(CONN_ICON_WIFI_OFF);
        const p = document.createElement('p');
        p.textContent = t('home.connOfflineEmptyTitle');
        const span = document.createElement('span');
        span.textContent = t('home.connOfflineEmptySubtitle');
        empty.append(p, span);
        connBodyEl.appendChild(empty);
    }
    const footnote = document.createElement('p');
    footnote.className = 'home-conn-footnote';
    footnote.textContent = t('home.connOfflineFootnote');
    connBodyEl.appendChild(footnote);
}

// Polled every 5s in addition to the online/offline/queue-changed events --
// same "'online' isn't reliable on every mobile browser" distrust
// AppOfflineSync.js's own 30s flush fallback already documents. Cheap: just
// navigator.onLine + one IndexedDB read, no network call.
async function updateConnIndicator() {
    const online = navigator.onLine;
    let queue = [];
    try {
        queue = await window.SgnOfflineSync.listOfflineQueue();
    } catch {
        queue = [];
    }
    const state = !online ? 'offline' : (queue.length ? 'syncing' : 'online');
    connBtn.dataset.state = state;
    connIconEl.innerHTML = connPathsToSvg(state === 'offline' ? CONN_ICON_WIFI_OFF : (state === 'syncing' ? CONN_ICON_SYNC : CONN_ICON_WIFI));
    connBadge.hidden = !(state === 'offline' && queue.length);
    if (state === 'offline' && queue.length) connBadge.textContent = String(queue.length);
    if (!connOverlay.hidden) renderConnSheet(online, queue);
    return { online, queue };
}

connBtn.addEventListener('click', async () => {
    closeHamburgerMenu();
    const { online, queue } = await updateConnIndicator();
    renderConnSheet(online, queue);
    connOverlay.hidden = false;
});
connOverlay.addEventListener('click', (event) => { if (event.target === connOverlay) connOverlay.hidden = true; });

window.addEventListener('online', updateConnIndicator);
window.addEventListener('offline', updateConnIndicator);
document.addEventListener('sgn:offline-queue-changed', updateConnIndicator);
setInterval(updateConnIndicator, 5000);

// --- "Tamaño del sistema" bottom sheet -----------------------------------
// Same 8 levels/70-140%/PUT /api/me/ui-scale as Dashboard.js's own "System
// size" dropdown (per-account, so a change here also applies next time this
// same user opens Sistema Web) — only the presentation differs: a mobile
// bottom sheet with a live-scaling preview instead of a desktop dropdown.
const UI_SCALE_LEVELS = [70, 80, 90, 100, 110, 120, 130, 140];
const UI_SCALE_DEFAULT_LEVEL = 4;
let currentUiScaleLevel = UI_SCALE_DEFAULT_LEVEL;

const uiScaleOverlay = document.getElementById('home-ui-scale-overlay');
const uiScaleLabelEl = document.getElementById('home-ui-scale-label');
const uiScalePercentEl = document.getElementById('home-ui-scale-percent');
const uiScalePreviewEl = document.getElementById('home-ui-scale-preview-text');
const uiScaleDotsEl = document.getElementById('home-ui-scale-dots');
const uiScaleDecreaseBtn = document.getElementById('home-ui-scale-decrease');
const uiScaleIncreaseBtn = document.getElementById('home-ui-scale-increase');

function uiScaleLabelFor(level) {
    return level === UI_SCALE_DEFAULT_LEVEL ? t('main.uiScaleIdeal') : `${UI_SCALE_LEVELS[level - 1]}%`;
}

function renderUiScaleDots(level) {
    uiScaleDotsEl.innerHTML = '';
    UI_SCALE_LEVELS.forEach((_, i) => {
        const dot = document.createElement('span');
        dot.className = `home-ui-scale-dot${i + 1 === level ? ' active' : ''}`;
        uiScaleDotsEl.appendChild(dot);
    });
}

// Base preview size (1.4rem, matches .home-ui-scale-preview-text's own
// CSS) scaled by the SAME percent :root's own font-size is about to get —
// gives the "Aa" sample a live, immediate sense of the change even though
// the sheet itself sits on the already-rescaled root and wouldn't otherwise
// look any different on its own.
function applyUiScaleLevel(level) {
    currentUiScaleLevel = level;
    document.documentElement.style.fontSize = `${UI_SCALE_LEVELS[level - 1]}%`;
    uiScaleLabelEl.textContent = uiScaleLabelFor(level);
    uiScalePercentEl.textContent = `${UI_SCALE_LEVELS[level - 1]}%`;
    uiScalePreviewEl.style.fontSize = `${1.4 * (UI_SCALE_LEVELS[level - 1] / 100)}rem`;
    uiScaleDecreaseBtn.disabled = level <= 1;
    uiScaleIncreaseBtn.disabled = level >= UI_SCALE_LEVELS.length;
    renderUiScaleDots(level);
}

async function fetchUiScaleLevel() {
    try {
        const res = await fetch(apiUrl('/api/me/ui-scale'), { credentials: 'include' });
        if (!res.ok) return UI_SCALE_DEFAULT_LEVEL;
        const { scale } = await res.json();
        return Number.isInteger(scale) && scale >= 1 && scale <= UI_SCALE_LEVELS.length ? scale : UI_SCALE_DEFAULT_LEVEL;
    } catch {
        return UI_SCALE_DEFAULT_LEVEL;
    }
}

async function saveUiScaleLevel(level) {
    applyUiScaleLevel(level);
    try {
        await fetch(apiUrl('/api/me/ui-scale'), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ scale: level }),
        });
    } catch {
        // Already applied locally — a failed save just means it won't
        // stick next visit, not worth interrupting this one with an error.
    }
}

function openUiScaleSheet() {
    closeHamburgerMenu();
    uiScaleOverlay.hidden = false;
}
function closeUiScaleSheet() {
    uiScaleOverlay.hidden = true;
}
document.getElementById('home-menu-ui-scale').addEventListener('click', openUiScaleSheet);
uiScaleOverlay.addEventListener('click', (event) => { if (event.target === uiScaleOverlay) closeUiScaleSheet(); });
uiScaleDecreaseBtn.addEventListener('click', () => { if (currentUiScaleLevel > 1) saveUiScaleLevel(currentUiScaleLevel - 1); });
uiScaleIncreaseBtn.addEventListener('click', () => { if (currentUiScaleLevel < UI_SCALE_LEVELS.length) saveUiScaleLevel(currentUiScaleLevel + 1); });

// --- "Estilo" bottom sheet ------------------------------------------------
// Same 4 options and 'style' localStorage key as Dashboard.js's own desktop
// switcher — picking one here is visible next time this same user opens
// Sistema Web too, and vice versa. All 4 are real themes (see the --home-*
// token blocks at the top of AppInicio.css); Institucional additionally
// gets its colors overwritten at runtime from this client's own branding
// (see applyInstitutionalTheme below), same source Dashboard.js's desktop
// switcher already uses for its own Institutional theme.
const STYLE_OPTIONS = [
    { id: 'light', labelKey: 'main.styleLight', swatch: '#ffffff' },
    { id: 'dark', labelKey: 'main.styleDark', swatch: '#0b0d14' },
    { id: 'institutional', labelKey: 'main.styleInstitutional', swatch: 'linear-gradient(135deg,#1c3a5e,#0e1e33)' },
    { id: 'futuristic', labelKey: 'main.styleFuturistic', swatch: 'linear-gradient(135deg,#6C7CF0,#3A4BC9)' },
];
const styleOverlay = document.getElementById('home-style-overlay');
const styleListEl = document.getElementById('home-style-list');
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
    // Set on body (not documentElement) — body.institutional-mode's own CSS
    // rule redefines these same custom properties as a static fallback, and
    // a class-selector rule on body always wins over an inline value
    // inherited from an ancestor (html); setting the inline override on
    // body itself is what makes it take precedence instead.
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

function clearInstitutionalTheme() {
    const root = document.body.style;
    INSTITUTIONAL_THEME_PROPS.forEach((prop) => root.removeProperty(prop));
}

function getStoredStyle() {
    const stored = localStorage.getItem('style');
    return STYLE_OPTIONS.some((s) => s.id === stored) ? stored : 'light';
}

function applyStyle(style) {
    document.body.classList.remove('institutional-mode', 'dark-mode', 'futuristic-mode');
    clearInstitutionalTheme();
    if (style === 'institutional') {
        document.body.classList.add('institutional-mode');
        applyInstitutionalTheme();
    } else if (style === 'dark') document.body.classList.add('dark-mode');
    else if (style === 'futuristic') document.body.classList.add('futuristic-mode');
    renderStyleList(style);
}

function renderStyleList(activeStyle) {
    styleListEl.innerHTML = '';
    STYLE_OPTIONS.forEach((opt) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `home-style-option${opt.id === activeStyle ? ' active' : ''}`;
        btn.innerHTML = `
            <span class="home-style-swatch" style="background:${opt.swatch}"></span>
            <span>${t(opt.labelKey)}</span>
            ${opt.id === activeStyle ? '<i class="bx bx-check home-style-check" aria-hidden="true"></i>' : ''}
        `;
        if (appScreenLocked('style')) { btn.classList.add('sgn-company-locked'); btn.title = t('main.cbrMbLockedTitle'); }
        btn.addEventListener('click', () => {
            if (appScreenLocked('style')) { showToast(t('main.cbrLockedToast')); return; } // la compañía fijó el estilo
            localStorage.setItem('style', opt.id);
            applyStyle(opt.id);
            recordAppScreenChoice('style', opt.id);
        });
        styleListEl.appendChild(btn);
    });
}

document.getElementById('home-menu-style').addEventListener('click', () => {
    closeHamburgerMenu();
    renderStyleList(getStoredStyle());
    styleOverlay.hidden = false;
});
styleOverlay.addEventListener('click', (event) => { if (event.target === styleOverlay) styleOverlay.hidden = true; });

// --- "Administración del Negocio" (full-screen nested list) --------------
// Same recursive shape as Dashboard.js's buildBusinessAdminSubmenuList: a
// PURE folder (no href of its own, e.g. "Servicio Contratado") becomes its
// own collapsed-by-default toggle; a leaf (real href) is always a plain
// link, straight to that existing desktop admin page.
function buildAdminBusinessList(items) {
    const wrap = document.createElement('div');
    (items || []).filter((i) => !i.permissionOnly).forEach((item) => {
        const hasRealHref = item.href && item.href !== '#';
        const navigableChildren = (item.submenu || []).filter((c) => !c.permissionOnly);
        if (!hasRealHref && navigableChildren.length) {
            const toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'home-admin-list-toggle';
            toggle.innerHTML = `${item.icon ? `<i class="bx ${item.icon}" aria-hidden="true"></i>` : ''}<span>${t(item.labelKey, item.labelParams || {})}</span><i class="bx bx-chevron-down" aria-hidden="true"></i>`;
            const nested = buildAdminBusinessList(navigableChildren);
            nested.className = 'home-admin-list-nested';
            nested.hidden = true;
            nested.style.paddingLeft = '1rem';
            toggle.addEventListener('click', () => {
                nested.hidden = !nested.hidden;
                toggle.classList.toggle('open', !nested.hidden);
            });
            wrap.appendChild(toggle);
            wrap.appendChild(nested);
        } else {
            const a = document.createElement('a');
            a.className = 'home-admin-list-link';
            a.href = item.href || '#';
            a.innerHTML = `${item.icon ? `<i class="bx ${item.icon}" aria-hidden="true"></i>` : ''}<span>${t(item.labelKey, item.labelParams || {})}</span>`;
            wrap.appendChild(a);
        }
    });
    return wrap;
}

const adminBusinessScreen = document.getElementById('home-admin-business-screen');
document.getElementById('home-admin-business-back').addEventListener('click', () => { adminBusinessScreen.hidden = true; });
document.getElementById('home-menu-admin-business').addEventListener('click', () => {
    closeHamburgerMenu();
    const listEl = document.getElementById('home-admin-business-list');
    const emptyEl = document.getElementById('home-admin-business-empty');
    const navigable = (getAdminBusinessItem()?.submenu || []).filter((i) => !i.permissionOnly);
    listEl.innerHTML = '';
    if (navigable.length) {
        emptyEl.hidden = true;
        listEl.appendChild(buildAdminBusinessList(navigable));
    } else {
        emptyEl.hidden = false;
    }
    adminBusinessScreen.hidden = false;
});

// --- "Configuración de Botones" (bottom sheet + a shared 2nd-level picker
// sheet) — mirrors Sistema Web's own submenu: Exit Button mode (ask before
// exiting vs. exit directly, localStorage 'logoutMode' only, same key
// Dashboard.js reads) plus Departamento/Área/Centro de Costos DEFAULTS
// (persisted server-side via PUT /api/me/defaults so they follow this user
// to their next login, on top of applying immediately here). ---------------
function getLogoutMode() {
    return localStorage.getItem('logoutMode') === 'direct' ? 'direct' : 'confirm';
}

// «Todos mis botones» en la App (Configuración de Botones, parte 6): lo que la persona programó en la Web o aquí sigue a su cuenta. Departamento, Área y Centros de costo se abren «el último que usé» (lo que quedó la
// última vez), «fijo» (el valor que eligió) o «preguntar» (al entrar a la App se le pide elegir); Salir (preguntar o directo) también sigue a la cuenta. Todo vive en /api/me/defaults: { defaults, modes }.
let appDefaults = { department: null, area: null, costCenters: 'all' }; // los valores FIJOS guardados en la cuenta
let appButtonModes = {}; // lo que la persona programó (solo lo elegido): department / area / costCenters = last | fixed | ask; logout = confirm | direct

async function saveDefaults(partial) {
    try {
        const res = await fetch(apiUrl('/api/me/defaults'), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(partial),
        });
        if (res.ok) {
            const body = await res.json();
            if (body.defaults) appDefaults = { ...appDefaults, ...body.defaults };
            if (body.modes) appButtonModes = body.modes;
            updateConfigRowValues();
        }
    } catch {
        // Best-effort — the pick already applied locally either way.
    }
}
// --- Idioma, Estilo y Vista de las categorías (Daniel, 2026-12-15, Pieza 2 de «Configuración de botones») ---------------------------------------------------------------------------------
// Lo mismo que en la Web (Dashboard.js, SCREEN_SETTINGS): la compañía puede dejar PUESTA una de estas selecciones para quien todavía no eligió, o fijarla con candado. Cada una ya vive en este celular (localStorage: lang,
// style, categoryViewMode); el valor que le toca a la persona se escribe ahí. Lo que ella elige con un toque se guarda en su cuenta (por la cola sin señal), así la sigue a cualquier equipo y el valor de la compañía no lo
// pisa. Con candado manda siempre el de la compañía. La última lectura queda en este celular para arrancar ya con el valor correcto, aun sin señal (se borra al cerrar sesión).
const APP_SCREEN_CACHE_KEY = 'sgn_app_screen_modes';
const APP_SCREEN_SETTINGS = {
    language: { valid: ['es', 'en'], read: () => (SUPPORTED_LANGS.includes(localStorage.getItem('lang')) ? localStorage.getItem('lang') : DEFAULT_LANG), write: (v) => localStorage.setItem('lang', v) },
    style: { valid: ['light', 'dark', 'institutional', 'futuristic'], read: () => getStoredStyle(), write: (v) => localStorage.setItem('style', v) },
    categoryView: { valid: ['grid', 'list'], read: () => (localStorage.getItem('categoryViewMode') === 'list' ? 'list' : 'grid'), write: (v) => localStorage.setItem('categoryViewMode', v) },
};
let appScreenLocks = [];
const appScreenLocked = (key) => appScreenLocks.includes(key);
function readAppScreenCache() {
    try { return JSON.parse(localStorage.getItem(APP_SCREEN_CACHE_KEY) || 'null'); } catch { return null; }
}
function cacheAppScreenModes(body) {
    try { localStorage.setItem(APP_SCREEN_CACHE_KEY, JSON.stringify({ u: body.userId || null, modes: body.modes || {}, locks: Array.isArray(body.locks) ? body.locks : [] })); } catch { /* sin almacenamiento */ }
}
// Marca (o desmarca) el renglón del menú que la compañía fijó con candado.
function markAppScreenLocks() {
    const lang = document.getElementById('home-menu-language');
    if (!lang) return;
    lang.classList.toggle('sgn-company-locked', appScreenLocked('language'));
    if (appScreenLocked('language')) lang.title = t('main.cbrMbLockedTitle'); else lang.removeAttribute('title');
}
// Escribe en este celular lo que le toca a la persona. live: la pantalla ya está pintada, así que lo que cambió se vuelve a aplicar al momento.
async function applyAppScreenSettings(modes, locks, { live } = {}) {
    appScreenLocks = Array.isArray(locks) ? locks : [];
    const changed = {};
    Object.keys(APP_SCREEN_SETTINGS).forEach((key) => {
        const def = APP_SCREEN_SETTINGS[key];
        const value = modes && modes[key];
        if (!value || !def.valid.includes(value)) return;
        try { if (def.read() !== value) { def.write(value); changed[key] = true; } } catch { /* sin almacenamiento */ }
    });
    if (changed.categoryView) {
        categoryViewMode = APP_SCREEN_SETTINGS.categoryView.read();
        if (live && activeCategoryId) setCategoryViewMode(categoryViewMode);
    }
    if (live && changed.language) { await loadLanguage(); updateDatabaseCompanyLabel(); }
    if (live && changed.style) applyStyle(getStoredStyle());
    markAppScreenLocks();
}
// Lo primero al abrir la App: con lo último que se supo de esta persona (aún sin pintar nada).
function applyCachedAppScreenSettings() {
    const cache = readAppScreenCache();
    if (!cache) return;
    appScreenLocks = Array.isArray(cache.locks) ? cache.locks : [];
    Object.keys(APP_SCREEN_SETTINGS).forEach((key) => {
        const def = APP_SCREEN_SETTINGS[key];
        const value = cache.modes && cache.modes[key];
        if (!value || !def.valid.includes(value)) return;
        try { if (def.read() !== value) def.write(value); } catch { /* sin almacenamiento */ }
    });
    categoryViewMode = APP_SCREEN_SETTINGS.categoryView.read();
}
// La persona acaba de elegir con un toque: se recuerda en este celular y se guarda en su cuenta (sin señal queda en la cola y sube sola).
async function recordAppScreenChoice(key, value) {
    if (!APP_SCREEN_SETTINGS[key] || !APP_SCREEN_SETTINGS[key].valid.includes(value)) return;
    appButtonModes = { ...appButtonModes, [key]: value };
    const cache = readAppScreenCache();
    if (cache) { try { localStorage.setItem(APP_SCREEN_CACHE_KEY, JSON.stringify({ ...cache, modes: { ...(cache.modes || {}), [key]: value } })); } catch { /* sin almacenamiento */ } }
    const options = { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modes: { [key]: value } }) };
    const sync = window.SgnOfflineSync;
    try {
        if (sync && typeof sync.offlineAwareFetch === 'function') await sync.offlineAwareFetch('/api/me/defaults', options, t('main.cbrScreenChoiceQueued'), `screen-choice:${key}`, null, { rejectable: true });
        else await fetch(apiUrl('/api/me/defaults'), options);
    } catch { /* ya quedó en este celular; solo falta la cuenta */ }
}
// Lee lo programado (valores fijos y modos) y deja el Botón Salir de la cuenta en este celular. null si no se pudo leer.
async function loadButtonModes() {
    try {
        const res = await fetch(apiUrl('/api/me/defaults'), { credentials: 'include', cache: 'no-store' });
        if (!res.ok) return null;
        const body = await res.json();
        if (body.defaults) appDefaults = { ...appDefaults, ...body.defaults };
        appButtonModes = body.modes || {};
        if (appButtonModes.logout === 'confirm' || appButtonModes.logout === 'direct') localStorage.setItem('logoutMode', appButtonModes.logout);
        cacheAppScreenModes(body);
        await applyAppScreenSettings(appButtonModes, body.locks, { live: true }); // idioma, estilo y vista de categorías que le tocan a esta persona
        return body;
    } catch {
        return null;
    }
}
// el nombre del valor fijo de cada botón (vacío si no hay o ya no tiene acceso a él)
function fixedValueLabel(kind) {
    if (kind === 'department') {
        const dept = availableDepartments.find((d) => d.key === appDefaults.department);
        return dept ? t(dept.labelKey) : '';
    }
    if (kind === 'area') {
        if (!appDefaults.department) return '';
        const area = availableAreasForDepartment(appDefaults.department).find((a) => a.key === appDefaults.area);
        return area ? t(area.labelKey, area.labelParams || {}) : '';
    }
    if (kind === 'costCenters') {
        const value = appDefaults.costCenters;
        if (value === 'all') return sidebarCostCenters.length ? t('sidebar.costCentersAll') : '';
        if (Array.isArray(value)) return sidebarCostCenters.filter((cc) => value.includes(cc.id)).map((cc) => cc.code).join(', ');
    }
    return '';
}
// cómo se abre hoy: lo que programó; si no programó nada, lo que de hecho pasa (fijo si hay un valor fijo, si no el último que usó)
const entryModeOf = (kind) => appButtonModes[kind] || (fixedValueLabel(kind) ? 'fixed' : 'last');
function entryModeText(kind) {
    const mode = entryModeOf(kind);
    if (mode === 'fixed') { const label = fixedValueLabel(kind); return label ? t('main.mbFixedValue', { value: label }) : t('main.mbFixedNone'); }
    return t(mode === 'ask' ? 'main.mbOptAsk' : 'main.mbOptLast');
}

function updateConfigRowValues() {
    document.getElementById('home-config-exit-value').textContent =
        getLogoutMode() === 'direct' ? t('main.logoutModeDirect') : t('main.logoutModeConfirm');
    document.getElementById('home-config-dept-value').textContent = entryModeText('department');
    document.getElementById('home-config-area-value').textContent = entryModeText('area');
    document.getElementById('home-config-cc-value').textContent = sidebarCostCenters.length ? entryModeText('costCenters') : t('main.notSet');
}

const buttonConfigOverlay = document.getElementById('home-button-config-overlay');
document.getElementById('home-menu-button-config').addEventListener('click', () => {
    closeHamburgerMenu();
    updateConfigRowValues();
    buttonConfigOverlay.hidden = false;
});
buttonConfigOverlay.addEventListener('click', (event) => { if (event.target === buttonConfigOverlay) buttonConfigOverlay.hidden = true; });

const configPickerOverlay = document.getElementById('home-config-picker-overlay');
const configPickerTitle = document.getElementById('home-config-picker-title');
const configPickerHint = document.getElementById('home-config-picker-hint');
const configPickerList = document.getElementById('home-config-picker-list');
const configPickerCcActions = document.getElementById('home-config-picker-cc-actions');
const configPickerCcSaveBtn = document.getElementById('home-config-picker-cc-save');

function buildConfigPickerOption(labelText, iconClass, isActive, onSelect) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `home-style-option${isActive ? ' active' : ''}`;
    btn.innerHTML = `<i class="bx ${iconClass}" aria-hidden="true"></i><span>${labelText}</span>${isActive ? '<i class="bx bx-check home-style-check" aria-hidden="true"></i>' : ''}`;
    btn.addEventListener('click', onSelect);
    return btn;
}

function openExitModePicker() {
    configPickerTitle.textContent = t('main.exitMenu');
    configPickerHint.textContent = '';
    configPickerCcActions.hidden = true;
    configPickerList.innerHTML = '';
    const current = getLogoutMode();
    [
        { id: 'confirm', labelKey: 'main.logoutModeConfirm', icon: 'bx-message-alt-question' },
        { id: 'direct', labelKey: 'main.logoutModeDirect', icon: 'bx-log-out' },
    ].forEach((opt) => {
        configPickerList.appendChild(buildConfigPickerOption(t(opt.labelKey), opt.icon, opt.id === current, () => {
            localStorage.setItem('logoutMode', opt.id);
            saveDefaults({ modes: { logout: opt.id } }); // el Botón Salir sigue a la cuenta (también en la Web y en otros celulares)
            updateConfigRowValues();
            configPickerOverlay.hidden = true;
        }));
    });
}

// opts.persist === false: «preguntar al entrar» — se elige para esta sesión y NO se guarda como valor fijo; opts.onDone avisa que ya se eligió (para pasar a la siguiente pregunta).
function openDepartmentDefaultPicker(opts = {}) {
    configPickerTitle.textContent = t('sidebar.department');
    configPickerHint.textContent = opts.persist === false ? t('main.mbAskHint') : t('main.defaultPickerDeptHint');
    configPickerCcActions.hidden = true;
    configPickerList.innerHTML = '';
    availableDepartments.forEach((dept) => {
        configPickerList.appendChild(buildConfigPickerOption(t(dept.labelKey), dept.icon, dept.key === selectedDepartment, () => {
            selectedDepartment = dept.key;
            localStorage.setItem('department', dept.key);
            selectedArea = null;
            localStorage.setItem('area', '');
            renderDeptAreaDropdown();
            updateDeptAreaLabel();
            updateTabBarVisibility();
            updateConfigRowValues();
            if (opts.persist !== false) saveDefaults({ department: dept.key, area: null });
            configPickerOverlay.hidden = true;
            if (opts.onDone) opts.onDone();
        }));
    });
}

function openAreaDefaultPicker(opts = {}) {
    configPickerTitle.textContent = t('sidebar.area');
    configPickerCcActions.hidden = true;
    configPickerList.innerHTML = '';
    const areas = availableAreasForDepartment(selectedDepartment);
    if (!areas.length) {
        configPickerHint.textContent = t('main.defaultPickerAreaNoDept');
        return;
    }
    configPickerHint.textContent = opts.persist === false ? t('main.mbAskHint') : t('main.defaultPickerAreaHint');
    areas.forEach((area) => {
        configPickerList.appendChild(buildConfigPickerOption(t(area.labelKey, area.labelParams || {}), area.icon, area.key === selectedArea, () => {
            selectedArea = area.key;
            localStorage.setItem('area', area.key);
            renderDeptAreaDropdown();
            updateDeptAreaLabel();
            updateTabBarVisibility();
            updateConfigRowValues();
            if (opts.persist !== false) saveDefaults({ area: area.key });
            configPickerOverlay.hidden = true;
            if (opts.onDone) opts.onDone();
        }));
    });
}

let costCenterPickerOpts = {};
function openCostCenterDefaultPicker(opts = {}) {
    costCenterPickerOpts = opts;
    configPickerTitle.textContent = t('sidebar.costCenters');
    configPickerHint.textContent = opts.persist === false ? t('main.mbAskHint') : t('main.defaultPickerCcHint');
    configPickerList.innerHTML = '';
    if (!sidebarCostCenters.length) {
        configPickerCcActions.hidden = true;
        return;
    }
    configPickerCcActions.hidden = false;
    const allLabel = document.createElement('label');
    allLabel.className = 'home-style-option';
    const allCheckbox = document.createElement('input');
    allCheckbox.type = 'checkbox';
    allCheckbox.checked = sidebarCostCenters.every((cc) => isCostCenterSelected(cc.id));
    allCheckbox.addEventListener('change', () => {
        configPickerList.querySelectorAll('input[type="checkbox"]:not(:first-child)').forEach((cb) => { cb.checked = allCheckbox.checked; });
    });
    const allSpan = document.createElement('span');
    allSpan.textContent = t('sidebar.costCentersAll');
    allLabel.append(allCheckbox, allSpan);
    configPickerList.appendChild(allLabel);
    sidebarCostCenters.forEach((cc) => {
        const label = document.createElement('label');
        label.className = 'home-style-option';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.dataset.ccId = cc.id;
        checkbox.checked = isCostCenterSelected(cc.id);
        checkbox.addEventListener('change', () => {
            allCheckbox.checked = Array.from(configPickerList.querySelectorAll('input[data-cc-id]')).every((cb) => cb.checked);
        });
        const span = document.createElement('span');
        span.textContent = `${cc.code} - ${cc.name}`;
        label.append(checkbox, span);
        configPickerList.appendChild(label);
    });
}

configPickerCcSaveBtn.addEventListener('click', () => {
    const boxes = Array.from(configPickerList.querySelectorAll('input[data-cc-id]'));
    const checkedIds = boxes.filter((cb) => cb.checked).map((cb) => Number(cb.dataset.ccId));
    selectedCostCenterIds = checkedIds.length === sidebarCostCenters.length ? 'all' : new Set(checkedIds);
    persistCostCenterSelection();
    renderCcDropdown();
    updateCcLabel();
    updateConfigRowValues();
    const ccOpts = costCenterPickerOpts || {};
    if (ccOpts.persist !== false) saveDefaults({ costCenters: selectedCostCenterIds === 'all' ? 'all' : checkedIds });
    configPickerOverlay.hidden = true;
    costCenterPickerOpts = {};
    if (ccOpts.onDone) ccOpts.onDone();
});

// Tocar Departamento, Área o Centros de costo pregunta CÓMO se abre al entrar (el último que usé / fijo / preguntar); «fijo» se elige con el selector de siempre y al guardarlo la cuenta lo deja en «Fijo».
function openValuePicker(kind) {
    if (kind === 'department') openDepartmentDefaultPicker();
    else if (kind === 'area') openAreaDefaultPicker();
    else openCostCenterDefaultPicker();
}
function openEntryModePicker(kind) {
    configPickerTitle.textContent = t(kind === 'department' ? 'sidebar.department' : (kind === 'area' ? 'sidebar.area' : 'sidebar.costCenters'));
    configPickerHint.textContent = t('main.mbAppEntryHint');
    configPickerCcActions.hidden = true;
    configPickerList.innerHTML = '';
    const current = entryModeOf(kind);
    const label = fixedValueLabel(kind);
    [
        { id: 'last', text: t('main.mbOptLast'), icon: 'bx-history' },
        { id: 'fixed', text: label ? t('main.mbFixedValue', { value: label }) : t('main.mbOptFixed'), icon: 'bx-pin' },
        { id: 'ask', text: t('main.mbOptAsk'), icon: 'bx-help-circle' },
    ].forEach((opt) => {
        configPickerList.appendChild(buildConfigPickerOption(opt.text, opt.icon, opt.id === current, async () => {
            if (opt.id === 'fixed' && (!label || current === 'fixed')) { openValuePicker(kind); return; } // sin valor fijo todavía, o ya es fijo y se quiere cambiar
            await saveDefaults({ modes: { [kind]: opt.id } });
            configPickerOverlay.hidden = true;
        }));
    });
}
// Al iniciar sesión (access-screen.js deja la marca applyLoginDefaults): «fijo» pone el valor fijo, «el último que usé» deja lo que había y «preguntar» abre la pregunta ya con la pantalla lista.
async function applyEntryModes() {
    let fresh = false;
    try { fresh = sessionStorage.getItem('applyLoginDefaults') === '1'; sessionStorage.removeItem('applyLoginDefaults'); } catch { /* sin almacenamiento */ }
    const body = await loadButtonModes();
    updateConfigRowValues();
    if (!body || !fresh) return;
    const modeOf = (kind) => appButtonModes[kind] || 'fixed';
    if (appDefaults.department && modeOf('department') === 'fixed' && availableDepartments.some((d) => d.key === appDefaults.department)) {
        selectedDepartment = appDefaults.department;
        localStorage.setItem('department', selectedDepartment);
        selectedArea = null;
        localStorage.setItem('area', '');
    }
    if (appDefaults.area && modeOf('area') === 'fixed' && availableAreasForDepartment(selectedDepartment).some((a) => a.key === appDefaults.area)) {
        selectedArea = appDefaults.area;
        localStorage.setItem('area', selectedArea);
    }
    if (appDefaults.costCenters && modeOf('costCenters') === 'fixed' && sidebarCostCenters.length) {
        const validIds = new Set(sidebarCostCenters.map((cc) => cc.id));
        const ids = appDefaults.costCenters === 'all' ? null : appDefaults.costCenters.filter((id) => validIds.has(id));
        selectedCostCenterIds = ids === null || ids.length === sidebarCostCenters.length ? 'all' : new Set(ids);
        persistCostCenterSelection();
    }
    renderDeptAreaDropdown();
    updateDeptAreaLabel();
    renderCcDropdown();
    updateCcLabel();
    updateTabBarVisibility();
    renderTiles(grantedAppScreens);
    // lo programado como «preguntar»: una pregunta tras otra (departamento, área, centros), sin guardar lo elegido como fijo
    const asks = ['department', 'area', 'costCenters'].filter((kind) => appButtonModes[kind] === 'ask');
    const next = () => {
        const kind = asks.shift();
        if (!kind) return;
        if (kind === 'area' && !availableAreasForDepartment(selectedDepartment).length) { next(); return; }
        if (kind === 'costCenters' && !sidebarCostCenters.length) { next(); return; }
        if (kind === 'department') openDepartmentDefaultPicker({ persist: false, onDone: next });
        else if (kind === 'area') openAreaDefaultPicker({ persist: false, onDone: next });
        else openCostCenterDefaultPicker({ persist: false, onDone: next });
        configPickerOverlay.hidden = false;
    };
    if (asks.length) setTimeout(next, 300);
}

document.getElementById('home-config-exit-btn').addEventListener('click', () => { openExitModePicker(); configPickerOverlay.hidden = false; });
document.getElementById('home-config-dept-btn').addEventListener('click', () => { openEntryModePicker('department'); configPickerOverlay.hidden = false; });
document.getElementById('home-config-area-btn').addEventListener('click', () => { openEntryModePicker('area'); configPickerOverlay.hidden = false; });
document.getElementById('home-config-cc-btn').addEventListener('click', () => { openEntryModePicker('costCenters'); configPickerOverlay.hidden = false; });
configPickerOverlay.addEventListener('click', (event) => { if (event.target === configPickerOverlay) configPickerOverlay.hidden = true; });

// --- Datos de Usuario / Datos de Usuario del Negocio (full-screen) -------
// Same /api/me/profile and /api/me/business-profile endpoints Dashboard.js's
// own desktop dropdowns already use — read fresh each time they're opened
// (no cache) since either can change from other screens/sessions.
function setSubscreenField(id, value, fallback) {
    const el = document.getElementById(id);
    if (el) el.textContent = value || fallback;
}

const userInfoScreen = document.getElementById('home-user-info-screen');
document.getElementById('home-user-info-back').addEventListener('click', () => { userInfoScreen.hidden = true; });
document.getElementById('home-menu-user-info').addEventListener('click', async () => {
    closeHamburgerMenu();
    userInfoScreen.hidden = false;
    syncLegalShortcut();
    try {
        const res = await fetch(apiUrl('/api/me/profile'), { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const { profile } = await res.json();
        const notSet = t('main.notSet');
        setSubscreenField('home-user-info-nickname', profile.nickname, notSet);
        setSubscreenField('home-user-info-business-email', profile.business_email, t('main.noBusinessEmail'));
        setSubscreenField('home-user-info-name', profile.name, notSet);
        setSubscreenField('home-user-info-phone', profile.phone, notSet);
        setSubscreenField('home-user-info-address', profile.address, notSet);
        setSubscreenField('home-user-info-birth-date', profile.birth_date, notSet);
        setSubscreenField('home-user-info-id-number', profile.id_number, notSet);
    } catch {
        showToast(t('admin.loadError'));
    }
});

// «Seguridad de mi cuenta» (2026-12-10): verificación en dos pasos voluntaria y «Mis sesiones»; el módulo se carga solo al tocar el botón (en el APK viene en www por sync-web-assets.js).
// opts.focus = 'privacy' abre el mismo diálogo ya parado en el bloque «Privacidad» (botón «Privacidad y términos», Pieza 4)
function openAccountSecurity(opts) {
    const failed = () => showToast(t('main.acctLoadError'));
    const run = () => { Promise.resolve(window.SgnAccountSecurity && window.SgnAccountSecurity.open(opts)).then((ok) => { if (ok === false) failed(); }).catch(failed); };
    if (window.SgnAccountSecurity) { run(); return; }
    const script = document.createElement('script');
    script.src = 'AccountSecurity.js';
    script.onload = run;
    script.onerror = failed;
    document.head.appendChild(script);
}
document.getElementById('home-user-security-btn').addEventListener('click', () => openAccountSecurity());
// «Privacidad y términos» (Pieza 4; Daniel, 2026-12-11): un atajo al bloque «Privacidad» de «Seguridad de mi cuenta». SOLO sale si SGN ya publicó algún texto legal (GET /api/public/legal); sin textos publicados no se ve nada.
document.getElementById('home-user-legal-btn').addEventListener('click', () => openAccountSecurity({ focus: 'privacy' }));
async function syncLegalShortcut() {
    const btn = document.getElementById('home-user-legal-btn');
    try {
        const res = await fetch(apiUrl('/api/public/legal'), { credentials: 'omit', cache: 'no-store', headers: { Accept: 'application/json' } });
        const status = res.ok ? await res.json() : null;
        btn.hidden = !(status && (status.privacy || status.terms));
    } catch { btn.hidden = true; }
}

const businessProfileScreen = document.getElementById('home-business-profile-screen');
document.getElementById('home-business-profile-back').addEventListener('click', () => { businessProfileScreen.hidden = true; });
document.getElementById('home-menu-business-profile').addEventListener('click', async () => {
    closeHamburgerMenu();
    businessProfileScreen.hidden = false;
    try {
        const res = await fetch(apiUrl('/api/me/business-profile'), { credentials: 'include' });
        if (!res.ok) throw new Error('load failed');
        const { profile } = await res.json();
        const notSet = t('main.notSet');
        setSubscreenField('home-business-profile-position', profile.position, notSet);
        const names = profile.profileNames || [];
        setSubscreenField('home-business-profile-role', names.length ? names.join(', ') : null, t('main.noRoleAssigned'));
        setSubscreenField('home-business-profile-business-email', profile.business_email, notSet);
        setSubscreenField('home-business-profile-phone', profile.phone, notSet);
        setSubscreenField('home-business-profile-hire-date', profile.hire_date, notSet);
        setSubscreenField('home-business-profile-reports-to', profile.reports_to, notSet);
    } catch {
        showToast(t('admin.loadError'));
    }
});

// --- Notificaciones (Alertas / Avisos / Solicitudes / Autorizar) -----------
// Same 4-tab combined payload Dashboard.js's own bell dropdown reads
// (GET /api/business/notifications) -- here it opens as a bottom sheet
// (icons-only tabs from the start, there's never room for the label on a
// phone) instead of a top-bar dropdown, appended straight to document.body
// like openSelectSheet's own sheets.
// "pendientes" (Pendiente x Subir) is App-only -- not part of the server's
// combined payload at all, it's whatever's still sitting in THIS device's
// own offline queue (see AppOfflineSync.js). Fase 1: no conflict detection
// yet, so this tab is purely informational -- "esto no ha llegado al
// servidor todavía", nothing to approve/reject here.
const NOTIFICATION_TABS = ['alertas', 'avisos', 'solicitudes', 'autorizar', 'soporte', 'pendientes'];
// «Soporte» solo la ve quien tiene esa pestaña de la campana en el árbol (la misma regla del servidor)
const visibleNotificationTabs = () => NOTIFICATION_TABS.filter((k) => k !== 'soporte' || hasSupportTabPermission());
const NOTIFICATION_TAB_ICONS = {
    alertas: 'bx-error-circle',
    avisos: 'bx-info-circle',
    solicitudes: 'bx-send',
    autorizar: 'bx-check-shield',
    soporte: 'bx-support',
    pendientes: 'bx-cloud-upload',
};
const PENDING_CHANGE_TABLE_LABELS = {
    'registro-combustible': 'menu.opTransVolCombustible',
    'carga-combustible': 'menu.opTransVolCargaCombustible',
    'mi-recurso-humano': 'menu.opRrhhMiRecursoHumano',
};
const notificationsBadgeEl = document.getElementById('home-menu-notifications-badge');
let notificationsData = { alertas: [], avisos: [], solicitudes: [], autorizar: [], soporte: [], pendientes: [] };
let supportTabPending = 0;                      // mis solicitudes de Soporte que esperan que califique (cuenta en la pastilla de la pestaña y en el globo del menú)

// dd-mm-aa del día LOCAL del dispositivo: SQLite guarda la fecha en UTC ("YYYY-MM-DD HH:MM:SS"), y el aviso de las 11:33 p. m. de México es del
// día 06 aunque en UTC ya sea 07. Misma regla de horas que Dashboard.js (todo se guarda en UTC, se muestra en la zona de quien lo ve).
function formatNotificationDate(sqliteDatetime) {
    const s = String(sqliteDatetime || '').trim().replace(' ', 'T');
    const date = new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(s) ? s : `${s}Z`);
    if (!s || Number.isNaN(date.getTime())) return '';
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    return `${dd}-${mm}-${String(date.getFullYear()).slice(2)}`;
}

function renderNotifAlertItem(alert) {
    const el = document.createElement('div');
    el.className = 'notif-item notif-item-alert';
    el.innerHTML = `
        <div class="notif-item-meta">#${alert.seq} · ${formatNotificationDate(alert.created_at)}</div>
        <div class="notif-item-desc"><b>${alert.acting_user_label}</b>, ${t('main.notificationAttemptedChangePrefix')} <b>${t(alert.field_key)} / ${t(alert.screen_key)}</b>, ${t('main.notificationAttemptedChangeSuffix')}</div>
    `;
    return el;
}

function renderNotifRequestItem(change, showOutcome) {
    const el = document.createElement('div');
    el.className = 'notif-item';
    const tableLabel = t(PENDING_CHANGE_TABLE_LABELS[change.table_key] || change.table_key);
    const outcome = showOutcome
        ? `<div class="notif-item-meta">${t(change.status === 'approved' ? 'main.notificationApproved' : 'main.notificationRejected')} — ${change.resolved_by || '—'} · ${formatNotificationDate(change.resolved_at)}</div>`
        : '';
    el.innerHTML = `
        <div class="notif-item-meta">${tableLabel} · ${change.record_label || '—'}</div>
        <div class="notif-item-desc">${t(change.field_key)}: "${change.old_value || '—'}" → "${change.new_value || '—'}"</div>
        ${outcome}
    `;
    return el;
}

// Catalog-value requests ("+ Solicitar nuevo X") -- merged server-side into
// these same solicitudes/avisos/autorizar arrays (kind: 'catalog-request',
// see /api/business/notifications in server.js), rendered with their own
// item (Autorizar/Rechazar/Reenviar) instead of the plain field-change one
// every other item in these tabs gets. Same mechanism Dashboard.js's own
// bell dropdown uses on Web -- this is its App equivalent.
function renderNotifCatalogRequestItem(item, showOutcome) {
    const el = document.createElement('div');
    el.className = 'notif-item';
    const desc = document.createElement('div');
    desc.className = 'notif-item-desc';
    desc.textContent = t('main.notificationCatalogRequestDesc', { name: item.requestedName, catalog: item.categoryLabel });
    const meta = document.createElement('div');
    meta.className = 'notif-item-meta';
    meta.textContent = `${item.categoryLabel} · ${formatNotificationDate(item.createdAt)}`;
    el.append(meta, desc);
    if (showOutcome) {
        const outcome = document.createElement('div');
        outcome.className = 'notif-item-meta';
        outcome.textContent = t(item.status === 'approved' ? 'main.notificationApproved' : 'main.notificationRejected');
        el.appendChild(outcome);
        return el;
    }
    if (item.canAuthorize === undefined) return el; // "mis solicitudes" -- read-only, still pending
    const actions = document.createElement('div');
    actions.className = 'notif-item-actions';
    if (item.canAuthorize) {
        const rejectBtn = document.createElement('button');
        rejectBtn.type = 'button';
        rejectBtn.className = 'notif-item-btn';
        rejectBtn.textContent = t('main.notificationReject');
        rejectBtn.addEventListener('click', () => resolveCatalogRequestAction(item.id, 'reject', el));
        const approveBtn = document.createElement('button');
        approveBtn.type = 'button';
        approveBtn.className = 'notif-item-btn primary';
        approveBtn.textContent = t('main.notificationApprove');
        approveBtn.addEventListener('click', () => openCatalogRequestFulfillSheet(item, () => { el.remove(); loadNotificationsBadge(); }));
        actions.append(rejectBtn, approveBtn);
    } else {
        const note = document.createElement('p');
        note.className = 'notif-item-meta';
        note.textContent = t('main.notificationCatalogNoAuth');
        el.appendChild(note);
        const forwardBtn = document.createElement('button');
        forwardBtn.type = 'button';
        forwardBtn.className = 'notif-item-btn primary';
        forwardBtn.textContent = t('main.notificationCatalogForward');
        forwardBtn.addEventListener('click', () => openCatalogRequestForwardSheet(item, el));
        actions.appendChild(forwardBtn);
    }
    el.appendChild(actions);
    return el;
}

async function resolveCatalogRequestAction(id, action, el, payload) {
    try {
        const res = await fetch(apiUrl(`/api/business/catalog-requests/${id}/${action}`), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload || {}),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) { showToast(body.message || t('admin.saveError')); return; }
        el.remove();
        showToast(action === 'forward' ? t('main.notificationCatalogForwarded') : t('main.notificationRejected'));
        loadNotificationsBadge();
    } catch {
        showToast(t('admin.saveError'));
    }
}

// "Reenviar" -- same deliberate-choice picker as Dashboard.js's own Web
// equivalent (openCatalogRequestForwardModal): jefe directo, homólogos and
// jefes alternos, fetched from GET .../forward-options. Empty answer means
// nothing to choose between, so it falls back to the old one-click POST
// (the server resolves that case to the client admin on its own).
async function openCatalogRequestForwardSheet(item, el) {
    let candidates = { jefeDirecto: null, homologos: [], alternos: [] };
    try {
        const res = await fetch(apiUrl(`/api/business/catalog-requests/${item.id}/forward-options`), { credentials: 'include' });
        if (res.ok) candidates = await res.json();
    } catch {
        // fall through with the empty default
    }
    const groups = [
        { labelKey: 'main.forwardGroupJefeDirecto', items: candidates.jefeDirecto ? [candidates.jefeDirecto] : [] },
        { labelKey: 'main.forwardGroupAlternos', items: candidates.alternos || [] },
        { labelKey: 'main.forwardGroupHomologos', items: candidates.homologos || [] },
    ].filter((group) => group.items.length);

    if (!groups.length) {
        resolveCatalogRequestAction(item.id, 'forward', el);
        return;
    }

    const scrim = document.createElement('div');
    scrim.className = 'home-select-scrim';
    const sheet = document.createElement('div');
    sheet.className = 'home-select-sheet';
    sheet.appendChild(Object.assign(document.createElement('div'), { className: 'home-select-sheet-handle' }));
    const title = document.createElement('div');
    title.className = 'home-select-sheet-title';
    title.textContent = t('main.forwardPickerTitle');
    sheet.appendChild(title);

    const body = document.createElement('div');
    let selectedUserId = null;
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'home-carga-field-confirm forward-picker-submit';
    confirmBtn.textContent = t('main.forwardPickerSubmit');
    confirmBtn.disabled = true;

    groups.forEach((group, groupIndex) => {
        const labelEl = document.createElement('div');
        labelEl.className = 'home-select-group-label';
        labelEl.textContent = t(group.labelKey);
        body.appendChild(labelEl);
        group.items.forEach((candidate, itemIndex) => {
            const optionBtn = document.createElement('button');
            optionBtn.type = 'button';
            optionBtn.className = 'home-select-option';
            // candidate.name/positionName are free text -- textContent only,
            // never interpolated into innerHTML.
            optionBtn.textContent = candidate.positionName ? `${candidate.name} — ${candidate.positionName}` : candidate.name;
            if (groupIndex === 0 && itemIndex === 0) {
                optionBtn.classList.add('active');
                selectedUserId = candidate.userId;
                confirmBtn.disabled = false;
            }
            optionBtn.addEventListener('click', () => {
                body.querySelectorAll('.home-select-option').forEach((opt) => opt.classList.remove('active'));
                optionBtn.classList.add('active');
                selectedUserId = candidate.userId;
                confirmBtn.disabled = false;
            });
            body.appendChild(optionBtn);
        });
    });

    confirmBtn.addEventListener('click', async () => {
        if (!selectedUserId) return;
        confirmBtn.disabled = true;
        try {
            const res = await fetch(apiUrl(`/api/business/catalog-requests/${item.id}/forward`), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ targetUserId: selectedUserId }),
            });
            const responseBody = await res.json().catch(() => ({}));
            if (!res.ok) { showToast(responseBody.message || t('admin.saveError')); confirmBtn.disabled = false; return; }
            scrim.remove();
            el.remove();
            showToast(t('main.notificationCatalogForwarded'));
            loadNotificationsBadge();
        } catch {
            showToast(t('admin.saveError'));
            confirmBtn.disabled = false;
        }
    });

    body.appendChild(confirmBtn);
    sheet.appendChild(body);
    scrim.addEventListener('click', (event) => { if (event.target === scrim) scrim.remove(); });
    scrim.appendChild(sheet);
    document.body.appendChild(scrim);
}

// "Pantalla alterna" -- opens when Autorizar is pressed. Same catálogo
// shape every "Nuestras Categorías..." screen edits (Nombre/Descripción),
// prefilled from the request but still editable.
function openCatalogRequestFulfillSheet(item, onResolved) {
    const scrim = document.createElement('div');
    scrim.className = 'home-select-scrim';
    const sheet = document.createElement('div');
    sheet.className = 'home-select-sheet';
    sheet.appendChild(Object.assign(document.createElement('div'), { className: 'home-select-sheet-handle' }));
    const title = document.createElement('div');
    title.className = 'home-select-sheet-title';
    title.textContent = t('main.catalogRequestFulfillTitle');
    sheet.appendChild(title);

    const body = document.createElement('div');
    body.className = 'home-carga-field-body';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = item.requestedName || '';
    const descInput = document.createElement('input');
    descInput.type = 'text';
    descInput.placeholder = t('main.colCatDescription');
    descInput.value = item.note || '';
    const error = document.createElement('p');
    error.className = 'home-carga-field-error';
    error.textContent = t('login.fieldRequired');
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'home-carga-field-confirm';
    confirmBtn.textContent = t('main.catalogRequestFulfillSubmit');
    confirmBtn.addEventListener('click', async () => {
        if (!nameInput.value.trim()) { error.classList.add('show'); return; }
        confirmBtn.disabled = true;
        try {
            const res = await fetch(apiUrl(`/api/business/catalog-requests/${item.id}/approve`), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ description: descInput.value.trim() }),
            });
            const responseBody = await res.json().catch(() => ({}));
            if (!res.ok) { showToast(responseBody.message || t('admin.saveError')); return; }
            scrim.remove();
            showToast(t('main.notificationApproved'));
            if (onResolved) onResolved();
        } catch {
            showToast(t('admin.saveError'));
        } finally {
            confirmBtn.disabled = false;
        }
    });
    body.append(nameInput, descInput, error, confirmBtn);
    sheet.appendChild(body);

    scrim.addEventListener('click', (event) => { if (event.target === scrim) scrim.remove(); });
    scrim.appendChild(sheet);
    document.body.appendChild(scrim);
}

function renderNotifPendienteItem(item) {
    const el = document.createElement('div');
    el.className = 'notif-item notif-item-alert';
    el.innerHTML = `
        <div class="notif-item-meta">${formatNotificationDate(item.queuedAt)}</div>
        <div class="notif-item-desc">${item.description || '—'}</div>
        <div class="notif-item-meta">${t('home.offlineWaitingForSignal')}</div>
    `;
    return el;
}

// Equipo de Trabajo (kind 'team-activity', ver publishTeamNotice en db.js): lo que le toca saber a cada persona de una actividad (asignada, tomada, por validar, pase por aprobar, nueva vuelta que se repite…). Toca el aviso para abrir la actividad (solo a quien tiene la pantalla).
function renderNotifTeamItem(item) {
    const el = document.createElement('div');
    el.className = 'notif-item';
    const tag = document.createElement('div');
    tag.className = 'notif-item-desc';
    tag.style.fontWeight = '700';
    tag.textContent = t(`main.noticeTeam_${item.event}`);
    const meta = document.createElement('div');
    meta.className = 'notif-item-meta';
    meta.textContent = `${item.label || ''} · ${formatNotificationDate(item.createdAt)}`;
    const desc = document.createElement('div');
    desc.className = 'notif-item-desc';
    desc.textContent = [item.names, item.note].filter(Boolean).join(' · ') || '—';
    el.append(tag, meta, desc);
    if (item.actorLabel) {
        const by = document.createElement('div');
        by.className = 'notif-item-meta';
        by.textContent = t('main.noticeChangedBy', { name: item.actorLabel });
        el.append(by);
    }
    if (item.activityId && hasMainButtonPermission('equipo-trabajo') && sessionUser && sessionUser.clientId) {
        el.style.cursor = 'pointer';
        el.addEventListener('click', () => { window.location.href = `AppEquipoTrabajo.html#actividad-${item.activityId}`; });
    }
    return el;
}
// Cualquier otro aviso del árbol que la App todavía no sabe dibujar (no trae tabla ni campo): una fila sencilla en vez de romper toda la lista.
// «Acepto» (Privacidad y términos, Pieza 2): el aviso de que SGN publicó (o actualizó) un texto legal que esta cuenta todavía no acepta. Lo arma el servidor al pedir la campana (no se guarda) y desaparece
// cuando la persona acepta; «Revisar y aceptar» abre la pantalla de SessionGuard/LegalAccept con «Ahora no». Sin textos publicados nunca llega.
function renderNotifLegalItem(item) {
    const el = document.createElement('div');
    el.className = 'notif-item';
    const tag = document.createElement('div');
    tag.className = 'notif-item-desc';
    tag.textContent = t('main.legalNoticeTag');
    const desc = document.createElement('div');
    desc.className = 'notif-item-desc';
    desc.textContent = t(item.version > 1 ? 'main.legalNoticeUpdated' : 'main.legalNoticeNew', { name: t(item.docKind === 'terms' ? 'main.legalAccNameTerms' : 'main.legalAccNamePrivacy'), n: item.version });
    const meta = document.createElement('div');
    meta.className = 'notif-item-meta';
    meta.textContent = formatNotificationDate(item.createdAt);
    const actions = document.createElement('div');
    actions.className = 'notif-item-actions';
    const btn = noticeButton(t('main.legalNoticeBtn'), true, async () => {
        const guard = window.SgnSessionReady ? await window.SgnSessionReady : window.SgnSession;
        if (!guard || !guard.legalReview) return;
        btn.disabled = true;
        const result = await guard.legalReview();
        btn.disabled = false;
        if (result === 'accepted') { el.remove(); loadNotificationsBadge(); }
    });
    btn.dataset.helpKey = 'legalNoticeReview';
    actions.appendChild(btn);
    el.append(tag, desc, meta, actions);
    return el;
}

function renderNotifGenericItem(item) {
    const el = document.createElement('div');
    el.className = 'notif-item';
    const tag = document.createElement('div');
    tag.className = 'notif-item-desc';
    tag.textContent = t('main.noticeSent');
    const meta = document.createElement('div');
    meta.className = 'notif-item-meta';
    meta.textContent = formatNotificationDate(item.createdAt || item.created_at);
    el.append(tag, meta);
    return el;
}

// ---- Soporte en la campana: la pestaña «Soporte» (mis solicitudes) y los avisos y autorizaciones de Soporte -----------------------------------------------------
// Lo mismo que la campana de la Web (Dashboard.js › renderSupportNoticeRow, renderSupportAccessRow y la pestaña Soporte), con los mismos textos; cada caso se abre en la App (AppSoporte.html?id=). Las respuestas de aquí (aceptar,
// confirmar, dar o no dar un acceso) piden señal: dependen de lo que el servidor tiene en ese momento, igual que autorizar una solicitud de catálogo.
const supportCaseHref = (id) => `AppSoporte.html?id=${encodeURIComponent(id)}`;
function noticeButton(text, primary, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `notif-item-btn${primary ? ' primary' : ''}`;
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
}
async function loadSupportTab() {
    supportTabPending = 0;
    notificationsData.soporte = [];
    notificationsData.soporteMeta = {};
    if (!hasSupportTabPermission()) return;
    try {
        const res = await fetch(apiUrl('/api/business/my-support'), { credentials: 'include' });
        if (!res.ok) return;
        const out = await res.json();
        const cases = out.cases || [];
        supportTabPending = cases.filter((c) => c.rateCan).length;
        // primero lo que me pide algo, luego lo que sigue en curso, luego lo cerrado (más nuevo primero)
        const rank = (c) => (c.rateCan ? 0 : (['done', 'noresp'].includes(c.status) ? 2 : 1));
        notificationsData.soporte = cases.slice().sort((a, b) => rank(a) - rank(b) || String(b.createdAt).localeCompare(String(a.createdAt)));
        notificationsData.soporteMeta = { provider: !!out.provider, total: cases.length };
    } catch { /* la pestaña queda como estaba */ }
}
function renderNotifSupportTab(list) {
    const ask = noticeButton(t('main.notificationsSupportAsk'), true, () => { window.location.href = 'AppSoporte.html?new=1'; });
    ask.classList.add('notif-support-ask');
    list.appendChild(ask);
    const cases = notificationsData.soporte || [];
    if (!cases.length) {
        const empty = document.createElement('p');
        empty.className = 'notif-empty';
        empty.textContent = t('home.spappEmpty');
        list.appendChild(empty);
        return;
    }
    cases.forEach((c) => {
        const el = document.createElement('div');
        el.className = 'notif-item notif-item-link';
        const meta = document.createElement('div');
        meta.className = 'notif-item-meta';
        meta.textContent = `${c.folio} · ${formatNotificationDate(c.createdAt)}${c.assigneeName ? ` · ${t('main.soAssignee', { name: c.assigneeName })}` : ''}`;
        const desc = document.createElement('div');
        desc.className = 'notif-item-desc';
        desc.textContent = c.summary;
        const tags = document.createElement('div');
        tags.className = 'notif-item-meta';
        tags.textContent = [t(`main.spStatus_${c.status}`), t(`main.sopLevel_${c.level}`), c.rateCan ? t('main.soRateNow') : ''].filter(Boolean).join(' · ');
        if (c.rateCan) tags.style.fontWeight = '700';
        el.append(meta, desc, tags);
        el.addEventListener('click', () => { window.location.href = supportCaseHref(c.id); });
        list.appendChild(el);
    });
}
const SUPPORT_NOTICE_TAGS = { 'access-request': 'main.noticeSupportAccess', 'access-boss': 'main.noticeSupportAccessBoss', 'person-invite': 'main.noticeSupportInvite', 'person-escalated': 'main.noticeSupportEscalated', 'general-linked': 'main.noticeSupportGeneralLinked', 'general-notify': 'main.noticeSupportGeneralNotify', 'case-resolved': 'main.noticeSupportResolved', 'case-closed': 'main.noticeSupportClosed', 'access-decided': 'main.noticeSupportAccessDecided', 'case-closed-boss': 'main.noticeSupportClosedBoss', 'case-overdue-boss': 'main.noticeSupportOverdueBoss', 'case-reopened': 'main.noticeSupportReopened', 'general-resolved': 'main.noticeSupportGeneralResolved', 'rate-reminder': 'main.noticeSupportRateReminder', 'urgent-arrived': 'main.noticeSupportUrgentArrived', 'urgent-untaken': 'main.noticeSupportUrgentUntaken', 'interrupt-overridden': 'main.noticeSupportInterruptOverridden', 'case-paused': 'main.noticeSupportPaused', 'saas-arrived': 'main.noticeSupportSaasArrived', 'saas-assigned': 'main.noticeSupportSaasAssigned', 'case-arrived': 'main.noticeSupportArrived' };
const SUPPORT_NOTICE_LINKED = ['access-request', 'access-decided', 'case-arrived', 'general-linked', 'case-resolved', 'case-closed', 'case-reopened', 'rate-reminder', 'urgent-arrived', 'urgent-untaken', 'interrupt-overridden', 'case-paused', 'saas-arrived', 'saas-assigned'];
// El texto de cada aviso de Soporte (los mismos textos de la Web)
function supportNoticeText(item) {
    const v = item.variant || '';
    const base = { folio: item.folio || '', summary: item.summary || '', target: item.targetName || '—', by: item.by || item.actorLabel || '—' };
    const lv = (k) => t(`main.sopLevel_${k}`);
    if (v.startsWith('person-')) {
        let text;
        if (v === 'person-escalated') {
            const what = item.fromKind === 'invite' ? (item.reason === 'declined' ? 'main.noticeSupportWhatDeclined' : 'main.noticeSupportWhatNoAccept') : 'main.noticeSupportWhatNoConfirm';
            text = t('main.noticeSupportEscalatedLine', { ...base, who: item.fromName || '—', what: t(what), reason: t(`main.perReason_${item.reason || 'no_response'}`) });
        } else if (v === 'person-invite') text = t('main.noticeSupportInviteLine', base);
        else text = item.auto ? (item.reason === 'auto_escalated' ? t('main.noticeSupportEscalatedAutoLine', { ...base, to: lv(item.toLevel) }) : t('main.noticeSupportUrgentLine', base)) : t('main.noticeSupportNotifyLine', base);
        return `${text}${item.message ? ` — ${item.message}` : ''}`;
    }
    if (v === 'case-resolved') return t(item.generalFolio ? 'main.noticeSupportResolvedGeneralLine' : 'main.noticeSupportResolvedLine', { ...base, generalFolio: item.generalFolio || '' });
    if (v === 'urgent-arrived') return t('main.noticeSupportUrgentArrivedLine', { ...base, level: lv(item.level), priority: t(`main.msPri_${item.priority || 1}`) });
    if (v === 'urgent-untaken') return t('main.noticeSupportUrgentUntakenLine', { ...base, level: lv(item.level) });
    if (v === 'interrupt-overridden') return t('main.noticeSupportInterruptOverriddenLine', { ...base, working: item.workingFolio || '', minutes: item.minutes || 0, wait: item.wait || 0 });
    if (v === 'case-paused') return t('main.noticeSupportPausedLine', base);
    if (v === 'rate-reminder') return t('main.noticeSupportRateReminderLine', base);
    if (v === 'case-closed') return t(item.noresp ? 'main.noticeSupportClosedNoReplyLine' : (item.askRating ? 'main.noticeSupportClosedRateLine' : 'main.noticeSupportClosedLine'), { ...base, until: item.until ? formatNotificationDate(item.until) : '' });
    if (v === 'access-decided') {
        const labelOf = (i) => (i.labelKey ? t(i.labelKey) : (i.code === 'screen' ? t('main.supAcc_screen', { screen: item.screenKey ? t(item.screenKey) : '' }) : t(`main.supAcc_${i.code}`)));
        const skippedText = (item.skipped || []).map((x) => `${labelOf(x)} (${t(`main.supAccWhy_short_${x.why}`)})`).join(', ');
        return t(item.status === 'declined' ? 'main.noticeSupportAccessDeclinedLine' : (item.status === 'partial' ? 'main.noticeSupportAccessPartialLine' : 'main.noticeSupportAccessGrantedLine'), { ...base, items: (item.items || []).map(labelOf).join(', '), skipped: skippedText, reason: item.reason ? ` — ${item.reason}` : '' });
    }
    if (v === 'case-closed-boss') return t(item.noresp ? 'main.noticeSupportClosedBossNoReplyLine' : 'main.noticeSupportClosedBossLine', base);
    if (v === 'case-overdue-boss') return t('main.noticeSupportOverdueBossLine', { ...base, level: lv(item.level), priority: t(`main.msPri_${item.priority || 4}`) });
    if (v === 'case-reopened') return t('main.noticeSupportReopenedLine', { ...base, to: lv(item.to), said: item.said || '' });
    if (v === 'general-resolved') return t('main.noticeSupportGeneralResolvedLine', { ...base, generalFolio: item.generalFolio || '', generalTitle: item.generalTitle || '', count: item.count || 0 });
    if (v === 'general-linked' || v === 'general-notify') return t(v === 'general-linked' ? 'main.noticeSupportGeneralLinkedLine' : 'main.noticeSupportGeneralNotifyLine', { ...base, generalFolio: item.generalFolio || '', generalTitle: item.generalTitle || '', role: item.roleName || '—' });
    if (v === 'saas-arrived') {
        const base4 = { ...base, client: item.client || '—', priority: t(`main.msPri_${item.priority || 4}`) };
        if (item.reopened) return t('main.noticeSupportSaasReopenedLine', { ...base4, said: item.said || '' });
        return item.from ? t('main.noticeSupportSaasArrivedLine', { ...base4, from: lv(item.from), reason: t(`main.mvReason_${item.reason}`) }) : t('main.noticeSupportSaasArrivedDirectLine', base4);
    }
    if (v === 'saas-assigned') return t('main.noticeSupportSaasAssignedLine', { ...base, client: item.client || '—' });
    if (v === 'case-arrived') return t(item.direction === 'up' ? 'main.noticeSupportArrivedUp' : 'main.noticeSupportArrivedDown', { ...base, from: lv(item.from), to: lv(item.to), reason: t(`main.mvReason_${item.reason}`) });
    const items = (item.items || []).map((i) => (i.labelKey ? t(i.labelKey) : (i.code === 'screen' ? t('main.supAcc_screen', { screen: item.screenKey ? t(item.screenKey) : '' }) : t(`main.supAcc_${i.code}`)))).join(', ');
    return `${t('main.noticeSupportAccessLine', { by: item.actorLabel || '—', target: item.targetName || '—', folio: item.folio || '', screen: item.screenKey ? t(item.screenKey) : '', items })}${item.note ? ` — ${item.note}` : ''}`;
}
function renderNotifSupportNotice(item) {
    const v = item.variant || '';
    const el = document.createElement('div');
    el.className = 'notif-item';
    const tag = document.createElement('div');
    tag.className = 'notif-item-desc';
    tag.style.fontWeight = '700';
    tag.textContent = t(SUPPORT_NOTICE_TAGS[v] || (item.auto ? (item.reason === 'auto_escalated' ? 'main.noticeSupportEscalatedAuto' : 'main.noticeSupportUrgent') : 'main.noticeSupportNotify'));
    const meta = document.createElement('div');
    meta.className = 'notif-item-meta';
    meta.textContent = `${t('menu.opTiCasosSoporte')} · ${formatNotificationDate(item.createdAt)}`;
    const desc = document.createElement('div');
    desc.className = 'notif-item-desc';
    desc.textContent = supportNoticeText(item);
    el.append(tag, meta, desc);
    const actions = document.createElement('div');
    actions.className = 'notif-item-actions';
    if (v.startsWith('person-')) {
        // invitación (aceptar o no) o aviso (confirmar que se enteró): se responde desde aquí
        const showDone = (status) => {
            actions.textContent = '';
            const done = document.createElement('span');
            done.className = 'notif-item-meta';
            done.textContent = t(`main.noticePersonStatus_${status}`);
            actions.appendChild(done);
            if (status === 'accepted' && item.caseId) actions.appendChild(noticeButton(t('main.noticeSupportOpen'), false, () => { window.location.href = supportCaseHref(item.caseId); }));
        };
        const respond = async (action, reason) => {
            actions.querySelectorAll('button').forEach((b) => { b.disabled = true; });
            try {
                const res = await fetch(apiUrl(`/api/business/support-cases/${encodeURIComponent(item.caseId)}/people/respond`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ action, reason: reason || '' }) });
                const out = await res.json().catch(() => ({}));
                if (!res.ok && out.code !== 'DONE') { showToast(out.message || t('admin.saveError')); actions.querySelectorAll('button').forEach((b) => { b.disabled = false; }); return; }
                showDone(out.status || (action === 'confirm' ? 'confirmed' : (action === 'accept' ? 'accepted' : 'declined')));
                loadNotificationsBadge();
            } catch {
                showToast(t('admin.saveError'));
                actions.querySelectorAll('button').forEach((b) => { b.disabled = false; });
            }
        };
        if (item.pStatus === 'pending') {
            if (v === 'person-invite') {
                const reasonBox = document.createElement('textarea');
                reasonBox.className = 'notif-support-reason';
                reasonBox.rows = 2; reasonBox.maxLength = 300; reasonBox.hidden = true;
                reasonBox.placeholder = t('main.noticeSupportDeclineWhy');
                let declining = false;
                const accept = noticeButton(t('main.noticeSupportAccept'), true, () => respond('accept'));
                const decline = noticeButton(t('main.noticeSupportDecline'), false, () => {
                    if (!declining) { declining = true; reasonBox.hidden = false; accept.hidden = true; decline.textContent = t('main.supAccDeclineConfirm'); reasonBox.focus(); return; }
                    respond('decline', reasonBox.value.trim());
                });
                el.appendChild(reasonBox);
                actions.append(decline, accept);
            } else actions.appendChild(noticeButton(t('main.noticeSupportConfirm'), true, () => respond('confirm')));
            const hint = document.createElement('p');
            hint.className = 'notif-item-meta';
            hint.textContent = t('main.noticeSupportWaitHours', { hours: item.hours || 2 });
            el.append(actions, hint);
        } else if (item.pStatus) { showDone(item.pStatus); el.appendChild(actions); }
        return el;
    }
    // los avisos del Nivel 4 que le llegan al equipo SaaS no tienen caso en la App (su Soporte está en la Web)
    if (SUPPORT_NOTICE_LINKED.includes(v) && item.caseId && !item.saas) {
        actions.appendChild(noticeButton(t('main.noticeSupportView'), false, () => { window.location.href = supportCaseHref(item.caseId); }));
        el.appendChild(actions);
    }
    return el;
}
// La autorización de un acceso que pidió la Mesa de ayuda (kind 'support-access'; solo el administrador de la empresa): dar el acceso o no darlo (con un motivo si se quiere)
const supportAccessItemLabel = (item, i) => (i.labelKey ? t(i.labelKey) : (i.code === 'screen' ? t('main.supAcc_screen', { screen: item.screenLabel || '' }) : t(`main.supAcc_${i.code}`)));
function renderNotifSupportAccess(item) {
    const el = document.createElement('div');
    el.className = 'notif-item';
    const tag = document.createElement('div');
    tag.className = 'notif-item-desc';
    tag.style.fontWeight = '700';
    tag.textContent = t('main.noticeSupportAccess');
    const meta = document.createElement('div');
    meta.className = 'notif-item-meta';
    meta.textContent = `${t('menu.opTiCasosSoporte')} · ${formatNotificationDate(item.createdAt)}`;
    const desc = document.createElement('div');
    desc.className = 'notif-item-desc';
    desc.textContent = `${t('main.noticeSupportAccessLine', { by: item.requestedBy || '—', target: item.targetName || '—', folio: item.folio || '', screen: item.screenLabel || '', items: item.items.map((i) => supportAccessItemLabel(item, i)).join(', ') })}${item.note ? ` — ${item.note}` : ''}`;
    el.append(tag, meta, desc);
    // lo que no se da desde aquí (contrato o asignación) y lo que la persona ya tiene
    item.items.filter((i) => i.done || !i.grantable).forEach((i) => {
        const line = document.createElement('div');
        line.className = 'notif-item-meta';
        line.textContent = `${supportAccessItemLabel(item, i)}: ${i.done ? t('main.supAccAlready') : t(i.code === 'centers' ? 'main.supAccWhy_assignment' : 'main.supAccWhy_contract')}`;
        el.appendChild(line);
    });
    const canGrant = item.items.some((i) => i.grantable && !i.done);
    const reasonBox = document.createElement('textarea');
    reasonBox.className = 'notif-support-reason';
    reasonBox.rows = 2; reasonBox.maxLength = 300; reasonBox.hidden = true;
    reasonBox.placeholder = t('main.supAccReasonLabel');
    const resolve = async (action, buttons) => {
        buttons.forEach((b) => { b.disabled = true; });
        try {
            const res = await fetch(apiUrl(`/api/business/support-access-requests/${item.id}/${action}`), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action === 'decline' ? { reason: reasonBox.value.trim() } : {}) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) {
                showToast(out.code === 'NOTHING' ? t('main.supAccNothing') : (out.message || t('admin.saveError')));
                if (res.status === 409 && out.code !== 'NOTHING') loadNotificationsBadge(); // ya lo resolvió otra persona
                buttons.forEach((b, n) => { b.disabled = n === 1 && !canGrant; });
                return;
            }
            el.remove();
            showToast(t(action === 'grant' ? (out.status === 'partial' ? 'main.supAccGrantedPartial' : 'main.supAccGranted') : 'main.supAccDeclined'));
            loadNotificationsBadge();
        } catch {
            showToast(t('admin.saveError'));
            buttons.forEach((b, n) => { b.disabled = n === 1 && !canGrant; });
        }
    };
    const actions = document.createElement('div');
    actions.className = 'notif-item-actions';
    const openBtn = noticeButton(t('main.noticeSupportView'), false, () => { window.location.href = supportCaseHref(item.caseId); });
    let declining = false;
    const grantBtn = noticeButton(t('main.supAccGrant'), true, () => resolve('grant', [declineBtn, grantBtn]));
    grantBtn.disabled = !canGrant;
    const declineBtn = noticeButton(t('main.supAccDecline'), false, () => {
        if (!declining) { declining = true; reasonBox.hidden = false; grantBtn.hidden = true; declineBtn.textContent = t('main.supAccDeclineConfirm'); reasonBox.focus(); return; }
        resolve('decline', [declineBtn, grantBtn]);
    });
    actions.append(openBtn, declineBtn, grantBtn);
    el.append(reasonBox, actions);
    return el;
}

function renderNotifTab(sheet, tabKey) {
    sheet.querySelectorAll('.notif-tab').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tabKey));
    sheet.querySelector('.notif-active-label').textContent = t(`main.notificationsTab_${tabKey}`);
    const list = sheet.querySelector('.notif-list');
    list.innerHTML = '';
    if (tabKey === 'soporte') { renderNotifSupportTab(list); return; }
    const items = notificationsData[tabKey] || [];
    if (!items.length) {
        const empty = document.createElement('p');
        empty.className = 'notif-empty';
        empty.textContent = t('main.notificationsEmpty');
        list.appendChild(empty);
    } else {
        items.forEach((item) => {
            if (item.kind === 'catalog-request') list.appendChild(renderNotifCatalogRequestItem(item, tabKey === 'avisos'));
            else if (item.kind === 'team-activity') list.appendChild(renderNotifTeamItem(item));
            else if (item.kind === 'support') list.appendChild(renderNotifSupportNotice(item));
            else if (item.kind === 'support-access') list.appendChild(renderNotifSupportAccess(item));
            else if (item.kind === 'legal-notice') list.appendChild(renderNotifLegalItem(item));
            else if (item.kind && !item.table_key) list.appendChild(renderNotifGenericItem(item)); // un aviso o una autorización que la App todavía no sabe dibujar: una fila sencilla en vez de «undefined»
            else if (tabKey === 'alertas') list.appendChild(renderNotifAlertItem(item));
            else if (tabKey === 'avisos') list.appendChild(renderNotifRequestItem(item, true));
            else if (tabKey === 'pendientes') list.appendChild(renderNotifPendienteItem(item));
            else list.appendChild(renderNotifRequestItem(item, false));
        });
    }
    if (tabKey === 'alertas' && items.some((a) => !a.seen_at)) {
        fetch(apiUrl('/api/business/notifications/alertas/mark-seen'), { method: 'POST', credentials: 'include' }).catch(() => {});
    }
    if (tabKey === 'avisos' && items.some((a) => !a.seen_at)) {
        fetch(apiUrl('/api/business/notifications/avisos/mark-seen'), { method: 'POST', credentials: 'include' }).catch(() => {});
    }
}

async function loadNotificationsBadge() {
    const pendientes = await window.SgnOfflineSync.listOfflineQueue().catch(() => []);
    try {
        const res = await fetch(apiUrl('/api/business/notifications'), { credentials: 'include' });
        if (res.ok) notificationsData = await res.json();
    } catch {
        // Server-side categories just stay at whatever they already showed.
    }
    notificationsData.pendientes = pendientes;
    await loadSupportTab();
    const unseenAlertas = (notificationsData.alertas || []).filter((a) => !a.seen_at).length;
    const unseenAvisos = (notificationsData.avisos || []).filter((a) => !a.seen_at).length;
    const total = unseenAlertas + unseenAvisos + (notificationsData.autorizar || []).length + pendientes.length + supportTabPending;
    notificationsBadgeEl.hidden = total <= 0;
    notificationsBadgeEl.textContent = total > 99 ? '99+' : String(total);
    if (window.SgnWidget) window.SgnWidget.avisos(total); // la campana del widget: el mismo número
}
document.addEventListener('sgn:offline-queue-changed', loadNotificationsBadge);

// Widget de «Mi checador» (solo en el APK): si se llegó tocándolo, pasa a esa pantalla; si no, le deja el turno de hoy
if (window.SgnWidget) {
    window.SgnWidget.home();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') window.SgnWidget.refresh(); });
}

function openNotificationsSheet() {
    const scrim = document.createElement('div');
    scrim.className = 'home-select-scrim';
    const sheet = document.createElement('div');
    sheet.className = 'notif-sheet';
    sheet.innerHTML = `
        <div class="home-select-sheet-handle"></div>
        <div class="notif-title">${t('main.notificationsTitle')}</div>
        <div class="notif-tabs">
            ${visibleNotificationTabs().map((tabKey) => `
                <button type="button" class="notif-tab" data-tab="${tabKey}">
                    <i class="bx ${NOTIFICATION_TAB_ICONS[tabKey]}" aria-hidden="true"></i>
                    <span class="notif-tab-count">${tabKey === 'soporte' ? supportTabPending : (notificationsData[tabKey] || []).length}</span>
                </button>
            `).join('')}
        </div>
        <div class="notif-active-label"></div>
        <div class="notif-list"></div>
        <button type="button" class="notif-push-btn" data-help-key="pushOpen"><i class="bx bx-mobile-vibration" aria-hidden="true"></i> <span>${t('main.pushOpen')}</span></button>
    `;
    // Avisos al celular (Conecta, etapa 3): la misma ventana que el pie de la campana de la web (PushSettings.js, se carga la primera vez)
    sheet.querySelector('.notif-push-btn').addEventListener('click', () => {
        scrim.remove();
        new Promise((resolve, reject) => {
            if (window.PushSettings) { resolve(); return; }
            const el = document.createElement('script');
            el.src = 'PushSettings.js';
            el.onload = resolve;
            el.onerror = reject;
            document.head.appendChild(el);
        }).then(() => window.PushSettings.open({ t: (key, params) => t(key, params) })).catch(() => {});
    });
    sheet.querySelectorAll('.notif-tab').forEach((btn) => {
        btn.addEventListener('click', () => renderNotifTab(sheet, btn.dataset.tab));
    });
    scrim.addEventListener('click', (event) => { if (event.target === scrim) scrim.remove(); });
    scrim.appendChild(sheet);
    document.body.appendChild(scrim);
    renderNotifTab(sheet, 'alertas');
}

document.getElementById('home-menu-notifications').addEventListener('click', async () => {
    closeHamburgerMenu();
    await loadNotificationsBadge();
    openNotificationsSheet();
});

document.getElementById('home-menu-support').addEventListener('click', () => {
    closeHamburgerMenu();
    window.location.href = 'AppSoporte.html';
});
document.getElementById('home-menu-work-plans').addEventListener('click', () => {
    closeHamburgerMenu();
    window.location.href = 'AppPlanesTrabajo.html';
});
document.getElementById('home-menu-team-work').addEventListener('click', () => {
    closeHamburgerMenu();
    window.location.href = 'AppEquipoTrabajo.html';
});

// --- Mensajes (full-screen, honest empty state — no message backend yet) --
const messagesScreen = document.getElementById('home-messages-screen');
document.getElementById('home-messages-back').addEventListener('click', () => { messagesScreen.hidden = true; });
document.getElementById('home-menu-messages').addEventListener('click', () => {
    closeHamburgerMenu();
    messagesScreen.hidden = false;
});

// --- Chatbot (full-screen UI shell — same scope as Dashboard.js's own
// desktop panel: a greeting plus one canned reply per message, no real AI
// backend wired up yet) ----------------------------------------------------
const chatbotScreen = document.getElementById('home-chatbot-screen');
const chatbotMessagesEl = document.getElementById('home-chatbot-messages');
let chatbotGreeted = false;

function addChatMessage(text, from) {
    const bubble = document.createElement('div');
    bubble.className = `home-chatbot-message home-chatbot-message-${from}`;
    bubble.textContent = text;
    chatbotMessagesEl.appendChild(bubble);
    chatbotMessagesEl.scrollTop = chatbotMessagesEl.scrollHeight;
}

document.getElementById('home-chatbot-back').addEventListener('click', () => { chatbotScreen.hidden = true; });
document.getElementById('home-menu-chatbot').addEventListener('click', () => {
    closeHamburgerMenu();
    chatbotScreen.hidden = false;
    if (!chatbotGreeted) {
        addChatMessage(t('main.chatbotGreeting'), 'bot');
        chatbotGreeted = true;
    }
    document.getElementById('home-chatbot-input').focus();
});
document.getElementById('home-chatbot-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = document.getElementById('home-chatbot-input');
    const text = input.value.trim();
    if (!text) return;
    addChatMessage(text, 'user');
    input.value = '';
    setTimeout(() => addChatMessage(t('main.chatbotCannedReply'), 'bot'), 400);
});

// --- Depto/Área and Centro de Costos pickers -----------------------------
// Real data now, ported from Dashboard.js's own pickers — this page has no
// shared module with Dashboard.js (separate <script>, no sidebar/topbar
// shell), so the catalogs and grant-checking helpers are duplicated here on
// purpose, same "deliberate copy" convention PermissionCostTree.js already
// established for PermissionTree.js.
const DEPARTMENTS = [
    { key: 'finance', labelKey: 'menu.finance', abbrKey: 'sidebar.deptAbbr.finance', icon: 'bx-dollar-circle' },
    { key: 'accounting', labelKey: 'menu.accounting', abbrKey: 'sidebar.deptAbbr.accounting', icon: 'bx-calculator' },
    { key: 'human-resources', labelKey: 'menu.humanResources', abbrKey: 'sidebar.deptAbbr.humanResources', icon: 'bx-id-card' },
    { key: 'marketing', labelKey: 'menu.marketing', abbrKey: 'sidebar.deptAbbr.marketing', icon: 'bx-broadcast' },
    { key: 'commercial', labelKey: 'menu.commercial', abbrKey: 'sidebar.deptAbbr.commercial', icon: 'bx-store-alt' },
    { key: 'purchasing', labelKey: 'menu.purchasing', abbrKey: 'sidebar.deptAbbr.purchasing', icon: 'bx-cart-alt' },
    { key: 'supply-chain', labelKey: 'menu.supplyChain', abbrKey: 'sidebar.deptAbbr.supplyChain', icon: 'bx-package' },
    { key: 'management-control', labelKey: 'menu.managementControl', abbrKey: 'sidebar.deptAbbr.managementControl', icon: 'bx-line-chart' },
    { key: 'general-management', labelKey: 'menu.generalManagement', abbrKey: 'sidebar.deptAbbr.generalManagement', icon: 'bx-crown' },
    { key: 'steering-committee', labelKey: 'menu.steeringCommittee', abbrKey: 'sidebar.deptAbbr.steeringCommittee', icon: 'bx-group' },
    { key: 'certifications', labelKey: 'menu.certifications', abbrKey: 'sidebar.deptAbbr.certifications', icon: 'bx-certification' },
    { key: 'information-technology', labelKey: 'menu.informationTechnology', abbrKey: 'sidebar.deptAbbr.informationTechnology', icon: 'bx-chip' },
];
const GENERIC_AREAS = [
    { key: 'area-1', labelKey: 'menu.area.generic', labelParams: { n: 1 }, icon: 'bx-folder' },
    { key: 'area-2', labelKey: 'menu.area.generic', labelParams: { n: 2 }, icon: 'bx-folder' },
    { key: 'area-3', labelKey: 'menu.area.generic', labelParams: { n: 3 }, icon: 'bx-folder' },
];
const AREAS_BY_DEPARTMENT = {
    'supply-chain': [
        { key: 'sc-area-raw-material', labelKey: 'menu.area.rawMaterial', icon: 'bx-cube' },
        { key: 'sc-area-production', labelKey: 'menu.area.production', icon: 'bx-cog' },
        { key: 'sc-area-transport-1', labelKey: 'menu.area.transportVolume', icon: 'bx-car' },
        { key: 'sc-area-distribution-center', labelKey: 'menu.area.distributionCenter', icon: 'bx-building' },
        { key: 'sc-area-transport-2', labelKey: 'menu.area.transportLastMile', icon: 'bx-car' },
        { key: 'sc-area-point-of-sale', labelKey: 'menu.area.pointOfSale', icon: 'bx-store' },
        { key: 'sc-area-delivery', labelKey: 'menu.area.delivery', icon: 'bx-send' },
        { key: 'sc-area-end-customer', labelKey: 'menu.area.endCustomer', icon: 'bx-user' },
        { key: 'sc-area-customer-complaints', labelKey: 'menu.area.customerComplaints', icon: 'bx-error-circle' },
    ],
    finance: GENERIC_AREAS,
    accounting: GENERIC_AREAS,
    'human-resources': [
        { key: 'hr-area-recruitment', labelKey: 'menu.area.recruitment', icon: 'bx-user-plus' },
        { key: 'hr-area-personnel-admin', labelKey: 'menu.area.personnelAdmin', icon: 'bx-id-card' },
        { key: 'hr-area-training-development', labelKey: 'menu.area.trainingDevelopment', icon: 'bx-book-open' },
        { key: 'hr-area-compensation-benefits', labelKey: 'menu.area.compensationBenefits', icon: 'bx-money' },
        { key: 'hr-area-organizational-development', labelKey: 'menu.area.organizationalDevelopment', icon: 'bx-sitemap' },
        { key: 'hr-area-occupational-health-safety', labelKey: 'menu.area.occupationalHealthSafety', icon: 'bx-plus-medical' },
        { key: 'hr-area-hris', labelKey: 'menu.area.hris', icon: 'bx-server' },
        { key: 'hr-area-hr-analytics', labelKey: 'menu.area.hrAnalytics', icon: 'bx-line-chart' },
    ],
    marketing: GENERIC_AREAS,
    commercial: GENERIC_AREAS,
    purchasing: GENERIC_AREAS,
    'management-control': GENERIC_AREAS,
    'general-management': GENERIC_AREAS,
    'steering-committee': GENERIC_AREAS,
    certifications: [
        { key: 'cert-area-iso-9001', labelKey: 'menu.area.iso9001', abbrKey: 'menu.area.iso9001Abbr', icon: 'bx-badge-check' },
    ],
    'information-technology': [
        { key: 'it-area-operations', labelKey: 'menu.area.itOperations', icon: 'bx-chip' },
        { key: 'it-area-company-config', labelKey: 'menu.area.itCompanyConfig', icon: 'bx-cog' },
        { key: 'it-area-implementation', labelKey: 'menu.area.itImplementation', icon: 'bx-rocket' },
    ],
};
// home-tab-* button ids -> the areaCategories entry (data/menu.json) each
// one represents — Inicio/Panel/Tablero aren't in this map on purpose,
// they're the always-shown "generalItems" trio, not área-scoped categories.
const HOME_TAB_CATEGORY_IDS = {
    'home-tab-catalogos': 'cat-catalogos',
    'home-tab-operaciones': 'cat-operaciones',
    'home-tab-administracion': 'cat-admin',
    'home-tab-gestion': 'cat-gestion',
    'home-tab-reportes': 'cat-reportes',
    'home-tab-material-apoyo': 'cat-material-apoyo',
};

let menuData = null;
let effectiveGrants = [];
// Estatus visibility gate -- mirrors Dashboard.js's own
// resolveMasterNodeStatus/isEstatusVisible (see there for the full
// rationale): masterStatusOverrides is the small "what's currently NOT
// habilitado anywhere in Árbol de Permisos Maestro" list, visibleStatuses
// is THIS account's own allowlist (just ['habilitado'] for any real user;
// all 4 for a Usuario de Pruebas). Both come down with business-profile
// (see applyDeptAreaCcData/initDeptAreaCc).
let masterStatusOverrides = [];
let visibleStatuses = ['habilitado'];
let isClientAdmin = false;
let contractedModuleKeys = [];
let availableDepartments = DEPARTMENTS;
let selectedDepartment = localStorage.getItem('department') || null;
let selectedArea = localStorage.getItem('area') || null;
let sidebarCostCenters = [];

// Every piece of this screen's own data (grants, branding, departments,
// cost centers, tiles) comes from a handful of fetches that only ever run
// once, on page load -- with no offline fallback, losing signal mid-load
// left DIFFERENT parts of the screen in DIFFERENT wrong states: tiles and
// the department picker went empty (nothing to show), while the hamburger
// menu items -- hidden only by JS that never got a chance to run --
// stayed at their un-gated markup default and showed EVERYTHING instead.
// Neither is what a user who was already using the app normally, then
// lost signal, actually wants: they want what they had a moment ago.
// This is a plain read-modify-write cache of exactly the fields each load
// function already computes for itself; each one saves into it on success
// and reads back out of it when its own fetch fails to reach the network
// (a real, reachable error response is never treated as "restore the
// cache" -- only a genuine network failure is).
const APP_DATA_CACHE_KEY = 'sgnAppDataCache';
function saveAppDataCache(patch) {
    let cache = {};
    try { cache = JSON.parse(localStorage.getItem(APP_DATA_CACHE_KEY) || '{}') || {}; } catch { cache = {}; }
    Object.assign(cache, patch);
    try { localStorage.setItem(APP_DATA_CACHE_KEY, JSON.stringify(cache)); } catch { /* storage full/unavailable -- next online load just saves again */ }
}
function loadAppDataCache() {
    try { return JSON.parse(localStorage.getItem(APP_DATA_CACHE_KEY) || '{}') || {}; } catch { return {}; }
}
// From GET /api/business/app-screens — the client's assigned App template
// (Nuestras APPs' own screen catalog, sector-wide). Only used to build the
// "Accesos rápidos" tiles below; NOT what decides whether the category
// screen picker can open a given pantalla (see isPantallaAppVisible).
let grantedAppScreens = [];

// A pantalla only ever gets a real, tappable App experience once someone
// has actually gone in and turned on "Visión APP" for it — PermissionTree.js's
// own paired checkbox, saved as an ordinary grant whose submenuId happens to
// end in '#app' (see GRANT_APP_SUFFIX there and in db.js). Being reachable on
// Sistema Web is a completely separate thing: the category screen picker
// (renderCategoryScreens) must check THIS exact grant, never a plain Web
// grant and never the Nuestras APPs catalog (that only gates whether the
// checkbox itself can be turned on — once it has been, this is the signal
// that actually matters), or a screen nobody has designed for the App yet
// would silently open the desktop page instead of honestly saying
// "Próximamente". No broadening fallback on purpose (unlike hasScreenGrant):
// checking the App box at a higher level (item/section) writes this exact
// suffixed key onto every leaf underneath at save time (see
// PermissionTree.js's computeAppToggle), so an exact match is always enough
// — reusing hasScreenGrant's "whole item granted" fallback here would wrongly
// treat plain broad Web access as App-visibility too.
function hasAppVisionGrant(sectionId, itemId, submenuId) {
    if (isUnrestrictedClientAdmin()) return true;
    return effectiveGrants.some((g) => g.sectionId === sectionId && g.itemId === itemId && g.submenuId === `${submenuId}#app`);
}
function isPantallaAppVisible(pantalla, catId) {
    if (!selectedDepartment || !selectedArea) return false;
    return hasAppVisionGrant(selectedDepartment, selectedArea, `${catId}/${pantalla.id}`);
}

function getStoredCostCenterSelection() {
    const raw = localStorage.getItem('costCenterSelection');
    if (!raw || raw === 'all') return 'all';
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return new Set(parsed);
    } catch { /* fall through to default */ }
    return 'all';
}
let selectedCostCenterIds = getStoredCostCenterSelection();
function persistCostCenterSelection() {
    localStorage.setItem(
        'costCenterSelection',
        selectedCostCenterIds === 'all' ? 'all' : JSON.stringify(Array.from(selectedCostCenterIds))
    );
}
function isCostCenterSelected(id) {
    return selectedCostCenterIds === 'all' || selectedCostCenterIds.has(id);
}

// Same 3-tier "pantalla habilitada" fallback as PermissionTree.js's own
// isGranted()/Dashboard.js's hasScreenGrant — exact leaf, or broadened to
// the whole item, or to the whole section.
function isUnrestrictedClientAdmin() {
    return isClientAdmin && effectiveGrants.length === 0;
}

// --- Lo que se le asignó al administrador del cliente (el contrato: plan + adicionales) -----------------------------------------------------------
// Lo mismo que Dashboard.js (adminContractGrants / adminMainCovers / grantsCoverScreen): el administrador, que no tiene permisos propios, ve lo que su contrato le asigna y no todo. Lo manda
// GET /api/me/business-profile (contractGrants, solo para él). Vacío = el cliente no tiene nada asignado en el árbol (los armados antes del árbol): ahí todo queda como siempre.
// En General, solo cuenta lo asignado si el contrato trae ALGO de General; los centros de costos no se miden. «Administración del Negocio» también se mide (Daniel, 2026-11-19).
let contractGrantsList = [];
function adminContractGrants() {
    if (!isUnrestrictedClientAdmin()) return null;
    return contractGrantsList.length ? contractGrantsList : null;
}
function adminMainCovers(itemId, submenuId) {
    const contract = adminContractGrants();
    const main = contract ? contract.filter((g) => g.sectionId === 'main') : [];
    if (!main.length) return true;
    if (itemId === 'cc-list') return true;
    return main.some((g) => !g.itemId || (g.itemId === itemId && (!submenuId || !g.submenuId || g.submenuId === submenuId || String(g.submenuId).startsWith(`${submenuId}/`))));
}
// Salir, Departamento, Área y C. Costos se guardan cada uno con su propia llave aunque se vean dentro de «Configuración botones»: ese renglón sale si el administrador tiene asignado alguno de ellos (con su módulo contratado) o Tamaño del Sistema.
const ADMIN_BUTTON_CONFIG_IDS = ['btn-salir', 'btn-departamento', 'btn-area', 'btn-cc'];
// Vale para CUALQUIER cuenta (marcar «Configuración botones» en el árbol guarda esas cuatro llaves; antes solo el administrador del cliente veía el renglón).
function adminButtonConfigHasShortcut() {
    return ADMIN_BUTTON_CONFIG_IDS.some((id) => hasMainButtonPermission(id) && (id === 'btn-salir' || contractedModuleKeys.includes(id))) || hasSettingsSubPermission('btn-tamano-sistema');
}
function grantsCoverScreen(grants, sectionId, itemId, submenuId) {
    return grants.some((g) => (
        (g.sectionId === sectionId && g.itemId === itemId && g.submenuId === submenuId)
        || (g.sectionId === sectionId && g.itemId === itemId && g.submenuId && g.submenuId.startsWith(`${submenuId}/`))
        || (g.sectionId === sectionId && g.itemId === itemId && !g.submenuId)
        || (g.sectionId === sectionId && !g.itemId && !g.submenuId)
    ));
}

// Estatus visibility gate -- see masterStatusOverrides/visibleStatuses'
// own comment above. Applies regardless of isUnrestrictedClientAdmin: that
// bypass only answers "does this account have an explicit grant", a
// separate question from "has GEIPSA even released this yet", so a
// screen under construction stays invisible to the client's own
// unrestricted admin too, same as any other real user.
function masterTreeNodeKey(sectionId, itemId, submenuId) {
    return `${sectionId}::${itemId || ''}::${submenuId || ''}`;
}
function resolveMasterNodeStatus(sectionId, itemId, submenuId) {
    if (!masterStatusOverrides.length) return 'habilitado';
    const overrideMap = new Map(masterStatusOverrides.map((r) => [masterTreeNodeKey(r.sectionId, r.itemId, r.submenuId), r.status]));
    const deptStatus = overrideMap.get(masterTreeNodeKey(sectionId, null, null));
    if (deptStatus) return deptStatus;
    if (itemId) {
        const itemStatus = overrideMap.get(masterTreeNodeKey(sectionId, itemId, null));
        if (itemStatus) return itemStatus;
    }
    if (submenuId) {
        const parts = String(submenuId).split('/');
        for (let i = 1; i <= parts.length; i += 1) {
            const partial = overrideMap.get(masterTreeNodeKey(sectionId, itemId, parts.slice(0, i).join('/')));
            if (partial) return partial;
        }
    }
    return 'habilitado';
}
function isEstatusVisible(sectionId, itemId, submenuId) {
    return visibleStatuses.includes(resolveMasterNodeStatus(sectionId, itemId, submenuId));
}

// availableDepartments already narrows to what THIS user has any grant in
// (see initDeptAreaCc) -- the Área list under a picked department needs the
// exact same narrowing (an área is itemId under that department's own
// sectionId), which nothing here ever did. Same gap exists in Dashboard.js's
// own renderAreaPickerOptions (checked -- never filtered either), so this
// isn't "App fell behind Web" like the other navigation fixes, just a gap
// nobody had closed on either side yet.
function availableAreasForDepartment(deptKey) {
    const areas = (deptKey && AREAS_BY_DEPARTMENT[deptKey]) || [];
    const visible = areas.filter((a) => isEstatusVisible(deptKey, a.key, null));
    if (isUnrestrictedClientAdmin()) {
        // el administrador solo ve las áreas donde se le asignó algo (o todo el departamento)
        const contract = adminContractGrants();
        if (!contract) return visible;
        return visible.filter((a) => contract.some((g) => g.sectionId === deptKey && (!g.itemId || g.itemId === a.key)));
    }
    return visible.filter((a) => effectiveGrants.some((g) => g.sectionId === deptKey && g.itemId === a.key));
}
function hasScreenGrant(sectionId, itemId, submenuId) {
    if (!isEstatusVisible(sectionId, itemId, submenuId)) return false;
    if (isUnrestrictedClientAdmin()) {
        const contract = adminContractGrants();
        if (!contract) return true;
        if (sectionId === 'main') return adminMainCovers(itemId, submenuId);
        return grantsCoverScreen(contract, sectionId, itemId, submenuId);
    }
    return effectiveGrants.some((g) => (
        (g.sectionId === sectionId && g.itemId === itemId && g.submenuId === submenuId)
        || (g.sectionId === sectionId && g.itemId === itemId && !g.submenuId)
        || (g.sectionId === sectionId && !g.itemId && !g.submenuId)
    ));
}
function hasCostCenterPermission(ccId) {
    if (isUnrestrictedClientAdmin()) return true;
    return effectiveGrants.some((g) => g.sectionId === 'main' && g.itemId === 'cc-list' && g.submenuId === `cc-${ccId}`);
}

function closeAllPickerDropdowns() {
    deptAreaDropdown.hidden = true;
    deptAreaBtn.setAttribute('aria-expanded', 'false');
    ccDropdown.hidden = true;
    ccBtn.setAttribute('aria-expanded', 'false');
    closeHamburgerMenu();
}
document.addEventListener('click', closeAllPickerDropdowns);

const deptAreaBtn = document.getElementById('home-dept-area-btn');
const deptAreaDropdown = document.getElementById('home-dept-area-dropdown');

function updateDeptAreaLabel() {
    const dept = availableDepartments.find((d) => d.key === selectedDepartment);
    const area = availableAreasForDepartment(selectedDepartment).find((a) => a.key === selectedArea);
    const parts = [
        dept ? t(dept.abbrKey || dept.labelKey) : null,
        area ? t(area.labelKey, area.labelParams || {}) : null,
    ].filter(Boolean);
    deptAreaBtn.setAttribute('aria-label', parts.length ? parts.join(' · ') : t('home.deptAreaButton'));
}

// Nothing meaningful to choose (at most one department AND at most one
// área under it) -- hide the whole picker, same "single option = auto-pick,
// no picker shown at all" rule Dashboard.js's own dept-picker-disabled/
// cc-picker-disabled already apply on Web. Re-run every time this dropdown
// itself is rebuilt (department changed -> área count may have too).
function updateDeptAreaButtonVisibility() {
    const areaCount = availableAreasForDepartment(selectedDepartment).length;
    deptAreaBtn.hidden = availableDepartments.length <= 1 && areaCount <= 1;
}

function renderDeptAreaDropdown() {
    updateDeptAreaButtonVisibility();
    updateHeaderOverflowLayout();
    deptAreaDropdown.innerHTML = '';
    if (!availableDepartments.length) {
        const empty = document.createElement('div');
        empty.className = 'home-picker-empty';
        empty.textContent = t('home.deptAreaNone');
        deptAreaDropdown.appendChild(empty);
        return;
    }
    const deptLabel = document.createElement('div');
    deptLabel.className = 'home-picker-section-label';
    deptLabel.textContent = t('sidebar.department');
    deptAreaDropdown.appendChild(deptLabel);
    availableDepartments.forEach((dept) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `home-picker-option${dept.key === selectedDepartment ? ' active' : ''}`;
        btn.innerHTML = `<i class="bx ${dept.icon}" aria-hidden="true"></i><span>${t(dept.labelKey)}</span>`;
        btn.addEventListener('click', (event) => {
            event.stopPropagation();
            selectedDepartment = selectedDepartment === dept.key ? null : dept.key;
            localStorage.setItem('department', selectedDepartment || '');
            // A different department has a different área list, so
            // whatever área was picked before this switch no longer applies.
            selectedArea = null;
            localStorage.setItem('area', '');
            renderDeptAreaDropdown();
            updateDeptAreaLabel();
            updateTabBarVisibility();
        });
        deptAreaDropdown.appendChild(btn);
    });

    const areas = availableAreasForDepartment(selectedDepartment);
    if (!areas.length) return;
    deptAreaDropdown.appendChild(Object.assign(document.createElement('div'), { className: 'home-picker-divider' }));
    const areaLabel = document.createElement('div');
    areaLabel.className = 'home-picker-section-label';
    areaLabel.textContent = t('sidebar.area');
    deptAreaDropdown.appendChild(areaLabel);
    areas.forEach((area) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `home-picker-option${area.key === selectedArea ? ' active' : ''}`;
        btn.innerHTML = `<i class="bx ${area.icon}" aria-hidden="true"></i><span>${t(area.labelKey, area.labelParams || {})}</span>`;
        btn.addEventListener('click', (event) => {
            event.stopPropagation();
            selectedArea = selectedArea === area.key ? null : area.key;
            localStorage.setItem('area', selectedArea || '');
            renderDeptAreaDropdown();
            updateDeptAreaLabel();
            updateTabBarVisibility();
            closeAllPickerDropdowns();
        });
        deptAreaDropdown.appendChild(btn);
    });
}

deptAreaBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const willOpen = deptAreaDropdown.hidden;
    closeAllPickerDropdowns();
    if (willOpen) {
        deptAreaDropdown.hidden = false;
        deptAreaBtn.setAttribute('aria-expanded', 'true');
    }
});

const ccBtn = document.getElementById('home-cost-centers-btn');
const ccDropdown = document.getElementById('home-cc-dropdown');
const ccLabel = document.getElementById('home-cost-centers-label');

function updateCcLabel() {
    if (!sidebarCostCenters.length) { ccLabel.textContent = t('home.costCentersButton'); return; }
    const selected = sidebarCostCenters.filter((cc) => isCostCenterSelected(cc.id));
    if (selected.length === 0) ccLabel.textContent = t('sidebar.costCentersNone');
    else if (selected.length === sidebarCostCenters.length) ccLabel.textContent = t('sidebar.costCentersAllCount', { count: sidebarCostCenters.length });
    else if (selected.length === 1) ccLabel.textContent = selected[0].code;
    else ccLabel.textContent = t('sidebar.costCentersSelectedCount', { count: selected.length });
}

function renderCcDropdown() {
    // Same "nothing to choose, hide the picker" rule as Departamento/Área
    // above -- matches Dashboard.js's own cc-picker-disabled on Web. Unlike
    // Departamento/Área, Centro de Costos can have MORE THAN ONE selected at
    // once (or "Todos"), so the threshold is still just "more than one
    // available to pick from", same as everywhere else.
    ccBtn.hidden = sidebarCostCenters.length <= 1;
    updateHeaderOverflowLayout();
    ccDropdown.innerHTML = '';
    if (!sidebarCostCenters.length) {
        const empty = document.createElement('div');
        empty.className = 'home-picker-empty';
        empty.textContent = t('sidebar.costCentersNone');
        ccDropdown.appendChild(empty);
        return;
    }
    const allLabel = document.createElement('label');
    allLabel.className = 'home-picker-option';
    const allCheckbox = document.createElement('input');
    allCheckbox.type = 'checkbox';
    allCheckbox.checked = sidebarCostCenters.every((cc) => isCostCenterSelected(cc.id));
    allCheckbox.addEventListener('change', () => {
        selectedCostCenterIds = allCheckbox.checked ? new Set(sidebarCostCenters.map((cc) => cc.id)) : new Set();
        persistCostCenterSelection();
        renderCcDropdown();
        updateCcLabel();
    });
    allLabel.append(allCheckbox, Object.assign(document.createElement('span'), { textContent: t('sidebar.costCentersAll') }));
    ccDropdown.appendChild(allLabel);
    ccDropdown.appendChild(Object.assign(document.createElement('div'), { className: 'home-picker-divider' }));
    sidebarCostCenters.forEach((cc) => {
        const label = document.createElement('label');
        label.className = 'home-picker-option';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = isCostCenterSelected(cc.id);
        checkbox.addEventListener('change', () => {
            if (selectedCostCenterIds === 'all') selectedCostCenterIds = new Set(sidebarCostCenters.map((c) => c.id));
            if (checkbox.checked) selectedCostCenterIds.add(cc.id);
            else selectedCostCenterIds.delete(cc.id);
            persistCostCenterSelection();
            updateCcLabel();
            allCheckbox.checked = sidebarCostCenters.every((c) => isCostCenterSelected(c.id));
        });
        label.append(checkbox, Object.assign(document.createElement('span'), { textContent: `${cc.code} - ${cc.name}` }));
        ccDropdown.appendChild(label);
    });
}

ccBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const willOpen = ccDropdown.hidden;
    closeAllPickerDropdowns();
    if (willOpen) {
        ccDropdown.hidden = false;
        ccBtn.setAttribute('aria-expanded', 'true');
    }
});

// --- Bottom category tabs, filtered to what the selected área actually
// has granted (see effectiveAreaCategories/applyScreenGrantFilter in
// Dashboard.js — same "drop a category with zero grant-covered pantallas"
// rule, just producing hidden tabs here instead of a pruned sidebar tree).
function effectiveAreaCategories() {
    const base = menuData?.areaCategories || [];
    const overrides = (menuData?.areaOverrides || {})[`${selectedDepartment}/${selectedArea}`];
    // un apartado hideWhenEmpty (Cargas Manuales) solo sale donde el área le tiene pantallas propias
    const hidden = (cat) => !!cat.hideWhenEmpty && !(cat.submenu && cat.submenu.length);
    if (!overrides) return base.filter((cat) => !hidden(cat));
    return base.map((cat) => (overrides[cat.id] ? { ...cat, submenu: overrides[cat.id] } : cat)).filter((cat) => !hidden(cat));
}
function categoryHasGrantedScreen(cat) {
    if (!selectedDepartment || !selectedArea) return false;
    return (cat.submenu || []).some((pantalla) => (
        pantalla.permissionOnly || hasScreenGrant(selectedDepartment, selectedArea, `${cat.id}/${pantalla.id}`)
    ));
}
// Same grant check as categoryHasGrantedScreen, but returning the actual
// pantallas instead of a yes/no — this is what the category tab itself
// renders once tapped (see renderCategoryScreens).
function grantedScreensForCategory(cat) {
    if (!selectedDepartment || !selectedArea) return [];
    return (cat.submenu || []).filter((pantalla) => (
        pantalla.permissionOnly || hasScreenGrant(selectedDepartment, selectedArea, `${cat.id}/${pantalla.id}`)
    ));
}
// A pantalla with href "#" has no real screen yet (same "Próximamente"
// honesty as every other stub in this app). One with a real href opens the
// App-native page when one is curated (PANTALLA_ID_TO_WEB_SCREEN_KEY ->
// WEB_SCREEN_PAGES), otherwise falls back to its own desktop page directly
// (same cookie session, same pattern as Base de Datos/Negocio Inteligente).
function resolvePantallaDestination(pantalla, catId) {
    // Reachable on Sistema Web is not the same question as "designed for
    // the App yet" — only a pantalla someone has actually turned on Visión
    // APP for gets a real destination here; everything else says
    // "Próximamente" regardless of how built-out it already is on desktop.
    if (!isPantallaAppVisible(pantalla, catId)) return null;
    const webScreenKey = PANTALLA_ID_TO_WEB_SCREEN_KEY[pantalla.id];
    const page = WEB_SCREEN_PAGES[webScreenKey];
    return page?.href || null;
}
function pantallaTileInfo(pantalla) {
    const webScreenKey = PANTALLA_ID_TO_WEB_SCREEN_KEY[pantalla.id];
    return (webScreenKey && WEB_SCREEN_PAGES[webScreenKey]) || null;
}

// --- Category screen picker (Catálogos/Operaciones/Administración/...) ---
// Tapping a bottom-tab category used to just show a "Coming soon" toast —
// this renders the real pantallas menu.json grants this user for the
// selected departamento/área instead, same tile look Accesos rápidos
// already uses (or a compact list, whichever this user last picked). The
// view-mode toggle itself only shows with the btn-vista-pantallas grant.
let categoryViewMode = localStorage.getItem('categoryViewMode') === 'list' ? 'list' : 'grid';
let activeCategoryId = null;
const quickAccessSection = document.getElementById('home-quick-access-section');
const categorySection = document.getElementById('home-category-section');
const categoryTitleEl = document.getElementById('home-category-title');
const categoryTilesEl = document.getElementById('home-category-tiles');
const categoryListEl = document.getElementById('home-category-list');
const categoryEmptyEl = document.getElementById('home-category-empty');
const categoryViewToggle = document.getElementById('home-category-view-toggle');
const categoryViewGridBtn = document.getElementById('home-category-view-grid');
const categoryViewListBtn = document.getElementById('home-category-view-list');

function onCategoryScreenTap(pantalla, catId) {
    if (lockedByImplementation(selectedDepartment, catId, pantalla.id)) {
        showToast(t('main.implLockedToast'));
        return;
    }
    const destination = resolvePantallaDestination(pantalla, catId);
    if (destination) window.location.href = destination;
    else showToast(t('home.screenComingSoon', { label: t(pantalla.labelKey, pantalla.labelParams || {}) }));
}

function buildCategoryTile(pantalla, catId) {
    const locked = lockedByImplementation(selectedDepartment, catId, pantalla.id);
    const soon = !locked && !resolvePantallaDestination(pantalla, catId);
    const info = pantallaTileInfo(pantalla);
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `home-tile${soon || locked ? ' soon' : ''}${locked ? ' locked' : ''}`;
    tile.innerHTML = `
        ${locked ? '<span class="home-tile-soon-tag"><i class="bx bx-lock-alt" aria-hidden="true"></i></span>' : ''}
        ${soon ? `<span class="home-tile-soon-tag">${t('home.categorySoonTag')}</span>` : ''}
        <span class="home-tile-icon"><i class="bx ${(!soon && info?.icon) || pantalla.icon || 'bx-window'}" aria-hidden="true"></i></span>
        <span>${t(pantalla.labelKey, pantalla.labelParams || {})}</span>
    `;
    tile.addEventListener('click', () => onCategoryScreenTap(pantalla, catId));
    return tile;
}
function buildCategoryListRow(pantalla, catId) {
    const locked = lockedByImplementation(selectedDepartment, catId, pantalla.id);
    const soon = !locked && !resolvePantallaDestination(pantalla, catId);
    const info = pantallaTileInfo(pantalla);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `home-category-list-row${soon || locked ? ' soon' : ''}${locked ? ' locked' : ''}`;
    row.innerHTML = `
        <span class="home-category-list-icon"><i class="bx ${(!soon && !locked && info?.icon) || pantalla.icon || 'bx-window'}" aria-hidden="true"></i></span>
        <span class="home-category-list-label">${t(pantalla.labelKey, pantalla.labelParams || {})}</span>
        ${locked ? '<span class="home-category-list-tag"><i class="bx bx-lock-alt" aria-hidden="true"></i></span>' : (soon ? `<span class="home-category-list-tag">${t('home.categorySoonTag')}</span>` : `<span class="home-category-list-chevron"><i class="bx bx-chevron-right" aria-hidden="true"></i></span>`)}
    `;
    row.addEventListener('click', () => onCategoryScreenTap(pantalla, catId));
    return row;
}

function setCategoryViewMode(mode) {
    categoryViewMode = mode;
    localStorage.setItem('categoryViewMode', mode);
    categoryViewGridBtn.classList.toggle('active', mode === 'grid');
    categoryViewListBtn.classList.toggle('active', mode === 'list');
    categoryTilesEl.hidden = mode !== 'grid';
    categoryListEl.hidden = mode !== 'list';
}
function userSetCategoryViewMode(mode) {
    if (appScreenLocked('categoryView')) { showToast(t('main.cbrLockedToast')); return; } // la compañía fijó la vista de las categorías
    setCategoryViewMode(mode);
    recordAppScreenChoice('categoryView', mode);
}
categoryViewGridBtn.addEventListener('click', () => userSetCategoryViewMode('grid'));
categoryViewListBtn.addEventListener('click', () => userSetCategoryViewMode('list'));

function renderCategoryScreens(catId) {
    activeCategoryId = catId;
    const categories = effectiveAreaCategories();
    const cat = categories.find((c) => c.id === catId);
    const screens = cat ? grantedScreensForCategory(cat) : [];
    categoryTitleEl.textContent = cat ? t(cat.labelKey, cat.labelParams || {}) : '';
    categoryViewToggle.hidden = !hasSettingsSubPermission('btn-vista-pantallas');
    categoryTilesEl.innerHTML = '';
    categoryListEl.innerHTML = '';
    if (!screens.length) {
        categoryEmptyEl.hidden = false;
        categoryTilesEl.hidden = true;
        categoryListEl.hidden = true;
        return;
    }
    categoryEmptyEl.hidden = true;
    screens.forEach((pantalla) => {
        categoryTilesEl.appendChild(buildCategoryTile(pantalla, catId));
        categoryListEl.appendChild(buildCategoryListRow(pantalla, catId));
    });
    setCategoryViewMode(categoryViewMode);
}

function showQuickAccessSection() {
    activeCategoryId = null;
    quickAccessSection.hidden = false;
    categorySection.hidden = true;
    document.getElementById('home-header-greeting').hidden = false;
}
function showCategorySection(catId) {
    quickAccessSection.hidden = true;
    categorySection.hidden = false;
    document.getElementById('home-header-greeting').hidden = true;
    renderCategoryScreens(catId);
}
// itemId null for home-tab-inicio: it's the App's own permanent landing tab
// (shows "Accesos rápidos", never a distinct Web page the way Panel/Tablero
// map to Panel.html/Inicio-en.html), and doubles as the fallback below when
// another tab gets hidden out from under the user -- hiding it too would
// risk leaving someone with no tab left to fall back to at all.
const HOME_TAB_ITEM_IDS = { 'home-tab-panel': 'panel', 'home-tab-tablero': 'dashboard' };
function updateTabBarVisibility() {
    const categories = effectiveAreaCategories();
    Object.entries(HOME_TAB_CATEGORY_IDS).forEach(([tabId, catId]) => {
        const tab = document.getElementById(tabId);
        if (!tab) return;
        const cat = categories.find((c) => c.id === catId);
        tab.hidden = !(selectedDepartment && selectedArea && cat && categoryHasGrantedScreen(cat));
    });
    Object.entries(HOME_TAB_ITEM_IDS).forEach(([tabId, itemId]) => {
        const tab = document.getElementById(tabId);
        if (!tab) return;
        tab.hidden = !hasMainButtonPermission(itemId);
    });
    // The active tab may have just been hidden by this same narrowing —
    // fall back to the first tab still visible (usually Inicio, but not
    // necessarily anymore now that it can be hidden too) rather than
    // leaving a hidden tab "active". If a category is still active and
    // still visible, its own content may have just changed underneath it
    // (a different área grants different pantallas) — refresh it in place.
    const activeTab = document.querySelector('.home-tab.active');
    if (activeTab && activeTab.hidden) {
        const firstVisible = Array.from(document.querySelectorAll('.home-tab')).find((tab) => !tab.hidden);
        if (firstVisible) firstVisible.click();
    } else if (activeCategoryId) renderCategoryScreens(activeCategoryId);
}

// Everything past the fetches: narrows departments/cost centers to what
// this account was actually granted, then renders every piece of UI that
// depends on it (the dept/área/cost-center pickers, the tab bar, the
// hamburger menu's own item-level gating, and a re-filter of the home
// tiles now that effectiveGrants is real). Pulled out of initDeptAreaCc so
// the offline path below can run the exact same logic against cached
// values instead of re-deriving a second, easily-drifting copy of it.
function applyDeptAreaCcData(rawMenuData, rawContractedModuleKeys, rawEffectiveGrants, rawCostCenters, rawContractGrants, rawCompanyLock, rawVisibleStatuses, rawMasterStatusOverrides) {
    menuData = rawMenuData;
    companyLock = rawCompanyLock && rawCompanyLock.locked ? rawCompanyLock : null;
    contractedModuleKeys = rawContractedModuleKeys || [];
    effectiveGrants = rawEffectiveGrants || [];
    contractGrantsList = Array.isArray(rawContractGrants) ? rawContractGrants : [];
    visibleStatuses = (rawVisibleStatuses && rawVisibleStatuses.length) ? rawVisibleStatuses : ['habilitado'];
    masterStatusOverrides = rawMasterStatusOverrides || [];
    availableDepartments = DEPARTMENTS.filter((d) => contractedModuleKeys.includes(d.key) && isEstatusVisible(d.key, null, null));
    // Narrow further to departments THIS user actually has any grant in
    // (Puesto de Trabajo defaults + Permisos Adicionales) -- same fix
    // Dashboard.js's own department picker already got; this page had
    // its own separate copy of the logic that was never updated to
    // match, which is why it kept showing every contracted department
    // regardless of what was actually granted. Skipped for an
    // unrestricted client admin (isUnrestrictedClientAdmin -- zero
    // grant rows by design means "sees everything", not "sees nothing").
    if (!isUnrestrictedClientAdmin()) {
        const grantedSectionIds = new Set(effectiveGrants.map((g) => g.sectionId));
        availableDepartments = availableDepartments.filter((d) => grantedSectionIds.has(d.key));
    } else {
        // el administrador solo ve los departamentos donde su contrato le asignó algo
        const contract = adminContractGrants();
        if (contract) availableDepartments = availableDepartments.filter((d) => contract.some((g) => g.sectionId === d.key));
    }
    sidebarCostCenters = (rawCostCenters || []).filter((cc) => hasCostCenterPermission(cc.id));

    // Drop a stored selection that no longer applies (department/área
    // removed from this client's contract, or this user's own grants
    // narrowed since the last visit).
    if (selectedDepartment && !availableDepartments.some((d) => d.key === selectedDepartment)) {
        selectedDepartment = null;
        selectedArea = null;
    }
    if (selectedArea && !availableAreasForDepartment(selectedDepartment).some((a) => a.key === selectedArea)) {
        selectedArea = null;
    }
    // Nothing to actually choose between — auto-pick, same as the
    // desktop pickers do.
    if (availableDepartments.length === 1 && !selectedDepartment) {
        selectedDepartment = availableDepartments[0].key;
        localStorage.setItem('department', selectedDepartment);
    }
    const areasForDept = availableAreasForDepartment(selectedDepartment);
    if (areasForDept.length === 1 && !selectedArea) {
        selectedArea = areasForDept[0].key;
        localStorage.setItem('area', selectedArea);
    }
    if (sidebarCostCenters.length === 1) {
        selectedCostCenterIds = new Set([sidebarCostCenters[0].id]);
        persistCostCenterSelection();
    } else if (selectedCostCenterIds !== 'all') {
        const validIds = new Set(sidebarCostCenters.map((cc) => cc.id));
        selectedCostCenterIds = new Set(Array.from(selectedCostCenterIds).filter((id) => validIds.has(id)));
    }

    renderDeptAreaDropdown();
    updateDeptAreaLabel();
    renderCcDropdown();
    updateCcLabel();
    updateTabBarVisibility();
    syncSettingsMenuVisibility();
    syncTopBarMenuVisibility();
    // effectiveGrants just became real (renderTiles's very first call,
    // back in init(), ran before this resolved and had nothing to
    // filter by yet) -- re-render the home tiles now that they can
    // actually be narrowed down to what this user was granted.
    renderTiles(grantedAppScreens);
}

async function initDeptAreaCc() {
    try {
        const [menuRes, modulesRes, profileRes, ccRes] = await Promise.all([
            fetch('data/menu.json'),
            fetch(apiUrl('/api/business/contracted-modules'), { credentials: 'include' }),
            fetch(apiUrl('/api/me/business-profile'), { credentials: 'include' }),
            fetch(apiUrl('/api/business/cost-centers'), { credentials: 'include' }),
        ]);
        const rawMenuData = menuRes.ok ? await menuRes.json() : null;
        const modules = modulesRes.ok ? await modulesRes.json() : { moduleKeys: [] };
        const profileData = profileRes.ok ? await profileRes.json() : {};
        const rawEffectiveGrants = profileData.profile?.effectiveGrants || [];
        const rawContractGrants = profileData.profile?.contractGrants || [];
        const rawCompanyLock = profileData.profile?.companyLock || null;
        const rawVisibleStatuses = profileData.profile?.visibleStatuses || ['habilitado'];
        const rawMasterStatusOverrides = profileData.profile?.masterStatusOverrides || [];
        const ccData = ccRes.ok ? await ccRes.json() : { costCenters: [] };
        applyDeptAreaCcData(rawMenuData, modules.moduleKeys, rawEffectiveGrants, ccData.costCenters, rawContractGrants, rawCompanyLock, rawVisibleStatuses, rawMasterStatusOverrides);
        saveAppDataCache({
            deptAreaCc: {
                menuData: rawMenuData, contractedModuleKeys: modules.moduleKeys, effectiveGrants: rawEffectiveGrants, costCenters: ccData.costCenters, contractGrants: rawContractGrants, companyLock: rawCompanyLock,
                visibleStatuses: rawVisibleStatuses, masterStatusOverrides: rawMasterStatusOverrides,
            },
        });
    } catch (err) {
        console.error('AppInicio: failed to load department/area/cost-center data:', err);
        // Network never reached the server -- without this, the tab bar,
        // hamburger menu, and dept/área/cost-center pickers all skipped
        // their own gating entirely (this function never got to run it),
        // which is what left the hamburger menu showing every item
        // instead of just the ones this account actually has, confirmed
        // live. Re-apply the last real grants/departments/cost centers
        // this account saw online instead of leaving everything at its
        // un-gated markup default.
        const cached = loadAppDataCache().deptAreaCc;
        if (cached) {
            applyDeptAreaCcData(cached.menuData, cached.contractedModuleKeys, cached.effectiveGrants, cached.costCenters, cached.contractGrants, cached.companyLock, cached.visibleStatuses, cached.masterStatusOverrides);
        }
    }
}

// --- Collapsible header — same idea as Dashboard.js's collapsible top bar:
// reclaim vertical space on demand, nothing lost, persisted per browser.
const HEADER_COLLAPSED_KEY = 'homeHeaderCollapsed';
const headerEl = document.querySelector('.home-header');
const headerCollapseToggle = document.getElementById('home-header-collapse-toggle');
function setHeaderCollapsed(collapsed) {
    headerEl.classList.toggle('home-header-collapsed', collapsed);
    headerCollapseToggle.setAttribute('aria-expanded', String(!collapsed));
    headerCollapseToggle.setAttribute('aria-label', t(collapsed ? 'main.topBarExpand' : 'main.topBarCollapse'));
    headerCollapseToggle.querySelector('i').className = `bx ${collapsed ? 'bx-chevron-down' : 'bx-chevron-up'}`;
    localStorage.setItem(HEADER_COLLAPSED_KEY, String(collapsed));
}
headerCollapseToggle.addEventListener('click', () => setHeaderCollapsed(!headerEl.classList.contains('home-header-collapsed')));
setHeaderCollapsed(localStorage.getItem(HEADER_COLLAPSED_KEY) === 'true');

// --- Search bar toggle ------------------------------------------------------
const searchBtn = document.getElementById('home-search-btn');
const searchBar = document.getElementById('home-search-bar');
const searchInput = document.getElementById('home-search-input');
searchBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    searchBar.hidden = !searchBar.hidden;
    if (!searchBar.hidden) searchInput.focus();
});

// --- Header "more options" overflow -----------------------------------
// Depto/Área, Centros de Costo, and Buscar normally sit inline next to the
// client's apodo (unchanged, that's .home-header-actions-inline's own
// original spot). They only get MOVED (not duplicated -- same DOM nodes,
// same event listeners, appendChild just relocates them) into this "⋯"
// panel when they'd actually crowd the apodo out -- confirmed with the
// client this has to be a real measurement of THIS apodo against however
// many icons happen to be showing, not just "2 or more pickers visible"
// (a short apodo like "GEIPSA" never needs to collapse, no matter how many
// icons sit next to it). Detected the same way the sidebar's own submenu
// tooltip already detects genuine truncation: scrollWidth > clientWidth on
// the name span once it's laid out inline against every currently-visible
// icon. Each picker's own "nothing to choose, hide me" rule
// (updateDeptAreaButtonVisibility / renderCcDropdown's ccBtn.hidden) is
// untouched; this only decides WHERE to put whichever of them are already
// showing.
const overflowBtn = document.getElementById('home-overflow-btn');
const overflowMenu = document.getElementById('home-header-overflow');
const inlineActionsWrap = document.getElementById('home-header-actions-inline');
const deptAreaWrap = deptAreaBtn.closest('.home-picker-wrap');
const ccWrap = ccBtn.closest('.home-picker-wrap');
const clientNameEl = document.getElementById('home-client-name');

function closeOverflowMenu() {
    overflowMenu.hidden = true;
    overflowBtn.setAttribute('aria-expanded', 'false');
}

function updateHeaderOverflowLayout() {
    // Put everything inline first (undoing any previous collapse) so the
    // measurement below reflects reality, not a stale collapsed state.
    overflowBtn.hidden = true;
    inlineActionsWrap.hidden = false;
    inlineActionsWrap.append(deptAreaWrap, ccWrap, searchBtn);
    closeOverflowMenu();

    const isOverlapping = clientNameEl.scrollWidth > clientNameEl.clientWidth;
    if (!isOverlapping) return;

    overflowBtn.hidden = false;
    overflowMenu.append(deptAreaWrap, ccWrap, searchBtn);
}

overflowBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const willOpen = overflowMenu.hidden;
    closeAllPickerDropdowns();
    overflowMenu.hidden = !willOpen;
    overflowBtn.setAttribute('aria-expanded', String(willOpen));
});
document.addEventListener('click', closeOverflowMenu);
window.addEventListener('resize', updateHeaderOverflowLayout);

// --- Breadcrumb collapse/expand — same idea as Dashboard.js's own
// breadcrumb-toggle (bx-map-alt + chevron), just simpler: no persisted
// localStorage preference, this page doesn't have as much vertical
// pressure as the desktop shell to justify remembering it across visits.
const breadcrumbTrail = document.getElementById('home-breadcrumb-trail');
const breadcrumbToggle = document.getElementById('home-breadcrumb-toggle');
const breadcrumbChevron = document.getElementById('home-breadcrumb-toggle-chevron');
breadcrumbToggle.addEventListener('click', () => {
    const collapsed = !breadcrumbTrail.hidden;
    breadcrumbTrail.hidden = collapsed;
    breadcrumbChevron.className = collapsed ? 'bx bx-chevron-down' : 'bx bx-chevron-up';
    breadcrumbToggle.setAttribute('aria-label', t(collapsed ? 'main.breadcrumbExpand' : 'main.breadcrumbCollapse'));
});

// --- Bottom category tabs --------------------------------------------------
// Only Inicio actually has content (the Accesos rápidos tiles below, from
// this client's assigned App screens) — every other category is a stub
// until its own mobile screen exists, same "coming soon" honesty as the
// old Registrar/Reportes/Perfil tabs it replaces.
const breadcrumbCurrent = document.getElementById('home-breadcrumb-current');
document.querySelectorAll('.home-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.home-tab').forEach((other) => other.classList.remove('active'));
        tab.classList.add('active');
        breadcrumbCurrent.textContent = t(tab.dataset.breadcrumbKey);
        const catId = HOME_TAB_CATEGORY_IDS[tab.id];
        if (tab.id === 'home-tab-inicio') showQuickAccessSection();
        else if (catId) showCategorySection(catId);
        else {
            // Panel/Tablero — no App-native screen for these yet.
            showQuickAccessSection();
            showToast(t('home.comingSoon'));
        }
    });
});

// Same "Base Datos {abbr}" convention as Dashboard.js's own
// updateDatabaseMenuLabel — re-run after loadLanguage() too (its blanket
// data-i18n pass would otherwise wipe the appended abbreviation back to the
// bare base label on every language switch).
let clientCompanyAbbreviation = null;
function updateDatabaseCompanyLabel() {
    const databaseLabel = document.getElementById('home-database-company-label');
    if (!databaseLabel) return;
    const base = t('menu.databaseCompany');
    databaseLabel.textContent = clientCompanyAbbreviation ? `${base} ${clientCompanyAbbreviation}` : base;
}

// Tapping the client logo reloads the App instead of doing nothing -- same
// "no tener que salir y volver a entrar" fix as the Web sidebar's own
// .brand click (see Dashboard.js), just against the App's own logo block.
(() => {
    const brand = document.querySelector('.home-client-brand');
    if (!brand) return;
    brand.style.cursor = 'pointer';
    brand.addEventListener('click', () => {
        sessionStorage.setItem('sgnShowUpdateToast', '1');
        window.location.reload();
    });
})();

function applyClientBranding(branding) {
    const logoImg = document.getElementById('home-client-logo');
    const logoFallback = document.getElementById('home-client-logo-fallback');
    const nameEl = document.getElementById('home-client-name');
    nameEl.textContent = branding.companyAbbreviation || branding.companyName || '';
    if (isClientAdmin) {
        const greetingEl = document.getElementById('home-user-name');
        greetingEl.textContent = branding.companyNickname || branding.companyAbbreviation || branding.companyName || greetingEl.textContent;
    }
    if (branding.logoDataUrl) {
        logoImg.src = branding.logoDataUrl;
        logoImg.hidden = false;
        logoFallback.hidden = true;
    }
    clientColorPalette = branding.colorPalette || null;
    clientPrimaryColor = branding.primaryColor || null;
    if (getStoredStyle() === 'institutional') applyInstitutionalTheme();
    clientCompanyAbbreviation = branding.companyAbbreviation || null;
    updateDatabaseCompanyLabel();
    updateHeaderOverflowLayout();
}

async function loadClientBranding() {
    try {
        const res = await fetch(apiUrl('/api/business/branding'), { credentials: 'include' });
        if (!res.ok) return;
        const { branding } = await res.json();
        applyClientBranding(branding);
        saveAppDataCache({ branding });
    } catch {
        // Network never reached the server (offline) -- show whatever
        // branding was last confirmed online instead of the blank
        // fallback icon/name the static markup starts with.
        const cached = loadAppDataCache();
        if (cached.branding) applyClientBranding(cached.branding);
    }
}

(async function init() {
    applyCachedAppScreenSettings(); // idioma, estilo y vista de categorías con lo último que se supo de la persona (antes de pintar nada)
    await loadLanguage();
    window.HelpMode?.init(t);
    updateConnIndicator();
    try {
        const [meRes, screensRes, profileRes] = await Promise.all([
            fetch(apiUrl('/api/me'), { credentials: 'include' }),
            fetch(apiUrl('/api/business/app-screens'), { credentials: 'include' }),
            fetch(apiUrl('/api/me/profile'), { credentials: 'include' }),
        ]);
        if (!meRes.ok) {
            window.location.replace('Login.html');
            return;
        }
        const { user } = await meRes.json();
        // GEIPSA staff (role 'admin') has no department/área/cost-center --
        // everything below this point assumes a client account and would
        // render broken. access-screen.js already routes a fresh login the
        // right way; this only catches a stray deep link (e.g. this page's
        // own manifest.json start_url) landing an admin account here directly.
        if (user?.role === 'admin') {
            window.location.replace('AppAdminInicio.html');
            return;
        }
        sessionUser = user;
        renderMenuUserCard();
        isClientAdmin = !!user?.isClientAdmin;
        // The auto-provisioned client-admin account's `name` is frozen as
        // "Admin <razón social completa>" (see activateClient in db.js) --
        // never meant to be read aloud, so it greets with the client's own
        // Apodo Empresa instead (filled in once loadClientBranding()
        // resolves, below; this is just what shows before that lands). A
        // person greets by their own Apodo (users.nickname, set in Datos de
        // Usuario), falling back to their real name until they set one.
        const profile = profileRes.ok ? (await profileRes.json()).profile : null;
        document.getElementById('home-user-name').textContent = isClientAdmin
            ? (user?.name || '')
            : (profile?.nickname?.trim() || user?.name || '');

        const screensData = screensRes.ok ? await screensRes.json() : { app: null, screens: [] };
        grantedAppScreens = screensData.screens || [];
        renderTiles(grantedAppScreens);
        saveAppDataCache({ user, profile, screensData });
        loadClientBranding();
        initDeptAreaCc().then(() => applyEntryModes()); // lo programado en Todos mis botones (último / fijo / preguntar) al iniciar sesión
        loadNotificationsBadge();
        window.AppNativePush?.sync(user); // avisos y llamadas por Firebase (App de Android): se vuelve a registrar este celular si hace falta
        window.AppFestive?.init({ t, userId: user?.sub, menuId: 'home-menu-special-dates' }); // encabezado festivo y entrada «Fechas especiales» (solo con la hoja; AppFestiveHeader.js)
        applyUiScaleLevel(await fetchUiScaleLevel());
        applyStyle(getStoredStyle());
        if (sessionStorage.getItem('sgnShowUpdateToast')) {
            sessionStorage.removeItem('sgnShowUpdateToast');
            showToast(t('main.updateDone'));
        }
    } catch (err) {
        console.error('AppInicio failed to load:', err);
        // Network never reached the server at all -- confirmed live that
        // this used to just show an empty "no accesos" home screen even
        // for someone who was using the app normally moments ago. Restore
        // whatever this same account last saw online instead: same
        // greeting, same tiles, then the same downstream loaders (branding,
        // department/área/centros de costo, hamburger menu items) run
        // exactly as they would online -- each one now has its own offline
        // cache fallback (see loadClientBranding, initDeptAreaCc) so this
        // isn't a special case, just a normal load with cached inputs.
        const cached = loadAppDataCache();
        if (cached.user) {
            sessionUser = cached.user;
            renderMenuUserCard();
            isClientAdmin = !!cached.user?.isClientAdmin;
            document.getElementById('home-user-name').textContent = isClientAdmin
                ? (cached.user?.name || '')
                : (cached.profile?.nickname?.trim() || cached.user?.name || '');
            grantedAppScreens = cached.screensData?.screens || [];
            renderTiles(grantedAppScreens);
            loadClientBranding();
            initDeptAreaCc().then(() => applyEntryModes());
            window.AppFestive?.init({ t, userId: cached.user?.sub, menuId: 'home-menu-special-dates' }); // sin señal: lo último que se supo de esta cuenta
            loadNotificationsBadge();
        } else {
            renderTiles([]);
        }
    }
})();
