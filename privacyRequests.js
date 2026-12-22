'use strict';
// «Pedir copia de mis datos» / «Pedir que eliminen mi cuenta» (Privacidad y términos, Pieza 3; Daniel, 2026-12-11, decisión 5).
//   · Es una PETICIÓN, no un borrado automático: la cuenta de una compañía le pide a la administración de SU compañía (derechos ARCO) y la administración la revisa y contesta aquí mismo. Nada se descarga ni se borra solo.
//   · Estados: new = Nueva → review = En revisión → done = Atendida (solo hacia adelante; «Atendida» pide una respuesta por escrito). Una sola petición ABIERTA por cuenta y tipo.
//   · INERTE mientras SGN no publique el Aviso de privacidad: nadie puede pedir nada (server.js contesta 409 NOT_ENABLED) y las pantallas no ofrecen el botón.
//   · Quien pidió NO puede contestar su propia petición (la contesta otra persona de la administración).
// Este módulo no sabe de rutas ni de sesiones: server.js decide quién es quién. `d` es el módulo db.js. Las fechas se guardan en UTC («YYYY-MM-DD HH:MM:SS»).

const KINDS = ['copy', 'delete'];
const STATUSES = ['new', 'review', 'done'];
const SURFACES = ['web', 'app'];
const MAX_NOTE = 400;
const MAX_ANSWER = 1000;
const MIN_ANSWER = 3;
const isoOf = (stamp) => (stamp ? `${String(stamp).replace(' ', 'T')}Z` : '');

// Lo que sale hacia las pantallas (la fecha en ISO UTC; la «cruda» sirve para las 13 columnas de Control Interno)
function view(row) {
    if (!row) return null;
    return {
        id: row.id, kind: row.kind, status: row.status, note: row.note, answer: row.answer,
        answeredBy: row.answered_by || '', answeredAt: isoOf(row.answered_at), createdAt: isoOf(row.created_at), createdRaw: row.created_at,
        userId: row.user_id, userName: row.user_name, username: row.username, surface: row.surface,
    };
}

// Lo que esta cuenta ya pidió, lo más nuevo primero
function listMine(d, userId) {
    return d.db.prepare('SELECT * FROM privacy_requests WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(Number(userId)).map(view);
}
// Todas las de una compañía (la administración las ve), lo más nuevo primero
function listForClient(d, clientId) {
    return d.db.prepare('SELECT * FROM privacy_requests WHERE client_id = ? ORDER BY id DESC LIMIT 2000').all(Number(clientId)).map(view);
}
function getForClient(d, clientId, id) {
    if (!Number.isInteger(Number(id)) || Number(id) <= 0) return null;
    return view(d.db.prepare('SELECT * FROM privacy_requests WHERE id = ? AND client_id = ?').get(Number(id), Number(clientId)));
}
// Cuántas esperan respuesta (Nuevas) sin contar las que pidió la propia persona que pregunta (esas no las contesta ella)
function countNew(d, clientId, exceptUserId) {
    const row = d.db.prepare("SELECT COUNT(*) AS n, MAX(created_at) AS last FROM privacy_requests WHERE client_id = ? AND status = 'new' AND user_id <> ?").get(Number(clientId), Number(exceptUserId || 0));
    return { n: row.n, last: isoOf(row.last) };
}

const cleanNote = (value) => String(value == null ? '' : value).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();

// Crea la petición. { error } si no se puede: BAD_KIND, BAD_NOTE, NOTE_LONG, ALREADY_OPEN.
function create(d, { clientId, userId, userName, username, kind, note, surface }) {
    if (!KINDS.includes(kind)) return { error: true, code: 'BAD_KIND' };
    if (note != null && typeof note !== 'string') return { error: true, code: 'BAD_NOTE' };
    const text = cleanNote(note);
    if (text.length > MAX_NOTE) return { error: true, code: 'NOTE_LONG', detail: String(MAX_NOTE) };
    const where = SURFACES.includes(surface) ? surface : 'web';
    const run = d.db.transaction(() => {
        const open = d.db.prepare("SELECT id FROM privacy_requests WHERE user_id = ? AND kind = ? AND status <> 'done'").get(Number(userId), kind);
        if (open) return { error: true, code: 'ALREADY_OPEN' };
        const info = d.db.prepare('INSERT INTO privacy_requests (client_id, user_id, user_name, username, kind, note, surface) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(Number(clientId), Number(userId), String(userName || '').slice(0, 200), String(username || '').slice(0, 200), kind, text, where);
        return { row: view(d.db.prepare('SELECT * FROM privacy_requests WHERE id = ?').get(info.lastInsertRowid)) };
    });
    return run();
}

// La administración cambia el estado y/o contesta. { error } si no se puede: NOT_FOUND, SELF_REQUEST, CLOSED, BAD_STATUS, BACKWARDS, NO_CHANGE, ANSWER_REQUIRED, ANSWER_LONG, BAD_ANSWER. Devuelve { row, before } (before = el estado de antes).
function update(d, { clientId, id, byUserId, byName, status, answer }) {
    if (!['review', 'done'].includes(status)) return { error: true, code: 'BAD_STATUS' };
    if (answer != null && typeof answer !== 'string') return { error: true, code: 'BAD_ANSWER' };
    const text = cleanNote(answer);
    if (text.length > MAX_ANSWER) return { error: true, code: 'ANSWER_LONG', detail: String(MAX_ANSWER) };
    const run = d.db.transaction(() => {
        const cur = d.db.prepare('SELECT * FROM privacy_requests WHERE id = ? AND client_id = ?').get(Number(id), Number(clientId));
        if (!cur) return { error: true, code: 'NOT_FOUND' };
        if (cur.user_id === Number(byUserId)) return { error: true, code: 'SELF_REQUEST' };
        if (cur.status === 'done') return { error: true, code: 'CLOSED' };
        if (STATUSES.indexOf(status) < STATUSES.indexOf(cur.status)) return { error: true, code: 'BACKWARDS' };
        if (status === cur.status && text === cur.answer) return { error: true, code: 'NO_CHANGE' };
        if (status === 'done' && text.length < MIN_ANSWER) return { error: true, code: 'ANSWER_REQUIRED' };
        if (status === 'done') d.db.prepare("UPDATE privacy_requests SET status = 'done', answer = ?, answered_by = ?, answered_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(text, String(byName || '').slice(0, 200), cur.id);
        else d.db.prepare("UPDATE privacy_requests SET status = 'review', answer = ?, updated_at = datetime('now') WHERE id = ?").run(text, cur.id);
        return { row: view(d.db.prepare('SELECT * FROM privacy_requests WHERE id = ?').get(cur.id)), before: cur.status, answerBefore: cur.answer };
    });
    return run();
}

module.exports = { KINDS, STATUSES, MAX_NOTE, MAX_ANSWER, MIN_ANSWER, view, listMine, listForClient, getForClient, countNew, create, update };
