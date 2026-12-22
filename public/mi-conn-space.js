// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZAS 4 y 5 (lote 2, Daniel, 2026-12-21): el CHAT DE UN ESPACIO y las TARJETAS dentro del chat. Dentro de /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define
// window.MiConnSpace, y mi-conn.js lo arma con lo que comparte (su estado, sus textos y sus ayudas de formato). Las rutas están en endConnectSpaceRoutes.js (/api/public/mi/connect/space/*).
//   · Cada espacio de Plan Equipo (Espacios) es también una conversación de grupo. Sale en la bandeja de Conecta con la marca «Espacio» y en el filtro «Espacios». Crear el espacio, invitar y los gastos siguen donde siempre.
//   · Si Espacios no está en la cuenta de la persona, el filtro y el «＋» lo enseñan CON CANDADO y dicen por qué (nada se esconde). Quien sale de un espacio deja de verlo (el servidor lo decide).
//   · Dentro del chat: pestañas que ABREN tus servicios ya contratados (Calendario, Notas, Gastos del espacio); lo que no tienes sale con candado y su razón. «Archivos» no existe todavía y por eso no sale.
//   · Palomitas: ✓ enviado · ✓✓ entregado · ✓✓ de color = lo leyeron todas las personas que dejan ver cuándo leen. «Mostrar cuándo leí» se apaga en la campana del chat (y entonces tampoco ves el «visto» de los demás).
//   · Avisos del teléfono por espacio: con el nombre (de fábrica), completo, solo un aviso o silenciado. Nunca montos.
//   · «＋» del chat: tarjetas de un EVENTO de tu Calendario o de una NOTA que ya compartiste con todo el espacio. Foto, archivo, ubicación y voz salen como «Próximamente». NO existen tarjetas de dinero.
//   · Una persona DEMO ve un espacio de mentiras: lo lee, pero no puede escribir ni cambiar avisos.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        cn_f_sp: 'Espacios', cn_sp_badge: 'Espacio', cn_sp_members: '{n} personas', cn_sp_members1: '1 persona', cn_sp_nomsg: 'Todavía sin mensajes', cn_sp_last_event: 'Evento: {title}', cn_sp_last_note: 'Nota: {title}',
        cn_sp_empty: 'Todavía no tienes espacios. Crea uno en Plan Equipo (Espacios) y aquí podrás chatear con sus personas.', cn_sp_empty_go: 'Ir a Plan Equipo',
        cn_sp_locked_h: 'Espacios con chat', cn_sp_locked: 'Para chatear en un espacio necesitas Plan Equipo (Espacios compartidos). Pruébalo o contrátalo en Servicios.', cn_sp_locked_go: 'Ir a Servicios',
        cn_sp_ph: 'Escribe al espacio', cn_sp_chat_empty: 'Todavía no hay mensajes en este espacio. Escribe el primero.', cn_sp_back: 'Volver a tus conversaciones', cn_sp_who_left: 'Persona que salió',
        cn_sp_priv: 'Los mensajes de este espacio se guardan cifrados en el servidor. Solo los ven las personas que están dentro: quien sale deja de verlos y quien entra no ve lo anterior. Aquí no se mueve dinero.',
        cn_sp_tabs: 'Servicios de este espacio', cn_sp_tab_chat: 'Chat', cn_sp_tab_cal: 'Calendario', cn_sp_tab_notes: 'Notas', cn_sp_tab_spend: 'Gastos',
        cn_sp_lock_calendar: 'Calendario no está en tu cuenta. Pruébalo o contrátalo en Servicios.', cn_sp_lock_notes: 'Notas no está en tu cuenta. Pruébalo o contrátalo en Servicios.', cn_sp_lock_spaces: 'Los gastos del espacio necesitan Plan Equipo en tu cuenta.',
        cn_sp_gone: 'Ya no estás en este espacio.', cn_sp_bell: 'Avisos de este espacio', cn_sp_bell_h: 'Avisos de este espacio',
        cn_sp_bell_hint: 'Elige cuánto dice la pantalla de bloqueo cuando alguien escribe en {name}. Los montos nunca salen.',
        cn_sp_lv_name: 'Con el nombre', cn_sp_lv_name_d: '“Hay mensajes nuevos en {name}.” (como empieza)', cn_sp_lv_full: 'Completo', cn_sp_lv_full_d: 'Además, quién escribió y las primeras palabras.',
        cn_sp_lv_one: 'Solo un aviso', cn_sp_lv_one_d: '“Tienes un aviso nuevo.”, sin decir de dónde.', cn_sp_lv_mute: 'Silenciar', cn_sp_lv_mute_d: 'Ningún aviso de este espacio. Los mensajes te esperan aquí adentro.',
        cn_sp_receipts: 'Mostrar cuándo leí', cn_sp_receipts_d: 'Si lo apagas, los demás no ven cuándo leíste y tú tampoco ves el «visto» de los demás. Quedan ✓ enviado y ✓✓ entregado.',
        cn_sp_on: 'Encendido', cn_sp_off: 'Apagado', cn_sp_saved: 'Listo, guardado.',
        cn_tick_sent: 'Enviado', cn_tick_delivered: 'Entregado', cn_tick_seen: 'Visto',
        cn_sp_plus: 'Compartir en este espacio', cn_sp_plus_hint: 'Tú eliges qué. Nunca salen tus montos ni tus finanzas.', cn_sp_plus_aria: 'Compartir algo en el espacio',
        cn_sp_pick_event: 'Evento', cn_sp_pick_event_d: 'De tu Calendario', cn_sp_pick_note: 'Nota o lista', cn_sp_pick_note_d: 'Ya compartida con todos',
        cn_sp_pick_photo: 'Foto o video', cn_sp_pick_file: 'Archivo', cn_sp_pick_place: 'Ubicación', cn_sp_pick_voice: 'Voz', cn_soon: 'Próximamente',
        cn_add_btn: 'Agregar a mi Calendario', cn_add_done: 'Ya está en tu Calendario', cn_add_view: 'Ver', cn_add_remove: 'Quitar', cn_add_ok: 'Listo, ya está en tu Calendario.', cn_add_was: 'Ya lo tenías en tu Calendario.', cn_add_removed: 'Lo quitaste de tu Calendario.',
        m_conn_sp_add: 'Copia este evento a TU Calendario (solo el título y la fecha). Si lo vuelves a tocar no se duplica. Lo que cambies en tu copia no cambia el evento de la otra persona.', m_conn_sp_add_e: 'Tu mamá te mandó la cita del dentista y la quieres en tu agenda.',
        m_conn_sp_unadd: 'Quita de tu Calendario la copia que agregaste desde este chat. El mensaje del chat se queda como estaba.', m_conn_sp_unadd_e: 'Ya no vas a ir y no quieres que te lo recuerde tu agenda.',
        cn_call_h: 'Llamadas', cn_call_voice: 'Llamada de voz', cn_call_video: 'Videollamada', cn_call_group: 'Videollamada en grupo', cn_call_d: 'Hablar en vivo', cn_call_toast: 'Las llamadas todavía no están abiertas. Por ahora escribe un mensaje.',
        cn_rep_group: '¿Vas a ir a este evento?', cn_rep_yes: 'Voy', cn_rep_no: 'No puedo', cn_rep_c_yes_1: '1 va', cn_rep_c_yes_n: '{n} van', cn_rep_c_no_1: '1 no puede', cn_rep_c_no_n: '{n} no pueden',
        cn_e_OWN_CARD: 'Tú mandaste este evento: no necesitas contestarlo.', cn_e_BAD_REPLY: 'No se pudo guardar tu respuesta. Intenta de nuevo.',
        m_conn_reply: 'Contesta si vas o no a este evento: toca «Voy» o «No puedo». Tócalo otra vez para quitar tu respuesta.', m_conn_reply_e: 'Se ve cuántas personas van, nunca quiénes. Tu respuesta no agrega el evento a tu Calendario: para eso está «Agregar a mi Calendario».',
        m_conn_call: 'Aquí irá la llamada de voz o de video. Todavía no está abierta: se enciende cuando SGN abra el servicio de llamadas, y mientras tanto se ve con candado y dice «Próximamente». Tocarla no hace nada.', m_conn_call_e: 'Quieres hablar con tu mamá en vivo: por ahora le escribes un mensaje.',
        cn_sp_ev_h: 'Elige un evento de tu Calendario', cn_sp_ev_empty: 'No tienes eventos en los próximos 90 días.', cn_sp_note_h: 'Elige una nota',
        cn_sp_note_empty: 'Aquí salen las notas que ya compartiste con todas las personas de este espacio. Compártela primero desde Notas.', cn_sp_note_go: 'Ir a Notas', cn_sp_pick_back: 'Atrás', cn_sp_load: 'Cargando…',
        cn_card_event: 'Evento', cn_card_note: 'Nota', cn_card_list: 'Lista', cn_card_allday: 'Todo el día', cn_card_open_cal: 'Abrir en Calendario', cn_card_open_notes: 'Abrir en Notas',
        cn_card_lock_cal: 'Calendario · por contratar', cn_card_lock_notes: 'Notas · por contratar',
        cn_sheet_h: 'Nuevo', cn_sheet_later: 'Más adelante', cn_sheet_biz: 'Escribirle a un negocio', cn_sheet_space: 'Mensaje en un espacio', cn_sheet_people: 'Con una persona', cn_sheet_people_d: 'Invitar a alguien para chatear', cn_sheet_call: 'Llamada', cn_sheet_call_d: 'Voz o video',
        cn_sheet_space_hint: 'Elige uno de tus espacios.', cn_sheet_space_empty: 'Todavía no estás en ningún espacio.', cn_sheet_space_lock: 'Espacios con chat · necesita Plan Equipo',
        cn_n_space: 'Hay mensajes nuevos en {name}.',
        cn_e_NOT_SHARED: 'Primero comparte esa nota con todas las personas del espacio, desde Notas.', cn_e_NO_SERVICE: 'Ese servicio no está en tu cuenta.', cn_e_BAD_CARD: 'Esa tarjeta no existe.',
        cn_e_SPACES_OFF: 'Espacios no está disponible en tu cuenta.', cn_e_RECEIPTS: 'Ese ajuste no existe.', cn_e_SPACE_GONE: 'Ya no estás en este espacio.',
        // Modo ayuda
        m_conn_sp_open: 'Abre el chat de ese espacio, con todas las personas que están dentro.', m_conn_sp_open_e: 'Quieres preguntar quién lleva el postre a la cena de la familia.',
        m_conn_sp_bell: 'Elige cuánto dice la pantalla de bloqueo cuando alguien escribe en este espacio, o silénciala. Aquí también apagas «Mostrar cuándo leí».', m_conn_sp_bell_e: 'Un espacio escribe mucho y prefieres silenciarlo por hoy.',
        m_conn_sp_level: 'Guarda cuánto dice el aviso de este espacio: con el nombre, completo, solo un aviso o ninguno.', m_conn_sp_level_e: 'Eliges «Silenciar» para que no te avise cada mensaje de la familia.',
        m_conn_sp_receipts: 'Apaga o enciende «Mostrar cuándo leí». Apagado, los demás no ven cuándo leíste y tú tampoco ves el «visto» de ellos.', m_conn_sp_receipts_e: 'No quieres que sepan a qué hora leíste.',
        m_conn_sp_plus: 'Abre las cosas que puedes compartir en el chat: un evento de tu Calendario o una nota que ya compartiste con el espacio. Nunca montos.', m_conn_sp_plus_e: 'Quieres que todos vean la fecha y la hora de la cena.',
        m_conn_sp_pick: 'Elige qué compartir. Lo que no tienes sale con candado y dice por qué; foto, archivo, ubicación y voz llegan después.', m_conn_sp_pick_e: 'Tocas «Evento» para mandar la cena de Navidad.',
        m_conn_sp_card: 'Manda esa tarjeta al chat. Las demás personas ven solo el título y la fecha; no ven el resto del evento ni de la nota.', m_conn_sp_card_e: 'Mandas la cena de Navidad con su día y su hora.',
        m_conn_sp_locked: 'Ese servicio no está en tu cuenta. Aquí se ve con candado para que sepas que existe; pruébalo o contrátalo en Servicios.', m_conn_sp_locked_e: 'Tocas «Notas» y te dice que todavía no la tienes.',
        m_conn_sp_back: 'Quita lo que estás eligiendo y vuelve a las opciones del «＋».', m_conn_sp_back_e: 'Te equivocaste de opción y quieres elegir otra.',
    },
    en: {
        cn_f_sp: 'Spaces', cn_sp_badge: 'Space', cn_sp_members: '{n} people', cn_sp_members1: '1 person', cn_sp_nomsg: 'No messages yet', cn_sp_last_event: 'Event: {title}', cn_sp_last_note: 'Note: {title}',
        cn_sp_empty: 'You have no spaces yet. Create one in Team Plan (Spaces) and you will be able to chat with its people here.', cn_sp_empty_go: 'Go to Team Plan',
        cn_sp_locked_h: 'Spaces with chat', cn_sp_locked: 'To chat in a space you need Team Plan (Shared spaces). Try it or get it in Services.', cn_sp_locked_go: 'Go to Services',
        cn_sp_ph: 'Message the space', cn_sp_chat_empty: 'There are no messages in this space yet. Write the first one.', cn_sp_back: 'Back to your conversations', cn_sp_who_left: 'Person who left',
        cn_sp_priv: 'This space’s messages are stored encrypted on the server. Only the people inside can see them: whoever leaves stops seeing them and whoever joins does not see what came before. No money moves here.',
        cn_sp_tabs: 'Services of this space', cn_sp_tab_chat: 'Chat', cn_sp_tab_cal: 'Calendar', cn_sp_tab_notes: 'Notes', cn_sp_tab_spend: 'Expenses',
        cn_sp_lock_calendar: 'Calendar is not in your account. Try it or get it in Services.', cn_sp_lock_notes: 'Notes is not in your account. Try it or get it in Services.', cn_sp_lock_spaces: 'The space expenses need Team Plan in your account.',
        cn_sp_gone: 'You are no longer in this space.', cn_sp_bell: 'Alerts for this space', cn_sp_bell_h: 'Alerts for this space',
        cn_sp_bell_hint: 'Choose how much the lock screen says when someone writes in {name}. Amounts never show.',
        cn_sp_lv_name: 'With the name', cn_sp_lv_name_d: '“New messages in {name}.” (the way it starts)', cn_sp_lv_full: 'Full', cn_sp_lv_full_d: 'Plus who wrote and the first words.',
        cn_sp_lv_one: 'Just an alert', cn_sp_lv_one_d: '“You have a new alert.”, without saying from where.', cn_sp_lv_mute: 'Mute', cn_sp_lv_mute_d: 'No alerts from this space. The messages wait for you inside.',
        cn_sp_receipts: 'Show when I read', cn_sp_receipts_d: 'If you turn it off, others do not see when you read and you do not see their “seen” either. You keep ✓ sent and ✓✓ delivered.',
        cn_sp_on: 'On', cn_sp_off: 'Off', cn_sp_saved: 'Done, saved.',
        cn_tick_sent: 'Sent', cn_tick_delivered: 'Delivered', cn_tick_seen: 'Seen',
        cn_sp_plus: 'Share in this space', cn_sp_plus_hint: 'You choose what. Your amounts and finances never leave.', cn_sp_plus_aria: 'Share something in the space',
        cn_sp_pick_event: 'Event', cn_sp_pick_event_d: 'From your Calendar', cn_sp_pick_note: 'Note or list', cn_sp_pick_note_d: 'Already shared with everyone',
        cn_sp_pick_photo: 'Photo or video', cn_sp_pick_file: 'File', cn_sp_pick_place: 'Location', cn_sp_pick_voice: 'Voice', cn_soon: 'Coming soon',
        cn_add_btn: 'Add to my Calendar', cn_add_done: 'It is in your Calendar', cn_add_view: 'View', cn_add_remove: 'Remove', cn_add_ok: 'Done, it is in your Calendar.', cn_add_was: 'You already had it in your Calendar.', cn_add_removed: 'You removed it from your Calendar.',
        m_conn_sp_add: 'Copies this event to YOUR Calendar (only the title and the date). Tapping it again does not duplicate it. What you change in your copy does not change the other person’s event.', m_conn_sp_add_e: 'Your mom sent you the dentist appointment and you want it in your agenda.',
        m_conn_sp_unadd: 'Removes from your Calendar the copy you added from this chat. The chat message stays as it was.', m_conn_sp_unadd_e: 'You are not going anymore and you do not want your agenda to remind you.',
        cn_call_h: 'Calls', cn_call_voice: 'Voice call', cn_call_video: 'Video call', cn_call_group: 'Group video call', cn_call_d: 'Talk live', cn_call_toast: 'Calls are not open yet. For now, send a message.',
        cn_rep_group: 'Are you going to this event?', cn_rep_yes: 'Going', cn_rep_no: 'Can’t go', cn_rep_c_yes_1: '1 going', cn_rep_c_yes_n: '{n} going', cn_rep_c_no_1: '1 can’t go', cn_rep_c_no_n: '{n} can’t go',
        cn_e_OWN_CARD: 'You sent this event: you do not need to answer it.', cn_e_BAD_REPLY: 'Your answer could not be saved. Try again.',
        m_conn_reply: 'Answer whether you are going to this event: tap “Going” or “Can’t go”. Tap it again to remove your answer.', m_conn_reply_e: 'You see how many people are going, never who. Your answer does not add the event to your Calendar: that is what “Add to my Calendar” is for.',
        m_conn_call: 'This is where the voice or video call will go. It is not open yet: it turns on when SGN opens the calling service, and until then it shows with a lock and says “Coming soon”. Tapping it does nothing.', m_conn_call_e: 'You want to talk to your mom live: for now you send her a message.',
        cn_sp_ev_h: 'Pick an event from your Calendar', cn_sp_ev_empty: 'You have no events in the next 90 days.', cn_sp_note_h: 'Pick a note',
        cn_sp_note_empty: 'Notes you already shared with everyone in this space show up here. Share it first from Notes.', cn_sp_note_go: 'Go to Notes', cn_sp_pick_back: 'Back', cn_sp_load: 'Loading…',
        cn_card_event: 'Event', cn_card_note: 'Note', cn_card_list: 'List', cn_card_allday: 'All day', cn_card_open_cal: 'Open in Calendar', cn_card_open_notes: 'Open in Notes',
        cn_card_lock_cal: 'Calendar · not yet in your account', cn_card_lock_notes: 'Notes · not yet in your account',
        cn_sheet_h: 'New', cn_sheet_later: 'Coming later', cn_sheet_biz: 'Write to a business', cn_sheet_space: 'Message in a space', cn_sheet_people: 'With a person', cn_sheet_people_d: 'Invite someone to chat', cn_sheet_call: 'Call', cn_sheet_call_d: 'Voice or video',
        cn_sheet_space_hint: 'Pick one of your spaces.', cn_sheet_space_empty: 'You are not in any space yet.', cn_sheet_space_lock: 'Spaces with chat · needs Team Plan',
        cn_n_space: 'New messages in {name}.',
        cn_e_NOT_SHARED: 'First share that note with everyone in the space, from Notes.', cn_e_NO_SERVICE: 'That service is not in your account.', cn_e_BAD_CARD: 'That card does not exist.',
        cn_e_SPACES_OFF: 'Spaces is not available in your account.', cn_e_RECEIPTS: 'That setting does not exist.', cn_e_SPACE_GONE: 'You are no longer in this space.',
        m_conn_sp_open: 'Opens that space’s chat, with everyone who is inside.', m_conn_sp_open_e: 'You want to ask who brings dessert to the family dinner.',
        m_conn_sp_bell: 'Choose how much the lock screen says when someone writes in this space, or mute it. “Show when I read” is also turned off here.', m_conn_sp_bell_e: 'A space writes a lot and you prefer to mute it for today.',
        m_conn_sp_level: 'Saves how much this space’s alert says: with the name, full, just an alert, or none.', m_conn_sp_level_e: 'You pick “Mute” so every family message does not alert you.',
        m_conn_sp_receipts: 'Turns “Show when I read” off or on. Off, others do not see when you read and you do not see their “seen” either.', m_conn_sp_receipts_e: 'You do not want them to know what time you read.',
        m_conn_sp_plus: 'Opens the things you can share in the chat: an event from your Calendar or a note you already shared with the space. Never amounts.', m_conn_sp_plus_e: 'You want everyone to see the date and time of the dinner.',
        m_conn_sp_pick: 'Pick what to share. What you do not have shows with a lock and says why; photo, file, location and voice come later.', m_conn_sp_pick_e: 'You tap “Event” to send the Christmas dinner.',
        m_conn_sp_card: 'Sends that card to the chat. The others see only the title and the date, not the rest of the event or the note.', m_conn_sp_card_e: 'You send the Christmas dinner with its day and time.',
        m_conn_sp_locked: 'That service is not in your account. It shows with a lock so you know it exists; try it or get it in Services.', m_conn_sp_locked_e: 'You tap “Notes” and it tells you that you do not have it yet.',
        m_conn_sp_back: 'Drops what you are picking and goes back to the “＋” options.', m_conn_sp_back_e: 'You picked the wrong option and want another one.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON_PEOPLE = svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-5.5 6-5.5s6 2.1 6 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.4.2 4 1.9 4 4.5"/>');
const ICON_CAL = svg('<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10.5h16"/>');
const ICON_NOTE = svg('<path d="M6 3.5h9l4 4V20.5H6z"/><path d="M9 11h7M9 14.5h7M9 18h4"/>');
const ICON_COIN = svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 10c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.6-1 1.5-2.5 1.9-2.5.9-2.5 1.9 1 1.6 2.5 1.6 2.5-.6 2.5-1.6"/>');
const ICON_CHAT = svg('<path d="M4 5h16v11H9l-5 4z"/>');
const ICON_LOCK = svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
const ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
const ICON_BACK = svg('<path d="m15 6-6 6 6 6"/>');
const ICON_BELL = svg('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>');
const ICON_BELL_OFF = svg('<path d="M6 9a6 6 0 0 1 9.5-4.9M18 9c0 6 2 7.5 2 7.5H8"/><path d="M10 20a2 2 0 0 0 4 0"/><path d="M4 4l16 16"/>');
const ICON_IMAGE = svg('<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17 5-4.5 3.5 3L16 13l3 4"/>');
const ICON_FILE = svg('<path d="M14 3.5H7a1.5 1.5 0 0 0-1.5 1.5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5"/>');
const ICON_PIN = svg('<path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10z"/><circle cx="12" cy="11" r="2.2"/>');
const ICON_MIC = svg('<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>');
const ICON_CHECK = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
const ICON_X = svg('<path d="M6 6l12 12M18 6 6 18"/>');
const ICON_PHONE = svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>');
const ICON_VIDEO = svg('<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 10 5-3v10l-5-3z"/>');
const TICK1 = svg('<path d="m5 13 4.5 4.5L19 7.5"/>');
const TICK2 = svg('<path d="m2.5 13 4.5 4.5L15 9.5"/><path d="m10 16.5 1.5 1.5L21 7.5"/>');
const SP_LEVELS = ['name', 'full', 'one', 'mute'];
const SP_PERMANENT = ['EMPTY', 'TOO_LONG', 'CARD', 'DAY_LIMIT', 'BAD_CARD', 'NOT_SHARED', 'NO_SERVICE']; // el servidor lo rechazó: reintentar igual no sirve
const SP_PREFIX = 'cn_sp_lv_';

window.MiConnSpace = function MiConnSpace(H, X) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const C = () => X.C(); // el estado de mi-conn.js (se reemplaza en reset(), por eso se pide cada vez)
    const fresh = () => ({ spaces: [], on: false, receipts: true, cur: 0, chat: null, drafts: {}, outbox: {}, share: null, busy: false, added: {}, replyBusy: false });
    let P = fresh();
    const TEXT_MAX = X.TEXT_MAX;
    const hasSvc = (key) => !!(S.me && S.me[key] && S.me[key].visible);
    const svcOn = (svc) => (svc === 'calendar' ? hasSvc('calendar') : svc === 'notes' ? hasSvc('notes') : hasSvc('spaces'));

    // ---- lo que llega con la bandeja ----
    function setInbox(out) {
        P.spaces = Array.isArray(out && out.spaces) ? out.spaces : []; P.on = !!(out && out.spacesOn); P.receipts = !(out && out.receipts === false);
    }
    const lookOf = (id, name) => (X.look ? X.look('space', id, name) : { name: name || '', color: '', bg: '', pin: false, muted: false, nick: '' }); // lote 3: apodo, color, fondo, fijar y silenciar de ESTA persona
    const spaceUnread = () => P.spaces.reduce((s, x) => s + (x.level === 'mute' || lookOf(x.spaceId, '').muted ? 0 : Number(x.unread) || 0), 0);
    const count = () => P.spaces.length;

    // ---- las filas de la bandeja ----
    const avatar = () => `<span class="cn-logo cn-sp-av" style="--c:#0F8A7A;--k:#ffffff" aria-hidden="true">${ICON_PEOPLE}</span>`;
    function lastLine(s) {
        const l = s.last; if (!l) return T('cn_sp_nomsg');
        const body = l.card ? T(l.card === 'note' ? 'cn_sp_last_note' : 'cn_sp_last_event', { title: l.cardTitle || '' }) : (l.text || '');
        return `${l.mine ? T('cn_you') : (l.by ? `${l.by}: ` : '')}${body}`;
    }
    function row(s) {
        const lk = lookOf(s.spaceId, s.name); const unread = Number(s.unread) || 0; const muted = s.level === 'mute' || lk.muted;
        const aria = unread ? `, ${T(unread === 1 ? 'cn_unread1' : 'cn_unread', { n: unread })}` : '';
        const pf = X.pf ? X.pf() : null; const acc = pf ? pf.accStyle(lk.color) : '';
        return `<button type="button" class="cn-row${unread ? ' unread' : ''}${lk.color ? ' cn-colored' : ''}"${acc ? ` style="${acc}"` : ''} data-act="conn-sp-open" data-id="${Number(s.spaceId)}" aria-label="${esc(`${lk.name}, ${T('cn_sp_badge')}${aria}`)}">${avatar()}
            <span class="cn-rt"><b class="cn-sp-name"><span class="cn-sp-n">${esc(lk.name)}</span><span class="cn-kd">${esc(T('cn_sp_badge'))}</span></b><small>${esc(lastLine(s))}</small></span>
            <span class="cn-meta"><span>${esc(s.at ? X.fmtShort(s.at) : '')}</span><span class="cp-icos">${lk.pin && pf ? pf.rowIcons({ pin: true, muted: false }) : ''}${muted ? `<span class="cn-muted-ico" aria-label="${esc(T('cn_sp_lv_mute'))}">${ICON_BELL_OFF}</span>` : ''}${unread ? `<span class="mi-badge cn-badge${muted ? ' cn-badge-mute' : ''}">${unread > 99 ? '99+' : unread}</span>` : ''}</span></span></button>`;
    }
    // Las filas que se mezclan en «Todo» (solo los espacios que ya tienen mensajes; los demás salen en «＋» y en el filtro «Espacios»)
    const mixRows = () => P.spaces.filter((s) => s.last).map((s) => ({ at: s.at || '', pin: lookOf(s.spaceId, '').pin, html: row(s) }));
    function lockedCard() {
        return `<section class="mi-card cn-sp-lock"><div class="cn-sp-lockh"><span class="cn-lockico">${ICON_LOCK}</span><b>${esc(T('cn_sp_locked_h'))}</b></div><p class="mi-muted" style="margin:0">${esc(T('cn_sp_locked'))}</p>
            <button type="button" class="mi-btn" data-act="conn-umbral">${esc(T('cn_sp_locked_go'))}</button></section>`;
    }
    // El filtro «Espacios»: todos los espacios (con o sin mensajes), o el candado con su razón
    function listBody() {
        if (!P.on) return lockedCard();
        if (!P.spaces.length) return `<section class="mi-card"><p class="mi-muted" style="margin:0 0 .6rem">${esc(T('cn_sp_empty'))}</p>${hasSvc('spaces') ? `<button type="button" class="mi-btn" data-act="sp-open">${esc(T('cn_sp_empty_go'))}</button>` : ''}</section>`;
        return `<section class="mi-card cn-list" aria-label="${esc(T('cn_f_sp'))}">${P.spaces.slice().sort((a, b) => { const pa = lookOf(a.spaceId, '').pin; const pb = lookOf(b.spaceId, '').pin; return pa !== pb ? (pa ? -1 : 1) : (a.at < b.at ? 1 : a.at > b.at ? -1 : 0); }).map(row).join('')}</section>`;
    }
    const chip = () => { const n = spaceUnread(); return `${esc(T('cn_f_sp'))}${n ? `<span class="mi-badge cn-badge" aria-label="${esc(T(n === 1 ? 'cn_unread1' : 'cn_unread', { n }))}">${n > 99 ? '99+' : n}</span>` : ''}${P.on ? '' : `<span class="cn-lockmini">${ICON_LOCK}</span>`}`; };

    // ---- la hoja «＋» de la bandeja (escribir a un negocio · mensaje en un espacio · lo que viene) ----
    function soonRow(icon, title, sub, act) {
        const inner = `<span class="cn-logo cn-sp-av cn-gray" aria-hidden="true">${icon}</span><span class="cn-rt"><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="cn-lockico">${ICON_LOCK}</span><span class="cn-soontag">${esc(T('cn_soon'))}</span>`;
        return act ? `<button type="button" class="cn-row cn-soon" data-act="${act}" aria-disabled="true" aria-label="${esc(`${title}. ${T('cn_soon')}`)}">${inner}</button>` : `<div class="cn-row cn-soon" aria-disabled="true">${inner}</div>`;
    }
    // Lote 5 (llamadas): SOLO el botón «Próximamente», APAGADO. No hay cuenta de voz, ni proveedor, ni tablas, ni rutas de llamadas: tocarlo solo avisa que todavía no está abierto.
    // `kinds` = qué botones salen: 'voice' (llamada de voz), 'video' (videollamada), 'group' (videollamada en grupo)
    const CALL_ROWS = { voice: ['cn_call_voice', () => ICON_PHONE], video: ['cn_call_video', () => ICON_VIDEO], group: ['cn_call_group', () => ICON_VIDEO] };
    function callRows(kinds) {
        const list = (kinds || []).filter((k) => CALL_ROWS[k]).map((k) => soonRow(CALL_ROWS[k][1](), T(CALL_ROWS[k][0]), T('cn_call_d'), 'conn-sp-call')).join('');
        return list ? `<div class="cn-list">${list}</div>` : '';
    }
    function newSheetExtras(opts) {
        const peopleHtml = opts && typeof opts.people === 'string' ? opts.people : null; // lote 4: con el chat de personas cargado, esa fila ya no es «Próximamente»: mi-conn-people.js manda su bloque ya armado
        const h = (k) => `<h3 class="cn-sheet-h">${esc(T(k))}</h3>`;
        let spaces;
        if (!P.on) spaces = `<div class="cn-row cn-soon" aria-disabled="true"><span class="cn-logo cn-sp-av cn-gray" aria-hidden="true">${ICON_PEOPLE}</span><span class="cn-rt"><b>${esc(T('cn_sp_locked_h'))}</b><small>${esc(T('cn_sheet_space_lock'))}</small></span><span class="cn-lockico">${ICON_LOCK}</span></div>`;
        else if (!P.spaces.length) spaces = `<p class="mi-muted" style="margin:0">${esc(T('cn_sheet_space_empty'))}</p>`;
        else spaces = `<div class="cn-list">${P.spaces.map((s) => `<button type="button" class="cn-row" data-act="conn-sp-open" data-id="${Number(s.spaceId)}">${avatar()}<span class="cn-rt"><b>${esc(s.name || '')}</b><small>${esc(T(Number(s.members) === 1 ? 'cn_sp_members1' : 'cn_sp_members', { n: Number(s.members) || 0 }))}</small></span></button>`).join('')}</div>`;
        return `${h('cn_sheet_space')}${spaces}${peopleHtml !== null ? peopleHtml : ''}${h('cn_sheet_later')}${peopleHtml === null ? soonRow(ICON_PEOPLE, T('cn_sheet_people'), T('cn_sheet_people_d')) : ''}${soonRow(ICON_PHONE, T('cn_sheet_call'), T('cn_sheet_call_d'), 'conn-sp-call')}`;
    }

    // ---- abrir y cerrar un espacio ----
    const spaceOf = (id) => P.spaces.find((s) => s.spaceId === Number(id)) || null;
    function closeChat() { P.cur = 0; P.chat = null; P.share = null; }
    async function openSpace(id) {
        const sid = Number(id); if (!sid) return;
        const c = C(); const seq = ++c.seq; const s0 = spaceOf(sid);
        c.screen = 'space'; c.cur = 0; c.chat = null; c.ann = null; S.modal = null;
        P.cur = sid; P.share = null;
        P.chat = { space: { id: sid, name: (s0 && s0.name) || '', members: (s0 && s0.members) || 0 }, messages: [], hasMore: false, loaded: false, loading: true, error: '', olderBusy: false, notify: { level: (s0 && s0.level) || 'name', custom: !!(s0 && s0.level) } };
        H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/connect/space/${sid}${X.q()}`);
            if (seq !== c.seq || P.cur !== sid || !P.chat) return;
            P.chat.space = out.space || P.chat.space; P.chat.notify = out.notify || P.chat.notify; P.receipts = out.receipts !== false;
            P.chat.hasMore = !!out.hasMore; P.chat.loaded = true; P.chat.loading = false; P.chat.messages = []; addMessages(out.messages);
            const row0 = spaceOf(sid); if (row0) { row0.unread = 0; row0.level = out.notify && out.notify.custom ? out.notify.level : row0.level; X.syncUnread(); }
        } catch (e) {
            if (seq !== c.seq || P.cur !== sid || !P.chat) return;
            P.chat.loading = false;
            if (gone(e)) return;
            if (X.bad(e, true)) return;
            P.chat.error = X.err(e);
        }
        if (S.view === 'connect' && c.screen === 'space') { if (!patchMsgs(true)) H.render(); scrollBottom(); }
    }
    // Ya no es del espacio (salió, la quitaron o se archivó): se vuelve a la bandeja con un aviso
    function gone(e) {
        if (!e || !(e.code === 'NOT_FOUND' || e.code === 'SPACES_OFF')) return false;
        H.toast(T(e.code === 'SPACES_OFF' ? 'cn_e_SPACES_OFF' : 'cn_sp_gone')); X.toInbox(); return true;
    }
    const lastId = () => { const m = P.chat && P.chat.messages; return m && m.length ? m[m.length - 1].id : 0; };
    function addMessages(list) {
        const ch = P.chat; if (!ch) return;
        const at = new Map(ch.messages.map((m, i) => [m.id, i]));
        for (const m of list || []) if (m && Number.isInteger(m.id)) { if (at.has(m.id)) ch.messages[at.get(m.id)] = m; else { ch.messages.push(m); at.set(m.id, ch.messages.length - 1); } } // lo que ya estaba se actualiza (las palomitas cambian)
        ch.messages.sort((a, b) => a.id - b.id);
    }
    const nearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 140;
    const scrollBottom = () => window.scrollTo(0, document.documentElement.scrollHeight);

    // ---- los mensajes ----
    function tickHtml(t) {
        if (t !== 'sent' && t !== 'delivered' && t !== 'seen') return '';
        return `<span class="cn-tick ${t}" role="img" aria-label="${esc(T(`cn_tick_${t}`))}" title="${esc(T(`cn_tick_${t}`))}">${t === 'sent' ? TICK1 : TICK2}</span>`;
    }
    function dayLabel(day) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || '')); if (!m) return '';
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { weekday: 'short', day: 'numeric', month: 'short' });
    }
    // «Agregar a mi Calendario» (resto del lote 2): un evento que mandó OTRA persona se copia al Calendario de quien lo recibe con el mismo botón en el chat de un espacio y en el de una persona. Sin tablas nuevas: usa las rutas del Calendario que ya existen
    // y un identificador fijo por mensaje (`conecta-space-msg-12`), así que tocarlo otra vez no duplica. Solo viaja el título y la fecha/hora del resumen de la tarjeta.
    const addUid = (ctx) => (ctx && (ctx.scope === 'space' || ctx.scope === 'person') && Number.isInteger(ctx.id) && ctx.id > 0 ? `conecta-${ctx.scope}-msg-${ctx.id}` : '');
    function addHtml(c, ctx) {
        const uid = addUid(ctx); const st = P.added[uid]; const dayOk = /^\d{4}-\d{2}-\d{2}$/.test(c.day || '');
        if (st && st.id) return `<div class="cn-add" data-cn-add="${uid}"><span class="cn-added"><span aria-hidden="true">${ICON_CHECK}</span>${esc(T('cn_add_done'))}</span><span class="cn-add-acts"><button type="button" class="cn-link" data-act="cal-open"${dayOk ? ` data-day="${esc(c.day)}"` : ''}>${esc(T('cn_add_view'))}</button><button type="button" class="cn-link" data-act="conn-sp-unadd" data-uid="${uid}"${st.busy ? ' disabled' : ''}>${esc(T('cn_add_remove'))}</button></span></div>`;
        return `<div class="cn-add" data-cn-add="${uid}"><button type="button" class="mi-btn cn-card-btn" data-act="conn-sp-add" data-uid="${uid}" data-title="${esc(c.title || '')}" data-day="${esc(c.day || '')}" data-end="${esc(c.endDay && c.endDay !== c.day ? c.endDay : '')}" data-start="${esc(c.startTime || '')}" data-endtime="${esc(c.endTime || '')}"${st && st.busy ? ' disabled' : ''}>${esc(T('cn_add_btn'))}</button></div>`;
    }
    // «Voy / No puedo» (resto del lote 2): en un evento que mandó OTRA persona dos botones (el que elegiste queda marcado; tocarlo otra vez quita tu respuesta) y debajo cuántas personas van y cuántas no pueden, NUNCA quiénes.
    // En un evento que mandaste tú solo salen los conteos. Los conteos vienen del servidor en `card.reply` ({ yes, no, mine }); sin `reply` (la demo, o el servidor viejo) no se pinta nada.
    function replyHtml(c, ctx) {
        const r = c.reply; if (c.kind !== 'event' || !r || typeof r !== 'object' || !ctx || !ctx.act) return '';
        const yes = Math.max(0, Number(r.yes) || 0); const no = Math.max(0, Number(r.no) || 0);
        const counts = yes || no ? `<small class="cn-rcount" role="status">${esc([yes ? T(yes === 1 ? 'cn_rep_c_yes_1' : 'cn_rep_c_yes_n', { n: yes }) : '', no ? T(no === 1 ? 'cn_rep_c_no_1' : 'cn_rep_c_no_n', { n: no }) : ''].filter(Boolean).join(' · '))}</small>` : '';
        if (ctx.mine) return counts ? `<div class="cn-reply">${counts}</div>` : '';
        const btn = (ans) => `<button type="button" class="cn-rbtn ${ans}${r.mine === ans ? ' on' : ''}" data-act="${ctx.act}" data-chat="${Number(ctx.chat) || 0}" data-msg="${Number(ctx.id) || 0}" data-ans="${ans}" aria-pressed="${r.mine === ans ? 'true' : 'false'}">${r.mine === ans ? `<span aria-hidden="true">${ans === 'yes' ? ICON_CHECK : ICON_X}</span>` : ''}<span>${esc(T(ans === 'yes' ? 'cn_rep_yes' : 'cn_rep_no'))}</span></button>`;
        return `<div class="cn-reply"><div class="cn-rbtns" role="group" aria-label="${esc(T('cn_rep_group'))}">${btn('yes')}${btn('no')}</div>${counts}</div>`;
    }
    // Contesta (o quita la respuesta) de una tarjeta de evento. `o` = { path (la ruta del chat), list (sus mensajes), patch (repinta el chat), gone (error de «ya no es tuyo») }. Se ve al instante y, si el servidor dice que no, vuelve a como estaba.
    async function sendReply(el, o) {
        if (P.replyBusy) return;
        const id = Number(el.dataset.msg) || 0; const ans = el.dataset.ans === 'no' ? 'no' : 'yes';
        const m = (o.list() || []).find((x) => x && x.id === id); if (!m || !m.card || !m.card.reply) return;
        const prev = m.card.reply; const send = prev.mine === ans ? 'none' : ans;
        const drop = (k) => Math.max(0, (Number(prev[k]) || 0) - (prev.mine === k ? 1 : 0));
        m.card.reply = { yes: drop('yes') + (send === 'yes' ? 1 : 0), no: drop('no') + (send === 'no' ? 1 : 0), mine: send === 'none' ? '' : send };
        P.replyBusy = true; o.patch();
        try { const out = await H.api('PUT', `${o.path}/reply`, { messageId: id, answer: send }); if (out && out.reply) m.card.reply = out.reply; }
        catch (e) { m.card.reply = prev; if (!o.gone(e) && !X.bad(e, true)) H.toast(X.err(e)); }
        P.replyBusy = false; o.patch();
    }
    function cardHtml(c, ctx) {
        const ev = c.kind === 'event'; const svc = ev ? 'calendar' : 'notes'; const on = svcOn(svc);
        const when = ev ? [dayLabel(c.day), c.allDay ? T('cn_card_allday') : [c.startTime, c.endTime].filter(Boolean).join('–')].filter(Boolean).join(' · ') : '';
        const canAdd = ev && on && ctx && !ctx.mine && /^\d{4}-\d{2}-\d{2}$/.test(c.day || '') && !!addUid(ctx);
        const open = canAdd ? addHtml(c, ctx) : on
            ? `<button type="button" class="mi-btn ghost cn-card-btn" data-act="${ev ? 'cal-open' : 'nt-open'}"${ev && /^\d{4}-\d{2}-\d{2}$/.test(c.day || '') ? ` data-day="${esc(c.day)}"` : ''}>${esc(T(ev ? 'cn_card_open_cal' : 'cn_card_open_notes'))}</button>`
            : `<button type="button" class="mi-btn ghost cn-card-btn locked" data-act="conn-sp-locked" data-svc="${svc}" aria-label="${esc(T(`cn_sp_lock_${svc}`))}">${ICON_LOCK}<span>${esc(T(ev ? 'cn_card_lock_cal' : 'cn_card_lock_notes'))}</span></button>`;
        return `<div class="cn-card ${ev ? 'ev' : 'nt'}"><div class="cn-card-h"><span class="cn-card-ico" aria-hidden="true">${ev ? ICON_CAL : ICON_NOTE}</span><span class="cn-card-t"><small>${esc(T(ev ? 'cn_card_event' : (c.list ? 'cn_card_list' : 'cn_card_note')))}</small><b>${esc(c.title || '')}</b>${when ? `<small>${esc(when)}</small>` : ''}</span></div>${ev ? replyHtml(c, ctx) : ''}${open}</div>`;
    }
    function msgHtml(m) {
        const mine = !!m.mine;
        const who = mine ? '' : `<span class="cn-who">${esc(m.by || T('cn_sp_who_left'))}</span>`;
        const body = `${m.card ? cardHtml(m.card, { scope: 'space', id: m.id, mine, act: 'conn-sp-reply', chat: P.cur }) : ''}${m.text ? `<div class="cn-b-t">${esc(m.text)}</div>` : ''}`;
        return `<div class="cn-m ${mine ? 'me' : 'biz'}" data-mid="${Number(m.id)}">${who}<div class="cn-b${m.card ? ' cn-hascard' : ''}">${body}</div><small>${esc(X.fmtClock(m.at))}${mine ? tickHtml(m.tick) : ''}</small></div>`;
    }
    function outHtml(o) {
        const failed = o.state === 'failed';
        return `<div class="cn-m me pending${failed ? ' failed' : ''}"><div class="cn-b"><div class="cn-b-t">${esc(o.text)}</div></div><small>${esc(failed ? T('cn_failed') : T('cn_sending'))}${failed ? ` · <button type="button" class="cn-link" data-act="conn-sp-retry" data-key="${esc(o.key)}">${esc(T('cn_msg_retry'))}</button> · <button type="button" class="cn-link" data-act="conn-sp-drop" data-key="${esc(o.key)}">${esc(T('cn_msg_drop'))}</button>` : ''}</small></div>`;
    }
    function msgsHtml() {
        const ch = P.chat; if (!ch) return '';
        if (ch.loading && !ch.loaded) return `<p class="mi-muted cn-note" role="status">${esc(T('cn_loading'))}</p>`;
        if (ch.error && !ch.loaded) return `<div class="cn-note"><p class="mi-empty">${esc(ch.error)}</p><button type="button" class="mi-btn" data-act="conn-reload">${esc(T('cn_retry'))}</button></div>`;
        const out = P.outbox[P.cur] || [];
        let html = ch.hasMore ? `<button type="button" class="mi-btn ghost cn-older" data-act="conn-sp-older"${ch.olderBusy ? ' disabled' : ''}>${esc(ch.olderBusy ? T('cn_loading') : T('cn_older'))}</button>` : `<p class="mi-muted cn-note">${esc(T('cn_sp_priv'))}</p>`;
        if (!ch.messages.length && !out.length) html += `<p class="mi-muted cn-note">${esc(T('cn_sp_chat_empty'))}</p>`;
        let prev = '';
        for (const m of ch.messages) {
            const d = new Date(m.at); const k = Number.isNaN(d.getTime()) ? '' : X.dayKey(d);
            if (k && k !== prev) { html += `<div class="cn-day">${esc(X.fmtDayLabel(m.at))}</div>`; prev = k; }
            html += msgHtml(m);
        }
        for (const o of out) html += outHtml(o);
        return html;
    }
    function patchMsgs(stick) {
        const el = document.getElementById('mi-conn-msgs'); if (!el) return false;
        const near = nearBottom(); el.innerHTML = msgsHtml();
        if (stick || near) scrollBottom();
        return true;
    }

    // ---- la pantalla del chat ----
    function tabsHtml() {
        const tab = (label, icon, attrs, locked, svc) => `<button type="button" class="cn-sp-tab${locked ? ' locked' : ''}" ${locked ? `data-act="conn-sp-locked" data-svc="${svc}" aria-label="${esc(`${label}. ${T(`cn_sp_lock_${svc}`)}`)}"` : attrs}>${icon}<span>${esc(label)}</span>${locked ? `<span class="cn-lockmini">${ICON_LOCK}</span>` : ''}</button>`;
        const sid = P.cur;
        return `<div class="cn-sp-tabs" role="group" aria-label="${esc(T('cn_sp_tabs'))}">`
            + `<button type="button" class="cn-sp-tab on" aria-current="page">${ICON_CHAT}<span>${esc(T('cn_sp_tab_chat'))}</span></button>`
            + tab(T('cn_sp_tab_cal'), ICON_CAL, 'data-act="cal-open"', !svcOn('calendar'), 'calendar')
            + tab(T('cn_sp_tab_notes'), ICON_NOTE, 'data-act="nt-open"', !svcOn('notes'), 'notes')
            + tab(T('cn_sp_tab_spend'), ICON_COIN, `data-act="sp-open-space" data-id="${Number(sid)}"`, !svcOn('spaces'), 'spaces')
            + '</div>';
    }
    // El encabezado del chat (nombre y pestañas) se queda fijo debajo de la barra de arriba: se mide esa barra para saber dónde pegarlo
    // (la altura de la barra más lo que ya ocupa arriba la franja de la demo, si está)
    const setBar = () => { const t = document.querySelector('.mi-top'); const h = t ? Math.round(t.getBoundingClientRect().height + (parseFloat(getComputedStyle(t).top) || 0)) : 0; if (h > 0) document.documentElement.style.setProperty('--cn-bar', `${h}px`); };
    window.addEventListener('resize', setBar);
    function view() {
        setBar();
        const ch = P.chat || { space: { name: '', members: 0 }, notify: { level: 'name' } }; const sid = P.cur;
        const draft = P.drafts[sid] || ''; const muted = ch.notify && ch.notify.level === 'mute';
        const members = Number(ch.space.members) || 0;
        const lk = lookOf(sid, ch.space.name); const pf = X.pf ? X.pf() : null; const acc = pf ? pf.accStyle(lk.color) : '';
        return `<main class="mi-main cn cn-chat cn-spchat${pf ? pf.bgClass(lk.bg) : ''}"${acc ? ` style="${acc}"` : ''}><div class="cn-top"><div class="cn-head"><button type="button" class="mi-icon-btn cn-backbtn" data-act="conn-back" aria-label="${esc(T('cn_sp_back'))}">${ICON_BACK}</button>${avatar()}
            <div class="cn-headt"><h1>${esc(lk.name)}</h1>${members ? `<small class="mi-muted">${esc(T(members === 1 ? 'cn_sp_members1' : 'cn_sp_members', { n: members }))}</small>` : ''}</div>
            ${pf ? pf.headBtn('space') : ''}<button type="button" class="mi-icon-btn cn-bellbtn" data-act="conn-sp-bell" aria-label="${esc(T('cn_sp_bell'))}" title="${esc(T('cn_sp_bell'))}">${muted ? ICON_BELL_OFF : ICON_BELL}</button></div>${tabsHtml()}</div>
            <div id="mi-conn-msgs" class="cn-msgs" role="log" aria-live="polite" aria-relevant="additions">${msgsHtml()}</div>
            <div class="cn-comp"><div class="cn-comp-row"><button type="button" class="mi-icon-btn cn-plusbtn" data-act="conn-sp-plus" aria-label="${esc(T('cn_sp_plus_aria'))}" title="${esc(T('cn_sp_plus'))}">${ICON_PLUS}</button>
            <textarea id="mi-conn-sp-text" class="cn-ta" data-act="conn-sp-compose" rows="1" maxlength="${TEXT_MAX}" placeholder="${esc(T('cn_sp_ph'))}" aria-label="${esc(T('cn_sp_ph'))}">${esc(draft)}</textarea>
            <button type="button" class="mi-btn cn-send" id="mi-conn-sp-send" data-act="conn-sp-send"${draft.trim() ? '' : ' disabled'}>${esc(T('cn_send'))}</button></div>
            <small class="mi-muted cn-count" id="mi-conn-sp-count">${esc(T('cn_count', { n: Array.from(draft).length, max: TEXT_MAX }))}</small></div></main>`;
    }

    // ---- mandar texto (con reintento) ----
    const composer = () => document.getElementById('mi-conn-sp-text');
    function syncComposer() {
        const ta = composer(); if (!ta) return;
        const text = ta.value; ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; ta.style.overflowY = ta.scrollHeight > 120 ? 'auto' : 'hidden';
        const btn = document.getElementById('mi-conn-sp-send'); if (btn) btn.disabled = !text.trim();
        const cnt = document.getElementById('mi-conn-sp-count'); if (cnt) cnt.textContent = T('cn_count', { n: Array.from(text).length, max: TEXT_MAX });
    }
    const dropOut = (id, item) => { const list = P.outbox[id] || []; const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); };
    function touchRow(id, m) { const r = spaceOf(id); if (r && m) { r.last = { mine: true, by: '', text: m.text || '', card: m.card ? m.card.kind : '', cardTitle: m.card ? m.card.title || '' : '', at: m.at }; r.at = m.at; } }
    async function post(id, item) {
        item.state = 'sending'; if (P.cur === id) patchMsgs(true);
        try {
            const out = await H.api('POST', `/connect/space/${id}`, { text: item.text, key: item.key });
            dropOut(id, item);
            if (P.cur === id && P.chat) { addMessages([out.message]); patchMsgs(true); }
            touchRow(id, out.message);
        } catch (e) {
            if (e && (e.code === 'NOT_FOUND' || e.code === 'SPACES_OFF')) { dropOut(id, item); gone(e); return; }
            if (e && (SP_PERMANENT.includes(e.code) || X.GONE.includes(e.code))) {
                dropOut(id, item);
                if (!X.GONE.includes(e.code)) { // el texto vuelve al cuadro para corregirlo (sin pisar lo que ya se haya empezado a escribir)
                    P.drafts[id] = P.drafts[id] ? `${item.text}\n${P.drafts[id]}` : item.text;
                    const ta = composer(); if (P.cur === id && ta) { ta.value = P.drafts[id]; syncComposer(); }
                }
                if (P.cur === id) patchMsgs(false);
                X.bad(e); return;
            }
            item.state = 'failed'; // sin internet o falla del servidor: queda con «Reintentar» (misma clave: no llega doble)
            if (P.cur === id) patchMsgs(true);
            if (e && e.code && e.code !== 'OFFLINE') X.bad(e);
        }
    }
    async function send() {
        if (C().screen !== 'space' || !P.chat || !P.cur) return;
        const ta = composer(); const text = String(ta ? ta.value : P.drafts[P.cur] || '').trim();
        if (!text) return;
        const id = P.cur; const item = { key: X.newKey(), text, state: 'sending' };
        (P.outbox[id] = P.outbox[id] || []).push(item);
        P.drafts[id] = ''; if (ta) { ta.value = ''; syncComposer(); }
        await post(id, item);
    }
    async function older() {
        const ch = P.chat; if (!ch || ch.olderBusy || !ch.hasMore || !ch.messages.length) return;
        const id = P.cur; const first = ch.messages[0].id; ch.olderBusy = true; patchMsgs(false);
        const h0 = document.documentElement.scrollHeight; const y0 = window.scrollY;
        try { const out = await H.api('GET', `/connect/space/${id}?before=${first}`); if (P.cur !== id || !P.chat) return; addMessages(out.messages); ch.hasMore = !!out.hasMore; } catch (e) { if (!gone(e)) X.bad(e); } finally { ch.olderBusy = false; }
        if (P.cur === id && S.view === 'connect') { patchMsgs(false); window.scrollTo(0, y0 + (document.documentElement.scrollHeight - h0)); }
    }
    // Mientras se mira: se vuelve a pedir lo último (así llegan los mensajes nuevos Y se actualizan las palomitas)
    async function poll() {
        if (!P.chat || !P.chat.loaded || !P.cur) return;
        const id = P.cur;
        try {
            const out = await H.api('GET', `/connect/space/${id}${X.q()}`);
            if (P.cur !== id || C().screen !== 'space' || !P.chat) return;
            const sig = (list) => list.map((m) => `${m.id}:${m.tick || ''}:${m.card && m.card.reply ? `${m.card.reply.yes}.${m.card.reply.no}.${m.card.reply.mine}` : ''}`).join(',');
            const before = sig(P.chat.messages.slice(-(out.messages || []).length));
            P.chat.space = out.space || P.chat.space; P.receipts = out.receipts !== false;
            addMessages(out.messages);
            if (sig(P.chat.messages.slice(-(out.messages || []).length)) !== before || P.chat.messages.length !== (out.messages || []).length) patchMsgs(false);
        } catch (e) { if (!gone(e)) X.bad(e, true); }
    }
    // La bandeja se refresca sola: aquí solo se actualizan las filas de los espacios

    // ---- la campana de este espacio: avisos del teléfono y «Mostrar cuándo leí» ----
    function bellModal() {
        const name = (P.chat && P.chat.space && P.chat.space.name) || '';
        const cur = (P.chat && P.chat.notify && P.chat.notify.level) || 'name';
        const rows = SP_LEVELS.map((lv) => `<button type="button" role="radio" class="cn-level${cur === lv ? ' on' : ''}" aria-checked="${cur === lv ? 'true' : 'false'}" data-act="conn-sp-level" data-level="${lv}"><span class="cn-radio" aria-hidden="true"></span><span class="cn-rt"><b>${esc(T(`${SP_PREFIX}${lv}`))}</b><small>${esc(T(`${SP_PREFIX}${lv}_d`, { name }))}</small></span></button>`).join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-label="${esc(T('cn_sp_bell_h'))}"><h2>${esc(T('cn_sp_bell_h'))}</h2>
            <p class="mi-muted" style="margin:0">${esc(T('cn_sp_bell_hint', { name }))}</p><div class="cn-levels" role="radiogroup" aria-label="${esc(T('cn_sp_bell_h'))}">${rows}</div>
            <button type="button" role="switch" class="cn-switch${P.receipts ? ' on' : ''}" aria-checked="${P.receipts ? 'true' : 'false'}" data-act="conn-sp-receipts"><span class="cn-rt"><b>${esc(T('cn_sp_receipts'))}</b><small>${esc(T('cn_sp_receipts_d'))}</small></span><span class="cn-sw" aria-hidden="true"></span><span class="cn-swt">${esc(T(P.receipts ? 'cn_sp_on' : 'cn_sp_off'))}</span></button>
            <p class="mi-muted cn-priv" style="text-align:left">${esc(T('cn_bell_foot'))}</p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }
    async function setLevel(level) {
        const id = P.cur; if (!id || !P.chat || !SP_LEVELS.includes(level)) return;
        try {
            const out = await H.api('PUT', `/connect/space/${id}/notify`, { level });
            if (P.chat && P.cur === id) P.chat.notify = (out && out.notify) || { level, custom: true };
            const r = spaceOf(id); if (r) r.level = level; X.syncUnread();
            S.modal = null; H.render(); H.toast(T('cn_sp_saved'));
        } catch (e) { if (!gone(e)) X.bad(e); }
    }
    async function setReceipts() {
        const next = !P.receipts;
        try { const out = await H.api('PUT', '/connect/receipts', { receipts: next }); P.receipts = out && typeof out.receipts === 'boolean' ? out.receipts : next; H.render(); H.toast(T('cn_sp_saved')); } catch (e) { X.bad(e); }
    }

    // ---- el «＋» del chat: tarjetas ----
    const localToday = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
    async function openShare() {
        P.share = { step: 'pick', loading: true, data: null, busy: false, error: '' };
        S.modal = { type: 'conn-sp-share' }; H.render();
        const id = P.cur;
        try {
            const out = await H.api('GET', `/connect/space/${id}/share?today=${encodeURIComponent(localToday())}`);
            if (!P.share || P.cur !== id) return;
            P.share.data = out; P.share.loading = false;
        } catch (e) { if (P.share) { P.share.loading = false; P.share.error = X.err(e); } if (gone(e)) { S.modal = null; return; } }
        if (S.modal && S.modal.type === 'conn-sp-share') H.render();
    }
    // lote 5: la videollamada del espacio, apagada (un botón con candado y «Próximamente»; tocarlo solo avisa)
    function callOpt() { return `<button type="button" class="cn-opt soon" data-act="conn-sp-call" aria-disabled="true" aria-label="${esc(`${T('cn_call_group')}. ${T('cn_soon')}`)}"><span class="cn-opt-i">${ICON_VIDEO}</span><b>${esc(T('cn_call_group'))}</b><small>${esc(T('cn_soon'))}</small><span class="cn-lockmini">${ICON_LOCK}</span></button>`; }
    function soonOpt(icon, label) { return `<div class="cn-opt soon" aria-disabled="true"><span class="cn-opt-i">${icon}</span><b>${esc(label)}</b><small>${esc(T('cn_soon'))}</small><span class="cn-lockmini">${ICON_LOCK}</span></div>`; }
    function shareModal() {
        const sh = P.share || { step: 'pick', loading: false, data: null }; const d = sh.data || {};
        const calOn = svcOn('calendar') && d.eventsOn !== false; const noteOn = svcOn('notes') && d.notesOn !== false;
        const head = (title, hint, back) => `<div class="cn-sheet-top">${back ? `<button type="button" class="mi-icon-btn" data-act="conn-sp-pick-back" aria-label="${esc(T('cn_sp_pick_back'))}">${ICON_BACK}</button>` : ''}<div><h2>${esc(title)}</h2>${hint ? `<p class="mi-muted" style="margin:0">${esc(hint)}</p>` : ''}</div></div>`;
        let body;
        if (sh.step === 'event') {
            const list = (d.events || []).map((e) => `<button type="button" class="cn-row" data-act="conn-sp-card" data-kind="event" data-id="${Number(e.id)}"><span class="cn-card-ico" aria-hidden="true">${ICON_CAL}</span><span class="cn-rt"><b>${esc(e.title || '')}</b><small>${esc([dayLabel(e.day), e.startTime].filter(Boolean).join(' · '))}</small></span></button>`).join('');
            body = `${head(T('cn_sp_ev_h'), '', true)}${sh.loading ? `<p class="mi-muted">${esc(T('cn_sp_load'))}</p>` : list ? `<div class="cn-list">${list}</div>` : `<p class="mi-muted">${esc(T('cn_sp_ev_empty'))}</p>`}`;
        } else if (sh.step === 'note') {
            const list = (d.notes || []).map((n) => `<button type="button" class="cn-row" data-act="conn-sp-card" data-kind="note" data-id="${Number(n.id)}"><span class="cn-card-ico" aria-hidden="true">${ICON_NOTE}</span><span class="cn-rt"><b>${esc(n.title || '')}</b></span></button>`).join('');
            body = `${head(T('cn_sp_note_h'), '', true)}${sh.loading ? `<p class="mi-muted">${esc(T('cn_sp_load'))}</p>` : list ? `<div class="cn-list">${list}</div>` : `<p class="mi-muted">${esc(T('cn_sp_note_empty'))}</p><button type="button" class="mi-btn" data-act="nt-open">${esc(T('cn_sp_note_go'))}</button>`}`;
        } else {
            const opt = (on, svc, icon, label, sub, step) => (on
                ? `<button type="button" class="cn-opt" data-act="conn-sp-pick" data-step="${step}"><span class="cn-opt-i">${icon}</span><b>${esc(label)}</b><small>${esc(sub)}</small></button>`
                : `<button type="button" class="cn-opt soon" data-act="conn-sp-locked" data-svc="${svc}" aria-label="${esc(`${label}. ${T(`cn_sp_lock_${svc}`)}`)}"><span class="cn-opt-i">${icon}</span><b>${esc(label)}</b><small>${esc(T(`cn_sp_lock_${svc}`).split('.')[0])}</small><span class="cn-lockmini">${ICON_LOCK}</span></button>`);
            body = `${head(T('cn_sp_plus'), T('cn_sp_plus_hint'), false)}<div class="cn-opts">${opt(calOn, 'calendar', ICON_CAL, T('cn_sp_pick_event'), T('cn_sp_pick_event_d'), 'event')}${opt(noteOn, 'notes', ICON_NOTE, T('cn_sp_pick_note'), T('cn_sp_pick_note_d'), 'note')}${soonOpt(ICON_IMAGE, T('cn_sp_pick_photo'))}${soonOpt(ICON_FILE, T('cn_sp_pick_file'))}${soonOpt(ICON_PIN, T('cn_sp_pick_place'))}${soonOpt(ICON_MIC, T('cn_sp_pick_voice'))}${callOpt()}</div>`;
        }
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cn_sp_plus'))}">${body}${sh.error ? `<p class="mi-empty">${esc(sh.error)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }
    async function sendCard(kind, id) {
        const sid = P.cur; if (!sid || P.busy) return;
        P.busy = true;
        try {
            const out = await H.api('POST', `/connect/space/${sid}`, { card: { kind, id: Number(id) }, key: X.newKey() });
            S.modal = null; P.share = null; H.render();
            if (P.cur === sid && P.chat) { addMessages([out.message]); patchMsgs(true); }
            touchRow(sid, out.message);
        } catch (e) { if (!gone(e)) X.bad(e); } finally { P.busy = false; }
    }

    // ---- «Agregar a mi Calendario» (se pinta de nuevo SOLO el trozo de esa tarjeta: el chat no salta ni pierde lo que escribes) ----
    const UID_OK = /^conecta-(space|person)-msg-\d{1,12}$/;
    function repaintAdd(uid, base) {
        document.querySelectorAll('[data-cn-add]').forEach((n) => { if (n.getAttribute('data-cn-add') === uid) { const t = document.createElement('div'); t.innerHTML = addHtml(base, { scope: uid.split('-')[1], id: Number(uid.split('-')[3]), mine: false }); if (t.firstElementChild) n.replaceWith(t.firstElementChild); } });
    }
    async function addToCal(el) {
        const uid = String(el.dataset.uid || ''); if (!UID_OK.test(uid)) return;
        const cur = P.added[uid] || {}; if (cur.busy) return;
        const base = { kind: 'event', title: el.dataset.title || '', day: el.dataset.day || '', endDay: el.dataset.end || '', startTime: el.dataset.start || '', endTime: el.dataset.endtime || '' };
        P.added[uid] = { ...cur, busy: true }; repaintAdd(uid, base);
        try {
            const f = { uid, title: base.title, day: base.day, color: 'blue', tz: new Date().getTimezoneOffset() };
            if (base.endDay) f.endDay = base.endDay;
            if (base.startTime) { f.startTime = base.startTime; if (base.endTime) f.endTime = base.endTime; }
            const out = await H.api('POST', '/calendar/events', f);
            P.added[uid] = { id: out.event && out.event.id ? out.event.id : 0, base };
            if (!P.added[uid].id) delete P.added[uid]; // el servidor no dijo cuál es: no se inventa
            else H.toast(T(out.existing ? 'cn_add_was' : 'cn_add_ok'));
        } catch (e) { delete P.added[uid]; if (!X.bad(e, true)) H.toast(X.err(e)); } // OJO: un NOT_FOUND del Calendario NO es «el espacio ya no existe», por eso aquí no se usa gone()
        repaintAdd(uid, base);
    }
    async function removeFromCal(uid) {
        uid = String(uid || ''); const cur = P.added[uid]; if (!UID_OK.test(uid) || !cur || !cur.id || cur.busy) return;
        const base = cur.base || { kind: 'event', title: '', day: '', endDay: '', startTime: '', endTime: '' };
        P.added[uid] = { ...cur, busy: true }; repaintAdd(uid, base);
        try { await H.api('DELETE', `/calendar/events/${cur.id}`); delete P.added[uid]; H.toast(T('cn_add_removed')); }
        catch (e) {
            if (e && e.status === 404) delete P.added[uid]; // ya no estaba: queda como «Agregar»
            else { P.added[uid] = { id: cur.id, base }; if (!X.bad(e, true)) H.toast(X.err(e)); }
        }
        repaintAdd(uid, base);
    }

    // ---- eventos ----
    function modal(m) { return m.type === 'conn-sp-bell' ? bellModal() : m.type === 'conn-sp-share' ? shareModal() : ''; }
    function focus() { const b = document.querySelector('.mi-modal .cn-level.on, .mi-modal .cn-opt:not(.soon), .mi-modal [data-act="modal-close"]'); if (b) b.focus(); }
    async function click(act, el) {
        switch (act) {
            case 'conn-sp-open': S.modal = null; await openSpace(el.dataset.id); return true;
            case 'conn-sp-send': await send(); return true;
            case 'conn-sp-older': await older(); return true;
            case 'conn-sp-retry': { const id = P.cur; const item = (P.outbox[id] || []).find((o) => o.key === el.dataset.key); if (item) await post(id, item); return true; }
            case 'conn-sp-drop': { const id = P.cur; const item = (P.outbox[id] || []).find((o) => o.key === el.dataset.key); if (item) { dropOut(id, item); patchMsgs(false); } return true; }
            case 'conn-sp-bell': S.modal = { type: 'conn-sp-bell' }; H.render(); return true;
            case 'conn-sp-level': await setLevel(el.dataset.level); return true;
            case 'conn-sp-receipts': await setReceipts(); return true;
            case 'conn-sp-plus': await openShare(); return true;
            case 'conn-sp-pick': if (P.share) { P.share.step = el.dataset.step === 'note' ? 'note' : 'event'; H.render(); } return true;
            case 'conn-sp-pick-back': if (P.share) { P.share.step = 'pick'; H.render(); } return true;
            case 'conn-sp-card': await sendCard(el.dataset.kind === 'note' ? 'note' : 'event', el.dataset.id); return true;
            case 'conn-sp-add': await addToCal(el); return true;
            case 'conn-sp-reply': await sendReply(el, { path: `/connect/space/${P.cur}`, list: () => (P.chat ? P.chat.messages : []), patch: () => { if (S.view === 'connect' && C().screen === 'space') patchMsgs(false); }, gone }); return true;
            case 'conn-sp-unadd': await removeFromCal(el.dataset.uid); return true;
            case 'conn-sp-call': H.toast(T('cn_call_toast')); return true; // lote 5: apagado, solo avisa
            case 'conn-sp-locked': H.toast(T(`cn_sp_lock_${['calendar', 'notes', 'spaces'].includes(el.dataset.svc) ? el.dataset.svc : 'calendar'}`)); return true;
            default: return false;
        }
    }
    function input(event) {
        const t = event.target; if (!t || t.id !== 'mi-conn-sp-text') return false;
        if (P.cur) P.drafts[P.cur] = t.value;
        syncComposer(); return true;
    }
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && ev.target && ev.target.id === 'mi-conn-sp-text') { ev.preventDefault(); send(); } });
    const reset = () => { P = fresh(); };

    // Lote 3: el espacio abierto (para «Esta conversación»)
    const current = () => (P.cur ? { id: P.cur, name: (P.chat && P.chat.space && P.chat.space.name) || '', level: (P.chat && P.chat.notify && P.chat.notify.level) || '' } : null);
    // Lote 4: piezas que el chat de personas (mi-conn-people.js) comparte con éste: las palomitas, las tarjetas, el día y los íconos
    const ui = { tickHtml, cardHtml, sendReply, dayLabel, svcOn, callRows, ICON: { PEOPLE: ICON_PEOPLE, CAL: ICON_CAL, NOTE: ICON_NOTE, LOCK: ICON_LOCK, PLUS: ICON_PLUS, BACK: ICON_BACK, BELL: ICON_BELL, BELL_OFF: ICON_BELL_OFF, IMAGE: ICON_IMAGE, FILE: ICON_FILE, PIN: ICON_PIN, MIC: ICON_MIC, CHAT: ICON_CHAT } };
    return { ui, current, setInbox, count, spaceUnread, mixRows, listBody, chip, newSheetExtras, view, modal, focus, click, input, poll, closeChat, reset, openSpace, reopen: () => (P.cur ? openSpace(P.cur) : null), isOpen: () => P.cur > 0, noticeName: (n) => T('cn_n_space', { name: n.businessName || '' }) };
};
})();
