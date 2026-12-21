'use strict';
// ---------------------------------------------------------------------------
// CONSEJOS (App 2) · las rutas de la PERSONA (/api/public/mi/tips/*), con su sesión de persona (Bearer, sin cookies), igual que el resto de /api/public/mi/*. endPersonsRoutes.js las registra con UNA llamada.
// Las reglas y las tablas están en endTipsDb.js; la pantalla de SGN que escribe los consejos, en endTipsAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Consejos es un SERVICIO de UMBRAL como Notas y Calendario (Daniel, 2026-12-21: «al final del día es un servicio»): access.can(persona, 'tips') (endUmbralServicesDb.js) = lo abre SU prueba, su contrato o el interruptor «abierto para todas»
//     (endTipsDb.js › mi_tips_enabled = '1'). Sin eso => las rutas de leer y guardar contestan 403 TIPS_OFF y /me dice tips.visible = false. Las ÚNICAS que siguen sirviendo sin esa puerta son las de SU dato: descargar («Descargar mis datos de Consejos»)
//     y borrar («Borrar mis datos de Consejos», con su PIN), y el ANZUELO de Inicio (/tips/teaser: solo el id y el título del consejo del día, nunca el cuerpo).
//   · La persona solo ve los consejos PUBLICADOS. Guardar, «Me sirvió» y «Recientes» son de ella: filtran por SU id. La Web solo ve el total de «Me sirvió» por consejo, nunca quién.
//   · Los errores salen como códigos; la página los escribe en su idioma.
//
//   GET    /api/public/mi/tips/teaser?d=&lang=               → { tip: { id, title } | null }   SIN la puerta del servicio: el anzuelo de Inicio para quien aún no lo tiene (null si SGN cerró el servicio a todas o no hay consejos publicados)
//   GET    /api/public/mi/tips/home?d=&lang=                 → { today, tip, topics, stages, total, saved, notice }   «Hoy»: el consejo del día, los temas y las etapas
//   GET    /api/public/mi/tips/list?topic=&sub=&stage=&kind=&scope=saved|recent&q=&lang=   → { items:[…], total }
//   GET    /api/public/mi/tips/:id?lang=                     → { tip }   el consejo completo
//   POST   /api/public/mi/tips/:id/seen                      → lo anota en «Recientes»
//   PUT    /api/public/mi/tips/:id/save    { on:boolean }    → guardar o quitar de Guardados
//   PUT    /api/public/mi/tips/:id/useful  { on:boolean }    → «Me sirvió» (se puede quitar)
//   GET    /api/public/mi/tips/export?lang=                  → texto con SUS guardados, recientes y «Me sirvió» (siempre se puede)
//   DELETE /api/public/mi/tips/data        { pin }           → borra SUS datos de Consejos (siempre se puede; pide el PIN)
// ---------------------------------------------------------------------------
module.exports = function registerEndTipsRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endTips: store, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120);       // cada guardado o «Me sirvió» (la cola sin internet manda de a uno)
    const exportLimiter = limiter(60 * 60 * 1000, 10);  // descargas
    const teaserLimiter = limiter(60 * 1000, 30);       // el anzuelo de Inicio (una por pintada; la página lo guarda y no lo repite)
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    const langOf = (req) => (q(req, 'lang').toLowerCase().startsWith('en') ? 'en' : 'es');
    const fail = (res, out) => bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : out.error === 'LIMIT' ? 409 : 400);

    // Puerta de cada ruta: su prueba, su contrato o «abierto para todas» (la misma puerta de Notas y Calendario)
    const open = (person) => (access ? access.can(person.id, 'tips') : false);
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(res, 'TIPS_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, gate];
    const midWrite = [...read, writeLimiter, gate];

    // Lo que /me le cuenta a la página: si debe mostrar el servicio y si hay datos guardados (con datos, Cuenta enseña «Mis datos de Consejos» aunque el servicio esté apagado)
    const meSummary = (person) => { const n = store.dataCounts(person.id); return { visible: open(person), hasData: n.total > 0, saved: n.saved, recent: n.recent, useful: n.useful }; };

    // El ANZUELO de Inicio (Daniel, 2026-12-21): quien aún no tiene Consejos ve el TÍTULO del consejo del día y, al tocarlo, llega a probarlo o contratarlo. SIN la puerta del servicio, pero solo devuelve { id, title }: nunca el cuerpo, la lista ni nada de la persona.
    // Si SGN cerró el servicio a todas las personas («cerrado a todas») o no hay consejos publicados, no hay anzuelo.
    app.get('/api/public/mi/tips/teaser', ...read, teaserLimiter, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const st = access ? access.accessFor(personId(req), 'tips').state : 'closed';
        if (st === 'closed' || st === 'not_ready') return res.json({ tip: null });
        return res.json({ tip: store.teaserFor(q(req, 'd'), langOf(req)) });
    });
    app.get('/api/public/mi/tips/home', ...mid, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json({ ...store.homeFor(personId(req), q(req, 'd'), langOf(req)), notice: store.notices()[langOf(req)] });
    });
    app.get('/api/public/mi/tips/list', ...mid, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const scope = q(req, 'scope');
        res.json(store.listFor(personId(req), langOf(req), { topic: q(req, 'topic'), sub: q(req, 'sub'), stage: q(req, 'stage'), kind: q(req, 'kind'), scope: scope === 'saved' || scope === 'recent' ? scope : '', q: q(req, 'q') }));
    });

    // ---- descargar mis datos de Consejos (texto para leer en cualquier aparato) ----
    // SIN la puerta del servicio: es SU dato, así que se puede descargar SIEMPRE que haya sesión.
    app.get('/api/public/mi/tips/export', ...read, exportLimiter, (req, res) => {
        const lang = langOf(req);
        const data = store.exportAll(personId(req));
        const L = lang === 'en'
            ? { head: `My ${store.SERVICE_NAME.en} data`, saved: 'Saved', recent: 'Recently read', useful: 'Marked “It helped me”', none: '(nothing)' }
            : { head: `Mis datos de ${store.SERVICE_NAME.es}`, saved: 'Guardados', recent: 'Leídos hace poco', useful: 'Marcados «Me sirvió»', none: '(nada)' };
        const block = (title, list) => `${title}\n${list.length ? list.map((r) => `  · ${r.title[lang]} (${r.at.slice(0, 10)})`).join('\n') : `  ${L.none}`}\n`;
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-tips' : 'mis-consejos'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(`${L.head}\n\n${block(L.saved, data.saved)}\n${block(L.recent, data.recent)}\n${block(L.useful, data.useful)}`);
    });

    // ---- borrar TODOS mis datos de Consejos (guardados, recientes y «Me sirvió»). Pide el PIN. Se permite SIEMPRE con sesión. ----
    app.delete('/api/public/mi/tips/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        const out = store.eraseAll(person.id);
        return res.json({ ok: true, saved: out.saved, recent: out.recent, useful: out.useful });
    });

    app.get('/api/public/mi/tips/:id(\\d+)', ...mid, (req, res) => {
        const tip = store.detailFor(personId(req), idOf(req.params.id), langOf(req));
        if (!tip) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        return res.json({ tip });
    });
    app.post('/api/public/mi/tips/:id(\\d+)/seen', ...midWrite, (req, res) => {
        const out = store.markSeen(personId(req), idOf(req.params.id));
        return out.error ? fail(res, out) : res.json({ ok: true });
    });
    app.put('/api/public/mi/tips/:id(\\d+)/save', ...midWrite, (req, res) => {
        const on = (req.body || {}).on;
        if (typeof on !== 'boolean') return bad(res, 'BAD_INPUT');
        const out = store.setSaved(personId(req), idOf(req.params.id), on);
        return out.error ? fail(res, out) : res.json({ saved: out.saved });
    });
    app.put('/api/public/mi/tips/:id(\\d+)/useful', ...midWrite, (req, res) => {
        const on = (req.body || {}).on;
        if (typeof on !== 'boolean') return bad(res, 'BAD_INPUT');
        const out = store.setUseful(personId(req), idOf(req.params.id), on);
        return out.error ? fail(res, out) : res.json({ useful: out.useful });
    });

    // El resumen del anillo y de «Servicios» ya NO se arma aquí: Consejos es un servicio más de endUmbralServicesDb.js (su prueba, su contrato, su precio y su cuenta de pago salen de ahí).
    return { meSummary };
};
