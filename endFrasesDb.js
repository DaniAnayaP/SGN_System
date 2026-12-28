'use strict';
// ---------------------------------------------------------------------------
// FRASES (Daniel, 2026-12-21 «catálogo inmenso de frases, poemas y poesía… por autor y por todo lo que se pueda categorizar… y así colocar la frase del día»; construido 2026-12-22 con las
// recomendaciones de la maqueta «Frases: catálogo y frase del día»). Un SERVICIO de UMBRAL (clave `frases`, con su mes de prueba y su contrato como Consejos) y su administración en la Web
// (UMBRAL › Frases: Catálogo, Autores y Frase del día). Las rutas de la persona están en endFrasesRoutes.js y las de SGN en endFrasesAdmin.js.
//
//   umbral_fr_authors   cada autor: nombre, años, país, época y una ficha corta (es/en). Un autor solo se enseña si tiene al menos un texto publicado.
//   umbral_fr_entries   cada texto: tipo (frase, poema, poesía, refrán, proverbio), idioma, texto, autor (o «tradición popular»), obra, fuente, ESTADO LEGAL, temas, ocasiones, época y país.
//   umbral_fr_tags      los temas y las ocasiones de cada texto (para explorar y contar rápido).
//   ec_frase_saves      lo que cada PERSONA guarda (se va con ella y se borra con «Borrar mis datos de Frases»).
//
// ESTADO LEGAL (la regla de oro: nada con derechos de autor llega a la gente por error):
//   public      «Dominio público»: el autor falleció hace 100 años o más (regla de México, «[POR CONFIRMAR con el abogado]») o es de tradición popular sin autor. Pide fuente.
//   quote       «Cita breve con fuente»: hasta 300 letras y 3 renglones, siempre con autor y fuente.
//   permission  «Con permiso del titular»: guarda quién dio el permiso y la fecha. Pide fuente.
//   review      «Por revisar»: NO se publica. Todo lo que entra por Excel nace así.
//   sgn         «Propia de SGN»: las frases que escribe el equipo (las ~90 de fábrica del «Frase del día» ya están aquí).
//   Solo los PUBLICADOS con un estado distinto de «Por revisar» los ve la gente; el servidor lo exige aunque la pantalla lo avise. Nunca letras de canciones.
//
// LA FRASE DEL DÍA sigue saliendo de endPhrasesDb.js (la rotación, los días fijos y las de fábrica NO cambian): este módulo le presta (1) las frases de fábrica como entradas «Propia de SGN»
// (su encendido y apagado se siguen manejando en «Frase del día»), (2) las entradas del catálogo con la casilla «Entra a la frase del día» (hasta 140 letras; van AL FINAL de la rotación,
// así que mientras no haya ninguna marcada la frase de cada día es la de siempre) y (3) el autor de la frase de hoy para enseñarlo.
// Nada de aquí se cobra ni mueve dinero. Las horas van en UTC con «Z».
// ---------------------------------------------------------------------------
const factory = require('./endPhrasesFactory');
const { todayOf } = require('./endDatesDb');

const KINDS = ['frase', 'poema', 'poesia', 'refran', 'proverbio'];
const LEGALS = ['public', 'quote', 'permission', 'review', 'sgn'];
const SEEN = ['public', 'quote', 'permission', 'sgn']; // lo que puede ver la gente (jamás «review»)
const STATUSES = ['draft', 'published'];
const LANGS = ['es', 'en'];
const { THEMES, THEME_NAMES } = factory; // las categorías son las mismas que las de la frase del día
const OCCASIONS = ['birthday', 'christmas', 'newyear', 'wedding', 'graduation', 'deadday', 'mothers', 'fathers', 'anniversary'];
const EPOCHS = ['ancient', 'medieval', 'goldenage', 'enlightenment', 'romanticism', 'modernism', 'xx', 'contemporary'];
const LENGTHS = ['line', 'short', 'long'];
const FACETS = ['author', 'theme', 'kind', 'epoch', 'country', 'occasion'];
const N = (es, en) => ({ es, en });
const NAMES = {
    kinds: { frase: N('Frase', 'Quote'), poema: N('Poema', 'Poem'), poesia: N('Poesía', 'Poetry'), refran: N('Refrán', 'Saying'), proverbio: N('Proverbio', 'Proverb') },
    legals: { public: N('Dominio público', 'Public domain'), quote: N('Cita breve con fuente', 'Short quote with source'), permission: N('Con permiso del titular', 'With permission'), review: N('Por revisar', 'To review'), sgn: N('Propia de SGN', 'By SGN') },
    themes: THEME_NAMES,
    occasions: {
        birthday: N('Cumpleaños', 'Birthday'), christmas: N('Navidad', 'Christmas'), newyear: N('Año Nuevo', 'New Year'), wedding: N('Boda', 'Wedding'), graduation: N('Graduación', 'Graduation'), deadday: N('Día de Muertos', 'Day of the Dead'),
        mothers: N('Día de las Madres', 'Mother’s Day'), fathers: N('Día del Padre', 'Father’s Day'), anniversary: N('Aniversario', 'Anniversary'),
    },
    epochs: {
        ancient: N('Antigua', 'Ancient'), medieval: N('Medieval', 'Medieval'), goldenage: N('Siglo de Oro', 'Golden Age'), enlightenment: N('Ilustración', 'Enlightenment'), romanticism: N('Romanticismo', 'Romanticism'),
        modernism: N('Modernismo', 'Modernism'), xx: N('Siglo XX', '20th century'), contemporary: N('Actual', 'Contemporary'),
    },
    lengths: { line: N('Una línea', 'One line'), short: N('Corto', 'Short'), long: N('Poema completo', 'Full poem') },
};
const LIMITS = {
    text: 4000, lines: 80, quote: 300, quoteLines: 3, name: 80, note: 60, work: 120, source: 200, permission: 160, bio: 400, country: 40, entries: 50000, authors: 5000, tags: 6, import: 300,
    search: 60, bulk: 500, page: 40, saves: 500, daily: 140, authorsInForm: 2000, adminRows: 300,
};
const IMPORT_HEAD = ['kind', 'lang', 'text', 'author', 'born', 'died', 'authorCountry', 'work', 'workYear', 'source', 'themes', 'occasions', 'epoch', 'country', 'legal'];
const SGN_AUTHOR = 'SGN';
const POPULAR = { es: 'Tradición popular', en: 'Popular tradition' };

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
// Un texto nunca lleva enlaces, correos ni números largos (tarjetas, cuentas, teléfonos)
const looksLink = (text) => /https?:\/\/|www\.|\S+@\S+\.\S+/i.test(text);
const looksBad = (text) => /\d(?:[\s.\-]?\d){7,}/.test(text) || looksLink(text);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');
const fold = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// loose: la fuente, la obra y el permiso pueden llevar fechas, ISBN o números de edición («Titular, 2026-01-01»), pero nunca enlaces ni correos
const one = (raw, max, loose) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string' && typeof raw !== 'number') return null;
    const s = oneLine(String(raw));
    return chars(s) > max || (loose ? looksLink(s) : looksBad(s)) ? null : s;
};
// Varios renglones (un poema): se conservan los saltos y UNA línea en blanco entre estrofas
const multi = (raw, max, maxLines) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const lines = raw.replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, ' ').replace(/[ \t]+/g, ' ').trim());
    const out = [];
    for (const l of lines) { if (l === '' && (out.length === 0 || out[out.length - 1] === '')) continue; out.push(l); }
    while (out.length && out[out.length - 1] === '') out.pop();
    const s = out.join('\n');
    return chars(s) > max || out.filter(Boolean).length > maxLines || looksBad(s) ? null : s;
};
const keys = (raw, allowed, max) => {
    if (raw == null) return [];
    if (!Array.isArray(raw) || raw.length > max * 2) return null;
    const out = [];
    for (const k of raw) { if (typeof k !== 'string' || !allowed.includes(k)) return null; if (!out.includes(k)) out.push(k); }
    return out.length > max ? null : out;
};
const year = (raw, maxYear = new Date().getUTCFullYear()) => {
    if (raw == null || raw === '') return 0;
    const n = Number(raw);
    return Number.isInteger(n) && n >= -3000 && n <= maxYear ? n : null;
};
const lineCount = (text) => String(text).split('\n').filter((l) => l.trim()).length;
const SEEN_SQL = SEEN.map((s) => `'${s}'`).join(',');

module.exports = function createEndFrasesDb(db, deps = {}) {
    const phrases = deps.phrases || null;
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_fr_authors (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            name        TEXT NOT NULL,
            name_fold   TEXT NOT NULL DEFAULT '',
            born        INTEGER NOT NULL DEFAULT 0,
            died        INTEGER NOT NULL DEFAULT 0,
            country     TEXT NOT NULL DEFAULT '',
            epoch       TEXT NOT NULL DEFAULT '',
            bio_es      TEXT NOT NULL DEFAULT '',
            bio_en      TEXT NOT NULL DEFAULT '',
            is_system   INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            updated_at  TEXT NOT NULL,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_umbral_fr_authors_fold ON umbral_fr_authors (name_fold);
        CREATE TABLE IF NOT EXISTS umbral_fr_entries (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            kind         TEXT NOT NULL DEFAULT 'frase',
            lang         TEXT NOT NULL DEFAULT 'es',
            text         TEXT NOT NULL,
            text_en      TEXT NOT NULL DEFAULT '',
            first_line   TEXT NOT NULL DEFAULT '',
            lines        INTEGER NOT NULL DEFAULT 1,
            author_id    INTEGER NOT NULL DEFAULT 0,
            author_note  TEXT NOT NULL DEFAULT '',
            work         TEXT NOT NULL DEFAULT '',
            work_year    INTEGER NOT NULL DEFAULT 0,
            source       TEXT NOT NULL DEFAULT '',
            legal        TEXT NOT NULL DEFAULT 'review',
            permission   TEXT NOT NULL DEFAULT '',
            epoch        TEXT NOT NULL DEFAULT '',
            country      TEXT NOT NULL DEFAULT '',
            in_daily     INTEGER NOT NULL DEFAULT 0,
            status       TEXT NOT NULL DEFAULT 'draft',
            legacy_key   TEXT NOT NULL DEFAULT '',
            search_fold  TEXT NOT NULL DEFAULT '',
            text_fold    TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL,
            created_by   TEXT NOT NULL DEFAULT '',
            updated_at   TEXT NOT NULL,
            updated_by   TEXT NOT NULL DEFAULT '',
            published_at TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_fr_entries ON umbral_fr_entries (status, legal, kind);
        CREATE INDEX IF NOT EXISTS idx_umbral_fr_entries_author ON umbral_fr_entries (author_id, status);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_umbral_fr_entries_legacy ON umbral_fr_entries (legacy_key) WHERE legacy_key <> '';
        CREATE TABLE IF NOT EXISTS umbral_fr_tags (
            entry_id INTEGER NOT NULL REFERENCES umbral_fr_entries(id) ON DELETE CASCADE,
            facet    TEXT NOT NULL,
            value    TEXT NOT NULL,
            PRIMARY KEY (entry_id, facet, value)
        );
        CREATE INDEX IF NOT EXISTS idx_umbral_fr_tags ON umbral_fr_tags (facet, value);
        CREATE TABLE IF NOT EXISTS ec_frase_saves (
            person_id INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            entry_id  INTEGER NOT NULL REFERENCES umbral_fr_entries(id) ON DELETE CASCADE,
            at        TEXT NOT NULL,
            PRIMARY KEY (person_id, entry_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_frase_saves ON ec_frase_saves (entry_id);
    `);

    // ---------------- autores ----------------
    const authorRow = (r) => (r ? {
        id: r.id, name: r.name, born: r.born, died: r.died, country: r.country, epoch: r.epoch, bio: { es: r.bio_es, en: r.bio_en }, isSystem: !!r.is_system,
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by,
    } : null);
    const getAuthor = (id) => authorRow(db.prepare('SELECT * FROM umbral_fr_authors WHERE id = ?').get(id));
    const authorByFold = (name) => authorRow(db.prepare('SELECT * FROM umbral_fr_authors WHERE name_fold = ?').get(fold(name)));
    const authorCount = () => db.prepare('SELECT COUNT(*) AS n FROM umbral_fr_authors').get().n;

    function readAuthor(body) {
        const b = obj(body);
        const name = one(b.name, LIMITS.name);
        if (name === null || !name) return { error: 'A_NAME' };
        const born = year(b.born); const died = year(b.died);
        if (born === null || died === null) return { error: 'A_YEARS' };
        if (born && died && died < born) return { error: 'A_YEARS' };
        const country = one(b.country, LIMITS.country);
        if (country === null) return { error: 'A_COUNTRY' };
        const epoch = b.epoch == null || b.epoch === '' ? '' : b.epoch;
        if (epoch !== '' && !EPOCHS.includes(epoch)) return { error: 'A_EPOCH' };
        const bio = obj(b.bio);
        const bioEs = multi(bio.es, LIMITS.bio, 4); const bioEn = multi(bio.en, LIMITS.bio, 4);
        if (bioEs === null || bioEn === null) return { error: 'A_BIO' };
        return { value: { name, born, died, country, epoch, bio: { es: bioEs, en: bioEn } } };
    }
    function createAuthor(v, by, extra = {}) {
        if (authorCount() >= LIMITS.authors) return { error: 'A_LIMIT' };
        if (authorByFold(v.name)) return { error: 'A_EXISTS' };
        const now = isoNow();
        const info = db.prepare(`INSERT INTO umbral_fr_authors (name, name_fold, born, died, country, epoch, bio_es, bio_en, is_system, created_at, created_by, updated_at, updated_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(v.name, fold(v.name), v.born, v.died, v.country, v.epoch, v.bio.es, v.bio.en, extra.system ? 1 : 0, now, by || '', now, by || '');
        return { author: getAuthor(info.lastInsertRowid) };
    }
    function updateAuthor(id, v, by) {
        const before = getAuthor(id);
        if (!before) return { error: 'A_NOT_FOUND' };
        if (before.isSystem) return { error: 'A_SYSTEM' };
        const other = authorByFold(v.name);
        if (other && other.id !== id) return { error: 'A_EXISTS' };
        db.transaction(() => {
            db.prepare('UPDATE umbral_fr_authors SET name = ?, name_fold = ?, born = ?, died = ?, country = ?, epoch = ?, bio_es = ?, bio_en = ?, updated_at = ?, updated_by = ? WHERE id = ?')
                .run(v.name, fold(v.name), v.born, v.died, v.country, v.epoch, v.bio.es, v.bio.en, isoNow(), by || '', id);
            for (const r of db.prepare('SELECT id FROM umbral_fr_entries WHERE author_id = ?').all(id)) refold(r.id);
        })();
        return { author: getAuthor(id), before };
    }
    function removeAuthor(id) {
        const a = getAuthor(id);
        if (!a) return { error: 'A_NOT_FOUND' };
        if (a.isSystem) return { error: 'A_SYSTEM' };
        if (db.prepare('SELECT COUNT(*) AS n FROM umbral_fr_entries WHERE author_id = ?').get(id).n > 0) return { error: 'A_USED' };
        db.prepare('DELETE FROM umbral_fr_authors WHERE id = ?').run(id);
        return { author: a };
    }
    function authorsAdmin() {
        const n = new Map(db.prepare('SELECT author_id, COUNT(*) AS n, SUM(CASE WHEN status = \'published\' THEN 1 ELSE 0 END) AS p FROM umbral_fr_entries GROUP BY author_id').all().map((r) => [r.author_id, r]));
        return db.prepare('SELECT * FROM umbral_fr_authors ORDER BY name_fold').all().map(authorRow).map((a) => ({ ...a, entries: (n.get(a.id) || {}).n || 0, published: (n.get(a.id) || {}).p || 0 }));
    }

    // ---------------- textos ----------------
    const rowOf = (r) => {
        if (!r) return null;
        const a = r.author_id ? getAuthor(r.author_id) : null;
        const tags = db.prepare('SELECT facet, value FROM umbral_fr_tags WHERE entry_id = ?').all(r.id);
        return {
            id: r.id, kind: r.kind, lang: r.lang, text: r.text, textEn: r.text_en, lines: r.lines, authorId: r.author_id, authorNote: r.author_note, authorName: a ? a.name : '',
            work: r.work, workYear: r.work_year, source: r.source, legal: r.legal, permission: r.permission, epoch: r.epoch, country: r.country, inDaily: !!r.in_daily, status: r.status, legacy: !!r.legacy_key,
            themes: tags.filter((t) => t.facet === 'theme').map((t) => t.value), occasions: tags.filter((t) => t.facet === 'occasion').map((t) => t.value),
            createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by, publishedAt: r.published_at,
        };
    };
    const getRow = (id) => rowOf(db.prepare('SELECT * FROM umbral_fr_entries WHERE id = ?').get(id));
    const entryCount = () => db.prepare('SELECT COUNT(*) AS n FROM umbral_fr_entries').get().n;

    function refold(id) { // el texto de búsqueda (sin acentos) de un texto: lo que dice, su autor y su obra
        const r = db.prepare('SELECT e.text, e.text_en, e.work, e.author_note, a.name AS author FROM umbral_fr_entries e LEFT JOIN umbral_fr_authors a ON a.id = e.author_id WHERE e.id = ?').get(id);
        if (!r) return;
        db.prepare('UPDATE umbral_fr_entries SET search_fold = ?, text_fold = ? WHERE id = ?').run(fold(`${r.text} ${r.text_en} ${r.author || r.author_note} ${r.work}`).slice(0, 6000), fold(r.text).slice(0, 400), id);
    }
    function setTags(id, themes, occasions) {
        db.prepare('DELETE FROM umbral_fr_tags WHERE entry_id = ?').run(id);
        const ins = db.prepare('INSERT OR IGNORE INTO umbral_fr_tags (entry_id, facet, value) VALUES (?, ?, ?)');
        for (const t of themes) ins.run(id, 'theme', t);
        for (const o of occasions) ins.run(id, 'occasion', o);
    }

    // Lo que llega de la pantalla de la Web → { value } o { error }
    function readInput(body) {
        const b = obj(body);
        if (typeof b.kind !== 'string' || !KINDS.includes(b.kind)) return { error: 'KIND' };
        const lang = b.lang == null || b.lang === '' ? 'es' : b.lang;
        if (!LANGS.includes(lang)) return { error: 'LANG' };
        const text = multi(b.text, LIMITS.text, LIMITS.lines);
        if (text === null || !text) return { error: 'TEXT' };
        const textEn = multi(b.textEn, LIMITS.text, LIMITS.lines);
        if (textEn === null) return { error: 'TEXT_EN' };
        let authorId = 0;
        if (b.authorId != null && b.authorId !== '' && b.authorId !== 0) {
            authorId = Number(b.authorId);
            if (!Number.isInteger(authorId) || authorId < 1 || !getAuthor(authorId)) return { error: 'AUTHOR' };
        }
        const authorNote = one(b.authorNote, LIMITS.note);
        if (authorNote === null) return { error: 'NOTE' };
        const work = one(b.work, LIMITS.work, true); const source = one(b.source, LIMITS.source, true); const permission = one(b.permission, LIMITS.permission, true);
        if (work === null) return { error: 'WORK' };
        if (source === null) return { error: 'SOURCE' };
        if (permission === null) return { error: 'PERMISSION' };
        const workYear = year(b.workYear);
        if (workYear === null) return { error: 'WORK_YEAR' };
        const legal = b.legal == null || b.legal === '' ? 'review' : b.legal;
        if (typeof legal !== 'string' || !LEGALS.includes(legal)) return { error: 'LEGAL' };
        const epoch = b.epoch == null || b.epoch === '' ? '' : b.epoch;
        if (epoch !== '' && !EPOCHS.includes(epoch)) return { error: 'EPOCH' };
        const country = one(b.country, LIMITS.country);
        if (country === null) return { error: 'COUNTRY' };
        const themes = keys(b.themes, THEMES, LIMITS.tags); const occasions = keys(b.occasions, OCCASIONS, LIMITS.tags);
        if (themes === null) return { error: 'THEMES' };
        if (occasions === null) return { error: 'OCCASIONS' };
        return { value: { kind: b.kind, lang, text, textEn, authorId, authorNote, work, workYear, source, legal, permission, epoch, country, themes, occasions, inDaily: b.inDaily === true } };
    }
    // Lo que se exige PARA PUBLICAR (un borrador puede estar incompleto). El servidor lo revisa siempre, aunque la pantalla ya lo avise.
    function publishCheck(v) {
        if (v.legal === 'review') return 'REVIEW';
        const a = v.authorId ? getAuthor(v.authorId) : null;
        const lines = lineCount(v.text);
        if (v.legal === 'public') {
            if (!v.source) return 'SOURCE_REQ';
            if (a) { if (!a.died) return 'PD_UNKNOWN'; if (new Date().getUTCFullYear() - a.died < 100) return 'PD_RULE'; } else if (!v.authorNote) return 'AUTHOR_REQ';
        }
        if (v.legal === 'quote') {
            if (!v.source) return 'SOURCE_REQ';
            if (!a && !v.authorNote) return 'AUTHOR_REQ';
            if (chars(v.text) > LIMITS.quote || lines > LIMITS.quoteLines) return 'QUOTE_LONG';
        }
        if (v.legal === 'permission') { if (!v.permission) return 'PERMISSION_REQ'; if (!v.source) return 'SOURCE_REQ'; }
        if (v.inDaily && (chars(v.text) > LIMITS.daily || lines > 1)) return 'DAILY_LONG';
        return '';
    }
    function write(id, v, by, status, extra = {}) {
        const now = isoNow();
        const first = v.text.split('\n').find((l) => l.trim()) || '';
        const cols = [v.kind, v.lang, v.text, v.textEn, first.slice(0, 80), lineCount(v.text), v.authorId, v.authorNote, v.work, v.workYear, v.source, v.legal, v.permission, v.epoch, v.country, v.inDaily ? 1 : 0, status];
        if (!id) {
            const info = db.prepare(`INSERT INTO umbral_fr_entries (kind, lang, text, text_en, first_line, lines, author_id, author_note, work, work_year, source, legal, permission, epoch, country, in_daily, status,
                legacy_key, created_at, created_by, updated_at, updated_by, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
                .run(...cols, extra.legacyKey || '', now, by || '', now, by || '', status === 'published' ? now : '');
            id = Number(info.lastInsertRowid);
        } else {
            db.prepare(`UPDATE umbral_fr_entries SET kind = ?, lang = ?, text = ?, text_en = ?, first_line = ?, lines = ?, author_id = ?, author_note = ?, work = ?, work_year = ?, source = ?, legal = ?, permission = ?, epoch = ?,
                country = ?, in_daily = ?, status = ?, updated_at = ?, updated_by = ?, published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?`)
                .run(...cols, now, by || '', status, now, id);
        }
        setTags(id, v.themes, v.occasions); refold(id);
        return id;
    }
    function create(v, by, status) {
        if (entryCount() >= LIMITS.entries) return { error: 'LIMIT' };
        if (status === 'published') { const bad = publishCheck(v); if (bad) return { error: bad }; }
        const id = db.transaction(() => write(0, v, by, status))();
        return { row: getRow(id) };
    }
    function update(id, v, by, status) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if (before.legacy) return { error: 'LEGACY' };
        const next = status || before.status;
        if (next === 'published') { const bad = publishCheck(v); if (bad) return { error: bad }; }
        db.transaction(() => write(id, v, by, next))();
        return { row: getRow(id), before };
    }
    function setStatus(id, status, by) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if (before.legacy) return { error: 'LEGACY' };
        if (!STATUSES.includes(status) || before.status === status) return { error: 'STATUS' };
        if (status === 'published') {
            const bad = publishCheck({ ...before, authorId: before.authorId, inDaily: before.inDaily, permission: before.permission });
            if (bad) return { error: bad };
        }
        db.prepare("UPDATE umbral_fr_entries SET status = ?, updated_at = ?, updated_by = ?, published_at = CASE WHEN ? = 'published' AND published_at = '' THEN ? ELSE published_at END WHERE id = ?")
            .run(status, isoNow(), by || '', status, isoNow(), id);
        return { row: getRow(id), before };
    }
    // «Publicar los borradores que cumplen»: recorre los borradores del filtro (nunca los «Por revisar» ni los de fábrica) y publica solo los que cumplen TODO lo que se exige para su estado legal; el resto se queda borrador y se cuenta por motivo.
    function publishDrafts(f, by) {
        const w = ["e.status = 'draft'", "e.legal <> 'review'", "e.legacy_key = ''"]; const args = [];
        if (f.legal && LEGALS.includes(f.legal) && f.legal !== 'review') { w.push('e.legal = ?'); args.push(f.legal); }
        if (f.kind && KINDS.includes(f.kind)) { w.push('e.kind = ?'); args.push(f.kind); }
        const q = fold(f.q || '').slice(0, LIMITS.search);
        if (q) for (const word of q.split(' ').slice(0, 4)) { w.push('e.search_fold LIKE ?'); args.push(`%${word}%`); }
        const ids = db.prepare(`SELECT e.id FROM umbral_fr_entries e WHERE ${w.join(' AND ')} ORDER BY e.id LIMIT ?`).all(...args, LIMITS.bulk).map((r) => r.id);
        const skipped = {}; let published = 0;
        for (const id of ids) {
            const done = setStatus(id, 'published', by);
            if (done.error) skipped[done.error] = (skipped[done.error] || 0) + 1; else published += 1;
        }
        return { published, skipped, looked: ids.length, more: ids.length >= LIMITS.bulk };
    }
    function remove(id) {
        const row = getRow(id);
        if (!row) return { error: 'NOT_FOUND' };
        if (row.legacy) return { error: 'LEGACY' };
        db.prepare('DELETE FROM umbral_fr_entries WHERE id = ?').run(id);
        return { row };
    }

    // ---------------- importar de Excel (solo BORRADORES «Por revisar») ----------------
    // Cada renglón: [tipo, idioma, texto, autor, nacimiento, fallecimiento, país del autor, obra, año de la obra, fuente, temas, ocasiones, época, país, estado legal]. La primera fila (los títulos) se reconoce por su nombre.
    // TODO lo importado entra como BORRADOR y nunca se publica solo; sin «Estado legal» entra «Por revisar» (con él, SGN afirma de qué estado es, y aun así hay que PUBLICARLO y el servidor revisa las reglas de ese estado).
    const HEAD_WORDS = {
        kind: ['tipo', 'type', 'kind'], lang: ['idioma', 'language', 'lang'], text: ['texto', 'text'], author: ['autor', 'author'], born: ['nacimiento', 'nacimiento ano', 'ano de nacimiento', 'born', 'born year', 'year of birth', 'birth year'], died: ['fallecimiento', 'fallecimiento ano', 'ano de fallecimiento', 'died', 'died year', 'year of death', 'death year'],
        authorCountry: ['pais del autor', 'author country'], work: ['obra', 'work'], workYear: ['ano de la obra', 'work year', 'year of the work'], source: ['fuente', 'source'], themes: ['temas', 'themes'], occasions: ['ocasiones', 'occasions'],
        epoch: ['epoca', 'epoch'], country: ['pais', 'country'], legal: ['estado legal', 'legal', 'legal status'],
    };
    const lookup = (group, text) => { // el nombre (es o en) o la llave → la llave
        const f = fold(text); if (!f) return '';
        for (const k of Object.keys(NAMES[group])) if (k === f || fold(NAMES[group][k].es) === f || fold(NAMES[group][k].en) === f) return k;
        return null;
    };
    const splitList = (cell) => String(cell == null ? '' : cell).split(/\r?\n|;|\||,/).map((x) => x.trim()).filter(Boolean);
    function mapColumns(header) {
        const idx = {};
        header.forEach((h, i) => { const f = fold(h); for (const k of Object.keys(HEAD_WORDS)) if (idx[k] === undefined && HEAD_WORDS[k].includes(f)) idx[k] = i; });
        return idx;
    }
    function importRows(rows, by) {
        if (!Array.isArray(rows) || rows.length > LIMITS.import + 1) return { error: 'IMPORT_SIZE' };
        const body = rows.filter((r) => Array.isArray(r) && r.some((c) => String(c == null ? '' : c).trim() !== ''));
        if (!body.length) return { error: 'IMPORT_EMPTY' };
        let idx = null; let first = 0;
        const head = mapColumns(body[0].map((c) => String(c == null ? '' : c)));
        if (head.text !== undefined) { idx = head; first = 1; } else { idx = {}; IMPORT_HEAD.forEach((k, i) => { idx[k] = i; }); }
        if (idx.text === undefined) return { error: 'IMPORT_HEADER' };
        const cell = (r, k) => (idx[k] === undefined ? '' : r[idx[k]]);
        const created = []; const errors = []; const duplicates = []; let authorsCreated = 0;
        db.transaction(() => {
            for (let i = first; i < body.length; i += 1) {
                const r = body[i]; const n = rows.indexOf(r) + 1; // el número de renglón del archivo (con los títulos)
                const fail = (code) => errors.push({ row: n, code });
                if (entryCount() + created.length >= LIMITS.entries) { fail('LIMIT'); continue; }
                const kind = lookup('kinds', cell(r, 'kind')) || (String(cell(r, 'kind')).trim() === '' ? 'frase' : null);
                if (kind === null) { fail('KIND'); continue; }
                const lang = fold(cell(r, 'lang')) === '' ? 'es' : ({ es: 'es', espanol: 'es', spanish: 'es', en: 'en', ingles: 'en', english: 'en' })[fold(cell(r, 'lang'))];
                if (!lang) { fail('LANG'); continue; }
                const text = multi(String(cell(r, 'text') == null ? '' : cell(r, 'text')), LIMITS.text, LIMITS.lines);
                if (text === null || !text) { fail('TEXT'); continue; }
                const themes = []; let badTheme = false;
                for (const t of splitList(cell(r, 'themes'))) { const k = lookup('themes', t); if (!k) { badTheme = true; break; } if (!themes.includes(k)) themes.push(k); }
                if (badTheme || themes.length > LIMITS.tags) { fail('THEMES'); continue; }
                const occasions = []; let badOcc = false;
                for (const t of splitList(cell(r, 'occasions'))) { const k = lookup('occasions', t); if (!k) { badOcc = true; break; } if (!occasions.includes(k)) occasions.push(k); }
                if (badOcc || occasions.length > LIMITS.tags) { fail('OCCASIONS'); continue; }
                const epochRaw = String(cell(r, 'epoch') == null ? '' : cell(r, 'epoch')); const epoch = epochRaw.trim() === '' ? '' : lookup('epochs', epochRaw);
                if (epoch === null) { fail('EPOCH'); continue; }
                const country = one(cell(r, 'country'), LIMITS.country); const work = one(cell(r, 'work'), LIMITS.work, true); const source = one(cell(r, 'source'), LIMITS.source, true);
                if (country === null || work === null || source === null) { fail('FIELD'); continue; }
                const workYear = year(cell(r, 'workYear'));
                if (workYear === null) { fail('WORK_YEAR'); continue; }
                const legalRaw = String(cell(r, 'legal') == null ? '' : cell(r, 'legal')); const legal = legalRaw.trim() === '' ? 'review' : lookup('legals', legalRaw);
                if (legal === null) { fail('LEGAL'); continue; }
                let authorId = 0; let authorNote = '';
                const authorName = one(cell(r, 'author'), LIMITS.name);
                if (authorName === null) { fail('AUTHOR'); continue; }
                if (authorName) {
                    let a = authorByFold(authorName);
                    if (!a) {
                        const born = year(cell(r, 'born')); const died = year(cell(r, 'died')); const ac = one(cell(r, 'authorCountry'), LIMITS.country);
                        if (born === null || died === null || ac === null || (born && died && died < born)) { fail('A_YEARS'); continue; }
                        const made = createAuthor({ name: authorName, born, died, country: ac, epoch: '', bio: { es: '', en: '' } }, by);
                        if (made.error) { fail(made.error); continue; }
                        a = made.author; authorsCreated += 1;
                    }
                    authorId = a.id;
                } else authorNote = '';
                const dup = db.prepare('SELECT id FROM umbral_fr_entries WHERE author_id = ? AND text_fold = ? LIMIT 1').get(authorId, fold(text).slice(0, 400));
                if (dup) { duplicates.push({ row: n, id: dup.id }); continue; }
                const value = { kind, lang, text, textEn: '', authorId, authorNote, work, workYear, source, legal, permission: '', epoch, country, themes, occasions, inDaily: false };
                created.push(getRow(write(0, value, by, 'draft', {})));
            }
        })();
        return { created, errors, duplicates, authorsCreated };
    }

    // ---------------- lo que ve la persona ----------------
    const savedSet = (personId) => new Set(db.prepare('SELECT entry_id FROM ec_frase_saves WHERE person_id = ?').all(personId).map((r) => r.entry_id));
    const effEpoch = 'COALESCE(NULLIF(e.epoch, \'\'), a.epoch)';
    const effCountry = 'COALESCE(NULLIF(e.country, \'\'), a.country)';
    const BASE = `FROM umbral_fr_entries e LEFT JOIN umbral_fr_authors a ON a.id = e.author_id WHERE e.status = 'published' AND e.legal IN (${SEEN_SQL})`;
    const preview = (text) => { const t = text.split('\n').filter((l) => l.trim()).slice(0, 3).join('\n'); return chars(t) > 220 ? `${Array.from(t).slice(0, 217).join('')}…` : t; };
    const itemOf = (r, lang, saved) => ({
        id: r.id, kind: r.kind, lang: r.lang, preview: preview(lang === 'en' && r.text_en ? r.text_en : r.text), lines: r.lines, author: r.author_id && !r.author_system ? { id: r.author_id, name: r.author_name } : null, authorNote: r.author_id ? '' : r.author_note,
        work: r.work, legal: r.legal, saved: saved.has(r.id),
    });
    const SELECT = 'SELECT e.*, a.name AS author_name, a.is_system AS author_system';
    function whereOf(f) { // los filtros combinables → { sql, args }
        const w = []; const args = [];
        if (f.author > 0) { w.push('e.author_id = ?'); args.push(f.author); }
        if (f.kind && KINDS.includes(f.kind)) { w.push('e.kind = ?'); args.push(f.kind); }
        if (f.epoch && EPOCHS.includes(f.epoch)) { w.push(`${effEpoch} = ?`); args.push(f.epoch); }
        if (f.country) { w.push(`${effCountry} = ?`); args.push(f.country); }
        if (f.theme && THEMES.includes(f.theme)) { w.push('EXISTS (SELECT 1 FROM umbral_fr_tags t WHERE t.entry_id = e.id AND t.facet = \'theme\' AND t.value = ?)'); args.push(f.theme); }
        if (f.occasion && OCCASIONS.includes(f.occasion)) { w.push('EXISTS (SELECT 1 FROM umbral_fr_tags t WHERE t.entry_id = e.id AND t.facet = \'occasion\' AND t.value = ?)'); args.push(f.occasion); }
        if (f.len === 'line') w.push('e.lines <= 1'); else if (f.len === 'short') w.push('e.lines > 1 AND e.lines <= 4'); else if (f.len === 'long') w.push('e.lines > 4');
        const q = fold(f.q || '').slice(0, LIMITS.search);
        if (q) for (const word of q.split(' ').slice(0, 4)) { w.push('e.search_fold LIKE ?'); args.push(`%${word}%`); }
        return { sql: w.length ? ` AND ${w.join(' AND ')}` : '', args };
    }
    function listFor(personId, lang, f = {}) {
        const l = langOf(lang); const saved = savedSet(personId);
        const { sql, args } = whereOf(f);
        const scope = f.scope === 'saved' ? ' AND e.id IN (SELECT entry_id FROM ec_frase_saves WHERE person_id = ?)' : '';
        const sargs = f.scope === 'saved' ? [personId] : [];
        const total = db.prepare(`SELECT COUNT(*) AS n ${BASE}${sql}${scope}`).get(...args, ...sargs).n;
        const limit = Math.min(Math.max(1, Number(f.limit) || LIMITS.page), LIMITS.page);
        const offset = Math.max(0, Math.min(Number(f.offset) || 0, 100000));
        const order = f.scope === 'saved' ? '(SELECT at FROM ec_frase_saves s WHERE s.person_id = ' + Number(personId) + ' AND s.entry_id = e.id) DESC' : 'e.first_line COLLATE NOCASE, e.id';
        const items = db.prepare(`${SELECT} ${BASE}${sql}${scope} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args, ...sargs, limit, offset).map((r) => itemOf(r, l, saved));
        return { items, total, offset, limit };
    }
    function detailFor(personId, id, lang) {
        const l = langOf(lang);
        const r = db.prepare(`${SELECT} ${BASE} AND e.id = ?`).get(id);
        if (!r) return null;
        const a = r.author_id ? getAuthor(r.author_id) : null;
        const tags = db.prepare('SELECT facet, value FROM umbral_fr_tags WHERE entry_id = ?').all(id);
        const text = l === 'en' && r.text_en ? r.text_en : r.text;
        const epoch = r.epoch || (a ? a.epoch : ''); const country = r.country || (a ? a.country : '');
        return {
            id: r.id, kind: r.kind, lang: r.lang, text, lines: r.lines, author: a && !a.isSystem ? { id: a.id, name: a.name, born: a.born, died: a.died, country: a.country } : null, authorNote: a ? '' : r.author_note,
            work: r.work, workYear: r.work_year, source: r.source, legal: r.legal, epoch, country,
            themes: tags.filter((t) => t.facet === 'theme').map((t) => ({ key: t.value, name: (NAMES.themes[t.value] || {})[l] || t.value })),
            occasions: tags.filter((t) => t.facet === 'occasion').map((t) => ({ key: t.value, name: (NAMES.occasions[t.value] || {})[l] || t.value })),
            epochName: epoch && NAMES.epochs[epoch] ? NAMES.epochs[epoch][l] : '',
            saved: !!db.prepare('SELECT 1 FROM ec_frase_saves WHERE person_id = ? AND entry_id = ?').get(personId, id),
        };
    }
    // Las seis puertas con su conteo (cuántas opciones hay) y, por puerta, la lista con cuántos textos tiene cada opción
    function facetList(facet, lang) {
        const l = langOf(lang); let rows = [];
        if (facet === 'author') {
            rows = db.prepare(`SELECT a.id, a.name, a.born, a.died, a.country, a.epoch, a.is_system, COUNT(*) AS n ${BASE} AND e.author_id > 0 AND a.is_system = 0 GROUP BY a.id ORDER BY a.name_fold`).all()
                .map((r) => ({ key: String(r.id), id: r.id, name: r.name, born: r.born, died: r.died, country: r.country, epoch: r.epoch, count: r.n }));
        } else if (facet === 'kind') {
            rows = db.prepare(`SELECT e.kind AS k, COUNT(*) AS n ${BASE} GROUP BY e.kind`).all().filter((r) => NAMES.kinds[r.k]).map((r) => ({ key: r.k, name: NAMES.kinds[r.k][l], count: r.n }))
                .sort((x, y) => KINDS.indexOf(x.key) - KINDS.indexOf(y.key));
        } else if (facet === 'epoch') {
            rows = db.prepare(`SELECT ${effEpoch} AS k, COUNT(*) AS n ${BASE} GROUP BY k`).all().filter((r) => NAMES.epochs[r.k]).map((r) => ({ key: r.k, name: NAMES.epochs[r.k][l], count: r.n }))
                .sort((x, y) => EPOCHS.indexOf(x.key) - EPOCHS.indexOf(y.key));
        } else if (facet === 'country') {
            rows = db.prepare(`SELECT ${effCountry} AS k, COUNT(*) AS n ${BASE} GROUP BY k`).all().filter((r) => r.k).map((r) => ({ key: r.k, name: r.k, count: r.n })).sort((x, y) => fold(x.name).localeCompare(fold(y.name)));
        } else if (facet === 'theme' || facet === 'occasion') {
            const names = facet === 'theme' ? NAMES.themes : NAMES.occasions; const order = facet === 'theme' ? THEMES : OCCASIONS;
            rows = db.prepare(`SELECT t.value AS k, COUNT(*) AS n ${BASE} AND t.facet = ? GROUP BY t.value`.replace('FROM umbral_fr_entries e', 'FROM umbral_fr_tags t JOIN umbral_fr_entries e ON e.id = t.entry_id')).all(facet)
                .filter((r) => names[r.k]).map((r) => ({ key: r.k, name: names[r.k][l], count: r.n })).sort((x, y) => order.indexOf(x.key) - order.indexOf(y.key));
        }
        return rows;
    }
    function homeFor(personId, clientDate, lang, nowMs = Date.now()) {
        const l = langOf(lang);
        const doors = {}; for (const f of FACETS) doors[f] = f === 'author' ? db.prepare(`SELECT COUNT(DISTINCT e.author_id) AS n ${BASE} AND e.author_id > 0 AND a.is_system = 0`).get().n : facetList(f, l).length;
        const total = db.prepare(`SELECT COUNT(*) AS n ${BASE}`).get().n;
        const saved = db.prepare('SELECT COUNT(*) AS n FROM ec_frase_saves WHERE person_id = ?').get(personId).n;
        const today = phrases ? phrases.todayFor(clientDate, l, nowMs) : { today: todayOf(clientDate, nowMs), phrase: null, previous: [] };
        // Si la frase de hoy ya vive en el catálogo (las de fábrica y las que SGN marcó «Entra a la frase del día»), se dice cuál es para poder guardarla; si no, no se puede guardar
        let phrase = today.phrase;
        if (phrase) {
            const pid = String(phrase.id);
            const m = /^c(\d{1,12})$/.exec(pid);
            const row = m ? { id: Number(m[1]) } : db.prepare('SELECT id FROM umbral_fr_entries WHERE legacy_key = ?').get(pid);
            const entryId = row && publishedId(row.id) ? row.id : 0;
            phrase = { ...phrase, entryId, saved: entryId ? !!db.prepare('SELECT 1 FROM ec_frase_saves WHERE person_id = ? AND entry_id = ?').get(personId, entryId) : false };
        }
        return { today: today.today, phrase, doors, total, saved };
    }
    function authorFor(id, lang) {
        const l = langOf(lang);
        const a = getAuthor(id);
        if (!a || a.isSystem) return null;
        const counts = db.prepare(`SELECT e.kind AS k, COUNT(*) AS n ${BASE} AND e.author_id = ? GROUP BY e.kind`).all(id);
        const total = counts.reduce((s, r) => s + r.n, 0);
        if (!total) return null;
        return { id: a.id, name: a.name, born: a.born, died: a.died, country: a.country, epoch: a.epoch, bio: l === 'en' && a.bio.en ? a.bio.en : a.bio.es, total, kinds: counts.filter((r) => NAMES.kinds[r.k]).map((r) => ({ key: r.k, name: NAMES.kinds[r.k][l], count: r.n })).sort((x, y) => KINDS.indexOf(x.key) - KINDS.indexOf(y.key)) };
    }
    const publishedId = (id) => !!db.prepare(`SELECT 1 ${BASE} AND e.id = ?`).get(id);
    function setSaved(personId, id, on) {
        if (!publishedId(id)) return { error: 'NOT_FOUND' };
        if (on) {
            const has = db.prepare('SELECT 1 FROM ec_frase_saves WHERE person_id = ? AND entry_id = ?').get(personId, id);
            if (!has && db.prepare('SELECT COUNT(*) AS n FROM ec_frase_saves WHERE person_id = ?').get(personId).n >= LIMITS.saves) return { error: 'LIMIT' };
            db.prepare('INSERT OR IGNORE INTO ec_frase_saves (person_id, entry_id, at) VALUES (?, ?, ?)').run(personId, id, isoNow());
        } else db.prepare('DELETE FROM ec_frase_saves WHERE person_id = ? AND entry_id = ?').run(personId, id);
        return { saved: !!on };
    }
    const dataCounts = (personId) => { const n = db.prepare('SELECT COUNT(*) AS n FROM ec_frase_saves WHERE person_id = ?').get(personId).n; return { saved: n, total: n }; };
    function exportAll(personId) {
        return db.prepare('SELECT s.at, e.text, e.text_en, e.author_note, a.name AS author FROM ec_frase_saves s JOIN umbral_fr_entries e ON e.id = s.entry_id LEFT JOIN umbral_fr_authors a ON a.id = e.author_id WHERE s.person_id = ? ORDER BY s.at DESC').all(personId)
            .map((r) => ({ at: r.at, text: { es: r.text, en: r.text_en || r.text }, author: r.author || r.author_note }));
    }
    function eraseAll(personId) { const before = dataCounts(personId); db.prepare('DELETE FROM ec_frase_saves WHERE person_id = ?').run(personId); return before; }

    // ---------------- la frase del día (lo que este módulo le presta a endPhrasesDb.js) ----------------
    const sgnAuthorId = () => { const r = db.prepare('SELECT id FROM umbral_fr_authors WHERE is_system = 1').get(); return r ? r.id : 0; };
    function dailyRows() { // las entradas del catálogo que entran a la rotación (al FINAL de la de siempre)
        return db.prepare(`SELECT e.id, e.text, e.text_en, e.author_id, a.name AS author_name, a.is_system AS author_system, (SELECT t.value FROM umbral_fr_tags t WHERE t.entry_id = e.id AND t.facet = 'theme' ORDER BY t.rowid LIMIT 1) AS theme ${BASE} AND e.in_daily = 1 AND e.lang = 'es' AND e.legacy_key = '' AND e.lines <= 1 ORDER BY e.id`).all()
            .filter((r) => chars(r.text) <= LIMITS.daily)
            .map((r) => ({ id: `c${r.id}`, catalog: true, entryId: r.id, level: 'platform', target: '', mode: 'daily', startDate: '', endDate: '', status: 'published', theme: r.theme || '', texts: { es: r.text, en: r.text_en && chars(r.text_en) <= LIMITS.daily ? r.text_en : '' } }));
    }
    function metaOf(entryId) { // el autor que se enseña junto a la frase del día ('' = ninguno, como en las propias de SGN)
        const r = db.prepare(`SELECT e.author_note, a.name AS author_name, a.is_system AS author_system FROM umbral_fr_entries e LEFT JOIN umbral_fr_authors a ON a.id = e.author_id WHERE e.id = ? AND e.status = 'published' AND e.legal IN (${SEEN_SQL})`).get(entryId);
        if (!r) return null;
        return { author: r.author_system ? '' : r.author_name || r.author_note || '' };
    }
    // Las frases de fábrica del «Frase del día» viven aquí como «Propia de SGN» (una sola fuente para explorarlas); su encendido y apagado se sigue manejando en «Frase del día» (umbral_phrase_off)
    function syncLegacy() {
        let sgn = sgnAuthorId();
        if (!sgn) { const made = createAuthor({ name: SGN_AUTHOR, born: 0, died: 0, country: '', epoch: '', bio: { es: 'Frases propias de SGN.', en: 'Phrases written by SGN.' } }, 'SGN', { system: true }); sgn = made.author ? made.author.id : (authorByFold(SGN_AUTHOR) || {}).id || 0; }
        let off = new Set();
        try { off = new Set(db.prepare('SELECT key FROM umbral_phrase_off').all().map((r) => r.key)); } catch { off = new Set(); }
        const now = isoNow();
        db.transaction(() => {
            for (const p of factory.FACTORY) {
                const have = db.prepare('SELECT id, text, text_en, status FROM umbral_fr_entries WHERE legacy_key = ?').get(p.key);
                const status = off.has(p.key) ? 'draft' : 'published';
                if (!have) {
                    const info = db.prepare(`INSERT INTO umbral_fr_entries (kind, lang, text, text_en, first_line, lines, author_id, author_note, work, work_year, source, legal, permission, epoch, country, in_daily, status, legacy_key,
                        created_at, created_by, updated_at, updated_by, published_at) VALUES ('frase', 'es', ?, ?, ?, 1, ?, '', '', 0, '', 'sgn', '', '', '', 0, ?, ?, ?, 'SGN', ?, 'SGN', ?)`)
                        .run(p.es, p.en, p.es.slice(0, 80), sgn, status, p.key, now, now, status === 'published' ? now : '');
                    refold(Number(info.lastInsertRowid));
                } else if (have.text !== p.es || have.text_en !== p.en || have.status !== status) {
                    db.prepare('UPDATE umbral_fr_entries SET text = ?, text_en = ?, first_line = ?, status = ?, updated_at = ? WHERE id = ?').run(p.es, p.en, p.es.slice(0, 80), status, now, have.id);
                    refold(have.id);
                }
                // su categoría (las frases de fábrica no se editan en el catálogo: la manda endPhrasesFactory.js)
                const entry = db.prepare('SELECT id FROM umbral_fr_entries WHERE legacy_key = ?').get(p.key);
                const tagged = entry ? db.prepare("SELECT value FROM umbral_fr_tags WHERE entry_id = ? AND facet = 'theme'").all(entry.id).map((r) => r.value) : null;
                if (tagged && (tagged.length !== 1 || tagged[0] !== p.theme)) {
                    db.prepare("DELETE FROM umbral_fr_tags WHERE entry_id = ? AND facet = 'theme'").run(entry.id);
                    db.prepare("INSERT OR IGNORE INTO umbral_fr_tags (entry_id, facet, value) VALUES (?, 'theme', ?)").run(entry.id, p.theme);
                }
            }
        })();
    }

    // ---------------- la pantalla de la Web ----------------
    function adminList(f = {}) {
        const w = []; const args = [];
        if (f.legal && LEGALS.includes(f.legal)) { w.push('e.legal = ?'); args.push(f.legal); }
        if (f.status && STATUSES.includes(f.status)) { w.push('e.status = ?'); args.push(f.status); }
        if (f.kind && KINDS.includes(f.kind)) { w.push('e.kind = ?'); args.push(f.kind); }
        const q = fold(f.q || '').slice(0, LIMITS.search);
        if (q) for (const word of q.split(' ').slice(0, 4)) { w.push('e.search_fold LIKE ?'); args.push(`%${word}%`); }
        const where = w.length ? `WHERE ${w.join(' AND ')}` : '';
        const offset = Math.max(0, Math.min(Number(f.offset) || 0, 1000000));
        const matching = db.prepare(`SELECT COUNT(*) AS n FROM umbral_fr_entries e ${where}`).get(...args).n;
        const rows = db.prepare(`SELECT e.*, a.name AS author_name FROM umbral_fr_entries e LEFT JOIN umbral_fr_authors a ON a.id = e.author_id ${where} ORDER BY e.id DESC LIMIT ? OFFSET ?`).all(...args, LIMITS.adminRows, offset);
        const tags = new Map();
        if (rows.length) {
            const marks = rows.map(() => '?').join(',');
            for (const t of db.prepare(`SELECT entry_id, value FROM umbral_fr_tags WHERE facet = 'theme' AND entry_id IN (${marks})`).all(...rows.map((r) => r.id))) { if (!tags.has(t.entry_id)) tags.set(t.entry_id, []); tags.get(t.entry_id).push(t.value); }
        }
        const out = rows.map((r) => ({
            id: r.id, kind: r.kind, lang: r.lang, text: chars(r.text) > 140 ? `${Array.from(r.text).slice(0, 137).join('')}…` : r.text, authorId: r.author_id, author: r.author_name || r.author_note || '', themes: tags.get(r.id) || [],
            legal: r.legal, status: r.status, inDaily: !!r.in_daily, legacy: !!r.legacy_key, createdAt: r.created_at, updatedAt: r.updated_at, updatedBy: r.updated_by,
        }));
        const c = db.prepare(`SELECT COUNT(*) AS total, SUM(status = 'published') AS published, SUM(legal = 'review') AS review, SUM(status = 'draft') AS drafts, SUM(in_daily = 1 AND status = 'published') AS daily FROM umbral_fr_entries`).get();
        const authors = authorsAdmin();
        const counts = { total: c.total || 0, published: c.published || 0, review: c.review || 0, drafts: c.drafts || 0, daily: c.daily || 0, authors: authors.length, matching, shown: out.length, offset };
        return { rows: out, counts, authors: authors.slice(0, LIMITS.authorsInForm).map((a) => ({ id: a.id, name: a.name, born: a.born, died: a.died, system: a.isSystem })), authorsTruncated: authors.length > LIMITS.authorsInForm, catalog: catalog(), limits: { ...LIMITS } };
    }
    const catalog = () => ({ kinds: KINDS, legals: LEGALS, themes: THEMES, occasions: OCCASIONS, epochs: EPOCHS, langs: LANGS, names: NAMES, popular: POPULAR });

    // Al arrancar: las frases de fábrica entran al catálogo y la rotación aprende a leer las del catálogo
    try { syncLegacy(); } catch (err) { console.error('[frases] no se pudieron pasar las frases de fábrica al catálogo (se reintenta en el próximo arranque):', err && err.message); }
    if (phrases && phrases.setCatalog) phrases.setCatalog({ dailyRows, metaOf, syncLegacy });

    return {
        readAuthor, createAuthor, updateAuthor, removeAuthor, getAuthor, authorsAdmin,
        readInput, publishCheck, create, update, setStatus, publishDrafts, remove, get: getRow, importRows, adminList, catalog,
        homeFor, listFor, detailFor, facetList, authorFor, setSaved, dataCounts, exportAll, eraseAll,
        dailyRows, syncLegacy, metaOf,
        limits: LIMITS, NAMES, KINDS, LEGALS, SEEN, STATUSES, THEMES, OCCASIONS, EPOCHS, LANGS, LENGTHS, FACETS, IMPORT_HEAD, POPULAR, SERVICE_NAME: { es: 'Frases', en: 'Phrases' },
    };
};
module.exports.limits = LIMITS;
module.exports.NAMES = NAMES;
module.exports.KINDS = KINDS;
module.exports.LEGALS = LEGALS;
module.exports.THEMES = THEMES;
module.exports.OCCASIONS = OCCASIONS;
module.exports.EPOCHS = EPOCHS;
module.exports.IMPORT_HEAD = IMPORT_HEAD;
