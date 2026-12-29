// ---------------------------------------------------------------------------
// Umbral · Finanzas personales, 2026-12-28: el «Resumen» (cómo estoy hoy y cómo llego al cierre). Lo pintan el Inicio (la tarjeta de Finanzas)
// y Análisis. La persona escoge «Línea» o «Barra» y así se queda en su aparato. Aquí solo se dibuja: las cuentas vienen de /fin/outlook.
// ---------------------------------------------------------------------------
(function () {
    'use strict';
    const KEY = 'mi.fin.res';
    const TXT = {
        es: {
            ok: 'Llegas bien', tight: 'Llegas justo', budget: 'Cuida tu gasto', short: 'No te alcanza', past_ok: 'Cerraste en positivo', past_bad: 'Cerraste en rojo',
            line: 'Línea', bar: 'Barra', pick_aria: 'Cómo lo quieres ver',
            at: 'Al {d} de {month} te quedan', at_short: 'Al {d} de {month} te faltarían', dip: 'Del {a} al {b} te falta dinero, hasta', dip1: 'El {a} te faltaría dinero, hasta',
            bud_end: 'Si gastas todo tu presupuesto, al {d} te faltarían', bud_dip: 'Si gastas todo tu presupuesto, te faltaría hasta',
            closes: 'Cierras con {v}.', closes_late: 'Cierras con {v}, pero cobras hasta el {d}.', past_at: 'Al {d} de {month} te quedaron',
            today: 'Hoy', real: 'Lo que ya pasó', next: 'Lo que viene', payday: 'Cobras', aria_chart: 'Tu dinero en {month}: lo que ya pasó y lo que viene',
            have: 'Tengo hoy', have_s: 'Efectivo y débito', rec: 'Me falta recibir', owe: 'Me falta pagar', daily: 'Día a día', daily_s: 'Lo que queda de tu presupuesto', daily_none: 'Sin presupuesto no se cuenta', left: 'Me quedan al {d}', free: 'Libre', missing: 'Te falta',
            from: 'De {v} (hoy {a} + por recibir {b})', none: 'Nada pendiente', pay1: '1 pago · el {d}', payn: '{n} pagos · el próximo el {d}', in1: '1 cobro · el {d}', inn: '{n} cobros · el próximo el {d}',
            where: 'De dónde sale', pace: 'Tu gasto del día a día', pace_of: 'de {v}', pace_ok: 'Vas bien: llevas {p} % y el mes va en {m} %.', pace_fast: 'Vas rápido: llevas {p} % y el mes va en {m} %.', mark: 'hoy', perday: 'Sin quedarte sin dinero, puedes gastar hasta {v} al día.',
            start: 'Empezaste con', inc: 'Entró', out: 'Salió', kept: 'Te quedó', past_from: 'De {v} (con lo que empezaste y lo que entró)',
            unm_out1: 'Cuenta 1 pago de antes de hoy sin marcar.', unm_out: 'Cuenta {n} pagos de antes de hoy sin marcar.', unm_in1: 'No cuenta 1 cobro sin marcar.', unm_in: 'No cuenta {n} cobros sin marcar.', review: 'Revisar',
            lack: 'Para que sea exacto falta: {list}.', lack_income: 'cuándo te pagan', lack_fixed: 'qué pagas cada mes', lack_budget: 'tu presupuesto', complete: 'Completar',
            first_h: 'Para decirte cómo llegas a fin de mes', s_start: 'Con cuánto empiezas', s_start_s: 'Lo que tienes hoy', s_income: 'Cuándo te pagan', s_income_s: 'Cada cuánto y cuánto', s_fixed: 'Qué pagas cada mes', s_fixed_s: 'Renta, luz, tarjeta…', s_budget: 'Tu presupuesto', s_budget_s: 'Cuánto quieres gastar', done: 'Listo', todo: 'Falta', once: 'Lo anotas una sola vez.', tap: 'Toca para completarlo.',
        },
        en: {
            ok: 'You’re on track', tight: 'It will be tight', budget: 'Watch spending', short: 'Not enough', past_ok: 'You closed in the black', past_bad: 'You closed in the red',
            line: 'Line', bar: 'Bar', pick_aria: 'How you want to see it',
            at: 'On {month} {d} you will have', at_short: 'On {month} {d} you would be short', dip: 'From the {a} to the {b} you run short, by up to', dip1: 'On the {a} you would run short, by up to',
            bud_end: 'If you spend your whole budget, on the {d} you would be short', bud_dip: 'If you spend your whole budget, you would be short by up to',
            closes: 'You close with {v}.', closes_late: 'You close with {v}, but you get paid on the {d}.', past_at: 'On {month} {d} you had',
            today: 'Today', real: 'What happened', next: 'What is coming', payday: 'Payday', aria_chart: 'Your money in {month}: what happened and what is coming',
            have: 'I have today', have_s: 'Cash and debit', rec: 'Still to come in', owe: 'Still to pay', daily: 'Day to day', daily_s: 'What is left of your budget', daily_none: 'Not counted without a budget', left: 'Left on the {d}', free: 'Free', missing: 'Short',
            from: 'Out of {v} (today {a} + to come {b})', none: 'Nothing pending', pay1: '1 payment · on the {d}', payn: '{n} payments · next on the {d}', in1: '1 income · on the {d}', inn: '{n} incomes · next on the {d}',
            where: 'Where it comes from', pace: 'Your day-to-day spending', pace_of: 'of {v}', pace_ok: 'Going well: you have used {p}% and the month is at {m}%.', pace_fast: 'Going fast: you have used {p}% and the month is at {m}%.', mark: 'today', perday: 'Without running out of money, you can spend up to {v} a day.',
            start: 'You started with', inc: 'Came in', out: 'Went out', kept: 'You kept', past_from: 'Out of {v} (what you started with and what came in)',
            unm_out1: 'Includes 1 unmarked payment from before today.', unm_out: 'Includes {n} unmarked payments from before today.', unm_in1: 'Leaves out 1 unmarked income.', unm_in: 'Leaves out {n} unmarked incomes.', review: 'Review',
            lack: 'To be exact it needs: {list}.', lack_income: 'when you get paid', lack_fixed: 'what you pay each month', lack_budget: 'your budget', complete: 'Complete',
            first_h: 'To tell you how you reach month end', s_start: 'What you start with', s_start_s: 'What you have today', s_income: 'When you get paid', s_income_s: 'How often and how much', s_fixed: 'What you pay each month', s_fixed_s: 'Rent, power, card…', s_budget: 'Your budget', s_budget_s: 'How much you want to spend', done: 'Done', todo: 'Missing', once: 'You write it down only once.', tap: 'Tap to complete it.',
        },
    };
    const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const IC = {
        ok: svg('<path d="M5 12l5 5 9-10"/>'), warn: svg('<path d="M12 4l9 16H3zM12 10v4M12 17.3v.2"/>'),
        line: svg('<path d="M4 16l5-5 4 3 7-8"/>'), bar: svg('<rect x="3" y="9" width="18" height="6" rx="2"/><path d="M10 9v6M15 9v6"/>'),
    };

    function make(H) {
        const esc = (v) => H.esc(v);
        const T = (key, vars) => {
            let s = (TXT[H.lang ? H.lang() : String(H.locale()).slice(0, 2)] || TXT.es)[key]; if (s === undefined) s = TXT.es[key] || key;
            return vars ? s.replace(/\{(\w+)\}/g, (all, k) => (vars[k] === undefined ? all : vars[k])) : s;
        };
        // las frases con una cifra dentro: la cifra ya viene lista (con su formato o tapada), lo demás se escapa
        const withHtml = (key, vars, html) => esc(T(key, { ...vars, ...Object.fromEntries(Object.keys(html).map((k) => [k, `\u0001${k}\u0001`])) })).replace(/\u0001(\w+)\u0001/g, (all, k) => html[k]);
        const fmt = (date, opts) => { try { return new Intl.DateTimeFormat(H.locale(), { ...opts, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)); } catch { return date; } };
        const monthName = (d) => fmt(`${d.month}-01`, { month: 'long' });
        const monthShort = (d) => fmt(`${d.month}-01`, { month: 'short' }).replace('.', '');
        const dayNo = (date) => Number(String(date).slice(8, 10));
        const kind = () => { try { return localStorage.getItem(KEY) === 'b' ? 'b' : 'l'; } catch { return 'l'; } };
        const setKind = (v) => { try { localStorage.setItem(KEY, v === 'b' ? 'b' : 'l'); } catch { /* sin almacenamiento: se queda en «Línea» */ } };

        const pill = (d) => {
            const key = d.past ? (d.closingCents < 0 ? 'past_bad' : 'past_ok') : d.status;
            const tone = key === 'ok' || key === 'past_ok' ? 'good' : key === 'short' || key === 'past_bad' ? 'bad' : 'warn';
            return `<span class="rs-st rs-${tone}">${tone === 'good' ? IC.ok : IC.warn}<span>${esc(T(key))}</span></span>`;
        };
        const pick = (act) => `<span class="rs-pick" role="group" aria-label="${esc(T('pick_aria'))}">${['l', 'b'].map((v) => `<button type="button" data-act="${act}" data-value="${v}" aria-pressed="${kind() === v}">${v === 'l' ? IC.line : IC.bar}<span>${esc(T(v === 'l' ? 'line' : 'bar'))}</span></button>`).join('')}</span>`;
        const head = (d, act) => `<span class="rs-top">${pill(d)}${pick(act)}</span>`;

        // lo grande: cuánto queda (o cuánto falta) y para cuándo
        function headline(d, c) {
            const month = monthName(d);
            const block = (text, cents, bad, note) => `<span class="rs-lbl">${esc(text)}</span><span class="rs-big${bad ? ' rs-neg' : ''}">${c.money(cents)}</span>${note ? `<span class="rs-note">${note}</span>` : ''}`;
            if (d.past) return block(T('past_at', { d: d.end, month }), d.closingCents, d.closingCents < 0);
            const s = d.short;
            if (d.status === 'short' || d.status === 'budget') {
                const b = d.status === 'budget';
                if (d.closingCents < 0) return block(b ? T('bud_end', { d: d.end }) : T('at_short', { d: d.end, month }), -d.closingCents, true);
                const late = d.toReceive.next && dayNo(d.toReceive.next) > s.from ? dayNo(d.toReceive.next) : 0;
                const note = withHtml(late ? 'closes_late' : 'closes', late ? { d: late } : {}, { v: c.money(d.closingCents) });
                return block(b ? T('bud_dip') : T(s.from === s.to ? 'dip1' : 'dip', { a: s.from, b: s.to }), s.cents, true, note);
            }
            return block(T('at', { d: d.end, month }), d.closingCents, d.closingCents < 0);
        }

        // ---------- la línea del mes ----------
        function chart(d, c, low) {
            // el ancho del dibujo sigue al de la pantalla: así la letra no se encoge en un celular chico
            const W = Math.max(230, Math.min(340, (window.innerWidth || 390) - 90)); const Hh = low ? 136 : 168; const L = 34; const R = 12; const Top = 22; const B = 20;
            // Lo que viene siempre tiene por lo menos 4 de cada 10 partes del ancho: a fin de mes no se aprieta contra la orilla
            const full = W - L - R; const span = Math.max(1, d.end - 1); const after = d.end - d.todayDay;
            const linear = (Math.min(d.todayDay, d.end) - 1) * full / span;
            const nowOff = d.proj.length && after > 0 ? Math.min(linear, full * 0.6) : linear;
            const x = (day) => L + (day <= d.todayDay ? (d.todayDay > 1 ? nowOff * (day - 1) / (d.todayDay - 1) : 0) : nowOff + (full - nowOff) * (day - d.todayDay) / after);
            const vals = d.actual.map((p) => p.c).concat(d.proj.map((p) => p.c), d.proj.map((p) => p.c - p.e));
            let lo = Math.min(0, ...vals); let hi = Math.max(0, ...vals);
            if (hi === lo) hi = lo + 100;
            const pad = (hi - lo) * 0.14; hi += pad; lo -= lo < 0 ? pad : (hi - lo) * 0.03;
            const y = (v) => Top + ((hi - v) * (Hh - Top - B)) / (hi - lo);
            const f = (n) => n.toFixed(1);
            const real = [[x(1), y(d.actual[0].c)]];
            for (let i = 1; i < d.actual.length; i += 1) { real.push([x(d.actual[i].d), y(d.actual[i - 1].c)]); real.push([x(d.actual[i].d), y(d.actual[i].c)]); }
            const nowX = x(d.todayDay); const nowY = y(d.nowCents);
            const next = d.proj.length ? [[nowX, nowY]] : [];
            d.proj.forEach((p) => { next.push([x(p.d), y(p.c - p.e)]); if (p.e) next.push([x(p.d), y(p.c)]); });
            const path = (pts) => (pts.length > 1 ? `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L')}` : '');
            const zero = y(0);
            const endX = x(d.end); const endY = y(d.closingCents); const hasNext = d.proj.length > 0;
            const near = hasNext && endX - nowX < 96;
            const month = monthShort(d);
            const tx = c.plain || c.money; // dentro del dibujo va texto liso (con «Ocultar montos» el Inicio manda puntos)
            const out = [`<svg class="rs-ch" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(T('aria_chart', { month: monthName(d) }))}">`];
            // en rojo solo lo que VIENE: lo que ya pasó sale de lo que anotó y puede quedar abajo de cero por algo que no anotó
            if (next.some((p) => p[1] > zero + 0.5)) out.push(`<path class="rs-under" d="M${f(next[0][0])} ${f(zero)} L${next.map((p) => `${f(p[0])} ${f(Math.max(p[1], zero))}`).join(' L')} L${f(next[next.length - 1][0])} ${f(zero)} Z"/>`);
            out.push(`<line class="rs-zero" x1="${L}" x2="${W - R}" y1="${f(zero)}" y2="${f(zero)}"/><text class="rs-ax" x="${L - 6}" y="${f(zero + 3.5)}" text-anchor="end">$0</text>`);
            const mark = (day, at, anchor) => out.push(`<text class="rs-ax" x="${f(at)}" y="${Hh - 5}" text-anchor="${anchor}">${day} ${esc(month)}</text>`);
            mark(1, x(1), 'start'); mark(d.end, W - R, 'end');
            if (x(d.todayDay) - L > 46 && W - R - x(d.todayDay) > 46) mark(d.todayDay, x(d.todayDay), 'middle');
            if (hasNext) out.push(`<line class="rs-now" x1="${f(nowX)}" x2="${f(nowX)}" y1="${Top - 4}" y2="${Hh - B}"/>`);
            if (real.length > 1) out.push(`<path class="rs-real" d="${path(real)}"/>`);
            if (hasNext) out.push(`<path class="rs-next" d="${path(next)}"/>`);
            out.push(`<circle class="rs-dot" cx="${f(nowX)}" cy="${f(nowY)}" r="5"/>`);
            if (hasNext) {
                out.push(`<circle class="rs-dot rs-end" cx="${f(endX)}" cy="${f(endY)}" r="5"/>`);
                const anchor = near ? 'end' : nowX < 70 ? 'start' : nowX > W - 90 ? 'end' : 'middle';
                out.push(`<text class="rs-lb" x="${f(near ? nowX - 5 : nowX)}" y="${Top - 9}" text-anchor="${anchor}">${esc(T('today'))} ${tx(d.nowCents)}</text>`);
                const crest = Math.min(endY, ...next.filter((p) => p[0] > endX - 52).map((p) => p[1])); // la cifra final va arriba de lo que la línea suba junto a ella
                out.push(`<text class="rs-lb" x="${f(Math.min(W - 2, endX + 6))}" y="${f(Math.max(Top - 9, crest - 8))}" text-anchor="end">${tx(d.closingCents)}</text>`);
                const pay = d.proj.find((p) => p.e > 0);
                if (pay && x(pay.d) - nowX > 52 && endX - x(pay.d) > 70 && pay.c > 0) out.push(`<text class="rs-lb rs-sm" x="${f(x(pay.d) + 4)}" y="${f(Math.max(Top - 1, y(pay.c) - 4))}">${esc(T('payday'))}</text>`);
            } else out.push(`<text class="rs-lb" x="${f(Math.min(W - 2, nowX + 6))}" y="${f(Math.max(Top - 9, nowY - 10))}" text-anchor="end">${tx(d.nowCents)}</text>`);
            out.push('</svg>');
            const leg = hasNext ? `<span class="rs-leg"><span><i class="rs-k"></i>${esc(T('real'))}</span><span><i class="rs-k rs-k-next"></i>${esc(T('next'))}</span></span>` : '';
            return out.join('') + leg;
        }

        // ---------- la barra ----------
        const nText = (b, one, many) => (b.n ? T(b.n === 1 ? one : many, { n: b.n, d: dayNo(b.next) }) : T('none'));
        const row = (act, go, label, sub, value, cls) => {
            const inner = `<span class="rs-rl"><b>${label}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><em>${value}</em>`;
            return act && go ? `<button type="button" class="rs-row ${cls || ''}" data-act="${act}" data-value="${go}">${inner}<u aria-hidden="true">›</u></button>` : `<span class="rs-row ${cls || ''}">${inner}<u></u></span>`;
        };
        const sq = (cls, text) => `<i class="rs-sq ${cls}" aria-hidden="true"></i>${esc(text)}`;
        const stack = (parts, end) => `<span class="rs-stack" aria-hidden="true">${parts.filter((p) => p[1] > 0).map((p) => `<span class="${p[0]}" style="flex:${p[1]} 1 0"></span>`).join('')}${end ? `<i class="rs-end-mark" style="left:${end}%"></i>` : ''}</span>`;
        function bar(d, c, act, compact) {
            const sub = (text) => (compact ? '' : text);
            if (d.past) {
                const total = Math.max(0, d.startCents) + d.inCents;
                return `<span class="rs-of">${withHtml('past_from', {}, { v: c.money(total) })}</span>${stack([['rs-pay', d.outCents], ['rs-free', Math.max(0, d.closingCents)]])}`
                    + row('', '', sq('rs-pay', T('out')), '', c.money(d.outCents)) + row('', '', sq('rs-free', T('kept')), '', c.money(d.closingCents), d.closingCents < 0 ? 'rs-neg' : '');
            }
            const total = Math.max(0, d.nowCents) + d.toReceive.cents;
            const need = d.toPay.cents + d.daily.cents;
            const free = total - need;
            return `<span class="rs-of">${withHtml('from', {}, { v: c.money(total), a: c.money(d.nowCents), b: c.money(d.toReceive.cents) })}</span>`
                + stack([['rs-pay', d.toPay.cents], ['rs-daily', d.daily.cents], ['rs-free', free]], free < 0 && need > 0 ? Math.max(1, Math.round((total / need) * 100)) : 0)
                + row(act, 'proj', sq('rs-pay', T('owe')), sub(nText(d.toPay, 'pay1', 'payn')), c.money(d.toPay.cents))
                + row(act, 'cat', sq('rs-daily', T('daily')), sub(d.daily.budgetCents ? T('daily_s') : T('daily_none')), c.money(d.daily.cents))
                + (free < 0 ? row('', '', sq('rs-short', T('missing')), '', c.money(-free), 'rs-neg') : row(act, 'have', sq('rs-free', T('free')), '', c.money(free)));
        }

        const three = (d, c) => {
            const items = d.past
                ? [[T('start'), c.money(d.startCents)], [T('inc'), `+${c.money(d.inCents)}`], [T('out'), `−${c.money(d.outCents)}`]]
                : [[T('have'), c.money(d.nowCents)], [T('rec'), `+${c.money(d.toReceive.cents)}`], [T('owe'), `−${c.money(d.toPay.cents)}`]];
            return `<span class="rs-three">${items.map(([k, v]) => `<span><small>${esc(k)}</small><b>${v}</b></span>`).join('')}</span>`;
        };

        // lo que hace que la cifra no sea exacta: pagos o cobros sin marcar y lo que todavía no ha anotado
        const lacking = (d) => ['income', 'fixed', 'budget'].filter((k) => !d.setup[k]);
        function notes(d, act) {
            if (d.past) return '';
            const u = d.unmarked; const out = [];
            const say = (n, one, many) => T(n === 1 ? one : many, { n });
            const unm = [u.outN ? say(u.outN, 'unm_out1', 'unm_out') : '', u.inN ? say(u.inN, 'unm_in1', 'unm_in') : ''].filter(Boolean).join(' ');
            const more = (go, key) => (act ? `<button type="button" class="rs-link" data-act="${act}" data-value="${go}">${esc(T(key))} ›</button>` : '');
            if (unm) out.push(`<span class="rs-tip"><span>${esc(unm)}</span>${more('proj', 'review')}</span>`);
            const lack = lacking(d);
            if (lack.length) out.push(`<span class="rs-tip"><span>${esc(T('lack', { list: lack.map((k) => T(`lack_${k}`)).join(', ') }))}</span>${more(lack[0] === 'budget' ? 'bud' : lack[0] === 'fixed' ? 'fixed' : 'partidas', 'complete')}</span>`);
            return out.join('');
        }

        // la primera vez: sin «Con cuánto empiezo» no se puede decir cuánto tiene
        function checklist(d, act) {
            const items = [['start', 'start'], ['income', 'partidas'], ['fixed', 'fixed'], ['budget', 'bud']];
            return `<span class="rs-first">${esc(T('first_h'))}</span>`
                + items.map(([k, go]) => row(act, go, esc(T(`s_${k}`)), act ? T(`s_${k}_s`) : '', `<span class="rs-tag${d.setup[k] ? ' rs-tag-ok' : ''}">${esc(T(d.setup[k] ? 'done' : 'todo'))}</span>`)).join('')
                + (act ? `<button type="button" class="mi-btn fin-mid" data-act="${act}" data-value="start">${esc(T('complete'))}</button><span class="rs-note">${esc(T('once'))}</span>` : `<span class="rs-note">${esc(T('tap'))}</span>`);
        }

        // la barrita del gasto de todos los días: cuánto va contra cuánto del mes ha pasado
        function pace(d, c) {
            if (d.past || !d.daily.totalCents) return '';
            const p = Math.round((d.daily.spentCents / d.daily.totalCents) * 100); const m = Math.round((d.todayDay / d.days) * 100);
            const fast = p > m;
            return `<section class="mi-card rs-card"><h3>${esc(T('pace'))}</h3><span class="rs-mtr${fast ? ' rs-fast' : ''}" aria-hidden="true"><i style="width:${Math.min(100, p)}%"></i><b style="left:${Math.min(100, m)}%"></b></span>`
                + `<span class="rs-mlb"><span><strong>${c.money(d.daily.spentCents)}</strong> ${withHtml('pace_of', {}, { v: c.money(d.daily.totalCents) })}</span><span>│ ${esc(T('mark'))}</span></span>`
                + `<span class="rs-note">${esc(T(fast ? 'pace_fast' : 'pace_ok', { p, m }))}</span>${d.perDayCents ? `<span class="rs-per">${withHtml('perday', {}, { v: c.money(d.perDayCents) })}</span>` : ''}</section>`;
        }

        // ---------- Análisis ----------
        function analysis(d, c, { actKind, actGo, mine } = {}) {
            const tag = mine ? `<span class="rs-mine">${esc(mine)}</span>` : '';
            if (!d.setup.start) return `<section class="mi-card rs-card">${tag}${checklist(d, actGo)}</section>`;
            const line = kind() === 'l';
            const first = `<section class="mi-card rs-card">${tag}${head(d, actKind)}${headline(d, c)}${line ? chart(d, c) : bar(d, c, actGo)}${notes(d, actGo)}</section>`;
            let detail = '';
            if (line) {
                const rows = d.past
                    ? row('', '', esc(T('start')), '', c.money(d.startCents)) + row('', '', esc(T('inc')), '', `+${c.money(d.inCents)}`) + row('', '', esc(T('out')), '', `−${c.money(d.outCents)}`) + row('', '', esc(T('kept')), '', c.money(d.closingCents), 'rs-sum')
                    : row(actGo, 'have', esc(T('have')), T('have_s'), c.money(d.nowCents))
                        + row(actGo, 'proj', esc(T('rec')), nText(d.toReceive, 'in1', 'inn'), `+${c.money(d.toReceive.cents)}`)
                        + row(actGo, 'proj', esc(T('owe')), nText(d.toPay, 'pay1', 'payn'), `−${c.money(d.toPay.cents)}`)
                        + row(actGo, 'cat', esc(T('daily')), d.daily.budgetCents ? T('daily_s') : T('daily_none'), `−${c.money(d.daily.cents)}`)
                        + row('', '', esc(T('left', { d: d.end })), '', c.money(d.closingCents), `rs-sum${d.closingCents < 0 ? ' rs-neg' : ''}`);
                detail = `<section class="mi-card rs-card"><h3>${esc(T('where'))}</h3>${rows}</section>`;
            }
            return first + detail + pace(d, c);
        }

        // ---------- Inicio: `top` va fuera del botón de la tarjeta (lleva sus propios botones); `body` va dentro y no lleva ninguno ----------
        function home(d, c, actKind) {
            if (!d.setup.start) return { top: '', body: `<span class="rs-home">${checklist(d, '')}</span>` };
            const line = kind() === 'l';
            return { top: head(d, actKind), body: `<span class="rs-home">${headline(d, c)}${line ? chart(d, c, true) + three(d, c) : bar(d, c, '', true)}${notes(d, '')}</span>` };
        }

        return { analysis, home, kind, setKind };
    }
    window.MiRes = make;
})();
