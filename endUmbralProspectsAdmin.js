'use strict';
// ---------------------------------------------------------------------------
// UMBRAL · PROSPECTOS de SGN (Daniel, 2026-12-16): la pantalla de la Web donde el equipo de SGN ve a quien pidió que lo contacten por un servicio de Umbral («Que me contacten» en la App 2) y también a quien probó un servicio o
// pidió contratarlo, para darles seguimiento en un solo lugar. UNA pantalla para los servicios de Umbral (la columna «Servicio» los separa), en el grupo UMBRAL › «Para todos»; una sola hoja en el árbol de Equipo SaaS: saas-prospects.
// Los datos viven en endUmbralProspectsDb.js (umbral_prospects y umbral_prospect_events); léelo primero: ahí están las reglas de privacidad.
//
//   GET  /api/admin/umbral-prospects?service=            → { can:{contact,follow,status}, rows:[…], counts:{new,contacted,trial,contracted,no_interest,withdrawn,due}, total, truncated }
//   GET  /api/admin/umbral-prospects/:id                 → { prospect:{…, events:[…]}, can }
//   POST /api/admin/umbral-prospects/:id/contact         → { note? }              «Registrar contacto» (a0)
//   POST /api/admin/umbral-prospects/:id/follow-up       → { date?, note? }       «Programar seguimiento» (a1); date vacía = quitar el seguimiento
//   POST /api/admin/umbral-prospects/:id/status          → { status, note? }      «Cambiar el estado» (a2): contracted · no_interest · new (reabrir)
//
//   · Ver la pantalla = tener cualquier hoja de «saas-prospects» en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla ya la enseñe bloqueada).
//     Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0, a1 y a2. Lo nuevo va al final.
//   · El celular COMPLETO y el correo solo se ven de quien pidió que lo contacten, lo aceptó y no lo retiró; de los demás, solo el celular tapado. Las acciones solo se permiten con ese permiso vigente.
//   · Todo cambio queda en el historial de su tabla (prospectos-umbral) y en el historial de cada prospecto; el historial nunca guarda el correo ni el celular completo.
// ---------------------------------------------------------------------------
const TABLE_KEY = 'prospectos-umbral';
const ITEM = 'saas-prospects';
const LEAVES = { contact: 'tabla::a0', follow: 'tabla::a1', status: 'tabla::a2' };
const SERVICE_NAMES = { finance: 'Finanzas personales', invoices: 'Facturas', connect: 'Conecta', gps: 'GPS', invest: 'Inversiones', loans: 'Préstamos', spaces: 'Plan Equipo', notes: 'Notas', calendar: 'Calendario', training: 'Capacitación', tips: 'Consejos', frases: 'Frases', checador: 'Checador', library: 'Mi biblioteca', storage: 'Espacio propio', analysis: 'Análisis', mercadito: 'Mercadito' };
const STATUS_TEXT = { new: 'Nuevo', contacted: 'Contactado', trial: 'En prueba', contracted: 'Contratado', no_interest: 'Sin interés', withdrawn: 'Retiró su solicitud' };
const MESSAGES = {
    NOT_FOUND: 'Ese prospecto ya no existe.',
    NO_CONSENT: 'Esta persona no pidió que la contacten: solo se muestra su avance. No hay nada que registrar.',
    WITHDRAWN: 'Esta persona retiró su solicitud: SGN ya no la contacta.',
    NOTE: 'La nota debe ser un texto corto (hasta 200 caracteres) y sin números largos.',
    DATE: 'Elige una fecha válida para el seguimiento.',
    DATE_PAST: 'La fecha de seguimiento ya pasó. Elige una fecha de hoy en adelante.',
    DATE_FAR: 'La fecha de seguimiento es demasiado lejana (máximo 1 año).',
    STATUS: 'Ese estado no se puede poner a mano.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
    SERVICE: 'Ese servicio no existe.',
};
const HTTP = { NOT_FOUND: 404, NO_CONSENT: 409, WITHDRAWN: 409 };

module.exports = function registerEndUmbralProspectsAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, changedByLabel, endUmbralProspects: store } = deps;
    const limiter = (max) => rateLimit({ windowMs: 10 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const readLimiter = limiter(240);
    const writeLimiter = limiter(60);

    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const canAll = (req) => Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)]));
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const fail = (res, code, status) => res.status(status || HTTP[code] || 400).json({ code, message: MESSAGES[code] || MESSAGES.FORBIDDEN });
    const guard = (req, res) => { if (!hasScreen(req)) { fail(res, 'FORBIDDEN', 403); return false; } return true; };
    const labelOf = (p) => `${SERVICE_NAMES[p.service] || p.service} · ${p.person}`;
    const idOf = (req) => { const id = Number(req.params.id); return Number.isInteger(id) && id > 0 ? id : 0; };

    app.get('/api/admin/umbral-prospects', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const service = String(req.query.service || '');
        if (service && !SERVICE_NAMES[service]) return fail(res, 'SERVICE', 400);
        noStore(res);
        return res.json({ can: canAll(req), ...store.list({ service }) });
    });
    app.get('/api/admin/umbral-prospects/:id', requireAuth, requireAdmin, readLimiter, (req, res) => {
        if (!guard(req, res)) return undefined;
        const prospect = store.detail(idOf(req));
        if (!prospect) return fail(res, 'NOT_FOUND');
        noStore(res);
        return res.json({ prospect, can: canAll(req) });
    });
    // Cada acción: pide su hoja, ejecuta, anota el cambio en el historial de la tabla y devuelve el prospecto al día
    const act = (key, run, field, describe) => (req, res) => {
        if (!guard(req, res)) return undefined;
        if (!can(req, key)) return fail(res, 'FORBIDDEN', 403);
        const id = idOf(req); const before = store.detail(id);
        if (!before) return fail(res, 'NOT_FOUND');
        const out = run(id, req.body && typeof req.body === 'object' ? req.body : {}, changedByLabel(req));
        if (out.error) return fail(res, out.error);
        const [oldV, newV] = describe(before, out.prospect, req.body || {});
        logSaasChange(req, TABLE_KEY, id, labelOf(out.prospect), field, oldV, newV, 'update');
        noStore(res);
        return res.json({ prospect: out.prospect, can: canAll(req) });
    };
    app.post('/api/admin/umbral-prospects/:id/contact', requireAuth, requireAdmin, writeLimiter,
        act('contact', (id, body, by) => store.markContact(id, body.note, by), 'main.prosFieldContact', (b) => [b.contactedAt ? 'Ya contactado' : 'Sin contactar', 'Contacto registrado']));
    app.post('/api/admin/umbral-prospects/:id/follow-up', requireAuth, requireAdmin, writeLimiter,
        act('follow', (id, body, by) => store.scheduleFollowUp(id, body.date, body.note, by), 'main.prosFieldFollow', (b, a) => [b.nextFollowUp || 'Sin seguimiento', a.nextFollowUp || 'Sin seguimiento']));
    app.post('/api/admin/umbral-prospects/:id/status', requireAuth, requireAdmin, writeLimiter,
        act('status', (id, body, by) => store.setStatus(id, String(body.status || ''), body.note, by), 'main.prosFieldStatus', (b, a) => [STATUS_TEXT[b.status] || b.status, STATUS_TEXT[a.status] || a.status]));

    // Un error en estas rutas nunca enseña detalles
    app.use('/api/admin/umbral-prospects', (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[umbral-prospectos] error inesperado:', err && err.stack ? err.stack : err); // el detalle queda en el registro del servidor, nunca en la respuesta
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { TABLE_KEY, ITEM, LEAVES, hasScreen };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.LEAVES = LEAVES;
