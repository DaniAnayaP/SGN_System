'use strict';
// ---------------------------------------------------------------------------
// MI BIBLIOTECA y ANÁLISIS (Daniel, 2026-12-24) · las rutas de la PERSONA (App 2, «Umbral»): /api/public/mi/lib/* y /api/public/mi/anl/*. Las tablas y las reglas están en endLibraryDb.js.
//   · UN acceso («library») abre todo lo que le comparten. Sin él solo ve quién compartió, el nombre y la fecha (nunca cifras, filas ni archivos).
//   · «Análisis» (servicio «analysis») arma reportes. Lo ya armado se puede ver, descargar y borrar aunque se acabe el servicio.
//   · «Míos» usa la biblioteca de archivos que ya existe (/api/public/mi/training/files*): con el espacio propio (servicio «storage») se puede subir sin Capacitación.
//   · Cada persona solo alcanza lo suyo: otro id contesta 404, igual que uno que no existe.
//   GET    /lib                               → { access, items, copies, space }
//   POST   /lib/claim { token }               → { id }
//   GET    /lib/shared/:id                    → la vista (con acceso)   · DELETE → la saco de mi biblioteca
//   POST   /lib/shared/:id/copy               → guarda una copia (si quien comparte lo permitió)
//   GET    /lib/shared/:id/file?mode=         → liga de 5 minutos al archivo compartido
//   GET/DELETE /lib/copies/:id
//   GET    /lib/invites?kind=&ref=            → a quién invité   · POST { kind, ref, label, allowCopy, withRows } → { link, qr } · DELETE /lib/invites/:id
//   GET    /lib/export                        · DELETE /lib/data { pin }
//   GET    /anl/reports · POST { title, name, data } · GET/PUT/DELETE /anl/reports/:id · GET /anl/reports/:id/data (todas las filas, para armar su archivo en el celular)
// ---------------------------------------------------------------------------
const data = require('./endLibraryData');

const MAX_UPLOAD_CHARS = Math.ceil(data.LIMITS.fileBytes / 3) * 4 + 100;
const PREVIEW_ROWS = 20;

module.exports = function registerEndLibraryRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endLibrary: lib, endTrain: train, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword, businessView } = deps;
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const readLimiter = limiter(60 * 1000, 120);
    const writeLimiter = limiter(60 * 1000, 40);
    const claimLimiter = limiter(15 * 60 * 1000, 20);
    const inviteLimiter = limiter(60 * 60 * 1000, 40);
    const uploadLimiter = limiter(15 * 60 * 1000, 20);
    const exportLimiter = limiter(60 * 60 * 1000, 10);

    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const pidOf = (req) => req.mi.person.id;
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const can = (personId, service) => !!(access && access.can(personId, service));
    // Las puertas: interruptor de SGN abierto Y su prueba o contrato
    const hasLibrary = (personId) => lib.isOn('library') && can(personId, 'library');
    const hasAnalysis = (personId) => lib.isOn('analysis') && can(personId, 'analysis');
    const hasStorage = (personId) => lib.isOn('storage') && can(personId, 'storage');
    const hasOwnSpace = (personId) => hasStorage(personId) || can(personId, 'training');
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, readLimiter];
    const midWrite = [...read, writeLimiter];

    const nameOf = (person) => String((person && person.nickname) || '').trim() || String((person && person.name) || '').trim().split(/\s+/)[0] || '';
    const linkOf = (req, token) => `${req.protocol}://${req.get('host')}/mi#compartido=${token}`;
    const fileRow = (ownerId, fileId) => { const f = train ? train.fileRow(ownerId, fileId) : null; return f && f.status === 'ready' ? f : null; };
    const fileKit = require('./endTrainFiles');
    const typeOf = (f) => fileKit.TYPES[fileKit.EXT_TO_KIND[f.ext]] || null;

    // ¿Lo compartido sigue vivo? { ok } o { error: 'GONE' (ya no existe) | 'PAUSED' (quien lo compartió tiene su espacio en pausa) | 'OFF' (SGN lo cerró) }
    function viewOf(r) {
        const base = { id: r.id, title: r.title, from: r.owner_label, kind: r.kind, sharedAt: r.claimed_at, updatedAt: '', allowCopy: !!r.allow_copy, summary: null, table: null, file: null };
        if (r.owner_type === 'business') {
            if (!lib.isOn('outside') || !businessView) return { error: 'OFF' };
            const out = businessView(r);
            if (out.error) return out;
            return { view: { ...base, title: out.title || base.title, updatedAt: out.updatedAt || '', summary: out.summary, table: out.table } };
        }
        if (r.kind === 'report') {
            const rep = lib.reportOf(r.owner_id, r.ref);
            if (!rep) return { error: 'GONE' };
            const summary = data.summarize(rep.columns, rep.data, rep.chart);
            const table = r.with_rows ? { columns: rep.columns.map((c) => c.name), rows: rep.data.slice(0, data.LIMITS.sharedRows), more: Math.max(0, rep.data.length - data.LIMITS.sharedRows) } : null;
            return { view: { ...base, title: rep.title, updatedAt: rep.updatedAt, summary, table } };
        }
        const f = fileRow(r.owner_id, r.ref);
        if (!f) return { error: 'GONE' };
        if (!hasOwnSpace(r.owner_id)) return { error: 'PAUSED' };
        const t = typeOf(f);
        return { view: { ...base, title: f.name, updatedAt: f.updated_at, file: { name: f.name, ext: f.ext, size: f.size, inline: !!(t && t.inline) } } };
    }
    const viewError = (res, code) => bad(res, code === 'GONE' ? 'LIB_GONE' : code === 'PAUSED' ? 'LIB_PAUSED' : 'LIB_UNAVAILABLE', 409);

    // Lo que /me cuenta: cuántas cosas me comparten y cuántas no he visto (solo números)
    function meSummary(person) {
        const open = hasLibrary(person.id);
        const anl = hasAnalysis(person.id);
        const counts = lib.dataCounts(person.id);
        const received = lib.sharedWithMe(person.id);
        const storageOn = lib.isOn('storage');
        return {
            lib: { on: lib.isOn('library'), visible: open || received.length > 0 || counts.copies > 0, open, received: received.length, fresh: received.filter((r) => !r.seen_at).length, hasData: counts.total > 0, space: hasStorage(person.id), storageOn },
            anl: { on: lib.isOn('analysis'), visible: anl, open: anl, reports: counts.reports, hasData: counts.reports > 0 },
        };
    }

    // ---- MI BIBLIOTECA ----
    app.get('/api/public/mi/lib', ...mid, (req, res) => {
        noStore(res);
        const me = pidOf(req);
        const items = lib.sharedWithMe(me).map((r) => ({ id: r.id, title: r.title, from: r.owner_label, kind: r.kind, date: r.claimed_at, isNew: !r.seen_at }));
        res.json({
            access: hasLibrary(me), on: lib.isOn('library'), items, copies: lib.copiesOf(me),
            space: { canUpload: hasOwnSpace(me), contracted: hasStorage(me), storageOn: lib.isOn('storage') },
        });
    });

    app.post('/api/public/mi/lib/claim', ...read, claimLimiter, (req, res) => {
        noStore(res);
        if (!lib.isOn('library')) return bad(res, 'LIB_OFF', 403);
        const out = lib.claim((req.body || {}).token, pidOf(req));
        if (out.error) return bad(res, `INVITE_${out.error}`, out.error === 'NOT_FOUND' ? 404 : 409);
        res.json({ id: out.share.id, title: out.share.title, from: out.share.owner_label, access: hasLibrary(pidOf(req)) });
    });

    const shareOf = (req, res) => {
        const r = lib.mineShare(pidOf(req), idOf(req.params.id));
        if (!r) { bad(res, 'NOT_FOUND', 404); return null; }
        if (!hasLibrary(pidOf(req))) { bad(res, 'LIB_LOCKED', 403); return null; }
        return r;
    };
    app.get('/api/public/mi/lib/shared/:id', ...mid, (req, res) => {
        noStore(res);
        const r = shareOf(req, res);
        if (!r) return;
        const out = viewOf(r);
        if (out.error) return viewError(res, out.error);
        lib.markSeen(r.id);
        res.json({ view: out.view });
    });
    app.delete('/api/public/mi/lib/shared/:id', ...midWrite, (req, res) => (lib.dismiss(pidOf(req), idOf(req.params.id)) ? res.json({ ok: true }) : bad(res, 'NOT_FOUND', 404)));
    app.post('/api/public/mi/lib/shared/:id/copy', ...midWrite, (req, res) => {
        const r = shareOf(req, res);
        if (!r) return;
        if (!r.allow_copy || r.kind === 'file') return bad(res, 'COPY_OFF', 403);
        const out = viewOf(r);
        if (out.error) return viewError(res, out.error);
        const made = lib.createCopy(pidOf(req), { shareId: r.id, title: out.view.title, from: r.owner_label, view: out.view });
        if (made.error) return bad(res, made.error, 409);
        res.status(201).json({ id: made.id });
    });
    app.get('/api/public/mi/lib/shared/:id/file', ...mid, async (req, res) => {
        noStore(res);
        const r = shareOf(req, res);
        if (!r) return;
        if (r.kind !== 'file' || r.owner_type !== 'person') return bad(res, 'NOT_FOUND', 404);
        const r2 = require('./r2');
        if (!r2.isConfigured()) return bad(res, 'FILES_OFF', 503);
        const f = fileRow(r.owner_id, r.ref);
        if (!f) return viewError(res, 'GONE');
        if (!hasOwnSpace(r.owner_id)) return viewError(res, 'PAUSED');
        const t = typeOf(f);
        if (!t) return bad(res, 'NOT_FOUND', 404);
        const download = req.query.mode === 'download';
        if (download && !r.allow_copy) return bad(res, 'COPY_OFF', 403);
        const inline = !download && !!t.inline;
        if (!inline && !r.allow_copy) return bad(res, 'COPY_OFF', 403);
        try {
            const url = await r2.getFileUrl(f.storage_key, { filename: fileKit.downloadName(f.name, f.ext), contentType: t.mime, inline });
            lib.markSeen(r.id);
            res.json({ url, inline, name: f.name, ext: f.ext });
        } catch (e) { bad(res, 'FILES_OFF', 503); }
    });

    app.get('/api/public/mi/lib/copies/:id', ...mid, (req, res) => {
        noStore(res);
        const c = lib.copyOf(pidOf(req), idOf(req.params.id));
        if (!c || !c.view) return bad(res, 'NOT_FOUND', 404);
        res.json({ view: { ...c.view, id: c.id, from: c.from, title: c.title, copy: true, savedAt: c.createdAt } });
    });
    app.delete('/api/public/mi/lib/copies/:id', ...midWrite, (req, res) => (lib.deleteCopy(pidOf(req), idOf(req.params.id)) ? res.json({ ok: true }) : bad(res, 'NOT_FOUND', 404)));

    // ---- compartir lo MÍO (un archivo o un reporte) con otra persona ----
    const ownItem = (personId, kind, ref) => {
        if (kind === 'report') { const r = lib.reportOf(personId, ref); return r ? { title: r.title } : null; }
        if (kind === 'file') { const f = fileRow(personId, ref); return f ? { title: f.name, inline: !!(typeOf(f) && typeOf(f).inline) } : null; }
        return null;
    };
    app.get('/api/public/mi/lib/invites', ...mid, (req, res) => {
        noStore(res);
        const kind = req.query.kind === 'file' ? 'file' : 'report';
        const ref = idOf(req.query.ref);
        if (!ownItem(pidOf(req), kind, ref)) return bad(res, 'NOT_FOUND', 404);
        res.json({ invites: lib.invitesOf('person', pidOf(req), kind, ref) });
    });
    app.post('/api/public/mi/lib/invites', ...midWrite, inviteLimiter, async (req, res) => {
        noStore(res);
        const me = req.mi.person;
        if (!lib.isOn('library')) return bad(res, 'LIB_OFF', 403);
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const kind = b.kind === 'file' ? 'file' : b.kind === 'report' ? 'report' : '';
        const item = kind ? ownItem(me.id, kind, idOf(b.ref)) : null;
        if (!item) return bad(res, 'NOT_FOUND', 404);
        if (kind === 'report' && !hasAnalysis(me.id)) return bad(res, 'ANL_OFF', 403);
        if (kind === 'file' && !hasOwnSpace(me.id)) return bad(res, 'SPACE_OFF', 403);
        const made = lib.createShare({
            ownerType: 'person', ownerId: me.id, byId: me.id, byName: nameOf(me), ownerLabel: nameOf(me), kind, ref: idOf(b.ref), title: item.title,
            label: b.label, withRows: kind === 'report' && b.withRows === true,
            allowCopy: kind === 'file' && !item.inline ? true : b.allowCopy === true, // un Excel o un Word solo se ve descargándolo
        });
        if (made.error) return bad(res, made.error, made.error === 'LIMIT' ? 409 : 400);
        const link = linkOf(req, made.token);
        const qr = await require('qrcode').toDataURL(link, { width: 240, margin: 1 });
        res.status(201).json({ id: made.id, link, qr, expiresAt: made.expiresAt });
    });
    app.delete('/api/public/mi/lib/invites/:id', ...midWrite, (req, res) => (lib.revoke('person', pidOf(req), idOf(req.params.id)) ? res.json({ ok: true }) : bad(res, 'NOT_FOUND', 404)));

    // ---- descargar y borrar lo suyo (siempre se puede, aunque todo esté cerrado) ----
    app.get('/api/public/mi/lib/export', ...read, exportLimiter, (req, res) => {
        const en = req.query.lang === 'en';
        res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${en ? 'my-library' : 'mi-biblioteca'}.json"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(JSON.stringify(lib.exportData(pidOf(req)), null, 2));
    });
    app.delete('/api/public/mi/lib/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = typeof (req.body || {}).pin === 'string' ? req.body.pin : '';
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        const out = lib.eraseAll(person.id);
        res.json({ ok: true, ...out });
    });

    // ---- ANÁLISIS: mis reportes ----
    const reportView = (personId, id) => {
        const r = lib.reportOf(personId, id);
        if (!r) return null;
        return {
            id: r.id, title: r.title, source: r.source, rows: r.rows, createdAt: r.createdAt, updatedAt: r.updatedAt, columns: r.columns, chart: r.chart,
            summary: data.summarize(r.columns, r.data, r.chart),
            table: { columns: r.columns.map((c) => c.name), rows: r.data.slice(0, PREVIEW_ROWS), more: Math.max(0, r.data.length - PREVIEW_ROWS) },
        };
    };
    const anlGate = (req, res, next) => (hasAnalysis(pidOf(req)) ? next() : bad(res, 'ANL_OFF', 403));
    app.get('/api/public/mi/anl/reports', ...mid, (req, res) => { noStore(res); res.json({ reports: lib.reportsOf(pidOf(req)), open: hasAnalysis(pidOf(req)) }); });
    app.post('/api/public/mi/anl/reports', ...read, uploadLimiter, anlGate, async (req, res) => {
        noStore(res);
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        if (typeof b.data !== 'string' || !b.data || b.data.length > MAX_UPLOAD_CHARS || !/^[A-Za-z0-9+/]+={0,2}$/.test(b.data)) return bad(res, 'FILE_BIG', 413);
        const name = typeof b.name === 'string' ? b.name.slice(0, 200) : '';
        let parsed;
        try { parsed = await data.parseTable(name, Buffer.from(b.data, 'base64')); } catch (e) { console.error('[biblioteca] no se pudo leer un archivo:', e && e.message); parsed = { error: 'FILE_BAD' }; }
        if (parsed.error) return bad(res, parsed.error, parsed.error === 'FILE_BIG' ? 413 : 400, { maxRows: data.LIMITS.rows, maxCols: data.LIMITS.cols });
        const made = lib.createReport(pidOf(req), { title: b.title, sourceName: name, columns: parsed.columns, rows: parsed.rows });
        if (made.error) return bad(res, made.error, made.error === 'LIMIT' ? 409 : 400);
        res.status(201).json({ report: reportView(pidOf(req), made.id) });
    });
    app.get('/api/public/mi/anl/reports/:id', ...mid, (req, res) => {
        noStore(res);
        const v = reportView(pidOf(req), idOf(req.params.id));
        return v ? res.json({ report: v, open: hasAnalysis(pidOf(req)) }) : bad(res, 'NOT_FOUND', 404);
    });
    // Todas las filas de MI reporte, para armar su archivo en el celular (lo ya armado se puede descargar aunque se acabe el servicio)
    app.get('/api/public/mi/anl/reports/:id/data', ...mid, (req, res) => {
        noStore(res);
        const r = lib.reportOf(pidOf(req), idOf(req.params.id));
        return r ? res.json({ columns: r.columns, rows: r.data }) : bad(res, 'NOT_FOUND', 404);
    });
    app.put('/api/public/mi/anl/reports/:id', ...midWrite, anlGate, (req, res) => {
        noStore(res);
        const out = lib.updateReport(pidOf(req), idOf(req.params.id), req.body);
        if (out.error) return bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : 400);
        res.json({ report: reportView(pidOf(req), idOf(req.params.id)) });
    });
    app.delete('/api/public/mi/anl/reports/:id', ...midWrite, (req, res) => (lib.deleteReport(pidOf(req), idOf(req.params.id)) ? res.json({ ok: true }) : bad(res, 'NOT_FOUND', 404)));

    return { meSummary, hasStorage, hasOwnSpace, hasLibrary, hasAnalysis };
};
