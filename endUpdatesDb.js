'use strict';
// ---------------------------------------------------------------------------
// ACTUALIZACIONES DEL SISTEMA (Daniel, 2026-12-20; maqueta «Perfil único y Actualizaciones», sección 2): la bitácora de cada cambio que se pone en producción: CUÁNDO se autorizó, QUÉ cambió y PARA QUÉ sirve.
// El equipo de SGN la lleva en la Web (Configuración SaaS › Plataforma › «Actualizaciones del sistema»); las personas de la App 2 leen una versión corta en Cuenta › «Actualizaciones».
//
//   system_updates   una actualización: título, qué cambió y beneficios (español obligatorio, inglés opcional), dónde se nota (Web / App 1 / App 2), su estado y su autorización.
//     status 'pending'   Por autorizar: solo SGN la ve.
//     status 'live'      En producción: ya está en el sistema; si SGN marcó «las personas de la App 2», ellas la leen en Cuenta › Actualizaciones.
//     status 'reverted'  Revertido: se quitó del sistema; queda escrita (las entradas NO se borran).
//
// REGLAS:
//   · Es una BITÁCORA INTERNA, no una firma electrónica ni un documento legal: «Autorizó» es texto libre (por omisión «Dirección») y las fechas las anota quien llena la entrada. Se guardan en UTC y cada pantalla las muestra en la hora del aparato.
//   · Quién la ve (lo decide quien autoriza: al ponerla en producción y después con las casillas del detalle): SGN siempre. Las personas de la App 2 SOLO si la entrada está «En producción» y SGN marcó «visible_users». La casilla «administradores de clientes» (visible_clients) guarda la decisión; todavía no hay una pantalla para esos
//     administradores que la lea (la hoja «Próximas Actualizaciones» del menú de TI de cada negocio aún es un marcador sin pantalla).
//   · Es configuración de SGN, no de una persona ni de un negocio: el Reinicio del Sistema la conserva.
//   · Texto plano (nunca HTML): cada pantalla lo escapa al pintarlo. Límites de largo en cada campo; sin números largos (tarjetas ni cuentas): aquí no se piden ni se muestran datos de pago.
//   · SIEMBRA (idempotente, por seed_key): las tres actualizaciones reales del 2026-12-20. Las horas son las de la maqueta que Daniel aprobó (hora de la Ciudad de México = UTC−6); SGN las puede corregir en la pantalla.
// ---------------------------------------------------------------------------
const TITLE_MAX = 90;
const WHAT_MAX = 600;
const BENEFIT_MAX = 160;
const BENEFITS_MAX = 6;
const NAME_MAX = 60;
const ROWS_MAX = 500;
const PUBLIC_MAX = 50;
const SCOPES = ['web', 'app1', 'app2'];
const STATUSES = ['pending', 'live', 'reverted'];
const DEFAULT_AUTHORIZER = 'Dirección';
const FUTURE_SLACK_MS = 10 * 60 * 1000; // una hora un poco adelantada del aparato no se rechaza

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
// Un texto corto de una línea: '' si viene vacío, null si no es válido (no es texto, es muy largo o lleva un número largo)
const clean = (raw, max) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = oneLine(raw);
    return chars(s) > max || looksLikeLongNumber(s) ? null : s;
};
// Una lista de beneficios: acepta un arreglo de textos o un texto con un beneficio por renglón; devuelve el arreglo limpio o null si algo no es válido
const cleanLines = (raw) => {
    if (raw == null || raw === '') return [];
    const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/\r?\n/) : null;
    if (!list) return null;
    const out = [];
    for (const item of list) {
        if (typeof item !== 'string') return null;
        const line = clean(item, BENEFIT_MAX);
        if (line === null) return null;
        if (line) out.push(line);
    }
    return out.length > BENEFITS_MAX ? null : out;
};
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Un instante en UTC («AAAA-MM-DDTHH:MM:SSZ»): '' si viene vacío, null si no es una fecha válida
const readInstant = (raw) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string' || raw.length > 40) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(raw)) return null;
    const ms = Date.parse(raw);
    if (Number.isNaN(ms)) return null;
    const year = new Date(ms).getUTCFullYear();
    return year < 2020 || year > 2100 ? null : isoNow(ms);
};
const langOf = (lang) => (lang === 'en' ? 'en' : 'es');
const splitLines = (text) => (text ? String(text).split('\n').filter(Boolean) : []);
const scopesOf = (csv) => SCOPES.filter((s) => String(csv || '').split(',').includes(s));

// Las tres actualizaciones reales del 2026-12-20 (hora de Ciudad de México = UTC−6; ver el encabezado). Van del más viejo al más nuevo: con la misma hora de autorización, la lista pone arriba la que se sembró después
const SEEDS = [
    {
        key: 'almanac-list-2026-12-20', authorizedAt: '2026-12-21T03:40:00Z', liveAt: '2026-12-21T03:45:00Z', scopes: ['app2'],
        title: { es: 'Pestaña «Lista» en el Calendario', en: 'A “List” tab in Calendar' },
        what: {
            es: 'Dentro del Calendario, una de las pestañas pasó a llamarse Lista.',
            en: 'Inside Calendar, one of the tabs is now called List.',
        },
        benefits: {
            es: ['Se entiende de un vistazo que ahí ves tus eventos en lista.'],
            en: ['You can tell at a glance that your events are shown as a list.'],
        },
    },
    {
        key: 'greeting-by-hour-2026-12-20', authorizedAt: '2026-12-21T05:15:00Z', liveAt: '2026-12-21T05:18:00Z', scopes: ['app2'],
        title: { es: 'Saludo según la hora', en: 'Greeting by the hour' },
        what: {
            es: 'Puedes pedir que la app te salude con «Buenos días», «Buenas tardes» o «Buenas noches», y la fecha pasó junto a «Lo que viene».',
            en: 'You can ask the app to greet you with “Good morning”, “Good afternoon” or “Good evening”, and the date now sits next to “What is next”.',
        },
        benefits: {
            es: ['Inicio se ve más limpio y el saludo se lee completo.'],
            en: ['Home looks cleaner and the greeting is read in full.'],
        },
    },
    {
        key: 'names-2026-12-20', authorizedAt: '2026-12-21T05:15:00Z', liveAt: '2026-12-21T05:18:00Z', scopes: ['web', 'app2'],
        title: { es: 'Los servicios conservan sus nombres de siempre', en: 'The services keep their usual names' },
        what: {
            es: 'Se probaron otros nombres para los nueve servicios de la App 2 y se regresaron a los de siempre: Finanzas personales, Facturas, Plan Equipo, Notas, Calendario, Préstamos, Inversiones, Conecta y GPS.',
            en: 'Other names were tried for the nine services in App 2 and then put back to the usual ones: Personal finances, Invoices, Team plan, Notes, Calendar, Loans, Investments, Connect and GPS.',
        },
        benefits: {
            es: ['Cada servicio se sigue reconociendo por el nombre de siempre.'],
            en: ['Each service is still recognised by its usual name.'],
        },
    },
];

module.exports = function createEndUpdatesDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS system_updates (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            seed_key        TEXT NOT NULL DEFAULT '',
            status          TEXT NOT NULL DEFAULT 'pending',
            title_es        TEXT NOT NULL,
            title_en        TEXT NOT NULL DEFAULT '',
            what_es         TEXT NOT NULL DEFAULT '',
            what_en         TEXT NOT NULL DEFAULT '',
            benefits_es     TEXT NOT NULL DEFAULT '',
            benefits_en     TEXT NOT NULL DEFAULT '',
            scopes          TEXT NOT NULL DEFAULT '',
            authorized_by   TEXT NOT NULL DEFAULT '',
            authorized_at   TEXT NOT NULL DEFAULT '',
            live_at         TEXT NOT NULL DEFAULT '',
            reverted_at     TEXT NOT NULL DEFAULT '',
            visible_users   INTEGER NOT NULL DEFAULT 0,
            visible_clients INTEGER NOT NULL DEFAULT 0,
            created_at      TEXT NOT NULL,
            created_by      TEXT NOT NULL DEFAULT '',
            updated_at      TEXT NOT NULL,
            updated_by      TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_system_updates_state ON system_updates (status, live_at);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_system_updates_seed ON system_updates (seed_key) WHERE seed_key <> '';
    `);

    const rowOf = (r) => (r ? {
        id: r.id, status: r.status,
        titles: { es: r.title_es, en: r.title_en },
        what: { es: r.what_es, en: r.what_en },
        benefits: { es: splitLines(r.benefits_es), en: splitLines(r.benefits_en) },
        scopes: scopesOf(r.scopes),
        authorizedBy: r.authorized_by, authorizedAt: r.authorized_at, liveAt: r.live_at, revertedAt: r.reverted_at,
        visibleUsers: !!r.visible_users, visibleClients: !!r.visible_clients,
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by,
    } : null);
    const getRow = (id) => rowOf(db.prepare('SELECT * FROM system_updates WHERE id = ?').get(id));
    const countRows = () => db.prepare('SELECT COUNT(*) AS n FROM system_updates').get().n;

    // Lo que SGN manda al crear o editar: valida cada campo y devuelve { value } o { error: CÓDIGO }
    function readInput(body) {
        const b = obj(body);
        const titles = obj(b.titles); const what = obj(b.what); const benefits = obj(b.benefits);
        const titleEs = clean(titles.es, TITLE_MAX);
        const titleEn = clean(titles.en, TITLE_MAX);
        if (!titleEs) return { error: 'TITLE' };
        if (titleEn === null) return { error: 'TITLE_EN' };
        const whatEs = clean(what.es, WHAT_MAX);
        const whatEn = clean(what.en, WHAT_MAX);
        if (!whatEs) return { error: 'WHAT' };
        if (whatEn === null) return { error: 'WHAT_EN' };
        const benEs = cleanLines(benefits.es);
        const benEn = cleanLines(benefits.en);
        if (benEs === null) return { error: 'BENEFITS' };
        if (benEn === null) return { error: 'BENEFITS_EN' };
        const scopesIn = Array.isArray(b.scopes) ? b.scopes : null;
        if (!scopesIn || scopesIn.some((s) => !SCOPES.includes(s))) return { error: 'SCOPES' };
        const scopes = SCOPES.filter((s) => scopesIn.includes(s));
        if (!scopes.length) return { error: 'SCOPES' };
        const by = b.authorizedBy === undefined ? undefined : clean(b.authorizedBy, NAME_MAX);
        if (by === null) return { error: 'BY' };
        const authorizedAt = b.authorizedAt === undefined ? undefined : readInstant(b.authorizedAt);
        const liveAt = b.liveAt === undefined ? undefined : readInstant(b.liveAt);
        if (authorizedAt === null || liveAt === null) return { error: 'DATE' };
        return {
            value: {
                titles: { es: titleEs, en: titleEn }, what: { es: whatEs, en: whatEn }, benefits: { es: benEs, en: benEn }, scopes,
                authorizedBy: by, authorizedAt, liveAt,
            },
        };
    }
    // Las fechas de autorización no van al futuro y «en producción» no puede ser antes de «autorizada»
    function checkDates(authorizedAt, liveAt, now) {
        const limit = now + FUTURE_SLACK_MS;
        if (authorizedAt && Date.parse(authorizedAt) > limit) return 'FUTURE';
        if (liveAt && Date.parse(liveAt) > limit) return 'FUTURE';
        if (authorizedAt && liveAt && Date.parse(liveAt) < Date.parse(authorizedAt)) return 'ORDER';
        return '';
    }

    function create(value, by, now = Date.now()) {
        if (countRows() >= ROWS_MAX) return { error: 'LIMIT' };
        const at = isoNow(now);
        const info = db.prepare(`INSERT INTO system_updates (status, title_es, title_en, what_es, what_en, benefits_es, benefits_en, scopes, created_at, created_by, updated_at, updated_by)
            VALUES ('pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(value.titles.es, value.titles.en, value.what.es, value.what.en, value.benefits.es.join('\n'), value.benefits.en.join('\n'), value.scopes.join(','), at, by, at, by);
        return { row: getRow(Number(info.lastInsertRowid)) };
    }
    // Cambia los textos, el «dónde» y quién la ve; la autorización (quién, cuándo, en producción) solo se corrige cuando ya no está «Por autorizar»
    function update(id, value, by, now = Date.now()) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const authorizedBy = before.status === 'pending' || value.authorizedBy === undefined ? before.authorizedBy : value.authorizedBy;
        const authorizedAt = before.status === 'pending' || value.authorizedAt === undefined ? before.authorizedAt : value.authorizedAt;
        const liveAt = before.status === 'pending' || value.liveAt === undefined ? before.liveAt : value.liveAt;
        if (before.status !== 'pending') {
            if (!authorizedAt) return { error: 'DATE' };
            if (before.status === 'live' && !liveAt) return { error: 'DATE' };
            const bad = checkDates(authorizedAt, liveAt, now);
            if (bad) return { error: bad };
        }
        if (before.status === 'live' && !value.benefits.es.length) return { error: 'NEED_BENEFITS' };
        db.prepare(`UPDATE system_updates SET title_es = ?, title_en = ?, what_es = ?, what_en = ?, benefits_es = ?, benefits_en = ?, scopes = ?, authorized_by = ?, authorized_at = ?, live_at = ?,
            updated_at = ?, updated_by = ? WHERE id = ?`)
            .run(value.titles.es, value.titles.en, value.what.es, value.what.en, value.benefits.es.join('\n'), value.benefits.en.join('\n'), value.scopes.join(','), authorizedBy, authorizedAt, liveAt,
                isoNow(now), by, id);
        return { before, row: getRow(id) };
    }
    // Quién la ve (las personas de la App 2 y, más adelante, los administradores de los clientes): lo decide quien autoriza; las dos casillas son opcionales y cada una debe ser sí o no
    function setVisibility(id, extra, by, now = Date.now()) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const e = obj(extra);
        if ((e.visibleUsers !== undefined && typeof e.visibleUsers !== 'boolean') || (e.visibleClients !== undefined && typeof e.visibleClients !== 'boolean')) return { error: 'SCOPES' };
        if (e.visibleUsers === undefined && e.visibleClients === undefined) return { error: 'SCOPES' };
        const users = e.visibleUsers === undefined ? before.visibleUsers : e.visibleUsers;
        const clients = e.visibleClients === undefined ? before.visibleClients : e.visibleClients;
        db.prepare('UPDATE system_updates SET visible_users = ?, visible_clients = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(users ? 1 : 0, clients ? 1 : 0, isoNow(now), by, id);
        return { before, row: getRow(id) };
    }
    // Los pasos del estado: pending → live («En producción», con quién y cuándo se autorizó) · live → reverted · reverted → live (se vuelve a poner)
    function setStatus(id, status, extra, by, now = Date.now()) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if (!STATUSES.includes(status) || status === 'pending') return { error: 'STATUS' };
        const e = obj(extra);
        if (status === 'live') {
            if (before.status === 'live') return { error: 'STATUS' };
            if (!before.benefits.es.length) return { error: 'NEED_BENEFITS' };
            const nameIn = e.authorizedBy === undefined ? undefined : clean(e.authorizedBy, NAME_MAX);
            const authIn = e.authorizedAt === undefined ? undefined : readInstant(e.authorizedAt);
            const liveIn = e.liveAt === undefined ? undefined : readInstant(e.liveAt);
            if (nameIn === null) return { error: 'BY' };
            if (authIn === null || liveIn === null) return { error: 'DATE' };
            const authorizedBy = nameIn || before.authorizedBy || DEFAULT_AUTHORIZER;
            const authorizedAt = authIn || before.authorizedAt || isoNow(now);
            const liveAt = liveIn || isoNow(now);
            const bad = checkDates(authorizedAt, liveAt, now);
            if (bad) return { error: bad };
            if ((e.visibleUsers !== undefined && typeof e.visibleUsers !== 'boolean') || (e.visibleClients !== undefined && typeof e.visibleClients !== 'boolean')) return { error: 'SCOPES' };
            const users = e.visibleUsers === undefined ? before.visibleUsers : e.visibleUsers;
            const clients = e.visibleClients === undefined ? before.visibleClients : e.visibleClients;
            db.prepare("UPDATE system_updates SET status = 'live', authorized_by = ?, authorized_at = ?, live_at = ?, reverted_at = '', visible_users = ?, visible_clients = ?, updated_at = ?, updated_by = ? WHERE id = ?")
                .run(authorizedBy, authorizedAt, liveAt, users ? 1 : 0, clients ? 1 : 0, isoNow(now), by, id);
        } else {
            if (before.status !== 'live') return { error: 'STATUS' };
            db.prepare("UPDATE system_updates SET status = 'reverted', reverted_at = ?, updated_at = ?, updated_by = ? WHERE id = ?").run(isoNow(now), isoNow(now), by, id);
        }
        return { before, row: getRow(id) };
    }

    // La lista de SGN: primero lo que ya se autorizó (lo más reciente arriba) y al final lo que está «Por autorizar»
    function adminList() {
        const rows = db.prepare("SELECT * FROM system_updates ORDER BY (authorized_at = '') ASC, authorized_at DESC, id DESC").all().map(rowOf);
        const counts = {
            total: rows.length,
            pending: rows.filter((r) => r.status === 'pending').length,
            live: rows.filter((r) => r.status === 'live').length,
            reverted: rows.filter((r) => r.status === 'reverted').length,
            users: rows.filter((r) => r.status === 'live' && r.visibleUsers).length,
        };
        return { rows, counts, limits: { titleMax: TITLE_MAX, whatMax: WHAT_MAX, benefitMax: BENEFIT_MAX, benefitsMax: BENEFITS_MAX, nameMax: NAME_MAX, rowsMax: ROWS_MAX }, defaultAuthorizer: DEFAULT_AUTHORIZER };
    }
    // Lo que lee la PERSONA de la App 2: solo lo «En producción» que SGN marcó para ellas, la más nueva primero, en el idioma de la pantalla (el inglés vacío cae al español)
    function publicList(lang) {
        const l = langOf(lang);
        const pick = (pair) => (l === 'en' && pair.en ? pair.en : pair.es);
        const rows = db.prepare("SELECT * FROM system_updates WHERE status = 'live' AND visible_users = 1 ORDER BY live_at DESC, id DESC LIMIT ?").all(PUBLIC_MAX).map(rowOf);
        const updates = rows.map((r) => ({
            id: r.id, at: r.liveAt || r.authorizedAt, title: pick(r.titles), what: pick(r.what),
            benefits: l === 'en' && r.benefits.en.length ? r.benefits.en : r.benefits.es,
        }));
        return { updates, latest: updates.length ? updates[0].at : '' };
    }

    // La siembra: INSERT OR IGNORE por seed_key; si SGN corrigió una entrada sembrada, no se vuelve a pisar
    function seed() {
        const now = isoNow();
        const ins = db.prepare(`INSERT OR IGNORE INTO system_updates (seed_key, status, title_es, title_en, what_es, what_en, benefits_es, benefits_en, scopes, authorized_by, authorized_at, live_at, visible_users, visible_clients, created_at, created_by, updated_at, updated_by)
            VALUES (?, 'live', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?, ?)`);
        db.transaction(() => {
            for (const s of SEEDS) {
                ins.run(s.key, s.title.es, s.title.en, s.what.es, s.what.en, s.benefits.es.join('\n'), s.benefits.en.join('\n'), s.scopes.join(','), DEFAULT_AUTHORIZER, s.authorizedAt, s.liveAt, now, 'sistema', now, 'sistema');
            }
        })();
    }
    seed();

    return { readInput, create, update, setStatus, setVisibility, get: getRow, adminList, publicList, constants: { SCOPES, STATUSES, DEFAULT_AUTHORIZER }, SEEDS };
};
module.exports.SCOPES = SCOPES;
module.exports.STATUSES = STATUSES;
