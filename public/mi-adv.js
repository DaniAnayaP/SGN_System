// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 2: ADELANTO DE QUINCENA (Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiAdv, y mi-app.js lo arma con lo que
// necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endAdvanceRoutes.js (/api/public/mi/adv/*).
//   · Es una sección DENTRO de la pestaña «Oportunidades» (junto a «Invertir»), y solo sale si el servidor dice opportunities.advance.visible en /me: los DOS interruptores de SGN abiertos y una empresa que dio de alta
//     a la persona como trabajadora. Apagado: ni se pinta (sin parpadeo).
//   · Es un adelanto entre el trabajador y SU PROPIA empresa: la app nunca presta ni mueve dinero. Si la empresa no confirmó la quincena no se puede pedir. Si la confirmó se ve el neto, el tope, el costo, el mínimo,
//     el monto en múltiplos de $50 y el COSTO TOTAL antes de aceptar; se pide marcar la autorización por escrito del descuento y escribir el PIN real. El servidor vuelve a revisar todo (tope, múltiplos, uno a la vez).
//   · Estados que ve la persona: Pedido · Aprobado por tu empresa · Descuento aplicado · Rechazado · Cancelado. Puede cancelar mientras siga «Pedido». «Mi quincena no es esa» avisa a la empresa.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse; nada de HTML en línea con datos sin escapar. El PIN solo vive en el campo mientras se escribe y se borra al enviarse.
//   · DISEÑO NUEVO (Daniel, 2026-12-18/19), el mismo de Préstamos (mi-ln.js): tres pantallas dentro de la sección. OFERTA («Tu oferta» con «Hasta $X» + tu quincena en una barra + el adelanto en curso con su anillo de
//     3 pasos reales), ELEGIR (el monto en la vista que cada persona escoge: Pestañas, Tarjetas o Botones; es UNA sola elección para Préstamos y Adelanto, guardada en su cuenta con POST /adv/view) y CONFIRMAR (resumen,
//     autorización, PIN y la frase de riesgo). Reusa las clases mi-ln-* de mi-ln.css (que se carga siempre); el color propio de Adelanto (ámbar) está en mi-adv.css. El costo se calcula aquí solo para ENSEÑARLO:
//     el servidor lo vuelve a calcular con lo que confirmó la empresa. Los textos de este archivo usan el prefijo a_ / m_adv_ (el diccionario es UNO solo para todos los módulos: una clave repetida pisa a la otra).
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TXT = {
    es: {
        a_tab: 'Adelanto de quincena', a_info: 'Es un adelanto entre tú y tu empresa. Esta app no te presta dinero ni lo mueve: tu empresa te lo da y lo descuenta de tu quincena.',
        a_none: 'Tu empresa aún no confirma tu quincena. Pídele a Recursos Humanos que la confirme.', a_disputed: 'Avisaste que esta quincena no es la tuya. Tu empresa lo revisará; mientras tanto no puedes pedir un adelanto con ella.',
        a_paydate: 'Se paga el', a_cost_val: '{n}% del adelanto, un solo pago',
        a_ask: '¿Cuánto necesitas? (en pesos)', a_hint: 'De {min} a {max}, en múltiplos de {step}.', a_q_adv: 'Adelanto', a_q_cost: 'Costo', a_q_when: 'de tu quincena del {date}',
        a_auth: 'Autorizo que mi empresa descuente el adelanto y su costo de mi quincena del {date}. Sin tu autorización por escrito no se puede descontar. [POR CONFIRMAR con abogado]',
        a_pin: 'Tu PIN', a_pin_hint: 'Para confirmar que eres tú.', a_send: 'Pedir mi adelanto', a_busy: 'Enviando…', a_sent: 'Pediste tu adelanto. Tu empresa lo revisará.',
        a_below_min: 'Con tu quincena, lo máximo que puedes adelantar ({cap}) queda por debajo del mínimo ({min}).',
        a_wrong: 'Mi quincena no es esa', a_wrong_title: 'Avisar que tu quincena no es esa', a_wrong_text: 'Tu empresa verá tu aviso y lo revisará. Mientras tanto no podrás pedir un adelanto con esa quincena.',
        a_wrong_note: 'Si quieres, cuéntale qué está mal (opcional)', a_wrong_send: 'Avisar a mi empresa', a_wrong_done: 'Listo, avisamos a tu empresa.', a_close: 'Cerrar', a_back: 'Regresar',
        a_mine: 'Mi adelanto en curso', a_when: 'Pedido el {when}', a_n_requested: 'Esperando que tu empresa lo apruebe. Puedes cancelarlo mientras siga así.',
        a_n_approved: 'Tu empresa lo aprobó y descontará {total} de tu quincena del {date}.', a_n_deducted: 'Tu empresa marcó el descuento como aplicado en tu quincena del {date}.', a_n_rejected: 'Tu empresa no lo aprobó.',
        a_reason: 'Motivo: {text}', a_n_cancelled: 'Cancelaste este adelanto.', a_st_requested: 'Pedido', a_st_approved: 'Aprobado por tu empresa', a_st_deducted: 'Descuento aplicado', a_st_rejected: 'Rechazado', a_st_cancelled: 'Cancelado',
        a_cancel: 'Cancelar mi pedido', a_cancel_ask: '¿Cancelar tu pedido de {amount}?', a_cancel_yes: 'Sí, cancelar', a_cancel_no: 'No', a_cancelled: 'Pedido cancelado.', a_history: 'Mis adelantos anteriores', a_empty: 'Tu empresa todavía no te dio de alta para pedir adelantos.',
        a_legal: 'Es un adelanto de tu quincena entre tú y tu empresa: esta app no presta ni mueve dinero. El descuento de nómina tiene reglas laborales y solo se puede hacer con tu autorización por escrito [POR CONFIRMAR con abogado].',
        a_total_word: 'Total',
        // el diseño nuevo (2026-12-18): «Tu oferta», tu quincena en una barra, tres vistas para elegir el monto, anillo de seguimiento
        a_hero_k: 'Tu oferta', a_hero_ex: 'de ejemplo', a_hero_up: 'Hasta {n}', a_hero_sub: 'con tu quincena confirmada por {biz}', a_hero_amount: 'Monto', a_hero_when: 'Se descuenta el', a_hero_cost: 'Costo',
        a_hero_cta: 'Pedir mi adelanto', a_hero_note: 'Sujeto a la aprobación de tu empresa. SGN no presta ni mueve dinero.',
        a_meter_title: 'Tu quincena', a_meter_sub: 'Confirmada por {biz} · se paga el {date}', a_meter_cap: 'Adelanto máximo ({n} %)', a_meter_net: 'Tu quincena (neto)', a_meter_aria: 'Puedes adelantar {cap} de tu quincena de {net}',
        a_pick_title: 'Pedir un adelanto', a_review_title: 'Revisa y confirma', a_pick_info: '{biz} · se descuenta de tu quincena del {date}',
        a_vw_label: 'Cómo ver tu adelanto', a_vw_tabs: 'Pestañas', a_vw_cards: 'Tarjetas', a_vw_chips: 'Botones', a_vw_ask: '¿Cómo quieres ver tus adelantos y préstamos?', a_vw_ask_sub: 'Es una sola elección para los dos. Escoge la que te sea más fácil; puedes cambiarla cuando quieras con los tres íconos de arriba.',
        a_vw_tabs_d: 'Una pestaña para el monto y otra para el resumen del costo.', a_vw_cards_d: 'Cada monto con su costo y su total.', a_vw_chips_d: 'Los montos en botones y un solo resumen grande.', a_vw_rec: 'Recomendada', a_vw_ok: 'Listo', a_vw_saved_off: 'No se pudo guardar tu elección; se usa por ahora.',
        a_tab_amount: 'Monto', a_tab_sum: 'Resumen', a_q_amount: '¿Cuánto necesitas?', a_q_amount_sub: 'De {min} a {max}, en múltiplos de {step}.', a_limit_big: 'Puedes adelantar hasta {n}', a_limit_sub: 'Escoge un monto: verás su costo y lo que se descuenta.',
        a_will_ask: 'Pedirás', a_will_sub: 'Costo {c} · se descuenta el {date}', a_change: 'Cambiar', a_other_amt: 'Escribir otro monto', a_other_hide: 'Ver los montos sugeridos',
        a_card_cost: 'Costo {n}', a_card_total: 'Total', a_badge_cheap: 'Cuesta menos', a_badge_max: 'Lo máximo', a_continue: 'Continuar', a_continue_n: 'Continuar con {n}', a_next_sum: 'Siguiente: ver el costo',
        a_big_total: 'Total que se descuenta', a_big_sub: 'Adelanto {a} + costo {c} · de tu quincena del {date}', a_pick_sum: 'Lo que pedirás', a_amt_group: 'Montos',
        a_risk: 'Un adelanto se descuenta de tu quincena: pide solo lo que puedas dejar de recibir ese día.',
        a_ring_step: 'Paso {n} de {c}', a_ring_aria: 'Seguimiento de tu adelanto', a_stp_requested: 'Pedido', a_stp_approved: 'Aprobado', a_stp_deducted: 'Descontado',
        a_e_ADV_OFF: 'El adelanto de quincena no está disponible por ahora.', a_e_ACK: 'Marca la casilla de autorización.', a_e_PIN: 'Escribe tu PIN (4 a 6 números).', a_e_BAD_PIN: 'PIN incorrecto.', a_e_BAD_PIN_LEFT: 'PIN incorrecto. Te quedan {n} intentos.',
        a_e_AMOUNT: 'Escribe un monto en pesos enteros, mayor a cero.', a_e_AMOUNT_STEP: 'El monto va en múltiplos de {n}.', a_e_AMOUNT_MIN: 'El mínimo es {n}.', a_e_AMOUNT_CAP: 'Lo máximo que puedes adelantar con tu quincena es {n}.',
        a_e_CAP_BELOW_MIN: 'Con tu quincena, lo máximo que puedes adelantar queda por debajo del mínimo.', a_e_ALREADY_LIVE: 'Ya tienes un adelanto en curso.', a_e_PERIOD_USED: 'Esa quincena ya tiene un adelanto.',
        a_e_PERIOD_PAST: 'Esa quincena ya pasó.', a_e_DISPUTED: 'Avisaste que esa quincena no es la tuya: tu empresa tiene que revisarla.', a_e_NOT_FOUND: 'Eso ya no existe. Se actualizó la pantalla.',
        a_e_STATE: 'Ese adelanto ya cambió. Se actualizó la pantalla.', a_e_IN_USE: 'Esa quincena ya tiene un adelanto.', a_e_NOTE: 'El aviso es muy largo (hasta 140 letras).',
        // Modo ayuda
        m_adv_pick: 'Abre la pantalla para elegir cuánto adelantar.', m_adv_pick_e: 'Para pedir $1,000 de tu quincena.', m_adv_back: 'Regresa un paso.', m_adv_back_e: 'De «Revisa y confirma» a elegir el monto, o de elegir el monto a tu oferta.',
        m_adv_vista: 'Cambia cómo ves los montos: Pestañas, Tarjetas o Botones. Se guarda en tu cuenta.', m_adv_vista_e: 'Si prefieres ver cada monto con su costo, usa Tarjetas.', m_adv_vpick: 'Escoge cómo quieres ver los montos.', m_adv_vpick_e: 'Tarjetas viene marcada de fábrica.',
        m_adv_vok: 'Guarda tu elección y sigue.', m_adv_vok_e: 'Después la cambias con los tres íconos de arriba.', m_adv_amt: 'Escoge este monto para tu adelanto.', m_adv_amt_e: 'Con $900 verás su costo y el total que se descuenta.',
        m_adv_other: 'Te deja escribir un monto que no está en la lista.', m_adv_other_e: 'Para pedir $750 en lugar de $900.',
        m_adv_tab: 'Cambia entre el monto y el resumen del costo.', m_adv_tab_e: 'Para ver cuánto se te descontará.', m_adv_continue: 'Pasa a «Revisa y confirma».', m_adv_continue_e: 'Ahí pones tu PIN para pedir el adelanto.',
        m_adv_ack: 'Es tu autorización por escrito para que tu empresa descuente el adelanto.', m_adv_ack_e: 'Sin marcarla no se puede pedir.', m_adv_cancel: 'Cancela tu pedido mientras tu empresa no lo apruebe.', m_adv_cancel_e: 'Si te equivocaste de monto.',
        m_adv_wrong: 'Avisa a tu empresa que la quincena que confirmó no es la tuya.', m_adv_wrong_e: 'Si el neto está mal.', m_adv_reload: 'Intenta cargar la pantalla otra vez.', m_adv_reload_e: 'Cuando no había señal.',
    },
    en: {
        a_tab: 'Payroll advance', a_info: 'This is an advance between you and your employer. This app does not lend or move money: your employer gives it to you and deducts it from your pay.',
        a_none: 'Your employer has not confirmed your pay yet. Ask Human Resources to confirm it.', a_disputed: 'You said this pay period is not yours. Your employer will review it; meanwhile you cannot request an advance with it.',
        a_paydate: 'Paid on', a_cost_val: '{n}% of the advance, one payment',
        a_ask: 'How much do you need? (in pesos)', a_hint: 'From {min} to {max}, in multiples of {step}.', a_q_adv: 'Advance', a_q_cost: 'Cost', a_q_when: 'from your pay of {date}',
        a_auth: 'I authorize my employer to deduct the advance and its cost from my pay of {date}. Without your written authorization it cannot be deducted. [POR CONFIRMAR con abogado]',
        a_pin: 'Your PIN', a_pin_hint: 'To confirm it is you.', a_send: 'Request my advance', a_busy: 'Sending…', a_sent: 'You requested your advance. Your employer will review it.',
        a_below_min: 'With your pay, the most you can advance ({cap}) is below the minimum ({min}).',
        a_wrong: 'My pay is not that', a_wrong_title: 'Say your pay is not that', a_wrong_text: 'Your employer will see your notice and review it. Meanwhile you will not be able to request an advance with that pay.',
        a_wrong_note: 'If you want, tell them what is wrong (optional)', a_wrong_send: 'Tell my employer', a_wrong_done: 'Done, we told your employer.', a_close: 'Close', a_back: 'Back',
        a_mine: 'My advance in progress', a_when: 'Requested on {when}', a_n_requested: 'Waiting for your employer to approve it. You can cancel it while it stays like this.',
        a_n_approved: 'Your employer approved it and will deduct {total} from your pay of {date}.', a_n_deducted: 'Your employer marked the deduction as applied to your pay of {date}.', a_n_rejected: 'Your employer did not approve it.',
        a_reason: 'Reason: {text}', a_n_cancelled: 'You cancelled this advance.', a_st_requested: 'Requested', a_st_approved: 'Approved by your employer', a_st_deducted: 'Deduction applied', a_st_rejected: 'Rejected', a_st_cancelled: 'Cancelled',
        a_cancel: 'Cancel my request', a_cancel_ask: 'Cancel your request for {amount}?', a_cancel_yes: 'Yes, cancel', a_cancel_no: 'No', a_cancelled: 'Request cancelled.', a_history: 'My previous advances', a_empty: 'Your employer has not signed you up to request advances yet.',
        a_legal: 'This is an advance of your pay between you and your employer: this app does not lend or move money. Payroll deductions have labor rules and can only be made with your written authorization [POR CONFIRMAR con abogado].',
        a_total_word: 'Total',
        a_hero_k: 'Your offer', a_hero_ex: 'example', a_hero_up: 'Up to {n}', a_hero_sub: 'with your pay confirmed by {biz}', a_hero_amount: 'Amount', a_hero_when: 'Deducted on', a_hero_cost: 'Cost',
        a_hero_cta: 'Request my advance', a_hero_note: 'Subject to your employer’s approval. SGN does not lend or move money.',
        a_meter_title: 'Your pay', a_meter_sub: 'Confirmed by {biz} · paid on {date}', a_meter_cap: 'Maximum advance ({n} %)', a_meter_net: 'Your pay (net)', a_meter_aria: 'You can advance {cap} of your pay of {net}',
        a_pick_title: 'Request an advance', a_review_title: 'Review and confirm', a_pick_info: '{biz} · deducted from your pay of {date}',
        a_vw_label: 'How you see your advance', a_vw_tabs: 'Tabs', a_vw_cards: 'Cards', a_vw_chips: 'Buttons', a_vw_ask: 'How do you want to see your advances and loans?', a_vw_ask_sub: 'It is one choice for both. Pick whichever is easiest for you; you can change it any time with the three icons at the top.',
        a_vw_tabs_d: 'One tab for the amount and another for the cost summary.', a_vw_cards_d: 'Each amount with its cost and its total.', a_vw_chips_d: 'The amounts as buttons and one big summary.', a_vw_rec: 'Recommended', a_vw_ok: 'Done', a_vw_saved_off: 'Your choice could not be saved; it is used for now.',
        a_tab_amount: 'Amount', a_tab_sum: 'Summary', a_q_amount: 'How much do you need?', a_q_amount_sub: 'From {min} to {max}, in multiples of {step}.', a_limit_big: 'You can advance up to {n}', a_limit_sub: 'Pick an amount: you will see its cost and what is deducted.',
        a_will_ask: 'You will request', a_will_sub: 'Cost {c} · deducted on {date}', a_change: 'Change', a_other_amt: 'Type another amount', a_other_hide: 'Show the suggested amounts',
        a_card_cost: 'Cost {n}', a_card_total: 'Total', a_badge_cheap: 'Costs less', a_badge_max: 'The most', a_continue: 'Continue', a_continue_n: 'Continue with {n}', a_next_sum: 'Next: see the cost',
        a_big_total: 'Total deducted', a_big_sub: 'Advance {a} + cost {c} · from your pay of {date}', a_pick_sum: 'What you will request', a_amt_group: 'Amounts',
        a_risk: 'An advance is deducted from your pay: ask only for what you can do without on that day.',
        a_ring_step: 'Step {n} of {c}', a_ring_aria: 'Your advance tracking', a_stp_requested: 'Requested', a_stp_approved: 'Approved', a_stp_deducted: 'Deducted',
        a_e_ADV_OFF: 'Payroll advance is not available right now.', a_e_ACK: 'Check the authorization box.', a_e_PIN: 'Enter your PIN (4 to 6 digits).', a_e_BAD_PIN: 'Wrong PIN.', a_e_BAD_PIN_LEFT: 'Wrong PIN. {n} attempts left.',
        a_e_AMOUNT: 'Enter an amount in whole pesos, greater than zero.', a_e_AMOUNT_STEP: 'The amount goes in multiples of {n}.', a_e_AMOUNT_MIN: 'The minimum is {n}.', a_e_AMOUNT_CAP: 'The most you can advance with your pay is {n}.',
        a_e_CAP_BELOW_MIN: 'With your pay, the most you can advance is below the minimum.', a_e_ALREADY_LIVE: 'You already have an advance in progress.', a_e_PERIOD_USED: 'That pay already has an advance.',
        a_e_PERIOD_PAST: 'That pay period has already passed.', a_e_DISPUTED: 'You said that pay is not yours: your employer has to review it.', a_e_NOT_FOUND: 'That no longer exists. The screen was updated.',
        a_e_STATE: 'That advance already changed. The screen was updated.', a_e_IN_USE: 'That pay already has an advance.', a_e_NOTE: 'The notice is too long (up to 140 letters).',
        m_adv_pick: 'Opens the screen to pick how much to advance.', m_adv_pick_e: 'To request $1,000 of your pay.', m_adv_back: 'Goes back one step.', m_adv_back_e: 'From «Review and confirm» back to picking the amount, or from picking back to your offer.',
        m_adv_vista: 'Changes how you see the amounts: Tabs, Cards or Buttons. It is saved in your account.', m_adv_vista_e: 'If you prefer each amount with its cost, use Cards.', m_adv_vpick: 'Pick how you want to see the amounts.', m_adv_vpick_e: 'Cards comes preselected.',
        m_adv_vok: 'Saves your choice and continues.', m_adv_vok_e: 'You can change it later with the three icons at the top.', m_adv_amt: 'Picks this amount for your advance.', m_adv_amt_e: 'With $900 you will see its cost and the total deducted.',
        m_adv_other: 'Lets you type an amount that is not on the list.', m_adv_other_e: 'To ask for $750 instead of $900.',
        m_adv_tab: 'Switches between the amount and the cost summary.', m_adv_tab_e: 'To see how much will be deducted.', m_adv_continue: 'Goes to «Review and confirm».', m_adv_continue_e: 'There you enter your PIN to request the advance.',
        m_adv_ack: 'It is your written authorization for your employer to deduct the advance.', m_adv_ack_e: 'Without checking it you cannot request.', m_adv_cancel: 'Cancels your request while your employer has not approved it.', m_adv_cancel_e: 'If you picked the wrong amount.',
        m_adv_wrong: 'Tells your employer that the pay they confirmed is not yours.', m_adv_wrong_e: 'If the net amount is wrong.', m_adv_reload: 'Tries to load the screen again.', m_adv_reload_e: 'When there was no signal.',
    },
};
const ICON_WALLET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M16.5 14.5h.01"/></svg>';
const STEP_FALLBACK = 50;
const VIEWS = ['tabs', 'cards', 'chips'];
const STEP_OF = { requested: 1, approved: 2, deducted: 3 }; // los 3 pasos REALES del anillo (no es un porcentaje inventado)
const STEP_KEYS = ['requested', 'approved', 'deducted'];
const RING_STEPS = 3;
const svg = (inner) => `<svg class="mi-ln-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const I_BACK = svg('<path d="M15 5l-7 7 7 7"/>');
const I_VIEW = {
    tabs: svg('<rect x="3" y="5" width="8" height="4" rx="1.5"/><rect x="13" y="5" width="8" height="4" rx="1.5"/><rect x="3" y="12" width="18" height="7" rx="2"/>'),
    cards: svg('<rect x="3" y="4" width="18" height="4.5" rx="1.5"/><rect x="3" y="10" width="18" height="4.5" rx="1.5"/><rect x="3" y="16" width="18" height="4.5" rx="1.5"/>'),
    chips: svg('<rect x="2.5" y="8" width="5.5" height="8" rx="1.5"/><rect x="9.25" y="8" width="5.5" height="8" rx="1.5"/><rect x="16" y="8" width="5.5" height="8" rx="1.5"/>'),
};
// Arcos de círculo: 0° = arriba y crece hacia la derecha (como las manecillas del reloj)
const polar = (cx, cy, r, deg) => { const a = (deg * Math.PI) / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
const arcPath = (cx, cy, r, a0, a1) => { const [x0, y0] = polar(cx, cy, r, a0); const [x1, y1] = polar(cx, cy, r, a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };

window.MiAdv = function MiAdv(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const freshForm = () => ({ confirmationId: 0, amount: '', ack: false, pin: '', error: '', busy: false });
    // pick.screen: home (la oferta) → pick (elegir el monto, en la vista que escogió la persona) → confirm (revisar, autorización y PIN)
    const freshPick = () => ({ screen: 'home', tab: 'amount', other: false });
    const A = { on: false, data: null, error: '', seq: 0, form: freshForm(), pick: freshPick(), vista: '', wrongNote: '' };
    const adv = () => (S.me && S.me.opportunities && S.me.opportunities.advance) || null;
    const visible = () => !!(adv() && adv().visible);
    const active = () => A.on && visible();
    const money = (n) => `$${Number(n).toLocaleString(H.locale())}`;
    const payText = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const whenText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
    // La vista que la persona escogió (guardada en su cuenta, la misma de Préstamos); sin escoger, «Tarjetas»
    const viewMode = () => { const v = A.vista || (A.data && A.data.prefs && A.data.prefs.view) || ''; return VIEWS.includes(v) ? v : 'cards'; };
    const hasChosenView = () => !!(A.vista || (A.data && A.data.prefs && A.data.prefs.view));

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
    function reset() { A.on = false; A.data = null; A.error = ''; A.form = freshForm(); A.pick = freshPick(); A.vista = ''; A.wrongNote = ''; A.seq += 1; }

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
            if (A.data === null) A.data = { workplaces: [], current: null, history: [], settings: {}, prefs: { view: '' } };
            A.error = e && e.code === 'OFFLINE' ? T('offline') : T('o_loading_err');
        }
        if (active() && S.tab === 'opp' && !S.view && !S.modal) H.render();
    }
    function enter() { A.on = true; A.form = freshForm(); A.pick = freshPick(); load(); }

    // Las dos secciones de Oportunidades: lo que mi-opp.js pinta debajo del título. Sin el servicio de adelanto, la barra de siempre (solo «Invertir»)
    function tabs(current) {
        const one = (id, label) => `<button type="button" class="mi-opp-tab${current === id ? ' on' : ''}" data-act="adv-section" data-id="${id}" ${current === id ? 'aria-current="true"' : ''}>${esc(label)}</button>`;
        return `<div class="mi-opp-tabs" role="group">${one('invest', T('o_invest'))}${one('adv', T('a_tab'))}</div>`;
    }

    // ---- lo que se puede pedir (el tope lo calculó el servidor con lo que confirmó la empresa: aquí solo se escoge y se enseña) ----
    const rowOf = (label, value) => `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
    const statusChip = (status) => `<span class="mi-adv-chip ${esc(status)}">${esc(T(`a_st_${status}`))}</span>`;
    // La quincena confirmada sobre la que se está pidiendo (la persona puede trabajar en más de un negocio)
    const wpOfForm = (d) => (d ? d.workplaces.find((w) => w.state === 'confirmed' && w.confirmation && String(w.confirmation.id) === String(A.form.confirmationId)) || null : null);
    const canAsk = (d, wp) => !!(wp && wp.state === 'confirmed' && !d.current && wp.confirmation.maxPesos >= d.settings.minPesos);
    const costOf = (d, amount) => Math.round((amount * d.settings.costBp) / 10000);
    // Los montos sugeridos: el mínimo, el máximo y tres en medio (a cuartos del máximo, en múltiplos de $100 si se puede)
    function presets(d, max) {
        const s = d.settings; const min = s.minPesos;
        if (max < min) return [];
        const unit = max >= 1000 && 100 % s.stepPesos === 0 ? 100 : s.stepPesos;
        const set = new Set([min, max]);
        [0.25, 0.5, 0.75].forEach((f) => { const v = Math.floor((max * f) / unit) * unit; if (v > min && v < max) set.add(v); });
        return [...set].sort((a, b) => a - b);
    }
    // El formulario siempre apunta a una quincena que existe y a un monto que alcanza (el mínimo, lo más prudente)
    function ensureForm(d, wp) {
        const f = A.form; const c = wp.confirmation;
        if (String(f.confirmationId) !== String(c.id)) { f.confirmationId = c.id; f.amount = ''; }
        if (f.amount && Number(f.amount) > c.maxPesos) f.amount = '';
        if (!f.amount) f.amount = String(d.settings.minPesos);
    }
    // Lo que se puede revisar sin preguntar al servidor (forma del monto, múltiplos, mínimo y máximo)
    function localCheck(d, wp) {
        const f = A.form; const s = d.settings; const c = wp.confirmation;
        if (!/^\d{1,7}$/.test(f.amount) || !Number(f.amount)) return { none: true };
        const amount = Number(f.amount);
        if (amount % s.stepPesos !== 0) return { msg: T('a_e_AMOUNT_STEP', { n: money(s.stepPesos) }) };
        if (amount < s.minPesos) return { msg: T('a_e_AMOUNT_MIN', { n: money(s.minPesos) }) };
        if (amount > c.maxPesos) return { msg: T('a_e_AMOUNT_CAP', { n: money(c.maxPesos) }) };
        return { ok: true, amount, cost: costOf(d, amount) };
    }
    const sumBox = (d, wp, chk) => `<div class="mi-ln-sum">${rowOf(T('a_q_adv'), money(chk.amount))}${rowOf(T('a_q_cost'), money(chk.cost))}<div class="hl"><span>${esc(T('a_big_total'))}<small>${esc(T('a_q_when', { date: payText(wp.confirmation.payDate) }))}</small></span><b>${esc(money(chk.amount + chk.cost))}</b></div></div>`;
    const goBtn = (label, act, ok, data) => `<button type="button" class="mi-ln-go" data-act="${act}" ${data || ''} ${ok ? '' : 'disabled'}>${esc(label)}</button>`;

    // ---- pantalla 1: tu oferta y tu quincena ----
    function heroHtml(d, wp) {
        const c = wp.confirmation; const s = d.settings;
        return `<section class="mi-ln-hero" aria-label="${esc(T('a_hero_k'))}"><span class="k">${esc(T('a_hero_k'))}<em>${esc(T('a_hero_ex'))}</em></span>
            <div><span class="big">${esc(T('a_hero_up', { n: money(c.maxPesos) }))}</span><span class="sub">${esc(T('a_hero_sub', { biz: wp.businessName }))}</span></div>
            <div class="rows">${rowOf(T('a_hero_amount'), `${money(s.minPesos)} – ${money(c.maxPesos)}`)}${rowOf(T('a_hero_when'), payText(c.payDate))}${rowOf(T('a_hero_cost'), T('a_cost_val', { n: s.costPct }))}</div>
            <button type="button" class="mi-ln-cta" data-act="adv-pick" data-id="${esc(c.id)}">${esc(T('a_hero_cta'))}</button></section>
            <p class="mi-ln-note">${esc(T('a_hero_note'))}</p>`;
    }
    // Tu quincena en una barra: la parte llena es lo que se puede adelantar (el tope que calculó el servidor)
    function meterCard(d, wp, belowMin) {
        const c = wp.confirmation; const s = d.settings;
        const pct = c.netPesos > 0 ? Math.min(100, Math.max(2, Math.round((c.maxPesos / c.netPesos) * 100))) : 0;
        return `<section class="mi-card"><div class="mi-card-title"><h2>${esc(T('a_meter_title'))}</h2></div><p class="mi-muted" style="margin:0">${esc(T('a_meter_sub', { biz: wp.businessName, date: payText(c.payDate) }))}</p>
            <div class="mi-adv-meter" role="img" aria-label="${esc(T('a_meter_aria', { cap: money(c.maxPesos), net: money(c.netPesos) }))}"><i style="width:${pct}%"></i></div>
            <div class="mi-adv-meter-l"><span><b>${esc(money(c.maxPesos))}</b>${esc(T('a_meter_cap', { n: s.capPct }))}</span><span><b>${esc(money(c.netPesos))}</b>${esc(T('a_meter_net'))}</span></div>
            ${belowMin ? `<p class="mi-note" style="margin:0">${esc(T('a_below_min', { cap: money(c.maxPesos), min: money(s.minPesos) }))}</p>` : ''}
            <button type="button" class="mi-btn small ghost" data-act="adv-wrong-ask" data-id="${esc(c.id)}">${esc(T('a_wrong'))}</button></section>`;
    }
    function workplaceCards(d, wp) {
        if (wp.state === 'none') return `<section class="mi-card"><h2>${esc(wp.businessName)}</h2><p class="mi-note" style="margin:0">${esc(T('a_none'))}</p></section>`;
        if (wp.state === 'disputed') return `<section class="mi-card"><h2>${esc(wp.businessName)}</h2><p class="mi-note" style="margin:0">${esc(T('a_disputed'))}</p></section>`;
        const below = wp.confirmation.maxPesos < d.settings.minPesos;
        return `${below ? '' : heroHtml(d, wp)}${meterCard(d, wp, below)}`;
    }

    // ---- pantalla 2: elegir el monto (tres vistas a escoger: Pestañas, Tarjetas, Botones) ----
    const barHtml = (title, backAct, withViews) => `<div class="mi-ln-bar"><button type="button" class="mi-ln-back" data-act="${backAct}" aria-label="${esc(T('a_back'))}">${I_BACK}</button><h1>${esc(title)}</h1>${withViews ? viewSwitch() : ''}</div>`;
    function viewSwitch() {
        const cur = viewMode();
        return `<div class="mi-ln-vw" role="group" aria-label="${esc(T('a_vw_label'))}">${VIEWS.map((v) => `<button type="button" class="${cur === v ? 'on' : ''}" data-act="adv-vista" data-v="${v}" aria-pressed="${cur === v}" aria-label="${esc(T(`a_vw_${v}`))}" title="${esc(T(`a_vw_${v}`))}">${I_VIEW[v]}</button>`).join('')}</div>`;
    }
    const segHtml = () => `<div class="mi-ln-seg" role="tablist">${['amount', 'sum'].map((t) => `<button type="button" role="tab" class="${A.pick.tab === t ? 'on' : ''}" aria-selected="${A.pick.tab === t}" data-act="adv-tab" data-t="${t}">${esc(T(`a_tab_${t}`))}</button>`).join('')}</div>`;
    // «Escribir otro monto»: el campo vive fuera de lo que se repinta al escribir, para no perder el cursor
    function otherField(d, wp) {
        const f = A.form; const s = d.settings;
        const input = A.pick.other
            ? `<div class="mi-field mi-ln-other"><label for="mi-adv-amount">${esc(T('a_ask'))}</label><input id="mi-adv-amount" class="mi-opp-big" type="text" inputmode="numeric" autocomplete="off" maxlength="7" value="${esc(f.amount)}"><span class="mi-muted">${esc(T('a_hint', { min: money(s.minPesos), max: money(wp.confirmation.maxPesos), step: money(s.stepPesos) }))}</span></div>`
            : '';
        return `<button type="button" class="mi-ln-link" data-act="adv-other">${esc(T(A.pick.other ? 'a_other_hide' : 'a_other_amt'))}</button>${input}`;
    }
    function chipsHtml(d, wp) {
        const f = A.form;
        return `<div class="mi-ln-q">${esc(T('a_q_amount'))}<small>${esc(T('a_q_amount_sub', { min: money(d.settings.minPesos), max: money(wp.confirmation.maxPesos), step: money(d.settings.stepPesos) }))}</small></div>
            <div class="mi-ln-chips" role="group" aria-label="${esc(T('a_amt_group'))}">${presets(d, wp.confirmation.maxPesos).map((v) => { const on = String(v) === f.amount; return `<button type="button" class="mi-ln-chip2${on ? ' on' : ''}" data-act="adv-amt" data-v="${v}" aria-pressed="${on}">${esc(money(v))}</button>`; }).join('')}</div>`;
    }
    // La vista «Tarjetas»: cada monto con su costo y su total del MISMO tamaño; «Cuesta menos» al más chico y «Lo máximo» al más grande
    function cardsHtml(d, wp) {
        const f = A.form; const list = presets(d, wp.confirmation.maxPesos);
        const cards = list.map((v, i) => {
            const on = String(v) === f.amount;
            const badge = list.length > 1 ? (i === 0 ? `<em class="bd">${esc(T('a_badge_cheap'))}</em>` : i === list.length - 1 ? `<em class="bd">${esc(T('a_badge_max'))}</em>` : '') : '';
            return `<button type="button" class="mi-ln-term${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="adv-amt" data-v="${v}"><span class="rd"></span><span class="m"><b>${esc(money(v))}</b><small>${esc(T('a_card_cost', { n: money(costOf(d, v)) }))}</small>${badge}</span><span class="r"><b>${esc(money(v + costOf(d, v)))}</b><small>${esc(T('a_card_total'))}</small></span></button>`;
        }).join('');
        return `<div class="mi-ln-terms" role="radiogroup" aria-label="${esc(T('a_amt_group'))}">${cards}</div>`;
    }
    // Lo que cambia al escribir o al tocar un monto: se repinta solo esto (así no se pierde el cursor del monto)
    function liveHtml() {
        const d = A.data; const wp = wpOfForm(d); if (!wp) return '';
        const f = A.form; const vm = viewMode(); const chk = localCheck(d, wp); const c = wp.confirmation;
        const warn = chk.msg ? `<p class="mi-note" style="margin:0">${esc(chk.msg)}</p>` : '';
        const amtLine = chk.ok ? `<div class="mi-ln-amt"><small>${esc(T('a_will_ask'))}</small><b>${esc(money(chk.amount))}</b><small>${esc(T('a_will_sub', { c: money(chk.cost), date: payText(c.payDate) }))}</small></div>` : '';
        const goNow = goBtn(chk.ok ? T('a_continue_n', { n: money(chk.amount) }) : T('a_continue'), 'adv-continue', !!chk.ok);
        if (vm === 'cards') {
            const custom = chk.ok && !presets(d, c.maxPesos).includes(chk.amount); // un monto que se escribió y no está en las tarjetas: se enseña su resumen
            return `${warn}${custom ? sumBox(d, wp, chk) : ''}${goNow}`;
        }
        if (vm === 'tabs') {
            if (A.pick.tab === 'amount') return `${warn}${amtLine}${goBtn(T('a_next_sum'), 'adv-tab', !!chk.ok, 'data-t="sum"')}`;
            const row = chk.ok ? `<button type="button" class="mi-ln-amtrow" data-act="adv-tab" data-t="amount"><span>${esc(T('a_will_ask'))}</span><b>${esc(money(chk.amount))}</b><em>${esc(T('a_change'))}</em></button>` : '';
            return `${warn}${row}${chk.ok ? sumBox(d, wp, chk) : ''}${goNow}`;
        }
        // chips (Botones): los montos en botones y un solo resumen grande con el total
        const big = chk.ok ? `<div class="mi-ln-amt"><small>${esc(T('a_big_total'))}</small><b>${esc(money(chk.amount + chk.cost))}</b><small>${esc(T('a_big_sub', { a: money(chk.amount), c: money(chk.cost), date: payText(c.payDate) }))}</small></div>` : '';
        return `${warn}${big}${goNow}`;
    }
    // Lo que se escoge (los montos): se repinta con cada toque, pero no mientras se escribe
    function amountHtml(d, wp) {
        const vm = viewMode();
        if (vm === 'cards') return `<div class="mi-ln-big">${esc(T('a_limit_big', { n: money(wp.confirmation.maxPesos) }))}<small>${esc(T('a_limit_sub'))}</small></div>${cardsHtml(d, wp)}${otherField(d, wp)}`;
        if (vm === 'tabs') return `${segHtml()}${A.pick.tab === 'amount' ? `${chipsHtml(d, wp)}${otherField(d, wp)}` : ''}`;
        return `${chipsHtml(d, wp)}${otherField(d, wp)}`;
    }
    const paintLive = () => { const box = document.getElementById('mi-adv-live'); if (box && A.data) box.innerHTML = liveHtml(); };
    function pickView(d, wp) {
        ensureForm(d, wp);
        const c = wp.confirmation;
        const info = `<p class="mi-muted" style="margin:0">${esc(T('a_pick_info', { biz: wp.businessName, date: payText(c.payDate) }))} · ${esc(T('a_cost_val', { n: d.settings.costPct }))}</p>`;
        return `${barHtml(T('a_pick_title'), 'adv-back-home', true)}<div class="mi-ln-flow-body">${info}${amountHtml(d, wp)}<div id="mi-adv-live" aria-live="polite">${liveHtml()}</div></div>`;
    }

    // ---- pantalla 3: revisar y confirmar (autorización y PIN) ----
    function confirmView(d, wp) {
        const f = A.form; const chk = localCheck(d, wp); const c = wp.confirmation;
        if (!chk.ok) return '';
        return `${barHtml(T('a_review_title'), 'adv-back-pick', false)}<form class="mi-adv-form mi-ln-flow-body" id="mi-adv-form" novalidate>
            <div class="mi-ln-q">${esc(T('a_pick_sum'))}<small>${esc(wp.businessName)} · ${esc(T('a_paydate'))} ${esc(payText(c.payDate))}</small></div>
            ${sumBox(d, wp, chk)}
            <label class="mi-opp-chk"><input type="checkbox" id="mi-adv-ack" data-act="adv-ack" ${f.ack ? 'checked' : ''}><span>${esc(T('a_auth', { date: payText(c.payDate) }))}</span></label>
            <div class="mi-field"><label for="mi-adv-pin">${esc(T('a_pin'))}</label><input id="mi-adv-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" value="${esc(f.pin)}"><span class="mi-muted">${esc(T('a_pin_hint'))}</span></div>
            <p class="mi-ln-risk">${esc(T('a_risk'))}</p>
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-ln-go" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'a_busy' : 'a_send'))}</button></form>`;
    }

    // ---- un adelanto (el vigente con su anillo de 3 pasos; los anteriores, resumidos) ----
    function requestNote(r) {
        if (r.status === 'approved') return T('a_n_approved', { total: money(r.totalPesos), date: payText(r.payDate) });
        if (r.status === 'deducted') return T('a_n_deducted', { date: payText(r.payDate) });
        if (r.status === 'rejected') return `${T('a_n_rejected')}${r.rejectReason ? ` ${T('a_reason', { text: r.rejectReason })}` : ''}`;
        if (r.status === 'cancelled') return T('a_n_cancelled');
        return T('a_n_requested');
    }
    // El anillo: un tramo por paso REAL (Pedido → Aprobado → Descontado). Nunca un porcentaje inventado.
    function ringHtml(r) {
        const step = STEP_OF[r.status] || 0; if (!step) return '';
        const R = 76; const gap = 20; const seg = (360 - gap * RING_STEPS) / RING_STEPS; let drawn = '';
        for (let i = 0; i < RING_STEPS; i += 1) { const a0 = i * (seg + gap) + gap / 2; drawn += `<path d="${arcPath(90, 90, R, a0, a0 + seg)}" class="${i < step ? 'on' : ''}"/>`; }
        const list = STEP_KEYS.map((k, i) => `<li class="${i + 1 < step ? 'done' : ''}${i + 1 === step ? ' now' : ''}"${i + 1 === step ? ' aria-current="step"' : ''}>${esc(T(`a_stp_${k}`))}</li>`).join('');
        return `<div class="mi-ln-ring" role="img" aria-label="${esc(`${T('a_ring_aria')}: ${T('a_ring_step', { n: step, c: RING_STEPS })}`)}"><svg viewBox="0 0 180 180" aria-hidden="true">${drawn}</svg><div class="ct"><b>${step}/${RING_STEPS}</b><small>${esc(T(`a_stp_${r.status}`))}</small></div></div><ol class="mi-ln-stps">${list}</ol>`;
    }
    function requestCard(r, mine) {
        const tracking = mine && !!STEP_OF[r.status];
        return `<section class="mi-card mi-adv-req"><div class="mi-card-title"><h2>${esc(mine ? T('a_mine') : r.businessName)}</h2>${statusChip(r.status)}</div>
            ${mine ? `<p class="mi-muted" style="margin:0">${esc(r.businessName)} · ${esc(T('a_when', { when: whenText(r.requestedAt) }))}</p>` : `<p class="mi-muted" style="margin:0">${esc(T('a_when', { when: whenText(r.requestedAt) }))}</p>`}
            ${tracking ? ringHtml(r) : ''}
            <p class="mi-note" style="margin:0">${esc(requestNote(r))}</p>
            <div class="mi-sum">${rowOf(T('a_q_adv'), money(r.amountPesos))}${rowOf(T('a_q_cost'), money(r.costPesos))}${rowOf(T('a_total_word'), money(r.totalPesos))}${rowOf(T('a_paydate'), payText(r.payDate))}</div>
            ${r.canCancel ? `<button type="button" class="mi-btn small danger" data-act="adv-cancel-ask" data-id="${esc(r.id)}">${esc(T('a_cancel'))}</button>` : ''}</section>`;
    }

    // ---- la pantalla ----
    function homeBody(d) {
        const cards = [];
        if (A.error) cards.push(`<p class="mi-err" role="alert">${esc(A.error)}</p><button type="button" class="mi-btn block" data-act="adv-reload">${esc(T('o_retry'))}</button>`);
        if (d.current) cards.push(requestCard(d.current, true));
        else d.workplaces.forEach((wp) => cards.push(workplaceCards(d, wp)));
        if (!d.workplaces.length && !d.current) cards.push(`<p class="mi-empty">${esc(T('a_empty'))}</p>`);
        if (d.history && d.history.length) cards.push(`<h2 class="mi-adv-h">${esc(T('a_history'))}</h2>${d.history.map((r) => requestCard(r, false)).join('')}`);
        return cards.join('');
    }
    function view() {
        const d = A.data;
        const legal = `<p class="mi-opp-legal">${esc(T('a_legal'))}</p>`;
        const head = `<h1>${esc(T('o_title'))}</h1>${H.sectionTabs ? H.sectionTabs('adv') : tabs('adv')}<p class="mi-note">${esc(T('a_info'))}</p>`;
        if (d === null) return `<main class="mi-main mi-opp mi-adv">${head}<p class="mi-muted">${esc(T('loading'))}</p>${legal}</main>`;
        const wp = wpOfForm(d);
        if (A.pick.screen !== 'home' && !canAsk(d, wp)) A.pick = freshPick(); // algo cambió (ya hay un adelanto, la quincena se avisó como equivocada…): se vuelve a la oferta
        if (A.pick.screen === 'confirm') {
            const cv = confirmView(d, wp);
            if (cv) return `<main class="mi-main mi-opp mi-adv mi-ln-flow">${cv}${legal}</main>`;
            A.pick.screen = 'pick';
        }
        if (A.pick.screen === 'pick') return `<main class="mi-main mi-opp mi-adv mi-ln-flow">${pickView(d, wp)}${legal}</main>`;
        return `<main class="mi-main mi-opp mi-adv">${head}${homeBody(d)}${legal}</main>`;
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
        if (m.type === 'adv-view') { // la primera vez: ¿cómo quieres ver tus adelantos y préstamos?
            const sel = VIEWS.includes(m.sel) ? m.sel : 'cards';
            const opt = (v) => `<button type="button" class="mi-ln-vopt${sel === v ? ' on' : ''}" role="radio" aria-checked="${sel === v}" data-act="adv-view-sel" data-v="${v}"><span class="ic">${I_VIEW[v]}</span><span class="tx"><b>${esc(T(`a_vw_${v}`))}${v === 'cards' ? `<em>${esc(T('a_vw_rec'))}</em>` : ''}</b><small>${esc(T(`a_vw_${v}_d`))}</small></span></button>`;
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-adv-modal" role="dialog" aria-modal="true" aria-labelledby="mi-adv-vt"><h2 id="mi-adv-vt">${esc(T('a_vw_ask'))}</h2><p class="mi-muted" style="margin:0">${esc(T('a_vw_ask_sub'))}</p><div class="mi-ln-vopts" role="radiogroup" aria-labelledby="mi-adv-vt">${VIEWS.map(opt).join('')}</div><div class="row"><button type="button" class="mi-ln-go" data-act="adv-view-ok">${esc(T('a_vw_ok'))}</button></div></div></div>`;
        }
        return '';
    }

    // ---- acciones ----
    function checkForm(d, wp) {
        const f = A.form;
        const c = localCheck(d, wp);
        if (c.none) return T('a_e_AMOUNT');
        if (c.msg) return c.msg;
        if (!f.ack) return T('a_e_ACK');
        if (!/^\d{4,6}$/.test(f.pin)) return T('a_e_PIN');
        return '';
    }
    async function send() {
        const d = A.data; const wp = wpOfForm(d);
        if (!wp) return;
        const f = A.form;
        f.error = checkForm(d, wp);
        if (f.error) { H.render(); return; }
        f.busy = true; H.render();
        try {
            const out = await H.api('POST', '/adv/request', { confirmationId: wp.confirmation.id, amount: f.amount, ack: f.ack, pin: f.pin });
            A.data = { ...A.data, ...out }; A.form = freshForm(); A.pick = freshPick();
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
        try { const out = await H.api('POST', `/adv/${encodeURIComponent(id)}/cancel`); A.data = { ...A.data, ...out }; A.form = freshForm(); A.pick = freshPick(); H.toast(T('a_cancelled')); H.render(); }
        catch (e) { if (!bad(e)) { H.toast(errText(e)); H.render(); await load(); } }
    }
    async function wrong(id) {
        const input = document.getElementById('mi-adv-note');
        const note = input ? input.value : '';
        S.modal = null; A.wrongNote = '';
        try { const out = await H.api('POST', '/adv/dispute', { confirmationId: Number(id), note }); A.data = { ...A.data, ...out }; H.toast(T('a_wrong_done')); H.render(); }
        catch (e) { if (!bad(e)) { H.toast(errText(e)); H.render(); await load(); } }
    }
    // La vista que escoge la persona se guarda en su cuenta; si no se puede guardar (sin señal) se usa igual por ahora
    async function saveView(v) {
        A.vista = v;
        try { const out = await H.api('POST', '/adv/view', { view: v }); if (A.data) A.data = { ...A.data, prefs: out.prefs || { view: v } }; }
        catch (e) { if (!bad(e, true)) H.toast(T('a_vw_saved_off')); }
    }
    function goPick(id) {
        const d = A.data; if (!d) return;
        const wp = d.workplaces.find((w) => w.state === 'confirmed' && w.confirmation && String(w.confirmation.id) === String(id));
        if (!canAsk(d, wp)) return;
        A.form.confirmationId = wp.confirmation.id; // (ensureForm cuida el monto: si cambió de quincena, vuelve al mínimo)
        A.pick = { ...freshPick(), screen: 'pick' }; ensureForm(d, wp); H.render(); window.scrollTo(0, 0);
    }
    async function click(act, el) {
        if (act === 'adv-section') {
            const to = el.dataset.id;
            if (to === 'adv') { if (!A.on) { A.on = true; A.form = freshForm(); } A.pick = freshPick(); H.render(); await load(); } else { A.on = false; H.render(); }
            window.scrollTo(0, 0);
        }
        else if (act === 'adv-pick') { if (!hasChosenView()) { S.modal = { type: 'adv-view', sel: 'cards', id: el.dataset.id }; H.render(); } else goPick(el.dataset.id); }
        else if (act === 'adv-view-sel') { if (S.modal && S.modal.type === 'adv-view' && VIEWS.includes(el.dataset.v)) { S.modal = { ...S.modal, sel: el.dataset.v }; H.render(); } }
        else if (act === 'adv-view-ok') { const m = S.modal; const v = m && m.type === 'adv-view' && VIEWS.includes(m.sel) ? m.sel : 'cards'; const id = m ? m.id : ''; S.modal = null; await saveView(v); goPick(id); }
        else if (act === 'adv-vista') { if (VIEWS.includes(el.dataset.v) && el.dataset.v !== viewMode()) { A.pick.tab = 'amount'; A.vista = el.dataset.v; H.render(); await saveView(el.dataset.v); } }
        else if (act === 'adv-back-home') { A.pick = freshPick(); H.render(); window.scrollTo(0, 0); }
        else if (act === 'adv-back-pick') { A.pick.screen = 'pick'; A.form.error = ''; H.render(); window.scrollTo(0, 0); }
        else if (act === 'adv-amt') { A.form.amount = String(Number(el.dataset.v) || ''); A.pick.other = false; H.render(); }
        else if (act === 'adv-other') { A.pick.other = !A.pick.other; H.render(); if (A.pick.other) { const i = document.getElementById('mi-adv-amount'); if (i) i.focus(); } }
        else if (act === 'adv-tab') { if (['amount', 'sum'].includes(el.dataset.t)) { A.pick.tab = el.dataset.t; H.render(); window.scrollTo(0, 0); } }
        else if (act === 'adv-continue') {
            const d = A.data; const wp = wpOfForm(d); if (!wp) return;
            if (localCheck(d, wp).ok) { A.pick.screen = 'confirm'; A.form.error = ''; H.render(); window.scrollTo(0, 0); }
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
    // Al escribir el monto solo entran dígitos y lo que depende de él se repinta en su lugar (sin tocar el campo, para no perder el cursor); el PIN solo acepta números
    function input(event) {
        const t = event.target;
        if (t.id === 'mi-adv-amount') {
            t.value = t.value.replace(/\D+/g, '').slice(0, 7);
            A.form.amount = t.value; clearError();
            document.querySelectorAll('[data-act="adv-amt"][data-v]').forEach((c) => { const on = c.dataset.v === A.form.amount; c.classList.toggle('on', on); c.setAttribute(c.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-pressed', String(on)); });
            paintLive();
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
