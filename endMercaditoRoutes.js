'use strict';
// ---------------------------------------------------------------------------
// MERCADITO (App 2, «Umbral»), pieza 2 · las rutas de la PERSONA (/api/public/mi/mkt/*), con su sesión, y la UNA ruta sin sesión de quien recibe el enlace (/api/public/mercadito/ver).
// Las tablas y las reglas están en endMercaditoDb.js. endPersonsRoutes.js las registra con UNA llamada.
//
//   · Puerta en el servidor: interruptor global (system_state.mkt_enabled) Y su prueba o contrato del servicio «mercadito». Sin eso => 403 MKT_OFF. Siempre se puede: descargar y borrar SU dato.
//   · Todo se filtra por SU id de persona: una publicación de otra persona contesta 404, igual que una que no existe.
//   · La foto llega reducida desde el navegador y aquí se vuelve a escribir (JPEG); solo JPEG, PNG o WebP, por su contenido y no por lo que diga el nombre.
//   · La ruta sin sesión responde SOLO esa publicación y el primer nombre (o apodo) de quien la puso: nunca teléfono, ubicación ni otras publicaciones. El enlace va en el «#» de la página y aquí llega por POST.
//
//   GET    /api/public/mi/mkt/items                 → { items, max }
//   GET    /api/public/mi/mkt/items/:id/photo       → { photo } (la grande, para verla)
//   POST   /api/public/mi/mkt/items                 { name, descr?, priceCents?, swap, status?, image? }
//   PUT    /api/public/mi/mkt/items/:id             (solo cambia lo que llega; image: null quita la foto)
//   DELETE /api/public/mi/mkt/items/:id
//   POST   /api/public/mi/mkt/items/:id/share       → { token } · DELETE → apaga el enlace
//   GET    /api/public/mi/mkt/export?lang=          · DELETE /api/public/mi/mkt/data { pin }
//   POST   /api/public/mercadito/ver                { token } → { name, descr, priceCents, swap, status, photo, seller }
// ---------------------------------------------------------------------------
const MAX_IMAGE_CHARS = 2800000; // el dato en base64 (el navegador ya la reduce a ~1100 px)

const isPicture = (b) => (b.length > 12 && ((b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) || (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP')));

async function readImage(raw) {
    if (typeof raw !== 'string' || raw.length > MAX_IMAGE_CHARS) return null;
    const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(raw);
    if (!m) return null;
    const buf = Buffer.from(m[1], 'base64');
    if (!isPicture(buf)) return null;
    try {
        const sharp = require('sharp');
        const photo = await sharp(buf, { limitInputPixels: 40e6, failOn: 'error' }).rotate().resize(1100, 1100, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 80 }).toBuffer();
        const thumb = await sharp(photo).resize(240, 240, { fit: 'cover', position: 'centre' }).jpeg({ quality: 78 }).toBuffer();
        return { photo, thumb };
    } catch { return null; }
}

module.exports = function registerEndMercaditoRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endMercadito: store, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 60);
    const imageLimiter = limiter(15 * 60 * 1000, 60);
    const readLimiter = limiter(60 * 1000, 120);
    const exportLimiter = limiter(60 * 60 * 1000, 10);
    const viewLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } }); // sin sesión: por dirección

    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const fail = (res, out) => bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : out.error === 'LIMIT' ? 409 : 400);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const personId = (req) => req.mi.person.id;
    const open = (person) => !!(access && store.isEnabled() && access.can(person.id, 'mercadito'));
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(res, 'MKT_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, readLimiter, gate];
    const midWrite = [...read, writeLimiter, gate];

    // Lo que /me le cuenta a la página: si debe mostrar el servicio y si hay publicaciones guardadas (con datos, Cuenta enseña «Mis datos de Mercadito» aunque el servicio esté apagado)
    const meSummary = (person) => { const n = store.dataCounts(person.id); return { visible: open(person), hasData: n.total > 0, items: n.items }; };

    app.get('/api/public/mi/mkt/items', ...mid, (req, res) => { noStore(res); res.json({ items: store.itemsOf(personId(req)), max: store.ITEM.max }); });

    app.get('/api/public/mi/mkt/items/:id(\\d{1,12})/photo', ...mid, (req, res) => { const out = store.photoOf(personId(req), Number(req.params.id)); noStore(res); return out ? res.json(out) : bad(res, 'NOT_FOUND', 404); });

    // publicar y editar: la foto (si llega) se revisa y se vuelve a escribir ANTES de guardar nada
    const save = async (req, res, id) => {
        const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
        const current = id ? store.itemOf(personId(req), id) : null;
        if (id && !current) return bad(res, 'NOT_FOUND', 404);
        const r = store.readItem(body, current);
        if (r.error) return fail(res, r);
        let image;
        if (body.image === null) image = null;
        else if (body.image !== undefined && body.image !== '') { image = await readImage(body.image); if (!image) return bad(res, 'PHOTO'); }
        const out = id ? store.updateItem(personId(req), id, r.fields, image) : store.createItem(personId(req), r.fields, image);
        if (out.error) return fail(res, out);
        noStore(res);
        return res.status(id ? 200 : 201).json(out);
    };
    const run = (fn) => (req, res) => fn(req, res).catch((e) => { console.error('[mercadito]', e.message); if (!res.headersSent) bad(res, 'ERROR', 500); });
    app.post('/api/public/mi/mkt/items', ...midWrite, imageLimiter, run((req, res) => save(req, res, 0)));
    app.put('/api/public/mi/mkt/items/:id(\\d{1,12})', ...midWrite, imageLimiter, run((req, res) => save(req, res, Number(req.params.id))));
    app.delete('/api/public/mi/mkt/items/:id(\\d{1,12})', ...midWrite, (req, res) => { const out = store.deleteItem(personId(req), Number(req.params.id)); return out.error ? fail(res, out) : res.json(out); });
    const share = (on) => (req, res) => { const out = store.setShare(personId(req), Number(req.params.id), on); if (out.error) return fail(res, out); noStore(res); return res.json(out); };
    app.post('/api/public/mi/mkt/items/:id(\\d{1,12})/share', ...midWrite, share(true));
    app.delete('/api/public/mi/mkt/items/:id(\\d{1,12})/share', ...midWrite, share(false));

    // ---- descargar mis datos (texto). SIN la puerta del servicio: es SU dato ----
    app.get('/api/public/mi/mkt/export', ...read, exportLimiter, (req, res) => {
        const en = /^en/i.test(String(req.query.lang || ''));
        const L = en
            ? { head: 'My Mercadito data', none: '(nothing)', swap: 'Swap', photo: 'with photo (save it from the app)', link: 'link on', st: { available: 'Available', reserved: 'Set aside', sold: 'Sold' } }
            : { head: 'Mis datos de Mercadito', none: '(nada)', swap: 'Cambio', photo: 'con foto (guárdala desde la app)', link: 'enlace encendido', st: { available: 'Disponible', reserved: 'Apartado', sold: 'Vendido' } };
        const list = store.exportAll(personId(req));
        const lines = list.length ? list.map((r) => `· ${r.created_at.slice(0, 10)} ${r.name} — ${r.swap ? L.swap : `$${(r.price_cents / 100).toFixed(2)} MXN`} — ${L.st[r.status]}${r.descr ? `\n  ${r.descr}` : ''}${r.has_photo ? `\n  ${L.photo}` : ''}${r.share_token ? `\n  ${L.link}` : ''}`).join('\n') : `  ${L.none}`;
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${en ? 'my-mercadito' : 'mi-mercadito'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(`${L.head}\n\n${lines}\n`);
    });

    app.delete('/api/public/mi/mkt/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = typeof (req.body || {}).pin === 'string' ? req.body.pin : '';
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        const out = store.eraseAll(person.id);
        return res.json({ ok: true, items: out.items });
    });

    // ---- quien recibe el enlace (sin cuenta): solo ESA publicación; si su dueño ya no tiene el servicio o apagó el enlace, no existe ----
    app.post('/api/public/mercadito/ver', viewLimiter, secure, (req, res) => {
        res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
        const item = store.sharedByToken((req.body || {}).token);
        const person = item ? persons.getPerson(item.personId) : null;
        if (!item || !person || !open(person)) return bad(res, 'NOT_FOUND', 404);
        const { personId: owner, ...out } = item;
        const seller = String(person.nickname || '').trim() || String(person.name || '').trim().split(/\s+/)[0] || '';
        return res.json({ ...out, seller });
    });

    return { meSummary, open };
};
module.exports.readImage = readImage;
