'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 9 (lote 4): «Tu negocio desde la misma app» — lo que una CUENTA DE USUARIO del negocio puede hacer en «Mensajes de clientes», calculado en UN solo lugar.
// Lo usan las rutas del negocio (endConnectBusinessRoutes.js, con la sesión del sistema) y las de la persona que ligó esa cuenta desde la App 2 (endConnectBizRoutes.js): así las dos entran por la MISMA puerta y no pueden diferir.
//
//   · abilitiesFor({ clientId, userId, isClientAdmin }): { contracted, canView, canReply, canAnnounce }. Sin el departamento «Mis clientes» contratado, nada (ni la administración del cliente).
//   · liveAbilities(link): para una cuenta LIGADA desde la App 2 vuelve a leer la cuenta en la base EN CADA petición (como hace requireAuth con la sesión): si se desactivó, se borró, cambió de compañía, es de baja por Estatus RH,
//     o sus sesiones se cerraron a la fuerza después de ligarla, la liga deja de servir al instante; y los permisos se recalculan con lo que la cuenta tiene HOY (quitarle una hoja del árbol vale en la siguiente petición).
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');

const DEPT = ec.DEPARTMENT_KEY;
const AREA = 'mc-atencion';
const LEAF = 'cat-clientes-negocio/cat-clientes-negocio-mensajes';
const TABLE = 'ec-mensajes';

module.exports = function createBizAccess({ getUserEffectiveGrants, isTupleGranted, canCreateColumn, getClientModuleKeys, getSessionState }) {
    const contracted = (clientId) => getClientModuleKeys(clientId).includes(DEPT);
    function abilitiesFor({ clientId, userId, isClientAdmin }) {
        const none = { contracted: false, canView: false, canReply: false, canAnnounce: false };
        if (!clientId || !userId || !contracted(clientId)) return none;
        const admin = !!isClientAdmin;
        const grants = admin ? null : getUserEffectiveGrants(userId);
        return { contracted: true, canView: admin || isTupleGranted(grants, DEPT, AREA, LEAF), canReply: admin || canCreateColumn(grants, TABLE, 'colMsgReplyAuth'), canAnnounce: admin || canCreateColumn(grants, TABLE, 'colMsgAnnounceAuth') };
    }
    // → { ab, user: { id, clientId } } o null (la liga ya no sirve). Nunca lanza.
    function liveAbilities(link) {
        try {
            if (!link) return null;
            const st = getSessionState(link.user_id);
            if (!st || st.reason || !st.fresh || st.fresh.clientId !== link.client_id) return null;
            if (Number(st.revokedAt) >= Math.floor(Date.parse(link.created_at) / 1000)) return null; // sus sesiones se cerraron a la fuerza después de ligarla
            const ab = abilitiesFor({ clientId: link.client_id, userId: link.user_id, isClientAdmin: st.fresh.isClientAdmin });
            if (!ab.contracted || !ab.canView) return null;
            return { ab, user: { id: link.user_id, clientId: link.client_id } };
        } catch (e) { return null; }
    }
    // ¿Esta cuenta (de este negocio) hoy puede ver la pantalla? (para elegir «asignada a»)
    function canViewNow(userId, clientId) {
        try {
            const st = getSessionState(userId);
            if (!st || st.reason || !st.fresh || st.fresh.clientId !== clientId) return false;
            const ab = abilitiesFor({ clientId, userId, isClientAdmin: st.fresh.isClientAdmin });
            return ab.contracted && ab.canView;
        } catch (e) { return false; }
    }
    return { abilitiesFor, liveAbilities, canViewNow, DEPT, AREA, LEAF, TABLE };
};
module.exports.DEPT = DEPT;
module.exports.AREA = AREA;
module.exports.LEAF = LEAF;
module.exports.TABLE = TABLE;
