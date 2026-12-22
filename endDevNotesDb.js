'use strict';
// ---------------------------------------------------------------------------
// REGISTRO DEL SISTEMA — PIEZA 3 «Comentarios y acuerdo» (Daniel, 2026-12-22; maqueta v6, marco 3): la relación de lo que SGN le dice a Daniel (MI RECOMENDACIÓN), lo que Daniel responde (TU RESPUESTA)
// y el ACUERDO FINAL, por parte del sistema (una fila de la matriz del Registro, dev_registry_modules) y por acceso (una llave del árbol de accesos, Accesos del sistema).
//
//   dev_registry_notes   una fila = una nota. scope 'module' (ref = id de la fila de la matriz) o 'access' (ref = llave del acceso); kind 'recommendation' | 'answer' | 'agreement'.
//
// REGLAS:
//   · SOLO SE AGREGA. No hay editar ni borrar: para corregir una nota se escribe otra. Esto no depende solo de las rutas: la propia tabla lo impide (disparadores que rechazan BORRAR y cambiar cualquier columna salvo
//     marcar una nota como reemplazada). Para una limpieza de mantenimiento hay que quitar a propósito esos disparadores (dev_notes_no_delete / dev_notes_only_supersede).
//   · Un «Acuerdo final» NUEVO sobre el mismo scope + ref marca el anterior como «Reemplazado por…» (superseded_by = id del nuevo): el viejo se queda visible, con su fecha. Solo hay un acuerdo VIGENTE por scope + ref.
//     Las recomendaciones y respuestas nunca se reemplazan.
//   · Texto de una línea de hasta 600 letras, sin números de 13 o más cifras (tarjetas, cuentas): nunca HTML, cada pantalla lo escapa al pintarlo. Hasta 200 notas por acceso/parte y 20,000 en total.
//   · Fecha y hora siempre en UTC (created_at, la pone el servidor; nunca viene del navegador); cada pantalla la muestra en la hora local de quien la ve.
//   · Es configuración interna de SGN (no de una persona ni de un negocio): el Reinicio del Sistema la conserva.
//   · SIEMBRA UNA SOLA VEZ (endDevNotesSeed.js): solo si la tabla está vacía. Las fechas son las reales (nunca futuras); el autor de lo sembrado es «sistema».
// ---------------------------------------------------------------------------
const TEXT_MAX = 600;
const REF_MAX = 200; // notas por parte o acceso
const TOTAL_MAX = 20000;
const REF_LEN_MAX = 400;
const BY_MAX = 120;
const SUMMARY_TEXT_MAX = 160; // el acuerdo vigente que viaja en cada fila de una lista (la línea de tiempo trae el texto completo)
const SCOPES = ['module', 'access'];
const KINDS = ['recommendation', 'answer', 'agreement'];

const isoNow = (ms = Date.now()) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const oneLine = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
const chars = (text) => Array.from(text).length;
const looksLikeLongNumber = (text) => /\d(?:[\s.\-]?\d){12,}/.test(text);
const clip = (text, max) => { const a = Array.from(String(text == null ? '' : text)); return a.length > max ? `${a.slice(0, max - 1).join('')}…` : a.join(''); };
// El texto de una nota: '' si viene vacío o no es válido (no es texto, es muy largo o lleva un número largo)
const readText = (raw) => {
    if (typeof raw !== 'string') return '';
    const s = oneLine(raw);
    return chars(s) > TEXT_MAX || looksLikeLongNumber(s) ? '' : s;
};
const EMPTY = Object.freeze({ count: 0, agreement: null });

module.exports = function createEndDevNotesDb(db, { seeds } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS dev_registry_notes (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            scope         TEXT NOT NULL CHECK (scope IN ('module', 'access')),
            ref           TEXT NOT NULL,
            kind          TEXT NOT NULL CHECK (kind IN ('recommendation', 'answer', 'agreement')),
            text          TEXT NOT NULL,
            created_at    TEXT NOT NULL,
            created_by    TEXT NOT NULL DEFAULT '',
            superseded_by INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_dev_registry_notes_ref ON dev_registry_notes (scope, ref, id);
        CREATE TRIGGER IF NOT EXISTS dev_notes_no_delete BEFORE DELETE ON dev_registry_notes
        BEGIN SELECT RAISE(ABORT, 'dev_registry_notes solo se agrega'); END;
        CREATE TRIGGER IF NOT EXISTS dev_notes_only_supersede BEFORE UPDATE ON dev_registry_notes
        WHEN NOT (OLD.superseded_by IS NULL AND NEW.superseded_by IS NOT NULL AND NEW.id = OLD.id AND NEW.scope = OLD.scope AND NEW.ref = OLD.ref
            AND NEW.kind = OLD.kind AND NEW.text = OLD.text AND NEW.created_at = OLD.created_at AND NEW.created_by = OLD.created_by)
        BEGIN SELECT RAISE(ABORT, 'dev_registry_notes solo se agrega'); END;
    `);

    const noteOf = (r) => ({ id: r.id, kind: r.kind, text: r.text, createdAt: r.created_at, createdBy: r.created_by, supersededBy: r.superseded_by || null, supersededAt: r.sup_at || null, supersededByAuthor: r.sup_by || '' });

    // Todas las notas de una parte o un acceso, de la más vieja a la más nueva, con el momento y el autor de quien las reemplazó (si fue reemplazada)
    function list(scope, ref) {
        const rows = db.prepare(`SELECT n.*, s.created_at AS sup_at, s.created_by AS sup_by FROM dev_registry_notes n LEFT JOIN dev_registry_notes s ON s.id = n.superseded_by
            WHERE n.scope = ? AND n.ref = ? ORDER BY n.id ASC`).all(scope, String(ref));
        const notes = rows.map(noteOf);
        const current = notes.find((n) => n.kind === 'agreement' && !n.supersededBy);
        return { notes, current: current ? current.id : null };
    }

    // Lo que cada fila de una lista necesita a la vista: cuántas notas tiene y cuál es su acuerdo vigente (texto recortado). Un Map ref → { count, agreement }.
    function summaries(scope, refs) {
        const out = new Map();
        const all = [...new Set((refs || []).map(String))];
        for (let i = 0; i < all.length; i += 400) {
            const part = all.slice(i, i + 400);
            const marks = part.map(() => '?').join(',');
            db.prepare(`SELECT ref, COUNT(*) AS n FROM dev_registry_notes WHERE scope = ? AND ref IN (${marks}) GROUP BY ref`).all(scope, ...part)
                .forEach((r) => out.set(r.ref, { count: r.n, agreement: null }));
            db.prepare(`SELECT ref, id, text, created_at, created_by FROM dev_registry_notes WHERE scope = ? AND kind = 'agreement' AND superseded_by IS NULL AND ref IN (${marks})`).all(scope, ...part)
                .forEach((r) => { const s = out.get(r.ref); if (s) s.agreement = { id: r.id, text: clip(r.text, SUMMARY_TEXT_MAX), at: r.created_at, by: r.created_by }; });
        }
        return out;
    }
    const summaryOf = (scope, ref) => summaries(scope, [ref]).get(String(ref)) || EMPTY;

    // Agrega UNA nota (nunca edita ni borra). Un acuerdo final nuevo marca como reemplazado al vigente. Devuelve { note, replaced } o { error }.
    // `ref` ya viene comprobado por la ruta (que la parte o el acceso existe); aquí se revisan el tipo, el texto y los límites.
    function add({ scope, ref, kind, text, by }, now = Date.now()) {
        if (!SCOPES.includes(scope)) return { error: 'SCOPE' };
        const key = typeof ref === 'string' || typeof ref === 'number' ? String(ref) : '';
        if (!key || key.length > REF_LEN_MAX) return { error: 'REF' };
        if (!KINDS.includes(kind)) return { error: 'KIND' };
        const body = readText(text);
        if (!body) return { error: 'TEXT' };
        const author = clip(oneLine(by), BY_MAX);
        const at = isoNow(Math.min(now, Date.now())); // nunca una fecha futura
        let result;
        db.transaction(() => {
            if (db.prepare('SELECT COUNT(*) AS n FROM dev_registry_notes WHERE scope = ? AND ref = ?').get(scope, key).n >= REF_MAX) { result = { error: 'LIMIT' }; return; }
            if (db.prepare('SELECT COUNT(*) AS n FROM dev_registry_notes').get().n >= TOTAL_MAX) { result = { error: 'LIMIT' }; return; }
            const previous = kind === 'agreement'
                ? db.prepare("SELECT * FROM dev_registry_notes WHERE scope = ? AND ref = ? AND kind = 'agreement' AND superseded_by IS NULL ORDER BY id DESC").all(scope, key)
                : [];
            const id = Number(db.prepare('INSERT INTO dev_registry_notes (scope, ref, kind, text, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?)').run(scope, key, kind, body, at, author).lastInsertRowid);
            previous.forEach((p) => db.prepare('UPDATE dev_registry_notes SET superseded_by = ? WHERE id = ?').run(id, p.id));
            result = { note: { id, kind, text: body, createdAt: at, createdBy: author }, replaced: previous.map((p) => ({ id: p.id, text: p.text, createdAt: p.created_at, createdBy: p.created_by })) };
        })();
        return result;
    }

    // La siembra: UNA vez, solo si no hay ninguna nota. Cada nota va ligada a una fila de la matriz por su clave de siembra (reg-0xx); una clave que ya no existe se salta.
    function seedOnce(plan) {
        if (!Array.isArray(plan) || !plan.length) return;
        if (db.prepare('SELECT COUNT(*) AS n FROM dev_registry_notes').get().n > 0) return;
        const find = db.prepare('SELECT id FROM dev_registry_modules WHERE seed_key = ?');
        const ins = db.prepare("INSERT INTO dev_registry_notes (scope, ref, kind, text, created_at, created_by) VALUES ('module', ?, ?, ?, ?, 'sistema')");
        const sup = db.prepare("UPDATE dev_registry_notes SET superseded_by = ? WHERE scope = 'module' AND ref = ? AND kind = 'agreement' AND superseded_by IS NULL AND id <> ?");
        const nowMs = Date.now();
        db.transaction(() => {
            plan.forEach((s) => {
                const mod = find.get(s.seedKey);
                const text = readText(s.text);
                if (!mod || !text || !KINDS.includes(s.kind)) return;
                const when = Number.isFinite(Date.parse(s.at)) ? Math.min(Date.parse(s.at), nowMs) : nowMs; // las fechas son las reales; nunca futuras
                const id = Number(ins.run(String(mod.id), s.kind, text, isoNow(when)).lastInsertRowid);
                if (s.kind === 'agreement') sup.run(id, String(mod.id), id);
            });
        })();
    }
    seedOnce(seeds || require('./endDevNotesSeed'));

    return { list, summaries, summaryOf, add, empty: EMPTY, constants: { TEXT_MAX, REF_MAX, TOTAL_MAX, SCOPES, KINDS } };
};
module.exports.KINDS = KINDS;
module.exports.SCOPES = SCOPES;
