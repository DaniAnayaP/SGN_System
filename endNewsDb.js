'use strict';
// ---------------------------------------------------------------------------
// NOTICIAS DE UMBRAL (Daniel, 2026-12-24; maqueta «Novedades de Umbral», opción A «Escaparate»): lo que el equipo de SGN escribe para la pestaña «Novedades» de la App 2.
// Los negocios también escriben las suyas (Daniel, 2026-12-24), en su propia tabla: endBizNewsDb.js. La persona ve las dos juntas (endNewsRoutes.js).
//
//   umbral_news   una noticia: su título y su texto en español (obligatorios) y en inglés (opcionales), DESDE qué día sale, HASTA cuándo (vacío = sin fin) y su estado (borrador o publicada).
//
// REGLAS:
//   · La persona ve las PUBLICADAS cuyo día ya llegó y que no han terminado, la más nueva primero (hasta 20). El borrador no lo ve nadie.
//   · Es texto y nada más: sin enlaces que se puedan tocar, sin fotos y sin números largos (tarjetas, cuentas ni teléfonos).
//   · Es configuración de SGN, no de ninguna persona: el Reinicio del Sistema la conserva.
//   · La persona SOLO lee y comparte. SGN no cobra ni promete nada aquí.
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');
const { todayOf, mxToday } = require('./endDatesDb');

const TITLE_MAX = 80;
const BODY_MAX = 600;
const ROWS_MAX = 200;
const PUBLIC_MAX = 20;

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const oneLine = (raw) => String(raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
// El texto de la noticia conserva sus renglones (párrafos); lo demás de control se quita
const paragraphs = (raw) => String(raw).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
// Un texto: '' si viene vacío, null si no es válido (no es texto, es muy largo o lleva un número largo)
const clean = (raw, max, tidy) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = tidy(raw);
    return chars(s) > max || looksLikeLongNumber(s) ? null : s;
};
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');
const text = { clean, oneLine, paragraphs, TITLE_MAX, BODY_MAX }; // los usan también las noticias de los negocios (endBizNewsDb.js)

module.exports = function createEndNewsDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_news (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            status       TEXT NOT NULL DEFAULT 'draft',
            start_date   TEXT NOT NULL,
            end_date     TEXT NOT NULL DEFAULT '',
            title_es     TEXT NOT NULL,
            title_en     TEXT NOT NULL DEFAULT '',
            body_es      TEXT NOT NULL,
            body_en      TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL,
            created_by   TEXT NOT NULL DEFAULT '',
            updated_at   TEXT NOT NULL,
            updated_by   TEXT NOT NULL DEFAULT '',
            published_at TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_news ON umbral_news (status, start_date);
    `);

    const rowOf = (r) => (r ? {
        id: r.id, status: r.status, startDate: r.start_date, endDate: r.end_date,
        titles: { es: r.title_es, en: r.title_en }, bodies: { es: r.body_es, en: r.body_en },
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by, publishedAt: r.published_at,
    } : null);
    const getRow = (id) => rowOf(db.prepare('SELECT * FROM umbral_news WHERE id = ?').get(id));
    const countRows = () => db.prepare('SELECT COUNT(*) AS n FROM umbral_news').get().n;
    // Cómo está una noticia en un día: 'draft' | 'live' (se ve) | 'scheduled' (todavía no llega su día) | 'ended' (ya pasó)
    const stateOf = (row, today) => (row.status !== 'published' ? 'draft' : row.startDate > today ? 'scheduled' : row.endDate && row.endDate < today ? 'ended' : 'live');

    // Lo que llega de la pantalla de la Web: { startDate, endDate, titles:{es,en}, bodies:{es,en} } → { value } o { error }
    function readInput(body) {
        const b = obj(body); const t = obj(b.titles); const x = obj(b.bodies);
        const titleEs = clean(t.es, TITLE_MAX, oneLine); const titleEn = clean(t.en, TITLE_MAX, oneLine);
        if (titleEs === null || !titleEs) return { error: 'TITLE' };
        if (titleEn === null) return { error: 'TITLE_EN' };
        const bodyEs = clean(x.es, BODY_MAX, paragraphs); const bodyEn = clean(x.en, BODY_MAX, paragraphs);
        if (bodyEs === null || !bodyEs) return { error: 'BODY' };
        if (bodyEn === null) return { error: 'BODY_EN' };
        const startDate = b.startDate; const endDate = b.endDate == null ? '' : b.endDate;
        if (!cal.isDate(startDate) || (endDate !== '' && !cal.isDate(endDate))) return { error: 'DATE' };
        if (endDate !== '' && cal.num(endDate) < cal.num(startDate)) return { error: 'RANGE' };
        return { value: { startDate, endDate, titles: { es: titleEs, en: titleEn }, bodies: { es: bodyEs, en: bodyEn } } };
    }
    const past = (value, today) => !!value.endDate && value.endDate < today;

    function create(value, by, publish, today) {
        if (countRows() >= ROWS_MAX) return { error: 'LIMIT' };
        if (publish && past(value, today)) return { error: 'PAST' };
        const now = isoNow();
        const info = db.prepare(`INSERT INTO umbral_news (status, start_date, end_date, title_es, title_en, body_es, body_en, created_at, created_by, updated_at, updated_by, published_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(publish ? 'published' : 'draft', value.startDate, value.endDate, value.titles.es, value.titles.en, value.bodies.es, value.bodies.en, now, by || '', now, by || '', publish ? now : '');
        return { row: getRow(info.lastInsertRowid) };
    }
    function update(id, value, by, publish, today) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const status = publish ? 'published' : before.status;
        if (status === 'published' && past(value, today)) return { error: 'PAST' };
        const now = isoNow();
        db.prepare(`UPDATE umbral_news SET status = ?, start_date = ?, end_date = ?, title_es = ?, title_en = ?, body_es = ?, body_en = ?, updated_at = ?, updated_by = ?,
            published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?`)
            .run(status, value.startDate, value.endDate, value.titles.es, value.titles.en, value.bodies.es, value.bodies.en, now, by || '', status, now, id);
        return { row: getRow(id), before };
    }
    function setStatus(id, status, by, today) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if ((status !== 'published' && status !== 'draft') || before.status === status) return { error: 'STATUS' };
        if (status === 'published' && past(before, today)) return { error: 'PAST' };
        const now = isoNow();
        db.prepare("UPDATE umbral_news SET status = ?, updated_at = ?, updated_by = ?, published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?")
            .run(status, now, by || '', status, now, id);
        return { row: getRow(id), before };
    }
    function remove(id) {
        const row = getRow(id);
        if (!row) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM umbral_news WHERE id = ?').run(id);
        return { row };
    }

    // Lo que ve la persona (Novedades): las publicadas que hoy se ven, la más nueva primero. `clientDate` es la fecha del celular (se acepta si está a un día de la de México).
    function publicList(clientDate, lang, nowMs = Date.now()) {
        const today = todayOf(clientDate, nowMs); const l = langOf(lang);
        const pick = (pair) => (l === 'en' && pair.en ? pair.en : pair.es);
        const rows = db.prepare("SELECT * FROM umbral_news WHERE status = 'published' AND start_date <= ? AND (end_date = '' OR end_date >= ?) ORDER BY start_date DESC, id DESC LIMIT ?").all(today, today, PUBLIC_MAX).map(rowOf);
        return { today, news: rows.map((r) => ({ id: r.id, date: r.startDate, title: pick(r.titles), body: pick(r.bodies) })) };
    }

    // La pantalla de la Web: todas las noticias con su estado de hoy
    function adminList(nowMs = Date.now()) {
        const today = mxToday(nowMs);
        const rows = db.prepare('SELECT * FROM umbral_news ORDER BY id DESC').all().map(rowOf).map((r) => ({ ...r, state: stateOf(r, today) }));
        const counts = { live: 0, scheduled: 0, draft: 0, ended: 0 };
        rows.forEach((r) => { counts[r.state] += 1; });
        return { today, rows, counts, limits: { titleMax: TITLE_MAX, bodyMax: BODY_MAX, rowsMax: ROWS_MAX } };
    }

    return { readInput, create, update, setStatus, remove, get: getRow, publicList, adminList, limits: { titleMax: TITLE_MAX, bodyMax: BODY_MAX, rowsMax: ROWS_MAX } };
};
module.exports.text = text;
