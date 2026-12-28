// ---------------------------------------------------------------------------
// Login page controller: language switching, form validation and auth call.
//
// IMPORTANT: This file talks to a backend at /api/auth/*. See
// server-example/server.js for a reference implementation (bcrypt + JWT).
// This file NEVER stores plaintext passwords and NEVER decides on its own
// whether a login is valid — that decision always comes from the server.
// ---------------------------------------------------------------------------

const API_BASE = window.APP_CONFIG?.apiBase || '/api';
// En …/c/<clave> (inicio personalizado de un cliente) la página vive un nivel adentro: sus archivos se piden desde la raíz.
const ASSET_BASE = window.location.pathname.startsWith('/c/') ? '/' : '';
const SUPPORTED_LANGS = ['en', 'es'];
const DEFAULT_LANG = 'en';

const container = document.querySelector('.container');
const registerBtn = document.querySelector('.register-btn');
const loginBtn = document.querySelector('.login-btn');
const langToggle = document.getElementById('lang-toggle');
const errorBanner = document.getElementById('form-error');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

let dict = {};
let currentLang = DEFAULT_LANG;

// Embedded fallback so the language toggle works even when i18n/*.json can't
// be fetched — this happens when the page is opened directly as a file
// (file://) instead of served over http(s), since browsers block fetch()
// of local files by default. Keep this in sync with i18n/en.json / es.json.
const EMBEDDED_TRANSLATIONS = {
    en: {
        meta: { loginTitle: "SGN by GEIPSA - Login", dashboardTitle: "SGN - Home" },
        login: {
            loginHeading: "Login", registerHeading: "Registration",
            usernamePlaceholder: "Username", usernameLabel: "Username",
            passwordPlaceholder: "Password", passwordLabel: "Password",
            emailPlaceholder: "Email", emailLabel: "Email",
            forgotPassword: "Forgot password?", loginButton: "Login", registerButton: "Register",
            orLoginWith: "or login with social platforms", orRegisterWith: "or register with social platforms",
            welcomeBack: "Welcome back!", alreadyHaveAccount: "Already have an account?",
            helloWelcome: "Hello, welcome!", noAccount: "Don't have an account?",
            showPassword: "Show password", hidePassword: "Hide password",
            invalidCredentials: "Incorrect username or password.",
            tooManyAttempts: "Too many login attempts. Please wait a few minutes and try again.",
            genericError: "Something went wrong. Please try again.",
            operationalInactive: "You cannot access the system due to a contract termination. Contact Human Resources if you believe this is an error.",
            operationalSuspended: "Your account is temporarily suspended. Contact Human Resources if you believe this is an error.",
            signingIn: "Signing in...", fieldRequired: "This field is required."
        }
    },
    es: {
        meta: { loginTitle: "SGN by GEIPSA - Iniciar sesión", dashboardTitle: "SGN - Inicio" },
        login: {
            loginHeading: "Iniciar sesión", registerHeading: "Registro",
            usernamePlaceholder: "Usuario", usernameLabel: "Usuario",
            passwordPlaceholder: "Contraseña", passwordLabel: "Contraseña",
            emailPlaceholder: "Correo electrónico", emailLabel: "Correo electrónico",
            forgotPassword: "¿Olvidaste tu contraseña?", loginButton: "Ingresar", registerButton: "Registrarse",
            orLoginWith: "o inicia sesión con redes sociales", orRegisterWith: "o regístrate con redes sociales",
            welcomeBack: "¡Bienvenido de nuevo!", alreadyHaveAccount: "¿Ya tienes una cuenta?",
            helloWelcome: "¡Hola, bienvenido!", noAccount: "¿No tienes una cuenta?",
            showPassword: "Mostrar contraseña", hidePassword: "Ocultar contraseña",
            invalidCredentials: "Usuario o contraseña incorrectos.",
            tooManyAttempts: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
            genericError: "Algo salió mal. Inténtalo de nuevo.",
            operationalInactive: "No puedes acceder al sistema debido a una rescisión de contrato. Contacta a Recursos Humanos si crees que esto es un error.",
            operationalSuspended: "Tu cuenta está suspendida temporalmente. Contacta a Recursos Humanos si crees que esto es un error.",
            signingIn: "Iniciando sesión...", fieldRequired: "Este campo es obligatorio."
        }
    }
};

function getStoredLang() {
    const stored = localStorage.getItem('lang');
    return SUPPORTED_LANGS.includes(stored) ? stored : DEFAULT_LANG;
}

function t(key, params = {}) {
    const value = key.split('.').reduce((obj, part) => obj?.[part], dict);
    if (typeof value !== 'string') return key;
    return value.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`);
}

async function loadLanguage(lang) {
    let loaded = null;
    try {
        const res = await fetch(`${ASSET_BASE}i18n/${lang}.json`);
        if (res.ok) loaded = await res.json();
    } catch {
        // fetch blocked (e.g. file:// protocol) — fall through to embedded copy
    }
    dict = loaded || EMBEDDED_TRANSLATIONS[lang] || EMBEDDED_TRANSLATIONS[DEFAULT_LANG];
    currentLang = lang;
    document.documentElement.lang = lang;
    localStorage.setItem('lang', lang);
    applyTranslations();
}

function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
        el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
        el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
        el.setAttribute('aria-label', t(el.dataset.i18nAria));
    });
    const titleEl = document.querySelector('title[data-i18n]');
    if (titleEl) document.title = t(titleEl.dataset.i18n);
    document.dispatchEvent(new Event('sgn-lang')); // client-login.js (el inicio de cada empresa) vuelve a poner el nombre del botón de la app en el idioma nuevo
}

let langSwitching = false;
async function toggleLanguage() {
    if (langSwitching) return;
    langSwitching = true;
    const next = currentLang === 'en' ? 'es' : 'en';
    try {
        await loadLanguage(next);
    } catch (err) {
        console.error('Language switch failed:', err);
    } finally {
        langSwitching = false;
    }
}
langToggle?.addEventListener('click', toggleLanguage);
// Same toggle, reachable from the "Acceder" splash (#access-screen) which
// covers #lang-toggle entirely (position:fixed, higher z-index) — its own
// dark-themed icon button, see Login.html/Login.css.
document.getElementById('access-lang-toggle')?.addEventListener('click', toggleLanguage);

// --- Panel toggle (login vs register) --------------------------------------
registerBtn?.addEventListener('click', () => container.classList.add('active'));
loginBtn?.addEventListener('click', () => container.classList.remove('active'));

// --- Password visibility toggles --------------------------------------------
function wirePasswordToggle(buttonId, inputId) {
    const btn = document.getElementById(buttonId);
    const input = document.getElementById(inputId);
    if (!btn || !input) return;
    btn.addEventListener('click', () => {
        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.querySelector('i').className = isHidden ? 'bx bx-show' : 'bx bx-hide';
        btn.setAttribute('aria-label', t(isHidden ? 'login.hidePassword' : 'login.showPassword'));
    });
}
wirePasswordToggle('toggle-login-password', 'login-password');
wirePasswordToggle('toggle-register-password', 'register-password');

// --- Error banner -------------------------------------------------------------
function showError(message) {
    errorBanner.textContent = message;
    errorBanner.hidden = false;
}
function clearError() {
    errorBanner.hidden = true;
    errorBanner.textContent = '';
}

// --- Basic client-side validation (server re-validates everything) ---------
function validateRequired(form) {
    let valid = true;
    form.querySelectorAll('input[required]').forEach((input) => {
        input.classList.remove('invalid');
        if (!input.value.trim() || (input.type === 'password' && input.value.length < 8)) {
            input.classList.add('invalid');
            valid = false;
        }
    });
    return valid;
}

// --- Login submit -------------------------------------------------------------
loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();

    if (!validateRequired(loginForm)) {
        showError(t('login.fieldRequired'));
        return;
    }

    const submitBtn = document.getElementById('login-submit');
    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = t('login.signingIn');

    const payload = {
        username: loginForm.username.value.trim(),
        password: loginForm.password.value,
    };

    try {
        // Sesión única por cuenta (2026-12-10): si la cuenta ya tiene otra sesión abierta, SessionGuard.js enseña el aviso «continuar aquí» y repite el inicio de sesión al confirmar;
        // devuelve null si la persona canceló o cambió su contraseña (no se entra y la otra sesión no se toca).
        const guard = window.SgnSessionReady ? await window.SgnSessionReady : null;
        const res = guard
            ? await guard.login(`${API_BASE}/auth/login`, payload)
            : await fetch(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // credentials: 'include' if the backend uses httpOnly session cookies
                // (recommended over storing the token in JS-accessible storage).
                credentials: 'include',
                body: JSON.stringify(payload),
            });
        if (!res) {
            loginForm.password.value = '';
            return;
        }

        if (!res.ok) {
            // Estatus Operativo (derived from Estatus RH) blocks login even
            // with the right password — a distinct message per reason, see
            // POST /api/auth/login's operationalStatus field.
            const body = res.status === 403 ? await res.json().catch(() => ({})) : {};
            if (body.operationalStatus === 'inactive') {
                showError(t('login.operationalInactive'));
            } else if (body.operationalStatus === 'suspended') {
                showError(t('login.operationalSuspended'));
            } else if (body.code === 'TWOFA_UNSUPPORTED_CLIENT') {
                showError(t('main.twofaUnsupported')); // la cuenta tiene doble verificación y esta pantalla no pudo cargar SessionGuard.js (que es quien pide el código)
            } else if (body.code === 'TWOFA_SETUP_UNSUPPORTED_CLIENT') {
                showError(t('main.twofaSetupUnsupported')); // cuenta administradora sin doble verificación (obligatoria) y esta pantalla no sabe activarla
            } else if (res.status === 401) {
                showError(t('login.invalidCredentials'));
            } else if (res.status === 409) {
                showError(t('main.sessionExistsTitle')); // el aviso de SessionGuard.js no pudo cargarse
            } else if (res.status === 429) {
                // Two independent rate limits can produce this -- per-IP
                // (loginLimiter) or per-username (isUsernameLocked), both in
                // server.js. Same message either way; distinguishing them
                // isn't useful to whoever's staring at this screen. Confirmed
                // live, 2026-09-28: this used to fall into the generic
                // "Algo salió mal" branch below, which looked like a real
                // bug instead of "you'll be fine in a few minutes".
                showError(t('login.tooManyAttempts'));
            } else {
                showError(t('login.genericError'));
            }
            return;
        }

        const data = await res.json();
        // If the backend issues a token instead of a cookie, keep it only in
        // memory/sessionStorage (never localStorage) and re-check on the server
        // for every protected action — the client-side check is UX only.
        if (data.token) {
            sessionStorage.setItem('sgn_token', data.token);
        }
        // CSRF double-submit token (security review, 2026-09-28, finding
        // #04) -- see requireCsrf in server.js for why this has to come from
        // the login response body rather than being read back from the
        // cookie. Dashboard.js's own patched fetch reads this on every
        // mutating request from here on.
        if (data.csrfToken) {
            try { localStorage.setItem('sgn_csrf_token', data.csrfToken); } catch { /* ignore */ }
        }
        // Tells Dashboard.js's first page load after this login to apply the
        // account's saved default Departamento/Área/Centro de Costos instead
        // of whatever's left over in localStorage from a previous session.
        sessionStorage.setItem('applyLoginDefaults', '1');
        // el tamaño de la sesión anterior (ícono «T») no pasa a la sesión nueva: se abre con el de la cuenta
        try { sessionStorage.removeItem('uiScaleSession'); } catch { /* ignorar */ }
        // This file is also bundled into the native app (mobile-app/www/) --
        // access-screen.js takes over the whole login UI there and never
        // lets this handler run, but a browser-tested /mobile/Login.html or
        // a homescreen-installed PWA (no window.Capacitor, so access-
        // screen.js bails out immediately) still reaches this exact code.
        // '/Inicio-en.html' is an absolute, desktop-only path that doesn't
        // exist in that bundle at all -- confirmed dead there. GEIPSA staff
        // (role 'admin') need the separate Panel Admin shell regardless of
        // which context served this page, same role check access-screen.js
        // already does for its own two login paths.
        let nextPage = '/Inicio-en.html';
        if (window.Capacitor?.isNativePlatform?.()) {
            window.Capacitor.Plugins?.SgnWidget?.clear().catch(() => {}); // puede ser otra persona: el widget se vuelve a llenar en Inicio
            try {
                const meRes = await fetch(apiUrl('/api/me'), { credentials: 'include' });
                const meData = meRes.ok ? await meRes.json() : null;
                nextPage = meData?.user?.role === 'admin' ? 'AppAdminInicio.html' : 'AppInicio.html';
            } catch {
                nextPage = 'AppInicio.html';
            }
        }
        window.location.href = nextPage;
    } catch (err) {
        console.error(err);
        showError(t('login.genericError'));
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
});

// --- Register submit ----------------------------------------------------------
registerForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();

    if (!validateRequired(registerForm)) {
        showError(t('login.fieldRequired'));
        return;
    }

    const payload = {
        username: registerForm.username.value.trim(),
        email: registerForm.email.value.trim(),
        password: registerForm.password.value,
    };

    try {
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            showError(body.message || t('login.genericError'));
            return;
        }
        container.classList.remove('active');
        loginForm.username.value = payload.username;
    } catch (err) {
        console.error(err);
        showError(t('login.genericError'));
    }
});

// --- "Abrir App" icon (next to the social login icons) ---------------------
// Reuses the browser's own install prompt when it's available (captured via
// beforeinstallprompt, same mechanism Chrome's own address-bar install icon
// uses) — there's no API to force-launch an already-installed PWA from a
// page, so if it's already installed (or the browser never offered to
// install it) this just takes the user to the site itself, which is the
// same thing the installed app shows anyway.
function showToast(message, duration = 6000) {
    let container = document.querySelector('.login-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'login-toast-container';
        container.setAttribute('aria-live', 'polite');
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'login-toast';
    toast.setAttribute('role', 'status');

    const icon = document.createElement('span');
    icon.className = 'login-toast-icon';
    icon.innerHTML = '<i class="bx bx-info-circle" aria-hidden="true"></i>';

    const msgEl = document.createElement('p');
    msgEl.className = 'login-toast-message';
    msgEl.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'login-toast-close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.innerHTML = '<i class="bx bx-x" aria-hidden="true"></i>';

    const progress = document.createElement('div');
    progress.className = 'login-toast-progress';

    let dismissTimer = null;
    const close = () => {
        if (dismissTimer) clearTimeout(dismissTimer);
        toast.classList.remove('login-toast-visible');
        toast.addEventListener('transitionend', () => toast.remove(), { once: true });
        setTimeout(() => toast.remove(), 300);
    };
    closeBtn.addEventListener('click', close);

    toast.append(icon, msgEl, closeBtn, progress);
    container.appendChild(toast);
    void toast.offsetWidth;
    toast.classList.add('login-toast-visible');
    progress.style.transitionDuration = `${duration}ms`;
    progress.style.width = '0';
    dismissTimer = setTimeout(close, duration);
}

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
});
document.getElementById('open-app-link')?.addEventListener('click', async (event) => {
    if (window.matchMedia('(display-mode: standalone)').matches) {
        event.preventDefault();
        return; // already running as the installed app — nothing to do
    }
    if (/Android/i.test(navigator.userAgent)) {
        return; // let the link's href download the real .apk
    }
    event.preventDefault();
    // iPhone / iPad (Safari no tiene ícono de instalar ni «Instalar app»): se dice el camino de Safari, «Compartir» › «Agregar a pantalla de inicio» (Daniel, 2026-11-30)
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIos) {
        showToast(t('login.installIos'), 12000);
        return;
    }
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        return;
    }
    // Chrome only offers the automatic install prompt after its own
    // engagement heuristics are met — not guaranteed on a first visit, and
    // there's no API to trigger it on demand. A silent no-op here reads as
    // "the button is broken", so explain the manual path instead.
    showToast(t('login.installManually'), 10000);
});

// --- Init ------------------------------------------------------------------
loadLanguage(getStoredLang()).catch(console.error);
