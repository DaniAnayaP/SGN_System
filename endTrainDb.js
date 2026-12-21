'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN (Daniel, 2026-12-21): el servicio de UMBRAL (App 2, /mi) para armar planes de capacitación PARA TI y para quien tú quieras. db.js lo carga con UNA línea y exporta `endTrain`.
//   ec_train_plans    un plan de la persona (nombre y nota corta); es de quien lo arma
//   ec_train_items    las capacitaciones del plan (título, liga opcional y fecha límite opcional)
//   ec_train_assign   a quién se le dio el plan: la persona misma («Para mí», se acepta sola) o alguien con cuenta de Umbral que debe ACEPTAR («Aceptar» / «Ahora no»)
//   ec_train_prog     el avance de cada persona en cada capacitación: «En curso» o «Terminada» (la marca ELLA con «Ya la terminé», con fecha; sin calificación)
//   ec_train_blocks   quien dijo «Ahora no y no quiero más planes de esta persona»: esa persona ya no le puede mandar planes (sin que se entere: ve solo «No aceptó»)
// Reglas de privacidad (las 6 decisiones de Daniel, 2026-12-21):
//   · Solo se invita a personas que YA TIENEN cuenta de Umbral (se busca por su celular). Si el celular no tiene cuenta NO se guarda nada de esa persona (ni celular ni nombre) y se le dice a quien arma el plan: «esa persona aún no tiene Umbral».
//   · Nadie manda SMS ni correo: el aviso llega a la campana (y a «Para mí») de quien debe aceptar. Quien arma el plan SOLO ve el avance de las personas que ACEPTARON; las que no aceptaron (o bloquearon) salen solo como «No aceptó».
//   · Topes razonables: 20 personas por plan, 50 planes abiertos por persona, 30 capacitaciones por plan, 10 invitaciones pendientes por persona, 1 invitación pendiente de la misma persona hacia la misma persona.
//   · Nada de esto lo lee un negocio, un administrador ni SGN: toda lectura y escritura filtra por la persona. Sin calificaciones.
// ---------------------------------------------------------------------------
const learn = require('./endLearn');
const ec = require('./endCustomers');

const NAME_MAX = 80;
const NOTE_MAX = 300;
const TITLE_MAX = 80;
const URL_MAX = 500;
const ALIAS_MAX = 40;
const MAX_ITEMS = 30;
const MAX_PEOPLE = 20;
const MAX_OPEN_PLANS = 50;
const MAX_PENDING_PER_PERSON = 10;
const NOTICE_DAYS = 14;
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

// Lo que llega de la pantalla al armar un plan. Devuelve { fields, people, self } o { code }.
function readPlan(body, { partial = false } = {}) {
    const b = body && typeof body === 'object' ? body : {};
    const has = (k) => b[k] !== undefined;
    const fields = {};
    if (!partial || has('name')) { const r = learn.cleanText(b.name, NAME_MAX, { required: true }); if (r.code) return { code: 'NAME' }; fields.name = r.text; }
    if (!partial || has('note')) { const r = learn.cleanText(b.note, NOTE_MAX); if (r.code) return { code: 'NOTE' }; fields.note = r.text; }
    let items = null;
    if (!partial || has('items')) {
        if (!Array.isArray(b.items) || !b.items.length) return { code: 'ITEMS' };
        if (b.items.length > MAX_ITEMS) return { code: 'TOO_MANY_ITEMS' };
        items = [];
        for (const it of b.items) {
            const x = it && typeof it === 'object' ? it : {};
            const t = learn.cleanText(x.title, TITLE_MAX, { required: true }); if (t.code) return { code: 'ITEM_TITLE' };
            const u = learn.readLink(x.url); if (u.code) return { code: 'ITEM_URL' };
            const due = x.due === undefined || x.due === null ? '' : String(x.due).trim();
            if (due && !isDay(due)) return { code: 'ITEM_DUE' };
            items.push({ title: t.text, url: u.url || '', due });
        }
    }
    const people = [];
    if (has('people') && b.people !== null) {
        if (!Array.isArray(b.people)) return { code: 'PEOPLE' };
        if (b.people.length > MAX_PEOPLE) return { code: 'TOO_MANY_PEOPLE' };
        for (const p of b.people) {
            const x = p && typeof p === 'object' ? p : {};
            const phone = ec.cleanPhone(typeof x.phone === 'string' || typeof x.phone === 'number' ? String(x.phone) : '');
            if (!ec.validPhone(phone)) return { code: 'PHONE' };
            const a = learn.cleanText(x.alias, ALIAS_MAX); if (a.code) return { code: 'ALIAS' };
            people.push({ phone, alias: a.text || '' });
        }
    }
    return { fields, items, people, self: b.self === true };
}

module.exports = function createEndTrainDb(db, { persons }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_train_plans (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            note       TEXT NOT NULL DEFAULT '',
            status     TEXT NOT NULL DEFAULT 'open',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_plans_owner ON ec_train_plans(owner_id);
        CREATE TABLE IF NOT EXISTS ec_train_items (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            plan_id    INTEGER NOT NULL REFERENCES ec_train_plans(id) ON DELETE CASCADE,
            pos        INTEGER NOT NULL DEFAULT 0,
            title      TEXT NOT NULL,
            url        TEXT NOT NULL DEFAULT '',
            due_on     TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_items_plan ON ec_train_items(plan_id);
        CREATE TABLE IF NOT EXISTS ec_train_assign (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            plan_id      INTEGER NOT NULL REFERENCES ec_train_plans(id) ON DELETE CASCADE,
            owner_id     INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            recipient_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            alias        TEXT NOT NULL DEFAULT '',
            tail         TEXT NOT NULL DEFAULT '',
            status       TEXT NOT NULL DEFAULT 'pending',
            created_at   TEXT NOT NULL,
            answered_at  TEXT NOT NULL DEFAULT '',
            UNIQUE (plan_id, recipient_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_assign_recipient ON ec_train_assign(recipient_id, status);
        CREATE INDEX IF NOT EXISTS idx_ec_train_assign_owner ON ec_train_assign(owner_id);
        CREATE TABLE IF NOT EXISTS ec_train_prog (
            item_id      INTEGER NOT NULL REFERENCES ec_train_items(id) ON DELETE CASCADE,
            recipient_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            status       TEXT NOT NULL,
            started_at   TEXT NOT NULL DEFAULT '',
            done_at      TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (item_id, recipient_id)
        );
        CREATE TABLE IF NOT EXISTS ec_train_blocks (
            blocker_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            blocked_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            PRIMARY KEY (blocker_id, blocked_id)
        );
    `);
    const pid = (v) => Number(v) || 0;
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const nameOf = (id) => { const p = persons().getPerson(id); return p ? (p.nickname || p.name || '') : ''; };
    const itemsOf = (planId) => db.prepare('SELECT id, pos, title, url, due_on FROM ec_train_items WHERE plan_id = ? ORDER BY pos, id').all(pid(planId)).map((r) => ({ id: r.id, title: r.title, url: r.url || '', due: r.due_on || '' }));
    const planRow = (ownerId, id) => db.prepare('SELECT * FROM ec_train_plans WHERE id = ? AND owner_id = ?').get(pid(id), pid(ownerId));
    const openPlanCount = (ownerId) => db.prepare("SELECT COUNT(*) AS n FROM ec_train_plans WHERE owner_id = ? AND status = 'open'").get(pid(ownerId)).n;
    const pendingFor = (recipientId) => db.prepare("SELECT COUNT(*) AS n FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'pending' AND p.status = 'open'").get(pid(recipientId)).n;
    const blockedBy = (blockerId, blockedId) => !!db.prepare('SELECT 1 FROM ec_train_blocks WHERE blocker_id = ? AND blocked_id = ?').get(pid(blockerId), pid(blockedId));

    // Invita a una lista de personas (por celular) a un plan que ya existe. Devuelve, por cada una, qué pasó: 'invited' | 'self' | 'no_account' | 'declined' (bloqueada: solo se ve «No aceptó») | 'busy' (no se pudo ahora) | 'duplicate'
    function invite(ownerId, planId, people, { self = false } = {}) {
        const results = [];
        const t = nowIso();
        const ins = db.prepare('INSERT OR IGNORE INTO ec_train_assign (plan_id, owner_id, recipient_id, alias, tail, status, created_at, answered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        if (self) { const r = ins.run(pid(planId), pid(ownerId), pid(ownerId), '', '', 'accepted', t, t); results.push({ who: 'self', outcome: r.changes ? 'self' : 'duplicate' }); }
        const seen = new Set();
        for (const p of people || []) {
            if (seen.has(p.phone)) { results.push({ phone: p.phone, alias: p.alias, outcome: 'duplicate' }); continue; }
            seen.add(p.phone);
            const target = persons().findByPhone(p.phone);
            if (!target) { results.push({ phone: p.phone, alias: p.alias, outcome: 'no_account' }); continue; } // no se guarda NADA de esta persona
            if (target.id === pid(ownerId)) { const r = ins.run(pid(planId), pid(ownerId), pid(ownerId), '', '', 'accepted', t, t); results.push({ phone: p.phone, alias: p.alias, outcome: r.changes ? 'self' : 'duplicate' }); continue; }
            if (db.prepare('SELECT 1 FROM ec_train_assign WHERE plan_id = ? AND recipient_id = ?').get(pid(planId), target.id)) { results.push({ phone: p.phone, alias: p.alias, outcome: 'duplicate' }); continue; }
            const tail = p.phone.slice(-4);
            if (blockedBy(target.id, ownerId)) { ins.run(pid(planId), pid(ownerId), target.id, p.alias, tail, 'declined', t, t); results.push({ phone: p.phone, alias: p.alias, outcome: 'declined' }); continue; }
            const already = db.prepare("SELECT 1 FROM ec_train_assign a JOIN ec_train_plans pl ON pl.id = a.plan_id WHERE a.owner_id = ? AND a.recipient_id = ? AND a.status = 'pending' AND pl.status = 'open'").get(pid(ownerId), target.id);
            if (already || pendingFor(target.id) >= MAX_PENDING_PER_PERSON) { results.push({ phone: p.phone, alias: p.alias, outcome: 'busy' }); continue; }
            ins.run(pid(planId), pid(ownerId), target.id, p.alias, tail, 'pending', t, '');
            results.push({ phone: p.phone, alias: p.alias, outcome: 'invited' });
        }
        return results;
    }
    function createPlan(ownerId, parsed) {
        if (openPlanCount(ownerId) >= MAX_OPEN_PLANS) return { error: 'TOO_MANY_PLANS' };
        if (!parsed.self && !parsed.people.length) return { error: 'NO_ONE' };
        const t = nowIso();
        let id = 0; let results = [];
        db.transaction(() => {
            id = db.prepare('INSERT INTO ec_train_plans (owner_id, name, note, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(pid(ownerId), parsed.fields.name, parsed.fields.note || '', 'open', t, t).lastInsertRowid;
            const insItem = db.prepare('INSERT INTO ec_train_items (plan_id, pos, title, url, due_on) VALUES (?, ?, ?, ?, ?)');
            parsed.items.forEach((it, i) => insItem.run(id, i, it.title, it.url, it.due));
            results = invite(ownerId, id, parsed.people, { self: parsed.self });
        })();
        return { id, results };
    }
    function updatePlan(ownerId, id, fields) {
        const cur = planRow(ownerId, id); if (!cur || cur.status !== 'open') return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_train_plans SET name = ?, note = ?, updated_at = ? WHERE id = ? AND owner_id = ?').run(fields.name === undefined ? cur.name : fields.name, fields.note === undefined ? cur.note : fields.note, nowIso(), cur.id, pid(ownerId));
        return { ok: true };
    }
    function addPeople(ownerId, id, people, self) {
        const cur = planRow(ownerId, id); if (!cur || cur.status !== 'open') return { error: 'NOT_FOUND' };
        const have = db.prepare("SELECT COUNT(*) AS n FROM ec_train_assign WHERE plan_id = ? AND status <> 'cancelled'").get(cur.id).n;
        if (have + people.length + (self ? 1 : 0) > MAX_PEOPLE) return { error: 'TOO_MANY_PEOPLE' };
        const results = invite(ownerId, cur.id, people, { self });
        return { results };
    }
    function cancelPlan(ownerId, id) {
        const cur = planRow(ownerId, id); if (!cur) return { error: 'NOT_FOUND' };
        db.transaction(() => {
            db.prepare("UPDATE ec_train_plans SET status = 'closed', updated_at = ? WHERE id = ?").run(nowIso(), cur.id);
            db.prepare("UPDATE ec_train_assign SET status = 'cancelled' WHERE plan_id = ? AND status IN ('pending', 'accepted')").run(cur.id);
        })();
        return { ok: true };
    }
    function removeAssign(ownerId, assignId) {
        const a = db.prepare('SELECT * FROM ec_train_assign WHERE id = ? AND owner_id = ?').get(pid(assignId), pid(ownerId)); if (!a) return { error: 'NOT_FOUND' };
        db.prepare("UPDATE ec_train_assign SET status = 'cancelled' WHERE id = ?").run(a.id);
        return { ok: true };
    }

    // «Que asigné»: mis planes con cada persona y su avance (solo de las que ACEPTARON; el resto sale «No aceptó» o «Esperando»)
    function plansOf(ownerId) {
        return db.prepare("SELECT * FROM ec_train_plans WHERE owner_id = ? AND status = 'open' ORDER BY id DESC").all(pid(ownerId)).map((p) => {
            const items = itemsOf(p.id);
            const assigns = db.prepare("SELECT * FROM ec_train_assign WHERE plan_id = ? AND status <> 'cancelled' ORDER BY id").all(p.id).map((a) => {
                const self = a.recipient_id === pid(ownerId);
                const out = { id: a.id, self, alias: self ? '' : a.alias || '', tail: self ? '' : a.tail || '', status: a.status === 'declined' ? 'declined' : a.status };
                if (a.status === 'accepted' && items.length) {
                    const done = db.prepare("SELECT COUNT(*) AS n FROM ec_train_prog WHERE recipient_id = ? AND status = 'done' AND item_id IN (SELECT id FROM ec_train_items WHERE plan_id = ?)").get(a.recipient_id, p.id).n;
                    const started = db.prepare("SELECT COUNT(*) AS n FROM ec_train_prog WHERE recipient_id = ? AND status = 'started' AND item_id IN (SELECT id FROM ec_train_items WHERE plan_id = ?)").get(a.recipient_id, p.id).n;
                    out.done = done; out.started = started; out.total = items.length;
                }
                return out;
            });
            return { id: p.id, name: p.name, note: p.note || '', createdAt: p.created_at, items, assigns };
        });
    }
    // «Para mí»: lo que me tocó (mis planes y los que otras personas me dieron y acepté) y las invitaciones que esperan mi respuesta
    function mineFor(recipientId) {
        const rid = pid(recipientId);
        const invites = db.prepare("SELECT a.id, a.created_at, a.owner_id, p.name, p.note, p.id AS plan_id FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'pending' AND p.status = 'open' ORDER BY a.id DESC").all(rid)
            .map((r) => ({ id: r.id, plan: r.name, note: r.note || '', from: nameOf(r.owner_id), count: db.prepare('SELECT COUNT(*) AS n FROM ec_train_items WHERE plan_id = ?').get(r.plan_id).n, createdAt: r.created_at, items: itemsOf(r.plan_id).map((i) => ({ title: i.title, due: i.due })) }));
        const plans = db.prepare("SELECT a.id AS assign_id, a.owner_id, p.* FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'accepted' AND p.status = 'open' ORDER BY a.id DESC").all(rid).map((p) => {
            const prog = new Map(db.prepare('SELECT item_id, status, started_at, done_at FROM ec_train_prog WHERE recipient_id = ?').all(rid).map((r) => [r.item_id, r]));
            const items = itemsOf(p.id).map((i) => { const g = prog.get(i.id); return { ...i, status: g ? g.status : 'pending', startedAt: g ? g.started_at : '', doneAt: g ? g.done_at : '' }; });
            return { id: p.id, assignId: p.assign_id, name: p.name, note: p.note || '', self: p.owner_id === rid, from: p.owner_id === rid ? '' : nameOf(p.owner_id), items, done: items.filter((i) => i.status === 'done').length, total: items.length };
        });
        return { invites, plans };
    }
    // Aceptar, «Ahora no» o «Ahora no y no quiero más planes de esta persona»
    function answer(recipientId, assignId, action) {
        const a = db.prepare("SELECT * FROM ec_train_assign WHERE id = ? AND recipient_id = ? AND status = 'pending'").get(pid(assignId), pid(recipientId));
        if (!a) return { error: 'NOT_FOUND' };
        const t = nowIso();
        db.transaction(() => {
            db.prepare('UPDATE ec_train_assign SET status = ?, answered_at = ? WHERE id = ?').run(action === 'accept' ? 'accepted' : 'declined', t, a.id);
            if (action === 'block') {
                db.prepare('INSERT OR IGNORE INTO ec_train_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').run(pid(recipientId), a.owner_id, t);
                db.prepare("UPDATE ec_train_assign SET status = 'declined', answered_at = ? WHERE recipient_id = ? AND owner_id = ? AND status = 'pending'").run(t, pid(recipientId), a.owner_id);
            }
        })();
        return { ok: true };
    }
    // Empezar / terminar / quitar «terminada» (solo lo mío y solo de un plan que acepté)
    function mark(recipientId, itemId, action) {
        const it = db.prepare("SELECT i.id FROM ec_train_items i JOIN ec_train_plans p ON p.id = i.plan_id JOIN ec_train_assign a ON a.plan_id = p.id WHERE i.id = ? AND a.recipient_id = ? AND a.status = 'accepted' AND p.status = 'open'").get(pid(itemId), pid(recipientId));
        if (!it) return { error: 'NOT_FOUND' };
        const cur = db.prepare('SELECT * FROM ec_train_prog WHERE item_id = ? AND recipient_id = ?').get(it.id, pid(recipientId));
        const t = nowIso();
        if (action === 'start') { if (!cur) db.prepare("INSERT INTO ec_train_prog (item_id, recipient_id, status, started_at, done_at) VALUES (?, ?, 'started', ?, '')").run(it.id, pid(recipientId), t); }
        else if (action === 'done') {
            if (!cur) db.prepare("INSERT INTO ec_train_prog (item_id, recipient_id, status, started_at, done_at) VALUES (?, ?, 'done', ?, ?)").run(it.id, pid(recipientId), t, t);
            else if (cur.status !== 'done') db.prepare("UPDATE ec_train_prog SET status = 'done', done_at = ? WHERE item_id = ? AND recipient_id = ?").run(t, it.id, pid(recipientId));
        } else if (action === 'undo') { if (cur && cur.status === 'done') db.prepare("UPDATE ec_train_prog SET status = 'started', done_at = '' WHERE item_id = ? AND recipient_id = ?").run(it.id, pid(recipientId)); }
        else return { error: 'ACTION' };
        return { ok: true };
    }

    // ---- «Mis datos de Capacitación» (descargar y borrar) ----
    function dataCounts(personId) {
        const plans = db.prepare('SELECT COUNT(*) AS n FROM ec_train_plans WHERE owner_id = ?').get(pid(personId)).n;
        const received = db.prepare('SELECT COUNT(*) AS n FROM ec_train_assign WHERE recipient_id = ? AND owner_id <> recipient_id').get(pid(personId)).n;
        return { plans, received, total: plans + received };
    }
    const exportAll = (personId) => ({ mine: plansOf(personId), received: mineFor(personId) });
    function eraseAll(personId) {
        const n = dataCounts(personId);
        db.transaction(() => {
            db.prepare('DELETE FROM ec_train_plans WHERE owner_id = ?').run(pid(personId));
            db.prepare('DELETE FROM ec_train_assign WHERE recipient_id = ?').run(pid(personId));
            db.prepare('DELETE FROM ec_train_prog WHERE recipient_id = ?').run(pid(personId));
            db.prepare('DELETE FROM ec_train_blocks WHERE blocker_id = ? OR blocked_id = ?').run(pid(personId), pid(personId));
        })();
        return n;
    }
    // Lo que se muestra en /me: cuántas invitaciones esperan, y si ya tiene algo recibido (aunque el servicio no esté abierto para ella, lo que le asignaron lo puede ver y hacer)
    function summaryOf(personId) {
        const invites = pendingFor(personId);
        const active = db.prepare("SELECT COUNT(*) AS n FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'accepted' AND p.status = 'open'").get(pid(personId)).n;
        const n = dataCounts(personId);
        return { invites, active, plans: n.plans, hasData: n.total > 0 };
    }
    // Los avisos de la campana (nunca texto de capacitaciones más allá del nombre del plan y el nombre de quien lo manda):
    //   · invite = alguien te dio un plan y espera tu respuesta · answered = alguien aceptó (o no) tu plan · completed = alguien terminó todas las capacitaciones de tu plan
    function noticesOf(personId) {
        const out = [];
        const since = new Date(Date.now() - NOTICE_DAYS * 86400000).toISOString();
        db.prepare("SELECT a.id, a.created_at, a.owner_id, p.name FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'pending' AND p.status = 'open' ORDER BY a.id DESC LIMIT 50").all(pid(personId))
            .forEach((r) => out.push({ key: `trn:inv:${r.id}`, source: 'training', kind: 'invite', at: r.created_at, plan: r.name, from: nameOf(r.owner_id) }));
        db.prepare("SELECT a.id, a.answered_at, a.alias, a.tail, a.recipient_id, a.status, p.name FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.owner_id = ? AND a.recipient_id <> a.owner_id AND a.status = 'accepted' AND a.answered_at >= ? AND p.status = 'open' ORDER BY a.answered_at DESC LIMIT 50").all(pid(personId), since)
            .forEach((r) => out.push({ key: `trn:ans:${r.id}`, source: 'training', kind: 'accepted', at: r.answered_at, plan: r.name, who: r.alias || `••${r.tail}` }));
        db.prepare("SELECT a.id, a.alias, a.tail, a.recipient_id, p.name, p.id AS plan_id FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.owner_id = ? AND a.recipient_id <> a.owner_id AND a.status = 'accepted' AND p.status = 'open'").all(pid(personId)).forEach((r) => {
            const total = db.prepare('SELECT COUNT(*) AS n FROM ec_train_items WHERE plan_id = ?').get(r.plan_id).n;
            if (!total) return;
            const last = db.prepare("SELECT COUNT(*) AS n, MAX(done_at) AS at FROM ec_train_prog WHERE recipient_id = ? AND status = 'done' AND item_id IN (SELECT id FROM ec_train_items WHERE plan_id = ?)").get(r.recipient_id, r.plan_id);
            if (last.n === total && last.at && last.at >= since) out.push({ key: `trn:done:${r.id}:${last.at}`, source: 'training', kind: 'completed', at: last.at, plan: r.name, who: r.alias || `••${r.tail}` });
        });
        return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    }
    return { createPlan, updatePlan, addPeople, cancelPlan, removeAssign, plansOf, mineFor, answer, mark, dataCounts, exportAll, eraseAll, summaryOf, noticesOf };
};
module.exports.readPlan = readPlan;
module.exports.LIMITS = { NAME_MAX, NOTE_MAX, TITLE_MAX, URL_MAX, ALIAS_MAX, MAX_ITEMS, MAX_PEOPLE, MAX_OPEN_PLANS, MAX_PENDING_PER_PERSON };
