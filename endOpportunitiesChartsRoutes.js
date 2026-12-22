'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · INVERSIONES · GRÁFICOS DE INICIO (2026-12-22): la ruta de solo lectura de la persona (GET /api/public/mi/opp/overview?period=month|3m|year&tz=…). endOpportunitiesRoutes.js la registra con UNA llamada y le pasa
// su puerta (la misma de todas las rutas de Inversiones: servicio apagado → 403 OPP_OFF), el núcleo de reglas y la base.
//   · Cuenta SOLO lo que la persona capturó: sus «Me interesa» (monto y estado). NUNCA calcula rendimientos ni vencimientos (no existen en lo capturado) ni da consejos: la app no es asesora y el dinero no pasa por ella.
//   · Todo es de la PERSONA y filtra por SU id (listInterestsOf). No escribe nada; lo único que viaja en la URL es el periodo (una palabra fija) y su zona horaria.
//   · aggregate() es PURA (filas adentro, números afuera) y se prueba sola (module.exports.aggregate).
// ---------------------------------------------------------------------------
const kit = require('./endSvcChartsKit');

const ACTIVE = ['interest', 'invited', 'invested'];     // lo que cuenta como «mi participación»; lo retirado y lo «no disponible» se cuenta aparte
const RANK = { interest: 1, invited: 2, invested: 3 };
const RISKS = ['low', 'medium', 'high'];
const MAX_ROWS = 20;

const empty = () => ({ n: 0, pesos: 0 });
function add(box, cents) { box.n += 1; box.pesos += Math.round(cents / 100); }

// interests: lo de listInterestsOf (con offerId, offerName, issuerName, amountCents, status, createdAt, updatedAt, handledAt) · riskOf: Map offerId → 'low'|'medium'|'high' · eo: endOpportunities (withdrawUntil, canWithdraw)
function aggregate({ interests, riskOf, eo, nowMs, tz, period }) {
    const today = kit.todayIn(tz, nowMs); const range = kit.rangeOf(period, today);
    const states = { interest: empty(), invited: empty(), invested: empty(), declined: empty(), withdrawn: empty() };
    const byOffer = new Map(); const byRisk = { low: empty(), medium: empty(), high: empty() }; const active = empty(); const withdrawable = [];
    const moves = { sent: empty(), withdrawn: empty(), invested: empty() };
    for (const i of interests) {
        if (!states[i.status]) continue;
        add(states[i.status], i.amountCents);
        if (kit.inRange(kit.localDay(tz, i.createdAt), range)) add(moves.sent, i.amountCents);
        if (i.status === 'withdrawn' && kit.inRange(kit.localDay(tz, i.updatedAt), range)) add(moves.withdrawn, i.amountCents);
        if (i.status === 'invested' && kit.inRange(kit.localDay(tz, i.handledAt || i.updatedAt), range)) add(moves.invested, i.amountCents);
        if (!ACTIVE.includes(i.status)) continue;
        add(active, i.amountCents);
        const risk = riskOf.get(i.offerId); if (byRisk[risk]) add(byRisk[risk], i.amountCents);
        let o = byOffer.get(i.offerId);
        if (!o) { o = { offerId: i.offerId, name: i.offerName, issuerName: i.issuerName, n: 0, pesos: 0, status: i.status }; byOffer.set(i.offerId, o); }
        o.n += 1; o.pesos += Math.round(i.amountCents / 100); if (RANK[i.status] > RANK[o.status]) o.status = i.status;
        if (eo.canWithdraw(i, nowMs)) {
            const until = eo.withdrawUntil(i.createdAt); const untilDay = kit.localDay(tz, until);
            withdrawable.push({ id: i.id, offerId: i.offerId, name: i.offerName, pesos: Math.round(i.amountCents / 100), until, untilDay, daysLeft: untilDay ? Math.max(0, kit.daysBetween(today, untilDay)) : 0 });
        }
    }
    withdrawable.sort((a, b) => (a.until < b.until ? -1 : a.until > b.until ? 1 : a.id - b.id));
    return {
        period, range, today, empty: interests.length === 0, states,
        active: { n: active.n, pesos: active.pesos, offers: byOffer.size },
        byOffer: [...byOffer.values()].sort((a, b) => b.pesos - a.pesos || a.name.localeCompare(b.name)).slice(0, MAX_ROWS),
        byRisk, withdrawable: withdrawable.slice(0, 5), moves,
    };
}

module.exports = function registerEndOpportunitiesChartsRoutes(app, { opp, eo, read, personId }) {
    app.get('/api/public/mi/opp/overview', ...read, (req, res) => {
        res.set('Cache-Control', 'no-store');
        const riskOf = new Map(opp.listOffers().map((o) => [o.id, o.risk]));
        res.json(aggregate({ interests: opp.listInterestsOf(personId(req)), riskOf, eo, nowMs: Date.now(), tz: kit.tzOf(req.query.tz), period: kit.periodOf(req.query.period) }));
    });
};
module.exports.aggregate = aggregate;
module.exports.RISKS = RISKS;
