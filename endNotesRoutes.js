'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS, PIEZA 1: las rutas de la persona (/api/public/mi/notes/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Los datos son de la PERSONA: toda ruta exige su sesión y filtra por SU id (endNotesDb.js). Ninguna ruta de un negocio, de administración o de SaaS lee estas tablas.
//   · Notas es un SERVICIO de UMBRAL como Finanzas (Daniel, 2026-12-18): lo abre SU prueba, su contrato o el interruptor global «abierto para todas» (access.can(persona, 'notes'), endUmbralServicesDb.js). Sin ninguna de las tres => TODAS estas
//     rutas contestan 403 NOTES_OFF y /me dice notes.visible = false (la ficha de «Servicios» sí sale, para probarlo o contratarlo). Las ÚNICAS que siguen sirviendo sin esa puerta son
//     las de SU dato: descargar («Descargar mis notas») y borrar («Borrar mis datos de Notas», con su PIN).
//   · Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const en = require('./endNotes');

module.exports = function registerEndNotesRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endNotes: nt, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120);                   // cada captura, edición o borrado (la cola sin internet manda de a una)
    const exportLimiter = limiter(60 * 60 * 1000, 10);              // descargas
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const CONFLICTS = new Set(['CAT_EXISTS']);
    const fail = (res, out) => bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : CONFLICTS.has(out.error) ? 409 : 400);

    // Puerta de cada ruta: sin prueba, contrato ni interruptor abierto => 403 NOTES_OFF (sin `access`, como antes, solo manda el interruptor global)
    const open = (person) => (access ? access.can(person.id, 'notes') : nt.isEnabled());
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(res, 'NOTES_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, gate];
    const midWrite = [...read, writeLimiter, gate];

    // Lo que /me le cuenta a la página: solo si debe mostrar el servicio y si hay datos guardados (con datos, Cuenta enseña «Mis datos de Notas» aunque el servicio esté apagado)
    const meSummary = (person) => { const n = nt.dataCounts(person.id); return { visible: open(person), hasData: n.total > 0, notes: n.notes, cats: n.cats }; };
    const statusBody = (id) => { return { counts: { notes: nt.countNotes(id), cats: nt.countCats(id) }, sizes: { title: en.TITLE_MAX, body: en.BODY_MAX, item: en.ITEM_MAX, items: en.ITEMS_MAX, catName: en.CAT_NAME_MAX, search: en.SEARCH_MAX, place: en.PLACE_MAX } }; };

    // ---- estado y catálogos ----
    app.get('/api/public/mi/notes/status', ...mid, (req, res) => res.json({ enabled: true, ...statusBody(personId(req)), catalogs: { colors: en.COLORS, icons: en.ICONS } }));

    // ---- categorías ----
    app.get('/api/public/mi/notes/cats', ...mid, (req, res) => res.json({ categories: nt.listCats(personId(req)), none: nt.listNotes(personId(req), { cat: 'none', limit: 1 }).total, total: nt.countNotes(personId(req)) }));
    app.post('/api/public/mi/notes/cats', ...midWrite, (req, res) => {
        const parsed = en.readCategory(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const made = nt.createCat(personId(req), parsed.fields);
        if (made.error) return fail(res, made);
        res.status(201).json({ category: made.category });
    });
    app.put('/api/public/mi/notes/cats/:id', ...midWrite, (req, res) => {
        const parsed = en.readCategory(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = nt.updateCat(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return fail(res, out);
        res.json({ category: out.category });
    });
    app.delete('/api/public/mi/notes/cats/:id', ...midWrite, (req, res) => {
        const out = nt.deleteCat(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true, moved: out.moved });
    });

    // ---- notas ----
    // Una lista de la dirección («status=doing,late»): se parte por comas y la base se queda solo con lo permitido
    const csv = (raw) => (typeof raw === 'string' ? raw.split(',').map((v) => v.trim()).filter(Boolean).slice(0, 8) : []);
    app.get('/api/public/mi/notes/notes', ...mid, (req, res) => {
        const filter = en.FILTERS.includes(req.query.filter) ? req.query.filter : 'all';
        const cat = req.query.cat === 'none' ? 'none' : idOf(req.query.cat) ? String(idOf(req.query.cat)) : '';
        const when = en.WHENS.includes(req.query.when) ? req.query.when : '';
        const out = nt.listNotes(personId(req), { filter, cat, q: req.query.q, status: csv(req.query.status), when, kind: csv(req.query.kind), prio: csv(req.query.prio), today: req.query.today, limit: req.query.limit, offset: req.query.offset });
        res.json({ filter, cat, when, ...out });
    });
    // Los tres números de arriba de la lista (atrasadas, para hoy, de esta semana); `today` es el día de hoy del aparato (AAAA-MM-DD)
    app.get('/api/public/mi/notes/summary', ...mid, (req, res) => res.json({ summary: nt.summary(personId(req), req.query.today) }));
    app.get('/api/public/mi/notes/notes/:id', ...mid, (req, res) => {
        const note = nt.getNote(personId(req), idOf(req.params.id));
        if (!note) return bad(res, 'NOT_FOUND', 404);
        res.json({ note });
    });
    app.post('/api/public/mi/notes/notes', ...midWrite, (req, res) => {
        const parsed = en.readNote(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const made = nt.createNote(personId(req), parsed.fields);
        if (made.error) return fail(res, made);
        res.status(made.existing ? 200 : 201).json({ note: made.note, existing: !!made.existing });
    });
    app.put('/api/public/mi/notes/notes/:id', ...midWrite, (req, res) => {
        const parsed = en.readNote(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = nt.updateNote(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return fail(res, out);
        res.json({ note: out.note });
    });
    app.post('/api/public/mi/notes/notes/:id/pin', ...midWrite, (req, res) => {
        const pinned = (req.body || {}).pinned;
        if (typeof pinned !== 'boolean') return bad(res, 'PINNED');
        const out = nt.setPinned(personId(req), idOf(req.params.id), pinned);
        if (out.error) return fail(res, out);
        res.json({ note: out.note });
    });
    app.post('/api/public/mi/notes/notes/:id/items/:itemId', ...midWrite, (req, res) => {
        const done = (req.body || {}).done;
        if (typeof done !== 'boolean') return bad(res, 'ITEMS');
        const out = nt.toggleItem(personId(req), idOf(req.params.id), idOf(req.params.itemId), done);
        if (out.error) return fail(res, out);
        res.json({ note: out.note });
    });
    app.delete('/api/public/mi/notes/notes/:id', ...midWrite, (req, res) => {
        const out = nt.deleteNote(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });

    // ---- descargar mis notas (texto para leer en cualquier aparato) ----
    // SIN la puerta del servicio: es SU dato, así que se puede descargar SIEMPRE que haya sesión, aunque el interruptor global esté apagado.
    app.get('/api/public/mi/notes/export', ...read, exportLimiter, (req, res) => {
        const lang = String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es';
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-notes' : 'mis-notas'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(en.buildText(nt.exportAll(personId(req)), lang));
    });

    // ---- borrar TODOS mis datos de Notas (notas, casillas y categorías). Pide el PIN. Se permite SIEMPRE con sesión: con el interruptor global apagado también. ----
    app.delete('/api/public/mi/notes/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        const out = nt.eraseAll(person.id);
        res.json({ ok: true, notes: out.notes, cats: out.cats });
    });

    return { meSummary };
};
