// Confirmar la checada con Face ID o huella en Umbral (/mi): activar en este celular, ver cómo está y quitarlo. La firma de cada checada la comprueba la propia ruta de checar (endMiFaceDb.js: confirm).
module.exports = function registerEndMiFaceRoutes(app, { rateLimit, endMiFace: store, withPerson, secure, pageLimiter }) {
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(15 * 60 * 1000, 30);
    const readLimiter = limiter(60 * 1000, 120);
    const read = [pageLimiter, secure, withPerson];
    const personId = (req) => req.mi.person.id;
    const message = (req) => (/^en/i.test(String((req.query && req.query.lang) || (req.body && req.body.lang) || '')) ? 'Your phone could not be set up. Try again.' : 'No se pudo activar en tu celular. Inténtalo otra vez.');

    app.get('/api/public/mi/face', ...read, readLimiter, (req, res) => res.json(store.stateOf(personId(req))));
    app.post('/api/public/mi/face', ...read, writeLimiter, (req, res) => {
        const out = store.register(personId(req), req.body, { host: req.hostname });
        if (out.error) return res.status(out.status || 400).json({ code: out.error, message: message(req) });
        return res.status(201).json(out);
    });
    app.delete('/api/public/mi/face', ...read, writeLimiter, (req, res) => {
        const id = req.body && typeof req.body.id === 'string' ? req.body.id.slice(0, 800) : '';
        if (id) store.remove(personId(req), id);
        return res.json({ ok: true, ...store.stateOf(personId(req)) });
    });
};
