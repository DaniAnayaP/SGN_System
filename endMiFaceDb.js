// CONFIRMAR LA CHECADA con Face ID o huella (Daniel, 2026-12-24): opcional, lo activa cada quien en SU celular. Es WebAuthn con el desbloqueo del propio aparato:
// el celular revisa la cara o la huella y firma un reto; SGN solo guarda la llave PÚBLICA y comprueba la firma. SGN nunca ve ni guarda cara ni huella.
// Dice que alguien pudo desbloquear ese celular (o usar su código), no que sea la cara de una persona en particular. NUNCA impide checar: sin firma válida la checada se guarda igual, sin la marca.
// Aquí viven la tabla de llaves, la comprobación y la marca «face» en la checada; las rutas están en endMiFaceRoutes.js.
const crypto = require('crypto');

const MAX_KEYS = 5; // celulares con esto activado por persona; al pasar, se va el más viejo
const NONCE_MS = 30 * 60 * 1000;
const TABLES = ['chk_punches', 'chkp_punches', 'chkt_punches']; // las únicas tablas que se pueden marcar
const ALGS = { '-7': 'ec', '-257': 'rsa' };

const b64u = (b) => Buffer.from(b).toString('base64url');
const unb = (s, max = 4000) => (typeof s === 'string' && s.length > 0 && s.length <= max && /^[A-Za-z0-9_-]+$/.test(s) ? Buffer.from(s, 'base64url') : null);
const sha = (b) => crypto.createHash('sha256').update(b).digest();
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);

module.exports = function createEndMiFaceDb(db, { endPersons } = {}) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS mi_face_keys (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL,
            cred_id      TEXT NOT NULL,
            public_key   TEXT NOT NULL,
            alg          INTEGER NOT NULL,
            counter      INTEGER NOT NULL DEFAULT 0,
            created_at   TEXT NOT NULL,
            last_used_at TEXT NOT NULL DEFAULT ''
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_mi_face_cred ON mi_face_keys(person_id, cred_id);
    `);
    const secret = crypto.randomBytes(32); // el reto vive 30 minutos: si el servidor se reinicia, esa checada solo queda sin la marca
    const mac = (s) => b64u(crypto.createHmac('sha256', secret).update(s).digest());
    const nonceOf = (pid, nowMs = Date.now()) => { const exp = nowMs + NONCE_MS; return `${exp}.${mac(`${pid}|${exp}`)}`; };
    const nonceOk = (pid, nonce, nowMs) => {
        const [exp, sig] = String(nonce || '').split('.');
        if (!/^\d{10,16}$/.test(exp || '') || !sig || Number(exp) < nowMs) return false;
        return same(Buffer.from(sig), Buffer.from(mac(`${pid}|${Number(exp)}`)));
    };
    // where = { host } del pedido: la firma tiene que venir de ESTA página (https; http solo en localhost)
    function clientDataOk(raw, type, challenge, where) {
        let cd; try { cd = JSON.parse(raw.toString('utf8')); } catch { return false; }
        if (!cd || cd.type !== type || cd.challenge !== b64u(challenge) || cd.crossOrigin === true) return false;
        let u; try { u = new URL(cd.origin); } catch { return false; }
        return u.hostname === where.host && (u.protocol === 'https:' || u.hostname === 'localhost');
    }
    // encabezado de authenticatorData: rpIdHash(32) · banderas(1) · contador(4). Exige «estuvo presente» y «se verificó» (cara, huella o código)
    function authHead(buf, where) {
        if (!buf || buf.length < 37 || !same(buf.subarray(0, 32), sha(where.host))) return null;
        const flags = buf[32];
        return flags & 0x01 && flags & 0x04 ? { flags, counter: buf.readUInt32BE(33) } : null;
    }

    const keysOf = (pid) => db.prepare('SELECT id, cred_id, created_at, last_used_at FROM mi_face_keys WHERE person_id = ? ORDER BY id').all(Number(pid) || 0);
    const stateOf = (pid) => ({ keys: keysOf(pid).map((k) => k.cred_id), nonce: nonceOf(pid) });

    function register(pid, body, where, nowMs = Date.now()) {
        const b = body && typeof body === 'object' ? body : {};
        const cdj = unb(b.clientDataJSON); const data = unb(b.authenticatorData); const spki = unb(b.publicKey, 1000); const alg = Number(b.alg);
        if (!cdj || !data || !spki || !ALGS[alg] || !nonceOk(pid, b.nonce, nowMs)) return { error: 'FACE_BAD', status: 400 };
        if (!clientDataOk(cdj, 'webauthn.create', sha(`${b.nonce}|register`), where)) return { error: 'FACE_BAD', status: 400 };
        const head = authHead(data, where);
        if (!head || !(head.flags & 0x40) || data.length < 55) return { error: 'FACE_BAD', status: 400 };
        const len = data.readUInt16BE(53); const cred = data.subarray(55, 55 + len);
        if (len < 1 || len > 500 || cred.length !== len || b64u(cred) !== b.id) return { error: 'FACE_BAD', status: 400 };
        try { if (crypto.createPublicKey({ key: spki, format: 'der', type: 'spki' }).asymmetricKeyType !== ALGS[alg]) return { error: 'FACE_BAD', status: 400 }; } catch { return { error: 'FACE_BAD', status: 400 }; }
        db.transaction(() => {
            db.prepare('DELETE FROM mi_face_keys WHERE person_id = ? AND cred_id = ?').run(pid, b.id);
            db.prepare('INSERT INTO mi_face_keys (person_id, cred_id, public_key, alg, counter, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(pid, b.id, b64u(spki), alg, head.counter, new Date(nowMs).toISOString());
            const all = keysOf(pid);
            all.slice(0, Math.max(0, all.length - MAX_KEYS)).forEach((k) => db.prepare('DELETE FROM mi_face_keys WHERE id = ?').run(k.id));
        })();
        return { ok: true, ...stateOf(pid) };
    }

    // ¿La firma que viene con ESTA checada (actionId) es de una llave de esta persona? El reto amarra la firma a esa checada
    function verify(pid, face, actionId, where, nowMs = Date.now()) {
        const f = face && typeof face === 'object' ? face : null;
        if (!f || !/^[A-Za-z0-9_-]{8,64}$/.test(String(actionId || '')) || !nonceOk(pid, f.nonce, nowMs)) return false;
        const row = db.prepare('SELECT * FROM mi_face_keys WHERE person_id = ? AND cred_id = ?').get(Number(pid) || 0, String(f.id || ''));
        const cdj = unb(f.clientDataJSON); const data = unb(f.authenticatorData); const sig = unb(f.signature, 1000);
        if (!row || !cdj || !data || !sig) return false;
        if (!clientDataOk(cdj, 'webauthn.get', sha(`${f.nonce}|${actionId}`), where)) return false;
        const head = authHead(data, where); if (!head) return false;
        try {
            const key = crypto.createPublicKey({ key: Buffer.from(row.public_key, 'base64url'), format: 'der', type: 'spki' });
            if (!crypto.verify('sha256', Buffer.concat([data, sha(cdj)]), key, sig)) return false;
        } catch { return false; }
        db.prepare('UPDATE mi_face_keys SET counter = ?, last_used_at = ? WHERE id = ?').run(Math.max(row.counter, head.counter), new Date(nowMs).toISOString(), row.id);
        return true;
    }

    // La marca se pone en la checada recién guardada (misma fila Y mismo actionId); si ya la tiene, no se repite
    function stamp(table, punchId, actionId) {
        if (!TABLES.includes(table)) return false;
        return db.prepare(`UPDATE ${table} SET flags = CASE WHEN COALESCE(flags, '') = '' THEN 'face' ELSE flags || ',face' END WHERE id = ? AND action_id = ? AND (',' || COALESCE(flags, '') || ',') NOT LIKE '%,face,%'`)
            .run(Number(punchId) || 0, String(actionId || '')).changes > 0;
    }
    // Lo usa cada ruta de checar de Umbral DESPUÉS de guardar (out = { punch, state }): si la firma vale, marca la fila y lo que se contesta (la checada y el día de hoy, que ya venían armados). Un fallo aquí nunca echa abajo la checada
    function confirm(pid, table, body, out, where) {
        try {
            const b = body && typeof body === 'object' ? body : {};
            const punch = out && out.punch;
            if (!punch || !punch.id || !b.face || !verify(pid, b.face, b.actionId, where)) return false;
            stamp(table, punch.id, b.actionId);
            const st = out.state || {};
            [punch, st.last, ...(Array.isArray(st.punches) ? st.punches : [])].forEach((p) => { if (p && p.id === punch.id && Array.isArray(p.flags) && !p.flags.includes('face')) p.flags.push('face'); });
            return true;
        } catch { return false; }
    }

    const remove = (pid, credId) => (credId
        ? db.prepare('DELETE FROM mi_face_keys WHERE person_id = ? AND cred_id = ?').run(Number(pid) || 0, String(credId)).changes
        : db.prepare('DELETE FROM mi_face_keys WHERE person_id = ?').run(Number(pid) || 0).changes);
    const forgetPerson = (pid) => remove(pid);
    if (endPersons && typeof endPersons.onDeletePerson === 'function') endPersons.onDeletePerson(forgetPerson);

    return { stateOf, register, verify, stamp, confirm, remove, forgetPerson, keysOf };
};
