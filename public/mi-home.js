// «Mi cartera» (App 2) · INICIO de Umbral (Daniel, 2026-12-15, «Me encantó, hazlo súbelo»): la pantalla de arranque como RESUMEN de todo lo que la persona tiene.
//   · Un ANILLO con los ocho servicios de Umbral, uno por tramo y en su color: lleno = contratado, se va vaciando = en prueba (los días que quedan), rayado = solicitud enviada, tenue = disponible, gris = próximamente.
//     Se dibuja solo al abrir la app (una vez; si la persona apagó las animaciones, aparece quieto). Tocar un tramo abre su resumen (si ya lo tiene) o la hoja «Conocer el servicio» (si no).
//   · Un aviso chico «N cosas por atender hoy · Ver» ABAJO, encima de la barra de navegación (Daniel, 2026-12-16: arriba no sale ninguna franja, ni siquiera la de «Todo al día»; sin pendientes no sale nada) y la lista «Hoy»: sus citas, las facturas por pedir, los pagos que vencen, las pruebas que terminan y los avisos de Plan Equipo. Todo sale de datos que la app YA tiene.
//   · «MIS ALIADOS» (Daniel, 2026-12-16): debajo de «Mis servicios», una tarjeta con la cita más próxima y los aliados que más importan (favoritos y recurrentes); la arma mi-allies.js con lo que ya leyó de /allies y reemplaza la fila «Mis negocios» (que sigue como respaldo mientras llegan los datos o si no cargan).
//   · Cuatro acciones rápidas (Gasto, Ingreso, Factura, Negocio): abren el formulario de siempre sin pasar primero por el servicio. Solo salen las de los servicios que la persona ya tiene.
//   · Cada servicio activo con su dato vivo (Finanzas: el saldo del mes; Facturas: cuántas faltan por pedir; Plan Equipo: espacios y avisos) y los que aún no usa, en «Por descubrir» con su prueba.
//   · El ojito oculta los montos (se recuerda en este aparato). Sin servicios todavía no hay pantalla vacía: el anillo completo, tenue, invita a empezar la prueba.
// Los montos solo se leen con la sesión de la persona (las mismas rutas que ya usan Finanzas y Facturas, con sus mismas puertas); nada nuevo sale del servidor. mi-home.js no hace nada por su cuenta: mi-app.js lo arma
// (sin él, el Inicio de siempre).
(function () {
if (!window.MiPrio) return; // «Hoy · Mañana · Lo próximo» necesita mi-prio.js (sus reglas de importancia); sin él, mi-app.js usa el Inicio de siempre
const TXT = {
    es: {
        hm_hide: 'Ocultar líneas y montos', hm_show: 'Mostrar líneas y montos', hm_daily: 'Del día', hm_r_tip: 'Consejo del día', hm_r_phrase: 'Frase del día',
        hm_attn1: '1 cosa por atender', hm_attn: '{n} cosas por atender', hm_attn_go: 'Ver',
        hm_bdg: '{n} por atender', hm_add_aria: 'Anotar algo', hm_add_t: '¿Qué anotas?', hm_add_finance: 'Gasto o ingreso', hm_add_checador: 'Checada', hm_add_invoices: 'Factura', hm_add_calendar: 'Evento', hm_add_notes: 'Nota', hm_add_mercadito: 'Publicación', hm_add_connect: 'Mensaje', hm_add_library: 'Archivo', hm_add_analysis: 'Hoja de cálculo',
        hm_t_valid: '¿{month} queda igual?', hm_t_valid_s: 'Valida tu plan del mes que viene',
        m_home_add: 'Pregunta qué quieres anotar y te lleva directo a anotarlo. Solo salen los servicios que tienes.', m_home_add_e: 'Tocas ＋, eliges «Factura» y ya estás anotando el gasto.',
        m_home_add_go: 'Abre de una vez lo de anotar de ese servicio.', m_home_add_go_e: '«Nota» te deja en una nota nueva.',
        hm_ov: 'Tu Umbral', hm_ring: 'Tus {t} servicios de Umbral',
        hv_eb: 'Resumen de todo', hv_sub: 'Tus {t} servicios en una sola vista', hv_of: 'de {t}', hv_act: 'servicios activos', hv_act1: 'servicio activo', hv_short: 'activos', hv_short1: 'activo',
        hv_on: 'Activos', hv_tr: 'En prueba', hv_av: 'Por activar', hv_so: 'Próximamente', hv_ln_on1: '{n} activo', hv_ln_on: '{n} activos', hv_ln_tr: '{n} en prueba', hv_ln_av: '{n} por activar', hv_ln_so: '{n} próximamente',
        hv_btn: 'Elegir cómo ver el resumen', hv_sheet_t: 'Cómo ver tu resumen', hv_sheet_s: 'Elige el que más te guste. Se queda así en este teléfono.',
        hv_a: 'Título grande', hv_a_s: 'El título y el número, sencillos.', hv_b: 'Banda con números', hv_b_s: 'Una banda de color y cuántos servicios hay en cada estado.', hv_c: 'Número al centro', hv_c_s: 'El número enorme, con una cinta de colores.',
        hm_mid1: '1 activo', hm_mid: '{n} activos', hm_mid_of: 'de {t} servicios', hm_mid_0: '0 de {t}', hm_mid_0s: 'servicios',
        hm_chip_s: 'activo de {t}', hm_chip_p: 'activos de {t}', hm_cap_lines: 'Toca una línea para ver cómo va.', hm_strip_prev: 'Ver íconos anteriores', hm_strip_next: 'Ver íconos siguientes',
        // Las vistas de la tarjeta del anillo: el anillo y, a la derecha, UNA por cada servicio que ya tienes (Daniel, 2026-12-16)
        hm_f_start: 'Pon cuánto tienes hoy y ve tu fin de mes',
        hm_k_go: 'Ir', hm_k_go_aria: 'Ir a {svc}', hm_k_quick: 'Registro rápido', hm_k_quick_aria: 'Registro rápido en {svc}', hm_k_noopen: 'Muy pronto podrás abrirlo aquí.', hm_k_mkt_run: 'Tu prueba ya corre. Toma una foto y publica tu primera cosa.', hm_mk_none: 'Aún nada', hm_lb_none: 'Nada aún', hm_lb_unit: 'compartidos', hm_lb_unit1: 'compartido', hm_an_none: 'Sin reportes', hm_an_unit: 'reportes', hm_an_unit1: 'reporte', hm_mk_unit1: 'publicación', hm_mk_unit: 'publicaciones', hm_k_trial_run: 'Tu prueba ya corre. Aquí verás tu resumen en cuanto empieces a usarlo.', hm_k_back_aria: 'Volver al anillo', hm_k_next_aria: 'Ver {svc}', hm_k_pager: 'Vista de la tarjeta', hm_k_ring: 'Anillo',
        hm_k_trial: 'Prueba: quedan {n} días de {t}', hm_k_trial1: 'Prueba: queda {n} día de {t}',
        // El gráfico de cada servicio (Daniel, 2026-12-16)
        hm_g_spend: 'Gastos', hm_g_other: 'Otros', hm_g_where: 'En qué gastas este mes', hm_g_nospend: 'Aún no anotas gastos este mes.', hm_g_budget: 'Presupuesto: {p}% usado', hm_g_left: 'Te quedan {amt}', hm_g_over: 'Te pasaste {amt}',
        hm_g_inv_by: 'Tus facturas por estado', hm_g_done: 'Facturadas', hm_g_asked: 'Pedidas', hm_g_toask: 'Por pedir', hm_g_late: 'Vencidas', hm_g_pend: 'Por facturar', hm_g_billed: 'Ya facturado', hm_g_nodata: 'Aún no hay datos', hm_g_notes_by: 'Cómo van tus notas', hm_g_ns_todo: 'Por hacer', hm_g_ns_doing: 'En curso', hm_g_ns_done: 'Hecho', hm_g_ns_paused: 'En pausa', hm_g_notes_none: 'Aún no tienes notas con seguimiento. Ponle una fecha o un estado a una nota.', hm_g_inv_n: 'facturas', hm_g_inv_n1: 'factura',
        hm_g_ck_by: 'Tu semana de trabajo', hm_g_ck_wk: 'Tu semana', hm_g_ck_fail: 'No pudimos traer: {w}.', m_home_ck_f: 'Cada ícono es uno de tus registros del Checador (Personal, Equipo, Empleos, Trabajos): al tocarlo ves solo lo suyo. «Todas» los junta. El número son sus checadas de la semana.', m_home_ck_f_e: 'Tocas el portafolio y ves solo las horas de tu empleo.', hm_g_ck_of: 'de {t}', hm_g_ck_work: 'Trabajado', hm_g_ck_plan: 'Tu jornada', hm_g_ck_extra: 'Extra', hm_g_ck_met: 'Cumplidos', hm_g_ck_rest: 'Pausas', hm_g_ck_days: 'Días', hm_g_ck_avg: 'Promedio', hm_g_ck_shift: 'Turno', hm_g_ck_empty: 'Sin checadas esta semana.', hm_g_ck_nojor: 'Pon tu jornada en el Checador para ver tu meta y tu tiempo extra.', hm_g_ck_more: '{t} más que la semana pasada a estas alturas', hm_g_ck_less: '{t} menos que la semana pasada a estas alturas', hm_g_ck_same: 'Igual que la semana pasada a estas alturas', hm_g_ck_team: 'Tu equipo hoy', hm_g_ck_t_in: 'En turno', hm_g_ck_t_break: 'En pausa', hm_g_ck_t_out: 'Ya salieron', hm_g_ck_t_none: 'Sin checar', hm_g_ck_t_forgot: 'Sin salida', hm_g_ck_auth1: '1 salida temprana por autorizar', hm_g_ck_auth: '{n} salidas tempranas por autorizar', hm_g_cal_by: 'Tu semana de un vistazo', hm_g_cal_today: 'Hoy', hm_g_cal_tom: 'Mañana', hm_g_cal_week: 'Próx. 7 días', hm_g_cal_late: 'Por atender', hm_g_cal_sub: 'Lo pendiente de hoy, mañana y los próximos 7 días, y lo que ya se te pasó.', hm_g_cal_free: 'Tu semana está libre: no hay nada pendiente en los próximos 7 días ni nada vencido.',
        hm_g_trial: 'Prueba', hm_g_days: 'Te quedan {n} días', hm_g_day: 'Te queda 1 día', hm_g_of: 'de {t} días', hm_g_sp: 'Espacios', hm_g_sp0: 'Aún sin espacios', hm_g_nt: 'Avisos', hm_g_nt0: 'Ninguno sin ver', hm_g_nt1: '1 sin ver', hm_g_ntn: '{n} sin ver',
        hm_lb_on: 'Activo', hm_lb_av: 'Por contratar', hm_lb_trial: 'En prueba', hm_lb_soon: 'Próximamente', hm_lb_day: '1 día', hm_lb_days: '{n} días',
        hm_cap: 'Toca un servicio del anillo para ver cómo va.', hm_cap_first: 'Elige tu primer servicio: {n} días gratis, sin tarjeta.',
        hm_leg_on: 'Contratado', hm_leg_trial: 'En prueba', hm_leg_req: 'Solicitado', hm_leg_av: 'Disponible',
        hm_today: 'Hoy', hm_biz: 'Mis negocios', hm_biz_add: 'Agregar', hm_biz_next: 'Cita {date}', hm_biz_none: 'Sin citas',
        hm_t_inv1: '1 factura por pedir', hm_t_inv: '{n} facturas por pedir', hm_t_inv_late1: 'Una ya venció', hm_t_inv_late: 'Ya vencieron {n}', hm_t_inv_next: 'La primera vence el {date}',
        hm_t_debt: 'Pago de «{name}»', hm_t_debt_due: 'Vence el {date} · {amt}', hm_t_debt_late: 'Venció el {date} · {amt}',
        hm_t_trial: 'Termina tu prueba de {svc}', hm_t_trial_d: 'Quedan {n} días · puedes contratarlo', hm_t_trial_d1: 'Queda 1 día · puedes contratarlo',
        hm_t_space1: '1 aviso nuevo en Plan Equipo', hm_t_space: '{n} avisos nuevos en Plan Equipo', hm_t_space_s: 'Míralo para ponerte al día',
        hm_tag_today: 'Hoy', hm_tag_late: 'Vencido', hm_tag_d1: '1 día', hm_tag_d: '{n} días',
        hm_p_trial: 'En prueba · {n} días', hm_p_trial1: 'En prueba · 1 día', hm_p_on: 'Contratado', hm_p_open: 'Abierto', hm_p_req: 'Solicitud enviada', hm_p_try: 'Prueba de {n} días', hm_p_ended: 'Prueba terminada', hm_p_cend: 'Contrato vencido', hm_p_rej: 'No aceptada', hm_p_soon: 'Próximamente', hm_p_closed: 'Cerrado por ahora',
        hm_f_month: 'Saldo de {month}', hm_f_in: 'Entran', hm_f_out: 'Salen', hm_f_budget: 'Te quedan {amt} de tu presupuesto del mes.', hm_f_over: 'Ya pasaste tu presupuesto del mes por {amt}.', hm_f_empty: 'Aún no anotas movimientos este mes.',
        hm_f_consent: 'Acepta el aviso de privacidad para ver tu resumen.', hm_f_loading: 'Cargando tu resumen…', hm_f_err: 'No pudimos cargar tu resumen. Ábrelo para verlo.',
        hm_i_unit: 'por pedir', hm_i_unit1: 'por pedir', hm_i_ok: 'Al día', hm_i_ok_s: 'No te falta pedir ninguna factura.', hm_i_err: 'Ábrelo para ver tus facturas.', hm_i_loading: 'Cargando…',
        hm_n_unit: 'notas', hm_n_unit1: 'nota', hm_n_none: 'Aún sin notas', hm_n_cats1: '1 categoría', hm_n_cats: '{n} categorías', hm_c_unit: 'eventos', hm_c_unit1: 'evento', hm_c_none: 'Aún sin eventos', hm_c_sub: 'Tus fechas y lo que pasó.', hm_tp_unit: 'guardados', hm_tp_unit1: 'guardado', hm_tp_none: 'Aún sin guardados', hm_tp_sub: 'Un consejo corto cada día.', hm_fr_none: 'Aún sin guardadas', hm_fr_unit: 'guardadas', hm_fr_unit1: 'guardada', hm_fr_sub: 'Frases y poemas para leer.', hm_ck_none: 'Aún sin checadas', hm_ck_unit: 'checadas', hm_ck_unit1: 'checada', hm_ck_sub: 'Tu jornada y tu tiempo extra.', hm_tr_none: 'Aún sin planes', hm_tr_unit: 'planes', hm_tr_unit1: 'plan', hm_tr_inv: 'invitaciones', hm_tr_inv1: 'invitación', hm_tr_sub: 'Tus capacitaciones, paso a paso.', hm_tr_goal: 'MI OBJETIVO', hm_tr_line: '{done} de {total} actividades', hm_tr_gr: 'Calificación {g}', hm_tr_nogr: 'Aún sin calificación', hm_tr_all: 'Todas', hm_tr_pend: 'Pendientes', hm_tr_fin: 'Terminadas', hm_tr_r_gr: 'Mi calificación', hm_tr_r_co: 'Mis capacitaciones', hm_tr_of100: 'de 100', hm_tr_nonote: 'sin nota', hm_tr_empty: 'Aún no tienes un objetivo. Arma un plan o acepta uno y aquí verás tu avance.', hm_tr_aria: 'Tu objetivo: {pct} por ciento',
        hm_s_unit: 'espacios', hm_s_unit1: 'espacio', hm_s_none: 'Aún sin espacios', hm_s_notices1: '1 aviso nuevo.', hm_s_notices: '{n} avisos nuevos.', hm_s_quiet: 'Sin avisos nuevos.', hm_s_consent: 'Acepta el aviso de privacidad para empezar.',
        hm_l_sub: 'Pide o sigue tu préstamo con un prestamista aliado.', hm_o_sub: 'Mira las oportunidades y avisa cuál te interesa.', hm_req_sub: 'El equipo de SGN la está revisando.',
        hm_sheet_info: 'Qué es este servicio', hm_sheet_close: 'Cerrar', hm_cks_week: '{t} esta semana', hm_cks_week0: 'Tus gráficas', hm_cks_n: '{n} checadas', hm_cks_n1: '1 checada',
        hm_st2: 'Elegir tu primer servicio', hm_st2b: '{n} días gratis, sin tarjeta', hm_code: 'Tengo el código de un negocio', hm_first_cta: 'Elegir mi primer servicio',
        // Inicio por grupos (Daniel, 2026-12-21: «me gustó por grupo, pero con el warning de Necesita tu atención»)
        hm_attn_t: 'Necesita tu atención', hm_tag_new: 'Nuevo', hm_t_trn1: '1 invitación de capacitación', hm_t_trn: '{n} invitaciones de capacitación', hm_t_trn_s: 'Revísala en Capacitación',
        hm_soon: 'Próximamente',
        // «Lo próximo» (Daniel, 2026-12-22): lo que viene, por día
        hm_next_t: 'Lo próximo', hm_next_none: 'No hay nada próximo por ahora', hm_next_none_s: 'Aquí verás tus eventos, las fechas festivas y las fechas límite de tus servicios.', hm_soon_line: 'Próximamente: {names}',
        hp_src_auto: 'La puso Umbral: {level} ({why}).', hp_src_own: 'La pusiste al crearla: {level}.', hp_src_mark: 'La cambiaste tú: {level}. Ya no cambia sola.', hp_back_own: 'Volver a la que pusiste al crearla',
        hm_n_tom: 'Mañana', hm_n_in: 'En {n} días', hm_n_fest: 'Fecha festiva', hm_n_fest_d: 'Fecha festiva · {n} días', hm_n_own: 'Tu fecha especial', hm_n_allday: 'Todo el día', hm_n_trn1: '1 actividad con fecha límite', hm_n_trn: '{n} actividades con fecha límite',
        hm_k_summary: 'Resumen', hm_mb: 'Tu Umbral · {n} activos', hm_mb_aria: 'Subir al resumen de Tu Umbral: {n} servicios activos', hm_mb1: 'Tu Umbral · 1 activo', hm_sub_act: 'Lo que tienes activo', hm_cap_none: 'Aún no tienes servicios activos. Abajo puedes probar uno.',
        hm_of_eb: 'Todavía no lo tienes', hm_of_aria: 'Servicios que puedes sumar', hm_of_try: 'Pruébalo {n} días gratis', hm_of_try0: 'Conócelo', hm_of_ended: 'Tu prueba terminó: contrátalo', hm_of_cend: 'Tu contrato venció: renuévalo', hm_of_more: 'Ver', hm_of_dot: 'Ver el servicio {n} de {t}',
    },
    en: {
        hm_hide: 'Hide lines and amounts', hm_show: 'Show lines and amounts', hm_daily: 'Of the day', hm_r_tip: 'Tip of the day', hm_r_phrase: 'Phrase of the day',
        hm_attn1: '1 thing needs your attention', hm_attn: '{n} things need your attention', hm_attn_go: 'See',
        hm_bdg: '{n} to handle', hm_add_aria: 'Add something', hm_add_t: 'What are you adding?', hm_add_finance: 'Expense or income', hm_add_checador: 'Time punch', hm_add_invoices: 'Invoice', hm_add_calendar: 'Event', hm_add_notes: 'Note', hm_add_mercadito: 'Post', hm_add_connect: 'Message', hm_add_library: 'File', hm_add_analysis: 'Spreadsheet',
        hm_t_valid: 'Does {month} stay the same?', hm_t_valid_s: 'Confirm your plan for next month',
        m_home_add: 'Asks what you want to add and takes you straight there. Only the services you have show up.', m_home_add_e: 'Tap ＋, choose “Invoice” and you are already adding the expense.',
        m_home_add_go: 'Opens that service’s add form right away.', m_home_add_go_e: '“Note” leaves you in a new note.',
        hm_ov: 'Your Umbral', hm_ring: 'Your {t} Umbral services',
        hv_eb: 'Summary of all', hv_sub: 'Your {t} services at a glance', hv_of: 'of {t}', hv_act: 'active services', hv_act1: 'active service', hv_short: 'active', hv_short1: 'active',
        hv_on: 'Active', hv_tr: 'In trial', hv_av: 'To activate', hv_so: 'Coming soon', hv_ln_on1: '{n} active', hv_ln_on: '{n} active', hv_ln_tr: '{n} in trial', hv_ln_av: '{n} to activate', hv_ln_so: '{n} coming soon',
        hv_btn: 'Choose how to see your summary', hv_sheet_t: 'How to see your summary', hv_sheet_s: 'Pick the one you like most. It stays that way on this phone.',
        hv_a: 'Big title', hv_a_s: 'The title and the number, simple.', hv_b: 'Banner with numbers', hv_b_s: 'A color banner and how many services are in each state.', hv_c: 'Big number', hv_c_s: 'A huge number with a ribbon of colors.',
        hm_mid1: '1 active', hm_mid: '{n} active', hm_mid_of: 'of {t} services', hm_mid_0: '0 of {t}', hm_mid_0s: 'services',
        hm_chip_s: 'active of {t}', hm_chip_p: 'active of {t}', hm_cap_lines: 'Tap a line to see how it is going.', hm_strip_prev: 'Show previous icons', hm_strip_next: 'Show next icons',
        // The views of the ring card: the ring and, to the right, ONE for each service you already have (2026-12-16)
        hm_f_start: 'Add what you have today to see month end',
        hm_k_go: 'Go', hm_k_go_aria: 'Go to {svc}', hm_k_quick: 'Quick add', hm_k_quick_aria: 'Quick add in {svc}', hm_k_noopen: 'Soon you will be able to open it here.', hm_k_mkt_run: 'Your trial is running. Take a photo and post your first thing.', hm_mk_none: 'Nothing yet', hm_lb_none: 'Nothing yet', hm_lb_unit: 'shared items', hm_lb_unit1: 'shared item', hm_an_none: 'No reports', hm_an_unit: 'reports', hm_an_unit1: 'report', hm_mk_unit1: 'post', hm_mk_unit: 'posts', hm_k_trial_run: 'Your trial is already running. You will see your summary here as soon as you start using it.', hm_k_back_aria: 'Back to the ring', hm_k_next_aria: 'See {svc}', hm_k_pager: 'Card view', hm_k_ring: 'Ring',
        hm_k_trial: 'Trial: {n} of {t} days left', hm_k_trial1: 'Trial: {n} of {t} day left',
        // Each service's chart (2026-12-16)
        hm_g_spend: 'Spent', hm_g_other: 'Other', hm_g_where: 'Where you spend this month', hm_g_nospend: 'You have not noted any expenses this month.', hm_g_budget: 'Budget: {p}% used', hm_g_left: '{amt} left', hm_g_over: 'Over by {amt}',
        hm_g_inv_by: 'Your invoices by status', hm_g_done: 'Invoiced', hm_g_asked: 'Requested', hm_g_toask: 'To request', hm_g_late: 'Overdue', hm_g_pend: 'Still to invoice', hm_g_billed: 'Already invoiced', hm_g_nodata: 'No data yet', hm_g_notes_by: 'How your notes are going', hm_g_ns_todo: 'To do', hm_g_ns_doing: 'In progress', hm_g_ns_done: 'Done', hm_g_ns_paused: 'On hold', hm_g_notes_none: 'You have no tracked notes yet. Give a note a date or a status.', hm_g_inv_n: 'invoices', hm_g_inv_n1: 'invoice',
        hm_g_ck_by: 'Your work week', hm_g_ck_wk: 'Your week', hm_g_ck_fail: 'We could not load: {w}.', m_home_ck_f: 'Each icon is one of your time clock records (Personal, Team, Jobs, Gigs): tap it to see only its hours. “All” adds them up. The number is how many punches it has this week.', m_home_ck_f_e: 'Tap the briefcase to see only the hours of your job.', hm_g_ck_of: 'of {t}', hm_g_ck_work: 'Worked', hm_g_ck_plan: 'Your schedule', hm_g_ck_extra: 'Overtime', hm_g_ck_met: 'Days met', hm_g_ck_rest: 'Pauses', hm_g_ck_days: 'Days', hm_g_ck_avg: 'Average', hm_g_ck_shift: 'Shift', hm_g_ck_empty: 'No punches this week.', hm_g_ck_nojor: 'Set your schedule in the time clock to see your goal and overtime.', hm_g_ck_more: '{t} more than last week at this point', hm_g_ck_less: '{t} less than last week at this point', hm_g_ck_same: 'Same as last week at this point', hm_g_ck_team: 'Your team today', hm_g_ck_t_in: 'On shift', hm_g_ck_t_break: 'On pause', hm_g_ck_t_out: 'Left', hm_g_ck_t_none: 'Not clocked', hm_g_ck_t_forgot: 'No clock-out', hm_g_ck_auth1: '1 early clock-out to approve', hm_g_ck_auth: '{n} early clock-outs to approve', hm_g_cal_by: 'Your week at a glance', hm_g_cal_today: 'Today', hm_g_cal_tom: 'Tomorrow', hm_g_cal_week: 'Next 7 days', hm_g_cal_late: 'To handle', hm_g_cal_sub: 'What is pending today, tomorrow and over the next 7 days, and what has already slipped.', hm_g_cal_free: 'Your week is free: nothing pending in the next 7 days and nothing overdue.',
        hm_g_trial: 'Trial', hm_g_days: '{n} days left', hm_g_day: '1 day left', hm_g_of: 'of {t} days', hm_g_sp: 'Spaces', hm_g_sp0: 'No spaces yet', hm_g_nt: 'Notices', hm_g_nt0: 'None unseen', hm_g_nt1: '1 unseen', hm_g_ntn: '{n} unseen',
        hm_lb_on: 'Active', hm_lb_av: 'Available', hm_lb_trial: 'In trial', hm_lb_soon: 'Coming soon', hm_lb_day: '1 day', hm_lb_days: '{n} days',
        hm_cap: 'Tap a service on the ring to see how it is going.', hm_cap_first: 'Pick your first service: {n} days free, no card.',
        hm_leg_on: 'Subscribed', hm_leg_trial: 'In trial', hm_leg_req: 'Requested', hm_leg_av: 'Available',
        hm_today: 'Today', hm_biz: 'My businesses', hm_biz_add: 'Add', hm_biz_next: 'Appt. {date}', hm_biz_none: 'No appointments',
        hm_t_inv1: '1 invoice to request', hm_t_inv: '{n} invoices to request', hm_t_inv_late1: 'One is overdue', hm_t_inv_late: '{n} are overdue', hm_t_inv_next: 'The first is due {date}',
        hm_t_debt: 'Payment of “{name}”', hm_t_debt_due: 'Due {date} · {amt}', hm_t_debt_late: 'Was due {date} · {amt}',
        hm_t_trial: 'Your {svc} trial is ending', hm_t_trial_d: '{n} days left · you can subscribe', hm_t_trial_d1: '1 day left · you can subscribe',
        hm_t_space1: '1 new notice in Team Plan', hm_t_space: '{n} new notices in Team Plan', hm_t_space_s: 'Take a look to catch up',
        hm_tag_today: 'Today', hm_tag_late: 'Overdue', hm_tag_d1: '1 day', hm_tag_d: '{n} days',
        hm_p_trial: 'In trial · {n} days', hm_p_trial1: 'In trial · 1 day', hm_p_on: 'Subscribed', hm_p_open: 'Open', hm_p_req: 'Request sent', hm_p_try: '{n}-day trial', hm_p_ended: 'Trial ended', hm_p_cend: 'Subscription ended', hm_p_rej: 'Not accepted', hm_p_soon: 'Coming soon', hm_p_closed: 'Closed for now',
        hm_f_month: 'Balance for {month}', hm_f_in: 'In', hm_f_out: 'Out', hm_f_budget: 'You have {amt} left in this month’s budget.', hm_f_over: 'You are over this month’s budget by {amt}.', hm_f_empty: 'You have not noted any entries this month.',
        hm_f_consent: 'Accept the privacy notice to see your summary.', hm_f_loading: 'Loading your summary…', hm_f_err: 'We could not load your summary. Open it to see it.',
        hm_i_unit: 'to request', hm_i_unit1: 'to request', hm_i_ok: 'All caught up', hm_i_ok_s: 'You have no invoice left to request.', hm_i_err: 'Open it to see your invoices.', hm_i_loading: 'Loading…',
        hm_n_unit: 'notes', hm_n_unit1: 'note', hm_n_none: 'No notes yet', hm_n_cats1: '1 category', hm_n_cats: '{n} categories', hm_c_unit: 'events', hm_c_unit1: 'event', hm_c_none: 'No events yet', hm_c_sub: 'Your dates and what happened.', hm_tp_unit: 'saved', hm_tp_unit1: 'saved', hm_tp_none: 'Nothing saved yet', hm_tp_sub: 'A short tip every day.', hm_fr_none: 'Nothing saved yet', hm_fr_unit: 'saved', hm_fr_unit1: 'saved', hm_fr_sub: 'Phrases and poems to read.', hm_ck_none: 'No punches yet', hm_ck_unit: 'punches', hm_ck_unit1: 'punch', hm_ck_sub: 'Your schedule and your overtime.', hm_tr_none: 'No plans yet', hm_tr_unit: 'plans', hm_tr_unit1: 'plan', hm_tr_inv: 'invitations', hm_tr_inv1: 'invitation', hm_tr_sub: 'Your trainings, step by step.', hm_tr_goal: 'MY GOAL', hm_tr_line: '{done} of {total} activities', hm_tr_gr: 'Grade {g}', hm_tr_nogr: 'No grade yet', hm_tr_all: 'All', hm_tr_pend: 'Pending', hm_tr_fin: 'Finished', hm_tr_r_gr: 'My grade', hm_tr_r_co: 'My trainings', hm_tr_of100: 'out of 100', hm_tr_nonote: 'no grade', hm_tr_empty: 'You have no goal yet. Make a plan or accept one and your progress will show here.', hm_tr_aria: 'Your goal: {pct} percent',
        hm_s_unit: 'spaces', hm_s_unit1: 'space', hm_s_none: 'No spaces yet', hm_s_notices1: '1 new notice.', hm_s_notices: '{n} new notices.', hm_s_quiet: 'No new notices.', hm_s_consent: 'Accept the privacy notice to start.',
        hm_l_sub: 'Ask for or follow your loan with an allied lender.', hm_o_sub: 'See the opportunities and say which one interests you.', hm_req_sub: 'The SGN team is reviewing it.',
        hm_sheet_info: 'What this service is', hm_sheet_close: 'Close', hm_cks_week: '{t} this week', hm_cks_week0: 'Your charts', hm_cks_n: '{n} punches', hm_cks_n1: '1 punch',
        hm_st2: 'Pick your first service', hm_st2b: '{n} days free, no card', hm_code: 'I have a business code', hm_first_cta: 'Pick my first service',
        // Home by groups (2026-12-21)
        hm_attn_t: 'Needs your attention', hm_tag_new: 'New', hm_t_trn1: '1 training invitation', hm_t_trn: '{n} training invitations', hm_t_trn_s: 'Take a look in Training',
        hm_soon: 'Coming soon',
        hm_next_t: 'Coming up', hm_next_none: 'Nothing coming up for now', hm_next_none_s: 'Here you will see your events, holidays and the deadlines of your services.', hm_soon_line: 'Coming soon: {names}',
        hp_src_auto: 'Umbral set this one: {level} ({why}).', hp_src_own: 'You set it when you created it: {level}.', hp_src_mark: 'You changed it: {level}. It no longer changes on its own.', hp_back_own: 'Back to the one you set when creating it',
        hm_n_tom: 'Tomorrow', hm_n_in: 'In {n} days', hm_n_fest: 'Holiday', hm_n_fest_d: 'Holiday · {n} days', hm_n_own: 'Your special date', hm_n_allday: 'All day', hm_n_trn1: '1 activity with a deadline', hm_n_trn: '{n} activities with a deadline',
        hm_k_summary: 'Summary', hm_mb: 'Your Umbral · {n} active', hm_mb_aria: 'Go up to the summary of Your Umbral: {n} active services', hm_mb1: 'Your Umbral · 1 active', hm_sub_act: 'What you have active', hm_cap_none: 'You have no active services yet. Try one below.',
        hm_of_eb: 'You do not have it yet', hm_of_aria: 'Services you can add', hm_of_try: 'Try it free for {n} days', hm_of_try0: 'Get to know it', hm_of_ended: 'Your trial ended: subscribe', hm_of_cend: 'Your subscription ended: renew it', hm_of_more: 'See', hm_of_dot: 'See service {n} of {t}',
    },
};
const ORDER = ['finance', 'invoices', 'spaces', 'notes', 'calendar', 'tips', 'frases', 'training', 'loans', 'invest', 'connect', 'gps', 'mercadito', 'library', 'analysis']; // Mercadito (2026-12-22, pieza 1) es el último: «Próximamente» mientras SGN no lo abra. Consejos (2026-12-21) es el décimo: va junto a Calendario; Frases (2026-12-22) el undécimo, junto a Consejos; el anillo se reparte solo en 12 tramos
const NEXT_DAYS = window.MiPrio.RULES.PROXIMO_DAYS; // «Lo próximo»: cuántos días hacia adelante se miran (la regla y el tope de filas viven en mi-prio.js)
let N = ORDER.length; // cuántos servicios tiene el anillo (con el Checador personal abierto son uno más: syncOrder()): de aquí salen los tramos, las líneas y los «N de {t}»
const COLOR = { finance: '#23744A', invoices: '#6B4FA0', spaces: '#4F46E5', notes: '#B7791F', calendar: '#2A62C9', training: '#0E7490', checador: '#1F6F78', tips: '#6B8E23', frases: '#4A5D7A', loans: '#9C3D6B', invest: '#A85F00', connect: '#0F8A7A', gps: '#C0392B', mercadito: '#B4532A', library: '#8A5A2B', analysis: '#31479E' };
const SVG = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = {
    cal: SVG('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    chev: SVG('<path d="M9 6l6 6-6 6"/>'),
    views: SVG('<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="13" width="8" height="7" rx="2"/><rect x="14" y="13" width="7" height="7" rx="2"/>'),
    eye: SVG('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeoff: SVG('<path d="M3 3l18 18"/><path d="M10.6 5.2A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.2 6.9C3.6 8.8 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
    clock: SVG('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    plus: SVG('<path d="M12 5v14M5 12h14"/>'),
    check: SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    up: SVG('<path d="M6 15l6-6 6 6"/>'),
    ring: SVG('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'),
};
// el dibujo (solo las líneas) de un ícono de servicio: se saca del logo que ya trae cada ficha
const rawIcon = (logoHtml) => { const m = /<svg[\s\S]*<\/svg>/.exec(logoHtml || ''); return m ? m[0] : ''; };

window.MiHome = function MiHome(H) {
    const { S, T, esc } = H;
    const P = window.MiPrio; const prio = P.create(H); // las reglas de importancia y las elecciones de la persona (mi-prio.js)
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // lo que se leyó de Finanzas y Facturas para pintar el Inicio (solo en memoria; se borra al salir). undefined = todavía no se pide; null = no aplica
    const HM = { fin: undefined, items: [], dues: [], cal: undefined, wk: undefined, nextDone: false, nextChanged: false, inv: undefined, at: 0, busy: false, t0: 0, hide: null, page: 0, n: 0, anim: '', dockSig: '', dockOff: '', probe: null, view: null, svcs: [], pinned: false, open: { today: false, tomorrow: false, next: false }, day: '', sig: '', defs: null, rowIndex: new Map(), midT: 0, tickT: 0, keep: null }; // svcs: los servicios que tienen vista (para saltar a uno desde su ficha de grupo). open: «Ver N más» ya tocado en cada lista. day: el día (en la hora de la persona) con el que se pintó Hoy. sig: la huella de lo que se ve. defs: las fichas del último pintado. rowIndex: los renglones por llave. midT/tickT: los relojes de la medianoche y del minuto. keep: el botón que debe seguir con el foco aunque el Inicio se vuelva a pintar (se lee de nuevo cada pocos segundos). pinned: la barra chica de arriba está a la vista porque el anillo ya salió de la pantalla. view: cómo se ve el encabezado de la tarjeta (a|b|c). probe: arma las vistas de la tarjeta para medirlas. page: 0 = el anillo, 1…n = un servicio (en el orden de ORDER); n = cuántos servicios tienen vista
    const me = (svc) => (S.me && S.me.umbral && S.me.umbral[svc]) || null;
    const has = (svc) => !!(me(svc) && me(svc).access);
    const listed = (svc) => has(svc) || (svc === 'finance' && !!(H.fin && H.fin.visible())) || (svc === 'invoices' && !!(H.inv && H.inv.visible())) || (svc === 'spaces' && !!(S.me && S.me.spaces && S.me.spaces.visible));
    const hidden = () => { if (HM.hide === null) HM.hide = H.store.get('homeHide', '0') === '1'; return HM.hide; };
    // Las tres vistas del encabezado de «Tu Umbral» (Daniel, 2026-12-19: «la B de lo de Umbral; deja las 3 vistas y se pueda elegir con un icono pequeño»): B (banda con números) es la de fábrica; A (título grande) y C (número al centro) se eligen con el icono chico junto al ojito. Se guarda en este teléfono.
    const VIEWS = ['a', 'b', 'c'];
    const viewMode = () => { if (HM.view === null) { const v = H.store.get('homeView', 'b'); HM.view = VIEWS.includes(v) ? v : 'b'; } return HM.view; };
    const lang = () => H.locale();
    const RES = window.MiRes ? window.MiRes(H) : null; // el «Resumen» de Finanzas (mi-res.js)
    const money = (cents, cur) => { try { return new Intl.NumberFormat(lang(), { style: 'currency', currency: cur || 'MXN', minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100); } catch { return `$${(cents / 100).toFixed(2)}`; } };
    const moneyC = (cents, cur) => { const big = Math.abs(cents) >= 1000000; try { return new Intl.NumberFormat(lang(), { style: 'currency', currency: cur || 'MXN', ...(big ? { notation: 'compact', maximumFractionDigits: 1 } : { minimumFractionDigits: 0, maximumFractionDigits: 0 }) }).format(cents / 100); } catch { return money(cents, cur); } }; // en el centro de la dona van pesos redondos y, desde $10,000, acortados ($12.3K), para que quepan
    const amt = (cents, cur, short) => `<span class="hm-amt"${hidden() ? ' aria-hidden="true"' : ''}>${esc(short ? moneyC(cents, cur) : money(cents, cur))}</span>`;
    const ymdLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const utc = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
    const daysTo = (ymd, today) => Math.round((utc(ymd) - utc(today)) / 86400000);
    const shortDate = (ymd) => (Number.isNaN(utc(ymd)) ? '' : new Date(utc(ymd)).toLocaleDateString(lang(), { day: 'numeric', month: 'short', timeZone: 'UTC' }));
    const monthName = (ymd) => (Number.isNaN(utc(ymd)) ? '' : new Date(utc(ymd)).toLocaleDateString(lang(), { month: 'long', timeZone: 'UTC' }));
    const cap1 = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

    // ---------- lo que se lee ----------
    async function loadFin() {
        const today = ymdLocal();
        try {
            const s = await H.api('GET', `/fin/summary?month=${today.slice(0, 7)}`);
            HM.fin = { ok: true, month: today.slice(0, 7), income: s.incomeCents, expense: s.expenseCents, balance: s.balanceCents, budgetTotal: s.budgetTotalCents, budgetLeft: s.budgetLeftCents, cur: s.currency || 'MXN', plan: s.plan || null, cats: (s.categories || []).filter((c) => c.spentCents > 0).map((c) => ({ c: c.category, v: c.spentCents })).sort((a, b) => b.v - a.v), moves: (s.movementCount !== undefined ? s.movementCount : s.incomeCents + s.expenseCents), monthCount: Number(s.monthCount) || 0 }; // monthCount y pay: los cuadros de la hoja («N este mes», «1 deuda · 2 metas»)
            try { if (window.MiRes) HM.fin.res = await H.api('GET', `/fin/outlook?today=${today}`); } catch { /* sin el «Resumen»: queda la tarjeta de siempre */ }
            try { if (s.plan && s.plan.ready) HM.fin.open = (await H.api('GET', `/fin/proj/open?today=${today}`)).open || []; } catch { /* sin esto, el registro rápido anota como siempre */ }
            const pc = (s.position && s.position.counts) || {}; HM.fin.pay = { debt: (Number(pc.debt) || 0) + (Number(pc.loan_in) || 0), owed: Number(pc.loan_out) || 0, invest: Number(pc.invest) || 0, goals: Number(s.openGoals) || 0 };
        } catch (e) {
            if (H.fail(e, true)) return false;
            HM.fin = e && e.code === 'FIN_CONSENT' ? { consent: false } : (HM.fin && HM.fin.ok ? HM.fin : { err: true });
            if (!(HM.fin && HM.fin.ok)) { HM.items = []; HM.dues = []; HM.valid = null; } // un tropiezo al leer (sin red, servidor ocupado) no borra los pendientes que ya se veían
            return true;
        }
        try {
            const it = await H.api('GET', '/fin/items');
            const limit = ymdLocal(new Date(Date.now() + 14 * 86400000)); const far = ymdLocal(new Date(Date.now() + NEXT_DAYS * 86400000)); const today = ymdLocal();
            const all = (it.items || []).filter((x) => (x.kind === 'debt' || x.kind === 'loan_in') && !x.closed && x.due).sort((a, b) => String(a.due).localeCompare(String(b.due)));
            const late = all.filter((x) => x.due <= today); // lo vencido y lo de hoy va COMPLETO: es lo que cuentan el número del anillo y el aviso de abajo
            HM.items = [...late, ...all.filter((x) => x.due > today && x.due <= limit).slice(0, Math.max(0, 2 - late.length))];
            HM.dues = all.filter((x) => x.due >= today && x.due <= far && !HM.items.some((y) => y.id === x.id)).slice(0, 5); // «Lo próximo»: las demás que vencen en los próximos 30 días (sin repetir las de arriba)
        } catch (e) { if (H.fail(e, true)) return false; }
        return loadValid();
    }
    // Los últimos 3 días del mes: si el mes que viene ya tiene plan y no se ha validado, es un pendiente («¿Enero queda igual?»), igual que la tarjeta de Proyección (mi-proj.js validCard)
    async function loadValid() {
        const today = ymdLocal(); const [y, m, d] = today.split('-').map(Number);
        if (new Date(y, m, 0).getDate() - d + 1 > 3 || (S.me.finance && S.me.finance.paused)) { HM.valid = null; return true; }
        try {
            const p = await H.api('GET', `/fin/proj?today=${today}`); const n = p && p.next;
            const next = n && !n.validatedAt && (p.items || []).length ? { month: n.month, daysLeft: n.daysLeft, inCents: n.inCents, outCents: n.outCents } : null;
            if (JSON.stringify(next) !== JSON.stringify(HM.valid)) HM.nextChanged = true;
            HM.valid = next;
        } catch (e) { if (H.fail(e, true)) return false; }
        return true;
    }
    async function loadInv() {
        try {
            const s = await H.api('GET', '/inv/summary');
            const c = s.counts || {}; const soon = (s.soon || [])[0] || null;
            // toAsk = lo que de veras falta PEDIR (lo que ya pidió espera al negocio): lo que cuentan «N facturas por pedir», el número del anillo y la hoja. Así «Ya la pedí» baja el número
            const toAsk = s.toAsk !== undefined ? s.toAsk : (c.to_request || 0) + (c.overdue || 0);
            HM.inv = { ok: true, today: s.today || ymdLocal(), open: (c.to_request || 0) + (c.requested || 0) + (c.overdue || 0), toAsk, toAskLate: s.toAskLate !== undefined ? s.toAskLate : c.overdue || 0, toAskNext: s.toAskNext !== undefined ? s.toAskNext : (soon && soon.deadlineOn) || '', overdue: c.overdue || 0, next: soon && soon.deadlineOn ? soon.deadlineOn : '', nextDays: soon && soon.daysLeft !== null && soon.daysLeft !== undefined ? soon.daysLeft : null, counts: { done: c.invoiced || 0, asked: c.requested || 0, toask: c.to_request || 0, late: c.overdue || 0 }, pending: s.pendingCents || 0, billed: s.invoicedCents || 0 };
        } catch (e) { if (H.fail(e, true)) return false; HM.inv = HM.inv && HM.inv.ok ? HM.inv : { err: true }; }
        return true;
    }
    // los gastos que faltan por pedir, uno por uno: la hoja de Facturas los enseña para resolverlos ahí mismo
    async function loadInvList() {
        try {
            const out = await Promise.all(['overdue', 'open'].map((f) => H.api('GET', `/inv/expenses?filter=${f}&sort=due&limit=50`)));
            HM.invList = { rows: out.flatMap((o) => o.expenses || []).filter((e) => e.status === 'to_request') };
        } catch (e) { if (H.fail(e, true)) return; HM.invList = { rows: [], err: true }; }
        if (S.modal && S.modal.type === 'home-svc' && S.modal.svc === 'invoices' && S.modal.todo) H.render();
    }
    // «Hoy · Mañana · Lo próximo» (Daniel, 2026-12-22). Los eventos de TU Calendario y las notas con fecha de hoy a 30 días: solo si el servicio está abierto para esta persona (si no, ni se pide). Si falla se queda lo que se tenía.
    const calOn = () => !!(S.me && S.me.calendar && S.me.calendar.visible);
    async function loadCal() {
        if (!calOn()) { if (HM.cal !== null) HM.nextChanged = true; HM.cal = null; return true; }
        const today = ymdLocal(); const to = ymdLocal(new Date(Date.now() + NEXT_DAYS * 86400000));
        try {
            const f = await H.api('GET', `/calendar/feed?from=${today}&to=${to}&today=${today}&tz=${new Date().getTimezoneOffset()}&layers=events,notes`);
            const rows = (f.items || []).filter((x) => x.day && ((x.layer === 'events') || (x.layer === 'notes' && !x.done && x.kind !== 'done' && x.kind !== 'stepdone'))).map((x) => ({ layer: x.layer, id: x.id, itemId: x.itemId || '', title: String(x.title || ''), parent: String(x.parent || ''), day: x.day, endDay: x.endDay || '', time: x.time || '', endTime: x.endTime || '', place: x.place || '', importance: P.LEVELS.includes(x.importance) ? x.importance : '' }));
            if (JSON.stringify(rows) !== JSON.stringify(HM.cal)) HM.nextChanged = true;
            HM.cal = rows;
        } catch (e) { if (H.fail(e, true)) return false; if (HM.cal === undefined) HM.cal = null; }
        return true;
    }
    // «Tu semana de un vistazo» para la tarjeta de Calendario (Daniel, 2026-12-22: «el gráfico general en cada uno»): es la MISMA lectura (solo lectura, sin ruta nueva) que ya usa la pantalla Calendario para su resumen
    // (GET /calendar/overview: hoy, mañana, próx. 7 días, día por día y lo por atender), con el mismo «hoy», la misma zona y las mismas capas que la persona dejó encendidas allá (clave cll.<celular>). Solo conteos: nunca un título ni un monto.
    const CAL_LAYERS = ['events', 'notes', 'finance', 'invoices', 'loans', 'advances'];
    async function loadWeek() {
        if (!calOn()) { HM.wk = null; return true; }
        const today = ymdLocal(); const pk = String((S.me.person && S.me.person.phone) || '').replace(/\D/g, '');
        let on = null; try { on = JSON.parse(H.store.get(`cll.${pk}`, '') || 'null'); } catch (e) { on = null; }
        const layers = CAL_LAYERS.filter((l) => !(on && on[l] === false)).join(',');
        try {
            const o = await H.api('GET', `/calendar/overview?today=${encodeURIComponent(today)}&tz=${new Date().getTimezoneOffset()}&layers=${encodeURIComponent(layers)}`);
            const c = o && o.counts;
            if (c && Array.isArray(o.days)) {
                const n = (v) => Math.max(0, Number(v) || 0);
                const wk = { ok: true, today: o.today || today, empty: !!o.empty, counts: { today: n(c.today), tomorrow: n(c.tomorrow), week: n(c.week), late: n(c.late) }, days: o.days.slice(0, 7).map((d) => ({ day: String(d.day || ''), n: n(d.n) })).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.day)) };
                if (JSON.stringify(wk) !== JSON.stringify(HM.wk)) HM.nextChanged = true;
                HM.wk = wk;
            } else HM.wk = HM.wk && HM.wk.ok ? HM.wk : { err: true };
        } catch (e) { if (H.fail(e, true)) return false; HM.wk = HM.wk && HM.wk.ok ? HM.wk : { err: true }; }
        return true;
    }
    // «Tu semana de trabajo» para la tarjeta del Checador (Daniel, 2026-12-23: «potencialicemos el gráfico general, tenemos mucho de donde tener gráficos ejecutivos»): la MISMA lectura de «Análisis»
    // (GET /chkp/days) de esta semana y la anterior; y, si dirige grupos, cómo va su equipo hoy (GET /chkt/groups y /today, hasta 3 grupos). Solo horas y conteos: nunca una ubicación.
    const ckPers = () => !!(S.me && S.me.chkp && S.me.chkp.visible);
    // tiene algo que enseñar del Checador: el personal, un empleo o un equipo
    const ckOn = () => { const c = H.chk && H.chk(); return !!(c && c.week && (ckPers() || c.visible())); };
    const ckOwner = () => !!(S.me && S.me.chkt && S.me.chkt.on && S.me.chkt.owner && S.me.chkt.owned);
    const dayPlus = (date, n) => ymdLocal(new Date(date.getFullYear(), date.getMonth(), date.getDate() + n));
    async function loadCk() {
        const tz = -new Date().getTimezoneOffset();
        if (ckOn()) { // la semana de TODOS sus registros activos, con las mismas cifras que «Análisis» (chk-home.js)
            try {
                const o = await H.chk().week();
                if (o && o.ok) { if (JSON.stringify(o) !== JSON.stringify(HM.ck)) HM.nextChanged = true; HM.ck = o; }
                else HM.ck = HM.ck && HM.ck.ok ? HM.ck : { err: true };
            } catch (e) { if (e && e.code === 'UNAUTHENTICATED') return false; HM.ck = HM.ck && HM.ck.ok ? HM.ck : { err: true }; }
        } else HM.ck = null;
        if (ckOwner()) {
            try {
                const g = await H.api('GET', '/chkt/groups');
                const t = { in: 0, break: 0, out: 0, none: 0, forgot: 0, early: 0, groups: 0 };
                for (const x of ((g && g.owned) || []).slice(0, 3)) {
                    const b = await H.api('GET', `/chkt/groups/${encodeURIComponent(x.id)}/today?tz=${tz}`);
                    ['in', 'break', 'out', 'none', 'forgot'].forEach((k) => { t[k] += Number(b && b.summary && b.summary[k]) || 0; });
                    t.early += ((b && b.early) || []).length; t.groups += 1;
                }
                if (JSON.stringify(t) !== JSON.stringify(HM.ckt)) HM.nextChanged = true;
                HM.ckt = t;
            } catch (e) { if (H.fail(e, true)) return false; }
        } else HM.ckt = null;
        return true;
    }
    // Las fechas festivas y las propias: las pide mi-dates.js (una sola vez cada 10 minutos); si falla, no pasa nada
    async function loadDates() {
        const D = H.dates && H.dates();
        if (!D || !D.homeLoad) return true;
        try { if (await D.homeLoad(false)) HM.nextChanged = true; } catch (e) { /* sin fechas: el resto de «Lo próximo» sigue */ }
        return true;
    }
    // Se pide al entrar a Inicio (y al volver a abrir la app); si ya se leyó hace segundos, no se vuelve a pedir
    async function load(force) {
        syncOrder();
        if (!S.token || !S.me || S.me.mustChange || HM.busy) return;
        if (!force && Date.now() - HM.at < 10000) return;
        HM.busy = true;
        try {
            const jobs = [];
            let other = 0; let alDid = false; HM.nextChanged = false;
            if (ORDER.some((s) => listed(s)) || (S.me.links && S.me.links.length)) jobs.push(loadCal(), loadDates(), prio.load(false).then((r) => { if (r.changed) HM.nextChanged = true; return r.ok; })); // «Hoy · Mañana · Lo próximo»: en paralelo con lo de Finanzas y Facturas (no frena a Inicio); quien aún no tiene servicios ni aliados ve los primeros pasos, no esta tarjeta
            if (calOn()) jobs.push(loadWeek()); else HM.wk = null; // la tarjeta de Calendario (su semana de un vistazo)
            if (ckOn() || ckOwner()) jobs.push(loadCk()); else { HM.ck = null; HM.ckt = null; } // el gráfico del Checador
            if (listed('finance')) { jobs.push(loadFin()); other += 1; } else { HM.fin = null; HM.items = []; HM.dues = []; HM.valid = null; }
            if (listed('invoices')) { jobs.push(loadInv()); other += 1; } else HM.inv = null;
            // los aliados (para la tarjeta «Mis aliados»): mi-allies.js los pide como mucho cada 2 minutos; si no hay nada nuevo, no se repinta
            const alm = H.allies && H.allies();
            if (alm && alm.newsLoad && S.me && S.me.links && S.me.links.length) jobs.push(alm.newsLoad().then((did) => { alDid = !!did; return true; }, () => true));
            if (!jobs.length) { HM.at = Date.now(); return; } // nada que leer: no hay por qué repintar
            const done = await Promise.all(jobs);
            if (done.includes(false)) return; // la sesión terminó: ya se avisó
            HM.at = Date.now();
            if (!HM.nextDone) { HM.nextDone = true; HM.nextChanged = true; } // la primera vez: se cambia el «cargando» por lo que haya
            if (!other && !alDid && !HM.nextChanged) return; // lo único que se pidió no trajo nada nuevo
        } finally { HM.busy = false; if (HM.again) { HM.again = false; HM.at = 0; setTimeout(() => { load(true).catch(() => { /* se queda con lo que tenía */ }); }, 0); } }
        if (S.tab === 'home' && !S.view && (!S.modal || S.modal.type === 'home-svc')) { if (SH && SH.typing()) SH.patch(); else H.render(); }
    }
    // Misma altura en todas las vistas (Daniel, 2026-12-16): la vista más alta manda y las demás se estiran a ella; así lo de abajo no salta al deslizar, ni al tocar el ojito, ni cuando llegan los datos.
    // Justo después de pintar se arman, fuera de pantalla, todas las vistas (el anillo con y sin líneas y una por servicio) y se mide la mayor. Todo pasa antes de que se vea.
    // La barra chica de «Tu Umbral» (Daniel, 2026-12-21: «el anillo fijo al bajar»): cuando el anillo ya salió de la pantalla por arriba aparece, pegada bajo el encabezado, una cinta con los colores de tus servicios y «N de {total}»; tocarla sube al resumen.
    let pinIo = null;
    function pin() {
        if (pinIo) { pinIo.disconnect(); pinIo = null; }
        const hero = document.querySelector('.hm-home .hm-hero'); const main = document.querySelector('.hm-home'); const bar = main && main.querySelector('.hm-mb');
        if (!hero || !bar) { HM.pinned = false; return; }
        const head = document.querySelector('.mi-top'); const off = head ? Math.round(head.getBoundingClientRect().height) : 56;
        main.style.setProperty('--hm-top', `${off}px`);
        const set = (on) => { HM.pinned = on; main.classList.toggle('hm-pinned', on); bar.inert = !on; if (on) bar.removeAttribute('aria-hidden'); else bar.setAttribute('aria-hidden', 'true'); };
        set(HM.pinned);
        if (!('IntersectionObserver' in window)) return;
        pinIo = new IntersectionObserver((es) => { const e = es[es.length - 1]; if (e) set(!e.isIntersecting && e.boundingClientRect.bottom < off + 8); }, { rootMargin: `-${off}px 0px 0px 0px`, threshold: 0 });
        pinIo.observe(hero);
    }
    // la tira de íconos de la tarjeta: el servicio en el que estás queda al centro
    function centerStrip() {
        const strip = document.querySelector('.hm-hero .hm-strip'); const on = strip && strip.querySelector('.hm-cn.on'); if (!on) return;
        strip.scrollLeft = Math.max(0, on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2);
    }
    // las señales de la tira: flecha y degradado donde hay más íconos escondidos, y la barrita con la posición
    function syncStrip(w) {
        const s = w && w.querySelector('.hm-strip'); if (!s) return;
        const max = s.scrollWidth - s.clientWidth; const x = s.scrollLeft;
        w.classList.toggle('can-l', x > 3); w.classList.toggle('can-r', x < max - 3); w.classList.toggle('has-sc', max > 6);
        const bar = w.querySelector('.hm-sbar i');
        if (bar && max > 6) { const f = Math.min(1, s.clientWidth / s.scrollWidth); bar.style.width = `${(f * 100).toFixed(1)}%`; bar.style.left = `${((x / max) * (1 - f) * 100).toFixed(1)}%`; }
    }
    const syncStrips = () => document.querySelectorAll('.hm-stripw').forEach(syncStrip);
    document.addEventListener('scroll', (event) => { const t = event.target; if (t && t.classList && t.classList.contains('hm-strip')) syncStrip(t.parentNode); }, { capture: true, passive: true });
    const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    // la primera vez en este teléfono, la tira se mueve sola un poquito y regresa para mostrar que se desliza (una sola vez; sin movimiento si la persona pidió menos animaciones)
    function nudgeStrip() {
        const strip = document.querySelector('.hm-hero .hm-strip'); if (!strip || strip.scrollWidth <= strip.clientWidth + 8 || reducedMotion()) return;
        if (H.store.get('homeStripHint', '0') === '1') return;
        H.store.set('homeStripHint', '1');
        const base = strip.scrollLeft; const room = strip.scrollWidth - strip.clientWidth; const dx = room - base > 40 ? 44 : -44;
        window.setTimeout(() => { strip.scrollTo({ left: base + dx, behavior: 'smooth' }); window.setTimeout(() => strip.scrollTo({ left: base, behavior: 'smooth' }), 650); }, 700);
    }
    function after() {
        syncOrder();
        armOffer();
        if (HM.keep) { if (Date.now() > HM.keep.until) HM.keep = null; else if (!document.activeElement || document.activeElement === document.body) { const e = HM.keep.find(); if (e) e.focus({ preventScroll: true }); } }
        pin(); centerStrip(); syncStrips(); nudgeStrip();
        const hero = document.querySelector('.hm-hero[data-pager]'); if (!hero || !HM.probe) return;
        const probe = document.createElement('div');
        probe.setAttribute('aria-hidden', 'true'); probe.setAttribute('inert', '');
        probe.style.cssText = `position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;width:${hero.getBoundingClientRect().width}px`;
        probe.innerHTML = HM.probe();
        hero.parentNode.appendChild(probe);
        let max = 0; probe.querySelectorAll('.hm-hero').forEach((el) => { max = Math.max(max, el.getBoundingClientRect().height); });
        probe.remove();
        hero.style.minHeight = max ? `${Math.ceil(max)}px` : '';
    }
    // El Checador personal (Daniel, 2026-12-22) entra al anillo SOLO si el servidor lo tiene abierto (S.me.chkp.on): de 12 a 13 servicios, justo después de Capacitación; cerrado, ni se cuenta (sin parpadeo). Se llama al empezar cada pintada.
    function syncOrder() {
        const want = true; const at = ORDER.indexOf('checador'); // el Checador entra SIEMPRE al anillo (Daniel, 2026-12-22: «No veo el servicio de checador!!»): cerrado se ve «Próximamente», como Conecta y GPS; abierto el personal O el de equipo, es un servicio como los demás
        if (want && at < 0) ORDER.splice(ORDER.indexOf('training') + 1, 0, 'checador'); else if (!want && at >= 0) ORDER.splice(at, 1);
        N = ORDER.length; SPAN = 360 / N;
    }
    let rz = 0; window.addEventListener('resize', () => { window.cancelAnimationFrame(rz); rz = window.requestAnimationFrame(after); }); // al girar el aparato o cambiar el ancho, se vuelve a medir
    function reset() { HM.fin = undefined; HM.items = []; HM.dues = []; HM.cal = undefined; HM.wk = undefined; HM.ck = undefined; HM.ckF = undefined; HM.ckt = undefined; HM.nextDone = false; HM.nextChanged = false; HM.inv = undefined; HM.at = 0; HM.busy = false; HM.t0 = 0; HM.hide = null; HM.page = 0; HM.n = 0; HM.anim = ''; HM.dockSig = ''; HM.dockOff = ''; HM.badges = {}; HM.valid = null; HM.invList = undefined; HM.probe = null; HM.svcs = []; HM.pinned = false; HM.open = { today: false, tomorrow: false, next: false }; HM.day = ''; HM.sig = ''; HM.defs = null; HM.rowIndex = new Map(); HM.keep = null; HM.offer = undefined; HM.ofTouch = 0; if (HM.ofT) window.clearInterval(HM.ofT); HM.ofT = 0; stopTimers(); prio.st.marks = {}; prio.st.loaded = false; prio.st.at = 0; }

    // ---------- el anillo ----------
    const CX = 110; const R = 82; const SW = 32; let SPAN = 360 / N; const GAP = 6;
    const pt = (a) => [CX + R * Math.cos((a * Math.PI) / 180), CX + R * Math.sin((a * Math.PI) / 180)];
    const arc = (a0, a1) => { const p = pt(a0); const q = pt(a1); return `M${p[0].toFixed(2)} ${p[1].toFixed(2)} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${q[0].toFixed(2)} ${q[1].toFixed(2)}`; };
    // El anillo trae SOLO lo activo y lo que está en prueba (Daniel, 2026-12-28: «aquí solo me debería de aparecer los activos y en prueba»); lo demás sale en la tarjeta de abajo, de a uno (offerCard)
    const ringList = () => ORDER.filter((s) => has(s));
    function ringState(svc) {
        const u = me(svc);
        if (!u) return { s: 'av' };
        if (u.state === 'open_all' || u.state === 'contracted') return { s: 'on' };
        if (u.state === 'trial') { const total = Math.max(1, Number(u.trialDays) || 30); return { s: 'trial', f: Math.min(1, Math.max(0.08, (Number(u.daysLeft) || 0) / total)) }; }
        if (u.state === 'requested') return { s: 'req' };
        if (u.state === 'not_ready' || u.state === 'closed') return { s: 'soon' };
        return { s: 'av' };
    }
    // El anillo CON LÍNEAS (Daniel, 2026-12-16: ojito abierto): se dibuja un poco más chico en un lienzo de 340 × 250 para que quepan, a los lados, el nombre y el estado de cada servicio con su línea guía (la mitad de los tramos a la derecha y la otra mitad a la izquierda).
    // Con el ojito cerrado el anillo va limpio (lienzo de 220 × 220, como antes) y los montos se esconden.
    const LW = 340; const LH = 270; const LCX = 170; const LCY = 135; const LK = 70 / 82; const LSTEP = 50;
    function lineOf(u) { // el estado en una palabra (y, en prueba, los días que quedan debajo)
        if (!u) return { s: T('hm_lb_av'), k: 'av' };
        switch (u.state) {
            case 'open_all': case 'contracted': return { s: T('hm_lb_on'), k: 'ok' };
            case 'trial': return { s: T('hm_lb_trial'), k: 'tr', d: Number(u.daysLeft) === 1 ? T('hm_lb_day') : T('hm_lb_days', { n: Number(u.daysLeft) || 0 }) };
            case 'requested': case 'trial_ended': case 'contract_ended': case 'rejected': return { s: pillText(u), k: 'wn' };
            case 'not_ready': case 'closed': return { s: T('hm_lb_soon'), k: 'so' };
            default: return { s: T('hm_lb_av'), k: 'av' };
        }
    }
    // Dónde va cada letrero (Daniel, 2026-12-22: «los servicios se empalman»): con 13-14 servicios caen 7 letreros por lado y el reparto fijo de 50 en 50 se salía del lienzo (sobre las tarjetas de arriba y sobre la barra de abajo) y las líneas guía ya no llegaban a su letrero.
    // Se estima cuánto mide cada letrero (nombre en 1-2 líneas + estado + días) con el ancho real del anillo y la letra del aparato; si el reparto de siempre (50 en 50, centrado) cabe sin pisarse, se queda igual (pocos servicios = como antes);
    // si no, los letreros se apilan uno tras otro con un respiro y el lienzo crece lo necesario (alto = lh). Cada línea guía termina EN el centro de su letrero.
    function labelLayout(defs, list) {
        const M = list.length;
        const rem = parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16;
        const wpx = Math.min(26 * rem, Math.max(14 * rem, (document.documentElement.clientWidth || 375) - 3.7 * rem)); // el anillo con líneas mide lo que la tarjeta (tope 26rem)
        const k = wpx / LW; // píxeles por unidad del lienzo
        const room = 0.205 * wpx - 0.2 * rem; // ancho útil de un letrero (20.5 % del lienzo, sin su relleno)
        const cnv = document.createElement('canvas'); const cv = cnv.getContext ? cnv.getContext('2d') : null; const fam = window.getComputedStyle(document.body).fontFamily || 'sans-serif';
        const wOf = (txt, fs, wt) => { if (cv) { cv.font = `${wt} ${(fs * rem).toFixed(2)}px ${fam}`; return cv.measureText(txt).width; } return String(txt).length * 0.6 * fs * rem; }; // el ancho real del texto con la letra del aparato (si no hay lienzo, una estimación holgada)
        const nLines = (txt, fs, wt) => { // cuántas líneas ocupa un texto de `fs` rem en ese ancho: se parte por palabras (una palabra sola no se parte)
            const sp = wOf(' ', fs, wt); let n = 1; let cur = 0;
            for (const w of String(txt || '').split(/\s+/).filter(Boolean)) { const len = wOf(w, fs, wt); if (!cur) cur = len; else if (cur + sp + len <= room) cur += sp + len; else { n += 1; cur = len; } }
            return n;
        };
        const items = list.map((svc, i) => {
            const def = defs.find((x) => x.id === svc) || { title: svc }; const ln = lineOf(me(svc));
            const rows = 2 + (ln.d ? 1 : 0);
            const hPx = (nLines(def.title, 0.7, 800) * 1.16 * 0.7 + nLines(ln.s, 0.64, 700) * 1.16 * 0.64 + (ln.d ? nLines(ln.d, 0.64, 600) * 1.16 * 0.64 : 0) + (rows - 1) * 0.05 + 0.08) * rem;
            return { svc, right: i < M / 2, h: hPx / k };
        });
        const sides = [items.filter((x) => x.right), items.filter((x) => !x.right).reverse()]; // de arriba hacia abajo en cada lado
        const gap = 5 / k; let legacy = true;
        for (const arr of sides) arr.forEach((x, j) => {
            x.c = LCY + (j - (arr.length - 1) / 2) * LSTEP;
            if (x.c - x.h / 2 < 0 || x.c + x.h / 2 > LH || (j && x.c - arr[j - 1].c < (x.h + arr[j - 1].h) / 2 + 2 / k)) legacy = false;
        });
        let lh = LH;
        if (!legacy) {
            const stacks = sides.map((arr) => { let p = 0; const pos = arr.map((x, j) => { if (j) p += (arr[j - 1].h + x.h) / 2 + gap; return p; }); return { pos, T: arr.length ? pos[pos.length - 1] + (arr[0].h + arr[arr.length - 1].h) / 2 : 0 }; });
            lh = Math.max(LH, Math.ceil(Math.max(...stacks.map((s) => s.T)) + 16 / k));
            sides.forEach((arr, s) => arr.forEach((x, j) => { x.c = (lh - stacks[s].T) / 2 + arr[0].h / 2 + stacks[s].pos[j]; }));
        }
        const y = {}; items.forEach((x) => { y[x.svc] = x.c; });
        return { lh, y };
    }
    function ring(defs, first, el, lines) {
        const list = first ? ORDER : ringList(); const M = list.length; const span = 360 / Math.max(1, M);
        const lay = lines ? labelLayout(defs, list) : null; const lh = lay ? lay.lh : LH; const lcy = lh / 2; // el alto del lienzo con líneas crece si hacen falta más letreros (labelLayout)
        let defsSvg = ''; let arcs = ''; let btns = ''; let lead = ''; let lbls = ''; let bdgs = '';
        if (!M) arcs = `<circle class="hm-arc hm-so" cx="${CX}" cy="${CX}" r="${R}" stroke-width="${SW}" fill="none"/>`;
        list.forEach((svc, i) => {
            const st = first ? (svc === 'connect' || svc === 'gps' || svc === 'mercadito' || svc === 'library' || svc === 'analysis' ? { s: 'soon' } : { s: 'av' }) : ringState(svc);
            const a0 = -90 + i * span + GAP / 2; const a1 = a0 + span - GAP; const mid = pt((a0 + a1) / 2); const c = COLOR[svc];
            const d = arc(a0, a1); const del = (i * 0.09).toFixed(2);
            const def = defs.find((x) => x.id === svc) || { title: svc, logo: '' };
            let inner = '';
            if (st.s === 'req') defsSvg += `<pattern id="hm-h${i}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)" style="--c:${c}"><rect class="hm-h-bg" width="7" height="7"/><rect class="hm-h-ln" width="3.2" height="7"/></pattern>`;
            const base = st.s === 'on' ? 'hm-on' : st.s === 'trial' ? 'hm-tr' : st.s === 'req' ? '' : st.s === 'av' ? 'hm-av' : 'hm-so';
            inner += `<path class="hm-arc ${base}" style="--c:${c}${st.s === 'req' ? `;stroke:url(#hm-h${i})` : ''}" d="${d}" pathLength="100" stroke-width="${SW}" fill="none"/>`;
            if (st.s === 'trial') inner += `<path class="hm-arc hm-on hm-draw" style="--c:${c};--d:${del}s" d="${d}" pathLength="100" stroke-width="${SW}" fill="none" stroke-dasharray="${(st.f * 100).toFixed(1)} 100"/>`;
            // el ícono va blanco sobre lo lleno, gris en «próximamente» y, sobre un tramo tenue, del color del servicio (aclarado en oscuro para que se lea)
            const solid = st.s === 'on' || (st.s === 'trial' && st.f >= 0.55);
            const inkAttr = solid ? 'style="color:#ffffff"' : st.s === 'soon' ? 'style="color:var(--mi-muted)"' : `class="hm-i-t" style="--c:${c}"`;
            const icon = rawIcon(def.logo).replace('<svg ', `<svg x="${(mid[0] - 10).toFixed(1)}" y="${(mid[1] - 10).toFixed(1)}" width="20" height="20" ${inkAttr} `);
            if (st.s === 'req') inner += `<circle cx="${mid[0].toFixed(1)}" cy="${mid[1].toFixed(1)}" r="12.5" class="hm-chip"/>${ICON.clock.replace('<svg ', `<svg x="${(mid[0] - 9.5).toFixed(1)}" y="${(mid[1] - 9.5).toFixed(1)}" width="19" height="19" class="hm-i-t" style="--c:${c}" `)}`;
            else inner += `<g class="hm-ico" style="--d:${del}s">${icon}</g>`;
            arcs += inner;
            const nb = first ? 0 : (HM.badges && HM.badges[svc]) || 0; // cuántas cosas tiene pendientes este color
            const nbText = nb ? T('hm_bdg', { n: nb }) : '';
            if (nb) { // el número va al final de su tramo, hacia la orilla (la línea guía sale del centro, no se pisan); tocarlo es tocar el color
                const ab = ((a1 - (a1 - a0) * 0.16) * Math.PI) / 180; const px = CX + (R + 15) * Math.cos(ab); const py = CX + (R + 15) * Math.sin(ab);
                const qx = lines ? LCX + (px - CX) * LK : px; const qy = lines ? lcy + (py - CX) * LK : py;
                bdgs += `<button type="button" class="hm-bdg" data-act="home-seg" data-svc="${svc}" tabindex="-1" aria-hidden="true" style="left:${((qx / (lines ? LW : 220)) * 100).toFixed(2)}%;top:${((qy / (lines ? lh : 220)) * 100).toFixed(2)}%">${nb > 9 ? '9+' : nb}</button>`;
            }
            if (lines) { // la línea guía (del tramo hacia afuera) y el letrero con el nombre y el estado; tocarlo abre lo mismo que tocar el tramo
                const rad = ((M === 1 ? 0 : -90 + i * span + span / 2) * Math.PI) / 180; const right = i < M / 2; const hx = right ? 266 : 74; const ro = (R + SW / 2) * LK;
                const sx = LCX + (ro + 3) * Math.cos(rad); const sy = lcy + (ro + 3) * Math.sin(rad); const ex = LCX + (ro + 13) * Math.cos(rad); const ey = lcy + (ro + 13) * Math.sin(rad);
                const ly = lay.y[svc]; const xk = right ? Math.max(ex, hx - 8) : Math.min(ex, hx + 8); // la línea sale del tramo, baja o sube en diagonal y llega al centro de SU letrero
                const path = `M${sx.toFixed(1)} ${sy.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)} L${xk.toFixed(1)} ${ly.toFixed(1)} L${hx} ${ly.toFixed(1)}`;
                lead += `<path class="hm-ld" style="--c:${c}" d="${path}"/><circle class="hm-ldd" style="--c:${c}" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="2.3"/>`;
                const lx = right ? hx + 4 : hx - 4; const ln = lineOf(me(svc));
                // la y de cada letrero (ly) la da labelLayout: repartidos alrededor del centro, no donde cae el borde del anillo, y sin pisarse aunque un nombre ocupe varias líneas
                lbls += `<button type="button" class="hm-lb ${right ? 'hm-lb-r' : 'hm-lb-l'}" data-act="home-seg" data-svc="${svc}" style="left:${((lx / LW) * 100).toFixed(2)}%;top:${((ly / lh) * 100).toFixed(2)}%"><b>${esc(def.title)}</b><span class="hm-lb-s hm-lb-${ln.k}">${esc(ln.s)}</span>${ln.d ? `<span class="hm-lb-d">${esc(ln.d)}</span>` : ''}${nb ? `<span class="mi-sr"> · ${esc(nbText)}</span>` : ''}</button>`;
            }
            const bx = lines ? LCX + (mid[0] - CX) * LK : mid[0]; const by = lines ? lcy + (mid[1] - CX) * LK : mid[1]; const bw = lines ? LW : 220; const bh = lines ? lh : 220;
            btns += `<button type="button" class="hm-seg" data-act="home-seg" data-svc="${svc}" style="left:${((bx / bw) * 100).toFixed(2)}%;top:${((by / bh) * 100).toFixed(2)}%"${lines ? ' tabindex="-1" aria-hidden="true"' : ''} aria-label="${esc(def.title)} · ${esc(pillText(me(svc)))}${nb ? ` · ${esc(nbText)}` : ''}"></button>`;
        });
        const body = lines ? `<g transform="translate(${LCX} ${lcy}) scale(${LK.toFixed(4)}) translate(${-CX} ${-CX})">${arcs}</g>${lead}` : arcs;
        return `<div class="hm-wheel${lines ? ' hm-lines' : ''}"${lines && lh !== LH ? ` style="aspect-ratio:${LW} / ${lh}"` : ''}><svg viewBox="0 0 ${lines ? `${LW} ${lh}` : '220 220'}" role="img" aria-label="${esc(T('hm_ring', { t: M }))}"><defs>${defsSvg}</defs>${body}</svg>${btns}${lbls}${bdgs}`;
    }
    const payOn = typeof window.MiPay === 'function'; // los textos del pago (py_*) existen solo si mi-pay.js está cargado
    function pillText(u) {
        if (!u) return '';
        switch (u.state) {
            case 'open_all': return T('hm_p_open');
            case 'trial': return T(u.daysLeft === 1 ? 'hm_p_trial1' : 'hm_p_trial', { n: u.daysLeft });
            case 'contracted': return T('hm_p_on');
            case 'requested': return payOn && u.proof === 'pending' ? T('py_p_sent') : T('hm_p_req'); // con el pago: «Comprobante enviado»
            case 'trial_ended': return T('hm_p_ended');
            case 'contract_ended': return T('hm_p_cend');
            case 'rejected': return payOn && u.proof === 'rejected' ? T('py_p_rejected') : T('hm_p_rej'); // y «Pago no confirmado» si el equipo no lo pudo ver
            case 'not_ready': return T('hm_p_soon');
            case 'closed': return T('hm_p_closed');
            default: return T('hm_p_try', { n: u.trialDays });
        }
    }
    const pillCls = (u) => (!u ? 'av' : ['open_all', 'contracted', 'trial'].includes(u.state) ? 'ok' : u.state === 'requested' ? 'wt' : ['trial_ended', 'contract_ended', 'rejected'].includes(u.state) ? 'wn' : u.state === 'not_ready' || u.state === 'closed' ? 'so' : 'av');
    const pill = (u) => `<span class="hm-pill hm-p-${pillCls(u)}">${esc(pillText(u))}</span>`;

    // ---------- tarjetas de cada servicio ----------
    const smallLogo = (d) => d.logo;
    function finBody() {
        const f = HM.fin;
        let body;
        if (f === undefined) body = `<span class="hm-sub">${esc(T('hm_f_loading'))}</span>`;
        else if (f && f.consent === false) body = `<span class="hm-sub">${esc(T('hm_f_consent'))}</span>`;
        else if (f && f.err) body = `<span class="hm-sub">${esc(T('hm_f_err'))}</span>`;
        else if (f && f.ok) {
            const tot = f.income + f.expense;
            const budget = f.budgetTotal > 0 ? `<span class="hm-sub">${(f.budgetLeft >= 0 ? esc(T('hm_f_budget', { amt: '\u0001' })) : esc(T('hm_f_over', { amt: '\u0001' }))).replace('\u0001', amt(Math.abs(f.budgetLeft), f.cur))}</span>` : '';
            body = `<span class="hm-lbl">${esc(T('hm_f_month', { month: monthName(`${f.month}-01`) }))}</span><span class="hm-big">${amt(f.balance, f.cur)}</span>`
                + (tot > 0 ? `<span class="hm-bar" aria-hidden="true"><i style="width:${((f.income / tot) * 100).toFixed(1)}%;background:var(--mi-ok)"></i><i style="width:${((f.expense / tot) * 100).toFixed(1)}%;background:var(--mi-warn)"></i></span><span class="hm-mini"><span>${esc(T('hm_f_in'))}<b style="color:var(--mi-ok)">+${amt(f.income, f.cur)}</b></span><span>${esc(T('hm_f_out'))}<b>−${amt(f.expense, f.cur)}</b></span></span>${budget}` : `<span class="hm-sub">${esc(T('hm_f_empty'))}</span>`);
        } else body = '';
        return body;
    }
    function metricOf(svc) {
        const sp = S.me && S.me.spaces; const u = me(svc);
        if (svc === 'invoices') {
            const i = HM.inv;
            if (i === undefined) return { sub: T('hm_i_loading') };
            if (i && i.err) return { sub: T('hm_i_err') };
            if (i && i.ok && i.toAsk > 0) return { big: String(i.toAsk), unit: T(i.toAsk === 1 ? 'hm_i_unit1' : 'hm_i_unit'), sub: i.toAskLate > 0 ? T(i.toAskLate === 1 ? 'hm_t_inv_late1' : 'hm_t_inv_late', { n: i.toAskLate }) : (i.toAskNext ? T('hm_t_inv_next', { date: shortDate(i.toAskNext) }) : '') };
            return { big: T('hm_i_ok'), sub: T('hm_i_ok_s'), small: true };
        }
        if (svc === 'spaces') {
            if (sp && sp.needsConsent) return { sub: T('hm_s_consent') };
            const n = Number(sp && sp.count) || 0; const nt = Number(sp && sp.notices) || 0;
            if (!n) return { big: T('hm_s_none'), small: true, sub: '' };
            return { big: String(n), unit: T(n === 1 ? 'hm_s_unit1' : 'hm_s_unit'), sub: nt ? T(nt === 1 ? 'hm_s_notices1' : 'hm_s_notices', { n: nt }) : T('hm_s_quiet') };
        }
        if (svc === 'notes') { // cuántas notas y categorías tiene (lo que /me ya trae; el contenido de las notas nunca sale aquí)
            const nt = S.me && S.me.notes; if (!nt) return { sub: '' };
            const n = Number(nt.notes) || 0; const c = Number(nt.cats) || 0;
            if (!n) return { big: T('hm_n_none'), small: true, sub: '' };
            return { big: String(n), unit: T(n === 1 ? 'hm_n_unit1' : 'hm_n_unit'), sub: c ? T(c === 1 ? 'hm_n_cats1' : 'hm_n_cats', { n: c }) : '' };
        }
        if (svc === 'calendar') { // cuántos eventos propios tiene (lo que /me ya trae; el título de un evento nunca sale aquí)
            const cl = S.me && S.me.calendar; if (!cl) return { sub: '' };
            const n = Number(cl.events) || 0;
            if (!n) return { big: T('hm_c_none'), small: true, sub: T('hm_c_sub') };
            return { big: String(n), unit: T(n === 1 ? 'hm_c_unit1' : 'hm_c_unit'), sub: T('hm_c_sub') };
        }
        if (svc === 'training') { // cuántas capacitaciones le faltan por terminar (lo que /me ya trae; nunca el nombre de un plan)
            const tr = S.me && S.me.training; if (!tr) return { sub: '' };
            const inv = Number(tr.invites) || 0; const act = Number(tr.active) || 0;
            if (inv) return { big: String(inv), unit: T(inv === 1 ? 'hm_tr_inv1' : 'hm_tr_inv'), sub: T('hm_tr_sub') };
            if (!act) return { big: T('hm_tr_none'), small: true, sub: T('hm_tr_sub') };
            return { big: String(act), unit: T(act === 1 ? 'hm_tr_unit1' : 'hm_tr_unit'), sub: T('hm_tr_sub') };
        }
        if (svc === 'tips') { // cuántos consejos guardó (lo que /me ya trae; nunca cuáles)
            const tp = S.me && S.me.tips; const n = Number(tp && tp.saved) || 0;
            if (!n) return { big: T('hm_tp_none'), small: true, sub: T('hm_tp_sub') };
            return { big: String(n), unit: T(n === 1 ? 'hm_tp_unit1' : 'hm_tp_unit'), sub: T('hm_tp_sub') };
        }
        if (svc === 'frases') { // cuántas frases guardó (lo que /me ya trae; nunca cuáles)
            const fr = S.me && S.me.frases; const n = Number(fr && fr.saved) || 0;
            if (!n) return { big: T('hm_fr_none'), small: true, sub: T('hm_fr_sub') };
            return { big: String(n), unit: T(n === 1 ? 'hm_fr_unit1' : 'hm_fr_unit'), sub: T('hm_fr_sub') };
        }
        if (svc === 'checador') { // cuántas checadas y lugares tiene guardados (lo que /me ya trae; nunca una hora ni una ubicación)
            const ck = S.me && S.me.chkp; const n = Number(ck && ck.punches) || 0;
            if (!n) return { big: T('hm_ck_none'), small: true, sub: T('hm_ck_sub') };
            return { big: String(n), unit: T(n === 1 ? 'hm_ck_unit1' : 'hm_ck_unit'), sub: T('hm_ck_sub') };
        }
        if (svc === 'mercadito') { // cuántas publicaciones tiene (lo que /me ya trae; nunca cuáles)
            const n = Number(S.me && S.me.mkt && S.me.mkt.items) || 0;
            if (!n) return u && u.state === 'trial' ? { sub: '' } : { big: T('hm_mk_none'), small: true, sub: '' };
            return { big: String(n), unit: T(n === 1 ? 'hm_mk_unit1' : 'hm_mk_unit'), sub: '' };
        }
        if (svc === 'library') { // cuántas cosas le comparten (solo el número, nunca un título ni un nombre)
            const n = Number(S.me && S.me.lib && S.me.lib.received) || 0;
            return n ? { big: String(n), unit: T(n === 1 ? 'hm_lb_unit1' : 'hm_lb_unit'), sub: '' } : { big: T('hm_lb_none'), small: true, sub: '' };
        }
        if (svc === 'analysis') { // cuántos reportes tiene
            const n = Number(S.me && S.me.anl && S.me.anl.reports) || 0;
            return n ? { big: String(n), unit: T(n === 1 ? 'hm_an_unit1' : 'hm_an_unit'), sub: '' } : { big: T('hm_an_none'), small: true, sub: '' };
        }
        if (svc === 'loans') return { sub: u && u.state === 'requested' ? T('hm_req_sub') : T('hm_l_sub') };
        if (svc === 'invest') return { sub: T('hm_o_sub') };
        return { sub: '' };
    }
    // «Mis aliados»: la tarjeta que arma mi-allies.js; sin sus datos todavía (o si no cargaron), la fila «Mis negocios» de siempre
    function alliesCard(ctx) {
        const alm = H.allies && H.allies(); const html = alm && alm.homeCard ? alm.homeCard(ctx.links.map((l) => l.id), ctx.allLinks.length) : '';
        return html || bizRow(ctx.links);
    }
    function bizRow(links) {
        const next = {}; if (Array.isArray(S.next)) for (const a of S.next) if (!next[a.linkId]) next[a.linkId] = a;
        const chip = (l) => `<button type="button" class="hm-biz" data-act="open" data-id="${l.id}">${H.svcLogo(l)}<span><b>${esc(l.name)}</b><small>${next[l.id] ? esc(T('hm_biz_next', { date: shortDate(next[l.id].date) })) : esc(T('hm_biz_none'))}</small></span></button>`;
        return `<section class="hm-sec" aria-labelledby="hm-biz-t"><div class="hm-sl"><span id="hm-biz-t">${esc(T('hm_biz'))}</span></div><div class="hm-bizrow">${links.map(chip).join('')}<button type="button" class="hm-biz hm-add" data-act="home-q-biz"><span class="hm-plus">${ICON.plus}</span><span><b>${esc(T('hm_biz_add'))}</b></span></button></div></section>`;
    }

    // ---------- Las vistas de números: una por cada servicio que ya tienes (Daniel, 2026-12-16) ----------
    // La tarjeta de arriba tiene el anillo (vista 0) y, a la derecha, UNA vista por servicio contratado o en prueba (vistas 1…n). Arriba dice el nombre del servicio.
    // Lo que se pidió y aún no se confirma (por ejemplo Facturas) no tiene vista: no tiene números todavía; se ve en las líneas del anillo y en la pestaña Servicios.
    const BACK = SVG('<path d="M15 6l-6 6 6 6"/>');
    // La TIRA DE ÍCONOS (Daniel, 2026-12-21, en lugar de los puntitos): «Resumen» y un ícono por cada servicio que tienes; se toca uno para saltar directo a él, sin ir de uno en uno. El de la vista actual va resaltado.
    function pagerBar(page, defs, kSvcs) {
        const longWord = (name) => String(name).split(/\s+/).some((w) => w.length >= 11); // una palabra larga (Capacitación, Inversiones) va en letra un poco más chica para que no se corte
        const chip = (i, id, name, ico, color) => `<button type="button" id="mi-hm-dot-${i}" class="hm-cn${page === i ? ' on' : ''}" style="--svc:${color}${id === 'ring' ? ';--ico:var(--mi-ink)' : ''}" data-act="home-page" data-page="${i}"${page === i ? ' aria-current="true"' : ''}><span class="hm-cn-i" aria-hidden="true">${ico}</span><span class="hm-cn-t${longWord(name) ? ' lg' : ''}">${esc(name)}</span></button>`;
        const items = [chip(0, 'ring', T('hm_k_summary'), ICON.ring, 'var(--mi-primary)')].concat(kSvcs.map((id, k) => { const d = defs.find((x) => x.id === id) || { title: id, logo: '' }; return chip(k + 1, id, d.title, rawIcon(d.logo), COLOR[id]); }));
        // La tira se desliza de lado: donde hay más íconos escondidos se ven un degradado y una flecha (que también se toca), y debajo una barrita dice en qué parte vas (Daniel, 2026-12-21)
        return `<div class="hm-stripw"><div class="hm-strip" role="group" aria-label="${esc(T('hm_k_pager'))}">${items.join('')}</div><button type="button" class="hm-sa l" data-act="home-strip" data-dir="-1" aria-label="${esc(T('hm_strip_prev'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><button type="button" class="hm-sa r" data-act="home-strip" data-dir="1" aria-label="${esc(T('hm_strip_next'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button><div class="hm-sbar" aria-hidden="true"><i></i></div></div>`;
    }
    function trialLine(u) { // los días que quedan de la prueba, con una barrita
        if (!u || u.state !== 'trial') return '';
        const total = Math.max(1, Number(u.trialDays) || 30); const left = Math.max(0, Number(u.daysLeft) || 0);
        return `<span class="hm-kt"><span class="hm-ktb" aria-hidden="true"><i style="width:${Math.min(100, Math.max(6, (left / total) * 100)).toFixed(0)}%"></i></span><small>${esc(T(left === 1 ? 'hm_k_trial1' : 'hm_k_trial', { n: left, t: total }))}</small></span>`;
    }
    // ---------- Un gráfico pequeño en cada servicio (Daniel, 2026-12-16) ----------
    // Todo sale de lo que la app ya sabe (nada se inventa). Con el ojito cerrado se esconden los montos; las formas y los porcentajes se quedan.
    const CAT_COL = ['var(--mi-blue)', 'var(--mi-ok)', 'var(--mi-warn)', 'var(--mi-muted)'];
    const catLabel = (k) => (H.fin && H.fin.catName ? H.fin.catName(k) : k);
    function donut(segs, sum, centerHtml, label, cls) { // la dona: un tramo por categoría, empezando arriba
        let at = 0; const gap = segs.length > 1 ? 1.4 : 0;
        const arcs = segs.map((x) => { const len = (x.v / sum) * 100; const draw = Math.max(0.8, len - gap); const c = `<circle cx="21" cy="21" r="16" pathLength="100" fill="none" stroke="${x.col}" stroke-width="6" stroke-dasharray="${draw.toFixed(2)} ${(100 - draw).toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`; at += len; return c; }).join('');
        return `<span class="hm-dn${cls ? ` ${cls}` : ''}" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="16" fill="none" stroke="var(--mi-soft)" stroke-width="6"/>${arcs}</svg><span class="hm-dn-c">${centerHtml}</span></span>`;
    }
    const WARN = SVG('<path d="M12 4L2.8 20h18.4z"/><path d="M12 10v4M12 17.3v.1"/>'); // lo vencido lleva icono Y palabra, no solo color
    // El gráfico de MUESTRA (Daniel, 2026-12-22: «debe haber el gráfico más importante, el general, en cada uno»): cuando todavía no hay datos se dibuja el MISMO anillo, pero gris y de rayitas, con lo que falta dicho en palabras
    function dotRing(centerHtml, label, cls) {
        return `<span class="hm-dn hm-dn-s${cls ? ` ${cls}` : ''}" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="16" pathLength="100" fill="none" stroke="var(--mi-muted)" stroke-opacity=".45" stroke-width="5" stroke-dasharray="1.6 1.6"/></svg><span class="hm-dn-c">${centerHtml}</span></span>`;
    }
    // Finanzas sin nada que pintar todavía (leyendo, sin permiso o con error): el mismo anillo, de muestra, y la frase de siempre al lado
    function finGhost() {
        const txt = finBody();
        return `<span class="hm-kg"><span class="hm-kdn">${dotRing(`<small>${esc(T('hm_g_nodata'))}</small>`, `${T('hm_g_where')}: ${T('hm_g_nodata')}`)}${txt ? `<span class="hm-kr">${txt}</span>` : ''}</span></span>`;
    }
    function finKpi(f) {
        const cats = f.cats || []; const sum = cats.reduce((a, c) => a + c.v, 0);
        const sub = (key, cents) => esc(T(key, { amt: '\u0001' })).replace('\u0001', amt(cents, f.cur));
        const head = `<span class="hm-lbl">${esc(T('hm_f_month', { month: monthName(`${f.month}-01`) }))}</span><span class="hm-kh"><span class="hm-big">${amt(f.balance, f.cur)}</span><span class="hm-kio"><span>${esc(T('hm_f_in'))} <b style="color:var(--mi-ok)">+${amt(f.income, f.cur)}</b></span><span>${esc(T('hm_f_out'))} <b>−${amt(f.expense, f.cur)}</b></span></span></span>`;
        let chart;
        if (sum > 0) {
            const segs = cats.slice(0, 3).map((c, i) => ({ name: catLabel(c.c), v: c.v, col: CAT_COL[i] }));
            const rest = cats.slice(3).reduce((a, c) => a + c.v, 0);
            if (rest > 0) segs.push({ name: T('hm_g_other'), v: rest, col: CAT_COL[3] });
            const rows = segs.map((x) => `<span class="hm-lg-r"><i style="background:${x.col}"></i><span class="hm-lg-n">${esc(x.name)}</span>${amt(x.v, f.cur)}<em>${Math.round((x.v / sum) * 100)}%</em></span>`).join('');
            chart = `<span class="hm-kdn">${donut(segs, sum, `<small>${esc(T('hm_g_spend'))}</small><b>${amt(f.expense, f.cur, true)}</b>`, T('hm_g_where'))}<span class="hm-lg">${rows}</span></span>`;
        } else chart = `<span class="hm-kdn">${dotRing(`<small>${esc(T('hm_g_spend'))}</small><b>${amt(0, f.cur, true)}</b>`, `${T('hm_g_where')}: ${T('hm_g_nodata')}`)}<span class="hm-kr"><span class="hm-sub">${esc(T(f.income + f.expense > 0 ? 'hm_g_nospend' : 'hm_f_empty'))}</span></span></span>`;
        let budget = '';
        if (f.budgetTotal > 0) {
            const over = f.budgetLeft < 0; const pct = Math.max(0, ((f.budgetTotal - f.budgetLeft) / f.budgetTotal) * 100);
            budget = `<span class="hm-kb"><span class="hm-kb-h"><b>${esc(T('hm_g_budget', { p: Math.round(pct) }))}</b><span class="${over ? 'hm-kb-bad' : ''}">${sub(over ? 'hm_g_over' : 'hm_g_left', Math.abs(f.budgetLeft))}</span></span><span class="hm-ktb${over ? ' hm-over' : ''}" aria-hidden="true"><i style="width:${Math.min(100, pct).toFixed(0)}%"></i></span></span>`;
        }
        return head + chart + budget;
    }
    // Facturas (Daniel, 2026-12-22): SIEMPRE hay gráfico, «Tus facturas por estado». Con facturas, la dona con su total, cada estado con su cifra, la barra y las dos cifras en pesos; sin facturas (o leyendo), el mismo anillo de muestra con las cifras en 0 y la frase de siempre («Al día · No te falta pedir ninguna factura.»)
    function invKpi() {
        const i = HM.inv; const m = metricOf('invoices');
        const have = !!(i && i.ok && i.counts);
        const segs = [['done', 'hm_g_done', 'var(--mi-ok)'], ['asked', 'hm_g_asked', 'var(--mi-blue)'], ['toask', 'hm_g_toask', 'var(--mi-warn)'], ['late', 'hm_g_late', 'var(--mi-bad)']].map(([k, key, col]) => ({ k, n: have ? Math.max(0, Number(i.counts[k]) || 0) : 0, name: T(key), col }));
        const total = segs.reduce((a, x) => a + x.n, 0);
        const aria = `${T('hm_g_inv_by')}: ${segs.map((x) => `${x.name} ${x.n}`).join(', ')}`;
        const rows = segs.map((x) => `<span class="hm-lg-r${x.n ? '' : ' hm-lg-z'}"><i style="background:${x.col}"></i><span class="hm-lg-n">${x.k === 'late' && x.n > 0 ? WARN : ''}${esc(x.name)}</span><b>${x.n}</b><em>${total ? `${Math.round((x.n / total) * 100)}%` : ''}</em></span>`).join('');
        const ring = total > 0
            ? donut(segs.filter((x) => x.n > 0).map((x) => ({ v: x.n, col: x.col })), total, `<b>${total}</b><small>${esc(T(total === 1 ? 'hm_g_inv_n1' : 'hm_g_inv_n'))}</small>`, aria, 'hm-dn-g hm-dn-n')
            : dotRing(`<small>${esc(T('hm_g_nodata'))}</small>`, `${aria}. ${T('hm_g_nodata')}`, 'hm-dn-g');
        const lead = m.big && !(i && i.ok && i.toAsk > 0) ? `<b>${esc(m.unit ? `${m.big} ${m.unit}` : m.big)}</b>${m.sub ? ' · ' : ''}` : ''; // «Al día · …»; con facturas por atender, las cifras ya están en el gráfico y aquí solo va la frase (la que dice cuál venció o cuándo toca)
        const line = lead || m.sub ? `<span class="hm-sub">${lead}${esc(m.sub || '')}</span>` : '';
        const head = `<span class="hm-lbl">${esc(T('hm_g_inv_by'))}</span><span class="hm-kdn">${ring}<span class="hm-lg">${rows}</span></span>`;
        if (!total) return `<span class="hm-kg">${head}${line}</span>`;
        const bar = `<span class="hm-ibar" role="img" aria-label="${esc(T('hm_g_inv_by'))}">${segs.filter((x) => x.n > 0).map((x) => `<i style="flex:${x.n};background:${x.col}"></i>`).join('')}</span>`;
        const two = `<span class="hm-k2"><span><small>${esc(T('hm_g_pend'))}</small><b>${amt(i.pending)}</b></span><span><small>${esc(T('hm_g_billed'))}</small><b>${amt(i.billed)}</b></span></span>`;
        return `<span class="hm-kg">${head}${bar}${line}${two}</span>`;
    }
    // Notas (Daniel, 2026-12-22): su gráfico general, «Cómo van tus notas»: el anillo del % hecho de las notas con seguimiento y cada estado con su cifra. Solo conteos que /me ya trae (nunca un título ni un texto); sin ellos se queda la cifra grande de siempre
    function notesKpi() {
        const nt = S.me && S.me.notes; const tr = nt && nt.track; if (!tr) return '';
        const m = metricOf('notes');
        const segs = [['todo', 'var(--mi-blue)'], ['doing', 'var(--mi-warn)'], ['done', 'var(--mi-ok)'], ['paused', 'var(--mi-muted)']].map(([k, col]) => ({ k, n: Math.max(0, Number(tr[k]) || 0), name: T(`hm_g_ns_${k}`), col }));
        const total = segs.reduce((a, x) => a + x.n, 0);
        const done = segs[2].n; const pct = total ? Math.round((done / total) * 100) : 0;
        const aria = `${T('hm_g_notes_by')}: ${segs.map((x) => `${x.name} ${x.n}`).join(', ')}`;
        const rows = segs.map((x) => `<span class="hm-lg-r${x.n ? '' : ' hm-lg-z'}"><i style="background:${x.col}"></i><span class="hm-lg-n">${esc(x.name)}</span><b>${x.n}</b><em>${total ? `${Math.round((x.n / total) * 100)}%` : ''}</em></span>`).join('');
        const ring = total > 0
            ? donut(segs.filter((x) => x.n > 0).map((x) => ({ v: x.n, col: x.col })), total, `<b>${pct}%</b><small>${esc(T('hm_g_ns_done'))}</small>`, `${aria}. ${pct}%`, 'hm-dn-g hm-dn-n')
            : dotRing(`<small>${esc(T('hm_g_nodata'))}</small>`, `${aria}. ${T('hm_g_nodata')}`, 'hm-dn-g');
        const lead = m.big ? `<b>${esc(m.unit ? `${m.big} ${m.unit}` : m.big)}</b>${m.sub ? ' · ' : ''}` : '';
        const line = total ? (lead || m.sub ? `<span class="hm-sub">${lead}${esc(m.sub || '')}</span>` : '') : `<span class="hm-sub">${lead}${lead && !m.sub ? ' · ' : ''}${esc(T('hm_g_notes_none'))}</span>`;
        return `<span class="hm-kg"><span class="hm-lbl">${esc(T('hm_g_notes_by'))}</span><span class="hm-kdn">${ring}<span class="hm-lg">${rows}</span></span>${line}</span>`;
    }
    // Calendario (Daniel, 2026-12-22): su gráfico general, «Tu semana de un vistazo»: las siete columnas de «Día por día» y las cuatro cifras de siempre (Hoy · Mañana · Próx. 7 días · Por atender). Las mismas que la pantalla Calendario.
    // Sin nada pendiente ni vencido, el mismo gráfico de muestra (gris, de rayitas) con su frase; mientras llega la lectura, también de muestra y dice «Cargando…»; si la lectura falla, se queda la cifra grande de siempre. Solo conteos.
    const LISTI = SVG('<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>');
    const CHECKI = SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
    function calKpi() {
        const w = HM.wk; if (w && w.err) return '';
        const ok = !!(w && w.ok); const sample = !ok || w.empty;
        const c = ok ? w.counts : { today: 0, tomorrow: 0, week: 0, late: 0 };
        const days = ok && w.days.length ? w.days : [];
        const max = Math.max(1, ...days.map((d) => d.n));
        const dlab = (d) => `${wkDay(d.day)} ${Number(d.day.slice(8, 10))}`;
        const aria = `${T('hm_g_cal_by')}: ${days.map((d) => `${dlab(d)}: ${d.n}`).join(', ')}. ${T('hm_g_cal_today')} ${c.today}, ${T('hm_g_cal_tom')} ${c.tomorrow}, ${T('hm_g_cal_week')} ${c.week}, ${T('hm_g_cal_late')} ${c.late}`;
        const cols = (days.length ? days : Array.from({ length: 7 }, (_, i) => ({ day: '', n: 0, i }))).map((d) => `<span class="hm-wc${ok && d.day === w.today ? ' hm-wc-t' : ''}"><b>${ok ? d.n : '–'}</b><span class="hm-wcb"><i style="height:${d.n ? Math.max(14, Math.round((d.n / max) * 100)) : 0}%"></i></span><small>${d.day ? `${esc(wkDay(d.day))}<em>${Number(d.day.slice(8, 10))}</em>` : '&nbsp;'}</small></span>`).join('');
        const tile = (ico, label, n, cls) => `<span class="hm-k4t${cls ? ` ${cls}` : ''}"><small>${ico}${esc(label)}</small><b>${ok ? n : '–'}</b></span>`;
        const z = sample ? 'hm-lg-z' : '';
        const tiles = `<span class="hm-k4">${tile(ICON.cal, T('hm_g_cal_today'), c.today, z)}${tile(ICON.cal, T('hm_g_cal_tom'), c.tomorrow, z)}${tile(LISTI, T('hm_g_cal_week'), c.week, z)}${tile(c.late ? WARN : CHECKI, T('hm_g_cal_late'), c.late, c.late ? 'hm-k4-bad' : z)}</span>`;
        const line = !ok ? `<span class="hm-sub">${esc(T('hm_i_loading'))}</span>` : w.empty ? `<span class="hm-sub"><b>${esc(T('hm_g_nodata'))}</b> · ${esc(T('hm_g_cal_free'))}</span>` : `<span class="hm-sub">${esc(T('hm_g_cal_sub'))}</span>`;
        return `<span class="hm-kg"><span class="hm-lbl">${esc(T('hm_g_cal_by'))}</span><span class="hm-wk${sample ? ' hm-wk-s' : ''}" role="img" aria-label="${esc(aria)}">${cols}</span>${tiles}${line}</span>`;
    }
    // Checador: horas por día contra su jornada (lo que pasa de la jornada, en otro color), las cifras de la semana y, si dirige un equipo, cómo va hoy. Sin checadas todavía: el mismo gráfico de muestra.
    const hmShort = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
    const hmWords = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
    function ckTeam() {
        const t = HM.ckt; if (!t) return '';
        const segs = [['in', 'var(--mi-ok)'], ['break', 'var(--mi-warn)'], ['out', 'var(--mi-blue)'], ['none', 'var(--mi-muted)'], ['forgot', 'var(--mi-bad)']].map(([k, col]) => ({ n: t[k], col, name: T(`hm_g_ck_t_${k}`) })).filter((x) => x.n > 0);
        if (!segs.length && !t.early) return '';
        const aria = `${T('hm_g_ck_team')}: ${segs.map((x) => `${x.name} ${x.n}`).join(', ')}`;
        const bar = segs.length ? `<span class="hm-ibar" role="img" aria-label="${esc(aria)}">${segs.map((x) => `<i style="flex:${x.n};background:${x.col}"></i>`).join('')}</span><span class="hm-ck-lg">${segs.map((x) => `<span><i style="background:${x.col}"></i>${esc(x.name)} <b>${x.n}</b></span>`).join('')}</span>` : '';
        const early = t.early ? `<span class="hm-ck-early">${WARN}${esc(T(t.early === 1 ? 'hm_g_ck_auth1' : 'hm_g_ck_auth', { n: t.early }))}</span>` : '';
        return `<span class="hm-ck-team"><b class="hm-ck-th">${esc(T('hm_g_ck_team'))}</b>${bar}${early}</span>`;
    }
    // qué registro enseña la tarjeta: «Todas» o uno (se recuerda en este teléfono); con uno solo no hay qué elegir
    const ckSel = (c) => { if (c.types.length === 1) return c.types[0]; const f = HM.ckF || H.store.get('homeCkF') || 'all'; return c.types.includes(f) ? f : 'all'; };
    const ckChips = () => { const c = HM.ck; const k = H.chk && H.chk(); return c && c.ok && k && k.chips ? k.chips(c, ckSel(c), 'home-ck-f', T('hm_g_ck_wk')) : ''; };
    function ckKpi() {
        const teamOnly = () => { const only = ckOwner() ? ckTeam() : ''; return only ? `<span class="hm-kg">${only}</span>` : ''; };
        if (!ckOn()) return teamOnly();
        const c = HM.ck; if (c && c.err) return teamOnly();
        const ok = !!(c && c.ok);
        if (ok && !c.types.length) return teamOnly();
        const sel = ok ? ckSel(c) : 'all'; const one = sel === 'all' ? '' : sel; const multi = ok && c.types.length > 1;
        const kit = H.chk();
        const add = (map) => (one ? Number(map[one]) || 0 : Object.values(map).reduce((a, v) => a + (Number(v) || 0), 0));
        const line = (d) => ({ date: d.date, v: d.v, workedMin: add(d.v), targetMin: one ? Number(d.t[one]) || 0 : 0, extraMin: one ? Number(d.x[one]) || 0 : 0, breakMin: add(d.r) });
        const week = ok ? c.days.map(line) : Array.from({ length: 7 }, () => ({ date: '', v: {}, workedMin: 0, targetMin: 0, extraMin: 0, breakMin: 0 }));
        const prev = ok ? c.prev.map(line) : [];
        const sum = (list, key) => list.reduce((a, d) => a + (Number(d[key]) || 0), 0);
        const worked = sum(week, 'workedMin'); const extra = sum(week, 'extraMin'); const rest = sum(week, 'breakMin'); const weekMin = sum(week, 'targetMin');
        const sample = !ok || !worked;
        const defined = !!weekMin;
        const stacked = multi && !one;
        const max = Math.max(60, ...week.map((d) => Math.max(d.workedMin, d.targetMin))) * (stacked ? 1.08 : 1); // apiladas: un respiro para los huequitos
        const pct = (m) => Math.round((m / max) * 100);
        const cols = week.map((d) => {
            const base = Math.max(0, d.workedMin - d.extraMin); const today = ok && d.date === c.today;
            const plan = d.targetMin ? `<u style="height:${pct(d.targetMin)}%"></u>` : '';
            const bars = stacked
                ? c.types.map((t) => (d.v[t] ? `<i class="b-${t}" style="height:${pct(d.v[t])}%"></i>` : '')).join('')
                : `${base ? `<i${multi ? ` class="b-${one}"` : ''} style="height:${pct(base)}%"></i>` : ''}${d.extraMin ? `<s style="height:${pct(d.extraMin)}%"></s>` : ''}`;
            return `<span class="hm-wc hm-ck-c${today ? ' hm-wc-t' : ''}"><b>${d.workedMin ? hmShort(d.workedMin) : '&nbsp;'}</b><span class="hm-wcb">${plan}${bars}</span><small>${d.date ? `${esc(wkDay(d.date))}<em>${Number(d.date.slice(8, 10))}</em>` : '&nbsp;'}</small></span>`;
        }).join('');
        const aria = `${T('hm_g_ck_by')}: ${week.filter((d) => d.workedMin).map((d) => `${wkDay(d.date)} ${hmWords(d.workedMin)}${d.extraMin ? ` (${T('hm_g_ck_extra')} ${hmWords(d.extraMin)})` : ''}`).join(', ') || T('hm_g_ck_empty')}`;
        const goal = ok && defined;
        const share = goal ? Math.round((worked / weekMin) * 100) : 0;
        const head = `<span class="hm-ck-head"><span class="hm-big">${ok ? esc(hmWords(worked)) : '–'}</span>${goal ? `<span class="hm-ck-of">${esc(T('hm_g_ck_of', { t: hmWords(weekMin) }))}<b>${share}%</b></span>` : ''}</span>`
            + (goal ? `<span class="hm-ktb" aria-hidden="true"><i style="width:${Math.min(100, share)}%"></i></span>` : '');
        let delta = '';
        if (ok && worked) { // contra los MISMOS días de la semana pasada (de lunes al día de hoy): comparar una semana a medias con una entera engañaría
            const now = sum(week.slice(0, c.idx + 1), 'workedMin'); const was = sum(prev.slice(0, c.idx + 1), 'workedMin'); const d = now - was;
            if (was) delta = `<span class="hm-ck-delta">${d === 0 ? esc(T('hm_g_ck_same')) : `${d > 0 ? '▲' : '▼'} ${esc(T(d > 0 ? 'hm_g_ck_more' : 'hm_g_ck_less', { t: hmWords(Math.abs(d)) }))}`}</span>`;
        }
        // «Todas»: cada registro con su color y sus horas de la semana; con uno solo: trabajado, jornada y extra
        const legend = stacked
            ? `<span class="hm-ck-lg hm-ck-per">${c.types.map((t) => `<span><small><i class="b-${t}"></i>${esc(kit.typeName(t))}</small><b>${hmShort(c.days.reduce((a, d) => a + (Number(d.v[t]) || 0), 0))}</b></span>`).join('')}</span>`
            : `<span class="hm-ck-lg" aria-hidden="true"><span><i${multi ? ` class="b-${one}"` : ' style="background:var(--svc)"'}></i>${esc(T('hm_g_ck_work'))}</span>${goal ? `<span><i class="plan"></i>${esc(T('hm_g_ck_plan'))}</span><span><i style="background:var(--mi-warn)"></i>${esc(T('hm_g_ck_extra'))}</span>` : ''}</span>`;
        const past = goal ? week.filter((d) => d.targetMin && (d.date < c.today || (d.date === c.today && d.workedMin >= d.targetMin))) : [];
        const night = ok && c.open && (!one || c.open.type === one); // un turno que empezó ayer y sigue abierto
        const nowDay = ok ? week[c.idx] || { workedMin: 0 } : { workedMin: 0 };
        const tile = (label, value) => `<span class="hm-k4t${sample ? ' hm-lg-z' : ''}"><small>${esc(label)}</small><b>${ok ? esc(value) : '–'}</b></span>`;
        const workedDays = week.filter((d) => d.workedMin).length;
        const tiles = `<span class="hm-k4 hm-ck-k4">${tile(T(night ? 'hm_g_ck_shift' : 'hm_g_cal_today'), hmShort(night ? c.open.min : nowDay.workedMin))}`
            + (goal ? `${tile(T('hm_g_ck_extra'), hmShort(extra))}${tile(T('hm_g_ck_met'), `${past.filter((d) => d.workedMin >= d.targetMin).length}/${past.length}`)}`
                : `${tile(T('hm_g_ck_days'), String(workedDays))}${tile(T('hm_g_ck_avg'), hmShort(workedDays ? Math.round(worked / workedDays) : 0))}`)
            + `${tile(T('hm_g_ck_rest'), hmShort(rest))}</span>`;
        const miss = ok && c.failed && c.failed.length ? T('hm_g_ck_fail', { w: c.failed.map((t) => kit.typeName(t)).join(', ') }) : '';
        const note = !ok ? T('hm_i_loading') : miss || (!worked ? T('hm_g_ck_empty') : sel === 'personal' && !c.defined ? T('hm_g_ck_nojor') : '');
        // con varios registros el título va arriba, junto al filtro
        return `<span class="hm-kg">${multi ? '' : `<span class="hm-lbl">${esc(T('hm_g_ck_by'))}</span>`}${head}${delta}<span class="hm-wk hm-ck${sample ? ' hm-wk-s' : ''}" role="img" aria-label="${esc(aria)}">${cols}</span>${sample ? '' : legend}${tiles}${note ? `<span class="hm-sub">${esc(note)}</span>` : ''}${ckTeam()}</span>`;
    }
    // Capacitación (Daniel, 2026-12-21): MI OBJETIVO con su anillo, los tres números y los dos anillos (calificación y capacitaciones). Solo lo que /me ya trae; nunca el nombre de una actividad
    function trainKpi(u) {
        const tr = S.me && S.me.training; const inv = Number(tr && tr.invites) || 0;
        if (!tr || (!tr.all && !inv)) return `<span class="hm-kg"><span class="hm-sub">${esc(T('hm_tr_empty'))}</span></span>`; // Capacitación no cambia de contenido (Daniel, 2026-12-22): solo va centrado para no dejar hueco
        if (!tr.all) { const m = metricOf('training'); return `<span class="hm-kg">${(m.big ? `<span class="hm-big${m.small ? ' hm-bs' : ''}">${esc(m.big)}${m.unit ? `<small>${esc(m.unit)}</small>` : ''}</span>` : '') + (m.sub ? `<span class="hm-sub">${esc(m.sub)}</span>` : '')}</span>`; }
        const g = tr.goal;
        const ring = (pct, big, small, label, col, cls) => `<span class="hm-dn ${cls || 'hm-trr-dn'}" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="16" fill="none" stroke="var(--mi-soft)" stroke-width="5"/><circle cx="21" cy="21" r="16" pathLength="100" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${Math.max(0, Math.min(100, pct)).toFixed(1)} 100"/></svg><span class="hm-dn-c"><b>${esc(big)}</b>${small ? `<small>${esc(small)}</small>` : ''}</span></span>`;
        const goal = g ? `<span class="hm-kdn">${ring(g.pct, `${g.pct}%`, `${g.done}/${g.total}`, T('hm_tr_aria', { pct: g.pct }), 'var(--svc)', 'hm-tr-ring')}<span class="hm-kf"><span><small>${esc(T('hm_tr_goal'))}</small><b>${esc(g.name)}</b></span><span><small>${esc(T('hm_tr_line', { done: g.done, total: g.total }))}</small><b>${esc(g.grade === null || g.grade === undefined ? T('hm_tr_nogr') : T('hm_tr_gr', { g: g.grade }))}</b></span></span></span>` : '';
        const k3 = `<span class="hm-k3"><span><small>${esc(T('hm_tr_all'))}</small><b>${tr.all}</b></span><span><small>${esc(T('hm_tr_pend'))}</small><b style="color:var(--mi-warn)">${tr.pending}</b></span><span><small>${esc(T('hm_tr_fin'))}</small><b style="color:var(--mi-ok)">${tr.done}</b></span></span>`;
        const hasG = tr.avg !== null && tr.avg !== undefined; const pc = tr.all ? Math.round((tr.done / tr.all) * 100) : 0;
        const rings = `<span class="hm-trr"><span>${ring(hasG ? tr.avg : 0, hasG ? String(tr.avg) : '—', hasG ? T('hm_tr_of100') : T('hm_tr_nonote'), `${T('hm_tr_r_gr')}: ${hasG ? tr.avg : T('hm_tr_nonote')}`, 'var(--mi-warn)')}<small>${esc(T('hm_tr_r_gr'))}</small></span><span>${ring(pc, `${pc}%`, `${tr.done}/${tr.all}`, `${T('hm_tr_r_co')}: ${pc}%`, 'var(--mi-ok)')}<small>${esc(T('hm_tr_r_co'))}</small></span></span>`;
        return goal + k3 + rings;
    }
    function spacesKpi(u) {
        const sp = S.me && S.me.spaces;
        if (sp && sp.needsConsent) return `<span class="hm-kg"><span class="hm-sub">${esc(T('hm_s_consent'))}</span></span>`;
        const n = Number(sp && sp.count) || 0; const nt = Number(sp && sp.notices) || 0;
        const trial = u && u.state === 'trial'; const total = Math.max(1, Number(u && u.trialDays) || 30); const left = Math.max(0, Number(u && u.daysLeft) || 0);
        const facts = [];
        if (trial) facts.push([T('hm_g_trial'), T(left === 1 ? 'hm_g_day' : 'hm_g_days', { n: left })]);
        facts.push([T('hm_g_sp'), n ? `${n}` : T('hm_g_sp0')]);
        facts.push([T('hm_g_nt'), nt ? T(nt === 1 ? 'hm_g_nt1' : 'hm_g_ntn', { n: nt }) : T('hm_g_nt0')]);
        const fx = `<span class="hm-kf">${facts.map(([k, v]) => `<span><small>${esc(k)}</small><b>${esc(v)}</b></span>`).join('')}</span>`;
        if (!trial) return fx;
        const frac = Math.min(1, Math.max(0.03, left / total)) * 100;
        const ring = `<span class="hm-dn hm-tr-ring" role="img" aria-label="${esc(T(left === 1 ? 'hm_k_trial1' : 'hm_k_trial', { n: left, t: total }))}"><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="16" fill="none" stroke="var(--mi-soft)" stroke-width="5"/><circle cx="21" cy="21" r="16" pathLength="100" fill="none" stroke="var(--svc)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${frac.toFixed(1)} 100"/></svg><span class="hm-dn-c"><b>${left}</b><small>${esc(T('hm_g_of', { t: total }))}</small></span></span>`;
        return `<span class="hm-kdn">${ring}${fx}</span>`;
    }
    // El anillo grande de los días de la prueba (Daniel, 2026-12-22): lo que se ve en lugar de un hueco cuando el servicio todavía no tiene números propios. A la derecha va lo que se pase (su cifra o una frase).
    function trialBig(u, rightHtml) {
        const total = Math.max(1, Number(u.trialDays) || 30); const left = Math.max(0, Number(u.daysLeft) || 0);
        const frac = Math.min(1, Math.max(0.03, left / total)) * 100;
        return `<span class="hm-kdn hm-kbig"><span class="hm-dn hm-tr-ring hm-dn-l" role="img" aria-label="${esc(T(left === 1 ? 'hm_k_trial1' : 'hm_k_trial', { n: left, t: total }))}"><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="16" fill="none" stroke="var(--mi-soft)" stroke-width="5"/><circle cx="21" cy="21" r="16" pathLength="100" fill="none" stroke="var(--svc)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${frac.toFixed(1)} 100"/></svg><span class="hm-dn-c"><b>${left}</b><small>${esc(T('hm_g_of', { t: total }))}</small></span></span><span class="hm-kr">${rightHtml}</span></span>`;
    }
    // la tarjeta grande de UN servicio: su gráfico general (o sus números) y, abajo, «Abrir …›» (abre lo mismo que tocar el servicio). El nombre y el ícono ya van en la fila de arriba (numbersCard).
    // Sin pantalla propia todavía (hoy Mercadito) un «Abrir» no abriría nada: abajo va «Qué es este servicio ›», un botón de verdad (data-act="um-info", la hoja de «Conocer» que pinta mi-umbral.js), así SIEMPRE hay una opción visible.
    function kpiCard(d) {
        const svc = d.id; const u = me(svc); const trial = !!(u && u.state === 'trial');
        let body; let bar = svc === 'spaces' ? '' : trialLine(u); // Plan Equipo ya trae su anillo de la prueba
        if (svc === 'finance') body = HM.fin && HM.fin.ok ? finKpi(HM.fin) : finGhost();
        else if (svc === 'invoices') body = invKpi();
        else if (svc === 'spaces') body = spacesKpi(u);
        else if (svc === 'training') body = trainKpi(u);
        else if (svc === 'notes' && notesKpi()) body = notesKpi();
        else if (svc === 'calendar' && calKpi()) body = calKpi();
        else if (svc === 'checador' && ckKpi()) body = ckKpi();
        else {
            const m = metricOf(svc);
            const stateOnly = svc === 'loans' || svc === 'invest' || svc === 'connect' || svc === 'gps'; // sin números propios todavía: solo su estado (la prueba)
            const plain = (m.big ? `<span class="hm-big${m.small ? ' hm-bs' : ''}">${esc(m.big)}${m.unit ? `<small>${esc(m.unit)}</small>` : ''}</span>` : '') + (m.sub ? `<span class="hm-sub">${esc(m.sub)}</span>` : '');
            if (trial) { // en prueba: el anillo grande de los días (ya dice los días: sin barrita) y, al lado, su cifra o una frase
                const phrase = `<span class="hm-sub">${esc(T(svc === 'mercadito' ? (d.openAttrs ? 'hm_k_mkt_run' : 'hm_k_noopen') : 'hm_k_trial_run'))}</span>`;
                body = trialBig(u, stateOnly ? phrase : (plain || phrase)); bar = '';
            } else body = plain ? `<span class="hm-kg">${plain}</span>` : (d.openAttrs ? '' : `<span class="hm-kg"><span class="hm-sub">${esc(T('hm_k_noopen'))}</span></span>`);
        }
        // Daniel, 2026-12-28: en la tarjeta de Finanzas va el «Resumen» (cómo estoy hoy y cómo llego a fin de mes), en «Línea» o «Barra»
        // Sin «Con cuánto empiezo» no hay resumen que dar: se queda su gráfica y un renglón que lleva directo a ponerlo
        let resTop = ''; let startRow = '';
        if (svc === 'finance' && RES && HM.fin && HM.fin.ok && HM.fin.res && !HM.fin.res.setup.start) {
            if (!(S.me.finance && S.me.finance.paused)) startRow = `<button type="button" class="hm-kstart" data-act="home-start"><span>${esc(T('hm_f_start'))}</span>${ICON.chev}</button>`;
        } else if (svc === 'finance' && RES && HM.fin && HM.fin.ok && HM.fin.res) {
            const cur = HM.fin.cur;
            const r = RES.home(HM.fin.res, { money: (v) => amt(v, cur), plain: (v) => (hidden() ? '••••' : money(v, cur)) }, 'home-res-kind');
            resTop = r.top; body = r.body;
        }
        const st = `--svc:${COLOR[svc]}`;
        if (!d.openAttrs) return `<div class="hm-tile hm-kc hm-kc-d" style="${st}">${body}${bar}<button type="button" class="hm-kopen hm-kinfo" data-act="um-info" data-svc="${svc}">${esc(T('hm_sheet_info'))}${ICON.chev}</button></div>`;
        // Daniel, 2026-12-28: en lugar de «Abrir …» (que abría la hoja), DOS botones: «Ir» entra directo al servicio y «Registro rápido» anota sin entrar. El gráfico también entra directo.
        // Checador con varios registros: el filtro va fuera (un botón no puede llevar botones dentro)
        const flt = svc === 'checador' ? ckChips() : resTop; // los botones de arriba van fuera: un botón no puede llevar botones dentro
        const go = `data-act="home-ir" data-svc="${svc}"`;
        const quick = quickOf(svc) ? `<button type="button" class="hm-kq" data-act="home-quick" data-svc="${svc}" aria-label="${esc(T('hm_k_quick_aria', { svc: d.title }))}">${ICON.plus}<span>${esc(T('hm_k_quick'))}</span></button>` : '';
        return `<div class="hm-tile hm-kc hm-kc-go${svc === 'checador' && flt ? ' hm-ck-mix' : ''}" style="${st}">${flt}<button type="button" class="hm-kbody" ${go}>${body}${bar}</button>${startRow}<div class="hm-kbtns"><button type="button" class="hm-kir" ${go} aria-label="${esc(T('hm_k_go_aria', { svc: d.title }))}"><span>${esc(T('hm_k_go'))}</span>${ICON.chev}</button>${quick}</div></div>`;
    }
    // «Registro rápido»: lo que cada servicio sabe anotar (null = no hay qué anotar y solo sale «Ir»). Finanzas y Checador lo hacen en su hoja; los demás abren de una vez su formulario de siempre.
    function quickOf(svc) {
        const sheet = () => { S.modal = { type: 'home-svc', svc, amount: svc === 'finance' }; H.render(); if (!HM.at || Date.now() - HM.at > 10000) load(true); };
        const two = (open, add) => () => { H.press(open); H.press(add); };
        switch (svc) {
            case 'finance': return H.fin && HM.fin && HM.fin.ok && !(S.me.finance && S.me.finance.paused) ? sheet : null;
            case 'checador': return ckQuick() ? sheet : null;
            case 'invoices': return H.inv && H.inv.visible() ? () => H.inv.quickAdd() : null;
            case 'calendar': return has(svc) ? two('cal-open', 'cal-new') : null;
            case 'notes': return has(svc) ? two('nt-open', 'nt-new') : null;
            case 'spaces': return has(svc) && !(S.me.spaces && S.me.spaces.needsConsent) ? two('sp-open', 'sp-new') : null;
            case 'training': return S.me.training && S.me.training.open ? two('tr-open', 'tr-new') : null;
            case 'mercadito': return has(svc) ? two('mkt-open', 'mk-new') : null;
            case 'connect': return has(svc) ? two('conn-open', 'conn-new') : null;
            case 'library': return has(svc) && H.lib && H.lib() ? () => H.lib().pick('file') : null;
            case 'analysis': return has(svc) && H.lib && H.lib() ? () => H.lib().pick('sheet') : null;
            default: return null;
        }
    }
    function numbersCard(defs, kSvcs, page, eye, anim) {
        const d = defs.find((x) => x.id === kSvcs[page - 1]); const u = me(d.id);
        // UNA sola fila arriba (Daniel, 2026-12-22: «esto igual se repite»): volver, el ícono con el nombre y el ojito. La pastilla de estado se queda solo si la tarjeta no muestra ya los días de la prueba (en prueba, el anillo o la barrita ya los dicen)
        const pl = u && u.state !== 'trial' ? pill(u) : '';
        return `<section class="hm-hero hm-k${anim ? ` hm-in-${anim}` : ''}" data-pager="1" style="--svc:${COLOR[d.id]}" aria-label="${esc(d.title)}"><div class="hm-top hm-ktop"><button type="button" id="mi-hm-back" class="hm-back" data-act="home-page" data-page="0" aria-label="${esc(T('hm_k_back_aria'))}">${BACK}</button><div class="hm-kname">${smallLogo(d)}<div class="hm-kt2"><h2 class="hm-kn">${esc(d.title)}</h2>${pl}</div></div>${eye}</div>${kpiCard(d)}${pagerBar(page, defs, kSvcs)}</section>`;
    }

    // ---------- HOY · MAÑANA · LO PRÓXIMO, con importancia (Daniel, 2026-12-22: «ver así como Hoy y poder filtrar por urgente / importante / no importante… y abajo lo de mañana, y después ya lo próximo») ----------
    // «Necesita tu atención» ya NO es un bloque aparte: lo de hoy sube a «Hoy» (lo urgente, primero) y lo que ya se atrasó (tenía una acción y no se hizo: pagos, facturas, Capacitación) va en «Atrasado», justo arriba de «Hoy».
    // Reúne lo que Inicio ya sabe: tus citas con aliados, las facturas por pedir, los pagos de Finanzas, las invitaciones y fechas límite de Capacitación, las pruebas que terminan, los avisos de Plan Equipo, las fechas festivas
    // y tus fechas especiales, y los eventos y notas con fecha de tu Calendario. Cada renglón dice de dónde viene, cuándo y qué tan importante es (ícono + palabra). La importancia automática vive en mi-prio.js; la persona manda con el «⋮».
    // «Hoy» y «Mañana» cambian a las 12 de la noche de SU hora. Los montos siguen la regla de siempre (el ojito los esconde).
    const wkDay = (ymd) => { const t = utc(ymd); if (Number.isNaN(t)) return ''; const w = new Date(t).toLocaleDateString(lang(), { weekday: 'short', timeZone: 'UTC' }).replace('.', ''); return w ? w.charAt(0).toUpperCase() + w.slice(1) : ''; };
    const dateLabel = (ymd) => `${wkDay(ymd)} ${shortDate(ymd)}`.trim();
    const SPARK = SVG('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>');
    const BULB = SVG('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>');
    const QUOTE = SVG('<path d="M7 7h4v4H9c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5zm7 0h4v4h-2c0 1.5.8 2.5 2 3v2c-2.5-.5-4-2.4-4-5z" fill="currentColor" stroke="none"/>');
    const safe = (v) => String(v == null ? '' : v).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 34); // las llaves de las elecciones solo llevan letras, números y _ . -
    const rel = (m) => (m < 60 ? T('hp_in_min', { n: Math.max(1, m) }) : m % 60 === 0 ? T('hp_in_h', { h: m / 60 }) : T('hp_in_hm', { h: Math.floor(m / 60), m: m % 60 }));
    function agendaRows(defs, now) {
        const today = now.today; const rows = [];
        const nowHm = `${String(Math.floor(now.min / 60)).padStart(2, '0')}:${String(now.min % 60).padStart(2, '0')}`;
        const logo = (svc) => rawIcon((defs.find((d) => d.id === svc) || {}).logo);
        const opens = (svc) => ((defs.find((d) => d.id === svc) || {}).openAttrs || '');
        const svcTitle = (svc) => ((defs.find((d) => d.id === svc) || {}).title || svc);
        const p = S.me && S.me.person;
        // (a) las citas con tus aliados
        if (p && p.showNext && Array.isArray(S.next)) for (const a of S.next) {
            if (!a.date || a.date < today) continue;
            if (a.date === today && (a.endTime || a.time) && (a.endTime || a.time) < nowHm) continue; // la de hoy que ya pasó, ya no cuenta (lo que ya pasó no se muestra)
            rows.push({ key: `appt:${safe(a.linkId)}:${safe(a.appointmentId || `${a.date}${a.time}`)}`, kind: 'appt', ord: 2, date: a.date, time: a.time || '', endTime: a.endTime || '', icon: ICON.cal, color: 'var(--mi-primary)', title: `${a.serviceName} · ${a.businessName}`, src: T('hp_src_appt'), attrs: `data-act="open" data-id="${esc(String(a.linkId))}"` });
        }
        // (b) Facturas: un solo renglón con lo que falta por pedir (si ya venció alguna, va en «Atrasado»)
        const inv = HM.inv;
        if (listed('invoices') && inv && inv.ok && inv.toAsk > 0) {
            const late = inv.toAskLate > 0 || !!(inv.toAskNext && inv.toAskNext < today); const near = !late && !!inv.toAskNext && daysTo(inv.toAskNext, today) <= NEXT_DAYS; // sin fecha límite a la vista, las facturas por pedir se quedan en «Hoy» (nada se pierde)
            rows.push({ key: 'inv:open', kind: 'inv', n: inv.toAsk, ord: 3, date: near ? inv.toAskNext : today, late, noDeadline: !late && !near, noDate: true, icon: logo('invoices'), color: COLOR.invoices, title: T(inv.toAsk === 1 ? 'hm_t_inv1' : 'hm_t_inv', { n: inv.toAsk }), src: svcTitle('invoices'), detail: late ? T(inv.toAskLate === 1 ? 'hm_t_inv_late1' : 'hm_t_inv_late', { n: inv.toAskLate }) : (inv.toAskNext ? T('hm_t_inv_next', { date: shortDate(inv.toAskNext) }) : ''), attrs: opens('invoices') });
        }
        // (c) Finanzas: pagos que vencen (los dos más urgentes, con los vencidos, y los de los próximos 30 días); con el ojito cerrado el monto se esconde
        if (listed('finance') && HM.fin && HM.fin.ok) {
            for (const it of [...HM.items, ...HM.dues]) {
                if (!it.due) continue;
                const d = daysTo(it.due, today); if (d > NEXT_DAYS) continue;
                const when = d < 0 ? T('hp_duelate', { date: shortDate(it.due) }) : d === 0 ? T('hp_due0') : T('hp_dueon', { date: shortDate(it.due) });
                rows.push({ key: `fin:${safe(it.id)}`, kind: 'pay', item: it, ord: 3, date: it.due, late: d < 0, noDate: true, icon: logo('finance'), color: COLOR.finance, title: T('hm_t_debt', { name: it.name }), src: svcTitle('finance'), detailHtml: `${esc(when)} · ${amt(it.remainingCents, HM.fin.cur)}`, attrs: opens('finance') });
            }
            if (HM.valid) rows.push({ key: `valid:${HM.valid.month}`, kind: 'valid', ord: 4, date: today, noDate: true, icon: logo('finance'), color: COLOR.finance, title: T('hm_t_valid', { month: cap1(monthName(`${HM.valid.month}-01`)) }), src: svcTitle('finance'), detail: T('hm_t_valid_s'), attrs: 'data-act="home-seg" data-svc="finance"' });
        }
        // (d) Capacitación: invitaciones sin responder (sin fecha: van en «Hoy») y fechas límite (por plan y por día; nunca el nombre de una actividad)
        const tr = S.me && S.me.training; const invites = listed('training') && tr ? Number(tr.invites) || 0 : 0;
        if (invites > 0) rows.push({ key: 'trn:invites', kind: 'invite', n: invites, ord: 4, date: today, icon: logo('training'), color: COLOR.training, title: T(invites === 1 ? 'hm_t_trn1' : 'hm_t_trn', { n: invites }), src: svcTitle('training'), detail: T('hm_t_trn_s'), attrs: opens('training') });
        if (listed('training') && tr && Array.isArray(tr.upcoming)) {
            for (const u of tr.upcoming) {
                if (!u.due) continue;
                const d = daysTo(u.due, today); if (d > NEXT_DAYS) continue;
                rows.push({ key: `trn:${safe(u.planId)}:${u.due}`, kind: 'trn', ord: 3, date: u.due, late: d < 0, icon: logo('training'), color: COLOR.training, title: u.plan, src: svcTitle('training'), detail: T(u.n === 1 ? 'hm_n_trn1' : 'hm_n_trn', { n: u.n }), attrs: opens('training') });
            }
        }
        // (e) las pruebas que terminan en una semana o menos
        for (const svc of ORDER) {
            const u = me(svc);
            if (u && u.state === 'trial' && u.daysLeft !== null && u.daysLeft !== undefined && u.daysLeft <= 7) {
                const n = Math.max(0, Number(u.daysLeft) || 0);
                rows.push({ key: `trial:${svc}`, kind: 'trial', svc, ord: 4, date: P.addDays(today, n), noDate: true, icon: logo(svc), color: COLOR[svc], title: T('hm_t_trial', { svc: svcTitle(svc) }), detail: T(u.daysLeft === 1 ? 'hm_t_trial_d1' : 'hm_t_trial_d', { n: u.daysLeft }), attrs: `data-act="um-sub" data-svc="${svc}"` });
            }
        }
        // (f) los avisos nuevos de Plan Equipo (sin fecha: van en «Hoy»)
        const sp = S.me && S.me.spaces;
        if (listed('spaces') && sp && Number(sp.notices) > 0) rows.push({ key: 'spaces:notices', kind: 'spaces', n: Number(sp.notices), ord: 4, date: today, icon: logo('spaces'), color: COLOR.spaces, title: T(sp.notices === 1 ? 'hm_t_space1' : 'hm_t_space', { n: sp.notices }), detail: T('hm_t_space_s'), attrs: opens('spaces') });
        // (g) fechas festivas de hoy y las que vienen + tus fechas especiales (lo trae mi-dates.js)
        const D = H.dates && H.dates();
        if (D && D.homeRows) {
            let fest = 0; // de las festivas que vienen solo caben 2 (para que no tapen tus eventos); las de hoy y las tuyas siempre entran
            for (const r of D.homeRows(today, NEXT_DAYS)) {
                if (!r.own && r.date !== today) { if (fest >= 2) continue; fest += 1; }
                const counter = r.days > 1 && r.dayIndex ? T('dt_counter_s', { unit: T(r.unit === 'night' ? 'dt_unit_night' : 'dt_unit_day'), i: r.dayIndex, n: r.days }) : '';
                rows.push({ key: `dt:${safe(r.source)}:${safe(r.ref)}:${r.date}`, kind: r.own ? 'own' : 'fest', ord: r.own ? 0 : 1, date: r.date, icon: SPARK, color: 'var(--mi-primary)', title: r.name, detail: counter || (r.own ? T('hm_n_own') : (r.days > 1 ? T('hm_n_fest_d', { n: r.days }) : T('hm_n_fest'))), attrs: `data-act="dt-see" data-source="${esc(r.source)}" data-ref="${esc(r.ref)}"` });
            }
        }
        // (h) eventos y notas con fecha de tu Calendario (solo si el servicio está abierto: si no, HM.cal es null y no hay nada que mostrar)
        if (calOn() && Array.isArray(HM.cal)) {
            for (const e of HM.cal) {
                const last = e.endDay && e.endDay > e.day ? e.endDay : e.day;
                if (last < today) continue;
                const date = e.day < today ? today : e.day;
                if (date === today && last === today && (e.endTime || e.time) && (e.endTime || e.time) < nowHm) continue; // el de hoy que ya pasó, ya no cuenta
                const note = e.layer === 'notes';
                rows.push({ key: note ? `note:${safe(e.id)}:${safe(e.itemId)}:${e.day}` : `cal:${safe(e.id)}:${e.day}`, kind: note ? 'note' : 'event', importance: e.importance, ord: 2, date, time: e.time, endTime: e.endTime, allDay: !note && !e.time, icon: note ? (logo('notes') || ICON.cal) : ICON.cal, color: note ? COLOR.notes : COLOR.calendar, title: e.title || T('hm_next_t'), src: svcTitle(note ? 'notes' : 'calendar'), detail: note ? (e.parent || '') : (e.place || ''), attrs: `data-act="home-next-cal" data-day="${esc(date)}"` });
            }
        }
        // (i) «Consejo del día» y «Frase del día» (Daniel, 2026-12-22: «estos son de hoy»): dos renglones más de «Hoy». No importantes de fábrica y al final de su nivel (`tail`); solo el «⋮» de la persona los sube.
        // Los datos los dan mi-tips.js y mi-dates.js con las mismas puertas de siempre (sin el servicio de Consejos, o sin frase de hoy, no hay renglón). Son de hoy: nunca caen en «Atrasado», «Mañana» ni «Lo próximo».
        const di = HM.dayItems || {};
        if (di.tip && di.tip.title) rows.push({ key: `tip:${today}`, kind: 'tip', tail: 1, ord: 8, date: today, noDate: true, icon: BULB, color: COLOR.tips, title: di.tip.title, src: T('hm_r_tip'), attrs: `data-act="tp-home-read" data-id="${esc(String(di.tip.id))}"` });
        if (di.phrase && di.phrase.text) rows.push({ key: `frase:${today}`, kind: 'phrase', tail: 1, ord: 9, date: today, noDate: true, icon: QUOTE, color: 'var(--mi-primary)', title: di.phrase.text, src: T('hm_r_phrase'), attrs: 'data-act="dt-phrase-open"' });
        return rows;
    }
    // Todo lo del Inicio ya clasificado: { now, ag: { late, today, tomorrow, next } } (con la importancia de cada renglón: la que la persona eligió o, si no, la automática)
    function agendaOf(defs) {
        const now = P.nowOf();
        return { now, ag: P.build(agendaRows(defs, now), prio.marks(), now) };
    }
    // ---------- lo PENDIENTE (Daniel, 2026-12-29: «que le picas y aparece la pantalla de confirmación») ----------
    // Una sola cuenta para los tres sitios: el número de cada color del anillo, el aviso de abajo y la hoja. Pendiente = lo atrasado; de «Hoy», lo urgente y lo que tiene algo que hacer; y las facturas por pedir (se pueden pedir hoy aunque venzan después).
    // Lo que la persona marcó «No importante» con el «⋮» ya no cuenta.
    const SVC_OF = { pay: 'finance', valid: 'finance', inv: 'invoices', invite: 'training', trn: 'training', spaces: 'spaces', event: 'calendar', note: 'notes' };
    const DOABLE = ['pay', 'inv', 'valid', 'invite', 'trn', 'spaces', 'note'];
    const svcOfRow = (r) => (r.kind === 'trial' ? r.svc : SVC_OF[r.kind] || ''); // una cita con un aliado no tiene color: cuenta solo en el aviso
    const weightOf = (r) => Math.max(1, Number(r.n) || 1);
    const totalOf = (list) => list.reduce((s, r) => s + weightOf(r), 0);
    function pendingOf(A) {
        if (!A) return [];
        const paused = !!(S.me.finance && S.me.finance.paused);
        return [...A.ag.late, ...A.ag.today.filter((r) => r.level === 'urgent' || DOABLE.includes(r.kind)), ...[...A.ag.tomorrow, ...A.ag.next].filter((r) => r.kind === 'inv')]
            .filter((r) => !(r.manual && r.level === 'low') && !(paused && (r.kind === 'pay' || r.kind === 'valid')) && !(r.kind === 'valid' && HM.fin && HM.fin.plan && !HM.fin.plan.ready));
    }
    const badgesOf = (list) => list.reduce((o, r) => { const svc = svcOfRow(r); if (svc) o[svc] = (o[svc] || 0) + weightOf(r); return o; }, {});
    // lo que la hoja de un servicio pone a confirmar (null = todavía se está leyendo)
    // lo recién pagado desde la hoja se refleja al instante (sin esperar a volver a leer); regresa cómo deshacerlo
    function paidLocal(id, cents) {
        const i = HM.items.findIndex((x) => x.id === id); if (i < 0) return () => {};
        const before = HM.items[i]; const left = before.remainingCents - cents;
        if (left > 0) HM.items[i] = { ...before, remainingCents: left }; else HM.items.splice(i, 1);
        return () => { const j = HM.items.findIndex((x) => x.id === id); if (j >= 0) HM.items[j] = before; else HM.items.splice(i, 0, before); };
    }
    function todoOf(svc) {
        const today = ymdLocal();
        if (svc === 'invoices') {
            if (!HM.invList) return null;
            return HM.invList.rows.map((e) => ({ type: 'inv', key: `inv:${e.id}`, n: 1, id: e.id, merchant: e.merchant || '', cents: e.amountCents, quick: !!e.incomplete, deadline: e.noLimit ? '' : e.deadlineOn, late: !e.noLimit && !!e.deadlineOn && e.deadlineOn < today, bought: e.purchasedOn }));
        }
        if (!HM.defs) return [];
        return pendingOf(agendaOf(HM.defs)).filter((r) => svcOfRow(r) === svc).map((r) => {
            if (r.kind === 'pay') return { type: 'pay', key: r.key, n: 1, id: r.item.id, name: r.item.name, cents: r.item.remainingCents, cur: (HM.fin && HM.fin.cur) || 'MXN', due: r.item.due, late: r.item.due < today };
            if (r.kind === 'valid') return { type: 'valid', key: r.key, n: 1, ...HM.valid, cur: (HM.fin && HM.fin.cur) || 'MXN' };
            return { type: 'row', kind: r.kind, key: r.key, n: weightOf(r), title: r.title, detail: r.detail || '', time: r.time ? H.fmtTime(r.time) : '', late: !!r.late, attrs: r.attrs || '' };
        });
    }
    // El CALENDARIO pinta el mismo ícono que el Inicio (2026-12-22): la importancia que vale de un evento o de una nota con fecha (el «⋮» de la persona > lo que puso al crearlo > la automática, ver mi-prio.js).
    // null = ese renglón no lleva ícono (ya pasó, ya está hecho, o no es un evento ni una nota)
    function levelOfItem(it) {
        if (!it || (it.layer !== 'events' && it.layer !== 'notes') || it.done || it.kind === 'done' || it.kind === 'stepdone' || !it.day) return null;
        const now = P.nowOf(); const today = now.today;
        const hm = `${String(Math.floor(now.min / 60)).padStart(2, '0')}:${String(now.min % 60).padStart(2, '0')}`;
        const last = it.endDay && it.endDay > it.day ? it.endDay : it.day;
        if (last < today) return null;
        const date = it.day < today ? today : it.day; const end = it.endTime || it.time;
        if (date === today && last === today && end && end < hm) return null; // el de hoy que ya pasó, igual que en Inicio
        const note = it.layer === 'notes';
        const key = note ? `note:${safe(it.id)}:${safe(it.itemId)}:${it.day}` : `cal:${safe(it.id)}:${it.day}`;
        const marks = prio.marks();
        const mark = Object.prototype.hasOwnProperty.call(marks, key) && P.LEVELS.includes(marks[key]) ? marks[key] : '';
        const own = P.LEVELS.includes(it.importance) ? it.importance : '';
        return mark || own || P.auto({ key, kind: note ? 'note' : 'event', date, time: it.time || '', allDay: !note && !it.time }, now).level;
    }
    // El Calendario pide aquí las elecciones del «⋮» para pintar el mismo ícono (se leen una vez por minuto); true si cambiaron
    async function warmMarks() { const r = await prio.load(false); return !!(r && r.ok && r.changed); }
    // La línea de abajo del título de cada renglón: de dónde viene · lo que es · el día (si no es hoy ni mañana) · la hora
    function rowSub(r, bucket, now) {
        const parts = [];
        if (r.src) parts.push(esc(r.src));
        if (r.detailHtml) parts.push(r.detailHtml); else if (r.detail) parts.push(esc(r.detail));
        if (!r.noDate && (bucket === 'next' || bucket === 'late')) {
            const d = daysTo(r.date, now.today);
            parts.push(esc(bucket === 'next' && d <= 7 ? `${dateLabel(r.date)} · ${T('hp_rel_days', { n: d })}` : dateLabel(r.date)));
        }
        if (r.time) {
            let s = r.endTime ? `${H.fmtTime(r.time)} – ${H.fmtTime(r.endTime)}` : H.fmtTime(r.time);
            if (bucket === 'today') { const m = P.minutesLeft(r, now); if (m !== null && m <= 0) s += ` (${T('hp_now')})`; else if (m !== null && m < P.RULES.URGENT_MINUTES) s += ` (${rel(m)})`; }
            parts.push(esc(s));
        } else if (r.allDay) parts.push(esc(T('hm_n_allday')));
        return parts.join(' · ');
    }
    const lvCls = (lv) => (lv === 'urgent' ? 'u' : lv === 'important' ? 'i' : 'n');
    const lvTag = (lv) => `<em class="hp-pr ${lvCls(lv)}">${P.ICON[lv]}${esc(T(`hp_lv_${lv}`))}</em>`;
    function agRow(r, bucket, now) {
        const tags = `${bucket === 'late' ? `<em class="hp-lt">${P.ICON.late}${esc(T('hp_late'))}</em>` : ''}${lvTag(r.level)}${r.manual ? `<em class="hp-mn">${P.ICON.pen}${esc(T('hp_manual'))}</em>` : ''}`;
        return `<div class="hp-row"><button type="button" class="hp-main" ${r.attrs || ''}><span class="hm-d" style="--svc:${r.color}">${r.icon || ''}</span><span class="hm-rt"><b>${esc(r.title)}</b><span>${rowSub(r, bucket, now)}</span><span class="hp-tags">${tags}</span></span></button>`
            + `<button type="button" class="hp-dots" data-act="home-prio" data-key="${esc(r.key)}" aria-haspopup="dialog" aria-label="${esc(T('hp_dots_aria', { title: r.title }))}">${P.ICON.dots}</button></div>`;
    }
    const agCard = (rows, bucket, now) => `<div class="hm-card hp-list">${rows.map((r) => agRow(r, bucket, now)).join('')}</div>`;
    // una lista con su tope: hasta `max` renglones (lo Urgente siempre entra) y «Ver N más», que abre el resto ahí mismo
    function capped(sec, rows, max, bucket, now) {
        const c = P.cap(rows, max, false); const open = !!HM.open[sec] && c.hidden > 0;
        const btn = c.hidden > 0 ? `<button type="button" class="hp-more" data-act="home-more" data-sec="${sec}" aria-expanded="${open ? 'true' : 'false'}">${esc(open ? T('hp_less') : T('hp_more', { n: c.hidden }))}</button>` : '';
        return `${agCard(open ? rows : c.shown, bucket, now)}${btn}`;
    }
    const emptyCard = (title, sub, btn) => `<div class="hm-card hm-nonext hp-empty"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}${btn || ''}</div>`;
    // el filtro de «Hoy» se recuerda SOLO durante el día (al día siguiente vuelve a «Todo»)
    function curFlt(today) { const [f, d] = String(H.store.get('homeFlt', '')).split('|'); return d === today && P.LEVELS.includes(f) ? f : 'all'; }
    function hoySection(A) {
        const { now, ag } = A; const flt = curFlt(now.today); const c = P.counts(ag.today); const list = P.filtered(ag.today, flt);
        // El filtro (Daniel, 2026-12-22: «ocupa mucho espacio, deja solo los íconos… con algo diferente para que no se confunda con lo otro» y luego «estos botones están muy anchos»):
        // UNA pastilla gris con cuatro botones de SOLO ÍCONO, del mismo ancho siempre, en la MISMA línea del título «HOY · …», a la derecha. El elegido se rellena con el color de la marca y lleva un aro fino;
        // su nombre sale chiquito debajo del título (solo si no es «Todo»). El número de cada uno va como insignia pegada al ícono. Distinto a propósito de las etiquetas «⊖ No importante» de cada renglón.
        const fl = (f) => `${T(`hp_f_${f}`)}, ${c[f]}`;
        const chips = c.all ? `<div class="hp-flt" role="group" aria-label="${esc(T('hp_f_aria'))}">${P.FILTERS.map((f) => `<button type="button" class="hp-fc f-${f}" data-act="home-flt" data-f="${f}" aria-pressed="${flt === f}" aria-label="${esc(fl(f))}" title="${esc(fl(f))}"><span class="hp-fi">${P.ICON[f]}<em class="hp-fb${c[f] ? '' : ' z'}" aria-hidden="true">${c[f]}</em></span></button>`).join('')}</div>` : '';
        const on = c.all && flt !== 'all' ? `<small class="hp-on">${esc(T(`hp_f_${flt}`))}</small>` : '';
        const head = `<div class="hm-sl hp-sl"><div class="hp-sl-t"><span id="hp-hoy-t">${esc(T('hm_today'))} · ${esc(dateLabel(now.today))}</span>${on}</div>${chips || (HM.nextDone ? `<em>${c.all}</em>` : '')}</div>`;
        let body;
        if (!c.all) body = !HM.nextDone ? `<div class="hm-card hm-skel" aria-hidden="true"><span></span><span></span></div>` : emptyCard(T('hp_none_today'), T('hp_none_today_s'));
        else if (!list.length) { body = emptyCard(T(`hp_nof_${flt}`), T(c.all === 1 ? 'hp_nof_rest1' : 'hp_nof_rest', { n: c.all }), `<button type="button" class="mi-btn ghost hp-all" data-act="home-flt" data-f="all">${esc(T('hp_nof_all'))}</button>`); }
        else {
            body = `${flt !== 'all' ? `<p class="hp-sr" role="status">${esc(T('hp_showing', { n: list.length, t: c.all }))}</p>` : ''}${capped('today', list, P.RULES.HOY_MAX, 'today', now)}`;
        }
        return `<section class="hm-sec hp-hoy" aria-labelledby="hp-hoy-t">${head}${body}</section>`;
    }
    function lateSection(A) {
        const { now, ag } = A; if (!ag.late.length) return '';
        return `<section class="hm-sec hp-late" aria-labelledby="hp-late-t"><div class="hm-sl"><span id="hp-late-t">${P.ICON.late}${esc(T('hp_late'))}</span><em>${ag.late.length}</em></div><p class="hp-late-s">${esc(T('hp_late_s'))}</p>${agCard(ag.late, 'late', now)}</section>`;
    }
    function listSection(sec, id, head, rows, max, bucket, now, empty) {
        const body = rows.length ? capped(sec, rows, max, bucket, now) : empty;
        return `<section id="${id}" class="hm-sec hp-${sec}" aria-labelledby="${id}-t"><div class="hm-sl"><span id="${id}-t">${esc(head)}</span>${bucket === 'next' ? '' : `<em>${rows.length}</em>`}</div>${body}</section>`;
    }
    // Todo el bloque: [Atrasado] + Hoy (con filtro) + Mañana + Lo próximo. Sin nada en ninguna parte, sale el aviso de siempre «No hay nada próximo por ahora» (o los dos renglones apagados mientras llega lo primero).
    function agendaHtml(defs, A) {
        if (!A) return '';
        const { now, ag } = A;
        HM.rowIndex = new Map();
        [['late', ag.late], ['today', ag.today], ['tomorrow', ag.tomorrow], ['next', ag.next]].forEach(([b, rows]) => rows.forEach((r) => HM.rowIndex.set(r.key, { r, bucket: b })));
        HM.sig = P.signature(ag);
        const total = ag.late.length + ag.today.length + ag.tomorrow.length + ag.next.length;
        if (!total) {
            const body = !HM.nextDone ? `<div class="hm-card hm-skel" aria-hidden="true"><span></span><span></span></div>` : `<div class="hm-card hm-nonext"><b>${esc(T('hm_next_none'))}</b><span>${esc(T('hm_next_none_s'))}</span></div>`;
            return `<section id="hm-next" class="hm-sec hm-next" aria-labelledby="hm-next-t"${!HM.nextDone ? ' aria-busy="true"' : ''}><div class="hm-sl"><span id="hm-next-t">${esc(T('hm_next_t'))}</span></div>${body}${soonLine(defs)}</section>`;
        }
        const tom = P.addDays(now.today, 1);
        return `<div id="hm-today" class="hp-grp">${lateSection(A)}${hoySection(A)}</div>`
            + listSection('tomorrow', 'hp-tom', `${T('hm_n_tom')} · ${dateLabel(tom)}`, ag.tomorrow, P.RULES.MANANA_MAX, 'tomorrow', now, emptyCard(T('hp_none_tom'), T('hp_none_tom_s')))
            + `<div id="hm-next" class="hp-nextwrap">${listSection('next', 'hp-next', T('hm_next_t'), ag.next, P.RULES.PROXIMO_MAX, 'next', now, emptyCard(T('hp_none_next'), ''))}${soonLine(defs)}</div>`;
    }
    // Hoy y Mañana cambian a las 12 de la noche de SU hora: un reloj sale a esa hora y vuelve a leer y a pintar. Y una vez por minuto se mira si algo cambió de lugar o de importancia (por ejemplo, una cita que ya está a menos de 3 horas)
    function armTimers() {
        if (HM.midT) window.clearTimeout(HM.midT);
        const n = new Date(); const next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 1);
        HM.midT = window.setTimeout(onNewDay, Math.max(1000, Math.min(next.getTime() - n.getTime(), 2147000000)));
        if (!HM.tickT) HM.tickT = window.setInterval(tick, 60000);
    }
    function stopTimers() { if (HM.midT) window.clearTimeout(HM.midT); if (HM.tickT) window.clearInterval(HM.tickT); HM.midT = 0; HM.tickT = 0; }
    const homeIdle = () => document.visibilityState === 'visible' && S.tab === 'home' && !S.view && !S.modal && !!S.token && !!HM.defs;
    function onNewDay() {
        HM.midT = 0; HM.at = 0;
        load(true).catch(() => { /* se queda con lo que tenía */ }).then(() => { if (homeIdle()) H.render(); else if (S.token) armTimers(); });
    }
    function tick() {
        if (!P || !homeIdle()) return;
        const now = P.nowOf();
        if (HM.day && HM.day !== now.today) { onNewDay(); return; }
        try { if (P.signature(agendaOf(HM.defs).ag) !== HM.sig) H.render(); } catch (e) { /* sin cambios */ }
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && P && HM.day && HM.day !== P.nowOf().today && S.token) onNewDay(); });

    // «Próximamente»: los servicios que aún no abren, como fichas chicas (logo + nombre) en una fila que se desliza; cada una abre su pantalla «Qué es» (mi-soon.js, acción «soon-open»). Las que SGN ocultó del Inicio (S.soonHidden) no salen.
    function soonLine(defs) {
        const hidden = Array.isArray(S.soonHidden) ? S.soonHidden : [];
        const items = ORDER.filter((s) => { const u = me(s); return u && (u.state === 'not_ready' || u.state === 'closed') && !hidden.includes(s); }).map((id) => defs.find((x) => x.id === id)).filter((d) => d && d.title);
        if (!items.length) return '';
        const chip = (d) => `<button type="button" class="hm-soonchip" data-act="soon-open" data-svc="${esc(d.id)}" style="--svc:${COLOR[d.id] || '#4F46E5'}" aria-label="${esc(T('soon_chip_aria', { name: d.title }))}"><span class="hm-soonico" aria-hidden="true">${rawIcon(d.logo)}</span><span>${esc(d.title)}</span></button>`;
        return `<div class="hm-soonrow" role="group" aria-label="${esc(T('soon_label'))}"><span class="hm-soonlbl">${esc(T('soon_label'))}</span><div class="hm-soonchips">${items.map(chip).join('')}</div></div>`;
    }
    // la barra chica que se ve al bajar (ver pin): una cinta con los colores de tus servicios y «Tu Umbral · N de {total}»
    function miniBar() {
        syncOrder();
        const t = tally(); const n = t.on + t.tr;
        return `<button type="button" class="hm-mb" data-act="home-top"${HM.pinned ? '' : ' inert aria-hidden="true"'} aria-label="${esc(T('hm_mb_aria', { n }))}"><span class="hm-mb-rib" style="--n:${Math.max(1, n)}" aria-hidden="true">${ringList().map((svc) => `<i style="--c:${COLOR[svc]}"></i>`).join('')}</span><span class="hm-mb-t">${esc(T(n === 1 ? 'hm_mb1' : 'hm_mb', { n }))}</span><span class="hm-mb-up" aria-hidden="true">${ICON.up}</span></button>`;
    }

    // ---------- «Todavía no lo tienes» (Daniel, 2026-12-28: «ahí mismo constantemente le aparezca ofertas o promociones de los servicios que aún no ha adquirido») ----------
    // Una tarjeta chica bajo el anillo que va cambiando sola (cada 6 s), de a un servicio; se detiene un rato si la persona la toca y no se mueve sola si el aparato pide menos movimiento. La oferta es la real: los días de prueba que da SGN (o «contrátalo» si la prueba ya terminó). Sin precios ni promociones inventadas.
    const offerList = () => ORDER.filter((s) => { const u = me(s); return !!u && !has(s) && !['not_ready', 'closed', 'requested'].includes(u.state) && !!(HM.defs || []).some((d) => d.id === s && d.title); });
    const offerText = (u) => (u.state === 'trial_ended' ? T('hm_of_ended') : u.state === 'contract_ended' ? T('hm_of_cend') : u.state === 'none' && Number(u.trialDays) > 0 ? T('hm_of_try', { n: u.trialDays }) : T('hm_of_try0'));
    function offerBody(list) {
        const at = (((HM.offer || 0) % list.length) + list.length) % list.length; const svc = list[at]; const d = HM.defs.find((x) => x.id === svc);
        const dots = list.length > 1 ? `<span class="hm-of-dots">${list.map((s, i) => `<button type="button" class="hm-of-dot${i === at ? ' on' : ''}" data-act="home-offer-go" data-i="${i}" aria-label="${esc(T('hm_of_dot', { n: i + 1, t: list.length }))}"${i === at ? ' aria-current="true"' : ''} style="--svc:${COLOR[s]}"></button>`).join('')}</span>` : '';
        return `<span class="hm-of-eb">${esc(T('hm_of_eb'))}</span>`
            + `<button type="button" class="hm-of-main" data-act="home-offer" data-svc="${esc(svc)}" style="--svc:${COLOR[svc]}"><span class="hm-of-ico" aria-hidden="true">${rawIcon(d.logo)}</span><span class="hm-of-tx"><b>${esc(d.title)}</b><small>${esc(d.sub || '')}</small><em>${esc(offerText(me(svc)))}</em></span><span class="hm-of-go">${esc(T('hm_of_more'))}${ICON.chev}</span></button>${dots}`;
    }
    function offerCard() {
        const list = offerList(); if (!list.length) return '';
        if (HM.offer === undefined) HM.offer = Math.floor(Math.random() * list.length); // cada quien empieza por uno distinto, para que no salga siempre el mismo
        return `<section class="hm-offer" aria-label="${esc(T('hm_of_aria'))}">${offerBody(list)}</section>`;
    }
    function paintOffer(step) {
        const box = document.querySelector('.hm-offer'); const list = offerList(); if (!box || !list.length) return;
        HM.offer = (HM.offer || 0) + step; box.innerHTML = offerBody(list);
        const m = box.querySelector('.hm-of-main'); if (m && !reducedMotion()) m.classList.add('hm-of-in');
    }
    function armOffer() {
        const box = document.querySelector('.hm-offer');
        if (!box || offerList().length < 2 || reducedMotion()) { if (HM.ofT) window.clearInterval(HM.ofT); HM.ofT = 0; return; }
        if (HM.ofT) return;
        HM.ofT = window.setInterval(() => { const b = document.querySelector('.hm-offer'); if (!b || !homeIdle() || b.contains(document.activeElement) || Date.now() - (HM.ofTouch || 0) < 12000) return; paintOffer(1); }, 6000);
    }
    document.addEventListener('pointerdown', (e) => { if (e.target && e.target.closest && e.target.closest('.hm-offer')) HM.ofTouch = Date.now(); });

    // ---------- la pantalla ----------
    function firstCard(trialDays) {
        return `<section class="hm-sec"><div class="hm-card hm-first"><div class="hm-sl" style="padding:0 0 .5rem"><span>${esc(T('guideTitle'))}</span><em>${esc(T('guideCount', { n: 1 }))}</em></div>
            <ol class="hm-steps"><li class="done"><i>${ICON.check}</i><span>${esc(T('guideS1'))}<span class="mi-sr"> · ${esc(T('guideDone'))}</span></span></li>
                <li><i></i><span><b>${esc(T('hm_st2'))}</b><small>${esc(T('hm_st2b', { n: trialDays }))}</small></span></li>
                <li><i></i><span><b>${esc(T('guideS3'))}</b><small>${esc(T('guideS3b'))}</small></span></li></ol>
            <button type="button" class="mi-btn block" data-act="tab" data-tab="services">${esc(T('hm_first_cta'))}</button>
            <button type="button" class="mi-btn ghost block" data-act="tab" data-tab="allies" data-open-add="1">${esc(T('hm_code'))}</button>
            <button type="button" class="mi-btn ghost block" data-act="personalize">${esc(T('customize'))}</button></div></section>`;
    }
    // cuántos servicios hay en cada estado: activos, en prueba, por activar (disponibles, pedidos o vencidos) y próximamente
    function tally() {
        const t = { on: 0, tr: 0, av: 0, so: 0 };
        ORDER.forEach((svc) => {
            const u = me(svc);
            if (!u) t.av += 1;
            else if (u.state === 'open_all' || u.state === 'contracted') t.on += 1;
            else if (u.state === 'trial') t.tr += 1;
            else if (u.state === 'not_ready' || u.state === 'closed') t.so += 1;
            else t.av += 1;
        });
        return t;
    }
    // El encabezado de la tarjeta según la vista elegida. eye = el ojito
    function topBlock(eye) {
        const v = viewMode(); const t = tally(); const n = t.on + t.tr; // los dos cuadros de arriba (activos + en prueba) siempre suman el número grande
        const tools = `<span class="hv-tools"><button type="button" class="hv-vbtn" data-act="home-view" aria-haspopup="dialog" aria-label="${esc(T('hv_btn'))}">${ICON.views}</button>${eye}</span>`;
        if (v === 'a') {
            return `<div class="hm-top hv-a"><div class="hv-hd"><span class="hv-eb">${esc(T('hv_eb'))}</span><strong class="hv-tt">${esc(T('hm_ov'))}</strong><small class="hv-sub">${esc(T('hm_sub_act'))}</small></div>${tools}`
                + `<div class="hv-cnt"><b>${n}</b><em>${esc(T(n === 1 ? 'hv_act1' : 'hv_act'))}</em></div></div>`;
        }
        if (v === 'c') {
            const parts = [t.on ? T(t.on === 1 ? 'hv_ln_on1' : 'hv_ln_on', { n: t.on }) : '', t.tr ? T('hv_ln_tr', { n: t.tr }) : ''].filter(Boolean);
            return `<div class="hm-top hv-c">${tools}<span class="hv-eb hv-eb2"><span>${esc(T('hm_ov'))}</span><span>${esc(T('hv_eb'))}</span></span><b class="hv-big">${n}</b><span class="hv-lab">${esc(T(n === 1 ? 'hv_act1' : 'hv_act'))}</span>`
                + `<span class="hv-rib" style="--n:${Math.max(1, n)}" aria-hidden="true">${ringList().map((svc) => `<i style="--c:${COLOR[svc]}"></i>`).join('')}</span><span class="hv-line">${esc(parts.join(' · '))}</span></div>`;
        }
        const tiles = [['on', t.on, 'hv_on'], ['tr', t.tr, 'hv_tr']];
        return `<div class="hm-top hv-b"><div class="hv-band"><div class="hv-bt"><span class="hv-eb">${esc(T('hv_eb'))}</span><strong class="hv-tt">${esc(T('hm_ov'))}</strong></div>`
            + `<div class="hv-bn"><b>${n}</b><span>${esc(T(n === 1 ? 'hv_short1' : 'hv_short'))}</span></div>${tools}</div>`
            + `<div class="hv-kpis" style="--n:${tiles.length}">${tiles.map((x) => `<div class="hv-k hv-k-${x[0]}"><b>${x[1]}</b><span>${esc(T(x[2]))}</span></div>`).join('')}</div></div>`;
    }
    const legend = () => `<div class="hm-leg"><span><i class="hm-l-on"></i>${esc(T('hm_leg_on'))}</span><span><i class="hm-l-tr"></i>${esc(T('hm_leg_trial'))}</span></div>`;

    // ctx: { defs (las fichas de Umbral con logo, título, subtítulo y su botón «Abrir»), links (los negocios que se ven), allLinks, avatar, greeting, guide, learn, personalize }
    // La zona «Del día» (Daniel, 2026-12-21): en Inicio (desde 2026-12-22, justo antes de «Lo próximo»; antes iba al final), una región con las tarjetas del día apiladas. Hoy solo trae «Consejo del día» (o su anzuelo, si aún no tiene el servicio); la «Frase del día» (la misma de «Hoy», Daniel 2026-12-22) va debajo. Sin tarjetas no se pinta nada (sin hueco ni parpadeo). También sale cuando la persona aún no tiene ningún servicio: justo ahí es donde el anzuelo de Consejos la lleva a probarlo.
    function daily(ctx) { const cards = (ctx.tips || '') + (ctx.phrase || ''); return cards ? `<div class="hm-daily" role="region" aria-label="${esc(T('hm_daily'))}">${cards}</div>` : ''; }

    function view(ctx) {
        syncOrder();
        const defs = ctx.defs; const hideNow = hidden();
        if (!HM.t0) HM.t0 = Date.now();
        if (!HM.busy && Date.now() - HM.at > 3000) setTimeout(() => { load(true).catch(() => { /* se queda con lo que tenía */ }); }, 0); // al pintar el Inicio con datos de hace más de 3 s (por ejemplo, al volver de anotar un gasto) se leen de nuevo
        const el = (Date.now() - HM.t0) / 1000; const go = el < 2.2; // la animación de entrada solo corre al abrir la app; si se repinta a la mitad, sigue donde iba (no vuelve a empezar)
        const active = ORDER.filter((s) => has(s)); const emptyAll = !ctx.allLinks.length && !ORDER.some((s) => listed(s));
        const eye = `<button type="button" class="hm-eye${hideNow ? ' off' : ''}" data-act="home-eye" aria-pressed="${hideNow}" aria-label="${esc(T(hideNow ? 'hm_show' : 'hm_hide'))}">${hideNow ? ICON.eyeoff : ICON.eye}</button>`;
        HM.defs = defs;
        HM.dayItems = { tip: ctx.tipItem || null, phrase: ctx.phraseItem || null }; // «Consejo del día» y «Frase del día» como renglones de «Hoy» (los lee agendaRows)
        const A = emptyAll ? null : agendaOf(defs); // Hoy · Mañana · Lo próximo, ya con la importancia de cada renglón (mi-prio.js)
        if (A) HM.day = A.now.today;
        // El aviso de abajo dice el MISMO total que suman los números del anillo (Daniel, 2026-12-29); solo sale si hay algo, y se esconde al tocar «Ver» mientras sean los mismos pendientes (si cambian, vuelve a salir)
        const pend = pendingOf(A); const total = totalOf(pend);
        HM.badges = badgesOf(pend);
        HM.dockSig = pend.map((r) => `${r.key}*${weightOf(r)}`).join('|');
        const dock = emptyAll || !total || HM.dockOff === HM.dockSig ? '' : `<button type="button" class="hm-dock" data-act="home-today"><i></i><span>${esc(T(total === 1 ? 'hm_attn1' : 'hm_attn', { n: total }))}</span><em>${esc(T('hm_attn_go'))}${ICON.chev}</em></button>`;
        // El ＋ (anotar sin buscar el servicio) va junto al aviso, y solo si hay algo que anotar
        const plus = !emptyAll && addList(defs).length ? `<button type="button" class="hm-plus" data-act="home-add" aria-haspopup="dialog" aria-label="${esc(T('hm_add_aria'))}">${ICON.plus}</button>` : '';
        const foot = dock || plus ? `<div class="hm-foot">${dock}${plus}</div>` : '';
        if (!emptyAll && S.token) armTimers();
        const trialDays = (me('finance') && me('finance').trialDays) || 30;
        const mid = emptyAll ? `<div><span class="hm-mav">${ctx.avatar}</span><b>${esc(T('hm_mid_0', { t: N }))}</b><small>${esc(T('hm_mid_0s'))}</small></div>` : `<div><span class="hm-mav">${ctx.avatar}</span></div>`; // el centro es solo de tu foto o logo (el «N activos de {total}» sube a la esquina)
        // arriba: «Tu Umbral», «N activos de {total}» y el ojito (el centro del anillo queda solo para la foto o el logo)
        const lines = !emptyAll && !hideNow; // ojito abierto = líneas con nombre y estado; ojito cerrado = círculo limpio y montos escondidos
        // «Tu Umbral» tiene varias vistas en la misma tarjeta (Daniel, 2026-12-16): el anillo y, a la derecha, UNA por cada servicio que ya tienes (con su nombre arriba y lo más importante de ese servicio). Se pasa deslizando, con el botón de abajo o con los puntos.
        const kSvcs = emptyAll ? [] : ORDER.filter((s) => listed(s) && defs.some((d) => d.id === s)); const pager = kSvcs.length > 0;
        HM.n = kSvcs.length; HM.svcs = kSvcs;
        const page = pager ? Math.max(0, Math.min(HM.page, kSvcs.length)) : 0; HM.page = page;
        const anim = HM.anim; HM.anim = ''; // la entrada con deslizamiento solo corre al cambiar de vista, no cuando se repinta por otra causa
        const ringHero = (ln, an) => `<section class="hm-hero ${ln ? 'hm-w-lines' : 'hm-w-clean'}${an ? ` hm-in-${an}` : ''}"${pager ? ' data-pager="1"' : ''} aria-label="${esc(T('hm_ring', { t: emptyAll ? N : active.length }))}">${emptyAll ? `<div class="hm-top"><span class="hm-ov">${esc(T('hm_ov'))}</span></div>` : topBlock(eye)}${ring(defs, emptyAll, el, ln)}<div class="hm-mid">${mid}</div></div><p class="hm-cap">${esc(emptyAll ? T('hm_cap_first', { n: trialDays }) : !active.length ? T('hm_cap_none') : T(ln ? 'hm_cap_lines' : 'hm_cap'))}</p>${emptyAll || ln || !active.length ? '' : legend()}${pager ? pagerBar(0, defs, kSvcs) : ''}</section>`;
        const hero = page > 0 ? numbersCard(defs, kSvcs, page, eye, anim) : ringHero(lines, anim);
        // Para igualar la altura de todas las vistas se miden las de la tarjeta (las dos del anillo y una por servicio) justo después de pintar (ver after)
        HM.probe = pager ? () => { let h = `${ringHero(true, '')}${ringHero(false, '')}`; for (let k = 1; k <= kSvcs.length; k++) h += numbersCard(defs, kSvcs, k, eye, ''); return h; } : null;
        let body = '';
        const dailyCtx = { ...ctx, tips: ctx.tipItem ? '' : ctx.tips, phrase: ctx.phraseItem ? '' : ctx.phrase }; // con renglón en «Hoy», la tarjeta de arriba ya no sale (el anzuelo de Consejos, sin el servicio, sí)
        if (emptyAll) {
            body = firstCard(trialDays);
        } else {
            // Ni «Mis servicios» ni «Puedes agregar» se repiten aquí (Daniel, 2026-12-16): los servicios ya están en la tarjeta de arriba (una vista por servicio, y en las líneas del anillo los que aún no tienes) y en la pestaña Servicios
            body = daily(dailyCtx) // «Del día» (Daniel, 2026-12-22: «primero lo del día, luego lo próximo»): Consejo y Frase van arriba de todo lo demás
                + agendaHtml(defs, A) // «Atrasado», «Hoy», «Mañana» y «Lo próximo» (Daniel, 2026-12-22); «Necesita tu atención» ya no es un bloque aparte: se juntó con «Hoy». «Próximamente: GPS» sigue como una línea chica al final de «Lo próximo»
                + (ctx.links.length || ctx.allLinks.length ? alliesCard(ctx) : '') // «Mis aliados» va debajo de «Hoy»
                + (ctx.learn || '');
        }
        return `<main class="mi-main hm-home${hideNow ? ' hm-hide' : ''}${go ? ' hm-go' : ''}${foot ? ' hm-dockon' : ''}${HM.pinned && !emptyAll ? ' hm-pinned' : ''}" style="--el:${el.toFixed(2)}s">${emptyAll ? '' : miniBar()}${hero}${emptyAll ? '' : offerCard()}${body}${emptyAll ? daily(ctx) : ''}${foot}</main>`; // «Del día» (Daniel, 2026-12-21): la zona de tarjetas del día va debajo de «Necesita tu atención» y antes de «Lo próximo» (desde 2026-12-22; en los primeros pasos, sin servicios, sigue al final antes de la barra fija); ahí cabe «Consejo del día» (mi-tips.js) y, después, otras tarjetas del día apiladas
    }

    // ---------- la hoja al tocar un servicio que ya tiene ----------
    // la hoja para elegir cómo se ve el encabezado de «Tu Umbral»: tres opciones con su dibujito
    const MINI = {
        a: '<svg viewBox="0 0 44 32" aria-hidden="true"><rect x="3" y="4" width="22" height="5" rx="2.5"/><rect x="3" y="11" width="15" height="3" rx="1.5" opacity=".45"/><rect x="3" y="19" width="14" height="9" rx="2.5"/><rect x="20" y="22" width="14" height="3" rx="1.5" opacity=".45"/></svg>',
        b: '<svg viewBox="0 0 44 32" aria-hidden="true"><rect x="2" y="2" width="40" height="12" rx="3.5"/><rect x="2" y="18" width="12" height="10" rx="2.5" opacity=".45"/><rect x="16" y="18" width="12" height="10" rx="2.5" opacity=".45"/><rect x="30" y="18" width="12" height="10" rx="2.5" opacity=".45"/></svg>',
        c: '<svg viewBox="0 0 44 32" aria-hidden="true"><rect x="13" y="3" width="18" height="3" rx="1.5" opacity=".45"/><rect x="10" y="9" width="24" height="11" rx="3"/><rect x="5" y="24" width="34" height="4" rx="2" opacity=".45"/></svg>',
    };
    function viewSheet() {
        syncOrder();
        const cur = viewMode();
        const opt = (v) => `<button type="button" class="hv-opt${cur === v ? ' on' : ''}" data-act="home-view-set" data-v="${v}" role="radio" aria-checked="${cur === v}"${cur === v ? ' data-hm-first' : ''}><span class="hv-mini">${MINI[v]}</span><span class="hv-ot"><b>${esc(T(`hv_${v}`))}</b><small>${esc(T(`hv_${v}_s`))}</small></span><span class="hv-ck" aria-hidden="true">${cur === v ? ICON.check : ''}</span></button>`;
        return `<div class="mi-modal-bg hm-bg" role="presentation"><div class="mi-modal hm-sheet" role="dialog" aria-modal="true" aria-labelledby="hm-sheet-t"><span class="hm-grab" aria-hidden="true"></span><h2 id="hm-sheet-t" class="hm-th">${esc(T('hv_sheet_t'))}</h2><p class="hv-hint">${esc(T('hv_sheet_s'))}</p>`
            + `<div class="hv-opts" role="radiogroup" aria-label="${esc(T('hv_sheet_t'))}">${opt('a')}${opt('b')}${opt('c')}</div><div class="hm-btns"><button type="button" class="mi-btn ghost hm-btn" data-act="home-close">${esc(T('hm_sheet_close'))}</button></div></div></div>`;
    }
    // «¿Qué tan importante es?» (el «⋮» de cada renglón de Hoy · Mañana · Lo próximo): tres opciones y «Volver a automático». Lo que se elige se guarda en el servidor y manda sobre lo que Umbral decide solo.
    function prioSheet(m) {
        const cur = m.mark || m.own || m.auto;
        const lvName = (lv) => T(`hp_lv_${lv}`);
        const opt = (lv) => `<button type="button" class="hv-opt hp-opt${cur === lv ? ' on' : ''}" data-act="home-prio-set" data-lv="${lv}" role="radio" aria-checked="${cur === lv}"${cur === lv ? ' data-hm-first' : ''}${m.busy ? ' disabled' : ''}><span class="hp-oi hp-pr-${lvCls(lv)}">${P.ICON[lv]}</span><span class="hv-ot"><b>${esc(lvName(lv))}</b><small>${esc(T(`hp_lvs_${lv}`))}</small></span><span class="hv-ck" aria-hidden="true">${cur === lv ? ICON.check : ''}</span></button>`;
        // de dónde viene la que vale: la cambiaste tú (⋮) > la pusiste al crearla > la puso Umbral
        const status = m.mark ? T('hp_src_mark', { level: lvName(m.mark) }) : m.own ? T('hp_src_own', { level: lvName(m.own) }) : T('hp_src_auto', { level: lvName(m.auto), why: T(`hp_why_${m.why}`) });
        const err = m.err ? `<p class="mi-err" role="alert">${esc(T(m.err === 'DEMO_LIMIT' ? 'hp_demo' : 'hp_err'))}</p>` : '';
        return `<div class="mi-modal-bg hm-bg" role="presentation"><div class="mi-modal hm-sheet" role="dialog" aria-modal="true" aria-labelledby="hm-sheet-t"><span class="hm-grab" aria-hidden="true"></span><h2 id="hm-sheet-t" class="hm-th">${esc(T('hp_sheet_t'))}</h2><p class="hv-hint"><b>${esc(m.title)}</b></p>`
            + `<div class="hv-opts" role="radiogroup" aria-label="${esc(T('hp_sheet_t'))}">${opt('urgent')}${opt('important')}${opt('low')}</div>`
            + `<p class="hv-hint hp-status" role="status">${m.busy ? esc(T('hp_saving')) : esc(status)}</p>${err}`
            + `<div class="hm-btns">${m.mark ? `<button type="button" class="mi-btn ghost hm-btn" data-act="home-prio-auto"${m.busy ? ' disabled' : ''}>${esc(T(m.own ? 'hp_back_own' : 'hp_auto'))}</button>` : ''}<button type="button" class="mi-btn hm-btn" data-act="home-close">${esc(T('hp_done'))}</button></div></div></div>`;
    }
    // «¿Qué anotas?» (el ＋): solo los servicios que la persona tiene y que saben anotar algo
    const addList = (defs) => ORDER.filter((s) => listed(s) && (defs || []).some((d) => d.id === s && d.title) && !!quickOf(s));
    const ADD_WORD = ['finance', 'checador', 'invoices', 'calendar', 'notes', 'mercadito', 'connect', 'library', 'analysis']; // lo demás se llama como su servicio
    function addSheet() {
        const defs = HM.defs || H.defs(); const list = addList(defs);
        const tile = (svc, i) => { const d = defs.find((x) => x.id === svc); return `<button type="button" class="hm-at" data-act="home-add-go" data-svc="${svc}" style="--svc:${COLOR[svc]}"${i ? '' : ' data-hm-first'}><i aria-hidden="true">${rawIcon(d.logo)}</i><span>${esc(ADD_WORD.includes(svc) ? T(`hm_add_${svc}`) : d.title)}</span></button>`; };
        return `<div class="mi-modal-bg hm-bg" role="presentation"><div class="mi-modal hm-sheet" role="dialog" aria-modal="true" aria-labelledby="hm-sheet-t"><span class="hm-grab" aria-hidden="true"></span><h2 id="hm-sheet-t" class="hm-th">${esc(T('hm_add_t'))}</h2>`
            + `<div class="hm-addgrid${list.length > 4 ? ' three' : ''}">${list.map(tile).join('')}</div><div class="hm-btns"><button type="button" class="mi-btn ghost hm-btn" data-act="home-close">${esc(T('hm_sheet_close'))}</button></div></div></div>`;
    }
    function modal(m) {
        syncOrder();
        if (m.type === 'home-prio') return prioSheet(m);
        if (m.type === 'home-view') return viewSheet();
        if (m.type === 'home-add') return addSheet();
        const d = H.defs().find((x) => x.id === m.svc); const u = me(m.svc);
        if (!d || !u) return '';
        const sh = sheetKit(); return sh ? sh.modal(m, d, u) : '';
    }
    // La hoja de cada servicio vive en mi-sheet.js (dos vistas y un icono para cambiar); aquí se le pasan los datos ya leídos. Se arma la primera vez que se abre.
    let SH = null;
    const sheetKit = () => {
        if (SH || !window.MiSheet) return SH;
        SH = window.MiSheet({
            H, S, T, esc, HM, amt, money, hidden, monthName, shortDate, metricOf, pillCls, pillText, goAct, goSvc, has, hmWords, ckQuick,
            todo: todoOf, loadInvList, canAdd: (svc) => !!quickOf(svc), paid: paidLocal,
            color: (svc) => COLOR[svc],
            reload: () => { HM.at = 0; HM.again = HM.busy; load(true).catch(() => { /* se queda con lo que tenía */ }); },
        });
        return SH;
    };
    // de «data-act="svc-open" data-svc="opp"» a lo que hay que «apretar»
    const goAct = (attrs) => { const m = /data-act="([^"]+)"/.exec(attrs || ''); return m ? m[1] : ''; };
    const goSvc = (attrs) => { const m = /data-svc="([^"]+)"/.exec(attrs || ''); return m ? m[1] : ''; };
    const backToViewBtn = () => { const b = document.querySelector('.hv-vbtn'); if (b) b.focus(); }; // al cerrar la hoja de vistas, el foco vuelve al icono que la abrió
    // El Inicio se vuelve a pintar solo (se lee de nuevo cada pocos segundos): el botón que la persona acaba de tocar conserva el foco unos segundos, para no perder el lugar con el teclado o el lector de pantalla
    const keepFocus = (find) => { HM.keep = { find, until: Date.now() + 4000 }; const e = find(); if (e) e.focus({ preventScroll: true }); };
    const backToDots = (key) => { if (key) keepFocus(() => [...document.querySelectorAll('.hp-dots')].find((x) => x.dataset.key === key)); };
    const closeSheet = () => { const wasView = !!(S.modal && S.modal.type === 'home-view'); const wasAdd = !!(S.modal && S.modal.type === 'home-add'); const prioKey = S.modal && S.modal.type === 'home-prio' ? S.modal.key : ''; S.modal = null; H.render(); if (wasView) backToViewBtn(); else if (wasAdd) keepFocus(() => document.querySelector('.hm-plus')); else if (prioKey) backToDots(prioKey); };
    // La hoja rápida del Checador (Daniel, 2026-12-23: «Me gusta hazlo!»): ver si ya checó, checar ahí mismo (lo pinta mi-chk.js en .hm-cks-slot) y entrar directo a «Análisis» o a «Mis checadas»
    const ckQuick = () => { const c = H.chk && H.chk(); return c && c.quick && c.quick.ready() ? c.quick : null; };
    function focus() {
        const slot = document.querySelector('.hm-cks-slot'); const q = slot && ckQuick(); if (q) q.slot(slot, S.modal, () => { HM.at = 0; load(true).catch(() => { /* se queda con lo que tenía */ }); });
        if (SH && SH.focus()) return;
        const dlg = document.querySelector('.hm-sheet'); if (!dlg) return; const f = dlg.querySelector('[data-hm-first]') || dlg.querySelector('button'); if (f && !dlg.contains(document.activeElement)) f.focus({ preventScroll: true });
    }
    // la hoja del Checador también se cierra deslizando hacia abajo desde su parte de arriba
    let drag = null;
    const dragEnd = (close) => { if (!drag) return; const d = drag; drag = null; d.el.style.transform = ''; if (close && d.dy > 70 && S.modal && S.modal.type === 'home-svc') closeSheet(); };
    document.addEventListener('pointerdown', (e) => { const t = e.target && e.target.closest ? e.target.closest('.hm-cks-top') : null; drag = t && !e.target.closest('button') ? { y: e.clientY, dy: 0, el: t.closest('.hm-sheet') } : null; });
    document.addEventListener('pointermove', (e) => { if (!drag) return; drag.dy = Math.max(0, e.clientY - drag.y); drag.el.style.transform = drag.dy ? `translateY(${drag.dy}px)` : ''; });
    document.addEventListener('pointerup', () => dragEnd(true));
    document.addEventListener('pointercancel', () => dragEnd(false));

    // cambia de vista en la tarjeta de arriba: 0 = el anillo, 1…n = un servicio. Si el foco estaba en el botón que se tocó, pasa al botón equivalente de la vista nueva (el de «siguiente» si lo hay, si no el punto de esa vista).
    function goPage(n, keepFocus) {
        n = Math.max(0, Math.min(HM.n, n));
        if (HM.page === n) return;
        HM.anim = n > HM.page ? 'r' : 'l'; HM.page = n; H.render();
        if (keepFocus) setTimeout(() => { const b = document.querySelector('.hm-hero .hm-cn.on'); if (b) b.focus({ preventScroll: true }); }, 0);
    }
    // deslizar la tarjeta: a la izquierda → la vista siguiente; a la derecha → la anterior. Solo en la tarjeta que trae data-pager (hay al menos un servicio con vista).
    let swipe = null; let swipedAt = 0;
    document.addEventListener('pointerdown', (event) => {
        const hero = event.target && event.target.closest ? event.target.closest('.hm-hero[data-pager]') : null;
        swipe = hero && event.isPrimary !== false && !event.target.closest('.hm-stripw') ? { x: event.clientX, y: event.clientY } : null; // deslizar la tira de íconos solo la mueve a ella; no cambia de vista
    });
    document.addEventListener('pointercancel', () => { swipe = null; });
    document.addEventListener('pointerup', (event) => {
        if (!swipe) return;
        const dx = event.clientX - swipe.x; const dy = event.clientY - swipe.y; swipe = null;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        if (S.tab !== 'home' || S.view || S.modal) return;
        swipedAt = Date.now(); goPage(HM.page + (dx < 0 ? 1 : -1), false);
    });
    document.addEventListener('click', (event) => { if (Date.now() - swipedAt < 350) { event.stopPropagation(); event.preventDefault(); } }, true); // lo que se desliza no cuenta como toque (no abre el servicio donde terminó el dedo)
    document.addEventListener('keydown', (event) => {
        if ((event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') || S.modal || S.view) return;
        const t = event.target; const hero = t && t.closest ? t.closest('.hm-hero[data-pager]') : null;
        if (!hero) return;
        event.preventDefault(); goPage(HM.page + (event.key === 'ArrowRight' ? 1 : -1), 'key');
    });

    async function click(act, el) {
        syncOrder();
        switch (act) {
            case 'home-eye': HM.hide = !hidden(); H.store.set('homeHide', HM.hide ? '1' : '0'); H.render(); break;
            case 'home-page': goPage(Number(el.dataset.page) || 0, document.activeElement === el ? 'dot' : ''); break;
            case 'home-strip': { // la flecha de la tira: avanza (o regresa) casi una pantalla de íconos
                const strip = el.closest('.hm-stripw') && el.closest('.hm-stripw').querySelector('.hm-strip'); if (!strip) break;
                strip.scrollBy({ left: (Number(el.dataset.dir) || 1) * strip.clientWidth * 0.8, behavior: reducedMotion() ? 'auto' : 'smooth' }); break;
            }
            case 'home-top': window.scrollTo({ top: 0, behavior: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); break;
            case 'home-today': { HM.dockOff = HM.dockSig; const dk = document.querySelector('.hm-dock'); if (dk) dk.hidden = true;
                // baja a «Hoy»; si lo único pendiente está más abajo (una factura que vence después), baja hasta su renglón
                const keys = new Set(pendingOf(HM.defs ? agendaOf(HM.defs) : null).map((r) => r.key)); const dots = [...document.querySelectorAll('.hp-dots')].filter((x) => keys.has(x.dataset.key));
                const t = document.getElementById('hm-today'); const to = t && dots.some((x) => t.contains(x)) ? t : dots[0] ? dots[0].closest('.hp-row') : t;
                if (to) to.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: to === t ? 'start' : 'center' }); break; }
            case 'home-seg': {
                const svc = el.dataset.svc; const u = me(svc);
                if (u && listed(svc)) { // con algo pendiente, primero eso (se confirma ahí mismo); sin pendientes, la hoja de siempre
                    const todo = !!(HM.badges && HM.badges[svc]);
                    S.modal = { type: 'home-svc', svc, todo };
                    if (todo && svc === 'invoices') { HM.invList = undefined; loadInvList(); }
                    H.render(); if (!HM.at || Date.now() - HM.at > 10000) load(true);
                } else if (H.um) H.um.click('um-info', el);
                break;
            }
            case 'home-add': S.modal = { type: 'home-add' }; H.render(); break;
            case 'home-add-go': { const q = quickOf(el.dataset.svc); S.modal = null; H.render(); if (q) q(); break; }
            case 'home-offer': { if (H.um) H.um.click('um-info', el); break; } // la misma hoja «qué es» de Servicios, con su prueba o contrato
            case 'home-offer-go': { HM.ofTouch = Date.now(); paintOffer((Number(el.dataset.i) || 0) - (((HM.offer || 0) % Math.max(1, offerList().length)) + Math.max(1, offerList().length)) % Math.max(1, offerList().length)); const on = document.querySelector('.hm-of-dot.on'); if (on) on.focus({ preventScroll: true }); break; }
            case 'home-next-cal': { const C = H.cal && H.cal(); if (C && C.openDay) C.openDay(el.dataset.day); else H.press('cal-open'); break; } // una fila de «Lo próximo»: ese día en el Calendario
            case 'home-flt': { // el filtro de «Hoy»: Todo · Urgente · Importante · No importante (solo vale por hoy)
                const f = el.dataset.f; const today = P.nowOf().today;
                H.store.set('homeFlt', P.LEVELS.includes(f) ? `${f}|${today}` : ''); H.render();
                const want = P.LEVELS.includes(f) ? f : 'all'; keepFocus(() => [...document.querySelectorAll('.hp-fc')].find((x) => x.dataset.f === want));
                break;
            }
            case 'home-more': { const sec = el.dataset.sec; if (sec in HM.open) { HM.open[sec] = !HM.open[sec]; H.render(); keepFocus(() => [...document.querySelectorAll('.hp-more')].find((x) => x.dataset.sec === sec)); } break; }
            case 'home-prio': { // el «⋮» de un renglón
                const hit = HM.rowIndex.get(el.dataset.key); if (!hit) break;
                HM.keep = null;
                S.modal = { type: 'home-prio', key: hit.r.key, title: hit.r.title, auto: hit.r.auto, why: hit.r.why, own: P.LEVELS.includes(hit.r.importance) ? hit.r.importance : '', mark: hit.r.manual ? hit.r.level : '', err: '', busy: false }; H.render(); break;
            }
            case 'home-prio-set': case 'home-prio-auto': {
                const m = S.modal; if (!m || m.type !== 'home-prio' || m.busy) break;
                const lv = act === 'home-prio-auto' ? '' : el.dataset.lv; if (lv && !P.LEVELS.includes(lv)) break;
                if (lv === m.mark) break;
                const before = m.mark; m.mark = lv; m.err = ''; m.busy = true; H.render(); // se ve al instante; si el servidor no lo guarda, regresa
                const code = await prio.set(m.key, lv);
                if (S.modal !== m) break; // mientras tanto cerró la hoja o salió de la sesión
                m.busy = false;
                if (code === 'SESSION') break;
                if (code) { m.mark = before; m.err = code; }
                H.render();
                const nb = document.querySelector('.hm-sheet [data-hm-first]') || document.querySelector('.hm-sheet button'); if (nb) nb.focus({ preventScroll: true });
                break;
            }
            case 'home-view': S.modal = { type: 'home-view' }; H.render(); break;
            case 'home-view-set': { const v = el.dataset.v; if (VIEWS.includes(v)) { HM.view = v; H.store.set('homeView', v); } S.modal = null; H.render(); backToViewBtn(); break; }
            case 'home-close': closeSheet(); break;
            case 'home-ir': { const d = H.defs().find((x) => x.id === el.dataset.svc); if (!d || !d.openAttrs) break; const gs = goSvc(d.openAttrs); S.modal = null; H.press(goAct(d.openAttrs), gs ? { svc: gs } : {}); break; }
            case 'home-quick': { const q = quickOf(el.dataset.svc); if (q) q(); break; }
            case 'home-start': HM.at = 0; H.press('fin-start'); break; // al volver, la tarjeta se lee otra vez
            case 'home-res-kind': if (RES) RES.setKind(el.dataset.value); H.render(); break;
            case 'home-ck-f': { HM.ckF = el.dataset.v; H.store.set('homeCkF', HM.ckF); H.render(); const b = document.querySelector(`.hm-ck-flt [data-v="${HM.ckF}"]`); if (b) b.focus({ preventScroll: true }); break; }
            case 'home-ck': { const q = ckQuick(); const tab = el.dataset.tab === 'log' ? 'log' : 'sum'; S.modal = null; if (q) await q.open(tab); break; }
            case 'home-go': { const go = el.dataset.go; const gs = el.dataset.gsvc; S.modal = null; H.press(go, gs ? { svc: gs } : {}); break; }
            case 'home-q-biz': S.modal = null; H.press('tab', { tab: 'allies', openAdd: '1' }); break; // «Agregar un aliado» vive en la pestaña Aliados
            default: if (/^home-sh-/.test(act) && SH && S.modal && S.modal.type === 'home-svc') SH.click(act, el); break;
        }
    }
    const input = (event) => !!(SH && S.modal && S.modal.type === 'home-svc' && SH.input(event));
    const submit = () => { if (SH && S.modal && S.modal.type === 'home-svc') SH.submit(); };
    // Tab no se sale de la hoja mientras está abierta (Esc la cierra, como a todas, en mi-app.js)
    document.addEventListener('keydown', (event) => {
        if (!S.modal || !['home-svc', 'home-view', 'home-prio', 'home-add'].includes(S.modal.type)) return;
        if (event.key === 'Escape' && S.modal.type === 'home-add') { closeSheet(); return; } // la del ＋ regresa el foco a su botón (esta escucha corre antes que la general)
        if (event.key !== 'Tab') return;
        const dlg = document.querySelector('.hm-sheet'); if (!dlg) return;
        const items = [...dlg.querySelectorAll('button:not([disabled]), input:not([disabled])')].filter((x) => !x.closest('[inert]')); if (!items.length) return;
        const first = items[0]; const last = items[items.length - 1];
        if (!dlg.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    // Daniel, 2026-12-17: «quitar Inicio y subir lo de Hola, Dani». El saludo (con la foto) vive en la barra de arriba de Inicio: mi-app.js lo pide aquí.
    function hello(ctx) {
        return { title: `<strong class="mi-greet" data-bind="greeting" style="--gn:${Array.from(String(ctx.greeting)).length}">${esc(ctx.greeting)}</strong>` };
    }
    // Daniel, 2026-12-21: «dar clic en el nombre (abajo, «Inicio») para que se actualice Inicio». Tocar «Inicio» en la barra de abajo regresa al resumen (el anillo), sube al principio y vuelve a leer los datos, estés donde estés (en la ficha de un servicio, abajo en la pantalla o en otra pestaña).
    function toRing() { HM.anim = HM.page > 0 ? 'l' : ''; HM.page = 0; HM.dockOff = ''; HM.at = 0; }
    return { view, hello, modal, click, input, submit, focus, load, reset, after, toRing, levelOfItem, warmMarks };
};
})();
