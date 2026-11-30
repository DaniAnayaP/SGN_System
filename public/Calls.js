// ---------------------------------------------------------------------------
// Llamadas de Conecta (etapa 4): lo que se ve en pantalla de una llamada de voz o video. Dashboard.js lo carga cuando la persona tiene la hoja «Llamar» y desde ahí:
//  - pregunta cada 4 segundos quién la está llamando (/api/business/calls/live) y muestra el timbre «Contestar / Rechazar» en CUALQUIER pantalla del sistema;
//  - abre la sala (Daily, daily-js servido desde este mismo sitio en vendor/daily-js) dentro de una ventana con el cronómetro y «Colgar»;
//  - manda una señal de vida cada 20 segundos (si se cae la conexión, el servidor da la entrada por terminada a los 75 segundos).
// El servidor decide todo (server.js, calls.js, daily.js): quién puede llamar, quién entra, cuándo termina y cuántos minutos se gastaron; aquí solo se dibuja y se habla con el micrófono y la cámara.
// Módulo global: Calls.init({ t }), Calls.start(threadType, threadId, media), Calls.join(callId), Calls.live(), Calls.inCall().
// Las salas de prueba (https://mock.daily.test/…, solo con SGN_DAILY_MOCK=1) no abren Daily: muestran un aviso en su lugar.
// ---------------------------------------------------------------------------
(function () {
'use strict';
// En la App del celular las páginas viven dentro del APK: la dirección del servidor la pone window.apiUrl (AppConfig.js); en la web queda la ruta de siempre
// (se calcula al pedir, no al cargar: el puente nativo de Capacitor puede tardar un instante en existir)
const apiPath = (path) => (typeof window.apiUrl === 'function' ? window.apiUrl(path) : path);
const API_PATH = '/api/business/calls';
let tr = (key) => key;
const t = (key, params) => { let text = tr(key); Object.entries(params || {}).forEach(([name, value]) => { text = String(text).split(`{${name}}`).join(String(value)); }); return text; };
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?';
const toast = (message, type) => { if (window.Dashboard && typeof window.Dashboard.showToast === 'function') window.Dashboard.showToast(message, type || 'info'); };

async function api(method, path, body) {
    const res = await fetch(`${apiPath(API_PATH)}${path}`, { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.error || out.message || 'failed'); err.body = out; err.status = res.status; throw err; }
    return out;
}
function errText(err) {
    const code = err && err.body && err.body.code;
    const key = `main.callErr_${code}`;
    const text = code ? t(key) : key;
    if (text !== key) return text;
    const mkey = `main.msgErr_${code}`;
    const mtext = code ? t(mkey) : mkey;
    return mtext !== mkey ? mtext : t('main.callErr_default');
}
function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
        const el = document.createElement('script');
        el.src = src;
        el.onload = () => resolve();
        el.onerror = () => reject(new Error(`no se pudo cargar ${src}`));
        document.head.appendChild(el);
    });
}
function ensureStyles() {
    if (document.getElementById('calls-css')) return;
    const link = document.createElement('link');
    link.id = 'calls-css';
    link.rel = 'stylesheet';
    link.href = 'Calls.css';
    document.head.appendChild(link);
}

let live = { incoming: [], active: [] };
let current = null; // la llamada en la que estoy: { id, frame, overlay, timers, startedAt }
let ringEl = null;
let ringTimer = 0;
let pollTimer = 0;
let titleBefore = '';
let audioCtx = null;

// ---- el timbre ------------------------------------------------------------------------------------------------------------------------------------
// Un timbre de dos tonos hecho con el navegador (sin archivos de sonido). Si el navegador no deja sonar (todavía no hubo un toque en la página), queda solo lo visual.
function beep() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        [440, 520].forEach((freq, i) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.0001, audioCtx.currentTime + i * 0.45);
            gain.gain.exponentialRampToValueAtTime(0.18, audioCtx.currentTime + i * 0.45 + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + i * 0.45 + 0.4);
            osc.connect(gain).connect(audioCtx.destination);
            osc.start(audioCtx.currentTime + i * 0.45);
            osc.stop(audioCtx.currentTime + i * 0.45 + 0.42);
        });
    } catch (err) { /* sin sonido */ }
}
function startRing() { if (ringTimer) return; beep(); ringTimer = setInterval(beep, 2400); }
function stopRing() { clearInterval(ringTimer); ringTimer = 0; if (titleBefore) { document.title = titleBefore; titleBefore = ''; } }
function renderRing() {
    const first = live.incoming[0];
    if (!first || current) { if (ringEl) { ringEl.remove(); ringEl = null; } stopRing(); return; }
    ensureStyles();
    if (!ringEl) { ringEl = document.createElement('div'); ringEl.className = 'call-ring'; ringEl.setAttribute('role', 'alertdialog'); ringEl.setAttribute('aria-live', 'assertive'); document.body.appendChild(ringEl); }
    const more = live.incoming.length > 1 ? ` <small>+${live.incoming.length - 1}</small>` : '';
    ringEl.dataset.callId = String(first.id);
    ringEl.innerHTML = `<span class="call-ring-av" aria-hidden="true">${esc(initials(first.startedByName))}</span>
        <span class="call-ring-text"><b>${esc(t('main.callIncoming', { name: first.startedByName }))}${more}</b><small>${first.label && first.kind !== 'chat' ? `${esc(first.label)} · ` : ''}${esc(t(first.media === 'video' ? 'main.callVideo' : 'main.callVoice'))}</small></span>
        <button type="button" class="call-btn call-accept" data-call-act="accept" data-help-key="callAccept"><i class="bx bx-phone" aria-hidden="true"></i> ${esc(t('main.callAccept'))}</button>
        <button type="button" class="call-btn call-decline" data-call-act="decline" data-help-key="callDecline"><i class="bx bx-phone-off" aria-hidden="true"></i> ${esc(t('main.callDecline'))}</button>`;
    if (!titleBefore) titleBefore = document.title;
    document.title = `${t('main.callIncoming', { name: first.startedByName })} · SGN`;
    startRing();
}
document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-call-act]');
    if (!el) return;
    const op = el.dataset.callAct;
    if (op === 'accept' && ringEl) join(Number(ringEl.dataset.callId));
    else if (op === 'decline' && ringEl) {
        const id = Number(ringEl.dataset.callId);
        api('POST', `/${id}/decline`).catch(() => {}).then(() => { live.incoming = live.incoming.filter((c) => c.id !== id); renderRing(); poll(); });
    } else if (op === 'hangup') hangup();
});

// ---- preguntar quién llama -----------------------------------------------------------------------------------------------------------------------------
async function poll() {
    if (document.hidden && !current) return;
    try {
        live = await api('GET', '/live');
        renderRing();
        window.dispatchEvent(new CustomEvent('calls:live', { detail: live }));
    } catch (err) {
        if (err && err.status === 403) { clearInterval(pollTimer); pollTimer = 0; } // ya no tiene la hoja «Llamar»
    }
}
function init(options) {
    if (options && typeof options.t === 'function') tr = options.t;
    if (pollTimer) return;
    pollTimer = setInterval(poll, 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
    poll();
}

// ---- la sala -----------------------------------------------------------------------------------------------------------------------------------------
const mmss = (secs) => `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
async function openRoom(joined) {
    ensureStyles();
    stopRing();
    if (ringEl) { ringEl.remove(); ringEl = null; }
    const call = joined.call;
    const overlay = document.createElement('div');
    overlay.className = 'call-room';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', t('main.callInProgress'));
    overlay.innerHTML = `<div class="call-room-panel"><div class="call-room-head"><span class="call-room-title"><i class="bx ${call.media === 'video' ? 'bx-video' : 'bx-phone-call'}" aria-hidden="true"></i> <b>${esc(call.label || call.startedByName)}</b> <small class="call-timer">00:00</small></span>
        <button type="button" class="call-btn call-decline" data-call-act="hangup" data-help-key="callHangup"><i class="bx bx-phone-off" aria-hidden="true"></i> ${esc(t('main.callHangup'))}</button></div><div class="call-room-body"></div></div>`;
    document.body.appendChild(overlay);
    const startedAt = Date.now();
    current = { id: call.id, frame: null, overlay, startedAt, timers: [] };
    const timer = overlay.querySelector('.call-timer');
    current.timers.push(setInterval(() => { timer.textContent = mmss(Math.floor((Date.now() - startedAt) / 1000)); }, 1000));
    current.timers.push(setInterval(beat, 20000));
    const body = overlay.querySelector('.call-room-body');
    if (/^https:\/\/mock\.daily\.test\//.test(joined.url)) {
        body.innerHTML = `<div class="call-mock"><i class="bx bx-microphone" aria-hidden="true"></i><p>${esc(t('main.callMockRoom'))}</p></div>`;
        window.dispatchEvent(new CustomEvent('calls:live', { detail: live }));
        return;
    }
    try {
        await loadScriptOnce('vendor/daily-js/daily.js');
        const existing = window.Daily.getCallInstance && window.Daily.getCallInstance();
        if (existing) await existing.destroy();
        const frame = window.Daily.createFrame(body, { iframeStyle: { width: '100%', height: '100%', border: '0' }, showLeaveButton: true, showFullscreenButton: false });
        current.frame = frame;
        frame.on('left-meeting', () => hangup());
        frame.on('error', () => { toast(t('main.callErr_CALL_PROVIDER_ERROR'), 'error'); hangup(); });
        await frame.join({ url: joined.url, token: joined.token, startVideoOff: !(call.media === 'video' && joined.canVideo), startAudioOff: false });
    } catch (err) {
        toast(t('main.callErr_CALL_PROVIDER_ERROR'), 'error');
        hangup();
    }
}
// La señal de vida: si la llamada ya terminó (la colgó la otra persona, se acabó el tiempo o el tope de minutos), la ventana se cierra sola.
async function beat() {
    if (!current) return;
    try {
        const out = await api('POST', `/${current.id}/ping`);
        if (out.status === 'ended') { toast(t(out.endReason === 'cap' ? 'main.callEndedCap' : 'main.callEnded'), 'info'); hangup(); }
        else if (!out.joined) { toast(t('main.callLostConnection'), 'error'); hangup(); }
    } catch (err) { /* sin conexión: se vuelve a intentar */ }
}
function hangup() {
    if (!current) return;
    const { id, frame, overlay, timers } = current;
    current = null;
    timers.forEach((timer) => clearInterval(timer));
    try { if (frame) frame.destroy(); } catch (err) { /* ya estaba cerrada */ }
    overlay.remove();
    api('POST', `/${id}/leave`).catch(() => {}); // si ya había salido (la sala se cerró), el servidor lo toma como repetido
    window.dispatchEvent(new CustomEvent('calls:left', { detail: { id } }));
    setTimeout(poll, 600);
}

// ---- llamar y contestar ---------------------------------------------------------------------------------------------------------------------------
async function start(threadType, threadId, media) {
    if (current) { toast(t('main.callErr_CALL_BUSY'), 'error'); return; }
    try {
        const joined = await api('POST', '', { threadType, threadId, media });
        if (joined.notRinging && joined.notRinging.length) toast(t('main.callNotRinging', { names: joined.notRinging.join(', ') }), 'info');
        await openRoom(joined);
    } catch (err) {
        if (err && err.body && err.body.code === 'CALL_ALREADY_ACTIVE' && err.body.callId) { toast(errText(err), 'info'); return; }
        toast(errText(err), 'error');
    }
}
async function join(callId) {
    if (current) { toast(t('main.callErr_CALL_BUSY'), 'error'); return; }
    try {
        const joined = await api('POST', `/${callId}/join`);
        live.incoming = live.incoming.filter((c) => c.id !== callId);
        await openRoom(joined);
    } catch (err) {
        toast(errText(err), 'error');
        poll();
    }
}
// Entrar a una reunión programada: el servidor abre la sala si es de las primeras personas y da el token de esta.
async function joinMeeting(meetingId) {
    if (current) { toast(t('main.callErr_CALL_BUSY'), 'error'); return; }
    try {
        const res = await fetch(apiPath(`/api/business/meetings/${meetingId}/join`), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) { const err = new Error(out.error || 'failed'); err.body = out; err.status = res.status; throw err; }
        await openRoom(out);
    } catch (err) {
        toast(errText(err), 'error');
    }
}
// Un aviso del celular lleva a #call=ID: si la llamada sigue timbrando se ve el timbre; si ya está en curso, se une.
async function handleHash(callId) {
    await poll();
    if (live.incoming.some((c) => c.id === callId)) return;
    if (live.active.some((c) => c.id === callId && !c.joined)) join(callId);
    else toast(t('main.callEnded'), 'info');
}

window.Calls = { init, start, join, joinMeeting, handleHash, live: () => live, inCall: () => !!current };
})();
