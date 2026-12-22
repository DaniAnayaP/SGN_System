'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas · «NEGOCIOS» (Daniel, 2026-12-22: «Negocios son la infinidad de posibles lugares donde se compra»).
// Un NEGOCIO es un lugar donde la persona compra (gasolinera, restaurante, tienda…). La lista se ARMA SOLA con los comercios de sus gastos (mismo nombre normalizado que ya usan los gastos: «Oxxo» y «OXXO » son uno),
// más los que la persona guarde a mano y los que ya tengan un plazo propio. endInvoicesDb.js lo carga con UNA línea, después de las reglas y los plazos.
//   · ec_inv_merchants  lo que la persona GUARDA de un negocio: cómo pedir su factura (página, WhatsApp, correo) y una nota. Es SU libreta de apoyo: SGN no escribe, no llama ni valida nada con el negocio.
//   · Todo va CIFRADO como el resto de Facturas (INVOICES_ENC_KEY, AES-256-GCM, AAD = tabla|columna|id): nombre, página, WhatsApp, correo y nota. La clave del negocio (merchant_key) es el índice ciego del nombre normalizado
//     (el mismo de los gastos y los plazos): un HMAC que no se puede volver al nombre. Esa clave es también el identificador opaco que viaja en la URL.
//   · Los conteos (por pedir, vencidos, con problema, facturados) usan las MISMAS definiciones del Resumen (endInvoicesDb.js · summary): nada de estados nuevos.
//   · El plazo del negocio NO se duplica: es el de siempre (ec_inv_windows, scope «merchant»); aquí solo se lee para mostrarlo.
//   · Quitar lo guardado de un negocio NO borra sus gastos ni su plazo.
// ---------------------------------------------------------------------------
const ef = require('./endFinance');

const T = 'ec_inv_merchants';
const BIZ_SAVED_MAX = 200;       // negocios GUARDADOS por persona (cifra de SGN; los que solo existen por sus gastos no cuentan)
const BIZ_LIST_MAX = 500;        // los que se mandan en la lista (los de más movimiento primero); con 6 000 gastos como tope nadie debería acercarse
const BIZ_PAGE_MAX = 50;         // gastos por página en el detalle de un negocio
const NOTE_MAX = 300; const WEB_MAX = 300; const KEY_RE = /^[0-9a-f]{8}\.[0-9a-f]{32}$/;
const FIELDS = ['name', 'web', 'whatsapp', 'email', 'note'];

// ---- lo que la persona escribe (puro: se prueba aparte) ----
// Página: solo http o https. Sin esquema se acepta si empieza como un dominio («oxxo.com/factura»): se le pone https://. Nada de javascript:, data:, ftp:, usuario:clave@ ni direcciones sin punto.
function readWeb(raw) {
    const s = String(raw).trim();
    if (!s) return { value: '' };
    if (s.length > WEB_MAX || /[\s\u0000-\u001f\u007f<>"'`\\]/.test(s)) return { code: 'BIZ_WEB' };
    let text = s;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) { if (!/^[^\s/:@?#]+\.[^\s/:@?#]+/.test(s)) return { code: 'BIZ_WEB' }; text = `https://${s}`; }
    let u;
    try { u = new URL(text); } catch { return { code: 'BIZ_WEB' }; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { code: 'BIZ_WEB' };
    if (u.username || u.password) return { code: 'BIZ_WEB' };
    if (!/^[a-z0-9.-]+$/.test(u.hostname) || !u.hostname.includes('.') || u.hostname.startsWith('.') || u.hostname.endsWith('.') || u.hostname.includes('..')) return { code: 'BIZ_WEB' };
    if (u.href.length > WEB_MAX) return { code: 'BIZ_WEB' };
    return { value: u.href };
}
// WhatsApp: solo el número (se aceptan espacios, guiones, puntos, paréntesis y un + al inicio); 8 a 15 dígitos. Se guardan solo los dígitos.
function readWhatsapp(raw) {
    const s = String(raw).trim();
    if (!s) return { value: '' };
    const digits = s.replace(/^\+/, '').replace(/[\s().-]/g, '');
    if (!/^\d{8,15}$/.test(digits)) return { code: 'BIZ_PHONE' };
    return { value: digits };
}
function readEmail(raw, max) {
    const s = String(raw).trim();
    if (!s) return { value: '' };
    if (s.length > max || !/^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[A-Za-z]{2,}$/.test(s)) return { code: 'EMAIL' };
    return { value: s };
}
// Lo que llega en el cuerpo: solo texto, solo estos campos (un campo de más se rechaza). nameAllowed = false en las ediciones (el nombre de un negocio guardado no cambia).
function readBiz(input, { partial = false, nameAllowed = true, merchantMax = 80, emailMax = 100, keyOf } = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return { code: 'BIZ_FIELDS' };
    const allowed = nameAllowed ? FIELDS : FIELDS.slice(1);
    if (Object.keys(input).some((k) => !allowed.includes(k))) return { code: 'BIZ_FIELDS' };
    const out = {};
    if (nameAllowed && (!partial || input.name !== undefined)) {
        if (typeof input.name !== 'string') return { code: 'MERCHANT' };
        const name = ef.oneLine(input.name);
        if (!name || Array.from(name).length > merchantMax || ef.looksLikeCardNumber(name) || (keyOf && !keyOf(name))) return { code: 'MERCHANT' };
        out.name = name;
    }
    const text = (k, code) => { if (input[k] === undefined) return null; if (typeof input[k] !== 'string') return { code }; return undefined; };
    if (input.web !== undefined) { const e = text('web', 'BIZ_WEB'); if (e) return e; const r = readWeb(input.web); if (r.code) return r; out.web = r.value; } else if (!partial) out.web = '';
    if (input.whatsapp !== undefined) { const e = text('whatsapp', 'BIZ_PHONE'); if (e) return e; const r = readWhatsapp(input.whatsapp); if (r.code) return r; out.whatsapp = r.value; } else if (!partial) out.whatsapp = '';
    if (input.email !== undefined) { const e = text('email', 'EMAIL'); if (e) return e; const r = readEmail(input.email, emailMax); if (r.code) return r; out.email = r.value; } else if (!partial) out.email = '';
    if (input.note !== undefined) {
        const e = text('note', 'BIZ_NOTE'); if (e) return e;
        const note = ef.oneLine(input.note);
        if (Array.from(note).length > NOTE_MAX) return { code: 'BIZ_NOTE' };
        if (ef.looksLikeCardNumber(note)) return { code: 'CARD_NUMBER' };
        out.note = note;
    } else if (!partial) out.note = '';
    return { fields: out };
}

module.exports = function createEndInvoicesBizDb(db, { iv, extras, getExpense, nowIso, pid, seal, unseal, blind }) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS ${T} (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id    INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            merchant_key TEXT NOT NULL,
            name         TEXT NOT NULL DEFAULT '',
            web          TEXT NOT NULL DEFAULT '',
            whatsapp     TEXT NOT NULL DEFAULT '',
            email        TEXT NOT NULL DEFAULT '',
            note         TEXT NOT NULL DEFAULT '',
            created_at   TEXT NOT NULL,
            updated_at   TEXT,
            UNIQUE (person_id, merchant_key)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_merchants_person ON ${T}(person_id);
    `);
    const keyOfName = (personId, name) => blind(personId, 'merchant', iv.merchantKey(name));
    const addLog = (personId, kind) => { if (extras && typeof extras.addLog === 'function') extras.addLog(personId, kind, ''); }; // el historial lleva SOLO la clase del cambio: jamás el nombre del negocio

    const mapSaved = (r) => (r ? {
        id: r.id, key: r.merchant_key, name: unseal(T, 'name', r.id, r.name), web: unseal(T, 'web', r.id, r.web), whatsapp: unseal(T, 'whatsapp', r.id, r.whatsapp), email: unseal(T, 'email', r.id, r.email), note: unseal(T, 'note', r.id, r.note),
        createdAt: r.created_at, updatedAt: r.updated_at || '',
    } : null);
    const getSaved = (personId, id) => mapSaved(db.prepare(`SELECT * FROM ${T} WHERE person_id = ? AND id = ?`).get(pid(personId), Number(id) || 0));
    const getSavedByKey = (personId, key) => mapSaved(db.prepare(`SELECT * FROM ${T} WHERE person_id = ? AND merchant_key = ?`).get(pid(personId), String(key)));
    const countSaved = (personId) => db.prepare(`SELECT COUNT(*) AS n FROM ${T} WHERE person_id = ?`).get(pid(personId)).n;

    // Guardar un negocio (por NOMBRE): si ya hay uno guardado con la misma clave se completa con lo que venga (idempotente); si no, se crea (con tope).
    function saveMerchant(personId, f) {
        return db.transaction(() => {
            const key = keyOfName(personId, f.name);
            const cur = getSavedByKey(personId, key);
            if (cur) {
                const next = { web: f.web !== undefined ? f.web : cur.web, whatsapp: f.whatsapp !== undefined ? f.whatsapp : cur.whatsapp, email: f.email !== undefined ? f.email : cur.email, note: f.note !== undefined ? f.note : cur.note };
                const same = ['web', 'whatsapp', 'email', 'note'].every((k) => next[k] === cur[k]);
                if (same) return { merchant: cur, created: false, same: true };
                writeFields(personId, cur.id, next);
                addLog(personId, 'biz_changed');
                return { merchant: getSaved(personId, cur.id), created: false };
            }
            if (countSaved(personId) >= BIZ_SAVED_MAX) return { error: 'TOO_MANY_BIZ' };
            const id = db.prepare(`INSERT INTO ${T} (person_id, merchant_key, created_at) VALUES (?, ?, ?)`).run(pid(personId), key, nowIso()).lastInsertRowid;
            db.prepare(`UPDATE ${T} SET name = ?, web = ?, whatsapp = ?, email = ?, note = ? WHERE id = ?`).run(seal(T, 'name', id, f.name), seal(T, 'web', id, f.web || ''), seal(T, 'whatsapp', id, f.whatsapp || ''), seal(T, 'email', id, f.email || ''), seal(T, 'note', id, f.note || ''), id);
            addLog(personId, 'biz_added');
            return { merchant: getSaved(personId, id), created: true };
        })();
    }
    function writeFields(personId, id, next) {
        db.prepare(`UPDATE ${T} SET web = ?, whatsapp = ?, email = ?, note = ?, updated_at = ? WHERE person_id = ? AND id = ?`)
            .run(seal(T, 'web', id, next.web), seal(T, 'whatsapp', id, next.whatsapp), seal(T, 'email', id, next.email), seal(T, 'note', id, next.note), nowIso(), pid(personId), id);
    }
    function updateSaved(personId, id, f) {
        return db.transaction(() => {
            const cur = getSaved(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            const next = { web: f.web !== undefined ? f.web : cur.web, whatsapp: f.whatsapp !== undefined ? f.whatsapp : cur.whatsapp, email: f.email !== undefined ? f.email : cur.email, note: f.note !== undefined ? f.note : cur.note };
            if (['web', 'whatsapp', 'email', 'note'].every((k) => next[k] === cur[k])) return { merchant: cur, same: true };
            writeFields(personId, cur.id, next);
            addLog(personId, 'biz_changed');
            return { merchant: getSaved(personId, cur.id) };
        })();
    }
    // «Quitar lo guardado»: solo borra lo que la persona anotó; sus gastos y su plazo se quedan
    function removeSaved(personId, id) {
        return db.transaction(() => {
            const cur = getSaved(personId, id);
            if (!cur) return { error: 'NOT_FOUND' };
            db.prepare(`DELETE FROM ${T} WHERE person_id = ? AND id = ?`).run(pid(personId), cur.id);
            addLog(personId, 'biz_removed');
            return { ok: true };
        })();
    }

    const OPEN_STATES = ['to_request', 'requested'];
    const emptyGroup = (key) => ({ key, name: '', total: 0, open: 0, overdue: 0, problem: 0, invoiced: 0, noInvoice: 0, lastOn: '', lastId: 0, nameSealed: '', saved: null, window: null });
    const windowsByKey = (personId) => {
        const map = new Map();
        db.prepare("SELECT id, merchant_key, merchant, mode, days FROM ec_inv_windows WHERE person_id = ? AND scope = 'merchant' AND merchant_key <> ''").all(pid(personId))
            .forEach((w) => map.set(w.merchant_key, { id: w.id, mode: w.mode, days: w.days, sealedName: w.merchant }));
        return map;
    };
    const tally = (g, status, deadlineOn, today) => {
        g.total += 1;
        if (OPEN_STATES.includes(status)) { if (deadlineOn < today) g.overdue += 1; else g.open += 1; } // igual que el Resumen: lo abierto con fecha límite pasada es «Vencido»
        else if (status === 'problem') g.problem += 1;
        else if (status === 'invoiced') g.invoiced += 1;
        else if (status === 'no_invoice') g.noInvoice += 1;
    };
    const publicGroup = (g) => ({
        key: g.key, id: g.saved ? g.saved.id : null, name: g.name, total: g.total, open: g.open, overdue: g.overdue, problem: g.problem, invoiced: g.invoiced, noInvoice: g.noInvoice, lastOn: g.lastOn,
        how: { web: !!(g.saved && g.saved.web), whatsapp: !!(g.saved && g.saved.whatsapp), email: !!(g.saved && g.saved.email), note: !!(g.saved && g.saved.note) },
        window: g.window ? { id: g.window.id, mode: g.window.mode, days: g.window.days } : null,
    });
    // La lista: gastos agrupados ∪ guardados ∪ plazos propios. Primero lo que tiene vencidos, luego lo que falta por pedir, luego lo demás por última compra.
    function listMerchants(personId, today) {
        const groups = new Map();
        const rows = db.prepare('SELECT id, merchant, merchant_key, status, deadline_on, purchased_on FROM ec_inv_expenses WHERE person_id = ?').all(pid(personId));
        for (const r of rows) {
            let g = groups.get(r.merchant_key); if (!g) { g = emptyGroup(r.merchant_key); groups.set(r.merchant_key, g); }
            tally(g, r.status, r.deadline_on, today);
            if (r.purchased_on > g.lastOn || (r.purchased_on === g.lastOn && r.id > g.lastId)) { g.lastOn = r.purchased_on; g.lastId = r.id; g.nameSealed = r.merchant; }
        }
        for (const g of groups.values()) g.name = unseal('ec_inv_expenses', 'merchant', g.lastId, g.nameSealed);
        db.prepare(`SELECT * FROM ${T} WHERE person_id = ?`).all(pid(personId)).forEach((r) => {
            const s = mapSaved(r); let g = groups.get(s.key); if (!g) { g = emptyGroup(s.key); g.name = s.name; groups.set(s.key, g); }
            g.saved = s;
        });
        windowsByKey(personId).forEach((w, key) => {
            let g = groups.get(key); if (!g) { g = emptyGroup(key); g.name = unseal('ec_inv_windows', 'merchant', w.id, w.sealedName); groups.set(key, g); }
            g.window = w;
        });
        const rank = (g) => (g.overdue ? 0 : g.open ? 1 : 2);
        const all = Array.from(groups.values()).sort((a, b) => (rank(a) - rank(b)) || (a.lastOn < b.lastOn ? 1 : a.lastOn > b.lastOn ? -1 : 0) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0));
        return { merchants: all.slice(0, BIZ_LIST_MAX).map(publicGroup), total: all.length, savedCount: countSaved(personId), maxSaved: BIZ_SAVED_MAX };
    }
    // El detalle de un negocio por su clave opaca. null = no existe nada con esa clave (ni gastos, ni guardado, ni plazo propio) para ESTA persona.
    function getMerchant(personId, key, today, { offset = 0, limit = 30 } = {}) {
        if (!KEY_RE.test(String(key))) return null;
        const g = emptyGroup(String(key));
        const counts = db.prepare('SELECT status, deadline_on, purchased_on, id FROM ec_inv_expenses WHERE person_id = ? AND merchant_key = ?').all(pid(personId), g.key);
        let latest = null;
        for (const r of counts) { tally(g, r.status, r.deadline_on, today); if (!latest || r.purchased_on > latest.purchased_on || (r.purchased_on === latest.purchased_on && r.id > latest.id)) latest = r; }
        if (latest) { g.lastOn = latest.purchased_on; g.lastId = latest.id; const row = db.prepare('SELECT merchant FROM ec_inv_expenses WHERE id = ?').get(latest.id); g.name = unseal('ec_inv_expenses', 'merchant', latest.id, row.merchant); }
        g.saved = getSavedByKey(personId, g.key);
        const w = db.prepare("SELECT id, merchant, mode, days FROM ec_inv_windows WHERE person_id = ? AND scope = 'merchant' AND merchant_key = ?").get(pid(personId), g.key);
        if (w) g.window = { id: w.id, mode: w.mode, days: w.days };
        if (!g.total && !g.saved && !g.window) return null;
        if (!g.name) g.name = g.saved ? g.saved.name : unseal('ec_inv_windows', 'merchant', w.id, w.merchant);
        const lim = Math.min(BIZ_PAGE_MAX, Math.max(1, Number(limit) || 30)); const off = Math.max(0, Math.min(1000000, Number(offset) || 0));
        const ids = db.prepare('SELECT id FROM ec_inv_expenses WHERE person_id = ? AND merchant_key = ? ORDER BY purchased_on DESC, id DESC LIMIT ? OFFSET ?').all(pid(personId), g.key, lim, off);
        const expenses = ids.map((r) => getExpense(personId, r.id));
        const pub = publicGroup(g);
        return { merchant: { ...pub, name: g.name, web: g.saved ? g.saved.web : '', whatsapp: g.saved ? g.saved.whatsapp : '', email: g.saved ? g.saved.email : '', note: g.saved ? g.saved.note : '' }, expenses, total: g.total, offset: off, limit: lim };
    }

    // ---- «Mis datos de Facturas»: lo que se descarga y lo que se borra ----
    const bizCount = (personId) => countSaved(personId);
    const bizDeleteAll = (personId) => { db.prepare(`DELETE FROM ${T} WHERE person_id = ?`).run(pid(personId)); };
    function bizCsv(personId, lang) {
        const en = lang === 'en';
        const head = en ? ['Merchant', 'Website', 'WhatsApp', 'Email', 'Note', 'Saved on'] : ['Negocio', 'Página', 'WhatsApp', 'Correo', 'Nota', 'Guardado el'];
        const lines = [head.map(ef.csvCell).join(',')];
        db.prepare(`SELECT * FROM ${T} WHERE person_id = ? ORDER BY id`).all(pid(personId)).map(mapSaved).forEach((s) => lines.push([s.name, s.web, s.whatsapp, s.email, s.note, (s.createdAt || '').slice(0, 10)].map(ef.csvCell).join(',')));
        return `\uFEFF${lines.join('\r\n')}\r\n`;
    }

    // el WhatsApp que la persona guardó para un negocio, buscado por NOMBRE (lo usa «Pedir por WhatsApp»); '' si no hay
    const savedWhatsappByName = (personId, name) => { const r = getSavedByKey(personId, keyOfName(personId, name)); return r ? r.whatsapp : ''; };
    const savedWebByName = (personId, name) => { const r = getSavedByKey(personId, keyOfName(personId, name)); return r ? r.web : ''; }; // pieza 7 (portales guiados): la página que la persona guardó de un negocio
    return { bizSavedWhatsapp: savedWhatsappByName, bizSavedWeb: savedWebByName, bizList: listMerchants, bizGet: getMerchant, bizSave: saveMerchant, bizUpdate: updateSaved, bizRemove: removeSaved, bizGetSaved: getSaved, bizCount, bizDeleteAll, bizCsv };
};
module.exports.readBiz = readBiz;
module.exports.readWeb = readWeb;
module.exports.readWhatsapp = readWhatsapp;
module.exports.KEY_RE = KEY_RE;
module.exports.BIZ_SAVED_MAX = BIZ_SAVED_MAX;
module.exports.BIZ_LIST_MAX = BIZ_LIST_MAX;
module.exports.NOTE_MAX = NOTE_MAX;
module.exports.WEB_MAX = WEB_MAX;
