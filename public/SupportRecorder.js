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
// ---- El video sale CON duración (Daniel, 2026-12-09: «grabé y al adjuntar aparece así»: reproductor en 0:00 y en negro) ---------------------------------------------------------------------------------------------
// MediaRecorder escribe el WebM «en vivo» y no sabe cuánto va a durar, así que el archivo queda SIN duración: el reproductor marca 0:00, no deja mover la barra y no pinta el primer cuadro hasta darle «play» (también donde lo ve el personal
// en la pantalla del caso). Al terminar de grabar se le escribe la duración en el encabezado (elemento Duration del bloque Info de EBML); si algo no cuadra, el video se devuelve tal cual venía.
const EBML_HEADER = 0x1A45DFA3, EBML_SEGMENT = 0x18538067, EBML_INFO = 0x1549A966, EBML_CLUSTER = 0x1F43B675, EBML_DURATION = 0x4489, EBML_TIMESCALE = 0x2AD7B1;
function ebmlId(bytes, pos) {
    const first = bytes[pos];
    if (!first) return null;
    let len = 1;
    while (len <= 4 && !(first & (0x80 >> (len - 1)))) len += 1;
    if (len > 4 || pos + len > bytes.length) return null;
    let id = 0;
    for (let i = 0; i < len; i += 1) id = id * 256 + bytes[pos + i];
    return { id, len };
}
function ebmlSize(bytes, pos) {
    const first = bytes[pos];
    if (!first) return null;
    let len = 1;
    while (len <= 8 && !(first & (0x80 >> (len - 1)))) len += 1;
    if (len > 8 || pos + len > bytes.length) return null;
    let value = first & (0xFF >> len);
    let unknown = value === (0xFF >> len);
    for (let i = 1; i < len; i += 1) { value = value * 256 + bytes[pos + i]; if (bytes[pos + i] !== 0xFF) unknown = false; }
    return { size: unknown ? -1 : value, len };
}
function ebmlWriteSize(bytes, pos, len, value) {
    if (!(value < Math.pow(2, 7 * len) - 1)) return false;
    for (let i = len - 1; i >= 0; i -= 1) { bytes[pos + i] = value % 256; value = Math.floor(value / 256); }
    bytes[pos] |= 0x80 >> (len - 1);
    return true;
}
async function addWebmDuration(blob, ms) {
    try {
        if (!blob || !blob.size || !(ms > 0)) return blob;
        const head = new Uint8Array(await blob.slice(0, 65536).arrayBuffer());
        const view = new DataView(head.buffer);
        const ebml = ebmlId(head, 0);
        if (!ebml || ebml.id !== EBML_HEADER) return blob;
        const ebmlLen = ebmlSize(head, ebml.len);
        if (!ebmlLen || ebmlLen.size < 0) return blob;
        let pos = ebml.len + ebmlLen.len + ebmlLen.size;
        const seg = ebmlId(head, pos);
        if (!seg || seg.id !== EBML_SEGMENT) return blob;
        const segLen = ebmlSize(head, pos + seg.len);
        if (!segLen) return blob;
        const segSizePos = pos + seg.len;
        pos = segSizePos + segLen.len; // aquí empieza lo de adentro del Segmento
        while (pos < head.length) {
            const el = ebmlId(head, pos);
            if (!el || el.id === EBML_CLUSTER) return blob; // los datos del video empiezan sin haber hallado Info
            const sz = ebmlSize(head, pos + el.len);
            if (!sz || sz.size < 0) return blob;
            const dataStart = pos + el.len + sz.len;
            const end = dataStart + sz.size;
            if (el.id !== EBML_INFO) { pos = end; continue; }
            if (end > head.length) return blob;
            let scale = 1000000;
            let p = dataStart;
            while (p < end) {
                const child = ebmlId(head, p);
                const childLen = child && ebmlSize(head, p + child.len);
                if (!child || !childLen || childLen.size < 0) return blob;
                const childData = p + child.len + childLen.len;
                if (child.id === EBML_TIMESCALE) { scale = 0; for (let i = 0; i < childLen.size; i += 1) scale = scale * 256 + head[childData + i]; }
                if (child.id === EBML_DURATION) {
                    // ya trae una duración: solo se corrige si está en cero
                    const current = childLen.size === 8 ? view.getFloat64(childData) : (childLen.size === 4 ? view.getFloat32(childData) : NaN);
                    if (!(current === 0)) return blob;
                    if (childLen.size === 8) view.setFloat64(childData, ms * 1e6 / scale); else view.setFloat32(childData, ms * 1e6 / scale);
                    return new Blob([head.slice(0, Math.min(head.length, blob.size)), blob.slice(head.length)], { type: blob.type });
                }
                p = childData + childLen.size;
            }
            if (!scale) return blob;
            const item = new Uint8Array(11); // Duration: id 0x4489, tamaño 8, número de 64 bits
            item[0] = 0x44; item[1] = 0x89; item[2] = 0x88;
            new DataView(item.buffer).setFloat64(3, ms * 1e6 / scale);
            if (!ebmlWriteSize(head, pos + el.len, sz.len, sz.size + 11)) return blob;
            if (segLen.size >= 0 && !ebmlWriteSize(head, segSizePos, segLen.len, segLen.size + 11)) return blob;
            return new Blob([head.slice(0, end), item, blob.slice(end)], { type: blob.type });
        }
        return blob;
    } catch (err) { return blob; }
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
        const ms = Date.now() - startedAt;
        addWebmDuration(new Blob(chunks, { type: 'video/webm' }), ms).then((blob) => finish({ blob, seconds: Math.round(ms / 1000) }));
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
// La ventana nace GRANDE a propósito: el selector de pantalla de Chrome/Edge se dibuja DENTRO de ella y en una de 400×270 solo se alcanzaba a ver una tira de la lista (Daniel, 2026-12-09); al empezar a grabar se encoge sola (SupportRecorderWindow.js)
const openRecorderWindow = () => { const w = Math.min(760, (screen.availWidth || 760) - 40); const h = Math.min(600, (screen.availHeight || 600) - 80); const left = Math.max(0, Math.round((window.screenX || 0) + ((window.outerWidth || w) - w) / 2)); const top = Math.max(0, Math.round((window.screenY || 0) + ((window.outerHeight || h) - h) / 2)); return window.open('SupportRecorder.html', 'sgn-support-recorder', `popup=yes,width=${w},height=${h},left=${left},top=${top}`); };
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
window.SupportRecorder = { canRecord, start, recordStream, addWebmDuration, MAX_SECONDS, canRecordDetached, openRecorderWindow, readState, writeState, clearState, sendCommand, onCommand, savePending, takePending, REC_KEY };
})();
