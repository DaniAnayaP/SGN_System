'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera» · PEDIR SOPORTE (Daniel, 2026-12-14): las rutas de la PERSONA (sesión de /mi, Bearer, igual que el resto de /api/public/mi). Soporte de SGN las atiende desde endPersonsSupportRoutes.js.
//   GET  /api/public/mi/support                      → { tickets: [...], open, limits }  (solo lo suyo)
//   POST /api/public/mi/support                      → pide soporte: { impact, text, where? } → 201 { ticket }; 400 IMPACT / TEXT / TEXT_LONG / WHERE; 429 TOO_MANY_OPEN / TOO_MANY_NEW / RATE_LIMIT
//   POST /api/public/mi/support/:id/files            → una captura ({ image: data URL }, hasta 3): se revisa que sea imagen de verdad, se reduce y se guarda en JPEG SIN datos de cámara; 400 ICON_IMAGE→IMAGE / FILES_MAX / CLOSED
//   GET  /api/public/mi/support/:id/files/:fid       → la captura (solo su dueña, con sesión)
//   POST /api/public/mi/support/:id/resolve          → «¿Ya quedó resuelto?»: { resolved: true | false, note? }
// Nada de esto lleva montos ni datos de la cuenta: solo lo que la persona escribe, la pantalla donde pasó y las capturas que agrega.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');
const et = require('./endPersonTickets');

module.exports = function registerEndPersonTicketsRoutes(app, deps) {
    const { rateLimit, endPersonTickets: store, withPerson, secure, pageLimiter, logAct } = deps;
    const lim = (windowMs, max, prefix) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `${prefix}${req.mi.person.id}` });
    const writeLimiter = lim(15 * 60 * 1000, 30, 'ts');
    const fileLimiter = lim(15 * 60 * 1000, 30, 'tf');
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const info = () => ({ textMin: et.TEXT_MIN, textMax: et.TEXT_MAX, whereMax: et.WHERE_MAX, noteMax: et.NOTE_MAX, files: et.FILES_MAX, openMax: et.OPEN_MAX });
    const bodyFor = (person) => ({ tickets: store.listForPerson(person.id), open: store.countOpen(person.id), limits: info() });

    // La captura que llega → JPEG de a lo más 1280 px de lado mayor, sin datos de cámara ni transparencia. null si no es una imagen de verdad.
    async function buildShot(parsed) {
        try {
            const sharp = require('sharp');
            return await sharp(parsed.data, { limitInputPixels: 50e6, failOn: 'error' }).rotate().resize(et.FILE_SIDE, et.FILE_SIDE, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 80 }).toBuffer();
        } catch { return null; }
    }

    app.get('/api/public/mi/support', pageLimiter, secure, withPerson, (req, res) => res.set('Cache-Control', 'no-store').json(bodyFor(req.mi.person)));

    app.post('/api/public/mi/support', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const person = req.mi.person;
        const read = et.readNew(req.body);
        if (read.code) return res.status(400).json({ code: read.code });
        if (store.countOpen(person.id) >= et.OPEN_MAX) return res.status(429).json({ code: 'TOO_MANY_OPEN' });
        if (store.countRecent(person.id, 3600 * 1000) >= et.PER_HOUR_MAX) return res.status(429).json({ code: 'TOO_MANY_NEW' });
        const ticket = store.create(person.id, read.fields);
        logAct(person.id, 'support_sent');
        res.status(201).json({ ticket, open: store.countOpen(person.id) });
    });

    app.post('/api/public/mi/support/:id/files', pageLimiter, secure, withPerson, fileLimiter, async (req, res) => {
        const person = req.mi.person; const id = idOf(req.params.id);
        const raw = req.body && typeof req.body.image === 'string' && req.body.image.length <= et.FILE_DATA_URL_MAX ? req.body.image : '';
        const parsed = raw ? ec.parseImage(raw, et.FILE_MAX_BYTES) : null;
        if (!id || !parsed) return res.status(400).json({ code: 'IMAGE' });
        if (!store.getForPerson(person.id, id)) return res.status(404).json({ code: 'NOT_FOUND' });
        const data = await buildShot(parsed);
        if (!data) return res.status(400).json({ code: 'IMAGE' });
        const out = store.addFile(person.id, id, { mime: 'image/jpeg', data });
        if (out.error) return res.status(out.error === 'NOT_FOUND' ? 404 : 400).json({ code: out.error });
        res.status(201).json({ file: out.file });
    });

    app.get('/api/public/mi/support/:id/files/:fid', pageLimiter, secure, withPerson, (req, res) => {
        const file = store.fileOfPerson(req.mi.person.id, idOf(req.params.id), idOf(req.params.fid));
        if (!file) return res.status(404).json({ code: 'NOT_FOUND' });
        res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'image/jpeg', 'Content-Disposition': 'inline' }).send(file.data);
    });

    app.post('/api/public/mi/support/:id/resolve', pageLimiter, secure, withPerson, writeLimiter, (req, res) => {
        const person = req.mi.person; const id = idOf(req.params.id);
        const read = et.readResolve(req.body);
        if (!id || read.code) return res.status(400).json({ code: read.code || 'NOT_FOUND' });
        const out = store.resolve(person.id, id, read);
        if (out.error) return res.status(out.error === 'NOT_FOUND' ? 404 : 409).json({ code: out.error });
        logAct(person.id, read.resolved ? 'support_resolved' : 'support_reopened');
        res.json({ ticket: out.ticket, open: store.countOpen(person.id) });
    });

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/public/mi/support', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[soporte] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    // noticesFor: lo que soporte contestó, para la campana (endNoticesRoutes.js) y por lo mismo para Actividad y el aviso del teléfono
    return { noticesFor: (person) => store.noticesFor(person) };
};
