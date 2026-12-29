'use strict';
// ---------------------------------------------------------------------------
// ACTUALIZACIONES (App 2) · la ruta de la PERSONA (Bearer de persona, igual que el resto de /api/public/mi/*). Las reglas y la tabla están en endUpdatesDb.js; la pantalla del equipo de SGN, en endUpdatesAdmin.js.
//
//   GET /api/public/mi/updates  →  { updates:[{ id, at, title, what, benefits:[…] }], latest }   Cuenta › «Actualizaciones»: lo que ya está EN PRODUCCIÓN y SGN marcó para las personas, la más nueva primero
//
// Acepta `lang` (es|en; el inglés vacío cae al español). La persona SOLO lee: no hay rutas que escriban. Lo que sale es solo el texto corto (título, qué cambió, beneficios y cuándo): nunca quién autorizó ni los datos internos de la bitácora.
// Lo «nuevo» (el contador) se calcula en el aparato: hasta qué fecha (`latest`) está todo visto más las que marcó una por una; el servidor no guarda qué leyó cada quien.
// ---------------------------------------------------------------------------
module.exports = function registerEndUpdatesRoutes(app, deps) {
    const { endUpdates: store, withPerson, secure, pageLimiter } = deps;
    const q = (req, name) => (typeof req.query[name] === 'string' ? req.query[name] : '');
    app.get('/api/public/mi/updates', pageLimiter, secure, withPerson, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json(store.publicList(q(req, 'lang'), true)); // todas: su pantalla busca y filtra entre ellas
    });
    return {};
};
