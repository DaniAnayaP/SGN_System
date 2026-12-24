// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CALENDARIO, pieza 3a (Daniel, 2026-12-18), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiCal, y mi-app.js lo arma con lo que necesita
// (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endCalendarRoutes.js (/api/public/mi/calendar/*).
//   · Un mosaico «Calendario» en Servicios, SOLO si el servidor dice calendar.visible en /me (su prueba, su contrato o abierto para todas). Apagado: ni se pinta (sin parpadeo).
//   · Ya DENTRO del servicio la barra de abajo cambia (como en Notas): Umbral · Calendario · Lista · Capas (la pestaña «Lista» se queda con ese nombre aunque los nombres de los servicios volvieron a los de siempre, Daniel 2026-12-20; la pestaña «Mes» pasó a llamarse «Calendario» porque dentro de ella se elige la vista).
//   · Calendario (data-screen="month"; Daniel, 2026-12-20, maqueta «Calendario en cuatro vistas»): un selector de vista Año · Mes · Semana · Día (se acuerda la última en este aparato; la primera vez abre en Mes). Mes: la cuadrícula con puntitos de color por día; al tocar un día salen debajo «Tus eventos» y «Actividad · lo que pasó» (lo que hizo y vio ese día, SIN montos, con un botón «Ver todo en Actividad»)
//     y un botón «Abrir el día». Año: los doce meses con los días que tienen algo (tocar un mes abre Mes). Semana: siete columnas con las horas (8:00 a 23:00; si hay algo más temprano o más tarde la cuadrícula se alarga) y, arriba, una franja «todo el día» con lo que no tiene hora o dura varios días.
//     Día: un solo día con sus horas y la semana de arriba para saltar; ahí mismo «Comparar días» pone de 2 a 5 días (aunque no sean vecinos) lado a lado con las mismas horas. Todo sale de los mismos datos del servidor (/calendar/feed, máximo 100 días por pedido): no se inventa nada.
//   · Lista (data-screen="agenda"): lo que viene (o lo que pasó), día por día.
//   · Capas: lo que se junta en el calendario. Hoy: «Mis eventos» (los que escribe la persona aquí), «Notas» (notas, planes, eventos y pasos con fecha; solo si tiene el servicio Notas) y «Actividad» (2026-12-21: lo que ya pasó, en los siete tipos de la pestaña Actividad, con aros de color junto a los puntos y sus propios filtros: mi-actfilter.js). Nunca se muestran montos.
//   · Sin internet se puede LEER lo último visto y ESCRIBIR eventos propios (crear, editar, borrar): queda en este aparato y se manda solo al volver la señal.
//   · Solo la persona ve su calendario. Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        c_detail_open: 'Ver el detalle', c_d_close: 'Cerrar', c_d_when: 'Cuándo', c_d_range: 'Del {a} al {b}', c_d_time: 'Hora exacta', c_d_place: 'Lugar', c_d_remind: 'Aviso', c_d_status: 'Estado', c_d_what: 'Qué pasó', c_d_body: 'Notas del evento', c_d_story: 'Su historia', c_d_steps: 'Pasos', c_d_steps_n: '{d} de {n} hechos', c_d_steps_more: 'y {n} pasos más, en Notas', c_d_loading: 'Buscando su historia…', c_d_off: 'Sin internet: su historia se ve cuando vuelva la señal.', c_d_err: 'No pudimos traer su historia. Lo de arriba sí está completo.', c_d_same: 'Ese mismo día', c_d_same_more: 'Ver todo ese día', c_d_done: 'Hecho', c_d_todo: 'Pendiente', c_d_actnote: 'Esto ya pasó. Aquí nunca se muestran montos.', c_d_step_due: 'para el {d}', c_d_nosteps: 'Sin pasos',
        c_go_finance: 'Abrir Finanzas', c_go_fin: 'Abrir Finanzas', c_go_invoices: 'Abrir Facturas', c_go_inv: 'Abrir Facturas', c_go_loans: 'Abrir Préstamos', c_go_advances: 'Abrir Préstamos', c_go_adv: 'Abrir Préstamos', c_go_loan: 'Abrir Préstamos', c_go_opp: 'Abrir Inversiones', c_go_notes: 'Abrir Notas', c_go_tips: 'Abrir Consejos', c_go_conn: 'Abrir Conecta', c_go_space: 'Abrir Equipo', c_go_learn: 'Abrir Capacitación', c_go_default: 'Ir a esa pantalla',
        c_vd_year: 'Año: de un vistazo, en qué días tienes cosas. Toca un mes o un día.', c_vd_month: 'Mes: todos los días y, abajo, lo del día que elijas.', c_vd_week: 'Semana: las horas de lunes a domingo, una columna por día.', c_vd_day: 'Día: las horas de un solo día, con su semana arriba.', c_vd_cmp: 'Comparar: de 2 a 5 días lado a lado.', c_vd_agenda: 'Lista: lo que viene y lo que ya pasó, en orden, para recorrerlo de corrido.',
        c_year_sum: '{n} cosas en {d} días', c_year_sum1: '1 cosa en 1 día', c_year_legend_aria: 'Qué tan lleno está cada día', c_year_legend: 'Cosas por día', c_year_note: 'El Año cuenta por capas, tipos y servicios. El texto, el estado y los filtros rápidos se aplican en Mes, Semana y Día.', c_year_trunc: 'Hay tantas cosas este año que el conteo puede quedar corto.', c_mark_aria: '{t}, a las {h}', c_marks_hint: 'Cada aro es algo que ya pasó, en su hora. Tócalo para ver el detalle.',
        c_title: 'Calendario', c_tile_sub: 'Tus fechas y lo que pasó', c_navUmbral: 'Umbral', c_navUmbralAria: 'Volver a Umbral, el menú inicial', c_navMonth: 'Calendario', c_navAgenda: 'Lista', c_navLayers: 'Capas',
        c_today: 'Hoy', c_tomorrow: 'Mañana', c_yesterday: 'Ayer', c_prev: 'Mes anterior', c_next: 'Mes siguiente', c_month_aria: 'Cambiar de periodo', c_grid_aria: 'Días del mes', c_loading: 'Cargando…',
        c_views_aria: 'Cómo ver el calendario', c_v_year: 'Año', c_v_month: 'Mes', c_v_week: 'Semana', c_v_day: 'Día', c_prev_year: 'Año anterior', c_next_year: 'Año siguiente', c_prev_week: 'Semana anterior', c_next_week: 'Semana siguiente', c_prev_day: 'Día anterior', c_next_day: 'Día siguiente',
        c_year_aria: 'Los doce meses del año', c_year_days: '{n} días con algo', c_year_days1: '1 día con algo', c_year_none: 'sin nada', c_open_day: 'Abrir el día', c_week_aria: 'Los siete días de la semana', c_allday_lbl: 'todo el día', c_more_n: '+{n}', c_hours_aria: 'Horas del día',
        c_cmp_btn: 'Comparar días', c_cmp_title: 'Comparando {n} días', c_cmp_exit: 'Salir', c_cmp_add: '＋ Día', c_cmp_add_aria: 'Agregar un día para comparar', c_cmp_max: 'Máximo 5', c_cmp_rm: 'Quitar {day}', c_cmp_aria: 'Los días que estás comparando', c_cmp_hint: 'Elige de 2 a 5 días. Quita uno con su ✕ o agrega otro con «＋ Día», aunque sea de otra semana.',
        c_cnt: '{n} cosas', c_cnt1: '1 cosa', c_cnt0: 'nada', c_more_dots: 'y {n} más',
        // Nuevo evento (2026-12-21): la hoja chiquita, la lista completa («Más detalles») y los atajos de Mes, Día y Semana
        c_q_ph: '¿Qué vas a hacer?', c_q_when: '¿Cuándo?', c_q_time: '¿A qué hora?', c_q_dur: '¿Cuánto dura?', c_q_otherday: 'Otro día', c_q_othertime: 'Otra hora', c_q_allday: 'Todo el día', c_q_more: 'Más detalles', c_q_x: 'Cerrar sin guardar',
        c_dur_30: '30 min', c_dur_60: '1 h', c_dur_120: '2 h', c_dur_aria: 'Duración: {d}', c_r_start: 'Empieza', c_r_end: 'Termina', c_r_endday: 'Hasta el día', c_r_sameday: 'Mismo día', c_r_notime: 'Sin hora', c_r_add: 'Agregar', c_r_notes: 'Notas', c_r_notes_ph: 'Agregar notas', c_r_clear: 'Quitar: {f}',
        c_addday: 'Agregar a este día', c_slot_hint: 'Toca una hora vacía para agregar un evento.',
        c_day_empty: 'No hay nada este día.', c_new: 'Nuevo evento', c_sec_events: 'Tus eventos', c_sec_notes: 'De tus Notas', c_sec_done: 'Lo que terminaste', c_sec_act: 'Actividad · lo que pasó', c_act_nomoney: 'sin montos', c_act_all: 'Ver todo en Actividad', c_act_chip: 'Actividad · {n}', c_act_chip0: 'Actividad', c_act_types_aria: 'Tipos de actividad que se muestran', c_act_more: 'Más filtros…', c_layers_next: 'Lo que viene', c_layers_past: 'Lo que ya pasó', c_new_tag: 'NUEVO',
        c_all_day: 'Todo el día', c_multi: 'Del {a} al {b}', c_step_of: 'Paso de «{p}»', c_k_plan: 'Plan', c_k_event: 'Evento', c_k_note: 'Nota', c_k_list: 'Lista', c_k_step: 'Paso', c_k_done: 'Terminada', c_k_stepdone: 'Paso hecho', c_open_notes: 'Abrir Notas', c_edit: 'Editar este evento',
        c_agenda_title: 'Lista', c_next_h: 'Lo que viene', c_past_h: 'Lo que pasó', c_agenda_empty: 'No tienes nada en los próximos días. Toca «Nuevo evento» para agregar uno.', c_past_empty: 'No hay nada que mostrar en estos días.', c_more_days: 'Ver más días', c_more_past: 'Ver más atrás',
        c_agenda_aria: 'Qué ver en la lista', c_agenda_range: 'Del {a} al {b}', c_truncated: 'Hay muchísimas cosas en estas fechas y no caben todas: ve un tramo más corto.',
        c_layers_title: 'Capas', c_layers_sub: 'Elige qué se junta en tu calendario. Todo es solo tuyo y nunca se muestran montos.', c_layer_events: 'Mis eventos', c_layer_events_d: 'Lo que escribes aquí en el Calendario.', c_layer_notes: 'Notas', c_layer_notes_d: 'Tus notas, planes, eventos y pasos con fecha, y lo que ya terminaste.',
        c_layer_locked: 'Para ver esta capa necesitas el servicio {svc}. Lo pruebas o lo contratas en Servicios.', c_svc_notes: 'Notas', c_svc_finance: 'Finanzas', c_svc_invoices: 'Facturas', c_svc_loans: 'Préstamos',
        c_sec_services: 'De tus servicios', c_late: 'Vencida',
        c_fl_aria: 'Filtrar lo que ves en el calendario', c_fl_all: 'Todo', c_fl_remind: 'Con aviso', c_fl_link: 'Con enlace', c_fl_empty: 'No hay nada con este filtro. Toca «Todo» para ver todo otra vez.',
        c_layer_finance: 'Finanzas', c_layer_finance_d: 'La fecha límite de tus deudas y préstamos que siguen abiertos.', c_layer_invoices: 'Facturas', c_layer_invoices_d: 'El último día para pedir la factura de tus compras.',
        c_layer_loans: 'Préstamos', c_layer_loans_d: 'Las cuotas que te faltan de tu préstamo con un aliado.', c_layer_advances: 'Adelantos', c_layer_advances_d: 'El día de pago en que se descuenta tu adelanto de quincena.',
        c_layer_activity: 'Actividad', c_layer_activity_d: 'Lo que hiciste y lo que viste, día por día. Nunca se muestran montos.',
        c_k_debt: 'Deuda · vence', c_k_loan_in: 'Te prestaron · vence', c_k_loan_out: 'Te deben · vence', c_k_invoice: 'Facturas · último día', c_k_loan_due: 'Préstamo con aliado', c_k_advance: 'Adelanto de quincena',
        c_t_invoice1: 'Pedir la factura de 1 compra', c_t_invoice: 'Pedir la factura de {n} compras', c_t_loan_due: 'Cuota {n} de {of}', c_t_advance: 'Día de pago: se descuenta tu adelanto', c_t_advance_done: 'Se descontó tu adelanto',
        c_cat_fin: 'Finanzas', c_cat_inv: 'Facturas', c_cat_adv: 'Adelantos', c_cat_loan: 'Préstamos', c_cat_opp: 'Inversiones', c_cat_space: 'Espacios', c_cat_learn: 'Aprender', c_cat_biz: 'Negocios', c_layer_on: 'Se muestra', c_layer_off: 'Oculta',
        c_f_imp: '¿Qué tan importante es?', c_imp_auto: 'Automática', c_imp_urgent: 'Urgente', c_imp_important: 'Importante', c_imp_low: 'No importante', c_imp_hint_auto: 'Umbral decide. Hoy sería: {level}.', c_imp_s_urgent: 'Va primero y se ve arriba.', c_imp_s_important: 'Va después de lo urgente.', c_imp_s_low: 'Va al final, sin prisa.', c_d_imp: 'Importancia', c_urg1: '1 urgente', c_urg: '{n} urgentes',
        c_f_remind: 'Avisarme antes', c_remind_none: 'No avisar', c_remind_0: 'A la hora del evento', c_remind_10: '10 minutos antes', c_remind_60: '1 hora antes', c_remind_1440: '1 día antes', c_remind_allday: 'Como el evento no tiene hora, se cuenta desde las 9:00 de ese día.', c_rs_0: 'a la hora', c_rs_10: '10 min antes', c_rs_60: '1 h antes', c_rs_1440: '1 día antes', c_bell: 'Calendario', ac_n_calendar: 'Calendario', ac_n_calendar_h: 'Tus avisos «Avisarme antes»', n_cal_0: 'Tu evento «{title}» empieza ahora.', n_cal_today: 'Tu evento «{title}» es hoy.', n_cal_10: 'Tu evento «{title}» empieza en 10 minutos.', n_cal_60: 'Tu evento «{title}» empieza en 1 hora.', n_cal_1440: 'Tu evento «{title}» es mañana.', c_ev_new: 'Nuevo evento', c_ev_edit: 'Editar evento', c_f_title: 'Título', c_f_day: 'Día', c_f_endday: 'Hasta el día (opcional)', c_f_start: 'Hora de inicio', c_f_end: 'Hora de fin', c_f_place: 'Lugar', c_f_color: 'Color',
        c_save: 'Guardar', c_cancel: 'Cancelar', c_delete: 'Borrar evento', c_del_ask: '¿Borrar este evento? No se puede deshacer.', c_del_yes: 'Sí, borrar', c_saved: 'Evento guardado.', c_saved_off: 'Sin conexión: el evento quedó en este aparato y se enviará solo.', c_deleted: 'Evento borrado.',
        c_discard_ask: '¿Descartar lo que escribiste?', c_discard_yes: 'Sí, descartar', c_keep: 'Seguir escribiendo', c_saving: 'Guardando…',
        c_col_violet: 'Violeta', c_col_blue: 'Azul', c_col_green: 'Verde', c_col_gold: 'Dorado', c_col_red: 'Rojo', c_col_teal: 'Verde azulado', c_col_pink: 'Rosa', c_col_gray: 'Gris',
        c_offline: 'Sin conexión: ves lo último guardado en este aparato. Los eventos que escribas se enviarán solos al volver la señal.', c_pending: 'Por enviar ({n})', c_pending_hint: 'Están guardados en este aparato y se mandan solos al volver la conexión.', c_pending_discard: 'Descartar pendientes', c_pending_ask: '¿Descartar los cambios que no se han enviado? No se podrán recuperar.',
        c_failed: 'No se pudieron enviar ({n})', c_failed_hint: 'El servidor no los aceptó. Puedes descartarlos.', c_failed_discard: 'Descartar', c_pending_tag: 'Por enviar', c_load_err: 'No se pudo cargar. Revisa tu conexión.', c_retry: 'Reintentar',
        c_logout_title: 'Eventos sin enviar: {n}', c_logout_body: 'Si cierras sesión se pierden: al salir, lo que esté guardado sin enviar en este aparato se borra. Puedes cancelar, esperar a tener internet para que se envíen y salir después.', c_logout_cancel: 'Cancelar, seguir aquí', c_logout_yes: 'Cerrar sesión y perderlos',
        c_data_title: 'Mis datos de Calendario', c_data_hint: 'Tus eventos son solo tuyos: nadie de SGN ni de ningún negocio los lee. Lo que aparece de Notas vive en Notas, no aquí. Aquí puedes descargar o borrar tus eventos.', c_data_yo: 'Tienes eventos guardados ({n}), aunque Calendario no está disponible por ahora.', c_dl: 'Descargar mis eventos', c_dl_done: 'Descarga lista.',
        c_del_data: 'Borrar mis eventos de Calendario', c_del_data_ask: 'Se borrarán TODOS tus eventos del Calendario. Tus notas no se tocan. No se puede deshacer. Escribe tu PIN para confirmar.', c_del_data_btn: 'Borrar todo', c_del_data_done: 'Listo: se borraron tus eventos de Calendario.',
        c_e_TITLE: 'Escribe un título de hasta 120 letras.', c_e_DAY: 'Elige el día del evento.', c_e_END_DAY: 'El día final no es válido.', c_e_TIME: 'Esa hora no es válida.', c_e_END_TIME: 'Esa hora no es válida.', c_e_PLACE: 'El lugar puede tener hasta 120 letras.', c_e_BODY: 'El texto puede tener hasta mil letras.', c_e_COLOR: 'Elige un color de la lista.',
        c_e_DAYS: 'El día final no puede ser antes que el día de inicio.', c_e_TIME_NEEDS_START: 'Para poner la hora de fin, pon primero la de inicio.', c_e_TIMES: 'La hora de fin debe ser después de la de inicio.', c_e_RANGE: 'No se pudo leer ese rango de fechas.', c_e_NOT_FOUND: 'Ese evento ya no existe.', c_e_CALENDAR_OFF: 'Calendario no está disponible por ahora.', c_e_PIN: 'El PIN debe ser de 4 a 6 números.', c_e_UID: 'No se pudo guardar. Intenta otra vez.', c_e_NOTHING: 'No hay cambios que guardar.',
    },
    en: {
        c_detail_open: 'See the details', c_d_close: 'Close', c_d_when: 'When', c_d_range: 'From {a} to {b}', c_d_time: 'Exact time', c_d_place: 'Place', c_d_remind: 'Reminder', c_d_status: 'Status', c_d_what: 'What happened', c_d_body: 'Event notes', c_d_story: 'Its story', c_d_steps: 'Steps', c_d_steps_n: '{d} of {n} done', c_d_steps_more: 'and {n} more steps, in Notes', c_d_loading: 'Looking for its story…', c_d_off: 'No internet: its story shows when the signal is back.', c_d_err: 'We could not bring its story. Everything above is complete.', c_d_same: 'The same day', c_d_same_more: 'See that whole day', c_d_done: 'Done', c_d_todo: 'Pending', c_d_actnote: 'This already happened. Amounts are never shown here.', c_d_step_due: 'for {d}', c_d_nosteps: 'No steps',
        c_go_finance: 'Open Finance', c_go_fin: 'Open Finance', c_go_invoices: 'Open Invoices', c_go_inv: 'Open Invoices', c_go_loans: 'Open Loans', c_go_advances: 'Open Loans', c_go_adv: 'Open Loans', c_go_loan: 'Open Loans', c_go_opp: 'Open Investments', c_go_notes: 'Open Notes', c_go_tips: 'Open Tips', c_go_conn: 'Open Connect', c_go_space: 'Open Team', c_go_learn: 'Open Training', c_go_default: 'Go to that screen',
        c_vd_year: 'Year: at a glance, which days have things. Tap a month or a day.', c_vd_month: 'Month: every day and, below, what is on the day you pick.', c_vd_week: 'Week: the hours from Monday to Sunday, one column per day.', c_vd_day: 'Day: the hours of a single day, with its week on top.', c_vd_cmp: 'Compare: 2 to 5 days side by side.', c_vd_agenda: 'List: what is coming and what already happened, in order, to read it straight through.',
        c_year_sum: '{n} things on {d} days', c_year_sum1: '1 thing on 1 day', c_year_legend_aria: 'How full each day is', c_year_legend: 'Things per day', c_year_note: 'Year counts by layers, types and services. Text, status and quick filters apply in Month, Week and Day.', c_year_trunc: 'There are so many things this year that the count may fall short.', c_mark_aria: '{t}, at {h}', c_marks_hint: 'Each ring is something that already happened, at its hour. Tap it to see the details.',
        c_title: 'Calendar', c_tile_sub: 'Your dates and what happened', c_navUmbral: 'Umbral', c_navUmbralAria: 'Back to Umbral, the main menu', c_navMonth: 'Calendar', c_navAgenda: 'List', c_navLayers: 'Layers',
        c_today: 'Today', c_tomorrow: 'Tomorrow', c_yesterday: 'Yesterday', c_prev: 'Previous month', c_next: 'Next month', c_month_aria: 'Change period', c_grid_aria: 'Days of the month', c_loading: 'Loading…',
        c_views_aria: 'How to see the calendar', c_v_year: 'Year', c_v_month: 'Month', c_v_week: 'Week', c_v_day: 'Day', c_prev_year: 'Previous year', c_next_year: 'Next year', c_prev_week: 'Previous week', c_next_week: 'Next week', c_prev_day: 'Previous day', c_next_day: 'Next day',
        c_year_aria: 'The twelve months of the year', c_year_days: '{n} days with something', c_year_days1: '1 day with something', c_year_none: 'nothing', c_open_day: 'Open the day', c_week_aria: 'The seven days of the week', c_allday_lbl: 'all day', c_more_n: '+{n}', c_hours_aria: 'Hours of the day',
        c_cmp_btn: 'Compare days', c_cmp_title: 'Comparing {n} days', c_cmp_exit: 'Exit', c_cmp_add: '＋ Day', c_cmp_add_aria: 'Add a day to compare', c_cmp_max: 'Maximum 5', c_cmp_rm: 'Remove {day}', c_cmp_aria: 'The days you are comparing', c_cmp_hint: 'Pick 2 to 5 days. Remove one with its ✕ or add another with “＋ Day”, even from another week.',
        c_cnt: '{n} things', c_cnt1: '1 thing', c_cnt0: 'nothing', c_more_dots: 'and {n} more',
        c_q_ph: 'What are you going to do?', c_q_when: 'When?', c_q_time: 'What time?', c_q_dur: 'How long?', c_q_otherday: 'Another day', c_q_othertime: 'Another time', c_q_allday: 'All day', c_q_more: 'More details', c_q_x: 'Close without saving',
        c_dur_30: '30 min', c_dur_60: '1 h', c_dur_120: '2 h', c_dur_aria: 'Length: {d}', c_r_start: 'Starts', c_r_end: 'Ends', c_r_endday: 'Until day', c_r_sameday: 'Same day', c_r_notime: 'No time', c_r_add: 'Add', c_r_notes: 'Notes', c_r_notes_ph: 'Add notes', c_r_clear: 'Remove: {f}',
        c_addday: 'Add to this day', c_slot_hint: 'Tap an empty hour to add an event.',
        c_day_empty: 'There is nothing on this day.', c_new: 'New event', c_sec_events: 'Your events', c_sec_notes: 'From your Notes', c_sec_done: 'What you finished', c_sec_act: 'Activity · what happened', c_act_nomoney: 'no amounts', c_act_all: 'See all in Activity', c_act_chip: 'Activity · {n}', c_act_chip0: 'Activity', c_act_types_aria: 'Kinds of activity shown', c_act_more: 'More filters…', c_layers_next: 'What is coming', c_layers_past: 'What already happened', c_new_tag: 'NEW',
        c_all_day: 'All day', c_multi: 'From {a} to {b}', c_step_of: 'Step of “{p}”', c_k_plan: 'Plan', c_k_event: 'Event', c_k_note: 'Note', c_k_list: 'List', c_k_step: 'Step', c_k_done: 'Finished', c_k_stepdone: 'Step done', c_open_notes: 'Open Notes', c_edit: 'Edit this event',
        c_agenda_title: 'List', c_next_h: 'Coming up', c_past_h: 'What happened', c_agenda_empty: 'You have nothing in the next few days. Tap “New event” to add one.', c_past_empty: 'There is nothing to show in these days.', c_more_days: 'See more days', c_more_past: 'See further back',
        c_agenda_aria: 'What to see in the list', c_agenda_range: 'From {a} to {b}', c_truncated: 'There are so many things in these dates that they do not all fit: look at a shorter stretch.',
        c_layers_title: 'Layers', c_layers_sub: 'Choose what is gathered in your calendar. It is all only yours and amounts are never shown.', c_layer_events: 'My events', c_layer_events_d: 'What you write here in the Calendar.', c_layer_notes: 'Notes', c_layer_notes_d: 'Your notes, plans, events and steps with a date, and what you already finished.',
        c_layer_locked: 'To see this layer you need the {svc} service. You can try it or get it in Services.', c_svc_notes: 'Notes', c_svc_finance: 'Finance', c_svc_invoices: 'Invoices', c_svc_loans: 'Loans',
        c_sec_services: 'From your services', c_late: 'Overdue',
        c_fl_aria: 'Filter what you see in the calendar', c_fl_all: 'All', c_fl_remind: 'With reminder', c_fl_link: 'With link', c_fl_empty: 'There is nothing with this filter. Tap “All” to see everything again.',
        c_layer_finance: 'Finance', c_layer_finance_d: 'The due date of your debts and loans that are still open.', c_layer_invoices: 'Invoices', c_layer_invoices_d: 'The last day to ask for the invoice of your purchases.',
        c_layer_loans: 'Loans', c_layer_loans_d: 'The installments you still owe on your loan with an ally.', c_layer_advances: 'Advances', c_layer_advances_d: 'The payday when your paycheck advance is deducted.',
        c_layer_activity: 'Activity', c_layer_activity_d: 'What you did and what you saw, day by day. Amounts are never shown.',
        c_k_debt: 'Debt · due', c_k_loan_in: 'Borrowed · due', c_k_loan_out: 'Owed to you · due', c_k_invoice: 'Invoices · last day', c_k_loan_due: 'Loan with an ally', c_k_advance: 'Paycheck advance',
        c_t_invoice1: 'Ask for the invoice of 1 purchase', c_t_invoice: 'Ask for the invoice of {n} purchases', c_t_loan_due: 'Installment {n} of {of}', c_t_advance: 'Payday: your advance is deducted', c_t_advance_done: 'Your advance was deducted',
        c_cat_fin: 'Finance', c_cat_inv: 'Invoices', c_cat_adv: 'Advances', c_cat_loan: 'Loans', c_cat_opp: 'Investments', c_cat_space: 'Spaces', c_cat_learn: 'Learn', c_cat_biz: 'Businesses', c_layer_on: 'Shown', c_layer_off: 'Hidden',
        c_f_imp: 'How important is it?', c_imp_auto: 'Automatic', c_imp_urgent: 'Urgent', c_imp_important: 'Important', c_imp_low: 'Not important', c_imp_hint_auto: 'Umbral decides. Today it would be: {level}.', c_imp_s_urgent: 'Goes first and shows at the top.', c_imp_s_important: 'Goes after the urgent ones.', c_imp_s_low: 'Goes last, no rush.', c_d_imp: 'Importance', c_urg1: '1 urgent', c_urg: '{n} urgent',
        c_f_remind: 'Remind me', c_remind_none: 'Do not remind', c_remind_0: 'At the time of the event', c_remind_10: '10 minutes before', c_remind_60: '1 hour before', c_remind_1440: '1 day before', c_remind_allday: 'Since the event has no time, it counts from 9:00 that day.', c_rs_0: 'at the time', c_rs_10: '10 min before', c_rs_60: '1 h before', c_rs_1440: '1 day before', c_bell: 'Calendar', ac_n_calendar: 'Calendar', ac_n_calendar_h: 'Your “Remind me” reminders', n_cal_0: 'Your event “{title}” starts now.', n_cal_today: 'Your event “{title}” is today.', n_cal_10: 'Your event “{title}” starts in 10 minutes.', n_cal_60: 'Your event “{title}” starts in 1 hour.', n_cal_1440: 'Your event “{title}” is tomorrow.', c_ev_new: 'New event', c_ev_edit: 'Edit event', c_f_title: 'Title', c_f_day: 'Day', c_f_endday: 'Until day (optional)', c_f_start: 'Start time', c_f_end: 'End time', c_f_place: 'Place', c_f_color: 'Color',
        c_save: 'Save', c_cancel: 'Cancel', c_delete: 'Delete event', c_del_ask: 'Delete this event? This cannot be undone.', c_del_yes: 'Yes, delete', c_saved: 'Event saved.', c_saved_off: 'No connection: the event is saved on this device and will be sent automatically.', c_deleted: 'Event deleted.',
        c_discard_ask: 'Discard what you wrote?', c_discard_yes: 'Yes, discard', c_keep: 'Keep writing', c_saving: 'Saving…',
        c_col_violet: 'Violet', c_col_blue: 'Blue', c_col_green: 'Green', c_col_gold: 'Gold', c_col_red: 'Red', c_col_teal: 'Teal', c_col_pink: 'Pink', c_col_gray: 'Gray',
        c_offline: 'No connection: you see what was last saved on this device. Events you write will be sent automatically when the signal returns.', c_pending: 'Waiting to be sent ({n})', c_pending_hint: 'They are saved on this device and sent automatically when the connection returns.', c_pending_discard: 'Discard pending', c_pending_ask: 'Discard the changes that have not been sent? They cannot be recovered.',
        c_failed: 'Could not be sent ({n})', c_failed_hint: 'The server did not accept them. You can discard them.', c_failed_discard: 'Discard', c_pending_tag: 'Waiting to be sent', c_load_err: 'Could not load. Check your connection.', c_retry: 'Try again',
        c_logout_title: 'Events not sent yet: {n}', c_logout_body: 'If you log out they are lost: when you leave, anything saved but not sent on this device is deleted. You can cancel, wait for internet so they are sent, and log out later.', c_logout_cancel: 'Cancel, stay here', c_logout_yes: 'Log out and lose them',
        c_data_title: 'My Calendar data', c_data_hint: 'Your events are only yours: nobody at SGN or at any business reads them. What shows up from Notes lives in Notes, not here. Here you can download or delete your events.', c_data_yo: 'You have events saved ({n}), even though Calendar is not available right now.', c_dl: 'Download my events', c_dl_done: 'Download ready.',
        c_del_data: 'Delete my Calendar events', c_del_data_ask: 'ALL your Calendar events will be deleted. Your notes are not touched. This cannot be undone. Enter your PIN to confirm.', c_del_data_btn: 'Delete everything', c_del_data_done: 'Done: your Calendar events were deleted.',
        c_e_TITLE: 'Write a title of up to 120 letters.', c_e_DAY: 'Choose the day of the event.', c_e_END_DAY: 'The final day is not valid.', c_e_TIME: 'That time is not valid.', c_e_END_TIME: 'That time is not valid.', c_e_PLACE: 'The place can have up to 120 letters.', c_e_BODY: 'The text can have up to a thousand letters.', c_e_COLOR: 'Choose a color from the list.',
        c_e_DAYS: 'The final day cannot be before the start day.', c_e_TIME_NEEDS_START: 'To set the end time, set the start time first.', c_e_TIMES: 'The end time must be after the start time.', c_e_RANGE: 'Those dates could not be read.', c_e_NOT_FOUND: 'That event no longer exists.', c_e_CALENDAR_OFF: 'Calendar is not available right now.', c_e_PIN: 'The PIN must be 4 to 6 digits.', c_e_UID: 'Could not save. Try again.', c_e_NOTHING: 'There are no changes to save.',
    },
};

// Ayuda (Modo ayuda): el texto de lo que hace cada botón, con un ejemplo; mi-help.js sabe a qué botón corresponde cada uno
const HELP = {
    es: {
        m_cal_detail: 'Abre todo lo que se sabe de esta cosa: cuándo es, de dónde viene, su historia y lo demás de ese día.', m_cal_detail_e: 'Tocas el pago de tu préstamo y ves su fecha, su estado y un botón para abrir Préstamos.', m_cal_detail_close: 'Cierra el detalle y vuelves al calendario donde estabas.', m_cal_detail_close_e: 'Ya viste lo que querías y cierras.', m_cal_detail_go: 'Te lleva a la pantalla de ese servicio para atender esa cosa.', m_cal_detail_go_e: 'Desde un renglón de Finanzas, abres Finanzas.', m_cal_detail_edit: 'Abre tu evento para cambiarle la hora, el lugar o el aviso, o para borrarlo.', m_cal_detail_edit_e: 'La cita del dentista pasó a las 5.',
        h_t_calendar: 'Calendario', h_t_calendar_sub: 'Tus eventos y lo que viene de tus servicios',
        h_s_calv_t: 'Cómo ver tu calendario', h_s_calv_w: 'Elige Año, Mes, Semana o Día. La app recuerda tu última vista en este aparato.', h_s_calv_e: 'Pasas de Mes a Semana para ver tus citas por hora.',
        h_s_cal1_t: 'El periodo', h_s_cal1_w: 'Con las flechas cambias de año, mes, semana o día, según la vista. «Hoy» te regresa a la fecha de hoy.', h_s_cal1_e: 'Estás viendo marzo y tocas «Hoy» para volver al mes actual.',
        h_s_cal2_t: 'Tus días', h_s_cal2_w: 'Cada cuadro es un día. Los puntos de color dicen que ese día tiene algo. Toca un día para verlo abajo.', h_s_cal2_e: 'Tocas el 15 y abajo ves tu cita del dentista.',
        h_s_cal3_t: 'Lo de ese día', h_s_cal3_w: 'Aquí salen las cosas del día que elegiste: tus eventos, tus notas con fecha y lo de tus otros servicios.', h_s_cal3_e: 'Ves tu evento de las 10:00 y una nota con fecha ese mismo día.',
        h_s_cal4_t: 'Nuevo evento', h_s_cal4_w: 'Abre una hoja para crear un evento: título, día, hora, lugar y color. También puedes pedir que te avise antes.', h_s_cal4_e: 'Creas «Cena de Navidad» y pides un aviso un día antes.',
        h_s_calc_t: 'Comparar días', h_s_calc_w: 'En la vista Día, pone de 2 a 5 días lado a lado con sus horas, aunque no sean seguidos ni de la misma semana.', h_s_calc_e: 'Pones tu jueves y tu sábado juntos para ver en cuál cabe la comida.',
        h_s_cal5_t: 'Lista', h_s_cal5_w: 'Es la lista de lo que viene, día por día. También puedes ver lo que ya pasó.', h_s_cal5_e: 'Revisas qué tienes en los próximos días sin abrir el mes.',
        h_s_cal6_t: 'Capas', h_s_cal6_w: 'Aquí eliges qué aparece en tu Calendario: tus eventos, tus notas y lo de tus servicios. Lo que no tienes contratado sale con candado.', h_s_cal6_e: 'Apagas «Notas» y dejas solo tus eventos.',
        h_s_cal7_t: 'Volver a Umbral', h_s_cal7_w: 'Este botón te regresa al menú inicial de la app, donde están todos tus servicios.', h_s_cal7_e: 'Terminas de revisar tu día y vuelves a Inicio.',
        m_cal_actall: 'Abre la pestaña Actividad en este mismo día, con todo lo que hiciste y viste, en la vista Mes.', m_cal_actall_e: 'Ves tus eventos del 18 y, con un toque, todo lo que pasó ese día en tus servicios.',
        m_cal_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_cal_umbral_e: 'Sales del Calendario y regresas a Inicio.', m_cal_tab: 'Cambia de pantalla dentro del Calendario: la vista del calendario, la lista o las capas.', m_cal_tab_e: 'Para pasar del calendario a la lista.',
        m_cal_view: 'Cambia cómo ves el calendario: todo el año, un mes, una semana con sus horas o un solo día. La app recuerda la última que elegiste.', m_cal_view_e: 'Pasas de Mes a Semana para ver a qué hora es cada cosa.', m_cal_ym: 'Abre ese mes completo, con sus días y lo que tiene cada uno.', m_cal_ym_e: 'Tocas diciembre en la vista Año.',
        m_cal_openday: 'Abre ese día en la vista Día: sus horas, lo de todo el día y lo que pasó.', m_cal_openday_e: 'Tocas el 24 de la semana para ver la cena con sus horas.', m_cal_cmp: 'Pone de 2 a 5 días lado a lado, con las mismas horas, para ver dónde te queda tiempo. Empieza con el día que ves y el siguiente.', m_cal_cmp_e: 'Comparas tu viernes con tu sábado.', m_cal_cmpexit: 'Sales de comparar y vuelves a ver un solo día.', m_cal_cmpexit_e: 'Ya decidiste qué día te conviene.', m_cal_cmprm: 'Quita este día de la comparación. Siempre quedan al menos 2.', m_cal_cmprm_e: 'Ya no quieres ver el miércoles.', m_cal_cmppick: 'Elige otro día para agregarlo a la comparación, aunque sea de otra semana. Máximo 5 días.', m_cal_cmppick_e: 'Agregas el sábado de la semana que entra.',
        m_cal_prev: 'Muestra el periodo anterior: el año, el mes, la semana o el día, según la vista que tengas.', m_cal_prev_e: 'Ver qué hiciste el mes pasado.', m_cal_next: 'Muestra el periodo siguiente: el año, el mes, la semana o el día, según la vista que tengas.', m_cal_next_e: 'Ver cómo viene la próxima semana.', m_cal_today: 'Te regresa a hoy, en la misma vista, y marca el día de hoy.', m_cal_today_e: 'Después de revisar otro mes.',
        m_cal_day: 'Marca este día y abajo salen sus cosas: tus eventos, lo de tus Notas y lo que ya terminaste.', m_cal_day_e: 'Tocas el 24 y ves la cena de Navidad.',
        m_cal_new: 'Abre una hoja corta para agregar un evento propio: escribes el título y eliges el día y la hora con un toque. «Más detalles» abre lo demás.', m_cal_new_e: 'Anotas la cena del viernes con su hora.',
        m_cal_qday: 'Elige el día del evento: hoy, mañana o pasado mañana. Para otra fecha usa «Otro día».', m_cal_qday_e: 'Tocas «Mañana» para la cena de mañana.', m_cal_pday: 'Abre el calendario de tu teléfono para elegir cualquier fecha.', m_cal_pday_e: 'Eliges el 15 del mes que entra.',
        m_cal_qtime: 'Elige si el evento dura todo el día o empieza a una hora. La hora que se ve es una sugerencia: tócala para usarla o cambia con «Otra hora».', m_cal_qtime_e: 'Tocas «8:00 p. m.» para la cena.', m_cal_pstart: 'Abre el reloj de tu teléfono para elegir la hora de inicio. La hora de fin se pone una hora después y la puedes cambiar.', m_cal_pstart_e: 'Eliges las 7:30 p. m.',
        m_cal_qdur: 'Elige cuánto dura el evento: 30 minutos, 1 hora o 2 horas. Pone la hora de fin por ti.', m_cal_qdur_e: 'Una junta de 2 horas.', m_cal_moredet: 'Abre la lista completa del evento: hora de fin, hasta qué día, lugar, notas, color y aviso. Lo que ya escribiste se queda.', m_cal_moredet_e: 'Para agregar el lugar de la cena.',
        m_cal_pend: 'Abre el reloj de tu teléfono para elegir la hora en que termina. Con la flecha de al lado la quitas.', m_cal_pend_e: 'La cena termina a las 10:00 p. m.', m_cal_pendday: 'Elige hasta qué día dura el evento, si dura varios días. Si no eliges nada, es solo ese día.', m_cal_pendday_e: 'Un viaje del 10 al 12.',
        m_cal_allday: 'Enciéndelo si el evento no tiene hora y dura todo el día. Apagado, eliges a qué hora empieza.', m_cal_allday_e: 'Un cumpleaños o un día de descanso.', m_cal_addday: 'Abre la hoja corta para agregar un evento en el día que estás viendo.', m_cal_addday_e: 'Estás viendo el 24 y agregas la cena.', m_cal_slot: 'Toca una hora vacía y se abre la hoja para agregar un evento ese día a esa hora.', m_cal_slot_e: 'Tocas las 4 p. m. del martes.', m_cal_ev: 'Abre este evento para cambiarlo o borrarlo.', m_cal_ev_e: 'La cena cambió de hora.', m_cal_notes: 'Abre el servicio Notas, donde vive eso que ves aquí.', m_cal_notes_e: 'Marcar un paso de tu plan como hecho.',
        m_cal_mode: 'Cambia entre lo que viene y lo que ya pasó.', m_cal_mode_e: 'Para ver lo que terminaste esta semana.', m_cal_more: 'Muestra más días en la lista.', m_cal_more_e: 'Cuando quieres ver más allá de dos semanas.',
        m_cal_layer: 'Enciende o apaga lo que se junta en tu calendario. Apagarla solo la oculta aquí: no borra nada.', m_cal_layer_e: 'Ocultas las Notas para ver solo tus eventos.', m_cal_filter: 'Muestra solo lo que tiene aviso («Avisarme antes») o lo que te lleva a otro servicio al tocarlo. «Todo» lo muestra todo. No borra nada: solo oculta aquí.', m_cal_filter_e: 'Tocas «Con aviso» y ves solo los eventos que te van a avisar.', m_cal_retry: 'Vuelve a intentar cargar el calendario.', m_cal_retry_e: 'Cuando se cortó la señal.',
        m_cal_importance: 'Elige qué tan importante es este evento: Automática (Umbral decide), Urgente, Importante o No importante. Así sale en tu Inicio y en el Calendario con su ícono y su palabra. Si después la cambias con el ⋮ del Inicio, manda lo que elijas ahí.', m_cal_importance_e: 'Tu cita con el doctor la marcas «Urgente» y sale primero en Hoy.',
        m_cal_remind: 'Elige cuánto antes quieres que Umbral te avise de este evento: a la hora, 10 minutos, 1 hora o 1 día antes. El aviso llega a tu campana y, si activaste los avisos del teléfono, también a tu celular.', m_cal_remind_e: 'Por ejemplo: «10 minutos antes» te avisa a las 9:50 si tu evento es a las 10:00.',
        m_cal_color: 'Elige el color del evento. Se ve en los puntitos del mes.', m_cal_color_e: 'Rojo para lo importante.', m_cal_clear: 'Quita este dato (el día final o la hora) y lo deja vacío.', m_cal_clear_e: 'El evento ya no termina otro día.',
        m_cal_cancel: 'Sales sin guardar. Si escribiste algo, te pregunta antes.', m_cal_cancel_e: 'Te arrepentiste del evento.', m_cal_delask: 'Borra este evento. Pide confirmación y no se puede deshacer.', m_cal_delask_e: 'Un evento que se canceló.',
        m_cal_download: 'Descarga tus eventos del Calendario en un archivo de texto.', m_cal_download_e: 'Para guardar una copia.', m_cal_datadel: 'Borra todos tus eventos del Calendario. Pide tu PIN y no se puede deshacer. Tus notas no se tocan.', m_cal_datadel_e: 'Empezar de cero.',
        m_cal_queue: 'Tira los cambios que están guardados en este aparato y todavía no se han enviado.', m_cal_queue_e: 'Escribiste un evento sin internet y ya no lo quieres.', m_cal_failed: 'Quita el aviso de lo que el servidor no aceptó.', m_cal_failed_e: 'Un evento que ya no cabía.',
        m_cal_del_do: 'Confirma y borra el evento.', m_cal_del_do_e: 'Estás seguro de borrarlo.', m_cal_save: 'Guarda el evento y lo pone en tu calendario. Si falta el título, te avisa.', m_cal_save_e: 'Escribes «Dentista» y lo guardas.', m_cal_keep: 'Vuelves al evento para seguir escribiendo: no se pierde nada de lo que ya pusiste.', m_cal_keep_e: 'Te equivocaste al tocar Cancelar.', m_cal_discard_do: 'Sales y se pierde lo que escribiste.', m_cal_discard_do_e: 'Ya no quieres ese evento.', m_cal_queue_do: 'Confirma que se tiran los cambios sin enviar.', m_cal_queue_do_e: 'Empezar limpio.', m_cal_logout_do: 'Cierra sesión y pierde lo que no se había enviado.', m_cal_logout_do_e: 'Solo si ya no lo necesitas.',
    },
    en: {
        m_cal_detail: 'Opens everything known about this item: when it is, where it comes from, its story and the rest of that day.', m_cal_detail_e: 'You tap your loan payment and see its date, its status and a button to open Loans.', m_cal_detail_close: 'Closes the details and you are back in the calendar where you were.', m_cal_detail_close_e: 'You saw what you wanted and close.', m_cal_detail_go: 'Takes you to that service’s screen to deal with it.', m_cal_detail_go_e: 'From a Finance row, you open Finance.', m_cal_detail_edit: 'Opens your event to change its time, place or reminder, or to delete it.', m_cal_detail_edit_e: 'The dentist appointment moved to 5.',
        h_t_calendar: 'Calendar', h_t_calendar_sub: 'Your events and what comes from your services',
        h_s_calv_t: 'How to see your calendar', h_s_calv_w: 'Choose Year, Month, Week or Day. The app remembers your last view on this device.', h_s_calv_e: 'You go from Month to Week to see your appointments by hour.',
        h_s_cal1_t: 'The period', h_s_cal1_w: 'Use the arrows to change year, month, week or day, depending on the view. “Today” takes you back to today’s date.', h_s_cal1_e: 'You are looking at March and tap “Today” to return to the current month.',
        h_s_cal2_t: 'Your days', h_s_cal2_w: 'Each square is a day. The colored dots mean that day has something. Tap a day to see it below.', h_s_cal2_e: 'You tap the 15th and see your dentist appointment below.',
        h_s_cal3_t: 'That day’s things', h_s_cal3_w: 'Here you see what is on the day you picked: your events, your notes with a date and things from your other services.', h_s_cal3_e: 'You see your 10:00 event and a dated note on the same day.',
        h_s_cal4_t: 'New event', h_s_cal4_w: 'Opens a page to create an event: title, day, time, place and color. You can also ask to be reminded beforehand.', h_s_cal4_e: 'You create “Christmas dinner” and ask for a reminder one day before.',
        h_s_calc_t: 'Compare days', h_s_calc_w: 'In the Day view, puts 2 to 5 days side by side with their hours, even if they are not consecutive or from the same week.', h_s_calc_e: 'You put your Thursday and your Saturday together to see which one fits the lunch.',
        h_s_cal5_t: 'List', h_s_cal5_w: 'The list of what is coming, day by day. You can also see what already happened.', h_s_cal5_e: 'You check the next few days without opening the month.',
        h_s_cal6_t: 'Layers', h_s_cal6_w: 'Here you choose what shows in your Calendar: your events, your notes and your services. Anything you have not signed up for shows a lock.', h_s_cal6_e: 'You turn off “Notes” and keep only your events.',
        h_s_cal7_t: 'Back to Umbral', h_s_cal7_w: 'This button takes you back to the main menu of the app, where all your services are.', h_s_cal7_e: 'You finish checking your day and go back to Home.',
        m_cal_actall: 'Opens the Activity tab on this same day, with everything you did and saw, in the Month view.', m_cal_actall_e: 'You see your events of the 18th and, with one tap, everything that happened that day in your services.',
        m_cal_umbral: 'Goes back to Umbral, the main menu of the app.', m_cal_umbral_e: 'You leave the Calendar and return to Home.', m_cal_tab: 'Switches screens inside the Calendar: the calendar view, the list or the layers.', m_cal_tab_e: 'To go from the calendar to the list.',
        m_cal_view: 'Changes how you see the calendar: the whole year, one month, one week with its hours or a single day. The app remembers the last one you chose.', m_cal_view_e: 'You go from Month to Week to see at what time each thing is.', m_cal_ym: 'Opens that whole month, with its days and what each one has.', m_cal_ym_e: 'You tap December in the Year view.',
        m_cal_openday: 'Opens that day in the Day view: its hours, what is all day and what happened.', m_cal_openday_e: 'You tap the 24th in the week to see the dinner with its hours.', m_cal_cmp: 'Puts 2 to 5 days side by side, with the same hours, to see where you have time. It starts with the day you are looking at and the next one.', m_cal_cmp_e: 'You compare your Friday with your Saturday.', m_cal_cmpexit: 'You stop comparing and go back to seeing a single day.', m_cal_cmpexit_e: 'You already decided which day suits you.', m_cal_cmprm: 'Removes this day from the comparison. At least 2 always remain.', m_cal_cmprm_e: 'You no longer want to see Wednesday.', m_cal_cmppick: 'Pick another day to add to the comparison, even from another week. Maximum 5 days.', m_cal_cmppick_e: 'You add the Saturday of next week.',
        m_cal_prev: 'Shows the previous period: the year, the month, the week or the day, depending on the view you have.', m_cal_prev_e: 'See what you did last month.', m_cal_next: 'Shows the next period: the year, the month, the week or the day, depending on the view you have.', m_cal_next_e: 'See how next week looks.', m_cal_today: 'Takes you back to today, in the same view, and marks today.', m_cal_today_e: 'After looking at another month.',
        m_cal_day: 'Marks this day and below it shows its things: your events, what comes from your Notes and what you already finished.', m_cal_day_e: 'You tap the 24th and see the Christmas dinner.',
        m_cal_new: 'Opens a short sheet to add your own event: you write the title and choose the day and time with one tap. “More details” opens the rest.', m_cal_new_e: 'You note Friday’s dinner with its time.',
        m_cal_qday: 'Choose the day of the event: today, tomorrow or the day after. For another date use “Another day”.', m_cal_qday_e: 'You tap “Tomorrow” for tomorrow’s dinner.', m_cal_pday: 'Opens your phone’s calendar to choose any date.', m_cal_pday_e: 'You pick the 15th of next month.',
        m_cal_qtime: 'Choose whether the event lasts all day or starts at a time. The time you see is a suggestion: tap it to use it or change it with “Another time”.', m_cal_qtime_e: 'You tap “8:00 PM” for dinner.', m_cal_pstart: 'Opens your phone’s clock to choose the start time. The end time is set one hour later and you can change it.', m_cal_pstart_e: 'You pick 7:30 PM.',
        m_cal_qdur: 'Choose how long the event lasts: 30 minutes, 1 hour or 2 hours. It sets the end time for you.', m_cal_qdur_e: 'A 2-hour meeting.', m_cal_moredet: 'Opens the full list for the event: end time, until which day, place, notes, color and reminder. What you already wrote stays.', m_cal_moredet_e: 'To add the place of the dinner.',
        m_cal_pend: 'Opens your phone’s clock to choose the time it ends. The arrow next to it removes it.', m_cal_pend_e: 'Dinner ends at 10:00 PM.', m_cal_pendday: 'Choose until which day the event lasts, if it lasts several days. If you choose nothing, it is just that day.', m_cal_pendday_e: 'A trip from the 10th to the 12th.',
        m_cal_allday: 'Turn it on if the event has no time and lasts all day. Off, you choose what time it starts.', m_cal_allday_e: 'A birthday or a day off.', m_cal_addday: 'Opens the short sheet to add an event on the day you are looking at.', m_cal_addday_e: 'You are looking at the 24th and add the dinner.', m_cal_slot: 'Tap an empty hour and the sheet opens to add an event on that day at that time.', m_cal_slot_e: 'You tap 4 PM on Tuesday.', m_cal_ev: 'Opens this event to change or delete it.', m_cal_ev_e: 'The dinner changed time.', m_cal_notes: 'Opens the Notes service, where what you see here lives.', m_cal_notes_e: 'Mark a step of your plan as done.',
        m_cal_mode: 'Switches between what is coming and what already happened.', m_cal_mode_e: 'To see what you finished this week.', m_cal_more: 'Shows more days in the list.', m_cal_more_e: 'When you want to look past two weeks.',
        m_cal_layer: 'Turns on or off what is gathered in your calendar. Turning one off only hides it here: nothing is deleted.', m_cal_layer_e: 'You hide Notes to see only your events.', m_cal_filter: 'Shows only what has a reminder (“Remind me before”) or what takes you to another service when you tap it. “All” shows everything. It deletes nothing: it only hides here.', m_cal_filter_e: 'You tap “With reminder” and see only the events that will notify you.', m_cal_retry: 'Tries to load the calendar again.', m_cal_retry_e: 'When the signal dropped.',
        m_cal_importance: 'Choose how important this event is: Automatic (Umbral decides), Urgent, Important or Not important. It shows in your Home and in the Calendar with its icon and word. If you later change it with the ⋮ in Home, what you pick there wins.', m_cal_importance_e: 'You mark your doctor visit “Urgent” and it shows first in Today.',
        m_cal_remind: 'Choose how long before the event you want Umbral to remind you: at the time, 10 minutes, 1 hour or 1 day before. The reminder arrives in your bell and, if you turned on phone notifications, on your phone too.', m_cal_remind_e: 'For example: “10 minutes before” reminds you at 9:50 if your event is at 10:00.',
        m_cal_color: 'Chooses the color of the event. It shows in the dots of the month.', m_cal_color_e: 'Red for what matters.', m_cal_clear: 'Removes this value (the final day or the time) and leaves it empty.', m_cal_clear_e: 'The event no longer ends another day.',
        m_cal_cancel: 'You leave without saving. If you wrote something, it asks first.', m_cal_cancel_e: 'You changed your mind about the event.', m_cal_delask: 'Deletes this event. It asks to confirm and cannot be undone.', m_cal_delask_e: 'An event that was canceled.',
        m_cal_download: 'Downloads your Calendar events in a text file.', m_cal_download_e: 'To keep a copy.', m_cal_datadel: 'Deletes all your Calendar events. It asks for your PIN and cannot be undone. Your notes are not touched.', m_cal_datadel_e: 'Start from zero.',
        m_cal_queue: 'Throws away the changes saved on this device that have not been sent yet.', m_cal_queue_e: 'You wrote an event without internet and no longer want it.', m_cal_failed: 'Removes the notice about what the server did not accept.', m_cal_failed_e: 'An event that no longer fit.',
        m_cal_del_do: 'Confirms and deletes the event.', m_cal_del_do_e: 'You are sure you want to delete it.', m_cal_save: 'Saves the event and puts it in your calendar. If the title is missing, it tells you.', m_cal_save_e: 'You write “Dentist” and save it.', m_cal_keep: 'You go back to the event to keep writing: nothing you already put is lost.', m_cal_keep_e: 'You tapped Cancel by mistake.', m_cal_discard_do: 'You leave and lose what you wrote.', m_cal_discard_do_e: 'You no longer want that event.', m_cal_queue_do: 'Confirms that the unsent changes are thrown away.', m_cal_queue_do_e: 'Start clean.', m_cal_logout_do: 'Logs out and loses what had not been sent.', m_cal_logout_do_e: 'Only if you no longer need it.',
    },
};

// Los colores de un evento salen de una lista fija (la misma del servidor): aquí solo se dibujan
const COLORS = { violet: '#6F46C2', blue: '#2A62C9', green: '#23744A', gold: '#B7791F', red: '#C0392B', teal: '#1F6F78', pink: '#C23B65', gray: '#5D6673' };
const COLOR_KEYS = ['violet', 'blue', 'green', 'gold', 'red', 'teal', 'pink', 'gray'];
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h2M12 14h2M16 14h.01M8 17.5h2"/>');
const ICON_MONTH = svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M9 4v17M15 4v17M3 15h18"/>');
const ICON_AGENDA = svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>');
const ICON_LAYERS = svg('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>');
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
const ICON_BELL = svg('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>');
const REMINDS = [0, 10, 60, 1440]; // los mismos minutos que el servidor (endCalendar.js REMINDS)
const LEVELS = ['urgent', 'important', 'low']; // «¿Qué tan importante es?»: los mismos valores que el servidor (endNotes.js IMPORTANCE); vacío = «Automática»
const ICON_X = svg('<path d="M6 6l12 12M18 6 6 18"/>');
const ICON_CHEV_L = svg('<path d="m15 6-6 6 6 6"/>');
const ICON_CHEV_R = svg('<path d="m9 6 6 6-6 6"/>');
const ICON_CHEV_D = svg('<path d="m6 9 6 6 6-6"/>');
const ICON_SUN = svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>');
const ICON_PALETTE = svg('<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.8 2-1.8 0-1.3-1-1.4-1-2.7 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01"/>');
const ICON_DOT = svg('<circle cx="12" cy="12" r="5" fill="currentColor"/>');
const ICON_CLOCK = svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>');
const ICON_PLACE = svg('<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>');
const ICON_CHECK = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
const ICON_FILTER = svg('<path d="M4 6h16M7 12h10M10 18h4"/>');
const ICON_NOTE = svg('<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h6M9 16h6"/>');
const ICON_COIN = svg('<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.5-.7-1.4-1.1-2.5-1.1-1.5 0-2.5.8-2.5 1.9 0 2.7 5 1.3 5 4 0 1.1-1.1 1.9-2.5 1.9-1.1 0-2.1-.4-2.6-1.2M12 6.5v1.6M12 15.9v1.6"/>');
const ICON_RECEIPT = svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>');
const ICON_BANK = svg('<path d="M3 10 12 4l9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>');
const ICON_LOCK = svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
const LAYER_COLOR = { events: COLORS.blue, notes: COLORS.gold, finance: COLORS.teal, invoices: COLORS.red, loans: COLORS.violet, advances: COLORS.pink, activity: COLORS.gray };
const LAYERS = ['events', 'notes', 'finance', 'invoices', 'loans', 'advances', 'activity'];
const LAYER_SVC = { notes: 'notes', finance: 'finance', invoices: 'invoices', loans: 'loans' }; // la capa que cuelga de un servicio de Umbral (para decir cuál falta)
const LAYERS_ON = () => Object.fromEntries(LAYERS.map((l) => [l, true]));
const AGENDA_STEP = 14; const AGENDA_MAX = 98;
const VIEWS = ['year', 'month', 'week', 'day'];          // las cuatro vistas del Calendario (Daniel, 2026-12-20)
const MARK_FIRST = 6;                                   // las marcas de Actividad estiran la cuadrícula hacia arriba hasta las 6:00 como mucho
const HOUR_FIRST = 8;                                    // la cuadrícula de horas va de 8:00 a 23:00; si algo empieza más temprano, arranca desde esa hora
const CMP_MIN = 2; const CMP_MAX = 5;                    // «Comparar días»: de 2 a 5
const ICON_COMPARE = svg('<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>');

window.MiCal = function MiCal(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', HELP.es); H.addTexts('en', HELP.en);
    const pad2 = (v) => String(v).padStart(2, '0');
    const dayStr = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const todayStr = () => dayStr(new Date());
    const parseDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
    const addDays = (iso, n) => { const d = parseDay(iso); d.setDate(d.getDate() + n); return dayStr(d); };
    const diffDays = (a, b) => Math.round((parseDay(a) - parseDay(b)) / 86400000);
    const monthOf = (iso) => iso.slice(0, 7);
    const addMonths = (ym, n) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; };
    const gridStart = (ym) => { const d = parseDay(`${ym}-01`); return addDays(dayStr(d), -((d.getDay() + 6) % 7)); }; // la semana empieza en lunes
    const wkStart = (iso) => addDays(iso, -((parseDay(iso).getDay() + 6) % 7)); // el lunes de la semana de ese día
    const toMin = (hhmm) => { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
    const tzOff = () => new Date().getTimezoneOffset();
    const person = () => H.person();
    const act = () => (H.act ? H.act() : null); // la pestaña Actividad (mi-act.js): cómo se dice cada fila de la capa «Actividad», su color y los filtros que comparten
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    const qKey = () => `clq.${phoneKey()}`; const cKey = () => `clc.${phoneKey()}`; const lKey = () => `cll.${phoneKey()}`; const vKey = () => `clv.${phoneKey()}`;
    const visible = () => !!(S.me && S.me.calendar && S.me.calendar.visible);
    const offline = () => navigator.onLine === false;
    const owns = (view) => view === 'calendar';
    const err = (e) => { const k = `c_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    const newUid = () => { const a = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(a); return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 32); };
    const C = {
        screen: 'month', ym: '', sel: '', feed: null, error: '', allowed: ['events'], layers: LAYERS_ON(), filter: 'all', mode: 'next', days: AGENDA_STEP, past: AGENDA_STEP, agenda: null,
        form: null, queue: { items: [], failed: [] }, syncing: false, seq: 0, cache: null, offlineShown: false,
        view: 'month', feeds: [], cmp: false, cmpDays: [], refs: [], detail: null, dseq: 0, yr: null, // refs = las fichas de lo que se puede tocar (se llenan al pintar); detail = la hoja de detalle abierta; yr = la cuenta por día del Año
        // la vista (se acuerda en este aparato), los pedidos de Año y Comparar (varios), y los días que se comparan
    };
    const repaint = () => { if (S.view === 'calendar' && !S.modal) H.render(); };
    // GRÁFICOS DE INICIO (2026-12-22; mi-cal-charts.js): si el archivo no cargó, el Calendario queda exactamente como siempre (sin panel arriba). Solo salen en la vista Mes; abrir un día o la semana desde ahí NO cambia la vista que la persona dejó guardada
    const gKey = () => `clg.${String((H.person() && H.person().phone) || '').replace(/\D/g, '')}`;
    async function chartGo(view, day) {
        if (!parseDay(day)) return;
        C.view = view; C.cmp = false; C.cmpDays = []; C.sel = day; C.ym = monthOf(day);
        const had = covers(); if (!had) { C.feed = null; C.feeds = []; }
        H.render(); window.scrollTo(0, 0); if (!had) await loadView();
    }
    const CH = typeof window.MiCalCharts === 'function' ? window.MiCalCharts(H, {
        today: () => todayStr(), tz: () => tzOff(), addDays: (iso, n) => addDays(iso, n), ready: () => !!C.feed && !C.feed.failed,
        layers: () => LAYERS.filter((l) => l !== 'activity' && C.layers[l] && (l === 'events' || C.allowed.includes(l))),
        more: () => H.store.get(gKey(), '0') === '1', setMore: (on) => H.store.set(gKey(), on ? '1' : '0'),
        rowTitle: (it) => rowTitle(it), layerName: (l) => T(`c_layer_${l}`), layerColor: (l) => LAYER_COLOR[l] || COLORS.gray, when: (it) => itemTime(it),
        goAttrs: (it) => detailAttrs(it), fmtDay: (iso) => fmtDay(iso, true), relDay: (iso, today) => relDay(iso, today),
        openDay: (day) => chartGo('day', day), openWeek: (day) => chartGo('week', day),
    }) : null;
    function patchCharts() { const el = document.getElementById('mi-cal-charts'); if (el && CH && S.view === 'calendar' && C.screen === 'month' && C.view === 'month' && !C.cmp) el.innerHTML = CH.view(); }
    // Si el servidor dice que Calendario ya no está, se vuelve a Inicio y se vuelve a leer /me para que el mosaico desaparezca; la sesión vencida la atiende la página; lo demás se avisa aquí
    function bad(e, quiet) {
        if (e && e.code === 'CALENDAR_OFF') { S.modal = null; S.view = ''; S.tab = 'home'; C.seq += 1; C.feed = null; C.feeds = []; C.cmp = false; C.agenda = null; H.reloadMe(); return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }

    // ---- formato ----
    const fmtDay = (iso, weekday) => { const d = parseDay(iso); if (!d) return ''; const o = { day: 'numeric', month: 'short' }; if (weekday) o.weekday = 'short'; if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleDateString(H.locale(), o); };
    const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t); // solo la primera letra en mayúscula («Viernes, 18 de diciembre»)
    const fmtLong = (iso) => { const d = parseDay(iso); return d ? cap(d.toLocaleDateString(H.locale(), { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })) : ''; };
    const fmtMonth = (ym) => cap(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).toLocaleDateString(H.locale(), { month: 'long', year: 'numeric' }));
    const fmtClock = (hhmm) => { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ''); return m ? new Date(2000, 0, 1, Number(m[1]), Number(m[2])).toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' }) : ''; };
    const relDay = (iso, today) => (iso === today ? T('c_today') : iso === addDays(today, 1) ? T('c_tomorrow') : iso === addDays(today, -1) ? T('c_yesterday') : '');
    const weekdays = () => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(H.locale(), { weekday: 'narrow' }));
    const lastDay = (it) => it.endDay || it.day;
    const wdShort = (iso) => cap(parseDay(iso).toLocaleDateString(H.locale(), { weekday: 'short' }).replace('.', ''));  // «Lun» / «Mon»
    const monShort = (iso) => parseDay(iso).toLocaleDateString(H.locale(), { month: 'short' }).replace('.', '');        // «dic» / «Dec»
    // El título de la semana: «14 – 20 dic» o, si cruza de mes, «28 dic – 3 ene» (con el año cuando no es el de hoy)
    const fmtWeek = (from) => { const a = parseDay(from); const b = parseDay(addDays(from, 6)); const y = a.getFullYear() !== b.getFullYear() || b.getFullYear() !== new Date().getFullYear() ? ` ${b.getFullYear()}` : ''; return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${monShort(addDays(from, 6))}${y}` : `${a.getDate()} ${monShort(from)} – ${b.getDate()} ${monShort(addDays(from, 6))}${y}`; };
    const itemColor = (it) => (it.layer === 'activity' ? (act() ? act().typeColor(it.type) : COLORS.gray) : it.layer === 'events' ? COLORS[it.color] || COLORS.blue : it.layer === 'notes' ? (it.done ? COLORS.green : COLORS.gold) : it.done && it.layer !== 'activity' ? COLORS.green : LAYER_COLOR[it.layer] || COLORS.gold);
    // «Lo que pasó»: lo terminado en Notas y las filas de Actividad (cuántas cosas hizo cada día)
    const isDoneKind = (it) => it.kind === 'done' || it.kind === 'stepdone' || it.layer === 'activity';

    // ---- lo guardado en este aparato: la cola de cambios sin enviar, lo último que se vio y qué capas están encendidas ----
    const KINDS = ['save', 'del'];
    const okItem = (it) => !!it && typeof it === 'object' && KINDS.includes(it.kind) && typeof it.ts === 'number' && Number.isInteger(it.id || 0) && (it.kind !== 'save' || (typeof it.uid === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(it.uid) && it.fields && typeof it.fields === 'object'));
    function loadQueue() {
        try {
            const q = JSON.parse(H.store.get(qKey(), '') || '{}');
            C.queue = { items: Array.isArray(q.items) ? q.items.filter(okItem) : [], failed: Array.isArray(q.failed) ? q.failed.filter((it) => okItem(it) && typeof it.code === 'string') : [] };
        } catch { C.queue = { items: [], failed: [] }; }
    }
    const saveQueue = () => { if (!phoneKey()) return; if (!C.queue.items.length && !C.queue.failed.length) H.store.del(qKey()); else H.store.set(qKey(), JSON.stringify(C.queue)); };
    function loadLayers() { try { const l = JSON.parse(H.store.get(lKey(), '') || 'null'); C.layers = Object.fromEntries(LAYERS.map((k) => [k, !(l && l[k] === false)])); } catch { C.layers = LAYERS_ON(); } }
    const saveLayers = () => { if (phoneKey()) H.store.set(lKey(), JSON.stringify(C.layers)); };
    function loadCache() {
        if (C.cache) return C.cache;
        try { const c = JSON.parse(H.store.get(cKey(), '') || 'null'); C.cache = c && typeof c === 'object' && c.ranges && typeof c.ranges === 'object' ? c : { ranges: {} }; } catch { C.cache = { ranges: {} }; }
        return C.cache;
    }
    function cachePut(from, to, out) {
        if (!phoneKey()) return; const c = loadCache(); c.ranges[`${from}_${to}`] = { items: out.items || [], allowed: out.allowed || ['events'], ts: Date.now() };
        const keys = Object.keys(c.ranges).sort((a, b) => c.ranges[b].ts - c.ranges[a].ts); keys.slice(12).forEach((k) => delete c.ranges[k]);
        try { H.store.set(cKey(), JSON.stringify(c)); } catch { /* sin espacio: se sigue sin guardar lo visto */ }
    }
    // Sin internet: lo guardado para ESE rango, o si no lo hay, lo de otro rango guardado que lo cubra por completo (una semana dentro del mes que se vio)
    function cacheGet(from, to) {
        const c = loadCache(); const exact = c.ranges[`${from}_${to}`]; if (exact) return exact;
        const k = Object.keys(c.ranges).find((key) => { const [a, b] = key.split('_'); return a <= from && b >= to; });
        return k ? { ...c.ranges[k], items: c.ranges[k].items.filter((it) => it.day <= to && lastDay(it) >= from) } : null;
    }
    // La vista que se eligió se acuerda en este aparato (la primera vez abre en «Mes»)
    function loadViewPref() { const v = H.store.get(vKey(), ''); C.view = VIEWS.includes(v) ? v : 'month'; }
    const saveViewPref = () => { if (phoneKey()) H.store.set(vKey(), C.view); };

    // Lo escrito sin internet y todavía sin enviar se ve encima de lo que trajo el servidor (así se ve al instante, igual que si ya se hubiera guardado)
    const sortItems = (list) => list.sort((a, b) => a.day.localeCompare(b.day) || (a.time || '99:99').localeCompare(b.time || '99:99') || a.layer.localeCompare(b.layer) || String(a.title).localeCompare(String(b.title)));
    function overlay(items, from, to) {
        let out = items.slice();
        C.queue.items.forEach((q) => {
            if (q.kind === 'del') { out = out.filter((x) => !(x.layer === 'events' && x.id === q.id)); return; }
            const f = q.fields;
            out = out.filter((x) => !(x.layer === 'events' && ((q.id && x.id === q.id) || (x.uid && x.uid === q.uid))));
            if (f.title && f.day && f.day <= to && (f.endDay || f.day) >= from) out.push({ layer: 'events', kind: 'event', id: q.id || 0, uid: q.uid, title: f.title, day: f.day, endDay: f.endDay && f.endDay !== f.day ? f.endDay : '', time: f.startTime || '', endTime: f.endTime || '', place: f.place || '', body: f.body || '', color: f.color || 'blue', remind: f.remind === undefined ? null : f.remind, importance: LEVELS.includes(f.importance) ? f.importance : '', status: '', done: false, pending: true });
        });
        return sortItems(out);
    }
    // Actividad (2026-12-21): una fila por cosa que pasó; sus tipos y filtros son los de la hoja «Filtros» (lo guardado de antes, que solo traía números, ya no se enseña)
    const actShown = (it) => { const a = act(); return !!(it.evKind && a && a.filters && a.filters.keepCal(it)); };
    const shown = (it) => !!C.layers[it.layer] && (it.layer === 'events' || C.allowed.includes(it.layer)) && (it.layer !== 'activity' || actShown(it));

    // ---- datos ----
    // Un pedido: cada cargador toma UN número (seq) y se lo pasa a todos sus pedidos; si llega otra carga después, las respuestas viejas se tiran
    async function fetchRange(from, to, token) {
        const seq = token || ++C.seq;
        try {
            const out = await H.api('GET', `/calendar/feed?from=${from}&to=${to}&today=${todayStr()}&tz=${tzOff()}`);
            if (seq !== C.seq) return null;
            C.offlineShown = false; C.allowed = out.allowed || ['events']; cachePut(from, to, out);
            return { from, to, items: out.items, truncated: !!out.truncated };
        } catch (e) {
            if (seq !== C.seq || bad(e, true)) return null;
            const c = cacheGet(from, to);
            if (c) { C.offlineShown = true; C.allowed = c.allowed || ['events']; return { from, to, items: c.items, truncated: false }; }
            C.error = e && e.code === 'OFFLINE' ? H.T('offline') : T('c_load_err');
            return { from, to, items: [], truncated: false, failed: true };
        }
    }
    async function loadMonth() {
        const from = gridStart(C.ym); const to = addDays(from, 41); C.error = '';
        const out = await fetchRange(from, to); if (!out) return;
        C.feed = out; repaint();
    }
    // La agenda: «lo que viene» desde hoy, o «lo que pasó» hacia atrás desde hoy
    function agendaRange() { const today = todayStr(); return C.mode === 'past' ? { from: addDays(today, -(C.past - 1)), to: today } : { from: today, to: addDays(today, C.days - 1) }; }
    async function loadAgenda() {
        const r = agendaRange(); C.error = '';
        const out = await fetchRange(r.from, r.to); if (!out) return;
        C.agenda = out; repaint();
    }
    // Semana y Día comparten el pedido de la semana (lunes a domingo); así pasar de un día a otro de la misma semana no vuelve a pedir nada
    async function loadWeek() {
        const from = wkStart(C.sel); const to = addDays(from, 6); C.error = '';
        const out = await fetchRange(from, to); if (!out) return;
        C.feed = out; repaint();
    }
    // Varios pedidos a la vez (Año: cuatro trimestres; Comparar: las semanas de los días elegidos). Todos van con el mismo número; si algo falla, se avisa con «Reintentar»
    async function loadMany(ranges, keep) {
        C.error = ''; const seq = ++C.seq;
        const outs = await Promise.all(ranges.map(([a, b]) => fetchRange(a, b, seq)));
        if (seq !== C.seq || outs.some((o) => !o)) return;
        C.feeds = (keep || []).concat(outs); repaint();
    }
    // Año: UN pedido al servidor con la cuenta de cada día (antes eran cuatro trimestres completos, que se cortaban a las 600 filas); lo último visto se guarda para cuando no hay internet
    const yKey = () => `cly.${phoneKey()}`;
    async function loadYear() {
        const y = C.ym.slice(0, 4); const seq = ++C.seq; C.error = '';
        try {
            const out = await H.api('GET', `/calendar/year?year=${y}&today=${todayStr()}&tz=${tzOff()}`);
            if (seq !== C.seq) return;
            C.offlineShown = false; C.allowed = out.allowed || ['events'];
            C.yr = { y, days: out.days && typeof out.days === 'object' ? out.days : {}, truncated: !!out.truncated };
            if (phoneKey()) { try { H.store.set(yKey(), JSON.stringify({ y, days: C.yr.days, allowed: C.allowed })); } catch { /* sin espacio: se sigue sin guardar lo visto */ } }
        } catch (e) {
            if (seq !== C.seq || bad(e, true)) return;
            let c = null; try { c = JSON.parse(H.store.get(yKey(), '') || 'null'); } catch { c = null; }
            if (c && c.y === y && c.days && typeof c.days === 'object') { C.offlineShown = true; C.allowed = Array.isArray(c.allowed) ? c.allowed : ['events']; C.yr = { y, days: c.days, truncated: false }; }
            else { C.error = e && e.code === 'OFFLINE' ? H.T('offline') : T('c_load_err'); C.yr = { y, days: {}, truncated: false, failed: true }; }
        }
        repaint();
    }
    const cmpWeeks = () => Array.from(new Set(C.cmpDays.map(wkStart))).sort();
    function loadCompare(fresh) {
        const keep = fresh ? [] : (C.feeds || []).filter((f) => !f.failed && cmpWeeks().includes(f.from));
        const missing = cmpWeeks().filter((w) => !keep.some((f) => f.from === w));
        if (!missing.length) { C.feeds = keep; repaint(); return Promise.resolve(); }
        return loadMany(missing.map((w) => [w, addDays(w, 6)]), keep);
    }
    // Lo que ya está bajado y cubre lo que pide la vista (la semana dentro del mes, el día dentro de la semana) se usa tal cual
    const has = (from, to) => !!C.feed && !C.feed.failed && C.feed.from <= from && C.feed.to >= to;
    const yearReady = () => !!C.yr && C.yr.y === C.ym.slice(0, 4);
    function covers() {
        if (C.cmp) return true;
        if (C.view === 'month') { const f = gridStart(C.ym); return has(f, addDays(f, 41)); }
        if (C.view === 'year') return yearReady() && !C.yr.failed;
        const f = wkStart(C.sel); return has(f, addDays(f, 6));
    }
    const loadView = (fresh) => (C.cmp ? loadCompare(fresh) : C.view === 'year' ? loadYear() : C.view === 'month' ? loadMonth() : loadWeek());
    const reload = () => { if (CH) CH.stale(); if (C.view !== 'year' || C.screen !== 'month') C.yr = null; /* la cuenta del Año ya no vale si algo cambió desde otra vista */ return C.screen === 'agenda' ? loadAgenda() : C.screen === 'month' ? loadView(true) : Promise.resolve(); };
    function goToday() { const t = todayStr(); C.ym = monthOf(t); C.sel = t; }
    // Después de cambiar de día, mes, año o vista: si ya se tiene lo necesario solo se pinta; si no, se vacía y se pide
    async function go() {
        if (covers()) { H.render(); return; }
        C.feed = null; C.feeds = []; H.render(); await loadView();
    }
    async function enter(day) {
        C.screen = 'month'; C.form = null; C.detail = null; C.feed = null; C.feeds = []; C.yr = null; C.cmp = false; C.cmpDays = []; C.agenda = null; C.error = ''; C.mode = 'next'; C.days = AGENDA_STEP; C.past = AGENDA_STEP; C.cache = null; goToday();
        if (day) { C.ym = monthOf(day); C.sel = day; } // «Abrir este día en el Calendario» (desde Actividad): ese día, en la vista Mes (la que tiene la tarjeta del día)
        loadQueue(); loadLayers(); loadViewPref(); if (day) C.view = 'month'; H.render();
        warmPrio(); await loadView(true); sync();
    }
    function open(day) { S.view = 'calendar'; S.modal = null; enter(typeof day === 'string' && parseDay(day) ? day : ''); window.scrollTo(0, 0); }
    function openDay(day) { if (!visible() || typeof day !== 'string' || !parseDay(day)) return false; open(day); return true; }
    const refilter = () => { if (S.view === 'calendar') H.render(); }; // cambiaron los tipos de Actividad: solo se vuelve a pintar (los datos ya están)
    const leave = () => { C.seq += 1; C.form = null; S.view = ''; S.modal = null; H.goUmbral(); };

    // ---- la cola de cambios sin internet ----
    function enqueue(item) {
        item.ts = Date.now();
        if (item.kind === 'save') {
            const same = C.queue.items.find((q) => q.kind === 'save' && q.uid === item.uid);
            if (same) { same.fields = { ...same.fields, ...item.fields }; same.ts = item.ts; saveQueue(); return; }
        } else { C.queue.items = C.queue.items.filter((q) => !(q.kind === 'save' && q.id && q.id === item.id)); }
        C.queue.items.push(item); saveQueue();
    }
    async function sync() {
        if (C.syncing || !visible() || !C.queue.items.length || offline()) return;
        C.syncing = true; let sent = 0;
        try {
            while (C.queue.items.length) {
                const it = C.queue.items[0];
                try {
                    if (it.kind === 'save') { if (it.id) await H.api('PUT', `/calendar/events/${it.id}`, it.fields); else await H.api('POST', '/calendar/events', { ...it.fields, uid: it.uid }); }
                    else await H.api('DELETE', `/calendar/events/${it.id}`);
                    C.queue.items.shift(); sent += 1; saveQueue();
                } catch (e) {
                    if (e && (e.code === 'OFFLINE' || e.code === 'CALENDAR_OFF' || e.code === 'UNAUTHENTICATED' || e.code === 'SESSION_LOCKED' || e.code === 'MUST_CHANGE_PIN' || e.code === 'RATE_LIMIT')) { if (e.code !== 'OFFLINE' && e.code !== 'RATE_LIMIT') bad(e, true); break; }
                    if (e && e.code === 'NOT_FOUND' && it.kind === 'del') { C.queue.items.shift(); saveQueue(); continue; } // el evento ya no está: no hay nada que borrar
                    C.queue.failed.push({ ...it, code: (e && e.code) || 'ERROR' }); C.queue.items.shift(); saveQueue();
                }
            }
        } finally { C.syncing = false; }
        if (sent && visible() && S.view === 'calendar') await reload();
    }
    const pendingCount = () => { loadQueue(); return C.queue.items.length; };

    // ---- pantallas ----
    function banners() {
        let html = '';
        if (offline() || C.offlineShown) html += `<p class="mi-note" role="status">${esc(T('c_offline'))}</p>`;
        const n = C.queue.items.length;
        if (n) html += `<section class="mi-card cl-pending"><h3>${esc(T('c_pending', { n }))}</h3><p class="mi-muted" style="margin:0">${esc(T('c_pending_hint'))}</p><button type="button" class="mi-btn small ghost" data-act="cal-queue-ask">${esc(T('c_pending_discard'))}</button></section>`;
        const f = C.queue.failed.length;
        if (f) html += `<section class="mi-card cl-pending"><h3>${esc(T('c_failed', { n: f }))}</h3><p class="mi-muted" style="margin:0">${esc(T('c_failed_hint'))}</p><p class="mi-err" role="alert" style="margin:0">${esc(err({ code: C.queue.failed[0].code }))}</p><button type="button" class="mi-btn small ghost" data-act="cal-failed-discard">${esc(T('c_failed_discard'))}</button></section>`;
        return html;
    }
    const seg = (act, items, label) => `<div class="cl-seg" role="group" aria-label="${esc(label)}">${items.map(([v, text, on]) => `<button type="button" class="${on ? 'on' : ''}" data-act="${act}" data-value="${v}" aria-pressed="${on ? 'true' : 'false'}"><span>${esc(text)}</span></button>`).join('')}</div>`;

    // Lo que se ve en una cuadrícula o agenda: lo que trajo el servidor + lo pendiente, solo de las capas encendidas
    // Los filtros (Daniel, 2026-12-19) solo esconden filas aquí, nunca borran nada y no tocan el servidor: «Con aviso» = eventos con «Avisarme antes»; «Con enlace» = lo que al tocarlo te lleva a otro servicio (Notas, Finanzas, Facturas, Préstamos o la tarjeta de un servicio en «Lo que pasó»)
    const FILTERS = ['all', 'remind', 'link'];
    const matchesFilter = (it) => (C.filter === 'remind' ? it.layer === 'events' && REMINDS.includes(it.remind) : C.filter === 'link' ? it.layer === 'notes' || !!goAttrs(it) : true);
    const visibleItems = (feed) => (feed ? overlay(feed.items, feed.from, feed.to).filter(shown).filter(matchesFilter) : []);
    // «Actividad · N»: abre la hoja de filtros de la Actividad (los mismos de la pestaña Actividad); N = lo que hay en lo que se ve
    function actCount() {
        const feeds = C.screen === 'agenda' ? [C.agenda] : (C.cmp || C.view === 'year' ? C.feeds : [C.feed]);
        return feeds.filter(Boolean).reduce((sum, f) => sum + (f.items || []).filter((it) => it.layer === 'activity' && shown(it)).length, 0);
    }
    function actChip() {
        const a = act(); if (!C.layers.activity || !a || !a.filters) return '';
        const n = actCount(); const f = a.filters; const touched = f.activeCount(f.get('cal')) > 0;
        return `<button type="button" class="cl-chip cl-actchip${touched ? ' on' : ''}" data-act="act-f-open" data-ctx="cal" aria-haspopup="dialog"><i class="cl-ringd" aria-hidden="true"></i>${esc(n ? T('c_act_chip', { n }) : T('c_act_chip0'))}</button>`;
    }
    const filterBar = () => `<div class="cl-fl" role="group" aria-label="${esc(T('c_fl_aria'))}">${FILTERS.map((v) => `<button type="button" class="cl-chip${C.filter === v ? ' on' : ''}" data-act="cal-filter" data-value="${v}" aria-pressed="${C.filter === v ? 'true' : 'false'}">${esc(T(`c_fl_${v}`))}</button>`).join('')}${actChip()}</div>`;
    // Un evento de varios días ocupa cada uno de sus días dentro del rango
    function byDay(items, from, to) {
        const map = {};
        items.forEach((it) => { const a = it.day < from ? from : it.day; const b = lastDay(it) > to ? to : lastDay(it); for (let d = a; d <= b; d = addDays(d, 1)) (map[d] = map[d] || []).push(it); });
        return map;
    }
    function itemTime(it) {
        if (it.layer === 'events' || it.time) {
            if (it.endDay && it.endDay !== it.day) return T('c_multi', { a: `${fmtDay(it.day)}${it.time ? ` ${fmtClock(it.time)}` : ''}`, b: `${fmtDay(it.endDay)}${it.endTime ? ` ${fmtClock(it.endTime)}` : ''}` });
            if (it.time) return `${fmtClock(it.time)}${it.endTime ? ` – ${fmtClock(it.endTime)}` : ''}`;
            return it.layer === 'events' ? T('c_all_day') : '';
        }
        if (it.endDay && it.endDay !== it.day) return T('c_multi', { a: fmtDay(it.day), b: fmtDay(it.endDay) });
        return '';
    }
    // Cada fila de otro servicio abre ese servicio con su propio botón «Abrir» (los mismos data-act de la app): así la ayuda y el árbol de accesos siguen mandando
    const goTarget = (it) => {
        const needsConsent = !!(S.me && S.me.spaces && S.me.spaces.needsConsent);
        const byLayer = { finance: { act: 'fin-open' }, invoices: { act: 'inv-open' }, loans: { act: 'svc-open', svc: 'loan' }, advances: { act: 'svc-open', svc: 'loan' } };
        const byCat = { fin: { act: 'fin-open' }, inv: { act: 'inv-open' }, adv: { act: 'svc-open', svc: 'loan' }, loan: { act: 'svc-open', svc: 'loan' }, opp: { act: 'svc-open', svc: 'opp' }, notes: { act: 'nt-open' }, tips: { act: 'tp-open' }, conn: { act: 'conn-open' }, space: { act: needsConsent ? 'svc-consent' : 'sp-open' }, learn: { act: 'svc-open', svc: 'learn' }, chk: { act: 'chk-open' }, trn: { act: 'tr-open' } };
        return (it.layer === 'activity' ? byCat[it.cat] : byLayer[it.layer]) || null;
    };
    const goAttrs = (it) => { const t = goTarget(it); return t ? `data-act="${t.act}"${t.svc ? ` data-svc="${t.svc}"` : ''}` : ''; };
    // Cada cosa que se puede tocar guarda su ficha aquí mientras se pinta; el botón lleva solo el número (data-ref) y «Ver el detalle» la recupera (nada de datos dentro del HTML)
    const refOf = (it) => { C.refs.push(it); return C.refs.length - 1; };
    const detailAttrs = (it) => `data-act="cal-detail" data-ref="${refOf(it)}"`;
    const actText = (it) => (act() ? act().describeCal(it) : { title: T('c_layer_activity'), detail: '', chip: null, src: '', typeName: '' }); // lo mismo que dice la pestaña Actividad
    const rowTitle = (it) => (it.kind === 'invoice' ? (it.count === 1 ? T('c_t_invoice1') : T('c_t_invoice', { n: it.count || 0 })) : it.kind === 'loan_due' ? T('c_t_loan_due', { n: it.n || 1, of: it.of || 1 }) : it.kind === 'advance' ? T(it.done ? 'c_t_advance_done' : 'c_t_advance')
        : it.layer === 'activity' ? actText(it).title : it.title);
    const rowLabel = (it) => (it.layer === 'activity' ? actText(it).src : it.kind === 'loan_due' ? (it.title || T('c_k_loan_due')) : it.layer === 'events' ? '' : kindLabel(it));
    const kindLabel = (it) => (it.kind === 'step' ? T('c_step_of', { p: it.parent || '…' }) : it.kind === 'stepdone' ? (it.parent ? T('c_step_of', { p: it.parent }) : T('c_k_stepdone')) : it.kind === 'done' ? T('c_k_done') : T(`c_k_${it.kind}`) !== `c_k_${it.kind}` ? T(`c_k_${it.kind}`) : '');
    // ---- «¿Qué tan importante es?» (2026-12-22): cada evento y nota con fecha lleva el MISMO ícono y la MISMA palabra que en el Inicio (nunca solo color). La que vale la calcula Inicio (mi-home.js): el «⋮» > lo que se puso al crearlo > la automática. ----
    const PRIO = () => window.MiPrio || null;
    const lvlOf = (it) => { const h = H.home && H.home(); return h && h.levelOfItem ? h.levelOfItem(it) : null; };
    const lvCls = (lv) => (lv === 'urgent' ? 'u' : lv === 'important' ? 'i' : 'n');
    const lvWord = (lv) => T(`c_imp_${lv}`);
    const lvIcon = (lv) => { const p = PRIO(); return p && p.ICON && p.ICON[lv] ? p.ICON[lv] : ''; };
    const impWord = (it) => { const lv = lvlOf(it); return lv ? lvWord(lv) : ''; };
    const impTag = (it) => { const lv = lvlOf(it); return lv ? `<span class="cl-t cl-pr ${lvCls(lv)}">${lvIcon(lv)}${esc(lvWord(lv))}</span>` : ''; };
    const impIcon = (it) => { const lv = lvlOf(it); return lv ? `<i class="cl-pi ${lvCls(lv)}" aria-hidden="true">${lvIcon(lv)}</i>` : ''; };
    // Inicio guarda las elecciones del «⋮»: se piden una vez por minuto y, si cambiaron, el Calendario se vuelve a pintar
    function warmPrio() { const h = H.home && H.home(); if (!h || !h.warmMarks) return; h.warmMarks().then((ch) => { if (ch && visible() && S.view === 'calendar') H.render(); }).catch(() => {}); }
    function itemRow(it) {
        const col = itemColor(it); const when = itemTime(it); const label = rowLabel(it); const late = !it.done && it.layer !== 'events' && it.layer !== 'notes' && it.layer !== 'activity' && lastDay(it) < todayStr();
        const meta = [when].filter(Boolean).map((t) => `<span class="cl-t">${ICON_CLOCK}${esc(t)}</span>`).join('') + impTag(it)
            + (it.place ? `<span class="cl-t">${ICON_PLACE}${esc(it.place)}</span>` : '') + (it.layer === 'events' && REMINDS.includes(it.remind) ? `<span class="cl-t">${ICON_BELL}${esc(T(`c_rs_${it.remind}`))}</span>` : '') + (label ? `<span class="cl-t k">${esc(label)}</span>` : '') + (late ? `<span class="nt-tag late">${esc(T('c_late'))}</span>` : '') + (it.pending ? `<span class="nt-tag">${esc(T('c_pending_tag'))}</span>` : '');
        const body = `<i class="cl-bar" style="--cc:${esc(col)}" aria-hidden="true"></i><span class="cl-main"><b>${it.layer !== 'activity' && (isDoneKind(it) || it.done) ? `<i class="cl-ok" aria-hidden="true">${ICON_CHECK}</i>` : ''}${esc(rowTitle(it) || '—')}</b><span class="cl-meta">${meta}</span></span>`;
        // Toda fila abre su DETALLE (2026-12-22); desde ahí se edita, se abre Notas o el otro servicio
        return `<button type="button" class="cl-row" ${detailAttrs(it)} aria-label="${esc([rowTitle(it) || it.title || '—', impWord(it), T('c_detail_open')].filter(Boolean).join('. '))}">${body}<span class="cl-go">${ICON_CHEV_R}</span></button>`;
    }
    // Las cosas de UN día, en sus tres bloques: mis eventos, lo de Notas y lo que pasó
    function dayList(list, day, today) {
        if (!list.length) return `<p class="mi-muted cl-empty">${esc(T(C.filter === 'all' ? 'c_day_empty' : 'c_fl_empty'))}</p>`;
        const early = (a, b) => (a.time || '').localeCompare(b.time || ''); // lo de todo el día primero, luego por hora
        const ev = list.filter((i) => i.layer === 'events').sort(early); const nt = list.filter((i) => i.layer === 'notes' && !isDoneKind(i)).sort(early); const sv = list.filter((i) => i.layer !== 'events' && i.layer !== 'notes' && !isDoneKind(i)); const dn = list.filter((i) => i.layer !== 'events' && i.layer !== 'activity' && isDoneKind(i)).sort(early); const ac = list.filter((i) => i.layer === 'activity').sort((x, y) => (y.time || '').localeCompare(x.time || '')); // lo terminado en Notas y, aparte, la Actividad (lo más nuevo arriba)
        const sec = (h, rows) => (rows.length ? `<h3 class="cl-h">${esc(h)}</h3><div class="cl-list">${rows.map((i) => itemRow(i)).join('')}</div>` : '');
        return `${sec(T('c_sec_events'), ev)}${sec(T('c_sec_notes'), nt)}${sec(T('c_sec_services'), sv)}${sec(T('c_sec_done'), dn)}${actSec(ac, day)}`;
    }
    // «Actividad · lo que pasó» de un día (sin montos) y el botón que abre ese mismo día en la pestaña Actividad
    function actSec(rows, day) {
        if (!rows.length) return '';
        const a = act(); const link = a && a.openDay ? `<button type="button" class="mi-btn small ghost block cl-actall" data-act="cal-act-all" data-day="${esc(day)}">${ICON_NOTE}<span>${esc(T('c_act_all'))}</span></button>` : '';
        return `<h3 class="cl-h cl-h-act"><i class="cl-ringd" aria-hidden="true"></i>${esc(T('c_sec_act'))} <em>${esc(T('c_act_nomoney'))}</em></h3><div class="cl-list">${rows.map((i) => itemRow(i)).join('')}</div>${link}`;
    }
    function dayPanel(map, today) {
        const day = C.sel; const rel = relDay(day, today);
        return `<section class="mi-card cl-day" aria-live="polite"><div class="cl-day-h"><h2>${esc(fmtLong(day))}</h2>${rel ? `<span class="cl-pill">${esc(rel)}</span>` : ''}<button type="button" class="mi-btn small ghost cl-opend" data-act="cal-open-day" data-day="${esc(day)}">${esc(T('c_open_day'))}</button></div>${dayList(map[day] || [], day, today)}<button type="button" class="mi-btn ghost block cl-addday" data-act="cal-add-day" data-day="${esc(day)}">${ICON_PLUS}<span>${esc(T('c_addday'))}</span></button></section>`;
    }
    function monthGrid(map, today, from) {
        const wd = weekdays(); const ymSel = C.ym;
        const head = wd.map((w) => `<span class="cl-wd" aria-hidden="true">${esc(w)}</span>`).join('');
        let cells = '';
        for (let i = 0; i < 42; i += 1) {
            const d = addDays(from, i); const list = map[d] || []; const out = monthOf(d) !== ymSel; const n = list.length;
            const colors = []; const rings = []; let nEv = 0; let nUrg = 0; list.forEach((it) => { if (lvlOf(it) === 'urgent') nUrg += 1; const c = itemColor(it); const arr = it.layer === 'activity' ? rings : colors; if (it.layer !== 'activity') nEv += 1; if (!arr.includes(c)) arr.push(c); });
            const dots = colors.slice(0, 3).map((c) => `<i style="--cc:${esc(c)}"></i>`).join('') + (nEv > 3 ? '<em>+</em>' : '') + (rings.length ? `<span class="cl-rings">${rings.slice(0, 3).map((c) => `<i class="ring" style="--cc:${esc(c)}"></i>`).join('')}</span>` : '');
            const label = `${fmtLong(d)}: ${n === 0 ? T('c_cnt0') : n === 1 ? T('c_cnt1') : T('c_cnt', { n })}${nUrg ? `, ${T(nUrg === 1 ? 'c_urg1' : 'c_urg', { n: nUrg })}` : ''}`;
            cells += `<button type="button" class="cl-cell${out ? ' out' : ''}${d === today ? ' today' : ''}${d === C.sel ? ' sel' : ''}" data-act="cal-day" data-day="${d}" aria-pressed="${d === C.sel ? 'true' : 'false'}"${d === today ? ' aria-current="date"' : ''} aria-label="${esc(label)}"><b>${Number(d.slice(8, 10))}</b>${nUrg ? `<span class="cl-pu" aria-hidden="true">${lvIcon('urgent')}</span>` : ''}<span class="cl-dots" aria-hidden="true">${dots}</span></button>`;
        }
        return `<div class="cl-grid" role="group" aria-label="${esc(T('c_grid_aria'))}">${head}${cells}</div>`;
    }
    // ---- el Calendario: Año · Mes · Semana · Día (y, dentro de Día, «Comparar días») ----
    // Lo que se muestra mientras carga o si falló (con «Reintentar»); si ya hay datos, vacío
    const feedState = (ready, failed) => (!ready ? `<p class="mi-muted" role="status">${esc(T('c_loading'))}</p>` : failed ? `<section class="mi-card"><p class="mi-err" role="alert" style="margin:0">${esc(C.error)}</p><button type="button" class="mi-btn small ghost" data-act="cal-retry">${esc(T('c_retry'))}</button></section>` : '');
    const truncNote = (list) => (list.some((f) => f && f.truncated) ? `<p class="mi-muted">${esc(T('c_truncated'))}</p>` : '');
    // Lo de varios pedidos junto, por día (cada pedido recorta sus propios días; así lo repetido entre dos pedidos no se cuenta doble)
    function dayMap(feeds) {
        const map = {};
        feeds.forEach((f) => { const m = byDay(visibleItems(f), f.from, f.to); Object.keys(m).forEach((d) => { map[d] = m[d]; }); });
        return map;
    }
    const viewSel = () => `<div class="cl-seg cl-vsel" role="group" aria-label="${esc(T('c_views_aria'))}">${VIEWS.map((v) => `<button type="button" class="${C.view === v ? 'on' : ''}" data-act="cal-view" data-value="${v}" aria-pressed="${C.view === v ? 'true' : 'false'}"><span>${esc(T(`c_v_${v}`))}</span></button>`).join('')}</div>`;
    function periodBar() {
        const v = C.view; const title = v === 'year' ? C.ym.slice(0, 4) : v === 'month' ? fmtMonth(C.ym) : v === 'week' ? fmtWeek(wkStart(C.sel)) : fmtLong(C.sel);
        const prev = v === 'month' ? 'c_prev' : `c_prev_${v}`; const next = v === 'month' ? 'c_next' : `c_next_${v}`;
        return `<div class="cl-mbar" role="group" aria-label="${esc(T('c_month_aria'))}"><button type="button" class="mi-icon-btn" data-act="cal-prev" aria-label="${esc(T(prev))}">${ICON_CHEV_L}</button><h1 id="mi-cal-mname">${esc(title)}</h1><button type="button" class="mi-icon-btn" data-act="cal-next" aria-label="${esc(T(next))}">${ICON_CHEV_R}</button><button type="button" class="mi-btn small ghost" data-act="cal-today">${esc(T('c_today'))}</button></div>`;
    }
    function monthBody(today) {
        const from = gridStart(C.ym);
        const st = feedState(!!C.feed, !!(C.feed && C.feed.failed)); if (st) return st;
        const map = byDay(visibleItems(C.feed), C.feed.from, C.feed.to);
        return `${monthGrid(map, today, from)}<div id="mi-cal-day">${dayPanel(map, today)}</div>${truncNote([C.feed])}`;
    }

    // Año (2026-12-22): la cuenta de cosas por día viene del servidor (sin tope de filas ni títulos); aquí se aplican las capas encendidas y los tipos y servicios de Actividad. Más cosas = día más marcado (relleno, número y, de 4 en adelante, aro)
    const YEAR_LAYERS = ['events', 'notes', 'finance', 'invoices', 'loans', 'advances'];
    const actFilter = () => { const a = act(); return a && a.filters && typeof a.filters.get === 'function' ? a.filters.get('cal') : null; };
    function actYearN(map) {
        const f = actFilter(); let n = 0;
        Object.keys(map).forEach((k) => { const [type, svc] = k.split(':'); if (f && (!f.types.includes(type) || (type === 'sv' && svc && f.svcs.length && !f.svcs.includes(svc)))) return; n += map[k]; });
        return n;
    }
    function yearCount(day) {
        const row = C.yr && C.yr.days ? C.yr.days[day] : null; if (!row) return 0;
        let n = 0; YEAR_LAYERS.forEach((l) => { if (row[l] && C.layers[l] && (l === 'events' || C.allowed.includes(l))) n += row[l]; });
        if (row.act && C.layers.activity && C.allowed.includes('activity') && act()) n += actYearN(row.act);
        return n;
    }
    const level = (n) => (n >= 7 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0);
    // Cada mes es un cuadro: su nombre (con el total) abre el mes; los números de los días, en pantallas anchas, abren ese día
    function miniMonth(ym, today) {
        const first = parseDay(`${ym}-01`); const lead = (first.getDay() + 6) % 7; const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        let cells = '<i class="cl-md e"></i>'.repeat(lead); let days = 0; let total = 0;
        for (let d = 1; d <= n; d += 1) {
            const iso = `${ym}-${pad2(d)}`; const c = yearCount(iso); if (c) { days += 1; total += c; }
            cells += `<span class="cl-md l${level(c)}${iso === today ? ' today' : ''}" data-act="cal-day-open" data-day="${iso}">${d}</span>`;
        }
        const name = cap(first.toLocaleDateString(H.locale(), { month: 'long' }));
        const sum = total === 0 ? T('c_year_none') : total === 1 ? T('c_year_sum1') : T('c_year_sum', { n: total, d: days });
        return `<div class="cl-ym${ym === monthOf(today) ? ' cur' : ''}"><button type="button" class="cl-ymh" data-act="cal-ym" data-ym="${ym}" aria-label="${esc(`${name} ${ym.slice(0, 4)}: ${sum}`)}"><b>${esc(name)}</b><span class="cl-ymn${total ? ' has' : ''}" aria-hidden="true">${total ? `${ICON_DOT}${total}` : '·'}</span></button><span class="cl-mini" aria-hidden="true">${cells}</span></div>`;
    }
    function yearBody(today) {
        const ready = yearReady(); const failed = ready && !!C.yr.failed; const st = feedState(ready, failed); if (st) return st;
        const y = C.ym.slice(0, 4); const f = actFilter();
        const advanced = C.filter !== 'all' || !!(f && (f.q || f.st));
        const legend = `<div class="cl-yl" role="group" aria-label="${esc(T('c_year_legend_aria'))}"><span>${esc(T('c_year_legend'))}</span>${[[1, '1'], [2, '2–3'], [3, '4–6'], [4, '7+']].map(([l, t]) => `<span class="cl-yl-i"><i class="cl-md l${l}" aria-hidden="true"></i><b>${t}</b></span>`).join('')}</div>`;
        const notes = (advanced ? `<p class="mi-muted cl-hint">${esc(T('c_year_note'))}</p>` : '') + (C.yr.truncated ? `<p class="mi-muted cl-hint">${esc(T('c_year_trunc'))}</p>` : '');
        return `<section class="cl-yr" role="group" aria-label="${esc(T('c_year_aria'))}">${Array.from({ length: 12 }, (_, i) => miniMonth(`${y}-${pad2(i + 1)}`, today)).join('')}</section>${legend}${notes}`;
    }

    // Lo de UN día para las cuadrículas de horas: «todo el día» (varios días o sin hora), lo que tiene hora, y «lo que pasó» (terminado / actividad, que no es un horario)
    function dayParts(list) {
        const allDay = []; const timed = []; const done = []; const marks = [];
        list.forEach((it) => {
            if (it.layer === 'activity' && toMin(it.time) !== null) marks.push(it); // lo que pasó, con su hora: una marca chiquita en la cuadrícula (y también en «Lo que pasó» de abajo)
            if (isDoneKind(it)) done.push(it); else if (toMin(it.time) === null || (it.endDay && it.endDay !== it.day)) allDay.push(it); else timed.push(it);
        });
        const byTime = (a, b) => toMin(a.time) - toMin(b.time) || String(a.title).localeCompare(String(b.title));
        return { allDay, timed: timed.sort(byTime), done, marks: marks.sort((a, b) => toMin(a.time) - toMin(b.time)) };
    }
    // Lo que pasa al tocar un bloque: lo mismo que la fila de la lista (editar el evento, abrir Notas o el otro servicio)
    function actAttrs(it) { return detailAttrs(it); } // al tocar un bloque se abre el detalle (2026-12-22)
    function tile(it, cls, style, inner, label) {
        const a = actAttrs(it);
        return a ? `<button type="button" class="${cls}" style="${esc(style)}" ${a} aria-label="${esc(label)}">${inner}</button>` : `<div class="${cls}" style="${esc(style)}" role="group" aria-label="${esc(label)}">${inner}</div>`;
    }
    const tileLabel = (it) => [rowTitle(it) || '—', itemTime(it), it.place, impWord(it), T('c_detail_open')].filter(Boolean).join('. ');
    // Los bloques con hora de un día, acomodados en carriles cuando se empalman (sin hora de fin ocupan una hora)
    function placeBlocks(timed) {
        const list = timed.map((it) => { const s = toMin(it.time); let e = toMin(it.endTime); if (e === null || e <= s) e = s + 60; return { it, s, e: Math.min(e, 1440), lane: 0, lanes: 1 }; }).sort((a, b) => a.s - b.s || b.e - a.e);
        let cluster = []; let clusterEnd = -1;
        const flush = () => { const n = Math.max(...cluster.map((c) => c.lane)) + 1; cluster.forEach((c) => { c.lanes = n; }); cluster = []; clusterEnd = -1; };
        list.forEach((c) => {
            if (cluster.length && c.s >= clusterEnd) flush();
            const used = cluster.filter((o) => o.e > c.s).map((o) => o.lane); let lane = 0; while (used.includes(lane)) lane += 1;
            c.lane = lane; cluster.push(c); clusterEnd = Math.max(clusterEnd, c.e);
        });
        if (cluster.length) flush();
        return list;
    }
    function blockHtml(c, first, px, mode) {
        const it = c.it; const col = itemColor(it);
        const style = `top:${((c.s - first * 60) / 60 * px).toFixed(1)}px;height:${Math.max((c.e - c.s) / 60 * px, 20).toFixed(1)}px;left:${(c.lane / c.lanes * 100).toFixed(2)}%;width:${(100 / c.lanes).toFixed(2)}%;--cc:${col}`;
        const when = mode === 'day' ? itemTime(it) : fmtClock(it.time);
        const inner = `<b>${impIcon(it)}${esc(rowTitle(it) || '—')}</b><small class="t">${esc(when)}</small>${it.place ? `<small class="p">${esc(it.place)}</small>` : ''}`;
        return tile(it, `cl-blk${c.lanes > 1 ? ' nar' : ''}`, style, inner, tileLabel(it));
    }
    // La franja «todo el día» de una columna: en la semana caben dos y el resto va en «+N» (que abre el día)
    function allDayHtml(items, day, firstDay, mode) {
        const lim = mode === 'week' ? 2 : 99; const rows = items.slice(0, lim).map((it) => {
            const cont = mode === 'week' && it.day < day && day !== firstDay;
            return tile(it, `cl-ad${cont ? ' cont' : ''}`, `--cc:${itemColor(it)}`, `<span>${impIcon(it)}${esc(rowTitle(it) || '—')}</span>`, tileLabel(it));
        }).join('');
        return rows + (items.length > lim ? `<button type="button" class="cl-adm" data-act="cal-open-day" data-day="${esc(day)}" aria-label="${esc(`${fmtLong(day)}: ${T('c_cnt', { n: items.length })}`)}">${esc(T('c_more_n', { n: items.length - lim }))}</button>` : '');
    }
    // La cuadrícula de horas (mode: 'week' siete días, 'day' un día grande, 'cmp' los días que se comparan)
    function timeGrid(days, map, today, mode) {
        const px = mode === 'week' ? 40 : mode === 'cmp' ? 38 : 46; const parts = days.map((d) => dayParts(map[d] || [])); // la hora de Semana mide 40 px para que tocar una hora vacía sea cómodo (antes 34)
        let first = HOUR_FIRST; parts.forEach((p) => { p.timed.forEach((it) => { first = Math.min(first, Math.floor(toMin(it.time) / 60)); }); p.marks.forEach((it) => { first = Math.min(first, Math.max(MARK_FIRST, Math.floor(toMin(it.time) / 60))); }); });
        const rows = 24 - first; const multiMonth = new Set(days.map(monthOf)).size > 1;
        const head = mode === 'day' ? '' : `<div class="cl-tg-h"><span class="cl-gut"></span>${days.map((d) => {
            const inner = `<small>${esc(wdShort(d))}${mode === 'cmp' && multiMonth ? ` ${esc(monShort(d))}` : ''}</small><b>${Number(d.slice(8, 10))}</b>`; const cls = `cl-th${d === today ? ' today' : ''}`;
            return mode === 'week' ? `<button type="button" class="${cls}" data-act="cal-open-day" data-day="${d}" aria-label="${esc(fmtLong(d))}">${inner}</button>` : `<div class="${cls}" role="group" aria-label="${esc(fmtLong(d))}">${inner}</div>`;
        }).join('')}</div>`;
        const ad = parts.some((p) => p.allDay.length) ? `<div class="cl-tg-ad"><span class="cl-gut cl-gl">${esc(T('c_allday_lbl'))}</span>${days.map((d, i) => `<div class="cl-adc">${allDayHtml(parts[i].allDay, d, days[0], mode)}</div>`).join('')}</div>` : '';
        const labels = Array.from({ length: 24 - first }, (_, i) => `<span style="top:${i * px}px">${esc(new Date(2000, 0, 1, first + i).toLocaleTimeString(H.locale(), { hour: 'numeric' }))}</span>`).join(''); // «7 a.m.» / «7 AM»: igual que las horas de los eventos
        const nowM = (() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); })();
        const cols = days.map((d, i) => {
            const blocks = placeBlocks(parts[i].timed).map((c) => blockHtml(c, first, px, mode)).join('');
            const now = d === today && nowM >= first * 60 ? `<i class="cl-now" style="top:${((nowM - first * 60) / 60 * px).toFixed(1)}px" aria-hidden="true"></i>` : '';
            const slots = mode === 'cmp' ? '' : `<div class="cl-slots" aria-hidden="true">${Array.from({ length: rows }, (_, k) => `<div class="cl-slot" data-act="cal-slot" data-day="${d}" data-h="${first + k}"></div>`).join('')}</div>`; // cada hora vacía se puede tocar para agregar un evento ahí
            return `<div class="cl-tc${d === today ? ' today' : ''}" role="group" aria-label="${esc(fmtLong(d))}">${slots}${blocks}${marksHtml(parts[i].marks, first, px, mode === 'week' ? 1 : 5)}${now}</div>`;
        }).join('');
        return `<section class="cl-tg cl-tg-${mode}" style="--n:${days.length};--hp:${px}px;--rows:${rows}" data-n="${days.length}" aria-label="${esc(T('c_hours_aria'))}">${head}${ad}<div class="cl-tg-b"><div class="cl-hrs" aria-hidden="true">${labels}</div>${cols}</div></section>${parts.some((p) => p.marks.length) ? `<p class="mi-muted cl-hint cl-mk-hint"><i class="cl-mk-demo" aria-hidden="true"></i>${esc(T('c_marks_hint'))}</p>` : ''}`;
    }
    // Lo que pasó en ese día (Actividad) como marcas chiquitas en su hora, pegadas al borde derecho; si dos caen casi juntas, la segunda se corre a un lado. Antes de las 6:00 se pegan arriba (su hora exacta está en el detalle)
    function marksHtml(marks, first, px, maxLane) {
        if (!marks.length) return '';
        const lanes = [];
        return marks.slice(0, 60).map((it) => {
            const top = (Math.max(toMin(it.time), first * 60) - first * 60) / 60 * px;
            let lane = 0; while (lane < maxLane && lanes[lane] !== undefined && top - lanes[lane] < 15) lane += 1;
            lanes[lane] = top;
            return `<button type="button" class="cl-mk" style="top:${top.toFixed(1)}px;right:${(2 + lane * 16)}px;--cc:${esc(itemColor(it))}" ${detailAttrs(it)} aria-label="${esc(T('c_mark_aria', { t: rowTitle(it) || '—', h: fmtClock(it.time) }))}"></button>`;
        }).join('');
    }
    function weekBody(today) {
        const from = wkStart(C.sel); const ok = has(from, addDays(from, 6)); const st = feedState(ok || !!(C.feed && C.feed.failed), !ok && !!(C.feed && C.feed.failed)); if (st) return st;
        const map = dayMap([C.feed]); const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
        return `<p class="mi-muted cl-hint">${esc(T('c_slot_hint'))}</p><div role="group" aria-label="${esc(T('c_week_aria'))}">${timeGrid(days, map, today, 'week')}</div>${truncNote([C.feed])}`;
    }
    // Día: la semana arriba para saltar de día, la franja «todo el día», las horas con bloques grandes y, abajo, «Lo que pasó»
    function dayBody(today) {
        const from = wkStart(C.sel); const ok = has(from, addDays(from, 6)); const st = feedState(ok || !!(C.feed && C.feed.failed), !ok && !!(C.feed && C.feed.failed)); if (st) return st;
        const map = dayMap([C.feed]);
        const strip = `<div class="cl-ws" role="group" aria-label="${esc(T('c_week_aria'))}">${Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i); const n = (map[d] || []).length; return `<button type="button" class="cl-wsd${d === C.sel ? ' on' : ''}${d === today ? ' today' : ''}" data-act="cal-open-day" data-day="${d}" aria-pressed="${d === C.sel ? 'true' : 'false'}" aria-label="${esc(`${fmtLong(d)}: ${n === 0 ? T('c_cnt0') : n === 1 ? T('c_cnt1') : T('c_cnt', { n })}`)}"><small>${esc(wdShort(d))}</small><b>${Number(d.slice(8, 10))}</b><i class="${n ? 'has' : ''}" aria-hidden="true"></i></button>`; }).join('')}</div>`;
        const list = map[C.sel] || []; const parts = dayParts(list);
        const cmpBtn = `<div class="cl-dv-top"><p class="mi-muted cl-hint">${esc(T('c_slot_hint'))}</p><button type="button" class="mi-btn small ghost" data-act="cal-cmp-start">${ICON_COMPARE}<span>${esc(T('c_cmp_btn'))}</span></button></div>`;
        const empty = list.length ? '' : `<p class="mi-muted cl-empty">${esc(T(C.filter === 'all' ? 'c_day_empty' : 'c_fl_empty'))}</p>`;
        const doneRows = parts.done.filter((i) => i.layer !== 'activity'); const actRows = parts.done.filter((i) => i.layer === 'activity').sort((x, y) => (y.time || '').localeCompare(x.time || ''));
        const done = (doneRows.length ? `<h3 class="cl-h">${esc(T('c_sec_done'))}</h3><div class="cl-list">${doneRows.map((i) => itemRow(i)).join('')}</div>` : '') + actSec(actRows, C.sel);
        return `${strip}${cmpBtn}${empty}${timeGrid([C.sel], map, today, 'day')}${done}${truncNote([C.feed])}`;
    }

    // Comparar días: de 2 a 5 días lado a lado (pueden ser de semanas distintas), cada uno con sus horas
    const chipDay = (iso, withMonth) => `${wdShort(iso)} ${Number(iso.slice(8, 10))}${withMonth ? ` ${monShort(iso)}` : ''}`;
    function cmpHead() {
        const n = C.cmpDays.length; const multi = new Set(C.cmpDays.map(monthOf)).size > 1;
        const chips = C.cmpDays.map((d) => `<span class="cl-ch"><span>${esc(chipDay(d, multi))}</span>${n > CMP_MIN ? `<button type="button" class="cl-ch-x" data-act="cal-cmp-rm" data-day="${d}" aria-label="${esc(T('c_cmp_rm', { day: fmtLong(d) }))}">${ICON_X}</button>` : ''}</span>`).join('');
        const add = n < CMP_MAX ? `<span class="cl-ch-add"><button type="button" class="cl-chip" data-act="cal-cmp-pick" aria-label="${esc(T('c_cmp_add_aria'))}">${esc(T('c_cmp_add'))}</button><input type="date" id="mi-cal-cmp-add" class="cl-hid" tabindex="-1" aria-hidden="true"></span>` : `<span class="cl-ch cl-ch-max">${esc(T('c_cmp_max'))}</span>`;
        return `<section class="cl-cmph"><div class="cl-cmpt"><h2>${esc(T('c_cmp_title', { n }))}</h2><button type="button" class="mi-btn small ghost" data-act="cal-cmp-exit">${esc(T('c_cmp_exit'))}</button></div><div class="cl-chs" role="group" aria-label="${esc(T('c_cmp_aria'))}">${chips}${add}</div><p class="mi-muted cl-hint">${esc(T('c_cmp_hint'))}</p></section>`;
    }
    function compareBody(today) {
        const weeks = cmpWeeks(); const ready = weeks.every((w) => C.feeds.some((f) => f.from === w));
        const failed = C.feeds.some((f) => f.failed && weeks.includes(f.from)); const st = feedState(ready || failed, failed);
        const map = dayMap(C.feeds.filter((f) => weeks.includes(f.from)));
        return `${cmpHead()}${st || timeGrid(C.cmpDays, map, today, 'cmp')}${truncNote(C.feeds)}`;
    }

    function calView() {
        const today = todayStr(); const v = C.cmp ? 'cmp' : C.view;
        const body = v === 'cmp' ? compareBody(today) : v === 'year' ? yearBody(today) : v === 'week' ? weekBody(today) : v === 'day' ? dayBody(today) : monthBody(today);
        const charts = CH && v === 'month' ? `<div id="mi-cal-charts">${CH.view()}</div>` : '';
        if (charts) CH.sync(patchCharts);
        return `<main class="mi-main cl cl-v-${v}"><div id="mi-cal-banners">${banners()}</div>${window.MiReports ? window.MiReports.button('calendar') : ''}${charts}${viewSel()}<p class="mi-muted cl-vd">${esc(T(`c_vd_${v === 'cmp' ? 'cmp' : v}`))}</p>${C.cmp ? '' : periodBar()}${filterBar()}${body}<button type="button" class="cl-fab" data-act="cal-new">${ICON_PLUS}<span>${esc(T('c_new'))}</span></button></main>`;
    }
    // Al tocar un día solo cambia el panel de abajo y la marca en la cuadrícula (no se repinta todo, para no perder la posición)
    function patchDay() {
        const el = document.getElementById('mi-cal-day'); if (!el || S.view !== 'calendar' || C.screen !== 'month' || C.view !== 'month' || C.cmp || !C.feed) return;
        const today = todayStr(); const map = byDay(visibleItems(C.feed), C.feed.from, C.feed.to);
        el.innerHTML = dayPanel(map, today);
        document.querySelectorAll('.cl-cell').forEach((b) => { const on = b.dataset.day === C.sel; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    function agendaView() {
        const today = todayStr(); const r = agendaRange();
        const head = seg('cal-mode', [['next', T('c_next_h'), C.mode === 'next'], ['past', T('c_past_h'), C.mode === 'past']], T('c_agenda_aria'));
        let body = '';
        if (!C.agenda) body = `<p class="mi-muted" role="status">${esc(T('c_loading'))}</p>`;
        else if (C.agenda.failed) body = `<section class="mi-card"><p class="mi-err" role="alert" style="margin:0">${esc(C.error)}</p><button type="button" class="mi-btn small ghost" data-act="cal-retry">${esc(T('c_retry'))}</button></section>`;
        else {
            let items = visibleItems(C.agenda);
            if (C.mode === 'past') items = items.filter((i) => isDoneKind(i) || i.done || (i.layer === 'events' && lastDay(i) < today));
            else items = items.filter((i) => !isDoneKind(i) && !i.done);
            // en la agenda cada cosa sale una vez, en su primer día dentro del rango (un evento largo dice «Hasta el…»)
            const groups = {};
            const keyOf = (it) => { const d = isDoneKind(it) ? it.day : C.mode === 'past' ? lastDay(it) : it.day; return d < r.from ? r.from : d > r.to ? r.to : d; };
            items.forEach((it) => { const k = keyOf(it); (groups[k] = groups[k] || []).push(it); });
            const days = Object.keys(groups).sort(); if (C.mode === 'past') days.reverse();
            const rows = days.map((d) => { const rel = relDay(d, today); return `<section class="cl-ag"><h3 class="cl-h"><button type="button" class="cl-dayl" data-act="cal-day-open" data-day="${d}">${esc(fmtDay(d, true))}</button>${rel ? `<span class="cl-pill">${esc(rel)}</span>` : ''}</h3><div class="cl-list">${groups[d].map((i) => itemRow(i)).join('')}</div></section>`; }).join('');
            const more = C.mode === 'past' ? (C.past < AGENDA_MAX ? `<button type="button" class="mi-btn small ghost block" data-act="cal-more">${esc(T('c_more_past'))}</button>` : '') : (C.days < AGENDA_MAX ? `<button type="button" class="mi-btn small ghost block" data-act="cal-more">${esc(T('c_more_days'))}</button>` : '');
            body = `<p class="mi-muted cl-range">${esc(T('c_agenda_range', { a: fmtDay(r.from), b: fmtDay(r.to) }))}</p>${rows || `<p class="mi-muted cl-empty">${esc(T(C.filter !== 'all' ? 'c_fl_empty' : C.mode === 'past' ? 'c_past_empty' : 'c_agenda_empty'))}</p>`}${more}${C.agenda.truncated ? `<p class="mi-muted">${esc(T('c_truncated'))}</p>` : ''}`;
        }
        return `<main class="mi-main cl"><div id="mi-cal-banners">${banners()}</div><h1>${esc(T('c_agenda_title'))}</h1><p class="mi-muted cl-vd">${esc(T('c_vd_agenda'))}</p>${window.MiReports ? window.MiReports.button('calendar') : ''}${head}${filterBar()}${body}<button type="button" class="cl-fab" data-act="cal-new">${ICON_PLUS}<span>${esc(T('c_new'))}</span></button></main>`;
    }
    function layersView() {
        const row = (layer) => {
            const locked = layer !== 'events' && !C.allowed.includes(layer); const on = !locked && !!C.layers[layer];
            return `<div class="cl-layer${locked ? ' locked' : ''}"><i class="cl-lc" style="--cc:${esc(LAYER_COLOR[layer])}" aria-hidden="true"></i><span class="cl-lt"><b>${esc(T(`c_layer_${layer}`))}</b><small>${esc(locked ? T('c_layer_locked', { svc: T(`c_svc_${LAYER_SVC[layer] || layer}`) }) : T(`c_layer_${layer}_d`))}</small></span>${locked ? `<span class="cl-lock" aria-hidden="true">${ICON_LOCK}</span>` : `<label class="cl-sw"><input type="checkbox" data-act="cal-layer" data-cal-layer="${layer}"${on ? ' checked' : ''} aria-label="${esc(T(`c_layer_${layer}`))}"><span class="cl-knob" aria-hidden="true"></span><span class="cl-sw-t">${esc(T(on ? 'c_layer_on' : 'c_layer_off'))}</span></label>`}</div>`;
        };
        const a = act(); const actOn = C.layers.activity;
        const sub = actOn && a && a.filters ? `<div class="cl-lsub" role="group" aria-label="${esc(T('c_act_types_aria'))}">${a.filters.typeSwitches()}<button type="button" class="cl-lmore" data-act="act-f-open" data-ctx="cal">${ICON_FILTER}<span>${esc(T('c_act_more'))}</span></button></div>` : '';
        return `<main class="mi-main cl"><div id="mi-cal-banners">${banners()}</div><h1>${esc(T('c_layers_title'))}</h1><p class="mi-muted" style="margin:0">${esc(T('c_layers_sub'))}</p><section class="mi-card cl-layers"><h2 class="cl-lh">${esc(T('c_layers_next'))}</h2>${LAYERS.filter((l) => l !== 'activity').map(row).join('')}</section><section class="mi-card cl-layers"><h2 class="cl-lh">${esc(T('c_layers_past'))} <span class="cl-new">${esc(T('c_new_tag'))}</span></h2>${row('activity')}${sub}</section>${dataCard(true)}</main>`;
    }
    function view() { C.refs = []; return C.screen === 'agenda' ? agendaView() : C.screen === 'layers' ? layersView() : calView(); }

    // La barra de abajo DENTRO del Calendario: las opciones del servicio y, a la izquierda, «Umbral» como círculo aparte (Daniel, 2026-12-19, opción D) para volver al menú inicial
    function nav() {
        const tab = (screen, label, icon) => `<button type="button" class="mi-tab" data-act="cal-tab" data-screen="${screen}"${C.screen === screen ? ' aria-current="page"' : ''}>${icon}<span>${esc(label)}</span></button>`;
        return `<nav class="mi-nav cl-nav" aria-label="${esc(T('c_title'))}"><div class="mi-nav-in"><button type="button" class="mi-tab mi-umb cl-umbral" data-act="cal-umbral" aria-label="${esc(T('c_navUmbralAria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('c_navUmbral'))}</span></button>${tab('month', T('c_navMonth'), ICON_MONTH)}${tab('agenda', T('c_navAgenda'), ICON_AGENDA)}${tab('layers', T('c_navLayers'), ICON_LAYERS)}</div></nav>`;
    }
    // El mosaico de Servicios (mi-app.js le pone el marco): color azul del Calendario
    const logo = `<span class="mi-svc-logo" style="--svc:#2A62C9;--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;

    // «Mis datos de Calendario»: solo si la persona tiene eventos guardados (conteo > 0), aunque el servicio no esté disponible. Descargar y borrar siempre funcionan mientras haya sesión
    function dataCard(inService) {
        const c = S.me && S.me.calendar;
        if (!c || !c.hasData) return '';
        return `<section class="mi-card" id="mi-cal-mydata"><h2>${esc(T('c_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(c.visible || inService ? T('c_data_hint') : T('c_data_yo', { n: c.events }))}</p>
            <button type="button" class="mi-btn ghost block" data-act="cal-download">${esc(T('c_dl'))}</button><button type="button" class="mi-btn danger block" data-act="cal-data-ask">${esc(T('c_del_data'))}</button></section>`;
    }

    // ---- Nuevo evento (2026-12-21, maqueta A+B+E): una hoja chiquita con lo básico y, con «Más detalles», la lista completa ----
    const DURS = [30, 60, 120];
    const hm = (min) => `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}`;
    // La hora de fin que se propone: tanto después del inicio; si se pasara de la medianoche se queda en 23:59 (el evento no cruza de día)
    const endFor = (start, mins) => { const s = toMin(start); if (s === null) return ''; const e = s + mins; return e >= 1440 ? (s >= 1439 ? '' : '23:59') : hm(e); };
    const sugTime = (day) => (day === todayStr() ? `${pad2(Math.min(new Date().getHours() + 1, 23))}:00` : '09:00'); // hoy: la próxima hora en punto; otro día: las 9:00
    const durOf = (f) => { const s = toMin(f.startTime); const e = toMin(f.endTime); return s !== null && e !== null && !f.endDay && e > s ? e - s : null; };
    // Elegir o quitar la hora de inicio: sin hora = todo el día (y sin hora de fin); con hora, la de fin se pone con la misma duración (o 1 h) y se puede cambiar
    function setStart(f, hhmm) {
        const d0 = durOf(f);
        f.startTime = hhmm || ''; f.dirty = true;
        if (!hhmm) { f.endTime = ''; return; }
        if (f.endDay) return; // un evento de varios días conserva su hora de fin
        if (d0 !== null) f.endTime = endFor(hhmm, d0);
        else if (!f.endTime || toMin(f.endTime) <= toMin(hhmm)) f.endTime = endFor(hhmm, f.dur || 60);
    }
    const refocus = (act, value) => { const b = document.querySelector(`[data-act="${act}"]${value !== undefined ? `[data-value="${value}"]` : ''}`); if (b) b.focus(); };
    const swatchBtns = (f) => COLOR_KEYS.map((k) => `<button type="button" class="cl-qsw" style="--cc:${COLORS[k]}" data-act="cal-color" data-value="${k}" aria-pressed="${f.color === k ? 'true' : 'false'}" aria-label="${esc(T(`c_col_${k}`))}"></button>`).join('');
    const titleInput = (f, ph) => `<div><label class="cl-vh" for="mi-cal-title">${esc(T('c_f_title'))}</label><input id="mi-cal-title" class="cl-title" type="text" maxlength="120" autocomplete="off" enterkeyhint="done"${ph ? ` placeholder="${esc(T('c_q_ph'))}"` : ''} value="${esc(f.title)}" required></div>`;
    const errP = (f) => (f.error ? `<p class="mi-err cl-err" role="alert">${esc(f.error)}</p>` : '');
    // La ventana: un fondo que se ajusta a lo que SÍ se ve cuando sale el teclado (visualViewport), un velo que cierra al tocarlo y la hoja
    const sheetShell = (f, anim, kind, aria, inner) => `<div class="mi-modal-bg cl-sheet-bg" role="presentation"><div class="cl-scrim" data-act="cal-cancel" aria-hidden="true"></div><form class="mi-modal cl-sheet cl-${kind}${anim ? ' cl-in' : ''}" id="mi-cal-ev-form" role="dialog" aria-modal="true" aria-label="${esc(aria)}" novalidate>${inner}</form></div>`;

    // A) La hoja chiquita: título, ¿cuándo?, ¿a qué hora?, color y «Más detalles»; «Guardar» siempre a la vista
    function quickSheet(f, anim) {
        const today = todayStr(); const d1 = addDays(today, 1); const d2 = addDays(today, 2);
        const dChip = (d, label) => { const on = f.day === d; return `<button type="button" class="cl-chip${on ? ' on' : ''}" data-act="cal-qday" data-value="${d}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${esc(`${label}. ${fmtLong(d)}`)}">${esc(label)}</button>`; };
        const known = [today, d1, d2].includes(f.day);
        const otherTxt = known || !f.day ? T('c_q_otherday') : cap(fmtDay(f.day, true));
        const has = !!f.startTime; const dur = durOf(f);
        const tAll = `<button type="button" class="cl-chip${has ? '' : ' on'}" data-act="cal-qtime" data-value="all" aria-pressed="${has ? 'false' : 'true'}">${esc(T('c_q_allday'))}</button>`;
        const tSug = `<button type="button" class="cl-chip${has ? ' on' : ''}" data-act="cal-qtime" data-value="sug" aria-pressed="${has ? 'true' : 'false'}">${esc(fmtClock(f.startTime || sugTime(f.day)))}</button>`;
        const tOther = `<label class="cl-chip cl-pick"><span>${esc(T('c_q_othertime'))}</span><input type="time" id="mi-cal-st" class="cl-ov" data-act="cal-pick-start" value="${esc(f.startTime)}" aria-label="${esc(T('c_q_othertime'))}"></label>`;
        const durRow = has ? `<div class="cl-q" role="group" aria-labelledby="cl-q-dur"><p class="cl-ql" id="cl-q-dur">${esc(T('c_q_dur'))}</p><div class="cl-chips">${DURS.map((d) => `<button type="button" class="cl-chip${dur === d ? ' on' : ''}" data-act="cal-dur" data-value="${d}" aria-pressed="${dur === d ? 'true' : 'false'}" aria-label="${esc(T('c_dur_aria', { d: T(`c_dur_${d}`) }))}">${esc(T(`c_dur_${d}`))}</button>`).join('')}</div></div>` : '';
        // «¿Qué tan importante es?» también aquí (al crear un evento): Automática (Umbral decide) o una de las tres
        const impQ = `<div class="cl-q" role="group" aria-labelledby="cl-q-imp"><p class="cl-ql" id="cl-q-imp">${esc(T('c_f_imp'))}</p><div class="cl-chips">${['', ...LEVELS].map((lv) => `<button type="button" class="cl-chip${(f.importance || '') === lv ? ' on' : ''}" data-act="cal-qimp" data-value="${lv}" aria-pressed="${(f.importance || '') === lv ? 'true' : 'false'}">${lv ? `<i class="cl-pi" aria-hidden="true">${lvIcon(lv)}</i>` : ''}${esc(lv ? T(`c_imp_${lv}`) : T('c_imp_auto'))}</button>`).join('')}</div></div>`;
        return sheetShell(f, anim, 'quick', T('c_ev_new'), `<div class="cl-hrow"><span class="cl-hdl" aria-hidden="true"></span><button type="button" class="mi-icon-btn cl-x" data-act="cal-cancel" aria-label="${esc(T('c_q_x'))}">${ICON_X}</button></div>
            <div class="cl-qbody">${titleInput(f, true)}
            <div class="cl-q" role="group" aria-labelledby="cl-q-when"><p class="cl-ql" id="cl-q-when">${esc(T('c_q_when'))}</p><div class="cl-chips">${dChip(today, T('c_today'))}${dChip(d1, T('c_tomorrow'))}${dChip(d2, `${wdShort(d2)} ${Number(d2.slice(8, 10))}`)}<label class="cl-chip cl-pick${known ? '' : ' on'}"><span>${esc(otherTxt)}</span><input type="date" id="mi-cal-day-in" class="cl-ov" data-act="cal-pick-day" value="${esc(f.day)}" aria-label="${esc(`${T('c_q_otherday')}. ${T('c_f_day')}`)}"></label></div></div>
            <div class="cl-q" role="group" aria-labelledby="cl-q-time"><p class="cl-ql" id="cl-q-time">${esc(T('c_q_time'))}</p><div class="cl-chips">${tAll}${tSug}${tOther}</div></div>
            ${durRow}
            <div class="cl-q" role="group" aria-labelledby="cl-q-col"><p class="cl-ql" id="cl-q-col">${esc(T('c_f_color'))}</p><div class="cl-qsws">${swatchBtns(f)}</div></div>
            ${impQ}
            <button type="button" class="cl-more" data-act="cal-more-details" aria-expanded="false"><span>${esc(T('c_q_more'))}</span>${ICON_CHEV_D}</button></div>
            <div class="cl-qfoot">${errP(f)}<button type="submit" class="mi-btn block cl-save" data-act="cal-save"${f.busy ? ' disabled' : ''}>${esc(f.busy ? T('c_saving') : T('c_save'))}</button></div>`);
    }
    // E) La lista completa: cada dato es una fila con su valor siempre a la vista; tocar la fila abre el selector del teléfono; «Guardar» arriba
    function fullSheet(f, anim) {
        const timed = !!f.startTime;
        const row = (icon, label, value, ctl, o) => { const op = o || {}; return `<div class="cl-rw"><label class="cl-r"><span class="cl-ri" aria-hidden="true">${icon}</span><span class="cl-rl">${esc(label)}</span><span class="cl-rv${op.hi ? ' hi' : ''}">${esc(value)}</span><span class="cl-rc" aria-hidden="true">${ICON_CHEV_R}</span>${ctl}</label>${op.clear ? `<button type="button" class="cl-clr" data-act="cal-clear" data-f="${op.clear}" aria-label="${esc(T('c_r_clear', { f: label }))}">${ICON_X}</button>` : ''}</div>`; };
        const dateCtl = (id, act, val, label, min) => `<input type="date" id="${id}" class="cl-ov" data-act="${act}" value="${esc(val)}"${min ? ` min="${esc(min)}"` : ''} aria-label="${esc(label)}">`;
        const timeCtl = (id, act, val, label) => `<input type="time" id="${id}" class="cl-ov" data-act="${act}" value="${esc(val)}" aria-label="${esc(label)}">`;
        const remindCtl = `<select id="mi-cal-remind" class="cl-ov" data-act="cal-remind" aria-label="${esc(T('c_f_remind'))}"><option value=""${f.remind === null ? ' selected' : ''}>${esc(T('c_remind_none'))}</option>${REMINDS.map((m) => `<option value="${m}"${f.remind === m ? ' selected' : ''}>${esc(T(`c_remind_${m}`))}</option>`).join('')}</select>`;
        const g1 = [
            row(ICON_MONTH, T('c_f_day'), cap(fmtDay(f.day, true)), dateCtl('mi-cal-day-in', 'cal-pick-day', f.day, T('c_f_day'))),
            `<div class="cl-rw"><label class="cl-r"><span class="cl-ri" aria-hidden="true">${ICON_SUN}</span><span class="cl-rl">${esc(T('c_q_allday'))}</span><span class="cl-rv"></span><span class="cl-sw"><input type="checkbox" id="mi-cal-allday" data-act="cal-allday"${timed ? '' : ' checked'}><span class="cl-knob" aria-hidden="true"></span></span></label></div>`,
            timed ? row(ICON_CLOCK, T('c_r_start'), fmtClock(f.startTime), timeCtl('mi-cal-st', 'cal-pick-start', f.startTime, T('c_f_start')), { hi: true }) : '',
            timed ? row(ICON_CLOCK, T('c_r_end'), f.endTime ? fmtClock(f.endTime) : T('c_r_notime'), timeCtl('mi-cal-et', 'cal-pick-end', f.endTime, T('c_f_end')), { clear: f.endTime ? 'endTime' : '' }) : '',
            row(ICON_MONTH, T('c_r_endday'), f.endDay ? cap(fmtDay(f.endDay, true)) : T('c_r_sameday'), dateCtl('mi-cal-end', 'cal-pick-endday', f.endDay, T('c_f_endday'), f.day), { clear: f.endDay ? 'endDay' : '' }),
        ].join('');
        const place = `<div class="cl-rw"><label class="cl-r cl-rt"><span class="cl-ri" aria-hidden="true">${ICON_PLACE}</span><span class="cl-rl">${esc(T('c_f_place'))}</span><input id="mi-cal-place" class="cl-rin" type="text" maxlength="120" autocomplete="off" placeholder="${esc(T('c_r_add'))}" value="${esc(f.place)}"></label></div>`;
        const notes = `<div class="cl-rw"><div class="cl-r cl-rn"><span class="cl-ri" aria-hidden="true">${ICON_NOTE}</span><label class="cl-rl" for="mi-cal-body">${esc(T('c_r_notes'))}</label><textarea id="mi-cal-body" rows="3" maxlength="1000" placeholder="${esc(T('c_r_notes_ph'))}">${esc(f.body)}</textarea></div></div>`;
        const color = `<div class="cl-rw"><div class="cl-r cl-rcolor" role="group" aria-labelledby="cl-r-col"><span class="cl-ri" aria-hidden="true">${ICON_PALETTE}</span><span class="cl-rl" id="cl-r-col">${esc(T('c_f_color'))}</span><div class="cl-qsws">${swatchBtns(f)}</div></div></div>`;
        const remind = row(ICON_BELL, T('c_f_remind'), f.remind === null ? T('c_remind_none') : T(`c_remind_${f.remind}`), remindCtl) + (f.remind !== null && !timed ? `<p class="mi-muted cl-note">${esc(T('c_remind_allday'))}</p>` : '');
        // «¿Qué tan importante es?»: Automática (Umbral decide) o una de las tres; se guarda con el evento y manda sobre las reglas, pero no sobre el «⋮» de Inicio
        const impAuto = () => { const p = PRIO(); if (!p || !p.auto || !f.day) return ''; return p.auto({ kind: 'event', date: f.day, time: f.startTime, allDay: !timed }, p.nowOf()).level; };
        const impCtl = `<select id="mi-cal-imp" class="cl-ov" data-act="cal-importance" aria-label="${esc(T('c_f_imp'))}"><option value=""${!f.importance ? ' selected' : ''}>${esc(T('c_imp_auto'))}</option>${LEVELS.map((lv) => `<option value="${lv}"${f.importance === lv ? ' selected' : ''}>${esc(T(`c_imp_${lv}`))}</option>`).join('')}</select>`;
        const impHint = f.importance ? T(`c_imp_s_${f.importance}`) : (impAuto() ? T('c_imp_hint_auto', { level: T(`c_imp_${impAuto()}`) }) : '');
        const imp = row(f.importance ? lvIcon(f.importance) : lvIcon('important'), T('c_f_imp'), f.importance ? T(`c_imp_${f.importance}`) : T('c_imp_auto'), impCtl) + (impHint ? `<p class="mi-muted cl-note">${esc(impHint)}</p>` : '');
        const head = T(f.exists ? 'c_ev_edit' : 'c_ev_new');
        return sheetShell(f, anim, 'full', head, `<div class="cl-tbar"><button type="button" class="cl-tb-c" data-act="cal-cancel">${esc(T('c_cancel'))}</button><h2>${esc(head)}</h2><button type="submit" class="cl-tb-s" data-act="cal-save"${f.busy ? ' disabled' : ''}>${esc(f.busy ? T('c_saving') : T('c_save'))}</button></div>
            ${errP(f)}
            <div class="cl-body">${titleInput(f, true)}<div class="cl-grp">${g1}</div><div class="cl-grp">${place}${notes}${color}${imp}${remind}</div>${f.exists ? `<button type="button" class="mi-btn danger block" data-act="cal-del-ask">${esc(T('c_delete'))}</button>` : ''}</div>`);
    }
    // Cuando sale el teclado del teléfono la ventana se ajusta a la parte que de verdad se ve (así «Guardar» no queda tapado); sin visualViewport no se hace nada
    function syncKb() {
        const bg = document.querySelector('.cl-sheet-bg'); const vv = window.visualViewport; if (!bg || !vv || !vv.height) return;
        bg.style.setProperty('--cl-vvh', `${Math.round(vv.height)}px`); bg.style.setProperty('--cl-vvt', `${Math.round(vv.offsetTop)}px`);
    }
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', syncKb); window.visualViewport.addEventListener('scroll', syncKb); }

    // ---- DETALLE AL TOCAR (2026-12-22): cualquier cosa del calendario (un evento, una nota, una fecha de otro servicio o algo que pasó) abre esta hoja con todo lo que se sabe de ella ----
    // Qué trae: de qué servicio viene, cuándo (día y hora exacta, en la hora de la persona), su estado, su historia (los pasos de la tarjeta de Actividad o los pasos de la nota, que se piden aparte al servidor),
    // lo demás de ese mismo día y un botón principal («Editar» o «Abrir …»). Lo que viene de Actividad nunca lleva montos. Sin ubicación exacta de nada.
    const ICON_CIRCLE = svg('<circle cx="12" cy="12" r="8"/>');
    const LAYER_ICON = { events: ICON, notes: ICON_NOTE, finance: ICON_COIN, invoices: ICON_RECEIPT, loans: ICON_BANK, advances: ICON_COIN, activity: ICON_CLOCK };
    const CAT_ICON = { fin: ICON_COIN, inv: ICON_RECEIPT, adv: ICON_BANK, loan: ICON_BANK, notes: ICON_NOTE, cal: ICON };
    const iconOf = (it) => (it.layer === 'activity' ? CAT_ICON[it.cat] || ICON_CLOCK : LAYER_ICON[it.layer] || ICON_CLOCK);
    const GO_ACTS = ['fin-open', 'inv-open', 'svc-open', 'nt-open', 'tp-open', 'conn-open', 'svc-consent', 'sp-open'];
    const svcName = (it) => (it.layer === 'activity' ? (actText(it).src || T('c_layer_activity')) : T(`c_layer_${it.layer}`));
    const sig = (it) => `${it.layer}|${it.kind}|${it.id || 0}|${it.key || it.uid || ''}|${it.itemId || ''}|${it.day}|${it.time || ''}`;
    const stepLabel = (code) => { const k = `act_step_${code}`; const t = T(k); return t !== k ? t : ''; };
    const localWhen = (iso) => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? d.toLocaleString(H.locale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''; };
    // Lo demás de ese día que ya está bajado (la misma lista que se ve en Mes, Semana o Día, con las mismas capas y filtros)
    function sameDay(it, day) {
        const seen = new Set(); const out = [];
        [C.feed, C.agenda].concat(C.feeds || []).forEach((f) => {
            if (!f || f.failed || f.from > day || f.to < day || seen.has(f)) return; seen.add(f);
            visibleItems(f).forEach((x) => { if (sig(x) !== sig(it) && x.day <= day && lastDay(x) >= day && !out.some((y) => sig(y) === sig(x))) out.push(x); });
        });
        return out.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || a.layer.localeCompare(b.layer));
    }
    function goFor(it) {
        if (it.layer === 'events') return { label: T('c_edit'), attrs: 'data-act="cal-detail-edit"' };
        if (it.layer === 'notes') return { label: T('c_open_notes'), attrs: 'data-act="cal-detail-go" data-go="notes"' };
        const t = goTarget(it); if (!t) return null;
        const key = `c_go_${it.layer === 'activity' ? it.cat : it.layer}`;
        return { label: T(key) !== key ? T(key) : T('c_go_default'), attrs: `data-act="cal-detail-go" data-go="${esc(t.act)}"${t.svc ? ` data-svc="${esc(t.svc)}"` : ''}` };
    }
    function detailSheet() {
        const d = C.detail; if (!d) return '';
        const it = d.it; const col = itemColor(it); const anim = !!d.anim; d.anim = false;
        const today = todayStr(); const rel = relDay(it.day, today); const ac = it.layer === 'activity' ? actText(it) : null;
        const title = rowTitle(it) || '—'; const kind = ac ? ac.typeName : rowLabel(it);
        const facts = []; const fact = (label, html) => { if (html) facts.push(`<div class="cl-dr"><dt>${esc(label)}</dt><dd>${html}</dd></div>`); };
        const multi = !!(it.endDay && it.endDay !== it.day);
        fact(T('c_d_when'), multi ? esc(T('c_d_range', { a: fmtLong(it.day), b: fmtLong(it.endDay) })) : `${esc(fmtLong(it.day))}${rel ? ` <span class="cl-pill">${esc(rel)}</span>` : ''}`);
        fact(T('c_d_time'), esc(ac || multi ? (toMin(it.time) !== null ? fmtClock(it.time) : '') : itemTime(it)));
        fact(T('c_d_place'), esc(it.place || ''));
        if (it.layer === 'events' && REMINDS.includes(it.remind)) fact(T('c_d_remind'), esc(T(`c_rs_${it.remind}`)));
        { const lv = lvlOf(it); if (lv) fact(T('c_d_imp'), `<span class="cl-pr ${lvCls(lv)}">${lvIcon(lv)}${esc(lvWord(lv))}</span>`); }
        let st = ''; let late = false;
        if (ac) st = ac.chip && ac.chip.text ? ac.chip.text : '';
        else if (it.pending) st = T('c_pending_tag');
        else if (it.layer !== 'events') { late = !it.done && lastDay(it) < today; st = it.done ? T('c_d_done') : late ? T('c_late') : T('c_d_todo'); }
        fact(T('c_d_status'), st ? `<span class="nt-tag${late ? ' late' : ''}">${esc(st)}</span>` : '');
        if (ac && ac.detail) fact(T('c_d_what'), esc(ac.detail));
        if (it.layer === 'events' && it.body) fact(T('c_d_body'), `<span class="cl-pre">${esc(it.body)}</span>`);
        // su historia: lo que se pide aparte al servidor (Actividad: sus pasos; Notas: los pasos del plan)
        let story = '';
        const waiting = d.state === 'loading' ? `<p class="mi-muted" role="status">${esc(T('c_d_loading'))}</p>` : d.state === 'off' ? `<p class="mi-muted">${esc(T('c_d_off'))}</p>` : d.state === 'err' ? `<p class="mi-muted">${esc(T('c_d_err'))}</p>` : '';
        if (it.layer === 'activity') {
            const steps = d.state === 'ok' ? ((d.data && d.data.item && d.data.item.steps) || []).map((x) => ({ label: stepLabel(x.code), at: localWhen(x.at) })).filter((x) => x.label) : [];
            story = waiting + (steps.length ? `<h3 class="cl-ql">${esc(T('c_d_story'))}</h3><ol class="cl-story">${steps.map((x) => `<li><i aria-hidden="true">${ICON_CHECK}</i><span>${esc(x.label)}</span><time>${esc(x.at)}</time></li>`).join('')}</ol>` : '') + `<p class="mi-muted cl-d-note">${esc(T('c_d_actnote'))}</p>`;
        } else if (it.layer === 'notes') {
            const n = d.state === 'ok' && d.data ? d.data.note : null;
            story = waiting;
            if (n && n.steps && n.steps.length) {
                story += `<h3 class="cl-ql">${esc(T('c_d_steps'))} · ${esc(T('c_d_steps_n', { d: n.doneN, n: n.total }))}</h3><ul class="cl-story cl-steps">${n.steps.map((x) => `<li class="${x.done ? 'done' : ''}"><i aria-hidden="true">${x.done ? ICON_CHECK : ICON_CIRCLE}</i><span>${esc(x.text)}</span>${x.dueOn ? `<time>${esc(T('c_d_step_due', { d: fmtDay(x.dueOn) }))}</time>` : ''}</li>`).join('')}</ul>`;
                if (n.total > n.steps.length) story += `<p class="mi-muted">${esc(T('c_d_steps_more', { n: n.total - n.steps.length }))}</p>`;
            }
        }
        const more = sameDay(it, d.day);
        const allAct = ac ? `<button type="button" class="cl-more" data-act="cal-act-all" data-day="${esc(d.day)}"><span>${esc(T('c_act_all'))}</span>${ICON_CHEV_R}</button>` : '';
        const related = more.length ? `<h3 class="cl-ql">${esc(T('c_d_same'))} · ${esc(fmtDay(d.day))}</h3><div class="cl-list cl-d-rel">${more.slice(0, 5).map((x) => itemRow(x)).join('')}</div>${more.length > 5 ? `<button type="button" class="cl-more" data-act="cal-detail-day" data-day="${esc(d.day)}"><span>${esc(T('c_d_same_more'))}</span>${ICON_CHEV_R}</button>` : ''}` : '';
        const go = goFor(it);
        const foot = `<div class="cl-qfoot cl-d-foot">${go ? `<button type="button" class="mi-btn block" ${go.attrs}>${esc(go.label)}</button>` : ''}<button type="button" class="mi-btn ghost block" data-act="cal-detail-close">${esc(T('c_d_close'))}</button></div>`;
        return `<div class="mi-modal-bg cl-sheet-bg" role="presentation"><div class="cl-scrim" data-act="cal-detail-close" aria-hidden="true"></div><div class="mi-modal cl-sheet cl-quick cl-detail${anim ? ' cl-in' : ''}" role="dialog" aria-modal="true" aria-labelledby="mi-cal-dt"><div class="cl-hrow"><span class="cl-hdl" aria-hidden="true"></span><button type="button" class="mi-icon-btn cl-x" data-act="cal-detail-close" aria-label="${esc(T('c_d_close'))}">${ICON_X}</button></div><div class="cl-qbody" style="--cc:${esc(col)}"><p class="cl-d-svc">${iconOf(it)}<span>${esc(svcName(it))}</span>${kind ? `<em>${esc(kind)}</em>` : ''}</p><h2 id="mi-cal-dt" class="cl-d-t" tabindex="-1">${esc(title)}</h2><dl class="cl-d-facts">${facts.join('')}</dl>${story}${allAct}${related}</div>${foot}</div></div>`;
    }
    // Al cerrar el detalle, el foco vuelve al botón que lo abrió (para quien navega con teclado o lector de pantalla)
    function refocusItem(it) {
        if (!it) return; const s0 = sig(it);
        setTimeout(() => { const i = C.refs.findIndex((x) => sig(x) === s0); const b = i >= 0 ? document.querySelector(`[data-act="cal-detail"][data-ref="${i}"]`) : null; if (b) b.focus({ preventScroll: true }); }, 0);
    }
    function openDetail(it) {
        const fresh = !(S.modal && S.modal.type === 'cal-detail'); // desde «Ese mismo día» la hoja ya está abierta: no vuelve a subir
        const need = (it.layer === 'activity' && !!it.key) || (it.layer === 'notes' && Number(it.id) > 0);
        const d = { it, anim: fresh, state: need ? 'loading' : 'ok', data: null, seq: ++C.dseq, day: C.sel && C.sel >= it.day && C.sel <= lastDay(it) ? C.sel : it.day };
        C.detail = d; S.modal = { type: 'cal-detail' }; H.render();
        if (need) loadDetail(d);
    }
    async function loadDetail(d) {
        const it = d.it;
        try {
            const q = it.layer === 'activity' ? `layer=activity&key=${encodeURIComponent(it.key)}&day=${encodeURIComponent(it.day)}&tz=${tzOff()}` : `layer=notes&id=${Number(it.id)}`;
            const out = await H.api('GET', `/calendar/item?${q}`);
            if (C.detail !== d) return;
            d.data = out; d.state = 'ok';
        } catch (e) {
            if (C.detail !== d) return;
            if (bad(e, true)) return;
            d.state = e && e.code === 'OFFLINE' ? 'off' : 'err';
        }
        if (S.modal && S.modal.type === 'cal-detail' && C.detail === d) H.render();
    }
    // «Abrir …» desde el detalle: se cierra la hoja y se aprieta, sin que se vea, el mismo botón que usa la app para abrir ese servicio (así la ayuda y el árbol de accesos siguen mandando)
    function pressGo(act, svc) {
        const root = document.getElementById('mi-root'); if (!root || !GO_ACTS.includes(act)) return;
        const b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.act = act; if (svc && /^[a-z]{2,12}$/.test(svc)) b.dataset.svc = svc;
        root.appendChild(b); b.click(); b.remove();
    }

    // ---- ventanas ----
    function modal(m) {
        if (m.type === 'cal-detail') return detailSheet();
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const ask = (title, doAct, doLabel, cancelLabel, cancelAct) => shell(`<h2>${esc(title)}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="${cancelAct || 'modal-close'}">${esc(cancelLabel || T('c_cancel'))}</button><button type="button" class="mi-btn danger" data-act="${doAct}">${esc(doLabel)}</button></div>`);
        if (m.type === 'cal-del') return ask(T('c_del_ask'), 'cal-del-do', T('c_del_yes'), T('c_cancel'), C.form ? 'cal-keep' : ''); // Cancelar vuelve al evento (no lo cierra)
        if (m.type === 'cal-discard') return ask(T('c_discard_ask'), 'cal-discard-do', T('c_discard_yes'), T('c_keep'), 'cal-keep'); // «Seguir escribiendo» vuelve a la hoja con lo escrito (antes cerraba todo y se perdía)
        if (m.type === 'cal-queue') return ask(T('c_pending_ask'), 'cal-queue-discard-do', T('c_pending_discard'), T('c_cancel'));
        if (m.type === 'cal-logout') return shell(`<h2>${esc(T('c_logout_title', { n: m.n }))}</h2><p class="mi-muted" style="margin:0">${esc(T('c_logout_body'))}</p><div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('c_logout_cancel'))}</button><button type="button" class="mi-btn danger" data-act="cal-logout-do">${esc(T('c_logout_yes'))}</button></div>`);
        if (m.type === 'cal-data') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-cal-data-form" role="dialog" aria-modal="true"><h2>${esc(T('c_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('c_del_data_ask'))}</p><div class="mi-field"><label for="mi-cal-data-pin">PIN</label><input id="mi-cal-data-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-cal-data-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('c_cancel'))}</button><button type="submit" class="mi-btn danger">${esc(T('c_del_data_btn'))}</button></div></form></div>`;
        if (m.type === 'cal-ev') {
            const f = C.form; if (!f) return '';
            const anim = !!f.anim; f.anim = false; // la hoja sube con animación solo al abrirse, no en cada repintada
            return f.full ? fullSheet(f, anim) : quickSheet(f, anim);
        }
        return '';
    }
    // Al abrir una ventana se pone el cursor donde se escribe: el título del evento nuevo o el PIN (y la hoja se ajusta al teclado)
    function focus() {
        const m = S.modal; if (!m) return;
        if (m.type === 'cal-detail') { const t = document.getElementById('mi-cal-dt'); if (t && document.activeElement !== t) t.focus({ preventScroll: true }); return; }
        const f = C.form;
        if (m.type === 'cal-ev') syncKb();
        const id = m.type === 'cal-ev' && f && f.focusTitle ? 'mi-cal-title' : m.type === 'cal-data' ? 'mi-cal-data-pin' : '';
        if (m.type === 'cal-ev' && f) f.focusTitle = false;
        const el = (m.type === 'cal-ev' && f && f.focusSel && document.querySelector(f.focusSel)) || (id && document.getElementById(id));
        if (m.type === 'cal-ev' && f) f.focusSel = '';
        if (el && document.activeElement !== el) el.focus();
    }

    // ---- el evento propio: formulario, guardar, borrar ----
    // item: un evento que ya existe (se abre la lista completa). pre: {day, time} cuando se abre desde un día (Mes) o una hora vacía (Día y Semana)
    function newForm(item, pre) {
        if (item) return { id: item.id || 0, uid: item.uid, exists: true, full: true, anim: true, focusTitle: false, focusSel: '.cl-tb-c', dur: 60, title: item.title || '', day: item.day, endDay: item.endDay && item.endDay !== item.day ? item.endDay : '', startTime: item.time || '', endTime: item.endTime || '', place: item.place || '', body: item.body || '', color: COLOR_KEYS.includes(item.color) ? item.color : 'blue', remind: REMINDS.includes(item.remind) ? item.remind : null, importance: LEVELS.includes(item.importance) ? item.importance : '', dirty: false, error: '', busy: false };
        const day = (pre && pre.day) || (C.screen === 'month' && C.sel && C.view !== 'year' ? C.sel : todayStr()); // en Año no hay un día a la vista: se propone hoy
        const f = { id: 0, uid: newUid(), exists: false, full: false, anim: true, focusTitle: true, focusSel: '', dur: 60, title: '', day, endDay: '', startTime: '', endTime: '', place: '', body: '', color: 'blue', remind: null, importance: '', dirty: false, error: '', busy: false };
        if (pre && pre.time) { setStart(f, pre.time); f.dirty = false; }
        return f;
    }
    const openSheet = (item, pre) => { C.form = newForm(item, pre); S.modal = { type: 'cal-ev' }; H.render(); };
    function problem(x) {
        if (!x.title) return 'TITLE'; if (!x.day) return 'DAY';
        if (x.endDay && x.endDay < x.day) return 'DAYS';
        if (x.endTime && !x.startTime) return 'TIME_NEEDS_START';
        if (x.startTime && x.endTime && !x.endDay && x.endTime <= x.startTime) return 'TIMES';
        return '';
    }
    async function save() {
        const f = C.form; if (!f || f.busy) return;
        const fields = { title: f.title.trim(), day: f.day, endDay: f.endDay && f.endDay !== f.day ? f.endDay : '', startTime: f.startTime, endTime: f.endTime, place: f.place.trim(), body: f.body.trim(), color: f.color, remind: f.remind, importance: LEVELS.includes(f.importance) ? f.importance : null, tz: new Date().getTimezoneOffset() };
        const p = problem(fields); if (p) { f.error = T(`c_e_${p}`); if (p === 'TITLE') f.focusTitle = true; H.render(); return; } // sin título: el cursor vuelve al título
        f.error = ''; f.busy = true; H.render();
        const done = (off) => { C.form = null; S.modal = null; H.toast(off ? T('c_saved_off') : T('c_saved')); H.render(); if (!off) { reload(); if (S.me) H.reloadMe(); } else patchDay(); };
        const offlineSave = () => { enqueue({ kind: 'save', uid: f.uid, id: f.id > 0 ? f.id : 0, fields }); if (S.me && S.me.calendar) S.me.calendar.hasData = true; done(true); };
        if (offline()) { offlineSave(); return; }
        // un evento que todavía espera en la cola se manda con la cola (para no duplicarlo ni cruzar su orden)
        if (C.queue.items.some((q) => q.kind === 'save' && q.uid === f.uid)) { offlineSave(); sync(); return; }
        try {
            if (f.id > 0) await H.api('PUT', `/calendar/events/${f.id}`, fields); else await H.api('POST', '/calendar/events', { ...fields, uid: f.uid });
            done(false);
        } catch (e) {
            if (e && e.code === 'OFFLINE') { offlineSave(); return; }
            f.busy = false; if (bad(e, true)) return;
            f.error = err(e); S.modal = { type: 'cal-ev' }; H.render();
        }
    }
    async function deleteEvent() {
        const f = C.form; S.modal = null; if (!f) { H.render(); return; }
        const finish = () => { C.form = null; H.toast(T('c_deleted')); H.render(); reload(); };
        C.queue.items = C.queue.items.filter((q) => !(q.kind === 'save' && q.uid === f.uid)); saveQueue(); // lo que esperaba en la cola para este evento ya no hace falta
        if (!(f.id > 0)) { finish(); return; } // todavía no se había enviado: solo se quitó de la cola
        if (offline()) { enqueue({ kind: 'del', id: f.id }); finish(); return; }
        try { await H.api('DELETE', `/calendar/events/${f.id}`); C.form = null; H.toast(T('c_deleted')); H.render(); reload(); if (S.me) H.reloadMe(); }
        catch (e) { if (e && e.code === 'OFFLINE') { enqueue({ kind: 'del', id: f.id }); finish(); return; } if (e && e.code === 'NOT_FOUND') { finish(); return; } if (!bad(e)) H.render(); }
    }
    // mis datos
    async function download() {
        try {
            const res = await H.rawGet(`/calendar/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-calendar.txt' : 'mi-calendario.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('c_dl_done'));
        } catch (e) { bad(e); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-cal-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/calendar/data', { pin: document.getElementById('mi-cal-data-pin').value });
            const inCal = S.view === 'calendar';
            S.modal = null; purgeLocal(); reset();
            H.toast(T('c_del_data_done'));
            if (inCal) { open(); } else { H.render(); }
            H.reloadMe();
        } catch (e) { if (bad(e, true)) return; errEl.textContent = err(e); errEl.hidden = false; }
    }

    // ---- eventos ----
    async function click(act, el) {
        const v = el.dataset.value;
        switch (act) {
            case 'cal-open': open(el && el.dataset ? el.dataset.day : ''); break; // con data-day (la tarjeta de un evento en un chat de Conecta) abre ese día
            case 'cal-umbral': leave(); break;
            case 'cal-tab': {
                const s = el.dataset.screen; if (!['month', 'agenda', 'layers'].includes(s)) break;
                C.screen = s; C.form = null; H.render(); window.scrollTo(0, 0);
                if (s === 'month') loadView(true); else if (s === 'agenda') { C.agenda = null; H.render(); loadAgenda(); }
                break;
            }
            // Las flechas mueven un año, un mes, una semana o un día según la vista; «Hoy» regresa a hoy en la misma vista
            case 'cal-prev': case 'cal-next': {
                const k = act === 'cal-prev' ? -1 : 1;
                if (C.view === 'week' || C.view === 'day') { C.sel = addDays(C.sel, k * (C.view === 'week' ? 7 : 1)); C.ym = monthOf(C.sel); }
                else { C.ym = addMonths(C.ym, k * (C.view === 'year' ? 12 : 1)); C.sel = C.ym === monthOf(todayStr()) ? todayStr() : `${C.ym}-01`; }
                await go(); break;
            }
            case 'cal-today': goToday(); await go(); break;
            case 'cal-day': C.sel = el.dataset.day; patchDay(); break;
            // Desde la Lista: se abre ese día en la vista que se estaba usando (en Año se abre el mes)
            case 'cal-day-open': { const d = el.dataset.day; C.screen = 'month'; C.cmp = false; C.ym = monthOf(d); C.sel = d; if (C.view === 'year') C.view = 'month'; C.feed = null; C.feeds = []; H.render(); window.scrollTo(0, 0); await loadView(); break; }
            case 'cal-view': {
                if (!VIEWS.includes(v)) break;
                const same = C.view === v && !C.cmp; C.view = v; C.cmp = false; C.cmpDays = []; saveViewPref();
                if (v === 'year' || v === 'month') C.ym = monthOf(C.sel || todayStr());
                if (!same) { C.feeds = []; if (v === 'year' || v === 'month') C.feed = null; await go(); } else H.render();
                const b = document.querySelector(`[data-act="cal-view"][data-value="${v}"]`); if (b) b.focus(); break;
            }
            // Año: tocar un mes abre ese mes (con hoy marcado si es el mes de hoy)
            case 'cal-ym': { const ym = el.dataset.ym; if (!/^\d{4}-\d{2}$/.test(ym || '')) break; C.view = 'month'; saveViewPref(); C.ym = ym; C.sel = ym === monthOf(todayStr()) ? todayStr() : `${ym}-01`; C.feed = null; C.feeds = []; H.render(); window.scrollTo(0, 0); await loadMonth(); break; }
            // «Abrir el día» (en Mes), el número de un día en Semana y los días de arriba en Día: abren ese día en la vista Día
            case 'cal-open-day': {
                const d = el.dataset.day; if (!parseDay(d)) break;
                C.view = 'day'; C.cmp = false; C.cmpDays = []; saveViewPref(); C.sel = d; C.ym = monthOf(d);
                const had = covers(); if (!had) { C.feed = null; C.feeds = []; } // si ya se tiene esa semana (la del mes o la que se veía) solo se pinta
                H.render(); window.scrollTo(0, 0); if (!had) await loadView(); break;
            }
            // Comparar días: empieza con el día que se ve y el siguiente; de 2 a 5, aunque no sean seguidos ni de la misma semana
            case 'cal-cmp-start': {
                if (C.view !== 'day') break;
                C.cmp = true; C.cmpDays = [C.sel, addDays(C.sel, 1)]; C.feeds = C.feed && !C.feed.failed ? [C.feed] : [];
                H.render(); window.scrollTo(0, 0); await loadCompare(); break;
            }
            case 'cal-cmp-exit': { C.cmp = false; C.cmpDays = []; C.feeds = []; if (!covers()) C.feed = null; H.render(); const b = document.querySelector('[data-act="cal-cmp-start"]'); if (b) b.focus(); if (!C.feed) await loadView(); break; }
            case 'cal-cmp-rm': {
                const d = el.dataset.day; if (C.cmpDays.length <= CMP_MIN || !C.cmpDays.includes(d)) break;
                C.cmpDays = C.cmpDays.filter((x) => x !== d); await loadCompare(); H.render();
                const b = document.querySelector('[data-act="cal-cmp-pick"], [data-act="cal-cmp-rm"]'); if (b) b.focus(); break;
            }
            case 'cal-cmp-pick': {
                const inp = document.getElementById('mi-cal-cmp-add'); if (!inp) break;
                try { inp.value = ''; if (typeof inp.showPicker === 'function') inp.showPicker(); else { inp.focus(); inp.click(); } } catch { inp.focus(); inp.click(); }
                break;
            }
            case 'cal-new': openSheet(null); break;
            // Atajos: «＋ Agregar a este día» (Mes) y tocar una hora vacía (Día y Semana) abren la misma hoja con el día (y la hora) ya puestos
            case 'cal-add-day': { const d = el.dataset.day; if (parseDay(d)) openSheet(null, { day: d }); break; }
            case 'cal-slot': { const d = el.dataset.day; const h = Number(el.dataset.h); if (parseDay(d) && Number.isInteger(h) && h >= 0 && h <= 23) openSheet(null, { day: d, time: `${pad2(h)}:00` }); break; }
            case 'cal-qday': { const f = C.form; if (!f || !parseDay(v)) break; f.day = v; if (f.endDay && f.endDay < v) f.endDay = ''; f.dirty = true; H.render(); refocus('cal-qday', v); break; }
            case 'cal-qtime': { const f = C.form; if (!f) break; if (v === 'all') setStart(f, ''); else setStart(f, f.startTime || sugTime(f.day)); H.render(); refocus('cal-qtime', v); break; }
            case 'cal-dur': { const f = C.form; const d = Number(v); if (!f || !f.startTime || !DURS.includes(d)) break; f.dur = d; if (!f.endDay) f.endTime = endFor(f.startTime, d); f.dirty = true; H.render(); refocus('cal-dur', v); break; }
            case 'cal-more-details': if (C.form) { C.form.full = true; C.form.focusSel = '.cl-tb-c'; H.render(); } break;
            // Las filas y chips con selector (día, hora): se abre el selector del aparato también al tocar con el mouse (en el teléfono ya se abre solo)
            case 'cal-pick-day': case 'cal-pick-start': case 'cal-pick-end': case 'cal-pick-endday': try { if (typeof el.showPicker === 'function') el.showPicker(); } catch { /* ya está abierto o no se puede: el aparato lo maneja */ } break;
            case 'cal-allday': case 'cal-save': break; // el botón Guardar manda el formulario por sí solo (el data-act es para el Modo ayuda)
            case 'cal-ev': {
                const id = Number(el.dataset.id) || 0; const uid = el.dataset.uid || '';
                const srcs = C.screen === 'agenda' ? [C.agenda] : [C.feed].concat(C.feeds || []); let it = null; // el evento puede estar en cualquier pedido a la vista (mes, semana, comparar)
                srcs.some((src) => { it = src ? overlay(src.items, src.from, src.to).find((x) => x.layer === 'events' && ((id && x.id === id) || (uid && x.uid === uid))) || null : null; return !!it; });
                if (it) openSheet(it);
                break;
            }
            case 'cal-detail': { const it = C.refs[Number(el.dataset.ref)]; if (it) openDetail(it); break; }
            case 'cal-detail-close': { const it = C.detail && C.detail.it; C.detail = null; S.modal = null; H.render(); refocusItem(it); break; }
            case 'cal-detail-edit': { const it = C.detail && C.detail.it; C.detail = null; if (it) openSheet(it); else { S.modal = null; H.render(); } break; }
            case 'cal-detail-go': { const t = el.dataset.go; const svc = el.dataset.svc; C.detail = null; S.modal = null; H.render(); if (t === 'notes') { if (H.openNotes) H.openNotes(); } else pressGo(t, svc); break; }
            case 'cal-detail-day': { const day = el.dataset.day; C.detail = null; S.modal = null; await click('cal-open-day', { dataset: { day } }); break; }
            case 'cal-notes': S.modal = null; if (H.openNotes) H.openNotes(); break;
            // «Ver todo en Actividad»: se sale del Calendario y se abre la pestaña Actividad en ese día (vista Mes)
            case 'cal-act-all': { const d = el.dataset.day; const a = H.act ? H.act() : null; if (a && a.openDay && parseDay(d)) { C.seq += 1; C.form = null; C.detail = null; S.modal = null; S.view = ''; a.openDay(d); } break; }
            case 'cal-mode': if (v === 'next' || v === 'past') { if (C.mode !== v) { C.mode = v; C.agenda = null; H.render(); await loadAgenda(); } } break;
            case 'cal-more': if (C.mode === 'past') C.past = Math.min(AGENDA_MAX, C.past + AGENDA_STEP); else C.days = Math.min(AGENDA_MAX, C.days + AGENDA_STEP); C.agenda = null; H.render(); await loadAgenda(); break;
            case 'cal-retry': if (C.screen === 'agenda') C.agenda = null; else { C.feed = null; C.feeds = C.cmp ? [] : C.feeds.filter((f) => !f.failed); if (C.yr && C.yr.failed) C.yr = null; } C.error = ''; H.render(); await reload(); break;
            case 'cal-color': if (C.form) { C.form.color = v; C.form.dirty = true; H.render(); } break;
            case 'cal-qimp': if (C.form) { C.form.importance = LEVELS.includes(v) ? v : ''; C.form.dirty = true; H.render(); refocus('cal-qimp', v); } break;
            case 'cal-clear': if (C.form && ['endDay', 'startTime', 'endTime'].includes(el.dataset.f)) { if (el.dataset.f === 'startTime') setStart(C.form, ''); else { C.form[el.dataset.f] = ''; C.form.dirty = true; } H.render(); } break;
            case 'cal-cancel': if (C.form && C.form.dirty) { S.modal = { type: 'cal-discard' }; H.render(); } else { C.form = null; S.modal = null; H.render(); } break;
            case 'cal-discard-do': C.form = null; S.modal = null; H.render(); break;
            case 'cal-keep': if (C.form) { C.form.focusSel = '.cl-tb-c, #mi-cal-title'; S.modal = { type: 'cal-ev' }; H.render(); } break;
            case 'cal-del-ask': S.modal = { type: 'cal-del' }; H.render(); break;
            case 'cal-del-do': await deleteEvent(); break;
            case 'cal-queue-ask': S.modal = { type: 'cal-queue' }; H.render(); break;
            case 'cal-queue-discard-do': C.queue.items = []; saveQueue(); S.modal = null; H.render(); await reload(); break;
            case 'cal-failed-discard': C.queue.failed.shift(); saveQueue(); H.render(); break;
            case 'cal-layer': break;
            case 'cal-filter': if (FILTERS.includes(v) && C.filter !== v) { C.filter = v; H.render(); const b = document.querySelector(`[data-act="cal-filter"][data-value="${v}"]`); if (b) b.focus(); } break;
            case 'cal-logout-do': await H.doLogout(); break;
            case 'cal-download': await download(); break;
            case 'cal-data-ask': S.modal = { type: 'cal-data' }; H.render(); break;
            default: if (CH && /^cal-ch-/.test(act)) await CH.click(act, el); break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-cal-ev-form') save();
        else if (form.id === 'mi-cal-data-form') submitData();
    }
    const FIELD = { 'mi-cal-title': 'title', 'mi-cal-day-in': 'day', 'mi-cal-end': 'endDay', 'mi-cal-place': 'place', 'mi-cal-body': 'body' };
    // Al escribir se guarda en el borrador sin repintar la ventana (así no se pierde el cursor)
    function input(event) {
        const t = event.target; if (!t || !t.id) return false;
        if (t.id === 'mi-cal-data-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        if (FIELD[t.id] && C.form) { C.form[FIELD[t.id]] = t.value; C.form.dirty = true; return true; }
        return false;
    }
    function change(event) {
        const t = event.target; if (!t) return false;
        if (t.dataset && t.dataset.calLayer) {
            const layer = t.dataset.calLayer; if (LAYERS.includes(layer)) { C.layers[layer] = t.checked; saveLayers(); H.render(); const el = document.querySelector(`[data-cal-layer="${layer}"]`); if (el) el.focus(); }
            return true;
        }
        // «＋ Día» de Comparar: la fecha que se eligió se agrega (sin repetir, hasta 5) y se piden solo las semanas que falten
        if (t.id === 'mi-cal-cmp-add') {
            const d = t.value; if (C.cmp && parseDay(d) && !C.cmpDays.includes(d) && C.cmpDays.length < CMP_MAX) { C.cmpDays = C.cmpDays.concat(d).sort(); H.render(); loadCompare().then(() => { const b = document.querySelector('[data-act="cal-cmp-pick"]') || document.querySelector('[data-act="cal-cmp-exit"]'); if (b) b.focus(); }); }
            return true;
        }
        if (t.id === 'mi-cal-imp' && C.form) { C.form.importance = LEVELS.includes(t.value) ? t.value : ''; C.form.dirty = true; H.render(); const el = document.getElementById('mi-cal-imp'); if (el) el.focus(); return true; }
        if (t.id === 'mi-cal-remind' && C.form) { C.form.remind = t.value === '' ? null : Number(t.value); C.form.dirty = true; H.render(); const el = document.getElementById('mi-cal-remind'); if (el) el.focus(); return true; }
        // La hora de inicio y la de fin: quitar la hora = todo el día; al poner la de inicio la de fin se acomoda (misma duración o 1 h después)
        if (C.form && t.id === 'mi-cal-st') { setStart(C.form, t.value); H.render(); const b = document.getElementById('mi-cal-st'); if (b) b.focus(); return true; }
        if (C.form && t.id === 'mi-cal-et') { C.form.endTime = t.value; C.form.dirty = true; H.render(); const b = document.getElementById('mi-cal-et'); if (b) b.focus(); return true; }
        if (C.form && t.id === 'mi-cal-allday') { if (t.checked) setStart(C.form, ''); else setStart(C.form, sugTime(C.form.day)); H.render(); const b = document.getElementById('mi-cal-allday'); if (b) b.focus(); return true; }
        // Al elegir o cambiar una fecha se repinta la ventana (para que salga o se quite su botón «Quitar»)
        if (C.form && FIELD[t.id] && ['mi-cal-day-in', 'mi-cal-end'].includes(t.id)) { input(event); if (t.id === 'mi-cal-day-in' && C.form.endDay && C.form.endDay < C.form.day) C.form.endDay = ''; H.render(); const b = document.getElementById(t.id); if (b) b.focus(); return true; }
        return false;
    }
    window.addEventListener('online', () => { if (S.token && visible()) { loadQueue(); sync(); } });

    function afterMe() { if (visible()) { loadQueue(); if (C.queue.items.length) sync(); } }
    function reset() { C.screen = 'month'; C.ym = ''; C.sel = ''; C.feed = null; C.feeds = []; C.yr = null; C.detail = null; C.refs = []; C.cmp = false; C.cmpDays = []; C.view = 'month'; C.agenda = null; C.error = ''; C.allowed = ['events']; C.mode = 'next'; C.days = AGENDA_STEP; C.past = AGENDA_STEP; C.form = null; C.queue = { items: [], failed: [] }; C.seq += 1; C.cache = null; C.offlineShown = false; if (CH) CH.reset(); }
    // Al CERRAR la sesión a propósito, lo del Calendario guardado en este aparato (la cola sin enviar y lo último visto) se borra con ella; si la sesión terminó sola, se queda para mandarse al volver a entrar
    function purgeLocal(key) { const k = key || phoneKey(); if (k) { H.store.del(`clq.${k}`); H.store.del(`clc.${k}`); H.store.del(`clg.${k}`); H.store.del(`cly.${k}`); } C.cache = null; }
    return { visible, owns, logo, view, nav, modal, focus, click, submit, input, change, afterMe, reset, open, openDay, refilter, leave, purgeLocal, pendingCount, dataCard: () => dataCard(false), icon: ICON };
};
})();
