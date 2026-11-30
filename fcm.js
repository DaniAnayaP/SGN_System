'use strict';
// ---------------------------------------------------------------------------
// Avisos a la App de Android por Firebase Cloud Messaging (Conecta, etapa 6). Es el «cartero» que hace falta para que una llamada suene con la App CERRADA: el aviso del navegador (Web Push, etapa 3)
// no despierta una App instalada, Firebase sí. Aquí solo vive el envío; qué se avisa, a quién y cuándo lo decide push.js.
//
// Cómo se prende: la administración crea un proyecto en Firebase (console.firebase.google.com), baja la «llave de cuenta de servicio» (Configuración del proyecto › Cuentas de servicio › Generar nueva
// clave privada) y pega TODO el contenido del archivo .json en la variable FIREBASE_SERVICE_ACCOUNT de Railway (también vale en base64). Sin esa variable el sistema funciona igual: simplemente no manda nada a la App.
//
// Se usa la API v1 de FCM: se firma un permiso (JWT RS256) con la llave de la cuenta, se cambia por un token de acceso (dura 1 hora y se guarda) y con él se manda cada mensaje. Sin librerías nuevas.
// Los mensajes son SOLO de datos (la App arma la notificación o el timbre ella misma), de prioridad alta cuando son urgentes (llamadas).
// Para pruebas: SGN_FCM_TOKEN_URL y SGN_FCM_API cambian las direcciones (un Firebase de mentiras en la computadora).
// ---------------------------------------------------------------------------
const crypto = require('crypto');

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const tokenUrl = () => process.env.SGN_FCM_TOKEN_URL || 'https://oauth2.googleapis.com/token';
const apiBase = () => process.env.SGN_FCM_API || 'https://fcm.googleapis.com';
const TIMEOUT_MS = 10000;

let cachedRaw = null;
let cachedAccount = null;
// { projectId, email, key } o null si no hay (o no sirve) la llave
function account() {
    const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
    if (raw === cachedRaw) return cachedAccount;
    cachedRaw = raw;
    cachedAccount = null;
    if (!raw) return null;
    try {
        const text = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
        const json = JSON.parse(text);
        if (json && typeof json.project_id === 'string' && typeof json.client_email === 'string' && typeof json.private_key === 'string' && json.private_key.includes('PRIVATE KEY')) {
            cachedAccount = { projectId: json.project_id, email: json.client_email, key: json.private_key };
        } else console.error('[firebase] FIREBASE_SERVICE_ACCOUNT no trae project_id, client_email y private_key.');
    } catch (err) {
        console.error('[firebase] FIREBASE_SERVICE_ACCOUNT no se pudo leer (¿pegaste todo el .json?):', err.message);
    }
    return cachedAccount;
}
const configured = () => !!account();
const status = () => { const a = account(); return { configured: !!a, projectId: a ? a.projectId : '' }; };

const b64url = (input) => Buffer.from(input).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
function signedJwt(acct, nowSec) {
    const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = b64url(JSON.stringify({ iss: acct.email, scope: SCOPE, aud: tokenUrl(), iat: nowSec, exp: nowSec + 3600 }));
    const sign = crypto.createSign('RSA-SHA256');
    sign.update(`${head}.${claim}`);
    return `${head}.${claim}.${b64url(sign.sign(acct.key))}`;
}

async function fetchJson(url, options) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
        const res = await fetch(url, { ...options, signal: ctl.signal });
        const text = await res.text();
        let json = null;
        try { json = text ? JSON.parse(text) : null; } catch { json = null; }
        return { status: res.status, json, text };
    } finally { clearTimeout(timer); }
}

let access = { token: '', until: 0, forAccount: '' };
async function accessToken(force) {
    const acct = account();
    if (!acct) throw new Error('FCM sin configurar');
    const now = Date.now();
    if (!force && access.token && access.forAccount === acct.email && access.until - 60000 > now) return access.token;
    const body = new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signedJwt(acct, Math.floor(now / 1000)) });
    const res = await fetchJson(tokenUrl(), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() });
    if (res.status !== 200 || !res.json || !res.json.access_token) throw new Error(`Firebase no dio permiso (${res.status})`);
    access = { token: res.json.access_token, until: now + (Number(res.json.expires_in) || 3600) * 1000, forAccount: acct.email };
    return access.token;
}

// ¿Firebase dice que el celular ya no existe (se desinstaló la App, se reinició el token)?
function isGone(res) {
    if (res.status === 404) return true;
    const err = res.json && res.json.error;
    if (!err) return false;
    if (err.status === 'NOT_FOUND') return true;
    const details = Array.isArray(err.details) ? err.details : [];
    if (details.some((d) => d && (d.errorCode === 'UNREGISTERED' || (d.errorCode === 'INVALID_ARGUMENT' && /registration token/i.test(String(err.message || '')))))) return true;
    return res.status === 400 && /registration token is not a valid|not a valid FCM registration token/i.test(String(err.message || ''));
}

// message: { data: { texto: texto }, priority: 'high' | 'normal', ttlSeconds }. Devuelve { ok: true } | { gone: true } | { error: 'texto' }
async function send(deviceToken, message) {
    const acct = account();
    if (!acct) return { error: 'sin configurar' };
    const data = {};
    Object.entries(message.data || {}).forEach(([k, v]) => { if (v !== undefined && v !== null) data[k] = String(v); });
    const payload = JSON.stringify({ message: { token: deviceToken, data, android: { priority: message.priority === 'high' ? 'HIGH' : 'NORMAL', ttl: `${Math.max(0, Math.round(Number(message.ttlSeconds) || 3600))}s` } } });
    const url = `${apiBase()}/v1/projects/${encodeURIComponent(acct.projectId)}/messages:send`;
    try {
        for (let attempt = 0; attempt < 2; attempt += 1) {
            const token = await accessToken(attempt > 0);
            const res = await fetchJson(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: payload });
            if (res.status === 200) return { ok: true };
            if (res.status === 401 && attempt === 0) continue; // el permiso venció: se pide otro y se reintenta una vez
            if (isGone(res)) return { gone: true };
            return { error: `${res.status} ${String((res.json && res.json.error && res.json.error.message) || res.text || '').slice(0, 100)}` };
        }
    } catch (err) {
        return { error: String(err && err.message || err).slice(0, 100) };
    }
    return { error: 'sin respuesta' };
}

module.exports = { configured, status, send };
