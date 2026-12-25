// ---------------------------------------------------------------------------
// Checador de Umbral (App 2) · «Análisis» (resultados) y «Mis checadas» (registros) de los CUATRO: Personal, Equipo, Empleos y Trabajos (Daniel, 2026-12-23: «ocupo ver de inicio mis KPIs y gráficos de los 4 tipos de registros,
// después sí registrar mi checada, luego mis checadas» y «Resultados - gráficos · Operación - donde se ingresa todo lo manual · Registros - todo el historial»). Aquí no se captura nada: corregir, cancelar o borrar lleva a «Checar»
// con esa sola cosa abierta. Las dos pantallas comparten el filtro (Todas o uno de los cuatro). Este archivo NO hace nada al cargarse: solo define `window.ChkHome`; mi-chk.js lo arma. No tiene rutas propias: junta lo que ya dan las
// de cada registro (/chkp/days, /chkp/fixes, /chkt/*, /chk/:id/days y /tt, /chkw/visits y /chkp/jornadas). Colores fijos por registro (validados para daltonismo): el nombre y las horas van SIEMPRE escritos, nunca solo el color.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        ch_week: 'Semana', ch_month: 'Mes', ch_fortnight: 'Catorcena', ch_half: 'Quincena', ch_year: 'Año', ch_range_aria: 'Cada cuánto ver', ch_p_week: 'Semana {n}', ch_p_weeks: 'Semanas {a} y {b}', ch_p_weeks_to: 'Semanas {a} a {b}', ch_p_half1: '1ª quincena', ch_p_half2: '2ª quincena', ch_p_year: 'Año completo', ch_cat_shift: '¿Tu catorcena empieza otra semana? Cámbiala', ch_chart_m: 'Horas por mes y por registro', ch_col_month: 'Mes', ch_by_aria: 'Cómo ver el mes', ch_by_date: 'Por fecha', ch_by_dow: 'Por día de semana', ch_multi_aria: 'Cuántos días ver', ch_multi_whole: 'Todo el mes', ch_sum_h: 'Resumen del mes', ch_sum_h_week: 'Resumen de la semana', ch_sum_h_fortnight: 'Resumen de la catorcena', ch_sum_h_half: 'Resumen de la quincena', ch_multi_whole_week: 'Toda la semana', ch_multi_whole_fortnight: 'Toda la catorcena', ch_multi_whole_half: 'Toda la quincena', ch_hist_h_week: 'Historial de la semana', ch_hist_h_fortnight: 'Historial de la catorcena', ch_hist_h_half: 'Historial de la quincena', ch_month_none_week: 'No hay checadas en esta semana.', ch_month_none_fortnight: 'No hay checadas en esta catorcena.', ch_month_none_half: 'No hay checadas en esta quincena.', ch_hist_h: 'Historial del mes', ch_month_none: 'No hay checadas este mes.', ch_hist_hint: 'Toca un día para ver sus checadas.', ch_year_h: 'Historial del año', ch_sum_year: 'Resumen del año', ch_year_tap: 'Toca un mes para ver sus días.', ch_year_none: 'No hay checadas este año.', ch_mo_day1: '1 día', ch_mo_days: '{n} días', ch_multi_one: 'Un día', ch_multi_many: 'Varios días', ch_multi_all: 'Todos con checada', ch_multi_none: 'Quitar todos', ch_multi_hint: 'Toca en el calendario los días que quieres ver.', ch_multi_n: '{n} días', ch_multi_n1: '1 día', ch_dow_note: 'Los lunes juntos, los martes juntos… «prom.» cuenta solo los días que checaste.', ch_swipe: 'Desliza de lado para ver todos los días', ch_avg_s: 'prom. {t}', ch_cmp_half: 'Las dos quincenas de {m}.', ch_cmp_fort: 'Las catorcenas que terminan en {m}.', ch_chart_dow: 'Horas por fecha, juntas por día de la semana', ch_chart_part: 'Horas por periodo y por registro', ch_col_dow: 'Día de la semana', ch_col_avg: 'Promedio', ch_col_days: 'Días', m_chk_h_by: 'Cambia la gráfica del mes: cada fecha, o los días de la semana juntos.', m_chk_h_by_e: 'Tocas «Por día de semana», deslizas y ves juntos todos tus lunes para compararlos, luego tus martes.', ch_prev: 'Anterior', ch_next: 'Siguiente', ch_loading: 'Juntando tus checadas…', ch_retry: 'Volver a intentar', ch_fail: 'No pudimos traer esta parte.',
        ch_all: 'Suma de tus registros', ch_t_personal: 'Personal', ch_t_team: 'Equipo', ch_t_biz: 'Empleos', ch_t_jobs: 'Trabajos', ch_filter_all: 'Todas', ch_filter_aria: 'Elige qué registro ver',
        ch_kpi_days: 'Días con checada', ch_kpi_avg: 'Promedio por día', ch_kpi_extra: 'Tiempo extra', ch_kpi_late: 'Llegadas tarde',
        ch_table: 'Ver como tabla', ch_table_off: 'Ocultar la tabla', ch_col_type: 'Registro', ch_col_worked: 'Trabajado', ch_col_target: 'Jornada', ch_col_total: 'Total', ch_chart: 'Horas por día y por registro',
        ch_of: 'de {t} de tu jornada', ch_of_group: 'de {t} del horario del grupo', ch_of_biz: 'de {t} de tu turno', ch_nojor: 'Sin jornada', ch_setjor: 'Ponla en tu perfil', ch_extra: 'Extra {t}', ch_late: 'Tarde: {n}', ch_absent: 'Faltas: {n}',
        ch_sample: 'Ejemplo: así se verá cuando cheques', ch_none: 'Sin checadas en este periodo.',
        ch_k_target: 'Tu jornada del periodo', ch_k_xday: 'Extra por día', ch_k_xweek: 'Extra por semana', ch_k_met: 'Días cumplidos', ch_k_met_v: '{n} de {m}', ch_k_breaks: 'Descansos y comidas', ch_k_abs: 'Faltas', ch_k_visits: 'Visitas', ch_k_clients: 'Clientes', ch_k_done: 'Terminadas', ch_k_pend: 'Por volver', ch_k_avgv: 'Promedio por visita',
        ch_col_day: 'Día', ch_col_extra: 'Extra', ch_extra_note: 'Extra por día: lo que pasas de tu jornada cada día. Por semana: lo que pasas de la suma de tu semana. No se suman entre sí.', ch_legal: 'Es tu registro de horas: no calcula sueldo ni es una nómina.',
        ch_bal_h: 'Tiempo libre', ch_bal: 'Tu saldo', ch_bal_earned: 'Extra ganado (último año)', ch_bal_used: 'Usado o en espera', ch_bal_off: 'Tu negocio todavía no define cómo se cambia el tiempo extra por tiempo libre. Pregúntale a RH.', ch_bal_line: 'Saldo de tiempo libre: {t}',
        ch_late_min: 'Tarde {n} min', ch_noout: 'Sin salida', ch_fixed_me: 'Corregida por ti', ch_fixed_hr: 'Corregida por RH', ch_outside: 'Fuera del lugar', ch_noloc: 'Sin ubicación', ch_break_t: 'Descanso {t}', ch_meal_t: 'Comida {t}',
        ch_early: 'Salida antes de tiempo: faltaron {t}', ch_au_pending: 'Por autorizar', ch_au_yes: 'Autorizada', ch_au_no: 'No autorizada', ch_au_covered: 'Ya completaste tu día',
        ch_fix: 'Corregir', ch_fix_missing: 'Corregir una checada', ch_fix_line: 'Corregida: {k} {h} · {r}', ch_fix_rm: 'Quitar', ch_r_forgot: 'Se me olvidó', ch_r_nosignal: 'No tuve señal', ch_r_other: 'Otro',
        ch_visit_act: 'Enviar o borrar', ch_res_done: 'Terminado', ch_res_return: 'Falta, regreso otro día', ch_res_failed: 'No se pudo',
        ch_face: 'Confirmada', ch_xt_h: 'Tiempo extra que pediste', ch_xt_cancel: 'Cancelar', ch_xt_cancelled: 'Solicitud cancelada.', ch_xs_pending: 'Por autorizar', ch_xs_approved: 'Autorizado', ch_xs_rejected: 'No autorizado', ch_reqs_h: 'Solicitudes de tiempo libre', ch_req_cancel: 'Cancelar', ch_st_pending: 'Pendiente', ch_st_approved: 'Autorizada', ch_st_rejected: 'Rechazada', ch_st_cancelled: 'Cancelada', ch_by: 'Lo decidió {name}',
        ch_team_today: '«{g}» hoy', ch_st_in: 'En turno', ch_st_break: 'En descanso', ch_st_out: 'Ya salieron', ch_st_none: 'Sin checar', ch_team_hours: 'Horas de tu gente en este periodo', ch_team_nogroup: 'Todavía no estás en un equipo. Crea uno o entra con un código.', ch_team_go: 'Ir a Equipo', ch_team_new: 'Crear o entrar a un equipo', ch_team_byperson: 'Horas por persona',
        ch_biz_none: 'Todavía no agregas un empleo. Escanea el código QR que te dé RH.', ch_biz_go: 'Agregar mi empleo', ch_jobs_sum: '{v} visita(s) · {c} cliente(s)', ch_jobs_clients: 'Tiempo por cliente',
        ch_log_h: 'Mis checadas', ch_day_none: 'Ese día no hay checadas.', ch_line: 'Línea del día', ch_ongoing: 'En curso', ch_absent_day: 'Falta', ch_abs_key: 'Borde rojo: falta en tu empleo', ch_where: 'Dónde estuve',
        ch_k_in: 'Entrada', ch_k_out: 'Salida', ch_k_break_start: 'Descanso', ch_k_break_end: 'Regreso', ch_k_meal: 'Comida', ch_k_meal_end: 'Regreso de comer', ch_k_xin: 'Extra: inicio', ch_k_xout: 'Extra: fin', ch_added: 'Agregado por ti', ch_added_chip: 'Agregaste {t}', ch_dur: 'duró {t}', ch_site: 'sitio', ch_close: 'Cerrar', ch_out_of: 'Fuera de {p}',
        m_chk_h_range: 'Cambia cuánto ves: semana, catorcena, quincena, mes o año.', m_chk_h_range_e: 'Tocas «Año» para ver todo 2026, mes por mes.', m_chk_h_shift: 'Cambia en qué semana empieza tu catorcena.', m_chk_h_shift_e: 'Si tu pago empieza una semana después, tócalo y las fechas se recorren.', 
        m_chk_h_prev: 'Va al periodo anterior.', m_chk_h_prev_e: 'La semana pasada.', m_chk_h_next: 'Va al periodo siguiente.', m_chk_h_next_e: 'Regresas a esta semana.',
        m_chk_h_table: 'Enseña las mismas cifras en una tabla.', m_chk_h_table_e: 'Para leer las horas exactas.',
        m_chk_h_hours: 'Abre las horas de la quincena de cada persona de tu grupo: sus días, retardos y el archivo para descargar.', m_chk_h_hours_e: 'Vas a pagar la quincena y revisas cuántas horas hizo cada quien.',
        m_chk_h_go: 'Te lleva a checar en ese registro.', m_chk_h_go_e: 'Tocas «Agregar mi empleo».',
        m_chk_h_day: 'Enseña las checadas de ese día.', m_chk_h_day_e: 'Tocas el lunes y ves a qué hora entraste.', m_chk_h_filter: 'Cada ícono es un registro: al tocarlo sale su nombre y ves solo lo suyo, en Análisis y en Mis checadas. El número es cuántas checadas tiene en esas fechas.', m_chk_h_filter_e: 'Tocas la llave: sale «Trabajos».',
        m_chk_h_multi: 'Cambia entre ver toda la semana, catorcena, quincena o mes, un solo día o juntar varios.', m_chk_h_multi_e: 'Tocas «Varios días» y eliges lunes y miércoles.', m_chk_h_open: 'Abre o cierra el mes o el día que tocas.', m_chk_h_open_e: 'Tocas diciembre y salen sus días; tocas el miércoles y ves a qué hora entraste.', m_chk_h_pick: 'Marca o quita los días de una vez.', m_chk_h_pick_e: '«Todos con checada» marca cada día que tiene algo.', m_chk_h_spot: 'Acerca el mapa de abajo a ese lugar. Toca otra vez para ver todos.', m_chk_h_spot_e: 'Tocas «Casa» y el mapa muestra dónde checaste ahí.', m_chk_h_all: 'Regresa el mapa a todos los lugares del día.', m_chk_h_all_e: 'Después de acercar uno.', m_chk_h_name: 'Guarda este lugar con ese nombre en «Mis lugares».', m_chk_h_name_e: 'Tocas «Trabajo» y desde ahora sale así en vez de la calle.', m_chk_h_other: 'Abre una casilla para escribir otro nombre.', m_chk_h_other_e: 'Por ejemplo «Gimnasio».', m_chk_h_save: 'Guarda el lugar con el nombre que escribiste.', m_chk_h_save_e: 'Escribes «Taller» y tocas «Guardar».', m_chk_h_retry: 'Vuelve a pedir los datos.', m_chk_h_retry_e: 'Cuando regresa la señal.',
        m_chk_h_fix: 'Te lleva a «Checar» con esa sola marca abierta, para poner la hora real.', m_chk_h_fix_e: 'Ayer se te olvidó la salida: tocas «Corregir» y pones la hora.',
        m_chk_h_unfix: 'Te lleva a «Checar» para quitar esa corrección.', m_chk_h_unfix_e: 'Pusiste mal la hora: la quitas y la vuelves a poner.',
        m_chk_h_visit: 'Te lleva a «Checar» con esa visita, para mandar el enlace a tu cliente o borrarla.', m_chk_h_visit_e: 'Tu cliente te pide el comprobante: lo mandas.',
        m_chk_h_xcancel: 'Cancela un tiempo extra que todavía no te contestan.', m_chk_h_xcancel_e: 'Te equivocaste de día: lo cancelas.', m_chk_h_reqcancel: 'Te lleva a «Checar» para cancelar esa solicitud de tiempo libre.', m_chk_h_reqcancel_e: 'Cambió tu plan: la cancelas.',
    },
    en: {
        ch_week: 'Week', ch_month: 'Month', ch_fortnight: '14 days', ch_half: 'Half month', ch_year: 'Year', ch_range_aria: 'How much to see', ch_p_week: 'Week {n}', ch_p_weeks: 'Weeks {a} and {b}', ch_p_weeks_to: 'Weeks {a} to {b}', ch_p_half1: '1st half of the month', ch_p_half2: '2nd half of the month', ch_p_year: 'Whole year', ch_cat_shift: 'Does your two-week period start on another week? Switch', ch_chart_m: 'Hours by month and record', ch_col_month: 'Month', ch_by_aria: 'How to see the month', ch_by_date: 'By date', ch_by_dow: 'By weekday', ch_multi_aria: 'How many days to see', ch_multi_whole: 'Whole month', ch_sum_h: 'Month summary', ch_sum_h_week: 'Week summary', ch_sum_h_fortnight: '14-day summary', ch_sum_h_half: 'Half month summary', ch_multi_whole_week: 'Whole week', ch_multi_whole_fortnight: 'All 14 days', ch_multi_whole_half: 'Whole half', ch_hist_h_week: 'Week history', ch_hist_h_fortnight: '14-day history', ch_hist_h_half: 'Half month history', ch_month_none_week: 'No punches this week.', ch_month_none_fortnight: 'No punches in these 14 days.', ch_month_none_half: 'No punches this half month.', ch_hist_h: 'Month history', ch_month_none: 'No punches this month.', ch_hist_hint: 'Tap a day to see its punches.', ch_year_h: 'History of the year', ch_sum_year: 'Summary of the year', ch_year_tap: 'Tap a month to see its days.', ch_year_none: 'No punches this year.', ch_mo_day1: '1 day', ch_mo_days: '{n} days', ch_multi_one: 'One day', ch_multi_many: 'Several days', ch_multi_all: 'All with punches', ch_multi_none: 'Clear all', ch_multi_hint: 'Tap the days you want to see on the calendar.', ch_multi_n: '{n} days', ch_multi_n1: '1 day', ch_dow_note: 'Mondays together, Tuesdays together… “avg” counts only the days you punched.', ch_swipe: 'Swipe sideways to see every day', ch_avg_s: 'avg {t}', ch_cmp_half: 'Both halves of {m}.', ch_cmp_fort: 'The two-week periods ending in {m}.', ch_chart_dow: 'Hours by date, grouped by weekday', ch_chart_part: 'Hours by period and record', ch_col_dow: 'Weekday', ch_col_avg: 'Average', ch_col_days: 'Days', m_chk_h_by: 'Changes the month chart: each date, or weekdays grouped together.', m_chk_h_by_e: 'Tap “By weekday”, swipe and see all your Mondays together to compare them, then your Tuesdays.', ch_prev: 'Previous', ch_next: 'Next', ch_loading: 'Gathering your punches…', ch_retry: 'Try again', ch_fail: 'We could not load this part.',
        ch_all: 'All your records added up', ch_t_personal: 'Personal', ch_t_team: 'Team', ch_t_biz: 'Jobs', ch_t_jobs: 'Gigs', ch_filter_all: 'All', ch_filter_aria: 'Choose which record to see',
        ch_kpi_days: 'Days with punches', ch_kpi_avg: 'Average per day', ch_kpi_extra: 'Overtime', ch_kpi_late: 'Late arrivals',
        ch_table: 'View as a table', ch_table_off: 'Hide the table', ch_col_type: 'Record', ch_col_worked: 'Worked', ch_col_target: 'Schedule', ch_col_total: 'Total', ch_chart: 'Hours by day and record',
        ch_of: 'of {t} of your schedule', ch_of_group: 'of {t} of the group schedule', ch_of_biz: 'of {t} of your shift', ch_nojor: 'No schedule', ch_setjor: 'Set it in your profile', ch_extra: 'Overtime {t}', ch_late: 'Late: {n}', ch_absent: 'Absences: {n}',
        ch_sample: 'Sample: this is how it will look once you clock', ch_none: 'No punches in this period.',
        ch_k_target: 'Your schedule for the period', ch_k_xday: 'Overtime per day', ch_k_xweek: 'Overtime per week', ch_k_met: 'Days met', ch_k_met_v: '{n} of {m}', ch_k_breaks: 'Breaks and meals', ch_k_abs: 'Absences', ch_k_visits: 'Visits', ch_k_clients: 'Clients', ch_k_done: 'Finished', ch_k_pend: 'To come back', ch_k_avgv: 'Average per visit',
        ch_col_day: 'Day', ch_col_extra: 'Overtime', ch_extra_note: 'Per day: what you go over your schedule each day. Per week: what you go over your weekly total. They do not add up.', ch_legal: 'It is your record of hours: it does not calculate pay and is not a payroll.',
        ch_bal_h: 'Time off', ch_bal: 'Your balance', ch_bal_earned: 'Overtime earned (last year)', ch_bal_used: 'Used or waiting', ch_bal_off: 'Your business has not defined yet how overtime turns into time off. Ask HR.', ch_bal_line: 'Time-off balance: {t}',
        ch_late_min: 'Late {n} min', ch_noout: 'No clock-out', ch_fixed_me: 'Corrected by you', ch_fixed_hr: 'Corrected by HR', ch_outside: 'Outside the place', ch_noloc: 'No location', ch_break_t: 'Break {t}', ch_meal_t: 'Meal {t}',
        ch_early: 'Left early: {t} short', ch_au_pending: 'Waiting for approval', ch_au_yes: 'Approved', ch_au_no: 'Not approved', ch_au_covered: 'You made up your day',
        ch_fix: 'Correct', ch_fix_missing: 'Correct a punch', ch_fix_line: 'Corrected: {k} {h} · {r}', ch_fix_rm: 'Remove', ch_r_forgot: 'I forgot', ch_r_nosignal: 'I had no signal', ch_r_other: 'Other',
        ch_visit_act: 'Send or delete', ch_res_done: 'Finished', ch_res_return: 'Not yet, I come back another day', ch_res_failed: 'Could not be done',
        ch_face: 'Confirmed', ch_xt_h: 'Overtime you asked for', ch_xt_cancel: 'Cancel', ch_xt_cancelled: 'Request cancelled.', ch_xs_pending: 'Waiting for approval', ch_xs_approved: 'Approved', ch_xs_rejected: 'Not approved', ch_reqs_h: 'Time-off requests', ch_req_cancel: 'Cancel', ch_st_pending: 'Pending', ch_st_approved: 'Approved', ch_st_rejected: 'Rejected', ch_st_cancelled: 'Cancelled', ch_by: 'Decided by {name}',
        ch_team_today: '“{g}” today', ch_st_in: 'On shift', ch_st_break: 'On break', ch_st_out: 'Left', ch_st_none: 'Not clocked', ch_team_hours: 'Your people’s hours in this period', ch_team_nogroup: 'You are not in a team yet. Create one or join with a code.', ch_team_go: 'Go to Team', ch_team_new: 'Create or join a team', ch_team_byperson: 'Hours by person',
        ch_biz_none: 'You have not added a job yet. Scan the QR code HR gives you.', ch_biz_go: 'Add my job', ch_jobs_sum: '{v} visit(s) · {c} client(s)', ch_jobs_clients: 'Time per client',
        ch_log_h: 'My punches', ch_day_none: 'No punches that day.', ch_line: 'Day line', ch_ongoing: 'In progress', ch_absent_day: 'Absent', ch_abs_key: 'Red border: absence at your job', ch_where: 'Where I was',
        ch_k_in: 'Clock in', ch_k_out: 'Clock out', ch_k_break_start: 'Break', ch_k_break_end: 'Back', ch_k_meal: 'Meal', ch_k_meal_end: 'Back from the meal', ch_k_xin: 'Extra: start', ch_k_xout: 'Extra: end', ch_added: 'Added by you', ch_added_chip: 'You added {t}', ch_dur: 'lasted {t}', ch_site: 'place', ch_close: 'Close', ch_out_of: 'Outside {p}',
        m_chk_h_range: 'Changes how much you see: week, 14 days, half month, month or year.', m_chk_h_range_e: 'Tap “Year” to see all of 2026, month by month.', m_chk_h_shift: 'Changes which week your two-week period starts on.', m_chk_h_shift_e: 'If your pay period starts a week later, tap it and the dates move.', 
        m_chk_h_prev: 'Goes to the previous period.', m_chk_h_prev_e: 'Last week.', m_chk_h_next: 'Goes to the next period.', m_chk_h_next_e: 'Back to this week.',
        m_chk_h_table: 'Shows the same figures as a table.', m_chk_h_table_e: 'To read the exact hours.',
        m_chk_h_hours: 'Opens the hours of the fortnight for each person of your group: days, lateness and the file to download.', m_chk_h_hours_e: 'You are about to pay the fortnight and check how many hours each one did.',
        m_chk_h_go: 'Takes you to clock in that record.', m_chk_h_go_e: 'Tap “Add my job”.',
        m_chk_h_day: 'Shows the punches of that day.', m_chk_h_day_e: 'Tap Monday to see when you clocked in.', m_chk_h_filter: 'Each icon is one record: tap it to see its name and only its information, in Analysis and in My punches. The number is how many punches it has in those dates.', m_chk_h_filter_e: 'Tap the wrench: it says “Gigs”.',
        m_chk_h_multi: 'Switches between the whole week, 14 days, half month or month, one day or several together.', m_chk_h_multi_e: 'Tap “Several days” and choose Monday and Wednesday.', m_chk_h_open: 'Opens or closes the month or day you tap.', m_chk_h_open_e: 'Tap December to see its days; tap Wednesday to see when you clocked in.', m_chk_h_pick: 'Marks or clears days all at once.', m_chk_h_pick_e: '“All with punches” marks every day that has something.', m_chk_h_spot: 'Zooms the map below to that place. Tap again to see all of them.', m_chk_h_spot_e: 'Tap “Home” and the map shows where you punched there.', m_chk_h_all: 'Takes the map back to all the places of the day.', m_chk_h_all_e: 'After zooming into one.', m_chk_h_name: 'Saves this place with that name in “My places”.', m_chk_h_name_e: 'Tap “Work” and from then on it shows instead of the street.', m_chk_h_other: 'Opens a box to type another name.', m_chk_h_other_e: 'For example “Gym”.', m_chk_h_save: 'Saves the place with the name you typed.', m_chk_h_save_e: 'Type “Workshop” and tap “Save”.', m_chk_h_retry: 'Asks for the data again.', m_chk_h_retry_e: 'When the signal is back.',
        m_chk_h_fix: 'Takes you to “Clock” with only that punch open, to set the real time.', m_chk_h_fix_e: 'You forgot to clock out yesterday: tap “Correct” and set the time.',
        m_chk_h_unfix: 'Takes you to “Clock” to remove that correction.', m_chk_h_unfix_e: 'You set the wrong time: remove it and set it again.',
        m_chk_h_visit: 'Takes you to “Clock” with that visit, to send the link to your client or delete it.', m_chk_h_visit_e: 'Your client asks for the proof: you send it.',
        m_chk_h_xcancel: 'Cancels overtime that has not been answered yet.', m_chk_h_xcancel_e: 'You picked the wrong day: you cancel it.', m_chk_h_reqcancel: 'Takes you to “Clock” to cancel that time-off request.', m_chk_h_reqcancel_e: 'Your plan changed: you cancel it.',
    },
};

const TYPES = ['personal', 'team', 'biz', 'jobs'];
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    all: svg('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>'),
    personal: svg('<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>'),
    team: svg('<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.4 3.4 0 0 1 0 6.8M18 14.6a6.5 6.5 0 0 1 3.5 5.4"/>'),
    biz: svg('<rect x="3.5" y="7.5" width="17" height="12.5" rx="2.5"/><path d="M9 7.5V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8v1.7M3.5 13h17"/>'),
    jobs: svg('<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.5 2.5 0 0 1-3.5-3.5L16 8"/><path d="M14.5 6.5l1.8-3a4.4 4.4 0 0 1 4.2 4.2l-3 1.8"/>'),
};

const isoDay = (d) => d.toISOString().slice(0, 10);
const addDays = (date, n) => isoDay(new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000));
const localToday = () => isoDay(new Date(Date.now() - new Date().getTimezoneOffset() * 60000));
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const dowOf = (date) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
const minOf = (time, nextDay) => { const m = /^(\d{1,2}):(\d{2})$/.exec(time || ''); return m ? Number(m[1]) * 60 + Number(m[2]) + (nextDay ? 1440 : 0) : null; };
const n0 = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// Catorcena: dos semanas seguidas contadas desde el lunes de la semana 1 de 2026; con `shift` empieza la otra semana (cada negocio tiene la suya)
const CAT_ANCHOR = '2025-12-29';
// número de semana (la del año, de lunes a domingo; la 1 es la del primer jueves)
function weekNo(date) {
    const thu = Date.parse(`${addDays(date, 3 - dowOf(date))}T00:00:00Z`);
    const jan4 = `${new Date(thu).getUTCFullYear()}-01-04`;
    return 1 + Math.round(((thu - Date.parse(`${jan4}T00:00:00Z`)) / 86400000 - 3 + dowOf(jan4)) / 7);
}
function periodOf(range, offset, today, shift = 0) {
    if (range === 'year') { const y = Number(today.slice(0, 4)) + offset; return { from: `${y}-01-01`, to: `${y}-12-31` }; }
    if (range === 'half') { // quincena: del 1 al 15 y del 16 a fin de mes
        const n = Number(today.slice(0, 4)) * 24 + (Number(today.slice(5, 7)) - 1) * 2 + (Number(today.slice(8)) > 15 ? 1 : 0) + offset;
        const y = Math.floor(n / 24); const m = Math.floor((n % 24) / 2); const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
        return n % 2 ? { from: `${ym}-16`, to: isoDay(new Date(Date.UTC(y, m + 1, 0))) } : { from: `${ym}-01`, to: `${ym}-15` };
    }
    if (range === 'fortnight') {
        const anchor = addDays(CAT_ANCHOR, 7 * shift);
        const n = Math.floor(Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${anchor}T00:00:00Z`)) / 86400000) / 14);
        const from = addDays(anchor, (n + offset) * 14);
        return { from, to: addDays(from, 13) };
    }
    if (range === 'month') {
        const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + offset);
        const from = isoDay(d); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0);
        return { from, to: isoDay(d) };
    }
    const from = addDays(today, -dowOf(today) + 7 * offset);
    return { from, to: addDays(from, 6) };
}
// Quincena y catorcena se comparan con las de SU mes: las dos quincenas, o las catorcenas que terminan en ese mes
function partsOf(range, p) {
    if (range === 'half') {
        const ym = p.from.slice(0, 7); const last = isoDay(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0)));
        return [{ from: `${ym}-01`, to: `${ym}-15` }, { from: `${ym}-16`, to: last }];
    }
    if (range !== 'fortnight') return null;
    const ym = p.to.slice(0, 7); const out = [p];
    for (let f = addDays(p.from, -14); addDays(f, 13).startsWith(ym); f = addDays(f, -14)) out.unshift({ from: f, to: addDays(f, 13) });
    for (let f = addDays(p.from, 14); addDays(f, 13).startsWith(ym); f = addDays(f, 14)) out.push({ from: f, to: addDays(f, 13) });
    return out;
}
const datesOf = (p) => { const out = []; for (let d = p.from; d <= p.to; d = addDays(d, 1)) out.push(d); return out; };
// los tramos trabajados de un día (entre Entrada/Regreso y Descanso/Salida); si sigue abierto y es hoy, llega hasta ahorita
function segsOf(punches, date, today) {
    const out = []; let start = null;
    (punches || []).forEach((p) => {
        const t = minOf(p.time, p.nextDay); if (t === null) return;
        if (p.kind === 'in' || p.kind === 'break_end') { if (start === null) start = t; } else if ((p.kind === 'break_start' || p.kind === 'out') && start !== null) { out.push([start, Math.max(t, start)]); start = null; }
    });
    if (start !== null) out.push([start, date === today ? Math.max(nowMin(), start) : start, true]);
    return out;
}

window.ChkHome = { make(H, O) {
    const { S, esc } = H; const T = (k, p) => H.T(k, p);
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const readShift = () => { try { return localStorage.getItem('mi.chk.cat') === '1' ? 1 : 0; } catch { return 0; } };
    const X = { range: 'week', offset: 0, key: '', loading: '', m: null, at: 0, table: false, day: '', filter: 'all', seq: 0, shift: readShift(), anim: false, by: 'date', sx: {}, multi: false, days: [], all: true, open: [] };
    const reset = () => { if (spots) spots.reset(); Object.assign(X, { range: 'week', offset: 0, key: '', loading: '', m: null, at: 0, table: false, day: '', filter: 'all', shift: readShift(), anim: false, by: 'date', multi: false, days: [], all: true, open: [] }); X.seq += 1; };
    const loc = () => H.locale();
    const modes = () => TYPES.filter((t) => O.modes().includes(t));
    const hm = (m) => { const v = Math.round(n0(m)); const h = Math.floor(v / 60); const r = v % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
    const short = (m) => (m >= 60 ? `${Math.round(m / 6) / 10}h` : `${Math.round(m)}m`);
    const fmt = (date, o) => new Date(`${date}T00:00:00Z`).toLocaleDateString(loc(), { timeZone: 'UTC', ...o }).replace(/\./g, '');
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
    const clock = (min) => new Date(Date.UTC(2000, 0, 1, Math.floor(min / 60) % 24, min % 60)).toLocaleTimeString(loc(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
    const period = () => periodOf(X.range, X.offset, localToday(), X.shift);
    const keyNow = () => { const p = period(); return `${X.range}|${p.from}|${p.to}|${modes().join(',')}`; };
    // dos renglones siempre (así no salta la pantalla): arriba el número de semana (o la quincena) en el color de la app; abajo las fechas
    const periodTop = (p, range = X.range) => {
        if (range === 'week') return T('ch_p_week', { n: weekNo(p.from) });
        if (range === 'fortnight') return T('ch_p_weeks', { a: weekNo(p.from), b: weekNo(addDays(p.from, 7)) });
        if (range === 'half') return T(p.from.slice(8) === '01' ? 'ch_p_half1' : 'ch_p_half2');
        if (range === 'month') return T('ch_p_weeks_to', { a: weekNo(p.from), b: weekNo(p.to) });
        return T('ch_p_year');
    };
    const periodSub = (p, range = X.range) => {
        if (range === 'year') return p.from.slice(0, 4);
        if (range === 'month') return cap(fmt(p.from, { month: 'long', year: 'numeric' }));
        const year = p.to.slice(0, 4) === localToday().slice(0, 4) ? '' : ` ${p.to.slice(0, 4)}`;
        return `${fmt(p.from, { day: 'numeric', month: 'short' })} – ${fmt(p.to, { day: 'numeric', month: 'short' })}${year}`;
    };
    const inHome = () => S.view === 'checador' && !!O.top();
    const paint = () => { if (inHome() && !S.modal) H.render(); };

    // ------------------------------------------------------------ juntar lo de los cuatro
    async function get(path) { try { return await H.api('GET', path); } catch (e) { if (e && e.code === 'UNAUTHENTICATED') { H.fail(e, true); throw e; } return { failed: true }; } }
    // «Dónde checaste» (chk-spots.js): apodo o calle de cada checada y el mapa de abajo
    const spots = window.ChkSpots ? window.ChkSpots.make({ api: (...a) => H.api(...a), lang: () => H.lang(), toast: (m) => H.toast(m), paint: () => paint(), fail: (e, x) => H.fail(e, x), saved: (place) => { if (X.m) X.m.places = [...(X.m.places || []), place]; } }) : null;
    async function loadTeam(q, p, tz, mineOnly) {
        const g = await get('/chkt/groups'); if (g.failed) return { failed: true };
        const member = []; const owned = [];
        for (const x of (g.member || []).slice(0, 3)) member.push({ id: x.id, name: x.name, data: await get(`/chkt/g/${encodeURIComponent(x.id)}/days?${q}`) });
        const today = localToday();
        for (const x of (mineOnly ? [] : (g.owned || []).slice(0, 3))) {
            const id = encodeURIComponent(x.id);
            owned.push({ id: x.id, name: x.name, sum: await get(`/chkt/groups/${id}/summary?${q}`), today: today >= p.from && today <= p.to ? await get(`/chkt/groups/${id}/today?tz=${tz}`) : null });
        }
        return { member, owned };
    }
    async function loadBiz(q) {
        const out = [];
        for (const l of (O.links() || []).slice(0, 5)) out.push({ id: l.id, name: l.business, data: await get(`/chk/${encodeURIComponent(l.id)}/days?${q}`) });
        return out;
    }
    // el saldo de tiempo libre y las solicitudes de cada empleo (el negocio los da aparte)
    async function loadTt(tz) {
        const out = [];
        for (const l of (O.links() || []).slice(0, 5)) out.push({ id: l.id, name: l.business, data: await get(`/chk/${encodeURIComponent(l.id)}/tt?tz=${tz}`) });
        return out;
    }
    // lo trabajado en los periodos del mes, para compararlos (solo las columnas; las cifras siguen siendo del periodo elegido)
    async function loadCmp(parts, has, tz, mine, kindsP) {
        const p = { from: parts[0].from, to: parts[parts.length - 1].to }; const q = `from=${p.from}&to=${p.to}&tz=${tz}`;
        const [personal, team, biz, jobs, kinds] = await Promise.all([
            has.includes('personal') && mine ? get(`/chkp/days?${q}`) : null,
            has.includes('team') ? loadTeam(q, p, tz, true) : null,
            has.includes('biz') ? loadBiz(q) : null,
            has.includes('jobs') && mine ? get(`/chkw/visits?from=${p.from}&to=${p.to}`) : null,
            kindsP,
        ]);
        return { ...build(p, has, { personal, team, biz, jobs, kinds }, 'cmp'), parts };
    }
    async function load() {
        const p = period(); const has = modes(); const range = X.range; const key = keyNow();
        if (X.loading === key) return; X.loading = key; const seq = X.seq; X.rev = window.ChkSpots ? window.ChkSpots.rev : 0;
        const tz = -new Date().getTimezoneOffset(); const q = `from=${p.from}&to=${p.to}&tz=${tz}`; const mine = O.persAccess();
        try {
            const parts = partsOf(range, p); const span = parts ? { from: parts[0].from, to: parts[parts.length - 1].to } : p;
            const kindsP = mine ? get(`/chkp/jornadas?from=${span.from}&to=${span.to}`) : null; // con fechas: quincena y mes cambian de un periodo a otro
            const [personal, team, biz, jobs, kinds, fx, tt, cmp, places] = await Promise.all([
                has.includes('personal') && mine ? get(`/chkp/days?${q}`) : null,
                has.includes('team') ? loadTeam(q, p, tz) : null,
                has.includes('biz') ? loadBiz(q) : null,
                has.includes('jobs') && mine ? get(`/chkw/visits?from=${p.from}&to=${p.to}`) : null,
                kindsP,
                has.includes('personal') && mine ? get(`/chkp/fixes?tz=${tz}`) : null, // qué checada olvidada se le puede corregir (para el botón «Corregir»)
                has.includes('biz') ? loadTt(tz) : null,
                parts ? loadCmp(parts, has, tz, mine, kindsP) : null,
                mine ? get('/chkp/places') : null, // sus apodos (Casa, Trabajo…) para nombrar dónde checó
            ]);
            if (seq !== X.seq) return;
            if (key !== keyNow()) { if (X.loading === key) X.loading = ''; return; }
            X.m = build(p, has, { personal, team, biz, jobs, kinds, fx, tt }, range); X.m.cmp = cmp; X.m.places = (places && places.places) || []; X.key = key; X.at = Date.now();
        } catch { /* la sesión ya no vale: H.fail enseña la entrada */ }
        if (X.loading === key) X.loading = '';
        paint();
    }
    // para «Reporte» (chk-report.js): las checadas de cualquier periodo (hasta un año), sin tocar lo que se está viendo. Si una fuente falla, falla todo: un reporte no puede salir incompleto sin decirlo
    async function loadRange(p, has, opt = {}) {
        const tz = -new Date().getTimezoneOffset(); const q = `from=${p.from}&to=${p.to}&tz=${tz}`; const mine = O.persAccess();
        const long = datesOf(p).length > 62;
        const [personal, team, biz, jobs, kinds, places] = await Promise.all([
            has.includes('personal') && mine ? get(`/chkp/days?${q}`) : null,
            has.includes('team') ? loadTeam(q, p, tz, true) : null,
            has.includes('biz') ? loadBiz(q) : null,
            has.includes('jobs') && mine ? get(`/chkw/visits?from=${p.from}&to=${p.to}`) : null,
            mine ? get(`/chkp/jornadas?from=${p.from}&to=${p.to}`) : null,
            mine && !opt.noPlaces ? get('/chkp/places') : null,
        ]);
        const bad = (x) => !!(x && x.failed);
        if (!opt.tolerant && (bad(personal) || bad(team) || bad(jobs) || (team && team.member && team.member.some((g) => bad(g.data))) || (biz || []).some((l) => bad(l.data)))) throw new Error('CHK_REPORT_LOAD');
        return { ...build(p, has, { personal, team, biz, jobs, kinds }, long ? 'year' : 'report'), places: (places && places.places) || [] };
    }
    // un solo modelo para las dos pantallas: minutos por día y registro, sus cifras y los bloques de cada día
    function build(p, has, raw, range) {
        const today = localToday(); const dates = datesOf(p);
        const upto = (d) => range !== 'year' || d <= today; // viendo el año, la jornada cuenta solo hasta hoy (no la de los meses que faltan)
        const days = Object.fromEntries(dates.map((d) => [d, {}])); const blocks = Object.fromEntries(dates.map((d) => [d, []]));
        const types = Object.fromEntries(has.map((t) => [t, { worked: 0, target: 0, extra: 0, late: 0, absent: 0, failed: false, src: '' }]));
        const kinds = (raw.kinds && raw.kinds.kinds) || {};
        // la jornada de cada día de cada registro (para la rayita de la gráfica y la tabla)
        const tgt = Object.fromEntries(has.map((t) => [t, {}]));
        // lo extra y los descansos de cada día (la tarjeta de Inicio los enseña)
        const xtra = Object.fromEntries(has.map((t) => [t, {}])); const rest = Object.fromEntries(has.map((t) => [t, {}]));
        const addDay = (map, type, date, minutes) => { if (days[date] && n0(minutes) > 0) map[type][date] = (map[type][date] || 0) + n0(minutes); };
        const addTgt = (type, date, minutes) => { if (days[date] && upto(date) && minutes > 0) tgt[type][date] = (tgt[type][date] || 0) + minutes; };
        const ownTarget = (kind) => { const j = kinds[kind]; return j && j.defined ? dates.filter(upto).reduce((a, d) => { const m = n0(j.dates ? j.dates[d] : j.minutes[dowOf(d)]); addTgt(kind, d, m); return a + m; }, 0) : 0; };
        const add = (type, date, minutes) => { if (days[date] && minutes > 0) days[date][type] = (days[date][type] || 0) + minutes; };
        // res = la respuesta de ese registro: { days, early, corrections }
        const dayBlocks = (type, ref, ctx, res) => ((res && res.days) || []).forEach((d) => {
            if (!blocks[d.date]) return;
            const punches = (d.punches || []).filter((x) => x.kind !== 'open');
            const early = (res.early || []).filter((e) => e.date === d.date); const fixes = (res.corrections || []).filter((f) => f.date === d.date);
            if (d.absent) { blocks[d.date].push({ type, ref, ctx, date: d.date, absent: true, worked: 0, segs: [], punches: [], day: d, early: [], fixes }); return; }
            if (!punches.length && !n0(d.workedMin)) return;
            const segs = segsOf(punches, d.date, today);
            blocks[d.date].push({ type, ref, ctx, date: d.date, worked: n0(d.workedMin), segs, punches, ongoing: !!d.ongoing || segs.some((s) => s[2] && d.date === today), day: d, early, fixes });
        });
        // Personal
        if (types.personal) {
            const o = raw.personal; const t = types.personal;
            if (!o || o.failed) t.failed = !!o;
            else {
                (o.series || []).forEach((s) => { add('personal', s.date, n0(s.workedMin)); addTgt('personal', s.date, n0(s.targetMin)); addDay(xtra, 'personal', s.date, s.extraMin); addDay(rest, 'personal', s.date, s.breakMin); });
                const tt = o.total || {}; Object.assign(t, { worked: n0(tt.workedMin), target: n0(tt.targetMin), extra: n0(tt.extraDayMin), late: n0(tt.lateCount), src: 'own' });
                t.k = { defined: !!(o.jornada && o.jornada.defined), xday: n0(tt.extraDayMin), xweek: n0(tt.extraWeekMin), met: n0(tt.metDays), goal: n0(tt.goalDays), breaks: n0(tt.breakMin) };
                dayBlocks('personal', 0, '', o);
            }
        }
        // Equipo: SUS checadas en los grupos donde es integrante; lo de los grupos que dirige se enseña aparte en su tarjeta
        if (types.team) {
            const o = raw.team; const t = types.team; t.owned = []; t.groups = 0;
            t.member = [];
            if (!o || o.failed) t.failed = !!o;
            else {
                t.k = { xday: 0, xweek: 0, absent: 0 };
                o.member.forEach((g) => {
                    t.groups += 1; t.member.push(g.id);
                    if (g.data.failed) { t.failed = true; return; }
                    (g.data.series || []).forEach((s) => { add('team', s.date, n0(s.workedMin)); addTgt('team', s.date, n0(s.targetMin)); addDay(xtra, 'team', s.date, s.extraMin); addDay(rest, 'team', s.date, s.breakMin); });
                    const tt = g.data.total || {}; t.worked += n0(tt.workedMin); t.target += n0(tt.targetMin); t.extra += n0(tt.extraDayMin); t.late += n0(tt.lateCount);
                    t.k.xday += n0(tt.extraDayMin); t.k.xweek += n0(tt.extraWeekMin); t.k.absent += n0(tt.absentCount);
                    if (n0(tt.targetMin)) t.src = 'group';
                    dayBlocks('team', g.id, g.name, g.data);
                    (g.data.extras || []).forEach((x) => (t.xts = t.xts || []).push({ ...x, ref: g.id, ctx: g.name }));
                });
                t.owned = o.owned.map((g) => ({
                    id: g.id, name: g.name,
                    summary: g.today && !g.today.failed ? g.today.summary || null : null,
                    people: g.sum && !g.sum.failed ? (g.sum.members || []).filter((x) => x.state === 'active').map((x) => ({ name: x.label, min: n0(x.workedMin) })) : [],
                }));
                if (!t.target) { t.target = ownTarget('team'); if (t.target) t.src = 'own'; }
            }
        }
        // Empleos: lo de cada negocio que lo ligó
        if (types.biz) {
            const o = raw.biz || []; const t = types.biz; t.links = o.map((l) => ({ id: l.id, name: l.name, min: 0 }));
            o.forEach((l, i) => {
                if (l.data.failed) { t.failed = true; return; }
                (l.data.days || []).forEach((d) => { add('biz', d.date, n0(d.workedMin)); addDay(xtra, 'biz', d.date, d.extraMin); addDay(rest, 'biz', d.date, d.breakMin); });
                const tt = l.data.total || {}; t.worked += n0(tt.workedMin); t.extra += n0(tt.extraMin); t.late += n0(tt.lateCount); t.absent += n0(tt.absentCount); t.links[i].min = n0(tt.workedMin);
                const sh = l.data.shift;
                if (sh && Array.isArray(sh.dayList)) { const len = (n0(sh.endMin) - n0(sh.startMin) + 1440) % 1440; const mine = dates.filter((d) => upto(d) && (range !== 'year' || d >= (sh.validFrom || '')) && sh.dayList.includes(dowOf(d))); mine.forEach((d) => addTgt('biz', d, len)); t.target += mine.length * len; t.src = 'biz'; }
                dayBlocks('biz', l.id, l.name, l.data);
                (l.data.extras || []).forEach((x) => (t.xts = t.xts || []).push({ ...x, ref: l.id, ctx: l.name }));
            });
            if (!t.target) { t.target = ownTarget('biz'); if (t.target) t.src = 'own'; }
            // saldo de tiempo libre y solicitudes de cada empleo
            t.bal = []; t.reqs = [];
            (raw.tt || []).forEach((x) => {
                const d = x.data; if (!d || d.failed || !d.rules) return;
                const b = d.balance || {}; const on = !!(d.rules.otOn && d.rules.ttDefined);
                t.bal.push({ id: x.id, name: x.name, on, available: Math.max(0, n0(b.availableMin)), earned: n0(b.earnedExtraMin), used: n0(b.usedMin) + n0(b.pendingMin) });
                (d.requests || []).forEach((r) => t.reqs.push({ ...r, link: x.id, business: x.name, canAsk: !!d.canAsk }));
            });
            t.reqs.sort((a, b) => String(b.day).localeCompare(String(a.day)));
        }
        // Trabajos: cada visita a un cliente
        if (types.jobs) {
            const o = raw.jobs; const t = types.jobs; t.visits = 0; t.clients = 0; t.byClient = [];
            if (!o || o.failed) t.failed = !!o;
            else {
                const tt = o.total || {}; t.worked = n0(tt.minutes); t.visits = n0(tt.visits); t.clients = n0(tt.clients); t.byClient = (o.byClient || []).slice(0, 5);
                t.k = { done: n0(tt.done), pending: n0(tt.pending) };
                (o.visits || []).forEach((v) => {
                    add('jobs', v.date, n0(v.minutes));
                    if (!blocks[v.date]) return;
                    const a = minOf(v.inTime); const b = v.open ? (v.date === today ? nowMin() : a) : minOf(v.outTime, v.outNext);
                    const punches = [{ kind: 'in', time: v.inTime, geo: v.geoIn }].concat(v.open ? [] : [{ kind: 'out', time: v.outTime, geo: v.geoOut, nextDay: v.outNext }]);
                    blocks[v.date].push({ type: 'jobs', ref: v.id, ctx: v.client, date: v.date, worked: n0(v.minutes), segs: a === null || b === null ? [] : [[a, Math.max(a, b), !!v.open]], punches, ongoing: !!v.open, visit: v, early: [], fixes: [] });
                });
                t.target = ownTarget('jobs'); if (t.target) t.src = 'own';
            }
        }
        dates.forEach((d) => blocks[d].sort((a, b) => (a.segs[0] ? a.segs[0][0] : 9999) - (b.segs[0] ? b.segs[0][0] : 9999)));
        const cands = (raw.fx && !raw.fx.failed && raw.fx.candidates) || [];
        return { range, p, dates, days, blocks, types, today, tgt, xtra, rest, cands };
    }

    // ------------------------------------------------------------ dibujos
    // columnas apiladas por registro; `mark` = la jornada de cada columna (rayita), `sample` = ejemplo punteado
    function columns(cols, keys, o = {}) {
        const W = 340; const Hh = 164; const L = 30; const R = 338; const Tp = 18; const Bm = 138; // el mes entero va en monthChart()
        const sum = (c) => keys.reduce((a, k) => a + n0(c.v[k]), 0);
        const maxH = Math.max(1, ...cols.map((c) => Math.max(sum(c), n0(c.mark)) / 60));
        const step = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 40].find((s) => maxH / s <= 3) || Math.ceil(maxH / 3);
        const top = Math.ceil(maxH / step) * step; const y = (h) => Bm - (h / top) * (Bm - Tp);
        let body = '';
        for (let h = 0; h <= top + 0.001; h += step) body += `<line x1="${L}" x2="${R}" y1="${y(h).toFixed(1)}" y2="${y(h).toFixed(1)}" class="${h ? 'gr' : 'ax'}"/><text x="${L - 5}" y="${(y(h) + 3.5).toFixed(1)}" class="tx r">${Math.round(h * 10) / 10}</text>`;
        const gw = (R - L) / cols.length; const bw = cols.length <= 3 ? Math.min(52, gw * 0.45) : Math.min(24, gw * 0.62);
        const best = Math.max(...cols.map(sum)); const few = cols.length <= 8;
        cols.forEach((c, i) => {
            const cx = L + gw * i + gw / 2; const x = (cx - bw / 2).toFixed(1); const total = sum(c);
            let base = Bm;
            keys.forEach((k) => {
                const v = n0(c.v[k]); if (v <= 0) return;
                const h = Math.max(2.5, (v / 60 / top) * (Bm - Tp));
                body += `<rect x="${x}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, h - 1.5).toFixed(1)}" rx="3" class="${o.sample ? 'smp' : `f-${k}`}"${c.dim ? ' opacity="0.38"' : ''}/>`;
                base -= h;
            });
            if (!total && !o.sample) body += `<line x1="${(cx - bw / 2 + 2).toFixed(1)}" x2="${(cx + bw / 2 - 2).toFixed(1)}" y1="${Bm - 2}" y2="${Bm - 2}" class="ex"/>`;
            if (n0(c.mark) > 0) body += `<line x1="${(cx - bw / 2 - 2).toFixed(1)}" x2="${(cx + bw / 2 + 2).toFixed(1)}" y1="${y(c.mark / 60).toFixed(1)}" y2="${y(c.mark / 60).toFixed(1)}" class="mk"/>`;
            if (total && !o.sample && (few || c.today || total === best)) body += `<text x="${cx.toFixed(1)}" y="${(Math.min(base, n0(c.mark) ? y(c.mark / 60) : base) - 4).toFixed(1)}" class="tx c b">${esc(short(total))}</text>`;
            body += `<text x="${cx.toFixed(1)}" y="${Bm + 16}" class="tx c${c.today ? ' b' : ''}">${esc(c.label)}</text>`;
        });
        return `<svg class="chkh-svg" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(o.aria || '')}">${body}</svg>`;
    }
    // El MES (Daniel, 2026-12-23: «los días empalmados, que la gráfica tenga barra desplazados y así tenerlos día por día»): cada día con su ancho fijo y se desliza de lado; las horas se quedan quietas.
    // «Por día de semana»: las mismas fechas, con los lunes juntos, los martes juntos… y el promedio de cada grupo arriba
    function monthChart(m, keys, marked, aria, id, plain) {
        const dow = !plain && byDow(m); const CW = 30; const GAP = 14; const L = 26; const Bm = 138; const Tp = dow ? 40 : 18; const Hh = dow ? 158 : 170;
        const sum = (c) => keys.reduce((a, k) => a + n0(c.v[k]), 0);
        const groups = (dow ? [0, 1, 2, 3, 4, 5, 6].map((i) => ({ name: cap(fmt(addDays('2024-01-01', i), { weekday: 'long' })), dates: m.dates.filter((d) => dowOf(d) === i) })) : [{ name: '', dates: m.dates }])
            .map((g) => ({ ...g, cols: g.dates.map((d) => colOf(m, keys, marked, [d], String(Number(d.slice(8))), d === m.today, '')) }));
        const maxH = Math.max(1, ...groups.flatMap((g) => g.cols).map((c) => Math.max(sum(c), n0(c.mark)) / 60));
        const step = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 40].find((s) => maxH / s <= 3) || Math.ceil(maxH / 3);
        const top = Math.ceil(maxH / step) * step; const y = (h) => Bm - (h / top) * (Bm - Tp);
        const W = groups.reduce((a, g) => a + g.cols.length * CW, 0) + GAP * (groups.length - 1);
        let axis = ''; let body = '';
        for (let h = 0; h <= top + 0.001; h += step) {
            axis += `<text x="${L - 5}" y="${(y(h) + 3.5).toFixed(1)}" class="tx r">${Math.round(h * 10) / 10}</text>`;
            body += `<line x1="0" x2="${W}" y1="${y(h).toFixed(1)}" y2="${y(h).toFixed(1)}" class="${h ? 'gr' : 'ax'}"/>`;
        }
        let x = 0; let at = 0;
        groups.forEach((g, gi) => {
            if (gi) { x += GAP; body += `<line x1="${x - GAP / 2}" x2="${x - GAP / 2}" y1="4" y2="${Bm + 18}" class="gr"/>`; }
            if (dow) {
                const worked = g.cols.filter((c) => sum(c) > 0); const mid = x + (g.cols.length * CW) / 2;
                body += `<text x="${mid}" y="11" class="tx c b">${esc(g.name)}</text><text x="${mid}" y="23" class="tx c s">${esc(worked.length ? T('ch_avg_s', { t: hm(worked.reduce((a, c) => a + sum(c), 0) / worked.length) }) : '—')}</text>`;
            }
            g.cols.forEach((c, i) => {
                const cx = x + CW / 2; const bw = 17; const bx = (cx - bw / 2).toFixed(1); const total = sum(c);
                if (c.today) { at = dow ? 0 : cx; body += `<rect x="${x + 1}" y="${Tp - 12}" width="${CW - 2}" height="${Bm - Tp + 12 + (dow ? 18 : 30)}" rx="7" class="now"/>`; }
                let base = Bm;
                keys.forEach((k) => {
                    const v = n0(c.v[k]); if (v <= 0) return;
                    const h = Math.max(2.5, (v / 60 / top) * (Bm - Tp));
                    body += `<rect x="${bx}" y="${(base - h).toFixed(1)}" width="${bw}" height="${Math.max(1.5, h - 1.5).toFixed(1)}" rx="3" class="f-${k}"/>`;
                    base -= h;
                });
                if (!total) body += `<line x1="${cx - 5}" x2="${cx + 5}" y1="${Bm - 2}" y2="${Bm - 2}" class="ex"/>`;
                if (n0(c.mark) > 0) body += `<line x1="${cx - 11}" x2="${cx + 11}" y1="${y(c.mark / 60).toFixed(1)}" y2="${y(c.mark / 60).toFixed(1)}" class="mk"/>`;
                if (total) { // la cifra va pegada a su barra; solo sube si chocaría con la rayita de la jornada
                    const my = n0(c.mark) > 0 ? y(c.mark / 60) : -99; let ly = base - 4;
                    if (my > ly - 10 && my < ly + 2) ly = my - 4;
                    body += `<text x="${cx}" y="${ly.toFixed(1)}" class="tx c b s">${esc(short(total))}</text>`;
                }
                body += `<text x="${cx}" y="${Bm + 15}" class="tx c${c.today ? ' b' : ''}">${esc(c.label)}</text>`;
                if (!dow) body += `<text x="${cx}" y="${Bm + 27}" class="tx c s${c.today ? ' b' : ''}">${esc(cap(fmt(g.dates[i], { weekday: 'short' })).slice(0, 2))}</text>`;
                x += CW;
            });
        });
        const size = (w) => `width="${w}" height="${Hh}" viewBox="0 0 ${w} ${Hh}" style="width:${w}px;height:${Hh}px"`;
        return `<div class="chkh-wide" data-sk="${esc(`${m.p.from}|${X.by}|${id}`)}" data-at="${at}"><svg class="chkh-svg chkh-yax" ${size(L)} aria-hidden="true">${axis}</svg>
            <div class="chkh-scroll" tabindex="0" role="region" aria-label="${esc(T('ch_swipe'))}"><svg class="chkh-svg chkh-plot" ${size(W)} role="img" aria-label="${esc(aria)}">${body}</svg></div></div><div class="chkh-sbar" aria-hidden="true"><i></i></div>`;
    }
    // cada gráfica deslizable: abre donde está hoy (o donde la dejó), y la barrita de abajo dice por dónde va y también se puede arrastrar
    function wireWide() {
        document.querySelectorAll('.chkh-wide').forEach((box) => {
            const sc = box.querySelector('.chkh-scroll'); const bar = box.nextElementSibling; const th = bar && bar.firstElementChild;
            if (!sc || !th) return;
            const key = box.dataset.sk;
            const move = () => {
                const all = sc.scrollWidth; const see = sc.clientWidth;
                bar.hidden = all <= see + 1;
                if (bar.hidden) return;
                th.style.width = `${(see / all) * 100}%`;
                // al jalar más allá del final el iPhone da posiciones fuera de rango: la barrita no se sale de su carril (si se sale, ensancha la página y toda la pantalla se mueve de lado)
                th.style.left = `${Math.max(0, Math.min(1, sc.scrollLeft / (all - see))) * Math.max(0, bar.clientWidth - th.offsetWidth)}px`;
            };
            sc.scrollLeft = key in X.sx ? X.sx[key] : Math.max(0, Math.round((Number(box.dataset.at) - sc.clientWidth * 0.75) / 30) * 30); // abre con la primera columna completa
            move();
            sc.addEventListener('scroll', () => { X.sx[key] = sc.scrollLeft; move(); }, { passive: true });
            const drag = (e) => {
                const r = bar.getBoundingClientRect(); const tw = th.getBoundingClientRect().width;
                sc.scrollLeft = Math.max(0, Math.min(1, (e.clientX - r.left - tw / 2) / Math.max(1, r.width - tw))) * (sc.scrollWidth - sc.clientWidth);
            };
            bar.addEventListener('pointerdown', (e) => { try { bar.setPointerCapture(e.pointerId); } catch { /* sin captura: el toque igual salta ahí */ } drag(e); });
            bar.addEventListener('pointermove', (e) => { if (e.buttons) drag(e); });
        });
    }
    // una columna: la suma de esas fechas, por registro (`src` = de dónde salen los minutos: el periodo, o el mes que se compara)
    const colOf = (src, keys, marked, dates, label, today, full) => ({ label, today, full, dates, v: Object.fromEntries(keys.map((k) => [k, dates.reduce((a, d) => a + n0((src.days[d] || {})[k]), 0)])), mark: marked ? dates.reduce((a, d) => a + keys.reduce((s, k) => s + n0(src.tgt[k] && src.tgt[k][d]), 0), 0) : 0 });
    const perDay = (m, keys, marked, label) => m.dates.map((d) => colOf(m, keys, marked, [d], label(d), d === m.today, cap(fmt(d, { weekday: 'short', day: 'numeric' }))));
    const partName = (p) => {
        const a = Number(p.from.slice(8)); const b = Number(p.to.slice(8));
        if (p.from.slice(0, 7) === p.to.slice(0, 7)) return `${a}–${b} ${fmt(p.to, { month: 'short' })}`;
        return `${a} ${fmt(p.from, { month: 'short' })} – ${b} ${fmt(p.to, { month: 'short' })}`;
    };
    const byDow = (m) => m.range === 'month' && X.by === 'dow';
    const anyOf = (cols, keys) => cols.some((c) => keys.some((k) => n0(c.v[k]) > 0));
    // Columnas: semana y mes = cada día; quincena y catorcena = los periodos de ese mes (el elegido resaltado); año = cada mes. `marked` = con la jornada (para un solo registro)
    function colsOf(m, keys, marked) {
        if (m.range === 'week') return perDay(m, keys, marked, (d) => cap(fmt(d, { weekday: 'short' })).slice(0, 2));
        if (m.cmp) return m.cmp.parts.map((p) => { const mine = p.from === m.p.from; return { ...colOf(m.cmp, keys, marked, datesOf(p), partName(p), mine, partName(p)), dim: !mine }; });
        if (m.range === 'year') {
            return [...new Set(m.dates.map((d) => d.slice(0, 7)))].map((ym) => colOf(m, keys, marked, m.dates.filter((d) => d.startsWith(ym)), cap(fmt(`${ym}-01`, { month: 'short' })).slice(0, 3), m.today.startsWith(ym), cap(fmt(`${ym}-01`, { month: 'long' }))));
        }
        if (byDow(m)) { // los lunes juntos, los martes juntos…: el promedio de los días que sí checó (así no gana el día que sale cinco veces en el mes)
            return [0, 1, 2, 3, 4, 5, 6].map((i) => {
                const worked = m.dates.filter((d) => dowOf(d) === i && keys.some((k) => n0(m.days[d][k]) > 0)); const n = worked.length || 1; const name = addDays('2024-01-01', i);
                const c = colOf(m, keys, marked, worked, cap(fmt(name, { weekday: 'short' })).slice(0, 2), false, cap(fmt(name, { weekday: 'long' })));
                keys.forEach((k) => { c.v[k] /= n; }); c.mark /= n; c.n = worked.length; return c;
            });
        }
        return perDay(m, keys, marked, (d) => String(Number(d.slice(8))));
    }
    // en el mes se elige cómo ver la gráfica; en quincena y catorcena se dice qué se está comparando
    const chartHead = (m) => {
        if (m.cmp) return `<p class="chkh-sub">${esc(T(m.range === 'half' ? 'ch_cmp_half' : 'ch_cmp_fort', { m: fmt(m.p.to, { month: 'long' }) }))}</p>`;
        if (m.range !== 'month') return '';
        const seg = `<div class="chkh-seg chkh-by" role="group" aria-label="${esc(T('ch_by_aria'))}">${[['date', 'ch_by_date'], ['dow', 'ch_by_dow']].map(([v, k]) => btn('', 'chk-h-by', esc(T(k)), ` data-v="${v}" aria-pressed="${X.by === v}"`)).join('')}</div>`;
        return `${seg}${X.by === 'dow' ? `<p class="chkh-sub">${esc(T('ch_dow_note'))}</p>` : ''}`;
    };
    const sample = (type) => `<div class="chkh-sample">${columns([310, 420, 380, 470, 400, 180, 0].map((v, i) => ({ label: cap(fmt(addDays('2024-01-01', i), { weekday: 'short' })).slice(0, 2), v: { [type]: v } })), [type], { sample: true, aria: T('ch_sample') })}<p>${esc(T('ch_sample'))}</p></div>`;
    const hbars = (rows, type) => { const max = Math.max(1, ...rows.map((r) => r.min)); return `<ul class="chkh-hb">${rows.map((r) => `<li><div><span>${esc(r.name)}</span><b>${esc(hm(r.min))}</b></div><i class="chkh-tr" aria-hidden="true"><i class="b-${type}" style="width:${r.min ? Math.max(3, Math.round((r.min / max) * 100)) : 0}%"></i></i></li>`).join('')}</ul>`; };
    const dot = (t) => `<i class="chkh-dot b-${t}" aria-hidden="true"></i>`;
    const btn = (cls, act, label, extra) => `<button type="button" class="${cls}" data-act="${act}"${extra || ''}>${label}</button>`;

    const RANGES = [['week', 'ch_week'], ['fortnight', 'ch_fortnight'], ['half', 'ch_half'], ['month', 'ch_month'], ['year', 'ch_year']];
    const periodBar = () => {
        const p = period();
        return `<div class="chkh-per"><div class="chkh-seg" role="group" aria-label="${esc(T('ch_range_aria'))}">${RANGES.map(([r, k]) => btn('', 'chk-h-range', esc(T(k)), ` data-v="${r}" aria-pressed="${X.range === r}"`)).join('')}</div>
            <div class="chkh-nav">${btn('', 'chk-h-prev', '‹', ` aria-label="${esc(T('ch_prev'))}"`)}<b aria-live="polite"><span>${esc(periodTop(p))}</span>${esc(periodSub(p))}</b>${btn('', 'chk-h-next', '›', ` aria-label="${esc(T('ch_next'))}"${X.offset >= 0 ? ' disabled' : ''}`)}</div>
            ${X.range === 'fortnight' ? btn('chkh-catbtn', 'chk-h-shift', esc(T('ch_cat_shift'))) : ''}</div>`;
    };

    // ------------------------------------------------------------ Análisis
    function allCard(m, has) {
        const total = has.reduce((a, t) => a + m.types[t].worked, 0);
        const cols = colsOf(m, has); const chartAria = T(m.range === 'year' ? 'ch_chart_m' : m.cmp ? 'ch_chart_part' : byDow(m) ? 'ch_chart_dow' : 'ch_chart');
        const legend = `<ul class="chkh-leg">${has.map((t) => `<li>${dot(t)}<span>${esc(T(`ch_t_${t}`))}</span><b>${esc(hm(m.types[t].worked))}</b></li>`).join('')}</ul>`;
        const chart = anyOf(cols, has) ? `${chartHead(m)}${m.range === 'month' ? monthChart(m, has, false, chartAria, 'all') : columns(cols, has, { aria: chartAria })}` : sample(has[0]);
        return `<section class="mi-card chkh-all"><span class="chkh-eye">${esc(T('ch_all'))}</span><div class="chkh-big">${esc(hm(total))}</div>${chart}${legend}</section>`;
    }
    function kpis(m, has) {
        const total = has.reduce((a, t) => a + m.types[t].worked, 0);
        const worked = m.dates.filter((d) => has.some((t) => n0(m.days[d][t]) > 0)).length;
        const sum = (k) => has.reduce((a, t) => a + n0(m.types[t][k]), 0);
        const tile = (v, l, cls) => `<div class="chkh-k${cls || ''}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`;
        return `<div class="chkh-kpis">${tile(String(worked), T('ch_kpi_days'))}${tile(worked ? hm(total / worked) : '—', T('ch_kpi_avg'))}${tile(sum('extra') ? hm(sum('extra')) : '0', T('ch_kpi_extra'))}${tile(String(sum('late')), T('ch_kpi_late'), sum('late') ? ' warn' : '')}</div>`;
    }
    function targetLine(t, info) {
        if (!info.target) return t === 'personal' || t === 'jobs' || info.worked ? `<p class="chkh-sub">${esc(T('ch_nojor'))} · ${btn('chk-link', 'chk-j-open', esc(T('ch_setjor')), ` data-v="${t}"`)}</p>` : '';
        const key = info.src === 'group' ? 'ch_of_group' : info.src === 'biz' ? 'ch_of_biz' : 'ch_of';
        const pct = Math.min(100, Math.round((info.worked / info.target) * 100));
        return `<p class="chkh-sub">${esc(T(key, { t: hm(info.target) }))} · <b>${pct} %</b></p><i class="chkh-tr big" aria-hidden="true"><i class="b-${t}" style="width:${pct}%"></i></i>`;
    }
    function teamExtra(info) {
        return info.owned.map((g) => {
            const s = g.summary;
            const states = s ? [['in', n0(s.in)], ['break', n0(s.break)], ['out', n0(s.out)], ['none', n0(s.none) + n0(s.forgot)]] : [];
            const n = states.reduce((a, x) => a + x[1], 0);
            const today = n ? `<h4>${esc(T('ch_team_today', { g: g.name }))}</h4><div class="chkh-st" aria-hidden="true">${states.filter((x) => x[1]).map(([k, v]) => `<i class="s-${k}" style="flex:${v}"></i>`).join('')}</div><ul class="chkh-stl">${states.map(([k, v]) => `<li><i class="chkh-dot s-${k}" aria-hidden="true"></i><b>${v}</b> ${esc(T(`ch_st_${k}`))}</li>`).join('')}</ul>` : '';
            const people = g.people.filter((x) => x.name).sort((a, b) => b.min - a.min).slice(0, 5);
            const hours = people.some((x) => x.min) ? `<h4>${esc(n ? T('ch_team_hours') : `«${g.name}» · ${T('ch_team_hours')}`)}</h4>${hbars(people, 'team')}` : '';
            return `${today}${hours}<div class="chkh-acts">${btn('mi-btn ghost small', 'chk-h-hours', esc(info.owned.length > 1 ? `${T('ch_team_byperson')} · ${g.name}` : T('ch_team_byperson')), ` data-ref="${esc(g.id)}"`)}</div>`;
        }).join('');
    }
    // lo que no tiene todavía nada que enseñar (sin grupo, sin empleo o no se pudo traer): solo su tarjeta con lo que se puede hacer
    const emptyType = (info, t) => (info.failed && !info.worked) || (t === 'team' && !info.groups && !info.owned.length) || (t === 'biz' && !(info.links && info.links.length));
    function typeCard(m, t, detail) {
        const info = m.types[t];
        const head = `<header><span class="chkh-ic t-${t}">${ICON[t]}</span><h3>${esc(T(`ch_t_${t}`))}</h3>${info.worked ? `<b>${esc(hm(info.worked))}</b>` : ''}</header>`;
        const wrap = (body) => `<section class="mi-card chkh-type" data-type="${t}">${head}${body}</section>`;
        const go = (label, ref) => `<div class="chkh-acts">${btn('mi-btn small', 'chk-h-go', esc(label), ` data-type="${t}" data-ref="${esc(ref || '')}"`)}</div>`;
        if (info.failed && !info.worked) return wrap(`<p class="chkh-sub">${esc(T('ch_fail'))}</p><div class="chkh-acts">${btn('mi-btn ghost small', 'chk-h-retry', esc(T('ch_retry')))}</div>`);
        if (t === 'team' && !info.groups && !info.owned.length) return wrap(`<p class="chkh-sub">${esc(T('ch_team_nogroup'))}</p>${go(T('ch_team_new'))}`);
        if (t === 'biz' && !(info.links && info.links.length)) return wrap(`<p class="chkh-sub">${esc(T('ch_biz_none'))}</p>${sample(t)}${go(T('ch_biz_go'))}`);
        const cols = colsOf(m, [t], detail);
        const drawn = anyOf(cols, [t]); const aria = `${T(`ch_t_${t}`)}: ${hm(info.worked)}`; const chart = drawn ? `${detail ? chartHead(m) : ''}${m.range === 'month' ? monthChart(m, [t], detail, aria, t) : columns(cols, [t], { aria })}` : '';
        const chips = detail ? '' : [info.extra ? `<span class="chk-chip chk-good">${esc(T('ch_extra', { t: hm(info.extra) }))}</span>` : '', info.late ? `<span class="chk-chip chk-warn">${esc(T('ch_late', { n: info.late }))}</span>` : '', info.absent ? `<span class="chk-chip chk-bad">${esc(T('ch_absent', { n: info.absent }))}</span>` : ''].join('');
        const chipRow = chips ? `<div class="chkh-chips">${chips}</div>` : ''; // viendo un solo registro esas cifras ya salen abajo, en grande
        if (t === 'team') {
            const own = info.groups ? `${targetLine(t, info)}${chart || `<p class="chkh-sub">${esc(T('ch_none'))}</p>`}${chipRow}` : '';
            return wrap(`${own}${teamExtra(info)}${info.owned.length ? go(T('ch_team_go'), info.owned[0].id) : ''}`);
        }
        const body = drawn ? `${targetLine(t, info)}${chart}${chipRow}` : `${targetLine(t, info)}${sample(t)}`;
        const extra = t === 'jobs' && info.byClient.length ? `<p class="chkh-sub">${esc(T('ch_jobs_sum', { v: info.visits, c: info.clients }))}</p><h4>${esc(T('ch_jobs_clients'))}</h4>${hbars(info.byClient.map((c) => ({ name: c.client, min: n0(c.minutes) })), t)}`
            : t === 'biz' && info.links.length > 1 ? hbars(info.links, t) : '';
        const bal = t === 'biz' && !detail ? info.bal.filter((b) => b.on).map((b) => `<p class="chkh-sub">${esc(`${info.bal.length > 1 ? `${b.name} · ` : ''}${T('ch_bal_line', { t: hm(b.available) })}`)}</p>`).join('') : '';
        return wrap(`${body}${extra}${bal}`);
    }

    // ------------------------------------------------------------ un solo registro (con el filtro puesto)
    const tiles = (list) => `<div class="chkh-kpis">${list.map(([v, l, warn]) => `<div class="chkh-k${warn ? ' warn' : ''}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>`;
    function detailTiles(m, t) {
        const i = m.types[t]; const k = i.k || {};
        const worked = m.dates.filter((d) => n0(m.days[d][t]) > 0).length;
        const days = [String(worked), T('ch_kpi_days')]; const avg = [worked ? hm(i.worked / worked) : '—', T('ch_kpi_avg')];
        const late = [String(i.late), T('ch_kpi_late'), i.late > 0]; const goal = [i.target ? hm(i.target) : '—', T('ch_k_target')];
        if (t === 'jobs') return tiles([[String(i.visits || 0), T('ch_k_visits')], [String(i.clients || 0), T('ch_k_clients')], [String(k.done || 0), T('ch_k_done')], [String(k.pending || 0), T('ch_k_pend')], [i.visits ? hm(i.worked / i.visits) : '—', T('ch_k_avgv')], days]);
        if (t === 'biz') return tiles([days, avg, goal, [hm(i.extra), T('ch_kpi_extra')], late, [String(i.absent), T('ch_k_abs')]]);
        if (t === 'team') return tiles([days, avg, goal, [hm(k.xday), T('ch_k_xday')], [hm(k.xweek), T('ch_k_xweek')], late, [String(k.absent || 0), T('ch_k_abs')]]);
        const d = !!k.defined;
        return tiles([days, avg, [d ? hm(i.target) : '—', T('ch_k_target')], [d && k.goal > 0 ? T('ch_k_met_v', { n: k.met, m: k.goal }) : '—', T('ch_k_met')], [d ? hm(k.xday) : '—', T('ch_k_xday')], [d ? hm(k.xweek) : '—', T('ch_k_xweek')], [hm(k.breaks), T('ch_k_breaks')], late]);
    }
    // el saldo de tiempo libre de cada empleo (lo pedido se ve en «Mis checadas»; pedir, en «Checar»)
    function balanceHtml(m) {
        const list = (m.types.biz && m.types.biz.bal) || [];
        return list.map((b) => {
            const body = b.on ? `<div class="chkh-big">${esc(hm(b.available))}</div><p class="chkh-sub">${esc(T('ch_bal'))}</p>${tiles([[hm(b.earned), T('ch_bal_earned')], [hm(b.used), T('ch_bal_used')]])}` : `<p class="chkh-sub">${esc(T('ch_bal_off'))}</p>`;
            return `<section class="mi-card"><h3>${esc(`${T('ch_bal_h')}${list.length > 1 ? ` · ${b.name}` : ''}`)}</h3>${body}</section>`;
        }).join('');
    }
    function detailView(m, t) {
        const info = m.types[t]; const card = typeCard(m, t, true);
        if (emptyType(info, t)) return card;
        const own = t !== 'team' || info.groups > 0; // quien solo dirige un grupo no tiene horas suyas aquí
        const note = t === 'personal' && info.k && info.k.defined ? `<p class="chkh-sub">${esc(T('ch_extra_note'))}</p>` : '';
        return `${card}${own ? `${detailTiles(m, t)}${note}` : ''}${t === 'biz' ? balanceHtml(m) : ''}<p class="chkh-sub">${esc(T('ch_legal'))}</p>`;
    }

    // ------------------------------------------------------------ Análisis y Mis checadas: el mismo filtro
    const ready = () => (X.m && X.m.p.from === period().from && X.m.p.to === period().to ? X.m : null);
    const knownOf = (m) => modes().filter((t) => m.types[t]);
    // con un solo registro no hay nada que filtrar: se ve ese
    const flt = (m) => { const k = knownOf(m); return k.length === 1 ? k[0] : k.includes(X.filter) ? X.filter : 'all'; };
    // El filtro (Daniel, 2026-12-23: «me gustó mucho el de Inicio… que cuando daba clic decía el nombre»): el MISMO de «Hoy» en Inicio (mi-home.css: .hp-flt y .hp-fc): una pastilla con un
    // botón de solo ícono por registro y su número; a la izquierda, el nombre del elegido. El número son las checadas del periodo (las tarjetas que se ven en «Mis checadas»; una falta no cuenta).
    const countOf = (m, t) => m.dates.reduce((a, d) => a + m.blocks[d].filter((b) => !b.absent && (t === 'all' || b.type === t)).length, 0);
    const filterChips = (m) => {
        const k = knownOf(m); if (k.length < 2) return '';
        const f = flt(m); const name = (t) => T(t === 'all' ? 'ch_filter_all' : `ch_t_${t}`);
        const chips = ['all', ...k].map((t) => {
            const n = countOf(m, t); const label = `${name(t)}, ${n}`;
            return btn(`hp-fc f-${t}`, 'chk-h-filter', `<span class="hp-fi">${ICON[t]}<em class="hp-fb${n ? '' : ' z'}" aria-hidden="true">${n}</em></span>`, ` data-v="${t}" aria-pressed="${f === t}" aria-label="${esc(label)}" title="${esc(label)}"`);
        }).join('');
        return `<div class="chkh-flt"><b>${esc(name(f))}</b><div class="hp-flt" role="group" aria-label="${esc(T('ch_filter_aria'))}">${chips}</div></div>`;
    };
    const toolRow = (m) => {
        const chips = filterChips(m); const rep = window.MiReport && window.ChkReport ? window.MiReport.button(H, 'chk-r') : '';
        return chips || rep ? `<div class="chkh-tool">${chips}${rep}</div>` : '';
    };
    const bodyOf = (html) => {
        const wait = !ready(); let cls = '';
        if (wait) cls = ' chkh-wait'; else if (X.anim) { cls = ' chkh-in'; X.anim = false; }
        return `<div class="chkh-body${cls}"${wait ? ' aria-busy="true"' : ''}>${html}</div>`;
    };
    const loadingHtml = () => `<div class="chk chkh">${periodBar()}<p class="chk-muted" role="status">${esc(T('ch_loading'))}</p></div>`;
    function sumView() {
        const m = ready() || X.m; if (!m) return loadingHtml();
        const known = knownOf(m); const f = flt(m);
        const body = f === 'all' ? `${allCard(m, known)}${kpis(m, known)}${known.map((t) => typeCard(m, t)).join('')}` : detailView(m, f);
        return `<div class="chk chkh">${periodBar()}${bodyOf(`${toolRow(m)}${body}`)}</div>`;
    }

    // ------------------------------------------------------------ Mis checadas
    function pickDay(m) {
        if (X.day >= m.p.from && X.day <= m.p.to) return X.day;
        if (m.today >= m.p.from && m.today <= m.p.to && m.blocks[m.today].length) return m.today;
        const last = [...m.dates].reverse().find((d) => m.blocks[d].length);
        return last || (m.today >= m.p.from && m.today <= m.p.to ? m.today : m.p.from);
    }
    const shown = (m, date) => { const f = flt(m); return m.blocks[date].filter((b) => f === 'all' || b.type === f); };
    function calendar(m, sel, has) {
        const f = flt(m); const mins = (d) => has.reduce((a, t) => a + (f === 'all' || f === t ? n0(m.days[d][t]) : 0), 0);
        const max = Math.max(60, ...m.dates.map(mins));
        const label = (d) => `${cap(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}: ${mins(d) ? hm(mins(d)) : T('ch_none')}`;
        const cell = (d) => {
            const list = shown(m, d); const v = mins(d);
            const attrs = ` data-v="${d}" aria-pressed="${X.multi && m.range !== 'year' ? X.days.includes(d) : d === sel}" aria-label="${esc(label(d))}"`;
            if (m.range === 'week') {
                const stack = has.filter((t) => (f === 'all' || f === t) && n0(m.days[d][t]) > 0).map((t) => `<i class="b-${t}" style="height:${Math.max(3, Math.round((n0(m.days[d][t]) / max) * 100))}%"></i>`).join('');
                return btn(`chkh-d${d === m.today ? ' today' : ''}`, 'chk-h-day', `<span>${esc(cap(fmt(d, { weekday: 'short' })).slice(0, 2))}</span><b>${Number(d.slice(8))}</b><span class="chkh-col" aria-hidden="true">${stack}</span><small>${v ? esc(short(v)) : '·'}</small>`, attrs);
            }
            const dots = [...new Set(list.filter((b) => !b.absent).map((b) => b.type))].map(dot).join('');
            const heat = v ? ` h${Math.min(4, Math.ceil((v / max) * 4))}` : '';
            return btn(`chkh-c${d === m.today ? ' today' : ''}${heat}${list.some((b) => b.absent) ? ' abs' : ''}`, 'chk-h-day', `<b>${Number(d.slice(8))}</b><span aria-hidden="true">${dots}</span>`, attrs);
        };
        if (m.range === 'week') return `<div class="chkh-strip">${m.dates.map(cell).join('')}</div>`;
        const heads = [0, 1, 2, 3, 4, 5, 6].map((i) => `<span aria-hidden="true">${esc(cap(fmt(addDays('2024-01-01', i), { weekday: 'short' })).slice(0, 2))}</span>`).join('');
        const key = m.dates.some((d) => shown(m, d).some((b) => b.absent)) ? `<p class="chkh-abskey"><i aria-hidden="true"></i>${esc(T('ch_abs_key'))}</p>` : ''; // el borde rojo se explica solo si hay alguno
        return `<div class="chkh-month">${heads}${'<i></i>'.repeat(dowOf(m.p.from))}${m.dates.map(cell).join('')}</div>${key}`;
    }
    function timeline(list) {
        const segs = list.flatMap((b) => b.segs); if (!segs.length) return '';
        let a = Math.floor(Math.min(...segs.map((s) => s[0])) / 60); let b = Math.ceil(Math.max(...segs.map((s) => s[1])) / 60);
        while (b - a < 4) { if (a > 0) a -= 1; if (b - a < 4) b += 1; }
        const span = (b - a) * 60; const pct = (v) => Math.max(0, Math.min(100, ((v - a * 60) / span) * 100));
        const stepH = b - a > 12 ? 4 : b - a > 6 ? 2 : 1;
        const ticks = []; for (let h = a; h <= b; h += stepH) ticks.push(`<span style="left:${pct(h * 60)}%">${h % 24}h</span>`);
        const lanes = list.filter((x) => x.segs.length).map((x) => `<div class="chkh-lane">${dot(x.type)}<div>${x.segs.map((s) => `<i class="b-${x.type}${s[2] ? ' live' : ''}" style="left:${pct(s[0]).toFixed(2)}%;width:${Math.max(1.2, pct(s[1]) - pct(s[0])).toFixed(2)}%"></i>`).join('')}</div></div>`).join('');
        return `<div class="chkh-line" role="img" aria-label="${esc(T('ch_line'))}">${lanes}<div class="chkh-ticks">${ticks.join('')}</div></div>`;
    }
    // lo que se sabe de ese día además de las horas: tarde, extra, sin salida, corregida, descansos y salida antes de tiempo
    function flagsHtml(b, said) {
        const d = b.day || {}; const chip = (cls, text) => `<span class="chk-chip ${cls}">${esc(text)}</span>`;
        const list = [];
        if (d.lateMin > 0) list.push(chip('chk-warn', T('ch_late_min', { n: d.lateMin })));
        if (d.extraMin > 0) list.push(chip('chk-good', T('ch_extra', { t: hm(d.extraMin) })));
        if (d.noOut) list.push(chip('chk-warn', T('ch_noout')));
        if (d.fixed) list.push(chip('chk-info', T(b.type === 'biz' ? 'ch_fixed_hr' : 'ch_fixed_me')));
        if (d.addedMin > 0) list.push(chip('chk-info', T('ch_added_chip', { t: hm(d.addedMin) })));
        if (!b.punches.length) { if (d.outside) list.push(chip('chk-bad', T('ch_outside'))); else if (d.noLoc) list.push(chip('', T('ch_noloc'))); }
        const meal = n0(d.mealMin); const brk = Math.max(0, n0(d.breakMin) - meal);
        const rest = said ? '' : [brk ? T('ch_break_t', { t: hm(brk) }) : '', meal ? T('ch_meal_t', { t: hm(meal) }) : ''].filter(Boolean).join(' · ');
        const early = (b.early || []).map((e) => {
            const a = e.auth === 'pending' && e.covered ? ['ch_au_covered', 'chk-good'] : { pending: ['ch_au_pending', 'chk-warn'], yes: ['ch_au_yes', 'chk-good'], no: ['ch_au_no', 'chk-bad'] }[e.auth] || (e.covered ? ['ch_au_covered', 'chk-good'] : null);
            return `<p class="chkh-sub">${esc(T('ch_early', { t: hm(e.min) }))}${e.note ? ` · “${esc(e.note)}”` : ''} ${a ? chip(a[1], T(a[0])) : ''}</p>`;
        }).join('');
        return `${list.length ? `<div class="chkh-chips">${list.join('')}</div>` : ''}${rest ? `<p class="chkh-sub">${esc(rest)}</p>` : ''}${early}`;
    }
    // las correcciones que ella puso ese día: se leen aquí y se quitan en «Checar»
    const fixesHtml = (b) => (b.type === 'personal' && b.fixes && b.fixes.length ? `<ul class="chkh-fx">${b.fixes.map((f) => `<li><span>${esc(T('ch_fix_line', { k: T(f.kind === 'out' ? 'ch_k_out' : 'ch_k_in'), h: clock(minOf(f.time)), r: T(`ch_r_${f.reason}`) }))}${f.note ? ` · “${esc(f.note)}”` : ''}</span>${btn('chk-link', 'chk-h-unfix', esc(T('ch_fix_rm')), ` data-ref="${esc(f.id)}" data-v="${b.date}"`)}</li>`).join('')}</ul>` : '');
    const canFix = (m, date) => m.cands.some((c) => c.date === date);
    function blockHtml(m, b, sp, slim) {
        const name = `${T(`ch_t_${b.type}`)}${b.ctx ? ` · ${b.ctx}` : ''}`;
        if (b.absent) return `<li class="chkh-b t-${b.type}"><div class="chkh-bh"><span class="chkh-ic t-${b.type}">${ICON[b.type]}</span><b>${esc(name)}</b><span class="chk-chip chk-bad">${esc(T('ch_absent_day'))}</span></div></li>`;
        const first = b.punches.find((p) => p.kind === 'in') || b.punches[0]; const lastOut = [...b.punches].reverse().find((p) => p.kind === 'out');
        const range = first ? `${clock(minOf(first.time))} – ${b.ongoing ? T('ch_ongoing') : lastOut ? clock(minOf(lastOut.time)) : '—'}` : '';
        const stamp = (p) => (p.at ? Date.parse(p.at) : (minOf(p.time) + (p.nextDay ? 1440 : 0)) * 60000);
        let pause = null; let closed = false;
        const items = b.punches.map((p) => {
            // como en «Checar»: el renglón que CIERRA el descanso o la comida dice cuánto duró
            let dur = '';
            if (p.kind === 'break_start') pause = p; else if (p.kind === 'break_end' && pause) { dur = ` <i class="chkh-dur">· ${esc(T('ch_dur', { t: hm(Math.max(0, Math.round((stamp(p) - stamp(pause)) / 60000))) }))}</i>`; pause = null; closed = true; }
            const word = T(p.extra ? (p.kind === 'in' ? 'ch_k_xin' : 'ch_k_xout') : p.kind === 'break_start' && p.meal ? 'ch_k_meal' : p.kind === 'break_end' && p.meal ? 'ch_k_meal_end' : `ch_k_${p.kind}`);
            const faced = p.face ? ` <span class="chk-chip chk-good" title="${esc(T('ch_face'))}">✓ ${esc(T('ch_face'))}</span>` : '';
            const at = sp && spots && !p.extra ? spots.row(sp, p) : '';
            // lo que ella agregó no tiene lugar: se dice que es suyo (y su nota)
            const site = p.extra ? `<small class="chk-muted">${esc(T('ch_added'))}${p.note ? ` · “${esc(p.note)}”` : ''}</small>` : at || (b.type === 'jobs' ? '' : `<small class="chk-muted">${esc(T('ch_noloc'))}</small>`);
            const away = p.inside === false && p.place && b.type !== 'personal' ? `<small class="chkh-out">${esc(T('ch_out_of', { p: p.place }))}</small>` : ''; // checó fuera del lugar del negocio o del grupo
            return `<li><b>${esc(clock(minOf(p.time)))}</b><span>${esc(word)}${dur}${faced}</span>${site}${away}</li>`;
        }).join('');
        const acts = [];
        if (b.type === 'personal' && canFix(m, b.date)) acts.push(btn('mi-btn ghost small', 'chk-h-fix', esc(T('ch_fix')), ` data-v="${b.date}"`));
        let visit = '';
        if (b.type === 'jobs' && b.visit) {
            const v = b.visit;
            visit = `${v.result ? `<div class="chkh-chips"><span class="chk-chip">${esc(T(`ch_res_${v.result}`))}</span></div>` : ''}${v.note ? `<p class="chkh-sub">“${esc(v.note)}”</p>` : ''}`;
            if (!v.open) acts.push(btn('mi-btn ghost small', 'chk-h-visit', esc(T('ch_visit_act')), ` data-ref="${esc(v.id)}" data-v="${b.date}"`));
        }
        const bar = acts.filter(Boolean).join('');
        const head = slim && b.type === 'personal' && !b.ctx ? '' : `<div class="chkh-bh"><span class="chkh-ic t-${b.type}">${ICON[b.type]}</span><b>${esc(name)}</b><span>${esc(hm(b.worked))}</span></div><p class="chkh-sub">${esc(range)}</p>`;
        return `<li class="chkh-b t-${b.type}">${head}<ul class="chkh-pl">${items}</ul>${flagsHtml(b, closed)}${fixesHtml(b)}${visit}${bar ? `<div class="chkh-acts">${bar}</div>` : ''}</li>`;
    }
    // lo que ha pedido de tiempo libre en sus empleos (pedir o cancelar es en «Checar»)
    function requestsHtml(m, f) {
        const list = (m.types.biz && m.types.biz.reqs) || [];
        if (!list.length || (f !== 'all' && f !== 'biz')) return '';
        const many = (m.types.biz.links || []).length > 1; const ST = { pending: 'chk-info', approved: 'chk-good', rejected: 'chk-bad', cancelled: '' };
        const li = list.slice(0, 8).map((r) => `<li><div class="chkh-rq"><b>${esc(cap(fmt(r.day, { weekday: 'short', day: 'numeric', month: 'short' })))} · ${esc(hm(r.minutes))}</b><span class="chk-chip ${ST[r.status] || ''}">${esc(T(`ch_st_${r.status}`))}</span></div>${many || r.decidedBy || r.note ? `<p class="chkh-sub">${esc([many ? r.business : '', r.decidedBy ? T('ch_by', { name: r.decidedBy }) : '', r.note ? `“${r.note}”` : ''].filter(Boolean).join(' · '))}</p>` : ''}${r.status === 'pending' && r.canAsk ? btn('chk-link', 'chk-h-reqcancel', esc(T('ch_req_cancel')), ` data-ref="${esc(r.link)}"`) : ''}</li>`).join('');
        return `<section class="mi-card"><h3>${esc(T('ch_reqs_h'))}</h3><ul class="chkh-rqs">${li}</ul></section>`;
    }
    // lo que pidió que le cuenten como tiempo extra (grupo o empleo), con en qué quedó; mientras nadie lo conteste se puede cancelar
    function askedHtml(m, f) {
        const list = [];
        ['team', 'biz'].forEach((k) => { if (f === 'all' || f === k) ((m.types[k] && m.types[k].xts) || []).forEach((x) => { if (x.status !== 'cancelled' && x.date >= m.p.from && x.date <= m.p.to) list.push({ ...x, kind: k }); }); });
        if (!list.length) return '';
        const ST = { pending: 'chk-info', approved: 'chk-good', rejected: 'chk-bad' };
        const li = list.sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8).map((x) => `<li><div class="chkh-rq"><b>${esc(cap(fmt(x.date, { weekday: 'short', day: 'numeric', month: 'short' })))} · ${esc(`${clock(minOf(x.from))} – ${clock(minOf(x.to))}`)} · ${esc(hm(x.minutes))}</b><span class="chk-chip ${ST[x.status] || ''}">${esc(T(`ch_xs_${x.status}`))}</span></div><p class="chkh-sub">${esc([x.ctx, x.note ? `“${x.note}”` : ''].filter(Boolean).join(' · '))}</p>${x.status === 'pending' ? btn('chk-link', 'chk-h-xcancel', esc(T('ch_xt_cancel')), ` data-ref="${esc(`${x.kind}:${x.ref}:${x.id}`)}"`) : ''}</li>`).join('');
        return `<section class="mi-card"><h3>${esc(T('ch_xt_h'))}</h3><ul class="chkh-rqs">${li}</ul></section>`;
    }
    // los días que se ven abajo: uno, o los que marcó en el calendario («por día, o varios días»)
    const pickedDays = (m) => (X.multi && m.range !== 'year' ? X.days.filter((d) => d >= m.p.from && d <= m.p.to).sort() : [pickDay(m)]);
    const sumOf = (list) => list.reduce((a, b) => a + b.worked, 0);
    const dayTitle = (d, month) => cap(fmt(d, { weekday: 'long', day: 'numeric', month }));
    const blocksHtml = (m, list, sp, slim) => `<ul class="chkh-blocks">${list.map((b) => blockHtml(m, b, sp, slim && list.length === 1)).join('')}</ul>`;
    const listHtml = (m, list, sp) => (list.length ? `${timeline(list)}${blocksHtml(m, list, sp)}` : `<p class="chk-muted">${esc(T('ch_day_none'))}</p>`);
    // En «Todo el mes» cada día va cerrado: fecha, horas y su gráfica; al tocarlo salen sus checadas (Daniel, 2026-12-23: «me gustaría los registros estén contraídos y se vea solo el gráfico»)
    const foldDay = (m, d, list, sp) => {
        const open = X.open.includes(d); const total = sumOf(list);
        const right = total ? `<span>${esc(hm(total))}</span>` : list.every((b) => b.absent) ? `<span class="chk-chip chk-bad">${esc(T('ch_absent_day'))}</span>` : '';
        const line = timeline(list);
        return `<section class="chkh-dsec chkh-fold">${btn('chkh-dh chkh-fbtn', 'chk-h-open', `<span class="chkh-fday"><i aria-hidden="true">›</i>${esc(dayTitle(d, 'short'))}</span>${right}`, ` data-v="${d}" aria-expanded="${open}"`)}${line ? `<div class="chkh-fline" data-act="chk-h-open" data-v="${d}">${line}</div>` : ''}${open ? blocksHtml(m, list, sp, true) : ''}</section>`;
    };
    // «Todo el mes» (Daniel, 2026-12-23: «si selecciono el mes, ¿no me aparece el histórico de todo el mes y el resumen de la gráfica?»): arriba el resumen con su gráfica, abajo cada día
    const byRange = (key, m) => (m.range === 'month' ? key : `${key}_${m.range}`); // cada periodo con sus palabras
    function monthSum(m) {
        const f = flt(m); const keys = f === 'all' ? knownOf(m) : [f];
        const of = (t) => m.dates.reduce((a, d) => a + n0(m.days[d][t]), 0);
        const total = keys.reduce((a, t) => a + of(t), 0); const worked = m.dates.filter((d) => keys.some((t) => n0(m.days[d][t]) > 0)).length;
        const some = keys.filter((t) => of(t) > 0); // en la leyenda, solo lo que tiene horas
        const legend = some.length > 1 ? `<ul class="chkh-leg">${some.map((t) => `<li>${dot(t)}<span>${esc(T(`ch_t_${t}`))}</span><b>${esc(hm(of(t)))}</b></li>`).join('')}</ul>` : '';
        const yearly = m.range === 'year';
        const bars = yearly || m.range === 'week' ? columns(colsOf(m, keys), keys, { aria: T(yearly ? 'ch_chart_m' : 'ch_chart') }) : monthChart(m, keys, false, T('ch_chart'), m.range === 'month' ? 'log' : `log-${m.range}`, true);
        const chart = total ? `${bars}${legend}` : '';
        return `<section class="mi-card chkh-all"><span class="chkh-eye">${esc(T(yearly ? 'ch_sum_year' : byRange('ch_sum_h', m)))}</span><div class="chkh-big">${esc(hm(total))}</div>${tiles([[String(worked), T('ch_kpi_days')], [worked ? hm(total / worked) : '—', T('ch_kpi_avg')]])}${chart}</section>`;
    }
    function foldMonth(m, ym, mine, sp, max) {
        const open = X.open.includes(ym); const f = flt(m); const keys = f === 'all' ? knownOf(m) : [f];
        const total = sumOf(mine.flatMap(({ list }) => list)); const name = cap(fmt(`${ym}-01`, { month: 'long' }));
        const bars = m.dates.filter((d) => d.startsWith(ym)).map((d) => `<span>${keys.filter((t) => n0(m.days[d][t]) > 0).map((t) => `<i class="b-${t}" style="height:${Math.max(6, Math.round((n0(m.days[d][t]) / max) * 100))}%"></i>`).join('')}</span>`).join('');
        const days = open ? `<div class="chkh-mdays">${mine.map(({ d, list }) => foldDay(m, d, list, sp)).join('')}</div>` : '';
        return `<section class="chkh-dsec chkh-fold chkh-fmonth">${btn('chkh-dh chkh-fbtn', 'chk-h-open', `<span class="chkh-fday"><i aria-hidden="true">›</i>${esc(name)}</span>${total ? `<span>${esc(hm(total))}</span>` : ''}`, ` data-v="${ym}" aria-expanded="${open}"`)}<div class="chkh-fline" data-act="chk-h-open" data-v="${ym}"><div class="chkh-mstrip" aria-hidden="true">${bars}</div><p class="chkh-sub">${esc(T(mine.length === 1 ? 'ch_mo_day1' : 'ch_mo_days', { n: mine.length }))}</p></div>${days}</section>`;
    }
    function logView() {
        const m = ready() || X.m; if (!m) return loadingHtml();
        const known = knownOf(m); const f = flt(m);
        const multi = X.multi && m.range !== 'year';
        const whole = !multi && X.all && m.range !== 'year';
        const yearly = m.range === 'year'; // «Año» se ve igual que «Mes»: resumen con gráfica y el historial, cerrado por mes (Daniel, 2026-12-23: «debe ser igual que el mes»)
        const sel = pickDay(m); const days = whole || yearly ? m.dates.filter((d) => shown(m, d).length).reverse() : pickedDays(m); // el historial empieza por el día más reciente
        const per = days.map((d) => ({ d, list: shown(m, d) }));
        const punches = per.flatMap(({ list }) => list.flatMap((b) => (b.absent ? [] : (b.punches || []).filter((p) => !p.extra).map((p) => Object.assign(p, { day: b.date })))));
        const sp = spots ? spots.begin(yearly ? `y:${m.p.from}` : whole ? `w:${m.range}:${m.p.from}` : multi ? `m:${days.join()}` : sel, punches, m.places) : null;
        const map = sp ? spots.card(sp, m.places, whole || yearly ? { when: (ds) => (ds.length === 1 ? T('ch_multi_n1') : T('ch_multi_n', { n: ds.length })) } : multi ? { when: (ds) => [...ds].sort().map((d) => fmt(d, { weekday: 'short', day: 'numeric' })).join(', ') } : {}) : '';
        const total = sumOf(per.flatMap(({ list }) => list));
        const sub = total ? ` <span class="chk-muted">· ${esc(hm(total))}</span>` : '';
        let day = ''; let body = '';
        const daySecs = () => per.map(({ d, list }) => `<section class="chkh-dsec"><h4 class="chkh-dh"><span>${esc(dayTitle(d, 'short'))}</span>${sumOf(list) ? `<span>${esc(hm(sumOf(list)))}</span>` : ''}</h4>${listHtml(m, list, sp)}</section>`).join('');
        if (yearly) {
            const max = Math.max(60, ...per.map(({ d }) => knownOf(m).reduce((a, t) => a + n0(m.days[d][t]), 0))); // la misma escala en todos los meses
            const months = [...new Set(days.map((d) => d.slice(0, 7)))];
            day = `<h3>${esc(T('ch_year_h'))}</h3>`;
            body = days.length ? `<p class="chk-muted chkh-fhint">${esc(T('ch_year_tap'))}</p>${months.map((ym) => foldMonth(m, ym, per.filter(({ d }) => d.startsWith(ym)), sp, max)).join('')}${map}` : `<p class="chk-muted">${esc(T('ch_year_none'))}</p>`;
        } else if (whole) {
            day = `<h3>${esc(T(byRange('ch_hist_h', m)))}</h3>`;
            body = days.length ? `<p class="chk-muted chkh-fhint">${esc(T('ch_hist_hint'))}</p>${per.map(({ d, list }) => foldDay(m, d, list, sp)).join('')}${map}` : `<p class="chk-muted">${esc(T(byRange('ch_month_none', m)))}</p>`;
        } else if (multi) {
            day = days.length ? `<h3>${esc(days.length === 1 ? T('ch_multi_n1') : T('ch_multi_n', { n: days.length }))}${sub}</h3>` : '';
            body = days.length
                ? `${daySecs()}${map}`
                : `<p class="chk-muted">${esc(T('ch_multi_hint'))}</p>`;
        } else {
            const list = per[0].list;
            day = `<h3>${esc(dayTitle(sel, 'long'))}${sub}</h3>`;
            // se le olvidó checar ese día entero: no hay renglón donde poner «Corregir», así que va abajo
            const missing = (f === 'all' || f === 'personal') && canFix(m, sel) && !list.some((b) => b.type === 'personal') ? `<div class="chkh-acts">${btn('mi-btn ghost small', 'chk-h-fix', esc(T('ch_fix_missing')), ` data-v="${sel}"`)}</div>` : '';
            body = `${listHtml(m, list, sp)}${list.length ? map : ''}${missing}`;
        }
        const dayCard = `<section class="mi-card chkh-day">${day}${body}</section>`;
        const how = m.range === 'year' ? '' : `<div class="chkh-seg chkh-by" role="group" aria-label="${esc(T('ch_multi_aria'))}">${[['all', byRange('ch_multi_whole', m)], ['one', 'ch_multi_one'], ['many', 'ch_multi_many']].map(([v, k]) => btn('', 'chk-h-multi', esc(T(k)), ` data-v="${v}" aria-pressed="${v === (whole ? 'all' : multi ? 'many' : 'one')}"`)).join('')}</div>`;
        const pick = multi ? `<div class="chkh-pick">${btn('chk-link', 'chk-h-pick', esc(T('ch_multi_all')), ' data-v="all"')}${days.length ? btn('chk-link', 'chk-h-pick', esc(T('ch_multi_none')), ' data-v="none"') : ''}</div>` : '';
        const cal = whole || yearly ? monthSum(m) : `<div class="chkh-calw${multi ? ' many' : ''}">${calendar(m, sel, known)}</div>`;
        return `<div class="chk chkh"><h2 class="mi-sr">${esc(T('ch_log_h'))}</h2>${periodBar()}${bodyOf(`${toolRow(m)}${how}${cal}${pick}${dayCard}${askedHtml(m, f)}${requestsHtml(m, f)}`)}</div>`;
    }

    // ------------------------------------------------------------ acciones
    const BACK = { week: 104, fortnight: 52, half: 48, month: 72, year: 5 }; // hasta dónde se puede ir hacia atrás
    async function click(act, el) {
        const v = el.dataset.v; const type = el.dataset.type; const ref = el.dataset.ref || '';
        if (act === 'chk-h-range') { if (X.range !== v) { X.range = v; X.offset = 0; X.day = ''; X.anim = true; Object.assign(X, { all: true, multi: false, open: [] }); H.render(); } return; }
        if (act === 'chk-h-shift') { X.shift = X.shift ? 0 : 1; try { localStorage.setItem('mi.chk.cat', String(X.shift)); } catch { /* sin guardar: vale para esta vez */ } X.offset = 0; X.day = ''; X.anim = true; H.render(); return; }
        if (act === 'chk-h-prev' || act === 'chk-h-next') { const next = X.offset + (act === 'chk-h-prev' ? -1 : 1); if (next <= 0 && next >= -BACK[X.range]) { X.offset = next; X.day = ''; X.open = []; X.anim = true; H.render(); } return; }
        if (act === 'chk-h-by') { if (X.by !== v) { X.by = v; X.anim = true; H.render(); } return; }
        if (act === 'chk-h-day') { X.day = v; if (X.multi) X.days = X.days.includes(v) ? X.days.filter((d) => d !== v) : [...X.days, v]; H.render(); return; }
        if (act === 'chk-h-multi') {
            const many = v === 'many'; if (!X.m) return;
            if (many && !X.multi) X.days = [pickDay(X.m)]; else if (!many && X.multi) { const last = pickedDays(X.m).pop(); if (last) X.day = last; }
            X.multi = many; X.all = v === 'all'; H.render(); return;
        }
        if (act === 'chk-h-open') { X.open = X.open.includes(v) ? X.open.filter((d) => d !== v) : [...X.open, v]; H.render(); document.querySelector(`.chkh-fbtn[data-v="${v}"]`)?.focus({ preventScroll: true }); return; }
        if (act === 'chk-h-pick') { if (X.m) { X.days = v === 'all' ? X.m.dates.filter((d) => shown(X.m, d).some((b) => !b.absent)) : []; H.render(); } return; }
        if (act === 'chk-h-filter') { X.filter = v; X.anim = true; H.render(); document.querySelector(`.chkh-flt [data-v="${v}"]`)?.focus({ preventScroll: true }); return; }
        if (act === 'chk-h-retry') { X.key = ''; X.m = null; H.render(); return; }
        if (act === 'chk-h-go') { await O.open(type, ref); return; }
        if (act === 'chk-h-hours') { await O.open('team', ref, { hours: true }); return; } // las horas de su gente se revisan desde «Análisis»
        // lo que se captura o se cambia va en «Checar», con esa sola cosa abierta
        if (act === 'chk-h-fix') { await O.open('personal', 0, { fix: { date: v } }); return; }
        const dayBlock = (t, id) => ((X.m && X.m.blocks[v]) || []).find((b) => b.type === t && (id === undefined || String(b.ref) === id));
        if (act === 'chk-h-unfix') { const b = dayBlock('personal'); const fix = b && b.fixes.find((x) => String(x.id) === ref); if (fix) await O.open('personal', 0, { unfix: fix }); return; }
        if (act === 'chk-h-visit') { const b = dayBlock('jobs', ref); if (b) await O.open('jobs', 0, { visit: b.visit }); return; }
        if (act === 'chk-h-reqcancel') { await O.open('biz', ref, { ask: true }); return; }
        if (act === 'chk-h-xcancel') {
            const [kind, id, xid] = ref.split(':');
            const path = `${kind === 'team' ? `/chkt/g/${encodeURIComponent(id)}` : `/chk/${encodeURIComponent(id)}`}/extra/${encodeURIComponent(xid)}/cancel`;
            try { await H.api('POST', path, { tz: -new Date().getTimezoneOffset(), lang: H.lang() }); H.toast(T('ch_xt_cancelled')); } catch (e) { if (!H.fail(e, true)) H.toast(H.errText(e)); }
            stale(); load(); return;
        }
        if (/^chk-h-(spot|all|name|other|save)$/.test(act) && spots) await spots.click(act.slice(6), el);
    }
    function afterRender() {
        wireWide();
        if (spots) spots.after();
        const key = keyNow();
        if (X.loading !== key && (X.key !== key || Date.now() - X.at > 30000 || (spots && X.rev !== window.ChkSpots.rev))) load();
    }
    // al volver a entrar se piden de nuevo (una checada recién hecha debe verse)
    const stale = () => { X.at = 0; };
    // con un registro filtrado, «Checar» de abajo abre ese
    const filter = () => (X.m ? flt(X.m) : X.filter);
    // desde la hoja rápida de Inicio: esta semana y el registro del que la hoja habla (para que los números coincidan)
    const show = (type) => { Object.assign(X, { filter: type, range: 'week', offset: 0, day: '' }); };
    // ---------- la tarjeta de Inicio (Daniel, 2026-12-24: «me gustaría poder ver la de todos los que tenga activos») ----------
    // Esta semana y la anterior, de los mismos registros y con las mismas cifras que «Análisis». Un equipo sin grupo donde sea integrante, un empleo sin agregar y «Trabajos» sin visitas en esas dos semanas no cuentan como activos.
    async function week() {
        const today = localToday(); const cur = periodOf('week', 0, today); const before = periodOf('week', -1, today);
        const has = modes(); const empty = { ok: true, today, idx: dowOf(today), types: [], days: [], prev: [], n: {}, open: null };
        if (!has.length) return empty;
        const m = await loadRange({ from: before.from, to: cur.to }, has, { noPlaces: true, tolerant: true });
        // lo que no contestó se dice en la tarjeta (no se suma a medias sin avisar)
        const failed = has.filter((t) => m.types[t] && m.types[t].failed && ((t !== 'personal' && t !== 'jobs') || O.persAccess()));
        const types = has.filter((t) => m.types[t] && !m.types[t].failed && (t !== 'team' || m.types[t].groups > 0) && (t !== 'biz' || m.types[t].links.length > 0) && ((t !== 'personal' && t !== 'jobs') || O.persAccess()));
        if (types.includes('jobs') && !datesOf({ from: before.from, to: cur.to }).some((d) => m.blocks[d].some((b) => b.type === 'jobs'))) types.splice(types.indexOf('jobs'), 1);
        const pick = (map, d) => Object.fromEntries(types.map((t) => [t, n0(map[t][d])]));
        const day = (d) => ({ date: d, v: Object.fromEntries(types.map((t) => [t, n0(m.days[d][t])])), t: pick(m.tgt, d), x: pick(m.xtra, d), r: pick(m.rest, d) });
        const dates = datesOf(cur);
        // checadas de la semana por registro (lo mismo que cuenta el filtro de «Análisis»; una falta no cuenta)
        const n = Object.fromEntries(types.map((t) => [t, dates.reduce((a, d) => a + m.blocks[d].filter((b) => !b.absent && b.type === t).length, 0)]));
        // un turno que empezó ayer y sigue abierto: su tiempo se enseña como «Turno»
        let open = null;
        datesOf({ from: before.from, to: today }).forEach((d) => { if (d < today) m.blocks[d].forEach((b) => { if (b.ongoing && types.includes(b.type)) open = { type: b.type, date: d, min: b.worked }; }); });
        return { ok: types.length > 0 || !failed.length, failed, today, idx: dowOf(today), types, days: dates.map(day), prev: datesOf(before).map(day), n, open, defined: !!(m.types.personal && m.types.personal.k && m.types.personal.k.defined) };
    }
    // el mismo filtro de «Análisis», para la tarjeta: `act` es la acción de Inicio
    const homeChips = (o, sel, act, title) => {
        if (!o || o.types.length < 2) return '';
        const name = (t) => T(t === 'all' ? 'ch_filter_all' : `ch_t_${t}`);
        const chips = ['all', ...o.types].map((t) => {
            const count = t === 'all' ? o.types.reduce((a, k) => a + n0(o.n[k]), 0) : n0(o.n[t]); const label = `${name(t)}, ${count}`;
            return btn(`hp-fc f-${t}`, act, `<span class="hp-fi">${ICON[t]}<em class="hp-fb${count ? '' : ' z'}" aria-hidden="true">${count}</em></span>`, ` data-v="${t}" aria-pressed="${sel === t}" aria-label="${esc(label)}" title="${esc(label)}"`);
        }).join('');
        return `<div class="hm-ck-flt"><b><small>${esc(title)}</small>${esc(name(sel))}</b><div class="hp-flt" role="group" aria-label="${esc(T('ch_filter_aria'))}">${chips}</div></div>`;
    };
    const typeName = (t) => T(`ch_t_${t}`);
    // lo que «Reporte» necesita de aquí: los mismos periodos y rótulos, y las mismas checadas
    const report = {
        load: loadRange,
        period: (range, offset) => periodOf(range, offset, localToday(), X.shift),
        periodText: (range, offset) => { const p = periodOf(range, offset, localToday(), X.shift); return range === 'year' || range === 'month' ? periodSub(p, range) : `${periodTop(p, range)} · ${periodSub(p, range)}`; },
        minOffset: (range) => -BACK[range],
        now: () => ({ range: X.range, offset: X.offset, filter: filter() }),
    };
    return { sumView, logView, click, afterRender, reset, stale, filter, show, report, week, homeChips, typeName };
} };
})();
