'use strict';
// ---------------------------------------------------------------------------
// ACTIVIDAD COMPLETA en Umbral (Daniel, 2026-12-22: «Todo debe de aparecer en actividad»).
//
// Casi todo lo que hace la persona ya sale en Actividad porque se LEE de sus propias tablas (endActivityDb.js). Lo que NO deja huella ahí —editar, borrar, apagar, descargar, firmar, aceptar un aviso…— se anota
// con UN SOLO observador en vez de tocar las ~25 archivos de rutas: escucha cada petición de /api/public/mi, y SOLO cuando la ruta contestó bien (2xx) y ya sabe quién es la persona, anota un renglón
// pequeño en ec_person_events (el mismo registro de «Mi cuenta»).
//
//   Reglas que se cumplen aquí:
//   · Jamás se guarda el CUERPO de la petición. Solo el tipo de acción (kind) y, cuando ayuda, el NOMBRE corto que la persona le puso a lo suyo (nota, meta, lugar, grupo, plan…): de la base de datos —y solo si es suyo—
//     o del campo «name» de una creación. Nunca montos, nunca ubicaciones, nunca textos de mensajes, nunca códigos de invitación.
//   · Un borrado lee el nombre ANTES de que la ruta borre (si no, ya no existiría). Si la persona no es dueña de eso, el nombre sale vacío y la tarjeta solo dice «Borraste una nota».
//   · Lo que ya deja su propia tarjeta (movimientos, metas, notas, eventos, checadas, invitaciones, gastos de Facturas…) NO se anota otra vez: aquí solo lo que de otra forma quedaría sin rastro.
//   · «Borrar mis datos» de un servicio también borra los renglones viejos de ese servicio (la persona pidió que no quede nada) y deja UN renglón: «Borraste todos tus datos de …».
//   · Una persona de DEMO no anota nada (no puede cambiar nada de verdad).
//   · Nunca lanza ni cambia lo que responde la ruta: un fallo al anotar se ignora.
//
// KIND_CAT = qué categoría de Actividad es cada kind (endActivityDb.js lo suma a EVENT_CAT; cualquier kind que no esté aquí se rechaza al anotar).
// ---------------------------------------------------------------------------

// Los servicios de «Mis servicios» (endUmbralServicesDb.js); sirve para anotar de CUÁL se pidió la prueba, el contrato o el pago
const SERVICE_KEYS = ['finance', 'invoices', 'connect', 'gps', 'invest', 'loans', 'spaces', 'notes', 'calendar', 'tips', 'frases', 'training', 'checador', 'mercadito', 'library', 'storage', 'analysis'];

const rules = [];
const KIND_CAT = {}; // se llena abajo con todas las reglas
const extra = {}; // kinds que elige `pick` (no salen de `kind`)
// R(método, ruta, kind, categoría, opciones)
//   body:  { parámetro: 'campo' }            → el texto corto de ese campo del cuerpo (ej. el nombre de lo que se crea)
//   label: { parámetro: ['tabla', n] }       → el nombre de lo suyo (id = grupo n de la ruta); en un borrado se lee ANTES
//   p:     { svc: 'fin' }                    → datos fijos
//   when:  (req, res, m) => bool             → solo en ese caso
//   pick:  (m, req, res) => kind             → elige el kind (declarado en `extra`)
//   purge: (kind) => bool                    → al terminar, borra los renglones viejos de esos kinds (Borrar mis datos)
const R = (method, re, kind, cat, o = {}) => { rules.push({ method, re, kind, cat, ...o }); };
const X = (cat, ...kinds) => { for (const k of kinds) extra[k] = cat; };
const catOf = (cat) => (k) => KIND_CAT[k] === cat;
const prefixOf = (pre) => (k) => k.startsWith(pre);
const on = (req, key) => !!(req.body && typeof req.body === 'object' && req.body[key] === true);

// ---- Finanzas personales (cat fin) ----   (movimientos y metas NUEVOS ya salen de sus tablas)
R('PUT', /^\/fin\/movements\/(\d+)$/, 'fin_movement_edited', 'fin');
R('DELETE', /^\/fin\/movements\/(\d+)$/, 'fin_movement_deleted', 'fin');
R('PUT', /^\/fin\/receipts\/(\d+)$/, 'fin_receipt_set', 'fin');
R('DELETE', /^\/fin\/receipts\/(\d+)$/, 'fin_receipt_removed', 'fin');
R('PUT', /^\/fin\/budgets$/, 'fin_budget_set', 'fin');
R('PUT', /^\/fin\/goals\/(\d+)$/, 'fin_goal_edited', 'fin', { label: { name: ['fin_goal', 1] } });
R('DELETE', /^\/fin\/goals\/(\d+)$/, 'fin_goal_deleted', 'fin', { label: { name: ['fin_goal', 1] }, pre: true });
R('POST', /^\/fin\/items$/, 'fin_item_added', 'fin', { body: { name: 'name' } });
R('PUT', /^\/fin\/items\/(\d+)$/, 'fin_item_edited', 'fin', { label: { name: ['fin_item', 1] } });
R('DELETE', /^\/fin\/items\/(\d+)$/, 'fin_item_deleted', 'fin', { label: { name: ['fin_item', 1] }, pre: true });
R('POST', /^\/fin\/items\/(\d+)\/events$/, 'fin_item_event_added', 'fin', { label: { name: ['fin_item', 1] } });
R('DELETE', /^\/fin\/items\/(\d+)\/events\/\d+$/, 'fin_item_event_removed', 'fin', { label: { name: ['fin_item', 1] } });
R('POST', /^\/fin\/consent$/, 'fin_consent', 'fin');
R('DELETE', /^\/fin\/data$/, 'fin_data_deleted', 'fin', { purge: catOf('fin') });
R('GET', /^\/fin\/export(-items)?$/, 'fin_exported', 'fin');

// ---- Facturas (cat inv) ----   (los gastos, sus pasos, los pedidos por correo y las razones sociales nuevas o editadas ya salen solos)
R('PUT', /^\/inv\/settings$/, 'inv_settings', 'inv');
R('POST', /^\/inv\/entities\/(\d+)\/archive$/, 'inv_entity_archived', 'inv');
R('DELETE', /^\/inv\/entities\/(\d+)$/, 'inv_entity_deleted', 'inv');
R('DELETE', /^\/inv\/entities\/\d+\/csf\/\d+$/, 'inv_csf_removed', 'inv');
R('DELETE', /^\/inv\/expenses\/(\d+)$/, 'inv_expense_deleted', 'inv');
R('PUT', /^\/inv\/expenses\/(\d+)\/pdf$/, 'inv_pdf_set', 'inv');
R('DELETE', /^\/inv\/expenses\/(\d+)\/pdf$/, 'inv_pdf_removed', 'inv');
R('DELETE', /^\/inv\/expenses\/(\d+)\/invoice$/, 'inv_invoice_removed', 'inv');
R('POST', /^\/inv\/merchants$/, 'inv_merchant_added', 'inv', { body: { name: 'name' } });
R('PUT', /^\/inv\/merchants\/(\d+)$/, 'inv_merchant_edited', 'inv');
R('DELETE', /^\/inv\/merchants\/(\d+)$/, 'inv_merchant_deleted', 'inv');
R('POST', /^\/inv\/mail\/consent$/, 'inv_mail_consent', 'inv');
R('DELETE', /^\/inv\/mail\/consent\/\d+$/, 'inv_mail_consent_off', 'inv');
R('POST', /^\/inv\/wa\/consent$/, 'inv_wa_consent', 'inv');
R('DELETE', /^\/inv\/wa\/consent\/\d+$/, 'inv_wa_consent_off', 'inv');
R('POST', /^\/inv\/wa\/expenses\/\d+\/request$/, 'inv_wa_request', 'inv');
R('POST', /^\/inv\/wa\/expenses\/\d+\/cancel$/, 'inv_wa_cancel', 'inv');
R('POST', /^\/inv\/wa\/expenses\/\d+\/manual$/, 'inv_wa_manual', 'inv');
R('POST', /^\/inv\/wa\/expenses\/\d+\/manual\/done$/, 'inv_wa_manual_done', 'inv');
R('POST', /^\/inv\/team\/\d+\/accept$/, 'inv_team_accept', 'inv');
R('POST', /^\/inv\/team\/\d+\/leave$/, 'inv_team_leave', 'inv');
R('POST', /^\/inv\/team\/\d+\/entity$/, 'inv_team_entity', 'inv');
R('POST', /^\/inv\/qr\/directory\/suggest$/, 'inv_directory_suggest', 'inv');
R('POST', /^\/inv\/projects$/, 'inv_project_added', 'inv', { body: { name: 'name' } });
R('PUT', /^\/inv\/projects\/\d+$/, 'inv_project_edited', 'inv');
R('POST', /^\/inv\/projects\/\d+\/status$/, 'inv_project_status', 'inv');
R('DELETE', /^\/inv\/projects\/\d+$/, 'inv_project_deleted', 'inv');
R('POST', /^\/inv\/projects\/\d+\/trips$/, 'inv_trip_added', 'inv');
R('PUT', /^\/inv\/trips\/\d+$/, 'inv_trip_edited', 'inv');
R('DELETE', /^\/inv\/trips\/\d+$/, 'inv_trip_deleted', 'inv');
R('POST', /^\/inv\/(trips|expenses)\/\d+\/reimbursement$/, 'inv_reimbursement', 'inv');
R('POST', /^\/inv\/trips\/\d+\/difference$/, 'inv_trip_difference', 'inv');
R('POST', /^\/inv\/rules$/, 'inv_rule_added', 'inv');
R('PUT', /^\/inv\/rules\/\d+$/, 'inv_rule_edited', 'inv');
R('DELETE', /^\/inv\/rules\/\d+$/, 'inv_rule_deleted', 'inv');
R('POST', /^\/inv\/windows$/, 'inv_window_added', 'inv');
R('PUT', /^\/inv\/windows\/\d+$/, 'inv_window_edited', 'inv');
R('DELETE', /^\/inv\/windows\/\d+$/, 'inv_window_deleted', 'inv');
R('PUT', /^\/inv\/prefs$/, 'inv_prefs', 'inv');
R('POST', /^\/inv\/qr\/claim$/, 'inv_qr_claim', 'inv');
R('POST', /^\/inv\/portal\/report$/, 'inv_portal_report', 'inv');
R('DELETE', /^\/inv\/data$/, 'inv_data_deleted', 'inv', { purge: catOf('inv') });
R('GET', /^\/inv\/export(\.zip)?$/, 'inv_exported', 'inv');

// ---- Notas (cat notes) ----   (cada nota, lista, plan o evento ya sale de su tabla; aquí lo que se borra o se comparte)
R('DELETE', /^\/notes\/notes\/(\d+)$/, 'notes_deleted', 'notes', { label: { name: ['note', 1] }, pre: true });
R('POST', /^\/notes\/notes\/(\d+)\/pin$/, 'notes_pin_changed', 'notes', { label: { name: ['note', 1] } });
R('POST', /^\/notes\/cats$/, 'notes_cat_added', 'notes', { body: { name: 'name' } });
R('PUT', /^\/notes\/cats\/(\d+)$/, 'notes_cat_edited', 'notes', { label: { name: ['note_cat', 1] } });
R('DELETE', /^\/notes\/cats\/(\d+)$/, 'notes_cat_deleted', 'notes', { label: { name: ['note_cat', 1] }, pre: true });
R('POST', /^\/notes\/share$/, 'notes_shared', 'notes');
R('POST', /^\/notes\/share\/join$/, 'notes_share_joined', 'notes');
R('DELETE', /^\/notes\/share\/invite\/\d+$/, 'notes_invite_revoked', 'notes');
R('PUT', /^\/notes\/share\/\d+$/, 'notes_share_changed', 'notes');
R('DELETE', /^\/notes\/share\/\d+$/, 'notes_share_stopped', 'notes');
R('POST', /^\/notes\/shared\/\d+\/leave$/, 'notes_shared_left', 'notes');
R('POST', /^\/notes\/mute\/\d+$/, 'notes_muted', 'notes');
R('PUT', /^\/notes\/shared\/\d+$/, 'notes_shared_edited', 'notes');
R('POST', /^\/notes\/shared\/\d+\/items\/\d+$/, 'notes_shared_item', 'notes');
R('DELETE', /^\/notes\/data$/, 'notes_data_deleted', 'notes', { purge: catOf('notes') });
R('GET', /^\/notes\/export$/, 'notes_exported', 'notes');

// ---- Calendario (cat cal) ----   (cada evento ya sale de su tabla)
R('DELETE', /^\/calendar\/events\/(\d+)$/, 'cal_deleted', 'cal', { label: { name: ['cal_event', 1] }, pre: true });
R('DELETE', /^\/calendar\/data$/, 'cal_data_deleted', 'cal', { purge: catOf('cal') });
R('GET', /^\/calendar\/export$/, 'cal_exported', 'cal');

// ---- Consejos (cat tips) ----   (guardados y «me sirvió» ya salen de sus tablas)
R('DELETE', /^\/tips\/data$/, 'tips_data_deleted', 'tips', { purge: catOf('tips') });
R('GET', /^\/tips\/export$/, 'tips_exported', 'tips');

// ---- Frases (cat phr) ----   (la frase de cada día ya sale sola)
X('phr', 'phrase_saved', 'phrase_unsaved');
R('PUT', /^\/frases\/(\d+)\/save$/, 'phrase_saved', 'phr', { pick: (m, req) => (on(req, 'on') ? 'phrase_saved' : 'phrase_unsaved') });
R('DELETE', /^\/frases\/data$/, 'phrases_data_deleted', 'phr', { purge: catOf('phr') });
R('GET', /^\/frases\/export$/, 'phrases_exported', 'phr');

// ---- Conecta (cat conn) ----   (cada conversación y cada «enterado» ya salen solos; NUNCA el texto de un mensaje)
R('POST', /^\/connect\/people\/invites$/, 'conn_people_invited', 'conn');
R('DELETE', /^\/connect\/people\/invites\/\d+$/, 'conn_people_invite_revoked', 'conn');
R('POST', /^\/connect\/people\/invite\/accept$/, 'conn_people_joined', 'conn');
R('POST', /^\/connect\/(people|with)\/\d+\/block$/, 'conn_blocked', 'conn');
R('DELETE', /^\/connect\/(people|with)\/\d+\/block$/, 'conn_unblocked', 'conn');
R('POST', /^\/connect\/biz\/link$/, 'conn_biz_linked', 'conn');
R('DELETE', /^\/connect\/biz\/\d+$/, 'conn_biz_unlinked', 'conn');
R('PUT', /^\/connect\/((with|space|people)\/\d+\/(pref|notify)|presence|people\/receipts|receipts)$/, 'conn_prefs_changed', 'conn');
R('GET', /^\/connect\/export$/, 'conn_exported', 'conn');

// ---- Checador (cat chk) ----   (las checadas, el aviso, el grupo, las invitaciones, los integrantes y «tiempo por tiempo» ya salen de sus tablas)
R('PUT', /^\/chkp\/jornada$/, 'chkp_jornada_saved', 'chk');
R('POST', /^\/chkp\/extra$/, 'chkp_extra_added', 'chk');
R('DELETE', /^\/chkp\/extra\/(\d+)$/, 'chkp_extra_removed', 'chk');
R('PUT', /^\/chkp\/jornadas\/(team|biz|jobs)$/, 'chkp_jornada_saved', 'chk');
R('PUT', /^\/chkp\/plan\/(personal|team|biz|jobs)$/, 'chkp_jornada_saved', 'chk');
R('POST', /^\/chkp\/places$/, 'chkp_place_added', 'chk', { body: { name: 'name' } });
R('PUT', /^\/chkp\/places\/(\d+)$/, 'chkp_place_edited', 'chk', { label: { name: ['chkp_place', 1] } });
R('DELETE', /^\/chkp\/places\/(\d+)$/, 'chkp_place_removed', 'chk', { label: { name: ['chkp_place', 1] }, pre: true });
R('POST', /^\/chkp\/consent$/, 'chkp_consent_off', 'chk', { when: (req) => !!(req.body && req.body.accept === false) });
R('DELETE', /^\/chkp\/data$/, 'chkp_data_deleted', 'chk', { purge: (k) => k.startsWith('chkp_') || k.startsWith('chkw_') });
R('GET', /^\/chkp\/export$/, 'chkp_exported', 'chk');
// «Mis trabajos»: sin nombres de clientes (van cifrados y no se copian al historial)
R('POST', /^\/chkw\/arrive$/, 'chkw_arrived', 'chk');
R('POST', /^\/chkw\/leave$/, 'chkw_left', 'chk');
R('POST', /^\/chkw\/visits\/(\d+)\/share$/, 'chkw_link_off', 'chk', { when: (req) => !!(req.body && req.body.on === false) });
R('DELETE', /^\/chkw\/visits\/(\d+)$/, 'chkw_visit_removed', 'chk');
R('DELETE', /^\/chkw\/clients\/(\d+)$/, 'chkw_client_removed', 'chk');
// ---- Mercadito (cat mkt), pieza 2: sus publicaciones no dejan huella en otra tabla ----
R('POST', /^\/mkt\/items$/, 'mkt_item_added', 'mkt', { body: { name: 'name' } });
R('PUT', /^\/mkt\/items\/(\d+)$/, 'mkt_item_edited', 'mkt', { label: { name: ['mkt_item', 1] } });
R('DELETE', /^\/mkt\/items\/(\d+)$/, 'mkt_item_removed', 'mkt', { label: { name: ['mkt_item', 1] }, pre: true });
R('POST', /^\/mkt\/items\/(\d+)\/share$/, 'mkt_shared', 'mkt', { label: { name: ['mkt_item', 1] } });
R('DELETE', /^\/mkt\/items\/(\d+)\/share$/, 'mkt_share_off', 'mkt', { label: { name: ['mkt_item', 1] } });
R('DELETE', /^\/mkt\/data$/, 'mkt_data_deleted', 'mkt', { purge: prefixOf('mkt_') });
R('GET', /^\/mkt\/export$/, 'mkt_exported', 'mkt');
R('DELETE', /^\/chkt\/groups\/(\d+)$/, 'chkt_group_deleted', 'chk', { label: { name: ['chkt_group', 1] }, pre: true });
R('PUT', /^\/chkt\/groups\/(\d+)\/schedule$/, 'chkt_schedule_saved', 'chk', { label: { group: ['chkt_group', 1] } });
R('POST', /^\/chkt\/groups\/(\d+)\/places$/, 'chkt_place_added', 'chk', { body: { name: 'name' }, label: { group: ['chkt_group', 1] } });
R('PUT', /^\/chkt\/groups\/(\d+)\/places\/(\d+)$/, 'chkt_place_edited', 'chk', { label: { name: ['chkt_place', 2], group: ['chkt_group', 1] } });
R('DELETE', /^\/chkt\/groups\/(\d+)\/places\/(\d+)$/, 'chkt_place_removed', 'chk', { label: { name: ['chkt_place', 2], group: ['chkt_group', 1] }, pre: true });
R('PUT', /^\/chkt\/groups\/(\d+)\/members\/(\d+)$/, 'chkt_member_renamed', 'chk', { label: { name: ['chkt_member', 2], group: ['chkt_group', 1] } });
R('POST', /^\/chkt\/g\/(\d+)\/consent$/, 'chkt_consent', 'chk', { label: { group: ['chkt_group_any', 1] } });
R('GET', /^\/chkt\/groups\/(\d+)\/report\.csv$/, 'chkt_csv', 'chk', { label: { group: ['chkt_group', 1] } });
R('DELETE', /^\/chkt\/data$/, 'chkt_data_deleted', 'chk', { purge: prefixOf('chkt_') });
R('GET', /^\/chkt\/export$/, 'chkt_exported', 'chk');

// ---- Espacios (cat space) ----   (cada gasto, pago, meta, invitación… ya sale de SU registro, ec_space_log; aquí solo bajar y borrar datos. Los kinds NO empiezan con «space_» porque ese prefijo ya es de sus tarjetas)
R('GET', /^\/space\/\d+\/export$/, 'spc_exported', 'space');
R('DELETE', /^\/space\/erase$/, 'spc_data_erased', 'space');

// ---- Capacitación (cat trn) ----   (lo que hace la persona con los planes; el avance de otra persona JAMÁS entra aquí)
X('trn', 'trn_invite_accepted', 'trn_invite_declined', 'trn_invite_blocked', 'trn_item_started', 'trn_item_done', 'trn_item_undone', 'trn_biz_item_started', 'trn_biz_item_done', 'trn_biz_item_undone');
const bodyAction = (req) => (req.body && typeof req.body.action === 'string' ? req.body.action : '');
R('POST', /^\/training\/plans$/, 'trn_plan_added', 'trn', { body: { name: 'name' } });
R('PUT', /^\/training\/plans\/(\d+)$/, 'trn_plan_edited', 'trn', { label: { name: ['trn_plan', 1] } });
R('PUT', /^\/training\/plans\/(\d+)\/(sections\/\d+|items\/\d+\/material|material)$/, 'trn_plan_edited', 'trn', { label: { name: ['trn_plan', 1] } });
R('DELETE', /^\/training\/plans\/(\d+)$/, 'trn_plan_deleted', 'trn', { label: { name: ['trn_plan', 1] }, pre: true });
R('POST', /^\/training\/plans\/(\d+)\/people$/, 'trn_people_added', 'trn', { label: { name: ['trn_plan', 1] } });
R('DELETE', /^\/training\/assigns\/\d+$/, 'trn_assign_removed', 'trn');
R('POST', /^\/training\/invites\/\d+\/answer$/, 'trn_invite_accepted', 'trn', { pick: (m, req) => ({ accept: 'trn_invite_accepted', decline: 'trn_invite_declined', block: 'trn_invite_blocked' }[bodyAction(req)] || '') });
R('POST', /^\/training\/assigns\/\d+\/main$/, 'trn_main_set', 'trn');
R('POST', /^\/training\/items\/\d+\/(start|done|undo)$/, 'trn_item_started', 'trn', { pick: (m) => ({ start: 'trn_item_started', done: 'trn_item_done', undo: 'trn_item_undone' }[m[1]]) });
R('POST', /^\/training\/items\/\d+\/submit$/, 'trn_item_submitted', 'trn');
R('POST', /^\/training\/items\/\d+\/test\/start$/, 'trn_test_started', 'trn');
R('POST', /^\/training\/attempts\/\d+\/finish$/, 'trn_test_finished', 'trn');
R('POST', /^\/training\/assigns\/\d+\/items\/\d+\/grade$/, 'trn_graded', 'trn');
R('POST', /^\/training\/assigns\/\d+\/items\/\d+\/return$/, 'trn_returned', 'trn');
R('PUT', /^\/training\/signature$/, 'trn_signature_set', 'trn');
R('DELETE', /^\/training\/signature$/, 'trn_signature_removed', 'trn');
R('POST', /^\/training\/sections\/\d+\/sign$/, 'trn_section_signed', 'trn');
R('DELETE', /^\/training\/certificates\/\d+$/, 'trn_cert_deleted', 'trn');
R('POST', /^\/training\/ext-certs$/, 'trn_extcert_added', 'trn');
R('PUT', /^\/training\/ext-certs\/\d+$/, 'trn_extcert_edited', 'trn');
R('DELETE', /^\/training\/ext-certs\/\d+$/, 'trn_extcert_deleted', 'trn');
R('POST', /^\/training\/files\/\d+\/confirm$/, 'trn_file_added', 'trn');
R('DELETE', /^\/training\/files\/\d+$/, 'trn_file_removed', 'trn');
R('POST', /^\/training\/biz\/link$/, 'trn_biz_linked', 'trn');
R('DELETE', /^\/training\/biz\/\d+$/, 'trn_biz_unlinked', 'trn');
R('POST', /^\/chk\/requests\/\d+$/, 'chk_job_added', 'chk', { pick: (m, req) => (on(req, 'accept') ? 'chk_job_added' : 'chk_job_rejected') });
X('chk', 'chk_job_rejected');
R('DELETE', /^\/chk\/link\/\d+$/, 'chk_job_removed', 'chk');
R('POST', /^\/training\/biz\/\d+\/items\/\d+\/(start|done|undo)$/, 'trn_biz_item_started', 'trn', { pick: (m) => ({ start: 'trn_biz_item_started', done: 'trn_biz_item_done', undo: 'trn_biz_item_undone' }[m[1]]) });
R('DELETE', /^\/training\/data$/, 'trn_data_deleted', 'trn', { purge: catOf('trn') });
R('GET', /^\/training\/export$/, 'trn_exported', 'trn');

// ---- Mi cuenta (cat acct), Mis negocios (biz) y Fechas especiales (dates) ----
X('biz', 'link_favorited', 'link_unfavorited');
const svcOf = (m) => (SERVICE_KEYS.includes(m[1]) ? { svc: m[1] } : null);
R('POST', /^\/legal\/accept$/, 'legal_accepted', 'acct');
R('PUT', /^\/notices\/prefs$/, 'notices_prefs', 'acct');
R('DELETE', /^\/about$/, 'profile_about_deleted', 'acct');
R('GET', /^\/about\/export$/, 'profile_about_exported', 'acct');
R('POST', /^\/umbral\/([a-z]+)\/trial$/, 'service_trial', 'acct', { when: (req, res, m) => res.statusCode === 201 && SERVICE_KEYS.includes(m[1]), dyn: svcOf });
R('POST', /^\/umbral\/([a-z]+)\/request$/, 'service_request', 'acct', { when: (req, res, m) => res.statusCode === 201 && SERVICE_KEYS.includes(m[1]), dyn: svcOf });
R('POST', /^\/umbral\/([a-z]+)\/contact$/, 'service_contact', 'acct', { when: (req, res, m) => SERVICE_KEYS.includes(m[1]), dyn: svcOf });
R('DELETE', /^\/umbral\/([a-z]+)\/contact$/, 'service_contact_removed', 'acct', { when: (req, res, m) => SERVICE_KEYS.includes(m[1]), dyn: svcOf });
R('PUT', /^\/umbral\/([a-z]+)\/proof$/, 'service_proof', 'acct', { when: (req, res, m) => SERVICE_KEYS.includes(m[1]), dyn: svcOf });
// «Avísame cuando esté» de Próximamente (2026-12-22): pedir el aviso y quitarlo; no deja otra huella (solo el servicio, nunca más)
R('POST', /^\/soon\/([a-z]+)\/notify$/, 'service_soon_notify', 'acct', { when: (req, res, m) => SERVICE_KEYS.includes(m[1]), dyn: svcOf });
R('DELETE', /^\/soon\/([a-z]+)\/notify$/, 'service_soon_unnotify', 'acct', { when: (req, res, m) => SERVICE_KEYS.includes(m[1]), dyn: svcOf });
R('POST', /^\/classes$/, 'class_added', 'biz', { body: { name: 'name' } });
R('PUT', /^\/classes\/(\d+)$/, 'class_edited', 'biz', { label: { name: ['class', 1] } });
R('DELETE', /^\/classes\/(\d+)$/, 'class_deleted', 'biz', { label: { name: ['class', 1] }, pre: true });
R('PUT', /^\/links\/\d+\/mark$/, 'link_favorited', 'biz', { when: (req) => !!(req.body && (req.body.favorite !== undefined || req.body.classId !== undefined)),
    pick: (m, req) => (req.body.favorite === true ? 'link_favorited' : (req.body.favorite === false ? 'link_unfavorited' : 'link_classified')) });
X('biz', 'link_classified');
R('PUT', /^\/dates\/prefs$/, 'dates_prefs', 'dates');
R('PUT', /^\/dates\/remind$/, 'dates_remind', 'dates');
R('POST', /^\/dates$/, 'date_added', 'dates', { body: { name: 'name' } });
R('PUT', /^\/dates\/(\d+)$/, 'date_edited', 'dates', { label: { name: ['date', 1] } });
R('DELETE', /^\/dates\/(\d+)$/, 'date_deleted', 'dates', { label: { name: ['date', 1] }, pre: true });

// ---- lo que se calcula una vez con todas las reglas ----
for (const r of rules) { if (KIND_CAT[r.kind] && KIND_CAT[r.kind] !== r.cat) throw new Error(`kind ${r.kind} en dos categorías`); KIND_CAT[r.kind] = r.cat; }
for (const [k, cat] of Object.entries(extra)) { if (KIND_CAT[k] && KIND_CAT[k] !== cat) throw new Error(`kind ${k} en dos categorías`); KIND_CAT[k] = cat; }
for (const r of rules) r.purgeKinds = r.purge ? Object.keys(KIND_CAT).filter((k) => k !== r.kind && r.purge(k)) : null;
const BY_METHOD = {};
for (const r of rules) (BY_METHOD[r.method] = BY_METHOD[r.method] || []).push(r);

const clip = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

// El nombre de lo suyo, por cada «label» de la regla (deps.labelOf solo lee de una lista cerrada de tablas y solo de la persona)
function readLabels(rule, m, personId, labelOf) {
    const out = {};
    for (const [param, [table, idx]] of Object.entries(rule.label || {})) {
        const id = Number(m[idx]);
        if (!Number.isInteger(id) || id <= 0) continue;
        const text = clip(labelOf(table, personId, id));
        if (text) out[param] = text;
    }
    return out;
}

// Instala el observador. Va ANTES de las rutas (Express corre sus pasos en el orden en que se registran).
//   deps: { logEvent, labelOf, purgeKinds, peekPerson(req) → persona de la sesión o null (solo lee; no cambia nada) }
function install(app, deps) {
    const { logEvent, labelOf, purgeKinds, peekPerson } = deps;
    function record(req, res, rule, m, pre) {
        try {
            if (res.statusCode < 200 || res.statusCode >= 300) return;
            const person = req.mi && req.mi.person;
            if (!person || person.isDemo) return;
            if (rule.when && !rule.when(req, res, m)) return;
            const kind = rule.pick ? rule.pick(m, req, res) : rule.kind;
            if (!kind || !KIND_CAT[kind]) return;
            const params = { ...(rule.p || {}) };
            if (rule.dyn) { const d = rule.dyn(m, req, res); if (d) Object.assign(params, d); }
            for (const [param, field] of Object.entries(rule.body || {})) {
                const v = req.body && typeof req.body === 'object' ? req.body[field] : undefined;
                if (typeof v === 'string' && clip(v)) params[param] = clip(v);
            }
            const labels = rule.pre && pre ? pre : readLabels(rule, m, person.id, labelOf);
            for (const [k, v] of Object.entries(labels)) if (params[k] === undefined) params[k] = v;
            if (rule.purgeKinds && rule.purgeKinds.length) purgeKinds(person.id, rule.purgeKinds);
            logEvent(person.id, kind, params);
        } catch { /* anotar nunca estorba */ }
    }
    app.use('/api/public/mi', (req, res, next) => {
        try {
            const list = BY_METHOD[req.method];
            if (list) {
                const p = req.path;
                for (const rule of list) {
                    const m = rule.re.exec(p);
                    if (!m) continue;
                    let pre = null;
                    if (rule.pre) { const person = peekPerson(req); if (person) pre = readLabels(rule, m, person.id, labelOf); }
                    res.once('finish', () => record(req, res, rule, m, pre));
                    break;
                }
            }
        } catch { /* no estorba */ }
        next();
    });
}

module.exports = { install, KIND_CAT, RULES: rules, SERVICE_KEYS };
