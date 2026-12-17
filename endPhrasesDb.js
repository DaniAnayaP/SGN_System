'use strict';
// ---------------------------------------------------------------------------
// FRASES DEL DÍA (Daniel, 2026-12-16; maqueta «Novedades: frases del día»): las frases cortas que la gente ve en la pestaña «Novedades» de la App 2, programadas por el equipo de SGN.
// PIEZA 1: solo las de SGN para toda la plataforma (level 'platform'). Las de los negocios (con la aprobación de SGN, como las fechas de aliados) y el aviso a la campana llegarán después:
// por eso la tabla ya trae `level` y `target`.
//
//   umbral_phrases   una frase: su texto en español (obligatorio) y en inglés (opcional), CUÁNDO sale y su estado (borrador o programada).
//     mode 'daily'  entra a la ROTACIÓN: si ese día no hay una frase de un día concreto, toca la siguiente de la rotación (una por día, en orden, dando la vuelta).
//     mode 'day'    sale un día concreto (gana sobre la rotación ese día).
//     mode 'range'  sale varios días seguidos (hasta 31; por ejemplo del 24 al 26 de diciembre). Si coinciden varias, gana la de menos días y, si empatan, la más nueva.
//
// REGLAS:
//   · Es configuración de SGN, no de ninguna persona: el Reinicio del Sistema la conserva (como las fechas especiales de SGN).
//   · Solo las PROGRAMADAS (status 'published') las ve la gente; el borrador, no. Editar una programada cambia lo que se ve en el momento.
//   · Hasta 140 letras, sin números largos (tarjetas, cuentas ni teléfonos). Español obligatorio; el inglés vacío cae al español.
//   · La persona SOLO ve y comparte; no crea ni edita nada. SGN no cobra ni promete nada aquí: es una frase.
// ---------------------------------------------------------------------------
const cal = require('./endDatesCalendar');
const { todayOf, mxToday } = require('./endDatesDb');

const TEXT_MAX = 140;
const ROWS_MAX = 200;
const MAX_DAYS = 31; // «varios días seguidos»
const PREVIOUS = 5; // las frases de los días anteriores que se enseñan
const MODES = ['daily', 'day', 'range'];
const LEVELS = ['platform'];

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Un texto corto: '' si viene vacío, null si no es válido (no es texto, es muy largo o lleva un número largo)
const clean = (raw, max) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = oneLine(raw);
    return chars(s) > max || looksLikeLongNumber(s) ? null : s;
};
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');

module.exports = function createEndPhrasesDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_phrases (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            level        TEXT NOT NULL DEFAULT 'platform',
            target       TEXT NOT NULL DEFAULT '',
            mode         TEXT NOT NULL DEFAULT 'daily',
            start_date   TEXT NOT NULL DEFAULT '',
            end_date     TEXT NOT NULL DEFAULT '',
            status       TEXT NOT NULL DEFAULT 'draft',
            text_es      TEXT NOT NULL,
            text_en      TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL,
            created_by   TEXT NOT NULL DEFAULT '',
            updated_at   TEXT NOT NULL,
            updated_by   TEXT NOT NULL DEFAULT '',
            published_at TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_phrases ON umbral_phrases (level, target, status);
    `);

    const rowOf = (r) => (r ? {
        id: r.id, level: r.level, target: r.target, mode: r.mode, startDate: r.start_date, endDate: r.end_date, status: r.status,
        texts: { es: r.text_es, en: r.text_en },
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by, publishedAt: r.published_at,
    } : null);
    const getRow = (id) => rowOf(db.prepare('SELECT * FROM umbral_phrases WHERE id = ?').get(id));
    const allRows = () => db.prepare('SELECT * FROM umbral_phrases ORDER BY id').all().map(rowOf);
    const countRows = () => db.prepare('SELECT COUNT(*) AS n FROM umbral_phrases').get().n;
    const textOf = (row, lang) => (langOf(lang) === 'en' && row.texts.en ? row.texts.en : row.texts.es);
    const span = (row) => cal.num(row.endDate) - cal.num(row.startDate);

    // Lo que llega de la pantalla de la Web: { mode, startDate, endDate, texts:{es,en} } → { value } o { error }
    function readInput(body) {
        const b = obj(body); const t = obj(b.texts);
        const mode = b.mode;
        if (typeof mode !== 'string' || !MODES.includes(mode)) return { error: 'MODE' };
        const es = clean(t.es, TEXT_MAX); const en = clean(t.en, TEXT_MAX);
        if (es === null || !es) return { error: 'TEXT' };
        if (en === null) return { error: 'TEXT_EN' };
        let startDate = ''; let endDate = '';
        if (mode !== 'daily') {
            startDate = b.startDate;
            endDate = mode === 'day' ? b.startDate : b.endDate;
            if (!cal.isDate(startDate) || !cal.isDate(endDate)) return { error: 'DATE' };
            if (cal.num(endDate) < cal.num(startDate)) return { error: 'RANGE' };
            if (cal.num(endDate) - cal.num(startDate) + 1 > MAX_DAYS) return { error: 'LONG' };
        }
        return { value: { mode, startDate, endDate, texts: { es, en } } };
    }

    function create(value, by, publish, today) {
        if (countRows() >= ROWS_MAX) return { error: 'LIMIT' };
        if (publish && value.mode !== 'daily' && value.endDate < today) return { error: 'PAST' };
        const now = isoNow();
        const info = db.prepare(`INSERT INTO umbral_phrases (level, target, mode, start_date, end_date, status, text_es, text_en, created_at, created_by, updated_at, updated_by, published_at)
            VALUES ('platform', '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(value.mode, value.startDate, value.endDate, publish ? 'published' : 'draft', value.texts.es, value.texts.en, now, by || '', now, by || '', publish ? now : '');
        return { row: getRow(info.lastInsertRowid) };
    }
    function update(id, value, by, publish, today) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const status = publish ? 'published' : before.status;
        if (status === 'published' && value.mode !== 'daily' && value.endDate < today) return { error: 'PAST' };
        const now = isoNow();
        db.prepare(`UPDATE umbral_phrases SET mode = ?, start_date = ?, end_date = ?, status = ?, text_es = ?, text_en = ?, updated_at = ?, updated_by = ?,
            published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?`)
            .run(value.mode, value.startDate, value.endDate, status, value.texts.es, value.texts.en, now, by || '', status, now, id);
        return { row: getRow(id), before };
    }
    function setStatus(id, status, by, today) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if ((status !== 'published' && status !== 'draft') || before.status === status) return { error: 'STATUS' };
        if (status === 'published' && before.mode !== 'daily' && before.endDate < today) return { error: 'PAST' };
        const now = isoNow();
        db.prepare(`UPDATE umbral_phrases SET status = ?, updated_at = ?, updated_by = ?, published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?`)
            .run(status, now, by || '', status, now, id);
        return { row: getRow(id), before };
    }
    function remove(id) {
        const row = getRow(id);
        if (!row) return { error: 'NOT_FOUND' };
        db.prepare('DELETE FROM umbral_phrases WHERE id = ?').run(id);
        return { row };
    }

    // ¿Qué frase de SGN toca ese día? De un día concreto o de varios días (la de menos días gana; si empatan, la más nueva) y, si no hay, la siguiente de la ROTACIÓN (una por día, en orden y dando la vuelta)
    function pickFrom(rows, date) {
        const scheduled = rows.filter((r) => r.mode !== 'daily' && r.startDate <= date && date <= r.endDate).sort((a, b) => span(a) - span(b) || b.id - a.id);
        if (scheduled.length) return { row: scheduled[0], kind: 'scheduled' };
        const daily = rows.filter((r) => r.mode === 'daily');
        if (!daily.length) return null;
        const n = daily.length;
        return { row: daily[((cal.num(date) % n) + n) % n], kind: 'rotation' };
    }
    const publishedRows = () => allRows().filter((r) => r.status === 'published' && r.level === 'platform');

    // Lo que ve la persona (Novedades): la frase de hoy y las de los días anteriores. `clientDate` es la fecha del celular (se acepta si está a un día de la de México).
    function todayFor(clientDate, lang, nowMs = Date.now()) {
        const today = todayOf(clientDate, nowMs); const l = langOf(lang);
        const rows = publishedRows();
        const hit = pickFrom(rows, today);
        const phrase = hit ? { id: hit.row.id, text: textOf(hit.row, l), source: 'sgn', kind: hit.kind } : null;
        const previous = [];
        for (let i = 1; i <= PREVIOUS; i += 1) {
            const date = cal.addDays(today, -i);
            const h = pickFrom(rows, date);
            if (h) previous.push({ id: h.row.id, date, text: textOf(h.row, l), source: 'sgn' });
        }
        return { today, phrase, previous };
    }

    // La pantalla de la Web: todas las frases, cuántas hay de cada tipo y cuál sale hoy
    function adminList(nowMs = Date.now()) {
        const today = mxToday(nowMs);
        const rows = allRows();
        const hit = pickFrom(rows.filter((r) => r.status === 'published' && r.level === 'platform'), today);
        const counts = {
            total: rows.length,
            published: rows.filter((r) => r.status === 'published').length,
            drafts: rows.filter((r) => r.status === 'draft').length,
            rotation: rows.filter((r) => r.status === 'published' && r.mode === 'daily').length,
            scheduled: rows.filter((r) => r.status === 'published' && r.mode !== 'daily' && r.endDate >= today).length,
        };
        return { today, todayId: hit ? hit.row.id : 0, rows: rows.map((r) => ({ ...r, showsToday: !!hit && hit.row.id === r.id })).reverse(), counts, limits: { textMax: TEXT_MAX, rowsMax: ROWS_MAX, maxDays: MAX_DAYS } };
    }

    return { readInput, create, update, setStatus, remove, get: getRow, todayFor, adminList, limits: { textMax: TEXT_MAX, rowsMax: ROWS_MAX, maxDays: MAX_DAYS }, MODES, LEVELS };
};
module.exports.limits = { TEXT_MAX, ROWS_MAX, MAX_DAYS, PREVIOUS };
