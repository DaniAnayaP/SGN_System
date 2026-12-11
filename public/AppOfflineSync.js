// ---------------------------------------------------------------------------
// Offline-first save queue for the App -- Fase 1 (guardado local + cola
// básica, sin detección de choques todavía -- ver Fase 3). Loaded by every
// App*.html page. When a PATCH/POST genuinely can't reach the server (a
// real network failure -- Carlos in the back of the warehouse with zero
// signal, NOT a 4xx/5xx the server actually returned), the request is
// saved to this device's own IndexedDB instead of being lost, and replayed
// in the same order once connectivity comes back -- automatically (the
// browser's 'online' event) and on a 30s fallback timer, since 'online'
// isn't reliable on every mobile browser.
//
// A queued request is optimistic: the caller applies the change to its own
// local view immediately (same as if the server had already confirmed it)
// and shows it as "en tu celular" -- see AppCargaCombustible.js's own
// patchRecord for the reference integration. Every other App screen still
// needs the same treatment; this file only provides the shared engine.
// ---------------------------------------------------------------------------

const OFFLINE_DB_NAME = 'sgn-offline-queue';
const OFFLINE_STORE_NAME = 'requests';

function openOfflineDb() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(OFFLINE_DB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(OFFLINE_STORE_NAME)) {
                db.createObjectStore(OFFLINE_STORE_NAME, { keyPath: 'id', autoIncrement: true });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

// The native Android app (mobile-app/) opens this HTML/JS from a bundled
// local origin, not from the real server -- a bare relative '/api/...' URL
// resolves against THAT local origin instead (see AppConfig.js's own header
// comment). Every call site below passes a plain relative path, same as
// every other App*.js file's own offlineAwareFetch calls -- this wraps it
// once, here, so the fix covers all of them instead of needing the same
// window.apiUrl() call repeated at every existing (and future) call site.
// Idempotent: safe to call again on a URL some already-queued item stored
// before this fix existed (or one that's already absolute for any reason).
function resolveApiUrl(url) {
    if (!url || /^https?:\/\//i.test(url)) return url;
    return window.apiUrl ? window.apiUrl(url) : url;
}

// ---------------------------------------------------------------------------
// DUEÑO de cada entrada (revisión de seguridad 2026-12-10). Antes la cola no sabía de QUIÉN era cada captura: en un celular compartido, al entrar otra persona
// se reenviaba la cola de la anterior con la SESIÓN de la nueva (capturas de A mandadas como B) y se mostraba en sus contadores. Ahora:
//   · cada entrada guarda ownerUserId y ownerClientId (la sesión que la creó; sale de /api/me y se recuerda en este celular, sgn_offline_owner);
//   · listOfflineQueue() y el registro de «no se aplicó» solo enseñan lo de la persona que está dentro (y lo heredado sin dueño, hecho antes de este cambio);
//   · flushOfflineQueue() pregunta a /api/me quién tiene la sesión AHORA y solo manda las entradas de esa persona; las de otros se quedan intactas hasta que
//     su dueño vuelva a entrar con la misma cuenta (también después de «tu sesión se cerró»: la cola no se borra);
//   · lo heredado sin dueño se lo queda la primera persona que entre tras actualizar (así no se pierde ninguna captura);
//   · lo de OTROS dueños con más de 30 días se limpia (para no acumular fotos de gente ajena en un celular compartido).
// El servidor ya valida todo con la sesión; esto solo evita que la sesión equivocada reenvíe lo ajeno.
// ---------------------------------------------------------------------------
const OWNER_KEY = 'sgn_offline_owner';
const FOREIGN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function ownerFromUser(user) {
    if (!user || user.sub === undefined || user.sub === null || user.sub === '') return null;
    return { userId: String(user.sub), clientId: user.clientId === undefined || user.clientId === null ? '' : String(user.clientId) };
}
function readOwner() {
    try {
        const o = JSON.parse(localStorage.getItem(OWNER_KEY) || 'null');
        return o && o.userId ? { userId: String(o.userId), clientId: String(o.clientId || '') } : null;
    } catch { return null; }
}
function writeOwner(owner) { try { localStorage.setItem(OWNER_KEY, JSON.stringify(owner)); } catch { /* sin almacenamiento */ } }
// Al cerrar sesión con el botón: este celular ya no «recuerda» quién era. La cola de esa persona NO se borra (se perdería su trabajo): solo queda aislada por dueño.
function forgetOwner() { try { localStorage.removeItem(OWNER_KEY); } catch { /* sin almacenamiento */ } }
const hasOwner = (entry) => !!(entry && entry.ownerUserId);
const isOwnedBy = (entry, owner) => !!owner && hasOwner(entry) && String(entry.ownerUserId) === owner.userId && String(entry.ownerClientId || '') === owner.clientId;
// lo que la persona actual puede ver y mandar: lo suyo y lo heredado sin dueño
const isVisibleTo = (entry, owner) => !hasOwner(entry) || isOwnedBy(entry, owner);

// Quién tiene la sesión AHORA (la respuesta del servidor, no lo recordado). Rechaza solo si la red no llegó; null = no hay sesión válida (sin sesión, sesión reemplazada...).
async function fetchSessionOwner() {
    const res = await fetch(resolveApiUrl('/api/me'), { credentials: 'include' });
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    return ownerFromUser(body && body.user);
}

function readRejectedRaw() {
    try { const list = JSON.parse(localStorage.getItem(REJECTED_KEY) || '[]'); return Array.isArray(list) ? list : []; } catch { return []; }
}
function writeRejectedRaw(list) {
    try { localStorage.setItem(REJECTED_KEY, JSON.stringify(list)); } catch { /* sin almacenamiento */ }
}

// Lo heredado sin dueño pasa a ser de quien tiene la sesión (la cola y el registro de «no se aplicó»), y lo de otros dueños con más de 30 días se limpia.
async function claimAndPurge(owner) {
    const db = await openOfflineDb();
    await new Promise((resolve, reject) => {
        const tx = db.transaction(OFFLINE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(OFFLINE_STORE_NAME);
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (!cursor) return;
            const entry = cursor.value;
            if (!hasOwner(entry)) {
                cursor.update({ ...entry, ownerUserId: owner.userId, ownerClientId: owner.clientId });
            } else if (!isOwnedBy(entry, owner)) {
                const queuedAt = Date.parse(entry.queuedAt);
                if (Number.isFinite(queuedAt) && Date.now() - queuedAt > FOREIGN_MAX_AGE_MS) cursor.delete();
            }
            cursor.continue();
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
    const rejected = readRejectedRaw();
    const next = rejected
        .map((e) => (hasOwner(e) ? e : { ...e, ownerUserId: owner.userId, ownerClientId: owner.clientId }))
        .filter((e) => isOwnedBy(e, owner) || !(Date.now() - Date.parse(e.at) > FOREIGN_MAX_AGE_MS));
    if (next.length !== rejected.length || rejected.some((e) => !hasOwner(e))) writeRejectedRaw(next);
}

// Aprende (o confirma) quién es la persona de este celular. Sin sesión o sin red se conserva lo recordado: tras «tu sesión se cerró» la misma cuenta sigue siendo la dueña.
let ownerRefreshAt = 0;
let ownerRefreshing = null;
function refreshOwner(force) {
    if (ownerRefreshing) return ownerRefreshing;
    if (!force && Date.now() - ownerRefreshAt < 60000) return Promise.resolve(readOwner());
    ownerRefreshing = (async () => {
        try {
            const owner = await fetchSessionOwner();
            if (!owner) return readOwner();
            const previous = readOwner();
            writeOwner(owner);
            ownerRefreshAt = Date.now();
            await claimAndPurge(owner);
            // la persona de este celular es otra (o recién se supo): lo suyo que ya estaba esperando en la cola se manda sin aguardar al reloj de 30 s
            if (!previous || previous.userId !== owner.userId || previous.clientId !== owner.clientId) setTimeout(flushOfflineQueue, 0);
            return owner;
        } catch { return readOwner(); } finally { ownerRefreshing = null; }
    })();
    return ownerRefreshing;
}
// Al encolar: el dueño recordado, confirmado si hay red (como mucho unos segundos de espera; sin red responde al instante con lo recordado).
function ownerAtQueueTime() {
    return Promise.race([refreshOwner(false), new Promise((resolve) => setTimeout(() => resolve(null), 3000))]).then(() => readOwner());
}

// `evidence`, when present, marks this entry as a two-phase evidence upload
// (compress -> presigned URL -> PUT to R2 -> PATCH the key) instead of a
// plain single fetch -- see queueOfflineEvidence and flushOfflineQueue below.
async function queueOfflineRequest({ url, method, body, description, recordKey, baseline, evidence, rejectable, reportFailed }) {
    const owner = await ownerAtQueueTime();
    return openOfflineDb().then((db) => new Promise((resolve, reject) => {
        const store = db.transaction(OFFLINE_STORE_NAME, 'readwrite').objectStore(OFFLINE_STORE_NAME);
        const entry = {
            url: url ? resolveApiUrl(url) : null, method: method || null, body: body || null,
            description, recordKey: recordKey || null, baseline: baseline || null,
            evidence: evidence || null, queuedAt: new Date().toISOString(),
            // de quién es (ver «DUEÑO» arriba); null solo si este celular aún no sabía quién era: la primera persona que sincronice se la queda
            ownerUserId: owner ? owner.userId : null, ownerClientId: owner ? owner.clientId : null,
            // rejectable: si al reconectar el servidor lo rechaza de verdad (4xx) se quita de la cola y se anota en el registro de "no se aplicó" en vez de trabar todo lo que sigue.
            // reportFailed: una carga por lotes; si el servidor acepta unas filas y rechaza otras, las rechazadas se anotan igual.
            rejectable: !!rejectable, reportFailed: !!reportFailed,
        };
        const addReq = store.add(entry);
        addReq.onsuccess = () => resolve({ ...entry, id: addReq.result });
        addReq.onerror = () => reject(addReq.error);
    }));
}

// Downscales to at most `maxDim` on the longest side and re-encodes as JPEG
// at `quality` -- a phone photo straight from the camera is routinely 3-5
// MB; this is what actually solves the storage problem (GEIPSA alone
// captures up to 110 evidence photos per trip), on top of moving off base64
// entirely. Duplicated from Dashboard.js's own compressImageToBlob rather
// than shared: the App bundles its own separate, smaller set of files (see
// mobile-app/sync-web-assets.js) and never loads Dashboard.js at all.
async function compressImageToBlob(file, maxDim = 1280, quality = 0.7) {
    if (!file.type || !file.type.startsWith('image/')) return file;
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    return blob || file;
}

// Asks the server for a presigned PUT URL (server checks the caller can
// actually edit this field, same canEditField-equivalent gate as every
// other PATCH), then PUTs directly to R2 -- the file bytes never pass
// through this Node server. Returns the short storage key to PATCH onto the
// record. Throws on ANY failure (no network, 403 not authorized, 503 R2 not
// configured yet) -- the caller decides whether that means "queue it for
// later" (see queueOfflineEvidence) or "show a real error".
async function uploadEvidenceNow({ tableKey, recordId, fieldKey }, blob, contentType) {
    const res = await fetch(resolveApiUrl('/api/business/evidence-upload-url'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ tableKey, recordId, fieldKey, contentType }),
    });
    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const err = new Error(body.message || 'evidence-upload-url failed');
        err.status = res.status;
        throw err;
    }
    const { uploadUrl, key } = await res.json();
    const putRes = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: blob });
    if (!putRes.ok) throw new Error('R2 upload failed');
    return key;
}

// The offline-fallback counterpart of uploadEvidenceNow above: stores the
// already-compressed Blob itself in IndexedDB (structured clone handles
// Blob natively, no base64 round-trip needed) instead of the request body,
// so a signal-dead capture in the field still ends up in R2 once the queue
// flushes -- never persisted as base64 in SQLite, online or offline.
function queueOfflineEvidence({ tableKey, recordId, fieldKey, blob, contentType, patchUrl, description, recordKey }) {
    return queueOfflineRequest({
        description, recordKey,
        evidence: { tableKey, recordId, fieldKey, blob, contentType, patchUrl: resolveApiUrl(patchUrl) },
    });
}

// TODA la cola de este celular (de todos los dueños): solo para el envío y la limpieza de este archivo; las pantallas usan listOfflineQueue.
function listAllOfflineQueue() {
    return openOfflineDb().then((db) => new Promise((resolve, reject) => {
        const req = db.transaction(OFFLINE_STORE_NAME, 'readonly').objectStore(OFFLINE_STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    }));
}
// Lo pendiente de la persona que está dentro (y lo heredado sin dueño). Lo de otras cuentas de este celular no se cuenta ni se muestra.
function listOfflineQueue() {
    return listAllOfflineQueue().then((items) => {
        const owner = readOwner();
        return items.filter((i) => isVisibleTo(i, owner));
    });
}

function removeOfflineRequest(id) {
    return openOfflineDb().then((db) => new Promise((resolve, reject) => {
        const tx = db.transaction(OFFLINE_STORE_NAME, 'readwrite');
        tx.objectStore(OFFLINE_STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    }));
}

// How many queued entries exist for this specific record right now -- lets
// a screen show "2 cambios pendientes" on a given row without pulling the
// whole queue apart itself.
function countOfflineQueueForRecord(recordKey) {
    return listOfflineQueue().then((items) => items.filter((i) => i.recordKey === recordKey).length);
}

// Wraps one PATCH/POST attempt. Tries the real network call first; only
// queues it when the request never reached the server at all (fetch()
// throwing -- offline, DNS failure, timeout). A real response from the
// server, even a 4xx/5xx, is returned as-is and NEVER queued -- that's a
// genuine rejection (e.g. "Usted no está habilitado..."), not a
// connectivity problem, and queueing it would just hide the real error
// until it fails again on replay.
async function offlineAwareFetch(url, options, description, recordKey, baseline, extra = {}) {
    const resolvedUrl = resolveApiUrl(url);
    try {
        const res = await fetch(resolvedUrl, options);
        return { ok: res.ok, status: res.status, body: await res.json().catch(() => ({})), queued: false };
    } catch {
        await queueOfflineRequest({ url: resolvedUrl, method: options.method || 'GET', body: options.body || null, description, recordKey, baseline, rejectable: extra.rejectable, reportFailed: extra.reportFailed });
        document.dispatchEvent(new CustomEvent('sgn:offline-queue-changed'));
        return { ok: true, status: 0, body: {}, queued: true };
    }
}

// t()/confirm() come from whichever App screen loaded this file (every
// App*.js declares its own top-level function t(...), which attaches to
// window same as any other top-level function) -- this file never knows
// which screen is running, so it falls back to a plain literal if neither
// exists yet (shouldn't happen in practice: flushOfflineQueue only ever
// actually runs after the screen's own script has finished loading).
function offlineT(key, params) {
    return window.t ? window.t(key, params) : key;
}

// A conflict means someone else genuinely changed this field for real
// while this device had nothing but a local, unconfirmed edit sitting in
// the queue -- ask before silently clobbering their change. Native
// confirm() is a deliberate Fase 3 v1 simplification (a proper in-app
// dialog is a fast follow-up, not a blocker for the underlying mechanism).
function confirmOfflineOverride(conflict) {
    return window.confirm(offlineT('home.offlineConflictConfirm', {
        changedBy: conflict.changedBy || '—',
        field: offlineT(conflict.fieldKey),
    }));
}

// Registro de lo que se guardó sin señal y el servidor NO aplicó al reconectar (solo en este celular, hasta 50): cada pantalla lo muestra y la persona lo descarta cuando ya lo vio.
const REJECTED_KEY = 'sgn_offline_rejected';
function listRejected() {
    const owner = readOwner();
    return readRejectedRaw().filter((e) => isVisibleTo(e, owner)).map(({ ownerUserId, ownerClientId, ...rest }) => rest);
}
function addRejected(entry) {
    const owner = readOwner();
    const mine = (e) => isVisibleTo(e, owner);
    const raw = readRejectedRaw();
    const added = { ...entry, at: new Date().toISOString(), ownerUserId: owner ? owner.userId : null, ownerClientId: owner ? owner.clientId : null };
    // hasta 50 de esta persona; lo de otras cuentas no se toca
    writeRejectedRaw([...raw.filter((e) => !mine(e)), ...[...raw.filter(mine), added].slice(-50)]);
    document.dispatchEvent(new CustomEvent('sgn:offline-rejected'));
}
function clearRejected() {
    const owner = readOwner();
    // solo se descarta lo de la persona que está dentro: el registro de otra cuenta del mismo celular se queda
    writeRejectedRaw(readRejectedRaw().filter((e) => !isVisibleTo(e, owner)));
    document.dispatchEvent(new CustomEvent('sgn:offline-rejected'));
}

let flushInFlight = false;
async function flushOfflineQueue() {
    if (!navigator.onLine || flushInFlight) return;
    flushInFlight = true;
    try {
        // nada que mandar de la persona recordada → ni se pregunta quién es (no hay llamada de red con la cola vacía o ajena)
        const allItems = await listAllOfflineQueue();
        let remembered = readOwner();
        if (!remembered && allItems.length) remembered = await refreshOwner(false); // aún no se sabe quién es (recién entró): se confirma antes de decidir
        if (!allItems.some((i) => isVisibleTo(i, remembered))) return;
        // quién tiene la sesión AHORA: sin sesión (o sin red) no se manda ni se borra nada; lo heredado sin dueño pasa a ser de esta persona
        let owner;
        try { owner = await fetchSessionOwner(); } catch { return; }
        if (!owner) return;
        writeOwner(owner);
        ownerRefreshAt = Date.now();
        await claimAndPurge(owner);
        const items = (await listAllOfflineQueue()).filter((i) => isOwnedBy(i, owner)); // lo de otras cuentas se queda intacto
        for (const item of items) {
            try {
                if (item.evidence) {
                    // Two-phase: upload the already-compressed blob to R2
                    // first, then PATCH the record with the key it gets
                    // back. Re-running the upload on a retry (the PATCH
                    // below failed last time but the upload itself already
                    // succeeded) just overwrites the same deterministic R2
                    // key with identical bytes -- harmless, not a duplicate.
                    const { tableKey, recordId, fieldKey, blob, contentType, patchUrl } = item.evidence;
                    const key = await uploadEvidenceNow({ tableKey, recordId, fieldKey }, blob, contentType);
                    const patchRes = await fetch(resolveApiUrl(patchUrl), {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({ [fieldKey]: key }),
                    });
                    if (!patchRes.ok) break; // real rejection or still flaky -- keep queue order, retry next time
                    await removeOfflineRequest(item.id);
                    continue;
                }
                const bodyObj = item.body ? JSON.parse(item.body) : {};
                if (item.baseline) bodyObj.baseline = item.baseline;
                const res = await fetch(resolveApiUrl(item.url), {
                    method: item.method,
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(bodyObj),
                });
                const resBody = await res.json().catch(() => ({}));
                if (!res.ok && item.rejectable && [400, 403, 404, 409, 422].includes(res.status)) {
                    addRejected({ description: item.description, status: res.status, message: resBody.message || '' });
                    await removeOfflineRequest(item.id);
                    continue;
                }
                if (!res.ok) {
                    // A real rejection surfaced only now that we could
                    // reach the server -- stop here (keep queue order),
                    // rather than silently dropping it; whoever reopens
                    // the record will see the server's real state.
                    break;
                }
                if (item.reportFailed && Array.isArray(resBody.failed) && resBody.failed.length) {
                    addRejected({ description: item.description, status: 200, message: '', failed: resBody.failed.map((x) => ({ n: x.n, message: x.message })), created: (resBody.created || []).length });
                }
                if (resBody.conflictFields?.length) {
                    const overrideKeys = resBody.conflictFields.filter(confirmOfflineOverride).map((c) => c.key);
                    // Fields the user declined to override are simply
                    // dropped -- the newer value on the server wins for
                    // those, which is what "no, don't apply it" means.
                    if (overrideKeys.length) {
                        // Resend just the conflicted fields the user confirmed,
                        // no baseline this time -- checkAndLogFieldChanges
                        // treats an overrideConflicts key as a normal edit of
                        // an existing value from here on (see server.js). If
                        // THIS request itself can't reach the server (signal
                        // dropped again mid-flush), leave the original item
                        // queued so the whole thing retries next time rather
                        // than silently losing the override the user just
                        // confirmed.
                        const overridePatch = {};
                        overrideKeys.forEach((k) => { overridePatch[k] = bodyObj[k]; });
                        const overrideRes = await fetch(resolveApiUrl(item.url), {
                            method: item.method,
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify({ ...overridePatch, overrideConflicts: overrideKeys }),
                        });
                        if (!overrideRes.ok) break;
                    }
                }
                await removeOfflineRequest(item.id);
            } catch {
                break; // still offline/flaky -- retry on the next trigger
            }
        }
    } finally {
        flushInFlight = false;
        document.dispatchEvent(new CustomEvent('sgn:offline-queue-changed'));
    }
}

window.addEventListener('online', () => { refreshOwner(true); flushOfflineQueue(); });
document.addEventListener('DOMContentLoaded', flushOfflineQueue);
setInterval(flushOfflineQueue, 30000);
refreshOwner(true); // quién es la persona de este celular, ahora que se cargó la pantalla (y lo heredado sin dueño pasa a ser suyo)

// Mete una petición directo a la cola (sin probar la red antes): las evidencias que siguen a un reporte se mandan así, en el mismo orden, para que no lleguen antes que el reporte ni se pierdan si se cierra la pantalla.
async function queueRequest(args) {
    const entry = await queueOfflineRequest(args);
    document.dispatchEvent(new CustomEvent('sgn:offline-queue-changed'));
    return entry;
}

window.SgnOfflineSync = {
    offlineAwareFetch,
    queueRequest,
    listOfflineQueue,
    refreshOwner,
    forgetOwner,
    countOfflineQueueForRecord,
    flushOfflineQueue,
    compressImageToBlob,
    uploadEvidenceNow,
    queueOfflineEvidence,
    listRejected,
    clearRejected,
};
