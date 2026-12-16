'use strict';
// ---------------------------------------------------------------------------
// FECHAS ESPECIALES · lo que pone el EQUIPO DE SGN (Daniel, 2026-12-16; maqueta «Servicios con encabezado festivo», pantalla «Fechas especiales» de la Web).
// Pieza 2: las fechas de la PLATAFORMA (el encabezado general de «Servicios» de todas las personas) y el interruptor de las fechas festivas de fábrica.
// Pieza 3: las fechas POR SERVICIO (level 'service', target = el servicio: finance, invoices, connect, gps, invest, loans o spaces): salen en la tarjeta de ese servicio y al abrirlo. Las de aliados llegan en otra pieza;
// por eso la tabla ya trae `level` y `target`, para no mover la base después.
//
//   umbral_special_dates   las fechas que crea SGN: cuándo (desde, hasta, cada año o una vez), el estilo, los textos en español (y en inglés, opcional), la pantalla «Ver celebración» (explicación, hasta 4 tarjetas de
//                          tradiciones y qué bloques salen) y su estado (borrador o publicada). Solo las PUBLICADAS las ve la gente.
//   umbral_festive_off     las fechas festivas de fábrica (endDatesCalendar.js) que SGN apagó para todos.
//
// REGLAS:
//   · Es configuración de SGN, no de ninguna persona ni negocio: el Reinicio del Sistema la conserva (como la cuenta de depósito o las ofertas).
//   · Los textos van escapados al dibujarlos (la app y la Web) y nunca llevan números largos (tarjetas o cuentas). SGN no cobra ni promete nada aquí.
//   · Si el inglés se deja vacío, la app usa el español, campo por campo. El español siempre lleva título.
//   · Una fecha de SGN gana sobre las festivas de fábrica; la fecha propia de la persona gana sobre las dos (ver endDatesDb.js).
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');
const { SERVICES } = require('./endUmbralServicesDb'); // los siete servicios de UMBRAL (los mismos de las tarjetas de «Servicios»)

// El nombre de cada servicio en los dos idiomas (el mismo que ve la persona en su tarjeta)
const SERVICE_NAMES = {
    finance: { es: 'Finanzas personales', en: 'Personal finances' }, invoices: { es: 'Facturas', en: 'Invoices' }, connect: { es: 'Conecta', en: 'Connect' }, gps: { es: 'GPS', en: 'GPS' },
    invest: { es: 'Inversiones', en: 'Investments' }, loans: { es: 'Préstamos', en: 'Loans' }, spaces: { es: 'Plan Equipo', en: 'Team plan' },
};
const LEVELS = ['platform', 'service']; // 'ally' (aliados, con aprobación) llega en otra pieza

const TITLE_MAX = 60;
const SUBTITLE_MAX = 80;
const BUTTON_MAX = 24;
const EXPLAIN_MAX = 600;
const TRAD_MAX = 4;
const TRAD_TITLE_MAX = 40;
const TRAD_TEXT_MAX = 140;
const ROWS_MAX = 120;
const LANGS = ['es', 'en'];

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Un texto corto de la pantalla: '' si viene vacío, null si no es válido (no es texto, es muy largo o lleva un número largo)
const clean = (raw, max) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = oneLine(raw);
    return chars(s) > max || looksLikeLongNumber(s) ? null : s;
};

module.exports = function createEndDatesPlatformDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_special_dates (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            level           TEXT NOT NULL DEFAULT 'platform',
            target          TEXT NOT NULL DEFAULT '',
            start_date      TEXT NOT NULL,
            end_date        TEXT NOT NULL,
            repeat          TEXT NOT NULL DEFAULT 'yearly',
            style           TEXT NOT NULL DEFAULT 'fiesta',
            status          TEXT NOT NULL DEFAULT 'draft',
            title_es        TEXT NOT NULL,
            title_en        TEXT NOT NULL DEFAULT '',
            subtitle_es     TEXT NOT NULL DEFAULT '',
            subtitle_en     TEXT NOT NULL DEFAULT '',
            button_es       TEXT NOT NULL DEFAULT '',
            button_en       TEXT NOT NULL DEFAULT '',
            explain_es      TEXT NOT NULL DEFAULT '',
            explain_en      TEXT NOT NULL DEFAULT '',
            traditions      TEXT NOT NULL DEFAULT '[]',
            show_counter    INTEGER NOT NULL DEFAULT 1,
            show_traditions INTEGER NOT NULL DEFAULT 1,
            show_share      INTEGER NOT NULL DEFAULT 1,
            created_at      TEXT NOT NULL,
            created_by      TEXT NOT NULL DEFAULT '',
            updated_at      TEXT NOT NULL,
            updated_by      TEXT NOT NULL DEFAULT '',
            published_at    TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_special_dates ON umbral_special_dates (level, target, status);
        CREATE TABLE IF NOT EXISTS umbral_festive_off (
            key    TEXT PRIMARY KEY,
            off_at TEXT NOT NULL,
            off_by TEXT NOT NULL DEFAULT ''
        );
    `);

    const parseTraditions = (json) => { try { const a = JSON.parse(json); return Array.isArray(a) ? a : []; } catch { return []; } };
    const rowOf = (r) => ({
        id: r.id, level: r.level, target: r.target, startDate: r.start_date, endDate: r.end_date, repeat: r.repeat, style: r.style, status: r.status,
        texts: {
            es: { title: r.title_es, subtitle: r.subtitle_es, button: r.button_es, explain: r.explain_es },
            en: { title: r.title_en, subtitle: r.subtitle_en, button: r.button_en, explain: r.explain_en },
        },
        traditions: parseTraditions(r.traditions),
        blocks: { counter: !!r.show_counter, traditions: !!r.show_traditions, share: !!r.show_share },
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by, publishedAt: r.published_at,
    });

    // ---------- leer lo que manda la Web ----------
    // { startDate, endDate?, repeat, style, texts:{es:{title,subtitle,button,explain}, en:{…}}, traditions:[{icon, es:{title,text}, en:{title,text}}], blocks:{counter,traditions,share} } → { value } o { error }
    function readInput(body) {
        const b = obj(body);
        const level = b.level === undefined ? 'platform' : b.level;
        if (typeof level !== 'string' || !LEVELS.includes(level)) return { error: 'LEVEL' };
        const target = level === 'service' ? b.target : '';
        if (level === 'service' && (typeof target !== 'string' || !SERVICES.includes(target))) return { error: 'TARGET' };
        const startDate = typeof b.startDate === 'string' ? b.startDate : '';
        const endDate = typeof b.endDate === 'string' && b.endDate ? b.endDate : startDate;
        const repeat = typeof b.repeat === 'string' ? b.repeat : '';
        const bad = cal.sgnShapeError({ startDate, endDate, repeat });
        if (bad) return { error: bad };
        const style = typeof b.style === 'string' ? b.style : '';
        if (!cal.STYLE_IDS.includes(style)) return { error: 'STYLE' };
        const texts = {};
        for (const lang of LANGS) {
            const src = obj(obj(b.texts)[lang]);
            const title = clean(src.title, TITLE_MAX); const subtitle = clean(src.subtitle, SUBTITLE_MAX); const button = clean(src.button, BUTTON_MAX); const explain = clean(src.explain, EXPLAIN_MAX);
            if (title === null) return { error: 'TITLE' };
            if (subtitle === null) return { error: 'SUBTITLE' };
            if (button === null) return { error: 'BUTTON' };
            if (explain === null) return { error: 'EXPLAIN' };
            texts[lang] = { title, subtitle, button, explain };
        }
        if (!texts.es.title) return { error: 'TITLE' };
        const rawTrad = b.traditions == null ? [] : b.traditions;
        if (!Array.isArray(rawTrad) || rawTrad.length > TRAD_MAX) return { error: 'TRAD' };
        const traditions = [];
        for (const item of rawTrad) {
            const t = obj(item);
            if (!cal.TRAD_ICONS.includes(t.icon)) return { error: 'TRAD' };
            const out = { icon: t.icon };
            for (const lang of LANGS) {
                const src = obj(t[lang]);
                const title = clean(src.title, TRAD_TITLE_MAX); const text = clean(src.text, TRAD_TEXT_MAX);
                if (title === null || text === null) return { error: 'TRAD' };
                out[lang] = { title, text };
            }
            if (!out.es.title) return { error: 'TRAD' }; // cada tarjeta lleva al menos su título en español
            traditions.push(out);
        }
        const blocksIn = obj(b.blocks);
        const flag = (v) => (v === undefined ? true : v);
        const blocks = { counter: flag(blocksIn.counter), traditions: flag(blocksIn.traditions), share: flag(blocksIn.share) };
        if (Object.values(blocks).some((v) => typeof v !== 'boolean')) return { error: 'BLOCKS' };
        return { value: { level, target, startDate, endDate, repeat, style, texts, traditions, blocks } };
    }

    // ---------- guardar ----------
    const countRows = () => db.prepare("SELECT COUNT(*) AS n FROM umbral_special_dates WHERE level IN ('platform', 'service')").get().n;
    const getRow = (id) => { const r = db.prepare("SELECT * FROM umbral_special_dates WHERE id = ? AND level IN ('platform', 'service')").get(Number(id) || 0); return r ? rowOf(r) : null; };
    const listRows = () => db.prepare("SELECT * FROM umbral_special_dates WHERE level IN ('platform', 'service') ORDER BY id").all().map(rowOf);
    // Lo que ve la gente en el encabezado general: solo las PUBLICADAS de nivel plataforma. Las de un servicio van aparte (publishedService).
    const publishedRows = () => db.prepare("SELECT * FROM umbral_special_dates WHERE level = 'platform' AND status = 'published' ORDER BY id").all().map(rowOf);
    const publishedService = () => db.prepare("SELECT * FROM umbral_special_dates WHERE level = 'service' AND status = 'published' ORDER BY id").all().map(rowOf);
    const columns = (v) => [
        v.level, v.target, v.startDate, v.endDate, v.repeat, v.style,
        v.texts.es.title, v.texts.en.title, v.texts.es.subtitle, v.texts.en.subtitle, v.texts.es.button, v.texts.en.button, v.texts.es.explain, v.texts.en.explain,
        JSON.stringify(v.traditions), v.blocks.counter ? 1 : 0, v.blocks.traditions ? 1 : 0, v.blocks.share ? 1 : 0,
    ];
    // publish: true = nace publicada; false = borrador. Devuelve { row } o { error }
    function create(value, by, publish, today) {
        if (countRows() >= ROWS_MAX) return { error: 'LIMIT' };
        if (publish && value.repeat === 'once' && value.endDate < today) return { error: 'PAST' };
        const now = isoNow();
        const info = db.prepare(`INSERT INTO umbral_special_dates (level, target, start_date, end_date, repeat, style, title_es, title_en, subtitle_es, subtitle_en, button_es, button_en, explain_es, explain_en, traditions, show_counter, show_traditions, show_share, status, created_at, created_by, updated_at, updated_by, published_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(...columns(value), publish ? 'published' : 'draft', now, by || '', now, by || '', publish ? now : '');
        return { row: getRow(info.lastInsertRowid) };
    }
    // Cambia los datos (el estado se queda como estaba). publish = true además la publica. Devuelve { row, before } o { error }
    function update(id, value, by, publish, today) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if ((publish || before.status === 'published') && value.repeat === 'once' && value.endDate < today) return { error: 'PAST' };
        const now = isoNow();
        const goesLive = publish && before.status !== 'published';
        db.prepare(`UPDATE umbral_special_dates SET level = ?, target = ?, start_date = ?, end_date = ?, repeat = ?, style = ?, title_es = ?, title_en = ?, subtitle_es = ?, subtitle_en = ?, button_es = ?, button_en = ?, explain_es = ?, explain_en = ?, traditions = ?,
            show_counter = ?, show_traditions = ?, show_share = ?, status = ?, updated_at = ?, updated_by = ?, published_at = ? WHERE id = ? AND level IN ('platform', 'service')`)
            .run(...columns(value), goesLive ? 'published' : before.status, now, by || '', goesLive ? now : before.publishedAt, before.id);
        return { row: getRow(before.id), before };
    }
    // Publicar (borrador → publicada) o retirar (publicada → borrador). Devuelve { row, before } o { error }
    function setStatus(id, status, by, today) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if (!['draft', 'published'].includes(status)) return { error: 'STATUS' };
        if (before.status === status) return { error: 'STATUS' };
        if (status === 'published' && before.repeat === 'once' && before.endDate < today) return { error: 'PAST' };
        const now = isoNow();
        db.prepare("UPDATE umbral_special_dates SET status = ?, updated_at = ?, updated_by = ?, published_at = ? WHERE id = ? AND level IN ('platform', 'service')").run(status, now, by || '', status === 'published' ? now : '', before.id);
        return { row: getRow(before.id), before };
    }
    function remove(id) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        db.prepare("DELETE FROM umbral_special_dates WHERE id = ? AND level IN ('platform', 'service')").run(before.id);
        return { row: before };
    }

    // ---------- las festivas de fábrica ----------
    const offKeys = () => db.prepare('SELECT key FROM umbral_festive_off').all().map((r) => r.key);
    // Apaga (on = false) o enciende (on = true) una fecha festiva de fábrica para todos. Devuelve { key, on, changed } o { error }
    function setFactory(key, on, by) {
        if (!cal.FESTIVE_KEYS.includes(key)) return { error: 'NOT_FOUND' };
        const isOff = !!db.prepare('SELECT 1 FROM umbral_festive_off WHERE key = ?').get(key);
        if (on && isOff) { db.prepare('DELETE FROM umbral_festive_off WHERE key = ?').run(key); return { key, on: true, changed: true }; }
        if (!on && !isOff) { db.prepare('INSERT INTO umbral_festive_off (key, off_at, off_by) VALUES (?, ?, ?)').run(key, isoNow(), by || ''); return { key, on: false, changed: true }; }
        return { key, on: !!on, changed: false };
    }

    return { readInput, create, update, setStatus, remove, get: getRow, list: listRows, published: publishedRows, publishedService, serviceNames: SERVICE_NAMES, services: SERVICES, offKeys, setFactory, count: countRows,
        limits: { TITLE_MAX, SUBTITLE_MAX, BUTTON_MAX, EXPLAIN_MAX, TRAD_MAX, TRAD_TITLE_MAX, TRAD_TEXT_MAX, ROWS_MAX } };
};
module.exports.limits = { TITLE_MAX, SUBTITLE_MAX, BUTTON_MAX, EXPLAIN_MAX, TRAD_MAX, TRAD_TITLE_MAX, TRAD_TEXT_MAX, ROWS_MAX };
