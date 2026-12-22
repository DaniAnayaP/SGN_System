'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS · «MI RFC» (2026-12-22): las dos rutas para marcar o quitar el RFC propio de una razón social que ya existe. endInvoicesRoutes.js las registra con UNA llamada.
//   POST   /api/public/mi/inv/entities/:id/self   «Este es mi RFC». Cuerpo opcional { replace: true } para cambiar el que ya estaba marcado (sin replace, si ya hay otro → 409 SELF_EXISTS con currentId).
//   DELETE /api/public/mi/inv/entities/:id/self   Quitar la marca: el RFC pasa a «Mis RFC» (no se borra nada).
// Mismas puertas, límites y revisión de dueña que el resto de las razones sociales: la de otra persona (o una que no existe) contesta 404, sin distinguir. Crear con { isSelf: true } vive en la ruta de crear (endInvoicesRoutes.js).
// ---------------------------------------------------------------------------
module.exports = function registerEndInvoicesSelfRoutes(app, { inv, midWrite, bad, idOf, personId, entityBody, logAct }) {
    const CONFLICT = new Set(['SELF_EXISTS', 'TOO_MANY_ENTITIES', 'ENTITY_ARCHIVED']);
    const fail = (res, out) => bad(res, out.error, out.error === 'NOT_FOUND' ? 404 : CONFLICT.has(out.error) ? 409 : 400, out.currentId ? { currentId: out.currentId } : {});
    const body = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});

    app.post('/api/public/mi/inv/entities/:id/self', ...midWrite, (req, res) => {
        const b = body(req);
        if (b.replace !== undefined && typeof b.replace !== 'boolean') return bad(res, 'REPLACE');
        const out = inv.markSelf(personId(req), idOf(req.params.id), { replace: b.replace === true });
        if (out.error) return fail(res, out);
        if (!out.already) logAct(personId(req), 'profile_entity', { op: 'self' });
        res.json({ entity: entityBody(out.entity), already: !!out.already, replacedId: out.replacedId || 0 });
    });
    app.delete('/api/public/mi/inv/entities/:id/self', ...midWrite, (req, res) => {
        const out = inv.clearSelf(personId(req), idOf(req.params.id));
        if (out.error) return fail(res, out);
        if (!out.already) logAct(personId(req), 'profile_entity', { op: 'self_off' });
        res.json({ entity: entityBody(out.entity), already: !!out.already });
    });
};
