'use strict';
// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · PRÉSTAMOS · GRÁFICOS DE INICIO (2026-12-22): la ruta de solo lectura de la persona (GET /api/public/mi/loan/overview?period=month|3m|year&tz=…). endLoanRoutes.js la registra con UNA llamada ANTES de
// «/loan/:id» (si no, «overview» se leería como un número de préstamo) y le pasa su puerta (la de todas las rutas de Préstamos: servicio apagado → 403 LOAN_OFF), la base y su calendario de cuotas.
//   · Cuenta SOLO lo que ya está capturado: el saldo, lo pagado y las cuotas que SGN anotó. La app no mueve dinero ni confirma pagos: el calendario es una guía (por eso lo pasado se llama «Fecha ya pasada»);
//     nada de «pagar ahora», nada de tarjetas, nada de intereses nuevos calculados aquí.
//   · Todo es de la PERSONA y filtra por SU id. No escribe nada (ni siquiera el barrido de solicitudes vencidas); lo único que viaja en la URL es el periodo (una palabra fija) y su zona horaria.
//   · aggregate() es PURA (filas adentro, números afuera) y se prueba sola (module.exports.aggregate).
// ---------------------------------------------------------------------------
const kit = require('./endSvcChartsKit');

const PRE = ['requested', 'review', 'approved'];        // todavía no hay dinero depositado
const OPEN = ['deposited', 'current', 'late'];          // ya se depositó y falta pagar
const MAX_REQUESTS = 50;
const empty = () => ({ n: 0, pesos: 0 });
const add = (box, pesos) => { box.n += 1; box.pesos += Math.round(Number(pesos) || 0); };

// requests: lo de listRequestsOfPerson (mapRequest) · paymentsOf(id) → [{ amountPesos, paidOn }] · scheduleOf(r) → { schedule: [{ n, dueOn, pesos, paid }], next }
function aggregate({ requests, paymentsOf, scheduleOf, nowMs, tz, period }) {
    const today = kit.todayIn(tz, nowMs); const range = kit.rangeOf(period, today);
    const history = { paid: empty(), active: empty(), rejected: empty(), cancelled: empty() };
    const moves = { asked: empty(), payments: empty(), closed: empty() };
    let paidTotal = 0; let live = null;
    for (const r of requests) {
        const kind = r.status === 'paid' ? 'paid' : r.status === 'rejected' ? 'rejected' : r.status === 'cancelled' ? 'cancelled' : 'active';
        add(history[kind], r.amountPesos);
        paidTotal += Math.max(0, Number(r.paidPesos) || 0);
        if (kit.inRange(kit.localDay(tz, r.requestedAt), range)) add(moves.asked, r.amountPesos);
        if (r.status === 'paid' && kit.inRange(kit.localDay(tz, r.closedAt), range)) add(moves.closed, r.amountPesos);
        if (OPEN.includes(r.status) || r.paidPesos > 0) for (const p of paymentsOf(r.id)) if (kit.inRange(String(p.paidOn || '').slice(0, 10), range)) add(moves.payments, p.amountPesos);
        if (!live && (PRE.includes(r.status) || OPEN.includes(r.status))) live = r; // la lista viene de la más nueva a la más vieja: la vigente es una sola
    }
    let current = null;
    if (live) {
        const total = Math.max(0, live.totalPesos); const paid = Math.min(total, Math.max(0, live.paidPesos));
        current = { id: live.id, status: live.status, allyName: live.allyName, amountPesos: live.amountPesos, totalPesos: total, paidPesos: paid, remainingPesos: Math.max(0, total - paid), pctPaid: total > 0 ? Math.round(paid / total * 100) : 0, terms: live.terms, depositOn: live.depositOn || '', lateCount: live.lateCount || 0, inProcess: PRE.includes(live.status), cuotas: null, next: null };
        if (OPEN.includes(live.status) && live.depositOn) {
            const sched = scheduleOf(live).schedule || [];
            const cuotas = { total: sched.length, paid: empty(), pending: empty(), overdue: empty() };
            for (const s of sched) { if (s.paid) add(cuotas.paid, s.pesos); else if (s.dueOn && s.dueOn < today) add(cuotas.overdue, s.pesos); else add(cuotas.pending, s.pesos); }
            const nx = sched.find((s) => !s.paid) || null;
            current.cuotas = cuotas;
            current.next = nx ? { n: nx.n, dueOn: nx.dueOn, pesos: nx.pesos, days: nx.dueOn ? kit.daysBetween(today, nx.dueOn) : 0, overdue: !!nx.dueOn && nx.dueOn < today } : null;
        }
    }
    return { period, range, today, empty: requests.length === 0, current, history, totals: { paidPesos: paidTotal, loans: requests.length }, moves };
}

module.exports = function registerEndLoanChartsRoutes(app, { loan, read, personId, scheduleBody }) {
    app.get('/api/public/mi/loan/overview', ...read, (req, res) => {
        res.set('Cache-Control', 'no-store');
        res.json(aggregate({ requests: loan.listRequestsOfPerson(personId(req), MAX_REQUESTS), paymentsOf: (id) => loan.listPaymentsOf(id), scheduleOf: scheduleBody, nowMs: Date.now(), tz: kit.tzOf(req.query.tz), period: kit.periodOf(req.query.period) }));
    });
};
module.exports.aggregate = aggregate;
