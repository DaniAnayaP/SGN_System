(function () {
'use strict';
// ---------------------------------------------------------------------------
// «Finanzas completas» (Daniel, 2026-12-26), partes 3 a 5: punto de equilibrio, «Mi reparto» y por comprar, y las tarjetas de crédito con su cuadre.
// Aquí solo hay textos, cuentas PURAS y el dibujo (HTML y SVG propios). El estado, lo que se pide al servidor y lo que hace cada botón están en mi-fin.js.
// SGN no se conecta a ningún banco, no guarda números de tarjeta y no mueve dinero: todo es lo que la persona anota.
// ---------------------------------------------------------------------------
const TXT = {
    es: {
        f_a_pe: 'Equilibrio', f_a_rep: 'Reparto', f_a_card: 'Tarjetas', f_a_share: 'Compartido',
        f_c_card_pay: 'Pago de tarjeta', f_c_card_paid: 'Pago de tarjeta',
        // punto de equilibrio
        fpe_min_h: 'Mi mínimo del mes', fpe_min_l: 'Para no endeudarte necesitas', fpe_basic: 'Lo básico', fpe_debt: 'Abonos a deudas', fpe_in: 'Me entra', fpe_over: 'Te sobran {v}', fpe_short: 'Te faltan {v}', fpe_no_in: 'Aún no anotas lo que te entra',
        fpe_avg: 'Promedio de tus últimos {n} meses.', fpe_avg1: 'Con lo del mes pasado.', fpe_now: 'Con lo que llevas de este mes.',
        fpe_empty: 'Anota tus ingresos y tus gastos y aquí verás cuánto necesitas al mes.', fpe_go: 'Anotar',
        fpe_biz_h: '{b}: punto de equilibrio', fpe_biz_all: 'Tus negocios', fpe_biz_l: 'Para no perder, necesitas vender al mes', fpe_above: 'Este mes vas {v} arriba de eso', fpe_below: 'Este mes te faltan {v}',
        fpe_fixed: 'Gastos fijos al mes', fpe_ratio: 'De cada $100 que vendes, la mercancía se lleva', fpe_sales: 'Vendes al mes (promedio)', fpe_sales_now: 'Vendes al mes (lo que llevas)',
        fpe_note: 'Fijos son los que pagas vendas o no: renta, sueldos, luz. La mercancía se cuenta cuando la compras.',
        fpe_nosales: 'Cuando anotes tus ventas te digo cuánto necesitas vender. Tus gastos fijos al mes van en {v}.',
        fpe_loss: 'Hoy la mercancía te cuesta igual o más de lo que vendes: así no hay punto de equilibrio. Revisa tus precios o tus compras.',
        fpe_nofixed: 'Aún no anotas gastos fijos (renta, sueldos, luz). Sin ellos no hay punto de equilibrio que calcular.',
        fpe_biz_empty: 'Anota las ventas y los gastos de tu negocio y aquí verás cuánto necesitas vender.',
        fpe_l_sales: 'Ventas', fpe_l_cost: 'Costo total', fpe_l_fixed: 'Gastos fijos', fpe_l_today: 'Hoy', fpe_x: 'Lo que vendes', fpe_aria: 'Gráfica: con ventas de {p} al mes lo vendido alcanza justo para los gastos. Gastos fijos {f}.',
        // mi reparto
        frp_h: 'Mi reparto', frp_mine: 'La mía', fcd_owed_l: 'Lo que ya debes en ella (opcional)', fcd_owed_hint: 'Lo que debías antes de empezar a anotar. Si no debías nada, déjalo vacío.', fcd_owed_in: 'Incluye {v} que ya debías.', frp_over_base: 'Sobre {v} al mes', frp_change: 'Cambiar', frp_need: 'Necesidades', frp_want: 'Gustos', frp_save: 'Ahorro', frp_save_all: 'Ahorro y deudas', frp_invest: 'Inversión o deudas',
        frp_of: '{a} de {b}', frp_over: 'Te pasaste por {v}', frp_left: 'Te quedan {v}', frp_saving: 'Va quedando {v} de {b}', frp_saved: 'Ya apartaste tu ahorro: va quedando {v}', frp_noin: 'El ahorro se ve cuando anotes lo que te entró este mes.', frp_goal: 'Meta: {v}',
        frp_ask: 'Para repartir, dime cuánto ganas al mes.', frp_ask_go: 'Poner lo que gano',
        frp_wants_h: 'Posibles compras', frp_yes: 'Sí alcanza', frp_wait: 'Mejor espera', frp_noprice: 'Sin precio', frp_list: 'Ver posibles compras', frp_none: 'Todavía no hay posibles compras.', frp_note: 'Cada quien pone sus porcentajes. Cuando usas «Comprar ya», pasa solo a tus movimientos.',
        frp_applied: 'Reparto cambiado',
        // tarjetas
        fcd_h: 'Tarjetas', fcd_mine: 'Mis tarjetas', fcd_add: '＋ Agregar tarjeta', fcd_empty: 'Agrega tus tarjetas de crédito para saber cuánto debes y cuadrarlas con tu estado de cuenta.',
        fcd_dates: 'Corta el {c} · se paga el {p}', fcd_owe: 'Debes', fcd_ok: '✓ Cuadrada', fcd_diff: 'No cuadra', fcd_todo: 'Por cuadrar',
        fcd_privacy: 'La app no se conecta a tu banco ni guarda números de tarjeta completos.',
        fcd_cycle: '{a} al {b}', fcd_open: 'Periodo abierto: aún no corta.', fcd_payon: 'Se paga a más tardar el {d}', fcd_paid: 'Pagado después del corte: {v}',
        fcd_bank: 'Dice el banco', fcd_mine_k: 'Tengo anotado', fcd_dif: 'Diferencia',
        fcd_total_l: '¿Cuánto dicen los cargos de tu estado de cuenta?', fcd_total_save: 'Guardar', fcd_total_saved: 'Total guardado',
        fcd_s_none: 'Escribe lo que dice tu estado de cuenta para cuadrarla.', fcd_s_ok: '✓ Cuadrada: coincide con tu estado de cuenta.', fcd_s_more: 'Al banco le salen {v} más que a ti: falta anotar algo.', fcd_s_less: 'Tienes {v} de más: revisa la lista.',
        fcd_missing: 'Anotar lo que falta', fcd_missing_note: 'Del estado de cuenta',
        fcd_moves: 'Cargos del periodo', fcd_moves_hint: 'Palomea los que sí vienen en tu estado de cuenta.', fcd_checked: 'Palomeado: {v}', fcd_nomoves: 'No hay cargos anotados en este periodo.', fcd_mark: 'Palomear {n}', fcd_unmark: 'Quitar palomita a {n}', fcd_refund: 'Devolución',
        fcd_pay: 'Pagar tarjeta', fcd_pay_amount: '¿Cuánto pagaste?', fcd_pay_from: '¿De dónde salió?', fcd_pay_date: 'Fecha del pago', fcd_pay_book: '¿De qué libro?', fcd_pay_save: 'Guardar pago', fcd_pay_note: 'Pagar tu tarjeta no es un gasto nuevo: el gasto ya se anotó cuando compraste.', fcd_paid_ok: 'Pago guardado',
        fcd_edit: 'Cambiar datos', fcd_del: 'Borrar tarjeta', fcd_del_ask: '¿Borrar la tarjeta «{n}»?', fcd_del_body: 'Sus movimientos se quedan; solo dejan de decir de qué tarjeta son.', fcd_deleted: 'Tarjeta borrada', fcd_saved: 'Tarjeta guardada',
        fcd_new_t: 'Tarjeta nueva', fcd_edit_t: 'Cambiar tarjeta', fcd_name: '¿Cómo la llamas?', fcd_name_ph: 'La azul', fcd_bank_l: 'Banco (opcional)', fcd_last4: 'Últimos 4 números (opcional)', fcd_cut: 'Día de corte', fcd_payd: 'Día límite de pago', fcd_days_hint: 'Vienen en tu estado de cuenta. Si el mes es más corto, se toma su último día.', fcd_save: 'Guardar tarjeta',
        fcd_which: '¿Con cuál tarjeta?', fcd_other: 'Otra', fcd_row_pay: 'Pago de tarjeta {n}', fcd_pf_sub: '{n} tarjetas', fcd_pf_sub1: '1 tarjeta', fcd_pf_sub0: 'Banco, corte y pago', fcd_offline: 'Sin internet no se puede guardar esto.',
        e_CARD_NAME: 'Ponle un nombre corto a la tarjeta.', e_CARD_BANK: 'El nombre del banco es muy largo.', e_LAST4: 'Son 4 números o déjalo vacío.', e_CUT_DAY: 'El día de corte va del 1 al 31.', e_PAY_DAY: 'El día de pago va del 1 al 31.', e_TOO_MANY_CARDS: 'Ya tienes el máximo de tarjetas.',
    },
    en: {
        f_a_pe: 'Break-even', f_a_rep: 'Split', f_a_card: 'Cards', f_a_share: 'Shared',
        f_c_card_pay: 'Card payment', f_c_card_paid: 'Card payment',
        fpe_min_h: 'My monthly minimum', fpe_min_l: 'To stay out of debt you need', fpe_basic: 'The basics', fpe_debt: 'Debt payments', fpe_in: 'Comes in', fpe_over: '{v} to spare', fpe_short: 'You are {v} short', fpe_no_in: 'You have not recorded what comes in yet',
        fpe_avg: 'Average of your last {n} months.', fpe_avg1: 'Based on last month.', fpe_now: 'Based on this month so far.',
        fpe_empty: 'Record your income and expenses and you will see how much you need each month.', fpe_go: 'Record',
        fpe_biz_h: '{b}: break-even point', fpe_biz_all: 'Your businesses', fpe_biz_l: 'To avoid a loss, you need to sell each month', fpe_above: 'This month you are {v} above that', fpe_below: 'This month you are {v} short',
        fpe_fixed: 'Fixed costs per month', fpe_ratio: 'Out of every $100 you sell, merchandise takes', fpe_sales: 'You sell per month (average)', fpe_sales_now: 'You sell per month (so far)',
        fpe_note: 'Fixed costs are paid whether you sell or not: rent, wages, power. Merchandise counts when you buy it.',
        fpe_nosales: 'Once you record your sales I will tell you how much you need to sell. Your monthly fixed costs are {v}.',
        fpe_loss: 'Right now merchandise costs as much as or more than you sell: there is no break-even point. Check your prices or purchases.',
        fpe_nofixed: 'You have not recorded fixed costs yet (rent, wages, power). Without them there is no break-even point to work out.',
        fpe_biz_empty: 'Record your business sales and expenses and you will see how much you need to sell.',
        fpe_l_sales: 'Sales', fpe_l_cost: 'Total cost', fpe_l_fixed: 'Fixed costs', fpe_l_today: 'Today', fpe_x: 'What you sell', fpe_aria: 'Chart: with sales of {p} a month, what you sell just covers your costs. Fixed costs {f}.',
        frp_h: 'My split', frp_mine: 'Mine', fcd_owed_l: 'What you already owe on it (optional)', fcd_owed_hint: 'What you owed before you started noting. If you owed nothing, leave it empty.', fcd_owed_in: 'Includes {v} you already owed.', frp_over_base: 'Of {v} a month', frp_change: 'Change', frp_need: 'Needs', frp_want: 'Treats', frp_save: 'Savings', frp_save_all: 'Savings and debts', frp_invest: 'Investing or debts',
        frp_of: '{a} of {b}', frp_over: 'Over by {v}', frp_left: '{v} left', frp_saving: '{v} left of {b}', frp_saved: 'Savings set aside: {v} left', frp_noin: 'Savings show once you record what came in this month.', frp_goal: 'Target: {v}',
        frp_ask: 'To split it, tell me how much you earn a month.', frp_ask_go: 'Set my income',
        frp_wants_h: 'Maybe list', frp_yes: 'Fits', frp_wait: 'Better wait', frp_noprice: 'No price', frp_list: 'See my maybe list', frp_none: 'Nothing in your maybe list yet.', frp_note: 'Everyone sets their own percentages. When you use “Buy now”, it goes straight to your movements.',
        frp_applied: 'Split changed',
        fcd_h: 'Cards', fcd_mine: 'My cards', fcd_add: '＋ Add card', fcd_empty: 'Add your credit cards to see what you owe and match them with your statement.',
        fcd_dates: 'Closes on the {c} · due on the {p}', fcd_owe: 'You owe', fcd_ok: '✓ Matched', fcd_diff: 'Does not match', fcd_todo: 'To match',
        fcd_privacy: 'The app does not connect to your bank or store full card numbers.',
        fcd_cycle: '{a} to {b}', fcd_open: 'Open period: it has not closed yet.', fcd_payon: 'Due by {d}', fcd_paid: 'Paid after closing: {v}',
        fcd_bank: 'Bank says', fcd_mine_k: 'I recorded', fcd_dif: 'Difference',
        fcd_total_l: 'What do the charges on your statement add up to?', fcd_total_save: 'Save', fcd_total_saved: 'Total saved',
        fcd_s_none: 'Type what your statement says to match it.', fcd_s_ok: '✓ Matched with your statement.', fcd_s_more: 'The bank shows {v} more than you: something is missing.', fcd_s_less: 'You have {v} extra: check the list.',
        fcd_missing: 'Record what is missing', fcd_missing_note: 'From the statement',
        fcd_moves: 'Charges in this period', fcd_moves_hint: 'Tick the ones that appear on your statement.', fcd_checked: 'Ticked: {v}', fcd_nomoves: 'No charges recorded in this period.', fcd_mark: 'Tick {n}', fcd_unmark: 'Untick {n}', fcd_refund: 'Refund',
        fcd_pay: 'Pay card', fcd_pay_amount: 'How much did you pay?', fcd_pay_from: 'Where did it come from?', fcd_pay_date: 'Payment date', fcd_pay_book: 'From which book?', fcd_pay_save: 'Save payment', fcd_pay_note: 'Paying your card is not a new expense: it was recorded when you bought.', fcd_paid_ok: 'Payment saved',
        fcd_edit: 'Change details', fcd_del: 'Delete card', fcd_del_ask: 'Delete the card “{n}”?', fcd_del_body: 'Its movements stay; they just stop saying which card they are from.', fcd_deleted: 'Card deleted', fcd_saved: 'Card saved',
        fcd_new_t: 'New card', fcd_edit_t: 'Change card', fcd_name: 'What do you call it?', fcd_name_ph: 'The blue one', fcd_bank_l: 'Bank (optional)', fcd_last4: 'Last 4 digits (optional)', fcd_cut: 'Closing day', fcd_payd: 'Payment due day', fcd_days_hint: 'They are on your statement. If a month is shorter, its last day is used.', fcd_save: 'Save card',
        fcd_which: 'Which card?', fcd_other: 'Another', fcd_row_pay: 'Card payment {n}', fcd_pf_sub: '{n} cards', fcd_pf_sub1: '1 card', fcd_pf_sub0: 'Bank, closing and due day', fcd_offline: 'This cannot be saved without internet.',
        e_CARD_NAME: 'Give the card a short name.', e_CARD_BANK: 'The bank name is too long.', e_LAST4: 'It is 4 digits, or leave it empty.', e_CUT_DAY: 'The closing day goes from 1 to 31.', e_PAY_DAY: 'The due day goes from 1 to 31.', e_TOO_MANY_CARDS: 'You already have the maximum number of cards.',
    },
};

const PRESETS = { a: { need: 50, want: 30, save: 10, invest: 10 }, b: { need: 50, want: 30, save: 20, invest: 0 } };
const KEYS = ['need', 'want', 'save', 'invest'];
const sameSplit = (a, b) => !!a && !!b && KEYS.every((k) => Number(a[k]) === Number(b[k]));
const presetOf = (split) => (sameSplit(split, PRESETS.a) ? 'a' : sameSplit(split, PRESETS.b) ? 'b' : 'mine');

// ---- punto de equilibrio: cuentas puras ----
// Negocio: ventas = gastos fijos ÷ (1 − mercancía/ventas)
function bizPoint(b) {
    const s = (b && b.salesCents) || 0; const k = (b && b.costCents) || 0; const f = (b && b.fixedCents) || 0;
    if (!s && !k && !f) return { state: 'empty' };
    if (!s) return { state: 'nosales', fixed: f };
    const ratio = k / s;
    if (ratio >= 1) return { state: 'loss', ratio, fixed: f };
    if (!f) return { state: 'nofixed', ratio };
    return { state: 'ok', ratio, fixed: f, point: Math.round(f / (1 - ratio)) };
}
// Personal: lo mínimo que tiene que entrar = lo básico + los abonos a deudas
function personalPoint(p) {
    const need = (p && p.needCents) || 0; const debt = (p && p.debtCents) || 0; const income = (p && p.incomeCents) || 0;
    return { empty: !need && !debt && !income, min: need + debt, need, debt, income, diff: income - need - debt };
}
// «¿Alcanza?»: manda el tope de la categoría; si no tiene, lo que queda de necesidades o de gustos según «Mi reparto»
function fits(want, { categories, caps, spent }) {
    if (!want || !(want.amountCents > 0)) return null;
    const own = (categories || []).find((c) => c.category === want.category);
    if (own && own.budgetCents > 0) return want.amountCents <= own.budgetCents - own.spentCents;
    const kind = want.need === 'need' ? 'need' : 'want';
    if (!caps || !caps[kind]) return null;
    return want.amountCents <= caps[kind] - ((spent && spent[kind]) || 0);
}
// Cuánto va de cada parte este mes (solo lo personal)
function splitMonth({ split, sum, history, month }) {
    const base = split.incomeCents || (sum && sum.myIncomeCents) || 0;
    const spent = { need: 0, want: 0, save: 0, invest: 0 };
    (history || []).forEach((e) => { if (String(e.date).startsWith(month)) spent[e.need === 'need' ? 'need' : 'want'] += e.amountCents; });
    ((sum && sum.categories) || []).forEach((c) => { if (c.category === 'invest' || c.category === 'debt_pay') spent.invest += c.spentCents; });
    const came = (sum && sum.myIncomeCents) || 0;
    const both = !split.invest; // sin renglón de inversión (50-30-20): lo abonado o invertido cuenta dentro del ahorro
    spent.save = came ? Math.max(0, came - spent.need - spent.want - (both ? 0 : spent.invest)) : 0;
    if (both) spent.invest = 0;
    const caps = base ? Object.fromEntries(KEYS.map((k) => [k, Math.round((base * split[k]) / 100)])) : null;
    return { base, came, spent, caps, both };
}

// ============ DIBUJO ============  c = { T, esc, money, catName, dateLabel, dayLabel, num, unitText }
const line = (c, label, value, cls) => `<div class="fpe-row${cls ? ` ${cls}` : ''}"><span>${c.esc(label)}</span><b>${c.esc(value)}</b></div>`;
const verdict = (c, ok, text) => `<p class="fpe-verdict ${ok ? 'ok' : 'bad'}" role="status"><i aria-hidden="true">${ok ? '✓' : '!'}</i><span>${c.esc(text)}</span></p>`;

function beChart(c, { fixed, ratio, point, now }) {
    const CH = typeof window !== 'undefined' ? window.MiFinCharts : null;
    if (!CH) return '';
    const W = 340; const H = 196; const L = 46; const R = 330; const T = 12; const B = 162;
    const wantX = Math.max(point * 1.8, (now || 0) * 1.15);
    const xa = CH.axisScale(wantX); const maxX = xa.topPesos * 100;
    const ya = CH.axisScale(Math.max(maxX, fixed + ratio * maxX)); const maxY = ya.topPesos * 100;
    const x = (v) => Math.round((L + (Math.min(v, maxX) / maxX) * (R - L)) * 10) / 10;
    const y = (v) => Math.round((B - (Math.min(v, maxY) / maxY) * (B - T)) * 10) / 10;
    const lab = (pesos, unit) => c.esc(CH.axisLabel(pesos, unit, c));
    const grid = ya.ticks.map((t) => `<line class="g" x1="${L}" x2="${R}" y1="${y(t * 100)}" y2="${y(t * 100)}"/><text x="${L - 5}" y="${y(t * 100) + 3.5}" text-anchor="end">${t ? lab(t, ya.unit) : '0'}</text>`).join('');
    const xt = xa.ticks.map((t, i) => (i === 0 ? '' : `<text x="${x(t * 100)}" y="${B + 14}" text-anchor="${i === xa.ticks.length - 1 ? 'end' : 'middle'}">${lab(t, xa.unit)}</text>`)).join('');
    const today = now > 0 ? `<line class="today" x1="${x(now)}" x2="${x(now)}" y1="${T}" y2="${B}"/>` : '';
    const keys = [['s', 'fpe_l_sales'], ['k', 'fpe_l_cost'], ['f', 'fpe_l_fixed']].concat(now > 0 ? [['t', 'fpe_l_today']] : []);
    return `<figure class="fpe-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${c.esc(c.T('fpe_aria', { p: c.money(point), f: c.money(fixed) }))}">${grid}${xt}<text class="xl" x="${(L + R) / 2}" y="${H - 4}" text-anchor="middle">${c.esc(c.T('fpe_x'))}</text>${today}<line class="f" x1="${x(0)}" y1="${y(fixed)}" x2="${x(maxX)}" y2="${y(fixed)}"/><line class="k" x1="${x(0)}" y1="${y(fixed)}" x2="${x(maxX)}" y2="${y(fixed + ratio * maxX)}"/><line class="s" x1="${x(0)}" y1="${y(0)}" x2="${x(maxX)}" y2="${y(maxX)}"/><circle cx="${x(point)}" cy="${y(point)}" r="4.5"/></svg><figcaption>${keys.map(([cls, key]) => `<span><i class="${cls}" aria-hidden="true"></i>${c.esc(c.T(key))}</span>`).join('')}</figcaption></figure>`;
}

function mineCard(c, personal, paused) {
    const p = personalPoint(personal.base);
    if (p.empty) return `<section class="mi-card fpe"><h3>${c.esc(c.T('fpe_min_h'))}</h3><p class="mi-muted" style="margin:0">${c.esc(c.T('fpe_empty'))}</p>${paused ? '' : `<button type="button" class="mi-btn fin-mid" data-act="fin-sec" data-value="add">${c.esc(c.T('fpe_go'))}</button>`}</section>`;
    const foot = personal.months > 1 ? c.T('fpe_avg', { n: personal.months }) : c.T(personal.months === 1 ? 'fpe_avg1' : 'fpe_now');
    const say = !p.income ? `<p class="mi-muted" style="margin:0">${c.esc(c.T('fpe_no_in'))}</p>` : verdict(c, p.diff >= 0, c.T(p.diff >= 0 ? 'fpe_over' : 'fpe_short', { v: c.money(Math.abs(p.diff)) }));
    return `<section class="mi-card fpe"><h3>${c.esc(c.T('fpe_min_h'))}</h3><div class="fc-hero"><small>${c.esc(c.T('fpe_min_l'))}</small><div class="fc-big">${c.esc(c.money(p.min))}</div></div>${say}<div class="fpe-rows">${line(c, c.T('fpe_basic'), c.money(p.need))}${line(c, c.T('fpe_debt'), c.money(p.debt))}${line(c, c.T('fpe_in'), c.money(p.income))}</div><p class="mi-muted" style="margin:0">${c.esc(foot)}</p></section>`;
}

function bizCard(c, biz, name) {
    const p = bizPoint(biz.base);
    const head = `<h3>${c.esc(c.T('fpe_biz_h', { b: name }))}</h3>`;
    const only = (key, vars) => `<section class="mi-card fpe">${head}<p class="mi-muted" style="margin:0">${c.esc(c.T(key, vars))}</p></section>`;
    if (p.state === 'empty') return only('fpe_biz_empty');
    if (p.state === 'nosales') return only('fpe_nosales', { v: c.money(p.fixed) });
    if (p.state === 'loss') return only('fpe_loss');
    if (p.state === 'nofixed') return only('fpe_nofixed');
    const now = (biz.current && biz.current.salesCents) || 0;
    const rows = `${line(c, c.T('fpe_fixed'), c.money(p.fixed))}${line(c, c.T('fpe_ratio'), c.money(Math.round(p.ratio * 10000)))}${line(c, c.T(biz.months ? 'fpe_sales' : 'fpe_sales_now'), c.money(biz.base.salesCents))}`;
    return `<section class="mi-card fpe">${head}<div class="fc-hero"><small>${c.esc(c.T('fpe_biz_l'))}</small><div class="fc-big">${c.esc(c.money(p.point))}</div></div>${verdict(c, now >= p.point, c.T(now >= p.point ? 'fpe_above' : 'fpe_below', { v: c.money(Math.abs(now - p.point)) }))}${beChart(c, { fixed: p.fixed, ratio: p.ratio, point: p.point, now })}<div class="fpe-rows">${rows}</div><p class="mi-muted" style="margin:0">${c.esc(c.T('fpe_note'))}</p></section>`;
}

function beView(c, data, { bizName, paused }) {
    return `${data.personal ? mineCard(c, data.personal, paused) : ''}${data.biz ? bizCard(c, data.biz, bizName) : ''}`;
}

function repView(c, { split, sum, wants, history, month, paused }) {
    const m = splitMonth({ split, sum, history, month });
    const on = presetOf(split);
    const chip = (id, label) => `<button type="button" data-act="fin-split-use" data-value="${id}" aria-pressed="${on === id}">${c.esc(label)}</button>`;
    const chips = `<div class="fin-chiprow" role="group" aria-label="${c.esc(c.T('frp_h'))}">${chip('a', '50-30-10-10')}${chip('b', '50-30-20')}${chip('mine', c.T('frp_mine'))}</div>`;
    const bar = (cls, spent, cap) => `<div class="frp-bar" aria-hidden="true"><i class="${cls}" style="width:${cap > 0 ? Math.min(100, (spent / cap) * 100).toFixed(1) : spent > 0 ? 100 : 0}%"></i></div>`;
    const row = (key) => {
        const spent = m.spent[key]; const cap = m.caps[key]; const save = key === 'save'; const over = !save && spent > cap;
        const note = save ? (!m.came ? c.T('frp_noin') : spent >= cap ? c.T('frp_saved', { v: c.money(spent) }) : c.T('frp_saving', { v: c.money(spent), b: c.money(cap) }))
            : over ? c.T('frp_over', { v: c.money(spent - cap) }) : c.T('frp_left', { v: c.money(cap - spent) });
        const right = save ? c.T('frp_goal', { v: c.money(cap) }) : c.T('frp_of', { a: c.money(spent), b: c.money(cap) });
        return `<div class="frp-row"><div class="frp-top"><b>${c.esc((split.names && split.names[key]) || c.T(save && m.both ? 'frp_save_all' : `frp_${key}`))} <small>${split[key]}%</small></b><span>${c.esc(right)}</span></div>${bar(over ? 'over' : key, spent, cap)}<small class="${over ? 'bad' : ''}">${over ? '! ' : ''}${c.esc(note)}</small></div>`;
    };
    const card = !m.caps
        ? `<section class="mi-card"><p style="margin:0">${c.esc(c.T('frp_ask'))}</p>${paused ? '' : `<button type="button" class="mi-btn fin-mid" data-act="fin-pf" data-value="split">${c.esc(c.T('frp_ask_go'))}</button>`}</section>`
        : `<section class="mi-card frp"><div class="frp-base"><span>${c.esc(c.T('frp_over_base', { v: c.money(m.base) }))}</span>${paused ? '' : `<button type="button" class="fc-link" data-act="fin-pf" data-value="split">${c.esc(c.T('frp_change'))}</button>`}</div>${KEYS.filter((k) => split[k] > 0 || m.spent[k] > 0).map(row).join('')}</section>`;
    const list = (wants || []).slice(0, 6).map((w) => {
        const ok = fits(w, { categories: sum && sum.categories, caps: m.caps, spent: m.spent });
        const tag = !(w.amountCents > 0) ? `<em class="fin-tag">${c.esc(c.T('frp_noprice'))}</em>` : ok === null ? '' : `<em class="fin-tag ${ok ? 'in' : 'bad'}">${ok ? '✓ ' : '! '}${c.esc(c.T(ok ? 'frp_yes' : 'frp_wait'))}</em>`;
        return `<div class="frp-want"><div><b>${c.esc(w.name)}</b><small>${tag}${c.esc(c.catName(w.category))}</small></div><span class="fin-amt">${w.amountCents > 0 ? c.esc(c.money(w.amountCents)) : ''}</span></div>`;
    }).join('');
    return `${chips}${card}<section class="mi-card"><h3>${c.esc(c.T('frp_wants_h'))}</h3>${list || `<p class="mi-muted" style="margin:0">${c.esc(c.T('frp_none'))}</p>`}<button type="button" class="mi-btn ghost fin-mid" data-act="buy-open-cart">${c.esc(c.T('frp_list'))}</button></section><p class="mi-muted" style="margin:0">${c.esc(c.T('frp_note'))}</p>`;
}

const cardTitle = (card) => [card.name, card.bank, card.last4 ? `····${card.last4}` : ''].filter(Boolean).join(' · ');
const STATUS = { ok: ['in', 'fcd_ok'], diff: ['bad', 'fcd_diff'], todo: ['', 'fcd_todo'] };
const CARD_IC = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/></svg>';

function cardList(c, cards, { paused }) {
    const add = paused ? '' : `<button type="button" class="mi-btn fin-mid" data-act="fin-card-add">${c.esc(c.T('fcd_add'))}</button>`;
    const foot = `<p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_privacy'))}</p>`;
    if (!cards.length) return `<section class="mi-card"><p style="margin:0">${c.esc(c.T('fcd_empty'))}</p>${add}</section>${foot}`;
    const rows = cards.map((card) => {
        const st = STATUS[card.status];
        return `<button type="button" class="mi-wr fcd-row" data-act="fin-card-open" data-id="${card.id}"><i class="mi-wi" aria-hidden="true">${CARD_IC}</i><span class="mi-wt"><b>${c.esc(cardTitle(card))}</b><small>${c.esc(c.T('fcd_dates', { c: card.cutDay, p: card.payDay }))}</small></span><span class="fcd-owe"><small>${c.esc(c.T('fcd_owe'))}</small><b>${c.esc(c.money(Math.max(0, card.owedCents)))}</b>${st ? `<em class="fin-tag ${st[0]}">${c.esc(c.T(st[1]))}</em>` : ''}</span></button>`;
    }).join('');
    return `<div class="mi-wl">${rows}</div>${add}${foot}`;
}

// El detalle de una tarjeta: su periodo, el cuadre y el pago. `ui` = { total, totalError, busy, pay, books, today, paused }
function cardDetail(c, d, ui) {
    const { card, cycle } = d;
    const nav = `<div class="fin-month"><button type="button" class="mi-icon-btn" data-act="fin-card-cut" data-value="${d.prevCut}" aria-label="${c.esc(c.T('f_prev'))}" ${d.prevCut ? '' : 'disabled'}>‹</button><strong aria-live="polite">${c.esc(c.T('fcd_cycle', { a: c.dayLabel(cycle.from), b: c.dayLabel(cycle.to) }))}</strong><button type="button" class="mi-icon-btn" data-act="fin-card-cut" data-value="${d.nextCut}" aria-label="${c.esc(c.T('f_next_m'))}" ${d.nextCut ? '' : 'disabled'}>›</button></div>`;
    const when = `<p class="mi-muted fcd-when">${c.esc(cycle.closed ? c.T('fcd_payon', { d: c.dateLabel(cycle.payOn) }) : c.T('fcd_open'))}${d.paidCents > 0 ? ` · ${c.esc(c.T('fcd_paid', { v: c.money(d.paidCents) }))}` : ''}</p>`;
    const has = d.totalCents !== null && d.totalCents !== undefined; const diff = has ? d.totalCents - d.chargesCents : 0;
    const kpi = (key, value, cls) => `<div${cls ? ` class="${cls}"` : ''}><small>${c.esc(c.T(key))}</small><b>${c.esc(value)}</b></div>`;
    const kpis = `<div class="fcd-kpis">${kpi('fcd_bank', has ? c.money(d.totalCents) : '—')}${kpi('fcd_mine_k', c.money(d.chargesCents))}${kpi('fcd_dif', has ? c.money(Math.abs(diff)) : '—', !has ? '' : diff === 0 ? 'ok' : 'bad')}</div>`;
    const say = !has ? `<p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_s_none'))}</p>` : verdict(c, diff === 0, diff === 0 ? c.T('fcd_s_ok').replace(/^✓\s*/, '') : c.T(diff > 0 ? 'fcd_s_more' : 'fcd_s_less', { v: c.money(Math.abs(diff)) }));
    const totalForm = ui.paused ? '' : `<form id="mi-fin-cardtotal-form" class="fcd-total" novalidate><label for="mi-fin-cd-total">${c.esc(c.T('fcd_total_l'))}</label><div><input id="mi-fin-cd-total" type="text" inputmode="decimal" data-money data-ff="cdTotal" maxlength="20" autocomplete="off" value="${c.esc(ui.total)}"><button type="submit" class="mi-btn small" ${ui.busy ? 'disabled' : ''}>${c.esc(c.T('fcd_total_save'))}</button></div></form>${ui.totalError ? `<p class="mi-err" role="alert">${c.esc(ui.totalError)}</p>` : ''}`;
    const missing = has && diff > 0 && !ui.paused ? `<button type="button" class="mi-btn fin-mid" data-act="fin-card-missing" data-value="${diff}">${c.esc(c.T('fcd_missing'))}</button>` : '';
    const rows = d.movements.map((m) => {
        const name = m.note || (m.kind === 'income' ? c.T('fcd_refund') : c.catName(m.category));
        return `<div class="fcd-mv${m.ok ? ' on' : ''}"><button type="button" class="fcd-tick" data-act="fin-card-ok" data-id="${m.id}" data-value="${m.ok ? 0 : 1}" aria-pressed="${m.ok}" aria-label="${c.esc(c.T(m.ok ? 'fcd_unmark' : 'fcd_mark', { n: name }))}" ${ui.paused ? 'disabled' : ''}>${m.ok ? '✓' : ''}</button><div><b>${c.esc(name)}</b><small>${c.esc(`${c.dayLabel(m.date)} · ${m.kind === 'income' ? c.T('fcd_refund') : c.catName(m.category)}`)}</small></div><span class="fin-amt">${m.cents < 0 ? '−' : ''}${c.esc(c.money(Math.abs(m.cents)))}</span></div>`;
    }).join('');
    const moves = `<section class="mi-card"><h3>${c.esc(c.T('fcd_moves'))}</h3>${d.movements.length ? `<p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_moves_hint'))}</p>${rows}<p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_checked', { v: c.money(d.checkedCents) }))}</p>` : `<p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_nomoves'))}</p>`}</section>`;
    let pay = '';
    if (!ui.paused) {
        const f = ui.pay;
        if (!f) pay = `<button type="button" class="mi-btn ghost fin-mid" data-act="fin-card-payopen">${c.esc(c.T('fcd_pay'))}</button>`;
        else {
            const acc = ['debit', 'cash'].map((a) => `<button type="button" data-act="fin-card-payacc" data-value="${a}" aria-pressed="${f.account === a}">${c.esc(c.T(`f_acc_${a}`))}</button>`).join('');
            const book = ui.books.length ? `<div class="mi-field"><label for="mi-fin-cd-book">${c.esc(c.T('fcd_pay_book'))}</label><select id="mi-fin-cd-book" data-ff="cdPayBook">${[{ id: 0, name: c.T('f_b_me') }].concat(ui.books).map((b) => `<option value="${b.id}"${f.book === b.id ? ' selected' : ''}>${c.esc(b.name)}</option>`).join('')}</select></div>` : '';
            pay = `<form class="mi-card" id="mi-fin-cardpay-form" novalidate><h3>${c.esc(c.T('fcd_pay'))}</h3><div class="mi-field"><label for="mi-fin-cd-pay">${c.esc(c.T('fcd_pay_amount'))}</label><input id="mi-fin-cd-pay" type="text" inputmode="decimal" data-money data-ff="cdPayAmount" maxlength="20" autocomplete="off" value="${c.esc(f.amount)}"></div><p class="fin-lbl">${c.esc(c.T('fcd_pay_from'))}</p><div class="fin-chiprow" role="group" aria-label="${c.esc(c.T('fcd_pay_from'))}">${acc}</div><div class="mi-field"><label for="mi-fin-cd-date">${c.esc(c.T('fcd_pay_date'))}</label><input id="mi-fin-cd-date" type="date" data-ff="cdPayDate" max="${ui.maxDate}" value="${c.esc(f.date)}"></div>${book}<p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_pay_note'))}</p>${f.error ? `<p class="mi-err" role="alert">${c.esc(f.error)}</p>` : ''}<div class="mi-actions"><button type="submit" class="mi-btn" ${f.busy ? 'disabled' : ''}>${c.esc(c.T(f.busy ? 'f_saving' : 'fcd_pay_save'))}</button><button type="button" class="mi-btn ghost" data-act="fin-card-paycancel">${c.esc(c.T('cancel'))}</button></div></form>`;
        }
    }
    const edit = ui.paused ? '' : `<div class="fcd-foot"><button type="button" class="fc-link" data-act="fin-card-edit" data-id="${card.id}">${c.esc(c.T('fcd_edit'))}</button></div>`;
    return `<section class="mi-card fcd-sum"><div class="fcd-owed"><small>${c.esc(c.T('fcd_owe'))}</small><b>${c.esc(c.money(Math.max(0, card.owedCents)))}</b>${card.openingCents > 0 && card.owedCents > 0 ? `<small>${c.esc(c.T('fcd_owed_in', { v: c.money(Math.min(card.openingCents, card.owedCents)) }))}</small>` : ''}</div>${nav}${when}${kpis}${say}${totalForm}${missing}</section>${moves}${pay}${edit}<p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_privacy'))}</p>`;
}

// El formulario de una tarjeta (Mi perfil › Mis tarjetas)
function cardForm(c, f) {
    const field = (ff, key, value, extra) => `<div class="mi-field"><label for="mi-fin-${ff}">${c.esc(c.T(key))}</label><input id="mi-fin-${ff}" type="text" data-ff="${ff}" autocomplete="off" value="${c.esc(value)}" ${extra}></div>`;
    return `<form class="mi-card" id="mi-fin-card-form" novalidate><h3>${c.esc(c.T(f.id ? 'fcd_edit_t' : 'fcd_new_t'))}</h3>${field('cdName', 'fcd_name', f.name, `maxlength="24" placeholder="${c.esc(c.T('fcd_name_ph'))}"`)}${field('cdBank', 'fcd_bank_l', f.bank, 'maxlength="24"')}${field('cdLast4', 'fcd_last4', f.last4, 'maxlength="4" inputmode="numeric"')}<div class="fcd-days">${field('cdCut', 'fcd_cut', f.cutDay, 'maxlength="2" inputmode="numeric"')}${field('cdPay', 'fcd_payd', f.payDay, 'maxlength="2" inputmode="numeric"')}</div><p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_days_hint'))}</p>${field('cdOwed', 'fcd_owed_l', f.owed || '', 'maxlength="20" inputmode="decimal" data-money placeholder="$0"')}<p class="mi-muted" style="margin:0">${c.esc(c.T('fcd_owed_hint'))}</p>${f.error ? `<p class="mi-err" role="alert">${c.esc(f.error)}</p>` : ''}<div class="mi-actions"><button type="submit" class="mi-btn" ${f.busy ? 'disabled' : ''}>${c.esc(c.T(f.busy ? 'f_saving' : 'fcd_save'))}</button><button type="button" class="mi-btn ghost" data-act="fin-card-cancel">${c.esc(c.T('cancel'))}</button></div></form>`;
}

const api = { TXT, PRESETS, presetOf, bizPoint, personalPoint, fits, splitMonth, cardTitle, beView, repView, cardList, cardDetail, cardForm };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiFinMore = api;
})();
