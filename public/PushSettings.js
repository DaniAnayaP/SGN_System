// ---------------------------------------------------------------------------
// Avisos al celular (Conecta, etapa 3): la ventana «Avisos al celular» de cada persona. La usan la web (el botón de la campana, Dashboard.js) y el App instalada (el menú de Configuración,
// AppInicio.js): activar o quitar ESTE aparato (celular o navegador), qué avisos quiere, el horario silencioso, sus aparatos y un aviso de prueba. El servidor decide todo
// (server.js, /api/me/push*; el envío está en push.js): aquí solo se dibuja y se habla con el navegador (permiso, service worker, suscripción).
// Módulo global: PushSettings.open({ t }) donde t(clave, params) traduce las claves «main.*» de la pantalla que lo llama.
//  - En el App instalada (la página de inicio del App registra /sw.js en «/»), se usa ese registro; en la web se registra /sw.js en un alcance aparte («/push-scope/»), que no controla
//    ninguna página (solo recibe los avisos), para no meterle a la web la memoria de páginas del App.
//  - iPhone solo recibe avisos con el sistema agregado a la pantalla de inicio (iOS 16.4 o más reciente).
//  - La App nativa de Android (etapa 6) recibe los avisos por Firebase aunque esté cerrada: ahí se usa AppNativePush.js (el puente con el código nativo) en lugar del service worker. Una App vieja, sin el puente, dice que se actualice.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const apiUrl = (path) => (typeof window.apiUrl === 'function' ? window.apiUrl(path) : path);
let tr = (key) => key;
const t = (key, params) => { let text = tr(key); Object.entries(params || {}).forEach(([name, value]) => { text = String(text).split(`{${name}}`).join(String(value)); }); return text; };

async function api(method, path, body) {
    const res = await fetch(apiUrl(path), { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function errText(err) {
    const code = err && err.body && err.body.code;
    const key = `main.pushErr_${code}`;
    const text = code ? t(key) : key;
    return text !== key ? text : t('main.pushErr_default');
}
const toast = (message, type) => { if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, type || 'success'); else if (typeof window.showToast === 'function') window.showToast(message, type || 'success'); };
function ensureStyles() {
    if (document.getElementById('push-settings-css')) return;
    const link = document.createElement('link');
    link.id = 'push-settings-css';
    link.rel = 'stylesheet';
    link.href = 'PushSettings.css';
    document.head.appendChild(link);
}

// ---- el navegador -----------------------------------------------------------------------------------------------------------------------------------
const isNative = () => typeof window.sgnIsNativeApp === 'function' && window.sgnIsNativeApp();
const isIos = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// la App de Android con el puente de Firebase (AppNativePush.js); null en la web y en una App vieja
const nativePush = () => (isNative() && window.AppNativePush && typeof window.AppNativePush.available === 'function' && window.AppNativePush.available() ? window.AppNativePush : null);
// qué puede hacer ESTE aparato: 'native' (App vieja, sin Firebase) | 'ios-install' | 'unsupported' | 'denied' | 'ready'
function capability() {
    if (isNative()) return nativePush() ? 'ready' : 'native';
    if (isIos() && !isStandalone() && !canPush()) return 'ios-install';
    if (!canPush()) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    return 'ready';
}
function deviceLabel() {
    const ua = navigator.userAgent;
    const os = isIos() ? (/iPad/i.test(ua) ? 'iPad' : 'iPhone') : (/Android/i.test(ua) ? 'Android' : (/Windows/i.test(ua) ? 'Windows' : (/Mac/i.test(ua) ? 'Mac' : (/Linux|CrOS/i.test(ua) ? 'Linux' : ''))));
    const browser = /Edg\//.test(ua) ? 'Edge' : (/OPR\//.test(ua) ? 'Opera' : (/Firefox\//.test(ua) ? 'Firefox' : (/Chrome\//.test(ua) ? 'Chrome' : (/Safari\//.test(ua) ? 'Safari' : ''))));
    return [os, browser, isStandalone() ? t('main.pushInstalled') : ''].filter(Boolean).join(' · ');
}
function b64ToUint8(value) {
    const pad = '='.repeat((4 - (value.length % 4)) % 4);
    const raw = atob((value + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
function whenActive(reg) {
    return new Promise((resolve, reject) => {
        if (reg.active) { resolve(reg); return; }
        const worker = reg.installing || reg.waiting;
        if (!worker) { reject(new Error('sin service worker')); return; }
        const timer = setTimeout(() => reject(new Error('el service worker no se activó')), 15000);
        worker.addEventListener('statechange', () => { if (worker.state === 'activated') { clearTimeout(timer); resolve(reg); } });
    });
}
async function getRegistration() {
    let reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg || reg.scope === `${location.origin}/push-scope/`) reg = reg || await navigator.serviceWorker.getRegistration('/push-scope/');
    if (!reg) reg = await navigator.serviceWorker.register('/sw.js', { scope: '/push-scope/', updateViaCache: 'none' });
    return whenActive(reg);
}
async function currentSubscription() {
    if (nativePush()) { const deviceToken = nativePush().token(); return deviceToken ? { native: deviceToken } : null; } // la App de Android: el token de Firebase de este celular
    if (!canPush()) return null;
    try { return await (await getRegistration()).pushManager.getSubscription(); } catch { return null; }
}

// ---- la ventana --------------------------------------------------------------------------------------------------------------------------------------
let overlay = null;
let data = null; // { categories, prefs, devices }
let mySub = null;
let busy = false;
let nativeStatus = null; // en la App de Android: { configured, permission, fullScreen }

async function load() {
    mySub = await currentSubscription();
    nativeStatus = nativePush() ? await nativePush().status() : null;
    const query = mySub ? (mySub.native ? `?nativeToken=${encodeURIComponent(mySub.native)}` : `?endpoint=${encodeURIComponent(mySub.endpoint)}`) : '';
    data = await api('GET', `/api/me/push${query}`);
}
const timeText = (stamp) => {
    if (!stamp) return '';
    const d = new Date(`${String(stamp).replace(' ', 'T')}Z`);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};
// Solo en la App de Android: lo que falta para que el timbre y los avisos lleguen (el servidor sin Firebase, la App armada sin Firebase, el permiso negado, la pantalla completa apagada)
function nativeExtraHtml(on) {
    if (!nativeStatus) return '';
    const note = (key, help) => `<p class="push-note push-note-warn" data-help-key="${help}">${esc(t(key))}</p>`;
    const action = (op, key, help) => `<div class="push-actions"><button type="button" class="push-btn push-btn-secondary" data-push="${op}" data-help-key="${help}">${esc(t(key))}</button></div>`;
    let html = '';
    if (data && data.native && data.native.available === false) html += note('main.pushNativeServerOff', 'pushNativeServer');
    if (!nativeStatus.configured) html += note('main.pushNativeNotConfigured', 'pushNativeConfig');
    else if (nativeStatus.permission === 'denied') html += note('main.pushNativeDenied', 'pushNativeDeniedHelp') + action('notifsettings', 'main.pushNativeSettingsBtn', 'pushNativeSettings');
    if (on && nativeStatus.fullScreen === false) html += note('main.pushNativeFullScreen', 'pushNativeFull') + action('fullscreen', 'main.pushNativeFullScreenBtn', 'pushNativeFullBtn');
    return html;
}
function thisDeviceHtml() {
    const cap = capability();
    const on = !!(mySub && data && data.devices.some((d) => d.current));
    if (cap !== 'ready') return `<p class="push-note push-note-warn">${esc(t({ native: 'main.pushStateNative', 'ios-install': 'main.pushStateIosInstall', unsupported: 'main.pushStateUnsupported', denied: 'main.pushStateDenied' }[cap]))}</p>`;
    return `<p class="push-note${on ? ' push-note-ok' : ''}">${esc(t(on ? 'main.pushStateOn' : 'main.pushStateOff'))}</p>
        <div class="push-actions">${on
        ? `<button type="button" class="push-btn" data-push="test" data-help-key="pushTest"><i class="bx bx-bell-ring" aria-hidden="true"></i> ${esc(t('main.pushTest'))}</button><button type="button" class="push-btn push-btn-secondary" data-push="disable">${esc(t('main.pushDisable'))}</button>`
        : `<button type="button" class="push-btn" data-push="enable" data-help-key="pushEnable"><i class="bx bx-bell" aria-hidden="true"></i> ${esc(t('main.pushEnable'))}</button>`}</div>${nativeExtraHtml(on)}`;
}
function render() {
    if (!overlay || !data) return;
    const p = data.prefs;
    const cats = data.categories.map((c) => `<label class="push-row${c.mandatory ? ' push-locked' : ''}" data-help-key="pushCats">
            <span class="push-row-text"><b>${esc(t(`main.pushCat_${c.key}`))}</b><small>${esc(t(`main.pushCatHint_${c.key}`))}</small></span>
            ${c.mandatory ? `<span class="push-badge"><i class="bx bx-lock-alt" aria-hidden="true"></i> ${esc(t('main.pushMandatory'))}</span>` : ''}
            <input type="checkbox" class="push-switch" data-push-cat="${c.key}" ${p.categories[c.key] ? 'checked' : ''} ${c.mandatory ? 'disabled' : ''} aria-label="${esc(t(`main.pushCat_${c.key}`))}"></label>`).join('');
    const devices = data.devices.length
        ? data.devices.map((d) => `<div class="push-device"><span class="push-row-text"><b>${esc(d.label || t(`main.pushPlat_${d.platform}`) || '—')}${d.current ? ` <em class="push-this">${esc(t('main.pushDeviceThis'))}</em>` : ''}</b>
            <small>${d.failing ? `${esc(t('main.pushDeviceFailing'))} · ` : ''}${d.lastOkAt ? esc(t('main.pushDeviceLast', { when: timeText(d.lastOkAt) })) : esc(t('main.pushDeviceNever'))}</small></span>
            <button type="button" class="push-x" data-push-remove="${d.id}" aria-label="${esc(t('main.pushDeviceRemove'))}" title="${esc(t('main.pushDeviceRemove'))}"><i class="bx bx-trash" aria-hidden="true"></i></button></div>`).join('')
        : `<p class="push-note">${esc(t('main.pushNoDevices'))}</p>`;
    overlay.querySelector('.push-body').innerHTML = `
        <p class="push-intro">${esc(t('main.pushIntro'))}</p>
        <section class="push-sec" data-help-key="pushDevice"><h4>${esc(t('main.pushThisDevice'))}</h4>${thisDeviceHtml()}</section>
        <section class="push-sec"><h4>${esc(t('main.pushCatsTitle'))}</h4>${cats}</section>
        <section class="push-sec" data-help-key="pushQuiet"><h4>${esc(t('main.pushQuietTitle'))}</h4>
            <label class="push-row"><span class="push-row-text"><b>${esc(t('main.pushQuietOn'))}</b><small>${esc(t('main.pushQuietHint'))}</small></span><input type="checkbox" class="push-switch" id="push-quiet-on" ${p.quiet.on ? 'checked' : ''} aria-label="${esc(t('main.pushQuietOn'))}"></label>
            <div class="push-times"><label>${esc(t('main.pushQuietFrom'))} <input type="time" id="push-quiet-from" value="${esc(p.quiet.from)}" ${p.quiet.on ? '' : 'disabled'}></label><label>${esc(t('main.pushQuietTo'))} <input type="time" id="push-quiet-to" value="${esc(p.quiet.to)}" ${p.quiet.on ? '' : 'disabled'}></label></div></section>
        <section class="push-sec" data-help-key="pushDevices"><h4>${esc(t('main.pushDevicesTitle'))}</h4>${devices}</section>`;
}
async function refresh() { try { await load(); render(); } catch (err) { toast(errText(err), 'error'); } }
async function save(patch) {
    try { const out = await api('PATCH', '/api/me/push/prefs', patch); data.prefs = out.prefs; render(); } catch (err) { toast(errText(err), 'error'); await refresh(); }
}
// el mensaje de un error al prender los avisos (en la App de Android el error trae un código propio)
function enableErrText(err) {
    const code = err && err.code;
    if (code === 'denied') return t('main.pushNativeDenied');
    if (code === 'not-configured') return t('main.pushNativeNotConfigured');
    if (code === 'unavailable') return t('main.pushStateNative');
    return err && err.body ? errText(err) : t('main.pushErr_default');
}
async function enable() {
    if (busy) return;
    busy = true;
    try {
        if (nativePush()) { await nativePush().enable(); toast(t('main.pushEnabled')); await refresh(); return; } // la App de Android: Firebase
        const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        if (permission !== 'granted') { render(); return; }
        const reg = await getRegistration();
        const key = (await api('GET', '/api/push/public-key')).key;
        let sub = await reg.pushManager.getSubscription();
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key) });
        let tz = '';
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { tz = ''; }
        await api('POST', '/api/me/push/subscribe', { subscription: sub.toJSON(), label: deviceLabel(), lang: localStorage.getItem('lang') === 'en' ? 'en' : 'es', tz });
        toast(t('main.pushEnabled'));
        await refresh();
    } catch (err) {
        toast(enableErrText(err), 'error');
        await refresh();
    } finally { busy = false; }
}
async function disable() {
    if (busy) return;
    busy = true;
    try {
        if (nativePush()) { await nativePush().disable(); toast(t('main.pushDisabled')); await refresh(); return; } // la App de Android: quita este celular
        const sub = await currentSubscription();
        const mine = data.devices.find((d) => d.current);
        if (sub) await sub.unsubscribe().catch(() => {});
        if (mine) await api('DELETE', `/api/me/push/devices/${mine.id}`);
        toast(t('main.pushDisabled'));
        await refresh();
    } catch (err) { toast(errText(err), 'error'); } finally { busy = false; }
}
async function sendTest() {
    try { const out = await api('POST', '/api/me/push/test'); toast(out.sent ? t('main.pushTestSent') : t('main.pushTestNone'), out.sent ? 'success' : 'error'); } catch (err) { toast(errText(err), 'error'); }
}

function close() {
    if (overlay) { overlay.remove(); overlay = null; }
    document.removeEventListener('keydown', onKey);
}
const onKey = (event) => { if (event.key === 'Escape') close(); };
async function open(options) {
    if (options && typeof options.t === 'function') tr = options.t;
    ensureStyles();
    close();
    overlay = document.createElement('div');
    overlay.className = 'push-overlay';
    overlay.innerHTML = `<div class="push-panel" role="dialog" aria-modal="true" aria-labelledby="push-title" data-help-key="pushModal">
        <div class="push-head"><h3 id="push-title"><i class="bx bx-mobile-vibration" aria-hidden="true"></i> ${esc(t('main.pushTitle'))}</h3><button type="button" class="push-x" data-push="close" aria-label="${esc(t('main.pushClose'))}"><i class="bx bx-x" aria-hidden="true"></i></button></div>
        <div class="push-body"><p class="push-note">${esc(t('main.msgLoading'))}</p></div></div>`;
    document.body.appendChild(overlay);
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (event) => {
        if (event.target === overlay) { close(); return; }
        const el = event.target.closest('[data-push]');
        if (el) { const op = el.dataset.push; if (op === 'close') close(); else if (op === 'enable') enable(); else if (op === 'disable') disable(); else if (op === 'test') sendTest(); else if (op === 'fullscreen' && nativePush()) nativePush().openFullScreenSettings(); else if (op === 'notifsettings' && nativePush()) nativePush().openNotificationSettings(); return; }
        const rm = event.target.closest('[data-push-remove]');
        if (rm) api('DELETE', `/api/me/push/devices/${rm.dataset.pushRemove}`).then(() => { toast(t('main.pushDeviceRemoved')); refresh(); }).catch((err) => toast(errText(err), 'error'));
    });
    overlay.addEventListener('change', (event) => {
        const el = event.target;
        if (el.dataset.pushCat) save({ categories: { [el.dataset.pushCat]: el.checked } });
        else if (el.id === 'push-quiet-on') save({ quiet: { on: el.checked } });
        else if (el.id === 'push-quiet-from') save({ quiet: { from: el.value } });
        else if (el.id === 'push-quiet-to') save({ quiet: { to: el.value } });
    });
    await refresh();
}

window.PushSettings = { open, close, capability };
})();
