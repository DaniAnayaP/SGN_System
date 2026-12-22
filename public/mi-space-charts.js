// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «gráficos de inicio ... entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiSpaceCharts (y module.exports para las pruebas de Node). mi-space.js lo arma con lo que necesita (textos, API, dinero, abrir un espacio) y lo pinta en «Mis espacios»:
//   · ARRIBA (antes de las tarjetas de espacios): «Cómo van tus espacios» = lo que te deben y lo que debes, 4 cifras tocables (pagos por confirmar, los que esperas, metas logradas, gastos de la semana).
//   · EN CADA TARJETA de espacio: una barra con su saldo y su renglón «gastos esta semana · pagos por confirmar» (el mismo servidor, la misma cuenta que ya ves adentro).
//   · ABAJO: «En qué se va tu parte» (periodo: este mes · 3 meses · año), «Tu parte, mes a mes» (6 columnas con su cifra escrita) y «Metas compartidas» (avance de cada una). Todo con «Ver como tabla».
// Reglas: solo lectura (GET /api/public/mi/space/overview); la cifra de gasto es SIEMPRE tu parte (lo que te toca pagar), nunca el total del grupo; sin espacios, o sin datos, NO se pintan ceros (la pantalla ya explica para qué sirven los espacios);
// el rojo rayado sale solo en lo que necesita tu atención (pagos por confirmar) y siempre con icono Y palabra; sin conexión no se pinta (los espacios necesitan internet); todo lo que viene del servidor pasa por esc().
// ---------------------------------------------------------------------------
(function () {
'use strict';

const K = typeof window !== 'undefined' ? window.MiSvcCharts : require('./mi-svc-charts.js');
const PERIODS = ['month', '3m', 'year'];
const TOP_CATEGORIES = 5;
const GOALS_SHOWN = 4;

const TXT = {
    es: {
        spc_how: 'Cómo van tus espacios', spc_sub: 'Lo que te deben y lo que debes, juntando todos tus espacios.', spc_owed: 'Te deben', spc_owe: 'Debes', spc_in_one: 'en 1 espacio', spc_in_many: 'en {n} espacios',
        spc_nobody_owes: 'Nadie te debe por ahora.', spc_you_owe_none: 'No debes nada por ahora.', spc_allgood: 'Estás a mano en todos tus espacios',
        spc_other_one: '1 espacio está en otra moneda y no se suma aquí: su cifra está en su tarjeta.', spc_other_many: '{n} espacios están en otra moneda y no se suman aquí: su cifra está en su tarjeta.',
        spc_t_confirm: 'Por confirmar', spc_t_wait: 'Esperas', spc_t_wait_sub: 'que confirmen', spc_t_goals: 'Metas logradas', spc_t_goals_sub: 'de {n}', spc_t_week: 'Gastos esta semana',
        spc_tap: 'Toca una cifra con flecha para ir a su detalle.',
        spc_exp_one: '1 gasto', spc_exp_many: '{n} gastos', spc_sp_week: '{exp} esta semana · {amount}', spc_sp_quiet: 'Sin gastos esta semana',
        spc_sp_confirm_one: '1 pago por confirmar', spc_sp_confirm_many: '{n} pagos por confirmar', spc_sp_wait_one: 'Esperas 1 confirmación', spc_sp_wait_many: 'Esperas {n} confirmaciones',
        spc_cat_title: 'En qué se va tu parte', spc_cat_sub: 'Solo lo que te toca pagar de cada gasto compartido, no el total del grupo.', spc_cat_none: 'No hay gastos tuyos en este periodo. Prueba con otro.', spc_cat_note: 'Es tu parte de cada gasto. Los espacios en otra moneda no se suman.',
        spc_th_cat: 'Categoría', spc_th_n: 'Gastos', spc_th_amount: 'Tu parte', spc_th_pct: '% del total', spc_others_n: 'Junta {n} categorías',
        spc_months_title: 'Tu parte, mes a mes', spc_months_sub: 'Lo que te tocó pagar en tus espacios en los últimos 6 meses.', spc_months_none: 'Todavía no hay gastos tuyos en estos 6 meses.', spc_months_fact: 'Este mes llevas {now}; el mes pasado fueron {prev}.', spc_months_fact_new: 'Este mes llevas {now}; el mes pasado no hubo gastos tuyos.',
        spc_months_aria: 'Tu parte de los gastos, columna por mes: {list}', spc_th_month: 'Mes', spc_months_note: 'La cifra de cada columna es tu parte de los gastos de ese mes.',
        spc_goals_title: 'Metas compartidas', spc_goals_sub: 'Lo que juntan entre todos en cada meta. Toca una para abrirla.', spc_goals_prog: 'Avance de las metas', spc_goals_ring: 'logrado', spc_goals_ring_none: 'sin avance', spc_goals_done: '{done} de {n} logradas', spc_goals_got: 'Han juntado {got} de {target}.',
        spc_goal_of: '{got} de {target}', spc_goal_done: 'Lograda', spc_goal_in: 'En «{name}»', spc_goals_more: 'Y {n} más: ábrelas desde su espacio.', spc_th_goal: 'Meta', spc_th_space: 'Espacio', spc_th_got: 'Aportado', spc_th_target: 'Meta', spc_th_goalpct: 'Avance',
        m_sp_ch_go: 'Abre el espacio donde está esa cifra: en «Cuentas» los pagos por confirmar, o en «Metas» las metas.', m_sp_ch_go_e: 'Tocas «Por confirmar» y llegas directo a confirmar el pago.',
        m_sp_ch_goal: 'Abre la meta compartida en su espacio, para aportar o ver quién ha puesto qué.', m_sp_ch_goal_e: 'Quieres aportar a «Vacaciones».',
        m_sp_ch_period: 'Cambia el periodo de «En qué se va tu parte»: este mes, los últimos 3 meses o el año.', m_sp_ch_period_e: 'Ver en qué se fue tu parte en todo el año.',
        m_sp_ch_table: 'Muestra u oculta los mismos números en una tabla, para leerlos con calma.', m_sp_ch_table_e: 'Prefieres ver cada mes en renglones.',
    },
    en: {
        spc_how: 'How your spaces are doing', spc_sub: 'What you are owed and what you owe, across all your spaces.', spc_owed: 'You are owed', spc_owe: 'You owe', spc_in_one: 'in 1 space', spc_in_many: 'in {n} spaces',
        spc_nobody_owes: 'Nobody owes you right now.', spc_you_owe_none: 'You owe nothing right now.', spc_allgood: 'You are even in all your spaces',
        spc_other_one: '1 space uses another currency and is not added here: its figure is on its card.', spc_other_many: '{n} spaces use another currency and are not added here: their figures are on their cards.',
        spc_t_confirm: 'To confirm', spc_t_wait: 'You wait', spc_t_wait_sub: 'for confirmation', spc_t_goals: 'Goals reached', spc_t_goals_sub: 'of {n}', spc_t_week: 'Expenses this week',
        spc_tap: 'Tap a figure with an arrow to go to its detail.',
        spc_exp_one: '1 expense', spc_exp_many: '{n} expenses', spc_sp_week: '{exp} this week · {amount}', spc_sp_quiet: 'No expenses this week',
        spc_sp_confirm_one: '1 payment to confirm', spc_sp_confirm_many: '{n} payments to confirm', spc_sp_wait_one: 'You wait for 1 confirmation', spc_sp_wait_many: 'You wait for {n} confirmations',
        spc_cat_title: 'Where your share goes', spc_cat_sub: 'Only what you have to pay of each shared expense, not the group total.', spc_cat_none: 'There are no expenses of yours in this period. Try another one.', spc_cat_note: 'It is your share of each expense. Spaces in another currency are not added.',
        spc_th_cat: 'Category', spc_th_n: 'Expenses', spc_th_amount: 'Your share', spc_th_pct: '% of total', spc_others_n: 'Adds up {n} categories',
        spc_months_title: 'Your share, month by month', spc_months_sub: 'What you had to pay in your spaces over the last 6 months.', spc_months_none: 'There are no expenses of yours in these 6 months yet.', spc_months_fact: 'This month you are at {now}; last month it was {prev}.', spc_months_fact_new: 'This month you are at {now}; last month there were no expenses of yours.',
        spc_months_aria: 'Your share of the expenses, one column per month: {list}', spc_th_month: 'Month', spc_months_note: 'Each column shows your share of that month’s expenses.',
        spc_goals_title: 'Shared goals', spc_goals_sub: 'What you all have saved for each goal. Tap one to open it.', spc_goals_prog: 'Goal progress', spc_goals_ring: 'reached', spc_goals_ring_none: 'no progress', spc_goals_done: '{done} of {n} reached', spc_goals_got: 'You have saved {got} of {target}.',
        spc_goal_of: '{got} of {target}', spc_goal_done: 'Reached', spc_goal_in: 'In “{name}”', spc_goals_more: 'And {n} more: open them from their space.', spc_th_goal: 'Goal', spc_th_space: 'Space', spc_th_got: 'Saved', spc_th_target: 'Goal', spc_th_goalpct: 'Progress',
        m_sp_ch_go: 'Opens the space where that figure is: payments to confirm under “Balances”, goals under “Goals”.', m_sp_ch_go_e: 'You tap “To confirm” and land right where you confirm the payment.',
        m_sp_ch_goal: 'Opens the shared goal in its space, to contribute or see who has put in what.', m_sp_ch_goal_e: 'You want to contribute to “Vacation”.',
        m_sp_ch_period: 'Changes the period of “Where your share goes”: this month, the last 3 months or the year.', m_sp_ch_period_e: 'See where your share went across the whole year.',
        m_sp_ch_table: 'Shows or hides the same numbers as a table, to read them calmly.', m_sp_ch_table_e: 'You prefer to see each month in rows.',
    },
};

function MiSpaceCharts(H, C) {
    if (!K) return null;
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', K.TXT.es); H.addTexts('en', K.TXT.en);
    const ST = { period: 'month', open: {}, data: null, error: false, periodErr: false, busy: false, seq: 0 };
    const P = K.pure; const U = K.ui({ T, esc, lang: () => H.lang(), locale: () => H.locale() });
    const lang = () => H.lang(); const loc = () => H.locale();
    const ic = U.ic;
    const cur = () => (ST.data && ST.data.currency) || 'MXN';
    const cm = (cents, cc) => P.compactMoney(cents, lang(), loc(), cc || cur());
    const full = (cents, cc) => C.money(cents, cc || cur());
    const expTxt = (n) => T(n === 1 ? 'spc_exp_one' : 'spc_exp_many', { n });
    const ready = () => !!(ST.data && !ST.data.empty && navigator.onLine !== false);
    const loadingCard = () => U.card(T('spc_how'), `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('sc_loading'))}"></div></div>`, 'ic-hero');

    // ---- arriba: Cómo van tus espacios
    function hero() {
        if (!ST.data && !ST.error) return loadingCard();
        if (!ready()) return '';
        const d = ST.data; const t = d.totals; const max = Math.max(t.owedCents, t.oweCents);
        const where = (n) => (n > 0 ? T(n === 1 ? 'spc_in_one' : 'spc_in_many', { n }) : '');
        const row = (label, icon, cents, n, cls, none) => `<div class="ic-rb${cents ? '' : ' z'}"><div class="ic-rl"><span>${ic(icon, 'ic-ni')}${esc(label)}</span><b>${esc(cents ? full(cents) : full(0))}</b></div>${U.bar(P.barWidth(cents, max, 3), cls)}<div class="ic-sb">${esc(cents ? where(n) : none)}</div></div>`;
        const allGood = !t.owedCents && !t.oweCents && !t.toConfirm.n && !t.waiting;
        const chip = allGood ? `<div class="ic-chips"><span class="ic-chip">${ic('check')}${esc(T('spc_allgood'))}</span></div>` : '';
        const other = t.otherCurrency > 0 ? `<p class="ic-note">${ic('warn', 'ic-ni')}${esc(T(t.otherCurrency === 1 ? 'spc_other_one' : 'spc_other_many', { n: t.otherCurrency }))}</p>` : '';
        const goalsRows = d.goals.rows; const firstGoal = goalsRows.find((g) => !g.done) || goalsRows[0];
        const tiles = `<div class="ic-fi">${U.tile({ act: t.toConfirm.n ? 'sp-ch-go' : '', value: `bal:${t.toConfirm.spaceId}`, icon: 'hourglass', kind: 'r', label: T('spc_t_confirm'), n: t.toConfirm.n, sub: t.toConfirm.cents ? cm(t.toConfirm.cents) : '', bad: true })}`
            + `${U.tile({ icon: 'clock', kind: 'b', label: T('spc_t_wait'), n: t.waiting, sub: t.waiting ? T('spc_t_wait_sub') : '' })}`
            + `${U.tile({ act: firstGoal ? 'sp-ch-go' : '', value: firstGoal ? `goals:${firstGoal.spaceId}` : '', icon: 'flag', kind: 'g', label: T('spc_t_goals'), n: d.goals.done, sub: d.goals.n ? T('spc_t_goals_sub', { n: d.goals.n }) : '', always: true })}`
            + `${U.tile({ icon: 'cal', kind: 'b', label: T('spc_t_week'), n: d.week.n, sub: d.week.n ? cm(d.week.cents) : '' })}</div>`;
        const tapAny = t.toConfirm.n > 0 || !!firstGoal;
        return U.card(T('spc_how'), `<p class="ic-sub">${esc(T('spc_sub'))}</p>${row(T('spc_owed'), 'down', t.owedCents, t.owedN, 'gg', T('spc_nobody_owes'))}${row(T('spc_owe'), 'up', t.oweCents, t.oweN, 'bl', T('spc_you_owe_none'))}${chip}${tiles}${tapAny ? U.hint(T('spc_tap')) : ''}${other}`, 'ic-hero', '', ST.busy);
    }

    // ---- dentro de cada tarjeta de espacio: su barra de saldo y su renglón de la semana
    function spaceExtra(id) {
        if (!ready()) return '';
        const s = ST.data.spaces.find((x) => x.id === Number(id)); if (!s) return '';
        const max = ST.data.spaces.filter((x) => !x.other).reduce((m, x) => Math.max(m, Math.abs(x.balanceCents)), 0);
        const bar = !s.other && s.balanceCents !== 0 ? `<span class="ic-tr" aria-hidden="true"><i class="ic-fl ${s.balanceCents > 0 ? 'gg' : 'bl'}" style="width:${P.barWidth(Math.abs(s.balanceCents), max, 4)}%"></i></span>` : '';
        const week = s.weekN ? T('spc_sp_week', { exp: expTxt(s.weekN), amount: cm(s.weekCents, s.currency) }) : T('spc_sp_quiet');
        const flag = s.toConfirm ? `<span class="ic-st bad">${ic('hourglass')}${esc(T(s.toConfirm === 1 ? 'spc_sp_confirm_one' : 'spc_sp_confirm_many', { n: s.toConfirm }))}</span>`
            : s.waiting ? `<span class="ic-st">${ic('clock')}${esc(T(s.waiting === 1 ? 'spc_sp_wait_one' : 'spc_sp_wait_many', { n: s.waiting }))}</span>` : '';
        return `<span class="sc-x">${bar}<span class="ic-sb"><span>${esc(week)}</span>${flag}</span></span>`;
    }

    // ---- el periodo y «En qué se va tu parte»
    function byCategory() {
        if (!ready()) return '';
        const d = ST.data; const c = d.categories;
        const seg = U.seg('sp-ch-period', T('sc_per_label'), PERIODS.map((p) => [p, T(`sc_per_${p}`)]), ST.period);
        const err = ST.periodErr ? `<p class="mi-err" role="alert">${esc(T('sc_err_period'))}</p>` : '';
        const head = `<p class="ic-sub">${esc(T('spc_cat_sub'))}</p>${seg}${err}`;
        if (!c.rows.length) return U.card(T('spc_cat_title'), `${head}<p class="ic-em">${esc(T('spc_cat_none'))}</p>`, '', '', ST.busy);
        const { shown, all } = P.topRows(c.rows, TOP_CATEGORIES);
        const max = Math.max(...shown.map((r) => r.cents));
        const name = (r) => (r.key === '_others' ? T('sc_others') : T(`sp_c_${r.key}`));
        const line = `<div class="ic-rl"><span class="ic-mu">${esc(T(`sc_per_${ST.period}`))} · ${esc(P.rangeLabel(ST.period, d.range, T, loc()))}</span><b>${esc(cm(c.totalCents))}</b></div>`;
        const rows = shown.map((r) => `<div class="ic-rb"><div class="ic-rl"><span>${esc(name(r))}</span><b>${esc(cm(r.cents))} <em>${esc(P.pctLabel(r.pct, r.cents))} %</em></b></div>${U.bar(P.barWidth(r.cents, max, 3), 'nt2')}<div class="ic-sb">${esc(expTxt(r.n))}${r.key === '_others' ? ` · ${esc(T('spc_others_n', { n: r.count }))}` : ''}</div></div>`).join('');
        const table = U.tableBlock('sp-ch-table', 'cat', ST.open.cat, [T('spc_th_cat'), T('spc_th_n'), T('spc_th_amount'), T('spc_th_pct')],
            all.map((r) => [esc(T(`sp_c_${r.key}`)), r.n, esc(full(r.cents)), `${esc(P.pctLabel(r.pct, r.cents))} %`]), T('spc_cat_note'));
        return U.card(T('spc_cat_title'), `${head}${line}${rows}${table}`, '', '', ST.busy);
    }

    // ---- Tu parte, mes a mes (6 columnas con su cifra escrita)
    function months() {
        if (!ready()) return '';
        const ms = ST.data.months; const withData = ms.some((m) => m.cents > 0);
        if (!withData) return U.card(T('spc_months_title'), `<p class="ic-sub">${esc(T('spc_months_sub'))}</p><p class="ic-em">${esc(T('spc_months_none'))}</p>`);
        const maxCents = Math.max(...ms.map((m) => m.cents)); const scale = P.moneyScale(maxCents);
        const cols = ms.map((m, i) => ({ key: m.key, label: P.shortMonth(m.key, loc()), values: { v: m.cents / 100 }, bold: i === ms.length - 1 }));
        const list = ms.map((m) => `${P.longMonth(m.key, loc())}: ${m.cents ? full(m.cents) : '0'}`).join('; ');
        const svg = U.columns({ cols, series: [{ key: 'v', cls: 's1' }], scale, fmt: (v) => cm(Math.round(v * 100)), tick: (v) => P.tickLabel(v, lang()), aria: T('spc_months_aria', { list }), labels: 'all' });
        const now = ms[ms.length - 1]; const prev = ms[ms.length - 2];
        const fact = now.cents > 0 && prev && prev.cents > 0 ? T('spc_months_fact', { now: full(now.cents), prev: full(prev.cents) }) : now.cents > 0 ? T('spc_months_fact_new', { now: full(now.cents) }) : '';
        const table = U.tableBlock('sp-ch-table', 'months', ST.open.months, [T('spc_th_month'), T('spc_th_n'), T('spc_th_amount')],
            ms.map((m) => [esc(`${P.longMonth(m.key, loc())} ${m.key.slice(0, 4)}`), m.n, esc(full(m.cents))]), T('spc_months_note'));
        return U.card(T('spc_months_title'), `<p class="ic-sub">${esc(T('spc_months_sub'))}</p><div class="sc-chart">${svg}</div>${fact ? `<p class="ic-tx2">${esc(fact)}</p>` : ''}${table}`);
    }

    // ---- Metas compartidas
    function goals() {
        if (!ready() || !ST.data.goals.n) return '';
        const g = ST.data.goals;
        const right = `<div class="ic-rt"><small>${esc(T('spc_goals_prog'))}</small><div class="ic-big">${esc(T('spc_goals_done', { done: g.done, n: g.n }))}</div>${g.pct !== null ? `<span class="ic-mu">${esc(T('spc_goals_got', { got: full(g.contributedCents), target: full(g.targetCents) }))}</span>` : ''}</div>`;
        const ringEl = U.ring(g.pct, T('spc_goals_ring'), T('spc_goals_ring_none'), g.pct === null ? T('spc_goals_ring_none') : `${g.pct} % ${T('spc_goals_ring')}`);
        const rows = g.rows.slice(0, GOALS_SHOWN).map((r) => {
            const label = `${r.name}: ${T('spc_goal_of', { got: cm(r.contributedCents, r.currency), target: cm(r.targetCents, r.currency) })}`;
            const inner = `<div class="ic-rl"><span>${r.done ? ic('check', 'ic-ni ic-g') : ic('flag', 'ic-ni')}${esc(r.name)}</span><b>${esc(r.pct)} %</b></div>${U.bar(P.barWidth(r.pct, 100, 3), r.done ? 'gg' : 'bl')}<div class="ic-sb"><span>${esc(T('spc_goal_of', { got: cm(r.contributedCents, r.currency), target: cm(r.targetCents, r.currency) }))}</span>${r.done ? `<span class="ic-st">${ic('check')}${esc(T('spc_goal_done'))}</span>` : ''}<span>${esc(T('spc_goal_in', { name: r.spaceName }))}</span></div>`;
            return `<button type="button" class="ic-rb ic-tap" data-act="sp-ch-goal" data-value="${esc(r.spaceId)}" aria-label="${esc(label)}">${inner}</button>`;
        }).join('');
        const more = g.rows.length - GOALS_SHOWN + g.restCount;
        const table = U.tableBlock('sp-ch-table', 'goals', ST.open.goals, [T('spc_th_goal'), T('spc_th_space'), T('spc_th_got'), T('spc_th_target'), T('spc_th_goalpct')],
            g.rows.map((r) => [esc(r.name), esc(r.spaceName), esc(full(r.contributedCents, r.currency)), esc(full(r.targetCents, r.currency)), `${esc(r.pct)} %`]), more > 0 ? T('spc_goals_more', { n: g.restCount }) : '');
        return U.card(T('spc_goals_title'), `<p class="ic-sub">${esc(T('spc_goals_sub'))}</p><div class="ic-rh">${ringEl}${right}</div>${rows}${more > 0 ? `<p class="ic-mu">${esc(T('spc_goals_more', { n: more }))}</p>` : ''}${table}`);
    }

    const rest = () => `${byCategory()}${months()}${goals()}`;

    // ---- datos
    async function load() {
        const seq = ++ST.seq;
        try {
            const out = await H.api('GET', `/space/overview?today=${encodeURIComponent(C.today())}&period=${encodeURIComponent(ST.period)}`);
            if (seq !== ST.seq) return;
            if (out && Array.isArray(out.spaces) && Array.isArray(out.months) && out.totals !== undefined) { ST.data = out; ST.error = false; } else ST.error = true;
        } catch (e) { if (seq !== ST.seq) return; ST.error = true; }
    }
    function reset() { ST.data = null; ST.error = false; ST.periodErr = false; ST.busy = false; ST.seq += 1; ST.period = 'month'; ST.open = {}; }

    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'sp-ch-period':
                if (!PERIODS.includes(v) || v === ST.period) break;
                ST.period = v; ST.busy = true; H.render();
                await load(); ST.busy = false;
                ST.periodErr = !!(ST.error && ST.data && ST.data.period !== ST.period); if (ST.periodErr) ST.period = ST.data.period;
                H.render(); break;
            case 'sp-ch-table': if (['cat', 'months', 'goals'].includes(v)) { ST.open[v] = !ST.open[v]; H.render(); } break;
            case 'sp-ch-go': { const m = /^(bal|goals):(\d{1,12})$/.exec(v || ''); if (m && Number(m[2]) > 0) C.openSpace(m[2], m[1]); break; }
            case 'sp-ch-goal': if (/^\d{1,12}$/.test(v || '')) C.openSpace(v, 'goals'); break;
            default: break;
        }
    }
    return { hero, rest, spaceExtra, load, reset, click, state: () => ST };
}

const api = { TXT, PERIODS, TOP_CATEGORIES, GOALS_SHOWN, MiSpaceCharts };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiSpaceCharts = MiSpaceCharts;
})();
