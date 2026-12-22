// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 8 (lote 4, Daniel, 2026-12-22): PERSONAS E INVITACIONES — el chat de una persona con otra. Dentro de /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse:
// solo define window.MiConnPeople, y mi-conn.js lo arma con lo que comparte (su estado, sus textos y los ayudantes de mi-conn-space.js). Las rutas están en endConnectPeopleRoutes.js (/api/public/mi/connect/people/*).
//   · SOLO por invitación: tú creas un enlace (un solo uso, 24 horas), lo mandas por donde quieras (o enseñas su QR) y la otra persona lo acepta. Nadie se busca por celular ni por agenda; el celular nunca se comparte.
//   · La otra persona te ve como «Nombre I.» (tu nombre de pila y la inicial del apellido), nunca tu celular ni tu correo.
//   · Filtro «Personas» de la bandeja (y «Negocios»). Si el chat entre personas aún no está abierto por SGN, el filtro y el «＋» lo enseñan con candado y «Próximamente» (nada se esconde).
//   · Dentro del chat: palomitas ✓ enviado · ✓✓ entregado · ✓✓ de color = lo leyó (si los dos dejan ver cuándo leen), tarjetas de un evento o de una nota que ya compartiste, campana y «Esta conversación» (apodo, color, fondo).
//   · La ficha de la persona: su estado (solo si ella lo deja ver a «Mis personas»), lo que se han compartido en el chat, fotos/archivos/voz «Próximamente», silenciar, fijar y bloquear y reportar.
//   · Bloquear: cada persona decide por sí misma. A la otra solo se le dice «ya no recibe mensajes por Conecta», sin decir quién ni por qué.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse. Los códigos de invitación solo viven en la memoria de la página mientras se ve su ventana.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        cn_f_pp: 'Personas', cn_f_biz: 'Negocios', cn_lv_mute: 'Silenciada', cn_pp_noname: 'Persona sin nombre', cn_pp_nomsg: 'Ya están conectados. Saluda.', cn_pp_blocked_tag: 'Bloqueada', cn_pp_av: 'Persona',
        cn_pp_empty: 'Todavía no tienes personas conectadas. Invita a alguien: tú mandas un enlace y, cuando lo acepta, pueden chatear. Nadie te encuentra por tu celular.',
        cn_pp_people_h: 'Tus personas', cn_pp_invite: 'Invitar a una persona', cn_pp_invite_d: 'Crea un enlace de un solo uso', cn_pp_code_btn: 'Tengo un código o enlace', cn_pp_code_d: 'Para aceptar una invitación',
        cn_pp_soon_h: 'Chat entre personas', cn_pp_soon: 'Todavía no está abierto. Cuando se abra, podrás chatear con las personas que invites.', cn_pp_soon_row: 'Chat entre personas · por abrir',
        cn_pp_open_inv: 'Invitaciones abiertas', cn_pp_inv_for: 'Para {label}', cn_pp_inv_nolabel: 'Invitación sin nombre', cn_pp_inv_until: 'Vence {when}', cn_pp_inv_cancel: 'Cancelar', cn_pp_inv_cancelled: 'Invitación cancelada.',
        cn_pp_inv_h: 'Invita a una persona', cn_pp_inv_hint: 'Creas un enlace de un solo uso que dura 24 horas. Quien lo abra y lo acepte podrá chatear contigo. Tu celular no se comparte.',
        cn_pp_inv_label: '¿Para quién es? (opcional)', cn_pp_inv_label_ph: 'Por ejemplo: Mamá', cn_pp_inv_label_note: 'Solo tú ves este nombre.', cn_pp_inv_make: 'Crear enlace',
        cn_pp_inv_done_h: 'Tu enlace está listo', cn_pp_inv_done: 'Mándaselo a esa persona. Sirve una sola vez y vence {when}.', cn_pp_inv_qr: 'Código QR de tu invitación', cn_pp_inv_qr_note: 'O que lo escanee con su cámara.',
        cn_pp_inv_link: 'Enlace de la invitación', cn_pp_inv_priv: 'La otra persona solo verá tu nombre (por ejemplo «Ana P.»), nunca tu celular. Si no lo usa, se borra solo.',
        cn_pp_share: 'Compartir', cn_pp_copy: 'Copiar enlace', cn_pp_copied: 'Enlace copiado.', cn_pp_copy_manual: 'Copia el enlace de la casilla.', cn_pp_share_title: 'Chatea conmigo en Umbral',
        cn_pp_share_text: 'Te invito a chatear conmigo en Umbral (Conecta). Abre este enlace y acepta; sirve una sola vez:', cn_pp_done: 'Listo',
        cn_pp_join_h: 'Tengo un código', cn_pp_join_hint: 'Pega aquí el enlace o el código que te mandaron.', cn_pp_join_ph: 'Enlace o código', cn_pp_join_go: 'Continuar',
        cn_pp_join_from: '{name} te invitó a chatear.', cn_pp_join_from_hint: 'Si aceptas, podrán escribirse. Tu celular no se comparte y puedes bloquear cuando quieras.', cn_pp_join_accept: 'Aceptar', cn_pp_join_later: 'Ahora no',
        cn_pp_join_already: 'Ya estás conectado con esta persona. Si aceptas, abres su chat.', cn_pp_join_ok: 'Listo: ya están conectados.', cn_pp_join_checking: 'Revisando la invitación…',
        cn_pp_ph: 'Escribe un mensaje', cn_pp_chat_empty: 'Todavía no hay mensajes. Escribe el primero.', cn_pp_back: 'Volver a tus conversaciones', cn_pp_gone: 'Esa conversación ya no está.',
        cn_pp_priv: 'Los mensajes se guardan cifrados en el servidor. Solo los ven ustedes dos. Nunca escribas números de tarjeta ni contraseñas: aquí no se mueve dinero.',
        cn_pp_closed: 'Esta persona ya no recibe mensajes por Conecta.', cn_pp_iblocked: 'Bloqueaste a esta persona: no recibes lo suyo y no le puedes escribir.', cn_pp_unblock: 'Desbloquear',
        cn_pp_open_card: 'Ver ficha de esta persona', cn_pp_bell: 'Avisos de esta conversación', cn_pp_bell_h: 'Avisos de esta conversación',
        cn_pp_bell_hint: 'Elige cuánto dice la pantalla de bloqueo cuando {name} te escribe. Los montos nunca salen.',
        cn_pp_lv_name_d: '“{name} te escribió.” (como empieza)', cn_pp_lv_full_d: 'Además, las primeras palabras del mensaje.', cn_pp_lv_one_d: '“Tienes un aviso nuevo.”, sin decir de quién.', cn_pp_lv_mute_d: 'Ningún aviso de esta persona. Los mensajes te esperan aquí adentro.',
        cn_pp_plus: 'Compartir en este chat', cn_pp_plus_aria: 'Compartir algo en el chat', cn_pp_plus_hint: 'Tú eliges qué. Nunca salen tus montos ni tus finanzas.',
        cn_pp_note_empty: 'Aquí salen las notas que ya compartiste con esta persona. Compártela primero desde Notas.',
        cn_pp_since: 'Conectados desde {date}', cn_pp_card_chat: 'Ir al chat', cn_pp_status_h: 'Su estado', cn_pp_status_none: 'No deja ver su estado.',
        cn_pp_shared_h: 'Lo que se han compartido', cn_pp_shared_d: 'Solo el título y la fecha de lo que mandaron en este chat.', cn_pp_shared_none: 'Todavía no se han compartido eventos ni notas en este chat.',
        cn_pp_shared_events: 'Eventos', cn_pp_shared_notes: 'Notas y listas', cn_pp_media_h: 'Fotos, archivos y voz', cn_pp_media_photo: 'Fotos y videos', cn_pp_media_file: 'Archivos', cn_pp_media_voice: 'Mensajes de voz y video',
        cn_pp_actions_h: 'Tú decides', cn_pp_card_back: 'Volver',
        cn_s_pp_none: 'Sin resultados', cp_s_pp: 'Personas', cp_s_in_people: 'Personas',
        cp_block_d_p: 'Dejas de recibir y avisas al equipo de Umbral', cp_blk_hint_p: 'Dejas de recibir sus mensajes y tú ya no le puedes escribir. A esa persona solo se le dice que ya no recibes mensajes por Conecta, sin decir quién la bloqueó ni por qué. Avisamos al equipo de Umbral: en su lista de reportes no sale tu nombre. Lo puedes desbloquear cuando quieras.',
        cp_unblock_hint_p: 'Volverás a recibir sus mensajes y podrás escribirle. El reporte que mandaste se queda con el equipo de Umbral.',
        cn_n_person: '{name} te escribió.',
        cn_e_INVITE_INVALID: 'Esa invitación no sirve: ya se usó, venció o está mal escrita. Pídele otra.', cn_e_OWN_INVITE: 'Esa invitación es tuya. Mándasela a la otra persona.', cn_e_BLOCKED: 'No puedes escribir a una persona que bloqueaste. Desbloquéala primero.',
        cn_e_PERSON_BLOCKED: 'Esta persona ya no recibe mensajes por Conecta.', cn_e_PEOPLE_FULL: 'Llegaste al máximo de personas conectadas.', cn_e_MAX_INVITES: 'Ya tienes muchas invitaciones abiertas. Cancela alguna o espera a que venzan.',
        cn_e_PEOPLE_OFF: 'El chat entre personas todavía no está abierto.', cn_e_CODE: 'Escribe el código o pega el enlace completo.', cn_e_LABEL_LONG: 'El nombre es muy largo (máximo 40 letras).',
        // Modo ayuda
        m_conn_pp_open: 'Abre el chat con esa persona.', m_conn_pp_open_e: 'Quieres contestarle a tu hermana.', m_conn_pp_invite: 'Abre la ventana para invitar a una persona: creas un enlace de un solo uso (dura 24 horas) y se lo mandas.', m_conn_pp_invite_e: 'Quieres chatear con tu mamá dentro de Umbral.',
        m_conn_pp_invite_do: 'Crea el enlace de la invitación. Después lo compartes o le enseñas su QR a la otra persona.', m_conn_pp_invite_do_e: 'Pones «Mamá» y tocas «Crear enlace».', m_conn_pp_label: 'Aquí escribes para quién es la invitación (hasta 40 letras). Solo tú lo ves, para reconocerla en tu lista.', m_conn_pp_label_e: '«Mamá».',
        m_conn_pp_share: 'Manda el enlace con las opciones de tu celular (WhatsApp, mensajes, correo…). Si tu celular no tiene esa opción, se copia.', m_conn_pp_share_e: 'Lo mandas por WhatsApp.', m_conn_pp_copy: 'Copia el enlace de la invitación para pegarlo donde quieras.', m_conn_pp_copy_e: 'Lo pegas en un correo.',
        m_conn_pp_inv_cancel: 'Cancela esa invitación: el enlace deja de servir desde ese momento.', m_conn_pp_inv_cancel_e: 'Te equivocaste de persona y mejor creas otro enlace.',
        m_conn_pp_join: 'Abre la ventana para aceptar una invitación con un código o un enlace que te mandaron.', m_conn_pp_join_e: 'Tu amigo te mandó un código por WhatsApp.', m_conn_pp_join_go: 'Revisa el código y te dice quién te invitó, antes de aceptar.', m_conn_pp_join_go_e: 'Pegas el enlace y tocas «Continuar».',
        m_conn_pp_code: 'Aquí pegas el enlace o el código de la invitación.', m_conn_pp_code_e: 'Pegas lo que te mandaron.', m_conn_pp_accept: 'Acepta la invitación: quedan conectados y se abre el chat. Tu celular no se comparte.', m_conn_pp_accept_e: 'Tocas «Aceptar» y le escribes.',
        m_conn_pp_later: 'Cierra sin aceptar. La invitación sigue sirviendo hasta que venza.', m_conn_pp_later_e: 'No conoces a esa persona.',
        m_conn_pp_bell: 'Elige cuánto dice la pantalla de bloqueo cuando esta persona te escribe, o silénciala. Aquí también apagas «Mostrar cuándo leí».', m_conn_pp_bell_e: 'Silencias a un grupo que escribe mucho.',
        m_conn_pp_level: 'Guarda cuánto dice el aviso de esta persona: con su nombre, completo, solo un aviso o ninguno.', m_conn_pp_level_e: 'Eliges «Solo un aviso».', m_conn_pp_receipts: 'Apaga o enciende «Mostrar cuándo leí». Apagado, los demás no ven cuándo leíste y tú tampoco ves el «visto» de ellos.', m_conn_pp_receipts_e: 'No quieres que sepan cuándo leíste.',
        m_conn_pp_plus: 'Abre las cosas que puedes compartir en el chat: un evento de tu Calendario o una nota que ya compartiste con esa persona. Nunca montos.', m_conn_pp_plus_e: 'Le mandas la cena del sábado.', m_conn_pp_pick: 'Elige qué compartir. Lo que no tienes sale con candado y dice por qué; foto, archivo, ubicación y voz llegan después.', m_conn_pp_pick_e: 'Tocas «Evento».',
        m_conn_pp_card: 'Manda esa tarjeta al chat. La otra persona ve solo el título y la fecha.', m_conn_pp_card_e: 'Mandas la cena del sábado.', m_conn_pp_pick_back: 'Quita lo que estás eligiendo y vuelve a las opciones del «＋».', m_conn_pp_pick_back_e: 'Te equivocaste de opción.',
        m_conn_pp_card_open: 'Abre la ficha de esta persona: su estado (si lo deja ver), lo que se han compartido y tus opciones.', m_conn_pp_card_open_e: 'Quieres ver qué eventos se han mandado.', m_conn_pp_card_back: 'Regresa al chat o a tu bandeja, según de dónde venías.', m_conn_pp_card_back_e: 'Cierras la ficha.', m_conn_pp_card_chat: 'Te lleva al chat con esta persona.', m_conn_pp_card_chat_e: 'Quieres escribirle.',
        m_conn_pp_block: 'Bloquea a esta persona y avisa al equipo de Umbral. Dejas de recibir lo suyo y no le puedes escribir. A ella solo se le dice que ya no recibes mensajes.', m_conn_pp_block_e: 'Alguien que no conoces te escribe.', m_conn_pp_unblock: 'Desbloquea a esta persona: vuelven a poder escribirse.', m_conn_pp_unblock_e: 'Ya hicieron las paces.',
        m_conn_pp_locked: 'Ese servicio no está en tu cuenta. Aquí se ve con candado para que sepas que existe; pruébalo o contrátalo en Servicios.', m_conn_pp_locked_e: 'Tocas «Notas» y te dice cómo conseguirlas.', m_conn_pp_soon: 'Esta función todavía no está abierta. Se ve con candado para que sepas que viene.', m_conn_pp_soon_e: 'Ves «Chat entre personas · por abrir».',
    },
    en: {
        cn_f_pp: 'People', cn_f_biz: 'Businesses', cn_lv_mute: 'Muted', cn_pp_noname: 'Person without a name', cn_pp_nomsg: 'You are connected. Say hi.', cn_pp_blocked_tag: 'Blocked', cn_pp_av: 'Person',
        cn_pp_empty: 'You have no connected people yet. Invite someone: you send a link and, when they accept it, you can chat. Nobody finds you by your phone number.',
        cn_pp_people_h: 'Your people', cn_pp_invite: 'Invite a person', cn_pp_invite_d: 'Create a single-use link', cn_pp_code_btn: 'I have a code or link', cn_pp_code_d: 'To accept an invitation',
        cn_pp_soon_h: 'Chat between people', cn_pp_soon: 'It is not open yet. When it opens, you will be able to chat with the people you invite.', cn_pp_soon_row: 'Chat between people · opening soon',
        cn_pp_open_inv: 'Open invitations', cn_pp_inv_for: 'For {label}', cn_pp_inv_nolabel: 'Unnamed invitation', cn_pp_inv_until: 'Expires {when}', cn_pp_inv_cancel: 'Cancel', cn_pp_inv_cancelled: 'Invitation cancelled.',
        cn_pp_inv_h: 'Invite a person', cn_pp_inv_hint: 'You create a single-use link that lasts 24 hours. Whoever opens and accepts it will be able to chat with you. Your phone number is not shared.',
        cn_pp_inv_label: 'Who is it for? (optional)', cn_pp_inv_label_ph: 'For example: Mom', cn_pp_inv_label_note: 'Only you see this name.', cn_pp_inv_make: 'Create link',
        cn_pp_inv_done_h: 'Your link is ready', cn_pp_inv_done: 'Send it to that person. It works once and expires {when}.', cn_pp_inv_qr: 'QR code of your invitation', cn_pp_inv_qr_note: 'Or let them scan it with their camera.',
        cn_pp_inv_link: 'Invitation link', cn_pp_inv_priv: 'The other person will only see your name (for example “Ana P.”), never your phone number. If it is not used, it deletes itself.',
        cn_pp_share: 'Share', cn_pp_copy: 'Copy link', cn_pp_copied: 'Link copied.', cn_pp_copy_manual: 'Copy the link from the box.', cn_pp_share_title: 'Chat with me on Umbral',
        cn_pp_share_text: 'I invite you to chat with me on Umbral (Connect). Open this link and accept; it works once:', cn_pp_done: 'Done',
        cn_pp_join_h: 'I have a code', cn_pp_join_hint: 'Paste the link or the code you were sent here.', cn_pp_join_ph: 'Link or code', cn_pp_join_go: 'Continue',
        cn_pp_join_from: '{name} invited you to chat.', cn_pp_join_from_hint: 'If you accept, you will be able to write to each other. Your phone number is not shared and you can block whenever you want.', cn_pp_join_accept: 'Accept', cn_pp_join_later: 'Not now',
        cn_pp_join_already: 'You are already connected with this person. If you accept, their chat opens.', cn_pp_join_ok: 'Done: you are connected.', cn_pp_join_checking: 'Checking the invitation…',
        cn_pp_ph: 'Write a message', cn_pp_chat_empty: 'There are no messages yet. Write the first one.', cn_pp_back: 'Back to your conversations', cn_pp_gone: 'That conversation is no longer there.',
        cn_pp_priv: 'Messages are stored encrypted on the server. Only the two of you can see them. Never write card numbers or passwords: no money moves here.',
        cn_pp_closed: 'This person no longer receives messages through Connect.', cn_pp_iblocked: 'You blocked this person: you receive nothing from them and cannot write to them.', cn_pp_unblock: 'Unblock',
        cn_pp_open_card: 'See this person’s card', cn_pp_bell: 'Alerts for this conversation', cn_pp_bell_h: 'Alerts for this conversation',
        cn_pp_bell_hint: 'Choose how much the lock screen says when {name} writes to you. Amounts never show.',
        cn_pp_lv_name_d: '“{name} wrote to you.” (the way it starts)', cn_pp_lv_full_d: 'Plus the first words of the message.', cn_pp_lv_one_d: '“You have a new alert.”, without saying from whom.', cn_pp_lv_mute_d: 'No alerts from this person. The messages wait for you inside.',
        cn_pp_plus: 'Share in this chat', cn_pp_plus_aria: 'Share something in the chat', cn_pp_plus_hint: 'You choose what. Your amounts and finances never go out.',
        cn_pp_note_empty: 'Notes you already shared with this person show up here. Share it first from Notes.',
        cn_pp_since: 'Connected since {date}', cn_pp_card_chat: 'Go to the chat', cn_pp_status_h: 'Their status', cn_pp_status_none: 'They do not show their status.',
        cn_pp_shared_h: 'What you have shared', cn_pp_shared_d: 'Only the title and date of what was sent in this chat.', cn_pp_shared_none: 'No events or notes have been shared in this chat yet.',
        cn_pp_shared_events: 'Events', cn_pp_shared_notes: 'Notes and lists', cn_pp_media_h: 'Photos, files and voice', cn_pp_media_photo: 'Photos and videos', cn_pp_media_file: 'Files', cn_pp_media_voice: 'Voice and video messages',
        cn_pp_actions_h: 'You decide', cn_pp_card_back: 'Back',
        cn_s_pp_none: 'No results', cp_s_pp: 'People', cp_s_in_people: 'People',
        cp_block_d_p: 'You stop receiving and tell the Umbral team', cp_blk_hint_p: 'You stop receiving their messages and you can no longer write to them. That person is only told that you no longer receive messages through Connect, without saying who blocked them or why. We notify the Umbral team: your name does not show in their report list. You can unblock whenever you want.',
        cp_unblock_hint_p: 'You will receive their messages again and you will be able to write to them. The report you sent stays with the Umbral team.',
        cn_n_person: '{name} wrote to you.',
        cn_e_INVITE_INVALID: 'That invitation does not work: it was already used, it expired or it is mistyped. Ask for another one.', cn_e_OWN_INVITE: 'That invitation is yours. Send it to the other person.', cn_e_BLOCKED: 'You cannot write to a person you blocked. Unblock them first.',
        cn_e_PERSON_BLOCKED: 'This person no longer receives messages through Connect.', cn_e_PEOPLE_FULL: 'You reached the maximum of connected people.', cn_e_MAX_INVITES: 'You already have many open invitations. Cancel one or wait for them to expire.',
        cn_e_PEOPLE_OFF: 'Chat between people is not open yet.', cn_e_CODE: 'Type the code or paste the whole link.', cn_e_LABEL_LONG: 'The name is too long (40 letters at most).',
        m_conn_pp_open: 'Opens the chat with that person.', m_conn_pp_open_e: 'You want to answer your sister.', m_conn_pp_invite: 'Opens the window to invite a person: you create a single-use link (it lasts 24 hours) and send it.', m_conn_pp_invite_e: 'You want to chat with your mom inside Umbral.',
        m_conn_pp_invite_do: 'Creates the invitation link. Then you share it or show its QR to the other person.', m_conn_pp_invite_do_e: 'You type “Mom” and tap “Create link”.', m_conn_pp_label: 'Here you write who the invitation is for (up to 40 letters). Only you see it, to recognize it in your list.', m_conn_pp_label_e: '“Mom”.',
        m_conn_pp_share: 'Sends the link with your phone’s options (WhatsApp, messages, email…). If your phone has no such option, it is copied.', m_conn_pp_share_e: 'You send it by WhatsApp.', m_conn_pp_copy: 'Copies the invitation link so you can paste it anywhere.', m_conn_pp_copy_e: 'You paste it in an email.',
        m_conn_pp_inv_cancel: 'Cancels that invitation: the link stops working from that moment.', m_conn_pp_inv_cancel_e: 'You picked the wrong person and prefer to create another link.',
        m_conn_pp_join: 'Opens the window to accept an invitation with a code or link you were sent.', m_conn_pp_join_e: 'Your friend sent you a code by WhatsApp.', m_conn_pp_join_go: 'Checks the code and tells you who invited you, before you accept.', m_conn_pp_join_go_e: 'You paste the link and tap “Continue”.',
        m_conn_pp_code: 'Here you paste the invitation link or code.', m_conn_pp_code_e: 'You paste what you were sent.', m_conn_pp_accept: 'Accepts the invitation: you are connected and the chat opens. Your phone number is not shared.', m_conn_pp_accept_e: 'You tap “Accept” and write to them.',
        m_conn_pp_later: 'Closes without accepting. The invitation keeps working until it expires.', m_conn_pp_later_e: 'You do not know that person.',
        m_conn_pp_bell: 'Choose how much the lock screen says when this person writes to you, or mute them. Here you also turn off “Show when I read”.', m_conn_pp_bell_e: 'You mute someone who writes a lot.',
        m_conn_pp_level: 'Saves how much this person’s alert says: with their name, full, just an alert or none.', m_conn_pp_level_e: 'You choose “Just an alert”.', m_conn_pp_receipts: 'Turns “Show when I read” off or on. Off, others do not see when you read and you do not see their “seen” either.', m_conn_pp_receipts_e: 'You do not want them to know when you read.',
        m_conn_pp_plus: 'Opens the things you can share in the chat: an event from your Calendar or a note you already shared with that person. Never amounts.', m_conn_pp_plus_e: 'You send Saturday’s dinner.', m_conn_pp_pick: 'Choose what to share. What you do not have shows with a lock and says why; photo, file, location and voice come later.', m_conn_pp_pick_e: 'You tap “Event”.',
        m_conn_pp_card: 'Sends that card to the chat. The other person only sees the title and the date.', m_conn_pp_card_e: 'You send Saturday’s dinner.', m_conn_pp_pick_back: 'Drops what you are choosing and goes back to the “＋” options.', m_conn_pp_pick_back_e: 'You picked the wrong option.',
        m_conn_pp_card_open: 'Opens this person’s card: their status (if they show it), what you have shared and your options.', m_conn_pp_card_open_e: 'You want to see which events were sent.', m_conn_pp_card_back: 'Goes back to the chat or to your inbox, depending on where you came from.', m_conn_pp_card_back_e: 'You close the card.', m_conn_pp_card_chat: 'Takes you to the chat with this person.', m_conn_pp_card_chat_e: 'You want to write to them.',
        m_conn_pp_block: 'Blocks this person and notifies the Umbral team. You stop receiving anything from them and cannot write to them. They are only told that you no longer receive messages.', m_conn_pp_block_e: 'Someone you do not know writes to you.', m_conn_pp_unblock: 'Unblocks this person: you can write to each other again.', m_conn_pp_unblock_e: 'You made peace.',
        m_conn_pp_locked: 'That service is not in your account. It shows with a lock so you know it exists; try it or get it in Services.', m_conn_pp_locked_e: 'You tap “Notes” and it tells you how to get it.', m_conn_pp_soon: 'This feature is not open yet. It shows with a lock so you know it is coming.', m_conn_pp_soon_e: 'You see “Chat between people · opening soon”.',
    },
};

const PEOPLE_COLORS = ['#7C4DCC', '#2A62C9', '#1F7A4D', '#C43A3F', '#C0467A', '#4A5A8A']; // todos con letra blanca legible
const PP_LEVELS = ['name', 'full', 'one', 'mute'];
const PP_PERMANENT = ['EMPTY', 'TOO_LONG', 'CARD', 'DAY_LIMIT', 'BAD_CARD', 'NOT_SHARED', 'NO_SERVICE', 'BLOCKED', 'PERSON_BLOCKED']; // el servidor lo rechazó: reintentar igual no sirve
const LABEL_MAX = 40;
const QR_SRC = '/vendor/qrcode/qrcode.min.js';

window.MiConnPeople = function MiConnPeople(H, X) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const C = () => X.C();
    const ui = X.ui; const ICON = ui.ICON;
    const TEXT_MAX = X.TEXT_MAX;
    const fresh = () => ({ people: [], invites: [], on: false, receipts: true, cur: 0, chat: null, drafts: {}, outbox: {}, share: null, busy: false, inv: null, join: null, card: null });
    let P = fresh();
    let qrLib = null; // la biblioteca del QR se baja solo cuando alguien crea una invitación (y se queda para las siguientes)

    // ---- lo que llega con la bandeja ----
    function setInbox(out) {
        P.people = Array.isArray(out && out.people) ? out.people : [];
        P.invites = Array.isArray(out && out.peopleInvites) ? out.peopleInvites : [];
        P.on = !!(out && out.peopleOn);
        if (out && typeof out.receipts === 'boolean') P.receipts = out.receipts;
    }
    const on = () => P.on;
    const lookOf = (id, name) => (X.look ? X.look('person', id, name) : { name: name || '', color: '', bg: '', pin: false, muted: false, nick: '' });
    const personOf = (id) => P.people.find((p) => p.id === Number(id)) || null;
    const shownName = (p) => lookOf(p.id, p.name || T('cn_pp_noname')).name || T('cn_pp_noname');
    const unread = () => P.people.reduce((s, p) => s + (p.iBlocked || p.level === 'mute' || lookOf(p.id, '').muted ? 0 : Number(p.unread) || 0), 0);
    const badge = (n, muted) => (n ? `<span class="mi-badge cn-badge${muted ? ' cn-badge-mute' : ''}" aria-label="${esc(T(n === 1 ? 'cn_unread1' : 'cn_unread', { n }))}">${n > 99 ? '99+' : n}</span>` : '');

    // ---- las filas de la bandeja ----
    const colorOf = (id) => PEOPLE_COLORS[Math.abs(Number(id) || 0) % PEOPLE_COLORS.length];
    const initialOf = (name) => { const ch = Array.from(String(name || '').trim())[0]; return ch ? ch.toUpperCase() : '?'; };
    const avatar = (id, name) => `<span class="cn-logo cpp-av" style="--c:${colorOf(id)};--k:#ffffff" aria-hidden="true">${esc(initialOf(name))}</span>`;
    const stateDot = (st) => (st && st.state ? `<i class="cpp-dot st-${esc(String(st.state).replace(/[^a-z]/g, ''))}" role="img" aria-label="${esc(T(`cp_st_${st.state}`))}" title="${esc(T(`cp_st_${st.state}`))}"></i>` : '');
    function lastLine(p) {
        const l = p.last; if (!l) return T('cn_pp_nomsg');
        const body = l.card ? T(l.card === 'note' ? 'cn_sp_last_note' : 'cn_sp_last_event', { title: l.cardTitle || '' }) : (l.text || '');
        return `${l.mine ? T('cn_you') : ''}${body}`;
    }
    function row(p) {
        const lk = lookOf(p.id, p.name || T('cn_pp_noname')); const un = Number(p.unread) || 0; const muted = p.level === 'mute' || lk.muted;
        const aria = un ? `, ${T(un === 1 ? 'cn_unread1' : 'cn_unread', { n: un })}` : '';
        const pf = X.pf ? X.pf() : null; const acc = pf ? pf.accStyle(lk.color) : '';
        return `<button type="button" class="cn-row${un ? ' unread' : ''}${lk.color ? ' cn-colored' : ''}"${acc ? ` style="${acc}"` : ''} data-act="conn-pp-open" data-id="${Number(p.id)}" aria-label="${esc(`${lk.name || T('cn_pp_noname')}${aria}`)}">${avatar(p.id, lk.name)}
            <span class="cn-rt"><b class="cn-sp-name"><span class="cn-sp-n">${esc(lk.name || T('cn_pp_noname'))}</span>${p.iBlocked ? `<span class="cn-kd">${esc(T('cn_pp_blocked_tag'))}</span>` : stateDot(p.status)}</b><small>${esc(lastLine(p))}</small></span>
            <span class="cn-meta"><span>${esc(p.at && p.last ? X.fmtShort(p.at) : '')}</span><span class="cp-icos">${lk.pin && pf ? pf.rowIcons({ pin: true, muted: false }) : ''}${muted ? `<span class="cn-muted-ico" aria-label="${esc(T('cn_sp_lv_mute'))}">${ICON.BELL_OFF}</span>` : ''}${badge(p.iBlocked ? 0 : un, muted)}</span></span></button>`;
    }
    // Las que se mezclan en «Todo»: las conexiones que ya tienen mensajes
    const mixRows = () => (P.on ? P.people.filter((p) => p.last).map((p) => ({ at: p.at || '', pin: lookOf(p.id, '').pin, html: row(p) })) : []);
    const fmtUntil = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(H.locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
    function lockedCard() {
        return `<section class="mi-card cn-sp-lock"><div class="cn-sp-lockh"><span class="cn-lockico">${ICON.LOCK}</span><b>${esc(T('cn_pp_soon_h'))}</b><span class="cn-soontag">${esc(T('cn_soon'))}</span></div><p class="mi-muted" style="margin:0">${esc(T('cn_pp_soon'))}</p></section>`;
    }
    function inviteRow(i) {
        const label = i.label ? T('cn_pp_inv_for', { label: i.label }) : T('cn_pp_inv_nolabel');
        return `<div class="cn-row cpp-inv"><span class="cn-logo cpp-av cn-gray" aria-hidden="true">${ICON.PLUS}</span><span class="cn-rt"><b>${esc(label)}</b><small>${esc(T('cn_pp_inv_until', { when: fmtUntil(i.expiresAt) }))}</small></span><button type="button" class="mi-btn ghost cpp-small" data-act="conn-pp-inv-cancel" data-id="${Number(i.id)}">${esc(T('cn_pp_inv_cancel'))}</button></div>`;
    }
    // El filtro «Personas»: invitar y tener un código arriba (un botón principal), las invitaciones abiertas y la lista
    function listBody() {
        if (!P.on) return lockedCard();
        const acts = `<section class="mi-card cpp-acts"><button type="button" class="mi-btn block" data-act="conn-pp-invite">${ICON.PLUS}<span>${esc(T('cn_pp_invite'))}</span></button><button type="button" class="mi-btn ghost block" data-act="conn-pp-join">${esc(T('cn_pp_code_btn'))}</button></section>`;
        const inv = P.invites.length ? `<h2 class="cn-sec">${esc(T('cn_pp_open_inv'))}</h2><section class="mi-card cn-list" aria-label="${esc(T('cn_pp_open_inv'))}">${P.invites.map(inviteRow).join('')}</section>` : '';
        if (!P.people.length) return `${acts}${inv}<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('cn_pp_empty'))}</p></section>`;
        const sorted = P.people.slice().sort((a, b) => { const pa = lookOf(a.id, '').pin; const pb = lookOf(b.id, '').pin; return pa !== pb ? (pa ? -1 : 1) : (a.at < b.at ? 1 : a.at > b.at ? -1 : 0); });
        return `${acts}${inv}<h2 class="cn-sec">${esc(T('cn_pp_people_h'))}</h2><section class="mi-card cn-list" aria-label="${esc(T('cn_pp_people_h'))}">${sorted.map(row).join('')}</section>`;
    }
    const chip = () => { const n = unread(); return `${esc(T('cn_f_pp'))}${n ? `<span class="mi-badge cn-badge" aria-label="${esc(T(n === 1 ? 'cn_unread1' : 'cn_unread', { n }))}">${n > 99 ? '99+' : n}</span>` : ''}${P.on ? '' : `<span class="cn-lockmini">${ICON.LOCK}</span>`}`; };

    // ---- la hoja «＋» de la bandeja: «Con una persona» ----
    function newSheetBlock() {
        const h = `<h3 class="cn-sheet-h">${esc(T('cn_sheet_people'))}</h3>`;
        if (!P.on) return `${h}<div class="cn-row cn-soon" aria-disabled="true"><span class="cn-logo cn-sp-av cn-gray" aria-hidden="true">${ICON.PEOPLE}</span><span class="cn-rt"><b>${esc(T('cn_pp_soon_h'))}</b><small>${esc(T('cn_pp_soon_row'))}</small></span><span class="cn-lockico">${ICON.LOCK}</span><span class="cn-soontag">${esc(T('cn_soon'))}</span></div>`;
        return `${h}<div class="cn-list"><button type="button" class="cn-row" data-act="conn-pp-invite"><span class="cn-logo cn-sp-av" style="--c:#0F8A7A;--k:#ffffff" aria-hidden="true">${ICON.PLUS}</span><span class="cn-rt"><b>${esc(T('cn_pp_invite'))}</b><small>${esc(T('cn_pp_invite_d'))}</small></span></button>
            <button type="button" class="cn-row" data-act="conn-pp-join"><span class="cn-logo cn-sp-av cn-gray" aria-hidden="true">${ICON.PEOPLE}</span><span class="cn-rt"><b>${esc(T('cn_pp_code_btn'))}</b><small>${esc(T('cn_pp_code_d'))}</small></span></button></div>`;
    }

    // ---- abrir y cerrar una conversación ----
    function closeChat() { P.cur = 0; P.chat = null; P.share = null; P.card = null; }
    function gone(e) {
        if (!e || !(e.code === 'NOT_FOUND' || e.code === 'PEOPLE_OFF')) return false;
        H.toast(T(e.code === 'PEOPLE_OFF' ? 'cn_e_PEOPLE_OFF' : 'cn_pp_gone')); X.toInbox(); return true;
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
    function syncRow(person) { // la fila de la bandeja se pone al día con lo que dijo el servidor
        if (!person) return;
        const i = P.people.findIndex((x) => x.id === person.id);
        if (i >= 0) P.people[i] = { ...P.people[i], ...person }; else P.people.unshift(person);
    }
    async function openPerson(id) {
        const pid = Number(id); if (!pid) return;
        const c = C(); const seq = ++c.seq; const p0 = personOf(pid);
        c.screen = 'person'; c.cur = 0; c.chat = null; c.ann = null; S.modal = null;
        if (X.closeOthers) X.closeOthers('person');
        P.cur = pid; P.share = null; P.card = null;
        P.chat = { person: p0 ? { ...p0 } : { id: pid, name: '', closed: false, iBlocked: false, status: null }, messages: [], hasMore: false, loaded: false, loading: true, error: '', olderBusy: false, notify: { level: (p0 && p0.level) || 'name', custom: !!(p0 && p0.level) } };
        H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/connect/people/${pid}`);
            if (seq !== c.seq || P.cur !== pid || !P.chat) return;
            P.chat.person = out.person || P.chat.person; P.chat.notify = out.notify || P.chat.notify; P.receipts = out.receipts !== false;
            P.chat.hasMore = !!out.hasMore; P.chat.loaded = true; P.chat.loading = false; P.chat.messages = []; addMessages(out.messages);
            syncRow({ ...(P.chat.person || {}), unread: 0 }); X.syncUnread();
        } catch (e) {
            if (seq !== c.seq || P.cur !== pid || !P.chat) return;
            P.chat.loading = false;
            if (gone(e)) return;
            if (X.bad(e, true)) return;
            P.chat.error = X.err(e);
        }
        if (S.view === 'connect' && c.screen === 'person') { H.render(); scrollBottom(); }
    }

    // ---- los mensajes ----
    function msgHtml(m) {
        const mine = !!m.mine;
        const body = `${m.card ? ui.cardHtml(m.card, { scope: 'person', id: m.id, mine, act: 'conn-pp-reply', chat: P.cur }) : ''}${m.text ? `<div class="cn-b-t">${esc(m.text)}</div>` : ''}`;
        return `<div class="cn-m ${mine ? 'me' : 'biz'}" data-mid="${Number(m.id)}"><div class="cn-b${m.card ? ' cn-hascard' : ''}">${body}</div><small>${esc(X.fmtClock(m.at))}${mine ? ui.tickHtml(m.tick) : ''}</small></div>`;
    }
    function outHtml(o) {
        const failed = o.state === 'failed';
        return `<div class="cn-m me pending${failed ? ' failed' : ''}"><div class="cn-b"><div class="cn-b-t">${esc(o.text)}</div></div><small>${esc(failed ? T('cn_failed') : T('cn_sending'))}${failed ? ` · <button type="button" class="cn-link" data-act="conn-pp-retry" data-key="${esc(o.key)}">${esc(T('cn_msg_retry'))}</button> · <button type="button" class="cn-link" data-act="conn-pp-drop" data-key="${esc(o.key)}">${esc(T('cn_msg_drop'))}</button>` : ''}</small></div>`;
    }
    function msgsHtml() {
        const ch = P.chat; if (!ch) return '';
        if (ch.loading && !ch.loaded) return `<p class="mi-muted cn-note" role="status">${esc(T('cn_loading'))}</p>`;
        if (ch.error && !ch.loaded) return `<div class="cn-note"><p class="mi-empty">${esc(ch.error)}</p><button type="button" class="mi-btn" data-act="conn-reload">${esc(T('cn_retry'))}</button></div>`;
        const out = P.outbox[P.cur] || [];
        let html = ch.hasMore ? `<button type="button" class="mi-btn ghost cn-older" data-act="conn-pp-older"${ch.olderBusy ? ' disabled' : ''}>${esc(ch.olderBusy ? T('cn_loading') : T('cn_older'))}</button>` : `<p class="mi-muted cn-note">${esc(T('cn_pp_priv'))}</p>`;
        if (!ch.messages.length && !out.length) html += `<p class="mi-muted cn-note">${esc(T('cn_pp_chat_empty'))}</p>`;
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
    const setBar = () => { const t = document.querySelector('.mi-top'); const h = t ? Math.round(t.getBoundingClientRect().height + (parseFloat(getComputedStyle(t).top) || 0)) : 0; if (h > 0) document.documentElement.style.setProperty('--cn-bar', `${h}px`); };
    window.addEventListener('resize', setBar);
    function statusLine(p) {
        const st = p && p.status; if (!st || !st.state) return '';
        const label = T(`cp_st_${st.state}`);
        return `<small class="mi-muted cpp-st">${stateDot(st)}<span>${esc(label)}</span></small>`;
    }
    function composerHtml(p, draft) {
        if (p.iBlocked) return `<div class="cn-comp"><p class="cn-locked" role="note">${esc(T('cn_pp_iblocked'))}</p><button type="button" class="mi-btn block" data-act="conn-pp-unblock">${esc(T('cn_pp_unblock'))}</button></div>`;
        if (p.closed) return `<div class="cn-comp"><p class="cn-locked" role="note">${esc(T('cn_pp_closed'))}</p></div>`;
        return `<div class="cn-comp"><div class="cn-comp-row"><button type="button" class="mi-icon-btn cn-plusbtn" data-act="conn-pp-plus" aria-label="${esc(T('cn_pp_plus_aria'))}" title="${esc(T('cn_pp_plus'))}">${ICON.PLUS}</button>
            <textarea id="mi-conn-pp-text" class="cn-ta" data-act="conn-pp-compose" rows="1" maxlength="${TEXT_MAX}" placeholder="${esc(T('cn_pp_ph'))}" aria-label="${esc(T('cn_pp_ph'))}">${esc(draft)}</textarea>
            <button type="button" class="mi-btn cn-send" id="mi-conn-pp-send" data-act="conn-pp-send"${draft.trim() ? '' : ' disabled'}>${esc(T('cn_send'))}</button></div>
            <small class="mi-muted cn-count" id="mi-conn-pp-count">${esc(T('cn_count', { n: Array.from(draft).length, max: TEXT_MAX }))}</small></div>`;
    }
    function view() {
        setBar();
        const ch = P.chat || { person: { id: P.cur, name: '', closed: false, iBlocked: false, status: null }, notify: { level: 'name' } }; const pid = P.cur; const p = ch.person || {};
        const draft = P.drafts[pid] || ''; const muted = ch.notify && ch.notify.level === 'mute';
        const lk = lookOf(pid, p.name || T('cn_pp_noname')); const pf = X.pf ? X.pf() : null; const acc = pf ? pf.accStyle(lk.color) : '';
        return `<main class="mi-main cn cn-chat cn-spchat cn-ppchat${pf ? pf.bgClass(lk.bg) : ''}"${acc ? ` style="${acc}"` : ''}><div class="cn-top"><div class="cn-head"><button type="button" class="mi-icon-btn cn-backbtn" data-act="conn-back" aria-label="${esc(T('cn_pp_back'))}">${ICON.BACK}</button>
            <button type="button" class="cn-headbtn" data-act="conn-pp-card" aria-label="${esc(`${lk.name || T('cn_pp_noname')}. ${T('cn_pp_open_card')}`)}">${avatar(pid, lk.name)}</button><div class="cn-headt"><h1><button type="button" class="cn-headname" data-act="conn-pp-card">${esc(lk.name || T('cn_pp_noname'))}</button></h1>${statusLine(p)}</div>
            ${pf ? pf.headBtn('person') : ''}<button type="button" class="mi-icon-btn cn-bellbtn" data-act="conn-pp-bell" aria-label="${esc(T('cn_pp_bell'))}" title="${esc(T('cn_pp_bell'))}">${muted ? ICON.BELL_OFF : ICON.BELL}</button></div></div>
            <div id="mi-conn-msgs" class="cn-msgs" role="log" aria-live="polite" aria-relevant="additions">${msgsHtml()}</div>${composerHtml(p, draft)}</main>`;
    }

    // ---- mandar texto (con reintento) ----
    const composer = () => document.getElementById('mi-conn-pp-text');
    function syncComposer() {
        const ta = composer(); if (!ta) return;
        const text = ta.value; ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; ta.style.overflowY = ta.scrollHeight > 120 ? 'auto' : 'hidden';
        const btn = document.getElementById('mi-conn-pp-send'); if (btn) btn.disabled = !text.trim();
        const cnt = document.getElementById('mi-conn-pp-count'); if (cnt) cnt.textContent = T('cn_count', { n: Array.from(text).length, max: TEXT_MAX });
    }
    const dropOut = (id, item) => { const list = P.outbox[id] || []; const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); };
    function touchRow(id, m) { const r = personOf(id); if (r && m) { r.last = { mine: true, text: m.text || '', card: m.card ? m.card.kind : '', cardTitle: m.card ? m.card.title || '' : '', at: m.at }; r.at = m.at; } }
    // La otra persona (o ella misma) cerró la conversación: el cuadro de escribir se cambia por el aviso
    function sealChat(code) {
        if (!P.chat || !P.chat.person) return;
        if (code === 'PERSON_BLOCKED') P.chat.person.closed = true; else P.chat.person.iBlocked = true;
        syncRow(P.chat.person); if (S.view === 'connect' && C().screen === 'person') H.render();
    }
    async function post(id, item) {
        item.state = 'sending'; if (P.cur === id) patchMsgs(true);
        try {
            const out = await H.api('POST', `/connect/people/${id}`, { text: item.text, key: item.key });
            dropOut(id, item);
            if (P.cur === id && P.chat) { addMessages([out.message]); patchMsgs(true); }
            touchRow(id, out.message);
        } catch (e) {
            if (e && (e.code === 'NOT_FOUND' || e.code === 'PEOPLE_OFF')) { dropOut(id, item); gone(e); return; }
            if (e && (PP_PERMANENT.includes(e.code) || X.GONE.includes(e.code))) {
                dropOut(id, item);
                if (e.code === 'BLOCKED' || e.code === 'PERSON_BLOCKED') { sealChat(e.code); X.bad(e); return; }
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
        if (C().screen !== 'person' || !P.chat || !P.cur || P.chat.person.closed || P.chat.person.iBlocked) return;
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
        try { const out = await H.api('GET', `/connect/people/${id}?before=${first}`); if (P.cur !== id || !P.chat) return; addMessages(out.messages); ch.hasMore = !!out.hasMore; } catch (e) { if (!gone(e)) X.bad(e); } finally { ch.olderBusy = false; }
        if (P.cur === id && S.view === 'connect') { patchMsgs(false); window.scrollTo(0, y0 + (document.documentElement.scrollHeight - h0)); }
    }
    // Mientras se mira: se vuelve a pedir lo último (así llegan los mensajes nuevos Y se actualizan las palomitas y el estado de la persona)
    async function poll() {
        if (!P.chat || !P.chat.loaded || !P.cur) return;
        const id = P.cur;
        try {
            const out = await H.api('GET', `/connect/people/${id}`);
            if (P.cur !== id || C().screen !== 'person' || !P.chat) return;
            const sig = (list) => list.map((m) => `${m.id}:${m.tick || ''}:${m.card && m.card.reply ? `${m.card.reply.yes}.${m.card.reply.no}.${m.card.reply.mine}` : ''}`).join(',');
            const before = sig(P.chat.messages.slice(-(out.messages || []).length));
            const was = `${P.chat.person.closed}|${P.chat.person.iBlocked}|${P.chat.person.status ? P.chat.person.status.state : ''}`;
            P.chat.person = out.person || P.chat.person; P.receipts = out.receipts !== false;
            addMessages(out.messages);
            const now = `${P.chat.person.closed}|${P.chat.person.iBlocked}|${P.chat.person.status ? P.chat.person.status.state : ''}`;
            if (was !== now) { syncRow(P.chat.person); H.render(); return; }
            if (sig(P.chat.messages.slice(-(out.messages || []).length)) !== before || P.chat.messages.length !== (out.messages || []).length) patchMsgs(false);
        } catch (e) { if (!gone(e)) X.bad(e, true); }
    }

    // ---- la campana de esta conversación ----
    function bellModal() {
        const p = (P.chat && P.chat.person) || {}; const name = lookOf(P.cur, p.name || T('cn_pp_noname')).name || T('cn_pp_noname');
        const cur = (P.chat && P.chat.notify && P.chat.notify.level) || 'name';
        const rows = PP_LEVELS.map((lv) => `<button type="button" role="radio" class="cn-level${cur === lv ? ' on' : ''}" aria-checked="${cur === lv ? 'true' : 'false'}" data-act="conn-pp-level" data-level="${lv}"><span class="cn-radio" aria-hidden="true"></span><span class="cn-rt"><b>${esc(T(`cn_sp_lv_${lv}`))}</b><small>${esc(T(`cn_pp_lv_${lv}_d`, { name }))}</small></span></button>`).join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-label="${esc(T('cn_pp_bell_h'))}"><h2>${esc(T('cn_pp_bell_h'))}</h2>
            <p class="mi-muted" style="margin:0">${esc(T('cn_pp_bell_hint', { name }))}</p><div class="cn-levels" role="radiogroup" aria-label="${esc(T('cn_pp_bell_h'))}">${rows}</div>
            <button type="button" role="switch" class="cn-switch${P.receipts ? ' on' : ''}" aria-checked="${P.receipts ? 'true' : 'false'}" data-act="conn-pp-receipts"><span class="cn-rt"><b>${esc(T('cn_sp_receipts'))}</b><small>${esc(T('cn_sp_receipts_d'))}</small></span><span class="cn-sw" aria-hidden="true"></span><span class="cn-swt">${esc(T(P.receipts ? 'cn_sp_on' : 'cn_sp_off'))}</span></button>
            <p class="mi-muted cn-priv" style="text-align:left">${esc(T('cn_bell_foot'))}</p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }
    async function setLevel(level) {
        const id = P.cur; if (!id || !P.chat || !PP_LEVELS.includes(level)) return;
        try {
            const out = await H.api('PUT', `/connect/people/${id}/notify`, { level });
            if (P.chat && P.cur === id) P.chat.notify = (out && out.notify) || { level, custom: true };
            const r = personOf(id); if (r) r.level = level; X.syncUnread();
            S.modal = null; H.render(); H.toast(T('cn_sp_saved'));
        } catch (e) { if (!gone(e)) X.bad(e); }
    }
    async function setReceipts() {
        const next = !P.receipts;
        try { const out = await H.api('PUT', '/connect/people/receipts', { receipts: next }); P.receipts = out && typeof out.receipts === 'boolean' ? out.receipts : next; H.render(); H.toast(T('cn_sp_saved')); } catch (e) { X.bad(e); }
    }

    // ---- el «＋» del chat: tarjetas de un evento o de una nota ----
    const localToday = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
    async function openShare() {
        P.share = { step: 'pick', loading: true, data: null, error: '' };
        S.modal = { type: 'conn-pp-share' }; H.render();
        const id = P.cur;
        try {
            const out = await H.api('GET', `/connect/people/${id}/share?today=${encodeURIComponent(localToday())}`);
            if (!P.share || P.cur !== id) return;
            P.share.data = out; P.share.loading = false;
        } catch (e) { if (P.share) { P.share.loading = false; P.share.error = X.err(e); } if (gone(e)) { S.modal = null; return; } }
        if (S.modal && S.modal.type === 'conn-pp-share') H.render();
    }
    function soonOpt(icon, label) { return `<div class="cn-opt soon" aria-disabled="true"><span class="cn-opt-i">${icon}</span><b>${esc(label)}</b><small>${esc(T('cn_soon'))}</small><span class="cn-lockmini">${ICON.LOCK}</span></div>`; }
    function shareModal() {
        const sh = P.share || { step: 'pick', loading: false, data: null }; const d = sh.data || {};
        const calOn = ui.svcOn('calendar') && d.eventsOn !== false; const noteOn = ui.svcOn('notes') && d.notesOn !== false;
        const head = (title, hint, back) => `<div class="cn-sheet-top">${back ? `<button type="button" class="mi-icon-btn" data-act="conn-pp-pick-back" aria-label="${esc(T('cn_sp_pick_back'))}">${ICON.BACK}</button>` : ''}<div><h2>${esc(title)}</h2>${hint ? `<p class="mi-muted" style="margin:0">${esc(hint)}</p>` : ''}</div></div>`;
        let body;
        if (sh.step === 'event') {
            const list = (d.events || []).map((e) => `<button type="button" class="cn-row" data-act="conn-pp-card-send" data-kind="event" data-id="${Number(e.id)}"><span class="cn-card-ico" aria-hidden="true">${ICON.CAL}</span><span class="cn-rt"><b>${esc(e.title || '')}</b><small>${esc([ui.dayLabel(e.day), e.startTime].filter(Boolean).join(' · '))}</small></span></button>`).join('');
            body = `${head(T('cn_sp_ev_h'), '', true)}${sh.loading ? `<p class="mi-muted">${esc(T('cn_sp_load'))}</p>` : list ? `<div class="cn-list">${list}</div>` : `<p class="mi-muted">${esc(T('cn_sp_ev_empty'))}</p>`}`;
        } else if (sh.step === 'note') {
            const list = (d.notes || []).map((n) => `<button type="button" class="cn-row" data-act="conn-pp-card-send" data-kind="note" data-id="${Number(n.id)}"><span class="cn-card-ico" aria-hidden="true">${ICON.NOTE}</span><span class="cn-rt"><b>${esc(n.title || '')}</b></span></button>`).join('');
            body = `${head(T('cn_sp_note_h'), '', true)}${sh.loading ? `<p class="mi-muted">${esc(T('cn_sp_load'))}</p>` : list ? `<div class="cn-list">${list}</div>` : `<p class="mi-muted">${esc(T('cn_pp_note_empty'))}</p><button type="button" class="mi-btn" data-act="nt-open">${esc(T('cn_sp_note_go'))}</button>`}`;
        } else {
            const opt = (isOn, svc, icon, label, sub, step) => (isOn
                ? `<button type="button" class="cn-opt" data-act="conn-pp-pick" data-step="${step}"><span class="cn-opt-i">${icon}</span><b>${esc(label)}</b><small>${esc(sub)}</small></button>`
                : `<button type="button" class="cn-opt soon" data-act="conn-pp-locked" data-svc="${svc}" aria-label="${esc(`${label}. ${T(`cn_sp_lock_${svc}`)}`)}"><span class="cn-opt-i">${icon}</span><b>${esc(label)}</b><small>${esc(T(`cn_sp_lock_${svc}`).split('.')[0])}</small><span class="cn-lockmini">${ICON.LOCK}</span></button>`);
            body = `${head(T('cn_pp_plus'), T('cn_pp_plus_hint'), false)}<div class="cn-opts">${opt(calOn, 'calendar', ICON.CAL, T('cn_sp_pick_event'), T('cn_sp_pick_event_d'), 'event')}${opt(noteOn, 'notes', ICON.NOTE, T('cn_sp_pick_note'), T('cn_sp_pick_note_d'), 'note')}${soonOpt(ICON.IMAGE, T('cn_sp_pick_photo'))}${soonOpt(ICON.FILE, T('cn_sp_pick_file'))}${soonOpt(ICON.PIN, T('cn_sp_pick_place'))}${soonOpt(ICON.MIC, T('cn_sp_pick_voice'))}</div>`;
        }
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cn_pp_plus'))}">${body}${sh.error ? `<p class="mi-empty">${esc(sh.error)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }
    async function sendCard(kind, id) {
        const pid = P.cur; if (!pid || P.busy) return;
        P.busy = true;
        try {
            const out = await H.api('POST', `/connect/people/${pid}`, { card: { kind, id: Number(id) }, key: X.newKey() });
            S.modal = null; P.share = null; H.render();
            if (P.cur === pid && P.chat) { addMessages([out.message]); patchMsgs(true); }
            touchRow(pid, out.message);
        } catch (e) { if (e && (e.code === 'BLOCKED' || e.code === 'PERSON_BLOCKED')) { S.modal = null; P.share = null; sealChat(e.code); X.bad(e); } else if (!gone(e)) X.bad(e); } finally { P.busy = false; }
    }

    // ---- invitar: el enlace de un solo uso ----
    const inviteUrl = (code) => `${location.origin}/mi#persona=${code}`;
    function openInvite() {
        P.inv = { step: 'form', label: '', busy: false, code: '', url: '', expiresAt: '', qr: '', error: '' };
        S.modal = { type: 'conn-pp-invite' }; H.render();
    }
    function loadQr() {
        if (window.QRCode) return Promise.resolve(window.QRCode);
        if (qrLib) return qrLib;
        qrLib = new Promise((ok, no) => {
            const s = document.createElement('script'); s.src = QR_SRC; s.async = true;
            s.onload = () => (window.QRCode ? ok(window.QRCode) : no(new Error('qr')));
            s.onerror = () => { qrLib = null; no(new Error('qr')); };
            document.head.appendChild(s);
        });
        return qrLib;
    }
    async function drawQr(url) {
        try {
            const lib = await loadQr(); const data = await lib.toDataURL(url, { width: 192, margin: 1, errorCorrectionLevel: 'M' });
            if (!P.inv || P.inv.url !== url) return;
            P.inv.qr = data; const img = document.getElementById('cn-pp-qr'); if (img) { img.src = data; img.hidden = false; }
        } catch { /* sin QR (sin internet o bloqueado): el enlace y «Compartir» siguen sirviendo */ }
    }
    async function makeInvite() {
        const d = P.inv; if (!d || d.busy) return;
        const label = d.label.replace(/\s+/g, ' ').trim();
        if (Array.from(label).length > LABEL_MAX) { H.toast(T('cn_e_LABEL_LONG')); return; }
        d.busy = true; d.error = ''; H.render();
        try {
            const out = await H.api('POST', '/connect/people/invites', label ? { label } : {});
            if (!P.inv) return;
            P.invites = Array.isArray(out.invites) ? out.invites : P.invites;
            d.step = 'done'; d.busy = false; d.code = out.code || ''; d.url = inviteUrl(d.code); d.expiresAt = (out.invite && out.invite.expiresAt) || '';
            H.render(); drawQr(d.url);
        } catch (e) { d.busy = false; if (e && e.code === 'PEOPLE_OFF') { S.modal = null; P.inv = null; X.bad(e); H.reloadMe(); return; } d.error = X.err(e); X.bad(e, true); if (S.modal && S.modal.type === 'conn-pp-invite') H.render(); }
    }
    function inviteModal() {
        const d = P.inv || { step: 'form', label: '', busy: false, error: '' };
        let body;
        if (d.step === 'done') {
            body = `<h2>${esc(T('cn_pp_inv_done_h'))}</h2><p style="margin:0">${esc(T('cn_pp_inv_done', { when: fmtUntil(d.expiresAt).replace(/\.$/, '') }))}</p>
                <div class="cpp-qrbox"><img id="cn-pp-qr" class="cpp-qr" width="192" height="192" alt="${esc(T('cn_pp_inv_qr'))}"${d.qr ? ` src="${esc(d.qr)}"` : ' hidden'}><small class="mi-muted">${esc(T('cn_pp_inv_qr_note'))}</small></div>
                <label class="cp-lab" for="cn-pp-link">${esc(T('cn_pp_inv_link'))}</label><input id="cn-pp-link" class="cp-input cpp-linkbox" type="text" readonly value="${esc(d.url)}" data-act="conn-pp-link">
                <button type="button" class="mi-btn block" data-act="conn-pp-share">${esc(T('cn_pp_share'))}</button><button type="button" class="mi-btn ghost block" data-act="conn-pp-copy">${esc(T('cn_pp_copy'))}</button>
                <p class="mi-muted cn-priv" style="text-align:left">${esc(T('cn_pp_inv_priv'))}</p><div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('cn_pp_done'))}</button></div>`;
        } else {
            body = `<h2>${esc(T('cn_pp_inv_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cn_pp_inv_hint'))}</p>
                <label class="cp-lab" for="cn-pp-label">${esc(T('cn_pp_inv_label'))}</label><input id="cn-pp-label" class="cp-input" type="text" maxlength="${LABEL_MAX}" autocomplete="off" data-act="conn-pp-label" placeholder="${esc(T('cn_pp_inv_label_ph'))}" value="${esc(d.label)}"><small class="mi-muted">${esc(T('cn_pp_inv_label_note'))}</small>
                ${d.error ? `<p class="mi-empty" role="alert">${esc(d.error)}</p>` : ''}
                <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button><button type="button" class="mi-btn" data-act="conn-pp-invite-do"${d.busy ? ' disabled' : ''}>${esc(T('cn_pp_inv_make'))}</button></div>`;
        }
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet cp-sheet" role="dialog" aria-modal="true" aria-label="${esc(T(d.step === 'done' ? 'cn_pp_inv_done_h' : 'cn_pp_inv_h'))}">${body}</div></div>`;
    }
    async function copyLink(url) {
        try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); return true; } } catch { /* se prueba el otro camino */ }
        try { const el = document.getElementById('cn-pp-link'); if (!el) return false; el.focus(); el.select(); return !!document.execCommand('copy'); } catch { return false; }
    }
    async function shareLink() {
        const d = P.inv; if (!d || !d.url) return;
        if (typeof navigator.share === 'function') {
            try { await navigator.share({ title: T('cn_pp_share_title'), text: T('cn_pp_share_text'), url: d.url }); return; } catch (e) { if (e && e.name === 'AbortError') return; /* cualquier otro motivo: se copia el enlace */ }
        }
        if (await copyLink(d.url)) H.toast(T('cn_pp_copied')); else { const el = document.getElementById('cn-pp-link'); if (el) { el.focus(); el.select(); } H.toast(T('cn_pp_copy_manual')); }
    }
    async function cancelInvite(id) {
        try { const out = await H.api('DELETE', `/connect/people/invites/${Number(id)}`); P.invites = Array.isArray(out.invites) ? out.invites : P.invites.filter((i) => i.id !== Number(id)); H.render(); H.toast(T('cn_pp_inv_cancelled')); } catch (e) { if (e && e.code === 'NOT_FOUND') { P.invites = P.invites.filter((i) => i.id !== Number(id)); H.render(); return; } X.bad(e); }
    }

    // ---- aceptar una invitación (con el código pegado o con el enlace que se abrió) ----
    const codeFrom = (raw) => { const t = String(raw || '').trim(); const m = /#persona=([A-Za-z0-9-]{4,40})/.exec(t); return m ? m[1] : t.replace(/[^A-Za-z0-9-]/g, ''); };
    function openJoin(code) {
        P.join = { step: code ? 'checking' : 'enter', raw: code || '', code: code || '', from: '', already: false, busy: false, error: '' };
        S.modal = { type: 'conn-pp-join' }; H.render();
        if (code) preview(code);
    }
    async function preview(code) {
        const j = P.join; if (!j) return;
        j.busy = true; j.error = ''; j.step = 'checking'; H.render();
        try {
            const out = await H.api('POST', '/connect/people/invite/preview', { code });
            if (P.join !== j) return;
            j.from = (out && out.from) || ''; j.already = !!(out && out.already); j.code = code; j.step = 'confirm'; j.busy = false;
        } catch (e) {
            if (P.join !== j) return;
            j.busy = false; j.step = 'enter'; j.error = X.err(e);
            if (e && (e.code === 'PEOPLE_OFF' || e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN' || X.GONE.includes(e.code))) { S.modal = null; P.join = null; X.bad(e); return; }
        }
        if (S.modal && S.modal.type === 'conn-pp-join') H.render();
    }
    function joinModal() {
        const j = P.join || { step: 'enter', raw: '', error: '', busy: false };
        let body;
        if (j.step === 'checking') body = `<h2>${esc(T('cn_pp_join_h'))}</h2><p class="mi-muted" role="status" style="margin:0">${esc(T('cn_pp_join_checking'))}</p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div>`;
        else if (j.step === 'confirm') body = `<h2>${esc(T('cn_pp_join_from', { name: j.from || T('cn_pp_noname') }))}</h2><p class="mi-muted" style="margin:0">${esc(T(j.already ? 'cn_pp_join_already' : 'cn_pp_join_from_hint'))}</p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_pp_join_later'))}</button><button type="button" class="mi-btn" data-act="conn-pp-join-accept"${j.busy ? ' disabled' : ''}>${esc(T('cn_pp_join_accept'))}</button></div>`;
        else body = `<h2>${esc(T('cn_pp_join_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cn_pp_join_hint'))}</p>
            <label class="cp-lab" for="cn-pp-code">${esc(T('cn_pp_join_ph'))}</label><input id="cn-pp-code" class="cp-input" type="text" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" data-act="conn-pp-code" placeholder="${esc(T('cn_pp_join_ph'))}" value="${esc(j.raw)}">
            ${j.error ? `<p class="mi-empty" role="alert">${esc(j.error)}</p>` : ''}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button><button type="button" class="mi-btn" data-act="conn-pp-join-go"${j.busy ? ' disabled' : ''}>${esc(T('cn_pp_join_go'))}</button></div>`;
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet cp-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cn_pp_join_h'))}">${body}</div></div>`;
    }
    async function acceptJoin() {
        const j = P.join; if (!j || j.busy || !j.code) return;
        j.busy = true; H.render();
        try {
            const out = await H.api('POST', '/connect/people/invite/accept', { code: j.code });
            S.modal = null; P.join = null;
            if (out && out.person) syncRow(out.person);
            H.toast(T('cn_pp_join_ok'));
            await openPerson(out && out.person ? out.person.id : 0);
        } catch (e) { if (P.join === j) { j.busy = false; j.step = 'enter'; j.error = X.err(e); H.render(); } X.bad(e, true); }
    }

    // ---- la ficha de la persona ----
    async function openCard(id) {
        const pid = Number(id); if (!pid) return;
        const c = C(); const seq = ++c.seq; const p0 = personOf(pid);
        c.screen = 'pcard'; c.cur = 0; c.chat = null; c.ann = null; S.modal = null;
        P.cur = pid; P.share = null; P.chat = P.chat && P.chat.person && P.chat.person.id === pid ? P.chat : null;
        P.card = { id: pid, person: p0 || { id: pid, name: '' }, data: null, loading: true, error: '' };
        H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/connect/people/${pid}/card`);
            if (seq !== c.seq || !P.card || P.card.id !== pid) return;
            P.card.data = out; P.card.person = out.person || P.card.person; P.card.loading = false; syncRow(out.person);
        } catch (e) {
            if (seq !== c.seq || !P.card || P.card.id !== pid) return;
            P.card.loading = false;
            if (gone(e)) return;
            if (X.bad(e, true)) return;
            P.card.error = X.err(e);
        }
        if (S.view === 'connect' && c.screen === 'pcard') H.render();
    }
    function cardBack() { const id = P.card ? P.card.id : 0; P.card = null; if (id && P.chat) return openPerson(id); return X.toInbox(); }
    const fmtDate = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'long', year: 'numeric' }); };
    function sharedList(titleKey, items, icon) {
        if (!items.length) return '';
        return `<h3 class="cn-sheet-h">${esc(T(titleKey))}</h3><div class="cn-list">${items.map((it) => `<div class="cn-row cpp-shared"><span class="cn-card-ico" aria-hidden="true">${icon}</span><span class="cn-rt"><b>${esc(it.title || '')}</b><small>${esc([ui.dayLabel(it.day), it.startTime].filter(Boolean).join(' · '))}</small></span></div>`).join('')}</div>`;
    }
    function cardView() {
        const k = P.card; const pf = X.pf ? X.pf() : null; const lk = k ? lookOf(k.id, (k.person && k.person.name) || T('cn_pp_noname')) : { name: '', color: '', nick: '', pin: false };
        const head = `<div class="cn-head"><button type="button" class="mi-icon-btn cn-backbtn" data-act="conn-pp-card-back" aria-label="${esc(T('cn_pp_card_back'))}">${ICON.BACK}</button><h1>${esc(lk.name || T('cn_pp_noname'))}</h1></div>`;
        if (!k || (k.loading && !k.data)) return `<main class="mi-main cn">${head}<section class="mi-card"><p class="mi-muted" role="status" style="margin:0">${esc(T('cn_loading'))}</p></section></main>`;
        if (!k.data) return `<main class="mi-main cn">${head}<section class="mi-card"><p class="mi-empty">${esc(k.error || T('cn_pp_gone'))}</p><button type="button" class="mi-btn block" data-act="conn-pp-card-back">${esc(T('cn_pp_card_back'))}</button></section></main>`;
        const d = k.data; const p = d.person || k.person; const p0 = lookOf(k.id, p.name || T('cn_pp_noname'));
        const raw = (pf && pf.raw ? pf.raw('person', k.id) : null) || {};
        const st = p.status && p.status.state ? `<span class="cpp-stline">${stateDot(p.status)}<b>${esc(T(`cp_st_${p.status.state}`))}</b></span>` : `<span class="mi-muted">${esc(T('cn_pp_status_none'))}</span>`;
        const ev = (d.shared && d.shared.events) || []; const nt = (d.shared && d.shared.notes) || [];
        const sharedBody = ev.length || nt.length ? `${sharedList('cn_pp_shared_events', ev, ICON.CAL)}${sharedList('cn_pp_shared_notes', nt, ICON.NOTE)}` : `<p class="mi-muted" style="margin:0">${esc(T('cn_pp_shared_none'))}</p>`;
        const soonRow = (icon, label) => `<div class="cn-row cn-soon" aria-disabled="true"><span class="cn-logo cn-sp-av cn-gray" aria-hidden="true">${icon}</span><span class="cn-rt"><b>${esc(label)}</b></span><span class="cn-lockico">${ICON.LOCK}</span><span class="cn-soontag">${esc(T('cn_soon'))}</span></div>`;
        const muteVal = pf && pf.muteValue ? pf.muteValue(raw) : '';
        const actions = d.blocked
            ? `<button type="button" class="mi-btn block" data-act="conn-pp-unblock">${esc(T('cn_pp_unblock'))}</button>`
            : `<div class="cp-rows"><button type="button" class="cp-row" data-act="conn-pf-mute" data-from="card"><span class="cp-rt"><b>${esc(T('cp_mute'))}</b>${muteVal ? `<small>${esc(muteVal)}</small>` : ''}</span><span class="cp-chev">›</span></button>
                <button type="button" class="cp-row" data-act="conn-pf-pin" data-from="card" role="switch" aria-checked="${p0.pin ? 'true' : 'false'}"><span class="cp-rt"><b>${esc(T('cp_pin'))}</b></span><span class="cp-switch${p0.pin ? ' on' : ''}" aria-hidden="true"><i></i></span></button>
                <button type="button" class="cp-row" data-act="conn-pf-sheet" data-from="card" data-k="person"><span class="cp-rt"><b>${esc(T('cp_pref_open'))}</b></span><span class="cp-chev">›</span></button>
                <button type="button" class="cp-row cp-danger" data-act="conn-pp-block"><span class="cp-rt"><b>${esc(T('cp_block'))}</b><small>${esc(T('cp_block_d_p'))}</small></span><span class="cp-chev">›</span></button></div>`;
        return `<main class="mi-main cn cp-card" style="${pf ? pf.accStyle(p0.color) : ''}">${head}
            <section class="mi-card cp-hero">${avatar(k.id, p0.name)}<h2>${esc(p0.name || T('cn_pp_noname'))}</h2>${p0.nick ? `<small class="mi-muted">${esc(p.name || '')}</small>` : ''}<small class="mi-muted">${esc(T('cn_pp_since', { date: fmtDate(p.since) }))}</small>${d.blocked ? `<span class="cn-kd">${esc(T('cn_pp_blocked_tag'))}</span>` : ''}</section>
            ${d.blocked ? `<p class="cn-locked" role="note">${esc(T('cn_pp_iblocked'))}</p>` : `<button type="button" class="mi-btn block" data-act="conn-pp-card-chat" data-id="${Number(k.id)}">${esc(T('cn_pp_card_chat'))}</button>`}
            ${d.blocked ? '' : `<h2 class="cn-sec">${esc(T('cn_call_h'))}</h2><section class="mi-card">${ui.callRows(['voice', 'video'])}</section>`}
            <h2 class="cn-sec">${esc(T('cn_pp_status_h'))}</h2><section class="mi-card">${st}</section>
            <h2 class="cn-sec">${esc(T('cn_pp_shared_h'))}</h2><section class="mi-card"><p class="mi-muted" style="margin:0 0 .5rem">${esc(T('cn_pp_shared_d'))}</p>${sharedBody}</section>
            <h2 class="cn-sec">${esc(T('cn_pp_media_h'))}</h2><section class="mi-card cn-list">${soonRow(ICON.IMAGE, T('cn_pp_media_photo'))}${soonRow(ICON.FILE, T('cn_pp_media_file'))}${soonRow(ICON.MIC, T('cn_pp_media_voice'))}</section>
            <h2 class="cn-sec">${esc(T('cn_pp_actions_h'))}</h2><section class="mi-card cp-actions">${actions}</section></main>`;
    }
    const cardTarget = () => (P.card && C().screen === 'pcard' ? { kind: 'person', id: P.card.id, real: (P.card.person && P.card.person.name) || '', level: (P.card.data && P.card.data.notify && P.card.data.notify.level) || '', from: 'card' } : null);

    // ---- piezas que mi-conn.js pinta ----
    function modal(m) {
        if (m.type === 'conn-pp-bell') return bellModal();
        if (m.type === 'conn-pp-share') return shareModal();
        if (m.type === 'conn-pp-invite') return inviteModal();
        if (m.type === 'conn-pp-join') return joinModal();
        return '';
    }
    function focus() { const b = document.querySelector('.mi-modal .cn-level.on, .mi-modal .cn-opt:not(.soon), .mi-modal #cn-pp-label, .mi-modal #cn-pp-code, .mi-modal [data-act="conn-pp-share"], .mi-modal [data-act="conn-pp-join-accept"], .mi-modal [data-act="modal-close"]'); if (b) b.focus(); }
    async function click(act, el) {
        switch (act) {
            case 'conn-pp-open': S.modal = null; await openPerson(el.dataset.id); return true;
            case 'conn-pp-send': await send(); return true;
            case 'conn-pp-older': await older(); return true;
            case 'conn-pp-reply': await ui.sendReply(el, { path: `/connect/people/${P.cur}`, list: () => (P.chat ? P.chat.messages : []), patch: () => { if (S.view === 'connect' && C().screen === 'person') patchMsgs(false); }, gone }); return true;
            case 'conn-pp-retry': { const id = P.cur; const item = (P.outbox[id] || []).find((o) => o.key === el.dataset.key); if (item) await post(id, item); return true; }
            case 'conn-pp-drop': { const id = P.cur; const item = (P.outbox[id] || []).find((o) => o.key === el.dataset.key); if (item) { dropOut(id, item); patchMsgs(false); } return true; }
            case 'conn-pp-bell': S.modal = { type: 'conn-pp-bell' }; H.render(); return true;
            case 'conn-pp-level': await setLevel(el.dataset.level); return true;
            case 'conn-pp-receipts': await setReceipts(); return true;
            case 'conn-pp-plus': await openShare(); return true;
            case 'conn-pp-pick': if (P.share) { P.share.step = el.dataset.step === 'note' ? 'note' : 'event'; H.render(); } return true;
            case 'conn-pp-pick-back': if (P.share) { P.share.step = 'pick'; H.render(); } return true;
            case 'conn-pp-card-send': await sendCard(el.dataset.kind === 'note' ? 'note' : 'event', el.dataset.id); return true;
            case 'conn-pp-locked': H.toast(T(`cn_sp_lock_${['calendar', 'notes'].includes(el.dataset.svc) ? el.dataset.svc : 'calendar'}`)); return true;
            case 'conn-pp-invite': openInvite(); return true;
            case 'conn-pp-invite-do': await makeInvite(); return true;
            case 'conn-pp-share': await shareLink(); return true;
            case 'conn-pp-copy': if (P.inv && P.inv.url) { if (await copyLink(P.inv.url)) H.toast(T('cn_pp_copied')); else H.toast(T('cn_pp_copy_manual')); } return true;
            case 'conn-pp-link': { const l = document.getElementById('cn-pp-link'); if (l) l.select(); return true; }
            case 'conn-pp-inv-cancel': await cancelInvite(el.dataset.id); return true;
            case 'conn-pp-join': openJoin(''); return true;
            case 'conn-pp-join-go': { const j = P.join; if (j) { const code = codeFrom(j.raw); if (!code) { j.error = X.err({ code: 'CODE' }); H.render(); } else await preview(code); } return true; }
            case 'conn-pp-join-accept': await acceptJoin(); return true;
            case 'conn-pp-card': await openCard(P.cur); return true;
            case 'conn-pp-card-back': await cardBack(); return true;
            case 'conn-pp-card-chat': S.modal = null; { const id = Number(el.dataset.id); P.card = null; await openPerson(id); } return true;
            case 'conn-pp-block': { const t = cardTarget() || (P.chat ? { kind: 'person', id: P.cur, real: P.chat.person.name || '', level: '', from: 'chat' } : null); if (t && X.pf()) X.pf().askBlock(t); return true; }
            case 'conn-pp-unblock': { const t = cardTarget() || (P.chat ? { kind: 'person', id: P.cur, real: P.chat.person.name || '', level: '', from: 'chat' } : null); if (t && X.pf()) X.pf().askUnblock(t); return true; }
            default: return false;
        }
    }
    function input(event) {
        const t = event.target; if (!t) return false;
        if (t.id === 'mi-conn-pp-text') { if (P.cur) P.drafts[P.cur] = t.value; syncComposer(); return true; }
        if (t.id === 'cn-pp-label') { if (P.inv) P.inv.label = t.value; return true; }
        if (t.id === 'cn-pp-code') { if (P.join) P.join.raw = t.value; return true; }
        return false;
    }
    document.addEventListener('keydown', (ev) => {
        if (!ev.target) return;
        if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && ev.target.id === 'mi-conn-pp-text') { ev.preventDefault(); send(); }
        else if (ev.key === 'Enter' && ev.target.id === 'cn-pp-label') { ev.preventDefault(); makeInvite(); }
        else if (ev.key === 'Enter' && ev.target.id === 'cn-pp-code') { ev.preventDefault(); const j = P.join; if (j) { const code = codeFrom(j.raw); if (code) preview(code); } }
    });
    // El enlace de una invitación abre la app con «#persona=<código>»: se quita de la barra de direcciones (para que no se quede ahí) y se abre la ventana de aceptar
    function afterMe() {
        const m = /^#persona=([A-Za-z0-9-]{4,40})$/.exec(location.hash || '');
        if (!m || !X.visible()) return;
        try { history.replaceState(null, '', location.pathname + location.search); } catch { /* sin historial */ }
        X.open(); openJoin(m[1]);
    }
    window.addEventListener('hashchange', () => { if (S.token && S.me) afterMe(); });
    const reset = () => { P = fresh(); };

    // Lo que otras piezas de Conecta necesitan saber de esta
    const current = () => (P.cur && C().screen === 'person' && P.chat ? { id: P.cur, name: (P.chat.person && P.chat.person.name) || '', level: (P.chat.notify && P.chat.notify.level) || '' } : null);
    const blocked = (row) => { if (row) syncRow(row); };
    return { setInbox, on, unread, mixRows, listBody, chip, newSheetBlock, view, cardView, modal, focus, click, input, poll, closeChat, reset, afterMe, openPerson, openCard, cardTarget, current, blocked, avatar: (id, name) => avatar(id, name), cardOpenId: () => (P.card && C().screen === 'pcard' ? P.card.id : 0), isOpen: () => P.cur > 0, reopen: () => (P.cur ? openPerson(P.cur) : null), noticeName: (n) => T('cn_n_person', { name: n.businessName || T('cn_pp_noname') }) };
};
})();
