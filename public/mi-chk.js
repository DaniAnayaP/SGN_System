// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CHECADOR (Daniel, 2026-12-22), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiChk, y mi-app.js lo arma con lo que necesita (sin él, la app sigue como siempre).
//   UN solo servicio «Checador» con TRES maneras de usarlo (Daniel, 2026-12-22: «un checador personal y un checador de un empleador» y «un grupo de relación de checadas con ciertas personas»); arriba, un selector «Personal · De mi negocio · Mi equipo»:
//   · PERSONAL: el checador de la persona PARA ELLA SOLA (su jornada, sus lugares, su tiempo extra). Es un servicio de Umbral como Notas o Frases: mes de prueba o contrato y un interruptor global del equipo de SGN (cerrado de fábrica).
//     Sus rutas son /api/public/mi/chkp/* y nadie más ve nada: ni el negocio ni SGN (solo conteos anónimos).
//   · DE MI NEGOCIO: el del negocio donde trabaja, cuando ya ligó su Umbral con su cuenta de empleado. El negocio lo ve en la Web (RH › Checador). Sus rutas son /api/public/mi/chk/<liga>/*.
//   · MI EQUIPO: grupos de checadas que la persona arma con su equipo (aunque su negocio no use SGN), o grupos donde la invitaron a checar (gratis). Vive en chk-team.js (rutas /api/public/mi/chkt/*) y tiene su propio interruptor.
//   Sin una liga con un negocio solo sale lo Personal; con una liga y con el personal abierto salen las dos; con el personal cerrado todo queda como antes (solo el del negocio). Sin parpadeo: lo que está apagado ni se pinta.
//   · La pantalla es ChkMine.js (la misma de la Web y de la App 1) y, para lo personal, chk-personal.js; aquí solo se le dice cómo hablarle al servidor y se pone la barra de abajo: Umbral · Análisis (resultados) · Checar (lo que se captura) · Mis checadas (registros), y «Mi grupo» para quien checa en uno.
//   · Lo que se llena una sola vez (jornada, lugares, empleos, grupos y el nombre para clientes) vive en Cuenta › Mi perfil › Checador (Daniel, 2026-12-23).
//   · Ubicación: solo al checar y al abrir la pantalla DENTRO del turno abierto, con el permiso de la persona; nada en segundo plano. Sin señal, la checada se guarda en el celular con su hora real y se manda sola.
// ---------------------------------------------------------------------------
(function () {
'use strict';
const TXT = {
    es: {
        chk_q_none: 'Hoy no has checado', chk_q_work: 'Estás trabajando · {t}', chk_q_since: 'Entraste a las {h}', chk_q_since_y: 'Entraste ayer a las {h}', chk_q_break: 'En descanso', chk_q_meal: 'En comida', chk_q_from: 'Desde las {h}', chk_q_done: 'Ya saliste · trabajaste {t}', chk_q_done0: 'Ya saliste', chk_q_done_at: 'Saliste a las {h}',
        chk_q_in: 'Checar entrada', chk_q_out: 'Checar salida', chk_q_back: 'Regresé del descanso', chk_q_meal_back: 'Regresé de comer', chk_q_again: 'Checar otra entrada', chk_q_busy: 'Guardando…', chk_q_load: 'Revisando tu día…', chk_q_saved: 'Tu checada quedó guardada.',
        chk_title: 'Checador', chk_tile_sub: 'Checa tu entrada y salida y mira tu tiempo extra', um_hook_checador: 'Checa y mira tu tiempo extra', chk_card_h: 'Checador de tu negocio', chk_card_p: 'Tu negocio te deja checar desde aquí: entrada, descanso y salida.', chk_card_open: 'Abrir el Checador',
        chk_n_nojor: 'Todavía no pones tu jornada. Ponla en Cuenta › Checador › Mi jornada.', chk_n_year: 'Falta tu {y}: marca tus vacaciones y asuetos en Mi jornada.', chk_n_bizshift: '{b} todavía no te pone jornada. Pídesela a Recursos Humanos.', chk_n_update_half: 'Te falta marcar los días de esta quincena en tu jornada de {r}. Márcalos en Cuenta › Checador › Mi jornada.', chk_n_update_month: 'Te falta marcar los días de este mes en tu jornada de {r}. Márcalos en Cuenta › Checador › Mi jornada.',
        chk_nav_umbral: 'Umbral', chk_nav_umbral_aria: 'Volver a Umbral, el menú inicial', chk_nav_sum: 'Análisis', chk_nav_punch: 'Checar', chk_nav_days: 'Mis checadas', chk_nav_stats: 'Análisis', chk_nav_time: 'Tiempo', chk_nav_jor: 'Mi jornada',
        chk_which: 'Tu negocio', chk_loading: 'Cargando…', chk_gone: 'Este servicio no está disponible ahora.',
        chk_mode_aria: 'Qué Checador quieres usar', chk_mode_personal: 'Personal', chk_mode_biz: 'Empleos', chk_mode_team: 'Equipo', chk_mode_jobs: 'Trabajos', chk_sub_jobs: 'Varios clientes en un día: tú marcas y cada cliente ve si sigues ahí.', chk_st_working: 'Trabajando', chk_st_break: 'En descanso', chk_st_left: 'Saliste {t}', chk_st_none: 'Sin checar', chk_st_pend: '{n} por ver', chk_st_in: '{n} en turno', chk_st_open: '1 en curso', chk_st_n: '{n} hoy', chk_st_group: 'Mi grupo', chk_sub_personal: 'Tu cuenta personal: solo tú ves esto.', chk_sub_team: 'Grupos de checadas con las personas de tu equipo.',
        chk_pf_title: 'Checador', chk_pf_intro: 'Lo que se llena una sola vez. Después solo checas.', chk_pf_face: 'Face ID o huella', chk_face_on: 'Activado en este celular', chk_face_off: 'Apagado en este celular', chk_face_h: 'Confirma tus checadas', chk_face_p: 'Al checar, tu celular te pide Face ID o tu huella, y la checada queda como «Confirmada».', chk_face_1: 'SGN nunca ve ni guarda tu cara ni tu huella: eso lo revisa tu celular.', chk_face_2: 'Si falla o lo cancelas, tu checada se guarda igual, sin la marca.', chk_face_3: 'Quien revisa tus horas (tu grupo o tu negocio) ve la marca.', chk_face_4: 'Dice que alguien pudo desbloquear este celular (cara, huella o código), no que seas tú.', chk_face_5: 'Tu celular puede llamarlo «llave de acceso».', chk_face_btn_on: 'Activar en este celular', chk_face_btn_off: 'Quitar de este celular', chk_face_done: 'Listo: al checar te pedirá confirmar.', chk_face_removed: 'Se quitó de este celular.', chk_face_fail: 'No se activó. Inténtalo otra vez.', m_chk_face_on: 'Activa la confirmación con Face ID o huella en este celular.', m_chk_face_on_e: 'La activas y, al marcar tu entrada, miras el celular.', m_chk_face_off: 'Deja de pedir Face ID o huella al checar en este celular.', m_chk_face_off_e: 'Cambias de celular: la quitas del anterior.', chk_pf_jor: 'Mi jornada', chk_pf_jor_s: 'Cuántas horas trabajas cada día', chk_pf_places: 'Mis lugares', chk_pf_places_s: 'Para saber si checas dentro o fuera', chk_pf_loc: 'Mi ubicación', chk_pf_loc_s: 'Ver y cambiar tu permiso', chk_loc_on: 'Permitida', chk_loc_off: 'Apagada', chk_pf_emps: 'Mis empleos y grupos', chk_pf_emps_s: 'Tu código, tus empleos y tus grupos', chk_pf_cname: 'Mi nombre para clientes', chk_pf_cname_s: 'Y quitar clientes de tu lista',
        m_chk_pf_open: 'Abre esa parte de tu Checador, donde se llena una sola vez.', m_chk_pf_open_e: 'Tocas «Mi jornada» para poner tu horario.',
        chk_inv_h: 'Tu Checador personal', chk_inv_p: 'Checa por tu cuenta, pon tu jornada y mira tu tiempo extra. Empieza con tu mes de prueba.', chk_inv_btn: 'Empezar mi mes de prueba',
        chk_data_title: 'Mis datos del Checador personal', chk_data_hint: 'Tu jornada, los días que marcaste en tu año, tus lugares, tus checadas y tus trabajos (clientes y visitas) son solo tuyos. Puedes bajarlos o borrarlos cuando quieras.', chk_data_yo: 'Tienes datos guardados del Checador personal. Puedes bajarlos o borrarlos cuando quieras.',
        chk_dl: 'Descargar mis datos del Checador', chk_del_data: 'Borrar mis datos del Checador', chk_del_data_ask: 'Se borran tu jornada, los días que marcaste, tus lugares, todas tus checadas personales y tus trabajos (clientes, visitas y enlaces). No se puede deshacer. Escribe tu PIN para confirmar.', chk_pin: 'Tu PIN', chk_cancel: 'Cancelar', chk_del_do: 'Sí, borrar todo',
        chk_dl_done: 'Listo, se descargó tu archivo.', chk_del_done: 'Se borraron tus datos del Checador personal.', chk_e_BAD_CREDENTIALS: 'El PIN no es correcto.', chk_e_PIN: 'Escribe tu PIN de 4 a 6 números.', chk_e_LOCKED: 'Demasiados intentos. Espera un momento.',
        m_chk_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_chk_umbral_e: 'Terminas de checar y regresas a Inicio.',
        m_chk_tab: 'Cambia de sección del Checador: Análisis (tus números y gráficas), Checar (marcar, pedir tiempo o corregir) y Mis checadas (tu historial); a veces hay una más (Mi grupo).', m_chk_tab_e: 'Para pasar de ver tus horas a checar.',
        m_chk_tt_open: 'Abre lo de pedir tiempo libre a cambio de tu tiempo extra: tu saldo, el formulario y lo que sigue pendiente.', m_chk_tt_open_e: 'Quieres salir temprano el viernes: tocas «Pedir tiempo libre a cambio».', m_chk_tt_close: 'Cierra lo de pedir tiempo libre sin mandar nada.', m_chk_tt_close_e: 'Solo querías ver tu saldo.',
        m_chk_in: 'Registra tu entrada ahora. Si dejaste la ubicación activa, se guarda dónde estás en ese momento.', m_chk_in_e: 'Llegas, tocas «Entrada» y ves «Entrada registrada».',
        m_chk_out: 'Registra tu salida. La ubicación deja de guardarse. Si todavía te faltan horas del día, primero te pide escribir por qué (en un grupo, esa salida queda «Por autorizar»).', m_chk_out_e: 'Terminas tu turno y tocas «Salida».',
        m_chk_meal: 'Marca que sales a comer. Ese tiempo no cuenta como trabajado; al volver tocas «Regresé de comer».', m_chk_meal_e: 'A las 2 tocas «Comida»; a las 3, «Regresé de comer».',
        m_chk_t_auth: 'Autoriza (o no) una salida antes de tiempo. No cambia sus horas: solo queda escrito qué decidiste, y la persona lo ve.', m_chk_t_auth_e: 'Luis salió 1 hora antes por una cita: lees su observación y tocas «Autorizar».',
        m_chk_break: 'Marca que sales a descanso (o que ya regresaste). Ese tiempo no cuenta como trabajado.', m_chk_break_e: 'Te tomas un café: «Descanso»; al volver, «Regresé del descanso». Para comer usa «Comida».',
        m_chk_undo: 'Si te equivocaste, deshace tu última checada durante los primeros 30 segundos.', m_chk_undo_e: 'Tocaste «Entrada» por error: «Deshacer» y listo.',
        m_chk_privacy: 'Te explica qué se guarda de tu ubicación y quién la ve.', m_chk_privacy_e: 'Antes de aceptar, lees cuándo se guarda y quién la ve.',
        m_chk_loc: 'Permite o quita el permiso de ubicación. Sin permiso sigues pudiendo checar, marcado «Sin ubicación».', m_chk_loc_e: 'Cambias de opinión y quitas el permiso: tu checada ya no guarda dónde estás.',
        m_chk_range: 'Cambia entre ver la semana o el mes.', m_chk_range_e: 'Para ver todo el mes de un vistazo.',
        m_chk_where: 'Te enseña en un dibujo todo el recorrido de ese día (donde checaste). Es tu propia ruta.', m_chk_where_e: 'Revisas que checaste dentro del lugar.',
        m_chk_spot: 'Abre en el mapa el sitio de ese registro.', m_chk_spot_e: 'Tocas el sitio de tu entrada para ver dónde estabas.',
        m_chk_ttsend: 'Manda tu solicitud de tiempo libre a RH, a cambio de tu tiempo extra.', m_chk_ttsend_e: 'Pides el viernes con 2 h de tu saldo.',
        m_chk_ttcancel: 'Cancela una solicitud que todavía no contesta RH.', m_chk_ttcancel_e: 'Cambió tu plan: cancelas la solicitud.', chk_n_bizin: 'En {b}: ¿ya checaste tu entrada?', chk_n_bizout: 'En {b}: ¿ya checaste tu salida?', chk_n_faceno: 'Señalaste una checada de {name}: la foto no coincide.', chk_n_faceme: 'Tu checada del {date} quedó señalada: la foto no coincide.', m_chk_extra: 'Agrega un rato que trabajaste y no checaste. Cuenta cuando lo autoricen (RH en tu trabajo, o quien administra tu grupo).', m_chk_extra_e: 'Te quedaste de 6 a 8 y olvidaste seguir checando.', m_chk_extrasave: 'Manda ese rato para que lo autoricen.', m_chk_extrasave_e: 'Eliges el día, de 6 a 8 y escribes qué hiciste.', m_chk_extracancel: 'Cancela un tiempo extra que todavía no contestan.', m_chk_extracancel_e: 'Te equivocaste de día: lo cancelas.', m_chk_early_go: 'Checa tu salida ahora. Si es antes de tu hora, queda por autorizar.', m_chk_early_go_e: 'Sales 1 hora antes y escribes «cita médica».', m_chk_early_meal: 'No checa la salida: registra que sales a comer.', m_chk_early_meal_e: 'Ibas a comer y tocaste «Salida»: eliges esto.', m_chk_early_stay: 'Cierra el aviso y sigues trabajando.', m_chk_early_stay_e: 'Tocaste «Salida» sin querer.',
        m_chk_sheet: 'Un botón de esta ventana.', m_chk_sheet_e: 'Eliges y la ventana se cierra.',
        m_chk_link: 'Cambia de negocio (si tienes ligado más de uno).', m_chk_link_e: 'Trabajas en dos negocios: eliges con cuál checar.',
        m_chk_mode: 'Cambia entre tu Checador personal, el de tu equipo (grupos), el de tus empleos y «Mis trabajos» (tus clientes). Abajo de cada nombre ves cómo va.', m_chk_mode_e: 'Tocas «Trabajos» para marcar que llegaste con un cliente.',
        m_chk_p_tojor: 'Te lleva a «Mi jornada» para poner cuántas horas trabajas cada día.', m_chk_p_tojor_e: 'Aún no pones tu jornada: tocas aquí y la pones.',
        m_chk_p_placeadd: 'Guarda un lugar con el nombre que escribas y tu ubicación de ahora. Sirve para saber si checaste dentro o fuera. Solo tú lo ves.', m_chk_p_placeadd_e: 'Estás en tu taller: escribes «Taller» y guardas.',
        m_chk_p_placeaddr: 'Escribe o cambia la dirección de ese lugar, para tus pedidos a domicilio.', m_chk_p_placeaddr_e: 'Le pones calle y número a «Casa».', m_chk_p_placeaddrsave: 'Guarda la dirección, cifrada. Solo la ve el negocio al que le pidas a domicilio.', m_chk_p_placeaddrsave_e: 'Escribes la dirección y guardas.', m_chk_p_placeaddrno: 'Cierra sin cambiar la dirección.', m_chk_p_placeaddrno_e: 'Te arrepentiste.',
        m_chk_p_placedel: 'Quita un lugar. Te pregunta antes. Tus checadas viejas se quedan.', m_chk_p_placedel_e: 'Ya no trabajas ahí: tocas «Quitar».',
        m_chk_p_placedelyes: 'Confirma y quita ese lugar.', m_chk_p_placedelyes_e: 'Tocas «Sí, quitar».', m_chk_p_placedelno: 'No quita nada.', m_chk_p_placedelno_e: 'Te arrepentiste: tocas «No».',
        m_chk_p_fxback: 'Cierra la corrección sin guardar y te regresa a donde estabas.', m_chk_p_fxback_e: 'Entraste a ver y no hay que cambiar nada: tocas «Volver».',
        m_chk_p_fxopen: 'Abre el formulario para poner la hora real de una entrada o salida que se te olvidó checar. Lo que ya estaba guardado no se borra.', m_chk_p_fxopen_e: 'Se te olvidó checar tu salida de ayer: tocas «Corregir una checada».',
        m_chk_p_fxsave: 'Guarda la corrección con la hora real y tu motivo. Queda marcada como «Corregida por ti» en Mis checadas.', m_chk_p_fxsave_e: 'Escoges «Ayer · Salida», pones 6:10 p. m., «Se me olvidó» y tocas «Guardar la corrección».',
        m_chk_p_fxcancel: 'Cierra el formulario sin guardar nada.', m_chk_p_fxcancel_e: 'Te arrepentiste: tocas «Cancelar».',
        m_chk_p_fxreason: 'Escoge por qué se corrige: se te olvidó, no tuviste señal u otro motivo (con unas palabras).', m_chk_p_fxreason_e: 'Estabas sin señal: tocas «No tuve señal».',
        m_chk_p_fxdel: 'Pregunta si quieres quitar una corrección tuya. La checada que se puso con ella se anula; queda en tu historial.', m_chk_p_fxdel_e: 'Te equivocaste de hora: tocas «Quitar» y confirmas.',
        m_chk_p_fxdelyes: 'Confirma y quita esa corrección.', m_chk_p_fxdelyes_e: 'Tocas «Sí, quitar».', m_chk_p_fxdelno: 'No quita nada.', m_chk_p_fxdelno_e: 'Te arrepentiste: tocas «No».',
        m_chk_p_askyes: 'Calla la pregunta por 2 horas: sigues trabajando.', m_chk_p_askyes_e: 'Tu turno es largo a propósito: tocas «Sí, sigo trabajando».',
        m_chk_p_askno: 'Deja en «Checar» solo la corrección, lista para que pongas la hora real de tu salida.', m_chk_p_askno_e: 'Ya te fuiste y no checaste: tocas «Ya terminé: poner mi salida».',
        m_chk_p_seeday: 'Cierra el aviso de lo que acabas de checar y te deja ver tu día completo: el anillo, la línea de tiempo y tu semana.', m_chk_p_seeday_e: 'Checaste tu salida y quieres ver cómo quedó tu día.', m_chk_p_wspot: 'Acerca el mapa a ese lugar. Toca otra vez para ver todos.', m_chk_p_wspot_e: 'Tocas «Casa» y el mapa muestra dónde checaste ahí.', m_chk_p_wall: 'Regresa el mapa a todos los lugares de hoy.', m_chk_p_wall_e: 'Después de acercar uno.', m_chk_p_wname: 'Guarda este lugar con ese nombre en «Mis lugares».', m_chk_p_wname_e: 'Tocas «Trabajo» y desde ahora sale así en vez de la calle.', m_chk_p_wother: 'Abre una casilla para escribir otro nombre.', m_chk_p_wother_e: 'Por ejemplo «Gimnasio».', m_chk_p_wsave: 'Guarda el lugar con el nombre que escribiste.', m_chk_p_wsave_e: 'Escribes «Taller» y tocas «Guardar».',
        m_chk_p_xtopen: 'Anota un rato que ya trabajaste y no checaste, por ejemplo horas extra después de tu salida.', m_chk_p_xtopen_e: 'Saliste a las 5, te quedaste hasta las 7 y no lo checaste: tocas «Agregar tiempo extra».',
        m_chk_p_xtday: 'Escoges de qué día es (hoy o hasta 7 días atrás).', m_chk_p_xtday_e: 'Fue ayer: tocas «Ayer».', m_chk_p_xtsave: 'Guarda ese rato, sumado a las horas de ese día. Queda marcado «Agregado por ti».', m_chk_p_xtsave_e: 'Pones de 5:00 a 7:00 y tocas «Guardar tiempo extra».',
        m_chk_p_xtdel: 'Quita un tiempo extra que tú agregaste.', m_chk_p_xtdel_e: 'Te equivocaste de día: tocas «Quitar».', m_chk_p_xtdelyes: 'Confirma y lo quita.', m_chk_p_xtdelyes_e: 'Tocas «Sí, quitar».', m_chk_p_xtdelno: 'No quita nada.', m_chk_p_xtdelno_e: 'Te arrepentiste: tocas «No».',
        m_chk_p_fold: 'Abre o cierra lo de tu ubicación: cómo la cuidamos, el permiso y el aviso de que esta cuenta no es una nómina.', m_chk_p_fold_e: 'Quieres quitar el permiso de ubicación: lo abres y tocas «Quitar permiso».',
        m_chk_download: 'Baja un archivo de texto con tu jornada, los días de tu año, tus lugares, tus checadas personales y tus visitas a clientes.', m_chk_download_e: 'Quieres guardar una copia: tocas y se descarga.',
        m_chk_data_ask: 'Te pide tu PIN y borra tu jornada, los días de tu año, tus lugares, tus checadas personales y tus visitas a clientes. No se puede deshacer.', m_chk_data_ask_e: 'Ya no lo quieres usar: lo borras con tu PIN.',
    },
    en: {
        chk_q_none: 'You have not clocked in today', chk_q_work: 'You are working · {t}', chk_q_since: 'You clocked in at {h}', chk_q_since_y: 'You clocked in yesterday at {h}', chk_q_break: 'On a break', chk_q_meal: 'At your meal', chk_q_from: 'Since {h}', chk_q_done: 'You are done · you worked {t}', chk_q_done0: 'You are done', chk_q_done_at: 'You clocked out at {h}',
        chk_q_in: 'Clock in', chk_q_out: 'Clock out', chk_q_back: 'I am back from break', chk_q_meal_back: 'I am back from my meal', chk_q_again: 'Clock in again', chk_q_busy: 'Saving…', chk_q_load: 'Checking your day…', chk_q_saved: 'Your punch was saved.',
        chk_title: 'Time clock', chk_tile_sub: 'Clock in and out and see your overtime', um_hook_checador: 'Clock and see your overtime', chk_card_h: 'Time clock of your business', chk_card_p: 'Your business lets you clock from here: clock-in, break and clock-out.', chk_card_open: 'Open the time clock',
        chk_n_nojor: 'You have not set your schedule yet. Set it under Account › Time clock › My schedule.', chk_n_year: 'Your {y} is missing: mark your vacation and days off in My schedule.', chk_n_bizshift: '{b} has not set your schedule yet. Ask Human Resources.', chk_n_update_half: 'Your {r} schedule is missing this half month: mark the days under Account › Time clock › My schedule.', chk_n_update_month: 'Your {r} schedule is missing this month: mark the days under Account › Time clock › My schedule.',
        chk_nav_umbral: 'Umbral', chk_nav_umbral_aria: 'Back to Umbral, the main menu', chk_nav_sum: 'Analysis', chk_nav_punch: 'Clock', chk_nav_days: 'My punches', chk_nav_stats: 'Analysis', chk_nav_time: 'Time', chk_nav_jor: 'My schedule',
        chk_which: 'Your business', chk_loading: 'Loading…', chk_gone: 'This service is not available right now.',
        chk_mode_aria: 'Which time clock do you want to use', chk_mode_personal: 'Personal', chk_mode_biz: 'Employers', chk_mode_team: 'Team', chk_mode_jobs: 'Jobs', chk_sub_jobs: 'Several clients in a day: you mark and each client sees whether you are still there.', chk_st_working: 'Working', chk_st_break: 'On break', chk_st_left: 'Left {t}', chk_st_none: 'No punch', chk_st_pend: '{n} to review', chk_st_in: '{n} on shift', chk_st_open: '1 in progress', chk_st_n: '{n} today', chk_st_group: 'My group', chk_sub_team: 'Groups of punches with the people of your team.', chk_sub_personal: 'Your personal account: only you see this.',
        chk_pf_title: 'Time clock', chk_pf_intro: 'What you fill in just once. After that you only clock.', chk_pf_face: 'Face ID or fingerprint', chk_face_on: 'On for this phone', chk_face_off: 'Off for this phone', chk_face_h: 'Confirm your punches', chk_face_p: 'When you clock, your phone asks for Face ID or your fingerprint, and the punch is marked “Confirmed”.', chk_face_1: 'SGN never sees or keeps your face or fingerprint: your phone checks it.', chk_face_2: 'If it fails or you cancel, your punch is still saved, without the mark.', chk_face_3: 'Whoever reviews your hours (your group or your business) sees the mark.', chk_face_4: 'It says someone could unlock this phone (face, fingerprint or code), not that it was you.', chk_face_5: 'Your phone may call it a “passkey”.', chk_face_btn_on: 'Turn on for this phone', chk_face_btn_off: 'Remove from this phone', chk_face_done: 'Done: it will ask you to confirm when you clock.', chk_face_removed: 'Removed from this phone.', chk_face_fail: 'It was not turned on. Try again.', m_chk_face_on: 'Turns on Face ID or fingerprint confirmation on this phone.', m_chk_face_on_e: 'You turn it on and, when you clock in, you look at your phone.', m_chk_face_off: 'Stops asking for Face ID or fingerprint when you clock on this phone.', m_chk_face_off_e: 'You change phones: you remove it from the old one.', chk_pf_jor: 'My schedule', chk_pf_jor_s: 'How many hours you work each day', chk_pf_places: 'My places', chk_pf_places_s: 'To know whether you clock inside or outside', chk_pf_loc: 'My location', chk_pf_loc_s: 'See and change your permission', chk_loc_on: 'Allowed', chk_loc_off: 'Off', chk_pf_emps: 'My jobs and groups', chk_pf_emps_s: 'Your code, your jobs and your groups', chk_pf_cname: 'My name for clients', chk_pf_cname_s: 'And remove clients from your list',
        m_chk_pf_open: 'Opens that part of your time clock, where you fill it in just once.', m_chk_pf_open_e: 'You tap “My schedule” to set your hours.',
        chk_inv_h: 'Your personal time clock', chk_inv_p: 'Clock on your own, set your schedule and see your overtime. Start with your trial month.', chk_inv_btn: 'Start my trial month',
        chk_data_title: 'My personal time clock data', chk_data_hint: 'Your schedule, your places, your punches and your jobs (clients and visits) are only yours. You can download or delete them whenever you want.', chk_data_yo: 'You have personal time clock data saved. You can download or delete it whenever you want.',
        chk_dl: 'Download my time clock data', chk_del_data: 'Delete my time clock data', chk_del_data_ask: 'Your schedule, your places, all your personal punches and your jobs (clients, visits and links) are deleted. It cannot be undone. Write your PIN to confirm.', chk_pin: 'Your PIN', chk_cancel: 'Cancel', chk_del_do: 'Yes, delete everything',
        chk_dl_done: 'Done, your file was downloaded.', chk_del_done: 'Your personal time clock data was deleted.', chk_e_BAD_CREDENTIALS: 'The PIN is not correct.', chk_e_PIN: 'Write your PIN of 4 to 6 digits.', chk_e_LOCKED: 'Too many attempts. Wait a moment.',
        m_chk_umbral: 'Goes back to Umbral, the main menu of the app.', m_chk_umbral_e: 'You finish clocking and return to Home.',
        m_chk_tab: 'Changes the section of the time clock: Analysis (your figures and charts), Clock (punch, ask for time off or correct) and My punches (your history); sometimes there is one more (My group).', m_chk_tab_e: 'To go from seeing your hours to clocking.',
        m_chk_tt_open: 'Opens asking for time off in exchange for your overtime: your balance, the form and what is still pending.', m_chk_tt_open_e: 'You want to leave early on Friday: tap “Ask for time off in exchange”.', m_chk_tt_close: 'Closes the time-off box without sending anything.', m_chk_tt_close_e: 'You only wanted to see your balance.',
        m_chk_in: 'Records your clock-in now. If you allowed location, where you are at that moment is saved.', m_chk_in_e: 'You arrive, tap “Clock in” and see “Clock-in saved”.',
        m_chk_out: 'Records your clock-out. Location stops being saved. If you still have hours left that day, it first asks you to write why (in a group, that clock-out waits for approval).', m_chk_out_e: 'You finish your shift and tap “Clock out”.',
        m_chk_meal: 'Marks that you go to eat. That time does not count as worked; when back, tap “I am back from my meal”.', m_chk_meal_e: 'At 2 you tap “Meal”; at 3, “I am back from my meal”.',
        m_chk_t_auth: 'Approve (or not) an early clock-out. It does not change their hours: it only writes down what you decided, and the person sees it.', m_chk_t_auth_e: 'Luis left 1 hour early for an appointment: you read the note and tap “Approve”.',
        m_chk_break: 'Marks that you go on break (or that you are back). That time does not count as worked.', m_chk_break_e: 'You grab a coffee: “Break”; when back, “I am back from break”. To eat, use “Meal”.',
        m_chk_undo: 'If you made a mistake, undoes your last clock-in during the first 30 seconds.', m_chk_undo_e: 'You tapped “Clock in” by mistake: “Undo” and done.',
        m_chk_privacy: 'Explains what is saved of your location and who sees it.', m_chk_privacy_e: 'Before accepting, you read when it is saved and who sees it.',
        m_chk_loc: 'Allows or removes the location permission. Without it you can still clock, marked “No location”.', m_chk_loc_e: 'You change your mind and remove the permission: your clock-in no longer saves where you are.',
        m_chk_range: 'Switches between the week and the month.', m_chk_range_e: 'To see the whole month at a glance.',
        m_chk_where: 'Shows you in a drawing the whole route of that day (where you clocked). It is your own route.', m_chk_where_e: 'You check that you clocked inside the place.',
        m_chk_spot: 'Opens in the map the place of that record.', m_chk_spot_e: 'You tap the place of your clock-in to see where you were.',
        m_chk_ttsend: 'Sends your time-off request to HR, in exchange for your overtime.', m_chk_ttsend_e: 'You ask for Friday with 2 h of your balance.',
        m_chk_ttcancel: 'Cancels a request HR has not answered yet.', m_chk_ttcancel_e: 'Your plan changed: you cancel the request.', chk_n_bizin: 'At {b}: have you clocked in?', chk_n_bizout: 'At {b}: have you clocked out?', chk_n_faceno: 'You flagged a punch of {name}: the photo does not match.', chk_n_faceme: 'Your punch of {date} was flagged: the photo does not match.', m_chk_extra: 'Adds time you worked and did not clock. It counts once approved (HR at your job, or whoever runs your group).', m_chk_extra_e: 'You stayed from 6 to 8 and forgot to keep clocking.', m_chk_extrasave: 'Sends that time for approval.', m_chk_extrasave_e: 'You pick the day, 6 to 8, and write what you did.', m_chk_extracancel: 'Cancels overtime that has not been answered yet.', m_chk_extracancel_e: 'You picked the wrong day: you cancel it.', m_chk_early_go: 'Clocks you out now. If it is before your time, it waits for approval.', m_chk_early_go_e: 'You leave 1 hour early and write “doctor”.', m_chk_early_meal: 'Does not clock you out: it records that you go to eat.', m_chk_early_meal_e: 'You meant to go eat and tapped “Clock out”: pick this.', m_chk_early_stay: 'Closes the message and you keep working.', m_chk_early_stay_e: 'You tapped “Clock out” by mistake.',
        m_chk_sheet: 'A button of this window.', m_chk_sheet_e: 'You choose and the window closes.',
        m_chk_link: 'Switches business (if you have more than one linked).', m_chk_link_e: 'You work at two businesses: you choose which one to clock with.',
        m_chk_mode: 'Switches between your personal time clock, your team (groups), your employers and your jobs (your clients). Under each name you see how it is going.', m_chk_mode_e: 'You tap “Jobs” to mark that you arrived with a client.',
        m_chk_p_tojor: 'Takes you to “My schedule” to set how many hours you work each day.', m_chk_p_tojor_e: 'You have not set your schedule yet: tap here and set it.',
        m_chk_p_placeadd: 'Saves a place with the name you write and your location right now. It helps to know whether you clocked inside or outside. Only you see it.', m_chk_p_placeadd_e: 'You are at your workshop: write “Workshop” and save.',
        m_chk_p_placeaddr: 'Type or change the address of that place, for your home delivery orders.', m_chk_p_placeaddr_e: 'You add street and number to “Home”.', m_chk_p_placeaddrsave: 'Saves the address, encrypted. Only the business you order delivery from sees it.', m_chk_p_placeaddrsave_e: 'You type the address and save.', m_chk_p_placeaddrno: 'Closes without changing the address.', m_chk_p_placeaddrno_e: 'You changed your mind.',
        m_chk_p_placedel: 'Removes a place. It asks first. Your old punches stay.', m_chk_p_placedel_e: 'You no longer work there: tap “Remove”.',
        m_chk_p_placedelyes: 'Confirms and removes that place.', m_chk_p_placedelyes_e: 'You tap “Yes, remove”.', m_chk_p_placedelno: 'Removes nothing.', m_chk_p_placedelno_e: 'You changed your mind: tap “No”.',
        m_chk_p_fxback: 'Closes the correction without saving and takes you back to where you were.', m_chk_p_fxback_e: 'You came to look and nothing has to change: tap “Back”.',
        m_chk_p_fxopen: 'Opens the form to set the real time of a clock-in or clock-out you forgot. What was already saved is not deleted.', m_chk_p_fxopen_e: 'You forgot to clock out yesterday: tap “Correct a punch”.',
        m_chk_p_fxsave: 'Saves the correction with the real time and your reason. It is marked “Corrected by you” in My punches.', m_chk_p_fxsave_e: 'You choose “Yesterday · Clock out”, set 6:10 PM, “I forgot” and tap “Save the correction”.',
        m_chk_p_fxcancel: 'Closes the form without saving anything.', m_chk_p_fxcancel_e: 'You changed your mind: tap “Cancel”.',
        m_chk_p_fxreason: 'Pick why it is corrected: you forgot, you had no signal or another reason (in a few words).', m_chk_p_fxreason_e: 'You had no signal: tap “I had no signal”.',
        m_chk_p_fxdel: 'Asks whether you want to remove one of your corrections. The punch set with it is cancelled; it stays in your history.', m_chk_p_fxdel_e: 'You got the time wrong: tap “Remove” and confirm.',
        m_chk_p_fxdelyes: 'Confirms and removes that correction.', m_chk_p_fxdelyes_e: 'You tap “Yes, remove”.', m_chk_p_fxdelno: 'Removes nothing.', m_chk_p_fxdelno_e: 'You changed your mind: tap “No”.',
        m_chk_p_askyes: 'Silences the question for 2 hours: you are still working.', m_chk_p_askyes_e: 'Your shift is long on purpose: tap “Yes, I am still working”.',
        m_chk_p_askno: 'Leaves only the correction on the Clock screen, ready for you to set the real time of your clock-out.', m_chk_p_askno_e: 'You left and forgot to clock out: tap “I am done: set my clock-out”.',
        m_chk_p_seeday: 'Closes the notice about what you just clocked and lets you see your whole day: the ring, the timeline and your week.', m_chk_p_seeday_e: 'You clocked out and want to see how your day ended.', m_chk_p_wspot: 'Zooms the map to that place. Tap again to see all of them.', m_chk_p_wspot_e: 'Tap “Home” and the map shows where you punched there.', m_chk_p_wall: 'Takes the map back to all of today’s places.', m_chk_p_wall_e: 'After zooming into one.', m_chk_p_wname: 'Saves this place with that name in “My places”.', m_chk_p_wname_e: 'Tap “Work” and from then on it shows instead of the street.', m_chk_p_wother: 'Opens a box to type another name.', m_chk_p_wother_e: 'For example “Gym”.', m_chk_p_wsave: 'Saves the place with the name you typed.', m_chk_p_wsave_e: 'Type “Workshop” and tap “Save”.',
        m_chk_p_xtopen: 'Write down time you already worked and did not clock, for example overtime after your clock-out.', m_chk_p_xtopen_e: 'You left at 5, stayed until 7 and did not clock it: tap “Add overtime”.',
        m_chk_p_xtday: 'Pick which day it was (today or up to 7 days back).', m_chk_p_xtday_e: 'It was yesterday: tap “Yesterday”.', m_chk_p_xtsave: 'Saves that time, added to the hours of that day. It is marked “Added by you”.', m_chk_p_xtsave_e: 'Set 5:00 to 7:00 and tap “Save overtime”.',
        m_chk_p_xtdel: 'Removes overtime that you added.', m_chk_p_xtdel_e: 'You picked the wrong day: tap “Remove”.', m_chk_p_xtdelyes: 'Confirms and removes it.', m_chk_p_xtdelyes_e: 'You tap “Yes, remove”.', m_chk_p_xtdelno: 'Removes nothing.', m_chk_p_xtdelno_e: 'You changed your mind: tap “No”.',
        m_chk_p_fold: 'Opens or closes what is about your location: how we protect it, the permission and the notice that this account is not a payroll.', m_chk_p_fold_e: 'You want to remove the location permission: open it and tap “Remove permission”.',
        m_chk_download: 'Downloads a text file with your schedule, your places, your personal punches and your client visits.', m_chk_download_e: 'You want a copy: tap and it downloads.',
        m_chk_data_ask: 'Asks for your PIN and deletes your schedule, your places, your personal punches and your client visits. It cannot be undone.', m_chk_data_ask_e: 'You no longer want to use it: delete it with your PIN.',
    },
};
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 3h6"/>');
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const NAV = [['punch', 'chk_nav_punch', svg('<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.5l3 1.8M9 3h6"/>')], ['days', 'chk_nav_days', svg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>')], ['stats', 'chk_nav_stats', svg('<path d="M5 20V10M12 20V4M19 20v-7"/>')], ['time', 'chk_nav_time', svg('<path d="M7 7h11l-3-3M17 17H6l3 3"/>')]];

window.MiChk = function MiChk(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // top: 'sum' = «Análisis» y 'log' = «Mis checadas» (los cuatro registros juntos, chk-home.js); '' = «Checar» del registro elegido arriba. pext = lo personal de «Checar» (para abrirle una corrección)
    const C = { info: null, linkId: 0, ctl: null, pctl: null, pext: null, mode: '', top: '', loading: false, st: null, stAt: 0, addEmp: false, from: null, adminFrom: '', tried: false };
    const person = () => H.person();
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    // lo del negocio (la liga) y lo personal (el resumen que /me trae: solo conteos y si está abierto para ella)
    const me = () => (S.me && S.me.chkp) || null;
    // Mi equipo (chk-team.js): sale SOLO si su interruptor global está abierto (S.me.chkt.on) y el archivo cargó; apagado, ni se pinta
    const TH = Object.assign({}, H, { syncNav: () => syncNav(), openTeam: () => openTeam(), clockChanged: (st) => clockChanged('team', st) });
    const team = window.ChkTeam && typeof window.ChkTeam.make === 'function' ? window.ChkTeam.make(TH) : null;
    const teamOn = () => !!(team && S.me && S.me.chkt && S.me.chkt.on);
    // Mis trabajos (chk-jobs.js): parte del Checador personal (mismo interruptor y misma prueba o contrato)
    const jobs = window.ChkJobs && typeof window.ChkJobs.make === 'function' ? window.ChkJobs.make(H, { backToLog: (m) => backToLog(m) }) : null;
    // Mis empleos (chk-emp.js): agregar el empleo con el QR o el código del negocio; solo con el interruptor del Checador del negocio abierto
    const emp = window.ChkEmp && typeof window.ChkEmp.make === 'function' ? window.ChkEmp.make(H, { open: () => openPf('emps'), added: (id) => added(id), removed: () => removed(), info: () => C.info, setInfo: (info) => { C.info = info; } }) : null;
    const persOn = () => !!(me() && me().on);
    const persAccess = () => !!(me() && me().visible);
    const bizVisible = () => !!(C.info && C.info.on && C.info.links && C.info.links.length);
    const bizOn = () => !!(C.info && C.info.on);
    // «Empleos» sale con un empleo agregado y, para agregar el primero, a quien usa el Checador o viene con un QR
    const bizShown = () => bizVisible() || !!(emp && bizOn() && (persAccess() || C.addEmp));
    const visible = () => persAccess() || bizVisible() || teamOn() || !!(emp && bizOn() && C.addEmp);
    const owns = (view) => view === 'checador';
    const logo = `<span class="mi-svc-logo" style="--svc:#1F6F78;--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;
    const link = () => (C.info && C.info.links ? C.info.links.find((l) => l.id === C.linkId) || C.info.links[0] : null);
    // las maneras de usarlo que ESTA persona tiene a la vista; el selector solo sale con las dos
    const modes = () => { const mine = persOn() && (persAccess() || bizVisible()); const m = []; if (mine) m.push('personal'); if (teamOn()) m.push('team'); if (bizShown()) m.push('biz'); if (mine && jobs) m.push('jobs'); return m; };
    const curMode = () => { const m = modes(); return m.includes(C.mode) ? C.mode : (m[0] || ''); };
    const ctlOf = () => (curMode() === 'personal' ? C.pctl : curMode() === 'team' ? (team ? team.memberCtl() : null) : curMode() === 'jobs' ? null : C.ctl);
    const inJobs = () => curMode() === 'jobs';
    const home = window.ChkHome && typeof window.ChkHome.make === 'function' ? window.ChkHome.make(H, { modes: () => modes(), persAccess: () => persAccess(), links: () => (C.info && C.info.links) || [], top: () => C.top, open: (type, ref, opt) => openType(type, ref, opt) }) : null;
    const report = home && window.ChkReport && typeof window.ChkReport.make === 'function' ? window.ChkReport.make(H, { home: home.report, modes: () => modes(), person: () => person(), paint: () => { if (S.view === 'checador' && !S.modal) H.render(); }, close: () => { H.render(); window.scrollTo(0, 0); } }) : null;
    const jor = window.ChkJor && typeof window.ChkJor.make === 'function' ? window.ChkJor.make(H, { modes: () => modes(), persAccess: () => persAccess(), links: () => (C.info && C.info.links) || [], saved: () => { if (home) home.stale(); dropCtl(); }, openTeam: (gid) => openAdmin(gid) }) : null;
    // ---------- lo del Checador que se llena UNA SOLA VEZ vive en Mi perfil (Daniel, 2026-12-23: «llenar varias cosas en varias pantallas lo hace tedioso y más en un celular») ----------
    const groupMember = () => !!(S.me && S.me.chkt && (S.me.chkt.member || []).length);
    const jorVisible = () => !!(jor && (persAccess() || bizVisible() || groupMember()) && modes().length); // quien solo tiene empleo o solo checa en un grupo también entra: ahí ve su horario y el año que le armaron
    const mineOk = () => persOn() && persAccess();
    const empsOk = () => !!(emp && bizOn()) || teamOn();
    // Face ID o huella (mi-face.js): solo si este celular lo tiene y la persona usa el Checador de alguna manera
    const faceOk = () => !!(window.MiFace && window.MiFace.supported() && (mineOk() || bizVisible() || groupMember()));
    if (window.MiFace) window.MiFace.init((m, p, b) => H.api(m, p, b), (ok) => { if (ok && /^me-pf-(chk|face)$/.test(S.view)) H.render(); });
    const PF = [['jor', jorVisible], ['places', () => mineOk() && !!window.ChkPersonal], ['loc', () => mineOk() && !!window.ChkPersonal], ['emps', empsOk], ['cname', () => !!jobs && mineOk()], ['face', faceOk]];
    const faceView = () => {
        const on = window.MiFace.isOn(); C.facePainted = on;
        const btn = on ? `<button type="button" class="mi-btn ghost" data-act="chk-face-off">${esc(T('chk_face_btn_off'))}</button>` : `<button type="button" class="mi-btn" data-act="chk-face-on">${esc(T('chk_face_btn_on'))}</button>`;
        return `<div class="chk"><section class="mi-card"><h3>${esc(T('chk_face_h'))}</h3><p>${esc(T('chk_face_p'))}</p><ul class="chk-facel">${[1, 2, 3, 4, 5].map((n) => `<li>${esc(T(`chk_face_${n}`))}</li>`).join('')}</ul><p class="mi-muted" role="status"><b>${esc(T(on ? 'chk_face_on' : 'chk_face_off'))}</b></p>${btn}</section></div>`;
    };
    const pfRows = () => PF.filter((r) => r[1]()).map((r) => r[0]);
    const pfVisible = () => visible() && pfRows().length > 0;
    const hasPlaces = () => visible() && pfRows().includes('places'); // su fila vive en el perfil principal, no en la lista del Checador
    const PF_IC = { jor: ICON, loc: svg('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'), places: svg('<path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.4"/>'), emps: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>'), cname: svg('<path d="M3 11.5V4h7.5L21 14.5 13.5 22z"/><circle cx="7.5" cy="8.5" r="1.4"/>'), face: svg('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 9v1.5M15 9v1.5M12 9v4h-1M9 16c1.8 1.3 4.2 1.3 6 0"/>') };
    const CHEV = svg('<path d="M9 6l6 6-6 6"/>');
    let plc = null; // «Mis lugares» y «Mi ubicación»: la misma pieza del Checador personal (chk-personal.js), cada una en su pantalla
    const dropPlc = () => { if (plc) plc.destroy(); plc = null; };
    const dropCtl = () => { if (C.ctl) C.ctl.destroy(); C.ctl = null; if (C.pctl) C.pctl.destroy(); C.pctl = null; C.pext = null; };
    // part: 'chk' (la lista) | 'jor' | 'places' | 'emps' | 'cname'. Se recuerda de dónde vino para regresar ahí
    function openPf(part, type) {
        const p = part || 'chk';
        if (p !== 'chk' && !pfRows().includes(p)) return;
        if (p === 'chk' && !/^me-pf-/.test(S.view)) C.listAcct = S.tab === 'me' && !S.view; // abierta desde Cuenta: su «‹ Atrás» regresa a Cuenta
        if (S.view === 'me-pf-chk' || !/^me-pf-(jor|places|loc|emps|cname|face)$/.test(S.view)) C.from = { view: S.view, tab: S.tab };
        dropPlc(); if (jor) jor.drop(); C.tried = false; C.locOn = undefined;
        if (p === 'jor') jor.enter(type);
        S.modal = null; H.openMe(`me-pf-${p}`);
    }
    function backPf() {
        if (jor) jor.drop(); dropPlc();
        const from = C.from || {}; C.from = null;
        if (S.view === 'me-pf-chk') { H.openMe(C.listAcct ? '' : 'me-profile'); return; }
        if (from.tab === 'me' && (!from.view || from.view === 'me-profile' || from.view === 'me-privacy')) { H.openMe(from.view || ''); return; } // abierta desde Cuenta, Mi perfil o Privacidad: regresa ahí
        if (from.view === 'checador') { S.view = 'checador'; S.tab = from.tab; C.stAt = 0; if (home) home.stale(); dropCtl(); H.render(); window.scrollTo(0, 0); return; }
        if (!from.view && from.tab && from.tab !== 'me') { S.view = ''; S.tab = from.tab; H.render(); window.scrollTo(0, 0); return; }
        H.openMe('me-pf-chk');
    }
    // la fila de «Mi ubicación» dice cómo está el permiso (se pregunta una vez al entrar a la lista)
    const locStopped = () => { try { return localStorage.getItem(`chk.noloc.${phoneKey()}.personal`) === '1'; } catch { return false; } };
    async function loadLoc() {
        if (C.locBusy) return; C.locBusy = true;
        try { const st = await H.api('GET', `/chkp/state?lang=${H.lang()}`); C.locOn = !!st.consent && !locStopped(); } catch { C.locOn = null; }
        C.locBusy = false; if (S.view === 'me-pf-chk' || S.view === 'me-privacy') H.render();
    }
    // Privacidad (mi-priv.js): si hay fila de «Mi ubicación» y cómo está el permiso (true, false o todavía sin saber)
    const hasLoc = () => visible() && pfRows().includes('loc');
    const locState = () => { if (C.locOn === undefined) loadLoc(); return C.locOn; };
    const pfSub = (id) => { if (id === 'face') return T(window.MiFace.isOn() ? 'chk_face_on' : 'chk_face_off'); if (id !== 'loc') return T(`chk_pf_${id}_s`); if (C.locOn === undefined) loadLoc(); return C.locOn === true ? T('chk_loc_on') : C.locOn === false ? T('chk_loc_off') : T('chk_pf_loc_s'); };
    const pfList = () => `<p class="mi-muted" style="margin:0">${esc(T('chk_pf_intro'))}</p><div class="mi-wl">${pfRows().filter((id) => id !== 'places').map((id) => `<button type="button" class="mi-wr pf-part" data-act="chk-pf-open" data-part="${id}"><i class="mi-wi" aria-hidden="true">${PF_IC[id]}</i><span class="mi-wt"><b>${esc(T(`chk_pf_${id}`))}</b><small>${esc(pfSub(id))}</small></span><i class="mi-chv" aria-hidden="true">${CHEV}</i></button>`).join('')}</div>`;
    function empsView() {
        const work = emp && bizOn() ? emp.screen(C.info) : '';
        return `<div class="chk chkt">${work}${team && teamOn() ? team.manageView() : ''}</div>`;
    }
    function pfView(p) {
        if (p === 'chk') return pfList();
        if (p === 'jor') return jor ? jor.view() : '';
        if (p === 'places' || p === 'loc') return '<div id="chk-places-host" class="chk-main"></div>';
        if (p === 'emps') return empsView();
        if (p === 'face') return faceOk() ? faceView() : '';
        return p === 'cname' && jobs ? jobs.nameView() : '';
    }
    // después de cada pintada de una de esas pantallas
    function pfAfter() {
        const p = S.view.slice('me-pf-'.length);
        if (p === 'jor') { if (jor) jor.afterRender(); return; }
        if (p === 'places' || p === 'loc') {
            const host = document.getElementById('chk-places-host'); if (!host || !window.ChkMine || !window.ChkPersonal) return;
            if (!plc) { plc = window.ChkMine.mount(host, { ...personalAdapter(p), noOpenPing: true }); plc.go('time'); } else plc.attach(host);
            return;
        }
        if (p === 'emps') {
            if (!C.info && !C.tried) { C.tried = true; load().then(() => H.render()); }
            if (emp) emp.afterRender(); // «Mi código»: se pide y va cambiando mientras está a la vista
            if (team && teamOn() && !team.X.groups && !team.X.loading && !team.X.err) team.loadGroups().then(() => H.render());
            return;
        }
        if (p === 'cname' && jobs) jobs.prime();
        // se pide el reto antes de que toque el botón; si cambia lo que se sabe (activado o no), se vuelve a pintar
        if (p === 'face' && window.MiFace) window.MiFace.prepare().then(() => { if (S.view === 'me-pf-face' && window.MiFace.isOn() !== C.facePainted) H.render(); });
    }
    // «Administrar grupo» (personas y reglas): desde «Hoy», desde Mi perfil o desde «Mi jornada»; al volver se regresa ahí
    async function openAdmin(gid) {
        if (!team || !gid) return;
        C.adminFrom = /^me-pf-(jor|emps)$/.test(S.view) ? S.view.slice('me-pf-'.length) : '';
        if (jor) jor.drop();
        S.view = 'checador'; S.modal = null; C.top = ''; C.mode = 'team'; C.stAt = 0;
        await team.goOwner(gid, 'admin'); window.scrollTo(0, 0);
    }
    // de «Análisis» o «Mis checadas» a «Checar» de un registro. opt = lo único que hay que dejar abierto ahí: { fix } o { unfix } (mi checador), { ask } (mi empleo), { visit } (un trabajo)
    async function openType(type, ref, opt) {
        // sin empleo o sin grupo todavía: eso se agrega una sola vez, en Mi perfil
        if (type === 'biz' && emp && bizOn() && !((C.info && C.info.links) || []).length) { openPf('emps'); return; }
        if (type === 'team' && team) { await team.enter(); const g = team.X.groups; if (g && !g.member.length && !g.owned.length) { openPf('emps'); return; } }
        S.view = 'checador'; S.modal = null; C.top = ''; C.mode = type; C.stAt = 0;
        if (C.pext) C.pext.focus(opt);
        if (type === 'jobs') { if (jobs) jobs.focusVisit(opt && opt.visit); H.render(); window.scrollTo(0, 0); return; }
        if (type === 'team') {
            if (!team) return;
            const g = team.X.groups || {}; const id = Number(ref) || 0;
            if ((g.member || []).some((x) => x.id === id)) team.goMember(id); else if ((g.owned || []).some((x) => x.id === id)) { await team.goOwner(id, opt && opt.hours ? 'hours' : 'today'); window.scrollTo(0, 0); return; } else team.goHome();
            H.render();
            const ctl = team.isMember() ? team.memberCtl() : null; if (ctl) { await ctl.go('punch'); H.render(); }
            return;
        }
        if (type === 'biz' && ref && C.info && C.info.links.some((l) => String(l.id) === String(ref))) { const id = C.info.links.find((l) => String(l.id) === String(ref)).id; if (id !== C.linkId) { C.linkId = id; if (C.ctl) C.ctl.destroy(); C.ctl = null; } }
        H.render();
        if (type === 'personal' && C.pext) C.pext.focus(opt); // la primera vez se arma al pintar: se le pide ya armado
        window.scrollTo(0, 0);
        const ctl = ctlOf(); if (ctl) { await ctl.go('punch'); if (opt && opt.ask && ctl.ask) ctl.ask(); H.render(); }
    }
    // al terminar lo que se abrió desde «Mis checadas»
    function backToLog(message) { C.top = 'log'; if (home) home.stale(); H.render(); window.scrollTo(0, 0); if (message) H.toast(message); }

    // ---- el selector con su estado: «Personal · Equipo · Empleos · Trabajos» y abajo de cada uno cómo va (se pide aparte; solo cambia esas letras) ----
    const MODE_KEY = { personal: 'chk_mode_personal', team: 'chk_mode_team', biz: 'chk_mode_biz', jobs: 'chk_mode_jobs' };
    const jobsSt = (o) => (o.open ? T('chk_st_open') : o.today ? T('chk_st_n', { n: o.today }) : '');
    // lo de «Trabajos» sale de lo que ya hay en el celular (así también es cierto sin señal)
    const stText = () => { const st = Object.assign({ personal: '', team: '', biz: '', jobs: '' }, C.st || {}); const j = jobs && jobs.summary(); if (j) st.jobs = jobsSt(j); return st; };
    function selector(m, mode) {
        if (m.length < 2) return '';
        const st = stText();
        return `<div class="chk-links-mode chk-modebar" role="group" aria-label="${esc(T('chk_mode_aria'))}">${m.map((x) => `<button type="button" class="chk-modebar-b" data-act="chk-mode" data-mode="${x}" aria-pressed="${x === mode}"><b>${esc(T(MODE_KEY[x]))}</b><span data-st="${x}">${esc(st[x])}</span></button>`).join('')}</div>`;
    }
    function clockState(o) {
        if (!o) return '';
        if (o.open) return T(o.onBreak ? 'chk_st_break' : 'chk_st_working');
        const last = o.last || (o.punches && o.punches[o.punches.length - 1]);
        return last && last.kind === 'out' ? T('chk_st_left', { t: t12(last.time) }) : T('chk_st_none');
    }
    // la hora igual que en la pantalla («8:06 p.m.», no «20:06»); lo que ya viene escrito así se deja
    const t12 = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? new Date(Date.UTC(2000, 0, 1, Number(m[1]), Number(m[2]))).toLocaleTimeString(H.lang() === 'en' ? 'en-US' : 'es-MX', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }) : String(s || ''); };
    function paintBar(st) { document.querySelectorAll('.chk-modebar [data-st]').forEach((el) => { el.textContent = st[el.dataset.st] || ''; }); }
    // la pestaña de arriba dice lo mismo que la pantalla en cuanto algo cambia (antes seguía en «Sin checar» hasta recargar). C.live = lo cambiado mientras loadBar preguntaba: gana sobre lo que conteste
    function clockChanged(m, o) {
        if (m === 'team') { const sig = `${!!o.open}|${!!o.onBreak}`; const was = C.teamSig; C.teamSig = sig; if (was !== undefined && was !== sig) loadBar(); return; } // en «Equipo» cuenta a su gente: se vuelve a preguntar
        const v = clockState(o); C.live = Object.assign({}, C.live, { [m]: v }); C.st = Object.assign(stText(), { [m]: v }); paintBar(C.st);
    }
    async function loadBar() {
        C.stAt = Date.now(); C.live = {};
        const m = modes(); if (m.length < 2) return;
        const tz = -new Date().getTimezoneOffset(); const get = async (path) => { try { return await H.api('GET', path); } catch { return null; } };
        const st = stText();
        if (m.includes('personal') && persAccess()) { const o = await get(`/chkp/state?tz=${tz}`); if (o) st.personal = clockState(o); }
        if (m.includes('jobs') && persAccess() && !jobs.summary()) { const o = await get(`/chkw/state?tz=${tz}`); if (o) st.jobs = jobsSt({ open: !!o.open, today: (o.visits || []).length }); }
        if (m.includes('biz')) { const l = link(); const o = l ? await get(`/chk/${encodeURIComponent(l.id)}/state?tz=${tz}`) : null; if (o) st.biz = clockState(o); }
        if (m.includes('team')) {
            const g = await get('/chkt/groups');
            if (g && g.owned && g.owned.length) {
                let pend = 0; let on = 0;
                for (const x of g.owned.slice(0, 3)) { const b = await get(`/chkt/groups/${encodeURIComponent(x.id)}/today?tz=${tz}`); pend += ((b && b.early) || []).length; on += Number(b && b.summary && b.summary.in) || 0; }
                st.team = pend ? T('chk_st_pend', { n: pend }) : T('chk_st_in', { n: on });
            } else st.team = g && g.member && g.member.length ? T('chk_st_group') : '';
        }
        C.st = Object.assign(st, C.live);
        paintBar(C.st);
    }

    async function load() {
        if (C.loading) return; C.loading = true;
        try { C.info = await H.api('GET', `/chk?lang=${H.lang()}`); } catch (e) { C.info = null; }
        C.loading = false;
    }
    function afterMe() {
        load().then(() => {
            if (emp && bizOn() && S.view !== 'wizard' && emp.askPending(C.info)) return; // un negocio pidió agregarla: se le enseña la solicitud
            if ((S.tab === 'home' || S.tab === 'services') && !S.view && !S.modal) H.render(); else if (S.view === 'checador' && !visible()) H.render();
        });
    }
    // se agregó o se quitó un empleo: se vuelve a preguntar y se pinta el que toque
    async function added(id) { await load(); C.linkId = id; C.top = ''; C.mode = 'biz'; C.addEmp = true; C.stAt = 0; if (C.ctl) C.ctl.destroy(); C.ctl = null; H.render(); }
    async function removed() { await load(); C.linkId = C.info && C.info.links.length ? C.info.links[0].id : 0; C.top = ''; C.mode = 'biz'; C.addEmp = true; C.stAt = 0; if (C.ctl) C.ctl.destroy(); C.ctl = null; H.render(); }
    function reset() { quickReset(); if (C.ctl) C.ctl.destroy(); if (C.pctl) C.pctl.destroy(); if (team) team.reset(); if (jobs) jobs.reset(); if (home) home.reset(); if (jor) jor.reset(); if (emp) emp.reset(); C.locOn = undefined; dropPlc(); C.from = null; C.adminFrom = ''; C.top = ''; C.ctl = null; C.pctl = null; C.pext = null; C.info = null; C.linkId = 0; C.mode = ''; C.st = null; C.live = {}; C.teamSig = undefined; C.stAt = 0; C.addEmp = false; }
    function purgeLocal() { if (team) team.reset(); try { Object.keys(localStorage).filter((k) => k.startsWith('chk.')).forEach((k) => localStorage.removeItem(k)); } catch { /* sin acceso */ } reset(); }

    // La tarjeta del negocio en Servicios: con el servicio abierto y una liga, y solo si la persona NO tiene el Checador personal a la vista (si lo tiene, su tarjeta «Checador» de la lista abre el selector con las dos)
    function receiveCard() {
        const teamCards = team && teamOn() ? team.cards() : ''; // «Checador de {grupo}» y «Tengo un código» para quien no tiene el servicio abierto
        if (!bizVisible() && !persAccess() && emp && bizOn()) return teamCards + emp.card();
        if (!bizVisible() || persAccess()) return teamCards;
        return teamCards + `<section class="mi-card chk-recv"><h2>${esc(T('chk_card_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('chk_card_p'))}</p><button type="button" class="mi-btn" data-act="chk-open">${esc(T('chk_card_open'))}</button></section>`;
    }
    function open() {
        if (!visible()) return;
        S.view = 'checador'; S.modal = null; C.stAt = 0;
        if (C.info && C.info.links && C.info.links.length && (!C.linkId || !C.info.links.some((l) => l.id === C.linkId))) C.linkId = C.info.links[0].id;
        if (C.ctl) C.ctl.destroy(); C.ctl = null; // el del negocio se vuelve a armar con la liga de ahora
        if (!modes().includes(C.mode)) C.mode = persAccess() ? 'personal' : bizShown() ? 'biz' : 'team';
        C.top = home && navigator.onLine !== false ? 'sum' : ''; if (home) home.stale();
        H.render();
    }
    // Desde una tarjeta «Checador de {grupo}» o al unirse: abre el Checador directo en «Mi equipo»
    function openTeam() { if (!teamOn()) return; S.view = 'checador'; S.modal = null; C.mode = 'team'; C.top = ''; H.render(); }
    function leave() { S.view = ''; S.modal = null; dropPlc(); if (report) report.close(); if (team) team.reset(); if (jobs) jobs.reset(); C.stAt = 0; if (C.ctl) C.ctl.destroy(); C.ctl = null; if (C.pctl) C.pctl.destroy(); C.pctl = null; C.pext = null; H.goUmbral(); }

    function view() {
        const mode = curMode(); const m = modes();
        if (!visible() && !m.length) return `<main class="mi-main chk-main"><p class="mi-muted" role="status">${esc(T('chk_gone'))}</p></main>`;
        if (report && report.isOpen()) return `<main class="mi-main chk-main">${report.view()}</main>`;
        if (C.top && home) return `<main class="mi-main chk-main"><h1 class="mi-sr">${esc(T('chk_title'))}</h1>${C.top === 'log' ? home.logView() : home.sumView()}</main>`;
        const sel = selector(m, mode);
        const invite = () => `<section class="mi-card"><h2>${esc(T('chk_inv_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('chk_inv_p'))}</p><button type="button" class="mi-btn" data-act="um-try" data-svc="checador">${esc(T('chk_inv_btn'))}</button></section>`;
        if (mode === 'jobs') return `<main class="mi-main chk-main"><h1 class="mi-sr">${esc(T('chk_title'))}</h1>${sel}<p class="mi-muted" style="margin:0 0 .5rem">${esc(T('chk_sub_jobs'))}</p>${persAccess() ? jobs.view() : invite()}</main>`;
        if (mode === 'team' && team) return `<main class="mi-main chk-main"><h1 class="mi-sr">${esc(T('chk_title'))}</h1>${sel}<p class="mi-muted" style="margin:0 0 .5rem">${esc(T('chk_sub_team'))}</p>${team.view()}</main>`;
        if (mode === 'personal') {
            const body = persAccess() && window.ChkPersonal ? '<div id="chk-host"></div>' : invite();
            return `<main class="mi-main chk-main"><h1 class="mi-sr">${esc(T('chk_title'))}</h1>${sel}<p class="mi-muted" style="margin:0 0 .5rem">${esc(T('chk_sub_personal'))}</p>${body}</main>`;
        }
        const l = link();
        if (!l && emp && bizOn()) return `<main class="mi-main chk-main"><h1 class="mi-sr">${esc(T('chk_title'))}</h1>${sel}${emp.pointer()}</main>`;
        if (!l) return `<main class="mi-main chk-main"><p class="mi-muted" role="status">${esc(T('chk_gone'))}</p></main>`;
        const links = C.info.links;
        const chips = links.length > 1 ? `<div class="chk-links" role="group" aria-label="${esc(T('chk_which'))}">${links.map((x) => `<button type="button" class="mi-btn ${x.id === l.id ? '' : 'ghost '}small" data-act="chk-link" data-id="${esc(x.id)}">${esc(x.business)}</button>`).join('')}</div>` : '';
        return `<main class="mi-main chk-main"><h1 class="mi-sr">${esc(T('chk_title'))}</h1>${sel}<p class="mi-muted" style="margin:0 0 .5rem">${esc(l.business)}</p>${chips}<div id="chk-host"></div></main>`;
    }
    // qué botón de abajo va marcado: «Análisis», «Checar» o «Mis checadas»
    function curItem() {
        if (C.top) return C.top === 'log' ? 'log' : 'sum';
        if (team && curMode() === 'team' && team.X.screen === 'owner') return team.X.otab === 'hours' ? 'sum' : 'punch'; // las horas de su gente se abren desde «Análisis»
        const ctl = ctlOf(); const tab = inJobs() ? jobs.curTab() : curMode() === 'team' && team ? team.curTab() : ctl ? ctl.tab() : 'punch';
        return tab === 'days' || tab === 'visits' ? 'log' : tab === 'stats' ? 'sum' : tab === 'today' || tab === 'home' ? 'punch' : tab;
    }
    // la barra de abajo sigue a la sección que se ve (también cuando la pantalla cambia sola de sección, p. ej. «Poner mi jornada»)
    function syncNav() {
        const cur = curItem();
        document.querySelectorAll('.chk-nav [data-tab]').forEach((b) => { if (b.dataset.tab === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    }
    function personalAdapter(section) {
        const P = window.ChkPersonal;
        return {
            confirm: window.MiFace ? window.MiFace.confirm : null, changed: (st) => clockChanged('personal', st),
            lang: () => H.lang(), scope: `${phoneKey()}.personal`, ownNav: false, helpActs: true, tiles: true, toast: (m) => H.toast(m), texts: P.TEXTS, tabs: P.TABS, rangeOf: P.rangeOf, ext: P.make({ openJornada: () => openPf('jor', 'personal'), backToLog: (m) => backToLog(m), scope: `${phoneKey()}.personal`, section, where: { api: (...a) => H.api(...a), daysPath: (q) => `/chkp/days?${q}`, lang: () => H.lang(), toast: (m) => H.toast(m), fail: (e, x) => H.fail(e, x) } }), afterDraw: () => syncNav(),
            queueOnAuth: true, // SESIÓN ÚNICA: una checada con la sesión ya cerrada se guarda en este celular y se manda al volver a entrar (ver ChkMine.js)
            api: async (method, sub, body) => {
                try { const json = await H.api(method, `/chkp${sub}`, body); return { status: 200, json }; } catch (e) {
                    if (e && e.code === 'UNAUTHENTICATED') setTimeout(() => H.fail(e, true), 0); // la sesión ya no vale (p. ej. otro aparato entró con la cuenta): se enseña la pantalla de entrar, DESPUÉS de que la checada quede guardada
                    return { status: e && e.status ? e.status : 0, json: e || {}, net: !!(e && e.code === 'OFFLINE') };
                }
            },
        };
    }
    function afterRender() {
        if (report && report.isOpen()) { report.afterRender(); return; }
        if (C.top && home) { home.afterRender(); return; }
        if (Date.now() - C.stAt > 20000) loadBar();
        if (window.MiFace) window.MiFace.prepare(); // el reto de Face ID o huella, listo antes de que toque «Entrada» (se vuelve a pedir cada 20 min)
        if (inJobs()) { if (persAccess()) jobs.afterRender(); return; }
        if (curMode() === 'team') { if (team) team.afterRender(); return; }
        const host = document.getElementById('chk-host'); if (!host || !window.ChkMine) return;
        if (curMode() === 'personal') {
            if (!window.ChkPersonal) return;
            if (!C.pctl) { const ad = personalAdapter(); C.pext = ad.ext; C.pctl = window.ChkMine.mount(host, ad); } else C.pctl.attach(host);
            return;
        }
        const l = link(); if (!l) return;
        if (!C.ctl) {
            const base = `/chk/${encodeURIComponent(l.id)}`;
            C.ctl = window.ChkMine.mount(host, {
                confirm: window.MiFace ? window.MiFace.confirm : null, changed: (st) => clockChanged('biz', st),
                lang: () => H.lang(), scope: `${phoneKey()}.${l.id}`, ownNav: false, helpActs: true, tiles: true, toast: (m) => H.toast(m), afterDraw: () => syncNav(),
                askInPunch: true, texts: { es: { ttSent: 'Solicitud enviada. La ves en Mis checadas.' }, en: { ttSent: 'Request sent. You see it in My punches.' } }, // «Pedir tiempo libre» es un botón de «Checar» (Daniel, 2026-12-23)
                api: async (method, sub, body) => {
                    try { const json = await H.api(method, `${base}${sub}`, body); return { status: 200, json }; } catch (e) { return { status: e && e.status ? e.status : 0, json: e || {}, net: !!(e && e.code === 'OFFLINE') }; }
                },
            });
        } else C.ctl.attach(host);
    }
    function nav() {
        const mode = curMode(); const cur = curItem();
        const items = [...(home ? [['sum', 'chk_nav_sum', NAV[2][2]]] : []), ['punch', 'chk_nav_punch', NAV[0][2]], ...(home ? [['log', 'chk_nav_days', NAV[1][2]]] : [])];
        // y la propia de quien checa en un grupo: «Mi grupo»
        const extra = !C.top && mode === 'team' && team && team.X.screen === 'member' ? team.tabs().find((t) => t[0] === 'time') : null;
        if (extra) items.push(extra);
        const tabs = items.map(([id, key, icon]) => `<button type="button" class="mi-tab" data-act="chk-tab" data-tab="${id}"${cur === id ? ' aria-current="page"' : ''}><span class="mi-ti">${icon}</span><span>${esc(T(key))}</span></button>`).join('');
        return `<nav class="mi-nav chk-nav" aria-label="${esc(T('chk_title'))}"><div class="mi-nav-in n${items.length + 1}"><button type="button" class="mi-tab mi-umb chk-umbral" data-act="chk-umbral" aria-label="${esc(T('chk_nav_umbral_aria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('chk_nav_umbral'))}</span></button>${tabs}</div></nav>`;
    }
    async function tabTo(tab) {
        if (report && report.isOpen()) { report.close(); if (C.top === tab) { H.render(); window.scrollTo(0, 0); return; } }
        if (C.pext) C.pext.focus(null);
        if (jobs) jobs.focusVisit(null);
        if (tab === 'sum' || tab === 'log') { C.top = tab; if (home) home.stale(); H.render(); window.scrollTo(0, 0); return; }
        const wasTop = !!C.top; C.top = '';
        // si en «Análisis» o «Mis checadas» hay un registro filtrado, «Checar» abre ese
        if (wasTop && tab === 'punch' && home) { const f = home.filter(); if (f !== 'all' && modes().includes(f)) C.mode = f; }
        if (wasTop) H.render();
        if (inJobs()) { await jobs.tabClick(); return; }
        if (curMode() === 'team' && team) {
            if (team.X.screen === 'home') { H.render(); return; }
            await team.tabClick(tab); return;
        }
        const ctl = ctlOf(); if (ctl) { await ctl.go(tab); H.render(); } else H.render();
    }

    // ---- «Mis datos del Checador personal»: solo si hay algo guardado (aunque el servicio esté cerrado); descargar y borrar siempre se pueden ----
    function dataCard() {
        const c = me(); const tcard = team ? team.dataCard() : ''; if (!c || !c.hasData) return tcard;
        return tcard + `<section class="mi-card" id="mi-chk-mydata"><h2>${esc(T('chk_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(c.visible ? T('chk_data_hint') : T('chk_data_yo'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="chk-download">${esc(T('chk_dl'))}</button><button type="button" class="mi-btn danger block" data-act="chk-data-ask">${esc(T('chk_del_data'))}</button></section>`;
    }
    const err = (e) => { const k = `chk_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    function modal(m) {
        if (m.type === 'chk-join' || m.type === 'chk-t-data') return team ? team.modal(m) : '';
        if (/^chk-w-/.test(m.type)) return jobs ? jobs.modal(m) : '';
        if (/^chk-r-/.test(m.type)) return report && report.isOpen() ? report.modal(m) : '';
        if (/^chk-y-/.test(m.type)) return team && team.calOpen() ? team.calModal(m) : jor ? jor.modal(m) : '';
        if (/^chk-e-/.test(m.type)) return emp ? emp.modal(m) : '';
        if (m.type !== 'chk-data') return '';
        return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-chk-data-form" role="dialog" aria-modal="true"><h2>${esc(T('chk_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('chk_del_data_ask'))}</p>
            <div class="mi-field"><label for="mi-chk-data-pin">${esc(T('chk_pin'))}</label><input id="mi-chk-data-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-chk-data-err" role="alert" hidden></p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('chk_cancel'))}</button><button type="submit" class="mi-btn danger">${esc(T('chk_del_do'))}</button></div></form></div>`;
    }
    function focus() { if (team) team.focus(); const m = S.modal; if (m && m.type === 'chk-data') { const el = document.getElementById('mi-chk-data-pin'); if (el) el.focus(); } }
    async function download() {
        try {
            const res = await H.rawGet(`/chkp/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-time-clock.txt' : 'mi-checador.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('chk_dl_done'));
        } catch (e) { if (!H.fail(e, true)) H.toast(err(e)); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-chk-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/chkp/data', { pin: document.getElementById('mi-chk-data-pin').value });
            const inside = S.view === 'checador';
            S.modal = null;
            try { Object.keys(localStorage).filter((k) => k.startsWith('chk.') && k.endsWith('.personal')).forEach((k) => localStorage.removeItem(k)); } catch { /* sin acceso */ }
            if (C.pctl) C.pctl.destroy(); C.pctl = null;
            H.toast(T('chk_del_done'));
            if (inside) S.view = '';
            H.render(); H.reloadMe();
        } catch (e) { if (H.fail(e, true)) return; errEl.textContent = err(e); errEl.hidden = false; }
    }
    function submit(form) { if (jobs && /^mi-chk-w-/.test(form.id)) { jobs.submit(form); return; } if (team && /^mi-chk-t-/.test(form.id)) { team.submit(form); return; } if (form.id === 'mi-chk-data-form') submitData(); }
    function input(event) {
        const t = event.target; if (!t || !t.id) return false;
        if (team && team.input(event)) return true;
        if (jobs && jobs.input(event)) return true;
        if (t.id === 'mi-chk-data-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        return false;
    }

    async function click(act, el) {
        if (act === 'chk-pf-open') { openPf(el.dataset.part); return; }
        if (act === 'chk-face-on') {
            try { H.toast(T(await window.MiFace.activate((person() && (person().nickname || person().name)) || 'Umbral') ? 'chk_face_done' : 'chk_face_fail')); } catch { H.toast(T('chk_face_fail')); }
            H.render(); return;
        }
        if (act === 'chk-face-off') {
            try { await window.MiFace.deactivate(); H.toast(T('chk_face_removed')); } catch (e) { if (!H.fail(e, true)) H.toast(H.errText(e)); }
            H.render(); return;
        }
        if (act === 'chk-t-admin') { await openAdmin(Number(el.dataset.id)); return; }
        if (act === 'chk-t-admin-back' && team) {
            const to = C.adminFrom; C.adminFrom = '';
            if (to) { team.goHome(); openPf(to); C.from = { view: 'me-pf-chk', tab: 'me' }; } else await team.tabClick('punch');
            window.scrollTo(0, 0); return;
        }
        if (act === 'chk-t-hours-back' && team) { team.goHome(); C.top = 'sum'; if (home) home.stale(); H.render(); window.scrollTo(0, 0); return; }
        if (act === 'chk-t-group' && (S.view !== 'checador' || (el && el.dataset && el.dataset.from === 'bell'))) { S.view = 'checador'; S.modal = null; C.top = ''; C.mode = 'team'; C.stAt = 0; } // abrirlo desde Mi perfil lleva al Checador
        if (/^chk-t-/.test(act) && team) { await team.click(act, el); return; }
        if (/^chk-w-/.test(act) && jobs) { await jobs.click(act, el); C.stAt = 0; return; }
        if (/^chk-e-/.test(act) && emp) { await emp.click(act, el); C.stAt = 0; return; }
        if (act === 'chk-open') { if (!C.info) await load(); open(); return; }
        if (act === 'chk-open-job') { if (!C.info) await load(); open(); C.top = ''; C.mode = 'biz'; C.linkId = Number(el.dataset.id); if (C.ctl) C.ctl.destroy(); C.ctl = null; H.render(); return; } // desde la campana: el Checador de ESE empleo
        if (act === 'chk-umbral') { leave(); return; }
        if (act === 'chk-mode') { const mode = el.dataset.mode; if (mode !== curMode()) { C.mode = mode; if (C.pext) C.pext.focus(null); if (jobs) jobs.focusVisit(null); H.render(); } return; }
        if (act === 'chk-tab') { await tabTo(el.dataset.tab); return; }
        if (/^chk-h-/.test(act) && home) { await home.click(act, el); return; }
        if (/^chk-r-/.test(act) && report) { report.click(act, el); return; }
        if (act === 'chk-j-open') { openPf('jor', el.dataset.v); return; }
        if (act === 'chk-j-back') { backPf(); return; }
        if (/^chk-y-/.test(act) && team && team.calOpen()) { await team.calClick(act, el); return; } // el año de un grupo que administro
        if (/^chk-(j|y)-/.test(act) && jor) { await jor.click(act, el); return; }
        if (act === 'chk-link') { const id = el.dataset.id; if (String(C.linkId) !== String(id)) { C.linkId = id; if (C.ctl) C.ctl.destroy(); C.ctl = null; H.render(); } return; }
        if (act === 'chk-download') { download(); return; }
        if (act === 'chk-data-ask') { S.modal = { type: 'chk-data' }; H.render(); }
        // los demás chk-* (chk-in, chk-out, chk-break, chk-p-…) los atiende ChkMine por dentro; aquí solo existen para que el Modo ayuda los explique
    }
    // ---------- Hoja rápida de Inicio (Daniel, 2026-12-23: «Me gusta hazlo!»): ver si ya checó y checar AHÍ MISMO, en el registro Personal ----------
    // Es el MISMO control que «Checar» (ChkMine.js): el aviso de ubicación, sin señal, el motivo si se va antes y «Deshacer». Aquí solo cambia lo que se dibuja: cómo va el día y un botón.
    const Q = { key: null, el: null, ctl: null, done: null, timer: 0 };
    const QIC = { in: svg('<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>'), out: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>') };
    const quickReady = () => !!(persAccess() && window.ChkMine && window.ChkPersonal && window.ChkToday);
    const quickDate = () => {
        const en = H.lang() === 'en';
        const d = new Date().toLocaleDateString(H.locale(), { weekday: 'long', day: 'numeric', month: 'long' });
        const clean = en ? d : d.replace(',', '');
        return clean.charAt(0).toUpperCase() + clean.slice(1);
    };
    function quickHtml(c) {
        const st = c.S.st;
        const note = (kind, text) => `<div class="chk-notice chk-${kind}" role="status">${kind === 'ok' ? c.ICONS.ok : c.ICONS.warn}<span>${esc(text)}</span></div>`;
        const box = (tone, h, sub) => `<div class="hm-cks-state${tone ? ` ${tone}` : ''}"><i aria-hidden="true"></i><div><b>${esc(h)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>`;
        if (!st) return c.S.notice ? note(c.S.notice.kind, c.S.notice.text) : box('', T('chk_q_load'), '');
        const btn = (a, icon, key, quiet) => `<button type="button" class="hm-cks-btn${quiet ? ' quiet' : ''}" data-a="${a}"${c.S.busy ? ' disabled' : ''}>${icon}<span>${esc(T(c.S.busy ? 'chk_q_busy' : key))}</span></button>`;
        const now = Date.now(); if (!st.seenAt) st.seenAt = now;
        const m = window.ChkToday.model(st, { now, stAt: st.seenAt });
        const l = st.last || null;
        const phase = !st.open && l && l.kind === 'out' ? 'done' : m.phase; // sin señal, la salida recién guardada todavía no viene en la lista del día
        const at = (min, kind) => (min !== null && min !== undefined ? c.clock(min) : l && l.kind === kind ? c.hhmm(l.time) || l.time || '' : '');
        const rec = modes().length > 1 ? T('chk_mode_personal') : ''; // con más registros (equipo, empleo, trabajos) se dice en cuál queda
        const line = (...parts) => parts.filter(Boolean).join(' · ');
        let state; let act;
        if (phase === 'working') {
            const since = at(m.sinceMin, 'in');
            state = box('on', T('chk_q_work', { t: c.minText(m.workedMin) }), line(since ? T(m.startedToday ? 'chk_q_since' : 'chk_q_since_y', { h: since }) : '', rec));
            act = btn('out', QIC.out, 'chk_q_out');
        } else if (phase === 'break') {
            const meal = m.meal || !!st.onMeal;
            const from = at(m.breakFromMin, 'break_start');
            state = box('pause', T(meal ? 'chk_q_meal' : 'chk_q_break'), line(from ? T('chk_q_from', { h: from }) : '', rec));
            act = btn('break_end', QIC.in, meal ? 'chk_q_meal_back' : 'chk_q_back');
        } else if (phase === 'done') {
            const out = at(m.doneMin, 'out');
            state = box('', m.workedMin > 0 ? T('chk_q_done', { t: c.minText(m.workedMin) }) : T('chk_q_done0'), line(out ? T('chk_q_done_at', { h: out }) : '', rec));
            act = btn('in', QIC.in, 'chk_q_again', true);
        } else {
            state = box('', T('chk_q_none'), line(quickDate(), rec));
            act = btn('in', QIC.in, 'chk_q_in');
        }
        const n = c.S.notice;
        const shown = n && (n.kind !== 'ok' || n.text === c.T('savedOffline')) ? note(n.kind, n.text) : ''; // lo que salió bien ya lo dice el cuadro de arriba
        const pend = !(n && n.text === c.T('savedOffline')) && c.S.pending && c.S.pending.length ? `<p class="chk-pending">${esc(c.T('pendingN', { n: c.S.pending.length }))}</p>` : '';
        const undo = st.canUndoId && now < c.S.undoUntil ? `<button type="button" class="hm-cks-undo" id="chk-undo" data-a="undo">${esc(c.T('undo', { s: Math.ceil((c.S.undoUntil - now) / 1000) }))}</button>` : '';
        return `${st.forgot ? note('warn', c.T('pForgot')) : ''}${state}${shown}${pend}${act}${undo}`;
    }
    function quickChanged() {
        if (C.pctl) { C.pctl.destroy(); C.pctl = null; C.pext = null; } // «Checar» se vuelve a leer con lo nuevo
        C.stAt = 0; if (home) home.stale();
        if (!Q.el || !Q.el.isConnected) H.toast(T('chk_q_saved')); // cerró la hoja mientras se guardaba
        if (Q.done) Q.done();
        H.reloadMe();
    }
    function quickAdapter() {
        const base = personalAdapter();
        return {
            ...base, noOpenPing: true, afterDraw: () => {}, // ver la hoja en Inicio no es «abrir el Checador»: la ubicación solo al checar
            ext: { owns: (tab) => tab === 'punch', html: (tab, c) => quickHtml(c), beforeOut: base.ext.beforeOut, load: () => {} },
            api: async (method, sub, body) => {
                const r = await base.api(method, sub, body);
                if (method === 'POST' && r.status === 200 && (sub === '/undo' || (sub === '/punch' && body && body.kind !== 'open'))) quickChanged();
                return r;
            },
        };
    }
    function quickReset() { if (Q.ctl) Q.ctl.destroy(); clearInterval(Q.timer); Q.key = null; Q.el = null; Q.ctl = null; Q.done = null; }
    // `slot` es el hueco de la hoja; `key`, la hoja abierta (una nueva se arma de cero); el control vive en su propio elemento para que no se pierda (ni sus preguntas) cuando Inicio se vuelve a pintar
    function quickSlot(slot, key, done) {
        if (!quickReady()) return;
        if (Q.key !== key) {
            quickReset();
            Q.key = key; Q.done = done; Q.el = document.createElement('div'); Q.el.className = 'hm-cks-live';
            Q.ctl = window.ChkMine.mount(Q.el, quickAdapter());
            Q.timer = setInterval(() => { if (Q.ctl && Q.el && Q.el.isConnected && !Q.el.querySelector('.chk-sheet-wrap') && !Q.el.contains(document.activeElement)) Q.ctl.redraw(); }, 30000); // el tiempo que lleva
            if (!C.info) load().then(() => { if (Q.ctl && Q.key === key) Q.ctl.redraw(); }); // para saber si tiene más registros
        }
        if (Q.el.parentNode !== slot) slot.appendChild(Q.el);
    }
    // «Análisis» y «Mis checadas» desde la hoja
    async function quickOpen(tab) {
        if (!C.info) await load();
        open();
        if (S.view === 'checador' && home) { home.show('personal'); C.top = tab; H.render(); window.scrollTo(0, 0); } // la hoja habla del registro Personal: se abre en ese
    }
    // La tarjeta de Inicio: la semana de TODOS sus registros activos (chk-home.js). Primero se sabe qué empleos tiene.
    async function homeWeek() {
        if (!home) return null;
        if (!C.info) await load();
        return home.week();
    }
    // la campana: «sigue sin jornada» (endChecadorAlerts.js)
    const noticeText = (n) => (n.kind === 'faceno' ? T('chk_n_faceno', { name: n.name }) : n.kind === 'faceme' ? T('chk_n_faceme', { date: new Date(`${n.date}T00:00:00Z`).toLocaleDateString(H.lang() === 'en' ? 'en-US' : 'es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' }) }) : n.kind === 'nojor' ? T('chk_n_nojor') : n.kind === 'year' ? T('chk_n_year', { y: n.year }) : n.kind === 'bizshift' ? T('chk_n_bizshift', { b: n.businessName }) : n.kind === 'bizin' || n.kind === 'bizout' ? T(`chk_n_${n.kind}`, { b: n.businessName }) : n.kind === 'update' ? T(n.period === 'month' ? 'chk_n_update_month' : 'chk_n_update_half', { r: home ? home.typeName(n.rec) : '' }) : '');

    return { noticeText, quick: { ready: quickReady, slot: quickSlot, open: quickOpen }, week: homeWeek, chips: (o, sel, act, title) => (home ? home.homeChips(o, sel, act, title) : ''), typeName: (t) => (home ? home.typeName(t) : t), visible, owns, logo, view, nav, click, pfVisible, hasPlaces, hasLoc, locState, openPf, pfView, pfAfter, afterMe, afterRender, reset, purgeLocal, receiveCard, open, leave, modal, focus, submit, input, dataCard, icon: ICON, pendingCount: () => 0 };
};
})();
