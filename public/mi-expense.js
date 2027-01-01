// Finanzas personales (App 2, Umbral) › Anotar › Gasto, 2026-12-31: lo gastado contra lo proyectado (tres vistas), «Por pagar»,
// «Ya pagado», el botón flotante y la hoja «Nuevo gasto» paso a paso (nada viene marcado; lo contestado se pliega en un renglón).
// Fijo en rojo completo, variable en rojo punteado y lo no proyectado en azul. Lo anotado queda ligado a su día proyectado.
// Usa la misma forma que «Ingreso» (mi-income.css); lo propio está en mi-expense.css.
// Este archivo NO hace nada al cargarse: solo define window.MiExpense y mi-fin.js lo arma con lo suyo.
(function () {
window.MiExpense = function MiExpense(K) {
    const { S, T, esc, H, F, curMonth, localDate, money, monthShift, monthLabel, monthShort, dayLabel, catName, accName, shortText, parseAmount, lastDay } = K;
    const TXT = {
        es: {
            finx_cmp: 'Comparar', finx_day: 'Día a día', finx_mon: 'Meses', finx_views: 'Cómo verlo', finx_spent: 'Llevas gastado', finx_spent_me: 'Llevas gastado · Personal', finx_was: 'Gastaste', finx_was_me: 'Gastaste · Personal', finx_planned: 'Proyectado', finx_out: 'Gastado',
            finx_fix: 'Fijo', finx_var: 'Variable', finx_extra: 'No proyectado {n}', finx_extra_tag: 'No proyectado', finx_left: 'Falta por pagar {p} · cierras en {n}', finx_all: 'Ya pagaste todo lo proyectado', finx_over: ' ({n} de más)',
            finx_past_left: 'Quedó sin anotar {n}', finx_past_all: 'Todo lo proyectado quedó pagado', finx_noplan: 'Sin gastos proyectados este mes',
            finx_due: 'Por pagar', finx_done: 'Ya pagado', finx_got: 'Ya pagué', finx_open: 'Abrir', finx_today: 'Hoy, {d}', finx_late: 'Era el {d}', finx_card: 'Pago de tarjeta · no suma', finx_empty: 'Aún no anotas gastos de este mes.', finx_rows: 'Ver los {n}', finx_less: 'Ver menos',
            finx_add: 'Agregar gasto', finx_new: 'Nuevo gasto', finx_close: 'Cerrar', finx_q_cat: '¿En qué?', finx_s_cat: 'En qué', finx_s_src: 'Cuál', finx_s_acc: 'Con qué', finx_change: 'Cambiar', finx_need: 'Necesidad', finx_want: 'Gusto',
            finx_which: '¿Cuál?', finx_other: 'Otro', finx_other_long: 'Otro, no proyectado', finx_much: '¿Cuánto?', finx_same: 'Lo proyectado: {n}', finx_paid: '¿Con qué pagaste?', finx_card_need: 'Escoge con cuál tarjeta.', finx_todo: 'Queda en «Por completar» para sus comprobantes.',
            finx_tip_day: 'Toca el gráfico para ver un día', finx_tip_mon: 'Toca un mes para ver sus cifras', finx_tip: '{d} · proyectado {p} · gastado {r}', finx_aria: 'Proyectado {p}, gastado {r}', finx_months_aria: 'Proyectado contra gastado de los últimos meses', finx_month_aria: 'Escoger el mes', finx_today_mark: '{d} (hoy)', finx_waiting: 'por enviar',
            m_fin_exp_add: 'Anota dinero que ya gastaste.', m_fin_exp_add_e: 'Fuiste al súper: tocas «Agregar gasto».',
            m_fin_exp_got: 'Anota como pagado algo que ya tenías proyectado, con sus datos puestos.', m_fin_exp_got_e: 'Pagaste la luz: «Ya pagué».',
            m_fin_exp_view: 'Cambia el gráfico: comparar, día a día o por meses.', m_fin_exp_view_e: '«Meses» para ver cómo te fue antes.',
            m_fin_exp_month: 'Escoge qué mes quieres ver.', m_fin_exp_month_e: 'El mes pasado, para compararlo.',
            m_fin_exp_tip: 'Toca el gráfico para ver las cifras de ese punto.', m_fin_exp_tip_e: 'El día 15: cuánto pensabas gastar y cuánto llevabas.',
            m_fin_exp_close: 'Cierra sin guardar.', m_fin_exp_close_e: 'Lo abriste sin querer.',
            m_fin_exp_cat: 'Di en qué gastaste.', m_fin_exp_cat_e: '«Mi súper» para la despensa.',
            m_fin_exp_src: 'Di cuál de lo que tenías proyectado es; así no se cuenta doble.', m_fin_exp_src_e: 'La renta de este mes.',
            m_fin_exp_same: 'Pone la cantidad que habías proyectado.', m_fin_exp_same_e: 'Si costó lo mismo, un toque y listo.',
            m_fin_exp_acc: 'Di con qué pagaste.', m_fin_exp_acc_e: '«Efectivo» si pagaste con billetes.',
            m_fin_exp_card: 'Di con cuál de tus tarjetas pagaste.', m_fin_exp_card_e: 'La de todos los días.',
            m_fin_exp_back: 'Regresa a ese paso para cambiarlo.', m_fin_exp_back_e: 'Escogiste otra categoría por error.',
            m_fin_exp_more: 'Muestra todos tus gastos del mes, o solo los últimos.', m_fin_exp_more_e: 'Buscas uno de principios de mes.',
            m_fin_exp_year: 'Cambia de año en la lista de meses.', m_fin_exp_year_e: 'Regresar a diciembre del año pasado.',
            m_fin_exp_setmonth: 'Muestra ese mes.', m_fin_exp_setmonth_e: 'Tocas «Nov» y ves noviembre.',
        },
        en: {
            finx_cmp: 'Compare', finx_day: 'Day by day', finx_mon: 'Months', finx_views: 'How to see it', finx_spent: 'Spent so far', finx_spent_me: 'Spent so far · Personal', finx_was: 'You spent', finx_was_me: 'You spent · Personal', finx_planned: 'Projected', finx_out: 'Spent',
            finx_fix: 'Fixed', finx_var: 'Variable', finx_extra: 'Not projected {n}', finx_extra_tag: 'Not projected', finx_left: 'Still to pay {p} · you close at {n}', finx_all: 'You paid everything projected', finx_over: ' ({n} over)',
            finx_past_left: 'Left unrecorded {n}', finx_past_all: 'Everything projected was paid', finx_noplan: 'No expenses projected this month',
            finx_due: 'To pay', finx_done: 'Paid', finx_got: 'I paid it', finx_open: 'Open', finx_today: 'Today, {d}', finx_late: 'Was due {d}', finx_card: 'Card payment · not added', finx_empty: 'No expenses noted this month yet.', finx_rows: 'See all {n}', finx_less: 'See less',
            finx_add: 'Add expense', finx_new: 'New expense', finx_close: 'Close', finx_q_cat: 'On what?', finx_s_cat: 'On what', finx_s_src: 'Which', finx_s_acc: 'Paid with', finx_change: 'Change', finx_need: 'Need', finx_want: 'Want',
            finx_which: 'Which one?', finx_other: 'Other', finx_other_long: 'Other, not projected', finx_much: 'How much?', finx_same: 'As projected: {n}', finx_paid: 'How did you pay?', finx_card_need: 'Choose which card.', finx_todo: 'It goes to “To complete” for its proofs.',
            finx_tip_day: 'Tap the chart to see a day', finx_tip_mon: 'Tap a month to see its figures', finx_tip: '{d} · projected {p} · spent {r}', finx_aria: 'Projected {p}, spent {r}', finx_months_aria: 'Projected against spent over the last months', finx_month_aria: 'Choose the month', finx_today_mark: '{d} (today)', finx_waiting: 'waiting to send',
            m_fin_exp_add: 'Write down money you already spent.', m_fin_exp_add_e: 'You went grocery shopping: tap “Add expense”.',
            m_fin_exp_got: 'Marks something you had projected as paid, with its details filled in.', m_fin_exp_got_e: 'You paid the power bill: “I paid it”.',
            m_fin_exp_view: 'Changes the chart: compare, day by day or by month.', m_fin_exp_view_e: '“Months” to see how you did before.',
            m_fin_exp_month: 'Choose which month to see.', m_fin_exp_month_e: 'Last month, to compare.',
            m_fin_exp_tip: 'Tap the chart to see the figures of that point.', m_fin_exp_tip_e: 'Day 15: what you planned to spend and what you had.',
            m_fin_exp_close: 'Closes without saving.', m_fin_exp_close_e: 'You opened it by mistake.',
            m_fin_exp_cat: 'Say what you spent on.', m_fin_exp_cat_e: '“Groceries” for the pantry.',
            m_fin_exp_src: 'Say which projected item it is, so it is not counted twice.', m_fin_exp_src_e: 'This month’s rent.',
            m_fin_exp_same: 'Fills in the amount you had projected.', m_fin_exp_same_e: 'If it cost the same, one tap and done.',
            m_fin_exp_acc: 'Say how you paid.', m_fin_exp_acc_e: '“Cash” if you paid with bills.',
            m_fin_exp_card: 'Say which of your cards you used.', m_fin_exp_card_e: 'Your everyday one.',
            m_fin_exp_back: 'Goes back to that step to change it.', m_fin_exp_back_e: 'You picked the wrong category.',
            m_fin_exp_more: 'Shows all your expenses of the month, or just the latest.', m_fin_exp_more_e: 'You are looking for one from early in the month.',
            m_fin_exp_year: 'Changes the year in the list of months.', m_fin_exp_year_e: 'Go back to December of last year.',
            m_fin_exp_setmonth: 'Shows that month.', m_fin_exp_setmonth_e: 'Tap “Nov” to see November.',
        },
    };
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);

    const VIEW_KEY = 'fin.expview';
    const VIEWS = ['cmp', 'day', 'mon'];
    const NEEDS = ['food', 'transport', 'home', 'health', 'education']; // las mismas del servidor (endFinance.js)
    const SHORT = 8; // de «Ya pagado» se enseñan los últimos; lo demás, con un toque
    const E = { month: '', tip: '', all: false };
    const ic = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    const VIEW_IC = { cmp: ic('<path d="M4 7h16M4 12h11M4 17h13"/>'), day: ic('<path d="M4 18l5-6 4 3 7-9"/>'), mon: ic('<path d="M5 20V10M12 20V4M19 20v-7"/>') };
    const PLUS = ic('<path d="M12 5v14M5 12h14"/>');
    const CHECK = ic('<path d="M5 13l4 4 10-10"/>');
    const cap = (s) => (s ? s.charAt(0).toLocaleUpperCase(H.locale()) + s.slice(1) : s);
    const dayText = (date) => String(dayLabel(date)).replace(/\./g, '');
    const month = () => E.month || curMonth();
    const chosen = () => { const v = H.store.get(VIEW_KEY, 'cmp'); return VIEWS.includes(v) ? v : 'cmp'; };
    const sum = (list) => list.reduce((n, x) => n + x.cents, 0);
    const counted = (planned) => planned.filter((p) => !p.noSum); // el pago de tarjeta no suma: lo comprado ya cuenta
    // lo anotado sin internet también cuenta en el gráfico (se manda solo al volver la señal)
    function withQueued(d, m) {
        const wait = F.queue.items.filter((x) => x.kind === 'expense' && !x.book && String(x.date).slice(0, 7) === m);
        if (!wait.length) return d;
        const rows = wait.map((x) => { const k = x.plan ? `i${x.plan.id}:${x.plan.base}` : ''; const p = k && d.planned.find((y) => y.key === k); return { date: x.date, cents: parseAmount(x.amount) || 0, category: x.category, account: x.account, card: x.card || 0, note: x.note || '', name: p ? p.name : '', planKey: p ? k : '', fix: p ? p.fix : false, waiting: true }; });
        return { ...d, spent: d.spent.concat(rows), months: d.months.map((mm) => (mm.month === m ? { ...mm, spentCents: mm.spentCents + sum(rows) } : mm)) };
    }
    const data = () => { const d = K.dget('exp', month()); return d ? withQueued(d, month()) : d; };
    const queuedKeys = () => new Set(F.queue.items.filter((x) => x.plan).map((x) => `i${x.plan.id}:${x.plan.base}`));
    const plannedOf = (d) => { const q = queuedKeys(); return d.planned.map((p) => (q.has(p.key) ? { ...p, done: true, queued: true } : p)); };
    function totals(d) {
        const planned = plannedOf(d); const list = counted(planned);
        const fix = sum(d.spent.filter((r) => r.planKey && r.fix)); const vary = sum(d.spent.filter((r) => r.planKey && !r.fix)); const extra = sum(d.spent.filter((r) => !r.planKey));
        return { planned, plan: sum(list), planFix: sum(list.filter((p) => p.fix)), fix, vary, extra, spent: fix + vary + extra, pend: sum(list.filter((p) => !p.done)) };
    }

    // ---- las tres vistas del gráfico ----
    const key = (cls, text) => `<span><i class="${cls}" aria-hidden="true"></i>${esc(text)}</span>`;
    function chartCmp(t) {
        const max = Math.max(t.plan, t.spent) || 1; const w = (v) => `width:${Math.max(v ? 2 : 0, (v / max) * 100)}%`;
        const row = (label, cents) => `<div class="inc-row"><span>${esc(label)}</span><b>${esc(money(cents))}</b></div>`;
        const seg = (cls, v) => (v ? `<i class="${cls}" style="${w(v)}"></i>` : '');
        const past = month() < curMonth(); const books = K.books().length;
        const over = t.plan && t.spent + t.pend > t.plan ? t.spent + t.pend - t.plan : 0;
        const close = !t.plan ? T('finx_noplan') : past ? (t.pend ? T('finx_past_left', { n: money(t.pend) }) : T('finx_past_all')) : t.pend ? T('finx_left', { p: money(t.pend), n: money(t.spent + t.pend) }) : T('finx_all');
        return `<small class="inc-cap">${esc(T(past ? (books ? 'finx_was_me' : 'finx_was') : books ? 'finx_spent_me' : 'finx_spent'))}</small><div class="inc-big">${esc(money(t.spent))}</div>
            ${row(T('finx_planned'), t.plan)}<div class="inc-track">${seg('planfix', t.planFix)}${seg('planvar', t.plan - t.planFix)}</div>
            ${row(T('finx_out'), t.spent)}<div class="inc-track">${seg('fix', t.fix)}${seg('var', t.vary)}${seg('ext', t.extra)}</div>
            <div class="inc-foot">${t.planFix || t.fix ? key('fix', T('finx_fix')) : ''}${t.plan - t.planFix || t.vary ? key('var', T('finx_var')) : ''}${t.extra ? key('ext', T('finx_extra', { n: money(t.extra) })) : ''}</div>
            <p class="exp-close${over ? ' over' : ''}">${esc(close + (over ? T('finx_over', { n: money(over) }) : ''))}</p>`;
    }
    // el día de un movimiento dentro del mes que se ve (uno que se pagó antes de que empezara cuenta en el día 1)
    const dayIn = (date, m) => (date.slice(0, 7) < m ? 1 : date.slice(0, 7) > m ? lastDay(m) : Number(date.slice(8, 10)));
    function chartDay(d, t) {
        const m = month(); const n = lastDay(m); const isNow = m === curMonth(); const end = isNow ? Number(localDate().slice(8, 10)) : m < curMonth() ? n : 0;
        const cum = (list, day) => sum(list.filter((x) => dayIn(x.date, m) <= day));
        const planned = counted(t.planned);
        const max = Math.max(t.plan, t.spent) || 1;
        const step = 308 / n; // cada día ocupa su tramo: el escalón del último también se ve
        const x = (day) => 6 + (day - 1) * step; const y = (v) => 118 - (v / max) * 104;
        const path = (list, to) => { let p = `M${x(1).toFixed(1)} ${y(cum(list, 1)).toFixed(1)}`; for (let day = 2; day <= to; day += 1) p += ` H${x(day).toFixed(1)} V${y(cum(list, day)).toFixed(1)}`; return `${p} H${x(to + 1).toFixed(1)}`; };
        const out = end ? path(d.spent, end) : '';
        const picked = Number(E.tip) >= 1 && Number(E.tip) <= n ? Number(E.tip) : 0;
        const at = (day) => dayText(`${m}-${String(day).padStart(2, '0')}`);
        const tip = picked ? T('finx_tip', { d: at(picked), p: money(cum(planned, picked)), r: money(cum(d.spent, picked)) }) : T('finx_tip_day');
        const hits = Array.from({ length: n }, (_, i) => `<rect x="${x(i + 1).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="120" fill="transparent" data-act="fin-exp-tip" data-value="${i + 1}"/>`).join('');
        const mid = 15;
        return `<p class="inc-tip" aria-live="polite">${esc(tip)}</p><svg class="inc-svg" viewBox="0 0 320 136" role="img" aria-label="${esc(T('finx_aria', { p: money(t.plan), r: money(t.spent) }))}">
            <path class="base" d="M6 118H314"/>${out ? `<path class="area-out" d="${out} V118 H6 Z"/>` : ''}<path class="plan" d="${path(planned, n)}"/>${out ? `<path class="out" d="${out}"/>` : ''}
            ${picked ? `<path class="guide" d="M${(x(picked) + step / 2).toFixed(1)} 8V118"/>` : ''}
            <text x="6" y="132">${esc(at(1))}</text><text x="${(x(mid) + step / 2).toFixed(1)}" y="132" text-anchor="middle">${mid}</text><text x="314" y="132" text-anchor="end">${esc(isNow && end === n ? T('finx_today_mark', { d: n }) : String(n))}</text>${hits}</svg>
            <div class="inc-foot">${key('plan', `${T('finx_planned')} ${money(t.plan)}`)}${key('fix', `${T('finx_out')} ${money(t.spent)}`)}</div>`;
    }
    function chartMon(d) {
        const list = d.months; const max = Math.max(1, ...list.map((x) => Math.max(x.plannedCents, x.spentCents)));
        const picked = list.find((x) => x.month === E.tip);
        const tip = picked ? T('finx_tip', { d: cap(monthShort(picked.month)), p: money(picked.plannedCents), r: money(picked.spentCents) }) : T('finx_tip_mon');
        const w = 308 / 6; const off = 6 + ((6 - list.length) * w) / 2; // con menos de seis meses, al centro
        const bar = (bx, v, cls) => { if (!v) return ''; const h = Math.max(5, (v / max) * 96); const top = 108 - h; return `<path class="${cls}" d="M${bx.toFixed(1)} 108V${(top + 4).toFixed(1)}q0-4 4-4h10q4 0 4 4V108Z"/>`; };
        const groups = list.map((x, i) => { const bx = off + i * w + (w - 38) / 2; return `<g class="${picked && picked !== x ? 'dim' : ''}">${bar(bx, x.plannedCents, 'plan')}${bar(bx + 20, x.spentCents, 'out')}<text x="${(bx + 19).toFixed(1)}" y="122" text-anchor="middle">${esc(cap(monthShort(x.month)))}</text><rect x="${(off + i * w).toFixed(1)}" y="0" width="${w.toFixed(1)}" height="126" fill="transparent" data-act="fin-exp-tip" data-value="${x.month}"/></g>`; }).join('');
        return `<p class="inc-tip" aria-live="polite">${esc(tip)}</p><svg class="inc-svg" viewBox="0 0 320 126" role="img" aria-label="${esc(T('finx_months_aria'))}"><path class="base" d="M6 108H314"/>${groups}</svg>
            <div class="inc-foot">${key('plan', T('finx_planned'))}${key('fix', T('finx_out'))}</div>`;
    }
    const chip = () => `<button type="button" class="inc-month" data-act="fin-exp-month" aria-label="${esc(T('finx_month_aria'))}">${esc(`${cap(monthShort(month()))} ${month().slice(0, 4)}`)} <span aria-hidden="true">▾</span></button>`;
    function chartCard(d) {
        const look = chosen();
        const views = VIEWS.map((v) => `<button type="button" data-act="fin-exp-view" data-value="${v}" aria-pressed="${look === v}" aria-label="${esc(T(`finx_${v}`))}">${VIEW_IC[v]}${look === v ? `<span>${esc(T(`finx_${v}`))}</span>` : ''}</button>`).join('');
        const t = d ? totals(d) : null;
        const body = !d ? K.waiting('exp', month()) : look === 'cmp' ? chartCmp(t) : look === 'day' ? chartDay(d, t) : chartMon(d);
        return `<section class="mi-card inc-card"><div class="inc-head">${chip()}<div class="inc-views" role="group" aria-label="${esc(T('finx_views'))}">${views}</div></div>${body}</section>`;
    }

    // ---- «Por pagar» y «Ya pagado» ----
    const cardName = (id) => { const c = K.cards().find((x) => x.id === id); return c ? c.name : ''; };
    function pendingList(d) {
        const today = localDate();
        const due = plannedOf(d).filter((p) => !p.done).sort((a, b) => a.date.localeCompare(b.date));
        if (!due.length) return '';
        const when = (p) => (p.noSum ? T('finx_card') : p.date === today ? T('finx_today', { d: dayText(p.date) }) : p.date < today ? T('finx_late', { d: dayText(p.date) }) : dayText(p.date));
        const button = (p) => (p.src === 'item'
            ? `<button type="button" class="inc-go" data-act="fin-exp-got" data-value="${esc(p.key)}">${esc(T('finx_got'))}</button>`
            : `<button type="button" class="inc-go" data-act="fin-pj-origin" data-value="${esc(p.src)}" data-id="${p.id}">${esc(T('finx_open'))}</button>`);
        return `<section class="mi-card inc-list"><h2>${esc(T('finx_due'))}</h2><ul>${due.map((p) => `<li><i class="inc-dot" aria-hidden="true"></i><div><b>${esc(p.name)}</b><small${!p.noSum && p.date < today ? ' class="exp-late"' : ''}>${esc(when(p))}</small></div><strong>${esc(money(p.cents))}</strong>${button(p)}</li>`).join('')}</ul></section>`;
    }
    function paidList(d) {
        const all = d.spent.slice().reverse();
        if (!all.length) return plannedOf(d).some((p) => !p.done) ? '' : `<p class="mi-muted inc-none">${esc(T('finx_empty'))}</p>`;
        const list = E.all ? all : all.slice(0, SHORT);
        const rows = list.map((r) => `<li><i class="inc-dot ok" aria-hidden="true">${CHECK}</i><div><b>${esc(r.name || r.note || catName(r.category))}</b><small>${esc(`${dayText(r.date)} · ${r.account === 'credit' && cardName(r.card) ? cardName(r.card) : accName(r.account)}`)}${r.planKey ? '' : ` · <em>${esc(T('finx_extra_tag'))}</em>`}${r.waiting ? ` · <em>${esc(T('finx_waiting'))}</em>` : ''}</small></div><strong>${esc(money(r.cents))}</strong></li>`).join('');
        const more = all.length > SHORT ? `<button type="button" class="fc-link" data-act="fin-exp-more" aria-expanded="${E.all}">${esc(E.all ? T('finx_less') : T('finx_rows', { n: all.length }))}</button>` : '';
        return `<section class="mi-card inc-list"><h2>${esc(T('finx_done'))}</h2><ul>${rows}</ul>${more}</section>`;
    }
    // `todo` = la tarjeta «Por completar» (mi-buy.js): lo anotado al que le faltan sus comprobantes
    function view(todo, also) {
        const d = data();
        return `<div class="inc exp">${chartCard(d)}${d ? pendingList(d) : ''}${d ? paidList(d) : ''}${todo || ''}${also || ''}<div class="fpj-fab-space" aria-hidden="true"></div></div><button type="button" class="fpj-fab inc-fab" data-act="fin-exp-add">${PLUS}<span>${esc(T('finx_add'))}</span></button>`;
    }

    // ---- la hoja «Nuevo gasto» ----
    const newForm = () => Object.assign(K.blankForm('expense'), { category: '', account: '', card: null, src: '', plan: null, preset: {}, shown: {}, sheet: true });
    // lo que ya venía dicho al abrir (la tarjeta, el monto que falta…) se conserva al escoger lo demás
    const preset = (f) => ({ amount: f.preset.amount || '', account: f.preset.account || '', card: f.preset.account === 'credit' && f.preset.card ? f.preset.card : null, date: f.preset.date || localDate(), dup: null, error: '' });
    const optionsOf = (f) => { const d = data(); if (!d || f.book) return []; return plannedOf(d).filter((p) => p.src === 'item' && (p.cat === f.category || (f.category === 'other_exp' && !K.expenseOf(0).includes(p.cat)))); };
    const needsWhich = (f) => optionsOf(f).some((p) => !p.done);
    // escogido un renglón de la proyección, queda ligado a su día; la fecha del gasto es hoy (se cambia con un toque)
    function pick(f, p) {
        f.src = p ? p.key : 'no';
        f.plan = p ? { id: p.id, base: p.base, take: true } : null;
        f.date = f.preset.date || localDate();
        f.dup = null; f.error = '';
    }
    // entryKey = «Ya pagué» de un renglón; given = datos puestos desde otra pantalla (tarjeta, lo que falta)
    function start(entryKey, given) {
        if (K.paused() || K.locked()) return;
        F.form = newForm(); F.panel = '';
        if (given) {
            F.form.preset = given;
            Object.assign(F.form, preset(F.form), given.category ? { category: given.category } : {}, given.note ? { note: given.note } : {}, given.amount ? { src: 'no' } : {});
        }
        const d = data(); const p = entryKey && d ? d.planned.find((x) => x.key === entryKey) : null;
        if (p) { F.form.book = 0; F.form.category = K.expenseOf(0).includes(p.cat) ? p.cat : 'other_exp'; pick(F.form, p); }
        S.modal = { type: 'fin-exp-new', anim: true }; H.render();
    }
    function sheet(m) {
        const f = F.form;
        if (!f || !f.sheet || f.kind !== 'expense') return '';
        const enter = m.anim; m.anim = false; // solo entra deslizándose al abrir
        const step = (id, html, after) => {
            const fresh = !f.shown[id]; f.shown[id] = true;
            const hidden = after && !(parseAmount(f.amount) > 0) ? ' hidden' : '';
            return `<div class="inc-step${fresh ? ' fresh' : ''}"${after ? ' data-after="amt"' : ''}${hidden}>${html}</div>`;
        };
        const lbl = (text) => `<p class="fin-lbl">${esc(text)}</p>`;
        const line = (k, small, main, extra) => `<button type="button" class="exp-sum" data-act="fin-exp-back" data-value="${k}"><small>${esc(small)}</small><b>${esc(main)}${extra ? ` <em>· ${esc(extra)}</em>` : ''}</b><span>${esc(T('finx_change'))}</span></button>`;
        let body = K.books().length ? K.bookSelect('fbook', f.book) : '';
        if (!f.category) {
            body += step('cat', `${lbl(T('finx_q_cat'))}<div class="fin-picks" role="group" aria-label="${esc(T('finx_q_cat'))}">${K.expenseOf(f.book).map((c) => `<button type="button" class="fin-pick" data-act="fin-exp-cat" data-value="${c}" aria-pressed="false">${K.catIcon(c)}<span>${esc(catName(c))}</span></button>`).join('')}</div>`);
        } else {
            const list = optionsOf(f); const which = needsWhich(f); const p = list.find((x) => x.key === f.src);
            const invest = !!p && p.cat === 'invest';
            body += line('cat', T('finx_s_cat'), catName(invest ? 'invest' : f.category), invest ? '' : f.book ? K.classWord(f.category) : T(NEEDS.includes(f.category) ? 'finx_need' : 'finx_want'));
            if (which && !f.src) {
                const one = (value, label, off) => `<button type="button" data-act="fin-exp-src" data-value="${esc(value)}" aria-pressed="false"${off ? ' disabled' : ''}>${esc(label)}</button>`;
                body += step(`which-${f.category}`, `${lbl(T('finx_which'))}<div class="fin-chiprow" role="group" aria-label="${esc(T('finx_which'))}" data-keepx="exp-which">${list.map((x) => one(x.key, `${x.name} · ${dayText(x.date)}${x.done ? ' ✓' : ''}`, x.done)).join('')}${one('no', T('finx_other'), false)}</div>`);
            } else {
                if (which) body += line('src', T('finx_s_src'), p ? p.name : T('finx_other_long'), p ? dayText(p.date) : '');
                const same = p ? `<button type="button" class="inc-same" data-act="fin-exp-same" data-value="${p.cents}">${esc(T('finx_same', { n: money(p.cents) }))}</button>` : '';
                body += step('amount', `${lbl(T('finx_much'))}${K.amountBox('mi-fin-exp-amount', 'amount', f.amount)}${same}`);
                const credit = f.account === 'credit'; const cards = K.cards();
                if (!f.account) body += step('account', `${lbl(T('finx_paid'))}${K.chipRow('fin-exp-acc', K.accounts().map((a) => [a, accName(a)]), '', T('finx_paid'), 'exp-acc')}`, true);
                else if (credit && cards.length && f.card === null) body += step('card', `${line('acc', T('finx_s_acc'), accName('credit'), '')}${lbl(T('fcd_which'))}${K.chipRow('fin-exp-card', cards.map((c) => [String(c.id), c.name]).concat([['0', T('fcd_other')]]), '', T('fcd_which'), 'exp-card')}`, true);
                else body += step('end', `${line('acc', T('finx_s_acc'), accName(f.account), credit ? cardName(f.card) : '')}${K.extrasHtml(f)}${K.todoOn() ? `<p class="exp-after">${esc(T('finx_todo'))}</p>` : ''}`, true);
            }
        }
        const error = f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : '';
        return `<div class="mi-modal-bg inc-bg" role="presentation"><button type="button" class="fpj-ms-scrim" data-act="fin-exp-close" aria-label="${esc(T('finx_close'))}"></button><form class="mi-modal inc-sheet exp-sheet${enter ? ' in' : ''}" id="mi-fin-exp-form" novalidate role="dialog" aria-modal="true" aria-label="${esc(T('finx_new'))}">
            <div class="inc-shead"><h2>${esc(T('finx_new'))}</h2><button type="button" class="inc-x" data-act="fin-exp-close" aria-label="${esc(T('finx_close'))}">×</button></div>${body}${error}</form></div>`;
    }
    function submit() {
        const f = F.form; if (!f || !f.sheet) return;
        if (f.account === 'credit' && f.card === null && K.cards().length) { f.error = T('finx_card_need'); H.render(); return; }
        if (f.book) f.plan = null; // lo de un negocio no es de la proyección personal
        K.save();
    }
    function close() { S.modal = null; F.form = null; F.panel = ''; H.render(); }

    // ---- hoja para escoger el mes (la misma que «Mi mes») ----
    function monthSheet(m) {
        const now = curMonth(); const d = data();
        const first = d && d.first ? d.first : monthShift(now, -12);
        const min = first < monthShift(now, -24) ? monthShift(now, -24) : first; const max = monthShift(now, 1);
        const year = Math.min(Number(max.slice(0, 4)), Math.max(Number(min.slice(0, 4)), m.year));
        const enter = m.anim; m.anim = false;
        const cells = Array.from({ length: 12 }, (_, i) => { const k = `${year}-${String(i + 1).padStart(2, '0')}`; return `<button type="button"${k === now ? ' class="now"' : ''} data-act="fin-exp-setmonth" data-value="${k}" aria-pressed="${k === month()}" aria-label="${esc(cap(monthLabel(k)))}"${k < min || k > max ? ' disabled' : ''}>${esc(cap(monthShort(k)))}${k === now ? `<small>${esc(T('ms_today'))}</small>` : ''}</button>`; }).join('');
        const arrow = (by, label, path, off) => `<button type="button" data-act="fin-exp-year" data-value="${by}" aria-label="${esc(label)}"${off ? ' disabled' : ''}>${ic(path)}</button>`;
        return `<div class="mi-modal-bg fpj-ms-bg" role="presentation"><button type="button" class="fpj-ms-scrim" data-act="modal-close" aria-label="${esc(T('ms_close'))}"></button><div class="mi-modal fpj-ms${enter ? ' in' : ''}" role="dialog" aria-modal="true" aria-label="${esc(T('finx_month_aria'))}"><div class="fpj-ms-grip" aria-hidden="true"></div><div class="fpj-ms-year">${arrow(-1, T('ms_prev'), '<path d="m15 18-6-6 6-6"/>', `${year - 1}-12` < min)}<b>${year}</b>${arrow(1, T('ms_next'), '<path d="m9 18 6-6-6-6"/>', `${year + 1}-01` > max)}</div><div class="fpj-ms-grid">${cells}</div></div></div>`;
    }
    const modal = (m) => (m.type === 'fin-exp-month' ? monthSheet(m) : m.type === 'fin-exp-new' ? sheet(m) : '');

    function wants(list) {
        if (F.page !== 'main' || F.sec !== 'add' || F.addTab !== 'expense' || (F.form && F.form.id) || K.addMode() === 'plan') return false;
        list.push(['exp', month(), `/fin/proj/expense?month=${month()}&today=${localDate()}`]);
        return true;
    }
    function click(act, el) {
        const v = el.dataset.value; const f = F.form && F.form.sheet ? F.form : null;
        switch (act) {
            case 'fin-exp-view': H.store.set(VIEW_KEY, VIEWS.includes(v) ? v : 'cmp'); E.tip = ''; H.render(); break;
            case 'fin-exp-tip': E.tip = E.tip === v ? '' : v; H.render(); break;
            case 'fin-exp-more': E.all = !E.all; H.render(); break;
            case 'fin-exp-month': S.modal = { type: 'fin-exp-month', year: Number(month().slice(0, 4)), anim: true }; H.render(); break;
            case 'fin-exp-year': if (S.modal && S.modal.type === 'fin-exp-month') { S.modal.year += Number(v) < 0 ? -1 : 1; H.render(); } break;
            case 'fin-exp-setmonth': S.modal = null; if (/^\d{4}-\d{2}$/.test(v)) { E.month = v === curMonth() ? '' : v; E.tip = ''; E.all = false; } H.render(); break;
            case 'fin-exp-add': start(''); break;
            case 'fin-exp-got': start(v); break;
            case 'fin-exp-close': close(); break;
            case 'fin-exp-cat': if (f) { Object.assign(f, preset(f), { category: v, src: f.preset.amount ? 'no' : '', plan: null }); f.shown = {}; F.panel = ''; H.render(); } break;
            case 'fin-exp-src': if (f) { const p = optionsOf(f).find((x) => x.key === v); if (v !== 'no' && (!p || p.done)) break; pick(f, p || null); f.amount = f.preset.amount || ''; H.render(); } break;
            case 'fin-exp-same': if (f) { f.amount = shortText(Number(v)); f.dup = null; f.error = ''; H.render(); } break;
            case 'fin-exp-acc': if (f) { Object.assign(f, { account: v, card: null, dup: null, error: '' }); H.render(); } break;
            case 'fin-exp-card': if (f) { f.card = Number(v); f.error = ''; H.render(); } break;
            case 'fin-exp-back':
                if (!f) break;
                if (v === 'cat') Object.assign(f, preset(f), { category: '', src: '', plan: null });
                else if (v === 'src') Object.assign(f, preset(f), { src: '', plan: null });
                else Object.assign(f, { account: '', card: null, dup: null, error: '' });
                F.panel = ''; H.render(); break;
            default: return false;
        }
        return true;
    }
    function leave() { E.month = ''; E.tip = ''; E.all = false; }

    return { view, wants, click, submit, modal, start, leave };
};
})();
