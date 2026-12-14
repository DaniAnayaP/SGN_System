'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · PEDIR SOPORTE (Daniel, 2026-12-14): las solicitudes de las personas al equipo de soporte de SGN. Tres tablas (todas se van con la cuenta de la persona y se vacían con el Reinicio):
//   ec_person_tickets        una solicitud: qué tanto frena, dónde pasó, lo que escribió, su estado y las fechas (lo último que contestó soporte = last_sgn_at, para la campana)
//   ec_person_ticket_msgs    lo que se dijeron: mensajes de soporte (kind 'sgn'), notas de la persona al decir «todavía no» (kind 'person') y renglones del sistema (kind 'event': resolved / reopened). Lo escrito no se edita ni se borra
//   ec_person_ticket_files   las capturas (hasta 3, ya reducidas a JPEG sin datos de cámara). Solo las ve la persona y soporte
// A la persona NUNCA se le enseña quién de soporte contestó (solo «Soporte de SGN»); a soporte se le enseña la persona enmascarada (el nombre y ••••1234), nunca su cuenta ni sus montos.
// ---------------------------------------------------------------------------
const et = require('./endPersonTickets');

module.exports = function createEndPersonTicketsDb(db, { endPersons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_person_tickets (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            impact       TEXT NOT NULL,
            where_label  TEXT NOT NULL DEFAULT '',
            body         TEXT NOT NULL,
            status       TEXT NOT NULL DEFAULT 'received',
            created_at   TEXT NOT NULL,
            updated_at   TEXT NOT NULL,
            last_sgn_at  TEXT NOT NULL DEFAULT '',
            closed_at    TEXT NOT NULL DEFAULT '',
            closed_by    TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_tickets_person ON ec_person_tickets (person_id, status);
        CREATE INDEX IF NOT EXISTS idx_ec_person_tickets_status ON ec_person_tickets (status, updated_at);
        CREATE TABLE IF NOT EXISTS ec_person_ticket_msgs (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_id    INTEGER NOT NULL REFERENCES ec_person_tickets(id) ON DELETE CASCADE,
            kind         TEXT NOT NULL,
            body         TEXT NOT NULL DEFAULT '',
            agent_label  TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_ticket_msgs_ticket ON ec_person_ticket_msgs (ticket_id, id);
        CREATE TABLE IF NOT EXISTS ec_person_ticket_files (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            ticket_id    INTEGER NOT NULL REFERENCES ec_person_tickets(id) ON DELETE CASCADE,
            mime         TEXT NOT NULL,
            size         INTEGER NOT NULL DEFAULT 0,
            data         BLOB NOT NULL,
            created_at   TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_person_ticket_files_ticket ON ec_person_ticket_files (ticket_id);
    `);
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const LIST_MAX = 50;

    const filesOf = (ticketId) => db.prepare('SELECT id, mime, size FROM ec_person_ticket_files WHERE ticket_id = ? ORDER BY id').all(ticketId).map((f) => ({ id: f.id, mime: f.mime, size: f.size }));
    // Lo que se ve de una conversación: para la persona, soporte es siempre «Soporte de SGN» (sin quién fue); para soporte (admin) sí queda quién escribió
    const msgsOf = (ticketId, forAdmin) => db.prepare('SELECT id, kind, body, agent_label, created_at FROM ec_person_ticket_msgs WHERE ticket_id = ? ORDER BY id').all(ticketId)
        .map((m) => ({ id: m.id, kind: m.kind, body: m.body, at: m.created_at, ...(forAdmin && m.kind === 'sgn' ? { agent: m.agent_label } : {}) }));
    const mapTicket = (r, forAdmin) => (r ? {
        id: r.id, ...(forAdmin ? { personId: r.person_id } : {}), impact: r.impact, where: r.where_label, text: r.body, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
        lastSgnAt: r.last_sgn_at || '', closedAt: r.closed_at || '', closedBy: r.closed_by || '', files: filesOf(r.id), messages: msgsOf(r.id, forAdmin),
    } : null);

    const create = (personId, { impact, where, text }) => {
        const now = nowIso();
        const id = db.prepare('INSERT INTO ec_person_tickets (person_id, impact, where_label, body, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(personId, impact, where || '', text, 'received', now, now).lastInsertRowid;
        return mapTicket(db.prepare('SELECT * FROM ec_person_tickets WHERE id = ?').get(id), false);
    };
    const listForPerson = (personId) => db.prepare('SELECT * FROM ec_person_tickets WHERE person_id = ? ORDER BY id DESC LIMIT ?').all(personId, LIST_MAX).map((r) => mapTicket(r, false));
    const getForPerson = (personId, id) => mapTicket(db.prepare('SELECT * FROM ec_person_tickets WHERE id = ? AND person_id = ?').get(Number(id) || 0, personId), false);
    const countOpen = (personId) => db.prepare(`SELECT COUNT(*) AS n FROM ec_person_tickets WHERE person_id = ? AND status IN (${et.OPEN_STATES.map(() => '?').join(',')})`).get(personId, ...et.OPEN_STATES).n;
    const countRecent = (personId, ms) => db.prepare('SELECT COUNT(*) AS n FROM ec_person_tickets WHERE person_id = ? AND created_at >= ?').get(personId, new Date(Date.now() - ms).toISOString().replace(/\.\d{3}Z$/, 'Z')).n;

    // Una captura nueva (ya reducida): solo en una solicitud de ESTA persona, abierta y con menos de 3
    const addFile = (personId, id, { mime, data }) => {
        const t = db.prepare('SELECT id, status FROM ec_person_tickets WHERE id = ? AND person_id = ?').get(Number(id) || 0, personId);
        if (!t) return { error: 'NOT_FOUND' };
        if (!et.isOpen(t.status)) return { error: 'CLOSED' };
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_person_ticket_files WHERE ticket_id = ?').get(t.id).n >= et.FILES_MAX) return { error: 'FILES_MAX' };
        const fid = db.prepare('INSERT INTO ec_person_ticket_files (ticket_id, mime, size, data, created_at) VALUES (?, ?, ?, ?, ?)').run(t.id, mime, data.length, data, nowIso()).lastInsertRowid;
        return { file: { id: fid, mime, size: data.length } };
    };
    const fileOfPerson = (personId, id, fid) => db.prepare('SELECT f.mime, f.data FROM ec_person_ticket_files f JOIN ec_person_tickets t ON t.id = f.ticket_id WHERE f.id = ? AND t.id = ? AND t.person_id = ?').get(Number(fid) || 0, Number(id) || 0, personId) || null;
    const fileForAdmin = (id, fid) => db.prepare('SELECT mime, data FROM ec_person_ticket_files WHERE id = ? AND ticket_id = ?').get(Number(fid) || 0, Number(id) || 0) || null;

    // «¿Ya quedó resuelto?»: Sí = se cierra (la cierra ella) · Todavía no = vuelve a En revisión (solo desde Por confirmar), con su nota si la escribió
    const resolve = (personId, id, { resolved, note }) => {
        const t = db.prepare('SELECT * FROM ec_person_tickets WHERE id = ? AND person_id = ?').get(Number(id) || 0, personId);
        if (!t) return { error: 'NOT_FOUND' };
        if (!et.isOpen(t.status)) return { error: 'CLOSED' };
        const now = nowIso();
        const tx = db.transaction(() => {
            if (resolved) {
                db.prepare("UPDATE ec_person_tickets SET status = 'closed', closed_at = ?, closed_by = 'person', updated_at = ? WHERE id = ?").run(now, now, t.id);
                db.prepare("INSERT INTO ec_person_ticket_msgs (ticket_id, kind, body, created_at) VALUES (?, 'event', 'resolved', ?)").run(t.id, now);
            } else {
                if (t.status !== 'confirm') return 'NOT_CONFIRM';
                db.prepare("UPDATE ec_person_tickets SET status = 'review', updated_at = ? WHERE id = ?").run(now, t.id);
                db.prepare("INSERT INTO ec_person_ticket_msgs (ticket_id, kind, body, created_at) VALUES (?, 'event', 'reopened', ?)").run(t.id, now);
                if (note) db.prepare("INSERT INTO ec_person_ticket_msgs (ticket_id, kind, body, created_at) VALUES (?, 'person', ?, ?)").run(t.id, note, now);
            }
            return '';
        });
        const bad = tx();
        if (bad) return { error: bad };
        return { ticket: getForPerson(personId, t.id) };
    };

    // ---- Soporte de SGN ----
    const listAdmin = ({ openOnly, limit }) => {
        const cap = Math.min(Math.max(Number(limit) || 200, 1), 500);
        const rows = openOnly
            ? db.prepare(`SELECT * FROM ec_person_tickets WHERE status IN (${et.OPEN_STATES.map(() => '?').join(',')}) ORDER BY updated_at DESC, id DESC LIMIT ?`).all(...et.OPEN_STATES, cap)
            : db.prepare('SELECT * FROM ec_person_tickets ORDER BY updated_at DESC, id DESC LIMIT ?').all(cap);
        return rows.map((r) => ({
            id: r.id, personId: r.person_id, impact: r.impact, where: r.where_label, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at, lastSgnAt: r.last_sgn_at || '', closedBy: r.closed_by || '',
            fileCount: db.prepare('SELECT COUNT(*) AS n FROM ec_person_ticket_files WHERE ticket_id = ?').get(r.id).n,
        }));
    };
    const getAdmin = (id) => mapTicket(db.prepare('SELECT * FROM ec_person_tickets WHERE id = ?').get(Number(id) || 0), true);
    const openTotal = () => db.prepare(`SELECT COUNT(*) AS n FROM ec_person_tickets WHERE status IN (${et.OPEN_STATES.map(() => '?').join(',')})`).get(...et.OPEN_STATES).n;
    // Lo que contesta soporte: un mensaje y/o un cambio de estado. last_sgn_at (lo que la campana le avisa a la persona) cambia en cualquiera de los dos.
    const reply = (id, { body, status, agentLabel }) => {
        const t = db.prepare('SELECT * FROM ec_person_tickets WHERE id = ?').get(Number(id) || 0);
        if (!t) return { error: 'NOT_FOUND' };
        const now = nowIso();
        const next = status || t.status;
        const tx = db.transaction(() => {
            if (body) db.prepare("INSERT INTO ec_person_ticket_msgs (ticket_id, kind, body, agent_label, created_at) VALUES (?, 'sgn', ?, ?, ?)").run(t.id, body, agentLabel || '', now);
            if (next === 'closed' && t.status !== 'closed') db.prepare("UPDATE ec_person_tickets SET status = 'closed', closed_at = ?, closed_by = 'sgn', updated_at = ?, last_sgn_at = ? WHERE id = ?").run(now, now, now, t.id);
            else if (next !== 'closed') db.prepare("UPDATE ec_person_tickets SET status = ?, closed_at = '', closed_by = '', updated_at = ?, last_sgn_at = ? WHERE id = ?").run(next, now, now, t.id); // reabrir una cerrada también cuenta
            else db.prepare('UPDATE ec_person_tickets SET updated_at = ?, last_sgn_at = ? WHERE id = ?').run(now, now, t.id); // ya estaba cerrada: solo un mensaje más
        });
        tx();
        return { ticket: getAdmin(t.id), before: t.status, after: next };
    };

    // ---- La campana: lo que soporte contestó en los últimos días (sin el texto: «Soporte respondió tu solicitud», «Por confirmar», «Se cerró») ----
    const noticesFor = (person) => {
        const since = new Date(Date.now() - et.NOTICE_DAYS * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        return db.prepare("SELECT id, status, closed_by, last_sgn_at FROM ec_person_tickets WHERE person_id = ? AND last_sgn_at != '' AND last_sgn_at >= ? ORDER BY last_sgn_at DESC LIMIT 20").all(person.id, since)
            .map((t) => ({ key: `support:${t.id}:${t.last_sgn_at}`, source: 'support', kind: t.status === 'confirm' ? 'confirm' : (t.status === 'closed' ? 'closed' : 'reply'), at: t.last_sgn_at, ticketId: t.id }));
    };

    const removeAll = (personId) => db.prepare('DELETE FROM ec_person_tickets WHERE person_id = ?').run(Number(personId) || 0).changes; // las filas hijas se van con ella (ON DELETE CASCADE)
    // Al borrar la cuenta de la persona se borran sus solicitudes en la MISMA transacción (sin depender de las llaves foráneas)
    if (endPersons && endPersons.onDeletePerson) {
        endPersons.onDeletePerson((personId) => {
            const ids = db.prepare('SELECT id FROM ec_person_tickets WHERE person_id = ?').all(Number(personId) || 0).map((r) => r.id);
            for (const id of ids) { db.prepare('DELETE FROM ec_person_ticket_files WHERE ticket_id = ?').run(id); db.prepare('DELETE FROM ec_person_ticket_msgs WHERE ticket_id = ?').run(id); }
            removeAll(personId);
        });
    }
    return { create, listForPerson, getForPerson, countOpen, countRecent, addFile, fileOfPerson, fileForAdmin, resolve, listAdmin, getAdmin, openTotal, reply, noticesFor, removeAll };
};
