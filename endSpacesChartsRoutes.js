'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS · GRÁFICOS DE INICIO (2026-12-22): la ruta de solo lectura de la persona (GET /api/public/mi/space/overview?today=AAAA-MM-DD&period=month|3m|year).
// endSpacesRoutes.js la registra con UNA llamada y le pasa sus ayudantes (la puerta de Espacios: apagado => 403 SPACES_OFF, sin aviso aceptado => SPACES_CONSENT, sesión de persona). No escribe nada y no lleva nada
// en la URL salvo el día de hoy del aparato y el periodo (una palabra fija). Todo es de la PERSONA: solo sus espacios activos y solo SU parte; nunca el texto de un gasto ni los nombres de otras personas.
// ---------------------------------------------------------------------------
const kit = require('./endChartsKit');

module.exports = function registerEndSpacesChartsRoutes(app, { spaces, mid, personId }) {
    app.get('/api/public/mi/space/overview', ...mid(), (req, res) => {
        res.set('Cache-Control', 'no-store');
        const today = kit.readToday(req.query.today);
        const period = typeof req.query.period === 'string' ? req.query.period : '';
        const currency = (req.sp.fin.state && req.sp.fin.state.currency) || 'MXN';
        res.json(spaces.overview(personId(req), today, period, currency));
    });
};
