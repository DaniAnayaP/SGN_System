'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 1: las rutas de la persona (/api/public/mi/inv/*). endPersonsRoutes.js las registra con UNA llamada y le pasa su sesión de persona (Bearer, sin cookies).
//
//   Reglas que se cumplen aquí, en el servidor:
//   · Los datos son de la PERSONA: toda ruta exige su sesión y filtra por SU id (endInvoicesDb.js). Ninguna ruta de un negocio, de administración o de SaaS lee estas tablas.
//   · Interruptor GLOBAL apagado (por omisión) => TODAS estas rutas contestan 403 INV_OFF y /me dice invoices.visible = false (la app ni muestra el servicio). Las ÚNICAS que siguen sirviendo con el interruptor apagado son
//     las de SU dato: descargar («Descargar mis facturas y gastos», CSV y ZIP) y borrar («Borrar mis datos de Facturas»).
//   · SGN no emite facturas, no las valida ante el SAT y no da asesoría fiscal: «Facturada» solo sale de subir un XML que COINCIDA con lo capturado (RFC, código postal, régimen, total, tipo, moneda y timbre). Si no coincide, el gasto
//     pasa a «Con problema» con las razones exactas y NO se archiva nada.
//   · El XML se lee con el lector estricto de endInvoices.js (sin DTD, sin entidades, sin red, con topes). Los archivos se descargan siempre como adjunto, con nosniff y sin caché.
//   · Los errores salen como códigos; la página los escribe en su idioma.
// ---------------------------------------------------------------------------
const express = require('express');
const iv = require('./endInvoices');
const csr = require('./endConstanciaReader'); // constancia de situación fiscal (2026-12-21): lectura local de su PDF o foto; el registro (versiones y archivo, CIFRADOS) vive en endInvoicesCsfDb.js (2026-12-22)

module.exports = function registerEndInvoicesRoutes(app, deps) {
    const { rateLimit, endPersons: persons, endInvoices: inv, access, ecApi, getClientById, withPerson, secure, pageLimiter, authLimiter, verifyPassword } = deps;
    const logAct = deps.logAct || (() => false); // Actividad: anota «agregaste o cambiaste una razón social» (sin su nombre ni sus datos)
    const limiter = (windowMs, max) => rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' }, keyGenerator: (req) => `p${req.mi.person.id}` });
    const writeLimiter = limiter(60 * 1000, 90);                    // cada captura, edición o borrado (la cola sin internet manda de a una)
    const uploadLimiter = limiter(10 * 60 * 1000, 30);              // subir una factura (XML y PDF)
    const exportLimiter = limiter(60 * 60 * 1000, 10);              // descargas
    const bad = (res, code, status = 400, extra = {}) => res.status(status).json({ code, ...extra });
    const idOf = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : 0);
    const personId = (req) => req.mi.person.id;
    const asText = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const todayFor = (req) => inv.todayOf(personId(req));
    const CONFLICTS = new Set(['RFC_TAKEN', 'TOO_MANY_ENTITIES', 'TOO_MANY_TOTAL', 'TOO_MANY_MONTH', 'HAS_EXPENSES', 'DUPLICATE', 'ENTITY_LOCKED', 'LOCKED_INVOICED', 'STATE', 'ALREADY_INVOICED', 'NOT_INVOICED', 'STORAGE_FULL', 'ENTITY_ARCHIVED', 'RULE_EXISTS', 'TOO_MANY_RULES', 'CS_EXPIRED', 'CS_MISMATCH', 'CS_RFC_MISMATCH', 'SELF_EXISTS', 'HAS_PROJECTS', 'PROJECT_CLOSED', 'INCOMPLETE']);
    const CS_STATUS = { CS_FORMAT: 415, CS_SIZE: 413, CS_UNREADABLE: 422, CS_NOT_CONSTANCIA: 422, CS_BUSY: 503, CS_UNAVAILABLE: 503 };
    const fail = (res, out) => bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : CONFLICTS.has(out.error) ? 409 : 400, out.existing ? { existing: { id: out.existing.id, merchant: out.existing.merchant, folio: out.existing.folio, purchasedOn: out.existing.purchasedOn } } : out.currentId ? { currentId: out.currentId } : {});

    // CIFRADO (fieldCrypto.js): sin la llave INVOICES_ENC_KEY buena nada de Facturas se lee ni se escribe (falla cerrado: 503). Solo «Borrar mis datos» sigue sirviendo, porque borrar no necesita abrir nada.
    const keyCode = () => (inv.cryptoState() === 'bad' ? 'INV_KEY_BAD' : 'INV_KEY_MISSING');
    const keyGate = (req, res, next) => (inv.cryptoReady() ? next() : bad(res, keyCode(), 503));
    // Puerta de cada ruta: interruptor global apagado => 403 INV_OFF; sin llave de cifrado => 503
    // UMBRAL (2026-12-15): lo abre la prueba o el contrato de la persona (no el interruptor global); sin llave de cifrado sigue fallando con su mensaje (503), no se esconde.
    const open = (personIdValue) => (access ? access.can(personIdValue, 'invoices') : inv.isEnabled());
    const gate = (req, res, next) => (open(req.mi.person.id) ? keyGate(req, res, next) : bad(res, 'INV_OFF', 403));
    const read = [pageLimiter, secure, withPerson];
    const mid = [...read, gate];
    const midWrite = [...read, writeLimiter, gate];

    // Lo que /me le cuenta a la página: solo si debe mostrar el servicio y si hay datos guardados (con datos, «Yo» enseña «Mis datos de Facturas» aunque el servicio esté apagado)
    // pieza 2: además, cuántos avisos sin ver tiene (el número de la ficha; 0 en horas tranquilas). Solo se calcula con el servicio abierto y con datos guardados.
    const meSummary = (person) => { const n = inv.dataCounts(person.id); const on = open(person.id); return { visible: on, keyReady: inv.cryptoReady(), hasData: n.total > 0, dataCount: n.total, alerts: on && inv.cryptoReady() && n.total > 0 ? inv.alertBadge(person.id) : 0 }; };

    const entityBody = (e, ruleCounts, csfCounts, projCounts) => ({ id: e.id, rfc: e.rfc, kind: e.kind, name: e.name, zip: e.zip, regime: e.regime, cfdiUse: e.cfdiUse, alias: e.alias, email: e.email, archived: e.archived, expenseCount: e.expenseCount, ruleCount: (ruleCounts && ruleCounts[e.id]) || 0, createdAt: e.createdAt, certSource: e.certSource || '', certReadAt: e.certReadAt || '', certIssuedOn: e.certIssuedOn || '', csfCount: (csfCounts && csfCounts[e.id]) || 0, isSelf: !!e.isSelf, scope: e.scope || '', workRel: e.workRel || '', projectCount: (projCounts && projCounts[e.id]) || 0 });
    // lo que se cuenta de una versión guardada recién (sin datos): si ya la tenía, qué versión es y si hubo que quitar archivos viejos por espacio
    const csfBody = (c) => ({ already: !!c.already, version: c.version, filesTrimmed: c.filesTrimmed || 0 });
    const expenseBody = (e, today) => {
        const noLimit = iv.isNoLimit(e.deadlineOn); const open = e.status === 'to_request' || e.status === 'requested';
        return {
            id: e.id, uid: e.uid, entityId: e.entityId, merchant: e.merchant, folio: e.folio, amountCents: e.amountCents, category: e.category, payMethod: e.payMethod, purchasedOn: e.purchasedOn, deadlineOn: noLimit ? '' : e.deadlineOn, noLimit,
            status: e.status, state: iv.effectiveStatus(e.status, e.deadlineOn, today), daysLeft: open && !noLimit ? iv.daysLeft(e.deadlineOn, today) : null,
            problems: e.problems, note: e.note, uuid: e.uuid, issuerName: e.cfdi ? e.cfdi.issuerName : '', hasXml: e.hasXml, hasPdf: e.hasPdf, requestedAt: e.requestedAt, invoicedAt: e.invoicedAt, createdAt: e.createdAt,
            viatic: e.viatic, cardLast4: e.cardLast4, ruleVia: e.ruleVia,
            scope: e.scope || 'personal', projectId: e.projectId || null, projectName: e.projectName || '', tripId: e.tripId || null, tripName: e.tripName || '', payKind: e.payKind || 'own', reimbStatus: e.reimbStatus || '', reimbCents: e.reimbCents || 0, reimbOn: e.reimbOn || '',
            incomplete: !!e.incomplete, autoFields: e.autoFields || [], // gasto rápido: la marca «Por completar» y qué datos se pusieron solos
            docs: { ticketBuy: !!e.hasTicketBuy, ticketPay: !!e.hasTicketPay, pdf: !!e.hasPdf, xml: !!e.hasXml, photos: e.photos || 0 }, // cuántos documentos tiene (sin traer ningún archivo)
        };
    };
    const limitsBody = (personIdValue) => {
        const lim = inv.getLimits();
        return {
            maxEntities: lim.maxEntities, maxPerMonth: lim.maxPerMonth, maxRules: lim.maxRules, cardAlias: iv.CARD_ALIAS_MAX, entities: inv.countActiveEntities(personIdValue), storageUsed: inv.storageUsed(personIdValue), storageMax: iv.STORAGE_MAX_BYTES, xmlBytes: iv.XML_MAX_BYTES, pdfBytes: iv.PDF_MAX_BYTES,
            name: iv.NAME_MAX, alias: iv.ALIAS_MAX, email: iv.EMAIL_MAX, merchant: iv.MERCHANT_MAX, folio: iv.FOLIO_MAX, note: iv.NOTE_MAX, expensesTotal: iv.MAX_EXPENSES_TOTAL,
            csfVersions: inv.csfLimits.versions, csfFilesBytes: inv.csfLimits.filesBytes, projects: iv.MAX_PROJECTS, tripsPerProject: iv.MAX_TRIPS_PER_PROJECT, projectName: 80,
            docPhotos: iv.DOC_PHOTO_MAX, docImgBytes: iv.DOC_IMG_MAX_BYTES, docNotice: inv.docsNotice(personIdValue), docUsed: (() => { const u = inv.docUsage(personIdValue).by; return u.photo.count + u.ticket.count > 0; })(),
        };
    };

    // ---- estado, catálogos y zona horaria ----
    app.get('/api/public/mi/inv/status', ...mid, (req, res) => {
        const id = personId(req);
        res.json({
            enabled: true, tz: inv.getTz(id), today: todayFor(req), limits: limitsBody(id), portal: { on: inv.portalGlobalOn() }, // pieza 7: si las guías de portales están abiertas (la página enseña la tarjeta cerrada o abierta)
            catalogs: { regimesPerson: iv.REGIMES_PERSON, regimesCompany: iv.REGIMES_COMPANY, uses: iv.USES, defaultUse: iv.DEFAULT_USE, categories: iv.CATEGORIES, payMethods: iv.PAY_METHODS },
        });
    });
    // El aparato dice en qué zona está la persona (para saber qué día es «hoy»): el servidor revisa que sea una zona real
    app.put('/api/public/mi/inv/settings', ...midWrite, (req, res) => {
        const tz = iv.readTz((req.body || {}).tz);
        if (!tz) return bad(res, 'TZ');
        inv.setTz(personId(req), tz);
        res.json({ tz, today: todayFor(req) });
    });

    // ---- razones sociales ----
    app.get('/api/public/mi/inv/entities', ...mid, (req, res) => { const counts = inv.ruleCountByEntity(personId(req)); const csfCounts = inv.csfCounts(personId(req)); const projCounts = inv.projCountByEntity(personId(req)); res.json({ entities: inv.listEntities(personId(req), { archived: true }).map((e) => entityBody(e, counts, csfCounts, projCounts)), maxEntities: inv.getLimits().maxEntities, active: inv.countActiveEntities(personId(req)), defaultEntityId: inv.activeDefault(personId(req)) }); });
    // ---- constancia de situación fiscal (2026-12-21) ----
    // Leer NO crea ninguna razón social: devuelve los datos y un readId (los datos, en memoria, de esa persona, 15 minutos; el archivo espera CIFRADO en disco con la misma caducidad). Guardar la razón social lo manda de vuelta,
    // el servidor revisa que lo guardado coincida con lo leído del PDF y, en la misma transacción, guarda la VERSIÓN de la constancia (todos sus datos y el archivo, cifrados). El texto leído nunca se guarda ni se anota;
    // todo se lee aquí mismo (nunca en un servicio externo).
    const csIpLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT' } });
    const csPersonLimiter = limiter(60 * 60 * 1000, 10);
    const CS_MAX_ACTIVE = 4; let csActive = 0; // cuántas lecturas a la vez (cada archivo ocupa hasta 7 MB en memoria)
    const csGuard = (req, res, next) => {
        if (csActive >= CS_MAX_ACTIVE) return bad(res, 'CS_BUSY', 503, { retryAfter: 20 });
        csActive += 1; let freed = false;
        const free = () => { if (!freed) { freed = true; csActive -= 1; } };
        res.on('close', free); res.on('finish', free);
        return next();
    };
    const csRaw = express.raw({ type: () => true, limit: csr.limits.BODY_MAX_BYTES });
    const csBody = (req, res, next) => csRaw(req, res, (err) => {
        if (err) return bad(res, err.type === 'entity.too.large' ? 'CS_SIZE' : 'CS_FORMAT', err.type === 'entity.too.large' ? 413 : 415);
        return next();
    });
    app.post('/api/public/mi/inv/entities/read-constancia', ...mid, csIpLimiter, csPersonLimiter, csGuard, csBody, async (req, res) => {
        const pid = personId(req);
        let target = null;
        if (req.query.entity !== undefined) { target = inv.getEntity(pid, idOf(req.query.entity)); if (!target) return bad(res, 'NOT_FOUND', 404); }
        const buf = Buffer.isBuffer(req.body) ? req.body : null;
        if (!buf || !buf.length) return bad(res, 'CS_FORMAT', 415);
        let out;
        try { out = await csr.read(buf); } catch { out = { ok: false, code: 'CS_UNREADABLE' }; }
        if (!out.ok) return bad(res, out.code, CS_STATUS[out.code] || 422, out.scanned ? { scanned: true } : {});
        const d = out.data;
        // «Actualizar con mi constancia»: tiene que ser la MISMA razón social (mismo RFC). Si lo leído no coincide, no se guarda nada y se dice
        if (target && d.rfc.value && d.rfc.value !== target.rfc) return bad(res, 'CS_RFC_MISMATCH', 409);
        const readId = csr.put(pid, d);
        // el archivo espera su guardado en disco, CIFRADO (no en la memoria del proceso); si no se puede guardar, la lectura no sirve (se avisa, no se pierde en silencio)
        try { inv.csfPutPending(pid, readId, buf, out.kind); } catch { csr.drop(readId); return bad(res, 'CS_UNAVAILABLE', 503); }
        res.json({ readId, expiresInMin: Math.round(csr.limits.READ_TTL_MS / 60000), ...d, csf: target ? inv.csfCompare(pid, target.id, d) : null });
    });
    // Lo que se guarda de una constancia leída: solo de dónde salió, cuándo se leyó y su fecha de emisión. Si el origen fue un PDF, lo que se guarda tiene que ser igual a lo que se leyó (en lo que se leyó con certeza).
    function useConstancia(req, fields, entity) {
        const pid = personId(req);
        const read = csr.get(pid, (req.body || {}).constanciaId);
        if (!read) return { error: 'CS_EXPIRED' };
        if (entity && read.rfc.value && read.rfc.value !== entity.rfc) return { error: 'CS_RFC_MISMATCH' };
        if (read.source === 'pdf') {
            const same = (st, a, b) => st.state !== 'ok' || a === b;
            if (fields.rfc !== undefined && !same(read.rfc, read.rfc.value, fields.rfc)) return { error: 'CS_MISMATCH' };
            if (fields.name !== undefined && !same(read.name, read.name.value, fields.name)) return { error: 'CS_MISMATCH' };
            if (fields.zip !== undefined && !same(read.zip, read.zip.value, fields.zip)) return { error: 'CS_MISMATCH' };
            const okRegimes = read.regimes.filter((r) => r.known && r.supported).map((r) => r.code);
            if (fields.regime !== undefined && okRegimes.length && !okRegimes.includes(fields.regime)) return { error: 'CS_MISMATCH' };
        }
        return { read, cert: { source: read.source, readAt: new Date().toISOString(), issuedOn: read.issuedOn || '' } };
    }
    app.post('/api/public/mi/inv/entities', ...midWrite, (req, res) => {
        const parsed = iv.readEntity(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const kindOf = iv.readEntityScope(req.body); // el tipo del RFC: Mi negocio · Empresa donde trabajo (Nómina o Consultoría) · Otro
        if (kindOf.code) return bad(res, kindOf.code);
        Object.assign(parsed.fields, kindOf.fields);
        let used = null;
        if ((req.body || {}).constanciaId !== undefined) {
            used = useConstancia(req, parsed.fields, null);
            if (used.error) return fail(res, used);
            parsed.fields.cert = used.cert;
        }
        const made = used ? inv.createEntityWithConstancia(personId(req), parsed.fields, used.read, String(req.body.constanciaId)) : inv.createEntity(personId(req), parsed.fields);
        if (made.error) return fail(res, made);
        if (used) csr.drop(String(req.body.constanciaId));
        logAct(personId(req), 'profile_entity', { op: 'new' });
        res.status(201).json({ entity: entityBody(made.entity), ...(made.csf ? { csf: csfBody(made.csf) } : {}) });
    });
    app.put('/api/public/mi/inv/entities/:id', ...midWrite, (req, res) => {
        const existing = inv.getEntity(personId(req), idOf(req.params.id));
        if (!existing) return bad(res, 'NOT_FOUND', 404);
        const body = req.body && typeof req.body === 'object' ? { ...req.body } : {};
        let used = null;
        if (body.constanciaId !== undefined) {
            // con la constancia, lo que no venga en el cuerpo se toma de lo leído (el régimen solo si el actual sigue entre los de la constancia)
            const peek = csr.get(personId(req), body.constanciaId);
            if (!peek) return fail(res, { error: 'CS_EXPIRED' });
            if (peek.rfc.value && peek.rfc.value !== existing.rfc) return fail(res, { error: 'CS_RFC_MISMATCH' }); // es de otra razón social: no se mezcla
            if (body.name === undefined && peek.name.value) body.name = peek.name.value;
            if (body.zip === undefined && peek.zip.value) body.zip = peek.zip.value;
            if (body.regime === undefined) { const codes = peek.regimes.filter((r) => r.known && r.supported).map((r) => r.code); const pick = codes.includes(existing.regime) ? existing.regime : (peek.regime.value || ''); if (pick) body.regime = pick; }
        }
        const parsed = iv.readEntity(body, { partial: true, existing });
        if (parsed.code) return bad(res, parsed.code);
        const kindOf = iv.readEntityScope(body);
        if (kindOf.code) return bad(res, kindOf.code);
        Object.assign(parsed.fields, kindOf.fields);
        if (body.constanciaId !== undefined) {
            used = useConstancia(req, parsed.fields, existing);
            if (used.error) return fail(res, used);
            parsed.fields.cert = used.cert;
        }
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = used ? inv.updateEntityWithConstancia(personId(req), existing.id, parsed.fields, used.read, String(body.constanciaId)) : inv.updateEntity(personId(req), existing.id, parsed.fields);
        if (out.error) return fail(res, out);
        if (used) csr.drop(String(body.constanciaId));
        logAct(personId(req), 'profile_entity', { op: 'edit' });
        res.json({ entity: entityBody(out.entity), ...(out.csf ? { csf: csfBody(out.csf) } : {}) });
    });
    app.post('/api/public/mi/inv/entities/:id/archive', ...midWrite, (req, res) => {
        const archived = (req.body || {}).archived;
        if (typeof archived !== 'boolean') return bad(res, 'ARCHIVED');
        const out = inv.setEntityArchived(personId(req), idOf(req.params.id), archived);
        if (out.error) return fail(res, out);
        res.json({ entity: entityBody(out.entity), rulesRemoved: out.rulesRemoved || 0, wasDefault: !!out.wasDefault }); // pieza 2: al archivar se quitan sus reglas (y la predeterminada); aquí se dice cuántas
    });
    app.delete('/api/public/mi/inv/entities/:id', ...midWrite, (req, res) => {
        const out = inv.deleteEntity(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });

    // ---- el REGISTRO de la constancia de situación fiscal (2026-12-22): historial de versiones de UNA razón social de la persona ----
    // Todas filtran por SU id y por la razón social: la de otra persona (o una que no existe) contesta 404, sin distinguir. Los datos y el archivo salen descifrados solo aquí, para su dueña.
    const csfFileLimiter = limiter(60 * 60 * 1000, 30);
    const noStore = (res) => res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    const ownEntity = (req, res) => { const e = inv.getEntity(personId(req), idOf(req.params.id)); if (!e) { bad(res, 'NOT_FOUND', 404); return null; } return e; };
    app.get('/api/public/mi/inv/entities/:id/csf', ...mid, (req, res) => {
        const e = ownEntity(req, res); if (!e) return;
        noStore(res);
        res.json({ entityId: e.id, versions: inv.csfList(personId(req), e.id), limits: { versions: inv.csfLimits.versions, filesBytes: inv.csfLimits.filesBytes }, filesUsed: inv.csfFilesUsed(personId(req)) });
    });
    app.get('/api/public/mi/inv/entities/:id/csf/:vid', ...mid, (req, res) => {
        const e = ownEntity(req, res); if (!e) return;
        const v = inv.csfGet(personId(req), e.id, idOf(req.params.vid));
        if (!v) return bad(res, 'NOT_FOUND', 404);
        noStore(res);
        res.json({ version: v.version, data: v.data });
    });
    app.get('/api/public/mi/inv/entities/:id/csf/:vid/file', ...mid, csfFileLimiter, (req, res) => {
        const e = ownEntity(req, res); if (!e) return;
        const vid = idOf(req.params.vid);
        const f = inv.csfFile(personId(req), e.id, vid);
        if (!f) return bad(res, 'NOT_FOUND', 404);
        res.set({
            'Content-Type': f.type, 'Content-Disposition': `attachment; filename="constancia-${vid}.${f.ext}"`,
            'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; sandbox",
        });
        res.send(f.data);
    });
    app.delete('/api/public/mi/inv/entities/:id/csf/:vid', ...midWrite, (req, res) => {
        const e = ownEntity(req, res); if (!e) return;
        if (!inv.csfDelete(personId(req), e.id, idOf(req.params.vid))) return bad(res, 'NOT_FOUND', 404);
        res.json({ ok: true, versions: inv.csfList(personId(req), e.id) });
    });

    // ---- gastos ----
    app.get('/api/public/mi/inv/summary', ...mid, (req, res) => {
        const today = todayFor(req); const s = inv.summary(personId(req), today, { scope: asText(req.query.scope), entityId: idOf(req.query.entity) });
        res.json({ today, counts: s.counts, toAsk: s.toAsk, toAskLate: s.toAskLate, toAskNext: s.toAskNext, pendingCents: s.pendingCents, invoicedCents: s.invoicedCents, incomplete: s.incomplete || 0, total: s.total, soon: s.soon.map((e) => expenseBody(e, today)) });
    });
    app.get('/api/public/mi/inv/expenses', ...mid, (req, res) => {
        const today = todayFor(req);
        const filter = iv.FILTERS.includes(req.query.filter) ? req.query.filter : 'all';
        const sort = iv.SORTS.includes(req.query.sort) ? req.query.sort : 'recent'; // «por vencer» (sort=due) o «más recientes»
        const out = inv.listExpenses(personId(req), { filter, month: asText(req.query.month), entityId: idOf(req.query.entity), limit: req.query.limit, offset: req.query.offset, today, sort,
            scope: asText(req.query.scope), projectId: idOf(req.query.project), tripId: idOf(req.query.trip), noTrip: req.query.trip === 'none', reimb: asText(req.query.reimb) }); // por ámbito, proyecto, viaje («none» = sin viaje) y reembolso
        res.json({ filter, sort, expenses: out.expenses.map((e) => expenseBody(e, today)), total: out.total, limit: out.limit, offset: out.offset });
    });
    app.get('/api/public/mi/inv/expenses/:id', ...mid, (req, res) => {
        const e = inv.getExpense(personId(req), idOf(req.params.id));
        if (!e) return bad(res, 'NOT_FOUND', 404);
        res.json({ expense: expenseBody(e, todayFor(req)), events: inv.listEvents(personId(req), e.id) });
    });
    app.post('/api/public/mi/inv/expenses', ...midWrite, (req, res) => {
        let body = req.body;
        // pieza 2: sin razón social en el cuerpo, la eligen las reglas (viático > tarjeta > categoría > predeterminada); si ninguna aplica, el mismo error de siempre (ENTITY: elige una razón social)
        if (body && typeof body === 'object' && (body.entityId === undefined || body.entityId === null)) {
            const card = iv.readCardLast4(body.cardLast4);
            if (card.code) return bad(res, card.code);
            const pick = inv.pickEntityFor(personId(req), { viatic: body.viatic === true || body.payKind === 'viatic', cardLast4: iv.cardOf(body.payMethod, card.value), category: typeof body.category === 'string' ? body.category : '', projectId: Number.isInteger(body.projectId) && body.projectId > 0 ? body.projectId : 0 });
            if (!pick) return bad(res, 'ENTITY');
            body = { ...body, entityId: pick.entityId };
        }
        const parsed = iv.readExpense(body, { today: todayFor(req) });
        if (parsed.code) return bad(res, parsed.code);
        const made = inv.createExpense(personId(req), parsed.fields);
        if (made.error) return fail(res, made);
        res.status(made.already ? 200 : 201).json({ expense: expenseBody(made.expense, todayFor(req)), already: !!made.already });
    });
    // GASTO RÁPIDO (2026-12-22): solo el total y el lugar; lo demás se pone solo y el gasto queda «Por completar». Mismo id de captura = no se duplica (cola sin internet).
    app.post('/api/public/mi/inv/expenses/quick', ...midWrite, (req, res) => {
        const today = todayFor(req);
        const parsed = iv.readQuick(req.body, { today });
        if (parsed.code) return bad(res, parsed.code);
        const made = inv.createQuickExpense(personId(req), { ...parsed.fields, purchasedOn: parsed.fields.purchasedOn || today });
        if (made.error) return fail(res, made);
        res.status(made.already ? 200 : 201).json({ expense: expenseBody(made.expense, today), already: !!made.already });
    });
    // los últimos lugares donde compró: son los botones del gasto rápido
    app.get('/api/public/mi/inv/quick/places', ...mid, (req, res) => { res.json({ places: inv.recentPlaces(personId(req), 6) }); });
    app.put('/api/public/mi/inv/expenses/:id', ...midWrite, (req, res) => {
        const parsed = iv.readExpense(req.body, { partial: true, today: todayFor(req) });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = inv.updateExpense(personId(req), idOf(req.params.id), parsed.fields);
        if (out.error) return fail(res, out);
        res.json({ expense: expenseBody(out.expense, todayFor(req)) });
    });
    // Borrar un gasto se permite siempre que el servicio esté abierto (es SU dato)
    app.delete('/api/public/mi/inv/expenses/:id', ...midWrite, (req, res) => {
        const out = inv.deleteExpense(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });
    // Los cambios de estado a mano: «Ya la pedí», «Deshacer», «No hay factura», «Reabrir». «Facturada» solo sale de subir el XML.
    app.post('/api/public/mi/inv/expenses/:id/status', ...midWrite, (req, res) => {
        const action = (req.body || {}).action;
        if (typeof action !== 'string' || !iv.ACTIONS.includes(action)) return bad(res, 'ACTION');
        const out = inv.act(personId(req), idOf(req.params.id), action);
        if (out.error) return fail(res, out);
        res.json({ expense: expenseBody(out.expense, todayFor(req)) });
    });

    // ---- la factura: subir el XML (y el PDF si hay), revisarlo contra lo capturado, descargarlo o quitarlo ----
    app.put('/api/public/mi/inv/expenses/:id/invoice', ...read, uploadLimiter, gate, (req, res) => {
        const id = personId(req); const body = req.body || {};
        const cur = inv.getExpense(id, idOf(req.params.id));
        if (!cur) return bad(res, 'NOT_FOUND', 404);
        if (cur.status === 'invoiced') return bad(res, 'ALREADY_INVOICED', 409);
        if (cur.incomplete) return bad(res, 'INCOMPLETE', 409); // gasto rápido: primero se completa (el RFC y el total se comparan con la factura)
        if (typeof body.xml === 'string' && body.xml.length > iv.XML_MAX_BYTES) return bad(res, 'XML_TOO_BIG');
        const xml = iv.xmlFromText(body.xml);
        if (!xml) return bad(res, 'XML_BAD');
        let pdf = null;
        if (body.pdf !== undefined && body.pdf !== null && body.pdf !== '') {
            const readPdf = iv.readPdf(body.pdf);
            if (readPdf.code) return bad(res, readPdf.code);
            pdf = readPdf.buf;
        }
        const parsed = iv.readCfdi(xml);
        if (parsed.code) return bad(res, parsed.code);
        const entity = inv.getEntity(id, cur.entityId);
        const problems = entity ? iv.checkCfdi(parsed.cfdi, entity, cur) : ['RECEIVER_RFC'];
        const out = inv.attachInvoice(id, cur.id, { xml, pdf, cfdi: parsed.cfdi, problems });
        if (out.error) return fail(res, out);
        const today = todayFor(req);
        if (!out.ok) return res.status(422).json({ code: 'INVOICE_PROBLEM', problems: out.problems, expense: expenseBody(out.expense, today) });
        res.json({ expense: expenseBody(out.expense, today) });
    });
    app.put('/api/public/mi/inv/expenses/:id/pdf', ...read, uploadLimiter, gate, (req, res) => {
        const readPdf = iv.readPdf((req.body || {}).pdf);
        if (readPdf.code) return bad(res, readPdf.code);
        const out = inv.setPdf(personId(req), idOf(req.params.id), readPdf.buf);
        if (out.error) return fail(res, out);
        res.json({ expense: expenseBody(out.expense, todayFor(req)) });
    });
    app.delete('/api/public/mi/inv/expenses/:id/pdf', ...midWrite, (req, res) => {
        const out = inv.removePdf(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ expense: expenseBody(out.expense, todayFor(req)) });
    });
    app.delete('/api/public/mi/inv/expenses/:id/invoice', ...midWrite, (req, res) => {
        const out = inv.removeInvoice(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ expense: expenseBody(out.expense, todayFor(req)) });
    });
    // Un archivo guardado: SIEMPRE como adjunto, sin que el navegador lo interprete ni lo guarde en caché
    app.get('/api/public/mi/inv/expenses/:id/files/:kind', ...mid, (req, res) => {
        const kind = req.params.kind === 'xml' ? 'xml' : req.params.kind === 'pdf' ? 'pdf' : '';
        if (!kind) return bad(res, 'NOT_FOUND', 404);
        const e = inv.getExpense(personId(req), idOf(req.params.id));
        const file = e ? inv.getFile(personId(req), e.id, kind) : null;
        if (!file) return bad(res, 'NO_FILE', 404);
        res.set({
            'Content-Type': kind === 'xml' ? 'application/xml; charset=utf-8' : 'application/pdf', 'Content-Disposition': `attachment; filename="factura-${e.id}.${kind}"`,
            'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; sandbox",
        });
        res.send(file.data);
    });

    // SIN la puerta del servicio: es SU dato, así que se puede descargar SIEMPRE que haya sesión, aunque el interruptor global esté apagado.
    const entitiesMap = (id) => Object.fromEntries(inv.listEntities(id, { archived: true }).map((e) => [e.id, e]));
    const langOf = (req) => (String(req.query.lang || '').toLowerCase().startsWith('en') ? 'en' : 'es');
    // ---- documentos de cada gasto (2026-12-22; endInvoicesDocsRoutes.js): tickets, fotos, PDF y XML por gasto, el medidor de espacio y el .zip con una carpeta por gasto ----
    const docsR = require('./endInvoicesDocsRoutes')(app, { iv, inv, read, gate, keyGate, mid, midWrite, limiter, bad, idOf, personId, todayFor, expenseBody, langOf });
    // ---- descargar mis facturas y gastos (CSV para Excel y ZIP con los archivos) ----
    app.get('/api/public/mi/inv/export', ...read, keyGate, exportLimiter, (req, res) => {
        const id = personId(req); const lang = langOf(req);
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${lang === 'en' ? 'my-expenses-and-invoices' : 'mis-gastos-y-facturas'}.csv"`, 'X-Content-Type-Options': 'nosniff' });
        res.send(iv.buildCsv(inv.allExpenses(id), entitiesMap(id), lang, todayFor(req)));
    });
    app.get('/api/public/mi/inv/export.zip', ...read, keyGate, exportLimiter, (req, res) => {
        const id = personId(req); const lang = langOf(req); const expenses = inv.allExpenses(id);
        const files = [{ name: lang === 'en' ? 'my-expenses-and-invoices.csv' : 'mis-gastos-y-facturas.csv', data: Buffer.from(iv.buildCsv(expenses, entitiesMap(id), lang, todayFor(req)), 'utf8') }];
        if (inv.bizCount(id)) files.push({ name: lang === 'en' ? 'my-merchants.csv' : 'mis-negocios.csv', data: Buffer.from(inv.bizCsv(id, lang), 'utf8') }); // Negocios guardados a mano
        if (inv.projProjects(id)) { files.push({ name: lang === 'en' ? 'my-projects.csv' : 'mis-proyectos.csv', data: Buffer.from(inv.projCsv(id, lang), 'utf8') }); files.push({ name: lang === 'en' ? 'my-trips.csv' : 'mis-viajes.csv', data: Buffer.from(inv.tripsCsv(id, lang), 'utf8') }); } // proyectos y viajes
        // el registro de sus constancias: los datos de cada versión (JSON) y su archivo; los nombres llevan solo números y la fecha de emisión, nunca un dato personal
        for (const v of inv.csfExport(id)) {
            const base = `${lang === 'en' ? 'tax-certificates' : 'constancias'}/${lang === 'en' ? 'tax-profile' : 'razon'}-${v.entityId}/${v.issuedOn || (lang === 'en' ? 'no-date' : 'sin-fecha')}_v${v.id}`;
            files.push({ name: `${base}.json`, data: Buffer.from(JSON.stringify({ issuedOn: v.issuedOn, readAt: v.readAt, source: v.source, changes: v.changes, data: v.data }, null, 2), 'utf8') });
            if (v.file) files.push({ name: `${base}.${v.file.ext}`, data: v.file.data });
        }
        // los documentos de cada gasto van en SU carpeta («gastos/2026-12-11_0842/…») y se arman de a un archivo (docsR.sendZip)
        docsR.sendZip(res, `${lang === 'en' ? 'my-invoices' : 'mis-facturas'}.zip`, files, docsR.docRefs(id, expenses), lang);
    });

    // ---- borrar TODOS mis datos de Facturas (razones sociales, gastos, archivos y bitácora). Pide el PIN. Se permite SIEMPRE con sesión: con el interruptor global apagado también. ----
    app.delete('/api/public/mi/inv/data', pageLimiter, authLimiter, secure, withPerson, async (req, res) => {
        const pin = asText((req.body || {}).pin);
        if (!/^\d{4,6}$/.test(pin)) return bad(res, 'PIN');
        const person = req.mi.person;
        if (persons.isLocked(person)) return bad(res, 'LOCKED', 429, { until: person.lockedUntil });
        if (!(await verifyPassword(pin, person.pinHash))) {
            const after = persons.registerFailedLogin(person);
            if (persons.isLocked(after)) return bad(res, 'LOCKED', 429, { until: after.lockedUntil });
            return bad(res, 'BAD_CREDENTIALS', 401);
        }
        inv.deleteAll(person.id);
        res.json({ ok: true });
    });

    // ---- pieza 2: reglas, plazos, avisos y preferencias (endInvoicesRulesRoutes.js) ----
    require('./endInvoicesRulesRoutes')(app, { iv, inv, mid, midWrite, bad, fail, idOf, personId, todayFor });

    // ---- «Negocios»: los lugares de compra y cómo pedir su factura (endInvoicesBizRoutes.js) ----
    require('./endInvoicesBizRoutes')(app, { iv, inv, mid, midWrite, bad, idOf, personId, todayFor, expenseBody });

    // ---- proyectos, viajes y empresas (endInvoicesProjRoutes.js) ----
    require('./endInvoicesProjRoutes')(app, { iv, inv, mid, midWrite, read, keyGate, exportLimiter, bad, idOf, personId, todayFor, expenseBody, entitiesMap, langOf, asText, docsR });

    // ---- gráficos de inicio (endInvoicesChartsRoutes.js; solo lectura) ----
    require('./endInvoicesChartsRoutes')(app, { inv, mid, personId, todayFor });

    // ---- «Mi RFC» (2026-12-22): marcar o quitar el RFC propio (endInvoicesSelfRoutes.js) ----
    require('./endInvoicesSelfRoutes')(app, { inv, midWrite, bad, idOf, personId, entityBody, logAct });

    // ---- pieza 3: pedir la factura por correo al comercio (endInvoicesMailRoutes.js; APAGADO por omisión: 503 MAIL_OFF) ----
    require('./endInvoicesMailRoutes')(app, { inv, mid, midWrite, bad, idOf, personId, limiter });

    // ---- pieza 6: pedir la factura por WhatsApp (endInvoicesWaRoutes.js; «abrir WhatsApp con el mensaje listo» lo manda la persona; «que SGN lo mande» APAGADO y SIN proveedor: 503 MSG_OFF) ----
    require('./endInvoicesWaRoutes')(app, { inv, mid, midWrite, bad, idOf, personId, limiter });

    // ---- pieza 5: «Facturas del equipo» (endInvoicesTeamRoutes.js; la EMPRESA lo activa y la persona acepta; APAGADO por omisión: 403 TEAM_OFF). La parte de la empresa vive en endInvoicesTeamBizRoutes.js ----
    const businessName = (clientId) => { const view = ecApi && ecApi.viewOfClient ? ecApi.viewOfClient(clientId) : null; const client = getClientById ? getClientById(clientId) : null; return view ? view.name : (client ? client.company_name : ''); };
    require('./endInvoicesTeamRoutes')(app, { inv, mid, midWrite, bad, idOf, personId, limiter, businessName });
    // ---- pieza 4: «Comercios con SGN» (endInvoicesQrRoutes.js): pedir la factura de un ticket con QR con mi cuenta y el directorio de comercios (APAGADO por omisión: 403 INV_OFF si Facturas está cerrada; la página del QR y el comercio viven en server.js) ----
    require('./endInvoicesQrRoutes').registerPerson(app, { inv, mid, midWrite, bad, idOf, personId, limiter });
    // ---- pieza 7: «Portales guiados» (endInvoicesPortalRoutes.js): la guía paso a paso del portal de un comercio y «algo no coincide» (APAGADO por omisión: 403 PORTAL_OFF) ----
    require('./endInvoicesPortalRoutes').registerPerson(app, { inv, mid, midWrite, bad, personId, limiter });

    // Si al abrir un dato cifrado algo no cuadra (alterado, o cerrado con otra llave), se contesta SOLO un código, jamás el dato ni el detalle del error
    app.use('/api/public/mi/inv', (err, req, res, next) => {
        if (!err || err.name !== 'FieldCryptoError') return next(err);
        return bad(res, ['INV_KEY_MISSING', 'INV_KEY_BAD', 'INV_DECRYPT'].includes(err.code) ? err.code : 'INV_DECRYPT', 503);
    });

    return { meSummary };
};
