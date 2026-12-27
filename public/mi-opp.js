// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · OPORTUNIDADES, pieza 1: INVERTIR (solo información + «Me interesa»; Daniel, 2026-12-12), dentro de la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiOpp, y mi-app.js
// lo arma con lo que necesita (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endOpportunitiesRoutes.js (/api/public/mi/opp/*).
//   · Una pantalla «Inversiones» (se abre desde la ficha de Umbral), SOLO si el servidor dice opportunities.visible en /me (interruptor global abierto). Apagado: ni se pinta (sin parpadeo).
//   · Lista de ofertas publicadas (emisor, mínimo, plazo, rendimiento OBJETIVO «no garantizado», riesgo, modalidad, cupo usado) → detalle (qué es, en qué se usa, cómo sales, aviso de riesgo, aviso si la oferta la hace
//     la misma empresa de la app) → mi perfil de inversionista (3 preguntas; solo yo veo mis respuestas) → «Me interesa» (monto entre el mínimo y el tope sugerido, riesgo permitido por mi perfil y dos casillas).
//   · La app NUNCA pide ni mueve dinero ni guarda tarjetas o cuentas: invertir aquí es información; el contrato y el dinero se manejan fuera, con el emisor. El servidor vuelve a revisar todo.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse; nada de HTML en línea con datos sin escapar.
//   · DISEÑO NUEVO (Daniel, 2026-12-19), el mismo de Préstamos y Adelanto (mi-ln.js / mi-adv.js): LISTA con «Tu perfil» en una tarjeta de color propio (azul) y las ofertas; OFERTA con su tarjeta, el aviso de riesgo y mi participación con un anillo
//     de 3 pasos reales (Interés enviado → Invitado → Inversión registrada); ELEGIR el monto en la vista que cada persona escoge (Pestañas, Tarjetas o Botones: UNA sola elección para Inversiones, Adelanto y Préstamos, guardada en su cuenta con POST /opp/view);
//     y REVISAR Y ENVIAR (las dos casillas). Las reglas no cambian (perfil, riesgo permitido, tope sugerido, casillas, retiro en 5 días): el servidor las vuelve a revisar. Nada de costos ni de rendimientos calculados: el rendimiento sigue siendo OBJETIVO y no garantizado.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const RISK_RANK = { low: 1, medium: 2, high: 3 };
const PROFILE_RANK = { conservative: 1, moderate: 2, aggressive: 3 };
const CAPS = { a: 2000, b: 10000, c: 30000 };

const TXT = {
    es: {
        o_invest: 'Invertir', o_info: 'Aquí solo ves información. El dinero no pasa por esta app: si te interesa, el emisor te contacta y el contrato se firma con él.',
        o_legal: '*Rendimiento objetivo, NO garantizado. Puedes perder parte o todo tu dinero. No es asesoría financiera ni de inversión.', o_example: 'ejemplo', o_min: 'Mínimo', o_term: 'Plazo', o_months: '{n} meses', o_return: 'Rendimiento objetivo*',
        o_return_year: '{n}% anual', o_return_plain: 'Rendimiento objetivo (no garantizado)', o_risk: 'Riesgo', o_risk_low: 'Bajo', o_risk_medium: 'Medio', o_risk_high: 'Alto', o_mode_open: 'Abierta', o_mode_invite: 'Por invitación', o_used: 'Cupo usado',
        o_empty: 'Por ahora no hay ofertas publicadas.', o_loading_err: 'No se pudo cargar. Revisa tu conexión.', o_retry: 'Reintentar', o_back: 'Volver', o_open: 'Ver oferta',
        o_st_interest: 'Interés enviado', o_st_invited: 'Te invitaron a conversar', o_st_invested: 'Inversión registrada', o_st_declined: 'No disponible', o_st_withdrawn: 'Interés retirado',
        o_what: 'Qué es', o_use: 'En qué se usa', o_exit: 'Cómo sales', o_doc: 'Ver documento de la oferta (PDF) [POR CONFIRMAR]', o_risk_warn: 'Riesgo: puedes perder parte o todo tu dinero.',
        o_same_company: 'Esta oferta la hace la misma empresa que te da esta app, por eso te lo avisamos.', o_my_part: 'Mi participación',
        o_mine_interest_note: 'El emisor te contactará. Puedes retirar tu interés sin costo durante {n} días.', o_mine_invited_note: 'El emisor te invitó a conversar. El contrato y el dinero se manejan con él, fuera de la app.',
        o_mine_invested_note: 'El emisor registró tu inversión. Tu contrato y tus pagos están con él.', o_mine_declined_note: 'El emisor te avisó que esta oferta ya no está disponible para ti.', o_withdraw_late: 'Ya pasaron los {n} días para retirar tu interés sin costo desde la app.',
        o_withdraw: 'Retirar mi interés', o_withdraw_ask: '¿Retirar tu interés en «{name}»?', o_withdraw_yes: 'Sí, retirar', o_withdrawn: 'Retiraste tu interés.', o_cancel: 'Cancelar',
        o_prof_title: 'Antes de participar: tu perfil', o_prof_sub: 'Tres preguntas para no ofrecerte algo que no es para ti. Solo tú ves tus respuestas.',
        o_q_h: '¿Por cuánto tiempo podrías dejar este dinero?', o_a_h1: 'Menos de 1 año', o_a_h2: 'De 1 a 3 años', o_a_h3: 'Más de 3 años',
        o_q_t: 'Si pierdes parte del dinero…', o_a_t1: 'No lo soportaría', o_a_t2: 'Me afectaría, pero lo superaría', o_a_t3: 'Lo entiendo y lo acepto',
        o_q_s: 'Mis ahorros aproximados', o_a_sa: 'Menos de $20,000', o_a_sb: 'De $20,000 a $100,000', o_a_sc: 'Más de $100,000',
        o_prof_save: 'Guardar mi perfil', o_prof_saved: 'Perfil guardado.', o_prof_card: 'Mi perfil de inversionista', o_prof_result: 'Tu perfil: {name}', o_prof_edit: 'Cambiar en Mi perfil', o_prof_make: 'Completar en Mi perfil',
        o_prof_none: 'Aún no tienes perfil. Son tres preguntas y solo tú ves tus respuestas.', o_p_conservative: 'Conservador', o_p_moderate: 'Moderado', o_p_aggressive: 'Arriesgado', o_prof_cap: 'Máximo sugerido por oferta: {n} (10% de tus ahorros).',
        o_join: 'Quiero participar', o_amount: '¿Con cuánto? (en pesos)', o_amount_hint: 'Desde {min} hasta {cap}.',
        o_ack1: 'Entiendo que puedo perder parte o todo mi dinero y que el rendimiento no está garantizado.',
        o_ack2: 'Entiendo que esto es información y no asesoría, que el contrato y el dinero se manejan fuera de esta app, y que al enviar comparto con el emisor mi nombre, mi celular, el monto y el resultado de mi perfil.',
        o_consent: 'Al enviar, el emisor recibe solo tu nombre, tu celular, el monto y el resultado de tu perfil (nunca tus respuestas ni tus finanzas). [POR CONFIRMAR con abogado]', o_send: 'Enviar mi interés', o_sent: 'Interés enviado.',
        o_risk_block: 'Esta oferta es de riesgo {risk} y tu perfil es {profile}. No es para ti por ahora.', o_full: 'Esta oferta ya no tiene cupo.', o_below_min: 'Con tu perfil y tus ahorros, el máximo sugerido ({cap}) queda por debajo del mínimo de esta oferta ({min}). No es para ti por ahora.', o_closed_note: 'Esta oferta ya no recibe interés.', o_busy: 'Enviando…',
        e_OPP_OFF: 'Inversiones no está disponible por ahora.', o_e_AMOUNT: 'Escribe un monto en pesos enteros, mayor a cero.', o_e_AMOUNT_MIN: 'El mínimo de esta oferta es {n}.', o_e_AMOUNT_CAP: 'Para tu perfil y tus ahorros, el máximo sugerido es {n}. Es para que no pongas en riesgo lo que necesitas.',
        e_RISK_BLOCK: 'Esta oferta es de más riesgo del que acepta tu perfil. No es para ti por ahora.', e_ACKS: 'Marca las dos casillas para continuar.', e_NO_PROFILE: 'Primero haz tu perfil de inversionista.', e_PROFILE: 'Elige una respuesta en las tres preguntas.',
        e_ALREADY: 'Ya mostraste interés en esta oferta.', e_OFFER_CLOSED: 'Esta oferta ya no recibe interés.', e_FULL: 'Esta oferta ya no tiene cupo.', e_TOO_MANY_INTERESTS: 'Llegaste al máximo de intereses enviados.',
        e_NOT_WITHDRAWABLE: 'Este interés ya no se puede retirar.', e_WITHDRAW_EXPIRED: 'Ya pasó el plazo para retirarlo sin costo desde la app.',
        // DISEÑO NUEVO (2026-12-19), el mismo de Préstamos y Adelanto: textos i_ (y m_opp_ de la ayuda). El diccionario es UNO solo para todos los módulos: una clave repetida pisa a la otra.
        i_hero_k: 'Tu perfil de inversionista', i_hero_none: 'Falta tu perfil de inversionista', i_hero_none_sub: 'Se llena una sola vez en Mi perfil y sirve para todos tus servicios. Son tres preguntas y solo tú ves tus respuestas. Sin perfil no puedes mostrar interés en una oferta.',
        i_hero_cap: 'Máximo sugerido por oferta: {n}', i_hero_cap_sub: '10 % de tus ahorros aproximados. Es para que no pongas en riesgo lo que necesitas.',
        i_row_accepts: 'Riesgo que aceptas', i_acc_conservative: 'Solo bajo', i_acc_moderate: 'Bajo y medio', i_acc_aggressive: 'Bajo, medio y alto', i_row_fit: 'Ofertas que van contigo', i_fit_n: '{n} de {m}',
        i_list_h: 'Ofertas publicadas', i_fit_ok: 'Va con tu perfil', i_fit_no: 'Fuera de tu perfil', i_back: 'Regresar',
        i_d_k: 'La oferta', i_d_from: 'Desde {n}', i_d_from_sub: 'Mínimo para participar',
        i_pick_title: '¿Con cuánto?', i_pick_for: '{name} · {issuer}', i_limit_big: 'Tu máximo sugerido: {n}', i_limit_sub: 'Escoge un monto: verás qué parte de tu máximo es.',
        i_q_amount: '¿Con cuánto quieres participar?', i_q_amount_sub: 'De {min} a {max}, en pesos enteros.', i_amt_group: 'Montos sugeridos',
        i_card_of: 'de tu máximo', i_badge_min: 'Lo mínimo', i_badge_cap: 'Tu máximo sugerido',
        i_will_ask: 'Mostrarás interés por', i_will_sub: '{n} % de tu máximo sugerido', i_big_title: 'Tu interés', i_big_sub: '{offer} · rendimiento objetivo {ret} % anual (no garantizado)',
        i_tab_amount: 'Monto', i_tab_sum: 'Resumen', i_next_sum: 'Siguiente: ver el resumen', i_change: 'Cambiar', i_other_amt: 'Escribir otro monto', i_other_hide: 'Ocultar', i_continue: 'Continuar', i_continue_n: 'Continuar con {n}',
        i_sum_offer: 'Oferta', i_sum_amount: 'Tu monto', i_sum_pct: 'De tu máximo sugerido', i_sum_pct_v: '{n} %',
        i_review_title: 'Revisa y envía', i_review_sum: 'Lo que enviarás', i_risk: 'Puedes perder parte o todo tu dinero y el rendimiento no está garantizado: participa solo con dinero que no vayas a necesitar pronto.',
        i_stp_interest: 'Enviado', i_stp_invited: 'Invitado', i_stp_invested: 'Registrada', i_ring_aria: 'Avance de tu participación', i_ring_step: 'Paso {n} de {c}',
        i_vw_label: 'Vista de los montos', i_vw_tabs: 'Pestañas', i_vw_cards: 'Tarjetas', i_vw_chips: 'Botones', i_vw_tabs_d: 'Una pestaña para el monto y otra para el resumen.', i_vw_cards_d: 'Cada monto con la parte de tu máximo que es.', i_vw_chips_d: 'Los montos en botones y un solo resumen grande.',
        i_vw_rec: 'Recomendada', i_vw_ask: '¿Cómo quieres ver tus inversiones?', i_vw_ask_sub: 'Es una sola elección para Inversiones, Adelanto y Préstamos. Escoge la que te sea más fácil; puedes cambiarla cuando quieras con los tres íconos de arriba.', i_vw_ok: 'Listo', i_vw_saved_off: 'No se pudo guardar tu elección; por ahora se usa en esta pantalla.',
        m_opp_offer: 'Abre esta oferta para ver sus detalles.', m_opp_offer_e: 'Para leer qué es, en qué se usa y cómo sales antes de participar.',
        m_opp_pick: 'Pasa a escoger con cuánto quieres participar.', m_opp_pick_e: 'Para mostrar interés por $5,000 en esta oferta.', m_opp_back: 'Regresa un paso.', m_opp_back_e: 'De «Revisa y envía» a elegir el monto, o de elegir el monto a la oferta.',
        m_opp_profile: 'Te lleva a Mi perfil, donde están tus tres preguntas de inversionista.', m_opp_profile_e: 'Se llenan una sola vez; al guardarlas regresas aquí.', m_opp_vista: 'Cambia cómo ves los montos: Pestañas, Tarjetas o Botones.', m_opp_vista_e: 'Se guarda en tu cuenta y vale también para Adelanto y Préstamos.',
        m_opp_vpick: 'Marca la vista que prefieres.', m_opp_vpick_e: 'Tarjetas muestra cada monto con la parte de tu máximo que es.', m_opp_vok: 'Guarda tu elección y sigue.', m_opp_vok_e: 'Después puedes cambiarla con los tres íconos de arriba.',
        m_opp_amt: 'Escoge este monto.', m_opp_amt_e: 'Con $5,000 verás qué parte de tu máximo sugerido es.', m_opp_other: 'Te deja escribir un monto que no está en la lista.', m_opp_other_e: 'Para participar con $3,300.',
        m_opp_tab: 'Cambia entre el monto y su resumen.', m_opp_tab_e: 'Para revisar el resumen antes de seguir.', m_opp_continue: 'Pasa a «Revisa y envía».', m_opp_continue_e: 'Ahí marcas las dos casillas y envías tu interés.',
        m_opp_ack1: 'Es tu aviso de que puedes perder dinero.', m_opp_ack1_e: 'Sin marcarla no se envía tu interés.', m_opp_ack2: 'Es tu aviso de que esto es información y no asesoría.', m_opp_ack2_e: 'También dice qué datos recibe el emisor.',
        m_opp_withdraw: 'Retira tu interés sin costo, dentro de los días que se permite.', m_opp_withdraw_e: 'Si cambiaste de idea al día siguiente.', m_opp_withdraw_yes: 'Confirma que retiras tu interés.', m_opp_withdraw_yes_e: 'El emisor ya no te contactará por esta oferta.', m_opp_reload: 'Intenta cargar la pantalla otra vez.', m_opp_reload_e: 'Cuando no había señal.',
    },
    en: {
        o_invest: 'Invest', o_info: 'Here you only see information. Money does not go through this app: if you are interested, the issuer contacts you and the contract is signed with them.',
        o_legal: '*Target return, NOT guaranteed. You can lose part or all of your money. This is not financial or investment advice.', o_example: 'example', o_min: 'Minimum', o_term: 'Term', o_months: '{n} months', o_return: 'Target return*',
        o_return_year: '{n}% per year', o_return_plain: 'Target return (not guaranteed)', o_risk: 'Risk', o_risk_low: 'Low', o_risk_medium: 'Medium', o_risk_high: 'High', o_mode_open: 'Open', o_mode_invite: 'By invitation', o_used: 'Capacity used',
        o_empty: 'There are no published offers right now.', o_loading_err: 'Could not load. Check your connection.', o_retry: 'Try again', o_back: 'Back', o_open: 'See offer',
        o_st_interest: 'Interest sent', o_st_invited: 'You were invited to talk', o_st_invested: 'Investment recorded', o_st_declined: 'Not available', o_st_withdrawn: 'Interest withdrawn',
        o_what: 'What it is', o_use: 'What the money is used for', o_exit: 'How you exit', o_doc: 'See the offer document (PDF) [POR CONFIRMAR]', o_risk_warn: 'Risk: you can lose part or all of your money.',
        o_same_company: 'This offer is made by the same company that gives you this app, so we are telling you.', o_my_part: 'My participation',
        o_mine_interest_note: 'The issuer will contact you. You can withdraw your interest at no cost for {n} days.', o_mine_invited_note: 'The issuer invited you to talk. The contract and the money are handled with them, outside the app.',
        o_mine_invested_note: 'The issuer recorded your investment. Your contract and your payments are with them.', o_mine_declined_note: 'The issuer told you this offer is no longer available to you.', o_withdraw_late: 'The {n} days to withdraw your interest at no cost from the app have passed.',
        o_withdraw: 'Withdraw my interest', o_withdraw_ask: 'Withdraw your interest in “{name}”?', o_withdraw_yes: 'Yes, withdraw', o_withdrawn: 'You withdrew your interest.', o_cancel: 'Cancel',
        o_prof_title: 'Before taking part: your profile', o_prof_sub: 'Three questions so we do not offer you something that is not for you. Only you see your answers.',
        o_q_h: 'For how long could you leave this money?', o_a_h1: 'Less than 1 year', o_a_h2: '1 to 3 years', o_a_h3: 'More than 3 years',
        o_q_t: 'If you lose part of the money…', o_a_t1: 'I could not bear it', o_a_t2: 'It would hurt, but I would get through it', o_a_t3: 'I understand and accept it',
        o_q_s: 'My approximate savings', o_a_sa: 'Less than $20,000', o_a_sb: '$20,000 to $100,000', o_a_sc: 'More than $100,000',
        o_prof_save: 'Save my profile', o_prof_saved: 'Profile saved.', o_prof_card: 'My investor profile', o_prof_result: 'Your profile: {name}', o_prof_edit: 'Change it in My profile', o_prof_make: 'Complete it in My profile',
        o_prof_none: 'You do not have a profile yet. It is three questions and only you see your answers.', o_p_conservative: 'Conservative', o_p_moderate: 'Moderate', o_p_aggressive: 'Aggressive', o_prof_cap: 'Suggested maximum per offer: {n} (10% of your savings).',
        o_join: 'I want to take part', o_amount: 'How much? (in pesos)', o_amount_hint: 'From {min} up to {cap}.',
        o_ack1: 'I understand I can lose part or all of my money and that the return is not guaranteed.',
        o_ack2: 'I understand this is information and not advice, that the contract and the money are handled outside this app, and that by sending I share with the issuer my name, my cell phone, the amount and my profile result.',
        o_consent: 'When you send, the issuer receives only your name, your cell phone, the amount and your profile result (never your answers or your finances). [POR CONFIRMAR con abogado]', o_send: 'Send my interest', o_sent: 'Interest sent.',
        o_risk_block: 'This offer is {risk} risk and your profile is {profile}. It is not for you for now.', o_full: 'This offer has no capacity left.', o_below_min: 'With your profile and savings, the suggested maximum ({cap}) is below the minimum for this offer ({min}). It is not for you for now.', o_closed_note: 'This offer no longer receives interest.', o_busy: 'Sending…',
        e_OPP_OFF: 'Investments is not available right now.', o_e_AMOUNT: 'Enter an amount in whole pesos, greater than zero.', o_e_AMOUNT_MIN: 'The minimum for this offer is {n}.', o_e_AMOUNT_CAP: 'For your profile and your savings, the suggested maximum is {n}. It is so you do not put at risk what you need.',
        e_RISK_BLOCK: 'This offer is riskier than your profile accepts. It is not for you for now.', e_ACKS: 'Check both boxes to continue.', e_NO_PROFILE: 'First make your investor profile.', e_PROFILE: 'Choose an answer for the three questions.',
        e_ALREADY: 'You already showed interest in this offer.', e_OFFER_CLOSED: 'This offer no longer receives interest.', e_FULL: 'This offer has no capacity left.', e_TOO_MANY_INTERESTS: 'You reached the maximum number of interests sent.',
        e_NOT_WITHDRAWABLE: 'This interest can no longer be withdrawn.', e_WITHDRAW_EXPIRED: 'The period to withdraw it at no cost from the app has passed.',
        // NEW DESIGN (2026-12-19), the same as Loans and Advance: i_ texts (and m_opp_ for help). The dictionary is ONE for all modules: a repeated key overrides the other.
        i_hero_k: 'Your investor profile', i_hero_none: 'Your investor profile is missing', i_hero_none_sub: 'You fill it in once in My profile and it works for all your services. It is three questions and only you see your answers. Without a profile you cannot show interest in an offer.',
        i_hero_cap: 'Suggested maximum per offer: {n}', i_hero_cap_sub: '10% of your approximate savings. It is so you do not put at risk what you need.',
        i_row_accepts: 'Risk you accept', i_acc_conservative: 'Low only', i_acc_moderate: 'Low and medium', i_acc_aggressive: 'Low, medium and high', i_row_fit: 'Offers that fit you', i_fit_n: '{n} of {m}',
        i_list_h: 'Published offers', i_fit_ok: 'Fits your profile', i_fit_no: 'Outside your profile', i_back: 'Back',
        i_d_k: 'The offer', i_d_from: 'From {n}', i_d_from_sub: 'Minimum to take part',
        i_pick_title: 'How much?', i_pick_for: '{name} · {issuer}', i_limit_big: 'Your suggested maximum: {n}', i_limit_sub: 'Pick an amount: you will see what part of your maximum it is.',
        i_q_amount: 'How much do you want to take part with?', i_q_amount_sub: 'From {min} to {max}, in whole pesos.', i_amt_group: 'Suggested amounts',
        i_card_of: 'of your maximum', i_badge_min: 'The minimum', i_badge_cap: 'Your suggested maximum',
        i_will_ask: 'You will show interest for', i_will_sub: '{n}% of your suggested maximum', i_big_title: 'Your interest', i_big_sub: '{offer} · target return {ret}% per year (not guaranteed)',
        i_tab_amount: 'Amount', i_tab_sum: 'Summary', i_next_sum: 'Next: see the summary', i_change: 'Change', i_other_amt: 'Type another amount', i_other_hide: 'Hide', i_continue: 'Continue', i_continue_n: 'Continue with {n}',
        i_sum_offer: 'Offer', i_sum_amount: 'Your amount', i_sum_pct: 'Of your suggested maximum', i_sum_pct_v: '{n}%',
        i_review_title: 'Review and send', i_review_sum: 'What you will send', i_risk: 'You can lose part or all of your money and the return is not guaranteed: take part only with money you will not need soon.',
        i_stp_interest: 'Sent', i_stp_invited: 'Invited', i_stp_invested: 'Recorded', i_ring_aria: 'Progress of your participation', i_ring_step: 'Step {n} of {c}',
        i_vw_label: 'How amounts are shown', i_vw_tabs: 'Tabs', i_vw_cards: 'Cards', i_vw_chips: 'Buttons', i_vw_tabs_d: 'One tab for the amount and another for the summary.', i_vw_cards_d: 'Each amount with the part of your maximum it is.', i_vw_chips_d: 'Amounts as buttons and one big summary.',
        i_vw_rec: 'Recommended', i_vw_ask: 'How do you want to see your investments?', i_vw_ask_sub: 'It is one choice for Investments, Advance and Loans. Pick whichever is easiest for you; you can change it any time with the three icons at the top.', i_vw_ok: 'Done', i_vw_saved_off: 'Your choice could not be saved; for now it is used on this screen.',
        m_opp_offer: 'Opens this offer to see its details.', m_opp_offer_e: 'To read what it is, what the money is used for and how you exit before taking part.',
        m_opp_pick: 'Goes to choosing how much you want to take part with.', m_opp_pick_e: 'To show interest for $5,000 in this offer.', m_opp_back: 'Goes back one step.', m_opp_back_e: 'From «Review and send» to picking the amount, or from picking the amount to the offer.',
        m_opp_profile: 'Takes you to My profile, where your three investor questions are.', m_opp_profile_e: 'You fill them in once; when you save them you come back here.', m_opp_vista: 'Changes how amounts are shown: Tabs, Cards or Buttons.', m_opp_vista_e: 'It is saved in your account and also applies to Advance and Loans.',
        m_opp_vpick: 'Marks the view you prefer.', m_opp_vpick_e: 'Cards shows each amount with the part of your maximum it is.', m_opp_vok: 'Saves your choice and goes on.', m_opp_vok_e: 'You can change it later with the three icons at the top.',
        m_opp_amt: 'Picks this amount.', m_opp_amt_e: 'With $5,000 you will see what part of your suggested maximum it is.', m_opp_other: 'Lets you type an amount that is not in the list.', m_opp_other_e: 'To take part with $3,300.',
        m_opp_tab: 'Switches between the amount and its summary.', m_opp_tab_e: 'To review the summary before going on.', m_opp_continue: 'Goes to «Review and send».', m_opp_continue_e: 'There you check the two boxes and send your interest.',
        m_opp_ack1: 'Your notice that you can lose money.', m_opp_ack1_e: 'Without checking it your interest is not sent.', m_opp_ack2: 'Your notice that this is information and not advice.', m_opp_ack2_e: 'It also says what data the issuer receives.',
        m_opp_withdraw: 'Withdraws your interest at no cost, within the days allowed.', m_opp_withdraw_e: 'If you changed your mind the next day.', m_opp_withdraw_yes: 'Confirms that you withdraw your interest.', m_opp_withdraw_yes_e: 'The issuer will no longer contact you about this offer.', m_opp_reload: 'Tries to load the screen again.', m_opp_reload_e: 'When there was no signal.',
    },
};
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>';
const VIEWS = ['tabs', 'cards', 'chips'];
const STEP_OF = { interest: 1, invited: 2, invested: 3 }; // los 3 pasos REALES del anillo (no es un porcentaje inventado); «No disponible» y «Retirado» no son pasos
const STEP_KEYS = ['interest', 'invited', 'invested'];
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

window.MiOpp = function MiOpp(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const freshForm = () => ({ amount: '', ack1: false, ack2: false, error: '', busy: false });
    const freshProfile = (p, back) => ({ horizon: p ? String(p.horizon) : '1', tolerance: p ? String(p.tolerance) : '1', savings: p ? p.savings : 'a', error: '', busy: false, back: back || 'list' });
    const freshPick = () => ({ tab: 'amount', other: false });
    // screen: list (el perfil y las ofertas) → detail (una oferta) → pick (elegir el monto, en la vista que escogió la persona) → confirm (revisar y enviar) · profile (las tres preguntas)
    // pf: Mi perfil (Perfil único, 2026-12-20). El perfil de inversionista se llena SOLO en Mi perfil: Inversiones manda para allá (attachProfile). profileKnown = ya se leyó si la persona tiene perfil.
    let PF = null;
    const O = { filter: '', profileKnown: false, screen: 'list', offers: null, profile: null, limits: { withdrawDays: 5 }, prefs: { view: '' }, vista: '', selId: 0, form: freshForm(), pf: freshProfile(null), pick: freshPick(), error: '', seq: 0 };
    const visible = () => !!(S.me && S.me.opportunities && S.me.opportunities.visible);
    // Gráficos de inicio (2026-12-22, mi-opp-charts.js): arriba de la lista; si la lectura no llegó (sin internet, error) la pantalla queda como siempre. Tocar una cifra deja la lista filtrada por ese estado.
    const CH = typeof window.MiOppCharts === 'function' ? window.MiOppCharts(H, {
        money: (n) => `$${Number(n).toLocaleString(H.locale())}`, withdrawDays: () => (O.limits && O.limits.withdrawDays) || 5,
        tz: () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } },
        goStatus: (status) => { O.filter = status; O.screen = 'list'; H.render(); setTimeout(() => { const el = document.getElementById('mi-opp-list'); if (el) el.scrollIntoView({ block: 'start' }); }, 0); },
        openOffer: (id) => { O.selId = Number(id); O.form = freshForm(); O.pick = freshPick(); O.screen = 'detail'; H.render(); window.scrollTo(0, 0); },
    }) : null;
    const money = (n) => `$${Number(n).toLocaleString(H.locale())}`;
    const days = () => (O.limits && O.limits.withdrawDays) || 5;
    // La vista que la persona escogió (guardada en su cuenta, la misma de Préstamos y Adelanto); sin escoger, «Tarjetas»
    const viewMode = () => { const v = O.vista || (O.prefs && O.prefs.view) || ''; return VIEWS.includes(v) ? v : 'cards'; };
    const hasChosenView = () => !!(O.vista || (O.prefs && O.prefs.view));

    // Si el servidor dice que Oportunidades ya no está (interruptor cerrado), se vuelve a Inicio y se vuelve a leer /me para que la pestaña desaparezca
    function bad(e, quiet) {
        if (e && e.code === 'OPP_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; reset(); H.reloadMe(); return true; }
        return H.fail(e, quiet);
    }
    function errText(e) {
        const code = (e && e.code) || 'ERROR';
        if (code === 'AMOUNT_MIN') return T('o_e_AMOUNT_MIN', { n: money(e.detail) });
        if (code === 'AMOUNT_CAP') return T('o_e_AMOUNT_CAP', { n: money(e.detail) });
        if (code === 'AMOUNT') return T('o_e_AMOUNT');
        return H.errText(e);
    }
    function reset() { if (CH) CH.reset(); O.filter = ''; O.screen = 'list'; O.offers = null; O.profile = null; O.profileKnown = false; O.selId = 0; O.form = freshForm(); O.pf = freshProfile(null); O.pick = freshPick(); O.vista = ''; O.prefs = { view: '' }; O.error = ''; O.seq += 1; }

    // ---- datos ----
    async function load() {
        const seq = ++O.seq;
        O.error = '';
        try {
            const out = await H.api('GET', '/opp/offers');
            if (seq !== O.seq) return;
            O.offers = out.offers || []; O.profile = out.profile || null; O.profileKnown = true; O.limits = out.limits || O.limits; O.prefs = out.prefs || O.prefs;
            if (CH) CH.load().then(() => { if (seq === O.seq && S.tab === 'opp' && !S.view && !S.modal && O.screen === 'list') H.render(); });
        } catch (e) {
            if (seq !== O.seq) return;
            if (bad(e, true)) return;
            if (O.offers === null) O.offers = [];
            O.error = e && e.code === 'OFFLINE' ? T('offline') : T('o_loading_err');
        }
        if (S.tab === 'opp' && !S.view && !S.modal) H.render();
    }
    function enter() { O.filter = ''; O.screen = 'list'; O.form = freshForm(); O.pick = freshPick(); load(); }

    // ---- piezas ----
    const nb = (s) => String(s).replace(/ /g, ' '); // «11% anual» y «12 meses» no se parten en dos renglones
    const rowOf = (label, value, wrapOk) => `<div><span>${esc(label)}</span><b${wrapOk ? ' class="w"' : ''}>${esc(value)}</b></div>`; // wrapOk: el valor puede partirse en renglones (un nombre largo); los demás valores van en un solo renglón
    const riskText = (risk) => T(`o_risk_${risk}`);
    const modeText = (mode) => T(`o_mode_${mode}`);
    const profileText = (p) => T(`o_p_${p}`);
    const issuerLine = (o) => `${esc(o.issuerName)}${o.isExample ? ` · ${esc(T('o_example'))}` : ''}`;
    const statusChip = (mine) => (mine && mine.status !== 'withdrawn' ? `<span class="mi-opp-chip mine">${esc(T(`o_st_${mine.status}`))}</span>` : '');
    const stat = (label, value) => `<span class="mi-opp-stat"><small>${esc(label)}</small><strong>${esc(value)}</strong></span>`;
    const numbers = (o) => `<span class="mi-opp-nums">${stat(T('o_min'), money(o.minPesos))}${stat(T('o_term'), T('o_months', { n: o.termMonths }))}${stat(T('o_return'), T('o_return_year', { n: o.returnPct }))}${stat(T('o_risk'), riskText(o.risk))}</span>`;
    const blocked = (o) => !!(O.profile && RISK_RANK[o.risk] > PROFILE_RANK[O.profile.result]);
    const selected = () => (O.offers || []).find((x) => x.id === O.selId) || null;
    const goBtn = (label, act, ok, data) => `<button type="button" class="mi-ln-go" data-act="${act}" ${data || ''} ${ok ? '' : 'disabled'}>${esc(label)}</button>`;
    // ¿Se le puede ofrecer «Quiero participar»? (el servidor vuelve a revisar todo)
    const canJoin = (o) => !!(o && !o.mine && o.status === 'published' && !o.full && O.profile && !blocked(o) && O.profile.capPesos >= o.minPesos);
    // Los montos sugeridos: el mínimo de la oferta, el máximo sugerido y tres en medio (a cuartos del máximo, en múltiplos de $100 si se puede)
    function presets(o) {
        const cap = O.profile ? O.profile.capPesos : 0; const min = o.minPesos;
        if (cap < min) return [];
        const unit = cap >= 1000 ? 100 : 50;
        const set = new Set([min, cap]);
        [0.25, 0.5, 0.75].forEach((f) => { const v = Math.floor((cap * f) / unit) * unit; if (v > min && v < cap) set.add(v); });
        return [...set].sort((a, b) => a - b);
    }
    const pctOf = (amount) => (O.profile && O.profile.capPesos ? Math.min(100, Math.round((amount / O.profile.capPesos) * 100)) : 0);
    // El formulario siempre apunta a un monto que alcanza (el mínimo de la oferta, lo más prudente)
    function ensureForm(o) {
        const f = O.form; const cap = O.profile ? O.profile.capPesos : 0;
        if (f.amount && (Number(f.amount) < o.minPesos || Number(f.amount) > cap)) f.amount = '';
        if (!f.amount) f.amount = String(o.minPesos);
    }
    // Lo que se puede revisar sin preguntar al servidor (forma del monto, mínimo y máximo)
    function localCheck(o) {
        const f = O.form; const cap = O.profile ? O.profile.capPesos : 0;
        if (!/^\d{1,10}$/.test(f.amount) || !Number(f.amount)) return { none: true };
        const amount = Number(f.amount);
        if (amount < o.minPesos) return { msg: T('o_e_AMOUNT_MIN', { n: money(o.minPesos) }) };
        if (amount > cap) return { msg: T('o_e_AMOUNT_CAP', { n: money(cap) }) };
        return { ok: true, amount, pct: pctOf(amount) };
    }

    // ---- pantalla 1: tu perfil y las ofertas ----
    function heroHtml() {
        const p = O.profile;
        if (!p) {
            return `<section class="mi-ln-hero" aria-label="${esc(T('i_hero_k'))}"><span class="k">${esc(T('i_hero_k'))}</span>
                <div><span class="big">${esc(T('i_hero_none'))}</span><span class="sub">${esc(T('i_hero_none_sub'))}</span></div>
                <button type="button" class="mi-ln-cta" data-act="opp-profile">${esc(T('o_prof_make'))}</button></section>`;
        }
        const pub = (O.offers || []).filter((o) => o.status === 'published' && !o.mine);
        const fit = pub.filter((o) => !blocked(o) && p.capPesos >= o.minPesos).length;
        return `<section class="mi-ln-hero" aria-label="${esc(T('i_hero_k'))}"><span class="k">${esc(T('i_hero_k'))}</span>
            <div><span class="big">${esc(profileText(p.result))}</span><span class="sub">${esc(T('i_hero_cap', { n: money(p.capPesos) }))}</span></div>
            <div class="rows">${rowOf(T('i_row_accepts'), T(`i_acc_${p.result}`))}${pub.length ? rowOf(T('i_row_fit'), T('i_fit_n', { n: fit, m: pub.length })) : ''}</div>
            <button type="button" class="mi-ln-cta" data-act="opp-profile">${esc(T('o_prof_edit'))}</button></section>
            <p class="mi-ln-note">${esc(T('i_hero_cap_sub'))}</p>`;
    }
    function offerCard(o) {
        const used = o.usedPct == null ? '' : `<span class="mi-opp-chip">${esc(T('o_used'))} ${esc(o.usedPct)}%</span>`;
        const fit = !o.mine && o.status === 'published' && O.profile ? `<span class="mi-opp-chip ${blocked(o) ? 'warn' : 'ok'}">${esc(T(blocked(o) ? 'i_fit_no' : 'i_fit_ok'))}</span>` : '';
        return `<button type="button" class="mi-opp-offer" data-act="opp-open" data-id="${esc(o.id)}"><span class="mi-opp-by">${issuerLine(o)}</span><b>${esc(o.name)}</b>${numbers(o)}<span class="mi-opp-chips"><span class="mi-opp-chip ${o.mode === 'open' ? 'ok' : 'warn'}">${esc(modeText(o.mode))}</span>${fit}${used}${statusChip(o.mine)}</span></button>`;
    }
    function listView() {
        let body;
        if (O.offers === null) body = `<p class="mi-muted">${esc(T('loading'))}</p>`;
        else if (O.error && !O.offers.length) body = `<p class="mi-err" role="alert">${esc(O.error)}</p><button type="button" class="mi-btn block" data-act="opp-reload">${esc(T('o_retry'))}</button>`;
        else {
            const shown = O.filter ? O.offers.filter((o) => o.mine && o.mine.status === O.filter) : O.offers;
            const chip = O.filter ? `<p class="sc-filter"><span>${esc(T('ioc_filter_on', { s: T(`ioc_s_${O.filter}`) }))}</span><button type="button" data-act="opp-ic-clear">${esc(T('ioc_filter_clear'))}</button></p>` : '';
            body = O.offers.length ? `<div id="mi-opp-list" class="sc-anchor"><h2 class="mi-opp-h">${esc(T('i_list_h'))}</h2>${chip}${shown.length ? `<div class="mi-list">${shown.map(offerCard).join('')}</div>` : `<p class="mi-empty">${esc(T('ioc_filter_none'))}</p>`}</div>` : `<p class="mi-empty">${esc(T('o_empty'))}</p>`;
        }
        // Inversiones es su propia pantalla (Daniel, 2026-12-19): título «Inversiones» y nada de los otros servicios (Préstamos y Adelanto tienen la suya)
        return `<main class="mi-main mi-opp mi-invest"><h1 class="mi-sr">${esc(T('svcInvTitle'))}</h1>
            <p class="mi-note">${esc(T('o_info'))}</p>${window.MiReports ? window.MiReports.button('invest') : ''}${O.offers === null ? '' : heroHtml()}${O.offers === null || !CH ? '' : CH.view()}${body}<p class="mi-opp-legal">${esc(T('o_legal'))}</p></main>`;
    }

    // ---- pantalla 2: una oferta (y mi participación, con su anillo de 3 pasos reales) ----
    // El anillo: un tramo por paso REAL (Interés enviado → Invitado a conversar → Inversión registrada). Nunca un porcentaje inventado.
    function ringHtml(mine) {
        const step = STEP_OF[mine.status] || 0; if (!step) return '';
        const R = 76; const gap = 20; const seg = (360 - gap * RING_STEPS) / RING_STEPS; let drawn = '';
        for (let i = 0; i < RING_STEPS; i += 1) { const a0 = i * (seg + gap) + gap / 2; drawn += `<path d="${arcPath(90, 90, R, a0, a0 + seg)}" class="${i < step ? 'on' : ''}"/>`; }
        const list = STEP_KEYS.map((k, i) => `<li class="${i + 1 < step ? 'done' : ''}${i + 1 === step ? ' now' : ''}"${i + 1 === step ? ' aria-current="step"' : ''}>${esc(T(`i_stp_${k}`))}</li>`).join('');
        return `<div class="mi-ln-ring" role="img" aria-label="${esc(`${T('i_ring_aria')}: ${T('i_ring_step', { n: step, c: RING_STEPS })}`)}"><svg viewBox="0 0 180 180" aria-hidden="true">${drawn}</svg><div class="ct"><b>${step}/${RING_STEPS}</b><small>${esc(T(`i_stp_${mine.status}`))}</small></div></div><ol class="mi-ln-stps">${list}</ol>`;
    }
    function offerHero(o) {
        const rows = `${rowOf(T('o_term'), nb(T('o_months', { n: o.termMonths })))}${rowOf(T('o_risk'), riskText(o.risk))}${rowOf(T('o_return_plain'), nb(T('o_return_year', { n: o.returnPct })))}${o.usedPct == null ? '' : rowOf(T('o_used'), `${o.usedPct}%`)}`;
        return `<section class="mi-ln-hero" aria-label="${esc(o.name)}"><span class="k">${esc(T('i_d_k'))}${o.isExample ? `<em>${esc(T('o_example'))}</em>` : ''}</span>
            <div><span class="big">${esc(T('i_d_from', { n: money(o.minPesos) }))}</span><span class="sub">${esc(T('i_d_from_sub'))} · ${esc(o.issuerName)}</span></div>
            <div class="rows">${rows}</div>
            ${canJoin(o) ? `<button type="button" class="mi-ln-cta" data-act="opp-pick" data-id="${esc(o.id)}">${esc(T('o_join'))}</button>` : ''}</section>`;
    }
    // Todo lo que explica por qué NO se puede participar (o cómo va mi participación); si se puede, el botón está en la tarjeta de arriba
    function participation(o) {
        const mine = o.mine;
        if (mine) {
            const notes = { interest: T('o_mine_interest_note', { n: days() }), invited: T('o_mine_invited_note'), invested: T('o_mine_invested_note'), declined: T('o_mine_declined_note') };
            const withdraw = mine.canWithdraw ? `<button type="button" class="mi-btn small danger" data-act="opp-withdraw-ask" data-id="${esc(mine.id)}">${esc(T('o_withdraw'))}</button>`
                : (['interest', 'invited'].includes(mine.status) ? `<p class="mi-muted" style="margin:0">${esc(T('o_withdraw_late', { n: days() }))}</p>` : '');
            return `<section class="mi-card mi-opp-mine"><div class="mi-card-title"><h2>${esc(T('o_my_part'))}</h2>${statusChip(mine)}</div><p style="margin:0"><strong>${esc(T(`o_st_${mine.status}`))}</strong> · ${esc(money(mine.amountPesos))}</p>${ringHtml(mine)}<p class="mi-muted" style="margin:0">${esc(notes[mine.status] || '')}</p>${withdraw}</section>`;
        }
        if (o.status !== 'published') return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('o_closed_note'))}</p></section>`;
        if (o.full) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('o_full'))}</p></section>`;
        if (!O.profile) return `<section class="mi-card"><h2>${esc(T('o_prof_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('o_prof_sub'))}</p><button type="button" class="mi-btn" data-act="opp-profile">${esc(T('o_prof_make'))}</button></section>`;
        if (blocked(o)) return `<section class="mi-card"><p class="mi-note" style="margin:0">${esc(T('o_risk_block', { risk: riskText(o.risk).toLowerCase(), profile: profileText(O.profile.result).toLowerCase() }))}</p><button type="button" class="mi-btn small ghost" data-act="opp-profile">${esc(T('o_prof_edit'))}</button></section>`;
        if (O.profile.capPesos < o.minPesos) return `<section class="mi-card"><p class="mi-note" style="margin:0">${esc(T('o_below_min', { cap: money(O.profile.capPesos), min: money(o.minPesos) }))}</p><button type="button" class="mi-btn small ghost" data-act="opp-profile">${esc(T('o_prof_edit'))}</button></section>`;
        return '';
    }
    const barHtml = (title, backAct, withViews) => `<div class="mi-ln-bar"><button type="button" class="mi-ln-back" data-act="${backAct}" aria-label="${esc(T('i_back'))}">${I_BACK}</button><h1>${esc(title)}</h1>${withViews ? viewSwitch() : ''}</div>`;
    function detailView() {
        const o = selected();
        if (!o) return listView();
        return `<main class="mi-main mi-opp mi-invest mi-ln-flow">${barHtml(o.name, 'opp-back', false)}<div class="mi-ln-flow-body">
            ${offerHero(o)}
            <p class="mi-opp-warn" role="note"><b>${esc(T('o_risk_warn'))}</b>${o.sameCompany ? ` <b>${esc(T('o_same_company'))}</b>` : ''}</p>
            ${participation(o)}
            <section class="mi-card"><h3>${esc(T('o_what'))}</h3><p class="mi-opp-text">${esc(o.what)}</p><h3>${esc(T('o_use'))}</h3><p class="mi-opp-text">${esc(o.use)}</p><h3>${esc(T('o_exit'))}</h3><p class="mi-opp-text">${esc(o.exit)}</p>
                <button type="button" class="mi-btn small ghost" disabled>${esc(T('o_doc'))}</button></section></div><p class="mi-opp-legal">${esc(T('o_legal'))}</p></main>`;
    }

    // ---- pantalla 3: elegir el monto (tres vistas a escoger: Pestañas, Tarjetas, Botones) ----
    function viewSwitch() {
        const cur = viewMode();
        return `<div class="mi-ln-vw" role="group" aria-label="${esc(T('i_vw_label'))}">${VIEWS.map((v) => `<button type="button" class="${cur === v ? 'on' : ''}" data-act="opp-vista" data-v="${v}" aria-pressed="${cur === v}" aria-label="${esc(T(`i_vw_${v}`))}" title="${esc(T(`i_vw_${v}`))}">${I_VIEW[v]}</button>`).join('')}</div>`;
    }
    const segHtml = () => `<div class="mi-ln-seg" role="tablist">${['amount', 'sum'].map((t) => `<button type="button" role="tab" class="${O.pick.tab === t ? 'on' : ''}" aria-selected="${O.pick.tab === t}" data-act="opp-tab" data-t="${t}">${esc(T(`i_tab_${t}`))}</button>`).join('')}</div>`;
    // «Escribir otro monto»: el campo vive fuera de lo que se repinta al escribir, para no perder el cursor
    function otherField(o) {
        const f = O.form;
        const input = O.pick.other
            ? `<div class="mi-field mi-ln-other"><label for="mi-opp-amount">${esc(T('o_amount'))}</label><input id="mi-opp-amount" class="mi-opp-big" type="text" inputmode="numeric" autocomplete="off" maxlength="10" value="${esc(f.amount)}"><span class="mi-muted">${esc(T('o_amount_hint', { min: money(o.minPesos), cap: money(O.profile.capPesos) }))}</span></div>`
            : '';
        return `<button type="button" class="mi-ln-link" data-act="opp-other">${esc(T(O.pick.other ? 'i_other_hide' : 'i_other_amt'))}</button>${input}`;
    }
    function chipsHtml(o) {
        const f = O.form;
        return `<div class="mi-ln-q">${esc(T('i_q_amount'))}<small>${esc(T('i_q_amount_sub', { min: money(o.minPesos), max: money(O.profile.capPesos) }))}</small></div>
            <div class="mi-ln-chips" role="group" aria-label="${esc(T('i_amt_group'))}">${presets(o).map((v) => { const on = String(v) === f.amount; return `<button type="button" class="mi-ln-chip2${on ? ' on' : ''}" data-act="opp-amt" data-v="${v}" aria-pressed="${on}">${esc(money(v))}</button>`; }).join('')}</div>`;
    }
    // La vista «Tarjetas»: cada monto con la parte de tu máximo que es, del MISMO tamaño; «Lo mínimo» al más chico y «Tu máximo sugerido» al más grande
    function cardsHtml(o) {
        const f = O.form; const list = presets(o);
        const cards = list.map((v, i) => {
            const on = String(v) === f.amount;
            const badge = list.length > 1 ? (i === 0 ? `<em class="bd">${esc(T('i_badge_min'))}</em>` : i === list.length - 1 ? `<em class="bd">${esc(T('i_badge_cap'))}</em>` : '') : '';
            return `<button type="button" class="mi-ln-term${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-act="opp-amt" data-v="${v}"><span class="rd"></span><span class="m"><b>${esc(money(v))}</b>${badge}</span><span class="r"><b>${esc(pctOf(v))}%</b><small>${esc(T('i_card_of'))}</small></span></button>`;
        }).join('');
        return `<div class="mi-ln-terms" role="radiogroup" aria-label="${esc(T('i_amt_group'))}">${cards}</div>`;
    }
    const sumBox = (o, chk) => `<div class="mi-ln-sum">${rowOf(T('i_sum_offer'), o.name, true)}${rowOf(T('o_term'), nb(T('o_months', { n: o.termMonths })))}${rowOf(T('o_risk'), riskText(o.risk))}${rowOf(T('o_return_plain'), nb(T('o_return_year', { n: o.returnPct })))}<div class="hl"><span>${esc(T('i_sum_amount'))}<small>${esc(T('i_sum_pct'))}: ${esc(T('i_sum_pct_v', { n: chk.pct }))}</small></span><b>${esc(money(chk.amount))}</b></div></div>`;
    // Lo que cambia al escribir o al tocar un monto: se repinta solo esto (así no se pierde el cursor del monto)
    function liveHtml(o) {
        const vm = viewMode(); const chk = localCheck(o);
        const warn = chk.msg ? `<p class="mi-note" style="margin:0">${esc(chk.msg)}</p>` : '';
        const amtLine = chk.ok ? `<div class="mi-ln-amt"><small>${esc(T('i_will_ask'))}</small><b>${esc(money(chk.amount))}</b><small>${esc(T('i_will_sub', { n: chk.pct }))}</small></div>` : '';
        const goNow = goBtn(chk.ok ? T('i_continue_n', { n: money(chk.amount) }) : T('i_continue'), 'opp-continue', !!chk.ok);
        if (vm === 'cards') {
            const custom = chk.ok && !presets(o).includes(chk.amount); // un monto que se escribió y no está en las tarjetas: se enseña su resumen
            return `${warn}${custom ? sumBox(o, chk) : ''}${goNow}`;
        }
        if (vm === 'tabs') {
            if (O.pick.tab === 'amount') return `${warn}${amtLine}${goBtn(T('i_next_sum'), 'opp-tab', !!chk.ok, 'data-t="sum"')}`;
            const row = chk.ok ? `<button type="button" class="mi-ln-amtrow" data-act="opp-tab" data-t="amount"><span>${esc(T('i_will_ask'))}</span><b>${esc(money(chk.amount))}</b><em>${esc(T('i_change'))}</em></button>` : '';
            return `${warn}${row}${chk.ok ? sumBox(o, chk) : ''}${goNow}`;
        }
        // chips (Botones): los montos en botones y un solo resumen grande
        const big = chk.ok ? `<div class="mi-ln-amt"><small>${esc(T('i_big_title'))}</small><b>${esc(money(chk.amount))}</b><small>${esc(T('i_will_sub', { n: chk.pct }))}</small><small>${esc(T('i_big_sub', { offer: o.name, ret: o.returnPct }))}</small></div>` : '';
        return `${warn}${big}${goNow}`;
    }
    // Lo que se escoge (los montos): se repinta con cada toque, pero no mientras se escribe
    function amountHtml(o) {
        const vm = viewMode();
        if (vm === 'cards') return `<div class="mi-ln-big">${esc(T('i_limit_big', { n: money(O.profile.capPesos) }))}<small>${esc(T('i_limit_sub'))}</small></div>${cardsHtml(o)}${otherField(o)}`;
        if (vm === 'tabs') return `${segHtml()}${O.pick.tab === 'amount' ? `${chipsHtml(o)}${otherField(o)}` : ''}`;
        return `${chipsHtml(o)}${otherField(o)}`;
    }
    const paintLive = () => { const box = document.getElementById('mi-opp-live'); const o = selected(); if (box && o && O.profile) box.innerHTML = liveHtml(o); };
    function pickView(o) {
        ensureForm(o);
        return `<main class="mi-main mi-opp mi-invest mi-ln-flow">${barHtml(T('i_pick_title'), 'opp-back-detail', true)}<div class="mi-ln-flow-body"><p class="mi-muted" style="margin:0">${esc(T('i_pick_for', { name: o.name, issuer: o.issuerName }))}</p>${amountHtml(o)}<div id="mi-opp-live" aria-live="polite">${liveHtml(o)}</div></div><p class="mi-opp-legal">${esc(T('o_legal'))}</p></main>`;
    }

    // ---- pantalla 4: revisar y enviar (las dos casillas) ----
    function confirmView(o) {
        const f = O.form; const chk = localCheck(o);
        if (!chk.ok) return '';
        return `<main class="mi-main mi-opp mi-invest mi-ln-flow">${barHtml(T('i_review_title'), 'opp-back-pick', false)}<form class="mi-ln-flow-body mi-opp-form" id="mi-opp-interest-form" novalidate>
            <div class="mi-ln-q">${esc(T('i_review_sum'))}<small>${esc(T('i_pick_for', { name: o.name, issuer: o.issuerName }))}</small></div>
            ${sumBox(o, chk)}
            <label class="mi-opp-chk"><input type="checkbox" id="mi-opp-ack1" data-act="opp-ack1" ${f.ack1 ? 'checked' : ''}><span>${esc(T('o_ack1'))}</span></label>
            <label class="mi-opp-chk"><input type="checkbox" id="mi-opp-ack2" data-act="opp-ack2" ${f.ack2 ? 'checked' : ''}><span>${esc(T('o_ack2'))}</span></label>
            <p class="mi-muted" style="margin:0">${esc(T('o_consent'))}</p>
            <p class="mi-ln-risk">${esc(T('i_risk'))}</p>
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <button type="submit" class="mi-ln-go" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'o_busy' : 'o_send'))}</button></form><p class="mi-opp-legal">${esc(T('o_legal'))}</p></main>`;
    }

    // ---- mi perfil (las tres preguntas) ----
    function profileView() {
        const p = O.pf;
        const sel = (field, id, label, values, prefix) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><select id="${id}" data-opp="${field}">${values.map((v) => `<option value="${v}" ${String(p[field]) === String(v) ? 'selected' : ''}>${esc(T(`${prefix}${v}`))}</option>`).join('')}</select></div>`;
        return `<main class="mi-main mi-opp mi-invest mi-ln-flow">${barHtml(T('o_prof_card'), 'opp-profile-back', false)}
            <form class="mi-card" id="mi-opp-profile-form" novalidate><p class="mi-muted" style="margin:0">${esc(T('o_prof_sub'))}</p>
                ${sel('horizon', 'mi-opp-pH', T('o_q_h'), ['1', '2', '3'], 'o_a_h')}${sel('tolerance', 'mi-opp-pT', T('o_q_t'), ['1', '2', '3'], 'o_a_t')}${sel('savings', 'mi-opp-pS', T('o_q_s'), ['a', 'b', 'c'], 'o_a_s')}
                ${p.error ? `<p class="mi-err" role="alert">${esc(p.error)}</p>` : ''}
                <button type="submit" class="mi-ln-go" ${p.busy ? 'disabled' : ''}>${esc(T('o_prof_save'))}</button></form></main>`;
    }

    // ---- Mi perfil (Perfil único): el mismo perfil de tres preguntas, ahora dentro de Cuenta › Mi perfil ----
    const hasProfile = () => (O.profileKnown ? !!O.profile : null); // null = todavía no se sabe
    const profileName = () => (O.profile ? profileText(O.profile.result) : '');
    // Lee (en voz baja) si la persona ya tiene perfil: lo usa la lista de Mi perfil y el formulario
    let pSeq = 0; // (su propio contador: no debe cancelar la lectura de ofertas que ya va en camino)
    async function profileLoad() {
        const seq = ++pSeq;
        try {
            const out = await H.api('GET', '/opp/status');
            if (seq !== pSeq) return;
            O.profile = out.profile || null; O.profileKnown = true; O.error = '';
        } catch (e) { if (seq !== pSeq) return; if (bad(e, true)) return; O.error = e && e.code === 'OFFLINE' ? T('offline') : T('o_loading_err'); }
        if (S.view === 'me-profile' || S.view === 'me-pf-invest' || (!S.view && S.tab === 'me' && !S.modal)) H.render();
    }
    function pfOpen() { O.pf = freshProfile(O.profile, 'pf'); if (!O.profileKnown) profileLoad().then(() => { if (S.view === 'me-pf-invest') { O.pf = freshProfile(O.profile, 'pf'); H.render(); } }); }
    function pfForm() {
        const p = O.pf;
        if (!O.profileKnown) return `<section class="mi-card">${O.error ? `<p class="mi-err" role="alert">${esc(O.error)}</p><button type="button" class="mi-btn block" data-act="opp-pf-retry">${esc(T('retry'))}</button>` : `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`}</section>`;
        const sel = (field, id, label, values, prefix) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><select id="${id}" data-opp="${field}">${values.map((v) => `<option value="${v}" ${String(p[field]) === String(v) ? 'selected' : ''}>${esc(T(`${prefix}${v}`))}</option>`).join('')}</select></div>`;
        return `<form class="mi-card" id="mi-opp-profile-form" novalidate><h2>${esc(T('o_prof_card'))}</h2><p class="mi-muted" style="margin:0">${esc(T('o_prof_sub'))}</p>
            ${sel('horizon', 'mi-opp-pH', T('o_q_h'), ['1', '2', '3'], 'o_a_h')}${sel('tolerance', 'mi-opp-pT', T('o_q_t'), ['1', '2', '3'], 'o_a_t')}${sel('savings', 'mi-opp-pS', T('o_q_s'), ['a', 'b', 'c'], 'o_a_s')}
            ${p.error ? `<p class="mi-err" role="alert">${esc(p.error)}</p>` : ''}
            <button type="submit" class="mi-btn block" ${p.busy ? 'disabled' : ''}>${esc(T('o_prof_save'))}</button></form>`;
    }

    function view() {
        if (O.screen === 'profile') return profileView();
        const o = selected();
        if (O.screen === 'confirm') {
            if (o && canJoin(o)) { const cv = confirmView(o); if (cv) return cv; }
            O.screen = o && canJoin(o) ? 'pick' : 'detail';
        }
        if (O.screen === 'pick') {
            if (o && canJoin(o)) return pickView(o);
            O.screen = 'detail';
        }
        return O.screen === 'detail' ? detailView() : listView();
    }
    function modal(m) {
        if (m.type === 'opp-withdraw') {
            const mine = ((O.offers || []).map((o) => o.mine).filter(Boolean)).find((x) => String(x.id) === String(m.id));
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('o_withdraw_ask', { name: mine ? mine.offerName : '' }))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('o_cancel'))}</button><button type="button" class="mi-btn danger" data-act="opp-withdraw-do" data-id="${esc(m.id)}">${esc(T('o_withdraw_yes'))}</button></div></div></div>`;
        }
        if (m.type === 'opp-view') { // la primera vez: ¿cómo quieres ver tus montos?
            const sel = VIEWS.includes(m.sel) ? m.sel : 'cards';
            const opt = (v) => `<button type="button" class="mi-ln-vopt${sel === v ? ' on' : ''}" role="radio" aria-checked="${sel === v}" data-act="opp-view-sel" data-v="${v}"><span class="ic">${I_VIEW[v]}</span><span class="tx"><b>${esc(T(`i_vw_${v}`))}${v === 'cards' ? `<em>${esc(T('i_vw_rec'))}</em>` : ''}</b><small>${esc(T(`i_vw_${v}_d`))}</small></span></button>`;
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal mi-invest-modal" role="dialog" aria-modal="true" aria-labelledby="mi-opp-vt"><h2 id="mi-opp-vt">${esc(T('i_vw_ask'))}</h2><p class="mi-muted" style="margin:0">${esc(T('i_vw_ask_sub'))}</p><div class="mi-ln-vopts" role="radiogroup" aria-labelledby="mi-opp-vt">${VIEWS.map(opt).join('')}</div><div class="row"><button type="button" class="mi-ln-go" data-act="opp-view-ok">${esc(T('i_vw_ok'))}</button></div></div></div>`;
        }
        return '';
    }

    // ---- acciones ----
    async function saveProfile() {
        const p = O.pf;
        p.busy = true; p.error = ''; H.render();
        try {
            const out = await H.api('PUT', '/opp/profile', { horizon: Number(p.horizon), tolerance: Number(p.tolerance), savings: p.savings });
            O.profile = out.profile; O.profileKnown = true; p.busy = false;
            if (PF && S.view === 'me-pf-invest') { H.toast(T('o_prof_saved')); window.scrollTo(0, 0); PF.saved('invest'); return; } // dentro de Mi perfil: se regresa a la lista (o a Inversiones, si de ahí venía)
            O.screen = p.back === 'detail' ? 'detail' : 'list'; H.render(); H.toast(T('o_prof_saved')); window.scrollTo(0, 0);
        } catch (e) { p.busy = false; if (bad(e, true)) return; p.error = errText(e); H.render(); }
    }
    function checkInterest(o) {
        const f = O.form; const c = localCheck(o);
        if (c.none) return T('o_e_AMOUNT');
        if (c.msg) return c.msg;
        if (blocked(o)) return T('e_RISK_BLOCK');
        if (!f.ack1 || !f.ack2) return T('e_ACKS');
        return '';
    }
    async function sendInterest() {
        const o = selected();
        if (!o || !O.profile) return;
        const f = O.form;
        f.error = checkInterest(o);
        if (f.error) { H.render(); return; }
        f.busy = true; H.render();
        try {
            await H.api('POST', `/opp/offers/${encodeURIComponent(o.id)}/interest`, { amount: f.amount, ack1: f.ack1, ack2: f.ack2 });
            O.form = freshForm(); O.pick = freshPick(); O.screen = 'detail'; H.toast(T('o_sent')); await load(); window.scrollTo(0, 0);
        } catch (e) { f.busy = false; if (bad(e, true)) return; f.error = errText(e); H.render(); }
    }
    async function withdraw(id) {
        S.modal = null;
        try { await H.api('POST', `/opp/interests/${encodeURIComponent(id)}/withdraw`); H.toast(T('o_withdrawn')); await load(); } catch (e) { if (!bad(e)) { H.render(); await load(); } }
    }
    // La vista que escoge la persona se guarda en su cuenta; si no se puede guardar (sin señal) se usa igual por ahora
    async function saveView(v) {
        O.vista = v;
        try { const out = await H.api('POST', '/opp/view', { view: v }); O.prefs = out.prefs || { view: v }; }
        catch (e) { if (!bad(e, true)) H.toast(T('i_vw_saved_off')); }
    }
    function goPick(id) {
        const o = (O.offers || []).find((x) => String(x.id) === String(id));
        if (!o || !canJoin(o)) return;
        O.selId = o.id; O.pick = freshPick(); O.form.error = ''; O.screen = 'pick'; ensureForm(o); H.render(); window.scrollTo(0, 0);
    }
    async function click(act, el) {
        if (act === 'opp-open') { O.selId = Number(el.dataset.id); O.form = freshForm(); O.pick = freshPick(); O.screen = 'detail'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'opp-back') { O.screen = 'list'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'opp-back-detail') { O.screen = 'detail'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'opp-back-pick') { O.screen = 'pick'; O.form.error = ''; H.render(); window.scrollTo(0, 0); }
        else if (act === 'opp-pick') { if (!hasChosenView()) { S.modal = { type: 'opp-view', sel: 'cards', id: el.dataset.id }; H.render(); } else goPick(el.dataset.id); }
        else if (act === 'opp-view-sel') { if (S.modal && S.modal.type === 'opp-view' && VIEWS.includes(el.dataset.v)) { S.modal = { ...S.modal, sel: el.dataset.v }; H.render(); } }
        else if (act === 'opp-view-ok') { const m = S.modal; const v = m && m.type === 'opp-view' && VIEWS.includes(m.sel) ? m.sel : 'cards'; const id = m ? m.id : ''; S.modal = null; await saveView(v); goPick(id); }
        else if (act === 'opp-vista') { if (VIEWS.includes(el.dataset.v) && el.dataset.v !== viewMode()) { O.pick.tab = 'amount'; O.vista = el.dataset.v; H.render(); await saveView(el.dataset.v); } }
        else if (act === 'opp-amt') { O.form.amount = String(Number(el.dataset.v) || ''); O.pick.other = false; H.render(); }
        else if (act === 'opp-other') { O.pick.other = !O.pick.other; H.render(); if (O.pick.other) { const i = document.getElementById('mi-opp-amount'); if (i) i.focus(); } }
        else if (act === 'opp-tab') { if (['amount', 'sum'].includes(el.dataset.t)) { O.pick.tab = el.dataset.t; H.render(); window.scrollTo(0, 0); } }
        else if (act === 'opp-continue') { const o = selected(); if (o && localCheck(o).ok) { O.screen = 'confirm'; O.form.error = ''; H.render(); window.scrollTo(0, 0); } }
        else if (act === 'opp-profile' && PF && PF.openPart('invest', 'opp')) { /* Perfil único: el perfil de inversionista se llena en Mi perfil y, al terminar, regresa aquí */ }
        else if (act === 'opp-pf-retry') { O.error = ''; H.render(); profileLoad(); }
        else if (act === 'opp-profile') { O.pf = freshProfile(O.profile, O.screen === 'detail' ? 'detail' : 'list'); O.screen = 'profile'; H.render(); window.scrollTo(0, 0); } // (sin mi-profile.js: se edita aquí, como antes)
        else if (act === 'opp-profile-back') { O.screen = O.pf.back === 'detail' ? 'detail' : 'list'; H.render(); window.scrollTo(0, 0); }
        else if (act === 'opp-withdraw-ask') { S.modal = { type: 'opp-withdraw', id: el.dataset.id }; H.render(); }
        else if (act === 'opp-withdraw-do') await withdraw(el.dataset.id);
        else if (act === 'opp-reload') { O.offers = null; H.render(); await load(); }
        else if (act === 'opp-ic-clear') { O.filter = ''; H.render(); }
        else if (CH && /^opp-ic-/.test(act)) await CH.click(act, el);
    }
    function submit(form) {
        if (form.id === 'mi-opp-profile-form') saveProfile();
        else if (form.id === 'mi-opp-interest-form') sendInterest();
    }
    // Al corregir el monto o marcar una casilla se quita el aviso rojo (sin repintar toda la pantalla)
    function clearError() {
        if (!O.form.error) return;
        O.form.error = '';
        const el = document.querySelector('#mi-opp-interest-form .mi-err');
        if (el) el.remove();
    }
    // Al escribir el monto solo entran dígitos y lo que depende de él se repinta en su lugar (sin tocar el campo, para no perder el cursor)
    function input(event) {
        const t = event.target;
        if (t.id !== 'mi-opp-amount') return false;
        t.value = t.value.replace(/\D+/g, '').slice(0, 10);
        O.form.amount = t.value;
        clearError();
        document.querySelectorAll('[data-act="opp-amt"][data-v]').forEach((c) => { const on = c.dataset.v === O.form.amount; c.classList.toggle('on', on); c.setAttribute(c.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-pressed', String(on)); });
        paintLive();
        return true;
    }
    function change(event) {
        const t = event.target;
        if (t.id === 'mi-opp-ack1') { O.form.ack1 = t.checked; clearError(); return true; }
        if (t.id === 'mi-opp-ack2') { O.form.ack2 = t.checked; clearError(); return true; }
        if (t.dataset && t.dataset.opp) { O.pf[t.dataset.opp] = t.value; return true; }
        return false;
    }
    const attachProfile = (pf) => { PF = pf; };
    return { visible, reset, enter, view, modal, click, submit, input, change, icon: ICON, attachProfile, hasProfile, profileName, profileLoad, pfOpen, pfForm };
};
})();
