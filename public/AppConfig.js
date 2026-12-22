// Fills in window.APP_CONFIG.apiBase, which login.js/Dashboard.js already
// read as `window.APP_CONFIG?.apiBase || '/api'` -- until now nothing ever
// set it, so every page always fell back to the same-origin '/api'. That's
// correct for the desktop site and the installed PWA (both are SERVED by
// this same backend), but the native Android app (mobile-app/) bundles this
// exact HTML/CSS/JS locally inside the .apk instead of loading it from the
// server -- see mobile-app/capacitor.config.json. Loaded from there, a
// relative '/api/...' call would hit the WebView's own local origin, not
// the real backend, so that one case needs the real server's absolute URL
// instead.
//
// Both apiBase and apiUrl() re-check window.Capacitor on every read rather
// than caching one answer up front: it's injected by the native bridge
// asynchronously and isn't guaranteed to exist yet the instant a deferred
// script's top-level code runs (see access-screen.js's waitForCapacitor for
// the exact same race, confirmed live there before that fix existed) --
// caching the answer this early risked baking in the wrong one. An actual
// fetch always happens later, well after the bridge has had time to attach,
// so checking again at call time is what makes this reliable.
const SGN_NATIVE_API_ORIGIN = 'https://sgnsystem-production.up.railway.app';

function sgnIsNativeApp() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}

window.APP_CONFIG = {
    get apiBase() {
        return sgnIsNativeApp() ? `${SGN_NATIVE_API_ORIGIN}/api` : '/api';
    },
};

// For call sites that already spell out the full '/api/...' path as a
// literal -- wraps it with the real origin only when running natively,
// otherwise returns it unchanged.
window.apiUrl = function apiUrl(path) {
    return sgnIsNativeApp() ? SGN_NATIVE_API_ORIGIN + path : path;
};

// --- CSRF token on every mutating fetch (security review, 2026-09-28,
// finding #04) -------------------------------------------------------------
// Same patch as Dashboard.js's own (see the long comment there for the full
// reasoning), loaded here instead so it covers every App*/Admin mobile+PWA
// screen -- AppConfig.js is the one script every one of those pages loads
// first, before AppOfflineSync.js, PermissionTree.js, or any page's own
// AppXxx.js ever gets a chance to call fetch. The one difference from
// Dashboard.js: "our own API" here also means the native app's ABSOLUTE
// cross-origin URL (SGN_NATIVE_API_ORIGIN), not just same-origin -- every
// native fetch is cross-origin by design (see sgnIsNativeApp above), so
// same-origin alone would never match and no request would ever get a
// token. A third-party request (R2's presigned upload URL, boxicons, fonts)
// still correctly gets skipped either way.
(function installCsrfFetchPatch() {
    const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
    const originalFetch = window.fetch.bind(window);
    function getToken() {
        try { return localStorage.getItem('sgn_csrf_token'); } catch { return null; }
    }
    function setToken(token) {
        try { localStorage.setItem('sgn_csrf_token', token); } catch { /* ignore */ }
    }
    function isOwnApi(url) {
        try {
            const origin = new URL(url, window.location.href).origin;
            if (origin === window.location.origin) return true;
            return origin === new URL(SGN_NATIVE_API_ORIGIN).origin;
        } catch { return false; }
    }
    window.fetch = async function (input, init = {}) {
        const method = (init?.method || (input instanceof Request ? input.method : 'GET') || 'GET').toUpperCase();
        const url = input instanceof Request ? input.url : input;
        if (!MUTATING.has(method) || !isOwnApi(url)) return originalFetch(input, init);

        const attempt = (token) => originalFetch(input, { ...init, headers: { ...(init.headers || {}), 'X-CSRF-Token': token || '' } });
        let res = await attempt(getToken());
        if (res.status === 403 && !getToken()) {
            // Same rollout-gap recovery as Dashboard.js: a session opened
            // before this feature shipped (or via a login path that doesn't
            // capture the token) mints one here instead of failing outright.
            try {
                const tokenRes = await originalFetch(window.apiUrl('/api/auth/csrf-token'), { credentials: 'include' });
                if (tokenRes.ok) {
                    const { csrfToken } = await tokenRes.json();
                    if (csrfToken) { setToken(csrfToken); res = await attempt(csrfToken); }
                }
            } catch { /* leave the original 403 response as-is */ }
        }
        return res;
    };
})();

// --- Sesión única por cuenta (2026-12-10) -----------------------------------------------------------------------------------------------------------------
// SessionGuard.js enseña el aviso «Tu cuenta ya tiene una sesión abierta» al iniciar sesión (login.js / access-screen.js esperan a window.SgnSessionReady) y «Tu sesión se cerró» cuando otra sesión de la misma
// cuenta la reemplazó. Se pide desde la misma carpeta que este archivo (en la App, desde dentro del APK).
(function loadSessionGuard() {
    if (window.SgnSessionReady) return;
    const base = document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^/]*$/, '') : '';
    window.SgnSessionReady = new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = `${base}SessionGuard.js`;
        script.onload = () => resolve(window.SgnSession || null);
        script.onerror = () => resolve(null);
        document.head.appendChild(script);
    });
})();

// --- Marcadores en la App (2026-12-23) -------------------------------------------------------------------------------------------------------------------
// AppBookmarks.js (la hoja «Mis accesos» de Inicio, la ★ del encabezado y el conteo de «Los que más uso») se pide desde aquí, en cada pantalla AppXxx.html, para no tocar las 42 páginas. Inicio espera a
// window.SgnBookmarksReady antes de abrir la hoja. En cualquier otra página (Login, la Web) no hace nada.
(function loadBookmarks() {
    if (window.SgnBookmarksReady) return;
    const file = (window.location.pathname.split('/').pop() || '').split('?')[0];
    if (!/^App[A-Z0-9][A-Za-z0-9_]*\.html$/.test(file)) return;
    const base = document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^/]*$/, '') : '';
    window.SgnBookmarksReady = new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = `${base}AppBookmarks.js`;
        script.onload = () => resolve(window.AppBookmarks || null);
        script.onerror = () => resolve(null);
        document.head.appendChild(script);
    });
})();

// --- Toda operación va ligada a un centro de costos completo (ver hasCompleteCostCenter en db.js) --------------------------------------------------
// Las pantallas de la App que operan (Alta de artículos y Relación Código) preguntan aquí antes de mostrarse. Sin señal o sin respuesta NO se bloquea: lo que se capture se guarda en el celular y el
// servidor lo vuelve a revisar al subirse.
window.AppSiteGate = {
    async blocked() {
        try {
            const res = await fetch(window.apiUrl('/api/business/cost-centers'), { credentials: 'include' });
            if (!res.ok) return false;
            const data = await res.json();
            return data.siteReady === false;
        } catch {
            return false;
        }
    },
    // t = la función de textos de la pantalla (home.siteRequiredTitle / home.siteRequiredBody)
    show(container, t) {
        container.innerHTML = '';
        const box = document.createElement('div');
        box.className = 'home-empty';
        box.setAttribute('role', 'alert');
        const icon = document.createElement('i');
        icon.className = 'bx bx-error-circle';
        icon.setAttribute('aria-hidden', 'true');
        const title = document.createElement('b');
        title.textContent = t('home.siteRequiredTitle');
        const body = document.createElement('p');
        body.textContent = t('home.siteRequiredBody');
        box.append(icon, title, body);
        container.appendChild(box);
    },
};
