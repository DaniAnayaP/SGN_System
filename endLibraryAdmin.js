'use strict';
// ---------------------------------------------------------------------------
// «Mi biblioteca y Análisis» (Daniel, 2026-12-24). Las rutas del EQUIPO DE SGN (/api/admin/biblioteca*) de su pantalla (Admin-Biblioteca.html, grupo UMBRAL). server.js las registra con UNA llamada.
//   · Cuatro interruptores, todos CERRADOS de fábrica: Mi biblioteca (lo compartido), Espacio propio, Análisis y «Compartir con alguien de fuera» (los negocios).
//   · Ver la pantalla = tener cualquier hoja de «Mi biblioteca» (saas-biblioteca) en el árbol de Equipo SaaS; el administrador principal siempre. Abrir o cerrar pide su hoja (tabla::a0).
//   · El precio, el plan y el mes de prueba de cada servicio se capturan en su «Cobro del servicio». Esta pantalla no muestra personas, archivos ni nombres.
//   · Toda acción queda en el historial de su tabla (biblioteca-saas).
// ---------------------------------------------------------------------------
const ITEM = 'saas-biblioteca';
const TABLE_KEY = 'biblioteca-saas';
const LEAF = 'tabla::a0';
const PARTS = {
    library: 'Mi biblioteca (lo compartido)',
    storage: 'Espacio propio',
    analysis: 'Análisis (crear reportes)',
    outside: 'Compartir con alguien de fuera (negocios)',
};

module.exports = function registerEndLibraryAdmin(app, deps) {
    const { requireAuth, requireAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, endLibrary: lib } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' }, keyGenerator: (req) => `u${req.user.sub}` });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const canToggle = (req) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAF);
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a Mi biblioteca y Análisis.' });
    const parts = () => Object.keys(PARTS).map((key) => ({ key, enabled: lib.isOn(key) }));

    app.get('/api/admin/biblioteca', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        res.set('Cache-Control', 'no-store');
        return res.json({ parts: parts(), can: { toggle: canToggle(req) } });
    });
    app.put('/api/admin/biblioteca/switch', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!canToggle(req)) return res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes permiso para hacer esto.' });
        const { part, enabled } = req.body || {};
        if (!Object.prototype.hasOwnProperty.call(PARTS, part) || typeof enabled !== 'boolean') return res.status(400).json({ code: 'FIELDS', message: 'No se pudo guardar: llegó algo que no se conoce.' });
        const before = lib.isOn(part);
        const after = before === enabled ? before : lib.setOn(part, enabled);
        if (before !== after) logSaasChange(req, TABLE_KEY, `lib-${part}`, PARTS[part], 'main.colLibState', before ? 'Abierto' : 'Cerrado', after ? 'Abierto' : 'Cerrado', 'update');
        res.set('Cache-Control', 'no-store');
        return res.json({ parts: parts() });
    });
    return { TABLE_KEY };
};
module.exports.TABLE_KEY = TABLE_KEY;
module.exports.ITEM = ITEM;
