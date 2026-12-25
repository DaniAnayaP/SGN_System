'use strict';
// ---------------------------------------------------------------------------
// «PRÓXIMAMENTE» con fichas y pantalla «Qué es» en Umbral (App 2) (Daniel, 2026-12-22: «Esto de próximamente me gustaría que apareciera el logo en pequeño y al dar clic te mande a qué es, beneficios, etc.»).
// Dos tablas:
//   umbral_soon_texts       lo que SGN escribe de cada servicio que AÚN NO abre: «Qué es» (una línea), hasta 3 beneficios, «Cuándo» (texto libre; vacío = solo «Próximamente») en español e inglés, y si su ficha se muestra en el
//                           Inicio. Es configuración de SGN (no de una persona): el Reinicio del Sistema la conserva. Siempre texto plano (nunca HTML): cada pantalla lo pinta como texto. Una fila por servicio.
//   ec_person_soon_notify   «Avísame cuando esté»: UNA fila por persona y servicio (person_id + service). Se borra con la cuenta (ON DELETE CASCADE), con «Borrar mis datos» de Mi perfil y con el Reinicio del Sistema.
// Reglas:
//   · Qué servicios salen como «Próximamente» NO se decide aquí: es lo que ya dice endUmbralServicesDb.accessFor (estado not_ready o closed), el mismo criterio de la tarjeta «Próximamente» de Servicios.
//   · Un texto «[POR DEFINIR …]» (el marcador que deja SGN mientras Daniel no decide) cuenta como VACÍO: NUNCA se le enseña a la persona. La pantalla de SGN lo marca «Falta escribir».
//   · «Avísame»: cuando el servicio PASA a abierto, la campana avisa UNA vez (y el aviso al teléfono, solo si ella ya lo tiene prendido para «Novedades»). El aviso solo dice cuál servicio ya abrió: nada de datos ni montos.
//     La petición se borra sola 14 días después del aviso. SIEMBRA (idempotente por seed_key): una fila ya editada por SGN no se vuelve a tocar.
// ---------------------------------------------------------------------------
const { SERVICES } = require('./endUmbralServicesDb');

const WHAT_MAX = 200;
const BENEFIT_MAX = 160;
const BENEFITS_MAX = 3;
const WHEN_MAX = 80;
const SOON_STATES = ['not_ready', 'closed']; // los mismos estados que la ficha «Próximamente» de Servicios (public/mi-umbral.js kindOf) y la línea del Inicio (mi-home.js)
const NOTICE_DAYS = 14;
// El nombre de cada servicio para el aviso al teléfono (la app pinta el suyo con su propio título)
const NAMES = {
    finance: ['Finanzas personales', 'Personal finances'], invoices: ['Facturas', 'Invoices'], connect: ['Conecta', 'Connect'], gps: ['GPS', 'GPS'], invest: ['Inversiones', 'Investments'], loans: ['Préstamos', 'Loans'],
    spaces: ['Plan Equipo', 'Team plan'], notes: ['Notas', 'Notes'], calendar: ['Calendario', 'Calendar'], tips: ['Consejos', 'Tips'], frases: ['Frases', 'Phrases'], training: ['Capacitación', 'Training'], checador: ['Checador', 'Time clock'], mercadito: ['Mercadito', 'Mercadito'], library: ['Mi biblioteca', 'My library'], storage: ['Espacio propio', 'Your own space'], analysis: ['Análisis', 'Analysis'],
};
// La siembra de fábrica: SOLO lo ya construido o ya diseñado (nada inventado). GPS espera a que Daniel diga qué hace: queda con el marcador y la pantalla de SGN lo marca «Falta escribir».
const SEEDS = [
    {
        seedKey: 'soon-connect-2026-12-22', service: 'connect',
        whatEs: 'Habla con las personas y los negocios de tu Umbral, desde la app.', whatEn: 'Talk with the people and businesses in your Umbral, from the app.',
        benefitsEs: ['Mensajes con tus negocios aliados', 'Mensajes con otras personas', 'Tus cuentas, préstamos e inversiones nunca van en un chat'],
        benefitsEn: ['Messages with your partner businesses', 'Messages with other people', 'Your accounts, loans and investments never go in a chat'],
        whenEs: '', whenEn: '',
    },
    {
        seedKey: 'soon-gps-2026-12-22', service: 'gps',
        whatEs: '[POR DEFINIR por Daniel: qué hace GPS]', whatEn: '[TO BE DEFINED by Daniel: what GPS does]', benefitsEs: [], benefitsEn: [], whenEs: '', whenEn: '',
    },
    {
        seedKey: 'soon-checador-2026-12-22', service: 'checador',
        whatEs: 'Marca tu entrada, tu descanso y tu salida desde el teléfono.', whatEn: 'Clock in, take your break and clock out from your phone.',
        benefitsEs: ['Checas entrada, descanso y salida', 'Tu tiempo extra a la vista', 'Grupos de equipo para quien lleva la asistencia de su gente'],
        benefitsEn: ['You clock in, take your break and clock out', 'Your overtime at a glance', 'Team groups for whoever keeps track of their people’s attendance'],
        whenEs: 'Al abrir tendrás tu mes de prueba.', whenEn: 'When it opens you get your trial month.',
    },
    {
        seedKey: 'soon-library-2026-12-24', service: 'library',
        whatEs: 'Tu biblioteca: aquí ves los reportes y archivos que te comparten y guardas los tuyos.', whatEn: 'Your library: see the reports and files shared with you and keep your own.',
        benefitsEs: ['Los reportes que te comparten, sin programas especiales', 'Tus archivos en un solo lugar'], benefitsEn: ['Reports shared with you, with no special software', 'Your files in one place'], whenEs: '', whenEn: '',
    },
    {
        seedKey: 'soon-analysis-2026-12-24', service: 'analysis',
        whatEs: 'Sube una hoja de Excel y ve sus cifras en un gráfico que puedes compartir.', whatEn: 'Upload an Excel sheet and see its figures in a chart you can share.',
        benefitsEs: ['Elige cómo agrupar y qué sumar', 'Compártelo con quien tú elijas'], benefitsEn: ['Choose how to group and what to add up', 'Share it with whoever you choose'], whenEs: '', whenEn: '',
    },
    {
        // Mercadito (2026-12-22): SOLO lo que dijo Daniel («subir lo que les sobra y venderlo o cambiarlo, comprar lo que les guste; solo los que contraten el servicio»). Sin fecha, sin precios, sin Conecta.
        seedKey: 'soon-mercadito-2026-12-22', service: 'mercadito',
        whatEs: 'Sube lo que ya no quieres, véndelo o cámbialo, y compra lo que te guste. Solo participa quien contrata el servicio. SGN nunca mueve tu dinero.',
        whatEn: 'Post what you no longer want, sell it or swap it, and buy what you like. Only people who sign up for the service take part. SGN never moves your money.',
        benefitsEs: ['Vendes o cambias lo que ya no quieres', 'Compras lo que te guste', 'Solo participan las personas que contratan el servicio'],
        benefitsEn: ['You sell or swap what you no longer want', 'You buy what you like', 'Only people who sign up for the service take part'],
        whenEs: '', whenEn: '',
    },
];

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
// «[POR DEFINIR …]» / «[TO BE DEFINED …]»: el marcador de lo que SGN aún no escribe. Cuenta como vacío para la persona.
const isMarker = (text) => /^\s*\[\s*(?:por\s+definir|por\s+confirmar|to\s+be\s+(?:defined|confirmed))/i.test(String(text || ''));
const forPerson = (text) => (isMarker(text) ? '' : String(text || ''));
// Un texto corto de una línea: '' si viene vacío, null si no es válido (no es texto, es muy largo o lleva un número largo)
const clean = (raw, max) => {
    if (raw == null || raw === '') return '';
    if (typeof raw !== 'string') return null;
    const s = oneLine(raw);
    return chars(s) > max || looksLikeLongNumber(s) ? null : s;
};
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Los beneficios: un arreglo de hasta 3 textos; los vacíos se quitan. null = no es válido
const cleanList = (raw) => {
    if (raw == null || raw === '') return [];
    if (!Array.isArray(raw) || raw.length > BENEFITS_MAX) return null;
    const out = [];
    for (const item of raw) {
        const s = clean(item, BENEFIT_MAX);
        if (s === null) return null;
        if (s) out.push(s);
    }
    return out;
};
const listOf = (json) => { try { const a = JSON.parse(json || '[]'); return Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, BENEFITS_MAX) : []; } catch { return []; } };

module.exports = function createEndSoonDb(db, { endPersons, endUmbral } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS umbral_soon_texts (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            service     TEXT NOT NULL UNIQUE,
            what_es     TEXT NOT NULL DEFAULT '',
            what_en     TEXT NOT NULL DEFAULT '',
            benefits_es TEXT NOT NULL DEFAULT '[]',
            benefits_en TEXT NOT NULL DEFAULT '[]',
            when_es     TEXT NOT NULL DEFAULT '',
            when_en     TEXT NOT NULL DEFAULT '',
            shown       INTEGER NOT NULL DEFAULT 1,
            seed_key    TEXT NOT NULL DEFAULT '',
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            updated_at  TEXT NOT NULL,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS ec_person_soon_notify (
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            service      TEXT NOT NULL,
            requested_at TEXT NOT NULL,
            notified_at  TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (person_id, service)
        );
    `);

    const rowOf = (r) => (r ? {
        id: r.id, service: r.service, whatEs: r.what_es, whatEn: r.what_en, benefitsEs: listOf(r.benefits_es), benefitsEn: listOf(r.benefits_en), whenEs: r.when_es, whenEn: r.when_en, shown: !!r.shown,
        // «Falta escribir»: sin «Qué es» (o con el marcador) en alguno de los dos idiomas
        missingEs: !oneLine(forPerson(r.what_es)), missingEn: !oneLine(forPerson(r.what_en)),
        createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by,
    } : null);
    const getRow = (service) => rowOf(db.prepare('SELECT * FROM umbral_soon_texts WHERE service = ?').get(String(service)));
    const allRows = () => db.prepare('SELECT * FROM umbral_soon_texts ORDER BY id').all().map(rowOf);

    // SIEMBRA: una vez por seed_key; si SGN ya borró/ocultó/editó esa fila no se vuelve a tocar (la fila existe por su servicio)
    function seed() {
        const at = isoNow();
        const stmt = db.prepare(`INSERT OR IGNORE INTO umbral_soon_texts (service, what_es, what_en, benefits_es, benefits_en, when_es, when_en, shown, seed_key, created_at, created_by, updated_at, updated_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'sistema', ?, 'sistema')`);
        for (const s of SEEDS) stmt.run(s.service, s.whatEs, s.whatEn, JSON.stringify(s.benefitsEs), JSON.stringify(s.benefitsEn), s.whenEs, s.whenEn, s.seedKey, at, at);
    }
    seed();

    // Lo que SGN manda al crear o editar: valida cada campo y devuelve { value } o { error: CÓDIGO }. En una edición, lo que no viene se queda como estaba (undefined)
    function readInput(body, { creating } = {}) {
        const b = obj(body);
        const value = {};
        if (creating) { if (typeof b.service !== 'string' || !SERVICES.includes(b.service)) return { error: 'SERVICE' }; value.service = b.service; }
        for (const [key, max, code] of [['whatEs', WHAT_MAX, 'WHAT'], ['whatEn', WHAT_MAX, 'WHAT'], ['whenEs', WHEN_MAX, 'WHEN'], ['whenEn', WHEN_MAX, 'WHEN']]) {
            if (b[key] === undefined) { if (creating) value[key] = ''; continue; }
            const s = clean(b[key], max);
            if (s === null) return { error: code };
            value[key] = s;
        }
        for (const key of ['benefitsEs', 'benefitsEn']) {
            if (b[key] === undefined) { if (creating) value[key] = []; continue; }
            const list = cleanList(b[key]);
            if (list === null) return { error: 'BENEFITS' };
            value[key] = list;
        }
        if (b.shown !== undefined) { if (typeof b.shown !== 'boolean') return { error: 'SHOWN' }; value.shown = b.shown; }
        return { value };
    }
    function create(value, by, now = Date.now()) {
        if (getRow(value.service)) return { error: 'EXISTS' };
        const at = isoNow(now);
        const info = db.prepare(`INSERT INTO umbral_soon_texts (service, what_es, what_en, benefits_es, benefits_en, when_es, when_en, shown, seed_key, created_at, created_by, updated_at, updated_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?)`).run(value.service, value.whatEs, value.whatEn, JSON.stringify(value.benefitsEs), JSON.stringify(value.benefitsEn), value.whenEs, value.whenEn, value.shown === false ? 0 : 1, at, by, at, by);
        return { row: rowOf(db.prepare('SELECT * FROM umbral_soon_texts WHERE id = ?').get(Number(info.lastInsertRowid))) };
    }
    function update(service, value, by, now = Date.now()) {
        const before = getRow(service);
        if (!before) return { error: 'NOT_FOUND' };
        const next = { ...before, ...Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) };
        db.prepare(`UPDATE umbral_soon_texts SET what_es = ?, what_en = ?, benefits_es = ?, benefits_en = ?, when_es = ?, when_en = ?, shown = ?, updated_at = ?, updated_by = ? WHERE service = ?`)
            .run(next.whatEs, next.whatEn, JSON.stringify(next.benefitsEs), JSON.stringify(next.benefitsEn), next.whenEs, next.whenEn, next.shown ? 1 : 0, isoNow(now), by, service);
        return { before, row: getRow(service) };
    }
    // Lo de la pantalla de SGN: todas las filas y los servicios que aún no tienen la suya
    function adminList() {
        const rows = allRows();
        const have = new Set(rows.map((r) => r.service));
        return { rows, available: SERVICES.filter((s) => !have.has(s)), limits: { whatMax: WHAT_MAX, benefitMax: BENEFIT_MAX, benefitsMax: BENEFITS_MAX, whenMax: WHEN_MAX } };
    }

    // ---- lo que ve la persona ----
    const soonState = (personId, service) => { try { return SOON_STATES.includes(endUmbral.accessFor(personId, service).state); } catch { return false; } };
    function notifySet(personId) { return new Set(db.prepare('SELECT service FROM ec_person_soon_notify WHERE person_id = ?').all(Number(personId) || 0).map((r) => r.service)); }
    // Los servicios que aún no abren PARA ESTA persona, con los textos en su idioma (solo lo que SGN escribió; el marcador no sale)
    function publicFor(person, lang) {
        const en = lang === 'en';
        const mine = notifySet(person.id);
        const byService = new Map(allRows().map((r) => [r.service, r]));
        const items = [];
        for (const service of SERVICES) {
            if (!soonState(person.id, service)) continue;
            const r = byService.get(service);
            items.push({
                service, shown: r ? r.shown : true,
                what: r ? oneLine(forPerson(en ? r.whatEn : r.whatEs)) : '',
                benefits: r ? (en ? r.benefitsEn : r.benefitsEs).map((b) => oneLine(forPerson(b))).filter(Boolean) : [],
                when: r ? oneLine(forPerson(en ? r.whenEn : r.whenEs)) : '',
                notify: mine.has(service),
            });
        }
        return items;
    }
    // «Avísame cuando esté»: solo de un servicio que de verdad aún no abre para ella; pedirlo dos veces no cambia nada
    function notifyAdd(personId, service, now = Date.now()) {
        if (!SERVICES.includes(service)) return { error: 'SERVICE' };
        if (!soonState(personId, service)) return { error: 'OPEN' };
        db.prepare('INSERT OR IGNORE INTO ec_person_soon_notify (person_id, service, requested_at, notified_at) VALUES (?, ?, ?, \'\')').run(Number(personId) || 0, service, isoNow(now));
        return { ok: true };
    }
    function notifyRemove(personId, service) {
        if (!SERVICES.includes(service)) return { error: 'SERVICE' };
        db.prepare('DELETE FROM ec_person_soon_notify WHERE person_id = ? AND service = ?').run(Number(personId) || 0, service);
        return { ok: true };
    }
    // Para la campana (endNoticesRoutes.js): cuando un servicio que ella pidió ya abrió, UN aviso (queda 14 días y la petición se limpia). Nunca lleva más que el servicio.
    function noticesFor(person) {
        const rows = db.prepare('SELECT * FROM ec_person_soon_notify WHERE person_id = ?').all(person.id);
        if (!rows.length) return [];
        const now = Date.now(); const cutoff = now - NOTICE_DAYS * 86400000; const out = [];
        for (const r of rows) {
            let notifiedAt = r.notified_at;
            if (!notifiedAt) {
                if (soonState(person.id, r.service)) continue; // todavía no abre
                notifiedAt = isoNow(now);
                db.prepare('UPDATE ec_person_soon_notify SET notified_at = ? WHERE person_id = ? AND service = ? AND notified_at = \'\'').run(notifiedAt, person.id, r.service);
            }
            if (Date.parse(notifiedAt) < cutoff) { db.prepare('DELETE FROM ec_person_soon_notify WHERE person_id = ? AND service = ?').run(person.id, r.service); continue; }
            const names = NAMES[r.service] || [r.service, r.service];
            out.push({ key: `soon:${r.service}:${notifiedAt}`, source: 'soon', kind: 'open', at: notifiedAt, service: r.service, nameEs: names[0], nameEn: names[1] });
        }
        return out;
    }
    // Lo que se descarga (solo lo suyo) y lo que se borra con «Borrar mis datos»
    const exportAll = (personId) => ({ soonNotify: db.prepare('SELECT service, requested_at AS requestedAt, notified_at AS notifiedAt FROM ec_person_soon_notify WHERE person_id = ? ORDER BY service').all(Number(personId) || 0) });
    const erase = (personId) => db.prepare('DELETE FROM ec_person_soon_notify WHERE person_id = ?').run(Number(personId) || 0).changes;
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson((personId) => erase(personId));

    return {
        SERVICES, SOON_STATES, NAMES, limits: { WHAT_MAX, BENEFIT_MAX, BENEFITS_MAX, WHEN_MAX },
        getRow, allRows, readInput, create, update, adminList, publicFor, notifyAdd, notifyRemove, noticesFor, exportAll, erase, soonState, isMarker,
    };
};
module.exports.isMarker = isMarker;
