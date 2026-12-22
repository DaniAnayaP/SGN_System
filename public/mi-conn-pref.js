// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, LOTE 3 (piezas 6 y 7; Daniel, 2026-12-22): lo que ve SOLO la persona de cada conversación, la ficha del negocio, bloquear y reportar, tu estado y «No molestar», y el buscador.
// Dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiConnPref; mi-conn.js lo arma con lo que necesita (como a mi-conn-space.js). Si no cargó, Conecta sigue igual.
// Las rutas están en endConnectPrefRoutes.js (/api/public/mi/connect/*). Todo texto que viene del servidor se escapa con esc() antes de pintarse.
//   · «Esta conversación» (la paleta del chat): nombre que ves (apodo), color, fondo, avisos al celular, silenciar, fijar arriba y «Bloquear y reportar». Solo cambia cómo la ves TÚ: el negocio no se entera.
//   · La ficha del negocio (tocar su nombre arriba del chat): lo que ya le diste (tu nombre y tu celular, tapado), lo que tienes ligado a tus servicios con él (citas y videos) y las mismas acciones.
//     «Mis facturas» no sale: Facturas todavía no se liga a un negocio de Conecta.
//   · Bloquear y reportar: dejas de recibir lo suyo y no le puedes escribir; el equipo de Umbral recibe el reporte SIN tu nombre. Se desbloquea desde «Negocios bloqueados» (abajo de la bandeja).
//   · Tu estado (Disponible, En el trabajo, En una junta, No molestar) y quién lo ve («Mis personas» o «Nadie»; un negocio NUNCA lo ve). «No molestar» calla los avisos de Conecta hasta la hora que elijas.
//   · El buscador: mensajes de tus conversaciones y espacios, negocios por nombre o apodo y títulos de lo tuyo en Calendario y Notas. Solo para ti.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        // la bandeja: buscar y estado
        cp_search_ph: 'Buscar en tus conversaciones y servicios', cp_search_aria: 'Buscar', cp_status_aria: 'Tu estado: {state}. Toca para cambiarlo.',
        cp_st_available: 'Disponible', cp_st_work: 'En el trabajo', cp_st_meeting: 'En una junta', cp_st_dnd: 'No molestar',
        cp_st_available_d: 'Recibes los avisos de siempre', cp_st_work_d: 'Lo ven tus personas; los avisos siguen igual', cp_st_meeting_d: 'Lo ven tus personas; los avisos siguen igual', cp_st_dnd_d: 'Sin avisos de Conecta',
        cp_dnd_until_pill: 'No molestar · hasta {when}', cp_blocked_h: 'Negocios bloqueados', cp_blocked_tag: 'Bloqueado', cp_blocked_open: 'Ver', cp_blocked_n: '{n} bloqueados', cp_blocked_n1: '1 bloqueado',
        // tu estado
        cp_status_h: 'Tu estado', cp_status_hint: 'Dile a tus personas cómo andas. Un negocio nunca lo ve.', cp_dnd_for: '¿Hasta cuándo?', cp_dur_1h: '1 hora', cp_dur_tom: 'Hasta mañana 8:00', cp_dur_pick: 'Elegir…',
        cp_pick_label: 'Elige el día y la hora', cp_quiet_h: 'Tu horario sin avisos', cp_quiet_d: 'El de Umbral sigue igual. Lo cambias en Cuenta › Notificaciones.',
        cp_vis_h: 'Quién ve tu estado', cp_vis_people: 'Mis personas', cp_vis_nobody: 'Nadie', cp_vis_note: 'Los negocios nunca ven tu estado. «Mis personas» se llena cuando invites a alguien.',
        cp_done: 'Listo', cp_cancel: 'Cancelar', cp_status_saved: 'Estado guardado.',
        // Esta conversación
        cp_pref_h: 'Esta conversación', cp_pref_sub: 'Solo cambia cómo la ves tú.', cp_nick: 'Nombre que ves', cp_nick_ph: 'Por ejemplo: Mi dentista', cp_nick_real: 'El nombre real sigue siendo «{name}».',
        cp_color: 'Color', cp_color_auto: 'Automático', cp_c_0: 'Morado', cp_c_1: 'Azul', cp_c_2: 'Verde', cp_c_3: 'Ámbar', cp_c_4: 'Rojo', cp_c_5: 'Rosa',
        cp_bg: 'Fondo', cp_bg_plain: 'Liso', cp_bg_dots: 'Puntitos', cp_bg_soft: 'Degradado', cp_notify: 'Avisos al celular', cp_mute: 'Silenciar', cp_mute_off: 'No', cp_mute_until: 'Hasta {when}', cp_mute_forever: 'Hasta que lo cambies',
        cp_pin: 'Fijar arriba', cp_pin_on: 'Sí', cp_pin_off: 'No', cp_block: 'Bloquear y reportar', cp_block_d: 'Dejas de recibir y avisas al equipo de Umbral', cp_pref_open: 'Personalizar esta conversación', cp_pref_saved: 'Listo, guardado.',
        // silenciar
        cp_mute_h: 'Silenciar esta conversación', cp_mute_hint: 'No te avisa en la campana ni en el celular y no suma al contador. Los mensajes sí se guardan.',
        cp_m_1h: '1 hora', cp_m_8h: '8 horas', cp_m_tom: 'Hasta mañana 8:00', cp_m_forever: 'Hasta que yo lo cambie', cp_m_off: 'Quitar el silencio', cp_back: 'Volver',
        // bloquear y reportar
        cp_blk_h: 'Bloquear y reportar a {name}', cp_blk_hint: 'Dejas de recibir sus mensajes, avisos y comunicados, y tú ya no le puedes escribir. Avisamos al equipo de Umbral: en su lista de reportes no sale tu nombre. Lo puedes desbloquear cuando quieras.',
        cp_blk_why: 'Motivo', cp_r_spam: 'Publicidad o spam que no pedí', cp_r_unknown: 'No lo conozco', cp_r_inappropriate: 'Contenido inapropiado', cp_r_other: 'Otro',
        cp_blk_note_ph: 'Cuéntanos más (opcional)', cp_blk_do: 'Bloquear y reportar', cp_blk_done: '{name} quedó bloqueado.', cp_unblock: 'Desbloquear', cp_unblocked: '{name} ya no está bloqueado.',
        cp_unblock_h: 'Desbloquear a {name}', cp_unblock_hint: 'Volverás a recibir sus mensajes, avisos y comunicados, y podrás escribirle. El reporte que mandaste se queda con el equipo de Umbral.',
        // la ficha
        cp_card_back: 'Volver', cp_linked_h: 'Ligado a tus servicios', cp_appts: 'Mis citas', cp_appts_none: 'Sin citas próximas', cp_appts_1: '1 cita próxima', cp_appts_n: '{n} citas próximas', cp_next: 'Sigue: {when}',
        cp_videos: 'Videos', cp_videos_none: 'Sin videos', cp_videos_1: '1 video', cp_videos_n: '{n} videos', cp_shared_h: 'Lo que {name} ve de ti',
        cp_shared_d: '{name} solo ve lo que ya le diste: tu nombre y tu celular. No ve tus otros negocios, finanzas ni espacios.', cp_shared_name: 'Nombre', cp_shared_phone: 'Celular',
        cp_card_chat: 'Ir al chat', cp_card_blocked: 'Bloqueaste a este negocio: no recibes lo suyo y no le puedes escribir.', cp_actions_h: 'Tú decides',
        // buscador
        cp_s_h: 'Buscar', cp_s_hint: 'Escribe al menos 2 letras para buscar.', cp_s_priv: 'La búsqueda es solo para ti.', cp_s_loading: 'Buscando…', cp_s_none: 'No encontré nada con «{q}».',
        cp_s_all: 'Todo', cp_s_msgs: 'Mensajes', cp_s_biz: 'Negocios', cp_s_svc: 'Servicios', cp_s_in_msgs: 'Mensajes', cp_s_in_biz: 'Negocios', cp_s_in_svc: 'En tus servicios',
        cp_s_events: 'Calendario', cp_s_notes: 'Notas', cp_s_locked: 'Facturas · no la tienes contratada', cp_s_space: 'Espacio', cp_s_you: 'Tú', cp_s_f_label: 'Filtrar los resultados', cp_s_back: 'Volver a tus conversaciones',
        // errores
        cn_e_BLOCKED: 'Bloqueaste a este negocio. Desbloquéalo para ver la conversación.', cn_e_PREF: 'No se pudo guardar ese cambio.', cn_e_NICK_LONG: 'El nombre es muy largo (máximo 40 letras).', cn_e_MUTE: 'Esa hora no sirve. Elige una hora que todavía no pase.',
        cn_e_REASON: 'Elige un motivo.', cn_e_NOTE_LONG: 'La nota es muy larga (máximo 300 letras).', cn_e_STATE: 'Ese estado no existe.',
        cn_e_UNTIL: 'Elige una hora que todavía no pase (hasta 7 días).', cn_e_VISIBLE: 'Esa opción no existe.', cn_e_QUERY: 'Escribe de 2 a 60 letras.', cn_e_SPACES_OFF: 'Espacios no está disponible por ahora.',
        // ayuda (Modo ayuda): cada botón trae su explicación
        m_conn_pf_search: 'Abre el buscador: mensajes, negocios y lo tuyo en Calendario y Notas. La búsqueda es solo para ti.', m_conn_pf_search_e: 'Escribes «cita» y ves tus mensajes y eventos con esa palabra.',
        m_conn_pf_status: 'Elige tu estado y, si quieres, activa «No molestar» para no recibir avisos de Conecta un rato.', m_conn_pf_status_e: 'Pones «No molestar» hasta mañana 8:00.',
        m_conn_pf_state: 'Elige ese estado.', m_conn_pf_state_e: 'Marcas «En una junta».', m_conn_pf_dur: 'Elige hasta cuándo dura «No molestar».', m_conn_pf_dur_e: 'Eliges «1 hora».', m_conn_pf_vis: 'Elige quién ve tu estado: tus personas o nadie. Un negocio nunca lo ve.', m_conn_pf_vis_e: 'Eliges «Nadie».',
        m_conn_pf_status_do: 'Guarda tu estado.', m_conn_pf_status_do_e: 'Tocas «Listo».', m_conn_pf_card: 'Abre la ficha del negocio: lo que ya le diste y lo que tienes ligado con él.', m_conn_pf_card_e: 'Tocas el nombre de tu clínica y ves tus citas.',
        m_conn_pf_card_back: 'Regresa a donde estabas.', m_conn_pf_card_back_e: 'Cierras la ficha y sigues en el chat.', m_conn_pf_card_chat: 'Te lleva al chat con este negocio.', m_conn_pf_card_chat_e: 'Quieres preguntar por tu cita.',
        m_conn_pf_sheet: 'Abre «Esta conversación»: nombre, color, fondo, silencio y más. Solo cambia cómo la ves tú.', m_conn_pf_sheet_e: 'Le pones un color a tu chat con el dentista.',
        m_conn_pf_nick: 'Aquí escribes el nombre con el que ves esta conversación (hasta 40 letras). Solo tú lo ves.', m_conn_pf_nick_e: '«Mi dentista».', m_conn_pf_color: 'Elige el color de esta conversación. «Automático» usa el de tu app.', m_conn_pf_color_e: 'Eliges el azul.',
        m_conn_pf_bg: 'Elige el fondo de esta conversación.', m_conn_pf_bg_e: 'Eliges «Puntitos».', m_conn_pf_pin: 'Fija esta conversación arriba de tu bandeja, o la suelta.', m_conn_pf_pin_e: 'Fijas el chat de tu familia.',
        m_conn_pf_mute: 'Elige por cuánto tiempo silencias esta conversación: sin avisos y sin contador.', m_conn_pf_mute_e: 'La silencias hasta mañana 8:00.', m_conn_pf_mute_do: 'Silencia esta conversación por ese tiempo.', m_conn_pf_mute_do_e: 'Tocas «8 horas».',
        m_conn_pf_notify: 'Elige cuánto dice el aviso del celular de esta conversación.', m_conn_pf_notify_e: 'Eliges «Solo un aviso».', m_conn_pf_done: 'Guarda lo que cambiaste y cierra.', m_conn_pf_done_e: 'Terminas de personalizar el chat.',
        m_conn_pf_block: 'Bloquea al negocio y avisa al equipo de Umbral. Dejas de recibir lo suyo y no le puedes escribir.', m_conn_pf_block_e: 'Un negocio te manda publicidad que no pediste.', m_conn_pf_reason: 'Elige el motivo del reporte.', m_conn_pf_reason_e: 'Eliges «Publicidad o spam».',
        m_conn_pf_block_do: 'Confirma: bloquea y manda el reporte. Tu nombre no sale en la lista del equipo.', m_conn_pf_block_do_e: 'Tocas «Bloquear y reportar».', m_conn_pf_unblock: 'Desbloquea al negocio: vuelves a recibir lo suyo y le puedes escribir.', m_conn_pf_unblock_e: 'Ya se arregló y lo desbloqueas.',
        m_conn_pf_blk_toggle: 'Muestra u oculta tus negocios bloqueados.', m_conn_pf_blk_toggle_e: 'Buscas el negocio que quieres desbloquear.', m_conn_pf_blk_open: 'Abre la ficha de ese negocio bloqueado para desbloquearlo.', m_conn_pf_blk_open_e: 'Lo desbloqueas.',
        m_conn_pf_s_back: 'Cierra el buscador y vuelve a tus conversaciones.', m_conn_pf_s_back_e: 'Ya encontraste lo que buscabas.', m_conn_pf_sf: 'Filtra los resultados: todo, mensajes, negocios o servicios.', m_conn_pf_sf_e: 'Tocas «Mensajes».',
        m_conn_pf_s_open: 'Abre esa conversación.', m_conn_pf_s_open_e: 'Ves el mensaje donde te dieron la dirección.', m_conn_pf_s_space: 'Abre ese espacio.', m_conn_pf_s_space_e: 'Ves el mensaje de tu familia.', m_conn_pf_q: 'Escribe lo que buscas (de 2 a 60 letras).', m_conn_pf_q_e: '«cita».',
        m_conn_pf_close: 'Cierra esta ventana sin cambiar nada.', m_conn_pf_close_e: 'Cambiaste de idea.',
    },
    en: {
        cp_search_ph: 'Search your conversations and services', cp_search_aria: 'Search', cp_status_aria: 'Your status: {state}. Tap to change it.',
        cp_st_available: 'Available', cp_st_work: 'At work', cp_st_meeting: 'In a meeting', cp_st_dnd: 'Do not disturb',
        cp_st_available_d: 'You get your usual alerts', cp_st_work_d: 'Your people see it; alerts stay the same', cp_st_meeting_d: 'Your people see it; alerts stay the same', cp_st_dnd_d: 'No Connect alerts',
        cp_dnd_until_pill: 'Do not disturb · until {when}', cp_blocked_h: 'Blocked businesses', cp_blocked_tag: 'Blocked', cp_blocked_open: 'View', cp_blocked_n: '{n} blocked', cp_blocked_n1: '1 blocked',
        cp_status_h: 'Your status', cp_status_hint: 'Let your people know how you are doing. A business never sees it.', cp_dnd_for: 'Until when?', cp_dur_1h: '1 hour', cp_dur_tom: 'Until tomorrow 8:00', cp_dur_pick: 'Pick…',
        cp_pick_label: 'Pick the day and time', cp_quiet_h: 'Your quiet hours', cp_quiet_d: 'Umbral’s stay the same. You change them in Account › Notifications.',
        cp_vis_h: 'Who sees your status', cp_vis_people: 'My people', cp_vis_nobody: 'Nobody', cp_vis_note: 'Businesses never see your status. “My people” fills up when you invite someone.',
        cp_done: 'Done', cp_cancel: 'Cancel', cp_status_saved: 'Status saved.',
        cp_pref_h: 'This conversation', cp_pref_sub: 'Only changes how you see it.', cp_nick: 'Name you see', cp_nick_ph: 'For example: My dentist', cp_nick_real: 'The real name is still “{name}”.',
        cp_color: 'Color', cp_color_auto: 'Automatic', cp_c_0: 'Purple', cp_c_1: 'Blue', cp_c_2: 'Green', cp_c_3: 'Amber', cp_c_4: 'Red', cp_c_5: 'Pink',
        cp_bg: 'Background', cp_bg_plain: 'Plain', cp_bg_dots: 'Dots', cp_bg_soft: 'Gradient', cp_notify: 'Phone alerts', cp_mute: 'Mute', cp_mute_off: 'No', cp_mute_until: 'Until {when}', cp_mute_forever: 'Until you change it',
        cp_pin: 'Pin to the top', cp_pin_on: 'Yes', cp_pin_off: 'No', cp_block: 'Block and report', cp_block_d: 'You stop receiving and tell the Umbral team', cp_pref_open: 'Customize this conversation', cp_pref_saved: 'Done, saved.',
        cp_mute_h: 'Mute this conversation', cp_mute_hint: 'No bell or phone alerts and it does not add to the counter. Messages are still saved.',
        cp_m_1h: '1 hour', cp_m_8h: '8 hours', cp_m_tom: 'Until tomorrow 8:00', cp_m_forever: 'Until I change it', cp_m_off: 'Remove the mute', cp_back: 'Back',
        cp_blk_h: 'Block and report {name}', cp_blk_hint: 'You stop receiving their messages, alerts and announcements, and you can no longer write to them. We tell the Umbral team: your name does not appear in their list of reports. You can unblock whenever you want.',
        cp_blk_why: 'Reason', cp_r_spam: 'Ads or spam I did not ask for', cp_r_unknown: 'I do not know them', cp_r_inappropriate: 'Inappropriate content', cp_r_other: 'Other',
        cp_blk_note_ph: 'Tell us more (optional)', cp_blk_do: 'Block and report', cp_blk_done: '{name} is now blocked.', cp_unblock: 'Unblock', cp_unblocked: '{name} is no longer blocked.',
        cp_unblock_h: 'Unblock {name}', cp_unblock_hint: 'You will receive their messages, alerts and announcements again and you will be able to write to them. The report you sent stays with the Umbral team.',
        cp_card_back: 'Back', cp_linked_h: 'Linked to your services', cp_appts: 'My appointments', cp_appts_none: 'No upcoming appointments', cp_appts_1: '1 upcoming appointment', cp_appts_n: '{n} upcoming appointments', cp_next: 'Next: {when}',
        cp_videos: 'Videos', cp_videos_none: 'No videos', cp_videos_1: '1 video', cp_videos_n: '{n} videos', cp_shared_h: 'What {name} sees of you',
        cp_shared_d: '{name} only sees what you already gave: your name and your phone. They do not see your other businesses, finances or spaces.', cp_shared_name: 'Name', cp_shared_phone: 'Phone',
        cp_card_chat: 'Go to the chat', cp_card_blocked: 'You blocked this business: you receive nothing from them and you cannot write to them.', cp_actions_h: 'You decide',
        cp_s_h: 'Search', cp_s_hint: 'Type at least 2 letters to search.', cp_s_priv: 'The search is only for you.', cp_s_loading: 'Searching…', cp_s_none: 'I found nothing for “{q}”.',
        cp_s_all: 'All', cp_s_msgs: 'Messages', cp_s_biz: 'Businesses', cp_s_svc: 'Services', cp_s_in_msgs: 'Messages', cp_s_in_biz: 'Businesses', cp_s_in_svc: 'In your services',
        cp_s_events: 'Calendar', cp_s_notes: 'Notes', cp_s_locked: 'Invoices · not in your plan', cp_s_space: 'Space', cp_s_you: 'You', cp_s_f_label: 'Filter the results', cp_s_back: 'Back to your conversations',
        cn_e_BLOCKED: 'You blocked this business. Unblock it to see the conversation.', cn_e_PREF: 'That change could not be saved.', cn_e_NICK_LONG: 'The name is too long (40 letters at most).', cn_e_MUTE: 'That time does not work. Pick a time that has not passed yet.',
        cn_e_REASON: 'Pick a reason.', cn_e_NOTE_LONG: 'The note is too long (300 letters at most).', cn_e_STATE: 'That status does not exist.',
        cn_e_UNTIL: 'Pick a time that has not passed yet (up to 7 days).', cn_e_VISIBLE: 'That option does not exist.', cn_e_QUERY: 'Type 2 to 60 letters.', cn_e_SPACES_OFF: 'Spaces is not available right now.',
        m_conn_pf_search: 'Opens the search: messages, businesses and yours in Calendar and Notes. The search is only for you.', m_conn_pf_search_e: 'You type “appointment” and see your messages and events with that word.',
        m_conn_pf_status: 'Pick your status and, if you want, turn on “Do not disturb” to get no Connect alerts for a while.', m_conn_pf_status_e: 'You set “Do not disturb” until tomorrow 8:00.',
        m_conn_pf_state: 'Picks that status.', m_conn_pf_state_e: 'You mark “In a meeting”.', m_conn_pf_dur: 'Picks how long “Do not disturb” lasts.', m_conn_pf_dur_e: 'You pick “1 hour”.', m_conn_pf_vis: 'Picks who sees your status: your people or nobody. A business never sees it.', m_conn_pf_vis_e: 'You pick “Nobody”.',
        m_conn_pf_status_do: 'Saves your status.', m_conn_pf_status_do_e: 'You tap “Done”.', m_conn_pf_card: 'Opens the business card: what you already gave them and what you have linked with them.', m_conn_pf_card_e: 'You tap your clinic’s name and see your appointments.',
        m_conn_pf_card_back: 'Goes back to where you were.', m_conn_pf_card_back_e: 'You close the card and stay in the chat.', m_conn_pf_card_chat: 'Takes you to the chat with this business.', m_conn_pf_card_chat_e: 'You want to ask about your appointment.',
        m_conn_pf_sheet: 'Opens “This conversation”: name, color, background, mute and more. It only changes how you see it.', m_conn_pf_sheet_e: 'You give your chat with the dentist a color.',
        m_conn_pf_nick: 'Write here the name you see this conversation with (up to 40 letters). Only you see it.', m_conn_pf_nick_e: '“My dentist”.', m_conn_pf_color: 'Picks the color of this conversation. “Automatic” uses your app’s.', m_conn_pf_color_e: 'You pick blue.',
        m_conn_pf_bg: 'Picks the background of this conversation.', m_conn_pf_bg_e: 'You pick “Dots”.', m_conn_pf_pin: 'Pins this conversation to the top of your inbox, or lets it go.', m_conn_pf_pin_e: 'You pin your family chat.',
        m_conn_pf_mute: 'Pick for how long you mute this conversation: no alerts and no counter.', m_conn_pf_mute_e: 'You mute it until tomorrow 8:00.', m_conn_pf_mute_do: 'Mutes this conversation for that time.', m_conn_pf_mute_do_e: 'You tap “8 hours”.',
        m_conn_pf_notify: 'Picks how much the phone alert of this conversation says.', m_conn_pf_notify_e: 'You pick “Just an alert”.', m_conn_pf_done: 'Saves what you changed and closes.', m_conn_pf_done_e: 'You finish customizing the chat.',
        m_conn_pf_block: 'Blocks the business and tells the Umbral team. You stop receiving theirs and you cannot write to them.', m_conn_pf_block_e: 'A business sends you ads you did not ask for.', m_conn_pf_reason: 'Picks the reason for the report.', m_conn_pf_reason_e: 'You pick “Ads or spam”.',
        m_conn_pf_block_do: 'Confirms: blocks and sends the report. Your name does not appear in the team’s list.', m_conn_pf_block_do_e: 'You tap “Block and report”.', m_conn_pf_unblock: 'Unblocks the business: you receive theirs again and you can write to them.', m_conn_pf_unblock_e: 'It got sorted out and you unblock them.',
        m_conn_pf_blk_toggle: 'Shows or hides your blocked businesses.', m_conn_pf_blk_toggle_e: 'You look for the business you want to unblock.', m_conn_pf_blk_open: 'Opens the card of that blocked business so you can unblock it.', m_conn_pf_blk_open_e: 'You unblock it.',
        m_conn_pf_s_back: 'Closes the search and goes back to your conversations.', m_conn_pf_s_back_e: 'You already found what you were looking for.', m_conn_pf_sf: 'Filters the results: all, messages, businesses or services.', m_conn_pf_sf_e: 'You tap “Messages”.',
        m_conn_pf_s_open: 'Opens that conversation.', m_conn_pf_s_open_e: 'You see the message where they gave you the address.', m_conn_pf_s_space: 'Opens that space.', m_conn_pf_s_space_e: 'You see your family’s message.', m_conn_pf_q: 'Type what you are looking for (2 to 60 letters).', m_conn_pf_q_e: '“appointment”.',
        m_conn_pf_close: 'Closes this window without changing anything.', m_conn_pf_close_e: 'You changed your mind.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const I = {
    palette: svg('<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10.5" r="1"/><circle cx="12" cy="7.8" r="1"/><circle cx="15.5" cy="10.5" r="1"/><path d="M12 21a2.2 2.2 0 0 1 0-4.4h2a2 2 0 0 0 2-2"/>'),
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>'), pin: svg('<path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>'),
    bellOff: svg('<path d="M6.5 6.8A6 6 0 0 0 6 9c0 6-2 7.5-2 7.5h12M18 14c.6 1.8 2 2.5 2 2.5M9.5 4.6A6 6 0 0 1 18 9"/><path d="M10 20a2 2 0 0 0 4 0M4 4l16 16"/>'),
    bell: svg('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>'), block: svg('<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>'),
    chev: svg('<path d="m9 6 6 6-6 6"/>'), back: svg('<path d="m15 6-6 6 6 6"/>'), moon: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),
    cal: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'), play: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.5 5 2.5-5 2.5z"/>'),
    note: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>'), lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), people: svg('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5.3a3 3 0 0 1 0 5.4M21 20a6 6 0 0 0-4-5.6"/>'),
};
const COLORS = ['#7C4DCC', '#2A62C9', '#1F7A4D', '#B7791F', '#C43A3F', '#C0467A']; // los seis de la maqueta (el servidor revisa la misma lista)
const BGS = ['', 'dots', 'soft'];
const REASONS = ['spam', 'unknown', 'inappropriate', 'other'];
const STATES = ['available', 'work', 'meeting', 'dnd'];
const FOREVER_YEAR = 9000; // el servidor guarda «hasta que lo cambie» como el año 9999
const NICK_MAX = 40; const NOTE_MAX = 300; const Q_MIN = 2; const Q_MAX = 60; const DEBOUNCE_MS = 350;

window.MiConnPref = function MiConnPref(H, X) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const C = () => X.C();
    const fresh = () => ({
        prefs: { biz: {}, space: {}, person: {} }, blocked: [], blockedOpen: false, presence: { state: 'available', until: '', visibleTo: 'people', dnd: false },
        target: null, nick: '', blk: { reason: '', note: '', busy: false }, st: null, card: null, search: { q: '', f: 'all', loading: false, out: null, error: '', seq: 0, timer: 0 },
    });
    let P = fresh();

    // ---- lo que llega con la bandeja ----
    function setInbox(out) {
        P.prefs = { biz: (out && out.prefs && out.prefs.biz) || {}, space: (out && out.prefs && out.prefs.space) || {}, person: (out && out.prefs && out.prefs.person) || {} };
        P.blocked = Array.isArray(out && out.blocked) ? out.blocked : [];
        if (out && out.presence) P.presence = out.presence;
    }
    const raw = (kind, id) => (P.prefs[kind] && P.prefs[kind][id]) || null;
    const isMuted = (p) => !!p && !!p.muteUntil && Date.parse(p.muteUntil) > Date.now();
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const inkFor = (hex) => { // el color de la letra que más se lee sobre ese fondo
        const [r, g, b] = rgb(hex).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
        const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        return 1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? '#ffffff' : '#111111';
    };
    // Lo que se ve de una conversación o un espacio: su nombre (el apodo, si lo hay), su color, su fondo, si está fijada o silenciada
    function look(kind, id, realName) {
        const p = raw(kind, id) || {};
        const color = COLORS.includes(p.color) ? p.color : '';
        return { name: p.nick || realName || '', nick: p.nick || '', color, bg: BGS.includes(p.bg) ? p.bg : '', pin: !!p.pin, muted: isMuted(p) };
    }
    function accStyle(color) {
        if (!color) return '';
        const [r, g, b] = rgb(color);
        return `--cn-acc:${color};--cn-ink:${inkFor(color)};--cn-t1:rgba(${r},${g},${b},.16);--cn-t2:rgba(${r},${g},${b},.07)`;
    }
    const bgClass = (bg) => (bg ? ` cn-bg-${bg}` : '');
    const storePref = (kind, id, p) => {
        const empty = !p || (!p.nick && !p.color && !p.bg && !p.pin && !isMuted(p));
        if (empty) delete P.prefs[kind][id]; else P.prefs[kind][id] = { nick: p.nick || '', color: p.color || '', bg: p.bg || '', pin: !!p.pin, muteUntil: isMuted(p) ? p.muteUntil : '', muted: isMuted(p) };
    };
    const presenceNow = () => { const p = P.presence; return p.state === 'dnd' && !(p.until && Date.parse(p.until) > Date.now()) ? { ...p, state: 'available', until: '', dnd: false } : p; };

    // ---- formato ----
    const fmtWhen = (iso) => {
        const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
        if (d.getUTCFullYear() >= FOREVER_YEAR) return T('cp_mute_forever');
        const clock = d.toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' });
        const now = new Date();
        const same = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
        return same ? clock : `${d.toLocaleDateString(H.locale(), { weekday: 'short', day: 'numeric', month: 'short' })} ${clock}`;
    };
    const tomorrow8 = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d; };
    const inHours = (h) => new Date(Date.now() + h * 3600000);
    const toLocalInput = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
    const stateLabel = (s) => T(`cp_st_${STATES.includes(s) ? s : 'available'}`);
    // la parte de un texto que coincide con lo buscado (sin importar mayúsculas ni acentos), marcada
    function hilite(text, q) {
        const src = Array.from(String(text || '')); const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        let f = ''; const map = [];
        src.forEach((ch, i) => { const g = fold(ch); for (let k = 0; k < g.length; k += 1) map.push(i); f += g; });
        const needle = fold(String(q || '')); const at = needle ? f.indexOf(needle) : -1;
        if (at < 0) return esc(src.join(''));
        const from = map[at]; const to = map[at + needle.length - 1] + 1;
        return `${esc(src.slice(0, from).join(''))}<mark>${esc(src.slice(from, to).join(''))}</mark>${esc(src.slice(to).join(''))}`;
    }

    // ---- guardar una preferencia de una conversación o un espacio ----
    async function savePref(kind, id, change) {
        try {
            const out = await H.api('PUT', kind === 'biz' ? `/connect/with/${id}/pref` : kind === 'person' ? `/connect/people/${id}/pref` : `/connect/space/${id}/pref`, change);
            storePref(kind, id, out && out.pref);
            return true;
        } catch (e) { X.bad(e); return false; }
    }

    // ---- la bandeja: buscar y estado ----
    function tools() {
        const p = presenceNow(); const label = p.dnd && p.until ? T('cp_dnd_until_pill', { when: fmtWhen(p.until) }) : stateLabel(p.state);
        return `<div class="cp-tools"><button type="button" class="cp-searchbtn" data-act="conn-pf-search" aria-label="${esc(T('cp_search_aria'))}">${I.search}<span>${esc(T('cp_search_ph'))}</span></button>
            <button type="button" class="cp-status st-${esc(p.state)}" data-act="conn-pf-status" aria-label="${esc(T('cp_status_aria', { state: label }))}"><i class="cp-dot" aria-hidden="true"></i><span>${esc(label)}</span></button></div>`;
    }
    // Abajo de la bandeja: los negocios que bloqueó (para poder desbloquearlos)
    function blockedSection() {
        if (!P.blocked.length) return '';
        const n = P.blocked.length;
        const head = `<button type="button" class="cp-blkhead" data-act="conn-pf-blk-toggle" aria-expanded="${P.blockedOpen ? 'true' : 'false'}"><span class="cp-blkico">${I.block}</span><span>${esc(T('cp_blocked_h'))} · ${esc(T(n === 1 ? 'cp_blocked_n1' : 'cp_blocked_n', { n }))}</span><span class="cp-chev${P.blockedOpen ? ' open' : ''}">${I.chev}</span></button>`;
        const rows = P.blockedOpen ? `<section class="mi-card cn-list" aria-label="${esc(T('cp_blocked_h'))}">${P.blocked.map((b) => `<button type="button" class="cn-row" data-act="conn-pf-blk-open" data-id="${Number(b.clientId)}">${X.logo(b)}<span class="cn-rt"><b>${esc(b.name || '')}</b><small>${esc(T('cp_blocked_tag'))}</small></span><span class="cp-chev">${I.chev}</span></button>`).join('')}</section>` : '';
        return `<div class="cp-blk">${head}${rows}</div>`;
    }
    // Insignias de una fila: fijada y silenciada
    const rowIcons = (lk) => `${lk.pin ? `<span class="cp-ico" aria-label="${esc(T('cp_pin'))}">${I.pin}</span>` : ''}${lk.muted ? `<span class="cp-ico" aria-label="${esc(T('cp_mute'))}">${I.bellOff}</span>` : ''}`;

    // ---- el encabezado del chat y los botones ----
    const headBtn = (kind) => `<button type="button" class="mi-icon-btn cn-bellbtn" data-act="conn-pf-sheet" data-k="${kind}" aria-label="${esc(T('cp_pref_h'))}" title="${esc(T('cp_pref_h'))}">${I.palette}</button>`;

    // ---- «Esta conversación» ----
    function openSheet(kind, id, realName, level) {
        P.target = { kind, id: Number(id), real: realName || '', level: level || '', from: S.modal && S.modal.from ? S.modal.from : 'chat' };
        P.nick = look(kind, Number(id), '').nick;
        S.modal = { type: 'conn-pf-sheet', from: P.target.from }; H.render();
    }
    function row(act, title, value, extra) {
        return `<button type="button" class="cp-row" data-act="${act}"${extra || ''}><span class="cp-rt"><b>${esc(title)}</b>${value ? `<small>${esc(value)}</small>` : ''}</span><span class="cp-chev">${I.chev}</span></button>`;
    }
    function muteValue(p) { return isMuted(p) ? (Date.parse(p.muteUntil) && new Date(p.muteUntil).getUTCFullYear() >= FOREVER_YEAR ? T('cp_mute_forever') : T('cp_mute_until', { when: fmtWhen(p.muteUntil) })) : T('cp_mute_off'); }
    function sheetModal() {
        const t = P.target; if (!t) return '';
        const p = raw(t.kind, t.id) || {};
        const sw = COLORS.map((c, i) => `<button type="button" class="cp-sw${p.color === c ? ' on' : ''}" style="--sw:${c}" data-act="conn-pf-color" data-v="${c}" role="radio" aria-checked="${p.color === c ? 'true' : 'false'}" aria-label="${esc(T(`cp_c_${i}`))}"></button>`).join('');
        const auto = `<button type="button" class="cp-sw cp-sw-auto${!p.color ? ' on' : ''}" data-act="conn-pf-color" data-v="" role="radio" aria-checked="${!p.color ? 'true' : 'false'}" aria-label="${esc(T('cp_color_auto'))}"><span>A</span></button>`;
        const bgs = BGS.map((bg) => `<button type="button" class="cp-bgopt${(p.bg || '') === bg ? ' on' : ''}" data-act="conn-pf-bg" data-v="${bg}" role="radio" aria-checked="${(p.bg || '') === bg ? 'true' : 'false'}"><span class="cp-bgprev cn-bg-${bg || 'plain'}" aria-hidden="true"></span><span>${esc(T(`cp_bg_${bg || 'plain'}`))}</span></button>`).join('');
        const lvl = t.level ? T(`cn_lv_${t.level}`) : '';
        const notifyAct = t.kind === 'space' ? 'conn-sp-bell' : t.kind === 'person' ? 'conn-pp-bell' : 'conn-bell';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet cp-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cp_pref_h'))}">
            <h2>${esc(T('cp_pref_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cp_pref_sub'))}</p>
            <label class="cp-lab" for="cn-pf-nick">${esc(T('cp_nick'))}</label>
            <input id="cn-pf-nick" class="cp-input" type="text" maxlength="${NICK_MAX}" autocomplete="off" data-act="conn-pf-nick" placeholder="${esc(T('cp_nick_ph'))}" value="${esc(P.nick)}">
            ${t.real ? `<small class="mi-muted">${esc(T('cp_nick_real', { name: t.real }))}</small>` : ''}
            <span class="cp-lab" id="cp-color-l">${esc(T('cp_color'))}</span><div class="cp-sws" role="radiogroup" aria-labelledby="cp-color-l">${auto}${sw}</div>
            <span class="cp-lab" id="cp-bg-l">${esc(T('cp_bg'))}</span><div class="cp-bgs" role="radiogroup" aria-labelledby="cp-bg-l">${bgs}</div>
            <div class="cp-rows">
                ${t.from === 'card' ? '' : `<button type="button" class="cp-row" data-act="${notifyAct}"><span class="cp-rt"><b>${esc(T('cp_notify'))}</b>${lvl ? `<small>${esc(lvl)}</small>` : ''}</span><span class="cp-chev">${I.chev}</span></button>`}
                ${row('conn-pf-mute', T('cp_mute'), muteValue(p))}
                <button type="button" class="cp-row" data-act="conn-pf-pin" role="switch" aria-checked="${p.pin ? 'true' : 'false'}"><span class="cp-rt"><b>${esc(T('cp_pin'))}</b></span><span class="cp-switch${p.pin ? ' on' : ''}" aria-hidden="true"><i></i></span></button>
                ${t.kind === 'biz' || t.kind === 'person' ? `<button type="button" class="cp-row cp-danger" data-act="conn-pf-block"><span class="cp-rt"><b>${esc(T('cp_block'))}</b><small>${esc(T(t.kind === 'person' ? 'cp_block_d_p' : 'cp_block_d'))}</small></span><span class="cp-chev">${I.chev}</span></button>` : ''}
            </div>
            <div class="row"><button type="button" class="mi-btn" data-act="conn-pf-done">${esc(T('cp_done'))}</button></div></div></div>`;
    }
    async function finishSheet() {
        const t = P.target; if (!t) { S.modal = null; H.render(); return; }
        const cur = look(t.kind, t.id, '').nick; const next = P.nick.replace(/\s+/g, ' ').trim();
        if (next !== cur) { const ok = await savePref(t.kind, t.id, { nick: next }); if (!ok) return; H.toast(T('cp_pref_saved')); }
        S.modal = null; H.render();
    }

    // ---- silenciar ----
    function muteModal() {
        const t = P.target; if (!t) return '';
        const p = raw(t.kind, t.id) || {};
        const opt = (v, key) => `<button type="button" class="cn-level" data-act="conn-pf-mute-do" data-v="${v}"><span class="cn-radio" aria-hidden="true"></span><span class="cn-rt"><b>${esc(T(key))}</b></span></button>`;
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cp_mute_h'))}"><h2>${esc(T('cp_mute_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cp_mute_hint'))}</p>
            <div class="cn-levels">${opt('1h', 'cp_m_1h')}${opt('8h', 'cp_m_8h')}${opt('tom', 'cp_m_tom')}${opt('forever', 'cp_m_forever')}${isMuted(p) ? opt('off', 'cp_m_off') : ''}</div>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="conn-pf-sheet-back">${esc(T('cp_back'))}</button></div></div></div>`;
    }
    async function doMute(v) {
        const t = P.target; if (!t) return;
        const change = v === 'off' ? { mute: { off: true } } : v === 'forever' ? { mute: { forever: true } } : { mute: { until: (v === '1h' ? inHours(1) : v === '8h' ? inHours(8) : tomorrow8()).toISOString() } };
        const ok = await savePref(t.kind, t.id, change); if (!ok) return;
        X.syncUnread(); backToSheet();
    }
    // De «Silenciar» o «Bloquear» se vuelve a la hoja de la conversación (si venía de ella); desde la ficha, a la ficha
    function backToSheet() { if (!P.target) { S.modal = null; H.render(); return; } if (P.target.from === 'card') { S.modal = null; H.render(); return; } S.modal = { type: 'conn-pf-sheet', from: P.target.from }; H.render(); }

    // ---- bloquear y reportar / desbloquear ----
    function blockModal() {
        const t = P.target; if (!t) return '';
        const name = look(t.kind || 'biz', t.id, t.real).name || t.real; const pp = t.kind === 'person';
        if (t.unblock) {
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cp_unblock_h', { name }))}"><h2>${esc(T('cp_unblock_h', { name }))}</h2><p class="mi-muted" style="margin:0">${esc(T(pp ? 'cp_unblock_hint_p' : 'cp_unblock_hint'))}</p>
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cp_cancel'))}</button><button type="button" class="mi-btn" data-act="conn-pf-unblock-do"${P.blk.busy ? ' disabled' : ''}>${esc(T('cp_unblock'))}</button></div></div></div>`;
        }
        const reasons = REASONS.map((r) => `<button type="button" role="radio" class="cn-level${P.blk.reason === r ? ' on' : ''}" aria-checked="${P.blk.reason === r ? 'true' : 'false'}" data-act="conn-pf-reason" data-v="${r}"><span class="cn-radio" aria-hidden="true"></span><span class="cn-rt"><b>${esc(T(`cp_r_${r}`))}</b></span></button>`).join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet cp-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cp_blk_h', { name }))}"><h2>${esc(T('cp_blk_h', { name }))}</h2><p class="mi-muted" style="margin:0">${esc(T(pp ? 'cp_blk_hint_p' : 'cp_blk_hint'))}</p>
            <span class="cp-lab" id="cp-why-l">${esc(T('cp_blk_why'))}</span><div class="cn-levels" role="radiogroup" aria-labelledby="cp-why-l">${reasons}</div>
            <textarea id="cn-pf-note" class="cp-input" rows="2" maxlength="${NOTE_MAX}" data-act="conn-pf-note" placeholder="${esc(T('cp_blk_note_ph'))}" aria-label="${esc(T('cp_blk_note_ph'))}">${esc(P.blk.note)}</textarea>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="conn-pf-sheet-back">${esc(T('cp_back'))}</button><button type="button" class="mi-btn cp-dangerbtn" data-act="conn-pf-block-do"${P.blk.reason && !P.blk.busy ? '' : ' disabled'}>${esc(T('cp_blk_do'))}</button></div></div></div>`;
    }
    async function doBlock() {
        const t = P.target; if (!t || !P.blk.reason || P.blk.busy) return;
        P.blk.busy = true;
        try {
            if (t.kind === 'person') { // lote 4: una persona (no un negocio): su lista y sus avisos viven en mi-conn-people.js
                const outp = await H.api('POST', `/connect/people/${t.id}/block`, { reason: P.blk.reason, note: P.blk.note.trim() });
                if (X.personBlocked) X.personBlocked(outp && outp.person);
                S.modal = null; P.blk = { reason: '', note: '', busy: false }; X.syncUnread(); X.toInbox(); H.toast(T('cp_blk_done', { name: (outp && outp.person && outp.person.name) || t.real })); return;
            }
            const out = await H.api('POST', `/connect/with/${t.id}/block`, { reason: P.blk.reason, note: P.blk.note.trim() });
            const b = (out && out.business) || { clientId: t.id, name: t.real };
            P.blocked = [b, ...P.blocked.filter((x) => x.clientId !== t.id)];
            const c = C(); c.threads = c.threads.filter((x) => x.clientId !== t.id); c.starters = c.starters.filter((x) => x.clientId !== t.id); c.announcements = c.announcements.filter((a) => a.clientId !== t.id);
            S.modal = null; P.blk = { reason: '', note: '', busy: false }; X.syncUnread(); X.toInbox(); H.toast(T('cp_blk_done', { name: b.name || t.real }));
        } catch (e) { P.blk.busy = false; X.bad(e); if (S.view === 'connect' && S.modal) H.render(); }
    }
    async function doUnblock() {
        const t = P.target; if (!t || P.blk.busy) return;
        P.blk.busy = true;
        try {
            if (t.kind === 'person') {
                const outp = await H.api('DELETE', `/connect/people/${t.id}/block`);
                if (X.personBlocked) X.personBlocked(outp && outp.person);
                S.modal = null; P.blk = { reason: '', note: '', busy: false }; H.toast(T('cp_unblocked', { name: (outp && outp.person && outp.person.name) || t.real }));
                if (X.personCardOpen && X.personCardOpen() === t.id) X.openPersonCard(t.id); else X.toInbox();
                return;
            }
            const out = await H.api('DELETE', `/connect/with/${t.id}/block`);
            const b = (out && out.business) || { clientId: t.id, name: t.real };
            P.blocked = P.blocked.filter((x) => x.clientId !== t.id);
            S.modal = null; P.blk = { reason: '', note: '', busy: false }; H.toast(T('cp_unblocked', { name: b.name || t.real }));
            if (P.card && P.card.id === t.id) openCard(t.id, P.card.from); else X.toInbox();
        } catch (e) { P.blk.busy = false; X.bad(e); if (S.view === 'connect' && S.modal) H.render(); }
    }

    // ---- la ficha del negocio ----
    async function openCard(id, from) {
        const cid = Number(id); if (!cid) return;
        const c = C(); const seq = ++c.seq;
        c.screen = 'card'; c.cur = 0; c.chat = null; c.ann = null; S.modal = null;
        const known = c.threads.find((x) => x.clientId === cid) || c.starters.find((x) => x.clientId === cid) || P.blocked.find((x) => x.clientId === cid) || { clientId: cid, name: '' };
        P.card = { id: cid, from: from || 'inbox', biz: known, data: null, loading: true, error: '' };
        H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/connect/card/${cid}${X.q()}`);
            if (seq !== c.seq || !P.card || P.card.id !== cid) return;
            P.card.data = out; P.card.biz = out.business || known; P.card.loading = false;
            storePref('biz', cid, out.pref);
            if (out.blocked && !P.blocked.some((x) => x.clientId === cid)) P.blocked = [out.business, ...P.blocked];
            if (!out.blocked) P.blocked = P.blocked.filter((x) => x.clientId !== cid);
        } catch (e) {
            if (seq !== c.seq || !P.card || P.card.id !== cid) return;
            P.card.loading = false;
            if (X.bad(e, true)) return;
            P.card.error = X.err(e);
        }
        if (S.view === 'connect' && c.screen === 'card') H.render();
    }
    function cardBack() { const from = P.card ? P.card.from : 'inbox'; const id = P.card ? P.card.id : 0; P.card = null; if (from === 'chat' && id) return X.openThread(id); return X.toInbox(); }
    function infoRow(icon, title, value, sub) {
        return `<div class="cp-info"><span class="cp-info-i">${icon}</span><span class="cp-rt"><b>${esc(title)}</b><small>${esc(value)}</small>${sub ? `<small>${esc(sub)}</small>` : ''}</span></div>`;
    }
    function cardView() {
        const k = P.card; const head = `<div class="cn-head"><button type="button" class="mi-icon-btn cn-backbtn" data-act="conn-pf-card-back" aria-label="${esc(T('cp_card_back'))}">${I.back}</button><h1>${esc(k && k.biz ? look('biz', k.id, k.biz.name).name : '')}</h1></div>`;
        if (!k || (k.loading && !k.data)) return `<main class="mi-main cn">${head}<section class="mi-card"><p class="mi-muted" role="status" style="margin:0">${esc(T('cn_loading'))}</p></section></main>`;
        if (!k.data) return `<main class="mi-main cn">${head}<section class="mi-card"><p class="mi-empty">${esc(k.error || T('cn_e_BIZ_GONE'))}</p><button type="button" class="mi-btn block" data-act="conn-pf-card-back">${esc(T('cp_card_back'))}</button></section></main>`;
        const d = k.data; const b = d.business || k.biz; const lk = look('biz', k.id, b.name); const p = raw('biz', k.id) || {};
        const giro = (b.giroLabel && b.giroLabel[H.lang()]) || '';
        const ap = d.appointments || { count: 0, items: [] }; const nx = ap.items[0];
        const when = nx ? new Date(nx.startsAt || `${nx.date}T${nx.time || '00:00'}`).toLocaleString(H.locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
        const vc = (d.videos && d.videos.count) || 0;
        const first = d.shared && d.shared.name ? String(d.shared.name).split(/\s+/)[0] : '';
        const shared = `${d.shared && d.shared.name ? `<div class="cp-kv"><span>${esc(T('cp_shared_name'))}</span><b>${esc(d.shared.name)}</b></div>` : ''}${d.shared && d.shared.phone ? `<div class="cp-kv"><span>${esc(T('cp_shared_phone'))}</span><b>${esc(d.shared.phone)}</b></div>` : ''}`;
        const blocked = !!d.blocked;
        const actions = blocked
            ? `<button type="button" class="mi-btn block" data-act="conn-pf-unblock">${esc(T('cp_unblock'))}</button>`
            : `<div class="cp-rows">${row('conn-pf-mute', T('cp_mute'), muteValue(p), ` data-from="card"`)}<button type="button" class="cp-row" data-act="conn-pf-pin" data-from="card" role="switch" aria-checked="${lk.pin ? 'true' : 'false'}"><span class="cp-rt"><b>${esc(T('cp_pin'))}</b></span><span class="cp-switch${lk.pin ? ' on' : ''}" aria-hidden="true"><i></i></span></button>
                ${row('conn-pf-sheet', T('cp_pref_open'), '', ` data-from="card" data-k="biz"`)}<button type="button" class="cp-row cp-danger" data-act="conn-pf-block" data-from="card"><span class="cp-rt"><b>${esc(T('cp_block'))}</b><small>${esc(T('cp_block_d'))}</small></span><span class="cp-chev">${I.chev}</span></button></div>`;
        return `<main class="mi-main cn cp-card" style="${accStyle(lk.color)}">${head}
            <section class="mi-card cp-hero"><span class="cp-biglogo">${X.logo(b)}</span><h2>${esc(lk.name || b.name || '')}</h2>${lk.nick ? `<small class="mi-muted">${esc(b.name || '')}</small>` : ''}${giro ? `<small class="mi-muted">${esc(giro)}</small>` : ''}${blocked ? `<span class="cn-kd">${esc(T('cp_blocked_tag'))}</span>` : ''}</section>
            ${blocked ? `<p class="cn-locked" role="note">${esc(T('cp_card_blocked'))}</p>` : `<button type="button" class="mi-btn block" data-act="conn-pf-card-chat" data-id="${Number(k.id)}">${esc(T('cp_card_chat'))}</button>`}
            ${blocked ? '' : `<h2 class="cn-sec">${esc(T('cn_call_h'))}</h2><section class="mi-card">${X.callRows ? X.callRows(['voice']) : ''}</section>`}
            <h2 class="cn-sec">${esc(T('cp_linked_h'))}</h2>
            <section class="mi-card cp-infos">${infoRow(I.cal, T('cp_appts'), ap.count ? T(ap.count === 1 ? 'cp_appts_1' : 'cp_appts_n', { n: ap.count }) : T('cp_appts_none'), when ? T('cp_next', { when }) : '')}${infoRow(I.play, T('cp_videos'), vc ? T(vc === 1 ? 'cp_videos_1' : 'cp_videos_n', { n: vc }) : T('cp_videos_none'), (d.videos && d.videos.items && d.videos.items[0] && d.videos.items[0].title) || '')}</section>
            <h2 class="cn-sec">${esc(T('cp_shared_h', { name: b.shortName || b.name || '' }))}</h2>
            <section class="mi-card"><p class="mi-muted" style="margin:0 0 .5rem">${esc(T('cp_shared_d', { name: b.shortName || b.name || '' }))}</p>${shared}</section>
            <h2 class="cn-sec">${esc(T('cp_actions_h'))}</h2><section class="mi-card cp-actions">${actions}</section></main>`;
    }

    // ---- tu estado y «No molestar» ----
    function openStatus() {
        const p = presenceNow();
        P.st = { state: p.state, dur: '1h', pick: toLocalInput(inHours(2)), visibleTo: p.visibleTo === 'nobody' ? 'nobody' : 'people', busy: false };
        S.modal = { type: 'conn-pf-status' }; H.render();
    }
    function statusModal() {
        const d = P.st || { state: 'available', dur: '1h', pick: '', visibleTo: 'people' };
        const states = STATES.map((s) => `<button type="button" role="radio" class="cn-level${d.state === s ? ' on' : ''}" aria-checked="${d.state === s ? 'true' : 'false'}" data-act="conn-pf-state" data-v="${s}"><span class="cn-radio" aria-hidden="true"></span><span class="cn-rt"><b>${esc(T(`cp_st_${s}`))}</b><small>${esc(T(`cp_st_${s}_d`))}</small></span></button>`).join('');
        const dur = d.state === 'dnd' ? `<span class="cp-lab" id="cp-dur-l">${esc(T('cp_dnd_for'))}</span><div class="cn-chips" role="radiogroup" aria-labelledby="cp-dur-l">${[['1h', 'cp_dur_1h'], ['tom', 'cp_dur_tom'], ['pick', 'cp_dur_pick']].map(([v, k]) => `<button type="button" role="radio" class="cn-chip${d.dur === v ? ' on' : ''}" aria-checked="${d.dur === v ? 'true' : 'false'}" data-act="conn-pf-dur" data-v="${v}">${esc(T(k))}</button>`).join('')}</div>
            ${d.dur === 'pick' ? `<label class="cp-lab" for="cn-pf-until">${esc(T('cp_pick_label'))}</label><input id="cn-pf-until" class="cp-input" type="datetime-local" data-act="conn-pf-until" min="${esc(toLocalInput(new Date()))}" value="${esc(d.pick)}">` : ''}` : '';
        const vis = ['people', 'nobody'].map((v) => `<button type="button" role="radio" class="cn-chip${d.visibleTo === v ? ' on' : ''}" aria-checked="${d.visibleTo === v ? 'true' : 'false'}" data-act="conn-pf-vis" data-v="${v}">${esc(T(`cp_vis_${v}`))}</button>`).join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet cp-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cp_status_h'))}"><h2>${esc(T('cp_status_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cp_status_hint'))}</p>
            <div class="cn-levels" role="radiogroup" aria-label="${esc(T('cp_status_h'))}">${states}</div>${dur}
            <div class="cp-note"><b>${esc(T('cp_quiet_h'))}</b><small>${esc(T('cp_quiet_d'))}</small></div>
            <span class="cp-lab" id="cp-vis-l">${esc(T('cp_vis_h'))}</span><div class="cn-chips" role="radiogroup" aria-labelledby="cp-vis-l">${vis}</div><small class="mi-muted">${esc(T('cp_vis_note'))}</small>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cp_cancel'))}</button><button type="button" class="mi-btn" data-act="conn-pf-status-do"${d.busy ? ' disabled' : ''}>${esc(T('cp_done'))}</button></div></div></div>`;
    }
    async function saveStatus() {
        const d = P.st; if (!d || d.busy) return;
        const body = { state: d.state, visibleTo: d.visibleTo };
        if (d.state === 'dnd') {
            const until = d.dur === '1h' ? inHours(1) : d.dur === 'tom' ? tomorrow8() : new Date(d.pick);
            if (Number.isNaN(until.getTime()) || until.getTime() <= Date.now()) { H.toast(T('cn_e_UNTIL')); return; }
            body.until = until.toISOString();
        }
        d.busy = true;
        try {
            const out = await H.api('PUT', '/connect/presence', body);
            P.presence = out.presence || P.presence; S.modal = null; P.st = null; H.render(); H.toast(T('cp_status_saved'));
        } catch (e) { d.busy = false; X.bad(e); if (S.view === 'connect' && S.modal) H.render(); }
    }

    // ---- el buscador ----
    function openSearch() {
        const c = C(); c.seq += 1; c.screen = 'search'; c.cur = 0; c.chat = null; c.ann = null; S.modal = null;
        H.render(); window.scrollTo(0, 0);
        const el = document.getElementById('cn-pf-q'); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch { /* algunos teclados no lo permiten */ } }
    }
    function resultsHtml() {
        const s = P.search; const q = s.q.trim();
        if (Array.from(q).length < Q_MIN) return `<p class="mi-muted cn-note">${esc(T('cp_s_hint'))}</p>`;
        if (s.loading && !s.out) return `<p class="mi-muted cn-note" role="status">${esc(T('cp_s_loading'))}</p>`;
        if (s.error) return `<section class="mi-card"><p class="mi-empty">${esc(s.error)}</p></section>`;
        const o = s.out; if (!o) return '';
        const f = s.f; const show = (k) => f === 'all' || f === k;
        const parts = [];
        const msgRow = (m) => { const lk = look('biz', m.clientId, m.business.name); return `<button type="button" class="cn-row" data-act="conn-pf-s-open" data-id="${Number(m.clientId)}">${X.logo(m.business)}<span class="cn-rt"><b>${esc(lk.name)}</b><small class="cp-snip">${m.side === 'person' ? `${esc(T('cp_s_you'))}: ` : ''}${hilite(m.snippet, q)}</small></span><span class="cn-meta"><span>${esc(m.at ? X.fmtShort(m.at) : '')}</span></span></button>`; };
        const spRow = (m) => { const lk = look('space', m.spaceId, m.name); return `<button type="button" class="cn-row" data-act="conn-pf-s-space" data-id="${Number(m.spaceId)}"><span class="cn-logo cp-sp-av" style="--c:#0F8A7A;--k:#ffffff" aria-hidden="true">${I.people}</span><span class="cn-rt"><b class="cn-sp-name"><span class="cn-sp-n">${esc(lk.name)}</span><span class="cn-kd">${esc(T('cp_s_space'))}</span></b><small class="cp-snip">${m.mine ? `${esc(T('cp_s_you'))}: ` : (m.by ? `${esc(m.by)}: ` : '')}${hilite(m.snippet, q)}</small></span><span class="cn-meta"><span>${esc(m.at ? X.fmtShort(m.at) : '')}</span></span></button>`; };
        const bizRow = (b) => `<button type="button" class="cn-row" data-act="conn-pf-s-open" data-id="${Number(b.clientId)}">${X.logo(b)}<span class="cn-rt"><b>${hilite(look('biz', b.clientId, b.name).name, q)}</b>${b.nick ? `<small>${esc(b.name || '')}</small>` : ''}</span></button>`;
        const sec = (key, html) => `<h2 class="cn-sec">${esc(T(key))}</h2><section class="mi-card cn-list">${html}</section>`;
        const pAv = (id, name) => (X.personAvatar ? X.personAvatar(id, name) : '');
        const pmRow = (m) => { const lk = look('person', m.id, m.name); return `<button type="button" class="cn-row" data-act="conn-pf-s-person" data-id="${Number(m.id)}">${pAv(m.id, lk.name)}<span class="cn-rt"><b>${esc(lk.name)}</b><small class="cp-snip">${m.mine ? `${esc(T('cp_s_you'))}: ` : ''}${hilite(m.snippet, q)}</small></span><span class="cn-meta"><span>${esc(m.at ? X.fmtShort(m.at) : '')}</span></span></button>`; };
        const peRow = (b) => `<button type="button" class="cn-row" data-act="conn-pf-s-person" data-id="${Number(b.id)}">${pAv(b.id, look('person', b.id, b.name).name)}<span class="cn-rt"><b>${hilite(look('person', b.id, b.name).name, q)}</b>${b.nick ? `<small>${esc(b.name || '')}</small>` : ''}</span></button>`;
        const msgs = [...o.messages.map(msgRow), ...o.spaces.map(spRow), ...(o.peopleMessages || []).map(pmRow)];
        if (show('msgs') && msgs.length) parts.push(sec('cp_s_in_msgs', msgs.join('')));
        if (show('biz') && o.businesses.length) parts.push(sec('cp_s_in_biz', o.businesses.map(bizRow).join('')));
        if (show('pp') && (o.people || []).length) parts.push(sec('cp_s_in_people', o.people.map(peRow).join('')));
        if (show('svc')) {
            const sv = o.services || { events: [], notes: [], locked: [] };
            const rows = [
                ...sv.events.map((e) => `<button type="button" class="cn-row" data-act="cal-open"><span class="cn-logo cp-sv-av" aria-hidden="true">${I.cal}</span><span class="cn-rt"><b>${hilite(e.title, q)}</b><small>${esc(T('cp_s_events'))} · ${esc(e.day || '')}${e.time ? ` ${esc(e.time)}` : ''}</small></span></button>`),
                ...sv.notes.map((n) => `<button type="button" class="cn-row" data-act="nt-open"><span class="cn-logo cp-sv-av" aria-hidden="true">${I.note}</span><span class="cn-rt"><b>${hilite(n.title || n.snippet || '', q)}</b><small>${esc(T('cp_s_notes'))}</small></span></button>`),
                ...(sv.locked || []).map(() => `<div class="cn-row cn-soon" aria-disabled="true"><span class="cn-logo cp-sv-av cn-gray" aria-hidden="true">${I.lock}</span><span class="cn-rt"><b>${esc(T('cp_s_locked'))}</b></span></div>`),
            ];
            if (rows.length) parts.push(sec('cp_s_in_svc', rows.join('')));
        }
        const real = (show('msgs') && msgs.length) || (show('biz') && o.businesses.length) || (show('pp') && (o.people || []).length) || (show('svc') && o.services && (o.services.events.length || o.services.notes.length));
        return real ? parts.join('') : `<p class="mi-muted cn-note">${esc(T('cp_s_none', { q }))}</p>${parts.join('')}`; // sin coincidencias, el candado de Facturas se queda a la vista
    }
    function chipsHtml() {
        const s = P.search;
        return `<div class="cn-chips" role="group" aria-label="${esc(T('cp_s_f_label'))}">${[['all', 'cp_s_all'], ['msgs', 'cp_s_msgs'], ['biz', 'cp_s_biz'], ...(X.peopleOn && X.peopleOn() ? [['pp', 'cp_s_pp']] : []), ['svc', 'cp_s_svc']].map(([f, k]) => `<button type="button" class="cn-chip${s.f === f ? ' on' : ''}" data-act="conn-pf-sf" data-v="${f}" aria-pressed="${s.f === f ? 'true' : 'false'}">${esc(T(k))}</button>`).join('')}</div>`;
    }
    const patchResults = () => { const el = document.getElementById('cn-pf-sres'); if (el) el.innerHTML = `${chipsHtml()}${resultsHtml()}`; };
    function searchView() {
        const s = P.search;
        return `<main class="mi-main cn cp-searchview"><div class="cn-head"><button type="button" class="mi-icon-btn cn-backbtn" data-act="conn-pf-s-back" aria-label="${esc(T('cp_s_back'))}">${I.back}</button>
            <input id="cn-pf-q" class="cp-input cp-q" type="search" enterkeyhint="search" maxlength="${Q_MAX}" autocomplete="off" data-act="conn-pf-q" placeholder="${esc(T('cp_search_ph'))}" aria-label="${esc(T('cp_s_h'))}" value="${esc(s.q)}"></div>
            <div id="cn-pf-sres" class="cp-sres">${chipsHtml()}${resultsHtml()}</div><p class="mi-muted cn-priv">${esc(T('cp_s_priv'))}</p></main>`;
    }
    async function runSearch() {
        const s = P.search; const q = s.q.trim();
        if (Array.from(q).length < Q_MIN) { s.out = null; s.loading = false; s.error = ''; patchResults(); return; }
        const seq = ++s.seq; s.loading = true; s.error = ''; patchResults();
        try {
            const out = await H.api('GET', `/connect/search?q=${encodeURIComponent(q)}&lang=${H.lang() === 'en' ? 'en' : 'es'}`);
            if (seq !== s.seq) return;
            s.out = { messages: out.messages || [], spaces: out.spaces || [], businesses: out.businesses || [], people: out.people || [], peopleMessages: out.peopleMessages || [], services: out.services || { events: [], notes: [], locked: [] } }; s.loading = false;
        } catch (e) {
            if (seq !== s.seq) return;
            s.loading = false; s.out = null;
            if (X.bad(e, true)) return;
            s.error = X.err(e);
        }
        if (S.view === 'connect' && C().screen === 'search') patchResults();
    }
    function onQuery(value) {
        const s = P.search; s.q = value; s.seq += 1; if (s.timer) clearTimeout(s.timer);
        s.timer = setTimeout(() => { s.timer = 0; runSearch(); }, DEBOUNCE_MS);
        if (Array.from(value.trim()).length < Q_MIN) { s.out = null; s.loading = false; s.error = ''; patchResults(); }
    }

    // ---- piezas que mi-conn.js pinta ----
    const view = () => (C().screen === 'card' ? cardView() : C().screen === 'search' ? searchView() : null);
    function modal(m) {
        if (m.type === 'conn-pf-sheet') return sheetModal();
        if (m.type === 'conn-pf-mute') return muteModal();
        if (m.type === 'conn-pf-block') return blockModal();
        if (m.type === 'conn-pf-status') return statusModal();
        return '';
    }
    function focus() { const b = document.querySelector('.mi-modal .cp-sw.on, .mi-modal .cn-level.on, .mi-modal .cn-level, .mi-modal [data-act="modal-close"], .mi-modal .mi-btn'); if (b) b.focus(); }
    // Desde la ficha el objetivo es el negocio de la ficha; desde el chat, el chat abierto
    const cardTarget = () => (C().screen === 'pcard' && X.personCardTarget ? X.personCardTarget() : P.card ? { kind: 'biz', id: P.card.id, real: (P.card.biz && P.card.biz.name) || '', level: (P.card.data && P.card.data.notify && P.card.data.notify.level) || '', from: 'card' } : null); // lote 4: la ficha de una persona la arma mi-conn-people.js
    // La conversación o el espacio que se está personalizando, desde el chat que está abierto
    function targetOfOpenChat(kind) {
        const c = C();
        if (kind === 'space') { const sp = X.openSpaceInfo(); return sp ? { kind: 'space', id: sp.id, real: sp.name, level: sp.level } : null; }
        if (kind === 'person') { const pe = X.openPersonInfo ? X.openPersonInfo() : null; return pe ? { kind: 'person', id: pe.id, real: pe.name, level: pe.level } : null; }
        return c.cur && c.chat ? { kind: 'biz', id: c.cur, real: (c.chat.biz && c.chat.biz.name) || '', level: (c.chat.notify && c.chat.notify.level) || '' } : null;
    }
    async function click(act, el) {
        switch (act) {
            case 'conn-pf-search': openSearch(); return true;
            case 'conn-pf-s-back': if (P.search.timer) { clearTimeout(P.search.timer); P.search.timer = 0; } P.search.seq += 1; X.toInbox(); return true;
            case 'conn-pf-sf': P.search.f = ['all', 'msgs', 'biz', 'pp', 'svc'].includes(el.dataset.v) ? el.dataset.v : 'all'; patchResults(); return true;
            case 'conn-pf-s-open': S.modal = null; await X.openThread(el.dataset.id); return true;
            case 'conn-pf-s-space': S.modal = null; await X.openSpace(el.dataset.id); return true;
            case 'conn-pf-s-person': S.modal = null; if (X.openPerson) await X.openPerson(el.dataset.id); return true;
            case 'conn-pf-status': openStatus(); return true;
            case 'conn-pf-state': if (P.st && STATES.includes(el.dataset.v)) { P.st.state = el.dataset.v; H.render(); } return true;
            case 'conn-pf-dur': if (P.st) { P.st.dur = el.dataset.v; H.render(); } return true;
            case 'conn-pf-vis': if (P.st) { P.st.visibleTo = el.dataset.v === 'nobody' ? 'nobody' : 'people'; H.render(); } return true;
            case 'conn-pf-status-do': await saveStatus(); return true;
            case 'conn-pf-card': { const from = el.dataset.from || (C().screen === 'chat' ? 'chat' : 'inbox'); await openCard(el.dataset.id || C().cur, from); return true; }
            case 'conn-pf-blk-open': await openCard(el.dataset.id, 'inbox'); return true;
            case 'conn-pf-blk-toggle': P.blockedOpen = !P.blockedOpen; H.render(); return true;
            case 'conn-pf-card-back': await cardBack(); return true;
            case 'conn-pf-card-chat': S.modal = null; P.card = null; await X.openThread(el.dataset.id); return true;
            case 'conn-pf-sheet': {
                const fromCard = (el.dataset.from === 'card' || C().screen === 'card' || C().screen === 'pcard') && cardTarget();
                const t = fromCard ? cardTarget() : targetOfOpenChat(el.dataset.k === 'space' || C().screen === 'space' ? 'space' : el.dataset.k === 'person' || C().screen === 'person' ? 'person' : 'biz');
                if (!t) return true;
                P.target = { ...t, from: fromCard ? 'card' : 'chat' }; P.nick = look(t.kind, t.id, '').nick; S.modal = { type: 'conn-pf-sheet', from: P.target.from }; H.render(); return true;
            }
            case 'conn-pf-sheet-back': backToSheet(); return true;
            case 'conn-pf-done': await finishSheet(); return true;
            case 'conn-pf-color': { const t = P.target; if (t && await savePref(t.kind, t.id, { color: COLORS.includes(el.dataset.v) ? el.dataset.v : '' })) H.render(); return true; }
            case 'conn-pf-bg': { const t = P.target; if (t && await savePref(t.kind, t.id, { bg: BGS.includes(el.dataset.v) ? el.dataset.v : '' })) H.render(); return true; }
            case 'conn-pf-pin': {
                if (el.dataset.from === 'card' && cardTarget()) P.target = cardTarget();
                const t = P.target; if (!t) return true;
                if (await savePref(t.kind, t.id, { pin: !(raw(t.kind, t.id) || {}).pin })) { X.syncUnread(); H.render(); }
                return true;
            }
            case 'conn-pf-mute': {
                if (el.dataset.from === 'card' && cardTarget()) P.target = cardTarget();
                if (!P.target) return true;
                S.modal = { type: 'conn-pf-mute' }; H.render(); return true;
            }
            case 'conn-pf-mute-do': await doMute(el.dataset.v); return true;
            case 'conn-pf-block': {
                if (el.dataset.from === 'card' && cardTarget()) P.target = cardTarget();
                if (!P.target || (P.target.kind !== 'biz' && P.target.kind !== 'person')) return true;
                P.target = { ...P.target, unblock: false }; P.blk = { reason: '', note: '', busy: false }; S.modal = { type: 'conn-pf-block' }; H.render(); return true;
            }
            case 'conn-pf-reason': if (REASONS.includes(el.dataset.v)) { P.blk.reason = el.dataset.v; H.render(); } return true;
            case 'conn-pf-block-do': await doBlock(); return true;
            case 'conn-pf-unblock': if (P.card) { P.target = { ...cardTarget(), unblock: true }; P.blk = { reason: '', note: '', busy: false }; S.modal = { type: 'conn-pf-block' }; H.render(); } return true;
            case 'conn-pf-unblock-do': await doUnblock(); return true;
            default: return false;
        }
    }
    // Al escribir se guarda sin repintar (así no se pierde el cursor)
    function input(event) {
        const t = event.target; if (!t) return false;
        if (t.id === 'cn-pf-q') { onQuery(t.value); return true; }
        if (t.id === 'cn-pf-nick') { P.nick = t.value; return true; }
        if (t.id === 'cn-pf-note') { P.blk.note = t.value; return true; }
        if (t.id === 'cn-pf-until') { if (P.st) P.st.pick = t.value; return true; }
        return false;
    }
    document.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter' || !ev.target) return;
        if (ev.target.id === 'cn-pf-nick') { ev.preventDefault(); finishSheet(); }
        else if (ev.target.id === 'cn-pf-q') { ev.preventDefault(); if (P.search.timer) { clearTimeout(P.search.timer); P.search.timer = 0; } runSearch(); }
    });
    function reset() { if (P.search.timer) clearTimeout(P.search.timer); P = fresh(); }
    // Lote 4: la ficha de una persona pide aquí la ventana de bloquear y reportar / desbloquear (la misma de los negocios, con sus textos)
    function askBlock(t) { P.target = { ...t, unblock: false }; P.blk = { reason: '', note: '', busy: false }; S.modal = { type: 'conn-pf-block' }; H.render(); }
    function askUnblock(t) { P.target = { ...t, unblock: true }; P.blk = { reason: '', note: '', busy: false }; S.modal = { type: 'conn-pf-block' }; H.render(); }
    return { askBlock, askUnblock, raw, muteValue, setInbox, look, accStyle, bgClass, tools, blockedSection, rowIcons, headBtn, view, modal, focus, click, input, reset, openCard, presence: presenceNow };
};
})();
