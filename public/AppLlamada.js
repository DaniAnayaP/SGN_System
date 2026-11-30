// ---------------------------------------------------------------------------
// La página de llamada de la App del celular (Conecta, etapa 6). Al tocar «Contestar» en el timbre (aunque la App estuviera cerrada), el código nativo abre la App aquí:
// AppLlamada.html?call=<id>&answer=1. Esta página comprueba la sesión, entra a la sala (Calls.js: la misma sala de Daily de la web, con micrófono y cámara) y, cuando la llamada termina
// (cuelgas tú, cuelga la otra persona o ya había terminado), vuelve al inicio de la App. El servidor decide todo (calls.js): aquí solo se abre la sala.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const SUPPORTED_LANGS = ['en', 'es'];
const DEFAULT_LANG = 'en';
const BACK_AFTER_MS = 2500;
let dict = {};

function t(key, params) {
    const value = String(key).split('.').reduce((obj, part) => (obj ? obj[part] : undefined), dict);
    if (typeof value !== 'string') return key;
    return value.replace(/\{(\w+)\}/g, (_, name) => ((params && params[name] != null) ? params[name] : `{${name}}`));
}
async function loadLanguage() {
    const stored = localStorage.getItem('lang');
    const lang = SUPPORTED_LANGS.includes(stored) ? stored : DEFAULT_LANG;
    try {
        const res = await fetch(`i18n/${lang}.json`);
        if (res.ok) dict = await res.json();
    } catch (err) { dict = {}; }
    document.documentElement.lang = lang;
}

// Calls.js avisa con window.Dashboard.showToast (la web); aquí hay uno sencillo
window.Dashboard = {
    showToast(message, type) {
        const el = document.createElement('div');
        el.className = `llamada-toast${type === 'error' ? ' error' : ''}`;
        el.setAttribute('role', 'status');
        el.textContent = message;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 4000);
    },
};

const statusEl = document.getElementById('llamada-status');
const backBtn = document.getElementById('llamada-volver');
const iconEl = document.getElementById('llamada-icon');
const goHome = () => window.location.replace('AppInicio.html');
let leaving = false;

// con la sala cerrada o la llamada terminada: se dice y se vuelve al inicio (el botón es por si no se quiere esperar)
function finish(messageKey) {
    if (leaving) return;
    leaving = true;
    statusEl.textContent = t(messageKey);
    iconEl.className = 'bx bx-phone-off';
    backBtn.hidden = false;
    setTimeout(goHome, BACK_AFTER_MS);
}
function hideNativeSplash() {
    try { const splash = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SplashScreen; if (splash && typeof splash.hide === 'function') splash.hide(); } catch (err) { /* sin pantalla de arranque */ }
}

(async function init() {
    await loadLanguage();
    statusEl.textContent = t('main.appCallConnecting');
    backBtn.textContent = t('main.appCallBack');
    backBtn.addEventListener('click', goHome);
    // la pantalla de arranque de la App espera a que alguna página la quite (launchAutoHide: false); el puente puede tardar un instante en existir
    hideNativeSplash();
    setTimeout(hideNativeSplash, 400);
    const callId = Number(new URLSearchParams(window.location.search).get('call'));
    if (!Number.isInteger(callId) || callId <= 0 || !window.Calls) { finish('main.appCallNotJoined'); return; }
    try {
        const me = await fetch(apiUrl('/api/me'), { credentials: 'include' });
        if (!me.ok) { window.location.replace('Login.html'); return; } // sin sesión no hay llamada: se inicia sesión
    } catch (err) {
        finish('main.appCallNotJoined'); // sin conexión
        return;
    }
    window.addEventListener('calls:left', () => finish('main.callEnded'));
    window.Calls.init({ t });
    await window.Calls.join(callId);
    // join no truena: si no pudo entrar, avisa por su cuenta (toast) y la sala no queda abierta
    if (!window.Calls.inCall() && !leaving) finish('main.appCallNotJoined');
    else if (window.Calls.inCall()) statusEl.textContent = t('main.callInProgress');
})();
})();
