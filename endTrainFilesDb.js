'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN · pieza 3 (2026-12-21): LA BASE de los archivos. Lo carga endTrainDb.js con UNA línea y mezcla sus funciones en `endTrain`.
//   ec_train_files       un archivo de UNA persona (su biblioteca): nombre, tipo REAL, tamaño, Personal/Laboral, carpeta (Videos, Documentos, Imágenes, Otros) y la llave en el almacenamiento (R2). Solo ella lo ve.
//                        `pending` = ya se pidió la liga de subida y falta confirmar; `ready` = ya se revisó su tipo y tamaño. Cuenta para el espacio de la persona (1 GB, sugerencia).
//   ec_train_file_links  dónde se usa un archivo: MATERIAL de una actividad (lo pone quien armó el plan; lo ven solo quienes responden de esa actividad) o ENTREGA (lo pone quien responde; lo ven solo ella y quien califica)
//   ec_train_plan_files  (2026-12-21, biblioteca ↔ capacitaciones) archivos que son material de TODO un plan: los ven quienes aceptaron ese plan abierto, desde cualquier actividad. Va aparte de ec_train_file_links porque ahí item_id apunta a una actividad.
//   ec_train_ext_certs   certificados de OTRAS instituciones (el archivo + nombre, institución, fecha y vigencia opcional). SIEMPRE «Sin verificar»: sin folio, sin QR, sin firma de SGN.
// Reglas (decisiones de Daniel, 2026-12-21): la biblioteca es PRIVADA de la persona (ningún negocio, administrador ni SGN la lee); un archivo de material no lo ve quien no responde de esa actividad; una entrega no la ve nadie más que quien califica.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const learn = require('./endLearn');
const kit = require('./endTrainFiles');

const AREAS = ['work', 'personal'];
const CERT_NAME_MAX = 80;
const MAX_EXT_CERTS = 100;
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

module.exports = function createEndTrainFiles(db, { pid, nowIso, mineItem, ownsPlan }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_train_files (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            name       TEXT NOT NULL,
            ext        TEXT NOT NULL,
            mime       TEXT NOT NULL,
            folder     TEXT NOT NULL,
            size       INTEGER NOT NULL DEFAULT 0,
            area       TEXT NOT NULL DEFAULT 'work',
            storage_key TEXT NOT NULL UNIQUE,
            status     TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_files_person ON ec_train_files(person_id, status);
        CREATE TABLE IF NOT EXISTS ec_train_file_links (
            file_id      INTEGER NOT NULL REFERENCES ec_train_files(id) ON DELETE CASCADE,
            kind         TEXT NOT NULL,
            item_id      INTEGER NOT NULL REFERENCES ec_train_items(id) ON DELETE CASCADE,
            recipient_id INTEGER NOT NULL DEFAULT 0,
            created_at   TEXT NOT NULL,
            PRIMARY KEY (file_id, kind, item_id, recipient_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_file_links_item ON ec_train_file_links(item_id, kind);
        CREATE TABLE IF NOT EXISTS ec_train_plan_files (
            file_id    INTEGER NOT NULL REFERENCES ec_train_files(id) ON DELETE CASCADE,
            plan_id    INTEGER NOT NULL REFERENCES ec_train_plans(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            PRIMARY KEY (file_id, plan_id)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_plan_files_plan ON ec_train_plan_files(plan_id);
        CREATE TABLE IF NOT EXISTS ec_train_ext_certs (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            file_id     INTEGER NOT NULL REFERENCES ec_train_files(id) ON DELETE CASCADE,
            name        TEXT NOT NULL,
            institution TEXT NOT NULL DEFAULT '',
            issued_on   TEXT NOT NULL,
            valid_until TEXT NOT NULL DEFAULT '',
            area        TEXT NOT NULL DEFAULT 'work',
            created_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_train_ext_certs_person ON ec_train_ext_certs(person_id, issued_on);
    `);

    let quotaResolver = null; // lo pone db.js: (personaId) → { quotaBytes, maxFiles } si tiene espacio propio, o null
    const view = (r) => ({ id: r.id, name: r.name, ext: r.ext, mime: r.mime, folder: r.folder, size: r.size, area: r.area, createdAt: r.created_at, inline: !!(kit.TYPES[kit.EXT_TO_KIND[r.ext]] || {}).inline, status: r.status });
    const ownRow = (personId, id) => db.prepare('SELECT * FROM ec_train_files WHERE id = ? AND person_id = ?').get(pid(id), pid(personId)) || null;

    // El espacio: TODAS las filas de la persona (listas y por confirmar) y, aparte, cuánto es de cada carpeta (Videos, Documentos, Imágenes, Otros); la suma de las carpetas es siempre `used`
    function usage(personId) {
        const r = db.prepare('SELECT COALESCE(SUM(size), 0) AS used, COUNT(*) AS n FROM ec_train_files WHERE person_id = ?').get(pid(personId));
        const byFolder = {}; kit.FOLDERS.forEach((k) => { byFolder[k] = { bytes: 0, n: 0 }; });
        db.prepare('SELECT folder, COALESCE(SUM(size), 0) AS bytes, COUNT(*) AS n FROM ec_train_files WHERE person_id = ? GROUP BY folder').all(pid(personId)).forEach((x) => {
            const k = byFolder[x.folder] ? x.folder : 'other';
            byFolder[k].bytes += x.bytes; byFolder[k].n += x.n;
        });
        const l = kit.limits();
        const own = quotaResolver ? quotaResolver(pid(personId)) : null; // «Mi biblioteca» (2026-12-24): quien contrató espacio propio tiene más
        return { used: r.used, count: r.n, quota: own ? Math.max(own.quotaBytes, l.quotaBytes) : l.quotaBytes, max: l.maxBytes, maxFiles: own ? Math.max(own.maxFiles, l.maxFiles) : l.maxFiles, maxMaterial: l.maxMaterial, maxPlanMaterial: l.maxPlanMaterial, byFolder };
    }
    // Las subidas que nunca se confirmaron (más de 2 horas): se descartan y se devuelven sus llaves para borrarlas del almacenamiento
    function purgeStale(personId) {
        const cut = new Date(Date.now() - kit.PENDING_TTL_MS).toISOString();
        const rows = db.prepare("SELECT id, storage_key FROM ec_train_files WHERE person_id = ? AND status = 'pending' AND created_at < ?").all(pid(personId), cut);
        rows.forEach((r) => db.prepare('DELETE FROM ec_train_files WHERE id = ?').run(r.id));
        return rows.map((r) => r.storage_key);
    }

    // PASO 1 de una subida: se valida lo que dice la persona (nombre, tamaño) y se reserva el espacio; el tipo REAL se revisa en el paso 2 (finishUpload) con los bytes ya subidos
    function startUpload(personId, { filename, size, area }) {
        const ext = kit.extOf(filename); const kind = kit.EXT_TO_KIND[ext];
        if (!kind) return { error: 'FILE_TYPE' };
        const n = typeof size === 'number' ? size : (typeof size === 'string' && /^\d{1,12}$/.test(size) ? Number(size) : NaN);
        if (!Number.isInteger(n) || n < 1) return { error: 'FILE_EMPTY' };
        const lim = kit.limits();
        if (n > lim.maxBytes) return { error: 'FILE_TOO_BIG', maxBytes: lim.maxBytes };
        const u = usage(personId);
        if (u.count >= u.maxFiles) return { error: 'TOO_MANY_FILES' };
        if (u.used + n > u.quota) return { error: 'QUOTA', used: u.used, quota: u.quota };
        const a = area === undefined || area === null || area === '' ? 'work' : area;
        if (!AREAS.includes(a)) return { error: 'FILE_AREA' };
        const t = kit.TYPES[kind];
        const canon = t.exts[0];
        const name = kit.cleanName(filename) || 'archivo';
        const key = `train/${pid(personId)}/${crypto.randomUUID()}.${canon}`;
        const now = nowIso();
        const id = db.prepare("INSERT INTO ec_train_files (person_id, name, ext, mime, folder, size, area, storage_key, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)").run(pid(personId), name, canon, t.mime, t.folder, n, a, key, now, now).lastInsertRowid;
        return { id, key, mime: t.mime, ext: canon, size: n };
    }
    const pendingOf = (personId, id) => db.prepare("SELECT * FROM ec_train_files WHERE id = ? AND person_id = ? AND status = 'pending'").get(pid(id), pid(personId)) || null;
    // PASO 2: ya revisado (tipo real, tamaño real): queda lista. `info` trae lo que decidió el servidor al leer los bytes.
    function finishUpload(personId, id, info) {
        const r = pendingOf(personId, id); if (!r) return { error: 'NOT_FOUND' };
        db.prepare("UPDATE ec_train_files SET status = 'ready', size = ?, ext = ?, mime = ?, folder = ?, updated_at = ? WHERE id = ?").run(info.size, info.ext, info.mime, info.folder, nowIso(), r.id);
        return { ok: true, file: view(ownRow(personId, id)) };
    }
    // Lo que no pasó la revisión (o la persona canceló): se borra la fila y se devuelve la llave para borrar el objeto
    function dropPending(personId, id) {
        const r = pendingOf(personId, id); if (!r) return null;
        db.prepare('DELETE FROM ec_train_files WHERE id = ?').run(r.id);
        return r.storage_key;
    }

    // DÓNDE se usa cada archivo mío como MATERIAL: de una actividad o de todo el plan (de mis planes, abiertos o ya cerrados). Los números de actividad son los de la pantalla (por orden dentro del plan).
    function usedInMap(personId) {
        const out = new Map(); const put = (fid, x) => { if (!out.has(fid)) out.set(fid, []); out.get(fid).push(x); };
        const nums = new Map();
        const numOf = (planId, itemId) => {
            if (!nums.has(planId)) { const m = new Map(); db.prepare('SELECT id FROM ec_train_items WHERE plan_id = ? ORDER BY pos, id').all(planId).forEach((r, i) => m.set(r.id, i + 1)); nums.set(planId, m); }
            return nums.get(planId).get(itemId) || 0;
        };
        db.prepare("SELECT l.file_id, i.id AS item_id, i.title, p.id AS plan_id, p.name, p.status FROM ec_train_file_links l JOIN ec_train_files f ON f.id = l.file_id JOIN ec_train_items i ON i.id = l.item_id JOIN ec_train_plans p ON p.id = i.plan_id WHERE l.kind = 'material' AND f.person_id = ? AND p.owner_id = ? ORDER BY p.id DESC, i.pos, i.id").all(pid(personId), pid(personId))
            .forEach((r) => put(r.file_id, { kind: 'item', planId: r.plan_id, plan: r.name, itemId: r.item_id, num: numOf(r.plan_id, r.item_id), title: r.title, closed: r.status !== 'open' }));
        db.prepare("SELECT pf.file_id, p.id AS plan_id, p.name, p.status FROM ec_train_plan_files pf JOIN ec_train_files f ON f.id = pf.file_id JOIN ec_train_plans p ON p.id = pf.plan_id WHERE f.person_id = ? AND p.owner_id = ? ORDER BY p.id DESC").all(pid(personId), pid(personId))
            .forEach((r) => put(r.file_id, { kind: 'plan', planId: r.plan_id, plan: r.name, itemId: 0, num: 0, title: '', closed: r.status !== 'open' }));
        return out;
    }
    function list(personId) {
        const rows = db.prepare("SELECT * FROM ec_train_files WHERE person_id = ? AND status = 'ready' ORDER BY created_at DESC, id DESC LIMIT 600").all(pid(personId));
        const ent = new Map(db.prepare("SELECT file_id, COUNT(*) AS n FROM ec_train_file_links WHERE kind = 'entrega' GROUP BY file_id").all().map((r) => [r.file_id, r.n]));
        const cert = new Set(db.prepare('SELECT file_id FROM ec_train_ext_certs WHERE person_id = ?').all(pid(personId)).map((r) => r.file_id));
        const used = usedInMap(personId);
        return { files: rows.map((r) => { const u = used.get(r.id) || []; return { ...view(r), usedIn: u, uses: { material: u.filter((x) => x.kind === 'item').length, plan: u.filter((x) => x.kind === 'plan').length, entrega: ent.get(r.id) || 0, cert: cert.has(r.id) } }; }), usage: usage(personId) };
    }
    function rename(personId, id, body) {
        const r = ownRow(personId, id); if (!r || r.status !== 'ready') return { error: 'NOT_FOUND' };
        const b = body && typeof body === 'object' ? body : {};
        let name = r.name; let area = r.area;
        if (b.name !== undefined) { name = kit.cleanName(b.name); if (!name) return { error: 'FILE_NAME' }; }
        if (b.area !== undefined) { if (!AREAS.includes(b.area)) return { error: 'FILE_AREA' }; area = b.area; }
        db.prepare('UPDATE ec_train_files SET name = ?, area = ?, updated_at = ? WHERE id = ?').run(name, area, nowIso(), r.id);
        return { ok: true, file: view(ownRow(personId, id)) };
    }
    // Borrar un archivo mío: se va de mi biblioteca, de las actividades donde era material y de mis certificados externos. Si está ENTREGADO y espera su calificación, no se puede quitar todavía.
    function remove(personId, id) {
        const r = ownRow(personId, id); if (!r) return { error: 'NOT_FOUND' };
        const busy = db.prepare("SELECT 1 FROM ec_train_file_links l JOIN ec_train_prog g ON g.item_id = l.item_id AND g.recipient_id = l.recipient_id WHERE l.file_id = ? AND l.kind = 'entrega' AND g.status = 'submitted' LIMIT 1").get(r.id);
        if (busy) return { error: 'IN_USE' };
        db.transaction(() => {
            db.prepare('DELETE FROM ec_train_ext_certs WHERE file_id = ?').run(r.id);
            db.prepare('DELETE FROM ec_train_file_links WHERE file_id = ?').run(r.id);
            db.prepare('DELETE FROM ec_train_plan_files WHERE file_id = ?').run(r.id);
            db.prepare('DELETE FROM ec_train_files WHERE id = ?').run(r.id);
        })();
        return { ok: true, key: r.storage_key };
    }

    // ---- MATERIAL de una actividad ----
    const fileBrief = (r) => ({ id: r.id, name: r.name, ext: r.ext, mime: r.mime, folder: r.folder, size: r.size, inline: !!(kit.TYPES[kit.EXT_TO_KIND[r.ext]] || {}).inline });
    const materialOf = (itemId) => db.prepare("SELECT f.* FROM ec_train_file_links l JOIN ec_train_files f ON f.id = l.file_id WHERE l.kind = 'material' AND l.item_id = ? AND f.status = 'ready' ORDER BY l.created_at, f.id").all(pid(itemId)).map(fileBrief);
    // Valida los archivos que quien arma el plan quiere adjuntar a una actividad: míos, ya listos, sin repetir y con tope
    function readMaterialIds(ownerId, raw, max) {
        if (raw === undefined || raw === null) return { ids: [] };
        if (!Array.isArray(raw) || raw.length > (max || kit.MAX_MATERIAL_PER_ITEM)) return { error: 'MATERIAL_FILE' };
        const ids = [];
        for (const v of raw) {
            const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\d{1,12}$/.test(v) ? Number(v) : 0);
            if (!Number.isInteger(n) || n < 1) return { error: 'MATERIAL_FILE' };
            const r = db.prepare("SELECT id FROM ec_train_files WHERE id = ? AND person_id = ? AND status = 'ready'").get(n, pid(ownerId));
            if (!r) return { error: 'MATERIAL_FILE' };
            if (!ids.includes(n)) ids.push(n);
        }
        return { ids };
    }
    const linkMaterial = (itemId, ids) => {
        db.prepare("DELETE FROM ec_train_file_links WHERE kind = 'material' AND item_id = ?").run(pid(itemId));
        const ins = db.prepare("INSERT OR IGNORE INTO ec_train_file_links (file_id, kind, item_id, recipient_id, created_at) VALUES (?, 'material', ?, 0, ?)");
        ids.forEach((fid) => ins.run(fid, pid(itemId), nowIso()));
    };
    // Cambiar el material de una actividad de MI plan ya armado
    function setMaterial(ownerId, planId, itemId, raw) {
        if (!ownsPlan(ownerId, planId)) return { error: 'NOT_FOUND' };
        const it = db.prepare('SELECT id FROM ec_train_items WHERE id = ? AND plan_id = ?').get(pid(itemId), pid(planId)); if (!it) return { error: 'NOT_FOUND' };
        const m = readMaterialIds(ownerId, raw); if (m.error) return m;
        db.transaction(() => linkMaterial(it.id, m.ids))();
        return { ok: true, material: materialOf(it.id) };
    }

    // ---- MATERIAL de TODO el plan (lo ven quienes aceptaron el plan, desde cualquier actividad) ----
    const planMaterialOf = (planId) => db.prepare("SELECT f.* FROM ec_train_plan_files pf JOIN ec_train_files f ON f.id = pf.file_id WHERE pf.plan_id = ? AND f.status = 'ready' ORDER BY pf.created_at, f.id").all(pid(planId)).map(fileBrief);
    const linkPlanMaterial = (planId, ids) => {
        db.prepare('DELETE FROM ec_train_plan_files WHERE plan_id = ?').run(pid(planId));
        const ins = db.prepare('INSERT OR IGNORE INTO ec_train_plan_files (file_id, plan_id, created_at) VALUES (?, ?, ?)');
        ids.forEach((fid) => ins.run(fid, pid(planId), nowIso()));
    };
    const openPlanOf = (ownerId, planId) => db.prepare("SELECT id FROM ec_train_plans WHERE id = ? AND owner_id = ? AND status = 'open'").get(pid(planId), pid(ownerId)) || null;
    // Cambiar el material de TODO mi plan (abierto): la lista completa de archivos mía y ya listos
    function setPlanMaterial(ownerId, planId, raw) {
        const pl = openPlanOf(ownerId, planId); if (!pl) return { error: 'NOT_FOUND' };
        const m = readMaterialIds(ownerId, raw, kit.MAX_MATERIAL_PER_PLAN); if (m.error) return m;
        db.transaction(() => linkPlanMaterial(pl.id, m.ids))();
        return { ok: true, material: planMaterialOf(pl.id) };
    }
    // LIGAR UN ARCHIVO de mi biblioteca a mis capacitaciones, de una sola vez: `items` = actividades donde es material, `plans` = planes donde es material de todo el plan.
    // Es el conjunto COMPLETO que se quiere dentro de mis planes ABIERTOS (lo que ya estaba y no viene, se quita). Lo de planes CERRADOS no se toca. Si algo no es mío, el mismo NOT_FOUND.
    function setFileLinks(ownerId, fileId, body) {
        const f = ownRow(ownerId, fileId); if (!f || f.status !== 'ready') return { error: 'NOT_FOUND' };
        const b = body && typeof body === 'object' ? body : {};
        const ids = (raw) => {
            if (raw === undefined || raw === null) return [];
            if (!Array.isArray(raw) || raw.length > 300) return null;
            const out = [];
            for (const v of raw) { const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\d{1,12}$/.test(v) ? Number(v) : 0); if (!Number.isInteger(n) || n < 1) return null; if (!out.includes(n)) out.push(n); }
            return out;
        };
        const wantItems = ids(b.items); const wantPlans = ids(b.plans);
        if (!wantItems || !wantPlans) return { error: 'LINK_BAD' };
        // cada actividad y cada plan deben ser MÍOS; uno cerrado no se puede cambiar (409), uno ajeno o que no existe = 404
        const itemRows = [];
        for (const iid of wantItems) {
            const r = db.prepare('SELECT i.id, i.plan_id, p.status FROM ec_train_items i JOIN ec_train_plans p ON p.id = i.plan_id WHERE i.id = ? AND p.owner_id = ?').get(iid, pid(ownerId));
            if (!r) return { error: 'NOT_FOUND' };
            if (r.status !== 'open') return { error: 'LINK_CLOSED' };
            itemRows.push(r);
        }
        for (const plid of wantPlans) {
            const r = db.prepare('SELECT id, status FROM ec_train_plans WHERE id = ? AND owner_id = ?').get(plid, pid(ownerId));
            if (!r) return { error: 'NOT_FOUND' };
            if (r.status !== 'open') return { error: 'LINK_CLOSED' };
        }
        const curItems = db.prepare("SELECT l.item_id FROM ec_train_file_links l JOIN ec_train_items i ON i.id = l.item_id JOIN ec_train_plans p ON p.id = i.plan_id WHERE l.kind = 'material' AND l.file_id = ? AND p.owner_id = ? AND p.status = 'open'").all(f.id, pid(ownerId)).map((r) => r.item_id);
        const curPlans = db.prepare("SELECT pf.plan_id FROM ec_train_plan_files pf JOIN ec_train_plans p ON p.id = pf.plan_id WHERE pf.file_id = ? AND p.owner_id = ? AND p.status = 'open'").all(f.id, pid(ownerId)).map((r) => r.plan_id);
        const addItems = wantItems.filter((x) => !curItems.includes(x)); const addPlans = wantPlans.filter((x) => !curPlans.includes(x));
        // los topes: 5 archivos por actividad y 10 por plan (solo cuenta lo que se AGREGA; lo que ya estaba no estorba)
        for (const iid of addItems) {
            const n = db.prepare("SELECT COUNT(DISTINCT l.file_id) AS n FROM ec_train_file_links l JOIN ec_train_files g ON g.id = l.file_id WHERE l.kind = 'material' AND l.item_id = ? AND g.status = 'ready'").get(iid).n;
            if (n >= kit.MAX_MATERIAL_PER_ITEM) return { error: 'LINK_CAP', itemId: iid };
        }
        for (const plid of addPlans) {
            const n = db.prepare("SELECT COUNT(*) AS n FROM ec_train_plan_files pf JOIN ec_train_files g ON g.id = pf.file_id WHERE pf.plan_id = ? AND g.status = 'ready'").get(plid).n;
            if (n >= kit.MAX_MATERIAL_PER_PLAN) return { error: 'LINK_CAP', planId: plid };
        }
        db.transaction(() => {
            const delI = db.prepare("DELETE FROM ec_train_file_links WHERE kind = 'material' AND file_id = ? AND item_id = ?");
            curItems.filter((x) => !wantItems.includes(x)).forEach((iid) => delI.run(f.id, iid));
            const insI = db.prepare("INSERT OR IGNORE INTO ec_train_file_links (file_id, kind, item_id, recipient_id, created_at) VALUES (?, 'material', ?, 0, ?)");
            addItems.forEach((iid) => insI.run(f.id, iid, nowIso()));
            const delP = db.prepare('DELETE FROM ec_train_plan_files WHERE file_id = ? AND plan_id = ?');
            curPlans.filter((x) => !wantPlans.includes(x)).forEach((plid) => delP.run(f.id, plid));
            const insP = db.prepare('INSERT OR IGNORE INTO ec_train_plan_files (file_id, plan_id, created_at) VALUES (?, ?, ?)');
            addPlans.forEach((plid) => insP.run(f.id, plid, nowIso()));
        })();
        const one = list(ownerId).files.find((x) => x.id === f.id) || null;
        return { ok: true, file: one };
    }

    // ---- ENTREGA de una actividad (archivo o video) ----
    const entregaOf = (itemId, recipientId) => {
        const r = db.prepare("SELECT f.* FROM ec_train_file_links l JOIN ec_train_files f ON f.id = l.file_id WHERE l.kind = 'entrega' AND l.item_id = ? AND l.recipient_id = ? AND f.status = 'ready'").get(pid(itemId), pid(recipientId));
        return r ? fileBrief(r) : null;
    };
    // El archivo que la persona quiere entregar: suyo, listo y del tipo que pide la actividad (archivo o video)
    function pickEntrega(recipientId, item, raw) {
        const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d{1,12}$/.test(raw) ? Number(raw) : 0);
        if (!Number.isInteger(n) || n < 1) return { error: 'ENTREGA_FILE' };
        const r = db.prepare("SELECT * FROM ec_train_files WHERE id = ? AND person_id = ? AND status = 'ready'").get(n, pid(recipientId));
        if (!r) return { error: 'ENTREGA_FILE' };
        if (!kit.entregaAccepts(item.entrega, r.folder)) return { error: 'ENTREGA_FILE_KIND' };
        return { id: r.id };
    }
    function linkEntrega(itemId, recipientId, fileId) {
        db.prepare("DELETE FROM ec_train_file_links WHERE kind = 'entrega' AND item_id = ? AND recipient_id = ?").run(pid(itemId), pid(recipientId));
        db.prepare("INSERT INTO ec_train_file_links (file_id, kind, item_id, recipient_id, created_at) VALUES (?, 'entrega', ?, ?, ?)").run(pid(fileId), pid(itemId), pid(recipientId), nowIso());
    }

    // ---- QUIÉN PUEDE LEER UN ARCHIVO (la única puerta para pedir su liga de lectura) ----
    //   · su dueña (biblioteca) · material: quienes RESPONDEN de la actividad (aceptaron el plan abierto y la actividad no está bloqueada para ellas)
    //   · entrega: quien califica (quien armó el plan, solo de actividades con revisión y de personas que ACEPTARON) y quien la entregó. Nadie más.
    function canRead(personId, fileId) {
        const f = db.prepare("SELECT * FROM ec_train_files WHERE id = ? AND status = 'ready'").get(pid(fileId)); if (!f) return null;
        if (f.person_id === pid(personId)) return { file: f, as: 'owner' };
        // material de TODO un plan: quien lo aceptó (y el plan sigue abierto)
        const wide = db.prepare("SELECT 1 FROM ec_train_plan_files pf JOIN ec_train_plans p ON p.id = pf.plan_id JOIN ec_train_assign a ON a.plan_id = p.id WHERE pf.file_id = ? AND p.status = 'open' AND p.owner_id = ? AND a.recipient_id = ? AND a.status = 'accepted' LIMIT 1").get(f.id, f.person_id, pid(personId));
        if (wide) return { file: f, as: 'recipient' };
        const links = db.prepare('SELECT kind, item_id, recipient_id FROM ec_train_file_links WHERE file_id = ?').all(f.id);
        for (const l of links) {
            if (l.kind === 'material') {
                const m = mineItem(personId, l.item_id);
                if (!m.error && !m.ctx.lockOf(m.item, pid(personId))) return { file: f, as: 'recipient' };
            } else if (l.kind === 'entrega') {
                const g = db.prepare("SELECT 1 FROM ec_train_items i JOIN ec_train_plans p ON p.id = i.plan_id JOIN ec_train_assign a ON a.plan_id = p.id WHERE i.id = ? AND i.eval = 'review' AND p.status = 'open' AND p.owner_id = ? AND a.recipient_id = ? AND a.status = 'accepted' AND a.recipient_id <> a.owner_id").get(l.item_id, pid(personId), l.recipient_id);
                if (g) return { file: f, as: 'grader' };
            }
        }
        return null;
    }

    // ---- CERTIFICADOS DE OTRAS INSTITUCIONES (siempre «Sin verificar») ----
    const extView = (r) => ({ id: r.id, name: r.name, institution: r.institution, issuedOn: r.issued_on, validUntil: r.valid_until || '', area: r.area, createdAt: r.created_at, file: r.fid ? { id: r.fid, name: r.fname, ext: r.fext, mime: r.fmime, folder: r.ffolder, size: r.fsize, inline: !!(kit.TYPES[kit.EXT_TO_KIND[r.fext]] || {}).inline } : null });
    const EXT_SELECT = 'SELECT c.*, f.id AS fid, f.name AS fname, f.ext AS fext, f.mime AS fmime, f.folder AS ffolder, f.size AS fsize FROM ec_train_ext_certs c LEFT JOIN ec_train_files f ON f.id = c.file_id';
    const listExt = (personId) => db.prepare(`${EXT_SELECT} WHERE c.person_id = ? ORDER BY c.issued_on DESC, c.id DESC LIMIT 200`).all(pid(personId)).map(extView);
    function readExt(body, personId) {
        const b = body && typeof body === 'object' ? body : {};
        const name = learn.cleanText(b.name, CERT_NAME_MAX, { required: true }); if (name.code) return { error: 'EXT_NAME' };
        const inst = learn.cleanText(b.institution, kit.INSTITUTION_MAX, { required: true }); if (inst.code) return { error: 'EXT_INSTITUTION' };
        const issued = typeof b.issuedOn === 'string' ? b.issuedOn.trim() : '';
        if (!isDay(issued)) return { error: 'EXT_DATE' };
        const valid = b.validUntil === undefined || b.validUntil === null ? '' : String(b.validUntil).trim();
        if (valid && (!isDay(valid) || valid < issued)) return { error: 'EXT_VALID' };
        const area = b.area === undefined || b.area === null || b.area === '' ? 'work' : b.area;
        if (!AREAS.includes(area)) return { error: 'FILE_AREA' };
        const m = readMaterialIds(personId, [b.fileId]); if (m.error) return { error: 'EXT_FILE' };
        return { name: name.text, institution: inst.text, issuedOn: issued, validUntil: valid, area, fileId: m.ids[0] };
    }
    function addExt(personId, body) {
        const p = readExt(body, personId); if (p.error) return p;
        if (db.prepare('SELECT COUNT(*) AS n FROM ec_train_ext_certs WHERE person_id = ?').get(pid(personId)).n >= MAX_EXT_CERTS) return { error: 'TOO_MANY_EXT' };
        const id = db.prepare('INSERT INTO ec_train_ext_certs (person_id, file_id, name, institution, issued_on, valid_until, area, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(pid(personId), p.fileId, p.name, p.institution, p.issuedOn, p.validUntil, p.area, nowIso()).lastInsertRowid;
        return { ok: true, id };
    }
    function updateExt(personId, id, body) {
        const r = db.prepare('SELECT id FROM ec_train_ext_certs WHERE id = ? AND person_id = ?').get(pid(id), pid(personId)); if (!r) return { error: 'NOT_FOUND' };
        const p = readExt(body, personId); if (p.error) return p;
        db.prepare('UPDATE ec_train_ext_certs SET file_id = ?, name = ?, institution = ?, issued_on = ?, valid_until = ?, area = ? WHERE id = ?').run(p.fileId, p.name, p.institution, p.issuedOn, p.validUntil, p.area, r.id);
        return { ok: true };
    }
    function deleteExt(personId, id) {
        const r = db.prepare('DELETE FROM ec_train_ext_certs WHERE id = ? AND person_id = ?').run(pid(id), pid(personId));
        return r.changes ? { ok: true } : { error: 'NOT_FOUND' };
    }

    // ---- «Mis datos»: contar, exportar (SOLO la lista, nunca los bytes) y borrar ----
    const counts = (personId) => ({ files: db.prepare("SELECT COUNT(*) AS n FROM ec_train_files WHERE person_id = ? AND status = 'ready'").get(pid(personId)).n, extCerts: db.prepare('SELECT COUNT(*) AS n FROM ec_train_ext_certs WHERE person_id = ?').get(pid(personId)).n });
    const exportFiles = (personId) => ({ files: list(personId).files.map((f) => ({ name: f.name, ext: f.ext, folder: f.folder, area: f.area, size: f.size, createdAt: f.createdAt, usedIn: f.usedIn.map((u) => ({ plan: u.plan, num: u.num, title: u.title })) })), extCerts: listExt(personId) });
    const keysOf = (personId) => db.prepare('SELECT storage_key FROM ec_train_files WHERE person_id = ?').all(pid(personId)).map((r) => r.storage_key);
    // Borra las filas y devuelve las llaves para que quien llama las quite del almacenamiento (en su propia transacción: db.transaction anida bien)
    function eraseFiles(personId) {
        const keys = keysOf(personId);
        db.prepare('DELETE FROM ec_train_ext_certs WHERE person_id = ?').run(pid(personId));
        db.prepare('DELETE FROM ec_train_file_links WHERE file_id IN (SELECT id FROM ec_train_files WHERE person_id = ?)').run(pid(personId));
        db.prepare('DELETE FROM ec_train_plan_files WHERE file_id IN (SELECT id FROM ec_train_files WHERE person_id = ?)').run(pid(personId));
        db.prepare('DELETE FROM ec_train_files WHERE person_id = ?').run(pid(personId));
        return keys;
    }

    return { setQuotaResolver: (fn) => { quotaResolver = fn; }, filesUsage: usage, purgeStaleFiles: purgeStale, startUpload, pendingOf, finishUpload, dropPending, listFiles: list, renameFile: rename, removeFile: remove, fileRow: ownRow, materialOf, readMaterialIds, linkMaterial, setMaterial, planMaterialOf, linkPlanMaterial, setPlanMaterial, setFileLinks, entregaOf, pickEntrega, linkEntrega, canReadFile: canRead, listExt, addExt, updateExt, deleteExt, fileCounts: counts, exportFiles, fileKeysOf: keysOf, eraseFiles, fileBrief };
};
