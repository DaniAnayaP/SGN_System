'use strict';
// ---------------------------------------------------------------------------
// Reintentos seguros para las pantallas del NEGOCIO que la App móvil espeja: «Adelantos de quincena» (endAdvanceBusinessRoutes.js) y «Videos y guías» (endLearnBusinessRoutes.js).
// La Web NO manda nada de esto y sigue exactamente igual. La App sí: cada acción trae «actionId» (la clave que el celular le puso: reintentarla con la misma NO repite nada), «at» (la hora real en que se hizo, por si
// no había internet) y «lang» (el idioma de la pantalla, para los mensajes). Las claves se guardan en la misma tabla ec_actions de la App del equipo (no hay tabla nueva) y se borran a los 90 días.
//   · reintento con la misma clave → la misma respuesta de la primera vez, sin hacer nada otra vez (éxito = la pantalla ya al día; fallo = el mismo error);
//   · una acción que ya no vale (409/404: el adelanto ya cambió, el video ya no existe) se anota en el historial de ese registro como «Sin efecto», con lo que se quiso hacer.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');

const wantsEnglish = (req) => /^en/i.test(String((req && req.body && req.body.lang) || (req && req.query && req.query.lang) || ''));
const OFFLINE_NOTE = ' (hecho sin conexión)';

module.exports = {
    wantsEnglish,
    // store = la tabla de claves (endCustomers). → { begin(req, res, o) }
    makeBizActions(store) {
        // o = { action, recordId, fail(code, status, extra), replay(), noEffect(code)?, actionIdCode }
        // → true si ya contestó (clave mal escrita o reintento); false = la ruta sigue normal (y lo que conteste queda guardado con su clave)
        function begin(req, res, o) {
            const body = req.body && typeof req.body === 'object' ? req.body : {};
            if (body.actionId === undefined) return false; // la Web: sin clave, nada cambia
            const actionId = ec.cleanActionId(body.actionId);
            if (!actionId) { o.fail(o.actionIdCode, 400); return true; }
            const clientId = req.user.clientId;
            const userId = req.user.sub;
            const prior = store.getAction(clientId, actionId);
            if (prior) {
                if (prior.action !== o.action || prior.user_id !== userId) { o.fail(o.actionIdCode, 409); return true; }
                let saved = {};
                try { saved = prior.result ? JSON.parse(prior.result) : {}; } catch { saved = {}; }
                if (prior.status >= 400) { o.fail(saved.code || o.actionIdCode, prior.status, { replayed: true }); return true; }
                o.replay();
                return true;
            }
            const nowMs = Date.now();
            const at = ec.actionTime(body.at, nowMs);
            req.bizOfflineNote = Math.abs(Date.parse(at) - nowMs) > 120000 ? OFFLINE_NOTE : '';
            // lo que la ruta conteste se guarda con la clave (solo errores que se repetirían igual; un 403 o un 429 no, porque mañana pueden dejar de pasar)
            const sendJson = res.json.bind(res);
            res.json = (payload) => {
                res.json = sendJson;
                try {
                    const status = res.statusCode || 200;
                    if (status < 300) store.recordAction(clientId, actionId, null, o.action, userId, 200, {});
                    else if ([400, 404, 409].includes(status) && payload && payload.code) {
                        store.recordAction(clientId, actionId, null, o.action, userId, status, { code: payload.code });
                        if ([404, 409].includes(status) && o.noEffect) o.noEffect(payload.code);
                    }
                } catch { /* guardar la clave o el historial nunca frena la respuesta */ }
                return sendJson(payload);
            };
            return false;
        }
        return { begin };
    },
};
