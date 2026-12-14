'use strict';
// ---------------------------------------------------------------------------
// Avisos al celular (Conecta, etapa 3): el envío de avisos Web Push (VAPID) a los celulares y navegadores que cada persona activó. Aquí vive todo lo genérico: las llaves del servidor, los
// aparatos de cada persona, qué avisos quiere (por categoría), el horario silencioso y el envío con limpieza de aparatos que ya no existen. De DÓNDE salen los avisos (mensajes, comunicados,
// autorizaciones, alertas de activos, planes) lo decide server.js, que llama a notify() con el texto ya armado.
//
// Reglas (Daniel, 2026-11-30): texto corto en la pantalla bloqueada (nombre y primeras palabras; lo demás solo dentro del sistema); horario silencioso de fábrica de 10 pm a 6 am donde lo
// demás espera a que termine; solo las alertas de activos son obligatorias (no se apagan) y, junto con lo marcado Urgente, suenan aunque sea horario silencioso; nunca se repite un aviso.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const net = require('net');
const webpush = require('web-push');
const { db } = require('./db');
const presence = require('./presence');
const fcm = require('./fcm');

// Las categorías que cada persona puede prender o apagar. mandatory = no se puede apagar.
const CATEGORIES = [
    { key: 'messages', mandatory: false },      // mensajes de chats, grupos y canales
    { key: 'mentions', mandatory: false },      // @menciones (por nombre o @todos)
    { key: 'announcements', mandatory: false }, // comunicados y sus recordatorios
    { key: 'calls', mandatory: false },         // llamadas entrantes (suenan aunque sea horario silencioso) y llamadas perdidas
    { key: 'meetings', mandatory: false },      // invitaciones y recordatorios de reuniones
    { key: 'authorize', mandatory: false },     // algo que espera mi autorización
    { key: 'requests', mandatory: false },      // la respuesta a lo que yo pedí
    { key: 'alerts', mandatory: true },         // alertas de activos (mantenimiento, calibración, límites): obligatorias
    { key: 'plans', mandatory: false },         // planes de trabajo (te compartieron uno, te mencionaron, vence algo)
    { key: 'notices', mandatory: false },       // otros avisos del sistema (cambios que sigues, soporte)
];
const DEFAULT_TZ = 'America/Mexico_City';
const LIMITS = { devicesPerUser: 10, label: 60, body: 140, title: 60, maxFailures: 8, pendingHours: 36, digestAfter: 3, sentDays: 45, tokenMin: 40, tokenMax: 4096, callTokenSeconds: 180 };

const STRINGS = {
    es: { testTitle: 'Avisos activados', testBody: 'Así llegarán tus avisos a este aparato.', digestTitle: 'SGN', digestBody: (n) => `Tienes ${n} avisos nuevos` },
    en: { testTitle: 'Notifications on', testBody: 'This is how your notifications will reach this device.', digestTitle: 'SGN', digestBody: (n) => `You have ${n} new notifications` },
};
const LANGS = ['es', 'en'];
const lang = (value) => (LANGS.includes(value) ? value : 'es');
const nowStamp = () => new Date().toISOString().replace('T', ' ').replace('Z', '');
const clip = (value, max) => { const chars = Array.from(String(value == null ? '' : value).replace(/\s+/g, ' ').trim()); return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : chars.join(''); };
const pick = (value, l) => (value && typeof value === 'object' ? (value[l] != null ? value[l] : value.es) : value);

// ---- a QUÉ servidores se puede mandar un aviso (revisión de seguridad 2026-12-10: SSRF ciego) ----------------------------------------------------------------
// El navegador manda la URL (endpoint) de su servicio de avisos y este servidor la llama: sin revisarla, una cuenta podía apuntarla a un servidor interno o a cualquier sitio y usar
// «Probar aviso» como sonda. Solo se aceptan los servicios de avisos reales de los navegadores (https, puerto 443, sin usuario ni clave, sin IP ni nombres internos).
// Con SGN_PUSH_SINK (pruebas: nada sale de la máquina) se saltan solo los nombres de la lista; las demás reglas siguen.
const PUSH_HOSTS = new Set(['fcm.googleapis.com', 'android.googleapis.com', 'updates.push.services.mozilla.com', 'push.services.mozilla.com', 'web.push.apple.com']);
const PUSH_HOST_SUFFIXES = ['.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com'];
function isAllowedPushEndpoint(endpoint) {
    if (typeof endpoint !== 'string' || endpoint.length > 700) return false;
    let u;
    try { u = new URL(endpoint); } catch { return false; }
    if (u.protocol !== 'https:' || u.username || u.password) return false;
    if (u.port && u.port !== '443') return false;
    const host = u.hostname.toLowerCase().replace(/\.$/, '');
    if (!host || host.includes(':') || host.startsWith('[') || net.isIP(host) || host === 'localhost' || !/^[a-z0-9.-]+$/.test(host) || !host.includes('.')) return false;
    if (process.env.SGN_PUSH_SINK) return true;
    return PUSH_HOSTS.has(host) || PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length);
}
const pushSkippedAt = new Map();
function noteSkippedEndpoint(id) {
    const last = pushSkippedAt.get(id) || 0;
    if (Date.now() - last < 3600000) return;
    if (pushSkippedAt.size > 500) pushSkippedAt.clear();
    pushSkippedAt.set(id, Date.now());
    console.warn('[avisos celular] aparato ' + id + ': su servicio de avisos no está en la lista permitida, no se le manda nada');
}

// ---- el envío (se puede cambiar para las pruebas) ----------------------------------------------------------------------------------------------------
let sender = (subscription, payload, options) => webpush.sendNotification(subscription, payload, options);
function setSender(fn) { sender = fn; }
let ready = false;
// Las llaves del servidor: se generan solas la primera vez y se guardan; con ellas el aparato sabe que los avisos vienen de este sistema.
function init() {
    if (ready) return;
    let row = db.prepare('SELECT * FROM push_vapid WHERE id = 1').get();
    if (!row) {
        const keys = webpush.generateVAPIDKeys();
        db.prepare('INSERT INTO push_vapid (id, public_key, private_key, created_at) VALUES (1, ?, ?, ?)').run(keys.publicKey, keys.privateKey, nowStamp());
        row = db.prepare('SELECT * FROM push_vapid WHERE id = 1').get();
    }
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://sgnsystem-production.up.railway.app', row.public_key, row.private_key);
    ready = true;
}
// Un envío suelto (lo usa «Mi cartera», endPersonsPush.js, para los teléfonos de las PERSONAS: otra tabla de aparatos, el mismo motor y las mismas llaves). Lanza lo que lance el envío (statusCode 404/410 = el aparato ya no existe).
function sendRaw(subscription, payload, options) { init(); return sender(subscription, payload, options); }
function publicKey() { init(); return db.prepare('SELECT public_key AS key FROM push_vapid WHERE id = 1').get().key; }

// ---- preferencias ------------------------------------------------------------------------------------------------------------------------------------
const validTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const validTz = (v) => { if (typeof v !== 'string' || !v || v.length > 64) return false; try { new Intl.DateTimeFormat('en', { timeZone: v }); return true; } catch { return false; } };
function getPrefs(userId) {
    const row = db.prepare('SELECT * FROM push_prefs WHERE user_id = ?').get(userId);
    let stored = {};
    try { stored = JSON.parse(row ? row.categories_json : '{}') || {}; } catch { stored = {}; }
    const categories = {};
    CATEGORIES.forEach((c) => { categories[c.key] = c.mandatory ? true : stored[c.key] !== false; });
    return {
        categories, quiet: { on: row ? row.quiet_on === 1 : true, from: row ? row.quiet_from : '22:00', to: row ? row.quiet_to : '06:00' },
        tz: row && validTz(row.tz) ? row.tz : '', lang: lang(row ? row.lang : 'es'), baselinedAt: row ? row.baselined_at : null,
    };
}
function ensurePrefsRow(userId) { db.prepare('INSERT OR IGNORE INTO push_prefs (user_id, updated_at) VALUES (?, ?)').run(userId, nowStamp()); }
// patch: { categories: { key: boolean }, quiet: { on, from, to }, tz, lang }. Lo que no viene o no vale se ignora; las categorías obligatorias no se apagan.
function savePrefs(userId, patch) {
    const p = patch && typeof patch === 'object' ? patch : {};
    ensurePrefsRow(userId);
    const current = getPrefs(userId);
    const categories = { ...current.categories };
    if (p.categories && typeof p.categories === 'object') CATEGORIES.forEach((c) => { if (!c.mandatory && typeof p.categories[c.key] === 'boolean') categories[c.key] = p.categories[c.key]; });
    const q = p.quiet && typeof p.quiet === 'object' ? p.quiet : {};
    const quiet = { on: typeof q.on === 'boolean' ? q.on : current.quiet.on, from: validTime(q.from) ? q.from : current.quiet.from, to: validTime(q.to) ? q.to : current.quiet.to };
    db.prepare('UPDATE push_prefs SET categories_json = ?, quiet_on = ?, quiet_from = ?, quiet_to = ?, tz = ?, lang = ?, updated_at = ? WHERE user_id = ?')
        .run(JSON.stringify(categories), quiet.on ? 1 : 0, quiet.from, quiet.to, validTz(p.tz) ? p.tz : current.tz, LANGS.includes(p.lang) ? p.lang : current.lang, nowStamp(), userId);
    return getPrefs(userId);
}
function setBaseline(userId) {
    ensurePrefsRow(userId);
    db.prepare('UPDATE push_prefs SET baselined_at = ? WHERE user_id = ?').run(nowStamp(), userId);
}

// ---- horario silencioso ------------------------------------------------------------------------------------------------------------------------------
function localMinutes(tz, ms) {
    const parts = (zone) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
    let p;
    try { p = parts(tz || DEFAULT_TZ); } catch { p = parts(DEFAULT_TZ); }
    return Number(p.find((x) => x.type === 'hour').value) * 60 + Number(p.find((x) => x.type === 'minute').value);
}
const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
function inQuiet(prefs, ms) {
    if (!prefs.quiet.on) return false;
    const from = toMinutes(prefs.quiet.from);
    const to = toMinutes(prefs.quiet.to);
    if (from === to) return false;
    const now = localMinutes(prefs.tz, ms == null ? Date.now() : ms);
    return from < to ? (now >= from && now < to) : (now >= from || now < to);
}

// ---- aparatos ----------------------------------------------------------------------------------------------------------------------------------------
function platformOf(ua) {
    const u = String(ua || '');
    if (/iPhone|iPad|iPod/i.test(u)) return 'ios';
    if (/Android/i.test(u)) return 'android';
    if (/Windows|Macintosh|Linux|CrOS/i.test(u)) return 'desktop';
    return '';
}
// Guarda (o actualiza) el aparato. Devuelve { id, first } donde first = esta persona no tenía ningún aparato antes (el servidor entonces «pone al día» lo que ya existe para no avisarle de lo viejo).
function saveSubscription(user, subscription, meta) {
    const s = subscription && typeof subscription === 'object' ? subscription : {};
    const keys = s.keys && typeof s.keys === 'object' ? s.keys : {};
    if (typeof s.endpoint === 'string' && /^https:\/\/[^\s]{8,}$/.test(s.endpoint) && s.endpoint.length <= 700 && !isAllowedPushEndpoint(s.endpoint)) return { error: 'PUSH_ENDPOINT_INVALID' };
    if (typeof s.endpoint !== 'string' || !/^https:\/\/[^\s]{8,}$/.test(s.endpoint) || s.endpoint.length > 700 || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string' || keys.p256dh.length > 200 || keys.auth.length > 100) return { error: 'PUSH_SUBSCRIPTION_INVALID' };
    const m = meta && typeof meta === 'object' ? meta : {};
    const first = db.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?').get(user.userId).n === 0;
    const label = clip(m.label, LIMITS.label);
    const platform = platformOf(m.userAgent);
    const existing = db.prepare('SELECT id FROM push_subscriptions WHERE endpoint = ?').get(s.endpoint);
    let id;
    if (existing) {
        db.prepare('UPDATE push_subscriptions SET user_id = ?, client_id = ?, p256dh = ?, auth = ?, label = ?, platform = ?, failures = 0, last_error = \'\' WHERE id = ?').run(user.userId, user.clientId == null ? null : user.clientId, keys.p256dh, keys.auth, label, platform, existing.id);
        id = existing.id;
    } else {
        id = Number(db.prepare('INSERT INTO push_subscriptions (user_id, client_id, endpoint, p256dh, auth, label, platform, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(user.userId, user.clientId == null ? null : user.clientId, s.endpoint, keys.p256dh, keys.auth, label, platform, nowStamp()).lastInsertRowid);
        const extra = db.prepare('SELECT id FROM push_subscriptions WHERE user_id = ? ORDER BY id DESC LIMIT -1 OFFSET ?').all(user.userId, LIMITS.devicesPerUser);
        extra.forEach((r) => db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(r.id));
    }
    ensurePrefsRow(user.userId);
    if (LANGS.includes(m.lang) || validTz(m.tz)) savePrefs(user.userId, { tz: m.tz, lang: m.lang });
    return { id, first };
}
function listWebDevices(userId, currentEndpoint) {
    return db.prepare('SELECT id, endpoint, label, platform, created_at AS createdAt, last_ok_at AS lastOkAt, failures FROM push_subscriptions WHERE user_id = ? ORDER BY id').all(userId)
        .map((d) => ({ id: d.id, label: d.label, platform: d.platform, createdAt: d.createdAt, lastOkAt: d.lastOkAt || '', failing: d.failures > 0, current: !!currentEndpoint && d.endpoint === currentEndpoint }));
}
function removeWebDevice(userId, id) { return db.prepare('DELETE FROM push_subscriptions WHERE id = ? AND user_id = ?').run(Number(id) || 0, userId).changes > 0; }
const hasDevices = (userId) => !!db.prepare('SELECT 1 FROM push_subscriptions WHERE user_id = ? LIMIT 1').get(userId) || !!db.prepare('SELECT 1 FROM push_native_devices WHERE user_id = ? LIMIT 1').get(userId);
const usersWithDevices = () => db.prepare('SELECT user_id AS userId, client_id AS clientId FROM push_subscriptions UNION SELECT user_id AS userId, client_id AS clientId FROM push_native_devices').all();

// ---- celulares con la App de Android (Firebase, etapa 6) ---------------------------------------------------------------------------------------------
// meta: { token, label, appVersion, lang, tz }. El token lo da Firebase al celular; si otra persona entra en ese mismo celular, el token pasa a ella. Devuelve { id, first } como saveSubscription.
function saveNativeDevice(user, meta) {
    const m = meta && typeof meta === 'object' ? meta : {};
    const token = typeof m.token === 'string' ? m.token.trim() : '';
    if (token.length < LIMITS.tokenMin || token.length > LIMITS.tokenMax || /\s/.test(token)) return { error: 'PUSH_NATIVE_TOKEN_INVALID' };
    const first = !hasDevices(user.userId);
    const label = clip(m.label, LIMITS.label);
    const version = clip(m.appVersion, 20);
    const existing = db.prepare('SELECT id FROM push_native_devices WHERE token = ?').get(token);
    let id;
    if (existing) {
        db.prepare('UPDATE push_native_devices SET user_id = ?, client_id = ?, label = ?, app_version = ?, failures = 0, last_error = \'\' WHERE id = ?').run(user.userId, user.clientId == null ? null : user.clientId, label, version, existing.id);
        id = existing.id;
    } else {
        id = Number(db.prepare('INSERT INTO push_native_devices (user_id, client_id, token, label, app_version, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(user.userId, user.clientId == null ? null : user.clientId, token, label, version, nowStamp()).lastInsertRowid);
        const extra = db.prepare('SELECT id FROM push_native_devices WHERE user_id = ? ORDER BY id DESC LIMIT -1 OFFSET ?').all(user.userId, LIMITS.devicesPerUser);
        extra.forEach((r) => db.prepare('DELETE FROM push_native_devices WHERE id = ?').run(r.id));
    }
    ensurePrefsRow(user.userId);
    if (LANGS.includes(m.lang) || validTz(m.tz)) savePrefs(user.userId, { tz: m.tz, lang: m.lang });
    return { id, first };
}
// El celular ya no quiere avisos (cerró sesión, los apagó): solo se quita si el token es de esa persona.
const removeNativeByToken = (userId, token) => db.prepare('DELETE FROM push_native_devices WHERE token = ? AND user_id = ?').run(String(token || ''), userId).changes > 0;
// Mis aparatos: los de navegador (id numérico) y los de la App (id «n12»), todos juntos.
function listDevices(userId, currentEndpoint, currentToken) {
    const natives = db.prepare('SELECT id, token, label, platform, created_at AS createdAt, last_ok_at AS lastOkAt, failures FROM push_native_devices WHERE user_id = ? ORDER BY id').all(userId)
        .map((d) => ({ id: `n${d.id}`, label: d.label || 'Android', platform: d.platform, native: true, createdAt: d.createdAt, lastOkAt: d.lastOkAt || '', failing: d.failures > 0, current: !!currentToken && d.token === currentToken }));
    return [...listWebDevices(userId, currentEndpoint), ...natives];
}
function removeDevice(userId, id) {
    const text = String(id || '');
    if (/^n\d+$/.test(text)) return db.prepare('DELETE FROM push_native_devices WHERE id = ? AND user_id = ?').run(Number(text.slice(1)), userId).changes > 0;
    return removeWebDevice(userId, id);
}

// ---- «Rechazar» desde el timbre sin abrir la App --------------------------------------------------------------------------------------------------------
// El timbre trae un permiso de un solo uso (llamada + persona + vencimiento, firmado con el secreto del servidor): la App, aun cerrada, lo manda y el servidor rechaza la llamada por esa persona.
function callTokenKey() { init(); return crypto.createHash('sha256').update(`native-call:${db.prepare('SELECT private_key AS k FROM push_vapid WHERE id = 1').get().k}`).digest(); }
const callTokenSig = (text) => crypto.createHmac('sha256', callTokenKey()).update(text).digest('base64url');
function makeCallToken(callId, userId, seconds) {
    const text = `${Number(callId)}.${Number(userId)}.${Math.floor(Date.now() / 1000) + (seconds || LIMITS.callTokenSeconds)}`;
    return `${text}.${callTokenSig(text)}`;
}
// → { callId, userId } o null (mal firmado, vencido o con otra forma)
function verifyCallToken(token) {
    const m = /^(\d{1,12})\.(\d{1,12})\.(\d{9,12})\.([A-Za-z0-9_-]{43})$/.exec(String(token || ''));
    if (!m) return null;
    const expected = Buffer.from(callTokenSig(`${m[1]}.${m[2]}.${m[3]}`));
    const given = Buffer.from(m[4]);
    if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
    if (Number(m[3]) < Math.floor(Date.now() / 1000)) return null;
    return { callId: Number(m[1]), userId: Number(m[2]) };
}

// ---- envío -------------------------------------------------------------------------------------------------------------------------------------------
async function deliverWeb(userId, l, message) {
    const subs =db.prepare('SELECT * FROM push_subscriptions WHERE user_id = ?').all(userId);
    if (!subs.length) return 0;
    const payload = JSON.stringify({ title: clip(pick(message.title, l), LIMITS.title), body: clip(pick(message.body, l), LIMITS.body), url: message.url || '/', tag: message.tag || '', urgent: !!message.urgent, category: message.category || '' });
    let ok = 0;
    await Promise.all(subs.map(async (s) => {
        if (!isAllowedPushEndpoint(s.endpoint)) { noteSkippedEndpoint(s.id); return; } // guardada antes de esta regla (o a mano en la base): no se manda y tampoco se borra
        try {
            await sender({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: message.urgent ? 86400 : 6 * 3600, urgency: message.urgent ? 'high' : 'normal' });
            db.prepare('UPDATE push_subscriptions SET last_ok_at = ?, failures = 0, last_error = \'\' WHERE id = ?').run(nowStamp(), s.id);
            ok += 1;
        } catch (err) {
            const code = err && err.statusCode;
            if (code === 404 || code === 410) { db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(s.id); return; } // el aparato ya no existe (desinstaló, quitó el permiso)
            const failures = s.failures + 1;
            if (failures >= LIMITS.maxFailures) db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(s.id);
            else db.prepare('UPDATE push_subscriptions SET failures = ?, last_error = ? WHERE id = ?').run(failures, clip(`${code || ''} ${err && err.message}`, 120), s.id);
        }
    }));
    return ok;
}
// El mismo aviso para la App de Android (Firebase): solo datos; la App arma la notificación (o el timbre de llamada, si trae message.call = { id, media, caller, label, ringSeconds }).
function nativeData(userId, l, message) {
    const data = { type: 'notice', title: clip(pick(message.title, l), LIMITS.title), body: clip(pick(message.body, l), LIMITS.body), url: message.url || '/', tag: message.tag || '', category: message.category || '', urgent: message.urgent ? '1' : '0' };
    if (message.call) {
        const c = message.call;
        Object.assign(data, { type: 'call', callId: String(c.id), media: c.media === 'video' ? 'video' : 'audio', caller: clip(c.caller, 60), label: clip(c.label, 60), ringSeconds: String(Math.max(1, Number(c.ringSeconds) || 45)), declineToken: makeCallToken(c.id, userId, LIMITS.callTokenSeconds), urgent: '1' });
    }
    return data;
}
function noteNativeResult(device, result) {
    if (result.ok) { db.prepare('UPDATE push_native_devices SET last_ok_at = ?, failures = 0, last_error = \'\' WHERE id = ?').run(nowStamp(), device.id); return true; }
    if (result.gone) { db.prepare('DELETE FROM push_native_devices WHERE id = ?').run(device.id); return false; } // la App se desinstaló o Firebase le cambió el token
    const failures = device.failures + 1;
    if (failures >= LIMITS.maxFailures) db.prepare('DELETE FROM push_native_devices WHERE id = ?').run(device.id);
    else db.prepare('UPDATE push_native_devices SET failures = ?, last_error = ? WHERE id = ?').run(failures, clip(result.error, 120), device.id);
    return false;
}
async function deliverNative(userId, l, message) {
    if (!fcm.configured()) return 0;
    const devices = db.prepare('SELECT * FROM push_native_devices WHERE user_id = ?').all(userId);
    if (!devices.length) return 0;
    const data = nativeData(userId, l, message);
    const urgent = !!message.urgent || !!message.call;
    const ttlSeconds = message.call ? Math.max(1, Number(message.call.ringSeconds) || 45) : (urgent ? 86400 : 6 * 3600);
    let ok = 0;
    await Promise.all(devices.map(async (d) => { if (noteNativeResult(d, await fcm.send(d.token, { data, priority: urgent ? 'high' : 'normal', ttlSeconds }))) ok += 1; }));
    return ok;
}
async function deliver(userId, l, message) {
    const [web, native] = await Promise.all([deliverWeb(userId, l, message), deliverNative(userId, l, message)]);
    return web + native;
}
// La llamada ya no suena (la contestó alguien, la cortó quien llamó, se acabó el tiempo, la rechacé): a la App de esas personas se le avisa que apague el timbre. Solo la App; no pasa por preferencias ni horarios.
function callEnded(userIds, callId) {
    if (!fcm.configured()) return;
    const ids = Array.from(new Set(userIds || [])).filter((id) => Number.isInteger(id));
    ids.forEach((userId) => {
        db.prepare('SELECT * FROM push_native_devices WHERE user_id = ?').all(userId).forEach((d) => {
            fcm.send(d.token, { data: { type: 'call-end', callId: String(callId) }, priority: 'high', ttlSeconds: 60 }).then((r) => noteNativeResult(d, r)).catch(() => {});
        });
    });
}
// message: { category, title, body (texto o { es, en }), url, tag, urgent, key }. key = no repetir nunca el mismo aviso a la misma persona.
// Devuelve qué pasó: { sent }, { queued }, o { skipped: 'category' | 'off' | 'nodevice' | 'dup' }. El envío corre solo, sin esperar.
function notify(userId, message) {
    const category = CATEGORIES.find((c) => c.key === message.category);
    if (!category) return { skipped: 'category' };
    if (!hasDevices(userId)) return { skipped: 'nodevice' };
    const prefs = getPrefs(userId);
    if (!prefs.categories[message.category]) { if (message.key) markSent(userId, [message.key]); return { skipped: 'off' }; } // apagado: se da por avisado, para que al volver a prenderlo no llegue todo lo viejo junto
    if (message.key && db.prepare('INSERT OR IGNORE INTO push_sent (user_id, key, sent_at) VALUES (?, ?, ?)').run(userId, String(message.key).slice(0, 200), nowStamp()).changes === 0) return { skipped: 'dup' };
    const bypass = !!message.urgent || category.mandatory;
    // «No molestar»: todo espera (menos lo obligatorio); si no, el horario silencioso detiene lo que no es urgente
    if (!category.mandatory && presence.isDnd(userId) || (!bypass && inQuiet(prefs, Date.now()))) {
        db.prepare('INSERT INTO push_pending (user_id, category, title, body, url, tag, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(userId, message.category, clip(pick(message.title, prefs.lang), LIMITS.title), clip(pick(message.body, prefs.lang), LIMITS.body), message.url || '/', message.tag || '', nowStamp());
        return { queued: true };
    }
    deliver(userId, prefs.lang, message).catch((err) => console.error('[avisos celular] no se pudo enviar:', err && err.message));
    return { sent: true };
}
// Aviso de prueba: va a todos los aparatos de la persona aunque sea horario silencioso; cuenta cuántos lo recibieron.
async function sendTest(userId) {
    const prefs = getPrefs(userId);
    const s = STRINGS[prefs.lang];
    return deliver(userId, prefs.lang, { category: 'notices', title: s.testTitle, body: s.testBody, url: '/', tag: 'sgn-test', urgent: true });
}
// Lo que esperó al horario silencioso: cuando termina, se manda (hasta 3 por separado; si hay más, uno solo que dice cuántos).
function flushPending() {
    const users = db.prepare('SELECT DISTINCT user_id AS userId FROM push_pending').all();
    const cutoff = new Date(Date.now() - LIMITS.pendingHours * 3600000).toISOString().replace('T', ' ').replace('Z', '');
    users.forEach(({ userId }) => {
        const prefs = getPrefs(userId);
        if (inQuiet(prefs, Date.now()) || presence.isDnd(userId)) return;
        const rows = db.prepare('SELECT * FROM push_pending WHERE user_id = ? ORDER BY id').all(userId);
        db.prepare('DELETE FROM push_pending WHERE user_id = ?').run(userId);
        const fresh = rows.filter((r) => r.created_at >= cutoff);
        if (!fresh.length) return;
        if (fresh.length <= LIMITS.digestAfter) fresh.forEach((r) => deliver(userId, prefs.lang, { category: r.category, title: r.title, body: r.body, url: r.url, tag: r.tag }).catch(() => {}));
        else deliver(userId, prefs.lang, { category: 'notices', title: STRINGS[prefs.lang].digestTitle, body: STRINGS[prefs.lang].digestBody(fresh.length), url: '/', tag: 'sgn-digest' }).catch(() => {});
    });
    db.prepare('DELETE FROM push_pending WHERE created_at < ?').run(cutoff);
}
// Marcar como ya avisado (sin avisar): al activar el primer aparato, lo que ya existía no se manda.
function markSent(userId, keys) {
    const insert = db.prepare('INSERT OR IGNORE INTO push_sent (user_id, key, sent_at) VALUES (?, ?, ?)');
    const stamp = nowStamp();
    db.transaction(() => keys.forEach((k) => insert.run(userId, String(k).slice(0, 200), stamp)))();
}
function pruneSent() {
    db.prepare('DELETE FROM push_sent WHERE sent_at < ?').run(new Date(Date.now() - LIMITS.sentDays * 86400000).toISOString().replace('T', ' ').replace('Z', ''));
    db.prepare('DELETE FROM push_subscriptions WHERE user_id NOT IN (SELECT id FROM users)').run();
    db.prepare('DELETE FROM push_native_devices WHERE user_id NOT IN (SELECT id FROM users)').run();
}

module.exports = { sendRaw, isAllowedPushEndpoint, CATEGORIES, LIMITS, init, publicKey, setSender, getPrefs, savePrefs, setBaseline, inQuiet, saveSubscription, saveNativeDevice, removeNativeByToken, listDevices, removeDevice, hasDevices, usersWithDevices, notify, callEnded, makeCallToken, verifyCallToken, sendTest, flushPending, markSent, pruneSent, clip };
