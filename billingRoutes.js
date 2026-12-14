'use strict';
// ---------------------------------------------------------------------------
// COBRO, PIEZA 2 (Daniel, 2026-12-13): las rutas de la LISTA DE PRECIOS (pantalla «Lista de precios» de SGN, Servicio a Cliente › Preparar) y del ESTADO DE CUENTA mensual de un negocio.
// server.js las registra con UNA llamada. Los datos y el cálculo viven en billingDb.js.
//
//   · Ver la pantalla «Lista de precios» = tener cualquier hoja de saas-prices en el árbol de Equipo SaaS; el administrador principal siempre. Cada acción pide SU hoja (el servidor la revisa igual
//     que la pantalla, que enseña el botón bloqueado, no oculto). Hojas por posición en SaasAdminCatalog.js (NO cambiar el orden): tabla::a0 cambiar el precio de un apartado · a1 cambiar la moneda de la
//     lista · a2 cambiar la cuota por cliente final · a3 cambiar quién les cobra a los clientes finales («Cobra SGN» / «Cobra el negocio», pieza 3) · a4 cambiar el porcentaje de SGN (pieza 3). Lo nuevo va al final.
//   · El estado de cuenta de UN negocio, para SGN: la hoja tabla::ta10 de Nuestros Clientes (saas-clients). Para el negocio: SOLO su administración, de SU compañía (nunca recibe un id de compañía).
//   · Nada de aquí guarda tarjetas ni mueve dinero: solo calcula lo que se le cobrará al negocio. SGN ve cuántos clientes finales hay, nunca quiénes.
//   · Todo cambio queda en el historial de su tabla (lista-precios). Las respuestas llevan `code`; la pantalla pone el texto en el idioma de la persona.
// ---------------------------------------------------------------------------
const ITEM = 'saas-prices';
const TABLE_KEY = 'lista-precios';
const LEAVES = { price: 'tabla::a0', currency: 'tabla::a1', finalFee: 'tabla::a2', finalMode: 'tabla::a3', sgnPercent: 'tabla::a4' };
// Cómo se anota cada modo en el historial (el texto que lee la persona)
const MODE_TEXT = { sgn: 'Cobra SGN', biz: 'Cobra el negocio' };
const CLIENTS_ITEM = 'saas-clients';
const STATEMENT_LEAF = 'tabla::ta10';
const MESSAGES = {
    PRICE: 'El precio debe ser un número de 0 a 1,000,000,000 con centavos como máximo (0 = sin definir).',
    KEY: 'Ese apartado no existe en la lista.',
    CURRENCY: 'La moneda debe ser MXN o USD.',
    FEE: 'La cuota debe ser un número de 0 a 1,000,000,000 con centavos como máximo (0 = sin definir).',
    MODE: 'Elige quién les cobra a los clientes finales: SGN o el negocio.',
    PERCENT: 'El porcentaje debe ser un número de 0 a 100 con 2 decimales como máximo (0 = sin definir).',
    MONTH: 'El mes debe tener la forma AAAA-MM y no puede ser un mes que todavía no llega.',
    NOT_FOUND: 'No se encontró esa compañía.',
    FORBIDDEN: 'No tienes permiso para hacer esto.',
};

module.exports = function registerBillingRoutes(app, deps) {
    const { requireAuth, requireAdmin, requireClientAdmin, rateLimit, getSaasUserGrants, hasSaasGrant, logSaasChange, labelOf, getClientById, billing } = deps;
    const writeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false, message: { code: 'RATE_LIMIT', message: 'Demasiadas acciones seguidas. Espera un momento.' } });
    const hasScreen = (req) => !!req.user.isSaasSuperAdmin || getSaasUserGrants(req.user.sub).some((g) => g.itemId === ITEM);
    const can = (req, key) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), ITEM, LEAVES[key]);
    const canStatement = (req) => !!req.user.isSaasSuperAdmin || hasSaasGrant(getSaasUserGrants(req.user.sub), CLIENTS_ITEM, STATEMENT_LEAF);
    const fail = (res, code, status = 400) => res.status(status).json({ code, message: MESSAGES[code] || 'No se pudo completar.' });
    const noScreen = (res) => res.status(403).json({ code: 'FORBIDDEN', message: 'No tienes acceso a la Lista de precios.' });
    const noLeaf = (res) => fail(res, 'FORBIDDEN', 403);
    const noStore = (res) => res.set('Cache-Control', 'no-store');
    const full = (req) => ({
        ...billing.getSettings(),
        currencies: billing.CURRENCIES,
        modes: billing.FINAL_MODES,
        maxMoney: billing.MAX_MONEY,
        maxPercent: billing.MAX_PERCENT,
        items: billing.listPrices(),
        can: Object.fromEntries(Object.keys(LEAVES).map((k) => [k, can(req, k)])),
    });
    const changedBy = (req) => deps.changedByLabel(req);
    const logChange = (req, recordId, recordLabel, fieldKey, oldValue, newValue) => logSaasChange(req, TABLE_KEY, recordId, recordLabel, fieldKey, String(oldValue), String(newValue), 'update');

    app.get('/api/admin/price-list', requireAuth, requireAdmin, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        noStore(res);
        res.json(full(req));
    });
    // El precio de UN apartado (0 = sin definir). Solo guarda y anota si de verdad cambió.
    app.put('/api/admin/price-list/item/:key', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'price')) return noLeaf(res);
        const key = String(req.params.key || '');
        if (!billing.isModuleKey(key)) return fail(res, 'KEY');
        if (billing.cleanMoney((req.body || {}).price) === null) return fail(res, 'PRICE');
        const out = billing.setPrice(key, req.body.price, changedBy(req));
        if (out && out.before !== out.after) {
            const item = billing.listPrices().find((i) => i.key === key);
            logChange(req, key, labelOf(item.labelKey), 'admin.priceFieldPrice', out.before, out.after);
        }
        noStore(res);
        res.json({ item: billing.listPrices().find((i) => i.key === key) });
    });
    app.put('/api/admin/price-list/currency', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'currency')) return noLeaf(res);
        const currency = (req.body || {}).currency;
        if (!billing.CURRENCIES.includes(currency)) return fail(res, 'CURRENCY');
        const out = billing.setCurrency(currency, changedBy(req));
        if (out && out.before !== out.after) logChange(req, 'settings-currency', labelOf('admin.priceSettingsLabel'), 'admin.priceFieldCurrency', out.before, out.after);
        noStore(res);
        res.json({ currency: billing.getSettings().currency });
    });
    app.put('/api/admin/price-list/final-fee', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'finalFee')) return noLeaf(res);
        if (billing.cleanMoney((req.body || {}).fee) === null) return fail(res, 'FEE');
        const out = billing.setFinalCustomerFee(req.body.fee, changedBy(req));
        if (out && out.before !== out.after) logChange(req, 'settings-final-fee', labelOf('admin.priceSettingsLabel'), 'admin.priceFieldFinalFee', out.before, out.after);
        noStore(res);
        res.json({ finalCustomerFee: billing.getSettings().finalCustomerFee });
    });
    // Pieza 3: quién les cobra a los clientes finales. «Cobra SGN» (de fábrica) = la cuota fija de arriba; «Cobra el negocio» = SGN se queda el porcentaje de lo que el negocio registró como cobrado.
    app.put('/api/admin/price-list/final-mode', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'finalMode')) return noLeaf(res);
        const mode = (req.body || {}).mode;
        if (!billing.FINAL_MODES.includes(mode)) return fail(res, 'MODE');
        const out = billing.setFinalMode(mode, changedBy(req));
        if (out && out.before !== out.after) logChange(req, 'settings-final-mode', labelOf('admin.priceSettingsLabel'), 'admin.priceFieldFinalMode', MODE_TEXT[out.before], MODE_TEXT[out.after]);
        noStore(res);
        res.json({ finalMode: billing.getSettings().finalMode });
    });
    // Pieza 3: el porcentaje de SGN (decisión D; la cifra es de Daniel: nace en 0 = «sin definir»). Solo cuenta en el modo «Cobra el negocio».
    app.put('/api/admin/price-list/sgn-percent', requireAuth, requireAdmin, writeLimiter, (req, res) => {
        if (!hasScreen(req)) return noScreen(res);
        if (!can(req, 'sgnPercent')) return noLeaf(res);
        if (billing.cleanPercent((req.body || {}).percent) === null) return fail(res, 'PERCENT');
        const out = billing.setSgnPercent(req.body.percent, changedBy(req));
        if (out && out.before !== out.after) logChange(req, 'settings-sgn-percent', labelOf('admin.priceSettingsLabel'), 'admin.priceFieldSgnPercent', out.before, out.after);
        noStore(res);
        res.json({ sgnPercent: billing.getSettings().sgnPercent });
    });

    // El estado de cuenta de UNA compañía, visto por SGN (la hoja «Estado de cuenta» de Nuestros Clientes).
    app.get('/api/admin/clients/:id/statement', requireAuth, requireAdmin, (req, res) => {
        if (!canStatement(req)) return noLeaf(res);
        const clientId = Number(req.params.id);
        if (!Number.isInteger(clientId) || clientId < 1 || !getClientById(clientId)) return fail(res, 'NOT_FOUND', 404);
        const month = req.query.month === undefined || req.query.month === '' ? billing.currentMonth() : String(req.query.month);
        const result = billing.statement(clientId, month);
        if (!result) return fail(res, 'MONTH');
        noStore(res);
        res.json({ statement: result, months: billing.listMonths(clientId) });
    });

    // El estado de cuenta de la compañía de quien pregunta: SOLO su administración y SIEMPRE la suya (el id sale de la sesión, nunca de la petición).
    app.get('/api/business/me/statement', requireAuth, requireClientAdmin, (req, res) => {
        const month = req.query.month === undefined || req.query.month === '' ? billing.currentMonth() : String(req.query.month);
        const result = billing.statement(req.user.clientId, month);
        if (!result) return fail(res, 'MONTH');
        noStore(res);
        res.json({ statement: result, months: billing.listMonths(req.user.clientId) });
    });

    app.use(['/api/admin/price-list', '/api/admin/clients/:id/statement', '/api/business/me/statement'], (err, req, res, next) => { // eslint-disable-line no-unused-vars
        if (res.headersSent) return;
        if (!(err && (err.status === 400 || err.status === 413))) console.error('[cobro] error inesperado:', err && err.stack ? err.stack : err);
        res.status(err && (err.status === 400 || err.status === 413) ? err.status : 500).json({ code: 'ERROR' });
    });
    return { hasScreen, TABLE_KEY };
};
