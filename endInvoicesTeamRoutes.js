'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, PIEZA 5 («Facturas del equipo»): las rutas de la PERSONA /api/public/mi/inv/team/*. endInvoicesRoutes.js las registra con UNA llamada y le pasa sus ayudantes (sesión de persona,
// límites). Toda la lógica vive en endInvoicesTeamDb.js; las rutas de la EMPRESA (Mis clientes › Facturas del equipo) viven en endInvoicesTeamBizRoutes.js y las del equipo de SGN (el interruptor) en endInvoicesAdmin.js.
//   · Todo es de la PERSONA y filtra por SU id: la invitación o el aviso de otra persona contesta 404 igual que uno que no existe. Una persona solo ve las invitaciones de negocios con los que YA tiene su vínculo («Mis servicios»).
//   · Nada se comparte hasta que ELLA acepta (por escrito, con la versión del texto) y elige cuál de sus razones sociales es la de su empresa. La vista previa le enseña EXACTAMENTE lo que la empresa ve.
//   · SALIR (o decir que no) y marcar avisos como vistos funcionan SIEMPRE, con el servicio de equipo abierto o cerrado. Aceptar o crear la razón social de la empresa exige que SGN y la empresa lo tengan abierto (403 TEAM_OFF).
//   · LEER (la lista) siempre contesta 200 con «open»: la app explica «pausado» sin tratarlo como error. Jamás se devuelven datos de otras personas ni del resto de la empresa.
// ---------------------------------------------------------------------------
module.exports = function registerEndInvoicesTeamRoutes(app, { inv, mid, midWrite, bad, idOf, personId, limiter, businessName }) {
    const teamLimiter = limiter(60 * 60 * 1000, 60); // aceptar, salir, crear la razón social: 60 por hora y por persona (solo anotan; no mandan nada)
    const writeTeam = [...midWrite, teamLimiter];
    const STATUS = {
        NOT_FOUND: 404, TEAM_OFF: 403, TEAM_STATE: 409, TEAM_ENTITY_SCOPE: 409, TEAM_ENTITY_MISMATCH: 409, TEAM_ENTITY_IN_USE: 409, TEAM_CONSENT_VERSION: 409, TEAM_COMPANY_DATA: 409,
        TOO_MANY_ENTITIES: 409, RFC_TAKEN: 409, ENTITY_ARCHIVED: 409, ENTITY: 400, WORK_REL: 400,
    };
    const fail = (res, out) => bad(res, out.error, STATUS[out.error] || 400);
    const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});
    const name = (clientId) => { try { return String(businessName ? businessName(clientId) : '') || ''; } catch { return ''; } };
    const memberBody = (m) => ({
        id: m.id, state: m.state, entityId: m.entityId, paused: m.paused, invitedAt: m.invitedAt, acceptedAt: m.acceptedAt, businessName: name(m.clientId), company: m.company, sharedCount: m.sharedCount,
    });

    // La lista: mis invitaciones y mi equipo + los avisos de «Recordar» sin ver. Siempre 200.
    app.get('/api/public/mi/inv/team', ...mid, (req, res) => {
        const out = inv.teamPersonList(personId(req));
        res.set('Cache-Control', 'no-store');
        res.json({ open: out.open, consentVersion: inv.TEAM_CONSENT_VERSION, members: out.members.map(memberBody), nudges: out.nudges });
    });
    // Mis razones sociales de «Empresa donde trabajo» que le sirven a esta empresa, y los datos que la empresa compartió
    app.get('/api/public/mi/inv/team/:id/choices', ...mid, (req, res) => {
        const choices = inv.teamEntityChoices(personId(req), idOf(req.params.id));
        const list = inv.teamPersonList(personId(req)).members.find((m) => m.id === idOf(req.params.id));
        if (!list) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        res.json({ choices, company: list.company });
    });
    // Lo que la empresa ve de mí, tal cual
    app.get('/api/public/mi/inv/team/:id/preview', ...mid, (req, res) => {
        const out = inv.teamPreview(personId(req), idOf(req.params.id));
        if (!out) return bad(res, 'NOT_FOUND', 404);
        res.set('Cache-Control', 'no-store');
        res.json(out);
    });
    // Crear mi razón social «de mi empresa» con los datos que la empresa compartió: { workRel: 'payroll' | 'consulting' }
    app.post('/api/public/mi/inv/team/:id/entity', ...writeTeam, (req, res) => {
        const out = inv.teamCreateCompanyEntity(personId(req), idOf(req.params.id), String(body(req).workRel || 'payroll'));
        if (out.error) return fail(res, out);
        res.status(201).json({ entityId: out.entity.id });
    });
    // Aceptar: { accept: true, version, entityId }
    app.post('/api/public/mi/inv/team/:id/accept', ...writeTeam, (req, res) => {
        const b = body(req);
        if (b.accept !== true) return bad(res, 'ACCEPT');
        const out = inv.teamAccept(personId(req), idOf(req.params.id), idOf(b.entityId), typeof b.version === 'string' ? b.version : '');
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });
    // Salir o decir que no: SIEMPRE se puede
    app.post('/api/public/mi/inv/team/:id/leave', ...midWrite, (req, res) => {
        const out = inv.teamLeave(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        res.json({ ok: true, state: out.state });
    });
    // «Entendido» a un aviso o a todos (id = all)
    app.post('/api/public/mi/inv/team/nudges/:id/seen', ...midWrite, (req, res) => {
        const raw = req.params.id === 'all' ? 'all' : idOf(req.params.id);
        const out = inv.teamNudgeSeen(personId(req), raw);
        if (out.error) return fail(res, out);
        res.json({ ok: true });
    });
};
