// «Ayuda y soporte» de la app móvil del cliente final · RECORRIDOS y MODO AYUDA (Daniel, 2026-12-14: «recorridos de explicación como ya los manejamos»; maqueta app-ayuda-soporte-v1).
//   · RECORRIDOS: oscurecen la pantalla REAL y marcan una cosa a la vez, con «Qué es», «Ejemplo» y «Aceptar» (igual que el de la Web, pero propio de esta app: aquella depende de la Web y no se puede copiar).
//       - «Conocer la app»: Inicio, Servicios, Actividad y Cuenta. Sale SOLO la primera vez (después del asistente de nombre y color), con «Omitir recorrido»; se repite desde Cuenta › Ayuda y soporte.
//       - Uno por servicio (Finanzas, Facturas, Espacios): SOLO sale en la lista el que la persona tiene disponible; se abre desde Ayuda y soporte. Un paso cuyo elemento no se ve se salta (nunca se explica lo que no está).
//       - «Nuevo / ✓ Visto» por persona (el servidor guarda los ids vistos: PUT /api/public/mi/tours). Omitir también lo da por visto.
//   · MODO AYUDA: mientras está prendido, tocar un botón explica qué es («Qué es», «Ejemplo») SIN ejecutarlo; se apaga con la «×» de la píldora. En las pestañas de abajo, la explicación trae «Ir ahí» para poder recorrer la app sin apagarlo.
//   · Todo se dibuja FUERA de #root (la app vuelve a dibujar su pantalla a cada rato): nada se pierde. mi-help.js no hace nada por su cuenta: mi-app.js lo arma con lo que necesita (sin él, Ayuda y soporte queda como siempre).
(function () {
const SVC = ['fin', 'inv', 'space', 'notes', 'calendar', 'tips', 'frases'];
const TXT = {
    es: {
        h_title: 'Recorridos', h_hint: 'Te explican la app sobre la pantalla real, una cosa a la vez.', h_new: 'Nuevo', h_seen: '✓ Visto',
        h_t_start: 'Conocer la app', h_t_start_sub: 'Inicio, Servicios, Actividad y Cuenta', h_t_fin: 'Finanzas personales', h_t_fin_sub: 'Tus ingresos, egresos, presupuesto y metas', h_t_inv: 'Facturas', h_t_inv_sub: 'Tus gastos y lo que falta pedir de factura', h_t_space: 'Espacios', h_t_space_sub: 'Gastos y metas compartidos con otras personas',
        h_mode: 'Modo ayuda', h_mode_hint: 'Toca cualquier botón y te explica qué es, sin hacerlo.', h_mode_pill: 'Modo ayuda', h_mode_off: 'Apagar el Modo ayuda', h_mode_on_toast: 'Modo ayuda prendido: toca un botón y te explico qué es.',
        h_step: 'Paso {n} de {m}', h_what: 'Qué es.', h_ex: 'Ejemplo.', h_ok: 'Aceptar', h_done: 'Terminar', h_back: 'Paso anterior', h_skip: 'Omitir recorrido', h_close: 'Entendido', h_go: 'Ir ahí',
        h_none: 'Por ahora no hay nada que mostrar en este recorrido.', h_gate: 'Este servicio te pide algo antes de empezar. Termínalo y vuelve a abrir el recorrido desde Ayuda y soporte.', h_finished: 'Listo: terminaste el recorrido.', h_unknown: 'Todavía no tenemos una explicación para este botón. No se hizo nada.', h_unknown_t: 'Botón', h_field_t: 'Campo',
        h_s_start1_t: 'Inicio', h_s_start1_w: 'Tu pantalla de arranque: el anillo con tus servicios de Umbral, lo que conviene atender hoy y tus accesos rápidos.', h_s_start1_e: 'Al abrir la app, ves de un vistazo cómo va todo y anotas un gasto en dos toques.',
        h_s_start2_t: 'Servicios', h_s_start2_w: 'Aquí están los servicios de la app, como Finanzas, Facturas y Espacios.', h_s_start2_e: 'Para registrar un gasto, entras a Servicios y abres Finanzas.',
        h_s_startA_t: 'Aliados', h_s_startA_w: 'Tus negocios aliados, con tu cita y tu historial, y los negocios de SGN que ofrecen sus servicios.', h_s_startA_e: 'Pides otra vez el mismo corte con un toque, o descubres una barbería nueva.',
        m_tab_allies: 'Tus negocios aliados: tu próxima cita, tu historial y pedir de nuevo en un toque. Abajo, otros negocios de SGN que puedes descubrir.', m_tab_allies_e: 'Para volver a pedir tu corte de cabello o encontrar una barbería nueva.',
        m_al_open: 'Abre la pantalla de este aliado: tu cita, tu historial, sus servicios y sus videos.', m_al_open_e: 'Para ver todo lo tuyo con tu barbería en un solo lugar.',
        m_al_back: 'Vuelve a la lista de tus aliados.', m_al_back_e: 'Para ver otro aliado.',
        m_al_app: 'Abre la app del negocio, donde ves tu cita o pides una nueva.', m_al_app_e: 'Para revisar tu cita con la barbería o cancelarla.',
        m_al_again: 'Abre la agenda del negocio con lo de la última vez ya escogido: el servicio y, si sigue en el equipo, quien te atendió. Solo falta elegir el día y la hora; el negocio confirma tu cita. Aquí no se paga.', m_al_again_e: 'Si la última vez pediste un corte con Luis, con un toque solo eliges la hora.',
        m_al_svc: 'Abre la agenda del negocio con este servicio ya escogido. Tú eliges el día y la hora y el negocio confirma tu cita.', m_al_svc_e: 'Tocas «Pedir» en «Corte y barba» y escoges tu hora.',
        m_al_videos: 'Abre Aprender con los videos y guías de este aliado (o de todos tus aliados).', m_al_videos_e: 'Para ver cómo cuidar tu barba entre cortes.',
        m_al_add: 'Abre el formulario para agregar un negocio con su código o la dirección de su QR.', m_al_add_e: 'Tu barbería te dio su código: lo escribes y listo.',
        m_al_rq: 'Te cuenta para qué sirve agregar el negocio donde ya eres cliente: tus citas, tu historial, pedir de nuevo y sus ofertas. Desde ahí puedes poner su código.', m_al_rq_e: 'Si no sabes para qué sirve agregar tu barbería, tócalo y lo ves.',
        m_al_find: 'Te lleva a la lista de negocios de SGN que ofrecen sus servicios, para buscar el tuyo.', m_al_find_e: 'Para encontrar una barbería entre los negocios de SGN.',
        m_al_offer: 'Abre la agenda del negocio con el servicio y la oferta ya escogidos. Tú eliges el día y la hora; si ese día vale la oferta, tu cita queda con su precio. Aquí no se paga: pagas en el negocio.', m_al_offer_e: 'La oferta «Martes de corte» a $99 (antes $150): la pides y eliges un martes.',
        m_al_offers_more: 'Muestra u oculta el resto de las ofertas de tus aliados.', m_al_offers_more_e: 'Si tus aliados tienen cinco ofertas, aquí ves las dos que faltan.',
        m_al_svcs_more: 'Muestra u oculta el resto de los servicios de este aliado.', m_al_svcs_more_e: 'Para ver los cinco servicios de una barbería.',
        m_hide_toggle: 'Oculta este aliado de Inicio, o lo vuelve a mostrar. Sigue en tu lista de aliados.', m_hide_toggle_e: 'Para que Inicio solo muestre los negocios que usas seguido.',
        m_remove_ask: 'Te pregunta si quieres quitar este aliado de tu cartera. Solo se quita de aquí: el negocio conserva tu cuenta y tus citas.', m_remove_ask_e: 'Para quitar un negocio al que ya no vas.',
        m_al_ask: 'Abre una hoja que te explica qué pasa al pedir este servicio. Al continuar, el negocio recibe tu nombre y tu celular y se abre su agenda con este servicio ya escogido; el negocio confirma tu cita. Aquí no se paga.', m_al_ask_e: 'Tocas «Pedir» en «Corte» y escoges tu día y tu hora.',
        m_al_go: 'Agrega el negocio a tus aliados y abre su agenda con el servicio escogido.', m_al_go_e: 'Después de leer la hoja, tocas «Continuar».',
        m_al_more: 'Muestra todos los servicios de este negocio, o solo los primeros.', m_al_more_e: 'Si el negocio ofrece muchos servicios.',
        m_al_giro: 'Muestra solo los negocios de este tipo. Puedes escoger uno o varios a la vez: tócalos para prenderlos y apagarlos. «Todos» los quita.', m_al_giro_e: 'Para ver barberías y estéticas juntas.',
        m_al_retry: 'Vuelve a pedir la lista de aliados.', m_al_retry_e: 'Si se cortó el internet, toca aquí.',
        m_al_dm_off: 'Quita el negocio de ejemplo de tus aliados: vuelve a la lista de «Descubre» como estaba. Es solo una muestra: no se borra nada de verdad.', m_al_dm_off_e: 'Cuando ya viste cómo se ve un aliado y quieres volver a empezar.',
        m_al_offers_only: 'Muestra solo los negocios que tienen ofertas. Tócalo otra vez para ver todos.', m_al_offers_only_e: 'Para encontrar rápido dónde hay un precio especial.',
        m_al_space: 'Abre el espacio de este negocio: su portada, sus promociones y todo su catálogo, para pedir lo que te interese.', m_al_space_e: 'Para ver todo lo que ofrece una estética antes de pedir.',
        m_al_promo: 'El icono de promociones: te deja escoger entre ver sus promociones o ir al negocio a ver todo su catálogo. El número es cuántas promociones tiene.', m_al_promo_e: 'Si una estética tiene 2 promociones, aquí las ves rápido.',
        m_al_promo_go: 'Abre el espacio del negocio: en «Promociones» si quieres verlas, o en «Catálogo» si quieres ver todo lo que ofrece.', m_al_promo_go_e: 'Ver las promociones de un taller, o su catálogo completo.',
        m_al_sp_tab: 'Cambia entre las promociones del negocio y su catálogo completo.', m_al_sp_tab_e: 'Para pasar de la oferta del martes a todos sus servicios.',
        m_al_clear: 'Quita la búsqueda y los filtros y vuelve a mostrar todos los negocios.', m_al_clear_e: 'Cuando buscaste algo y ya quieres ver todo de nuevo.',
        m_al_cf: 'Filtra tus aliados: «Todos», «Favoritos» o una de tus clasificaciones. Toca una para ver solo esos negocios.', m_al_cf_e: 'Toca «Mascotas» para ver solo la veterinaria y la estética de tu perro.',
        m_al_class: 'Abre «Clasificar»: ahí le pones a este negocio la clasificación que tú quieras y lo marcas como favorito con la estrella. Solo tú lo ves; el negocio no se entera.', m_al_class_e: 'Marca tu barbería con la estrella para que salga primero en Inicio.',
        m_al_class_new: 'Crea una clasificación tuya: le pones nombre y color (hasta 12). Después la puedes usar en cualquier aliado.', m_al_class_new_e: 'Por ejemplo «Familia», en rosa.',
        m_al_cl_pick: 'Escoge cómo clasificar este negocio. Se guarda al momento y solo tú lo ves.', m_al_cl_pick_e: 'Escoge «Mascotas» para la veterinaria.',
        m_al_cl_fav: 'Prende o apaga la estrella de este negocio. Los favoritos salen primero en el resumen de Inicio.', m_al_cl_fav_e: 'Tu barbería de siempre, siempre a la mano.',
        m_al_cl_new: 'Crea tu propia clasificación con el nombre y el color que quieras.', m_al_cl_new_e: 'Por ejemplo «Para el negocio».',
        m_al_cl_edit: 'Cambia el nombre o el color de esta clasificación, o quítala. Si la quitas, los negocios que la tenían quedan sin clasificar.', m_al_cl_edit_e: 'Si te equivocaste al escribir el nombre.',
        m_al_cl_color: 'Escoge el color de esta clasificación.', m_al_cl_color_e: 'El color sale en la etiqueta de cada negocio.',
        m_al_cl_save: 'Guarda la clasificación.', m_al_cl_save_e: 'Después ya la puedes usar en cualquier aliado.',
        m_al_cl_back: 'Regresa a la lista de clasificaciones sin guardar lo que escribiste.', m_al_cl_back_e: 'Si ya no quieres crearla.',
        m_al_cl_del: 'Quita esta clasificación. Los negocios que la tenían quedan sin clasificar; tus favoritos no se tocan.', m_al_cl_del_e: 'Si ya no la usas.',
        m_pu_urgent: 'Elige si quieres un aviso en el teléfono solo cuando haya algo urgente: un resumen en la mañana con cuántas cosas urgentes tienes y un aviso corto cuando algo urgente está por empezar. Usa las mismas reglas de tu Inicio. Nunca lleva nombres ni montos. De fábrica está apagado.', m_pu_urgent_e: 'Eliges «Completa» y a las 8 de la mañana te llega: «Tienes 2 cosas urgentes hoy».',
        m_pu_nudge_on: 'Enciende los avisos en este teléfono: el teléfono te pide permiso y desde ese momento te llegan las citas, la frase del día y las celebraciones aunque la app esté cerrada.', m_pu_nudge_on_e: 'Para enterarte de tu cita sin abrir la app.',
        m_pu_nudge_later: 'Esconde esta invitación por 7 días. Puedes encender los avisos cuando quieras en Cuenta › Notificaciones.', m_pu_nudge_later_e: 'Si hoy no quieres avisos.',
        m_al_home_open: 'Abre este aliado en la pestaña Aliados: su cita, su historial y lo que ofrece.', m_al_home_open_e: 'Para ver tu cita con la barbería.', m_al_hm_page: 'Cambia la tarjeta de «Mis aliados»: la primera vista es el resumen de todos tus aliados y las siguientes son una por negocio, con lo que tienes pendiente, tu mes y cada cuánto sueles ir. También se cambia deslizando la tarjeta o con los puntitos.', m_al_hm_page_e: 'Toca «Siguiente» para ver tu mes con la barbería.',
        m_al_pin: 'Te lleva al formulario de «＋ Agregar un aliado» con el código de este negocio ya escrito, para que pongas el PIN que usabas allí.', m_al_pin_e: 'Si ya eras cliente de esa barbería, con otro PIN.',
        h_s_start3_t: 'Actividad', h_s_start3_w: 'Todo lo que pasa en tu cuenta, en orden, con los avisos que necesitan algo de ti arriba.', h_s_start3_e: 'Una cita confirmada, un gasto que registraste o un aviso de seguridad.',
        h_s_start4_t: 'Cuenta', h_s_start4_w: 'Tu foto, arriba a la izquierda: al tocarla entras a tu perfil, cómo se ve la app, tu seguridad, tus notificaciones, tus datos y la ayuda.', h_s_start4_e: 'Aquí cambias tu foto, tu PIN o a qué hora no quieres avisos.',
        h_s_fin1_t: 'Registrar un movimiento', h_s_fin1_w: 'El botón para anotar un egreso o un ingreso. Puedes agregar la foto del ticket.', h_s_fin1_e: 'Compraste el súper: anotas el monto, eliges la categoría y guardas.',
        h_s_fin2_t: 'Las secciones', h_s_fin2_w: 'Resumen del mes (ingresos y egresos por categoría), el Historial de Movimientos, tu Presupuesto (un tope por categoría), tus Metas de ahorro y tus Deudas e inversiones (con lo que debes, lo que invertiste y lo que prestaste).', h_s_fin2_e: 'Pones un tope a Comida y ves cuánto llevas del mes.',
        h_s_fin3_t: 'El mes', h_s_fin3_w: 'Con las flechas cambias de mes: lo de abajo es de ese mes.', h_s_fin3_e: 'Para ver lo que gastaste el mes pasado.',
        h_s_fin4_t: 'Descargar tus datos', h_s_fin4_w: 'Te bajas tus movimientos en un archivo, para guardarlos o abrirlos en una hoja de cálculo.', h_s_fin4_e: 'Antes de cerrar el año, bajas todo y lo guardas.',
        h_s_inv1_t: 'Gasto rápido', h_s_inv1_w: 'Pones el total y dónde fue; lo demás se llena solo y lo completas cuando puedas.', h_s_inv1_e: 'Cargaste gasolina: tocas «Gasto rápido», pones $500 y la gasolinera, y guardas.',
        h_s_inv2_t: 'Cómo vas', h_s_inv2_w: 'Cuánto llevas facturado, cuánto falta por pedir y qué ya venció o tiene problema. Toca una cifra o una barra para ver esos gastos.', h_s_inv2_e: 'Ver de un vistazo si algo vence pronto.',
        h_s_inv3_t: 'Filtrar tus gastos', h_s_inv3_w: 'Para ver solo los que falta pedir, los vencidos o los que ya te facturaron.', h_s_inv3_e: 'Solo los «Vencidos».',
        h_s_inv4_t: 'Mis RFC', h_s_inv4_w: 'El nombre y el RFC con los que te van a facturar. «Mi RFC» es el tuyo y «Mis RFC» son los demás (tu negocio, un familiar…); lo más fácil es subir tu constancia de situación fiscal para que tus datos salgan idénticos.', h_s_inv4_e: 'El tuyo en «Mi RFC» y el de tu negocio en «Mis RFC».',
        h_s_inv5_t: 'Mis reglas y plazos', h_s_inv5_w: 'Las reglas eligen solas el RFC cuando capturas un gasto; siempre puedes cambiarlo a mano.', h_s_inv5_e: 'Que los viáticos vayan al RFC de tu negocio.',
        h_s_space1_t: 'Tus espacios', h_s_space1_w: 'Los espacios donde ya estás: gastos y metas compartidos con otras personas.', h_s_space1_e: 'El de tu casa, con tu pareja.',
        h_s_space2_t: 'Crear un espacio', h_s_space2_w: 'Empiezas uno nuevo y le pones nombre. Después invitas a quien quieras.', h_s_space2_e: '«Casa»: lo de la renta, el súper y los servicios.',
        h_s_space3_t: 'Tengo un código', h_s_space3_w: 'Si alguien te mandó un código de invitación, lo escribes aquí para entrar a su espacio.', h_s_space3_e: 'Tu hermana te pasa el código y entras al espacio de la familia.',
        m_tab_home: 'Vuelves a tu pantalla de arranque.', m_tab_home_e: 'Para ver lo que sigue y tus servicios.', m_tab_services: 'Aquí están los servicios de la app: Finanzas, Facturas y más.', m_tab_services_e: 'Para abrir Finanzas o probar un servicio nuevo.', m_tab_news: 'Las novedades, solo para ver: la frase del día, las celebraciones y las promociones de tus aliados.', m_tab_news_e: 'Para leer la frase de hoy y saber qué se celebra y qué ofertas hay. Cada mañana te llega un aviso con la frase (lo cambias en Cuenta › Notificaciones › Novedades).', m_tab_act: 'Todo lo que haces en tu cuenta y en cada servicio —crear, cambiar, borrar, descargar, firmar…—, en orden. Nunca lleva montos ni ubicaciones.', m_tab_act_e: 'Para revisar qué hiciste ayer, o qué borraste, y qué avisos tienes.', m_tab_me: 'Tu foto de arriba abre tu perfil y los ajustes de la app.', m_tab_me_e: 'Para cambiar tu foto, tu PIN o tus notificaciones.',
        m_bell: 'Aquí llegan los avisos que necesitan algo de ti.', m_bell_e: 'Una cita confirmada o un pago por revisar.',
        m_svc_open: 'Abre ese servicio.', m_svc_open_e: 'Para registrar un gasto, abres Finanzas.',
        m_svc_soon: 'Este servicio todavía no está abierto para ti. Cuando lo esté, aquí aparecerá su botón «Abrir».', m_svc_soon_e: '«Préstamos» dice «Próximamente»: aún no se puede usar.',
        m_svc_tbd: 'Este servicio todavía se está definiendo: no hay nada que abrir por ahora.', m_svc_tbd_e: '«GPS» dice «Por definir»: por ahora solo ves su nombre.',
        m_um_info: 'Abre la historia corta del servicio: qué es, cómo funciona, qué puedes hacer y qué cuidar. Al final puedes probarlo o contratarlo.', m_um_info_e: 'En «Inversiones» la ves antes de decidir si lo pruebas.', m_um_flip: 'Voltea la tarjeta para ver cómo funciona el servicio y sus botones. Tócala otra vez para volver al frente.', m_um_flip_e: 'Toca la tarjeta de «Facturas» y ve los pasos para contratarla.', m_um_filter: 'Muestra solo algunos servicios: los que ya usas, los que puedes probar o los que esperan confirmación.', m_um_filter_e: 'Toca «Disponibles» para ver los que todavía no usas.', m_um_tap: 'Toca el lado derecho para pasar a la siguiente lámina y el izquierdo para volver. Si dejas el dedo apretado, se pausa.', m_um_tap_e: 'Para leer un texto con calma, mantén el dedo en la pantalla.', m_um_prev: 'Regresa a la lámina anterior de la historia.', m_um_prev_e: 'Te saltaste algo y quieres releerlo.', m_um_next: 'Pasa a la siguiente lámina de la historia.', m_um_next_e: 'Ya leíste esta y quieres seguir.', m_um_pause: 'Detiene o reanuda el avance automático de la historia.', m_um_pause_e: 'Necesitas más tiempo para leer una lámina.', m_home_strip: 'Mueve la tira de íconos de la tarjeta para ver los que están escondidos. Las flechas aparecen del lado donde todavía hay más; también puedes deslizar la tira con el dedo.', m_home_strip_e: 'Toca la flecha de la derecha para llegar a Conecta.', m_home_next_cal: 'Abre tu Calendario en el día de ese evento, para verlo completo o cambiarlo.', m_home_next_cal_e: 'Toca «Mañana» junto a una cita para ir a ese día.', m_home_page: 'Cambia la tarjeta de arriba: del resumen a la vista de cada servicio que ya tienes (con su nombre y lo más importante de ese servicio). Toca un ícono de la tira para saltar directo a ese servicio; lo mismo hace deslizar la tarjeta con el dedo.', m_home_page_e: 'Toca el ícono de Facturas para verlas al momento, sin pasar por Finanzas.', m_home_top: 'Te sube al resumen de Tu Umbral, arriba de la pantalla.', m_home_top_e: 'Cuando bajaste mucho y quieres ver el anillo otra vez.', m_home_view: 'Elige cómo se ve el resumen de arriba: título grande, banda con números o número al centro. Se queda así en este teléfono.', m_home_view_e: 'Si prefieres el número enorme al centro en vez de la banda.', m_home_view_set: 'Cambia el encabezado de Tu Umbral a esta vista.', m_home_view_set_e: 'Toca «Banda con números» para volver a la de siempre.', m_home_eye: 'Abierto, el anillo muestra una línea con el nombre y el estado de cada servicio, y los montos se ven. Cerrado, el anillo queda limpio y los montos se esconden. Se queda así en este teléfono.', m_home_eye_e: 'Cuando alguien se asoma a tu pantalla.', m_home_today: 'Te lleva a «Necesita tu atención»: lo que conviene atender ya.', m_home_today_e: 'Una factura por pedir o un pago que vence.', m_home_seg: 'Cada tramo del anillo es un servicio de Umbral, y también su línea con el nombre. Tócalo para ver cómo va: si ya lo tienes, su resumen; si no, qué es y cómo probarlo. Ya dentro de la tarjeta de un servicio, arriba hay una sola fila (volver, su nombre y el ojo) y abajo «Abrir…» lleva a su pantalla. Su gráfico general siempre está: si aún no hay datos, sale punteado y dice «Aún no hay datos»; si el servicio apenas está en prueba, un anillo grande cuenta tus días. Si el servicio todavía no tiene pantalla, abajo dice «Qué es este servicio»: cuenta de qué trata. En Calendario, el gráfico es «Tu semana de un vistazo»: siete columnas (una por día) y cuatro cifras: Hoy, Mañana, Próx. 7 días y Por atender (lo que ya venció y sigue sin hacerse, con aviso y rayas). Son las mismas cifras que ves en la pantalla Calendario, con las capas que dejaste encendidas allá; solo son conteos, nunca los nombres de tus eventos.', m_home_seg_e: 'Toca el tramo verde de Finanzas para ver tu saldo.', m_home_q_expense: 'Abre el formulario para anotar un gasto, sin pasar antes por Finanzas.', m_home_q_expense_e: 'El café de hoy: $45.', m_home_q_income: 'Abre el formulario para anotar un ingreso.', m_home_q_income_e: 'Tu quincena.', m_home_q_invoice: 'Abre el formulario para guardar un gasto del que necesitas factura.', m_home_q_invoice_e: 'La gasolina de hoy.', m_home_q_biz: 'Te lleva a Servicios para agregar un negocio con su código o su QR.', m_home_q_biz_e: 'El código que te dio tu gimnasio.', m_home_go: 'Abre el servicio.', m_home_go_e: 'Para anotar tus movimientos o revisar tus facturas.', m_home_close: 'Cierra esta hoja y vuelves al inicio.', m_home_close_e: 'Cuando ya viste lo que querías.', m_pay_open: 'Te lleva a la hoja de pago de este servicio: la cuenta donde depositar, el concepto y subir tu comprobante.', m_pay_open_e: 'Pediste contratar «Facturas»: tocas «Ver cómo pagar» y ves los datos.', m_pay_copy: 'Copia ese dato (banco, titular, CLABE o concepto) para pegarlo en la app de tu banco.', m_pay_copy_e: 'Tocas «Copiar» en la CLABE y la pegas en la transferencia.', m_pay_up: 'Pasa a subir la captura o la foto de tu comprobante de pago.', m_pay_up_e: 'Ya hiciste la transferencia desde tu banco y quieres avisarle al equipo.', m_pay_later: 'Cierra la hoja sin subir nada: tu solicitud queda guardada y puedes pagar después.', m_pay_later_e: 'Todavía no haces la transferencia: la haces más tarde.', m_pay_take: 'Abre la cámara para fotografiar tu comprobante.', m_pay_take_e: 'Tienes el comprobante impreso y le tomas una foto.', m_pay_pick: 'Elige de tu galería la captura de pantalla de tu comprobante.', m_pay_pick_e: 'Tu banco te dio una captura y la eliges.', m_pay_send: 'Envía tu comprobante al equipo de SGN, que lo revisa y confirma tu pago.', m_pay_send_e: 'Elegiste la captura y tocas «Enviar comprobante».', m_pay_view: 'Muestra el comprobante que enviaste.', m_pay_view_e: 'Quieres comprobar que subiste la imagen correcta.', m_pay_sent: 'Te lleva al seguimiento de tu comprobante: enviado y en revisión.', m_pay_sent_e: 'Después de enviarlo, ves en qué va.', m_pay_how: 'Regresa a los datos para pagar sin enviar nada.', m_pay_how_e: 'Elegiste una imagen pero quieres revisar la cuenta otra vez.', m_um_to_try: 'Pasa de la explicación a empezar tu mes de prueba de este servicio.', m_um_to_try_e: 'Ya leíste qué es y quieres probarlo.', m_um_to_sub: 'Pasa de la explicación a pedir la contratación de este servicio.', m_um_to_sub_e: 'Quieres contratarlo sin pasar por la prueba.',
        m_um_try: 'Abre una hoja que explica qué es el servicio y muestra su plan, su precio y los días de prueba. Ahí confirmas para empezar tu mes de prueba (una sola vez por servicio). No se cobra nada.', m_um_try_e: 'En «Facturas» ves cuántos días de prueba te tocan y confirmas.',
        m_um_sub: 'Abre una hoja que explica qué es el servicio y te deja pedir contratarlo. Solo envía una solicitud al equipo de SGN, que la confirma a mano: aquí no se paga ni se guardan tarjetas.', m_um_sub_e: 'Cuando se acaba tu prueba, aquí pides seguir con el servicio.',
        m_um_confirm: 'Confirma lo que abriste: empezar tu mes de prueba o enviar tu solicitud de contratación.', m_um_confirm_e: '«Empezar mi mes de prueba» abre el servicio al momento.',
        m_um_contact: 'Abre una hoja para que el equipo de SGN te contacte por este servicio. Tú decides: no se envía nada hasta que aceptas, no cuesta y no te compromete. Si ya lo pediste, aquí ves cómo va tu solicitud.', m_um_contact_e: 'En «Facturas» tienes dudas y quieres que te expliquen cómo funciona.',
        m_um_pref: 'Elige a qué hora prefieres que te contacten. Es opcional: toca otra vez para quitarlo.', m_um_pref_e: '«Tarde» si prefieres que te llamen después de comer.',
        m_um_ct_send: 'Envía tu solicitud al equipo de SGN. Solo se activa cuando marcas que aceptas que te contacten.', m_um_ct_send_e: 'Marcas la casilla, eliges «Tarde» y envías.',
        m_um_ct_edit: 'Cambia tu correo o tu horario. Tu solicitud sigue como estaba.', m_um_ct_edit_e: 'Quieres que te escriban a otro correo.',
        m_um_ct_withdraw: 'Retira tu solicitud: SGN deja de contactarte y se borran tu correo y tu horario. Después puedes pedirla otra vez.', m_um_ct_withdraw_e: 'Ya no quieres que te contacten.',
        m_um_ct_withdraw_yes: 'Confirma que retiras tu solicitud.', m_um_ct_withdraw_yes_e: 'SGN ya no te contactará.', m_um_ct_keep: 'Deja tu solicitud como estaba.', m_um_ct_keep_e: 'Cambiaste de opinión.',
        m_um_retry: 'Vuelve a pedir los datos de cobro de este servicio.', m_um_retry_e: 'Si se cortó el internet, toca aquí.',
        m_dt_news: 'Abre «Hoy»: la frase, la celebración y las promociones de tus aliados de hoy. Desde ahí puedes ir a Novedades.', m_dt_news_e: 'Quieres ver rápido qué hay hoy, sin salirte de donde estás.', m_dt_phr_open: 'Abre «Hoy» para leer la frase del día completa y poder compartirla.', m_dt_phr_open_e: 'Quieres leerla con calma o mandársela a alguien.', m_dt_disc: 'Abre el espacio de un negocio de Umbral que todavía no es tu aliado, para que lo conozcas.', m_dt_disc_e: 'Quieres ver qué ofrece un negocio nuevo.', m_dt_more: 'Abre Novedades completo: lo de hoy arriba y lo de los últimos días abajo.', m_dt_more_e: 'Quieres ver lo de ayer o las próximas fechas.', m_dt_next: 'Abre la celebración de la próxima fecha: qué se celebra y sus tradiciones.', m_dt_next_e: 'Falta poco para Nochebuena y quieres saber más.', m_dt_see: 'Abre la celebración: qué se celebra y sus tradiciones. Ahí puedes compartirla.', m_dt_see_e: 'Hoy empiezan las Posadas y quieres conocerlas.', m_dt_fest: 'Abre la celebración de esa fecha.', m_dt_fest_e: 'Quieres ver las tradiciones del Día de Reyes.', m_dt_share: 'Comparte el nombre y la frase de esta fecha por la app que elijas. No se comparte nada tuyo.', m_dt_share_e: 'Mandar «¡Hoy empiezan las Posadas!» a tu familia.',
        m_dt_cat: 'Escoge qué ver en Novedades: celebraciones, frases o promociones. Puedes dejar prendidos uno o varios; «Todo» los muestra juntos.', m_dt_cat_e: 'Tocar «Frases» y «Promociones» para ver solo esas dos.', m_dt_phrase_share: 'Comparte la frase de hoy por la app que elijas. No se comparte nada tuyo.', m_dt_phrase_share_e: 'Mandar la frase del día a un amigo.', m_dt_promo: 'Abre el negocio que ofrece esta promoción, en Aliados.', m_dt_promo_e: 'Ver «Limpieza dental» de tu clínica.', m_dt_promo_all: 'Abre Aliados, donde están todas las ofertas de tus negocios.', m_dt_promo_all_e: 'Cuando hay más promociones de las que caben aquí.',
        m_add_toggle: 'Abre o cierra el formulario para agregar un aliado con su código o la dirección de su QR. Si ya eras su cliente, también pide el PIN que usabas allí.', m_add_toggle_e: 'Tu barbería te dio su código: lo escribes aquí y listo.',
        m_owned_preview: 'Abre la app que ven los clientes de tu negocio, solo para mirarla. Las citas que ves son de ejemplo y no se guarda nada.', m_owned_preview_e: 'Para revisar cómo se ve tu negocio antes de mandarle el QR a un cliente.',
        m_me_profile: 'Tu perfil, en una sola lista: foto y nombre, Sobre mí, inversionista, tu RFC, tus demás RFC y celular.', m_me_profile_e: 'Lo llenas una sola vez y todos tus servicios lo leen.', m_me_look: 'Cómo se ve la app por dentro: color, tema, tamaño del texto y orden de tus servicios.', m_me_look_e: 'Para ponerla en modo oscuro o más grande.',
        m_me_app: 'Cómo se ve tu app en el celular: su nombre, su ícono y cómo instalarla.', m_me_app_e: 'Para ponerle tu foto de ícono o tu nombre en la pantalla de inicio.', m_me_security: 'Tu PIN y los aparatos donde tienes abierta tu cuenta.', m_me_security_e: 'Para cambiar tu PIN o cerrar la sesión en otro teléfono.',
        m_me_privacy: 'Quién ve qué de tu cuenta.', m_me_privacy_e: 'Para decidir si los negocios ven tu foto.', m_me_notif: 'Qué avisos quieres ver y cuánto se ve en la pantalla de tu teléfono.', m_me_notif_e: 'Para que de noche no te avisen.', m_me_data: 'Tus datos: lo que guardas y cómo bajarlo o borrarlo.', m_me_data_e: 'Para descargar tus movimientos.', m_me_help: 'Recorridos, Modo ayuda y lo que hacer si olvidas tu PIN.', m_me_help_e: 'Para repetir un recorrido.', m_me_legal: 'El aviso de privacidad y los términos de uso.', m_me_legal_e: 'Para leer cómo se cuidan tus datos.', m_me_idle: 'A los cuántos minutos sin usar la app se te avisa y cada cuánto se pide el PIN.', m_me_idle_e: 'Para que te pida el PIN más seguido.',
        m_me_updates: 'Lo que SGN cambió en el sistema, con «Qué cambió» y «Para qué te sirve». Solo para leer; el número dice cuántas no has leído.', m_me_updates_e: 'Para saber que el saludo ahora cambia según la hora.', m_upd_filter: 'Escoge entre ver todas las actualizaciones o solo las nuevas, las que todavía no habías leído.', m_upd_filter_e: 'Tocar «Nuevas» para ver solo lo que no habías visto.', m_upd_retry: 'Vuelve a pedir la lista de actualizaciones.', m_upd_retry_e: 'Si se cortó el internet, toca aquí.',
        m_legal_accept: 'Guarda que aceptaste los textos (con la fecha y la versión) y te deja entrar. Se enciende cuando marcas todas las casillas.', m_legal_accept_e: 'Marcas las casillas y tocas «Continuar».', m_legal_read: 'Abre el texto completo en otra pestaña, sin perder esta pantalla.', m_legal_read_e: 'Tocas «Leer», lo lees y regresas aquí.', m_legal_box: 'La casilla para aceptar un texto. Empieza siempre vacía: la marcas tú, a propósito, después de leer.', m_legal_box_e: 'Marcas «Leí el Aviso de privacidad».',
        m_lang: 'Cambia el idioma de la app.', m_lang_e: 'De español a inglés, o al revés.', m_logout: 'Cierra tu sesión en este teléfono.', m_logout_e: 'Para que nadie más entre a tu cuenta desde aquí.', m_delete: 'Borra tu cuenta y todo lo que guardaste. No se puede deshacer.', m_delete_e: 'Si ya no quieres usar la app.', m_invite: 'Invita a alguien a usar la app.', m_invite_e: 'Para compartirle el enlace.',
        m_install: 'Pone la app en la pantalla de inicio de tu teléfono.', m_install_e: 'Para abrirla como cualquier otra app.', m_back: 'Regresa a la pantalla de antes.', m_back_e: 'De Seguridad a Cuenta.', m_more: 'Muestra más.', m_more_e: 'Para ver el resto de la lista.',
        m_act_cat: 'Eliges qué tipo de actividad ver.', m_act_cat_e: 'Solo avisos, o solo Finanzas.', m_act_opts: 'Más opciones para filtrar lo que ves.', m_act_opts_e: 'Por ejemplo, el periodo.', m_act_download: 'Te baja a Excel lo que estás viendo, con los filtros que tengas puestos (tipos, servicio, fechas, estado, monto y búsqueda).', m_act_download_e: 'Filtras solo Facturas de este mes y bajas esa lista para guardarla.',
        m_fin_add: 'Anota un egreso o un ingreso nuevo.', m_fin_add_e: 'Compraste el súper: anotas el monto y guardas.', m_fin_month: 'Cambia de mes.', m_fin_month_e: 'Para ver lo del mes pasado.', m_fin_kind: 'Elige si lo que anotas es un egreso o un ingreso.', m_fin_kind_e: 'Si pagaste el súper, es un egreso.', m_fin_filter: 'Filtra el historial: todo, solo ingresos o solo egresos.', m_fin_filter_e: 'Solo lo que te ha entrado.', m_fin_goal: 'Crea una meta de ahorro.', m_fin_goal_e: 'Juntar para un viaje.', m_fin_download: 'Descarga tus movimientos en un archivo.', m_fin_download_e: 'Para abrirlo en una hoja de cálculo.', m_fin_download_items: 'Descarga tus deudas, inversiones y préstamos en un archivo.', m_fin_download_items_e: 'Para abrirlo en una hoja de cálculo.',
        m_fin_sub: 'Cambia de sección de Finanzas: Resumen, Movimientos, Presupuesto, Metas, Deudas, Inversiones o Préstamos. La fila se desliza de lado: arrástrala para ver todas.', m_fin_sub_e: 'Para pasar del Resumen a tus inversiones.',
        m_fin_item_new: 'Agrega una deuda, una inversión o un préstamo.', m_fin_item_new_e: 'Le debes $5,000 a una tienda: la anotas con su nombre y monto.', m_fin_item_open: 'Abre el registro para ver su historial y anotar pagos.', m_fin_item_open_e: 'Para anotar un abono a tu deuda.',
        m_fin_ev: 'Anota un abono, cobro, aporte o retiro. También queda en Movimientos.', m_fin_ev_e: 'Pagaste $500 de tu deuda: lo anotas y baja lo que falta.', m_fin_val: 'Pon cuánto vale hoy tu inversión.', m_fin_val_e: 'Tu banco dice que ya vale $10,500.',
        m_fin_trend_table: 'Cambia entre el gráfico de los últimos meses y las mismas cifras en una tabla.', m_fin_trend_table_e: 'Para leer el ingreso y el egreso de cada mes, uno por uno.', m_fin_cats_all: 'Muestra todas tus categorías de egresos, o vuelve a juntar las más chicas.', m_fin_cats_all_e: 'Para ver cuánto gastaste en Salud o en Educación.',
        m_fin_item_edit: 'Cambia los datos del registro.', m_fin_item_edit_e: 'Corregir el nombre o la fecha límite.', m_fin_item_del: 'Borra el registro. Los movimientos que ya anotaste se quedan.', m_fin_item_del_e: 'Cuando ya no quieres llevar esa deuda.', m_fin_ev_del: 'Quita este movimiento del registro y de Movimientos.', m_fin_ev_del_e: 'Si te equivocaste de monto.', m_svc_home: 'Regresa a Inicio.', m_svc_home_e: 'Cuando terminas en Finanzas o en Facturas.',
        m_inv_add: 'Abre «Gasto rápido»: pones el total y dónde fue, y lo demás se llena solo.', m_inv_add_e: 'La gasolina de hoy: $500 y la gasolinera, en 3 toques.', m_inv_filter: 'Filtra tus facturas por su estado.', m_inv_filter_e: 'Solo las pendientes.', m_inv_sort: 'Cambia el orden de la lista.', m_inv_sort_e: 'Las más nuevas primero.', m_inv_alerts: 'Los avisos de tus facturas.', m_inv_alerts_e: 'Una factura que tarda de más.', m_inv_rules: 'Las reglas que tú pones para tus facturas.', m_inv_rules_e: 'Cuánto esperar antes de avisarte.', m_inv_download: 'Descarga tus facturas en un archivo.', m_inv_download_e: 'Para tu contador.',
        m_sp_new: 'Crea un espacio compartido.', m_sp_new_e: '«Casa», con tu pareja.', m_sp_join: 'Entra a un espacio con un código de invitación.', m_sp_join_e: 'El código que te pasó tu hermana.', m_sp_open: 'Abre ese espacio.', m_sp_open_e: 'Para ver sus gastos y metas.', m_sp_invite: 'Invita a alguien a este espacio.', m_sp_invite_e: 'Para que anote contigo.',
    },
    en: {
        h_title: 'Tours', h_hint: 'They explain the app on the real screen, one thing at a time.', h_new: 'New', h_seen: '✓ Seen',
        h_t_start: 'Get to know the app', h_t_start_sub: 'Home, Services, Activity and Account', h_t_fin: 'Personal finances', h_t_fin_sub: 'Your income, expenses, budget and goals', h_t_inv: 'Invoices', h_t_inv_sub: 'Your expenses and what is left to request an invoice for', h_t_space: 'Spaces', h_t_space_sub: 'Expenses and goals shared with other people',
        h_mode: 'Help mode', h_mode_hint: 'Tap any button and it tells you what it is, without doing it.', h_mode_pill: 'Help mode', h_mode_off: 'Turn off Help mode', h_mode_on_toast: 'Help mode is on: tap a button and I will tell you what it is.',
        h_step: 'Step {n} of {m}', h_what: 'What it is.', h_ex: 'Example.', h_ok: 'Got it', h_done: 'Finish', h_back: 'Previous step', h_skip: 'Skip tour', h_close: 'Understood', h_go: 'Go there',
        h_none: 'There is nothing to show in this tour right now.', h_gate: 'This service asks you for something before you start. Finish it and open the tour again from Help and support.', h_finished: 'Done: you finished the tour.', h_unknown: 'We do not have an explanation for this button yet. Nothing was done.', h_unknown_t: 'Button', h_field_t: 'Field',
        h_s_start1_t: 'Home', h_s_start1_w: 'Your starting screen: the ring with your Umbral services, what is worth handling today and your quick actions.', h_s_start1_e: 'When you open the app, you see how everything is going at a glance and note an expense in two taps.',
        h_s_start2_t: 'Services', h_s_start2_w: 'The app services are here, like Finances, Invoices and Spaces.', h_s_start2_e: 'To record an expense, go to Services and open Finances.',
        h_s_startA_t: 'Allies', h_s_startA_w: 'Your allied businesses, with your appointment and your history, and the SGN businesses that offer their services.', h_s_startA_e: 'You ask again for the same haircut in one tap, or discover a new barbershop.',
        m_tab_allies: 'Your allied businesses: your next appointment, your history and asking again in one tap. Below, other SGN businesses you can discover.', m_tab_allies_e: 'To ask again for your haircut or find a new barbershop.',
        m_al_open: 'Opens this ally’s screen: your appointment, your history, its services and its videos.', m_al_open_e: 'To see everything of yours with your barbershop in one place.',
        m_al_back: 'Goes back to the list of your allies.', m_al_back_e: 'To see another ally.',
        m_al_app: 'Opens the business app, where you see your appointment or ask for a new one.', m_al_app_e: 'To check your appointment with the barbershop or cancel it.',
        m_al_again: 'Opens the business schedule with what you had last time already chosen: the service and, if they are still on the team, who served you. You only pick the day and time; the business confirms your appointment. Nothing is paid here.', m_al_again_e: 'If last time you asked for a haircut with Luis, one tap and you only pick the time.',
        m_al_svc: 'Opens the business schedule with this service already chosen. You pick the day and time and the business confirms your appointment.', m_al_svc_e: 'You tap “Ask for it” on “Haircut and beard” and pick your time.',
        m_al_videos: 'Opens Learn with the videos and guides of this ally (or of all your allies).', m_al_videos_e: 'To see how to take care of your beard between haircuts.',
        m_al_add: 'Opens the form to add a business with its code or the address of its QR.', m_al_add_e: 'Your barbershop gave you its code: you type it and that is it.',
        m_al_rq: 'Tells you what adding the business where you are already a customer is for: your appointments, your history, ask again and its offers. From there you can enter its code.', m_al_rq_e: 'If you do not know what adding your barbershop is for, tap it and see.',
        m_al_find: 'Takes you to the list of SGN businesses that offer their services, to look for yours.', m_al_find_e: 'To find a barbershop among the SGN businesses.',
        m_al_offer: 'Opens the business schedule with the service and the offer already chosen. You pick the day and time; if the offer is valid that day, your appointment keeps its price. Nothing is paid here: you pay at the business.', m_al_offer_e: 'The offer “Haircut Tuesday” at $99 (was $150): you ask for it and pick a Tuesday.',
        m_al_offers_more: 'Shows or hides the rest of your allies’ offers.', m_al_offers_more_e: 'If your allies have five offers, here you see the two missing ones.',
        m_al_svcs_more: 'Shows or hides the rest of this ally’s services.', m_al_svcs_more_e: 'To see all five services of a barbershop.',
        m_hide_toggle: 'Hides this ally from Home, or shows it again. It stays in your list of allies.', m_hide_toggle_e: 'So Home only shows the businesses you use often.',
        m_remove_ask: 'Asks whether you want to remove this ally from your wallet. It is only removed from here: the business keeps your account and your appointments.', m_remove_ask_e: 'To remove a business you no longer go to.',
        m_al_ask: 'Opens a sheet that explains what happens when you ask for this service. When you continue, the business receives your name and your phone number and its schedule opens with this service already chosen; the business confirms your appointment. Nothing is paid here.', m_al_ask_e: 'You tap “Ask for it” on “Haircut” and pick your day and time.',
        m_al_go: 'Adds the business to your allies and opens its schedule with the chosen service.', m_al_go_e: 'After reading the sheet, you tap “Continue”.',
        m_al_more: 'Shows all the services of this business, or just the first ones.', m_al_more_e: 'When the business offers many services.',
        m_al_giro: 'Shows only the businesses of this type. You can pick one or several at once: tap them to turn them on and off. “All” clears them.', m_al_giro_e: 'To see barbershops and salons together.',
        m_al_retry: 'Asks for the list of allies again.', m_al_retry_e: 'If the internet dropped, tap here.',
        m_al_dm_off: 'Removes the sample business from your allies: the “Discover” list goes back to how it was. It is only a sample: nothing real is deleted.', m_al_dm_off_e: 'When you have seen how an ally looks and want to start over.',
        m_al_offers_only: 'Shows only the businesses that have offers. Tap it again to see them all.', m_al_offers_only_e: 'To quickly find where there is a special price.',
        m_al_space: 'Opens this business’s space: its cover, its promotions and its whole catalog, so you can ask for what you like.', m_al_space_e: 'To see everything a salon offers before asking.',
        m_al_promo: 'The promotions icon: lets you choose between seeing its promotions or going to the business to see its whole catalog. The number is how many promotions it has.', m_al_promo_e: 'If a salon has 2 promotions, you see them quickly here.',
        m_al_promo_go: 'Opens the business’s space: on “Promotions” if you want to see them, or on “Catalog” if you want to see everything it offers.', m_al_promo_go_e: 'See a garage’s promotions, or its complete catalog.',
        m_al_sp_tab: 'Switches between the business’s promotions and its complete catalog.', m_al_sp_tab_e: 'To go from Tuesday’s offer to all its services.',
        m_al_clear: 'Clears the search and the filters and shows every business again.', m_al_clear_e: 'When you searched for something and want to see everything again.',
        m_al_cf: 'Filter your allies: “All”, “Favorites” or one of your categories. Tap one to see only those businesses.', m_al_cf_e: 'Tap “Pets” to see only the vet and the groomer for your dog.',
        m_al_class: 'Opens “Classify”: there you give this business the category you want and mark it as a favorite with the star. Only you see it; the business does not find out.', m_al_class_e: 'Mark your barbershop with the star so it shows first on Home.',
        m_al_class_new: 'Create a category of your own: you give it a name and a color (up to 12). Then you can use it on any ally.', m_al_class_new_e: 'For example “Family”, in pink.',
        m_al_cl_pick: 'Pick how to classify this business. It is saved right away and only you see it.', m_al_cl_pick_e: 'Pick “Pets” for the vet.',
        m_al_cl_fav: 'Turns the star of this business on or off. Favorites show first in the Home summary.', m_al_cl_fav_e: 'Your usual barbershop, always at hand.',
        m_al_cl_new: 'Create your own category with the name and color you want.', m_al_cl_new_e: 'For example “For the business”.',
        m_al_cl_edit: 'Change the name or the color of this category, or remove it. If you remove it, the businesses that had it become not classified.', m_al_cl_edit_e: 'If you made a typo in the name.',
        m_al_cl_color: 'Pick the color of this category.', m_al_cl_color_e: 'The color shows on the label of each business.',
        m_al_cl_save: 'Saves the category.', m_al_cl_save_e: 'Then you can use it on any ally.',
        m_al_cl_back: 'Goes back to the list of categories without saving what you typed.', m_al_cl_back_e: 'If you no longer want to create it.',
        m_al_cl_del: 'Removes this category. The businesses that had it become not classified; your favorites are not touched.', m_al_cl_del_e: 'If you no longer use it.',
        m_pu_urgent: 'Choose whether you want a phone alert only when something is urgent: a morning summary with how many urgent things you have and a short alert when something urgent is about to start. It uses the same rules as your Home. It never has names or amounts. It is off by default.', m_pu_urgent_e: 'You pick “Full” and at 8 in the morning you get: “You have 2 urgent things today”.',
        m_pu_nudge_on: 'Turns on notifications on this phone: the phone asks for permission and from then on your appointments, the phrase of the day and the celebrations reach you even when the app is closed.', m_pu_nudge_on_e: 'To find out about your appointment without opening the app.',
        m_pu_nudge_later: 'Hides this invitation for 7 days. You can turn notifications on any time in Account › Notifications.', m_pu_nudge_later_e: 'If you do not want notifications today.',
        m_al_home_open: 'Opens this ally in the Allies tab: its appointment, its history and what it offers.', m_al_home_open_e: 'To see your appointment at the barbershop.', m_al_hm_page: 'Changes the “My allies” card: the first view is the summary of all your allies and the next ones are one per business, with what you have pending, your month and how often you usually go. You can also swipe the card or use the dots.', m_al_hm_page_e: 'Tap “Next” to see your month with the barbershop.',
        m_al_pin: 'Takes you to the “＋ Add an ally” form with this business’s code already typed, so you enter the PIN you used there.', m_al_pin_e: 'If you were already a customer of that barbershop, with another PIN.',
        h_s_start3_t: 'Activity', h_s_start3_w: 'Everything that happens in your account, in order, with the notices that need something from you on top.', h_s_start3_e: 'A confirmed appointment, an expense you recorded or a security notice.',
        h_s_start4_t: 'Account', h_s_start4_w: 'Your photo, at the top left: tap it to reach your profile, how the app looks, your security, your notifications, your data and help.', h_s_start4_e: 'Here you change your photo, your PIN or the hours you do not want notices.',
        h_s_fin1_t: 'Add an entry', h_s_fin1_w: 'The button to note an expense or an income. You can add a photo of the receipt.', h_s_fin1_e: 'You bought groceries: enter the amount, pick the category and save.',
        h_s_fin2_t: 'The sections', h_s_fin2_w: 'The month Summary (income and expenses by category), the Entries history, your Budget (a cap per category), your savings Goals and your Debts & investments (what you owe, what you invested and what you lent).', h_s_fin2_e: 'You set a cap on Food and see how much you have used this month.',
        h_s_fin3_t: 'The month', h_s_fin3_w: 'With the arrows you change the month: what is below belongs to that month.', h_s_fin3_e: 'To see what you spent last month.',
        h_s_fin4_t: 'Download your data', h_s_fin4_w: 'You download your entries in a file, to keep them or open them in a spreadsheet.', h_s_fin4_e: 'Before the year ends, you download everything and keep it.',
        h_s_inv1_t: 'Quick expense', h_s_inv1_w: 'You enter the total and where it was; the rest fills itself in and you complete it when you can.', h_s_inv1_e: 'You filled up on gas: tap “Quick expense”, enter $500 and the gas station, and save.',
        h_s_inv2_t: 'How you are doing', h_s_inv2_w: 'How much is already invoiced, how much is left to request and what is overdue or has a problem. Tap a figure or a bar to see those expenses.', h_s_inv2_e: 'To see at a glance if something is about to expire.',
        h_s_inv3_t: 'Filter your expenses', h_s_inv3_w: 'To see only the ones left to request, the overdue ones or the ones already invoiced.', h_s_inv3_e: 'Only the “Overdue” ones.',
        h_s_inv4_t: 'My RFCs', h_s_inv4_w: 'The name and tax ID they will invoice you with. “My RFC” is yours and “My RFCs” are the others (your business, a relative…); the easiest way is to upload your tax situation certificate so your details match exactly.', h_s_inv4_e: 'Yours in “My RFC” and your business in “My RFCs”.',
        h_s_inv5_t: 'My rules and deadlines', h_s_inv5_w: 'Rules pick the RFC for you when you enter an expense; you can always change it by hand.', h_s_inv5_e: 'Travel expenses go to your business RFC.',
        h_s_space1_t: 'Your spaces', h_s_space1_w: 'The spaces you are already in: expenses and goals shared with other people.', h_s_space1_e: 'The one for your home, with your partner.',
        h_s_space2_t: 'Create a space', h_s_space2_w: 'You start a new one and give it a name. Then you invite whoever you want.', h_s_space2_e: '“Home”: rent, groceries and utilities.',
        h_s_space3_t: 'I have a code', h_s_space3_w: 'If someone sent you an invitation code, you type it here to join their space.', h_s_space3_e: 'Your sister gives you the code and you join the family space.',
        m_tab_home: 'Takes you back to your starting screen.', m_tab_home_e: 'To see what is next and your services.', m_tab_services: 'The app services are here: Finances, Invoices and more.', m_tab_services_e: 'To open Finances or try a new service.', m_tab_news: 'The news, just to look at: the phrase of the day, the celebrations and your allies’ promotions.', m_tab_news_e: 'To read today’s phrase and see what is celebrated and what offers there are. Every morning you get a notice with the phrase (change it in Account › Notifications › News).', m_tab_act: 'Everything you do in your account and in each service —create, change, delete, download, sign…—, in order. It never shows amounts or locations.', m_tab_act_e: 'To check what you did yesterday, or what you deleted, and what notices you have.', m_tab_me: 'Your photo at the top opens your profile and the app settings.', m_tab_me_e: 'To change your photo, your PIN or your notifications.',
        m_bell: 'This is where notices that need something from you arrive.', m_bell_e: 'A confirmed appointment or a payment to review.',
        m_svc_open: 'Opens that service.', m_svc_open_e: 'To record an expense, you open Finances.',
        m_svc_soon: 'This service is not open for you yet. When it is, its «Open» button will show up here.', m_svc_soon_e: '«Loans» says «Coming soon»: it cannot be used yet.',
        m_svc_tbd: 'This service is still being defined: there is nothing to open for now.', m_svc_tbd_e: '«GPS» says «To be defined»: for now you only see its name.',
        m_um_info: 'Opens the short story of the service: what it is, how it works, what you can do and what to watch out for. At the end you can try it or subscribe.', m_um_info_e: 'In “Investments” you watch it before deciding whether to try it.', m_um_flip: 'Flips the card to show how the service works and its buttons. Tap it again to go back to the front.', m_um_flip_e: 'Tap the “Invoices” card and see the steps to subscribe.', m_um_filter: 'Shows only some services: the ones you already use, the ones you can try or the ones waiting for confirmation.', m_um_filter_e: 'Tap “Available” to see the ones you do not use yet.', m_um_tap: 'Tap the right side to go to the next slide and the left side to go back. If you keep your finger down, it pauses.', m_um_tap_e: 'To read a text calmly, keep your finger on the screen.', m_um_prev: 'Goes back to the previous slide of the story.', m_um_prev_e: 'You skipped something and want to read it again.', m_um_next: 'Moves on to the next slide of the story.', m_um_next_e: 'You already read this one and want to continue.', m_um_pause: 'Stops or resumes the automatic advance of the story.', m_um_pause_e: 'You need more time to read a slide.', m_home_strip: 'Moves the strip of icons on the card to show the hidden ones. The arrows appear on the side where there is still more; you can also swipe the strip with your finger.', m_home_strip_e: 'Tap the right arrow to reach Connect.', m_home_next_cal: 'Opens your Calendar on the day of that event, to see it in full or change it.', m_home_next_cal_e: 'Tap the row marked “Tomorrow” to go to that day.', m_home_page: 'Changes the card at the top: from the summary to the view of each service you already have (with its name and the most important thing about it). Tap an icon in the strip to jump straight to that service; swiping the card with your finger does the same.', m_home_page_e: 'Tap the Invoices icon to see them right away, without going through Finances.', m_home_top: 'Takes you up to the Your Umbral summary at the top of the screen.', m_home_top_e: 'When you scrolled far down and want to see the ring again.', m_home_view: 'Choose how the summary at the top looks: big title, banner with numbers or big number. It stays that way on this phone.', m_home_view_e: 'If you prefer the huge number in the middle instead of the banner.', m_home_view_set: 'Switches the header of Your Umbral to this view.', m_home_view_set_e: 'Tap “Banner with numbers” to go back to the usual one.', m_home_eye: 'Open, the ring shows a line with the name and status of each service, and amounts are visible. Closed, the ring stays clean and amounts are hidden. It stays that way on this phone.', m_home_eye_e: 'When someone is looking at your screen.', m_home_today: 'Takes you to “Needs your attention”: what is worth handling now.', m_home_today_e: 'An invoice to request or a payment that is due.', m_home_seg: 'Each part of the ring is an Umbral service, and so is its line with the name. Tap it to see how it is going: its summary if you have it, or what it is and how to try it if you do not. Inside a service card, the top is a single row (back, its name and the eye) and «Open…» at the bottom takes you to its screen. Its main chart is always there: with no data yet it shows dotted and says «No data yet»; if the service is only in its trial, a big ring counts your days. If the service has no screen yet, the bottom says «What this service is»: it tells you what it is about. In Calendar, the chart is «Your week at a glance»: seven columns (one per day) and four figures: Today, Tomorrow, Next 7 days and To handle (what is overdue and still not done, with a warning sign and stripes). They are the same figures you see on the Calendar screen, with the layers you left on there; they are only counts, never the names of your events.', m_home_seg_e: 'Tap the green part of Finances to see your balance.', m_home_q_expense: 'Opens the form to note an expense, without going through Finances first.', m_home_q_expense_e: 'Today’s coffee: $45.', m_home_q_income: 'Opens the form to note income.', m_home_q_income_e: 'Your paycheck.', m_home_q_invoice: 'Opens the form to save an expense you need an invoice for.', m_home_q_invoice_e: 'Today’s gas.', m_home_q_biz: 'Takes you to Services to add a business with its code or QR.', m_home_q_biz_e: 'The code your gym gave you.', m_home_go: 'Opens the service.', m_home_go_e: 'To note your entries or check your invoices.', m_home_close: 'Closes this sheet and takes you back to home.', m_home_close_e: 'When you have seen what you wanted.', m_pay_open: 'Takes you to the payment sheet of this service: the account to deposit to, the concept and uploading your receipt.', m_pay_open_e: 'You asked to subscribe to “Invoices”: you tap “See how to pay” and see the details.', m_pay_copy: 'Copies that item (bank, holder, CLABE or concept) so you can paste it in your bank’s app.', m_pay_copy_e: 'You tap “Copy” on the CLABE and paste it in the transfer.', m_pay_up: 'Moves on to uploading the screenshot or photo of your payment receipt.', m_pay_up_e: 'You already made the transfer from your bank and want to let the team know.', m_pay_later: 'Closes the sheet without uploading anything: your request stays saved and you can pay later.', m_pay_later_e: 'You have not made the transfer yet: you do it later.', m_pay_take: 'Opens the camera to photograph your receipt.', m_pay_take_e: 'You have the receipt printed and take a photo of it.', m_pay_pick: 'Choose the screenshot of your receipt from your gallery.', m_pay_pick_e: 'Your bank gave you a screenshot and you choose it.', m_pay_send: 'Sends your receipt to the SGN team, who review it and confirm your payment.', m_pay_send_e: 'You chose the screenshot and tap “Send receipt”.', m_pay_view: 'Shows the receipt you sent.', m_pay_view_e: 'You want to check you uploaded the right image.', m_pay_sent: 'Takes you to the follow-up of your receipt: sent and under review.', m_pay_sent_e: 'After sending it, you see where it stands.', m_pay_how: 'Goes back to the payment details without sending anything.', m_pay_how_e: 'You chose an image but want to check the account again.', m_um_to_try: 'Moves from the explanation to starting your free trial of this service.', m_um_to_try_e: 'You read what it is and you want to try it.', m_um_to_sub: 'Moves from the explanation to asking to subscribe to this service.', m_um_to_sub_e: 'You want to subscribe without going through the trial.',
        m_um_try: 'Opens a sheet that explains what the service is and shows its plan, price and trial days. There you confirm to start your free trial (once per service). Nothing is charged.', m_um_try_e: 'In “Invoices” you see how many trial days you get and confirm.',
        m_um_sub: 'Opens a sheet that explains what the service is and lets you ask to subscribe. It only sends a request to the SGN team, which confirms it by hand: nothing is paid and no cards are stored here.', m_um_sub_e: 'When your trial ends, you ask to keep the service here.',
        m_um_confirm: 'Confirms what you opened: start your free trial or send your subscription request.', m_um_confirm_e: '“Start my free trial” opens the service right away.',
        m_um_contact: 'Opens a sheet so the SGN team contacts you about this service. You decide: nothing is sent until you agree, it costs nothing and does not commit you. If you already asked, here you see how your request is going.', m_um_contact_e: 'In “Invoices” you have questions and want it explained to you.',
        m_um_pref: 'Choose the time you prefer to be contacted. It is optional: tap again to remove it.', m_um_pref_e: '“Afternoon” if you prefer a call after lunch.',
        m_um_ct_send: 'Sends your request to the SGN team. It only turns on when you check that you agree to be contacted.', m_um_ct_send_e: 'You check the box, choose “Afternoon” and send.',
        m_um_ct_edit: 'Change your email or your best time. Your request stays as it was.', m_um_ct_edit_e: 'You want them to write to a different email.',
        m_um_ct_withdraw: 'Withdraws your request: SGN stops contacting you and your email and best time are deleted. You can ask again later.', m_um_ct_withdraw_e: 'You no longer want to be contacted.',
        m_um_ct_withdraw_yes: 'Confirms that you withdraw your request.', m_um_ct_withdraw_yes_e: 'SGN will no longer contact you.', m_um_ct_keep: 'Leaves your request as it was.', m_um_ct_keep_e: 'You changed your mind.',
        m_um_retry: 'Asks again for the billing details of this service.', m_um_retry_e: 'If your internet dropped, tap here.',
        m_dt_news: 'Opens “Today”: today’s phrase, celebration and promotions from your allies. From there you can go to News.', m_dt_news_e: 'You want a quick look at today without leaving where you are.', m_dt_phr_open: 'Opens “Today” so you can read the whole phrase of the day and share it.', m_dt_phr_open_e: 'You want to read it calmly or send it to someone.', m_dt_disc: 'Opens the space of an Umbral business that is not yet your ally, so you can get to know it.', m_dt_disc_e: 'You want to see what a new business offers.', m_dt_more: 'Opens the full News screen: today at the top and the last few days below.', m_dt_more_e: 'You want to see yesterday or the upcoming dates.', m_dt_next: 'Opens the celebration of the next date: what is celebrated and its traditions.', m_dt_next_e: 'Christmas Eve is close and you want to know more.', m_dt_see: 'Opens the celebration: what is celebrated and its traditions. You can share it there.', m_dt_see_e: 'Las Posadas begin today and you want to know about them.', m_dt_fest: 'Opens the celebration of that date.', m_dt_fest_e: 'You want to see the traditions of Three Kings Day.', m_dt_share: 'Shares the name and the phrase of this date with the app you choose. Nothing of yours is shared.', m_dt_share_e: 'Sending “Las Posadas begin today!” to your family.',
        m_dt_cat: 'Choose what to see in News: celebrations, phrases or promotions. You can leave one or several on; “All” shows them together.', m_dt_cat_e: 'Tap “Phrases” and “Promotions” to see only those two.', m_dt_phrase_share: 'Shares today’s phrase with the app you choose. Nothing of yours is shared.', m_dt_phrase_share_e: 'Sending the phrase of the day to a friend.', m_dt_promo: 'Opens the business that offers this promotion, in Allies.', m_dt_promo_e: 'Seeing “Dental cleaning” from your clinic.', m_dt_promo_all: 'Opens Allies, where all the offers of your businesses are.', m_dt_promo_all_e: 'When there are more promotions than fit here.',
        m_add_toggle: 'Opens or closes the form to add an ally with its code or the address of its QR. If you were already its customer, it also asks for the PIN you used there.', m_add_toggle_e: 'Your barbershop gave you its code: you type it here and that is it.',
        m_owned_preview: 'Opens the app your business customers see, just to look at it. The appointments you see are examples and nothing is saved.', m_owned_preview_e: 'To check how your business looks before sending its QR to a customer.',
        m_me_profile: 'Your profile in a single list: photo and name, About me, investor, your RFC, your other RFCs and mobile number.', m_me_profile_e: 'You fill it in once and all your services read it.', m_me_look: 'How the app looks inside: color, theme, text size and the order of your services.', m_me_look_e: 'To use dark mode or bigger text.',
        m_me_app: 'How your app looks on your phone: its name, its icon and how to install it.', m_me_app_e: 'To put your photo as the icon or your name on the home screen.', m_me_security: 'Your PIN and the devices where your account is open.', m_me_security_e: 'To change your PIN or close the session on another phone.',
        m_me_privacy: 'Who sees what of your account.', m_me_privacy_e: 'To decide whether businesses see your photo.', m_me_notif: 'Which notices you want to see and how much shows on your phone screen.', m_me_notif_e: 'So they do not notify you at night.', m_me_data: 'Your data: what you keep and how to download or delete it.', m_me_data_e: 'To download your entries.', m_me_help: 'Tours, Help mode and what to do if you forget your PIN.', m_me_help_e: 'To repeat a tour.', m_me_legal: 'The privacy notice and the terms of use.', m_me_legal_e: 'To read how your data is protected.', m_me_idle: 'After how many minutes without using the app you are warned, and how often the PIN is asked.', m_me_idle_e: 'To be asked for the PIN more often.',
        m_me_updates: 'What SGN changed in the system, with “What changed” and “What it is for”. Just to read; the number says how many you have not read.', m_me_updates_e: 'To find out that the greeting now changes with the time of day.', m_upd_filter: 'Choose between seeing all the updates or only the new ones, the ones you had not read yet.', m_upd_filter_e: 'Tap “New” to see only what you had not seen.', m_upd_retry: 'Asks again for the list of updates.', m_upd_retry_e: 'If your internet dropped, tap here.',
        m_legal_accept: 'Saves that you accepted the texts (with the date and version) and lets you in. It turns on when you tick every box.', m_legal_accept_e: 'You tick the boxes and tap “Continue”.', m_legal_read: 'Opens the full text in another tab, without losing this screen.', m_legal_read_e: 'You tap “Read”, read it and come back here.', m_legal_box: 'The box to accept a text. It always starts empty: you tick it yourself, on purpose, after reading.', m_legal_box_e: 'You tick “I read the Privacy notice”.',
        m_lang: 'Changes the language of the app.', m_lang_e: 'From Spanish to English, or back.', m_logout: 'Closes your session on this phone.', m_logout_e: 'So nobody else gets into your account from here.', m_delete: 'Deletes your account and everything you saved. It cannot be undone.', m_delete_e: 'If you no longer want to use the app.', m_invite: 'Invite someone to use the app.', m_invite_e: 'To share the link with them.',
        m_install: 'Puts the app on your phone’s home screen.', m_install_e: 'To open it like any other app.', m_back: 'Goes back to the previous screen.', m_back_e: 'From Security to Account.', m_more: 'Shows more.', m_more_e: 'To see the rest of the list.',
        m_act_cat: 'Choose which kind of activity to see.', m_act_cat_e: 'Only notices, or only Finances.', m_act_opts: 'More options to filter what you see.', m_act_opts_e: 'For example, the period.', m_act_download: 'Downloads to Excel what you are looking at, with the filters you have on (kinds, service, dates, status, amount and search).', m_act_download_e: 'You filter only Invoices of this month and download that list to keep it.',
        m_fin_add: 'Records a new expense or income.', m_fin_add_e: 'You bought groceries: enter the amount and save.', m_fin_month: 'Changes the month.', m_fin_month_e: 'To see last month.', m_fin_kind: 'Choose whether what you enter is an expense or an income.', m_fin_kind_e: 'If you paid for groceries, it is an expense.', m_fin_filter: 'Filters the history: everything, only income or only expenses.', m_fin_filter_e: 'Only what came in.', m_fin_goal: 'Creates a savings goal.', m_fin_goal_e: 'Saving for a trip.', m_fin_download: 'Downloads your entries in a file.', m_fin_download_e: 'To open it in a spreadsheet.', m_fin_download_items: 'Downloads your debts, investments and loans in a file.', m_fin_download_items_e: 'To open it in a spreadsheet.',
        m_fin_sub: 'Changes the Finances section: Summary, Entries, Budget, Goals, Debts, Investments or Loans. The row slides sideways: drag it to see them all.', m_fin_sub_e: 'To go from the Summary to your investments.',
        m_fin_item_new: 'Adds a debt, an investment or a loan.', m_fin_item_new_e: 'You owe a store $5,000: note it with its name and amount.', m_fin_item_open: 'Opens the record to see its history and note payments.', m_fin_item_open_e: 'To note a payment on your debt.',
        m_fin_ev: 'Notes a payment, collection, deposit or withdrawal. It also appears in Entries.', m_fin_ev_e: 'You paid $500 of your debt: note it and what is left goes down.', m_fin_val: 'Enter what your investment is worth today.', m_fin_val_e: 'Your bank says it is now worth $10,500.',
        m_fin_trend_table: 'Switches between the chart of the last months and the same figures in a table.', m_fin_trend_table_e: 'To read the income and expenses of each month one by one.', m_fin_cats_all: 'Shows all your expense categories, or groups the smaller ones again.', m_fin_cats_all_e: 'To see how much you spent on Health or Education.',
        m_fin_item_edit: 'Changes the details of the record.', m_fin_item_edit_e: 'Fix the name or the due date.', m_fin_item_del: 'Deletes the record. The entries you already noted stay.', m_fin_item_del_e: 'When you no longer want to track that debt.', m_fin_ev_del: 'Removes this entry from the record and from Entries.', m_fin_ev_del_e: 'If you got the amount wrong.', m_svc_home: 'Goes back to Home.', m_svc_home_e: 'When you finish in Finances or in Invoices.',
        m_inv_add: 'Opens “Quick expense”: you enter the total and where it was, and the rest fills itself in.', m_inv_add_e: 'Today’s gas: $500 and the gas station, in 3 taps.', m_inv_filter: 'Filters your invoices by status.', m_inv_filter_e: 'Only the pending ones.', m_inv_sort: 'Changes the order of the list.', m_inv_sort_e: 'Newest first.', m_inv_alerts: 'The notices about your invoices.', m_inv_alerts_e: 'An invoice that takes too long.', m_inv_rules: 'The rules you set for your invoices.', m_inv_rules_e: 'How long to wait before notifying you.', m_inv_download: 'Downloads your invoices in a file.', m_inv_download_e: 'For your accountant.',
        m_sp_new: 'Creates a shared space.', m_sp_new_e: '“Home”, with your partner.', m_sp_join: 'Joins a space with an invitation code.', m_sp_join_e: 'The code your sister gave you.', m_sp_open: 'Opens that space.', m_sp_open_e: 'To see its expenses and goals.', m_sp_invite: 'Invites someone to this space.', m_sp_invite_e: 'So they record with you.',
    },
};

// Modo ayuda: de un elemento tocado a su explicación. Primero por la acción exacta (data-act + su dato), luego por familia; sin nada = explicación general.
const BY_ACT = {
    'al-cf': 'al_cf', 'al-class': 'al_class', 'al-class-new': 'al_class_new', 'al-cl-pick': 'al_cl_pick', 'al-cl-fav': 'al_cl_fav', 'al-cl-new': 'al_cl_new', 'al-cl-edit': 'al_cl_edit', 'al-cl-color': 'al_cl_color', 'al-cl-save': 'al_cl_save', 'al-cl-back': 'al_cl_back', 'al-cl-del': 'al_cl_del', 'al-home-open': 'al_home_open', 'al-hm-page': 'al_hm_page', 'pu-nudge-on': 'pu_nudge_on', 'pu-nudge-later': 'pu_nudge_later',
    'al-dm-off': 'al_dm_off', 'al-offers-only': 'al_offers_only', 'al-clear': 'al_clear', 'al-space': 'al_space', 'al-promo': 'al_promo', 'al-promo-go': 'al_promo_go', 'al-sp-tab': 'al_sp_tab',
    'upd-filter': 'upd_filter', 'upd-retry': 'upd_retry',
    'dt-news': 'dt_news', 'dt-phrase-open': 'dt_phr_open', 'dt-more': 'dt_more', 'dt-disc': 'dt_disc', 'dt-next': 'dt_next', 'dt-see': 'dt_see', 'dt-fest': 'dt_fest', 'dt-share': 'dt_share', 'dt-cat': 'dt_cat', 'dt-phrase-share': 'dt_phrase_share', 'dt-promo': 'dt_promo', 'dt-promo-all': 'dt_promo_all', 'dt-back': 'back', 'dt-retry': 'um_retry',
    'legal-accept': 'legal_accept', 'legal-read': 'legal_read', 'legal-box': 'legal_box',
    'av-open': 'av_open', 'av-random': 'av_random', 'av-undo': 'av_undo', 'av-redo': 'av_redo', 'av-cancel': 'av_cancel', 'av-use': 'av_use', // «Crear mi avatar»: sus textos viven en mi-avatar.js
    'av-start-build': 'av_start_build', 'av-start-photo': 'av_start_photo', 'av-start-random': 'av_random', 'av-look': 'av_look', 'av-ov': 'av_ov', 'av-ov-canvas': 'av_ov_canvas', 'av-photo-go': 'av_photo_go', 'av-photo-guide': 'av_photo_guide', 'av-photo-only': 'av_photo_only', 'av-photo-other': 'av_photo_other', 'av-photo-back': 'av_photo_back', 'av-guide': 'av_guide', 'av-mix': 'av_mix', 'av-guide-adjust': 'av_guide_adjust', 'av-guide-drop': 'av_guide_drop', // …y la hoja de tres caminos, «Partir de mi foto», la guía y los looks (2026-12-22)
    bell: 'bell', lang: 'lang', logout: 'logout', 'delete-ask': 'delete', invite: 'invite', install: 'install', 'me-back': 'back', 'svc-back': 'back', 'notices-back': 'back', 'fin-home': 'svc_home', 'inv-home': 'svc_home', 'act-back': 'back', 'fin-more': 'more', 'inv-more': 'more', 'sp-more': 'more', 'act-more': 'more',
    'add-toggle': 'add_toggle', 'owned-preview': 'owned_preview', 'fin-open': 'svc_open', 'inv-open': 'svc_open', 'sp-open': 'svc_open', 'svc-open': 'svc_open', 'svc-soon': 'svc_soon', 'svc-tbd': 'svc_tbd', 'svc-consent': 'svc_open', 'um-try': 'um_try', 'um-sub': 'um_sub', 'um-info': 'um_info', 'um-flip': 'um_flip', 'um-filter': 'um_filter', 'um-tap': 'um_tap', 'um-prev': 'um_prev', 'um-next': 'um_next', 'um-pause': 'um_pause', 'al-ask': 'al_ask', 'al-go': 'al_go', 'al-more': 'al_more', 'al-giro': 'al_giro', 'al-retry': 'al_retry', 'al-pin': 'al_pin', 'al-open': 'al_open', 'al-back': 'al_back', 'al-app': 'al_app', 'al-again': 'al_again', 'al-svc': 'al_svc', 'al-videos': 'al_videos', 'al-add': 'al_add', 'al-rq': 'al_rq', 'al-rq-go': 'al_add', 'al-find': 'al_find', 'al-svcs-more': 'al_svcs_more', 'al-offer': 'al_offer', 'al-offers-more': 'al_offers_more', 'hide-toggle': 'hide_toggle', 'remove-ask': 'remove_ask', 'home-eye': 'home_eye', 'home-view': 'home_view', 'home-view-set': 'home_view_set', 'home-page': 'home_page', 'home-strip': 'home_strip', 'home-next-cal': 'home_next_cal', 'home-today': 'home_today', 'home-top': 'home_top', 'home-seg': 'home_seg', 'home-q-expense': 'home_q_expense', 'home-q-income': 'home_q_income', 'home-q-invoice': 'home_q_invoice', 'home-q-biz': 'home_q_biz', 'home-go': 'home_go', 'home-close': 'home_close', 'pay-open': 'pay_open', 'pay-close': 'back', 'pay-copy': 'pay_copy', 'pay-up': 'pay_up', 'pay-later': 'pay_later', 'pay-take': 'pay_take', 'pay-pick': 'pay_pick', 'pay-send': 'pay_send', 'pay-view': 'pay_view', 'pay-sent': 'pay_sent', 'pay-how': 'pay_how', 'pay-retry': 'um_retry', 'um-to-try': 'um_to_try', 'um-to-sub': 'um_to_sub', 'um-confirm': 'um_confirm', 'um-retry': 'um_retry', 'um-contact': 'um_contact', 'um-to-contact': 'um_contact', 'um-pref': 'um_pref', 'um-ct-send': 'um_ct_send', 'um-ct-edit': 'um_ct_edit', 'um-ct-withdraw': 'um_ct_withdraw', 'um-ct-withdraw-yes': 'um_ct_withdraw_yes', 'um-ct-keep': 'um_ct_keep', 'um-close': 'back', 'learn-open': 'svc_open', 'opp-open': 'opp_offer',
    'fin-add': 'fin_add', 'fin-month': 'fin_month', 'fin-kind': 'fin_kind', 'fin-filter': 'fin_filter', 'fin-goal-new': 'fin_goal', 'fin-goal-add-open': 'fin_goal', 'fin-download': 'fin_download', 'fin-trend-table': 'fin_trend_table', 'fin-cats-all': 'fin_cats_all',
    'fin-item-new': 'fin_item_new', 'fin-item-open': 'fin_item_open', 'fin-ev-open': 'fin_ev', 'fin-val-open': 'fin_val', 'fin-item-edit': 'fin_item_edit', 'fin-item-del-ask': 'fin_item_del', 'fin-ev-del-ask': 'fin_ev_del', 'fin-download-items': 'fin_download_items', 'fin-item-back': 'back', 'fin-item-form-back': 'back', 'fin-sub': 'fin_sub',
    'svcnav-umbral': 'svcnav_umbral', 'svcnav-more': 'svcnav_more', 'inv-main': 'inv_main', 'inv-ents': 'inv_ents', 'sp-sub': 'sp_sub', 'sp-list': 'sp_list', 'adv-section': 'opp_section', 'opp-pick': 'opp_pick', 'opp-back': 'opp_back', 'opp-back-detail': 'opp_back', 'opp-back-pick': 'opp_back', 'opp-profile-back': 'opp_back', 'opp-profile': 'opp_profile', 'opp-vista': 'opp_vista', 'opp-view-sel': 'opp_vpick', 'opp-view-ok': 'opp_vok', 'opp-amt': 'opp_amt', 'opp-other': 'opp_other', 'opp-tab': 'opp_tab', 'opp-continue': 'opp_continue', 'opp-ack1': 'opp_ack1', 'opp-ack2': 'opp_ack2', 'opp-withdraw-ask': 'opp_withdraw', 'opp-withdraw-do': 'opp_withdraw_yes', 'opp-reload': 'opp_reload', 'adv-pick': 'adv_pick', 'adv-back-home': 'adv_back', 'adv-back-pick': 'adv_back', 'adv-vista': 'adv_vista', 'adv-view-sel': 'adv_vpick', 'adv-view-ok': 'adv_vok', 'adv-amt': 'adv_amt', 'adv-other': 'adv_other', 'adv-tab': 'adv_tab', 'adv-continue': 'adv_continue', 'adv-ack': 'adv_ack', 'adv-cancel-ask': 'adv_cancel', 'adv-cancel-do': 'adv_cancel', 'adv-wrong-ask': 'adv_wrong', 'adv-wrong-do': 'adv_wrong', 'adv-reload': 'adv_reload', 'ln-section': 'opp_section', 'learn-back': 'learn_back',
    'ln-pick': 'ln_pick', 'ln-back-home': 'ln_back', 'ln-back-pick': 'ln_back', 'ln-vista': 'ln_vista', 'ln-view-sel': 'ln_vpick', 'ln-view-ok': 'ln_vok', 'ln-amt': 'ln_amt', 'ln-change': 'ln_amt', 'ln-other': 'ln_other', 'ln-tab': 'ln_tab', 'ln-term': 'ln_term', 'ln-continue': 'ln_continue', 'ln-ack': 'ln_ack', 'ln-ally': 'ln_ally', 'ln-cancel-ask': 'ln_cancel', 'ln-cancel-do': 'ln_cancel', 'ln-revoke-do': 'ln_revoke', 'ln-revoke-ask': 'ln_revoke', 'ln-review': 'ln_review', 'ln-reload': 'ln_reload',
    'inv-add': 'inv_add', 'inv-biz': 'inv_biz', 'inv-biz-open': 'inv_biz_open', 'inv-biz-add': 'inv_biz_add', 'inv-biz-more': 'inv_biz_more', 'inv-biz-back': 'inv_biz_back', 'inv-biz-edit': 'inv_biz_edit', 'inv-biz-cancel': 'inv_biz_cancel', 'inv-biz-save': 'inv_biz_save', 'inv-biz-win-save': 'inv_biz_win_save', 'inv-biz-rm-ask': 'inv_biz_rm', 'inv-biz-rm-do': 'inv_biz_rm', 'inv-biz-win': 'inv_biz_win', 'inv-biz-win-default': 'inv_biz_win_default', 'inv-biz-exp': 'inv_biz_exp', 'inv-biz-exp-more': 'inv_biz_more', 'inv-biz-capture': 'inv_biz_capture', 'inv-biz-link': 'inv_biz_link', 'inv-filter': 'inv_filter', 'inv-sort': 'inv_sort', 'inv-alerts': 'inv_alerts', 'inv-rules': 'inv_rules', 'inv-download': 'inv_download',
    'sp-new': 'sp_new', 'sp-join': 'sp_join', 'sp-open-space': 'sp_open', 'sp-invite': 'sp_invite',
    'nt-open': 'svc_open', 'nt-umbral': 'nt_umbral', 'nt-tab': 'nt_tab', 'nt-filter': 'nt_filter', 'nt-cat-filter': 'nt_catfilter', 'nt-new': 'nt_new', 'nt-open-note': 'nt_note', 'nt-more': 'nt_more', 'nt-retry': 'um_retry', 'nt-back': 'back', 'nt-edit': 'nt_edit', 'nt-pin-toggle': 'nt_pin', 'nt-del-ask': 'nt_del', 'nt-item': 'nt_item', 'nt-idone': 'nt_idone', 'nt-pinsw': 'nt_pinsw',
    'nt-cancel': 'nt_cancel', 'nt-save': 'nt_save', 'nt-pick-cat': 'nt_pickcat', 'nt-add-item': 'nt_additem', 'nt-rm-item': 'nt_rmitem', 'nt-cat-new': 'nt_catnew', 'nt-cat-edit': 'nt_catedit', 'nt-cat-open': 'nt_catopen', 'nt-cat-suggest': 'nt_catsuggest', 'nt-cat-color': 'nt_catcolor', 'nt-cat-icon': 'nt_caticon', 'nt-cat-del-ask': 'nt_catdel',
    'nt-kind-pick': 'nt_kindpick', 'nt-tile': 'nt_tile', 'nt-filters-open': 'nt_filters', 'nt-fopt': 'nt_fopt', 'nt-fd-clear': 'nt_fclear', 'nt-f-apply': 'nt_fapply', 'nt-f-clear': 'nt_fclear', 'nt-f-remove': 'nt_fremove', 'nt-status': 'nt_status', 'nt-hist-more': 'nt_histmore', 'nt-pick-status': 'nt_pickstatus', 'nt-pick-prio': 'nt_pickprio', 'nt-dates-toggle': 'nt_dates', 'nt-clear-date': 'nt_cleardate', 'nt-view': 'nt_view', 'nt-bstate': 'nt_bstate', 'nt-bpick': 'nt_bpick', 'nt-gspan': 'nt_gspan', 'nt-gnav': 'nt_gnav',
    'nt-download': 'nt_download', 'nt-data-ask': 'nt_datadel', 'nt-queue-ask': 'nt_queue', 'nt-failed-discard': 'nt_failed', 'nt-del-do': 'nt_del_do', 'nt-discard-do': 'nt_discard_do', 'nt-queue-discard-do': 'nt_queue_do', 'nt-cat-del-do': 'nt_catdel_do', 'nt-logout-do': 'nt_logout_do',
    'cal-open': 'svc_open', 'cal-umbral': 'cal_umbral', 'cal-tab': 'cal_tab', 'cal-prev': 'cal_prev', 'cal-next': 'cal_next', 'cal-today': 'cal_today', 'cal-day': 'cal_day', 'cal-day-open': 'cal_day', 'cal-new': 'cal_new', 'cal-ev': 'cal_ev', 'cal-notes': 'cal_notes', 'cal-mode': 'cal_mode', 'cal-more': 'cal_more', 'cal-layer': 'cal_layer', 'cal-filter': 'cal_filter', 'cal-retry': 'cal_retry',
    'cal-color': 'cal_color', 'cal-remind': 'cal_remind', 'cal-clear': 'cal_clear', 'cal-cancel': 'cal_cancel', 'cal-del-ask': 'cal_delask', 'cal-download': 'cal_download', 'cal-data-ask': 'cal_datadel', 'cal-queue-ask': 'cal_queue', 'cal-failed-discard': 'cal_failed', 'cal-del-do': 'cal_del_do', 'cal-discard-do': 'cal_discard_do', 'cal-queue-discard-do': 'cal_queue_do', 'cal-logout-do': 'cal_logout_do',
    'cal-view': 'cal_view', 'cal-ym': 'cal_ym', 'cal-open-day': 'cal_openday', 'cal-cmp-start': 'cal_cmp', 'cal-cmp-exit': 'cal_cmpexit', 'cal-cmp-rm': 'cal_cmprm', 'cal-cmp-pick': 'cal_cmppick',
    'cal-qday': 'cal_qday', 'cal-pick-day': 'cal_pday', 'cal-qtime': 'cal_qtime', 'cal-pick-start': 'cal_pstart', 'cal-pick-end': 'cal_pend', 'cal-pick-endday': 'cal_pendday', 'cal-dur': 'cal_qdur', 'cal-more-details': 'cal_moredet', 'cal-allday': 'cal_allday', 'cal-add-day': 'cal_addday', 'cal-slot': 'cal_slot', 'cal-keep': 'cal_keep', 'cal-save': 'cal_save',
    'act-download': 'act_download',
};
// Calendario, detalle al tocar (2026-12-22): los botones de la hoja de detalle de mi-cal.js (sus explicaciones m_cal_detail* viven en ese archivo)
Object.assign(BY_ACT, { 'cal-detail': 'cal_detail', 'cal-detail-close': 'cal_detail_close', 'cal-detail-go': 'cal_detail_go', 'cal-detail-edit': 'cal_detail_edit', 'cal-detail-day': 'cal_openday' });
// Actividad como calendario y filtros (2026-12-21): los botones de mi-act.js y de la hoja de mi-actfilter.js (sus explicaciones m_af_* viven en esos dos archivos); «cal-act-all» es de mi-cal.js (m_cal_actall)
Object.assign(BY_ACT, { 'act-view': 'af_view', 'act-prev': 'af_prev', 'act-next': 'af_next', 'act-today': 'af_today', 'act-day': 'af_day', 'act-open-cal': 'af_opencal', 'act-cmp': 'af_cmp', 'act-cmp-year': 'af_cmpy', 'act-cmp-off': 'af_cmpoff', 'act-ym': 'af_ym', 'act-oy': 'af_oy', 'act-ty': 'af_ty', 'act-f-open': 'af_open', 'act-f-close': 'af_close', 'act-f-ty': 'af_fty', 'act-f-svc': 'af_fsvc', 'act-f-when': 'af_fwhen', 'act-f-st': 'af_fst', 'act-f-mo': 'af_fmo', 'act-f-clear': 'af_clear', 'act-f-apply': 'af_apply', 'act-f-saved': 'af_saved', 'act-f-saved-del': 'af_saved_del', 'act-f-save': 'af_save', 'act-f-save-do': 'af_save_do', 'act-f-save-cancel': 'af_save_cancel', 'cal-act-all': 'cal_actall' });
// Próximamente (2026-12-22): la ficha del Inicio, la tarjeta de Servicios y los botones de la pantalla «Qué es» (mi-soon.js); sus explicaciones m_soon_* viven en ese archivo
Object.assign(BY_ACT, { 'cal-importance': 'cal_importance', 'cal-qimp': 'cal_importance', 'nt-pick-imp': 'nt_pickimp' }); // «¿Qué tan importante es?» al crear un evento (Calendario) o una nota con fecha (Notas)
Object.assign(BY_ACT, { 'soon-open': 'soon_open', 'soon-notify': 'soon_notify', 'soon-unnotify': 'soon_unnotify', 'soon-close': 'soon_close', 'soon-retry': 'soon_retry' });
// Mi perfil (Perfil único, 2026-12-20): los botones de mi-profile.js; sus explicaciones (m_pf_*) viven en ese archivo
Object.assign(BY_ACT, { 'prr-set': 'pr_set', 'prr-reset': 'pr_reset', 'prr-retry': 'pr_retry', 'act-rec-kind': 'ar_kind', 'act-rec-inc': 'ar_inc', 'act-rec-dec': 'ar_dec', 'act-rec-reset': 'ar_reset', 'act-rec-retry': 'ar_retry', 'act-rec-open': 'ar_open', 'pf-open': 'pf_open', 'pf-back': 'pf_back', 'inv-pf-back': 'pf_back', 'pf-stage': 'pf_stage', 'pf-taste': 'pf_taste', 'pf-reco': 'pf_reco', 'pf-download': 'pf_download', 'pf-erase-ask': 'pf_erase', 'pf-erase-do': 'pf_erase_do' });
// Conecta (2026-12-19, pieza 1): la bandeja y la conversación con el negocio (mi-conn.js); cada botón trae su explicación (m_conn_*)
Object.assign(BY_ACT, { 'conn-open': 'svc_open', 'conn-umbral': 'conn_umbral', 'conn-tab': 'conn_tab', 'conn-new': 'conn_new', 'conn-thread': 'conn_thread', 'conn-start': 'conn_start', 'conn-back': 'conn_back', 'conn-compose': 'conn_compose', 'conn-send': 'conn_send', 'conn-older': 'conn_older', 'conn-retry': 'conn_msg_retry', 'conn-drop': 'conn_msg_drop', 'conn-reload': 'conn_reload',
    'conn-filter': 'conn_filter', 'conn-ann-open': 'conn_ann_open', 'conn-ann-ok': 'conn_ann_ok', 'conn-ann-chat': 'conn_ann_chat', 'conn-ann-biz': 'conn_ann_biz', 'conn-ann-clear': 'conn_ann_clear', 'conn-bell': 'conn_bell', 'conn-level': 'conn_level',
    'conn-sp-open': 'conn_sp_open', 'conn-sp-bell': 'conn_sp_bell', 'conn-sp-level': 'conn_sp_level', 'conn-sp-receipts': 'conn_sp_receipts', 'conn-sp-plus': 'conn_sp_plus', 'conn-sp-pick': 'conn_sp_pick', 'conn-sp-card': 'conn_sp_card', 'conn-sp-locked': 'conn_sp_locked', 'conn-sp-call': 'conn_call', 'conn-sp-add': 'conn_sp_add', 'conn-data-dl': 'conn_data_dl', 'conn-sp-reply': 'conn_reply', 'conn-pp-reply': 'conn_reply', 'conn-sp-unadd': 'conn_sp_unadd', 'conn-sp-pick-back': 'conn_sp_back',
    'conn-sp-send': 'conn_send', 'conn-sp-older': 'conn_older', 'conn-sp-retry': 'conn_msg_retry', 'conn-sp-drop': 'conn_msg_drop', 'conn-sp-compose': 'conn_compose' }); // Conecta lote 2: el chat de un espacio y sus tarjetas // 2026-12-21: comunicados con «Enterado» y avisos por conversación
// Conecta lote 3 (2026-12-22): personalizar, ficha, bloquear y reportar, estado y buscador (mi-conn-pref.js); sus explicaciones m_conn_pf_* viven en ese archivo
Object.assign(BY_ACT, { 'conn-pf-search': 'conn_pf_search', 'conn-pf-s-back': 'conn_pf_s_back', 'conn-pf-sf': 'conn_pf_sf', 'conn-pf-s-open': 'conn_pf_s_open', 'conn-pf-s-space': 'conn_pf_s_space', 'conn-pf-status': 'conn_pf_status', 'conn-pf-state': 'conn_pf_state', 'conn-pf-dur': 'conn_pf_dur', 'conn-pf-vis': 'conn_pf_vis', 'conn-pf-status-do': 'conn_pf_status_do', 'conn-pf-card': 'conn_pf_card', 'conn-pf-blk-open': 'conn_pf_blk_open', 'conn-pf-blk-toggle': 'conn_pf_blk_toggle', 'conn-pf-card-back': 'conn_pf_card_back', 'conn-pf-card-chat': 'conn_pf_card_chat', 'conn-pf-sheet': 'conn_pf_sheet', 'conn-pf-sheet-back': 'conn_pf_close', 'conn-pf-done': 'conn_pf_done', 'conn-pf-nick': 'conn_pf_nick', 'conn-pf-color': 'conn_pf_color', 'conn-pf-bg': 'conn_pf_bg', 'conn-pf-pin': 'conn_pf_pin', 'conn-pf-mute': 'conn_pf_mute', 'conn-pf-mute-do': 'conn_pf_mute_do', 'conn-pf-block': 'conn_pf_block', 'conn-pf-reason': 'conn_pf_reason', 'conn-pf-block-do': 'conn_pf_block_do', 'conn-pf-unblock': 'conn_pf_unblock', 'conn-pf-unblock-do': 'conn_pf_block_do', 'conn-pf-q': 'conn_pf_q', 'conn-pf-note': 'conn_pf_block', 'conn-pf-until': 'conn_pf_dur' });
// Conecta lote 4 (2026-12-22): personas e invitaciones (mi-conn-people.js) y «Mi negocio» (mi-conn-biz.js): cada botón trae su explicación (m_conn_pp_* / m_conn_bz_*)
Object.assign(BY_ACT, { 'conn-pp-open': 'conn_pp_open', 'conn-pp-bell': 'conn_pp_bell', 'conn-pp-level': 'conn_pp_level', 'conn-pp-receipts': 'conn_pp_receipts', 'conn-pp-plus': 'conn_pp_plus', 'conn-pp-share': 'conn_pp_share', 'conn-pp-pick': 'conn_pp_pick', 'conn-pp-pick-back': 'conn_pp_pick_back', 'conn-pp-card-send': 'conn_pp_card', 'conn-pp-locked': 'conn_pp_locked',
    'conn-pp-invite': 'conn_pp_invite', 'conn-pp-invite-do': 'conn_pp_invite_do', 'conn-pp-label': 'conn_pp_label', 'conn-pp-copy': 'conn_pp_copy', 'conn-pp-link': 'conn_pp_copy', 'conn-pp-inv-cancel': 'conn_pp_inv_cancel', 'conn-pp-join': 'conn_pp_join', 'conn-pp-code': 'conn_pp_code', 'conn-pp-join-go': 'conn_pp_join_go', 'conn-pp-join-accept': 'conn_pp_accept',
    'conn-pp-card': 'conn_pp_card_open', 'conn-pp-card-back': 'conn_pp_card_back', 'conn-pp-card-chat': 'conn_pp_card_chat', 'conn-pp-block': 'conn_pp_block', 'conn-pp-unblock': 'conn_pp_unblock', 'conn-pp-send': 'conn_send', 'conn-pp-older': 'conn_older', 'conn-pp-retry': 'conn_msg_retry', 'conn-pp-drop': 'conn_msg_drop', 'conn-pp-compose': 'conn_compose', 'conn-pf-s-person': 'conn_pp_open',
    'conn-bz-mode': 'conn_bz_mode', 'conn-bz-pick': 'conn_bz_pick', 'conn-bz-filter': 'conn_bz_filter', 'conn-bz-q': 'conn_bz_search', 'conn-bz-reload': 'conn_reload', 'conn-bz-open': 'conn_bz_open', 'conn-bz-back': 'conn_bz_back', 'conn-bz-send': 'conn_bz_send', 'conn-bz-compose': 'conn_compose', 'conn-bz-older': 'conn_older', 'conn-bz-retry': 'conn_msg_retry', 'conn-bz-drop': 'conn_msg_drop',
    'conn-bz-tag': 'conn_bz_tag', 'conn-bz-tag-do': 'conn_bz_tag_do', 'conn-bz-assign': 'conn_bz_assign', 'conn-bz-assign-do': 'conn_bz_assign_do', 'conn-bz-resolve': 'conn_bz_resolve', 'conn-bz-link': 'conn_bz_link', 'conn-bz-link-go': 'conn_bz_link_go', 'conn-bz-code': 'conn_bz_code', 'conn-bz-manage': 'conn_bz_manage', 'conn-bz-remove': 'conn_bz_remove' });
// Compartir notas (2026-12-19): cada botón de mi-notes-share.js trae su explicación (m_nt_sh_*), con el mismo nombre de la acción
['nt-sh-open', 'nt-sh-code', 'nt-sh-note', 'nt-sh-share', 'nt-sh-cat', 'nt-sh-scope', 'nt-sh-role', 'nt-sh-add', 'nt-sh-remove', 'nt-sh-invite', 'nt-sh-copy', 'nt-sh-wa', 'nt-sh-inv-cancel', 'nt-sh-done', 'nt-sh-act', 'nt-sh-act-more',
    'nt-sh-edit', 'nt-sh-save', 'nt-sh-cancel', 'nt-sh-leave-ask', 'nt-sh-back', 'nt-sh-more', 'nt-sh-status', 'nt-sh-add-item', 'nt-sh-rm-item', 'nt-sh-retry'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); });
['inv-ic-go', 'inv-ic-days', 'inv-ic-period', 'inv-ic-places', 'inv-ic-whole', 'inv-ic-company', 'inv-ic-table', 'inv-ic-biz', 'inv-ic-biz-all', 'inv-ic-proj', 'inv-ic-proj-all'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Facturas: gráficos de inicio (sus textos m_inv_ic_* están en mi-inv-charts.js)
['sp-ch-go', 'sp-ch-goal', 'sp-ch-period', 'sp-ch-table'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Espacios: gráficos de inicio (sus textos m_sp_ch_* están en mi-space-charts.js)
['nt-ch-state', 'nt-ch-cat', 'nt-ch-more', 'nt-ch-table'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Notas: gráficos de inicio (sus textos m_nt_ch_* están en mi-notes-charts.js)
['cal-ch-tile', 'cal-ch-day', 'cal-ch-more', 'cal-ch-table'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Calendario: gráficos de inicio (sus textos m_cal_ch_* están en mi-cal-charts.js)
['tr-ic-go', 'tr-ic-pgo', 'tr-ic-certs', 'tr-ic-table'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Capacitación: gráficos de inicio (sus textos m_tr_ic_* están en mi-train-charts.js)
['learn-ic-go', 'learn-ic-biz', 'learn-ic-svc', 'learn-ic-clear', 'learn-ic-table'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Aprender: gráficos de inicio (sus textos m_learn_ic_* están en mi-learn-charts.js)
['ln-ic-go', 'ln-ic-hist', 'ln-ic-clear', 'ln-ic-period', 'ln-ic-table'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Préstamos: gráficos de inicio (sus textos m_ln_ic_* están en mi-ln-charts.js)
['opp-ic-go', 'opp-ic-period', 'opp-ic-table', 'opp-ic-offer', 'opp-ic-clear'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Inversiones: gráficos de inicio (sus textos m_opp_ic_* están en mi-opp-charts.js)
['inv-cs-pdf', 'inv-cs-photo', 'inv-cs-image', 'inv-cs-skip', 'inv-cs-again', 'inv-cs-add', 'inv-cs-cancel', 'inv-csf-hist', 'inv-csf-back', 'inv-csf-ver', 'inv-csf-ver-back', 'inv-csf-file', 'inv-csf-del-ask', 'inv-csf-del-do'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Facturas: constancia de situación fiscal (sus textos m_inv_cs_* y m_inv_csf_* están en mi-inv.js; el registro/historial de constancias es de 2026-12-22)
['inv-self-open', 'inv-self-go', 'inv-ents-go', 'inv-self-new', 'inv-self-pick', 'inv-self-pick-back', 'inv-self-set', 'inv-self-set-do', 'inv-self-off-ask', 'inv-self-off-do'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Facturas › «Mi RFC» y «Mis RFC» (2026-12-22): sus textos m_inv_self_* y m_inv_ents_go están en mi-inv.js
// Facturas › Gasto rápido y Por completar (2026-12-22): sus textos m_iq_* están en mi-inv-quick.js
Object.assign(BY_ACT, { 'inv-qk-close': 'iq_close', 'inv-qk-pick': 'iq_pick', 'inv-qk-other': 'iq_other', 'inv-qk-save': 'iq_save', 'inv-qk-full': 'iq_full', 'inv-qk-wiz': 'iq_wiz', 'inv-qk-list': 'iq_list', 'inv-qk-complete': 'iq_complete', 'inv-qk-back': 'iq_back',
    'inv-qk-ok': 'iq_ok', 'inv-qk-change': 'iq_change', 'inv-qk-wopt': 'iq_wopt', 'inv-qk-wnext': 'iq_wnext', 'inv-qk-wskip': 'iq_wskip', 'inv-qk-wprev': 'iq_wprev', 'inv-qk-wback': 'iq_wback' });
// Facturas › Proyectos, viajes y empresas (2026-12-22): sus textos m_inv_pj_* están en mi-inv-proj.js
Object.assign(BY_ACT, { 'inv-pj-scope': 'inv_pj_scope', 'inv-pj-ent': 'inv_pj_ent', 'inv-pj-list': 'inv_pj_list', 'inv-pj-open': 'inv_pj_open', 'inv-pj-new': 'inv_pj_new', 'inv-pj-back': 'inv_pj_back', 'inv-pj-form-back': 'inv_pj_back', 'inv-pj-trip-back': 'inv_pj_back', 'inv-pj-tab': 'inv_pj_tab', 'inv-pj-group': 'inv_pj_group',
    'inv-pj-fscope': 'inv_pj_scopesel', 'inv-pj-pscope': 'inv_pj_scopesel', 'inv-pj-fpay': 'inv_pj_pay', 'inv-pj-tkind': 'inv_pj_pay', 'inv-pj-period': 'inv_pj_period', 'inv-pj-line': 'inv_pj_line', 'inv-pj-more': 'inv_pj_more', 'inv-pj-trip-all': 'inv_pj_more', 'inv-pj-clear': 'inv_pj_clear', 'inv-pj-trip': 'inv_pj_trip', 'inv-pj-trip-new': 'inv_pj_trip_new',
    'inv-pj-edit': 'inv_pj_edit', 'inv-pj-trip-edit': 'inv_pj_edit', 'inv-pj-cancel': 'inv_pj_cancel', 'inv-pj-close': 'inv_pj_close', 'inv-pj-reopen': 'inv_pj_reopen', 'inv-pj-del-ask': 'inv_pj_del', 'inv-pj-trip-del-ask': 'inv_pj_del', 'inv-pj-del-do': 'inv_pj_del_do', 'inv-pj-trip-del-do': 'inv_pj_del_do',
    'inv-pj-exp': 'inv_pj_exp', 'inv-pj-trip-capture': 'inv_pj_capture', 'inv-pj-reimb-sent': 'inv_pj_sent', 'inv-pj-reimb-paid': 'inv_pj_paid', 'inv-pj-reimb-unsend': 'inv_pj_unsend', 'inv-pj-diff': 'inv_pj_diff', 'inv-pj-report': 'inv_pj_report', 'inv-pj-report-dl': 'inv_pj_report_dl', 'inv-pj-rel': 'inv_pj_rel', 'inv-pj-fnew-proj': 'inv_pj_new_in_form', 'inv-pj-fnew-trip': 'inv_pj_new_in_form', 'inv-pj-retry': 'inv_pj_back' });
// Facturas › Pedir por WhatsApp (2026-12-23): los textos m_inv_wa_* y m_inv_wa_*_e los trae mi-inv-wa.js
['inv-wa-open', 'inv-wa-go', 'inv-wa-went', 'inv-wa-copy', 'inv-wa-edit', 'inv-wa-done', 'inv-wa-auto-open', 'inv-wa-auto-cancel', 'inv-wa-auto-save', 'inv-wa-revoke-ask', 'inv-wa-revoke-do'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); });
// Facturas › Facturas del equipo (2026-12-23): los textos m_inv_team_* y m_inv_team_*_e los trae mi-inv-team.js
['inv-portal-open', 'inv-portal-biz', 'inv-portal-dir', 'inv-portal-ent', 'inv-portal-step', 'inv-portal-copy', 'inv-portal-copy-all', 'inv-portal-link', 'inv-portal-asked', 'inv-portal-have', 'inv-portal-report', 'inv-portal-report-link', 'inv-portal-report-steps'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // «Portales guiados» (pieza 7): los textos m_inv_portal_* y m_inv_portal_*_e los trae mi-inv-portal.js
['inv-qr-open', 'inv-qr-lookup', 'inv-qr-go', 'inv-qr-dir', 'inv-qr-search', 'inv-qr-suggest', 'inv-qr-suggest-go'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // «Comercios con SGN» (pieza 4): los textos m_inv_qr_* y m_inv_qr_*_e los trae mi-inv-qr.js
['inv-team-open', 'inv-team-decline-ask', 'inv-team-preview', 'inv-team-leave-ask', 'inv-team-leave-do', 'inv-team-accept', 'inv-team-create', 'inv-team-view', 'inv-team-seen', 'inv-team-seen-all'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); });
// Facturas › Documentos de cada gasto (2026-12-22): los textos m_inv_doc_* y m_inv_doc_*_e los trae mi-inv-docs.js
Object.assign(BY_ACT, { 'inv-doc-add': 'inv_doc_add', 'inv-doc-pick': 'inv_doc_pick', 'inv-doc-view': 'inv_doc_view', 'inv-doc-more': 'inv_doc_more', 'inv-doc-dl': 'inv_doc_dl', 'inv-doc-replace': 'inv_doc_replace', 'inv-doc-rm-ask': 'inv_doc_rm_ask', 'inv-doc-rm-do': 'inv_doc_rm_do', 'inv-doc-retry': 'inv_doc_retry', 'inv-doc-retry-all': 'inv_doc_retry_all', 'inv-doc-cancel': 'inv_doc_cancel', 'inv-doc-fopen': 'inv_doc_fopen', 'inv-doc-fadd': 'inv_doc_fadd', 'inv-doc-fclear': 'inv_doc_fclear', 'inv-doc-space': 'inv_doc_space', 'inv-doc-space-back': 'inv_doc_space_back', 'inv-doc-notice': 'inv_doc_notice', 'inv-doc-viewer-back': 'inv_doc_viewer_back', 'inv-doc-open': 'inv_doc_open', 'inv-doc-prev': 'inv_doc_prev', 'inv-doc-next': 'inv_doc_next', 'inv-doc-zoom': 'inv_doc_zoom', 'inv-doc-sheet-close': 'inv_doc_sheet_close', 'inv-doc-xml': 'inv_doc_xml' });
const TABS = ['home', 'services', 'allies', 'news', 'act', 'me'];
// Consejos (2026-12-21): su recorrido y la explicación de cada botón del Modo ayuda. Todo con el prefijo m_tp_ / h_s_tp (el nombre del servicio sale de h_t_tips; el de la app, de tp_title en mi-tips.js)
const TIPS_HELP = {
    es: {
        h_t_tips: 'Consejos', h_t_tips_sub: 'Un consejo corto cada día y los temas para la casa y el trabajo',
        h_s_tp1_t: 'El consejo del día', h_s_tp1_w: 'Cada día hay un consejo nuevo. Tócalo para leerlo completo.', h_s_tp1_e: 'Hoy toca uno para ordenar la cocina en cinco minutos.',
        h_s_tp2_t: 'Para todos o para mí', h_s_tp2_w: 'Cambia entre lo de siempre y lo que va más contigo, según lo que contaste en Mi perfil.', h_s_tp2_e: 'Si contaste que tienes hijos, salen primero los consejos para familias.',
        h_s_tp3_t: 'Temas', h_s_tp3_w: 'Aquí están todos los consejos agrupados por tema: vida diaria, trabajo, casa…', h_s_tp3_e: 'Buscas ideas para la casa y entras al tema Casa.',
        h_s_tp4_t: 'Guardados', h_s_tp4_w: 'Aquí quedan los consejos que guardaste y los que leíste hace poco. Puedes buscar por una palabra.', h_s_tp4_e: 'Buscas «cocina» para encontrar otra vez aquel consejo.',
        h_s_tp5_t: 'Volver a Umbral', h_s_tp5_w: 'Te regresa al menú inicial de la app.', h_s_tp5_e: 'Terminas de leer y vuelves a Inicio.',
        m_tp_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_tp_umbral_e: 'Terminas de leer y regresas a Inicio.',
        m_tp_tab: 'Cambia de pantalla dentro de este servicio: Hoy, Temas o Guardados.', m_tp_tab_e: 'Para pasar del consejo del día a los temas.',
        m_tp_scope: 'Elige qué consejos ver: «Para todos» o «Para mí», que pone primero los que van con lo que contaste de ti en Mi perfil.', m_tp_scope_e: 'Cambias a «Para mí» y salen primero los de tu etapa.',
        m_tp_profile: 'Te lleva a Mi perfil para contar tu etapa y lo que te interesa. Es opcional y solo sirve para ordenar los consejos.', m_tp_profile_e: 'Cuentas que te gusta cocinar y salen primero los consejos de cocina.',
        m_tp_topic: 'Abre este tema y muestra sus consejos.', m_tp_topic_e: 'Abres «Casa» para ver ideas de limpieza y orden.',
        m_tp_topics_back: 'Vuelve a la lista de todos los temas.', m_tp_topics_back_e: 'Para elegir otro tema.',
        m_tp_sub: 'Muestra solo los consejos de este apartado del tema.', m_tp_sub_e: 'En «Casa» eliges «Cocina».',
        m_tp_kindf: 'Muestra solo los consejos rápidos o solo los de paso a paso.', m_tp_kindf_e: 'Eliges «Paso a paso» para ver solo los que traen pasos numerados.',
        m_tp_read: 'Abre este consejo completo.', m_tp_read_e: 'Tocas el consejo del día para leerlo.',
        m_tp_home_read: 'Abre el consejo del día completo, directo desde Inicio.', m_tp_home_read_e: 'Lees el consejo de hoy sin pasar por Servicios.',
        m_tp_reader_back: 'Cierra el consejo y vuelve a la lista.', m_tp_reader_back_e: 'Terminaste de leer y sigues con otro.',
        m_tp_save: 'Guarda este consejo en «Guardados» para encontrarlo después, o lo quita. Sin internet también funciona: se envía al volver la señal.', m_tp_save_e: 'Guardas el consejo para hacerlo el fin de semana.',
        m_tp_useful: 'Marca que este consejo te sirvió. SGN solo ve cuántas personas lo marcaron, nunca quién.', m_tp_useful_e: 'Pruebas el consejo y te funcionó.',
        m_tp_share: 'Comparte el texto de este consejo con quien quieras. No lleva ligas.', m_tp_share_e: 'Se lo mandas a un amigo que lo necesita.',
        m_tp_seg: 'Cambia entre lo que guardaste y lo que leíste hace poco.', m_tp_seg_e: 'Para volver a ese consejo que leíste ayer.',
        m_tp_retry: 'Vuelve a intentar cargar los consejos.', m_tp_retry_e: 'Si se cortó el internet, toca aquí.',
        m_tp_download: 'Descarga tus datos de este servicio (guardados, leídos y «Me sirvió») en un archivo de texto.', m_tp_download_e: 'Para guardar una copia.',
        m_tp_datadel: 'Borra tus guardados, lo que leíste y lo que marcaste «Me sirvió». Pide tu PIN y no se puede deshacer.', m_tp_datadel_e: 'Quieres empezar de cero.',
    },
    en: {
        h_t_tips: 'Tips', h_t_tips_sub: 'A short tip every day and topics for home and work',
        h_s_tp1_t: 'The tip of the day', h_s_tp1_w: 'There is a new tip every day. Tap it to read it in full.', h_s_tp1_e: 'Today’s is about tidying the kitchen in five minutes.',
        h_s_tp2_t: 'For everyone or for me', h_s_tp2_w: 'Switch between the usual and what fits you best, based on what you told us in My profile.', h_s_tp2_e: 'If you said you have kids, tips for families come first.',
        h_s_tp3_t: 'Topics', h_s_tp3_w: 'All the tips grouped by topic: daily life, work, home…', h_s_tp3_e: 'You look for ideas for the house and open the Home topic.',
        h_s_tp4_t: 'Saved', h_s_tp4_w: 'The tips you saved and the ones you read recently stay here. You can search by a word.', h_s_tp4_e: 'You search “kitchen” to find that tip again.',
        h_s_tp5_t: 'Back to Umbral', h_s_tp5_w: 'Takes you back to the main menu of the app.', h_s_tp5_e: 'You finish reading and go back to Home.',
        m_tp_umbral: 'Goes back to Umbral, the main menu of the app.', m_tp_umbral_e: 'You finish reading and return to Home.',
        m_tp_tab: 'Switches screens inside this service: Today, Topics or Saved.', m_tp_tab_e: 'To go from the tip of the day to the topics.',
        m_tp_scope: 'Choose which tips to see: “For everyone” or “For me”, which puts first the ones that fit what you told us in My profile.', m_tp_scope_e: 'You switch to “For me” and the ones for your stage come first.',
        m_tp_profile: 'Takes you to My profile to tell us your stage of life and what you like. It is optional and only used to order the tips.', m_tp_profile_e: 'You say you like cooking and cooking tips come first.',
        m_tp_topic: 'Opens this topic and shows its tips.', m_tp_topic_e: 'You open “Home” to see cleaning and tidying ideas.',
        m_tp_topics_back: 'Goes back to the list of all topics.', m_tp_topics_back_e: 'To pick another topic.',
        m_tp_sub: 'Shows only the tips of this section of the topic.', m_tp_sub_e: 'In “Home” you pick “Kitchen”.',
        m_tp_kindf: 'Shows only the quick tips or only the step-by-step ones.', m_tp_kindf_e: 'You pick “Step by step” to see only the ones with numbered steps.',
        m_tp_read: 'Opens this tip in full.', m_tp_read_e: 'You tap the tip of the day to read it.',
        m_tp_home_read: 'Opens the tip of the day in full, straight from Home.', m_tp_home_read_e: 'You read today’s tip without going through Services.',
        m_tp_reader_back: 'Closes the tip and goes back to the list.', m_tp_reader_back_e: 'You finished reading and move on to another.',
        m_tp_save: 'Saves this tip in “Saved” so you can find it later, or removes it. It also works without internet: it is sent when the signal is back.', m_tp_save_e: 'You save the tip to do it on the weekend.',
        m_tp_useful: 'Marks that this tip helped you. SGN only sees how many people marked it, never who.', m_tp_useful_e: 'You try the tip and it worked.',
        m_tp_share: 'Shares the text of this tip with whoever you want. It carries no links.', m_tp_share_e: 'You send it to a friend who needs it.',
        m_tp_seg: 'Switches between what you saved and what you read recently.', m_tp_seg_e: 'To go back to the tip you read yesterday.',
        m_tp_retry: 'Tries to load the tips again.', m_tp_retry_e: 'If the internet dropped, tap here.',
        m_tp_download: 'Downloads your data from this service (saved, read and “It helped me”) in a text file.', m_tp_download_e: 'To keep a copy.',
        m_tp_datadel: 'Deletes what you saved, what you read and what you marked “It helped me”. It asks for your PIN and cannot be undone.', m_tp_datadel_e: 'You want to start from scratch.',
    },
};
// Mercadito (2026-12-23, pieza 2): la explicación de cada botón del Modo ayuda (mi-mkt.js). Todo con el prefijo m_mk_
const MKT_HELP = {
    es: { m_mk_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_mk_umbral_e: 'Terminas y regresas a Inicio.', m_mk_list: 'Vuelve a la lista de tus publicaciones. Solo tú las ves.', m_mk_list_e: 'Para revisar qué sigue disponible.', m_mk_new: 'Publica algo nuevo: foto, nombre y precio (o «Cambio»).', m_mk_new_e: 'Publicas una bicicleta que ya no usas.', m_mk_item: 'Abre esta publicación para verla, cambiar su estado o mandarla.', m_mk_item_e: 'Tocas la bicicleta y la marcas como «Apartado».', m_mk_status: 'Marca cómo va: Disponible, Apartado o Vendido. Quien tenga el enlace ve el mismo estado.', m_mk_status_e: 'Te dicen «apártamela» y la marcas como Apartado.', m_mk_send: 'Crea un enlace privado de esta publicación para mandarlo a quien tú quieras.', m_mk_send_e: 'Se lo mandas a tu vecina que preguntó por la bicicleta.', m_mk_share: 'Abre las opciones de tu celular para compartir el enlace.', m_mk_share_e: 'Eliges WhatsApp y se lo mandas.', m_mk_copy: 'Copia el enlace para pegarlo donde quieras.', m_mk_copy_e: 'Lo pegas en un mensaje.', m_mk_off: 'Apaga el enlace: quien lo tenga deja de ver la publicación.', m_mk_off_e: 'Ya la vendiste y no quieres que la sigan viendo.', m_mk_edit: 'Cambia la foto, el nombre, la descripción o el precio.', m_mk_edit_e: 'Le bajas el precio.', m_mk_del: 'Borra esta publicación. Antes te pregunta.', m_mk_del_e: 'Publicaste una por error.', m_mk_del_do: 'Borra la publicación de una vez y su enlace deja de funcionar.', m_mk_del_do_e: 'Confirmas que sí la quieres borrar.', m_mk_form_back: 'Sale sin guardar lo que escribiste.', m_mk_form_back_e: 'Te arrepentiste de publicarla.', m_mk_photo: 'Toma una foto con la cámara o elige una de tu galería.', m_mk_photo_e: 'Le tomas una foto a la bicicleta.', m_mk_photo_rm: 'Quita la foto de esta publicación.', m_mk_photo_rm_e: 'La foto salió borrosa y vas a tomar otra.', m_mk_mode: 'Elige si la das con precio o a cambio de otra cosa.', m_mk_mode_e: 'Eliges «Cambio» para tus libros.', m_mk_save: 'Guarda la publicación.', m_mk_save_e: 'Terminas de llenarla y tocas «Publicar».', m_mk_retry: 'Vuelve a intentar cargar.', m_mk_retry_e: 'Si se cortó el internet, toca aquí.', m_mk_download: 'Descarga la lista de tus publicaciones en un archivo de texto.', m_mk_download_e: 'Para guardar una copia.', m_mk_datadel: 'Borra todas tus publicaciones y sus fotos. Pide tu PIN y no se puede deshacer.', m_mk_datadel_e: 'Quieres empezar de cero.', },
    en: { m_mk_umbral: 'Goes back to Umbral, the main menu of the app.', m_mk_umbral_e: 'You finish and return to Home.', m_mk_list: 'Goes back to the list of your posts. Only you see them.', m_mk_list_e: 'To check what is still available.', m_mk_new: 'Posts something new: photo, name and price (or “Swap”).', m_mk_new_e: 'You post a bicycle you no longer use.', m_mk_item: 'Opens this post to see it, change its state or send it.', m_mk_item_e: 'You tap the bicycle and mark it “Set aside”.', m_mk_status: 'Marks how it is going: Available, Set aside or Sold. Whoever has the link sees the same state.', m_mk_status_e: 'Someone says “hold it for me” and you mark it Set aside.', m_mk_send: 'Creates a private link to this post to send to whoever you want.', m_mk_send_e: 'You send it to the neighbor who asked about the bicycle.', m_mk_share: 'Opens your phone’s sharing options for the link.', m_mk_share_e: 'You pick a messaging app and send it.', m_mk_copy: 'Copies the link so you can paste it anywhere.', m_mk_copy_e: 'You paste it in a message.', m_mk_off: 'Turns off the link: whoever has it can no longer see the post.', m_mk_off_e: 'You already sold it and do not want it seen anymore.', m_mk_edit: 'Changes the photo, name, description or price.', m_mk_edit_e: 'You lower the price.', m_mk_del: 'Deletes this post. It asks first.', m_mk_del_e: 'You posted one by mistake.', m_mk_del_do: 'Deletes the post for good and its link stops working.', m_mk_del_do_e: 'You confirm you want it deleted.', m_mk_form_back: 'Leaves without saving what you typed.', m_mk_form_back_e: 'You changed your mind about posting it.', m_mk_photo: 'Takes a photo with the camera or picks one from your gallery.', m_mk_photo_e: 'You take a photo of the bicycle.', m_mk_photo_rm: 'Removes the photo from this post.', m_mk_photo_rm_e: 'The photo came out blurry and you will take another.', m_mk_mode: 'Chooses whether you offer it with a price or as a swap.', m_mk_mode_e: 'You pick “Swap” for your books.', m_mk_save: 'Saves the post.', m_mk_save_e: 'You finish filling it in and tap “Post”.', m_mk_retry: 'Tries to load again.', m_mk_retry_e: 'If the internet dropped, tap here.', m_mk_download: 'Downloads the list of your posts in a text file.', m_mk_download_e: 'To keep a copy.', m_mk_datadel: 'Deletes all your posts and their photos. It asks for your PIN and cannot be undone.', m_mk_datadel_e: 'You want to start from scratch.', },
};
// Frases (2026-12-22): su recorrido y la explicación de cada botón del Modo ayuda. Todo con el prefijo m_fr_ / h_s_fr (el nombre del servicio sale de h_t_frases; el de la app, de fr_title en mi-frases.js)
const FRASES_HELP = {
    es: {
        h_t_frases: 'Frases', h_t_frases_sub: 'Frases, poemas y poesía de todos los tiempos',
        h_s_fr1_t: 'La frase del día', h_s_fr1_w: 'Cada día hay una frase nueva, con su autor. Puedes guardarla, compartirla o copiarla.', h_s_fr1_e: 'Hoy toca una de Benito Juárez y la guardas para mandarla.',
        h_s_fr2_t: 'Las seis puertas', h_s_fr2_w: 'Explora por autor, tema, tipo, época, país u ocasión. Cada puerta dice cuántos textos tiene.', h_s_fr2_e: 'Entras por «Autor» y buscas a Sor Juana.',
        h_s_fr3_t: 'Explorar', h_s_fr3_w: 'Aquí buscas una palabra o mezclas puertas con «Filtros»: por ejemplo, un poema de amor.', h_s_fr3_e: 'Buscas «rosa» y salen todos los textos con esa palabra.',
        h_s_fr4_t: 'Guardadas', h_s_fr4_w: 'Los textos que guardaste, con búsqueda por una palabra. También puedes descargar o borrar tus datos.', h_s_fr4_e: 'Vuelves al poema que guardaste la semana pasada.',
        h_s_fr5_t: 'Volver a Umbral', h_s_fr5_w: 'Te regresa al menú inicial de la app.', h_s_fr5_e: 'Terminas de leer y vuelves a Inicio.',
        m_fr_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_fr_umbral_e: 'Terminas de leer y regresas a Inicio.',
        m_fr_tab: 'Cambia de pantalla dentro de este servicio: Hoy, Explorar o Guardadas.', m_fr_tab_e: 'Para pasar de la frase del día a explorar por autor.',
        m_fr_door: 'Abre esta puerta y muestra sus opciones con cuántos textos tiene cada una.', m_fr_door_e: 'Abres «Tema» para ver Amor, Vida, Amistad…',
        m_fr_opt: 'Muestra los textos de esta opción.', m_fr_opt_e: 'Eliges «Amor» y salen sus poemas y frases.',
        m_fr_author: 'Abre la ficha de este autor con todo lo suyo.', m_fr_author_e: 'Abres a Sor Juana Inés de la Cruz y ves sus poemas.',
        m_fr_author_open: 'Abre la ficha del autor de este texto con todo lo suyo.', m_fr_author_open_e: 'Lees un poema y quieres ver más de quien lo escribió.',
        m_fr_akind: 'Muestra solo un tipo de texto de este autor: frases, poemas…', m_fr_akind_e: 'Eliges «Poemas» para ver solo los versos.',
        m_fr_sort: 'Cambia cómo se ordenan los autores: de la A a la Z, por época o por país.', m_fr_sort_e: 'Eliges «País» para ver juntos a los de México.',
        m_fr_x_back: 'Regresa a lo que veías antes.', m_fr_x_back_e: 'Para elegir otra puerta.',
        m_fr_filters: 'Abre los filtros: tipo, tema, época, país, ocasión y largo. Se mezclan y dice cuántos resultados salen.', m_fr_filters_e: 'Eliges Poema y Amor: salen solo los poemas de amor.',
        m_fr_f_chip: 'Elige o quita esta opción del filtro. Solo se elige una por grupo.', m_fr_f_chip_e: 'Tocas «Navidad» y el número de resultados se actualiza.',
        m_fr_f_clear: 'Quita todo lo que elegiste en los filtros.', m_fr_f_clear_e: 'Empiezas de nuevo.',
        m_fr_f_apply: 'Cierra los filtros y muestra los textos que cumplen lo que elegiste.', m_fr_f_apply_e: 'Ves los 86 resultados.',
        m_fr_chip_off: 'Quita este filtro de lo que estás viendo.', m_fr_chip_off_e: 'Quitas «Amor» para ver todos los poemas.',
        m_fr_more: 'Trae los siguientes textos de la lista.', m_fr_more_e: 'Se ven 40 de 300 · Ver más.',
        m_fr_read: 'Abre este texto completo.', m_fr_read_e: 'Tocas un poema para leerlo.',
        m_fr_reader_back: 'Cierra el texto y vuelve a la lista.', m_fr_reader_back_e: 'Terminaste de leer y sigues con otro.',
        m_fr_save: 'Guarda este texto en «Guardadas» para encontrarlo después, o lo quita. Sin internet también funciona: se envía al volver la señal.', m_fr_save_e: 'Guardas el poema para leerlo con calma.',
        m_fr_share: 'Comparte el texto con quien quieras. Va solo el texto y su autor, sin ligas.', m_fr_share_e: 'Se lo mandas a alguien que lo necesita.',
        m_fr_copy: 'Copia el texto para pegarlo donde quieras.', m_fr_copy_e: 'Lo pegas en un mensaje.',
        m_fr_retry: 'Vuelve a intentar cargar.', m_fr_retry_e: 'Si se cortó el internet, toca aquí.',
        m_fr_download: 'Descarga tus datos de este servicio (tus guardadas) en un archivo de texto.', m_fr_download_e: 'Para guardar una copia.',
        m_fr_datadel: 'Borra tus guardadas. Pide tu PIN y no se puede deshacer.', m_fr_datadel_e: 'Quieres empezar de cero.',
    },
    en: {
        h_t_frases: 'Phrases', h_t_frases_sub: 'Phrases, poems and poetry from every age',
        h_s_fr1_t: 'The phrase of the day', h_s_fr1_w: 'There is a new phrase every day, with its author. You can save it, share it or copy it.', h_s_fr1_e: 'Today’s is by Benito Juárez and you save it to send it.',
        h_s_fr2_t: 'The six doors', h_s_fr2_w: 'Explore by author, topic, type, epoch, country or occasion. Each door says how many texts it has.', h_s_fr2_e: 'You go in by “Author” and look for Sor Juana.',
        h_s_fr3_t: 'Explore', h_s_fr3_w: 'Here you search a word or mix doors with “Filters”: for example, a love poem.', h_s_fr3_e: 'You search “rose” and every text with that word shows up.',
        h_s_fr4_t: 'Saved', h_s_fr4_w: 'The texts you saved, with search by a word. You can also download or delete your data.', h_s_fr4_e: 'You go back to the poem you saved last week.',
        h_s_fr5_t: 'Back to Umbral', h_s_fr5_w: 'Takes you back to the main menu of the app.', h_s_fr5_e: 'You finish reading and go back to Home.',
        m_fr_umbral: 'Goes back to Umbral, the main menu of the app.', m_fr_umbral_e: 'You finish reading and return to Home.',
        m_fr_tab: 'Switches screens inside this service: Today, Explore or Saved.', m_fr_tab_e: 'To go from the phrase of the day to exploring by author.',
        m_fr_door: 'Opens this door and shows its options with how many texts each one has.', m_fr_door_e: 'You open “Topic” to see Love, Life, Friendship…',
        m_fr_opt: 'Shows the texts of this option.', m_fr_opt_e: 'You pick “Love” and its poems and phrases show up.',
        m_fr_author: 'Opens the page of this author with everything they wrote.', m_fr_author_e: 'You open Sor Juana Inés de la Cruz and see her poems.',
        m_fr_author_open: 'Opens the page of the author of this text with everything they wrote.', m_fr_author_open_e: 'You read a poem and want to see more by whoever wrote it.',
        m_fr_akind: 'Shows only one type of text by this author: phrases, poems…', m_fr_akind_e: 'You pick “Poems” to see only the verses.',
        m_fr_sort: 'Changes how the authors are sorted: A to Z, by epoch or by country.', m_fr_sort_e: 'You pick “Country” to see the ones from Mexico together.',
        m_fr_x_back: 'Goes back to what you were seeing before.', m_fr_x_back_e: 'To pick another door.',
        m_fr_filters: 'Opens the filters: type, topic, epoch, country, occasion and length. They mix and it tells you how many results you get.', m_fr_filters_e: 'You pick Poem and Love: only love poems show up.',
        m_fr_f_chip: 'Picks or removes this filter option. Only one per group.', m_fr_f_chip_e: 'You tap “Christmas” and the number of results updates.',
        m_fr_f_clear: 'Clears everything you picked in the filters.', m_fr_f_clear_e: 'You start over.',
        m_fr_f_apply: 'Closes the filters and shows the texts that match what you picked.', m_fr_f_apply_e: 'You see the 86 results.',
        m_fr_chip_off: 'Removes this filter from what you are seeing.', m_fr_chip_off_e: 'You remove “Love” to see all the poems.',
        m_fr_more: 'Loads the next texts of the list.', m_fr_more_e: 'Showing 40 of 300 · Show more.',
        m_fr_read: 'Opens this text in full.', m_fr_read_e: 'You tap a poem to read it.',
        m_fr_reader_back: 'Closes the text and goes back to the list.', m_fr_reader_back_e: 'You finished reading and move on to another.',
        m_fr_save: 'Saves this text in “Saved” so you can find it later, or removes it. It also works without internet: it is sent when the signal is back.', m_fr_save_e: 'You save the poem to read it calmly.',
        m_fr_share: 'Shares the text with whoever you want. Only the text and its author go, with no links.', m_fr_share_e: 'You send it to someone who needs it.',
        m_fr_copy: 'Copies the text so you can paste it anywhere.', m_fr_copy_e: 'You paste it in a message.',
        m_fr_retry: 'Tries to load again.', m_fr_retry_e: 'If the internet dropped, tap here.',
        m_fr_download: 'Downloads your data from this service (your saved texts) in a text file.', m_fr_download_e: 'To keep a copy.',
        m_fr_datadel: 'Deletes your saved texts. It asks for your PIN and cannot be undone.', m_fr_datadel_e: 'You want to start from scratch.',
    },
};
// Capacitación (2026-12-21): cada botón de mi-train.js con su explicación m_tr_* (viven en ese archivo)
Object.assign(BY_ACT, { 'tr-open': 'svc_open', 'tr-umbral': 'tr_umbral', 'tr-tab': 'tr_tab', 'tr-accept': 'tr_accept', 'tr-decline': 'tr_decline', 'tr-block': 'tr_block', 'tr-start': 'tr_start', 'tr-finish': 'tr_finish', 'tr-undo': 'tr_undo', 'tr-material': 'tr_material', 'tr-new': 'tr_new', 'tr-additem': 'tr_additem', 'tr-rmitem': 'tr_rmitem', 'tr-addperson': 'tr_addperson', 'tr-rmperson': 'tr_rmperson', 'tr-cancel': 'tr_cancel', 'tr-addpeople': 'tr_addpeople', 'tr-rmassign': 'tr_rmassign', 'tr-closeask': 'tr_closeask', 'tr-close-do': 'tr_close_do', 'tr-rm-do': 'tr_rm_do', 'tr-result-ok': 'tr_result_ok', 'tr-go-svc': 'tr_go_svc', 'tr-download': 'tr_download', 'tr-data-ask': 'tr_datadel', 'tr-retry': 'tr_retry', 'tr-back': 'tr_back', 'tr-filter': 'tr_filter', 'tr-area': 'tr_area', 'tr-plan': 'tr_plan', 'tr-avance': 'tr_avance', 'tr-act': 'tr_act', 'tr-main': 'tr_main', 'tr-test-start': 'tr_test_start', 'tr-entregar': 'tr_entregar', 'tr-pick': 'tr_pick', 'tr-tprev': 'tr_tprev', 'tr-tnext': 'tr_tnext', 'tr-tleave': 'tr_tleave', 'tr-res-next': 'tr_res_next', 'tr-res-again': 'tr_res_again', 'tr-res-plan': 'tr_res_plan', 'tr-fix': 'tr_fix', 'tr-grade': 'tr_grade', 'tr-oplan': 'tr_oplan', 'tr-seg': 'tr_seg', 'tr-fchip': 'tr_fchip', 'tr-step2': 'tr_step2', 'tr-cancel-form': 'tr_cancel_form', 'tr-fresp': 'tr_fresp', 'tr-edittest': 'tr_edittest', 'tr-rmsec': 'tr_rmsec', 'tr-addsec': 'tr_addsec', 'tr-step1': 'tr_step1', 'tr-fsave': 'tr_fsave', 'tr-rmq': 'tr_rmq', 'tr-qcorrect': 'tr_qcorrect', 'tr-rmopt': 'tr_rmopt', 'tr-addopt': 'tr_addopt', 'tr-addq': 'tr_addq', 'tr-savetest': 'tr_savetest', 'tr-leave-do': 'tr_leave_do', 'tr-mysig': 'tr_mysig', 'tr-sigdel-ask': 'tr_sigdel_ask', 'tr-sigdel-do': 'tr_sigdel_do', 'tr-sig-save': 'tr_sig_save', 'tr-pad-clear': 'tr_pad_clear', 'tr-sign-open': 'tr_sign_open', 'tr-sign-do': 'tr_sign_do', 'tr-cert-open': 'tr_cert_open', 'tr-cert-pdf': 'tr_cert_pdf', 'tr-cert-share': 'tr_cert_share', 'tr-cert-verify': 'tr_cert_verify', 'tr-cert-del-ask': 'tr_cert_del_ask', 'tr-cert-del-do': 'tr_cert_del_do', 'tr-seccert': 'tr_seccert' });
Object.assign(BY_ACT, { 'tr-files-up': 'tr_files_up', 'tr-ffolder': 'tr_ffolder', 'tr-farea': 'tr_farea', 'tr-fview': 'tr_fview', 'tr-ent-view': 'tr_fview', 'tr-gr-view': 'tr_fview', 'tr-xview': 'tr_fview', 'tr-fdl': 'tr_fdl', 'tr-fedit': 'tr_fedit', 'tr-fedit-area': 'tr_fedit_area', 'tr-fdel-ask': 'tr_fdel_ask', 'tr-fdel-do': 'tr_fdel_do', 'tr-mat-open': 'tr_matopen', 'tr-ent-up': 'tr_ent_up', 'tr-ent-pick': 'tr_ent_pick', 'tr-ent-clear': 'tr_ent_clear', 'tr-pick-file': 'tr_pick_file', 'tr-pick-up': 'tr_pick_up', 'tr-pick-done': 'tr_pick_done', 'tr-matf-add': 'tr_matf_add', 'tr-matf-rm': 'tr_matf_rm', 'tr-xnew': 'tr_xnew', 'tr-xedit': 'tr_xedit', 'tr-xdel-ask': 'tr_xdel_ask', 'tr-xdel-do': 'tr_xdel_do', 'tr-xsave': 'tr_xsave', 'tr-xarea': 'tr_xarea', 'tr-xup': 'tr_xup', 'tr-xpick': 'tr_xpick' });
// Checador (2026-12-22): cada botón de mi-chk.js / ChkMine.js con su explicación m_chk_* (viven en mi-chk.js)
Object.assign(BY_ACT, { 'chk-open': 'svc_open', 'chk-umbral': 'chk_umbral', 'chk-tab': 'chk_tab', 'chk-in': 'chk_in', 'chk-out': 'chk_out', 'chk-break': 'chk_break', 'chk-spot': 'chk_spot', 'chk-meal': 'chk_meal', 'chk-undo': 'chk_undo', 'chk-privacy': 'chk_privacy', 'chk-loc': 'chk_loc', 'chk-range': 'chk_range', 'chk-where': 'chk_where', 'chk-ttsend': 'chk_ttsend', 'chk-ttcancel': 'chk_ttcancel', 'chk-sheet': 'chk_sheet', 'chk-link': 'chk_link', 'chk-mode': 'chk_mode', 'chk-download': 'chk_download', 'chk-data-ask': 'chk_data_ask' });
['chk-t-home', 'chk-t-group', 'chk-t-owner-tab', 'chk-t-new', 'chk-t-join', 'chk-t-period', 'chk-t-prev', 'chk-t-next', 'chk-t-csv', 'chk-t-person', 'chk-t-where', 'chk-t-inv-copy', 'chk-t-inv-share', 'chk-t-inv-close', 'chk-t-revoke', 'chk-t-remove', 'chk-t-remove-yes', 'chk-t-remove-no', 'chk-t-rename', 'chk-t-fill', 'chk-t-place-del', 'chk-t-place-del-yes', 'chk-t-place-del-no', 'chk-t-del', 'chk-t-del-yes', 'chk-t-del-no', 'chk-t-leave', 'chk-t-leave-yes', 'chk-t-leave-no', 'chk-t-back', 'chk-t-retry', 'chk-t-new-do', 'chk-t-inv-do', 'chk-t-rel-do', 'chk-t-rules-do', 'chk-t-sched-do', 'chk-t-place-do', 'chk-t-code-do', 'chk-t-consent-do', 'chk-t-download', 'chk-t-data-ask', 'chk-t-data-do', 'chk-t-card-open', 'chk-t-card-join', 'chk-t-switch', 'chk-t-more', 'chk-t-refresh', 'chk-t-person-week', 'chk-t-cmp', 'chk-t-csv2', 'chk-t-auth'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Checador «Mi equipo» (2026-12-22): sus textos m_chk_t_* están en chk-team.js
['chk-p-tojor', 'chk-p-fill', 'chk-p-jorsave', 'chk-p-placeadd', 'chk-p-placedel', 'chk-p-placedelyes', 'chk-p-placedelno', 'chk-p-table', 'chk-p-seeday', 'chk-p-fold', 'chk-p-gostats', 'chk-p-fxopen', 'chk-p-fxsave', 'chk-p-fxcancel', 'chk-p-fxreason', 'chk-p-fxdel', 'chk-p-fxdelyes', 'chk-p-fxdelno', 'chk-p-fxprefs', 'chk-p-askyes', 'chk-p-askno'].forEach((a) => { BY_ACT[a] = a.replace(/-/g, '_'); }); // Checador personal (2026-12-22): sus textos m_chk_p_* están en mi-chk.js
Object.assign(BY_ACT, { 'tr-flink': 'tr_flink', 'tr-lk-plan': 'tr_lk_plan', 'tr-lk-item': 'tr_lk_item', 'tr-lk-open': 'tr_lk_open', 'tr-lk-save': 'tr_lk_save', 'tr-planmat-add': 'tr_planmat_add', 'tr-planmat-rm': 'tr_planmat_rm', 'tr-fring': 'tr_fring', 'tr-fwarn': 'tr_fwarn', 'tr-fclear': 'tr_fclear' });
Object.assign(BY_ACT, { 'tr-biz': 'tr_biz_open', 'tr-biz-link': 'tr_biz_linkbtn', 'tr-biz-code-back': 'tr_biz_codeback', 'tr-biz-unlink-ask': 'tr_biz_unlink_ask', 'tr-biz-unlink-do': 'tr_biz_unlink_do', 'tr-biz-start': 'tr_biz_start', 'tr-biz-done': 'tr_biz_done', 'tr-biz-undo': 'tr_biz_undo', 'tr-biz-mat': 'tr_biz_mat' }); // «De mi negocio» (Capacitación pieza 4)
Object.assign(BY_ACT, { 'home-flt': 'home_flt', 'home-prio': 'home_prio', 'home-prio-set': 'home_prio_set', 'home-prio-auto': 'home_prio_auto', 'home-more': 'home_more' }); // Hoy · Mañana · Lo próximo con importancia (los textos los trae mi-prio.js)
Object.assign(BY_ACT, { 'demo-reset': 'demo_reset', 'demo-exit': 'demo_exit' }); // la banda de la demo (los textos los trae mi-demo.js)
Object.assign(BY_ACT, { 'tp-open': 'svc_open', 'tp-umbral': 'tp_umbral', 'tp-tab': 'tp_tab', 'tp-scope': 'tp_scope', 'tp-profile': 'tp_profile', 'tp-topic': 'tp_topic', 'tp-topics-back': 'tp_topics_back', 'tp-sub': 'tp_sub', 'tp-kindf': 'tp_kindf', 'tp-read': 'tp_read', 'tp-home-read': 'tp_home_read', 'tp-reader-back': 'tp_reader_back',
    'tp-save': 'tp_save', 'tp-useful': 'tp_useful', 'tp-share': 'tp_share', 'tp-seg': 'tp_seg', 'tp-retry': 'tp_retry', 'tp-download': 'tp_download', 'tp-data-ask': 'tp_datadel' });
Object.assign(BY_ACT, { 'fr-open': 'svc_open', 'fr-umbral': 'fr_umbral', 'fr-tab': 'fr_tab', 'fr-door': 'fr_door', 'fr-opt': 'fr_opt', 'fr-author': 'fr_author', 'fr-author-open': 'fr_author_open', 'fr-akind': 'fr_akind', 'fr-sort': 'fr_sort', 'fr-x-back': 'fr_x_back',
    'fr-filters': 'fr_filters', 'fr-f-chip': 'fr_f_chip', 'fr-f-clear': 'fr_f_clear', 'fr-f-apply': 'fr_f_apply', 'fr-chip-off': 'fr_chip_off', 'fr-more': 'fr_more', 'fr-read': 'fr_read', 'fr-reader-back': 'fr_reader_back', 'fr-save': 'fr_save', 'fr-share': 'fr_share', 'fr-copy': 'fr_copy',
    'fr-retry': 'fr_retry', 'fr-list-retry': 'fr_retry', 'fr-facet-retry': 'fr_retry', 'fr-author-retry': 'fr_retry', 'fr-download': 'fr_download', 'fr-data-ask': 'fr_datadel' });
Object.assign(BY_ACT, { 'mkt-open': 'svc_open', 'mk-umbral': 'mk_umbral', 'mk-list': 'mk_list', 'mk-new': 'mk_new', 'mk-item': 'mk_item', 'mk-status': 'mk_status', 'mk-send': 'mk_send', 'mk-share': 'mk_share', 'mk-copy': 'mk_copy', 'mk-off': 'mk_off', 'mk-edit': 'mk_edit', 'mk-del': 'mk_del', 'mk-del-do': 'mk_del_do', 'mk-form-back': 'mk_form_back', 'mk-photo': 'mk_photo', 'mk-photo-rm': 'mk_photo_rm', 'mk-mode': 'mk_mode', 'mk-save': 'mk_save', 'mk-retry': 'mk_retry', 'mk-download': 'mk_download', 'mk-data-ask': 'mk_datadel' }); // Mercadito (mi-mkt.js)
// Los botones que solo cambian de pantalla: su explicación trae «Ir ahí» (así se puede recorrer toda la app con el Modo ayuda prendido)
const NAV = new Set(['av-open', 'av-cancel', 'tab', 'me-open', 'me-back', 'al-open', 'al-home-open', 'al-back', 'svc-open', 'svc-consent', 'svc-back', 'fin-open', 'fin-home', 'fin-sub', 'fin-item-open', 'fin-item-back', 'fin-item-new', 'fin-item-edit', 'fin-item-form-back', 'fin-ev-open', 'fin-val-open', 'inv-open', 'inv-home', 'svcnav-umbral', 'svcnav-more', 'inv-main', 'inv-ents', 'sp-sub', 'sp-list', 'adv-section', 'ln-section', 'ln-pick', 'ln-back-home', 'ln-back-pick', 'adv-pick', 'adv-back-home', 'adv-back-pick', 'opp-open', 'opp-pick', 'opp-back', 'opp-back-detail', 'opp-back-pick', 'opp-profile', 'opp-profile-back', 'learn-back', 'sp-open', 'sp-open-space', 'nt-open', 'nt-umbral', 'nt-tab', 'nt-open-note', 'nt-back', 'nt-cat-open', 'cal-open', 'cal-umbral', 'cal-tab', 'cal-day-open', 'cal-view', 'cal-ym', 'cal-open-day', 'notices-back', 'act-back', 'dt-news', 'dt-more', 'dt-disc', 'dt-next', 'dt-see', 'dt-fest', 'dt-back', 'nt-sh-open', 'nt-sh-note', 'nt-sh-back']);
['tr-umbral', 'tr-tab', 'tr-go-svc', 'tr-back', 'tr-filter', 'tr-area', 'tr-plan', 'tr-avance', 'tr-act', 'tr-oplan', 'tr-seg', 'tr-step2', 'tr-step1', 'tr-res-next', 'tr-res-plan', 'tr-mysig', 'tr-sign-open', 'tr-cert-open', 'conn-open', 'conn-umbral', 'conn-tab', 'conn-back', 'conn-thread', 'conn-start', 'conn-ann-open', 'conn-ann-chat', 'conn-ann-biz', 'conn-filter', 'conn-sp-open', 'conn-sp-pick', 'conn-sp-pick-back', 'pf-open', 'pf-back', 'inv-pf-back', 'act-open-cal', 'cal-act-all'].forEach((a) => NAV.add(a)); // Conecta: los botones que solo cambian de pantalla traen «Ir ahí»
['tp-open', 'tp-umbral', 'tp-tab', 'tp-topic', 'tp-topics-back', 'tp-read', 'tp-home-read', 'tp-reader-back', 'tp-profile'].forEach((a) => NAV.add(a));
['fr-open', 'fr-umbral', 'fr-tab', 'fr-door', 'fr-opt', 'fr-author', 'fr-author-open', 'fr-x-back', 'fr-read', 'fr-reader-back'].forEach((a) => NAV.add(a));
['mkt-open', 'mk-umbral', 'mk-list', 'mk-new', 'mk-item', 'mk-edit', 'mk-form-back'].forEach((a) => NAV.add(a));
['inv-biz', 'inv-biz-open', 'inv-biz-back', 'inv-biz-add', 'inv-biz-exp'].forEach((a) => NAV.add(a));
// Proyectos, viajes y empresas: lo que solo lleva a otra pantalla se puede abrir con «Ir ahí»
['inv-pj-open', 'inv-pj-list', 'inv-pj-new', 'inv-pj-back', 'inv-pj-form-back', 'inv-pj-trip-back', 'inv-pj-trip', 'inv-pj-trip-new', 'inv-pj-trip-all', 'inv-pj-edit', 'inv-pj-trip-edit', 'inv-pj-cancel', 'inv-pj-exp', 'inv-pj-trip-capture', 'inv-pj-report', 'inv-pj-fnew-proj', 'inv-pj-fnew-trip'].forEach((a) => NAV.add(a));
['inv-doc-view', 'inv-doc-xml', 'inv-doc-space', 'inv-doc-space-back', 'inv-doc-viewer-back', 'inv-doc-prev', 'inv-doc-next'].forEach((a) => NAV.add(a)); // Facturas › Documentos (2026-12-22): solo abren o cambian de pantalla
['conn-pp-open', 'conn-pp-pick', 'conn-pp-pick-back', 'conn-pp-card', 'conn-pp-card-back', 'conn-pp-card-chat', 'conn-pf-s-person', 'conn-bz-mode', 'conn-bz-pick', 'conn-bz-open', 'conn-bz-back', 'conn-bz-manage'].forEach((a) => NAV.add(a)); // Conecta lote 4: solo llevan a otra pantalla
['inv-self-open', 'inv-self-go', 'inv-ents-go', 'inv-self-pick', 'inv-self-pick-back'].forEach((a) => NAV.add(a)); // Facturas › «Mi RFC» / «Mis RFC» (2026-12-22): solo llevan a otra pantalla // Facturas › Negocios (2026-12-22): solo llevan a otra pantalla // Consejos: igual

window.MiHelp = function MiHelp(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', TIPS_HELP.es); H.addTexts('en', TIPS_HELP.en); H.addTexts('es', FRASES_HELP.es); H.addTexts('en', FRASES_HELP.en); H.addTexts('es', MKT_HELP.es); H.addTexts('en', MKT_HELP.en);
    const byId = (id) => document.getElementById(id);
    let run = null;            // el recorrido en marcha: { id, steps, i, auto, layer, timer, ... }
    let modeOn = false;        // Modo ayuda prendido
    let bubble = null;         // la explicación del Modo ayuda abierta
    let goEl = null;           // el botón de navegación que esa explicación puede abrir con «Ir ahí»
    let bypass = false;        // mientras «Ir ahí» abre algo, el Modo ayuda lo deja pasar
    let autoAsked = false;     // «Conocer la app» solo se ofrece solo una vez por apertura de la página
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // Los pasos de cada recorrido: sel = dónde se marca (varios = el primero que se vea; puede ser un texto de selector o una función que devuelve el elemento); un paso sin elemento visible se salta.
    // open = cómo llegar a la pantalla del servicio (la pestaña, el botón que lo abre y qué se ve cuando ya cargó).
    const rowOf = (sel) => () => { const b = document.querySelector(sel); return b ? b.parentElement : null; };
    const sectionTitled = (key) => () => { const t = T(key); const h = [...document.querySelectorAll('.mi-main h2')].find((x) => x.textContent.trim() === t); return h ? (h.closest('section') || h.parentElement) : null; };
    const TOURS = {
        start: { steps: [
            { k: 'start1', sel: ['.mi-nav .mi-tab[data-tab="home"]'] },
            { k: 'start2', sel: ['.mi-nav .mi-tab[data-tab="services"]'] },
            { k: 'startA', sel: ['.mi-nav .mi-tab[data-tab="allies"]'] },
            { k: 'start3', sel: ['.mi-nav .mi-tab[data-tab="act"]'] },
            { k: 'start4', sel: ['.mi-top .mi-me-btn'] }, // Cuenta es la foto de arriba (2026-12-19)
        ] },
        fin: { open: { tab: 'services', btn: '[data-act="fin-open"]', ready: '[data-act="fin-add"], [data-act="fin-sub"]' }, steps: [
            { k: 'fin1', sel: ['[data-act="fin-add"]'] },
            { k: 'fin2', sel: [rowOf('[data-act="fin-sub"]')] },
            { k: 'fin3', sel: [rowOf('[data-act="fin-month"]')] },
            { k: 'fin4', sel: ['[data-act="fin-download"]'] },
            { k: 'svn', sel: ['[data-act="svcnav-umbral"]'] },
        ] },
        inv: { open: { tab: 'services', btn: '[data-act="inv-open"]', ready: '[data-act="inv-add"], [data-act="inv-ents"], [data-act="inv-filter"]' }, steps: [
            { k: 'inv1', sel: ['[data-act="inv-add"]'] },
            { k: 'inv2', sel: [sectionTitled('ic_how'), sectionTitled('i_sum_title')] },
            { k: 'inv3', sel: [rowOf('[data-act="inv-filter"]')] },
            { k: 'inv4', sel: ['[data-act="inv-ents"]'] },
            { k: 'inv5', sel: ['[data-act="inv-rules"]'] },
            { k: 'svn', sel: ['[data-act="svcnav-umbral"]'] },
        ] },
        notes: { open: { tab: 'services', btn: '[data-act="nt-open"]', ready: '[data-act="nt-new"], [data-act="nt-open-note"]' }, steps: [
            { k: 'notes1', sel: ['[data-act="nt-new"]'] },
            { k: 'notes2', sel: ['#mi-nt-q'] },
            { k: 'notes3', sel: ['.nt-chips'] },
            { k: 'notes4', sel: ['[data-act="nt-tab"][data-screen="cats"]'] },
            { k: 'notes5', sel: ['[data-act="nt-umbral"]'] },
        ] },
        // Calendario: abre el servicio en la pantalla del mes y espera a que el mes termine de cargar (la cuadrícula) o a que falle (el botón «Reintentar»): si no, «Tus días» y «Lo de ese día» se saltarían por no verse todavía. Sin conexión ni datos esos dos pasos se saltan solos; los de la barra de abajo siempre salen
        calendar: { open: { tab: 'services', btn: '[data-act="cal-open"]', ready: '.cl-grid, .cl-yr, .cl-tg, [data-act="cal-retry"]' }, steps: [
            { k: 'calv', sel: ['.cl-vsel'] },
            { k: 'cal1', sel: ['.cl-mbar'] },
            { k: 'cal2', sel: ['.cl-grid'] },
            { k: 'cal3', sel: ['.cl-day'] },
            { k: 'cal4', sel: ['[data-act="cal-new"]'] },
            { k: 'calc', sel: ['[data-act="cal-cmp-start"]'] },
            { k: 'cal5', sel: ['[data-act="cal-tab"][data-screen="agenda"]'] },
            { k: 'cal6', sel: ['[data-act="cal-tab"][data-screen="layers"]'] },
            { k: 'cal7', sel: ['[data-act="cal-umbral"]'] },
        ] },
        // Consejos: abre el servicio en «Hoy» y espera a que cargue (el consejo del día, los temas o el botón «Reintentar»); sin consejos publicados esos pasos se saltan solos
        tips: { open: { tab: 'services', btn: '[data-act="tp-open"]', ready: '.tp-hero, .tp-seg, [data-act="tp-retry"], .tp .mi-empty' }, steps: [
            { k: 'tp1', sel: ['.tp-hero'] },
            { k: 'tp2', sel: ['.tp-seg'] },
            { k: 'tp3', sel: ['.tp-nav [data-act="tp-tab"][data-screen="topics"]'] },
            { k: 'tp4', sel: ['.tp-nav [data-act="tp-tab"][data-screen="saved"]'] },
            { k: 'tp5', sel: ['[data-act="tp-umbral"]'] },
        ] },
        // Frases: abre el servicio en «Hoy» y espera a que cargue (la frase del día, las puertas o el botón «Reintentar»); sin textos publicados esos pasos se saltan solos
        frases: { open: { tab: 'services', btn: '[data-act="fr-open"]', ready: '.fr-hero, .fr-doors, [data-act="fr-retry"], .fr .mi-empty' }, steps: [
            { k: 'fr1', sel: ['.fr-hero'] },
            { k: 'fr2', sel: ['.fr-doors'] },
            { k: 'fr3', sel: ['.fr-nav [data-act="fr-tab"][data-screen="explore"]'] },
            { k: 'fr4', sel: ['.fr-nav [data-act="fr-tab"][data-screen="saved"]'] },
            { k: 'fr5', sel: ['[data-act="fr-umbral"]'] },
        ] },
        space: { open: { tab: 'services', btn: '[data-act="sp-open"]', ready: '[data-act="sp-new"], [data-act="sp-join"], [data-act="sp-open-space"]' }, steps: [
            { k: 'space1', sel: ['[data-act="sp-open-space"]'] },
            { k: 'space2', sel: ['[data-act="sp-new"]'] },
            { k: 'space3', sel: ['[data-act="sp-join"]'] },
            { k: 'svn', sel: ['[data-act="svcnav-umbral"]'] },
        ] },
    };

    // ---- qué recorridos hay y cuáles ya vio ----
    const seen = (id) => !!(H.person() && Array.isArray(H.person().toursSeen) && H.person().toursSeen.includes(id));
    const available = (id) => (id === 'start' ? true : H.visible(id === 'space' ? 'space' : id));
    const list = () => ['start', ...SVC].filter(available);
    async function markSeen(id) {
        const p = H.person(); if (!p || seen(id)) return;
        p.toursSeen = [...(p.toursSeen || []), id]; // al instante; el servidor lo confirma
        try { const out = await H.api('PUT', '/tours', { id }); if (out && out.person && H.setMe) H.setMe(out); } catch (e) { H.fail(e, true); }
    }

    // ---- elementos que de verdad se ven ----
    function shown(el) {
        if (!el || el.hidden || el.closest('[hidden]')) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return false;
        const cs = getComputedStyle(el);
        return cs.visibility !== 'hidden' && cs.display !== 'none';
    }
    const find = (sels) => { for (const s of [].concat(sels)) { const cand = typeof s === 'function' ? [s()] : [...document.querySelectorAll(s)]; const el = cand.find(shown); if (el) return el; } return null; };

    // ---- el recorrido: pantalla oscurecida + burbuja ----
    function layerHtml() {
        return `<div class="mih-spot" id="mih-spot" aria-hidden="true"></div>
            <div class="mih-bub" id="mih-bub" role="dialog" aria-modal="true" aria-labelledby="mih-h" tabindex="-1"></div>`;
    }
    function bubbleHtml(step, n, m, isLast) {
        const k = step.k;
        return `<p class="mih-kick">${esc(T('h_step', { n, m }))} · ${esc(T(`h_t_${run.id}`))}</p>
            <h2 id="mih-h">${esc(T(`h_s_${k}_t`))}</h2>
            <p><b>${esc(T('h_what'))}</b> ${esc(T(`h_s_${k}_w`))}</p><p><b>${esc(T('h_ex'))}</b> ${esc(T(`h_s_${k}_e`))}</p>
            <div class="mih-row">${n > 1 ? `<button type="button" class="mih-btn ghost" data-mih="back" aria-label="${esc(T('h_back'))}">‹</button>` : ''}<button type="button" class="mih-btn" data-mih="next">${esc(T(isLast ? 'h_done' : 'h_ok'))}</button></div>
            <button type="button" class="mih-skip" data-mih="skip">${esc(T('h_skip'))}</button>`;
    }
    // el rectángulo de un elemento con un poco de aire; los pegados a una orilla (barra de abajo) quedan dentro de la pantalla
    function boxOf(el) {
        const r = el.getBoundingClientRect(); const pad = 6;
        const left = Math.max(4, r.left - pad); const top = Math.max(4, r.top - pad);
        const right = Math.min(window.innerWidth - 4, r.right + pad); const bottom = Math.min(window.innerHeight - 4, r.bottom + pad);
        return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
    }
    function place() {
        if (!run) return;
        if (!S.token || H.locked()) { stop(false); return; } // cerró sesión o se bloqueó: el recorrido no se queda encima
        const bub = byId('mih-bub'); const spot = byId('mih-spot'); if (!bub || !spot) return;
        const step = run.steps[run.i]; const el = run.el && document.contains(run.el) && shown(run.el) ? run.el : find(step.sel);
        run.el = el; run.layer.classList.toggle('nospot', !el); // sin nada que marcar (se cerró lo que explicaba), la pantalla queda oscura y la burbuja sigue ahí
        if (!el) { spot.style.opacity = '0'; return; }
        const b = boxOf(el);
        spot.style.opacity = '1'; spot.style.left = `${b.left}px`; spot.style.top = `${b.top}px`; spot.style.width = `${b.width}px`; spot.style.height = `${b.height}px`;
        const room = window.innerHeight - (b.top + b.height); const need = bub.offsetHeight + 24;
        // debajo si cabe y lo marcado está en la parte de arriba; si no, encima si cabe; si no cabe en ninguno (celular chico con algo alto marcado), del lado que tenga más espacio
        const under = room > need && b.top + b.height < window.innerHeight * 0.55 ? true : (b.top > need ? false : room >= b.top);
        if (under) { bub.style.top = `${b.top + b.height + 12}px`; bub.style.bottom = 'auto'; }
        else { bub.style.bottom = `${window.innerHeight - b.top + 12}px`; bub.style.top = 'auto'; }
        // la burbuja nunca se sale de la pantalla: si no cabe, se pega al borde y tapa un poco lo marcado (que sigue resaltado)
        const rb = bub.getBoundingClientRect();
        if (rb.top < 8) { bub.style.top = '8px'; bub.style.bottom = 'auto'; }
        else if (rb.bottom > window.innerHeight - 8) { bub.style.bottom = '8px'; bub.style.top = 'auto'; }
    }
    async function showStep() {
        if (!run) return;
        const step = run.steps[run.i]; const bub = byId('mih-bub');
        run.el = find(step.sel);
        if (run.el && !(run.el.closest('.mi-nav, .mi-top'))) { try { run.el.scrollIntoView({ block: 'center' }); } catch { /* sin scroll */ } await wait(60); } // salto directo, no suave: en algunos navegadores un scroll suave se queda a medias y el recuadro marcaría otro lugar
        if (!run) return;
        bub.innerHTML = bubbleHtml(step, run.i + 1, run.steps.length, run.i === run.steps.length - 1);
        place();
        const next = bub.querySelector('[data-mih="next"]'); if (next) next.focus({ preventScroll: true });
        bub.setAttribute('aria-label', T(`h_s_${step.k}_t`));
        window.requestAnimationFrame(place);
    }
    // los pasos cuyo elemento se ve AHORA (los demás se saltan: no se explica lo que no está)
    const visibleSteps = (id) => TOURS[id].steps.filter((s) => find(s.sel));
    async function openFor(id) {
        const o = TOURS[id].open; if (!o) return true;
        const have = () => !!find(o.ready);
        if (have()) return true;
        if (!find(o.btn)) { H.go(o.tab); await wait(200); }
        const btn = find(o.btn); if (btn) btn.click();
        for (let i = 0; i < 40 && !have(); i++) await wait(100); // hasta 4 s para que cargue la pantalla del servicio
        return have();
    }
    async function start(id, opts) {
        if (run || !TOURS[id] || !S.token || !S.me || H.locked()) return false;
        if (modeOn) setMode(false);
        if (id === 'start') { if (S.tab !== 'home' || S.view) { H.go('home'); await wait(250); } }
        else if (!(await openFor(id))) { H.toast(T('h_gate')); return false; }
        const steps = visibleSteps(id);
        if (!steps.length) { H.toast(T('h_none')); return false; }
        const layer = document.createElement('div'); layer.className = 'mih-layer'; layer.id = 'mih-layer'; layer.innerHTML = layerHtml();
        document.body.appendChild(layer);
        run = { id, steps, i: 0, auto: !!(opts && opts.auto), layer, el: null, timer: setInterval(place, 400), opener: document.activeElement };
        window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
        layer.addEventListener('click', onLayerClick); document.addEventListener('keydown', onKey, true);
        await showStep();
        return true;
    }
    function stop(markDone) {
        if (!run) return;
        const r = run; run = null;
        clearInterval(r.timer); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); document.removeEventListener('keydown', onKey, true);
        if (r.layer && r.layer.parentNode) r.layer.parentNode.removeChild(r.layer);
        if (markDone) markSeen(r.id);
        if (r.opener && document.contains(r.opener) && r.opener.focus) { try { r.opener.focus({ preventScroll: true }); } catch { /* ya no está */ } }
        if (markDone && H.rerender) H.rerender(); // «Nuevo» pasa a «✓ Visto»
    }
    function onLayerClick(event) {
        const btn = event.target.closest('[data-mih]'); if (!btn || !run) return;
        const a = btn.dataset.mih;
        if (a === 'next') { if (run.i >= run.steps.length - 1) { const id = run.id; stop(true); H.toast(T('h_finished')); void id; } else { run.i += 1; showStep(); } }
        else if (a === 'back') { if (run.i > 0) { run.i -= 1; showStep(); } }
        else if (a === 'skip') stop(true);
    }
    function onKey(event) {
        if (!run) return;
        if (event.key === 'Escape') { event.preventDefault(); stop(true); return; }
        if (event.key === 'Tab') { // el foco se queda dentro de la burbuja
            const items = [...byId('mih-bub').querySelectorAll('button')]; if (!items.length) return;
            const first = items[0]; const last = items[items.length - 1];
            if (!byId('mih-bub').contains(document.activeElement)) { event.preventDefault(); first.focus(); }
            else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    }

    // ---- Modo ayuda ----
    function helpKeyOf(el) {
        const act = el.dataset ? el.dataset.act : '';
        if (act === 'tab' && TABS.includes(el.dataset.tab)) return `tab_${el.dataset.tab}`;
        if (act === 'me-open' && el.dataset.view) { const k = `me_${el.dataset.view.replace(/^me-/, '')}`; return TXT.es[`m_${k}`] ? k : ''; }
        if (act === 'pf-open' && el.dataset.part === 'rec') return 'pf_rec'; // Mi perfil › Actividad recurrente
        if (act === 'pf-open' && el.dataset.part === 'prio') return 'pf_prio'; // Mi perfil › Qué es urgente para mí
        if (el.dataset && el.dataset.pu === 'type' && el.dataset.type === 'urgent') return 'pu_urgent'; // Cuenta › Notificaciones › «Lo urgente»
        if ((act === 'act-ty' || act === 'act-f-ty') && el.dataset.value === 'all') return 'af_all'; // «Todo» de los tipos de Actividad
        if (act === 'av-tab' && el.dataset.tab) return `av_tab_${el.dataset.tab}`; // «Crear mi avatar»: un apartado
        if ((act === 'av-set' || act === 'av-toggle' || act === 'av-range') && el.dataset.key) return `av_k_${el.dataset.key}`; // …y cada rasgo
        if (act === 'av-color') return 'av_k_own'; // …y el color propio
        if (act && BY_ACT[act]) return BY_ACT[act];
        return '';
    }
    function closeBubble() { if (bubble && bubble.parentNode) bubble.parentNode.removeChild(bubble); bubble = null; document.removeEventListener('keydown', onBubbleKey, true); }
    function onBubbleKey(event) { if (event.key === 'Escape') { event.preventDefault(); closeBubble(); } }
    function explain(el) {
        closeBubble();
        const key = helpKeyOf(el);
        const tile = el.closest('.mi-svc'); // «Abrir» de una tarjeta de servicio: el nombre es el del servicio
        const nameEl = el.matches('.mi-tab') ? el.lastElementChild : tile && tile.querySelector('strong') ? tile.querySelector('strong') : (el.querySelector('b, strong') || el); // el nombre del botón, sin pegarle su descripción ni la foto de la pestaña
        const label = (el.getAttribute('aria-label') || (nameEl && nameEl.textContent) || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        const nav = !!(el.dataset && NAV.has(el.dataset.act)); // lo que solo lleva a otra pantalla se puede abrir con «Ir ahí» sin apagar el Modo ayuda
        goEl = nav ? el : null;
        const title = key ? '' : (label || T('h_unknown_t'));
        bubble = document.createElement('div'); bubble.className = 'mih-pop'; bubble.setAttribute('role', 'dialog'); bubble.setAttribute('aria-label', label || T('h_unknown_t'));
        bubble.innerHTML = `${title ? `<h2 class="mih-pt">${esc(title)}</h2>` : (label ? `<h2 class="mih-pt">${esc(label)}</h2>` : '')}
            ${key ? `<p><b>${esc(T('h_what'))}</b> ${esc(T(`m_${key}`))}</p><p><b>${esc(T('h_ex'))}</b> ${esc(T(`m_${key}_e`))}</p>` : `<p>${esc(T('h_unknown'))}</p>`}
            <div class="mih-row">${nav ? `<button type="button" class="mih-btn ghost" data-mhp="go">${esc(T('h_go'))}</button>` : ''}<button type="button" class="mih-btn" data-mhp="close">${esc(T('h_close'))}</button></div>`;
        document.body.appendChild(bubble);
        bubble.addEventListener('click', (e) => {
            const b = e.target.closest('[data-mhp]'); if (!b) return;
            const target = b.dataset.mhp === 'go' ? goEl : null;
            closeBubble();
            if (target && document.contains(target)) { bypass = true; try { target.click(); } finally { bypass = false; } }
            else if (target && target.dataset.act === 'tab') H.go(target.dataset.tab);
        });
        document.addEventListener('keydown', onBubbleKey, true);
        const r = el.getBoundingClientRect(); const h = bubble.offsetHeight;
        const below = r.bottom + 10 + h < window.innerHeight - 8 && r.top < window.innerHeight * 0.5;
        bubble.style.top = below ? `${r.bottom + 10}px` : `${Math.max(8, r.top - h - 10)}px`;
        const ok = bubble.querySelector('[data-mhp="close"]'); if (ok) ok.focus({ preventScroll: true });
    }
    // Mientras está prendido, todo lo que se toca y haría algo se explica en vez de ejecutarse (campos de texto aparte: escribir no hace nada por sí solo)
    const TOUCH = 'button, a[href], [data-act], summary, select, input[type="checkbox"], input[type="radio"], input[type="file"], input[type="range"], input[type="submit"], label';
    function onCapture(event) {
        if (!modeOn || bypass) return;
        if (H.locked() || !S.token) { setMode(false); return; } // sesión bloqueada o cerrada: el Modo ayuda no estorba para poner el PIN
        const t = event.target; if (!t || !t.closest) return;
        if (t.closest('#mih-pill, .mih-pop, .mi-lk-notice, #mih-layer')) return; // la píldora, la explicación y el aviso de inactividad se usan normal
        if (event.type === 'submit') { event.preventDefault(); event.stopPropagation(); return; }
        if (event.type === 'change') { if (t.matches('select, input[type="checkbox"], input[type="radio"]')) event.stopImmediatePropagation(); return; }
        const el = t.closest(TOUCH); if (!el) return;
        if (el.matches('label') && !el.querySelector('input[type="checkbox"], input[type="radio"], input[type="file"], input[type="color"]')) return; // una etiqueta de un campo de texto
        event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
        if (event.type === 'click') explain(el.matches('label') ? (el.querySelector('input') || el) : el);
    }
    function pillHtml() { return `<div class="mih-pill" id="mih-pill" role="status"><span>${esc(T('h_mode_pill'))}</span><button type="button" data-mhp="off" aria-label="${esc(T('h_mode_off'))}">×</button></div>`; }
    function setMode(on) {
        if (on === modeOn) return;
        modeOn = on;
        if (on) {
            document.addEventListener('click', onCapture, true); document.addEventListener('submit', onCapture, true); document.addEventListener('change', onCapture, true);
            const holder = document.createElement('div'); holder.id = 'mih-pillwrap'; holder.innerHTML = pillHtml(); document.body.appendChild(holder);
            holder.addEventListener('click', (e) => { if (e.target.closest('[data-mhp="off"]')) setMode(false); });
        } else {
            document.removeEventListener('click', onCapture, true); document.removeEventListener('submit', onCapture, true); document.removeEventListener('change', onCapture, true);
            closeBubble(); const holder = byId('mih-pillwrap'); if (holder && holder.parentNode) holder.parentNode.removeChild(holder);
        }
        if (S.view === 'me-help' && H.rerender) H.rerender();
    }

    // ---- la tarjeta de Cuenta › Ayuda y soporte ----
    const ICON = { start: '◎', fin: '＄', inv: '▤', space: '⌂', notes: '✎', calendar: '▦', tips: '✦', frases: '❝' };
    function card() {
        const rows = list().map((id) => `<button type="button" class="mih-row-btn" data-act="hlp-tour" data-id="${id}"><i class="mih-ic" aria-hidden="true">${ICON[id]}</i><span class="mih-rt"><b>${esc(T(`h_t_${id}`))}</b><small>${esc(T(`h_t_${id}_sub`))}</small></span><span class="mih-tag${seen(id) ? ' seen' : ''}">${esc(T(seen(id) ? 'h_seen' : 'h_new'))}</span></button>`).join('');
        return `<section class="mi-card mih-card"><h2>${esc(T('h_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('h_hint'))}</p><div class="mih-list">${rows}</div></section>
            <section class="mi-card mih-card"><label class="mi-switch"><span><strong>${esc(T('h_mode'))}</strong><br><span class="mi-muted">${esc(T('h_mode_hint'))}</span></span><input type="checkbox" data-hlp="mode" ${modeOn ? 'checked' : ''}></label></section>`;
    }
    async function click(act, el) {
        if (act === 'hlp-tour') await start(el.dataset.id, { auto: false });
    }
    function change(event) {
        const t = event.target; if (!t || !t.dataset || t.dataset.hlp !== 'mode') return false;
        setMode(!!t.checked); if (t.checked) H.toast(T('h_mode_on_toast'));
        return true;
    }
    // Primera vez: ya terminó el asistente y está en Inicio sin nada abierto → se ofrece «Conocer la app» (con «Omitir recorrido»). Una sola vez por apertura de la página.
    function afterMe() {
        if (autoAsked || run || !S.token || !S.me || S.me.mustChange || H.locked()) return;
        const p = H.person(); if (!p || !p.onboarded || seen('start')) return;
        if (S.tab !== 'home' || S.view || S.modal) return;
        autoAsked = true;
        setTimeout(() => { if (!run && S.token && S.me && S.tab === 'home' && !S.view && !S.modal && !H.locked() && !seen('start')) start('start', { auto: true }); }, 1100);
    }
    function reset() { autoAsked = false; if (run) stop(false); if (modeOn) setMode(false); }
    return { card, click, change, afterMe, reset, active: () => !!run || modeOn };
};
})();
