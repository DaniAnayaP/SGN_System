'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS, pieza 4. Las rutas de la PERSONA (/api/public/mi/space/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies) y
// la puerta de Finanzas (`finInfo`), porque los espacios viven DENTRO de Finanzas. Las del equipo de SGN están en endSpacesAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor (la pantalla solo las repite para mostrarlas):
//   · Interruptor GLOBAL «Espacios compartidos» apagado (por omisión) => TODAS las rutas contestan 403 SPACES_OFF (y /me dice spaces.visible = false: la app ni pinta nada). Además hace falta Finanzas abierto (FIN_OFF => SPACES_OFF),
//     disponible (SPACES_UNAVAILABLE) y con el aviso aceptado (SPACES_CONSENT). Con Finanzas en pausa (se quitó el servicio): ve y descarga, NO captura (SPACES_PAUSED).
//   · DESCARGAR lo mío y «Borrar mis datos» funcionan SIEMPRE con sesión, aunque el interruptor esté apagado.
//   · Cada acción revisa en el servidor que la persona sea miembro ACTIVA de ESE espacio, su rol y la propiedad de lo que toca. Un espacio, gasto, pago, meta o invitación de otra persona, de otro espacio o inexistente contesta igual
//     (404 NOT_FOUND): nunca se filtra que existe. Los números llegan como enteros revisados; el dinero va en centavos.
//   · Invitar: el código lo genera el servidor al azar, se devuelve UNA sola vez y en la base solo queda su huella; sirve una vez, vence en 24 horas y solo con el celular invitado. Aceptar con cualquier fallo contesta igual (INVITE_INVALID).
//     Nada se envía desde el servidor: la persona lo comparte desde su propio WhatsApp.
//   · Los errores salen como códigos; la página los escribe en su idioma. Las respuestas no se guardan en caché (secure). Los avisos nunca llevan montos, nombres ni comercios.
// ---------------------------------------------------------------------------
const crypto = require('crypto');
const es = require('./endSpaces');
const ef = require('./endFinance');

const STATUS_OF = {
    NOT_FOUND: 404, READ_ONLY: 403, OWNER_ONLY: 403, NOT_YOURS: 403, NOT_YOUR_PAYMENT: 403, CANNOT_REMOVE_OWNER: 403,
    INVITE_INVALID: 400, ALREADY_MEMBER: 409, SPACE_FULL: 409, SPACE_LIMIT_PERSON: 409, TOO_MANY_INVITES: 409, DUPLICATE_SUSPECT: 409, UID_TAKEN: 409, PAYMENT_NOT_ALLOWED: 409, PAYMENT_STALE: 409, PAYMENT_CLOSED: 409,
    OWNER_MUST_TRANSFER: 409, TOO_MANY_EXPENSES: 409, TOO_MANY_WANTS: 409, TOO_MANY_POT: 409, POT_SHORT: 409, WANT_DONE: 409, TOO_MANY_GOALS: 409, TOO_MANY_PAYMENTS: 409, NOT_PARTICIPANT: 409, HAS_RECEIPT: 409, PAID_BY: 400, PARTICIPANTS: 400, ROLE: 400, LEAVE_MODE: 400,
};

module.exports = function registerEndSpacesRoutes(app, deps) {
    const { rateLimit, endSpaces: spaces, endFinance: fin, access, endPersons: persons, finInfo, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 90);          // cada captura, edición o borrado
    const joinLimiter = limiter(60 * 60 * 1000, 10);      // aceptar un código: pocos intentos por hora y persona (no se adivinan códigos)
    const inviteLimiter = limiter(60 * 60 * 1000, 60);    // crear invitaciones
    const exportLimiter = limiter(60 * 60 * 1000, 10);    // descargas
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const bad = (res, code, status, extra = {}) => res.status(status || STATUS_OF[code] || 400).json({ code, ...extra });
    const personId = (req) => req.mi.person.id;

    // ---- el estado de Espacios de una persona: su interruptor + el de Finanzas (donde viven), el aviso aceptado y la pausa ----
    // UMBRAL (2026-12-15): «Plan Equipo» (= Espacios compartidos) lo abre SU propia prueba o contrato (no el interruptor global ni el acceso a Finanzas); lo único que sigue pidiendo de Finanzas es el AVISO ya aceptado
    // (los espacios guardan gastos y metas con el mismo aviso de privacidad). Sin él, `needsConsent` le dice a la página que lo muestre (las rutas de estado y aviso de Finanzas dejan pasar a quien tenga Plan Equipo).
    function info(person) {
        const enabled = access ? access.can(person.id, 'spaces') : spaces.isEnabled();
        const f = finInfo(person);
        const consent = !!(f.state && f.state.consentAt);
        const visible = enabled && (access ? true : f.enabled && f.visible) && consent;
        return { enabled, fin: f, consent, visible, paused: f.paused, active: access ? visible : visible && f.active, needsConsent: !!(access && enabled && !consent) };
    }
    // Puerta de cada ruta: apagado => 403 SPACES_OFF; sin Finanzas disponible => SPACES_UNAVAILABLE; sin aviso aceptado => SPACES_CONSENT; Finanzas en pausa y escribiendo => SPACES_PAUSED
    const gate = ({ write = false } = {}) => (req, res, next) => {
        const i = info(req.mi.person);
        if (!i.enabled || (!access && !i.fin.enabled)) return bad(res, 'SPACES_OFF', 403);
        if (!access && !i.fin.visible) return bad(res, 'SPACES_UNAVAILABLE', 403);
        if (!i.consent) return bad(res, 'SPACES_CONSENT', 403);
        if (write && i.paused) return bad(res, 'SPACES_PAUSED', 403);
        req.sp = i;
        return next();
    };
    const read = [pageLimiter, secure, withPerson];
    const mid = () => [...read, gate()];
    const midWrite = (...extra) => [...read, writeLimiter, ...extra, gate({ write: true })];
    const meSummary = (person) => {
        const i = info(person);
        const erasure = spaces.getErasure(person.id);
        // con datos (es parte de un espacio o pidió borrarlos) «Yo» sigue enseñando descargar y borrar aunque el servicio esté apagado
        const count = spaces.memberCount(person.id);
        const ever = spaces.myAll(person.id).length; // los que dejó también cuentan: «Yo» sigue ofreciendo descargar lo suyo después de salir
        return { visible: i.visible, needsConsent: i.needsConsent, active: i.active, paused: i.paused, notices: i.visible ? spaces.unseenCount(person.id) : 0, hasData: ever > 0 || count > 0 || !!erasure, count };
    };
    // Para el centro de avisos de «Mi cartera»: los avisos de Espacios de esta persona (solo si el servicio está visible). Salen SIN montos ni nombres: solo el tipo y la hora.
    const noticesFor = (person) => (info(person).visible
        ? spaces.listNotices(person.id).map((n) => ({ key: `space:${n.id}`, source: 'space', kind: n.kind, at: n.createdAt, read: n.seen }))
        : []);
    const markNoticesSeen = (person) => (info(person).visible ? spaces.markNoticesSeen(person.id) : 0);
    const asBody = (out, res, status = 200) => {
        if (out.error) return bad(res, out.error, null, out.spaces ? { spaces: out.spaces } : (out.existing ? { existing: out.existing } : {}));
        return res.status(status).json(out);
    };
    const spaceId = (req) => idOf(req.params.id);
    const nameOf = (raw) => es.readName(raw);

    // ---- el estado: el interruptor, los topes y mis espacios ----
    app.get('/api/public/mi/space', ...mid(), (req, res) => {
        const lim = spaces.getLimits();
        res.json({
            enabled: true, paused: req.sp.paused, currency: (req.sp.fin.state && req.sp.fin.state.currency) || 'MXN', limits: { ...lim, name: es.NAME_MAX, note: es.NOTE_MAX, goalName: es.GOAL_NAME_MAX, inviteHours: es.INVITE_HOURS, archiveDays: es.ARCHIVE_DAYS },
            spaces: spaces.listSpaces(personId(req)), notices: spaces.unseenCount(personId(req)), erasure: spaces.getErasure(personId(req)), categories: ef.EXPENSE_CATEGORIES, accounts: ef.ACCOUNTS,
        });
    });
    // Mis espacios (solo número y nombre), SIN la puerta del servicio: sirve para ofrecer «Descargar lo mío» aunque el interruptor esté apagado o la persona ya haya salido
    app.get('/api/public/mi/space/mine', ...read, (req, res) => res.json({ spaces: spaces.myAll(personId(req)) }));
    app.get('/api/public/mi/space/notices', ...mid(), (req, res) => res.json({ notices: spaces.listNotices(personId(req)) }));
    app.post('/api/public/mi/space/notices/seen', ...read, writeLimiter, gate(), (req, res) => res.json({ ok: true, seen: spaces.markNoticesSeen(personId(req)) }));

    // ---- gráficos de inicio (endSpacesChartsRoutes.js; solo lectura; va ANTES de /space/:id) ----
    require('./endSpacesChartsRoutes')(app, { spaces, mid, personId });

    // ---- crear un espacio y aceptar una invitación ----
    app.post('/api/public/mi/space', ...midWrite(), (req, res) => {
        const n = nameOf((req.body || {}).name);
        if (n.code) return bad(res, n.code, 400);
        const out = spaces.createSpace(personId(req), n.name, (req.sp.fin.state && req.sp.fin.state.currency) || 'MXN');
        return asBody(out, res, 201);
    });
    app.post('/api/public/mi/space/join', ...read, joinLimiter, gate({ write: true }), (req, res) => {
        const code = es.normalizeCode(asText((req.body || {}).code));
        if (!code) return bad(res, 'INVITE_INVALID', 400);
        const out = spaces.acceptInvite(req.mi.person, code);
        return asBody(out, res);
    });

    // ---- un espacio ----
    app.get('/api/public/mi/space/:id', ...mid(), (req, res) => {
        const d = spaces.detail(personId(req), spaceId(req), { limit: req.query.limit, offset: req.query.offset });
        return d ? res.json(d) : bad(res, 'NOT_FOUND', 404);
    });
    app.put('/api/public/mi/space/:id', ...midWrite(), (req, res) => {
        const n = nameOf((req.body || {}).name);
        if (n.code) return bad(res, n.code, 400);
        return asBody(spaces.renameSpace(personId(req), spaceId(req), n.name), res);
    });
    app.get('/api/public/mi/space/:id/statements', ...mid(), (req, res) => {
        const range = ef.readRange(req.query.from, req.query.to);
        if (!range) return bad(res, 'DATE', 400);
        const today = ef.readRange(req.query.today, req.query.today) ? req.query.today : '';
        const out = spaces.statements(personId(req), spaceId(req), range, today);
        return out ? res.json(out) : bad(res, 'NOT_FOUND', 404);
    });
    app.get('/api/public/mi/space/:id/log', ...mid(), (req, res) => {
        const rows = spaces.listLog(personId(req), spaceId(req), req.query.limit);
        return rows ? res.json({ log: rows }) : bad(res, 'NOT_FOUND', 404);
    });

    // ---- invitaciones (solo la dueña) ----
    app.post('/api/public/mi/space/:id/invites', ...midWrite(inviteLimiter), (req, res) => {
        const parsed = es.readInvite(req.body);
        if (parsed.code) return bad(res, parsed.code, 400);
        return asBody(spaces.createInvite(personId(req), spaceId(req), parsed.fields), res, 201);
    });
    app.delete('/api/public/mi/space/:id/invites/:inviteId', ...midWrite(), (req, res) => asBody(spaces.cancelInvite(personId(req), spaceId(req), idOf(req.params.inviteId)), res));

    // ---- personas del espacio ----
    app.put('/api/public/mi/space/:id/members/:personId', ...midWrite(), (req, res) => asBody(spaces.setRole(personId(req), spaceId(req), idOf(req.params.personId), (req.body || {}).role), res));
    app.delete('/api/public/mi/space/:id/members/:personId', ...midWrite(), (req, res) => asBody(spaces.removeMember(personId(req), spaceId(req), idOf(req.params.personId)), res));
    app.post('/api/public/mi/space/:id/transfer', ...midWrite(), (req, res) => asBody(spaces.transferOwnership(personId(req), spaceId(req), idOf((req.body || {}).personId)), res));
    // Salir se permite aun con Finanzas en pausa (es SU decisión; no captura nada)
    app.post('/api/public/mi/space/:id/leave', ...read, writeLimiter, gate(), (req, res) => {
        const b = req.body || {};
        return asBody(spaces.leave(personId(req), spaceId(req), b.mode, idOf(b.newOwnerId)), res);
    });
    app.post('/api/public/mi/space/:id/restore', ...midWrite(), (req, res) => asBody(spaces.restoreSpace(personId(req), spaceId(req)), res));

    // ---- gastos ----
    app.post('/api/public/mi/space/:id/expenses', ...midWrite(), (req, res) => {
        const parsed = es.readExpense(req.body);
        if (parsed.code) return bad(res, parsed.code, 400);
        const out = spaces.createExpense(personId(req), spaceId(req), parsed.fields, { force: (req.body || {}).force === true });
        return asBody(out, res, out.already ? 200 : 201);
    });
    app.put('/api/public/mi/space/:id/expenses/:eid', ...midWrite(), (req, res) => {
        const parsed = es.readExpense(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code, 400);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING', 400);
        return asBody(spaces.updateExpense(personId(req), spaceId(req), idOf(req.params.eid), parsed.fields), res);
    });
    app.delete('/api/public/mi/space/:id/expenses/:eid', ...midWrite(), (req, res) => asBody(spaces.deleteExpense(personId(req), spaceId(req), idOf(req.params.eid)), res));

    // De «Solo yo» a este espacio: el gasto personal (sin foto de ticket) se vuelve gasto del espacio y se quita de «Solo yo»; todo o nada
    app.post('/api/public/mi/space/:id/move-in', ...midWrite(), (req, res) => {
        const b = req.body || {};
        const movement = fin.getMovement(personId(req), idOf(b.movementId));
        if (!movement || movement.kind !== 'expense') return bad(res, 'NOT_FOUND', 404);
        if (movement.hasReceipt) return bad(res, 'HAS_RECEIPT', 409);
        const parsed = es.readExpense({ uid: `mv${crypto.randomBytes(12).toString('hex')}`, amount: ef.centsText(movement.amountCents), category: movement.category, date: movement.date, note: movement.note, paidBy: personId(req), participants: b.participants });
        if (parsed.code) return bad(res, parsed.code, 400);
        let out;
        try {
            out = spaces.tx(() => {
                const made = spaces.createExpense(personId(req), spaceId(req), parsed.fields, { force: true });
                if (made.error) return made;
                fin.deleteMovement(personId(req), movement.id);
                return made;
            });
        } catch (e) { return bad(res, 'ERROR', 500); }
        return asBody(out, res, 201);
    });
    // De este espacio a «Solo yo»: solo quien lo registró y participaba; en «Solo yo» queda lo que le tocaba y en el espacio un renglón visible sin monto
    app.post('/api/public/mi/space/:id/expenses/:eid/move-out', ...midWrite(), (req, res) => {
        const account = (req.body || {}).account === undefined ? 'cash' : (req.body || {}).account;
        if (!ef.ACCOUNTS.includes(account)) return bad(res, 'ACCOUNT', 400);
        let out;
        try {
            out = spaces.tx(() => {
                const moved = spaces.moveOut(personId(req), spaceId(req), idOf(req.params.eid));
                if (moved.error) return moved;
                if (moved.myShareCents > 0) {
                    const made = fin.createMovement(personId(req), { uid: moved.expense.uid, kind: 'expense', amountCents: moved.myShareCents, category: moved.expense.category, account, note: moved.expense.note, date: moved.expense.date });
                    if (made.error) throw Object.assign(new Error('move'), { code: made.error });
                }
                return { expense: { id: moved.expense.id, status: moved.expense.status }, myShareCents: moved.myShareCents };
            });
        } catch (e) { return bad(res, e && e.code === 'TOO_MANY_MOVEMENTS' ? 'TOO_MANY_MOVEMENTS' : 'ERROR', e && e.code ? 409 : 500); }
        return asBody(out, res);
    });

    // ---- «Por comprar juntos» y la «Cuenta compartida» (parte 6 de «Finanzas completas») ----
    const withBody = (read1, run) => (req, res) => {
        const parsed = read1(req.body);
        if (parsed.code) return bad(res, parsed.code, 400);
        const out = run(req, parsed.fields);
        return asBody(out, res, out.already ? 200 : 201);
    };
    app.post('/api/public/mi/space/:id/wants', ...midWrite(), withBody(es.readWant, (req, f) => spaces.createWant(personId(req), spaceId(req), f)));
    app.put('/api/public/mi/space/:id/wants/:wid', ...midWrite(), (req, res) => {
        const parsed = es.readWant(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code, 400);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING', 400);
        return asBody(spaces.updateWant(personId(req), spaceId(req), idOf(req.params.wid), parsed.fields), res);
    });
    app.delete('/api/public/mi/space/:id/wants/:wid', ...midWrite(), (req, res) => asBody(spaces.deleteWant(personId(req), spaceId(req), idOf(req.params.wid)), res));
    app.post('/api/public/mi/space/:id/wants/:wid/buy', ...midWrite(), withBody(es.readWantBuy, (req, f) => spaces.buyWant(personId(req), spaceId(req), idOf(req.params.wid), f)));
    app.post('/api/public/mi/space/:id/pot', ...midWrite(), withBody(es.readPot, (req, f) => spaces.addPot(personId(req), spaceId(req), f)));
    app.delete('/api/public/mi/space/:id/pot/:eid', ...midWrite(), (req, res) => asBody(spaces.deletePot(personId(req), spaceId(req), idOf(req.params.eid)), res));

    // ---- pagos para quedar a mano ----
    app.post('/api/public/mi/space/:id/payments', ...midWrite(), (req, res) => {
        const parsed = es.readPayment(req.body);
        if (parsed.code) return bad(res, parsed.code, 400);
        const out = spaces.createPayment(personId(req), spaceId(req), parsed.fields);
        return asBody(out, res, out.already ? 200 : 201);
    });
    const payAction = (action) => (req, res) => asBody(spaces.resolvePayment(personId(req), spaceId(req), idOf(req.params.pid), action), res);
    app.post('/api/public/mi/space/:id/payments/:pid/confirm', ...midWrite(), payAction('confirm'));
    app.post('/api/public/mi/space/:id/payments/:pid/reject', ...midWrite(), payAction('reject'));
    app.post('/api/public/mi/space/:id/payments/:pid/cancel', ...midWrite(), payAction('cancel'));

    // ---- metas compartidas ----
    app.post('/api/public/mi/space/:id/goals', ...midWrite(), (req, res) => {
        const parsed = es.readGoal(req.body);
        if (parsed.code) return bad(res, parsed.code, 400);
        return asBody(spaces.createGoal(personId(req), spaceId(req), parsed.fields), res, 201);
    });
    app.put('/api/public/mi/space/:id/goals/:gid', ...midWrite(), (req, res) => {
        const parsed = es.readGoal(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code, 400);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING', 400);
        return asBody(spaces.updateGoal(personId(req), spaceId(req), idOf(req.params.gid), parsed.fields), res);
    });
    app.delete('/api/public/mi/space/:id/goals/:gid', ...midWrite(), (req, res) => asBody(spaces.deleteGoal(personId(req), spaceId(req), idOf(req.params.gid)), res));
    app.post('/api/public/mi/space/:id/goals/:gid/contribute', ...midWrite(), (req, res) => {
        const parsed = es.readContribution(req.body);
        if (parsed.code) return bad(res, parsed.code, 400);
        const out = spaces.contribute(personId(req), spaceId(req), idOf(req.params.gid), parsed.fields);
        return asBody(out, res, out.already ? 200 : 201);
    });
    app.delete('/api/public/mi/space/:id/goals/:gid/contribs/:cid', ...midWrite(), (req, res) => asBody(spaces.removeContribution(personId(req), spaceId(req), idOf(req.params.gid), idOf(req.params.cid)), res));

    // ---- descargar lo mío de un espacio (CSV para Excel; las celdas que empiezan con = + - @ van protegidas contra fórmulas) ----
    // SIN la puerta del servicio: es SU dato, así que se descarga SIEMPRE con sesión (aunque el interruptor esté apagado, Finanzas en pausa o ya haya salido del espacio)
    app.get('/api/public/mi/space/:id/export', ...read, exportLimiter, (req, res) => {
        const rows = spaces.exportRows(personId(req), spaceId(req));
        if (!rows) return bad(res, 'NOT_FOUND', 404);
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-shared-expenses' : 'mis-gastos-compartidos'}.csv"`, 'X-Content-Type-Options': 'nosniff' });
        return res.send(es.buildCsv(rows, lang));
    });

    // ---- «Borrar mis datos» de los espacios: pide el PIN, sale de todos (con la elección) y a los 30 días se borra su nombre; se puede cancelar. SIEMPRE disponible con sesión ----
    async function checkPin(req, res) {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) { bad(res, 'PIN', 400); return false; }
        const person = req.mi.person;
        if (persons.isLocked(person)) { bad(res, 'LOCKED', 429, { until: person.lockedUntil }); return false; }
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) bad(res, 'LOCKED', 429, { until: after.lockedUntil }); else bad(res, 'BAD_CREDENTIALS', 401);
            return false;
        }
        return true;
    }
    app.post('/api/public/mi/space/erase', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        if (!(await checkPin(req, res))) return undefined;
        let out;
        try { out = spaces.requestErase(personId(req), (req.body || {}).mode); } catch (e) { return bad(res, 'ERROR', 500); }
        return asBody(out, res);
    });
    app.delete('/api/public/mi/space/erase', ...read, writeLimiter, (req, res) => res.json({ ok: true, cancelled: spaces.cancelErase(personId(req)) }));

    // Cada hora: los espacios archivados que cumplieron 30 días y las solicitudes de borrado vencidas
    const timer = setInterval(() => { try { spaces.sweep(); } catch { /* se reintenta en una hora */ } }, 3600 * 1000);
    if (timer.unref) timer.unref();
    try { spaces.sweep(); } catch { /* idem */ }

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/space', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[espacios] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { meSummary, info, noticesFor, markNoticesSeen };
};
