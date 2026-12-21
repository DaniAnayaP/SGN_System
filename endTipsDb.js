'use strict';
// ---------------------------------------------------------------------------
// CONSEJOS (Daniel, 2026-12-20; maqueta «Consejos en Umbral»; nombre final «Consejos», sin apellido): el servicio de la App 2 (Umbral) donde SGN da consejos de todo lo ordinario: de vida, de trabajo y de casa, y para cada etapa
// (soltero/a, en pareja o casado/a, con hijos, retirado/a). Dos tipos: el «Consejo» (se lee en un minuto) y el «Paso a paso» (lo que necesitas, los pasos y un «Ojo»).
//
//   umbral_tips   un consejo escrito por el equipo de SGN (Web › UMBRAL › Consejos): español obligatorio, inglés opcional (vacío = se muestra el español). CONFIGURACIÓN de SGN: el Reinicio la conserva.
//     Estado: borrador → en revisión → publicado. Solo los PUBLICADOS los ve la gente.
//     REGLA DE CUIDADO: los temas delicados (salud, leyes, dinero) NO se pueden publicar sin «Revisado por un profesional» con su nombre (reviewed_by). Se revisa en el servidor.
//     Sin cifras largas, sin enlaces, correos ni teléfonos: SGN no promete nada ni manda a nadie a ningún lado desde un consejo.
//     is_example = el primer lote de EJEMPLO (endTipsSeed.js): sale publicado con la marca «Ejemplo» hasta que Daniel lo corrija o lo reemplace.
//   ec_tip_saves / ec_tip_recent / ec_tip_useful   lo que HIZO cada persona: guardados, últimos leídos y «Me sirvió». Son capturas de la PERSONA: se van con su cuenta (ON DELETE CASCADE) y con el Reinicio.
//     «Me sirvió» solo se cuenta por consejo: la Web ve un total, nunca quién.
//   system_state  mi_tips_enabled ('1' = abierto para todas las personas, sin prueba ni contrato; '0' o sin fila = no abre nada por sí solo: Consejos es un servicio como los demás, con su mes de prueba y su contrato; ver endUmbralServicesDb.js) · tips_notice_es / tips_notice_en (la línea neutra que va debajo de cada consejo) · tips_seed_v1 (el lote de ejemplo ya se sembró).
//
// Nada aquí se cobra ni mueve dinero. Las fechas son «AAAA-MM-DD» (el día del calendario) y las horas van en UTC con «Z».
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');
const seedData = require('./endTipsSeed');
const { todayOf, mxToday } = require('./endDatesDb');

const KINDS = ['tip', 'steps'];
const STATUSES = ['draft', 'review', 'published'];
const STAGES = ['single', 'couple', 'kids', 'retired'];
// Los temas y sus apartados. sensitive = tema delicado: pide «Revisado por un profesional» para publicar. Los tres primeros siempre salen en la app; los delicados salen solo cuando ya hay un consejo publicado.
const TOPICS = {
    life: { subs: ['habits', 'people', 'time'], sensitive: false },
    work: { subs: ['meetings', 'focus', 'talk'], sensitive: false },
    home: { subs: ['cleaning', 'cooking', 'repairs', 'order'], sensitive: false },
    health: { subs: ['general'], sensitive: true },
    law: { subs: ['general'], sensitive: true },
    money: { subs: ['general'], sensitive: true },
};
const ALWAYS = ['life', 'work', 'home'];
const NAMES = {
    topics: { life: { es: 'Vida diaria', en: 'Daily life' }, work: { es: 'Trabajo', en: 'Work' }, home: { es: 'Casa', en: 'Home' }, health: { es: 'Salud', en: 'Health' }, law: { es: 'Leyes', en: 'Legal matters' }, money: { es: 'Dinero', en: 'Money' } },
    subs: {
        habits: { es: 'Hábitos', en: 'Habits' }, people: { es: 'Con otras personas', en: 'With other people' }, time: { es: 'Tiempo y calma', en: 'Time and calm' },
        meetings: { es: 'Juntas', en: 'Meetings' }, focus: { es: 'Concentración', en: 'Focus' }, talk: { es: 'Hablar con otros', en: 'Talking with others' },
        cleaning: { es: 'Limpieza', en: 'Cleaning' }, cooking: { es: 'Cocina', en: 'Kitchen' }, repairs: { es: 'Arreglos', en: 'Repairs' }, order: { es: 'Orden', en: 'Tidiness' }, general: { es: 'General', en: 'General' },
    },
    stages: { single: { es: 'Soltero/a', en: 'Single' }, couple: { es: 'En pareja o casado/a', en: 'Couple or married' }, kids: { es: 'Con hijos', en: 'With children' }, retired: { es: 'Retirado/a', en: 'Retired' } },
    kinds: { tip: { es: 'Consejo', en: 'Tip' }, steps: { es: 'Paso a paso', en: 'Step by step' } },
};
const LIMITS = { title: 120, body: 1200, step: 240, steps: 12, material: 80, materials: 10, watch: 240, reviewer: 60, notice: 140, rows: 500, import: 200, search: 60 };
// EL NOMBRE DEL SERVICIO, en UN solo lugar del servidor (Daniel, 2026-12-20: «Consejos»). En la App 2 y la Web el nombre sale de las llaves tp_title (mi-tips.js) y menu.saasTips (es/en.json): cambiarlo = cambiar esas tres y esta.
const SERVICE_NAME = { es: 'Consejos', en: 'Tips' };
const NOTICE_DEFAULT = { es: 'Es una guía general.', en: 'This is a general guide.' };
const KEY_ENABLED = 'mi_tips_enabled';
const KEY_SEED = 'tips_seed_v1';
const SAVES_MAX = 500;
const RECENT_MAX = 30;

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
// Un consejo nunca lleva números largos (tarjetas, cuentas, teléfonos), enlaces ni correos
const looksBad = (text) => /\d(?:[\s.\-]?\d){7,}/.test(text) || /https?:\/\/|www\.|\S+@\S+\.\S+/i.test(text);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');
// Un texto de una línea: '' si viene vacío; null si no vale
const one = (raw, max) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = oneLine(raw);
    return chars(s) > max || looksBad(s) ? null : s;
};
// Un texto de varios párrafos (uno por renglón)
const multi = (raw, max) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = raw.replace(/\r/g, '').split('\n').map((l) => l.replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, ' ').replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n');
    return chars(s) > max || looksBad(s) ? null : s;
};
const listOf = (raw, maxItems, maxChars) => {
    if (raw == null) return [];
    if (!Array.isArray(raw) || raw.length > maxItems) return null;
    const out = [];
    for (const x of raw) { const s = one(x, maxChars); if (s === null) return null; if (s) out.push(s); }
    return out;
};
const arr = (json) => { try { const a = JSON.parse(json || '[]'); return Array.isArray(a) ? a.map(String) : []; } catch { return []; } };
const words = (c) => [c.title, c.body, c.watch, ...c.materials, ...c.steps].join(' ').split(/\s+/).filter(Boolean).length;
const minutesOf = (c) => Math.max(1, Math.ceil(words(c) / 170));
const needsReview = (topic) => !!(TOPICS[topic] && TOPICS[topic].sensitive);

module.exports = function createEndTipsDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_tips (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            kind         TEXT NOT NULL DEFAULT 'tip',
            topic        TEXT NOT NULL,
            sub          TEXT NOT NULL DEFAULT '',
            stages       TEXT NOT NULL DEFAULT '',
            status       TEXT NOT NULL DEFAULT 'draft',
            feature_date TEXT NOT NULL DEFAULT '',
            is_example   INTEGER NOT NULL DEFAULT 0,
            reviewed_by  TEXT NOT NULL DEFAULT '',
            reviewed_at  TEXT NOT NULL DEFAULT '',
            title_es     TEXT NOT NULL,
            title_en     TEXT NOT NULL DEFAULT '',
            body_es      TEXT NOT NULL DEFAULT '',
            body_en      TEXT NOT NULL DEFAULT '',
            mats_es      TEXT NOT NULL DEFAULT '[]',
            mats_en      TEXT NOT NULL DEFAULT '[]',
            steps_es     TEXT NOT NULL DEFAULT '[]',
            steps_en     TEXT NOT NULL DEFAULT '[]',
            watch_es     TEXT NOT NULL DEFAULT '',
            watch_en     TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL,
            created_by   TEXT NOT NULL DEFAULT '',
            updated_at   TEXT NOT NULL,
            updated_by   TEXT NOT NULL DEFAULT '',
            published_at TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_tips ON umbral_tips (status, topic);
        CREATE TABLE IF NOT EXISTS ec_tip_saves (
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            tip_id    INTEGER NOT NULL REFERENCES umbral_tips(id) ON DELETE CASCADE,
            at        TEXT NOT NULL,
            PRIMARY KEY (person_id, tip_id)
        );
        CREATE TABLE IF NOT EXISTS ec_tip_recent (
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            tip_id    INTEGER NOT NULL REFERENCES umbral_tips(id) ON DELETE CASCADE,
            at        TEXT NOT NULL,
            PRIMARY KEY (person_id, tip_id)
        );
        CREATE TABLE IF NOT EXISTS ec_tip_useful (
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            tip_id    INTEGER NOT NULL REFERENCES umbral_tips(id) ON DELETE CASCADE,
            at        TEXT NOT NULL,
            PRIMARY KEY (person_id, tip_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_tip_useful ON ec_tip_useful (tip_id);
    `);

    // ---- configuración (system_state) ----
    const getState = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const setState = (key, value) => db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
    // El interruptor viejo de SGN: SOLO '1' = «abierto para todas las personas» (sin prueba ni contrato). Sin fila o '0' no abre ni cierra nada: manda la prueba/contrato de cada persona (endUmbralServicesDb.js `can(persona,'tips')`).
    const isOpenAll = () => getState(KEY_ENABLED) === '1';
    const setOpenAll = (on) => { setState(KEY_ENABLED, on ? '1' : '0'); return isOpenAll(); };
    const notices = () => ({ es: getState('tips_notice_es') || NOTICE_DEFAULT.es, en: getState('tips_notice_en') || NOTICE_DEFAULT.en });
    // El aviso de debajo de cada consejo: texto libre por idioma, una línea corta; vacío = vuelve al de fábrica
    function setNotices(raw) {
        const b = obj(raw); const out = {};
        for (const l of ['es', 'en']) {
            if (b[l] === undefined) continue;
            const s = one(b[l], LIMITS.notice);
            if (s === null) return { error: 'NOTICE' };
            out[l] = s;
        }
        for (const l of Object.keys(out)) setState(`tips_notice_${l}`, out[l]);
        return { notices: notices() };
    }

    // ---- filas ----
    const rowOf = (r) => (r ? {
        id: r.id, kind: r.kind, topic: r.topic, sub: r.sub, stages: r.stages ? r.stages.split(',').filter(Boolean) : [], status: r.status, featureDate: r.feature_date, isExample: !!r.is_example,
        reviewedBy: r.reviewed_by, reviewedAt: r.reviewed_at,
        es: { title: r.title_es, body: r.body_es, materials: arr(r.mats_es), steps: arr(r.steps_es), watch: r.watch_es },
        en: { title: r.title_en, body: r.body_en, materials: arr(r.mats_en), steps: arr(r.steps_en), watch: r.watch_en },
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by, publishedAt: r.published_at,
    } : null);
    const getRow = (id) => rowOf(db.prepare('SELECT * FROM umbral_tips WHERE id = ?').get(id));
    const allRows = () => db.prepare('SELECT * FROM umbral_tips ORDER BY id').all().map(rowOf);
    const publishedRows = () => db.prepare("SELECT * FROM umbral_tips WHERE status = 'published' ORDER BY id").all().map(rowOf);
    const countRows = () => db.prepare('SELECT COUNT(*) AS n FROM umbral_tips').get().n;
    // El contenido en el idioma de la pantalla: cada parte cae al español si el inglés está vacío
    const pick = (row, lang) => {
        const l = langOf(lang); const es = row.es; const en = row.en;
        if (l === 'es') return es;
        return { title: en.title || es.title, body: en.body || es.body, materials: en.materials.length ? en.materials : es.materials, steps: en.steps.length ? en.steps : es.steps, watch: en.watch || es.watch };
    };

    // ---- lo que llega de la pantalla de la Web ----
    // { kind, topic, sub, stages:[], es:{title, body, materials:[], steps:[], watch}, en:{…}, featureDate, reviewedBy } → { value } o { error }
    function readSide(raw, side) {
        const b = obj(raw);
        const title = one(b.title, LIMITS.title); const body = multi(b.body, LIMITS.body); const watch = one(b.watch, LIMITS.watch);
        const materials = listOf(b.materials, LIMITS.materials, LIMITS.material); const steps = listOf(b.steps, LIMITS.steps, LIMITS.step);
        if (title === null) return { error: side === 'es' ? 'TITLE' : 'TITLE_EN' };
        if (body === null) return { error: side === 'es' ? 'BODY' : 'BODY_EN' };
        if (materials === null) return { error: 'MATERIALS' };
        if (steps === null) return { error: 'STEPS' };
        if (watch === null) return { error: 'WATCH' };
        return { value: { title, body, materials, steps, watch } };
    }
    function readInput(body) {
        const b = obj(body);
        if (typeof b.kind !== 'string' || !KINDS.includes(b.kind)) return { error: 'KIND' };
        if (typeof b.topic !== 'string' || !TOPICS[b.topic]) return { error: 'TOPIC' };
        const sub = b.sub == null ? '' : b.sub;
        if (typeof sub !== 'string' || (sub && !TOPICS[b.topic].subs.includes(sub))) return { error: 'SUB' };
        if (b.stages != null && (!Array.isArray(b.stages) || b.stages.length > STAGES.length * 2 || !b.stages.every((s) => typeof s === 'string' && STAGES.includes(s)))) return { error: 'STAGE' };
        const stages = STAGES.filter((s) => (b.stages || []).includes(s));
        const es = readSide(b.es, 'es'); if (es.error) return es;
        const en = readSide(b.en, 'en'); if (en.error) return en;
        if (!es.value.title) return { error: 'TITLE' };
        if (b.kind === 'tip' && !es.value.body) return { error: 'BODY' };
        if (b.kind === 'steps' && !es.value.steps.length) return { error: 'STEPS' };
        if (en.value.title === '' && (en.value.body || en.value.steps.length || en.value.materials.length || en.value.watch)) return { error: 'TITLE_EN' };
        const featureDate = b.featureDate == null ? '' : b.featureDate;
        if (featureDate !== '' && !cal.isDate(featureDate)) return { error: 'DATE' };
        const reviewedBy = one(b.reviewedBy, LIMITS.reviewer);
        if (reviewedBy === null) return { error: 'REVIEWER' };
        return { value: { kind: b.kind, topic: b.topic, sub, stages, es: es.value, en: en.value, featureDate, reviewedBy } };
    }
    const publishOk = (value) => !needsReview(value.topic) || !!value.reviewedBy;

    const stageStr = (v) => v.stages.join(',');
    const params = (v) => [v.kind, v.topic, v.sub, stageStr(v), v.featureDate, v.es.title, v.en.title, v.es.body, v.en.body, JSON.stringify(v.es.materials), JSON.stringify(v.en.materials), JSON.stringify(v.es.steps), JSON.stringify(v.en.steps), v.es.watch, v.en.watch];
    function create(value, by, status, extra = {}) {
        if (countRows() >= LIMITS.rows) return { error: 'LIMIT' };
        if (status === 'published' && !publishOk(value)) return { error: 'REVIEW' };
        const now = isoNow();
        const info = db.prepare(`INSERT INTO umbral_tips (kind, topic, sub, stages, feature_date, title_es, title_en, body_es, body_en, mats_es, mats_en, steps_es, steps_en, watch_es, watch_en,
            status, is_example, reviewed_by, reviewed_at, created_at, created_by, updated_at, updated_by, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(...params(value), status, extra.example ? 1 : 0, value.reviewedBy, value.reviewedBy ? now : '', now, by || '', now, by || '', status === 'published' ? now : '');
        return { row: getRow(info.lastInsertRowid) };
    }
    // status: el estado que se quiere dejar (omitido = el mismo de antes)
    function update(id, value, by, status) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const next = status && STATUSES.includes(status) ? status : before.status;
        if (next === 'published' && !publishOk(value)) return { error: 'REVIEW' };
        const now = isoNow();
        const reviewedAt = value.reviewedBy ? (value.reviewedBy === before.reviewedBy && before.reviewedAt ? before.reviewedAt : now) : '';
        db.prepare(`UPDATE umbral_tips SET kind = ?, topic = ?, sub = ?, stages = ?, feature_date = ?, title_es = ?, title_en = ?, body_es = ?, body_en = ?, mats_es = ?, mats_en = ?, steps_es = ?, steps_en = ?, watch_es = ?, watch_en = ?,
            status = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?, updated_by = ?, published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?`)
            .run(...params(value), next, value.reviewedBy, reviewedAt, now, by || '', next, now, id);
        return { row: getRow(id), before };
    }
    function setStatus(id, status, by) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if (!STATUSES.includes(status) || before.status === status) return { error: 'STATUS' };
        if (status === 'published' && needsReview(before.topic) && !before.reviewedBy) return { error: 'REVIEW' };
        const now = isoNow();
        db.prepare("UPDATE umbral_tips SET status = ?, updated_at = ?, updated_by = ?, published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?").run(status, now, by || '', status, now, id);
        return { row: getRow(id), before };
    }
    function remove(id) {
        const row = getRow(id);
        if (!row) return { error: 'NOT_FOUND' };
        db.transaction(() => {
            for (const t of ['ec_tip_saves', 'ec_tip_recent', 'ec_tip_useful']) db.prepare(`DELETE FROM ${t} WHERE tip_id = ?`).run(id);
            db.prepare('DELETE FROM umbral_tips WHERE id = ?').run(id);
        })();
        return { row };
    }

    // ---- «Importar de Excel»: filas de texto → borradores (nunca publica) ----
    const IMPORT_HEAD = ['kind', 'topic', 'sub', 'stages', 'titleEs', 'bodyEs', 'materialsEs', 'stepsEs', 'watchEs', 'titleEn', 'bodyEn', 'materialsEn', 'stepsEn', 'watchEn', 'featureDate'];
    const fold = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    function lookup(group, text) {
        const f = fold(text); if (!f) return '';
        for (const [key, names] of Object.entries(group)) { if (fold(key) === f || fold(names.es) === f || fold(names.en) === f) return key; }
        return null;
    }
    const splitList = (cell) => String(cell == null ? '' : cell).split(/\r?\n|;|\|/).map((x) => x.trim()).filter(Boolean);
    function importRows(rows, by) {
        if (!Array.isArray(rows) || rows.length > LIMITS.import + 1) return { error: 'IMPORT_SIZE' };
        const created = []; const errors = [];
        rows.forEach((raw, idx) => {
            const c = Array.isArray(raw) ? raw.map((x) => (x == null ? '' : String(x))) : [];
            if (idx === 0 && ['tipo', 'type', 'kind'].includes(fold(c[0]))) return; // el encabezado
            if (!c.some((x) => x.trim())) return; // renglón vacío
            const n = idx + 1;
            const kind = lookup(NAMES.kinds, c[0]); if (!kind) { errors.push({ row: n, code: 'KIND' }); return; }
            const topic = lookup(NAMES.topics, c[1]); if (!topic) { errors.push({ row: n, code: 'TOPIC' }); return; }
            const sub = c[2] && c[2].trim() ? lookup(NAMES.subs, c[2]) : ''; if (sub === null) { errors.push({ row: n, code: 'SUB' }); return; }
            const stageKeys = splitList(String(c[3] || '').replace(/,/g, ';')).map((s) => lookup(NAMES.stages, s)); if (stageKeys.includes(null)) { errors.push({ row: n, code: 'STAGE' }); return; }
            const body = { kind, topic, sub, stages: stageKeys, featureDate: (c[14] || '').trim(), reviewedBy: '',
                es: { title: c[4], body: c[5], materials: splitList(c[6]), steps: splitList(c[7]), watch: c[8] },
                en: { title: c[9], body: c[10], materials: splitList(c[11]), steps: splitList(c[12]), watch: c[13] } };
            const parsed = readInput(body); if (parsed.error) { errors.push({ row: n, code: parsed.error }); return; }
            const made = create(parsed.value, by, 'draft');
            if (made.error) { errors.push({ row: n, code: made.error }); return; }
            created.push(made.row);
        });
        return { created, errors };
    }

    // ---- lo que ve la persona ----
    const flagsOf = (personId) => ({
        saved: new Set(personId ? db.prepare('SELECT tip_id FROM ec_tip_saves WHERE person_id = ?').all(personId).map((r) => r.tip_id) : []),
        useful: new Set(personId ? db.prepare('SELECT tip_id FROM ec_tip_useful WHERE person_id = ?').all(personId).map((r) => r.tip_id) : []),
    });
    const itemOf = (row, lang, flags) => {
        const c = pick(row, lang);
        return { id: row.id, kind: row.kind, topic: row.topic, sub: row.sub, stages: row.stages, title: c.title, minutes: minutesOf(c), steps: c.steps.length, example: row.isExample, saved: flags.saved.has(row.id) };
    };
    const detailOf = (row, lang, flags) => {
        const c = pick(row, lang);
        return { ...itemOf(row, lang, flags), body: c.body, materials: c.materials, stepList: c.steps, watch: c.watch, useful: flags.useful.has(row.id), notice: notices()[langOf(lang)], reviewedBy: needsReview(row.topic) ? row.reviewedBy : '' }; // «Revisado por»: solo los temas delicados lo llevan
    };
    // El consejo del día: el que SGN marcó para ese día (el más nuevo si hay dos) o, si no hay, uno publicado que rota por día
    function pickOfDay(date, rows) {
        const marked = rows.filter((r) => r.featureDate === date).sort((a, b) => b.id - a.id)[0];
        if (marked) return { row: marked, kind: 'scheduled' };
        if (!rows.length) return null;
        const n = rows.length;
        return { row: rows[((cal.num(date) % n) + n) % n], kind: 'rotation' };
    }
    // El ANZUELO de Inicio para quien todavía no tiene Consejos (prueba, contrato o abierto para todas): SOLO el id y el título del consejo del día, en su idioma. Nunca el cuerpo, ni la lista, ni nada de la persona.
    function teaserFor(clientDate, lang, nowMs = Date.now()) {
        const hit = pickOfDay(todayOf(clientDate, nowMs), publishedRows());
        return hit ? { id: hit.row.id, title: pick(hit.row, lang).title } : null;
    }
    // Lo que pinta «Hoy»: el consejo del día, los temas (con cuántos consejos hay) y las etapas
    function homeFor(personId, clientDate, lang, nowMs = Date.now()) {
        const today = todayOf(clientDate, nowMs); const rows = publishedRows(); const flags = flagsOf(personId); const l = langOf(lang);
        const hit = pickOfDay(today, rows);
        const topics = Object.keys(TOPICS).map((key) => {
            const mine = rows.filter((r) => r.topic === key);
            return { key, name: NAMES.topics[key][l], count: mine.length, subs: TOPICS[key].subs.map((s) => ({ key: s, name: NAMES.subs[s][l], count: mine.filter((r) => r.sub === s).length })).filter((s) => s.count > 0) };
        }).filter((t) => t.count > 0 || ALWAYS.includes(t.key));
        const stages = STAGES.map((key) => ({ key, name: NAMES.stages[key][l], count: rows.filter((r) => r.stages.includes(key)).length }));
        return { today, tip: hit ? { ...itemOf(hit.row, lang, flags), lead: pick(hit.row, lang).body.split('\n')[0] || '', kind2: hit.kind } : null, topics, stages, total: rows.length, saved: flags.saved.size };
    }
    // La lista de un tema/apartado/tipo, o guardados, o recientes, o una búsqueda
    function listFor(personId, lang, opts = {}) {
        const rows = publishedRows(); const flags = flagsOf(personId); const l = langOf(lang);
        let out = rows;
        if (opts.topic && TOPICS[opts.topic]) out = out.filter((r) => r.topic === opts.topic);
        if (opts.sub) out = out.filter((r) => r.sub === opts.sub);
        if (opts.stage && STAGES.includes(opts.stage)) out = out.filter((r) => r.stages.includes(opts.stage));
        if (opts.kind && KINDS.includes(opts.kind)) out = out.filter((r) => r.kind === opts.kind);
        let order = null;
        if (opts.scope === 'saved') { const at = new Map(db.prepare('SELECT tip_id, at FROM ec_tip_saves WHERE person_id = ?').all(personId).map((r) => [r.tip_id, r.at])); out = out.filter((r) => at.has(r.id)); order = (a, b) => (at.get(b.id) > at.get(a.id) ? 1 : -1); }
        if (opts.scope === 'recent') { const at = new Map(db.prepare('SELECT tip_id, at FROM ec_tip_recent WHERE person_id = ?').all(personId).map((r) => [r.tip_id, r.at])); out = out.filter((r) => at.has(r.id)); order = (a, b) => (at.get(b.id) > at.get(a.id) ? 1 : -1); }
        const q = fold(String(opts.q || '').slice(0, LIMITS.search));
        if (q) out = out.filter((r) => { const c = pick(r, lang); return fold([c.title, c.body, ...c.materials, ...c.steps].join(' ')).includes(q); });
        if (order) out = out.slice().sort(order);
        const items = out.slice(0, 200).map((r) => itemOf(r, lang, flags));
        void l;
        return { items, total: out.length };
    }
    function detailFor(personId, id, lang) {
        const row = getRow(id);
        if (!row || row.status !== 'published') return null;
        return detailOf(row, lang, flagsOf(personId));
    }
    const publishedId = (id) => { const r = db.prepare("SELECT id FROM umbral_tips WHERE id = ? AND status = 'published'").get(id); return !!r; };
    function markSeen(personId, tipId) {
        if (!publishedId(tipId)) return { error: 'NOT_FOUND' };
        const now = isoNow();
        db.prepare('INSERT INTO ec_tip_recent (person_id, tip_id, at) VALUES (?, ?, ?) ON CONFLICT(person_id, tip_id) DO UPDATE SET at = excluded.at').run(personId, tipId, now);
        db.prepare('DELETE FROM ec_tip_recent WHERE person_id = ? AND tip_id NOT IN (SELECT tip_id FROM ec_tip_recent WHERE person_id = ? ORDER BY at DESC, tip_id DESC LIMIT ?)').run(personId, personId, RECENT_MAX);
        return { ok: true };
    }
    function setSaved(personId, tipId, on) {
        if (!publishedId(tipId)) return { error: 'NOT_FOUND' };
        if (on) {
            const has = db.prepare('SELECT 1 FROM ec_tip_saves WHERE person_id = ? AND tip_id = ?').get(personId, tipId);
            if (!has && db.prepare('SELECT COUNT(*) AS n FROM ec_tip_saves WHERE person_id = ?').get(personId).n >= SAVES_MAX) return { error: 'LIMIT' };
            db.prepare('INSERT OR IGNORE INTO ec_tip_saves (person_id, tip_id, at) VALUES (?, ?, ?)').run(personId, tipId, isoNow());
        } else db.prepare('DELETE FROM ec_tip_saves WHERE person_id = ? AND tip_id = ?').run(personId, tipId);
        return { saved: !!on };
    }
    function setUseful(personId, tipId, on) {
        if (!publishedId(tipId)) return { error: 'NOT_FOUND' };
        if (on) db.prepare('INSERT OR IGNORE INTO ec_tip_useful (person_id, tip_id, at) VALUES (?, ?, ?)').run(personId, tipId, isoNow());
        else db.prepare('DELETE FROM ec_tip_useful WHERE person_id = ? AND tip_id = ?').run(personId, tipId);
        return { useful: !!on };
    }
    // Lo que hay guardado de UNA persona (para «Mis datos de Consejos»)
    function dataCounts(personId) {
        const n = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE person_id = ?`).get(personId).n;
        const saved = n('ec_tip_saves'); const recent = n('ec_tip_recent'); const useful = n('ec_tip_useful');
        return { saved, recent, useful, total: saved + recent + useful };
    }
    function exportAll(personId) {
        const titles = new Map(db.prepare('SELECT id, title_es, title_en FROM umbral_tips').all().map((r) => [r.id, { es: r.title_es, en: r.title_en || r.title_es }]));
        const take = (t) => db.prepare(`SELECT tip_id, at FROM ${t} WHERE person_id = ? ORDER BY at DESC`).all(personId).map((r) => ({ id: r.tip_id, at: r.at, title: titles.get(r.tip_id) || { es: '', en: '' } }));
        return { saved: take('ec_tip_saves'), recent: take('ec_tip_recent'), useful: take('ec_tip_useful') };
    }
    function eraseAll(personId) {
        const before = dataCounts(personId);
        db.transaction(() => { for (const t of ['ec_tip_saves', 'ec_tip_recent', 'ec_tip_useful']) db.prepare(`DELETE FROM ${t} WHERE person_id = ?`).run(personId); })();
        return before;
    }

    // ---- la pantalla de la Web ----
    function adminList(nowMs = Date.now()) {
        const rows = allRows(); const today = mxToday(nowMs);
        const useful = new Map(db.prepare('SELECT tip_id, COUNT(*) AS n FROM ec_tip_useful WHERE person_id NOT IN (SELECT id FROM ec_persons WHERE is_demo = 1) GROUP BY tip_id').all().map((r) => [r.tip_id, r.n]));
        const hit = pickOfDay(today, rows.filter((r) => r.status === 'published'));
        const summary = rows.map((r) => ({
            id: r.id, kind: r.kind, topic: r.topic, sub: r.sub, stages: r.stages, status: r.status, featureDate: r.featureDate, isExample: r.isExample, reviewedBy: r.reviewedBy,
            es: { title: r.es.title }, en: { title: r.en.title }, useful: useful.get(r.id) || 0, createdAt: r.createdAt, updatedAt: r.updatedAt, updatedBy: r.updatedBy, showsToday: !!(hit && hit.row.id === r.id),
        })).reverse();
        const counts = {
            total: rows.length, published: rows.filter((r) => r.status === 'published').length, review: rows.filter((r) => r.status === 'review').length, drafts: rows.filter((r) => r.status === 'draft').length,
            examples: rows.filter((r) => r.isExample).length, useful: [...useful.values()].reduce((a, b) => a + b, 0),
        };
        return { today, todayId: hit ? hit.row.id : 0, todayKind: hit ? hit.kind : '', openAll: isOpenAll(), notices: notices(), noticeDefault: NOTICE_DEFAULT, rows: summary, counts, catalog: catalog(), limits: { ...LIMITS } };
    }
    const catalog = () => ({ topics: Object.keys(TOPICS).map((key) => ({ key, subs: TOPICS[key].subs, sensitive: TOPICS[key].sensitive })), stages: STAGES, kinds: KINDS, names: NAMES });

    // ---- el lote de ejemplo (una sola vez) ----
    function seedOnce() {
        if (getState(KEY_SEED)) return 0;
        let made = 0;
        db.transaction(() => {
            for (const t of seedData.TIPS) {
                const parsed = readInput({ kind: t.kind, topic: t.topic, sub: t.sub, stages: t.stages, featureDate: '', reviewedBy: '', es: t.es, en: t.en });
                if (parsed.error) { console.error('[consejos] ejemplo no válido:', t.es.title, parsed.error); continue; }
                const row = create(parsed.value, 'SGN', 'published', { example: true });
                if (row.row) made += 1;
            }
            setState(KEY_SEED, isoNow());
        })();
        return made;
    }
    try { seedOnce(); } catch (err) { console.error('[consejos] no se pudo sembrar el lote de ejemplo (se reintenta en el próximo arranque):', err && err.message); }

    return {
        readInput, create, update, setStatus, remove, get: getRow, importRows, adminList, catalog, needsReview,
        isOpenAll, setOpenAll, notices, setNotices,
        teaserFor, homeFor, listFor, detailFor, markSeen, setSaved, setUseful, dataCounts, exportAll, eraseAll, pickOfDay: (date) => pickOfDay(date, publishedRows()),
        limits: LIMITS, NAMES, TOPICS, STAGES, KINDS, STATUSES, IMPORT_HEAD, NOTICE_DEFAULT, SERVICE_NAME,
    };
};
module.exports.limits = LIMITS;
module.exports.NAMES = NAMES;
module.exports.TOPICS = TOPICS;
module.exports.STAGES = STAGES;
module.exports.KINDS = KINDS;
module.exports.STATUSES = STATUSES;
module.exports.NOTICE_DEFAULT = NOTICE_DEFAULT;
module.exports.SERVICE_NAME = SERVICE_NAME;
module.exports.minutesOf = minutesOf;
