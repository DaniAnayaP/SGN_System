'use strict';
// ---------------------------------------------------------------------------
// Llamadas de Conecta (etapa 4): el cliente de la API de Daily (https://docs.daily.co/reference/rest-api). Daily pone las salas de voz y video; este sistema decide quién entra (cada persona recibe un
// «token» propio de la sala, que vence) y cuenta los minutos. La llave de la cuenta de Daily vive en la variable de entorno DAILY_API_KEY (Railway); sin ella las llamadas dicen «todavía no están configuradas».
// Pruebas: con SGN_DAILY_MOCK=1 no se llama a Daily; las salas son https://mock.daily.test/<nombre>, los tokens son falsos y cada llamada se anota en SGN_DAILY_MOCK_LOG (si existe).
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const fs = require('fs');

const API = 'https://api.daily.co/v1';
const TIMEOUT_MS = 12000;
const mock = () => process.env.SGN_DAILY_MOCK === '1';
const configured = () => mock() || !!String(process.env.DAILY_API_KEY || '').trim();
const logMock = (entry) => { if (process.env.SGN_DAILY_MOCK_LOG) { try { fs.appendFileSync(process.env.SGN_DAILY_MOCK_LOG, `${JSON.stringify(entry)}\n`); } catch { /* sin bitácora */ } } };

async function request(method, path, body) {
    const res = await fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${String(process.env.DAILY_API_KEY).trim()}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(out.info || out.error || `Daily respondió ${res.status}`); err.statusCode = res.status; err.provider = out; throw err; }
    return out;
}
const nowSec = () => Math.floor(Date.now() / 1000);
// Un nombre de sala que nadie puede adivinar (la sala es privada: además hace falta un token para entrar).
const roomName = () => `sgn-${crypto.randomBytes(10).toString('hex')}`;

// Crea una sala privada que se cierra sola a las expSeconds. audioOnly: solo voz (se factura a la tarifa de audio y no deja prender cámara ni compartir pantalla).
async function createRoom({ expSeconds, maxParticipants, audioOnly }) {
    const name = roomName();
    if (mock()) { logMock({ op: 'createRoom', name, audioOnly: !!audioOnly, maxParticipants }); return { name, url: `https://mock.daily.test/${name}` }; }
    const properties = { exp: nowSec() + Math.max(300, Math.round(expSeconds || 14400)), eject_at_room_exp: true, max_participants: Math.min(200, Math.max(2, maxParticipants || 50)), enable_prejoin_ui: false, enable_chat: false, enable_knocking: false, enable_screenshare: !audioOnly };
    if (audioOnly) properties.permissions = { canSend: ['audio'] };
    const room = await request('POST', '/rooms', { name, privacy: 'private', properties });
    return { name: room.name || name, url: room.url };
}
// El token de UNA persona para UNA sala. canVideo = false: entra solo con audio aunque la sala sea de video (la persona no tiene la hoja «Videollamada»).
async function createToken({ room, userName, userId, isOwner, expSeconds, canVideo }) {
    if (mock()) { const token = `mock-${crypto.randomBytes(8).toString('hex')}`; logMock({ op: 'createToken', room, userId, isOwner: !!isOwner, canVideo: !!canVideo }); return token; }
    const properties = { room_name: room, user_name: String(userName || '').slice(0, 80), user_id: String(userId).slice(0, 36), is_owner: !!isOwner, exp: nowSec() + Math.max(300, Math.round(expSeconds || 14400)), start_video_off: true, enable_screenshare: !!canVideo };
    if (!canVideo) properties.permissions = { canSend: ['audio'] };
    return (await request('POST', '/meeting-tokens', { properties })).token;
}
async function deleteRoom(name) {
    if (mock()) { logMock({ op: 'deleteRoom', name }); return; }
    try { await request('DELETE', `/rooms/${encodeURIComponent(name)}`); } catch (err) { if (err.statusCode !== 404) console.error('[llamadas] no se pudo cerrar la sala:', err.message); }
}

module.exports = { configured, createRoom, createToken, deleteRoom };
