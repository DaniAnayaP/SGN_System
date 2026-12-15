// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 3: PRÉSTAMOS CON UN PRESTAMISTA ALIADO (Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiLoan, y mi-app.js lo arma con lo que
// necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endLoanRoutes.js (/api/public/mi/loan/*).
//   · Es una tercera sección DENTRO de la pestaña «Oportunidades» («Invertir | Adelanto | Préstamos») y solo sale si el servidor dice opportunities.loan.visible en /me: los DOS interruptores de SGN abiertos. Apagado: ni se pinta.
//   · SGN NO presta ni capta dinero: el préstamo lo hace un prestamista autorizado ALIADO y esta app no mueve dinero ni confirma pagos (el equipo de SGN anota el depósito y los pagos que el aliado le reporta).
//   · Todo lo de negocio lo calcula el SERVIDOR (nivel, tope, costo total, cuota, tope por ingreso): aquí solo se enseña. El simulador pregunta al servidor (GET /loan/quote); lo que se escribe se revisa antes solo para no gastar llamadas.
//   · Privacidad: el prestamista recibe SOLO un resumen de números de ingresos (7 días, por solicitud, con consentimiento y revocable). Antes de aceptar se enseña EXACTAMENTE qué se manda y qué nunca se manda.
//   · Pedir exige la casilla de consentimiento y el PIN real. Todo texto que viene del servidor se escapa con esc(); nada de HTML en línea con datos sin escapar. El PIN solo vive en el campo mientras se escribe.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TXT = {
    es: {
        l_tab: 'Préstamos',
        l_info: 'Un prestamista autorizado ALIADO de SGN puede prestarte pequeñas cantidades. SGN no te presta dinero ni lo mueve: tú ves el costo total antes de aceptar y decides.',
        l_step: 'Nivel {n}', l_level_title: 'Tu nivel', l_level_of: 'Nivel {n} de {c}', l_level_limit: 'Puedes pedir hasta {n}', l_level_bonus: 'Tu empresa confirmó tu quincena: ya te sumó un nivel.',
        l_level_paid: 'Préstamos pagados: {n}', l_level_how: 'Subes un nivel cada vez que terminas de pagar un préstamo a tiempo. Un atraso congela tu nivel y dos lo bajan.',
        l_inc_title: 'Tus ingresos (de tu Finanzas)', l_inc_sub: 'Se cuentan los últimos {n} meses completos con ingresos registrados; el mes en curso no cuenta.', l_inc_months: 'Meses con ingresos', l_inc_avg: 'Promedio al mes', l_inc_min: 'El mes más bajo', l_inc_max: 'El mes más alto',
        l_inc_emp: 'Quincena confirmada por tu empresa (neto)', l_inc_used: 'Ingreso al mes que se usa', l_inc_cap: 'Lo que pagas de cuotas al mes no puede pasar del {n}% de tu ingreso (son 2 cuotas al mes).',
        l_need_months: 'Para pedir un préstamo necesitas al menos {min} meses con ingresos registrados en tu Finanzas. Hoy tienes {n}. Registra tus ingresos y vuelve.',
        l_no_allies: 'Por ahora no hay un prestamista aliado disponible. Vuelve más tarde.', l_no_fit: 'Con tu nivel y tus ingresos, por ahora no alcanza para un préstamo con los aliados disponibles. Con el tiempo y más ingresos registrados puede cambiar.',
        l_ask_title: 'Pedir un préstamo', l_ally: 'Prestamista aliado', l_ally_example: 'ejemplo', l_ally_info: 'Costo: {cost} · Plazos: {terms} · Hasta {max}', l_cost_val: '{n}% por quincena', l_terms: 'Plazo', l_terms_opt: '{n} quincenas',
        l_ask: '¿Cuánto necesitas? (en pesos)', l_hint: 'De {min} a {max}, en múltiplos de {step}.', l_hint_one: 'Con tu nivel y tus ingresos, por ahora puedes pedir {n}.', l_term_nofit: 'Con tu ingreso no alcanza para ese plazo. Prueba con otro plazo.',
        l_q_none: 'Escribe un monto para ver el costo total.', l_q_wait: 'Calculando el costo total…', l_q_loan: 'Préstamo', l_q_cost: 'Costo total', l_q_total: 'Total a pagar', l_q_cuota: 'Cuota cada quincena ({n} cuotas)', l_q_month: 'Cuotas al mes (2 quincenas)', l_q_cap: 'Máximo permitido al mes',
        l_share_title: 'Esto es lo que verá {ally}', l_share_who: 'Tu nombre', l_share_phone: 'Tu celular', l_share_level: 'Tu nivel', l_share_req: 'El monto y el plazo que elijas arriba',
        l_share_never: 'Nunca se envía: tus notas, categorías, fotos, espacios compartidos, tu sexo, tu edad ni tu apodo.', l_share_time: 'Lo ve por {n} días desde que lo pides y puedes quitar el permiso cuando quieras.',
        l_consent: 'Autorizo que SGN le dé a {ally} mi nombre, mi celular y el resumen de ingresos de arriba, solo para revisar mi solicitud y por {n} días. Puedo quitar este permiso cuando quiera. [POR CONFIRMAR con abogado]',
        l_pin: 'Tu PIN', l_pin_hint: 'Para confirmar que eres tú.', l_send: 'Pedir mi préstamo', l_busy: 'Enviando…', l_sent: 'Pediste tu préstamo. El equipo de SGN lo pasará al prestamista.',
        l_mine: 'Mi préstamo en curso', l_when: 'Pedido el {when}', l_loan: 'Préstamo', l_cost: 'Costo total', l_total: 'Total a pagar', l_term_n: 'Plazo', l_term_val: '{n} quincenas', l_cuota: 'Cuota por quincena', l_deposit: 'Depositado el', l_paid: 'Ya pagado', l_left: 'Falta por pagar', l_next: 'Próxima cuota',
        l_st_requested: 'Pedido', l_st_review: 'En revisión', l_st_approved: 'Aprobado', l_st_deposited: 'Depositado', l_st_current: 'Al corriente', l_st_late: 'Con atraso', l_st_paid: 'Pagado', l_st_rejected: 'Rechazado', l_st_cancelled: 'Cancelado',
        l_n_requested: 'Esperando que el equipo de SGN lo pase al prestamista. Puedes cancelarlo mientras siga así.', l_n_review: 'El prestamista aliado lo está revisando.', l_n_approved: 'El prestamista lo aprobó. Falta que te deposite; SGN no mueve dinero.',
        l_n_deposited: 'El prestamista anotó tu depósito. Estas son tus cuotas.', l_n_current: 'Vas al corriente. Esta app no confirma pagos: aquí se ven cuando el aliado se los avisa a SGN.', l_n_late: 'Hay un atraso anotado. Ponte al corriente con tu aliado: con un atraso tu nivel no sube y con dos baja.',
        l_n_paid: 'Terminaste de pagar este préstamo. ¡Listo!', l_n_rejected: 'No se aprobó.', l_n_cancelled: 'Cancelaste este pedido.', l_reason: 'Motivo: {text}', l_n_review_asked: 'Pediste que una persona lo revise. El equipo de SGN lo verá.',
        l_n_review_gone: 'El resumen de ingresos ya no está disponible, así que ya no se puede pedir revisión. Puedes hacer un pedido nuevo.', l_ask_review: 'Pedir que una persona lo revise',
        l_sched: 'Tus cuotas', l_sched_row: 'Cuota {n} · {date}', l_sched_paid: 'Cubierta', l_sched_next: 'Próxima', l_sched_wait: 'Pendiente', l_sched_note: 'Las fechas son una guía de cada 15 días desde el depósito.',
        l_pays: 'Pagos anotados', l_pay_row: '{amount} · {date}', l_hist: 'Historial de este préstamo',
        l_shared_title: 'Lo que ve {ally} de tus ingresos', l_shared_until: 'Lo puede ver hasta: {when}', l_revoke: 'Quitar el permiso', l_revoke_ask: '¿Quitar el permiso de tus datos?', l_revoke_text: 'El prestamista dejará de ver tu resumen de ingresos al instante. Si todavía estaba revisando tu pedido, no podrá seguir.', l_revoke_yes: 'Sí, quitar', l_revoked: 'Listo, quitamos el permiso y se borró el resumen.',
        l_data_gone: 'El prestamista ya no ve tu resumen de ingresos.', l_data_revoked: 'Quitaste el permiso: el resumen se borró.',
        l_cancel: 'Cancelar mi pedido', l_cancel_ask: '¿Cancelar tu pedido de {amount}?', l_cancel_yes: 'Sí, cancelar', l_cancel_no: 'No', l_cancelled: 'Pedido cancelado.', l_review_done: 'Listo, pedimos que una persona lo revise.',
        l_ev_requested: 'Pediste el préstamo', l_ev_review: 'Pasó a revisión', l_ev_approved: 'Aprobado', l_ev_rejected: 'No se aprobó', l_ev_deposited: 'Depósito anotado ({detail})', l_ev_payment: 'Pago anotado ({detail})', l_ev_late: 'Atraso anotado', l_ev_paid: 'Pagado por completo',
        l_ev_cancelled: 'Cancelaste el pedido', l_ev_revoked: 'Quitaste el permiso de datos', l_ev_human_review: 'Pediste revisión humana', l_ev_expired: 'El resumen de ingresos caducó', l_ev_reopened: 'Se volvió a abrir la revisión',
        l_history: 'Mis préstamos anteriores', l_close: 'Cerrar',
        l_legal: 'SGN no presta ni capta dinero: el préstamo lo hace un prestamista autorizado aliado, con sus propias condiciones. Esta app no mueve dinero ni confirma pagos. El costo que ves es de ejemplo; la tasa y el costo anual total (CAT) reales los fija el aliado [POR CONFIRMAR con abogado].',
        l_e_LOAN_OFF: 'Los préstamos no están disponibles por ahora.', l_e_PHONE_NOT_VERIFIED: 'Verifica tu celular (en Cuenta › Seguridad) para pedir un préstamo.', l_e_VERIFY_NO_PROVIDER: 'Por ahora no se pueden pedir préstamos: la verificación del celular todavía no está lista.', l_e_ACK: 'Marca la casilla de autorización.', l_e_PIN: 'Escribe tu PIN (4 a 6 números).', l_e_BAD_PIN: 'PIN incorrecto.', l_e_BAD_PIN_LEFT: 'PIN incorrecto. Te quedan {n} intentos.',
        l_e_AMOUNT: 'Escribe un monto en pesos enteros, mayor a cero.', l_e_AMOUNT_STEP: 'El monto va en múltiplos de {n}.', l_e_AMOUNT_MIN: 'El mínimo es {n}.', l_e_AMOUNT_MAX: 'Con tu nivel y tus ingresos lo máximo para ese plazo es {n}.', l_e_AMOUNT_CAP: 'Con tu nivel lo máximo es {n}.',
        l_e_ALLY_BELOW_MIN: 'Este aliado no presta tan poco con tu nivel.', l_e_TERMS: 'Elige un plazo de la lista.', l_e_MONTHS: 'Aún no tienes los meses con ingresos que se necesitan.', l_e_INCOME_CAP: 'Con tus ingresos, lo máximo para ese plazo es {n}.', l_e_INCOME_LOW: 'Con tus ingresos no alcanza para ese plazo.',
        l_e_ALLY: 'Ese prestamista ya no está disponible. Se actualizó la pantalla.', l_e_ALREADY_LIVE: 'Ya tienes un préstamo en curso. Solo puedes tener uno a la vez.', l_e_TOO_MANY: 'Llegaste al máximo de pedidos. Escribe a soporte.',
        l_e_NOT_FOUND: 'Eso ya no existe. Se actualizó la pantalla.', l_e_STATE: 'Ese préstamo ya cambió. Se actualizó la pantalla.', l_e_NO_DATA: 'Ya no hay datos compartidos.', l_e_ALREADY_ASKED: 'Ya pediste la revisión.', l_e_DATA_GONE: 'El resumen de ingresos ya no está disponible, así que ya no se puede pedir revisión.',
    },
    en: {
        l_tab: 'Loans',
        l_info: 'An authorized ALLY lender of SGN can lend you small amounts. SGN does not lend you money or move it: you see the total cost before accepting and you decide.',
        l_step: 'Level {n}', l_level_title: 'Your level', l_level_of: 'Level {n} of {c}', l_level_limit: 'You can ask for up to {n}', l_level_bonus: 'Your employer confirmed your pay: it already added a level for you.',
        l_level_paid: 'Loans paid: {n}', l_level_how: 'You go up a level each time you finish paying a loan on time. One late payment freezes your level and two lower it.',
        l_inc_title: 'Your income (from your Finances)', l_inc_sub: 'The last {n} full months with recorded income are counted; the current month does not count.', l_inc_months: 'Months with income', l_inc_avg: 'Average per month', l_inc_min: 'Lowest month', l_inc_max: 'Highest month',
        l_inc_emp: 'Pay confirmed by your employer (net)', l_inc_used: 'Monthly income used', l_inc_cap: 'What you pay in installments each month cannot go over {n}% of your income (there are 2 installments a month).',
        l_need_months: 'To ask for a loan you need at least {min} months with income recorded in your Finances. Today you have {n}. Record your income and come back.',
        l_no_allies: 'There is no ally lender available right now. Come back later.', l_no_fit: 'With your level and income, a loan with the available allies does not fit yet. It can change over time and with more recorded income.',
        l_ask_title: 'Ask for a loan', l_ally: 'Ally lender', l_ally_example: 'example', l_ally_info: 'Cost: {cost} · Terms: {terms} · Up to {max}', l_cost_val: '{n}% per fortnight', l_terms: 'Term', l_terms_opt: '{n} fortnights',
        l_ask: 'How much do you need? (in pesos)', l_hint: 'From {min} to {max}, in multiples of {step}.', l_hint_one: 'With your level and income, for now you can ask for {n}.', l_term_nofit: 'With your income that term does not fit. Try another term.',
        l_q_none: 'Enter an amount to see the total cost.', l_q_wait: 'Working out the total cost…', l_q_loan: 'Loan', l_q_cost: 'Total cost', l_q_total: 'Total to pay', l_q_cuota: 'Installment each fortnight ({n} installments)', l_q_month: 'Installments per month (2 fortnights)', l_q_cap: 'Maximum allowed per month',
        l_share_title: 'This is what {ally} will see', l_share_who: 'Your name', l_share_phone: 'Your cell phone', l_share_level: 'Your level', l_share_req: 'The amount and term you choose above',
        l_share_never: 'Never sent: your notes, categories, photos, shared spaces, your sex, your age or your nickname.', l_share_time: 'They see it for {n} days from when you ask, and you can remove the permission whenever you want.',
        l_consent: 'I authorize SGN to give {ally} my name, my cell phone and the income summary above, only to review my request and for {n} days. I can remove this permission whenever I want. [POR CONFIRMAR con abogado]',
        l_pin: 'Your PIN', l_pin_hint: 'To confirm it is you.', l_send: 'Request my loan', l_busy: 'Sending…', l_sent: 'You requested your loan. The SGN team will pass it to the lender.',
        l_mine: 'My loan in progress', l_when: 'Requested on {when}', l_loan: 'Loan', l_cost: 'Total cost', l_total: 'Total to pay', l_term_n: 'Term', l_term_val: '{n} fortnights', l_cuota: 'Installment per fortnight', l_deposit: 'Deposited on', l_paid: 'Already paid', l_left: 'Left to pay', l_next: 'Next installment',
        l_st_requested: 'Requested', l_st_review: 'Under review', l_st_approved: 'Approved', l_st_deposited: 'Deposited', l_st_current: 'Up to date', l_st_late: 'Late', l_st_paid: 'Paid', l_st_rejected: 'Rejected', l_st_cancelled: 'Cancelled',
        l_n_requested: 'Waiting for the SGN team to pass it to the lender. You can cancel it while it stays like this.', l_n_review: 'The ally lender is reviewing it.', l_n_approved: 'The lender approved it. It still has to deposit the money; SGN does not move money.',
        l_n_deposited: 'The lender recorded your deposit. These are your installments.', l_n_current: 'You are up to date. This app does not confirm payments: they show here when the ally tells SGN.', l_n_late: 'A late payment is recorded. Catch up with your ally: with one late payment your level does not go up and with two it goes down.',
        l_n_paid: 'You finished paying this loan. Done!', l_n_rejected: 'It was not approved.', l_n_cancelled: 'You cancelled this request.', l_reason: 'Reason: {text}', l_n_review_asked: 'You asked for a person to review it. The SGN team will see it.',
        l_n_review_gone: 'The income summary is no longer available, so a review can no longer be requested. You can make a new request.', l_ask_review: 'Ask for a person to review it',
        l_sched: 'Your installments', l_sched_row: 'Installment {n} · {date}', l_sched_paid: 'Covered', l_sched_next: 'Next', l_sched_wait: 'Pending', l_sched_note: 'The dates are a guide of every 15 days from the deposit.',
        l_pays: 'Recorded payments', l_pay_row: '{amount} · {date}', l_hist: 'History of this loan',
        l_shared_title: 'What {ally} sees of your income', l_shared_until: 'They can see it until: {when}', l_revoke: 'Remove the permission', l_revoke_ask: 'Remove the permission for your data?', l_revoke_text: 'The lender will stop seeing your income summary right away. If it was still reviewing your request, it will not be able to continue.', l_revoke_yes: 'Yes, remove', l_revoked: 'Done, we removed the permission and the summary was deleted.',
        l_data_gone: 'The lender no longer sees your income summary.', l_data_revoked: 'You removed the permission: the summary was deleted.',
        l_cancel: 'Cancel my request', l_cancel_ask: 'Cancel your request for {amount}?', l_cancel_yes: 'Yes, cancel', l_cancel_no: 'No', l_cancelled: 'Request cancelled.', l_review_done: 'Done, we asked for a person to review it.',
        l_ev_requested: 'You requested the loan', l_ev_review: 'Moved to review', l_ev_approved: 'Approved', l_ev_rejected: 'Not approved', l_ev_deposited: 'Deposit recorded ({detail})', l_ev_payment: 'Payment recorded ({detail})', l_ev_late: 'Late payment recorded', l_ev_paid: 'Paid in full',
        l_ev_cancelled: 'You cancelled the request', l_ev_revoked: 'You removed the data permission', l_ev_human_review: 'You asked for a human review', l_ev_expired: 'The income summary expired', l_ev_reopened: 'The review was reopened',
        l_history: 'My previous loans', l_close: 'Close',
        l_legal: 'SGN does not lend or take in money: the loan is made by an authorized ally lender, under its own conditions. This app does not move money or confirm payments. The cost you see is an example; the real rate and total annual cost (CAT) are set by the ally [POR CONFIRMAR con abogado].',
        l_e_LOAN_OFF: 'Loans are not available right now.', l_e_PHONE_NOT_VERIFIED: 'Verify your mobile number (in Account › Security) to ask for a loan.', l_e_VERIFY_NO_PROVIDER: 'Loans cannot be requested for now: mobile number verification is not ready yet.', l_e_ACK: 'Check the authorization box.', l_e_PIN: 'Enter your PIN (4 to 6 digits).', l_e_BAD_PIN: 'Wrong PIN.', l_e_BAD_PIN_LEFT: 'Wrong PIN. {n} attempts left.',
        l_e_AMOUNT: 'Enter an amount in whole pesos, greater than zero.', l_e_AMOUNT_STEP: 'The amount goes in multiples of {n}.', l_e_AMOUNT_MIN: 'The minimum is {n}.', l_e_AMOUNT_MAX: 'With your level and income the most for that term is {n}.', l_e_AMOUNT_CAP: 'With your level the most is {n}.',
        l_e_ALLY_BELOW_MIN: 'This ally does not lend that little with your level.', l_e_TERMS: 'Pick a term from the list.', l_e_MONTHS: 'You do not have the months with income that are needed yet.', l_e_INCOME_CAP: 'With your income, the most for that term is {n}.', l_e_INCOME_LOW: 'With your income that term does not fit.',
        l_e_ALLY: 'That lender is no longer available. The screen was updated.', l_e_ALREADY_LIVE: 'You already have a loan in progress. You can only have one at a time.', l_e_TOO_MANY: 'You reached the maximum number of requests. Write to support.',
        l_e_NOT_FOUND: 'That no longer exists. The screen was updated.', l_e_STATE: 'That loan already changed. The screen was updated.', l_e_NO_DATA: 'There is no shared data anymore.', l_e_ALREADY_ASKED: 'You already asked for the review.', l_e_DATA_GONE: 'The income summary is no longer available, so a review can no longer be requested.',
    },
};
const ICON_COIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.4.7-2.4 1.8 0 2.7 5 1.2 5 3.9 0 1.1-1 1.8-2.6 1.8-1.2 0-2.2-.5-2.7-1.4"/><path d="M12 6.5V8m0 8v1.5"/></svg>';
const STEP_FALLBACK = 50;

window.MiLoan = function MiLoan(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const freshForm = () => ({ allyId: 0, terms: 0, amount: '', ack: false, pin: '', error: '', busy: false });
    const L = { on: false, data: null, error: '', seq: 0, form: freshForm(), quote: { key: '', q: null, err: '' }, qseq: 0, qtimer: 0 };
    const loan = () => (S.me && S.me.opportunities && S.me.opportunities.loan) || null;
    const visible = () => !!(loan() && loan().visible);
    const active = () => L.on && visible();
    const money = (n) => `$${Number(n).toLocaleString(H.locale())}`;
    const dayText = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const whenText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { dateStyle: 'medium', timeStyle: 'short' }); };

    // Si el servidor dice que el servicio ya no está (algún interruptor se cerró), se vuelve a leer /me para que la sección desaparezca sin mostrar nada más
    function bad(e, quiet) {
        if (e && e.code === 'LOAN_OFF') { S.modal = null; L.on = false; L.data = null; H.reloadMe(); return true; }
        return H.fail(e, quiet);
    }
    function errText(e) {
        const code = (e && e.code) || 'ERROR';
        if (code === 'BAD_PIN') return typeof e.attemptsLeft === 'number' ? T('l_e_BAD_PIN_LEFT', { n: e.attemptsLeft }) : T('l_e_BAD_PIN');
        if (code === 'AMOUNT_STEP') return T('l_e_AMOUNT_STEP', { n: money(e.detail || STEP_FALLBACK) });
        if (code === 'AMOUNT_MIN') return T('l_e_AMOUNT_MIN', { n: money(e.detail) });
        if (code === 'AMOUNT_CAP') return T('l_e_AMOUNT_CAP', { n: money(e.detail) });
        if (code === 'INCOME_CAP') return T('l_e_INCOME_CAP', { n: money(e.detail) });
        if (TXT.es[`l_e_${code}`]) return T(`l_e_${code}`);
        return H.errText(e);
    }
    function reset() { clearTimeout(L.qtimer); L.on = false; L.data = null; L.error = ''; L.form = freshForm(); L.quote = { key: '', q: null, err: '' }; L.qseq += 1; L.seq += 1; }

    // ---- datos ----
    async function load() {
        const seq = ++L.seq;
        L.error = '';
        try {
            const out = await H.api('GET', '/loan');
            if (seq !== L.seq) return;
            L.data = out;
        } catch (e) {
            if (seq !== L.seq) return;
            if (bad(e, true)) return;
            if (L.data === null) L.data = { settings: { levels: [], cuotaPct: 0, minMonths: 0, stepPesos: STEP_FALLBACK, dataDays: 7 }, level: { level: 1, count: 5, limitPesos: 0, bonus: false, loansPaid: 0 }, income: { months: 0, enough: false, minMonths: 0, window: 6 }, allies: [], who: { name: '', phone: '' }, current: null, history: [] };
            L.error = e && e.code === 'OFFLINE' ? T('offline') : T('o_loading_err');
        }
        if (active() && S.tab === 'opp' && !S.view && !S.modal) H.render();
    }
    function enter() { L.on = true; L.form = freshForm(); load(); }

    // La tira de secciones de Oportunidades cuando «Préstamos» está abierto para la persona: «Invertir | Adelanto (si lo tiene) | Préstamos». Invertir y Adelanto se mueven con los clics de mi-adv.js (adv-section); Préstamos con ln-section
    function tabs(current, withAdv, withInvest) { // withInvest = false: la persona solo tiene Préstamos abierto (UMBRAL) y la sección «Invertir» no sale
        const one = (id, label, act) => `<button type="button" class="mi-opp-tab${current === id ? ' on' : ''}" data-act="${act}" data-id="${id}" ${current === id ? 'aria-current="true"' : ''}>${esc(label)}</button>`;
        return `<div class="mi-opp-tabs" role="group">${withInvest === false ? '' : one('invest', T('o_invest'), 'adv-section')}${withAdv ? one('adv', T('a_tab'), 'adv-section') : ''}${one('loan', T('l_tab'), 'ln-section')}</div>`;
    }

    // ---- piezas ----
    const rowOf = (label, value) => `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
    const statusChip = (status) => `<span class="mi-ln-chip ${esc(status)}">${esc(T(`l_st_${status}`))}</span>`;
    const allyOf = (d) => d.allies.find((a) => a.id === L.form.allyId) || null;
    // El formulario siempre apunta a un aliado y a un plazo que existen (el primero con lugar para pedir)
    function ensureForm(d) {
        const f = L.form;
        let a = allyOf(d);
        if (!a) { a = d.allies.find((x) => x.terms.some((t) => x.maxByTerms[t] > 0)) || d.allies[0] || null; f.allyId = a ? a.id : 0; f.terms = 0; }
        if (a && !a.terms.includes(f.terms)) f.terms = a.terms.find((t) => a.maxByTerms[t] > 0) || a.terms[0] || 0;
    }
    const quoteKey = () => `${L.form.allyId}|${L.form.terms}|${L.form.amount}`;
    // Lo que se puede revisar sin preguntar al servidor (forma del monto, múltiplos, mínimo y máximo de su plazo): así no se gastan llamadas con cada letra
    function localCheck(d, f) {
        const a = allyOf(d);
        if (!a || !f.terms) return { none: true };
        if (!/^\d{1,6}$/.test(f.amount) || !Number(f.amount)) return { none: true };
        const amount = Number(f.amount); const s = d.settings; const max = a.maxByTerms[f.terms] || 0;
        if (amount % s.stepPesos !== 0) return { msg: T('l_e_AMOUNT_STEP', { n: money(s.stepPesos) }) };
        if (amount < s.levels[0]) return { msg: T('l_e_AMOUNT_MIN', { n: money(s.levels[0]) }) };
        if (!max) return { msg: T('l_term_nofit') };
        if (amount > max) return { msg: T('l_e_AMOUNT_MAX', { n: money(max) }) };
        return { ok: true };
    }
    // El costo total, la cuota y el tope los calcula el SERVIDOR; esta caja solo los enseña
    function quoteHtml() {
        const d = L.data;
        if (!d) return '';
        const c = localCheck(d, L.form);
        if (c.none) return `<p class="mi-muted" style="margin:0">${esc(T('l_q_none'))}</p>`;
        if (c.msg) return `<p class="mi-note" style="margin:0">${esc(c.msg)}</p>`;
        const q = L.quote;
        if (q.key !== quoteKey()) return `<p class="mi-muted" style="margin:0">${esc(T('l_q_wait'))}</p>`;
        if (q.err) return `<p class="mi-note" style="margin:0">${esc(q.err)}</p>`;
        const r = q.q;
        return `<div class="mi-sum">${rowOf(T('l_q_loan'), money(r.amountPesos))}${rowOf(T('l_q_cost'), money(r.costPesos))}${rowOf(T('l_q_total'), money(r.totalPesos))}${rowOf(T('l_q_cuota', { n: r.terms }), money(r.cuotaPesos))}${rowOf(T('l_q_month'), money(r.monthlyPesos))}${rowOf(T('l_q_cap'), money(r.capPesos))}</div>`;
    }
    const paintQuote = () => { const box = document.getElementById('mi-ln-quote'); if (box) box.innerHTML = quoteHtml(); };
    async function fetchQuote() {
        const f = L.form; const key = quoteKey(); const seq = ++L.qseq;
        try {
            const out = await H.api('GET', `/loan/quote?allyId=${encodeURIComponent(f.allyId)}&amount=${encodeURIComponent(f.amount)}&terms=${encodeURIComponent(f.terms)}`);
            if (seq !== L.qseq) return;
            L.quote = { key, q: out.quote, err: '' };
        } catch (e) {
            if (seq !== L.qseq) return;
            if (e && (e.code === 'LOAN_OFF' || e.code === 'UNAUTHENTICATED')) { bad(e, true); return; }
            L.quote = { key, q: null, err: errText(e) };
        }
        paintQuote();
    }
    // Al cambiar el monto, el plazo o el aliado: se pinta lo que ya se sabe y, si el monto pasa la revisión local, se le pregunta al servidor (con una pausa corta)
    function askQuote() {
        clearTimeout(L.qtimer);
        const d = L.data;
        if (!d) return;
        paintQuote();
        if (!localCheck(d, L.form).ok || L.quote.key === quoteKey()) return;
        L.qtimer = setTimeout(fetchQuote, 400);
    }

    function levelCard(d) {
        const lv = d.level; const s = d.settings;
        const steps = s.levels.map((v, i) => `<li class="mi-ln-step${i + 1 <= lv.level ? ' on' : ''}${i + 1 === lv.level ? ' now' : ''}"${i + 1 === lv.level ? ' aria-current="true"' : ''}><small>${esc(T('l_step', { n: i + 1 }))}</small><b>${esc(money(v))}</b></li>`).join('');
        return `<section class="mi-card"><div class="mi-card-title"><h2>${esc(T('l_level_title'))}</h2><span class="mi-ln-chip current">${esc(T('l_level_of', { n: lv.level, c: lv.count }))}</span></div>
            <p style="margin:0"><strong>${esc(T('l_level_limit', { n: money(lv.limitPesos) }))}</strong></p>
            <ol class="mi-ln-steps" aria-hidden="true">${steps}</ol>
            ${lv.bonus ? `<p class="mi-muted" style="margin:0">${esc(T('l_level_bonus'))}</p>` : ''}
            <p class="mi-muted" style="margin:0">${esc(T('l_level_paid', { n: lv.loansPaid }))} · ${esc(T('l_level_how'))}</p></section>`;
    }
    function incomeCard(d) {
        const i = d.income;
        const rows = [rowOf(T('l_inc_months'), String(i.months))];
        if (i.months) rows.push(rowOf(T('l_inc_avg'), money(i.avgPesos)), rowOf(T('l_inc_min'), money(i.minPesos)), rowOf(T('l_inc_max'), money(i.maxPesos)));
        if (i.employerConfirmed) rows.push(rowOf(T('l_inc_emp'), money(i.employerNetPesos)));
        if (i.enough) rows.push(rowOf(T('l_inc_used'), money(i.usedPesos)));
        return `<section class="mi-card"><h2>${esc(T('l_inc_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('l_inc_sub', { n: i.window }))}</p><div class="mi-sum">${rows.join('')}</div>
            ${i.enough ? `<p class="mi-muted" style="margin:0">${esc(T('l_inc_cap', { n: d.settings.cuotaPct }))}</p>` : `<p class="mi-note" style="margin:0">${esc(T('l_need_months', { min: i.minMonths, n: i.months }))}</p>`}</section>`;
    }
    // «Esto es lo que verá el prestamista»: exactamente lo que se manda, y lo que NUNCA se manda
    function sharePreview(d, ally) {
        const i = d.income; const rows = [rowOf(T('l_share_who'), d.who.name), rowOf(T('l_share_phone'), d.who.phone), rowOf(T('l_share_level'), T('l_level_of', { n: d.level.level, c: d.level.count })), rowOf(T('l_share_req'), '✓'),
            rowOf(T('l_inc_months'), String(i.months)), rowOf(T('l_inc_avg'), money(i.avgPesos)), rowOf(T('l_inc_min'), money(i.minPesos)), rowOf(T('l_inc_max'), money(i.maxPesos))];
        if (i.employerConfirmed) rows.push(rowOf(T('l_inc_emp'), money(i.employerNetPesos)));
        rows.push(rowOf(T('l_inc_used'), money(i.usedPesos)));
        return `<div class="mi-ln-share"><h3>${esc(T('l_share_title', { ally: ally.name }))}</h3><div class="mi-sum">${rows.join('')}</div>
            <p class="mi-muted" style="margin:0">${esc(T('l_share_never'))}</p><p class="mi-muted" style="margin:0">${esc(T('l_share_time', { n: d.settings.dataDays }))}</p></div>`;
    }
    function askCard(d) {
        const i = d.income;
        if (!d.allies.length) return `<section class="mi-card"><h2>${esc(T('l_ask_title'))}</h2><p class="mi-empty">${esc(T('l_no_allies'))}</p></section>`;
        if (!i.enough) return '';
        if (!d.allies.some((a) => a.terms.some((t) => a.maxByTerms[t] > 0))) return `<section class="mi-card"><h2>${esc(T('l_ask_title'))}</h2><p class="mi-note" style="margin:0">${esc(T('l_no_fit'))}</p></section>`;
        ensureForm(d);
        const f = L.form; const a = allyOf(d); const s = d.settings; const max = a.maxByTerms[f.terms] || 0;
        const allyName = (x) => `${x.name}${x.isExample && !/ejemplo|example/i.test(x.name) ? ` (${T('l_ally_example')})` : ''}`;
        const allyField = d.allies.length > 1
            ? `<div class="mi-field"><label for="mi-ln-ally">${esc(T('l_ally'))}</label><select id="mi-ln-ally">${d.allies.map((x) => `<option value="${esc(x.id)}"${x.id === f.allyId ? ' selected' : ''}>${esc(allyName(x))}</option>`).join('')}</select></div>`
            : `<div class="mi-field"><span class="mi-muted">${esc(T('l_ally'))}</span><b>${esc(allyName(a))}</b></div>`;
        const termField = `<div class="mi-field"><label for="mi-ln-terms">${esc(T('l_terms'))}</label><select id="mi-ln-terms">${a.terms.map((t) => `<option value="${esc(t)}"${t === f.terms ? ' selected' : ''}>${esc(T('l_terms_opt', { n: t }))}</option>`).join('')}</select></div>`;
        const hint = !max ? T('l_term_nofit') : (max === s.levels[0] ? T('l_hint_one', { n: money(max) }) : T('l_hint', { min: money(s.levels[0]), max: money(max), step: money(s.stepPesos) }));
        return `<form class="mi-card mi-ln-form" id="mi-ln-form" novalidate><h2>${esc(T('l_ask_title'))}</h2>
            ${allyField}<p class="mi-muted" style="margin:0">${esc(T('l_ally_info', { cost: T('l_cost_val', { n: a.costPct }), terms: a.terms.join(', '), max: money(a.limitPesos) }))}</p>
            ${termField}
            <div class="mi-field"><label for="mi-ln-amount">${esc(T('l_ask'))}</label><input id="mi-ln-amount" class="mi-opp-big" type="text" inputmode="numeric" autocomplete="off" maxlength="6" value="${esc(f.amount)}"><span class="mi-muted">${esc(hint)}</span></div>
            <div id="mi-ln-quote" aria-live="polite">${quoteHtml()}</div>
            ${sharePreview(d, a)}
            <label class="mi-opp-chk"><input type="checkbox" id="mi-ln-ack" ${f.ack ? 'checked' : ''}><span>${esc(T('l_consent', { ally: a.name, n: s.dataDays }))}</span></label>
            <div class="mi-field"><label for="mi-ln-pin">${esc(T('l_pin'))}</label><input id="mi-ln-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" value="${esc(f.pin)}"><span class="mi-muted">${esc(T('l_pin_hint'))}</span></div>
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'l_busy' : 'l_send'))}</button></form>`;
    }

    // ---- un préstamo (el vigente con todo su detalle; los anteriores, resumidos) ----
    function requestNote(r) {
        if (r.status === 'rejected') {
            const parts = [T('l_n_rejected')];
            if (r.rejectReason) parts.push(T('l_reason', { text: r.rejectReason }));
            if (r.reviewAsked) parts.push(T('l_n_review_asked')); else if (!r.canAskReview && r.dataCleared) parts.push(T('l_n_review_gone'));
            return parts.map((p) => (/[.!?]$/.test(p) ? p : `${p}.`)).join(' '); // el motivo lo escribe el equipo y puede no cerrar con punto
        }
        return T(`l_n_${r.status}`);
    }
    function eventText(ev) {
        let detail = '';
        if (ev.kind === 'deposited') detail = dayText(ev.detail);
        else if (ev.kind === 'payment') { const [amount, day] = String(ev.detail || '').split('|'); detail = `${money(Number(amount) || 0)} · ${dayText(day)}`; }
        else if (ev.kind === 'rejected' && ev.detail) return `${T('l_ev_rejected')}: ${ev.detail}`;
        return T(`l_ev_${ev.kind}`, { detail });
    }
    function sharedBox(r) {
        if (r.shared) {
            const s = r.shared; const rows = [rowOf(T('l_inc_months'), String(s.months)), rowOf(T('l_inc_avg'), money(s.avgPesos)), rowOf(T('l_inc_min'), money(s.minPesos)), rowOf(T('l_inc_max'), money(s.maxPesos))];
            if (s.employerConfirmed) rows.push(rowOf(T('l_inc_emp'), money(s.employerNetPesos)));
            rows.push(rowOf(T('l_inc_used'), money(s.usedPesos)));
            return `<details class="mi-ln-shared"><summary>${esc(T('l_shared_title', { ally: r.allyName }))}</summary><div class="mi-sum">${rows.join('')}</div><p class="mi-muted" style="margin:0">${esc(T('l_shared_until', { when: whenText(r.dataUntil) }))}</p></details>
                <button type="button" class="mi-btn small ghost" data-act="ln-revoke-ask" data-id="${esc(r.id)}">${esc(T('l_revoke'))}</button>`;
        }
        return `<p class="mi-muted" style="margin:0">${esc(T(r.dataRevoked ? 'l_data_revoked' : 'l_data_gone'))}</p>`;
    }
    function requestCard(r, mine) {
        const rows = [rowOf(T('l_loan'), money(r.amountPesos)), rowOf(T('l_cost'), money(r.costPesos)), rowOf(T('l_total'), money(r.totalPesos)), rowOf(T('l_term_n'), T('l_term_val', { n: r.terms })), rowOf(T('l_cuota'), money(r.cuotaPesos))];
        if (r.depositOn) rows.push(rowOf(T('l_deposit'), dayText(r.depositOn)), rowOf(T('l_paid'), money(r.paidPesos)), rowOf(T('l_left'), money(r.remainingPesos)));
        if (r.next && ['deposited', 'current', 'late'].includes(r.status)) rows.push(rowOf(T('l_next'), `${dayText(r.next.dueOn)} · ${money(r.next.pesos)}`));
        let extra = '';
        if (mine && r.schedule && r.schedule.length) {
            extra += `<h3 class="mi-ln-h">${esc(T('l_sched'))}</h3><ul class="mi-ln-list">${r.schedule.map((s) => {
                const tag = s.paid ? 'l_sched_paid' : (r.next && r.next.n === s.n ? 'l_sched_next' : 'l_sched_wait');
                return `<li class="${s.paid ? 'done' : ''}"><span>${esc(T('l_sched_row', { n: s.n, date: dayText(s.dueOn) }))}</span><b>${esc(money(s.pesos))}</b><em>${esc(T(tag))}</em></li>`;
            }).join('')}</ul><p class="mi-muted" style="margin:0">${esc(T('l_sched_note'))}</p>`;
        }
        if (mine && r.payments && r.payments.length) extra += `<h3 class="mi-ln-h">${esc(T('l_pays'))}</h3><ul class="mi-ln-list">${r.payments.map((p) => `<li><span>${esc(dayText(p.paidOn))}</span><b>${esc(money(p.amountPesos))}</b></li>`).join('')}</ul>`;
        const buttons = [];
        if (r.canCancel) buttons.push(`<button type="button" class="mi-btn small danger" data-act="ln-cancel-ask" data-id="${esc(r.id)}">${esc(T('l_cancel'))}</button>`);
        if (r.canAskReview) buttons.push(`<button type="button" class="mi-btn small" data-act="ln-review" data-id="${esc(r.id)}">${esc(T('l_ask_review'))}</button>`);
        if (mine && r.events && r.events.length) {
            const evs = [...r.events].reverse(); // el servidor las manda de la más vieja a la más nueva (por número, no por hora: varias caen en el mismo segundo); aquí va la más nueva primero
            extra += `<details class="mi-ln-shared"><summary>${esc(T('l_hist'))}</summary><ul class="mi-ln-list">${evs.map((ev) => `<li><span>${esc(eventText(ev))}</span><em>${esc(whenText(ev.at))}</em></li>`).join('')}</ul></details>`;
        }
        return `<section class="mi-card mi-ln-req"><div class="mi-card-title"><h2>${esc(mine ? T('l_mine') : r.allyName)}</h2>${statusChip(r.status)}</div>
            <p class="mi-muted" style="margin:0">${esc(mine ? `${r.allyName} · ` : '')}${esc(T('l_when', { when: whenText(r.requestedAt) }))}</p>
            <div class="mi-sum">${rows.join('')}</div><p class="mi-note" style="margin:0">${esc(requestNote(r))}</p>${extra}${sharedBox(r)}${buttons.join('')}</section>`;
    }
    function view() {
        const d = L.data;
        let body;
        if (d === null) body = `<p class="mi-muted">${esc(T('loading'))}</p>`;
        else {
            const cards = [];
            if (L.error) cards.push(`<p class="mi-err" role="alert">${esc(L.error)}</p><button type="button" class="mi-btn block" data-act="ln-reload">${esc(T('o_retry'))}</button>`);
            cards.push(levelCard(d));
            if (d.current) cards.push(requestCard(d.current, true));
            else if (d.verify && d.verify.enabled && !d.verify.verified && H.verifyBanner) cards.push(incomeCard(d), H.verifyBanner(d.verify)); // con la verificación abierta, sin celular verificado no se enseña el formulario: se enseña el aviso con su botón
            else cards.push(incomeCard(d), askCard(d));
            if (d.history && d.history.length) cards.push(`<h2 class="mi-ln-h2">${esc(T('l_history'))}</h2>${d.history.map((r) => requestCard(r, false)).join('')}`);
            body = cards.join('');
        }
        return `<main class="mi-main mi-opp mi-ln"><h1>${esc(T('o_title'))}</h1>${H.sectionTabs ? H.sectionTabs('loan') : ''}<p class="mi-note">${esc(T('l_info'))}</p>${body}<p class="mi-opp-legal">${esc(T('l_legal'))}</p></main>`;
    }
    function modal(m) {
        const find = () => { const d = L.data; if (!d) return null; return (d.current && String(d.current.id) === String(m.id)) ? d.current : ((d.history || []).find((x) => String(x.id) === String(m.id)) || null); };
        if (m.type === 'ln-cancel') {
            const r = find();
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('l_cancel_ask', { amount: r ? money(r.amountPesos) : '' }))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('l_cancel_no'))}</button><button type="button" class="mi-btn danger" data-act="ln-cancel-do" data-id="${esc(m.id)}">${esc(T('l_cancel_yes'))}</button></div></div></div>`;
        }
        if (m.type === 'ln-revoke') {
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('l_revoke_ask'))}</h2><p class="mi-muted" style="margin:0">${esc(T('l_revoke_text'))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('l_close'))}</button><button type="button" class="mi-btn danger" data-act="ln-revoke-do" data-id="${esc(m.id)}">${esc(T('l_revoke_yes'))}</button></div></div></div>`;
        }
        return '';
    }

    // ---- acciones ----
    function checkForm(d) {
        const f = L.form; const a = allyOf(d);
        if (!a) return T('l_e_ALLY');
        const c = localCheck(d, f);
        if (c.none) return T('l_e_AMOUNT');
        if (c.msg) return c.msg;
        if (!f.ack) return T('l_e_ACK');
        if (!/^\d{4,6}$/.test(f.pin)) return T('l_e_PIN');
        return '';
    }
    async function send() {
        const d = L.data;
        if (!d) return;
        const f = L.form;
        f.error = checkForm(d);
        if (f.error) { H.render(); return; }
        clearTimeout(L.qtimer);
        f.busy = true; H.render();
        try {
            const out = await H.api('POST', '/loan/request', { allyId: f.allyId, amount: f.amount, terms: f.terms, ack: f.ack, pin: f.pin });
            L.data = { ...L.data, ...out }; L.form = freshForm(); L.quote = { key: '', q: null, err: '' }; L.qseq += 1;
            H.toast(T('l_sent')); H.render(); window.scrollTo(0, 0);
        } catch (e) {
            f.busy = false; f.pin = ''; // el PIN no se queda escrito después de un intento
            if (bad(e, true)) return;
            f.error = errText(e);
            // un estado que cambió (otro préstamo en curso, aliado que ya no está…): se vuelve a leer para que la pantalla diga la verdad
            if (['ALLY', 'ALREADY_LIVE', 'MONTHS', 'AMOUNT_CAP', 'INCOME_CAP', 'INCOME_LOW', 'TERMS'].includes(e && e.code)) { await load(); L.form.error = f.error; }
            H.render();
        }
    }
    async function post(path, okText) {
        S.modal = null;
        try { const out = await H.api('POST', path); L.data = { ...L.data, ...out }; L.form = freshForm(); H.toast(okText); H.render(); }
        catch (e) { if (!bad(e)) { H.toast(errText(e)); H.render(); await load(); } }
    }
    async function click(act, el) {
        if (act === 'ln-section') {
            if (!L.on) { L.on = true; L.form = freshForm(); }
            H.render(); await load(); window.scrollTo(0, 0);
        }
        else if (act === 'ln-cancel-ask') { S.modal = { type: 'ln-cancel', id: el.dataset.id }; H.render(); }
        else if (act === 'ln-cancel-do') await post(`/loan/${encodeURIComponent(el.dataset.id)}/cancel`, T('l_cancelled'));
        else if (act === 'ln-revoke-ask') { S.modal = { type: 'ln-revoke', id: el.dataset.id }; H.render(); }
        else if (act === 'ln-revoke-do') await post(`/loan/${encodeURIComponent(el.dataset.id)}/revoke`, T('l_revoked'));
        else if (act === 'ln-review') await post(`/loan/${encodeURIComponent(el.dataset.id)}/review`, T('l_review_done'));
        else if (act === 'ln-reload') { L.data = null; H.render(); await load(); }
    }
    function submit(form) { if (form.id === 'mi-ln-form') send(); }
    // Al corregir algo se quita el aviso rojo (sin repintar toda la pantalla)
    function clearError() {
        if (!L.form.error) return;
        L.form.error = '';
        const el = document.querySelector('#mi-ln-form .mi-err');
        if (el) el.remove();
    }
    // Al escribir el monto solo entran dígitos y el costo total se pide al servidor en su lugar (sin repintar, para no perder el cursor); el PIN solo acepta números
    function input(event) {
        const t = event.target;
        if (t.id === 'mi-ln-amount') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); L.form.amount = t.value; clearError(); askQuote(); return true; }
        if (t.id === 'mi-ln-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); L.form.pin = t.value; clearError(); return true; }
        return false;
    }
    function change(event) {
        const t = event.target;
        if (t.id === 'mi-ln-ack') { L.form.ack = t.checked; clearError(); return true; }
        if (t.id === 'mi-ln-ally') { L.form.allyId = Number(t.value) || 0; L.form.terms = 0; L.form.error = ''; H.render(); askQuote(); return true; }
        if (t.id === 'mi-ln-terms') { L.form.terms = Number(t.value) || 0; L.form.error = ''; H.render(); askQuote(); return true; }
        return false;
    }
    return { visible, active, reset, enter, view, modal, click, submit, input, change, tabs, icon: ICON_COIN };
};
})();
