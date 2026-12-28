// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS · los estados del GRUPO (2026-12-27): Resultados, Balance, Flujo de efectivo, cuentas T y el mínimo del mes, en la pestaña «Análisis» de un espacio.
// Este archivo NO hace nada al cargarse: solo define window.MiSpaceSt. mi-space.js pide /space/:id/statements y le entrega la respuesta; aquí solo se arma el HTML (textos ya traducidos, esc() para todo).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        sp_st_g: 'Gráficas', sp_st_res: 'Resultados', sp_st_bal: 'Balance', sp_st_flow: 'Flujo', sp_st_t: 'Cuentas T', sp_st_min: 'Mínimo', sp_st_aria: 'Qué quieres ver del grupo',
        sp_st_empty: 'No hay nada anotado en este periodo.', sp_st_in_pot: 'Puesto en la cuenta compartida', sp_st_in_direct: 'Pagado de su bolsa', sp_st_in: 'Entró al grupo', sp_st_spent: 'Gastos',
        sp_st_left: 'Quedó en la cuenta', sp_st_used: 'Se usó de lo que ya había', sp_st_res_note: 'Lo que cada quien pagó de su bolsa se reparte: lo ves en Cuentas T.',
        sp_st_pot: 'Cuenta compartida', sp_st_goals: 'Ahorro de las metas', sp_st_have: 'Todo lo que tiene el grupo', sp_st_asof: 'Así queda al {date}.',
        sp_st_between: 'Entre ustedes', sp_st_owes: '{a} le debe a {b}', sp_st_even: 'Todos están a mano.', sp_st_between_note: 'Lo que se deben entre ustedes no cambia lo que tiene el grupo.',
        sp_st_start: 'Con lo que empezó la cuenta', sp_st_ins: 'Entradas', sp_st_outs: 'Salidas', sp_st_end: 'Con lo que termina', sp_st_direct_note: 'Además pagaron {amount} de su bolsa: eso no pasa por la cuenta.',
        sp_st_t_aria: 'De quién quieres ver la cuenta', sp_st_debe: 'Debe', sp_st_haber: 'Haber', sp_st_debe_pot: 'Debe (entra)', sp_st_haber_pot: 'Haber (sale)', sp_st_total: 'Total',
        sp_st_l_put: 'Puso {name}', sp_st_l_potout: 'Pagos desde la cuenta', sp_st_l_paid: 'Pagó por todos', sp_st_l_sent: 'Pagó a otra persona', sp_st_l_share: 'Lo que le tocaba', sp_st_l_received: 'Le pagaron',
        sp_st_t_open: 'Empezó', sp_st_t_close: 'Termina', sp_st_owed_v: 'le deben {v}', sp_st_owes_v: 'debe {v}', sp_st_zero: 'a mano', sp_st_t_note: 'La app acomoda sola cada gasto: nadie hace cargos ni abonos.',
        sp_st_min_h: 'Lo básico del grupo al mes', sp_st_each: 'Por persona: {v} ({n})', sp_st_total_avg: 'Gasto total al mes', sp_st_put: 'Han puesto este mes', sp_st_spent_m: 'Han gastado este mes',
        sp_st_covered: 'Lo que pusieron este mes ya cubre lo básico.', sp_st_missing: 'Faltan {v} para cubrir lo básico del mes.', sp_st_avg: 'Promedio de los últimos {n} meses.', sp_st_avg1: 'Con lo del mes pasado.', sp_st_now: 'Con lo de este mes.',
        sp_st_nw: 'Este mes: necesario y gusto', sp_st_need: 'Necesario', sp_st_want: 'Gustos',
        sp_st_k_pot: 'Cuenta compartida', sp_st_k_put: 'Yo puse', sp_st_k_put_m: 'Puse este mes', sp_st_k_owed: 'Me deben', sp_st_k_owe: 'Debo',
    },
    en: {
        sp_st_g: 'Charts', sp_st_res: 'Results', sp_st_bal: 'Balance sheet', sp_st_flow: 'Cash flow', sp_st_t: 'T accounts', sp_st_min: 'Minimum', sp_st_aria: 'What to see about the group',
        sp_st_empty: 'Nothing noted in this period.', sp_st_in_pot: 'Put into the shared account', sp_st_in_direct: 'Paid out of pocket', sp_st_in: 'Came into the group', sp_st_spent: 'Expenses',
        sp_st_left: 'Left in the account', sp_st_used: 'Taken from what was already there', sp_st_res_note: 'What each one paid out of pocket is split: see it in T accounts.',
        sp_st_pot: 'Shared account', sp_st_goals: 'Savings for goals', sp_st_have: 'Everything the group has', sp_st_asof: 'This is how it stands on {date}.',
        sp_st_between: 'Between you', sp_st_owes: '{a} owes {b}', sp_st_even: 'Everyone is even.', sp_st_between_note: 'What you owe each other does not change what the group has.',
        sp_st_start: 'Account started with', sp_st_ins: 'Money in', sp_st_outs: 'Money out', sp_st_end: 'Ends with', sp_st_direct_note: 'You also paid {amount} out of pocket: it does not go through the account.',
        sp_st_t_aria: 'Whose account', sp_st_debe: 'Debit', sp_st_haber: 'Credit', sp_st_debe_pot: 'Debit (in)', sp_st_haber_pot: 'Credit (out)', sp_st_total: 'Total',
        sp_st_l_put: '{name} put in', sp_st_l_potout: 'Paid from the account', sp_st_l_paid: 'Paid for everyone', sp_st_l_sent: 'Paid someone back', sp_st_l_share: 'Their share', sp_st_l_received: 'Was paid back',
        sp_st_t_open: 'Started', sp_st_t_close: 'Ends', sp_st_owed_v: 'is owed {v}', sp_st_owes_v: 'owes {v}', sp_st_zero: 'even', sp_st_t_note: 'The app sorts every expense: nobody posts debits or credits.',
        sp_st_min_h: 'What the group needs a month', sp_st_each: 'Per person: {v} ({n})', sp_st_total_avg: 'Total spending a month', sp_st_put: 'Put in this month', sp_st_spent_m: 'Spent this month',
        sp_st_covered: 'What you put in this month already covers the basics.', sp_st_missing: '{v} more to cover this month’s basics.', sp_st_avg: 'Average of the last {n} months.', sp_st_avg1: 'Based on last month.', sp_st_now: 'Based on this month.',
        sp_st_nw: 'This month: needs and treats', sp_st_need: 'Needs', sp_st_want: 'Treats',
        sp_st_k_pot: 'Shared account', sp_st_k_put: 'I put in', sp_st_k_put_m: 'Put in this month', sp_st_k_owed: 'Owed to me', sp_st_k_owe: 'I owe',
    },
};

// c = { T, esc, money, name (personId), catName, dateLabel, bars }
const card = (body) => `<section class="mi-card fc-card">${body}</section>`;
const tr = (name, value, cls) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${name}</th><td>${value}</td></tr>`;
const table = (rows) => `<table class="fst-tb"><tbody>${rows.join('')}</tbody></table>`;
const note = (text) => `<p class="fc-nt">${text}</p>`;
const signed = (c, cents) => `${cents < 0 ? '−' : ''}${c.money(Math.abs(cents))}`;
const empty = (c) => card(note(c.esc(c.T('sp_st_empty'))));

function results(data, c) {
    const r = data.results; const { T, esc } = c;
    if (!r.spentCents && !r.inPotCents && !r.inDirectCents) return empty(c);
    const rows = []; const money = (v) => esc(signed(c, v));
    if (r.inPotCents) rows.push(tr(esc(T('sp_st_in_pot')), money(r.inPotCents), 'sub'));
    if (r.inDirectCents) rows.push(tr(esc(T('sp_st_in_direct')), money(r.inDirectCents), 'sub'));
    rows.push(tr(esc(T('sp_st_in')), money(r.inPotCents + r.inDirectCents), 'sum'));
    rows.push(tr(esc(T('sp_st_spent')), money(-r.spentCents)));
    r.spent.forEach((x) => rows.push(tr(esc(c.catName(x.category)), money(-x.cents), 'sub')));
    rows.push(tr(esc(T(r.leftCents < 0 ? 'sp_st_used' : 'sp_st_left')), money(r.leftCents), 'sum end'));
    return card(`${table(rows)}${r.inDirectCents ? note(esc(T('sp_st_res_note'))) : ''}`);
}

function balance(data, c) {
    const b = data.balance; const { T, esc } = c; const money = (v) => esc(signed(c, v));
    const rows = [tr(esc(T('sp_st_pot')), money(b.potCents), 'sub')];
    if (b.goalsCents) rows.push(tr(esc(T('sp_st_goals')), money(b.goalsCents), 'sub'));
    rows.push(tr(esc(T('sp_st_have')), money(b.potCents + b.goalsCents), 'sum end'));
    const owes = b.owes.length ? table(b.owes.map((x) => tr(esc(T('sp_st_owes', { a: c.name(x.from), b: c.name(x.to) })), money(x.cents)))) : note(esc(T('sp_st_even')));
    return `${card(`${table(rows)}${note(esc(T('sp_st_asof', { date: c.dateLabel(data.asOf) })))}`)}${card(`<h3>${esc(T('sp_st_between'))}</h3>${owes}${b.owes.length ? note(esc(T('sp_st_between_note'))) : ''}`)}`;
}

function flow(data, c) {
    const f = data.flow; const { T, esc } = c; const money = (v) => esc(signed(c, v));
    const rows = [tr(esc(T('sp_st_start')), money(f.startCents), 'sum'), tr(esc(T('sp_st_ins')), money(f.inCents)), tr(esc(T('sp_st_outs')), money(-f.outCents)), tr(esc(T('sp_st_end')), money(f.endCents), 'sum end')];
    return card(`${table(rows)}${f.directCents ? note(esc(T('sp_st_direct_note', { amount: c.money(f.directCents) }))) : ''}`);
}

// Las cuentas T: la cuenta compartida y la de cada persona
function accounts(data, c) {
    const { T } = c; const list = [];
    const f = data.flow;
    if (f.startCents || f.inCents || f.outCents) {
        list.push({ id: 'pot', label: T('sp_st_pot'), pot: true, debit: data.people.filter((p) => p.potCents).map((p) => [T('sp_st_l_put', { name: c.name(p.personId) }), p.potCents]), credit: f.outCents ? [[T('sp_st_l_potout'), f.outCents]] : [], open: f.startCents, close: f.endCents });
    }
    for (const p of data.people) {
        const debit = [['sp_st_l_paid', p.paidCents], ['sp_st_l_sent', p.sentCents]].filter((x) => x[1]).map(([k, v]) => [T(k), v]);
        const credit = [['sp_st_l_share', p.shareCents], ['sp_st_l_received', p.receivedCents]].filter((x) => x[1]).map(([k, v]) => [T(k), v]);
        if (debit.length || credit.length || p.openCents || p.closeCents) list.push({ id: `p${p.personId}`, label: c.name(p.personId), debit, credit, open: p.openCents, close: p.closeCents });
    }
    return list;
}
function tView(data, c, pick) {
    const list = accounts(data, c); const { T, esc } = c;
    if (!list.length) return empty(c);
    const t = list.find((x) => x.id === pick) || list[0];
    const chips = `<div class="fin-chiprow" role="group" aria-label="${esc(T('sp_st_t_aria'))}" data-keepx="sptacc">${list.map((x) => `<button type="button" data-act="sp-t" data-value="${x.id}" aria-pressed="${x.id === t.id}">${esc(x.label)}</button>`).join('')}</div>`;
    const total = (rows) => rows.reduce((n, x) => n + x[1], 0);
    const col = (head, rows) => `<div class="fst-col"><h4>${esc(head)}</h4>${rows.map(([label, cents]) => `<p><span>${esc(label)}</span><b>${esc(c.money(cents))}</b></p>`).join('') || '<p class="fc-mu">—</p>'}<p class="fst-sum"><span>${esc(T('sp_st_total'))}</span><b>${esc(c.money(total(rows)))}</b></p></div>`;
    const tee = `<div class="fst-t"><p class="fst-tt">${esc(t.label)}</p><div class="fst-cols">${col(T(t.pot ? 'sp_st_debe_pot' : 'sp_st_debe'), t.debit)}${col(T(t.pot ? 'sp_st_haber_pot' : 'sp_st_haber'), t.credit)}</div></div>`;
    const say = (v) => (t.pot ? signed(c, v) : v > 0 ? T('sp_st_owed_v', { v: c.money(v) }) : v < 0 ? T('sp_st_owes_v', { v: c.money(-v) }) : T('sp_st_zero'));
    return `${chips}${card(`${tee}${table([tr(esc(T('sp_st_t_open')), esc(say(t.open))), tr(esc(T('sp_st_t_close')), esc(say(t.close)), 'sum end')])}${note(esc(T('sp_st_t_note')))}`)}`;
}

function minimum(data, c) {
    const m = data.minimum; const { T, esc } = c;
    if (!m.totalCents && !m.thisMonthPutCents) return empty(c);
    const each = m.people > 0 ? Math.ceil(m.needCents / m.people) : m.needCents;
    const missing = m.needCents - m.thisMonthPutCents;
    const verdict = !m.needCents ? '' : `<p class="fpe-verdict ${missing > 0 ? 'bad' : 'ok'}" role="status"><i aria-hidden="true">${missing > 0 ? '!' : '✓'}</i><span>${esc(missing > 0 ? T('sp_st_missing', { v: c.money(missing) }) : T('sp_st_covered'))}</span></p>`;
    const foot = m.months > 1 ? T('sp_st_avg', { n: m.months }) : T(m.months === 1 ? 'sp_st_avg1' : 'sp_st_now');
    const rows = table([tr(esc(T('sp_st_total_avg')), esc(c.money(m.totalCents))), tr(esc(T('sp_st_put')), esc(c.money(m.thisMonthPutCents))), tr(esc(T('sp_st_spent_m')), esc(c.money(m.thisMonthSpentCents)))]);
    const nw = data.need.needCents || data.need.wantCents ? card(`<h3>${esc(T('sp_st_nw'))}</h3>${c.bars([[T('sp_st_need'), data.need.needCents]], 'need')}${c.bars([[T('sp_st_want'), data.need.wantCents]], 'want')}`) : '';
    return `${card(`<div class="fc-hero"><small>${esc(T('sp_st_min_h'))}</small><div class="fc-big">${esc(c.money(m.needCents))}</div></div><p class="mi-muted" style="margin:0">${esc(T('sp_st_each', { v: c.money(each), n: m.people }))}</p>${verdict}${rows}${note(esc(foot))}`)}${nw}`;
}

// Arriba de «Análisis»: lo que hay en la cuenta compartida, lo que puse (de la bolsa compartida y de la mía) y lo que me deben o debo
function kpis(data, c, myId, month) {
    const me = data.people.find((p) => p.personId === myId) || { potCents: 0, paidCents: 0, closeCents: 0 };
    const tile = (key, cents, cls) => `<div${cls ? ` class="${cls}"` : ''}><small>${c.esc(c.T(key))}</small><b>${c.esc(signed(c, cents))}</b></div>`;
    return `<div class="fcd-kpis sp-st-kpis">${tile('sp_st_k_pot', data.balance.potCents)}${tile(month ? 'sp_st_k_put_m' : 'sp_st_k_put', me.potCents + me.paidCents)}${tile(me.closeCents < 0 ? 'sp_st_k_owe' : 'sp_st_k_owed', Math.abs(me.closeCents), me.closeCents < 0 ? 'bad' : me.closeCents > 0 ? 'ok' : '')}</div>`;
}

const VIEWS = { res: results, bal: balance, flow, t: tView, min: minimum };
window.MiSpaceSt = { TXT, kpis, view: (kind, data, c, pick) => (VIEWS[kind] || results)(data, c, pick) };
})();
