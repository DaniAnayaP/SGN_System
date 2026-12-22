'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · FACTURAS para personas · GRÁFICOS DE INICIO (2026-12-22): la ruta de solo lectura de la persona (GET /api/public/mi/inv/overview?period=month|3m|year). endInvoicesRoutes.js la registra con UNA llamada y le pasa
// sus ayudantes (sesión de persona, puerta del interruptor global y de la llave de cifrado). Todo es de la PERSONA y filtra por SU id; con Facturas apagada contesta 403 INV_OFF, sin llave de cifrado 503, como el resto.
// No escribe nada y no lleva nada en la URL salvo el periodo (una palabra fija). Los nombres de negocio salen descifrados SOLO para su dueña.
// ---------------------------------------------------------------------------
module.exports = function registerEndInvoicesChartsRoutes(app, { inv, mid, personId, todayFor }) {
    app.get('/api/public/mi/inv/overview', ...mid, (req, res) => {
        const period = typeof req.query.period === 'string' ? req.query.period : '';
        res.set('Cache-Control', 'no-store');
        const scope = typeof req.query.scope === 'string' ? req.query.scope : ''; const entity = /^\d{1,12}$/.test(String(req.query.entity || '')) ? Number(req.query.entity) : 0; // el inicio por ámbito (Personal · Mi negocio · Empresa) o por empresa
        res.json(inv.overview(personId(req), todayFor(req), period, { scope, entityId: entity }));
    });
};
