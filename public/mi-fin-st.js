// ---------------------------------------------------------------------------
// «Finanzas completas», parte 2 (Daniel, 2026-12-26): estados financieros, cuentas T e indicadores de control. App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiFinSt (y module.exports para las pruebas de Node). mi-fin.js pide /fin/statements y le entrega la respuesta.
//   · Arriba, funciones PURAS: con los datos del periodo arman las cifras de Resultados, Balance, Flujo de efectivo, las cuentas T y los indicadores.
//   · Abajo, el HTML (textos ya traducidos, dinero ya formateado, esc() para todo). Barras y tablas propias, sin librerías; ningún dato se entiende solo por color.
// La app acomoda sola cada movimiento: la persona nunca hace cargos ni abonos.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const num = (n) => (Number.isFinite(n) ? n : 0);
const BIZ_CLASS = { merch: 'cost', rent: 'oper', payroll: 'oper', utilities: 'oper', shipping: 'oper', ads: 'oper', other_oper: 'oper', accounting: 'admin', office: 'admin', taxes: 'admin', interest: 'fin' };
// lo que no es ingreso ni gasto: mueve dinero, pero cambia lo que se debe o lo que se tiene
const NOT_INCOME = ['loan_back', 'invest_out', 'move_in', 'card_paid', 'loan_new', 'opening'];
const NOT_EXPENSE = ['debt_pay', 'invest', 'move_out', 'card_pay', 'loan_give', 'opening'];
// efectivo y banco van juntos («Efectivo y bancos», como en la maqueta): sacar del cajero no se anota, así que por separado el efectivo saldría en negativo
const MONEY_ACCOUNTS = ['cash', 'debit'];
const moneyOf = (bag) => MONEY_ACCOUNTS.reduce((n, a) => n + num(bag && bag[a]), 0);
const viewOf = (book) => (book === 'all' ? 'all' : Number(book) > 0 ? 'biz' : 'me');

// suma de los flujos que cumplan `ok`, agrupados por `key` → [[llave, centavos]] de mayor a menor
function groupBy(flows, ok, key) {
    const map = new Map();
    for (const f of flows || []) { if (!ok(f)) continue; const k = key(f); map.set(k, (map.get(k) || 0) + num(f.cents)); }
    return Array.from(map).filter(([, c]) => c !== 0).sort((a, b) => b[1] - a[1]);
}
const total = (list) => list.reduce((n, x) => n + x[1], 0);

// ---- Estado de resultados ----
function results(data) {
    const view = viewOf(data.book); const flows = data.flows || [];
    // en el libro Personal, lo que saca de su negocio SÍ es un ingreso suyo
    const income = groupBy(flows, (f) => f.kind === 'income' && (!NOT_INCOME.includes(f.category) || (view === 'me' && f.category === 'move_in')), (f) => f.category);
    const isExpense = (f) => f.kind === 'expense' && !NOT_EXPENSE.includes(f.category);
    const classOf = (cls) => groupBy(flows, (f) => isExpense(f) && BIZ_CLASS[f.category] === cls, (f) => f.category);
    const needs = groupBy(flows, (f) => isExpense(f) && !BIZ_CLASS[f.category] && f.need === 'need', (f) => f.category);
    const wants = groupBy(flows, (f) => isExpense(f) && !BIZ_CLASS[f.category] && f.need !== 'need', (f) => f.category);
    const out = { view, income, incomeCents: total(income), cost: classOf('cost'), oper: classOf('oper'), admin: classOf('admin'), fin: classOf('fin'), needs, wants };
    for (const k of ['cost', 'oper', 'admin', 'fin', 'needs', 'wants']) out[`${k}Cents`] = total(out[k]);
    out.personalCents = out.needsCents + out.wantsCents;
    out.grossCents = out.incomeCents - out.costCents;
    out.expenseCents = out.costCents + out.operCents + out.adminCents + out.finCents + out.personalCents;
    out.resultCents = out.incomeCents - out.expenseCents;
    return out;
}

// ---- Balance (al cierre del periodo) ----
function balance(data) {
    const c = data.close || {}; const it = data.items || {};
    const item = (k) => num(it[k] && it[k].close);
    const have = [['money', moneyOf(c)], ['cardFavor', Math.max(0, num(c.credit))], ['stock', num(data.stockCents)], ['owed', item('loan_out')], ['inv', item('invest')]];
    const owe = [['card', Math.max(0, -num(c.credit))], ['debt', item('debt')], ['loan', item('loan_in')]];
    const haveCents = total(have); const oweCents = total(owe);
    return { have, owe, haveCents, oweCents, netCents: haveCents - oweCents };
}

// ---- Flujo de efectivo (efectivo y banco; lo pagado con tarjeta todavía no sale) ----
function flowKey(f) {
    if (f.category === 'card_pay' || f.category === 'card_paid') return 'card_pay'; // pagar la tarjeta: sale de efectivo o banco y baja lo que se debe
    if (f.category === 'move_in' || f.category === 'move_out' || f.category === 'debt_pay' || f.category === 'invest' || f.category === 'loan_back' || f.category === 'invest_out' || f.category === 'loan_new' || f.category === 'loan_give') return f.category;
    if (f.kind === 'income') return f.category === 'sales' || f.category === 'salary' ? f.category : 'other_inc';
    return BIZ_CLASS[f.category] || (f.need === 'need' ? 'need' : 'want');
}
function cashFlow(data) {
    const flows = data.flows || []; const money = (f) => MONEY_ACCOUNTS.includes(f.account);
    const inn = groupBy(flows, (f) => money(f) && f.kind === 'income', flowKey);
    const out = groupBy(flows, (f) => money(f) && f.kind === 'expense', flowKey);
    const start = moneyOf(data.open);
    // de lo comprado con tarjeta, lo que aún no sale: cargos menos devoluciones y pagos del periodo
    const cardCents = Math.max(0, flows.filter((f) => f.account === 'credit').reduce((n, f) => n + (f.kind === 'expense' ? num(f.cents) : -num(f.cents)), 0));
    return { start, inn, out, inCents: total(inn), outCents: total(out), end: start + total(inn) - total(out), cardCents };
}

// ---- Cuentas T. En una cuenta de lo que se TIENE, el Debe es lo que entra; en una de lo que se DEBE, el Haber es lo que aumenta la deuda ----
function tAccounts(data) {
    const flows = data.flows || []; const it = data.items || {};
    const open = data.open || {}; const close = data.close || {};
    const moves = (account, kind) => groupBy(flows, (f) => f.account === account && f.kind === kind, flowKey);
    const list = [];
    const both = (kind) => groupBy(flows, (f) => MONEY_ACCOUNTS.includes(f.account) && f.kind === kind, flowKey);
    list.push({ id: 'money', type: 'have', start: moneyOf(open), debit: both('income'), credit: both('expense'), end: moneyOf(close) });
    list.push({ id: 'card', type: 'owe', start: -num(open.credit) || 0, debit: moves('credit', 'income'), credit: moves('credit', 'expense'), end: -num(close.credit) || 0 });
    const g = (k) => Object.assign({ open: 0, close: 0, up: 0, down: 0 }, it[k]);
    const debt = g('debt'); const loan = g('loan_in');
    list.push({ id: 'owe', type: 'owe', start: debt.open + loan.open, debit: [['paid', debt.down + loan.down]], credit: [['newDebt', debt.up], ['newLoan', loan.up]], end: debt.close + loan.close });
    const owed = g('loan_out');
    list.push({ id: 'owed', type: 'have', start: owed.open, debit: [['lent', owed.up]], credit: [['collected', owed.down]], end: owed.close });
    const inv = g('invest'); const change = inv.close - (inv.open + inv.up - inv.down);   // lo que cambió de valor sin meter ni sacar dinero
    list.push({ id: 'inv', type: 'have', start: inv.open, debit: [['put', inv.up], ['gain', Math.max(0, change)]], credit: [['taken', inv.down], ['drop', Math.max(0, -change)]], end: inv.close });
    return list.map((t) => ({ ...t, debit: t.debit.filter((x) => x[1]), credit: t.credit.filter((x) => x[1]) }))
        .map((t) => ({ ...t, debitCents: total(t.debit), creditCents: total(t.credit) }))
        .filter((t) => t.start || t.end || t.debitCents || t.creditCents);
}

// ---- Indicadores de control. Los cortes (bien / cuidar / atención) son una guía, no una regla contable ----
const share = (part, whole) => (whole > 0 ? Math.round(part / whole * 100) : null);
const atLeast = (v, good, warn) => (v === null ? 'none' : v >= good ? 'good' : v >= warn ? 'warn' : 'bad');
const atMost = (v, good, warn) => (v === null ? 'none' : v <= good ? 'good' : v <= warn ? 'warn' : 'bad');
function indicators(data) {
    const r = results(data); const b = balance(data); const list = [];
    const debtShare = b.oweCents <= 0 ? 0 : b.haveCents > 0 ? Math.round(b.oweCents / b.haveCents * 100) : 999;
    const debts = { id: 'debt', unit: 'pct', value: debtShare, level: atMost(debtShare, 40, 70) };
    if (r.view === 'biz') {
        const margin = share(r.grossCents, r.incomeCents);
        list.push({ id: 'margin', unit: 'per100', value: margin, level: margin === null ? 'none' : margin < 0 ? 'bad' : 'plain' });
        const profit = share(r.resultCents, r.incomeCents);
        list.push({ id: 'profit', unit: 'per100', value: profit, level: atLeast(profit, 10, 0) });
        if (b.oweCents > 0) list.push(debts);
        return list;
    }
    if (r.view === 'me') {
        const paid = (data.flows || []).filter((f) => f.kind === 'expense' && f.category === 'debt_pay').reduce((n, f) => n + num(f.cents), 0);
        const save = share(r.incomeCents - r.expenseCents - paid, r.incomeCents);
        list.push({ id: 'save', unit: 'per100', value: save, level: atLeast(save, 10, 0) });
        list.push(debts);
        const cash = Math.max(0, moneyOf(data.close));
        const months = data.avgSpendCents > 0 ? Math.round(cash / data.avgSpendCents * 10) / 10 : null;
        list.push({ id: 'months', unit: 'months', value: months, level: atLeast(months, 3, 1) });
        return list;
    }
    const left = share(r.resultCents, r.incomeCents);
    // el resultado va en dinero: abonar deudas no es gasto, así que no es lo mismo que «lo que me quedó» de «De cada $100»
    list.push({ id: 'result', unit: 'money', value: r.resultCents, level: atLeast(left, 10, 0) });
    list.push(debts);
    list.push({ id: 'net', unit: 'money', value: b.netCents, level: b.netCents >= 0 ? 'good' : 'bad' });
    return list;
}

// ---- «De cada $100 que entran»: a dónde se fue y cuánto quedó ----
function perHundred(data) {
    const r = results(data); const flows = data.flows || [];
    const paid = r.view === 'biz' ? 0 : flows.filter((f) => f.kind === 'expense' && f.category === 'debt_pay').reduce((n, f) => n + num(f.cents), 0);
    const parts = r.view === 'biz' ? [['cost', r.costCents], ['oper', r.operCents], ['admin', r.adminCents], ['fin', r.finCents]]
        : r.view === 'me' ? [['need', r.needsCents], ['want', r.wantsCents], ['debt_pay', paid]]
            : [['cost', r.costCents], ['bizExp', r.operCents + r.adminCents + r.finCents], ['personal', r.personalCents], ['debt_pay', paid]];
    const spent = total(parts); const left = r.incomeCents - spent;
    const base = Math.max(r.incomeCents, spent);
    const rows = parts.filter(([, c]) => c > 0).map(([id, cents]) => ({ id, cents, of100: share(cents, r.incomeCents), width: base > 0 ? cents / base * 100 : 0 }));
    // aparte: mueve dinero, pero no es gasto
    const aside = groupBy(flows, (f) => f.kind === 'expense' && (f.category === 'invest' || f.category === 'move_out' || (r.view === 'biz' && f.category === 'debt_pay')), (f) => f.category);
    let leftOf100 = share(left, r.incomeCents);
    // cuando alcanza, los «de cada $100» tienen que sumar 100 exacto: el redondeo se le da a los que quedaron más cerca de subir
    if (r.incomeCents > 0 && left >= 0) {
        const all = rows.map((x) => x.cents).concat(left).map((cents) => cents / r.incomeCents * 100);
        const whole = all.map(Math.floor);
        all.map((v, i) => [v - whole[i], i]).sort((a, b) => b[0] - a[0]).slice(0, 100 - whole.reduce((a, b) => a + b, 0)).forEach(([, i]) => { whole[i] += 1; });
        rows.forEach((x, i) => { x.of100 = whole[i]; });
        leftOf100 = whole[rows.length];
    }
    return { incomeCents: r.incomeCents, spentCents: spent, leftCents: left, leftOf100, leftWidth: base > 0 && left > 0 ? left / base * 100 : 0, rows, aside, view: r.view };
}

// ================================================================ HTML
// `c` = { T, esc, money, catName, dateLabel }
const signed = (c, cents) => `${cents < 0 ? '−' : ''}${c.money(Math.abs(cents))}`;
// «$12 de cada $100»: sin centavos
const whole = (c, n) => `${n < 0 ? '−' : ''}${c.money(Math.abs(n) * 100).replace(/[.,]00(?=\D*$)/, '')}`;
const card = (body, cls) => `<section class="mi-card fc-card${cls ? ` ${cls}` : ''}">${body}</section>`;
const tr = (name, value, cls) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${name}</th><td>${value}</td></tr>`;
const table = (rows) => `<table class="fst-tb"><tbody>${rows.join('')}</tbody></table>`;
const note = (text) => `<p class="fc-nt">${text}</p>`;
function resultsCard(data, c) {
    const r = results(data); const { T, esc } = c;
    if (!r.incomeCents && !r.expenseCents) return card(note(esc(T('fst_empty'))));
    const rows = []; const money = (v) => esc(signed(c, v));
    const lines = (list, sign) => list.forEach(([cat, cents]) => rows.push(tr(esc(c.catName(cat)), money(sign * cents), 'sub')));
    const head = (key, cents, list, sign) => { if (!cents) return; rows.push(tr(esc(T(key)), money(sign * cents))); lines(list, sign); };
    r.income.forEach(([cat, cents]) => rows.push(tr(esc(c.catName(cat)), money(cents))));
    if (!(r.view === 'biz' && r.income.length === 1)) rows.push(tr(esc(T('fst_income')), money(r.incomeCents), 'sum'));   // en un negocio con solo ventas, «Ingresos» repetiría el renglón
    if (r.view === 'biz') {
        head('f_class_cost', r.costCents, [], -1);
        rows.push(tr(esc(T('fst_gross')), money(r.grossCents), 'sum'));
        head('f_class_oper', r.operCents, r.oper, -1); head('f_class_admin', r.adminCents, r.admin, -1); head('f_class_fin', r.finCents, r.fin, -1);
    } else if (r.view === 'me') {
        head('fst_needs', r.needsCents, r.needs, -1); head('fst_wants', r.wantsCents, r.wants, -1);
    } else {
        head('f_class_cost', r.costCents, [], -1); head('f_class_oper', r.operCents, [], -1); head('f_class_admin', r.adminCents, [], -1); head('f_class_fin', r.finCents, [], -1);
        head('fst_personal', r.personalCents, [], -1);
    }
    const last = r.view === 'biz' ? (r.resultCents < 0 ? 'fst_loss' : 'fst_profit') : r.view === 'me' ? (r.resultCents < 0 ? 'fst_short' : 'fst_left') : (r.resultCents < 0 ? 'fst_loss' : 'fst_result');
    rows.push(tr(esc(T(last)), money(r.resultCents), 'sum end'));
    // abonos e inversiones no son gasto, pero sí salieron de su dinero: se dice cuánto
    const apart = (data.flows || []).filter((f) => f.kind === 'expense' && ['debt_pay', 'invest', 'move_out'].includes(f.category)).reduce((n, f) => n + num(f.cents), 0);
    return card(`${table(rows)}${apart > 0 ? note(esc(T('fst_note_apart', { amount: c.money(apart) }))) : ''}${r.costCents > 0 ? note(esc(T('fst_note_cost'))) : ''}`);
}

const HAVE_KEY = { money: 'fst_money', stock: 'fst_stock', cardFavor: 'fg_credit_favor', owed: 'f_d_owed', inv: 'f_ab_inv', card: 'fg_credit_owe', debt: 'f_d_debts', loan: 'f_d_loan_in' };
function balanceCard(data, c) {
    const b = balance(data); const { T, esc } = c; const biz = viewOf(data.book) === 'biz';
    const BIZ_KEY = { owed: 'fst_clients', inv: 'fst_equipment', debt: 'fst_suppliers', loan: 'fst_biz_loans' };
    const name = (id) => esc(T((biz && BIZ_KEY[id]) || (id === 'inv' && c.hasBooks ? 'fst_equipment' : HAVE_KEY[id])));
    const rows = []; const money = (v) => esc(signed(c, v));
    const block = (list, keep) => list.filter(([id, cents]) => cents || keep.includes(id)).forEach(([id, cents]) => rows.push(tr(name(id), money(cents), 'sub')));
    block(b.have, ['money']); rows.push(tr(esc(T('fst_all_have')), money(b.haveCents), 'sum'));
    block(b.owe, []); rows.push(tr(esc(T('fst_all_owe')), money(b.oweCents), 'sum'));
    rows.push(tr(esc(T('fst_net')), money(b.netCents), 'sum end'));
    const saved = viewOf(data.book) !== 'biz' && data.goalsSavedCents > 0 ? note(esc(T('fst_goals_note', { amount: c.money(data.goalsSavedCents) }))) : '';
    const negative = moneyOf(data.close) < 0 ? note(esc(T('fst_negative'))) : '';
    return card(`${table(rows)}${note(esc(T('fst_as_of', { date: c.dateLabel(data.asOf) })))}${negative}${saved}`);
}

const FLOW_KEY = { sales: 'f_c_sales', salary: 'f_c_salary', other_inc: 'fst_other_in', loan_back: 'fst_collects', invest_out: 'fst_inv_out', move_in: 'f_c_move_in', move_out: 'f_c_move_out', cost: 'f_class_cost', oper: 'f_class_oper', admin: 'f_class_admin', fin: 'f_class_fin', need: 'fst_needs', want: 'fst_wants', debt_pay: 'fst_debt_pay', invest: 'fst_invest', card_pay: 'fst_card_pay', loan_new: 'fst_loan_new', loan_give: 'fst_loan_give' };
function flowCard(data, c) {
    const f = cashFlow(data); const { T, esc } = c;
    const rows = []; const money = (v) => esc(signed(c, v));
    rows.push(tr(esc(T('fst_start')), money(f.start), 'sum'));
    f.inn.forEach(([k, cents]) => rows.push(tr(esc(T(FLOW_KEY[k])), money(cents), 'sub')));
    rows.push(tr(esc(T('fst_ins')), money(f.inCents)));
    f.out.forEach(([k, cents]) => rows.push(tr(esc(T(FLOW_KEY[k])), money(-cents), 'sub')));
    rows.push(tr(esc(T('fst_outs')), money(-f.outCents)));
    rows.push(tr(esc(T('fst_end')), money(f.end), 'sum end'));
    const cardNote = f.cardCents > 0 ? note(esc(T('fst_card_note', { amount: c.money(f.cardCents) }))) : '';
    return card(`${table(rows)}${cardNote}${note(esc(T('fst_flow_note')))}`);
}

const T_NAME = { money: 'fst_money', card: 'f_acc_credit', owe: 'fst_t_owe', owed: 'f_d_owed', inv: 'f_ab_inv' };
const T_LINE = { paid: 'fst_l_paid', newDebt: 'fst_l_new_debt', newLoan: 'fst_l_new_loan', lent: 'fst_l_lent', collected: 'fst_l_collected', put: 'fst_l_put', gain: 'fst_l_gain', taken: 'fst_l_taken', drop: 'fst_l_drop' };
function tCard(data, c, pick) {
    const list = tAccounts(data); const { T, esc } = c;
    if (!list.length) return card(note(esc(T('fst_empty'))));
    const t = list.find((x) => x.id === pick) || list[0];
    const chips = `<div class="fin-chiprow" role="group" aria-label="${esc(T('fst_t_aria'))}" data-keepx="tacc">${list.map((x) => `<button type="button" data-act="fin-t" data-value="${x.id}" aria-pressed="${x.id === t.id}">${esc(T(T_NAME[x.id]))}</button>`).join('')}</div>`;
    const col = (head, rows, sum) => `<div class="fst-col"><h4>${esc(head)}</h4>${rows.map(([k, cents]) => `<p><span>${esc(T(T_LINE[k] || FLOW_KEY[k]))}</span><b>${esc(c.money(cents))}</b></p>`).join('') || '<p class="fc-mu">—</p>'}<p class="fst-sum"><span>${esc(T('fst_total'))}</span><b>${esc(c.money(sum))}</b></p></div>`;
    const owes = t.type === 'owe';
    const tee = `<div class="fst-t"><p class="fst-tt">${esc(T(T_NAME[t.id]))}</p><div class="fst-cols">${col(T(owes ? 'fst_debe_owe' : 'fst_debe'), t.debit, t.debitCents)}${col(T(owes ? 'fst_haber_owe' : 'fst_haber'), t.credit, t.creditCents)}</div></div>`;
    const rows = [tr(esc(T('fst_start')), esc(signed(c, t.start))), tr(esc(T('fst_end')), esc(signed(c, t.end)), 'sum end')];
    return `${chips}${card(`${tee}${table(rows)}${note(esc(T('fst_t_note')))}`)}`;
}

const LEVEL_KEY = { good: 'fst_good', warn: 'fst_warn', bad: 'fst_bad' };
function controlCard(data, c) {
    const r = results(data); const { T, esc } = c;
    if (!r.incomeCents && !r.expenseCents) return '';
    const biz = r.view === 'biz';
    const value = (x) => (x.value === null ? '—' : x.unit === 'money' ? signed(c, x.value) : x.unit === 'months' ? T('fst_months_v', { n: x.value }) : x.unit === 'pct' ? (x.value > 100 ? T('fst_over100') : `${x.value} %`) : whole(c, x.value));
    const hint = (x) => (x.value === null ? T(x.id === 'months' ? 'fst_no_spend' : 'fst_no_income') : T(x.id === 'debt' && biz ? 'fst_h_debt_biz' : `fst_h_${x.id}`));
    const rows = indicators(data).map((x) => `<div class="fst-light ${x.level}"><i aria-hidden="true"></i><span>${esc(T(x.id === 'debt' && biz ? 'fst_i_debt_biz' : `fst_i_${x.id}`))}<small>${esc(hint(x))}</small></span><b>${esc(value(x))}${LEVEL_KEY[x.level] ? `<em>${esc(T(LEVEL_KEY[x.level]))}</em>` : ''}</b></div>`).join('');
    return card(`<h2>${esc(T('fst_control'))}</h2>${rows}${note(esc(T('fst_guide')))}`);
}

const PART_KEY = { cost: 'f_class_cost', oper: 'f_class_oper', admin: 'f_class_admin', fin: 'f_class_fin', need: 'fst_needs', want: 'fst_wants', debt_pay: 'fst_debt_pay', bizExp: 'fst_biz_exp', personal: 'fst_personal' };
function hundredCard(data, c) {
    const p = perHundred(data); const { T, esc } = c;
    if (!p.rows.length && !p.aside.length) return '';
    const row = (label, cents, of100, width, color) => `<div class="fc-rb"><div class="fc-rl"><span>${esc(label)}</span><b>${esc(c.money(cents))}</b></div><div class="fc-tr" aria-hidden="true"><i class="fc-fl ${color}" style="width:${width.toFixed(1)}%"></i></div>${of100 === null ? '' : `<div class="fc-sb"><span class="fc-mu">${esc(T('fst_of100', { n: whole(c, of100) }))}</span></div>`}</div>`;
    const rows = p.rows.map((x) => row(T(PART_KEY[x.id]), x.cents, x.of100, x.width, 'out')).join('');
    const rest = p.leftCents > 0 && p.incomeCents > 0 ? row(T(p.view === 'biz' ? 'fst_profit' : 'fst_left'), p.leftCents, p.leftOf100, p.leftWidth, 's3')
        : p.incomeCents > 0 && p.leftCents < 0 ? note(esc(T('fst_over_spent', { amount: c.money(-p.leftCents) }))) : '';
    const aside = p.aside.map(([cat, cents]) => `<div class="fc-rl"><span>${esc(c.catName(cat))}<small class="fc-mu fst-aside">${esc(T('fst_aside'))}</small></span><b>${esc(c.money(cents))}</b></div>`).join('');
    return card(`<h2>${esc(T(p.incomeCents > 0 ? 'fst_where100' : 'f_by_class'))}</h2>${rows}${rest}${aside ? `<div class="fc-div"></div>${aside}` : ''}`);
}

const api = { BIZ_CLASS, viewOf, results, balance, cashFlow, tAccounts, indicators, perHundred, resultsCard, balanceCard, flowCard, tCard, controlCard, hundredCard };
if (typeof window !== 'undefined') window.MiFinSt = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
