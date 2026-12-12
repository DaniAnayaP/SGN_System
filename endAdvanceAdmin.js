'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 2: ADELANTO DE QUINCENA. Las rutas del EQUIPO DE SGN (/api/admin/advance*) de la pantalla pequeña «Adelanto de quincena» (Admin-AdelantoQuincena.html, Servicio a Cliente):
// abrir o cerrar el interruptor global (APAGADO por omisión) y fijar los tres ajustes de ejemplo (tope en % de la quincena, costo en % del adelanto y mínimo). server.js las registra con UNA llamada.
//
//   · Ver la pantalla = tener cualquier hoja de «Adelanto de quincena» (saas-advance) en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa aunque la pantalla
//     ya la enseñe bloqueada). Ninguna ruta de un negocio ni de administración de compañía llega aquí (requireAdmin = solo el lado SaaS).
//   · Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): controles::a0 abrir o cerrar el servicio · controles::a1 cambiar el tope, el costo y el mínimo.
//   · El servicio solo funciona con ESTE interruptor Y el de «Oportunidades para clientes» (Invertir) abiertos. SGN solo ve cuentas (cuántos trabajadores, cuántos adelantos en curso): nunca personas ni montos.
//   · Toda acción queda en el historial (adelanto-quincena).
// ---------------------------------------------------------------------------
const ea = require('./endAdvance');

const ITEM = 'saas-advance';
const TABLE_KEY = 'adelanto-quincena';
const LEAVES = { toggle: 'controles::a0', settings: 'controles::a1' };
const MESSAGES = {
    ENABLED: 'Elige si «Adelanto de quincena» queda abierto o cerrado.', CAP_PCT: 'El tope va de 1 % a 50 % de la quincena, en números enteros.', COST_PCT: 'El costo va de 0 % a 10 % del adelanto, con máximo dos decimales.',
    MIN_PESOS: 'El mínimo va de $50 a $5,000, en múltiplos de $50.', NOTHING: 'No hay nada que cambiar.', FORBIDDEN: 'No tienes permiso para hacer esto.',
};

module.exports = function registerEndAdvanceAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endAdvance: adv, endOpportunities: opp } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user && req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso al Adelanto de quincena.' });
    const noLeaf = (res) => res.status(403).json({ code: 'FORBIDDEN', message: MESSAGES.FORBIDDEN });
    const fail = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.' });
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const settingsBody = (s) => ({ capPct: s.capPct, costPct: s.costBp / 100, minPesos: s.minPesos, stepPesos: ea.STEP_PESOS });
    const full = (req) => ({
        enabled: adv.isEnabled(), investEnabled: opp.isEnabled(), can: { toggle: can(req, 'toggle'), settings: can(req, 'settings') }, settings: settingsBody(adv.getSettings()), counts: adv.counts(),
        ranges: { capPct: ea.RANGES.capPct, costPct: [ea.RANGES.costBp[0] / 100, ea.RANGES.costBp[1] / 100], minPesos: ea.RANGES.minPesos, stepPesos: ea.STEP_PESOS }, defaults: settingsBody(ea.DEFAULTS),
    });
    const pctText = (n) => `${n} %`;
    const pesosText = (n) => `$${Number(n).toLocaleString('en-US')}`;

    app.get('/api/admin/advance', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(full(req));
    });
    // El interruptor global (apagado por omisión)
    app.put('/api/admin/advance/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'toggle')) return noLeaf(res);
        const wanted = (req.body || {}).enabled;
        if (typeof wanted !== 'boolean') return fail(res, 'ENABLED');
        const before = adv.isEnabled();
        const after = before === wanted ? before : adv.setEnabled(wanted);
        if (before !== after) logSaasChange(req, TABLE_KEY, 'mi-adv-switch', 'Adelanto de quincena', 'main.advFieldSwitch', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        noStore(res);
        res.json(full(req));
    });
    // Tope (% de la quincena), costo (% del adelanto) y mínimo: valores de ejemplo que SGN ajusta
    app.put('/api/admin/advance/settings', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'settings')) return noLeaf(res);
        const parsed = ea.readSettings(req.body);
        if (parsed.code) return fail(res, parsed.code);
        const before = adv.getSettings();
        const after = adv.setSettings(parsed.fields);
        if (before.capPct !== after.capPct) logSaasChange(req, TABLE_KEY, 'mi-adv-settings', 'Adelanto de quincena', 'main.advFieldCap', pctText(before.capPct), pctText(after.capPct), 'update');
        if (before.costBp !== after.costBp) logSaasChange(req, TABLE_KEY, 'mi-adv-settings', 'Adelanto de quincena', 'main.advFieldCost', pctText(before.costBp / 100), pctText(after.costBp / 100), 'update');
        if (before.minPesos !== after.minPesos) logSaasChange(req, TABLE_KEY, 'mi-adv-settings', 'Adelanto de quincena', 'main.advFieldMin', pesosText(before.minPesos), pesosText(after.minPesos), 'update');
        noStore(res);
        res.json(full(req));
    });
};

module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
module.exports.hasScreenFor = (getSaasUserGrants) => (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
