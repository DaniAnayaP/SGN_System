'use strict';
// ---------------------------------------------------------------------------
// CHECADOR «MI EQUIPO» · FOTO AL CHECAR (Daniel, 2026-12-29: «En checador se puede agregar tomar la foto de checada, del rostro?... Y si no coincide, mandar una alerta?»; «Sí, constrúyelo… con las recomendaciones en privacidad»).
// La foto la revisa UNA PERSONA (quien administra el grupo): no hay comparación automática ni reconocimiento facial. Tres llaves, y las tres NACEN apagadas:
//   1. SGN: system_state.chk_team_photo_enabled (además del interruptor del Checador de equipo y de la llave CHECADOR_ENC_KEY)
//   2. quien administra el grupo: chkt_groups.photo_on («Pedir foto al checar»)
//   3. cada integrante: su «Acepto» (chkt_faces). Sin él, o sin cámara, o sin señal, la checada SE GUARDA igual, marcada «Sin foto»: nunca se bloquea ni se rechaza.
// Tablas: chkt_faces (permiso + foto de referencia cifrada) · chkt_photos (la foto de una checada, cifrada) · chkt_punches.photo ('' no se pedía | 'none' sin foto | 'yes' con foto) y .photo_review ('' sin revisar | 'ok' | 'no' «No coincide»; jamás borra la checada).
// Se borran: al retirar el permiso, al salir o quitarlo del grupo, al borrar la cuenta o sus datos, al borrar el grupo, al deshacer la checada y a los RETENTION_DAYS días [POR CONFIRMAR con el abogado].
// La foto de referencia vive mientras dé permiso y siga en el grupo (si venciera, no habría con qué comparar).
// Las fotos nunca van en exportaciones, reportes, avisos ni registros: ahí solo «Con foto / Sin foto / No coincide».
// ---------------------------------------------------------------------------
const base = require('./endChecadorDb'); // solo las funciones sueltas de fecha

const { localOf, hhmm, addDays } = base;
const SWITCH_KEY = 'chk_team_photo_enabled';
const CONSENT_VERSION = 1;
const RETENTION_DAYS = 30;
const PENDING_DAYS = 7; // cuántos días atrás sigue saliendo «Revisa una checada»
const NOTICE_DAYS = 14; // cuánto dura el aviso de la campana
const UPLOAD_MS = 15 * 60000; // la foto solo se pega a una checada recién recibida
const DAY_MS = 86400000;
const PREFIX = 'data:image/jpeg;base64,';
const MAX_BYTES = 90 * 1024;
const MIN_BYTES = 500;
const MIN_SIDE = 64;
const MAX_SIDE = 1024;
const SOF = new Set([0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF]);
const isoOf = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

// Recorre los segmentos del JPEG: comprueba que sea una imagen de tamaño razonable y QUITA los datos de la cámara (EXIF, ubicación, comentarios). null = no es una imagen que aceptemos.
function cleanJpeg(buf, lim = { min: MIN_SIDE, max: MAX_SIDE }) {
    const n = buf.length;
    if (n < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8 || buf[n - 2] !== 0xFF || buf[n - 1] !== 0xD9) return null;
    const keep = [buf.subarray(0, 2)]; let i = 2; let sized = false;
    while (i + 4 <= n) {
        if (buf[i] !== 0xFF) return null;
        const marker = buf[i + 1];
        if (marker === 0xFF) { i += 1; continue; }
        if (marker === 0xDA) { if (!sized) return null; keep.push(buf.subarray(i)); return Buffer.concat(keep); }
        if (marker <= 0x01 || (marker >= 0xD0 && marker <= 0xD9)) return null;
        const len = buf.readUInt16BE(i + 2);
        if (len < 2 || i + 2 + len > n) return null;
        if (SOF.has(marker)) {
            if (len < 8) return null;
            const h = buf.readUInt16BE(i + 5); const w = buf.readUInt16BE(i + 7);
            if (h < lim.min || w < lim.min || h > lim.max || w > lim.max) return null;
            sized = true;
        }
        if (!((marker >= 0xE1 && marker <= 0xEF) || marker === 0xFE)) keep.push(buf.subarray(i, i + 2 + len));
        i += 2 + len;
    }
    return null;
}
// «data:image/jpeg;base64,…» → los bytes limpios, o null
function readJpeg(dataUrl) {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PREFIX) || dataUrl.length > PREFIX.length + Math.ceil(MAX_BYTES / 3) * 4) return null;
    const b64 = dataUrl.slice(PREFIX.length);
    if (b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
    const buf = Buffer.from(b64, 'base64');
    if (buf.length < MIN_BYTES || buf.length > MAX_BYTES) return null;
    return cleanJpeg(buf);
}

module.exports = function createEndChecadorPhotoDb(db, { fc, readSetting, writeSetting, teamEnabled, addColumns }) {
    addColumns(db, 'chkt_groups', [['photo_on', 'INTEGER NOT NULL DEFAULT 0']]);
    addColumns(db, 'chkt_punches', [['photo', "TEXT NOT NULL DEFAULT ''"], ['photo_review', "TEXT NOT NULL DEFAULT ''"], ['photo_review_at', "TEXT NOT NULL DEFAULT ''"]]);
    db.exec(`
        CREATE TABLE IF NOT EXISTS chkt_faces (
            member_id    INTEGER PRIMARY KEY REFERENCES chkt_members(id) ON DELETE CASCADE,
            state        TEXT NOT NULL CHECK (state IN ('accepted', 'declined')),
            version      INTEGER NOT NULL DEFAULT 1,
            answered_at  TEXT NOT NULL,
            ref          BLOB,
            ref_at       TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS chkt_photos (
            punch_id   INTEGER PRIMARY KEY REFERENCES chkt_punches(id) ON DELETE CASCADE,
            member_id  INTEGER NOT NULL REFERENCES chkt_members(id) ON DELETE CASCADE,
            img        BLOB NOT NULL,
            taken_at   TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_chkt_photos_member ON chkt_photos(member_id);
        CREATE INDEX IF NOT EXISTS idx_chkt_photos_taken ON chkt_photos(taken_at);
    `);

    const refAad = (mid) => `chkt_faces|ref|${mid}`;
    const shotAad = (pid) => `chkt_photos|img|${pid}`;
    const nowIso = () => isoOf(Date.now());
    const switchOn = () => readSetting(SWITCH_KEY) === '1';
    function setSwitch(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return switchOn(); }
    const available = () => switchOn() && teamEnabled() && fc.ready();
    const activeFor = (gid) => { if (!available()) return false; const g = db.prepare('SELECT photo_on FROM chkt_groups WHERE id = ?').get(gid); return !!(g && g.photo_on); };
    const cutoff = (nowMs) => isoOf(nowMs - RETENTION_DAYS * DAY_MS);
    const purge = (nowMs = Date.now()) => db.prepare('DELETE FROM chkt_photos WHERE taken_at < ?').run(cutoff(nowMs)).changes;
    const faceRow = (mid) => db.prepare('SELECT * FROM chkt_faces WHERE member_id = ?').get(mid) || null;
    const faceInfo = (mid) => { const r = faceRow(mid); return { state: r ? r.state : '', answeredAt: r ? r.answered_at : '', refAt: r && r.ref ? r.ref_at : '' }; };
    // lo que acompaña al estado de quien checa (solo con la función abierta; apagada, NADA)
    function memberInfo(m) {
        if (!available()) return {};
        const on = activeFor(m.group_id); const state = faceInfo(m.id).state;
        return on || state ? { photo: { on, state } } : {};
    }
    const dataUrl = (sealed, aad) => { if (!sealed || !fc.ready()) return ''; try { return PREFIX + fc.openBuf(sealed, aad).toString('base64'); } catch { return ''; } };
    const notFound = { error: 'CHKT_NOT_FOUND', status: 404 };

    function setGroup(g, on) {
        if (!available()) return { error: 'CHKT_PHOTO_OFF', status: 403 };
        db.prepare('UPDATE chkt_groups SET photo_on = ?, updated_at = ? WHERE id = ?').run(on ? 1 : 0, nowIso(), g.id);
        return { ok: true, photo: { on: !!on } };
    }

    // ------------------------------------------------------------------ el integrante
    function accept(m, img) {
        if (!activeFor(m.group_id)) return { error: 'CHKT_PHOTO_OFF', status: 403 };
        const buf = readJpeg(img); if (!buf) return { error: 'CHKT_PHOTO_BAD', status: 400 };
        const now = nowIso();
        db.prepare(`INSERT INTO chkt_faces (member_id, state, version, answered_at, ref, ref_at) VALUES (?, 'accepted', ?, ?, ?, ?)
            ON CONFLICT(member_id) DO UPDATE SET state = 'accepted', version = excluded.version, answered_at = excluded.answered_at, ref = excluded.ref, ref_at = excluded.ref_at`).run(m.id, CONSENT_VERSION, now, fc.sealBuf(buf, refAad(m.id)), now);
        return { ok: true, ...faceInfo(m.id) };
    }
    // «No, gracias» y «Retirar mi permiso» son lo mismo: se borran la foto de referencia y las de sus checadas (las checadas y sus horas quedan)
    function withdraw(m) {
        db.transaction(() => {
            db.prepare('DELETE FROM chkt_photos WHERE member_id = ?').run(m.id);
            db.prepare(`INSERT INTO chkt_faces (member_id, state, version, answered_at, ref, ref_at) VALUES (?, 'declined', ?, ?, NULL, '')
                ON CONFLICT(member_id) DO UPDATE SET state = 'declined', answered_at = excluded.answered_at, ref = NULL, ref_at = ''`).run(m.id, CONSENT_VERSION, nowIso());
        })();
        return { ok: true, ...faceInfo(m.id) };
    }
    // al recibir una Entrada o una Salida de un grupo que pide foto, nace «Sin foto»; si luego llega la foto, cambia a «Con foto»
    function markPunch(gid, kind, punchId) { if ((kind === 'in' || kind === 'out') && activeFor(gid)) db.prepare("UPDATE chkt_punches SET photo = 'none' WHERE id = ?").run(punchId); }
    function attach(m, punchId, img, nowMs = Date.now()) {
        if (!activeFor(m.group_id)) return { error: 'CHKT_PHOTO_OFF', status: 403 };
        const f = faceRow(m.id); if (!f || f.state !== 'accepted') return { error: 'CHKT_PHOTO_CONSENT', status: 409 };
        const p = db.prepare("SELECT * FROM chkt_punches WHERE id = ? AND member_id = ? AND voided_at = '' AND kind IN ('in', 'out')").get(punchId, m.id);
        if (!p) return notFound;
        if (p.photo !== 'none' || nowMs - Date.parse(p.received_at) > UPLOAD_MS) return { error: 'CHKT_PHOTO_LATE', status: 409 };
        const buf = readJpeg(img); if (!buf) return { error: 'CHKT_PHOTO_BAD', status: 400 };
        db.transaction(() => {
            const taken = isoOf(nowMs);
            db.prepare('INSERT OR REPLACE INTO chkt_photos (punch_id, member_id, img, taken_at) VALUES (?, ?, ?, ?)').run(p.id, m.id, fc.sealBuf(buf, shotAad(p.id)), taken);
            db.prepare("UPDATE chkt_punches SET photo = 'yes' WHERE id = ?").run(p.id);
            // si es la MISMA imagen que acaba de quedar como «Su foto» (la primera vez), se anota con la misma hora: quien revisa debe saber que no hay contra qué comparar
            let ref = null; try { ref = f.ref ? fc.openBuf(f.ref, refAad(m.id)) : null; } catch { /* no abre: no se marca */ }
            if (ref && ref.equals(buf)) db.prepare('UPDATE chkt_faces SET ref_at = ? WHERE member_id = ?').run(taken, m.id);
        })();
        return { ok: true, punchId: p.id, photo: 'yes' };
    }
    // sus checadas señaladas de los últimos 30 días (para que la persona lo vea)
    const flaggedOf = (m, nowMs = Date.now()) => db.prepare("SELECT id, kind, local_date, at_utc, tz_min FROM chkt_punches WHERE member_id = ? AND voided_at = '' AND photo_review = 'no' AND at_utc >= ? ORDER BY at_utc DESC LIMIT 20").all(m.id, cutoff(nowMs))
        .map((r) => ({ punchId: r.id, kind: r.kind, date: r.local_date, time: hhmm(localOf(Date.parse(r.at_utc), r.tz_min).min) }));

    // ------------------------------------------------------------------ borrados
    function wipeMember(mid) { db.prepare('DELETE FROM chkt_photos WHERE member_id = ?').run(mid); db.prepare('DELETE FROM chkt_faces WHERE member_id = ?').run(mid); }
    const wipeGroup = (gid) => db.prepare('SELECT id FROM chkt_members WHERE group_id = ?').all(gid).forEach((r) => wipeMember(r.id));
    function wipePunch(punchId) { db.prepare('DELETE FROM chkt_photos WHERE punch_id = ?').run(punchId); db.prepare("UPDATE chkt_punches SET photo = '', photo_review = '', photo_review_at = '' WHERE id = ?").run(punchId); }

    // ------------------------------------------------------------------ quien administra (quien llama ya comprobó que el grupo `g` es suyo)
    const SEL = `SELECT p.id, p.member_id, p.kind, p.local_date, p.at_utc, p.tz_min, p.photo, p.photo_review, m.label, f.ref_at,
        EXISTS (SELECT 1 FROM chkt_photos x WHERE x.punch_id = p.id AND x.taken_at >= @cut) AS has_img,
        (SELECT x.taken_at FROM chkt_photos x WHERE x.punch_id = p.id) AS taken_at
        FROM chkt_punches p JOIN chkt_members m ON m.id = p.member_id LEFT JOIN chkt_faces f ON f.member_id = p.member_id
        WHERE p.group_id = @gid AND p.voided_at = '' AND m.state = 'active' AND p.photo <> ''`;
    const rowView = (r) => ({ punchId: r.id, memberId: r.member_id, label: r.label, kind: r.kind, date: r.local_date, time: hhmm(localOf(Date.parse(r.at_utc), r.tz_min).min), photo: r.photo, review: r.photo_review, hasImg: !!r.has_img, refAt: r.ref_at || '', first: !!(r.ref_at && r.taken_at === r.ref_at) }); // first: esa misma foto quedó como «Su foto»
    function board(g, today, nowMs = Date.now()) {
        purge(nowMs);
        const args = { gid: g.id, cut: cutoff(nowMs), today, since: addDays(today, 1 - PENDING_DAYS) };
        const list = db.prepare(`${SEL} AND p.local_date = @today ORDER BY p.at_utc DESC, p.id DESC LIMIT 100`).all(args).map(rowView);
        const pending = db.prepare(`${SEL} AND p.photo_review = '' AND p.local_date >= @since AND has_img ORDER BY p.at_utc DESC, p.id DESC LIMIT 30`).all(args).map(rowView);
        const flagged = db.prepare(`${SEL} AND p.photo_review = 'no' AND p.local_date <> @today AND has_img ORDER BY p.at_utc DESC, p.id DESC LIMIT 20`).all(args).map(rowView);
        return { today, on: !!g.photo_on, days: RETENTION_DAYS, list, pending, flagged };
    }
    function punchImage(g, punchId, nowMs = Date.now()) {
        const r = db.prepare("SELECT x.punch_id AS id, x.img AS img FROM chkt_photos x JOIN chkt_punches p ON p.id = x.punch_id JOIN chkt_members m ON m.id = p.member_id WHERE x.punch_id = ? AND p.group_id = ? AND p.voided_at = '' AND m.state = 'active' AND x.taken_at >= ?").get(punchId, g.id, cutoff(nowMs));
        const img = r ? dataUrl(r.img, shotAad(r.id)) : '';
        return img ? { img } : notFound;
    }
    function refImage(gid, mid) {
        const r = db.prepare("SELECT f.member_id AS id, f.ref AS ref, f.ref_at AS at FROM chkt_faces f JOIN chkt_members m ON m.id = f.member_id WHERE f.member_id = ? AND m.group_id = ? AND m.state = 'active' AND f.state = 'accepted'").get(mid, gid);
        const img = r ? dataUrl(r.ref, refAad(r.id)) : '';
        return img ? { img, refAt: r.at } : notFound;
    }
    // «Sí es» / «No coincide»: se puede cambiar de opinión mientras exista la foto. No borra ni cambia la checada.
    function review(g, punchId, value, nowMs = Date.now()) {
        if (value !== 'ok' && value !== 'no') return { error: 'BAD_INPUT', status: 400 };
        const r = db.prepare("SELECT p.id FROM chkt_punches p JOIN chkt_members m ON m.id = p.member_id JOIN chkt_photos x ON x.punch_id = p.id WHERE p.id = ? AND p.group_id = ? AND p.voided_at = '' AND m.state = 'active' AND x.taken_at >= ?").get(punchId, g.id, cutoff(nowMs));
        if (!r) return notFound;
        db.prepare('UPDATE chkt_punches SET photo_review = ?, photo_review_at = ? WHERE id = ?').run(value, isoOf(nowMs), r.id);
        return { ok: true, punchId: r.id, review: value };
    }

    // ------------------------------------------------------------------ la campana: a quien administra («quedó señalada») y a la persona. Solo el nombre con que la ven y la fecha; jamás la foto
    function notices(pid, { nowMs = Date.now(), ownerOk = true } = {}) {
        if (!available()) return [];
        const since = isoOf(nowMs - NOTICE_DAYS * DAY_MS); const out = [];
        if (ownerOk) db.prepare("SELECT p.id, p.group_id, p.photo_review_at AS at, p.local_date AS date, m.label FROM chkt_punches p JOIN chkt_groups g ON g.id = p.group_id JOIN chkt_members m ON m.id = p.member_id WHERE g.owner_person_id = ? AND p.photo_review = 'no' AND p.voided_at = '' AND p.photo_review_at >= ? ORDER BY p.photo_review_at DESC LIMIT 20").all(pid, since)
            .forEach((r) => out.push({ key: `chkt:faceno:${r.id}`, source: 'checador', kind: 'faceno', at: r.at, groupId: r.group_id, name: r.label, date: r.date }));
        db.prepare("SELECT p.id, p.group_id, p.photo_review_at AS at, p.local_date AS date FROM chkt_punches p JOIN chkt_members m ON m.id = p.member_id WHERE m.person_id = ? AND m.state = 'active' AND p.photo_review = 'no' AND p.voided_at = '' AND p.photo_review_at >= ? ORDER BY p.photo_review_at DESC LIMIT 20").all(pid, since)
            .forEach((r) => out.push({ key: `chkt:faceme:${r.id}`, source: 'checador', kind: 'faceme', at: r.at, groupId: r.group_id, date: r.date }));
        return out;
    }

    // ------------------------------------------------------------------ rotación de la llave
    const BLOBS = [{ table: 'chkt_faces', id: 'member_id', col: 'ref', aad: refAad }, { table: 'chkt_photos', id: 'punch_id', col: 'img', aad: shotAad }];
    function kids() {
        const out = new Set();
        BLOBS.forEach((b) => db.prepare(`SELECT ${b.id} AS id FROM ${b.table} WHERE ${b.col} IS NOT NULL`).all().forEach(({ id }) => { const kid = fc.kidOfBuf(db.prepare(`SELECT ${b.col} AS v FROM ${b.table} WHERE ${b.id} = ?`).get(id).v); if (kid) out.add(kid); }));
        return [...out];
    }
    function reseal(stats) {
        BLOBS.forEach((b) => db.prepare(`SELECT ${b.id} AS id FROM ${b.table} WHERE ${b.col} IS NOT NULL`).all().forEach(({ id }) => {
            const v = db.prepare(`SELECT ${b.col} AS v FROM ${b.table} WHERE ${b.id} = ?`).get(id).v;
            if (fc.bufIsCurrent(v)) return;
            try { db.prepare(`UPDATE ${b.table} SET ${b.col} = ? WHERE ${b.id} = ?`).run(fc.sealBuf(fc.openBuf(v, b.aad(id)), b.aad(id)), id); stats.resealed += 1; } catch { stats.errors += 1; }
        }));
    }
    const timer = setInterval(() => { try { purge(); } catch (e) { console.error('[checador-equipo] no se pudieron borrar las fotos vencidas:', e && e.message); } }, 6 * 3600000);
    if (timer.unref) timer.unref();

    return { RETENTION_DAYS, switchOn, setSwitch, available, activeFor, purge, faceInfo, memberInfo, setGroup, accept, withdraw, markPunch, attach, flaggedOf, wipeMember, wipeGroup, wipePunch, board, punchImage, refImage, review, notices, kids, reseal };
};
Object.assign(module.exports, { SWITCH_KEY, RETENTION_DAYS, MAX_BYTES, readJpeg, cleanJpeg });
