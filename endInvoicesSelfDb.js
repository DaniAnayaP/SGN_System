'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas · «MI RFC» y «MIS RFC» (Daniel, 2026-12-22: «esto se debe guardar en perfil, como mis RFCs, y otro mi RFC»).
//   · «Mi RFC» = el RFC PROPIO de la persona (persona física, 13 caracteres): UNO por persona. Se marca con la columna is_self de ec_inv_entities (la crea endInvoicesDb.js junto con su índice único parcial).
//   · «Mis RFC» = todos los demás (su negocio, su empresa, un familiar…). El tope de RFC activos (por omisión 20, configurable en SaaS) cuenta SOLO a «Mis RFC»: el propio no cuenta.
//   · No hay tabla nueva: es una marca sobre la razón social que ya existe (con su constancia, su historial y sus gastos). Quitar la marca NO borra nada: el RFC pasa a «Mis RFC».
//   · Archivar el RFC propio le quita la marca (endInvoicesDb.js · setEntityArchived), para poder registrar otro.
//   · Todo filtra por el id de la persona: el RFC de otra persona (o uno que no existe) contesta «no encontrado», sin distinguir.
// ---------------------------------------------------------------------------
module.exports = function createInvoicesSelfDb(db, { getEntity, countActiveEntities, getLimits, nowIso, pid }) {
    const selfRow = (personId) => db.prepare('SELECT id FROM ec_inv_entities WHERE person_id = ? AND is_self = 1').get(pid(personId));
    // el RFC propio de la persona (o null)
    const getSelf = (personId) => { const r = selfRow(personId); return r ? getEntity(personId, r.id) : null; };

    // «Este es mi RFC»: marca uno que ya existe. Solo persona física y activo. Si ya hay otro marcado, no lo cambia a menos que venga replace: true (la pantalla pide confirmación antes);
    // el que estaba marcado pasa a «Mis RFC» (el tope no se mueve: uno sale de «Mis RFC» y otro entra).
    const markSelf = (personId, id, { replace = false } = {}) => db.transaction(() => {
        const cur = getEntity(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (cur.kind !== 'person') return { error: 'SELF_KIND' };
        if (cur.archived) return { error: 'ENTITY_ARCHIVED' };
        if (cur.isSelf) return { entity: cur, already: true, replacedId: 0 };
        if (db.prepare('SELECT 1 FROM ec_inv_projects WHERE person_id = ? AND entity_id = ?').get(pid(personId), cur.id)) return { error: 'HAS_PROJECTS' }; // un RFC con proyectos es de «Mi negocio» o de una empresa, no el propio
        const other = selfRow(personId);
        if (other) {
            if (!replace) return { error: 'SELF_EXISTS', currentId: other.id };
            db.prepare('UPDATE ec_inv_entities SET is_self = 0, updated_at = ? WHERE person_id = ? AND id = ?').run(nowIso(), pid(personId), other.id);
        }
        db.prepare('UPDATE ec_inv_entities SET is_self = 1, updated_at = ? WHERE person_id = ? AND id = ?').run(nowIso(), pid(personId), cur.id);
        return { entity: getEntity(personId, cur.id), already: false, replacedId: other ? other.id : 0 };
    })();

    // Quitar la marca: pasa a «Mis RFC» (cuenta para el tope; si «Mis RFC» ya está llena, no se puede y se dice)
    const clearSelf = (personId, id) => db.transaction(() => {
        const cur = getEntity(personId, id);
        if (!cur) return { error: 'NOT_FOUND' };
        if (!cur.isSelf) return { entity: cur, already: true };
        if (countActiveEntities(personId) >= getLimits().maxEntities) return { error: 'TOO_MANY_ENTITIES' };
        db.prepare('UPDATE ec_inv_entities SET is_self = 0, updated_at = ? WHERE person_id = ? AND id = ?').run(nowIso(), pid(personId), cur.id);
        return { entity: getEntity(personId, cur.id), already: false };
    })();

    return { getSelf, markSelf, clearSelf };
};
