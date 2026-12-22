'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · REGISTRO de la constancia de situación fiscal (Daniel, 2026-12-22: «me debe guardar los regímenes fiscales, todos los datos… y hacer un resguardo de la información
// como registro, ya que estos datos se actualizan constantemente»). endInvoicesDb.js lo carga con UNA línea, después de crear las razones sociales y antes del cifrado de arranque.
//   ec_inv_csf_versions  UNA VERSIÓN por cada constancia nueva de una razón social: TODOS sus datos (JSON CIFRADO), el ARCHIVO (PDF o foto, CIFRADO), de dónde salió, la fecha de emisión y de lectura, y QUÉ CAMBIÓ contra la
//                        versión anterior (solo códigos: «régimen agregado», «domicilio»…, jamás un dato). Se conservan las últimas 20 por razón social.
//   ec_inv_csf_pending   el archivo recién subido que ESPERA a que la persona guarde su razón social: en disco, CIFRADO, caduca a los 15 minutos (máximo 2 por persona). Así el servidor no sostiene archivos de 7 MB en memoria.
// Cifrado: la misma llave INVOICES_ENC_KEY (fieldCrypto.js, AES-256-GCM, AAD = tabla|columna|id). «¿Es la misma constancia?» se resuelve con una HUELLA CIEGA (HMAC) del contenido normalizado, sin la fecha de emisión,
// el origen ni el «sin verificar»: la misma constancia descargada otro día NO crea otra versión (solo se actualiza su fecha de lectura).
// Topes (cifras de SGN, no del SAT): 20 versiones por razón social; 60 MB de archivos por persona (pasado eso se borran los ARCHIVOS de las versiones más viejas, sus datos se quedan); 2 lecturas en espera por persona.
// SGN no valida la constancia ante el SAT: nada de esto dice «verificada».
// ---------------------------------------------------------------------------
const csr = require('./endConstanciaReader');

const VERSIONS_MAX = 20;
const FILES_MAX_BYTES = 60 * 1024 * 1024;
const PENDING_PER_PERSON = 2;
const PENDING_GLOBAL = 100;
const T = 'ec_inv_csf_versions';
const PT = 'ec_inv_csf_pending';

// ---- huella: el contenido de la constancia sin lo que cambia en cada descarga ----
const VOLATILE = new Set(['issuedOn', 'source', 'unverified']);
const normText = (v) => String(v === undefined || v === null ? '' : v).normalize('NFC').replace(/\s+/g, ' ').trim().toUpperCase();
function canonValue(v) {
    if (Array.isArray(v)) return v.map(canonValue);
    if (v && typeof v === 'object') { const out = {}; for (const k of Object.keys(v).sort()) if (!VOLATILE.has(k)) out[k] = canonValue(v[k]); return out; }
    if (typeof v === 'number' || typeof v === 'boolean') return v;
    return normText(v);
}
// Para el índice ciego (también lo usa el cifrado de arranque al rotar la llave): texto JSON → texto canónico ('' si no se entiende)
function canonText(dataText) {
    try { const o = JSON.parse(dataText); return o && typeof o === 'object' ? JSON.stringify(canonValue(o)) : ''; } catch { return ''; }
}

// ---- lo que se guarda de una lectura ----
// `read` es lo que entregó el lector (endConstancia.js). Se guarda TODO lo que trae; nada se inventa (lo que no se leyó va vacío).
function versionData(read) {
    const x = read.extra || {};
    return {
        v: 1, kind: read.kind || '', rfc: read.rfc ? read.rfc.value : '', name: read.name ? read.name.value : '', society: !!read.society, source: read.source || 'pdf', issuedOn: read.issuedOn || '', unverified: read.source !== 'pdf' || !!x.unverified,
        identification: { curp: x.curp || '', tradeName: x.tradeName || '', startedOn: x.startedOn || '', status: x.status || '', statusChangedOn: x.statusChangedOn || '', idcif: x.idcif || '', capitalRegime: x.capitalRegime || '' },
        address: { ...(x.address || {}) },
        regimes: (read.regimes || []).map((r) => ({ name: r.name, code: r.code || '', known: !!r.known, supported: !!r.supported, from: r.from || '', to: r.to || '' })),
        activities: (x.activities || []).map((a) => ({ order: a.order, name: a.name, percent: a.percent, from: a.from || '', to: a.to || '' })),
        obligations: (x.obligations || []).map((o) => ({ name: o.name, due: o.due || '', from: o.from || '', to: o.to || '' })),
    };
}

// ---- qué cambió contra la versión anterior: SOLO códigos (con cuántos, si cuenta) ----
const keyOfRegime = (r) => (r.code ? `c:${r.code}` : `n:${normText(r.name)}`);
const same = (a, b) => JSON.stringify(canonValue(a)) === JSON.stringify(canonValue(b));
function diffCodes(prev, next) {
    const out = [];
    if (normText(prev.name) !== normText(next.name)) out.push('name');
    if (!same(prev.address, next.address)) out.push('address');
    const pr = new Map((prev.regimes || []).map((r) => [keyOfRegime(r), r])); const nr = new Map((next.regimes || []).map((r) => [keyOfRegime(r), r]));
    const added = [...nr.keys()].filter((k) => !pr.has(k)).length; const removed = [...pr.keys()].filter((k) => !nr.has(k)).length;
    const dated = [...nr.keys()].filter((k) => pr.has(k) && (pr.get(k).from !== nr.get(k).from || pr.get(k).to !== nr.get(k).to)).length;
    if (added) out.push(`regime_added:${added}`);
    if (removed) out.push(`regime_removed:${removed}`);
    if (dated) out.push(`regime_dates:${dated}`);
    const pi = prev.identification || {}; const ni = next.identification || {};
    if (normText(pi.status) !== normText(ni.status) || pi.statusChangedOn !== ni.statusChangedOn) out.push('status');
    if (normText(pi.tradeName) !== normText(ni.tradeName)) out.push('trade_name');
    if (normText(pi.curp) !== normText(ni.curp)) out.push('curp');
    if (pi.startedOn !== ni.startedOn) out.push('started_on');
    if (normText(pi.capitalRegime) !== normText(ni.capitalRegime)) out.push('capital');
    if (!same(prev.activities, next.activities)) out.push('activities');
    if (!same(prev.obligations, next.obligations)) out.push('obligations');
    if (!out.length && !same(prev, next)) out.push('other');
    return out;
}
const parseCodes = (text) => String(text || '').split(',').filter(Boolean).map((c) => { const [code, n] = c.split(':'); return n ? { code, n: Number(n) || 0 } : { code }; });

function sniffExt(buf) {
    if (buf.length > 4 && buf.slice(0, 1024).includes('%PDF-')) return { ext: 'pdf', type: 'application/pdf' };
    if (buf[0] === 0xff && buf[1] === 0xd8) return { ext: 'jpg', type: 'image/jpeg' };
    if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', type: 'image/png' };
    if (buf.length > 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return { ext: 'webp', type: 'image/webp' };
    return { ext: 'bin', type: 'application/octet-stream' };
}

function createEndInvoicesCsfDb(db, { fc, AAD, blind, nowIso, pid }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ${T} (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            entity_id  INTEGER NOT NULL REFERENCES ec_inv_entities(id) ON DELETE CASCADE,
            issued_on  TEXT NOT NULL DEFAULT '',
            read_at    TEXT NOT NULL,
            source     TEXT NOT NULL CHECK (source IN ('pdf', 'foto')),
            data       TEXT NOT NULL DEFAULT '',
            data_idx   TEXT NOT NULL DEFAULT '',
            changes    TEXT NOT NULL DEFAULT '',
            regimes_n  INTEGER NOT NULL DEFAULT 0,
            file       BLOB,
            file_kind  TEXT NOT NULL DEFAULT '' CHECK (file_kind IN ('', 'pdf', 'image')),
            file_size  INTEGER NOT NULL DEFAULT 0,
            enc_kid    TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_csf_versions_entity ON ${T}(entity_id, id);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_csf_versions_person ON ${T}(person_id);
        CREATE TABLE IF NOT EXISTS ${PT} (
            read_id    TEXT PRIMARY KEY,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL CHECK (kind IN ('pdf', 'image')),
            size       INTEGER NOT NULL,
            file       BLOB NOT NULL,
            enc_kid    TEXT NOT NULL DEFAULT '',
            created_ms INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_csf_pending_person ON ${PT}(person_id, created_ms);
    `);
    const ttlMs = () => csr.limits.READ_TTL_MS;

    // ---- el archivo que espera (en disco, cifrado, caduca) ----
    function sweepPending(nowMs = Date.now()) {
        db.prepare(`DELETE FROM ${PT} WHERE created_ms < ?`).run(nowMs - ttlMs());
    }
    function putPending(personId, readId, buf, kind, nowMs = Date.now()) {
        sweepPending(nowMs);
        return db.transaction(() => {
            const mine = db.prepare(`SELECT read_id FROM ${PT} WHERE person_id = ? ORDER BY created_ms, rowid`).all(pid(personId));
            for (let i = 0; i <= mine.length - PENDING_PER_PERSON; i += 1) db.prepare(`DELETE FROM ${PT} WHERE read_id = ?`).run(mine[i].read_id);
            const total = db.prepare(`SELECT COUNT(*) AS n FROM ${PT}`).get().n;
            if (total >= PENDING_GLOBAL) db.prepare(`DELETE FROM ${PT} WHERE read_id IN (SELECT read_id FROM ${PT} ORDER BY created_ms, rowid LIMIT ?)`).run(total - PENDING_GLOBAL + 1);
            db.prepare(`INSERT INTO ${PT} (read_id, person_id, kind, size, file, enc_kid, created_ms) VALUES (?, ?, ?, ?, ?, ?, ?)`)
                .run(readId, pid(personId), kind === 'pdf' ? 'pdf' : 'image', buf.length, fc.sealBuf(buf, AAD(PT, 'file', readId)), fc.kid(), nowMs);
            return true;
        })();
    }
    function takePending(personId, readId, nowMs = Date.now()) {
        const r = db.prepare(`SELECT read_id, kind, size, file, created_ms FROM ${PT} WHERE read_id = ? AND person_id = ?`).get(String(readId || ''), pid(personId));
        if (!r) return null;
        if (nowMs - r.created_ms > ttlMs()) { db.prepare(`DELETE FROM ${PT} WHERE read_id = ?`).run(r.read_id); return null; }
        return { kind: r.kind, data: fc.openBuf(Buffer.from(r.file), AAD(PT, 'file', r.read_id)) };
    }
    const dropPending = (readId) => { db.prepare(`DELETE FROM ${PT} WHERE read_id = ?`).run(String(readId || '')); };
    const pendingCount = (personId) => db.prepare(`SELECT COUNT(*) AS n FROM ${PT} WHERE person_id = ?`).get(pid(personId)).n;

    // ---- las versiones ----
    const summaryOf = (r) => ({
        id: r.id, entityId: r.entity_id, issuedOn: r.issued_on, readAt: r.read_at, source: r.source, hasFile: !!r.file_size, fileKind: r.file_kind, fileSize: r.file_size, regimesN: r.regimes_n,
        changes: r.changes === 'first' ? [{ code: 'first' }] : parseCodes(r.changes), createdAt: r.created_at,
    });
    const COLS = 'id, entity_id, issued_on, read_at, source, regimes_n, changes, file_kind, file_size, created_at';
    const dataOf = (r) => JSON.parse(fc.open(r.data, AAD(T, 'data', r.id)));
    const latestRow = (entityId) => db.prepare(`SELECT ${COLS}, data, data_idx FROM ${T} WHERE entity_id = ? ORDER BY id DESC LIMIT 1`).get(Number(entityId) || 0);
    const listVersions = (personId, entityId) => db.prepare(`SELECT ${COLS} FROM ${T} WHERE person_id = ? AND entity_id = ? ORDER BY id DESC`).all(pid(personId), Number(entityId) || 0).map(summaryOf);
    const countsByEntity = (personId) => Object.fromEntries(db.prepare(`SELECT entity_id, COUNT(*) AS n FROM ${T} WHERE person_id = ? GROUP BY entity_id`).all(pid(personId)).map((r) => [r.entity_id, r.n]));
    function getVersion(personId, entityId, versionId) {
        const r = db.prepare(`SELECT ${COLS}, data FROM ${T} WHERE person_id = ? AND entity_id = ? AND id = ?`).get(pid(personId), Number(entityId) || 0, Number(versionId) || 0);
        return r ? { version: summaryOf(r), data: dataOf(r) } : null;
    }
    function getVersionFile(personId, entityId, versionId) {
        const r = db.prepare(`SELECT id, file, file_size FROM ${T} WHERE person_id = ? AND entity_id = ? AND id = ?`).get(pid(personId), Number(entityId) || 0, Number(versionId) || 0);
        if (!r || !r.file || !r.file_size) return null;
        const data = fc.openBuf(Buffer.from(r.file), AAD(T, 'file', r.id));
        return { data, ...sniffExt(data) };
    }
    function deleteVersion(personId, entityId, versionId) {
        const out = db.prepare(`DELETE FROM ${T} WHERE person_id = ? AND entity_id = ? AND id = ?`).run(pid(personId), Number(entityId) || 0, Number(versionId) || 0);
        return out.changes > 0;
    }
    // Lo que diría guardar esta lectura en esta razón social, SIN guardar nada: ¿es la misma que la última? ¿qué cambió?
    function compare(personId, entityId, read) {
        const data = versionData(read);
        const last = latestRow(entityId);
        if (!last) return { first: true, same: false, changes: [] };
        const idx = blind(personId, 'csf', canonText(JSON.stringify(data)));
        if (last.data_idx === idx) return { first: false, same: true, changes: [] };
        return { first: false, same: false, changes: parseCodes(diffCodes(dataOf(last), data).join(',')) };
    }
    const filesUsed = (personId) => db.prepare(`SELECT COALESCE(SUM(file_size), 0) AS n FROM ${T} WHERE person_id = ?`).get(pid(personId)).n;

    // Guarda UNA versión (llamar dentro de la misma transacción que crea o actualiza la razón social). Si es igual a la última: no crea otra y solo actualiza su fecha de lectura.
    function addVersion(personId, entityId, read, readId, nowMs = Date.now()) {
        const data = versionData(read);
        const text = JSON.stringify(data);
        const idx = blind(personId, 'csf', canonText(text));
        const last = latestRow(entityId);
        const now = nowIso();
        const pending = readId ? takePending(personId, readId, nowMs) : null;
        if (readId) dropPending(readId);
        if (last && last.data_idx === idx) {
            db.prepare(`UPDATE ${T} SET read_at = ? WHERE id = ?`).run(now, last.id);
            return { already: true, version: summaryOf({ ...last, read_at: now }), filesTrimmed: 0 };
        }
        const changes = last ? diffCodes(dataOf(last), data).join(',') : 'first';
        const id = db.prepare(`INSERT INTO ${T} (person_id, entity_id, issued_on, read_at, source, data, data_idx, changes, regimes_n, created_at) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?)`)
            .run(pid(personId), entityId, data.issuedOn || '', now, data.source === 'foto' ? 'foto' : 'pdf', idx, changes, data.regimes.length, now).lastInsertRowid;
        db.prepare(`UPDATE ${T} SET data = ?, enc_kid = ? WHERE id = ?`).run(fc.seal(text, AAD(T, 'data', id)), fc.kid(), id);
        if (pending) db.prepare(`UPDATE ${T} SET file = ?, file_kind = ?, file_size = ? WHERE id = ?`).run(fc.sealBuf(pending.data, AAD(T, 'file', id)), pending.kind, pending.data.length, id);
        // tope de versiones por razón social: se van las más viejas
        const all = db.prepare(`SELECT id FROM ${T} WHERE entity_id = ? ORDER BY id DESC`).all(entityId);
        for (let i = VERSIONS_MAX; i < all.length; i += 1) db.prepare(`DELETE FROM ${T} WHERE id = ?`).run(all[i].id);
        // tope de espacio de archivos por persona: se quitan los ARCHIVOS de las versiones más viejas (sus datos se quedan)
        let trimmed = 0; let used = filesUsed(personId);
        if (used > FILES_MAX_BYTES) {
            const olds = db.prepare(`SELECT id, file_size FROM ${T} WHERE person_id = ? AND file_size > 0 AND id <> ? ORDER BY id`).all(pid(personId), id);
            for (const o of olds) {
                if (used <= FILES_MAX_BYTES) break;
                db.prepare(`UPDATE ${T} SET file = NULL, file_size = 0, file_kind = '' WHERE id = ?`).run(o.id);
                used -= o.file_size; trimmed += 1;
            }
        }
        const row = db.prepare(`SELECT ${COLS} FROM ${T} WHERE id = ?`).get(id);
        return { already: false, version: summaryOf(row), filesTrimmed: trimmed };
    }

    // ---- «Mis datos», borrar y exportar ----
    const dataCount = (personId) => db.prepare(`SELECT COUNT(*) AS n FROM ${T} WHERE person_id = ?`).get(pid(personId)).n;
    function exportAll(personId) {
        return db.prepare(`SELECT ${COLS}, data, file FROM ${T} WHERE person_id = ? ORDER BY entity_id, id`).all(pid(personId)).map((r) => {
            const buf = r.file && r.file_size ? fc.openBuf(Buffer.from(r.file), AAD(T, 'file', r.id)) : null;
            return { entityId: r.entity_id, id: r.id, issuedOn: r.issued_on, readAt: r.read_at, source: r.source, changes: parseCodes(r.changes), data: dataOf(r), file: buf ? { data: buf, ...sniffExt(buf) } : null };
        });
    }
    function deleteAll(personId) {
        db.prepare(`DELETE FROM ${T} WHERE person_id = ?`).run(pid(personId));
        db.prepare(`DELETE FROM ${PT} WHERE person_id = ?`).run(pid(personId));
    }
    sweepPending(); // al arrancar: lo que caducó ya no está

    return {
        csfSweepPending: sweepPending, csfPutPending: putPending, csfPending: takePending, csfDropPending: dropPending, csfPendingCount: pendingCount,
        csfList: listVersions, csfCounts: countsByEntity, csfGet: getVersion, csfFile: getVersionFile, csfDelete: deleteVersion, csfCompare: compare, csfAdd: addVersion, csfFilesUsed: filesUsed,
        csfCount: dataCount, csfExport: exportAll, csfDeleteAll: deleteAll, csfLimits: { versions: VERSIONS_MAX, filesBytes: FILES_MAX_BYTES, pendingPerPerson: PENDING_PER_PERSON, pendingGlobal: PENDING_GLOBAL },
    };
}
module.exports = createEndInvoicesCsfDb;
module.exports.canonText = canonText;
module.exports.versionData = versionData;
module.exports.diffCodes = diffCodes;
module.exports.sniffExt = sniffExt;
module.exports.TABLES = { versions: T, pending: PT };
