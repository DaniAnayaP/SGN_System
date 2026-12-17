'use strict';
// ---------------------------------------------------------------------------
// FRASES DEL DÍA (App 2) · la ruta de la PERSONA (Bearer de persona, igual que el resto de /api/public/mi/*). Las reglas y la tabla están en endPhrasesDb.js; la pantalla del equipo de SGN, en endPhrasesAdmin.js.
//
//   GET /api/public/mi/phrases  →  { today, phrase:{ id, text, source:'sgn', kind }|null, previous:[{ id, date, text, source }] }   lo de «Novedades»: la frase de hoy y las de los días anteriores
//
// Acepta `d` (la fecha de HOY en el celular, «AAAA-MM-DD»; se usa solo si está a un día de la de la Ciudad de México) y `lang` (es|en; el inglés vacío cae al español).
// La persona SOLO ve: no hay rutas que escriban. Lo que sale es lo que SGN dejó PROGRAMADO.
// ---------------------------------------------------------------------------
module.exports = function registerEndPhrasesRoutes(app, deps) {
    const { endPhrases: store, withPerson, secure, pageLimiter } = deps;
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    app.get('/api/public/mi/phrases', pageLimiter, secure, withPerson, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json(store.todayFor(q(req, 'd'), q(req, 'lang')));
    });
    return {};
};
