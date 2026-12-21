'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · el ÍCONO propio de la pantalla de inicio (Daniel, 2026-12-12). endPersonsRoutes.js lo registra con UNA llamada y le pasa su sesión de persona.
//   Con sesión (Bearer, igual que el resto de /api/public/mi):  PUT /api/public/mi/icon  guarda el ícono (modo + imagen ya recortada en cuadro) · DELETE /api/public/mi/icon  vuelve al neutral de SGN (y deja su enlace) ·
//     POST /api/public/mi/icon/link  da (y crea si falta) el enlace de SU página con nombre propio, también para quien solo cambió el nombre y no tiene ícono (fila en modo «none»: sin arte, el ícono sigue siendo el neutral).
//   SIN sesión (el iPhone pide el ícono al «Agregar a pantalla de inicio» sin enviar nada):
//     GET /mi/i/<token>/<180|192|512>.png   el ícono armado: la imagen de la persona + la banda «by Geipsa» (la pone el SERVIDOR, no hay campo para quitarla)
//     GET /mi/m/<token>.webmanifest         el manifiesto con el nombre de SU app y esos íconos
//   El token es de 32 bytes al azar, no lleva celular ni id, cambia en cada guardado y un token falso (o viejo) contesta SIEMPRE lo mismo (404).
// ---------------------------------------------------------------------------
const epi = require('./endPersonIcon');
const ep = require('./endPersons');

module.exports = function registerEndPersonIconRoutes(app, deps) {
    const { rateLimit, endPersonIcon: store, withPerson, secure, PUBLIC_DIR, fs, path } = deps;
    const logAct = deps.logAct || (() => false); // Actividad: anota «cambiaste tu ícono» / «lo quitaste» (nunca cambia lo que responde la ruta)
    const composer = epi.createIconComposer({ publicDir: PUBLIC_DIR, fs, path });
    const SECURITY = { 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
    // Guardar: 30 por cada 15 minutos por persona. Servir (público, por IP): 180 por minuto (un «agregar a pantalla» pide 3 tamaños; varias personas pueden compartir una misma red)
    const saveLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `pi${req.mi.person.id}` });
    const serveLimiter = rateLimit({ windowMs: 60 * 1000, max: 180, standardHeaders: true, legacyHeaders: false, message: 'Too many requests' });
    const notFound = (res) => res.status(404).set(SECURITY).type('text/plain').send('Not found'); // siempre lo mismo: un token falso, viejo o de otra cosa no se distingue

    // Lo que /me le cuenta a la página de SU ícono (null = no lo ha personalizado: sigue el neutral de hoy)
    const meSummary = (person) => store.get(person.id);

    app.put('/api/public/mi/icon', secure, withPerson, saveLimiter, async (req, res) => {
        const read = epi.readIcon(req.body);
        if (read.code) return res.status(400).json({ code: read.code });
        const f = read.fields;
        let base = null;
        if (f.mode !== 'sgn') {
            base = await epi.buildBase(f.image);
            if (!base) return res.status(400).json({ code: 'ICON_IMAGE' });
        }
        const saved = store.save(req.mi.person.id, { mode: f.mode, color: f.color, letters: f.letters, base });
        logAct(req.mi.person.id, 'icon_set');
        res.json({ icon: saved });
    });
    app.delete('/api/public/mi/icon', secure, withPerson, saveLimiter, (req, res) => { const link = store.clear(req.mi.person.id); logAct(req.mi.person.id, 'icon_removed'); res.json({ icon: null, link }); });
    app.post('/api/public/mi/icon/link', secure, withPerson, saveLimiter, (req, res) => res.json({ link: store.ensureLink(req.mi.person.id) }));

    app.get('/mi/i/:token/:file', serveLimiter, async (req, res) => {
        const m = /^(180|192|512)\.png$/.exec(String(req.params.file || ''));
        const icon = m ? store.getByToken(String(req.params.token || '')) : null;
        if (!icon || icon.mode === 'none') return notFound(res); // sin ícono propio no hay arte que servir: la página y el manifiesto usan el neutral de siempre
        let png = null;
        try { png = await composer.compose(`${icon.token}:${icon.version}`, icon.base, Number(m[1])); } catch { png = null; }
        if (!png) return notFound(res);
        res.set({ ...SECURITY, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'image/png' }).send(png);
    });
    app.get('/mi/m/:file', serveLimiter, (req, res) => {
        const m = /^([A-Za-z0-9_-]{43})\.webmanifest$/.exec(String(req.params.file || ''));
        const icon = m ? store.getByToken(m[1]) : null;
        if (!icon) return notFound(res);
        const name = ep.appNameOf(icon.appName);
        res.set({ ...SECURITY, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'application/manifest+json; charset=utf-8' }).send(JSON.stringify({
            id: '/mi/', name, short_name: name, description: 'Todos tus servicios en una sola app', start_url: '/mi/', scope: '/mi/', display: 'standalone', background_color: '#ffffff', theme_color: '#1F6F78', lang: 'es',
            icons: icon.mode === 'none'
                ? [{ src: '/mi/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/mi/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }]
                : [{ src: `/mi/i/${icon.token}/192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: `/mi/i/${icon.token}/512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' }],
        }));
    });
    const linkOf = (person) => store.linkToken(person.id); // el enlace de su página con nombre propio (null = aún no tiene)
    return { meSummary, linkOf };
};
