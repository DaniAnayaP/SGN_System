'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN: las rutas de la persona (/api/public/mi/training/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
//
//   Reglas que se cumplen aquí, en el servidor (decisiones de Daniel, 2026-12-21):
//   · Los datos son de la PERSONA: toda ruta exige su sesión y filtra por SU id (endTrainDb.js). Ninguna ruta de un negocio, de administración o de SaaS lee estas tablas.
//   · ARMAR planes (para ti o para otras personas) es un SERVICIO de UMBRAL: access.can(persona, 'training') (su prueba, su contrato o «abierto para todas»). Sin eso => 403 TRAIN_OFF. Lo que otra persona te asignó
//     lo puedes ver, aceptar y hacer SIN contratar nada (el servicio lo paga quien arma el plan): por eso las rutas «de quien recibe» no piden la puerta.
//   · Solo se invita a personas con cuenta de Umbral. Si el celular no tiene cuenta se dice «esa persona aún no tiene Umbral» y NO se guarda nada de ella. Nadie recibe SMS ni correo: el aviso va a la campana.
//   · Quien arma el plan solo ve el avance de quienes aceptaron; quien no acepta (o bloquea) sale como «No aceptó». Topes y límite de invitaciones por hora (30).
//   · Las ÚNICAS rutas que sirven sin la puerta del servicio son las de SU dato: descargar y borrar (con su PIN).
//   · Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const trainDb = require('./endTrainDb');

module.exports = function registerEndTrainRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endTrain: db, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max, tag) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `${tag}${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120, 'ptw');
    const inviteLimiter = limiter(60 * 60 * 1000, 30, 'pti');
    const exportLimiter = limiter(60 * 60 * 1000, 10, 'pte');
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

    const open = (person) => (access ? access.can(person.id, 'training') : false);
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(res, 'TRAIN_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, gate];
    const midWrite = [...read, writeLimiter, gate];
    const midInvite = [...read, writeLimiter, inviteLimiter, gate];
    const midRecv = [...read]; // lo que me asignaron: no pide el servicio
    const midRecvWrite = [...read, writeLimiter];

    // Lo que /me dice de este servicio: si se ve el mosaico (su prueba o su contrato, o ya tiene planes recibidos) y cuántas invitaciones esperan
    const meSummary = (person) => { const s = db.summaryOf(person.id); const o = open(person); return { visible: o || s.invites > 0 || s.active > 0 || s.plans > 0, open: o, hasData: s.hasData, invites: s.invites, active: s.active, plans: s.plans }; };

    app.get('/api/public/mi/training/status', ...midRecv, (req, res) => res.json({ enabled: true, open: open(req.mi.person), limits: trainDb.LIMITS }));
    // Para mí: mis planes y los que me dieron + las invitaciones que esperan mi respuesta
    app.get('/api/public/mi/training/mine', ...midRecv, (req, res) => res.json({ ...db.mineFor(personId(req)), open: open(req.mi.person) }));
    // Que asigné: mis planes con el avance de las personas que aceptaron
    app.get('/api/public/mi/training/plans', ...mid, (req, res) => res.json({ plans: db.plansOf(personId(req)) }));

    function created(res, out, status) {
        const noAccount = out.results.filter((r) => r.outcome === 'no_account').length;
        return res.status(status).json({ id: out.id, results: out.results.map((r) => ({ phone: r.phone ? r.phone.slice(-4) : '', alias: r.alias || '', outcome: r.outcome })), noAccount });
    }
    app.post('/api/public/mi/training/plans', ...midInvite, (req, res) => {
        const parsed = trainDb.readPlan(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = db.createPlan(personId(req), parsed);
        if (out.error) return bad(res, out.error, out.error === 'TOO_MANY_PLANS' ? 409 : 400);
        return created(res, out, 201);
    });
    app.put('/api/public/mi/training/plans/:id', ...midWrite, (req, res) => {
        const parsed = trainDb.readPlan(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = db.updatePlan(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });
    app.post('/api/public/mi/training/plans/:id/people', ...midInvite, (req, res) => {
        const parsed = trainDb.readPlan({ people: (req.body || {}).people, self: (req.body || {}).self }, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!parsed.people.length && !parsed.self) return bad(res, 'NO_ONE');
        const out = db.addPeople(personId(req), idOf(req.params.id), parsed.people, parsed.self);
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 400);
        return created(res, { id: idOf(req.params.id), results: out.results }, 200);
    });
    app.delete('/api/public/mi/training/plans/:id', ...midWrite, (req, res) => {
        const out = db.cancelPlan(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });
    app.delete('/api/public/mi/training/assigns/:id', ...midWrite, (req, res) => {
        const out = db.removeAssign(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });

    // ---- de quien recibe: responder a una invitación y marcar su avance ----
    app.post('/api/public/mi/training/invites/:id/answer', ...midRecvWrite, (req, res) => {
        const action = asText((req.body || {}).action);
        if (!['accept', 'decline', 'block'].includes(action)) return bad(res, 'ACTION');
        const out = db.answer(personId(req), idOf(req.params.id), action);
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });
    app.post('/api/public/mi/training/items/:id/:action(start|done|undo)', ...midRecvWrite, (req, res) => {
        const out = db.mark(personId(req), idOf(req.params.id), req.params.action);
        if (out.error) return bad(res, out.error, out.error === 'ACTION' ? 400 : 404);
        res.json({ ok: true, ...db.mineFor(personId(req)) });
    });

    // ---- descargar mis datos (SIN la puerta del servicio: es SU dato) ----
    app.get('/api/public/mi/training/export', ...read, exportLimiter, (req, res) => {
        const en = String(req.query.lang || '').toLowerCase().startsWith('en');
        const all = db.exportAll(personId(req));
        const lines = [en ? 'My Training plans (Umbral)' : 'Mis planes de Capacitación (Umbral)', ''];
        lines.push(en ? '— Plans I made —' : '— Planes que armé —');
        if (!all.mine.length) lines.push(en ? '(none)' : '(ninguno)');
        all.mine.forEach((p) => {
            lines.push(`• ${p.name}${p.note ? ` — ${p.note}` : ''}`);
            p.items.forEach((i) => lines.push(`    - ${i.title}${i.due ? ` (${i.due})` : ''}${i.url ? ` ${i.url}` : ''}`));
            p.assigns.forEach((a) => lines.push(`    ${a.self ? (en ? 'For me' : 'Para mí') : (a.alias || `••${a.tail}`)}: ${a.status === 'declined' ? (en ? 'Did not accept' : 'No aceptó') : a.status === 'pending' ? (en ? 'Waiting' : 'Esperando') : `${a.done || 0}/${a.total || 0}`}`));
        });
        lines.push('', en ? '— Plans I have —' : '— Planes que tengo —');
        if (!all.received.plans.length) lines.push(en ? '(none)' : '(ninguno)');
        all.received.plans.forEach((p) => { lines.push(`• ${p.name}${p.from ? ` (${p.from})` : ''} — ${p.done}/${p.total}`); p.items.forEach((i) => lines.push(`    - ${i.title}: ${i.status}${i.doneAt ? ` ${i.doneAt}` : ''}`)); });
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${en ? 'my-training' : 'mi-capacitacion'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(`﻿${lines.join('\r\n')}\r\n`);
    });
    // ---- borrar TODO lo mío de Capacitación (pide el PIN; se permite siempre con sesión) ----
    app.delete('/api/public/mi/training/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        const out = db.eraseAll(person.id);
        res.json({ ok: true, plans: out.plans, received: out.received });
    });

    // Los avisos de la campana: las invitaciones que esperan (sin la puerta del servicio: quien recibe no tiene que contratar nada) y, si el servicio está abierto, lo que pasó con los planes que armó
    const noticesFor = (person) => db.noticesOf(person.id).filter((n) => n.kind === 'invite' || open(person));

    return { meSummary, noticesFor };
};
