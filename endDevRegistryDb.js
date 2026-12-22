'use strict';
// ---------------------------------------------------------------------------
// REGISTRO DEL SISTEMA (Daniel, 2026-12-22; maqueta «Registro del sistema»): la matriz de TODO lo que se ha construido y lo que falta, con su % de avance.
// Vive en la Web de SGN, en Configuración SaaS › «Desarrollo Web» › «Registro del sistema». PIEZA 1: una fila por parte del sistema (66 de siembra); las piezas siguientes agregan el detalle por acceso, los comentarios y el acuerdo final, y los diagramas.
//
//   dev_registry_modules   una fila = una parte del sistema (una pantalla o un servicio completo) con CINCO medidas:
//       web, app1, app2   qué tanto está construido en la Web, en la App 1 (APK) y en la App 2 (Umbral)
//       tested            si Daniel ya lo probó
//       on_state          si ya está encendido y repartido a quien lo usa
//     Cada medida vale 1 (listo), 0.5 (a medias), 0 (falta) o NULL (no aplica a esa fila: no cuenta). También se admite cualquier valor entre 0 y 1 con dos decimales (p. ej. 0.95).
//
// REGLAS (las mismas de la maqueta):
//   · AVANCE de una fila = promedio de sus medidas que SÍ aplican (las NULL no cuentan), en porcentaje. Una fila sin ninguna medida que aplique queda sin avance (no entra al general).
//   · AVANCE GENERAL = promedio de los avances de las filas ACTIVAS: cada fila pesa lo mismo. El avance de un grupo se saca igual con sus filas.
//   · Estado de una fila: «lista» (avance 100 %), «falta construir» (alguna medida de construcción, Web/App 1/App 2, está por debajo de 1), «falta prueba» (ya está construida pero Daniel no la ha probado) y «falta encender»
//     (no está encendida ni repartida y NO está en «falta construir»). Una fila puede tener varias a la vez, salvo que «falta prueba» y «falta construir» no se juntan.
//   · Una fila NUNCA se borra: se desactiva («Desactivada»), deja de contar en el avance y se puede reactivar. Todo cambio queda en el historial de su tabla (registro-sistema).
//   · Es configuración interna de SGN (no de una persona ni de un negocio): el Reinicio del Sistema la conserva. Texto plano de una línea (nunca HTML): cada pantalla lo escapa al pintarlo; sin números largos (tarjetas ni cuentas).
//   · SIEMBRA (idempotente, por seed_key, ver endDevRegistrySeed.js): una fila ya sembrada, editada o desactivada por SGN no se vuelve a tocar.
// ---------------------------------------------------------------------------
const GROUP_MAX = 90;
const ROUTE_MAX = 140;
const MISSING_MAX = 200;
const NOTES_MAX = 600; // el texto de una nota (comentarios y acuerdo: dev_registry_notes, ver endDevNotesDb.js)
const NO_NOTES = Object.freeze({ count: 0, agreement: null });
const ROWS_MAX = 1000;
const MEASURES = ['web', 'app1', 'app2', 'tested', 'on'];
const BUILD_MEASURES = ['web', 'app1', 'app2'];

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
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Una medida: undefined si no vino (no se toca), null si «no aplica», un número de 0 a 1 con dos decimales; 'BAD' si no es válida
const readMeasure = (raw) => {
    if (raw === undefined) return undefined;
    if (raw === null || raw === '') return null;
    const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d(\.\d{1,2})?$/.test(raw.trim()) ? Number(raw) : NaN);
    if (!Number.isFinite(n) || n < 0 || n > 1) return 'BAD';
    return Math.round(n * 100) / 100;
};
const asMeasure = (v) => (v === null || v === undefined ? null : Number(v));

// Avance de una fila (0 a 100) o null si ninguna de sus medidas aplica
function progressOf(row) {
    const vals = MEASURES.map((k) => row[k]).filter((v) => v !== null && v !== undefined);
    if (!vals.length) return null;
    return Math.round((100 * vals.reduce((a, b) => a + b, 0)) / vals.length);
}
// Las banderas de una fila, como en la maqueta: ready · build · test · on
function flagsOf(row) {
    if (!row.active) return [];
    const flags = [];
    const built = BUILD_MEASURES.map((k) => row[k]).filter((v) => v !== null && v !== undefined);
    const needsBuild = built.some((v) => v < 1);
    if (needsBuild) flags.push('build');
    else if (row.tested !== null && row.tested < 1) flags.push('test');
    if (row.on !== null && row.on < 1 && !needsBuild) flags.push('on');
    if (progressOf(row) === 100) flags.push('ready');
    return flags;
}
const averagePct = (rows) => {
    const vals = rows.map((r) => r.progress).filter((v) => v !== null);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
};

module.exports = function createEndDevRegistryDb(db, { seeds, getNotes } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS dev_registry_modules (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            seed_key    TEXT NOT NULL DEFAULT '',
            group_name  TEXT NOT NULL,
            route_path  TEXT NOT NULL,
            web         REAL,
            app1        REAL,
            app2        REAL,
            tested      REAL,
            on_state    REAL,
            missing     TEXT NOT NULL DEFAULT '',
            sort_order  INTEGER NOT NULL DEFAULT 0,
            active      INTEGER NOT NULL DEFAULT 1,
            created_at  TEXT NOT NULL,
            created_by  TEXT NOT NULL DEFAULT '',
            updated_at  TEXT NOT NULL,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_dev_registry_order ON dev_registry_modules (sort_order, id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_dev_registry_seed ON dev_registry_modules (seed_key) WHERE seed_key <> '';
    `);

    const rowOf = (r) => {
        if (!r) return null;
        const row = {
            id: r.id, group: r.group_name, route: r.route_path,
            web: asMeasure(r.web), app1: asMeasure(r.app1), app2: asMeasure(r.app2), tested: asMeasure(r.tested), on: asMeasure(r.on_state),
            missing: r.missing, sortOrder: r.sort_order, active: !!r.active,
            createdAt: r.created_at, createdBy: r.created_by, updatedAt: r.updated_at, updatedBy: r.updated_by,
        };
        row.progress = progressOf(row);
        row.flags = flagsOf(row);
        return row;
    };
    const getRow = (id) => rowOf(db.prepare('SELECT * FROM dev_registry_modules WHERE id = ?').get(id));
    const countRows = () => db.prepare('SELECT COUNT(*) AS n FROM dev_registry_modules').get().n;

    // Lo que SGN manda al crear o editar: valida cada campo y devuelve { value } o { error: CÓDIGO }
    function readInput(body) {
        const b = obj(body);
        const group = clean(b.group, GROUP_MAX);
        const route = clean(b.route, ROUTE_MAX);
        const missing = clean(b.missing, MISSING_MAX);
        if (!group) return { error: 'GROUP' };
        if (!route) return { error: 'ROUTE' };
        if (missing === null) return { error: 'MISSING' };
        const value = { group, route, missing };
        for (const key of MEASURES) {
            const m = readMeasure(b[key]);
            if (m === 'BAD') return { error: 'MEASURE' };
            value[key] = m; // undefined = no vino (en una edición se deja como estaba; al crear queda «no aplica»)
        }
        return { value };
    }

    function create(value, by, now = Date.now()) {
        if (countRows() >= ROWS_MAX) return { error: 'LIMIT' };
        const at = isoNow(now);
        const next = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS n FROM dev_registry_modules').get().n || 0) + 1;
        const m = (k) => (value[k] === undefined ? null : value[k]);
        const info = db.prepare(`INSERT INTO dev_registry_modules (group_name, route_path, web, app1, app2, tested, on_state, missing, sort_order, active, created_at, created_by, updated_at, updated_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`).run(value.group, value.route, m('web'), m('app1'), m('app2'), m('tested'), m('on'), value.missing, next, at, by, at, by);
        return { row: getRow(Number(info.lastInsertRowid)) };
    }

    function update(id, value, by, now = Date.now()) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        const pick = (k) => (value[k] === undefined ? before[k] : value[k]);
        db.prepare(`UPDATE dev_registry_modules SET group_name = ?, route_path = ?, web = ?, app1 = ?, app2 = ?, tested = ?, on_state = ?, missing = ?, updated_at = ?, updated_by = ? WHERE id = ?`)
            .run(value.group, value.route, pick('web'), pick('app1'), pick('app2'), pick('tested'), pick('on'), value.missing, isoNow(now), by, id);
        return { before, row: getRow(id) };
    }

    // Desactivar o reactivar una fila (nunca se borra)
    function setActive(id, active, by, now = Date.now()) {
        const before = getRow(id);
        if (!before) return { error: 'NOT_FOUND' };
        if (before.active === !!active) return { error: 'STATUS' };
        db.prepare('UPDATE dev_registry_modules SET active = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(active ? 1 : 0, isoNow(now), by, id);
        return { before, row: getRow(id) };
    }

    // La lista completa (activas y desactivadas) en su orden, con el resumen: avance general, conteos y avance por grupo (solo con filas activas)
    function adminList() {
        const rows = db.prepare('SELECT * FROM dev_registry_modules ORDER BY sort_order ASC, id ASC').all().map(rowOf);
        // PIEZA 3: cada fila trae a la vista cuántas notas tiene y su acuerdo final vigente (la línea de tiempo completa se pide aparte)
        const notes = getNotes ? getNotes() : null;
        const sums = notes ? notes.summaries('module', rows.map((r) => r.id)) : new Map();
        rows.forEach((r) => { r.notes = sums.get(String(r.id)) || NO_NOTES; });
        const active = rows.filter((r) => r.active);
        const groups = [];
        const byName = new Map();
        for (const r of active) {
            let g = byName.get(r.group);
            if (!g) { g = { name: r.group, rows: [] }; byName.set(r.group, g); groups.push(g); }
            g.rows.push(r);
        }
        const count = (flag) => active.filter((r) => r.flags.includes(flag)).length;
        return {
            rows,
            summary: {
                general: averagePct(active), total: active.length, inactive: rows.length - active.length,
                ready: count('ready'), build: count('build'), test: count('test'), on: count('on'),
                groups: groups.map((g) => ({ name: g.name, count: g.rows.length, progress: averagePct(g.rows) })),
            },
            limits: { groupMax: GROUP_MAX, routeMax: ROUTE_MAX, missingMax: MISSING_MAX, rowsMax: ROWS_MAX },
        };
    }

    // Siembra: una fila por clave; lo que ya existe (editado o desactivado) no se toca. Al sembrar no se pone a nadie como autor: «sistema».
    function seed(list) {
        if (!Array.isArray(list) || !list.length) return;
        const now = Date.now();
        const at = isoNow(now);
        const ins = db.prepare(`INSERT OR IGNORE INTO dev_registry_modules (seed_key, group_name, route_path, web, app1, app2, tested, on_state, missing, sort_order, active, created_at, created_by, updated_at, updated_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'sistema', ?, 'sistema')`);
        const exists = db.prepare('SELECT 1 FROM dev_registry_modules WHERE seed_key = ?');
        db.transaction(() => {
            list.forEach((s, i) => {
                if (exists.get(s.key)) return; // ya sembrada (quizá editada o desactivada): no se toca ni gasta un número de fila
                ins.run(s.key, s.group, s.route, asMeasure(s.web), asMeasure(s.app1), asMeasure(s.app2), asMeasure(s.tested), asMeasure(s.on), s.missing || '', i + 1, at, at);
            });
        })();
    }
    seed(seeds || require('./endDevRegistrySeed'));

    return { readInput, create, update, setActive, get: getRow, adminList, constants: { MEASURES, GROUP_MAX, ROUTE_MAX, MISSING_MAX, NOTES_MAX, ROWS_MAX } };
};
module.exports.MEASURES = MEASURES;
module.exports.progressOf = progressOf;
module.exports.flagsOf = flagsOf;
