// «Mi cartera» (App 2) · UMBRAL: la pantalla «Servicios», «Probar mes de prueba» / «Contratar» y la hoja de cada servicio (Daniel, 2026-12-15; la pantalla se rehízo el 2026-12-25).
//   · SERVICIOS A LA VISTA (Daniel, 2026-12-25): todos en cuatro grupos (cuadrícula o lista, a elección), buscador por lo que se quiere hacer, filtros y arriba solo lo que pide algo (el comprobante).
//     Tocar uno abre su hoja con UN botón principal («Abrir» o «Probar mes de prueba»; si la prueba ya se usó, «Contratar»), «Conocer el servicio» y «Que me contacten». Aquí no se paga ni se guardan tarjetas.
//     Los que aún no abren se ven en gris y llevan a su pantalla «Qué es».
//   · «Conocer» (y el «i» de Inicio) abre LA HISTORIA del servicio: láminas a pantalla completa que avanzan solas (qué es, así funciona, qué puedes hacer, Ojo y los botones de siempre). Solo cuenta lo que el servicio YA hace; con «reducir movimiento» no avanza sola.
//     Los textos están aquí (um_about_*) y solo cuentan lo que el servicio YA hace; de Conecta y GPS solo se dice que todavía no están listos.
//   · La hoja de cobro: plan, precio al mes (hasta que SGN lo capture dice «Sin definir»), días de prueba o «cómo se paga» (lo escribe SGN en la Web), tres pasos de lo que va a pasar y el botón de confirmar.
//     SGN no cobra ni guarda tarjetas aquí: «Contratar» solo manda una SOLICITUD que el equipo de SGN confirma a mano. Al enviarla, la persona pasa a la hoja de PAGO de mi-pay.js (cuenta de depósito, concepto y comprobante);
//     las fichas traen los botones para volver a ella (Ver cómo pagar, Ver mi comprobante, Subir otro comprobante). La hoja es una columna: cuerpo con desplazamiento y pie fijo (en el iPhone el pie «sticky» recortaba el contenido).
//   · La prueba se abre DE VERDAD (el servidor la reconoce como puerta del servicio) y vale UNA sola vez por servicio; al terminar el servicio se cierra sin borrar nada y «Mis datos» sigue funcionando.
//   · «Que me contacten» (Daniel, 2026-12-16): un enlace en cada servicio listo que aún no se usa; abre una hoja donde la persona deja sus datos de contacto (nombre y celular ya están en su cuenta; correo y horario opcionales) y ACEPTA que SGN la contacte.
//     Sin esa aceptación no se envía nada. Después ve el estado de su solicitud, puede cambiar sus datos o retirarla (se borran su correo y su horario). Lo recibe el equipo de SGN en Web › UMBRAL › Prospectos; aquí no se paga nada.
// mi-umbral.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, la sección sale vacía).
(function () {
const TXT = {
    es: {
        um_q_ph: 'Buscar: gasto, horario…', um_q_label: 'Buscar un servicio', um_q_clear: 'Borrar la búsqueda', um_v_label: 'Cómo verlos', um_v_grid: 'Cuadrícula', um_v_list: 'Lista', um_f_soon: 'Próximamente',
        um_gr_money: 'Tu dinero', um_gr_work: 'Tu trabajo', um_gr_day: 'Tu día', um_gr_others: 'Con otros', um_s_finance: 'Finanzas', um_s_library: 'Biblioteca', um_s_advance: 'Adelanto',
        um_found1: '1 servicio', um_found: '{n} servicios', um_none_h: 'No encontré «{q}»', um_none: 'Prueba con otra palabra, como «gasto» u «horario».', um_att_receipt: 'Falta tu comprobante', um_att_go: 'Subir', um_days_short: '{n} d',
        um_k_finance: 'Anotar un gasto o un ingreso|Hacer tu presupuesto|Poner una meta|Llevar tus deudas y préstamos', um_w_finance: 'dinero ahorro cuentas gastos ingresos inversiones',
        um_k_invoices: 'Anotar un gasto y pedir su factura|Guardar tus RFC|Tener tus facturas juntas', um_w_invoices: 'factura sat rfc ticket recibo impuestos',
        um_k_loans: 'Pedir un préstamo pequeño|Ver el costo total antes de aceptar|Seguir tus cuotas', um_w_loans: 'dinero crédito prestado deuda',
        um_k_invest: 'Conocer oportunidades de inversión|Avisar que te interesa una oferta', um_w_invest: 'invertir inversiones rendimiento dinero ahorro',
        um_k_advance: 'Pedir un adelanto de tu quincena', um_w_advance: 'dinero nómina sueldo',
        um_k_checador: 'Checar tu entrada y tu salida|Poner tu jornada y tu horario|Ver tu tiempo extra', um_w_checador: 'horas trabajo descanso asistencia comida reloj',
        um_k_training: 'Armar un plan de capacitación|Tomar un plan y su prueba|Ver el avance de cada persona', um_w_training: 'curso aprender examen calificación escuela',
        um_k_analysis: 'Convertir un Excel en reporte|Ver gráficos de tus datos|Compartir un reporte', um_w_analysis: 'excel csv gráfica datos análisis cifras',
        um_k_library: 'Abrir lo que te comparten|Guardar una copia de lo compartido', um_w_library: 'archivos documentos reportes biblioteca',
        um_k_calendar: 'Anotar un evento o una cita|Ver lo que viene|Juntar las fechas de tus notas', um_w_calendar: 'fecha agenda recordatorio mes día',
        um_k_notes: 'Escribir una nota|Hacer una lista de pendientes|Ordenar por categorías', um_w_notes: 'apunte tarea idea',
        um_k_tips: 'Leer el consejo del día|Guardar consejos', um_w_tips: 'ayuda casa trabajo cómo hacer',
        um_k_frases: 'Leer la frase del día|Buscar poemas y frases', um_w_frases: 'poesía poema autor',
        um_k_spaces: 'Llevar gastos con tu pareja o grupo|Fijar metas en grupo', um_w_spaces: 'espacios equipo compartir familia dinero',
        um_k_connect: 'Mandar mensajes dentro de Umbral', um_w_connect: 'chat conversación hablar escribir',
        um_k_mercadito: 'Publicar algo para vender o cambiar', um_w_mercadito: 'venta comprar usado trueque',
        um_k_gps: 'Ubicación dentro de Umbral', um_w_gps: 'mapa localización dónde',
        um_try: 'Probar mes de prueba', um_sub: 'Contratar', um_info: 'Qué es este servicio',
        
        um_g_active: 'Activos', um_g_avail: 'Disponibles', um_g_soon: 'Próximamente', um_g_closed: 'Cerrados por ahora',
        um_p_trial: 'En prueba', um_p_left: 'Quedan {n} días', um_p_left1: 'Queda {n} día', um_p_contracted: 'Contratado', um_p_until: 'hasta {date}', um_p_open: 'Abierto para todas', um_p_contract_ended: 'Contrato vencido', um_p_ended_on: 'el {date}', um_p_soon: 'Próximamente',
        um_note_req: 'El equipo de SGN la está revisando.', um_note_req_trial: 'Pediste contratar: el equipo de SGN lo está revisando.',
        um_st_open_all: 'Abierto para todas las personas', um_st_trial: 'Prueba: quedan {n} días', um_st_trial1: 'Prueba: queda {n} día', um_st_contracted: 'Contratado hasta {date}', um_st_requested: 'Solicitud enviada',
        um_st_trial_ended: 'Prueba terminada', um_st_contract_ended: 'Contrato vencido el {date}', um_st_rejected: 'Solicitud no aceptada', um_st_closed: 'Cerrado por ahora', um_st_none: 'Prueba de {n} días', um_st_not_ready: 'Todavía no está listo',
        um_sheet_try: 'Probar mes de prueba', um_sheet_sub: 'Contratar', um_sheet_info: 'Conocer el servicio', um_sheet_close: 'Cerrar', um_sheet_loading: 'Cargando…', um_sheet_err: 'No pudimos cargar los datos de cobro. Intenta de nuevo.', um_retry: 'Intentar de nuevo',
        um_a_what: 'Qué es', um_a_do: 'Qué puedes hacer', um_a_note: 'Ojo',
        um_plan: 'Plan', um_price: 'Precio al mes', um_price_undef: 'Sin definir', um_price_month: '{price} al mes', um_trial_days: 'Días de prueba', um_days: '{n} días', um_how: 'Cómo se paga', um_how_undef: 'Por definir', um_status: 'Tu estado',
        um_nocard: 'SGN no cobra ni guarda tarjetas aquí. Solo lleva el registro de quién probó o pidió contratar, y cuándo.',
        um_btn_start: 'Empezar mi mes de prueba', um_btn_request: 'Solicitar contratación', um_busy: 'Un momento…',
        um_s_t1_h: 'Hoy', um_s_t1: 'Empieza tu mes de prueba y se abre el servicio.', um_s_t2_h: 'Al día {n}', um_s_t2: 'El servicio se cierra solo. No se cobra nada.', um_s_t3_h: 'Siempre', um_s_t3: 'Tus datos se conservan: puedes descargarlos o borrarlos desde «Mis datos».',
        um_s_r1_h: 'Hoy', um_s_r1: 'Envías tu solicitud. Esto no cobra nada.', um_s_r2_h: 'Después', um_s_r2: 'Te mostramos la cuenta para pagar desde tu banco y subes tu comprobante.', um_s_r3_h: 'Confirmada', um_s_r3: 'El equipo de SGN lo revisa y verás «Contratado» con la fecha hasta la que tienes el servicio.',
        um_not_ready: 'Este servicio todavía no está listo.', um_trial_used: 'Ya usaste tu mes de prueba de este servicio. Solo se puede una vez.', um_req_pending: 'Ya enviaste tu solicitud. El equipo de SGN la está revisando.',
        um_req_done: 'Listo: enviamos tu solicitud. Cuando el equipo de SGN la confirme, aquí verás «Contratado».', um_trial_done: 'Tu prueba empezó: tienes {n} días.', um_req_toast: 'Solicitud enviada.',
        um_has_access: 'Ya tienes acceso a este servicio.', um_closed_note: 'Este servicio está cerrado por ahora.',
        um_about_finance_w: 'Tu espacio privado para llevar tu dinero: lo que entra, lo que sale y a dónde va. Solo tú lo ves.',
        um_about_finance_1: 'Anota tus ingresos y egresos y míralos por categoría y por mes.', um_about_finance_2: 'Fija un presupuesto y metas, y ve cómo vas.', um_about_finance_3: 'Lleva al día tus deudas, tus inversiones y tus préstamos.',
        um_about_finance_n: 'No se conecta a tu banco ni guarda números de tarjeta: solo anotas montos.',
        um_about_invoices_w: 'Te ayuda a no perder tus facturas: anotas cada gasto y no se te pasa pedir su factura a tiempo.',
        um_about_invoices_1: 'Anota los gastos que quieres facturar.', um_about_invoices_2: 'Guarda tus RFC para tenerlos a la mano.', um_about_invoices_3: 'Ten tus facturas en un solo lugar.',
        um_about_connect_w: 'Mensajes dentro de Umbral. Todavía lo estamos preparando y por ahora no se puede usar.',
        um_about_gps_w: 'Ubicación dentro de Umbral. Todavía lo estamos preparando y por ahora no se puede usar.',
        um_about_mercadito_w: 'Publica con foto lo que ya no quieres, con su precio o como cambio, y mándalo por un enlace privado a quien tú elijas. SGN nunca mueve tu dinero.',
        um_about_library_w: 'Lo que te comparten negocios y personas, en un solo lugar. Con un solo acceso abres todo.',
        um_about_library_1: 'Abre los reportes y archivos que te comparten.', um_about_library_2: 'Guarda una copia cuando quien comparte lo permita.', um_about_library_3: 'Si además contratas tu espacio, sube tus archivos y compártelos.',
        um_about_library_n: 'Lo que te comparten no ocupa tu espacio. Antes de activar tu acceso solo ves quién te compartió y el nombre.',
        um_about_analysis_w: 'Convierte una hoja de Excel o CSV en un reporte con sus cifras y su gráfico.',
        um_about_analysis_1: 'Sube tu hoja y elige por qué agrupar y qué sumar.', um_about_analysis_2: 'Mira el total, los grupos y el gráfico.', um_about_analysis_3: 'Compártelo con una liga o un código QR, solo para ver.',
        um_about_analysis_n: 'Tus reportes solo los ve quien tú invitas. Puedes descargar o borrar tus datos cuando quieras.',
        um_about_storage_w: 'Espacio propio para guardar tus archivos en Umbral y compartirlos con quien tú elijas.',
        um_about_storage_1: 'Sube tus archivos y tenlos a la mano.', um_about_storage_2: 'Compártelos con una liga o un código QR.',
        um_about_storage_n: 'Quien los recibe usa su propio acceso; lo que compartes solo ocupa tu espacio.',
        um_about_invest_w: 'Un lugar para conocer oportunidades de inversión que publican emisores. Aquí solo ves información.',
        um_about_invest_1: 'Mira de cada oferta el monto mínimo, el plazo, el rendimiento objetivo y el riesgo.', um_about_invest_2: 'Avisa que te interesa una oferta.', um_about_invest_3: 'Sigue en qué va tu interés.',
        um_about_invest_n: 'El dinero no pasa por esta app: el emisor te contacta y el contrato se firma con él. El rendimiento es objetivo, no garantizado; puedes perder parte o todo tu dinero. No es asesoría financiera ni de inversión.',
        um_about_loans_w: 'Pide un préstamo pequeño a un prestamista autorizado que es aliado de SGN.',
        um_about_loans_1: 'Mira cuánto podrías pedir según tu nivel y los ingresos que has registrado.', um_about_loans_2: 'Ve el costo total antes de aceptar: tú decides.', um_about_loans_3: 'Sigue tu pedido y tus cuotas. Tú decides si el prestamista ve un resumen de tus ingresos, y puedes quitarle ese permiso cuando quieras.',
        um_about_loans_n: 'SGN no presta ni mueve dinero: el préstamo lo hace el prestamista aliado, con sus propias condiciones.',
        um_about_spaces_w: 'Espacios para llevar gastos y metas junto con tu pareja, tu familia o tu grupo.',
        um_about_spaces_1: 'Crea un espacio e invita a otras personas con un código.', um_about_spaces_2: 'Anota gastos compartidos y ve los saldos de cada quien.', um_about_spaces_3: 'Fija metas en grupo.',
        um_about_spaces_n: 'Tu «Solo yo» de Finanzas sigue siendo solo tuyo.',
        um_about_notes_w: 'Un lugar para escribir tus notas y ordenarlas por categoría.',
        um_about_notes_1: 'Escribe notas con título y texto, o con una lista de pendientes que vas marcando.', um_about_notes_2: 'Crea tus categorías con color e ícono y filtra tus notas por ellas.', um_about_notes_3: 'Fija arriba las importantes y búscalas por texto.',
        um_about_notes_n: 'Tus notas son solo tuyas: nadie de SGN ni de ningún negocio las lee. Puedes descargarlas o borrarlas cuando quieras.',
        um_about_training_w: 'Planes de capacitación para ti y para quien quieras, con objetivo, secciones, pruebas y calificación: cada quien los acepta y hace lo suyo.',
        um_about_training_1: 'Arma un plan con un objetivo, sus secciones y sus actividades: material, fecha límite, entrega y cómo se evalúa (una prueba que se califica sola o la revisión de una persona).', um_about_training_2: 'Dáselo a ti o a personas que ya tienen Umbral, por su celular. Cada una decide si lo acepta, entrega lo suyo y ve solo lo suyo.', um_about_training_3: 'Ve el avance y la calificación de cada persona que aceptó, y califica sus entregas. Nadie recibe mensajes de texto ni correos: el aviso llega a su campana.',
        um_about_training_n: 'Tus planes, tu avance y tus calificaciones son solo tuyos y de quien armó el plan: nadie de SGN ni de ningún negocio los lee. Subir archivos y videos todavía no está disponible. Puedes descargar o borrar tus datos cuando quieras.',
        um_about_calendar_w: 'Tu calendario: tus eventos y lo que va pasando en tus servicios, en un solo lugar.',
        um_about_calendar_1: 'Mira el mes con puntitos de color por día y toca un día para ver lo que hay.', um_about_calendar_2: 'Escribe tus propios eventos con hora, lugar y color, y ve lo que viene en la lista.', um_about_calendar_3: 'Junta las fechas de tus Notas y revisa «Lo que pasó» cada día.',
        um_about_calendar_n: 'Tu calendario es solo tuyo: nadie de SGN ni de ningún negocio lo lee. Nunca muestra montos. Puedes descargar o borrar tus eventos cuando quieras.',
        um_about_tips_w: 'Consejos cortos y fáciles de leer para la casa, el trabajo y el día a día.',
        um_about_tips_1: 'Cada día hay un consejo nuevo para ti.', um_about_tips_2: 'Guarda los que te sirven y búscalos después por una palabra.', um_about_tips_3: 'Algunos van paso a paso, con una lista de lo que necesitas.',
        um_about_tips_n: 'Es una guía general. Tus guardados son solo tuyos y puedes descargarlos o borrarlos cuando quieras.',
        um_about_frases_w: 'Un catálogo de frases, poemas y poesía de todos los tiempos para leer, guardar y compartir.',
        um_about_frases_1: 'Mira la frase del día y guarda las que te gusten.', um_about_frases_2: 'Explora por autor, tema, tipo, época, país u ocasión, o mézclalos con Filtros.', um_about_frases_3: 'Cada texto dice de dónde sale y bajo qué permiso se muestra.',
        um_about_frases_n: 'Solo se muestran textos que se pueden mostrar. Lo que guardas es solo tuyo y puedes descargarlo o borrarlo cuando quieras.',
        um_about_checador_w: 'Tu checador: marca tu entrada, tu descanso y tu salida, pon tu jornada y mira cuánto tiempo extra haces.',
        um_about_checador_1: 'Checa con un botón grande; sin señal se guarda en tu celular y se manda solo.', um_about_checador_2: 'Pon cuántas horas trabajas cada día; lo que pases de ahí es tiempo extra, por día y por semana.', um_about_checador_3: 'Si trabajas en un negocio que ya usa SGN, ahí mismo cambias entre tu checador personal y el de tu negocio.',
        um_about_checador_n: 'Es tu cuenta personal: no es una nómina ni sustituye a tu contrato. Tu ubicación se guarda al checar y cuando abres «Checar» con tu turno abierto; va cifrada y solo tú la ves. Puedes descargar o borrar tus datos cuando quieras.',
        um_e_CLOSED: 'Este servicio está cerrado por ahora.', um_e_NOT_READY: 'Este servicio todavía no está listo.', um_e_ALREADY_OPEN: 'Este servicio ya está abierto para ti.', um_e_ALREADY_CONTRACTED: 'Ya tienes este servicio contratado.',
        um_e_RATE_LIMIT: 'Demasiados intentos. Espera unos minutos.', um_e_NOT_FOUND: 'Ese servicio no existe.', um_e_ERROR: 'No se pudo. Intenta de nuevo.',
        um_f_all: 'Todos', um_f_active: 'Activos', um_f_avail: 'Disponibles', um_f_wait: 'Por confirmar', um_f_label: 'Mostrar', 
        um_know: 'Conocer', um_story_full: 'Ver la historia completa', 
        
        
        um_sl_how: 'Así funciona', um_sl_try: '¿Lo pruebas?', um_sl_sub: '¿Lo contratas?', um_sl_pause: 'Pausar', um_sl_play: 'Seguir', um_sl_prev: 'Anterior', um_sl_next: 'Siguiente', um_sl_tap: 'Toca para seguir · mantén para pausar', um_sl_of: 'Lámina {n} de {t}',
        um_ct_ask: 'Que me contacten', um_ct_view: 'Ver mi solicitud', um_ct_title: 'Que SGN te contacte', um_ct_tag_req: 'SGN te contactará', um_ct_tag_done: 'SGN ya te contactó',
        um_ct_intro: 'Deja que el equipo de SGN te contacte para contarte cómo funciona este servicio y resolver tus dudas. No cuesta nada y no te compromete a nada.',
        um_ct_name: 'Nombre', um_ct_phone: 'Celular', um_ct_phone_v: 'El de tu cuenta ({phone})', um_ct_acct: 'Te contactaremos con estos datos de tu cuenta.',
        um_ct_email: 'Correo (opcional)', um_ct_email_h: 'Solo si prefieres que te escribamos.', um_ct_email_ph: 'tucorreo@ejemplo.com',
        um_ct_when: 'Mejor horario (opcional)', um_ct_pref_morning: 'Mañana', um_ct_pref_afternoon: 'Tarde', um_ct_pref_night: 'Noche', um_ct_prefs: 'Mejor horario',
        um_ct_consent: 'Acepto que el equipo de SGN me contacte por este servicio con estos datos. Puedo retirar mi solicitud cuando quiera.', um_ct_consent_ok: 'Ya aceptaste que SGN te contacte por este servicio. Puedes retirar tu solicitud cuando quieras.',
        um_ct_legal: '[POR CONFIRMAR con abogado] Aquí irá el aviso de privacidad para que SGN te contacte.', um_ct_priv: 'Solo el equipo de SGN ve estos datos, y solo para contactarte por este servicio.',
        um_ct_send: 'Quiero que me contacten', um_ct_save: 'Guardar cambios', um_ct_sent: 'Listo: enviamos tu solicitud. El equipo de SGN te contactará.', um_ct_saved: 'Guardamos tus cambios.',
        um_ct_st_req_h: 'Solicitud enviada', um_ct_st_req: 'Aquí verás cuando el equipo de SGN ya te haya contactado.', um_ct_st_done_h: 'SGN ya te contactó', um_ct_st_done: 'El equipo de SGN te contactó el {date}.',
        um_ct_r_when: 'Lo pediste el', um_ct_r_pref: 'Horario', um_ct_r_email: 'Correo',
        um_ct_edit: 'Cambiar mis datos', um_ct_withdraw: 'Retirar mi solicitud', um_ct_wd_q: '¿Retirar tu solicitud? SGN dejará de contactarte y se borrarán tu correo y tu horario.', um_ct_wd_yes: 'Sí, retirarla', um_ct_wd_no: 'No, dejarla', um_ct_wd_done: 'Retiramos tu solicitud. SGN ya no te contactará.',
        um_ct_wd_note: 'Retiraste tu solicitud. Si quieres, puedes pedir que te contacten otra vez.', um_ct_group: 'Mejor horario',
        um_e_CONSENT: 'Marca que aceptas para poder enviar tu solicitud.', um_e_PREF: 'Elige un horario de la lista.', um_e_EMAIL: 'Escribe un correo válido o déjalo vacío.', um_e_NO_REQUEST: 'No tienes una solicitud que retirar.',
        um_sh_try: 'Pruébalo {n} días, sin pagar.', um_sh_ask: 'Si te gusta, pide contratarlo. Esto no cobra nada.', um_sh_ask1: 'Pide contratarlo. Esto no cobra nada.', um_sh_pay: 'Pagas desde tu banco y subes tu comprobante.', um_sh_ok: 'El equipo de SGN lo confirma y verás «Contratado» con la fecha.',
    },
    en: {
        um_q_ph: 'Search: expense, schedule…', um_q_label: 'Search for a service', um_q_clear: 'Clear the search', um_v_label: 'How to see them', um_v_grid: 'Grid', um_v_list: 'List', um_f_soon: 'Coming soon',
        um_gr_money: 'Your money', um_gr_work: 'Your work', um_gr_day: 'Your day', um_gr_others: 'With others', um_s_finance: 'Finances', um_s_library: 'Library', um_s_advance: 'Advance',
        um_found1: '1 service', um_found: '{n} services', um_none_h: 'Nothing found for “{q}”', um_none: 'Try another word, like “expense” or “schedule”.', um_att_receipt: 'Your receipt is missing', um_att_go: 'Upload', um_days_short: '{n} d',
        um_k_finance: 'Note an expense or an income|Make your budget|Set a goal|Keep your debts and loans', um_w_finance: 'money savings accounts expenses income investments',
        um_k_invoices: 'Note an expense and ask for its invoice|Save your RFCs|Keep your invoices together', um_w_invoices: 'invoice tax ticket receipt',
        um_k_loans: 'Ask for a small loan|See the total cost before you accept|Follow your payments', um_w_loans: 'money credit borrow debt',
        um_k_invest: 'Discover investment opportunities|Say an offer interests you', um_w_invest: 'invest investments return money savings',
        um_k_advance: 'Ask for an advance on your pay', um_w_advance: 'money payroll salary',
        um_k_checador: 'Clock in and out|Set your workday and schedule|See your overtime', um_w_checador: 'hours work break attendance lunch time clock',
        um_k_training: 'Make a training plan|Take a plan and its test|See each person’s progress', um_w_training: 'course learn exam grade school',
        um_k_analysis: 'Turn an Excel sheet into a report|See charts of your data|Share a report', um_w_analysis: 'excel csv chart data analysis figures',
        um_k_library: 'Open what is shared with you|Save a copy of what is shared', um_w_library: 'files documents reports library',
        um_k_calendar: 'Note an event or an appointment|See what is coming|Gather the dates from your notes', um_w_calendar: 'date schedule reminder month day',
        um_k_notes: 'Write a note|Make a to-do list|Sort by category', um_w_notes: 'memo task idea',
        um_k_tips: 'Read the tip of the day|Save tips', um_w_tips: 'help home work how to',
        um_k_frases: 'Read the phrase of the day|Find poems and phrases', um_w_frases: 'poetry poem author',
        um_k_spaces: 'Keep expenses with your partner or group|Set goals as a group', um_w_spaces: 'spaces team share family money',
        um_k_connect: 'Send messages inside Umbral', um_w_connect: 'chat conversation talk write',
        um_k_mercadito: 'Post something to sell or swap', um_w_mercadito: 'sale buy used barter',
        um_k_gps: 'Location inside Umbral', um_w_gps: 'map where',
        um_try: 'Start free trial', um_sub: 'Subscribe', um_info: 'What this service is',
        
        um_g_active: 'Active', um_g_avail: 'Available', um_g_soon: 'Coming soon', um_g_closed: 'Closed for now',
        um_p_trial: 'In trial', um_p_left: '{n} days left', um_p_left1: '{n} day left', um_p_contracted: 'Subscribed', um_p_until: 'until {date}', um_p_open: 'Open to everyone', um_p_contract_ended: 'Subscription ended', um_p_ended_on: 'on {date}', um_p_soon: 'Coming soon',
        um_note_req: 'The SGN team is reviewing it.', um_note_req_trial: 'You asked to subscribe: the SGN team is reviewing it.',
        um_st_open_all: 'Open to everyone', um_st_trial: 'Trial: {n} days left', um_st_trial1: 'Trial: {n} day left', um_st_contracted: 'Subscribed until {date}', um_st_requested: 'Request sent',
        um_st_trial_ended: 'Trial ended', um_st_contract_ended: 'Subscription ended {date}', um_st_rejected: 'Request not accepted', um_st_closed: 'Closed for now', um_st_none: '{n}-day trial', um_st_not_ready: 'Not ready yet',
        um_sheet_try: 'Start free trial', um_sheet_sub: 'Subscribe', um_sheet_info: 'About this service', um_sheet_close: 'Close', um_sheet_loading: 'Loading…', um_sheet_err: 'We could not load the billing details. Try again.', um_retry: 'Try again',
        um_a_what: 'What it is', um_a_do: 'What you can do', um_a_note: 'Keep in mind',
        um_plan: 'Plan', um_price: 'Price per month', um_price_undef: 'Not set yet', um_price_month: '{price} per month', um_trial_days: 'Trial days', um_days: '{n} days', um_how: 'How it is paid', um_how_undef: 'To be defined', um_status: 'Your status',
        um_nocard: 'SGN does not charge or store cards here. It only keeps a record of who tried or asked to subscribe, and when.',
        um_btn_start: 'Start my free trial', um_btn_request: 'Request subscription', um_busy: 'One moment…',
        um_s_t1_h: 'Today', um_s_t1: 'Your free trial starts and the service opens.', um_s_t2_h: 'On day {n}', um_s_t2: 'The service closes by itself. Nothing is charged.', um_s_t3_h: 'Always', um_s_t3: 'Your data is kept: you can download or delete it from “My data”.',
        um_s_r1_h: 'Today', um_s_r1: 'You send your request. This charges nothing.', um_s_r2_h: 'Next', um_s_r2: 'We show you the account to pay from your bank and you upload your receipt.', um_s_r3_h: 'Confirmed', um_s_r3: 'The SGN team reviews it and you will see “Subscribed” with the date until which you have the service.',
        um_not_ready: 'This service is not ready yet.', um_trial_used: 'You already used your free trial of this service. It only works once.', um_req_pending: 'You already sent your request. The SGN team is reviewing it.',
        um_req_done: 'Done: we sent your request. When the SGN team confirms it, you will see “Subscribed” here.', um_trial_done: 'Your trial started: you have {n} days.', um_req_toast: 'Request sent.',
        um_has_access: 'You already have access to this service.', um_closed_note: 'This service is closed for now.',
        um_about_finance_w: 'Your private space to track your money: what comes in, what goes out and where it goes. Only you see it.',
        um_about_finance_1: 'Note your income and expenses and see them by category and by month.', um_about_finance_2: 'Set a budget and goals, and see how you are doing.', um_about_finance_3: 'Keep your debts, investments and loans up to date.',
        um_about_finance_n: 'It does not connect to your bank or store card numbers: you only note amounts.',
        um_about_invoices_w: 'It helps you not to lose your invoices: you note each expense and you do not forget to ask for its invoice in time.',
        um_about_invoices_1: 'Note the expenses you want to invoice.', um_about_invoices_2: 'Save your RFCs to have them at hand.', um_about_invoices_3: 'Keep your invoices in one place.',
        um_about_connect_w: 'Messages inside Umbral. We are still preparing it and it cannot be used yet.',
        um_about_gps_w: 'Location inside Umbral. We are still preparing it and it cannot be used yet.',
        um_about_mercadito_w: 'Post what you no longer want with a photo, with a price or as a swap, and send it by a private link to whoever you choose. SGN never moves your money.',
        um_about_library_w: 'What businesses and people share with you, in one place. One access opens everything.',
        um_about_library_1: 'Open the reports and files shared with you.', um_about_library_2: 'Save a copy when the person sharing allows it.', um_about_library_3: 'If you also get your own space, upload your files and share them.',
        um_about_library_n: 'What is shared with you does not use your space. Before getting your access you only see who shared and the name.',
        um_about_analysis_w: 'Turn an Excel or CSV sheet into a report with its figures and chart.',
        um_about_analysis_1: 'Upload your sheet and choose what to group by and what to add up.', um_about_analysis_2: 'See the total, the groups and the chart.', um_about_analysis_3: 'Share it with a link or a QR code, view only.',
        um_about_analysis_n: 'Only the people you invite see your reports. You can download or delete your data whenever you want.',
        um_about_storage_w: 'Your own space to keep your files in Umbral and share them with whoever you choose.',
        um_about_storage_1: 'Upload your files and keep them at hand.', um_about_storage_2: 'Share them with a link or a QR code.',
        um_about_storage_n: 'Whoever receives them uses their own access; what you share only uses your space.',
        um_about_invest_w: 'A place to learn about investment opportunities published by issuers. Here you only see information.',
        um_about_invest_1: 'See each offer’s minimum amount, term, target return and risk.', um_about_invest_2: 'Let them know you are interested in an offer.', um_about_invest_3: 'Follow how your interest is going.',
        um_about_invest_n: 'Money does not go through this app: the issuer contacts you and the contract is signed with them. The return is a target, not guaranteed; you can lose part or all of your money. This is not financial or investment advice.',
        um_about_loans_w: 'Ask for a small loan from an authorized lender that is an ally of SGN.',
        um_about_loans_1: 'See how much you could ask for based on your level and the income you have recorded.', um_about_loans_2: 'See the total cost before you accept: you decide.', um_about_loans_3: 'Follow your request and your payments. You decide whether the lender sees a summary of your income, and you can take that permission away whenever you want.',
        um_about_loans_n: 'SGN does not lend or move money: the loan is made by the allied lender, with its own conditions.',
        um_about_spaces_w: 'Spaces to keep expenses and goals together with your partner, your family or your group.',
        um_about_spaces_1: 'Create a space and invite other people with a code.', um_about_spaces_2: 'Note shared expenses and see everyone’s balance.', um_about_spaces_3: 'Set goals as a group.',
        um_about_spaces_n: 'Your “Just me” in Finances stays only yours.',
        um_about_notes_w: 'A place to write your notes and sort them by category.',
        um_about_notes_1: 'Write notes with a title and text, or with a to-do list you check off.', um_about_notes_2: 'Create your own categories with a color and an icon and filter your notes by them.', um_about_notes_3: 'Pin the important ones on top and search them by text.',
        um_about_notes_n: 'Your notes are only yours: nobody at SGN or at any business reads them. You can download or delete them whenever you want.',
        um_about_training_w: 'Training plans for you and for whoever you want, with a goal, sections, tests and grades: each person accepts them and does their part.',
        um_about_training_1: 'Make a plan with a goal, its sections and its activities: material, due date, hand-in and how it is evaluated (a test that grades itself or a review by a person).', um_about_training_2: 'Give it to yourself or to people who already have Umbral, by mobile number. Each one decides whether to accept, hands in their own work and sees only their own.', um_about_training_3: 'See the progress and grade of each person who accepted, and grade their hand-ins. Nobody gets text messages or emails: the notice arrives in their bell.',
        um_about_training_n: 'Your plans, your progress and your grades are only yours and of whoever made the plan: nobody at SGN or at any business reads them. Uploading files and videos is not available yet. You can download or delete your data whenever you want.',
        um_about_calendar_w: 'Your calendar: your events and what is happening in your services, in one place.',
        um_about_calendar_1: 'See the month with colored dots per day and tap a day to see what is there.', um_about_calendar_2: 'Write your own events with time, place and color, and see what is coming in the list.', um_about_calendar_3: 'Gather the dates from your Notes and check “What happened” each day.',
        um_about_calendar_n: 'Your calendar is only yours: nobody at SGN or at any business reads it. It never shows amounts. You can download or delete your events whenever you want.',
        um_about_tips_w: 'Short, easy-to-read tips for home, work and everyday life.',
        um_about_tips_1: 'A new tip for you every day.', um_about_tips_2: 'Save the ones that help and find them later by a word.', um_about_tips_3: 'Some go step by step, with a list of what you need.',
        um_about_tips_n: 'It is a general guide. What you save is only yours and you can download or delete it whenever you want.',
        um_about_frases_w: 'A catalog of phrases, poems and poetry from every age to read, save and share.',
        um_about_frases_1: 'See the phrase of the day and save the ones you like.', um_about_frases_2: 'Explore by author, topic, type, epoch, country or occasion, or mix them with Filters.', um_about_frases_3: 'Each text says where it comes from and under which permission it is shown.',
        um_about_frases_n: 'Only texts that may be shown are shown. What you save is only yours and you can download or delete it whenever you want.',
        um_about_checador_w: 'Your time clock: record your clock-in, break and clock-out, set your schedule and see how much overtime you work.',
        um_about_checador_1: 'Clock with one big button; with no signal it is saved on your phone and sent by itself.', um_about_checador_2: 'Set how many hours you work each day; what goes over is overtime, per day and per week.', um_about_checador_3: 'If you work at a business that already uses SGN, you switch between your personal time clock and your business one right there.',
        um_about_checador_n: 'This is your personal account: it is not a payroll and does not replace your contract. Your location is saved when you clock and when you open the time clock during your open shift; it is stored encrypted and only you see it. You can download or delete your data whenever you want.',
        um_e_CLOSED: 'This service is closed for now.', um_e_NOT_READY: 'This service is not ready yet.', um_e_ALREADY_OPEN: 'This service is already open for you.', um_e_ALREADY_CONTRACTED: 'You already subscribed to this service.',
        um_e_RATE_LIMIT: 'Too many attempts. Wait a few minutes.', um_e_NOT_FOUND: 'That service does not exist.', um_e_ERROR: 'It could not be done. Try again.',
        um_f_all: 'All', um_f_active: 'Active', um_f_avail: 'Available', um_f_wait: 'To confirm', um_f_label: 'Show', 
        um_know: 'Learn more', um_story_full: 'See the full story', 
        
        
        um_sl_how: 'How it works', um_sl_try: 'Want to try it?', um_sl_sub: 'Want to subscribe?', um_sl_pause: 'Pause', um_sl_play: 'Resume', um_sl_prev: 'Previous', um_sl_next: 'Next', um_sl_tap: 'Tap to continue · hold to pause', um_sl_of: 'Slide {n} of {t}',
        um_ct_ask: 'Contact me', um_ct_view: 'See my request', um_ct_title: 'Let SGN contact you', um_ct_tag_req: 'SGN will contact you', um_ct_tag_done: 'SGN already contacted you',
        um_ct_intro: 'Let the SGN team contact you to tell you how this service works and answer your questions. It costs nothing and does not commit you to anything.',
        um_ct_name: 'Name', um_ct_phone: 'Phone', um_ct_phone_v: 'The one on your account ({phone})', um_ct_acct: 'We will contact you with these details from your account.',
        um_ct_email: 'Email (optional)', um_ct_email_h: 'Only if you prefer that we write to you.', um_ct_email_ph: 'youremail@example.com',
        um_ct_when: 'Best time (optional)', um_ct_pref_morning: 'Morning', um_ct_pref_afternoon: 'Afternoon', um_ct_pref_night: 'Evening', um_ct_prefs: 'Best time',
        um_ct_consent: 'I agree that the SGN team contacts me about this service with these details. I can withdraw my request whenever I want.', um_ct_consent_ok: 'You already agreed that SGN contacts you about this service. You can withdraw your request whenever you want.',
        um_ct_legal: '[POR CONFIRMAR con abogado] The privacy notice for SGN to contact you will go here.', um_ct_priv: 'Only the SGN team sees these details, and only to contact you about this service.',
        um_ct_send: 'I want to be contacted', um_ct_save: 'Save changes', um_ct_sent: 'Done: we sent your request. The SGN team will contact you.', um_ct_saved: 'We saved your changes.',
        um_ct_st_req_h: 'Request sent', um_ct_st_req: 'Here you will see when the SGN team has already contacted you.', um_ct_st_done_h: 'SGN already contacted you', um_ct_st_done: 'The SGN team contacted you on {date}.',
        um_ct_r_when: 'You asked on', um_ct_r_pref: 'Best time', um_ct_r_email: 'Email',
        um_ct_edit: 'Change my details', um_ct_withdraw: 'Withdraw my request', um_ct_wd_q: 'Withdraw your request? SGN will stop contacting you and your email and best time will be deleted.', um_ct_wd_yes: 'Yes, withdraw it', um_ct_wd_no: 'No, keep it', um_ct_wd_done: 'We withdrew your request. SGN will no longer contact you.',
        um_ct_wd_note: 'You withdrew your request. If you want, you can ask to be contacted again.', um_ct_group: 'Best time',
        um_e_CONSENT: 'Check that you agree so you can send your request.', um_e_PREF: 'Choose a time from the list.', um_e_EMAIL: 'Write a valid email or leave it empty.', um_e_NO_REQUEST: 'You have no request to withdraw.',
        um_sh_try: 'Try it for {n} days, no payment.', um_sh_ask: 'If you like it, ask to subscribe. This charges nothing.', um_sh_ask1: 'Ask to subscribe. This charges nothing.', um_sh_pay: 'You pay from your bank and upload your receipt.', um_sh_ok: 'The SGN team confirms it and you will see “Subscribed” with the date.',
    },
};
const ICON = {
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.6v.2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2.2 2.2L15 10"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>',
    rows: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.4 2.4 4.6-5"/></svg>',
};
window.MiUmbral = function MiUmbral(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // Lo que mandó el servidor sobre la hoja de cobro de cada servicio (se vuelve a pedir cada vez que se abre la hoja: así el precio siempre es el de hoy)
    let list = null; let loading = false; let loadErr = false; let opener = null;
    const payOn = typeof H.openPay === 'function'; // la hoja de pago (mi-pay.js) es opcional: sin ella, «Contratar» termina como siempre
    const me = (svc) => (S.me && S.me.umbral && S.me.umbral[svc]) || null;
    const settings = (svc) => (list || []).find((x) => x.service === svc) || null;
    const fmtDate = (ymd) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const money = (cents) => { try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: 'MXN' }).format(cents / 100); } catch { return `$${(cents / 100).toFixed(2)} MXN`; } };

    // La línea de estado de una ficha (la que repite la hoja en «Tu estado»): [clase, texto]
    function statusOf(u) {
        if (!u) return ['', ''];
        switch (u.state) {
            case 'open_all': return ['ok', T('um_st_open_all')];
            case 'trial': return ['ok', T(u.daysLeft === 1 ? 'um_st_trial1' : 'um_st_trial', { n: u.daysLeft })];
            case 'contracted': return ['ok', T('um_st_contracted', { date: fmtDate(u.until) })];
            case 'requested': return ['info', payOn ? (u.proof === 'pending' ? T('py_p_sent') : `${T('um_st_requested')} · ${T('py_p_missing')}`) : T('um_st_requested')];
            case 'trial_ended': return ['warn', T('um_st_trial_ended')];
            case 'contract_ended': return ['warn', T('um_st_contract_ended', { date: fmtDate(u.until) })];
            case 'rejected': return ['warn', payOn && u.proof === 'rejected' ? T('py_p_rejected') : T('um_st_rejected')];
            case 'closed': return ['muted', T('um_st_closed')];
            case 'not_ready': return ['muted', T('um_st_not_ready')];
            default: return ['', T('um_st_none', { n: u.trialDays })];
        }
    }
    // La etiqueta de la ficha: { cls, icon, text, meta, note, bar (0 a 100, solo en la prueba) }
    function pillOf(u) {
        if (!u) return null;
        switch (u.state) {
            case 'open_all': return { cls: 'ok', text: T('um_p_open') };
            case 'trial': {
                const total = Math.max(1, Number(u.trialDays) || 30); const left = Math.max(0, Number(u.daysLeft) || 0);
                const trialNote = payOn && u.requested ? T(u.proof === 'pending' ? 'py_n_sent' : 'py_n_missing') : payOn && u.proof === 'rejected' ? `${T('py_n_rej')}${u.note ? ` ${T('py_n_why', { why: u.note })}` : ''}` : (u.requested ? T('um_note_req_trial') : '');
                return { cls: 'ok', text: T('um_p_trial'), meta: T(left === 1 ? 'um_p_left1' : 'um_p_left', { n: left }), bar: Math.min(100, Math.max(4, Math.round(((total - left) / total) * 100))), note: trialNote };
            }
            case 'contracted': return { cls: 'ok', icon: ICON.check, text: T('um_p_contracted'), meta: T('um_p_until', { date: fmtDate(u.until) }) };
            case 'requested': return payOn
                ? { cls: 'wt', icon: ICON.clock, text: T(u.proof === 'pending' ? 'py_p_sent' : 'py_p_missing'), note: T(u.proof === 'pending' ? 'py_n_sent' : 'py_n_missing') }
                : { cls: 'wt', icon: ICON.clock, text: T('um_st_requested'), note: T('um_note_req') };
            case 'trial_ended': return { cls: 'wn', text: T('um_st_trial_ended') };
            case 'contract_ended': return { cls: 'wn', text: T('um_p_contract_ended'), meta: T('um_p_ended_on', { date: fmtDate(u.until) }) };
            case 'rejected': return payOn && u.proof === 'rejected'
                ? { cls: 'wn', text: T('py_p_rejected'), note: `${T('py_n_rej')}${u.note ? ` ${T('py_n_why', { why: u.note })}` : ''}` }
                : { cls: 'wn', text: T('um_st_rejected'), note: payOn && u.note ? T('py_n_why', { why: u.note }) : '' };
            case 'closed': return { cls: 'so', text: T('um_st_closed') };
            case 'not_ready': return { cls: 'so', text: T('um_p_soon') };
            default: return { cls: 'av', text: T('um_st_none', { n: u.trialDays }) };
        }
    }
    // «Que me contacten» solo en los servicios listos que la persona todavía no usa ni espera confirmar; si ya lo pidió, el enlace lleva a su solicitud
    const CT_STATES = ['none', 'trial', 'trial_ended', 'contract_ended'];
    const ctOf = (u) => (u && u.contact && u.contact.state) || 'none';
    const ctActive = (u) => ctOf(u) === 'requested' || ctOf(u) === 'contacted';
    const ctAllowed = (u) => !!u && CT_STATES.includes(u.state);
    // Qué botones lleva la ficha según el estado: UN principal (Abrir, o Probar mes de prueba, o Contratar si ya no queda otra) y lo demás como enlace discreto
    function buttonsOf(svc, u, openBtn) {
        const btn = (act, key, link) => `<button type="button" class="${link ? 'um-link' : 'mi-btn um-btn'}" data-act="${act}" data-svc="${esc(svc)}">${esc(T(key))}</button>`;
        // los botones que llevan a la hoja de PAGO (mi-pay.js): cómo pagar, mi comprobante o subir otro
        const payBtn = (step, key, link) => `<button type="button" class="${link ? 'um-link' : 'mi-btn um-btn'}" data-act="pay-open" data-svc="${esc(svc)}" data-step="${step}">${esc(T(key))}</button>`;
        const payNext = (link) => (u.proof === 'pending' ? payBtn('sent', 'py_b_view', link) : payBtn('how', 'py_b_how', link));
        const ctBtn = u && ctAllowed(u) ? btn('um-contact', ctActive(u) ? 'um_ct_view' : 'um_ct_ask', true) : '';
        if (!u) return openBtn || '';
        if (u.state === 'not_ready' || u.state === 'closed') return '';
        if (u.access) {
            let more = '';
            if (payOn && u.requested) more = payNext(true);
            else if (payOn && u.proof === 'rejected') more = payBtn('up', 'py_b_again', true);
            else if (u.state === 'trial' && !u.requested) more = btn('um-sub', 'um_sub', true);
            return (openBtn || '') + more + ctBtn;
        }
        if (u.requested) { // «Solicitud enviada»: con el pago, la ficha lleva a «Cómo pagar» o a su comprobante; sin él solo espera al equipo de SGN. Mientras espera, la prueba (si no la ha usado) SIGUE a la vista (Daniel, 2026-12-18: «¿por qué en algunos no da el mes de prueba?»); el servidor ya la permite con la solicitud abierta
            const tryBtn = !u.trialUsed ? btn('um-try', 'um_try', payOn) : '';
            return (payOn ? payNext(false) : '') + tryBtn;
        }
        if (payOn && u.proof === 'rejected') return payBtn('up', 'py_b_again', false) + payBtn('how', 'py_b_data', true); // pago no confirmado: subir otro comprobante
        const acts = [];
        if (!u.trialUsed) acts.push(['um-try', 'um_try']);
        if (!u.requested) acts.push(['um-sub', 'um_sub']);
        return acts.map((a, i) => btn(a[0], a[1], i > 0)).join('') + ctBtn;
    }
    // ---------- SERVICIOS A LA VISTA (Daniel, 2026-12-25: «para encontrar algo se complica navegar, profesionalicemos esta pantalla»; maqueta aprobada: «Me gusta… hazlo y súbelo») ----------
    // Todos los servicios de una vez, en cuatro grupos por para qué sirven. Arriba el buscador (por lo que la persona quiere HACER) y el cambio de vista (cuadrícula o lista, se recuerda), los filtros y SOLO lo que le pide algo.
    // Tocar un servicio abre su HOJA con lo que antes traía la tarjeta: estado, «Abrir» (o probar, contratar, pagar), «Conocer el servicio» y «Que me contacten». Los que aún no abren llevan a su pantalla «Qué es» (mi-soon.js).
    const COLOR = { finance: '#23744A', invoices: '#6B4FA0', spaces: '#4F46E5', loans: '#9C3D6B', invest: '#A85F00', connect: '#0F8A7A', gps: '#C0392B', mercadito: '#B4532A', notes: '#B7791F', calendar: '#2A62C9', training: '#0E7490', tips: '#6B8E23', frases: '#4A5D7A', checador: '#1F6F78', library: '#8A5A2B', analysis: '#31479E', storage: '#8A5A2B', advance: '#546E7A' };
    const GROUPS = [['um_gr_money', ['finance', 'invoices', 'loans', 'invest', 'advance']], ['um_gr_work', ['checador', 'training', 'analysis', 'library']], ['um_gr_day', ['calendar', 'notes', 'tips', 'frases']], ['um_gr_others', ['spaces', 'connect', 'mercadito', 'gps']]];
    const SHORT = { finance: 'um_s_finance', library: 'um_s_library', advance: 'um_s_advance' }; // nombres cortos solo para la cuadrícula
    let flt = 'all'; let query = ''; let view = ''; let defsNow = []; // filtro, lo escrito en el buscador y la vista (la pantalla se vuelve a dibujar seguido y no debe perder nada de eso)
    const viewOf = () => view || (view = H.store.get('umView', 'grid') === 'list' ? 'list' : 'grid');
    const hasText = (k) => Object.prototype.hasOwnProperty.call(TXT.es, k);
    // En qué lista cae cada servicio: active (ya lo usa), wait (pidió contratar y falta confirmar), avail (para probar o contratar), soon (todavía no está listo) o closed
    const kindOf = (u) => {
        const s = u ? u.state : 'none';
        if (s === 'open_all' || s === 'trial' || s === 'contracted') return 'active';
        if (s === 'requested') return 'wait';
        if (s === 'not_ready') return 'soon';
        if (s === 'closed') return 'closed';
        return 'avail';
    };
    const kindDef = (d) => (d.extra ? 'active' : kindOf(me(d.id))); // «extra» = lo que no es un servicio de SGN (Adelanto de quincena, que lo da la empresa)
    // Lo que le pide algo a la persona: subir su comprobante (le falta o no se confirmó). null = nada
    const needs = (u) => {
        if (!payOn || !u || u.state === 'closed' || u.state === 'not_ready') return null;
        if (u.requested) return u.proof === 'pending' ? null : { step: 'how', text: T('um_att_receipt') };
        return u.proof === 'rejected' ? { step: 'up', text: T('py_p_rejected') } : null;
    };
    const lineOf = (u) => { if (!u) return ''; if (u.state === 'not_ready') return T('um_p_soon'); return statusOf(u)[1]; };
    const actName = (attrs) => (/data-act="([^"]+)"/.exec(attrs || '') || [])[1] || '';
    const actSvc = (attrs) => (/data-svc="([^"]+)"/.exec(attrs || '') || [])[1] || '';
    const opensSoon = (u) => { const k = kindOf(u); return (k === 'soon' || k === 'closed') && typeof H.hasSoon === 'function' && H.hasSoon(); };
    // Qué hace tocar un servicio. «data-um-open» deja que la guía de ayuda lo abra desde aquí, solo si la persona ya lo puede abrir
    function tapOf(def) {
        if (def.extra) return def.openAttrs;
        const u = me(def.id);
        if (opensSoon(u)) return `data-act="soon-open" data-svc="${esc(def.id)}" aria-haspopup="dialog"`;
        const go = (u ? u.access : true) ? actName(def.openAttrs) : '';
        return `data-act="um-svc" data-svc="${esc(def.id)}" aria-haspopup="dialog"${go ? ` data-um-open="${esc(go)}"` : ''}`;
    }
    function ico(def, marks) {
        const u = def.extra ? null : me(def.id); const need = needs(u);
        let tag = ''; let top = '';
        if (marks) {
            if (u && u.state === 'trial') tag = `<em class="um-tg">${esc(T('um_days_short', { n: Math.max(0, Number(u.daysLeft) || 0) }))}</em>`;
            else if (u && u.state === 'requested' && !need) tag = `<em class="um-tg">${ICON.clock}</em>`;
            top = need ? '<u class="um-al" aria-hidden="true">!</u>' : (def.badge ? `<span class="um-bd">${def.badge}</span>` : '');
        }
        return `<span class="um-ico">${def.logo}${tag}${top}</span>`;
    }
    function tile(def) {
        const u = def.extra ? null : me(def.id); const need = needs(u);
        const label = [def.title, need ? need.text : lineOf(u)].filter(Boolean).join('. ');
        return `<button type="button" class="um-tile um-k-${kindDef(def)}" style="--c1:${COLOR[def.id] || '#4F46E5'}" ${tapOf(def)} data-um-state="${esc(u ? u.state : 'none')}" aria-label="${esc(label)}">${ico(def, true)}<span class="um-tname">${esc(SHORT[def.id] ? T(SHORT[def.id]) : def.title)}</span></button>`;
    }
    // La fila de la lista y de los resultados: a la izquierda abre (igual que la cuadrícula) y la «i» abre la historia del servicio
    function row(def, why) {
        const u = def.extra ? null : me(def.id); const need = needs(u);
        const text = why || (need ? need.text : def.extra ? def.sub : lineOf(u) || def.sub);
        const main = `<button type="button" class="um-lmain" ${tapOf(def)} data-um-state="${esc(u ? u.state : 'none')}">${ico(def, false)}<span class="um-ltxt"><b>${esc(def.title)}${def.badge || ''}</b><small${need && !why ? ' class="w"' : ''}>${esc(text)}</small></span></button>`;
        const info = def.extra ? '' : `<button type="button" class="um-linfo" data-act="${opensSoon(u) ? 'soon-open' : 'um-info'}" data-svc="${esc(def.id)}" aria-label="${esc(`${T('um_info')}: ${def.title}`)}">${ICON.info}</button>`;
        return `<div class="um-li um-k-${kindDef(def)}" style="--c1:${COLOR[def.id] || '#4F46E5'}">${main}${info}</div>`;
    }
    function grouped(defs) {
        const left = new Set(defs);
        const out = GROUPS.map(([key, ids]) => { const items = ids.map((id) => defs.find((d) => d.id === id)).filter(Boolean); items.forEach((d) => left.delete(d)); return [key, items]; });
        if (left.size) out[out.length - 1][1].push(...left); // un servicio nuevo que aún no tiene grupo no se pierde
        return out.filter((g) => g[1].length);
    }
    // El buscador: el mismo motor de búsqueda de todo el sistema (SearchSyntax.js: comas, $ y @; sin acentos ni mayúsculas). Busca en el nombre, en lo que la persona puede HACER y en unas palabras de cada servicio
    const searching = () => query.trim().length >= 2;
    function matcher() {
        if (window.SearchSyntax) return window.SearchSyntax.compile('contains', query);
        const fold = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const words = query.split(',').map((w) => fold(w).trim()).filter(Boolean);
        return (value) => words.some((w) => fold(value).includes(w));
    }
    function found(defs) {
        const hit = matcher();
        return defs.map((d, i) => {
            const does = hasText(`um_k_${d.id}`) ? T(`um_k_${d.id}`).split('|') : [];
            const why = does.find((x) => hit(x)) || '';
            const byName = hit(d.title);
            const other = !why && !byName && (hit(d.sub) || (hasText(`um_w_${d.id}`) && hit(T(`um_w_${d.id}`))));
            return byName || why || other ? { d, why: why || d.sub, rank: byName ? 0 : why ? 1 : 2, i } : null;
        }).filter(Boolean).sort((a, b) => a.rank - b.rank || a.i - b.i);
    }
    // Los pasos de cómo se contrata (en la historia del servicio): sin precios ni plazos que SGN no haya capturado
    function howSteps(u) {
        const s = u ? u.state : 'none';
        if (!u || s === 'open_all' || s === 'contracted' || s === 'not_ready' || s === 'closed' || s === 'requested' || s === 'rejected') return [];
        const out = [];
        if (s === 'none' && !u.trialUsed && Number(u.trialDays) > 0) out.push(T('um_sh_try', { n: u.trialDays }), T('um_sh_ask'));
        else out.push(T(s === 'trial' ? 'um_sh_ask' : 'um_sh_ask1'));
        if (payOn) out.push(T('um_sh_pay'));
        out.push(T('um_sh_ok'));
        return out;
    }
    const howList = (steps) => `<ol class="um-how">${steps.map((t, i) => `<li><i>${i + 1}</i><span>${esc(t)}</span></li>`).join('')}</ol>`;
    // Lo de abajo del buscador: los resultados, o los filtros + lo que pide algo + los grupos
    function bodyHtml() {
        const defs = defsNow;
        if (searching()) {
            const hits = found(defs);
            if (!hits.length) return `<div class="um-nohit" role="status"><b>${esc(T('um_none_h', { q: query.trim() }))}</b><span>${esc(T('um_none'))}</span></div>`;
            return `<p class="um-gt" role="status">${esc(hits.length === 1 ? T('um_found1') : T('um_found', { n: hits.length }))}</p><div class="um-list">${hits.map((h) => row(h.d, h.why)).join('')}</div>`;
        }
        const count = { all: defs.length, active: 0, wait: 0, avail: 0, soon: 0, closed: 0 };
        defs.forEach((d) => { count[kindDef(d)] += 1; });
        if (flt !== 'all' && !count[flt]) flt = 'all'; // el filtro se quedó sin servicios (por ejemplo ya se confirmó el pago): se enseñan todos
        const fchip = (key, label) => (key === 'all' || count[key] ? `<button type="button" class="um-fchip${flt === key ? ' on' : ''}" data-act="um-filter" data-f="${key}" aria-pressed="${flt === key}">${esc(T(label))}<em>${count[key]}</em></button>` : '');
        const filters = `<div class="um-fil" role="group" aria-label="${esc(T('um_f_label'))}">${fchip('all', 'um_f_all')}${fchip('active', 'um_f_active')}${fchip('avail', 'um_f_avail')}${fchip('wait', 'um_f_wait')}${fchip('soon', 'um_f_soon')}</div>`;
        const todo = defs.map((d) => ({ d, n: d.extra ? null : needs(me(d.id)) })).filter((x) => x.n)
            .map((x) => `<button type="button" class="um-todo" data-act="pay-open" data-svc="${esc(x.d.id)}" data-step="${x.n.step}">${ICON.warn}<span><b>${esc(x.d.title)}</b><small>${esc(x.n.text)}</small></span><em>${esc(T('um_att_go'))} ›</em></button>`).join('');
        const shown = flt === 'all' ? defs : defs.filter((d) => kindDef(d) === flt);
        const list = viewOf() === 'list';
        const groups = grouped(shown).map(([key, items]) => `<section class="um-grp" data-um-group="${key.slice(6)}"><h3 class="um-gt">${esc(T(key))}</h3>${list ? `<div class="um-list">${items.map((d) => row(d)).join('')}</div>` : `<div class="um-grid">${items.map(tile).join('')}</div>`}</section>`).join('');
        return filters + todo + groups;
    }
    // La sección completa: el buscador con el cambio de vista (se quedan quietos al escribir) y lo demás debajo
    function listView(defs, extra) {
        defsNow = defs.concat(extra || []);
        const v = viewOf();
        const vbtn = (key, icon) => `<button type="button" data-act="um-view" data-v="${key}"${v === key ? ' class="on"' : ''} aria-pressed="${v === key}" aria-label="${esc(T(`um_v_${key}`))}">${icon}</button>`;
        const find = `<div class="um-find"><label class="um-srch">${ICON.search}<input id="mi-um-q" type="search" value="${esc(query)}" placeholder="${esc(T('um_q_ph'))}" aria-label="${esc(T('um_q_label'))}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" maxlength="80"><button type="button" class="um-qx" data-act="um-qclear" aria-label="${esc(T('um_q_clear'))}"${query ? '' : ' hidden'}>×</button></label><div class="um-vw" role="group" aria-label="${esc(T('um_v_label'))}">${vbtn('grid', ICON.grid)}${vbtn('list', ICON.rows)}</div></div>`;
        return `${find}<div class="um-res" id="um-res">${bodyHtml()}</div>`;
    }
    // Al escribir solo se vuelve a pintar lo de abajo: así el teclado del celular no se cierra
    function repaint() {
        const box = document.getElementById('um-res'); if (box) box.innerHTML = bodyHtml();
        const x = document.querySelector('.um-qx'); if (x) x.hidden = !query;
    }

    async function load() {
        loading = true; loadErr = false;
        try { list = (await H.api('GET', '/umbral')).services; } catch (e) { if (!H.fail(e, true)) loadErr = true; }
        loading = false;
        if (S.modal && S.modal.type === 'um-sheet') H.render();
    }
    const fromHub = (el) => (S.modal && S.modal.mode === 'hub' ? opener : el || null); // desde la hoja del servicio: al cerrar, el foco vuelve a su ícono
    function openSheet(svc, mode, el) {
        opener = fromHub(el);
        S.modal = { type: 'um-sheet', svc, mode, busy: false, error: '', done: '', slide: 0, paused: false };
        H.render();
        if (mode !== 'info') load(); // la historia no necesita los datos de cobro (y pedirlos la dibujaría de nuevo y reiniciaría su reloj)
    }
    // «Que me contacten»: la hoja con su formulario (o el estado de su solicitud). La hoja guarda lo escrito en S.modal para que volver a dibujar no lo borre.
    const enc = (svc) => encodeURIComponent(svc);
    function openContact(svc, el) {
        opener = fromHub(el);
        const waiting = ctActive(me(svc));
        S.modal = { type: 'um-sheet', svc, mode: 'contact', busy: false, error: '', done: '', ct: null, loading: waiting, email: '', pref: '', consent: false, editing: false, confirmWd: false };
        H.render();
        if (waiting) loadContact(svc);
    }
    async function loadContact(svc) {
        try {
            const out = await H.api('GET', `/umbral/${enc(svc)}/contact`);
            const m = S.modal; if (!m || m.mode !== 'contact' || m.svc !== svc) return;
            m.ct = out.contact; m.email = out.contact.email || ''; m.pref = out.contact.pref || ''; m.loading = false; H.render();
        } catch (e) {
            if (H.fail(e, true)) return;
            const m = S.modal; if (!m || m.mode !== 'contact') return;
            m.loading = false; m.error = msg(e); H.render();
        }
    }
    async function sendContact() {
        const m = S.modal; if (!m || m.busy || m.mode !== 'contact') return;
        const editing = !!(m.ct && (m.ct.state === 'requested' || m.ct.state === 'contacted'));
        if (!editing && !m.consent) { m.error = T('um_e_CONSENT'); H.render(); return; }
        m.busy = true; m.error = ''; H.render();
        try {
            const out = await H.api('POST', `/umbral/${enc(m.svc)}/contact`, { consent: true, pref: m.pref || '', email: String(m.email || '').trim() });
            if (S.me && out.umbral) S.me.umbral = out.umbral;
            m.ct = out.contact; m.busy = false; m.editing = false; m.done = editing ? 'saved' : 'sent'; m.error = '';
            H.render(); H.toast(T(editing ? 'um_ct_saved' : 'um_ct_sent')); H.reloadMe();
        } catch (e) {
            if (H.fail(e, true)) return;
            m.busy = false; m.error = msg(e); H.render();
        }
    }
    async function withdrawContact() {
        const m = S.modal; if (!m || m.busy || m.mode !== 'contact') return;
        m.busy = true; m.error = ''; H.render();
        try {
            const out = await H.api('DELETE', `/umbral/${enc(m.svc)}/contact`);
            if (S.me && out.umbral) S.me.umbral = out.umbral;
            closeSheet(); H.toast(T('um_ct_wd_done')); H.reloadMe();
        } catch (e) {
            if (H.fail(e, true)) return;
            m.busy = false; m.confirmWd = false; m.error = msg(e); H.render();
            if (e && e.code === 'NO_REQUEST') H.reloadMe();
        }
    }
    function focus() { const dlg = document.querySelector('.um-sheet'); if (!dlg) return; const f = dlg.querySelector('[data-um-first]') || dlg.querySelector('button'); if (f && document.activeElement !== f && !dlg.contains(document.activeElement)) f.focus(); }
    function closeSheet() {
        S.modal = null; H.render();
        const back = opener; opener = null;
        if (back && back.dataset && back.dataset.act) { const again = document.querySelector(`[data-act="${back.dataset.act}"][data-svc="${back.dataset.svc}"]`); if (again && again.focus) again.focus(); }
    }
    const msg = (e) => { const code = e && e.code; return code && TXT.es[`um_e_${code}`] ? T(`um_e_${code}`) : T('um_e_ERROR'); };

    async function confirm() {
        const m = S.modal; if (!m || m.busy || m.mode === 'info' || m.mode === 'hub') return;
        m.busy = true; m.error = ''; H.render();
        try {
            const out = await H.api('POST', `/umbral/${encodeURIComponent(m.svc)}/${m.mode === 'trial' ? 'trial' : 'request'}`, {});
            if (S.me) S.me.umbral = out.umbral;
            if (list) { const i = list.findIndex((x) => x.service === m.svc); if (i >= 0) list[i] = out.service; }
            if (m.mode === 'trial') {
                S.modal = null; H.render();
                H.reloadMe(); // el servicio ya está abierto: la ficha trae «Abrir» y las puertas de /me se vuelven a leer
                // «Completa tu perfil», si a este servicio le falta algo de lo que se llena una vez; si no falta nada, el aviso corto de siempre
                if (!(H.askSetup && await H.askSetup(m.svc))) H.toast(T('um_trial_done', { n: out.service.daysLeft || out.service.trialDays }));
            } else {
                m.busy = false; H.reloadMe();
                if (payOn) { S.modal = null; H.render(); H.openPay(m.svc, out.service && out.service.proof === 'pending' ? 'sent' : 'how'); return; } // la solicitud ya quedó: ahora se le muestra cómo pagar (la hoja ya marca «Solicitud» como hecha, sin aviso encima)
                m.done = out.already ? 'pending' : 'sent'; H.render(); H.toast(T('um_req_toast'));
            }
        } catch (e) {
            if (H.fail(e, true)) return;
            m.busy = false; m.error = msg(e); H.render();
            if (e && ['CLOSED', 'ALREADY_OPEN', 'ALREADY_CONTRACTED'].includes(e.code)) H.reloadMe();
        }
    }

    // ---------- LA HISTORIA de cada servicio («Conocer»): láminas a pantalla completa que avanzan solas ----------
    // Qué es → Así funciona → Qué puedes hacer → Ojo → ¿Lo pruebas? (con los botones de siempre). Una lámina se salta si el servicio no tiene ese texto (Conecta y GPS solo dicen que vienen pronto).
    // Toca la derecha para seguir y la izquierda para volver; mantén el dedo para pausar; también hay botones (‹ ›) y «Pausar». Con «reducir movimiento» no avanza sola. Las barras de arriba son el reloj: cuando una se llena, pasa a la siguiente.
    const PAUSE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
    const has = (k) => Object.prototype.hasOwnProperty.call(TXT.es, k);
    const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    function storySlides(svc, u, look) {
        const out = [];
        const what = `um_about_${svc}_w`;
        if (has(what)) out.push({ k: 'what', len: T(what).length, html: `<div class="um-ill">${look.logo}</div><h3>${esc(look.title)}</h3><p>${esc(T(what))}</p>${u && u.state === 'not_ready' ? `<span class="um-soon">${ICON.lock}${esc(T('um_p_soon'))}</span>` : ''}` });
        const how = howSteps(u);
        if (how.length) out.push({ k: 'how', len: how.join(' ').length, html: `<h3>${esc(T('um_sl_how'))}</h3>${howList(how)}` });
        const items = [1, 2, 3].map((n) => `um_about_${svc}_${n}`).filter(has);
        if (items.length) out.push({ k: 'do', len: items.map((k) => T(k)).join(' ').length, html: `<h3>${esc(T('um_a_do'))}</h3><ul class="um-do">${items.map((k) => `<li><i>${ICON.check}</i><span>${esc(T(k))}</span></li>`).join('')}</ul>` });
        const note = `um_about_${svc}_n`;
        if (has(note)) out.push({ k: 'note', len: T(note).length, html: `<h3>${esc(T('um_a_note'))}</h3><div class="um-ojo">${esc(T(note))}</div>` });
        // la última: lo que sigue (los mismos botones que tenía la hoja del servicio)
        const [, stText] = statusOf(u);
        const btn = (attrs, label, first) => `<button type="button" class="um-sb${first ? '' : ' gh'}" ${attrs}>${esc(label)}</button>`;
        const go = []; let msg = '';
        if (u && u.state === 'not_ready') msg = T('um_not_ready');
        else if (u && u.state === 'closed') msg = T('um_closed_note');
        else if (u) {
            if (payOn && (u.requested || u.proof === 'rejected')) {
                const step = u.requested ? (u.proof === 'pending' ? 'sent' : 'how') : 'up';
                go.push(btn(`data-act="pay-open" data-svc="${esc(svc)}" data-step="${step}"`, T(step === 'sent' ? 'py_b_view' : step === 'up' ? 'py_b_again' : 'py_b_how'), true));
            }
            if (!u.access && !u.trialUsed) go.push(btn('data-act="um-to-try"', T('um_try'), !go.length));
            if (!u.requested && u.state !== 'open_all' && u.state !== 'contracted') go.push(btn('data-act="um-to-sub"', T('um_sub'), !go.length));
            if (ctAllowed(u)) go.push(btn('data-act="um-to-contact"', T(ctActive(u) ? 'um_ct_view' : 'um_ct_ask'), !go.length));
        }
        go.push(btn('data-act="um-close"', T('um_sheet_close'), !go.length));
        const heading = u && u.state === 'none' && !u.trialUsed ? 'um_sl_try' : u && (u.state === 'none' || u.state === 'trial_ended' || u.state === 'contract_ended') ? 'um_sl_sub' : 'um_status';
        const status = stText && !(u && u.state === 'none') ? `<p class="um-sstatus" role="status">${heading === 'um_status' ? '' : `${esc(T('um_status'))}: `}${esc(stText)}</p>` : '';
        out.push({ k: 'go', len: 0, html: `<h3>${esc(T(msg ? 'um_status' : heading))}</h3>${msg ? `<p>${esc(msg)}</p>` : status}<div class="um-gob">${go.join('')}</div>` });
        return out;
    }
    // La hoja de la historia (role dialog, como las demás: el fondo y Esc cierran). Un toque en el cuerpo (data-act="um-tap") avanza o regresa según de qué lado cayó.
    function storyView(m, look, u) {
        const slides = storySlides(m.svc, u, look);
        const n = Math.max(0, Math.min(Number(m.slide) || 0, slides.length - 1)); m.slide = n;
        const last = n === slides.length - 1; const calm = still();
        const dur = (s) => Math.round(Math.min(15000, Math.max(4500, 2800 + s.len * 55))); // lo largo del texto manda cuánto dura cada lámina
        const bars = slides.map((s, i) => `<i style="--dur:${dur(s)}ms"${i < n || (i === n && last) ? ' class="done"' : ''}><b></b></i>`).join('');
        const secs = slides.map((s, i) => `<section class="um-sl${i === n ? ' on' : ''}" data-k="${s.k}"${i === n ? '' : ' hidden'} aria-label="${esc(T('um_sl_of', { n: i + 1, t: slides.length }))}">${s.html}</section>`).join('');
        const paused = !!m.paused && !calm;
        const head = `<div class="um-shead"><span class="um-slogo" aria-hidden="true">${look.logo}</span><h2 id="um-sheet-t"><span>${esc(look.title)}</span><small>${esc(T('um_sheet_info'))}</small></h2>${calm ? '' : `<button type="button" class="um-sh-b" data-act="um-pause" aria-pressed="${paused}" aria-label="${esc(T(paused ? 'um_sl_play' : 'um_sl_pause'))}">${paused ? PLAY_ICON : PAUSE_ICON}</button>`}<button type="button" class="um-sh-b" data-act="um-close" data-um-first aria-label="${esc(T('um_sheet_close'))}">×</button></div>`;
        const foot = `<div class="um-sfoot"><button type="button" class="um-sn pv" data-act="um-prev" aria-label="${esc(T('um_sl_prev'))}" ${n === 0 ? 'disabled' : ''}>‹</button><span class="um-hint">${esc(T('um_sl_tap'))}</span><button type="button" class="um-sn nx" data-act="um-next" aria-label="${esc(T('um_sl_next'))}" ${last ? 'disabled' : ''}>›</button></div>`;
        return `<div class="mi-modal-bg um-bg" role="presentation"><div class="mi-modal um-sheet um-story${paused ? ' paused' : ''}${last ? ' is-last' : ''}" style="--c1:${COLOR[m.svc] || '#4F46E5'}" role="dialog" aria-modal="true" aria-labelledby="um-sheet-t"><div class="um-sbar" aria-hidden="true">${bars}</div>${head}<div class="um-slw" data-act="um-tap">${secs}</div>${foot}</div></div>`;
    }
    const storyEl = () => document.querySelector('.um-story');
    const storyOpen = () => !!(S.modal && S.modal.type === 'um-sheet' && S.modal.mode === 'info' && storyEl());
    // Las barras de arriba: las ya vistas llenas, la actual corriendo (si avanza sola) y las que faltan vacías
    function storyArm() {
        const st = storyEl(); const m = S.modal; if (!st || !m) return;
        const bars = [...st.querySelectorAll('.um-sbar i')]; const n = m.slide || 0; const last = n === bars.length - 1;
        bars.forEach((b, i) => { b.className = i < n || (i === n && last) ? 'done' : ''; });
        if (!last && !still() && bars[n]) { void bars[n].offsetWidth; bars[n].classList.add('run'); } // el reflujo hace que la animación empiece de cero
    }
    function storyGo(to) {
        const st = storyEl(); const m = S.modal; if (!st || !m) return;
        const slides = [...st.querySelectorAll('.um-sl')]; const n = Math.max(0, Math.min(slides.length - 1, to)); m.slide = n;
        slides.forEach((s, i) => { s.hidden = i !== n; s.classList.toggle('on', i === n); });
        const last = n === slides.length - 1; st.classList.toggle('is-last', last);
        const pv = st.querySelector('.um-sn.pv'); const nx = st.querySelector('.um-sn.nx'); if (pv) pv.disabled = n === 0; if (nx) nx.disabled = last;
        storyArm();
    }
    function storyPause() {
        const st = storyEl(); const m = S.modal; if (!st || !m) return;
        m.paused = !m.paused; st.classList.toggle('paused', m.paused);
        const b = st.querySelector('[data-act="um-pause"]'); if (b) { b.setAttribute('aria-pressed', String(m.paused)); b.setAttribute('aria-label', T(m.paused ? 'um_sl_play' : 'um_sl_pause')); b.innerHTML = m.paused ? PLAY_ICON : PAUSE_ICON; }
    }
    // El toque en el cuerpo: se guarda dónde y cuándo cayó el dedo; si se sostuvo (pausa) no cuenta como «seguir»
    let touch = { x: 0, at: 0 };
    document.addEventListener('pointerdown', (e) => { const w = e.target.closest && e.target.closest('.um-slw'); if (!w) return; touch = { x: e.clientX, at: Date.now() }; const st = storyEl(); if (st) st.classList.add('hold'); });
    ['pointerup', 'pointercancel'].forEach((ev) => document.addEventListener(ev, () => { const st = storyEl(); if (st) st.classList.remove('hold'); }));
    function storyTap(el) {
        const m = S.modal; if (!m || Date.now() - touch.at > 450) { touch.at = 0; return; }
        const r = el.getBoundingClientRect(); const left = r.width > 0 && touch.x - r.left < r.width * 0.33;
        storyGo((m.slide || 0) + (left ? -1 : 1));
    }
    // Cuando se llena la barra de la lámina, pasa a la siguiente
    document.addEventListener('animationend', (e) => { const t = e.target; if (!(t && t.matches && t.matches('.um-sbar i.run b')) || !storyOpen()) return; storyGo((S.modal.slide || 0) + 1); });
    // Después de cada dibujo de la pantalla: el cursor del buscador se queda al final y la historia retoma su reloj
    function after() {
        const box = document.getElementById('mi-um-q');
        if (box && document.activeElement === box) { try { box.setSelectionRange(box.value.length, box.value.length); } catch { /* sin cursor */ } }
        if (storyOpen()) storyArm();
    }

    // «Qué es» y «Qué puedes hacer»: lo que el servicio YA hace (texto propio de cada servicio; si falta una línea, no se pinta)
    function about(svc) {
        const has = (k) => Object.prototype.hasOwnProperty.call(TXT.es, k);
        const what = `um_about_${svc}_w`;
        if (!has(what)) return '';
        const items = [1, 2, 3].map((n) => `um_about_${svc}_${n}`).filter(has);
        const note = `um_about_${svc}_n`;
        return `<section class="um-about" aria-label="${esc(T('um_sheet_info'))}"><h3>${esc(T('um_a_what'))}</h3><p>${esc(T(what))}</p>${items.length ? `<h3>${esc(T('um_a_do'))}</h3><ul>${items.map((k) => `<li>${esc(T(k))}</li>`).join('')}</ul>` : ''}${has(note) ? `<p class="um-about-n"><strong>${esc(T('um_a_note'))}:</strong> ${esc(T(note))}</p>` : ''}</section>`;
    }
    // Los tres pasos de lo que va a pasar
    function steps(trial, set) {
        const rows = trial
            ? [[ICON.flag, T('um_s_t1_h'), T('um_s_t1')], [ICON.clock, T('um_s_t2_h', { n: set.trialDays }), T('um_s_t2')], [ICON.shield, T('um_s_t3_h'), T('um_s_t3')]]
            : [[ICON.flag, T('um_s_r1_h'), T('um_s_r1')], [ICON.clock, T('um_s_r2_h'), T('um_s_r2')], [ICON.shield, T('um_s_r3_h'), T('um_s_r3')]];
        return `<div class="um-steps">${rows.map((r) => `<div class="um-step"><span class="um-ci">${r[0]}</span><div><b>${esc(r[1])}</b><span>${esc(r[2])}</span></div></div>`).join('')}</div>`;
    }

    // La hoja de «Que me contacten»: el formulario (con el permiso de la persona) o, si ya lo pidió, el estado de su solicitud con cambiar y retirar
    const fmtIso = (iso) => { const d = new Date(iso); return iso && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
    const PREFS = ['morning', 'afternoon', 'night'];
    function contactView(m, u, { wrap, foot, closeBtn }) {
        const row = (k, v) => `<div class="um-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`;
        const person = (S.me && S.me.person) || {};
        const last4 = String(person.phone || '').replace(/\D/g, '').slice(-4);
        const c = m.ct || (u && u.contact) || { state: 'none' };
        const active = c.state === 'requested' || c.state === 'contacted';
        const err = m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : '';
        if (m.loading) return wrap(`<p class="mi-muted" role="status">${esc(T('um_sheet_loading'))}</p>${err}${foot(closeBtn(true))}`, '', true);
        if (active && !m.editing) {
            const done = c.state === 'contacted';
            const lead = m.done ? `<p class="um-done" role="status">${esc(T(m.done === 'saved' ? 'um_ct_saved' : 'um_ct_sent'))}</p>` : '';
            const rows = [row(T('um_ct_r_when'), fmtIso(c.requestedAt)), c.pref ? row(T('um_ct_r_pref'), T(`um_ct_pref_${c.pref}`)) : '', c.email ? row(T('um_ct_r_email'), c.email) : ''].join('');
            const state = `<p class="um-status um-st-${done ? 'ok' : 'info'}" role="status">${esc(T(done ? 'um_ct_st_done_h' : 'um_ct_st_req_h'))}</p><p class="um-ct-p">${esc(done ? T('um_ct_st_done', { date: fmtIso(c.contactedAt) }) : T('um_ct_st_req'))}</p>`;
            const body = `${state}<dl class="um-facts">${rows}</dl>${err}`;
            if (m.confirmWd) return wrap(`${body}<p class="um-legend" role="alert">${esc(T('um_ct_wd_q'))}</p>${foot(`<button type="button" class="mi-btn um-btn block" data-act="um-ct-withdraw-yes" ${m.busy ? 'disabled' : ''}>${esc(m.busy ? T('um_busy') : T('um_ct_wd_yes'))}</button><button type="button" class="um-link" data-act="um-ct-keep" data-um-first>${esc(T('um_ct_wd_no'))}</button>`)}`, lead, true);
            return wrap(body + foot(`<button type="button" class="mi-btn um-btn block" data-act="um-ct-edit" data-um-first>${esc(T('um_ct_edit'))}</button><button type="button" class="um-link" data-act="um-ct-withdraw">${esc(T('um_ct_withdraw'))}</button>${closeBtn(false)}`), lead, true);
        }
        // el formulario: pedir por primera vez, pedir otra vez después de retirar, o cambiar los datos de una solicitud que ya existe
        const withdrawn = c.state === 'withdrawn' && !m.editing;
        const chips = PREFS.map((p) => `<button type="button" class="um-fchip${m.pref === p ? ' on' : ''}" data-act="um-pref" data-v="${p}" aria-pressed="${m.pref === p}">${esc(T(`um_ct_pref_${p}`))}</button>`).join('');
        const who = `<dl class="um-facts">${row(T('um_ct_name'), person.name || '')}${row(T('um_ct_phone'), last4 ? T('um_ct_phone_v', { phone: `••••${last4}` }) : '')}</dl><p class="um-ct-p um-ct-small">${esc(T('um_ct_acct'))}</p>`;
        const fields = `<div class="mi-field"><label for="um-ct-email">${esc(T('um_ct_email'))}</label><input id="um-ct-email" type="text" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="120" placeholder="${esc(T('um_ct_email_ph'))}" value="${esc(m.email)}"><span class="mi-muted um-ct-small">${esc(T('um_ct_email_h'))}</span></div>
            <div class="mi-field" role="group" aria-labelledby="um-ct-when"><span class="mi-label" id="um-ct-when">${esc(T('um_ct_when'))}</span><div class="um-ct-chips">${chips}</div></div>`;
        const consent = m.editing
            ? `<p class="um-ct-p um-ct-small">${esc(T('um_ct_consent_ok'))}</p>`
            : `<label class="um-ct-consent"><input type="checkbox" id="um-ct-consent" data-um-first ${m.consent ? 'checked' : ''}><span>${esc(T('um_ct_consent'))}</span></label><p class="um-ct-p um-ct-small">${esc(T('um_ct_priv'))}</p><p class="um-ct-p um-ct-small">${esc(T('um_ct_legal'))}</p>`;
        const lead = withdrawn ? `<p class="um-legend" role="status">${esc(T('um_ct_wd_note'))}</p>` : '';
        const ok = m.editing || m.consent;
        const go = `<button type="button" class="mi-btn um-btn block" id="um-ct-go" data-act="um-ct-send" ${m.busy || !ok ? 'disabled' : ''}>${esc(m.busy ? T('um_busy') : T(m.editing ? 'um_ct_save' : 'um_ct_send'))}</button>`;
        return wrap(`<p class="um-ct-p">${esc(T('um_ct_intro'))}</p>${who}<div class="um-ct-form">${fields}${consent}</div>${err}${foot(go + closeBtn(false))}`, lead, true);
    }

    // LA HOJA de un servicio (sale al tocar su ícono): cómo va la persona, «Abrir» (o lo que toque), «Conocer el servicio» y «Que me contacten»
    function hubView(m, look, u, closeBtn) {
        const def = defsNow.find((d) => d.id === m.svc) || { id: m.svc, sub: '' };
        const p = pillOf(u); const [, stText] = statusOf(u); const what = `um_about_${m.svc}_w`;
        const go = actName(def.openAttrs); const gs = actSvc(def.openAttrs);
        const openBtn = go ? `<button type="button" class="mi-btn um-btn" data-act="um-go" data-go="${esc(go)}" data-gsvc="${esc(gs)}" data-um-first>${esc(T('open'))}</button>` : '';
        const know = `<button type="button" class="um-link" data-act="um-info" data-svc="${esc(m.svc)}">${esc(T('um_sheet_info'))}</button>`;
        const pill = stText ? `<div class="um-sr"><span class="um-pill um-p-${p ? p.cls : 'so'}" role="status">${esc(u && u.state === 'not_ready' ? T('um_p_soon') : stText)}</span></div>` : '';
        const ct = ctActive(u) ? `<div class="um-sr"><span class="um-pill um-p-wt"><i class="um-dot"></i>${esc(T(ctOf(u) === 'contacted' ? 'um_ct_tag_done' : 'um_ct_tag_req'))}</span></div>` : '';
        const bar = p && p.bar != null ? `<div class="um-prog" aria-hidden="true"><i style="width:${p.bar}%"></i></div>` : '';
        const note = p && p.note ? `<p class="um-note-sm">${esc(p.note)}</p>` : '';
        const about = kindOf(u) === 'avail' && hasText(what) ? `<p class="um-bw">${esc(T(what))}</p>` : '';
        const body = `<span class="um-grab" aria-hidden="true"></span><h2 id="um-sheet-t" class="um-sheet-hd"><span class="um-sheet-logo">${look.logo}</span><span>${esc(look.title)}${def.badge || ''}<small class="mi-muted">${esc(def.sub)}</small></span></h2>${H.ribbon ? H.ribbon(m.svc) : ''}${pill}${ct}${bar}${note}${about}`;
        return `<div class="mi-modal-bg um-bg um-hubbg" role="presentation"><div class="mi-modal um-sheet um-hub" role="dialog" aria-modal="true" aria-labelledby="um-sheet-t"><div class="um-body">${body}</div><div class="um-foot"><div class="um-acts">${buttonsOf(m.svc, u, openBtn)}${know}</div>${closeBtn(false)}</div></div></div>`;
    }

    // La hoja del servicio (role dialog; el fondo y la tecla Esc cierran como en las demás hojas de la app). Siempre empieza por la explicación del servicio.
    function modal(m) {
        const look = H.look(m.svc); const set = settings(m.svc); const u = me(m.svc);
        const info = m.mode === 'info'; const trial = m.mode === 'trial';
        const contact = m.mode === 'contact';
        const sub = T(info ? 'um_sheet_info' : contact ? 'um_ct_title' : trial ? 'um_sheet_try' : 'um_sheet_sub');
        const title = `<h2 id="um-sheet-t" class="um-sheet-hd"><span class="um-sheet-logo">${look.logo}</span><span>${esc(look.title)}<small class="mi-muted">${esc(sub)}</small></span></h2>`;
        const closeBtn = (first) => `<button type="button" class="um-link um-close" data-act="um-close" ${first ? 'data-um-first' : ''}>${esc(T('um_sheet_close'))}</button>`;
        // el pie va FUERA del cuerpo que se desplaza (foot() lleva una marca y wrap() lo separa): así los botones siempre se ven y nada queda debajo de ellos
        const FOOT = '<!--um-foot-->';
        const foot = (inner) => `${FOOT}<div class="um-foot">${inner}</div>`;
        const wrap = (inner, lead, bare) => {
            const i = inner.indexOf(FOOT);
            const body = i < 0 ? inner : inner.slice(0, i); const ft = i < 0 ? '' : inner.slice(i + FOOT.length);
            return `<div class="mi-modal-bg um-bg" role="presentation"><div class="mi-modal um-sheet" role="dialog" aria-modal="true" aria-labelledby="um-sheet-t"><div class="um-body">${title}${lead || ''}${bare ? '' : about(m.svc)}${body}</div>${ft}</div></div>`;
        };
        const note = `<p class="um-trust">${ICON.lock}<span>${esc(T('um_nocard'))}</span></p>`;
        if (m.mode === 'hub') return hubView(m, look, u, closeBtn);
        if (info) return storyView(m, look, u); // «Conocer»: la historia del servicio (láminas que avanzan solas)
        if (contact) return contactView(m, u, { wrap, foot, closeBtn });
        if (u && u.state === 'not_ready') return wrap(`<p class="um-legend" role="status">${esc(T('um_not_ready'))}</p>${foot(closeBtn(true))}`);
        if (!set) {
            return wrap(loadErr
                ? `<p class="mi-err" role="alert">${esc(T('um_sheet_err'))}</p>${foot(`<button type="button" class="mi-btn um-btn block" data-act="um-retry" data-um-first>${esc(T('um_retry'))}</button>${closeBtn(false)}`)}`
                : `<p class="mi-muted" role="status">${esc(T('um_sheet_loading'))}</p>${foot(closeBtn(true))}`);
        }
        const row = (k, v, undef) => `<div class="um-row"><dt>${esc(k)}</dt><dd${undef ? ' class="um-undef"' : ''}>${esc(v)}</dd></div>`;
        const price = set.priceCents == null ? row(T('um_price'), T('um_price_undef'), true) : row(T('um_price'), T('um_price_month', { price: money(set.priceCents) }));
        const last = trial ? row(T('um_trial_days'), T('um_days', { n: set.trialDays })) : (set.howToPay ? row(T('um_how'), set.howToPay) : row(T('um_how'), T('um_how_undef'), true));
        const facts = `<dl class="um-facts">${row(T('um_plan'), set.planName || '')}${price}${last}</dl>`;
        const [stCls, stText] = statusOf(u);
        const status = stText && !(u && u.state === 'none') ? `<p class="um-status um-st-${stCls || 'plain'}" role="status">${esc(T('um_status'))}: ${esc(stText)}</p>` : '';
        if (m.done) return wrap(`${facts}${status}${note}${foot(closeBtn(true))}`, `<p class="um-done" role="status">${esc(T(m.done === 'sent' ? 'um_req_done' : 'um_req_pending'))}</p>`); // el aviso va ARRIBA: así se ve sin bajar
        // ¿Todavía se puede lo que pidió? (la ficha pudo cambiar mientras la hoja estaba abierta)
        let blocked = '';
        // durante la PRUEBA sí se puede pedir la contratación (el servidor lo acepta); solo «abierto para todas» y «contratado» ya no lo necesitan
        if (u && (trial ? u.access : (u.state === 'open_all' || u.state === 'contracted'))) blocked = T('um_has_access');
        else if (u && u.state === 'closed') blocked = T('um_closed_note');
        else if (trial && u && u.trialUsed) blocked = T('um_trial_used');
        else if (!trial && u && u.requested) blocked = T('um_req_pending');
        if (blocked) return wrap(`${facts}${status}<p class="um-legend" role="status">${esc(blocked)}</p>${note}${foot(closeBtn(true))}`);
        const go = `<button type="button" class="mi-btn um-btn block" data-act="um-confirm" data-um-first ${m.busy ? 'disabled' : ''}>${esc(m.busy ? T('um_busy') : T(trial ? 'um_btn_start' : 'um_btn_request'))}</button>`;
        return wrap(`${facts}${status}${steps(trial, set)}${note}${m.error ? `<p class="mi-err" role="alert">${esc(m.error)}</p>` : ''}${foot(go + closeBtn(false))}`);
    }

    async function click(act, el) {
        switch (act) {
            case 'um-info': openSheet(el.dataset.svc, 'info', el); break;
            case 'um-try': openSheet(el.dataset.svc, 'trial', el); break;
            case 'um-sub': openSheet(el.dataset.svc, 'request', el); break;
            case 'um-to-try': if (S.modal && S.modal.type === 'um-sheet') { S.modal.mode = 'trial'; S.modal.error = ''; H.render(); if (!list) load(); } break;
            case 'um-to-sub': if (S.modal && S.modal.type === 'um-sheet') { S.modal.mode = 'request'; S.modal.error = ''; H.render(); if (!list) load(); } break;
            case 'um-close': closeSheet(); break;
            case 'um-svc': opener = el; S.modal = { type: 'um-sheet', svc: el.dataset.svc, mode: 'hub', busy: false, error: '', done: '' }; H.render(); break;
            case 'um-go': { const go = el.dataset.go; const gs = el.dataset.gsvc; S.modal = null; opener = null; query = ''; H.render(); if (go && H.press) H.press(go, gs ? { svc: gs } : {}); break; }
            case 'um-view': view = el.dataset.v === 'list' ? 'list' : 'grid'; H.store.set('umView', view); H.render(); { const b = document.querySelector(`.um-vw [data-v="${view}"]`); if (b) b.focus({ preventScroll: true }); } break;
            case 'um-qclear': { query = ''; const box = document.getElementById('mi-um-q'); if (box) box.value = ''; repaint(); if (box) box.focus(); break; }
            case 'um-filter': { flt = el.dataset.f || 'all'; H.render(); const b = document.querySelector(`.um-fil [data-f="${flt}"]`); if (b) b.focus({ preventScroll: true }); break; }
            case 'um-tap': storyTap(el); break;
            case 'um-prev': if (S.modal) storyGo((S.modal.slide || 0) - 1); break;
            case 'um-next': if (S.modal) storyGo((S.modal.slide || 0) + 1); break;
            case 'um-pause': storyPause(); break;
            case 'um-confirm': await confirm(); break;
            case 'um-contact': openContact(el.dataset.svc, el); break;
            case 'um-to-contact': if (S.modal && S.modal.type === 'um-sheet') openContact(S.modal.svc, opener); break;
            case 'um-pref': if (S.modal && S.modal.mode === 'contact') { const v = el.dataset.v; S.modal.pref = S.modal.pref === v ? '' : v; document.querySelectorAll('[data-act="um-pref"]').forEach((b) => { const on = b.dataset.v === S.modal.pref; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); } break;
            case 'um-ct-send': await sendContact(); break;
            case 'um-ct-edit': if (S.modal && S.modal.mode === 'contact') { S.modal.editing = true; S.modal.done = ''; S.modal.error = ''; H.render(); } break;
            case 'um-ct-withdraw': if (S.modal && S.modal.mode === 'contact') { S.modal.confirmWd = true; S.modal.error = ''; H.render(); } break;
            case 'um-ct-keep': if (S.modal && S.modal.mode === 'contact') { S.modal.confirmWd = false; H.render(); } break;
            case 'um-ct-withdraw-yes': await withdrawContact(); break;
            case 'um-retry': list = null; load(); H.render(); break;
            default: break;
        }
    }
    // Tocar fuera de la hoja de un servicio la cierra
    document.addEventListener('click', (event) => { const t = event.target; if (t && t.classList && t.classList.contains('um-hubbg') && S.modal && S.modal.mode === 'hub') closeSheet(); });
    // Esc cierra la hoja y devuelve el foco al botón que la abrió; Tab no se sale de la hoja mientras está abierta
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.target && event.target.id === 'mi-um-q') { event.target.blur(); return; }
        if (event.key === 'Escape' && S.modal && S.modal.type === 'um-sheet') { event.stopImmediatePropagation(); closeSheet(); return; }
        if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && storyOpen()) { storyGo((S.modal.slide || 0) + (event.key === 'ArrowRight' ? 1 : -1)); return; }
        if (event.key !== 'Tab' || !S.modal || S.modal.type !== 'um-sheet') return;
        const dlg = document.querySelector('.um-sheet'); if (!dlg) return;
        const items = [...dlg.querySelectorAll('button:not([disabled]), input:not([disabled])')].filter((b) => !b.closest('[hidden]')); if (!items.length) return; // los botones de una lámina escondida no cuentan
        const first = items[0]; const last = items[items.length - 1];
        if (!dlg.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    // Lo que se escribe en la hoja de contacto se guarda sin volver a dibujar (así no se pierde el cursor); marcar la casilla enciende o apaga el botón
    const input = (event) => { const t = event.target; if (t && t.id === 'mi-um-q') { query = t.value; repaint(); return true; } if (!t || t.id !== 'um-ct-email' || !S.modal || S.modal.mode !== 'contact') return false; S.modal.email = t.value; return true; };
    const change = (event) => {
        const t = event.target; if (!t || t.id !== 'um-ct-consent' || !S.modal || S.modal.mode !== 'contact') return false;
        S.modal.consent = !!t.checked; const go = document.getElementById('um-ct-go'); if (go) go.disabled = !t.checked || !!S.modal.busy;
        return true;
    };
    const reset = () => { list = null; loading = false; loadErr = false; opener = null; flt = 'all'; query = ''; view = ''; defsNow = []; };
    return { list: listView, modal, click, input, change, focus, after, reset, statusOf, state: (svc) => (me(svc) ? me(svc).state : '') };
};
})();
