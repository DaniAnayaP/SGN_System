'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas · PROYECTOS, VIAJES Y EMPRESAS (2026-12-22): las rutas de la persona (/api/public/mi/inv/projects*, /trips*, /report y el reembolso de un gasto).
// endInvoicesRoutes.js las registra con UNA llamada y le pasa sus ayudantes (sesión de persona, puerta del interruptor global y de la llave de cifrado, límites).
//   · Todo es de la PERSONA y filtra por SU id: el proyecto o el viaje de otra persona (o uno que no existe) contesta 404, sin distinguir. Con el servicio apagado, 403 INV_OFF; sin llave de cifrado, 503.
//   · Los cuerpos solo traen texto y números: un campo de más se rechaza (PROJECT_FIELDS, TRIP_FIELDS, REIMB_FIELDS). Todo cambio entra por `midWrite` (límite de escrituras y sesión de la persona).
//   · SGN SOLO ANOTA el reembolso: no paga, no reembolsa, no avisa a la empresa ni valida nada ante el SAT.
//   · El «Reporte para entregar» es lo mismo que «Descargar mis facturas y gastos», filtrado por proyecto o por viaje (como las descargas, sirve aunque el interruptor global esté apagado: es SU dato).
// ---------------------------------------------------------------------------
const proj = require('./endInvoicesProjDb');

module.exports = function registerEndInvoicesProjRoutes(app, { iv, inv, mid, midWrite, read, keyGate, exportLimiter, bad, idOf, personId, todayFor, expenseBody, entitiesMap, langOf, asText }) {
    const CONFLICTS = new Set(['PROJECT_EXISTS', 'TRIP_EXISTS', 'HAS_EXPENSES', 'TOO_MANY_PROJECTS', 'TOO_MANY_TRIPS', 'PROJECT_CLOSED', 'STATE', 'NOT_REIMBURSABLE', 'ENTITY_ARCHIVED']);
    const fail = (res, out) => bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : CONFLICTS.has(out.error) ? 409 : 400);
    const periodOf = (req) => (proj.PERIODS.includes(req.query.period) ? req.query.period : 'all');
    const detail = (req, id) => inv.projDetail(personId(req), id, todayFor(req), periodOf(req));
    const tripOut = (req, id) => {
        const d = inv.tripDetail(personId(req), id, todayFor(req)); const today = todayFor(req);
        return { ...d, expenses: d.expenses.map((e) => expenseBody(e, today)) };
    };

    // ---- proyectos ----
    app.get('/api/public/mi/inv/projects', ...mid, (req, res) => {
        const status = ['active', 'closed'].includes(req.query.status) ? req.query.status : 'all';
        res.set('Cache-Control', 'no-store');
        res.json(inv.projList(personId(req), todayFor(req), { status, entityId: idOf(req.query.entity), period: periodOf(req) }));
    });
    app.post('/api/public/mi/inv/projects', ...midWrite, (req, res) => {
        const parsed = proj.readProject(req.body, iv);
        if (parsed.code) return bad(res, parsed.code);
        const out = inv.projCreate(personId(req), parsed.fields);
        if (out.error) return fail(res, out);
        res.status(201).json(detail(req, out.project.id));
    });
    app.get('/api/public/mi/inv/projects/:id', ...mid, (req, res) => {
        const out = detail(req, idOf(req.params.id));
        if (!out) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        res.json(out);
    });
    app.put('/api/public/mi/inv/projects/:id', ...midWrite, (req, res) => {
        const id = idOf(req.params.id);
        if (!inv.projGet(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = proj.readProject(req.body, iv, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = inv.projUpdate(personId(req), id, parsed.fields);
        if (out.error) return fail(res, out);
        res.json(detail(req, id));
    });
    // Cerrar o reabrir un proyecto (un proyecto con gastos no se borra: se cierra)
    app.post('/api/public/mi/inv/projects/:id/status', ...midWrite, (req, res) => {
        const b = req.body; const id = idOf(req.params.id);
        if (!inv.projGet(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some((k) => k !== 'status') || !['active', 'closed'].includes(b.status)) return bad(res, 'PROJECT_STATUS');
        const out = inv.projSetStatus(personId(req), id, b.status);
        if (out.error) return fail(res, out);
        res.json(detail(req, id));
    });
    app.delete('/api/public/mi/inv/projects/:id', ...midWrite, (req, res) => {
        const out = inv.projDelete(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });

    // ---- viajes ----
    app.post('/api/public/mi/inv/projects/:id/trips', ...midWrite, (req, res) => {
        const id = idOf(req.params.id);
        if (!inv.projGet(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = proj.readTrip(req.body, iv);
        if (parsed.code) return bad(res, parsed.code);
        const out = inv.tripCreate(personId(req), id, parsed.fields);
        if (out.error) return fail(res, out);
        res.status(201).json(tripOut(req, out.trip.id));
    });
    app.get('/api/public/mi/inv/trips/:id', ...mid, (req, res) => {
        const id = idOf(req.params.id);
        if (!inv.projTripGet(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        res.json(tripOut(req, id));
    });
    app.put('/api/public/mi/inv/trips/:id', ...midWrite, (req, res) => {
        const id = idOf(req.params.id);
        if (!inv.projTripGet(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = proj.readTrip(req.body, iv, { partial: true });
        if (parsed.code) return bad(res, parsed.code);
        if (!Object.keys(parsed.fields).length) return bad(res, 'NOTHING');
        const out = inv.tripUpdate(personId(req), id, parsed.fields);
        if (out.error) return fail(res, out);
        res.json(tripOut(req, id));
    });
    // Borrar un viaje NO borra sus gastos: se quedan en el proyecto, «sin viaje»
    app.delete('/api/public/mi/inv/trips/:id', ...midWrite, (req, res) => {
        const out = inv.tripDelete(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true, moved: out.moved });
    });

    // ---- el reembolso: SGN solo lo anota ----
    app.post('/api/public/mi/inv/trips/:id/reimbursement', ...midWrite, (req, res) => {
        const id = idOf(req.params.id);
        if (!inv.projTripGet(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        const parsed = proj.readReimb(req.body);
        if (parsed.code) return bad(res, parsed.code);
        const out = inv.reimburseTrip(personId(req), id, parsed.fields, todayFor(req));
        if (out.error) return fail(res, out);
        res.json(tripOut(req, id));
    });
    app.post('/api/public/mi/inv/trips/:id/difference', ...midWrite, (req, res) => {
        const id = idOf(req.params.id); const b = req.body;
        if (!inv.projTripGet(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some((k) => k !== 'on') || typeof b.on !== 'boolean') return bad(res, 'REIMB_ACTION');
        const out = inv.noteDifference(personId(req), id, b.on);
        if (out.error) return fail(res, out);
        res.json(tripOut(req, id));
    });
    app.post('/api/public/mi/inv/expenses/:id/reimbursement', ...midWrite, (req, res) => {
        const id = idOf(req.params.id);
        const parsed = proj.readReimb(req.body);
        if (!inv.getExpense(personId(req), id)) return bad(res, 'NOT_FOUND', 404);
        if (parsed.code) return bad(res, parsed.code);
        const out = inv.reimburseExpense(personId(req), id, parsed.fields, todayFor(req));
        if (out.error) return fail(res, out);
        res.json({ expense: expenseBody(inv.getExpense(personId(req), id), todayFor(req)) });
    });

    // ---- el «Reporte para entregar»: lo mismo que «Mis datos de Facturas», filtrado por proyecto o por viaje (CSV para Excel o ZIP con las facturas) ----
    app.get('/api/public/mi/inv/report', ...read, keyGate, exportLimiter, (req, res) => {
        const id = personId(req); const lang = langOf(req);
        const tripId = idOf(req.query.trip); const projectId = idOf(req.query.project);
        if (!!tripId === !!projectId) return bad(res, 'REPORT_TARGET'); // uno solo: o el proyecto o el viaje
        if (tripId && !inv.projTripGet(id, tripId)) return bad(res, 'NOT_FOUND', 404);
        if (projectId && !inv.projGet(id, projectId)) return bad(res, 'NOT_FOUND', 404);
        const expenses = inv.projExpenses(id, { projectId, tripId });
        const csv = Buffer.from(iv.buildCsv(expenses, entitiesMap(id), lang, todayFor(req)), 'utf8');
        const base = `${lang === 'en' ? 'report' : 'reporte'}-${tripId ? (lang === 'en' ? 'trip' : 'viaje') : (lang === 'en' ? 'project' : 'proyecto')}-${tripId || projectId}`;
        res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
        if (req.query.format === 'zip') {
            const files = [{ name: `${base}.csv`, data: csv }];
            for (const e of expenses) for (const kind of ['xml', 'pdf']) { const f = inv.getFile(id, e.id, kind); if (f) files.push({ name: `${lang === 'en' ? 'invoices' : 'facturas'}/${e.purchasedOn}_${e.id}.${kind}`, data: f.data }); }
            res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${base}.zip"` });
            return res.send(iv.buildZip(files));
        }
        res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${base}.csv"` });
        return res.send(csv);
    });
};
