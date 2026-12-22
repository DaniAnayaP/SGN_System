'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 4: «COMERCIOS CON SGN» (Daniel, 2026-12-23; maqueta facturacion-automatica-v1, camino A + decisión 6). El comercio que usa SGN (su ticket con QR, «Punto Venta») recibe
// la solicitud de factura por la página del QR del ticket, la ve en su pantalla «Facturas de tickets» y entrega el XML y el PDF que emitió SU facturador; la persona los recibe en segundos. Tablas:
//   ec_inv_qr_cfg       una fila por comercio: si activó «Facturar por QR» y si aparece en el directorio (APAGADOS por omisión)
//   ec_inv_qr_requests  una fila por ticket: lo que la persona pide (RFC, nombre, CP, régimen, uso, correo; CIFRADOS) y en qué va (pendiente → entregada o rechazada); a lo mucho UNA por ticket
//   ec_inv_qr_files     el XML y el PDF que entregó el comercio (CIFRADOS), por 90 días
//   ec_inv_directory    el DIRECTORIO COMPARTIDO de comercios: SOLO datos públicos del comercio (nombre, página para pedir factura y plazo); jamás un dato de una persona
//
//   · SGN NO emite facturas, no es PAC y no valida nada ante el SAT: el comercio emite con su facturador y SGN solo recibe la solicitud, la entrega y revisa que el XML coincida con lo pedido. [POR CONFIRMAR con abogado/contador]
//   · Apagado por omisión DOS veces: el interruptor global (SaaS) y la activación de cada comercio. Sin llave de cifrado no abre. La persona que pidió siempre puede bajar lo suyo; el comercio puede dejar el servicio cuando quiera.
//   · Los datos fiscales que la persona manda se BORRAN a los 30 días de entregada, rechazada o vencida la solicitud (sugerencia mía*); los archivos entregados duran 90 días (sugerencia mía*).
//   · Directorio: la persona puede PROPONER un comercio (solo nombre y página https); nadie lo ve hasta que SGN lo revisa y lo publica, y la propuesta NO queda ligada a quien la hizo.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const iv = require('./endInvoices');

const SWITCH_KEY = 'mi_inv_qr_enabled';
const LIMITS = { maxAttempts: 3, dataDays: 30, filesDays: 90, maxPending: 2000, directoryMax: 3000, searchMax: 20, urlMax: 200 };
const REJECT_CODES = ['data', 'not_found', 'total', 'other'];
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
const sha = (text) => crypto.createHash('sha256').update(String(text)).digest('hex');
const same = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// La página de un comercio: solo https, sin usuario ni clave, sin dirección IP, y sin lo que va después del «?» o del «#» (puede traer datos de alguien). → texto o '' (nada) o null (no sirve)
function cleanUrl(raw) {
    if (raw === undefined || raw === null || String(raw).trim() === '') return '';
    if (typeof raw !== 'string') return null;
    let u;
    try { u = new URL(raw.trim()); } catch { return null; }
    if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.') || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(':') || u.port) return null;
    const out = `https://${u.hostname.toLowerCase()}${u.pathname === '/' ? '' : u.pathname}`;
    return out.length > LIMITS.urlMax ? null : out;
}
// El nombre de un comercio para el directorio: un nombre de lugar, no un dato de alguien (nada de correos, teléfonos ni números largos)
function cleanName(raw) {
    if (typeof raw !== 'string') return null;
    const name = iv.oneLine(raw);
    if (name.length < 2 || iv.chars(name) > iv.MERCHANT_MAX || !iv.merchantKey(name) || /[@<>]/.test(name) || /\d{7,}/.test(name.replace(/[\s-]/g, '')) || /https?:|www\./i.test(name)) return null;
    return name;
}

module.exports = function createEndInvoicesQrDb(db, deps) {
    const { fc, AAD, getEntity, createExpense, act, attachInvoice, pid, seal, unseal, readSetting, writeSetting, nowIso } = deps;
    const R = 'ec_inv_qr_requests';
    const F = 'ec_inv_qr_files';
    const D = 'ec_inv_directory';

    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_inv_qr_cfg (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id  INTEGER NOT NULL UNIQUE REFERENCES clients(id) ON DELETE CASCADE,
            enabled    INTEGER NOT NULL DEFAULT 0,
            listed     INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            created_by TEXT NOT NULL DEFAULT '',
            updated_at TEXT,
            updated_by TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS ec_inv_qr_requests (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id    INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
            sale_id      INTEGER NOT NULL UNIQUE,
            is_test      INTEGER NOT NULL DEFAULT 0,
            folio        TEXT NOT NULL DEFAULT '',
            center_code  TEXT NOT NULL DEFAULT '',
            sold_at      TEXT NOT NULL DEFAULT '',
            amount_cents INTEGER NOT NULL,
            expires_on   TEXT NOT NULL,
            person_id    INTEGER REFERENCES ec_persons(id) ON DELETE SET NULL,
            expense_id   INTEGER REFERENCES ec_inv_expenses(id) ON DELETE SET NULL,
            state        TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'delivered', 'rejected', 'expired')),
            attempts     INTEGER NOT NULL DEFAULT 1,
            rfc          TEXT NOT NULL DEFAULT '',
            name         TEXT NOT NULL DEFAULT '',
            zip          TEXT NOT NULL DEFAULT '',
            email        TEXT NOT NULL DEFAULT '',
            regime       TEXT NOT NULL DEFAULT '',
            use_code     TEXT NOT NULL DEFAULT '',
            rfc_kind     TEXT NOT NULL DEFAULT '',
            rfc_tail     TEXT NOT NULL DEFAULT '',
            secret_hash  TEXT NOT NULL DEFAULT '',
            uuid         TEXT NOT NULL DEFAULT '',
            uuid_idx     TEXT NOT NULL DEFAULT '',
            reject_code  TEXT NOT NULL DEFAULT '',
            requested_at TEXT NOT NULL,
            delivered_at TEXT,
            decided_at   TEXT,
            decided_by   TEXT NOT NULL DEFAULT '',
            purge_after  TEXT,
            purged_at    TEXT,
            files_until  TEXT,
            created_at   TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_qr_requests_client ON ec_inv_qr_requests(client_id, is_test, state);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_qr_requests_person ON ec_inv_qr_requests(person_id);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_qr_requests_uuid ON ec_inv_qr_requests(client_id, uuid_idx);
        CREATE TABLE IF NOT EXISTS ec_inv_qr_files (
            request_id INTEGER NOT NULL REFERENCES ec_inv_qr_requests(id) ON DELETE CASCADE,
            kind       TEXT NOT NULL CHECK (kind IN ('xml', 'pdf')),
            mime       TEXT NOT NULL DEFAULT '',
            data       BLOB NOT NULL,
            size       INTEGER NOT NULL DEFAULT 0,
            enc_kid    TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            PRIMARY KEY (request_id, kind)
        );
        CREATE TABLE IF NOT EXISTS ec_inv_directory (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            merchant_key TEXT NOT NULL UNIQUE,
            name        TEXT NOT NULL,
            kind        TEXT NOT NULL DEFAULT 'suggested' CHECK (kind IN ('curated', 'suggested')),
            url         TEXT NOT NULL DEFAULT '',
            window_kind TEXT NOT NULL DEFAULT 'unknown' CHECK (window_kind IN ('unknown', 'month', 'days')),
            window_days INTEGER NOT NULL DEFAULT 0,
            status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'listed', 'hidden')),
            created_at  TEXT NOT NULL,
            updated_at  TEXT,
            updated_by  TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_directory_status ON ec_inv_directory(status, merchant_key);
    `);

    // ---- el interruptor global (SaaS); apagado por omisión ----
    const qrGlobalOn = () => readSetting(SWITCH_KEY) === '1';
    function qrSetGlobal(on) { writeSetting(SWITCH_KEY, on ? '1' : '0'); return qrGlobalOn(); }

    // ---- la activación de cada comercio (apagada por omisión) ----
    const mapCfg = (r) => (r ? { id: r.id, clientId: r.client_id, enabled: !!r.enabled, listed: !!r.listed, updatedAt: r.updated_at || '', updatedBy: r.updated_by || '' } : null);
    const getCfg = (clientId) => mapCfg(db.prepare('SELECT * FROM ec_inv_qr_cfg WHERE client_id = ?').get(Number(clientId) || 0));
    const blankCfg = () => ({ enabled: false, listed: false });
    function readCfgBody(b) {
        const body = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
        const out = {};
        if (body.enabled !== undefined) { if (typeof body.enabled !== 'boolean') return { code: 'QR_ENABLED' }; out.enabled = body.enabled; }
        if (body.listed !== undefined) { if (typeof body.listed !== 'boolean') return { code: 'QR_LISTED' }; out.listed = body.listed; }
        return { fields: out };
    }
    const setCfg = db.transaction((clientId, f, by) => {
        const before = getCfg(clientId);
        const now = nowIso();
        if (!before) db.prepare('INSERT INTO ec_inv_qr_cfg (client_id, enabled, listed, created_at, created_by, updated_at, updated_by) VALUES (?, 0, 0, ?, ?, ?, ?)').run(clientId, now, by || '', now, by || '');
        const cur = before || getCfg(clientId);
        const next = { enabled: f.enabled !== undefined ? f.enabled : cur.enabled, listed: f.listed !== undefined ? f.listed : cur.listed };
        db.prepare('UPDATE ec_inv_qr_cfg SET enabled = ?, listed = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(next.enabled ? 1 : 0, next.listed ? 1 : 0, now, by || '', cur.id);
        return { cfg: getCfg(clientId), before: before || blankCfg() };
    });
    const merchantOpen = (clientId) => { const g = getCfg(clientId); return qrGlobalOn() && !!g && g.enabled; };
    // Los comercios que aparecen en el directorio: abiertos Y que eligieron aparecer
    const listedClientIds = () => (qrGlobalOn() ? db.prepare('SELECT client_id FROM ec_inv_qr_cfg WHERE enabled = 1 AND listed = 1 ORDER BY client_id LIMIT 1000').all().map((r) => r.client_id) : []);

    // ---- las solicitudes ----
    const FLAGS = `, (SELECT COUNT(*) FROM ${F} f WHERE f.request_id = r.id AND f.kind = 'xml') AS has_xml, (SELECT COUNT(*) FROM ${F} f WHERE f.request_id = r.id AND f.kind = 'pdf') AS has_pdf`;
    const SEL = `SELECT r.*${FLAGS} FROM ${R} r`;
    const map = (r) => (r ? {
        id: r.id, clientId: r.client_id, saleId: r.sale_id, isTest: !!r.is_test, folio: r.folio, centerCode: r.center_code || '', soldAt: r.sold_at, amountCents: r.amount_cents, expiresOn: r.expires_on, personId: r.person_id || null, expenseId: r.expense_id || null,
        state: r.state, attempts: r.attempts, rfcKind: r.rfc_kind, rfcTail: r.rfc_tail, rejectCode: r.reject_code, requestedAt: r.requested_at, deliveredAt: r.delivered_at || '', decidedAt: r.decided_at || '', decidedBy: r.decided_by || '',
        purgeAfter: r.purge_after || '', purgedAt: r.purged_at || '', filesUntil: r.files_until || '', hasData: !r.purged_at, hasXml: !!r.has_xml, hasPdf: !!r.has_pdf, anonymous: !r.person_id,
    } : null);
    const bySale = (saleId) => db.prepare(`${SEL} WHERE r.sale_id = ?`).get(Number(saleId) || 0);
    const getReq = (clientId, id) => map(db.prepare(`${SEL} WHERE r.client_id = ? AND r.id = ?`).get(Number(clientId) || 0, Number(id) || 0));
    const listReq = (clientId, isTest) => db.prepare(`${SEL} WHERE r.client_id = ? AND r.is_test = ? ORDER BY r.id DESC LIMIT 500`).all(Number(clientId) || 0, isTest ? 1 : 0).map(map);
    const countReq = (clientId, isTest) => db.prepare(`SELECT COUNT(*) AS n FROM ${R} WHERE client_id = ? AND is_test = ?`).get(Number(clientId) || 0, isTest ? 1 : 0).n;

    // Lo que la persona manda para que le facturen: el RFC, el nombre, el CP, el régimen y el uso (y su correo si quiere); todo con su forma (el mismo lector de las razones sociales de Facturas)
    function readForm(body) {
        const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
        const read = iv.readEntity({ rfc: b.rfc, name: b.name, zip: b.zip, regime: b.regime, cfdiUse: b.cfdiUse, email: b.email === undefined || b.email === null ? '' : b.email });
        if (read.code) return { code: 'QR_FORM', field: { RFC: 'rfc', RFC_GENERIC: 'rfc', NAME: 'name', ZIP: 'zip', REGIME: 'regime', USE: 'use', EMAIL: 'email' }[read.code] || 'rfc' };
        const f = read.fields;
        return { fields: { rfc: f.rfc, kind: f.kind, name: f.name, zip: f.zip, regime: f.regime, use: f.cfdiUse, email: f.email || '' } };
    }
    const putData = (id, f) => db.prepare(`UPDATE ${R} SET rfc = ?, name = ?, zip = ?, email = ?, regime = ?, use_code = ?, rfc_kind = ?, rfc_tail = ?, purged_at = NULL WHERE id = ?`)
        .run(seal(R, 'rfc', id, f.rfc), seal(R, 'name', id, f.name), seal(R, 'zip', id, f.zip), seal(R, 'email', id, f.email), f.regime, f.use, f.kind, f.rfc.slice(-3), id);
    const purgeAfterOf = (ms) => iso(ms + LIMITS.dataDays * DAY);

    // ¿Se puede pedir esta factura ahora? sale = { id, clientId, expiresOn, today }
    function openCheck(sale) {
        if (!merchantOpen(sale.clientId)) return 'QR_CLOSED';
        if (sale.expiresOn < sale.today) return 'QR_EXPIRED';
        return '';
    }
    // UNA solicitud por ticket. sale = { id, clientId, isTest, folio, soldAt, totalCents, expiresOn, today }
    const createAnon = db.transaction((sale, f, nowMs = Date.now()) => {
        purge(nowMs);
        const closed = openCheck(sale);
        if (closed) return { error: closed };
        if (bySale(sale.id)) return { error: 'QR_TAKEN' };
        if (db.prepare(`SELECT COUNT(*) AS n FROM ${R} WHERE client_id = ? AND state = 'pending'`).get(sale.clientId).n >= LIMITS.maxPending) return { error: 'QR_TOO_MANY' };
        const secret = crypto.randomBytes(16).toString('hex');
        const now = iso(nowMs);
        const id = db.prepare(`INSERT INTO ${R} (client_id, sale_id, is_test, folio, center_code, sold_at, amount_cents, expires_on, state, attempts, secret_hash, requested_at, purge_after, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1, ?, ?, ?, ?)`)
            .run(sale.clientId, sale.id, sale.isTest ? 1 : 0, String(sale.folio || '').slice(0, 40), String(sale.centerCode || '').slice(0, 40), sale.soldAt || '', sale.totalCents, sale.expiresOn, sha(secret), now, purgeAfterOf(Date.parse(`${sale.expiresOn}T00:00:00Z`) + DAY), now).lastInsertRowid;
        putData(id, f);
        return { request: map(db.prepare(`${SEL} WHERE r.id = ?`).get(id)), secret };
    });
    // La persona sin cuenta, con su clave de esta solicitud: ver cómo va (siempre) y volver a mandar si la rechazaron (hasta 3 veces)
    function anonOwned(sale, secret) {
        const row = bySale(sale.id);
        if (!row || row.client_id !== sale.clientId || row.person_id || !row.secret_hash || typeof secret !== 'string' || !/^[a-f0-9]{32}$/.test(secret) || !same(sha(secret), row.secret_hash)) return null;
        return row;
    }
    const resubmitAnon = db.transaction((sale, secret, f, nowMs = Date.now()) => {
        const row = anonOwned(sale, secret);
        if (!row) return { error: 'QR_SECRET' };
        return resubmit(row, sale, f, nowMs);
    });
    function resubmit(row, sale, f, nowMs) {
        const closed = openCheck(sale);
        if (closed) return { error: closed };
        if (row.state !== 'rejected') return { error: 'QR_STATE' };
        if (row.attempts >= LIMITS.maxAttempts) return { error: 'QR_RETRY_MAX' };
        putData(row.id, f);
        db.prepare(`UPDATE ${R} SET state = 'pending', attempts = attempts + 1, reject_code = '', decided_at = NULL, decided_by = '', requested_at = ?, purge_after = ? WHERE id = ?`).run(iso(nowMs), purgeAfterOf(Date.parse(`${sale.expiresOn}T00:00:00Z`) + DAY), row.id);
        return { request: map(db.prepare(`${SEL} WHERE r.id = ?`).get(row.id)) };
    }
    const anonStatus = (sale, secret) => map(anonOwned(sale, secret));

    // La persona CON cuenta (Umbral): crea su gasto «Pedida» con los datos de su razón social y la solicitud queda ligada a él; cuando el comercio entrega, el gasto pasa a «Facturada» solo.
    // sale además trae { brand, purchasedOn }. input = { entityId, payMethod, uid }
    const claim = db.transaction((personId, sale, input, nowMs = Date.now()) => {
        purge(nowMs);
        const closed = openCheck(sale);
        if (closed) return { error: closed };
        const entity = getEntity(personId, input.entityId);
        if (!entity) return { error: 'ENTITY' };
        if (entity.archived) return { error: 'ENTITY_ARCHIVED' };
        const form = { rfc: entity.rfc, kind: entity.kind, name: entity.name, zip: entity.zip, regime: entity.regime, use: entity.cfdiUse || iv.DEFAULT_USE, email: entity.email || '' };
        const row = bySale(sale.id);
        if (row) {
            if (row.person_id !== pid(personId) || row.state !== 'rejected') return { error: 'QR_TAKEN' };
            const out = resubmit(row, sale, form, nowMs);
            if (out.error) return out;
            if (row.expense_id) { const cur = db.prepare('SELECT status FROM ec_inv_expenses WHERE id = ? AND person_id = ?').get(row.expense_id, pid(personId)); if (cur && ['to_request', 'problem'].includes(cur.status)) act(personId, row.expense_id, 'request'); }
            return out;
        }
        if (db.prepare(`SELECT COUNT(*) AS n FROM ${R} WHERE client_id = ? AND state = 'pending'`).get(sale.clientId).n >= LIMITS.maxPending) return { error: 'QR_TOO_MANY' };
        const read = iv.readExpense({
            uid: input.uid, entityId: entity.id, merchant: sale.brand || 'Ticket', folio: sale.folio, amount: (sale.totalCents / 100).toFixed(2), category: 'other', payMethod: input.payMethod || 'cash', purchasedOn: sale.purchasedOn,
            scope: entity.scope === 'work' ? 'company' : entity.scope === 'business' ? 'business' : 'personal',
        }, { today: sale.personToday || sale.today });
        if (read.code) return { error: 'QR_EXPENSE', field: read.code };
        const made = createExpense(personId, read.fields, nowMs);
        if (made.error) return { error: made.error, existing: made.existing };
        const asked = act(personId, made.expense.id, 'request');
        if (asked.error) return { error: asked.error };
        const now = iso(nowMs);
        const id = db.prepare(`INSERT INTO ${R} (client_id, sale_id, is_test, folio, center_code, sold_at, amount_cents, expires_on, person_id, expense_id, state, attempts, requested_at, purge_after, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1, ?, ?, ?)`)
            .run(sale.clientId, sale.id, sale.isTest ? 1 : 0, String(sale.folio || '').slice(0, 40), String(sale.centerCode || '').slice(0, 40), sale.soldAt || '', sale.totalCents, sale.expiresOn, pid(personId), made.expense.id, now, purgeAfterOf(Date.parse(`${sale.expiresOn}T00:00:00Z`) + DAY), now).lastInsertRowid;
        putData(id, form);
        return { request: map(db.prepare(`${SEL} WHERE r.id = ?`).get(id)), expense: asked.expense || made.expense };
    });
    // Mis solicitudes (la persona con cuenta): lo que ya pidió con su cuenta, sin datos fiscales
    const mine = (personId) => db.prepare(`${SEL} WHERE r.person_id = ? ORDER BY r.id DESC LIMIT 200`).all(pid(personId)).map(map);
    const mineGet = (personId, id) => map(db.prepare(`${SEL} WHERE r.person_id = ? AND r.id = ?`).get(pid(personId), Number(id) || 0));

    // ---- el comercio: ver los datos para facturar, entregar, rechazar y liberar ----
    // Los datos para facturar de UNA solicitud (abre lo cifrado; la ruta anota en el historial que se consultó). Después de la limpieza ya no hay.
    function dataOf(clientId, id) {
        const r = db.prepare(`SELECT * FROM ${R} WHERE client_id = ? AND id = ?`).get(Number(clientId) || 0, Number(id) || 0);
        if (!r) return null;
        if (r.purged_at || !r.rfc) return { purged: true };
        return { purged: false, rfc: unseal(R, 'rfc', r.id, r.rfc), name: unseal(R, 'name', r.id, r.name), zip: unseal(R, 'zip', r.id, r.zip), email: unseal(R, 'email', r.id, r.email), regime: r.regime, use: r.use_code, amountCents: r.amount_cents };
    }
    const putFile = (id, kind, buf) => db.prepare(`INSERT INTO ${F} (request_id, kind, mime, data, size, enc_kid, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_id, kind) DO UPDATE SET mime = excluded.mime, data = excluded.data, size = excluded.size, enc_kid = excluded.enc_kid, created_at = excluded.created_at`)
        .run(id, kind, kind === 'xml' ? iv.DOC_MIMES.xml : iv.DOC_MIMES.pdf, fc.sealBuf(buf, AAD(F, kind, id)), buf.length, fc.kid(), nowIso());
    function getFileOf(id, kind) {
        const r = db.prepare(`SELECT request_id, kind, mime, data, size FROM ${F} WHERE request_id = ? AND kind = ?`).get(Number(id) || 0, kind);
        return r ? { data: fc.openBuf(Buffer.from(r.data), AAD(F, r.kind, r.request_id)), size: r.size, mime: r.mime } : null;
    }
    // Entregar: el XML (y el PDF) que emitió el comercio. Se revisa contra lo que la persona pidió (RFC, CP, régimen, total, tipo, moneda y timbre). → { request } | { error, problems }
    const deliver = db.transaction((clientId, id, { xml, pdf, cfdi }, by, nowMs = Date.now()) => {
        const r = db.prepare(`SELECT * FROM ${R} WHERE client_id = ? AND id = ?`).get(Number(clientId) || 0, Number(id) || 0);
        if (!r) return { error: 'NOT_FOUND' };
        if (r.state !== 'pending') return { error: 'QR_STATE' };
        if (r.purged_at || !r.rfc) return { error: 'QR_PURGED' };
        const ask = { rfc: unseal(R, 'rfc', r.id, r.rfc), zip: unseal(R, 'zip', r.id, r.zip), regime: r.regime };
        const problems = iv.checkCfdi(cfdi, ask, { amountCents: r.amount_cents });
        const idx = cfdi.uuid ? fc.blind(`c${r.client_id}|qruuid`, cfdi.uuid) : '';
        if (idx && db.prepare(`SELECT 1 FROM ${R} WHERE client_id = ? AND uuid_idx = ? AND id <> ?`).get(r.client_id, idx, r.id)) problems.push('UUID_USED');
        if (problems.length) return { error: 'QR_MISMATCH', problems };
        putFile(r.id, 'xml', xml);
        if (pdf) putFile(r.id, 'pdf', pdf); else db.prepare(`DELETE FROM ${F} WHERE request_id = ? AND kind = 'pdf'`).run(r.id);
        const now = iso(nowMs);
        db.prepare(`UPDATE ${R} SET state = 'delivered', reject_code = '', uuid = ?, uuid_idx = ?, delivered_at = ?, decided_at = ?, decided_by = ?, purge_after = ?, files_until = ? WHERE id = ?`)
            .run(seal(R, 'uuid', r.id, cfdi.uuid), idx, now, now, by || '', purgeAfterOf(nowMs), iso(nowMs + LIMITS.filesDays * DAY), r.id);
        let linked = '';
        if (r.person_id && r.expense_id) {
            const out = attachInvoice(r.person_id, r.expense_id, { xml, pdf: pdf || null, cfdi, problems: [] });
            linked = out.error ? out.error : out.ok ? 'invoiced' : 'problem';
        }
        return { request: map(db.prepare(`${SEL} WHERE r.id = ?`).get(r.id)), linked };
    });
    const reject = db.transaction((clientId, id, code, by, nowMs = Date.now()) => {
        if (!REJECT_CODES.includes(code)) return { error: 'QR_REJECT_CODE' };
        const r = db.prepare(`SELECT * FROM ${R} WHERE client_id = ? AND id = ?`).get(Number(clientId) || 0, Number(id) || 0);
        if (!r) return { error: 'NOT_FOUND' };
        if (r.state !== 'pending') return { error: 'QR_STATE' };
        const now = iso(nowMs);
        db.prepare(`UPDATE ${R} SET state = 'rejected', reject_code = ?, decided_at = ?, decided_by = ?, purge_after = ? WHERE id = ?`).run(code, now, by || '', purgeAfterOf(nowMs), r.id);
        if (r.person_id && r.expense_id) attachInvoice(r.person_id, r.expense_id, { xml: null, pdf: null, cfdi: null, problems: [`QR_REJECTED_${code.toUpperCase()}`] });
        return { request: map(db.prepare(`${SEL} WHERE r.id = ?`).get(r.id)), before: map(r) };
    });
    // «Liberar»: el comercio quita la solicitud (y lo que entregó) para que ese ticket pueda pedirse de nuevo (por ejemplo, si la persona perdió su clave). El gasto de la persona, si lo hay, se queda como estaba.
    const release = db.transaction((clientId, id) => {
        const r = db.prepare(`SELECT * FROM ${R} WHERE client_id = ? AND id = ?`).get(Number(clientId) || 0, Number(id) || 0);
        if (!r) return { error: 'NOT_FOUND' };
        db.prepare(`DELETE FROM ${F} WHERE request_id = ?`).run(r.id);
        db.prepare(`DELETE FROM ${R} WHERE id = ?`).run(r.id);
        if (r.person_id && r.expense_id) { const cur = db.prepare('SELECT status FROM ec_inv_expenses WHERE id = ? AND person_id = ?').get(r.expense_id, r.person_id); if (cur && cur.status === 'requested') act(r.person_id, r.expense_id, 'unrequest'); }
        return { before: map(r) };
    });

    // ---- la limpieza (30 días después se borran los datos fiscales; 90 días después, los archivos). Perezosa: corre al pedir y al listar, y al arrancar. ----
    function purge(nowMs = Date.now()) {
        const now = iso(nowMs);
        const files = db.prepare(`DELETE FROM ${F} WHERE request_id IN (SELECT id FROM ${R} WHERE files_until IS NOT NULL AND files_until < ?)`).run(now).changes;
        const rows = db.prepare(`UPDATE ${R} SET rfc = '', name = '', zip = '', email = '', regime = '', use_code = '', rfc_tail = '', purged_at = ?, state = CASE WHEN state = 'pending' THEN 'expired' ELSE state END WHERE purged_at IS NULL AND purge_after IS NOT NULL AND purge_after < ?`).run(now, now).changes;
        return { files, rows };
    }
    // «Borrar mis datos de Facturas» / borrar la cuenta: sus solicitudes pierden sus datos fiscales, sus archivos y su liga con ella (el comercio conserva el renglón sin datos)
    function qrDeleteAll(personId) {
        const ids = db.prepare(`SELECT id FROM ${R} WHERE person_id = ?`).all(pid(personId)).map((r) => r.id);
        for (const id of ids) db.prepare(`DELETE FROM ${F} WHERE request_id = ?`).run(id);
        db.prepare(`UPDATE ${R} SET rfc = '', name = '', zip = '', email = '', regime = '', use_code = '', rfc_tail = '', purged_at = ?, person_id = NULL, expense_id = NULL, state = CASE WHEN state = 'pending' THEN 'expired' ELSE state END WHERE person_id = ?`).run(nowIso(), pid(personId));
        return ids.length;
    }
    // Sin datos de las personas: cuántas solicitudes tiene cada comercio por estado (para la pantalla de SaaS: solo conteos)
    function aggregate() {
        const by = {};
        db.prepare(`SELECT state, COUNT(*) AS n FROM ${R} GROUP BY state`).all().forEach((r) => { by[r.state] = r.n; });
        const dir = {};
        db.prepare(`SELECT status, COUNT(*) AS n FROM ${D} GROUP BY status`).all().forEach((r) => { dir[r.status] = r.n; });
        return {
            merchants: db.prepare('SELECT COUNT(*) AS n FROM ec_inv_qr_cfg WHERE enabled = 1').get().n, listed: db.prepare('SELECT COUNT(*) AS n FROM ec_inv_qr_cfg WHERE enabled = 1 AND listed = 1').get().n,
            pending: by.pending || 0, delivered: by.delivered || 0, rejected: by.rejected || 0, expired: by.expired || 0, directory: { pending: dir.pending || 0, listed: dir.listed || 0, hidden: dir.hidden || 0 },
        };
    }

    // ---- el DIRECTORIO COMPARTIDO: solo datos públicos del comercio ----
    const mapDir = (r) => (r ? { id: r.id, name: r.name, kind: r.kind, url: r.url, windowKind: r.window_kind, windowDays: r.window_days, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at || '', updatedBy: r.updated_by || '' } : null);
    const likeEsc = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
    // Lo que cualquiera con cuenta puede buscar: solo lo ya publicado (los comercios con SGN salen aparte, de ec_inv_qr_cfg)
    function dirSearch(q) {
        const key = iv.merchantKey(String(q || ''));
        if (key.length < 2) return [];
        return db.prepare(`SELECT * FROM ${D} WHERE status = 'listed' AND merchant_key LIKE ? ESCAPE '\\' ORDER BY merchant_key LIMIT ${LIMITS.searchMax}`).all(`%${likeEsc(key)}%`).map(mapDir);
    }
    const dirCount = () => db.prepare(`SELECT COUNT(*) AS n FROM ${D}`).get().n;
    // La persona propone un comercio: solo nombre y página https. Queda «por revisar» y NO queda ligada a nadie. → { ok } (igual si ya existía, para no decir qué hay)
    function dirSuggest(rawName, rawUrl, nowMs = Date.now()) {
        const name = cleanName(rawName);
        if (!name) return { error: 'QR_DIR_NAME' };
        const url = cleanUrl(rawUrl);
        if (url === null) return { error: 'QR_DIR_URL' };
        const key = iv.merchantKey(name);
        if (db.prepare(`SELECT 1 FROM ${D} WHERE merchant_key = ?`).get(key)) return { ok: true };
        if (dirCount() >= LIMITS.directoryMax) return { error: 'QR_DIR_FULL' };
        db.prepare(`INSERT INTO ${D} (merchant_key, name, kind, url, status, created_at) VALUES (?, ?, 'suggested', ?, 'pending', ?)`).run(key, name, url, iso(nowMs));
        return { ok: true };
    }
    const dirList = () => db.prepare(`SELECT * FROM ${D} ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'listed' THEN 1 ELSE 2 END, merchant_key LIMIT 1000`).all().map(mapDir);
    function readDirBody(b, { partial }) {
        const body = b && typeof b === 'object' && !Array.isArray(b) ? b : {};
        const out = {};
        if (!partial || body.name !== undefined) { const name = cleanName(body.name); if (!name) return { code: 'QR_DIR_NAME' }; out.name = name; }
        if (!partial || body.url !== undefined) { const url = cleanUrl(body.url); if (url === null) return { code: 'QR_DIR_URL' }; out.url = url; }
        if (body.windowKind !== undefined) { if (!['unknown', 'month', 'days'].includes(body.windowKind)) return { code: 'QR_DIR_WINDOW' }; out.windowKind = body.windowKind; }
        if (body.windowDays !== undefined) { if (typeof body.windowDays !== 'number' || !Number.isInteger(body.windowDays) || body.windowDays < 0 || body.windowDays > 365) return { code: 'QR_DIR_WINDOW' }; out.windowDays = body.windowDays; }
        if (body.status !== undefined) { if (!['pending', 'listed', 'hidden'].includes(body.status)) return { code: 'QR_DIR_STATUS' }; out.status = body.status; }
        if (out.windowKind === 'days' && !out.windowDays) return { code: 'QR_DIR_WINDOW' };
        return { fields: out };
    }
    // SGN agrega un comercio (ya revisado): queda publicado
    function dirAdd(f, by, nowMs = Date.now()) {
        const key = iv.merchantKey(f.name);
        if (db.prepare(`SELECT 1 FROM ${D} WHERE merchant_key = ?`).get(key)) return { error: 'QR_DIR_EXISTS' };
        if (dirCount() >= LIMITS.directoryMax) return { error: 'QR_DIR_FULL' };
        const id = db.prepare(`INSERT INTO ${D} (merchant_key, name, kind, url, window_kind, window_days, status, created_at, updated_at, updated_by) VALUES (?, ?, 'curated', ?, ?, ?, 'listed', ?, ?, ?)`)
            .run(key, f.name, f.url || '', f.windowKind || 'unknown', f.windowKind === 'days' ? f.windowDays : 0, iso(nowMs), iso(nowMs), by || '').lastInsertRowid;
        return { entry: mapDir(db.prepare(`SELECT * FROM ${D} WHERE id = ?`).get(id)) };
    }
    function dirUpdate(id, f, by, nowMs = Date.now()) {
        const cur = db.prepare(`SELECT * FROM ${D} WHERE id = ?`).get(Number(id) || 0);
        if (!cur) return { error: 'NOT_FOUND' };
        const next = {
            name: f.name !== undefined ? f.name : cur.name, url: f.url !== undefined ? f.url : cur.url, windowKind: f.windowKind !== undefined ? f.windowKind : cur.window_kind,
            windowDays: f.windowDays !== undefined ? f.windowDays : cur.window_days, status: f.status !== undefined ? f.status : cur.status,
        };
        if (next.windowKind !== 'days') next.windowDays = 0;
        const key = iv.merchantKey(next.name);
        if (key !== cur.merchant_key && db.prepare(`SELECT 1 FROM ${D} WHERE merchant_key = ? AND id <> ?`).get(key, cur.id)) return { error: 'QR_DIR_EXISTS' };
        db.prepare(`UPDATE ${D} SET merchant_key = ?, name = ?, url = ?, window_kind = ?, window_days = ?, status = ?, kind = 'curated', updated_at = ?, updated_by = ? WHERE id = ?`)
            .run(key, next.name, next.url, next.windowKind, next.windowDays, next.status, iso(nowMs), by || '', cur.id);
        return { entry: mapDir(db.prepare(`SELECT * FROM ${D} WHERE id = ?`).get(cur.id)), before: mapDir(cur) };
    }
    function dirDelete(id) {
        const cur = db.prepare(`SELECT * FROM ${D} WHERE id = ?`).get(Number(id) || 0);
        if (!cur) return { error: 'NOT_FOUND' };
        db.prepare(`DELETE FROM ${D} WHERE id = ?`).run(cur.id);
        return { before: mapDir(cur) };
    }

    purge(); // al arrancar
    return {
        qrGlobalOn, qrSetGlobal, qrCfg: getCfg, qrReadCfg: readCfgBody, qrSetCfg: setCfg, qrMerchantOpen: merchantOpen, qrListedClientIds: listedClientIds,
        qrReadForm: readForm, qrCreateAnon: createAnon, qrResubmitAnon: resubmitAnon, qrAnonStatus: anonStatus, qrClaim: claim, qrMine: mine, qrMineGet: mineGet, qrBySale: (saleId) => map(bySale(saleId)),
        qrList: listReq, qrCount: countReq, qrGet: getReq, qrData: dataOf, qrDeliver: deliver, qrReject: reject, qrRelease: release, qrFile: getFileOf, qrPurge: purge, qrDeleteAll, qrAggregate: aggregate,
        qrDirSearch: dirSearch, qrDirSuggest: dirSuggest, qrDirList: dirList, qrDirRead: readDirBody, qrDirAdd: dirAdd, qrDirUpdate: dirUpdate, qrDirDelete: dirDelete,
        QR_LIMITS: LIMITS, QR_REJECT_CODES: REJECT_CODES,
    };
};
module.exports.cleanUrl = cleanUrl;
module.exports.cleanName = cleanName;
