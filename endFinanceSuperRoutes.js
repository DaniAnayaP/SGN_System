'use strict';
// ---------------------------------------------------------------------------
// «Mi súper» (2027-01-01): /api/public/mi/fin/super. endFinanceRoutes.js las registra con UNA llamada y les pasa SU puerta (sesión de persona, servicio abierto y aviso aceptado).
// Aquí no se guarda ningún gasto: «Guardar en Gasto» usa la misma ruta de siempre (/fin/movements), así no se anota dos veces.
// ---------------------------------------------------------------------------
const ec = require('./endCustomers');

module.exports = function registerEndFinanceSuperRoutes(app, { fin, mid, midWrite, bad, personId }) {
    const sup = fin.sup;
    // lo de «Mi súper» en la proyección del mes: cuánto tenía pensado, cuánto lleva y qué renglones siguen sin pagar
    function foodOf(id, today) {
        const view = fin.proj.expenseView(id, today.slice(0, 7), today);
        const planned = view.planned.filter((p) => p.src === 'item' && p.cat === 'food');
        const sum = (list) => list.reduce((n, x) => n + x.cents, 0);
        const linked = new Set(planned.map((p) => p.key));
        // lo gastado: lo anotado en «Mi súper» más lo ligado a un renglón proyectado de súper
        const spent = view.spent.filter((r) => r.category === 'food' || linked.has(r.planKey));
        return { planned: sum(planned), spent: sum(spent), open: planned.filter((p) => !p.done).slice(0, 8).map((p) => ({ id: p.id, base: p.base, name: p.name, date: p.date, cents: p.cents })) };
    }
    const todayOf = (raw) => (typeof raw === 'string' && ec.isValidDate(raw) && Math.abs(Date.parse(raw) - Date.now()) < 3 * 86400000 ? raw : new Date().toISOString().slice(0, 10));

    app.get('/api/public/mi/fin/super', ...mid(), (req, res) => {
        const id = personId(req);
        const today = todayOf(req.query.today);
        res.json({ state: sup.get(id), food: foodOf(id, today), today });
    });
    app.put('/api/public/mi/fin/super', ...midWrite(), (req, res) => {
        const state = (req.body || {}).state;
        if (!state || typeof state !== 'object' || Array.isArray(state)) return bad(res, 'NOTHING');
        res.json({ state: sup.save(personId(req), state) });
    });
};
