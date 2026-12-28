// ---------------------------------------------------------------------------
// «POR COMPRAR» · historial y análisis (Daniel, 2026-12-26): «ver mi historial, cuándo he gastado en esto, si sale de mi presupuesto… un análisis de cada compra que haga o que quiero hacer y ver si es necesario o solo un gusto».
// Este archivo NO hace nada al cargarse: solo define window.MiBuyAn y mi-buy.js lo arma. Hace las cuentas en el teléfono con lo que ya llega de GET /fin/buy (los gastos de 12 meses) y de /fin/summary (topes, ingresos y
// «Mi reparto»). No pide, no guarda ni manda nada por su cuenta. Todo texto de la persona o del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        by_need: 'Necesario', by_want: 'Es un gusto', by_need_s: 'Necesario', by_want_s: 'Gusto', by_kind_q: '¿Es necesario o un gusto?',
        by_before_h: 'Lo que ya has comprado', by_before_hint: 'Un toque y se llena solo.', by_today: 'hoy', by_yest: 'ayer', by_ago: 'hace {n} días',
        by_needs: 'Necesario', by_wants: 'Gustos', by_of: '{a} de {b}', by_income_ask: 'Pon cuánto ganas para ver tus topes',
        by_hist_all: 'Ver todo mi historial', by_hist: 'Mi historial', by_hist_month: 'Este mes llevas {v}',
        by_q_fit: '¿Te cabe?', by_y: 'Sí. En {g} te quedarían {v}', by_n: 'No: te sales {v} en {g}', by_was: 'En {g} ya vas {v} arriba de tu tope', by_has: 'En {g} te quedan {v}', by_zero: 'No tienes tope en {g}', by_set_budget: 'Poner mi presupuesto',
        by_k_spent: 'Gastado {v}', by_k_this: 'Esto {v}', by_k_cap: 'Tope {v}', by_k_fits: 'Sí cabe {v}', by_k_over: 'De más {v}',
        by_wants_far: 'En gustos llevas {a} de {b} este mes.',
        by_on: 'Lo que has gastado en {n}', by_on_1: 'en 1 compra, últimos 12 meses', by_on_n: 'en {c} compras, últimos 12 meses', by_see_hist: 'Ver historial',
        by_other_way: 'Otra forma', by_monthly: 'Aparta {v} al mes y lo compras en {m}.', by_make_goal: 'Guardar como meta',
        by_an_h: 'Análisis de esta compra', by_a_fit: 'Te cupo: en {g} quedan {v} de {cap}.', by_a_over: 'En {g} vas {v} arriba de tu tope de {cap}.',
        by_a_nth: 'Es la {n}ª vez este mes en {g}. Llevas {v}.', by_a_first: 'Es la primera vez este mes en {g}.', by_a_old1: 'En {m} fue 1 vez en {g}: {v}.', by_a_old: 'En {m} fueron {n} veces en {g}: {v}.',
        by_a_more: 'Sueles pagar {avg}; esta vez fueron {v} más.', by_a_less: 'Sueles pagar {avg}; esta vez fueron {v} menos.', by_a_same: 'Va en lo que sueles pagar: {avg}.', by_a_year: 'A este ritmo son {v} al año.',
        by_h_all: 'Todo', by_h_3: '3 meses', by_h_6: '6 meses', by_h_12: '12 meses', by_h_spent: 'Gastaste en {n} meses', by_h_empty: 'Aquí no hay gastos todavía.', by_h_more: 'Ver más ({n})',
        by_h_month: '{m}: necesario {a} · gustos {b}', by_h_chart: 'Gasto por mes: necesario y gustos', by_h_months: 'Meses', by_h_what: 'Qué ver', by_h_clear: 'Quitar el filtro «{q}»', by_h_back: 'Volver',
        m_buy_sugg: 'Llena la compra con algo que ya habías comprado.', m_buy_sugg_e: 'Tocas «Despensa» y ya salen el precio y la categoría.',
        m_buy_hist: 'Abre tus gastos de los últimos meses, separados en necesarios y gustos.', m_buy_hist_e: 'Ver cuánto se fue en comida hecha.',
        m_buy_need: 'Marca si es necesario o solo un gusto.', m_buy_need_e: 'La pizza del viernes: un gusto.',
        m_buy_offers: 'Muestra lo que tus aliados ofrecen de eso.', m_buy_offers_e: 'Antes de comprar llantas, ves si hay oferta.',
        m_buy_goal: 'Guarda esa compra como meta de ahorro.', m_buy_goal_e: 'No cabe este mes: la juntas poco a poco.',
        m_buy_hfilter: 'Deja ver solo una parte de tus gastos.', m_buy_hfilter_e: 'Solo gustos.',
        m_buy_hrange: 'Cambia cuántos meses se ven.', m_buy_hrange_e: 'Los últimos 3 meses.',
        m_buy_hclear: 'Quita el filtro de lo que buscabas.', m_buy_hclear_e: 'Volver a ver todo.',
        m_buy_hmonth: 'Deja ver solo ese mes; tocarlo otra vez lo quita.', m_buy_hmonth_e: 'Tocas octubre y ves sus gastos.',
        m_buy_hmore: 'Muestra más gastos de la lista.', m_buy_hmore_e: 'Buscar uno de hace meses.',
        m_buy_mv: 'Abre el análisis de ese gasto.', m_buy_mv_e: 'Si cupo en tu presupuesto y cuántas veces lo has hecho.',
    },
    en: {
        by_need: 'Needed', by_want: 'It is a treat', by_need_s: 'Needed', by_want_s: 'Treat', by_kind_q: 'Is it needed or a treat?',
        by_before_h: 'What you have bought before', by_before_hint: 'One tap and it fills itself.', by_today: 'today', by_yest: 'yesterday', by_ago: '{n} days ago',
        by_needs: 'Needs', by_wants: 'Treats', by_of: '{a} of {b}', by_income_ask: 'Set how much you earn to see your limits',
        by_hist_all: 'See my whole history', by_hist: 'My history', by_hist_month: 'This month: {v}',
        by_q_fit: 'Does it fit?', by_y: 'Yes. You would have {v} left in {g}', by_n: 'No: you go {v} over in {g}', by_was: 'You are already {v} over your limit in {g}', by_has: 'You have {v} left in {g}', by_zero: 'You have no limit in {g}', by_set_budget: 'Set my budget',
        by_k_spent: 'Spent {v}', by_k_this: 'This {v}', by_k_cap: 'Limit {v}', by_k_fits: 'Fits {v}', by_k_over: 'Over {v}',
        by_wants_far: 'On treats you are at {a} of {b} this month.',
        by_on: 'What you have spent on {n}', by_on_1: 'in 1 purchase, last 12 months', by_on_n: 'in {c} purchases, last 12 months', by_see_hist: 'See history',
        by_other_way: 'Another way', by_monthly: 'Set aside {v} a month and buy it in {m}.', by_make_goal: 'Save as a goal',
        by_an_h: 'About this purchase', by_a_fit: 'It fit: {v} of {cap} left in {g}.', by_a_over: 'You are {v} over your {cap} limit in {g}.',
        by_a_nth: 'Time number {n} this month in {g}. Total so far: {v}.', by_a_first: 'First time this month in {g}.', by_a_old1: 'In {m} it was 1 time in {g}: {v}.', by_a_old: 'In {m} it was {n} times in {g}: {v}.',
        by_a_more: 'You usually pay {avg}; this time was {v} more.', by_a_less: 'You usually pay {avg}; this time was {v} less.', by_a_same: 'It is what you usually pay: {avg}.', by_a_year: 'At this pace that is {v} a year.',
        by_h_all: 'All', by_h_3: '3 months', by_h_6: '6 months', by_h_12: '12 months', by_h_spent: 'You spent in {n} months', by_h_empty: 'No expenses here yet.', by_h_more: 'See more ({n})',
        by_h_month: '{m}: needs {a} · treats {b}', by_h_chart: 'Spending by month: needs and treats', by_h_months: 'Months', by_h_what: 'What to see', by_h_clear: 'Remove the “{q}” filter', by_h_back: 'Back',
        m_buy_sugg: 'Fills the purchase with something you bought before.', m_buy_sugg_e: 'Tap “Groceries” and the price and category are set.',
        m_buy_hist: 'Opens your expenses of the last months, split into needs and treats.', m_buy_hist_e: 'See how much went on ready-made food.',
        m_buy_need: 'Mark whether it is needed or just a treat.', m_buy_need_e: 'Friday pizza: a treat.',
        m_buy_offers: 'Shows what your allies offer for this.', m_buy_offers_e: 'Before buying tires, you check for an offer.',
        m_buy_goal: 'Saves this purchase as a savings goal.', m_buy_goal_e: 'It does not fit this month: you save up.',
        m_buy_hfilter: 'Shows only part of your expenses.', m_buy_hfilter_e: 'Only treats.',
        m_buy_hrange: 'Changes how many months are shown.', m_buy_hrange_e: 'The last 3 months.',
        m_buy_hclear: 'Removes the filter of what you were looking for.', m_buy_hclear_e: 'See everything again.',
        m_buy_hmonth: 'Shows only that month; tap again to remove it.', m_buy_hmonth_e: 'Tap October and see its expenses.',
        m_buy_hmore: 'Shows more expenses of the list.', m_buy_hmore_e: 'Find one from months ago.',
        m_buy_mv: 'Opens the review of that expense.', m_buy_mv_e: 'Whether it fit your budget and how often you did it.',
    },
};

const NEED_CATS = ['food', 'transport', 'home', 'health', 'education']; // lo mismo que endFinance.js
const STOP = ['para', 'con', 'por', 'los', 'las', 'una', 'unos', 'unas', 'del', 'the', 'for', 'and', 'with'];
const pad = (n) => String(n).padStart(2, '0');
const monthShift = (month, delta) => { const [y, m] = String(month).split('-').map(Number); const d = new Date(y, m - 1 + delta, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const cap1 = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
// las palabras que cuentan de un nombre, sin acentos ni la «s» del plural
const stems = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.includes(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));
const median = (list) => { const s = list.slice().sort((a, b) => a - b); const i = Math.floor(s.length / 2); return s.length % 2 ? s[i] : Math.round((s[i - 1] + s[i]) / 2); };
const total = (list) => list.reduce((n, e) => n + e.amountCents, 0);

window.MiBuyAn = function MiBuyAn(H, K) {
    const { T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);

    const hist = () => { const d = K.data(); return (d && d.history) || []; };
    const curMonth = () => K.today().slice(0, 7);
    const needOf = (category, stored) => (stored === 'need' || stored === 'want' ? stored : NEED_CATS.includes(category) ? 'need' : 'want');
    const catOf = (c) => { const s = K.sum(); return s && s.categories ? s.categories.find((x) => x.category === c) : null; };
    const gName = (k) => { const s = K.sum(); const own = s && s.split && s.split.names && s.split.names[k]; return own || T(k === 'want' ? 'by_wants' : 'by_needs'); };
    const monthOf = (month) => hist().filter((e) => e.date.startsWith(month));
    const spentNeed = (need) => total(monthOf(curMonth()).filter((e) => e.need === need));
    // los topes de necesario y de gustos salen de «Mi reparto»: sobre lo que dijo que gana o, si no, los ingresos anotados en el mes
    function caps() {
        const s = K.sum(); if (!s || !s.split) return null;
        const base = s.split.incomeCents || (s.myIncomeCents === undefined ? s.incomeCents : s.myIncomeCents); // lo de su libro Personal: las ventas de un negocio no son lo que gana
        if (!base) return null;
        return { need: Math.round((base * s.split.need) / 100), want: Math.round((base * s.split.want) / 100) };
    }
    // «llantas» encuentra «Balanceo de llantas»: manda la primera palabra que cuenta
    function similar(name, list) {
        const q = stems(name)[0]; if (!q) return [];
        return (list || hist()).filter((e) => stems(e.name).some((w) => (q.length <= 3 ? w === q : w.startsWith(q))));
    }
    const money = (c) => K.money(c);
    const ago = (date) => {
        const n = Math.round((new Date(`${K.today()}T12:00:00`) - new Date(`${date}T12:00:00`)) / 86400000);
        return n <= 0 ? T('by_today') : n === 1 ? T('by_yest') : n <= 60 ? T('by_ago', { n }) : K.dateLabel(date);
    };
    const bar = (parts) => `<div class="by-bar" aria-hidden="true">${parts.map(([cls, pct]) => (pct > 0 ? `<i class="${cls}" style="width:${Math.min(100, pct).toFixed(1)}%"></i>` : '')).join('')}</div>`;
    const keys = (list) => `<div class="by-keys">${list.map(([cls, text]) => `<span>${cls ? `<b class="${cls}"></b>` : ''}${esc(text)}</span>`).join('')}</div>`;

    // ---- al escribir: lo que ya ha comprado y cómo va el mes ----
    function monthCard() {
        const s = K.sum(); if (!s) return '';
        const need = spentNeed('need'); const want = spentNeed('want'); const c = caps();
        if (!c && !need && !want) return '';
        const row = (label, cls, spent, cap, max) => `<div class="by-kind"><span>${esc(label)}</span><span>${esc(cap ? T('by_of', { a: money(spent), b: money(cap) }) : money(spent))}</span></div>${bar([[cap && spent > cap ? 'over' : cls, (spent / (cap || max || 1)) * 100]])}`;
        const max = need + want;
        return `<section class="mi-card by-month"><h3>${esc(cap1(K.monthName(curMonth())))}</h3>${row(gName('need'), 'need', need, c && c.need, max)}${row(gName('want'), 'want', want, c && c.want, max)}${c ? '' : `<button type="button" class="fc-link" data-act="fin-pf" data-value="split">${esc(T('by_income_ask'))}</button>`}</section>`;
    }
    function recent() {
        const seen = new Set(); const out = [];
        for (const e of hist()) {
            const k = stems(e.name).join(' '); if (!k || seen.has(k)) continue;
            seen.add(k); out.push(e); if (out.length === 3) break;
        }
        return out;
    }
    function startBlock() {
        const list = recent();
        const sugg = list.length ? `<section class="mi-card by-sugg"><h3>${esc(T('by_before_h'))}</h3>${list.map((e) => `<button type="button" data-act="buy-sugg" data-id="${e.id}"><span class="by-body"><b>${esc(e.name)}</b><small>${esc(`${K.catName(e.category)} · ${ago(e.date)}`)}</small></span><span class="by-amt">${esc(money(e.amountCents))}</span><i aria-hidden="true">＋</i></button>`).join('')}<small class="mi-muted">${esc(T('by_before_hint'))}</small></section>` : '';
        const link = hist().length ? `<button type="button" class="fc-link" data-act="buy-hist">${esc(T('by_hist_all'))} ›</button>` : '';
        return sugg + monthCard() + link;
    }

    // ---- ¿es necesario?, ¿te cabe?, ¿cuánto has gastado en esto? ----
    const seg = (need) => `<div class="by-seg" role="group" aria-label="${esc(T('by_kind_q'))}">${['need', 'want'].map((v) => `<button type="button" class="${v}" data-act="buy-need" data-value="${v}" aria-pressed="${need === v}">${need === v ? '✓ ' : ''}${esc(T(v === 'need' ? 'by_need' : 'by_want'))}</button>`).join('')}</div>`;
    // el tope que manda: el de la categoría y, si no tiene, el de necesario o gustos de «Mi reparto»
    function limit(category, need) {
        const c = catOf(category);
        if (c && c.budgetCents) return { cap: c.budgetCents, spent: c.spentCents, group: K.catName(category), own: true };
        const cs = caps();
        if (cs && cs[need]) return { cap: cs[need], spent: spentNeed(need), group: gName(need === 'want' ? 'want' : 'need'), own: false };
        return null;
    }
    function fitCard(x) {
        if (!K.sum()) return { html: '', fits: null };
        const lim = limit(x.category, x.need);
        const head = `<h3>${esc(T('by_q_fit'))}</h3>`;
        if (!lim) return { html: `<section class="mi-card by-fitc">${head}<p class="by-fit none">${esc(T('by_zero', { g: K.catName(x.category) }))}</p><button type="button" class="fc-link" data-act="fin-pf" data-value="bud">${esc(T('by_set_budget'))}</button></section>`, fits: null };
        const { cap, spent, group } = lim; const left = cap - spent; const amount = x.amountCents;
        // el color dice de qué es la barra: ámbar solo cuando manda el tope de gustos de «Mi reparto»
        const tone = !lim.own && x.need === 'want' ? 'want' : 'need'; const plan = tone === 'want' ? 'plan w' : 'plan';
        let line; let graph; let legend; let fits = null;
        if (amount === null) {
            line = left >= 0 ? `<p class="by-fit ok">${esc(T('by_has', { g: group, v: money(left) }))}</p>` : `<p class="by-fit bad">${esc(T('by_was', { g: group, v: money(-left) }))}</p>`;
            graph = bar([[left >= 0 ? tone : 'over', (spent / cap) * 100]]);
            legend = keys([[tone, T('by_k_spent', { v: money(spent) })], ['', T('by_k_cap', { v: money(cap) })]]);
        } else if (amount <= left) {
            fits = true;
            line = `<p class="by-fit ok">${esc(T('by_y', { g: group, v: money(left - amount) }))}</p>`;
            graph = bar([[tone, (spent / cap) * 100], [plan, (amount / cap) * 100]]);
            legend = keys([[tone, T('by_k_spent', { v: money(spent) })], [plan, T('by_k_this', { v: money(amount) })], ['', T('by_k_cap', { v: money(cap) })]]);
        } else {
            fits = false;
            const all = spent + amount; const inside = Math.max(0, left); const over = amount - inside;
            line = `<p class="by-fit bad">${esc(T('by_n', { g: group, v: money(amount - left) }))}</p>`;
            graph = `${bar([[tone, (spent / all) * 100], [plan, (inside / all) * 100], ['over', (over / all) * 100]])}<div class="by-mark"><span style="left:${Math.min(62, (cap / all) * 100).toFixed(1)}%">${esc(T('by_k_cap', { v: money(cap) }))}</span></div>`;
            legend = keys([[tone, T('by_k_spent', { v: money(spent) })], ...(inside ? [[plan, T('by_k_fits', { v: money(inside) })]] : []), ['over', T('by_k_over', { v: money(over) })]]);
        }
        const cs = caps();
        const extra = x.need === 'want' && lim.own && cs && cs.want ? `<p class="mi-muted by-extra">${esc(T('by_wants_far', { a: money(spentNeed('want')), b: money(cs.want) }))}</p>` : '';
        return { html: `<section class="mi-card by-fitc">${head}${line}${graph}${legend}${extra}</section>`, fits };
    }
    function onCard(name) {
        const list = similar(name); if (!list.length) return '';
        const last = list[0]; const label = String(name).trim().toLowerCase();
        return `<section class="mi-card by-on"><h3>${esc(T('by_on', { n: label }))}</h3><p><strong>${esc(money(total(list)))}</strong> <small class="mi-muted">${esc(list.length === 1 ? T('by_on_1') : T('by_on_n', { c: list.length }))}</small></p>
            <div class="by-line"><span class="by-body"><b>${esc(last.name)}</b><small>${esc([K.dayLabel(last.date), last.merchant].filter(Boolean).join(' · '))}</small></span><span class="by-amt">${esc(money(last.amountCents))}</span></div>
            <button type="button" class="fc-link" data-act="buy-hist" data-q="${esc(name)}">${esc(T('by_see_hist'))} ›</button></section>`;
    }
    // cuando no cabe: cuánto apartar al mes para comprarlo en tres
    function goalCard(amountCents) {
        const each = Math.ceil(amountCents / 300) * 100;
        return `<section class="mi-card by-way"><h3>${esc(T('by_other_way'))}</h3><p>${esc(T('by_monthly', { v: money(each), m: K.monthName(monthShift(curMonth(), 3)) }))}</p></section>`;
    }

    // ---- análisis de una compra hecha ----
    // «a este ritmo»: el promedio al mes desde que empezó a gastar en eso (hasta 6 meses), por 12. El mes actual cuenta cuando ya va a la mitad o cuando no hay otro
    function pace(category) {
        const cur = curMonth(); const list = hist().filter((e) => e.category === category);
        const of = (m) => total(list.filter((e) => e.date.startsWith(m)));
        let months = Array.from({ length: 6 }, (_, i) => monthShift(cur, i - 5));
        const first = months.findIndex((m) => of(m) > 0); if (first < 0) return 0;
        months = months.slice(first);
        if (months.length > 1 && Number(K.today().slice(8)) < 15) months = months.slice(0, -1);
        return Math.round(months.reduce((n, m) => n + of(m), 0) / months.length) * 12;
    }
    function analysis(entry) {
        const list = hist().some((e) => e.id === entry.id) ? hist().map((e) => (e.id === entry.id ? { ...e, ...entry, name: entry.name || e.name } : e)) : [entry, ...hist()];
        const month = entry.date.slice(0, 7); const cur = curMonth(); const cat = K.catName(entry.category);
        const facts = [];
        if (month === cur) {
            const lim = limit(entry.category, entry.need);
            if (lim) { const left = lim.cap - lim.spent; facts.push(left >= 0 ? ['y', '✓', T('by_a_fit', { g: lim.group, v: money(left), cap: money(lim.cap) })] : ['w', '!', T('by_a_over', { g: lim.group, v: money(-left), cap: money(lim.cap) })]); }
        }
        const same = list.filter((e) => e.category === entry.category && e.date.startsWith(month));
        if (month === cur) facts.push(same.length > 1 ? ['w', String(same.length), T('by_a_nth', { n: same.length, g: cat, v: money(total(same)) })] : ['', '1', T('by_a_first', { g: cat })]);
        else if (same.length) facts.push(['', String(same.length), T(same.length === 1 ? 'by_a_old1' : 'by_a_old', { n: same.length, g: cat, m: K.monthName(month), v: money(total(same)) })]);
        // «lo que sueles pagar»: primero por lo mismo (mismo nombre, dos o más veces antes); si no, por la categoría (tres o más) y solo si el monto es del mismo tamaño
        const mine = stems(entry.name).join(' ');
        const sim = mine ? list.filter((e) => e.id !== entry.id && stems(e.name).join(' ') === mine) : [];
        const others = list.filter((e) => e.category === entry.category && e.id !== entry.id);
        let usual = sim.length >= 2 ? median(sim.map((e) => e.amountCents)) : null;
        if (usual === null && others.length >= 3) { const m = median(others.map((e) => e.amountCents)); if (entry.amountCents <= m * 3 && entry.amountCents * 3 >= m) usual = m; }
        if (usual !== null) {
            const diff = entry.amountCents - usual;
            if (Math.abs(diff) >= Math.max(500, usual * 0.1)) facts.push([diff > 0 ? 'w' : 'y', diff > 0 ? '↑' : '↓', T(diff > 0 ? 'by_a_more' : 'by_a_less', { avg: money(usual), v: money(Math.abs(diff)) })]);
            else facts.push(['', '=', T('by_a_same', { avg: money(usual) })]);
        }
        if (entry.need === 'want') { const yearly = pace(entry.category); if (yearly > entry.amountCents) facts.push(['', '≈', T('by_a_year', { v: money(yearly) })]); }
        return `<section class="mi-card by-an"><h3>${esc(T('by_an_h'))}</h3>${facts.map(([cls, icon, text]) => `<div><i class="${cls}" aria-hidden="true">${esc(icon)}</i><span>${esc(text)}</span></div>`).join('')}</section>`;
    }

    // ---- «Mi historial» ----
    function chart(list, months, chosen) {
        const data = months.map((m) => { const of = list.filter((e) => e.date.startsWith(m)); return { m, need: total(of.filter((e) => e.need === 'need')), want: total(of.filter((e) => e.need === 'want')) }; });
        const max = Math.max(1, ...data.map((d) => d.need + d.want));
        const W = 300; const BASE = 110; const HIGH = 88; const slot = (W - 8) / months.length; const bw = Math.min(30, slot * 0.66);
        const short = (c) => money(Math.round(c / 100) * 100).replace(/[.,]00$/, '');
        const top = data.reduce((a, d) => (d.need + d.want > a.need + a.want ? d : a), data[0]).m;
        const cols = data.map((d, i) => {
            const x = 4 + slot * i + (slot - bw) / 2; const hn = (d.need / max) * HIGH; const hw = (d.want / max) * HIGH; const gap = hn && hw ? 2 : 0;
            const round = (y, h) => { const r = Math.min(4, h, bw / 2); return `M${x.toFixed(1)} ${(y + h).toFixed(1)}V${(y + r).toFixed(1)}q0 ${-r} ${r} ${-r}h${(bw - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${(y + h).toFixed(1)}z`; };
            const needShape = !hn ? '' : hw ? `<rect class="need" x="${x.toFixed(1)}" y="${(BASE - hn).toFixed(1)}" width="${bw.toFixed(1)}" height="${hn.toFixed(1)}"/>` : `<path class="need" d="${round(BASE - hn, hn)}"/>`;
            const wantShape = !hw ? '' : `<path class="want" d="${round(BASE - hn - gap - hw, hw)}"/>`;
            const sum = d.need + d.want;
            // las cifras de la orilla se pegan hacia adentro para que no se corten
            const end = i === months.length - 1; const start = i === 0;
            const label = sum && (d.m === top || d.m === curMonth()) ? `<text class="v" x="${(end ? x + bw : start ? x : x + bw / 2).toFixed(1)}" y="${Math.max(9, BASE - hn - hw - gap - 5).toFixed(1)}" style="text-anchor:${end ? 'end' : start ? 'start' : 'middle'}">${esc(short(sum))}</text>` : '';
            const aria = T('by_h_month', { m: K.monthName(d.m), a: money(d.need), b: money(d.want) });
            return `<g${chosen && chosen !== d.m ? ' class="dim"' : ''}>${needShape}${wantShape}${label}<text x="${(x + bw / 2).toFixed(1)}" y="124">${esc(cap1(K.monthShort(d.m)))}</text><rect class="hit" x="${(4 + slot * i).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${BASE + 20}" data-act="buy-hmonth" data-value="${d.m}" role="button" tabindex="0" aria-pressed="${chosen === d.m}" aria-label="${esc(aria)}"/></g>`;
        }).join('');
        const line = chosen ? data.find((d) => d.m === chosen) : null;
        return `<svg class="by-chart" viewBox="0 0 ${W} 130" role="group" aria-label="${esc(T('by_h_chart'))}"><line x1="4" y1="${BASE}" x2="${W - 4}" y2="${BASE}"/>${cols}</svg>${line ? `<p class="by-chosen" role="status">${esc(T('by_h_month', { m: cap1(K.monthName(line.m)), a: money(line.need), b: money(line.want) }))}</p>` : ''}`;
    }
    const tag = (need) => `<em class="by-tg ${need}">${esc(T(need === 'need' ? 'by_need_s' : 'by_want_s'))}</em>`;
    const histRow = (e) => `<button type="button" class="by-row" data-act="buy-mv" data-id="${e.id}"><span class="by-body"><b>${esc(e.name || K.catName(e.category))} ${tag(e.need)}</b><small>${esc([K.dayLabel(e.date), K.catName(e.category), e.merchant].filter(Boolean).join(' · '))}</small></span><span class="by-amt">${esc(money(e.amountCents))}</span></button>`;
    function historyView(st) {
        const cur = curMonth(); const months = Array.from({ length: st.months }, (_, i) => monthShift(cur, i - st.months + 1));
        const inRange = hist().filter((e) => e.date.slice(0, 7) >= months[0] && e.date.slice(0, 7) <= cur);
        const searched = st.q ? similar(st.q, inRange) : inRange;
        const list = st.filter === 'all' ? searched : searched.filter((e) => (st.filter === 'need' || st.filter === 'want' ? e.need === st.filter : e.category === st.filter));
        const cats = [...new Set(inRange.map((e) => e.category))];
        const chip = (act, value, label, on) => `<button type="button" data-act="${act}" data-value="${value}" aria-pressed="${on}">${esc(label)}</button>`;
        const filters = `<div class="fin-chiprow" role="group" aria-label="${esc(T('by_h_what'))}" data-keepx="by-hf">${chip('buy-hfilter', 'all', T('by_h_all'), st.filter === 'all')}${chip('buy-hfilter', 'need', gName('need'), st.filter === 'need')}${chip('buy-hfilter', 'want', gName('want'), st.filter === 'want')}${cats.map((c) => chip('buy-hfilter', c, K.catName(c), st.filter === c)).join('')}</div>`;
        const ranges = `<div class="fin-chiprow" role="group" aria-label="${esc(T('by_h_months'))}">${[3, 6, 12].map((n) => chip('buy-hrange', n, T(`by_h_${n}`), st.months === n)).join('')}</div>`;
        const q = st.q ? `<button type="button" class="by-q" data-act="buy-hclear" aria-label="${esc(T('by_h_clear', { q: st.q }))}">«${esc(st.q)}» <span aria-hidden="true">×</span></button>` : '';
        const need = total(list.filter((e) => e.need === 'need')); const want = total(list.filter((e) => e.need === 'want')); const all = need + want;
        const pct = all ? Math.round((need / all) * 100) : 0;
        const card = `<section class="mi-card by-tot"><span class="mi-muted">${esc(T('by_h_spent', { n: st.months }))}</span><strong>${esc(money(all))}</strong>${all ? keys([['need', `${gName('need')} ${money(need)} (${pct}%)`], ['want', `${gName('want')} ${money(want)} (${100 - pct}%)`]]) : ''}${all ? chart(list, months, st.month) : ''}</section>`;
        const rows = st.month ? list.filter((e) => e.date.startsWith(st.month)) : list;
        const shown = rows.slice(0, st.shown);
        const body = rows.length ? `<div class="by-list">${shown.map(histRow).join('')}</div>${rows.length > shown.length ? `<button type="button" class="fc-link" data-act="buy-hmore">${esc(T('by_h_more', { n: rows.length - shown.length }))}</button>` : ''}` : `<p class="mi-muted">${esc(T('by_h_empty'))}</p>`;
        return filters + ranges + q + card + body;
    }
    const monthTotal = () => total(monthOf(curMonth()));

    return { hist, needOf, similar, ago, seg, startBlock, fitCard, onCard, goalCard, analysis, historyView, monthTotal, limit, histRow };
};
})();
