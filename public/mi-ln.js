// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 3: PRÉSTAMOS CON UN PRESTAMISTA ALIADO (Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiLoan, y mi-app.js lo arma con lo que
// necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endLoanRoutes.js (/api/public/mi/loan/*).
//   · Es su propia pantalla («Préstamos», se abre desde su ficha de Umbral; antes iba junto a «Invertir | Adelanto» en «Oportunidades») y solo sale si el servidor dice opportunities.loan.visible en /me: los DOS interruptores de SGN abiertos. Apagado: ni se pinta.
//   · SGN NO presta ni capta dinero: el préstamo lo hace un prestamista autorizado ALIADO y esta app no mueve dinero ni confirma pagos (el equipo de SGN anota el depósito y los pagos que el aliado le reporta).
//   · Todo lo de negocio lo calcula el SERVIDOR (nivel, tope, costo total, cuota, tope por ingreso): aquí solo se enseña. El simulador pregunta al servidor (GET /loan/quote); lo que se escribe se revisa antes solo para no gastar llamadas.
//   · Privacidad: el prestamista recibe SOLO un resumen de números de ingresos (7 días, por solicitud, con consentimiento y revocable). Antes de aceptar se enseña EXACTAMENTE qué se manda y qué nunca se manda.
//   · Pedir exige la casilla de consentimiento y el PIN real. Todo texto que viene del servidor se escapa con esc(); nada de HTML en línea con datos sin escapar. El PIN solo vive en el campo mientras se escribe.
//   · DISEÑO NUEVO (Daniel, 2026-12-18): tres pantallas dentro de la sección: la OFERTA («Tu oferta» + medidor de nivel + barras de ingresos + el préstamo en curso con su anillo de 6 pasos),
//     ELEGIR (monto en botones + plazo, en la vista que cada persona escoge: Pestañas, Tarjetas o Botones; se guarda en su cuenta con POST /loan/view) y CONFIRMAR (resumen, permiso, PIN y la frase de riesgo).
//     Los costos de TODOS los plazos salen de GET /loan/quotes. El anillo cuenta pasos reales (nunca un porcentaje inventado). Los textos de este archivo llevan el prefijo l_ln_ / m_ln_ cuando podrían chocar con los de otro módulo (l_legal y l_back eran de mi-learn.js).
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
        l_ln_legal: 'SGN no presta ni capta dinero: el préstamo lo hace un prestamista autorizado aliado, con sus propias condiciones. Esta app no mueve dinero ni confirma pagos. El costo que ves es de ejemplo; la tasa y el costo anual total (CAT) reales los fija el aliado [POR CONFIRMAR con abogado].',
        l_e_LOAN_OFF: 'Los préstamos no están disponibles por ahora.', l_e_PHONE_NOT_VERIFIED: 'Verifica tu celular (en Cuenta › Seguridad) para pedir un préstamo.', l_e_VERIFY_NO_PROVIDER: 'Por ahora no se pueden pedir préstamos: la verificación del celular todavía no está lista.', l_e_ACK: 'Marca la casilla de autorización.', l_e_PIN: 'Escribe tu PIN (4 a 6 números).', l_e_BAD_PIN: 'PIN incorrecto.', l_e_BAD_PIN_LEFT: 'PIN incorrecto. Te quedan {n} intentos.',
        l_e_AMOUNT: 'Escribe un monto en pesos enteros, mayor a cero.', l_e_AMOUNT_STEP: 'El monto va en múltiplos de {n}.', l_e_AMOUNT_MIN: 'El mínimo es {n}.', l_e_AMOUNT_MAX: 'Con tu nivel y tus ingresos lo máximo para ese plazo es {n}.', l_e_AMOUNT_CAP: 'Con tu nivel lo máximo es {n}.',
        l_e_ALLY_BELOW_MIN: 'Este aliado no presta tan poco con tu nivel.', l_e_TERMS: 'Elige un plazo de la lista.', l_e_MONTHS: 'Aún no tienes los meses con ingresos que se necesitan.', l_e_INCOME_CAP: 'Con tus ingresos, lo máximo para ese plazo es {n}.', l_e_INCOME_LOW: 'Con tus ingresos no alcanza para ese plazo.',
        l_e_ALLY: 'Ese prestamista ya no está disponible. Se actualizó la pantalla.', l_e_ALREADY_LIVE: 'Ya tienes un préstamo en curso. Solo puedes tener uno a la vez.', l_e_TOO_MANY: 'Llegaste al máximo de pedidos. Escribe a soporte.',
        l_e_NOT_FOUND: 'Eso ya no existe. Se actualizó la pantalla.', l_e_STATE: 'Ese préstamo ya cambió. Se actualizó la pantalla.', l_e_NO_DATA: 'Ya no hay datos compartidos.', l_e_ALREADY_ASKED: 'Ya pediste la revisión.', l_e_DATA_GONE: 'El resumen de ingresos ya no está disponible, así que ya no se puede pedir revisión.',
        // ---- el diseño nuevo (2026-12-18): «Tu oferta», medidor de nivel, barras de ingresos, tres vistas para elegir plazo, anillo de seguimiento ----
        l_e_AMOUNT_BEST: 'Con tu nivel y tus ingresos lo máximo es {n}.', l_lock_ally: 'Tope del aliado',
        l_hero_k: 'Tu oferta', l_hero_ex: 'de ejemplo', l_hero_up: 'Hasta {n}', l_hero_sub: 'Nivel {n} de {c} · con {ally}', l_hero_amount: 'Monto', l_hero_term: 'Plazo', l_hero_cost: 'Costo', l_hero_terms_one: '{a} quincenas', l_hero_terms_range: '{a} a {b} quincenas', l_hero_cost_val: '{n} % por quincena',
        l_hero_cta: 'Pedir un préstamo', l_hero_note: 'Sujeto a la aprobación de tu aliado. SGN no presta ni mueve dinero.', l_ln_back: 'Volver', l_pick_title: 'Pedir un préstamo', l_review_title: 'Revisa y confirma',
        l_vw_label: 'Cómo ver tus préstamos', l_vw_tabs: 'Pestañas', l_vw_cards: 'Tarjetas', l_vw_chips: 'Botones', l_vw_ask: '¿Cómo quieres ver tus préstamos?', l_vw_ask_sub: 'Es una sola elección para Inversiones, Adelanto y Préstamos. Escoge la que te sea más fácil; puedes cambiarla cuando quieras con los tres íconos de arriba.',
        l_vw_tabs_d: 'Una pestaña para el monto y otra para el plazo.', l_vw_cards_d: 'Todos los plazos a la vista, con su costo total.', l_vw_chips_d: 'Los plazos en botones, en una sola fila.', l_vw_rec: 'Recomendada', l_vw_ok: 'Listo', l_vw_saved_off: 'No se pudo guardar tu elección; se usa por ahora.',
        l_tab_amount: 'Monto', l_tab_term: 'Plazo', l_q_amount: '¿Cuánto necesitas?', l_q_amount_sub: 'De {min} a {max} con tu nivel · múltiplos de {step}', l_lock_level: 'Nivel {n}', l_lock_income: 'Tu ingreso',
        l_will_ask: 'Pedirás', l_will_ask_sub: 'a {n} quincenas · {m}', l_change: 'Cambiar', l_other_amt: 'Escribir otro monto', l_other_hide: 'Ver los montos sugeridos', l_limit_big: 'Con tu nivel puedes pedir hasta {n}', l_limit_sub: 'Sin letras chiquitas: el costo total, antes de aceptar.',
        l_months_one: '1 mes', l_months_n: '{n} meses', l_term_card: '{n} quincenas', l_term_cuota: 'cada quincena', l_term_cost: 'Costo total {n}', l_term_nofit_short: 'No alcanza con tu ingreso', l_badge_cheap: 'Cuesta menos', l_badge_small: 'Cuota más chica',
        l_continue: 'Continuar', l_continue_n: 'Continuar con {n} quincenas', l_next_term: 'Siguiente: elegir plazo', l_pay_total: 'Pagas en total', l_pay_cuotas: '{n} cuotas de {c} cada quincena', l_pay_month: 'Al mes pagas {m} · máximo permitido {cap}',
        l_chip_q: 'quincenas', l_others: 'Con otros plazos pagas en total: {list}', l_others_item: '{n} quincenas → {t}', l_q_wait2: 'Calculando el costo total…', l_term_pick: 'Elige el plazo', l_pick_sum: 'Lo que pedirás',
        l_risk: 'Pedir un préstamo es un compromiso: pide solo lo que puedas pagar.', l_gauge_aria: 'Nivel {n} de {c}', l_bars_title: 'Tus últimos {n} meses', l_bar_none: 'Sin ingresos', l_inc_ok: 'Con {n} meses ya puedes pedir.',
        l_ring_step: 'Paso {n} de {c}', l_ring_left: 'Falta por pagar', l_ring_of: 'de {n}', l_ring_done: 'Pagado', l_stp_paying: 'Pagando', l_ring_aria: 'Seguimiento de tu préstamo',
        m_ln_pick: 'Abre la pantalla para elegir cuánto pedir y en cuántas quincenas.', m_ln_pick_e: 'Para pedir $1,000 en 4 quincenas.', m_ln_back: 'Regresa un paso.', m_ln_back_e: 'De «Revisa y confirma» a elegir el plazo.',
        m_ln_vista: 'Cambia cómo ves los plazos: Pestañas, Tarjetas o Botones. Tu elección se guarda en tu cuenta.', m_ln_vista_e: 'Si prefieres ver todos los plazos juntos, escoge Tarjetas.', m_ln_vpick: 'Escoge cómo quieres ver tus préstamos.', m_ln_vpick_e: 'Tarjetas: todos los plazos a la vista.', m_ln_vok: 'Guarda tu elección y sigue.', m_ln_vok_e: 'Luego puedes cambiarla con los tres íconos.',
        m_ln_amt: 'Elige cuánto pides. Los que tienen candado necesitan más nivel o más ingresos.', m_ln_amt_e: 'Tocar $1,000 para pedir mil pesos.', m_ln_other: 'Escribes tú el monto, en múltiplos de $50.', m_ln_other_e: '$1,350.',
        m_ln_tab: 'Cambia entre elegir el monto y elegir el plazo.', m_ln_tab_e: 'De Monto a Plazo.', m_ln_term: 'Elige en cuántas quincenas pagas. Cada plazo muestra su cuota y su costo total.', m_ln_term_e: '4 quincenas: pagas cada 15 días durante 2 meses.',
        m_ln_continue: 'Sigue al siguiente paso. Todavía no pides nada: primero revisas y confirmas con tu PIN.', m_ln_continue_e: 'De elegir el plazo a revisar tu pedido.', m_ln_ack: 'Tu permiso para que el aliado vea el resumen que se muestra arriba, solo para revisar tu pedido.', m_ln_ack_e: 'Lo puedes quitar cuando quieras.',
        m_ln_ally: 'Elige con qué prestamista aliado quieres pedir.', m_ln_ally_e: 'Cambia el costo y los plazos que ves.', m_ln_cancel: 'Cancela tu pedido mientras todavía no pasa al prestamista.', m_ln_cancel_e: 'Pediste de más: lo cancelas y haces otro.',
        m_ln_revoke: 'Quita el permiso para que el prestamista vea tu resumen de ingresos. Se borra al instante.', m_ln_revoke_e: 'Ya no quieres que lo vea.', m_ln_review: 'Pide que una persona revise tu pedido.', m_ln_review_e: 'Si no te aprobaron y crees que fue un error.', m_ln_reload: 'Vuelve a intentar cargar la pantalla.', m_ln_reload_e: 'Cuando no hubo señal.',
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
        l_ln_legal: 'SGN does not lend or take in money: the loan is made by an authorized ally lender, under its own conditions. This app does not move money or confirm payments. The cost you see is an example; the real rate and total annual cost (CAT) are set by the ally [POR CONFIRMAR con abogado].',
        l_e_LOAN_OFF: 'Loans are not available right now.', l_e_PHONE_NOT_VERIFIED: 'Verify your mobile number (in Account › Security) to ask for a loan.', l_e_VERIFY_NO_PROVIDER: 'Loans cannot be requested for now: mobile number verification is not ready yet.', l_e_ACK: 'Check the authorization box.', l_e_PIN: 'Enter your PIN (4 to 6 digits).', l_e_BAD_PIN: 'Wrong PIN.', l_e_BAD_PIN_LEFT: 'Wrong PIN. {n} attempts left.',
        l_e_AMOUNT: 'Enter an amount in whole pesos, greater than zero.', l_e_AMOUNT_STEP: 'The amount goes in multiples of {n}.', l_e_AMOUNT_MIN: 'The minimum is {n}.', l_e_AMOUNT_MAX: 'With your level and income the most for that term is {n}.', l_e_AMOUNT_CAP: 'With your level the most is {n}.',
        l_e_ALLY_BELOW_MIN: 'This ally does not lend that little with your level.', l_e_TERMS: 'Pick a term from the list.', l_e_MONTHS: 'You do not have the months with income that are needed yet.', l_e_INCOME_CAP: 'With your income, the most for that term is {n}.', l_e_INCOME_LOW: 'With your income that term does not fit.',
        l_e_ALLY: 'That lender is no longer available. The screen was updated.', l_e_ALREADY_LIVE: 'You already have a loan in progress. You can only have one at a time.', l_e_TOO_MANY: 'You reached the maximum number of requests. Write to support.',
        l_e_NOT_FOUND: 'That no longer exists. The screen was updated.', l_e_STATE: 'That loan already changed. The screen was updated.', l_e_NO_DATA: 'There is no shared data anymore.', l_e_ALREADY_ASKED: 'You already asked for the review.', l_e_DATA_GONE: 'The income summary is no longer available, so a review can no longer be requested.',
        // ---- the new design (2026-12-18): «Your offer», level gauge, income bars, three views to pick the term, tracking ring ----
        l_e_AMOUNT_BEST: 'With your level and income the most is {n}.', l_lock_ally: 'Ally limit',
        l_hero_k: 'Your offer', l_hero_ex: 'example', l_hero_up: 'Up to {n}', l_hero_sub: 'Level {n} of {c} · with {ally}', l_hero_amount: 'Amount', l_hero_term: 'Term', l_hero_cost: 'Cost', l_hero_terms_one: '{a} fortnights', l_hero_terms_range: '{a} to {b} fortnights', l_hero_cost_val: '{n} % per fortnight',
        l_hero_cta: 'Ask for a loan', l_hero_note: 'Subject to your ally\'s approval. SGN does not lend or move money.', l_ln_back: 'Back', l_pick_title: 'Ask for a loan', l_review_title: 'Review and confirm',
        l_vw_label: 'How you see your loans', l_vw_tabs: 'Tabs', l_vw_cards: 'Cards', l_vw_chips: 'Buttons', l_vw_ask: 'How do you want to see your loans?', l_vw_ask_sub: 'It is one choice for Investments, Advance and Loans. Pick whichever is easiest for you; you can change it any time with the three icons at the top.',
        l_vw_tabs_d: 'One tab for the amount and another for the term.', l_vw_cards_d: 'All the terms in view, with their total cost.', l_vw_chips_d: 'The terms as buttons, in a single row.', l_vw_rec: 'Recommended', l_vw_ok: 'Done', l_vw_saved_off: 'Your choice could not be saved; it is used for now.',
        l_tab_amount: 'Amount', l_tab_term: 'Term', l_q_amount: 'How much do you need?', l_q_amount_sub: 'From {min} to {max} with your level · multiples of {step}', l_lock_level: 'Level {n}', l_lock_income: 'Your income',
        l_will_ask: 'You will ask for', l_will_ask_sub: 'over {n} fortnights · {m}', l_change: 'Change', l_other_amt: 'Type another amount', l_other_hide: 'Show the suggested amounts', l_limit_big: 'With your level you can ask for up to {n}', l_limit_sub: 'No fine print: the total cost, before you accept.',
        l_months_one: '1 month', l_months_n: '{n} months', l_term_card: '{n} fortnights', l_term_cuota: 'each fortnight', l_term_cost: 'Total cost {n}', l_term_nofit_short: 'Does not fit your income', l_badge_cheap: 'Costs less', l_badge_small: 'Smaller installment',
        l_continue: 'Continue', l_continue_n: 'Continue with {n} fortnights', l_next_term: 'Next: pick the term', l_pay_total: 'You pay in total', l_pay_cuotas: '{n} installments of {c} each fortnight', l_pay_month: 'Per month you pay {m} · maximum allowed {cap}',
        l_chip_q: 'fortnights', l_others: 'With other terms you pay in total: {list}', l_others_item: '{n} fortnights → {t}', l_q_wait2: 'Working out the total cost…', l_term_pick: 'Pick the term', l_pick_sum: 'What you will ask for',
        l_risk: 'Asking for a loan is a commitment: ask only for what you can pay back.', l_gauge_aria: 'Level {n} of {c}', l_bars_title: 'Your last {n} months', l_bar_none: 'No income', l_inc_ok: 'With {n} months you can already ask.',
        l_ring_step: 'Step {n} of {c}', l_ring_left: 'Left to pay', l_ring_of: 'of {n}', l_ring_done: 'Paid', l_stp_paying: 'Paying', l_ring_aria: 'Your loan tracking',
        m_ln_pick: 'Opens the screen to pick how much to ask for and in how many fortnights.', m_ln_pick_e: 'To ask for $1,000 in 4 fortnights.', m_ln_back: 'Goes back one step.', m_ln_back_e: 'From «Review and confirm» back to picking the term.',
        m_ln_vista: 'Changes how you see the terms: Tabs, Cards or Buttons. Your choice is saved in your account.', m_ln_vista_e: 'If you prefer all the terms together, pick Cards.', m_ln_vpick: 'Pick how you want to see your loans.', m_ln_vpick_e: 'Cards: all the terms in view.', m_ln_vok: 'Saves your choice and continues.', m_ln_vok_e: 'You can change it later with the three icons.',
        m_ln_amt: 'Pick how much you ask for. The ones with a lock need a higher level or more income.', m_ln_amt_e: 'Tap $1,000 to ask for one thousand pesos.', m_ln_other: 'You type the amount yourself, in multiples of $50.', m_ln_other_e: '$1,350.',
        m_ln_tab: 'Switches between picking the amount and picking the term.', m_ln_tab_e: 'From Amount to Term.', m_ln_term: 'Pick in how many fortnights you pay. Each term shows its installment and its total cost.', m_ln_term_e: '4 fortnights: you pay every 15 days for 2 months.',
        m_ln_continue: 'Goes to the next step. You are not asking for anything yet: first you review and confirm with your PIN.', m_ln_continue_e: 'From picking the term to reviewing your request.', m_ln_ack: 'Your permission for the ally to see the summary shown above, only to review your request.', m_ln_ack_e: 'You can remove it whenever you want.',
        m_ln_ally: 'Pick which ally lender you want to ask.', m_ln_ally_e: 'It changes the cost and the terms you see.', m_ln_cancel: 'Cancels your request while it has not gone to the lender yet.', m_ln_cancel_e: 'You asked for too much: cancel it and make another.',
        m_ln_revoke: 'Removes the permission for the lender to see your income summary. It is deleted right away.', m_ln_revoke_e: 'You no longer want them to see it.', m_ln_review: 'Asks for a person to review your request.', m_ln_review_e: 'If it was not approved and you think it was a mistake.', m_ln_reload: 'Tries to load the screen again.', m_ln_reload_e: 'When there was no signal.',
    },
};
const ICON_COIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.4.7-2.4 1.8 0 2.7 5 1.2 5 3.9 0 1.1-1 1.8-2.6 1.8-1.2 0-2.2-.5-2.7-1.4"/><path d="M12 6.5V8m0 8v1.5"/></svg>';
const STEP_FALLBACK = 50;
const VIEWS = ['tabs', 'cards', 'chips'];
const STEP_OF = { requested: 1, review: 2, approved: 3, deposited: 4, current: 5, late: 5, paid: 6 }; // los 6 pasos REALES del anillo (no es un porcentaje inventado)
const RING_STEPS = 6;
const svg = (inner) => `<svg class="mi-ln-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const I_LOCK = svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
const I_BACK = svg('<path d="M15 5l-7 7 7 7"/>');
const I_CHECK = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
const I_VIEW = {
    tabs: svg('<rect x="3" y="5" width="8" height="4" rx="1.5"/><rect x="13" y="5" width="8" height="4" rx="1.5"/><rect x="3" y="12" width="18" height="7" rx="2"/>'),
    cards: svg('<rect x="3" y="4" width="18" height="4.5" rx="1.5"/><rect x="3" y="10" width="18" height="4.5" rx="1.5"/><rect x="3" y="16" width="18" height="4.5" rx="1.5"/>'),
    chips: svg('<rect x="2.5" y="8" width="5.5" height="8" rx="1.5"/><rect x="9.25" y="8" width="5.5" height="8" rx="1.5"/><rect x="16" y="8" width="5.5" height="8" rx="1.5"/>'),
};
// Arcos de círculo: 0° = arriba y crece hacia la derecha (como las manecillas del reloj)
const polar = (cx, cy, r, deg) => { const a = (deg * Math.PI) / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
const arcPath = (cx, cy, r, a0, a1) => { const [x0, y0] = polar(cx, cy, r, a0); const [x1, y1] = polar(cx, cy, r, a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };

window.MiLoan = function MiLoan(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const freshForm = () => ({ allyId: 0, terms: 0, amount: '', ack: false, pin: '', error: '', busy: false });
    // pick.screen: home (la oferta) → pick (elegir monto y plazo, en la vista que escogió la persona) → confirm (revisar, permiso y PIN)
    const freshPick = () => ({ screen: 'home', tab: 'amount', other: false, changing: false });
    const L = { hfilter: '', on: false, data: null, error: '', seq: 0, form: freshForm(), pick: freshPick(), vista: '', qs: { key: '', list: [], err: '' }, qseq: 0, qtimer: 0 };
    const loan = () => (S.me && S.me.opportunities && S.me.opportunities.loan) || null;
    const visible = () => !!(loan() && loan().visible);
    const active = () => L.on && visible();
    const money = (n) => `$${Number(n).toLocaleString(H.locale())}`;
    // Gráficos de inicio (2026-12-22, mi-ln-charts.js): arriba de la pantalla; si la lectura no llegó (sin internet, error) la pantalla queda como siempre. Tocar una cifra lleva a la tarjeta del préstamo; tocar un grupo del historial deja solo esos.
    const scrollTo = (id) => setTimeout(() => { const el = document.getElementById(id); if (el) el.scrollIntoView({ block: 'start' }); }, 0);
    const CH = typeof window.MiLoanCharts === 'function' ? window.MiLoanCharts(H, {
        money, tz: () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } },
        goCurrent: () => scrollTo('mi-ln-current'), goHistory: (kind) => { L.hfilter = kind; H.render(); scrollTo('mi-ln-history'); },
    }) : null;
    const histKind = (status) => (status === 'paid' || status === 'rejected' || status === 'cancelled' ? status : 'active');
    const dayText = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const whenText = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { dateStyle: 'medium', timeStyle: 'short' }); };
    const monthsText = (n) => { const m = n / 2; return m === 1 ? T('l_months_one') : T('l_months_n', { n: Number.isInteger(m) ? String(m) : m.toLocaleString(H.locale(), { maximumFractionDigits: 1 }) }); };
    // La vista que la persona escogió (guardada en su cuenta); sin escoger, «Tarjetas»
    const viewMode = () => { const v = L.vista || (L.data && L.data.prefs && L.data.prefs.view) || ''; return VIEWS.includes(v) ? v : 'cards'; };
    const hasChosenView = () => !!(L.vista || (L.data && L.data.prefs && L.data.prefs.view));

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
    function reset() { if (CH) CH.reset(); L.hfilter = ''; clearTimeout(L.qtimer); L.on = false; L.data = null; L.error = ''; L.form = freshForm(); L.pick = freshPick(); L.vista = ''; L.qs = { key: '', list: [], err: '' }; L.qseq += 1; L.seq += 1; }

    // ---- datos ----
    async function load() {
        const seq = ++L.seq;
        L.error = '';
        try {
            const out = await H.api('GET', '/loan');
            if (seq !== L.seq) return;
            L.data = out;
            if (CH) CH.load().then(() => { if (seq === L.seq && active() && S.tab === 'opp' && !S.view && !S.modal && L.pick.screen === 'home') H.render(); });
        } catch (e) {
            if (seq !== L.seq) return;
            if (bad(e, true)) return;
            if (L.data === null) L.data = { settings: { levels: [], cuotaPct: 0, minMonths: 0, stepPesos: STEP_FALLBACK, dataDays: 7 }, level: { level: 1, count: 5, limitPesos: 0, bonus: false, loansPaid: 0 }, income: { months: 0, enough: false, minMonths: 0, window: 6, series: [] }, allies: [], who: { name: '', phone: '' }, prefs: { view: '' }, current: null, history: [] };
            L.error = e && e.code === 'OFFLINE' ? T('offline') : T('o_loading_err');
        }
        if (active() && S.tab === 'opp' && !S.view && !S.modal) H.render();
    }
    function enter() { L.hfilter = ''; L.on = true; L.form = freshForm(); L.pick = freshPick(); load(); }

    // ---- lo que se puede pedir (todo viene calculado del servidor: aquí solo se escoge y se enseña) ----
    const rowOf = (label, value) => `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
    const statusChip = (status) => `<span class="mi-ln-chip ${esc(status)}">${esc(T(`l_st_${status}`))}</span>`;
    const allyOf = (d) => d.allies.find((a) => a.id === L.form.allyId) || null;
    const bestMax = (a) => Math.max(0, ...a.terms.map((t) => a.maxByTerms[t] || 0));
    const fitTerms = (a) => a.terms.filter((t) => (a.maxByTerms[t] || 0) > 0);
    const hasRoom = (a) => bestMax(a) > 0;
    // ¿Se puede pedir ahora? (sin préstamo en curso, con los meses de ingresos, con un aliado que alcance y con el celular verificado si se pide)
    const needsVerify = (d) => !!(d.verify && d.verify.enabled && !d.verify.verified && H.verifyBanner);
    const canAsk = (d) => !d.current && d.allies.length > 0 && d.income.enough && d.allies.some(hasRoom);
    // El plazo siempre es uno que alcanza para el monto escogido
    function fixTerm(a) {
        const f = L.form; const amt = Number(f.amount) || 0;
        const ok = (t) => (a.maxByTerms[t] || 0) >= Math.max(amt, 1);
        if (!a.terms.includes(f.terms) || !ok(f.terms)) f.terms = a.terms.find(ok) || a.terms.find((t) => (a.maxByTerms[t] || 0) > 0) || a.terms[0] || 0;
    }
    // El formulario siempre apunta a un aliado que existe (el primero con lugar para pedir), a un monto que alcanza (el primer nivel, lo más prudente) y a un plazo que alcanza
    function ensureForm(d) {
        const f = L.form;
        let a = allyOf(d);
        if (!a) { a = d.allies.find(hasRoom) || d.allies[0] || null; f.allyId = a ? a.id : 0; f.terms = 0; f.amount = ''; }
        if (!a) return;
        const best = bestMax(a); const min = (d.settings.levels || [])[0] || 0;
        if (f.amount && Number(f.amount) > best) f.amount = '';
        if (!f.amount && min && best >= min) f.amount = String(min);
        fixTerm(a);
    }
    const qsKey = () => `${L.form.allyId}|${L.form.amount}`;
    const quoteOf = (t) => (L.qs.key === qsKey() ? (L.qs.list.find((x) => x.terms === t) || null) : null);
    // Lo que se puede revisar sin preguntar al servidor (forma del monto, múltiplos, mínimo y máximo): así no se gastan llamadas con cada letra
    function localCheck(d, f) {
        const a = allyOf(d);
        if (!a) return { none: true };
        if (!/^\d{1,6}$/.test(f.amount) || !Number(f.amount)) return { none: true };
        const amount = Number(f.amount); const s = d.settings; const best = bestMax(a);
        if (amount % s.stepPesos !== 0) return { msg: T('l_e_AMOUNT_STEP', { n: money(s.stepPesos) }) };
        if (amount < s.levels[0]) return { msg: T('l_e_AMOUNT_MIN', { n: money(s.levels[0]) }) };
        if (!best) return { msg: T('l_term_nofit') };
        if (amount > best) return { msg: T('l_e_AMOUNT_BEST', { n: money(best) }) };
        return { ok: true };
    }
    // Los costos de TODOS los plazos para ese monto los calcula el SERVIDOR (GET /loan/quotes); aquí solo se enseñan
    async function fetchQuotes() {
        const f = L.form; const key = qsKey(); const seq = ++L.qseq;
        try {
            const out = await H.api('GET', `/loan/quotes?allyId=${encodeURIComponent(f.allyId)}&amount=${encodeURIComponent(f.amount)}`);
            if (seq !== L.qseq) return;
            L.qs = { key, list: out.quotes || [], err: '' };
        } catch (e) {
            if (seq !== L.qseq) return;
            if (e && (e.code === 'LOAN_OFF' || e.code === 'UNAUTHENTICATED')) { bad(e, true); return; }
            L.qs = { key, list: [], err: errText(e) };
        }
        paintLive();
    }
    // Al cambiar el monto o el aliado: se pinta lo que ya se sabe y, si el monto pasa la revisión local, se les pregunta los costos al servidor (con una pausa corta si se está escribiendo)
    function askQuotes(now) {
        clearTimeout(L.qtimer);
        const d = L.data;
        if (!d) return;
        paintLive();
        if (!localCheck(d, L.form).ok || L.qs.key === qsKey()) return;
        L.qtimer = setTimeout(fetchQuotes, now ? 0 : 400);
    }
    const paintLive = () => { const box = document.getElementById('mi-ln-live'); if (box && L.data) box.innerHTML = liveHtml(); };

    // ---- pantalla 1: tu oferta, tu nivel, tus ingresos ----
    function heroHtml(d, a) {
        const best = bestMax(a); const fit = fitTerms(a); const min = d.settings.levels[0];
        const termsVal = fit.length <= 1 ? T('l_hero_terms_one', { a: fit[0] }) : T('l_hero_terms_range', { a: fit[0], b: fit[fit.length - 1] });
        const cta = needsVerify(d) ? '' : `<button type="button" class="mi-ln-cta" data-act="ln-pick">${esc(T('l_hero_cta'))}</button>`;
        return `<section class="mi-ln-hero" aria-label="${esc(T('l_hero_k'))}"><span class="k">${esc(T('l_hero_k'))}${a.isExample ? `<em>${esc(T('l_hero_ex'))}</em>` : ''}</span>
            <div><span class="big">${esc(T('l_hero_up', { n: money(best) }))}</span><span class="sub">${esc(T('l_hero_sub', { n: d.level.level, c: d.level.count, ally: a.name }))}</span></div>
            <div class="rows">${rowOf(T('l_hero_amount'), `${money(min)} – ${money(best)}`)}${rowOf(T('l_hero_term'), termsVal)}${rowOf(T('l_hero_cost'), T('l_hero_cost_val', { n: a.costPct }))}</div>${cta}</section>
            <p class="mi-ln-note">${esc(T('l_hero_note'))}</p>`;
    }
    // El medidor de media luna: cinco tramos = cinco niveles; se llenan los que ya alcanzaste
    function gaugeHtml(level, count, limit) {
        const gap = 11; const seg = (180 - gap * (count - 1)) / count; let paths = ''; // el hueco (11°) es mayor que la punta redonda del trazo, para que se vean separados
        for (let i = 0; i < count; i += 1) { const a0 = -90 + i * (seg + gap); paths += `<path d="${arcPath(150, 150, 130, a0, a0 + seg)}" class="${i < level ? 'on' : ''}${i + 1 === level ? ' now' : ''}"/>`; }
        return `<div class="mi-ln-gauge" role="img" aria-label="${esc(T('l_gauge_aria', { n: level, c: count }))}"><svg viewBox="0 0 300 170" aria-hidden="true">${paths}</svg><div class="ct"><b>${esc(money(limit))}</b><small>${esc(T('l_level_of', { n: level, c: count }))}</small></div></div>`;
    }
    function levelCard(d) {
        const lv = d.level; const s = d.settings;
        const steps = s.levels.map((v, i) => `<li class="mi-ln-step${i + 1 <= lv.level ? ' on' : ''}${i + 1 === lv.level ? ' now' : ''}"${i + 1 === lv.level ? ' aria-current="true"' : ''}><small>${esc(T('l_step', { n: i + 1 }))}</small><b>${esc(money(v))}</b></li>`).join('');
        return `<section class="mi-card"><div class="mi-card-title"><h2>${esc(T('l_level_title'))}</h2></div>
            ${gaugeHtml(lv.level, lv.count, lv.limitPesos)}
            <p style="margin:0;text-align:center"><strong>${esc(T('l_level_limit', { n: money(lv.limitPesos) }))}</strong></p>
            <ol class="mi-ln-steps" aria-hidden="true">${steps}</ol>
            ${lv.bonus ? `<p class="mi-muted" style="margin:0">${esc(T('l_level_bonus'))}</p>` : ''}
            <p class="mi-muted" style="margin:0">${esc(T('l_level_paid', { n: lv.loansPaid }))} · ${esc(T('l_level_how'))}</p></section>`;
    }
    // Las barras de los últimos meses (solo la persona las ve; al prestamista nunca se le mandan)
    function barsHtml(i) {
        const ser = Array.isArray(i.series) ? i.series : [];
        if (!ser.length) return '';
        const max = Math.max(1, ...ser.map((x) => x.pesos));
        const cols = ser.map((x) => {
            const mon = new Date(`${x.month}-15T12:00:00Z`).toLocaleDateString(H.locale(), { month: 'short', timeZone: 'UTC' }).replace('.', '');
            const h = x.pesos ? Math.max(10, Math.round((x.pesos / max) * 100)) : 6;
            return `<li class="${x.pesos ? '' : 'z'}"><span class="b"><i style="height:${h}%"></i></span><small>${esc(mon)}</small><em>${esc(x.pesos ? money(x.pesos) : T('l_bar_none'))}</em></li>`;
        }).join('');
        return `<ul class="mi-ln-bars" aria-label="${esc(T('l_bars_title', { n: i.window }))}">${cols}</ul>`;
    }
    function incomeCard(d) {
        const i = d.income;
        const rows = [rowOf(T('l_inc_months'), String(i.months))];
        if (i.months) rows.push(rowOf(T('l_inc_avg'), money(i.avgPesos)), rowOf(T('l_inc_min'), money(i.minPesos)), rowOf(T('l_inc_max'), money(i.maxPesos)));
        if (i.employerConfirmed) rows.push(rowOf(T('l_inc_emp'), money(i.employerNetPesos)));
        if (i.enough) rows.push(rowOf(T('l_inc_used'), money(i.usedPesos)));
        return `<section class="mi-card"><h2>${esc(T('l_inc_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('l_inc_sub', { n: i.window }))}</p>${barsHtml(i)}<div class="mi-sum">${rows.join('')}</div>
            ${i.enough ? `<p class="mi-muted" style="margin:0">${esc(T('l_inc_cap', { n: d.settings.cuotaPct }))}</p>` : `<p class="mi-note" style="margin:0">${esc(T('l_need_months', { min: i.minMonths, n: i.months }))}</p>`}</section>`;
    }

    // ---- pantalla 2: elegir monto y plazo (tres vistas a escoger: Pestañas, Tarjetas, Botones) ----
    const barHtml = (title, backAct, withViews) => `<div class="mi-ln-bar"><button type="button" class="mi-ln-back" data-act="${backAct}" aria-label="${esc(T('l_ln_back'))}">${I_BACK}</button><h1>${esc(title)}</h1>${withViews ? viewSwitch() : ''}</div>`;
    function viewSwitch() {
        const cur = viewMode();
        return `<div class="mi-ln-vw" role="group" aria-label="${esc(T('l_vw_label'))}">${VIEWS.map((v) => `<button type="button" class="${cur === v ? 'on' : ''}" data-act="ln-vista" data-v="${v}" aria-pressed="${cur === v}" aria-label="${esc(T(`l_vw_${v}`))}" title="${esc(T(`l_vw_${v}`))}">${I_VIEW[v]}</button>`).join('')}</div>`;
    }
    // Los montos: los cinco niveles como botones (con candado los que todavía no alcanzan) y la opción de escribir otro
    function amountPanel(d, a) {
        const f = L.form; const best = bestMax(a); const lv = d.settings.levels; const mx = Math.min(best, a.limitPesos);
        const chips = lv.map((v, i) => {
            const byLevel = v > d.level.limitPesos; const byAlly = !byLevel && v > a.maxPesos; const byIncome = !byLevel && !byAlly && v > best;
            if (byLevel || byAlly || byIncome) return `<span class="mi-ln-chip2 lk" aria-disabled="true">${esc(money(v))}<small>${I_LOCK}${esc(byLevel ? T('l_lock_level', { n: i + 1 }) : byAlly ? T('l_lock_ally') : T('l_lock_income'))}</small></span>`;
            const on = String(v) === f.amount;
            return `<button type="button" class="mi-ln-chip2${on ? ' on' : ''}" data-act="ln-amt" data-v="${v}" aria-pressed="${on}">${esc(money(v))}</button>`;
        }).join('');
        const other = L.pick.other
            ? `<div class="mi-field mi-ln-other"><label for="mi-ln-amount">${esc(T('l_ask'))}</label><input id="mi-ln-amount" class="mi-opp-big" type="text" inputmode="numeric" autocomplete="off" maxlength="6" value="${esc(f.amount)}"><span class="mi-muted">${esc(T('l_hint', { min: money(lv[0]), max: money(mx), step: money(d.settings.stepPesos) }))}</span></div>`
            : '';
        return `<div class="mi-ln-q">${esc(T('l_q_amount'))}<small>${esc(T('l_q_amount_sub', { min: money(lv[0]), max: money(mx), step: money(d.settings.stepPesos) }))}</small></div>
            <div class="mi-ln-chips" role="group" aria-label="${esc(T('l_q_amount'))}">${chips}</div>
            <button type="button" class="mi-ln-link" data-act="ln-other">${esc(T(L.pick.other ? 'l_other_hide' : 'l_other_amt'))}</button>${other}`;
    }
    const segHtml = () => `<div class="mi-ln-seg" role="tablist">${['amount', 'term'].map((t) => `<button type="button" role="tab" class="${L.pick.tab === t ? 'on' : ''}" aria-selected="${L.pick.tab === t}" data-act="ln-tab" data-t="${t}">${esc(T(`l_tab_${t}`))}</button>`).join('')}</div>`;
    // Un plazo como tarjeta: su cuota y su costo total del MISMO tamaño; «Cuesta menos» al más corto y «Cuota más chica» al más largo
    function termCards(a, badges) {
        const f = L.form; const amt = Number(f.amount) || 0; const fit = a.terms.filter((t) => (a.maxByTerms[t] || 0) >= amt);
        const cards = a.terms.map((t) => {
            const fits = fit.includes(t); const q = quoteOf(t); const on = f.terms === t && fits;
            const badge = badges && fit.length > 1 && fits ? (t === Math.min(...fit) ? `<em class="bd">${esc(T('l_badge_cheap'))}</em>` : t === Math.max(...fit) ? `<em class="bd">${esc(T('l_badge_small'))}</em>` : '') : '';
            if (!fits) return `<div class="mi-ln-term off" aria-disabled="true"><span class="rd"></span><span class="m"><b>${esc(T('l_term_card', { n: t }))}</b><small>${esc(T('l_term_nofit_short'))}</small></span></div>`;
            const right = q && q.ok ? `<b>${esc(money(q.cuotaPesos))}</b><small>${esc(T('l_term_cuota'))}</small><small>${esc(T('l_term_cost', { n: money(q.costPesos) }))}</small>` : `<small>${esc(T(q ? 'l_term_nofit_short' : 'l_q_wait2'))}</small>`;
            return `<button type="button" class="mi-ln-term${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="ln-term" data-v="${t}"><span class="rd"></span><span class="m"><b>${esc(T('l_term_card', { n: t }))}</b><small>${esc(monthsText(t))}</small>${badge}</span><span class="r">${right}</span></button>`;
        }).join('');
        return `<div class="mi-ln-terms" role="radiogroup" aria-label="${esc(T('l_term_pick'))}">${cards}</div>`;
    }
    // La vista «Botones»: los plazos en una sola fila
    function termChips(a) {
        const f = L.form; const amt = Number(f.amount) || 0;
        return `<div class="mi-ln-q">${esc(T('l_term_pick'))}</div><div class="mi-ln-tchips" role="radiogroup" aria-label="${esc(T('l_term_pick'))}">${a.terms.map((t) => {
            const fits = (a.maxByTerms[t] || 0) >= amt; const on = f.terms === t && fits;
            if (!fits) return `<span class="mi-ln-tchip lk" aria-disabled="true"><b>${esc(t)}</b><small>${esc(T('l_chip_q'))}</small></span>`;
            return `<button type="button" class="mi-ln-tchip${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="ln-term" data-v="${t}"><b>${esc(t)}</b><small>${esc(T('l_chip_q'))}<br>${esc(monthsText(t))}</small></button>`;
        }).join('')}</div>`;
    }
    function sumBox(q, amount) {
        return `<div class="mi-ln-sum">${rowOf(T('l_q_loan'), money(amount))}${rowOf(T('l_q_cost'), money(q.costPesos))}${rowOf(T('l_q_cuota', { n: q.terms }), money(q.cuotaPesos))}${rowOf(T('l_q_month'), money(q.monthlyPesos))}${rowOf(T('l_q_cap'), money(q.capPesos))}<div class="hl"><span>${esc(T('l_q_total'))}</span><b>${esc(money(q.totalPesos))}</b></div></div>`;
    }
    const goBtn = (label, act, ok, data) => `<button type="button" class="mi-ln-go" data-act="${act}" ${data || ''} ${ok ? '' : 'disabled'}>${esc(label)}</button>`;
    // Lo que cambia al escribir o al tocar un plazo: se repinta solo esto (así no se pierde el cursor del monto)
    function liveHtml() {
        const d = L.data; if (!d) return '';
        const a = allyOf(d); if (!a) return '';
        const f = L.form; const vm = viewMode(); const chk = localCheck(d, f);
        const warn = chk.msg ? `<p class="mi-note" style="margin:0">${esc(chk.msg)}</p>` : '';
        const waiting = !!chk.ok && L.qs.key !== qsKey();
        const qerr = chk.ok && L.qs.key === qsKey() && L.qs.err ? `<p class="mi-note" style="margin:0">${esc(L.qs.err)}</p>` : '';
        const q = chk.ok ? quoteOf(f.terms) : null; const ready = !!(q && q.ok);
        const wait = waiting ? `<p class="mi-muted" style="margin:0">${esc(T('l_q_wait2'))}</p>` : '';
        const amtLine = f.amount && chk.ok ? `<div class="mi-ln-amt"><small>${esc(T('l_will_ask'))}</small><b>${esc(money(f.amount))}</b><small>${esc(T('l_will_ask_sub', { n: f.terms, m: monthsText(f.terms) }))}</small></div>` : '';
        if (vm === 'cards') {
            const row = f.amount && chk.ok ? `<button type="button" class="mi-ln-amtrow" data-act="ln-change"><span>${esc(T('l_will_ask'))}</span><b>${esc(money(f.amount))}</b><em>${esc(T('l_change'))}</em></button>` : '';
            return `${warn}${row}${chk.ok ? termCards(a, true) : ''}${qerr}${wait}${goBtn(T('l_continue_n', { n: f.terms }), 'ln-continue', ready)}`;
        }
        if (vm === 'tabs') {
            if (L.pick.tab === 'amount') return `${warn}${amtLine}${qerr}${goBtn(T('l_next_term'), 'ln-tab', !!chk.ok, 'data-t="term"')}`;
            return `${warn}${amtLine ? `<button type="button" class="mi-ln-amtrow" data-act="ln-tab" data-t="amount"><span>${esc(T('l_will_ask'))}</span><b>${esc(money(f.amount))}</b><em>${esc(T('l_change'))}</em></button>` : ''}${chk.ok ? termCards(a, false) : ''}${ready ? sumBox(q, f.amount) : ''}${qerr}${wait}${goBtn(T('l_continue'), 'ln-continue', ready)}`;
        }
        // chips (Botones): los plazos en una fila, un solo resumen grande y lo que sería con los otros plazos
        const others = chk.ok ? a.terms.filter((t) => t !== f.terms).map((t) => { const o = quoteOf(t); return o && o.ok ? T('l_others_item', { n: t, t: money(o.totalPesos) }) : ''; }).filter(Boolean) : [];
        const big = ready ? `<div class="mi-ln-amt"><small>${esc(T('l_pay_total'))}</small><b>${esc(money(q.totalPesos))}</b><small>${esc(T('l_pay_cuotas', { n: q.terms, c: money(q.cuotaPesos) }))}</small></div>
            <p class="mi-muted" style="margin:0;text-align:center">${esc(T('l_pay_month', { m: money(q.monthlyPesos), cap: money(q.capPesos) }))}</p>${others.length ? `<p class="mi-muted" style="margin:0;text-align:center">${esc(T('l_others', { list: others.join(' · ') }))}</p>` : ''}` : '';
        return `${warn}${chk.ok ? termChips(a) : ''}${big}${qerr}${wait}${goBtn(T('l_continue'), 'ln-continue', ready)}`;
    }
    function pickView(d) {
        ensureForm(d);
        const a = allyOf(d); const vm = viewMode();
        const allyName = (x) => `${x.name}${x.isExample && !/ejemplo|example/i.test(x.name) ? ` (${T('l_ally_example')})` : ''}`;
        const allyField = d.allies.length > 1
            ? `<div class="mi-field"><label for="mi-ln-ally">${esc(T('l_ally'))}</label><select id="mi-ln-ally" data-act="ln-ally">${d.allies.map((x) => `<option value="${esc(x.id)}"${x.id === L.form.allyId ? ' selected' : ''}>${esc(allyName(x))}</option>`).join('')}</select></div>`
            : '';
        const info = `<p class="mi-muted" style="margin:0">${esc(T('l_ally_info', { cost: T('l_cost_val', { n: a.costPct }), terms: a.terms.join(', '), max: money(a.limitPesos) }))}</p>`;
        let top;
        if (vm === 'tabs') top = segHtml() + (L.pick.tab === 'amount' ? amountPanel(d, a) : '');
        else if (vm === 'cards') top = `<div class="mi-ln-big">${esc(T('l_limit_big', { n: money(Math.min(bestMax(a), a.limitPesos)) }))}<small>${esc(T('l_limit_sub'))}</small></div>${L.pick.changing ? amountPanel(d, a) : ''}`;
        else top = amountPanel(d, a);
        return `${barHtml(T('l_pick_title'), 'ln-back-home', true)}<div class="mi-ln-flow-body">${allyField}${info}${top}<div id="mi-ln-live" aria-live="polite">${liveHtml()}</div></div>`;
    }

    // ---- pantalla 3: revisar y confirmar (lo que se manda al prestamista, el permiso y el PIN) ----
    // «Esto es lo que verá el prestamista»: exactamente lo que se manda, y lo que NUNCA se manda
    function sharePreview(d, ally) {
        const i = d.income; const rows = [rowOf(T('l_share_who'), d.who.name), rowOf(T('l_share_phone'), d.who.phone), rowOf(T('l_share_level'), T('l_level_of', { n: d.level.level, c: d.level.count })), rowOf(T('l_share_req'), '✓'),
            rowOf(T('l_inc_months'), String(i.months)), rowOf(T('l_inc_avg'), money(i.avgPesos)), rowOf(T('l_inc_min'), money(i.minPesos)), rowOf(T('l_inc_max'), money(i.maxPesos))];
        if (i.employerConfirmed) rows.push(rowOf(T('l_inc_emp'), money(i.employerNetPesos)));
        rows.push(rowOf(T('l_inc_used'), money(i.usedPesos)));
        return `<div class="mi-ln-share"><h3>${esc(T('l_share_title', { ally: ally.name }))}</h3><div class="mi-sum">${rows.join('')}</div>
            <p class="mi-muted" style="margin:0">${esc(T('l_share_never'))}</p><p class="mi-muted" style="margin:0">${esc(T('l_share_time', { n: d.settings.dataDays }))}</p></div>`;
    }
    function confirmView(d) {
        const a = allyOf(d); const f = L.form; const q = a ? quoteOf(f.terms) : null;
        if (!a || !q || !q.ok) return '';
        const s = d.settings;
        return `${barHtml(T('l_review_title'), 'ln-back-pick', false)}<form class="mi-ln-form mi-ln-flow-body" id="mi-ln-form" novalidate>
            <div class="mi-ln-q">${esc(T('l_pick_sum'))}<small>${esc(a.name)} · ${esc(T('l_term_val', { n: q.terms }))}</small></div>
            ${sumBox(q, f.amount)}
            ${sharePreview(d, a)}
            <label class="mi-opp-chk"><input type="checkbox" id="mi-ln-ack" data-act="ln-ack" ${f.ack ? 'checked' : ''}><span>${esc(T('l_consent', { ally: a.name, n: s.dataDays }))}</span></label>
            <div class="mi-field"><label for="mi-ln-pin">${esc(T('l_pin'))}</label><input id="mi-ln-pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" value="${esc(f.pin)}"><span class="mi-muted">${esc(T('l_pin_hint'))}</span></div>
            <p class="mi-ln-risk">${esc(T('l_risk'))}</p>
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-ln-go" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'l_busy' : 'l_send'))}</button></form>`;
    }

    // ---- un préstamo (el vigente con su anillo y todo su detalle; los anteriores, resumidos) ----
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
    // El anillo: ANTES del depósito son los 6 pasos de verdad (un tramo por paso); DESPUÉS enseña lo que falta por pagar (lo ya pagado / el total). Nunca un porcentaje inventado.
    function ringHtml(r) {
        const st = r.status; const step = STEP_OF[st] || 0; if (!step) return '';
        const deposited = ['deposited', 'current', 'late', 'paid'].includes(st);
        const R = 76; const C = 2 * Math.PI * R; let drawn = ''; let center;
        if (!deposited) {
            const gap = 16; const seg = (360 - gap * RING_STEPS) / RING_STEPS;
            for (let i = 0; i < RING_STEPS; i += 1) { const a0 = i * (seg + gap) + gap / 2; drawn += `<path d="${arcPath(90, 90, R, a0, a0 + seg)}" class="${i < step ? 'on' : ''}"/>`; }
            center = `<b>${step}/${RING_STEPS}</b><small>${esc(T(`l_st_${st}`))}</small>`;
        } else {
            const frac = r.totalPesos ? Math.min(1, Math.max(0, r.paidPesos / r.totalPesos)) : 0;
            drawn = `<circle class="tr" cx="90" cy="90" r="${R}"/>${frac > 0 ? `<circle class="pg${st === 'late' ? ' bad' : ''}${st === 'paid' ? ' ok' : ''}" cx="90" cy="90" r="${R}" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 90 90)"/>` : ''}`;
            center = st === 'paid' ? `<b class="okc">${I_CHECK}</b><small>${esc(T('l_ring_done'))}</small>` : `<small>${esc(T('l_ring_left'))}</small><b>${esc(money(r.remainingPesos))}</b><em>${esc(T('l_ring_of', { n: money(r.totalPesos) }))}</em>`;
        }
        const names = [T('l_st_requested'), T('l_st_review'), T('l_st_approved'), T('l_st_deposited'), T(st === 'late' ? 'l_st_late' : 'l_stp_paying'), T('l_st_paid')];
        const list = names.map((n, i) => `<li class="${i + 1 < step || st === 'paid' ? 'done' : ''}${i + 1 === step ? ' now' : ''}"${i + 1 === step ? ' aria-current="step"' : ''}>${esc(n)}</li>`).join('');
        return `<div class="mi-ln-ring" role="img" aria-label="${esc(`${T('l_ring_aria')}: ${T('l_ring_step', { n: step, c: RING_STEPS })}`)}"><svg viewBox="0 0 180 180" aria-hidden="true">${drawn}</svg><div class="ct">${center}</div></div><ol class="mi-ln-stps">${list}</ol>`;
    }
    function requestCard(r, mine) {
        const tracking = mine && !!STEP_OF[r.status];
        const rows = [rowOf(T('l_loan'), money(r.amountPesos)), rowOf(T('l_cost'), money(r.costPesos)), rowOf(T('l_total'), money(r.totalPesos)), rowOf(T('l_term_n'), T('l_term_val', { n: r.terms })), rowOf(T('l_cuota'), money(r.cuotaPesos))];
        if (r.depositOn) rows.push(rowOf(T('l_deposit'), dayText(r.depositOn)), rowOf(T('l_paid'), money(r.paidPesos)), rowOf(T('l_left'), money(r.remainingPesos)));
        const nextOn = r.next && ['deposited', 'current', 'late'].includes(r.status);
        if (nextOn && !tracking) rows.push(rowOf(T('l_next'), `${dayText(r.next.dueOn)} · ${money(r.next.pesos)}`));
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
        const nextCard = tracking && nextOn ? `<div class="mi-ln-next"><span>${esc(T('l_next'))}</span><b>${esc(money(r.next.pesos))}</b><em>${esc(dayText(r.next.dueOn))}</em></div>` : '';
        return `<section class="mi-card mi-ln-req"><div class="mi-card-title"><h2>${esc(mine ? T('l_mine') : r.allyName)}</h2>${statusChip(r.status)}</div>
            <p class="mi-muted" style="margin:0">${esc(mine ? `${r.allyName} · ` : '')}${esc(T('l_when', { when: whenText(r.requestedAt) }))}</p>
            ${tracking ? ringHtml(r) : ''}<p class="mi-note" style="margin:0">${esc(requestNote(r))}</p>${nextCard}<div class="mi-sum">${rows.join('')}</div>${extra}${sharedBox(r)}${buttons.join('')}</section>`;
    }

    // ---- la pantalla ----
    function homeBody(d) {
        const cards = [];
        if (L.error) cards.push(`<p class="mi-err" role="alert">${esc(L.error)}</p><button type="button" class="mi-btn block" data-act="ln-reload">${esc(T('o_retry'))}</button>`);
        const panel = CH ? CH.view() : '';
        if (panel && !CH.isEmpty()) cards.push(panel);
        if (d.current) cards.push(`<div id="mi-ln-current" class="sc-anchor">${requestCard(d.current, true)}</div>`);
        else if (!d.allies.length) cards.push(`<section class="mi-card"><h2>${esc(T('l_ask_title'))}</h2><p class="mi-empty">${esc(T('l_no_allies'))}</p></section>`);
        else if (d.income.enough && !d.allies.some(hasRoom)) cards.push(`<section class="mi-card"><h2>${esc(T('l_ask_title'))}</h2><p class="mi-note" style="margin:0">${esc(T('l_no_fit'))}</p></section>`);
        else if (canAsk(d)) { ensureForm(d); cards.push(heroHtml(d, allyOf(d))); if (needsVerify(d)) cards.push(H.verifyBanner(d.verify)); } // con la verificación abierta, sin celular verificado no sale el botón de pedir: sale el aviso con su botón
        if (panel && CH.isEmpty()) cards.push(panel); // sin préstamos todavía: la invitación va DESPUÉS de la oferta, no antes
        cards.push(levelCard(d));
        if (!d.current) cards.push(incomeCard(d));
        if (d.history && d.history.length) {
            const hs = L.hfilter ? d.history.filter((r) => histKind(r.status) === L.hfilter) : d.history;
            const chip = L.hfilter ? `<p class="sc-filter"><span>${esc(T('lnc_filter_on', { s: T(`lnc_h_${L.hfilter}`) }))}</span><button type="button" data-act="ln-ic-clear">${esc(T('lnc_filter_clear'))}</button></p>` : '';
            cards.push(`<div id="mi-ln-history" class="sc-anchor"><h2 class="mi-ln-h2">${esc(T('l_history'))}</h2>${chip}${hs.length ? hs.map((r) => requestCard(r, false)).join('') : `<p class="mi-empty">${esc(T('lnc_filter_none'))}</p>`}</div>`);
        }
        return cards.join('');
    }
    function view() {
        const d = L.data;
        const legal = `<p class="mi-opp-legal">${esc(T('l_ln_legal'))}</p>`;
        if (d === null) return `<main class="mi-main mi-opp mi-ln"><h1 class="mi-sr">${esc(T('svcLoanTitle'))}</h1><p class="mi-note">${esc(T('l_info'))}</p><p class="mi-muted">${esc(T('loading'))}</p>${legal}</main>`;
        if (L.pick.screen !== 'home' && (!canAsk(d) || needsVerify(d))) L.pick = freshPick(); // algo cambió (ya hay un préstamo, falta verificar…): se vuelve a la oferta
        if (L.pick.screen === 'confirm') {
            const cv = confirmView(d);
            if (cv) return `<main class="mi-main mi-opp mi-ln mi-ln-flow">${cv}${legal}</main>`;
            L.pick.screen = 'pick';
        }
        if (L.pick.screen === 'pick') return `<main class="mi-main mi-opp mi-ln mi-ln-flow">${pickView(d)}${legal}</main>`;
        return `<main class="mi-main mi-opp mi-ln"><h1 class="mi-sr">${esc(T('svcLoanTitle'))}</h1><p class="mi-note">${esc(T('l_info'))}</p>${window.MiReports ? window.MiReports.button('loans') : ''}${homeBody(d)}${legal}</main>`;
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
        if (m.type === 'ln-view') { // la primera vez: ¿cómo quieres ver tus préstamos?
            const sel = VIEWS.includes(m.sel) ? m.sel : 'cards';
            const opt = (v) => `<button type="button" class="mi-ln-vopt${sel === v ? ' on' : ''}" role="radio" aria-checked="${sel === v}" data-act="ln-view-sel" data-v="${v}"><span class="ic">${I_VIEW[v]}</span><span class="tx"><b>${esc(T(`l_vw_${v}`))}${v === 'cards' ? `<em>${esc(T('l_vw_rec'))}</em>` : ''}</b><small>${esc(T(`l_vw_${v}_d`))}</small></span></button>`;
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-labelledby="mi-ln-vt"><h2 id="mi-ln-vt">${esc(T('l_vw_ask'))}</h2><p class="mi-muted" style="margin:0">${esc(T('l_vw_ask_sub'))}</p><div class="mi-ln-vopts" role="radiogroup" aria-labelledby="mi-ln-vt">${VIEWS.map(opt).join('')}</div><div class="row"><button type="button" class="mi-ln-go" data-act="ln-view-ok">${esc(T('l_vw_ok'))}</button></div></div></div>`;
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
            L.data = { ...L.data, ...out }; L.form = freshForm(); L.pick = freshPick(); L.qs = { key: '', list: [], err: '' }; L.qseq += 1;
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
        try { const out = await H.api('POST', path); L.data = { ...L.data, ...out }; L.form = freshForm(); L.pick = freshPick(); H.toast(okText); H.render(); }
        catch (e) { if (!bad(e)) { H.toast(errText(e)); H.render(); await load(); } }
    }
    // La vista que escoge la persona se guarda en su cuenta; si no se puede guardar (sin señal) se usa igual por ahora
    async function saveView(v) {
        L.vista = v;
        try { const out = await H.api('POST', '/loan/view', { view: v }); if (L.data) L.data = { ...L.data, prefs: out.prefs || { view: v } }; }
        catch (e) { if (!bad(e, true)) H.toast(T('l_vw_saved_off')); }
    }
    function goPick() {
        const d = L.data; if (!d) return;
        L.pick = { ...freshPick(), screen: 'pick' }; ensureForm(d); H.render(); window.scrollTo(0, 0); askQuotes(true);
    }
    async function click(act, el) {
        if (act === 'ln-section') {
            if (!L.on) { L.on = true; L.form = freshForm(); }
            L.pick = freshPick();
            H.render(); await load(); window.scrollTo(0, 0);
        }
        else if (act === 'ln-pick') { if (!hasChosenView()) { S.modal = { type: 'ln-view', sel: 'cards' }; H.render(); } else goPick(); }
        else if (act === 'ln-view-sel') { if (S.modal && S.modal.type === 'ln-view' && VIEWS.includes(el.dataset.v)) { S.modal = { ...S.modal, sel: el.dataset.v }; H.render(); } }
        else if (act === 'ln-view-ok') { const v = S.modal && S.modal.type === 'ln-view' && VIEWS.includes(S.modal.sel) ? S.modal.sel : 'cards'; S.modal = null; await saveView(v); goPick(); }
        else if (act === 'ln-vista') { if (VIEWS.includes(el.dataset.v) && el.dataset.v !== viewMode()) { L.pick.changing = false; L.pick.tab = 'amount'; L.vista = el.dataset.v; H.render(); await saveView(el.dataset.v); } }
        else if (act === 'ln-back-home') { clearTimeout(L.qtimer); L.pick = freshPick(); H.render(); window.scrollTo(0, 0); }
        else if (act === 'ln-back-pick') { L.pick.screen = 'pick'; L.form.error = ''; H.render(); window.scrollTo(0, 0); askQuotes(true); }
        else if (act === 'ln-amt') { const a = L.data && allyOf(L.data); L.form.amount = String(Number(el.dataset.v) || ''); L.pick.other = false; L.pick.changing = false; if (a) fixTerm(a); H.render(); askQuotes(true); }
        else if (act === 'ln-other') { L.pick.other = !L.pick.other; H.render(); if (L.pick.other) { const i = document.getElementById('mi-ln-amount'); if (i) i.focus(); } }
        else if (act === 'ln-change') { L.pick.changing = !L.pick.changing; H.render(); }
        else if (act === 'ln-tab') { if (['amount', 'term'].includes(el.dataset.t)) { L.pick.tab = el.dataset.t; H.render(); window.scrollTo(0, 0); } }
        else if (act === 'ln-term') { L.form.terms = Number(el.dataset.v) || 0; paintLive(); }
        else if (act === 'ln-continue') {
            const d = L.data; if (!d) return;
            const q = localCheck(d, L.form).ok ? quoteOf(L.form.terms) : null;
            if (q && q.ok) { L.pick.screen = 'confirm'; L.form.error = ''; H.render(); window.scrollTo(0, 0); }
        }
        else if (act === 'ln-cancel-ask') { S.modal = { type: 'ln-cancel', id: el.dataset.id }; H.render(); }
        else if (act === 'ln-cancel-do') await post(`/loan/${encodeURIComponent(el.dataset.id)}/cancel`, T('l_cancelled'));
        else if (act === 'ln-revoke-ask') { S.modal = { type: 'ln-revoke', id: el.dataset.id }; H.render(); }
        else if (act === 'ln-revoke-do') await post(`/loan/${encodeURIComponent(el.dataset.id)}/revoke`, T('l_revoked'));
        else if (act === 'ln-review') await post(`/loan/${encodeURIComponent(el.dataset.id)}/review`, T('l_review_done'));
        else if (act === 'ln-reload') { L.data = null; H.render(); await load(); }
        else if (act === 'ln-ic-clear') { L.hfilter = ''; H.render(); }
        else if (CH && /^ln-ic-/.test(act)) await CH.click(act, el);
    }
    function submit(form) { if (form.id === 'mi-ln-form') send(); }
    // Al corregir algo se quita el aviso rojo (sin repintar toda la pantalla)
    function clearError() {
        if (!L.form.error) return;
        L.form.error = '';
        const el = document.querySelector('#mi-ln-form .mi-err');
        if (el) el.remove();
    }
    // Al escribir el monto solo entran dígitos y los costos se piden al servidor en su lugar (sin repintar todo, para no perder el cursor); el PIN solo acepta números
    function input(event) {
        const t = event.target;
        if (t.id === 'mi-ln-amount') {
            t.value = t.value.replace(/\D+/g, '').slice(0, 6); L.form.amount = t.value; clearError();
            const a = L.data && allyOf(L.data); if (a) fixTerm(a);
            document.querySelectorAll('.mi-ln-chip2[data-v]').forEach((c) => { const on = c.dataset.v === L.form.amount; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
            askQuotes(false); return true;
        }
        if (t.id === 'mi-ln-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); L.form.pin = t.value; clearError(); return true; }
        return false;
    }
    function change(event) {
        const t = event.target;
        if (t.id === 'mi-ln-ack') { L.form.ack = t.checked; clearError(); return true; }
        if (t.id === 'mi-ln-ally') { L.form.allyId = Number(t.value) || 0; L.form.terms = 0; L.form.amount = ''; L.form.error = ''; L.qs = { key: '', list: [], err: '' }; if (L.data) ensureForm(L.data); H.render(); askQuotes(true); return true; }
        return false;
    }
    return { visible, active, reset, enter, view, modal, click, submit, input, change, icon: ICON_COIN };
};
})();
