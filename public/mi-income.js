// Finanzas personales (App 2, Umbral) › Anotar › Ingreso, 2026-12-31: lo que ha entrado contra lo proyectado (tres vistas), «Por llegar»,
// «Ya llegó», el botón flotante y la hoja «Nuevo ingreso» paso a paso (nada viene marcado). Lo anotado queda ligado a su día proyectado.
// Este archivo NO hace nada al cargarse: solo define window.MiIncome y mi-fin.js lo arma con lo suyo.
(function () {
window.MiIncome = function MiIncome(K) {
    const { S, T, esc, H, F, curMonth, localDate, money, monthShift, monthLabel, monthShort, dayLabel, catName, accName, shortText, parseAmount, lastDay } = K;
    const TXT = {
        es: {
            finc_cmp: 'Comparar', finc_day: 'Día a día', finc_mon: 'Meses', finc_views: 'Cómo verlo', finc_got: 'Te han entrado', finc_got_me: 'Te han entrado · Personal', finc_planned: 'Proyectado', finc_received: 'Recibido',
            finc_left: 'Falta por llegar {n}', finc_all: 'Ya llegó todo lo proyectado', finc_noplan: 'Sin ingresos proyectados este mes', finc_extra: 'No proyectado {n}', finc_extra_tag: 'No proyectado',
            finc_due: 'Por llegar', finc_done: 'Ya llegó', finc_arrived: 'Ya llegó', finc_open: 'Abrir', finc_today: 'Hoy, {d}', finc_late: 'Atrasado · {d}', finc_empty: 'Aún no anotas ingresos de este mes.',
            finc_add: 'Agregar ingreso', finc_new: 'Nuevo ingreso', finc_close: 'Cerrar', finc_which: '¿Cuál?', finc_other: 'Otro', finc_much: '¿Cuánto?', finc_same: 'Lo proyectado: {n}',
            finc_saved: 'Guardado. Ya cuenta en tu gráfico.', finc_tip_day: 'Toca el gráfico para ver un día', finc_tip_mon: 'Toca un mes para ver sus cifras', finc_tip: '{d} · proyectado {p} · recibido {r}',
            finc_aria: 'Proyectado {p}, recibido {r}', finc_months_aria: 'Proyectado contra recibido de los últimos meses', finc_month_aria: 'Escoger el mes', finc_today_mark: '{d} (hoy)', finc_waiting: 'por enviar',
            m_fin_inc_add: 'Anota dinero que ya te llegó.', m_fin_inc_add_e: 'Te cayó la quincena: tocas «Agregar ingreso».',
            m_fin_inc_got: 'Anota como recibido algo que ya tenías proyectado, con sus datos puestos.', m_fin_inc_got_e: 'Ya te pagaron la renta: «Ya llegó».',
            m_fin_inc_view: 'Cambia el gráfico: comparar, día a día o por meses.', m_fin_inc_view_e: '«Meses» para ver cómo te fue antes.',
            m_fin_inc_month: 'Escoge qué mes quieres ver.', m_fin_inc_month_e: 'El mes pasado, para compararlo.',
            m_fin_inc_tip: 'Toca el gráfico para ver las cifras de ese punto.', m_fin_inc_tip_e: 'El día 15: cuánto esperabas y cuánto llevabas.',
            m_fin_inc_close: 'Cierra sin guardar.', m_fin_inc_close_e: 'Lo abriste sin querer.',
            m_fin_inc_cat: 'Di qué clase de ingreso es.', m_fin_inc_cat_e: '«Sueldo» para tu quincena.',
            m_fin_inc_src: 'Di cuál de lo que tenías proyectado es; así no se cuenta doble.', m_fin_inc_src_e: 'La quincena del 15.',
            m_fin_inc_same: 'Pone la cantidad que habías proyectado.', m_fin_inc_same_e: 'Si te llegó completo, un toque y listo.',
            m_fin_inc_year: 'Cambia de año en la lista de meses.', m_fin_inc_year_e: 'Regresar a diciembre del año pasado.',
            m_fin_inc_setmonth: 'Muestra ese mes.', m_fin_inc_setmonth_e: 'Tocas «Nov» y ves noviembre.',
        },
        en: {
            finc_cmp: 'Compare', finc_day: 'Day by day', finc_mon: 'Months', finc_views: 'How to see it', finc_got: 'Has come in', finc_got_me: 'Has come in · Personal', finc_planned: 'Projected', finc_received: 'Received',
            finc_left: 'Still to come {n}', finc_all: 'Everything projected has arrived', finc_noplan: 'No income projected this month', finc_extra: 'Not projected {n}', finc_extra_tag: 'Not projected',
            finc_due: 'Still to come', finc_done: 'Arrived', finc_arrived: 'It arrived', finc_open: 'Open', finc_today: 'Today, {d}', finc_late: 'Late · {d}', finc_empty: 'No income noted this month yet.',
            finc_add: 'Add income', finc_new: 'New income', finc_close: 'Close', finc_which: 'Which one?', finc_other: 'Other', finc_much: 'How much?', finc_same: 'As projected: {n}',
            finc_saved: 'Saved. It now counts in your chart.', finc_tip_day: 'Tap the chart to see a day', finc_tip_mon: 'Tap a month to see its figures', finc_tip: '{d} · projected {p} · received {r}',
            finc_aria: 'Projected {p}, received {r}', finc_months_aria: 'Projected against received over the last months', finc_month_aria: 'Choose the month', finc_today_mark: '{d} (today)', finc_waiting: 'waiting to send',
            m_fin_inc_add: 'Write down money that already arrived.', m_fin_inc_add_e: 'Your paycheck came in: tap “Add income”.',
            m_fin_inc_got: 'Marks something you had projected as received, with its details filled in.', m_fin_inc_got_e: 'The rent was paid: “It arrived”.',
            m_fin_inc_view: 'Changes the chart: compare, day by day or by month.', m_fin_inc_view_e: '“Months” to see how you did before.',
            m_fin_inc_month: 'Choose which month to see.', m_fin_inc_month_e: 'Last month, to compare.',
            m_fin_inc_tip: 'Tap the chart to see the figures of that point.', m_fin_inc_tip_e: 'Day 15: what you expected and what you had.',
            m_fin_inc_close: 'Closes without saving.', m_fin_inc_close_e: 'You opened it by mistake.',
            m_fin_inc_cat: 'Say what kind of income it is.', m_fin_inc_cat_e: '“Salary” for your paycheck.',
            m_fin_inc_src: 'Say which projected item it is, so it is not counted twice.', m_fin_inc_src_e: 'The paycheck of the 15th.',
            m_fin_inc_same: 'Fills in the amount you had projected.', m_fin_inc_same_e: 'If it all arrived, one tap and done.',
            m_fin_inc_year: 'Changes the year in the list of months.', m_fin_inc_year_e: 'Go back to December of last year.',
            m_fin_inc_setmonth: 'Shows that month.', m_fin_inc_setmonth_e: 'Tap “Nov” to see November.',
        },
    };
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);

    const VIEW_KEY = 'fin.incview';
    const VIEWS = ['cmp', 'day', 'mon'];
    const I = { month: '', tip: '', scroll: 0, scrollOf: '' };
    const ic = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    const VIEW_IC = { cmp: ic('<path d="M4 7h16M4 12h11M4 17h13"/>'), day: ic('<path d="M4 18l5-6 4 3 7-9"/>'), mon: ic('<path d="M5 20V10M12 20V4M19 20v-7"/>') };
    const PLUS = ic('<path d="M12 5v14M5 12h14"/>');
    const CHECK = ic('<path d="M5 13l4 4 10-10"/>');
    const cap = (s) => (s ? s.charAt(0).toLocaleUpperCase(H.locale()) + s.slice(1) : s);
    const dayText = (date) => String(dayLabel(date)).replace(/\./g, '');
    const month = () => I.month || curMonth();
    const chosen = () => { const v = H.store.get(VIEW_KEY, 'cmp'); return VIEWS.includes(v) ? v : 'cmp'; };
    const sum = (list) => list.reduce((n, x) => n + x.cents, 0);
    // lo anotado sin internet también cuenta en el gráfico (se manda solo al volver la señal)
    function withQueued(d, m) {
        const wait = F.queue.items.filter((x) => x.kind === 'income' && !x.book && String(x.date).slice(0, 7) === m);
        if (!wait.length) return d;
        const rows = wait.map((x) => { const k = x.plan ? `i${x.plan.id}:${x.plan.base}` : ''; const p = k && d.planned.find((y) => y.key === k); return { date: x.date, cents: parseAmount(x.amount) || 0, category: x.category, account: x.account, note: x.note || '', name: p ? p.name : '', planKey: k, waiting: true }; });
        return { ...d, received: d.received.concat(rows), months: d.months.map((mm) => (mm.month === m ? { ...mm, receivedCents: mm.receivedCents + sum(rows) } : mm)) };
    }
    const data = () => { const d = K.dget('inc', month()); return d ? withQueued(d, month()) : d; };
    const queuedKeys = () => new Set(F.queue.items.filter((x) => x.plan).map((x) => `i${x.plan.id}:${x.plan.base}`));
    const plannedOf = (d) => { const q = queuedKeys(); return d.planned.map((p) => (q.has(p.key) ? { ...p, done: true, queued: true } : p)); };
    function totals(d) {
        const planned = plannedOf(d);
        const mine = sum(d.received.filter((r) => r.planKey)); const extra = sum(d.received.filter((r) => !r.planKey));
        return { planned, plan: sum(planned), mine, extra, got: mine + extra, left: sum(planned.filter((p) => !p.done)) };
    }

    // ---- las tres vistas del gráfico ----
    const key = (cls, text) => `<span><i class="${cls}" aria-hidden="true"></i>${esc(text)}</span>`;
    function chartCmp(t) {
        const max = Math.max(t.plan, t.got) || 1; const w = (v) => `width:${Math.max(v ? 2 : 0, (v / max) * 100)}%`;
        const row = (label, cents) => `<div class="inc-row"><span>${esc(label)}</span><b>${esc(money(cents))}</b></div>`;
        const left = !t.plan ? T('finc_noplan') : t.left ? T('finc_left', { n: money(t.left) }) : T('finc_all');
        return `<small class="inc-cap">${esc(T(K.books().length ? 'finc_got_me' : 'finc_got'))}</small><div class="inc-big">${esc(money(t.got))}</div>
            ${row(T('finc_planned'), t.plan)}<div class="inc-track">${t.plan ? `<i class="plan" style="${w(t.plan)}"></i>` : ''}</div>
            ${row(T('finc_received'), t.got)}<div class="inc-track">${t.mine ? `<i class="rec" style="${w(t.mine)}"></i>` : ''}${t.extra ? `<i class="ext" style="${w(t.extra)}"></i>` : ''}</div>
            <div class="inc-foot"><span>${esc(left)}</span>${t.extra ? key('ext', T('finc_extra', { n: money(t.extra) })) : ''}</div>`;
    }
    // el día de un movimiento dentro del mes que se ve (uno que se cobró antes de que empezara cuenta en el día 1)
    const dayIn = (date, m) => (date.slice(0, 7) < m ? 1 : date.slice(0, 7) > m ? lastDay(m) : Number(date.slice(8, 10)));
    function chartDay(d, t) {
        const m = month(); const n = lastDay(m); const isNow = m === curMonth(); const end = isNow ? Number(localDate().slice(8, 10)) : m < curMonth() ? n : 0;
        const cum = (list, day) => sum(list.filter((x) => dayIn(x.date, m) <= day));
        const max = Math.max(t.plan, t.got) || 1;
       // cada día ocupa su tramo: el escalón del último también se ve
        const step = 308 / n;
        const x = (day) => 6 + (day - 1) * step; const y = (v) => 118 - (v / max) * 104;
        const path = (list, to) => { let p = `M${x(1).toFixed(1)} ${y(cum(list, 1)).toFixed(1)}`; for (let day = 2; day <= to; day += 1) p += ` H${x(day).toFixed(1)} V${y(cum(list, day)).toFixed(1)}`; return `${p} H${x(to + 1).toFixed(1)}`; };
        const got = end ? path(d.received, end) : '';
        const picked = Number(I.tip) >= 1 && Number(I.tip) <= n ? Number(I.tip) : 0;
        const at = (day) => dayText(`${m}-${String(day).padStart(2, '0')}`);
        const tip = picked ? T('finc_tip', { d: at(picked), p: money(cum(t.planned, picked)), r: money(cum(d.received, picked)) }) : T('finc_tip_day');
        const hits = Array.from({ length: n }, (_, i) => `<rect x="${x(i + 1).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="120" fill="transparent" data-act="fin-inc-tip" data-value="${i + 1}"/>`).join('');
        const mid = 15;
        return `<p class="inc-tip" aria-live="polite">${esc(tip)}</p><svg class="inc-svg" viewBox="0 0 320 136" role="img" aria-label="${esc(T('finc_aria', { p: money(t.plan), r: money(t.got) }))}">
            <path class="base" d="M6 118H314"/>${got ? `<path class="area" d="${got} V118 H6 Z"/>` : ''}<path class="plan" d="${path(t.planned, n)}"/>${got ? `<path class="rec" d="${got}"/>` : ''}
            ${picked ? `<path class="guide" d="M${(x(picked) + step / 2).toFixed(1)} 8V118"/>` : ''}
            <text x="6" y="132">${esc(at(1))}</text><text x="${(x(mid) + step / 2).toFixed(1)}" y="132" text-anchor="middle">${mid}</text><text x="314" y="132" text-anchor="end">${esc(isNow && end === n ? T('finc_today_mark', { d: n }) : String(n))}</text>${hits}</svg>
            <div class="inc-foot">${key('plan', `${T('finc_planned')} ${money(t.plan)}`)}${key('rec', `${T('finc_received')} ${money(t.got)}`)}</div>`;
    }
    function chartMon(d) {
        const list = d.months; const max = Math.max(1, ...list.map((x) => Math.max(x.plannedCents, x.receivedCents)));
        const picked = list.find((x) => x.month === I.tip);
        const tip = picked ? T('finc_tip', { d: cap(monthShort(picked.month)), p: money(picked.plannedCents), r: money(picked.receivedCents) }) : T('finc_tip_mon');
        const w = 308 / 6; const off = 6 + ((6 - list.length) * w) / 2; // con menos de seis meses, al centro
        const bar = (bx, v, cls) => { if (!v) return ''; const h = Math.max(5, (v / max) * 96); const top = 108 - h; return `<path class="${cls}" d="M${bx.toFixed(1)} 108V${(top + 4).toFixed(1)}q0-4 4-4h10q4 0 4 4V108Z"/>`; };
        const groups = list.map((x, i) => { const bx = off + i * w + (w - 38) / 2; return `<g class="${picked && picked !== x ? 'dim' : ''}">${bar(bx, x.plannedCents, 'plan')}${bar(bx + 20, x.receivedCents, 'rec')}<text x="${(bx + 19).toFixed(1)}" y="122" text-anchor="middle">${esc(cap(monthShort(x.month)))}</text><rect x="${(off + i * w).toFixed(1)}" y="0" width="${w.toFixed(1)}" height="126" fill="transparent" data-act="fin-inc-tip" data-value="${x.month}"/></g>`; }).join('');
        return `<p class="inc-tip" aria-live="polite">${esc(tip)}</p><svg class="inc-svg" viewBox="0 0 320 126" role="img" aria-label="${esc(T('finc_months_aria'))}"><path class="base" d="M6 108H314"/>${groups}</svg>
            <div class="inc-foot">${key('plan', T('finc_planned'))}${key('rec', T('finc_received'))}</div>`;
    }
    const chip = () => `<button type="button" class="inc-month" data-act="fin-inc-month" aria-label="${esc(T('finc_month_aria'))}">${esc(`${cap(monthShort(month()))} ${month().slice(0, 4)}`)} <span aria-hidden="true">▾</span></button>`;
    function chartCard(d) {
        const look = chosen();
        const views = VIEWS.map((v) => `<button type="button" data-act="fin-inc-view" data-value="${v}" aria-pressed="${look === v}" aria-label="${esc(T(`finc_${v}`))}">${VIEW_IC[v]}${look === v ? `<span>${esc(T(`finc_${v}`))}</span>` : ''}</button>`).join('');
        const t = d ? totals(d) : null;
        const body = !d ? K.waiting('inc', month()) : look === 'cmp' ? chartCmp(t) : look === 'day' ? chartDay(d, t) : chartMon(d);
        return `<section class="mi-card inc-card"><div class="inc-head">${chip()}<div class="inc-views" role="group" aria-label="${esc(T('finc_views'))}">${views}</div></div>${body}</section>`;
    }

    // ---- «Por llegar» y «Ya llegó» ----
    function lists(d) {
        const t = totals(d); const today = localDate();
        const due = t.planned.filter((p) => !p.done).sort((a, b) => a.date.localeCompare(b.date));
        const when = (p) => (p.date === today ? T('finc_today', { d: dayText(p.date) }) : p.late || p.date < today ? T('finc_late', { d: dayText(p.date) }) : dayText(p.date));
        const button = (p) => (p.src === 'item'
            ? `<button type="button" class="inc-go" data-act="fin-inc-got" data-value="${esc(p.key)}">${esc(T('finc_arrived'))}</button>`
            : `<button type="button" class="inc-go" data-act="fin-pj-origin" data-value="${esc(p.src)}" data-id="${p.id}">${esc(T('finc_open'))}</button>`);
        const pending = due.length ? `<section class="mi-card inc-list"><h2>${esc(T('finc_due'))}</h2><ul>${due.map((p) => `<li><i class="inc-dot" aria-hidden="true"></i><div><b>${esc(p.name)}</b><small>${esc(when(p))}</small></div><strong>${esc(money(p.cents))}</strong>${button(p)}</li>`).join('')}</ul></section>` : '';
        const rows = d.received.slice().reverse().map((r) => `<li><i class="inc-dot ok" aria-hidden="true">${CHECK}</i><div><b>${esc(r.name || r.note || catName(r.category))}</b><small>${esc(`${dayText(r.date)} · ${accName(r.account)}`)}${r.planKey ? '' : ` · <em>${esc(T('finc_extra_tag'))}</em>`}${r.waiting ? ` · <em>${esc(T('finc_waiting'))}</em>` : ''}</small></div><strong>${esc(money(r.cents))}</strong></li>`).join('');
        const done = rows ? `<section class="mi-card inc-list"><h2>${esc(T('finc_done'))}</h2><ul>${rows}</ul></section>` : due.length ? '' : `<p class="mi-muted inc-none">${esc(T('finc_empty'))}</p>`;
        return pending + done;
    }
    function view(also) {
        const d = data();
        return `<div class="inc">${chartCard(d)}${d ? lists(d) : ''}${also || ''}<div class="fpj-fab-space" aria-hidden="true"></div></div><button type="button" class="fpj-fab inc-fab" data-act="fin-inc-add">${PLUS}<span>${esc(T('finc_add'))}</span></button>`;
    }

    // ---- la hoja «Nuevo ingreso» ----
    const newForm = () => Object.assign(K.blankForm('income'), { category: '', account: '', src: '', plan: null, shown: {}, sheet: true });
    function start(entryKey) {
        if (K.paused()) return;
        F.form = newForm(); F.panel = ''; I.scroll = 0;
        const d = data(); const p = entryKey && d ? d.planned.find((x) => x.key === entryKey) : null;
        if (p) { F.form.book = 0; F.form.category = p.cat; pick(F.form, p); }
        S.modal = { type: 'fin-inc-new', anim: true }; H.render();
    }
    // escogido un renglón de la proyección, la fecha es la suya (si todavía no llega, hoy)
    function pick(f, p) {
        f.src = p ? p.key : 'no';
        f.plan = p ? { id: p.id, base: p.base } : null;
        f.date = p && p.date <= localDate() ? p.date : localDate();
        f.dup = null; f.error = '';
    }
    const optionsOf = (f) => { const d = data(); return !d || f.book ? [] : plannedOf(d).filter((p) => p.src === 'item' && p.cat === f.category); };
    // «¿Cuál?» sale cuando hay algo proyectado de eso que todavía puede llegar (en sueldo, siempre que haya algo proyectado)
    const needsWhich = (f) => { const list = optionsOf(f); return f.category === 'salary' ? list.length > 0 : list.some((p) => !p.done); };
    function sheet(m) {
        const f = F.form;
        if (!f || !f.sheet) return '';
        const enter = m.anim; m.anim = false; // solo entra deslizándose al abrir
        const step = (id, html, after) => {
            const fresh = !f.shown[id]; f.shown[id] = true;
            const hidden = after && !(parseAmount(f.amount) > 0) ? ' hidden' : '';
            return `<div class="inc-step${fresh ? ' fresh' : ''}"${after ? ' data-after="amt"' : ''}${hidden}>${html}</div>`;
        };
        const lbl = (text) => `<p class="fin-lbl">${esc(text)}</p>`;
        const book = K.books().length ? K.bookSelect('fbook', f.book) : '';
        const picks = `<div class="fin-picks" role="group" aria-label="${esc(T('f_from_q'))}">${K.incomeOf(f.book).map((c) => `<button type="button" class="fin-pick" data-act="fin-inc-cat" data-value="${c}" aria-pressed="${f.category === c}">${K.catIcon(c)}<span>${esc(catName(c))}</span></button>`).join('')}</div>`;
        let body = `${book}${lbl(T('f_from_q'))}${picks}`;
        if (f.category) {
            const which = needsWhich(f);
            const list = optionsOf(f);
            if (which) {
                const one = (value, label, on, off) => `<button type="button" data-act="fin-inc-src" data-value="${esc(value)}" aria-pressed="${on}"${off ? ' disabled' : ''}>${esc(label)}</button>`;
                body += step(`which-${f.category}`, `${lbl(T('finc_which'))}<div class="fin-chiprow" role="group" aria-label="${esc(T('finc_which'))}" data-keepx="inc-which">${list.map((p) => one(p.key, `${p.name} · ${dayText(p.date)}${p.done ? ' ✓' : ''}`, f.src === p.key, p.done)).join('')}${one('no', T('finc_other'), f.src === 'no', false)}</div>`);
            } else if (f.category === 'salary' && !f.book) { // sin sueldo proyectado, quedan los botones de quincena
                body += step('quin', `<div class="fin-chiprow fin-quin" role="group" aria-label="${esc(T('f_quincena'))}"><span>${esc(T('f_quincena'))}</span><button type="button" data-act="fin-q" data-value="1">${esc(T('f_q1'))}</button><button type="button" data-act="fin-q" data-value="2">${esc(T('f_q2'))}</button></div>`);
            }
            if (!which || f.src) {
                const p = list.find((x) => x.key === f.src);
                const same = p ? `<button type="button" class="inc-same" data-act="fin-inc-same" data-value="${p.cents}">${esc(T('finc_same', { n: money(p.cents) }))}</button>` : '';
                body += step('amount', `${lbl(T('finc_much'))}${K.amountBox('mi-fin-inc-amount', 'amount', f.amount)}${same}`);
                const cardPick = f.account === 'credit' && K.cards().length ? `${lbl(T('fcd_which'))}${K.chipRow('fin-card-pick', K.cards().map((c) => [String(c.id), c.name]).concat([['0', T('fcd_other')]]), String(f.card || 0), T('fcd_which'), 'cardpick')}` : '';
                body += step('account', `${lbl(T('f_went_to'))}${K.chipRow('fin-acc', K.accounts().map((a) => [a, accName(a)]), f.account, T('f_went_to'), 'inc-acc')}${cardPick}`, true);
                if (f.account) body += step('end', K.extrasHtml(f), true);
            }
        }
        const error = f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : '';
        return `<div class="mi-modal-bg inc-bg" role="presentation"><button type="button" class="fpj-ms-scrim" data-act="fin-inc-close" aria-label="${esc(T('finc_close'))}"></button><form class="mi-modal inc-sheet${enter ? ' in' : ''}" id="mi-fin-inc-form" novalidate role="dialog" aria-modal="true" aria-label="${esc(T('finc_new'))}">
            <div class="inc-shead"><h2>${esc(T('finc_new'))}</h2><button type="button" class="inc-x" data-act="fin-inc-close" aria-label="${esc(T('finc_close'))}">×</button></div>${body}${error}</form></div>`;
    }
    // mientras se escribe el monto no se vuelve a pintar (no se pierde el cursor): solo aparece o se va lo que sigue
    function typed() {
        const ok = parseAmount(F.form && F.form.amount) > 0;
        document.querySelectorAll('.inc-sheet [data-after="amt"]').forEach((n) => { n.hidden = !ok; });
    }
    function submit() {
        const f = F.form; if (!f || !f.sheet) return;
        const d = data();
        const p = f.plan && d ? d.planned.find((x) => x.key === f.src) : null;
        if (p && !f.note) f.note = Array.from(p.name).slice(0, K.NOTE_MAX).join('');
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
        const cells = Array.from({ length: 12 }, (_, i) => { const k = `${year}-${String(i + 1).padStart(2, '0')}`; return `<button type="button"${k === now ? ' class="now"' : ''} data-act="fin-inc-setmonth" data-value="${k}" aria-pressed="${k === month()}" aria-label="${esc(cap(monthLabel(k)))}"${k < min || k > max ? ' disabled' : ''}>${esc(cap(monthShort(k)))}${k === now ? `<small>${esc(T('ms_today'))}</small>` : ''}</button>`; }).join('');
        const arrow = (by, label, path, off) => `<button type="button" data-act="fin-inc-year" data-value="${by}" aria-label="${esc(label)}"${off ? ' disabled' : ''}>${ic(path)}</button>`;
        return `<div class="mi-modal-bg fpj-ms-bg" role="presentation"><button type="button" class="fpj-ms-scrim" data-act="modal-close" aria-label="${esc(T('ms_close'))}"></button><div class="mi-modal fpj-ms${enter ? ' in' : ''}" role="dialog" aria-modal="true" aria-label="${esc(T('finc_month_aria'))}"><div class="fpj-ms-grip" aria-hidden="true"></div><div class="fpj-ms-year">${arrow(-1, T('ms_prev'), '<path d="m15 18-6-6 6-6"/>', `${year - 1}-12` < min)}<b>${year}</b>${arrow(1, T('ms_next'), '<path d="m9 18 6-6-6-6"/>', `${year + 1}-01` > max)}</div><div class="fpj-ms-grid">${cells}</div></div></div>`;
    }
    const modal = (m) => (m.type === 'fin-inc-month' ? monthSheet(m) : m.type === 'fin-inc-new' ? sheet(m) : '');

    function wants(list) {
        if (F.page !== 'main' || F.sec !== 'add' || F.addTab !== 'income' || (F.form && F.form.id) || K.addMode() === 'plan') return false;
        list.push(['inc', month(), `/fin/proj/income?month=${month()}&today=${localDate()}`]);
        return true;
    }
    function click(act, el) {
        const v = el.dataset.value; const f = F.form;
        switch (act) {
            case 'fin-inc-view': H.store.set(VIEW_KEY, VIEWS.includes(v) ? v : 'cmp'); I.tip = ''; H.render(); break;
            case 'fin-inc-tip': I.tip = I.tip === v ? '' : v; H.render(); break;
            case 'fin-inc-month': S.modal = { type: 'fin-inc-month', year: Number(month().slice(0, 4)), anim: true }; H.render(); break;
            case 'fin-inc-year': if (S.modal && S.modal.type === 'fin-inc-month') { S.modal.year += Number(v) < 0 ? -1 : 1; H.render(); } break;
            case 'fin-inc-setmonth': S.modal = null; if (/^\d{4}-\d{2}$/.test(v)) { I.month = v === curMonth() ? '' : v; I.tip = ''; } H.render(); break;
            case 'fin-inc-add': start(''); break;
            case 'fin-inc-got': start(v); break;
            case 'fin-inc-close': close(); break;
            case 'fin-inc-cat': if (f && f.sheet) { Object.assign(f, { category: v, src: '', plan: null, amount: '', account: '', card: 0, date: localDate(), dup: null, error: '' }); f.shown = {}; F.panel = ''; H.render(); } break;
            case 'fin-inc-src': if (f && f.sheet) { const p = optionsOf(f).find((x) => x.key === v); if (v !== 'no' && (!p || p.done)) break; pick(f, p || null); f.amount = ''; H.render(); } break;
            case 'fin-inc-same': if (f && f.sheet) { f.amount = shortText(Number(v)); f.dup = null; f.error = ''; H.render(); } break;
            default: return false;
        }
        return true;
    }
    // la hoja se queda donde iba al volver a pintar, y lo que va apareciendo se deja ver
    const SHEETS = '.inc-sheet, .fpj-esheet'; // la de «Nuevo ingreso» y la de un dato de «Editar»
    document.addEventListener('scroll', (e) => { const t = e.target; if (t && t.matches && t.matches(SHEETS)) { I.scroll = t.scrollTop; I.scrollOf = t.dataset.step || ''; } }, true);
    function after() {
        const el = document.querySelector(SHEETS); if (!el) { I.scroll = 0; return; }
        if (I.scroll && I.scrollOf === (el.dataset.step || '') && Math.abs(el.scrollTop - I.scroll) > 1) el.scrollTop = I.scroll;
        const steps = el.querySelectorAll('.inc-step.fresh:not([hidden])');
        const last = steps[steps.length - 1];
        if (last && last.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom) last.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function leave() { I.month = ''; I.tip = ''; }

    return { view, wants, click, submit, modal, start, typed, after, leave };
};
})();
