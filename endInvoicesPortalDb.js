'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 7: «PORTALES GUIADOS» (camino B de la factura: el comercio tiene SU PROPIO portal de facturación).
// SGN solo GUÍA: le enseña a la persona el portal del comercio, paso a paso, y le deja sus datos fiscales y los del ticket listos para copiar. Lo demás lo hace ELLA en la página del comercio.
//   · NUNCA se guarda una contraseña ni un usuario de un portal, ni se resuelve un captcha, ni se entra a un portal por la persona; SGN no abre las páginas de los comercios (ni en el servidor ni en un marco),
//     no las lee, no las «raspa» y no revisa si siguen vivas: la persona abre el enlace en su navegador. Esto está en la prueba portal-gates.js (ningún fetch/http, ninguna columna de clave).
//   · No hay datos de personas aquí: la guía es un texto público de SGN (pasos y qué datos pide el portal) sobre una entrada del DIRECTORIO de comercios (pieza 4, ec_inv_directory: nombre y página https).
//     Los datos fiscales que la persona copia salen de SUS razones sociales, que la página ya tiene; esta pieza no las manda a ningún lado.
//   · ec_inv_portal_guides   la guía de un comercio del directorio: sus pasos (de un catálogo fijo, con una nota corta opcional), qué datos pide el portal, la fecha en que SGN la revisó y la página para la que se revisó.
//     Si la página del directorio cambia, la guía deja de servirse (se usa la guía general) hasta que SGN la revise otra vez.
//   · ec_inv_portal_reports  «Algo no coincide»: la persona avisa que la página ya no abre o que los pasos cambiaron. Una por persona, comercio y tipo; sirve para que SGN sepa qué guía revisar. Solo person_id + comercio + tipo.
//   · Sin guía revisada, o sin comercio en el directorio, se ofrece una GUÍA GENERAL con la página que la persona guardó en «Negocios» (si guardó una). Nada de eso se escribe en ningún lado.
//   · APAGADO por omisión (mi_inv_portal_enabled = '1' lo abre SGN en su pantalla de Facturas). SGN no emite facturas, no es PAC y no valida nada ante el SAT. [POR CONFIRMAR con abogado/contador]
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');

const SWITCH_KEY = 'mi_inv_portal_enabled';
// Los pasos salen de un catálogo FIJO (los textos de cada uno, en español e inglés, viven en la página); el equipo de SGN solo elige cuáles y en qué orden, y puede poner una nota corta.
const STEP_KINDS = ['open', 'register', 'login', 'ticket', 'fiscal', 'captcha', 'send', 'wait', 'download', 'attach', 'other'];
// Los datos que un portal puede pedir; la página los saca de la razón social y del gasto de la persona
const NEED_KEYS = ['rfc', 'name', 'zip', 'regime', 'use', 'email', 'folio', 'date', 'total', 'payMethod'];
const DEFAULT_STEPS = ['open', 'ticket', 'fiscal', 'captcha', 'send', 'wait', 'download', 'attach'].map((kind) => ({ kind, note: '' }));
const DEFAULT_NEEDS = ['rfc', 'name', 'zip', 'regime', 'use', 'email', 'folio', 'date', 'total'];
const GUIDE_STATUSES = ['draft', 'published', 'hidden'];
const REPORT_KINDS = ['link', 'steps'];
// Cifras de SGN (sugerencia mía): hasta 12 pasos, notas de 160 letras, 100 avisos por persona, una guía se avisa «puede estar desactualizada» a los 180 días de su revisión
const LIMITS = { stepsMax: 12, noteMax: 160, reportsPerPerson: 100, staleDays: 180, listMax: 1000 };

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const validDate = (text) => { const m = DATE_RE.exec(String(text || '')); if (!m) return false; const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))); return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]); };
const daysBetween = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
const todayUtc = () => new Date().toISOString().slice(0, 10);
// «Pasada de fecha»: la guía se revisó hace más de 180 días
const isStale = (reviewedOn, today) => validDate(reviewedOn) && validDate(today) ? daysBetween(reviewedOn, today) > LIMITS.staleDays : true;

// ---- lo que escribe el equipo de SGN (puro: se prueba aparte) ----
// Una nota: una línea de texto corto. Nada de ligas (la ÚNICA liga de la guía es la página del directorio), correos ni marcas de HTML.
function readNote(raw) {
    if (raw === undefined || raw === null || raw === '') return { value: '' };
    if (typeof raw !== 'string') return { code: 'PORTAL_NOTE' };
    const s = iv.oneLine(raw);
    if (iv.chars(s) > LIMITS.noteMax || /[<>@\u0000-\u001f]/.test(s) || /https?:|www\.|\.(com|mx|net|org)\b/i.test(s)) return { code: 'PORTAL_NOTE' };
    return { value: s };
}
function readSteps(raw) {
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > LIMITS.stepsMax) return { code: 'PORTAL_STEPS' };
    const out = [];
    for (const item of raw) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return { code: 'PORTAL_STEPS' };
        if (Object.keys(item).some((k) => k !== 'kind' && k !== 'note')) return { code: 'PORTAL_STEPS' };
        if (typeof item.kind !== 'string' || !STEP_KINDS.includes(item.kind)) return { code: 'PORTAL_STEPS' };
        const note = readNote(item.note);
        if (note.code) return note;
        if (item.kind === 'other' && !note.value) return { code: 'PORTAL_NOTE' };
        out.push({ kind: item.kind, note: note.value });
    }
    return { value: out };
}
function readNeeds(raw) {
    if (!Array.isArray(raw) || raw.length > NEED_KEYS.length) return { code: 'PORTAL_NEEDS' };
    const out = [];
    for (const k of raw) { if (typeof k !== 'string' || !NEED_KEYS.includes(k) || out.includes(k)) return { code: 'PORTAL_NEEDS' }; out.push(k); }
    return { value: NEED_KEYS.filter((k) => out.includes(k)) }; // siempre en el mismo orden
}
// El cuerpo de «guardar la guía». Solo estas cuatro cosas; cualquier otro campo (una clave, un usuario…) se rechaza.
function readGuideBody(b) {
    const body = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
    if (Object.keys(body).some((k) => !['steps', 'needs', 'status', 'reviewedOn'].includes(k))) return { code: 'PORTAL_FIELD' };
    const out = {};
    if (body.steps !== undefined) { const r = readSteps(body.steps); if (r.code) return r; out.steps = r.value; }
    if (body.needs !== undefined) { const r = readNeeds(body.needs); if (r.code) return r; out.needs = r.value; }
    if (body.status !== undefined) { if (typeof body.status !== 'string' || !GUIDE_STATUSES.includes(body.status)) return { code: 'PORTAL_STATUS' }; out.status = body.status; }
    if (body.reviewedOn !== undefined) { if (body.reviewedOn !== '' && (typeof body.reviewedOn !== 'string' || !validDate(body.reviewedOn))) return { code: 'PORTAL_REVIEWED' }; out.reviewedOn = body.reviewedOn; }
    return { fields: out };
}
// El nombre del lugar y la liga de la persona: del nombre sale la misma llave del directorio; la liga solo se muestra si es http/https
const hostOf = (url) => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname : ''; } catch { return ''; } };
// La página que la persona guardó en «Negocios» puede venir sin «https://» («oxxo.com/factura»): se le pone. Solo http/https, sin usuario ni clave en la liga, con punto en el nombre y de tamaño razonable.
function savedUrl(raw) {
    const s = typeof raw === 'string' ? raw.trim() : '';
    if (!s || s.length > 300 || /[\s<>"'`\\\u0000-\u001f]/.test(s)) return '';
    const text = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
    try { const u = new URL(text); return /^https?:$/.test(u.protocol) && !u.username && !u.password && u.hostname.includes('.') ? text : ''; } catch { return ''; }
}

module.exports = function createEndInvoicesPortalDb(db, deps) {
    const { pid, readSetting, writeSetting, nowIso, savedWeb } = deps;
    const G = 'ec_inv_portal_guides';
    const R = 'ec_inv_portal_reports';
    const D = 'ec_inv_directory';

    db.exec(`
        CREATE TABLE IF NOT EXISTS ${G} (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            dir_id       INTEGER NOT NULL UNIQUE REFERENCES ${D}(id) ON DELETE CASCADE,
            steps        TEXT NOT NULL DEFAULT '[]',
            needs        TEXT NOT NULL DEFAULT '[]',
            status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'hidden')),
            reviewed_on  TEXT NOT NULL DEFAULT '',
            for_url      TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL,
            updated_at   TEXT,
            updated_by   TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS ${R} (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            dir_id     INTEGER NOT NULL REFERENCES ${D}(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL CHECK (kind IN ('link', 'steps')),
            created_at TEXT NOT NULL,
            UNIQUE (person_id, dir_id, kind)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_portal_reports_dir ON ${R}(dir_id, kind);
    `);

    // ---- el interruptor global (SaaS); apagado por omisión ----
    const portalGlobalOn = () => readSetting(SWITCH_KEY) === '1';
    function portalSetGlobal(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return portalGlobalOn(); }

    const parseList = (text) => { try { const v = JSON.parse(text); return Array.isArray(v) ? v : []; } catch { return []; } };
    const mapGuide = (r) => (r ? { id: r.id, dirId: r.dir_id, steps: parseList(r.steps), needs: parseList(r.needs), status: r.status, reviewedOn: r.reviewed_on || '', forUrl: r.for_url || '', updatedAt: r.updated_at || '', updatedBy: r.updated_by || '' } : null);
    const dirOf = (id) => db.prepare(`SELECT * FROM ${D} WHERE id = ?`).get(Number(id) || 0);
    const guideOf = (dirId) => mapGuide(db.prepare(`SELECT * FROM ${G} WHERE dir_id = ?`).get(Number(dirId) || 0));

    // ---- lo que ve la persona: la guía de un comercio por su NOMBRE (el mismo nombre normalizado del directorio) ----
    // 1) comercio publicado en el directorio con su página: si SGN revisó la guía para ESA página, la guía revisada; si no, la guía general con esa página.
    // 2) si no está en el directorio: la página que la persona guardó en «Negocios», con la guía general.  3) si no hay página: nada.
    function guideFor(personId, rawName, today = todayUtc()) {
        const name = typeof rawName === 'string' ? iv.oneLine(rawName) : '';
        const key = iv.merchantKey(name);
        if (key.length < 2 || iv.chars(name) > iv.MERCHANT_MAX) return { guide: null, mine: { link: false, steps: false } };
        const dir = db.prepare(`SELECT * FROM ${D} WHERE merchant_key = ? AND status = 'listed'`).get(key);
        let url = ''; let source = ''; let steps = DEFAULT_STEPS; let needs = DEFAULT_NEEDS; let reviewedOn = ''; let title = name;
        if (dir && dir.url) {
            url = dir.url; source = 'directory'; title = dir.name;
            const g = guideOf(dir.id);
            if (g && g.status === 'published' && g.forUrl === dir.url && g.steps.length) { source = 'curated'; steps = g.steps; needs = g.needs.length ? g.needs : DEFAULT_NEEDS; reviewedOn = g.reviewedOn; }
        } else {
            const saved = savedUrl(typeof savedWeb === 'function' ? savedWeb(personId, name) : '');
            if (saved) { url = saved; source = 'saved'; }
        }
        if (!url) return { guide: null, mine: { link: false, steps: false } };
        const mine = { link: false, steps: false };
        if (dir) for (const r of db.prepare(`SELECT kind FROM ${R} WHERE person_id = ? AND dir_id = ?`).all(pid(personId), dir.id)) mine[r.kind] = true;
        return {
            guide: {
                name: title, url, host: hostOf(url), secure: /^https:/i.test(url), source, steps, needs, reviewedOn, stale: source === 'curated' ? isStale(reviewedOn, today) : false,
                canReport: !!dir && source !== 'saved',
            },
            mine,
        };
    }

    // «Algo no coincide»: solo para comercios publicados en el directorio (así la tabla no crece con nombres inventados). Una por persona, comercio y tipo.
    function report(personId, rawName, kind, nowMs = Date.now()) {
        if (typeof kind !== 'string' || !REPORT_KINDS.includes(kind)) return { error: 'PORTAL_KIND' };
        const name = typeof rawName === 'string' ? iv.oneLine(rawName) : '';
        const key = iv.merchantKey(name);
        const dir = key.length >= 2 && iv.chars(name) <= iv.MERCHANT_MAX ? db.prepare(`SELECT id FROM ${D} WHERE merchant_key = ? AND status = 'listed'`).get(key) : null;
        if (!dir) return { error: 'NOT_FOUND' };
        const have = db.prepare(`SELECT 1 FROM ${R} WHERE person_id = ? AND dir_id = ? AND kind = ?`).get(pid(personId), dir.id, kind);
        if (!have) {
            if (db.prepare(`SELECT COUNT(*) AS n FROM ${R} WHERE person_id = ?`).get(pid(personId)).n >= LIMITS.reportsPerPerson) return { error: 'PORTAL_REPORT_MAX' };
            db.prepare(`INSERT INTO ${R} (person_id, dir_id, kind, created_at) VALUES (?, ?, ?, ?)`).run(pid(personId), dir.id, kind, nowIso ? nowIso(nowMs) : new Date(nowMs).toISOString());
        }
        return { ok: true };
    }
    // «Borrar mis datos de Facturas» / borrar la cuenta: sus avisos se van (la guía no es suya)
    const portalDeleteAll = (personId) => db.prepare(`DELETE FROM ${R} WHERE person_id = ?`).run(pid(personId)).changes;

    // ---- SaaS: la lista de comercios del directorio con su guía y sus avisos (solo conteos, jamás una persona) ----
    function adminList(today = todayUtc()) {
        const rows = db.prepare(`SELECT d.*, g.id AS g_id, g.steps AS g_steps, g.needs AS g_needs, g.status AS g_status, g.reviewed_on AS g_reviewed, g.for_url AS g_for_url, g.updated_at AS g_updated_at, g.updated_by AS g_updated_by,
            (SELECT COUNT(*) FROM ${R} r WHERE r.dir_id = d.id AND r.kind = 'link') AS n_link, (SELECT COUNT(*) FROM ${R} r WHERE r.dir_id = d.id AND r.kind = 'steps') AS n_steps
            FROM ${D} d LEFT JOIN ${G} g ON g.dir_id = d.id ORDER BY CASE d.status WHEN 'listed' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, d.merchant_key LIMIT ${LIMITS.listMax}`).all();
        return rows.map((r) => {
            const guide = r.g_id ? { steps: parseList(r.g_steps), needs: parseList(r.g_needs), status: r.g_status, reviewedOn: r.g_reviewed || '', urlChanged: !!r.g_for_url && r.g_for_url !== r.url, stale: r.g_status === 'published' ? isStale(r.g_reviewed, today) : false, updatedAt: r.g_updated_at || '', updatedBy: r.g_updated_by || '' } : null;
            return { dirId: r.id, name: r.name, url: r.url, dirStatus: r.status, guide, reports: { link: r.n_link, steps: r.n_steps } };
        });
    }
    // SGN guarda la guía de un comercio del directorio. Publicar exige: el comercio con su página, al menos un paso y la fecha de revisión (de hoy o antes).
    function saveGuide(dirId, f, by, nowMs = Date.now()) {
        const dir = dirOf(dirId);
        if (!dir) return { error: 'NOT_FOUND' };
        const cur = guideOf(dir.id);
        const next = {
            steps: f.steps !== undefined ? f.steps : cur ? cur.steps : [], needs: f.needs !== undefined ? f.needs : cur ? cur.needs : DEFAULT_NEEDS,
            status: f.status !== undefined ? f.status : cur ? cur.status : 'draft', reviewedOn: f.reviewedOn !== undefined ? f.reviewedOn : cur ? cur.reviewedOn : '',
        };
        if (next.status === 'published') {
            if (!dir.url) return { error: 'PORTAL_NO_URL' };
            if (!next.steps.length) return { error: 'PORTAL_STEPS' };
            if (!next.reviewedOn) return { error: 'PORTAL_REVIEWED' };
            if (next.reviewedOn > todayUtc()) return { error: 'PORTAL_REVIEWED' };
        }
        const at = nowIso ? nowIso(nowMs) : new Date(nowMs).toISOString();
        // la guía queda revisada PARA la página de ahora: si el directorio la cambia después, deja de servirse
        const forUrl = next.status === 'published' ? dir.url : cur ? cur.forUrl : '';
        if (cur) db.prepare(`UPDATE ${G} SET steps = ?, needs = ?, status = ?, reviewed_on = ?, for_url = ?, updated_at = ?, updated_by = ? WHERE id = ?`).run(JSON.stringify(next.steps), JSON.stringify(next.needs), next.status, next.reviewedOn, forUrl, at, by || '', cur.id);
        else db.prepare(`INSERT INTO ${G} (dir_id, steps, needs, status, reviewed_on, for_url, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(dir.id, JSON.stringify(next.steps), JSON.stringify(next.needs), next.status, next.reviewedOn, forUrl, at, at, by || '');
        return { guide: guideOf(dir.id), before: cur, name: dir.name };
    }
    function deleteGuide(dirId) {
        const dir = dirOf(dirId);
        const cur = dir ? guideOf(dir.id) : null;
        if (!dir || !cur) return { error: 'NOT_FOUND' };
        db.prepare(`DELETE FROM ${G} WHERE id = ?`).run(cur.id);
        return { before: cur, name: dir.name };
    }
    // Solo conteos para la pantalla de SaaS: guías por estado, avisos por tipo y cuántas personas avisaron (sin quiénes)
    function portalAggregate() {
        const by = {};
        db.prepare(`SELECT status, COUNT(*) AS n FROM ${G} GROUP BY status`).all().forEach((r) => { by[r.status] = r.n; });
        const rep = {};
        db.prepare(`SELECT kind, COUNT(*) AS n FROM ${R} GROUP BY kind`).all().forEach((r) => { rep[r.kind] = r.n; });
        return { guides: { draft: by.draft || 0, published: by.published || 0, hidden: by.hidden || 0 }, reports: { link: rep.link || 0, steps: rep.steps || 0 } };
    }

    return { portalGlobalOn, portalSetGlobal, portalGuideFor: guideFor, portalReport: report, portalDeleteAll, portalAdminList: adminList, portalSaveGuide: saveGuide, portalDeleteGuide: deleteGuide, portalReadGuide: readGuideBody, portalAggregate, PORTAL_LIMITS: LIMITS };
};
module.exports.readGuideBody = readGuideBody;
module.exports.readSteps = readSteps;
module.exports.readNeeds = readNeeds;
module.exports.readNote = readNote;
module.exports.isStale = isStale;
module.exports.hostOf = hostOf;
module.exports.savedUrl = savedUrl;
module.exports.validDate = validDate;
module.exports.STEP_KINDS = STEP_KINDS;
module.exports.NEED_KEYS = NEED_KEYS;
module.exports.DEFAULT_STEPS = DEFAULT_STEPS;
module.exports.DEFAULT_NEEDS = DEFAULT_NEEDS;
module.exports.LIMITS = LIMITS;
