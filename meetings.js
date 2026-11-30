'use strict';
// ---------------------------------------------------------------------------
// Reuniones de Conecta (etapa 4B): reuniones programadas con invitados, aviso al celular (invitación, cambios, cancelación y recordatorio 10 minutos antes), confirmar asistencia, unirse a la sala (voz o video con Daily, como las llamadas; los minutos
// cuentan en el mismo tope del mes) y los acuerdos de la reunión, que se pueden volver actividades de un plan de trabajo.
// La sala se abre cuando alguien entra (de 10 minutos antes de la hora hasta 30 minutos después del final) y se cierra sola cuando sale la última persona.
// ---------------------------------------------------------------------------
const { db, messagesNodesChecker, threadPushAudience, listWorkPlans, addWorkPlanItem } = require('./db');
const calls = require('./calls');
const daily = require('./daily');
const push = require('./push');

const LIMITS = { title: 120, agenda: 2000, invitees: 100, minDuration: 15, maxDuration: 480, advanceDays: 365, joinBeforeMin: 10, joinAfterMin: 30, remindMin: 10, agreementText: 300, agreements: 50, past: 60 };
const nowStamp = calls.nowStamp;
const toMs = calls.toMs;
const stampOf = calls.stampOf;
const userName = calls.userName;
const line = (text) => String(text == null ? '' : text).replace(/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\s*\n\s*/g, ' ').trim();
const longText = (text) => String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
const len = (text) => Array.from(String(text)).length;
const dayOk = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const endMs = (m) => toMs(m.start_at) + m.duration_min * 60000;

const getMeeting = (clientId, id) => db.prepare('SELECT * FROM meetings WHERE id = ? AND client_id = ?').get(Number(id) || 0, clientId);
const inviteeRow = (meetingId, userId) => db.prepare('SELECT * FROM meeting_invitees WHERE meeting_id = ? AND user_id = ?').get(meetingId, userId);
const liveCall = (meetingId) => db.prepare("SELECT * FROM calls WHERE meeting_id = ? AND status != 'ended' ORDER BY id DESC LIMIT 1").get(meetingId);

// La hora de la reunión como la ve cada persona (su zona horaria guardada con sus avisos; si no hay, México) en los dos idiomas.
function whenFor(userId, startAt) {
    const prefs = push.getPrefs(userId);
    const fmt = (loc) => { try { return new Intl.DateTimeFormat(loc, { timeZone: prefs.tz || 'America/Mexico_City', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(toMs(startAt))); } catch { return startAt; } };
    return { es: fmt('es-MX'), en: fmt('en-US') };
}
function notifyMeeting(userId, m, kind, key) {
    const when = whenFor(userId, m.start_at);
    const who = userName(m.organizer_user_id);
    const titles = {
        invite: { es: `Reunión: ${m.title}`, en: `Meeting: ${m.title}` },
        changed: { es: `La reunión cambió: ${m.title}`, en: `Meeting changed: ${m.title}` },
        cancelled: { es: `Reunión cancelada: ${m.title}`, en: `Meeting cancelled: ${m.title}` },
        soon: { es: `Empieza en ${LIMITS.remindMin} min: ${m.title}`, en: `Starts in ${LIMITS.remindMin} min: ${m.title}` },
    };
    const bodies = {
        invite: { es: `${who} te invitó · ${when.es}`, en: `${who} invited you · ${when.en}` },
        changed: { es: when.es, en: when.en },
        cancelled: { es: `${who} la canceló · ${when.es}`, en: `${who} cancelled it · ${when.en}` },
        soon: { es: when.es, en: when.en },
    };
    push.notify(userId, { category: 'meetings', key, title: titles[kind], body: bodies[kind], url: `/Conecta.html#meeting=${m.id}`, tag: `meeting-${m.id}` });
}

function publicMeeting(m, viewerId) {
    const now = Date.now();
    const start = toMs(m.start_at);
    const mine = inviteeRow(m.id, viewerId);
    const call = liveCall(m.id);
    return {
        id: m.id, title: m.title, startAt: m.start_at, durationMin: m.duration_min, media: m.media, status: m.status, organizerId: m.organizer_user_id, organizerName: userName(m.organizer_user_id), isOrganizer: m.organizer_user_id === viewerId,
        myRsvp: mine ? mine.rsvp : '', inviteeCount: db.prepare('SELECT COUNT(*) AS n FROM meeting_invitees WHERE meeting_id = ?').get(m.id).n,
        joinable: m.status === 'scheduled' && now >= start - LIMITS.joinBeforeMin * 60000 && now <= endMs(m) + LIMITS.joinAfterMin * 60000,
        opensAt: stampOf(start - LIMITS.joinBeforeMin * 60000), live: !!call, people: call ? calls.openCount(call.id) : 0,
        agreementCount: db.prepare('SELECT COUNT(*) AS n FROM meeting_agreements WHERE meeting_id = ?').get(m.id).n,
    };
}

// ---- crear, cambiar, cancelar ---------------------------------------------------------------------------------------------------------------------------
// user = { id, clientId, isTest, isAdmin }. input: { title, agenda, startAt (ISO), durationMin, media, inviteeIds: [ids], threadType, threadId (invita a todo un grupo o canal) }
function cleanFields(user, input, nodes, current) {
    const i = input || {};
    const out = {};
    if (!current || i.title !== undefined) { out.title = line(i.title); if (!out.title || len(out.title) > LIMITS.title) return { error: 'MEETING_TITLE' }; }
    if (!current || i.agenda !== undefined) { out.agenda = longText(i.agenda); if (len(out.agenda) > LIMITS.agenda) return { error: 'MEETING_AGENDA' }; }
    if (!current || i.startAt !== undefined) {
        const ms = typeof i.startAt === 'string' ? Date.parse(i.startAt) : NaN;
        if (!Number.isFinite(ms) || ms < Date.now() - 5 * 60000 || ms > Date.now() + LIMITS.advanceDays * 86400000) return { error: 'MEETING_START' };
        out.start_at = stampOf(Math.round(ms / 60000) * 60000);
    }
    if (!current || i.durationMin !== undefined) {
        const d = Number(i.durationMin);
        if (!Number.isInteger(d) || d < LIMITS.minDuration || d > LIMITS.maxDuration) return { error: 'MEETING_DURATION' };
        out.duration_min = d;
    }
    if (!current) {
        if (!['audio', 'video'].includes(i.media)) return { error: 'MEETING_MEDIA' };
        if (i.media === 'video' && !nodes.video) return { error: 'CALL_VIDEO_FORBIDDEN' };
        out.media = i.media;
    }
    return { fields: out };
}
function resolveInvitees(user, ids, thread) {
    const can = messagesNodesChecker(user.clientId);
    const wanted = new Set((Array.isArray(ids) ? ids : []).map(Number).filter((n) => Number.isInteger(n)));
    if (thread && ['chat-group', 'channel'].includes(thread.type) && Number.isInteger(Number(thread.id))) {
        const audience = threadPushAudience(user.clientId, thread.type, Number(thread.id), user.id);
        if (audience) audience.userIds.forEach((id) => wanted.add(id));
    }
    wanted.delete(user.id);
    return [...wanted].filter((id) => calls.isActiveInScope(user.clientId, user.isTest, id) && can(id).meetings);
}
function create(user, input) {
    const nodes = messagesNodesChecker(user.clientId)(user.id);
    if (!nodes.createMeeting || !nodes.meetings) return { error: 'MEETING_FORBIDDEN' };
    const cleaned = cleanFields(user, input, nodes, null);
    if (cleaned.error) return cleaned;
    const invitees = resolveInvitees(user, input && input.inviteeIds, input && input.threadType ? { type: input.threadType, id: input.threadId } : null);
    if (!invitees.length) return { error: 'MEETING_NO_INVITEES' };
    if (invitees.length > LIMITS.invitees) return { error: 'MEETING_TOO_MANY', limit: LIMITS.invitees };
    const f = cleaned.fields;
    const at = nowStamp();
    const id = db.transaction(() => {
        const mid = Number(db.prepare('INSERT INTO meetings (client_id, is_test, title, agenda, start_at, duration_min, media, organizer_user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(user.clientId, user.isTest ? 1 : 0, f.title, f.agenda, f.start_at, f.duration_min, f.media, user.id, at, at).lastInsertRowid);
        const ins = db.prepare('INSERT INTO meeting_invitees (meeting_id, user_id, rsvp, invited_at) VALUES (?, ?, ?, ?)');
        ins.run(mid, user.id, 'yes', at);
        invitees.forEach((uid) => ins.run(mid, uid, 'pending', at));
        return mid;
    })();
    const m = getMeeting(user.clientId, id);
    invitees.forEach((uid) => notifyMeeting(uid, m, 'invite', `mtg:${id}:inv:${uid}`));
    return { id, meeting: publicMeeting(m, user.id) };
}
// Cambiar la reunión (solo quien la organiza): título, temario, hora, duración y a quién se invita. Si cambia la hora o la duración, a todos les llega aviso.
function update(user, id, input) {
    const m = getMeeting(user.clientId, id);
    if (!m) return { error: 'MEETING_NOT_FOUND' };
    if (m.organizer_user_id !== user.id) return { error: 'MEETING_FORBIDDEN' };
    if (m.status !== 'scheduled') return { error: 'MEETING_CANCELLED' };
    const nodes = messagesNodesChecker(user.clientId)(user.id);
    const cleaned = cleanFields(user, input, nodes, m);
    if (cleaned.error) return cleaned;
    const f = cleaned.fields;
    const i = input || {};
    const add = i.addInviteeIds !== undefined ? resolveInvitees(user, i.addInviteeIds, null).filter((uid) => !inviteeRow(m.id, uid)) : [];
    const remove = Array.isArray(i.removeInviteeIds) ? i.removeInviteeIds.map(Number).filter((uid) => uid !== m.organizer_user_id && inviteeRow(m.id, uid)) : [];
    const count = db.prepare('SELECT COUNT(*) AS n FROM meeting_invitees WHERE meeting_id = ?').get(m.id).n + add.length - remove.length;
    if (count - 1 > LIMITS.invitees) return { error: 'MEETING_TOO_MANY', limit: LIMITS.invitees };
    if (count < 2) return { error: 'MEETING_NO_INVITEES' };
    const timeChanged = (f.start_at !== undefined && f.start_at !== m.start_at) || (f.duration_min !== undefined && f.duration_min !== m.duration_min);
    const at = nowStamp();
    db.transaction(() => {
        const sets = Object.keys(f);
        if (sets.length) db.prepare(`UPDATE meetings SET ${sets.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`).run(...sets.map((k) => f[k]), at, m.id);
        else db.prepare('UPDATE meetings SET updated_at = ? WHERE id = ?').run(at, m.id);
        const ins = db.prepare('INSERT INTO meeting_invitees (meeting_id, user_id, rsvp, invited_at) VALUES (?, ?, \'pending\', ?)');
        add.forEach((uid) => ins.run(m.id, uid, at));
        remove.forEach((uid) => db.prepare('DELETE FROM meeting_invitees WHERE meeting_id = ? AND user_id = ?').run(m.id, uid));
        if (timeChanged) db.prepare('UPDATE meeting_invitees SET reminded_at = NULL, rsvp = CASE WHEN user_id = ? THEN rsvp ELSE \'pending\' END WHERE meeting_id = ?').run(m.organizer_user_id, m.id);
    })();
    const fresh = getMeeting(user.clientId, m.id);
    add.forEach((uid) => notifyMeeting(uid, fresh, 'invite', `mtg:${m.id}:inv:${uid}`));
    if (timeChanged) db.prepare('SELECT user_id AS id FROM meeting_invitees WHERE meeting_id = ? AND user_id != ?').all(m.id, m.organizer_user_id).filter(({ id: uid }) => !add.includes(uid)).forEach(({ id: uid }) => notifyMeeting(uid, fresh, 'changed', `mtg:${m.id}:chg:${at}:${uid}`));
    return { meeting: publicMeeting(fresh, user.id) };
}
function cancel(user, id) {
    const m = getMeeting(user.clientId, id);
    if (!m) return { error: 'MEETING_NOT_FOUND' };
    if (m.organizer_user_id !== user.id && !user.isAdmin) return { error: 'MEETING_FORBIDDEN' };
    if (m.status === 'cancelled') return { ok: true };
    db.prepare("UPDATE meetings SET status = 'cancelled', cancelled_at = ?, updated_at = ? WHERE id = ?").run(nowStamp(), nowStamp(), m.id);
    const live = liveCall(m.id);
    if (live) calls.endCall(live, 'ended');
    db.prepare('SELECT user_id AS id FROM meeting_invitees WHERE meeting_id = ? AND user_id != ?').all(m.id, user.id).forEach(({ id: uid }) => notifyMeeting(uid, m, 'cancelled', `mtg:${m.id}:cancel:${uid}`));
    return { ok: true };
}
function rsvp(user, id, answer) {
    if (!['yes', 'no'].includes(answer)) return { error: 'MEETING_RSVP' };
    const m = getMeeting(user.clientId, id);
    const mine = m ? inviteeRow(m.id, user.id) : null;
    if (!m || !mine) return { error: 'MEETING_NOT_FOUND' };
    db.prepare('UPDATE meeting_invitees SET rsvp = ? WHERE meeting_id = ? AND user_id = ?').run(answer, m.id, user.id);
    return { ok: true, rsvp: answer };
}

// ---- ver ---------------------------------------------------------------------------------------------------------------------------------------------------
// Mis reuniones: las próximas (programadas que todavía no pasan de 30 minutos después de su final) y las pasadas o canceladas de los últimos 60 días.
function list(user) {
    const now = Date.now();
    const since = stampOf(now - LIMITS.past * 86400000);
    const rows = db.prepare('SELECT m.* FROM meetings m JOIN meeting_invitees i ON i.meeting_id = m.id AND i.user_id = ? WHERE m.client_id = ? AND m.start_at >= ? ORDER BY m.start_at').all(user.id, user.clientId, since);
    const upcoming = [];
    const past = [];
    rows.forEach((m) => { (m.status === 'scheduled' && now <= endMs(m) + LIMITS.joinAfterMin * 60000 ? upcoming : past).push(publicMeeting(m, user.id)); });
    past.reverse();
    return { upcoming, past };
}
function detail(user, id) {
    const m = getMeeting(user.clientId, id);
    if (!m || !inviteeRow(m.id, user.id)) return null;
    const invitees = db.prepare('SELECT user_id AS id, rsvp FROM meeting_invitees WHERE meeting_id = ? ORDER BY (user_id = ?) DESC, user_id').all(m.id, m.organizer_user_id)
        .map((r) => ({ id: r.id, name: userName(r.id), rsvp: r.rsvp, isOrganizer: r.id === m.organizer_user_id, me: r.id === user.id }));
    const agreements = db.prepare('SELECT * FROM meeting_agreements WHERE meeting_id = ? ORDER BY id').all(m.id).map((a) => ({
        id: a.id, text: a.text, responsibleId: a.responsible_user_id, responsibleName: a.responsible_user_id != null ? userName(a.responsible_user_id) : '', dueDate: a.due_date, planId: a.plan_id, planItemId: a.plan_item_id,
        createdBy: a.created_by, createdByName: userName(a.created_by), canDelete: a.created_by === user.id || m.organizer_user_id === user.id,
    }));
    return { ...publicMeeting(m, user.id), agenda: m.agenda, invitees, agreements };
}

// ---- entrar a la sala --------------------------------------------------------------------------------------------------------------------------------
async function join(user, id) {
    const m = getMeeting(user.clientId, id);
    if (!m || !inviteeRow(m.id, user.id)) return { error: 'MEETING_NOT_FOUND' };
    const nodes = messagesNodesChecker(user.clientId)(user.id);
    if (!nodes.meetings) return { error: 'MEETING_FORBIDDEN' };
    if (m.status === 'cancelled') return { error: 'MEETING_CANCELLED' };
    const now = Date.now();
    if (now < toMs(m.start_at) - LIMITS.joinBeforeMin * 60000 || now > endMs(m) + LIMITS.joinAfterMin * 60000) return { error: 'MEETING_NOT_OPEN', opensAt: stampOf(toMs(m.start_at) - LIMITS.joinBeforeMin * 60000) };
    if (!daily.configured()) return { error: 'CALLS_NOT_CONFIGURED' };
    let call = liveCall(m.id);
    if (calls.busyElsewhere(user.id, call ? call.id : 0)) return { error: 'CALL_BUSY' };
    if (calls.usage(user.clientId).reached) return { error: 'CALL_CAP_REACHED' };
    if (!call) {
        let room;
        try { room = await daily.createRoom({ expSeconds: calls.LIMITS.roomSeconds, maxParticipants: db.prepare('SELECT COUNT(*) AS n FROM meeting_invitees WHERE meeting_id = ?').get(m.id).n + 5, audioOnly: m.media === 'audio' }); } catch (err) { return { error: 'CALL_PROVIDER_ERROR', message: err.message }; }
        call = liveCall(m.id); // otra persona pudo abrirla mientras se creaba esta sala
        if (call) daily.deleteRoom(room.name).catch(() => {});
        else {
            const at = nowStamp();
            const callId = Number(db.prepare('INSERT INTO calls (client_id, is_test, kind, thread_type, thread_id, meeting_id, media, started_by, room_name, room_url, status, created_at, answered_at) VALUES (?, ?, \'meeting\', NULL, NULL, ?, ?, ?, ?, ?, \'active\', ?, ?)')
                .run(user.clientId, m.is_test, m.id, m.media, m.organizer_user_id, room.name, room.url, at, at).lastInsertRowid);
            call = calls.getCall(user.clientId, callId);
        }
    }
    db.prepare('INSERT OR IGNORE INTO call_participants (call_id, user_id, role, invited_at) VALUES (?, ?, ?, ?)').run(call.id, user.id, user.id === m.organizer_user_id ? 'caller' : 'invitee', nowStamp());
    db.prepare('UPDATE meeting_invitees SET rsvp = CASE WHEN rsvp = \'pending\' THEN \'yes\' ELSE rsvp END WHERE meeting_id = ? AND user_id = ?').run(m.id, user.id);
    const joined = await calls.issueJoin(call, user, { owner: user.id === m.organizer_user_id });
    if (joined.error) return joined;
    return { ...joined, meeting: publicMeeting(getMeeting(user.clientId, m.id), user.id) };
}

// ---- acuerdos ----------------------------------------------------------------------------------------------------------------------------------------
function addAgreement(user, id, input) {
    const m = getMeeting(user.clientId, id);
    if (!m || !inviteeRow(m.id, user.id)) return { error: 'MEETING_NOT_FOUND' };
    const i = input || {};
    const text = line(i.text);
    if (!text || len(text) > LIMITS.agreementText) return { error: 'MEETING_AGREEMENT_TEXT' };
    const due = i.dueDate == null ? '' : String(i.dueDate);
    if (due && !dayOk(due)) return { error: 'MEETING_AGREEMENT_DUE' };
    let responsible = null;
    if (i.responsibleUserId != null && i.responsibleUserId !== '') {
        responsible = Number(i.responsibleUserId);
        if (!Number.isInteger(responsible) || !inviteeRow(m.id, responsible)) return { error: 'MEETING_AGREEMENT_PERSON' };
    }
    if (db.prepare('SELECT COUNT(*) AS n FROM meeting_agreements WHERE meeting_id = ?').get(m.id).n >= LIMITS.agreements) return { error: 'MEETING_AGREEMENT_LIMIT' };
    const aid = Number(db.prepare('INSERT INTO meeting_agreements (meeting_id, text, responsible_user_id, due_date, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(m.id, text, responsible, due, user.id, nowStamp()).lastInsertRowid);
    return { id: aid, meeting: detail(user, m.id) };
}
function deleteAgreement(user, id, agreementId) {
    const m = getMeeting(user.clientId, id);
    if (!m || !inviteeRow(m.id, user.id)) return { error: 'MEETING_NOT_FOUND' };
    const a = db.prepare('SELECT * FROM meeting_agreements WHERE id = ? AND meeting_id = ?').get(Number(agreementId) || 0, m.id);
    if (!a) return { error: 'MEETING_AGREEMENT_NOT_FOUND' };
    if (a.created_by !== user.id && m.organizer_user_id !== user.id) return { error: 'MEETING_FORBIDDEN' };
    db.prepare('DELETE FROM meeting_agreements WHERE id = ?').run(a.id);
    return { meeting: detail(user, m.id) };
}
// Los planes de trabajo donde esta persona puede agregar actividades (dueña o administradora del plan, planes activos).
function myPlans(user) {
    const out = listWorkPlans(user.clientId, user.id, 'active');
    return out.error ? [] : out.plans.filter((p) => p.myRole === 'owner' || p.myRole === 'admin').map((p) => ({ id: p.id, title: p.title }));
}
// Volver un acuerdo una actividad de un plan: título = el acuerdo, responsable = a quien se le asignó, fecha límite = la del acuerdo; en la nota queda de qué reunión salió.
function agreementToPlan(user, id, agreementId, planId) {
    const m = getMeeting(user.clientId, id);
    if (!m || !inviteeRow(m.id, user.id)) return { error: 'MEETING_NOT_FOUND' };
    const a = db.prepare('SELECT * FROM meeting_agreements WHERE id = ? AND meeting_id = ?').get(Number(agreementId) || 0, m.id);
    if (!a) return { error: 'MEETING_AGREEMENT_NOT_FOUND' };
    if (a.plan_item_id) return { error: 'MEETING_AGREEMENT_LINKED' };
    const plan = myPlans(user).find((p) => p.id === Number(planId));
    if (!plan) return { error: 'MEETING_PLAN_FORBIDDEN' };
    const meetingDay = new Date(toMs(m.start_at)).toISOString().slice(0, 10);
    const fields = { title: a.text, note: `Acuerdo de la reunión «${m.title}» (${meetingDay})`, startDate: a.due_date && a.due_date < meetingDay ? a.due_date : meetingDay, endDate: a.due_date || '' };
    if (a.responsible_user_id != null && calls.isActiveInScope(user.clientId, user.isTest, a.responsible_user_id)) fields.responsibleUserId = a.responsible_user_id;
    const res = addWorkPlanItem(user.clientId, user.id, user.isTest, plan.id, fields, userName(user.id));
    if (res.error) return res;
    db.prepare('UPDATE meeting_agreements SET plan_id = ?, plan_item_id = ? WHERE id = ?').run(plan.id, res.item.id, a.id);
    return { meeting: detail(user, m.id), planUrl: `PlanesTrabajo.html#plan=${plan.id}&item=${res.item.id}` };
}

// ---- el reloj (cada 5 s desde server.js): recordatorio 10 minutos antes ---------------------------------------------------------------------------------------
function sweep() {
    const now = Date.now();
    db.prepare("SELECT * FROM meetings WHERE status = 'scheduled' AND start_at <= ? AND start_at >= ?").all(stampOf(now + LIMITS.remindMin * 60000), stampOf(now - 5 * 60000)).forEach((m) => {
        db.prepare('SELECT user_id AS id FROM meeting_invitees WHERE meeting_id = ? AND reminded_at IS NULL AND rsvp != \'no\'').all(m.id).forEach(({ id }) => {
            db.prepare('UPDATE meeting_invitees SET reminded_at = ? WHERE meeting_id = ? AND user_id = ?').run(nowStamp(), m.id, id);
            notifyMeeting(id, m, 'soon', `mtg:${m.id}:soon:${m.start_at}:${id}`);
        });
    });
}

module.exports = { LIMITS, create, update, cancel, rsvp, list, detail, join, addAgreement, deleteAgreement, agreementToPlan, myPlans, sweep };
