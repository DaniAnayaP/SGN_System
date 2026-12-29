// ---------------------------------------------------------------------------
// CHECADOR «MI EQUIPO» (Daniel, 2026-12-22: «un grupo de relación de checadas con ciertas personas… para mi equipo de trabajo o mi negocio en caso de que no haya contratado un negocio desde SGN») · lo que SOLO tiene el modo «Mi equipo»
// del Checador en Umbral (App 2, /mi). Este archivo NO hace nada al cargarse: solo define window.ChkTeam; mi-chk.js lo arma (ChkTeam.make(H)) y le da los clics, los envíos y la barra de abajo. Sin él, el Checador sigue como siempre.
//   · INICIO de «Mi equipo»: los grupos que administro y los grupos donde checo; «Crear un grupo» (hasta 3) y «Tengo un código».
//   · DUEÑO de un grupo (4 secciones): Hoy (quién está checando) · Horas (por persona, semana / quincena / mes, y el CSV) · Personas (invitar con un código de un solo uso, quitar) · Reglas (nombre, tolerancia, horario, lugares, borrar).
//   · INTEGRANTE: la misma pantalla de checar de siempre (ChkMine.js + chk-personal.js) con el horario del grupo, y «Mi grupo»: las reglas, LO QUE VE quien administra de él/ella (la misma consulta del servidor) y «Salir del grupo».
//   · Unirse: se escribe el código, se LEE exactamente lo que se va a ver y se acepta. Todo lo que viene del servidor pasa por esc(). Es un registro de horas entre la persona y su equipo; no es una nómina ni sustituye un contrato.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TEXTS = {
    es: {
        tm_h: 'h', tm_min: 'min', tm_title: 'Mi equipo', tm_legal: 'Es un registro de horas entre tú y tu equipo; no es una nómina ni sustituye un contrato.',
        tm_home_p: 'Arma grupos para checar con las personas de tu equipo, aunque tu negocio no use SGN. Tú ves las horas; ellas checan gratis.', tm_owned_h: 'Grupos que administro', tm_member_h: 'Grupos donde checo', tm_none_owned: 'Todavía no administras ningún grupo.',
        tm_new: 'Crear un grupo', tm_new_name: 'Nombre del grupo (por ejemplo, Taller Centro)', tm_new_do: 'Crear grupo', tm_join: 'Tengo un código', tm_open: 'Abrir', tm_people_1: '1 persona', tm_people_n: '{n} personas', tm_pending_n: '{n} invitación(es) sin usar', tm_paused: 'En pausa',
        tm_need_h: 'Para crear tu equipo necesitas el servicio Checador', tm_need_p: 'Empieza tu mes de prueba (30 días gratis). Las personas de tu equipo checan gratis.', tm_need_btn: 'Empezar mi mes de prueba', tm_limit: 'Ya tienes 3 grupos. Borra uno para crear otro.',
        tm_st_off: 'Hoy no le toca', tmh_c_off: 'no les toca hoy', tmh_nobody_shift: 'Hoy nadie tiene turno.', tm_mk_work: 'Trabajo', tm_mk_rest: 'Descanso', tm_mk_obl: 'Descanso obligatorio', tm_mk_fes: 'Festivo', tm_mk_asu: 'Asueto', tm_mk_vac: 'Vacaciones', tm_mk_inc: 'Incapacidad', tm_mk_per: 'Permiso',
        tmh_xt_h: 'Tiempo extra agregado', tmh_xt_p: 'Tiempo extra que no se checó: cuenta en sus horas solo si lo autorizas.', tmh_xt_line: '{d} · de {a} a {b} · {m}', tmh_xt_yes_for: 'Autorizar el tiempo extra de {name}', tmh_xt_no_for: 'No autorizar el tiempo extra de {name}', tmh_xt_done_yes: 'Tiempo extra autorizado: ya cuenta en sus horas.', tmh_xt_done_no: 'No autorizado: ese rato no cuenta.', tm_xs_pending: 'Por autorizar', tm_xs_approved: 'Autorizado', tm_xs_rejected: 'No autorizado',
        tm_cal_h: 'Días festivos y permisos', tm_cal_p: 'Festivos y asuetos del grupo, o vacaciones, permisos e incapacidades de una persona. Esos días no cuentan como falta ni retardo.', tm_cal_btn: 'Abrir el año del grupo', tm_cal_back: '‹ Administrar grupo', tm_cal_who: '¿De quién?', tm_cal_all: 'Todo el grupo',
        tm_cal_note_all: 'Los descansos obligatorios ya vienen marcados. Lo que marques vale para todo el grupo.', tm_cal_note_one: 'Vale solo para {name}. Lo que marques aquí manda sobre lo del grupo.', tm_cal_reset: 'Dejarlo como dice el horario', tm_cal_reset_one: 'Dejarlo como el grupo',
        tmXtText: 'Si trabajaste un rato y no lo checaste, agrégalo aquí. Cuenta cuando quien administra el grupo lo autorice.', tmXtSent: 'Mandado. Cuenta cuando quien administra el grupo lo autorice.', tmXtSave: 'Mandar a autorizar', tmXtNeed: 'Escribe de qué hora a qué hora y qué hiciste.',
        tm_back: '‹ Mis grupos', tm_back_in: '‹ Volver', tm_face: 'Confirmada', tm_nav_punch: 'Checar', tm_nav_days: 'Mis checadas', tm_nav_stats: 'Análisis', tm_nav_home: 'Mis grupos', tm_nav_group: 'Mi grupo', tm_load: 'Cargando…', tm_retry: 'Reintentar', tm_err: 'No se pudo cargar. Revisa tu internet.',
        tm_today_h: 'Quién está checando hoy', tm_st_in: 'Trabajando', tm_st_break: 'En descanso', tm_st_out: 'Ya salió', tm_st_none: 'Sin checar', tm_st_forgot: 'Turno abierto de más', tm_since: 'desde las {t}', tm_late: '{n} min tarde', tm_inside: 'Dentro del lugar', tm_outside: 'Fuera del lugar', tm_noloc: 'Sin ubicación',
        tm_summary: '{a} trabajando · {b} en descanso · {c} ya salieron · {d} sin checar', tm_nobody: 'Todavía no hay personas en el grupo. Invita a la primera en «Administrar grupo».', tm_pend_line: '{n} invitación(es) esperando a que la usen.', tm_worked_today: 'Hoy: {t}',
        tm_per_week: 'Semana', tm_per_fort: 'Quincena', tm_per_month: 'Mes', tm_hours_h: 'Horas por persona', tm_k_worked: 'Trabajado', tm_k_xday: 'Extra por día', tm_k_xweek: 'Extra de la semana', tm_k_late: 'Retardos', tm_k_abs: 'Faltas', tm_k_out: 'Fuera del lugar', tm_total: 'Total del grupo',
        tm_nohours: 'Todavía no hay personas con horas en este periodo.', tm_xnote: '«Extra por día» es lo que pasan del horario de cada día. «Extra de la semana» es lo que pasan del total de la semana. Son dos formas de contarlo; no se suman.', tm_csv: 'Descargar el CSV de horas', tm_csv_done: 'Listo, se descargó el archivo.',
        tm_detail_days: 'Días de {name}', tm_no_days: 'Sin checadas en este periodo.', tm_where: 'Ver dónde', tm_where_none: 'Ese día no hay ubicaciones guardadas.', tm_kind_meal_start: 'Salida a comer', tm_kind_meal_end: 'Regreso de comer', tm_st_meal: 'En comida', tmh_meal_dur: 'Comida · {t}', tmh_early: 'Salida antes de tiempo: faltaron {t}', tm_au_pending: 'Por autorizar', tm_au_yes: 'Autorizada', tm_au_no: 'No autorizada', tm_au_covered: 'Ya completó su día',
        tmh_auth_h: 'Por autorizar ({n})', tmh_auth_p: 'Salidas antes de tiempo. Lo que decidas no cambia sus horas: solo queda escrito.', tmh_auth_line: '{d} · salió a las {t} · faltaron {m}', tmh_auth_nonote: 'Sin observación', tmh_auth_yes: 'Autorizar', tmh_auth_no: 'No autorizar', tmh_auth_yes_for: 'Autorizar la salida de {name}', tmh_auth_no_for: 'No autorizar la salida de {name}', tmh_auth_done_yes: 'Salida autorizada.', tmh_auth_done_no: 'Quedó como no autorizada.',
        tm_c5: 'Las observaciones que escribas si sales antes de tiempo o si agregas tiempo extra, para autorizarlos o no.', tm_kind_in: 'Entrada', tm_kind_out: 'Salida', tm_kind_break_start: 'Descanso', tm_kind_break_end: 'Regreso', tm_map: 'Ver en el mapa',
        tm_people_h: 'Personas del grupo', tm_inv_h: 'Invitar a una persona', tm_inv_label: 'Nombre de la persona (así la verás tú)', tm_inv_do: 'Crear invitación', tm_inv_code_h: 'Invitación lista para {label}', tm_inv_code_p: 'Dale este código. Vale 7 días y se usa una sola vez. Ella o él lo escribe en Umbral, en «Tengo un código» (en Servicios, o en Cuenta › Mi perfil › Checador). El código solo se ve ahora.',
        tm_copy: 'Copiar código', tm_share: 'Compartir', tm_copied: 'Código copiado.', tm_share_msg: 'Te invito a checar en el grupo «{g}» con Umbral. Tu código (vale 7 días, un solo uso): {code}. En Umbral: «Tengo un código» (en Servicios, o en Cuenta › Mi perfil › Checador).', tm_inv_close: 'Listo',
        tm_pend_h: 'Invitaciones sin usar', tm_revoke: 'Anular', tm_expires: 'vence el {d}', tm_members_h: 'Integrantes', tm_rename: 'Cambiar nombre', tm_remove: 'Quitar', tm_remove_ask: '¿Quitar a «{name}»? Se conservan sus horas ya trabajadas y se borra su ubicación exacta.', tm_remove_yes: 'Sí, quitar', tm_no: 'No',
        tm_state_left: 'salió', tm_state_removed: 'la quitaron', tm_gone: 'Persona que salió', tm_nomembers: 'Todavía no hay integrantes.', tm_save: 'Guardar', tm_saved: 'Guardado.', tm_removed: 'Listo, se quitó del grupo.', tm_revoked: 'Invitación anulada.',
        tm_rules_h: 'Reglas del grupo', tm_name: 'Nombre del grupo', tm_tol: 'Tolerancia de entrada (minutos)', tm_tol_hint: 'Quien llega hasta la hora de entrada más esta tolerancia no tiene retardo.', tm_sched_h: 'Horario', tm_sched_p: 'A qué hora entran y cuántas horas trabajan cada día. Lo que pasen de esas horas es tiempo extra (por día y por semana).',
        tm_start: 'Entra', tm_hours: 'Trabaja', tm_d0: 'Lunes', tm_d1: 'Martes', tm_d2: 'Miércoles', tm_d3: 'Jueves', tm_d4: 'Viernes', tm_d5: 'Sábado', tm_d6: 'Domingo', tm_rest: 'Descanso', tm_admin: 'Administrar', tm_admin_full: 'Administrar grupo', tm_back_sum: '‹ Análisis', tm_empty_punch: 'Todavía no estás en ningún grupo. Crea el tuyo o entra con tu código en Mi perfil: se hace una sola vez.', tm_empty_btn: 'Mis empleos y grupos', tm_fill: 'Atajo: 8 h de lunes a viernes', tm_places_h: 'Lugares del grupo', tm_places_p: 'Donde se checa. Si alguien checa fuera, solo se marca; nunca se le impide checar.',
        tm_place_name: 'Nombre del lugar', tm_place_radius: 'Qué tan cerca cuenta como «dentro»', tm_place_add: 'Agregar lugar con mi ubicación actual', tm_place_none: 'Todavía no hay lugares.', tm_place_note: 'Tu celular te pedirá permiso. El lugar se guarda cifrado.', tm_place_nogeo: 'No pudimos saber dónde estás. Revisa el permiso de ubicación de tu celular.', tm_m: '{m} m',
        tm_del_h: 'Borrar el grupo', tm_del_btn: 'Borrar este grupo', tm_del_ask: '¿Borrar «{name}»? Se borran sus personas, reglas y checadas. No se puede deshacer.', tm_del_yes: 'Sí, borrar todo', tm_group_created: 'Grupo creado.',
        tm_join_h: 'Unirme a un grupo', tm_join_p: 'Escribe el código que te dio quien administra el grupo.', tm_join_code: 'Código', tm_join_next: 'Continuar', tm_cancel: 'Cancelar', tm_consent_h: 'Antes de unirte', tm_consent_group: 'Grupo: «{g}»', tm_consent_as: 'Quien lo administra te verá como «{label}».',
        tm_consent_sees: 'Verá, SOLO de lo que checas dentro de este grupo:', tm_c1: 'Tu entrada, tus descansos, tu comida y tu salida, con la hora.', tm_c2: 'Las horas que trabajas y tu tiempo extra.', tm_c3: 'Tus retardos y faltas, según el horario del grupo.', tm_c4: 'Dónde estabas en el momento de checar, si das el permiso de ubicación de tu celular. Se guarda cifrado.',
        tm_consent_not: 'NO verá tu Checador personal, tu nombre, tu celular ni tus otros grupos. Tú ves lo mismo que él o ella ve de ti, en «Mi grupo».', tm_consent_leave: 'Puedes salirte cuando quieras. Al salirte, quien administra conserva las horas que ya trabajaste y se borra tu ubicación exacta.',
        tm_consent_ok: 'Acepto y me uno', tm_joined: 'Listo, ya eres parte de «{g}».',
        tmTabGroup: 'Mi grupo', tmToday: 'Hoy · horario de «{g}»: {t}', tmRest: 'Hoy es día de descanso en «{g}»', tmRestText: 'Lo que trabajes hoy cuenta como tiempo extra.', tmNoSched: 'Quien administra «{g}» todavía no pone el horario: por ahora no se calcula tiempo extra.', tmLegal: 'Es un registro de horas entre tú y tu equipo; no es una nómina ni sustituye un contrato.',
        // FOTO AL CHECAR (Daniel, 2026-12-29; apagada de fábrica)
        tm_ph_ask: 'Pedir foto al checar', tm_ph_ask_p: 'Tu equipo se toma una foto de la cara al checar Entrada y Salida, y tú la revisas. Cada persona decide si acepta; sin foto, su checada se guarda igual. No hay comparación automática. Las fotos de las checadas se borran a los 30 días.',
        tm_ph_on: 'Sí', tm_ph_off: 'No', tm_ph_on_done: 'Listo: a cada persona se le pedirá permiso la próxima vez que cheque.', tm_ph_off_done: 'Ya no se pide foto al checar.',
        tm_ph_review_h: 'Revisa una checada', tm_ph_photo_h: 'Foto de la checada', tm_ph_line: '{name} · {kind} {t}', tm_ph_ref: 'Su foto', tm_ph_ref_at: 'del {d}', tm_ph_noref: 'Sin foto de referencia', tm_ph_today_shot: 'Checada de hoy', tm_ph_day_shot: 'Checada del {d}',
        tm_ph_yes: 'Sí es', tm_ph_no: 'No coincide', tm_ph_note: 'Si marcas «No coincide», la checada queda señalada, te sale el aviso en la campana y la persona lo ve. La checada no se borra.', tm_ph_first: 'Es su primera foto y quedó como «Su foto»: revisa que sea la persona.',
        tm_ph_list_h: 'Fotos de hoy', tm_ph_flag_list_h: 'Señaladas de otros días', tm_ph_left_n: '{n} por revisar', tm_ph_chip_none: 'Sin foto', tm_ph_chip_new: 'Por revisar', tm_ph_chip_ok: 'Sí es', tm_ph_chip_no: 'No coincide', tm_ph_chip_with: 'Con foto', tm_ph_gone: 'La foto ya se borró',
        tm_ph_done_ok: 'Listo: quedó como «Sí es».', tm_ph_done_no: 'Quedó señalada. La persona lo verá.', tm_ph_see_aria: 'Ver la foto de {name}: {kind} {t}', tm_ph_alt_ref: 'Foto de referencia de {name}', tm_ph_alt_shot: 'Foto de la checada de {name}',
        tm_ph_h: 'Foto al checar', tm_ph_ok_since: 'Aceptaste el {d}.', tm_ph_mine: 'Tu foto de referencia', tm_ph_keep: 'Las fotos de tus checadas se borran solas a los {n} días. Las ve solo quien administra el grupo.',
        tm_ph_asks: 'Este grupo pide foto al checar. Tú decides: sin foto, tu checada se guarda igual.', tm_ph_said_no: 'Dijiste que no: tus checadas se guardan «Sin foto».', tm_ph_stopped: 'El grupo ya no pide foto al checar.',
        tm_ph_accept: 'Aceptar y tomar mi foto', tm_ph_again: 'Cambiar mi foto', tm_ph_withdraw: 'Retirar mi permiso', tm_ph_withdraw_ask: '¿Retirar tu permiso? Se borran tu foto de referencia y las de tus checadas. Tus horas se quedan.', tm_ph_withdraw_yes: 'Sí, retirar y borrar', tm_ph_withdrawn: 'Listo: se borraron tus fotos.', tm_ph_saved: 'Tu foto quedó guardada.',
        tm_ph_flag_h: 'Checadas señaladas', tm_ph_flag_p: 'Quien administra marcó que la foto no coincide. Tu checada no se borró; si es un error, platícalo.',
        tm_ph_c_title: 'Foto al checar', tm_ph_c_lead: 'Tu grupo pide una foto de tu cara al checar Entrada y Salida.', tm_ph_c_1: 'Para qué: confirmar que quien checa eres tú. La revisa una persona; no hay reconocimiento facial automático.', tm_ph_c_2: 'Quién la ve: solo quien administra el grupo. Los demás integrantes no.',
        tm_ph_c_3: 'Cuánto se guarda: cada foto de checada, 30 días. Tu foto de referencia, mientras des permiso y sigas en el grupo. Van cifradas.', tm_ph_c_4: 'Puedes decir que no: tu checada se guarda igual, marcada «Sin foto». Y puedes retirar tu permiso cuando quieras: se borran tus fotos.',
        tm_ph_c_ok: 'Acepto', tm_ph_c_no: 'No, gracias', tm_ph_cancel: 'Cancelar', tm_ph_look: 'Mira a la cámara', tm_ph_opening: 'Abriendo la cámara…', tm_ph_take_in: 'Tomar foto y checar', tm_ph_take_ref: 'Tomar mi foto', tm_ph_skip: 'Checar sin foto', tm_ph_file: 'Usar la cámara del celular',
        tm_ph_nocam: 'No pudimos abrir la cámara. Puedes tomar la foto con la cámara del celular o checar sin foto.', tm_ph_bad: 'No se pudo usar esa imagen. Intenta otra vez.', tm_ph_foot: 'La foto queda solo en esta checada. La ve quien revisa tus horas.', tm_ph_foot_ref: 'Esta será «Su foto», para comparar tus checadas. Solo la ve quien administra el grupo.',
        tm_ph_queued: 'Sin señal: tu checada se guarda sin foto.', tm_ph_fail: 'Tu checada quedó guardada; la foto no se pudo subir.', tm_ph_join_li: 'Este grupo pide foto al checar: te preguntamos antes de usar tu cámara y puedes decir que no.',
        tmConsentNeverPhoto: 'Solo se guarda al checar, nunca en otro momento. SGN no guarda tu huella, no reconoce tu cara de forma automática y no se te sigue con el celular bloqueado. Si el grupo pide foto al checar, te preguntamos antes y puedes decir que no. La ve quien administra el grupo; los demás integrantes no.',
        tmPaused: 'Este grupo está en pausa: quien lo administra ya no tiene el servicio. Puedes ver tu historial o salirte.', tmConsentText: 'Para saber si checas dentro de un lugar del grupo, tu celular puede decir dónde estás en el momento de checar.', tmConsentNever: 'Solo se guarda al checar, nunca en otro momento. SGN no guarda tu cara ni tu huella, no se te toman fotos y no se te sigue con el celular bloqueado. La ve quien administra el grupo; los demás integrantes no.', tmPrivacy: 'Tu ubicación se guarda solo en el momento de checar y la ve quien administra el grupo. Fuera de eso, nunca.', tmPrivacyBody: 'La ubicación solo se guarda al checar Entrada, Salida o Descanso. Va cifrada. La ve quien administra este grupo, no los demás integrantes. Puedes quitar el permiso cuando quieras: seguirás pudiendo checar, marcado «Sin ubicación».',
        tmRulesH: 'Reglas de «{g}»', tmTol: 'Tolerancia de entrada: {n} min', tmNoPlaces: 'El grupo no tiene lugares marcados.', tmPlacesH: 'Lugares', tmVisH: 'Lo que ve quien administra el grupo', tmVisP: 'Esto es lo que ve de ti: estos totales y tus checadas en este grupo (están en «Mis checadas»). Te ve como «{label}». No ve tu Checador personal, tu nombre, tu celular ni tus otros grupos.',
        tmLeave: 'Salir del grupo', tmLeaveAsk: '¿Salir de «{g}»? Quien lo administra conserva las horas que ya trabajaste y se borra tu ubicación exacta.', tmLeaveYes: 'Sí, salir', tmLeft: 'Saliste del grupo.',
        tmKPerson: 'Tú', tmExtraNote: '«Extra por día» es lo que pasas del horario de cada día. «Extra de la semana» es lo que pasas del total de tu semana. Son dos formas de contarlo; no se suman.',
        tm_data_title: 'Mis datos del Checador de equipo', tm_data_hint: 'Los grupos que administras y tus checadas como integrante. Puedes descargarlos o borrarlos cuando quieras: tus grupos se borran y tus checadas quedan sin tu nombre y sin ubicación.', tm_dl: 'Descargar mis datos del equipo', tm_del_data: 'Borrar mis datos del equipo',
        tm_del_data_ask: 'Se borran los grupos que administras y tus checadas en los grupos donde checas quedan como «Persona que salió», sin ubicación. No se puede deshacer. Escribe tu PIN para confirmar.', tm_pin: 'Tu PIN', tm_del_do: 'Sí, borrar todo', tm_del_done: 'Se borraron tus datos del Checador de equipo.', tm_dl_done: 'Listo, se descargó tu archivo.',
        tm_e_BAD_CREDENTIALS: 'El PIN no es correcto.', tm_e_PIN: 'Escribe tu PIN de 4 a 6 números.', tm_e_LOCKED: 'Demasiados intentos. Espera un momento.',
        locOn: 'Tu ubicación solo se guarda en el momento de checar.', closedTitle: 'Este grupo no está disponible ahora', closedText: 'Puede que SGN tenga cerrado el Checador de equipo por ahora. Tus checadas siguen guardadas.', gpsHint: 'Si tu celular no da la ubicación, igual se guarda tu checada como «Sin ubicación».', pTarget: 'Horario del grupo', pColTarget: 'Horario',
        m_chk_t_xauth: 'Autoriza (o no) un tiempo extra que la persona no checó. Solo lo autorizado cuenta en sus horas.', m_chk_t_xauth_e: 'Ana se quedó a hacer inventario y lo agregó.',
        m_chk_t_cal: 'Abre el año del grupo: marcas festivos, asuetos y las vacaciones o permisos de cada quien.', m_chk_t_cal_e: 'El 24 de diciembre no se trabaja.',
        m_chk_t_cal_back: 'Regresa a «Administrar grupo».', m_chk_t_cal_back_e: 'Ya marcaste las vacaciones.',
        m_chk_t_cal_who: 'Elige si los días que marques son para todo el grupo o para una persona.', m_chk_t_cal_who_e: 'Las vacaciones de Ana.',
        m_chk_t_home: 'Regresa a la lista de tus grupos.', m_chk_t_home_e: 'Terminas de ver un grupo y vuelves a «Mis grupos».',
        m_chk_t_group: 'Abre ese grupo: si lo administras, ves quién está checando hoy; si solo checas en él, ves tu pantalla de checar.', m_chk_t_group_e: 'Tocas «Abrir» en «Taller Centro».',
        m_chk_t_admin: 'Abre las personas y las reglas del grupo: invitar, cambiar el horario, los lugares o borrar el grupo.', m_chk_t_admin_e: 'Entra alguien nuevo y le creas su invitación.',
        m_chk_t_admin_back: 'Regresa a la pantalla desde donde abriste «Administrar grupo».', m_chk_t_admin_back_e: 'Terminas de cambiar el horario y vuelves.',
        m_chk_t_hours_back: 'Regresa a Análisis.', m_chk_t_hours_back_e: 'Terminas de revisar las horas de tu gente.',
        m_chk_t_new: 'Muestra el campo para ponerle nombre a un grupo nuevo. Puedes tener hasta 3 grupos.', m_chk_t_new_e: 'Escribes «Taller Centro» y creas el grupo.',
        m_chk_t_join: 'Te pide el código que te dio quien administra un grupo, y luego te enseña lo que va a ver de ti antes de que aceptes.', m_chk_t_join_e: 'Tu jefe te dio un código y lo escribes aquí.',
        m_chk_t_period: 'Cambia el periodo de las horas: semana, quincena o mes.', m_chk_t_period_e: 'Quieres ver la quincena para calcular el pago.',
        m_chk_t_prev: 'Muestra el periodo anterior.', m_chk_t_prev_e: 'Revisas la quincena pasada.',
        m_chk_t_next: 'Muestra el periodo siguiente (no pasa del actual).', m_chk_t_next_e: 'Regresas a la quincena de hoy.',
        m_chk_t_csv: 'Baja un archivo CSV con las horas de cada persona en el periodo que estás viendo (se abre en Excel). Sirve para sacar la quincena.', m_chk_t_csv_e: 'Se lo mandas a tu contador.',
        m_chk_t_person: 'Abre el detalle de una persona del grupo: cada día con su hora de entrada y salida, su extra y sus retardos.', m_chk_t_person_e: 'Revisas por qué Ana tiene 3 retardos.',
        m_chk_t_where: 'Te dice dónde estaba la persona en el momento de cada checada de ese día (solo existe si ella dio el permiso de ubicación).', m_chk_t_where_e: 'Compruebas que checó dentro del taller.',
        m_chk_t_inv_copy: 'Copia el código de invitación. Se ve solo ahora, no se puede volver a ver.', m_chk_t_inv_copy_e: 'Lo pegas en un mensaje de WhatsApp.',
        m_chk_t_inv_share: 'Abre las opciones de compartir de tu celular con el mensaje y el código.', m_chk_t_inv_share_e: 'Se lo mandas por mensaje a la persona.',
        m_chk_t_inv_close: 'Cierra el código. Si no lo copiaste, anula la invitación y crea otra.', m_chk_t_inv_close_e: 'Ya lo mandaste y cierras.',
        m_chk_t_revoke: 'Anula una invitación que todavía no se usa: el código deja de servir.', m_chk_t_revoke_e: 'Te equivocaste de persona.',
        m_chk_t_remove: 'Quita a una persona del grupo. Te pregunta antes. Se conservan las horas que ya trabajó, pero se borra su ubicación exacta.', m_chk_t_remove_e: 'Ya no trabaja contigo.',
        m_chk_t_remove_yes: 'Confirma y quita a la persona del grupo.', m_chk_t_remove_yes_e: 'Tocas «Sí, quitar».',
        m_chk_t_remove_no: 'No quita a nadie.', m_chk_t_remove_no_e: 'Te arrepentiste.',
        m_chk_t_rename: 'Cambia el nombre con que ves a esa persona. Tú no ves su nombre real ni su celular.', m_chk_t_rename_e: 'Pasa de «Ana» a «Ana Mostrador».',
        m_chk_t_fill: 'Pone 8 horas de lunes a viernes de un golpe. Todavía no guarda: revisa y toca «Guardar».', m_chk_t_fill_e: 'Para no llenar los siete días uno por uno.',
        m_chk_t_place_del: 'Quita un lugar del grupo. Te pregunta antes. Las checadas viejas se quedan.', m_chk_t_place_del_e: 'Cerraste esa sucursal.',
        m_chk_t_place_del_yes: 'Confirma y quita ese lugar.', m_chk_t_place_del_yes_e: 'Tocas «Sí, quitar».',
        m_chk_t_place_del_no: 'No quita nada.', m_chk_t_place_del_no_e: 'Te arrepentiste.',
        m_chk_t_del: 'Prepara el borrado del grupo completo. Te pregunta antes.', m_chk_t_del_e: 'Cerraste el negocio.',
        m_chk_t_del_yes: 'Borra el grupo con sus personas, reglas y checadas. No se puede deshacer.', m_chk_t_del_yes_e: 'Confirmas que ya no lo quieres.',
        m_chk_t_del_no: 'No borra nada.', m_chk_t_del_no_e: 'Te arrepentiste.',
        m_chk_t_leave: 'Prepara tu salida del grupo. Te pregunta antes. Quien lo administra conserva las horas que ya trabajaste y se borra tu ubicación exacta.', m_chk_t_leave_e: 'Cambiaste de trabajo.',
        m_chk_t_leave_yes: 'Confirma y sales del grupo.', m_chk_t_leave_yes_e: 'Tocas «Sí, salir».',
        m_chk_t_leave_no: 'Te quedas en el grupo.', m_chk_t_leave_no_e: 'Te arrepentiste.',
        m_chk_t_back: 'Regresa a la lista de días de la persona.', m_chk_t_back_e: 'Terminas de ver el detalle y vuelves a las horas.',
        m_chk_t_retry: 'Vuelve a intentar cargar la lista de tus grupos.', m_chk_t_retry_e: 'Se fue el internet un momento.',
        m_chk_t_new_do: 'Crea el grupo con el nombre que escribiste.', m_chk_t_new_do_e: 'Escribes «Taller Centro» y lo creas.',
        m_chk_t_inv_do: 'Crea una invitación de un solo uso, válida 7 días, para la persona que nombraste. Te muestra el código una sola vez.', m_chk_t_inv_do_e: 'Invitas a «Ana».',
        m_chk_t_rel_do: 'Guarda el nuevo nombre de la persona.', m_chk_t_rel_do_e: 'Cambias «Ana» por «Ana Mostrador».',
        m_chk_t_rules_do: 'Guarda todo de una vez: el nombre del grupo, la tolerancia de entrada (minutos después de la hora que no cuentan como retardo) y el horario de cada día.', m_chk_t_rules_do_e: 'Pones 10 minutos de tolerancia, 8 h de lunes a viernes y guardas.',
        m_chk_t_place_do: 'Agrega un lugar del grupo con el nombre que escribiste y tu ubicación de ahora. Sirve para marcar si checaron dentro o fuera; nunca bloquea a nadie.', m_chk_t_place_do_e: 'Estás en el taller: escribes «Taller» y lo agregas.',
        m_chk_t_code_do: 'Revisa tu código y te muestra qué va a ver quien administra el grupo antes de que aceptes.', m_chk_t_code_do_e: 'Escribes el código que te dieron.',
        m_chk_t_consent_do: 'Acepta lo que se va a ver y te une al grupo. Puedes salirte cuando quieras.', m_chk_t_consent_do_e: 'Tocas «Acepto y me uno».',
        m_chk_t_download: 'Baja un archivo de texto con los grupos que administras y tus checadas como integrante.', m_chk_t_download_e: 'Quieres guardar una copia.',
        m_chk_t_data_ask: 'Te pide tu PIN y borra los grupos que administras; tus checadas en otros grupos quedan sin tu nombre y sin ubicación. No se puede deshacer.', m_chk_t_data_ask_e: 'Ya no usarás el Checador de equipo.',
        m_chk_t_data_do: 'Confirma con tu PIN y borra tus datos del Checador de equipo.', m_chk_t_data_do_e: 'Escribes tu PIN y borras todo.',
        m_chk_t_card_open: 'Abre el Checador de ese grupo para checar tu entrada, descanso y salida.', m_chk_t_card_open_e: 'Llegas al trabajo y tocas «Abrir».',
        m_chk_t_card_join: 'Te pide el código que te dio quien administra un grupo de checadas.', m_chk_t_card_join_e: 'Tu jefe te mandó un código.',
        tmh_today: 'Hoy · {d}', tmh_of: '{a} de {b}', tmh_checked: 'ya checaron', tmh_bar_aria: '{a} de {b} personas ya checaron hoy', tmh_c_out: 'Ya salieron', tmh_all_in: 'Todos ya checaron hoy.',
        tmh_open_since: 'desde {d} {t}', tmh_d_today: 'hoy', tmh_d_yest: 'ayer', tmh_since1: 'desde la {t}', tmh_out_at: 'Salida: {t}', tmh_more: 'Ver {n} más', tmh_less: 'Ver menos', tmh_refresh: 'Actualizar', tmh_updated: 'Actualizado a las {t}', tmh_updated1: 'Actualizado a la {t}',
        tmh_privacy: 'Solo ves lo que se checa en el lugar y el horario de este grupo. No ves su Checador personal ni su celular.', tmh_names: 'Los nombres son las etiquetas que tú pones; no ves nombres reales.', tmh_switch_aria: 'Cambiar de grupo', tmh_day_btn: 'Ver su día', tmh_day_btn_for: 'Ver el día de {name}',
        tmh_day_h: 'Hoy de {name}', tmh_day_none: 'Hoy no ha checado.', tmh_day_forgot: 'Hoy no ha checado: su turno de antes sigue sin cerrarse.', tmh_k_break: 'Descanso', tmh_k_breakmeal: 'Descanso y comida', tmh_break_dur: 'Descanso de {t}', tmh_week_btn: 'Ver los últimos 7 días', tmh_tl_aria: 'Su día', tmh_now_open: 'sigue abierto',
        tmh_cmp: 'Comparar con el periodo anterior', tmh_cmp_note: 'Se compara con el mismo tramo del periodo anterior ({d}): los mismos días que han corrido de este.', tmh_pct: 'Cumplimiento del horario: {n} %', tmh_pct_aria: 'Cumplimiento del horario: {n} por ciento', tmh_k_pct: 'Cumplimiento',
        tmh_pct_note: 'Es lo trabajado contra lo que pedía el horario hasta hoy, con tope de 100 %. Sirve para ver cómo va el periodo; no es una calificación. La lista va en orden alfabético, sin ranking.', tmh_of_sched: '{w} de {t}', tmh_vs: 'Antes: {w} · {p}',
        tmh_more_than: '{t} más que antes', tmh_less_than: '{t} menos que antes', tmh_pct_more: '{n} % más que antes', tmh_pct_less: '{n} % menos que antes', tmh_same: 'Igual que antes', tmh_csv2: 'Descargar el resumen con cumplimiento', tmh_csv2_hint: 'Es un segundo archivo; el CSV de horas de siempre no cambia.', tmh_nosched: 'Este grupo todavía no tiene horario, así que no se calcula el cumplimiento. Ponlo en «Administrar grupo».',
        m_chk_t_switch: 'Cambia al otro grupo que administras sin volver a «Mis grupos».', m_chk_t_switch_e: 'Revisas «Sucursal Norte» después de «Taller Centro».',
        m_chk_t_more: 'Muestra u oculta al resto de las personas de la lista de hoy. Quien falta o tiene algo raro siempre sale primero.', m_chk_t_more_e: 'Tienes 12 personas y quieres ver a todas.',
        m_chk_t_photo: 'Enciende o apaga que tu equipo se tome una foto al checar Entrada y Salida. Cada persona decide si acepta.', m_chk_t_photo_e: 'Lo enciendes y la próxima vez que Ana cheque se le pregunta si acepta.',
        m_chk_t_face_see: 'Muestra esa foto junto a «Su foto» para que la revises.', m_chk_t_face_see_e: 'Tocas la checada de Luis de las 8:02.',
        m_chk_t_face_yes: 'Marca que la foto de la checada sí es la persona.', m_chk_t_face_yes_e: 'Comparas las dos fotos y es Luis: «Sí es».',
        m_chk_t_face_no: 'Señala la checada: no se borra, te queda el aviso en la campana y la persona lo ve.', m_chk_t_face_no_e: 'En la foto aparece otra persona: «No coincide».',
        m_chk_t_face_accept: 'Das permiso para la foto al checar y tomas tu foto de referencia.', m_chk_t_face_accept_e: 'Antes dijiste que no y ahora quieres aceptar.',
        m_chk_t_face_again: 'Toma otra foto de referencia en lugar de la que está.', m_chk_t_face_again_e: 'Tu foto salió oscura: la cambias.',
        m_chk_t_face_withdraw: 'Retira tu permiso: se borran tus fotos y tus checadas siguen igual. Pide confirmación.', m_chk_t_face_withdraw_e: 'Ya no quieres que se te tome foto.',
        m_chk_t_face_withdraw_yes: 'Confirma que se borren tus fotos.', m_chk_t_face_withdraw_yes_e: 'Confirmas «Sí, retirar y borrar».',
        m_chk_t_face_withdraw_no: 'No cambia nada: tu permiso sigue.', m_chk_t_face_withdraw_no_e: 'Te equivocaste de botón.',
        m_chk_cam_ok: 'Aceptas la foto al checar; sigue la cámara.', m_chk_cam_ok_e: 'Lees para qué es y tocas «Acepto».',
        m_chk_cam_no: 'No aceptas la foto: checas igual, marcado «Sin foto».', m_chk_cam_no_e: 'No quieres fotos: «No, gracias».',
        m_chk_cam_take: 'Toma la foto con la cámara frontal.', m_chk_cam_take_e: 'Pones tu cara en el óvalo y la tomas.',
        m_chk_cam_file: 'Abre la cámara del celular si la de la app no funciona.', m_chk_cam_file_e: 'La cámara no abrió y usas la del celular.',
        m_chk_cam_skip: 'Guarda la checada sin foto.', m_chk_cam_skip_e: 'La cámara está tapada: «Checar sin foto».',
        m_chk_cam_close: 'Cierra sin checar ni guardar nada.', m_chk_cam_close_e: 'Tocaste «Entrada» sin querer.',
        m_chk_t_refresh: 'Vuelve a pedir lo que se ha checado hasta este momento.', m_chk_t_refresh_e: 'Pasaron unos minutos y quieres ver quién ya llegó.',
        m_chk_t_person_week: 'Muestra los últimos 7 días de esa persona: cada día con su entrada, salida, extra y retardos.', m_chk_t_person_week_e: 'Quieres ver si el retardo de hoy es un patrón.',
        m_chk_t_cmp: 'Enciende o apaga la comparación con el periodo anterior (el mismo tramo de días). No cambia nada en el grupo: solo muestra datos.', m_chk_t_cmp_e: 'Quieres ver si esta quincena va mejor o peor que la pasada.',
        m_chk_t_csv2: 'Baja un segundo archivo CSV con las horas, el horario y el cumplimiento de cada persona (y el periodo anterior si lo estás comparando). El CSV de horas de siempre no cambia.', m_chk_t_csv2_e: 'Se lo mandas a tu contador con el cumplimiento.',
        tm_tile_sub: 'Checa con tu equipo', tm_join_card_h: '¿Te invitaron a un grupo de checadas?', tm_join_card_p: 'Si quien administra tu equipo te dio un código, úsalo aquí. Checas gratis.', tm_card_title: 'Checador de {g}', tm_card_p: 'Estás en este grupo de checadas. Checas gratis.',
    },
    en: {
        tm_h: 'h', tm_min: 'min', tm_title: 'My team', tm_legal: 'It is a record of hours between you and your team; it is not a payroll and does not replace a contract.',
        tm_home_p: 'Create groups to clock with the people of your team, even if your business does not use SGN. You see the hours; they clock for free.', tm_owned_h: 'Groups I run', tm_member_h: 'Groups where I clock', tm_none_owned: 'You do not run any group yet.',
        tm_new: 'Create a group', tm_new_name: 'Group name (for example, Downtown Workshop)', tm_new_do: 'Create group', tm_join: 'I have a code', tm_open: 'Open', tm_people_1: '1 person', tm_people_n: '{n} people', tm_pending_n: '{n} unused invitation(s)', tm_paused: 'Paused',
        tm_need_h: 'To create your team you need the Time clock service', tm_need_p: 'Start your trial month (30 days free). The people of your team clock for free.', tm_need_btn: 'Start my trial month', tm_limit: 'You already have 3 groups. Delete one to create another.',
        tm_st_off: 'Not scheduled today', tmh_c_off: 'not scheduled today', tmh_nobody_shift: 'Nobody has a shift today.', tm_mk_work: 'Work', tm_mk_rest: 'Rest', tm_mk_obl: 'Official holiday', tm_mk_fes: 'Holiday', tm_mk_asu: 'Day off given', tm_mk_vac: 'Vacation', tm_mk_inc: 'Sick leave', tm_mk_per: 'Permission',
        tmh_xt_h: 'Added overtime', tmh_xt_p: 'Overtime that was not clocked: it counts in their hours only if you approve it.', tmh_xt_line: '{d} · from {a} to {b} · {m}', tmh_xt_yes_for: 'Approve {name}’s overtime', tmh_xt_no_for: 'Do not approve {name}’s overtime', tmh_xt_done_yes: 'Overtime approved: it now counts in their hours.', tmh_xt_done_no: 'Not approved: that time does not count.', tm_xs_pending: 'Waiting for approval', tm_xs_approved: 'Approved', tm_xs_rejected: 'Not approved',
        tm_cal_h: 'Holidays and leave', tm_cal_p: 'Holidays for the group, or vacation, permission and sick leave for one person. Those days are not an absence or a late arrival.', tm_cal_btn: 'Open the group’s year', tm_cal_back: '‹ Manage group', tm_cal_who: 'For whom?', tm_cal_all: 'Whole group',
        tm_cal_note_all: 'Official holidays come already marked. What you mark applies to the whole group.', tm_cal_note_one: 'Applies only to {name}. What you mark here overrides the group.', tm_cal_reset: 'Leave it as the schedule says', tm_cal_reset_one: 'Leave it as the group',
        tmXtText: 'If you worked some time and did not clock it, add it here. It counts when whoever runs the group approves it.', tmXtSent: 'Sent. It counts when whoever runs the group approves it.', tmXtSave: 'Send for approval', tmXtNeed: 'Write from what time to what time and what you did.',
        tm_back: '‹ My groups', tm_back_in: '‹ Back', tm_face: 'Confirmed', tm_nav_punch: 'Clock', tm_nav_days: 'My punches', tm_nav_stats: 'Analysis', tm_nav_home: 'My groups', tm_nav_group: 'My group', tm_load: 'Loading…', tm_retry: 'Try again', tm_err: 'It could not be loaded. Check your internet.',
        tm_today_h: 'Who is clocking today', tm_st_in: 'Working', tm_st_break: 'On break', tm_st_out: 'Already out', tm_st_none: 'Not clocked', tm_st_forgot: 'Shift open too long', tm_since: 'since {t}', tm_late: '{n} min late', tm_inside: 'Inside the place', tm_outside: 'Outside the place', tm_noloc: 'No location',
        tm_summary: '{a} working · {b} on break · {c} already out · {d} not clocked', tm_nobody: 'There are no people in the group yet. Invite the first one in “Manage group”.', tm_pend_line: '{n} invitation(s) waiting to be used.', tm_worked_today: 'Today: {t}',
        tm_per_week: 'Week', tm_per_fort: 'Fortnight', tm_per_month: 'Month', tm_hours_h: 'Hours per person', tm_k_worked: 'Worked', tm_k_xday: 'Overtime per day', tm_k_xweek: 'Overtime of the week', tm_k_late: 'Late arrivals', tm_k_abs: 'Absences', tm_k_out: 'Outside the place', tm_total: 'Group total',
        tm_nohours: 'There are no people with hours in this period yet.', tm_xnote: '“Overtime per day” is what they go over the schedule of each day. “Overtime of the week” is what they go over the weekly total. They are two ways to count it; they do not add up.', tm_csv: 'Download the hours CSV', tm_csv_done: 'Done, the file was downloaded.',
        tm_detail_days: 'Days of {name}', tm_no_days: 'No punches in this period.', tm_where: 'See where', tm_where_none: 'There are no saved locations that day.', tm_kind_meal_start: 'Went to eat', tm_kind_meal_end: 'Back from the meal', tm_st_meal: 'At their meal', tmh_meal_dur: 'Meal · {t}', tmh_early: 'Left early: {t} short', tm_au_pending: 'Waiting for approval', tm_au_yes: 'Approved', tm_au_no: 'Not approved', tm_au_covered: 'Made up their day',
        tmh_auth_h: 'To approve ({n})', tmh_auth_p: 'Early clock-outs. What you decide does not change their hours: it is only written down.', tmh_auth_line: '{d} · left at {t} · {m} short', tmh_auth_nonote: 'No note', tmh_auth_yes: 'Approve', tmh_auth_no: 'Do not approve', tmh_auth_yes_for: 'Approve the early clock-out of {name}', tmh_auth_no_for: 'Do not approve the early clock-out of {name}', tmh_auth_done_yes: 'Early clock-out approved.', tmh_auth_done_no: 'Saved as not approved.',
        tm_c5: 'The notes you write if you leave early or add overtime, to approve them or not.', tm_kind_in: 'Clock in', tm_kind_out: 'Clock out', tm_kind_break_start: 'Break', tm_kind_break_end: 'Back', tm_map: 'See on the map',
        tm_people_h: 'People in the group', tm_inv_h: 'Invite a person', tm_inv_label: 'Name of the person (how you will see them)', tm_inv_do: 'Create invitation', tm_inv_code_h: 'Invitation ready for {label}', tm_inv_code_p: 'Give them this code. It is valid for 7 days and works once. They type it in Umbral, in “I have a code” (in Services, or in Account › My profile › Time clock). The code is only shown now.',
        tm_copy: 'Copy code', tm_share: 'Share', tm_copied: 'Code copied.', tm_share_msg: 'I invite you to clock in the group “{g}” with Umbral. Your code (valid 7 days, one use): {code}. In Umbral: “I have a code” (in Services, or in Account › My profile › Time clock).', tm_inv_close: 'Done',
        tm_pend_h: 'Unused invitations', tm_revoke: 'Cancel', tm_expires: 'expires {d}', tm_members_h: 'Members', tm_rename: 'Change name', tm_remove: 'Remove', tm_remove_ask: 'Remove “{name}”? Their hours already worked are kept and their exact location is deleted.', tm_remove_yes: 'Yes, remove', tm_no: 'No',
        tm_state_left: 'left', tm_state_removed: 'removed', tm_gone: 'Person who left', tm_nomembers: 'There are no members yet.', tm_save: 'Save', tm_saved: 'Saved.', tm_removed: 'Done, removed from the group.', tm_revoked: 'Invitation cancelled.',
        tm_rules_h: 'Group rules', tm_name: 'Group name', tm_tol: 'Entry tolerance (minutes)', tm_tol_hint: 'Whoever arrives by the start time plus this tolerance is not late.', tm_sched_h: 'Schedule', tm_sched_p: 'What time they start and how many hours they work each day. What goes over those hours is overtime (per day and per week).',
        tm_start: 'Starts', tm_hours: 'Works', tm_d0: 'Monday', tm_d1: 'Tuesday', tm_d2: 'Wednesday', tm_d3: 'Thursday', tm_d4: 'Friday', tm_d5: 'Saturday', tm_d6: 'Sunday', tm_rest: 'Rest', tm_admin: 'Manage', tm_admin_full: 'Manage group', tm_back_sum: '‹ Analysis', tm_empty_punch: 'You are not in any group yet. Create yours or join with your code in My profile: you do it once.', tm_empty_btn: 'My jobs and groups', tm_fill: 'Shortcut: 8 h Monday to Friday', tm_places_h: 'Places of the group', tm_places_p: 'Where people clock. If someone clocks outside, it is only marked; they are never blocked.',
        tm_place_name: 'Name of the place', tm_place_radius: 'How close counts as “inside”', tm_place_add: 'Add place with my current location', tm_place_none: 'There are no places yet.', tm_place_note: 'Your phone will ask for permission. The place is stored encrypted.', tm_place_nogeo: 'We could not tell where you are. Check the location permission of your phone.', tm_m: '{m} m',
        tm_del_h: 'Delete the group', tm_del_btn: 'Delete this group', tm_del_ask: 'Delete “{name}”? Its people, rules and punches are deleted. It cannot be undone.', tm_del_yes: 'Yes, delete everything', tm_group_created: 'Group created.',
        tm_join_h: 'Join a group', tm_join_p: 'Write the code given to you by whoever runs the group.', tm_join_code: 'Code', tm_join_next: 'Continue', tm_cancel: 'Cancel', tm_consent_h: 'Before you join', tm_consent_group: 'Group: “{g}”', tm_consent_as: 'Whoever runs it will see you as “{label}”.',
        tm_consent_sees: 'They will see, ONLY of what you clock inside this group:', tm_c1: 'Your clock-in, breaks, meals and clock-out, with the time.', tm_c2: 'The hours you work and your overtime.', tm_c3: 'Your late arrivals and absences, according to the schedule of the group.', tm_c4: 'Where you were at the moment of clocking, if you give your phone’s location permission. It is stored encrypted.',
        tm_consent_not: 'They will NOT see your personal time clock, your name, your phone or your other groups. You see the same they see of you, in “My group”.', tm_consent_leave: 'You can leave whenever you want. When you leave, whoever runs the group keeps the hours you already worked and your exact location is deleted.',
        tm_consent_ok: 'I accept and join', tm_joined: 'Done, you are now part of “{g}”.',
        tmTabGroup: 'My group', tmToday: 'Today · schedule of “{g}”: {t}', tmRest: 'Today is a rest day in “{g}”', tmRestText: 'What you work today counts as overtime.', tmNoSched: 'Whoever runs “{g}” has not set the schedule yet: for now no overtime is calculated.', tmLegal: 'It is a record of hours between you and your team; it is not a payroll and does not replace a contract.',
        // PHOTO WHEN CLOCKING (off from the factory)
        tm_ph_ask: 'Ask for a photo when clocking', tm_ph_ask_p: 'Your team takes a photo of their face on clock in and clock out, and you review it. Each person decides whether to accept; without a photo the punch is saved anyway. There is no automatic matching. Punch photos are deleted after 30 days.',
        tm_ph_on: 'Yes', tm_ph_off: 'No', tm_ph_on_done: 'Done: each person will be asked for permission the next time they clock.', tm_ph_off_done: 'A photo is no longer asked when clocking.',
        tm_ph_review_h: 'Review a punch', tm_ph_photo_h: 'Punch photo', tm_ph_line: '{name} · {kind} {t}', tm_ph_ref: 'Their photo', tm_ph_ref_at: 'from {d}', tm_ph_noref: 'No reference photo', tm_ph_today_shot: 'Today’s punch', tm_ph_day_shot: 'Punch of {d}',
        tm_ph_yes: 'It is them', tm_ph_no: 'Does not match', tm_ph_note: 'If you mark “Does not match”, the punch is flagged, you get the alert in the bell and the person sees it. The punch is not deleted.', tm_ph_first: 'This is their first photo and it became “Their photo”: check that it is the right person.',
        tm_ph_list_h: 'Today’s photos', tm_ph_flag_list_h: 'Flagged on other days', tm_ph_left_n: '{n} to review', tm_ph_chip_none: 'No photo', tm_ph_chip_new: 'To review', tm_ph_chip_ok: 'It is them', tm_ph_chip_no: 'Does not match', tm_ph_chip_with: 'With photo', tm_ph_gone: 'The photo was already deleted',
        tm_ph_done_ok: 'Done: marked “It is them”.', tm_ph_done_no: 'Flagged. The person will see it.', tm_ph_see_aria: 'See the photo of {name}: {kind} {t}', tm_ph_alt_ref: 'Reference photo of {name}', tm_ph_alt_shot: 'Punch photo of {name}',
        tm_ph_h: 'Photo when clocking', tm_ph_ok_since: 'You accepted on {d}.', tm_ph_mine: 'Your reference photo', tm_ph_keep: 'The photos of your punches delete themselves after {n} days. Only whoever runs the group sees them.',
        tm_ph_asks: 'This group asks for a photo when clocking. You decide: without a photo your punch is saved anyway.', tm_ph_said_no: 'You said no: your punches are saved as “No photo”.', tm_ph_stopped: 'The group no longer asks for a photo when clocking.',
        tm_ph_accept: 'Accept and take my photo', tm_ph_again: 'Change my photo', tm_ph_withdraw: 'Withdraw my permission', tm_ph_withdraw_ask: 'Withdraw your permission? Your reference photo and the photos of your punches are deleted. Your hours stay.', tm_ph_withdraw_yes: 'Yes, withdraw and delete', tm_ph_withdrawn: 'Done: your photos were deleted.', tm_ph_saved: 'Your photo was saved.',
        tm_ph_flag_h: 'Flagged punches', tm_ph_flag_p: 'Whoever runs the group marked that the photo does not match. Your punch was not deleted; if it is a mistake, talk to them.',
        tm_ph_c_title: 'Photo when clocking', tm_ph_c_lead: 'Your group asks for a photo of your face on clock in and clock out.', tm_ph_c_1: 'What for: to confirm it is you who clocks. A person reviews it; there is no automatic face recognition.', tm_ph_c_2: 'Who sees it: only whoever runs the group. The other members do not.',
        tm_ph_c_3: 'How long it is kept: each punch photo, 30 days. Your reference photo, while you give permission and stay in the group. They are encrypted.', tm_ph_c_4: 'You may say no: your punch is saved anyway, marked “No photo”. And you may withdraw your permission any time: your photos are deleted.',
        tm_ph_c_ok: 'I accept', tm_ph_c_no: 'No, thanks', tm_ph_cancel: 'Cancel', tm_ph_look: 'Look at the camera', tm_ph_opening: 'Opening the camera…', tm_ph_take_in: 'Take photo and clock', tm_ph_take_ref: 'Take my photo', tm_ph_skip: 'Clock without photo', tm_ph_file: 'Use the phone camera',
        tm_ph_nocam: 'We could not open the camera. You can take the photo with the phone camera or clock without a photo.', tm_ph_bad: 'That image could not be used. Try again.', tm_ph_foot: 'The photo stays only in this punch. Whoever reviews your hours sees it.', tm_ph_foot_ref: 'This will be “Their photo”, to compare your punches. Only whoever runs the group sees it.',
        tm_ph_queued: 'No signal: your punch is saved without a photo.', tm_ph_fail: 'Your punch was saved; the photo could not be uploaded.', tm_ph_join_li: 'This group asks for a photo when clocking: we ask you before using your camera and you may say no.',
        tmConsentNeverPhoto: 'It is saved only when you clock, never at any other moment. SGN does not keep your fingerprint, does not recognize your face automatically and you are not followed with a locked phone. If the group asks for a photo when clocking, we ask you first and you may say no. Whoever runs the group sees it; the other members do not.',
        tmPaused: 'This group is paused: whoever runs it no longer has the service. You can see your history or leave.', tmConsentText: 'To know whether you clock inside a place of the group, your phone can tell where you are at the moment you clock.', tmConsentNever: 'It is saved only when you clock, never at any other moment. SGN does not keep your face or fingerprint, no photos are taken and you are not followed with a locked phone. Whoever runs the group sees it; the other members do not.', tmPrivacy: 'Your location is saved only at the moment you clock and whoever runs the group sees it. Apart from that, never.', tmPrivacyBody: 'Location is saved only when you clock in, out or take a break. It is stored encrypted. Whoever runs this group sees it, not the other members. You can remove the permission any time: you can still clock, marked “No location”.',
        tmRulesH: 'Rules of “{g}”', tmTol: 'Entry tolerance: {n} min', tmNoPlaces: 'The group has no marked places.', tmPlacesH: 'Places', tmVisH: 'What whoever runs the group sees', tmVisP: 'This is what they see of you: these totals and your punches in this group (they are in “My punches”). They see you as “{label}”. They do not see your personal time clock, your name, your phone or your other groups.',
        tmLeave: 'Leave the group', tmLeaveAsk: 'Leave “{g}”? Whoever runs it keeps the hours you already worked and your exact location is deleted.', tmLeaveYes: 'Yes, leave', tmLeft: 'You left the group.',
        tmKPerson: 'You', tmExtraNote: '“Overtime per day” is what you go over the schedule of each day. “Overtime of the week” is what you go over your weekly total. They are two ways to count it; they do not add up.',
        tm_data_title: 'My team time clock data', tm_data_hint: 'The groups you run and your punches as a member. You can download or delete them any time: your groups are deleted and your punches stay without your name and without location.', tm_dl: 'Download my team data', tm_del_data: 'Delete my team data',
        tm_del_data_ask: 'The groups you run are deleted and your punches in the groups where you clock stay as “Person who left”, without location. It cannot be undone. Write your PIN to confirm.', tm_pin: 'Your PIN', tm_del_do: 'Yes, delete everything', tm_del_done: 'Your team time clock data was deleted.', tm_dl_done: 'Done, your file was downloaded.',
        tm_e_BAD_CREDENTIALS: 'The PIN is not correct.', tm_e_PIN: 'Write your PIN of 4 to 6 digits.', tm_e_LOCKED: 'Too many attempts. Wait a moment.',
        locOn: 'Your location is only saved at the moment you clock.', closedTitle: 'This group is not available right now', closedText: 'SGN may have the team time clock closed for now. Your punches are still saved.', gpsHint: 'If your phone does not give the location, your punch is still saved as “No location”.', pTarget: 'Schedule of the group', pColTarget: 'Schedule',
        m_chk_t_xauth: 'Approves (or not) overtime the person did not clock. Only approved time counts in their hours.', m_chk_t_xauth_e: 'Ana stayed to take inventory and added it.',
        m_chk_t_cal: 'Opens the group’s year: mark holidays and each person’s vacation or permission.', m_chk_t_cal_e: 'Nobody works on December 24.',
        m_chk_t_cal_back: 'Goes back to “Manage group”.', m_chk_t_cal_back_e: 'You marked the vacation.',
        m_chk_t_cal_who: 'Choose whether the days you mark are for the whole group or one person.', m_chk_t_cal_who_e: 'Ana’s vacation.',
        m_chk_t_home: 'Goes back to the list of your groups.', m_chk_t_home_e: 'You finish looking at a group and return to “My groups”.',
        m_chk_t_group: 'Opens that group: if you run it, you see who is clocking today; if you only clock in it, you see your clock screen.', m_chk_t_group_e: 'You tap “Open” on “Downtown Workshop”.',
        m_chk_t_admin: 'Opens the people and rules of the group: invite, change the schedule, the places or delete the group.', m_chk_t_admin_e: 'Someone new joins and you create their invitation.',
        m_chk_t_admin_back: 'Goes back to the screen you opened “Manage group” from.', m_chk_t_admin_back_e: 'You finish changing the schedule and go back.',
        m_chk_t_hours_back: 'Goes back to Analysis.', m_chk_t_hours_back_e: 'You finish reviewing the hours of your people.',
        m_chk_t_new: 'Shows the field to name a new group. You can have up to 3 groups.', m_chk_t_new_e: 'You write “Downtown Workshop” and create the group.',
        m_chk_t_join: 'Asks for the code given to you by whoever runs a group, then shows what they will see of you before you accept.', m_chk_t_join_e: 'Your boss gave you a code and you type it here.',
        m_chk_t_period: 'Changes the period of the hours: week, fortnight or month.', m_chk_t_period_e: 'You want the fortnight to work out pay.',
        m_chk_t_prev: 'Shows the previous period.', m_chk_t_prev_e: 'You check the last fortnight.',
        m_chk_t_next: 'Shows the next period (it does not go past the current one).', m_chk_t_next_e: 'You go back to today’s fortnight.',
        m_chk_t_csv: 'Downloads a CSV file with the hours of each person in the period you are viewing (opens in Excel). Useful to work out pay.', m_chk_t_csv_e: 'You send it to your accountant.',
        m_chk_t_person: 'Opens the detail of a person in the group: each day with clock-in and clock-out, overtime and late arrivals.', m_chk_t_person_e: 'You check why Ana has 3 late arrivals.',
        m_chk_t_where: 'Tells you where the person was at the moment of each punch that day (only exists if they gave the location permission).', m_chk_t_where_e: 'You check they clocked inside the workshop.',
        m_chk_t_inv_copy: 'Copies the invitation code. It is only shown now; it cannot be seen again.', m_chk_t_inv_copy_e: 'You paste it into a message.',
        m_chk_t_inv_share: 'Opens your phone’s share options with the message and the code.', m_chk_t_inv_share_e: 'You send it to the person.',
        m_chk_t_inv_close: 'Closes the code. If you did not copy it, cancel the invitation and create another.', m_chk_t_inv_close_e: 'You already sent it and close.',
        m_chk_t_revoke: 'Cancels an invitation that has not been used yet: the code stops working.', m_chk_t_revoke_e: 'You picked the wrong person.',
        m_chk_t_remove: 'Removes a person from the group. It asks first. Hours already worked are kept, but their exact location is deleted.', m_chk_t_remove_e: 'They no longer work with you.',
        m_chk_t_remove_yes: 'Confirms and removes the person from the group.', m_chk_t_remove_yes_e: 'You tap “Yes, remove”.',
        m_chk_t_remove_no: 'Removes nobody.', m_chk_t_remove_no_e: 'You changed your mind.',
        m_chk_t_rename: 'Changes the name you see that person with. You do not see their real name or phone.', m_chk_t_rename_e: 'From “Ana” to “Ana Counter”.',
        m_chk_t_fill: 'Sets 8 hours Monday to Friday at once. It does not save yet: check and tap “Save”.', m_chk_t_fill_e: 'So you do not fill seven days one by one.',
        m_chk_t_place_del: 'Removes a place of the group. It asks first. Old punches stay.', m_chk_t_place_del_e: 'You closed that branch.',
        m_chk_t_place_del_yes: 'Confirms and removes that place.', m_chk_t_place_del_yes_e: 'You tap “Yes, remove”.',
        m_chk_t_place_del_no: 'Removes nothing.', m_chk_t_place_del_no_e: 'You changed your mind.',
        m_chk_t_del: 'Prepares to delete the whole group. It asks first.', m_chk_t_del_e: 'You closed the business.',
        m_chk_t_del_yes: 'Deletes the group with its people, rules and punches. It cannot be undone.', m_chk_t_del_yes_e: 'You confirm you no longer want it.',
        m_chk_t_del_no: 'Deletes nothing.', m_chk_t_del_no_e: 'You changed your mind.',
        m_chk_t_leave: 'Prepares your exit from the group. It asks first. Whoever runs it keeps the hours you already worked and your exact location is deleted.', m_chk_t_leave_e: 'You changed jobs.',
        m_chk_t_leave_yes: 'Confirms and you leave the group.', m_chk_t_leave_yes_e: 'You tap “Yes, leave”.',
        m_chk_t_leave_no: 'You stay in the group.', m_chk_t_leave_no_e: 'You changed your mind.',
        m_chk_t_back: 'Goes back to the list of the person’s days.', m_chk_t_back_e: 'You finish the detail and return to the hours.',
        m_chk_t_retry: 'Tries again to load the list of your groups.', m_chk_t_retry_e: 'The internet dropped for a moment.',
        m_chk_t_new_do: 'Creates the group with the name you wrote.', m_chk_t_new_do_e: 'You write “Downtown Workshop” and create it.',
        m_chk_t_inv_do: 'Creates a one-use invitation, valid 7 days, for the person you named. It shows the code only once.', m_chk_t_inv_do_e: 'You invite “Ana”.',
        m_chk_t_rel_do: 'Saves the new name of the person.', m_chk_t_rel_do_e: 'You change “Ana” to “Ana Counter”.',
        m_chk_t_rules_do: 'Saves everything at once: the name of the group, the entry tolerance (minutes after the start time that do not count as late) and the schedule of each day.', m_chk_t_rules_do_e: 'You set 10 minutes of tolerance, 8 h Monday to Friday and save.',
        m_chk_t_place_do: 'Adds a place of the group with the name you wrote and your location right now. It marks whether they clocked inside or outside; it never blocks anyone.', m_chk_t_place_do_e: 'You are at the workshop: write “Workshop” and add it.',
        m_chk_t_code_do: 'Checks your code and shows what whoever runs the group will see before you accept.', m_chk_t_code_do_e: 'You type the code you were given.',
        m_chk_t_consent_do: 'Accepts what will be seen and joins you to the group. You can leave whenever you want.', m_chk_t_consent_do_e: 'You tap “I accept and join”.',
        m_chk_t_download: 'Downloads a text file with the groups you run and your punches as a member.', m_chk_t_download_e: 'You want to keep a copy.',
        m_chk_t_data_ask: 'Asks for your PIN and deletes the groups you run; your punches in other groups stay without your name and without location. It cannot be undone.', m_chk_t_data_ask_e: 'You will not use the team time clock any more.',
        m_chk_t_data_do: 'Confirms with your PIN and deletes your team time clock data.', m_chk_t_data_do_e: 'You type your PIN and delete everything.',
        m_chk_t_card_open: 'Opens the time clock of that group so you can clock in, break and clock out.', m_chk_t_card_open_e: 'You get to work and tap “Open”.',
        m_chk_t_card_join: 'Asks for the code given to you by whoever runs a group of punches.', m_chk_t_card_join_e: 'Your boss sent you a code.',
        tmh_today: 'Today · {d}', tmh_of: '{a} of {b}', tmh_checked: 'already clocked', tmh_bar_aria: '{a} of {b} people have clocked today', tmh_c_out: 'Already out', tmh_all_in: 'Everyone has clocked today.',
        tmh_open_since: 'since {d} {t}', tmh_d_today: 'today', tmh_d_yest: 'yesterday', tmh_since1: 'since {t}', tmh_out_at: 'Out: {t}', tmh_more: 'See {n} more', tmh_less: 'See less', tmh_refresh: 'Refresh', tmh_updated: 'Updated at {t}', tmh_updated1: 'Updated at {t}',
        tmh_privacy: 'You only see what is clocked in the place and the schedule of this group. You do not see their personal time clock or their phone.', tmh_names: 'The names are the labels you set; you do not see real names.', tmh_switch_aria: 'Switch group', tmh_day_btn: 'See their day', tmh_day_btn_for: 'See the day of {name}',
        tmh_day_h: 'Today of {name}', tmh_day_none: 'They have not clocked today.', tmh_day_forgot: 'They have not clocked today: their earlier shift is still not closed.', tmh_k_break: 'Break', tmh_k_breakmeal: 'Break and meal', tmh_break_dur: 'Break of {t}', tmh_week_btn: 'See the last 7 days', tmh_tl_aria: 'Their day', tmh_now_open: 'still open',
        tmh_cmp: 'Compare with the previous period', tmh_cmp_note: 'It is compared with the same stretch of the previous period ({d}): the same number of days that have gone by in this one.', tmh_pct: 'Schedule met: {n} %', tmh_pct_aria: 'Schedule met: {n} percent', tmh_k_pct: 'Schedule met',
        tmh_pct_note: 'It is what was worked against what the schedule asked for up to today, capped at 100 %. It helps you see how the period is going; it is not a grade. The list is in alphabetical order, with no ranking.', tmh_of_sched: '{w} of {t}', tmh_vs: 'Before: {w} · {p}',
        tmh_more_than: '{t} more than before', tmh_less_than: '{t} less than before', tmh_pct_more: '{n} % more than before', tmh_pct_less: '{n} % less than before', tmh_same: 'Same as before', tmh_csv2: 'Download the summary with schedule met', tmh_csv2_hint: 'It is a second file; the usual hours CSV does not change.', tmh_nosched: 'This group has no schedule yet, so the schedule met is not calculated. Set it in “Manage group”.',
        m_chk_t_switch: 'Switches to the other group you run without going back to “My groups”.', m_chk_t_switch_e: 'You check “North Branch” after “Downtown Workshop”.',
        m_chk_t_more: 'Shows or hides the rest of the people in today’s list. Whoever is missing or has something odd always comes first.', m_chk_t_more_e: 'You have 12 people and want to see all of them.',
        m_chk_t_photo: 'Turns on or off that your team takes a photo on clock in and clock out. Each person decides whether to accept.', m_chk_t_photo_e: 'You turn it on and next time Ana clocks, Ana is asked whether to accept.',
        m_chk_t_face_see: 'Shows that photo next to “Their photo” so you can review it.', m_chk_t_face_see_e: 'You tap Luis’s 8:02 punch.',
        m_chk_t_face_yes: 'Marks that the punch photo is the right person.', m_chk_t_face_yes_e: 'You compare both photos and it is Luis: “It is them”.',
        m_chk_t_face_no: 'Flags the punch: it is not deleted, you keep the alert in the bell and the person sees it.', m_chk_t_face_no_e: 'Someone else shows in the photo: “Does not match”.',
        m_chk_t_face_accept: 'You give permission for the photo when clocking and take your reference photo.', m_chk_t_face_accept_e: 'You said no before and now want to accept.',
        m_chk_t_face_again: 'Takes another reference photo instead of the current one.', m_chk_t_face_again_e: 'Your photo came out dark: you change it.',
        m_chk_t_face_withdraw: 'Withdraws your permission: your photos are deleted and your punches stay. It asks for confirmation.', m_chk_t_face_withdraw_e: 'You no longer want your photo taken.',
        m_chk_t_face_withdraw_yes: 'Confirms that your photos are deleted.', m_chk_t_face_withdraw_yes_e: 'You confirm “Yes, withdraw and delete”.',
        m_chk_t_face_withdraw_no: 'Changes nothing: your permission stays.', m_chk_t_face_withdraw_no_e: 'You tapped the wrong button.',
        m_chk_cam_ok: 'You accept the photo when clocking; the camera comes next.', m_chk_cam_ok_e: 'You read what it is for and tap “I accept”.',
        m_chk_cam_no: 'You do not accept the photo: you clock anyway, marked “No photo”.', m_chk_cam_no_e: 'You do not want photos: “No, thanks”.',
        m_chk_cam_take: 'Takes the photo with the front camera.', m_chk_cam_take_e: 'You put your face in the oval and take it.',
        m_chk_cam_file: 'Opens the phone camera if the app camera does not work.', m_chk_cam_file_e: 'The camera did not open and you use the phone one.',
        m_chk_cam_skip: 'Saves the punch without a photo.', m_chk_cam_skip_e: 'The camera is covered: “Clock without photo”.',
        m_chk_cam_close: 'Closes without clocking or saving anything.', m_chk_cam_close_e: 'You tapped “Clock in” by mistake.',
        m_chk_t_refresh: 'Asks again for what has been clocked up to this moment.', m_chk_t_refresh_e: 'A few minutes went by and you want to see who has arrived.',
        m_chk_t_person_week: 'Shows the last 7 days of that person: each day with clock-in, clock-out, overtime and late arrivals.', m_chk_t_person_week_e: 'You want to see if today’s late arrival is a pattern.',
        m_chk_t_cmp: 'Turns the comparison with the previous period (the same stretch of days) on or off. It changes nothing in the group: it only shows data.', m_chk_t_cmp_e: 'You want to see if this fortnight is going better or worse than the last one.',
        m_chk_t_csv2: 'Downloads a second CSV file with the hours, the schedule and the schedule met of each person (and the previous period if you are comparing). The usual hours CSV does not change.', m_chk_t_csv2_e: 'You send it to your accountant with the schedule met.',
        tm_tile_sub: 'Clock with your team', tm_join_card_h: 'Were you invited to a group of punches?', tm_join_card_p: 'If whoever runs your team gave you a code, use it here. You clock for free.', tm_card_title: 'Time clock of {g}', tm_card_p: 'You are in this group of punches. You clock for free.',
    },
};
// Los botones que el Modo ayuda explica (mi-help.js los tiene en su lista; el texto de cada uno es m_chk_t_* en mi-chk.js)
const ACTS = ['chk-t-home', 'chk-t-group', 'chk-t-admin', 'chk-t-admin-back', 'chk-t-hours-back', 'chk-t-new', 'chk-t-join', 'chk-t-period', 'chk-t-prev', 'chk-t-next', 'chk-t-csv', 'chk-t-person', 'chk-t-where', 'chk-t-inv-copy', 'chk-t-inv-share', 'chk-t-inv-close', 'chk-t-revoke', 'chk-t-remove', 'chk-t-remove-yes', 'chk-t-remove-no', 'chk-t-rename',
    'chk-t-fill', 'chk-t-place-del', 'chk-t-place-del-yes', 'chk-t-place-del-no', 'chk-t-del', 'chk-t-del-yes', 'chk-t-del-no', 'chk-t-leave', 'chk-t-leave-yes', 'chk-t-leave-no', 'chk-t-back', 'chk-t-retry', 'chk-t-new-do', 'chk-t-inv-do', 'chk-t-rel-do', 'chk-t-rules-do', 'chk-t-place-do', 'chk-t-code-do', 'chk-t-consent-do', 'chk-t-download', 'chk-t-data-ask', 'chk-t-data-do', 'chk-t-card-open', 'chk-t-card-join', 'chk-t-switch', 'chk-t-more', 'chk-t-refresh', 'chk-t-person-week', 'chk-t-cmp', 'chk-t-csv2', 'chk-t-auth', 'chk-t-xauth', 'chk-t-cal', 'chk-t-cal-back', 'chk-t-cal-who',
    'chk-t-photo', 'chk-t-face-see', 'chk-t-face-yes', 'chk-t-face-no', 'chk-t-face-accept', 'chk-t-face-again', 'chk-t-face-withdraw', 'chk-t-face-withdraw-yes', 'chk-t-face-withdraw-no'];
const DAY_MS = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const addDays = (s, n) => ymd(new Date(Date.parse(`${s}T00:00:00Z`) + n * DAY_MS));
const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const tzNow = () => -new Date().getTimezoneOffset();
const mondayOf = (s) => { const d = new Date(`${s}T00:00:00Z`); return addDays(s, -((d.getUTCDay() + 6) % 7)); };
// el periodo del reporte: semana (lunes a domingo), quincena (1–15 o 16–fin) o mes; `off` = cuántos periodos hacia atrás (0 = el de hoy)
function periodOf(kind, off, today) {
    if (kind === 'week') { const s = addDays(mondayOf(today), -7 * off); return { from: s, to: addDays(s, 6) }; }
    const y = Number(today.slice(0, 4)); const m = Number(today.slice(5, 7)); const first = today.slice(8) <= '15' ? 0 : 1;
    if (kind === 'month') { const idx = y * 12 + (m - 1) - off; const yy = Math.floor(idx / 12); const mm = (idx % 12) + 1; const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate(); return { from: `${yy}-${pad(mm)}-01`, to: `${yy}-${pad(mm)}-${pad(last)}` }; }
    const idx = (y * 12 + (m - 1)) * 2 + first - off; const half = idx % 2; const monthIdx = Math.floor(idx / 2); const yy = Math.floor(monthIdx / 12); const mm = (monthIdx % 12) + 1;
    const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    return half === 0 ? { from: `${yy}-${pad(mm)}-01`, to: `${yy}-${pad(mm)}-15` } : { from: `${yy}-${pad(mm)}-16`, to: `${yy}-${pad(mm)}-${pad(last)}` };
}
const HOURS = (() => { const a = [0]; for (let m = 30; m <= 960; m += 30) a.push(m); return a; })();
const STARTS = (() => { const a = []; for (let m = 0; m < 1440; m += 30) a.push(m); return a; })();
const RADIUS = [50, 100, 200, 500, 1000];

// ============================== PANEL «HOY» Y RESÚMENES (2026-12-22, pasos 3 y 5): lo que se calcula (puro: se prueba en Node) ==============================
// El orden del panel «Hoy»: quien FALTA por checar primero, luego el turno abierto de más, luego quien checó fuera del lugar, luego quien llegó tarde y al final los demás (trabajando, en descanso, ya salió). Dentro de cada grupo, por nombre.
const BOARD_RANK = { in: 4, break: 5, out: 6 };
function rankOf(m) {
    if (m.status === 'none') return 0;
    if (m.status === 'forgot') return 1;
    if (m.inside === false) return 2;
    if (Number(m.lateMin) > 0) return 3;
    return BOARD_RANK[m.status] === undefined ? 7 : BOARD_RANK[m.status];
}
const byName = (a, b) => String(a || '').localeCompare(String(b || ''), 'es', { sensitivity: 'base', numeric: true });
function boardOrder(members) { return [...(members || [])].sort((a, b) => rankOf(a) - rankOf(b) || byName(a.label, b.label) || (a.memberId || 0) - (b.memberId || 0)); }
// «7 de 9»: ya checaron HOY = quien tiene una checada de hoy. Quien trae un turno abierto desde AYER todavía no checó hoy (sale aparte como «turno abierto de más»); los contadores de abajo suman el total.
function boardCounts(b) {
    const ms = (b && b.members) || []; const total = ms.length; const n = (st) => ms.filter((m) => m.status === st).length;
    const none = n('none'); const off = n('off'); const today = b && b.today; const oldOpen = ms.filter((m) => m.status === 'forgot' && today && m.sinceDate && m.sinceDate < today).length;
    return { total: total - off, off, arrived: total - off - none - oldOpen, none, odd: ms.filter((m) => m.status === 'forgot' || m.inside === false).length, outside: ms.filter((m) => m.status !== 'none' && m.inside === false).length, working: n('in'), onBreak: n('break'), out: n('out'), forgot: n('forgot'), late: ms.filter((m) => Number(m.lateMin) > 0).length };
}
const hmMin = (t) => Number(String(t).slice(0, 2)) * 60 + Number(String(t).slice(3, 5));
const minDiff = (a, b) => (((hmMin(b) - hmMin(a)) % 1440) + 1440) % 1440;
// La línea del día de una persona (de las checadas que ya ve quien administra): entrada, descansos con su duración, regreso y salida
function dayTimeline(punches) {
    const items = []; const list = Array.isArray(punches) ? punches : [];
    for (let i = 0; i < list.length; i += 1) {
        const p = list[i];
        const fc = Array.isArray(p.flags) && p.flags.includes('face') ? { face: true } : {}; // confirmada con Face ID o huella
        if (p.kind === 'break_start') {
            const nx = list[i + 1];
            const meal = p.meal ? { meal: true } : {};
            if (nx && nx.kind === 'break_end') { items.push({ k: 'break', from: p.time, to: nx.time, min: minDiff(p.time, nx.time), inside: p.inside, ...meal, ...fc }); i += 1; } else items.push({ k: 'break', from: p.time, to: null, min: 0, ongoing: true, inside: p.inside, ...meal, ...fc });
        } else if (p.kind === 'break_end') items.push({ k: 'back', time: p.time, ...(p.meal ? { meal: true } : {}), ...fc });
        else if (p.kind === 'in' || p.kind === 'out') items.push({ k: p.kind, time: p.time, inside: p.inside, geoState: p.geoState, ...fc, ...(p.photo ? { photo: p.photo, review: p.review || '' } : {}), ...(p.earlyMin > 0 ? { id: p.id, earlyMin: p.earlyMin, note: p.note || '', auth: p.auth || '', covered: !!p.covered } : {}) });
    }
    return items;
}
// Comparar dos periodos: solo dice «más», «menos» o «igual» (nunca bueno ni malo)
function diffMin(cur, prev) { const d = (Number(cur) || 0) - (Number(prev) || 0); return d === 0 ? { k: 'same', m: 0 } : { k: d > 0 ? 'more' : 'less', m: Math.abs(d) }; }

function make(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TEXTS.es); H.addTexts('en', TEXTS.en);
    const X = { screen: 'home', gid: 0, otab: 'today', groups: null, loading: false, err: false, cfg: null, board: null, report: null, period: 'week', off: 0, detail: null, detailMember: null, where: null, whereDate: '', msg: null, busy: false, invite: null,
        confirm: '', rename: 0, placeBusy: false, newOpen: false, leaveAsk: false, mctl: null, mgid: 0, sched: null,
        showAll: false, boardAt: 0, detailKind: 'week', detailRow: null, cmp: false, cal: null,
        faces: null, faceSel: 0, imgs: new Map(), mgo: '', wdAsk: false }; // foto al checar: lo que hay que revisar, las fotos ya pedidas (solo en memoria) y la confirmación de retirar el permiso
    const lang = () => H.lang();
    const loc = () => (lang() === 'en' ? 'en-US' : 'es-MX');
    const min = (m) => { const h = Math.floor(m / 60); const r = m % 60; return h ? `${h} ${T('tm_h')}${r ? ` ${r} ${T('tm_min')}` : ''}` : `${r} ${T('tm_min')}`; };
    const clock = (m) => new Date(Date.UTC(2000, 0, 1, Math.floor(m / 60) % 24, m % 60)).toLocaleTimeString(loc(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
    const dayText = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, '');
    const nameOf = (r) => (r.anonymized || !r.label ? T('tm_gone') : r.label);
    const E = (e) => { const k = `tm_e_${(e && e.code) || 'ERROR'}`; if (T(k) !== k) return T(k); if (e && e.code === 'OFFLINE') return H.errText(e); return (e && e.message) || H.errText(e); };
    const group = () => (X.groups && X.groups.owned.find((g) => g.id === X.gid)) || null;
    const msgHtml = () => (X.msg ? `<div class="chk-notice chk-${X.msg.kind}" role="status"><span>${esc(X.msg.text)}</span></div>` : '');
    const say = (kind, text) => { X.msg = { kind, text }; };
    const kindKey = (p) => (p.meal && p.kind === 'break_start' ? 'tm_kind_meal_start' : p.meal && p.kind === 'break_end' ? 'tm_kind_meal_end' : `tm_kind_${p.kind}`);
    // la salida antes de tiempo: en qué quedó, cuánto faltó y su observación
    const auChip = (p) => { const k = p.auth === 'pending' && p.covered ? ['tm_au_covered', 'chk-good'] : { pending: ['tm_au_pending', 'chk-warn'], yes: ['tm_au_yes', 'chk-good'], no: ['tm_au_no', 'chk-bad'] }[p.auth]; return k ? `<span class="chk-chip ${k[1]}">${esc(T(k[0]))}</span>` : ''; };
    const whyLine = (p) => (p.earlyMin > 0 ? `<span class="chkt-why">${esc(T('tmh_early', { t: min(p.earlyMin) }))}${p.note ? ` · “${esc(p.note)}”` : ''} ${auChip(p)}</span>` : '');
    const authBtns = (id, name, now) => `<span class="chkt-authbtns">${now === 'yes' ? '' : `<button type="button" class="mi-btn small" data-act="chk-t-auth" data-id="${id}" data-yes="1" aria-label="${esc(T('tmh_auth_yes_for', { name }))}">${esc(T('tmh_auth_yes'))}</button>`}${now === 'no' ? '' : `<button type="button" class="mi-btn small ghost" data-act="chk-t-auth" data-id="${id}" data-yes="0" aria-label="${esc(T('tmh_auth_no_for', { name }))}">${esc(T('tmh_auth_no'))}</button>`}</span>`;
    // tiempo extra que no se checó: sus botones y su renglón (con en qué quedó)
    const xtBtns = (id, name, now) => `<span class="chkt-authbtns">${now === 'approved' ? '' : `<button type="button" class="mi-btn small" data-act="chk-t-xauth" data-id="${id}" data-yes="1" aria-label="${esc(T('tmh_xt_yes_for', { name }))}">${esc(T('tmh_auth_yes'))}</button>`}${now === 'rejected' ? '' : `<button type="button" class="mi-btn small ghost" data-act="chk-t-xauth" data-id="${id}" data-yes="0" aria-label="${esc(T('tmh_xt_no_for', { name }))}">${esc(T('tmh_auth_no'))}</button>`}</span>`;
    const xtBlock = (list, name) => ((list || []).length ? `<h4>${esc(T('tmh_xt_h'))}</h4><ul class="chkt-list">${list.map((x) => `<li class="chkt-req"><span>${esc(T('tmh_xt_line', { d: dayText(x.date), a: clock(hmMin(x.from)), b: clock(hmMin(x.to)), m: min(x.minutes) }))}</span><span><span class="chk-chip ${{ pending: 'chk-warn', approved: 'chk-good', rejected: 'chk-bad' }[x.status] || ''}">${esc(T(`tm_xs_${x.status}`))}</span></span>${x.note ? `<span class="chkt-note">“${esc(x.note)}”</span>` : ''}${xtBtns(x.id, name, x.status)}</li>`).join('')}</ul>` : '');
    const owner = () => !!(S.me && S.me.chkt && S.me.chkt.owner);
    async function run(fn) { // una acción: ocupado → hecho → pinta; los errores salen como aviso (y la sesión vencida la atiende la app)
        if (X.busy) return; X.busy = true; X.msg = null;
        try { await fn(); } catch (e) { if (!H.fail(e, true)) say('bad', E(e)); }
        X.busy = false; H.render();
    }
    const call = (method, path, body) => H.api(method, `/chkt${path}`, body);

    // ---------------- carga ----------------
    let loadingGroups = null; // quien pide mientras ya se está pidiendo ESPERA la misma respuesta (p. ej. al abrir un grupo desde «Análisis»)
    function loadGroups() {
        if (loadingGroups) return loadingGroups;
        X.loading = true; X.err = false;
        loadingGroups = (async () => {
            try { X.groups = await call('GET', `/groups?lang=${lang()}`); } catch (e) { if (!H.fail(e, true)) X.err = true; }
            X.loading = false; loadingGroups = null;
        })();
        return loadingGroups;
    }
    // el periodo de las horas (y, si se está comparando, el anterior) en la forma que pide /summary
    function summaryQuery() {
        const p = periodOf(X.period, X.off, todayLocal()); let q = `from=${p.from}&to=${p.to}`;
        if (X.cmp) { const o = periodOf(X.period, X.off + 1, todayLocal()); q += `&pfrom=${o.from}&pto=${o.to}`; }
        return q;
    }
    async function loadOwner() {
        const gid = X.gid; const tz = tzNow(); const t = X.otab;
        try {
            if (t === 'today') { X.board = await call('GET', `/groups/${gid}/today?tz=${tz}&lang=${lang()}`); X.boardAt = Date.now(); await loadFaces(); }
            else if (t === 'hours') { X.report = await call('GET', `/groups/${gid}/summary?${summaryQuery()}&tz=${tz}&lang=${lang()}`); }
            else { X.cfg = await call('GET', `/groups/${gid}?lang=${lang()}`); }
            X.err = false;
        } catch (e) { if (!H.fail(e, true)) X.err = true; }
    }
    const goHome = () => { X.screen = 'home'; X.cal = null; X.gid = 0; X.detail = null; X.where = null; X.invite = null; X.msg = null; X.confirm = ''; X.rename = 0; X.leaveAsk = false; dropFaces(); if (X.mctl) { X.mctl.destroy(); X.mctl = null; } };

    // ---------------- FOTO AL CHECAR (maqueta C1 y C2; el servidor es quien manda: apagada, ni se pregunta ni se enseña) ----------------
    const dropFaces = () => { X.faces = null; X.faceSel = 0; X.imgs.clear(); X.wdAsk = false; };
    async function loadFaces() {
        if (!X.board || !X.board.photo) { X.faces = null; return; }
        try { X.faces = await call('GET', `/groups/${X.gid}/faces?tz=${tzNow()}&lang=${lang()}`); } catch (e) { if (!H.fail(e, true)) X.faces = null; }
    }
    // las fotos se piden una por una, solo las que están a la vista, y se ponen sin repintar la pantalla (sin parpadeo)
    const imgPath = (key) => (key[0] === 'p' ? `/groups/${X.gid}/faces/${key.slice(2)}` : `/groups/${X.gid}/members/${key.slice(2).split('@')[0]}/face`);
    const imgTag = (key, alt) => `<img data-chkface="${esc(key)}" alt="${esc(alt)}"${X.imgs.get(key) ? ` src="${X.imgs.get(key)}"` : ''}>`;
    function fillFaces() {
        if (typeof document === 'undefined' || !document.querySelectorAll) return;
        document.querySelectorAll('img[data-chkface]:not([src])').forEach((el) => {
            const key = el.dataset.chkface; if (X.imgs.has(key)) { if (X.imgs.get(key)) el.src = X.imgs.get(key); return; }
            X.imgs.set(key, '');
            call('GET', imgPath(key)).then((r) => {
                X.imgs.set(key, r.img || '');
                if (r.img) document.querySelectorAll('img[data-chkface]').forEach((x) => { if (x.dataset.chkface === key) x.src = r.img; });
            }).catch(() => { X.imgs.delete(key); });
        });
    }
    // lo que pasa al checar: null = no se pide · { cancel } = la persona cerró la cámara · { img, ref } · { offline }
    async function photoFor(gid, st, punch) {
        const cfg = st && st.photo; if (!cfg || !cfg.on || !window.ChkPhoto) return null;
        if (punch && cfg.state === 'declined') return null; // ya dijo que no: se checa sin preguntar otra vez
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return { offline: true };
        let ref = !punch;
        if (cfg.state !== 'accepted') {
            const a = await window.ChkPhoto.consent({ T, esc });
            if (a === 'cancel') return { cancel: true };
            if (a === 'no') { try { await call('DELETE', `/g/${gid}/face`); st.photo = { ...cfg, state: 'declined' }; } catch (e) { H.fail(e, true); } return null; }
            ref = true;
        }
        const r = await window.ChkPhoto.take({ T, esc, ref, punch });
        if (r.cancel) return { cancel: true };
        return r.img ? { img: r.img, ref } : null; // «Checar sin foto»
    }
    // después de guardar la checada: primero la foto de referencia (si es la primera vez) y luego la de esta checada. Devuelve cómo quedó el permiso
    async function photoDone(gid, shot, punch) {
        if (!shot) return null;
        if (shot.offline || !punch) { H.toast(T('tm_ph_queued')); return null; }
        try {
            if (shot.ref) await call('PUT', `/g/${gid}/face`, { accept: true, img: shot.img, lang: lang() });
            await call('POST', `/g/${gid}/punch/${punch.id}/photo`, { img: shot.img, lang: lang() });
            return { on: true, state: 'accepted' };
        } catch (e) { if (!H.fail(e, true)) H.toast(T('tm_ph_fail')); return null; }
    }
    const shotChip = (p) => {
        if (!p.photo) return '';
        const k = p.review === 'no' ? ['tm_ph_chip_no', 'chk-bad'] : p.review === 'ok' ? ['tm_ph_chip_ok', 'chk-good'] : p.photo === 'yes' ? ['tm_ph_chip_with', ''] : ['tm_ph_chip_none', ''];
        return ` <span class="chk-chip ${k[1]}">${esc(T(k[0]))}</span>`;
    };
    const faceRows = () => { const f = X.faces; return f ? [...f.pending, ...f.list, ...f.flagged] : []; };
    // «Revisa una checada»: «Su foto» junto a la de la checada, y la persona que revisa decide
    function faceCardHtml() {
        const f = X.faces; if (!f) return '';
        const r = (X.faceSel && faceRows().find((x) => x.punchId === X.faceSel && x.hasImg)) || f.pending[0]; if (!r) return '';
        const kind = T(`tm_kind_${r.kind}`).toLowerCase(); const today = r.date === f.today;
        const left = f.pending.filter((x) => x.punchId !== r.punchId).length;
        const refKey = `m:${r.memberId}@${r.refAt}`; const shotKey = `p:${r.punchId}`;
        const ref = r.refAt ? `<div class="chkph-frame">${imgTag(refKey, T('tm_ph_alt_ref', { name: r.label }))}</div>` : `<div class="chkph-frame">${esc(T('tm_ph_noref'))}</div>`;
        const refWhen = r.refAt ? `<small>${esc(T('tm_ph_ref_at', { d: dayText(r.refAt.slice(0, 10)) }))}</small>` : '';
        const btn = (act, value, mark, key) => `<button type="button" class="mi-btn small${r.review === value ? '' : ' ghost'}" data-act="${act}" data-id="${r.punchId}" aria-pressed="${r.review === value}"${X.busy ? ' disabled' : ''}>${mark} ${esc(T(key))}</button>`;
        return `<section class="chkph-card${r.review === 'no' ? ' chkph-is-no' : r.review === 'ok' ? ' chkph-is-ok' : ''}" id="chkph-card">
            <p class="chkph-kicker">${esc(T(r.review ? 'tm_ph_photo_h' : 'tm_ph_review_h'))}${left ? ` · ${esc(T('tm_ph_left_n', { n: left }))}` : ''}</p>
            <h4>${esc(T('tm_ph_line', { name: r.label, kind, t: hm(r.time) }))}${today ? '' : ` · ${esc(dayText(r.date))}`}</h4>
            <div class="chkph-pair"><figure>${ref}<figcaption><b>${esc(T('tm_ph_ref'))}</b>${refWhen}</figcaption></figure>
                <figure><div class="chkph-frame">${imgTag(shotKey, T('tm_ph_alt_shot', { name: r.label }))}</div><figcaption><b>${esc(today ? T('tm_ph_today_shot') : T('tm_ph_day_shot', { d: dayText(r.date) }))}</b><small>${esc(hm(r.time))}</small></figcaption></figure></div>
            ${r.first ? `<p class="chk-small">${esc(T('tm_ph_first'))}</p>` : ''}
            <div class="chkph-btns">${btn('chk-t-face-yes', 'ok', '✓', 'tm_ph_yes')}${btn('chk-t-face-no', 'no', '✕', 'tm_ph_no')}</div>
            <p class="mi-muted chk-small">${esc(T('tm_ph_note'))}</p></section>`;
    }
    function faceItem(r, today) {
        const kind = T(`tm_kind_${r.kind}`).toLowerCase();
        const state = r.review === 'no' ? ['tm_ph_chip_no', 'chk-bad'] : r.review === 'ok' ? ['tm_ph_chip_ok', 'chk-good'] : r.hasImg ? ['tm_ph_chip_new', 'chk-warn'] : r.photo === 'yes' ? ['tm_ph_gone', ''] : ['tm_ph_chip_none', ''];
        const thumb = r.hasImg ? imgTag(`p:${r.punchId}`, '') : esc([...String(r.label || '?').trim()][0] || '?');
        const body = `<span class="chkph-thumb" aria-hidden="true">${thumb}</span><span class="chkph-who"><b>${esc(r.label)}</b><small>${esc(`${kind} ${hm(r.time)}${r.date === today ? '' : ` · ${dayText(r.date)}`}`)}</small></span><span class="chk-chip ${state[1]}">${esc(T(state[0]))}</span>`;
        return r.hasImg ? `<li><button type="button" class="chkph-item" data-act="chk-t-face-see" data-id="${r.punchId}" aria-pressed="${X.faceSel === r.punchId}" aria-label="${esc(T('tm_ph_see_aria', { name: r.label, kind, t: hm(r.time) }))}: ${esc(T(state[0]))}">${body}</button></li>` : `<li><div class="chkph-item">${body}</div></li>`;
    }
    function faceListHtml() {
        const f = X.faces; if (!f) return '';
        const block = (key, rows) => (rows.length ? `<h4>${esc(T(key))}</h4><ul class="chkph-list">${rows.map((r) => faceItem(r, f.today)).join('')}</ul>` : '');
        return `${block('tm_ph_list_h', f.list)}${block('tm_ph_flag_list_h', f.flagged)}`;
    }
    // el interruptor de su grupo (solo sale si SGN abrió la función)
    function photoSwitchHtml(c) {
        if (!c.photo) return '';
        return `<h3>${esc(T('tm_ph_h'))}</h3><button type="button" class="chkph-switch" role="switch" aria-checked="${c.photo.on}" data-act="chk-t-photo"${X.busy ? ' disabled' : ''}><span>${esc(T('tm_ph_ask'))}</span><b>${esc(T(c.photo.on ? 'tm_ph_on' : 'tm_ph_off'))}</b><i aria-hidden="true"></i></button><p class="mi-muted chk-small">${esc(T('tm_ph_ask_p'))}</p>`;
    }

    // ---------------- «Checar»: solo marcar (elegir el grupo) ----------------
    const waitHtml = () => (X.err ? `<p class="mi-muted" role="status">${esc(T('tm_err'))}</p><button type="button" class="mi-btn" data-act="chk-t-retry">${esc(T('tm_retry'))}</button>` : !X.groups ? `<p class="mi-muted" role="status">${esc(T('tm_load'))}</p>` : '');
    const openBtnOf = (r, kind) => `<button type="button" class="mi-btn small" data-act="chk-t-group" data-kind="${kind}" data-id="${r.id}">${esc(T('tm_open'))}</button>`;
    const ownedLine = (r) => `<div><b>${esc(r.name)}</b><span class="mi-muted">${esc(T(r.members === 1 ? 'tm_people_1' : 'tm_people_n', { n: r.members }))}${r.pending ? ` · ${esc(T('tm_pending_n', { n: r.pending }))}` : ''}</span></div>`;
    const memberRows = () => X.groups.member.map((r) => `<li class="chkt-row"><div><b>${esc(r.name)}</b>${r.paused ? `<span class="chk-chip chk-warn">${esc(T('tm_paused'))}</span>` : ''}</div>${openBtnOf(r, 'member')}</li>`).join('');
    const listCard = (title, rows) => (rows ? `<section class="mi-card"><h2>${esc(T(title))}</h2><ul class="chkt-list">${rows}</ul></section>` : '');
    function homeHtml() {
        const wait = waitHtml(); if (wait) return `${msgHtml()}${wait}`;
        const own = X.groups.owned.map((r) => `<li class="chkt-row">${ownedLine(r)}${openBtnOf(r, 'owner')}</li>`).join(''); const mem = memberRows();
        if (!own && !mem) return `${msgHtml()}<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('tm_empty_punch'))}</p><button type="button" class="mi-btn block" data-act="chk-pf-open" data-part="emps">${esc(T('tm_empty_btn'))}</button></section>`;
        return `${msgHtml()}${listCard('tm_owned_h', own)}${listCard('tm_member_h', mem)}<p class="mi-muted chk-small">${esc(T('tm_legal'))}</p>`;
    }
    // ---------------- Mi perfil › Mis empleos y grupos: crear un grupo, entrar con un código y administrar ----------------
    function manageHtml() {
        const wait = waitHtml(); if (wait) return `${msgHtml()}${wait}`;
        const g = X.groups; const own = g.owned.map((r) => `<li class="chkt-row">${ownedLine(r)}<button type="button" class="mi-btn small ghost" data-act="chk-t-admin" data-id="${r.id}">${esc(T('tm_admin'))}</button></li>`).join('');
        let create = '';
        if (g.owner) create = g.owned.length >= g.max ? `<p class="mi-muted">${esc(T('tm_limit'))}</p>` : X.newOpen
            ? `<form class="chk-form" id="mi-chk-t-new"><label>${esc(T('tm_new_name'))}<input type="text" name="name" maxlength="60" required autocomplete="off"></label><button type="submit" class="mi-btn" data-act="chk-t-new-do"${X.busy ? ' disabled' : ''}>${esc(T('tm_new_do'))}</button></form>`
            : `<button type="button" class="mi-btn" data-act="chk-t-new">${esc(T('tm_new'))}</button>`;
        else create = `<div class="chk-info"><b>${esc(T('tm_need_h'))}</b><span>${esc(T('tm_need_p'))}</span><button type="button" class="mi-btn" data-act="um-try" data-svc="checador">${esc(T('tm_need_btn'))}</button></div>`;
        const ownBlock = `<section class="mi-card"><h2>${esc(T('tm_owned_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tm_home_p'))}</p>${own ? `<ul class="chkt-list">${own}</ul>` : g.owner ? `<p class="mi-muted">${esc(T('tm_none_owned'))}</p>` : ''}${create}</section>`;
        const joinBlock = `<button type="button" class="mi-btn ghost block" data-act="chk-t-join">${esc(T('tm_join'))}</button>`;
        return `${msgHtml()}${ownBlock}${listCard('tm_member_h', memberRows())}${joinBlock}<p class="mi-muted chk-small">${esc(T('tm_legal'))}</p>`;
    }

    // ---------------- DUEÑO ----------------
    const kpi = (n, l, cls) => `<div class="chk-kpi ${cls || ''}"><b>${esc(n)}</b><span>${esc(l)}</span></div>`;
    // ---- iconos chicos (siempre con su palabra al lado: nunca solo color) ----
    const ic = (inner) => `<svg class="chkt-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
    const TI = {
        none: ic('<circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/>'), off: ic('<path d="M3 18v-8h13a5 5 0 0 1 5 5v3M3 14h18M3 18v2M21 18v2"/>'), in: ic('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 3h6"/>'), break: ic('<path d="M5 9h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M12 3.5v2"/>'),
        out: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), odd: ic('<path d="M12 4l9 16H3z M12 10v4.5M12 17.5h.01"/>'), pin: ic('<path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>'), refresh: ic('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'),
        up: ic('<path d="M12 19V6M6 11l6-6 6 6"/>'), down: ic('<path d="M12 5v13M6 13l6 6 6-6"/>'), same: ic('<path d="M5 9h14M5 15h14"/>'),
    };
    const hm = (t) => clock(hmMin(t));
    const sinceTxt = (t) => T(((Number(String(t).slice(0, 2)) % 12) || 12) === 1 ? 'tmh_since1' : 'tm_since', { t: hm(t) });
    const dayWord = (d, today) => (d === today ? T('tmh_d_today') : d === addDays(today, -1) ? T('tmh_d_yest') : dayText(d));
    const dayLong = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\./g, '');
    function switchHtml() {
        const gs = (X.groups && X.groups.owned) || []; if (gs.length < 2) return '';
        return `<div class="chk-seg-bar chkt-sw" role="group" aria-label="${esc(T('tmh_switch_aria'))}">${gs.map((g) => `<button type="button" data-act="chk-t-switch" data-id="${g.id}" aria-pressed="${g.id === X.gid}">${esc(g.name)}</button>`).join('')}</div>`;
    }
    const whereChips = (m) => (m.inside === true ? `<span class="chk-chip chk-good">${TI.pin}${esc(T('tm_inside'))}</span>` : m.inside === false ? `<span class="chk-chip chk-bad">${TI.pin}${esc(T('tm_outside'))}</span>` : (m.status === 'in' || m.status === 'break' || m.status === 'out') && m.noLoc ? `<span class="chk-chip">${TI.pin}${esc(T('tm_noloc'))}</span>` : '');
    // la línea de «desde cuándo» de una persona según su estado (la hora es la de SU celular al checar)
    function sinceLine(m, today) {
        if (m.status === 'forgot') return T('tmh_open_since', { d: dayWord(m.sinceDate, today), t: hm(m.sinceTime) });
        if (m.status === 'in') return m.inTime ? sinceTxt(m.inTime) : '';
        if (m.status === 'break') return m.breakTime ? sinceTxt(m.breakTime) : '';
        if (m.status === 'out') return m.outTime ? T('tmh_out_at', { t: hm(m.outTime) }) : '';
        return '';
    }
    function whoRow(m, today) {
        const cfg = { none: ['tm_st_none', TI.none, ''], forgot: ['tm_st_forgot', TI.odd, 'chk-warn'], in: ['tm_st_in', TI.in, 'chk-good'], break: ['tm_st_break', TI.break, 'chk-info'], out: ['tm_st_out', TI.out, ''], off: [m.mark && m.mark !== 'rest' && m.mark !== 'work' ? `tm_mk_${m.mark}` : 'tm_st_off', TI.off, 'chk-info'] }[m.status] || ['tm_st_none', TI.none, ''];
        const stName = m.status === 'break' && m.meal ? 'tm_st_meal' : cfg[0]; const since = sinceLine(m, today); const work = m.workedMin && m.status !== 'none' && m.status !== 'off' ? T('tm_worked_today', { t: min(m.workedMin) }) : '';
        const ini = [...String(m.label || '?').trim()][0] || '?';
        // aquí, en esta fila, es donde después se sumará «Avisar» a quien falta (paso 4: pide consentimiento al unirse y revisión del abogado)
        return `<li class="chkt-who chkt-who-${m.status}"><span class="chkt-av" aria-hidden="true">${esc(ini.toUpperCase())}</span><div class="chkt-wbody"><b>${esc(m.label)}</b>
            <span class="chkt-wline"><span class="chk-chip ${cfg[2]}">${cfg[1]}${esc(T(stName))}</span>${m.lateMin ? ` <span class="chk-chip chk-warn">${esc(T('tm_late', { n: m.lateMin }))}</span>` : ''} ${whereChips(m)}</span>
            ${since || work ? `<span class="mi-muted chkt-wmeta">${esc([since, work].filter(Boolean).join(' · '))}</span>` : ''}</div>
            <button type="button" class="mi-btn small ghost" data-act="chk-t-person" data-id="${m.memberId}" data-from="today" aria-label="${esc(T('tmh_day_btn_for', { name: m.label }))}">${esc(T('tmh_day_btn'))}</button></li>`;
    }
    function todayHtml() {
        const b = X.board; if (!b) return `${switchHtml()}<p class="mi-muted" role="status">${esc(X.err ? T('tm_err') : T('tm_load'))}</p>`;
        const cts = boardCounts(b); const ordered = boardOrder(b.members); const LIMIT = 8;
        const shown = X.showAll ? ordered : ordered.slice(0, LIMIT);
        const rows = shown.map((m) => whoRow(m, b.today)).join('');
        const rest = ordered.length - LIMIT;
        const more = rest > 0 ? `<button type="button" class="chk-link chkt-more" data-act="chk-t-more" aria-expanded="${X.showAll}">${esc(X.showAll ? T('tmh_less') : T('tmh_more', { n: rest }))}</button>` : '';
        const pct = cts.total ? Math.round((cts.arrived / cts.total) * 100) : 0;
        const ct = (cls, icon, n, label) => (n > 0 ? `<li class="chkt-ct ${cls}">${icon}<b>${n}</b> <span>${esc(label)}</span></li>` : '');
        const hero = cts.total ? `<section class="chkt-hero" aria-label="${esc(T('tmh_bar_aria', { a: cts.arrived, b: cts.total }))}"><p class="chkt-bigline"><b>${esc(T('tmh_of', { a: cts.arrived, b: cts.total }))}</b> <span>${esc(T('tmh_checked'))}</span></p>
            <div class="chkt-bar" role="img" aria-label="${esc(T('tmh_bar_aria', { a: cts.arrived, b: cts.total }))}"><i style="width:${pct}%"></i></div>
            <ul class="chkt-cts">${ct('chkt-ct-none', TI.none, cts.none, T('tm_st_none'))}${ct('chkt-ct-odd', TI.odd, cts.forgot, T('tm_st_forgot'))}${ct('chkt-ct-in', TI.in, cts.working, T('tm_st_in'))}${ct('chkt-ct-brk', TI.break, cts.onBreak, T('tm_st_break'))}${ct('chkt-ct-out', TI.out, cts.out, T('tmh_c_out'))}${ct('chkt-ct-odd chkt-ct-attr', TI.pin, cts.outside, T('tm_outside'))}${ct('chkt-ct-out', TI.off, cts.off, T('tmh_c_off'))}</ul>${cts.none === 0 ? `<p class="mi-muted chkt-allin">${esc(T('tmh_all_in'))}</p>` : ''}</section>` : cts.off ? `<section class="chkt-hero"><p class="chkt-bigline">${TI.off} <span>${esc(T('tmh_nobody_shift'))}</span></p></section>` : '';
        const upd = X.boardAt ? (() => { const d = new Date(X.boardAt); const mm = d.getHours() * 60 + d.getMinutes(); return T(((d.getHours() % 12) || 12) === 1 ? 'tmh_updated1' : 'tmh_updated', { t: clock(mm) }); })() : '';
        const foot = `<div class="chkt-foot"><button type="button" class="chk-link chkt-refresh" data-act="chk-t-refresh"${X.busy ? ' disabled' : ''}>${TI.refresh}${esc(T('tmh_refresh'))}</button>${upd ? `<span class="mi-muted chk-small">${esc(upd)}</span>` : ''}</div>`;
        const early = b.early || []; const xts = b.extras || []; const waiting = early.length + xts.length;
        const earlyList = early.length ? `<p class="mi-muted chk-small">${esc(T('tmh_auth_p'))}</p><ul class="chkt-list">${early.map((e) => `<li class="chkt-req"><b>${esc(e.label)}</b><span class="mi-muted chk-small">${esc(T('tmh_auth_line', { d: dayWord(e.date, b.today), t: hm(e.time), m: min(e.min) }))}</span><span class="chkt-note">${e.note ? `“${esc(e.note)}”` : esc(T('tmh_auth_nonote'))}</span>${authBtns(e.punchId, e.label)}</li>`).join('')}</ul>` : '';
        const xtList = xts.length ? `<p class="mi-muted chk-small">${esc(T('tmh_xt_p'))}</p><ul class="chkt-list">${xts.map((x) => `<li class="chkt-req"><b>${esc(x.label)}</b><span class="mi-muted chk-small">${esc(T('tmh_xt_line', { d: dayWord(x.date, b.today), a: hm(x.from), b: hm(x.to), m: min(x.minutes) }))}</span><span class="chkt-note">${x.note ? `“${esc(x.note)}”` : ''}</span>${xtBtns(x.id, x.label, x.status)}</li>`).join('')}</ul>` : '';
        const auth = waiting ? `<section class="chkt-auth"><h4>${esc(T('tmh_auth_h', { n: waiting }))}</h4>${earlyList}${xtList}</section>` : '';
        return `${switchHtml()}<h3 class="chkt-date">${esc(T('tmh_today', { d: dayLong(b.today) }))}</h3>${hero}${faceCardHtml()}${auth}${rows ? `<ul class="chkt-list chkt-whos">${rows}</ul>${more}` : `<p class="mi-muted">${esc(T('tm_nobody'))}</p>`}${faceListHtml()}${b.pending ? `<p class="mi-muted chk-small">${esc(T('tm_pend_line', { n: b.pending }))}</p>` : ''}${foot}
            <section class="chkt-privacy"><p class="chk-small">${esc(T('tmh_privacy'))}</p><p class="mi-muted chk-small">${esc(T('tmh_names'))}</p></section>`;
    }
    function periodLabel(p) { return p.from === p.to ? dayText(p.from) : `${dayText(p.from)} – ${dayText(p.to)}`; }
    // «antes»: lo mismo del tramo equivalente del periodo anterior, dicho sin bueno ni malo
    // Se compara el CUMPLIMIENTO (ya va a la par del horario: a media jornada no sale «menos» solo porque el día no acaba); si no hay horario, las horas
    function diffHtml(cur, prev) {
        const usePct = cur && prev && cur.compliancePct !== null && cur.compliancePct !== undefined && prev.compliancePct !== null && prev.compliancePct !== undefined;
        const d = usePct ? diffMin(cur.compliancePct, prev.compliancePct) : diffMin(cur.workedMin, prev.workedMin); const icon = d.k === 'more' ? TI.up : d.k === 'less' ? TI.down : TI.same;
        const text = d.k === 'same' ? T('tmh_same') : usePct ? T(d.k === 'more' ? 'tmh_pct_more' : 'tmh_pct_less', { n: d.m }) : T(d.k === 'more' ? 'tmh_more_than' : 'tmh_less_than', { t: min(d.m) });
        return `<span class="chkt-diff">${icon}${esc(text)}</span>`;
    }
    const pctText = (v) => (v === null || v === undefined ? '—' : `${v} %`);
    const pBar = (v) => (v === null || v === undefined ? '' : `<span class="chkt-pbar" role="img" aria-label="${esc(T('tmh_pct_aria', { n: v }))}"><i style="width:${v}%"></i></span>`);
    function hoursHtml() {
        const seg = `<div class="chk-seg" role="tablist">${[['week', 'tm_per_week'], ['fort', 'tm_per_fort'], ['month', 'tm_per_month']].map(([k, tk]) => `<button type="button" role="tab" aria-selected="${X.period === k}" data-act="chk-t-period" data-period="${k}">${esc(T(tk))}</button>`).join('')}</div>`;
        const p = periodOf(X.period, X.off, todayLocal());
        const nav = `<div class="chkt-pnav"><button type="button" class="mi-btn small ghost" data-act="chk-t-prev" aria-label="‹">‹</button><b>${esc(periodLabel(p))}</b><button type="button" class="mi-btn small ghost" data-act="chk-t-next"${X.off === 0 ? ' disabled' : ''} aria-label="›">›</button></div>`;
        const cmpBtn = `<div class="chk-seg-bar"><button type="button" data-act="chk-t-cmp" aria-pressed="${X.cmp}">${esc(T('tmh_cmp'))}</button></div>`;
        const r = X.report;
        if (!r) return `${switchHtml()}${seg}${nav}${cmpBtn}<p class="mi-muted" role="status">${esc(X.err ? T('tm_err') : T('tm_load'))}</p>`;
        const withPrev = !!(X.cmp && r.prev);
        const rows = r.members.map((m) => {
            const sched = m.scheduledMin > 0;
            const line = sched ? `<p class="chkt-wsum"><b>${esc(min(m.workedMin))}</b> ${esc(T('tmh_of_sched', { w: '', t: min(m.scheduledMin) }).trim())}</p>` : `<p class="chkt-wsum"><b>${esc(min(m.workedMin))}</b></p>`;
            const pct = m.compliancePct !== null && m.compliancePct !== undefined ? `<div class="chkt-pline"><span>${esc(T('tmh_pct', { n: m.compliancePct }))}</span>${pBar(m.compliancePct)}</div>` : '';
            const vs = withPrev && m.prev ? `<p class="chkt-vs">${esc(T('tmh_vs', { w: min(m.prev.workedMin), p: pctText(m.prev.compliancePct) }))}${diffHtml(m, m.prev)}</p>` : '';
            return `<li class="chkt-hrow"><div class="chkt-hhead"><b>${esc(nameOf(m))}</b>${m.state !== 'active' ? `<span class="chk-chip">${esc(T(m.state === 'left' ? 'tm_state_left' : 'tm_state_removed'))}</span>` : ''}<button type="button" class="chk-link" data-act="chk-t-person" data-id="${m.memberId}" data-from="hours">${esc(T('tm_open'))}</button></div>
                ${line}${pct}${vs}
                <div class="chk-kpis">${kpi(min(m.extraDayMin), T('tm_k_xday'), m.extraDayMin > 0 ? 'chk-good' : '')}${kpi(min(m.extraWeekMin), T('tm_k_xweek'), m.extraWeekMin > 0 ? 'chk-good' : '')}${kpi(String(m.lateCount), T('tm_k_late'))}${kpi(String(m.absentCount), T('tm_k_abs'))}${kpi(String(m.outsideCount), T('tm_k_out'))}</div></li>`;
        }).join('');
        const t = r.total; const tp = withPrev ? t.prev : null;
        const tot = `<div class="chkt-total"><b>${esc(T('tm_total'))}</b><div class="chk-kpis">${kpi(min(t.workedMin), T('tm_k_worked'))}${kpi(pctText(t.compliancePct), T('tmh_k_pct'))}${kpi(min(t.extraDayMin), T('tm_k_xday'))}${kpi(min(t.extraWeekMin), T('tm_k_xweek'))}${kpi(String(t.lateCount), T('tm_k_late'))}${kpi(String(t.absentCount), T('tm_k_abs'))}</div>
            ${tp ? `<p class="chkt-vs">${esc(T('tmh_vs', { w: min(tp.workedMin), p: pctText(tp.compliancePct) }))}${diffHtml(t, tp)}</p>` : ''}</div>`;
        const noSched = r.schedule && !r.schedule.defined ? `<p class="mi-muted chk-small">${esc(T('tmh_nosched'))}</p>` : '';
        const cmpNote = withPrev ? `<p class="mi-muted chk-small">${esc(T('tmh_cmp_note', { d: periodLabel(r.prev) }))}</p>` : '';
        return `${switchHtml()}${seg}${nav}${cmpBtn}${cmpNote}${rows ? `${noSched}<ul class="chkt-list">${rows}</ul>${tot}<p class="mi-muted chk-small">${esc(T('tmh_pct_note'))}</p><p class="mi-muted chk-small">${esc(T('tm_xnote'))}</p><button type="button" class="mi-btn ghost block" data-act="chk-t-csv">${esc(T('tm_csv'))}</button><button type="button" class="mi-btn ghost block" data-act="chk-t-csv2">${esc(T('tmh_csv2'))}</button><p class="mi-muted chk-small">${esc(T('tmh_csv2_hint'))}</p>` : `<p class="mi-muted">${esc(T('tm_nohours'))}</p>`}`;
    }
    function whereBlock() {
        if (!X.where) return '';
        const pts = X.where.points.filter((p) => p.geo); const dtxt = dayText(X.whereDate);
        return `<section class="mi-card"><h3>${esc(T('tm_where'))} · ${esc(dtxt)}</h3>${pts.length ? `<ol class="chk-where-list">${pts.map((p) => `<li>${esc(T(kindKey(p)))} · ${esc(clock(Number(p.time.slice(0, 2)) * 60 + Number(p.time.slice(3))))} · <span class="chk-chip ${p.inside === false ? 'chk-bad' : 'chk-good'}">${esc(p.inside === false ? T('tm_outside') : p.inside === true ? T('tm_inside') : T('tm_noloc'))}</span> <a href="https://www.openstreetmap.org/?mlat=${encodeURIComponent(p.geo.lat)}&mlon=${encodeURIComponent(p.geo.lng)}#map=18/${encodeURIComponent(p.geo.lat)}/${encodeURIComponent(p.geo.lng)}" target="_blank" rel="noopener">${esc(T('tm_map'))}</a></li>`).join('')}</ol>` : `<p class="mi-muted">${esc(T('tm_where_none'))}</p>`}</section>`;
    }
    // el detalle DE HOY de una persona (desde el panel «Hoy»): estado, horas, descanso y la línea de su día
    function dayDetailHtml() {
        const d = X.detail; const name = X.detailMember ? nameOf(X.detailMember) : ''; const row = X.detailRow; const today = X.board ? X.board.today : todayLocal();
        const back = `<button type="button" class="chk-link" data-act="chk-t-back">${esc(T('tm_back_in'))}</button>`;
        if (!d) return `${back}<p class="mi-muted" role="status">${esc(X.err ? T('tm_err') : T('tm_load'))}</p>`;
        const day = d.days[0] || null; const items = dayTimeline(d.punches || []);
        const head = row ? `<p class="chkt-wline"><span class="chk-chip ${{ forgot: 'chk-warn', in: 'chk-good', break: 'chk-info' }[row.status] || ''}">${esc(T({ none: 'tm_st_none', forgot: 'tm_st_forgot', in: 'tm_st_in', break: 'tm_st_break', out: 'tm_st_out', off: row.mark && row.mark !== 'rest' && row.mark !== 'work' ? `tm_mk_${row.mark}` : 'tm_st_off' }[row.status] || 'tm_st_none'))}</span>${row.lateMin ? ` <span class="chk-chip chk-warn">${esc(T('tm_late', { n: row.lateMin }))}</span>` : ''} ${whereChips(row)} <span class="mi-muted">${esc(sinceLine(row, today))}</span></p>` : '';
        const ok = (it) => `${it.face ? ` <span class="chk-chip chk-good">✓ ${esc(T('tm_face'))}</span>` : ''}${shotChip(it)}`;
        const li = items.map((it) => {
            if (it.k === 'in') return `<li><span class="chkt-dt"></span><div><b>${esc(hm(it.time))}</b> ${esc(T('tm_kind_in'))}${ok(it)} ${it.inside === true ? `<span class="chk-chip chk-good">${TI.pin}${esc(T('tm_inside'))}</span>` : it.inside === false ? `<span class="chk-chip chk-bad">${TI.pin}${esc(T('tm_outside'))}</span>` : it.geoState && it.geoState !== 'ok' ? `<span class="chk-chip">${TI.pin}${esc(T('tm_noloc'))}</span>` : ''}</div></li>`;
            if (it.k === 'out') return `<li><span class="chkt-dt"></span><div><b>${esc(hm(it.time))}</b> ${esc(T('tm_kind_out'))}${ok(it)} ${it.inside === true ? `<span class="chk-chip chk-good">${TI.pin}${esc(T('tm_inside'))}</span>` : it.inside === false ? `<span class="chk-chip chk-bad">${TI.pin}${esc(T('tm_outside'))}</span>` : it.geoState && it.geoState !== 'ok' ? `<span class="chk-chip">${TI.pin}${esc(T('tm_noloc'))}</span>` : ''}${whyLine(it)}${it.earlyMin > 0 ? authBtns(it.id, name, it.auth) : ''}</div></li>`;
            if (it.k === 'back') return `<li><span class="chkt-dt chkt-dt-br"></span><div><b>${esc(hm(it.time))}</b> ${esc(T(it.meal ? 'tm_kind_meal_end' : 'tm_kind_break_end'))}${ok(it)}</div></li>`;
            return it.ongoing ? `<li><span class="chkt-dt chkt-dt-br chkt-dt-now"></span><div><b>${esc(hm(it.from))}</b> ${esc(T(it.meal ? 'tm_kind_meal_start' : 'tm_kind_break_start'))} <span class="mi-muted">· ${esc(T('tmh_now_open'))}</span>${ok(it)}</div></li>` : `<li><span class="chkt-dt chkt-dt-br"></span><div><b>${esc(`${hm(it.from)} – ${hm(it.to)}`)}</b> ${esc(T(it.meal ? 'tmh_meal_dur' : 'tmh_break_dur', { t: min(it.min) }))}${ok(it)}</div></li>`;
        }).join('');
        const t = d.total;
        const kp = `<div class="chk-kpis">${kpi(min(t.workedMin), T('tm_k_worked'))}${kpi(min(day ? day.breakMin || 0 : 0), T(day && day.mealMin ? 'tmh_k_breakmeal' : 'tmh_k_break'))}${kpi(min(t.extraDayMin), T('tm_k_xday'), t.extraDayMin > 0 ? 'chk-good' : '')}${kpi(day && day.lateMin ? min(day.lateMin) : '0 min', T('tm_k_late'))}</div>`;
        return `${back}<h3>${esc(T('tmh_day_h', { name }))}</h3>${head}${items.length ? `<ol class="chkt-tl" aria-label="${esc(T('tmh_tl_aria'))}">${li}</ol>` : `<p class="mi-muted">${esc(T(row && row.status === 'forgot' ? 'tmh_day_forgot' : 'tmh_day_none'))}</p>`}${kp}
            ${items.length ? `<button type="button" class="chk-link" data-act="chk-t-where" data-date="${esc(d.to)}">${esc(T('tm_where'))}</button>` : ''} <button type="button" class="chk-link" data-act="chk-t-person-week">${esc(T('tmh_week_btn'))}</button>${whereBlock()}${xtBlock(d.extras, name)}`;
    }
    function detailHtml() {
        if (X.detailKind === 'day') return dayDetailHtml();
        const d = X.detail; const name = X.detailMember ? nameOf(X.detailMember) : '';
        const back = `<button type="button" class="chk-link" data-act="chk-t-back">${esc(T('tm_back_in'))}</button>`;
        if (!d) return `${back}<p class="mi-muted" role="status">${esc(X.err ? T('tm_err') : T('tm_load'))}</p>`;
        const t = d.total;
        const rows = d.days.map((r) => `<li class="chkt-row"><div><b>${esc(dayText(r.date))}</b><span class="mi-muted">${esc(r.inTime ? `${clock(Number(r.inTime.slice(0, 2)) * 60 + Number(r.inTime.slice(3)))}${r.outTime ? ` – ${clock(Number(r.outTime.slice(0, 2)) * 60 + Number(r.outTime.slice(3)))}` : ''}` : '')} · ${esc(min(r.workedMin))}</span><span>${r.extraMin ? `<span class="chk-chip chk-good">+${esc(min(r.extraMin))}</span> ` : ''}${r.lateMin ? `<span class="chk-chip chk-warn">${esc(T('tm_late', { n: r.lateMin }))}</span> ` : ''}${r.outside ? `<span class="chk-chip chk-bad">${esc(T('tm_outside'))}</span>` : r.noLoc ? `<span class="chk-chip">${esc(T('tm_noloc'))}</span>` : ''}</span></div><button type="button" class="chk-link" data-act="chk-t-where" data-date="${esc(r.date)}">${esc(T('tm_where'))}</button></li>`).join('');
        return `${back}<h3>${esc(T('tm_detail_days', { name }))}</h3><p class="mi-muted">${esc(periodLabel({ from: d.from, to: d.to }))}</p><div class="chk-kpis">${kpi(min(t.workedMin), T('tm_k_worked'))}${kpi(min(t.extraDayMin), T('tm_k_xday'), t.extraDayMin > 0 ? 'chk-good' : '')}${kpi(min(t.extraWeekMin), T('tm_k_xweek'), t.extraWeekMin > 0 ? 'chk-good' : '')}${kpi(String(t.lateCount), T('tm_k_late'))}${kpi(String(t.absentCount), T('tm_k_abs'))}${kpi(String(t.outsideCount), T('tm_k_out'))}</div>${xtBlock(d.extras, name)}${rows ? `<ul class="chkt-list">${rows}</ul>` : `<p class="mi-muted">${esc(T('tm_no_days'))}</p>`}${whereBlock()}`;
    }
    function peopleHtml(c) {
        let inv = '';
        if (X.invite) {
            const msg = T('tm_share_msg', { g: c.group.name, code: X.invite.code });
            inv = `<section class="mi-card chkt-code-card"><h3>${esc(T('tm_inv_code_h', { label: X.invite.label }))}</h3><p class="chkt-code" aria-live="polite">${esc(X.invite.code)}</p><p class="mi-muted">${esc(T('tm_inv_code_p'))}</p>
                <div class="chkt-btns"><button type="button" class="mi-btn small" data-act="chk-t-inv-copy">${esc(T('tm_copy'))}</button>${typeof navigator !== 'undefined' && navigator.share ? `<button type="button" class="mi-btn small ghost" data-act="chk-t-inv-share" data-msg="${esc(msg)}">${esc(T('tm_share'))}</button>` : ''}<button type="button" class="mi-btn small ghost" data-act="chk-t-inv-close">${esc(T('tm_inv_close'))}</button></div></section>`;
        }
        const form = `<form class="chk-form" id="mi-chk-t-inv"><label>${esc(T('tm_inv_label'))}<input type="text" name="label" maxlength="40" required autocomplete="off"></label><button type="submit" class="mi-btn" data-act="chk-t-inv-do"${X.busy ? ' disabled' : ''}>${esc(T('tm_inv_do'))}</button></form>`;
        const pend = c.invites.length ? `<h4>${esc(T('tm_pend_h'))}</h4><ul class="chkt-list">${c.invites.map((i) => `<li class="chkt-row"><div><b>${esc(i.label)}</b><span class="mi-muted">${esc(T('tm_expires', { d: new Date(i.expiresAt).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) }))}</span></div><button type="button" class="chk-link" data-act="chk-t-revoke" data-id="${i.id}">${esc(T('tm_revoke'))}</button></li>`).join('')}</ul>` : '';
        const mem = c.members.length ? `<ul class="chkt-list">${c.members.map((m) => {
            const gone = m.state !== 'active';
            const act = gone ? `<span class="chk-chip">${esc(T(m.state === 'left' ? 'tm_state_left' : 'tm_state_removed'))}</span>`
                : X.confirm === `rm:${m.id}` ? `<span>${esc(T('tm_remove_ask', { name: m.label }))}</span> <button type="button" class="chk-link" data-act="chk-t-remove-yes" data-id="${m.id}">${esc(T('tm_remove_yes'))}</button> <button type="button" class="chk-link" data-act="chk-t-remove-no">${esc(T('tm_no'))}</button>`
                    : `<button type="button" class="chk-link" data-act="chk-t-rename" data-id="${m.id}">${esc(T('tm_rename'))}</button> <button type="button" class="chk-link" data-act="chk-t-remove" data-id="${m.id}">${esc(T('tm_remove'))}</button>`;
            const ren = X.rename === m.id ? `<form class="chk-form" id="mi-chk-t-rel" data-id="${m.id}"><label>${esc(T('tm_inv_label'))}<input type="text" name="label" maxlength="40" value="${esc(m.label)}" required></label><button type="submit" class="mi-btn small" data-act="chk-t-rel-do">${esc(T('tm_save'))}</button></form>` : '';
            return `<li class="chkt-row"><div><b>${esc(nameOf(m))}</b></div><div>${act}</div></li>${ren ? `<li>${ren}</li>` : ''}`;
        }).join('')}</ul>` : `<p class="mi-muted">${esc(T('tm_nomembers'))}</p>`;
        return `<h3>${esc(T('tm_inv_h'))}</h3>${inv}${form}${pend}<h3>${esc(T('tm_members_h'))}</h3>${mem}`;
    }
    const hoursSelect = (name, value, label) => `<select name="${name}" aria-label="${esc(label)}">${(HOURS.includes(value) ? HOURS : [...HOURS, value].sort((a, b) => a - b)).map((m) => `<option value="${m}"${m === value ? ' selected' : ''}>${esc(m === 0 ? T('tm_rest') : min(m))}</option>`).join('')}</select>`;
    const startSelect = (name, value, label) => `<select name="${name}" aria-label="${esc(label)}">${(STARTS.includes(value) ? STARTS : [...STARTS, value].sort((a, b) => a - b)).map((m) => `<option value="${m}"${m === value ? ' selected' : ''}>${esc(clock(m))}</option>`).join('')}</select>`;
    function rulesHtml(c) {
        const s = c.schedule;
        const days = [0, 1, 2, 3, 4, 5, 6].map((i) => `<div class="chkt-srow"><b>${esc(T(`tm_d${i}`))}</b><label>${esc(T('tm_start'))}${startSelect(`s${i}`, s.starts[i], `${T(`tm_d${i}`)} · ${T('tm_start')}`)}</label><label>${esc(T('tm_hours'))}${hoursSelect(`m${i}`, s.minutes[i], `${T(`tm_d${i}`)} · ${T('tm_hours')}`)}</label></div>`).join('');
        // una sola forma: nombre, tolerancia y horario con un solo «Guardar»
        const rules = `<form class="chk-form" id="mi-chk-t-rules"><label>${esc(T('tm_name'))}<input type="text" name="name" maxlength="60" required value="${esc(c.group.name)}" autocomplete="off"></label><label>${esc(T('tm_tol'))}<input type="number" name="tol" min="0" max="60" step="1" inputmode="numeric" value="${c.group.tolMin}" required></label><p class="mi-muted chk-small">${esc(T('tm_tol_hint'))}</p>
            <h4>${esc(T('tm_sched_h'))}</h4><p class="mi-muted chk-small">${esc(T('tm_sched_p'))}</p><button type="button" class="chk-link" data-act="chk-t-fill">${esc(T('tm_fill'))}</button>${days}<button type="submit" class="mi-btn" data-act="chk-t-rules-do"${X.busy ? ' disabled' : ''}>${esc(T('tm_save'))}</button></form>`;
        const places = c.places.map((p) => `<li class="chkt-row"><div><b>${esc(p.name)}</b> · <span class="mi-muted">${esc(T('tm_m', { m: p.radiusM }))}</span></div><div>${X.confirm === `pl:${p.id}` ? `<button type="button" class="chk-link" data-act="chk-t-place-del-yes" data-id="${p.id}">${esc(T('tm_remove_yes'))}</button> <button type="button" class="chk-link" data-act="chk-t-place-del-no">${esc(T('tm_no'))}</button>` : `<button type="button" class="chk-link" data-act="chk-t-place-del" data-id="${p.id}">${esc(T('tm_remove'))}</button>`}</div></li>`).join('');
        const addPlace = c.places.length >= c.limits.maxPlaces ? '' : `<form class="chk-form" id="mi-chk-t-place"><label>${esc(T('tm_place_name'))}<input type="text" name="name" maxlength="60" required autocomplete="off"></label><label>${esc(T('tm_place_radius'))}<select name="radius">${RADIUS.map((r) => `<option value="${r}"${r === 200 ? ' selected' : ''}>${esc(T('tm_m', { m: r }))}</option>`).join('')}</select></label><button type="submit" class="mi-btn" data-act="chk-t-place-do"${X.placeBusy ? ' disabled' : ''}>${esc(T('tm_place_add'))}</button><p class="mi-muted chk-small">${esc(T('tm_place_note'))}</p></form>`;
        const del = X.confirm === 'del' ? `<p>${esc(T('tm_del_ask', { name: c.group.name }))}</p><button type="button" class="mi-btn danger" data-act="chk-t-del-yes">${esc(T('tm_del_yes'))}</button> <button type="button" class="mi-btn ghost" data-act="chk-t-del-no">${esc(T('tm_no'))}</button>` : `<button type="button" class="mi-btn danger ghost block" data-act="chk-t-del">${esc(T('tm_del_btn'))}</button>`;
        return `<h3>${esc(T('tm_rules_h'))}</h3>${rules}<h3>${esc(T('tm_places_h'))}</h3><p class="mi-muted">${esc(T('tm_places_p'))}</p>${places ? `<ul class="chkt-list">${places}</ul>` : `<p class="mi-muted">${esc(T('tm_place_none'))}</p>`}${addPlace}<h3>${esc(T('tm_del_h'))}</h3>${del}`;
    }
    // «Administrar grupo» = Personas y Reglas juntas · «Hoy» es lo que se opera en «Checar» · «Horas» se abre desde «Análisis» (Daniel, 2026-12-23)
    function adminHtml() {
        const c = X.cfg; if (!c) return `<p class="mi-muted" role="status">${esc(X.err ? T('tm_err') : T('tm_load'))}</p>`;
        const year = window.ChkYear ? `<h3>${esc(T('tm_cal_h'))}</h3><p class="mi-muted">${esc(T('tm_cal_p'))}</p><button type="button" class="mi-btn ghost block" data-act="chk-t-cal">${esc(T('tm_cal_btn'))}</button>` : '';
        return `${msgHtml()}${peopleHtml(c)}${photoSwitchHtml(c)}${year}${rulesHtml(c)}`;
    }
    // el mismo dibujo del año que «Mi jornada» (chk-year.js), pero del grupo o de una de sus personas
    let cal = null;
    const calOpen = () => X.screen === 'owner' && X.otab === 'admin' && !!X.cal && S.view === 'checador';
    const calName = (who) => { const m = ((X.cfg && X.cfg.members) || []).find((x) => x.id === who); return m ? m.label : ''; };
    function calendar() {
        if (cal || !window.ChkYear) return cal;
        cal = window.ChkYear.make(H, {
            inView: calOpen, reload: true,
            source: (who, y, tz) => `/chkt/groups/${X.gid}/year?member=${who}&y=${y}&tz=${tz}`,
            save: (who) => ({ path: `/chkt/groups/${X.gid}/year`, body: { memberId: who } }),
            marks: (who) => (who ? null : ['work', 'rest', 'obl', 'fes', 'asu']),
            title: (who, y) => String(y),
            note: (who) => (who ? T('tm_cal_note_one', { name: calName(who) }) : T('tm_cal_note_all')),
            resetText: (who) => T(who ? 'tm_cal_reset_one' : 'tm_cal_reset'),
        });
        return cal;
    }
    function calHtml() {
        const c = X.cfg; const cl = calendar(); const back = `<button type="button" class="chk-link" data-act="chk-t-cal-back">${esc(T('tm_cal_back'))}</button>`;
        if (!c || !cl) return `${back}<p class="mi-muted" role="status">${esc(X.err ? T('tm_err') : T('tm_load'))}</p>`;
        const people = c.members.filter((m) => m.state === 'active');
        const who = [[0, T('tm_cal_all')], ...people.map((m) => [m.id, m.label])];
        const chips = people.length ? `<p class="mi-muted chk-small" id="mi-chk-t-calwho">${esc(T('tm_cal_who'))}</p><div class="chk-seg-bar chkt-calwho" role="group" aria-labelledby="mi-chk-t-calwho">${who.map(([id, label]) => `<button type="button" data-act="chk-t-cal-who" data-id="${id}" aria-pressed="${X.cal.who === id}">${esc(label)}</button>`).join('')}</div>` : '';
        return `${back}<h3>${esc(T('tm_cal_h'))}</h3>${chips}<div class="chkh chkj">${cl.view(X.cal.who)}</div>`;
    }
    function ownerHtml() {
        const g = group(); const title = g ? g.name : (X.cfg ? X.cfg.group.name : '');
        const link = (act, key) => `<button type="button" class="chk-link" data-act="${act}">${esc(T(key))}</button>`;
        const back = X.otab === 'admin' ? link('chk-t-admin-back', 'tm_back_in') : X.otab === 'hours' ? link('chk-t-hours-back', 'tm_back_sum') : link('chk-t-home', 'tm_back');
        const detail = X.detail !== null || !!X.detailMember;
        const admin = X.otab === 'today' && !detail ? `<button type="button" class="mi-btn ghost small" data-act="chk-t-admin" data-id="${X.gid}">${esc(T('tm_admin_full'))}</button>` : '';
        if (X.otab === 'admin' && X.cal) return `<div class="chkt-head"><h2 class="chkt-title">${esc(title)}</h2></div>${calHtml()}`;
        const body = X.otab === 'admin' ? adminHtml() : detail ? detailHtml() : X.otab === 'hours' ? hoursHtml() : todayHtml();
        return `${back}<div class="chkt-head"><h2 class="chkt-title">${esc(title)}</h2>${admin}</div>${X.otab === 'admin' ? '' : msgHtml()}${body}<p class="mi-muted chk-small">${esc(T('tm_legal'))}</p>`;
    }

    // ---------------- INTEGRANTE ----------------
    function memberHtml() { return `<button type="button" class="chk-link" data-act="chk-t-home">${esc(T('tm_back'))}</button><h2 class="chkt-title">${esc(((S.me.chkt.member || []).find((m) => m.id === X.gid) || {}).name || '')}</h2><div id="chk-host"></div>`; }
    function memberExt(scope) {
        const P = window.ChkPersonal; const M = { rules: null, vis: null, face: null };
        const gname = () => ((S.me.chkt.member || []).find((m) => m.id === X.gid) || {}).name || '';
        const gid = X.gid;
        const base = P.make({ team: true, gname, scope, where: { api: (...a) => H.api(...a), daysPath: (q) => `/chkt/g/${encodeURIComponent(gid)}/days?${q}`, lang: () => lang(), toast: (m) => H.toast(m), fail: (e, x) => H.fail(e, x) } });
        const owns = (tab) => tab === 'time' || (tab === 'punch' && base.owns('punch')); // «Checar»: la pantalla nueva (chk-today.js), con el horario del grupo
        async function load(tab, c) {
            if (tab === 'punch') return base.load(tab, c);
            const today = c.localDate(); const from = c.addDays(today, -13);
            const hasPhoto = !!(S.me.chkt && S.me.chkt.photo);
            const [r, v, f] = await Promise.all([c.call('GET', `/rules?lang=${c.L()}`), c.call('GET', `/visible?tz=${c.tzNow()}&from=${from}&to=${today}&lang=${c.L()}`), hasPhoto ? c.call('GET', `/face?lang=${c.L()}`) : null]);
            if (r.status === 200) M.rules = r.json; if (v.status === 200) M.vis = v.json; M.face = f && f.status === 200 ? f.json : null;
            return undefined;
        }
        const kp = (c, n, l, cls) => `<div class="chk-kpi ${cls || ''}"><b>${c.esc(n)}</b><span>${c.esc(l)}</span></div>`;
        // «Foto al checar» en «Mi grupo»: su permiso, su foto de referencia, retirar el permiso y las checadas señaladas
        function photoBlock(c) {
            const f = M.face; const e = c.esc; if (!f || !(f.on || f.state || f.flagged.length)) return '';
            const b = (a, act, label, cls) => `<button type="button" class="chk-btn${cls || ''}" data-a="p:${a}" data-act="${act}">${e(T(label))}</button>`;
            let body;
            if (f.state === 'accepted') {
                body = `<p class="chk-muted">${e(T('tm_ph_ok_since', { d: dayText(f.answeredAt.slice(0, 10)) }))}</p>${f.img ? `<p class="chk-small">${e(T('tm_ph_mine'))}</p><img class="chkph-ref" src="${f.img}" alt="${e(T('tm_ph_mine'))}">` : ''}<p class="chk-muted chk-small">${e(T('tm_ph_keep', { n: f.days }))}</p>${f.on ? '' : `<p class="chk-muted chk-small">${e(T('tm_ph_stopped'))}</p>`}
                    ${X.wdAsk ? `<p>${e(T('tm_ph_withdraw_ask'))}</p>${b('t-face-withdraw-yes', 'chk-t-face-withdraw-yes', 'tm_ph_withdraw_yes', ' chk-danger')}${b('t-face-withdraw-no', 'chk-t-face-withdraw-no', 'tm_no')}` : `${f.on ? b('t-face-again', 'chk-t-face-again', 'tm_ph_again') : ''}${b('t-face-withdraw', 'chk-t-face-withdraw', 'tm_ph_withdraw')}`}`;
            } else {
                body = f.on ? `<p class="chk-muted">${e(T(f.state === 'declined' ? 'tm_ph_said_no' : 'tm_ph_asks'))}</p>${b('t-face-accept', 'chk-t-face-accept', 'tm_ph_accept')}` : `<p class="chk-muted">${e(T('tm_ph_stopped'))}</p>`;
            }
            const flagged = f.flagged.length ? `<h4>${e(T('tm_ph_flag_h'))}</h4><p class="chk-muted chk-small">${e(T('tm_ph_flag_p'))}</p><ul class="chk-reqs">${f.flagged.map((p) => `<li class="chk-req"><div><b>${e(`${dayText(p.date)} · ${clock(hmMin(p.time))}`)}</b></div><div>${e(T(`tm_kind_${p.kind}`))} <span class="chk-chip chk-bad">${e(T('tm_ph_chip_no'))}</span></div></li>`).join('')}</ul>` : '';
            return `<div class="chkph-mine"><h3>${e(T('tm_ph_h'))}</h3>${body}${flagged}</div>`;
        }
        function groupHtml(c) {
            const ct = c.T; const r = M.rules; const v = M.vis; const e = c.esc; if (!r) return `<p class="chk-muted">${e(ct('loading'))}</p>`;
            const sched = r.schedule.defined ? `<ul class="chk-reqs">${r.schedule.minutes.map((m, i) => `<li class="chk-req"><div><b>${e(T(`tm_d${i}`))}</b></div><div>${m ? e(`${clock(r.schedule.starts[i])} · ${c.minText(m)}`) : e(T('tm_rest'))}</div></li>`).join('')}</ul>` : `<p class="chk-muted">${e(ct('tmNoSched', { g: r.group.name }))}</p>`;
            const places = r.places.length ? `<ul class="chk-reqs">${r.places.map((p) => `<li class="chk-req"><div><b>${e(p.name)}</b></div><div>${e(T('tm_m', { m: p.radiusM }))}</div></li>`).join('')}</ul>` : `<p class="chk-muted">${e(ct('tmNoPlaces'))}</p>`;
            let vis = '';
            if (v) {
                const t = v.total;
                vis = `<h3>${e(ct('tmVisH'))}</h3><p class="chk-muted">${e(ct('tmVisP', { label: r.label || '—' }))}</p><div class="chk-kpis">${kp(c, c.minText(t.workedMin), T('tm_k_worked'))}${kp(c, c.minText(t.extraDayMin), T('tm_k_xday'), t.extraDayMin > 0 ? 'chk-good' : '')}${kp(c, c.minText(t.extraWeekMin), T('tm_k_xweek'), t.extraWeekMin > 0 ? 'chk-good' : '')}${kp(c, String(t.lateCount), T('tm_k_late'))}${kp(c, String(t.absentCount), T('tm_k_abs'))}</div>`;
            }
            const leave = X.leaveAsk ? `<p>${e(ct('tmLeaveAsk', { g: r.group.name }))}</p><button type="button" class="chk-btn chk-danger" data-a="p:t-leave-yes" data-act="chk-t-leave-yes">${e(ct('tmLeaveYes'))}</button> <button type="button" class="chk-btn" data-a="p:t-leave-no" data-act="chk-t-leave-no">${e(T('tm_no'))}</button>`
                : `<button type="button" class="chk-btn" data-a="p:t-leave" data-act="chk-t-leave">${e(ct('tmLeave'))}</button>`;
            return `<h3>${e(ct('tmRulesH', { g: r.group.name }))}</h3><p class="chk-muted">${e(ct('tmTol', { n: r.tolMin }))}</p>${sched}<h4>${e(ct('tmPlacesH'))}</h4>${places}${photoBlock(c)}${vis}<h3>${e(ct('tmLeave'))}</h3>${leave}<p class="chk-muted chk-small">${e(ct('tmLegal'))}</p>`;
        }
        const html = (tab, c) => (tab === 'time' ? groupHtml(c) : base.html(tab, c));
        async function reloadFace(c) { const f = await c.call('GET', `/face?lang=${c.L()}`); M.face = f.status === 200 ? f.json : null; }
        async function click(a, el, c) {
            if (a === 't-face-withdraw' || a === 't-face-withdraw-no') { X.wdAsk = a === 't-face-withdraw'; c.draw(); return undefined; }
            if (a === 't-face-withdraw-yes') {
                const r = await c.call('DELETE', '/face', { lang: c.L() }); X.wdAsk = false;
                if (r.status === 200) { if (c.S.st && c.S.st.photo) c.S.st.photo = { ...c.S.st.photo, state: 'declined' }; H.toast(T('tm_ph_withdrawn')); await reloadFace(c); } else c.S.notice = { kind: 'bad', text: c.errText(r) };
                c.draw(); return undefined;
            }
            if (a === 't-face-accept' || a === 't-face-again') {
                const st = { photo: { on: !!(M.face && M.face.on), state: a === 't-face-again' ? 'accepted' : '' } };
                const shot = await photoFor(gid, st, false);
                if (shot && shot.offline) H.toast(T('tm_e_OFFLINE'));
                else if (shot && shot.img) {
                    const r = await c.call('PUT', '/face', { accept: true, img: shot.img, lang: c.L() });
                    if (r.status === 200) { if (c.S.st && c.S.st.photo) c.S.st.photo = { ...c.S.st.photo, state: 'accepted' }; H.toast(T('tm_ph_saved')); } else c.S.notice = { kind: 'bad', text: c.errText(r) };
                }
                if (!(shot && shot.cancel)) await reloadFace(c);
                c.draw(); return undefined;
            }
            if (a === 't-leave') { X.leaveAsk = true; c.draw(); return undefined; }
            if (a === 't-leave-no') { X.leaveAsk = false; c.draw(); return undefined; }
            if (a === 't-leave-yes') {
                const r = await c.call('POST', '/leave', { lang: c.L() });
                if (r.status === 200) { const left = X.gid; X.leaveAsk = false; H.toast(T('tmLeft')); goHome(); purgeLocal(left); await H.reloadMe(); X.groups = null; loadGroups().then(() => H.render()); H.render(); } else c.S.notice = { kind: 'bad', text: c.errText(r) };
                c.draw(); return undefined;
            }
            return base.click(a, el, c);
        }
        const submit = (a, f, c) => base.submit(a, f, c);
        // el encabezado de «Checar» con el horario DEL GRUPO
        function punchHead(c) {
            const st = c.S.st; const ct = c.T; const g = gname(); const parts = [];
            if (st.paused) parts.push(`<div class="chk-notice chk-warn" role="status">${c.ICONS.warn}<span>${c.esc(ct('tmPaused'))}</span></div>`);
            if (st.forgot) parts.push(`<div class="chk-notice chk-warn" role="status">${c.ICONS.warn}<span>${c.esc(ct('pForgot'))}</span></div>`);
            if (!st.jornadaDefined) parts.push(`<p class="chk-muted">${c.esc(ct('tmNoSched', { g }))}</p>`);
            else if (st.targetMin > 0) parts.push(`<p class="chk-shift">${c.esc(ct('tmToday', { g, t: `${clock(st.startMin)} · ${c.minText(st.targetMin)}` }))}</p>${st.lateMin ? `<p class="chk-muted">${c.esc(T('tm_late', { n: st.lateMin }))}</p>` : ''}`);
            else parts.push(`<p class="chk-shift">${c.esc(ct('tmRest', { g }))}</p><p class="chk-muted">${c.esc(ct('tmRestText'))}</p>`);
            if (st.jornadaDefined && st.extraMin > 0) parts.push(`<p class="chk-state chk-extra">${c.esc(ct('pExtraToday', { t: c.minText(st.extraMin) }))}</p>`);
            return parts.join('');
        }
        const punchFoot = (c) => `<p class="chk-muted chk-small">${c.esc(c.T('tmLegal'))}</p>`;
        return { owns, load, html, click, submit, punchHead, punchFoot, beforeOut: base.beforeOut };
    }
    function mountMember(host) {
        if (!window.ChkMine || !window.ChkPersonal) return;
        const gid = X.gid;
        if (X.mctl && X.mgid !== gid) { X.mctl.destroy(); X.mctl = null; }
        if (X.mctl) { X.mctl.attach(host); return; }
        X.mgid = gid;
        const phone = String((H.person() && H.person().phone) || '').replace(/\D/g, '');
        const P = window.ChkPersonal;
        const hasPhoto = !!(S.me.chkt && S.me.chkt.photo); // con la función abierta, el aviso de «nunca» ya no puede decir que no hay fotos
        const never = (l) => (hasPhoto ? TEXTS[l].tmConsentNeverPhoto : TEXTS[l].tmConsentNever);
        X.mctl = window.ChkMine.mount(host, {
            lang: () => lang(), scope: `${phone}.team.${gid}`, ownNav: false, helpActs: true, noOpenPing: true, tiles: true, toast: (m) => H.toast(m), texts: { es: { ...P.TEXTS.es, ...TEXTS.es, privacy: TEXTS.es.tmPrivacy, privacyBody: TEXTS.es.tmPrivacyBody, consentText: TEXTS.es.tmConsentText, consentNever: never('es'), tabTime: TEXTS.es.tmTabGroup, xtText: TEXTS.es.tmXtText, xtSent: TEXTS.es.tmXtSent, xtSave: TEXTS.es.tmXtSave, xtNeed: TEXTS.es.tmXtNeed }, en: { ...P.TEXTS.en, ...TEXTS.en, privacy: TEXTS.en.tmPrivacy, privacyBody: TEXTS.en.tmPrivacyBody, consentText: TEXTS.en.tmConsentText, consentNever: never('en'), tabTime: TEXTS.en.tmTabGroup, xtText: TEXTS.en.tmXtText, xtSent: TEXTS.en.tmXtSent, xtSave: TEXTS.en.tmXtSave, xtNeed: TEXTS.en.tmXtNeed } },
            tabs: [['punch', 'tabPunch', 'punch'], ['days', 'tabDays', 'days'], ['stats', 'tabStats', 'stats'], ['time', 'tmTabGroup', 'time']], rangeOf: P.rangeOf, ext: memberExt(`${phone}.team.${gid}`), afterDraw: () => H.syncNav && H.syncNav(),
            photo: (kind, st) => photoFor(gid, st, true), photoDone: (shot, punch) => photoDone(gid, shot, punch),
            confirm: window.MiFace ? window.MiFace.confirm : null, changed: H.clockChanged, queueOnAuth: true, // SESIÓN ÚNICA: una checada con la sesión ya cerrada se guarda en este celular y se manda al volver a entrar (ver ChkMine.js)
            api: async (method, sub, body) => {
                try { const json = await H.api(method, `/chkt/g/${gid}${sub}`, body); return { status: 200, json }; } catch (e) {
                    if (e && e.code === 'UNAUTHENTICATED') setTimeout(() => H.fail(e, true), 0); // la sesión ya no vale: se enseña la pantalla de entrar, DESPUÉS de que la checada quede guardada
                    return { status: e && e.status ? e.status : 0, json: e || {}, net: !!(e && e.code === 'OFFLINE') };
                }
            },
        });
    }

    // ---------------- la pantalla ----------------
    function view() {
        if (X.screen === 'member') return memberHtml();
        return `<div class="chk chkt">${X.screen === 'owner' ? ownerHtml() : homeHtml()}</div>`;
    }
    function afterRender() {
        if (X.screen === 'member') { const host = document.getElementById('chk-host'); if (host) { mountMember(host); if (X.mgo && X.mctl) { const tab = X.mgo; X.mgo = ''; Promise.resolve(X.mctl.go(tab)).then(() => H.render()); } } return; }
        if (X.screen === 'owner') fillFaces();
        if (calOpen()) { const c = calendar(); if (c && X.cfg) c.bind(); return; }
        if (X.screen === 'home' && !X.groups && !X.loading && !X.err) loadGroups().then(() => H.render()); // la lista de grupos se pide al entrar (una vez)
    }
    function tabs() {
        const IC = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
        if (X.screen === 'member') return [['punch', 'tm_nav_punch', IC('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 3h6"/>')], ['days', 'tm_nav_days', IC('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>')], ['stats', 'tm_nav_stats', IC('<path d="M5 20V10M12 20V4M19 20v-7"/>')], ['time', 'tm_nav_group', IC('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>')]];
        return [['home', 'tm_nav_home', IC('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>')]];
    }
    const curTab = () => (X.screen === 'owner' ? X.otab : X.screen === 'member' ? (X.mctl ? X.mctl.tab() : 'punch') : 'home');
    // la barra de abajo en modo integrante la dibuja mi-chk.js con las cuatro de siempre (Checar · Mis checadas · Análisis · Mi grupo)
    const isMember = () => X.screen === 'member';
    const memberCtl = () => X.mctl;

    // ---------------- clics ----------------
    async function click(act, el) {
        if (act === 'chk-t-home') { goHome(); H.render(); await loadGroups(); H.render(); return; }
        if (act === 'chk-t-retry') { await loadGroups(); H.render(); return; }
        if (act === 'chk-t-download') { download(); return; }
        if (act === 'chk-t-data-ask') { S.modal = { type: 'chk-t-data' }; H.render(); return; }
        if (act === 'chk-t-card-join') { S.modal = { type: 'chk-join', step: 'code' }; H.render(); return; }
        if (act === 'chk-t-card-open') { goMember(Number(el.dataset.id)); H.openTeam(); return; }
        if (act === 'chk-t-new') { X.newOpen = true; H.render(); return; }
        if (act === 'chk-t-join') { S.modal = { type: 'chk-join', step: 'code' }; H.render(); return; }
        if (act === 'chk-t-group') {
            const id = Number(el.dataset.id); X.gid = id; X.msg = null; X.detail = null; X.detailMember = null; X.where = null; X.invite = null; X.confirm = ''; X.cfg = null; X.board = null; X.report = null; X.leaveAsk = false; X.showAll = false; X.cmp = false; X.off = 0; X.cal = null; dropFaces();
            X.screen = el.dataset.kind === 'owner' ? 'owner' : 'member'; X.otab = el.dataset.kind === 'owner' ? el.dataset.tab || 'today' : 'today';
            X.mgo = el.dataset.kind === 'owner' ? '' : el.dataset.tab || '';
            H.render(); if (X.screen === 'owner') { await loadOwner(); H.render(); }
            return;
        }
        if (act === 'chk-t-owner-tab') { X.otab = el.dataset.tab; X.detail = null; X.detailMember = null; X.where = null; X.msg = null; X.confirm = ''; X.rename = 0; H.render(); await loadOwner(); H.render(); return; } // lo que ya se cargó se queda a la vista mientras se refresca (sin «Cargando…» al cambiar de pestaña)
        if (act === 'chk-t-period') { X.period = el.dataset.period; X.off = 0; X.report = null; H.render(); await loadOwner(); H.render(); return; }
        if (act === 'chk-t-prev' || act === 'chk-t-next') { X.off = Math.max(0, X.off + (act === 'chk-t-prev' ? 1 : -1)); X.report = null; H.render(); await loadOwner(); H.render(); return; }
        if (act === 'chk-t-csv') {
            await run(async () => {
                const p = periodOf(X.period, X.off, todayLocal());
                const res = await H.rawGet(`/chkt/groups/${X.gid}/report.csv?from=${p.from}&to=${p.to}&tz=${tzNow()}&lang=${lang()}`);
                if (!res.ok) { const d = await res.json().catch(() => ({})); throw { code: d.code || 'ERROR', status: res.status, message: d.message }; }
                const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${lang() === 'en' ? 'team-hours' : 'horas-equipo'}-${p.from}-${p.to}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                say('ok', T('tm_csv_done'));
            });
            return;
        }
        if (act === 'chk-t-person') {
            const id = Number(el.dataset.id); const rows = (X.report && X.report.members) || (X.board && X.board.members) || [];
            const r = rows.find((m) => (m.memberId || m.id) === id) || {};
            const fromToday = el.dataset.from === 'today' || (X.otab === 'today' && el.dataset.from !== 'hours');
            X.detailKind = fromToday ? 'day' : 'week'; X.detailRow = fromToday ? ((X.board && X.board.members) || []).find((m) => m.memberId === id) || null : null;
            X.detailMember = { id, label: r.label, anonymized: r.anonymized }; X.detail = null; X.where = null; X.msg = null;
            const p = fromToday ? { from: todayLocal(), to: todayLocal() } : X.otab === 'hours' ? periodOf(X.period, X.off, todayLocal()) : { from: addDays(todayLocal(), -6), to: todayLocal() };
            H.render();
            try { X.detail = await call('GET', `/groups/${X.gid}/members/${id}/days?from=${p.from}&to=${p.to}&tz=${tzNow()}&lang=${lang()}`); X.detailMember = { ...X.detailMember, label: X.detail.member.label, anonymized: X.detail.member.anonymized }; } catch (e) { if (!H.fail(e, true)) X.err = true; }
            H.render(); return;
        }
        if (act === 'chk-t-person-week') {
            X.detailKind = 'week'; X.detail = null; X.where = null; const p = { from: addDays(todayLocal(), -6), to: todayLocal() }; H.render();
            try { X.detail = await call('GET', `/groups/${X.gid}/members/${X.detailMember.id}/days?from=${p.from}&to=${p.to}&tz=${tzNow()}&lang=${lang()}`); } catch (e) { if (!H.fail(e, true)) X.err = true; }
            H.render(); return;
        }
        if (act === 'chk-t-switch') {
            const id = Number(el.dataset.id); if (!id || id === X.gid) return;
            X.gid = id; X.board = null; X.report = null; X.cfg = null; X.detail = null; X.detailMember = null; X.where = null; X.msg = null; X.confirm = ''; X.invite = null; X.rename = 0; X.showAll = false; X.off = 0; dropFaces();
            H.render(); await loadOwner(); H.render(); return;
        }
        if (act === 'chk-t-more') { X.showAll = !X.showAll; H.render(); return; }
        if (act === 'chk-t-refresh') { if (X.busy) return; X.busy = true; H.render(); await loadOwner(); X.busy = false; H.render(); return; }
        if (act === 'chk-t-cmp') { X.cmp = !X.cmp; X.report = null; H.render(); await loadOwner(); H.render(); return; }
        if (act === 'chk-t-csv2') {
            await run(async () => {
                const res = await H.rawGet(`/chkt/groups/${X.gid}/summary.csv?${summaryQuery()}&tz=${tzNow()}&lang=${lang()}`);
                if (!res.ok) { const d = await res.json().catch(() => ({})); throw { code: d.code || 'ERROR', status: res.status, message: d.message }; }
                const p = periodOf(X.period, X.off, todayLocal());
                const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${lang() === 'en' ? 'team-summary' : 'resumen-equipo'}-${p.from}-${p.to}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                say('ok', T('tm_csv_done'));
            });
            return;
        }
        if (act === 'chk-t-auth') {
            const yes = el.dataset.yes === '1'; const pid = Number(el.dataset.id);
            await run(async () => {
                await call('POST', `/groups/${X.gid}/punches/${pid}/auth`, { yes });
                say('ok', T(yes ? 'tmh_auth_done_yes' : 'tmh_auth_done_no'));
                X.board = await call('GET', `/groups/${X.gid}/today?tz=${tzNow()}&lang=${lang()}`); X.boardAt = Date.now();
                if (X.detail && X.detailMember) X.detail = await call('GET', `/groups/${X.gid}/members/${X.detailMember.id}/days?from=${X.detail.from}&to=${X.detail.to}&tz=${tzNow()}&lang=${lang()}`);
            });
            return;
        }
        if (act === 'chk-t-xauth') {
            const yes = el.dataset.yes === '1'; const xid = Number(el.dataset.id);
            await run(async () => {
                await call('POST', `/groups/${X.gid}/extra/${xid}/decide`, { yes });
                say('ok', T(yes ? 'tmh_xt_done_yes' : 'tmh_xt_done_no'));
                X.board = await call('GET', `/groups/${X.gid}/today?tz=${tzNow()}&lang=${lang()}`); X.boardAt = Date.now();
                if (X.detail && X.detailMember) X.detail = await call('GET', `/groups/${X.gid}/members/${X.detailMember.id}/days?from=${X.detail.from}&to=${X.detail.to}&tz=${tzNow()}&lang=${lang()}`);
            });
            return;
        }
        if (act === 'chk-t-photo') {
            const on = !(X.cfg && X.cfg.photo && X.cfg.photo.on);
            await run(async () => { await call('PUT', `/groups/${X.gid}/photo`, { on, lang: lang() }); if (X.cfg) X.cfg.photo = { on }; H.toast(T(on ? 'tm_ph_on_done' : 'tm_ph_off_done')); });
            return;
        }
        if (act === 'chk-t-face-see') { X.faceSel = Number(el.dataset.id); H.render(); const card = document.getElementById('chkph-card'); if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        if (act === 'chk-t-face-yes' || act === 'chk-t-face-no') {
            const pid = Number(el.dataset.id); const review = act === 'chk-t-face-yes' ? 'ok' : 'no';
            await run(async () => { await call('POST', `/groups/${X.gid}/faces/${pid}/review`, { review, lang: lang() }); X.faceSel = 0; H.toast(T(review === 'ok' ? 'tm_ph_done_ok' : 'tm_ph_done_no')); await loadFaces(); });
            return;
        }
        if (act === 'chk-t-cal') { X.cal = { who: 0 }; const c = calendar(); if (c) c.enter(); H.render(); window.scrollTo(0, 0); return; }
        if (act === 'chk-t-cal-back') { X.cal = null; H.render(); window.scrollTo(0, 0); return; }
        if (act === 'chk-t-cal-who') { if (X.cal) { X.cal.who = Number(el.dataset.id) || 0; H.render(); } return; }
        if (act === 'chk-t-back') { X.msg = null; X.detail = null; X.detailMember = null; X.detailRow = null; X.where = null; H.render(); return; }
        if (act === 'chk-t-where') {
            const date = el.dataset.date; X.whereDate = date;
            try { X.where = await call('GET', `/groups/${X.gid}/members/${X.detailMember.id}/where?date=${date}&lang=${lang()}`); } catch (e) { if (!H.fail(e, true)) say('bad', E(e)); }
            H.render(); return;
        }
        if (act === 'chk-t-inv-copy') { try { await navigator.clipboard.writeText(X.invite.code); H.toast(T('tm_copied')); } catch { H.toast(X.invite.code); } return; }
        if (act === 'chk-t-inv-share') { try { await navigator.share({ text: el.dataset.msg }); } catch { /* canceló */ } return; }
        if (act === 'chk-t-inv-close') { X.invite = null; H.render(); return; }
        if (act === 'chk-t-revoke') { await run(async () => { await call('DELETE', `/groups/${X.gid}/invites/${el.dataset.id}`, { lang: lang() }); say('ok', T('tm_revoked')); await loadOwner(); }); return; }
        if (act === 'chk-t-remove') { X.confirm = `rm:${el.dataset.id}`; H.render(); return; }
        if (act === 'chk-t-remove-no') { X.confirm = ''; H.render(); return; }
        if (act === 'chk-t-remove-yes') { await run(async () => { X.confirm = ''; await call('DELETE', `/groups/${X.gid}/members/${el.dataset.id}`, { lang: lang() }); say('ok', T('tm_removed')); await loadOwner(); await loadGroups(); }); return; }
        if (act === 'chk-t-rename') { X.rename = Number(el.dataset.id); H.render(); return; }
        if (act === 'chk-t-fill') { const f = el.closest('form'); [0, 1, 2, 3, 4, 5, 6].forEach((i) => { f.elements[`m${i}`].value = String(i < 5 ? 480 : 0); }); return; }
        if (act === 'chk-t-place-del') { X.confirm = `pl:${el.dataset.id}`; H.render(); return; }
        if (act === 'chk-t-place-del-no') { X.confirm = ''; H.render(); return; }
        if (act === 'chk-t-place-del-yes') { await run(async () => { X.confirm = ''; await call('DELETE', `/groups/${X.gid}/places/${el.dataset.id}`, { lang: lang() }); await loadOwner(); }); return; }
        if (act === 'chk-t-del') { X.confirm = 'del'; H.render(); return; }
        if (act === 'chk-t-del-no') { X.confirm = ''; H.render(); return; }
        if (act === 'chk-t-del-yes') { await run(async () => { X.confirm = ''; await call('DELETE', `/groups/${X.gid}`, { lang: lang() }); goHome(); await H.reloadMe(); await loadGroups(); }); return; }
        if (act === 'chk-t-modal-back') { S.modal = { type: 'chk-join', step: 'code' }; H.render(); }
    }
    // ---------------- envíos ----------------
    async function submit(form) {
        const id = form.id; const f = form.elements;
        if (id === 'mi-chk-t-data-form') { submitData(); return; }
        if (id === 'mi-chk-t-new') { await run(async () => { const r = await call('POST', '/groups', { name: f.name.value, lang: lang() }); X.newOpen = false; say('ok', T('tm_group_created')); await H.reloadMe(); await loadGroups(); void r; }); return; }
        if (id === 'mi-chk-t-inv') { await run(async () => { const label = f.label.value; const r = await call('POST', `/groups/${X.gid}/invites`, { label, lang: lang() }); X.invite = { code: r.code, label }; await loadOwner(); }); return; }
        if (id === 'mi-chk-t-rel') { await run(async () => { await call('PUT', `/groups/${X.gid}/members/${form.dataset.id}`, { label: f.label.value, lang: lang() }); X.rename = 0; say('ok', T('tm_saved')); await loadOwner(); }); return; }
        if (id === 'mi-chk-t-rules') { // nombre, tolerancia y horario con un solo «Guardar»
            const days = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ startMin: Number(f[`s${i}`].value), minutes: Number(f[`m${i}`].value) })); const name = f.name.value; const tolMin = Number(f.tol.value);
            await run(async () => {
                try { await call('PUT', `/groups/${X.gid}`, { name, tolMin, lang: lang() }); await call('PUT', `/groups/${X.gid}/schedule`, { days, lang: lang() }); } catch (e) { H.toast(E(e)); throw e; }
                H.toast(T('tm_saved')); await loadOwner(); await loadGroups(); // el aviso va abajo, donde está el botón
            });
            return;
        }
        if (id === 'mi-chk-t-place') {
            const name = String(f.name.value || '').trim(); const radiusM = Number(f.radius.value); if (!name || X.placeBusy) return;
            X.placeBusy = true; H.render();
            const pos = await new Promise((resolve) => { if (!navigator.geolocation) return resolve(null); navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), () => resolve(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); });
            X.placeBusy = false;
            if (!pos) { say('warn', T('tm_place_nogeo')); H.render(); return; }
            await run(async () => { await call('POST', `/groups/${X.gid}/places`, { name, radiusM, lat: pos.latitude, lng: pos.longitude, lang: lang() }); say('ok', T('tm_saved')); await loadOwner(); });
            return;
        }
        if (id === 'mi-chk-t-code') { // unirse, paso 1: el código → lo que va a aceptar
            const code = String(f.code.value || '').trim(); const errEl = document.getElementById('mi-chk-t-err'); if (errEl) errEl.hidden = true;
            try { const pv = await call('POST', '/join/preview', { code, lang: lang() }); S.modal = { type: 'chk-join', step: 'consent', code, pv }; H.render(); } catch (e) { if (H.fail(e, true)) return; if (errEl) { errEl.textContent = E(e); errEl.hidden = false; } }
            return;
        }
        if (id === 'mi-chk-t-consent') { // unirse, paso 2: aceptar
            const m = S.modal; const errEl = document.getElementById('mi-chk-t-err'); if (errEl) errEl.hidden = true;
            try { const r = await call('POST', '/join', { code: m.code, accept: true, lang: lang() }); S.modal = null; H.toast(T('tm_joined', { g: r.group.name })); await H.reloadMe(); X.groups = null; X.gid = r.group.id; X.screen = 'member'; X.leaveAsk = false; H.openTeam(); H.render(); } catch (e) { if (H.fail(e, true)) return; if (errEl) { errEl.textContent = E(e); errEl.hidden = false; } }
        }
    }
    // ---- «Mis datos del Checador de equipo»: descargar y borrar con el PIN; SIEMPRE se pueden (aunque el servicio esté cerrado) ----
    const purgeLocal = (gid) => { try { Object.keys(localStorage).filter((k) => k.startsWith('chk.') && (gid ? k.endsWith(`.team.${gid}`) : /\.team\.\d+$/.test(k))).forEach((k) => localStorage.removeItem(k)); } catch { /* sin acceso */ } };
    function dataCard() {
        const c = S.me && S.me.chkt; if (!c || !c.hasData) return '';
        return `<section class="mi-card" id="mi-chkt-mydata"><h2>${esc(T('tm_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tm_data_hint'))}</p><button type="button" class="mi-btn ghost block" data-act="chk-t-download">${esc(T('tm_dl'))}</button><button type="button" class="mi-btn danger block" data-act="chk-t-data-ask">${esc(T('tm_del_data'))}</button></section>`;
    }
    async function download() {
        try {
            const res = await H.rawGet(`/chkt/export?lang=${lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status, message: data.message }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = lang() === 'en' ? 'my-team-time-clock.txt' : 'mi-checador-equipo.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('tm_dl_done'));
        } catch (e) { if (!H.fail(e, true)) H.toast(E(e)); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-chk-t-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/chkt/data', { pin: document.getElementById('mi-chk-t-data-pin').value });
            const inside = S.view === 'checador'; S.modal = null;
            purgeLocal(); reset();
            H.toast(T('tm_del_done'));
            if (inside) S.view = '';
            H.render(); H.reloadMe();
        } catch (e) { if (H.fail(e, true)) return; errEl.textContent = E(e); errEl.hidden = false; }
    }
    const dataModal = () => `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-chk-t-data-form" role="dialog" aria-modal="true"><h2>${esc(T('tm_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tm_del_data_ask'))}</p>
        <div class="mi-field"><label for="mi-chk-t-data-pin">${esc(T('tm_pin'))}</label><input id="mi-chk-t-data-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-chk-t-data-err" role="alert" hidden></p>
        <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tm_cancel'))}</button><button type="submit" class="mi-btn danger" data-act="chk-t-data-do">${esc(T('tm_del_do'))}</button></div></form></div>`;
    // ---- las tarjetas de Servicios (solo para quien NO puede abrir el Checador por la ficha: no tiene el servicio abierto): una por grupo donde checa, y «Tengo un código» ----
    function cards() {
        const c = S.me && S.me.chkt; if (!c || !c.on || c.owner || (S.me.chkp && S.me.chkp.visible)) return '';
        const mem = (c.member || []).map((g) => `<section class="mi-card chk-recv"><h2>${esc(T('tm_card_title', { g: g.name }))}</h2><p class="mi-muted" style="margin:0">${esc(g.paused ? T('tmPaused') : T('tm_card_p'))}</p><button type="button" class="mi-btn" data-act="chk-t-card-open" data-id="${g.id}">${esc(T('tm_open'))}</button></section>`).join('');
        const join = `<section class="mi-card chk-recv"><h2>${esc(T('tm_join_card_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tm_join_card_p'))}</p><button type="button" class="mi-btn ghost" data-act="chk-t-card-join">${esc(T('tm_join'))}</button></section>`;
        return mem + join;
    }
    async function tabClick(tab) {
        if (X.screen === 'owner') { await click('chk-t-owner-tab', { dataset: { tab: tab === 'punch' ? 'today' : tab } }); return; }
        if (X.screen === 'member' && X.mctl) { await X.mctl.go(tab); H.render(); return; }
        await click('chk-t-home');
    }
    function modal(m) {
        if (m.type === 'chk-t-data') return dataModal();
        if (m.type !== 'chk-join') return '';
        if (m.step === 'consent') {
            const pv = m.pv; const sch = pv.schedule;
            const when = sch.defined ? `<p class="mi-muted">${sch.minutes.map((mm, i) => (mm ? `${esc(T(`tm_d${i}`))} ${esc(clock(sch.starts[i]))} · ${esc(min(mm))}` : '')).filter(Boolean).join(' · ')}</p>` : '';
            return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-chk-t-consent" role="dialog" aria-modal="true"><h2>${esc(T('tm_consent_h'))}</h2><p><b>${esc(T('tm_consent_group', { g: pv.group.name }))}</b></p>${when}<p>${esc(T('tm_consent_as', { label: pv.label }))}</p><p>${esc(T('tm_consent_sees'))}</p>
                <ul><li>${esc(T('tm_c1'))}</li><li>${esc(T('tm_c2'))}</li><li>${esc(T('tm_c3'))}</li><li>${esc(T('tm_c4'))}</li><li>${esc(T('tm_c5'))}</li>${pv.photo ? `<li>${esc(T('tm_ph_join_li'))}</li>` : ''}</ul><p>${esc(T('tm_consent_not'))}</p><p class="mi-muted">${esc(T('tm_consent_leave'))}</p><p class="mi-muted">${esc(T('tm_legal'))}</p><p class="mi-err" id="mi-chk-t-err" role="alert" hidden></p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tm_cancel'))}</button><button type="submit" class="mi-btn" data-act="chk-t-consent-do">${esc(T('tm_consent_ok'))}</button></div></form></div>`;
        }
        return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-chk-t-code" role="dialog" aria-modal="true"><h2>${esc(T('tm_join_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tm_join_p'))}</p><div class="mi-field"><label for="mi-chk-t-code-in">${esc(T('tm_join_code'))}</label><input id="mi-chk-t-code-in" name="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" required></div><p class="mi-err" id="mi-chk-t-err" role="alert" hidden></p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tm_cancel'))}</button><button type="submit" class="mi-btn" data-act="chk-t-code-do">${esc(T('tm_join_next'))}</button></div></form></div>`;
    }
    function focus() {
        const m = S.modal; if (!m) return;
        if (m.type === 'chk-join' && m.step !== 'consent') { const el = document.getElementById('mi-chk-t-code-in'); if (el) el.focus(); } else if (m.type === 'chk-t-data') { const el = document.getElementById('mi-chk-t-data-pin'); if (el) el.focus(); }
    }
    function input(event) {
        const t = event.target;
        if (t && t.id === 'mi-chk-t-code-in') { t.value = t.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 9); return true; }
        if (t && t.id === 'mi-chk-t-data-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        return false;
    }
    function reset() { dropFaces(); X.screen = 'home'; X.groups = null; X.gid = 0; X.cfg = null; X.board = null; X.report = null; X.detail = null; X.invite = null; X.msg = null; if (X.mctl) { X.mctl.destroy(); X.mctl = null; } }
    async function enter() { if (!X.groups) { H.render(); await loadGroups(); } H.render(); }
    function goMember(gid) { X.screen = 'member'; X.gid = gid; X.leaveAsk = false; }
    // abre un grupo que dirige, directo en la pantalla pedida ('today' | 'hours' | 'admin'), sin pasar por otra
    async function goOwner(gid, tab) { await click('chk-t-group', { dataset: { id: String(gid), kind: 'owner', tab: tab || 'today' } }); }
    const calClick = async (act, el) => { if (cal) await cal.click(act, el); };
    const calModal = (m) => (cal ? cal.modal(m) : '');
    return { view, calOpen, calClick, calModal, manageView: manageHtml, tabs, curTab, tabClick, afterRender, click, submit, modal, focus, input, reset, enter, isMember, memberCtl, goHome, goMember, goOwner, loadGroups, owner, dataCard, cards, purgeLocal, X };
}
const api = { make, TEXTS, ACTS, boardOrder, boardCounts, rankOf, dayTimeline, diffMin, minDiff, periodOf };
if (typeof module === 'object' && module && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.ChkTeam = api;
})();
