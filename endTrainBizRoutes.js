'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN · pieza 4 (2026-12-21): «DE MI NEGOCIO». Las rutas de la PERSONA (App 2, /api/public/mi/training/biz/*) para ligar su Umbral con su cuenta de empleado de un negocio y ver, ahí
// mismo, las capacitaciones que ese negocio le asignó. endTrainRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
//
//   Reglas que se cumplen aquí, en el servidor (decisiones de Daniel, 2026-12-21):
//   · Se liga SOLO con el código de un solo uso (15 minutos) que el empleado genera desde su sesión en la Web o la App 1. Nunca por celular ni por correo. Un código mal escrito, vencido o ya usado da SIEMPRE el mismo «no».
//   · Antes de ligar, la persona acepta (consent: true) el aviso de qué se comparte: el negocio solo sabe que hay liga y desde cuándo; su biblioteca, sus planes y sus certificados de Umbral NO se comparten.
//   · Lo que se muestra y lo que se puede hacer (empezar / «Ya la terminé» / abrir el material) lo decide la MISMA lógica de «Mis capacitaciones» del negocio (trainingRoutes.js, por el puente trainingBridge.js) con la cuenta
//     del empleado ligado: mismos permisos del árbol de accesos, mismas reglas, mismo historial. Aquí no se duplica ninguna regla ni se abre otra puerta.
//   · Cada liga es de UNA persona: pedir la de otra da el mismo 404 que una que no existe. Cualquiera de los dos lados la puede quitar.
//   · Ninguna de estas rutas pide el servicio de Capacitación de la persona (lo paga el negocio), igual que las rutas de «lo que me asignaron».
// ---------------------------------------------------------------------------
const bridge = require('./trainingBridge');

module.exports = function registerEndTrainBizRoutes(app, deps) {
    const { biz, rateLimit, read, writeLimiter, bad, idOf, personId } = deps;
    // Adivinar códigos: solo cuentan los INTENTOS FALLIDOS (código malo, vencido o sin aceptar el aviso; «ver» y «ligar» se suman): 10 cada 15 minutos por persona y 30 por IP. Los aciertos no gastan intentos.
    const failOnly = { standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, skipSuccessfulRequests: true };
    const linkLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, ...failOnly, keyGenerator: (req) => `ptk${req.mi.person.id}` });
    const ipLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, ...failOnly });
    const readOnly = [...read];
    const write = [...read, writeLimiter];
    const tryCode = [...read, ipLimiter, linkLimiter];
    const STATUS = { CODE_INVALID: 400, CONSENT_NEEDED: 400, TOO_MANY_LINKS: 409, ALREADY_LINKED_HERE: 409, NOT_FOUND: 404, LINK_GONE: 409, TRN_FORBIDDEN: 403, TRN_NOT_FOUND: 404, TRN_ACTION: 400 };
    const lang = (req) => (/^en/i.test(String((req.query && req.query.lang) || (req.body && req.body.lang) || '')) ? 'en' : 'es');
    const todayOf = (req) => String((req.query && req.query.today) || (req.body && req.body.today) || '').slice(0, 10);

    // Una liga con lo de ESE negocio: { id, business, linkedAt, state: 'ok' | 'off' | 'notperson' | 'gone', canStart, canFinish, items }. Nunca sale el id del usuario del negocio.
    function viewOf(row, req) {
        const head = { id: row.id, business: row.business, linkedAt: row.linkedAt };
        const u = biz.employeeOf(row.userId); const b = bridge.get();
        if (!u || u.clientId !== row.clientId || !b) return { ...head, state: 'gone' }; // la cuenta del negocio ya no existe o está dada de baja
        return { ...head, ...b.mine(u, todayOf(req), lang(req)) };
    }
    const listOf = (req) => ({ links: biz.rowsOf(personId(req)).map((r) => viewOf(r, req)), max: biz.MAX_LINKS_PER_PERSON });

    app.get('/api/public/mi/training/biz', ...readOnly, (req, res) => { res.set('Cache-Control', 'no-store'); res.json(listOf(req)); });

    // ¿A qué negocio es este código? (no lo gasta): para que la persona vea a quién se liga ANTES de aceptar
    app.post('/api/public/mi/training/biz/preview', ...tryCode, (req, res) => {
        const hit = biz.peek((req.body || {}).code);
        if (!hit) return bad(res, 'CODE_INVALID', 400);
        res.set('Cache-Control', 'no-store');
        res.json({ business: hit.user.business });
    });
    app.post('/api/public/mi/training/biz/link', ...tryCode, (req, res) => {
        const b = req.body || {};
        if (b.consent !== true) return bad(res, 'CONSENT_NEEDED', 400);
        const out = biz.consume(personId(req), b.code);
        if (out.error) return bad(res, out.error, STATUS[out.error] || 400);
        res.set('Cache-Control', 'no-store');
        res.status(201).json({ ok: true, id: out.id, ...listOf(req) });
    });
    app.delete('/api/public/mi/training/biz/:id', ...write, (req, res) => {
        if (!biz.unlinkByPerson(personId(req), idOf(req.params.id))) return bad(res, 'NOT_FOUND', 404);
        res.json({ ok: true, ...listOf(req) });
    });

    // Lo mismo que hace el empleado en su «Mis capacitaciones»: empezar, «Ya la terminé», deshacer y abrir el material
    function employeeOfLink(req, res) {
        const row = biz.linkOf(personId(req), idOf(req.params.id));
        if (!row) { bad(res, 'NOT_FOUND', 404); return null; }
        const u = biz.employeeOf(row.userId); const b = bridge.get();
        if (!u || u.clientId !== row.clientId || !b) { bad(res, 'LINK_GONE', 409); return null; }
        return { row, u, b };
    }
    app.post('/api/public/mi/training/biz/:id/items/:itemId/:action(start|done|undo)', ...write, (req, res) => {
        const ctx = employeeOfLink(req, res); if (!ctx) return;
        const out = ctx.b.mark(ctx.u, idOf(req.params.itemId), req.params.action, todayOf(req), lang(req));
        if (out.error) return bad(res, out.error, out.status || STATUS[out.error] || 400);
        res.set('Cache-Control', 'no-store');
        res.json({ ok: true, link: viewOf(ctx.row, req) });
    });
    app.post('/api/public/mi/training/biz/:id/items/:itemId/material', ...write, async (req, res) => {
        const ctx = employeeOfLink(req, res); if (!ctx) return;
        const r = await ctx.b.material(ctx.u, idOf(req.params.itemId), todayOf(req), lang(req));
        res.set('Cache-Control', 'no-store');
        if (r.status !== 200) return bad(res, (r.body && r.body.code) || 'TRN_NOT_FOUND', r.status);
        res.json({ ...r.body, link: viewOf(ctx.row, req) });
    });
};
