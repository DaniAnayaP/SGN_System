// ---------------------------------------------------------------------------
// Grabar la pantalla (Soporte por niveles): el botón «Grabar pantalla» de cualquier solicitud de soporte. La persona repite el error mientras se graba lo que hace en la pantalla y eso se sube como evidencia real (en
// vez de tener que adivinar qué pasó con una captura). Dura hasta 2 minutos, sin audio, y pesa poco (video WebM de baja tasa). Funciona donde el navegador sabe compartir pantalla (computadoras); en un celular no está.
//   SupportRecorder.canRecord()                          → true si este navegador puede grabar la pantalla
//   const rec = await SupportRecorder.start({ onTick })  → pide elegir qué pantalla grabar y empieza; onTick(segundos)
//   const { blob, seconds } = await rec.stop()           → termina y devuelve el video (también termina solo a los 2 minutos o cuando se deja de compartir; rec.done es la misma promesa)
//   SupportRecorder.recordStream(stream, opts)           → lo mismo con un stream ya listo (lo usa start y las pruebas)
// ---------------------------------------------------------------------------
(function () {
const MAX_SECONDS = 120;
const BITS_PER_SECOND = 600000;
const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.MediaRecorder);
function pickMime() {
    const list = ['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
}
function recordStream(stream, { maxSeconds = MAX_SECONDS, onTick } = {}) {
    const chunks = [];
    const mime = pickMime();
    const recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: BITS_PER_SECOND });
    const startedAt = Date.now();
    let timer = null;
    let finish;
    const done = new Promise((resolve) => { finish = resolve; });
    recorder.ondataavailable = (event) => { if (event.data && event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
        clearInterval(timer);
        stream.getTracks().forEach((track) => track.stop());
        finish({ blob: new Blob(chunks, { type: 'video/webm' }), seconds: Math.round((Date.now() - startedAt) / 1000) });
    };
    // si la persona toca «Dejar de compartir» del navegador, la grabación termina
    stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => { if (recorder.state !== 'inactive') recorder.stop(); }));
    recorder.start(1000);
    timer = setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        if (onTick) onTick(seconds);
        if (seconds >= maxSeconds && recorder.state !== 'inactive') recorder.stop();
    }, 250);
    return { done, stop: () => { if (recorder.state !== 'inactive') recorder.stop(); return done; } };
}
async function start(opts = {}) {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 10 }, audio: false });
    return recordStream(stream, opts);
}

// ---- La grabadora en su PROPIA ventana (Daniel, 2026-12-01: «al grabar la pantalla me debe dejar poder navegar en el sistema, y seguir grabando») ------------------------------------------------------------
// El sistema abre cada pantalla como una página nueva y eso mata cualquier grabación que viva dentro de la página. Por eso la grabación vive en una ventana aparte (SupportRecorder.html) que nunca navega: la persona elige qué grabar,
// regresa al sistema, navega con libertad y detiene desde la barra «Grabando» que sale en todas las pantallas (Dashboard.js). Las dos partes se hablan por tres lugares compartidos del mismo sitio:
//   · localStorage[REC_KEY]  = { state: 'choosing' | 'recording' | 'ready' | 'cancelled', seconds, ts }: la ventana lo escribe cada segundo (si deja de actualizarse, la grabación ya no existe)
//   · BroadcastChannel(REC_CHANNEL) = { cmd: 'stop' | 'cancel' }: las órdenes de la barra hacia la ventana
//   · IndexedDB[sgn-support-rec / files / pending] = { blob, seconds }: el video terminado, que recoge la pantalla donde se pidió el soporte
const REC_KEY = 'sgn_support_rec';
const REC_CHANNEL = 'sgn-support-rec';
const REC_STALE_MS = 4000;
const canRecordDetached = () => canRecord() && typeof BroadcastChannel !== 'undefined' && !!window.indexedDB;
const openRecorderWindow = () => window.open('SupportRecorder.html', 'sgn-support-recorder', 'popup=yes,width=400,height=270');
function readState() {
    try {
        const state = JSON.parse(localStorage.getItem(REC_KEY) || 'null');
        if (!state) return null;
        // «eligiendo» y «grabando» solo valen mientras la ventana siga viva (latido reciente)
        if ((state.state === 'choosing' || state.state === 'recording') && Date.now() - state.ts > REC_STALE_MS) return null;
        return state;
    } catch (err) { return null; }
}
const writeState = (state, extra) => { try { localStorage.setItem(REC_KEY, JSON.stringify({ state, ts: Date.now(), ...(extra || {}) })); } catch (err) { /* sin almacenamiento */ } };
const clearState = () => { try { localStorage.removeItem(REC_KEY); } catch (err) { /* sin almacenamiento */ } };
function sendCommand(cmd) {
    try { const channel = new BroadcastChannel(REC_CHANNEL); channel.postMessage({ cmd }); channel.close(); } catch (err) { /* sin canal */ }
}
function onCommand(handler) {
    const channel = new BroadcastChannel(REC_CHANNEL);
    channel.onmessage = (event) => handler(event.data && event.data.cmd);
    return channel;
}
function withStore(mode, run) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open('sgn-support-rec', 1);
        open.onupgradeneeded = () => { if (!open.result.objectStoreNames.contains('files')) open.result.createObjectStore('files'); };
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('files', mode);
            const request = run(tx.objectStore('files'));
            tx.oncomplete = () => { db.close(); resolve(request ? request.result : undefined); };
            tx.onerror = () => { db.close(); reject(tx.error); };
        };
    });
}
const savePending = (value) => withStore('readwrite', (store) => store.put(value, 'pending'));
// Recoge el video terminado (y lo borra de aquí); null si no hay.
async function takePending() {
    try {
        const value = await withStore('readonly', (store) => store.get('pending'));
        if (value) await withStore('readwrite', (store) => store.delete('pending'));
        return value || null;
    } catch (err) { return null; }
}
window.SupportRecorder = { canRecord, start, recordStream, MAX_SECONDS, canRecordDetached, openRecorderWindow, readState, writeState, clearState, sendCommand, onCommand, savePending, takePending, REC_KEY };
})();
