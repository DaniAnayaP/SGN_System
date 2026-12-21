// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · NOTAS, pieza 3: COMPARTIR notas (2026-12-19), dentro de /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiNotesShare, y mi-notes.js lo usa
// SI existe (si no cargó, Notas sigue igual, sin compartir). Rutas del servidor: endNotesRoutes.js (/api/public/mi/notes/share*, /shared*, /activity, /mute). Todo se apaga con el interruptor global
// «Compartir notas» (Web › Notas en Umbral): cerrado, el servidor contesta SHARE_OFF y aquí no sale NADA (ni botón, ni chip, ni pantalla).
//   · Quien crea la nota la comparte con UNA nota o con TODA una categoría; con personas de sus Espacios (entran al instante) o con un celular (código de un solo uso y 24 h, igual que en Espacios;
//     SGN NO manda mensajes: el código lo manda la persona, por WhatsApp o como quiera). Dos permisos: «Puede editar» y «Solo ver». Nadie más que quien la creó puede borrarla ni cambiarle la categoría.
//   · Quien recibe la ve en «Compartidas conmigo»: marca pendientes, edita (si puede), ve quién cambió qué, silencia los avisos de esa nota y puede salirse.
//   · Compartir necesita internet (nada de esto se guarda para después): así nadie cree que algo se compartió cuando no es cierto.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse. Los avisos de la campana nunca copian el texto de una nota.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        n_sh_chip: 'Compartidas ({n})', n_sh_chip0: 'Compartidas', n_sh_title: 'Compartidas conmigo', n_sh_sub: 'Notas y categorías que otras personas compartieron contigo.',
        n_sh_empty: 'Nadie te ha compartido notas todavía. Si te mandaron un código, toca «Tengo un código».', n_sh_code_btn: 'Tengo un código', n_sh_someone: 'Alguien', n_sh_from: 'De {name}',
        n_sh_role_edit: 'Puede editar', n_sh_role_view: 'Solo ver', n_sh_role_owner: 'Creó la nota', n_sh_via_cat: 'Por la categoría «{name}»', n_sh_you: 'tú', n_sh_more: 'Ver más',
        n_sh_back: 'Compartidas', n_sh_ed_hint: 'Puedes marcar pendientes y editar el texto. No puedes borrar la nota, cambiar su categoría ni compartirla.', n_sh_ro_hint: 'Solo puedes ver esta nota: no puedes cambiarla.',
        n_sh_people_h: 'Quiénes la ven', n_sh_done_by: 'Lo marcó {name}', n_sh_edit: 'Editar', n_sh_edit_title: 'Editar nota compartida', n_sh_updated_by: 'Último cambio: {name}, {when}',
        n_sh_conflict: '{name} también cambió esta nota mientras la editabas. Se guardó tu versión; los pendientes que agregó {name} se conservaron.', n_sh_conflict0: 'Otra persona también cambió esta nota mientras la editabas. Se guardó tu versión; los pendientes que agregó se conservaron.',
        n_sh_leave: 'Salirte de esta nota', n_sh_leave_cat: 'Salirte de la categoría «{name}»', n_sh_leave_ask: '¿Salirte de esta nota? Dejarás de verla; quien la creó puede volver a compartírtela.',
        n_sh_leave_cat_ask: '¿Salirte de la categoría «{name}»? Dejarás de ver todas sus notas compartidas contigo.', n_sh_leave_yes: 'Sí, salir', n_sh_left: 'Saliste de la nota.', n_sh_left_cat: 'Saliste de la categoría.',
        n_sh_notify: 'Avisarme de cambios', n_sh_notify_hint: 'Te avisamos en la campana cuando alguien cambie esta nota. El aviso nunca trae lo que escribieron.',
        n_sh_act_h: 'Quién cambió qué', n_sh_act_btn: 'Ver quién cambió qué', n_sh_act_empty: 'Todavía no hay cambios.', n_sh_act_load: 'Cargando…', n_sh_close: 'Cerrar', n_sh_discard_ask: '¿Descartar lo que escribiste?', n_sh_discard_yes: 'Sí, descartar',
        n_sh_a_items1: '{who} marcó 1 pendiente', n_sh_a_items1_me: 'Marcaste 1 pendiente', n_sh_a_itemsN: '{who} marcó {n} pendientes', n_sh_a_itemsN_me: 'Marcaste {n} pendientes', n_sh_a_edited: '{who} editó la nota', n_sh_a_edited_me: 'Editaste la nota',
        n_sh_a_shared: '{who} la compartió con {subject} ({role})', n_sh_a_shared_me: 'La compartiste con {subject} ({role})', n_sh_a_shared_to_me: '{who} la compartió contigo ({role})', n_sh_a_unshared: '{who} dejó de compartirla con {subject}', n_sh_a_unshared_me: 'Dejaste de compartirla con {subject}', n_sh_a_unshared_to_me: '{who} dejó de compartirla contigo',
        n_sh_a_role: '{who} cambió el permiso de {subject}: {role}', n_sh_a_role_me: 'Cambiaste el permiso de {subject}: {role}', n_sh_a_role_to_me: '{who} cambió tu permiso: {role}', n_sh_a_joined: '{who} entró con un código', n_sh_a_joined_me: 'Entraste con un código', n_sh_a_left: '{who} salió de la nota', n_sh_a_left_me: 'Saliste de la nota', n_sh_a_invite: '{who} creó una invitación', n_sh_a_invite_me: 'Creaste una invitación', n_sh_done_me: 'Lo marcaste tú',
        n_sh_btn: 'Compartir', n_sh_h_note: 'Compartir esta nota', n_sh_h_cat: 'Compartir la categoría «{name}»', n_sh_h_sub: 'Quien la reciba la verá en «Compartidas conmigo». Tú sigues siendo quien la guarda y la puede borrar.',
        n_sh_scope_h: '¿Qué compartes?', n_sh_scope_note: 'Solo esta nota', n_sh_scope_cat: 'Toda la categoría «{name}»', n_sh_scope_cat_hint: 'Incluye sus notas de ahora y las que agregues después.',
        n_sh_perm_h: 'Permiso para quien la reciba', n_sh_perm_edit: 'Puede editar: la ve, marca pendientes y cambia título, texto y pendientes.', n_sh_perm_view: 'Solo ver: la lee, sin cambiar nada.',
        n_sh_perm_no: 'Con ninguno de los dos puede borrar la nota, cambiar su categoría ni compartirla con otras personas.', n_sh_with_h: 'Con quién está compartida', n_sh_nobody: 'Todavía no la compartes con nadie.',
        n_sh_via_tag: 'por la categoría', n_sh_remove: 'Quitar', n_sh_remove_aria: 'Dejar de compartir con {name}', n_sh_role_of: 'Permiso de {name}', n_sh_add_h: 'Agregar a alguien de tus Espacios', n_sh_search: 'Buscar por nombre',
        n_sh_no_contacts: 'Aquí salen las personas con las que compartes un Espacio. Para invitar a otra persona, usa su celular aquí abajo.', n_sh_no_match: 'Nadie con ese nombre.', n_sh_all_have: 'Ya la compartes con todas las personas de tus Espacios.', n_sh_give: 'Compartir',
        n_sh_given: 'Compartida con {name}.', n_sh_removed: 'Listo: ya no la ve.', n_sh_role_set: 'Permiso cambiado.', n_sh_inv_h: 'Invitar con un código',
        n_sh_inv_sub: 'Escribe el celular de la persona. El código sirve una sola vez, por 24 horas y solo con ese celular. Tú se lo mandas: SGN no manda mensajes.', n_sh_phone: 'Celular de la persona', n_sh_phone_ph: '10 dígitos',
        n_sh_inv_make: 'Crear código', n_sh_code_h: 'Tu código', n_sh_code_hint: 'Se muestra solo ahora. Mándaselo a la persona: lo escribe en «Tengo un código» (Recados › Compartidas).', n_sh_copy: 'Copiar', n_sh_copied: 'Código copiado.',
        n_sh_wa: 'Mandar por WhatsApp', n_sh_wa_text: 'Te compartí una nota en Umbral. Tu código es {code}. Sirve una sola vez y por 24 horas. En Umbral entra a Recados › Compartidas › «Tengo un código».',
        n_sh_open_inv_h: 'Invitaciones abiertas', n_sh_open_inv: 'Celular terminado en {end} · {role} · vence {when}', n_sh_inv_cancel: 'Cancelar', n_sh_inv_cancelled: 'Invitación cancelada.', n_sh_done: 'Listo',
        n_sh_online: 'Compartir necesita internet. Inténtalo cuando tengas señal.', n_sh_loading: 'Cargando…', n_sh_join_h: 'Tengo un código', n_sh_join_sub: 'Escribe el código que te mandaron. Sirve una sola vez y solo con tu celular.',
        n_sh_join_label: 'Código', n_sh_join_btn: 'Entrar', n_sh_joined: 'Listo: ya ves la nota en «Compartidas conmigo».', n_sh_own_with1: 'Compartida con 1 persona', n_sh_own_with: 'Compartida con {n} personas',
        n_sh_own_none: 'Solo tú la ves.', n_sh_badge: 'Compartida con {n}', n_sh_cat_btn: 'Compartir la categoría {name}', n_sh_status: 'Estado',
        n_sh_bell: 'Recados compartidos', ac_n_notes: 'Recados compartidos', ac_n_notes_h: 'Cuando alguien comparte o cambia una nota contigo',
        n_sh_n_shared: '{name} compartió contigo «{title}»', n_sh_n_shared_cat: '{name} compartió contigo la categoría «{cat}»', n_sh_n_shared_0: '{name} compartió contigo una nota',
        n_sh_n_joined: '{name} entró a «{title}» con el código', n_sh_n_joined_0: '{name} entró a una de tus notas con el código',
        n_sh_n_items: '{name} marcó 1 pendiente en «{title}»', n_sh_n_itemsN: '{name} marcó {n} pendientes en «{title}»', n_sh_n_items_0: '{name} marcó pendientes en una nota compartida',
        n_sh_n_edited: '{name} editó «{title}»', n_sh_n_edited_0: '{name} editó una nota compartida', n_sh_n_removed: '{name} dejó de compartir «{title}» contigo', n_sh_n_removed_0: '{name} dejó de compartir una nota contigo',
        n_sh_n_left: '{name} salió de «{title}»', n_sh_n_left_0: '{name} salió de una de tus notas', n_sh_n_role: '{name} cambió tu permiso en «{title}»: {role}', n_sh_n_role_0: '{name} cambió tu permiso en una nota: {role}',
        n_e_SHARE_OFF: 'Compartir notas no está disponible por ahora.', n_e_READ_ONLY: 'Solo puedes ver esta nota: no puedes cambiarla.', n_e_NOT_A_CONTACT: 'Solo puedes compartir con personas de tus Espacios; para otra persona usa su celular.',
        n_e_SELF: 'No puedes compartir contigo misma o mismo.', n_e_ALREADY_SHARED: 'Esa persona ya tiene acceso.', n_e_PEOPLE_LIMIT: 'Ya llegó al máximo de personas por nota o categoría (25).',
        n_e_TOO_MANY_INVITES: 'Tienes muchas invitaciones abiertas. Cancela alguna o espera a que venzan.', n_e_INVITE_INVALID: 'Ese código no sirve: puede estar mal escrito, vencido, ya usado o ser de otro celular.',
        n_e_RECIPIENT_NO_SERVICE: 'Esa persona todavía no tiene Recados abiertos en su Umbral.', n_e_TARGET: 'No se pudo elegir qué compartir.', n_e_SCOPE: 'No se pudo elegir qué compartir.', n_e_ROLE: 'Elige si puede editar o solo ver.',
        n_e_PHONE: 'Escribe un celular válido, con sus 10 dígitos.', n_e_NOTHING: 'No hay nada que guardar.', n_e_MUTED: 'No se pudo cambiar el aviso.',
    },
    en: {
        n_sh_chip: 'Shared ({n})', n_sh_chip0: 'Shared', n_sh_title: 'Shared with me', n_sh_sub: 'Notes and categories other people shared with you.',
        n_sh_empty: 'Nobody has shared notes with you yet. If you were sent a code, tap “I have a code”.', n_sh_code_btn: 'I have a code', n_sh_someone: 'Someone', n_sh_from: 'From {name}',
        n_sh_role_edit: 'Can edit', n_sh_role_view: 'View only', n_sh_role_owner: 'Created the note', n_sh_via_cat: 'Through the category “{name}”', n_sh_you: 'you', n_sh_more: 'See more',
        n_sh_back: 'Shared', n_sh_ed_hint: 'You can check off to-dos and edit the text. You cannot delete the note, change its category or share it.', n_sh_ro_hint: 'You can only view this note: you cannot change it.',
        n_sh_people_h: 'Who can see it', n_sh_done_by: 'Checked by {name}', n_sh_edit: 'Edit', n_sh_edit_title: 'Edit shared note', n_sh_updated_by: 'Last change: {name}, {when}',
        n_sh_conflict: '{name} also changed this note while you were editing. Your version was saved; the to-dos {name} added were kept.', n_sh_conflict0: 'Someone else also changed this note while you were editing. Your version was saved; the to-dos they added were kept.',
        n_sh_leave: 'Leave this note', n_sh_leave_cat: 'Leave the category “{name}”', n_sh_leave_ask: 'Leave this note? You will stop seeing it; the person who created it can share it with you again.',
        n_sh_leave_cat_ask: 'Leave the category “{name}”? You will stop seeing all its notes shared with you.', n_sh_leave_yes: 'Yes, leave', n_sh_left: 'You left the note.', n_sh_left_cat: 'You left the category.',
        n_sh_notify: 'Notify me of changes', n_sh_notify_hint: 'We tell you in the bell when someone changes this note. The notice never carries what they wrote.',
        n_sh_act_h: 'Who changed what', n_sh_act_btn: 'See who changed what', n_sh_act_empty: 'No changes yet.', n_sh_act_load: 'Loading…', n_sh_close: 'Close', n_sh_discard_ask: 'Discard what you wrote?', n_sh_discard_yes: 'Yes, discard',
        n_sh_a_items1: '{who} checked off 1 to-do', n_sh_a_items1_me: 'You checked off 1 to-do', n_sh_a_itemsN: '{who} checked off {n} to-dos', n_sh_a_itemsN_me: 'You checked off {n} to-dos', n_sh_a_edited: '{who} edited the note', n_sh_a_edited_me: 'You edited the note',
        n_sh_a_shared: '{who} shared it with {subject} ({role})', n_sh_a_shared_me: 'You shared it with {subject} ({role})', n_sh_a_shared_to_me: '{who} shared it with you ({role})', n_sh_a_unshared: '{who} stopped sharing it with {subject}', n_sh_a_unshared_me: 'You stopped sharing it with {subject}', n_sh_a_unshared_to_me: '{who} stopped sharing it with you',
        n_sh_a_role: '{who} changed the permission of {subject}: {role}', n_sh_a_role_me: 'You changed the permission of {subject}: {role}', n_sh_a_role_to_me: '{who} changed your permission: {role}', n_sh_a_joined: '{who} joined with a code', n_sh_a_joined_me: 'You joined with a code', n_sh_a_left: '{who} left the note', n_sh_a_left_me: 'You left the note', n_sh_a_invite: '{who} created an invitation', n_sh_a_invite_me: 'You created an invitation', n_sh_done_me: 'You checked it',
        n_sh_btn: 'Share', n_sh_h_note: 'Share this note', n_sh_h_cat: 'Share the category “{name}”', n_sh_h_sub: 'Whoever receives it will see it in “Shared with me”. You are still the one who keeps it and can delete it.',
        n_sh_scope_h: 'What are you sharing?', n_sh_scope_note: 'Only this note', n_sh_scope_cat: 'The whole category “{name}”', n_sh_scope_cat_hint: 'It includes its notes now and the ones you add later.',
        n_sh_perm_h: 'Permission for whoever receives it', n_sh_perm_edit: 'Can edit: sees it, checks off to-dos and changes title, text and to-dos.', n_sh_perm_view: 'View only: reads it, changes nothing.',
        n_sh_perm_no: 'With either one they cannot delete the note, change its category or share it with other people.', n_sh_with_h: 'Who it is shared with', n_sh_nobody: 'You are not sharing it with anyone yet.',
        n_sh_via_tag: 'through the category', n_sh_remove: 'Remove', n_sh_remove_aria: 'Stop sharing with {name}', n_sh_role_of: 'Permission of {name}', n_sh_add_h: 'Add someone from your Spaces', n_sh_search: 'Search by name',
        n_sh_no_contacts: 'People you share a Space with show up here. To invite someone else, use their phone number below.', n_sh_no_match: 'Nobody with that name.', n_sh_all_have: 'You already share it with everyone from your Spaces.', n_sh_give: 'Share',
        n_sh_given: 'Shared with {name}.', n_sh_removed: 'Done: they no longer see it.', n_sh_role_set: 'Permission changed.', n_sh_inv_h: 'Invite with a code',
        n_sh_inv_sub: 'Type the person’s phone number. The code works once, for 24 hours and only with that phone number. You send it to them: SGN sends no messages.', n_sh_phone: 'Person’s phone number', n_sh_phone_ph: '10 digits',
        n_sh_inv_make: 'Create code', n_sh_code_h: 'Your code', n_sh_code_hint: 'It shows only now. Send it to the person: they type it in “I have a code” (Recados › Shared).', n_sh_copy: 'Copy', n_sh_copied: 'Code copied.',
        n_sh_wa: 'Send by WhatsApp', n_sh_wa_text: 'I shared a note with you in Umbral. Your code is {code}. It works once and for 24 hours. In Umbral go to Recados › Shared › “I have a code”.',
        n_sh_open_inv_h: 'Open invitations', n_sh_open_inv: 'Phone ending in {end} · {role} · expires {when}', n_sh_inv_cancel: 'Cancel', n_sh_inv_cancelled: 'Invitation cancelled.', n_sh_done: 'Done',
        n_sh_online: 'Sharing needs internet. Try again when you have signal.', n_sh_loading: 'Loading…', n_sh_join_h: 'I have a code', n_sh_join_sub: 'Type the code you were sent. It works once and only with your phone number.',
        n_sh_join_label: 'Code', n_sh_join_btn: 'Join', n_sh_joined: 'Done: you now see the note in “Shared with me”.', n_sh_own_with1: 'Shared with 1 person', n_sh_own_with: 'Shared with {n} people',
        n_sh_own_none: 'Only you see it.', n_sh_badge: 'Shared with {n}', n_sh_cat_btn: 'Share the category {name}', n_sh_status: 'Status',
        n_sh_bell: 'Shared notes', ac_n_notes: 'Shared notes', ac_n_notes_h: 'When someone shares or changes a note with you',
        n_sh_n_shared: '{name} shared “{title}” with you', n_sh_n_shared_cat: '{name} shared the category “{cat}” with you', n_sh_n_shared_0: '{name} shared a note with you',
        n_sh_n_joined: '{name} joined “{title}” with the code', n_sh_n_joined_0: '{name} joined one of your notes with the code',
        n_sh_n_items: '{name} checked off 1 to-do in “{title}”', n_sh_n_itemsN: '{name} checked off {n} to-dos in “{title}”', n_sh_n_items_0: '{name} checked off to-dos in a shared note',
        n_sh_n_edited: '{name} edited “{title}”', n_sh_n_edited_0: '{name} edited a shared note', n_sh_n_removed: '{name} stopped sharing “{title}” with you', n_sh_n_removed_0: '{name} stopped sharing a note with you',
        n_sh_n_left: '{name} left “{title}”', n_sh_n_left_0: '{name} left one of your notes', n_sh_n_role: '{name} changed your permission in “{title}”: {role}', n_sh_n_role_0: '{name} changed your permission in a note: {role}',
        n_e_SHARE_OFF: 'Sharing notes is not available right now.', n_e_READ_ONLY: 'You can only view this note: you cannot change it.', n_e_NOT_A_CONTACT: 'You can only share with people from your Spaces; for anyone else use their phone number.',
        n_e_SELF: 'You cannot share with yourself.', n_e_ALREADY_SHARED: 'That person already has access.', n_e_PEOPLE_LIMIT: 'It reached the maximum number of people per note or category (25).',
        n_e_TOO_MANY_INVITES: 'You have many open invitations. Cancel some or wait for them to expire.', n_e_INVITE_INVALID: 'That code does not work: it may be mistyped, expired, already used or for another phone number.',
        n_e_RECIPIENT_NO_SERVICE: 'That person does not have Recados open in their Umbral yet.', n_e_TARGET: 'Could not choose what to share.', n_e_SCOPE: 'Could not choose what to share.', n_e_ROLE: 'Choose whether they can edit or only view.',
        n_e_PHONE: 'Type a valid phone number with 10 digits.', n_e_NOTHING: 'There is nothing to save.', n_e_MUTED: 'The notice setting could not be changed.',
    },
};
// Modo ayuda: cada botón nuevo trae su «qué hace» y su ejemplo (mi-help.js los busca por la acción: m_<clave> y m_<clave>_e)
const HELP = {
    es: {
        m_nt_sh_open: 'Abre las notas y categorías que otras personas compartieron contigo.', m_nt_sh_open_e: 'Tu pareja te compartió la lista del súper y aquí la ves.',
        m_nt_sh_code: 'Te deja escribir el código que te mandaron para ver una nota compartida. Sirve una sola vez y solo con tu celular.', m_nt_sh_code_e: 'Tu hermana te manda un código por WhatsApp y lo escribes aquí.',
        m_nt_sh_note: 'Abre esa nota compartida para leerla y, si tienes permiso, marcar pendientes o editarla.', m_nt_sh_note_e: 'Abres la lista del súper de tu pareja y marcas lo que ya compraste.',
        m_nt_sh_share: 'Abre la hoja para compartir esta nota (o toda su categoría): con quién y con qué permiso.', m_nt_sh_share_e: 'Compartes «Viaje a Mérida» con tu pareja, para que también la edite.',
        m_nt_sh_cat: 'Comparte toda una categoría: las notas que tiene y las que agregues después.', m_nt_sh_cat_e: 'Compartes «Casa» con tu familia.',
        m_nt_sh_scope: 'Elige si compartes solo esta nota o toda su categoría.', m_nt_sh_scope_e: 'Solo la lista del súper, no todas las de «Casa».',
        m_nt_sh_role: 'Elige el permiso con el que vas a compartir: puede editar o solo ver.', m_nt_sh_role_e: '«Solo ver» para quien solo necesita leer el plan.',
        m_nt_sh_add: 'Comparte con esa persona de tus Espacios. Entra al instante y le llega un aviso.', m_nt_sh_add_e: 'Tocas a Ana y ya ve la nota.',
        m_nt_sh_remove: 'Deja de compartir con esa persona: ya no ve la nota.', m_nt_sh_remove_e: 'Quitas a alguien que ya no necesita verla.',
        m_nt_sh_invite: 'Crea un código para una persona que no está en tus Espacios. Sirve una sola vez, por 24 horas y solo con su celular. Tú se lo mandas.', m_nt_sh_invite_e: 'Escribes el celular de tu cuñado y le mandas el código.',
        m_nt_sh_copy: 'Copia el código para pegarlo donde quieras.', m_nt_sh_copy_e: 'Lo pegas en un mensaje de texto.', m_nt_sh_wa: 'Abre WhatsApp con el mensaje y el código ya escritos. Tú eliges a quién mandarlo.', m_nt_sh_wa_e: 'Lo mandas al chat de tu familia.',
        m_nt_sh_inv_cancel: 'Cancela la invitación: su código deja de servir.', m_nt_sh_inv_cancel_e: 'Te equivocaste de número.', m_nt_sh_done: 'Cierra la hoja de compartir.', m_nt_sh_done_e: 'Ya terminaste.',
        m_nt_sh_act: 'Muestra quién cambió qué en la nota y cuándo. Nunca copia lo que escribieron.', m_nt_sh_act_e: 'Ves que Ana marcó 3 pendientes ayer.', m_nt_sh_act_more: 'Muestra más cambios.', m_nt_sh_act_more_e: 'Ves lo de la semana pasada.',
        m_nt_sh_edit: 'Abre la nota para cambiar su título, su texto o sus pendientes. Solo si tienes permiso de editar.', m_nt_sh_edit_e: 'Agregas «leche» a la lista compartida.',
        m_nt_sh_save: 'Guarda tus cambios en la nota compartida. Si otra persona también la cambió, se conserva lo que agregó.', m_nt_sh_save_e: 'Guardas la lista con lo que agregaste.',
        m_nt_sh_cancel: 'Sale de la edición sin guardar.', m_nt_sh_cancel_e: 'Te arrepentiste de un cambio.', m_nt_sh_leave_ask: 'Te sales de esta nota (o de su categoría): dejas de verla. Quien la creó puede volver a compartirla contigo.', m_nt_sh_leave_ask_e: 'Ya no necesitas ver esa lista.',
        m_nt_sh_back: 'Vuelve a la lista de notas compartidas contigo.', m_nt_sh_back_e: 'Terminaste de leer una nota.', m_nt_sh_more: 'Muestra más notas compartidas.', m_nt_sh_more_e: 'Tienes muchas y quieres ver las demás.',
        m_nt_sh_status: 'Cambia el estado de la nota (por hacer, en curso, hecho…). Solo si tienes permiso de editar.', m_nt_sh_status_e: 'Marcas el plan como «En curso».', m_nt_sh_add_item: 'Agrega un pendiente nuevo a la nota.', m_nt_sh_add_item_e: 'Agregas «pan».',
        m_nt_sh_rm_item: 'Quita ese pendiente de la nota.', m_nt_sh_rm_item_e: 'Ya no hace falta.', m_nt_sh_retry: 'Vuelve a intentar cargar.', m_nt_sh_retry_e: 'Se fue la señal un momento.',
    },
    en: {
        m_nt_sh_open: 'Opens the notes and categories other people shared with you.', m_nt_sh_open_e: 'Your partner shared the grocery list and you see it here.',
        m_nt_sh_code: 'Lets you type the code you were sent to see a shared note. It works once and only with your phone number.', m_nt_sh_code_e: 'Your sister sends you a code on WhatsApp and you type it here.',
        m_nt_sh_note: 'Opens that shared note to read it and, if you have permission, check off to-dos or edit it.', m_nt_sh_note_e: 'You open your partner’s grocery list and check off what you bought.',
        m_nt_sh_share: 'Opens the sheet to share this note (or its whole category): with whom and with what permission.', m_nt_sh_share_e: 'You share “Trip to Mérida” with your partner so they can edit it too.',
        m_nt_sh_cat: 'Shares a whole category: the notes it has and the ones you add later.', m_nt_sh_cat_e: 'You share “Home” with your family.',
        m_nt_sh_scope: 'Choose whether you share only this note or its whole category.', m_nt_sh_scope_e: 'Only the grocery list, not all of “Home”.',
        m_nt_sh_role: 'Choose the permission you will share with: can edit or view only.', m_nt_sh_role_e: '“View only” for someone who just needs to read the plan.',
        m_nt_sh_add: 'Shares with that person from your Spaces. They get it right away and a notice.', m_nt_sh_add_e: 'You tap Ana and she already sees the note.',
        m_nt_sh_remove: 'Stops sharing with that person: they no longer see the note.', m_nt_sh_remove_e: 'You remove someone who no longer needs it.',
        m_nt_sh_invite: 'Creates a code for someone who is not in your Spaces. It works once, for 24 hours and only with their phone number. You send it to them.', m_nt_sh_invite_e: 'You type your brother-in-law’s number and send him the code.',
        m_nt_sh_copy: 'Copies the code so you can paste it anywhere.', m_nt_sh_copy_e: 'You paste it in a text message.', m_nt_sh_wa: 'Opens WhatsApp with the message and code already written. You choose who to send it to.', m_nt_sh_wa_e: 'You send it to your family chat.',
        m_nt_sh_inv_cancel: 'Cancels the invitation: its code stops working.', m_nt_sh_inv_cancel_e: 'You typed the wrong number.', m_nt_sh_done: 'Closes the sharing sheet.', m_nt_sh_done_e: 'You are finished.',
        m_nt_sh_act: 'Shows who changed what in the note and when. It never copies what they wrote.', m_nt_sh_act_e: 'You see that Ana checked off 3 to-dos yesterday.', m_nt_sh_act_more: 'Shows more changes.', m_nt_sh_act_more_e: 'You see last week’s.',
        m_nt_sh_edit: 'Opens the note to change its title, text or to-dos. Only if you have edit permission.', m_nt_sh_edit_e: 'You add “milk” to the shared list.',
        m_nt_sh_save: 'Saves your changes to the shared note. If someone else also changed it, what they added is kept.', m_nt_sh_save_e: 'You save the list with what you added.',
        m_nt_sh_cancel: 'Leaves editing without saving.', m_nt_sh_cancel_e: 'You changed your mind.', m_nt_sh_leave_ask: 'You leave this note (or its category): you stop seeing it. Whoever created it can share it with you again.', m_nt_sh_leave_ask_e: 'You no longer need that list.',
        m_nt_sh_back: 'Goes back to the list of notes shared with you.', m_nt_sh_back_e: 'You finished reading a note.', m_nt_sh_more: 'Shows more shared notes.', m_nt_sh_more_e: 'You have many and want to see the rest.',
        m_nt_sh_status: 'Changes the note’s status (to do, in progress, done…). Only if you have edit permission.', m_nt_sh_status_e: 'You mark the plan as “In progress”.', m_nt_sh_add_item: 'Adds a new to-do to the note.', m_nt_sh_add_item_e: 'You add “bread”.',
        m_nt_sh_rm_item: 'Removes that to-do from the note.', m_nt_sh_rm_item_e: 'It is not needed anymore.', m_nt_sh_retry: 'Tries loading again.', m_nt_sh_retry_e: 'The signal dropped for a moment.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON_USERS = svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6"/><path d="M18 14.4c1.9.8 3 2.6 3 5.6"/>');
const ICON_X = svg('<path d="M6 6l12 12M18 6 6 18"/>');
const ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
const ICON_EDIT = svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>');
const STATUSES = ['todo', 'doing', 'done', 'paused'];

window.MiNotesShare = function MiNotesShare(H, K) {
    const { S, T, esc } = H;
    const { N } = K;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', HELP.es); H.addTexts('en', HELP.en);
    // (la ficha de quien marcó un pendiente va DEBAJO del texto, no al lado)
    const SH = { own: null, list: null, total: 0, err: '', seq: 0, id: 0, note: null, draft: null, sheet: null, act: null, join: { code: '', busy: false, error: '' }, qTimer: 0, leaveCat: false };
    // Solo sale si el servidor dice que Notas está abierto Y que compartir está abierto (el interruptor global de la Web)
    const on = () => !!(S.me && S.me.notes && S.me.notes.visible && S.me.notes.share);
    const offline = () => navigator.onLine === false;
    const paint = () => { if (S.view === 'notes') H.render(); };
    const who = (name) => name || T('n_sh_someone');
    // GET /notes/notes/:id trae «share» (con cuántas personas está compartida, quién marcó qué) fuera de la nota: se junta con ella para pintarla
    // (se recuerda aparte: al marcar un pendiente o fijar la nota la app recibe la nota sin ese bloque, y no debe olvidarlo)
    const merge = (out) => { if (out && out.share && out.note) SH.own = { id: out.note.id, share: out.share }; return out && out.share ? { ...out.note, share: out.share } : out.note; };
    const shareOf = (n) => (n && n.share) || (n && SH.own && SH.own.id === n.id ? SH.own.share : null);
    const SCREENS = ['shared', 'snote', 'sedit'];
    const owns = (screen) => SCREENS.includes(screen);
    // Si el servidor dice que compartir se cerró: se limpia todo y se vuelve a la lista (y se relee /me para que el chip desaparezca)
    function fail(e, quiet) {
        if (e && e.code === 'SHARE_OFF') {
            SH.sheet = null; SH.draft = null; SH.note = null; SH.list = null; SH.seq += 1; S.modal = null;
            if (owns(N.screen)) { N.screen = 'list'; }
            H.reloadMe(); if (!quiet) H.toast(K.err(e)); H.render(); return true;
        }
        return K.bad(e, quiet);
    }
    const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
    const roleLabel = (role) => T(`n_sh_role_${role === 'edit' ? 'edit' : role === 'owner' ? 'owner' : 'view'}`);
    const pad = (n) => String(n).padStart(2, '0');
    const dayOf = (iso) => { const d = new Date(iso || ''); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    void dayOf;

    // ---- piezas que mi-notes.js pega en SUS pantallas ----
    // El chip «Compartidas (n)» junto a los filtros de la lista
    function chipHtml() {
        if (!on()) return '';
        const n = Number(S.me.notes.shared) || 0;
        return `<button type="button" class="nt-chip nt-sh-chip" data-act="nt-sh-open">${ICON_USERS}${esc(n ? T('n_sh_chip', { n }) : T('n_sh_chip0'))}</button>`;
    }
    // Una insignia en la tarjeta de una nota propia que ya se compartió
    function badge(n) {
        if (!on() || !n || !(n.sharedWith > 0)) return '';
        return `<span class="nt-pill nt-sh-badge" role="img" aria-label="${esc(T('n_sh_badge', { n: n.sharedWith }))}">${ICON_USERS}${esc(n.sharedWith)}</span>`;
    }
    // Quién marcó un pendiente (solo si no fue quien creó la nota)
    function whoDid(n, i) {
        const sh = on() && n ? shareOf(n) : null; const name = sh && sh.doneBy ? sh.doneBy[i.id] : '';
        return name && i.done ? `<small class="nt-sh-who">${esc(T('n_sh_done_by', { name }))}</small>` : '';
    }
    // El botón «Compartir» de una categoría (pantalla de Categorías)
    function catButton(c) {
        return on() ? `<button type="button" class="mi-icon-btn" data-act="nt-sh-cat" data-cat="${c.id}" aria-label="${esc(T('n_sh_cat_btn', { name: c.name }))}">${ICON_USERS}</button>` : '';
    }
    // El cuadro «Compartir» dentro de la nota propia
    function ownerBlock(n) {
        if (!on() || !n || !(n.id > 0) || n.pending) return '';
        const sh = shareOf(n); const cnt = sh ? Number(sh.sharedWith) || 0 : 0;
        const line = cnt ? T(cnt === 1 ? 'n_sh_own_with1' : 'n_sh_own_with', { n: cnt }) : T('n_sh_own_none');
        const notify = cnt ? `<label class="mi-switch nt-sh-sw"><span><strong>${esc(T('n_sh_notify'))}</strong><small class="mi-muted">${esc(T('n_sh_notify_hint'))}</small></span><input type="checkbox" data-nt-sh-notify="${n.id}" data-who="owner"${sh && sh.muted ? '' : ' checked'}></label>` : '';
        return `<section class="mi-card nt-sh-own"><div class="nt-sh-ln">${ICON_USERS}<b>${esc(line)}</b></div>
            <div class="row nt-sh-row"><button type="button" class="mi-btn small" data-act="nt-sh-share" data-scope="note" data-id="${n.id}">${ICON_USERS}<span>${esc(T('n_sh_btn'))}</span></button>${cnt ? `<button type="button" class="mi-btn small ghost" data-act="nt-sh-act" data-id="${n.id}">${esc(T('n_sh_act_btn'))}</button>` : ''}</div>${notify}</section>`;
    }

    // El texto de un aviso de la campana (source «notes»). Nunca lleva el texto de la nota: solo quién, qué pasó y el título si esa persona todavía puede ver la nota
    function noticeText(n) {
        if (!n || n.source !== 'notes') return '';
        const name = who(n.actorName); const title = n.title || '';
        const role = n.role ? roleLabel(n.role) : '';
        if (n.kind === 'shared') return n.catName ? T('n_sh_n_shared_cat', { name, cat: n.catName }) : title ? T('n_sh_n_shared', { name, title }) : T('n_sh_n_shared_0', { name });
        if (!['joined', 'items', 'edited', 'removed', 'left', 'role'].includes(n.kind)) return '';
        if (n.kind === 'items' && title) return n.count > 1 ? T('n_sh_n_itemsN', { name, n: n.count, title }) : T('n_sh_n_items', { name, title });
        return title ? T(`n_sh_n_${n.kind}`, { name, title, role }) : T(`n_sh_n_${n.kind}_0`, { name, role });
    }

    // ---- «Compartidas conmigo» ----
    async function loadShared(more) {
        const seq = ++SH.seq; SH.err = '';
        try {
            const out = await H.api('GET', `/notes/shared?limit=30&offset=${more && SH.list ? SH.list.length : 0}`); if (seq !== SH.seq) return;
            SH.list = more && SH.list ? SH.list.concat(out.notes) : out.notes; SH.total = out.total;
            if (S.me && S.me.notes && Number(S.me.notes.shared) !== out.total && !more) S.me.notes.shared = out.total;
        } catch (e) {
            if (seq !== SH.seq || fail(e, true)) return;
            SH.err = e && e.code === 'OFFLINE' ? H.T('offline') : T('n_load_err'); if (SH.list === null) SH.list = [];
        }
        if (N.screen === 'shared') paint();
    }
    function openList() { if (!on()) return; N.screen = 'shared'; N.note = null; SH.list = null; SH.note = null; SH.draft = null; H.render(); window.scrollTo(0, 0); loadShared(); }
    const sharedCard = (n) => {
        K.norm(n);
        return `<button type="button" class="nt-card" data-act="nt-sh-note" data-id="${esc(n.id)}"><span class="nt-card-top"><b>${esc(n.title || T('n_no_title'))}</b></span>
            ${n.snippet ? `<span class="nt-snip">${esc(n.snippet)}</span>` : ''}
            <span class="nt-meta"><span class="nt-pill nt-sh-from">${ICON_USERS}${esc(T('n_sh_from', { name: who(n.ownerName) }))}</span><span class="nt-pill">${esc(roleLabel(n.role))}</span>${n.catName ? `<span class="nt-pill">${esc(n.catName)}</span>` : ''}${K.kindTag(n)}${K.statePill(n)}${n.itemsTotal ? `<small>${esc(T('n_items_of', { done: n.itemsDone, total: n.itemsTotal }))}</small>` : ''}</span></button>`;
    };
    function listView() {
        let body;
        if (SH.list === null) body = `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div>`;
        else if (SH.err && !SH.list.length) body = `<p class="mi-err" role="alert">${esc(SH.err)}</p><button type="button" class="mi-btn block" data-act="nt-sh-retry">${esc(T('n_retry'))}</button>`;
        else if (!SH.list.length) body = `<p class="mi-empty">${esc(T('n_sh_empty'))}</p>`;
        else body = `<div class="nt-grid">${SH.list.map(sharedCard).join('')}</div>${SH.list.length < SH.total ? `<button type="button" class="mi-btn small ghost block" data-act="nt-sh-more">${esc(T('n_sh_more'))}</button>` : ''}`;
        return `<main class="mi-main nt"><div id="mi-nt-banners">${K.banners()}</div>
            <div class="nt-top"><button type="button" class="mi-btn ghost small" data-act="nt-back">‹ ${esc(T('n_back'))}</button><button type="button" class="mi-btn small" data-act="nt-sh-code">${esc(T('n_sh_code_btn'))}</button></div>
            <h1>${esc(T('n_sh_title'))}</h1><p class="mi-muted" style="margin:0">${esc(T('n_sh_sub'))}</p>${body}</main>`;
    }

    // ---- una nota compartida conmigo ----
    async function openShared(id) {
        N.screen = 'snote'; SH.id = Number(id); SH.note = null; SH.draft = null; SH.act = null; SH.leaveCat = false; H.render(); window.scrollTo(0, 0);
        try {
            const out = await H.api('GET', `/notes/shared/${encodeURIComponent(id)}`); if (SH.id !== Number(id) || N.screen !== 'snote') return;
            SH.note = K.norm(out.note); paint(); loadAct(Number(id));
        } catch (e) {
            if (fail(e, true)) return;
            if (SH.id === Number(id)) { H.toast(e && e.code === 'NOT_FOUND' ? K.err(e) : K.err(e)); N.screen = 'shared'; SH.list = null; H.render(); loadShared(); }
        }
    }
    async function loadAct(id) {
        SH.act = { id, list: null, all: false }; if (S.modal && S.modal.type === 'nt-sh-act') H.render();
        try { const out = await H.api('GET', `/notes/activity/${id}`); if (!SH.act || SH.act.id !== id) return; SH.act.list = out.activity || []; }
        catch (e) { if (fail(e, true)) return; if (SH.act && SH.act.id === id) SH.act.list = []; }
        if (S.modal && S.modal.type === 'nt-sh-act') H.render(); else if (N.screen === 'snote') paint();
    }
    function actLine(x) {
        const w = who(x.actorName); const subject = who(x.subjectName); const role = x.role ? roleLabel(x.role) : '';
        const key = (base) => `n_sh_a_${base}${x.actorMe ? '_me' : x.subjectMe ? '_to_me' : ''}`;
        const p = { who: w, subject, role, n: x.n };
        if (x.kind === 'items') return T(x.actorMe ? (x.n === 1 ? 'n_sh_a_items1_me' : 'n_sh_a_itemsN_me') : x.n === 1 ? 'n_sh_a_items1' : 'n_sh_a_itemsN', p);
        if (['shared', 'unshared', 'role'].includes(x.kind)) return T(key(x.kind), p);
        if (['joined', 'left', 'invite'].includes(x.kind)) return T(x.actorMe ? `n_sh_a_${x.kind}_me` : `n_sh_a_${x.kind}`, p);
        return T(x.actorMe ? 'n_sh_a_edited_me' : 'n_sh_a_edited', p);
    }
    function actCard(inModal) {
        const a = SH.act;
        const lines = a && a.list ? (a.all || inModal ? a.list : a.list.slice(0, 6)) : null;
        const inner = lines === null ? `<p class="mi-muted" style="margin:0">${esc(T('n_sh_act_load'))}</p>` : !lines.length ? `<p class="mi-muted" style="margin:0">${esc(T('n_sh_act_empty'))}</p>`
            : `<ul class="nt-sh-act">${lines.map((x) => `<li><span>${esc(K.when(x.at))}</span><b>${esc(actLine(x))}</b></li>`).join('')}</ul>${!inModal && !a.all && a.list.length > 6 ? `<button type="button" class="mi-btn small ghost" data-act="nt-sh-act-more">${esc(T('n_sh_more'))}</button>` : ''}`;
        return inModal ? inner : `<section class="mi-card nt-hist"><h2>${esc(T('n_sh_act_h'))}</h2>${inner}</section>`;
    }
    function noteView() {
        const n = SH.note;
        if (!n) return `<main class="mi-main nt"><div id="mi-nt-banners">${K.banners()}</div><div class="nt-top"><button type="button" class="mi-btn ghost small" data-act="nt-sh-back">‹ ${esc(T('n_sh_back'))}</button></div><div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('loading'))}"></div></div></main>`;
        const a = n.access; const can = a.can || {};
        const meName = ((a.people || []).find((p) => p.me) || {}).name || '';
        const whoMarked = (i) => { const nm = a.doneBy && i.done ? a.doneBy[i.id] : ''; return nm ? `<small class="nt-sh-who">${esc(nm === meName ? T('n_sh_done_me') : T('n_sh_done_by', { name: nm }))}</small>` : ''; };
        const items = n.items.length ? `<ul class="nt-items">${n.items.map((i) => { const wm = whoMarked(i); const main = `<span class="${i.done ? 'done' : ''}">${esc(i.text)}</span>`; return `<li><label class="nt-chk"><input type="checkbox" data-nt-sh-item="${esc(i.id)}"${i.done ? ' checked' : ''}${can.mark ? '' : ' disabled'}>${wm ? `<span class="nt-itc">${main}${wm}</span>${K.dueTag(i)}` : `${main}${K.dueTag(i)}`}</label></li>`; }).join('')}</ul>` : '';
        const info = K.isTracked(n) ? K.dateInfo(n) : null;
        const people = (a.people || []).map((p) => `<li><b>${esc(who(p.name))}${p.me ? ` <small>(${esc(T('n_sh_you'))})</small>` : ''}</b><span>${esc(roleLabel(p.role))}</span></li>`).join('');
        const leaveLabel = a.via === 'cat' ? T('n_sh_leave_cat', { name: a.catName }) : T('n_sh_leave');
        const upd = a.updatedByName ? `<small class="nt-when">${esc(T('n_sh_updated_by', { name: a.updatedByName, when: K.when(n.updatedAt) }))}</small>` : '';
        return `<main class="mi-main nt"><div id="mi-nt-banners">${K.banners()}</div>
            <div class="nt-top"><button type="button" class="mi-btn ghost small" data-act="nt-sh-back">‹ ${esc(T('n_sh_back'))}</button></div>
            <section class="mi-card nt-sh-banner"><div class="nt-sh-ln">${ICON_USERS}<b>${esc(T('n_sh_from', { name: who(a.ownerName) }))}</b><span class="nt-pill">${esc(roleLabel(a.role))}</span></div>
                ${a.via === 'cat' ? `<small class="mi-muted">${esc(T('n_sh_via_cat', { name: a.catName }))}</small>` : ''}<small class="mi-muted">${esc(T(can.write ? 'n_sh_ed_hint' : 'n_sh_ro_hint'))}</small></section>
            <section class="mi-card nt-read"><h1>${esc(n.title || T('n_no_title'))}</h1>
                <div class="nt-meta">${K.kindTag(n)}${K.statePill(n)}${info ? `<span class="nt-dtx${info.cls ? ` ${info.cls}` : ''}">${esc(info.text)}</span>` : ''}${n.items.length ? `<small>${esc(T('n_items_of', { done: n.items.filter((i) => i.done).length, total: n.items.length }))}</small>` : ''}${upd}</div>
                ${n.body ? `<p class="nt-body">${esc(n.body)}</p>` : ''}${items}</section>
            ${can.write ? `<button type="button" class="mi-btn block" data-act="nt-sh-edit">${ICON_EDIT}<span>${esc(T('n_sh_edit'))}</span></button>` : ''}
            <section class="mi-card"><h2>${esc(T('n_sh_people_h'))}</h2><ul class="nt-sh-people">${people}</ul>
                <label class="mi-switch nt-sh-sw"><span><strong>${esc(T('n_sh_notify'))}</strong><small class="mi-muted">${esc(T('n_sh_notify_hint'))}</small></span><input type="checkbox" data-nt-sh-notify="${n.id}" data-who="shared"${a.muted ? '' : ' checked'}></label></section>
            ${actCard(false)}
            <button type="button" class="mi-btn danger block" data-act="nt-sh-leave-ask">${esc(leaveLabel)}</button></main>`;
    }
    async function toggleItem(itemId, done) {
        const n = SH.note; if (!n || !n.access.can.mark) return;
        const it = n.items.find((x) => x.id === itemId); if (!it) return;
        it.done = done; paint();
        try { const out = await H.api('POST', `/notes/shared/${n.id}/items/${itemId}`, { done }); if (SH.note && SH.note.id === out.note.id) SH.note = K.norm(out.note); paint(); loadAct(n.id); }
        catch (e) { it.done = !done; if (!fail(e)) paint(); }
    }
    async function setNotify(id, who, checked) {
        const target = who === 'owner' ? (N.note && N.note.id === id ? shareOf(N.note) : null) : (SH.note && SH.note.id === id ? SH.note.access : null);
        const before = target ? !!target.muted : false;
        if (target) target.muted = !checked;
        try { await H.api('POST', `/notes/mute/${id}`, { muted: !checked }); }
        catch (e) { if (target) target.muted = before; if (!fail(e)) paint(); }
    }

    // ---- editar una nota compartida (con permiso de editar) ----
    function startEdit() {
        const n = SH.note; if (!n || !n.access.can.write) return;
        SH.draft = { title: n.title, body: n.body, status: n.status || 'todo', kind: n.kind, items: n.items.map((i) => ({ id: i.id, text: i.text, done: !!i.done, dueOn: i.dueOn || '' })),
            base: { rev: Number(n.rev) || 0, knownItemMax: n.items.reduce((m, i) => Math.max(m, Number(i.id) || 0), 0) }, busy: false, error: '', dirty: false };
        N.screen = 'sedit'; H.render(); window.scrollTo(0, 0);
    }
    function closeEdit() { SH.draft = null; N.screen = 'snote'; H.render(); window.scrollTo(0, 0); }
    function editView() {
        const d = SH.draft; const n = SH.note; if (!d || !n) return noteView();
        const tracked = K.isTracked(n);
        const rows = d.items.map((it, i) => `<li class="nt-irow"><input type="checkbox" data-nt-sh-idone="${i}"${it.done ? ' checked' : ''} aria-label="${esc(T('n_item_done'))}"><input type="text" class="nt-itext" data-nt-sh-itext="${i}" maxlength="300" value="${esc(it.text)}" aria-label="${esc(T('n_f_items'))} ${i + 1}"><button type="button" class="mi-icon-btn" data-act="nt-sh-rm-item" data-i="${i}" aria-label="${esc(T('n_rm_item'))}">${ICON_X}</button></li>`).join('');
        const status = tracked ? `<div class="mi-field"><span class="mi-label">${esc(T('n_sh_status'))}</span><div class="nt-chips wrap" role="group">${STATUSES.map((s) => K.chip('nt-sh-status', `data-value="${s}"`, T(`n_s_${s}`), d.status === s)).join('')}</div></div>` : '';
        const bodyB = n.kind === 'list' && !d.body ? '' : `<div class="mi-field"><label for="mi-nt-sh-body">${esc(T('n_f_body'))}</label><textarea id="mi-nt-sh-body" rows="5" maxlength="20000">${esc(d.body)}</textarea></div>`;
        return `<main class="mi-main nt"><div id="mi-nt-banners">${K.banners()}</div>
            <div class="nt-top"><h1>${esc(T('n_sh_edit_title'))}</h1><button type="button" class="mi-btn ghost small" data-act="nt-sh-cancel">${esc(T('n_cancel'))}</button></div>
            <section class="mi-card nt-form"><div class="mi-field"><label for="mi-nt-sh-title">${esc(T('n_f_title'))}</label><input id="mi-nt-sh-title" type="text" maxlength="120" autocomplete="off" value="${esc(d.title)}"></div>
                ${bodyB}<div class="mi-field"><span class="mi-label">${esc(T('n_f_items'))}</span><ul class="nt-ilist">${rows}</ul>
                    <div class="nt-newitem"><input id="mi-nt-sh-newitem" type="text" maxlength="300" autocomplete="off" enterkeyhint="done" placeholder="${esc(T('n_item_ph'))}" aria-label="${esc(T('n_add_item'))}"><button type="button" class="mi-btn small" data-act="nt-sh-add-item">${ICON_PLUS}<span>${esc(T('n_add_item'))}</span></button></div></div>
                ${status}${d.error ? `<p class="mi-err" role="alert">${esc(d.error)}</p>` : ''}
                <button type="button" class="mi-btn block" data-act="nt-sh-save"${d.busy ? ' disabled' : ''}>${esc(T(d.busy ? 'n_saving' : 'n_save'))}</button></section></main>`;
    }
    function addItem() {
        const d = SH.draft; const inp = document.getElementById('mi-nt-sh-newitem'); if (!d || !inp) return;
        const text = inp.value.trim(); if (!text) { inp.focus(); return; }
        d.items.push({ id: 0, text, done: false, dueOn: '' }); d.dirty = true; H.render();
        const again = document.getElementById('mi-nt-sh-newitem'); if (again) again.focus();
    }
    async function saveEdit() {
        const d = SH.draft; if (!d || d.busy) return;
        const items = d.items.filter((i) => i.text.trim()).map((i) => (i.id ? { id: i.id, text: i.text, done: !!i.done, dueOn: i.dueOn || '' } : { text: i.text, done: !!i.done, dueOn: i.dueOn || '' }));
        if (!d.title.trim() && !d.body.trim() && !items.length) { d.error = T('n_e_EMPTY'); H.render(); return; }
        if (offline()) { d.error = T('n_sh_online'); H.render(); return; }
        d.error = ''; d.busy = true; H.render();
        try {
            const out = await H.api('PUT', `/notes/shared/${SH.id}`, { title: d.title, body: d.body, status: d.status, items, base: d.base });
            SH.note = K.norm(out.note); SH.draft = null; N.screen = 'snote';
            H.toast(out.conflict ? (out.conflictBy ? T('n_sh_conflict', { name: out.conflictBy }) : T('n_sh_conflict0')) : T('n_saved'));
            H.render(); window.scrollTo(0, 0); loadAct(SH.id);
        } catch (e) {
            d.busy = false;
            if (fail(e, true)) return;
            d.error = K.err(e); H.render();
        }
    }
    async function leaveNow() {
        const n = SH.note; S.modal = null; if (!n) { H.render(); return; }
        try {
            const out = await H.api('POST', `/notes/shared/${n.id}/leave`, {});
            H.toast(T(out && out.leftCat ? 'n_sh_left_cat' : 'n_sh_left')); SH.note = null; N.screen = 'shared'; SH.list = null; H.render(); window.scrollTo(0, 0); loadShared();
        } catch (e) { if (!fail(e)) H.render(); }
    }

    // ---- la hoja de COMPARTIR (la de quien crea la nota o la categoría) ----
    const targetBody = (s) => (s.scope === 'note' ? { scope: 'note', noteId: s.noteId } : { scope: 'cat', catId: s.catId });
    const targetId = (s) => (s.scope === 'note' ? s.noteId : s.catId);
    async function loadAccess() {
        const s = SH.sheet; if (!s) return; const tag = `${s.scope}:${targetId(s)}`;
        try { const out = await H.api('GET', `/notes/share/${s.scope}/${targetId(s)}`); if (!SH.sheet || `${SH.sheet.scope}:${targetId(SH.sheet)}` !== tag) return; s.access = out; s.error = ''; }
        catch (e) { if (fail(e, true)) return; s.error = K.err(e); if (!s.access) s.access = { people: [], invites: [] }; }
        if (S.modal && S.modal.type === 'nt-sh-sheet') H.render();
    }
    async function loadContacts() {
        const s = SH.sheet; if (!s) return; const q = s.q;
        try { const out = await H.api('GET', `/notes/share/contacts?q=${encodeURIComponent(q)}`); if (!SH.sheet || SH.sheet.q !== q) return; s.contacts = out.contacts || []; }
        catch (e) { if (fail(e, true)) return; if (s.contacts === null) s.contacts = []; }
    }
    function patchContacts() { const el = document.getElementById('mi-nt-sh-contacts'); if (el && SH.sheet) el.innerHTML = contactsHtml(); }
    async function openSheet(scope, id) {
        if (!on()) return;
        if (offline()) { H.toast(T('n_sh_online')); return; }
        const note = scope === 'note' ? N.note : null;
        const cat = scope === 'cat' ? K.catById(Number(id)) : (note && note.catId ? K.catById(note.catId) : null);
        if (scope === 'cat' && !cat) return;
        SH.sheet = { scope, noteId: scope === 'note' ? Number(id) : 0, catId: cat ? cat.id : 0, catName: cat ? cat.name : '', role: 'view', access: null, contacts: null, q: '', phone: '', busy: false, error: '', code: null };
        S.modal = { type: 'nt-sh-sheet' }; H.render();
        await Promise.all([loadAccess(), loadContacts()]); if (S.modal && S.modal.type === 'nt-sh-sheet') H.render();
    }
    // Lo que cambió en la hoja se refleja en la nota propia abierta (cuántas personas la ven)
    async function refreshOwner() {
        const s = SH.sheet; if (!s || !N.note || !(N.note.id > 0) || N.screen !== 'note') return;
        try { const out = await H.api('GET', `/notes/notes/${N.note.id}`); if (N.screen === 'note' && N.note && N.note.id === out.note.id) { N.note = merge(out); } } catch (e) { /* se queda lo que se veía */ }
    }
    const contactsHtml = () => {
        const s = SH.sheet; if (!s) return '';
        if (s.contacts === null) return `<p class="mi-muted" style="margin:0">${esc(T('n_sh_loading'))}</p>`;
        const have = new Set(((s.access && s.access.people) || []).map((p) => p.personId));
        const list = s.contacts.filter((c) => !have.has(c.personId));
        if (!list.length) return `<p class="mi-muted" style="margin:0">${esc(s.q.trim() ? T('n_sh_no_match') : s.contacts.length ? T('n_sh_all_have') : T('n_sh_no_contacts'))}</p>`;
        return `<ul class="nt-sh-contacts">${list.map((c) => `<li><b>${esc(c.name)}</b><button type="button" class="mi-btn small" data-act="nt-sh-add" data-person="${esc(c.personId)}">${esc(T('n_sh_give'))}</button></li>`).join('')}</ul>`;
    };
    function sheetHtml() {
        const s = SH.sheet; if (!s) return '';
        const head = s.scope === 'cat' ? T('n_sh_h_cat', { name: s.catName }) : T('n_sh_h_note');
        const scope = s.scope === 'note' && s.catId || s.scope === 'cat' && s.noteId ? `<div class="mi-field"><span class="mi-label">${esc(T('n_sh_scope_h'))}</span><div class="nt-chips wrap" role="group">${K.chip('nt-sh-scope', 'data-value="note"', T('n_sh_scope_note'), s.scope === 'note')}${K.chip('nt-sh-scope', 'data-value="cat"', T('n_sh_scope_cat', { name: s.catName }), s.scope === 'cat')}</div>${s.scope === 'cat' ? `<small class="mi-muted">${esc(T('n_sh_scope_cat_hint'))}</small>` : ''}</div>` : '';
        const role = `<div class="mi-field"><span class="mi-label">${esc(T('n_sh_perm_h'))}</span><div class="nt-chips wrap" role="group">${K.chip('nt-sh-role', 'data-value="edit"', T('n_sh_role_edit'), s.role === 'edit')}${K.chip('nt-sh-role', 'data-value="view"', T('n_sh_role_view'), s.role === 'view')}</div>
            <small class="mi-muted">${esc(T(s.role === 'edit' ? 'n_sh_perm_edit' : 'n_sh_perm_view'))} ${esc(T('n_sh_perm_no'))}</small></div>`;
        const people = s.access ? s.access.people : null;
        const peopleList = people === null ? `<p class="mi-muted" style="margin:0">${esc(T('n_sh_loading'))}</p>` : !people.length ? `<p class="mi-muted" style="margin:0">${esc(T('n_sh_nobody'))}</p>`
            : `<ul class="nt-sh-people">${people.map((p) => {
                const inherited = s.scope === 'note' && p.via === 'cat';
                const sel = inherited ? `<span class="nt-pill">${esc(roleLabel(p.role))}</span>` : `<select class="nt-sh-sel" data-nt-sh-role="${esc(p.id)}" aria-label="${esc(T('n_sh_role_of', { name: p.name }))}"><option value="edit"${p.role === 'edit' ? ' selected' : ''}>${esc(T('n_sh_role_edit'))}</option><option value="view"${p.role === 'view' ? ' selected' : ''}>${esc(T('n_sh_role_view'))}</option></select>`;
                return `<li><div><b>${esc(who(p.name))}</b>${inherited ? `<small class="mi-muted">${esc(T('n_sh_via_tag'))}</small>` : ''}</div>${sel}${inherited ? '' : `<button type="button" class="mi-icon-btn" data-act="nt-sh-remove" data-id="${esc(p.id)}" aria-label="${esc(T('n_sh_remove_aria', { name: p.name }))}" title="${esc(T('n_sh_remove'))}">${ICON_X}</button>`}</li>`;
            }).join('')}</ul>`;
        const code = s.code ? `<div class="nt-sh-code"><b>${esc(T('n_sh_code_h'))}</b><output class="nt-sh-codev" aria-live="polite">${esc(s.code.code)}</output><small class="mi-muted">${esc(T('n_sh_code_hint'))}</small>
            <div class="row"><button type="button" class="mi-btn small ghost" data-act="nt-sh-copy" data-code="${esc(s.code.code)}">${esc(T('n_sh_copy'))}</button><a class="mi-btn small" href="https://wa.me/?text=${encodeURIComponent(T('n_sh_wa_text', { code: s.code.code }))}" target="_blank" rel="noopener noreferrer" data-act="nt-sh-wa">${esc(T('n_sh_wa'))}</a></div></div>` : '';
        const invites = s.access && s.access.invites && s.access.invites.length ? `<div class="mi-field"><span class="mi-label">${esc(T('n_sh_open_inv_h'))}</span><ul class="nt-sh-people">${s.access.invites.map((v) => `<li><div><small>${esc(T('n_sh_open_inv', { end: v.phoneEnd, role: roleLabel(v.role), when: K.when(v.expiresAt) }))}</small></div><button type="button" class="mi-btn small ghost" data-act="nt-sh-inv-cancel" data-id="${esc(v.id)}">${esc(T('n_sh_inv_cancel'))}</button></li>`).join('')}</ul></div>` : '';
        return shell(`<h2>${esc(head)}</h2><p class="mi-muted" style="margin:0">${esc(T('n_sh_h_sub'))}</p>${scope}${role}
            <div class="mi-field"><span class="mi-label">${esc(T('n_sh_with_h'))}</span>${peopleList}</div>
            <div class="mi-field"><span class="mi-label">${esc(T('n_sh_add_h'))}</span><input id="mi-nt-sh-q" type="search" autocomplete="off" maxlength="60" placeholder="${esc(T('n_sh_search'))}" aria-label="${esc(T('n_sh_search'))}" value="${esc(s.q)}"><div id="mi-nt-sh-contacts">${contactsHtml()}</div></div>
            <div class="mi-field"><span class="mi-label">${esc(T('n_sh_inv_h'))}</span><small class="mi-muted">${esc(T('n_sh_inv_sub'))}</small>
                <div class="nt-newitem"><input id="mi-nt-sh-phone" type="tel" inputmode="tel" autocomplete="off" maxlength="20" placeholder="${esc(T('n_sh_phone_ph'))}" aria-label="${esc(T('n_sh_phone'))}" value="${esc(s.phone)}"><button type="button" class="mi-btn small" data-act="nt-sh-invite"${s.busy ? ' disabled' : ''}>${esc(T('n_sh_inv_make'))}</button></div></div>
            ${code}${invites}${s.error ? `<p class="mi-err" role="alert">${esc(s.error)}</p>` : ''}
            <div class="row"><button type="button" class="mi-btn" data-act="nt-sh-done">${esc(T('n_sh_done'))}</button></div>`);
    }
    async function sheetCall(method, path, body, ok) {
        const s = SH.sheet; if (!s || s.busy) return;
        if (offline()) { s.error = T('n_sh_online'); H.render(); return; }
        s.busy = true; s.error = '';
        try { const out = await H.api(method, path, body); s.busy = false; if (ok) ok(out); }
        catch (e) { s.busy = false; if (fail(e, true)) return; s.error = K.err(e); }
        if (SH.sheet === s) { await loadAccess(); if (S.modal && S.modal.type === 'nt-sh-sheet') H.render(); }
    }
    const cleanPhone = (v) => String(v || '').replace(/[^\d+]/g, '');

    // ---- «Tengo un código» ----
    function joinHtml() {
        const j = SH.join;
        return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-nt-sh-join-form" role="dialog" aria-modal="true" novalidate><h2>${esc(T('n_sh_join_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('n_sh_join_sub'))}</p>
            <div class="mi-field"><label for="mi-nt-sh-code">${esc(T('n_sh_join_label'))}</label><input id="mi-nt-sh-code" class="nt-sh-codein" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" value="${esc(j.code)}" required></div>
            ${j.error ? `<p class="mi-err" role="alert">${esc(j.error)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="submit" class="mi-btn"${j.busy ? ' disabled' : ''}>${esc(T('n_sh_join_btn'))}</button></div></form></div>`;
    }
    async function submitJoin() {
        const j = SH.join; if (j.busy) return;
        if (!j.code.trim()) { j.error = K.err({ code: 'INVITE_INVALID' }); H.render(); return; }
        if (offline()) { j.error = T('n_sh_online'); H.render(); return; }
        j.busy = true; j.error = ''; H.render();
        try {
            const out = await H.api('POST', '/notes/share/join', { code: j.code });
            j.busy = false; j.code = ''; S.modal = null; H.toast(T('n_sh_joined'));
            if (S.me && S.me.notes) S.me.notes.shared = (Number(S.me.notes.shared) || 0) + 1;
            if (out && out.scope === 'note' && out.noteId) openShared(out.noteId); else openList();
        } catch (e) { j.busy = false; if (fail(e, true)) return; j.error = K.err(e); H.render(); }
    }

    // ---- lo que mi-notes.js me pasa ----
    function view() { return N.screen === 'snote' ? noteView() : N.screen === 'sedit' ? editView() : listView(); }
    function modal(m) {
        if (m.type === 'nt-sh-sheet') return sheetHtml();
        if (m.type === 'nt-sh-join') return joinHtml();
        if (m.type === 'nt-sh-act') return shell(`<h2>${esc(T('n_sh_act_h'))}</h2>${actCard(true)}<div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('n_sh_close'))}</button></div>`);
        if (m.type === 'nt-sh-leave') { const a = SH.note ? SH.note.access : null; const cat = a && a.via === 'cat'; return shell(`<h2>${esc(cat ? T('n_sh_leave_cat_ask', { name: a.catName }) : T('n_sh_leave_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('cancel'))}</button><button type="button" class="mi-btn danger" data-act="nt-sh-leave-do">${esc(T('n_sh_leave_yes'))}</button></div>`); }
        if (m.type === 'nt-sh-discard') return shell(`<h2>${esc(T('n_sh_discard_ask'))}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('n_keep'))}</button><button type="button" class="mi-btn danger" data-act="nt-sh-discard-do">${esc(T('n_sh_discard_yes'))}</button></div>`);
        return '';
    }
    async function click(act, el) {
        const id = el.dataset.id; const v = el.dataset.value;
        switch (act) {
            case 'nt-sh-open': openList(); break;
            case 'nt-sh-retry': SH.list = null; H.render(); await loadShared(); break;
            case 'nt-sh-more': await loadShared(true); break;
            case 'nt-sh-code': SH.join = { code: '', busy: false, error: '' }; S.modal = { type: 'nt-sh-join' }; H.render(); break;
            case 'nt-sh-note': await openShared(Number(id)); break;
            case 'nt-sh-back': SH.note = null; SH.draft = null; N.screen = 'shared'; H.render(); window.scrollTo(0, 0); loadShared(); break;
            case 'nt-sh-edit': startEdit(); break;
            case 'nt-sh-cancel': if (SH.draft && SH.draft.dirty) { S.modal = { type: 'nt-sh-discard' }; H.render(); } else closeEdit(); break;
            case 'nt-sh-discard-do': S.modal = null; closeEdit(); break;
            case 'nt-sh-save': await saveEdit(); break;
            case 'nt-sh-add-item': addItem(); break;
            case 'nt-sh-rm-item': if (SH.draft) { SH.draft.items.splice(Number(el.dataset.i), 1); SH.draft.dirty = true; H.render(); } break;
            case 'nt-sh-status': if (SH.draft) { SH.draft.status = v; SH.draft.dirty = true; H.render(); } break;
            case 'nt-sh-leave-ask': S.modal = { type: 'nt-sh-leave' }; H.render(); break;
            case 'nt-sh-leave-do': await leaveNow(); break;
            case 'nt-sh-act': { const nid = Number(id); SH.act = { id: nid, list: null, all: true }; S.modal = { type: 'nt-sh-act' }; H.render(); loadAct(nid); break; }
            case 'nt-sh-act-more': if (SH.act) { SH.act.all = true; H.render(); } break;
            case 'nt-sh-share': await openSheet(el.dataset.scope === 'cat' ? 'cat' : 'note', Number(id)); break;
            case 'nt-sh-cat': await openSheet('cat', Number(el.dataset.cat)); break;
            case 'nt-sh-scope': { const s = SH.sheet; if (s && (v === 'note' || v === 'cat') && s.scope !== v) { s.scope = v; s.access = null; s.code = null; s.error = ''; H.render(); await loadAccess(); } break; }
            case 'nt-sh-role': if (SH.sheet && (v === 'edit' || v === 'view')) { SH.sheet.role = v; H.render(); } break;
            case 'nt-sh-add': { const s = SH.sheet; if (!s) break; const c = (s.contacts || []).find((x) => String(x.personId) === String(el.dataset.person)); await sheetCall('POST', '/notes/share', { ...targetBody(s), personId: Number(el.dataset.person), role: s.role }, () => { H.toast(T('n_sh_given', { name: c ? c.name : '' })); refreshOwner(); }); break; }
            case 'nt-sh-remove': await sheetCall('DELETE', `/notes/share/${encodeURIComponent(id)}`, undefined, () => { H.toast(T('n_sh_removed')); refreshOwner(); }); break;
            case 'nt-sh-invite': { const s = SH.sheet; if (!s) break; const phone = cleanPhone(s.phone); if (!phone) { s.error = K.err({ code: 'PHONE' }); H.render(); break; }
                await sheetCall('POST', '/notes/share', { ...targetBody(s), phone, role: s.role }, (out) => { s.code = { code: out.code, role: s.role }; s.phone = ''; refreshOwner(); }); break; }
            case 'nt-sh-inv-cancel': await sheetCall('DELETE', `/notes/share/invite/${encodeURIComponent(id)}`, undefined, () => { H.toast(T('n_sh_inv_cancelled')); }); break;
            case 'nt-sh-copy': try { await navigator.clipboard.writeText(el.dataset.code); H.toast(T('n_sh_copied')); } catch { /* sin portapapeles: la persona ve el código grande y lo copia a mano */ } break;
            case 'nt-sh-wa': break; // es un enlace: el navegador abre WhatsApp solo; aquí no hay nada más que hacer
            case 'nt-sh-done': S.modal = null; SH.sheet = null; H.render(); await refreshOwner(); paint(); break;
            default: break;
        }
    }
    function submit(form) { if (form.id === 'mi-nt-sh-join-form') { submitJoin(); return true; } return false; }
    function input(event) {
        const t = event.target; if (!t) return false;
        const s = SH.sheet; const d = SH.draft;
        if (t.id === 'mi-nt-sh-q' && s) { s.q = t.value; clearTimeout(SH.qTimer); SH.qTimer = setTimeout(async () => { await loadContacts(); patchContacts(); }, 300); return true; }
        if (t.id === 'mi-nt-sh-phone' && s) { s.phone = t.value; return true; }
        if (t.id === 'mi-nt-sh-code') { SH.join.code = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); if (t.value !== SH.join.code) t.value = SH.join.code; return true; }
        if (!d) return false;
        if (t.id === 'mi-nt-sh-title') { d.title = t.value; d.dirty = true; return true; }
        if (t.id === 'mi-nt-sh-body') { d.body = t.value; d.dirty = true; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 2, 480)}px`; return true; }
        if (t.dataset && t.dataset.ntShItext !== undefined) { const it = d.items[Number(t.dataset.ntShItext)]; if (it) { it.text = t.value; d.dirty = true; } return true; }
        return t.id === 'mi-nt-sh-newitem';
    }
    function change(event) {
        const t = event.target; if (!t || !t.dataset) return false;
        if (t.dataset.ntShItem !== undefined && SH.note) { toggleItem(Number(t.dataset.ntShItem), t.checked); return true; }
        if (t.dataset.ntShIdone !== undefined && SH.draft) { const it = SH.draft.items[Number(t.dataset.ntShIdone)]; if (it) { it.done = t.checked; SH.draft.dirty = true; } return true; }
        if (t.dataset.ntShNotify !== undefined) { setNotify(Number(t.dataset.ntShNotify), t.dataset.who, t.checked); return true; }
        if (t.dataset.ntShRole !== undefined && SH.sheet) { const val = t.value; sheetCall('PUT', `/notes/share/${encodeURIComponent(t.dataset.ntShRole)}`, { role: val }, () => { H.toast(T('n_sh_role_set')); refreshOwner(); }); return true; }
        return false;
    }
    // «Enter» en la casilla de «Escribe un pendiente» agrega el pendiente
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.target && event.target.id === 'mi-nt-sh-newitem' && S.view === 'notes' && N.screen === 'sedit') { event.preventDefault(); addItem(); }
    });
    function reset() { SH.own = null; SH.list = null; SH.total = 0; SH.err = ''; SH.seq += 1; SH.id = 0; SH.note = null; SH.draft = null; SH.sheet = null; SH.act = null; SH.join = { code: '', busy: false, error: '' }; clearTimeout(SH.qTimer); }
    return { on, owns, view, modal, click, submit, input, change, reset, chipHtml, badge, whoDid, catButton, ownerBlock, openList, noticeText, merge, shareOf };
};
})();
