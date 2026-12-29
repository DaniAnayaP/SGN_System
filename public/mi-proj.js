// ---------------------------------------------------------------------------
// Finanzas personales (App 2, Umbral), 2026-12-28. Este archivo NO hace nada al cargarse: solo define window.MiProj y mi-fin.js lo arma con lo suyo.
//   · En «Anotar»: Me prestaron · Presté · Inversión · Tarjeta de crédito · Deuda (las mismas pantallas y datos de siempre) y Tanda (nueva).
//   · En «Análisis»: «Proyección» del mes, con saldo corrido y quién paga (es privado: no se vincula ninguna cuenta).
//   · En «Mi perfil»: «Mi proyección» (las partidas que se repiten) y «Mi reparto y clasificaciones» (lo sugerido, que la persona cambia).
// Las rutas están en endFinanceProjRoutes.js. Todo texto de la persona se escapa con esc().
// ---------------------------------------------------------------------------
(function () {
'use strict';
const ITEM_KINDS = ['loan_in', 'loan_out', 'invest', 'debt'];   // los que ya existían en Mi perfil
const TABS = ['loan_in', 'loan_out', 'invest', 'card', 'debt', 'tanda'];
const PART_OF = { loan_in: 'debt', debt: 'debt', loan_out: 'owed', invest: 'inv' };
const PERIODS = ['month', 'fortnight', 'week', 'biweek', 'days', 'bymonth', 'nth', 'year'];
const EXPENSE_CATS = ['food', 'eating_out', 'transport', 'home', 'health', 'fun', 'clothes', 'education', 'other_exp'];
const INCOME_CATS = ['salary', 'extra', 'other_inc'];
const BASES = ['need', 'want', 'save', 'invest'];
const MONTHS_BACK = 24; const MONTHS_AHEAD = 12;

const TXT = {
    es: {
        fpj_t_loan_in: 'Me prestaron', fpj_t_loan_out: 'Presté', fpj_t_invest: 'Inversión', fpj_t_card: 'Tarjeta de crédito', fpj_t_debt: 'Deuda', fpj_t_tanda: 'Tanda',
        fpj_i_loan_in: 'Dinero que te prestaron y vas a devolver.', fpj_i_loan_out: 'Dinero que prestaste y te van a regresar.', fpj_i_invest: 'Dinero que pusiste a trabajar.', fpj_i_debt: 'Algo que quedaste a deber. No mueve tu dinero hasta que abones.',
        fpj_saw: 'Ver lo que ya anoté ({n})', f_d_kind_tanda: 'Tanda', f_d_kind_proj: 'Proyección',
        fpj_c_owe: 'Debes {v}', fpj_c_buy: 'Anotar compra', fpj_c_pay: 'Ver y pagar', fpj_c_new: '＋ Agregar tarjeta',
        fpj_ta_intro: 'Lo que pones cada turno y el turno en que te toca recibir.', fpj_ta_new: '＋ Nueva tanda', fpj_ta_name: 'Nombre de la tanda', fpj_ta_amount: '¿Cuánto pones en cada turno?', fpj_ta_every: 'Cada cuándo', fpj_ta_week: 'Semana', fpj_ta_fortnight: 'Quincena', fpj_ta_month: 'Mes',
        fpj_ta_turns: '¿Cuántos turnos son?', fpj_ta_mine: '¿En qué turno te toca?', fpj_ta_start: 'Primer turno', fpj_ta_save: 'Guardar tanda', fpj_ta_saved: 'Tanda guardada.', fpj_ta_line: 'Pones {v} cada {every} · {n} turnos', fpj_every_week: 'semana', fpj_every_fortnight: 'quincena', fpj_every_month: 'mes',
        fpj_ta_myturn: 'Te toca {v} en el turno {n}: {d}', fpj_ta_got: 'Ya recibiste {v}', fpj_ta_done: 'Llevas {a} de {n} aportaciones', fpj_ta_next: 'Sigue: {d}', fpj_ta_put: 'Anotar mi aportación', fpj_ta_get: 'Ya me tocó', fpj_ta_put_h: 'Aportación del turno {n}: {v}', fpj_ta_get_h: 'Recibes {v}',
        fpj_ta_from: '¿De dónde salió?', fpj_ta_to: '¿A dónde entró?', fpj_ta_date: 'Fecha', fpj_ta_saved_ev: 'Anotado también en Mis movimientos.', fpj_ta_del: 'Borrar tanda', fpj_ta_del_ask: '¿Borrar la tanda «{n}»?', fpj_ta_del_body: 'Lo que ya anotaste de ella se queda en Mis movimientos.', fpj_ta_deleted: 'Tanda borrada.', fpj_ta_over: 'Tanda terminada',
        fpj_tab: 'Proyección', fpj_close: 'Al cierre de {m} te quedan', fpj_short_close: 'Al cierre de {m} te faltan', fpj_in: 'Entra {v}', fpj_out: 'Sale {v}', fpj_closed: 'Al cierre de {m} te quedaron', fpj_r_now: 'Tienes hoy', fpj_r_toin: 'Falta entrar', fpj_r_toout: 'Falta salir', fpj_r_daily: 'Día a día', fpj_r_start: 'Empiezas con', fpj_r_started: 'Empezaste con', fpj_r_in: 'Entra', fpj_r_out: 'Sale', fpj_r_came: 'Entró', fpj_r_went: 'Salió', fpj_short_range: 'Del {a} al {b} te falta dinero, hasta {v}.', fpj_short_bud: 'Si gastas todo tu presupuesto, te faltaría hasta {v}.', fpj_start: 'Empiezas con {v}', fpj_start_edit: 'Cambiar', fpj_start_l: '¿Con cuánto empiezas este mes?', fpj_start_h: 'Déjalo vacío para que se calcule solo.', fpj_short: 'El {d} te faltarían {v}.',
        fpj_empty: 'Anota una vez lo que sabes que entra y sale (sueldo, renta, luz…) y aquí ves cómo te va a ir el mes.', fpj_add: '＋ Agregar a mi proyección', fpj_edit_list: 'Cambiar mis partidas', fpj_view_aria: 'Qué dinero ver', fpj_mine: 'Lo mío', fpj_all: 'Quién paga',
        fpj_me: 'Yo', fpj_other: 'La otra persona', fpj_p_in: 'Entra', fpj_p_out: 'Le toca', fpj_p_left: 'Le queda', fpj_p_out_me: 'Me toca', fpj_p_left_me: 'Me queda', fpj_p_both: 'Entre los dos se comparten {v}.', fpj_private: 'Esto es solo tuyo: la otra persona no ve nada ni necesita cuenta.', fpj_p_hint: 'Para ver cuánto le queda, agrega lo que recibe (¿Quién lo recibe? Otra persona).',
        fpj_dist_h: 'Por reparto', fpj_of: '{a} de {b}', fpj_noclass: 'Sin clasificar', fpj_saldo: 'Saldo {v}', fpj_moved: 'Se recorrió del {d}', fpj_late: 'Vencido', fpj_est: 'Aproximado', fpj_done: '✓ Anotado', fpj_skipped: 'No aplica', fpj_changed: 'Cambiado este día',
        fpj_who_other: 'Paga {n}', fpj_who_other_in: 'Recibe {n}', fpj_who_both: '{p} % tuyo', fpj_from_tanda: 'De tu tanda', fpj_from_card: 'Pago de tarjeta', fpj_from_debt: 'De lo que debes', fpj_from_owed: 'De lo que te deben',
        fpj_paid_with: '¿Con qué?', fpj_got_in: '¿A dónde entró?', fpj_happened: 'Ya pasó, anotarlo', fpj_undo: 'Deshacer lo anotado', fpj_amount_day: 'Cambiar monto de este día', fpj_amount_l: 'Monto de este día', fpj_amount_h: 'Vacío = el de siempre.', fpj_skip: 'Este día no aplica', fpj_unskip: 'Sí aplica', fpj_edit_item: 'Editar partida', fpj_open: 'Abrir',
        fpj_done_t: 'Anotado en Mis movimientos.', fpj_undone_t: 'Se quitó de Mis movimientos.',
        fpj_pf: 'Mi proyección', fpj_pf_sub0: 'Sin partidas todavía', fpj_pf_sub1: '1 partida', fpj_pf_subn: '{n} partidas', fpj_list_intro: 'Lo que sabes que entra y sale. Lo llenas una vez y se repite solo.', fpj_list_in: 'Entra', fpj_list_out: 'Sale', fpj_see_month: 'Ver el mes',
        fpj_new: 'Nueva partida', fpj_editing: 'Editar partida', fpj_dir_out: 'Gasto', fpj_dir_in: 'Ingreso', fpj_name: 'Concepto', fpj_amount: 'Monto', fpj_type: 'Tipo de monto', fpj_ty_fixed: 'Fijo', fpj_ty_variable: 'Variable', fpj_ty_occasional: 'Eventual', fpj_ty_once: 'Único',
        fpj_class: 'Clasificación', fpj_class_none: 'Sin clasificar', fpj_class_add: '＋ Agregar clasificación', fpj_class_name: 'Nombre de la clasificación', fpj_class_dist: '¿En qué parte del reparto va?',
        fpj_freq: '¿Cada cuánto?', fpj_f_month: 'Cada mes', fpj_f_fortnight: 'Cada quincena', fpj_f_week: 'Cada semana', fpj_f_biweek: 'Cada 14 días', fpj_f_days: 'Varios días del mes', fpj_f_bymonth: 'Un día distinto cada mes', fpj_f_nth: 'Un día de la semana (ej. último viernes)', fpj_f_year: 'Cada año', fpj_f_once: 'Una sola vez',
        fpj_day: 'Día del mes', fpj_day_h: '31 = el último día del mes.', fpj_day1: 'Primer día', fpj_day2: 'Segundo día', fpj_weekday: 'Día de la semana', fpj_days: 'Días del mes, separados por coma', fpj_days_h: 'Ej. 5, 12, 26', fpj_bymonth_h: 'El día que toca en cada mes. Vacío = ese mes no.', fpj_nth: '¿Cuál?', fpj_n_1: 'El primero', fpj_n_2: 'El segundo', fpj_n_3: 'El tercero', fpj_n_4: 'El cuarto', fpj_n_last: 'El último', fpj_month_l: 'Mes', fpj_date: 'Fecha',
        fpj_adjust: 'Si cae en fin de semana o festivo', fpj_a_prev: 'Se adelanta al día hábil anterior', fpj_a_same: 'Se queda ese día', fpj_a_next: 'Se pasa al siguiente día hábil',
        fpj_who: '¿Quién paga?', fpj_who_get: '¿Quién lo recibe?', fpj_w_me: 'Yo', fpj_w_other: 'Otra persona', fpj_w_both: 'Los dos', fpj_pct: 'Mi parte (%)', fpj_partner: 'Nombre de la otra persona (opcional)',
        fpj_more: 'Desde y hasta cuándo', fpj_from: 'Desde', fpj_to: 'Hasta (opcional)', fpj_save: 'Guardar', fpj_saved: 'Partida guardada.', fpj_del: 'Borrar partida', fpj_del_ask: '¿Borrar la partida «{n}»?', fpj_del_body: 'Lo que ya anotaste con ella se queda en Mis movimientos.', fpj_deleted: 'Partida borrada.',
        fpj_s_month: 'Día {d} de cada mes', fpj_s_fortnight: 'Días {a} y {b}', fpj_s_week: 'Cada {w}', fpj_s_biweek: 'Cada 14 días', fpj_s_days: 'Días {l}', fpj_s_bymonth: 'Día distinto cada mes', fpj_s_nth: '{n} {w}', fpj_s_year: '{d} de cada año', fpj_s_once: '{d}', fpj_last_day: 'último',
        fpj_cfg: 'Mi reparto y clasificaciones', fpj_cfg_intro: 'De lo que ganas, cuánto va a cada parte (suma 100) y qué gastos caen en cada una. Es la sugerencia: cámbiala como quieras.', fpj_income: '¿Cuánto ganas al mes?', fpj_pct_l: '%', fpj_dist_name: 'Nombre de la parte', fpj_counts: 'Cuenta como', fpj_dist_add: '＋ Agregar otra parte', fpj_dist_del: 'Quitar esta parte', fpj_dist_amount: 'Son {v} al mes',
        fpj_incomes: 'Ingresos', fpj_class_cat: 'En Mis movimientos se anota como', fpj_cat_none: 'Otros', fpj_class_ok: 'Listo', fpj_class_del: 'Quitar', fpj_add_short: '＋', fpj_sum: 'Suma: {n} de 100', fpj_suggested: 'Volver a lo sugerido', fpj_cfg_saved: 'Reparto y clasificaciones guardados.', fpj_new_dist: 'Nueva parte',
        fpj_cl_rent: 'Renta o hipoteca', fpj_cl_utilities: 'Luz, agua y gas', fpj_cl_phone: 'Internet y teléfono', fpj_cl_food: 'Súper y despensa', fpj_cl_transport: 'Transporte', fpj_cl_health: 'Salud', fpj_cl_school: 'Escuela', fpj_cl_insurance: 'Seguros', fpj_cl_eatout: 'Comidas fuera', fpj_cl_fun: 'Diversión', fpj_cl_clothes: 'Ropa y cuidado', fpj_cl_subs: 'Suscripciones',
        fpj_cl_rainy: 'Imprevistos', fpj_cl_goals: 'Mis metas', fpj_cl_debts: 'Pago de deudas', fpj_cl_invest: 'Inversiones', fpj_cl_salary: 'Sueldo', fpj_cl_extra: 'Ingreso extra', fpj_cl_rentin: 'Rentas que cobro', fpj_cl_otherin: 'Otros ingresos',
        e_PJ_CONFIG: 'Revisa el reparto y las clasificaciones.', e_PJ_DIST_NAME: 'Ponle nombre a la parte (hasta 24 letras).', e_PJ_PCT: 'Las partes deben sumar 100.', e_PJ_CLASS_NAME: 'Ponle nombre a la clasificación (hasta 30 letras).', e_PJ_PARTNER: 'El nombre puede tener hasta 24 letras.',
        e_PJ_DIR: 'Elige si es gasto o ingreso.', e_PJ_NAME: 'Escribe un nombre (hasta 40 letras).', e_PJ_TYPE: 'Elige el tipo de monto.', e_PJ_FREQ: 'Elige cada cuánto.', e_PJ_DAY: 'Revisa el día.', e_PJ_DAYS: 'Escribe los días del 1 al 31, separados por coma.', e_PJ_MONTHS: 'Escribe el día en al menos un mes (1 a 31).', e_PJ_DATE: 'Revisa la fecha.', e_PJ_START: 'Elige desde qué fecha.', e_PJ_ADJUST: 'Elige qué pasa en fin de semana.', e_PJ_WHO: 'Elige quién paga.', e_PJ_SHARE: 'Tu parte va de 0 a 100.', e_PJ_TOO_MANY: 'Llegaste al máximo.', e_PJ_NOT_MINE: 'Eso no lo pagas tú: no se anota en tu dinero.', e_PJ_TURNS: 'Revisa los turnos (de 2 a 60) y el tuyo.', e_ACCOUNT: 'Elige la cuenta.',
        // ayuda (Modo ayuda)
        m_fin_pj_step: 'Ve el mes anterior o el siguiente de tu proyección.', m_fin_pj_step_e: 'Para saber cómo pinta el próximo mes.', m_fin_pj_view: 'Cambia entre lo que te toca a ti y el reparto con la otra persona.', m_fin_pj_view_e: 'La renta la pagan a la mitad: ves cuánto le queda a cada quien.',
        m_fin_pj_row: 'Abre ese renglón para anotarlo, cambiarlo o saltarlo.', m_fin_pj_row_e: 'Tocas la luz y le pones lo que llegó este mes.', m_fin_pj_acc: 'Escoge de qué cuenta sale o a cuál entra.', m_fin_pj_acc_e: 'Débito.', m_fin_pj_done: 'Ya pasó: se anota en Mis movimientos.', m_fin_pj_done_e: 'Pagaste la renta: un toque y queda anotada.',
        m_fin_pj_undone: 'Quita de Mis movimientos lo que anotaste desde aquí.', m_fin_pj_undone_e: 'Lo marcaste por error.', m_fin_pj_amount: 'Pone otro monto solo para ese día.', m_fin_pj_amount_e: 'La luz llegó más cara este mes.', m_fin_pj_amount_cancel: 'Cierra sin cambiar el monto.', m_fin_pj_amount_cancel_e: 'Te arrepentiste.',
        m_fin_pj_skip: 'Quita o regresa ese renglón solo ese día.', m_fin_pj_skip_e: 'Este mes no hay escuela.', m_fin_pj_edit: 'Cambia la partida para todos los meses.', m_fin_pj_edit_e: 'Subió la renta.', m_fin_pj_new: 'Agrega algo que entra o sale seguido.', m_fin_pj_new_e: 'Tu sueldo, los días 15 y último.',
        m_fin_pj_cancel: 'Regresa sin guardar.', m_fin_pj_cancel_e: 'Lo anotas después.', m_fin_pj_chip: 'Elige una opción.', m_fin_pj_chip_e: 'Gasto, fijo, los dos.', m_fin_pj_more: 'Pone desde cuándo y hasta cuándo.', m_fin_pj_more_e: 'Un pago que se acaba en junio.',
        m_fin_pj_del_ask: 'Borra la partida de tu proyección.', m_fin_pj_del_ask_e: 'Cancelaste la suscripción.', m_fin_pj_del_do: 'Confirma que sí se borra.', m_fin_pj_del_do_e: 'Lo ya anotado se queda.', m_fin_pj_month: 'Te lleva a ver el mes.', m_fin_pj_month_e: 'Para ver el saldo día por día.',
        m_fin_pj_origin: 'Abre de dónde viene ese renglón.', m_fin_pj_origin_e: 'Tu tarjeta o tu tanda.', m_fin_pj_opening: 'Cambia con cuánto empiezas ese mes.', m_fin_pj_opening_e: 'Tienes 1,000 en el banco.', m_fin_pj_opening_cancel: 'Cierra sin cambiar.', m_fin_pj_opening_cancel_e: 'Lo dejas como estaba.',
        m_fin_pj_class: 'Abre esa clasificación para cambiarla.', m_fin_pj_class_e: 'Pasas «Suscripciones» a Gustos.', m_fin_pj_class_add: 'Agrega una clasificación tuya.', m_fin_pj_class_add_e: '«Mascota», en Necesidades.', m_fin_pj_class_del: 'Quita esa clasificación.', m_fin_pj_class_del_e: 'No tienes seguro.', m_fin_pj_class_ok: 'Cierra la clasificación.', m_fin_pj_class_ok_e: 'Luego tocas Guardar.',
        m_fin_pj_dist_add: 'Agrega otra parte al reparto.', m_fin_pj_dist_add_e: 'Una parte para apoyar a tu familia.', m_fin_pj_dist_del: 'Quita esa parte que agregaste.', m_fin_pj_dist_del_e: 'Sus clasificaciones pasan a la parte de la que venía.', m_fin_pj_suggested: 'Regresa el reparto a lo sugerido.', m_fin_pj_suggested_e: 'Luego tocas Guardar si te gusta.',
        m_fin_pj_card_buy: 'Anota una compra pagada con esa tarjeta.', m_fin_pj_card_buy_e: 'El súper de hoy.', m_fin_pj_card_open: 'Abre esa tarjeta: corte, cuadre y pago.', m_fin_pj_card_open_e: 'Para pagarla.', m_fin_pj_card_new: 'Agrega una tarjeta (nunca el número completo).', m_fin_pj_card_new_e: '«La azul».',
        m_fin_pj_t_new: 'Da de alta una tanda.', m_fin_pj_t_new_e: '10 turnos de 500 cada quincena.', m_fin_pj_t_cancel: 'Cierra sin guardar.', m_fin_pj_t_cancel_e: 'La anotas después.', m_fin_pj_t_put: 'Anota que ya pusiste tu parte.', m_fin_pj_t_put_e: 'Diste los 500 de este turno.', m_fin_pj_t_get: 'Anota que ya recibiste la tanda.', m_fin_pj_t_get_e: 'Te tocó el turno 4.',
        m_fin_pj_t_ev_cancel: 'Cierra sin anotar.', m_fin_pj_t_ev_cancel_e: 'Todavía no la pones.', m_fin_pj_t_acc: 'Escoge de qué cuenta salió o a cuál entró.', m_fin_pj_t_acc_e: 'Efectivo.', m_fin_pj_t_chip: 'Elige cada cuándo es la tanda.', m_fin_pj_t_chip_e: 'Cada quincena.', m_fin_pj_t_del_ask: 'Borra la tanda.', m_fin_pj_t_del_ask_e: 'Se deshizo.', m_fin_pj_t_del_do: 'Confirma que sí se borra.', m_fin_pj_t_del_do_e: 'Lo ya anotado se queda.',
    },
    en: {
        fpj_t_loan_in: 'I borrowed', fpj_t_loan_out: 'I lent', fpj_t_invest: 'Investment', fpj_t_card: 'Credit card', fpj_t_debt: 'Debt', fpj_t_tanda: 'Savings circle',
        fpj_i_loan_in: 'Money someone lent you and you will pay back.', fpj_i_loan_out: 'Money you lent and will get back.', fpj_i_invest: 'Money you put to work.', fpj_i_debt: 'Something you still owe. It does not move your money until you pay.',
        fpj_saw: 'See what I already noted ({n})', f_d_kind_tanda: 'Savings circle', f_d_kind_proj: 'Projection',
        fpj_c_owe: 'You owe {v}', fpj_c_buy: 'Note a purchase', fpj_c_pay: 'View and pay', fpj_c_new: '＋ Add card',
        fpj_ta_intro: 'What you put in each turn, and the turn you receive the money.', fpj_ta_new: '＋ New circle', fpj_ta_name: 'Name of the circle', fpj_ta_amount: 'How much do you put in each turn?', fpj_ta_every: 'How often', fpj_ta_week: 'Week', fpj_ta_fortnight: 'Half month', fpj_ta_month: 'Month',
        fpj_ta_turns: 'How many turns?', fpj_ta_mine: 'Which turn is yours?', fpj_ta_start: 'First turn', fpj_ta_save: 'Save circle', fpj_ta_saved: 'Circle saved.', fpj_ta_line: 'You put {v} every {every} · {n} turns', fpj_every_week: 'week', fpj_every_fortnight: 'half month', fpj_every_month: 'month',
        fpj_ta_myturn: 'You get {v} on turn {n}: {d}', fpj_ta_got: 'You already received {v}', fpj_ta_done: '{a} of {n} contributions made', fpj_ta_next: 'Next: {d}', fpj_ta_put: 'Note my contribution', fpj_ta_get: 'I got it', fpj_ta_put_h: 'Contribution for turn {n}: {v}', fpj_ta_get_h: 'You receive {v}',
        fpj_ta_from: 'Where did it come from?', fpj_ta_to: 'Where did it go?', fpj_ta_date: 'Date', fpj_ta_saved_ev: 'Also noted in Entries.', fpj_ta_del: 'Delete circle', fpj_ta_del_ask: 'Delete the circle “{n}”?', fpj_ta_del_body: 'What you already noted stays in Entries.', fpj_ta_deleted: 'Circle deleted.', fpj_ta_over: 'Circle finished',
        fpj_tab: 'Projection', fpj_close: 'At the end of {m} you will have', fpj_short_close: 'At the end of {m} you will be short', fpj_in: 'In {v}', fpj_out: 'Out {v}', fpj_closed: 'At the end of {m} you had', fpj_r_now: 'You have today', fpj_r_toin: 'Still to come in', fpj_r_toout: 'Still to go out', fpj_r_daily: 'Day to day', fpj_r_start: 'You start with', fpj_r_started: 'You started with', fpj_r_in: 'In', fpj_r_out: 'Out', fpj_r_came: 'Came in', fpj_r_went: 'Went out', fpj_short_range: 'From the {a} to the {b} you run short, by up to {v}.', fpj_short_bud: 'If you spend your whole budget, you would be short by up to {v}.', fpj_start: 'You start with {v}', fpj_start_edit: 'Change', fpj_start_l: 'How much do you start this month with?', fpj_start_h: 'Leave it empty to calculate it automatically.', fpj_short: 'On {d} you would be short {v}.',
        fpj_empty: 'Note once what you know comes in and goes out (salary, rent, power…) and see here how your month will go.', fpj_add: '＋ Add to my projection', fpj_edit_list: 'Change my items', fpj_view_aria: 'Which money to see', fpj_mine: 'Mine', fpj_all: 'Who pays',
        fpj_me: 'Me', fpj_other: 'The other person', fpj_p_in: 'In', fpj_p_out: 'Their part', fpj_p_left: 'They keep', fpj_p_out_me: 'My part', fpj_p_left_me: 'I keep', fpj_p_both: 'You share {v} between both.', fpj_private: 'This is only yours: the other person sees nothing and needs no account.', fpj_p_hint: 'To see what they keep, add what they receive (Who receives it? Another person).',
        fpj_dist_h: 'By split', fpj_of: '{a} of {b}', fpj_noclass: 'Unclassified', fpj_saldo: 'Balance {v}', fpj_moved: 'Moved from {d}', fpj_late: 'Overdue', fpj_est: 'Approximate', fpj_done: '✓ Noted', fpj_skipped: 'Does not apply', fpj_changed: 'Changed for this day',
        fpj_who_other: '{n} pays', fpj_who_other_in: '{n} receives', fpj_who_both: '{p}% yours', fpj_from_tanda: 'From your circle', fpj_from_card: 'Card payment', fpj_from_debt: 'From what you owe', fpj_from_owed: 'From what they owe you',
        fpj_paid_with: 'Paid with?', fpj_got_in: 'Where did it go?', fpj_happened: 'It happened, note it', fpj_undo: 'Undo what was noted', fpj_amount_day: 'Change this day’s amount', fpj_amount_l: 'Amount for this day', fpj_amount_h: 'Empty = the usual one.', fpj_skip: 'Not this day', fpj_unskip: 'It does apply', fpj_edit_item: 'Edit item', fpj_open: 'Open',
        fpj_done_t: 'Noted in Entries.', fpj_undone_t: 'Removed from Entries.',
        fpj_pf: 'My projection', fpj_pf_sub0: 'No items yet', fpj_pf_sub1: '1 item', fpj_pf_subn: '{n} items', fpj_list_intro: 'What you know comes in and goes out. You fill it once and it repeats by itself.', fpj_list_in: 'In', fpj_list_out: 'Out', fpj_see_month: 'See the month',
        fpj_new: 'New item', fpj_editing: 'Edit item', fpj_dir_out: 'Expense', fpj_dir_in: 'Income', fpj_name: 'Concept', fpj_amount: 'Amount', fpj_type: 'Type of amount', fpj_ty_fixed: 'Fixed', fpj_ty_variable: 'Variable', fpj_ty_occasional: 'Occasional', fpj_ty_once: 'One time',
        fpj_class: 'Class', fpj_class_none: 'Unclassified', fpj_class_add: '＋ Add class', fpj_class_name: 'Name of the class', fpj_class_dist: 'Which part of the split?',
        fpj_freq: 'How often?', fpj_f_month: 'Every month', fpj_f_fortnight: 'Twice a month', fpj_f_week: 'Every week', fpj_f_biweek: 'Every 14 days', fpj_f_days: 'Several days a month', fpj_f_bymonth: 'A different day each month', fpj_f_nth: 'A weekday (e.g. last Friday)', fpj_f_year: 'Every year', fpj_f_once: 'Only once',
        fpj_day: 'Day of the month', fpj_day_h: '31 = last day of the month.', fpj_day1: 'First day', fpj_day2: 'Second day', fpj_weekday: 'Day of the week', fpj_days: 'Days of the month, separated by commas', fpj_days_h: 'E.g. 5, 12, 26', fpj_bymonth_h: 'The day for each month. Empty = not that month.', fpj_nth: 'Which one?', fpj_n_1: 'The first', fpj_n_2: 'The second', fpj_n_3: 'The third', fpj_n_4: 'The fourth', fpj_n_last: 'The last', fpj_month_l: 'Month', fpj_date: 'Date',
        fpj_adjust: 'If it falls on a weekend or holiday', fpj_a_prev: 'Move to the previous business day', fpj_a_same: 'Keep that day', fpj_a_next: 'Move to the next business day',
        fpj_who: 'Who pays?', fpj_who_get: 'Who receives it?', fpj_w_me: 'Me', fpj_w_other: 'Another person', fpj_w_both: 'Both', fpj_pct: 'My share (%)', fpj_partner: 'Name of the other person (optional)',
        fpj_more: 'From and until when', fpj_from: 'From', fpj_to: 'Until (optional)', fpj_save: 'Save', fpj_saved: 'Item saved.', fpj_del: 'Delete item', fpj_del_ask: 'Delete the item “{n}”?', fpj_del_body: 'What you already noted with it stays in Entries.', fpj_deleted: 'Item deleted.',
        fpj_s_month: 'Day {d} of each month', fpj_s_fortnight: 'Days {a} and {b}', fpj_s_week: 'Every {w}', fpj_s_biweek: 'Every 14 days', fpj_s_days: 'Days {l}', fpj_s_bymonth: 'A different day each month', fpj_s_nth: '{n} {w}', fpj_s_year: '{d} every year', fpj_s_once: '{d}', fpj_last_day: 'last',
        fpj_cfg: 'My split and classes', fpj_cfg_intro: 'From what you earn, how much goes to each part (adds up to 100) and which expenses belong to each. This is a suggestion: change it as you like.', fpj_income: 'How much do you earn a month?', fpj_pct_l: '%', fpj_dist_name: 'Name of the part', fpj_counts: 'Counts as', fpj_dist_add: '＋ Add another part', fpj_dist_del: 'Remove this part', fpj_dist_amount: 'That is {v} a month',
        fpj_incomes: 'Income', fpj_class_cat: 'In Entries it is noted as', fpj_cat_none: 'Other', fpj_class_ok: 'Done', fpj_class_del: 'Remove', fpj_add_short: '＋', fpj_sum: 'Total: {n} of 100', fpj_suggested: 'Back to the suggestion', fpj_cfg_saved: 'Split and classes saved.', fpj_new_dist: 'New part',
        fpj_cl_rent: 'Rent or mortgage', fpj_cl_utilities: 'Power, water and gas', fpj_cl_phone: 'Internet and phone', fpj_cl_food: 'Groceries', fpj_cl_transport: 'Transport', fpj_cl_health: 'Health', fpj_cl_school: 'School', fpj_cl_insurance: 'Insurance', fpj_cl_eatout: 'Eating out', fpj_cl_fun: 'Fun', fpj_cl_clothes: 'Clothes and care', fpj_cl_subs: 'Subscriptions',
        fpj_cl_rainy: 'Unexpected costs', fpj_cl_goals: 'My goals', fpj_cl_debts: 'Debt payments', fpj_cl_invest: 'Investments', fpj_cl_salary: 'Salary', fpj_cl_extra: 'Extra income', fpj_cl_rentin: 'Rent I collect', fpj_cl_otherin: 'Other income',
        e_PJ_CONFIG: 'Check the split and the classes.', e_PJ_DIST_NAME: 'Give the part a name (up to 24 letters).', e_PJ_PCT: 'The parts must add up to 100.', e_PJ_CLASS_NAME: 'Give the class a name (up to 30 letters).', e_PJ_PARTNER: 'The name can have up to 24 letters.',
        e_PJ_DIR: 'Choose expense or income.', e_PJ_NAME: 'Write a name (up to 40 letters).', e_PJ_TYPE: 'Choose the type of amount.', e_PJ_FREQ: 'Choose how often.', e_PJ_DAY: 'Check the day.', e_PJ_DAYS: 'Write days from 1 to 31, separated by commas.', e_PJ_MONTHS: 'Write the day for at least one month (1 to 31).', e_PJ_DATE: 'Check the date.', e_PJ_START: 'Choose a starting date.', e_PJ_ADJUST: 'Choose what happens on weekends.', e_PJ_WHO: 'Choose who pays.', e_PJ_SHARE: 'Your share goes from 0 to 100.', e_PJ_TOO_MANY: 'You reached the maximum.', e_PJ_NOT_MINE: 'You do not pay that one: it is not noted in your money.', e_PJ_TURNS: 'Check the turns (2 to 60) and yours.', e_ACCOUNT: 'Choose the account.',
        m_fin_pj_step: 'Shows the previous or next month of your projection.', m_fin_pj_step_e: 'To see how next month looks.', m_fin_pj_view: 'Switches between your part and the split with the other person.', m_fin_pj_view_e: 'You pay rent half and half: see what each one keeps.',
        m_fin_pj_row: 'Opens that line to note it, change it or skip it.', m_fin_pj_row_e: 'Tap the power bill and type this month’s amount.', m_fin_pj_acc: 'Chooses the account it leaves or enters.', m_fin_pj_acc_e: 'Debit.', m_fin_pj_done: 'It happened: it is noted in Entries.', m_fin_pj_done_e: 'You paid the rent: one tap and it is noted.',
        m_fin_pj_undone: 'Removes from Entries what you noted here.', m_fin_pj_undone_e: 'You marked it by mistake.', m_fin_pj_amount: 'Sets another amount for that day only.', m_fin_pj_amount_e: 'The power bill was higher.', m_fin_pj_amount_cancel: 'Closes without changing the amount.', m_fin_pj_amount_cancel_e: 'You changed your mind.',
        m_fin_pj_skip: 'Removes or restores that line for that day.', m_fin_pj_skip_e: 'No school this month.', m_fin_pj_edit: 'Changes the item for every month.', m_fin_pj_edit_e: 'The rent went up.', m_fin_pj_new: 'Adds something that comes in or goes out regularly.', m_fin_pj_new_e: 'Your salary, on the 15th and last day.',
        m_fin_pj_cancel: 'Goes back without saving.', m_fin_pj_cancel_e: 'You will note it later.', m_fin_pj_chip: 'Chooses an option.', m_fin_pj_chip_e: 'Expense, fixed, both.', m_fin_pj_more: 'Sets from and until when.', m_fin_pj_more_e: 'A payment that ends in June.',
        m_fin_pj_del_ask: 'Deletes the item from your projection.', m_fin_pj_del_ask_e: 'You cancelled the subscription.', m_fin_pj_del_do: 'Confirms the deletion.', m_fin_pj_del_do_e: 'What you noted stays.', m_fin_pj_month: 'Takes you to the month.', m_fin_pj_month_e: 'To see the balance day by day.',
        m_fin_pj_origin: 'Opens where that line comes from.', m_fin_pj_origin_e: 'Your card or your circle.', m_fin_pj_opening: 'Changes what you start that month with.', m_fin_pj_opening_e: 'You have 1,000 in the bank.', m_fin_pj_opening_cancel: 'Closes without changing.', m_fin_pj_opening_cancel_e: 'You leave it as it was.',
        m_fin_pj_class: 'Opens that class to change it.', m_fin_pj_class_e: 'You move “Subscriptions” to Treats.', m_fin_pj_class_add: 'Adds your own class.', m_fin_pj_class_add_e: '“Pet”, under Needs.', m_fin_pj_class_del: 'Removes that class.', m_fin_pj_class_del_e: 'You have no insurance.', m_fin_pj_class_ok: 'Closes the class.', m_fin_pj_class_ok_e: 'Then tap Save.',
        m_fin_pj_dist_add: 'Adds another part to the split.', m_fin_pj_dist_add_e: 'A part to help your family.', m_fin_pj_dist_del: 'Removes a part you added.', m_fin_pj_dist_del_e: 'Its classes move to the part it counted as.', m_fin_pj_suggested: 'Returns the split to the suggestion.', m_fin_pj_suggested_e: 'Then tap Save if you like it.',
        m_fin_pj_card_buy: 'Notes a purchase paid with that card.', m_fin_pj_card_buy_e: 'Today’s groceries.', m_fin_pj_card_open: 'Opens that card: period, matching and payment.', m_fin_pj_card_open_e: 'To pay it.', m_fin_pj_card_new: 'Adds a card (never the full number).', m_fin_pj_card_new_e: '“The blue one”.',
        m_fin_pj_t_new: 'Adds a savings circle.', m_fin_pj_t_new_e: '10 turns of 500 every half month.', m_fin_pj_t_cancel: 'Closes without saving.', m_fin_pj_t_cancel_e: 'You add it later.', m_fin_pj_t_put: 'Notes that you put your part in.', m_fin_pj_t_put_e: 'You gave this turn’s 500.', m_fin_pj_t_get: 'Notes that you received the pot.', m_fin_pj_t_get_e: 'Turn 4 was yours.',
        m_fin_pj_t_ev_cancel: 'Closes without noting.', m_fin_pj_t_ev_cancel_e: 'You have not paid it yet.', m_fin_pj_t_acc: 'Chooses the account it left or entered.', m_fin_pj_t_acc_e: 'Cash.', m_fin_pj_t_chip: 'Chooses how often the circle runs.', m_fin_pj_t_chip_e: 'Every half month.', m_fin_pj_t_del_ask: 'Deletes the circle.', m_fin_pj_t_del_ask_e: 'It was called off.', m_fin_pj_t_del_do: 'Confirms the deletion.', m_fin_pj_t_del_do_e: 'What you noted stays.',
    },
};

window.MiProj = function MiProj(K) {
    const { S, T, esc, H, F } = K;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const P = {};
    const leave = () => Object.assign(P, { row: '', amtKey: '', opening: null, form: null, cfg: null, tanda: null, tev: null, error: '', busy: false });
    const reset = () => { leave(); Object.assign(P, { month: K.curMonth(), view: 'mine', acc: 'debit', drafts: {} }); };
    reset();

    const money = (c) => K.money(c);
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const fmt = (date, opts) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Intl.DateTimeFormat(H.locale(), { timeZone: 'UTC', ...opts }).format(Date.UTC(+m[1], +m[2] - 1, +m[3])) : ''; };
    const weekday = (i) => fmt(`2027-01-${String(3 + i).padStart(2, '0')}`, { weekday: 'long' }); // el 3 de enero de 2027 es domingo
    const monthWord = (i) => fmt(`2027-${String(i).padStart(2, '0')}-01`, { month: 'short' }).replace(/\./g, '');
    const dayText = (d) => cap(fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, ''));
    const shortDay = (d) => fmt(d, { day: 'numeric', month: 'short' }).replace(/\./g, '');
    const projUrl = (month) => `/fin/proj?month=${month}&today=${K.localDate()}`;
    const data = (month) => K.dget('proj', month || K.curMonth());
    const fieldInput = (id, ff, label, value, extra, hint) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><input id="${id}" type="text" data-ff="${ff}" autocomplete="off" value="${esc(value)}" ${extra || ''}>${hint ? `<span class="mi-muted">${esc(hint)}</span>` : ''}</div>`;
    const dateInput = (id, ff, label, value, extra) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><input id="${id}" type="date" data-ff="${ff}" value="${esc(value)}" ${extra || ''}></div>`;
    const select = (id, ff, label, options, value) => `<div class="mi-field"><label for="${id}">${esc(label)}</label><select id="${id}" data-ff="${ff}">${options.map(([v, text]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></div>`;
    const chips = (act, k, list, current, aria) => `<div class="fin-chiprow" role="group" aria-label="${esc(aria)}" data-keepx="pj-${k}">${list.map(([v, text]) => `<button type="button" data-act="${act}" data-k="${k}" data-value="${esc(v)}" aria-pressed="${String(current) === String(v)}">${esc(text)}</button>`).join('')}</div>`;
    const err = (text) => (text ? `<p class="mi-err" role="alert">${esc(text)}</p>` : '');
    const inc = (n) => `<span class="fpj-inc">${esc(n)}</span>`;

    // ---- nombres de clasificaciones y partes ----
    const distName = (d) => (d ? d.name || (BASES.includes(d.id) ? T(`f_split_${d.id}`) : T('fpj_new_dist')) : T('fpj_noclass'));
    const className = (c) => (c ? c.name || T(`fpj_cl_${c.key}`) : T('fpj_class_none'));

    // ============ ANOTAR ============
    const has = (tab) => TABS.includes(tab);
    const tabs = () => TABS.map((id) => [id, `fpj_t_${id}`]);
    function addView(tab) {
        if (K.offline()) return `<p class="mi-note" role="status">${esc(T('f_d_offline'))}</p>`;
        if (ITEM_KINDS.includes(tab)) return itemTab(tab);
        if (tab === 'card') return cardTab();
        return tandaTab();
    }
    // Me prestaron · Presté · Inversión · Deuda: el mismo formulario y los mismos datos de «Mi perfil»
    function itemTab(kind) {
        if (!F.itemForm || !F.itemForm.inline || F.itemForm.kind !== kind) { F.itemForm = P.drafts[kind] || { ...K.blankItemForm(kind), inline: true }; P.drafts[kind] = F.itemForm; }
        const items = K.dget('items', 'all'); const n = items ? items.items.filter((it) => it.kind === kind).length : 0;
        return `<p class="mi-muted" style="margin:0">${esc(T(`fpj_i_${kind}`))}</p>${K.itemFormHtml()}${n ? `<div class="fin-also"><button type="button" class="fc-link" data-act="fin-pf" data-value="${PART_OF[kind]}">${esc(T('fpj_saw', { n }))} ›</button></div>` : ''}`;
    }
    function cardTab() {
        const d = K.dget('cards', K.localDate());
        if (!d) return K.waiting('cards', K.localDate());
        const list = d.cards.map((c) => `<section class="mi-card fpj-card"><div class="fin-row"><div class="fin-row-body"><b>${esc(K.MORE ? K.MORE.cardTitle(c) : c.name)}</b><span>${esc(T('fcd_dates', { c: c.cutDay, p: c.payDay }))}</span></div><span class="fin-amt">${esc(T('fpj_c_owe', { v: money(c.owedCents) }))}</span></div>
            <div class="fpj-acts"><button type="button" class="mi-btn small" data-act="fin-pj-card-buy" data-id="${c.id}">${esc(T('fpj_c_buy'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-card-open" data-id="${c.id}">${esc(T('fpj_c_pay'))}</button></div></section>`).join('');
        const form = F.cardForm && K.MORE ? K.MORE.cardForm(K.moreCtx(), F.cardForm) : `<button type="button" class="mi-btn fin-mid" data-act="fin-pj-card-new">${esc(T('fpj_c_new'))}</button>`;
        return `${list}${form}<p class="mi-muted" style="margin:0">${esc(T('fcd_privacy'))}</p>`;
    }
    // ---- tandas ----
    const blankTanda = () => ({ name: '', amount: '', freq: 'fortnight', turns: '10', myTurn: '1', start: K.localDate(), error: '', busy: false });
    function tandaTab() {
        const d = K.dget('tandas', 'all');
        if (!d) return K.waiting('tandas', 'all');
        if (!d.tandas.length && !P.tanda) P.tanda = blankTanda();
        const list = d.tandas.map(tandaCard).join('');
        const form = P.tanda ? tandaForm(d.tandas.length) : `<button type="button" class="mi-btn fin-mid" data-act="fin-pj-t-new">${esc(T('fpj_ta_new'))}</button>`;
        return `<p class="mi-muted" style="margin:0">${esc(T('fpj_ta_intro'))}</p>${list}${form}`;
    }
    function tandaCard(t) {
        const pct = t.turns ? Math.round(t.paidCount / t.turns * 100) : 0;
        const ev = P.tev && P.tev.id === t.id ? P.tev : null;
        const sub = `${T('fpj_ta_line', { v: money(t.amountCents), every: T(`fpj_every_${t.freq}`), n: t.turns })}`;
        const mine = t.gotCents ? T('fpj_ta_got', { v: money(t.gotCents) }) : T('fpj_ta_myturn', { v: money(t.potCents), n: t.myTurn, d: shortDay(t.myDate) });
        const evForm = ev ? `<form class="fin-panel" id="mi-fin-pj-tev-form" novalidate><b>${esc(ev.kind === 'get' ? T('fpj_ta_get_h', { v: money(t.potCents) }) : T('fpj_ta_put_h', { n: ev.turn, v: money(t.amountCents) }))}</b><p class="fin-lbl">${esc(T(ev.kind === 'get' ? 'fpj_ta_to' : 'fpj_ta_from'))}</p>${chips('fin-pj-t-acc', 'tacc', [['cash', K.accName('cash')], ['debit', K.accName('debit')]], ev.account, T('fpj_ta_from'))}${dateInput('mi-fin-pj-tev-date', 'pjTevDate', T('fpj_ta_date'), ev.date, `max="${K.localDate()}"`)}${err(ev.error)}<div class="fpj-acts"><button type="submit" class="mi-btn small" ${ev.busy ? 'disabled' : ''}>${esc(T(ev.busy ? 'f_saving' : 'f_save'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-t-ev-cancel">${esc(T('cancel'))}</button></div></form>` : '';
        const acts = ev || K.paused() ? '' : `<div class="fpj-acts">${t.next ? `<button type="button" class="mi-btn small" data-act="fin-pj-t-put" data-id="${t.id}">${esc(T('fpj_ta_put'))}</button>` : ''}${t.gotCents ? '' : `<button type="button" class="mi-btn small ghost" data-act="fin-pj-t-get" data-id="${t.id}">${esc(T('fpj_ta_get'))}</button>`}<button type="button" class="fc-link fpj-auto" data-act="fin-pj-t-del-ask" data-id="${t.id}">${esc(T('fpj_ta_del'))}</button></div>`;
        return `<section class="mi-card fpj-card"><div class="fin-row"><div class="fin-row-body"><b>${esc(t.name)}</b><span>${esc(sub)}</span></div>${t.closed ? `<em class="fin-tag in">${esc(T('fpj_ta_over'))}</em>` : ''}</div>
            <p class="fpj-small">${esc(mine)}</p><div class="fin-bar" role="presentation"><i style="width:${pct}%"></i></div><p class="fpj-small">${esc(T('fpj_ta_done', { a: t.paidCount, n: t.turns }))}${t.next ? ` · ${esc(T('fpj_ta_next', { d: shortDay(t.next.date) }))}` : ''}</p>${evForm}${acts}</section>`;
    }
    function tandaForm(have) {
        const f = P.tanda;
        return `<form class="mi-card" id="mi-fin-pj-tanda-form" novalidate>${fieldInput('mi-fin-pj-t-name', 'pjTName', T('fpj_ta_name'), f.name, 'maxlength="40"')}${fieldInput('mi-fin-pj-t-amount', 'pjTAmount', T('fpj_ta_amount'), f.amount, 'class="fin-big" inputmode="decimal" placeholder="$0" maxlength="20"')}
            <p class="fin-lbl">${esc(T('fpj_ta_every'))}</p>${chips('fin-pj-t-chip', 'tfreq', ['week', 'fortnight', 'month'].map((v) => [v, T(`fpj_ta_${v}`)]), f.freq, T('fpj_ta_every'))}
            <div class="fpj-two">${fieldInput('mi-fin-pj-t-turns', 'pjTTurns', T('fpj_ta_turns'), f.turns, 'inputmode="numeric" maxlength="2"')}${fieldInput('mi-fin-pj-t-mine', 'pjTMine', T('fpj_ta_mine'), f.myTurn, 'inputmode="numeric" maxlength="2"')}</div>${dateInput('mi-fin-pj-t-start', 'pjTStart', T('fpj_ta_start'), f.start)}${err(f.error)}
            <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : 'fpj_ta_save'))}</button>${have ? `<button type="button" class="fc-link" data-act="fin-pj-t-cancel">${esc(T('cancel'))}</button>` : ''}</form>`;
    }

    // ============ ANÁLISIS · PROYECCIÓN ============
    function monthView() {
        const d = data(P.month);
        const step = `<div class="fin-month"><button type="button" class="mi-icon-btn" data-act="fin-pj-step" data-value="-1" aria-label="${esc(T('f_prev'))}"${P.month <= K.monthShift(K.curMonth(), -MONTHS_BACK) ? ' disabled' : ''}>‹</button><b>${esc(cap(K.monthLabel(P.month)))}</b><button type="button" class="mi-icon-btn" data-act="fin-pj-step" data-value="1" aria-label="${esc(T('f_next_m'))}"${P.month >= K.monthShift(K.curMonth(), MONTHS_AHEAD) ? ' disabled' : ''}>›</button></div>`;
        if (!d) return `${step}${K.waiting('proj', P.month)}`;
        const off = K.paused();
        const addBtn = off ? '' : `<button type="button" class="mi-btn block" data-act="fin-pj-new">${esc(T('fpj_add'))}</button>`;
        const empty = !d.items.length && !d.entries.length; const r = d.real; // `real`: la misma cuenta que el «Resumen»
        const note = `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('fpj_empty'))}</p></section>`;
        if (empty && !r) return `${step}${note}${addBtn}`;
        const partner = d.config.partner || T('fpj_other');
        const view = d.shared ? P.view : 'mine';
        const closing = r ? r.closingCents : d.closingCents; const past = !!r && r.kind === 'past';
        const canEdit = !off && (!r || r.kind === 'next'); // «Empiezas con» solo se cambia en un mes que todavía no llega: en los demás manda lo anotado
        const opening = P.opening && canEdit
            ? `<form class="fin-panel" id="mi-fin-pj-open-form" novalidate>${fieldInput('mi-fin-pj-open', 'pjOpening', T('fpj_start_l'), P.opening.value, 'inputmode="decimal" maxlength="20"', T('fpj_start_h'))}${err(P.opening.error)}<div class="fpj-acts"><button type="submit" class="mi-btn small">${esc(T('f_save'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-opening-cancel">${esc(T('cancel'))}</button></div></form>`
            : r ? '' : `<p class="fpj-small">${esc(T('fpj_start', { v: money(d.openingCents) }))}${off ? '' : ` · <button type="button" class="fpj-link" data-act="fin-pj-opening">${esc(T('fpj_start_edit'))}</button>`}</p>`;
        const line = (label, cents, sign, extra) => `<p class="fpj-sum"><span>${esc(T(label))}${extra || ''}</span><strong${sign === '+' ? ' class="fpj-inc"' : ''}>${sign || ''}${esc(money(cents))}</strong></p>`;
        const editStart = canEdit && !P.opening ? ` · <button type="button" class="fpj-link" data-act="fin-pj-opening">${esc(T('fpj_start_edit'))}</button>` : '';
        const sums = !r ? `<p class="fpj-small">${inc(T('fpj_in', { v: money(d.totals.inCents) }))} · ${esc(T('fpj_out', { v: money(d.totals.outCents) }))}</p>`
            : r.kind === 'now' ? `${line('fpj_r_now', r.nowCents)}${line('fpj_r_toin', r.toInCents, '+')}${line('fpj_r_toout', r.toOutCents, '−')}${r.dailyCents ? line('fpj_r_daily', r.dailyCents, '−') : ''}`
                : past ? `${line('fpj_r_started', r.openingCents)}${line('fpj_r_came', r.inCents, '+')}${line('fpj_r_went', r.outCents, '−')}`
                    : `${line('fpj_r_start', r.openingCents, '', editStart)}${line('fpj_r_in', r.toInCents, '+')}${line('fpj_r_out', r.toOutCents, '−')}${r.dailyCents ? line('fpj_r_daily', r.dailyCents, '−') : ''}`;
        const dayDate = (n) => shortDay(`${P.month}-${String(n).padStart(2, '0')}`);
        const warn = !r ? (d.short ? T('fpj_short', { d: shortDay(d.short.date), v: money(d.short.cents) }) : '')
            : !r.short ? '' : r.status === 'budget' ? T('fpj_short_bud', { v: money(r.short.cents) }) : r.short.from === r.short.to ? T('fpj_short', { d: dayDate(r.short.from), v: money(r.short.cents) }) : T('fpj_short_range', { a: r.short.from, b: r.short.to, v: money(r.short.cents) });
        const hero = `<section class="mi-card"><div class="fc-hero"><small>${esc(T(past ? 'fpj_closed' : closing < 0 ? 'fpj_short_close' : 'fpj_close', { m: K.monthName(P.month) }))}</small><div class="fc-big ${closing < 0 ? 'fpj-neg' : ''}">${esc(money(past ? closing : Math.abs(closing)))}</div></div>${sums}${opening}${warn ? `<div class="fin-warn" role="alert">${esc(warn)}</div>` : ''}</section>`;
        if (empty) return `${step}${hero}${note}${addBtn}`;
        const toggle = d.shared ? chips('fin-pj-view', 'view', [['mine', T('fpj_mine')], ['all', T('fpj_all')]], view, T('fpj_view_aria')) : '';
        return `${step}${hero}${toggle}${view === 'all' ? people(d, partner) : byDist(d)}${entriesHtml(d, view, partner)}${addBtn}${off ? '' : `<button type="button" class="fc-link" data-act="fin-pf" data-value="proj">${esc(T('fpj_edit_list'))} ›</button>`}`;
    }
    function people(d, partner) {
        const t = d.totals; const r = d.real; const them = t.otherInCents - t.otherOutCents;
        const me = r ? r.closingCents : d.openingCents + t.inCents - t.outCents; // lo mío: la misma cuenta que arriba
        const col = (name, rows) => `<div class="fpj-person"><b>${esc(name)}</b>${rows.map(([label, v, cls]) => `<p><span>${esc(label)}</span><strong class="${cls || ''}">${esc(money(v))}</strong></p>`).join('')}</div>`;
        return `<section class="mi-card"><div class="fpj-people">${col(T('fpj_me'), [[T('fpj_p_in'), r ? r.inCents : t.inCents], [T('fpj_p_out_me'), r ? r.outCents : t.outCents], [T('fpj_p_left_me'), me, me < 0 ? 'fpj-neg' : 'fpj-inc']])}${col(partner, t.otherInCents ? [[T('fpj_p_in'), t.otherInCents], [T('fpj_p_out'), t.otherOutCents], [T('fpj_p_left'), them, them < 0 ? 'fpj-neg' : 'fpj-inc']] : [[T('fpj_p_out'), t.otherOutCents]])}</div>${t.otherInCents ? '' : `<p class="fpj-small">${esc(T('fpj_p_hint'))}</p>`}${t.bothCents ? `<p class="fpj-small">${esc(T('fpj_p_both', { v: money(t.bothCents) }))}</p>` : ''}<p class="fpj-small">${esc(T('fpj_private'))}</p></section>`;
    }
    function byDist(d) {
        const cfg = d.config; const base = cfg.incomeCents || d.totals.inCents;
        const classOf = new Map(cfg.classes.map((c) => [c.id, c]));
        const spent = {}; let none = 0;
        for (const [id, cents] of Object.entries(d.byClass)) { const c = classOf.get(id); if (c && c.dist) spent[c.dist] = (spent[c.dist] || 0) + cents; else none += cents; }
        const rows = cfg.dists.filter((x) => x.pct > 0 || spent[x.id]).map((x) => {
            const have = spent[x.id] || 0; const goal = Math.round(base * x.pct / 100);
            const over = goal && have > goal;
            return `<div class="fpj-dist"><p><span>${esc(distName(x))} · ${x.pct} %</span><strong class="${over ? 'fpj-neg' : ''}">${esc(goal ? T('fpj_of', { a: money(have), b: money(goal) }) : money(have))}</strong></p><div class="fin-bar" role="presentation"><i style="width:${goal ? Math.min(100, Math.round(have / goal * 100)) : 0}%"></i></div></div>`;
        }).join('');
        const other = none ? `<div class="fpj-dist"><p><span>${esc(T('fpj_noclass'))}</span><strong>${esc(money(none))}</strong></p></div>` : '';
        return rows || other ? `<section class="mi-card"><h2>${esc(T('fpj_dist_h'))}</h2>${rows}${other}</section>` : '';
    }
    function tagsOf(e, d, partner, view) {
        const cfg = d.config; const tags = [];
        if (e.src === 'item') { const c = cfg.classes.find((x) => x.id === e.classId); if (c) tags.push(className(c)); }
        else tags.push(T(`fpj_from_${e.src}`));
        if (e.late) tags.push(T('fpj_late'));
        if (e.estimate) tags.push(T('fpj_est'));
        if (e.changed) tags.push(T('fpj_changed'));
        if (e.moved && !e.late) tags.push(T('fpj_moved', { d: shortDay(e.base) }));
        if (e.who === 'other') tags.push(T(e.dir === 'in' ? 'fpj_who_other_in' : 'fpj_who_other', { n: partner }));
        else if (e.who === 'both') tags.push(T('fpj_who_both', { p: e.pct }));
        if (e.done) tags.push(T('fpj_done'));
        if (e.skipped) tags.push(T('fpj_skipped'));
        return tags.join(' · ');
    }
    function entriesHtml(d, view, partner) {
        if (!d.entries.length) return '';
        let last = ''; let html = '';
        for (const e of d.entries) {
            if (e.date !== last) { last = e.date; html += `<p class="fin-lbl">${esc(dayText(e.date))}</p>`; }
            const open = P.row === e.key;
            const cents = view === 'all' ? e.amountCents : e.mineCents;
            const inn = e.dir === 'in';
            const left = d.real ? e.afterCents : e.balanceCents; // «queda»: solo en lo que todavía falta
            html += `<div class="fpj-row${e.skipped ? ' off' : ''}"><button type="button" class="fpj-line" data-act="fin-pj-row" data-value="${esc(e.key)}" aria-expanded="${open}"><span class="fpj-main"><b>${esc(e.name || T('fpj_from_card'))}</b><small>${esc(tagsOf(e, d, partner, view))}</small></span><span class="fpj-amt"><strong class="${inn ? 'fpj-inc' : ''}">${inn ? '+' : '−'}${e.estimate ? '≈' : ''}${esc(money(cents))}</strong>${view === 'mine' && left !== null ? `<small class="${left < 0 ? 'fpj-neg' : ''}">${esc(T('fpj_saldo', { v: money(left) }))}</small>` : ''}</span></button>${open ? actions(e) : ''}</div>`;
        }
        return `<div class="fpj-list">${html}</div>`;
    }
    function actions(e) {
        if (K.paused()) return '';
        if (e.src !== 'item') return `<div class="fpj-acts"><button type="button" class="mi-btn small ghost" data-act="fin-pj-origin" data-value="${e.src}" data-id="${e.id}">${esc(T('fpj_open'))}</button></div>`;
        if (P.amtKey === e.key) return `<form class="fin-panel" id="mi-fin-pj-amt-form" novalidate>${fieldInput('mi-fin-pj-amt', 'pjAmtDay', T('fpj_amount_l'), P.amt, 'inputmode="decimal" maxlength="20"', T('fpj_amount_h'))}${err(P.error)}<div class="fpj-acts"><button type="submit" class="mi-btn small">${esc(T('f_save'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-amount-cancel">${esc(T('cancel'))}</button></div></form>`;
        const canDone = !e.done && !e.skipped && e.date <= K.localDate() && e.mineCents > 0;
        const accounts = e.dir === 'in' ? ['cash', 'debit'] : ['cash', 'debit', 'credit'];
        const acc = accounts.includes(P.acc) ? P.acc : 'debit';
        const done = canDone ? `<p class="fin-lbl">${esc(T(e.dir === 'in' ? 'fpj_got_in' : 'fpj_paid_with'))}</p>${chips('fin-pj-acc', 'acc', accounts.map((a) => [a, K.accName(a)]), acc, T('fpj_paid_with'))}<button type="button" class="mi-btn small" data-act="fin-pj-done" data-value="${esc(e.key)}">${esc(T('fpj_happened'))}</button>` : '';
        const rest = e.done ? `<button type="button" class="mi-btn small ghost" data-act="fin-pj-undone" data-value="${esc(e.key)}">${esc(T('fpj_undo'))}</button>`
            : `<button type="button" class="mi-btn small ghost" data-act="fin-pj-amount" data-value="${esc(e.key)}">${esc(T('fpj_amount_day'))}</button><button type="button" class="mi-btn small ghost" data-act="fin-pj-skip" data-value="${esc(e.key)}">${esc(T(e.skipped ? 'fpj_unskip' : 'fpj_skip'))}</button>`;
        return `<div class="fpj-open">${done}${err(P.error)}<div class="fpj-acts">${rest}<button type="button" class="mi-btn small ghost" data-act="fin-pj-edit" data-id="${e.id}">${esc(T('fpj_edit_item'))}</button></div></div>`;
    }

    // ============ MI PERFIL · MI PROYECCIÓN (las partidas) ============
    function summaryOf(it) {
        const r = it.rule || {}; const day = (d) => (d === 31 ? T('fpj_last_day') : d);
        if (it.freq === 'month') return T('fpj_s_month', { d: day(r.day) });
        if (it.freq === 'fortnight') return T('fpj_s_fortnight', { a: day(r.days[0]), b: day(r.days[1]) });
        if (it.freq === 'week') return T('fpj_s_week', { w: weekday(r.weekday) });
        if (it.freq === 'biweek') return T('fpj_s_biweek');
        if (it.freq === 'days') return T('fpj_s_days', { l: r.days.map(day).join(', ') });
        if (it.freq === 'bymonth') return T('fpj_s_bymonth');
        if (it.freq === 'nth') return T('fpj_s_nth', { n: T(r.nth === -1 ? 'fpj_n_last' : `fpj_n_${r.nth}`), w: weekday(r.weekday) });
        if (it.freq === 'year') return T('fpj_s_year', { d: shortDay(`2024-${String(r.month).padStart(2, '0')}-${String(r.day).padStart(2, '0')}`) });
        return T('fpj_s_once', { d: K.dateLabel(r.date) });
    }
    function partidasView() {
        const d = data();
        if (P.form) return formView();
        const head = K.backRow('fin-pf-back', T('back'), T('fpj_pf'));
        if (!d) return head + K.waiting('proj', K.curMonth());
        const block = (dir, key) => {
            const list = d.items.filter((it) => it.dir === dir);
            if (!list.length) return '';
            return `<p class="fin-lbl">${esc(T(key))}</p><div class="mi-wl fpj-noic">${list.map((it) => `<button type="button" class="mi-wr" data-act="fin-pj-edit" data-id="${it.id}"><span class="mi-wt"><b>${esc(it.name)}</b><small>${esc([summaryOf(it), T(`fpj_ty_${it.type}`), it.who === 'me' ? '' : it.who === 'both' ? T('fpj_who_both', { p: it.pct }) : T(dir === 'in' ? 'fpj_who_other_in' : 'fpj_who_other', { n: d.config.partner || T('fpj_other') })].filter(Boolean).join(' · '))}</small></span><span class="fin-amt ${dir === 'in' ? 'in' : ''}">${esc(money(it.amountCents))}</span></button>`).join('')}</div>`;
        };
        return `${head}<p class="mi-muted" style="margin:0">${esc(T('fpj_list_intro'))}</p>${block('in', 'fpj_list_in')}${block('out', 'fpj_list_out')}${K.paused() ? '' : `<button type="button" class="mi-btn block" data-act="fin-pj-new">${esc(T('fpj_add'))}</button>`}<button type="button" class="fc-link" data-act="fin-pj-month">${esc(T('fpj_see_month'))} ›</button>`;
    }
    const blankForm = (d) => ({ cfg: (d && d.config) || null, id: 0, dir: 'out', name: '', amount: '', type: 'fixed', classId: '', newName: '', newDist: 'need', freq: 'month', day: '1', day2: '31', weekday: '5', nth: '-1', month: '1', days: '', months: Array(12).fill(''), date: K.localDate(), start: '', end: '', adjust: 'prev', who: 'me', pct: '50', partner: (d && d.config.partner) || '', more: false, error: '', busy: false });
    function formFrom(it, d) {
        const r = it.rule || {}; const f = blankForm(d);
        Object.assign(f, { id: it.id, dir: it.dir, name: it.name, amount: K.shortText(it.amountCents), type: it.type, classId: it.classId, freq: it.freq === 'once' ? 'month' : it.freq, start: it.start, end: it.end, adjust: it.adjust, who: it.who, more: !!(it.start || it.end) });
        if (it.who === 'both') f.pct = String(it.pct);
        if (r.day) f.day = String(r.day);
        if (it.freq === 'fortnight') { f.day = String(r.days[0]); f.day2 = String(r.days[1]); }
        if (it.freq === 'days') f.days = r.days.join(', ');
        if (it.freq === 'bymonth') f.months = r.months.map((v) => (v ? String(v) : ''));
        if (r.weekday !== undefined) f.weekday = String(r.weekday);
        if (r.nth !== undefined) f.nth = String(r.nth);
        if (r.month) f.month = String(r.month);
        if (r.date) f.date = r.date;
        return f;
    }
    function formView() {
        const f = P.form;
        const head = K.backRow('fin-pj-cancel', T('back'), T(f.id ? 'fpj_editing' : 'fpj_new'));
        if (!f.cfg) { const d = data(); if (d) { f.cfg = d.config; f.partner = d.config.partner || ''; } }
        if (!f.cfg) return head + K.waiting('proj', K.curMonth());
        const cfg = f.cfg;
        const classes = cfg.classes.filter((c) => c.dir === f.dir);
        const options = [['', T('fpj_class_none')]].concat(classes.map((c) => [c.id, f.dir === 'out' ? `${distName(cfg.dists.find((x) => x.id === c.dist))} · ${className(c)}` : className(c)]), [['+', T('fpj_class_add')]]);
        const newClass = f.classId === '+' ? `<div class="fin-panel">${fieldInput('mi-fin-pj-newname', 'pjNewName', T('fpj_class_name'), f.newName, 'maxlength="30"')}${f.dir === 'out' ? select('mi-fin-pj-newdist', 'pjNewDist', T('fpj_class_dist'), cfg.dists.map((x) => [x.id, distName(x)]), f.newDist) : ''}</div>` : '';
        const once = f.type === 'once';
        const num = (id, ff, key, value, hint) => fieldInput(id, ff, T(key), value, 'inputmode="numeric" maxlength="2"', hint ? T(hint) : '');
        const days7 = [1, 2, 3, 4, 5, 6, 0].map((i) => [i, cap(weekday(i))]);
        let when = '';
        if (once) when = dateInput('mi-fin-pj-date', 'pjDate', T('fpj_date'), f.date);
        else {
            when = select('mi-fin-pj-freq', 'pjFreq', T('fpj_freq'), PERIODS.map((p) => [p, T(`fpj_f_${p}`)]), f.freq);
            if (f.freq === 'month') when += num('mi-fin-pj-day', 'pjDay', 'fpj_day', f.day, 'fpj_day_h');
            else if (f.freq === 'fortnight') when += `<div class="fpj-two">${num('mi-fin-pj-day', 'pjDay', 'fpj_day1', f.day)}${num('mi-fin-pj-day2', 'pjDay2', 'fpj_day2', f.day2)}</div><p class="fpj-small">${esc(T('fpj_day_h'))}</p>`;
            else if (f.freq === 'week') when += select('mi-fin-pj-weekday', 'pjWeekday', T('fpj_weekday'), days7, f.weekday);
            else if (f.freq === 'days') when += fieldInput('mi-fin-pj-days', 'pjDays', T('fpj_days'), f.days, 'inputmode="numeric" maxlength="60"', T('fpj_days_h'));
            else if (f.freq === 'bymonth') when += `<p class="fpj-small">${esc(T('fpj_bymonth_h'))}</p><div class="fpj-months">${f.months.map((v, i) => `<label><span>${esc(monthWord(i + 1))}</span><input type="text" inputmode="numeric" maxlength="2" data-ff="pjMonths" data-i="${i}" value="${esc(v)}"></label>`).join('')}</div>`;
            else if (f.freq === 'nth') when += `<div class="fpj-two">${select('mi-fin-pj-nth', 'pjNth', T('fpj_nth'), [['1', T('fpj_n_1')], ['2', T('fpj_n_2')], ['3', T('fpj_n_3')], ['4', T('fpj_n_4')], ['-1', T('fpj_n_last')]], f.nth)}${select('mi-fin-pj-weekday', 'pjWeekday', T('fpj_weekday'), days7, f.weekday)}</div>`;
            else if (f.freq === 'year') when += `<div class="fpj-two">${select('mi-fin-pj-month', 'pjMonth', T('fpj_month_l'), Array.from({ length: 12 }, (_, i) => [i + 1, monthWord(i + 1)]), f.month)}${num('mi-fin-pj-day', 'pjDay', 'fpj_day', f.day)}</div>`;
        }
        const range = once ? '' : f.more || f.freq === 'biweek' ? `<div class="fpj-two">${dateInput('mi-fin-pj-start', 'pjStart', T('fpj_from'), f.start)}${dateInput('mi-fin-pj-end', 'pjEnd', T('fpj_to'), f.end)}</div>` : `<button type="button" class="fc-link fpj-auto" data-act="fin-pj-more">${esc(T('fpj_more'))} ›</button>`;
        const share = `<p class="fin-lbl">${esc(T(f.dir === 'in' ? 'fpj_who_get' : 'fpj_who'))}</p>${chips('fin-pj-chip', 'who', [['me', T('fpj_w_me')], ['other', T('fpj_w_other')], ['both', T('fpj_w_both')]], f.who, T('fpj_who'))}${f.who === 'me' ? '' : `${f.who === 'both' ? fieldInput('mi-fin-pj-pct', 'pjPct', T('fpj_pct'), f.pct, 'inputmode="numeric" maxlength="3"') : ''}${fieldInput('mi-fin-pj-partner', 'pjPartner', T('fpj_partner'), f.partner, 'maxlength="24"')}<p class="fpj-small">${esc(T('fpj_private'))}</p>`}`;
        return `${head}<form class="fin-form" id="mi-fin-pj-form" novalidate>
            ${chips('fin-pj-chip', 'dir', [['out', T('fpj_dir_out')], ['in', T('fpj_dir_in')]], f.dir, T('fpj_new'))}
            ${fieldInput('mi-fin-pj-name', 'pjName', T('fpj_name'), f.name, 'maxlength="40"')}${fieldInput('mi-fin-pj-amount', 'pjAmount', T('fpj_amount'), f.amount, 'class="fin-big" inputmode="decimal" placeholder="$0" maxlength="20"')}
            <p class="fin-lbl">${esc(T('fpj_type'))}</p>${chips('fin-pj-chip', 'type', ['fixed', 'variable', 'occasional', 'once'].map((v) => [v, T(`fpj_ty_${v}`)]), f.type, T('fpj_type'))}
            ${select('mi-fin-pj-class', 'pjClass', T('fpj_class'), options, f.classId)}${newClass}${when}${once ? '' : ''}${select('mi-fin-pj-adjust', 'pjAdjust', T('fpj_adjust'), ['prev', 'same', 'next'].map((v) => [v, T(`fpj_a_${v}`)]), f.adjust)}${range}${share}${err(f.error)}
            <button type="submit" class="mi-btn block" ${f.busy ? 'disabled' : ''}>${esc(T(f.busy ? 'f_saving' : 'fpj_save'))}</button>${f.id ? `<button type="button" class="mi-btn danger block" data-act="fin-pj-del-ask">${esc(T('fpj_del'))}</button>` : ''}</form>`;
    }

    // ============ MI PERFIL · MI REPARTO Y CLASIFICACIONES ============
    const draftOf = (cfg) => ({ dists: cfg.dists.map((d) => ({ ...d, pct: String(d.pct) })), classes: cfg.classes.map((c) => ({ ...c })), partner: cfg.partner || '', income: cfg.incomeCents ? K.shortText(cfg.incomeCents) : '', edit: '', error: '', busy: false });
    const sumPct = () => P.cfg.dists.reduce((n, d) => n + (Number(d.pct) || 0), 0);
    const distAmount = (d) => { const income = K.parseAmount(P.cfg.income); return income && Number(d.pct) > 0 ? T('fpj_dist_amount', { v: money(Math.round(income * Number(d.pct) / 100)) }) : ''; };
    function classPanel(c) {
        const cats = c.dir === 'in' ? INCOME_CATS : EXPENSE_CATS;
        return `<div class="fin-panel">${fieldInput('mi-fin-pj-cname', 'pjcName', T('fpj_class_name'), c.name, `maxlength="30" placeholder="${esc(c.key ? T(`fpj_cl_${c.key}`) : '')}"`)}${c.dir === 'out' ? select('mi-fin-pj-cdist', 'pjcDist', T('fpj_class_dist'), P.cfg.dists.map((x) => [x.id, distName(x)]), c.dist) : ''}${select('mi-fin-pj-ccat', 'pjcCat', T('fpj_class_cat'), [['', T('fpj_cat_none')]].concat(cats.map((x) => [x, K.catName(x)])), c.cat)}<div class="fpj-acts"><button type="button" class="mi-btn small" data-act="fin-pj-class-ok">${esc(T('fpj_class_ok'))}</button><button type="button" class="mi-btn small danger" data-act="fin-pj-class-del" data-value="${esc(c.id)}">${esc(T('fpj_class_del'))}</button></div></div>`;
    }
    function classChips(list, addTo) {
        const open = list.find((c) => c.id === P.cfg.edit);
        return `<div class="fpj-chips">${list.map((c) => `<button type="button" data-act="fin-pj-class" data-value="${esc(c.id)}" aria-pressed="${P.cfg.edit === c.id}">${esc(className(c))}</button>`).join('')}${K.paused() ? '' : `<button type="button" class="add" data-act="fin-pj-class-add" data-value="${esc(addTo)}" aria-label="${esc(T('fpj_class_add'))}">${esc(T('fpj_add_short'))}</button>`}</div>${open ? classPanel(open) : ''}`;
    }
    function classView() {
        const d = data();
        const head = K.backRow('fin-pf-back', T('back'), T('fpj_cfg'));
        if (!P.cfg && d) P.cfg = draftOf(d.config);
        if (!P.cfg) return head + K.waiting('proj', K.curMonth());
        const c = P.cfg; const off = K.paused() ? 'disabled' : '';
        const dists = c.dists.map((x) => {
            const custom = !BASES.includes(x.id);
            return `<section class="mi-card"><div class="fpj-distrow"><input type="text" data-ff="pjcDistName" data-i="${esc(x.id)}" maxlength="24" autocomplete="off" aria-label="${esc(T('fpj_dist_name'))}" placeholder="${esc(BASES.includes(x.id) ? T(`f_split_${x.id}`) : T('fpj_new_dist'))}" value="${esc(x.name)}" ${off}><label><input type="text" inputmode="numeric" maxlength="3" data-ff="pjcPct" data-i="${esc(x.id)}" aria-label="${esc(distName(x))} %" value="${esc(x.pct)}" ${off}><span>%</span></label></div>
                <p class="fpj-small" id="fpj-amt-${esc(x.id)}">${esc(distAmount(x))}</p>${custom ? select(`mi-fin-pj-base-${x.id}`, `pjcBase:${x.id}`, T('fpj_counts'), BASES.map((b) => [b, T(`f_split_${b}`)]), x.base) : ''}
                ${classChips(c.classes.filter((k) => k.dir === 'out' && k.dist === x.id), x.id)}${custom && !K.paused() ? `<button type="button" class="fc-link fpj-auto" data-act="fin-pj-dist-del" data-value="${esc(x.id)}">${esc(T('fpj_dist_del'))}</button>` : ''}</section>`;
        }).join('');
        const incomes = `<section class="mi-card"><h2>${esc(T('fpj_incomes'))}</h2>${classChips(c.classes.filter((k) => k.dir === 'in'), '')}</section>`;
        return `${head}<form class="fin-form" id="mi-fin-pj-cfg-form" novalidate><p class="mi-muted" style="margin:0">${esc(T('fpj_cfg_intro'))}</p>${fieldInput('mi-fin-pj-income', 'pjcIncome', T('fpj_income'), c.income, `inputmode="decimal" maxlength="20" ${off}`)}
            ${dists}${K.paused() || c.dists.length >= 8 ? '' : `<button type="button" class="fc-link" data-act="fin-pj-dist-add">${esc(T('fpj_dist_add'))}</button>`}${incomes}
            <p class="fpj-small" id="fpj-sum">${esc(T('fpj_sum', { n: sumPct() }))}</p>${err(c.error)}${K.paused() ? '' : `<button type="submit" class="mi-btn block" ${c.busy ? 'disabled' : ''}>${esc(T(c.busy ? 'f_saving' : 'f_save'))}</button><button type="button" class="fc-link" data-act="fin-pj-suggested">${esc(T('fpj_suggested'))}</button>`}</form>`;
    }
    const pfSub = () => { const d = data(); return !d ? '…' : !d.items.length ? T('fpj_pf_sub0') : d.items.length === 1 ? T('fpj_pf_sub1') : T('fpj_pf_subn', { n: d.items.length }); };

    // ---- lo que la pantalla necesita cargar ----
    function wants(list) {
        if (F.page !== 'main') return false;
        if (F.sec === 'ana' && F.ana === 'proj') { list.push(['proj', P.month, projUrl(P.month)]); return true; }
        if (F.sec === 'add' && !(F.form && F.form.id) && has(F.addTab)) {
            if (ITEM_KINDS.includes(F.addTab)) list.push(['items', 'all', '/fin/items']);
            else if (F.addTab === 'card') list.push(['cards', K.localDate(), `/fin/cards?today=${K.localDate()}`]);
            else list.push(['tandas', 'all', '/fin/tandas']);
            return true;
        }
        if (F.sec === 'prof' && (F.part === 'proj' || F.part === 'split')) { list.push(['proj', K.curMonth(), projUrl(K.curMonth())]); return true; }
        if (F.sec === 'prof' && !F.part) list.push(['proj', K.curMonth(), projUrl(K.curMonth()), true]);
        return false;
    }

    // ============ acciones ============
    const entryOf = (key) => { const d = data(F.sec === 'ana' ? P.month : K.curMonth()); return d && d.entries.find((e) => e.key === key); };
    const reload = () => { delete F.data.proj; K.invalidate(); };
    async function call(method, url, body, done) {
        try { const out = await H.api(method, url, body); if (done) done(out); return out; }
        catch (e) { if (!K.bad(e, true)) { P.error = H.errText(e); H.render(); } return null; }
    }
    function openForm(id) {
        const d = data(F.sec === 'ana' ? P.month : K.curMonth());
        const it = id && d ? d.items.find((x) => x.id === id) : null;
        const form = it ? formFrom(it, d) : blankForm(d);
        if (F.sec !== 'prof' || F.part !== 'proj') K.openPart('proj'); // si llega desde el mes, al guardar regresa ahí
        P.form = form; H.render(); window.scrollTo(0, 0);
    }
    function closeForm() { P.form = null; if (F.direct) K.leaveProfile(); else H.render(); window.scrollTo(0, 0); }
    async function click(act, el) {
        const v = el.dataset.value; const id = Number(el.dataset.id);
        P.error = '';
        switch (act) {
            case 'fin-pj-step': { const next = K.monthShift(P.month, Number(v)); if (next >= K.monthShift(K.curMonth(), -MONTHS_BACK) && next <= K.monthShift(K.curMonth(), MONTHS_AHEAD)) { Object.assign(P, { month: next, row: '', amtKey: '', opening: null }); H.render(); } break; }
            case 'fin-pj-view': P.view = v; H.render(); break;
            case 'fin-pj-row': P.row = P.row === v ? '' : v; P.amtKey = ''; H.render(); break;
            case 'fin-pj-acc': P.acc = v; H.render(); break;
            case 'fin-pj-done': {
                const e = entryOf(v); if (!e || P.busy) break;
                if (K.offline()) { P.error = T('f_d_offline'); H.render(); break; }
                P.busy = true; const account = e.dir === 'in' && P.acc === 'credit' ? 'debit' : P.acc;
                await call('POST', `/fin/proj/items/${e.id}/done`, { base: e.base, account, date: e.date <= K.localDate() ? e.date : K.localDate() }, () => { H.toast(T('fpj_done_t')); P.row = ''; reload(); H.render(); });
                P.busy = false; break;
            }
            case 'fin-pj-undone': { const e = entryOf(v); if (e) await call('DELETE', `/fin/proj/items/${e.id}/done?base=${e.base}`, undefined, () => { H.toast(T('fpj_undone_t')); reload(); H.render(); }); break; }
            case 'fin-pj-amount': { const e = entryOf(v); if (e) { P.amtKey = v; P.amt = e.changed ? K.shortText(e.amountCents) : ''; H.render(); } break; }
            case 'fin-pj-amount-cancel': P.amtKey = ''; H.render(); break;
            case 'fin-pj-skip': { const e = entryOf(v); if (e) await call('PUT', `/fin/proj/items/${e.id}/day`, { base: e.base, skip: !e.skipped }, () => { reload(); H.render(); }); break; }
            case 'fin-pj-edit': openForm(id); break;
            case 'fin-pj-new': openForm(0); break;
            case 'fin-pj-cancel': closeForm(); break;
            case 'fin-pj-chip': if (P.form) { const k = el.dataset.k; P.form[k] = v; if (k === 'dir') P.form.classId = ''; P.form.error = ''; H.render(); } break;
            case 'fin-pj-more': if (P.form) { P.form.more = true; H.render(); } break;
            case 'fin-pj-del-ask': if (P.form && P.form.id) { S.modal = { type: 'fin-pj-del', id: P.form.id, name: P.form.name }; H.render(); } break;
            case 'fin-pj-del-do': S.modal = null; await call('DELETE', `/fin/proj/items/${id}`, undefined, () => { H.toast(T('fpj_deleted')); reload(); closeForm(); }); break;
            case 'fin-pj-month': K.seeMonth(); break;
            case 'fin-pj-origin':
                if (v === 'tanda') { F.addTab = 'tanda'; K.goSec('add'); }
                else if (v === 'card') { K.goSec('ana'); F.ana = 'card'; F.cardId = id; F.cardCut = ''; F.cardUi = K.blankCardUi(); H.render(); }
                else K.openPart(v === 'owed' ? 'owed' : 'debt');
                break;
            case 'fin-pj-opening': { const d = data(P.month); P.opening = { value: d && d.openingSet ? K.shortText(d.openingCents) : '', error: '' }; H.render(); break; }
            case 'fin-pj-opening-cancel': P.opening = null; H.render(); break;
            case 'fin-pj-class': if (P.cfg) { P.cfg.edit = P.cfg.edit === v ? '' : v; H.render(); } break;
            case 'fin-pj-class-add': if (P.cfg && P.cfg.classes.length < 60) { const c = { id: `c${Date.now().toString(36).slice(-9)}`, key: '', name: '', dist: v, dir: v ? 'out' : 'in', cat: '' }; P.cfg.classes.push(c); P.cfg.edit = c.id; H.render(); const input = document.getElementById('mi-fin-pj-cname'); if (input) input.focus(); } break;
            case 'fin-pj-class-ok': if (P.cfg) { P.cfg.classes = P.cfg.classes.filter((c) => c.name.trim() || c.key); P.cfg.edit = ''; H.render(); } break;
            case 'fin-pj-class-del': if (P.cfg) { P.cfg.classes = P.cfg.classes.filter((c) => c.id !== v); P.cfg.edit = ''; H.render(); } break;
            case 'fin-pj-dist-add': if (P.cfg && P.cfg.dists.length < 8) { P.cfg.dists.push({ id: `d${Date.now().toString(36).slice(-9)}`, base: 'need', name: '', pct: '0' }); H.render(); } break;
            case 'fin-pj-dist-del': if (P.cfg) {
                const gone = P.cfg.dists.find((x) => x.id === v); if (!gone) break;
                const main = P.cfg.dists.find((x) => x.id === gone.base);
                main.pct = String((Number(main.pct) || 0) + (Number(gone.pct) || 0));
                P.cfg.classes.forEach((c) => { if (c.dist === v) c.dist = gone.base; });
                P.cfg.dists = P.cfg.dists.filter((x) => x.id !== v); H.render();
            } break;
            case 'fin-pj-suggested': if (P.cfg) {
                const keep = P.cfg; const d = data();
                if (!d) break;
                const names = { need: 50, want: 30, save: 10, invest: 10 };
                P.cfg = { ...draftOf({ dists: BASES.map((b) => ({ id: b, base: b, name: '', pct: names[b] })), classes: [], partner: keep.partner, incomeCents: null }), income: keep.income, classes: suggestedClasses() };
                H.render();
            } break;
            case 'fin-pj-card-new': F.cardForm = { id: 0, name: '', bank: '', last4: '', cutDay: '', payDay: '', error: '', busy: false }; H.render(); break;
            case 'fin-pj-card-buy': F.form = K.blankForm('expense'); Object.assign(F.form, { account: 'credit', card: id }); F.addTab = 'expense'; F.cardForm = null; H.render(); window.scrollTo(0, 0); break;
            case 'fin-pj-card-open': K.goSec('ana'); F.ana = 'card'; F.cardId = id; F.cardCut = ''; F.cardUi = K.blankCardUi(); H.render(); break;
            case 'fin-pj-t-new': P.tanda = blankTanda(); H.render(); break;
            case 'fin-pj-t-cancel': P.tanda = null; H.render(); break;
            case 'fin-pj-t-chip': if (P.tanda) { P.tanda.freq = v; H.render(); } break;
            case 'fin-pj-t-put': case 'fin-pj-t-get': {
                const d = K.dget('tandas', 'all'); const t = d && d.tandas.find((x) => x.id === id);
                if (t) { P.tev = { id, kind: act === 'fin-pj-t-get' ? 'get' : 'put', turn: t.next ? t.next.turn : t.myTurn, account: 'cash', date: K.localDate(), error: '', busy: false }; H.render(); }
                break;
            }
            case 'fin-pj-t-acc': if (P.tev) { P.tev.account = v; H.render(); } break;
            case 'fin-pj-t-ev-cancel': P.tev = null; H.render(); break;
            case 'fin-pj-t-del-ask': { const d = K.dget('tandas', 'all'); const t = d && d.tandas.find((x) => x.id === id); if (t) { S.modal = { type: 'fin-pj-tdel', id, name: t.name }; H.render(); } break; }
            case 'fin-pj-t-del-do': S.modal = null; await call('DELETE', `/fin/tandas/${id}`, undefined, () => { H.toast(T('fpj_ta_deleted')); delete F.data.tandas; reload(); H.render(); }); break;
            default: break;
        }
    }
    const SUGGESTED = [['rent', 'need', 'home'], ['utilities', 'need', 'home'], ['phone', 'need', 'home'], ['food', 'need', 'food'], ['transport', 'need', 'transport'], ['health', 'need', 'health'], ['school', 'need', 'education'], ['insurance', 'need', 'other_exp'], ['eatout', 'want', 'eating_out'], ['fun', 'want', 'fun'], ['clothes', 'want', 'clothes'], ['subs', 'want', 'fun'], ['rainy', 'save', ''], ['goals', 'save', ''], ['debts', 'invest', 'other_exp'], ['invest', 'invest', '']];
    const IDS = { rent: 's_rent', utilities: 's_util', phone: 's_phone', food: 's_food', transport: 's_trans', health: 's_health', school: 's_school', insurance: 's_insur', eatout: 's_eatout', fun: 's_fun', clothes: 's_clothes', subs: 's_subs', rainy: 's_rainy', goals: 's_goals', debts: 's_debts', invest: 's_invest' };
    function suggestedClasses() {
        return SUGGESTED.map(([key, dist, cat]) => ({ id: IDS[key], key, name: '', dist, dir: 'out', cat }))
            .concat([['s_salary', 'salary', 'salary'], ['s_extra', 'extra', 'extra'], ['s_rentin', 'rentin', 'other_inc'], ['s_otherin', 'otherin', 'other_inc']].map(([id, key, cat]) => ({ id, key, name: '', dist: '', dir: 'in', cat })));
    }

    // ---- guardar ----
    const putConfig = (cfg) => H.api('PUT', '/fin/proj/config', cfg);
    const configBody = (cfg, extra) => ({ dists: cfg.dists, classes: cfg.classes, partner: cfg.partner || '', income: cfg.incomeCents ? K.shortText(cfg.incomeCents) : '', ...extra });
    async function submitItem() {
        const f = P.form; if (!f || f.busy || !f.cfg) return;
        const d = { config: f.cfg };
        const no = (key) => { f.error = T(key); H.render(); };
        if (K.offline()) return no('f_d_offline');
        if (!f.name.trim()) return no('e_PJ_NAME');
        if (K.looksLikeCard(f.name) || K.looksLikeCard(f.newName) || K.looksLikeCard(f.partner)) return no('e_CARD_NUMBER');
        if (K.parseAmount(f.amount) === null) return no('e_AMOUNT');
        if (f.classId === '+' && !f.newName.trim()) return no('e_PJ_CLASS_NAME');
        f.error = ''; f.busy = true; H.render();
        try {
            let classId = f.classId;
            const partner = f.who === 'me' ? d.config.partner || '' : f.partner.trim();
            if (classId === '+' || partner !== (d.config.partner || '')) {
                let classes = d.config.classes;
                if (classId === '+') { classId = `c${Date.now().toString(36).slice(-9)}`; classes = classes.concat([{ id: classId, name: f.newName.trim(), dist: f.dir === 'out' ? f.newDist : '', dir: f.dir, cat: '' }]); }
                await putConfig(configBody(d.config, { classes, partner }));
            }
            const body = { dir: f.dir, name: f.name.trim(), amount: K.normAmount(f.amount), type: f.type, freq: f.freq, day: f.day, day2: f.day2, weekday: f.weekday, nth: f.nth, month: f.month, days: f.days, months: f.months, date: f.date, start: f.start, end: f.end, adjust: f.adjust, who: f.who, pct: f.pct, classId };
            await H.api(f.id ? 'PUT' : 'POST', f.id ? `/fin/proj/items/${f.id}` : '/fin/proj/items', body);
            H.toast(T('fpj_saved')); reload(); closeForm();
        } catch (e) { if (K.bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function submitConfig() {
        const c = P.cfg; if (!c || c.busy) return;
        const no = (key) => { c.error = T(key); H.render(); };
        if (K.offline()) return no('f_d_offline');
        if (sumPct() !== 100) return no('e_PJ_PCT');
        if (c.income.trim() && K.parseAmount(c.income) === null) return no('e_AMOUNT');
        const classes = c.classes.filter((k) => k.name.trim() || k.key);
        c.error = ''; c.busy = true; H.render();
        try {
            await putConfig({ dists: c.dists.map((x) => ({ id: x.id, base: x.base, name: x.name.trim(), pct: Number(x.pct) || 0 })), classes, partner: c.partner, income: c.income.trim() ? K.normAmount(c.income) : '' });
            P.cfg = null; H.toast(T('fpj_cfg_saved')); reload(); delete F.data.now; delete F.data.sum; K.leavePart(); H.render(); window.scrollTo(0, 0);
        } catch (e) { if (K.bad(e, true)) return; c.busy = false; c.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function submitAmount() {
        const e = entryOf(P.amtKey); if (!e) return;
        if (P.amt.trim() && K.parseAmount(P.amt) === null) { P.error = T('e_AMOUNT'); H.render(); return; }
        await call('PUT', `/fin/proj/items/${e.id}/day`, { base: e.base, amount: P.amt.trim() ? K.normAmount(P.amt) : '' }, () => { P.amtKey = ''; reload(); H.render(); });
    }
    async function submitOpening() {
        const o = P.opening; if (!o) return;
        try { await H.api('PUT', '/fin/proj/opening', { month: P.month, amount: o.value.trim() }); P.opening = null; reload(); H.render(); }
        catch (e) { if (K.bad(e, true)) return; o.error = H.errText(e); H.render(); }
    }
    async function submitTanda() {
        const f = P.tanda; if (!f || f.busy) return;
        const no = (key) => { f.error = T(key); H.render(); };
        if (K.offline()) return no('f_d_offline');
        if (!f.name.trim()) return no('e_PJ_NAME');
        if (K.looksLikeCard(f.name)) return no('e_CARD_NUMBER');
        if (K.parseAmount(f.amount) === null) return no('e_AMOUNT');
        const turns = Number(f.turns); const mine = Number(f.myTurn);
        if (!(turns >= 2 && turns <= 60 && mine >= 1 && mine <= turns)) return no('e_PJ_TURNS');
        f.error = ''; f.busy = true; H.render();
        try {
            await H.api('POST', '/fin/tandas', { name: f.name.trim(), amount: K.normAmount(f.amount), freq: f.freq, turns: f.turns, myTurn: f.myTurn, start: f.start });
            P.tanda = null; H.toast(T('fpj_ta_saved')); delete F.data.tandas; reload(); H.render();
        } catch (e) { if (K.bad(e, true)) return; f.busy = false; f.error = H.errText(e); H.render(); }
        return undefined;
    }
    async function submitTandaEvent() {
        const ev = P.tev; if (!ev || ev.busy) return;
        ev.error = ''; ev.busy = true; H.render();
        try {
            await H.api('POST', `/fin/tandas/${ev.id}/events`, { kind: ev.kind, turn: ev.turn, account: ev.account, date: ev.date });
            P.tev = null; H.toast(T('fpj_ta_saved_ev')); delete F.data.tandas; reload(); H.render();
        } catch (e) { if (K.bad(e, true)) return; ev.busy = false; ev.error = H.errText(e); H.render(); }
    }
    function submit(form) {
        if (form.id === 'mi-fin-pj-form') submitItem();
        else if (form.id === 'mi-fin-pj-cfg-form') submitConfig();
        else if (form.id === 'mi-fin-pj-amt-form') submitAmount();
        else if (form.id === 'mi-fin-pj-open-form') submitOpening();
        else if (form.id === 'mi-fin-pj-tanda-form') submitTanda();
        else if (form.id === 'mi-fin-pj-tev-form') submitTandaEvent();
    }
    // Lo que se escribe se guarda sin repintar (no se pierde el cursor); los desplegables que cambian lo que se ve, sí repintan
    function field(ff, el) {
        const v = el.value;
        const digits = (n) => { el.value = el.value.replace(/\D+/g, '').slice(0, n); return el.value; };
        const f = P.form; const c = P.cfg;
        if (f) {
            const plain = { pjName: 'name', pjAmount: 'amount', pjNewName: 'newName', pjNewDist: 'newDist', pjDays: 'days', pjDate: 'date', pjStart: 'start', pjEnd: 'end', pjPartner: 'partner', pjAdjust: 'adjust' };
            if (plain[ff]) { f[plain[ff]] = v; return true; }
            if (ff === 'pjDay') { f.day = digits(2); return true; }
            if (ff === 'pjDay2') { f.day2 = digits(2); return true; }
            if (ff === 'pjPct') { f.pct = digits(3); return true; }
            if (ff === 'pjMonths') { f.months[Number(el.dataset.i)] = digits(2); return true; }
            if (ff === 'pjWeekday') { f.weekday = v; return true; }
            if (ff === 'pjNth') { f.nth = v; return true; }
            if (ff === 'pjMonth') { f.month = v; return true; }
            if (ff === 'pjClass') { if (f.classId !== v) { f.classId = v; H.render(); } return true; }
            if (ff === 'pjFreq') { if (f.freq !== v) { f.freq = v; H.render(); } return true; }
        }
        if (c) {
            const total = () => { const s = document.getElementById('fpj-sum'); if (s) s.textContent = T('fpj_sum', { n: sumPct() }); c.dists.forEach((x) => { const a = document.getElementById(`fpj-amt-${x.id}`); if (a) a.textContent = distAmount(x); }); };
            if (ff === 'pjcIncome') { c.income = v; total(); return true; }
            if (ff === 'pjcPct') { const x = c.dists.find((d) => d.id === el.dataset.i); if (x) x.pct = digits(3); total(); return true; }
            if (ff === 'pjcDistName') { const x = c.dists.find((d) => d.id === el.dataset.i); if (x) x.name = v; return true; }
            if (ff.startsWith('pjcBase:')) { const x = c.dists.find((d) => d.id === ff.slice(8)); if (x) x.base = v; return true; }
            const k = c.classes.find((x) => x.id === c.edit);
            if (k && ff === 'pjcName') { k.name = v; return true; }
            if (k && ff === 'pjcDist') { if (k.dist !== v) { k.dist = v; H.render(); } return true; }
            if (k && ff === 'pjcCat') { k.cat = v; return true; }
        }
        if (ff === 'pjAmtDay') { P.amt = v; return true; }
        if (ff === 'pjOpening' && P.opening) { P.opening.value = v; return true; }
        const t = P.tanda;
        if (t) {
            if (ff === 'pjTName') { t.name = v; return true; }
            if (ff === 'pjTAmount') { t.amount = v; return true; }
            if (ff === 'pjTTurns') { t.turns = digits(2); return true; }
            if (ff === 'pjTMine') { t.myTurn = digits(2); return true; }
            if (ff === 'pjTStart') { t.start = v; return true; }
        }
        if (ff === 'pjTevDate' && P.tev) { P.tev.date = v; return true; }
        return true;
    }
    function modal(m) {
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const ask = (title, body, act) => shell(`<h2>${esc(title)}</h2><p class="mi-muted" style="margin:0">${esc(body)}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="${act}" data-id="${esc(m.id)}">${esc(T('f_del_yes'))}</button></div>`);
        if (m.type === 'fin-pj-del') return ask(T('fpj_del_ask', { n: m.name }), T('fpj_del_body'), 'fin-pj-del-do');
        if (m.type === 'fin-pj-tdel') return ask(T('fpj_ta_del_ask', { n: m.name }), T('fpj_ta_del_body'), 'fin-pj-t-del-do');
        return '';
    }
    // al cambiar de pestaña en «Anotar», lo abierto de la anterior se deja
    const tabChanged = () => { P.tev = null; F.cardForm = null; };
    const saved = (kind) => { delete P.drafts[kind]; };

    return { has, tabs, addView, monthView, partidasView, classView, pfSub, wants, click, submit, field, modal, leave, reset, tabChanged, saved };
};
})();
