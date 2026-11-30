'use strict';
// ---------------------------------------------------------------------------
// Estado y presencia de Conecta (etapa 5): si cada persona está en línea, ausente, ocupada, en una llamada o en «No molestar», con un mensaje corto («Comiendo, regreso a las 3»), y la tarjeta de una persona
// (puesto, sitios y datos de contacto de negocio).
//  - A mano cada quien pone: disponible, ocupada, ausente o «No molestar» (+ mensaje de hasta 60 letras + hasta cuándo: sin límite o una hora; al vencer vuelve a disponible solo).
//  - Solo: «en línea» = su pantalla dio señal en los últimos 3 minutos (la señal es el resumen que Conecta y la barra de arriba piden cada minuto), «ausente» = hace menos de 15, «sin conexión» = más. «En llamada» = tiene una entrada abierta en una llamada o reunión.
//  - «No molestar»: las llamadas no le suenan y los avisos al celular esperan (menos las alertas de activos, que son obligatorias); las llamadas que no contestó le llegan después como «llamada perdida».
// Todo se calcula al leer; no hay reloj.
// ---------------------------------------------------------------------------
const { db, parseHrAssignment } = require('./db');

const LIMITS = { message: 60, onlineSeconds: 180, awaySeconds: 900, maxPeople: 600, maxDays: 7 };
const STATUSES = ['available', 'busy', 'dnd', 'away'];
const nowStamp = () => new Date().toISOString().replace('T', ' ').replace('Z', '');
const toMs = (stamp) => Date.parse(`${String(stamp).replace(' ', 'T')}Z`);
const stampOf = (ms) => new Date(ms).toISOString().replace('T', ' ').replace('Z', '');
const line = (text) => String(text == null ? '' : text).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();

// La señal de vida de la pantalla de esta persona.
function touch(userId, clientId) {
    const at = nowStamp();
    db.prepare('INSERT INTO user_presence (user_id, client_id, last_seen_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET last_seen_at = excluded.last_seen_at').run(userId, clientId, at, at);
}
// El estado puesto a mano que sigue vigente (o null: disponible).
function manualOf(row, now) {
    if (!row) return null;
    if (row.until && toMs(row.until) <= now) return null;
    if (row.status === 'available' && !row.message) return null;
    return { status: row.status, message: row.message || '', until: row.until || '' };
}
// El estado que ven los demás: { state: 'online'|'away'|'busy'|'dnd'|'incall'|'offline', message, until }.
function viewOf(row, inCall, now) {
    const manual = manualOf(row, now);
    const base = (state) => ({ state, message: manual ? manual.message : '', until: manual ? manual.until : '' });
    if (manual && manual.status === 'dnd') return base('dnd');
    if (manual && manual.status === 'busy') return base('busy');
    if (manual && manual.status === 'away') return base('away');
    if (inCall) return base('incall');
    const seen = row && row.last_seen_at ? (now - toMs(row.last_seen_at)) / 1000 : Infinity;
    if (seen <= LIMITS.onlineSeconds) return base('online');
    if (seen <= LIMITS.awaySeconds) return base('away');
    return base('offline');
}
const inCallIds = (clientId) => new Set(db.prepare('SELECT DISTINCT user_id AS id FROM call_sessions WHERE client_id = ? AND left_at IS NULL').all(clientId).map((r) => r.id));

// El estado de las personas de la compañía que han dado señal en el último día o tienen algo puesto a mano (las demás: sin conexión). Mismo tipo de cuenta (real o de pruebas) que quien pregunta.
function list(user) {
    const now = Date.now();
    const since = stampOf(now - 86400000);
    const rows = db.prepare(`SELECT p.* FROM user_presence p JOIN users u ON u.id = p.user_id AND u.active != 0 AND COALESCE(u.is_test_account, 0) = ?
        WHERE p.client_id = ? AND (p.last_seen_at >= ? OR p.status != 'available' OR p.message != '') ORDER BY p.last_seen_at DESC LIMIT ?`).all(user.isTest ? 1 : 0, user.clientId, since, LIMITS.maxPeople);
    const calling = inCallIds(user.clientId);
    const out = {};
    rows.forEach((r) => { out[r.user_id] = viewOf(r, calling.has(r.user_id), now); });
    calling.forEach((id) => { if (!out[id]) out[id] = viewOf(null, true, now); });
    return { presence: out, me: out[user.id] || viewOf(null, false, now) };
}
const rowOf = (userId) => db.prepare('SELECT * FROM user_presence WHERE user_id = ?').get(userId);
function viewOfUser(userId, clientId) {
    return viewOf(rowOf(userId), inCallIds(clientId).has(userId), Date.now());
}
// ¿Esa persona tiene «No molestar» vigente?
function isDnd(userId) {
    const row = rowOf(userId);
    const manual = manualOf(row, Date.now());
    return !!manual && manual.status === 'dnd';
}

// Poner mi estado: { status, message, until (ISO, opcional) }. Sin until dura hasta que lo cambie; con until, hasta esa hora (hasta 7 días).
function setMine(user, input) {
    const i = input && typeof input === 'object' ? input : {};
    if (!STATUSES.includes(i.status)) return { error: 'PRESENCE_STATUS' };
    const message = line(i.message);
    if (Array.from(message).length > LIMITS.message) return { error: 'PRESENCE_MESSAGE' };
    let until = null;
    if (i.until !== undefined && i.until !== null && i.until !== '') {
        const ms = typeof i.until === 'string' ? Date.parse(i.until) : NaN;
        if (!Number.isFinite(ms) || ms <= Date.now() || ms > Date.now() + LIMITS.maxDays * 86400000) return { error: 'PRESENCE_UNTIL' };
        until = stampOf(ms);
    }
    const at = nowStamp();
    db.prepare('INSERT INTO user_presence (user_id, client_id, status, message, until, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET status = excluded.status, message = excluded.message, until = excluded.until, updated_at = excluded.updated_at')
        .run(user.id, user.clientId, i.status, message, until, at);
    touch(user.id, user.clientId);
    return { me: viewOfUser(user.id, user.clientId) };
}

// La tarjeta de una persona de mi compañía: nombre, puesto, sitios, correo y teléfono de negocio y su estado. null = no existe, no es de mi compañía/tipo de cuenta o ya no está activa.
function person(user, id) {
    const u = db.prepare('SELECT id, name, username, business_email AS email, phone, COALESCE(is_test_account, 0) AS isTest, active, client_id AS clientId FROM users WHERE id = ?').get(Number(id) || 0);
    if (!u || u.active === 0 || u.clientId !== user.clientId || (u.isTest === 1) !== !!user.isTest) return null;
    const w = db.prepare('SELECT job_position_id AS pos, assigned_sites AS sites FROM hr_workers WHERE user_id = ?').get(u.id);
    const position = w && w.pos != null ? (db.prepare('SELECT name FROM job_positions WHERE id = ?').get(w.pos) || {}).name || '' : '';
    const sites = w ? parseHrAssignment(w.sites) : null;
    return { id: u.id, isMe: u.id === user.id, name: String(u.name || '').trim() || u.username, position, sites: sites === 'all' ? 'all' : (Array.isArray(sites) ? sites : []), email: u.email || '', phone: u.phone || '', ...viewOfUser(u.id, u.clientId) };
}

module.exports = { LIMITS, STATUSES, touch, list, setMine, person, isDnd, viewOfUser };
