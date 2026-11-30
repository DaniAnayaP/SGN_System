'use strict';
// ---------------------------------------------------------------------------
// Llamadas de Conecta (etapa 4A): llamar desde un chat, un grupo o un canal (voz o video), con aviso de llamada entrante al celular, quien está por entrar, historial y un tope de minutos al mes por compañía.
// Daily (daily.js) pone las salas; aquí se decide quién entra, quién timbra, cuándo se da por perdida o terminada y cuántos minutos se gastaron.
//
// Una llamada nace «ringing» (timbrando): quien la hace entra de inmediato y a las demás personas les llega un aviso urgente al celular y un timbre en pantalla; cuando alguien contesta pasa a «active»;
// termina («ended») cuando se cuelga la última persona (en un chat 1 a 1, cuando cuelga cualquiera), nadie contesta en 45 segundos (perdida), todas la rechazan, se acaba el tope del mes o se cae la conexión (sin señal de vida en 75 segundos).
// Los minutos son por persona y por entrada, redondeando cada entrada hacia arriba (como cobra Daily). Cada llamada deja una marca en el hilo ([[call:audio:12]], [[call:video:missed]]…) que la pantalla muestra traducida.
// ---------------------------------------------------------------------------
const { db, messagesNodesChecker, threadPushAudience, addThreadComment, resolveChatThread, resolveGroupThread, resolveChannelThread, MESSAGE_LIMITS } = require('./db');
const daily = require('./daily');
const push = require('./push');
const presence = require('./presence');

const envInt = (name, fallback) => { const v = Number(process.env[name]); return Number.isFinite(v) && v > 0 ? v : fallback; };
const LIMITS = { ringSeconds: envInt('SGN_CALLS_RING_SECONDS', 45), staleSeconds: envInt('SGN_CALLS_STALE_SECONDS', 75), roomSeconds: 4 * 3600, invitees: 50, defaultMonthlyMinutes: 3000, maxMonthlyMinutes: 1000000, history: 60 };
const nowStamp = () => new Date().toISOString().replace('T', ' ').replace('Z', '');
const toMs = (stamp) => Date.parse(`${String(stamp).replace(' ', 'T')}Z`);
const stampOf = (ms) => new Date(ms).toISOString().replace('T', ' ').replace('Z', '');
const monthOf = (ms) => new Date(ms).toISOString().slice(0, 7);
const userName = (id) => { const u = id == null ? null : db.prepare('SELECT name, username FROM users WHERE id = ?').get(id); return u ? (String(u.name || '').trim() || u.username) : ''; };
const first = (name) => String(name || '').trim().split(/\s+/)[0] || '';
const THREAD_RESOLVERS = { chat: resolveChatThread, 'chat-group': resolveGroupThread, channel: resolveChannelThread };
const KIND_OF = { chat: 'chat', 'chat-group': 'group', channel: 'channel' };

// ---- el tope de minutos del mes -------------------------------------------------------------------------------------------------------------------------
function settingsOf(clientId) {
    const row = db.prepare('SELECT * FROM call_settings WHERE client_id = ?').get(clientId);
    return { monthlyMinutes: row ? row.monthly_minutes : LIMITS.defaultMonthlyMinutes, warnedMonth: row ? row.warned_month : '', cappedMonth: row ? row.capped_month : '' };
}
function setMonthlyMinutes(clientId, userId, value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n > LIMITS.maxMonthlyMinutes) return { error: 'CALL_SETTINGS_INVALID' };
    db.prepare('INSERT OR IGNORE INTO call_settings (client_id, updated_at) VALUES (?, ?)').run(clientId, nowStamp());
    db.prepare('UPDATE call_settings SET monthly_minutes = ?, updated_by = ?, updated_at = ?, warned_month = \'\', capped_month = \'\' WHERE client_id = ?').run(n, userId, nowStamp(), clientId);
    return { ok: true };
}
// Minutos usados en el mes (UTC): cada entrada de cada persona, redondeada hacia arriba; las que siguen abiertas cuentan hasta ahora.
function minutesUsed(clientId, month) {
    const m = month || monthOf(Date.now());
    const start = `${m}-01 00:00:00`;
    const [y, mo] = m.split('-').map(Number);
    const end = new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 19).replace('T', ' ');
    const now = Date.now();
    return db.prepare('SELECT joined_at AS j, left_at AS l FROM call_sessions WHERE client_id = ? AND joined_at >= ? AND joined_at < ?').all(clientId, start, end)
        .reduce((sum, r) => sum + Math.max(1, Math.ceil(((r.l ? toMs(r.l) : now) - toMs(r.j)) / 60000)), 0);
}
function usage(clientId) {
    const cap = settingsOf(clientId).monthlyMinutes;
    const used = minutesUsed(clientId);
    return { month: monthOf(Date.now()), used, cap, pct: cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 100, reached: used >= cap };
}

// ---- lo común ----------------------------------------------------------------------------------------------------------------------------------------
const getCall = (clientId, id) => db.prepare('SELECT * FROM calls WHERE id = ? AND client_id = ?').get(Number(id) || 0, clientId);
const openSession = (callId, userId) => db.prepare('SELECT * FROM call_sessions WHERE call_id = ? AND user_id = ? AND left_at IS NULL ORDER BY id DESC LIMIT 1').get(callId, userId);
const openCount = (callId) => db.prepare('SELECT COUNT(DISTINCT user_id) AS n FROM call_sessions WHERE call_id = ? AND left_at IS NULL').get(callId).n;
const busyElsewhere = (userId, exceptCallId) => !!db.prepare("SELECT 1 FROM call_sessions s JOIN calls c ON c.id = s.call_id WHERE s.user_id = ? AND s.left_at IS NULL AND c.status != 'ended' AND c.id != ? LIMIT 1").get(userId, exceptCallId || 0);
function threadLabel(call, viewerId) {
    if (call.meeting_id) { const m = db.prepare('SELECT title FROM meetings WHERE id = ?').get(call.meeting_id); return m ? m.title : ''; }
    if (call.thread_type === 'chat') {
        const conv = db.prepare('SELECT user_low_id AS a, user_high_id AS b FROM chat_conversations WHERE id = ?').get(call.thread_id);
        return conv ? userName(conv.a === viewerId ? conv.b : conv.a) : '';
    }
    if (call.thread_type === 'chat-group') { const g = db.prepare('SELECT name FROM chat_groups WHERE id = ?').get(call.thread_id); return g ? g.name : ''; }
    if (call.thread_type === 'channel') { const c = db.prepare('SELECT name FROM chat_channels WHERE id = ?').get(call.thread_id); return c ? c.name : ''; }
    return '';
}
function publicCall(call, viewerId) {
    return {
        id: call.id, kind: call.kind, media: call.media, status: call.status, threadType: call.thread_type || '', threadId: call.thread_id, meetingId: call.meeting_id || null,
        startedBy: call.started_by, startedByName: userName(call.started_by), label: threadLabel(call, viewerId), createdAt: call.created_at, answeredAt: call.answered_at || '', endedAt: call.ended_at || '', endReason: call.end_reason,
        people: openCount(call.id),
    };
}
const inviteeIds = (callId) => db.prepare("SELECT user_id AS id FROM call_participants WHERE call_id = ? AND role = 'invitee'").all(callId).map((r) => r.id);
function closeSessions(callId, at) { db.prepare('UPDATE call_sessions SET left_at = ? WHERE call_id = ? AND left_at IS NULL').run(at || nowStamp(), callId); }

// ---- terminar ------------------------------------------------------------------------------------------------------------------------------------------
// La marca que queda en el hilo: [[call:audio:12]] (duración en minutos) o [[call:audio:missed|declined|cancelled|cap]].
function leaveThreadMark(call, outcome) {
    if (!call.thread_type) return;
    try {
        addThreadComment(call.client_id, call.started_by, call.thread_type, call.thread_id, { body: `[[call:${call.media}:${outcome}]]` }, [], { maxComments: MESSAGE_LIMITS.messagesPerChat });
    } catch (err) { console.error('[llamadas] no se pudo dejar la marca en el hilo:', err.message); }
}
function endCall(call, reason) {
    const at = nowStamp();
    if (db.prepare("UPDATE calls SET status = 'ended', ended_at = ?, end_reason = ? WHERE id = ? AND status != 'ended'").run(at, reason, call.id).changes === 0) return;
    closeSessions(call.id, at);
    daily.deleteRoom(call.room_name).catch(() => {});
    if (!call.answered_at) push.callEnded(inviteeIds(call.id), call.id); // nadie contestó (se perdió, la cortó quien llamó, todas la rechazaron): se apaga el timbre
    if (reason === 'error') return; // la sala no llegó a abrirse: no hay nada que contar
    const answered = !!call.answered_at;
    const minutes = answered ? Math.max(1, Math.ceil((toMs(at) - toMs(call.answered_at)) / 60000)) : 0;
    if (call.meeting_id) return; // las reuniones no dejan marca en un hilo
    if (answered) leaveThreadMark(call, String(minutes));
    else if (reason === 'declined') leaveThreadMark(call, 'declined');
    else if (reason === 'cap') leaveThreadMark(call, 'cap');
    else leaveThreadMark(call, reason === 'cancelled' ? 'cancelled' : 'missed');
    // a quien no alcanzó a contestar le queda el aviso de llamada perdida
    if (!answered && (reason === 'missed' || reason === 'cancelled')) {
        const caller = userName(call.started_by);
        db.prepare("SELECT user_id AS id FROM call_participants WHERE call_id = ? AND role = 'invitee' AND declined_at IS NULL").all(call.id).forEach(({ id }) => {
            push.notify(id, { category: 'calls', key: `callmiss:${call.id}`, title: { es: `Llamada perdida de ${caller}`, en: `Missed call from ${caller}` }, body: { es: threadLabel(call, id) || (call.media === 'video' ? 'Videollamada' : 'Llamada de voz'), en: threadLabel(call, id) || (call.media === 'video' ? 'Video call' : 'Voice call') }, url: `/Conecta.html#${KIND_OF[call.thread_type] || 'chat'}=${call.thread_id}`, tag: `call-${call.id}` });
        });
    }
}
// Después de que alguien sale o rechaza: ¿ya se acabó la llamada?
function settle(call) {
    const live = getCall(call.client_id, call.id);
    if (!live || live.status === 'ended') return;
    const open = openCount(live.id);
    if (live.status === 'ringing') {
        const callerIn = !!openSession(live.id, live.started_by);
        const pending = db.prepare("SELECT COUNT(*) AS n FROM call_participants WHERE call_id = ? AND role = 'invitee' AND declined_at IS NULL").get(live.id).n;
        if (!callerIn) endCall(live, 'cancelled'); // quien llamó colgó antes de que contestaran
        else if (pending === 0) endCall(live, 'declined'); // todas la rechazaron
        return;
    }
    if (live.kind === 'chat' ? open < 2 : open === 0) endCall(live, 'ended');
}

// ---- entrar ----------------------------------------------------------------------------------------------------------------------------------------
async function issueJoin(call, user, options) {
    const mine = messagesNodesChecker(call.client_id)(user.id);
    const canVideo = call.media === 'video' && !!mine.video;
    let token;
    try {
        token = await daily.createToken({ room: call.room_name, userName: userName(user.id), userId: user.id, isOwner: !!(options && options.owner), expSeconds: LIMITS.roomSeconds, canVideo });
    } catch (err) { return { error: 'CALL_PROVIDER_ERROR', message: err.message }; }
    const at = nowStamp();
    const existing = openSession(call.id, user.id);
    if (existing) db.prepare('UPDATE call_sessions SET last_seen_at = ? WHERE id = ?').run(at, existing.id);
    else db.prepare('INSERT INTO call_sessions (call_id, user_id, client_id, joined_at, last_seen_at) VALUES (?, ?, ?, ?, ?)').run(call.id, user.id, call.client_id, at, at);
    return { call: publicCall(getCall(call.client_id, call.id), user.id), token, url: call.room_url, media: call.media, canVideo };
}
function isInThread(call, userId) {
    if (!call.thread_type) return false;
    if (call.started_by === userId) return true;
    const audience = threadPushAudience(call.client_id, call.thread_type, call.thread_id, call.started_by);
    return !!audience && audience.userIds.includes(userId);
}
const isActiveInScope = (clientId, isTest, id) => { const u = db.prepare('SELECT active, COALESCE(is_test_account, 0) AS t, client_id AS c FROM users WHERE id = ?').get(id); return !!u && u.active !== 0 && u.c === clientId && (u.t === 1) === !!isTest; };

// user = { id, clientId, isTest }; input = { threadType, threadId, media }
async function startCall(user, input) {
    const i = input && typeof input === 'object' ? input : {};
    const threadId = Number(i.threadId);
    if (!daily.configured()) return { error: 'CALLS_NOT_CONFIGURED' };
    if (!['audio', 'video'].includes(i.media)) return { error: 'CALL_MEDIA_INVALID' };
    if (!THREAD_RESOLVERS[i.threadType] || !Number.isInteger(threadId)) return { error: 'CALL_THREAD_INVALID' };
    const can = messagesNodesChecker(user.clientId);
    const mine = can(user.id);
    if (!mine.calls) return { error: 'CALL_FORBIDDEN' };
    if (i.media === 'video' && !mine.video) return { error: 'CALL_VIDEO_FORBIDDEN' };
    const subject = THREAD_RESOLVERS[i.threadType](user.clientId, user.id, threadId);
    if (!subject || !subject.canPost) return { error: 'CALL_THREAD_INVALID' };
    const audience = threadPushAudience(user.clientId, i.threadType, threadId, user.id);
    if (!audience) return { error: 'CALL_THREAD_INVALID' };
    const invitees = audience.userIds.filter((id) => isActiveInScope(user.clientId, user.isTest, id) && can(id).calls);
    if (!invitees.length) return { error: 'CALL_NOBODY' };
    if (invitees.length > LIMITS.invitees) return { error: 'CALL_TOO_MANY', limit: LIMITS.invitees };
    // quien tiene «No molestar» no recibe el timbre; si TODAS las personas llamadas lo tienen, no se llama
    const quiet = invitees.filter((id) => presence.isDnd(id));
    if (quiet.length === invitees.length) return { error: 'CALL_DND', names: quiet.map(userName) };
    const live = db.prepare("SELECT id FROM calls WHERE client_id = ? AND thread_type = ? AND thread_id = ? AND status != 'ended'").get(user.clientId, i.threadType, threadId);
    if (live) return { error: 'CALL_ALREADY_ACTIVE', callId: live.id };
    if (busyElsewhere(user.id, 0)) return { error: 'CALL_BUSY' };
    if (usage(user.clientId).reached) return { error: 'CALL_CAP_REACHED' };
    let room;
    try { room = await daily.createRoom({ expSeconds: LIMITS.roomSeconds, maxParticipants: invitees.length + 2, audioOnly: i.media === 'audio' }); } catch (err) { return { error: 'CALL_PROVIDER_ERROR', message: err.message }; }
    const stamp = nowStamp();
    const callId = db.transaction(() => {
        const id = Number(db.prepare('INSERT INTO calls (client_id, is_test, kind, thread_type, thread_id, media, started_by, room_name, room_url, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, \'ringing\', ?)')
            .run(user.clientId, user.isTest ? 1 : 0, KIND_OF[i.threadType], i.threadType, threadId, i.media, user.id, room.name, room.url, stamp).lastInsertRowid);
        db.prepare('INSERT INTO call_participants (call_id, user_id, role, invited_at) VALUES (?, ?, \'caller\', ?)').run(id, user.id, stamp);
        const ins = db.prepare('INSERT INTO call_participants (call_id, user_id, role, invited_at) VALUES (?, ?, \'invitee\', ?)');
        invitees.forEach((uid) => ins.run(id, uid, stamp));
        return id;
    })();
    const call = getCall(user.clientId, callId);
    const joined = await issueJoin(call, user, { owner: true });
    if (joined.error) { endCall(call, 'error'); return joined; }
    const caller = userName(user.id);
    invitees.filter((uid) => !quiet.includes(uid)).forEach((uid) => {
        push.notify(uid, { category: 'calls', urgent: true, title: { es: `Llamada de ${caller}`, en: `Call from ${caller}` }, body: { es: `${audience.name ? `${audience.name} · ` : ''}${i.media === 'video' ? 'Videollamada' : 'Llamada de voz'}`, en: `${audience.name ? `${audience.name} · ` : ''}${i.media === 'video' ? 'Video call' : 'Voice call'}` }, url: `/Conecta.html#call=${callId}`, tag: `call-${callId}`, call: { id: callId, media: i.media, caller, label: audience.name || '', ringSeconds: LIMITS.ringSeconds } });
    });
    return quiet.length ? { ...joined, notRinging: quiet.map(userName) } : joined;
}
async function joinCall(user, callId) {
    const call = getCall(user.clientId, callId);
    if (!call) return { error: 'CALL_NOT_FOUND' };
    if (call.status === 'ended') return { error: 'CALL_ENDED' };
    if (!daily.configured()) return { error: 'CALLS_NOT_CONFIGURED' };
    if (!messagesNodesChecker(user.clientId)(user.id).calls) return { error: 'CALL_FORBIDDEN' };
    const part = db.prepare('SELECT * FROM call_participants WHERE call_id = ? AND user_id = ?').get(call.id, user.id);
    if (!part && !isInThread(call, user.id)) return { error: 'CALL_FORBIDDEN' };
    if (busyElsewhere(user.id, call.id)) return { error: 'CALL_BUSY' };
    if (usage(user.clientId).reached) return { error: 'CALL_CAP_REACHED' };
    if (!part) db.prepare('INSERT INTO call_participants (call_id, user_id, role, invited_at) VALUES (?, ?, \'invitee\', ?)').run(call.id, user.id, nowStamp());
    else if (part.declined_at) db.prepare('UPDATE call_participants SET declined_at = NULL WHERE call_id = ? AND user_id = ?').run(call.id, user.id);
    if (call.status === 'ringing' && call.started_by !== user.id) {
        // alguien contestó: la llamada deja de timbrar en el celular de todas las personas llamadas (incluida la que contestó, si lo hizo desde otro aparato)
        if (db.prepare("UPDATE calls SET status = 'active', answered_at = ? WHERE id = ? AND status = 'ringing'").run(nowStamp(), call.id).changes) push.callEnded(inviteeIds(call.id), call.id);
    }
    return issueJoin(getCall(user.clientId, call.id), user, { owner: false });
}
function declineCall(user, callId) {
    const call = getCall(user.clientId, callId);
    if (!call) return { error: 'CALL_NOT_FOUND' };
    const part = db.prepare('SELECT * FROM call_participants WHERE call_id = ? AND user_id = ?').get(call.id, user.id);
    if (!part || part.role !== 'invitee') return { error: 'CALL_FORBIDDEN' };
    db.prepare('UPDATE call_participants SET declined_at = COALESCE(declined_at, ?) WHERE call_id = ? AND user_id = ?').run(nowStamp(), call.id, user.id);
    push.callEnded([user.id], call.id); // su celular (y los demás aparatos suyos) dejan de timbrar
    settle(call);
    return { ok: true };
}
function leaveCall(user, callId) {
    const call = getCall(user.clientId, callId);
    if (!call) return { error: 'CALL_NOT_FOUND' };
    db.prepare('UPDATE call_sessions SET left_at = ? WHERE call_id = ? AND user_id = ? AND left_at IS NULL').run(nowStamp(), call.id, user.id);
    settle(call);
    return { ok: true };
}
// Señal de vida cada ~25 segundos mientras la persona está en la llamada. Responde cómo va la llamada (si ya terminó, la pantalla se cierra sola).
function ping(user, callId) {
    const call = getCall(user.clientId, callId);
    if (!call) return { error: 'CALL_NOT_FOUND' };
    const session = openSession(call.id, user.id);
    if (session && call.status !== 'ended') db.prepare('UPDATE call_sessions SET last_seen_at = ? WHERE id = ?').run(nowStamp(), session.id);
    return { status: call.status, endReason: call.end_reason, joined: !!session, people: openCount(call.id) };
}

// ---- lo que ve cada persona ----------------------------------------------------------------------------------------------------------------------------
// Las llamadas vivas donde me invitaron: timbrando para mí (incoming) y en curso a las que puedo unirme (active). Se pide cada pocos segundos.
function liveFor(user) {
    const rows = db.prepare("SELECT c.*, p.declined_at AS myDeclined FROM calls c JOIN call_participants p ON p.call_id = c.id AND p.user_id = ? WHERE c.client_id = ? AND c.status != 'ended' ORDER BY c.id DESC").all(user.id, user.clientId);
    const now = Date.now();
    const incoming = [];
    const active = [];
    rows.forEach((c) => {
        const mineCall = c.started_by === user.id;
        const joined = !!openSession(c.id, user.id);
        const ageSec = (now - toMs(c.created_at)) / 1000;
        const base = { ...publicCall(c, user.id), joined, mine: mineCall };
        if (c.status === 'ringing' && !mineCall && !c.myDeclined && !joined && ageSec <= LIMITS.ringSeconds) incoming.push({ ...base, ringLeft: Math.max(0, Math.round(LIMITS.ringSeconds - ageSec)) });
        else if (!joined || c.status === 'active') active.push(base);
    });
    return { incoming: presence.isDnd(user.id) ? [] : incoming, active: active.filter((c) => c.status === 'active' || c.mine || c.joined) };
}
function history(user, limit) {
    const take = Math.min(Math.max(Number.isInteger(Number(limit)) && Number(limit) > 0 ? Number(limit) : LIMITS.history, 1), 200);
    return db.prepare('SELECT c.*, p.declined_at AS myDeclined FROM calls c JOIN call_participants p ON p.call_id = c.id AND p.user_id = ? WHERE c.client_id = ? ORDER BY c.id DESC LIMIT ?').all(user.id, user.clientId, take).map((c) => {
        const mineCall = c.started_by === user.id;
        const sessions = db.prepare('SELECT joined_at AS j, left_at AS l FROM call_sessions WHERE call_id = ? AND user_id = ?').all(c.id, user.id);
        const myMinutes = sessions.reduce((s, r) => s + (r.l ? Math.max(1, Math.ceil((toMs(r.l) - toMs(r.j)) / 60000)) : 0), 0);
        const duration = c.answered_at && c.ended_at ? Math.max(1, Math.ceil((toMs(c.ended_at) - toMs(c.answered_at)) / 60000)) : 0;
        let outcome = 'answered';
        if (c.status !== 'ended') outcome = 'active';
        else if (!c.answered_at) outcome = mineCall ? (c.end_reason === 'declined' ? 'declined' : 'unanswered') : (c.myDeclined ? 'declined' : 'missed');
        else if (!sessions.length) outcome = 'missed';
        return { ...publicCall(c, user.id), mine: mineCall, outcome, minutes: duration, myMinutes };
    });
}

// ---- el reloj (cada 5 s desde server.js) --------------------------------------------------------------------------------------------------------------------
function sweep() {
    const now = Date.now();
    // se perdió la señal de una persona: se da por salida
    db.prepare('SELECT s.id, s.call_id, s.last_seen_at AS seen FROM call_sessions s WHERE s.left_at IS NULL').all()
        .filter((s) => now - toMs(s.seen) > LIMITS.staleSeconds * 1000)
        .forEach((s) => { db.prepare('UPDATE call_sessions SET left_at = ? WHERE id = ?').run(s.seen, s.id); const call = db.prepare('SELECT * FROM calls WHERE id = ?').get(s.call_id); if (call) settle(call); });
    // nadie contestó a tiempo
    db.prepare("SELECT * FROM calls WHERE status = 'ringing'").all().forEach((c) => { if (now - toMs(c.created_at) > LIMITS.ringSeconds * 1000) endCall(c, 'missed'); });
    // salas que se pasaron de su tiempo
    db.prepare("SELECT * FROM calls WHERE status != 'ended'").all().forEach((c) => { if (now - toMs(c.created_at) > (LIMITS.roomSeconds + 600) * 1000) endCall(c, 'ended'); });
    // tope del mes: aviso al 80% y corte al 100%
    const clients = db.prepare("SELECT DISTINCT client_id AS id FROM call_sessions WHERE left_at IS NULL").all().map((r) => r.id);
    clients.forEach((clientId) => {
        const u = usage(clientId);
        const s = settingsOf(clientId);
        if (u.cap > 0 && u.used >= u.cap * 0.8 && u.used < u.cap && s.warnedMonth !== u.month) { ensureSettings(clientId); db.prepare('UPDATE call_settings SET warned_month = ? WHERE client_id = ?').run(u.month, clientId); tellAdmins(clientId, 'warn', u); }
        if (u.reached && s.cappedMonth !== u.month) {
            ensureSettings(clientId);
            db.prepare('UPDATE call_settings SET capped_month = ? WHERE client_id = ?').run(u.month, clientId);
            db.prepare("SELECT * FROM calls WHERE client_id = ? AND status != 'ended'").all(clientId).forEach((c) => endCall(c, 'cap'));
            tellAdmins(clientId, 'cap', u);
        }
    });
}
function ensureSettings(clientId) { db.prepare('INSERT OR IGNORE INTO call_settings (client_id, updated_at) VALUES (?, ?)').run(clientId, nowStamp()); }
function tellAdmins(clientId, kind, u) {
    db.prepare('SELECT id FROM users WHERE client_id = ? AND is_client_admin = 1 AND active != 0').all(clientId).forEach(({ id }) => {
        push.notify(id, { category: 'calls', key: `callcap:${kind}:${u.month}`, urgent: kind === 'cap', title: kind === 'cap' ? { es: 'Se acabaron los minutos de llamadas del mes', en: 'This month’s call minutes ran out' } : { es: 'Las llamadas llevan el 80% de su tope del mes', en: 'Calls reached 80% of this month’s limit' }, body: { es: `${u.used} de ${u.cap} minutos`, en: `${u.used} of ${u.cap} minutes` }, url: '/Conecta.html#calls', tag: 'sgn-call-cap' });
    });
}

module.exports = { LIMITS, startCall, joinCall, declineCall, leaveCall, ping, liveFor, history, usage, setMonthlyMinutes, minutesUsed, sweep, issueJoin, endCall, settle, publicCall, getCall, busyElsewhere, userName, nowStamp, toMs, stampOf, isActiveInScope, openSession, openCount };
