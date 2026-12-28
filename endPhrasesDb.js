'use strict';
// ---------------------------------------------------------------------------
// FRASES DEL DÍA (Daniel, 2026-12-16; maqueta «Novedades: frases del día»): las frases cortas que la gente ve en la pestaña «Novedades» de la App 2, programadas por el equipo de SGN.
// PIEZA 1: solo las de SGN para toda la plataforma (level 'platform'). Las de los negocios (con la aprobación de SGN, como las fechas de aliados) y el aviso a la campana llegarán después:
// por eso la tabla ya trae `level` y `target`.
//
//   umbral_phrases   una frase: su texto en español (obligatorio) y en inglés (opcional), CUÁNDO sale y su estado (borrador o programada).
//     mode 'daily'  entra a la ROTACIÓN: si ese día no hay una frase de un día concreto, toca la siguiente de la rotación (una por día, en orden, dando la vuelta).
//   Las FRASES DE FÁBRICA (endPhrasesFactory.js, ~90) ya están en esa rotación sin que nadie las cargue: así Novedades siempre trae una frase por día. SGN puede apagar una de fábrica (umbral_phrase_off) y puede sumar las suyas:
//   las «cada día» entran a la misma rotación y las de un día concreto o de varios días GANAN sobre la rotación ese día («y si quiero agregar algo más, ahí lo coloco»).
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
const factory = require('./endPhrasesFactory');
const { todayOf, mxToday } = require('./endDatesDb');

const TEXT_MAX = 140;
const ROWS_MAX = 200;
const MAX_DAYS = 31; // «varios días seguidos»
const PREVIOUS = 7; // las frases de los días anteriores que se enseñan (Novedades › «Antes»: los últimos 7 días)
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
        CREATE TABLE IF NOT EXISTS umbral_phrase_off (
            key    TEXT PRIMARY KEY,
            off_at TEXT NOT NULL,
            off_by TEXT NOT NULL DEFAULT ''
        );
    `);
    // La categoría de cada frase de SGN (2026-12-28)
    if (!db.prepare('PRAGMA table_info(umbral_phrases)').all().some((c) => c.name === 'theme')) db.exec("ALTER TABLE umbral_phrases ADD COLUMN theme TEXT NOT NULL DEFAULT ''");

    const rowOf = (r) => (r ? {
        id: r.id, level: r.level, target: r.target, mode: r.mode, startDate: r.start_date, endDate: r.end_date, status: r.status,
        texts: { es: r.text_es, en: r.text_en }, theme: r.theme || '',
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
        const theme = b.theme == null ? '' : b.theme;
        if (theme !== '' && !factory.THEMES.includes(theme)) return { error: 'THEME' };
        return { value: { mode, startDate, endDate, texts: { es, en }, theme } };
    }

    function create(value, by, publish, today) {
        if (countRows() >= ROWS_MAX) return { error: 'LIMIT' };
        if (publish && value.mode !== 'daily' && value.endDate < today) return { error: 'PAST' };
        const now = isoNow();
        const info = db.prepare(`INSERT INTO umbral_phrases (level, target, mode, start_date, end_date, status, text_es, text_en, created_at, created_by, updated_at, updated_by, published_at, theme)
            VALUES ('platform', '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(value.mode, value.startDate, value.endDate, publish ? 'published' : 'draft', value.texts.es, value.texts.en, now, by || '', now, by || '', publish ? now : '', value.theme);
        return { row: getRow(info.lastInsertRowid) };
    }
    function update(id, value, by, publish, today) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const status = publish ? 'published' : before.status;
        if (status === 'published' && value.mode !== 'daily' && value.endDate < today) return { error: 'PAST' };
        const now = isoNow();
        db.prepare(`UPDATE umbral_phrases SET mode = ?, start_date = ?, end_date = ?, status = ?, text_es = ?, text_en = ?, theme = ?, updated_at = ?, updated_by = ?,
            published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?`)
            .run(value.mode, value.startDate, value.endDate, status, value.texts.es, value.texts.en, value.theme, now, by || '', status, now, id);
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
    const offKeys = () => new Set(db.prepare('SELECT key FROM umbral_phrase_off').all().map((r) => r.key));
    // La frase de fábrica con la forma de una fila de SGN (id «f01», sin fechas): así la rotación las trata igual
    const factoryRow = (p) => ({ id: p.key, factory: true, level: 'platform', target: '', mode: 'daily', startDate: '', endDate: '', status: 'published', theme: p.theme, texts: { es: p.es, en: p.en } });
    function pickFrom(rows, date, off, extra) {
        const scheduled = rows.filter((r) => r.mode !== 'daily' && r.startDate <= date && date <= r.endDate).sort((a, b) => span(a) - span(b) || b.id - a.id);
        if (scheduled.length) return { row: scheduled[0], kind: 'scheduled' };
        // El lugar de cada día se saca de TODAS las frases (las de fábrica, prendidas o apagadas, y las «cada día» de SGN); si la que toca está apagada, se pasa a la siguiente prendida. Así apagar UNA frase solo cambia
        // los días en que le tocaba, no mueve todo el calendario (ni la frase de hoy ni las de los días anteriores).
        const offSet = off || offKeys();
        const all = [...factory.FACTORY.map(factoryRow), ...rows.filter((r) => r.mode === 'daily'), ...(extra || [])];
        const n = all.length;
        if (!n) return null;
        const start = ((cal.num(date) % n) + n) % n;
        for (let i = 0; i < n; i += 1) {
            const row = all[(start + i) % n];
            if (!(row.factory && offSet.has(row.id))) return { row, kind: 'rotation' };
        }
        return null; // todas las de fábrica apagadas y ninguna «cada día» de SGN
    }
    const publishedRows = () => allRows().filter((r) => r.status === 'published' && r.level === 'platform');
    // FRASES (servicio de UMBRAL, 2026-12-22): el catálogo le presta a la rotación las entradas con «Entra a la frase del día» (publicadas, de un renglón y hasta 140 letras). Van AL FINAL de la rotación de siempre:
    // mientras SGN no marque ninguna, la frase de cada día es exactamente la de antes. Lo conecta endFrasesDb.js al arrancar (setCatalog).
    let catalog = null;
    const setCatalog = (c) => { catalog = c || null; };
    const catalogRows = () => { try { return catalog ? catalog.dailyRows() : []; } catch (err) { console.error('[frases] frase del día del catálogo:', err && err.message); return []; } };
    const authorOf = (row) => { try { return row && row.catalog && catalog ? (catalog.metaOf(row.entryId) || {}).author || '' : ''; } catch { return ''; } };

    // Lo que ve la persona (Novedades): la frase de hoy y las de los días anteriores. `clientDate` es la fecha del celular (se acepta si está a un día de la de México).
    function todayFor(clientDate, lang, nowMs = Date.now()) {
        const today = todayOf(clientDate, nowMs); const l = langOf(lang);
        const rows = publishedRows(); const off = offKeys(); const extra = catalogRows();
        const hit = pickFrom(rows, today, off, extra);
        const themeOf = (row) => (row.theme && factory.THEMES.includes(row.theme) ? { theme: row.theme, themeName: factory.themeName(row.theme, l) } : {});
        const phrase = hit ? { id: hit.row.id, text: textOf(hit.row, l), source: 'sgn', kind: hit.kind, ...themeOf(hit.row), ...(authorOf(hit.row) ? { author: authorOf(hit.row) } : {}) } : null;
        const previous = [];
        for (let i = 1; i <= PREVIOUS; i += 1) {
            const date = cal.addDays(today, -i);
            const h = pickFrom(rows, date, off, extra);
            if (h) previous.push({ id: h.row.id, date, text: textOf(h.row, l), source: 'sgn', ...themeOf(h.row), ...(authorOf(h.row) ? { author: authorOf(h.row) } : {}) });
        }
        return { today, phrase, previous };
    }

    // Una frase para un día (la que ve la gente): { id, text (es), textEn, kind } o null. La usan los avisos del teléfono y de la campana.
    function phraseOn(date, nowMs) {
        void nowMs;
        const hit = pickFrom(publishedRows(), date, undefined, catalogRows());
        return hit ? { id: hit.row.id, es: hit.row.texts.es, en: hit.row.texts.en || hit.row.texts.es, kind: hit.kind } : null;
    }

    // Las de fábrica: encender o apagar una (o todas con key «all»). Devuelve { key, on, changed } o { error }
    function setFactory(key, on, by) {
        if (key !== 'all' && !factory.byKey(key)) return { error: 'NOT_FOUND' };
        const keys = key === 'all' ? factory.KEYS : [key];
        const off = offKeys(); let changed = false;
        for (const k of keys) {
            if (on && off.has(k)) { db.prepare('DELETE FROM umbral_phrase_off WHERE key = ?').run(k); changed = true; }
            else if (!on && !off.has(k)) { db.prepare('INSERT INTO umbral_phrase_off (key, off_at, off_by) VALUES (?, ?, ?)').run(k, isoNow(), by || ''); changed = true; }
        }
        if (changed && catalog) { try { catalog.syncLegacy(); } catch (err) { console.error('[frases] no se pudo avisar al catálogo:', err && err.message); } } // las de fábrica también viven en el catálogo de Frases: allá se apagan y se prenden igual
        return { key, on: !!on, changed };
    }

    // La pantalla de la Web: todas las frases, cuántas hay de cada tipo y cuál sale hoy
    function adminList(nowMs = Date.now()) {
        const today = mxToday(nowMs);
        const rows = allRows(); const off = offKeys();
        const hit = pickFrom(rows.filter((r) => r.status === 'published' && r.level === 'platform'), today, off, catalogRows());
        const hitId = hit ? hit.row.id : 0;
        const facRows = factory.FACTORY.map((p) => ({ key: p.key, es: p.es, en: p.en, theme: p.theme, on: !off.has(p.key), showsToday: hitId === p.key }));
        const counts = {
            total: rows.length,
            published: rows.filter((r) => r.status === 'published').length,
            drafts: rows.filter((r) => r.status === 'draft').length,
            rotation: rows.filter((r) => r.status === 'published' && r.mode === 'daily').length + facRows.filter((f) => f.on).length + catalogRows().length,
            scheduled: rows.filter((r) => r.status === 'published' && r.mode !== 'daily' && r.endDate >= today).length,
            factoryOn: facRows.filter((f) => f.on).length, factoryOff: facRows.filter((f) => !f.on).length,
        };
        return { today, todayId: hitId, todayKind: hit ? hit.kind : '', todayFactory: !!(hit && hit.row.factory), rows: rows.map((r) => ({ ...r, showsToday: hitId === r.id })).reverse(), factory: facRows, themes: factory.THEMES.map((key) => ({ key, ...factory.THEME_NAMES[key] })), counts, limits: { textMax: TEXT_MAX, rowsMax: ROWS_MAX, maxDays: MAX_DAYS } };
    }

    return { readInput, create, update, setStatus, remove, get: getRow, todayFor, phraseOn, setFactory, adminList, setCatalog, limits: { textMax: TEXT_MAX, rowsMax: ROWS_MAX, maxDays: MAX_DAYS }, MODES, LEVELS };
};
module.exports.limits = { TEXT_MAX, ROWS_MAX, MAX_DAYS, PREVIOUS };
