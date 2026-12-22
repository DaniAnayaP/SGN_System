// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · PRÉSTAMOS · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiLoanCharts (y module.exports para las pruebas de Node). mi-ln.js lo arma con lo que necesita (textos, API, pintado) y lo muestra arriba de la pantalla de Préstamos.
//   · MUESTRA SOLO LO QUE YA ESTÁ CAPTURADO: el saldo, lo pagado y las cuotas que SGN anotó. NADA de «pagar ahora», sin tarjetas, sin mover dinero y sin intereses nuevos: la app no confirma pagos, el calendario es una guía
//     (por eso una cuota que ya pasó se llama «Fecha ya pasada», con icono y palabra, rayada, nunca solo en rojo).
//   · Las piezas de dibujo son las compartidas (mi-svc-charts.js). SIN préstamos no se grafican ceros: se invita a pedir el primero (la oferta de siempre queda debajo).
//   · Los datos vienen de UNA lectura: GET /api/public/mi/loan/overview?period=…&tz=… (endLoanChartsRoutes.js). El saldo, las cuotas y el historial son de HOY y de todo lo capturado; el periodo (este mes · 3 meses · año) solo
//     mueve «Movimientos del periodo».
//   · «Indagar»: tocar una cifra o el próximo pago lleva a la tarjeta del préstamo con su calendario (callback goCurrent de mi-ln.js); tocar un grupo del historial deja abajo solo esos préstamos (goHistory).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const KINDS = ['paid', 'active', 'rejected', 'cancelled'];     // cómo ha terminado cada préstamo (las claves del servidor)
const HIST_COLOR = { paid: 'gg', active: 'bl', rejected: 'sf', cancelled: 'sf' };
const HIST_ICON = { paid: 'check', active: 'hourglass', rejected: 'ban', cancelled: 'ban' };

const TXT = {
    es: {
        lnc_how: 'Cómo vas con tu préstamo', lnc_left: 'Saldo pendiente', lnc_of_total: 'de {total} · llevas pagado {paid}', lnc_ring_word: 'pagado', lnc_ring_aria: 'El {p} por ciento del préstamo ya está pagado',
        lnc_st_deposited: 'Depositado', lnc_st_current: 'Al corriente', lnc_st_late: 'Con atraso',
        lnc_cuotas_sub: '{paid} de {total} cuotas pagadas', lnc_c_paid: 'Pagadas', lnc_c_pending: 'Por pagar', lnc_c_overdue: 'Fecha ya pasada', lnc_tap_tiles: 'Toca una cifra para ver tu calendario de cuotas',
        lnc_next_title: 'Próximo pago', lnc_next_cuota: 'Cuota {n} de {total}', lnc_next_0: 'Hoy toca esta cuota', lnc_next_1: 'Es mañana', lnc_next_n: 'En {n} días', lnc_late_1: 'Fecha ya pasada: hace 1 día', lnc_late_n: 'Fecha ya pasada: hace {n} días',
        lnc_next_note: 'El calendario es una guía: SGN anota tus pagos cuando tu aliado los confirma. Aquí no se paga.', lnc_tap_next: 'Toca el pago para ver tu calendario',
        lnc_hist_title: 'Tus préstamos', lnc_hist_sub: 'Cómo ha terminado cada uno', lnc_h_paid: 'Pagados', lnc_h_active: 'En curso', lnc_h_rejected: 'Rechazados', lnc_h_cancelled: 'Cancelados',
        lnc_loan_one: '{n} préstamo', lnc_loan_many: '{n} préstamos', lnc_total_paid: 'Total pagado en tus préstamos: {n}', lnc_tap_hist: 'Toca un grupo para ver esos préstamos abajo',
        lnc_filter_on: 'Mostrando: {s}', lnc_filter_clear: 'Ver todos', lnc_filter_none: 'No hay préstamos en ese grupo.',
        lnc_mv_title: 'Movimientos del periodo', lnc_mv_note: 'Lo pedido y lo pagado dentro de estas fechas.', lnc_mv_asked: 'Préstamos pedidos', lnc_mv_payments: 'Pagos anotados', lnc_mv_closed: 'Préstamos pagados por completo', lnc_mv_none: 'No hubo movimientos en este periodo. Prueba con otro.',
        lnc_th_what: 'Qué', lnc_th_n: 'Cantidad', lnc_th_amount: 'Monto', lnc_th_state: 'Estado', lnc_th_cuotas: 'Cuotas', lnc_n_one: '{n} cuota', lnc_n_many: '{n} cuotas',
        lnc_empty_title: 'Aquí verás cómo vas con tus préstamos.', lnc_empty_body: 'Cuando tengas un préstamo verás cuánto te falta por pagar, cuándo toca tu siguiente cuota y cómo van los demás.',
        lnc_legal: 'Este panel solo muestra lo que SGN tiene anotado de tus préstamos. No mueve dinero: los pagos se hacen con tu aliado, fuera de esta app.',
        // Modo ayuda (mi-help.js los enlaza por su data-act: BY_ACT['ln-ic-…'] = 'ln_ic_…')
        m_ln_ic_go: 'Te lleva a la tarjeta de tu préstamo, con su calendario de cuotas.', m_ln_ic_go_e: 'Quieres ver qué cuota sigue y cuáles ya van pagadas.',
        m_ln_ic_hist: 'Deja abajo solo los préstamos de ese grupo.', m_ln_ic_hist_e: 'Tocas «Pagados» y ves los que ya terminaste.',
        m_ln_ic_clear: 'Quita el filtro y vuelve a mostrar todos tus préstamos.', m_ln_ic_clear_e: 'Ya viste los pagados y quieres ver todos.',
        m_ln_ic_period: 'Cambia el periodo de «Movimientos»: este mes, 3 meses o el año.', m_ln_ic_period_e: 'Quieres ver cuántos pagos se anotaron en el año.',
        m_ln_ic_table: 'Muestra u oculta las mismas cifras del gráfico en una tabla.', m_ln_ic_table_e: 'Para leer cada monto con calma.',
    },
    en: {
        lnc_how: 'How your loan is doing', lnc_left: 'Balance left', lnc_of_total: 'of {total} · you have paid {paid}', lnc_ring_word: 'paid', lnc_ring_aria: '{p} percent of the loan is already paid',
        lnc_st_deposited: 'Deposited', lnc_st_current: 'Up to date', lnc_st_late: 'Late',
        lnc_cuotas_sub: '{paid} of {total} installments paid', lnc_c_paid: 'Paid', lnc_c_pending: 'To pay', lnc_c_overdue: 'Date has passed', lnc_tap_tiles: 'Tap a figure to see your installment calendar',
        lnc_next_title: 'Next payment', lnc_next_cuota: 'Installment {n} of {total}', lnc_next_0: 'This installment is due today', lnc_next_1: 'It is tomorrow', lnc_next_n: 'In {n} days', lnc_late_1: 'Date has passed: 1 day ago', lnc_late_n: 'Date has passed: {n} days ago',
        lnc_next_note: 'The calendar is a guide: SGN records your payments when your lender confirms them. You do not pay here.', lnc_tap_next: 'Tap the payment to see your calendar',
        lnc_hist_title: 'Your loans', lnc_hist_sub: 'How each one ended up', lnc_h_paid: 'Paid off', lnc_h_active: 'In progress', lnc_h_rejected: 'Rejected', lnc_h_cancelled: 'Cancelled',
        lnc_loan_one: '{n} loan', lnc_loan_many: '{n} loans', lnc_total_paid: 'Total paid on your loans: {n}', lnc_tap_hist: 'Tap a group to see those loans below',
        lnc_filter_on: 'Showing: {s}', lnc_filter_clear: 'See all', lnc_filter_none: 'There are no loans in that group.',
        lnc_mv_title: 'Movements of the period', lnc_mv_note: 'What was requested and paid within these dates.', lnc_mv_asked: 'Loans requested', lnc_mv_payments: 'Payments recorded', lnc_mv_closed: 'Loans paid off completely', lnc_mv_none: 'There were no movements in this period. Try another one.',
        lnc_th_what: 'What', lnc_th_n: 'Count', lnc_th_amount: 'Amount', lnc_th_state: 'Status', lnc_th_cuotas: 'Installments', lnc_n_one: '{n} installment', lnc_n_many: '{n} installments',
        lnc_empty_title: 'Here you will see how your loans are doing.', lnc_empty_body: 'When you have a loan you will see how much is left to pay, when your next installment is due and how the others went.',
        lnc_legal: 'This panel only shows what SGN has recorded about your loans. It does not move money: payments are made with your lender, outside this app.',
        // Help mode (mi-help.js links them by data-act: BY_ACT['ln-ic-…'] = 'ln_ic_…')
        m_ln_ic_go: 'Takes you to the card of your loan, with its installment calendar.', m_ln_ic_go_e: 'You want to see which installment is next and which ones are paid.',
        m_ln_ic_hist: 'Leaves below only the loans of that group.', m_ln_ic_hist_e: 'You tap “Paid off” and see the ones you already finished.',
        m_ln_ic_clear: 'Removes the filter and shows all your loans again.', m_ln_ic_clear_e: 'You saw the paid ones and want to see them all.',
        m_ln_ic_period: 'Changes the period of “Movements”: this month, 3 months or the year.', m_ln_ic_period_e: 'You want to see how many payments were recorded this year.',
        m_ln_ic_table: 'Shows or hides the same figures of the chart as a table.', m_ln_ic_table_e: 'To read each amount calmly.',
    },
};

// ---------------------------------------------------------------- piezas puras (se prueban solas)
// La frase de «cuándo toca»: { key, params, late }. days negativo = la fecha ya pasó.
function whenKey(days) {
    if (days < 0) return days === -1 ? { key: 'lnc_late_1', params: {}, late: true } : { key: 'lnc_late_n', params: { n: -days }, late: true };
    if (days === 0) return { key: 'lnc_next_0', params: {}, late: false };
    if (days === 1) return { key: 'lnc_next_1', params: {}, late: false };
    return { key: 'lnc_next_n', params: { n: days }, late: false };
}
// Los grupos del historial que SÍ tienen préstamos (nada de filas en cero), con su porcentaje de la cantidad repartido para que sume 100
function histRows(history, pure) {
    const list = KINDS.filter((k) => history[k] && history[k].n > 0).map((k) => ({ kind: k, n: history[k].n, pesos: history[k].pesos }));
    const pcts = pure.splitPercents(list.map((x) => x.n));
    return list.map((x, i) => ({ ...x, pct: pcts[i] }));
}

// ---------------------------------------------------------------- el módulo que usa mi-ln.js
// C = { money(pesos), tz(), goCurrent(), goHistory(kind) }
function MiLoanCharts(H, C) {
    const K = (typeof window !== 'undefined' && window.MiSvcCharts) || require('./mi-svc-charts.js');
    const { T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const ST = { period: 'month', data: null, error: false, periodErr: false, busy: false, seq: 0, open: {} };
    const k = K.kit(H, 'ln-ic', ST); const P = K.pure;
    const loanTxt = (n) => T(n === 1 ? 'lnc_loan_one' : 'lnc_loan_many', { n });
    const cuotaTxt = (n) => T(n === 1 ? 'lnc_n_one' : 'lnc_n_many', { n });

    // ---- bloque 1: cómo vas (anillo + saldo + cuotas). Solo con un préstamo ya depositado: antes, sus pasos están en la tarjeta de siempre
    function hero(d) {
        const c = d.current;
        if (!c || c.inProcess) return '';
        const status = c.status === 'late' ? `<span class="sc-st bad">${k.ic('clock')}${esc(T('lnc_st_late'))}</span>` : c.status === 'current' ? `<span class="sc-st">${k.ic('check')}${esc(T('lnc_st_current'))}</span>` : `<span class="sc-st">${esc(T('lnc_st_deposited'))}</span>`;
        const right = `<div class="sc-rt"><small>${esc(T('lnc_left'))}</small><div class="sc-big">${esc(C.money(c.remainingPesos))}</div>${status}<span class="sc-mu">${esc(T('lnc_of_total', { total: C.money(c.totalPesos), paid: C.money(c.paidPesos) }))}</span></div>`;
        const cu = c.cuotas;
        let cuotas = '';
        if (cu && cu.total) {
            const parts = [['g', cu.paid.pesos], ['b', cu.pending.pesos], ['a', cu.overdue.pesos]];
            const tiles = [
                { kind: 'g', icon: 'check', label: T('lnc_c_paid'), n: cu.paid.n, amount: k.cp(cu.paid.pesos), value: 'current' },
                { kind: 'b', icon: 'hourglass', label: T('lnc_c_pending'), n: cu.pending.n, amount: k.cp(cu.pending.pesos), value: 'current' },
                { kind: 'r', icon: 'clock', label: T('lnc_c_overdue'), n: cu.overdue.n, amount: k.cp(cu.overdue.pesos), value: 'current', bad: true },
            ].filter((t) => t.n > 0).map((t) => k.tile(t)).join('');
            cuotas = `<p class="sc-mu">${esc(T('lnc_cuotas_sub', { paid: cu.paid.n, total: cu.total }))}</p>${k.stack(parts, 100)}${k.legend([['gg', T('lnc_c_paid')], ['bl', T('lnc_c_pending')], ...(cu.overdue.n ? [['at', T('lnc_c_overdue')]] : [])])}<div class="sc-fi">${tiles}</div>${k.hint(T('lnc_tap_tiles'))}`;
        }
        return k.card(T('lnc_how'), `<div class="sc-rh">${k.ring(c.pctPaid, T('lnc_ring_word'), T('lnc_ring_aria', { p: c.pctPaid }))}${right}</div>${cuotas}`, 'sc-hero');
    }

    // ---- bloque 2: próximo pago (con su fecha; lo pasado, con icono y palabra)
    function next(d) {
        const c = d.current; if (!c || !c.next) return '';
        const n = c.next; const w = whenKey(n.days); const day = P.dayLabel(n.dueOn, H.locale()); const [dd, mm] = day.split(' ');
        const txt = T(w.key, w.params);
        const row = `<li><button type="button" class="sc-dr${w.late ? ' bad' : ''}" data-act="ln-ic-go" data-value="current" aria-label="${esc(`${T('lnc_next_cuota', { n: n.n, total: c.cuotas ? c.cuotas.total : c.terms })} · ${day} · ${txt} · ${k.cp(n.pesos)}`)}"><span class="sc-dd"><b>${esc(dd || '')}</b><small>${esc(mm || '')}</small></span><span class="sc-dt"><b>${esc(T('lnc_next_cuota', { n: n.n, total: c.cuotas ? c.cuotas.total : c.terms }))}</b><small>${w.late ? `<span class="sc-st bad">${k.ic('clock')}${esc(txt)}</span>` : esc(txt)}</small></span><span class="sc-dv">${esc(C.money(n.pesos))}</span></button></li>`;
        return k.card(T('lnc_next_title'), `<ul class="sc-dl">${row}</ul>${k.hint(T('lnc_tap_next'))}${k.note(T('lnc_next_note'), 'shield')}`);
    }

    // ---- bloque 3: tus préstamos, por cómo han terminado
    function history(d) {
        const rows = histRows(d.history, P); const finished = rows.filter((r) => r.kind !== 'active');
        if (!finished.length) return '';
        const max = Math.max(...rows.map((r) => r.n));
        const html = rows.map((r) => k.row({
            label: `${k.ic(HIST_ICON[r.kind], r.kind === 'paid' ? 'sc-g' : r.kind === 'active' ? 'sc-b' : 'sc-ni')}${esc(T(`lnc_h_${r.kind}`))}`, value: loanTxt(r.n), width: P.barWidth(r.n, max, 6), cls: HIST_COLOR[r.kind],
            sub: esc(C.money(r.pesos)), attrs: ` data-act="${r.kind === 'active' ? 'ln-ic-go' : 'ln-ic-hist'}" data-value="${r.kind === 'active' ? 'current' : r.kind}"`, aria: `${T(`lnc_h_${r.kind}`)}: ${loanTxt(r.n)} · ${C.money(r.pesos)}`,
        })).join('');
        const total = d.totals.paidPesos > 0 ? `<p class="sc-mu">${esc(T('lnc_total_paid', { n: C.money(d.totals.paidPesos) }))}</p>` : '';
        const table = k.table('hist', [T('lnc_th_state'), T('lnc_th_n'), T('lnc_th_amount')], rows.map((r) => [esc(T(`lnc_h_${r.kind}`)), r.n, esc(C.money(r.pesos))]));
        return k.card(T('lnc_hist_title'), `<p class="sc-sub">${esc(T('lnc_hist_sub'))}</p>${html}${total}${k.hint(T('lnc_tap_hist'))}${table}`);
    }

    // ---- bloque 4: movimientos del periodo (con su selector)
    function moves(d) {
        const header = k.periodHeader(T('lnc_mv_title'), ST.period, T('lnc_mv_note'), ST.periodErr);
        const items = [['asked', 'bl', 'lnc_mv_asked'], ['payments', 'gg', 'lnc_mv_payments'], ['closed', 'vv', 'lnc_mv_closed']].map(([key, cls, label]) => ({ key, cls, label: T(label), n: d.moves[key].n, pesos: d.moves[key].pesos }));
        const any = items.some((x) => x.n > 0); const max = Math.max(...items.map((x) => x.n), 0);
        const rows = any ? items.map((x) => k.row({ label: esc(x.label), value: x.n ? String(x.n) : '—', width: P.barWidth(x.n, max, 6), cls: x.cls, sub: x.n ? esc(k.cp(x.pesos)) : esc(T('svch_none')), zero: !x.n })).join('') : `<p class="sc-em">${esc(T('lnc_mv_none'))}</p>`;
        const table = any ? k.table('moves', [T('lnc_th_what'), T('lnc_th_n'), T('lnc_th_amount')], items.map((x) => [esc(x.label), x.n, esc(C.money(x.pesos))])) : '';
        return `${header}${k.card('', `${k.periodLine(ST.period, d.range)}${rows}${table}`)}`;
    }

    // ---- el panel completo (arriba de la pantalla). '' = nada que dibujar (sin lectura) → la pantalla queda como siempre
    function view() {
        if (ST.error && !ST.data) return '';
        if (!ST.data) return k.loading(T('lnc_how'));
        const d = ST.data;
        if (d.empty) return `<div class="sc-panel" id="mi-ln-panel">${k.empty(T('lnc_how'), { title: T('lnc_empty_title'), body: T('lnc_empty_body') })}</div>`;
        return `<div class="sc-panel" id="mi-ln-panel">${hero(d)}${next(d)}${history(d)}${moves(d)}${k.note(T('lnc_legal'), 'shield')}</div>`;
    }

    // ---- datos
    async function load() {
        const seq = ++ST.seq;
        try {
            const out = await H.api('GET', `/loan/overview?period=${encodeURIComponent(ST.period)}&tz=${encodeURIComponent(C.tz())}`);
            if (seq !== ST.seq) return;
            if (out && out.history && out.moves) { ST.data = out; ST.error = false; } else ST.error = true;
        } catch (e) { if (seq !== ST.seq) return; ST.error = true; }
    }
    function reset() { ST.data = null; ST.error = false; ST.periodErr = false; ST.busy = false; ST.seq += 1; ST.period = 'month'; ST.open = {}; }

    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'ln-ic-period':
                if (!K.PERIODS.includes(v) || v === ST.period) break;
                ST.period = v; ST.busy = true; H.render();
                await load(); ST.busy = false;
                ST.periodErr = !!(ST.error && ST.data && ST.data.period !== ST.period); if (ST.periodErr) ST.period = ST.data.period;
                H.render(); break;
            case 'ln-ic-table': if (['hist', 'moves'].includes(v)) { ST.open[v] = !ST.open[v]; H.render(); } break;
            case 'ln-ic-go': C.goCurrent(); break;
            case 'ln-ic-hist': if (KINDS.includes(v)) C.goHistory(v); break;
            default: break;
        }
    }
    return { view, load, reset, click, isEmpty: () => !!(ST.data && ST.data.empty), state: () => ST };
}

const api = { TXT, KINDS, pure: { whenKey, histRows }, MiLoanCharts };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiLoanCharts = MiLoanCharts;
})();
