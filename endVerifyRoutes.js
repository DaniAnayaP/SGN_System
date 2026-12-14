'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · VERIFICACIÓN DEL CELULAR (Daniel, 2026-12-12). Las rutas de la PERSONA (/api/public/mi/verify/*); endPersonsRoutes.js las registra con UNA llamada y le pasa su misma sesión de persona.
// La pantalla del equipo de SGN (el interruptor y los totales) está al final de «Soporte de Mi cartera» (endPersonsSupportRoutes.js). Las reglas puras están en endVerify.js, las tablas en endVerifyDb.js y el envío
// de mensajes en endVerifyTransport.js (hoy SIN proveedor: nadie puede verificar hasta que SGN contrate uno y lo enchufe).
//
//   · Un INTERRUPTOR global (apagado por omisión). Apagado: la app se ve y se porta como siempre (estas rutas contestan 403 VERIFY_OFF y /me no dice nada). Abierto SIN proveedor: 503 VERIFY_NO_PROVIDER con un
//     mensaje claro; nadie queda verificado y Préstamos (que exige la verificación) queda bloqueado hasta que haya proveedor.
//   · «Verificar mi celular» (con sesión): pide un código al número de la cuenta y lo confirma. La verificación vale solo para ese número.
//   · «Olvidé mi PIN» (sin sesión): un código al celular YA verificado y un PIN nuevo. La respuesta de pedir el código es SIEMPRE la misma exista o no la cuenta, esté verificada o no (no se puede averiguar qué celulares
//     tienen cuenta); lo mismo al confirmar. Cierra todas las sesiones de esa persona. El PIN temporal de soporte (Pulido) no se toca.
//   · Límites: 1 código cada 60 s, 5 por hora por celular, 6 por hora por persona, un tope general por día y límites por dirección de internet. Cada código vence a los 10 min, se usa una vez y tiene 5 intentos.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const ep = require('./endPersons');
const ev = require('./endVerify');
const { getTransport } = require('./endVerifyTransport');

module.exports = function registerEndVerifyRoutes(app, deps) {
    const { rateLimit, endVerify: vstore, endPersons: store, withPerson, secure, pageLimiter, hashPassword, secret } = deps;
    const logAct = deps.logAct || (() => false); // Actividad: anota «verificaste tu celular» (nunca cambia lo que responde la ruta)
    const transport = deps.transport || getTransport();
    const keys = ev.deriveKeys(secret);
    const ipLimiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const sendIpLimiter = ipLimiter(60 * 60 * 1000, 30);
    const confirmIpLimiter = ipLimiter(15 * 60 * 1000, 40);
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const bad = (res, code, status, extra = {}) => res.status(status).json({ code, ...extra });
    const HTTP = { TOO_SOON: 429, SEND_LIMIT: 429, VERIFY_BUSY: 503, SEND_FAILED: 502 };

    // Puertas: el interruptor y el proveedor (sin proveedor, abierto = bloqueado con su propio código)
    const gate = (req, res, next) => (vstore.isEnabled() ? (transport.ready ? next() : bad(res, 'VERIFY_NO_PROVIDER', 503)) : bad(res, 'VERIFY_OFF', 403));

    // Lo que /me le dice a la persona: apagado = nada (la app se ve igual que siempre)
    const meSummary = (person) => {
        if (!vstore.isEnabled()) return { enabled: false };
        const v = vstore.getVerified(person);
        return { enabled: true, available: !!transport.ready, verified: !!v, verifiedAt: v ? v.verifiedAt : '', phoneMasked: ep.maskPhone(person.phone) };
    };
    // Préstamos (y lo que lo pida) exige el celular verificado SOLO con el interruptor abierto. null = puede seguir; si no, { status, code }
    const requirePhoneVerified = (person) => {
        if (!vstore.isEnabled()) return null;
        if (!transport.ready) return { status: 503, code: 'VERIFY_NO_PROVIDER' };
        return vstore.isPhoneVerified(person) ? null : { status: 403, code: 'PHONE_NOT_VERIFIED' };
    };

    // Pedir un código. `person` es null cuando ese celular no tiene una cuenta con celular verificado: se cuenta el envío igual (mismos límites, misma respuesta) pero no se manda nada.
    async function deliver({ person, phone, purpose, lang, wait }) {
        const pk = ev.phoneKey(keys, phone);
        const st = vstore.sendStats(pk, person ? person.id : null, purpose);
        const since = Date.now() - st.lastAtMs;
        if (st.lastAtMs && since < ev.RESEND_MS) return { error: 'TOO_SOON', retryIn: Math.max(1, Math.ceil((ev.RESEND_MS - since) / 1000)) };
        if (st.phoneHour >= ev.PER_PHONE_PER_HOUR || st.personHour >= ev.PER_PERSON_PER_HOUR) return { error: 'SEND_LIMIT' };
        if (st.globalDay >= ev.GLOBAL_PER_DAY) return { error: 'VERIFY_BUSY' };
        vstore.recordSend(pk, person ? person.id : null, purpose);
        if (!person) return { ok: true };
        const code = ev.generateCode(); const nonce = ev.newNonce();
        const issued = vstore.issueCode(person.id, purpose, phone, nonce, ev.hashCode(keys, { purpose, personId: person.id, phone, nonce, code }));
        const job = Promise.resolve().then(() => transport.send({ to: phone, text: ev.messageFor(purpose, code, lang), lang: ev.cleanLang(lang) }));
        const failed = () => { vstore.closeCode(issued.id, 'send_failed'); console.warn('[verificación] el proveedor no pudo enviar un código.'); }; // sin número, sin texto, sin código
        if (wait) { try { await job; } catch { failed(); return { error: 'SEND_FAILED' }; } return { ok: true }; }
        job.catch(failed);
        return { ok: true };
    }
    // Comparar un código en tiempo constante. Con o sin código vigente se hace el mismo trabajo (así no se nota la diferencia).
    function matches({ live, personId, purpose, phone, code }) {
        const expected = live ? live.codeHash : ev.hashCode(keys, { purpose, personId: 0, phone: '0', nonce: '0'.repeat(32), code: '000000' });
        const given = ev.hashCode(keys, { purpose, personId: live ? personId : 0, phone: live ? live.phone : '0', nonce: live ? live.nonce : '0'.repeat(32), code });
        return ev.safeEqualHex(given, expected) && !!live;
    }
    const fail = (res, out) => bad(res, out.error, HTTP[out.error] || 400, out.retryIn ? { retryIn: out.retryIn } : {});
    const ok = (extra = {}) => ({ ok: true, resendIn: Math.round(ev.RESEND_MS / 1000), expiresIn: Math.round(ev.CODE_TTL_MS / 1000), ...extra });

    // ---- lo único que se puede saber SIN sesión: si «Olvidé mi PIN» está disponible ----
    app.get('/api/public/mi/verify/status', pageLimiter, secure, (req, res) => {
        const enabled = vstore.isEnabled();
        res.json({ enabled, available: enabled && !!transport.ready });
    });

    // ---- verificar el celular de la cuenta (con sesión) ----
    app.post('/api/public/mi/verify/phone/send', secure, sendIpLimiter, withPerson, gate, async (req, res) => {
        const person = req.mi.person;
        if (vstore.isPhoneVerified(person)) return bad(res, 'ALREADY_VERIFIED', 409);
        const out = await deliver({ person, phone: person.phone, purpose: 'verify-phone', lang: (req.body || {}).lang, wait: true });
        if (out.error) return fail(res, out);
        res.json(ok());
    });
    app.post('/api/public/mi/verify/phone/confirm', secure, confirmIpLimiter, withPerson, gate, (req, res) => {
        const person = req.mi.person;
        const code = asText((req.body || {}).code).replace(/\s+/g, '');
        if (!ev.validCode(code)) return bad(res, 'BAD_CODE', 400);
        if (vstore.isPhoneVerified(person)) return bad(res, 'ALREADY_VERIFIED', 409);
        const live = vstore.getLiveCode(person.id, 'verify-phone');
        if (!live || live.phone !== person.phone) return bad(res, 'NO_CODE', 400);
        if (!matches({ live, personId: person.id, purpose: 'verify-phone', phone: person.phone, code })) {
            const left = vstore.registerAttempt(live.id);
            return bad(res, 'BAD_CODE', 400, { attemptsLeft: left });
        }
        if (!vstore.consumeCode(live.id)) return bad(res, 'NO_CODE', 400);
        vstore.markVerified(person.id, person.phone);
        logAct(person.id, 'phone_verified');
        res.json({ ok: true, verify: meSummary(store.getPerson(person.id)) });
    });

    // ---- «Olvidé mi PIN» (sin sesión): pedir el código ----
    app.post('/api/public/mi/verify/reset/request', secure, sendIpLimiter, gate, async (req, res) => {
        const body = req.body || {};
        const phone = ec.cleanPhone(asText(body.phone));
        if (!ec.validPhone(phone)) return bad(res, 'PHONE', 400);
        const found = store.findByPhone(phone);
        const person = found && vstore.isPhoneVerified(found) ? found : null; // sin cuenta o sin celular verificado: misma respuesta, no se manda nada
        const out = await deliver({ person, phone, purpose: 'reset-pin', lang: body.lang, wait: false });
        if (out.error) return fail(res, out);
        res.json(ok());
    });
    // ---- «Olvidé mi PIN»: el código y el PIN nuevo. Todo lo que falla contesta lo mismo (BAD_CODE): no se sabe si la cuenta existe, si el celular estaba verificado o si el código venció. ----
    app.post('/api/public/mi/verify/reset/confirm', secure, confirmIpLimiter, gate, async (req, res) => {
        const body = req.body || {};
        const phone = ec.cleanPhone(asText(body.phone));
        const code = asText(body.code).replace(/\s+/g, '');
        const newPin = asText(body.newPin);
        if (!ec.validPin(newPin)) return bad(res, 'PIN', 400);
        const found = ec.validPhone(phone) ? store.findByPhone(phone) : null;
        const person = found && vstore.isPhoneVerified(found) ? found : null;
        const live = person && ev.validCode(code) ? vstore.getLiveCode(person.id, 'reset-pin') : null;
        const same = matches({ live: live && live.phone === phone ? live : null, personId: person ? person.id : 0, purpose: 'reset-pin', phone, code: ev.validCode(code) ? code : '000000' });
        if (!same) { if (live) vstore.registerAttempt(live.id); return bad(res, 'BAD_CODE', 400); }
        const pinHash = await hashPassword(newPin);
        if (!vstore.consumeCode(live.id)) return bad(res, 'BAD_CODE', 400);
        vstore.setPinByCode(person.id, pinHash);
        logAct(person.id, 'pin_reset_code');
        res.json({ ok: true });
    });

    const timer = setInterval(() => { try { vstore.purge(); } catch { /* se reintenta en una hora */ } }, 3600 * 1000);
    if (timer.unref) timer.unref();
    return { meSummary, requirePhoneVerified, transport };
};
