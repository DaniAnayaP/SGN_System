'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN: las rutas de la persona (/api/public/mi/training/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
//
//   Reglas que se cumplen aquí, en el servidor (decisiones de Daniel, 2026-12-21):
//   · Los datos son de la PERSONA: toda ruta exige su sesión y filtra por SU id (endTrainDb.js). Ninguna ruta de un negocio, de administración o de SaaS lee estas tablas.
//   · ARMAR planes (para ti o para otras personas) es un SERVICIO de UMBRAL: access.can(persona, 'training') (su prueba, su contrato o «abierto para todas»). Sin eso => 403 TRAIN_OFF. Lo que otra persona te asignó
//     lo puedes ver, aceptar y hacer SIN contratar nada (el servicio lo paga quien arma el plan): por eso las rutas «de quien recibe» no piden la puerta.
//   · Solo se invita a personas con cuenta de Umbral. Si el celular no tiene cuenta se dice «esa persona aún no tiene Umbral» y NO se guarda nada de ella. Nadie recibe SMS ni correo: el aviso va a la campana.
//   · Quien arma el plan solo ve el avance de quienes aceptaron; quien no acepta (o bloquea) sale como «No aceptó». Topes y límite de invitaciones por hora (30).
//   · Las ÚNICAS rutas que sirven sin la puerta del servicio son las de SU dato: descargar y borrar (con su PIN).
//   · Los errores salen como códigos; la página los escribe en su idioma.
//   · Pieza 1 del plan nuevo (2026-12-21): secciones y actividades, responsables, dependencias, pruebas precargadas (las califica el SERVIDOR; la respuesta correcta jamás sale hacia quien contesta), revisión de una persona (califica quien armó el plan),
//     «Mi objetivo» y los números de la persona. Cada persona ve SOLO lo suyo.
// ---------------------------------------------------------------------------
const path = require('path');
const trainDb = require('./endTrainDb');
const certKit = require('./endTrainCert');
const fileKit = require('./endTrainFiles');
const r2 = require('./r2');

module.exports = function registerEndTrainRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endTrain: db, access, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const limiter = (windowMs, max, tag) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `${tag}${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 120, 'ptw');
    const inviteLimiter = limiter(60 * 60 * 1000, 30, 'pti');
    const exportLimiter = limiter(60 * 60 * 1000, 10, 'pte');
    const sigLimiter = limiter(60 * 60 * 1000, 40, 'pts'); // guardar mi firma y firmar certificados
    const pdfLimiter = limiter(60 * 60 * 1000, 40, 'ptp');
    const uploadLimiter = limiter(60 * 60 * 1000, 200, 'ptu'); // pedir ligas de subida de archivos (el espacio y el tope de archivos son el freno de verdad)
    const fileUrlLimiter = limiter(60 * 1000, 120, 'ptl'); // pedir ligas de lectura
    const pubLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { valid: false, code: 'RATE_LIMIT' } }); // la verificación pública: por IP, frena a quien pruebe códigos
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const CODE_STATUS = { NOT_FOUND: 404, NOT_YOURS: 403, LOCKED: 409, ALREADY: 409, NO_ATTEMPTS: 409, CANNOT_UNDO: 409, NOT_SUBMITTED: 409, TOO_MANY_PLANS: 409, SIGNATURE_NEEDED: 409, NOT_DONE: 409, IN_USE: 409, QUOTA: 409, TOO_MANY_FILES: 409, TOO_MANY_EXT: 409, FILE_TOO_BIG: 413, FILES_OFF: 503, FILE_MISSING: 409, ENTREGA_FILE_KIND: 409, LINK_CAP: 409, LINK_CLOSED: 409, LINK_BAD: 400 };
    const fail = (res, code) => bad(res, code, CODE_STATUS[code] || 400);
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

    const open = (person) => (access ? access.can(person.id, 'training') : false);
    const hasSpace = (person) => !!(deps.hasSpace && deps.hasSpace(person.id)); // espacio propio de «Mi biblioteca» (2026-12-24)
    const gate = (req, res, next) => (open(req.mi.person) ? next() : bad(res, 'TRAIN_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, gate];
    const midWrite = [...read, writeLimiter, gate];
    const midInvite = [...read, writeLimiter, inviteLimiter, gate];
    const midRecv = [...read]; // lo que me asignaron: no pide el servicio
    const midRecvWrite = [...read, writeLimiter];

    // Lo que /me dice de este servicio: si se ve el mosaico (su prueba o su contrato, o ya tiene planes recibidos) y cuántas invitaciones esperan
    // + sus números (todas, pendientes, terminadas, calificación promedio) y el nombre y avance de SU objetivo: nunca el nombre de una actividad
    const biz = db.biz; // «De mi negocio» (pieza 4): la liga con la cuenta de empleado; endTrainBizDb.js
    const meSummary = (person) => { const s = db.summaryOf(person.id); const o = open(person); const nb = biz ? biz.countLinks(person.id) : 0; return { visible: o || s.invites > 0 || s.active > 0 || s.plans > 0 || nb > 0, open: o, hasData: s.hasData || nb > 0, bizLinks: nb, invites: s.invites, active: s.active, plans: s.plans, certs: s.certs, all: s.all, pending: s.pending, done: s.done, avg: s.avg, goal: s.goal, upcoming: s.upcoming || [] }; };

    // Los archivos funcionan SOLO si el almacenamiento (R2) está configurado en el servidor (las 4 variables R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY y R2_BUCKET_NAME); si no, la pantalla dice «Próximamente»
    const filesOn = () => r2.isConfigured();
    const fileLimits = () => { const l = fileKit.limits(); return { enabled: filesOn(), maxMb: Math.round(l.maxBytes / fileKit.MB), quotaMb: Math.round(l.quotaBytes / fileKit.MB), maxFiles: l.maxFiles, maxMaterial: l.maxMaterial, maxPlanMaterial: l.maxPlanMaterial }; };
    app.get('/api/public/mi/training/status', ...midRecv, (req, res) => res.json({ enabled: true, open: open(req.mi.person), limits: trainDb.LIMITS, files: fileLimits() }));
    // Para mí: mis planes y los que me dieron + las invitaciones que esperan mi respuesta
    app.get('/api/public/mi/training/mine', ...midRecv, (req, res) => res.json({ ...db.mineFor(personId(req)), open: open(req.mi.person) }));
    // Que asigné: mis planes con el avance de las personas que aceptaron
    app.get('/api/public/mi/training/plans', ...mid, (req, res) => res.json(db.plansOf(personId(req))));

    function created(res, out, status) {
        const noAccount = out.results.filter((r) => r.outcome === 'no_account').length;
        return res.status(status).json({ id: out.id, results: out.results.map((r) => ({ phone: r.phone ? r.phone.slice(-4) : '', alias: r.alias || '', outcome: r.outcome })), noAccount });
    }
    app.post('/api/public/mi/training/plans', ...midInvite, (req, res) => {
        const parsed = trainDb.readPlan(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = db.createPlan(personId(req), parsed);
        if (out.error) return fail(res, out.error);
        return created(res, out, 201);
    });
    app.put('/api/public/mi/training/plans/:id', ...midWrite, (req, res) => {
        const parsed = trainDb.readPlan(req.body, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = db.updatePlan(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });
    app.post('/api/public/mi/training/plans/:id/people', ...midInvite, (req, res) => {
        const parsed = trainDb.readPlan({ people: (req.body || {}).people, self: (req.body || {}).self }, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!parsed.people.length && !parsed.self) return bad(res, 'NO_ONE');
        const out = db.addPeople(personId(req), idOf(req.params.id), parsed.people, parsed.self);
        if (out.error) return fail(res, out.error);
        return created(res, { id: idOf(req.params.id), results: out.results }, 200);
    });
    app.delete('/api/public/mi/training/plans/:id', ...midWrite, (req, res) => {
        const out = db.cancelPlan(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });
    app.delete('/api/public/mi/training/assigns/:id', ...midWrite, (req, res) => {
        const out = db.removeAssign(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });

    // ---- de quien recibe: responder a una invitación y marcar su avance ----
    app.post('/api/public/mi/training/invites/:id/answer', ...midRecvWrite, (req, res) => {
        const action = asText((req.body || {}).action);
        if (!['accept', 'decline', 'block'].includes(action)) return bad(res, 'ACTION');
        const out = db.answer(personId(req), idOf(req.params.id), action);
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true });
    });
    // «Que sea mi objetivo»: la persona elige cuál de sus planes es SU objetivo (solo uno a la vez)
    app.post('/api/public/mi/training/assigns/:id/main', ...midRecvWrite, (req, res) => {
        const out = db.setMain(personId(req), idOf(req.params.id), (req.body || {}).on !== false);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, ...db.mineFor(personId(req)) });
    });
    app.post('/api/public/mi/training/items/:id/:action(start|done|undo)', ...midRecvWrite, (req, res) => {
        const out = db.mark(personId(req), idOf(req.params.id), req.params.action);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, ...db.mineFor(personId(req)) });
    });
    // Entregar lo de una actividad (liga o texto)
    app.post('/api/public/mi/training/items/:id/submit', ...midRecvWrite, (req, res) => {
        const out = db.submit(personId(req), idOf(req.params.id), req.body);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, ...db.mineFor(personId(req)) });
    });
    // La prueba precargada: empezar el intento (las preguntas salen SIN la respuesta correcta), guardar una respuesta y terminar (la nota la pone el servidor)
    app.post('/api/public/mi/training/items/:id/test/start', ...midRecvWrite, (req, res) => {
        const out = db.testStart(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out.error);
        res.json(out);
    });
    app.post('/api/public/mi/training/attempts/:id/answer', ...midRecvWrite, (req, res) => {
        const b = req.body || {};
        const out = db.testAnswer(personId(req), idOf(req.params.id), idOf(b.q), b.choice);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true });
    });
    app.post('/api/public/mi/training/attempts/:id/finish', ...midRecvWrite, (req, res) => {
        const out = db.testFinish(personId(req), idOf(req.params.id), (req.body || {}).answers);
        if (out.error) return fail(res, out.error);
        res.json({ ...out, ...db.mineFor(personId(req)) });
    });
    // Calificar (solo quien armó el plan, y solo lo entregado por quien ACEPTÓ): una nota de 0 a 100 con comentario, o «Pedir corrección»
    app.post('/api/public/mi/training/assigns/:aid/items/:iid/grade', ...midWrite, (req, res) => {
        const b = req.body || {};
        const out = db.grade(personId(req), idOf(req.params.aid), idOf(req.params.iid), b.grade, b.note);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, passed: out.passed, ...db.plansOf(personId(req)) });
    });
    app.post('/api/public/mi/training/assigns/:aid/items/:iid/return', ...midWrite, (req, res) => {
        const out = db.returnForFix(personId(req), idOf(req.params.aid), idOf(req.params.iid), (req.body || {}).note);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, ...db.plansOf(personId(req)) });
    });

    // ---- CERTIFICADOS POR SECCIÓN con dos firmas (pieza 2). Sin la puerta del servicio: firmar y ver mis certificados es de quien RECIBE; solo cambiar el certificado de una sección de MI plan la pide ----
    const baseUrl = (req) => `${req.protocol}://${req.get('host')}`;
    const verifyUrl = (req, token) => `${baseUrl(req)}/cert/${token}`;
    // Mi firma: un dibujo privado; solo su dueña lo lee
    app.get('/api/public/mi/training/signature', ...midRecv, (req, res) => { res.set('Cache-Control', 'no-store'); res.json({ signature: db.getSignature(personId(req)) }); });
    app.put('/api/public/mi/training/signature', ...midRecvWrite, sigLimiter, (req, res) => {
        const out = db.setSignature(personId(req), (req.body || {}).signature);
        if (out.error) return fail(res, out.error);
        res.set('Cache-Control', 'no-store'); res.json({ ok: true, signature: db.getSignature(personId(req)) });
    });
    app.delete('/api/public/mi/training/signature', ...midRecvWrite, (req, res) => { db.deleteSignature(personId(req)); res.json({ ok: true }); });
    // Poner o quitar el certificado de una sección de mi plan
    app.put('/api/public/mi/training/plans/:id/sections/:sid', ...midWrite, (req, res) => {
        const b = req.body || {};
        if (typeof b.cert !== 'boolean') return bad(res, 'SECTION_CERT');
        const out = db.setSectionCert(personId(req), idOf(req.params.id), idOf(req.params.sid), b.cert);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, cert: out.cert, ...db.plansOf(personId(req)) });
    });
    // Firmar al terminar la sección: primero lo que se ve (solo si ya terminó), luego la firma de la persona
    app.get('/api/public/mi/training/sections/:sid/sign-info', ...midRecv, (req, res) => {
        const out = db.signInfo(personId(req), idOf(req.params.sid));
        if (out.error === 'ALREADY') return bad(res, 'ALREADY', 409, { certId: out.certId });
        if (out.error) return fail(res, out.error);
        res.set('Cache-Control', 'no-store'); res.json(out);
    });
    app.post('/api/public/mi/training/sections/:sid/sign', ...midRecvWrite, sigLimiter, (req, res) => {
        const out = db.sign(personId(req), idOf(req.params.sid), (req.body || {}).signature);
        if (out.error) return fail(res, out.error);
        res.status(out.existing ? 200 : 201).json({ cert: out.cert, ...db.mineFor(personId(req)) });
    });
    // Mis certificados (la lista no trae firmas); el detalle trae las dos firmas, la liga de verificación y el QR; el PDF se arma al momento
    app.get('/api/public/mi/training/certificates', ...midRecv, (req, res) => { res.set('Cache-Control', 'no-store'); res.json({ certs: db.listCerts(personId(req)) }); });
    app.get('/api/public/mi/training/certificates/:id', ...midRecv, (req, res) => {
        const c = db.getCert(personId(req), idOf(req.params.id)); if (!c) return bad(res, 'NOT_FOUND', 404);
        const url = verifyUrl(req, c.token);
        res.set('Cache-Control', 'no-store'); res.json({ cert: { ...c, url, qr: certKit.qrSvg(url) } });
    });
    app.get('/api/public/mi/training/certificates/:id/pdf', ...midRecv, pdfLimiter, async (req, res) => {
        const row = db.certRow(personId(req), idOf(req.params.id)); if (!row) return bad(res, 'NOT_FOUND', 404);
        const en = String(req.query.lang || '').toLowerCase().startsWith('en');
        try {
            const pdf = await certKit.buildPdf(row, { en, url: verifyUrl(req, row.token), tz: certKit.validZone(String(req.query.tz || '')) });
            res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${en ? 'certificate' : 'certificado'}-${row.folio}.pdf"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
            res.send(pdf);
        } catch { bad(res, 'ERROR', 500); }
    });
    app.delete('/api/public/mi/training/certificates/:id', ...midRecvWrite, (req, res) => {
        const out = db.deleteCert(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out.error);
        res.json({ ok: true });
    });
    // LO PÚBLICO (sin sesión): lo que abre el QR del certificado. Se busca SOLO por el token aleatorio (128 bits); el mismo 404 para uno mal escrito o que no existe. Texto solamente: jamás las firmas.
    app.get('/cert/:token', pubLimiter, (req, res) => {
        res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' });
        res.sendFile(path.join(__dirname, 'public', 'CertificadoPublico.html'));
    });
    app.get('/api/public/verify/training-cert/:token', pubLimiter, (req, res) => {
        res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' });
        const v = db.verifyCert(req.params.token);
        if (!v) return res.status(404).json({ valid: false });
        return res.json({ valid: true, ...v });
    });

    // ---- ARCHIVOS (pieza 3): mi biblioteca, el material de las actividades, las entregas con archivo o video y los certificados de otras instituciones ----
    // La subida va DIRECTO del navegador al almacenamiento con una liga firmada de 5 minutos (con el tamaño y el tipo firmados); el servidor revisa el tipo REAL por sus primeros bytes al confirmar. Los bytes nunca pasan por aquí.
    const bestEffort = (keys) => { if (keys && keys.length && filesOn()) r2.deleteKeys(keys).catch((e) => console.error('Capacitación: no se pudieron borrar archivos', e && e.message)); };
    const failFile = (res, out) => bad(res, out.error, CODE_STATUS[out.error] || 400, { ...(out.maxBytes ? { maxBytes: out.maxBytes } : {}), ...(out.quota ? { used: out.used, quota: out.quota } : {}) });
    app.get('/api/public/mi/training/files', ...midRecv, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json({ ...db.listFiles(personId(req)), limits: fileLimits(), open: open(req.mi.person) });
    });
    app.post('/api/public/mi/training/files/upload-url', ...midRecvWrite, uploadLimiter, async (req, res) => {
        if (!filesOn()) return bad(res, 'FILES_OFF', 503);
        const b = req.body || {};
        const purpose = ['lib', 'material', 'cert', 'entrega'].includes(b.purpose) ? b.purpose : 'lib';
        const filename = asText(b.name);
        if (purpose === 'entrega') {
            // una entrega la sube quien RESPONDE de la actividad (sin pedir el servicio); el tipo debe ser el que pide la actividad
            const chk = db.deliverCheck(personId(req), idOf(b.itemId));
            if (chk.error) return fail(res, chk.error);
            const kind = fileKit.EXT_TO_KIND[fileKit.extOf(filename)];
            if (!kind || !fileKit.entregaAccepts(chk.entrega, fileKit.TYPES[kind].folder)) return bad(res, 'ENTREGA_FILE_KIND', 409);
        } else if (!open(req.mi.person) && !(purpose === 'lib' && hasSpace(req.mi.person))) return bad(res, 'TRAIN_OFF', 403); // «lib» (mis archivos) también con el espacio propio de «Mi biblioteca»
        bestEffort(db.purgeStaleFiles(personId(req)));
        const out = db.startUpload(personId(req), { filename, size: b.size, area: b.area });
        if (out.error) return failFile(res, out);
        try {
            const url = await r2.getSizedUploadUrl(out.key, out.mime, out.size);
            res.status(201).json({ id: out.id, url, contentType: out.mime, size: out.size });
        } catch (e) { db.dropPending(personId(req), out.id); bad(res, 'FILES_OFF', 503); }
    });
    // Ya se subió: se revisa el tamaño y el tipo REAL (por sus primeros bytes; los Office, por dentro). Si algo no cuadra, el archivo se borra y se dice por qué.
    app.post('/api/public/mi/training/files/:id/confirm', ...midRecvWrite, async (req, res) => {
        if (!filesOn()) return bad(res, 'FILES_OFF', 503);
        const pidv = personId(req); const id = idOf(req.params.id);
        const f = db.pendingOf(pidv, id);
        if (!f) { const own = db.fileRow(pidv, id); return own && own.status === 'ready' ? res.json({ ok: true, file: db.listFiles(pidv).files.find((x) => x.id === id) || null }) : bad(res, 'NOT_FOUND', 404); }
        const reject = async (code, status) => { const key = db.dropPending(pidv, id); if (key) { try { await r2.deleteObject(key); } catch { /* si no se pudo, queda huérfano y no cuenta: la fila ya no existe */ } } return bad(res, code, status || CODE_STATUS[code] || 400); };
        try {
            const head = await r2.headObject(f.storage_key);
            if (!head) { db.dropPending(pidv, id); return bad(res, 'FILE_MISSING', 409); }
            if (head.size !== f.size) return reject('FILE_SIZE', 409);
            const first = await r2.getRangeBytes(f.storage_key, 'bytes=0-4095');
            let zipKind = '';
            if (fileKit.sniff(first) === 'zip') {
                const tailLen = Math.min(head.size, 65536 + 22);
                const tail = await r2.getRangeBytes(f.storage_key, `bytes=${head.size - tailLen}-${head.size - 1}`);
                const names = await fileKit.zipNames(tail, head.size, (a, z) => r2.getRangeBytes(f.storage_key, `bytes=${a}-${z}`));
                zipKind = fileKit.ooxmlKind(names);
            }
            const d = fileKit.decide(first, f.ext, zipKind);
            if (!d.ok) return reject(d.code, 400);
            const out = db.finishUpload(pidv, id, { size: head.size, ext: d.ext, mime: d.mime, folder: d.folder });
            if (out.error) return fail(res, out.error);
            res.json({ ok: true, file: out.file });
        } catch (e) { bad(res, 'FILES_OFF', 503); }
    });
    app.put('/api/public/mi/training/files/:id', ...midRecvWrite, (req, res) => {
        const out = db.renameFile(personId(req), idOf(req.params.id), req.body);
        if (out.error) return fail(res, out.error);
        res.json({ ok: true, file: out.file });
    });
    app.delete('/api/public/mi/training/files/:id', ...midRecvWrite, (req, res) => {
        const out = db.removeFile(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out.error);
        bestEffort([out.key]);
        res.json({ ok: true, ...db.listFiles(personId(req)) });
    });
    // La liga de LECTURA (5 minutos): solo su dueña, quienes responden de la actividad (material) o quien califica (entrega). Todos los demás: el mismo 404.
    app.get('/api/public/mi/training/files/:id/url', ...midRecv, fileUrlLimiter, async (req, res) => {
        if (!filesOn()) return bad(res, 'FILES_OFF', 503);
        const c = db.canReadFile(personId(req), idOf(req.params.id));
        if (!c) return bad(res, 'NOT_FOUND', 404);
        const f = c.file; const t = fileKit.TYPES[fileKit.EXT_TO_KIND[f.ext]];
        if (!t) return bad(res, 'NOT_FOUND', 404);
        const inline = !!t.inline && req.query.mode !== 'download';
        try {
            const url = await r2.getFileUrl(f.storage_key, { filename: fileKit.downloadName(f.name, f.ext), contentType: t.mime, inline });
            res.set('Cache-Control', 'no-store');
            res.json({ url, inline, name: f.name, ext: f.ext, mime: t.mime, size: f.size, folder: f.folder, as: c.as });
        } catch (e) { bad(res, 'FILES_OFF', 503); }
    });
    // El material de una actividad de MI plan ya armado
    app.put('/api/public/mi/training/plans/:id/items/:iid/material', ...midWrite, (req, res) => {
        const out = db.setMaterial(personId(req), idOf(req.params.id), idOf(req.params.iid), (req.body || {}).files);
        if (out.error) return out.error === 'NOT_FOUND' ? bad(res, out.error, 404) : fail(res, out.error);
        res.json({ ok: true, material: out.material });
    });
    // El material de TODO mi plan (abierto): la lista completa de archivos de mi biblioteca
    app.put('/api/public/mi/training/plans/:id/material', ...midWrite, (req, res) => {
        const out = db.setPlanMaterial(personId(req), idOf(req.params.id), (req.body || {}).files);
        if (out.error) return out.error === 'NOT_FOUND' ? bad(res, out.error, 404) : fail(res, out.error);
        res.json({ ok: true, material: out.material });
    });
    // LIGAR un archivo de mi biblioteca a mis capacitaciones de una vez: las actividades (`items`) y los planes completos (`plans`) donde es material
    app.put('/api/public/mi/training/files/:id/links', ...midWrite, (req, res) => {
        const out = db.setFileLinks(personId(req), idOf(req.params.id), req.body);
        if (out.error) return out.error === 'NOT_FOUND' ? bad(res, out.error, 404) : bad(res, out.error, CODE_STATUS[out.error] || 400, { ...(out.itemId ? { itemId: out.itemId } : {}), ...(out.planId ? { planId: out.planId } : {}) });
        res.json({ ok: true, file: out.file });
    });
    // Certificados de OTRAS instituciones: el archivo (de mi biblioteca) + nombre, institución, fecha y vigencia opcional. Siempre «Sin verificar».
    app.get('/api/public/mi/training/ext-certs', ...midRecv, (req, res) => { res.set('Cache-Control', 'no-store'); res.json({ certs: db.listExt(personId(req)) }); });
    app.post('/api/public/mi/training/ext-certs', ...midRecvWrite, (req, res) => {
        const out = db.addExt(personId(req), req.body);
        if (out.error) return fail(res, out.error);
        res.status(201).json({ ok: true, id: out.id, certs: db.listExt(personId(req)) });
    });
    app.put('/api/public/mi/training/ext-certs/:id', ...midRecvWrite, (req, res) => {
        const out = db.updateExt(personId(req), idOf(req.params.id), req.body);
        if (out.error) return out.error === 'NOT_FOUND' ? bad(res, out.error, 404) : fail(res, out.error);
        res.json({ ok: true, certs: db.listExt(personId(req)) });
    });
    app.delete('/api/public/mi/training/ext-certs/:id', ...midRecvWrite, (req, res) => {
        const out = db.deleteExt(personId(req), idOf(req.params.id));
        if (out.error) return bad(res, out.error, 404);
        res.json({ ok: true, certs: db.listExt(personId(req)) });
    });

    // ---- descargar mis datos (SIN la puerta del servicio: es SU dato) ----
    app.get('/api/public/mi/training/export', ...read, exportLimiter, (req, res) => {
        const en = String(req.query.lang || '').toLowerCase().startsWith('en');
        const all = db.exportAll(personId(req));
        const lines = [en ? 'My Training plans (Umbral)' : 'Mis planes de Capacitación (Umbral)', ''];
        const ST = en ? { pending: 'To do', started: 'In progress', submitted: 'In review', returned: 'To fix', done: 'Approved', failed: 'Not approved' } : { pending: 'Por hacer', started: 'En curso', submitted: 'En revisión', returned: 'Por corregir', done: 'Aprobada', failed: 'No aprobada' };
        const EV = en ? { none: 'No evaluation', test: 'Test', review: 'Review by a person' } : { none: 'Sin evaluación', test: 'Prueba', review: 'Revisión de una persona' };
        lines.push(en ? '— Plans I made —' : '— Planes que armé —');
        if (!all.mine.length) lines.push(en ? '(none)' : '(ninguno)');
        all.mine.forEach((p) => {
            lines.push(`• ${p.name}${p.note ? ` — ${p.note}` : ''}`);
            if ((p.material || []).length) lines.push(`    ${en ? 'Material for the whole plan' : 'Material de todo el plan'}: ${p.material.map((m) => `${m.name}.${m.ext}`).join(', ')}`);
            p.sections.forEach((sec) => {
                lines.push(`    ${en ? 'Section' : 'Sección'} ${sec.num}${sec.title ? `: ${sec.title}` : ''}`);
                sec.items.forEach((i) => {
                    lines.push(`      ${i.num}. ${i.title}${i.due ? ` (${i.due})` : ''}${i.url ? ` ${i.url}` : ''} · ${EV[i.eval] || ''}${i.eval !== 'none' ? ` · ${en ? 'min' : 'mín.'} ${i.passMin}` : ''}`);
                    if ((i.material || []).length) lines.push(`          ${en ? 'Material' : 'Material'}: ${i.material.map((m) => `${m.name}.${m.ext}`).join(', ')}`);
                    (i.questions || []).forEach((q, qi) => lines.push(`          ${qi + 1}) ${q.text} [${q.options.map((o, oi) => `${oi === q.correct ? '*' : ''}${o}`).join(' | ')}]`));
                });
            });
            p.assigns.forEach((a) => lines.push(`    ${a.self ? (en ? 'For me' : 'Para mí') : (a.alias || `••${a.tail}`)}: ${a.status === 'declined' ? (en ? 'Did not accept' : 'No aceptó') : a.status === 'pending' ? (en ? 'Waiting' : 'Esperando') : `${a.done || 0}/${a.total || 0}${a.grade !== null && a.grade !== undefined ? ` · ${en ? 'grade' : 'calificación'} ${a.grade}` : ''}`}`));
        });
        lines.push('', en ? '— Plans I have —' : '— Planes que tengo —');
        if (!all.received.plans.length) lines.push(en ? '(none)' : '(ninguno)');
        all.received.plans.forEach((p) => {
            lines.push(`• ${p.name}${p.from ? ` (${p.from})` : ''} — ${p.done}/${p.total}${p.grade !== null ? ` · ${en ? 'grade' : 'calificación'} ${p.grade}` : ''}`);
            p.sections.forEach((sec) => sec.items.filter((i) => i.mine).forEach((i) => lines.push(`    - ${i.title}: ${ST[i.status] || i.status}${i.grade !== null ? ` · ${i.grade}` : ''}${i.doneAt ? ` ${i.doneAt}` : ''}${i.entregaText ? ` · ${i.entregaText}` : ''}${i.entregaUrl ? ` · ${i.entregaUrl}` : ''}`)));
        });
        lines.push('', en ? '— My certificates —' : '— Mis certificados —');
        if (!all.certs.length) lines.push(en ? '(none)' : '(ninguno)');
        all.certs.forEach((c) => lines.push(`• ${c.folio} · ${c.plan.name} · ${c.section.title || `${en ? 'Section' : 'Sección'} ${c.section.num}`} · ${c.grade === null ? (en ? 'no grade' : 'sin calificación') : c.grade} · ${String(c.issuedAt).slice(0, 10)}${c.trainer ? ` · ${en ? 'signed by' : 'firmado por'} ${c.trainer}` : ''}`));
        lines.push('', en ? '— My library (names only, not the files) —' : '— Mi biblioteca (solo los nombres, no los archivos) —');
        if (!all.files.length) lines.push(en ? '(none)' : '(ninguno)');
        all.files.forEach((f) => lines.push(`• ${f.name}.${f.ext} · ${f.folder} · ${f.area === 'personal' ? (en ? 'Personal' : 'Personal') : (en ? 'Work' : 'Laboral')} · ${Math.max(1, Math.round(f.size / 1024))} KB · ${String(f.createdAt).slice(0, 10)}${(f.usedIn || []).length ? ` · ${en ? 'used in' : 'usado en'}: ${f.usedIn.map((u) => (u.num ? `${u.plan} (${en ? 'activity' : 'actividad'} ${u.num})` : `${u.plan} (${en ? 'whole plan' : 'todo el plan'})`)).join('; ')}` : ''}`));
        lines.push('', en ? '— From my business (links with my employee account) —' : '— De mi negocio (ligas con mi cuenta de empleado) —');
        const bl = biz ? biz.exportOf(personId(req)) : [];
        if (!bl.length) lines.push(en ? '(none)' : '(ninguna)');
        bl.forEach((b) => lines.push(`• ${b.business} · ${en ? 'linked' : 'ligada'} ${String(b.linkedAt).slice(0, 10)}`));
        lines.push('', en ? '— Certificates from other institutions (unverified) —' : '— Certificados de otras instituciones (sin verificar) —');
        if (!all.extCerts.length) lines.push(en ? '(none)' : '(ninguno)');
        all.extCerts.forEach((c) => lines.push(`• ${c.name} · ${c.institution} · ${c.issuedOn}${c.validUntil ? ` → ${c.validUntil}` : ''}`));
        lines.push(en ? `My saved signature: ${all.hasSignature ? 'yes (see “My signature” in the app)' : 'no'}` : `Mi firma guardada: ${all.hasSignature ? 'sí (se ve en «Mi firma», dentro de la app)' : 'no'}`);
        res.set({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${en ? 'my-training' : 'mi-capacitacion'}.txt"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        res.send(`﻿${lines.join('\r\n')}\r\n`);
    });
    // ---- borrar TODO lo mío de Capacitación (pide el PIN; se permite siempre con sesión) ----
    app.delete('/api/public/mi/training/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        const out = db.eraseAll(person.id);
        const links = biz ? biz.eraseOf(person.id) : 0; // las ligas con sus cuentas de empleado (el negocio solo deja de ver que estaba ligada)
        bestEffort(out.keys);
        res.json({ ok: true, plans: out.plans, received: out.received, certs: out.certs, files: out.files, links });
    });

    // Los avisos de la campana: las invitaciones que esperan (sin la puerta del servicio: quien recibe no tiene que contratar nada) y, si el servicio está abierto, lo que pasó con los planes que armó
    const noticesFor = (person) => db.noticesOf(person.id).filter((n) => n.kind === 'invite' || n.kind === 'graded' || n.kind === 'returned' || n.kind === 'sign' || open(person));

    // «De mi negocio» (pieza 4): ligar con el código y ver lo que mi negocio me asignó
    if (biz) require('./endTrainBizRoutes')(app, { biz, rateLimit, read, writeLimiter, bad, idOf, personId });
    // CHECADOR (Daniel, 2026-12-22): checar desde Umbral con la misma liga «De mi negocio»; la lógica es la del negocio (endChecadorRoutes.js, por checadorBridge.js)
    if (biz) require('./endChecadorPersonRoutes')(app, { biz, rateLimit, read, writeLimiter, bad, idOf, personId, face: deps.face });

    return { meSummary, noticesFor };
};
