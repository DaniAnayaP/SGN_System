'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN (Daniel, 2026-12-21): el servicio de UMBRAL (App 2, /mi) para armar planes de capacitación PARA TI y para quien tú quieras. db.js lo carga con UNA línea y exporta `endTrain`.
//   ec_train_plans      un plan de la persona: su NOMBRE es el OBJETIVO («Supervisor de Operaciones»), su nota es la DESCRIPCIÓN, y trae su clase (Promoción…), su tipo (individual, pareja, equipo, varios) y si es Personal o Laboral
//   ec_train_sections   las secciones del plan («Teoría», «Práctica»…); una sección puede depender de otra
//   ec_train_items      las ACTIVIDADES de cada sección: qué hay que hacer, material, fecha límite, entrega (nada, liga o texto), evaluación (nada, prueba precargada o revisión de una persona), mínimo para aprobar, intentos y de cuál depende
//   ec_train_resp       los RESPONSABLES de cada actividad (cada persona entrega lo suyo); sin filas = todas las personas que aceptaron
//   ec_train_questions  las preguntas de una prueba precargada (la respuesta correcta SOLO la ve quien armó el plan)
//   ec_train_attempts   cada intento de una persona en una prueba (respuestas, aciertos y nota; la nota la pone el SERVIDOR)
//   ec_train_assign     a quién se le dio el plan: la persona misma («Para mí», se acepta sola) o alguien con cuenta de Umbral que debe ACEPTAR («Aceptar» / «Ahora no»); `main` = su objetivo principal
//   ec_train_prog       el avance de cada persona en cada actividad: en curso, entregada (en revisión), por corregir, aprobada o no aprobada, con su nota
//   ec_train_blocks     quien dijo «Ahora no y no quiero más planes de esta persona»: esa persona ya no le puede mandar planes (sin que se entere: ve solo «No aceptó»)
//   CERTIFICADOS (pieza 2, 2026-12-21): un certificado POR SECCIÓN, con dos firmas dibujadas (la de quien da la capacitación, que se carga una vez junto con el plan, y la de quien la tomó, que firma con el dedo al terminar)
//   ec_train_signatures «Mi firma» (un PNG por persona, privado: solo su dueña lo lee) · ec_train_sections.cert / trainer_sig (la sección lleva certificado y la copia de la firma de quien da la capacitación)
//   ec_train_certs      el certificado EMITIDO: copia del texto (persona, quien dio la capacitación, plan, sección, área, calificación) y de las dos firmas; es de la PERSONA: sobrevive a que el plan se cierre o se borre. Se verifica solo por su `token` (nunca por el folio)
//   ec_train_cert_seq   el consecutivo del folio por año (nunca se reutiliza)
// Reglas de privacidad (decisiones de Daniel, 2026-12-21):
//   · Solo se invita a personas que YA TIENEN cuenta de Umbral (se busca por su celular). Si el celular no tiene cuenta NO se guarda nada de esa persona (ni celular ni nombre) y se le dice a quien arma el plan: «esa persona aún no tiene Umbral».
//   · Nadie manda SMS ni correo: el aviso llega a la campana (y a «Para mí») de quien debe aceptar. Quien arma el plan SOLO ve el avance, las entregas y las notas de las personas que ACEPTARON; las que no aceptaron (o bloquearon) salen solo como «No aceptó».
//   · Cada persona ve SOLO lo suyo: su avance y su nota; de las demás personas del plan no ve nombres ni notas (solo cuántas son). La respuesta correcta de una prueba NUNCA sale de aquí hacia quien la contesta.
//   · Topes razonables: 20 personas por plan, 50 planes abiertos por persona, 10 secciones y 30 actividades por plan, 30 preguntas por prueba, 10 invitaciones pendientes por persona, 1 invitación pendiente de la misma persona hacia la misma persona.
//   · Nada de esto lo lee un negocio, un administrador ni SGN: toda lectura y escritura filtra por la persona.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const learn = require('./endLearn');
const ec = require('./endCustomers');
const certKit = require('./endTrainCert');
const fileKit = require('./endTrainFiles');

const NAME_MAX = 80;
const NOTE_MAX = 600;
const TITLE_MAX = 80;
const SEC_TITLE_MAX = 60;
const DESCR_MAX = 600;
const URL_MAX = 500;
const ALIAS_MAX = 40;
const Q_MAX = 200;
const OPT_MAX = 100;
const ENTREGA_TEXT_MAX = 2000;
const GRADE_NOTE_MAX = 500;
const MAX_SECTIONS = 10;
const MAX_ITEMS = 30;
const MAX_QUESTIONS = 30;
const MAX_PEOPLE = 20;
const MAX_OPEN_PLANS = 50;
const MAX_PENDING_PER_PERSON = 10;
const PASS_DEFAULT = 70;
const ATTEMPTS_DEFAULT = 2;
const NOTICE_DAYS = 14;
const KINDS = ['promotion', 'induction', 'certification', 'development', 'other'];
const MODE_LIMIT = { individual: 1, pair: 2, team: MAX_PEOPLE, several: MAX_PEOPLE };
const AREAS = ['work', 'personal'];
const ENTREGAS = ['none', 'link', 'text', 'file', 'video']; // pieza 3: «archivo» y «video» se entregan con un archivo de la biblioteca de la persona (endTrainFilesDb.js)
const EVALS = ['none', 'test', 'review'];
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
// Un entero dentro de un rango (acepta "70" o 70); vacío = el valor de fábrica; fuera de rango = NaN
const intIn = (v, min, max, dflt) => {
    if (v === undefined || v === null || v === '') return dflt;
    const n = typeof v === 'string' && /^-?\d{1,4}$/.test(v.trim()) ? Number(v) : v;
    return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
};

function readQuestions(arr) {
    if (!Array.isArray(arr) || !arr.length) return { code: 'TEST_QUESTIONS' };
    if (arr.length > MAX_QUESTIONS) return { code: 'TOO_MANY_QUESTIONS' };
    const out = [];
    for (const q of arr) {
        const x = q && typeof q === 'object' ? q : {};
        const t = learn.cleanText(x.text, Q_MAX, { required: true }); if (t.code) return { code: 'Q_TEXT' };
        if (!Array.isArray(x.options) || x.options.length < 2 || x.options.length > 5) return { code: 'Q_OPTIONS' };
        const options = [];
        for (const o of x.options) { const r = learn.cleanText(o, OPT_MAX, { required: true }); if (r.code) return { code: 'Q_OPTIONS' }; options.push(r.text); }
        const correct = intIn(x.correct, 0, options.length - 1, NaN);
        if (Number.isNaN(correct)) return { code: 'Q_CORRECT' };
        out.push({ text: t.text, options, correct });
    }
    return { questions: out };
}

// Lo que llega de la pantalla al armar un plan. Devuelve { fields, sections, people, self } o { code }.
//   · sections = [{ title, dep, items: [{ title, descr, url, due, entrega, eval, passMin, attempts, onFail, dep, resp, questions }] }]
//     `dep` de una sección = el NÚMERO (desde 1) de una sección anterior; `dep` de una actividad = el NÚMERO (desde 1, contando todas las del plan en orden) de una actividad anterior.
//   · Sin `sections` se acepta la forma vieja (`items` planos) como una sola sección sin evaluaciones.
function readPlan(body, { partial = false } = {}) {
    const b = body && typeof body === 'object' ? body : {};
    const has = (k) => b[k] !== undefined;
    const fields = {};
    if (!partial || has('name')) { const r = learn.cleanText(b.name, NAME_MAX, { required: true }); if (r.code) return { code: 'NAME' }; fields.name = r.text; }
    if (!partial || has('note')) { const r = learn.cleanText(b.note, NOTE_MAX); if (r.code) return { code: 'NOTE' }; fields.note = r.text; }
    if (has('kind')) { const k = b.kind === null || b.kind === '' ? '' : b.kind; if (k !== '' && !KINDS.includes(k)) return { code: 'KIND' }; fields.kind = k; }
    if (has('area')) { if (!AREAS.includes(b.area)) return { code: 'AREA' }; fields.area = b.area; }
    if (has('mode')) { if (!MODE_LIMIT[b.mode]) return { code: 'MODE' }; fields.mode = b.mode; }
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
    const self = b.self === true;
    if (partial) return { fields, sections: null, people, self };

    // ---- la estructura: secciones → actividades ----
    let rawSections;
    if (Array.isArray(b.sections)) rawSections = b.sections;
    else if (Array.isArray(b.items)) rawSections = [{ title: '', items: b.items }];
    else return { code: 'ITEMS' };
    if (!rawSections.length) return { code: 'ITEMS' };
    if (rawSections.length > MAX_SECTIONS) return { code: 'TOO_MANY_SECTIONS' };
    const phones = new Set(people.map((p) => p.phone));
    const sections = [];
    let flat = 0;
    let hasReview = false;
    for (let si = 0; si < rawSections.length; si += 1) {
        const rs = rawSections[si] && typeof rawSections[si] === 'object' ? rawSections[si] : {};
        const st = learn.cleanText(rs.title, SEC_TITLE_MAX); if (st.code) return { code: 'SECTION_TITLE' };
        const sdep = intIn(rs.dep, 0, si, 0); if (Number.isNaN(sdep)) return { code: 'SECTION_DEP' }; // solo una sección ANTERIOR (así nunca hay ciclos)
        let cert = 0; // sin decir nada = sin certificado (así los clientes viejos no cambian); la pantalla nueva manda «sí» por omisión
        if (rs.cert !== undefined && rs.cert !== null) { if (rs.cert === true || rs.cert === 1) cert = 1; else if (rs.cert === false || rs.cert === 0) cert = 0; else return { code: 'SECTION_CERT' }; }
        if (!Array.isArray(rs.items) || !rs.items.length) return { code: 'SECTION_EMPTY' };
        const items = [];
        for (const it of rs.items) {
            flat += 1;
            if (flat > MAX_ITEMS) return { code: 'TOO_MANY_ITEMS' };
            const x = it && typeof it === 'object' ? it : {};
            const t = learn.cleanText(x.title, TITLE_MAX, { required: true }); if (t.code) return { code: 'ITEM_TITLE' };
            const d = learn.cleanText(x.descr, DESCR_MAX); if (d.code) return { code: 'ITEM_DESCR' };
            const u = learn.readLink(x.url); if (u.code) return { code: 'ITEM_URL' };
            const due = x.due === undefined || x.due === null ? '' : String(x.due).trim();
            if (due && !isDay(due)) return { code: 'ITEM_DUE' };
            const entrega = x.entrega === undefined || x.entrega === null || x.entrega === '' ? 'none' : x.entrega;
            if (!ENTREGAS.includes(entrega)) return { code: 'ITEM_ENTREGA' };
            const evalKind = x.eval === undefined || x.eval === null || x.eval === '' ? 'none' : x.eval;
            if (!EVALS.includes(evalKind)) return { code: 'ITEM_EVAL' };
            const passMin = intIn(x.passMin, 0, 100, PASS_DEFAULT); if (Number.isNaN(passMin)) return { code: 'ITEM_PASS' };
            const attempts = intIn(x.attempts, 1, 5, ATTEMPTS_DEFAULT); if (Number.isNaN(attempts)) return { code: 'ITEM_ATTEMPTS' };
            const onFail = x.onFail === undefined || x.onFail === null || x.onFail === '' ? 'retry' : x.onFail;
            if (!['retry', 'fail'].includes(onFail)) return { code: 'ITEM_ONFAIL' };
            const dep = intIn(x.dep, 0, flat - 1, 0); if (Number.isNaN(dep)) return { code: 'ITEM_DEP' }; // solo una actividad ANTERIOR del mismo plan
            let resp = [];
            if (x.resp !== undefined && x.resp !== null) {
                if (!Array.isArray(x.resp) || x.resp.length > MAX_PEOPLE + 1) return { code: 'ITEM_RESP' };
                for (const r of x.resp) {
                    let ref;
                    if (r === 'self') { if (!self) return { code: 'ITEM_RESP' }; ref = 'self'; }
                    else { const phone = ec.cleanPhone(typeof r === 'string' || typeof r === 'number' ? String(r) : ''); if (!ec.validPhone(phone) || !phones.has(phone)) return { code: 'ITEM_RESP' }; ref = phone; }
                    if (!resp.includes(ref)) resp.push(ref);
                }
            }
            let material = [];
            if (x.material !== undefined && x.material !== null) { if (!Array.isArray(x.material) || x.material.length > 5) return { code: 'MATERIAL_FILE' }; material = x.material; }
            if (evalKind === 'review') { hasReview = true; if (resp.includes('self')) return { code: 'REVIEW_SELF' }; } // quien arma el plan es quien califica: no se califica a sí mismo
            let questions = [];
            if (evalKind === 'test') { const q = readQuestions(x.questions); if (q.code) return { code: q.code }; questions = q.questions; }
            items.push({ title: t.text, descr: d.text || '', url: u.url || '', due, entrega: evalKind === 'test' ? 'none' : entrega, eval: evalKind, passMin, attempts, onFail, dep, resp, questions, material });
        }
        sections.push({ title: st.text || '', dep: sdep, cert, items });
    }
    if (hasReview && !people.length) return { code: 'REVIEW_NEEDS_OTHER' }; // un plan solo para ti no puede tener actividades que otra persona califica
    let mode = fields.mode;
    const count = (self ? 1 : 0) + people.length;
    if (mode) { if (count > MODE_LIMIT[mode]) return { code: 'MODE_LIMIT' }; }
    else mode = count <= 1 ? 'individual' : count === 2 ? 'pair' : 'team';
    fields.mode = mode;
    if (!fields.area) fields.area = 'work';
    if (fields.kind === undefined) fields.kind = '';
    // el material de TODO el plan (archivos de la biblioteca de quien lo arma; la base revisa que sean suyos y listos)
    let planMaterial = [];
    if (b.material !== undefined && b.material !== null) { if (!Array.isArray(b.material) || b.material.length > fileKit.MAX_MATERIAL_PER_PLAN) return { code: 'MATERIAL_FILE' }; planMaterial = b.material; }
    return { fields, sections, people, self, planMaterial };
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
        CREATE TABLE IF NOT EXISTS ec_train_sections (
            id                 INTEGER PRIMARY KEY AUTOINCREMENT,
            plan_id            INTEGER NOT NULL REFERENCES ec_train_plans(id) ON DELETE CASCADE,
            pos                INTEGER NOT NULL DEFAULT 0,
            title              TEXT NOT NULL DEFAULT '',
            depends_on_section INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_sections_plan ON ec_train_sections(plan_id);
        CREATE TABLE IF NOT EXISTS ec_train_resp (
            item_id   INTEGER NOT NULL REFERENCES ec_train_items(id) ON DELETE CASCADE,
            assign_id INTEGER NOT NULL REFERENCES ec_train_assign(id) ON DELETE CASCADE,
            PRIMARY KEY (item_id, assign_id)
        );
        CREATE TABLE IF NOT EXISTS ec_train_questions (
            id      INTEGER PRIMARY KEY AUTOINCREMENT,
            item_id INTEGER NOT NULL REFERENCES ec_train_items(id) ON DELETE CASCADE,
            pos     INTEGER NOT NULL DEFAULT 0,
            text    TEXT NOT NULL,
            options TEXT NOT NULL,
            correct INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_questions_item ON ec_train_questions(item_id);
        CREATE TABLE IF NOT EXISTS ec_train_attempts (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            item_id      INTEGER NOT NULL REFERENCES ec_train_items(id) ON DELETE CASCADE,
            recipient_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            started_at   TEXT NOT NULL,
            finished_at  TEXT NOT NULL DEFAULT '',
            answers      TEXT NOT NULL DEFAULT '{}',
            correct      INTEGER NOT NULL DEFAULT 0,
            total        INTEGER NOT NULL DEFAULT 0,
            grade        INTEGER,
            passed       INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_attempts_item ON ec_train_attempts(item_id, recipient_id);
        CREATE TABLE IF NOT EXISTS ec_train_signatures (
            person_id  INTEGER PRIMARY KEY REFERENCES ec_persons(id) ON DELETE CASCADE,
            png        BLOB NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_train_cert_seq (
            year INTEGER PRIMARY KEY,
            n    INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS ec_train_certs (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id     INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            plan_id       INTEGER NOT NULL,
            section_id    INTEGER NOT NULL,
            folio         TEXT NOT NULL UNIQUE,
            token         TEXT NOT NULL UNIQUE,
            person_name   TEXT NOT NULL DEFAULT '',
            trainer_id    INTEGER NOT NULL DEFAULT 0,
            trainer_name  TEXT NOT NULL DEFAULT '',
            plan_name     TEXT NOT NULL DEFAULT '',
            section_num   INTEGER NOT NULL DEFAULT 1,
            section_title TEXT NOT NULL DEFAULT '',
            area          TEXT NOT NULL DEFAULT 'work',
            grade         INTEGER,
            issued_at     TEXT NOT NULL,
            person_sig    BLOB,
            trainer_sig   BLOB,
            UNIQUE (person_id, plan_id, section_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_certs_person ON ec_train_certs(person_id, issued_at);
    `);
    // Columnas nuevas (la tabla ya existía en producción): se agregan una sola vez y los planes viejos siguen igual
    const hasCol = (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c);
    const addCol = (t, c, ddl) => { if (!hasCol(t, c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${ddl}`); };
    addCol('ec_train_plans', 'kind', "TEXT NOT NULL DEFAULT ''");
    addCol('ec_train_plans', 'mode', "TEXT NOT NULL DEFAULT ''");
    addCol('ec_train_plans', 'area', "TEXT NOT NULL DEFAULT 'work'");
    addCol('ec_train_items', 'section_id', 'INTEGER NOT NULL DEFAULT 0');
    addCol('ec_train_items', 'descr', "TEXT NOT NULL DEFAULT ''");
    addCol('ec_train_items', 'entrega', "TEXT NOT NULL DEFAULT 'none'");
    addCol('ec_train_items', 'eval', "TEXT NOT NULL DEFAULT 'none'");
    addCol('ec_train_items', 'depends_on', 'INTEGER NOT NULL DEFAULT 0');
    addCol('ec_train_items', 'pass_min', `INTEGER NOT NULL DEFAULT ${PASS_DEFAULT}`);
    addCol('ec_train_items', 'attempts', `INTEGER NOT NULL DEFAULT ${ATTEMPTS_DEFAULT}`);
    addCol('ec_train_items', 'on_fail', "TEXT NOT NULL DEFAULT 'retry'");
    addCol('ec_train_prog', 'entrega_text', "TEXT NOT NULL DEFAULT ''");
    addCol('ec_train_prog', 'entrega_url', "TEXT NOT NULL DEFAULT ''");
    addCol('ec_train_prog', 'submitted_at', "TEXT NOT NULL DEFAULT ''");
    addCol('ec_train_prog', 'grade', 'INTEGER');
    addCol('ec_train_prog', 'graded_at', "TEXT NOT NULL DEFAULT ''");
    addCol('ec_train_prog', 'note', "TEXT NOT NULL DEFAULT ''");
    addCol('ec_train_prog', 'attempts_used', 'INTEGER NOT NULL DEFAULT 0');
    addCol('ec_train_assign', 'main', 'INTEGER NOT NULL DEFAULT 0');
    addCol('ec_train_sections', 'cert', 'INTEGER NOT NULL DEFAULT 0');
    addCol('ec_train_sections', 'trainer_sig', 'BLOB');
    db.exec('CREATE INDEX IF NOT EXISTS idx_ec_train_items_section ON ec_train_items(section_id)');
    // Los planes de antes: una sola sección (sin título: se muestra «Sección 1») con todas sus capacitaciones como actividades sin entrega ni evaluación («Ya la terminé» sigue igual)
    db.prepare('SELECT DISTINCT plan_id FROM ec_train_items WHERE section_id = 0').all().forEach(({ plan_id: planId }) => db.transaction(() => {
        const sid = db.prepare("INSERT INTO ec_train_sections (plan_id, pos, title, depends_on_section) VALUES (?, 0, '', 0)").run(planId).lastInsertRowid;
        db.prepare('UPDATE ec_train_items SET section_id = ? WHERE plan_id = ? AND section_id = 0').run(sid, planId);
    })());

    const pid = (v) => Number(v) || 0;
    const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const nameOf = (id) => { const p = persons().getPerson(id); return p ? (p.nickname || p.name || '') : ''; };
    const planRow = (ownerId, id) => db.prepare('SELECT * FROM ec_train_plans WHERE id = ? AND owner_id = ?').get(pid(id), pid(ownerId));
    const openPlanCount = (ownerId) => db.prepare("SELECT COUNT(*) AS n FROM ec_train_plans WHERE owner_id = ? AND status = 'open'").get(pid(ownerId)).n;
    const pendingFor = (recipientId) => db.prepare("SELECT COUNT(*) AS n FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'pending' AND p.status = 'open'").get(pid(recipientId)).n;
    const blockedBy = (blockerId, blockedId) => !!db.prepare('SELECT 1 FROM ec_train_blocks WHERE blocker_id = ? AND blocked_id = ?').get(pid(blockerId), pid(blockedId));
    const modeOf = (p, n) => p.mode || (n <= 1 ? 'individual' : n === 2 ? 'pair' : 'team');
    const planCount = (planId) => db.prepare("SELECT COUNT(*) AS n FROM ec_train_assign WHERE plan_id = ? AND status <> 'cancelled'").get(pid(planId)).n;
    const avgOf = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);
    // ARCHIVOS (pieza 3): biblioteca, material de actividades, entregas con archivo o video y certificados de otras instituciones (endTrainFilesDb.js)
    const files = require('./endTrainFilesDb')(db, { pid, nowIso, mineItem: (rid, itemId) => mineItem(rid, itemId), ownsPlan: (ownerId, planId) => !!planRow(ownerId, planId) });

    // ---------------------------------------------------------------------------------
    // El plan completo en memoria (una sola vez por consulta): secciones, actividades, quién responde de cada una y el avance de cada persona
    // ---------------------------------------------------------------------------------
    function ctxOf(planId) {
        const plan = db.prepare('SELECT * FROM ec_train_plans WHERE id = ?').get(pid(planId)); if (!plan) return null;
        const sections = db.prepare('SELECT id, pos, title, depends_on_section AS dep, cert, trainer_sig IS NOT NULL AS has_sig FROM ec_train_sections WHERE plan_id = ? ORDER BY pos, id').all(plan.id);
        const items = db.prepare('SELECT * FROM ec_train_items WHERE plan_id = ? ORDER BY pos, id').all(plan.id);
        items.forEach((it, i) => { it.num = i + 1; });
        sections.forEach((s, i) => { s.num = i + 1; });
        const assigns = db.prepare("SELECT * FROM ec_train_assign WHERE plan_id = ? AND status <> 'cancelled' ORDER BY id").all(plan.id);
        const accepted = assigns.filter((a) => a.status === 'accepted');
        const respRows = db.prepare('SELECT r.item_id, r.assign_id FROM ec_train_resp r JOIN ec_train_items i ON i.id = r.item_id WHERE i.plan_id = ?').all(plan.id);
        const explicit = new Map();
        respRows.forEach((r) => { if (!explicit.has(r.item_id)) explicit.set(r.item_id, new Set()); explicit.get(r.item_id).add(r.assign_id); });
        const prog = new Map();
        db.prepare('SELECT p.* FROM ec_train_prog p JOIN ec_train_items i ON i.id = p.item_id WHERE i.plan_id = ?').all(plan.id).forEach((r) => prog.set(`${r.item_id}:${r.recipient_id}`, r));
        const byId = new Map(items.map((i) => [i.id, i]));
        const secById = new Map(sections.map((s) => [s.id, s]));
        // las personas (recipient_id) que responden de una actividad; en una de revisión nunca quien armó el plan (él es quien califica)
        const respCache = new Map();
        const respOf = (item) => {
            if (respCache.has(item.id)) return respCache.get(item.id);
            const set = explicit.get(item.id);
            let list = set && set.size ? accepted.filter((a) => set.has(a.id)) : accepted;
            if (item.eval === 'review') list = list.filter((a) => a.recipient_id !== plan.owner_id);
            const ids = list.map((a) => a.recipient_id);
            respCache.set(item.id, ids);
            return ids;
        };
        const statusOf = (itemId, rid) => { const g = prog.get(`${itemId}:${rid}`); return g ? g.status : 'pending'; };
        // ¿ya está «lista» esta actividad para esta persona? Si ella responde de ella: debe estar aprobada; si no, la hicieron todas las personas que responden
        const satisfied = (item, rid) => {
            const rs = respOf(item);
            if (rs.includes(rid)) return statusOf(item.id, rid) === 'done';
            return rs.length > 0 && rs.every((r) => statusOf(item.id, r) === 'done');
        };
        const sectionDone = (sec, rid) => items.filter((i) => i.section_id === sec.id).every((i) => satisfied(i, rid));
        // bloqueada = depende de otra actividad o de otra sección que aún no está lista PARA ESA PERSONA
        const lockOf = (item, rid) => {
            const dep = item.depends_on ? byId.get(item.depends_on) : null;
            if (dep && !satisfied(dep, rid)) return { type: 'item', num: dep.num };
            const sec = secById.get(item.section_id);
            const dsec = sec && sec.dep ? secById.get(sec.dep) : null;
            if (dsec && !sectionDone(dsec, rid)) return { type: 'section', num: dsec.num };
            return null;
        };
        const sectionLock = (sec, rid) => { const d = sec.dep ? secById.get(sec.dep) : null; return d && !sectionDone(d, rid) ? { type: 'section', num: d.num } : null; };
        return { plan, sections, items, assigns, accepted, explicit, prog, byId, secById, respOf, statusOf, satisfied, lockOf, sectionLock };
    }
    const questionsOf = (itemId, withCorrect) => db.prepare('SELECT id, pos, text, options, correct FROM ec_train_questions WHERE item_id = ? ORDER BY pos, id').all(pid(itemId)).map((q) => ({ id: q.id, text: q.text, options: JSON.parse(q.options), ...(withCorrect ? { correct: q.correct } : {}) }));

    // el avance de UNA persona en un plan: solo sus actividades
    function statsFor(ctx, rid) {
        const mine = ctx.items.filter((i) => ctx.respOf(i).includes(rid));
        const rows = mine.map((i) => ({ item: i, prog: ctx.prog.get(`${i.id}:${rid}`) || null }));
        const done = rows.filter((r) => r.prog && r.prog.status === 'done');
        const graded = rows.filter((r) => r.prog && (r.prog.status === 'done' || r.prog.status === 'failed') && r.prog.grade !== null && r.prog.grade !== undefined).map((r) => r.prog.grade);
        const total = mine.length;
        const finished = total > 0 && done.length === total;
        const doneAt = finished ? done.map((r) => r.prog.done_at).filter(Boolean).sort().pop() || '' : '';
        const sec = ctx.sections.map((s) => {
            const rs = rows.filter((r) => r.item.section_id === s.id);
            const sg = rs.filter((r) => r.prog && (r.prog.status === 'done' || r.prog.status === 'failed') && r.prog.grade !== null && r.prog.grade !== undefined).map((r) => r.prog.grade);
            return { id: s.id, num: s.num, title: s.title, total: rs.length, done: rs.filter((r) => r.prog && r.prog.status === 'done').length, grade: avgOf(sg) };
        });
        return { total, done: done.length, pct: total ? Math.round((done.length / total) * 100) : 0, grade: avgOf(graded), finished, doneAt, sections: sec, rows };
    }
    function itemView(ctx, item, rid) {
        const mine = ctx.respOf(item).includes(rid);
        const g = mine ? ctx.prog.get(`${item.id}:${rid}`) : null;
        const lock = mine ? ctx.lockOf(item, rid) : null;
        const dep = item.depends_on ? ctx.byId.get(item.depends_on) : null;
        const qn = item.eval === 'test' ? db.prepare('SELECT COUNT(*) AS n FROM ec_train_questions WHERE item_id = ?').get(item.id).n : 0;
        return {
            id: item.id, num: item.num, title: item.title, descr: item.descr || '', url: item.url || '', due: item.due_on || '', entrega: item.entrega || 'none', eval: item.eval || 'none', passMin: item.pass_min, attempts: item.attempts, onFail: item.on_fail, questions: qn,
            depNum: dep ? dep.num : 0, mine, people: ctx.respOf(item).length, locked: !!lock, lock,
            status: mine ? (g ? g.status : 'pending') : '', grade: g && g.grade !== null && g.grade !== undefined ? g.grade : null, note: g ? g.note || '' : '', startedAt: g ? g.started_at : '', doneAt: g ? g.done_at : '', submittedAt: g ? g.submitted_at || '' : '', gradedAt: g ? g.graded_at || '' : '',
            attemptsUsed: g ? g.attempts_used || 0 : 0, entregaText: g ? g.entrega_text || '' : '', entregaUrl: g ? g.entrega_url || '' : '',
            material: mine && !lock ? files.materialOf(item.id) : [], entregaFile: mine ? files.entregaOf(item.id, rid) : null,
        };
    }
    // la persona ya terminó TODAS sus actividades de la sección (y tiene al menos una): ya puede firmar su certificado
    const ownDone = (ctx, sec, rid) => { const mine = ctx.items.filter((i) => i.section_id === sec.id && ctx.respOf(i).includes(rid)); return mine.length > 0 && mine.every((i) => ctx.statusOf(i.id, rid) === 'done'); };
    function planViewFor(ctx, rid, assign) {
        const st = statsFor(ctx, rid);
        const issued = new Map(db.prepare('SELECT id, section_id FROM ec_train_certs WHERE person_id = ? AND plan_id = ?').all(pid(rid), ctx.plan.id).map((r) => [r.section_id, r.id]));
        const sections = ctx.sections.map((s) => {
            const ss = st.sections.find((x) => x.id === s.id);
            const lock = ctx.sectionLock(s, rid);
            // el certificado de la sección: «none» (no lleva), «pending» (lleva, aún no termina), «ready» (terminada: ya puede firmar) o «issued» (ya lo firmó)
            const certState = issued.has(s.id) ? 'issued' : !s.cert ? 'none' : ownDone(ctx, s, pid(rid)) ? 'ready' : 'pending';
            return { id: s.id, num: s.num, title: s.title, depNum: s.dep && ctx.secById.get(s.dep) ? ctx.secById.get(s.dep).num : 0, locked: !!lock, total: ss.total, done: ss.done, grade: ss.grade, cert: !!s.cert, certState, certId: issued.get(s.id) || 0, items: ctx.items.filter((i) => i.section_id === s.id).map((i) => itemView(ctx, i, rid)) };
        });
        const pending = st.rows.filter((r) => !(r.prog && r.prog.status === 'done') && r.item.due_on).map((r) => r.item.due_on).sort();
        const owner = ctx.plan.owner_id;
        return {
            id: ctx.plan.id, assignId: assign.id, name: ctx.plan.name, note: ctx.plan.note || '', self: owner === rid, from: owner === rid ? '' : nameOf(owner), kind: ctx.plan.kind || '', mode: modeOf(ctx.plan, ctx.assigns.length), area: ctx.plan.area || 'work',
            main: !!assign.main, others: Math.max(0, ctx.accepted.length - 1), material: files.planMaterialOf(ctx.plan.id), sections, total: st.total, done: st.done, pct: st.pct, grade: st.grade, finished: st.finished, doneAt: st.doneAt, nextDue: pending[0] || '', createdAt: ctx.plan.created_at,
        };
    }

    // «Mi objetivo» y los números de la persona: se calculan SOLO con sus planes aceptados y abiertos
    function buildSummary(plans, ctxMap) {
        const finished = plans.filter((p) => p.finished);
        const pendingPlans = plans.filter((p) => !p.finished);
        const withGrade = plans.filter((p) => p.grade !== null);
        const pick = pendingPlans.find((p) => p.main) || [...pendingPlans].sort((a, b) => b.assignId - a.assignId)[0] || null;
        let goal = null;
        if (pick) goal = { planId: pick.id, assignId: pick.assignId, name: pick.name, note: pick.note, pct: pick.pct, done: pick.done, total: pick.total, grade: pick.grade, main: pick.main, sections: pick.sections.map((s) => ({ num: s.num, title: s.title, done: s.done, total: s.total })) };
        const months = []; const base = new Date();
        for (let k = 5; k >= 0; k -= 1) { const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - k, 1)); months.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`); }
        const byMonth = months.map((m) => ({ month: m, n: finished.filter((p) => String(p.doneAt || '').slice(0, 7) === m).length }));
        const area = (a) => ({ done: finished.filter((p) => p.area === a).length, pending: pendingPlans.filter((p) => p.area === a).length });
        const upcoming = [];
        plans.forEach((p) => { const ctx = ctxMap.get(p.id); if (!ctx) return; p.sections.forEach((s) => s.items.forEach((i) => { if (i.mine && i.due && i.status !== 'done') upcoming.push({ planId: p.id, plan: p.name, itemId: i.id, num: i.num, title: i.title, due: i.due }); })); });
        upcoming.sort((a, b) => a.due.localeCompare(b.due) || a.itemId - b.itemId);
        const perPlan = plans.map((p) => {
            const mins = p.sections.flatMap((s) => s.items).filter((i) => i.mine && i.eval !== 'none').map((i) => i.passMin);
            return { id: p.id, name: p.name, pct: p.pct, grade: p.grade, done: p.finished, doneAt: p.doneAt, area: p.area, min: mins.length ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : PASS_DEFAULT };
        });
        return { all: plans.length, pending: pendingPlans.length, done: finished.length, avg: avgOf(withGrade.map((p) => p.grade)), withGrade: withGrade.length, goal, byArea: { work: area('work'), personal: area('personal') }, byMonth, upcoming: upcoming.slice(0, 5), perPlan };
    }
    // Los planes que esta persona acepta y tiene abiertos, ya calculados
    function loadPlansFor(rid) {
        const rows = db.prepare("SELECT a.* FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'accepted' AND p.status = 'open' ORDER BY a.id DESC").all(pid(rid));
        const ctxMap = new Map(); const plans = [];
        rows.forEach((a) => { const ctx = ctxOf(a.plan_id); if (!ctx) return; ctxMap.set(ctx.plan.id, ctx); plans.push(planViewFor(ctx, pid(rid), a)); });
        return { plans, ctxMap };
    }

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
    // «self» o el celular que se tecleó → la fila de a quién se le dio el plan (si esa persona sí quedó en el plan)
    function assignOfRef(planId, ownerId, ref) {
        const rid = ref === 'self' ? pid(ownerId) : (persons().findByPhone(ref) || {}).id;
        if (!rid) return null;
        return db.prepare("SELECT id FROM ec_train_assign WHERE plan_id = ? AND recipient_id = ? AND status <> 'cancelled'").get(pid(planId), rid) || null;
    }
    function createPlan(ownerId, parsed) {
        if (openPlanCount(ownerId) >= MAX_OPEN_PLANS) return { error: 'TOO_MANY_PLANS' };
        if (!parsed.self && !parsed.people.length) return { error: 'NO_ONE' };
        // con certificado y OTRAS personas, quien arma el plan debe tener su firma guardada (se copia a la sección: «se carga una vez, junto con la evaluación»); un plan solo para ti se firma solo por ti
        let trainerSig = null;
        if (parsed.sections.some((x) => x.cert) && parsed.people.length) { trainerSig = sigBlobOf(ownerId); if (!trainerSig) return { error: 'SIGNATURE_NEEDED' }; }
        // el material de cada actividad: archivos MÍOS y ya listos (la base lo revisa; el navegador solo manda los números)
        const matIds = [];
        for (const s of parsed.sections) for (const it of s.items) { const m = files.readMaterialIds(ownerId, it.material); if (m.error) return { error: 'MATERIAL_FILE' }; matIds.push(m.ids); }
        const planMat = files.readMaterialIds(ownerId, parsed.planMaterial, fileKit.MAX_MATERIAL_PER_PLAN); if (planMat.error) return { error: 'MATERIAL_FILE' };
        const t = nowIso();
        let id = 0; let results = [];
        db.transaction(() => {
            const f = parsed.fields;
            id = db.prepare('INSERT INTO ec_train_plans (owner_id, name, note, status, created_at, updated_at, kind, mode, area) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(pid(ownerId), f.name, f.note || '', 'open', t, t, f.kind || '', f.mode || '', f.area || 'work').lastInsertRowid;
            const insSec = db.prepare('INSERT INTO ec_train_sections (plan_id, pos, title, depends_on_section, cert, trainer_sig) VALUES (?, ?, ?, 0, ?, ?)');
            const insItem = db.prepare('INSERT INTO ec_train_items (plan_id, pos, title, url, due_on, section_id, descr, entrega, eval, depends_on, pass_min, attempts, on_fail) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)');
            const insQ = db.prepare('INSERT INTO ec_train_questions (item_id, pos, text, options, correct) VALUES (?, ?, ?, ?, ?)');
            const secIds = []; const itemIds = []; const flatItems = []; let pos = 0;
            parsed.sections.forEach((s, si) => {
                const sid = insSec.run(id, si, s.title, s.cert ? 1 : 0, s.cert && trainerSig ? trainerSig : null).lastInsertRowid; secIds.push(sid);
                s.items.forEach((it) => {
                    const iid = insItem.run(id, pos, it.title, it.url, it.due, sid, it.descr, it.entrega, it.eval, it.passMin, it.attempts, it.onFail).lastInsertRowid;
                    pos += 1; itemIds.push(iid); flatItems.push(it);
                    it.questions.forEach((q, qi) => insQ.run(iid, qi, q.text, JSON.stringify(q.options), q.correct));
                });
            });
            parsed.sections.forEach((s, si) => { if (s.dep) db.prepare('UPDATE ec_train_sections SET depends_on_section = ? WHERE id = ?').run(secIds[s.dep - 1], secIds[si]); });
            flatItems.forEach((it, i) => { if (it.dep) db.prepare('UPDATE ec_train_items SET depends_on = ? WHERE id = ?').run(itemIds[it.dep - 1], itemIds[i]); });
            matIds.forEach((ids, i) => { if (ids.length) files.linkMaterial(itemIds[i], ids); });
            if (planMat.ids.length) files.linkPlanMaterial(id, planMat.ids);
            results = invite(ownerId, id, parsed.people, { self: parsed.self });
            const insResp = db.prepare('INSERT OR IGNORE INTO ec_train_resp (item_id, assign_id) VALUES (?, ?)');
            flatItems.forEach((it, i) => { it.resp.forEach((ref) => { const a = assignOfRef(id, ownerId, ref); if (a) insResp.run(itemIds[i], a.id); }); });
        })();
        return { id, results };
    }
    function updatePlan(ownerId, id, fields) {
        const cur = planRow(ownerId, id); if (!cur || cur.status !== 'open') return { error: 'NOT_FOUND' };
        db.prepare('UPDATE ec_train_plans SET name = ?, note = ?, kind = ?, area = ?, updated_at = ? WHERE id = ? AND owner_id = ?').run(fields.name === undefined ? cur.name : fields.name, fields.note === undefined ? cur.note : fields.note, fields.kind === undefined ? cur.kind : fields.kind, fields.area === undefined ? cur.area : fields.area, nowIso(), cur.id, pid(ownerId));
        return { ok: true };
    }
    function addPeople(ownerId, id, people, self) {
        const cur = planRow(ownerId, id); if (!cur || cur.status !== 'open') return { error: 'NOT_FOUND' };
        const have = planCount(cur.id);
        const limit = cur.mode ? MODE_LIMIT[cur.mode] : MAX_PEOPLE;
        if (have + people.length + (self ? 1 : 0) > limit) return { error: cur.mode && limit < MAX_PEOPLE ? 'MODE_LIMIT' : 'TOO_MANY_PEOPLE' };
        let sig = null; // si ahora entran OTRAS personas y hay secciones con certificado sin la firma de quien da la capacitación, se toma la suya
        if (people.length && db.prepare('SELECT COUNT(*) AS n FROM ec_train_sections WHERE plan_id = ? AND cert = 1 AND trainer_sig IS NULL').get(cur.id).n) { sig = sigBlobOf(ownerId); if (!sig) return { error: 'SIGNATURE_NEEDED' }; }
        const results = invite(ownerId, cur.id, people, { self });
        if (sig) db.prepare('UPDATE ec_train_sections SET trainer_sig = ? WHERE plan_id = ? AND cert = 1 AND trainer_sig IS NULL').run(sig, cur.id);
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

    // «Que asigné»: mis planes con la estructura (y la respuesta correcta de cada prueba: es MÍA) y, de cada persona que ACEPTÓ, su avance y sus entregas
    function plansOf(ownerId) {
        const toGrade = [];
        const plans = db.prepare("SELECT * FROM ec_train_plans WHERE owner_id = ? AND status = 'open' ORDER BY id DESC").all(pid(ownerId)).map((p) => {
            const ctx = ctxOf(p.id);
            const assigns = ctx.assigns.map((a) => {
                const self = a.recipient_id === pid(ownerId);
                const out = { id: a.id, self, alias: self ? '' : a.alias || '', tail: self ? '' : a.tail || '', status: a.status === 'declined' ? 'declined' : a.status };
                if (a.status === 'accepted') {
                    const st = statsFor(ctx, a.recipient_id);
                    out.total = st.total; out.done = st.done; out.pct = st.pct; out.grade = st.grade; out.started = st.rows.filter((r) => r.prog && r.prog.status !== 'done' && r.prog.status !== 'pending').length;
                    out.certs = db.prepare('SELECT section_id FROM ec_train_certs WHERE person_id = ? AND plan_id = ?').all(a.recipient_id, p.id).map((r) => r.section_id); // solo la marca «ya tiene su certificado»: ni firmas ni PDF
                    out.items = st.rows.map((r) => ({ itemId: r.item.id, num: r.item.num, status: r.prog ? r.prog.status : 'pending', grade: r.prog && r.prog.grade !== null && r.prog.grade !== undefined ? r.prog.grade : null }));
                    st.rows.filter((r) => r.prog && r.prog.status === 'submitted' && !self).forEach((r) => toGrade.push({ assignId: a.id, planId: p.id, plan: p.name, who: a.alias || `••${a.tail}`, itemId: r.item.id, num: r.item.num, title: r.item.title, entrega: r.item.entrega, text: r.prog.entrega_text || '', url: r.prog.entrega_url || '', file: files.entregaOf(r.item.id, a.recipient_id), submittedAt: r.prog.submitted_at || '', passMin: r.item.pass_min, avance: st.pct, grade: st.grade }));
                }
                return out;
            });
            const sections = ctx.sections.map((s) => ({
                id: s.id, num: s.num, title: s.title, depNum: s.dep && ctx.secById.get(s.dep) ? ctx.secById.get(s.dep).num : 0, cert: !!s.cert, hasSig: !!s.has_sig,
                items: ctx.items.filter((i) => i.section_id === s.id).map((i) => {
                    const dep = i.depends_on ? ctx.byId.get(i.depends_on) : null;
                    const set = ctx.explicit.get(i.id);
                    return { id: i.id, num: i.num, title: i.title, descr: i.descr || '', url: i.url || '', due: i.due_on || '', entrega: i.entrega || 'none', eval: i.eval || 'none', passMin: i.pass_min, attempts: i.attempts, onFail: i.on_fail, depNum: dep ? dep.num : 0, resp: set ? [...set] : [], questions: i.eval === 'test' ? questionsOf(i.id, true) : [], material: files.materialOf(i.id) };
                }),
            }));
            return { id: p.id, name: p.name, note: p.note || '', createdAt: p.created_at, kind: p.kind || '', mode: modeOf(p, ctx.assigns.length), area: p.area || 'work', material: files.planMaterialOf(p.id), sections, items: ctx.items.map((i) => ({ id: i.id, num: i.num, title: i.title, due: i.due_on || '' })), assigns };
        });
        toGrade.sort((a, b) => String(a.submittedAt).localeCompare(String(b.submittedAt)));
        return { plans, toGrade };
    }
    // «Para mí»: lo que me tocó (mis planes y los que otras personas me dieron y acepté), las invitaciones que esperan mi respuesta y mis números
    function mineFor(recipientId) {
        const rid = pid(recipientId);
        const invites = db.prepare("SELECT a.id, a.created_at, a.owner_id, p.name, p.note, p.id AS plan_id FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'pending' AND p.status = 'open' ORDER BY a.id DESC").all(rid)
            .map((r) => ({ id: r.id, plan: r.name, note: r.note || '', from: nameOf(r.owner_id), count: db.prepare('SELECT COUNT(*) AS n FROM ec_train_items WHERE plan_id = ?').get(r.plan_id).n, createdAt: r.created_at, items: db.prepare('SELECT title, due_on FROM ec_train_items WHERE plan_id = ? ORDER BY pos, id').all(r.plan_id).map((i) => ({ title: i.title, due: i.due_on || '' })) }));
        const { plans, ctxMap } = loadPlansFor(rid);
        return { invites, plans, summary: buildSummary(plans, ctxMap), summaryBy: { work: buildSummary(plans.filter((p) => p.area === 'work'), ctxMap), personal: buildSummary(plans.filter((p) => p.area === 'personal'), ctxMap) } };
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
    // «Que sea mi objetivo»: solo uno a la vez por persona
    function setMain(recipientId, assignId, on) {
        const a = db.prepare("SELECT a.* FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.id = ? AND a.recipient_id = ? AND a.status = 'accepted' AND p.status = 'open'").get(pid(assignId), pid(recipientId));
        if (!a) return { error: 'NOT_FOUND' };
        db.transaction(() => {
            db.prepare('UPDATE ec_train_assign SET main = 0 WHERE recipient_id = ?').run(pid(recipientId));
            if (on) db.prepare('UPDATE ec_train_assign SET main = 1 WHERE id = ?').run(a.id);
        })();
        return { ok: true };
    }

    // ---------------------------------------------------------------------------------
    // Hacer una actividad: empezar, terminar, entregar, hacer la prueba, y calificar (quien armó el plan)
    // ---------------------------------------------------------------------------------
    // Busca la actividad de una persona que ACEPTÓ el plan (abierto) y valida que sea suya. Devuelve { ctx, item } o { error }.
    function mineItem(recipientId, itemId) {
        const row = db.prepare("SELECT i.id, i.plan_id FROM ec_train_items i JOIN ec_train_plans p ON p.id = i.plan_id JOIN ec_train_assign a ON a.plan_id = p.id WHERE i.id = ? AND a.recipient_id = ? AND a.status = 'accepted' AND p.status = 'open'").get(pid(itemId), pid(recipientId));
        if (!row) return { error: 'NOT_FOUND' };
        const ctx = ctxOf(row.plan_id); const item = ctx.byId.get(row.id);
        if (!ctx.respOf(item).includes(pid(recipientId))) return { error: 'NOT_YOURS' };
        return { ctx, item };
    }
    const saveProg = (itemId, rid, patch) => {
        const cur = db.prepare('SELECT * FROM ec_train_prog WHERE item_id = ? AND recipient_id = ?').get(itemId, rid);
        const next = { status: 'started', started_at: nowIso(), done_at: '', entrega_text: '', entrega_url: '', submitted_at: '', grade: null, graded_at: '', note: '', attempts_used: 0, ...(cur || {}), ...patch };
        if (!cur) db.prepare('INSERT INTO ec_train_prog (item_id, recipient_id, status, started_at, done_at, entrega_text, entrega_url, submitted_at, grade, graded_at, note, attempts_used) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(itemId, rid, next.status, next.started_at, next.done_at, next.entrega_text, next.entrega_url, next.submitted_at, next.grade, next.graded_at, next.note, next.attempts_used);
        else db.prepare('UPDATE ec_train_prog SET status = ?, started_at = ?, done_at = ?, entrega_text = ?, entrega_url = ?, submitted_at = ?, grade = ?, graded_at = ?, note = ?, attempts_used = ? WHERE item_id = ? AND recipient_id = ?').run(next.status, next.started_at, next.done_at, next.entrega_text, next.entrega_url, next.submitted_at, next.grade, next.graded_at, next.note, next.attempts_used, itemId, rid);
    };
    // Empezar / terminar / quitar «terminada» (solo lo mío y solo de un plan que acepté). «Ya la terminé» solo existe para una actividad sin entrega y sin prueba; si lleva revisión sin entrega, queda «en revisión».
    function mark(recipientId, itemId, action) {
        if (!['start', 'done', 'undo'].includes(action)) return { error: 'ACTION' };
        const f = mineItem(recipientId, itemId); if (f.error) return f;
        const { ctx, item } = f; const rid = pid(recipientId);
        const cur = ctx.prog.get(`${item.id}:${rid}`);
        const t = nowIso();
        if (action === 'undo') {
            if (!cur || cur.status !== 'done' || item.eval !== 'none' || item.entrega !== 'none') return { error: 'CANNOT_UNDO' };
            saveProg(item.id, rid, { status: 'started', done_at: '' });
            return { ok: true };
        }
        if (ctx.lockOf(item, rid)) return { error: 'LOCKED' };
        if (action === 'done') { if (item.eval === 'test') return { error: 'USE_TEST' }; if (item.entrega !== 'none') return { error: 'NEEDS_ENTREGA' }; }
        if (cur && ['done', 'failed', 'submitted'].includes(cur.status)) return { ok: true };
        if (action === 'start') { if (!cur) saveProg(item.id, rid, { status: 'started', started_at: t }); return { ok: true }; }
        if (item.eval === 'review') saveProg(item.id, rid, { status: 'submitted', started_at: cur ? cur.started_at : t, submitted_at: t });
        else saveProg(item.id, rid, { status: 'done', started_at: cur ? cur.started_at : t, done_at: t });
        return { ok: true };
    }
    // ¿Puede esta persona subir ahora un archivo/video como entrega de esta actividad? (la ruta de subida lo pregunta ANTES de dar la liga)
    function deliverCheck(recipientId, itemId) {
        const f = mineItem(recipientId, itemId); if (f.error) return f;
        const { ctx, item } = f; const rid = pid(recipientId);
        if (item.entrega !== 'file' && item.entrega !== 'video') return { error: 'NO_ENTREGA' };
        if (ctx.lockOf(item, rid)) return { error: 'LOCKED' };
        const cur = ctx.prog.get(`${item.id}:${rid}`);
        if (cur && ['done', 'failed', 'submitted'].includes(cur.status)) return { error: 'ALREADY' };
        return { ok: true, entrega: item.entrega };
    }
    // Entregar lo de la actividad (una liga o un texto). Sin evaluación: queda aprobada. Con revisión: queda «en revisión» hasta que quien armó el plan la califique.
    function submit(recipientId, itemId, body) {
        const f = mineItem(recipientId, itemId); if (f.error) return f;
        const { ctx, item } = f; const rid = pid(recipientId);
        if (ctx.lockOf(item, rid)) return { error: 'LOCKED' };
        if (item.eval === 'test') return { error: 'USE_TEST' };
        if (item.entrega === 'none') return { error: 'NO_ENTREGA' };
        const cur = ctx.prog.get(`${item.id}:${rid}`);
        if (cur && ['done', 'failed', 'submitted'].includes(cur.status)) return { error: 'ALREADY' };
        const b = body && typeof body === 'object' ? body : {};
        let text = ''; let url = ''; let fileId = 0;
        if (item.entrega === 'link') { const u = learn.readLink(b.url, { required: true }); if (u.code) return { error: 'ENTREGA_URL' }; url = u.url; }
        else if (item.entrega === 'file' || item.entrega === 'video') { const f = files.pickEntrega(rid, item, b.fileId); if (f.error) return { error: f.error }; fileId = f.id; }
        else { const r = learn.cleanText(b.text, ENTREGA_TEXT_MAX, { required: true }); if (r.code) return { error: 'ENTREGA_TEXT' }; text = r.text; }
        const t = nowIso();
        db.transaction(() => {
            if (fileId) files.linkEntrega(item.id, rid, fileId);
            if (item.eval === 'review') saveProg(item.id, rid, { status: 'submitted', started_at: cur ? cur.started_at : t, submitted_at: t, entrega_text: text, entrega_url: url, grade: null, graded_at: '' });
            else saveProg(item.id, rid, { status: 'done', started_at: cur ? cur.started_at : t, submitted_at: t, done_at: t, entrega_text: text, entrega_url: url });
        })();
        return { ok: true };
    }

    // ---- la prueba precargada ----
    // Empieza un intento (o sigue el que dejó sin terminar). Las preguntas salen SIN la respuesta correcta.
    function testStart(recipientId, itemId) {
        const f = mineItem(recipientId, itemId); if (f.error) return f;
        const { ctx, item } = f; const rid = pid(recipientId);
        if (item.eval !== 'test') return { error: 'NOT_TEST' };
        if (ctx.lockOf(item, rid)) return { error: 'LOCKED' };
        const cur = ctx.prog.get(`${item.id}:${rid}`);
        if (cur && ['done', 'failed'].includes(cur.status)) return { error: 'ALREADY' };
        const used = cur ? cur.attempts_used || 0 : 0;
        if (used >= item.attempts) return { error: 'NO_ATTEMPTS' };
        const questions = questionsOf(item.id, false);
        if (!questions.length) return { error: 'NO_QUESTIONS' };
        let att = db.prepare("SELECT * FROM ec_train_attempts WHERE item_id = ? AND recipient_id = ? AND finished_at = '' ORDER BY id DESC").get(item.id, rid);
        if (!att) {
            const id = db.prepare('INSERT INTO ec_train_attempts (item_id, recipient_id, started_at, total) VALUES (?, ?, ?, ?)').run(item.id, rid, nowIso(), questions.length).lastInsertRowid;
            att = db.prepare('SELECT * FROM ec_train_attempts WHERE id = ?').get(id);
            if (!cur) saveProg(item.id, rid, { status: 'started', started_at: att.started_at });
        }
        let answers = {}; try { answers = JSON.parse(att.answers) || {}; } catch { answers = {}; }
        return { attemptId: att.id, itemId: item.id, title: item.title, num: item.num, total: questions.length, passMin: item.pass_min, attempt: used + 1, attempts: item.attempts, questions, answers };
    }
    function ownAttempt(recipientId, attemptId) {
        const att = db.prepare('SELECT * FROM ec_train_attempts WHERE id = ? AND recipient_id = ?').get(pid(attemptId), pid(recipientId));
        if (!att) return { error: 'NOT_FOUND' };
        if (att.finished_at) return { error: 'ALREADY' };
        const f = mineItem(recipientId, att.item_id); if (f.error) return f;
        return { att, ...f };
    }
    // Guarda la respuesta de UNA pregunta (así no se pierde si se cierra la app a la mitad)
    function testAnswer(recipientId, attemptId, qid, choice) {
        const f = ownAttempt(recipientId, attemptId); if (f.error) return f;
        const q = db.prepare('SELECT id, options FROM ec_train_questions WHERE id = ? AND item_id = ?').get(pid(qid), f.att.item_id);
        if (!q) return { error: 'NOT_FOUND' };
        const n = JSON.parse(q.options).length;
        if (!Number.isInteger(choice) || choice < 0 || choice >= n) return { error: 'CHOICE' };
        let answers = {}; try { answers = JSON.parse(f.att.answers) || {}; } catch { answers = {}; }
        answers[String(q.id)] = choice;
        db.prepare('UPDATE ec_train_attempts SET answers = ? WHERE id = ?').run(JSON.stringify(answers), f.att.id);
        return { ok: true };
    }
    // Termina el intento: el SERVIDOR califica. Aprobada → la actividad queda aprobada y el objetivo sube. No aprobada → otro intento (si quedan y así se decidió) o «no aprobada».
    function testFinish(recipientId, attemptId, given) {
        const f = ownAttempt(recipientId, attemptId); if (f.error) return f;
        const { att, ctx, item } = f; const rid = pid(recipientId);
        const before = statsFor(ctx, rid);
        let answers = {}; try { answers = JSON.parse(att.answers) || {}; } catch { answers = {}; }
        if (given && typeof given === 'object' && !Array.isArray(given)) Object.keys(given).forEach((k) => { if (/^\d{1,12}$/.test(k) && Number.isInteger(given[k])) answers[k] = given[k]; });
        const qs = db.prepare('SELECT id, options, correct FROM ec_train_questions WHERE item_id = ? ORDER BY pos, id').all(item.id);
        let correct = 0;
        qs.forEach((q) => { const a = answers[String(q.id)]; if (Number.isInteger(a) && a >= 0 && a < JSON.parse(q.options).length && a === q.correct) correct += 1; });
        const total = qs.length;
        const grade = total ? Math.round((100 * correct) / total) : 0;
        const passed = grade >= item.pass_min;
        const cur = ctx.prog.get(`${item.id}:${rid}`);
        const used = (cur ? cur.attempts_used || 0 : 0) + 1;
        const t = nowIso();
        let status;
        db.transaction(() => {
            db.prepare('UPDATE ec_train_attempts SET finished_at = ?, answers = ?, correct = ?, total = ?, grade = ?, passed = ? WHERE id = ?').run(t, JSON.stringify(answers), correct, total, grade, passed ? 1 : 0, att.id);
            if (passed) status = 'done';
            else if (used < item.attempts && item.on_fail === 'retry') status = 'started';
            else status = 'failed';
            saveProg(item.id, rid, { status, grade, graded_at: t, attempts_used: used, done_at: status === 'done' ? t : '' });
        })();
        const ctx2 = ctxOf(ctx.plan.id); const after = statsFor(ctx2, rid);
        const next = ctx2.items.find((i) => i.num > item.num && ctx2.respOf(i).includes(rid) && ctx2.statusOf(i.id, rid) !== 'done' && !ctx2.lockOf(i, rid));
        return { grade, passed, hits: correct, total, status, attempt: used, attempts: item.attempts, attemptsLeft: Math.max(0, item.attempts - used), passMin: item.pass_min, onFail: item.on_fail, itemId: item.id, num: item.num, title: item.title, plan: { id: ctx.plan.id, name: ctx.plan.name, pctBefore: before.pct, pctAfter: after.pct, done: after.done, total: after.total, grade: after.grade }, next: next ? { id: next.id, num: next.num, title: next.title } : null };
    }

    // ---- calificar (solo quien armó el plan, y solo de quien ACEPTÓ) ----
    function reviewTarget(ownerId, assignId, itemId) {
        const a = db.prepare("SELECT a.*, p.status AS plan_status FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.id = ? AND a.owner_id = ? AND a.status = 'accepted' AND a.recipient_id <> a.owner_id").get(pid(assignId), pid(ownerId));
        if (!a || a.plan_status !== 'open') return { error: 'NOT_FOUND' };
        const it = db.prepare('SELECT * FROM ec_train_items WHERE id = ? AND plan_id = ?').get(pid(itemId), a.plan_id);
        if (!it || it.eval !== 'review') return { error: 'NOT_FOUND' };
        const g = db.prepare('SELECT * FROM ec_train_prog WHERE item_id = ? AND recipient_id = ?').get(it.id, a.recipient_id);
        if (!g || g.status !== 'submitted') return { error: 'NOT_SUBMITTED' };
        return { a, it, g };
    }
    function grade(ownerId, assignId, itemId, value, noteRaw) {
        const f = reviewTarget(ownerId, assignId, itemId); if (f.error) return f;
        const v = intIn(value, 0, 100, NaN); if (Number.isNaN(v)) return { error: 'GRADE' };
        const n = learn.cleanText(noteRaw, GRADE_NOTE_MAX); if (n.code) return { error: 'NOTE' };
        const passed = v >= f.it.pass_min; const t = nowIso();
        saveProg(f.it.id, f.a.recipient_id, { status: passed ? 'done' : 'failed', grade: v, graded_at: t, note: n.text || '', done_at: passed ? t : '' });
        return { ok: true, passed };
    }
    function returnForFix(ownerId, assignId, itemId, noteRaw) {
        const f = reviewTarget(ownerId, assignId, itemId); if (f.error) return f;
        const n = learn.cleanText(noteRaw, GRADE_NOTE_MAX); if (n.code) return { error: 'NOTE' };
        saveProg(f.it.id, f.a.recipient_id, { status: 'returned', grade: null, graded_at: nowIso(), note: n.text || '', submitted_at: '' });
        return { ok: true };
    }

    // =================================================================================
    // CERTIFICADOS POR SECCIÓN (pieza 2): mi firma, la firma de quien da la capacitación, firmar al terminar, y mis certificados
    // =================================================================================
    const fullName = (id) => { const p = persons().getPerson(id); return p ? String(p.name || p.nickname || '').trim() : ''; };
    function sigBlobOf(personId) { const r = db.prepare('SELECT png FROM ec_train_signatures WHERE person_id = ?').get(pid(personId)); return r ? r.png : null; }
    const getSignature = (personId) => certKit.toDataUrl(sigBlobOf(personId));
    // «Mi firma»: se guarda una sola, y las copias que ya viajan en mis secciones se actualizan (los certificados ya emitidos conservan la que tenían)
    function setSignature(personId, input) {
        const p = certKit.parseSignature(input); if (p.code) return { error: p.code };
        db.transaction(() => {
            db.prepare('INSERT INTO ec_train_signatures (person_id, png, updated_at) VALUES (?, ?, ?) ON CONFLICT(person_id) DO UPDATE SET png = excluded.png, updated_at = excluded.updated_at').run(pid(personId), p.png, nowIso());
            db.prepare('UPDATE ec_train_sections SET trainer_sig = ? WHERE trainer_sig IS NOT NULL AND plan_id IN (SELECT id FROM ec_train_plans WHERE owner_id = ?)').run(p.png, pid(personId));
            // los planes abiertos que ya tienen a OTRAS personas y sus secciones con certificado aún sin mi firma (la borré o llegó después): también la reciben
            db.prepare("UPDATE ec_train_sections SET trainer_sig = ? WHERE cert = 1 AND trainer_sig IS NULL AND plan_id IN (SELECT p.id FROM ec_train_plans p WHERE p.owner_id = ? AND p.status = 'open' AND EXISTS (SELECT 1 FROM ec_train_assign a WHERE a.plan_id = p.id AND a.recipient_id <> p.owner_id AND a.status IN ('pending', 'accepted')))").run(p.png, pid(personId));
        })();
        return { ok: true };
    }
    function deleteSignature(personId) {
        db.transaction(() => {
            db.prepare('DELETE FROM ec_train_signatures WHERE person_id = ?').run(pid(personId));
            db.prepare('UPDATE ec_train_sections SET trainer_sig = NULL WHERE plan_id IN (SELECT id FROM ec_train_plans WHERE owner_id = ?)').run(pid(personId));
        })();
        return { ok: true };
    }
    // Poner o quitar el certificado de una sección de MI plan. Con otras personas en el plan hace falta mi firma guardada.
    function setSectionCert(ownerId, planId, sectionId, on) {
        const plan = planRow(ownerId, planId); if (!plan || plan.status !== 'open') return { error: 'NOT_FOUND' };
        const sec = db.prepare('SELECT id FROM ec_train_sections WHERE id = ? AND plan_id = ?').get(pid(sectionId), plan.id); if (!sec) return { error: 'NOT_FOUND' };
        if (!on) { db.prepare('UPDATE ec_train_sections SET cert = 0, trainer_sig = NULL WHERE id = ?').run(sec.id); return { ok: true, cert: false }; }
        const others = !!db.prepare("SELECT 1 FROM ec_train_assign WHERE plan_id = ? AND recipient_id <> ? AND status IN ('pending', 'accepted')").get(plan.id, pid(ownerId));
        let sig = null;
        if (others) { sig = sigBlobOf(ownerId); if (!sig) return { error: 'SIGNATURE_NEEDED' }; }
        db.prepare('UPDATE ec_train_sections SET cert = 1, trainer_sig = ? WHERE id = ?').run(sig, sec.id);
        return { ok: true, cert: true };
    }
    const CERT_COLS = 'id, person_id, plan_id, section_id, folio, token, person_name, trainer_id, trainer_name, plan_name, section_num, section_title, area, grade, issued_at';
    const certOut = (r, images) => ({ id: r.id, folio: r.folio, person: r.person_name, trainer: r.trainer_name || '', plan: { id: r.plan_id, name: r.plan_name }, section: { id: r.section_id, num: r.section_num, title: r.section_title }, area: r.area, grade: r.grade === null || r.grade === undefined ? null : r.grade, issuedAt: r.issued_at, ...(images ? { token: r.token, personSig: certKit.toDataUrl(r.person_sig), trainerSig: certKit.toDataUrl(r.trainer_sig) } : {}) });
    // La sección de un plan que ACEPTÉ y sigue abierto, con su certificado: solo así se puede firmar
    function signTarget(rid, sid) {
        const row = db.prepare("SELECT s.id, s.plan_id, s.cert, s.trainer_sig, p.owner_id FROM ec_train_sections s JOIN ec_train_plans p ON p.id = s.plan_id JOIN ec_train_assign a ON a.plan_id = p.id WHERE s.id = ? AND a.recipient_id = ? AND a.status = 'accepted' AND p.status = 'open'").get(pid(sid), pid(rid));
        if (!row || !row.cert) return { error: 'NOT_FOUND' };
        const ctx = ctxOf(row.plan_id); const sec = ctx.secById.get(row.id);
        const existing = db.prepare('SELECT id FROM ec_train_certs WHERE person_id = ? AND plan_id = ? AND section_id = ?').get(pid(rid), row.plan_id, row.id);
        return { row, ctx, sec, existing };
    }
    // Lo que ve la persona al ir a firmar: SOLO cuando ya terminó la sección (antes no sale ni el nombre ni la firma de quien da la capacitación)
    function signInfo(rid, sid) {
        const f = signTarget(rid, sid); if (f.error) return f;
        if (f.existing) return { error: 'ALREADY', certId: f.existing.id };
        if (!ownDone(f.ctx, f.sec, pid(rid))) return { error: 'NOT_DONE' };
        const self = f.row.owner_id === pid(rid);
        const st = statsFor(f.ctx, pid(rid)).sections.find((x) => x.id === f.sec.id);
        return { section: { id: f.sec.id, num: f.sec.num, title: f.sec.title }, plan: { id: f.ctx.plan.id, name: f.ctx.plan.name, area: f.ctx.plan.area || 'work' }, grade: st ? st.grade : null, self, trainer: self ? null : { name: fullName(f.row.owner_id), signature: certKit.toDataUrl(f.row.trainer_sig) } };
    }
    function sign(rid, sid, input) {
        const f = signTarget(rid, sid); if (f.error) return f;
        if (f.existing) return { cert: certOut(db.prepare(`SELECT ${CERT_COLS} FROM ec_train_certs WHERE id = ?`).get(f.existing.id), false), existing: true };
        if (!ownDone(f.ctx, f.sec, pid(rid))) return { error: 'NOT_DONE' };
        const p = certKit.parseSignature(input); if (p.code) return { error: p.code };
        const self = f.row.owner_id === pid(rid);
        const st = statsFor(f.ctx, pid(rid)).sections.find((x) => x.id === f.sec.id);
        const t = nowIso(); const year = Number(t.slice(0, 4));
        let id = 0;
        try {
            db.transaction(() => {
                db.prepare('INSERT INTO ec_train_cert_seq (year, n) VALUES (?, 1) ON CONFLICT(year) DO UPDATE SET n = n + 1').run(year);
                const n = db.prepare('SELECT n FROM ec_train_cert_seq WHERE year = ?').get(year).n;
                const folio = `CERT-${year}-${String(n).padStart(6, '0')}`;
                const token = crypto.randomBytes(16).toString('base64url'); // 128 bits: lo único que se pide para verificar; el folio NO sirve para buscar
                id = db.prepare('INSERT INTO ec_train_certs (person_id, plan_id, section_id, folio, token, person_name, trainer_id, trainer_name, plan_name, section_num, section_title, area, grade, issued_at, person_sig, trainer_sig) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                    .run(pid(rid), f.ctx.plan.id, f.sec.id, folio, token, fullName(rid), self ? 0 : f.row.owner_id, self ? '' : fullName(f.row.owner_id), f.ctx.plan.name, f.sec.num, f.sec.title || '', f.ctx.plan.area || 'work', st && st.grade !== null && st.grade !== undefined ? st.grade : null, t, p.png, self ? null : f.row.trainer_sig || null).lastInsertRowid;
            })();
        } catch (e) {
            const again = db.prepare('SELECT id FROM ec_train_certs WHERE person_id = ? AND plan_id = ? AND section_id = ?').get(pid(rid), f.ctx.plan.id, f.sec.id);
            if (again) return { cert: certOut(db.prepare(`SELECT ${CERT_COLS} FROM ec_train_certs WHERE id = ?`).get(again.id), false), existing: true };
            throw e;
        }
        return { cert: certOut(db.prepare(`SELECT ${CERT_COLS} FROM ec_train_certs WHERE id = ?`).get(id), false) };
    }
    const listCerts = (personId) => db.prepare(`SELECT ${CERT_COLS} FROM ec_train_certs WHERE person_id = ? ORDER BY issued_at DESC, id DESC LIMIT 200`).all(pid(personId)).map((r) => certOut(r, false));
    const certRow = (personId, id) => db.prepare('SELECT * FROM ec_train_certs WHERE id = ? AND person_id = ?').get(pid(id), pid(personId)) || null;
    function getCert(personId, id) { const r = certRow(personId, id); return r ? certOut(r, true) : null; }
    function deleteCert(personId, id) { const r = db.prepare('DELETE FROM ec_train_certs WHERE id = ? AND person_id = ?').run(pid(id), pid(personId)); return r.changes ? { ok: true } : { error: 'NOT_FOUND' }; }
    // La verificación pública (sin sesión): solo por el token; devuelve datos de texto, NUNCA las firmas
    function verifyCert(token) {
        if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(token)) return null;
        const r = db.prepare(`SELECT ${CERT_COLS} FROM ec_train_certs WHERE token = ?`).get(token); if (!r) return null;
        return { folio: r.folio, person: r.person_name, section: { num: r.section_num, title: r.section_title }, plan: r.plan_name, grade: r.grade === null || r.grade === undefined ? null : r.grade, issuedAt: r.issued_at, signedBy: [...(r.trainer_name ? [r.trainer_name] : []), r.person_name] };
    }

    // ---- «Mis datos de Capacitación» (descargar y borrar) ----
    function dataCounts(personId) {
        const plans = db.prepare('SELECT COUNT(*) AS n FROM ec_train_plans WHERE owner_id = ?').get(pid(personId)).n;
        const received = db.prepare('SELECT COUNT(*) AS n FROM ec_train_assign WHERE recipient_id = ? AND owner_id <> recipient_id').get(pid(personId)).n;
        const certs = db.prepare('SELECT COUNT(*) AS n FROM ec_train_certs WHERE person_id = ?').get(pid(personId)).n;
        const sig = sigBlobOf(personId) ? 1 : 0;
        const fc = files.fileCounts(personId);
        return { plans, received, certs, sig, files: fc.files, extCerts: fc.extCerts, total: plans + received + certs + sig + fc.files + fc.extCerts };
    }
    const exportAll = (personId) => ({ mine: plansOf(personId).plans, received: mineFor(personId), certs: listCerts(personId), hasSignature: !!sigBlobOf(personId), ...files.exportFiles(personId) });
    function eraseAll(personId) {
        const n = dataCounts(personId);
        let keys = [];
        db.transaction(() => {
            keys = files.eraseFiles(personId); // la biblioteca y los certificados de otras instituciones (las llaves se devuelven para borrarlas del almacenamiento)
            db.prepare('DELETE FROM ec_train_plans WHERE owner_id = ?').run(pid(personId)); // se llevan sus secciones, actividades, preguntas, responsables y avances
            db.prepare('DELETE FROM ec_train_assign WHERE recipient_id = ?').run(pid(personId));
            db.prepare('DELETE FROM ec_train_prog WHERE recipient_id = ?').run(pid(personId));
            db.prepare('DELETE FROM ec_train_attempts WHERE recipient_id = ?').run(pid(personId));
            db.prepare('DELETE FROM ec_train_blocks WHERE blocker_id = ? OR blocked_id = ?').run(pid(personId), pid(personId));
            db.prepare('DELETE FROM ec_train_certs WHERE person_id = ?').run(pid(personId)); // los certificados que ella recibió (con las dos firmas) y su firma guardada
            db.prepare('DELETE FROM ec_train_signatures WHERE person_id = ?').run(pid(personId));
        })();
        return { ...n, keys };
    }
    // Las próximas fechas límite de la persona (Inicio, «Lo próximo», 2026-12-22): por PLAN y por día, cuántas actividades suyas siguen pendientes (nunca el nombre de una actividad: Inicio no las muestra). Solo de hoy en adelante, con un día de margen por la zona horaria; máximo 6.
    function upcomingOf(plans) {
        const from = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        const by = new Map();
        plans.forEach((p) => p.sections.forEach((s) => s.items.forEach((i) => {
            if (!i.mine || !i.due || i.due < from || i.status === 'done' || i.status === 'submitted') return;
            const k = `${p.id}|${i.due}`; const r = by.get(k);
            if (r) r.n += 1; else by.set(k, { planId: p.id, plan: p.name, due: i.due, n: 1 });
        })));
        return [...by.values()].sort((a, b) => a.due.localeCompare(b.due) || a.planId - b.planId).slice(0, 6);
    }
    // Lo que se muestra en /me: cuántas invitaciones esperan, y si ya tiene algo recibido (aunque el servicio no esté abierto para ella, lo que le asignaron lo puede ver y hacer)
    // + sus números y su objetivo (SOLO conteos, el nombre de su objetivo y su avance; nunca el nombre de una actividad)
    function summaryOf(personId) {
        const invites = pendingFor(personId);
        const n = dataCounts(personId);
        const { plans, ctxMap } = loadPlansFor(personId);
        const s = buildSummary(plans, ctxMap);
        return { invites, active: plans.length, plans: n.plans, certs: n.certs, hasData: n.total > 0, all: s.all, pending: s.pending, done: s.done, avg: s.avg, goal: s.goal ? { name: s.goal.name, pct: s.goal.pct, done: s.goal.done, total: s.goal.total, grade: s.goal.grade } : null, upcoming: upcomingOf(plans) };
    }
    // Los avisos de la campana (nunca texto de actividades más allá del nombre del plan y el nombre de quien lo manda):
    //   · invite = alguien te dio un plan y espera tu respuesta · accepted = alguien aceptó tu plan · completed = alguien terminó todo tu plan
    //   · submitted = alguien entregó algo para que lo califiques · graded = te calificaron una entrega · returned = te pidieron corregirla
    function noticesOf(personId) {
        const out = [];
        const since = new Date(Date.now() - NOTICE_DAYS * 86400000).toISOString();
        db.prepare("SELECT a.id, a.created_at, a.owner_id, p.name FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'pending' AND p.status = 'open' ORDER BY a.id DESC LIMIT 50").all(pid(personId))
            .forEach((r) => out.push({ key: `trn:inv:${r.id}`, source: 'training', kind: 'invite', at: r.created_at, plan: r.name, from: nameOf(r.owner_id) }));
        db.prepare("SELECT a.id, a.answered_at, a.alias, a.tail, a.recipient_id, a.status, p.name FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.owner_id = ? AND a.recipient_id <> a.owner_id AND a.status = 'accepted' AND a.answered_at >= ? AND p.status = 'open' ORDER BY a.answered_at DESC LIMIT 50").all(pid(personId), since)
            .forEach((r) => out.push({ key: `trn:ans:${r.id}`, source: 'training', kind: 'accepted', at: r.answered_at, plan: r.name, who: r.alias || `••${r.tail}` }));
        db.prepare("SELECT a.id, a.alias, a.tail, a.recipient_id, p.name, p.id AS plan_id FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.owner_id = ? AND a.recipient_id <> a.owner_id AND a.status = 'accepted' AND p.status = 'open'").all(pid(personId)).forEach((r) => {
            const ctx = ctxOf(r.plan_id); if (!ctx) return;
            const st = statsFor(ctx, r.recipient_id);
            if (st.finished && st.doneAt && st.doneAt >= since) out.push({ key: `trn:done:${r.id}:${st.doneAt}`, source: 'training', kind: 'completed', at: st.doneAt, plan: r.name, who: r.alias || `••${r.tail}` });
            st.rows.filter((x) => x.prog && x.prog.status === 'submitted' && x.prog.submitted_at >= since).forEach((x) => out.push({ key: `trn:sub:${x.item.id}:${r.recipient_id}:${x.prog.submitted_at}`, source: 'training', kind: 'submitted', at: x.prog.submitted_at, plan: r.name, who: r.alias || `••${r.tail}` }));
        });
        db.prepare("SELECT g.item_id, g.status, g.graded_at, a.owner_id, p.name FROM ec_train_prog g JOIN ec_train_items i ON i.id = g.item_id JOIN ec_train_plans p ON p.id = i.plan_id JOIN ec_train_assign a ON a.plan_id = p.id AND a.recipient_id = g.recipient_id WHERE g.recipient_id = ? AND i.eval = 'review' AND a.status = 'accepted' AND p.status = 'open' AND g.graded_at >= ? AND g.status IN ('done', 'failed', 'returned') ORDER BY g.graded_at DESC LIMIT 50").all(pid(personId), since)
            .forEach((r) => out.push({ key: `trn:grd:${r.item_id}:${r.graded_at}`, source: 'training', kind: r.status === 'returned' ? 'returned' : 'graded', at: r.graded_at, plan: r.name, from: nameOf(r.owner_id) }));
        // «Ya puedes firmar tu certificado»: una sección con certificado que ya terminó y aún no firma (solo el nombre de la sección y del plan)
        db.prepare("SELECT a.plan_id FROM ec_train_assign a JOIN ec_train_plans p ON p.id = a.plan_id WHERE a.recipient_id = ? AND a.status = 'accepted' AND p.status = 'open' ORDER BY a.id DESC LIMIT 50").all(pid(personId)).forEach((r) => {
            const ctx = ctxOf(r.plan_id); if (!ctx) return;
            const signed = new Set(db.prepare('SELECT section_id FROM ec_train_certs WHERE person_id = ? AND plan_id = ?').all(pid(personId), r.plan_id).map((x) => x.section_id));
            ctx.sections.filter((x) => x.cert && !signed.has(x.id) && ownDone(ctx, x, pid(personId))).forEach((x) => {
                const at = ctx.items.filter((i) => i.section_id === x.id && ctx.respOf(i).includes(pid(personId))).map((i) => (ctx.prog.get(`${i.id}:${pid(personId)}`) || {}).done_at || '').sort().pop() || '';
                out.push({ key: `trn:sign:${x.id}`, source: 'training', kind: 'sign', at, plan: ctx.plan.name, section: x.title || '', num: x.num });
            });
        });
        return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    }
    return { createPlan, updatePlan, addPeople, cancelPlan, removeAssign, plansOf, mineFor, answer, setMain, mark, submit, testStart, testAnswer, testFinish, grade, returnForFix, dataCounts, exportAll, eraseAll, summaryOf, noticesOf, getSignature, setSignature, deleteSignature, setSectionCert, signInfo, sign, listCerts, certRow, getCert, deleteCert, verifyCert, deliverCheck, ...files };
};
module.exports.readPlan = readPlan;
module.exports.LIMITS = { NAME_MAX, NOTE_MAX, TITLE_MAX, SEC_TITLE_MAX, DESCR_MAX, URL_MAX, ALIAS_MAX, Q_MAX, OPT_MAX, ENTREGA_TEXT_MAX, GRADE_NOTE_MAX, MAX_SECTIONS, MAX_ITEMS, MAX_QUESTIONS, MAX_PEOPLE, MAX_OPEN_PLANS, MAX_PENDING_PER_PERSON, PASS_DEFAULT, ATTEMPTS_DEFAULT };
