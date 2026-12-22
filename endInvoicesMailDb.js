'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 3 (pedir la factura POR CORREO al comercio; Daniel, 2026-12-13). SOLO EL MECANISMO: queda APAGADO hasta que Daniel elija proveedor y dominio de correo.
// Las tablas y la cola de salida; endInvoicesDb.js lo carga con UNA línea y junta lo que exporta. El correo sale por endMailAdapter.js (SMTP leído del entorno) con el texto de endInvoicesMailTemplate.js.
//   ec_inv_mail_consent   el CONSENTIMIENTO por persona y razón social (versión del texto, cuándo lo dio y cuándo lo quitó). Sin él NO sale ni un correo.
//   ec_inv_mail_req       una SOLICITUD por gasto: la referencia al azar, el correo del comercio y el correo donde la persona quiere recibir la factura (CIFRADOS), el idioma, y las fechas de los recordatorios (a los 3 y 7 días)
//   ec_inv_mail_out       la COLA de salida y, a la vez, el REGISTRO de cada envío: tipo (solicitud o recordatorio), estado, intentos, siguiente intento y un CÓDIGO de error. NO guarda ni el cuerpo ni el asunto ni el destinatario:
//                         el correo se arma al momento de mandarlo con los datos de ese instante (si la factura ya llegó, no sale).
// Reglas que se cumplen aquí, en el servidor:
//   · APAGADO por omisión: sin proveedor (SMTP_HOST + MAIL_FROM), sin correo de soporte (MAIL_SUPPORT_EMAIL), sin que alguien confirme la revisión de los textos (MAIL_TEXTS_REVIEWED=1) o con cualquiera de los dos interruptores
//     (el GLOBAL del correo de Mi cartera y el del SERVICIO Facturas) cerrado => availability() dice por qué y las rutas contestan 503 MAIL_OFF. Los interruptores ni se abren mientras falte algo.
//   · Un correo EN NOMBRE de la persona exige su consentimiento expreso ANTES del primer envío, guardado por persona y razón social con la versión del texto; si cambia la versión se pide de nuevo.
//   · Topes: por persona y por día (solo solicitudes nuevas) y global por día (todo lo que sale), con techos fijos que el equipo de SGN no puede pasar. Más una tapa de 3 solicitudes por gasto.
//   · Reintentos con espera creciente (2 min, 10 min, 1 h, 6 h; 5 intentos) solo si el error vale la pena reintentarse; un error del servidor de correo jamás se guarda con su texto, solo un código.
//   · Recordatorios a los 3 y 7 días de la fecha del PRIMER envío, calculados aquí con el día de la persona. Se detienen solos al recibir la factura (Facturada), al vencer el plazo de la pieza 2, si queda «Con problema» o «Sin factura»,
//     si la persona quita su consentimiento, la cancela o el primer envío falla. Si se retrasaron tanto que ya toca el de 7 días, el de 3 se salta (nunca salen dos juntos).
//   · Todo es de la PERSONA: filtra por su id; el equipo de SGN solo ve conteos anónimos (aggregateMail), jamás correos, comercios ni importes.
//   · El BUZÓN DE RECEPCIÓN (correo entrante) NO existe: ver endInvoicesInbox.js.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const iv = require('./endInvoices');
const ec = require('./endCustomers');
const tpl = require('./endInvoicesMailTemplate');
const inbox = require('./endInvoicesInbox');
const defaultAdapter = require('./endMailAdapter');

const GLOBAL_KEY = 'mi_mail_enabled';
const SERVICE_KEY = 'mi_inv_mail_enabled';
const CAP_PERSON_KEY = 'mi_inv_mail_cap_person';
const CAP_GLOBAL_KEY = 'mi_inv_mail_cap_global';
const CAP_PERSON_DEFAULT = 5; const CAP_PERSON_CEIL = 50;
const CAP_GLOBAL_DEFAULT = 200; const CAP_GLOBAL_CEIL = 5000;
const MAX_REQUESTS_PER_EXPENSE = 3;
const MAX_ATTEMPTS = 5;
const BACKOFF_MS = [2 * 60 * 1000, 10 * 60 * 1000, 60 * 60 * 1000, 6 * 60 * 60 * 1000]; // la espera después del intento 1, 2, 3 y 4
const STALE_SENDING_MS = 10 * 60 * 1000;
const BATCH = 20;
const STOP_REASONS = ['invoiced', 'no_invoice', 'problem', 'deadline', 'consent_revoked', 'cancelled', 'send_failed'];
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const iso = (ms) => new Date(ms).toISOString();
const isoSec = (ms) => iso(ms).replace(/\.\d{3}Z$/, 'Z');
const utcDay = (ms) => iso(ms).slice(0, 10);
const clampInt = (raw, min, max, fallback) => { const n = Number(raw); return Number.isInteger(n) && n >= min && n <= max ? n : fallback; };
// la referencia corta al azar de cada solicitud (40 bits en base 32: 8 letras/números sin 0, 1, 8 ni 9)
function newRef() { const b = crypto.randomBytes(5); let n = 0n; for (const x of b) n = (n << 8n) | BigInt(x); let out = ''; for (let i = 0; i < 8; i += 1) { out = B32[Number(n & 31n)] + out; n >>= 5n; } return out; }
const maskEmail = (email) => { const m = /^([^@]+)@(.+)$/.exec(email || ''); return m ? `${m[1].slice(0, 2)}***@${m[2]}` : ''; };

module.exports = function createEndInvoicesMailDb(db, deps) {
    const { getEntity, getExpense, act, addEvent, getTz, todayOf, pid, seal, unseal, readSetting, writeSetting } = deps;
    let adapter = deps.adapter || defaultAdapter;
    const env = deps.env || (() => process.env);
    db.exec(`
        CREATE TABLE IF NOT EXISTS ec_inv_mail_consent (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id  INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            entity_id  INTEGER NOT NULL REFERENCES ec_inv_entities(id) ON DELETE CASCADE,
            version    TEXT NOT NULL,
            granted_at TEXT NOT NULL,
            revoked_at TEXT,
            UNIQUE (person_id, entity_id)
        );
        CREATE TABLE IF NOT EXISTS ec_inv_mail_req (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            expense_id  INTEGER NOT NULL REFERENCES ec_inv_expenses(id) ON DELETE CASCADE,
            entity_id   INTEGER NOT NULL REFERENCES ec_inv_entities(id) ON DELETE CASCADE,
            ref         TEXT NOT NULL UNIQUE,
            to_email    TEXT NOT NULL DEFAULT '',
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
        CREATE INDEX IF NOT EXISTS idx_ec_inv_mail_req_expense ON ec_inv_mail_req(expense_id, id);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_mail_req_person ON ec_inv_mail_req(person_id);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_ec_inv_mail_req_active ON ec_inv_mail_req(expense_id) WHERE state = 'active';
        CREATE TABLE IF NOT EXISTS ec_inv_mail_out (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            person_id   INTEGER NOT NULL REFERENCES ec_persons(id) ON DELETE CASCADE,
            req_id      INTEGER NOT NULL REFERENCES ec_inv_mail_req(id) ON DELETE CASCADE,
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
        CREATE INDEX IF NOT EXISTS idx_ec_inv_mail_out_due ON ec_inv_mail_out(status, next_try_at);
        CREATE INDEX IF NOT EXISTS idx_ec_inv_mail_out_person_day ON ec_inv_mail_out(person_id, created_at);
    `);
    const R = 'ec_inv_mail_req';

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
    // Lo que falta para poder mandar correos (por NOMBRE de variable; nunca un valor)
    function readiness() {
        const e = env(); const st = adapter.status(e);
        const support = defaultAdapter.isAddress(String(e.MAIL_SUPPORT_EMAIL || '').trim());
        const textsReviewed = String(e.MAIL_TEXTS_REVIEWED || '') === '1';
        const missing = [...st.missing, ...(support ? [] : ['MAIL_SUPPORT_EMAIL']), ...(textsReviewed ? [] : ['MAIL_TEXTS_REVIEWED'])];
        return { provider: !!st.configured, support, textsReviewed, ready: st.configured && support && textsReviewed, missing, secure: st.secure, auth: st.auth };
    }
    // ¿Se puede mandar correo ahora? Si no, POR QUÉ (en este orden): PROVIDER · SUPPORT · TEXTS · GLOBAL_OFF · SERVICE_OFF
    function availability() {
        const r = readiness();
        const reason = !r.provider ? 'PROVIDER' : !r.support ? 'SUPPORT' : !r.textsReviewed ? 'TEXTS' : !isGlobalOn() ? 'GLOBAL_OFF' : !isServiceOn() ? 'SERVICE_OFF' : '';
        return { available: !reason, reason };
    }
    // Abrir un interruptor exige que todo lo demás esté listo (cerrar siempre se puede)
    function setSwitch(which, on) {
        if (on && !readiness().ready) return { error: 'MAIL_NOT_READY', missing: readiness().missing };
        writeSetting(which === 'global' ? GLOBAL_KEY : SERVICE_KEY, on ? '1' : '0');
        return { global: isGlobalOn(), service: isServiceOn() };
    }

    // ---- consentimiento (por persona y razón social) ----
    const mapConsent = (r) => (r ? { entityId: r.entity_id, version: r.version, grantedAt: r.granted_at, revokedAt: r.revoked_at || '', granted: !r.revoked_at, current: !r.revoked_at && r.version === tpl.CONSENT_VERSION } : null);
    const getConsent = (personId, entityId) => mapConsent(db.prepare('SELECT * FROM ec_inv_mail_consent WHERE person_id = ? AND entity_id = ?').get(pid(personId), Number(entityId) || 0));
    const hasConsent = (personId, entityId) => { const c = getConsent(personId, entityId); return !!(c && c.current); };
    const listConsents = (personId) => db.prepare('SELECT * FROM ec_inv_mail_consent WHERE person_id = ? ORDER BY entity_id').all(pid(personId)).map(mapConsent);
    function grantConsent(personId, entityId, version, nowMs = Date.now()) {
        const ent = getEntity(personId, entityId);
        if (!ent) return { error: 'NOT_FOUND' };
        if (ent.archived) return { error: 'ENTITY_ARCHIVED' };
        if (version !== tpl.CONSENT_VERSION) return { error: 'CONSENT_VERSION' };
        db.prepare(`INSERT INTO ec_inv_mail_consent (person_id, entity_id, version, granted_at) VALUES (?, ?, ?, ?)
            ON CONFLICT(person_id, entity_id) DO UPDATE SET version = excluded.version, granted_at = excluded.granted_at, revoked_at = NULL`).run(pid(personId), ent.id, version, isoSec(nowMs));
        return { consent: getConsent(personId, ent.id) };
    }
    function revokeConsent(personId, entityId, nowMs = Date.now()) {
        return db.transaction(() => {
            const cur = getConsent(personId, entityId);
            if (!cur) return { ok: true, stopped: 0 };
            if (!cur.revokedAt) db.prepare('UPDATE ec_inv_mail_consent SET revoked_at = ? WHERE person_id = ? AND entity_id = ?').run(isoSec(nowMs), pid(personId), cur.entityId);
            const actives = db.prepare("SELECT id FROM ec_inv_mail_req WHERE person_id = ? AND entity_id = ? AND state = 'active'").all(pid(personId), cur.entityId);
            actives.forEach((r) => stopRequest(r.id, 'consent_revoked', nowMs));
            return { ok: true, stopped: actives.length };
        })();
    }

    // ---- solicitudes ----
    const getReq = (id) => db.prepare(`SELECT * FROM ${R} WHERE id = ?`).get(Number(id) || 0);
    const reqsOfExpense = (personId, expenseId) => db.prepare(`SELECT * FROM ${R} WHERE person_id = ? AND expense_id = ? ORDER BY id DESC`).all(pid(personId), Number(expenseId) || 0);
    const outsOf = (reqId) => db.prepare('SELECT * FROM ec_inv_mail_out WHERE req_id = ? ORDER BY id').all(reqId);
    function stopRequest(reqId, reason, nowMs = Date.now()) {
        const r = getReq(reqId);
        if (!r || r.state !== 'active') return false;
        db.transaction(() => {
            db.prepare(`UPDATE ${R} SET state = 'stopped', stop_reason = ?, stopped_at = ? WHERE id = ?`).run(reason, isoSec(nowMs), r.id);
            db.prepare("UPDATE ec_inv_mail_out SET status = 'cancelled', error_code = ?, updated_at = ? WHERE req_id = ? AND status IN ('queued', 'sending')").run(reason === 'send_failed' ? '' : reason.toUpperCase(), isoSec(nowMs), r.id);
            addEvent(r.person_id, r.expense_id, 'mail_stopped', reason);
        })();
        return true;
    }
    // ¿Ya no tiene sentido seguir con esta solicitud? Si no, se detiene (con su motivo). Devuelve el motivo o ''.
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

    const countPersonRequestsToday = (personId, nowMs) => db.prepare("SELECT COUNT(*) AS n FROM ec_inv_mail_out WHERE person_id = ? AND kind = 'request' AND substr(created_at, 1, 10) = ?").get(pid(personId), utcDay(nowMs)).n;
    const countGlobalToday = (nowMs) => db.prepare("SELECT COUNT(*) AS n FROM ec_inv_mail_out WHERE substr(created_at, 1, 10) = ? AND error_code <> 'SKIPPED'").get(utcDay(nowMs)).n;
    const addOut = (personId, reqId, kind, nowMs, { status = 'queued', code = '' } = {}) => db.prepare('INSERT OR IGNORE INTO ec_inv_mail_out (person_id, req_id, kind, status, next_try_at, error_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(pid(personId), reqId, kind, status, iso(nowMs), code, isoSec(nowMs)).changes;

    // toEmail = el correo del comercio; replyEmail = a dónde quiere la persona que le manden la factura. Los dos se validan aquí otra vez.
    function createRequest(personId, expenseId, f, nowMs = Date.now()) {
        return db.transaction(() => {
            const av = availability();
            if (!av.available) return { error: 'MAIL_OFF', reason: av.reason };
            if (!defaultAdapter.isAddress(f.toEmail)) return { error: 'MAIL_TO' };
            if (!defaultAdapter.isAddress(f.replyEmail)) return { error: 'MAIL_REPLY' };
            const lang = tpl.LANGS.includes(f.lang) ? f.lang : 'es';
            const exp = getExpense(personId, expenseId);
            if (!exp) return { error: 'NOT_FOUND' };
            reconcileExpense(personId, exp.id, nowMs);
            if (!['to_request', 'requested'].includes(exp.status)) return { error: 'STATE' };
            if (exp.incomplete) return { error: 'INCOMPLETE' }; // gasto rápido: primero se revisa lo que se puso solo
            if (!iv.isNoLimit(exp.deadlineOn) && todayOf(personId, nowMs) > exp.deadlineOn) return { error: 'EXPIRED' };
            const ent = getEntity(personId, exp.entityId);
            if (!ent || ent.archived) return { error: 'ENTITY_ARCHIVED' };
            if (!hasConsent(personId, ent.id)) return { error: 'NO_CONSENT' };
            const all = reqsOfExpense(personId, exp.id);
            if (all.some((r) => r.state === 'active')) return { error: 'ALREADY_ACTIVE' };
            if (all.length >= MAX_REQUESTS_PER_EXPENSE) return { error: 'TOO_MANY_REQUESTS' };
            const caps = getCaps();
            if (countPersonRequestsToday(personId, nowMs) >= caps.perPerson) return { error: 'MAIL_CAP_PERSON' };
            if (countGlobalToday(nowMs) >= caps.global) return { error: 'MAIL_CAP_GLOBAL' };
            const today = todayOf(personId, nowMs);
            let ref = newRef(); while (db.prepare(`SELECT 1 FROM ${R} WHERE ref = ?`).get(ref)) ref = newRef();
            const id = db.prepare(`INSERT INTO ${R} (person_id, expense_id, entity_id, ref, lang, rem3_on, rem7_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
                .run(pid(personId), exp.id, ent.id, ref, lang, ec.addDays(today, 3), ec.addDays(today, 7), isoSec(nowMs)).lastInsertRowid;
            db.prepare(`UPDATE ${R} SET to_email = ?, reply_email = ? WHERE id = ?`).run(seal(R, 'to_email', id, f.toEmail), seal(R, 'reply_email', id, f.replyEmail), id);
            addOut(personId, id, 'request', nowMs);
            addEvent(personId, exp.id, 'mail_queued', '');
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

    // ---- lo que ve la persona de un gasto ----
    function expenseMailState(personId, expenseId, nowMs = Date.now()) {
        reconcileExpense(personId, expenseId, nowMs);
        const exp = getExpense(personId, expenseId);
        if (!exp) return null;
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
                to: maskEmail(unseal(R, 'to_email', r.id, r.to_email)), reply: maskEmail(unseal(R, 'reply_email', r.id, r.reply_email)),
                reminders: { rem3On: r.rem3_on, rem7On: r.rem7_on, rem3: remState('reminder3'), rem7: remState('reminder7'), planned: !!r.first_sent_at },
                sends: outs.filter((o) => o.error_code !== 'SKIPPED').map((o) => ({ kind: o.kind, status: o.status, attempts: o.attempts, at: o.sent_at || o.created_at, error: o.status === 'failed' || o.status === 'queued' ? o.error_code : '' })),
            };
        };
        const today = todayOf(personId, nowMs);
        const open = ['to_request', 'requested'].includes(exp.status);
        const expired = !iv.isNoLimit(exp.deadlineOn) && today > exp.deadlineOn;
        const body = { available: av.available, reason: av.reason, consent: { granted: !!(consent && consent.current), entityId: ent ? ent.id : 0, version: tpl.CONSENT_VERSION }, requestsLeft: Math.max(0, MAX_REQUESTS_PER_EXPENSE - reqs.length), request: shape(active || last) };
        if (active) {
            const first = outsOf(active.id).find((o) => o.kind === 'request');
            body.state = first && first.status === 'sent' ? 'sent' : 'queued';
            body.paused = !av.available;
        } else if (!av.available) body.state = 'off';
        else if (!open || expired || !ent || ent.archived) { body.state = 'unavailable'; body.why = !open ? 'STATE' : expired ? 'EXPIRED' : 'ENTITY_ARCHIVED'; }
        else if (last && last.stop_reason === 'send_failed') body.state = 'failed';
        else body.state = body.consent.granted ? 'ready' : 'no_consent';
        return body;
    }
    function mailStatus(personId, nowMs = Date.now()) {
        const av = availability(); const caps = getCaps(); const used = countPersonRequestsToday(personId, nowMs);
        return { available: av.available, reason: av.reason, consentVersion: tpl.CONSENT_VERSION, reminderDays: tpl.REMINDER_DAYS, caps: { perPerson: caps.perPerson, usedToday: used, leftToday: Math.max(0, caps.perPerson - used) }, maxRequestsPerExpense: MAX_REQUESTS_PER_EXPENSE, consents: listConsents(personId).filter((c) => c.current).map((c) => c.entityId) };
    }

    // ---- la cola: lo que revisa el reloj del servidor cada minuto (y justo después de pedir) ----
    let running = false;
    const dueReminder = (r, today) => (today >= r.rem7_on ? 'reminder7' : today >= r.rem3_on ? 'reminder3' : '');
    function sweepReminders(nowMs, stats) {
        const av = availability().available;
        const rows = db.prepare(`SELECT * FROM ${R} WHERE state = 'active'`).all();
        for (const r of rows) {
            if (reconcileRequest(r, nowMs)) { stats.stopped += 1; continue; }
            if (!av || !r.first_sent_at) continue; // los recordatorios cuentan desde el PRIMER envío y solo salen con el correo prendido
            const kind = dueReminder(r, todayOf(r.person_id, nowMs));
            if (!kind) continue;
            const have = Object.fromEntries(outsOf(r.id).map((o) => [o.kind, o]));
            if (have[kind]) continue;
            if (countGlobalToday(nowMs) >= getCaps().global) continue; // tope global del día: se vuelve a intentar mañana
            db.transaction(() => {
                if (kind === 'reminder7' && !have.reminder3) addOut(r.person_id, r.id, 'reminder3', nowMs, { status: 'cancelled', code: 'SKIPPED' }); // nunca salen dos juntos
                else if (kind === 'reminder7' && have.reminder3.status === 'queued') db.prepare("UPDATE ec_inv_mail_out SET status = 'cancelled', error_code = 'SKIPPED', updated_at = ? WHERE id = ?").run(isoSec(nowMs), have.reminder3.id);
                addOut(r.person_id, r.id, kind, nowMs);
            })();
            stats.enqueued += 1;
        }
    }
    function recoverStale(nowMs) { db.prepare("UPDATE ec_inv_mail_out SET status = 'queued', updated_at = ? WHERE status = 'sending' AND updated_at < ?").run(isoSec(nowMs), isoSec(nowMs - STALE_SENDING_MS)); }
    async function deliver(row, nowMs, stats) {
        const r = getReq(row.req_id);
        if (!r || r.state !== 'active') { db.prepare("UPDATE ec_inv_mail_out SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'queued'").run(isoSec(nowMs), row.id); return; }
        if (reconcileRequest(r, nowMs)) { stats.stopped += 1; return; }
        const exp = getExpense(r.person_id, r.expense_id); const ent = getEntity(r.person_id, r.entity_id);
        if (!exp || !ent) return;
        if (db.prepare("UPDATE ec_inv_mail_out SET status = 'sending', attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'queued'").run(isoSec(nowMs), row.id).changes === 0) return;
        const attempt = row.attempts + 1;
        const e = env();
        const text = tpl.build({ lang: r.lang, kind: row.kind, ref: r.ref, sender: String(e.MAIL_FROM_NAME || 'SGN'), support: String(e.MAIL_SUPPORT_EMAIL || '').trim(), replyEmail: unseal(R, 'reply_email', r.id, r.reply_email), requestedOn: ec.utcMsToLocal(ec.safeZone(getTz(r.person_id)), Date.parse(r.first_sent_at || r.created_at)).date, merchant: exp.merchant, folio: exp.folio, purchasedOn: exp.purchasedOn, amountCents: exp.amountCents, entity: ent });
        let res;
        try { res = await adapter.send({ to: unseal(R, 'to_email', r.id, r.to_email), subject: text.subject, text: text.text, replyTo: unseal(R, 'reply_email', r.id, r.reply_email), ref: r.ref }, e); } catch { res = { ok: false, code: 'ERROR', retry: true }; }
        const at = isoSec(nowMs);
        if (res && res.ok) {
            db.transaction(() => {
                db.prepare("UPDATE ec_inv_mail_out SET status = 'sent', sent_at = ?, error_code = '', updated_at = ? WHERE id = ?").run(at, at, row.id);
                if (row.kind === 'request') {
                    const today = todayOf(r.person_id, nowMs);
                    db.prepare(`UPDATE ${R} SET first_sent_at = ?, rem3_on = ?, rem7_on = ? WHERE id = ?`).run(at, ec.addDays(today, 3), ec.addDays(today, 7), r.id);
                    if (exp.status === 'to_request') act(r.person_id, exp.id, 'request'); // «Falta pedirla» pasa a «Pedida»
                }
                addEvent(r.person_id, exp.id, 'mail_sent', row.kind);
            })();
            stats.sent += 1;
        } else if (res && res.code === 'MAIL_OFF') {
            db.prepare("UPDATE ec_inv_mail_out SET status = 'queued', attempts = attempts - 1, updated_at = ? WHERE id = ?").run(at, row.id); // se apagó en pleno camino: no cuenta como intento
        } else if (res && res.retry && attempt < MAX_ATTEMPTS) {
            db.prepare("UPDATE ec_inv_mail_out SET status = 'queued', next_try_at = ?, error_code = ?, updated_at = ? WHERE id = ?").run(iso(nowMs + BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length) - 1]), String(res.code || 'ERROR'), at, row.id);
            stats.retried += 1;
        } else {
            db.transaction(() => {
                db.prepare("UPDATE ec_inv_mail_out SET status = 'failed', error_code = ?, updated_at = ? WHERE id = ?").run(String((res && res.code) || 'ERROR'), at, row.id);
                addEvent(r.person_id, exp.id, 'mail_failed', row.kind);
                if (row.kind === 'request') stopRequest(r.id, 'send_failed', nowMs);
            })();
            stats.failed += 1;
        }
    }
    // Un solo pase: detiene lo que ya no tiene sentido, programa los recordatorios que toquen y manda lo que esté vencido en la cola. Nunca lanza.
    async function processDue(nowMs = Date.now()) {
        const stats = { sent: 0, failed: 0, retried: 0, enqueued: 0, stopped: 0 };
        if (running) return { ...stats, skipped: true };
        running = true;
        try {
            recoverStale(nowMs);
            sweepReminders(nowMs, stats);
            if (!availability().available) return stats;
            const rows = db.prepare("SELECT * FROM ec_inv_mail_out WHERE status = 'queued' AND next_try_at <= ? ORDER BY id LIMIT ?").all(iso(nowMs), BATCH);
            for (const row of rows) await deliver(row, nowMs, stats);
        } catch (err) { console.error('[correo de Facturas] revisión:', err && err.code ? err.code : 'ERROR'); } finally { running = false; }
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

    // ---- para el equipo de SGN: solo conteos, sin personas, correos ni comercios ----
    function aggregateMail(nowMs = Date.now()) {
        const one = (sql, ...a) => db.prepare(sql).get(...a).n;
        const day = utcDay(nowMs); const month = iso(nowMs).slice(0, 7);
        return {
            queued: one("SELECT COUNT(*) AS n FROM ec_inv_mail_out WHERE status IN ('queued', 'sending')"),
            sentToday: one("SELECT COUNT(*) AS n FROM ec_inv_mail_out WHERE status = 'sent' AND substr(sent_at, 1, 10) = ?", day),
            failedToday: one("SELECT COUNT(*) AS n FROM ec_inv_mail_out WHERE status = 'failed' AND substr(updated_at, 1, 10) = ?", day),
            sentMonth: one("SELECT COUNT(*) AS n FROM ec_inv_mail_out WHERE status = 'sent' AND substr(sent_at, 1, 7) = ?", month),
            requestsMonth: one('SELECT COUNT(*) AS n FROM ec_inv_mail_req WHERE substr(created_at, 1, 7) = ?', month),
            active: one("SELECT COUNT(*) AS n FROM ec_inv_mail_req WHERE state = 'active'"),
            consents: one('SELECT COUNT(*) AS n FROM ec_inv_mail_consent WHERE revoked_at IS NULL'),
        };
    }
    function deleteAllMail(personId) {
        ['ec_inv_mail_out', 'ec_inv_mail_req', 'ec_inv_mail_consent'].forEach((table) => db.prepare(`DELETE FROM ${table} WHERE person_id = ?`).run(pid(personId)));
    }

    return {
        mailReadiness: readiness, mailAvailability: availability, mailSetSwitch: setSwitch, mailGlobalOn: isGlobalOn, mailServiceOn: isServiceOn, mailCaps: getCaps, mailSetCaps: setCaps, mailStatus,
        mailConsent: getConsent, mailListConsents: listConsents, mailGrantConsent: grantConsent, mailRevokeConsent: revokeConsent,
        mailCreateRequest: createRequest, mailCancelRequest: cancelRequest, mailExpenseState: expenseMailState, mailReconcileExpense: reconcileExpense,
        mailProcessDue: processDue, mailStartScheduler: startScheduler, mailKick: kick, mailAggregate: aggregateMail, mailDeleteAll: deleteAllMail,
        mailInbound: { expectedAddress: inbox.expectedAddress, status: inbox.status },
        mailSetAdapter: (a) => { adapter = a || defaultAdapter; }, // solo para pruebas
        MAIL_LIMITS: { capPersonCeil: CAP_PERSON_CEIL, capGlobalCeil: CAP_GLOBAL_CEIL, maxAttempts: MAX_ATTEMPTS, backoffMs: BACKOFF_MS, maxRequestsPerExpense: MAX_REQUESTS_PER_EXPENSE, stopReasons: STOP_REASONS },
    };
};
