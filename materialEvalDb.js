'use strict';
// ---------------------------------------------------------------------------
// MATERIAL DE APOYO › EVALUACIÓN DE 15 PREGUNTAS (Daniel, maqueta «Material de apoyo por acceso», 2026-12-02; «Sube lo pendiente y termina todo… con las recomendaciones que me des», 2026-12-23).
// Una FICHA por pantalla del sistema (la escribe SGN una sola vez para todas las compañías) con EXACTAMENTE 15 preguntas de 3 opciones. Al dar un acceso, quien lo da puede pedir que la persona revise la
// ficha y apruebe la evaluación antes de usar esa pantalla. TODO nace APAGADO: mientras el interruptor general esté apagado (o la pantalla no tenga ficha publicada) NADA se bloquea y nada se pregunta.
//
//   eval_settings      el interruptor general («enabled» = 0 o 1; por omisión 0).
//   eval_sheets        una ficha por pantalla (clave = el href de la pantalla, p. ej. «Registros.html»): su resumen (es/en) y si está publicada. No se publica con menos de 15 preguntas.
//   eval_questions     las preguntas de la ficha (posición, texto es/en, 3 opciones es/en y la correcta). Las respuestas correctas NUNCA salen antes de calificar.
//   eval_requirements  lo que una persona debe (o puede) revisar: una fila por persona y pantalla; modo «optional» (recomendada), «screen» (obligatoria para ESA pantalla) o «system» (obligatoria para TODO el sistema:
//                      solo Inicio y Material de apoyo siguen abiertos); estado pending / passed / dispensed (dispensada por la administración, con su motivo).
//   eval_attempts      cada intento: el orden en que se le mostraron las preguntas y las opciones (distinto cada vez), la calificación y si aprobó (15 de 15).
//   eval_history       quién pidió, quién aprobó y quién dispensó (con su motivo): el historial que ve la administración.
//
// CÓMO SE BLOQUEA (y por qué solo en un lugar): getUserEffectiveGrants (db.js) es el único punto por el que pasa toda comprobación de acceso Y el menú. Ahí se llama applyLocks(): quita los accesos de las pantallas con
// evaluación OBLIGATORIA pendiente (y, en modo «sistema», de todo menos Material de apoyo). Se ve BLOQUEADO (candado en Material de apoyo › Por Acceso y en «Mis evaluaciones»), no oculto, y el servidor lo rechaza igual.
// Nunca se tocan: Inicio, Material de apoyo, el botón de «Mis evaluaciones», la administración del cliente ni el equipo SaaS. Apagado o sin ficha publicada = cero cambio (una sola lectura de una bandera en memoria).
// Nada de aquí se cobra ni mueve dinero. Las horas van en UTC con «Z».
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const QUESTIONS = 15; // las preguntas de cada ficha (no se publica con menos)
const OPTIONS = 3; // opciones de cada pregunta
const PASS_SCORE = 15; // aprueba con 15 de 15 (recomendación aprobada); reintentos sin límite con el orden distinto
const MODES = ['optional', 'screen', 'system'];
const STATUSES = ['pending', 'passed', 'dispensed'];
const LIMITS = { summary: 600, question: 200, option: 120, sheets: 1500, reason: 200, attemptsOpen: 3, attemptTtlMs: 2 * 60 * 60 * 1000, maxPeople: 800, enMinReasonLen: 3 };
const NEVER_LOCK_CATEGORY = 'cat-material-apoyo'; // Material de apoyo no se bloquea nunca (ahí se estudia y se evalúa)
const SELF_HREF = 'MaterialApoyo-Evaluacion.html'; // la pantalla de «Mis evaluaciones»: nunca se bloquea ni tiene ficha
const GENERIC_AREA_IDS = ['area-1', 'area-2', 'area-3'];
const nowIso = () => new Date().toISOString();

// Texto de una sola línea o de varias, sin enlaces, correos ni números de 13 cifras o más
function cleanText(raw, max, { multiline = false } = {}) {
    if (raw === undefined || raw === null) return '';
    if (typeof raw !== 'string') return null;
    let s = raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
    s = multiline ? s.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim() : s.replace(/\s+/g, ' ').trim();
    if (s.length > max) return null;
    if (/(https?:|www\.|@[a-z0-9-]+\.[a-z]{2,}|\b\d{13,}\b)/i.test(s)) return null;
    return s;
}

module.exports = function createMaterialEval(db, deps = {}) {
    const rootDir = deps.rootDir || __dirname;
    db.exec(`
        CREATE TABLE IF NOT EXISTS eval_settings (
            key        TEXT PRIMARY KEY,
            value      TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS eval_sheets (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            screen_href TEXT NOT NULL UNIQUE,
            summary_es TEXT NOT NULL DEFAULT '',
            summary_en TEXT NOT NULL DEFAULT '',
            published  INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
            updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS eval_questions (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            sheet_id   INTEGER NOT NULL REFERENCES eval_sheets(id) ON DELETE CASCADE,
            position   INTEGER NOT NULL,
            q_es       TEXT NOT NULL,
            q_en       TEXT NOT NULL DEFAULT '',
            options_es TEXT NOT NULL,
            options_en TEXT NOT NULL DEFAULT '',
            correct    INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_eval_questions_sheet ON eval_questions (sheet_id, position);
        CREATE TABLE IF NOT EXISTS eval_requirements (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id     INTEGER NOT NULL,
            user_id       INTEGER NOT NULL,
            sheet_id      INTEGER NOT NULL,
            screen_href   TEXT NOT NULL,
            mode          TEXT NOT NULL DEFAULT 'optional',
            status        TEXT NOT NULL DEFAULT 'pending',
            granted_by    TEXT NOT NULL DEFAULT '',
            granted_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
            passed_at     TEXT NOT NULL DEFAULT '',
            best_score    INTEGER NOT NULL DEFAULT 0,
            attempts      INTEGER NOT NULL DEFAULT 0,
            dispensed_by  TEXT NOT NULL DEFAULT '',
            dispensed_at  TEXT NOT NULL DEFAULT '',
            dispensed_reason TEXT NOT NULL DEFAULT '',
            UNIQUE (user_id, screen_href)
        );
        CREATE INDEX IF NOT EXISTS idx_eval_req_user ON eval_requirements (user_id, status);
        CREATE INDEX IF NOT EXISTS idx_eval_req_client ON eval_requirements (client_id);
        CREATE TABLE IF NOT EXISTS eval_attempts (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL,
            user_id     INTEGER NOT NULL,
            sheet_id    INTEGER NOT NULL,
            screen_href TEXT NOT NULL,
            lang        TEXT NOT NULL DEFAULT 'es',
            order_json  TEXT NOT NULL,
            started_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
            finished_at TEXT NOT NULL DEFAULT '',
            score       INTEGER NOT NULL DEFAULT 0,
            total       INTEGER NOT NULL DEFAULT 0,
            passed      INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_eval_attempts_user ON eval_attempts (user_id, sheet_id);
        CREATE TABLE IF NOT EXISTS eval_history (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL,
            user_id     INTEGER NOT NULL,
            screen_href TEXT NOT NULL,
            event       TEXT NOT NULL,
            actor_name  TEXT NOT NULL DEFAULT '',
            note        TEXT NOT NULL DEFAULT '',
            at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
        );
        CREATE INDEX IF NOT EXISTS idx_eval_history_user ON eval_history (client_id, user_id, at);
    `);

    // ---------------- el interruptor general (apagado por omisión) ----------------
    let flag = { value: false, at: 0 };
    const readEnabled = () => {
        const row = db.prepare("SELECT value FROM eval_settings WHERE key = 'enabled'").get();
        return !!row && row.value === '1';
    };
    // Con 5 s de memoria: getUserEffectiveGrants se llama en casi cada petición y apagado debe costar CERO lecturas de disco
    function enabled() {
        const now = Date.now();
        if (now - flag.at > 5000) flag = { value: readEnabled(), at: now };
        return flag.value;
    }
    function setEnabled(on, by) {
        db.prepare("INSERT INTO eval_settings (key, value, updated_at, updated_by) VALUES ('enabled', ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by").run(on ? '1' : '0', nowIso(), by || '');
        flag = { value: !!on, at: Date.now() };
        return !!on;
    }

    // ---------------- las pantallas del sistema (el índice del menú) ----------------
    // Se arma del mismo menu.json y con el mismo recorrido que usa la siembra de visibilidad de pantallas (departamento × área × apartado × pantalla); se vuelve a armar si el archivo cambia.
    let menuCache = { mtime: 0, idx: null };
    const dig = (obj, keyPath) => keyPath.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj);
    const camel = (id) => String(id).replace(/-([a-z])/g, (m, c) => c.toUpperCase());
    function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }
    function menuIndex() {
        const menuPath = path.join(rootDir, 'public', 'data', 'menu.json');
        let mtime = 0;
        try { mtime = fs.statSync(menuPath).mtimeMs; } catch { /* sin archivo: índice vacío */ }
        if (menuCache.idx && menuCache.mtime === mtime) return menuCache.idx;
        const menu = readJson(menuPath) || {};
        const es = readJson(path.join(rootDir, 'public', 'i18n', 'es.json')) || {};
        const en = readJson(path.join(rootDir, 'public', 'i18n', 'en.json')) || {};
        const lab = (key) => ({ es: (key && dig(es, key)) || '', en: (key && dig(en, key)) || '' });
        const categories = menu.areaCategories || [];
        const overrides = menu.areaOverrides || {};
        const blankMap = menu.blankApartados || {};
        const leaves = []; // todas las entradas de pantalla (con o sin href): { sectionId, itemId, catId, submenuId, href }
        const byHref = new Map(); // href → { href, label:{es,en}, where:[…] }
        const sections = (menu.sections || []).filter((s) => s.id !== 'main');
        sections.forEach((section) => {
            const areas = (menu.areas && menu.areas[section.id]) ? menu.areas[section.id] : GENERIC_AREA_IDS.map((id) => ({ id }));
            areas.forEach((area) => {
                const key = `${section.id}/${area.id}`;
                const over = overrides[key];
                const blank = blankMap[key] || [];
                const cats = (!over && !blank.length) ? categories : categories.map((cat) => {
                    if (blank.includes(cat.id)) return { ...cat, submenu: (over && over[cat.id]) || [] };
                    return over && over[cat.id] && over[cat.id].length ? { ...cat, submenu: over[cat.id] } : cat;
                }).filter((cat) => !(blank.includes(cat.id) && !(cat.submenu && cat.submenu.length)));
                cats.forEach((cat) => {
                    (cat.submenu || []).forEach((screen) => {
                        if (!screen || !screen.id) return;
                        const href = screen.href && screen.href !== '#' ? String(screen.href) : '';
                        leaves.push({ sectionId: section.id, itemId: area.id, catId: cat.id, submenuId: `${cat.id}/${screen.id}`, href, listable: !!href && !screen.permissionOnly && !screen.sidebarHidden && cat.id !== NEVER_LOCK_CATEGORY && href !== SELF_HREF });
                        if (!href || screen.permissionOnly || screen.sidebarHidden || cat.id === NEVER_LOCK_CATEGORY || href === SELF_HREF) return;
                        if (!byHref.has(href)) byHref.set(href, { href, label: lab(screen.labelKey), where: [] });
                        const secLab = lab(section.labelKey || `menu.${camel(section.id)}`); const areaLab = lab(area.labelKey);
                        const areaNum = String(area.id).match(/^area-(\d+)$/);
                        const where = { es: `${secLab.es || section.id} › ${areaLab.es || (areaNum ? `Área ${areaNum[1]}` : String(area.id))}`, en: `${secLab.en || secLab.es || section.id} › ${areaLab.en || areaLab.es || (areaNum ? `Area ${areaNum[1]}` : String(area.id))}` };
                        const entry = byHref.get(href);
                        if (entry.where.length < 3 && !entry.where.some((w) => w.es === where.es)) entry.where.push(where);
                    });
                });
            });
        });
        const idx = { leaves, screens: Array.from(byHref.values()).sort((a, b) => (a.label.es || a.href).localeCompare(b.label.es || b.href, 'es')), byHref };
        menuCache = { mtime, idx };
        return idx;
    }
    const screenLabel = (href) => { const s = menuIndex().byHref.get(href); return s ? { es: s.label.es || href, en: s.label.en || s.label.es || href } : { es: href, en: href }; };
    const isListable = (href) => menuIndex().byHref.has(href);

    // ¿El permiso g cubre esa pantalla (leaf)? Igual que grantTupleCovers de db.js, pero para una pantalla concreta: la misma llave, un contenedor (departamento, área o apartado) o un permiso de arriba.
    const covers = (g, leaf) => {
        if (g.sectionId !== leaf.sectionId) return false;
        if (g.itemId && g.itemId !== leaf.itemId) return false;
        if (!g.itemId) return true;
        if (!g.submenuId) return true;
        return g.submenuId === leaf.submenuId || leaf.submenuId.startsWith(`${g.submenuId}/`);
    };
    // Las pantallas con ficha posible que ese conjunto de permisos abre (para saber cuáles son nuevas al guardar)
    function screensHeldBy(grants) {
        const out = new Set();
        const idx = menuIndex();
        idx.leaves.forEach((leaf) => { if (leaf.listable && !out.has(leaf.href) && grants.some((g) => covers(g, leaf))) out.add(leaf.href); });
        return out;
    }

    // ---------------- las fichas (lo que escribe SGN) ----------------
    const parseJson = (s, fallback) => { try { const v = JSON.parse(s); return v === null || v === undefined ? fallback : v; } catch { return fallback; } };
    function mapSheet(row, { withQuestions = false } = {}) {
        if (!row) return null;
        const count = db.prepare('SELECT COUNT(*) AS n FROM eval_questions WHERE sheet_id = ?').get(row.id).n;
        const out = { id: row.id, href: row.screen_href, label: screenLabel(row.screen_href), listed: isListable(row.screen_href), summary: { es: row.summary_es, en: row.summary_en }, published: !!row.published, questionCount: count, createdAt: row.created_at, updatedAt: row.updated_at, updatedBy: row.updated_by };
        if (withQuestions) {
            out.questions = db.prepare('SELECT * FROM eval_questions WHERE sheet_id = ? ORDER BY position ASC, id ASC').all(row.id).map((q) => ({
                id: q.id, q: { es: q.q_es, en: q.q_en }, options: parseJson(q.options_es, []).map((o, i) => ({ es: o, en: (parseJson(q.options_en, [])[i]) || '' })), correct: q.correct,
            }));
        }
        return out;
    }
    const listSheets = () => db.prepare('SELECT * FROM eval_sheets ORDER BY screen_href COLLATE NOCASE ASC').all().map((r) => mapSheet(r));
    const getSheet = (id) => mapSheet(db.prepare('SELECT * FROM eval_sheets WHERE id = ?').get(id), { withQuestions: true });
    const getSheetByHref = (href) => db.prepare('SELECT * FROM eval_sheets WHERE screen_href = ?').get(href) || null;

    // Lee y valida lo que manda el editor. Una pregunta a medias no se guarda: o está completa (texto, 3 opciones y la correcta) o no entra; el borrador puede tener menos de 15.
    function readSheetInput(body) {
        const b = body && typeof body === 'object' ? body : {};
        const href = typeof b.href === 'string' ? b.href.trim() : '';
        if (!href || href.length > 120 || !isListable(href)) return { error: 'EV_SCREEN' };
        const sumEs = cleanText(b.summary && b.summary.es, LIMITS.summary, { multiline: true });
        const sumEn = cleanText(b.summary && b.summary.en, LIMITS.summary, { multiline: true });
        if (sumEs === null) return { error: 'EV_SUMMARY' };
        if (sumEn === null) return { error: 'EV_SUMMARY_EN' };
        const rawQs = Array.isArray(b.questions) ? b.questions : [];
        if (rawQs.length > QUESTIONS) return { error: 'EV_TOO_MANY' };
        const questions = [];
        for (const rq of rawQs) {
            const q = rq && typeof rq === 'object' ? rq : {};
            const qEs = cleanText(q.q && q.q.es, LIMITS.question);
            const qEn = cleanText(q.q && q.q.en, LIMITS.question);
            if (qEs === null || qEn === null) return { error: 'EV_QUESTION' };
            const opts = Array.isArray(q.options) ? q.options : [];
            const optsEs = []; const optsEn = [];
            for (let i = 0; i < OPTIONS; i += 1) {
                const o = opts[i] && typeof opts[i] === 'object' ? opts[i] : {};
                const oEs = cleanText(o.es, LIMITS.option); const oEn = cleanText(o.en, LIMITS.option);
                if (oEs === null || oEn === null) return { error: 'EV_OPTION' };
                optsEs.push(oEs); optsEn.push(oEn);
            }
            const empty = !qEs && optsEs.every((o) => !o);
            if (empty) continue; // un bloque en blanco no cuenta
            if (!qEs || optsEs.some((o) => !o)) return { error: 'EV_INCOMPLETE' };
            const correct = Number(q.correct);
            if (!Number.isInteger(correct) || correct < 0 || correct >= OPTIONS) return { error: 'EV_CORRECT' };
            if (new Set(optsEs.map((o) => o.toLowerCase())).size !== OPTIONS) return { error: 'EV_DUPLICATE' };
            // el inglés es todo o nada por pregunta: si falta una parte, esa pregunta se lee en español para quien usa el sistema en inglés
            const enComplete = !!qEn && optsEn.every((o) => !!o);
            questions.push({ qEs, qEn: enComplete ? qEn : '', optsEs, optsEn: enComplete ? optsEn : [], correct });
        }
        return { value: { href, sumEs, sumEn, questions } };
    }
    function saveSheet(input, by) {
        const v = input;
        const existing = getSheetByHref(v.href);
        const stamp = nowIso();
        let id;
        db.transaction(() => {
            if (existing) {
                db.prepare('UPDATE eval_sheets SET summary_es = ?, summary_en = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(v.sumEs, v.sumEn, stamp, by || '', existing.id);
                id = existing.id;
                db.prepare('DELETE FROM eval_questions WHERE sheet_id = ?').run(id);
            } else {
                id = db.prepare('INSERT INTO eval_sheets (screen_href, summary_es, summary_en, published, created_at, updated_at, updated_by) VALUES (?, ?, ?, 0, ?, ?, ?)').run(v.href, v.sumEs, v.sumEn, stamp, stamp, by || '').lastInsertRowid;
            }
            const ins = db.prepare('INSERT INTO eval_questions (sheet_id, position, q_es, q_en, options_es, options_en, correct) VALUES (?, ?, ?, ?, ?, ?, ?)');
            v.questions.forEach((q, i) => ins.run(id, i + 1, q.qEs, q.qEn, JSON.stringify(q.optsEs), q.optsEn.length ? JSON.stringify(q.optsEn) : '', q.correct));
            // una ficha publicada que se edita y queda sin sus 15 preguntas completas vuelve sola a borrador (nadie se queda bloqueado por una ficha a medias)
            if (existing && existing.published && v.questions.length !== QUESTIONS) db.prepare('UPDATE eval_sheets SET published = 0 WHERE id = ?').run(id);
        })();
        return { before: existing ? mapSheet(existing, { withQuestions: false }) : null, sheet: getSheet(Number(id)) };
    }
    function createCheck(href) {
        if (getSheetByHref(href)) return 'EV_EXISTS';
        if (db.prepare('SELECT COUNT(*) AS n FROM eval_sheets').get().n >= LIMITS.sheets) return 'EV_LIMIT';
        return '';
    }
    function setPublished(id, on, by) {
        const sheet = getSheet(id);
        if (!sheet) return { error: 'EV_NOT_FOUND' };
        if (on) {
            if (!sheet.summary.es) return { error: 'EV_PUB_SUMMARY' };
            if (sheet.questionCount !== QUESTIONS) return { error: 'EV_PUB_15' };
            if (!sheet.listed) return { error: 'EV_SCREEN' };
        }
        db.prepare('UPDATE eval_sheets SET published = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(on ? 1 : 0, nowIso(), by || '', id);
        return { before: sheet, sheet: getSheet(id) };
    }
    function removeSheet(id) {
        const sheet = getSheet(id);
        if (!sheet) return { error: 'EV_NOT_FOUND' };
        db.transaction(() => {
            // quien tenía una revisión pendiente de esta ficha ya no la debe (se avisa al quitar la ficha, no se queda bloqueado)
            db.prepare("UPDATE eval_requirements SET status = 'dispensed', dispensed_by = 'SGN', dispensed_at = ?, dispensed_reason = 'La ficha se quitó' WHERE sheet_id = ? AND status = 'pending'").run(nowIso(), id);
            db.prepare('DELETE FROM eval_sheets WHERE id = ?').run(id);
        })();
        return { sheet };
    }
    // «Falta documentar»: las pantallas del sistema que todavía no tienen una ficha publicada (para el equipo de SGN)
    function missingDocs() {
        const have = new Set(db.prepare('SELECT screen_href FROM eval_sheets WHERE published = 1').all().map((r) => r.screen_href));
        return menuIndex().screens.filter((s) => !have.has(s.href)).map((s) => ({ href: s.href, label: s.label }));
    }

    // ---------------- lo que debe la persona ----------------
    const addHistory = (clientId, userId, href, event, actor, note) => db.prepare('INSERT INTO eval_history (client_id, user_id, screen_href, event, actor_name, note, at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(clientId, userId, href, event, actor || '', note || '', nowIso());
    const publishedSheet = (href) => db.prepare('SELECT * FROM eval_sheets WHERE screen_href = ? AND published = 1').get(href) || null;

    // Al dar accesos: crea la fila «recomendada» (optional) de cada pantalla NUEVA que ya tiene ficha publicada. Quien ya aprobó o fue dispensado no la vuelve a deber. Devuelve las pantallas para preguntar el modo.
    function offerFor({ clientId, userId, hrefs, actor }) {
        if (!enabled()) return [];
        const out = [];
        hrefs.forEach((href) => {
            const sheet = publishedSheet(href);
            if (!sheet) return;
            const row = db.prepare('SELECT * FROM eval_requirements WHERE user_id = ? AND screen_href = ?').get(userId, href);
            if (row && row.status !== 'pending') return;
            if (!row) {
                db.prepare("INSERT INTO eval_requirements (client_id, user_id, sheet_id, screen_href, mode, status, granted_by, granted_at) VALUES (?, ?, ?, ?, 'optional', 'pending', ?, ?)").run(clientId, userId, sheet.id, href, actor || '', nowIso());
                addHistory(clientId, userId, href, 'offered', actor, 'optional');
            }
            out.push({ href, label: screenLabel(href) });
        });
        return out;
    }
    // El administrador elige el modo: optional (recomendada), screen (obligatoria para esa pantalla) o system (obligatoria para todo el sistema)
    function setMode({ clientId, userId, hrefs, mode, actor }) {
        if (!MODES.includes(mode)) return { error: 'EV_MODE' };
        let changed = 0;
        db.transaction(() => {
            hrefs.forEach((href) => {
                const row = db.prepare('SELECT * FROM eval_requirements WHERE user_id = ? AND client_id = ? AND screen_href = ?').get(userId, clientId, href);
                if (!row || row.status !== 'pending' || row.mode === mode) return;
                db.prepare('UPDATE eval_requirements SET mode = ? WHERE id = ?').run(mode, row.id);
                addHistory(clientId, userId, href, 'mode', actor, mode);
                changed += 1;
            });
        })();
        return { changed };
    }
    function dispense({ clientId, userId, href, reason, actor }) {
        const note = cleanText(reason, LIMITS.reason);
        if (!note || note.length < LIMITS.enMinReasonLen) return { error: 'EV_REASON' };
        const row = db.prepare('SELECT * FROM eval_requirements WHERE user_id = ? AND client_id = ? AND screen_href = ?').get(userId, clientId, href);
        if (!row) return { error: 'EV_NOT_FOUND' };
        if (row.status !== 'pending') return { error: 'EV_NOT_PENDING' };
        db.prepare("UPDATE eval_requirements SET status = 'dispensed', dispensed_by = ?, dispensed_at = ?, dispensed_reason = ? WHERE id = ?").run(actor || '', nowIso(), note, row.id);
        addHistory(clientId, userId, href, 'dispensed', actor, note);
        return { ok: true };
    }
    // La lista de la persona (lo suyo): pendientes y hechas, con el nombre de cada pantalla en los dos idiomas
    function mine(userId) {
        return db.prepare(`SELECT r.*, COALESCE(s.published, 0) AS published FROM eval_requirements r LEFT JOIN eval_sheets s ON s.id = r.sheet_id WHERE r.user_id = ? ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.granted_at DESC`).all(userId)
            .map((r) => rowOut(r));
    }
    const rowOut = (r) => ({ href: r.screen_href, label: screenLabel(r.screen_href), mode: r.mode, status: r.status, grantedBy: r.granted_by, grantedAt: r.granted_at, passedAt: r.passed_at, bestScore: r.best_score, attempts: r.attempts, dispensedBy: r.dispensed_by, dispensedAt: r.dispensed_at, dispensedReason: r.dispensed_reason, published: !!r.published });

    // La ficha que lee la persona (sin las preguntas): solo si la tiene como revisión o ya tiene esa pantalla
    function sheetForPerson(href) {
        const row = publishedSheet(href);
        if (!row) return null;
        return { href, label: screenLabel(href), summary: { es: row.summary_es, en: row.summary_en }, questionCount: db.prepare('SELECT COUNT(*) AS n FROM eval_questions WHERE sheet_id = ?').get(row.id).n };
    }

    // ---------------- el intento y la calificación ----------------
    function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i -= 1) { const j = crypto.randomInt(0, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    function startAttempt({ clientId, userId, href, lang }) {
        const sheet = publishedSheet(href);
        if (!sheet) return { error: 'EV_NO_SHEET' };
        const row = db.prepare('SELECT * FROM eval_requirements WHERE user_id = ? AND screen_href = ?').get(userId, href);
        if (!row || row.client_id !== clientId) return { error: 'EV_NOT_YOURS' };
        if (row.status !== 'pending') return { error: 'EV_NOT_PENDING' };
        const qs = db.prepare('SELECT * FROM eval_questions WHERE sheet_id = ? ORDER BY position ASC, id ASC').all(sheet.id);
        if (qs.length !== QUESTIONS) return { error: 'EV_NO_SHEET' };
        // los intentos sin terminar de hace más de 2 horas se borran; no se acumulan más de 3 abiertos
        db.prepare("DELETE FROM eval_attempts WHERE user_id = ? AND finished_at = '' AND started_at < ?").run(userId, new Date(Date.now() - LIMITS.attemptTtlMs).toISOString());
        const open = db.prepare("SELECT id FROM eval_attempts WHERE user_id = ? AND sheet_id = ? AND finished_at = '' ORDER BY id ASC").all(userId, sheet.id);
        while (open.length >= LIMITS.attemptsOpen) db.prepare('DELETE FROM eval_attempts WHERE id = ?').run(open.shift().id);
        const language = lang === 'en' ? 'en' : 'es';
        const order = shuffle(qs).map((q) => ({ qid: q.id, perm: shuffle([0, 1, 2]) })); // perm[i] = la opción original que se muestra en el lugar i
        const info = db.prepare('INSERT INTO eval_attempts (client_id, user_id, sheet_id, screen_href, lang, order_json, started_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(clientId, userId, sheet.id, href, language, JSON.stringify(order), nowIso());
        const byId = new Map(qs.map((q) => [q.id, q]));
        const questions = order.map((o, n) => {
            const q = byId.get(o.qid);
            const enOk = language === 'en' && q.q_en && q.options_en;
            const texts = parseJson(enOk ? q.options_en : q.options_es, []);
            return { id: q.id, n: n + 1, text: enOk ? q.q_en : q.q_es, options: o.perm.map((orig, i) => ({ i, text: texts[orig] })) }; // NUNCA va la respuesta correcta
        });
        return { attemptId: Number(info.lastInsertRowid), href, label: screenLabel(href), total: QUESTIONS, passScore: PASS_SCORE, questions };
    }
    function submitAttempt({ clientId, userId, attemptId, answers }) {
        const att = db.prepare('SELECT * FROM eval_attempts WHERE id = ? AND user_id = ?').get(attemptId, userId);
        if (!att || att.client_id !== clientId) return { error: 'EV_ATTEMPT' };
        if (att.finished_at) return { error: 'EV_ATTEMPT_DONE' };
        const row = db.prepare('SELECT * FROM eval_requirements WHERE user_id = ? AND screen_href = ?').get(userId, att.screen_href);
        if (!row || row.status !== 'pending') return { error: 'EV_NOT_PENDING' };
        const order = parseJson(att.order_json, []);
        const given = answers && typeof answers === 'object' && !Array.isArray(answers) ? answers : {};
        const correctOf = new Map(db.prepare('SELECT id, correct FROM eval_questions WHERE sheet_id = ?').all(att.sheet_id).map((q) => [q.id, q.correct]));
        let score = 0; const wrong = []; let unanswered = 0;
        order.forEach((o, n) => {
            const shown = given[String(o.qid)];
            if (!Number.isInteger(shown) || shown < 0 || shown >= OPTIONS) { unanswered += 1; wrong.push(n + 1); return; }
            if (o.perm[shown] === correctOf.get(o.qid)) score += 1; else wrong.push(n + 1);
        });
        if (unanswered) return { error: 'EV_UNANSWERED', unanswered };
        const total = order.length;
        const passed = score >= PASS_SCORE && total === QUESTIONS;
        db.transaction(() => {
            db.prepare('UPDATE eval_attempts SET finished_at = ?, score = ?, total = ?, passed = ? WHERE id = ?').run(nowIso(), score, total, passed ? 1 : 0, att.id);
            db.prepare('UPDATE eval_requirements SET attempts = attempts + 1, best_score = MAX(best_score, ?) WHERE id = ?').run(score, row.id);
            if (passed) {
                db.prepare("UPDATE eval_requirements SET status = 'passed', passed_at = ? WHERE id = ?").run(nowIso(), row.id);
                addHistory(clientId, userId, att.screen_href, 'passed', '', `${score}/${total}`);
            }
        })();
        return { score, total, passed, wrong: passed ? [] : wrong };
    }

    // Las personas que reportan DIRECTO a esta (por el organigrama de Puestos: el puesto de ellas reporta al puesto de ella)
    function directReportIds(userId, clientId) {
        const me = db.prepare('SELECT job_position_id AS jp FROM hr_workers WHERE user_id = ? AND client_id = ?').get(userId, clientId);
        if (!me || !me.jp) return [];
        return db.prepare('SELECT DISTINCT w.user_id AS id FROM hr_workers w JOIN job_positions p ON p.id = w.job_position_id WHERE w.client_id = ? AND w.user_id IS NOT NULL AND w.user_id <> ? AND p.reports_to_job_position_id = ? LIMIT ?').all(clientId, userId, me.jp, LIMITS.maxPeople).map((r) => r.id);
    }

    // ---------------- resultados (lo que ve la administración y el jefe directo) ----------------
    function resultsFor(clientId, userIds) {
        if (Array.isArray(userIds) && !userIds.length) return [];
        const base = 'SELECT r.*, u.name AS user_name, u.username AS user_username, COALESCE(s.published, 0) AS published FROM eval_requirements r JOIN users u ON u.id = r.user_id LEFT JOIN eval_sheets s ON s.id = r.sheet_id WHERE r.client_id = ?';
        const rows = Array.isArray(userIds)
            ? db.prepare(`${base} AND r.user_id IN (${userIds.map(() => '?').join(',')}) ORDER BY u.name COLLATE NOCASE ASC, r.screen_href ASC LIMIT 4000`).all(clientId, ...userIds)
            : db.prepare(`${base} ORDER BY u.name COLLATE NOCASE ASC, r.screen_href ASC LIMIT 4000`).all(clientId);
        return rows.map((r) => ({ userId: r.user_id, person: r.user_name || r.user_username || '', ...rowOut(r) }));
    }
    function historyFor(clientId, userId, href) {
        return db.prepare('SELECT event, actor_name AS actor, note, at FROM eval_history WHERE client_id = ? AND user_id = ? AND screen_href = ? ORDER BY id DESC LIMIT 100').all(clientId, userId, href);
    }

    // ---------------- el bloqueo ----------------
    const pendingStmt = db.prepare(`SELECT r.mode AS mode, r.screen_href AS href FROM eval_requirements r JOIN eval_sheets s ON s.id = r.sheet_id AND s.published = 1 WHERE r.user_id = ? AND r.status = 'pending' AND r.mode IN ('screen','system')`);
    // Lo que tiene bloqueado hoy esa persona: { system, hrefs:Set } o null (casi siempre: apagado = null sin tocar el disco)
    function lockFor(userId) {
        if (!enabled()) return null;
        const rows = pendingStmt.all(userId);
        if (!rows.length) return null;
        return { system: rows.some((r) => r.mode === 'system'), hrefs: new Set(rows.filter((r) => r.mode === 'screen').map((r) => r.href)) };
    }
    // Quita de la lista de permisos lo que está bloqueado. Un permiso de contenedor que cubre algo bloqueado se reemplaza por las pantallas que sí quedan abiertas debajo de él (así no se pierde lo demás).
    function applyLocks(grants, lock) {
        if (!lock || !grants.length) return grants;
        const idx = menuIndex();
        const lockedLeaves = idx.leaves.filter((l) => (lock.system ? l.catId !== NEVER_LOCK_CATEGORY : (l.href && lock.hrefs.has(l.href) && l.catId !== NEVER_LOCK_CATEGORY)));
        if (!lockedLeaves.length) return grants;
        const lockedKey = new Set(lockedLeaves.map((l) => `${l.sectionId}::${l.itemId}::${l.submenuId}`));
        const isLockedTuple = (g) => g.submenuId && lockedLeaves.some((l) => l.sectionId === g.sectionId && l.itemId === g.itemId && (g.submenuId === l.submenuId || g.submenuId.startsWith(`${l.submenuId}/`)));
        const out = []; const seen = new Set();
        const add = (g) => { const key = `${g.sectionId}::${g.itemId || ''}::${g.submenuId || ''}`; if (seen.has(key)) return; seen.add(key); out.push(g); };
        grants.forEach((g) => {
            if (g.submenuId) { if (!isLockedTuple(g)) add(g); return; } // una pantalla, columna o apartado suelto
            // contenedor (departamento o área): ¿cubre algo bloqueado?
            const touches = lockedLeaves.some((l) => l.sectionId === g.sectionId && (!g.itemId || g.itemId === l.itemId));
            if (!touches) { add(g); return; }
            idx.leaves.forEach((l) => {
                if (l.sectionId !== g.sectionId || (g.itemId && g.itemId !== l.itemId)) return;
                if (lockedKey.has(`${l.sectionId}::${l.itemId}::${l.submenuId}`)) return;
                add({ sectionId: l.sectionId, itemId: l.itemId, submenuId: l.submenuId });
            });
        });
        return out;
    }

    return {
        QUESTIONS, OPTIONS, PASS_SCORE, MODES, STATUSES, LIMITS, SELF_HREF,
        enabled, setEnabled, menuIndex, screenLabel, isListable, screensHeldBy,
        listSheets, getSheet, getSheetByHref, directReportIds, readSheetInput, saveSheet, createCheck, setPublished, removeSheet, missingDocs,
        offerFor, setMode, dispense, mine, sheetForPerson, publishedSheet, startAttempt, submitAttempt, resultsFor, historyFor, lockFor, applyLocks,
    };
};
module.exports.cleanText = cleanText;
