'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 6 (pedir la factura POR WHATSAPP al comercio; Daniel, 2026-12-23). Tiene DOS partes, y solo la segunda necesita un proveedor:
//
//   A) «ABRIR WHATSAPP CON EL MENSAJE LISTO» (manual*): SGN redacta el mensaje (primera persona, endInvoicesWaTemplate.manual) y devuelve la dirección `wa.me` para abrir el chat; el mensaje lo manda LA PERSONA desde SU
//      WhatsApp. NO manda nada, NO guarda el número (solo, si la persona lo pide, en «Negocios») y NO necesita proveedor, consentimiento ni interruptor propio: va con Facturas. Al volver, la persona confirma «ya lo mandé»
//      y el gasto pasa a «Pedida» (igual que «Ya la pedí»); queda una línea en su historial. Después puede abrir un RECORDATORIO (otro texto). SGN no insiste por su cuenta: no es SGN quien manda.
//   B) «QUE SGN SE LO MANDE» (consentimiento, solicitud, cola): el mismo mecanismo que el correo de la pieza 3 (endInvoicesMailDb.js), con el número de WhatsApp del comercio en vez del correo. APAGADO por omisión
//      y SIN PROVEEDOR: endMsgAdapter.js solo hablaría con uno cuando Daniel contrate alguno (MSG_TRANSPORT=<nombre> + msgProviders/<nombre>.js). Sin proveedor, sin correo de soporte (MAIL_SUPPORT_EMAIL), sin que
//      alguien confirme la revisión de los textos (MSG_TEXTS_REVIEWED=1) o con cualquiera de los dos interruptores cerrado, availability() dice por qué y las rutas contestan 503 MSG_OFF.
//
// Tablas (solo de la parte B; la parte A no tiene tablas: usa la bitácora del gasto):
//   ec_inv_wa_consent   el CONSENTIMIENTO por persona y razón social (versión del texto, cuándo lo dio y cuándo lo quitó). Sin él NO sale ni un mensaje.
//   ec_inv_wa_req       una SOLICITUD por gasto: la referencia al azar, el WhatsApp del comercio y el correo donde la persona quiere recibir la factura (CIFRADOS), el idioma y las fechas de los recordatorios (3 y 7 días)
//   ec_inv_wa_out       la COLA de salida y, a la vez, el REGISTRO de cada envío: tipo, estado, intentos, siguiente intento y un CÓDIGO de error. NO guarda ni el cuerpo ni el número: el mensaje se arma al momento de mandarlo.
// Reglas (iguales a las del correo): consentimiento expreso por razón social y versión; topes por persona/día (solicitudes nuevas) y globales por día con techos fijos; 3 solicitudes por gasto; reintentos 2 min, 10 min, 1 h,
// 6 h (5 intentos) solo si vale la pena; un error del proveedor jamás se guarda con su texto, solo un código; recordatorios a los 3 y 7 días del PRIMER envío, que se detienen solos al llegar la factura, vencer el plazo,
// quedar «Con problema» o «Sin factura», quitar el consentimiento, cancelar o fallar el primer envío. Todo es de la PERSONA (filtra por su id); el equipo de SGN solo ve conteos anónimos (aggregate).
// NO existe el buzón de RECEPCIÓN (lo que contesta el comercio): la factura llega al correo que la persona puso y ella la sube a mano (igual que el correo; ver endInvoicesInbox.js).
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const iv = require('./endInvoices');
const ec = require('./endCustomers');
const tpl = require('./endInvoicesWaTemplate');
const mailAdapter = require('./endMailAdapter');
const defaultAdapter = require('./endMsgAdapter');

const GLOBAL_KEY = 'mi_wa_enabled';
const SERVICE_KEY = 'mi_inv_wa_enabled';
const CAP_PERSON_KEY = 'mi_inv_wa_cap_person';
const CAP_GLOBAL_KEY = 'mi_inv_wa_cap_global';
const CAP_PERSON_DEFAULT = 5; const CAP_PERSON_CEIL = 50; // sugerencia mía* (los mismos que el correo)
const CAP_GLOBAL_DEFAULT = 200; const CAP_GLOBAL_CEIL = 5000;
const MAX_REQUESTS_PER_EXPENSE = 3;
const MAX_ATTEMPTS = 5;
const BACKOFF_MS = [2 * 60 * 1000, 10 * 60 * 1000, 60 * 60 * 1000, 6 * 60 * 60 * 1000];
const STALE_SENDING_MS = 10 * 60 * 1000;
const BATCH = 20;
const STOP_REASONS = ['invoiced', 'no_invoice', 'problem', 'deadline', 'consent_revoked', 'cancelled', 'send_failed'];
const OPEN_STATES = ['to_request', 'requested'];
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const MANUAL_KINDS = ['request', 'reminder'];
const MANUAL_EVENT = { request: 'wa_manual', reminder: 'wa_manual_reminder' };

const iso = (ms) => new Date(ms).toISOString();
const isoSec = (ms) => iso(ms).replace(/\.\d{3}Z$/, 'Z');
const utcDay = (ms) => iso(ms).slice(0, 10);
const clampInt = (raw, min, max, fallback) => { const n = Number(raw); return Number.isInteger(n) && n >= min && n <= max ? n : fallback; };
function newRef() { const b = crypto.randomBytes(5); let n = 0n; for (const x of b) n = (n << 8n) | BigInt(x); let out = ''; for (let i = 0; i < 8; i += 1) { out = B32[Number(n & 31n)] + out; n >>= 5n; } return out; }
const maskEmail = (email) => { const m = /^([^@]+)@(.+)$/.exec(email || ''); return m ? `${m[1].slice(0, 2)}***@${m[2]}` : ''; };

module.exports = function createEndInvoicesWaDb(db, deps) {
    const { getEntity, getExpense, act, addEvent, getTz, todayOf, pid, seal, unseal, readSetting, writeSetting, savedWhatsapp, saveWhatsapp } = deps;
    let adapter = deps.adapter || defaultAdapter;
    const env = deps.env || (() => process.env);
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_inv_wa_consent (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            entity_id  INTEGER NOT NULL REFERENCES ec_inv_entities(id) ON DELETE CASCADE,
            version    TEXT NOT NULL,
            granted_at TEXT NOT NULL,
            revoked_at TEXT,
            UNIQUE (person_id, entity_id)
        );
        CREATE TABLE IF NOT EXISTS ec_inv_wa_req (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            expense_id  INTEGER NOT NULL REFERENCES ec_inv_expenses(id) ON DELETE CASCADE,
            entity_id   INTEGER NOT NULL REFERENCES ec_inv_entities(id) ON DELETE CASCADE,
            ref         TEXT NOT NULL UNIQUE,
            to_phone    TEXT NOT NULL DEFAULT '',
            reply_email TEXT NOT NULL DEFAULT '',
            lang        TEXT NOT NULL DEFAULT 'es' CHECK (lang IN ('es', 'en')),
            state       TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'stopped')),
            stop_reason TEXT NOT NULL DEFAULT '',
            rem3_on     TEXT NOT NULL,
            rem7_on     TEXT NOT NULL,
            created_at  TEXT NOT NULL,
            first_sent_at TEXT,
            stopped_at  TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_wa_req_expense ON ec_inv_wa_req(expense_id, id);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_wa_req_person ON ec_inv_wa_req(person_id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_inv_wa_req_active ON ec_inv_wa_req(expense_id) WHERE state = 'active';
        CREATE TABLE IF NOT EXISTS ec_inv_wa_out (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            req_id      INTEGER NOT NULL REFERENCES ec_inv_wa_req(id) ON DELETE CASCADE,
            kind        TEXT NOT NULL CHECK (kind IN ('request', 'reminder3', 'reminder7')),
            status      TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed', 'cancelled')),
            attempts    INTEGER NOT NULL DEFAULT 0,
            next_try_at TEXT NOT NULL,
            error_code  TEXT NOT NULL DEFAULT '',
            created_at  TEXT NOT NULL,
            sent_at     TEXT,
            updated_at  TEXT,
            UNIQUE (req_id, kind)
        );
        CREATE INDEX IF NOT EXISTS idx_ec_inv_wa_out_due ON ec_inv_wa_out(status, next_try_at);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_wa_out_person_day ON ec_inv_wa_out(person_id, created_at);
    `);
    const R = 'ec_inv_wa_req';

    // ---- interruptores y topes (sin fila = de fábrica: TODO apagado) ----
    const isGlobalOn = () => readSetting(GLOBAL_KEY) === '1';
    const isServiceOn = () => readSetting(SERVICE_KEY) === '1';
    const getCaps = () => ({ perPerson: clampInt(readSetting(CAP_PERSON_KEY), 1, CAP_PERSON_CEIL, CAP_PERSON_DEFAULT), global: clampInt(readSetting(CAP_GLOBAL_KEY), 1, CAP_GLOBAL_CEIL, CAP_GLOBAL_DEFAULT) });
    function setCaps({ perPerson, global }) {
        const cur = getCaps();
        if (perPerson !== undefined) writeSetting(CAP_PERSON_KEY, clampInt(perPerson, 1, CAP_PERSON_CEIL, cur.perPerson));
        if (global !== undefined) writeSetting(CAP_GLOBAL_KEY, clampInt(global, 1, CAP_GLOBAL_CEIL, cur.global));
        return getCaps();
    }
    // Lo que falta para poder mandar mensajes (por NOMBRE de variable; nunca un valor)
    function readiness() {
        const e = env(); const st = adapter.status(e);
        const support = mailAdapter.isAddress(String(e.MAIL_SUPPORT_EMAIL || '').trim());
        const textsReviewed = String(e.MSG_TEXTS_REVIEWED || '') === '1';
        const missing = [...(st.configured ? [] : ['MSG_TRANSPORT']), ...(support ? [] : ['MAIL_SUPPORT_EMAIL']), ...(textsReviewed ? [] : ['MSG_TEXTS_REVIEWED'])];
        return { provider: !!st.configured, testOnly: !!st.testOnly, support, textsReviewed, ready: !!st.configured && support && textsReviewed, missing };
    }
    // ¿Se puede mandar por WhatsApp ahora? Si no, POR QUÉ (en este orden): PROVIDER · SUPPORT · TEXTS · GLOBAL_OFF · SERVICE_OFF
    function availability() {
        const r = readiness();
        const reason = !r.provider ? 'PROVIDER' : !r.support ? 'SUPPORT' : !r.textsReviewed ? 'TEXTS' : !isGlobalOn() ? 'GLOBAL_OFF' : !isServiceOn() ? 'SERVICE_OFF' : '';
        return { available: !reason, reason };
    }
    function setSwitch(which, on) {
        if (on && !readiness().ready) return { error: 'MSG_NOT_READY', missing: readiness().missing };
        writeSetting(which === 'global' ? GLOBAL_KEY : SERVICE_KEY, on ? '1' : '0');
        return { global: isGlobalOn(), service: isServiceOn() };
    }

    // ---- consentimiento (por persona y razón social) ----
    const mapConsent = (r) => (r ? { entityId: r.entity_id, version: r.version, grantedAt: r.granted_at, revokedAt: r.revoked_at || '', granted: !r.revoked_at, current: !r.revoked_at && r.version === tpl.CONSENT_VERSION } : null);
    const getConsent = (personId, entityId) => mapConsent(db.prepare('SELECT * FROM ec_inv_wa_consent WHERE person_id = ? AND entity_id = ?').get(pid(personId), Number(entityId) || 0));
    const hasConsent = (personId, entityId) => { const c = getConsent(personId, entityId); return !!(c && c.current); };
    const listConsents = (personId) => db.prepare('SELECT * FROM ec_inv_wa_consent WHERE person_id = ? ORDER BY entity_id').all(pid(personId)).map(mapConsent);
    function grantConsent(personId, entityId, version, nowMs = Date.now()) {
        const ent = getEntity(personId, entityId);
        if (!ent) return { error: 'NOT_FOUND' };
        if (ent.archived) return { error: 'ENTITY_ARCHIVED' };
        if (version !== tpl.CONSENT_VERSION) return { error: 'CONSENT_VERSION' };
        db.prepare(`INSERT INTO ec_inv_wa_consent (person_id, entity_id, version, granted_at) VALUES (?, ?, ?, ?)
            ON CONFLICT(person_id, entity_id) DO UPDATE SET version = excluded.version, granted_at = excluded.granted_at, revoked_at = NULL`).run(pid(personId), ent.id, version, isoSec(nowMs));
        return { consent: getConsent(personId, ent.id) };
    }
    function revokeConsent(personId, entityId, nowMs = Date.now()) {
        return db.transaction(() => {
            const cur = getConsent(personId, entityId);
            if (!cur) return { ok: true, stopped: 0 };
            if (!cur.revokedAt) db.prepare('UPDATE ec_inv_wa_consent SET revoked_at = ? WHERE person_id = ? AND entity_id = ?').run(isoSec(nowMs), pid(personId), cur.entityId);
            const actives = db.prepare("SELECT id FROM ec_inv_wa_req WHERE person_id = ? AND entity_id = ? AND state = 'active'").all(pid(personId), cur.entityId);
            actives.forEach((r) => stopRequest(r.id, 'consent_revoked', nowMs));
            return { ok: true, stopped: actives.length };
        })();
    }

    // ---- solicitudes ----
    const getReq = (id) => db.prepare(`SELECT * FROM ${R} WHERE id = ?`).get(Number(id) || 0);
    const reqsOfExpense = (personId, expenseId) => db.prepare(`SELECT * FROM ${R} WHERE person_id = ? AND expense_id = ? ORDER BY id DESC`).all(pid(personId), Number(expenseId) || 0);
    const outsOf = (reqId) => db.prepare('SELECT * FROM ec_inv_wa_out WHERE req_id = ? ORDER BY id').all(reqId);
    function stopRequest(reqId, reason, nowMs = Date.now()) {
        const r = getReq(reqId);
        if (!r || r.state !== 'active') return false;
        db.transaction(() => {
            db.prepare(`UPDATE ${R} SET state = 'stopped', stop_reason = ?, stopped_at = ? WHERE id = ?`).run(reason, isoSec(nowMs), r.id);
            db.prepare("UPDATE ec_inv_wa_out SET status = 'cancelled', error_code = ?, updated_at = ? WHERE req_id = ? AND status IN ('queued', 'sending')").run(reason === 'send_failed' ? '' : reason.toUpperCase(), isoSec(nowMs), r.id);
            addEvent(r.person_id, r.expense_id, 'wa_stopped', reason);
        })();
        return true;
    }
    function reconcileRequest(r, nowMs = Date.now()) {
        if (!r || r.state !== 'active') return '';
        const exp = getExpense(r.person_id, r.expense_id);
        let reason = '';
        if (!exp) reason = 'cancelled';
        else if (exp.status === 'invoiced') reason = 'invoiced';
        else if (exp.status === 'no_invoice') reason = 'no_invoice';
        else if (exp.status === 'problem') reason = 'problem';
        else if (!iv.isNoLimit(exp.deadlineOn) && todayOf(r.person_id, nowMs) > exp.deadlineOn) reason = 'deadline';
        else if (!hasConsent(r.person_id, r.entity_id)) reason = 'consent_revoked';
        if (reason) stopRequest(r.id, reason, nowMs);
        return reason;
    }
    const reconcileExpense = (personId, expenseId, nowMs = Date.now()) => reqsOfExpense(personId, expenseId).filter((r) => r.state === 'active').forEach((r) => reconcileRequest(r, nowMs));

    const countPersonRequestsToday = (personId, nowMs) => db.prepare("SELECT COUNT(*) AS n FROM ec_inv_wa_out WHERE person_id = ? AND kind = 'request' AND substr(created_at, 1, 10) = ?").get(pid(personId), utcDay(nowMs)).n;
    const countGlobalToday = (nowMs) => db.prepare("SELECT COUNT(*) AS n FROM ec_inv_wa_out WHERE substr(created_at, 1, 10) = ? AND error_code <> 'SKIPPED'").get(utcDay(nowMs)).n;
    const addOut = (personId, reqId, kind, nowMs, { status = 'queued', code = '' } = {}) => db.prepare('INSERT OR IGNORE INTO ec_inv_wa_out (person_id, req_id, kind, status, next_try_at, error_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(pid(personId), reqId, kind, status, iso(nowMs), code, isoSec(nowMs)).changes;

    // toPhone = el WhatsApp del comercio (solo dígitos, con clave del país); replyEmail = a dónde quiere la persona que le manden la factura. Los dos se validan aquí otra vez.
    function createRequest(personId, expenseId, f, nowMs = Date.now()) {
        return db.transaction(() => {
            const av = availability();
            if (!av.available) return { error: 'MSG_OFF', reason: av.reason };
            if (!adapter.isPhone(f.toPhone)) return { error: 'WA_TO' };
            if (!mailAdapter.isAddress(f.replyEmail)) return { error: 'MAIL_REPLY' };
            const lang = tpl.LANGS.includes(f.lang) ? f.lang : 'es';
            const exp = getExpense(personId, expenseId);
            if (!exp) return { error: 'NOT_FOUND' };
            reconcileExpense(personId, exp.id, nowMs);
            if (!OPEN_STATES.includes(exp.status)) return { error: 'STATE' };
            if (exp.incomplete) return { error: 'INCOMPLETE' };
            if (!iv.isNoLimit(exp.deadlineOn) && todayOf(personId, nowMs) > exp.deadlineOn) return { error: 'EXPIRED' };
            const ent = getEntity(personId, exp.entityId);
            if (!ent || ent.archived) return { error: 'ENTITY_ARCHIVED' };
            if (!hasConsent(personId, ent.id)) return { error: 'NO_CONSENT' };
            const all = reqsOfExpense(personId, exp.id);
            if (all.some((r) => r.state === 'active')) return { error: 'ALREADY_ACTIVE' };
            if (all.length >= MAX_REQUESTS_PER_EXPENSE) return { error: 'TOO_MANY_REQUESTS' };
            const caps = getCaps();
            if (countPersonRequestsToday(personId, nowMs) >= caps.perPerson) return { error: 'MSG_CAP_PERSON' };
            if (countGlobalToday(nowMs) >= caps.global) return { error: 'MSG_CAP_GLOBAL' };
            const today = todayOf(personId, nowMs);
            let ref = newRef(); while (db.prepare(`SELECT 1 FROM ${R} WHERE ref = ?`).get(ref)) ref = newRef();
            const id = db.prepare(`INSERT INTO ${R} (person_id, expense_id, entity_id, ref, lang, rem3_on, rem7_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
                .run(pid(personId), exp.id, ent.id, ref, lang, ec.addDays(today, 3), ec.addDays(today, 7), isoSec(nowMs)).lastInsertRowid;
            db.prepare(`UPDATE ${R} SET to_phone = ?, reply_email = ? WHERE id = ?`).run(seal(R, 'to_phone', id, f.toPhone), seal(R, 'reply_email', id, f.replyEmail), id);
            addOut(personId, id, 'request', nowMs);
            addEvent(personId, exp.id, 'wa_queued', '');
            return { request: getReq(id) };
        })();
    }
    function cancelRequest(personId, expenseId, nowMs = Date.now()) {
        const exp = getExpense(personId, expenseId);
        if (!exp) return { error: 'NOT_FOUND' };
        const active = reqsOfExpense(personId, exp.id).find((r) => r.state === 'active');
        if (!active) return { error: 'NOT_ACTIVE' };
        stopRequest(active.id, 'cancelled', nowMs);
        return { ok: true };
    }

    // ---- A) «abrir WhatsApp con el mensaje listo»: sin proveedor, sin consentimiento, sin tablas ----
    const manualEvents = (personId, expenseId) => db.prepare("SELECT at, kind FROM ec_inv_events WHERE person_id = ? AND expense_id = ? AND kind IN ('wa_manual', 'wa_manual_reminder') ORDER BY id").all(pid(personId), Number(expenseId) || 0);
    function manualInfo(personId, expenseId, nowMs = Date.now()) {
        const exp = getExpense(personId, expenseId);
        if (!exp) return null;
        const evs = manualEvents(personId, exp.id);
        const first = evs.find((e) => e.kind === 'wa_manual'); const last = evs[evs.length - 1] || null;
        const ent = getEntity(personId, exp.entityId);
        let why = '';
        if (!OPEN_STATES.includes(exp.status)) why = 'STATE';
        else if (exp.incomplete) why = 'INCOMPLETE';
        else if (!iv.isNoLimit(exp.deadlineOn) && todayOf(personId, nowMs) > exp.deadlineOn) why = 'EXPIRED';
        else if (!ent || ent.archived) why = 'ENTITY_ARCHIVED';
        const savedPhone = savedWhatsapp ? defaultAdapter.normalizePhone(savedWhatsapp(personId, exp.merchant)) : '';
        return { open: !why, why, savedPhone, firstAt: first ? first.at : '', lastAt: last ? last.at : '', lastKind: last ? last.kind : '', count: evs.length, canRemind: !!first };
    }
    // El texto y la dirección de WhatsApp (una persona, un gasto). kind 'reminder' solo si ya hubo un primer mensaje.
    function manualPrepare(personId, expenseId, f, nowMs = Date.now()) {
        const info = manualInfo(personId, expenseId, nowMs);
        if (!info) return { error: 'NOT_FOUND' };
        if (!info.open) return { error: info.why };
        const phone = adapter.normalizePhone(f.phone);
        if (!phone) return { error: 'WA_TO' };
        const kind = f.kind === 'reminder' && info.canRemind ? 'reminder' : 'request';
        const lang = tpl.LANGS.includes(f.lang) ? f.lang : 'es';
        const exp = getExpense(personId, expenseId); const ent = getEntity(personId, exp.entityId);
        const first = manualEvents(personId, exp.id).find((e) => e.kind === 'wa_manual');
        const requestedOn = first ? ec.utcMsToLocal(ec.safeZone(getTz(personId)), Date.parse(first.at)).date : '';
        const built = tpl.manual({ lang, kind, merchant: exp.merchant, folio: exp.folio, purchasedOn: exp.purchasedOn, amountCents: exp.amountCents, requestedOn, entity: { name: ent.name, rfc: ent.rfc, zip: ent.zip, regime: ent.regime, cfdiUse: ent.cfdiUse } });
        return { phone, kind, lang, text: built.text, url: `https://wa.me/${phone}?text=${encodeURIComponent(built.text)}` };
    }
    // «Ya lo mandé»: la bitácora dice que se pidió por WhatsApp y «Falta pedirla» pasa a «Pedida» (igual que «Ya la pedí»)
    function manualDone(personId, expenseId, f, nowMs = Date.now()) {
        const info = manualInfo(personId, expenseId, nowMs);
        if (!info) return { error: 'NOT_FOUND' };
        if (!info.open) return { error: info.why };
        const kind = f.kind === 'reminder' && info.canRemind ? 'reminder' : 'request';
        return db.transaction(() => {
            const exp = getExpense(personId, expenseId);
            if (exp.status === 'to_request') { const out = act(personId, exp.id, 'request'); if (out.error) return out; }
            addEvent(personId, exp.id, MANUAL_EVENT[kind], '');
            // Si la persona lo pidió, el número queda guardado en «Negocios» (cifrado, solo suyo) para la próxima vez; si ya hay otro o no cabe, el aviso lo dice
            let saved = '';
            if (f.saveNumber === true && saveWhatsapp) {
                const phone = adapter.normalizePhone(f.phone);
                if (phone) { const out = saveWhatsapp(personId, exp.merchant, phone); saved = out && !out.error ? 'yes' : 'no'; }
            }
            return { ok: true, saved };
        })();
    }

    // ---- lo que ve la persona de un gasto ----
    function expenseWaState(personId, expenseId, nowMs = Date.now()) {
        reconcileExpense(personId, expenseId, nowMs);
        const exp = getExpense(personId, expenseId);
        if (!exp) return null;
        const manual = manualInfo(personId, exp.id, nowMs);
        const av = availability();
        const reqs = reqsOfExpense(personId, exp.id);
        const active = reqs.find((r) => r.state === 'active'); const last = reqs[0] || null;
        const ent = getEntity(personId, exp.entityId);
        const consent = ent ? getConsent(personId, ent.id) : null;
        const shape = (r) => {
            if (!r) return null;
            const outs = outsOf(r.id); const by = Object.fromEntries(outs.map((o) => [o.kind, o]));
            const remState = (kind) => (by[kind] ? by[kind].status : (r.state === 'active' ? 'pending' : 'none'));
            return {
                ref: r.ref, lang: r.lang, state: r.state, stopReason: r.stop_reason, createdAt: r.created_at, firstSentAt: r.first_sent_at || '', stoppedAt: r.stopped_at || '',
                to: (() => { const p = unseal(R, 'to_phone', r.id, r.to_phone); return defaultAdapter.maskPhone(p); })(), reply: maskEmail(unseal(R, 'reply_email', r.id, r.reply_email)),
                reminders: { rem3On: r.rem3_on, rem7On: r.rem7_on, rem3: remState('reminder3'), rem7: remState('reminder7'), planned: !!r.first_sent_at },
                sends: outs.filter((o) => o.error_code !== 'SKIPPED').map((o) => ({ kind: o.kind, status: o.status, attempts: o.attempts, at: o.sent_at || o.created_at, error: o.status === 'failed' || o.status === 'queued' ? o.error_code : '' })),
            };
        };
        const today = todayOf(personId, nowMs);
        const open = OPEN_STATES.includes(exp.status);
        const expired = !iv.isNoLimit(exp.deadlineOn) && today > exp.deadlineOn;
        const auto = { available: av.available, reason: av.reason, consent: { granted: !!(consent && consent.current), entityId: ent ? ent.id : 0, version: tpl.CONSENT_VERSION }, requestsLeft: Math.max(0, MAX_REQUESTS_PER_EXPENSE - reqs.length), request: shape(active || last) };
        if (active) {
            const first = outsOf(active.id).find((o) => o.kind === 'request');
            auto.state = first && first.status === 'sent' ? 'sent' : 'queued';
            auto.paused = !av.available;
        } else if (!av.available) auto.state = 'off';
        else if (!open || expired || !ent || ent.archived) { auto.state = 'unavailable'; auto.why = !open ? 'STATE' : expired ? 'EXPIRED' : 'ENTITY_ARCHIVED'; }
        else if (last && last.stop_reason === 'send_failed') auto.state = 'failed';
        else auto.state = auto.consent.granted ? 'ready' : 'no_consent';
        return { manual, auto };
    }
    function waStatus(personId, nowMs = Date.now()) {
        const av = availability(); const caps = getCaps(); const used = countPersonRequestsToday(personId, nowMs);
        return { available: av.available, reason: av.reason, consentVersion: tpl.CONSENT_VERSION, reminderDays: tpl.REMINDER_DAYS, caps: { perPerson: caps.perPerson, usedToday: used, leftToday: Math.max(0, caps.perPerson - used) }, maxRequestsPerExpense: MAX_REQUESTS_PER_EXPENSE, consents: listConsents(personId).filter((c) => c.granted).map((c) => ({ entityId: c.entityId, version: c.version, current: c.current, grantedAt: c.grantedAt })) };
    }

    // ---- la cola: lo que revisa el reloj del servidor cada minuto (y justo después de pedir) ----
    let running = false;
    const dueReminder = (r, today) => (today >= r.rem7_on ? 'reminder7' : today >= r.rem3_on ? 'reminder3' : '');
    function sweepReminders(nowMs, stats) {
        const av = availability().available;
        const rows = db.prepare(`SELECT * FROM ${R} WHERE state = 'active'`).all();
        for (const r of rows) {
            if (reconcileRequest(r, nowMs)) { stats.stopped += 1; continue; }
            if (!av || !r.first_sent_at) continue;
            const kind = dueReminder(r, todayOf(r.person_id, nowMs));
            if (!kind) continue;
            const have = Object.fromEntries(outsOf(r.id).map((o) => [o.kind, o]));
            if (have[kind]) continue;
            if (countGlobalToday(nowMs) >= getCaps().global) continue;
            db.transaction(() => {
                if (kind === 'reminder7' && !have.reminder3) addOut(r.person_id, r.id, 'reminder3', nowMs, { status: 'cancelled', code: 'SKIPPED' });
                else if (kind === 'reminder7' && have.reminder3.status === 'queued') db.prepare("UPDATE ec_inv_wa_out SET status = 'cancelled', error_code = 'SKIPPED', updated_at = ? WHERE id = ?").run(isoSec(nowMs), have.reminder3.id);
                addOut(r.person_id, r.id, kind, nowMs);
            })();
            stats.enqueued += 1;
        }
    }
    function recoverStale(nowMs) { db.prepare("UPDATE ec_inv_wa_out SET status = 'queued', updated_at = ? WHERE status = 'sending' AND updated_at < ?").run(isoSec(nowMs), isoSec(nowMs - STALE_SENDING_MS)); }
    async function deliver(row, nowMs, stats) {
        const r = getReq(row.req_id);
        if (!r || r.state !== 'active') { db.prepare("UPDATE ec_inv_wa_out SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'queued'").run(isoSec(nowMs), row.id); return; }
        if (reconcileRequest(r, nowMs)) { stats.stopped += 1; return; }
        const exp = getExpense(r.person_id, r.expense_id); const ent = getEntity(r.person_id, r.entity_id);
        if (!exp || !ent) return;
        if (db.prepare("UPDATE ec_inv_wa_out SET status = 'sending', attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'queued'").run(isoSec(nowMs), row.id).changes === 0) return;
        const attempt = row.attempts + 1;
        const e = env();
        const built = tpl.build({ lang: r.lang, kind: row.kind, ref: r.ref, sender: String(e.MSG_SENDER_NAME || 'SGN'), support: String(e.MAIL_SUPPORT_EMAIL || '').trim(), replyEmail: unseal(R, 'reply_email', r.id, r.reply_email), requestedOn: ec.utcMsToLocal(ec.safeZone(getTz(r.person_id)), Date.parse(r.first_sent_at || r.created_at)).date, merchant: exp.merchant, folio: exp.folio, purchasedOn: exp.purchasedOn, amountCents: exp.amountCents, entity: { name: ent.name, rfc: ent.rfc, zip: ent.zip, regime: ent.regime, cfdiUse: ent.cfdiUse } });
        let res;
        try { res = await adapter.send({ to: unseal(R, 'to_phone', r.id, r.to_phone), template: built.template, vars: built.vars, text: built.text, lang: r.lang, ref: r.ref }, e); } catch { res = { ok: false, code: 'ERROR', retry: true }; }
        const at = isoSec(nowMs);
        if (res && res.ok) {
            db.transaction(() => {
                db.prepare("UPDATE ec_inv_wa_out SET status = 'sent', sent_at = ?, error_code = '', updated_at = ? WHERE id = ?").run(at, at, row.id);
                if (row.kind === 'request') {
                    const today = todayOf(r.person_id, nowMs);
                    db.prepare(`UPDATE ${R} SET first_sent_at = ?, rem3_on = ?, rem7_on = ? WHERE id = ?`).run(at, ec.addDays(today, 3), ec.addDays(today, 7), r.id);
                    if (exp.status === 'to_request') act(r.person_id, exp.id, 'request');
                }
                addEvent(r.person_id, exp.id, 'wa_sent', row.kind);
            })();
            stats.sent += 1;
        } else if (res && res.code === 'MSG_OFF') {
            db.prepare("UPDATE ec_inv_wa_out SET status = 'queued', attempts = attempts - 1, updated_at = ? WHERE id = ?").run(at, row.id);
        } else if (res && res.retry && attempt < MAX_ATTEMPTS) {
            db.prepare("UPDATE ec_inv_wa_out SET status = 'queued', next_try_at = ?, error_code = ?, updated_at = ? WHERE id = ?").run(iso(nowMs + BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length) - 1]), String(res.code || 'ERROR'), at, row.id);
            stats.retried += 1;
        } else {
            db.transaction(() => {
                db.prepare("UPDATE ec_inv_wa_out SET status = 'failed', error_code = ?, updated_at = ? WHERE id = ?").run(String((res && res.code) || 'ERROR'), at, row.id);
                addEvent(r.person_id, exp.id, 'wa_failed', row.kind);
                if (row.kind === 'request') stopRequest(r.id, 'send_failed', nowMs);
            })();
            stats.failed += 1;
        }
    }
    // Un solo pase: detiene lo que ya no tiene sentido, programa los recordatorios que toquen y manda lo vencido de la cola. Nunca lanza.
    async function processDue(nowMs = Date.now()) {
        const stats = { sent: 0, failed: 0, retried: 0, enqueued: 0, stopped: 0 };
        if (running) return { ...stats, skipped: true };
        running = true;
        try {
            recoverStale(nowMs);
            sweepReminders(nowMs, stats);
            if (!availability().available) return stats;
            const rows = db.prepare("SELECT * FROM ec_inv_wa_out WHERE status = 'queued' AND next_try_at <= ? ORDER BY id LIMIT ?").all(iso(nowMs), BATCH);
            for (const row of rows) await deliver(row, nowMs, stats);
        } catch (err) { console.error('[WhatsApp de Facturas] revisión:', err && err.code ? err.code : 'ERROR'); } finally { running = false; }
        return stats;
    }
    let timer = null;
    function startScheduler(everyMs) {
        if (timer) return false;
        timer = setInterval(() => { processDue().catch(() => {}); }, Math.max(500, Number(everyMs) || 60000));
        if (timer.unref) timer.unref();
        return true;
    }
    const kick = () => { setImmediate(() => { processDue().catch(() => {}); }); };

    // ---- para el equipo de SGN: solo conteos, sin personas, números, comercios ni importes ----
    function aggregate(nowMs = Date.now()) {
        const one = (sql, ...a) => db.prepare(sql).get(...a).n;
        const day = utcDay(nowMs); const month = iso(nowMs).slice(0, 7);
        return {
            queued: one("SELECT COUNT(*) AS n FROM ec_inv_wa_out WHERE status IN ('queued', 'sending')"),
            sentToday: one("SELECT COUNT(*) AS n FROM ec_inv_wa_out WHERE status = 'sent' AND substr(sent_at, 1, 10) = ?", day),
            failedToday: one("SELECT COUNT(*) AS n FROM ec_inv_wa_out WHERE status = 'failed' AND substr(updated_at, 1, 10) = ?", day),
            sentMonth: one("SELECT COUNT(*) AS n FROM ec_inv_wa_out WHERE status = 'sent' AND substr(sent_at, 1, 7) = ?", month),
            requestsMonth: one('SELECT COUNT(*) AS n FROM ec_inv_wa_req WHERE substr(created_at, 1, 7) = ?', month),
            active: one("SELECT COUNT(*) AS n FROM ec_inv_wa_req WHERE state = 'active'"),
            consents: one('SELECT COUNT(*) AS n FROM ec_inv_wa_consent WHERE revoked_at IS NULL'),
            manualMonth: one("SELECT COUNT(*) AS n FROM ec_inv_events WHERE kind IN ('wa_manual', 'wa_manual_reminder') AND substr(at, 1, 7) = ?", month),
        };
    }
    function deleteAll(personId) {
        ['ec_inv_wa_out', 'ec_inv_wa_req', 'ec_inv_wa_consent'].forEach((table) => db.prepare(`DELETE FROM ${table} WHERE person_id = ?`).run(pid(personId)));
    }

    return {
        waReadiness: readiness, waAvailability: availability, waSetSwitch: setSwitch, waGlobalOn: isGlobalOn, waServiceOn: isServiceOn, waCaps: getCaps, waSetCaps: setCaps, waStatus,
        waConsent: getConsent, waListConsents: listConsents, waGrantConsent: grantConsent, waRevokeConsent: revokeConsent,
        waCreateRequest: createRequest, waCancelRequest: cancelRequest, waExpenseState: expenseWaState, waReconcileExpense: reconcileExpense,
        waManualPrepare: manualPrepare, waManualDone: manualDone, waManualInfo: manualInfo,
        waProcessDue: processDue, waStartScheduler: startScheduler, waKick: kick, waAggregate: aggregate, waDeleteAll: deleteAll,
        waSetAdapter: (a) => { adapter = a || defaultAdapter; }, // solo para pruebas
        WA_LIMITS: { capPersonCeil: CAP_PERSON_CEIL, capGlobalCeil: CAP_GLOBAL_CEIL, maxAttempts: MAX_ATTEMPTS, backoffMs: BACKOFF_MS, maxRequestsPerExpense: MAX_REQUESTS_PER_EXPENSE, stopReasons: STOP_REASONS, manualKinds: MANUAL_KINDS },
    };
};
