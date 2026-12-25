'use strict';
// ---------------------------------------------------------------------------
// MI BIBLIOTECA y ANÁLISIS (Daniel, 2026-12-24: «que cada usuario tenga su biblioteca con lo compartido y lo suyo… la persona que recibe paga el acceso»). Las tablas y las reglas.
//   · Lo compartido es una INVITACIÓN por persona (lib_shares): quién comparte (un negocio o una persona), qué (un análisis, un reporte o un archivo), qué ve y quién la activó.
//     La liga lleva un código al azar que solo se muestra al crearla: aquí se guarda su huella (sha256). Un código = una persona. Vence a los 14 días si nadie lo activa. Quien comparte puede «Quitar» y quien recibe puede sacarlo de su biblioteca.
//   · UN solo acceso («Mi biblioteca») abre TODO lo que le comparten a esa persona; sin él solo ve quién compartió, el nombre y la fecha.
//   · lib_reports = los reportes que la persona arma en «Análisis» (su tabla y su gráfico). lib_copies = las copias guardadas de lo compartido (solo si quien comparte lo permitió).
//   · Los interruptores de SGN (system_state), todos APAGADOS de fábrica: lib_enabled (Mi biblioteca), lib_storage_enabled (espacio propio), anl_enabled (Análisis) y lib_outside_enabled (un negocio comparte con alguien de fuera).
//   · Aquí no se cobra ni se mueve dinero: el mes de prueba y el contrato son los de siempre (endUmbralServicesDb.js).
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const data = require('./endLibraryData');

const SWITCHES = { library: 'lib_enabled', storage: 'lib_storage_enabled', analysis: 'anl_enabled', outside: 'lib_outside_enabled' };
const INVITE_DAYS = 14;
const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
const LIMITS = { label: 40, title: 80, invitesPerItem: 100, invitesOpen: 200, reports: 50, copies: 100, reportBytes: 2 * 1024 * 1024 };
const KINDS = ['analysis', 'report', 'file'];
const STORAGE_BYTES = 100 * 1024 * 1024 * 1024; // el espacio propio contratado (Daniel: 100 GB)
const STORAGE_MAX_FILES = 5000;

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const pid = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : 0; };
const oneLine = (raw, max) => Array.from(data.clean(typeof raw === 'string' ? raw : '')).slice(0, max).join('');
const hashOf = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
const json = (text, fallback) => { try { return JSON.parse(text); } catch { return fallback; } };

module.exports = function createEndLibraryDb(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS lib_shares (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            owner_type   TEXT NOT NULL CHECK (owner_type IN ('business', 'person')),
            owner_id     INTEGER NOT NULL,
            is_test      INTEGER NOT NULL DEFAULT 0,
            by_id        INTEGER NOT NULL DEFAULT 0,
            by_name      TEXT NOT NULL DEFAULT '',
            owner_label  TEXT NOT NULL DEFAULT '',
            kind         TEXT NOT NULL CHECK (kind IN ('analysis', 'report', 'file')),
            ref          INTEGER NOT NULL,
            title        TEXT NOT NULL,
            allow_copy   INTEGER NOT NULL DEFAULT 0,
            with_rows    INTEGER NOT NULL DEFAULT 0,
            chart        TEXT NOT NULL DEFAULT '',
            invite_label TEXT NOT NULL DEFAULT '',
            token_hash   TEXT NOT NULL UNIQUE,
            person_id    INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            created_at   TEXT NOT NULL,
            expires_at   TEXT NOT NULL,
            claimed_at   TEXT NOT NULL DEFAULT '',
            seen_at      TEXT NOT NULL DEFAULT '',
            revoked_at   TEXT NOT NULL DEFAULT '',
            removed_at   TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_lib_shares_person ON lib_shares (person_id);
        CREATE INDEX IF NOT EXISTS idx_lib_shares_owner ON lib_shares (owner_type, owner_id, kind, ref);
        CREATE TABLE IF NOT EXISTS lib_reports (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            title       TEXT NOT NULL,
            source_name TEXT NOT NULL DEFAULT '',
            columns     TEXT NOT NULL,
            rows        TEXT NOT NULL,
            row_count   INTEGER NOT NULL DEFAULT 0,
            chart       TEXT NOT NULL DEFAULT '',
            created_at  TEXT NOT NULL,
            updated_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lib_reports_person ON lib_reports (person_id);
        CREATE TABLE IF NOT EXISTS lib_copies (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            share_id   INTEGER NOT NULL DEFAULT 0,
            title      TEXT NOT NULL,
            from_label TEXT NOT NULL DEFAULT '',
            snapshot   TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lib_copies_person ON lib_copies (person_id);
        CREATE TRIGGER IF NOT EXISTS trg_lib_person_gone BEFORE DELETE ON ec_persons BEGIN
            DELETE FROM lib_shares WHERE owner_type = 'person' AND owner_id = OLD.id;
            UPDATE lib_shares SET person_id = NULL, removed_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE person_id = OLD.id;
        END;
    `);

    // ---- interruptores ----
    const readState = (key) => { const r = db.prepare('SELECT value FROM system_state WHERE key = ?').get(key); return r ? r.value : null; };
    const isOn = (name) => !!SWITCHES[name] && readState(SWITCHES[name]) === '1';
    function setOn(name, on) {
        if (!SWITCHES[name]) return false;
        db.prepare('INSERT INTO system_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(SWITCHES[name], on ? '1' : '0');
        return isOn(name);
    }

    // ---- invitaciones ----
    const statusOf = (r, now = Date.now()) => {
        if (r.revoked_at) return 'revoked';
        if (r.removed_at) return 'removed';
        if (r.claimed_at) return r.seen_at ? 'seen' : 'active';
        return Date.parse(r.expires_at) <= now ? 'expired' : 'pending';
    };
    const inviteView = (r) => ({
        id: r.id, label: r.invite_label, status: statusOf(r), allowCopy: !!r.allow_copy, withRows: !!r.with_rows,
        by: r.by_name, createdAt: r.created_at, claimedAt: r.claimed_at, seenAt: r.seen_at, expiresAt: r.expires_at,
    });

    // → { id, token } o { error: 'LABEL' | 'LIMIT' }
    function createShare(s) {
        const label = oneLine(s.label, LIMITS.label);
        if (!label) return { error: 'LABEL' };
        if (!KINDS.includes(s.kind) || !['business', 'person'].includes(s.ownerType) || !pid(s.ownerId) || !pid(s.ref)) return { error: 'NOT_FOUND' };
        const now = nowIso();
        // lo que sigue abierto: activado o todavía sin vencer (lo quitado no cuenta)
        const open = "revoked_at = '' AND removed_at = '' AND (claimed_at <> '' OR expires_at > ?)";
        const perItem = db.prepare(`SELECT COUNT(*) AS n FROM lib_shares WHERE owner_type = ? AND owner_id = ? AND kind = ? AND ref = ? AND ${open}`).get(s.ownerType, pid(s.ownerId), s.kind, pid(s.ref), now).n;
        if (perItem >= LIMITS.invitesPerItem) return { error: 'LIMIT' };
        if (s.ownerType === 'person') {
            const all = db.prepare(`SELECT COUNT(*) AS n FROM lib_shares WHERE owner_type = 'person' AND owner_id = ? AND ${open}`).get(pid(s.ownerId), now).n;
            if (all >= LIMITS.invitesOpen) return { error: 'LIMIT' };
        }
        const token = crypto.randomBytes(24).toString('base64url');
        const expires = new Date(Date.now() + INVITE_DAYS * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z');
        const id = db.prepare(`INSERT INTO lib_shares (owner_type, owner_id, is_test, by_id, by_name, owner_label, kind, ref, title, allow_copy, with_rows, chart, invite_label, token_hash, created_at, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
            s.ownerType, pid(s.ownerId), s.isTest ? 1 : 0, pid(s.byId), oneLine(s.byName, 80), oneLine(s.ownerLabel, 80), s.kind, pid(s.ref), oneLine(s.title, LIMITS.title) || '—',
            s.allowCopy ? 1 : 0, s.withRows ? 1 : 0, s.chart ? JSON.stringify(s.chart) : '', label, hashOf(token), now, expires).lastInsertRowid;
        return { id: Number(id), token, expiresAt: expires };
    }
    const shareRow = (id) => db.prepare('SELECT * FROM lib_shares WHERE id = ?').get(pid(id)) || null;

    // Activar una invitación. → { share } o { error: 'NOT_FOUND' | 'EXPIRED' | 'TAKEN' | 'OWN' }
    function claim(token, personId) {
        const who = pid(personId);
        if (!who || typeof token !== 'string' || !TOKEN_RE.test(token)) return { error: 'NOT_FOUND' };
        const r = db.prepare('SELECT * FROM lib_shares WHERE token_hash = ?').get(hashOf(token));
        if (!r || r.revoked_at) return { error: 'NOT_FOUND' };
        if (r.owner_type === 'person' && r.owner_id === who) return { error: 'OWN' };
        if (r.claimed_at) {
            if (r.person_id !== who) return { error: 'TAKEN' };
            if (r.removed_at) db.prepare("UPDATE lib_shares SET removed_at = '' WHERE id = ?").run(r.id); // la volvió a abrir
            return { share: shareRow(r.id), again: true };
        }
        if (Date.parse(r.expires_at) <= Date.now()) return { error: 'EXPIRED' };
        const done = db.prepare("UPDATE lib_shares SET person_id = ?, claimed_at = ? WHERE id = ? AND claimed_at = ''").run(who, nowIso(), r.id);
        if (!done.changes) return { error: 'TAKEN' };
        return { share: shareRow(r.id) };
    }
    // Lo que me comparten y sigue vivo. Si alguien me invitó dos veces a lo mismo, sale una vez (la más nueva)
    function sharedWithMe(personId) {
        const rows = db.prepare("SELECT * FROM lib_shares WHERE person_id = ? AND revoked_at = '' AND removed_at = '' AND claimed_at <> '' ORDER BY claimed_at DESC, id DESC LIMIT 500").all(pid(personId));
        const seen = new Set();
        return rows.filter((r) => { const k = `${r.owner_type}:${r.owner_id}:${r.kind}:${r.ref}`; if (seen.has(k)) return false; seen.add(k); return true; });
    }
    const receivedCount = (personId) => sharedWithMe(personId).length;
    const mineShare = (personId, id) => db.prepare("SELECT * FROM lib_shares WHERE id = ? AND person_id = ? AND revoked_at = '' AND removed_at = '' AND claimed_at <> ''").get(pid(id), pid(personId)) || null;
    function markSeen(id) { db.prepare("UPDATE lib_shares SET seen_at = ? WHERE id = ? AND seen_at = ''").run(nowIso(), pid(id)); }
    function dismiss(personId, id) {
        const r = mineShare(personId, id);
        if (!r) return false;
        db.prepare('UPDATE lib_shares SET removed_at = ? WHERE person_id = ? AND owner_type = ? AND owner_id = ? AND kind = ? AND ref = ?').run(nowIso(), pid(personId), r.owner_type, r.owner_id, r.kind, r.ref);
        return true;
    }
    // Las invitaciones de quien comparte (las quitadas ya no salen)
    function invitesOf(ownerType, ownerId, kind, ref, isTest = 0) {
        return db.prepare("SELECT * FROM lib_shares WHERE owner_type = ? AND owner_id = ? AND is_test = ? AND kind = ? AND ref = ? AND revoked_at = '' ORDER BY id DESC LIMIT 200")
            .all(ownerType, pid(ownerId), isTest ? 1 : 0, kind, pid(ref)).map(inviteView);
    }
    // → la fila quitada o null
    function revoke(ownerType, ownerId, id, isTest = 0) {
        const r = db.prepare("SELECT * FROM lib_shares WHERE id = ? AND owner_type = ? AND owner_id = ? AND is_test = ? AND revoked_at = ''").get(pid(id), ownerType, pid(ownerId), isTest ? 1 : 0);
        if (!r) return null;
        db.prepare('UPDATE lib_shares SET revoked_at = ? WHERE id = ?').run(nowIso(), r.id);
        return r;
    }
    // al borrar el original (un reporte o un archivo) sus invitaciones dejan de servir
    function revokeItem(ownerType, ownerId, kind, ref) {
        db.prepare("UPDATE lib_shares SET revoked_at = ? WHERE owner_type = ? AND owner_id = ? AND kind = ? AND ref = ? AND revoked_at = ''").run(nowIso(), ownerType, pid(ownerId), kind, pid(ref));
    }

    // ---- reportes de la persona («Análisis») ----
    const reportRow = (personId, id) => db.prepare('SELECT * FROM lib_reports WHERE id = ? AND person_id = ?').get(pid(id), pid(personId)) || null;
    const reportHead = (r) => ({ id: r.id, title: r.title, source: r.source_name, rows: r.row_count, createdAt: r.created_at, updatedAt: r.updated_at });
    const reportsOf = (personId) => db.prepare('SELECT id, title, source_name, row_count, created_at, updated_at FROM lib_reports WHERE person_id = ? ORDER BY updated_at DESC, id DESC LIMIT 200').all(pid(personId)).map(reportHead);
    function reportOf(personId, id) {
        const r = reportRow(personId, id);
        if (!r) return null;
        const columns = json(r.columns, []);
        const rows = json(r.rows, []);
        return { ...reportHead(r), columns, data: rows, chart: data.readChart(json(r.chart, {}), columns, rows) };
    }
    function createReport(personId, { title, sourceName, columns, rows }) {
        if (db.prepare('SELECT COUNT(*) AS n FROM lib_reports WHERE person_id = ?').get(pid(personId)).n >= LIMITS.reports) return { error: 'LIMIT' };
        const name = oneLine(title, LIMITS.title) || oneLine(String(sourceName || '').replace(/\.[a-z0-9]+$/i, ''), LIMITS.title);
        if (!name) return { error: 'TITLE' };
        const body = JSON.stringify(rows);
        if (body.length > LIMITS.reportBytes) return { error: 'FILE_BIG' };
        const now = nowIso();
        const id = db.prepare('INSERT INTO lib_reports (person_id, title, source_name, columns, rows, row_count, chart, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .run(pid(personId), name, oneLine(sourceName, 100), JSON.stringify(columns), body, rows.length, JSON.stringify(data.suggestChart(columns, rows)), now, now).lastInsertRowid;
        return { id: Number(id) };
    }
    function updateReport(personId, id, body) {
        const cur = reportOf(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        const b = body && typeof body === 'object' ? body : {};
        let { title, chart } = cur;
        if (b.title !== undefined) { title = oneLine(b.title, LIMITS.title); if (!title) return { error: 'TITLE' }; }
        if (b.chart !== undefined) chart = data.readChart(b.chart, cur.columns, cur.data);
        db.prepare('UPDATE lib_reports SET title = ?, chart = ?, updated_at = ? WHERE id = ? AND person_id = ?').run(title, JSON.stringify(chart), nowIso(), pid(id), pid(personId));
        return { ok: true };
    }
    function deleteReport(personId, id) {
        if (!db.prepare('DELETE FROM lib_reports WHERE id = ? AND person_id = ?').run(pid(id), pid(personId)).changes) return false;
        revokeItem('person', personId, 'report', id);
        return true;
    }

    // ---- copias guardadas ----
    const copiesOf = (personId) => db.prepare('SELECT id, title, from_label, created_at FROM lib_copies WHERE person_id = ? ORDER BY id DESC LIMIT 200').all(pid(personId))
        .map((r) => ({ id: r.id, title: r.title, from: r.from_label, createdAt: r.created_at }));
    function copyOf(personId, id) {
        const r = db.prepare('SELECT * FROM lib_copies WHERE id = ? AND person_id = ?').get(pid(id), pid(personId));
        return r ? { id: r.id, title: r.title, from: r.from_label, createdAt: r.created_at, view: json(r.snapshot, null) } : null;
    }
    function createCopy(personId, { shareId, title, from, view }) {
        const snapshot = JSON.stringify(view);
        if (snapshot.length > LIMITS.reportBytes) return { error: 'FILE_BIG' };
        const had = db.prepare('SELECT id FROM lib_copies WHERE person_id = ? AND share_id = ?').get(pid(personId), pid(shareId));
        if (had) { db.prepare('UPDATE lib_copies SET title = ?, from_label = ?, snapshot = ?, created_at = ? WHERE id = ?').run(oneLine(title, LIMITS.title), oneLine(from, 80), snapshot, nowIso(), had.id); return { id: had.id }; }
        if (db.prepare('SELECT COUNT(*) AS n FROM lib_copies WHERE person_id = ?').get(pid(personId)).n >= LIMITS.copies) return { error: 'LIMIT' };
        const id = db.prepare('INSERT INTO lib_copies (person_id, share_id, title, from_label, snapshot, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(pid(personId), pid(shareId), oneLine(title, LIMITS.title), oneLine(from, 80), snapshot, nowIso()).lastInsertRowid;
        return { id: Number(id) };
    }
    const deleteCopy = (personId, id) => db.prepare('DELETE FROM lib_copies WHERE id = ? AND person_id = ?').run(pid(id), pid(personId)).changes > 0;

    // ---- lo suyo: cuántos, descargar y borrar ----
    function dataCounts(personId) {
        const who = pid(personId);
        const reports = db.prepare('SELECT COUNT(*) AS n FROM lib_reports WHERE person_id = ?').get(who).n;
        const copies = db.prepare('SELECT COUNT(*) AS n FROM lib_copies WHERE person_id = ?').get(who).n;
        const sent = db.prepare("SELECT COUNT(*) AS n FROM lib_shares WHERE owner_type = 'person' AND owner_id = ? AND revoked_at = ''").get(who).n;
        const received = receivedCount(who);
        return { reports, copies, sent, received, total: reports + copies + sent + received };
    }
    function exportData(personId) {
        const who = pid(personId);
        return {
            reports: reportsOf(who).map((h) => { const r = reportOf(who, h.id); return { ...h, columns: r.columns.map((c) => c.name), data: r.data }; }),
            savedCopies: copiesOf(who).map((c) => copyOf(who, c.id)),
            sharedByMe: db.prepare("SELECT title, kind, invite_label, created_at, claimed_at FROM lib_shares WHERE owner_type = 'person' AND owner_id = ? AND revoked_at = ''").all(who)
                .map((r) => ({ title: r.title, kind: r.kind, for: r.invite_label, createdAt: r.created_at, activatedAt: r.claimed_at })),
            sharedWithMe: sharedWithMe(who).map((r) => ({ title: r.title, from: r.owner_label, kind: r.kind, activatedAt: r.claimed_at })),
        };
    }
    // «Borrar mis datos»: reportes, copias, lo que compartí (deja de servir) y lo que me compartieron sale de mi biblioteca. Los archivos se borran donde viven (endTrainFilesDb.js)
    function eraseAll(personId) {
        const who = pid(personId);
        const n = dataCounts(who);
        db.transaction(() => {
            db.prepare('DELETE FROM lib_reports WHERE person_id = ?').run(who);
            db.prepare('DELETE FROM lib_copies WHERE person_id = ?').run(who);
            db.prepare("DELETE FROM lib_shares WHERE owner_type = 'person' AND owner_id = ?").run(who);
            db.prepare("UPDATE lib_shares SET removed_at = ? WHERE person_id = ? AND removed_at = ''").run(nowIso(), who);
        })();
        return n;
    }

    return {
        LIMITS, INVITE_DAYS, STORAGE_BYTES, STORAGE_MAX_FILES, SWITCHES, isOn, setOn,
        createShare, claim, sharedWithMe, receivedCount, mineShare, shareRow, markSeen, dismiss, invitesOf, revoke, revokeItem, statusOf,
        reportsOf, reportOf, createReport, updateReport, deleteReport,
        copiesOf, copyOf, createCopy, deleteCopy,
        dataCounts, exportData, eraseAll,
    };
};
module.exports.SWITCHES = SWITCHES;
module.exports.TOKEN_RE = TOKEN_RE;
module.exports.STORAGE_BYTES = STORAGE_BYTES;
