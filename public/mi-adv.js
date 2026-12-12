// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 2: ADELANTO DE QUINCENA (Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiAdv, y mi-app.js lo arma con lo que
// necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endAdvanceRoutes.js (/api/public/mi/adv/*).
//   · Es una sección DENTRO de la pestaña «Oportunidades» (junto a «Invertir»), y solo sale si el servidor dice opportunities.advance.visible en /me: los DOS interruptores de SGN abiertos y una empresa que dio de alta
//     a la persona como trabajadora. Apagado: ni se pinta (sin parpadeo).
//   · Es un adelanto entre el trabajador y SU PROPIA empresa: la app nunca presta ni mueve dinero. Si la empresa no confirmó la quincena no se puede pedir. Si la confirmó se ve el neto, el tope, el costo, el mínimo,
//     el monto en múltiplos de $50 y el COSTO TOTAL antes de aceptar; se pide marcar la autorización por escrito del descuento y escribir el PIN real. El servidor vuelve a revisar todo (tope, múltiplos, uno a la vez).
//   · Estados que ve la persona: Pedido · Aprobado por tu empresa · Descuento aplicado · Rechazado · Cancelado. Puede cancelar mientras siga «Pedido». «Mi quincena no es esa» avisa a la empresa.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse; nada de HTML en línea con datos sin escapar. El PIN solo vive en el campo mientras se escribe y se borra al enviarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TXT = {
    es: {
        a_tab: 'Adelanto de quincena', a_info: 'Es un adelanto entre tú y tu empresa. Esta app no te presta dinero ni lo mueve: tu empresa te lo da y lo descuenta de tu quincena.',
        a_none: 'Tu empresa aún no confirma tu quincena. Pídele a Recursos Humanos que la confirme.', a_disputed: 'Avisaste que esta quincena no es la tuya. Tu empresa lo revisará; mientras tanto no puedes pedir un adelanto con ella.',
        a_confirmed: 'Quincena confirmada por tu empresa', a_net: 'Quincena confirmada (neto)', a_paydate: 'Se paga el', a_cap: 'Puedes adelantar hasta ({n}%)', a_cost: 'Costo del adelanto', a_cost_val: '{n}% del adelanto, un solo pago', a_min: 'Mínimo', a_step: 'En múltiplos de',
        a_ask: '¿Cuánto necesitas? (en pesos)', a_hint: 'De {min} a {max}, en múltiplos de {step}.', a_q_adv: 'Adelanto', a_q_cost: 'Costo', a_q_total: 'Total que se descuenta de tu quincena del {date}', a_q_none: 'Escribe un monto para ver el costo total.',
        a_auth: 'Autorizo que mi empresa descuente el adelanto y su costo de mi quincena del {date}. Sin tu autorización por escrito no se puede descontar. [POR CONFIRMAR con abogado]',
        a_pin: 'Tu PIN', a_pin_hint: 'Para confirmar que eres tú.', a_send: 'Pedir mi adelanto', a_busy: 'Enviando…', a_sent: 'Pediste tu adelanto. Tu empresa lo revisará.',
        a_below_min: 'Con tu quincena, lo máximo que puedes adelantar ({cap}) queda por debajo del mínimo ({min}).', a_live_note: 'Ya tienes un adelanto en curso. Solo puedes tener uno a la vez.',
        a_wrong: 'Mi quincena no es esa', a_wrong_title: 'Avisar que tu quincena no es esa', a_wrong_text: 'Tu empresa verá tu aviso y lo revisará. Mientras tanto no podrás pedir un adelanto con esa quincena.',
        a_wrong_note: 'Si quieres, cuéntale qué está mal (opcional)', a_wrong_send: 'Avisar a mi empresa', a_wrong_done: 'Listo, avisamos a tu empresa.', a_close: 'Cerrar',
        a_mine: 'Mi adelanto en curso', a_when: 'Pedido el {when}', a_n_requested: 'Esperando que tu empresa lo apruebe. Puedes cancelarlo mientras siga así.',
        a_n_approved: 'Tu empresa lo aprobó y descontará {total} de tu quincena del {date}.', a_n_deducted: 'Tu empresa marcó el descuento como aplicado en tu quincena del {date}.', a_n_rejected: 'Tu empresa no lo aprobó.',
        a_reason: 'Motivo: {text}', a_n_cancelled: 'Cancelaste este adelanto.', a_st_requested: 'Pedido', a_st_approved: 'Aprobado por tu empresa', a_st_deducted: 'Descuento aplicado', a_st_rejected: 'Rechazado', a_st_cancelled: 'Cancelado',
        a_cancel: 'Cancelar mi pedido', a_cancel_ask: '¿Cancelar tu pedido de {amount}?', a_cancel_yes: 'Sí, cancelar', a_cancel_no: 'No', a_cancelled: 'Pedido cancelado.', a_history: 'Mis adelantos anteriores', a_empty: 'Tu empresa todavía no te dio de alta para pedir adelantos.',
        a_legal: 'Es un adelanto de tu quincena entre tú y tu empresa: esta app no presta ni mueve dinero. El descuento de nómina tiene reglas laborales y solo se puede hacer con tu autorización por escrito [POR CONFIRMAR con abogado].',
        a_amount_word: 'Adelanto', a_total_word: 'Total',
        a_e_ADV_OFF: 'El adelanto de quincena no está disponible por ahora.', a_e_ACK: 'Marca la casilla de autorización.', a_e_PIN: 'Escribe tu PIN (4 a 6 números).', a_e_BAD_PIN: 'PIN incorrecto.', a_e_BAD_PIN_LEFT: 'PIN incorrecto. Te quedan {n} intentos.',
        a_e_AMOUNT: 'Escribe un monto en pesos enteros, mayor a cero.', a_e_AMOUNT_STEP: 'El monto va en múltiplos de {n}.', a_e_AMOUNT_MIN: 'El mínimo es {n}.', a_e_AMOUNT_CAP: 'Lo máximo que puedes adelantar con tu quincena es {n}.',
        a_e_CAP_BELOW_MIN: 'Con tu quincena, lo máximo que puedes adelantar queda por debajo del mínimo.', a_e_ALREADY_LIVE: 'Ya tienes un adelanto en curso.', a_e_PERIOD_USED: 'Esa quincena ya tiene un adelanto.',
        a_e_PERIOD_PAST: 'Esa quincena ya pasó.', a_e_DISPUTED: 'Avisaste que esa quincena no es la tuya: tu empresa tiene que revisarla.', a_e_NOT_FOUND: 'Eso ya no existe. Se actualizó la pantalla.',
        a_e_STATE: 'Ese adelanto ya cambió. Se actualizó la pantalla.', a_e_IN_USE: 'Esa quincena ya tiene un adelanto.', a_e_NOTE: 'El aviso es muy largo (hasta 140 letras).',
    },
    en: {
        a_tab: 'Payroll advance', a_info: 'This is an advance between you and your employer. This app does not lend or move money: your employer gives it to you and deducts it from your pay.',
        a_none: 'Your employer has not confirmed your pay yet. Ask Human Resources to confirm it.', a_disputed: 'You said this pay period is not yours. Your employer will review it; meanwhile you cannot request an advance with it.',
        a_confirmed: 'Pay confirmed by your employer', a_net: 'Confirmed pay (net)', a_paydate: 'Paid on', a_cap: 'You can advance up to ({n}%)', a_cost: 'Cost of the advance', a_cost_val: '{n}% of the advance, one payment', a_min: 'Minimum', a_step: 'In multiples of',
        a_ask: 'How much do you need? (in pesos)', a_hint: 'From {min} to {max}, in multiples of {step}.', a_q_adv: 'Advance', a_q_cost: 'Cost', a_q_total: 'Total deducted from your pay of {date}', a_q_none: 'Enter an amount to see the total cost.',
        a_auth: 'I authorize my employer to deduct the advance and its cost from my pay of {date}. Without your written authorization it cannot be deducted. [POR CONFIRMAR con abogado]',
        a_pin: 'Your PIN', a_pin_hint: 'To confirm it is you.', a_send: 'Request my advance', a_busy: 'Sending…', a_sent: 'You requested your advance. Your employer will review it.',
        a_below_min: 'With your pay, the most you can advance ({cap}) is below the minimum ({min}).', a_live_note: 'You already have an advance in progress. You can only have one at a time.',
        a_wrong: 'My pay is not that', a_wrong_title: 'Say your pay is not that', a_wrong_text: 'Your employer will see your notice and review it. Meanwhile you will not be able to request an advance with that pay.',
        a_wrong_note: 'If you want, tell them what is wrong (optional)', a_wrong_send: 'Tell my employer', a_wrong_done: 'Done, we told your employer.', a_close: 'Close',
        a_mine: 'My advance in progress', a_when: 'Requested on {when}', a_n_requested: 'Waiting for your employer to approve it. You can cancel it while it stays like this.',
        a_n_approved: 'Your employer approved it and will deduct {total} from your pay of {date}.', a_n_deducted: 'Your employer marked the deduction as applied to your pay of {date}.', a_n_rejected: 'Your employer did not approve it.',
        a_reason: 'Reason: {text}', a_n_cancelled: 'You cancelled this advance.', a_st_requested: 'Requested', a_st_approved: 'Approved by your employer', a_st_deducted: 'Deduction applied', a_st_rejected: 'Rejected', a_st_cancelled: 'Cancelled',
        a_cancel: 'Cancel my request', a_cancel_ask: 'Cancel your request for {amount}?', a_cancel_yes: 'Yes, cancel', a_cancel_no: 'No', a_cancelled: 'Request cancelled.', a_history: 'My previous advances', a_empty: 'Your employer has not signed you up to request advances yet.',
        a_legal: 'This is an advance of your pay between you and your employer: this app does not lend or move money. Payroll deductions have labor rules and can only be made with your written authorization [POR CONFIRMAR con abogado].',
        a_amount_word: 'Advance', a_total_word: 'Total',
        a_e_ADV_OFF: 'Payroll advance is not available right now.', a_e_ACK: 'Check the authorization box.', a_e_PIN: 'Enter your PIN (4 to 6 digits).', a_e_BAD_PIN: 'Wrong PIN.', a_e_BAD_PIN_LEFT: 'Wrong PIN. {n} attempts left.',
        a_e_AMOUNT: 'Enter an amount in whole pesos, greater than zero.', a_e_AMOUNT_STEP: 'The amount goes in multiples of {n}.', a_e_AMOUNT_MIN: 'The minimum is {n}.', a_e_AMOUNT_CAP: 'The most you can advance with your pay is {n}.',
        a_e_CAP_BELOW_MIN: 'With your pay, the most you can advance is below the minimum.', a_e_ALREADY_LIVE: 'You already have an advance in progress.', a_e_PERIOD_USED: 'That pay already has an advance.',
        a_e_PERIOD_PAST: 'That pay period has already passed.', a_e_DISPUTED: 'You said that pay is not yours: your employer has to review it.', a_e_NOT_FOUND: 'That no longer exists. The screen was updated.',
        a_e_STATE: 'That advance already changed. The screen was updated.', a_e_IN_USE: 'That pay already has an advance.', a_e_NOTE: 'The notice is too long (up to 140 letters).',
    },
};
const ICON_WALLET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M16.5 14.5h.01"/></svg>';
const STEP_FALLBACK = 50;

window.MiAdv = function MiAdv(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const freshForm = () => ({ confirmationId: 0, amount: '', ack: false, pin: '', error: '', busy: false });
    const A = { on: false, data: null, error: '', seq: 0, form: freshForm(), wrongNote: '' };
    const adv = () => (S.me && S.me.opportunities && S.me.opportunities.advance) || null;
    const visible = () => !!(adv() && adv().visible);
    const active = () => A.on && visible();
    const money = (n) => `$${Number(n).toLocaleString(H.locale())}`;
    const payText = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const whenText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { dateStyle: 'medium', timeStyle: 'short' }); };

    // Si el servidor dice que el servicio ya no está (alguno de los dos interruptores se cerró), se vuelve a leer /me para que la sección desaparezca sin mostrar nada más
    function bad(e, quiet) {
        if (e && e.code === 'ADV_OFF') { S.modal = null; A.on = false; A.data = null; H.reloadMe(); return true; }
        return H.fail(e, quiet);
    }
    function errText(e) {
        const code = (e && e.code) || 'ERROR';
        if (code === 'BAD_PIN') return typeof e.attemptsLeft === 'number' ? T('a_e_BAD_PIN_LEFT', { n: e.attemptsLeft }) : T('a_e_BAD_PIN');
        if (code === 'AMOUNT_STEP') return T('a_e_AMOUNT_STEP', { n: money(e.detail || STEP_FALLBACK) });
        if (code === 'AMOUNT_MIN') return T('a_e_AMOUNT_MIN', { n: money(e.detail) });
        if (code === 'AMOUNT_CAP') return T('a_e_AMOUNT_CAP', { n: money(e.detail) });
        if (TXT.es[`a_e_${code}`]) return T(`a_e_${code}`);
        return H.errText(e);
    }
    function reset() { A.on = false; A.data = null; A.error = ''; A.form = freshForm(); A.wrongNote = ''; A.seq += 1; }

    // ---- datos ----
    async function load() {
        const seq = ++A.seq;
        A.error = '';
        try {
            const out = await H.api('GET', '/adv');
            if (seq !== A.seq) return;
            A.data = out;
        } catch (e) {
            if (seq !== A.seq) return;
            if (bad(e, true)) return;
            if (A.data === null) A.data = { workplaces: [], current: null, history: [], settings: {} };
            A.error = e && e.code === 'OFFLINE' ? T('offline') : T('o_loading_err');
        }
        if (active() && S.tab === 'opp' && !S.view && !S.modal) H.render();
    }
    function enter() { A.on = true; A.form = freshForm(); load(); }

    // Las dos secciones de Oportunidades: lo que mi-opp.js pinta debajo del título. Sin el servicio de adelanto, la barra de siempre (solo «Invertir»)
    function tabs(current) {
        const one = (id, label) => `<button type="button" class="mi-opp-tab${current === id ? ' on' : ''}" data-act="adv-section" data-id="${id}" ${current === id ? 'aria-current="true"' : ''}>${esc(label)}</button>`;
        return `<div class="mi-opp-tabs" role="group">${one('invest', T('o_invest'))}${one('adv', T('a_tab'))}</div>`;
    }

    // ---- piezas ----
    const rowOf = (label, value) => `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
    const statusChip = (status) => `<span class="mi-adv-chip ${esc(status)}">${esc(T(`a_st_${status}`))}</span>`;
    function requestNote(r) {
        if (r.status === 'approved') return T('a_n_approved', { total: money(r.totalPesos), date: payText(r.payDate) });
        if (r.status === 'deducted') return T('a_n_deducted', { date: payText(r.payDate) });
        if (r.status === 'rejected') return `${T('a_n_rejected')}${r.rejectReason ? ` ${T('a_reason', { text: r.rejectReason })}` : ''}`;
        if (r.status === 'cancelled') return T('a_n_cancelled');
        return T('a_n_requested');
    }
    function requestCard(r, mine) {
        return `<section class="mi-card mi-adv-req"><div class="mi-card-title"><h2>${esc(mine ? T('a_mine') : r.businessName)}</h2>${statusChip(r.status)}</div>
            ${mine ? `<p class="mi-muted" style="margin:0">${esc(r.businessName)} · ${esc(T('a_when', { when: whenText(r.requestedAt) }))}</p>` : `<p class="mi-muted" style="margin:0">${esc(T('a_when', { when: whenText(r.requestedAt) }))}</p>`}
            <div class="mi-sum">${rowOf(T('a_q_adv'), money(r.amountPesos))}${rowOf(T('a_q_cost'), money(r.costPesos))}${rowOf(T('a_total_word'), money(r.totalPesos))}${rowOf(T('a_paydate'), payText(r.payDate))}</div>
            <p class="mi-note" style="margin:0">${esc(requestNote(r))}</p>
            ${r.canCancel ? `<button type="button" class="mi-btn small danger" data-act="adv-cancel-ask" data-id="${esc(r.id)}">${esc(T('a_cancel'))}</button>` : ''}</section>`;
    }
    // «Adelanto, costo y total»: se vuelve a calcular al escribir el monto (sin repintar la pantalla); el servidor lo calcula otra vez con lo que confirmó la empresa
    function quote(wp) {
        const s = A.data.settings; const c = wp.confirmation;
        const amount = /^\d{1,7}$/.test(A.form.amount) ? Number(A.form.amount) : 0;
        if (!amount || amount % s.stepPesos !== 0 || amount < s.minPesos || amount > c.maxPesos) return `<p class="mi-muted" style="margin:0">${esc(T('a_q_none'))}</p>`;
        const cost = Math.round((amount * s.costBp) / 10000);
        return `<div class="mi-sum">${rowOf(T('a_q_adv'), money(amount))}${rowOf(T('a_q_cost'), money(cost))}${rowOf(T('a_q_total', { date: payText(c.payDate) }), money(amount + cost))}</div>`;
    }
    function form(wp) {
        const s = A.data.settings; const c = wp.confirmation; const f = A.form;
        return `<form class="mi-adv-form" id="mi-adv-form" novalidate>
            <div class="mi-field"><label for="mi-adv-amount">${esc(T('a_ask'))}</label><input id="mi-adv-amount" class="mi-opp-big" type="text" inputmode="numeric" autocomplete="off" maxlength="7" value="${esc(f.amount)}"><span class="mi-muted">${esc(T('a_hint', { min: money(s.minPesos), max: money(c.maxPesos), step: money(s.stepPesos) }))}</span></div>
            <div id="mi-adv-quote" aria-live="polite">${quote(wp)}</div>
            <label class="mi-opp-chk"><input type="checkbox" id="mi-adv-ack" ${f.ack ? 'checked' : ''}><span>${esc(T('a_auth', { date: payText(c.payDate) }))}</span></label>
            <div class="mi-field"><label for="mi-adv-pin">${esc(T('a_pin'))}</label><input id="mi-adv-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" value="${esc(f.pin)}"><span class="mi-muted">${esc(T('a_pin_hint'))}</span></div>
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'a_busy' : 'a_send'))}</button>
            <button type="button" class="mi-btn small ghost" data-act="adv-wrong-ask" data-id="${esc(c.id)}">${esc(T('a_wrong'))}</button></form>`;
    }
    function workplaceCard(wp) {
        const d = A.data; const s = d.settings;
        if (wp.state === 'none') return `<section class="mi-card"><h2>${esc(wp.businessName)}</h2><p class="mi-note" style="margin:0">${esc(T('a_none'))}</p></section>`;
        const c = wp.confirmation;
        const summary = `<div class="mi-sum">${rowOf(T('a_net'), money(c.netPesos))}${rowOf(T('a_paydate'), payText(c.payDate))}${rowOf(T('a_cap', { n: s.capPct }), money(c.maxPesos))}${rowOf(T('a_cost'), T('a_cost_val', { n: s.costPct }))}${rowOf(T('a_min'), money(s.minPesos))}${rowOf(T('a_step'), money(s.stepPesos))}</div>`;
        let action;
        if (wp.state === 'disputed') action = `<p class="mi-note" style="margin:0">${esc(T('a_disputed'))}</p>`;
        else if (d.current) action = `<p class="mi-note" style="margin:0">${esc(T('a_live_note'))}</p>`;
        else if (c.maxPesos < s.minPesos) action = `<p class="mi-note" style="margin:0">${esc(T('a_below_min', { cap: money(c.maxPesos), min: money(s.minPesos) }))}</p><button type="button" class="mi-btn small ghost" data-act="adv-wrong-ask" data-id="${esc(c.id)}">${esc(T('a_wrong'))}</button>`;
        else action = form(wp);
        return `<section class="mi-card"><h2>${esc(wp.businessName)}</h2><p class="mi-muted" style="margin:0">${esc(T('a_confirmed'))}</p>${summary}${action}</section>`;
    }
    function view() {
        const d = A.data;
        let body;
        if (d === null) body = `<p class="mi-muted">${esc(T('loading'))}</p>`;
        else {
            const cards = [];
            if (d.current) cards.push(requestCard(d.current, true));
            // el negocio donde ya hay un adelanto en curso lo enseña su tarjeta de arriba: no se repite como «sin confirmar» (la quincena en uso ya no cuenta como abierta)
            d.workplaces.forEach((wp) => { if (wp.state === 'none' && d.current && d.current.businessName === wp.businessName) return; cards.push(workplaceCard(wp)); });
            if (!d.workplaces.length && !d.current) cards.push(`<p class="mi-empty">${esc(T('a_empty'))}</p>`);
            if (d.history && d.history.length) cards.push(`<h2 class="mi-adv-h">${esc(T('a_history'))}</h2>${d.history.map((r) => requestCard(r, false)).join('')}`);
            body = `${A.error ? `<p class="mi-err" role="alert">${esc(A.error)}</p><button type="button" class="mi-btn block" data-act="adv-reload">${esc(T('o_retry'))}</button>` : ''}${cards.join('')}`;
        }
        return `<main class="mi-main mi-opp mi-adv"><h1>${esc(T('o_title'))}</h1>${H.sectionTabs ? H.sectionTabs('adv') : tabs('adv')}<p class="mi-note">${esc(T('a_info'))}</p>${body}<p class="mi-opp-legal">${esc(T('a_legal'))}</p></main>`;
    }
    function modal(m) {
        if (m.type === 'adv-cancel') {
            const r = (A.data && A.data.current && String(A.data.current.id) === String(m.id)) ? A.data.current : null;
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('a_cancel_ask', { amount: r ? money(r.amountPesos) : '' }))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('a_cancel_no'))}</button><button type="button" class="mi-btn danger" data-act="adv-cancel-do" data-id="${esc(m.id)}">${esc(T('a_cancel_yes'))}</button></div></div></div>`;
        }
        if (m.type === 'adv-wrong') {
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('a_wrong_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('a_wrong_text'))}</p>
                <div class="mi-field"><label for="mi-adv-note">${esc(T('a_wrong_note'))}</label><input id="mi-adv-note" type="text" maxlength="140" autocomplete="off" value="${esc(A.wrongNote)}"></div>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('a_close'))}</button><button type="button" class="mi-btn" data-act="adv-wrong-do" data-id="${esc(m.id)}">${esc(T('a_wrong_send'))}</button></div></div></div>`;
        }
        return '';
    }

    // ---- acciones ----
    const workplaceOfForm = () => (A.data ? A.data.workplaces.find((w) => w.state === 'confirmed') || null : null);
    function checkForm(wp) {
        const f = A.form; const s = A.data.settings; const c = wp.confirmation;
        const amount = /^\d{1,7}$/.test(f.amount) ? Number(f.amount) : 0;
        if (!amount) return T('a_e_AMOUNT');
        if (amount % s.stepPesos !== 0) return T('a_e_AMOUNT_STEP', { n: money(s.stepPesos) });
        if (amount < s.minPesos) return T('a_e_AMOUNT_MIN', { n: money(s.minPesos) });
        if (amount > c.maxPesos) return T('a_e_AMOUNT_CAP', { n: money(c.maxPesos) });
        if (!f.ack) return T('a_e_ACK');
        if (!/^\d{4,6}$/.test(f.pin)) return T('a_e_PIN');
        return '';
    }
    async function send() {
        const wp = workplaceOfForm();
        if (!wp || !A.data) return;
        const f = A.form;
        f.error = checkForm(wp);
        if (f.error) { H.render(); return; }
        f.busy = true; H.render();
        try {
            const out = await H.api('POST', '/adv/request', { confirmationId: wp.confirmation.id, amount: f.amount, ack: f.ack, pin: f.pin });
            A.data = { ...A.data, ...out }; A.form = freshForm();
            H.toast(T('a_sent')); H.render(); window.scrollTo(0, 0);
        } catch (e) {
            f.busy = false; f.pin = ''; // el PIN no se queda escrito después de un intento
            if (bad(e, true)) return;
            f.error = errText(e);
            // un estado que cambió (otra quincena, ya hay uno en curso…): se vuelve a leer para que la pantalla diga la verdad
            if (['NOT_FOUND', 'ALREADY_LIVE', 'PERIOD_USED', 'PERIOD_PAST', 'DISPUTED'].includes(e && e.code)) { await load(); A.form.error = f.error; }
            H.render();
        }
    }
    async function cancel(id) {
        S.modal = null;
        try { const out = await H.api('POST', `/adv/${encodeURIComponent(id)}/cancel`); A.data = { ...A.data, ...out }; A.form = freshForm(); H.toast(T('a_cancelled')); H.render(); }
        catch (e) { if (!bad(e)) { H.toast(errText(e)); H.render(); await load(); } }
    }
    async function wrong(id) {
        const input = document.getElementById('mi-adv-note');
        const note = input ? input.value : '';
        S.modal = null; A.wrongNote = '';
        try { const out = await H.api('POST', '/adv/dispute', { confirmationId: Number(id), note }); A.data = { ...A.data, ...out }; H.toast(T('a_wrong_done')); H.render(); }
        catch (e) { if (!bad(e)) { H.toast(errText(e)); H.render(); await load(); } }
    }
    async function click(act, el) {
        if (act === 'adv-section') {
            const to = el.dataset.id;
            if (to === 'adv') { if (!A.on) { A.on = true; A.form = freshForm(); } H.render(); await load(); } else { A.on = false; H.render(); }
            window.scrollTo(0, 0);
        }
        else if (act === 'adv-cancel-ask') { S.modal = { type: 'adv-cancel', id: el.dataset.id }; H.render(); }
        else if (act === 'adv-cancel-do') await cancel(el.dataset.id);
        else if (act === 'adv-wrong-ask') { A.wrongNote = ''; S.modal = { type: 'adv-wrong', id: el.dataset.id }; H.render(); }
        else if (act === 'adv-wrong-do') await wrong(el.dataset.id);
        else if (act === 'adv-reload') { A.data = null; H.render(); await load(); }
    }
    function submit(form) { if (form.id === 'mi-adv-form') send(); }
    // Al corregir algo se quita el aviso rojo (sin repintar toda la pantalla)
    function clearError() {
        if (!A.form.error) return;
        A.form.error = '';
        const el = document.querySelector('#mi-adv-form .mi-err');
        if (el) el.remove();
    }
    // Al escribir el monto solo entran dígitos y el costo total se recalcula en su lugar (sin repintar, para no perder el cursor); el PIN solo acepta números
    function input(event) {
        const t = event.target;
        if (t.id === 'mi-adv-amount') {
            t.value = t.value.replace(/\D+/g, '').slice(0, 7);
            A.form.amount = t.value;
            const wp = workplaceOfForm(); const box = document.getElementById('mi-adv-quote');
            if (wp && box) box.innerHTML = quote(wp);
            clearError();
            return true;
        }
        if (t.id === 'mi-adv-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); A.form.pin = t.value; clearError(); return true; }
        if (t.id === 'mi-adv-note') { A.wrongNote = t.value; return true; }
        return false;
    }
    function change(event) {
        const t = event.target;
        if (t.id === 'mi-adv-ack') { A.form.ack = t.checked; clearError(); return true; }
        return false;
    }
    return { visible, active, reset, enter, view, modal, click, submit, input, change, tabs, icon: ICON_WALLET };
};
})();
