'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, resto del lote 2: «Voy / No puedo» en las tarjetas de EVENTO de un chat (espacio o persona). Solo las reglas con datos; las rutas viven en
// endConnectSpaceRoutes.js y endConnectPeopleRoutes.js (cada una revisa primero que la persona SIGA dentro de ese chat: endConnectSpaceDb.js / endConnectPeopleDb.js llaman a `set`).
//   ec_conn_event_replies   UN voto por persona y por tarjeta (scope 'space' | 'person' + id del mensaje + persona): 'yes' (Voy) o 'no' (No puedo). Se puede cambiar o quitar ('none' lo borra).
// Lo único que sale de aquí son CONTEOS (cuántas personas van y cuántas no pueden) y el voto de quien pregunta: NUNCA los nombres de quien votó. Aquí no se guarda texto ni monto alguno.
// Se borra con la persona (ON DELETE CASCADE) y con el mensaje (los disparadores de endConnectSpaceDb.js y endConnectPeopleDb.js).
// ---------------------------------------------------------------------------
const SCOPES = ['space', 'person'];
const ANSWERS = ['yes', 'no'];

module.exports = function createEndConnectReplyDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_conn_event_replies (
            scope      TEXT NOT NULL CHECK (scope IN ('space', 'person')),
            msg_id     INTEGER NOT NULL,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            answer     TEXT NOT NULL CHECK (answer IN ('yes', 'no')),
            updated_at TEXT NOT NULL,
            PRIMARY KEY (scope, msg_id, person_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_conn_event_replies_person ON ec_conn_event_replies(person_id);
    `);
    const pid = (v) => Number(v) || 0;
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

    // Los conteos de UNA tarjeta y el voto de quien pregunta
    function countsOf(scope, msgId, viewerId) {
        const rows = db.prepare('SELECT answer, COUNT(*) AS n FROM ec_conn_event_replies WHERE scope = ? AND msg_id = ? GROUP BY answer').all(scope, pid(msgId));
        const out = { yes: 0, no: 0, mine: '' };
        rows.forEach((r) => { out[r.answer] = r.n; });
        const mine = viewerId ? db.prepare('SELECT answer FROM ec_conn_event_replies WHERE scope = ? AND msg_id = ? AND person_id = ?').get(scope, pid(msgId), pid(viewerId)) : null;
        out.mine = mine ? mine.answer : '';
        return out;
    }
    // Guarda (o cambia, o quita con 'none') el voto de la persona. QUIEN LLAMA ya comprobó que el mensaje es una tarjeta de evento de un chat donde la persona sigue dentro.
    function set(scope, msgId, personId, answer) {
        if (!SCOPES.includes(scope)) return null;
        if (answer === 'none') db.prepare('DELETE FROM ec_conn_event_replies WHERE scope = ? AND msg_id = ? AND person_id = ?').run(scope, pid(msgId), pid(personId));
        else if (ANSWERS.includes(answer)) db.prepare('INSERT INTO ec_conn_event_replies (scope, msg_id, person_id, answer, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(scope, msg_id, person_id) DO UPDATE SET answer = excluded.answer, updated_at = excluded.updated_at').run(scope, pid(msgId), pid(personId), answer, nowIso());
        else return null;
        return countsOf(scope, msgId, personId);
    }
    // Pone `card.reply = { yes, no, mine }` a las tarjetas de EVENTO de una lista de mensajes (UNA consulta para todas)
    function decorate(scope, messages, viewerId) {
        const cards = (messages || []).filter((m) => m && m.card && m.card.kind === 'event' && Number.isInteger(m.id));
        if (!cards.length) return messages;
        const ids = cards.map((m) => m.id);
        const marks = ids.map(() => '?').join(',');
        const tot = new Map(); const mine = new Map();
        db.prepare(`SELECT msg_id, answer, COUNT(*) AS n FROM ec_conn_event_replies WHERE scope = ? AND msg_id IN (${marks}) GROUP BY msg_id, answer`).all(scope, ...ids).forEach((r) => { const t = tot.get(r.msg_id) || { yes: 0, no: 0 }; t[r.answer] = r.n; tot.set(r.msg_id, t); });
        if (viewerId) db.prepare(`SELECT msg_id, answer FROM ec_conn_event_replies WHERE scope = ? AND person_id = ? AND msg_id IN (${marks})`).all(scope, pid(viewerId), ...ids).forEach((r) => mine.set(r.msg_id, r.answer));
        cards.forEach((m) => { const t = tot.get(m.id) || { yes: 0, no: 0 }; m.card.reply = { yes: t.yes, no: t.no, mine: mine.get(m.id) || '' }; });
        return messages;
    }
    const dataCounts = (personId) => ({ eventReplies: db.prepare('SELECT COUNT(*) AS n FROM ec_conn_event_replies WHERE person_id = ?').get(pid(personId)).n });

    return { SCOPES, ANSWERS, countsOf, set, decorate, dataCounts };
};
