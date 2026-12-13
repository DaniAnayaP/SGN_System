'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas, pieza 1. Las rutas del EQUIPO DE SGN (/api/admin/invoices*) de la pantalla «Facturas para personas» (Admin-Facturas.html, Servicio a Cliente).
// server.js las registra con UNA llamada. Las rutas de la persona (la app /mi) viven en endInvoicesRoutes.js.
//
//   · Ver la pantalla = tener cualquier hoja de «Facturas para personas» (saas-invoices) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque
//     la pantalla ya la enseñe bloqueada). Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 abrir o cerrar «Facturas para personas» · a1 cambiar los topes (razones sociales por persona y gastos por mes).
//   · Lo único que el equipo ve de las personas es un AGREGADO ANÓNIMO por mes (cuántas personas, razones sociales, gastos, por estado, y cuántos archivos/MB); jamás nombres, RFC, comercios, importes ni facturas.
//   · Toda acción queda en el historial de su tabla (facturas-personas).
// ---------------------------------------------------------------------------
const iv = require('./endInvoices');

const ITEM = 'saas-invoices';
const TABLE_KEY = 'facturas-personas';
const LEAVES = { toggle: 'tabla::a0', limits: 'tabla::a1' };
const MESSAGES = {
    INV_KEY_MISSING: 'No se puede abrir: falta la llave de cifrado (INVOICES_ENC_KEY). Ponla en el servidor y vuelve a intentar.', INV_KEY_BAD: 'No se puede abrir: la llave de cifrado (INVOICES_ENC_KEY) no sirve o no es la que cerró los datos.',
    ENABLED: 'Elige si «Facturas para personas» queda abierto o cerrado.', LIMITS: 'Los topes deben ser números enteros dentro del rango permitido.', NOTHING: 'No hay nada que cambiar.', FORBIDDEN: 'No tienes permiso para hacer esto.',
};

module.exports = function registerEndInvoicesAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endInvoices: inv } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Facturas para personas.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.' });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const limitsBody = () => ({ ...inv.getLimits(), maxEntitiesCeil: iv.MAX_ENTITIES_CEIL, maxPerMonthCeil: iv.MAX_MONTH_CEIL, maxRulesCeil: iv.MAX_RULES_CEIL, xmlBytes: iv.XML_MAX_BYTES, pdfBytes: iv.PDF_MAX_BYTES, storageMax: iv.STORAGE_MAX_BYTES });
    // «crypto» va al FINAL (no cambia el orden de lo que ya estaba): solo estado y conteos, jamás la llave ni su huella
    const cryptoBody = () => { const c = inv.cryptoStatus(); return { state: c.state, ready: c.ready, hasOld: c.hasOld, pending: c.pending, errors: c.last.errors }; };
    const full = (req) => { const agg = inv.aggregate(); return { enabled: inv.isEnabled(), can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])), limits: limitsBody(), total: agg.total, months: agg.months, crypto: cryptoBody() }; };

    app.get('/api/admin/invoices', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(full(req));
    });
    // El interruptor global (apagado por omisión): queda en el historial de la tabla
    app.put('/api/admin/invoices/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        // sin llave de cifrado buena no se abre (409): los datos de las personas no se guardan en claro
        if (wanted && !inv.cryptoReady()) return fail(res, inv.cryptoState() === 'bad' ? 'INV_KEY_BAD' : 'INV_KEY_MISSING', 409);
        const before = inv.isEnabled();
        const after = before === wanted ? before : inv.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-inv-switch', 'Facturas para personas', 'main.invFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json({ enabled: after });
    });
    // Los topes: razones sociales por persona y gastos por mes (con sus techos fijos)
    app.put('/api/admin/invoices/limits', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'limits')) return noLeaf(res);
        const body = req.body || {};
        const next = {};
        const isInt = (v, max) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max;
        if (body.maxEntities !== undefined) { if (!isInt(body.maxEntities, iv.MAX_ENTITIES_CEIL)) return fail(res, 'LIMITS'); next.maxEntities = body.maxEntities; }
        if (body.maxPerMonth !== undefined) { if (!isInt(body.maxPerMonth, iv.MAX_MONTH_CEIL)) return fail(res, 'LIMITS'); next.maxPerMonth = body.maxPerMonth; }
        if (body.maxRules !== undefined) { if (!isInt(body.maxRules, iv.MAX_RULES_CEIL)) return fail(res, 'LIMITS'); next.maxRules = body.maxRules; } // pieza 2: reglas de razón social y, por aparte, plazos por persona (se agrega al FINAL: el orden de lo ya guardado no cambia)
        if (!Object.keys(next).length) return fail(res, 'NOTHING');
        const before = inv.getLimits();
        const after = inv.setLimits(next);
        if (before.maxEntities !== after.maxEntities) logSaasChange(req, TABLE_KEY, 'mi-inv-limits', 'Facturas para personas', 'main.invFieldMaxEntities', String(before.maxEntities), String(after.maxEntities), 'update');
        if (before.maxPerMonth !== after.maxPerMonth) logSaasChange(req, TABLE_KEY, 'mi-inv-limits', 'Facturas para personas', 'main.invFieldMaxMonth', String(before.maxPerMonth), String(after.maxPerMonth), 'update');
        if (before.maxRules !== after.maxRules) logSaasChange(req, TABLE_KEY, 'mi-inv-limits', 'Facturas para personas', 'main.invFieldMaxRules', String(before.maxRules), String(after.maxRules), 'update');
        noStore(res);
        res.json({ limits: limitsBody() });
    });

    return { hasScreen, TABLE_KEY };
};
