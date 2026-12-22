// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · INVERSIONES (Invertir) · GRÁFICOS DE INICIO (Daniel, 2026-12-22: «entrar y ver rápido cómo está y ya indagar cuando se requiere»). App 2 (Umbral) solamente.
// Este archivo NO hace nada al cargarse: solo define window.MiOppCharts (y module.exports para las pruebas de Node). mi-opp.js lo arma con lo que necesita (textos, API, pintado) y lo muestra arriba de la lista de ofertas.
//   · MUESTRA SOLO LO QUE LA PERSONA CAPTURÓ: sus «Me interesa» (monto y estado). NO calcula rendimientos ni vencimientos (la app no es asesora, el dinero no pasa por ella y esos datos no existen aquí), NO da consejos y NO
//     dice qué le conviene. Lo único que tiene fecha es el plazo para retirar un interés sin costo (5 días): eso sí se avisa.
//   · Las piezas de dibujo son las compartidas (mi-svc-charts.js). Regla de oro: nada se entiende solo por color: cada barra lleva su cifra y su palabra; SIN participaciones no se grafican ceros (se invita a enviar el primer interés).
//   · Los datos vienen de UNA lectura: GET /api/public/mi/opp/overview?period=…&tz=… (endOpportunitiesChartsRoutes.js). El total y los estados son de HOY y de todo lo capturado; el periodo (este mes · 3 meses · año) solo mueve
//     «Movimientos del periodo».
//   · «Indagar»: tocar una cifra deja la lista de ofertas ya filtrada por ese estado (callback goStatus de mi-opp.js); tocar una oferta la abre (openOffer).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const STATUSES = ['interest', 'invited', 'invested'];   // lo que cuenta como participación activa, en el orden del camino
const TOP_OFFERS = 5;
const STATUS_COLOR = { interest: { bar: 'bl', stack: 'b', kind: 'b', icon: 'send' }, invited: { bar: 'gg', stack: 'g', kind: 'g', icon: 'mail' }, invested: { bar: 'vv', stack: 'v', kind: 'v', icon: 'check' } };
const RISKS = ['low', 'medium', 'high'];

const TXT = {
    es: {
        ioc_how: 'Cómo van tus participaciones', ioc_total: 'Total capturado', ioc_part_one: '{n} participación', ioc_part_many: '{n} participaciones', ioc_off_one: '{n} oferta', ioc_off_many: '{n} ofertas',
        ioc_none_active: 'Por ahora no tienes participaciones activas.', ioc_wd_one: '{n} interés retirado no cuenta en el total.', ioc_wd_many: '{n} intereses retirados no cuentan en el total.',
        ioc_s_interest: 'Interés enviado', ioc_s_invited: 'Invitado a conversar', ioc_s_invested: 'Inversión registrada', ioc_s_declined: 'No disponible', ioc_tap_tiles: 'Toca una cifra para ver esas ofertas',
        ioc_empty_title: 'Aquí verás cómo van tus participaciones.', ioc_empty_body: 'Cuando envíes tu primer «Me interesa» verás cuánto has capturado, en qué ofertas está y hasta cuándo puedes retirarlo sin costo.',
        ioc_dates_title: 'Fechas a la vista', ioc_dates_sub: 'Puedes retirar un interés sin costo durante {n} días desde que lo enviaste.', ioc_until: 'Retíralo sin costo hasta el {d}', ioc_left_0: 'Hoy es el último día', ioc_left_1: 'Queda 1 día', ioc_left_n: 'Quedan {n} días',
        ioc_offers_title: 'En qué ofertas está', ioc_offers_sub: 'Lo que capturaste, por oferta', ioc_pct_total: '{p} % del total', ioc_more_one: 'Y {n} oferta más', ioc_more_many: 'Y {n} ofertas más', ioc_tap_offer: 'Toca una oferta para abrirla',
        ioc_risk_title: 'Por riesgo de la oferta', ioc_r_low: 'Riesgo bajo', ioc_r_medium: 'Riesgo medio', ioc_r_high: 'Riesgo alto', ioc_risk_note: 'El riesgo lo marca cada oferta. Puedes perder parte o todo tu dinero.',
        ioc_mv_title: 'Movimientos del periodo', ioc_mv_note: 'Cuenta lo que enviaste o cambió dentro de estas fechas.', ioc_mv_sent: 'Intereses enviados', ioc_mv_invested: 'Inversiones registradas', ioc_mv_withdrawn: 'Intereses retirados', ioc_mv_none: 'No hubo movimientos en este periodo. Prueba con otro.',
        ioc_th_offer: 'Oferta', ioc_th_n: 'Participaciones', ioc_th_amount: 'Monto', ioc_th_pct: '%', ioc_th_state: 'Estado', ioc_th_risk: 'Riesgo', ioc_th_what: 'Qué', ioc_n_one: '{n} vez', ioc_n_many: '{n} veces',
        ioc_legal: 'Este panel solo muestra lo que tú enviaste (montos y estados). No calcula rendimientos ni es asesoría de inversión: el dinero no pasa por esta app.',
        ioc_filter_on: 'Mostrando: {s}', ioc_filter_clear: 'Ver todas', ioc_filter_none: 'No hay ofertas con ese estado.',
        // Modo ayuda (mi-help.js los enlaza por su data-act: BY_ACT['opp-ic-…'] = 'opp_ic_…')
        m_opp_ic_go: 'Deja abajo solo las ofertas donde tu interés está en ese estado.', m_opp_ic_go_e: 'Tocas «Invitado a conversar» y ves cuáles ofertas te invitaron.',
        m_opp_ic_period: 'Cambia el periodo de «Movimientos»: este mes, 3 meses o el año.', m_opp_ic_period_e: 'Quieres ver cuántos intereses enviaste en el año.',
        m_opp_ic_table: 'Muestra u oculta las mismas cifras del gráfico en una tabla.', m_opp_ic_table_e: 'Para leer cada monto con calma.',
        m_opp_ic_offer: 'Abre esa oferta.', m_opp_ic_offer_e: 'Ver los detalles de una oferta donde ya mostraste interés.',
        m_opp_ic_clear: 'Quita el filtro y vuelve a mostrar todas las ofertas.', m_opp_ic_clear_e: 'Ya viste las invitadas y quieres ver todas.',
    },
    en: {
        ioc_how: 'How your participations are doing', ioc_total: 'Total entered', ioc_part_one: '{n} participation', ioc_part_many: '{n} participations', ioc_off_one: '{n} offer', ioc_off_many: '{n} offers',
        ioc_none_active: 'You have no active participations right now.', ioc_wd_one: '{n} withdrawn interest is not counted in the total.', ioc_wd_many: '{n} withdrawn interests are not counted in the total.',
        ioc_s_interest: 'Interest sent', ioc_s_invited: 'Invited to talk', ioc_s_invested: 'Investment recorded', ioc_s_declined: 'Not available', ioc_tap_tiles: 'Tap a figure to see those offers',
        ioc_empty_title: 'Here you will see how your participations are doing.', ioc_empty_body: 'When you send your first “I’m interested” you will see how much you entered, in which offers it is and until when you can withdraw it at no cost.',
        ioc_dates_title: 'Dates to keep in mind', ioc_dates_sub: 'You can withdraw an interest at no cost for {n} days after you send it.', ioc_until: 'Withdraw it at no cost until {d}', ioc_left_0: 'Today is the last day', ioc_left_1: '1 day left', ioc_left_n: '{n} days left',
        ioc_offers_title: 'Which offers it is in', ioc_offers_sub: 'What you entered, by offer', ioc_pct_total: '{p} % of the total', ioc_more_one: 'And {n} more offer', ioc_more_many: 'And {n} more offers', ioc_tap_offer: 'Tap an offer to open it',
        ioc_risk_title: 'By risk of the offer', ioc_r_low: 'Low risk', ioc_r_medium: 'Medium risk', ioc_r_high: 'High risk', ioc_risk_note: 'Each offer sets its own risk. You can lose part or all of your money.',
        ioc_mv_title: 'Movements of the period', ioc_mv_note: 'Counts what you sent or what changed within these dates.', ioc_mv_sent: 'Interests sent', ioc_mv_invested: 'Investments recorded', ioc_mv_withdrawn: 'Interests withdrawn', ioc_mv_none: 'There were no movements in this period. Try another one.',
        ioc_th_offer: 'Offer', ioc_th_n: 'Participations', ioc_th_amount: 'Amount', ioc_th_pct: '%', ioc_th_state: 'Status', ioc_th_risk: 'Risk', ioc_th_what: 'What', ioc_n_one: '{n} time', ioc_n_many: '{n} times',
        ioc_legal: 'This panel only shows what you sent (amounts and statuses). It does not calculate returns and it is not investment advice: the money does not go through this app.',
        ioc_filter_on: 'Showing: {s}', ioc_filter_clear: 'See all', ioc_filter_none: 'There are no offers with that status.',
        // Help mode (mi-help.js links them by data-act: BY_ACT['opp-ic-…'] = 'opp_ic_…')
        m_opp_ic_go: 'Leaves below only the offers where your interest has that status.', m_opp_ic_go_e: 'You tap “Invited to talk” and see which offers invited you.',
        m_opp_ic_period: 'Changes the period of “Movements”: this month, 3 months or the year.', m_opp_ic_period_e: 'You want to see how many interests you sent this year.',
        m_opp_ic_table: 'Shows or hides the same figures of the chart as a table.', m_opp_ic_table_e: 'To read each amount calmly.',
        m_opp_ic_offer: 'Opens that offer.', m_opp_ic_offer_e: 'See the details of an offer where you already showed interest.',
        m_opp_ic_clear: 'Removes the filter and shows all the offers again.', m_opp_ic_clear_e: 'You saw the invited ones and want to see them all.',
    },
};

// ---------------------------------------------------------------- piezas puras (se prueban solas)
// Las filas de «En qué ofertas está»: las TOP_OFFERS mayores; los porcentajes se reparten UNA vez entre todas (suman 100) para que lo que se ve y la tabla digan lo mismo
function offerRows(list, pure) {
    const all = (list || []).map((o) => ({ ...o }));
    const pcts = pure.splitPercents(all.map((o) => o.pesos));
    all.forEach((o, i) => { o.pct = pcts[i]; });
    return { shown: all.slice(0, TOP_OFFERS), all, more: Math.max(0, all.length - TOP_OFFERS) };
}
// El texto de «cuánto queda» para retirar sin costo
const leftKey = (days) => (days <= 0 ? 'ioc_left_0' : days === 1 ? 'ioc_left_1' : 'ioc_left_n');

// ---------------------------------------------------------------- el módulo que usa mi-opp.js
// C = { money(pesos), withdrawDays(), goStatus(status), openOffer(id), tz() }
function MiOppCharts(H, C) {
    const K = (typeof window !== 'undefined' && window.MiSvcCharts) || require('./mi-svc-charts.js');
    const { T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const ST = { period: 'month', data: null, error: false, periodErr: false, busy: false, seq: 0, open: {} };
    const k = K.kit(H, 'opp-ic', ST); const P = K.pure;
    const sTxt = (s) => T(`ioc_s_${s}`);

    // ---- bloque 1: cómo van (total + estados tocables)
    function hero(d) {
        if (d.empty) return k.empty(T('ioc_how'), { title: T('ioc_empty_title'), body: T('ioc_empty_body') });
        const s = d.states; const a = d.active;
        const wd = s.withdrawn.n ? k.note(T(s.withdrawn.n === 1 ? 'ioc_wd_one' : 'ioc_wd_many', { n: s.withdrawn.n }), 'ban') : '';
        if (!a.n && !s.declined.n) return k.card(T('ioc_how'), `<p class="sc-em">${esc(T('ioc_none_active'))}</p>${wd}`, 'sc-hero');
        const parts = STATUSES.filter((x) => s[x].n > 0).map((x) => [STATUS_COLOR[x].stack, s[x].pesos]);
        const top = a.n ? `<div class="sc-rt"><small>${esc(T('ioc_total'))}</small><div class="sc-big">${esc(C.money(a.pesos))}</div><span class="sc-mu">${esc(T(a.n === 1 ? 'ioc_part_one' : 'ioc_part_many', { n: a.n }))} · ${esc(T(a.offers === 1 ? 'ioc_off_one' : 'ioc_off_many', { n: a.offers }))}</span></div>` : `<p class="sc-em">${esc(T('ioc_none_active'))}</p>`;
        const stack = a.n ? `${k.stack(parts, 100)}${k.legend(STATUSES.filter((x) => s[x].n > 0).map((x) => [STATUS_COLOR[x].bar, sTxt(x)]))}` : '';
        const tiles = [...STATUSES.map((x) => ({ kind: STATUS_COLOR[x].kind, icon: STATUS_COLOR[x].icon, label: sTxt(x), n: s[x].n, amount: s[x].n ? k.cp(s[x].pesos) : '', value: x })), ...(s.declined.n ? [{ kind: 'n', icon: 'ban', label: sTxt('declined'), n: s.declined.n, amount: k.cp(s.declined.pesos), value: 'declined' }] : [])]
            .filter((t) => t.n > 0).map((t) => k.tile(t)).join('');
        return k.card(T('ioc_how'), `${top}${stack}<div class="sc-fi">${tiles}</div>${k.hint(T('ioc_tap_tiles'))}${wd}`, 'sc-hero');
    }

    // ---- bloque 2: fechas a la vista (el plazo para retirar sin costo)
    function dates(d) {
        if (!d.withdrawable.length) return '';
        const rows = d.withdrawable.map((w) => {
            const day = w.untilDay ? P.dayLabel(w.untilDay, H.locale()) : ''; const [dd, mm] = day.split(' ');
            const left = T(leftKey(w.daysLeft), { n: w.daysLeft });
            return `<li><button type="button" class="sc-dr" data-act="opp-ic-offer" data-id="${esc(w.offerId)}" aria-label="${esc(`${w.name}: ${T('ioc_until', { d: day })} · ${left}`)}"><span class="sc-dd"><b>${esc(dd || '')}</b><small>${esc(mm || '')}</small></span><span class="sc-dt"><b>${esc(w.name)}</b><small>${esc(T('ioc_until', { d: day }))} · ${esc(left)}</small></span><span class="sc-dv">${esc(k.cp(w.pesos))}</span></button></li>`;
        }).join('');
        return k.card(T('ioc_dates_title'), `<p class="sc-sub">${esc(T('ioc_dates_sub', { n: C.withdrawDays() }))}</p><ul class="sc-dl">${rows}</ul>${k.hint(T('ioc_tap_offer'))}`);
    }

    // ---- bloque 3: en qué ofertas está
    function byOffer(d) {
        if (!d.byOffer.length) return '';
        const { shown, all, more } = offerRows(d.byOffer, P); const max = shown[0].pesos;
        const rows = shown.map((o) => k.row({
            label: esc(o.name), value: k.cp(o.pesos), width: P.barWidth(o.pesos, max, 4), cls: STATUS_COLOR[o.status].bar,
            sub: `${esc(sTxt(o.status))} · ${esc(T('ioc_pct_total', { p: P.pctLabel(o.pct, o.pesos) }))}${o.issuerName ? ` · ${esc(o.issuerName)}` : ''}`,
            attrs: ` data-act="opp-ic-offer" data-id="${esc(o.offerId)}"`, aria: `${o.name}: ${k.cp(o.pesos)} · ${sTxt(o.status)}`,
        })).join('');
        const table = k.table('offers', [T('ioc_th_offer'), T('ioc_th_state'), T('ioc_th_amount'), T('ioc_th_pct')], all.map((o) => [esc(o.name), esc(sTxt(o.status)), esc(C.money(o.pesos)), `${esc(P.pctLabel(o.pct, o.pesos))} %`]));
        return k.card(T('ioc_offers_title'), `<p class="sc-sub">${esc(T('ioc_offers_sub'))}</p>${rows}${more > 0 ? `<p class="sc-mu">${esc(T(more === 1 ? 'ioc_more_one' : 'ioc_more_many', { n: more }))}</p>` : ''}${k.hint(T('ioc_tap_offer'))}${table}`);
    }

    // ---- bloque 4: por riesgo de la oferta (palabra siempre; el color no dice nada solo)
    function byRisk(d) {
        const list = RISKS.filter((r) => d.byRisk[r].n > 0); if (!list.length) return '';
        const max = Math.max(...list.map((r) => d.byRisk[r].pesos)); const pcts = P.splitPercents(RISKS.map((r) => d.byRisk[r].pesos));
        const rows = list.map((r) => k.row({ label: esc(T(`ioc_r_${r}`)), value: k.cp(d.byRisk[r].pesos), width: P.barWidth(d.byRisk[r].pesos, max, 4), cls: 'nt2', sub: `${esc(T(d.byRisk[r].n === 1 ? 'ioc_part_one' : 'ioc_part_many', { n: d.byRisk[r].n }))} · ${esc(T('ioc_pct_total', { p: P.pctLabel(pcts[RISKS.indexOf(r)], d.byRisk[r].pesos) }))}` })).join('');
        const table = k.table('risk', [T('ioc_th_risk'), T('ioc_th_n'), T('ioc_th_amount'), T('ioc_th_pct')], list.map((r) => [esc(T(`ioc_r_${r}`)), d.byRisk[r].n, esc(C.money(d.byRisk[r].pesos)), `${esc(P.pctLabel(pcts[RISKS.indexOf(r)], d.byRisk[r].pesos))} %`]));
        return k.card(T('ioc_risk_title'), `${rows}${k.note(T('ioc_risk_note'), 'warn')}${table}`);
    }

    // ---- bloque 5: movimientos del periodo (con su selector)
    function moves(d) {
        const header = k.periodHeader(T('ioc_mv_title'), ST.period, T('ioc_mv_note'), ST.periodErr);
        const items = [['sent', 'bl', 'ioc_mv_sent'], ['invested', 'vv', 'ioc_mv_invested'], ['withdrawn', 'sf', 'ioc_mv_withdrawn']].map(([key, cls, label]) => ({ key, cls, label: T(label), n: d.moves[key].n, pesos: d.moves[key].pesos }));
        const any = items.some((x) => x.n > 0); const max = Math.max(...items.map((x) => x.n), 0);
        const rows = any ? items.map((x) => k.row({ label: esc(x.label), value: x.n ? String(x.n) : '—', width: P.barWidth(x.n, max, 6), cls: x.cls, sub: x.n ? esc(k.cp(x.pesos)) : esc(T('svch_none')), zero: !x.n })).join('') : `<p class="sc-em">${esc(T('ioc_mv_none'))}</p>`;
        const table = any ? k.table('moves', [T('ioc_th_what'), T('ioc_th_n'), T('ioc_th_amount')], items.map((x) => [esc(x.label), x.n, esc(C.money(x.pesos))])) : '';
        return `${header}${k.card('', `${k.periodLine(ST.period, d.range)}${rows}${table}`)}`;
    }

    // ---- el panel completo (arriba de la lista de ofertas). '' = nada que dibujar (sin lectura) → la pantalla queda como siempre
    function view() {
        if (ST.error && !ST.data) return '';
        if (!ST.data) return k.loading(T('ioc_how'));
        const d = ST.data;
        const body = d.empty ? hero(d) : `${hero(d)}${dates(d)}${byOffer(d)}${byRisk(d)}${moves(d)}`;
        return `<div class="sc-panel" id="mi-opp-panel">${body}${d.empty ? '' : `<p class="sc-note">${k.ic('shield', 'sc-ni')}${esc(T('ioc_legal'))}</p>`}</div>`;
    }

    // ---- datos
    async function load() {
        const seq = ++ST.seq;
        try {
            const out = await H.api('GET', `/opp/overview?period=${encodeURIComponent(ST.period)}&tz=${encodeURIComponent(C.tz())}`);
            if (seq !== ST.seq) return;
            if (out && out.states && out.moves) { ST.data = out; ST.error = false; } else ST.error = true;
        } catch (e) { if (seq !== ST.seq) return; ST.error = true; }
    }
    function reset() { ST.data = null; ST.error = false; ST.periodErr = false; ST.busy = false; ST.seq += 1; ST.period = 'month'; ST.open = {}; }

    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'opp-ic-period':
                if (!K.PERIODS.includes(v) || v === ST.period) break;
                ST.period = v; ST.busy = true; H.render();
                await load(); ST.busy = false;
                // si no cargó: se queda el periodo que SÍ se ve (no un botón marcado con cifras de otro periodo) y se avisa
                ST.periodErr = !!(ST.error && ST.data && ST.data.period !== ST.period); if (ST.periodErr) ST.period = ST.data.period;
                H.render(); break;
            case 'opp-ic-table': if (['offers', 'risk', 'moves'].includes(v)) { ST.open[v] = !ST.open[v]; H.render(); } break;
            case 'opp-ic-go': if ([...STATUSES, 'declined'].includes(v)) C.goStatus(v); break;
            case 'opp-ic-offer': C.openOffer(el.dataset.id || ''); break;
            default: break;
        }
    }
    return { view, load, reset, click, state: () => ST };
}

const api = { TXT, STATUSES, TOP_OFFERS, RISKS, pure: { offerRows, leftKey }, MiOppCharts };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.MiOppCharts = MiOppCharts;
})();
