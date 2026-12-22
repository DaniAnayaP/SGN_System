'use strict';
// ---------------------------------------------------------------------------
// FRASES (App 2) · las rutas de la PERSONA (/api/public/mi/frases/*), con su sesión de persona (Bearer, sin cookies), igual que el resto de /api/public/mi/*. endPersonsRoutes.js las registra con UNA llamada.
// Las reglas y las tablas están en endFrasesDb.js; las pantallas de SGN (catálogo, autores e importar de Excel), en endFrasesAdmin.js.
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Frases es un SERVICIO de UMBRAL como Notas, Calendario y Consejos: access.can(persona, 'frases') (endUmbralServicesDb.js) = lo abre SU prueba o su contrato. Sin eso => las rutas de leer y guardar contestan 403 FRASES_OFF y /me dice
//     frases.visible = false. Las ÚNICAS que siguen sirviendo sin esa puerta son las de SU dato: descargar («Descargar mis datos de Frases») y borrar («Borrar mis datos de Frases», con su PIN).
//     La «frase del día» de Inicio y de Novedades NO es este servicio: sigue abierta para todas (GET /api/public/mi/phrases).
//   · La persona solo ve lo PUBLICADO y con estado legal permitido (dominio público, cita breve, con permiso o propia de SGN); «Por revisar» NO sale JAMÁS, aunque alguien conozca el número. Guardar es de ella: filtra por SU id.
//   · Los errores salen como códigos; la página los escribe en su idioma.
//
//   GET    /api/public/mi/frases/home?d=&lang=             → { today, phrase, doors:{author,theme,kind,epoch,country,occasion}, total, saved }   «Hoy»: la frase del día y las seis puertas con su conteo
//   GET    /api/public/mi/frases/facet/:facet?lang=        → { items:[{ key, name, count, … }] }   la lista de una puerta (autor, tema, tipo, época, país, ocasión)
//   GET    /api/public/mi/frases/list?author=&kind=&theme=&epoch=&country=&occasion=&len=&scope=saved&q=&offset=&lang=   → { items, total, offset, limit }
//   GET    /api/public/mi/frases/author/:id?lang=          → { author }   la ficha de un autor con cuántos textos tiene de cada tipo
//   GET    /api/public/mi/frases/:id?lang=                 → { entry }    el texto completo con su sello, su obra y su fuente
//   PUT    /api/public/mi/frases/:id/save   { on:boolean } → guardar o quitar de Guardadas
//   GET    /api/public/mi/frases/export?lang=              → texto con SUS guardadas (siempre se puede)
//   DELETE /api/public/mi/frases/data       { pin }        → borra SUS guardadas (siempre se puede; pide el PIN)
// ---------------------------------------------------------------------------
module.exports = function registerEndFrasesRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endFrases: store, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120); // cada guardado (la cola sin internet manda de a uno)
    const exportLimiter = limiter(60 * 60 * 1000, 10);
    const readLimiter = limiter(60 * 1000, 240); // explorar toca varias listas seguidas
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name].slice(0, 80) : '');
    const langOf = (req) => (q(req, 'lang').toLowerCase().startsWith('en') ? 'en' : 'es');
    const fail = (res, out) => bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : out.error === 'LIMIT' ? 409 : 400);

    const open = (person) => (access ? access.can(person.id, 'frases') : false);
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(res, 'FRASES_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, readLimiter, gate];
    const midWrite = [...read, writeLimiter, gate];

    // Lo que /me le cuenta a la página: si debe mostrar el servicio y si hay datos guardados (con datos, Cuenta enseña «Mis datos de Frases» aunque el servicio esté apagado)
    const meSummary = (person) => { const n = store.dataCounts(person.id); return { visible: open(person), hasData: n.total > 0, saved: n.saved }; };

    app.get('/api/public/mi/frases/home', ...mid, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json(store.homeFor(personId(req), q(req, 'd'), langOf(req)));
    });
    app.get('/api/public/mi/frases/facet/:facet', ...mid, (req, res) => {
        if (!store.FACETS.includes(req.params.facet)) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        return res.json({ items: store.facetList(req.params.facet, langOf(req)) });
    });
    app.get('/api/public/mi/frases/list', ...mid, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const scope = q(req, 'scope'); const author = idOf(q(req, 'author'));
        res.json(store.listFor(personId(req), langOf(req), {
            author, kind: q(req, 'kind'), theme: q(req, 'theme'), epoch: q(req, 'epoch'), country: q(req, 'country'), occasion: q(req, 'occasion'), len: q(req, 'len'),
            scope: scope === 'saved' ? 'saved' : '', q: q(req, 'q'), offset: Number(q(req, 'offset')) || 0, limit: Number(q(req, 'limit')) || 0,
        }));
    });
    app.get('/api/public/mi/frases/author/:id(\\d+)', ...mid, (req, res) => {
        const author = store.authorFor(idOf(req.params.id), langOf(req));
        if (!author) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        return res.json({ author });
    });

    // ---- descargar mis datos de Frases (texto para leer en cualquier aparato) ----
    // SIN la puerta del servicio: es SU dato, así que se puede descargar SIEMPRE que haya sesión.
    app.get('/api/public/mi/frases/export', ...read, exportLimiter, (req, res) => {
        const lang = langOf(req);
        const list = store.exportAll(personId(req));
        const L = lang === 'en' ? { head: `My ${store.SERVICE_NAME.en} data`, saved: 'Saved', none: '(nothing)' } : { head: `Mis datos de ${store.SERVICE_NAME.es}`, saved: 'Guardadas', none: '(nada)' };
        const body = list.length ? list.map((r) => `· ${r.text[lang].replace(/\n/g, '\n  ')}${r.author ? `\n  — ${r.author}` : ''} (${r.at.slice(0, 10)})`).join('\n\n') : `  ${L.none}`;
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-phrases' : 'mis-frases'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(`${L.head}\n\n${L.saved}\n${body}\n`);
    });

    // ---- borrar TODOS mis datos de Frases (mis guardadas). Pide el PIN. Se permite SIEMPRE con sesión. ----
    app.delete('/api/public/mi/frases/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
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
        return res.json({ ok: true, saved: out.saved });
    });

    app.get('/api/public/mi/frases/:id(\\d+)', ...mid, (req, res) => {
        const entry = store.detailFor(personId(req), idOf(req.params.id), langOf(req));
        if (!entry) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        return res.json({ entry });
    });
    app.put('/api/public/mi/frases/:id(\\d+)/save', ...midWrite, (req, res) => {
        const on = (req.body || {}).on;
        if (typeof on !== 'boolean') return bad(res, 'BAD_INPUT');
        const out = store.setSaved(personId(req), idOf(req.params.id), on);
        return out.error ? fail(res, out) : res.json({ saved: out.saved });
    });

    // El resumen del anillo y de «Servicios» ya NO se arma aquí: Frases es un servicio más de endUmbralServicesDb.js (su prueba, su contrato, su precio y su cuenta de pago salen de ahí).
    return { meSummary };
};
