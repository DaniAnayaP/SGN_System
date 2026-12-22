// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CONECTA, PIEZA 9 (lote 4, Daniel, 2026-12-22): «TU NEGOCIO DESDE LA MISMA APP». Dentro de /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiConnBiz,
// y mi-conn.js lo arma con lo que comparte. Las rutas están en endConnectBizRoutes.js (/api/public/mi/connect/biz/*).
//   · Una persona que tiene una CUENTA del negocio (la que usa «Mensajes de clientes» en la Web o en la App 1) la LIGA a su Umbral con un código de un solo uso que dura 15 minutos y que la cuenta pide en
//     «Mensajes de clientes › Atender desde Umbral». No se escribe usuario ni contraseña aquí: nunca.
//   · Ya ligada, arriba de la bandeja sale el interruptor «Particular | Mi negocio». «Mi negocio» enseña las conversaciones de ese negocio con los filtros Todas · Sin leer · Mías · Resueltas y un buscador.
//   · Dentro de una conversación: contestar (solo si la cuenta tiene el botón «Responder»), poner una etiqueta, asignarla a alguien del negocio y marcarla «Resuelta». Quien la contesta firma con el nombre de su cuenta.
//   · Los permisos NO se copian: el servidor vuelve a leer la cuenta en cada petición. Si la desactivan, le quitan la pantalla, la cambian de compañía o le cierran las sesiones a la fuerza, la liga deja de servir
//     al instante («Quitar» la borra). Quitar la liga no toca la cuenta del negocio.
//   · El cliente final NUNCA ve las etiquetas, a quién se asignó ni si está resuelta: son notas internas del negocio.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse. El código de la liga solo vive en la memoria mientras se escribe.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        cn_bz_me: 'Particular', cn_bz_mine: 'Mi negocio', cn_bz_switch: 'Cómo usas Conecta', cn_bz_h: 'Mi negocio', cn_bz_manage: 'Mis negocios ligados', cn_bz_manage_aria: 'Administrar los negocios ligados',
        cn_bz_loading: 'Cargando…', cn_bz_none: 'Todavía no hay conversaciones con clientes.', cn_bz_none_filter: 'No hay conversaciones con ese filtro.', cn_bz_none_q: 'Nada coincide con «{q}».',
        cn_bz_f_all: 'Todas', cn_bz_f_unread: 'Sin leer', cn_bz_f_mine: 'Mías', cn_bz_f_resolved: 'Resueltas', cn_bz_f_label: 'Filtrar las conversaciones del negocio',
        cn_bz_search_ph: 'Buscar por nombre, celular o etiqueta', cn_bz_search_aria: 'Buscar en las conversaciones del negocio',
        cn_bz_as: 'Atiendes como {account}', cn_bz_view_only: 'Tu cuenta solo puede ver: no puede responder ni etiquetar.', cn_bz_pick: 'Elige el negocio',
        cn_bz_lost_h: 'Esta liga ya no sirve', cn_bz_lost: 'La cuenta del negocio ya no tiene acceso a esta pantalla: la desactivaron, le cambiaron los permisos o le cerraron la sesión. Quita esta liga; si te dan acceso otra vez, pide un código nuevo.', cn_bz_remove: 'Quitar esta liga', cn_bz_relink: 'Ligar con un código nuevo',
        cn_bz_tag_none: 'Sin etiqueta', cn_bz_tag_cita: 'Cita', cn_bz_tag_urgente: 'Urgente', cn_bz_tag_duda: 'Duda', cn_bz_tag_factura: 'Factura', cn_bz_resolved: 'Resuelta', cn_bz_state: 'Estado', cn_bz_state_open: 'Abierta', cn_bz_assigned: 'Asignada a {name}', cn_bz_unassigned: 'Sin asignar', cn_bz_you: 'tú',
        cn_bz_back: 'Volver a las conversaciones del negocio', cn_bz_ph: 'Escribe la respuesta', cn_bz_chat_empty: 'Todavía no hay mensajes en esta conversación.', cn_bz_customer: 'Cliente', cn_bz_blocked: 'Este cliente bloqueó a tu negocio: ya no puede recibir mensajes.', cn_bz_priv: 'Estas notas (etiqueta, asignación y resuelta) las ve solo tu negocio; el cliente nunca.',
        cn_bz_tag_h: 'Etiqueta', cn_bz_tag_hint: 'Para ordenar tus conversaciones. El cliente no la ve.', cn_bz_assign_h: 'Asignar a', cn_bz_assign_hint: 'Elige a quién del negocio le toca. El cliente no lo ve.', cn_bz_assign_none: 'Sin asignar',
        cn_bz_do_resolve: 'Marcar como resuelta', cn_bz_do_reopen: 'Volver a abrir', cn_bz_saved: 'Listo, guardado.', cn_bz_resolved_toast: 'Conversación resuelta.', cn_bz_reopened_toast: 'Conversación abierta otra vez.',
        cn_bz_sheet_h: 'Atender mi negocio', cn_bz_sheet_d: 'Liga tu cuenta del negocio con un código', cn_bz_link_btn: 'Tengo un código de mi negocio',
        cn_bz_link_h: 'Ligar mi negocio', cn_bz_link_hint: 'En «Mensajes de clientes» (Web o App del negocio) toca «Atender desde Umbral»: te da un código que dura 15 minutos y sirve una sola vez. Escríbelo aquí. Nunca escribas aquí tu usuario ni tu contraseña.', cn_bz_link_ph: 'Código', cn_bz_link_go: 'Ligar',
        cn_bz_link_ok: 'Listo: ya puedes atender a {name}.', cn_bz_link_already: 'Esa cuenta ya estaba ligada.',
        cn_bz_mg_h: 'Mis negocios ligados', cn_bz_mg_hint: 'Quitar una liga solo te deja de mostrar ese negocio aquí. Tu cuenta del negocio no se toca.', cn_bz_mg_empty: 'No tienes negocios ligados.', cn_bz_mg_add: 'Ligar otro negocio', cn_bz_mg_off: 'Sin acceso', cn_bz_mg_unread: '{n} sin leer', cn_bz_removed: 'Liga quitada.', cn_bz_remove_q: 'Quitar',
        cn_e_LINK_INVALID: 'Ese código no sirve: venció (dura 15 minutos), ya se usó o está mal escrito. Pide uno nuevo en «Mensajes de clientes».', cn_e_BIZ_ACCESS_LOST: 'La cuenta del negocio ya no tiene acceso a esta pantalla. Quita esta liga o pide un código nuevo.', cn_e_EC_FORBIDDEN: 'Tu cuenta del negocio no tiene permiso para eso.',
        cn_e_MAX_LINKS: 'Ya ligaste el máximo de negocios. Quita uno para ligar otro.', cn_e_CONN_PERSON_BLOCKED: 'Este cliente bloqueó a tu negocio: no se le puede escribir.', cn_e_ASSIGN_NOT_STAFF: 'Esa cuenta ya no puede ver «Mensajes de clientes»: elige a otra persona.', cn_e_ASSIGN: 'No se pudo asignar a esa persona.', cn_e_TAG: 'Esa etiqueta no existe.',
        // Modo ayuda
        m_conn_bz_mode: 'Cambia entre tus conversaciones de siempre («Particular») y las de tu negocio («Mi negocio»).', m_conn_bz_mode_e: 'Pasas a «Mi negocio» para contestar a un cliente.', m_conn_bz_pick: 'Cambia de negocio si ligaste más de uno.', m_conn_bz_pick_e: 'Atiendes la barbería y también la tienda.',
        m_conn_bz_filter: 'Filtra las conversaciones del negocio: todas, sin leer, las asignadas a ti o las ya resueltas.', m_conn_bz_filter_e: 'Tocas «Mías» para ver solo lo que te toca.', m_conn_bz_search: 'Busca por nombre del cliente, su celular (tapado) o la etiqueta.', m_conn_bz_search_e: 'Escribes «cita».',
        m_conn_bz_open: 'Abre la conversación con ese cliente para leerla y contestar.', m_conn_bz_open_e: 'Contestas que sí hay lugar a las cinco.', m_conn_bz_back: 'Regresa a las conversaciones del negocio.', m_conn_bz_back_e: 'Terminaste de contestar.', m_conn_bz_send: 'Manda tu respuesta al cliente. Va firmada con el nombre de tu cuenta del negocio.', m_conn_bz_send_e: 'Escribes «Sí, a las cinco hay lugar» y tocas «Enviar».',
        m_conn_bz_tag: 'Abre la lista de etiquetas para esta conversación. Es una nota interna: el cliente no la ve.', m_conn_bz_tag_e: 'La marcas como «Cita».', m_conn_bz_tag_do: 'Guarda esa etiqueta en la conversación.', m_conn_bz_tag_do_e: 'Eliges «Urgente».',
        m_conn_bz_assign: 'Abre la lista de personas de tu negocio para asignarles esta conversación. El cliente no lo ve.', m_conn_bz_assign_e: 'Se la asignas a Lorena.', m_conn_bz_assign_do: 'Asigna la conversación a esa persona, o la deja sin asignar.', m_conn_bz_assign_do_e: 'Eliges «Yo».',
        m_conn_bz_resolve: 'Marca la conversación como resuelta (sale de «Todas» y queda en «Resueltas») o la vuelve a abrir. Si el cliente escribe otra vez, se abre sola.', m_conn_bz_resolve_e: 'Ya contestaste y no falta nada.',
        m_conn_bz_link: 'Abre la ventana para ligar tu cuenta del negocio con un código.', m_conn_bz_link_e: 'Quieres contestar a tus clientes desde Umbral.', m_conn_bz_link_go: 'Revisa el código y liga tu cuenta del negocio. Dura 15 minutos y sirve una sola vez.', m_conn_bz_link_go_e: 'Escribes el código que te dio «Mensajes de clientes».', m_conn_bz_code: 'Aquí escribes el código de 12 letras y números que te dio «Atender desde Umbral».', m_conn_bz_code_e: 'Escribes el código que te dio la Web.',
        m_conn_bz_manage: 'Abre la lista de tus negocios ligados para quitarlos o ligar otro.', m_conn_bz_manage_e: 'Dejaste ese trabajo y quitas la liga.', m_conn_bz_remove: 'Quita esa liga: dejas de ver ese negocio aquí. Tu cuenta del negocio no se toca.', m_conn_bz_remove_e: 'La cuenta ya no tiene acceso.', m_conn_bz_relink: 'Abre la ventana para ligar de nuevo con un código nuevo.', m_conn_bz_relink_e: 'Te devolvieron el acceso.',
    },
    en: {
        cn_bz_me: 'Personal', cn_bz_mine: 'My business', cn_bz_switch: 'How you use Connect', cn_bz_h: 'My business', cn_bz_manage: 'Linked businesses', cn_bz_manage_aria: 'Manage the linked businesses',
        cn_bz_loading: 'Loading…', cn_bz_none: 'There are no conversations with customers yet.', cn_bz_none_filter: 'There are no conversations with that filter.', cn_bz_none_q: 'Nothing matches “{q}”.',
        cn_bz_f_all: 'All', cn_bz_f_unread: 'Unread', cn_bz_f_mine: 'Mine', cn_bz_f_resolved: 'Resolved', cn_bz_f_label: 'Filter the business conversations',
        cn_bz_search_ph: 'Search by name, phone or tag', cn_bz_search_aria: 'Search the business conversations',
        cn_bz_as: 'You are attending as {account}', cn_bz_view_only: 'Your account can only view: it cannot reply or tag.', cn_bz_pick: 'Choose the business',
        cn_bz_lost_h: 'This link no longer works', cn_bz_lost: 'The business account no longer has access to this screen: it was deactivated, its permissions changed or its session was closed. Remove this link; if they give you access again, ask for a new code.', cn_bz_remove: 'Remove this link', cn_bz_relink: 'Link with a new code',
        cn_bz_tag_none: 'No tag', cn_bz_tag_cita: 'Appointment', cn_bz_tag_urgente: 'Urgent', cn_bz_tag_duda: 'Question', cn_bz_tag_factura: 'Invoice', cn_bz_resolved: 'Resolved', cn_bz_state: 'Status', cn_bz_state_open: 'Open', cn_bz_assigned: 'Assigned to {name}', cn_bz_unassigned: 'Unassigned', cn_bz_you: 'you',
        cn_bz_back: 'Back to the business conversations', cn_bz_ph: 'Write the reply', cn_bz_chat_empty: 'There are no messages in this conversation yet.', cn_bz_customer: 'Customer', cn_bz_blocked: 'This customer blocked your business: they can no longer receive messages.', cn_bz_priv: 'These notes (tag, assignment and resolved) are seen only by your business; the customer never sees them.',
        cn_bz_tag_h: 'Tag', cn_bz_tag_hint: 'To organize your conversations. The customer does not see it.', cn_bz_assign_h: 'Assign to', cn_bz_assign_hint: 'Choose who at the business is in charge. The customer does not see it.', cn_bz_assign_none: 'Unassigned',
        cn_bz_do_resolve: 'Mark as resolved', cn_bz_do_reopen: 'Reopen', cn_bz_saved: 'Done, saved.', cn_bz_resolved_toast: 'Conversation resolved.', cn_bz_reopened_toast: 'Conversation reopened.',
        cn_bz_sheet_h: 'Attend my business', cn_bz_sheet_d: 'Link your business account with a code', cn_bz_link_btn: 'I have a code from my business',
        cn_bz_link_h: 'Link my business', cn_bz_link_hint: 'In “Customer messages” (Web or the business app) tap “Attend from Umbral”: it gives you a code that lasts 15 minutes and works once. Type it here. Never type your username or password here.', cn_bz_link_ph: 'Code', cn_bz_link_go: 'Link',
        cn_bz_link_ok: 'Done: you can now attend {name}.', cn_bz_link_already: 'That account was already linked.',
        cn_bz_mg_h: 'Linked businesses', cn_bz_mg_hint: 'Removing a link only stops showing that business here. Your business account is not touched.', cn_bz_mg_empty: 'You have no linked businesses.', cn_bz_mg_add: 'Link another business', cn_bz_mg_off: 'No access', cn_bz_mg_unread: '{n} unread', cn_bz_removed: 'Link removed.', cn_bz_remove_q: 'Remove',
        cn_e_LINK_INVALID: 'That code does not work: it expired (it lasts 15 minutes), it was already used or it is mistyped. Ask for a new one in “Customer messages”.', cn_e_BIZ_ACCESS_LOST: 'The business account no longer has access to this screen. Remove this link or ask for a new code.', cn_e_EC_FORBIDDEN: 'Your business account does not have permission for that.',
        cn_e_MAX_LINKS: 'You already linked the maximum number of businesses. Remove one to link another.', cn_e_CONN_PERSON_BLOCKED: 'This customer blocked your business: you cannot write to them.', cn_e_ASSIGN_NOT_STAFF: 'That account can no longer see “Customer messages”: choose someone else.', cn_e_ASSIGN: 'Could not assign that person.', cn_e_TAG: 'That tag does not exist.',
        m_conn_bz_mode: 'Switches between your usual conversations (“Personal”) and your business’s (“My business”).', m_conn_bz_mode_e: 'You go to “My business” to answer a customer.', m_conn_bz_pick: 'Changes business if you linked more than one.', m_conn_bz_pick_e: 'You attend the barbershop and also the shop.',
        m_conn_bz_filter: 'Filters the business conversations: all, unread, the ones assigned to you or the already resolved.', m_conn_bz_filter_e: 'You tap “Mine” to see only what is yours.', m_conn_bz_search: 'Searches by the customer’s name, their phone (masked) or the tag.', m_conn_bz_search_e: 'You type “appointment”.',
        m_conn_bz_open: 'Opens the conversation with that customer to read and answer.', m_conn_bz_open_e: 'You answer that there is room at five.', m_conn_bz_back: 'Goes back to the business conversations.', m_conn_bz_back_e: 'You finished answering.', m_conn_bz_send: 'Sends your reply to the customer. It is signed with your business account’s name.', m_conn_bz_send_e: 'You write “Yes, there is room at five” and tap “Send”.',
        m_conn_bz_tag: 'Opens the tag list for this conversation. It is an internal note: the customer does not see it.', m_conn_bz_tag_e: 'You mark it as “Appointment”.', m_conn_bz_tag_do: 'Saves that tag on the conversation.', m_conn_bz_tag_do_e: 'You choose “Urgent”.',
        m_conn_bz_assign: 'Opens the list of people at your business to assign this conversation to. The customer does not see it.', m_conn_bz_assign_e: 'You assign it to Lorena.', m_conn_bz_assign_do: 'Assigns the conversation to that person, or leaves it unassigned.', m_conn_bz_assign_do_e: 'You choose “Me”.',
        m_conn_bz_resolve: 'Marks the conversation as resolved (it leaves “All” and stays in “Resolved”) or reopens it. If the customer writes again, it reopens by itself.', m_conn_bz_resolve_e: 'You already answered and nothing is missing.',
        m_conn_bz_link: 'Opens the window to link your business account with a code.', m_conn_bz_link_e: 'You want to answer your customers from Umbral.', m_conn_bz_link_go: 'Checks the code and links your business account. It lasts 15 minutes and works once.', m_conn_bz_link_go_e: 'You type the code “Customer messages” gave you.', m_conn_bz_code: 'Here you type the 12-character code that “Attend from Umbral” gave you.', m_conn_bz_code_e: 'You type the code the Web gave you.',
        m_conn_bz_manage: 'Opens the list of your linked businesses to remove them or link another.', m_conn_bz_manage_e: 'You left that job and remove the link.', m_conn_bz_remove: 'Removes that link: you stop seeing that business here. Your business account is not touched.', m_conn_bz_remove_e: 'The account no longer has access.', m_conn_bz_relink: 'Opens the window to link again with a new code.', m_conn_bz_relink_e: 'Access was given back to you.',
    },
};

const FILTERS = ['all', 'unread', 'mine', 'resolved'];
const TAG_KEYS = ['cita', 'urgente', 'duda', 'factura'];
const Q_MIN = 2; const Q_MAX = 60; const DEBOUNCE_MS = 350;
const BZ_PERMANENT = ['EMPTY', 'TOO_LONG', 'CARD', 'DAY_LIMIT', 'CONN_PERSON_BLOCKED', 'EC_FORBIDDEN'];
const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON_BACK = svg('<path d="m15 6-6 6 6 6"/>');
const ICON_STORE = svg('<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5"/><path d="M10 20v-4.5h4V20"/>');
const ICON_TAG = svg('<path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1 1 0 0 1 0 1.4l-7.1 7.1a1 1 0 0 1-1.4 0z"/><circle cx="8" cy="8" r="1.3"/>');
const ICON_USER = svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>');
const ICON_CHECK = svg('<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.5 2.5 4.5-5"/>');
const ICON_SEARCH = svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>');
const ICON_SETTINGS = svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>');

window.MiConnBiz = function MiConnBiz(H, X) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    const C = () => X.C();
    const TEXT_MAX = X.TEXT_MAX;
    const fresh = () => ({
        links: [], loaded: false, max: 10, mode: 'me', cur: 0, inbox: null, loading: false, error: '', filter: 'all', q: '', seq: 0, timer: 0,
        thread: null, chat: null, drafts: {}, outbox: {}, busy: false, link: null, lost: {},
    });
    let B = fresh();

    // ---- las ligas de esta persona ----
    const hasLinks = () => B.links.length > 0;
    const linkOf = (id) => B.links.find((l) => l.id === Number(id)) || null;
    const curLink = () => linkOf(B.cur) || null;
    const mode = () => B.mode;
    async function load(quiet) {
        try {
            const out = await H.api('GET', '/connect/biz');
            B.links = Array.isArray(out.links) ? out.links : []; B.max = out.max || B.max; B.loaded = true;
            if (!B.links.some((l) => l.id === B.cur)) B.cur = (B.links.find((l) => l.ok) || B.links[0] || { id: 0 }).id;
            if (!B.links.length) { B.mode = 'me'; B.inbox = null; }
        } catch (e) { if (!quiet) X.bad(e); else X.bad(e, true); }
        if (S.view === 'connect' && !S.modal && C().screen === 'inbox') H.render();
    }
    const bizUnread = () => B.links.reduce((s, l) => s + (l.ok ? Number(l.unread) || 0 : 0), 0);

    // ---- el interruptor «Particular | Mi negocio» ----
    function switchHtml() {
        if (!hasLinks()) return '';
        const n = bizUnread();
        const tab = (m, label, extra) => `<button type="button" role="tab" class="cbz-tab${B.mode === m ? ' on' : ''}" aria-selected="${B.mode === m ? 'true' : 'false'}" data-act="conn-bz-mode" data-m="${m}">${esc(label)}${extra || ''}</button>`;
        return `<div class="cbz-switch" role="tablist" aria-label="${esc(T('cn_bz_switch'))}">${tab('me', T('cn_bz_me'))}${tab('biz', T('cn_bz_mine'), n && B.mode !== 'biz' ? `<span class="mi-badge cn-badge" aria-label="${esc(T(n === 1 ? 'cn_unread1' : 'cn_unread', { n }))}">${n > 99 ? '99+' : n}</span>` : '')}</div>`;
    }
    function setMode(m) {
        if (m === 'biz' && !hasLinks()) return;
        B.mode = m === 'biz' ? 'biz' : 'me';
        const c = C(); c.screen = 'inbox'; c.cur = 0; c.chat = null; B.thread = null; B.chat = null; S.modal = null;
        H.render(); window.scrollTo(0, 0);
        if (B.mode === 'biz') loadInbox(); else X.reloadInbox();
    }

    // ---- la bandeja del negocio ----
    const qs = () => { const p = []; if (B.filter !== 'all') p.push(`filter=${B.filter}`); if (B.q.trim()) p.push(`q=${encodeURIComponent(B.q.trim().slice(0, Q_MAX))}`); return p.length ? `?${p.join('&')}` : ''; };
    function lostLink(id) { B.lost[id] = true; const l = linkOf(id); if (l) l.ok = false; B.inbox = null; B.thread = null; B.chat = null; const c = C(); if (c.screen === 'bzchat') c.screen = 'inbox'; if (S.view === 'connect') H.render(); }
    // Errores de las rutas del negocio. → true si ya se atendió (la liga se perdió o se quitó)
    function handle(e, quiet) {
        if (e && e.code === 'BIZ_ACCESS_LOST') { lostLink(B.cur); if (!quiet) H.toast(X.err(e)); return true; }
        if (e && e.code === 'NOT_FOUND') { H.toast(T('cn_e_BIZ_ACCESS_LOST')); load(true); B.inbox = null; const c = C(); if (c.screen === 'bzchat') c.screen = 'inbox'; if (S.view === 'connect') H.render(); return true; }
        return false;
    }
    async function loadInbox(quiet) {
        const id = B.cur; const l = curLink(); if (!id || !l) return;
        if (!l.ok || B.lost[id]) { B.inbox = null; if (S.view === 'connect') H.render(); return; }
        const seq = ++B.seq;
        if (!quiet) { B.loading = true; B.error = ''; if (!B.inbox) H.render(); }
        try {
            const out = await H.api('GET', `/connect/biz/${id}/inbox${qs()}`);
            if (seq !== B.seq || B.cur !== id) return;
            B.inbox = out; B.loading = false; B.error = ''; delete B.lost[id];
        } catch (e) {
            if (seq !== B.seq) return;
            B.loading = false;
            if (handle(e, quiet)) return;
            if (X.bad(e, true)) return;
            if (!B.inbox) B.error = X.err(e); else if (!quiet) H.toast(X.err(e));
        }
        if (S.view === 'connect' && C().screen === 'inbox' && B.mode === 'biz' && (!S.modal || S.modal.type === 'conn-new')) patchList(); // sin repintar todo: así no se pierde lo que se escribe en el buscador
    }
    const tagLabel = (t) => T(`cn_bz_tag_${t || 'none'}`);
    function threadRow(t) {
        const m = t.meta || {}; const un = Number(t.unread) || 0;
        const last = t.last && typeof t.last.text === 'string' ? `${t.last.side === 'biz' ? T('cn_you') : ''}${t.last.text}` : '';
        const badges = `${m.tag ? `<span class="cbz-tag tag-${esc(m.tag)}">${ICON_TAG}${esc(tagLabel(m.tag))}</span>` : ''}${m.resolved ? `<span class="cbz-tag done">${ICON_CHECK}${esc(T('cn_bz_resolved'))}</span>` : ''}${m.assignedTo ? `<span class="cbz-tag who">${ICON_USER}${esc(m.assignedTo === (B.inbox && B.inbox.me) ? T('cn_bz_you') : (m.assignedName || '').split(/\s+/)[0])}</span>` : ''}`;
        const aria = un ? `, ${T(un === 1 ? 'cn_unread1' : 'cn_unread', { n: un })}` : '';
        return `<button type="button" class="cn-row${un ? ' unread' : ''}" data-act="conn-bz-open" data-id="${Number(t.id)}" aria-label="${esc(`${t.name || T('cn_bz_customer')}${aria}`)}"><span class="cn-logo cpp-av" style="--c:#4A5A8A;--k:#ffffff" aria-hidden="true">${esc((Array.from(String(t.name || '?').trim())[0] || '?').toUpperCase())}</span>
            <span class="cn-rt"><b>${esc(t.name || T('cn_bz_customer'))}</b><small>${esc(last)}</small>${badges ? `<span class="cbz-tags">${badges}</span>` : ''}</span>
            <span class="cn-meta"><span>${esc(t.at ? X.fmtShort(t.at) : '')}</span>${un ? `<span class="mi-badge cn-badge">${un > 99 ? '99+' : un}</span>` : ''}</span></button>`;
    }
    function chipsHtml() {
        const c = (B.inbox && B.inbox.counts) || {};
        return `<div class="cn-chips" role="group" aria-label="${esc(T('cn_bz_f_label'))}">${FILTERS.map((f) => `<button type="button" class="cn-chip${B.filter === f ? ' on' : ''}" data-act="conn-bz-filter" data-f="${f}" aria-pressed="${B.filter === f ? 'true' : 'false'}">${esc(T(`cn_bz_f_${f}`))}${Number(c[f]) ? ` <span class="cbz-n">${Number(c[f])}</span>` : ''}</button>`).join('')}</div>`;
    }
    function listHtml() {
        if (B.loading && !B.inbox) return `<section class="mi-card"><p class="mi-muted" role="status" style="margin:0">${esc(T('cn_bz_loading'))}</p></section>`;
        if (B.error && !B.inbox) return `<section class="mi-card"><p class="mi-empty">${esc(B.error)}</p><button type="button" class="mi-btn block" data-act="conn-bz-reload">${esc(T('cn_retry'))}</button></section>`;
        const list = (B.inbox && B.inbox.threads) || [];
        if (!list.length) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(B.q.trim() ? T('cn_bz_none_q', { q: B.q.trim() }) : B.filter !== 'all' ? T('cn_bz_none_filter') : T('cn_bz_none'))}</p></section>`;
        return `<section class="mi-card cn-list" aria-label="${esc(T('cn_bz_h'))}">${list.map(threadRow).join('')}</section>`;
    }
    function patchList() { const el = document.getElementById('cn-bz-list'); if (el) { el.innerHTML = listHtml(); const ch = document.getElementById('cn-bz-chips'); if (ch) ch.innerHTML = chipsHtml(); } else H.render(); }
    function pickerHtml() {
        if (B.links.length < 2) return '';
        return `<div class="cn-chips cbz-pick" role="group" aria-label="${esc(T('cn_bz_pick'))}">${B.links.map((l) => `<button type="button" class="cn-chip${l.id === B.cur ? ' on' : ''}" data-act="conn-bz-pick" data-id="${Number(l.id)}" aria-pressed="${l.id === B.cur ? 'true' : 'false'}">${esc((l.business && (l.business.shortName || l.business.name)) || '')}${l.ok && Number(l.unread) ? ` <span class="cbz-n">${Number(l.unread)}</span>` : ''}${l.ok ? '' : ' ⚠'}</button>`).join('')}</div>`;
    }
    function inboxView() {
        const l = curLink();
        const top = `<div class="cn-top cbz-top"><h1>${esc(T('cn_bz_h'))}</h1><button type="button" class="mi-icon-btn" data-act="conn-bz-manage" aria-label="${esc(T('cn_bz_manage_aria'))}" title="${esc(T('cn_bz_manage'))}">${ICON_SETTINGS}</button></div>${switchHtml()}`;
        if (!l) return `<main class="mi-main cn">${top}<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('cn_bz_mg_empty'))}</p></section></main>`;
        const bizName = (l.business && l.business.name) || '';
        const head = `<section class="mi-card cbz-head">${X.logo(l.business || {})}<span class="cn-rt"><b>${esc(bizName)}</b><small>${esc(T('cn_bz_as', { account: l.account || '' }))}</small></span></section>`;
        if (!l.ok || B.lost[l.id]) {
            return `<main class="mi-main cn">${top}${pickerHtml()}${head}<section class="mi-card cbz-lost" role="alert"><b>${esc(T('cn_bz_lost_h'))}</b><p class="mi-muted" style="margin:0">${esc(T('cn_bz_lost'))}</p>
                <button type="button" class="mi-btn block" data-act="conn-bz-remove" data-id="${Number(l.id)}">${esc(T('cn_bz_remove'))}</button><button type="button" class="mi-btn ghost block" data-act="conn-bz-link">${esc(T('cn_bz_relink'))}</button></section></main>`;
        }
        const ab = (B.inbox && B.inbox.abilities) || {};
        return `<main class="mi-main cn cbz">${top}${pickerHtml()}${head}${B.inbox && !ab.canReply ? `<p class="cn-locked" role="note">${esc(T('cn_bz_view_only'))}</p>` : ''}
            <div id="cn-bz-chips">${chipsHtml()}</div>
            <div class="cbz-search"><span class="cbz-search-i" aria-hidden="true">${ICON_SEARCH}</span><input id="cn-bz-q" class="cp-input" type="search" enterkeyhint="search" maxlength="${Q_MAX}" autocomplete="off" data-act="conn-bz-q" placeholder="${esc(T('cn_bz_search_ph'))}" aria-label="${esc(T('cn_bz_search_aria'))}" value="${esc(B.q)}"></div>
            <div id="cn-bz-list">${listHtml()}</div><p class="mi-muted cn-priv">${esc(T('cn_bz_priv'))}</p></main>`;
    }

    // ---- una conversación del negocio ----
    const lastId = () => { const m = B.chat && B.chat.messages; return m && m.length ? m[m.length - 1].id : 0; };
    function addMessages(list) {
        const ch = B.chat; if (!ch) return;
        const at = new Set(ch.messages.map((m) => m.id));
        for (const m of list || []) if (m && Number.isInteger(m.id) && !at.has(m.id)) { ch.messages.push(m); at.add(m.id); }
        ch.messages.sort((a, b) => a.id - b.id);
    }
    const nearBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 140;
    const scrollBottom = () => window.scrollTo(0, document.documentElement.scrollHeight);
    async function openThread(tid) {
        const id = B.cur; const t = Number(tid); if (!id || !t) return;
        const c = C(); const seq = ++c.seq; const row = ((B.inbox && B.inbox.threads) || []).find((x) => x.id === t) || null;
        c.screen = 'bzchat'; c.cur = 0; c.chat = null; S.modal = null;
        B.thread = t; B.chat = { name: (row && row.name) || '', phone: (row && row.phone) || '', blocked: !!(row && row.blocked), meta: (row && row.meta) || { tag: '', assignedTo: null, assignedName: '', resolved: false }, messages: [], hasMore: false, loaded: false, loading: true, error: '', olderBusy: false, abilities: (B.inbox && B.inbox.abilities) || {} };
        H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/connect/biz/${id}/threads/${t}`);
            if (seq !== c.seq || B.thread !== t || !B.chat) return;
            const th = out.thread || {}; B.chat.name = th.name || B.chat.name; B.chat.phone = th.phone || B.chat.phone; B.chat.blocked = !!th.blocked; B.chat.meta = th.meta || B.chat.meta; B.chat.abilities = out.abilities || B.chat.abilities;
            B.chat.hasMore = !!out.hasMore; B.chat.loaded = true; B.chat.loading = false; B.chat.messages = []; addMessages(out.messages);
            if (row) row.unread = 0;
        } catch (e) {
            if (seq !== c.seq || B.thread !== t || !B.chat) return;
            B.chat.loading = false;
            if (handle(e)) return;
            if (X.bad(e, true)) return;
            B.chat.error = X.err(e);
        }
        if (S.view === 'connect' && c.screen === 'bzchat') { H.render(); scrollBottom(); }
    }
    function msgHtml(m) {
        const mine = m.side === 'biz';
        const who = mine ? (m.by || '') : T('cn_bz_customer');
        return `<div class="cn-m ${mine ? 'me' : 'biz'}" data-mid="${Number(m.id)}"><div class="cn-b">${esc(m.text)}</div><small>${esc([who, X.fmtClock(m.at)].filter(Boolean).join(' · '))}</small></div>`;
    }
    function outHtml(o) {
        const failed = o.state === 'failed';
        return `<div class="cn-m me pending${failed ? ' failed' : ''}"><div class="cn-b">${esc(o.text)}</div><small>${esc(failed ? T('cn_failed') : T('cn_sending'))}${failed ? ` · <button type="button" class="cn-link" data-act="conn-bz-retry" data-key="${esc(o.key)}">${esc(T('cn_msg_retry'))}</button> · <button type="button" class="cn-link" data-act="conn-bz-drop" data-key="${esc(o.key)}">${esc(T('cn_msg_drop'))}</button>` : ''}</small></div>`;
    }
    function msgsHtml() {
        const ch = B.chat; if (!ch) return '';
        if (ch.loading && !ch.loaded) return `<p class="mi-muted cn-note" role="status">${esc(T('cn_bz_loading'))}</p>`;
        if (ch.error && !ch.loaded) return `<div class="cn-note"><p class="mi-empty">${esc(ch.error)}</p><button type="button" class="mi-btn" data-act="conn-reload">${esc(T('cn_retry'))}</button></div>`;
        const out = B.outbox[B.thread] || [];
        let html = ch.hasMore ? `<button type="button" class="mi-btn ghost cn-older" data-act="conn-bz-older"${ch.olderBusy ? ' disabled' : ''}>${esc(ch.olderBusy ? T('cn_loading') : T('cn_older'))}</button>` : '';
        if (!ch.messages.length && !out.length) html += `<p class="mi-muted cn-note">${esc(T('cn_bz_chat_empty'))}</p>`;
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
    const setBar = () => { const t = document.querySelector('.mi-top'); const h = t ? Math.round(t.getBoundingClientRect().height + (parseFloat(getComputedStyle(t).top) || 0)) : 0; if (h > 0) document.documentElement.style.setProperty('--cn-bar', `${h}px`); };
    window.addEventListener('resize', setBar);
    function metaBar(ch) {
        const m = ch.meta || {}; const can = !!(ch.abilities && ch.abilities.canReply);
        const who = m.assignedTo ? (m.assignedTo === (B.inbox && B.inbox.me) ? T('cn_bz_you') : (m.assignedName || '').split(/\s+/)[0]) : T('cn_bz_unassigned');
        const btn = (act, icon, label, value, on, aria) => `<button type="button" class="cbz-meta${on ? ' on' : ''}" data-act="${act}"${aria ? ` aria-label="${esc(aria)}"` : ''}${can ? '' : ' disabled'}>${icon}<span class="cn-rt"><small>${esc(label)}</small><b>${esc(value)}</b></span></button>`;
        return `<div class="cbz-metabar" role="group" aria-label="${esc(T('cn_bz_priv'))}">${btn('conn-bz-tag', ICON_TAG, T('cn_bz_tag_h'), tagLabel(m.tag), !!m.tag)}${btn('conn-bz-assign', ICON_USER, T('cn_bz_assign_h'), who, !!m.assignedTo)}${btn('conn-bz-resolve', ICON_CHECK, T('cn_bz_state'), T(m.resolved ? 'cn_bz_resolved' : 'cn_bz_state_open'), !!m.resolved, T(m.resolved ? 'cn_bz_do_reopen' : 'cn_bz_do_resolve'))}</div>`;
    }
    function composerHtml(ch, draft) {
        if (ch.blocked) return `<div class="cn-comp"><p class="cn-locked" role="note">${esc(T('cn_bz_blocked'))}</p></div>`;
        if (!(ch.abilities && ch.abilities.canReply)) return `<div class="cn-comp"><p class="cn-locked" role="note">${esc(T('cn_bz_view_only'))}</p></div>`;
        return `<div class="cn-comp"><div class="cn-comp-row"><textarea id="mi-conn-bz-text" class="cn-ta" data-act="conn-bz-compose" rows="1" maxlength="${TEXT_MAX}" placeholder="${esc(T('cn_bz_ph'))}" aria-label="${esc(T('cn_bz_ph'))}">${esc(draft)}</textarea>
            <button type="button" class="mi-btn cn-send" id="mi-conn-bz-send" data-act="conn-bz-send"${draft.trim() ? '' : ' disabled'}>${esc(T('cn_send'))}</button></div>
            <small class="mi-muted cn-count" id="mi-conn-bz-count">${esc(T('cn_count', { n: Array.from(draft).length, max: TEXT_MAX }))}</small></div>`;
    }
    function chatView() {
        setBar();
        const ch = B.chat || { name: '', phone: '', blocked: false, meta: {}, abilities: {} }; const draft = B.drafts[B.thread] || '';
        return `<main class="mi-main cn cn-chat cbz-chat"><div class="cn-top"><div class="cn-head"><button type="button" class="mi-icon-btn cn-backbtn" data-act="conn-bz-back" aria-label="${esc(T('cn_bz_back'))}">${ICON_BACK}</button>
            <span class="cn-logo cpp-av" style="--c:#4A5A8A;--k:#ffffff" aria-hidden="true">${esc((Array.from(String(ch.name || '?').trim())[0] || '?').toUpperCase())}</span><div class="cn-headt"><h1>${esc(ch.name || T('cn_bz_customer'))}</h1>${ch.phone ? `<small class="mi-muted">${esc(ch.phone)}</small>` : ''}</div></div>${metaBar(ch)}</div>
            <div id="mi-conn-msgs" class="cn-msgs" role="log" aria-live="polite" aria-relevant="additions">${msgsHtml()}</div>${composerHtml(ch, draft)}</main>`;
    }
    const composer = () => document.getElementById('mi-conn-bz-text');
    function syncComposer() {
        const ta = composer(); if (!ta) return;
        const text = ta.value; ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`; ta.style.overflowY = ta.scrollHeight > 120 ? 'auto' : 'hidden';
        const btn = document.getElementById('mi-conn-bz-send'); if (btn) btn.disabled = !text.trim();
        const cnt = document.getElementById('mi-conn-bz-count'); if (cnt) cnt.textContent = T('cn_count', { n: Array.from(text).length, max: TEXT_MAX });
    }
    const dropOut = (id, item) => { const list = B.outbox[id] || []; const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); };
    async function post(tid, item) {
        const lid = B.cur;
        item.state = 'sending'; if (B.thread === tid) patchMsgs(true);
        try {
            const out = await H.api('POST', `/connect/biz/${lid}/threads/${tid}/messages`, { text: item.text, key: item.key });
            dropOut(tid, item);
            if (B.thread === tid && B.chat) { addMessages([out.message]); patchMsgs(true); }
        } catch (e) {
            if (e && (e.code === 'BIZ_ACCESS_LOST' || e.code === 'NOT_FOUND')) { dropOut(tid, item); handle(e); return; }
            if (e && (BZ_PERMANENT.includes(e.code) || X.GONE.includes(e.code))) {
                dropOut(tid, item);
                if (!X.GONE.includes(e.code)) { B.drafts[tid] = B.drafts[tid] ? `${item.text}\n${B.drafts[tid]}` : item.text; const ta = composer(); if (B.thread === tid && ta) { ta.value = B.drafts[tid]; syncComposer(); } }
                if (B.thread === tid) patchMsgs(false);
                X.bad(e); return;
            }
            item.state = 'failed'; // sin internet o falla del servidor: queda con «Reintentar» (misma clave: no llega doble)
            if (B.thread === tid) patchMsgs(true);
            if (e && e.code && e.code !== 'OFFLINE') X.bad(e);
        }
    }
    async function send() {
        if (C().screen !== 'bzchat' || !B.chat || !B.thread || B.chat.blocked || !(B.chat.abilities && B.chat.abilities.canReply)) return;
        const ta = composer(); const text = String(ta ? ta.value : B.drafts[B.thread] || '').trim();
        if (!text) return;
        const tid = B.thread; const item = { key: X.newKey(), text, state: 'sending' };
        (B.outbox[tid] = B.outbox[tid] || []).push(item);
        B.drafts[tid] = ''; if (ta) { ta.value = ''; syncComposer(); }
        await post(tid, item);
    }
    async function older() {
        const ch = B.chat; if (!ch || ch.olderBusy || !ch.hasMore || !ch.messages.length) return;
        const lid = B.cur; const tid = B.thread; const first = ch.messages[0].id; ch.olderBusy = true; patchMsgs(false);
        const h0 = document.documentElement.scrollHeight; const y0 = window.scrollY;
        try { const out = await H.api('GET', `/connect/biz/${lid}/threads/${tid}?before=${first}`); if (B.thread !== tid || !B.chat) return; addMessages(out.messages); ch.hasMore = !!out.hasMore; } catch (e) { if (!handle(e)) X.bad(e); } finally { ch.olderBusy = false; }
        if (B.thread === tid && S.view === 'connect') { patchMsgs(false); window.scrollTo(0, y0 + (document.documentElement.scrollHeight - h0)); }
    }
    async function poll() { // dentro de una conversación: lo nuevo del cliente
        const ch = B.chat; if (!ch || !ch.loaded || !B.thread) return;
        const lid = B.cur; const tid = B.thread;
        try {
            const out = await H.api('GET', `/connect/biz/${lid}/threads/${tid}${lastId() ? `?after=${lastId()}` : ''}`);
            if (B.thread !== tid || C().screen !== 'bzchat' || !B.chat) return;
            const was = JSON.stringify(B.chat.meta) + B.chat.blocked + JSON.stringify(B.chat.abilities);
            if (out.thread) { B.chat.meta = out.thread.meta || B.chat.meta; B.chat.blocked = !!out.thread.blocked; }
            if (out.abilities) B.chat.abilities = out.abilities;
            const before = B.chat.messages.length; addMessages(out.messages);
            if (was !== JSON.stringify(B.chat.meta) + B.chat.blocked + JSON.stringify(B.chat.abilities)) { H.render(); return; }
            if (B.chat.messages.length !== before) patchMsgs(false);
        } catch (e) { if (!handle(e, true)) X.bad(e, true); }
    }
    async function pollInbox() { if (B.mode === 'biz' && curLink()) await loadInbox(true); await load(true); }

    // ---- etiqueta · asignar · resuelta ----
    async function putMeta(change, doneKey) {
        const lid = B.cur; const tid = B.thread; if (!lid || !tid || !B.chat || B.busy) return;
        B.busy = true;
        try {
            const out = await H.api('PUT', `/connect/biz/${lid}/threads/${tid}/meta`, change);
            if (B.chat && B.thread === tid) B.chat.meta = out.meta || B.chat.meta;
            const row = ((B.inbox && B.inbox.threads) || []).find((x) => x.id === tid); if (row) row.meta = out.meta || row.meta;
            S.modal = null; H.render(); H.toast(T(doneKey || 'cn_bz_saved'));
        } catch (e) { if (!handle(e)) X.bad(e); } finally { B.busy = false; }
    }
    function tagModal() {
        const cur = (B.chat && B.chat.meta && B.chat.meta.tag) || '';
        const tags = (B.inbox && B.inbox.tags) || TAG_KEYS;
        const rows = ['', ...tags].map((t) => `<button type="button" role="radio" class="cn-level${cur === t ? ' on' : ''}" aria-checked="${cur === t ? 'true' : 'false'}" data-act="conn-bz-tag-do" data-tag="${esc(t)}"><span class="cn-radio" aria-hidden="true"></span><span class="cn-rt"><b>${esc(tagLabel(t))}</b></span></button>`).join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-label="${esc(T('cn_bz_tag_h'))}"><h2>${esc(T('cn_bz_tag_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cn_bz_tag_hint'))}</p><div class="cn-levels" role="radiogroup" aria-label="${esc(T('cn_bz_tag_h'))}">${rows}</div>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }
    function assignModal() {
        const cur = (B.chat && B.chat.meta && B.chat.meta.assignedTo) || 0; const me = B.inbox && B.inbox.me;
        const staff = (B.inbox && B.inbox.staff) || [];
        const one = (id, label, small) => `<button type="button" role="radio" class="cn-level${cur === id ? ' on' : ''}" aria-checked="${cur === id ? 'true' : 'false'}" data-act="conn-bz-assign-do" data-uid="${Number(id)}"><span class="cn-radio" aria-hidden="true"></span><span class="cn-rt"><b>${esc(label)}</b>${small ? `<small>${esc(small)}</small>` : ''}</span></button>`;
        const rows = [one(0, T('cn_bz_assign_none'), ''), ...staff.slice().sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : String(a.name).localeCompare(String(b.name)))).map((u) => one(u.id, u.name || '', u.id === me ? T('cn_bz_you') : ''))].join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true" aria-label="${esc(T('cn_bz_assign_h'))}"><h2>${esc(T('cn_bz_assign_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cn_bz_assign_hint'))}</p><div class="cn-levels" role="radiogroup" aria-label="${esc(T('cn_bz_assign_h'))}">${rows}</div>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }

    // ---- ligar el negocio con un código ----
    function openLink() { B.link = { raw: '', busy: false, error: '' }; S.modal = { type: 'conn-bz-link' }; H.render(); }
    function linkModal() {
        const d = B.link || { raw: '', busy: false, error: '' };
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet cp-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cn_bz_link_h'))}"><h2>${esc(T('cn_bz_link_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cn_bz_link_hint'))}</p>
            <label class="cp-lab" for="cn-bz-code">${esc(T('cn_bz_link_ph'))}</label><input id="cn-bz-code" class="cp-input cbz-code" type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="24" data-act="conn-bz-code" placeholder="${esc(T('cn_bz_link_ph'))}" value="${esc(d.raw)}">
            ${d.error ? `<p class="mi-empty" role="alert">${esc(d.error)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button><button type="button" class="mi-btn" data-act="conn-bz-link-go"${d.busy ? ' disabled' : ''}>${esc(T('cn_bz_link_go'))}</button></div></div></div>`;
    }
    async function doLink() {
        const d = B.link; if (!d || d.busy) return;
        const code = String(d.raw || '').trim(); if (!code) { d.error = X.err({ code: 'CODE' }); H.render(); return; }
        d.busy = true; d.error = ''; H.render();
        try {
            const out = await H.api('POST', '/connect/biz/link', { code });
            B.link = null; S.modal = null;
            const l = out.link; if (l) { const i = B.links.findIndex((x) => x.id === l.id); if (i >= 0) B.links[i] = l; else B.links.push(l); B.cur = l.id; delete B.lost[l.id]; }
            B.loaded = true; B.inbox = null; H.toast(out.already ? T('cn_bz_link_already') : T('cn_bz_link_ok', { name: (l && l.business && l.business.name) || '' }));
            setMode('biz');
        } catch (e) { d.busy = false; d.error = X.err(e); if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN' || X.GONE.includes(e.code))) { B.link = null; S.modal = null; X.bad(e); return; } if (S.modal && S.modal.type === 'conn-bz-link') H.render(); }
    }
    // ---- mis negocios ligados ----
    function manageModal() {
        const rows = B.links.map((l) => `<div class="cn-row cbz-mrow">${X.logo(l.business || {})}<span class="cn-rt"><b>${esc((l.business && l.business.name) || '')}</b><small>${esc([l.account || '', l.ok ? (Number(l.unread) ? T('cn_bz_mg_unread', { n: Number(l.unread) }) : '') : T('cn_bz_mg_off')].filter(Boolean).join(' · '))}</small></span><button type="button" class="mi-btn ghost cpp-small" data-act="conn-bz-remove" data-id="${Number(l.id)}">${esc(T('cn_bz_remove_q'))}</button></div>`).join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal cn-sheet" role="dialog" aria-modal="true" aria-label="${esc(T('cn_bz_mg_h'))}"><h2>${esc(T('cn_bz_mg_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('cn_bz_mg_hint'))}</p>
            ${rows ? `<div class="cn-list">${rows}</div>` : `<p class="mi-muted" style="margin:0">${esc(T('cn_bz_mg_empty'))}</p>`}<button type="button" class="mi-btn ghost block" data-act="conn-bz-link"${B.links.length >= B.max ? ' disabled' : ''}>${esc(T('cn_bz_mg_add'))}</button>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cn_close'))}</button></div></div></div>`;
    }
    async function removeLink(id) {
        const lid = Number(id); if (!lid || B.busy) return;
        B.busy = true;
        try { await H.api('DELETE', `/connect/biz/${lid}`); } catch (e) { if (!(e && e.code === 'NOT_FOUND')) { B.busy = false; X.bad(e); return; } }
        B.busy = false;
        B.links = B.links.filter((l) => l.id !== lid); delete B.lost[lid]; B.inbox = null;
        if (B.cur === lid) B.cur = (B.links.find((l) => l.ok) || B.links[0] || { id: 0 }).id;
        if (!B.links.length) B.mode = 'me';
        S.modal = null; H.toast(T('cn_bz_removed'));
        if (B.mode === 'biz') { H.render(); loadInbox(); } else X.toInbox();
    }

    // ---- la hoja «＋» de la bandeja ----
    function newSheetBlock() {
        return `<h3 class="cn-sheet-h">${esc(T('cn_bz_sheet_h'))}</h3><div class="cn-list"><button type="button" class="cn-row" data-act="conn-bz-link"><span class="cn-logo cn-sp-av" style="--c:#4A5A8A;--k:#ffffff" aria-hidden="true">${ICON_STORE}</span><span class="cn-rt"><b>${esc(T('cn_bz_link_btn'))}</b><small>${esc(T('cn_bz_sheet_d'))}</small></span></button></div>`;
    }

    // ---- piezas que mi-conn.js pinta ----
    function modal(m) {
        if (m.type === 'conn-bz-tag') return tagModal();
        if (m.type === 'conn-bz-assign') return assignModal();
        if (m.type === 'conn-bz-link') return linkModal();
        if (m.type === 'conn-bz-manage') return manageModal();
        return '';
    }
    function focus() { const b = document.querySelector('.mi-modal .cn-level.on, .mi-modal #cn-bz-code, .mi-modal [data-act="modal-close"]'); if (b) b.focus(); }
    function onQuery(value) {
        B.q = value; B.seq += 1; if (B.timer) clearTimeout(B.timer);
        B.timer = setTimeout(() => { B.timer = 0; if (B.mode === 'biz' && C().screen === 'inbox') loadInbox(true); }, DEBOUNCE_MS);
    }
    async function click(act, el) {
        switch (act) {
            case 'conn-bz-mode': setMode(el.dataset.m); return true;
            case 'conn-bz-pick': { const id = Number(el.dataset.id); if (linkOf(id)) { B.cur = id; B.inbox = null; B.filter = 'all'; B.q = ''; H.render(); loadInbox(); } return true; }
            case 'conn-bz-filter': B.filter = FILTERS.includes(el.dataset.f) ? el.dataset.f : 'all'; patchList(); await loadInbox(true); return true;
            case 'conn-bz-reload': B.error = ''; await loadInbox(); return true;
            case 'conn-bz-open': await openThread(el.dataset.id); return true;
            case 'conn-bz-back': { const c = C(); c.seq += 1; c.screen = 'inbox'; B.thread = null; B.chat = null; S.modal = null; H.render(); window.scrollTo(0, 0); loadInbox(true); return true; }
            case 'conn-bz-send': await send(); return true;
            case 'conn-bz-older': await older(); return true;
            case 'conn-bz-retry': { const tid = B.thread; const item = (B.outbox[tid] || []).find((o) => o.key === el.dataset.key); if (item) await post(tid, item); return true; }
            case 'conn-bz-drop': { const tid = B.thread; const item = (B.outbox[tid] || []).find((o) => o.key === el.dataset.key); if (item) { dropOut(tid, item); patchMsgs(false); } return true; }
            case 'conn-bz-tag': if (B.chat) { S.modal = { type: 'conn-bz-tag' }; H.render(); } return true;
            case 'conn-bz-tag-do': await putMeta({ tag: TAG_KEYS.includes(el.dataset.tag) ? el.dataset.tag : '' }); return true;
            case 'conn-bz-assign': if (B.chat) { S.modal = { type: 'conn-bz-assign' }; H.render(); } return true;
            case 'conn-bz-assign-do': { const uid = Number(el.dataset.uid); await putMeta({ assignedTo: uid > 0 ? uid : null }); return true; }
            case 'conn-bz-resolve': if (B.chat) await putMeta({ resolved: !(B.chat.meta && B.chat.meta.resolved) }, B.chat.meta && B.chat.meta.resolved ? 'cn_bz_reopened_toast' : 'cn_bz_resolved_toast'); return true;
            case 'conn-bz-link': openLink(); return true;
            case 'conn-bz-link-go': await doLink(); return true;
            case 'conn-bz-manage': S.modal = { type: 'conn-bz-manage' }; H.render(); return true;
            case 'conn-bz-remove': await removeLink(el.dataset.id); return true;
            default: return false;
        }
    }
    function input(event) {
        const t = event.target; if (!t) return false;
        if (t.id === 'mi-conn-bz-text') { if (B.thread) B.drafts[B.thread] = t.value; syncComposer(); return true; }
        if (t.id === 'cn-bz-q') { onQuery(t.value); return true; }
        if (t.id === 'cn-bz-code') { if (B.link) B.link.raw = t.value; return true; }
        return false;
    }
    document.addEventListener('keydown', (ev) => {
        if (!ev.target) return;
        if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && ev.target.id === 'mi-conn-bz-text') { ev.preventDefault(); send(); }
        else if (ev.key === 'Enter' && ev.target.id === 'cn-bz-code') { ev.preventDefault(); doLink(); }
        else if (ev.key === 'Enter' && ev.target.id === 'cn-bz-q') { ev.preventDefault(); if (B.timer) { clearTimeout(B.timer); B.timer = 0; } loadInbox(true); }
    });
    const reset = () => { if (B.timer) clearTimeout(B.timer); B = fresh(); };
    const closeChat = () => { B.thread = null; B.chat = null; };
    return { mode, hasLinks, load, switchHtml, inboxView, chatView, modal, focus, click, input, poll, pollInbox, newSheetBlock, closeChat, reset, isChat: () => B.thread > 0, reopen: () => (B.thread ? openThread(B.thread) : loadInbox()) };
};
})();
