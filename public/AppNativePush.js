// ---------------------------------------------------------------------------
// Avisos y llamadas por Firebase en la App de Android (Conecta, etapa 6). Es el puente entre las páginas de la App y el código nativo (SgnPushPlugin.java): saber si ESTA App puede
// recibir avisos por Firebase, pedir el permiso de notificaciones, registrar el celular en el servidor (POST /api/me/push/native) y quitarlo. Con la App cerrada, el servidor manda el aviso
// por Firebase y el celular lo muestra solo; una llamada suena a pantalla completa con «Contestar» y «Rechazar» (IncomingCallActivity.java).
// Módulo global: AppNativePush.available(), .status(), .enable(), .disable(), .release() (al cerrar sesión), .sync(user) (al abrir la App), .token(), .openFullScreenSettings(), .openNotificationSettings().
// Los errores de enable() traen err.code: 'unavailable' (la App es vieja y no trae el puente), 'not-configured' (esta App se armó sin Firebase) o 'denied' (no dio el permiso de avisos).
// ---------------------------------------------------------------------------
(function () {
'use strict';
const KEY = 'sgn_native_push'; // { token, on, at }: lo que ESTE celular tiene registrado
const SYNC_EVERY_MS = 24 * 3600 * 1000;
const apiUrl = (path) => (typeof window.apiUrl === 'function' ? window.apiUrl(path) : path);
const isNative = () => typeof window.sgnIsNativeApp === 'function' && window.sgnIsNativeApp();
const coded = (code) => { const err = new Error(code); err.code = code; return err; };

function plugin() {
    try {
        const cap = window.Capacitor;
        if (!cap || !cap.Plugins || typeof cap.isPluginAvailable !== 'function' || !cap.isPluginAvailable('SgnPush')) return null;
        return cap.Plugins.SgnPush || null;
    } catch (err) { return null; }
}
// ¿esta App trae el puente de Firebase? (una App vieja, o la web, no)
const available = () => isNative() && !!plugin();

function stored() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (err) { return {}; }
}
function save(value) { try { localStorage.setItem(KEY, JSON.stringify(value)); } catch (err) { /* sin almacenamiento */ } }
const token = () => { const s = stored(); return s.on && s.token ? String(s.token) : ''; };

// { available, configured (Firebase listo en esta App), permission: 'granted' | 'denied' | 'prompt', fullScreen (el timbre puede abrirse a pantalla completa) }
async function status() {
    const p = plugin();
    if (!p) return { available: false, configured: false, permission: 'prompt', fullScreen: true };
    try {
        const s = await p.status();
        return { available: true, configured: !!s.configured, permission: s.permission || 'prompt', fullScreen: s.fullScreen !== false };
    } catch (err) {
        return { available: true, configured: false, permission: 'prompt', fullScreen: true };
    }
}
function zone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (err) { return ''; } }
async function appVersion() {
    try {
        const app = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
        const info = app && typeof app.getInfo === 'function' ? await app.getInfo() : null;
        return info && info.version ? String(info.version) : '';
    } catch (err) { return ''; }
}
async function register(deviceToken) {
    const res = await fetch(apiUrl('/api/me/push/native'), {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: deviceToken, label: 'App Android', appVersion: await appVersion(), lang: localStorage.getItem('lang') === 'en' ? 'en' : 'es', tz: zone() }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}

// Prende los avisos en este celular: permiso de notificaciones, token de Firebase y registro en el servidor.
async function enable() {
    const p = plugin();
    if (!p) throw coded('unavailable');
    let s = await status();
    if (!s.configured) throw coded('not-configured');
    if (s.permission !== 'granted') {
        try { await p.requestPermission(); } catch (err) { /* se revisa abajo */ }
        s = await status();
        if (s.permission !== 'granted') throw coded('denied');
    }
    try { await p.setOrigin({ origin: apiUrl('') }); } catch (err) { /* sigue con el servidor de siempre */ }
    let out;
    try { out = await p.getToken(); } catch (err) { throw coded(err && err.code === 'not-configured' ? 'not-configured' : 'token-failed'); }
    if (!out || !out.token) throw coded('token-failed');
    await register(out.token);
    save({ token: out.token, on: true, owner: await ownerId(), at: Date.now() });
    return { token: out.token };
}
// quién es la persona con la sesión abierta (users.id): los avisos de este celular son de ELLA y no de quien entre después
async function ownerId() {
    try {
        const res = await fetch(apiUrl('/api/me'), { credentials: 'include' });
        const out = res.ok ? await res.json() : null;
        return out && out.user && out.user.sub != null ? String(out.user.sub) : '';
    } catch (err) { return ''; }
}
async function unregister(deviceToken) {
    const res = await fetch(apiUrl('/api/me/push/native/unregister'), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: deviceToken }) });
    return res.ok;
}

// Quita los avisos de este celular a petición de la persona: avisa al servidor (con la sesión abierta) y se acuerda de que están apagados.
async function disable() {
    const s = stored();
    if (s.token) { try { await unregister(s.token); } catch (err) { /* sin conexión: el servidor lo quita solo cuando Firebase diga que ya no existe */ } }
    save({ token: s.token || '', on: false, owner: s.owner || '', at: Date.now() });
}
// Al cerrar sesión: el celular deja de recibir los avisos de esa persona, pero se recuerda que los tenía prendidos para volver a registrarlos cuando ELLA vuelva a entrar (sync).
async function release() {
    try {
        const s = stored();
        if (!available() || !s.on || !s.token) return;
        if (await unregister(s.token)) save({ ...s, released: true });
    } catch (err) { /* sin conexión: no estorba al cerrar sesión */ }
}

// Al abrir la App (con la sesión ya comprobada; user = la persona de /api/me): si ESTA persona tenía los avisos prendidos en este celular, se vuelve a registrar el token si Firebase lo cambió,
// si salió y volvió a entrar, o cada día (zona horaria e idioma). Si entró otra persona, no se le registra nada: tiene que prenderlos ella.
async function sync(user) {
    try {
        const s = stored();
        const p = plugin();
        if (!p || !s.on || !s.token) return;
        const me = user && user.sub != null ? String(user.sub) : '';
        if (!me || String(s.owner || '') !== me) return;
        const st = await status();
        if (!st.configured || st.permission !== 'granted') return;
        try { await p.setOrigin({ origin: apiUrl('') }); } catch (err) { /* sigue con el de siempre */ }
        const out = await p.getToken();
        if (!out || !out.token) return;
        if (out.token !== s.token || s.released || !s.at || Date.now() - s.at > SYNC_EVERY_MS) {
            await register(out.token);
            save({ token: out.token, on: true, owner: me, at: Date.now() });
        }
    } catch (err) { /* los avisos no deben estorbar al abrir la App */ }
}
async function openFullScreenSettings() { const p = plugin(); if (p) { try { await p.openFullScreenSettings(); } catch (err) { /* sin ajustes */ } } }
async function openNotificationSettings() { const p = plugin(); if (p) { try { await p.openNotificationSettings(); } catch (err) { /* sin ajustes */ } } }

window.AppNativePush = { available, status, enable, disable, release, sync, token, openFullScreenSettings, openNotificationSettings };
})();
