// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, piezas 1, 2 y 3 (Daniel, 2026-12-19 y 2026-12-21): hablar con el NEGOCIO donde ya eres cliente. Dentro de la página /mi (App 2, «Umbral»).
// Este archivo NO hace nada al cargarse: solo define window.MiConn, y mi-app.js lo arma con lo que necesita (su estado, sus textos, el acceso a la API y el pintado).
// Las rutas están en endConnectRoutes.js (/api/public/mi/connect/*); el negocio contesta desde la Web o la App 1 («Mensajes de clientes»).
// LOTE 2 (piezas 4 y 5, 2026-12-21): el chat de cada ESPACIO, sus pestañas de servicio, la hoja «＋» y las tarjetas viven en mi-conn-space.js (filtro «Espacios» de la bandeja).
//   · Un mosaico «Conecta» en Servicios que SOLO abre si el servidor dice connect.visible en /me (el interruptor global de SGN abierto, la llave de cifrado puesta y la prueba o el contrato de la persona).
//     Apagado: el mosaico queda en «Próximamente», sin parpadeo.
//   · Ya DENTRO del servicio la barra de abajo cambia (como en Notas y Calendario): Umbral · Chats.
//   · Bandeja: una fila por negocio con su logo, el último mensaje y cuántos faltan por leer. «Nuevo mensaje» lista los negocios donde ya eres cliente y todavía no le has escrito (nadie escribe a un negocio ajeno).
//   · Chat: burbujas (tú a la derecha, el negocio a la izquierda con el nombre de pila de quien contesta). Se refresca solo cada pocos segundos MIENTRAS lo miras. Si un mensaje no sale (sin internet), queda en la conversación
//     con «Reintentar»: se manda con la misma clave, así que nunca llega doble.
//   · PIEZA 2 · «Comunicados»: el negocio manda el mismo aviso a todos sus clientes. Salen FIJADOS arriba de la bandeja con su botón «Enterado»; ya con «Enterado» pasan a «Recientes» con su palomita. Dentro del comunicado no
//     se contesta: hay «Enterado» y un atajo «Ir a mi chat con …». El negocio solo ve CUÁNTOS dieron «Enterado», nunca quién. Filtros de la bandeja: «Todo» y «Comunicados» («Negocios» y «Personas» llegan con las personas).
//   · PIEZA 3 · avisos del teléfono: en cada chat, la campana elige cuánto dice la pantalla de bloqueo de ESA conversación («Con el nombre», de fábrica; «Completo»; «Solo un aviso»). Nunca montos.
//   · Los mensajes se guardan cifrados en el servidor (no es cifrado de punta a punta; no se promete). No se aceptan números de tarjeta y aquí nunca se mueve dinero.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse.
//   · LOTE 4 (pieza 8, 2026-12-22): el chat entre PERSONAS por invitación y los filtros «Personas» y «Negocios» de la bandeja viven en mi-conn-people.js (si no cargó, Conecta sigue igual, sin personas).
//   · LOTE 3 (piezas 6 y 7, 2026-12-22): lo que ve SOLO la persona (apodo, color, fondo, fijar, silenciar), la ficha del negocio, bloquear y reportar, tu estado con «No molestar» y el buscador viven en mi-conn-pref.js (si no cargó, Conecta sigue igual).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        cn_title: 'Conecta', cn_navUmbral: 'Umbral', cn_navUmbralAria: 'Volver a Umbral, el menú inicial', cn_navChats: 'Chats',
        cn_inbox_h: 'Mis conversaciones', cn_new: 'Nuevo mensaje', cn_new_title: 'Escribirle a un negocio', cn_new_hint: 'Elige uno de los negocios donde ya eres cliente.',
        cn_new_empty: 'Todavía no tienes negocios ligados a tu cuenta. Cuando un negocio te dé de alta como cliente, aquí podrás escribirle.', cn_close: 'Cerrar',
        cn_empty: 'Todavía no tienes conversaciones. Toca «Nuevo mensaje» para escribirle a un negocio donde ya eres cliente.',
        cn_loading: 'Cargando…', cn_retry: 'Intentar de nuevo', cn_back: 'Volver a tus conversaciones', cn_you: 'Tú: ',
        cn_unread: '{n} mensajes sin leer', cn_unread1: '1 mensaje sin leer',
        cn_priv: 'Tus mensajes se guardan cifrados en el servidor. Nunca escribas números de tarjeta ni contraseñas: aquí no se mueve dinero.',
        cn_chat_empty: 'Todavía no hay mensajes. Escribe el primero.', cn_ph: 'Escribe un mensaje', cn_send: 'Enviar', cn_count: '{n} / {max}',
        cn_older: 'Ver mensajes anteriores', cn_biz_by: '{name} · Negocio', cn_biz: 'Negocio', cn_sending: 'Enviando…', cn_failed: 'No se envió',
        cn_msg_retry: 'Reintentar', cn_msg_drop: 'Quitar', cn_today: 'Hoy', cn_yesterday: 'Ayer',
        cn_e_CONN_OFF: 'Conecta no está disponible por ahora.', cn_e_CONN_KEY_MISSING: 'Conecta no está disponible por ahora.', cn_e_CONN_KEY_BAD: 'Conecta no está disponible por ahora.',
        cn_e_NOT_LINKED: 'Ya no estás ligado a este negocio.', cn_e_BIZ_GONE: 'Este negocio ya no está disponible.', cn_e_EMPTY: 'Escribe algo antes de enviar.',
        cn_e_TOO_LONG: 'El mensaje es muy largo (máximo 1000 letras).', cn_e_CARD: 'Parece un número de tarjeta. Por tu seguridad no se envía: quítalo y vuelve a intentar.',
        cn_e_DAY_LIMIT: 'Llegaste al límite de mensajes de hoy. Mañana puedes seguir.', cn_e_RATE_LIMIT: 'Vas muy rápido. Espera un momento y vuelve a intentar.',
        m_conn_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_conn_umbral_e: 'Sales de Conecta y regresas a Inicio.',
        cn_data_title: 'Mis datos de Conecta', cn_data_hint: 'Baja un archivo con lo que TÚ escribiste en Conecta: en espacios, en chats con personas y con negocios, junto al nombre de cada conversación, y tus respuestas «Voy / No puedo». No trae lo que escribieron las demás personas ni los negocios.', cn_data_dl: 'Descargar mis datos de Conecta', cn_data_done: 'Descargamos tus datos de Conecta.',
        m_conn_data_dl: 'Baja un archivo de texto con lo que escribiste en Conecta, agrupado por conversación.', m_conn_data_dl_e: 'Para guardarlo, revisarlo o llevártelo. Funciona aunque Conecta esté apagado.',
        m_conn_tab: 'Te lleva a tus conversaciones con los negocios.', m_conn_tab_e: 'Para ver quién te escribió.',
        m_conn_new: 'Abre las opciones para empezar: escribirle a un negocio donde ya eres cliente o mandar un mensaje en uno de tus espacios.', m_conn_new_e: 'Quieres preguntar a tu dentista si hay lugar mañana.',
        m_conn_thread: 'Abre la conversación con ese negocio.', m_conn_thread_e: 'Lees lo que te contestó y le escribes de nuevo.',
        m_conn_start: 'Empieza una conversación con ese negocio.', m_conn_start_e: 'Eliges tu barbería y escribes tu primer mensaje.',
        m_conn_back: 'Regresa a la lista de tus conversaciones.', m_conn_back_e: 'Terminas de leer y pasas a otro chat.',
        m_conn_compose: 'Aquí escribes tu mensaje (hasta 1000 letras). Nunca pongas números de tarjeta ni contraseñas.', m_conn_compose_e: '«¿Me confirman mi cita del viernes?»',
        m_conn_send: 'Manda tu mensaje al negocio. Si no hay internet, queda pendiente y puedes reintentarlo.', m_conn_send_e: 'Escribes «Gracias» y lo mandas.',
        m_conn_older: 'Carga los mensajes más viejos de esta conversación.', m_conn_older_e: 'Para ver lo que hablaron hace unos días.',
        m_conn_msg_retry: 'Vuelve a mandar el mensaje que no salió. No llega doble.', m_conn_msg_retry_e: 'Se fue la señal y ahora ya hay: lo reintentas.',
        m_conn_msg_drop: 'Quita de la conversación el mensaje que no salió.', m_conn_msg_drop_e: 'Ya no quieres mandarlo.',
        m_conn_reload: 'Vuelve a pedir tus conversaciones.', m_conn_reload_e: 'Falló la carga y lo intentas de nuevo.',
        // pieza 2 · comunicados
        cn_f_all: 'Todo', cn_f_ann: 'Comunicados', cn_f_label: 'Filtrar la bandeja', cn_pinned: 'Fijado', cn_recent: 'Recientes',
        cn_ann_tag: 'Comunicado · no se contesta', cn_ann_tag_ok: 'Comunicado · Enterado', cn_ann_h: 'Comunicado', cn_ann_ok: 'Enterado', cn_ann_okAt: 'Enterado · {date}',
        cn_ann_toChat: 'Ir a mi chat con {name}', cn_ann_note: 'El negocio ve cuántos clientes dieron «Enterado», no tus demás datos.', cn_ann_locked: 'Solo {name} escribe aquí',
        cn_ann_empty: 'Todavía no hay comunicados.', cn_ann_strip: 'Comunicados de {name} ({n})', cn_ann_only: 'Solo: {name}', cn_ann_clear: 'Quitar',
        cn_pending1: '1 comunicado espera tu «Enterado»', cn_pending: '{n} comunicados esperan tu «Enterado»', cn_ann_back: 'Volver a tus conversaciones',
        cn_e_NOT_FOUND: 'Ese comunicado ya no está disponible.',
        m_conn_filter: 'Elige qué ver en la bandeja: todo, solo los comunicados de tus negocios o solo tus espacios.', m_conn_filter_e: 'Tocas «Espacios» para ver solo los chats de tus espacios.',
        m_conn_ann_open: 'Abre el comunicado completo. Aquí no se contesta.', m_conn_ann_open_e: 'Lees que tu clínica cierra el sábado por la tarde.',
        m_conn_ann_ok: 'Avisa al negocio que ya lo leíste. El negocio ve cuántos dieron «Enterado», no quién. Se anota una sola vez.', m_conn_ann_ok_e: 'Tocas «Enterado» y el comunicado pasa a «Recientes».',
        m_conn_ann_chat: 'Te lleva a tu chat con ese negocio para preguntar lo que necesites.', m_conn_ann_chat_e: 'Quieres cambiar tu cita por el cierre del sábado.',
        m_conn_ann_biz: 'Muestra solo los comunicados de este negocio.', m_conn_ann_biz_e: 'Para repasar lo que ha avisado tu barbería.',
        m_conn_ann_clear: 'Quita el filtro de negocio y vuelve a ver todos los comunicados.', m_conn_ann_clear_e: 'Regresas a ver los comunicados de todos tus negocios.',
        // pieza 3 · avisos de esta conversación
        cn_bell: 'Avisos de esta conversación', cn_bell_h: 'Avisos de esta conversación', cn_bell_hint: 'Elige cuánto dice la pantalla de bloqueo cuando {name} te escribe. Nunca salen montos.',
        cn_lv_name: 'Con el nombre', cn_lv_name_d: '«{name} te escribió.» (así empieza)', cn_lv_full: 'Completo', cn_lv_full_d: 'Además, las primeras palabras del mensaje.',
        cn_lv_one: 'Solo un aviso', cn_lv_one_d: '«Tienes un aviso nuevo.», sin decir de quién.', cn_lv_here: 'Elegido',
        cn_bell_foot: 'Si no quieres que Conecta salga en la pantalla de bloqueo, apágalo en Cuenta › Notificaciones. Se respetan tus horas de silencio.', cn_bell_saved: 'Listo, guardado.',
        cn_e_LEVEL: 'Esa opción no existe.',
        ac_n_connect: 'Conecta', ac_n_connect_h: 'Cuando un negocio te escribe o te manda un comunicado. En cada chat eliges cuánto dice el aviso.',
        cn_n_msg: '{name} te escribió.', cn_n_ann: '{name} te mandó un comunicado.', cn_n_group: 'Conecta',
        m_conn_bell: 'Elige cuánto dice la pantalla de bloqueo cuando este negocio te escribe.', m_conn_bell_e: 'Prefieres que solo diga el nombre del negocio.',
        m_conn_level: 'Guarda cuánto dice el aviso de esta conversación.', m_conn_level_e: 'Eliges «Solo un aviso» para que nadie vea de quién es.',
    },
    en: {
        cn_title: 'Conecta', cn_navUmbral: 'Umbral', cn_navUmbralAria: 'Back to Umbral, the main menu', cn_navChats: 'Chats',
        cn_inbox_h: 'My conversations', cn_new: 'New message', cn_new_title: 'Write to a business', cn_new_hint: 'Pick one of the businesses where you are already a customer.',
        cn_new_empty: 'You have no businesses linked to your account yet. When a business registers you as a customer, you will be able to write to it here.', cn_close: 'Close',
        cn_empty: 'You have no conversations yet. Tap “New message” to write to a business where you are already a customer.',
        cn_loading: 'Loading…', cn_retry: 'Try again', cn_back: 'Back to your conversations', cn_you: 'You: ',
        cn_unread: '{n} unread messages', cn_unread1: '1 unread message',
        cn_priv: 'Your messages are stored encrypted on the server. Never type card numbers or passwords: no money moves here.',
        cn_chat_empty: 'There are no messages yet. Write the first one.', cn_ph: 'Write a message', cn_send: 'Send', cn_count: '{n} / {max}',
        cn_older: 'Show earlier messages', cn_biz_by: '{name} · Business', cn_biz: 'Business', cn_sending: 'Sending…', cn_failed: 'Not sent',
        cn_msg_retry: 'Retry', cn_msg_drop: 'Remove', cn_today: 'Today', cn_yesterday: 'Yesterday',
        cn_e_CONN_OFF: 'Connect is not available right now.', cn_e_CONN_KEY_MISSING: 'Connect is not available right now.', cn_e_CONN_KEY_BAD: 'Connect is not available right now.',
        cn_e_NOT_LINKED: 'You are no longer linked to this business.', cn_e_BIZ_GONE: 'This business is no longer available.', cn_e_EMPTY: 'Write something before sending.',
        cn_e_TOO_LONG: 'The message is too long (1000 letters at most).', cn_e_CARD: 'This looks like a card number. For your safety it is not sent: remove it and try again.',
        cn_e_DAY_LIMIT: 'You reached today’s message limit. You can keep going tomorrow.', cn_e_RATE_LIMIT: 'You are going too fast. Wait a moment and try again.',
        m_conn_umbral: 'Goes back to Umbral, the main menu of the app.', m_conn_umbral_e: 'You leave Connect and return to Home.',
        cn_data_title: 'My Connect data', cn_data_hint: 'Downloads a file with what YOU wrote in Connect: in spaces, in chats with people and with businesses, next to the name of each conversation, and your “Going / Can’t go” answers. It does not include what other people or businesses wrote.', cn_data_dl: 'Download my Connect data', cn_data_done: 'We downloaded your Connect data.',
        m_conn_data_dl: 'Downloads a text file with what you wrote in Connect, grouped by conversation.', m_conn_data_dl_e: 'To keep it, review it or take it with you. It works even if Connect is turned off.',
        m_conn_tab: 'Takes you to your conversations with businesses.', m_conn_tab_e: 'To see who wrote to you.',
        m_conn_new: 'Opens the options to start: write to a business where you are already a customer or send a message in one of your spaces.', m_conn_new_e: 'You want to ask your dentist if there is room tomorrow.',
        m_conn_thread: 'Opens the conversation with that business.', m_conn_thread_e: 'You read the answer and write again.',
        m_conn_start: 'Starts a conversation with that business.', m_conn_start_e: 'You pick your barbershop and write your first message.',
        m_conn_back: 'Goes back to the list of your conversations.', m_conn_back_e: 'You finish reading and move to another chat.',
        m_conn_compose: 'Write your message here (up to 1000 letters). Never type card numbers or passwords.', m_conn_compose_e: '“Can you confirm my Friday appointment?”',
        m_conn_send: 'Sends your message to the business. With no internet it stays pending and you can retry it.', m_conn_send_e: 'You type “Thanks” and send it.',
        m_conn_older: 'Loads the older messages of this conversation.', m_conn_older_e: 'To see what you talked about a few days ago.',
        m_conn_msg_retry: 'Sends again the message that did not go out. It never arrives twice.', m_conn_msg_retry_e: 'The signal dropped and now it is back: you retry.',
        m_conn_msg_drop: 'Removes from the conversation the message that did not go out.', m_conn_msg_drop_e: 'You no longer want to send it.',
        m_conn_reload: 'Asks for your conversations again.', m_conn_reload_e: 'Loading failed and you try again.',
        // piece 2 · announcements
        cn_f_all: 'All', cn_f_ann: 'Announcements', cn_f_label: 'Filter the inbox', cn_pinned: 'Pinned', cn_recent: 'Recent',
        cn_ann_tag: 'Announcement · no replies', cn_ann_tag_ok: 'Announcement · Noted', cn_ann_h: 'Announcement', cn_ann_ok: 'Noted', cn_ann_okAt: 'Noted · {date}',
        cn_ann_toChat: 'Go to my chat with {name}', cn_ann_note: 'The business sees how many customers tapped “Noted”, not your other details.', cn_ann_locked: 'Only {name} writes here',
        cn_ann_empty: 'There are no announcements yet.', cn_ann_strip: 'Announcements from {name} ({n})', cn_ann_only: 'Only: {name}', cn_ann_clear: 'Clear',
        cn_pending1: '1 announcement is waiting for your “Noted”', cn_pending: '{n} announcements are waiting for your “Noted”', cn_ann_back: 'Back to your conversations',
        cn_e_NOT_FOUND: 'That announcement is no longer available.',
        m_conn_filter: 'Pick what to see in the inbox: everything, only the announcements from your businesses, or only your spaces.', m_conn_filter_e: 'You tap “Spaces” to see only the chats of your spaces.',
        m_conn_ann_open: 'Opens the whole announcement. You cannot reply here.', m_conn_ann_open_e: 'You read that your clinic closes Saturday afternoon.',
        m_conn_ann_ok: 'Lets the business know you read it. The business sees how many tapped “Noted”, not who. It is recorded only once.', m_conn_ann_ok_e: 'You tap “Noted” and the announcement moves to “Recent”.',
        m_conn_ann_chat: 'Takes you to your chat with that business to ask what you need.', m_conn_ann_chat_e: 'You want to move your appointment because of the Saturday closing.',
        m_conn_ann_biz: 'Shows only the announcements from this business.', m_conn_ann_biz_e: 'To go over what your barbershop has announced.',
        m_conn_ann_clear: 'Removes the business filter and shows all the announcements again.', m_conn_ann_clear_e: 'You go back to the announcements from all your businesses.',
        // piece 3 · alerts for this conversation
        cn_bell: 'Alerts for this conversation', cn_bell_h: 'Alerts for this conversation', cn_bell_hint: 'Choose how much the lock screen says when {name} writes to you. Amounts never show.',
        cn_lv_name: 'With the name', cn_lv_name_d: '“{name} wrote to you.” (the way it starts)', cn_lv_full: 'Full', cn_lv_full_d: 'Plus the first words of the message.',
        cn_lv_one: 'Just an alert', cn_lv_one_d: '“You have a new alert.”, without saying from whom.', cn_lv_here: 'Chosen',
        cn_bell_foot: 'If you do not want Connect on the lock screen, turn it off in Account › Notifications. Your quiet hours are respected.', cn_bell_saved: 'Done, saved.',
        cn_e_LEVEL: 'That option does not exist.',
        ac_n_connect: 'Connect', ac_n_connect_h: 'When a business writes to you or sends you an announcement. In each chat you choose how much the alert says.',
        cn_n_msg: '{name} wrote to you.', cn_n_ann: '{name} sent you an announcement.', cn_n_group: 'Connect',
        m_conn_bell: 'Choose how much the lock screen says when this business writes to you.', m_conn_bell_e: 'You prefer it to show only the business name.',
        m_conn_level: 'Saves how much the alert of this conversation says.', m_conn_level_e: 'You pick “Just an alert” so nobody sees who it is from.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = svg('<path d="M4 5h16v11H9l-5 4z"/>');
const ICON_CHATS = svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>');
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
const ICON_BACK = svg('<path d="m15 6-6 6 6 6"/>');
const ICON_BELL = svg('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>');
const ICON_MEGA = svg('<path d="M4 10v4h3l7 4V6L7 10z"/><path d="M17.5 9.5a4 4 0 0 1 0 5"/>');
const ICON_CHECK = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
const LEVELS = ['name', 'full', 'one']; // cuánto dice el aviso del teléfono de una conversación (el mismo orden del servidor)
const PERMANENT = ['EMPTY', 'TOO_LONG', 'CARD', 'DAY_LIMIT', 'NOT_LINKED', 'BIZ_GONE', 'BLOCKED']; // el servidor lo rechazó: reintentar igual no sirve (el texto vuelve al cuadro para corregirlo)
const GONE = ['CONN_OFF', 'CONN_KEY_MISSING', 'CONN_KEY_BAD']; // Conecta se apagó: se vuelve a Inicio
const POLL_MS = 12000; const TEXT_MAX = 1000;

window.MiConn = function MiConn(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const visible = () => !!(S.me && S.me.connect && S.me.connect.visible);
    const offline = () => navigator.onLine === false;
    const err = (e) => { const k = `cn_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    const newKey = () => { const a = new Uint8Array(16); (window.crypto || window.msCrypto).getRandomValues(a); return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 32); };
    const fresh = () => ({ screen: 'inbox', loaded: false, loading: false, error: '', threads: [], starters: [], announcements: [], pending: 0, filter: 'all', bizFilter: 0, ann: null, annBusy: false, cur: 0, chat: null, drafts: {}, outbox: {}, pollBusy: false, seq: 0 });
    let C = fresh();

    // Si el servidor dice que Conecta ya no está, se vuelve a Inicio y se vuelve a leer /me para que el mosaico regrese a «Próximamente»; la sesión vencida la atiende la página; lo demás se avisa aquí
    function bad(e, quiet) {
        if (e && GONE.includes(e.code)) { S.modal = null; S.view = ''; S.tab = 'home'; C.seq += 1; H.reloadMe(); if (!quiet) H.toast(err(e)); return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }

    // ---- formato ----
    const safeColor = (c, d) => (/^#[0-9a-fA-F]{6}$/.test(String(c || '')) ? c : d);
    const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const fmtClock = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(H.locale(), { hour: 'numeric', minute: '2-digit' }); };
    function fmtDayLabel(iso) {
        const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
        const now = new Date(); const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        if (dayKey(d) === dayKey(now)) return T('cn_today');
        if (dayKey(d) === dayKey(y)) return T('cn_yesterday');
        return d.toLocaleDateString(H.locale(), { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
    }
    function fmtShort(iso) { // en la bandeja: la hora si fue hoy; si no, «Ayer» o la fecha corta
        const d = new Date(iso); if (Number.isNaN(d.getTime())) return '';
        const now = new Date(); const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
        if (dayKey(d) === dayKey(now)) return fmtClock(iso);
        if (dayKey(d) === dayKey(y)) return T('cn_yesterday');
        return d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short' });
    }
    const logo = (b) => {
        const name = String((b && (b.shortName || b.name)) || '?'); const ini = Array.from(name.trim())[0] || '?';
        const style = `--c:${safeColor(b && b.primary, '#1F6F78')};--k:${safeColor(b && b.ink, '#ffffff')}`;
        const url = b && typeof b.logoUrl === 'string' && /^\/n\/[A-Za-z0-9_-]+\/logo(\?v=[0-9a-f]{1,16})?$/.test(b.logoUrl) ? b.logoUrl : '';
        return `<span class="cn-logo" style="${style}" aria-hidden="true">${url ? `<img src="${esc(url)}" alt="" loading="lazy">` : esc(ini.toUpperCase())}</span>`;
    };
    const spin = () => `<section class="mi-card"><p class="mi-muted" role="status" style="margin:0">${esc(T('cn_loading'))}</p></section>`;
    const totalUnread = () => C.threads.reduce((s, t) => s + (look('biz', t.clientId, '').muted ? 0 : Number(t.unread) || 0), 0); // una conversación silenciada no suma al contador (el servidor cuenta igual)
    const pendingCount = () => C.announcements.reduce((s, a) => s + (a.enterado ? 0 : 1), 0);
    function syncUnread() { if (S.me && S.me.connect) S.me.connect.unread = totalUnread() + pendingCount() + (sx ? sx.spaceUnread() : 0) + (pp ? pp.unread() : 0); } // la insignia del mosaico: mensajes sin leer + comunicados sin «Enterado» (solo el número)
    const q = () => `?lang=${H.lang() === 'en' ? 'en' : 'es'}`; // la demo escribe sus textos de mentira en el idioma de la pantalla

    // ---- entrar y salir ----
    function open() { S.view = 'connect'; S.modal = null; C.screen = 'inbox'; C.cur = 0; C.chat = null; C.ann = null; C.error = ''; if (sx) sx.closeChat(); if (pp) pp.closeChat(); if (bz) { bz.closeChat(); bz.load(true); } H.render(); window.scrollTo(0, 0); loadInbox(); }
    const leave = () => { C.seq += 1; S.view = ''; S.modal = null; C.chat = null; C.ann = null; C.cur = 0; C.screen = 'inbox'; if (sx) sx.closeChat(); if (pp) pp.closeChat(); if (bz) bz.closeChat(); H.goUmbral(); };
    function toInbox() { C.seq += 1; C.screen = 'inbox'; C.cur = 0; C.chat = null; C.ann = null; S.modal = null; if (sx) sx.closeChat(); if (pp) pp.closeChat(); if (bz) { bz.closeChat(); if (bz.mode() === 'biz') bz.pollInbox(); } H.render(); window.scrollTo(0, 0); loadInbox(true); }
    // PIEZAS 4 y 5 (lote 2): el chat de los espacios y sus tarjetas viven en mi-conn-space.js (si no cargó, Conecta sigue igual, sin espacios). Se le prestan los ayudantes de esta pantalla.
    const sx = typeof window.MiConnSpace === 'function'
        ? window.MiConnSpace(H, { C: () => C, TEXT_MAX, GONE, fmtShort, fmtClock, fmtDayLabel, dayKey, syncUnread, bad, err, newKey, q, toInbox: () => toInbox(), look: (kind, id, name) => look(kind, id, name), pf: () => pf })
        : null;
    // PIEZAS 6 y 7 (lote 3): personalizar, ficha, bloquear y reportar, estado y buscador (mi-conn-pref.js)
    const pf = typeof window.MiConnPref === 'function'
        ? window.MiConnPref(H, { C: () => C, q, bad, err, syncUnread, toInbox: () => toInbox(), openThread: (id) => openThread(id), openSpace: (id) => (sx ? sx.openSpace(id) : null), openSpaceInfo: () => (sx ? sx.current() : null), callRows: (k) => (sx ? sx.ui.callRows(k) : ''), logo, fmtShort, personCardTarget: () => (pp ? pp.cardTarget() : null), openPersonInfo: () => (pp ? pp.current() : null), personBlocked: (row) => { if (pp) pp.blocked(row); }, personCardOpen: () => (pp ? pp.cardOpenId() : 0), openPersonCard: (id) => (pp ? pp.openCard(id) : null), openPerson: (id) => (pp ? pp.openPerson(id) : null), personAvatar: (id, name) => (pp ? pp.avatar(id, name) : ''), peopleOn: () => !!(pp && pp.on()) })
        : null;
    // PIEZA 8 (lote 4): el chat entre personas por invitación (mi-conn-people.js; necesita las piezas de mi-conn-space.js)
    const pp = sx && typeof window.MiConnPeople === 'function'
        ? window.MiConnPeople(H, { C: () => C, ui: sx.ui, TEXT_MAX, GONE, fmtShort, fmtClock, fmtDayLabel, dayKey, syncUnread, bad, err, newKey, toInbox: () => toInbox(), look: (kind, id, name) => look(kind, id, name), pf: () => pf, visible, open: () => open() })
        : null;
    // PIEZA 9 (lote 4): «Tu negocio desde la misma app» — el interruptor «Particular | Mi negocio» (mi-conn-biz.js)
    const bz = typeof window.MiConnBiz === 'function'
        ? window.MiConnBiz(H, { C: () => C, TEXT_MAX, GONE, fmtShort, fmtClock, fmtDayLabel, dayKey, bad, err, newKey, toInbox: () => toInbox(), reloadInbox: () => loadInbox(true), logo })
        : null;
    // Cómo se ve una conversación o un espacio para ESTA persona (su apodo, color, fondo, si está fijada o silenciada); sin mi-conn-pref.js, todo de fábrica
    function look(kind, id, name) { return pf ? pf.look(kind, id, name) : { name: name || '', nick: '', color: '', bg: '', pin: false, muted: false }; }

    // ---- la bandeja ----
    async function loadInbox(quiet) {
        const seq = ++C.seq;
        if (!quiet) { C.loading = true; C.error = ''; if (!C.loaded) H.render(); }
        try {
            const out = await H.api('GET', `/connect/inbox${q()}`);
            if (seq !== C.seq) return;
            C.threads = Array.isArray(out.threads) ? out.threads : []; C.starters = Array.isArray(out.starters) ? out.starters : []; C.announcements = Array.isArray(out.announcements) ? out.announcements : [];
            if (sx) sx.setInbox(out);
            if (pp) pp.setInbox(out);
            if (pf) pf.setInbox(out);
            C.loaded = true; C.loading = false; C.error = ''; syncUnread();
        } catch (e) {
            if (seq !== C.seq) return;
            C.loading = false;
            if (bad(e, true)) return;
            if (!C.loaded) C.error = err(e); else if (!quiet) H.toast(err(e));
        }
        if (S.view === 'connect' && C.screen === 'inbox' && (!S.modal || S.modal.type === 'conn-new')) H.render();
    }
    function threadRow(t) {
        const unread = Number(t.unread) || 0; const lk = look('biz', t.clientId, t.name);
        const last = t.last && typeof t.last.text === 'string' ? `${t.last.side === 'person' ? T('cn_you') : ''}${t.last.text}` : '';
        const aria = unread ? `, ${T(unread === 1 ? 'cn_unread1' : 'cn_unread', { n: unread })}` : '';
        const acc = pf ? pf.accStyle(lk.color) : '';
        return `<button type="button" class="cn-row${unread ? ' unread' : ''}${lk.color ? ' cn-colored' : ''}"${acc ? ` style="${acc}"` : ''} data-act="conn-thread" data-id="${Number(t.clientId)}" aria-label="${esc(`${lk.name}${aria}`)}">${logo(t)}
            <span class="cn-rt"><b>${esc(lk.name)}</b><small>${esc(last)}</small></span>
            <span class="cn-meta"><span>${esc(t.at ? fmtShort(t.at) : '')}</span><span class="cp-icos">${pf ? pf.rowIcons(lk) : ''}${unread ? `<span class="mi-badge cn-badge${lk.muted ? ' cn-badge-mute' : ''}">${unread > 99 ? '99+' : unread}</span>` : ''}</span></span></button>`;
    }
    // Un comunicado en la bandeja: sin «Enterado» va FIJADO arriba con su botón; con «Enterado» baja a «Recientes» con su palomita
    function annRow(a) {
        const b = a.business || { clientId: a.clientId, name: '' };
        const done = !!a.enterado;
        const when = a.at ? fmtShort(a.at) : '';
        const open = `<button type="button" class="cn-annopen" data-act="conn-ann-open" data-id="${Number(a.id)}" aria-label="${esc(`${b.name || ''} · ${T(done ? 'cn_ann_tag_ok' : 'cn_ann_tag')} · ${a.title || ''}`)}">${logo(b)}
            <span class="cn-rt"><b>${esc(b.name || '')}</b><small class="cn-tagline">${done ? `<span class="cn-check">${ICON_CHECK}</span>` : `<span class="cn-megaico">${ICON_MEGA}</span>`}${esc(T(done ? 'cn_ann_tag_ok' : 'cn_ann_tag'))}</small><small class="cn-annt">${esc(a.title || '')}</small></span>
            <span class="cn-meta"><span>${esc(when)}</span></span></button>`;
        return `<div class="cn-row cn-ann${done ? ' done' : ' pinned'}">${open}${done ? '' : `<button type="button" class="mi-btn cn-okpill" data-act="conn-ann-ok" data-id="${Number(a.id)}"${C.annBusy ? ' disabled' : ''}>${esc(T('cn_ann_ok'))}</button>`}</div>`;
    }
    function inboxBody() {
        const anns = C.announcements.filter((a) => !C.bizFilter || a.clientId === C.bizFilter);
        const pinned = anns.filter((a) => !a.enterado);
        const doneAnns = anns.filter((a) => a.enterado);
        const label = (key) => `<h2 class="cn-sec">${esc(T(key))}</h2>`;
        if (C.filter === 'sp' && sx) return sx.listBody();
        if (C.filter === 'pp' && pp) return pp.listBody();
        if (C.filter === 'biz' && pp) { // «Negocios»: solo las conversaciones con negocios
            const rowsB = C.threads.slice().sort((x, y) => { const px = look('biz', x.clientId, '').pin; const py = look('biz', y.clientId, '').pin; return px !== py ? (px ? -1 : 1) : (x.at || '') < (y.at || '') ? 1 : (x.at || '') > (y.at || '') ? -1 : 0; }).map(threadRow).join('');
            const blockedB = pf ? pf.blockedSection() : '';
            return `${rowsB ? `<section class="mi-card cn-list" aria-label="${esc(T('cn_f_biz'))}">${rowsB}</section>` : `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('cn_empty'))}</p></section>`}${blockedB}`;
        }
        if (C.filter === 'ann') {
            if (!anns.length) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('cn_ann_empty'))}</p></section>`;
            return `${pinned.length ? `${label('cn_pinned')}<section class="mi-card cn-list" aria-label="${esc(T('cn_pinned'))}">${pinned.map(annRow).join('')}</section>` : ''}${doneAnns.length ? `${label('cn_recent')}<section class="mi-card cn-list" aria-label="${esc(T('cn_recent'))}">${doneAnns.map(annRow).join('')}</section>` : ''}`;
        }
        // «Todo»: lo fijado arriba y, abajo, las conversaciones y los comunicados ya enterados, lo más nuevo primero
        const recent = [...C.threads.map((t) => ({ at: t.at || '', pin: look('biz', t.clientId, '').pin, html: threadRow(t) })), ...C.announcements.filter((a) => a.enterado).map((a) => ({ at: a.at || '', pin: false, html: annRow(a) })), ...(sx ? sx.mixRows() : []), ...(pp ? pp.mixRows() : [])]
            .sort((x, y) => (!!x.pin !== !!y.pin ? (x.pin ? -1 : 1) : x.at < y.at ? 1 : x.at > y.at ? -1 : 0)); // lo que ELLA fijó va arriba; lo demás, lo más nuevo primero
        const blocked = pf ? pf.blockedSection() : '';
        if (!pinned.length && !recent.length) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('cn_empty'))}</p></section>${blocked}`;
        return `${pinned.length ? `${label('cn_pinned')}<section class="mi-card cn-list" aria-label="${esc(T('cn_pinned'))}">${pinned.map(annRow).join('')}</section>` : ''}${recent.length ? `${pinned.length ? label('cn_recent') : ''}<section class="mi-card cn-list" aria-label="${esc(T('cn_inbox_h'))}">${recent.map((r) => r.html).join('')}</section>` : ''}${blocked}`;
    }
    const bizUnread = () => totalUnread();
    function chips() {
        const n = pendingCount();
        const chip = (key, id, extra) => `<button type="button" class="cn-chip${C.filter === id ? ' on' : ''}" data-act="conn-filter" data-f="${id}" aria-pressed="${C.filter === id ? 'true' : 'false'}">${esc(T(key))}${extra || ''}</button>`;
        const only = C.bizFilter && C.filter === 'ann' ? (() => { const a = C.announcements.find((x) => x.clientId === C.bizFilter); const nm = a && a.business ? a.business.name : ''; return `<span class="cn-only">${esc(T('cn_ann_only', { name: nm }))} <button type="button" class="cn-link" data-act="conn-ann-clear">${esc(T('cn_ann_clear'))}</button></span>`; })() : '';
        return `<div class="cn-chips" role="group" aria-label="${esc(T('cn_f_label'))}">${chip('cn_f_all', 'all')}${pp ? `<button type="button" class="cn-chip${C.filter === 'pp' ? ' on' : ''}" data-act="conn-filter" data-f="pp" aria-pressed="${C.filter === 'pp' ? 'true' : 'false'}">${pp.chip()}</button>${chip('cn_f_biz', 'biz', bizUnread() ? `<span class="mi-badge cn-badge" aria-label="${esc(T(bizUnread() === 1 ? 'cn_unread1' : 'cn_unread', { n: bizUnread() }))}">${bizUnread() > 99 ? '99+' : bizUnread()}</span>` : '')}` : ''}${chip('cn_f_ann', 'ann', n ? `<span class="mi-badge cn-badge" aria-label="${esc(T(n === 1 ? 'cn_pending1' : 'cn_pending', { n }))}">${n > 99 ? '99+' : n}</span>` : '')}${sx ? `<button type="button" class="cn-chip${C.filter === 'sp' ? ' on' : ''}" data-act="conn-filter" data-f="sp" aria-pressed="${C.filter === 'sp' ? 'true' : 'false'}">${sx.chip()}</button>` : ''}</div>${only}`;
    }
    function inboxView() {
        if (bz && bz.mode() === 'biz') return bz.inboxView(); // «Mi negocio»: las conversaciones del negocio que ligó
        let body;
        if (C.loading && !C.loaded) body = spin();
        else if (C.error && !C.loaded) body = `<section class="mi-card"><p class="mi-empty">${esc(C.error)}</p><button type="button" class="mi-btn block" data-act="conn-reload">${esc(T('cn_retry'))}</button></section>`;
        else body = `${chips()}${inboxBody()}`;
        return `<main class="mi-main cn"><div class="cn-top"><h1>${esc(T('cn_inbox_h'))}</h1><button type="button" class="mi-btn cn-newbtn" data-act="conn-new">${ICON_PLUS}<span>${esc(T('cn_new'))}</span></button></div>${bz ? bz.switchHtml() : ''}${pf && C.loaded ? pf.tools() : ''}${body}<p class="mi-muted cn-priv">${esc(T('cn_priv'))}</p></main>`;
    }

    // ---- un comunicado (aquí no se contesta: «Enterado» o ir al chat) ----
    const fmtDate = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(H.locale(), { day: 'numeric', month: 'short' }); };
    function annView() {
        const A = C.ann || {}; const a = A.a || null; const b = (a && a.business) || { name: '' };
        const head = `<div class="cn-head"><button type="button" class="mi-icon-btn cn-backbtn" data-act="conn-back" aria-label="${esc(T('cn_ann_back'))}">${ICON_BACK}</button>${a ? logo(b) : ''}<h1>${esc(b.name || T('cn_ann_h'))}</h1></div>`;
        if (A.loading && !a) return `<main class="mi-main cn">${head}${spin()}</main>`;
        if (!a) return `<main class="mi-main cn">${head}<section class="mi-card"><p class="mi-empty">${esc(A.error || T('cn_e_NOT_FOUND'))}</p><button type="button" class="mi-btn block" data-act="conn-back">${esc(T('cn_back'))}</button></section></main>`;
        const done = !!a.enterado;
        const action = done
            ? `<p class="cn-okmark" role="status"><span class="cn-check">${ICON_CHECK}</span>${esc(T('cn_ann_okAt', { date: fmtDate(a.enteradoAt) }))}</p>`
            : `<button type="button" class="mi-btn block cn-okbtn" data-act="conn-ann-ok" data-id="${Number(a.id)}"${C.annBusy ? ' disabled' : ''}>${esc(T('cn_ann_ok'))}</button>`;
        return `<main class="mi-main cn cn-annview">${head}
            <section class="mi-card cn-anncard"><div class="cn-annhead"><span class="cn-tagline"><span class="cn-megaico">${ICON_MEGA}</span>${esc(T(done ? 'cn_ann_tag_ok' : 'cn_ann_tag'))}</span><span class="mi-muted">${esc(a.at ? `${fmtDayLabel(a.at)} · ${fmtClock(a.at)}` : '')}</span></div>
            <h2 class="cn-annh">${esc(a.title || '')}</h2><p class="cn-annbody">${esc(a.text || '')}</p></section>
            ${action}
            <button type="button" class="mi-btn ghost block" data-act="conn-ann-chat" data-id="${Number(a.clientId || b.clientId)}">${esc(T('cn_ann_toChat', { name: b.name || '' }))}</button>
            <p class="mi-muted cn-priv">${esc(T('cn_ann_note'))}</p>
            <div class="cn-locked" role="note"><span>${esc(T('cn_ann_locked', { name: b.name || '' }))}</span></div></main>`;
    }
    async function openAnn(id) {
        id = Number(id); if (!id) return;
        const seq = ++C.seq;
        C.screen = 'ann'; C.ann = { id, a: null, loading: true, error: '' }; S.modal = null;
        H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/connect/announcements/${id}${q()}`);
            if (seq !== C.seq || !C.ann || C.ann.id !== id) return;
            C.ann.a = out.announcement; C.ann.loading = false;
        } catch (e) {
            if (seq !== C.seq || !C.ann || C.ann.id !== id) return;
            C.ann.loading = false;
            if (bad(e, true)) return;
            C.ann.error = err(e);
        }
        if (S.view === 'connect' && C.screen === 'ann') H.render();
    }
    // «Enterado»: el servidor lo anota una sola vez; aquí se actualiza la bandeja y la insignia sin esperar otra carga
    async function enterado(id) {
        id = Number(id); if (!id || C.annBusy) return;
        C.annBusy = true;
        try {
            const out = await H.api('POST', `/connect/announcements/${id}/enterado${q()}`, {});
            const a = out && out.announcement;
            if (a) {
                const i = C.announcements.findIndex((x) => x.id === id);
                if (i >= 0) C.announcements[i] = { ...C.announcements[i], enterado: true, enteradoAt: a.enteradoAt };
                if (C.ann && C.ann.id === id) C.ann.a = a;
                syncUnread();
            }
        } catch (e) { bad(e); } finally { C.annBusy = false; }
        if (S.view === 'connect' && (C.screen === 'inbox' || C.screen === 'ann')) H.render();
    }

    // ---- la conversación ----
    const lastId = () => { const m = C.chat && C.chat.messages; return m && m.length ? m[m.length - 1].id : 0; };
    function addMessages(list) {
        const ch = C.chat; if (!ch) return;
        const have = new Set(ch.messages.map((m) => m.id));
        for (const m of list || []) if (m && Number.isInteger(m.id) && !have.has(m.id)) { ch.messages.push(m); have.add(m.id); }
        ch.messages.sort((a, b) => a.id - b.id);
    }
    const nearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 140;
    const scrollBottom = () => window.scrollTo(0, document.documentElement.scrollHeight);
    function msgHtml(m) {
        const mine = m.side === 'person';
        const who = mine ? '' : (m.by ? T('cn_biz_by', { name: m.by }) : T('cn_biz'));
        return `<div class="cn-m ${mine ? 'me' : 'biz'}" data-mid="${Number(m.id)}"><div class="cn-b">${esc(m.text)}</div><small>${esc([who, fmtClock(m.at)].filter(Boolean).join(' · '))}</small></div>`;
    }
    function outHtml(o) {
        const failed = o.state === 'failed';
        return `<div class="cn-m me pending${failed ? ' failed' : ''}"><div class="cn-b">${esc(o.text)}</div><small>${esc(failed ? T('cn_failed') : T('cn_sending'))}${failed ? ` · <button type="button" class="cn-link" data-act="conn-retry" data-key="${esc(o.key)}">${esc(T('cn_msg_retry'))}</button> · <button type="button" class="cn-link" data-act="conn-drop" data-key="${esc(o.key)}">${esc(T('cn_msg_drop'))}</button>` : ''}</small></div>`;
    }
    function msgsHtml() {
        const ch = C.chat; if (!ch) return '';
        if (ch.loading && !ch.loaded) return `<p class="mi-muted cn-note" role="status">${esc(T('cn_loading'))}</p>`;
        if (ch.error && !ch.loaded) return `<div class="cn-note"><p class="mi-empty">${esc(ch.error)}</p><button type="button" class="mi-btn" data-act="conn-reload">${esc(T('cn_retry'))}</button></div>`;
        const out = C.outbox[C.cur] || [];
        let html = ch.hasMore ? `<button type="button" class="mi-btn ghost cn-older" data-act="conn-older"${ch.olderBusy ? ' disabled' : ''}>${esc(ch.olderBusy ? T('cn_loading') : T('cn_older'))}</button>` : `<p class="mi-muted cn-note">${esc(T('cn_priv'))}</p>`;
        if (!ch.messages.length && !out.length) html += `<p class="mi-muted cn-note">${esc(T('cn_chat_empty'))}</p>`;
        let prev = '';
        for (const m of ch.messages) {
            const d = new Date(m.at); const k = Number.isNaN(d.getTime()) ? '' : dayKey(d);
            if (k && k !== prev) { html += `<div class="cn-day">${esc(fmtDayLabel(m.at))}</div>`; prev = k; }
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
    // Si este negocio ya mandó comunicados, una franja arriba del chat los abre (la bandeja filtrada a este negocio)
    function annStrip(b) {
        const mine = C.announcements.filter((a) => a.clientId === C.cur);
        if (!mine.length) return '';
        const pend = mine.filter((a) => !a.enterado).length;
        return `<button type="button" class="cn-annstrip${pend ? ' pend' : ''}" data-act="conn-ann-biz" data-id="${Number(C.cur)}"><span class="cn-megaico">${ICON_MEGA}</span><span>${esc(T('cn_ann_strip', { name: b.name || '', n: mine.length }))}</span>${pend ? `<span class="mi-badge cn-badge" aria-label="${esc(T(pend === 1 ? 'cn_pending1' : 'cn_pending', { n: pend }))}">${pend}</span>` : ''}</button>`;
    }
    function chatView() {
        const ch = C.chat; const b = (ch && ch.biz) || {};
        const draft = C.drafts[C.cur] || '';
        const lk = look('biz', C.cur, b.name); const acc = pf ? pf.accStyle(lk.color) : '';
        // tocar el logo o el nombre abre la ficha del negocio; la paleta abre «Esta conversación» (mi-conn-pref.js)
        const who = pf ? `<button type="button" class="cn-headbtn" data-act="conn-pf-card" data-id="${Number(C.cur)}" data-from="chat" aria-label="${esc(lk.name)}">${logo(b)}</button><h1><button type="button" class="cn-headname" data-act="conn-pf-card" data-id="${Number(C.cur)}" data-from="chat">${esc(lk.name)}</button></h1>` : `${logo(b)}<h1>${esc(b.name || '')}</h1>`;
        return `<main class="mi-main cn cn-chat${pf ? pf.bgClass(lk.bg) : ''}"${acc ? ` style="${acc}"` : ''}><div class="cn-top"><div class="cn-head"><button type="button" class="mi-icon-btn cn-backbtn" data-act="conn-back" aria-label="${esc(T('cn_back'))}">${ICON_BACK}</button>${who}${pf ? pf.headBtn('biz') : ''}<button type="button" class="mi-icon-btn cn-bellbtn" data-act="conn-bell" aria-label="${esc(T('cn_bell'))}" title="${esc(T('cn_bell'))}">${ICON_BELL}</button></div>${annStrip(b)}</div>
            <div id="mi-conn-msgs" class="cn-msgs" role="log" aria-live="polite" aria-relevant="additions">${msgsHtml()}</div>
            <div class="cn-comp"><div class="cn-comp-row"><textarea id="mi-conn-text" class="cn-ta" data-act="conn-compose" rows="1" maxlength="${TEXT_MAX}" placeholder="${esc(T('cn_ph'))}" aria-label="${esc(T('cn_ph'))}">${esc(draft)}</textarea>
            <button type="button" class="mi-btn cn-send" id="mi-conn-send" data-act="conn-send"${draft.trim() ? '' : ' disabled'}>${esc(T('cn_send'))}</button></div>
            <small class="mi-muted cn-count" id="mi-conn-count">${esc(T('cn_count', { n: Array.from(draft).length, max: TEXT_MAX }))}</small></div></main>`;
    }
    async function openThread(clientId) {
        const id = Number(clientId); if (!id) return;
        const biz = C.threads.find((t) => t.clientId === id) || C.starters.find((s) => s.clientId === id) || (C.announcements.find((a) => a.clientId === id) || {}).business || { clientId: id, name: '' };
        const seq = ++C.seq;
        C.screen = 'chat'; C.cur = id; C.ann = null; C.chat = { biz, messages: [], hasMore: false, loaded: false, loading: true, error: '', olderBusy: false, notify: { level: 'name', custom: false } };
        H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/connect/with/${id}${q()}`);
            if (seq !== C.seq || C.cur !== id || !C.chat) return;
            C.chat.notify = out.notify || { level: 'name', custom: false };
            C.chat.biz = out.business || biz; C.chat.hasMore = !!out.hasMore; C.chat.loaded = true; C.chat.loading = false; C.chat.messages = [];
            addMessages(out.messages);
            const t = C.threads.find((x) => x.clientId === id); if (t) { t.unread = 0; syncUnread(); }
        } catch (e) {
            if (seq !== C.seq || C.cur !== id || !C.chat) return;
            C.chat.loading = false;
            if (e && e.code === 'BLOCKED' && pf) { pf.openCard(id, 'inbox'); return; } // bloqueado: se abre su ficha para poder desbloquearlo
            if (bad(e, true)) return;
            C.chat.error = err(e);
        }
        if (S.view === 'connect' && C.screen === 'chat') { if (!patchMsgs(true)) H.render(); scrollBottom(); }
    }
    async function older() {
        const ch = C.chat; if (!ch || ch.olderBusy || !ch.hasMore || !ch.messages.length) return;
        const id = C.cur; const first = ch.messages[0].id; ch.olderBusy = true; patchMsgs(false);
        const h0 = document.documentElement.scrollHeight; const y0 = window.scrollY;
        try {
            const out = await H.api('GET', `/connect/with/${id}?before=${first}`);
            if (C.cur !== id || !C.chat) return;
            addMessages(out.messages); ch.hasMore = !!out.hasMore;
        } catch (e) { bad(e); } finally { ch.olderBusy = false; }
        if (C.cur === id && S.view === 'connect') { patchMsgs(false); window.scrollTo(0, y0 + (document.documentElement.scrollHeight - h0)); }
    }

    // ---- mandar ----
    const composer = () => document.getElementById('mi-conn-text');
    function syncComposer() {
        const ta = composer(); if (!ta) return;
        const text = ta.value; ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; ta.style.overflowY = ta.scrollHeight > 120 ? 'auto' : 'hidden';
        const btn = document.getElementById('mi-conn-send'); if (btn) btn.disabled = !text.trim();
        const cnt = document.getElementById('mi-conn-count'); if (cnt) cnt.textContent = T('cn_count', { n: Array.from(text).length, max: TEXT_MAX });
    }
    const dropOut = (id, item) => { const list = C.outbox[id] || []; const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); };
    async function post(id, item) {
        item.state = 'sending'; if (C.cur === id) patchMsgs(true);
        try {
            const out = await H.api('POST', `/connect/with/${id}`, { text: item.text, key: item.key });
            dropOut(id, item);
            if (C.cur === id && C.chat) { addMessages([out.message]); patchMsgs(true); }
            const t = C.threads.find((x) => x.clientId === id);
            if (t && out.message) { t.last = { side: 'person', text: out.message.text, at: out.message.at }; t.at = out.message.at; }
        } catch (e) {
            if (e && (PERMANENT.includes(e.code) || GONE.includes(e.code))) {
                dropOut(id, item);
                if (!GONE.includes(e.code)) { // el texto vuelve al cuadro para corregirlo (sin pisar lo que ya se haya empezado a escribir)
                    C.drafts[id] = C.drafts[id] ? `${item.text}\n${C.drafts[id]}` : item.text;
                    const ta = composer(); if (C.cur === id && ta) { ta.value = C.drafts[id]; syncComposer(); }
                }
                if (C.cur === id) patchMsgs(false);
                bad(e);
                return;
            }
            item.state = 'failed'; // sin internet o falla del servidor: queda en la conversación con «Reintentar» (misma clave: no llega doble)
            if (C.cur === id) patchMsgs(true);
            if (e && e.code && e.code !== 'OFFLINE') bad(e);
        }
    }
    async function send() {
        if (C.screen !== 'chat' || !C.chat || !C.cur) return;
        const ta = composer(); const text = String(ta ? ta.value : C.drafts[C.cur] || '').trim();
        if (!text) return;
        const id = C.cur; const item = { key: newKey(), text, state: 'sending' };
        (C.outbox[id] = C.outbox[id] || []).push(item);
        C.drafts[id] = ''; if (ta) { ta.value = ''; syncComposer(); }
        await post(id, item);
    }

    // ---- refresco mientras se mira ----
    async function poll() {
        if (S.view !== 'connect' || !S.token || document.hidden || C.pollBusy || offline() || S.modal) return;
        C.pollBusy = true;
        try {
            if (C.screen === 'chat' && C.chat && C.chat.loaded) {
                const id = C.cur; const out = await H.api('GET', `/connect/with/${id}${lastId() ? `?after=${lastId()}` : ''}`);
                if (C.cur === id && C.screen === 'chat' && C.chat && out.messages && out.messages.length) {
                    const before = C.chat.messages.length; addMessages(out.messages);
                    if (C.chat.messages.length !== before) patchMsgs(false);
                }
            } else if (C.screen === 'space' && sx) { await sx.poll();
            } else if (C.screen === 'bzchat' && bz) { await bz.poll();
            } else if (C.screen === 'inbox' && bz && bz.mode() === 'biz') { await bz.pollInbox();
            } else if (C.screen === 'person' && pp) { await pp.poll();
            } else if (C.screen === 'inbox' && C.loaded) { await loadInbox(true); }
        } catch (e) { bad(e, true); } finally { C.pollBusy = false; }
    }
    setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
    window.addEventListener('online', poll);
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && ev.target && ev.target.id === 'mi-conn-text') { ev.preventDefault(); send(); } });

    // ---- piezas que mi-app.js pinta ----
    const view = () => (pf && (C.screen === 'card' || C.screen === 'search') ? pf.view() : C.screen === 'bzchat' && bz ? bz.chatView() : C.screen === 'person' && pp ? pp.view() : C.screen === 'pcard' && pp ? pp.cardView() : C.screen === 'space' && sx ? sx.view() : C.screen === 'chat' ? chatView() : C.screen === 'ann' ? annView() : inboxView());
    // La barra de abajo DENTRO de Conecta: las opciones del servicio y, a la izquierda, «Umbral» como círculo aparte (Daniel, 2026-12-19, opción D) para volver al menú inicial
    function nav() {
        return `<nav class="mi-nav cn-nav" aria-label="${esc(T('cn_title'))}"><div class="mi-nav-in"><button type="button" class="mi-tab mi-umb cn-umbral" data-act="conn-umbral" aria-label="${esc(T('cn_navUmbralAria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('cn_navUmbral'))}</span></button>`
            + `<button type="button" class="mi-tab" data-act="conn-tab" aria-current="page">${ICON_CHATS}<span>${esc(T('cn_navChats'))}</span></button></div></nav>`;
    }
    // El mosaico de Servicios (mi-app.js le pone el marco): verde azulado de Conecta
    const logoTile = `<span class="mi-svc-logo" style="--svc:#0F8A7A;--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;
    // Pieza 3: cuánto dice el aviso del teléfono de ESTA conversación (de fábrica «con el nombre»)
    function bellModal() {
        const name = (C.chat && C.chat.biz && C.chat.biz.name) || '';
        const cur = (C.chat && C.chat.notify && C.chat.notify.level) || 'name';
        const rows = LEVELS.map((lv) => `<button type="button" role="radio" class="cn-level${cur === lv ? ' on' : ''}" aria-checked="${cur === lv ? 'true' : 'false'}" data-act="conn-level" data-level="${lv}"><span class="cn-radio" aria-hidden="true"></span><span class="cn-rt"><b>${esc(T(`cn_lv_${lv}`))}</b><small>${esc(T(`cn_lv_${lv}_d`, { name }))}</small></span></button>`).join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-label="${esc(T('cn_bell_h'))}"><h2>${esc(T('cn_bell_h'))}</h2>
            <p class="mi-muted" style="margin:0">${esc(T('cn_bell_hint', { name }))}</p><div class="cn-levels" role="radiogroup" aria-label="${esc(T('cn_bell_h'))}">${rows}</div>
            <p class="mi-muted cn-priv" style="text-align:left">${esc(T('cn_bell_foot'))}</p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }
    async function setLevel(level) {
        const id = C.cur; if (!id || !C.chat || !LEVELS.includes(level)) return;
        try {
            const out = await H.api('PUT', `/connect/with/${id}/notify`, { level });
            if (C.chat && C.cur === id) C.chat.notify = (out && out.notify) || { level, custom: true };
            S.modal = null; H.render(); H.toast(T('cn_bell_saved'));
        } catch (e) { bad(e); }
    }
    function modal(m) {
        if (m.type === 'conn-bell') return bellModal();
        if (pf && /^conn-pf-/.test(m.type)) return pf.modal(m);
        if (sx && /^conn-sp-/.test(m.type)) return sx.modal(m);
        if (pp && /^conn-pp-/.test(m.type)) return pp.modal(m);
        if (bz && /^conn-bz-/.test(m.type)) return bz.modal(m);
        if (m.type !== 'conn-new') return '';
        const rows = C.starters.map((b) => `<button type="button" class="cn-row" data-act="conn-start" data-id="${Number(b.clientId)}">${logo(b)}<span class="cn-rt"><b>${esc(b.name || '')}</b><small>${esc((b.giroLabel && b.giroLabel[H.lang()]) || '')}</small></span></button>`).join('');
        const bizHead = sx ? `<h3 class="cn-sheet-h">${esc(T('cn_sheet_biz'))}</h3>` : '';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet" role="dialog" aria-modal="true" aria-label="${esc(T(sx ? 'cn_sheet_h' : 'cn_new_title'))}"><h2>${esc(T(sx ? 'cn_sheet_h' : 'cn_new_title'))}</h2>${bizHead}
            ${rows ? `<p class="mi-muted" style="margin:0">${esc(T('cn_new_hint'))}</p><div class="cn-list">${rows}</div>` : `<p class="mi-muted" style="margin:0">${esc(T('cn_new_empty'))}</p>`}${sx ? sx.newSheetExtras(pp ? { people: pp.newSheetBlock() + (bz ? bz.newSheetBlock() : '') } : undefined) : ''}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }
    function focus() { if (pf && S.modal && /^conn-pf-/.test(S.modal.type)) { pf.focus(); return; } if (sx && S.modal && /^conn-sp-/.test(S.modal.type)) { sx.focus(); return; } if (pp && S.modal && /^conn-pp-/.test(S.modal.type)) { pp.focus(); return; } if (bz && S.modal && /^conn-bz-/.test(S.modal.type)) { bz.focus(); return; } const b = document.querySelector('.mi-modal [data-act="conn-start"], .mi-modal .cn-level.on, .mi-modal [data-act="modal-close"]'); if (b) b.focus(); }

    // ---- eventos ----
    async function click(act, el) {
        if (pf && /^conn-pf-/.test(act) && await pf.click(act, el)) return;
        if (sx && /^conn-sp-/.test(act) && await sx.click(act, el)) return;
        if (pp && /^conn-pp-/.test(act) && await pp.click(act, el)) return;
        if (bz && /^conn-bz-/.test(act) && await bz.click(act, el)) return;
        switch (act) {
            case 'conn-open': open(); break;
            case 'conn-data-dl': await downloadData(); break;
            case 'conn-umbral': leave(); break;
            case 'conn-tab': case 'conn-back': toInbox(); break;
            case 'conn-filter': C.filter = el.dataset.f === 'ann' ? 'ann' : el.dataset.f === 'sp' && sx ? 'sp' : (el.dataset.f === 'pp' || el.dataset.f === 'biz') && pp ? el.dataset.f : 'all'; if (C.filter !== 'ann') C.bizFilter = 0; H.render(); break;
            case 'conn-ann-open': await openAnn(el.dataset.id); break;
            case 'conn-ann-ok': await enterado(el.dataset.id); break;
            case 'conn-ann-chat': S.modal = null; await openThread(el.dataset.id); break;
            case 'conn-ann-biz': C.seq += 1; C.filter = 'ann'; C.bizFilter = Number(el.dataset.id) || 0; C.screen = 'inbox'; C.cur = 0; C.chat = null; S.modal = null; H.render(); window.scrollTo(0, 0); loadInbox(true); break;
            case 'conn-ann-clear': C.bizFilter = 0; H.render(); break;
            case 'conn-bell': S.modal = { type: 'conn-bell' }; H.render(); break;
            case 'conn-level': await setLevel(el.dataset.level); break;
            case 'conn-new': S.modal = { type: 'conn-new' }; H.render(); if (!C.loaded) loadInbox(true); break;
            case 'conn-thread': case 'conn-start': S.modal = null; await openThread(el.dataset.id); break;
            case 'conn-reload': if (bz && (C.screen === 'bzchat' || (C.screen === 'inbox' && bz.mode() === 'biz'))) await bz.reopen(); else if (C.screen === 'person' && pp && pp.isOpen()) await pp.reopen(); else if (C.screen === 'pcard' && pp && pp.cardOpenId()) await pp.openCard(pp.cardOpenId()); else if (C.screen === 'space' && sx && sx.isOpen()) await sx.reopen(); else if (C.screen === 'chat' && C.cur) await openThread(C.cur); else { C.error = ''; await loadInbox(); } break;
            case 'conn-send': await send(); break;
            case 'conn-older': await older(); break;
            case 'conn-retry': { const id = C.cur; const item = (C.outbox[id] || []).find((o) => o.key === el.dataset.key); if (item) await post(id, item); break; }
            case 'conn-drop': { const id = C.cur; const item = (C.outbox[id] || []).find((o) => o.key === el.dataset.key); if (item) { dropOut(id, item); patchMsgs(false); } break; }
            default: break;
        }
    }
    // Al escribir se guarda el borrador sin repintar (así no se pierde el cursor)
    function input(event) {
        if (pf && pf.input(event)) return true;
        if (sx && sx.input(event)) return true;
        if (pp && pp.input(event)) return true;
        if (bz && bz.input(event)) return true;
        const t = event.target; if (!t || t.id !== 'mi-conn-text') return false;
        if (C.cur) C.drafts[C.cur] = t.value;
        syncComposer(); return true;
    }
    // La campana: «<negocio> te escribió.» o «<negocio> te mandó un comunicado.» (nunca el texto del mensaje)
    const noticeText = (n) => (n.kind === 'person-message' && pp ? pp.noticeName(n) : n.kind === 'space-message' && sx ? sx.noticeName(n) : T(n.kind === 'announcement' ? 'cn_n_ann' : 'cn_n_msg', { name: n.businessName || '' }));
    // ---- «Mis datos de Conecta» (Cuenta › Almacenamiento y datos): solo se ve si la persona ya tiene algo suyo en Conecta; descargar sirve AUNQUE Conecta esté apagado (es SU dato) ----
    function dataCard() {
        if (!(S.me && S.me.connect && S.me.connect.hasData)) return '';
        return `<section class="mi-card" id="mi-conn-mydata"><h2>${esc(T('cn_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cn_data_hint'))}</p><button type="button" class="mi-btn ghost block" data-act="conn-data-dl">${esc(T('cn_data_dl'))}</button></section>`;
    }
    let dlBusy = false;
    async function downloadData() {
        if (dlBusy) return; dlBusy = true;
        try {
            const res = await H.rawGet(`/connect/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-connect-data.txt' : 'mis-datos-de-conecta.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('cn_data_done'));
        } catch (e) { if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) H.fail(e, true); else H.toast(err(e)); } // OJO: aquí NO se usa bad(): sacaría a la persona de la pantalla de datos por un error de llave
        dlBusy = false;
    }
    const afterMe = () => { if (pp) pp.afterMe(); /* la bandeja se pide al abrir Conecta; un enlace de invitación abre la ventana de aceptar */ };
    function reset() { C = fresh(); if (sx) sx.reset(); if (pp) pp.reset(); if (bz) bz.reset(); if (pf) pf.reset(); }
    const purgeLocal = () => { /* nada se guarda en el aparato: los borradores viven solo en la memoria de la página */ };
    return { visible, view, nav, modal, focus, click, input, dataCard, afterMe, reset, open, leave, purgeLocal, noticeText, unread: () => (visible() ? Number(S.me.connect.unread) || 0 : 0), logo: logoTile, icon: ICON };
};
})();
