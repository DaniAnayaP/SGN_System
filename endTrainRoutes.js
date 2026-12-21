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
//   · Pieza 1 del plan nuevo (2026-12-21): secciones y actividades, responsables, dependencias, pruebas precargadas (las califica el SERVIDOR; la respuesta correcta jamás sale hacia quien contesta), revisión de una persona (califica quien armó el plan),
//     «Mi objetivo» y los números de la persona. Cada persona ve SOLO lo suyo.
// ---------------------------------------------------------------------------
const trainDb = require('./endTrainDb');

module.exports = function registerEndTrainRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endTrain: db, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max, tag) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `${tag}${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120, 'ptw');
    const inviteLimiter = limiter(60 * 60 * 1000, 30, 'pti');
    const exportLimiter = limiter(60 * 60 * 1000, 10, 'pte');
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const CODE_STATUS = { NOT_FOUND: 404, NOT_YOURS: 403, LOCKED: 409, ALREADY: 409, NO_ATTEMPTS: 409, CANNOT_UNDO: 409, NOT_SUBMITTED: 409, TOO_MANY_PLANS: 409 };
    const fail = (res, code) => bad(res, code, CODE_STATUS[code] || 400);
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
    // + sus números (todas, pendientes, terminadas, calificación promedio) y el nombre y avance de SU objetivo: nunca el nombre de una actividad
    const meSummary = (person) => { const s = db.summaryOf(person.id); const o = open(person); return { visible: o || s.invites > 0 || s.active > 0 || s.plans > 0, open: o, hasData: s.hasData, invites: s.invites, active: s.active, plans: s.plans, all: s.all, pending: s.pending, done: s.done, avg: s.avg, goal: s.goal }; };

    app.get('/api/public/mi/training/status', ...midRecv, (req, res) => res.json({ enabled: true, open: open(req.mi.person), limits: trainDb.LIMITS }));
    // Para mí: mis planes y los que me dieron + las invitaciones que esperan mi respuesta
    app.get('/api/public/mi/training/mine', ...midRecv, (req, res) => res.json({ ...db.mineFor(personId(req)), open: open(req.mi.person) }));
    // Que asigné: mis planes con el avance de las personas que aceptaron
    app.get('/api/public/mi/training/plans', ...mid, (req, res) => res.json(db.plansOf(personId(req))));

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
    // «Que sea mi objetivo»: la persona elige cuál de sus planes es SU objetivo (solo uno a la vez)
    app.post('/api/public/mi/training/assigns/:id/main', ...midRecvWrite, (req, res) => {
        const out = db.setMain(personId(req), idOf(req.params.id), (req.body || {}).on !== false);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, ...db.mineFor(personId(req)) });
    });
    app.post('/api/public/mi/training/items/:id/:action(start|done|undo)', ...midRecvWrite, (req, res) => {
        const out = db.mark(personId(req), idOf(req.params.id), req.params.action);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, ...db.mineFor(personId(req)) });
    });
    // Entregar lo de una actividad (liga o texto)
    app.post('/api/public/mi/training/items/:id/submit', ...midRecvWrite, (req, res) => {
        const out = db.submit(personId(req), idOf(req.params.id), req.body);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, ...db.mineFor(personId(req)) });
    });
    // La prueba precargada: empezar el intento (las preguntas salen SIN la respuesta correcta), guardar una respuesta y terminar (la nota la pone el servidor)
    app.post('/api/public/mi/training/items/:id/test/start', ...midRecvWrite, (req, res) => {
        const out = db.testStart(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out.error);
        res.json(out);
    });
    app.post('/api/public/mi/training/attempts/:id/answer', ...midRecvWrite, (req, res) => {
        const b = req.body || {};
        const out = db.testAnswer(personId(req), idOf(req.params.id), idOf(b.q), b.choice);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true });
    });
    app.post('/api/public/mi/training/attempts/:id/finish', ...midRecvWrite, (req, res) => {
        const out = db.testFinish(personId(req), idOf(req.params.id), (req.body || {}).answers);
        if (out.error) return fail(res, out.error);
        res.json({ ...out, ...db.mineFor(personId(req)) });
    });
    // Calificar (solo quien armó el plan, y solo lo entregado por quien ACEPTÓ): una nota de 0 a 100 con comentario, o «Pedir corrección»
    app.post('/api/public/mi/training/assigns/:aid/items/:iid/grade', ...midWrite, (req, res) => {
        const b = req.body || {};
        const out = db.grade(personId(req), idOf(req.params.aid), idOf(req.params.iid), b.grade, b.note);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, passed: out.passed, ...db.plansOf(personId(req)) });
    });
    app.post('/api/public/mi/training/assigns/:aid/items/:iid/return', ...midWrite, (req, res) => {
        const out = db.returnForFix(personId(req), idOf(req.params.aid), idOf(req.params.iid), (req.body || {}).note);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, ...db.plansOf(personId(req)) });
    });

    // ---- descargar mis datos (SIN la puerta del servicio: es SU dato) ----
    app.get('/api/public/mi/training/export', ...read, exportLimiter, (req, res) => {
        const en = String(req.query.lang || '').toLowerCase().startsWith('en');
        const all = db.exportAll(personId(req));
        const lines = [en ? 'My Training plans (Umbral)' : 'Mis planes de Capacitación (Umbral)', ''];
        const ST = en ? { pending: 'To do', started: 'In progress', submitted: 'In review', returned: 'To fix', done: 'Approved', failed: 'Not approved' } : { pending: 'Por hacer', started: 'En curso', submitted: 'En revisión', returned: 'Por corregir', done: 'Aprobada', failed: 'No aprobada' };
        const EV = en ? { none: 'No evaluation', test: 'Test', review: 'Review by a person' } : { none: 'Sin evaluación', test: 'Prueba', review: 'Revisión de una persona' };
        lines.push(en ? '— Plans I made —' : '— Planes que armé —');
        if (!all.mine.length) lines.push(en ? '(none)' : '(ninguno)');
        all.mine.forEach((p) => {
            lines.push(`• ${p.name}${p.note ? ` — ${p.note}` : ''}`);
            p.sections.forEach((sec) => {
                lines.push(`    ${en ? 'Section' : 'Sección'} ${sec.num}${sec.title ? `: ${sec.title}` : ''}`);
                sec.items.forEach((i) => {
                    lines.push(`      ${i.num}. ${i.title}${i.due ? ` (${i.due})` : ''}${i.url ? ` ${i.url}` : ''} · ${EV[i.eval] || ''}${i.eval !== 'none' ? ` · ${en ? 'min' : 'mín.'} ${i.passMin}` : ''}`);
                    (i.questions || []).forEach((q, qi) => lines.push(`          ${qi + 1}) ${q.text} [${q.options.map((o, oi) => `${oi === q.correct ? '*' : ''}${o}`).join(' | ')}]`));
                });
            });
            p.assigns.forEach((a) => lines.push(`    ${a.self ? (en ? 'For me' : 'Para mí') : (a.alias || `••${a.tail}`)}: ${a.status === 'declined' ? (en ? 'Did not accept' : 'No aceptó') : a.status === 'pending' ? (en ? 'Waiting' : 'Esperando') : `${a.done || 0}/${a.total || 0}${a.grade !== null && a.grade !== undefined ? ` · ${en ? 'grade' : 'calificación'} ${a.grade}` : ''}`}`));
        });
        lines.push('', en ? '— Plans I have —' : '— Planes que tengo —');
        if (!all.received.plans.length) lines.push(en ? '(none)' : '(ninguno)');
        all.received.plans.forEach((p) => {
            lines.push(`• ${p.name}${p.from ? ` (${p.from})` : ''} — ${p.done}/${p.total}${p.grade !== null ? ` · ${en ? 'grade' : 'calificación'} ${p.grade}` : ''}`);
            p.sections.forEach((sec) => sec.items.filter((i) => i.mine).forEach((i) => lines.push(`    - ${i.title}: ${ST[i.status] || i.status}${i.grade !== null ? ` · ${i.grade}` : ''}${i.doneAt ? ` ${i.doneAt}` : ''}${i.entregaText ? ` · ${i.entregaText}` : ''}${i.entregaUrl ? ` · ${i.entregaUrl}` : ''}`)));
        });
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
    const noticesFor = (person) => db.noticesOf(person.id).filter((n) => n.kind === 'invite' || n.kind === 'graded' || n.kind === 'returned' || open(person));

    return { meSummary, noticesFor };
};
