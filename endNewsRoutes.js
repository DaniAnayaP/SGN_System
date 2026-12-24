'use strict';
// ---------------------------------------------------------------------------
// NOTICIAS (App 2) · la ruta de la PERSONA (Bearer de persona, igual que el resto de /api/public/mi/*). Las reglas y la tabla están en endNewsDb.js; la pantalla del equipo de SGN, en endNewsAdmin.js.
//
//   GET /api/public/mi/news  →  { today, news:[{ id, date, title, body }] }   «Novedades»: las noticias que hoy se ven, la más nueva primero
//
// Acepta `d` (fecha del celular) y `lang` (es|en; el inglés vacío cae al español). La persona SOLO lee: no hay rutas que escriban y el servidor no guarda quién leyó qué.
// ---------------------------------------------------------------------------
module.exports = function registerEndNewsRoutes(app, deps) {
    const { endNews: store, withPerson, secure, pageLimiter } = deps;
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    app.get('/api/public/mi/news', pageLimiter, secure, withPerson, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json(store.publicList(q(req, 'd'), q(req, 'lang')));
    });
    return {};
};
