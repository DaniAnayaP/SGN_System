'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CHECADOR (Daniel, 2026-12-22): las rutas de la PERSONA en Umbral (App 2, /api/public/mi/chk/*). El empleado que ya ligó su Umbral con su cuenta del negocio («De mi negocio», Capacitación pieza 4)
// checa Entrada / Salida / Descanso desde aquí. endTrainRoutes.js las registra con UNA llamada y les pasa su sesión de persona (Bearer, sin cookies).
//
//   · NO hay lógica nueva aquí: cada ruta toma la liga de la persona (:id = la liga) y le pide a la MISMA lógica del negocio (endChecadorRoutes.js, por checadorBridge.js) lo de ese empleado: mismos permisos del árbol de
//     accesos, mismo interruptor global, mismas reglas de ubicación y de tiempo, mismo historial. Ninguna puerta nueva.
//   · Cada liga es de UNA persona: pedir la de otra da el mismo 404 que una que no existe. Cualquiera de los dos lados la puede quitar (endTrainBizRoutes.js).
//   · La ubicación solo se manda al checar y al abrir la app dentro del turno abierto, y solo si la persona aceptó el aviso (el servidor lo revisa). La demo de Umbral no escribe aquí (endDemoRules.js bloquea por omisión).
// ---------------------------------------------------------------------------
const bridge = require('./checadorBridge');

module.exports = function registerEndChecadorPersonRoutes(app, deps) {
    const { biz, rateLimit, read, writeLimiter, bad, idOf, personId } = deps;
    // «Mis empleos»: agregar el empleo con el código (o QR) que da el negocio. Solo cuentan los intentos FALLIDOS: 10 cada 15 minutos por persona y 30 por IP (igual que en Capacitación)
    const failOnly = { standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, skipSuccessfulRequests: true };
    const codeByPerson = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, ...failOnly, keyGenerator: (req) => `chke${req.mi.person.id}` });
    const codeByIp = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, ...failOnly });
    const isOn = () => { const b = bridge.get(); return !!(b && b.isOn()); };
    const linksOf = (req) => biz.rowsOf(personId(req)).map((r) => ({ id: r.id, business: r.business, linkedAt: r.linkedAt }));
    const lang = (req) => (/^en/i.test(String((req.query && req.query.lang) || (req.body && req.body.lang) || '')) ? 'en' : 'es');
    const en = (req) => lang(req) === 'en';

    // La liga de esta persona con su cuenta de empleado { row, u, b }, o contesta el error
    function ctxOf(req, res) {
        const b = bridge.get();
        const row = biz.linkOf(personId(req), idOf(req.params.id));
        if (!row) { bad(res, 'NOT_FOUND', 404); return null; }
        const e = biz.employeeOf(row.userId);
        if (!e || e.clientId !== row.clientId || !b) { bad(res, 'LINK_GONE', 409); return null; }
        return { row, u: b.user(e), b };
    }
    const reply = (res, r) => { res.set('Cache-Control', 'no-store'); return res.status(r.status).json(r.body); };

    // ¿Está abierto el servicio? y qué ligas hay (para pintar el servicio sin abrir cada liga)
    app.get('/api/public/mi/chk', ...read, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json({ on: isOn(), links: linksOf(req), max: biz.MAX_LINKS_PER_PERSON });
    });
    // ¿De qué negocio es este código? (no lo gasta), para que la persona lo vea ANTES de aceptar. Con el Checador del negocio apagado no hay nada que agregar.
    app.post('/api/public/mi/chk/link/preview', ...read, codeByIp, codeByPerson, (req, res) => {
        if (!isOn()) return bad(res, 'CHK_OFF', 403);
        const hit = biz.peek((req.body || {}).code);
        if (!hit) return bad(res, 'CODE_INVALID', 400);
        res.set('Cache-Control', 'no-store');
        return res.json({ business: hit.user.business });
    });
    app.post('/api/public/mi/chk/link', ...read, codeByIp, codeByPerson, (req, res) => {
        if (!isOn()) return bad(res, 'CHK_OFF', 403);
        const body = req.body || {};
        if (body.consent !== true) return bad(res, 'CONSENT_NEEDED', 400);
        const out = biz.consume(personId(req), body.code);
        if (out.error) return bad(res, out.error, out.error === 'CODE_INVALID' ? 400 : 409);
        res.set('Cache-Control', 'no-store');
        return res.status(201).json({ ok: true, id: out.id, links: linksOf(req) });
    });
    // Quitar un empleo: siempre se puede (aunque el interruptor esté cerrado). Lo registrado en el negocio no se borra.
    app.delete('/api/public/mi/chk/link/:id', ...read, writeLimiter, (req, res) => {
        if (!biz.unlinkByPerson(personId(req), idOf(req.params.id))) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        return res.json({ ok: true, links: linksOf(req) });
    });
    app.get('/api/public/mi/chk/:id/state', ...read, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.state(c.u, req.query, en(req))); });
    app.get('/api/public/mi/chk/:id/days', ...read, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.days(c.u, req.query, en(req))); });
    app.get('/api/public/mi/chk/:id/where', ...read, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.where(c.u, req.query, en(req))); });
    app.get('/api/public/mi/chk/:id/tt', ...read, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.tt(c.u, req.query, en(req))); });
    app.post('/api/public/mi/chk/:id/punch', ...read, writeLimiter, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.punch(c.u, req.body, en(req))); });
    app.post('/api/public/mi/chk/:id/undo', ...read, writeLimiter, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.undo(c.u, idOf((req.body || {}).punchId), en(req))); });
    app.post('/api/public/mi/chk/:id/consent', ...read, writeLimiter, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.consent(c.u, req.body, en(req))); });
    app.post('/api/public/mi/chk/:id/tt', ...read, writeLimiter, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.ttCreate(c.u, req.body, en(req))); });
    app.post('/api/public/mi/chk/:id/tt/:rid/cancel', ...read, writeLimiter, (req, res) => { const c = ctxOf(req, res); if (c) reply(res, c.b.ttCancel(c.u, idOf(req.params.rid), en(req))); });
};
