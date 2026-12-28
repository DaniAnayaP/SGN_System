// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · ESPACIOS COMPARTIDOS, pieza 4 (Daniel, 2026-12-12), dentro de Finanzas en la página /mi. Este archivo NO hace nada al cargarse: solo define window.MiSpace, y mi-app.js lo arma con lo que necesita
// (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endSpacesRoutes.js (/api/public/mi/space/*).
//   · «Mis espacios» solo sale si el servidor dice spaces.visible en /me (interruptor global de Espacios + Finanzas abierto + aviso de Finanzas aceptado). Apagado: ni se pinta (sin parpadeo). Se abre desde Finanzas.
//   · «Solo yo» (Finanzas) NUNCA se comparte: cada espacio tiene solo lo registrado DENTRO de él. El espacio donde se captura se ve SIEMPRE arriba (un selector) y se elige ANTES de guardar.
//   · Gastos con quién pagó y quiénes participan, «Para quedar a mano» (el menor número de pagos) con confirmación de la OTRA persona (la app NO mueve dinero), metas compartidas, personas y permisos, historial,
//     invitar con un código de un solo uso que la persona comparte desde su propio WhatsApp (el servidor NO manda mensajes), salir, pasar la propiedad y descargar lo mío.
//   · SIN cola offline: los espacios necesitan internet (el reparto y los saldos los decide el servidor). «Solo yo» conserva su cola. Una sola moneda por espacio. Nunca números de tarjeta.
//   · Todo texto que viene del servidor se escapa con esc() antes de pintarse. Sin on*= ni eval. Los montos van en centavos enteros; el texto se arma en el aparato con la coma decimal de la persona («12,50»).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        sp_title: 'Mis espacios', sp_entry: 'Compartido', sp_sub: 'Gastos y metas compartidos con tu familia, tu casa o tu grupo.', sp_entry_body: 'Comparte gastos y metas con otras personas. «Solo yo» sigue siendo solo tuyo.', sp_open: 'Abrir mis espacios',
        sp_notice_one: 'Tienes un aviso de Finanzas', sp_back_fin: 'Finanzas', sp_where: 'Estás en', sp_solo_yo: 'Solo yo (Finanzas)', sp_all_opt: 'Todos mis espacios', sp_new_opt: '＋ Crear un espacio', sp_join_opt: 'Tengo un código',
        sp_loading: 'Cargando…', sp_load_err: 'No se pudo cargar. Revisa tu conexión.', sp_retry: 'Reintentar', sp_refresh: 'Actualizar', sp_online: 'Los espacios necesitan internet. «Solo yo» sí guarda sin conexión.',
        sp_paused_title: 'Finanzas está en pausa.', sp_paused_body: 'Puedes ver y descargar lo tuyo, pero no registrar nada hasta que el servicio vuelva.',
        sp_x_title: 'Una cuenta compartida, sin enredos', sp_x_body: 'Un espacio es para llevar gastos y metas con otras personas: tu casa, tu familia, un viaje o tu grupo.',
        sp_x_1: 'Cada quien anota un gasto: quién pagó y entre quiénes se reparte.', sp_x_2: 'La app te dice quién le debe a quién para quedar a mano. Ejemplo: pagas un súper de $800 entre 4 y a cada quien le toca $200.', sp_x_3: 'También pueden guardar metas juntos, como unas vacaciones.', sp_x_solo: '«Solo yo» de Finanzas sigue siendo solo tuyo: nada de lo tuyo se comparte.',
        sp_empty: 'Todavía no estás en ningún espacio. Crea uno o escribe el código que te mandaron.', sp_create: 'Crear un espacio', sp_have_code: 'Tengo un código', sp_limit: 'Puedes estar en hasta {spaces} espacios y cada uno admite hasta {members} personas.',
        sp_people: '{n} personas', sp_people1: '1 persona', sp_owed_you: 'Te deben {amount}', sp_you_owe: 'Debes {amount}', sp_even: 'Estás a mano', sp_archived: 'Archivado: se borra el {date}', sp_restore: 'Recuperar',
        sp_role_owner: 'Dueña', sp_role_edit: 'Ve y captura', sp_role_view: 'Solo ve', sp_you: 'Tú', sp_you_tag: ' (tú)', sp_left_person: 'Persona que salió', sp_gone: 'ya no está',
        sp_tab_exp: 'Gastos', sp_tab_bal: 'Cuentas', sp_tab_goals: 'Metas', sp_tab_people: 'Personas', sp_tab_log: 'Historial',
        sp_add_exp: 'Registrar un gasto en «{name}»', sp_bring: 'Traer un gasto de «Solo yo»', sp_exp_empty: 'Todavía no hay gastos en este espacio.', sp_more: 'Ver más', sp_paid_by: 'Pagó {name}', sp_my_share: 'Mi parte: {amount}',
        sp_moved_out: '{name} pasó este gasto a su «Solo yo»', sp_edit: 'Editar', sp_delete: 'Borrar', sp_to_solo: 'Pasar a «Solo yo»', sp_no_part: 'No participas en este gasto',
        sp_f_amount: 'Monto', sp_f_category: 'Categoría', sp_f_date: 'Fecha', sp_f_note: 'Descripción (opcional)', sp_f_paid_by: '¿Quién pagó?', sp_f_split: '¿Entre quiénes se reparte?', sp_f_split_hint: 'Se reparte en partes iguales; los centavos que sobren los absorbe quien pagó.',
        sp_f_split_member: 'Solo la dueña elige quiénes participan; en tu caso se reparte entre todas las personas del espacio.', sp_save: 'Guardar', sp_saving: 'Guardando…', sp_cancel: 'Cancelar', sp_close: 'Cerrar', sp_add_title: 'Registrar un gasto', sp_edit_title: 'Editar el gasto', sp_in_space: 'Se guardará en «{name}».',
        sp_dup_title: 'Parece que ya existe', sp_dup_text: '{name} registró algo parecido el {date}{note}. ¿Es el mismo?', sp_dup_same: 'Es el mismo (no guardar)', sp_dup_other: 'No, es otro (guardar)',
        sp_del_ask: '¿Borrar este gasto? Los saldos se recalculan.', sp_del_yes: 'Sí, borrar', sp_goal_del_ask: '¿Borrar esta meta y sus aportes?',
        sp_bring_title: 'Traer un gasto de «Solo yo»', sp_bring_hint: 'Pasa a «{name}» y se quita de «Solo yo». Se reparte entre todas las personas del espacio. Los gastos con foto de ticket no se pueden pasar.', sp_bring_none: 'No hay gastos de «Solo yo» de los últimos dos meses que se puedan pasar.', sp_bring_do: 'Pasar al espacio',
        sp_out_title: 'Pasar a «Solo yo»', sp_out_body: 'En tu «Solo yo» queda solo lo que te tocaba ({amount}). En el espacio queda un renglón visible, sin monto, y deja de contar en las cuentas.', sp_out_account: 'Cuenta', sp_acc_cash: 'Efectivo', sp_acc_debit: 'Débito', sp_acc_credit: 'Crédito', sp_out_do: 'Pasar a «Solo yo»',
        sp_bal_title: 'Cómo van las cuentas', sp_bal_owed: 'le deben {amount}', sp_bal_owes: 'debe {amount}', sp_bal_even: 'a mano', sp_settle_title: 'Para quedar a mano', sp_settle_hint: 'Estos son los pagos mínimos para que todos queden a mano. La app NO mueve dinero: solo lleva la cuenta. La otra persona confirma cada pago.',
        sp_settle_none: 'Todos están a mano.', sp_settle_line: '{from} le paga {amount} a {to}', sp_i_paid: 'Ya pagué', sp_paid_me: 'Ya me pagó', sp_pend_title: 'Pagos por confirmar', sp_pay_line: '{from} → {to}: {amount}', sp_confirm: 'Sí, lo recibí', sp_reject: 'No fue así', sp_pay_cancel: 'Cancelar el pago',
        sp_pay_waiting: 'Esperando que {name} lo confirme', sp_pay_title: 'Anotar un pago', sp_pay_who: '{from} le paga a {to}', sp_pay_body_from: 'Le pagaste a {name}. {name} tendrá que confirmarlo para que cuente.', sp_pay_body_to: '{name} te pagó. {name} tendrá que confirmarlo para que cuente.', sp_pay_save: 'Anotar el pago', sp_pay_hist: 'Pagos anteriores',
        sp_pay_status_confirmed: 'Confirmado', sp_pay_status_rejected: 'Rechazado', sp_pay_status_cancelled: 'Cancelado', sp_pay_status_pending: 'Por confirmar',
        sp_goal_new: '＋ Nueva meta', sp_goal_empty: 'Todavía no hay metas compartidas.', sp_goal_name: 'Nombre de la meta', sp_goal_target: 'Monto que quieren juntar', sp_goal_saved: 'Llevan {saved} de {target}', sp_goal_add: 'Aportar', sp_goal_title_new: 'Nueva meta compartida', sp_goal_title_edit: 'Editar la meta',
        sp_contrib_title: 'Aportar a «{name}»', sp_contrib_hint: 'Solo se anota lo que pusiste; la app no mueve dinero.', sp_contrib_do: 'Anotar mi aporte', sp_contrib_line: '{name} aportó {amount}', sp_contrib_del: 'Quitar',
        sp_ppl_title: 'Personas del espacio', sp_invite: '＋ Invitar a alguien', sp_invites_open: 'Invitaciones abiertas', sp_invite_line: 'Celular terminado en {end} · vence {date}', sp_inv_cancel: 'Cancelar', sp_remove: 'Quitar', sp_make_owner: 'Hacer dueña', sp_leave: 'Salir del espacio', sp_rename: 'Cambiar el nombre', sp_download: 'Descargar lo mío (Excel)',
        sp_roles_hint: 'Solo la dueña invita, quita personas y cambia permisos.',
        sp_invite_title: 'Invitar a alguien', sp_invite_phone: 'Celular de la persona invitada', sp_invite_phone_hint: 'El código solo funcionará con este celular.', sp_invite_role: 'Permiso', sp_invite_make: 'Crear el código',
        sp_invite_done: 'Listo. Compártelo por tu WhatsApp:', sp_invite_code: 'Código', sp_invite_note: 'Sirve una sola vez y solo con el celular terminado en {end} (vence: {date}). SGN no envía ningún mensaje: lo mandas tú.', sp_copy: 'Copiar el código', sp_copied: 'Código copiado.', sp_wa: 'Compartir por WhatsApp',
        sp_share_text: 'Te invito a mi espacio «{name}» en Umbral. Entra a {url}, abre Finanzas › Mis espacios › «Tengo un código» y escribe: {code}. Sirve una vez y solo con este celular (vence: {date}).',
        sp_join_title: 'Tengo un código', sp_join_hint: 'Escribe el código que te mandaron. Solo funciona con el celular al que se invitó.', sp_join_code: 'Código', sp_join_do: 'Entrar al espacio', sp_joined: 'Listo, ya estás en el espacio.',
        sp_create_title: 'Crear un espacio', sp_create_name: 'Nombre del espacio', sp_create_hint: 'Por ejemplo: Casa, Viaje, Roomies. Tú serás la dueña.', sp_create_do: 'Crear', sp_rename_title: 'Cambiar el nombre',
        sp_leave_title: 'Salir de «{name}»', sp_leave_body: 'Sales al instante, sin pedir permiso. ¿Qué pasa con lo que registraste?', sp_leave_keep: 'Dejar mis gastos con mi nombre', sp_leave_anon: 'Dejarlos como «Persona que salió»', sp_leave_owner: 'Eres la dueña: elige quién sigue como dueña.',
        sp_leave_debt: 'Si debes o te deben algo, queda anotado. Puedes descargar tus gastos antes de salir.', sp_leave_do: 'Salir', sp_leave_last: 'Eres la única persona: el espacio se archiva {days} días y luego se borra. Puedes recuperarlo antes.',
        sp_remove_ask: '¿Quitar a {name}?', sp_remove_body: 'Sale al instante. Si debía algo, la deuda queda anotada como «ya no está»; lo que registró se queda a su nombre. Recibe un aviso.', sp_remove_do: 'Sí, quitar',
        sp_transfer_ask: '¿Pasar la propiedad a {name}?', sp_transfer_body: 'Ella podrá invitar, quitar personas y cambiar permisos; tú quedas como «Ve y captura».', sp_transfer_do: 'Sí, pasar la propiedad',
        sp_log_title: 'Historial del espacio', sp_log_empty: 'Todavía no hay movimientos.',
        sp_log_space_created: '{actor} creó el espacio', sp_log_space_renamed: '{actor} cambió el nombre del espacio', sp_log_invite_created: '{actor} creó una invitación', sp_log_invite_cancelled: '{actor} canceló una invitación', sp_log_member_joined: '{subject} entró al espacio',
        sp_log_role_changed: '{actor} cambió el permiso de {subject}', sp_log_member_removed: '{actor} quitó a {subject}', sp_log_ownership_transferred: '{actor} pasó la propiedad a {subject}', sp_log_member_left: '{subject} salió del espacio', sp_log_space_archived: 'El espacio se archivó',
        sp_log_space_restored: '{actor} recuperó el espacio', sp_log_expense_added: '{actor} registró un gasto de {amount}', sp_log_expense_edited: '{actor} editó un gasto ({amount})', sp_log_expense_deleted: '{actor} borró un gasto de {amount}', sp_log_expense_moved_out: '{actor} pasó un gasto a su «Solo yo»',
        sp_log_payment_marked: '{actor} anotó un pago de {amount} con {subject}', sp_log_payment_confirmed: '{actor} confirmó un pago de {amount}', sp_log_payment_rejected: '{actor} rechazó un pago de {amount}', sp_log_payment_cancelled: '{actor} canceló un pago de {amount}',
        sp_log_goal_added: '{actor} creó una meta', sp_log_goal_edited: '{actor} editó una meta', sp_log_goal_deleted: '{actor} borró una meta', sp_log_goal_contribution: '{actor} aportó {amount} a una meta', sp_log_goal_contribution_removed: '{actor} quitó un aporte',
        sp_n_joined: 'Alguien entró a uno de tus espacios.', sp_n_removed: 'Te quitaron de un espacio.', sp_n_ownership: 'Ahora eres la dueña de un espacio.', sp_n_left: 'Alguien salió de uno de tus espacios.', sp_n_payment_pending: 'Un pago espera tu confirmación.', sp_n_payment_confirmed: 'Confirmaron un pago tuyo.', sp_n_payment_rejected: 'Rechazaron un pago tuyo.',
        sp_notices_title: 'Avisos', sp_notices_seen: 'Marcar como vistos',
        sp_mydata_title: 'Mis espacios compartidos', sp_mydata_body: 'Estás o estuviste en espacios compartidos. Puedes descargar lo tuyo o pedir que se borre tu nombre.', sp_mydata_dl: 'Descargar lo mío de «{name}»', sp_mydata_erase: 'Salir de todos y pedir el borrado de mis datos',
        sp_mydata_pending: 'Pediste borrar tus datos de espacios. Se cumple el {date}.', sp_mydata_cancel: 'Cancelar la solicitud', sp_mydata_cancelled: 'Solicitud cancelada.', sp_downloaded: 'Descarga lista.',
        sp_erase_title: 'Borrar mis datos de espacios', sp_erase_body: 'Sales de TODOS tus espacios al instante. Lo que registraste se queda en cada espacio y a los {days} días se borra tu nombre. Antes puedes cancelar. «Solo yo» se borra aparte, en Finanzas.', sp_erase_pin: 'Tu PIN', sp_erase_do: 'Pedir el borrado', sp_erase_done: 'Listo. Saliste de tus espacios; tus datos se borran el {date}.',
        sp_erase_owner: 'Eres la dueña de espacios con más personas. Pasa la propiedad antes de salir.',
        sp_toast_created: 'Espacio creado.', sp_toast_saved: 'Guardado.', sp_toast_deleted: 'Borrado.', sp_toast_left: 'Saliste del espacio.', sp_toast_pay: 'Pago anotado. Falta que la otra persona lo confirme.', sp_toast_paid_ok: 'Listo.', sp_toast_moved: 'Gasto movido.', sp_toast_restored: 'Espacio recuperado.', sp_toast_invite_cancelled: 'Invitación cancelada.',
        sp_e_NOT_FOUND: 'Eso ya no está disponible.', sp_e_READ_ONLY: 'Tienes permiso solo para ver en este espacio.', sp_e_OWNER_ONLY: 'Solo la dueña del espacio puede hacer eso.', sp_e_NOT_YOURS: 'Solo quien lo registró (o la dueña) puede hacer eso.', sp_e_NOT_YOUR_PAYMENT: 'Solo puedes anotar pagos tuyos.',
        sp_e_CANNOT_REMOVE_OWNER: 'No se puede quitar a la dueña. Primero pasa la propiedad.', sp_e_INVITE_INVALID: 'Ese código no sirve: ya se usó, venció, no es para este celular o está mal escrito.', sp_e_ALREADY_MEMBER: 'Esa persona ya está en el espacio.',
        sp_e_SPACE_FULL: 'El espacio ya tiene el máximo de personas.', sp_e_SPACE_LIMIT_PERSON: 'Ya llegaste al máximo de espacios.', sp_e_TOO_MANY_INVITES: 'Hay demasiadas invitaciones abiertas. Cancela alguna.', sp_e_DUPLICATE_SUSPECT: 'Parece que ya está registrado.',
        sp_e_UID_TAKEN: 'Ese envío ya se usó. Intenta de nuevo.', sp_e_PAYMENT_NOT_ALLOWED: 'Ese pago no corresponde a lo que se debe ahora.', sp_e_PAYMENT_STALE: 'Las cuentas cambiaron y ese pago ya no corresponde. Actualiza.', sp_e_PAYMENT_CLOSED: 'Ese pago ya estaba cerrado.',
        sp_e_OWNER_MUST_TRANSFER: 'Eres la dueña de un espacio con más personas: pasa la propiedad antes de salir.', sp_e_TOO_MANY_EXPENSES: 'El espacio llegó al máximo de gastos.', sp_e_TOO_MANY_GOALS: 'El espacio llegó al máximo de metas.', sp_e_TOO_MANY_PAYMENTS: 'El espacio llegó al máximo de pagos.',
        sp_e_NOT_PARTICIPANT: 'No participas en ese gasto.', sp_e_HAS_RECEIPT: 'Ese gasto tiene foto de ticket: las fotos se quedan en «Solo yo».', sp_e_PAID_BY: 'Elige quién pagó entre las personas del espacio.', sp_e_PARTICIPANTS: 'Elige al menos una persona del espacio.', sp_e_ROLE: 'Ese permiso no es válido.', sp_e_LEAVE_MODE: 'Elige qué pasa con lo que registraste.',
        sp_e_NAME: 'Escribe un nombre (hasta 40 letras, sin números de tarjeta).', sp_e_PHONE: 'Escribe un celular válido.', sp_e_PAYMENT_PARTIES: 'Elige quién paga y quién recibe.', sp_e_SPACES_OFF: 'Los espacios no están disponibles por ahora.', sp_e_SPACES_UNAVAILABLE: 'Los espacios no están disponibles por ahora.', sp_e_SPACES_CONSENT: 'Primero acepta el aviso de Finanzas.',
        sp_e_SPACES_PAUSED: 'Finanzas está en pausa: puedes ver y descargar, pero no registrar.', sp_e_RATE_LIMIT: 'Demasiados intentos. Espera un momento.', sp_e_PIN: 'Escribe tu PIN de 4 a 6 números.', sp_e_AMOUNT: 'Escribe un monto válido, mayor que cero.', sp_e_CATEGORY: 'Elige una categoría.', sp_e_DATE: 'Elige una fecha válida.',
        sp_e_NOTE: 'La descripción es demasiado larga.', sp_e_CARD_NUMBER: 'No escribas números de tarjeta ni de cuenta.', sp_e_GOAL_NAME: 'Escribe el nombre de la meta.', sp_e_NOTHING: 'No hay nada que cambiar.', sp_e_ACCOUNT: 'Elige una cuenta.', sp_e_UID: 'No se pudo guardar. Intenta de nuevo.', sp_e_BAD_CREDENTIALS: 'El PIN no es correcto.',
        sp_legal: 'Los espacios solo llevan la cuenta entre personas; no mueven dinero ni dan asesoría financiera. [POR CONFIRMAR con abogado]',
    },
    en: {
        sp_title: 'My spaces', sp_entry: 'Shared', sp_sub: 'Expenses and goals shared with your family, your home or your group.', sp_entry_body: 'Share expenses and goals with other people. “Just me” stays only yours.', sp_open: 'Open my spaces',
        sp_notice_one: 'You have a Finance notice', sp_back_fin: 'Finance', sp_where: 'You are in', sp_solo_yo: 'Just me (Finance)', sp_all_opt: 'All my spaces', sp_new_opt: '＋ Create a space', sp_join_opt: 'I have a code',
        sp_loading: 'Loading…', sp_load_err: 'Could not load. Check your connection.', sp_retry: 'Try again', sp_refresh: 'Refresh', sp_online: 'Spaces need internet. “Just me” still saves offline.',
        sp_paused_title: 'Finance is paused.', sp_paused_body: 'You can view and download yours, but you cannot record anything until the service is back.',
        sp_x_title: 'A shared account, no hassle', sp_x_body: 'A space keeps expenses and goals with other people: your home, your family, a trip or your group.',
        sp_x_1: 'Anyone adds an expense: who paid and who it is split between.', sp_x_2: 'The app tells you who owes whom so you can settle up. Example: you pay $800 for groceries among 4 people and each one owes $200.', sp_x_3: 'You can also save goals together, like a vacation.', sp_x_solo: 'Your “Just me” in Finance stays only yours: nothing of yours is shared.',
        sp_empty: 'You are not in any space yet. Create one or type the code you were sent.', sp_create: 'Create a space', sp_have_code: 'I have a code', sp_limit: 'You can be in up to {spaces} spaces and each one takes up to {members} people.',
        sp_people: '{n} people', sp_people1: '1 person', sp_owed_you: 'You are owed {amount}', sp_you_owe: 'You owe {amount}', sp_even: 'You are even', sp_archived: 'Archived: deleted on {date}', sp_restore: 'Recover',
        sp_role_owner: 'Owner', sp_role_edit: 'Views and records', sp_role_view: 'View only', sp_you: 'You', sp_you_tag: ' (you)', sp_left_person: 'Person who left', sp_gone: 'no longer here',
        sp_tab_exp: 'Expenses', sp_tab_bal: 'Balances', sp_tab_goals: 'Goals', sp_tab_people: 'People', sp_tab_log: 'History',
        sp_add_exp: 'Record an expense in “{name}”', sp_bring: 'Bring an expense from “Just me”', sp_exp_empty: 'There are no expenses in this space yet.', sp_more: 'Show more', sp_paid_by: 'Paid by {name}', sp_my_share: 'My share: {amount}',
        sp_moved_out: '{name} moved this expense to their “Just me”', sp_edit: 'Edit', sp_delete: 'Delete', sp_to_solo: 'Move to “Just me”', sp_no_part: 'You are not part of this expense',
        sp_f_amount: 'Amount', sp_f_category: 'Category', sp_f_date: 'Date', sp_f_note: 'Description (optional)', sp_f_paid_by: 'Who paid?', sp_f_split: 'Split between whom?', sp_f_split_hint: 'Split in equal parts; any leftover cents are taken by whoever paid.',
        sp_f_split_member: 'Only the owner chooses who takes part; in your case it is split between everyone in the space.', sp_save: 'Save', sp_saving: 'Saving…', sp_cancel: 'Cancel', sp_close: 'Close', sp_add_title: 'Record an expense', sp_edit_title: 'Edit the expense', sp_in_space: 'It will be saved in “{name}”.',
        sp_dup_title: 'This looks like a repeat', sp_dup_text: '{name} recorded something similar on {date}{note}. Is it the same?', sp_dup_same: 'It is the same (do not save)', sp_dup_other: 'No, it is different (save)',
        sp_del_ask: 'Delete this expense? Balances are recalculated.', sp_del_yes: 'Yes, delete', sp_goal_del_ask: 'Delete this goal and its contributions?',
        sp_bring_title: 'Bring an expense from “Just me”', sp_bring_hint: 'It moves to “{name}” and leaves “Just me”. It is split between everyone in the space. Expenses with a receipt photo cannot be moved.', sp_bring_none: 'There are no “Just me” expenses from the last two months that can be moved.', sp_bring_do: 'Move to the space',
        sp_out_title: 'Move to “Just me”', sp_out_body: 'Your “Just me” keeps only your part ({amount}). The space keeps a visible line, without an amount, and it stops counting in the balances.', sp_out_account: 'Account', sp_acc_cash: 'Cash', sp_acc_debit: 'Debit', sp_acc_credit: 'Credit', sp_out_do: 'Move to “Just me”',
        sp_bal_title: 'How the balances stand', sp_bal_owed: 'is owed {amount}', sp_bal_owes: 'owes {amount}', sp_bal_even: 'even', sp_settle_title: 'To get even', sp_settle_hint: 'These are the fewest payments for everyone to get even. The app does NOT move money: it only keeps the count. The other person confirms each payment.',
        sp_settle_none: 'Everyone is even.', sp_settle_line: '{from} pays {to} {amount}', sp_i_paid: 'I paid', sp_paid_me: 'They paid me', sp_pend_title: 'Payments to confirm', sp_pay_line: '{from} → {to}: {amount}', sp_confirm: 'Yes, I received it', sp_reject: 'That is not right', sp_pay_cancel: 'Cancel the payment',
        sp_pay_waiting: 'Waiting for {name} to confirm', sp_pay_title: 'Record a payment', sp_pay_who: '{from} pays {to}', sp_pay_body_from: 'You paid {name}. {name} will have to confirm it for it to count.', sp_pay_body_to: '{name} paid you. {name} will have to confirm it for it to count.', sp_pay_save: 'Record the payment', sp_pay_hist: 'Earlier payments',
        sp_pay_status_confirmed: 'Confirmed', sp_pay_status_rejected: 'Rejected', sp_pay_status_cancelled: 'Cancelled', sp_pay_status_pending: 'To confirm',
        sp_goal_new: '＋ New goal', sp_goal_empty: 'There are no shared goals yet.', sp_goal_name: 'Goal name', sp_goal_target: 'Amount you want to save', sp_goal_saved: 'Saved {saved} of {target}', sp_goal_add: 'Contribute', sp_goal_title_new: 'New shared goal', sp_goal_title_edit: 'Edit the goal',
        sp_contrib_title: 'Contribute to “{name}”', sp_contrib_hint: 'This only records what you put in; the app does not move money.', sp_contrib_do: 'Record my contribution', sp_contrib_line: '{name} contributed {amount}', sp_contrib_del: 'Remove',
        sp_ppl_title: 'People in the space', sp_invite: '＋ Invite someone', sp_invites_open: 'Open invitations', sp_invite_line: 'Phone ending in {end} · expires {date}', sp_inv_cancel: 'Cancel', sp_remove: 'Remove', sp_make_owner: 'Make owner', sp_leave: 'Leave the space', sp_rename: 'Change the name', sp_download: 'Download mine (Excel)',
        sp_roles_hint: 'Only the owner invites, removes people and changes permissions.',
        sp_invite_title: 'Invite someone', sp_invite_phone: 'Phone of the invited person', sp_invite_phone_hint: 'The code will only work with this phone.', sp_invite_role: 'Permission', sp_invite_make: 'Create the code',
        sp_invite_done: 'Done. Share it from your own WhatsApp:', sp_invite_code: 'Code', sp_invite_note: 'It works once and only with the phone ending in {end} (expires: {date}). SGN sends no message: you send it.', sp_copy: 'Copy the code', sp_copied: 'Code copied.', sp_wa: 'Share on WhatsApp',
        sp_share_text: 'I am inviting you to my space “{name}” in Umbral. Go to {url}, open Finance › My spaces › “I have a code” and type: {code}. It works once and only with this phone (expires: {date}).',
        sp_join_title: 'I have a code', sp_join_hint: 'Type the code you were sent. It only works with the phone that was invited.', sp_join_code: 'Code', sp_join_do: 'Join the space', sp_joined: 'Done, you are in the space.',
        sp_create_title: 'Create a space', sp_create_name: 'Space name', sp_create_hint: 'For example: Home, Trip, Roommates. You will be the owner.', sp_create_do: 'Create', sp_rename_title: 'Change the name',
        sp_leave_title: 'Leave “{name}”', sp_leave_body: 'You leave right away, no permission needed. What happens to what you recorded?', sp_leave_keep: 'Keep my expenses under my name', sp_leave_anon: 'Show them as “Person who left”', sp_leave_owner: 'You are the owner: choose who stays as owner.',
        sp_leave_debt: 'If you owe or are owed something, it stays noted. You can download your expenses before leaving.', sp_leave_do: 'Leave', sp_leave_last: 'You are the only person: the space is archived for {days} days and then deleted. You can recover it before then.',
        sp_remove_ask: 'Remove {name}?', sp_remove_body: 'They leave right away. If they owed something, the debt stays noted as “no longer here”; what they recorded stays under their name. They get a notice.', sp_remove_do: 'Yes, remove',
        sp_transfer_ask: 'Pass ownership to {name}?', sp_transfer_body: 'They will be able to invite, remove people and change permissions; you stay as “Views and records”.', sp_transfer_do: 'Yes, pass ownership',
        sp_log_title: 'Space history', sp_log_empty: 'Nothing has happened yet.',
        sp_log_space_created: '{actor} created the space', sp_log_space_renamed: '{actor} renamed the space', sp_log_invite_created: '{actor} created an invitation', sp_log_invite_cancelled: '{actor} cancelled an invitation', sp_log_member_joined: '{subject} joined the space',
        sp_log_role_changed: '{actor} changed the permission of {subject}', sp_log_member_removed: '{actor} removed {subject}', sp_log_ownership_transferred: '{actor} passed ownership to {subject}', sp_log_member_left: '{subject} left the space', sp_log_space_archived: 'The space was archived',
        sp_log_space_restored: '{actor} recovered the space', sp_log_expense_added: '{actor} recorded an expense of {amount}', sp_log_expense_edited: '{actor} edited an expense ({amount})', sp_log_expense_deleted: '{actor} deleted an expense of {amount}', sp_log_expense_moved_out: '{actor} moved an expense to their “Just me”',
        sp_log_payment_marked: '{actor} recorded a payment of {amount} with {subject}', sp_log_payment_confirmed: '{actor} confirmed a payment of {amount}', sp_log_payment_rejected: '{actor} rejected a payment of {amount}', sp_log_payment_cancelled: '{actor} cancelled a payment of {amount}',
        sp_log_goal_added: '{actor} created a goal', sp_log_goal_edited: '{actor} edited a goal', sp_log_goal_deleted: '{actor} deleted a goal', sp_log_goal_contribution: '{actor} contributed {amount} to a goal', sp_log_goal_contribution_removed: '{actor} removed a contribution',
        sp_n_joined: 'Someone joined one of your spaces.', sp_n_removed: 'You were removed from a space.', sp_n_ownership: 'You are now the owner of a space.', sp_n_left: 'Someone left one of your spaces.', sp_n_payment_pending: 'A payment is waiting for your confirmation.', sp_n_payment_confirmed: 'A payment of yours was confirmed.', sp_n_payment_rejected: 'A payment of yours was rejected.',
        sp_notices_title: 'Notices', sp_notices_seen: 'Mark as seen',
        sp_mydata_title: 'My shared spaces', sp_mydata_body: 'You are or were in shared spaces. You can download yours or ask for your name to be erased.', sp_mydata_dl: 'Download mine from “{name}”', sp_mydata_erase: 'Leave all and ask to erase my data',
        sp_mydata_pending: 'You asked to erase your space data. It happens on {date}.', sp_mydata_cancel: 'Cancel the request', sp_mydata_cancelled: 'Request cancelled.', sp_downloaded: 'Download ready.',
        sp_erase_title: 'Erase my space data', sp_erase_body: 'You leave ALL your spaces right away. What you recorded stays in each space and after {days} days your name is erased. You can cancel before then. “Just me” is erased separately, in Finance.', sp_erase_pin: 'Your PIN', sp_erase_do: 'Ask for the erasure', sp_erase_done: 'Done. You left your spaces; your data is erased on {date}.',
        sp_erase_owner: 'You own spaces with more people. Pass ownership before leaving.',
        sp_toast_created: 'Space created.', sp_toast_saved: 'Saved.', sp_toast_deleted: 'Deleted.', sp_toast_left: 'You left the space.', sp_toast_pay: 'Payment recorded. The other person still has to confirm it.', sp_toast_paid_ok: 'Done.', sp_toast_moved: 'Expense moved.', sp_toast_restored: 'Space recovered.', sp_toast_invite_cancelled: 'Invitation cancelled.',
        sp_e_NOT_FOUND: 'That is no longer available.', sp_e_READ_ONLY: 'You can only view in this space.', sp_e_OWNER_ONLY: 'Only the owner of the space can do that.', sp_e_NOT_YOURS: 'Only whoever recorded it (or the owner) can do that.', sp_e_NOT_YOUR_PAYMENT: 'You can only record your own payments.',
        sp_e_CANNOT_REMOVE_OWNER: 'The owner cannot be removed. Pass ownership first.', sp_e_INVITE_INVALID: 'That code does not work: it was already used, expired, is not for this phone or is mistyped.', sp_e_ALREADY_MEMBER: 'That person is already in the space.',
        sp_e_SPACE_FULL: 'The space already has the maximum number of people.', sp_e_SPACE_LIMIT_PERSON: 'You reached the maximum number of spaces.', sp_e_TOO_MANY_INVITES: 'There are too many open invitations. Cancel one.', sp_e_DUPLICATE_SUSPECT: 'It looks like it is already recorded.',
        sp_e_UID_TAKEN: 'That submission was already used. Try again.', sp_e_PAYMENT_NOT_ALLOWED: 'That payment does not match what is owed now.', sp_e_PAYMENT_STALE: 'The balances changed and that payment no longer applies. Refresh.', sp_e_PAYMENT_CLOSED: 'That payment was already closed.',
        sp_e_OWNER_MUST_TRANSFER: 'You own a space with more people: pass ownership before leaving.', sp_e_TOO_MANY_EXPENSES: 'The space reached the maximum number of expenses.', sp_e_TOO_MANY_GOALS: 'The space reached the maximum number of goals.', sp_e_TOO_MANY_PAYMENTS: 'The space reached the maximum number of payments.',
        sp_e_NOT_PARTICIPANT: 'You are not part of that expense.', sp_e_HAS_RECEIPT: 'That expense has a receipt photo: photos stay in “Just me”.', sp_e_PAID_BY: 'Choose who paid among the people in the space.', sp_e_PARTICIPANTS: 'Choose at least one person from the space.', sp_e_ROLE: 'That permission is not valid.', sp_e_LEAVE_MODE: 'Choose what happens to what you recorded.',
        sp_e_NAME: 'Type a name (up to 40 letters, no card numbers).', sp_e_PHONE: 'Type a valid phone number.', sp_e_PAYMENT_PARTIES: 'Choose who pays and who receives.', sp_e_SPACES_OFF: 'Spaces are not available right now.', sp_e_SPACES_UNAVAILABLE: 'Spaces are not available right now.', sp_e_SPACES_CONSENT: 'First accept the Finance notice.',
        sp_e_SPACES_PAUSED: 'Finance is paused: you can view and download, but not record.', sp_e_RATE_LIMIT: 'Too many tries. Wait a moment.', sp_e_PIN: 'Type your PIN of 4 to 6 digits.', sp_e_AMOUNT: 'Type a valid amount, greater than zero.', sp_e_CATEGORY: 'Choose a category.', sp_e_DATE: 'Choose a valid date.',
        sp_e_NOTE: 'The description is too long.', sp_e_CARD_NUMBER: 'Do not type card or account numbers.', sp_e_GOAL_NAME: 'Type the name of the goal.', sp_e_NOTHING: 'There is nothing to change.', sp_e_ACCOUNT: 'Choose an account.', sp_e_UID: 'It could not be saved. Try again.', sp_e_BAD_CREDENTIALS: 'The PIN is not correct.',
        sp_legal: 'Spaces only keep the count between people; they do not move money or give financial advice. [POR CONFIRMAR con abogado]',
    },
};
const CATS = ['food', 'eating_out', 'transport', 'home', 'health', 'fun', 'clothes', 'education', 'other_exp'];
const CAT_ES = { food: 'Mi súper', eating_out: 'Comida hecha', transport: 'Transporte', home: 'Casa y servicios', health: 'Salud', fun: 'Diversión', clothes: 'Ropa y cuidado', education: 'Educación', other_exp: 'Otros gastos' };
const CAT_EN = { food: 'Groceries', eating_out: 'Ready-made food', transport: 'Transport', home: 'Home and bills', health: 'Health', fun: 'Fun', clothes: 'Clothes and care', education: 'Education', other_exp: 'Other expenses' };
CATS.forEach((c) => { TXT.es[`sp_c_${c}`] = CAT_ES[c]; TXT.en[`sp_c_${c}`] = CAT_EN[c]; });
// «Finanzas completas», parte 6 (2026-12-26): por comprar juntos, cuenta compartida y gráficas del espacio
Object.assign(TXT.es, {
    sp_tab_buy: 'Por comprar', sp_tab_pot: 'Cuenta compartida', sp_tab_bal: 'Saldos', sp_tab_sum: 'Análisis', sp_per_aria: 'De qué tiempo', sp_tabs_aria: 'Partes del espacio',
    sp_want_add: '＋ Agregar algo por comprar', sp_want_empty: 'Anoten aquí lo que quieren comprar juntos.', sp_want_all: 'Entre todos', sp_want_who: 'La compra: {name}', sp_want_fit: '✓ Alcanza con la cuenta', sp_want_short: 'Faltan {v} en la cuenta',
    sp_want_bought: 'Ya lo compré', sp_want_me: 'Yo la compro', sp_want_done: 'Ya comprado', sp_want_new_t: 'Algo por comprar', sp_want_edit_t: 'Cambiar', sp_want_name: '¿Qué quieren comprar?', sp_want_amount: '¿Cuánto cuesta? (opcional)', sp_want_buyer: '¿Quién la compra?',
    sp_wantbuy_t: 'Ya compré «{name}»', sp_wantbuy_from: '¿Con qué dinero?', sp_wantbuy_me: 'Lo pagué yo (se reparte entre todos)', sp_wantbuy_pot: 'De la cuenta compartida (hay {v})', sp_wantbuy_do: 'Guardar compra', sp_want_del_ask: '¿Borrar esto de la lista?',
    sp_pot_h: 'En la cuenta', sp_pot_mine: 'Yo puse', sp_pot_spent: 'Se ha pagado', sp_pot_in: 'Aportar', sp_pot_out: 'Pagar desde la cuenta', sp_pot_who: 'Lo que ha puesto cada quien', sp_pot_moves: 'Movimientos de la cuenta', sp_pot_empty: 'Aún no hay dinero anotado en la cuenta compartida.',
    sp_pot_by_in: '{name} aportó', sp_pot_by_out: 'Pagó {name}', sp_pot_note: 'La app solo lleva la cuenta: aquí no se mueve dinero. Lo de la cuenta compartida no crea deudas entre ustedes.',
    sp_pot_in_t: 'Aportar a la cuenta', sp_pot_out_t: 'Pagar desde la cuenta', sp_pot_save: 'Guardar', sp_pot_del_ask: '¿Borrar este movimiento de la cuenta?',
    sp_sum_total: 'Gastado entre todos', sp_sum_cat: 'En qué se va', sp_sum_who: 'Quién ha puesto', sp_sum_month: 'Por mes', sp_sum_empty: 'Cuando anoten gastos, aquí salen las gráficas.',
    sp_log_want_added: '{actor} agregó «{name}» por comprar', sp_log_pot_in: '{actor} aportó {amount} a la cuenta compartida', sp_log_pot_out: '{actor} pagó {amount} desde la cuenta compartida', sp_log_pot_deleted: '{actor} borró un movimiento de {amount} de la cuenta',
    sp_e_POT_SHORT: 'En la cuenta compartida no alcanza para eso.', sp_e_WANT_DONE: 'Eso ya se compró.', sp_e_WANT_NAME: 'Escribe qué quieren comprar (máximo 40 letras).', sp_e_TOO_MANY_WANTS: 'La lista ya está llena.', sp_e_TOO_MANY_POT: 'La cuenta compartida ya tiene el máximo de movimientos.',
});
Object.assign(TXT.en, {
    sp_tab_buy: 'To buy', sp_tab_pot: 'Shared account', sp_tab_bal: 'Balances', sp_tab_sum: 'Analysis', sp_per_aria: 'Which period', sp_tabs_aria: 'Parts of the space',
    sp_want_add: '＋ Add something to buy', sp_want_empty: 'Write here what you want to buy together.', sp_want_all: 'All together', sp_want_who: 'Buyer: {name}', sp_want_fit: '✓ The account covers it', sp_want_short: '{v} short in the account',
    sp_want_bought: 'I bought it', sp_want_me: 'I will buy it', sp_want_done: 'Bought', sp_want_new_t: 'Something to buy', sp_want_edit_t: 'Change', sp_want_name: 'What do you want to buy?', sp_want_amount: 'How much is it? (optional)', sp_want_buyer: 'Who buys it?',
    sp_wantbuy_t: 'I bought “{name}”', sp_wantbuy_from: 'With what money?', sp_wantbuy_me: 'I paid (split among everyone)', sp_wantbuy_pot: 'From the shared account ({v} there)', sp_wantbuy_do: 'Save purchase', sp_want_del_ask: 'Delete this from the list?',
    sp_pot_h: 'In the account', sp_pot_mine: 'I put in', sp_pot_spent: 'Paid out', sp_pot_in: 'Add money', sp_pot_out: 'Pay from the account', sp_pot_who: 'What each one has put in', sp_pot_moves: 'Account movements', sp_pot_empty: 'No money recorded in the shared account yet.',
    sp_pot_by_in: '{name} added', sp_pot_by_out: '{name} paid', sp_pot_note: 'The app only keeps the count: no money moves here. The shared account creates no debts between you.',
    sp_pot_in_t: 'Add to the account', sp_pot_out_t: 'Pay from the account', sp_pot_save: 'Save', sp_pot_del_ask: 'Delete this account movement?',
    sp_sum_total: 'Spent together', sp_sum_cat: 'Where it goes', sp_sum_who: 'Who has put in', sp_sum_month: 'By month', sp_sum_empty: 'Once you record expenses, the charts show here.',
    sp_log_want_added: '{actor} added “{name}” to buy', sp_log_pot_in: '{actor} added {amount} to the shared account', sp_log_pot_out: '{actor} paid {amount} from the shared account', sp_log_pot_deleted: '{actor} deleted a {amount} account movement',
    sp_e_POT_SHORT: 'The shared account does not have enough for that.', sp_e_WANT_DONE: 'That was already bought.', sp_e_WANT_NAME: 'Write what you want to buy (40 letters at most).', sp_e_TOO_MANY_WANTS: 'The list is full.', sp_e_TOO_MANY_POT: 'The shared account has reached its movement limit.',
});

// ---- números y fechas (todo en el aparato; el servidor vuelve a revisar todo) ----
const MAX_CENTS = 99999999999;
// «12,50», «1,200.50», «$ 3.5» → centavos enteros, o null si no se entiende
function parseAmount(raw) {
    const s = String(raw == null ? '' : raw).replace(/[\s$]/g, '');
    if (!s || /[^0-9.,]/.test(s)) return null;
    const decPos = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
    let int = s; let frac = '';
    const after = decPos >= 0 ? s.length - decPos - 1 : 0;
    if (decPos >= 0 && after >= 1 && after <= 2) { int = s.slice(0, decPos); frac = s.slice(decPos + 1); }
    int = int.replace(/[.,]/g, '');
    if (!/^\d+$/.test(int || '0') || (frac && !/^\d{1,2}$/.test(frac))) return null;
    const cents = Number(int || '0') * 100 + Number((frac + '00').slice(0, 2));
    return Number.isSafeInteger(cents) && cents > 0 && cents <= MAX_CENTS ? cents : null;
}
const centsText = (cents) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
// Lo que se manda al servidor: el monto ya con punto decimal; si no se entiende se manda tal cual y el servidor lo rechaza
const normAmount = (raw) => { const c = parseAmount(raw); return c === null ? String(raw == null ? '' : raw).replace(/[\s$]/g, '') : centsText(c); };
const pad2 = (n) => String(n).padStart(2, '0');
const localDate = (d) => { const x = d || new Date(); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; };
const monthOf = (delta) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() + delta); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}`; };
const newUid = () => {
    try { if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); } catch { /* sigue con el azar de abajo */ }
    const bytes = new Uint8Array(16); (window.crypto || { getRandomValues: (a) => a.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};
const ACCOUNTS = ['cash', 'debit', 'credit'];
const COIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.2c.6-.2 1.3-.2 2-.2 2.2 0 4 1.8 4 4"/></svg>';

window.MiSpace = function MiSpace(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en);
    // los estados del grupo (mi-space-st.js): si el archivo no cargó, la pestaña queda con sus gráficas de siempre
    const ST = window.MiSpaceSt || null;
    if (ST) { H.addTexts('es', ST.TXT.es); H.addTexts('en', ST.TXT.en); }
    const P = { page: 'list', sub: 'exp', status: null, list: null, d: null, sid: 0, log: null, mine: null, minePending: false, erasure: null, error: '', seq: 0, expLimit: 100, f: null, notices: null, ana: 'g', range: 'm', off: 0, tAcc: 'pot', st: null, stKey: '', stBusy: '', stErr: '' };
    const sm = () => (S.me && S.me.spaces) || {};
    const visible = () => !!sm().visible;
    const paused = () => !!sm().paused;
    const myId = () => (P.d ? P.d.me.personId : 0);
    const isOwner = () => !!P.d && P.d.me.role === 'owner';
    const canWrite = () => !!P.d && !paused() && P.d.me.role !== 'view';
    const money = (cents, currency) => { const cc = currency || (P.d && P.page === 'detail' ? P.d.space.currency : '') || (P.status && P.status.currency) || 'MXN'; try { return new Intl.NumberFormat(H.locale(), { style: 'currency', currency: cc }).format(cents / 100); } catch { return `$${centsText(Math.abs(cents))}`; } };
    const dayLabel = (date) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
    const stampLabel = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? '' : new Date(t).toLocaleString(H.locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
    const dateOnly = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\.+$/, ''); };
    const catName = (c) => (CATS.includes(c) ? T(`sp_c_${c}`) : String(c || ''));
    const errMsg = (e) => { const code = e && e.code; const k = `sp_e_${code}`; return code && T(k) !== k ? T(k) : H.errText(e); };
    // «Ana (tú)»: el nombre con una marca para quien soy yo (así los verbos de la frase siguen en tercera persona: «Ana (tú) registró…»)
    const nameOf = (m) => (m.name || T('sp_left_person')) + (m.personId === myId() ? T('sp_you_tag') : '');
    const memberName = (id) => { const m = P.d && P.d.members.find((x) => x.personId === id); return m ? nameOf(m) : T('sp_left_person'); };
    const activeMembers = () => (P.d ? P.d.members.filter((m) => !m.gone) : []);
    const spaceName = () => (P.d ? P.d.space.name : '');
    // GRÁFICOS DE INICIO (2026-12-22; mi-space-charts.js): si el archivo no cargó, «Mis espacios» queda exactamente como siempre (sin panel, sin barras)
    const CH = typeof window.MiSpaceCharts === 'function' ? window.MiSpaceCharts(H, { money: (c, cc) => money(c, cc), today: () => localDate(), openSpace: (id, sub) => openSpace(id, sub) }) : null;

    // Si el servidor dice que ya no hay servicio (interruptor cerrado, Finanzas cerrado o sin aviso aceptado), se vuelve a Inicio y se lee /me otra vez para que todo desaparezca
    function bad(e) {
        if (e && ['SPACES_OFF', 'SPACES_UNAVAILABLE', 'SPACES_CONSENT'].includes(e.code)) { S.modal = null; S.view = ''; S.tab = 'home'; reset(); H.reloadMe(); return true; }
        return H.fail(e, true);
    }
    function reset() { P.page = 'list'; P.sub = 'exp'; P.status = null; P.list = null; P.d = null; P.sid = 0; P.log = null; P.mine = null; P.minePending = false; P.erasure = null; P.error = ''; P.seq += 1; P.expLimit = 100; P.st = null; P.stKey = ''; P.stBusy = ''; P.stErr = ''; P.f = null; P.notices = null; if (CH) CH.reset(); }
    const fail = (e) => { if (bad(e)) return; if (P.f) { P.f.error = errMsg(e); P.f.busy = false; H.render(); } else H.toast(errMsg(e)); };

    // ---- datos ----
    async function loadList() {
        const seq = ++P.seq; P.error = '';
        try {
            const out = await H.api('GET', '/space');
            if (seq !== P.seq) return;
            P.status = out; P.list = out.spaces || []; P.erasure = out.erasure || null;
            if (CH && P.list.some((s) => s.status === 'active')) CH.load().then(() => { if (S.view === 'space' && P.page === 'list') H.render(); }); // los gráficos se leen aparte: si fallan, la lista sigue igual
            if (out.notices) { try { P.notices = (await H.api('GET', '/space/notices')).notices; } catch { P.notices = []; } } else P.notices = [];
        } catch (e) { if (seq !== P.seq) return; if (bad(e)) return; P.error = e && e.code === 'OFFLINE' ? T('offline') : T('sp_load_err'); if (P.list === null) P.list = []; }
        if (S.view === 'space') H.render();
    }
    async function loadDetail(quiet) {
        const seq = ++P.seq; P.error = '';
        try {
            const out = await H.api('GET', `/space/${encodeURIComponent(P.sid)}?limit=${P.expLimit}`);
            if (seq !== P.seq) return;
            P.d = out; P.st = null; P.stBusy = '';
            if (!P.status || !P.list) { try { P.status = await H.api('GET', '/space'); P.list = P.status.spaces; } catch { /* se queda con lo que hay */ } }
            if (P.sub === 'log') await loadLog();
        } catch (e) {
            if (seq !== P.seq) return;
            if (bad(e)) return;
            if (e && e.code === 'NOT_FOUND') { H.toast(errMsg(e)); P.page = 'list'; P.sid = 0; P.d = null; await loadList(); return; }
            if (!quiet) P.error = e && e.code === 'OFFLINE' ? T('offline') : T('sp_load_err');
        }
        if (S.view === 'space') H.render();
    }
    async function loadLog() { try { P.log = (await H.api('GET', `/space/${encodeURIComponent(P.sid)}/log?limit=200`)).log; } catch (e) { if (!bad(e)) P.log = []; } }
    function open() { S.view = 'space'; P.page = 'list'; H.render(); loadList(); window.scrollTo(0, 0); }
    function openSpace(id, sub) { P.sid = Number(id); P.page = 'detail'; P.sub = sub === 'bal' || sub === 'goals' ? sub : 'exp'; P.d = null; P.log = null; P.expLimit = 100; P.ana = 'g'; P.off = 0; P.tAcc = 'pot'; P.st = null; P.stBusy = ''; P.stErr = ''; S.view = 'space'; H.render(); loadDetail(); window.scrollTo(0, 0); }
    async function afterAction(msg) { if (msg) H.toast(msg); S.modal = null; P.f = null; if (P.page === 'detail') await loadDetail(true); else await loadList(); H.render(); }

    // «Yo»: lo que puedo descargar y borrar aunque el servicio esté apagado (rutas sin puerta)
    async function loadMine() {
        if (P.minePending) return; P.minePending = true;
        try { const out = await H.api('GET', '/space/mine'); P.mine = out.spaces || []; } catch { P.mine = P.mine || []; }
        P.minePending = false;
        try { P.erasure = P.erasure || (await H.api('GET', '/space')).erasure || null; } catch { /* con el servicio apagado no hay estado: se queda como está */ }
        if (S.tab === 'me' && (!S.view || S.view === 'me-data')) H.render(); // Cuenta › Almacenamiento y datos también espera esta lectura
    }
    function afterMe() {
        const m = /^#espacio=([A-Za-z0-9-]{4,24})$/.exec(location.hash || '');
        if (m && visible()) { const code = m[1]; try { history.replaceState(null, '', location.pathname + location.search); } catch { /* sin historial */ } open(); openModal('sp-join', { code }); }
        if (sm().hasData) loadMine();
    }

    // ---- piezas ----
    const pill = (text) => `<span class="fin-pill">${esc(text)}</span>`;
    const roleName = (r) => T(`sp_role_${r}`);
    function selector() {
        const mine = (P.list || []).filter((s) => s.status === 'active');
        const opts = mine.map((s) => `<option value="${esc(s.id)}" ${P.page === 'detail' && s.id === P.sid ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
        return `<div class="mi-field sp-where"><label for="mi-sp-where">${esc(T('sp_where'))}</label><select id="mi-sp-where" data-sp="where"><option value="_fin">${esc(T('sp_solo_yo'))}</option>${opts}<option value="_list" ${P.page === 'list' ? 'selected' : ''}>${esc(T('sp_all_opt'))}</option>${paused() ? '' : `<option value="_new">${esc(T('sp_new_opt'))}</option><option value="_join">${esc(T('sp_join_opt'))}</option>`}</select></div>`;
    }
    const banner = () => (paused() ? `<div class="fin-banner" role="status"><b>${esc(T('sp_paused_title'))}</b> ${esc(T('sp_paused_body'))}</div>` : '');
    const offlineNote = () => (navigator.onLine === false ? `<p class="mi-note" role="status">${esc(T('sp_online'))}</p>` : '');
    const head = (backAct, backLabel) => `<div class="mi-card-title"><button type="button" class="mi-btn ghost small" data-act="${backAct}">‹ ${esc(backLabel)}</button><button type="button" class="mi-btn ghost small" data-act="sp-refresh">${esc(T('sp_refresh'))}</button></div>`;
    const spinner = () => `<div class="mi-loading"><div class="mi-spin" role="status" aria-label="${esc(T('sp_loading'))}"></div></div>`;
    const errBox = () => (P.error ? `<p class="mi-err" role="alert">${esc(P.error)}</p><button type="button" class="mi-btn block" data-act="sp-refresh">${esc(T('sp_retry'))}</button>` : '');

    // ---- la lista de mis espacios ----
    const balanceLine = (c, cc) => (c > 0 ? T('sp_owed_you', { amount: money(c, cc) }) : c < 0 ? T('sp_you_owe', { amount: money(-c, cc) }) : T('sp_even'));
    function spaceCard(s) {
        if (s.status === 'archived') return `<section class="mi-card"><div class="fin-row"><div class="fin-row-body"><b>${esc(s.name)}</b><span>${esc(T('sp_archived', { date: dateOnly(s.purgeAt) }))}</span></div>${paused() ? '' : `<button type="button" class="mi-btn small" data-act="sp-restore" data-id="${esc(s.id)}">${esc(T('sp_restore'))}</button>`}</div></section>`;
        const cls = s.myBalanceCents > 0 ? 'in' : s.myBalanceCents < 0 ? 'bad' : '';
        return `<button type="button" class="mi-card sp-space" data-act="sp-open-space" data-id="${esc(s.id)}"><span class="fin-row"><span class="fin-row-body"><b>${esc(s.name)}</b><span>${esc(s.memberCount === 1 ? T('sp_people1') : T('sp_people', { n: s.memberCount }))} · ${esc(roleName(s.myRole))}</span></span><span class="fin-amt ${cls}">${esc(balanceLine(s.myBalanceCents, s.currency))}</span></span>${CH ? CH.spaceExtra(s.id) : ''}</button>`;
    }
    function noticesCard() {
        const unseen = (P.notices || []).filter((n) => !n.seen && T(`sp_n_${n.kind}`) !== `sp_n_${n.kind}`);
        if (!unseen.length) return '';
        return `<section class="mi-card"><h3>${esc(T('sp_notices_title'))}</h3>${unseen.map((n) => `<p style="margin:0">${esc(T(`sp_n_${n.kind}`))}</p>`).join('')}<button type="button" class="mi-btn ghost small" data-act="sp-notices-seen">${esc(T('sp_notices_seen'))}</button></section>`;
    }
    // Sin espacios todavía: no hay a dónde cambiarse (el selector no sirve), así que se explica para qué son con un ejemplo
    const explain = () => `<section class="mi-card sp-x"><h3>${esc(T('sp_x_title'))}</h3><p class="mi-muted" style="margin:0">${esc(T('sp_x_body'))}</p><ul class="sp-x-list"><li>${esc(T('sp_x_1'))}</li><li>${esc(T('sp_x_2'))}</li><li>${esc(T('sp_x_3'))}</li></ul><p class="sp-x-solo">${esc(T('sp_x_solo'))}</p><p class="mi-empty" style="margin:0">${esc(T('sp_empty'))}</p></section>`;
    function listView() {
        let body;
        if (P.list === null) body = spinner();
        else if (P.error && !P.list.length) body = errBox();
        else {
            const lim = P.status ? P.status.limits : { maxSpaces: 5, maxMembers: 10 };
            const cards = P.list.length ? P.list.map(spaceCard).join('') : explain();
            const actions = paused() ? '' : `<div class="mi-actions"><button type="button" class="mi-btn" data-act="sp-new">${esc(T('sp_create'))}</button><button type="button" class="mi-btn ghost" data-act="sp-join">${esc(T('sp_have_code'))}</button></div>`;
            const charts = CH && P.list.some((s) => s.status === 'active');
            body = `${noticesCard()}${charts ? CH.hero() : ''}${cards}${actions}<p class="mi-muted" style="margin:0;font-size:.85rem">${esc(T('sp_limit', { spaces: lim.maxSpaces, members: lim.maxMembers }))}</p>${charts ? CH.rest() : ''}`;
        }
        return `<main class="mi-main sp">${head('sp-fin', T('sp_back_fin'))}<h1 class="mi-sr">${esc(T('sp_title'))}</h1><p class="mi-muted" style="margin:0">${esc(T('sp_sub'))}</p>${window.MiReports ? window.MiReports.button('spaces') : ''}${P.list && P.list.length ? selector() : ''}${banner()}${offlineNote()}${body}<p class="mi-muted sp-legal">${esc(T('sp_legal'))}</p></main>`;
    }

    // ---- un espacio ----
    function expenseRow(e) {
        if (e.status === 'moved_out') return `<div class="fin-mov sp-moved"><div class="fin-row"><div class="fin-row-body"><b>${esc(e.note || catName(e.category))}</b><span>${esc(dayLabel(e.date))} · ${esc(T('sp_moved_out', { name: memberName(e.createdBy) }))}</span></div></div></div>`;
        const mine = e.parts.find((p) => p.personId === myId());
        const own = e.createdBy === myId();
        const acts = [];
        if (canWrite() && (own || isOwner())) acts.push(`<button type="button" class="mi-btn small ghost" data-act="sp-exp-edit" data-id="${esc(e.id)}">${esc(T('sp_edit'))}</button><button type="button" class="mi-btn small ghost" data-act="sp-exp-del" data-id="${esc(e.id)}">${esc(T('sp_delete'))}</button>`);
        if (canWrite() && own && mine) acts.push(`<button type="button" class="mi-btn small ghost" data-act="sp-exp-out" data-id="${esc(e.id)}">${esc(T('sp_to_solo'))}</button>`);
        return `<div class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(e.note || catName(e.category))}</b><span>${esc(dayLabel(e.date))} · ${esc(catName(e.category))} · ${esc(T('sp_paid_by', { name: memberName(e.paidBy) }))}</span><span>${esc(mine ? T('sp_my_share', { amount: money(mine.shareCents) }) : T('sp_no_part'))}</span></div><span class="fin-amt">${esc(money(e.amountCents))}</span></div>${acts.length ? `<div class="fin-mov-actions">${acts.join('')}</div>` : ''}</div>`;
    }
    function expensesTab() {
        const d = P.d;
        const add = canWrite() ? `<button type="button" class="mi-btn block" data-act="sp-exp-new">${esc(T('sp_add_exp', { name: d.space.name }))}</button><button type="button" class="mi-btn ghost block" data-act="sp-movein">${esc(T('sp_bring'))}</button>` : '';
        const items = d.expenses.items;
        const more = items.length < d.expenses.total ? `<button type="button" class="mi-btn small ghost" data-act="sp-more">${esc(T('sp_more'))}</button>` : '';
        return `${add}<section class="mi-card">${items.length ? items.map(expenseRow).join('') : `<p class="mi-empty">${esc(T('sp_exp_empty'))}</p>`}${more}</section>`;
    }
    function balanceTab() {
        const d = P.d;
        const bals = d.members.filter((m) => !m.gone || m.balanceCents !== 0).map((m) => {
            const nm = nameOf(m);
            const cls = m.balanceCents > 0 ? 'in' : m.balanceCents < 0 ? 'bad' : '';
            const txt = m.balanceCents > 0 ? T('sp_bal_owed', { amount: money(m.balanceCents) }) : m.balanceCents < 0 ? T('sp_bal_owes', { amount: money(-m.balanceCents) }) : T('sp_bal_even');
            return `<div class="fin-row"><div class="fin-row-body"><b>${esc(nm)}</b>${m.gone ? `<span>${esc(T('sp_gone'))}</span>` : ''}</div><span class="fin-amt ${cls}">${esc(txt)}</span></div>`;
        }).join('');
        const goneIds = new Set(d.members.filter((m) => m.gone).map((m) => m.personId));
        const sugg = d.suggestions.length ? d.suggestions.map((s) => {
            const line = T('sp_settle_line', { from: memberName(s.from), to: memberName(s.to), amount: money(s.cents) });
            const waiting = d.payments.some((p) => p.status === 'pending' && ((p.from === s.from && p.to === s.to) || (p.from === s.to && p.to === s.from))); // ya hay un pago de ese par esperando confirmación: no se anota otro
            const usable = canWrite() && !waiting && !goneIds.has(s.from) && !goneIds.has(s.to) && (s.from === myId() || s.to === myId());
            const btn = !usable ? '' : `<button type="button" class="mi-btn small" data-act="sp-pay-open" data-from="${esc(s.from)}" data-to="${esc(s.to)}" data-cents="${esc(s.cents)}">${esc(s.from === myId() ? T('sp_i_paid') : T('sp_paid_me'))}</button>`;
            return `<div class="fin-row"><div class="fin-row-body"><b>${esc(line)}</b></div>${btn}</div>`;
        }).join('') : `<p class="mi-muted" style="margin:0">${esc(T('sp_settle_none'))}</p>`;
        const pend = d.payments.filter((p) => p.status === 'pending').map((p) => {
            const btns = canWrite() ? (p.canConfirm ? `<button type="button" class="mi-btn small" data-act="sp-pay-confirm" data-id="${esc(p.id)}">${esc(T('sp_confirm'))}</button><button type="button" class="mi-btn small ghost" data-act="sp-pay-reject" data-id="${esc(p.id)}">${esc(T('sp_reject'))}</button>`
                : p.canCancel ? `<button type="button" class="mi-btn small ghost" data-act="sp-pay-cancel" data-id="${esc(p.id)}">${esc(T('sp_pay_cancel'))}</button>` : '') : '';
            const other = p.from === myId() ? p.to : p.from;
            return `<div class="fin-mov pend"><div class="fin-row"><div class="fin-row-body"><b>${esc(T('sp_pay_line', { from: memberName(p.from), to: memberName(p.to), amount: money(p.amountCents) }))}</b>${p.initiatedBy === myId() ? `<span>${esc(T('sp_pay_waiting', { name: memberName(other) }))}</span>` : ''}</div></div>${btns ? `<div class="fin-mov-actions">${btns}</div>` : ''}</div>`;
        }).join('');
        const hist = d.payments.filter((p) => p.status !== 'pending').slice(0, 10).map((p) => `<div class="fin-row"><div class="fin-row-body"><b>${esc(T('sp_pay_line', { from: memberName(p.from), to: memberName(p.to), amount: money(p.amountCents) }))}</b><span>${esc(T(`sp_pay_status_${p.status}`))} · ${esc(stampLabel(p.resolvedAt || p.createdAt))}</span></div></div>`).join('');
        return `<section class="mi-card"><h3>${esc(T('sp_bal_title'))}</h3>${bals}</section>
            ${pend ? `<section class="mi-card fin-pending"><h3>${esc(T('sp_pend_title'))}</h3>${pend}</section>` : ''}
            <section class="mi-card"><h3>${esc(T('sp_settle_title'))}</h3><p class="mi-muted" style="margin:0;font-size:.85rem">${esc(T('sp_settle_hint'))}</p>${sugg}</section>
            ${hist ? `<section class="mi-card"><h3>${esc(T('sp_pay_hist'))}</h3>${hist}</section>` : ''}`;
    }
    function goalsTab() {
        const d = P.d;
        const add = canWrite() ? `<button type="button" class="mi-btn block" data-act="sp-goal-new">${esc(T('sp_goal_new'))}</button>` : '';
        const cards = d.goals.length ? d.goals.map((g) => {
            const pct = g.targetCents ? Math.max(0, Math.min(100, Math.round((g.savedCents / g.targetCents) * 100))) : 0;
            const mineOrOwner = canWrite() && (g.createdBy === myId() || isOwner());
            const contribs = g.contribs.slice(0, 5).map((c) => `<span class="mi-muted" style="font-size:.82rem">${esc(T('sp_contrib_line', { name: memberName(c.personId), amount: money(c.amountCents) }))}${canWrite() && (c.personId === myId() || isOwner()) ? ` <button type="button" class="mi-btn small ghost" data-act="sp-contrib-del" data-gid="${esc(g.id)}" data-id="${esc(c.id)}">${esc(T('sp_contrib_del'))}</button>` : ''}</span>`).join('');
            return `<section class="mi-card"><div class="fin-row"><div class="fin-row-body"><b>${esc(g.name)}</b><span>${esc(T('sp_goal_saved', { saved: money(g.savedCents), target: money(g.targetCents) }))}</span></div><span class="fin-amt">${pct}%</span></div><div class="fin-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(g.name)}"><i style="width:${pct}%"></i></div>${contribs}
                ${canWrite() ? `<div class="fin-mov-actions"><button type="button" class="mi-btn small" data-act="sp-contrib" data-id="${esc(g.id)}">${esc(T('sp_goal_add'))}</button>${mineOrOwner ? `<button type="button" class="mi-btn small ghost" data-act="sp-goal-edit" data-id="${esc(g.id)}">${esc(T('sp_edit'))}</button><button type="button" class="mi-btn small ghost" data-act="sp-goal-del" data-id="${esc(g.id)}">${esc(T('sp_delete'))}</button>` : ''}</div>` : ''}</section>`;
        }).join('') : `<p class="mi-empty">${esc(T('sp_goal_empty'))}</p>`;
        return `${add}${cards}`;
    }
    // ---- por comprar juntos, cuenta compartida y gráficas (parte 6) ----
    const potOf = () => (P.d && P.d.pot) || { balanceCents: 0, inCents: 0, outCents: 0, myInCents: 0, byPerson: [], entries: [] };
    const wantsOf = () => (P.d && P.d.wants) || [];
    function buyTab() {
        const d = P.d; const pot = potOf(); const hasPot = pot.entries.length > 0;
        const add = canWrite() ? `<button type="button" class="mi-btn fin-mid" data-act="sp-want-new">${esc(T('sp_want_add'))}</button>` : '';
        const open = wantsOf().filter((w) => !w.done); const done = wantsOf().filter((w) => w.done);
        const rows = open.map((w) => {
            const fit = !hasPot || w.amountCents === null ? '' : w.amountCents <= pot.balanceCents ? `<em class="fin-tag in">${esc(T('sp_want_fit'))}</em>` : `<em class="fin-tag">${esc(T('sp_want_short', { v: money(w.amountCents - pot.balanceCents) }))}</em>`;
            const mine = w.createdBy === myId() || isOwner();
            const acts = canWrite() ? `<div class="fin-mov-actions sp-acts"><button type="button" class="mi-btn small" data-act="sp-want-buy" data-id="${esc(w.id)}">${esc(T('sp_want_bought'))}</button>${w.buyer ? '' : `<button type="button" class="mi-btn small ghost" data-act="sp-want-me" data-id="${esc(w.id)}">${esc(T('sp_want_me'))}</button>`}${mine ? `<button type="button" class="mi-btn small ghost" data-act="sp-want-edit" data-id="${esc(w.id)}">${esc(T('sp_edit'))}</button><button type="button" class="mi-btn small ghost" data-act="sp-want-del" data-id="${esc(w.id)}">${esc(T('sp_delete'))}</button>` : ''}</div>` : '';
            return `<div class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(w.name)}</b><span>${esc(`${catName(w.category)} · ${w.buyer ? T('sp_want_who', { name: memberName(w.buyer) }) : T('sp_want_all')}`)}</span>${fit ? `<span>${fit}</span>` : ''}</div>${w.amountCents === null ? '' : `<span class="fin-amt">${esc(money(w.amountCents))}</span>`}</div>${acts}</div>`;
        }).join('');
        const old = done.length ? `<section class="mi-card sp-done"><h3>${esc(T('sp_want_done'))}</h3>${done.map((w) => `<div class="fin-row"><div class="fin-row-body"><b>✓ ${esc(w.name)}</b></div></div>`).join('')}</section>` : '';
        return `${add}<section class="mi-card">${rows || `<p class="mi-empty">${esc(T('sp_want_empty'))}</p>`}</section>${old}`;
    }
    function potTab() {
        const pot = potOf();
        const kpi = (key, cents) => `<div><small>${esc(T(key))}</small><b>${esc(money(cents))}</b></div>`;
        const acts = canWrite() ? `<div class="mi-actions sp-pot-acts"><button type="button" class="mi-btn" data-act="sp-pot-in">${esc(T('sp_pot_in'))}</button><button type="button" class="mi-btn ghost" data-act="sp-pot-out" ${pot.balanceCents > 0 ? '' : 'disabled'}>${esc(T('sp_pot_out'))}</button></div>` : '';
        const who = pot.byPerson.length ? `<section class="mi-card"><h3>${esc(T('sp_pot_who'))}</h3>${bars(pot.byPerson.map((x) => [memberName(x.personId), x.cents]), 'save')}</section>` : '';
        const rows = pot.entries.map((e) => {
            const mine = canWrite() && (e.personId === myId() || isOwner());
            const title = e.kind === 'in' ? T('sp_pot_by_in', { name: memberName(e.personId) }) : (e.note || catName(e.category));
            const info = [dayLabel(e.date), e.kind === 'in' ? e.note : T('sp_pot_by_out', { name: memberName(e.personId) })].filter(Boolean).join(' · ');
            return `<div class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(title)}</b><span>${esc(info)}</span></div><span class="fin-amt ${e.kind === 'in' ? 'in' : ''}">${e.kind === 'in' ? '+' : '−'}${esc(money(e.amountCents))}</span></div>${mine ? `<div class="fin-mov-actions sp-one"><button type="button" class="mi-btn small ghost" data-act="sp-pot-del" data-id="${esc(e.id)}">${esc(T('sp_delete'))}</button></div>` : ''}</div>`;
        }).join('');
        return `<section class="mi-card"><div class="fcd-kpis">${kpi('sp_pot_h', pot.balanceCents)}${kpi('sp_pot_mine', pot.myInCents)}${kpi('sp_pot_spent', pot.outCents)}</div>${acts}</section>${who}<section class="mi-card"><h3>${esc(T('sp_pot_moves'))}</h3>${rows || `<p class="mi-empty">${esc(T('sp_pot_empty'))}</p>`}</section><p class="mi-muted" style="margin:0">${esc(T('sp_pot_note'))}</p>`;
    }
    // barras horizontales: [[nombre, centavos]] contra la más grande; cada una con su cifra escrita
    function bars(list, cls) {
        const max = list.reduce((m, x) => Math.max(m, x[1]), 1);
        return list.map(([name, cents]) => `<div class="frp-row"><div class="frp-top"><b>${esc(name)}</b><span>${esc(money(cents))}</span></div><div class="frp-bar" aria-hidden="true"><i class="${cls}" style="width:${Math.max(2, (cents / max) * 100).toFixed(1)}%"></i></div></div>`).join('');
    }
    const monthName = (ym) => { const m = /^(\d{4})-(\d{2})$/.exec(ym || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, 1)).toLocaleDateString(H.locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''; };
    // ---- «Análisis» del grupo: las gráficas de siempre y, del periodo elegido, sus estados, cuentas T y el mínimo del mes ----
    const BACK = { q: 23, m: 23, y: 4 };
    function period(range = P.range, off = P.off) {
        const now = new Date(); const y = now.getFullYear(); const m = now.getMonth();
        const iso = (d) => localDate(d);
        if (range === 'y') return { from: `${y + off}-01-01`, to: `${y + off}-12-31`, label: String(y + off) };
        if (range === 'm') { const d = new Date(y, m + off, 1); return { from: iso(d), to: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)), label: monthName(iso(d).slice(0, 7)) }; }
        const half = (now.getDate() > 15 ? 1 : 0) + (y * 12 + m) * 2 + off; const ym = Math.floor(half / 2); const second = half - ym * 2;
        const d = new Date(Math.floor(ym / 12), ym % 12, second ? 16 : 1); const end = second ? new Date(d.getFullYear(), d.getMonth() + 1, 0) : new Date(d.getFullYear(), d.getMonth(), 15);
        return { from: iso(d), to: iso(end), label: T('f_q_label', { a: d.getDate(), b: end.getDate(), month: monthName(iso(d).slice(0, 7)) }) };
    }
    async function loadSt(key, p) {
        P.stBusy = key; P.stErr = '';
        try {
            const out = await H.api('GET', `/space/${encodeURIComponent(P.sid)}/statements?from=${p.from}&to=${p.to}&today=${localDate()}`);
            if (P.stBusy !== key) return;
            P.st = out; P.stKey = key;
        } catch (e) { if (P.stBusy !== key) return; if (bad(e)) return; P.stErr = key; }
        P.stBusy = '';
        if (S.view === 'space') H.render();
    }
    function analysisTab() {
        if (!ST) return sumTab();
        const kinds = ['g', 'res', 'bal', 'flow', 't', 'min'];
        const chips = `<div class="fin-chiprow" role="group" aria-label="${esc(T('sp_st_aria'))}" data-keepx="spana">${kinds.map((k) => `<button type="button" data-act="sp-ana" data-value="${k}" aria-pressed="${P.ana === k}">${esc(T(`sp_st_${k}`))}</button>`).join('')}</div>`;
        // en «Gráficas» y «Mínimo» no se elige periodo: las tres cifras de arriba son las de este mes
        const monthOnly = P.ana === 'g' || P.ana === 'min';
        const p = monthOnly ? period('m', 0) : period(); const key = `${P.sid}|${p.from}|${p.to}`;
        const c = { T, esc, money: (v) => money(v), name: memberName, catName, dateLabel: dayLabel, bars };
        const ready = P.stKey === key && !!P.st;
        const top = ready ? ST.kpis(P.st, c, myId(), monthOnly) : '';
        if (!ready && P.stErr !== key && P.stBusy !== key) loadSt(key, p);
        if (P.ana === 'g') return top + chips + sumTab();
        const bar = P.ana === 'min' ? '' : `<div class="fin-chiprow" role="group" aria-label="${esc(T('sp_per_aria'))}">${['q', 'm', 'y'].map((r) => `<button type="button" data-act="sp-range" data-value="${r}" aria-pressed="${P.range === r}">${esc(T(`f_r_${r}`))}</button>`).join('')}</div>
            <div class="fin-month"><button type="button" class="mi-icon-btn" data-act="sp-step" data-delta="-1" aria-label="${esc(T('f_prev'))}" ${P.off <= -BACK[P.range] ? 'disabled' : ''}>‹</button><strong aria-live="polite">${esc(p.label)}</strong><button type="button" class="mi-icon-btn" data-act="sp-step" data-delta="1" aria-label="${esc(T('f_next'))}" ${P.off >= 0 ? 'disabled' : ''}>›</button></div>`;
        if (!ready) {
            if (P.stErr === key) return `${chips}${bar}<p class="mi-err" role="alert">${esc(T('sp_load_err'))}</p><button type="button" class="mi-btn block" data-act="sp-refresh">${esc(T('sp_retry'))}</button>`;
            return `${chips}${bar}${spinner()}`;
        }
        return `${top}${chips}${bar}${ST.view(P.ana, P.st, c, P.tAcc)}`;
    }
    function sumTab() {
        const s = (P.d && P.d.stats) || { byCategory: [], byMonth: [], byPerson: [], totalCents: 0 };
        if (!s.totalCents && !s.byPerson.length) return `<section class="mi-card"><p class="mi-empty">${esc(T('sp_sum_empty'))}</p></section>`;
        const block = (key, list, cls) => (list.length ? `<section class="mi-card"><h3>${esc(T(key))}</h3>${bars(list, cls)}</section>` : '');
        return `<section class="mi-card"><div class="fc-hero"><small>${esc(T('sp_sum_total'))}</small><div class="fc-big">${esc(money(s.totalCents))}</div></div></section>${block('sp_sum_cat', s.byCategory.map((x) => [catName(x.category), x.cents]), 'want')}${block('sp_sum_who', s.byPerson.map((x) => [memberName(x.personId), x.cents]), 'save')}${block('sp_sum_month', s.byMonth.map((x) => [monthName(x.month), x.cents]), 'need')}`;
    }

    function peopleTab() {
        const d = P.d;
        const rows = d.members.filter((m) => !m.gone).map((m) => {
            const nm = nameOf(m);
            let ctl = pill(roleName(m.role));
            if (isOwner() && m.personId !== myId() && !paused()) {
                ctl = `<select data-sp="role" data-id="${esc(m.personId)}" aria-label="${esc(T('sp_invite_role'))}"><option value="edit" ${m.role === 'edit' ? 'selected' : ''}>${esc(roleName('edit'))}</option><option value="view" ${m.role === 'view' ? 'selected' : ''}>${esc(roleName('view'))}</option></select>`
                    + `<span class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="sp-make-owner" data-id="${esc(m.personId)}">${esc(T('sp_make_owner'))}</button><button type="button" class="mi-btn small ghost" data-act="sp-member-remove" data-id="${esc(m.personId)}">${esc(T('sp_remove'))}</button></span>`;
            }
            return `<div class="fin-mov"><div class="fin-row"><div class="fin-row-body"><b>${esc(nm)}</b></div></div><div class="sp-ctl">${ctl}</div></div>`;
        }).join('');
        const invites = isOwner() && d.invites.length ? `<section class="mi-card"><h3>${esc(T('sp_invites_open'))}</h3>${d.invites.map((i) => `<div class="fin-row"><div class="fin-row-body"><b>${esc(T('sp_invite_line', { end: i.phoneEnd, date: stampLabel(i.expiresAt) }))}</b><span>${esc(roleName(i.role))}</span></div>${paused() ? '' : `<button type="button" class="mi-btn small ghost" data-act="sp-inv-cancel" data-id="${esc(i.id)}">${esc(T('sp_inv_cancel'))}</button>`}</div>`).join('')}</section>` : '';
        const inviteBtn = isOwner() && !paused() ? `<button type="button" class="mi-btn block" data-act="sp-invite">${esc(T('sp_invite'))}</button>` : '';
        const rename = isOwner() && !paused() ? `<button type="button" class="mi-btn ghost small" data-act="sp-rename">${esc(T('sp_rename'))}</button>` : '';
        return `${inviteBtn}<section class="mi-card"><h3>${esc(T('sp_ppl_title'))}</h3>${rows}<p class="mi-muted" style="margin:0;font-size:.85rem">${esc(T('sp_roles_hint'))}</p>${rename}</section>${invites}
            <section class="mi-card"><button type="button" class="mi-btn ghost block" data-act="sp-download" data-id="${esc(P.sid)}">${esc(T('sp_download'))}</button><button type="button" class="mi-btn danger block" data-act="sp-leave">${esc(T('sp_leave'))}</button></section>`;
    }
    function logLine(r) {
        const key = `sp_log_${r.kind}`;
        if (T(key) === key) return '';
        const actor = (r.actor || T('sp_left_person')) + (r.actorId === myId() ? T('sp_you_tag') : '');
        const subject = (r.subject || T('sp_left_person')) + (r.subjectId === myId() ? T('sp_you_tag') : '');
        return T(key, { actor, subject, amount: r.amountCents ? money(r.amountCents) : '', name: r.name || '' });
    }
    function logTab() {
        if (P.log === null) return spinner();
        const rows = P.log.map((r) => ({ r, text: logLine(r) })).filter((x) => x.text);
        return `<section class="mi-card"><h3>${esc(T('sp_log_title'))}</h3>${rows.length ? rows.map(({ r, text }) => `<div class="fin-row"><div class="fin-row-body"><b>${esc(text)}</b><span>${esc(stampLabel(r.at))}</span></div></div>`).join('') : `<p class="mi-empty">${esc(T('sp_log_empty'))}</p>`}</section>`;
    }
    function detailView() {
        const d = P.d;
        if (!d) return `<main class="mi-main sp">${head('sp-list', T('sp_title'))}${selector()}${P.error ? errBox() : spinner()}</main>`;
        const tabs = [['exp', 'sp_tab_exp'], ['buy', 'sp_tab_buy'], ['pot', 'sp_tab_pot'], ['bal', 'sp_tab_bal'], ['goals', 'sp_tab_goals'], ['sum', 'sp_tab_sum'], ['people', 'sp_tab_people'], ['log', 'sp_tab_log']].map(([id, key]) => `<button type="button" data-act="sp-sub" data-value="${id}" aria-pressed="${P.sub === id}">${esc(T(key))}</button>`).join('');
        const pendingMine = d.payments.filter((p) => p.canConfirm).length;
        const body = { exp: expensesTab, buy: buyTab, pot: potTab, bal: balanceTab, goals: goalsTab, sum: analysisTab, people: peopleTab, log: logTab }[P.sub]();
        return `<main class="mi-main sp">${head('sp-list', T('sp_title'))}<div class="mi-card-title"><h1>${esc(d.space.name)}</h1>${pill(roleName(d.me.role))}</div>${selector()}${banner()}${offlineNote()}
            ${pendingMine && P.sub !== 'bal' ? `<div class="fin-warn" role="status"><b>${esc(T('sp_n_payment_pending'))}</b> <button type="button" class="mi-btn small" data-act="sp-sub" data-value="bal">${esc(T('sp_tab_bal'))}</button></div>` : ''}
            <div class="fin-chiprow sp-tabs" role="group" aria-label="${esc(T('sp_tabs_aria'))}" data-keepx="sptabs">${tabs}</div>${P.error ? errBox() : ''}${body}<p class="mi-muted sp-legal">${esc(T('sp_legal'))}</p></main>`;
    }
    const view = () => (P.page === 'detail' ? detailView() : listView());

    // ---- una tarjeta en Finanzas y la de «Yo» ----
    const entry = () => {
        if (!visible()) return '';
        const n = Number(sm().notices) || 0;
        // Un botón chico junto al título de Finanzas (Daniel, 2026-12-16): los espacios no se agregan siempre, no piden una tarjeta entera. Si hay un aviso, trae su globito con el número.
        const label = n ? `${T('sp_title')} · ${T('sp_notice_one')}` : T('sp_title');
        return `<button type="button" class="fin-sp" data-act="sp-open" aria-label="${esc(label)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.5-3.3 2.8-5 5.5-5s5 1.7 5.5 5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M17.5 14.2c1.9.5 3.1 2.1 3.5 4.8"/></svg><span>${esc(T('sp_entry'))}</span>${n ? `<em class="fin-sp-n" aria-hidden="true">${n}</em>` : ''}</button>`;
    };
    function dataCard() {
        const s = sm();
        if (!s.hasData) return '';
        if (P.mine === null) { loadMine(); return ''; }
        const dl = (P.mine || []).map((x) => `<button type="button" class="mi-btn ghost block" data-act="sp-download" data-id="${esc(x.id)}">${esc(T('sp_mydata_dl', { name: x.name }))}</button>`).join('');
        const er = P.erasure;
        return `<section class="mi-card" id="mi-sp-mydata"><h2>${esc(T('sp_mydata_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('sp_mydata_body'))}</p>${dl}${er
            ? `<p class="fin-warn" role="status" style="margin:0">${esc(T('sp_mydata_pending', { date: dateOnly(er.purgeAt) }))}</p><button type="button" class="mi-btn ghost block" data-act="sp-erase-cancel">${esc(T('sp_mydata_cancel'))}</button>`
            : `<button type="button" class="mi-btn danger block" data-act="sp-erase-ask">${esc(T('sp_mydata_erase'))}</button>`}</section>`;
    }

    // ---- ventanas ----
    const shell = (html, formId) => `<div class="mi-modal-bg" role="presentation">${formId ? `<form class="mi-modal" id="${formId}" role="dialog" aria-modal="true" novalidate>` : '<div class="mi-modal" role="dialog" aria-modal="true">'}${html}${formId ? '</form>' : '</div>'}</div>`;
    const err = () => `<p class="mi-err" role="alert" ${P.f && P.f.error ? '' : 'hidden'}>${esc((P.f && P.f.error) || '')}</p>`;
    const rowBtns = (cancelLabel, okLabel, cls = '') => `<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(cancelLabel)}</button><button type="submit" class="mi-btn ${cls}" ${P.f && P.f.busy ? 'disabled' : ''}>${esc(P.f && P.f.busy ? T('sp_saving') : okLabel)}</button></div>`;
    const field = (id, label, value, extra = '', hint = '') => `<div class="mi-field"><label for="mi-sp-${id}">${esc(label)}</label><input id="mi-sp-${id}" data-spf="${id}" type="text" value="${esc(value)}" ${extra}>${hint ? `<small class="mi-muted">${esc(hint)}</small>` : ''}</div>`;
    const catOptions = (sel) => CATS.map((c) => `<option value="${c}" ${c === sel ? 'selected' : ''}>${esc(catName(c))}</option>`).join('');
    const modeRadios = (sel) => `<fieldset class="mi-field"><label class="sp-check"><input type="radio" name="mi-sp-mode" data-spf-radio="mode" value="keep" ${sel === 'keep' ? 'checked' : ''}> ${esc(T('sp_leave_keep'))}</label><label class="sp-check"><input type="radio" name="mi-sp-mode" data-spf-radio="mode" value="anonymous" ${sel === 'anonymous' ? 'checked' : ''}> ${esc(T('sp_leave_anon'))}</label></fieldset>`;

    function expenseModal() {
        const f = P.f; const d = P.d;
        const members = activeMembers();
        const nm = nameOf;
        const payer = members.map((m) => `<option value="${esc(m.personId)}" ${m.personId === f.paidBy ? 'selected' : ''}>${esc(nm(m))}</option>`).join('');
        const split = isOwner()
            ? `<fieldset class="mi-field"><legend class="mi-label">${esc(T('sp_f_split'))}</legend>${members.map((m) => `<label class="sp-check"><input type="checkbox" data-spf-part="${esc(m.personId)}" ${f.parts[m.personId] ? 'checked' : ''}> ${esc(nm(m))}</label>`).join('')}<small class="mi-muted">${esc(T('sp_f_split_hint'))}</small></fieldset>`
            : `<p class="mi-muted" style="margin:0;font-size:.85rem">${esc(T('sp_f_split_member'))}</p>`;
        const dup = f.dup ? `<div class="fin-warn" role="alert"><b>${esc(T('sp_dup_title'))}</b> ${esc(T('sp_dup_text', { name: memberName(f.dup.createdBy), date: dayLabel(f.dup.date), note: f.dup.note ? ` («${f.dup.note}»)` : '' }))}<div class="fin-mov-actions"><button type="button" class="mi-btn small ghost" data-act="sp-dup-same">${esc(T('sp_dup_same'))}</button><button type="button" class="mi-btn small" data-act="sp-dup-other">${esc(T('sp_dup_other'))}</button></div></div>` : '';
        return shell(`<h2>${esc(T(f.id ? 'sp_edit_title' : 'sp_add_title'))}</h2><p class="sp-in"><b>${esc(T('sp_in_space', { name: d.space.name }))}</b></p>
            ${field('amount', T('sp_f_amount'), f.amount, 'inputmode="decimal" autocomplete="off" required')}
            <div class="mi-field"><label for="mi-sp-category">${esc(T('sp_f_category'))}</label><select id="mi-sp-category" data-spf="category">${catOptions(f.category)}</select></div>
            <div class="mi-field"><label for="mi-sp-date">${esc(T('sp_f_date'))}</label><input id="mi-sp-date" data-spf="date" type="date" value="${esc(f.date)}" required></div>
            ${field('note', T('sp_f_note'), f.note, 'maxlength="80" autocomplete="off"')}
            <div class="mi-field"><label for="mi-sp-paidBy">${esc(T('sp_f_paid_by'))}</label><select id="mi-sp-paidBy" data-spf="paidBy">${payer}</select></div>${split}${dup}${err()}${rowBtns(T('sp_cancel'), T('sp_save'))}`, 'mi-sp-expense-form');
    }
    function inviteModal() {
        const f = P.f;
        if (f.code) {
            const url = `${location.origin}/mi#espacio=${f.code}`;
            const text = T('sp_share_text', { name: spaceName(), url, code: f.code, date: stampLabel(f.expiresAt) });
            return shell(`<h2>${esc(T('sp_invite_title'))}</h2><p style="margin:0">${esc(T('sp_invite_done'))}</p><p class="sp-code" aria-label="${esc(T('sp_invite_code'))}">${esc(f.code)}</p>
                <p class="mi-muted" style="margin:0;font-size:.85rem">${esc(T('sp_invite_note', { end: f.phoneEnd, date: stampLabel(f.expiresAt) }))}</p>
                <a class="mi-btn block" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener noreferrer">${esc(T('sp_wa'))}</a>
                <button type="button" class="mi-btn ghost block" data-act="sp-copy" data-code="${esc(f.code)}">${esc(T('sp_copy'))}</button>
                <div class="row"><button type="button" class="mi-btn" data-act="modal-close">${esc(T('sp_close'))}</button></div>`);
        }
        return shell(`<h2>${esc(T('sp_invite_title'))}</h2>${field('phone', T('sp_invite_phone'), f.phone, 'inputmode="tel" autocomplete="off" required', T('sp_invite_phone_hint'))}
            <fieldset class="mi-field"><legend class="mi-label">${esc(T('sp_invite_role'))}</legend><label class="sp-check"><input type="radio" name="mi-sp-role" data-spf-radio="role" value="edit" ${f.role === 'edit' ? 'checked' : ''}> ${esc(roleName('edit'))}</label><label class="sp-check"><input type="radio" name="mi-sp-role" data-spf-radio="role" value="view" ${f.role === 'view' ? 'checked' : ''}> ${esc(roleName('view'))}</label></fieldset>${err()}${rowBtns(T('sp_cancel'), T('sp_invite_make'))}`, 'mi-sp-invite-form');
    }
    function leaveModal() {
        const f = P.f; const others = activeMembers().filter((m) => m.personId !== myId());
        const owner = isOwner() && others.length;
        return shell(`<h2>${esc(T('sp_leave_title', { name: spaceName() }))}</h2><p class="mi-muted" style="margin:0">${esc(T('sp_leave_body'))}</p>${modeRadios(f.mode)}
            ${owner ? `<div class="mi-field"><label for="mi-sp-newOwner">${esc(T('sp_leave_owner'))}</label><select id="mi-sp-newOwner" data-spf="newOwner">${others.map((m) => `<option value="${esc(m.personId)}" ${Number(f.newOwner) === m.personId ? 'selected' : ''}>${esc(m.name || T('sp_left_person'))}</option>`).join('')}</select></div>` : ''}
            ${!others.length ? `<p class="fin-warn" style="margin:0">${esc(T('sp_leave_last', { days: 30 }))}</p>` : ''}<p class="mi-muted" style="margin:0;font-size:.85rem">${esc(T('sp_leave_debt'))}</p>${err()}${rowBtns(T('sp_cancel'), T('sp_leave_do'), 'danger')}`, 'mi-sp-leave-form');
    }
    const confirmModal = (title, body, doAct, doLabel, id, danger, extraAttr) => shell(`<h2>${esc(title)}</h2>${body ? `<p class="mi-muted" style="margin:0">${esc(body)}</p>` : ''}${err()}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('sp_cancel'))}</button><button type="button" class="mi-btn ${danger ? 'danger' : ''}" data-act="${doAct}" data-id="${esc(id)}" ${extraAttr || ''} ${P.f && P.f.busy ? 'disabled' : ''}>${esc(doLabel)}</button></div>`);
    function wantModal() {
        const f = P.f; const opts = `<option value="0">${esc(T('sp_want_all'))}</option>${activeMembers().map((m) => `<option value="${esc(m.personId)}" ${m.personId === f.buyer ? 'selected' : ''}>${esc(nameOf(m))}</option>`).join('')}`;
        return shell(`<h2>${esc(T(f.id ? 'sp_want_edit_t' : 'sp_want_new_t'))}</h2>${field('name', T('sp_want_name'), f.name, 'maxlength="40" autocomplete="off" required')}${field('amount', T('sp_want_amount'), f.amount, 'inputmode="decimal" autocomplete="off"')}
            <div class="mi-field"><label for="mi-sp-category">${esc(T('sp_f_category'))}</label><select id="mi-sp-category" data-spf="category">${catOptions(f.category)}</select></div>
            <div class="mi-field"><label for="mi-sp-buyer">${esc(T('sp_want_buyer'))}</label><select id="mi-sp-buyer" data-spf="buyer">${opts}</select></div>${err()}${rowBtns(T('sp_cancel'), T('sp_save'))}`, 'mi-sp-want-form');
    }
    function wantBuyModal() {
        const f = P.f; const pot = potOf();
        const radio = (value, label) => `<label class="sp-check"><input type="radio" name="mi-sp-from" data-spf-radio="from" value="${value}" ${f.from === value ? 'checked' : ''}> ${esc(label)}</label>`;
        return shell(`<h2>${esc(T('sp_wantbuy_t', { name: f.name }))}</h2>${field('amount', T('sp_f_amount'), f.amount, 'inputmode="decimal" autocomplete="off" required')}
            <div class="mi-field"><label for="mi-sp-date">${esc(T('sp_f_date'))}</label><input id="mi-sp-date" data-spf="date" type="date" value="${esc(f.date)}" required></div>
            <fieldset class="mi-field"><legend class="mi-label">${esc(T('sp_wantbuy_from'))}</legend>${radio('me', T('sp_wantbuy_me'))}${pot.balanceCents > 0 ? radio('pot', T('sp_wantbuy_pot', { v: money(pot.balanceCents) })) : ''}</fieldset>${err()}${rowBtns(T('sp_cancel'), T('sp_wantbuy_do'))}`, 'mi-sp-wantbuy-form');
    }
    function potModal() {
        const f = P.f; const out = f.kind === 'out';
        return shell(`<h2>${esc(T(out ? 'sp_pot_out_t' : 'sp_pot_in_t'))}</h2>${field('amount', T('sp_f_amount'), f.amount, 'inputmode="decimal" autocomplete="off" required')}
            ${out ? `<div class="mi-field"><label for="mi-sp-category">${esc(T('sp_f_category'))}</label><select id="mi-sp-category" data-spf="category">${catOptions(f.category)}</select></div>` : ''}
            <div class="mi-field"><label for="mi-sp-date">${esc(T('sp_f_date'))}</label><input id="mi-sp-date" data-spf="date" type="date" value="${esc(f.date)}" required></div>
            ${field('note', T('sp_f_note'), f.note, 'maxlength="80" autocomplete="off"')}${err()}${rowBtns(T('sp_cancel'), T('sp_pot_save'))}`, 'mi-sp-pot-form');
    }
    function modal(m) {
        const f = P.f || {};
        switch (m.type) {
            case 'sp-create': return shell(`<h2>${esc(T('sp_create_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('sp_create_hint'))}</p>${field('name', T('sp_create_name'), f.name || '', 'maxlength="40" autocomplete="off" required')}${err()}${rowBtns(T('sp_cancel'), T('sp_create_do'))}`, 'mi-sp-create-form');
            case 'sp-rename': return shell(`<h2>${esc(T('sp_rename_title'))}</h2>${field('name', T('sp_create_name'), f.name || '', 'maxlength="40" autocomplete="off" required')}${err()}${rowBtns(T('sp_cancel'), T('sp_save'))}`, 'mi-sp-rename-form');
            case 'sp-join': return shell(`<h2>${esc(T('sp_join_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('sp_join_hint'))}</p>${field('code', T('sp_join_code'), f.code || '', 'maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" required')}${err()}${rowBtns(T('sp_cancel'), T('sp_join_do'))}`, 'mi-sp-join-form');
            case 'sp-invite': return inviteModal();
            case 'sp-expense': return expenseModal();
            case 'sp-want': return wantModal();
            case 'sp-wantbuy': return wantBuyModal();
            case 'sp-pot': return potModal();
            case 'sp-wantdel': return confirmModal(T('sp_want_del_ask'), '', 'sp-wantdel-do', T('sp_del_yes'), m.id, true);
            case 'sp-potdel': return confirmModal(T('sp_pot_del_ask'), '', 'sp-potdel-do', T('sp_del_yes'), m.id, true);
            case 'sp-leave': return leaveModal();
            case 'sp-del': return confirmModal(T(m.goal ? 'sp_goal_del_ask' : 'sp_del_ask'), '', 'sp-del-do', T('sp_del_yes'), m.id, true, m.goal ? 'data-goal="1"' : '');
            case 'sp-remove': return confirmModal(T('sp_remove_ask', { name: m.name }), T('sp_remove_body'), 'sp-remove-do', T('sp_remove_do'), m.id, true);
            case 'sp-transfer': return confirmModal(T('sp_transfer_ask', { name: m.name }), T('sp_transfer_body'), 'sp-transfer-do', T('sp_transfer_do'), m.id, false);
            case 'sp-goal': return shell(`<h2>${esc(T(f.id ? 'sp_goal_title_edit' : 'sp_goal_title_new'))}</h2>${field('name', T('sp_goal_name'), f.name || '', 'maxlength="40" autocomplete="off" required')}${field('target', T('sp_goal_target'), f.target || '', 'inputmode="decimal" autocomplete="off" required')}${err()}${rowBtns(T('sp_cancel'), T('sp_save'))}`, 'mi-sp-goal-form');
            case 'sp-contrib': return shell(`<h2>${esc(T('sp_contrib_title', { name: m.name }))}</h2><p class="mi-muted" style="margin:0">${esc(T('sp_contrib_hint'))}</p>${field('amount', T('sp_f_amount'), f.amount || '', 'inputmode="decimal" autocomplete="off" required')}${err()}${rowBtns(T('sp_cancel'), T('sp_contrib_do'))}`, 'mi-sp-contrib-form');
            case 'sp-pay': return shell(`<h2>${esc(T('sp_pay_title'))}</h2><p style="margin:0"><b>${esc(T('sp_pay_who', { from: memberName(f.from), to: memberName(f.to) }))}</b></p><p class="mi-muted" style="margin:0">${esc(T(f.from === myId() ? 'sp_pay_body_from' : 'sp_pay_body_to', { name: memberName(f.from === myId() ? f.to : f.from) }))}</p>${field('amount', T('sp_f_amount'), f.amount || '', 'inputmode="decimal" autocomplete="off" required')}${err()}${rowBtns(T('sp_cancel'), T('sp_pay_save'))}`, 'mi-sp-pay-form');
            case 'sp-out': return shell(`<h2>${esc(T('sp_out_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('sp_out_body', { amount: money(f.share || 0) }))}</p><div class="mi-field"><label for="mi-sp-account">${esc(T('sp_out_account'))}</label><select id="mi-sp-account" data-spf="account">${ACCOUNTS.map((a) => `<option value="${a}" ${f.account === a ? 'selected' : ''}>${esc(T(`sp_acc_${a}`))}</option>`).join('')}</select></div>${err()}${rowBtns(T('sp_cancel'), T('sp_out_do'))}`, 'mi-sp-out-form');
            case 'sp-movein': {
                const rows = (f.items || []).map((x) => `<button type="button" class="mi-card sp-pick" data-act="sp-movein-pick" data-id="${esc(x.id)}"><span class="fin-row"><span class="fin-row-body"><b>${esc(x.note || catName(x.category))}</b><span>${esc(dayLabel(x.date))} · ${esc(catName(x.category))}</span></span><span class="fin-amt">${esc(money(x.amountCents))}</span></span></button>`).join('');
                return shell(`<h2>${esc(T('sp_bring_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('sp_bring_hint', { name: spaceName() }))}</p>${f.items === null || f.items === undefined ? spinner() : rows || `<p class="mi-empty">${esc(T('sp_bring_none'))}</p>`}${err()}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('sp_close'))}</button></div>`);
            }
            case 'sp-erase': return shell(`<h2>${esc(T('sp_erase_title'))}</h2><p class="mi-muted" style="margin:0">${esc(T('sp_erase_body', { days: 30 }))}</p>${modeRadios(f.mode)}
                <div class="mi-field"><label for="mi-sp-pin">${esc(T('sp_erase_pin'))}</label><input id="mi-sp-pin" data-spf="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" value="${esc(f.pin || '')}" required></div>${err()}${rowBtns(T('sp_cancel'), T('sp_erase_do'), 'danger')}`, 'mi-sp-erase-form');
            default: return '';
        }
    }

    // ---- acciones ----
    function openModal(type, f, extra) { S.modal = { type, ...(extra || {}) }; P.f = { error: '', busy: false, ...(f || {}) }; H.render(); }
    const blankExpense = () => { const parts = {}; activeMembers().forEach((m) => { parts[m.personId] = true; }); return { id: 0, uid: newUid(), amount: '', category: 'food', date: localDate(), note: '', paidBy: myId(), parts, dup: null }; };
    const expenseBody = (f, force) => {
        const body = { uid: f.uid, amount: normAmount(f.amount), category: f.category, date: f.date, note: f.note, paidBy: Number(f.paidBy) };
        if (isOwner()) body.participants = Object.keys(f.parts).filter((k) => f.parts[k]).map(Number);
        if (force) body.force = true;
        return body;
    };
    async function saveExpense(force) {
        const f = P.f; if (!f || f.busy) return;
        if (parseAmount(f.amount) === null) { f.error = errMsg({ code: 'AMOUNT' }); H.render(); return; }
        if (isOwner() && !Object.values(f.parts).some(Boolean)) { f.error = errMsg({ code: 'PARTICIPANTS' }); H.render(); return; }
        f.busy = true; f.error = ''; H.render();
        try {
            if (f.id) { const b = expenseBody(f, false); delete b.uid; await H.api('PUT', `/space/${P.sid}/expenses/${f.id}`, b); }
            else await H.api('POST', `/space/${P.sid}/expenses`, expenseBody(f, force));
            await afterAction(T('sp_toast_saved'));
        } catch (e) {
            f.busy = false;
            if (e && e.code === 'DUPLICATE_SUSPECT') { f.dup = e.existing || { createdBy: 0, date: f.date, note: '' }; f.error = ''; H.render(); return; }
            fail(e);
        }
    }
    // Una acción que escribe: marca «guardando» si hay ventana abierta, llama a la API y vuelve a leer lo que se ve
    async function call(method, path, body, okMsg) {
        if (P.f) { P.f.busy = true; P.f.error = ''; H.render(); }
        try { const out = await H.api(method, path, body); await afterAction(okMsg); return out; } catch (e) { if (P.f) P.f.busy = false; fail(e); return null; }
    }
    async function loadMovable() {
        try {
            const all = [];
            for (const mo of [monthOf(0), monthOf(-1)]) { const out = await H.api('GET', `/fin/movements?month=${mo}&limit=100`); (out.movements || []).forEach((x) => { if (x.kind === 'expense' && !x.hasReceipt && !x.pair && !x.book) all.push(x); }); }
            if (P.f && S.modal && S.modal.type === 'sp-movein') { P.f.items = all.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 40); H.render(); }
        } catch (e) { if (!bad(e) && P.f) { P.f.items = []; P.f.error = errMsg(e); H.render(); } }
    }
    async function download(id) {
        try {
            const res = await H.rawGet(`/space/${encodeURIComponent(id)}/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-shared-expenses.csv' : 'mis-gastos-compartidos.csv';
            document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('sp_downloaded'));
        } catch (e) { if (!bad(e)) H.toast(errMsg(e)); }
    }
    const memberById = (id) => (P.d ? P.d.members.find((m) => String(m.personId) === String(id)) : null);
    const expenseById = (id) => (P.d ? P.d.expenses.items.find((x) => String(x.id) === String(id)) : null);
    const goalById = (id) => (P.d ? P.d.goals.find((x) => String(x.id) === String(id)) : null);
    async function click(act, el) {
        const id = el.dataset.id;
        switch (act) {
            case 'sp-open': open(); break;
            case 'sp-fin': S.view = ''; H.openFin(); break;
            case 'sp-list': P.page = 'list'; P.d = null; H.render(); loadList(); break;
            case 'sp-refresh': if (P.page === 'detail') { P.d = null; H.render(); loadDetail(); } else { P.list = null; H.render(); loadList(); } break;
            case 'sp-open-space': openSpace(id); break;
            case 'sp-sub': P.sub = el.dataset.value; if (P.sub === 'log') { P.log = null; H.render(); await loadLog(); } H.render(); break;
            case 'sp-more': P.expLimit += 100; await loadDetail(true); break;
            case 'sp-ana': P.ana = el.dataset.value; H.render(); break;
            case 'sp-range': P.range = el.dataset.value; P.off = 0; H.render(); break;
            case 'sp-step': P.off = Math.max(-BACK[P.range], Math.min(0, P.off + Number(el.dataset.delta))); H.render(); break;
            case 'sp-t': P.tAcc = el.dataset.value; H.render(); break;
            case 'sp-new': openModal('sp-create', { name: '' }); break;
            case 'sp-join': openModal('sp-join', { code: '' }); break;
            case 'sp-restore': try { await H.api('POST', `/space/${encodeURIComponent(id)}/restore`, {}); H.toast(T('sp_toast_restored')); await loadList(); } catch (e) { if (!bad(e)) H.toast(errMsg(e)); } break;
            case 'sp-rename': openModal('sp-rename', { name: spaceName() }); break;
            case 'sp-notices-seen': try { await H.api('POST', '/space/notices/seen', {}); if (S.me && S.me.spaces) S.me.spaces.notices = 0; P.notices = []; H.render(); } catch (e) { if (!bad(e)) H.toast(errMsg(e)); } break;
            case 'sp-exp-new': openModal('sp-expense', blankExpense()); break;
            case 'sp-want-new': openModal('sp-want', { id: 0, uid: newUid(), name: '', amount: '', category: 'food', buyer: 0 }); break;
            case 'sp-want-edit': { const w = wantsOf().find((x) => String(x.id) === id); if (w) openModal('sp-want', { id: w.id, name: w.name, amount: w.amountCents === null ? '' : centsText(w.amountCents), category: w.category, buyer: w.buyer }); break; }
            case 'sp-want-me': await call('PUT', `/space/${P.sid}/wants/${encodeURIComponent(id)}`, { buyer: myId() }, T('sp_toast_saved')); break;
            case 'sp-want-buy': { const w = wantsOf().find((x) => String(x.id) === id); if (w) openModal('sp-wantbuy', { id: w.id, uid: newUid(), name: w.name, amount: w.amountCents === null ? '' : centsText(w.amountCents), date: localDate(), from: 'me' }); break; }
            case 'sp-want-del': openModal('sp-wantdel', {}, { id }); break;
            case 'sp-wantdel-do': await call('DELETE', `/space/${P.sid}/wants/${encodeURIComponent(id)}`, undefined, T('sp_toast_deleted')); break;
            case 'sp-pot-in': openModal('sp-pot', { kind: 'in', uid: newUid(), amount: '', category: 'food', date: localDate(), note: '' }); break;
            case 'sp-pot-out': openModal('sp-pot', { kind: 'out', uid: newUid(), amount: '', category: 'food', date: localDate(), note: '' }); break;
            case 'sp-pot-del': openModal('sp-potdel', {}, { id }); break;
            case 'sp-potdel-do': await call('DELETE', `/space/${P.sid}/pot/${encodeURIComponent(id)}`, undefined, T('sp_toast_deleted')); break;
            case 'sp-exp-edit': { const e = expenseById(id); if (!e) break; const parts = {}; activeMembers().forEach((m) => { parts[m.personId] = e.parts.some((p) => p.personId === m.personId); }); openModal('sp-expense', { id: e.id, uid: e.uid, amount: centsText(e.amountCents), category: e.category, date: e.date, note: e.note, paidBy: e.paidBy, parts, dup: null }); break; }
            case 'sp-exp-del': openModal('sp-del', {}, { id }); break;
            case 'sp-exp-out': { const e = expenseById(id); const mine = e && e.parts.find((p) => p.personId === myId()); openModal('sp-out', { id, share: mine ? mine.shareCents : 0, account: 'cash' }); break; }
            case 'sp-movein': openModal('sp-movein', { items: null }); await loadMovable(); break;
            case 'sp-movein-pick': await call('POST', `/space/${P.sid}/move-in`, { movementId: Number(id) }, T('sp_toast_moved')); break;
            case 'sp-dup-same': S.modal = null; P.f = null; H.render(); break;
            case 'sp-dup-other': await saveExpense(true); break;
            case 'sp-del-do': await call('DELETE', el.dataset.goal ? `/space/${P.sid}/goals/${encodeURIComponent(id)}` : `/space/${P.sid}/expenses/${encodeURIComponent(id)}`, undefined, T('sp_toast_deleted')); break;
            case 'sp-pay-open': openModal('sp-pay', { from: Number(el.dataset.from), to: Number(el.dataset.to), amount: centsText(Number(el.dataset.cents)), uid: newUid() }); break;
            case 'sp-pay-confirm': case 'sp-pay-reject': case 'sp-pay-cancel': await call('POST', `/space/${P.sid}/payments/${encodeURIComponent(id)}/${act.slice(7)}`, {}, T('sp_toast_paid_ok')); break;
            case 'sp-goal-new': openModal('sp-goal', { id: 0, name: '', target: '' }); break;
            case 'sp-goal-edit': { const g = goalById(id); if (g) openModal('sp-goal', { id: g.id, name: g.name, target: centsText(g.targetCents) }); break; }
            case 'sp-goal-del': openModal('sp-del', {}, { id, goal: true }); break;
            case 'sp-contrib': { const g = goalById(id); openModal('sp-contrib', { goalId: id, amount: '', uid: newUid() }, { name: g ? g.name : '' }); break; }
            case 'sp-contrib-del': await call('DELETE', `/space/${P.sid}/goals/${encodeURIComponent(el.dataset.gid)}/contribs/${encodeURIComponent(id)}`, undefined, T('sp_toast_deleted')); break;
            case 'sp-invite': openModal('sp-invite', { phone: '', role: 'edit', code: '' }); break;
            case 'sp-inv-cancel': await call('DELETE', `/space/${P.sid}/invites/${encodeURIComponent(id)}`, undefined, T('sp_toast_invite_cancelled')); break;
            case 'sp-copy': try { await navigator.clipboard.writeText(el.dataset.code); H.toast(T('sp_copied')); } catch { /* sin portapapeles: la persona ve el código grande y lo copia a mano */ } break;
            case 'sp-make-owner': { const m = memberById(id); openModal('sp-transfer', {}, { id, name: m ? (m.name || T('sp_left_person')) : '' }); break; }
            case 'sp-transfer-do': await call('POST', `/space/${P.sid}/transfer`, { personId: Number(id) }, T('sp_toast_saved')); break;
            case 'sp-member-remove': { const m = memberById(id); openModal('sp-remove', {}, { id, name: m ? (m.name || T('sp_left_person')) : '' }); break; }
            case 'sp-remove-do': await call('DELETE', `/space/${P.sid}/members/${encodeURIComponent(id)}`, undefined, T('sp_toast_saved')); break;
            case 'sp-leave': { const others = activeMembers().filter((m) => m.personId !== myId()); openModal('sp-leave', { mode: 'keep', newOwner: others[0] ? others[0].personId : 0 }); break; }
            case 'sp-download': await download(id); break;
            case 'sp-erase-ask': openModal('sp-erase', { mode: 'keep', pin: '' }); break;
            case 'sp-erase-cancel': try { await H.api('DELETE', '/space/erase'); P.erasure = null; H.toast(T('sp_mydata_cancelled')); H.render(); } catch (e) { if (!bad(e)) H.toast(errMsg(e)); } break;
            default: if (CH && act.indexOf('sp-ch-') === 0) await CH.click(act, el); break;
        }
    }
    async function leaveSpace(f) {
        f.busy = true; f.error = ''; H.render();
        try {
            await H.api('POST', `/space/${P.sid}/leave`, { mode: f.mode, newOwnerId: Number(f.newOwner) || 0 });
            S.modal = null; P.f = null; P.page = 'list'; P.d = null; P.sid = 0; P.list = null; P.mine = null; H.toast(T('sp_toast_left')); H.reloadMe(); H.render(); await loadList();
        } catch (e) { f.busy = false; fail(e); }
    }
    async function eraseMine(f) {
        f.busy = true; f.error = ''; H.render();
        try {
            const out = await H.api('POST', '/space/erase', { mode: f.mode, pin: f.pin });
            S.modal = null; P.f = null; P.erasure = out.erasure; P.list = null; P.mine = null; P.d = null; H.toast(T('sp_erase_done', { date: dateOnly(out.erasure.purgeAt) })); H.reloadMe(); H.render();
        } catch (e) { f.busy = false; if (e && e.code === 'OWNER_MUST_TRANSFER') { f.error = T('sp_erase_owner'); H.render(); } else fail(e); }
    }
    async function submit(form) {
        const f = P.f; if (!f || f.busy) return;
        switch (form.id) {
            case 'mi-sp-expense-form': await saveExpense(false); break;
            case 'mi-sp-want-form': {
                const amount = f.amount.trim();
                if (amount && parseAmount(amount) === null) { f.error = errMsg({ code: 'AMOUNT' }); H.render(); break; }
                const body = { name: f.name, amount: amount ? normAmount(amount) : '', category: f.category, buyer: Number(f.buyer) || 0 };
                if (!f.id) body.uid = f.uid;
                await call(f.id ? 'PUT' : 'POST', f.id ? `/space/${P.sid}/wants/${f.id}` : `/space/${P.sid}/wants`, body, T('sp_toast_saved'));
                break;
            }
            case 'mi-sp-wantbuy-form':
                if (parseAmount(f.amount) === null) { f.error = errMsg({ code: 'AMOUNT' }); H.render(); break; }
                await call('POST', `/space/${P.sid}/wants/${f.id}/buy`, { uid: f.uid, amount: normAmount(f.amount), date: f.date, from: f.from }, T('sp_toast_saved'));
                break;
            case 'mi-sp-pot-form':
                if (parseAmount(f.amount) === null) { f.error = errMsg({ code: 'AMOUNT' }); H.render(); break; }
                await call('POST', `/space/${P.sid}/pot`, { uid: f.uid, kind: f.kind, amount: normAmount(f.amount), category: f.category, date: f.date, note: f.note }, T('sp_toast_saved'));
                break;
            case 'mi-sp-create-form': { const out = await call('POST', '/space', { name: f.name }, T('sp_toast_created')); if (out && out.space) openSpace(out.space.id); break; }
            case 'mi-sp-rename-form': await call('PUT', `/space/${P.sid}`, { name: f.name }, T('sp_toast_saved')); break;
            case 'mi-sp-join-form': { const out = await call('POST', '/space/join', { code: f.code }, T('sp_joined')); if (out && out.spaceId) { H.reloadMe(); openSpace(out.spaceId); } break; }
            case 'mi-sp-invite-form':
                f.busy = true; f.error = ''; H.render();
                try { const out = await H.api('POST', `/space/${P.sid}/invites`, { phone: f.phone, role: f.role }); P.f = { error: '', busy: false, code: out.code, phoneEnd: out.invite.phoneEnd, expiresAt: out.invite.expiresAt }; H.render(); loadDetail(true); } catch (e) { f.busy = false; fail(e); }
                break;
            case 'mi-sp-leave-form': await leaveSpace(f); break;
            case 'mi-sp-goal-form':
                if (parseAmount(f.target) === null) { f.error = errMsg({ code: 'AMOUNT' }); H.render(); break; }
                await call(f.id ? 'PUT' : 'POST', f.id ? `/space/${P.sid}/goals/${f.id}` : `/space/${P.sid}/goals`, { name: f.name, target: normAmount(f.target) }, T('sp_toast_saved'));
                break;
            case 'mi-sp-contrib-form':
                if (parseAmount(f.amount) === null) { f.error = errMsg({ code: 'AMOUNT' }); H.render(); break; }
                await call('POST', `/space/${P.sid}/goals/${encodeURIComponent(f.goalId)}/contribute`, { uid: f.uid, amount: normAmount(f.amount) }, T('sp_toast_saved'));
                break;
            case 'mi-sp-pay-form':
                if (parseAmount(f.amount) === null) { f.error = errMsg({ code: 'AMOUNT' }); H.render(); break; }
                await call('POST', `/space/${P.sid}/payments`, { uid: f.uid, from: f.from, to: f.to, amount: normAmount(f.amount) }, T('sp_toast_pay'));
                break;
            case 'mi-sp-out-form': await call('POST', `/space/${P.sid}/expenses/${encodeURIComponent(f.id)}/move-out`, { account: f.account }, T('sp_toast_moved')); break;
            case 'mi-sp-erase-form': await eraseMine(f); break;
            default: break;
        }
    }
    // Al escribir se guarda en el estado de la ventana (sin repintar, para no perder el cursor)
    function input(event) {
        const t = event.target;
        if (!t || !t.dataset || t.dataset.spf === undefined || !P.f) return false;
        if (t.dataset.spf === 'pin') t.value = t.value.replace(/\D+/g, '').slice(0, 6);
        if (t.dataset.spf === 'code') t.value = t.value.toUpperCase();
        P.f[t.dataset.spf] = t.value;
        return true;
    }
    function change(event) {
        const t = event.target;
        if (!t || !t.dataset) return false;
        if (t.dataset.sp === 'where') {
            const v = t.value;
            if (v === '_fin') { S.view = ''; H.openFin(); }
            else if (v === '_list') { P.page = 'list'; P.d = null; H.render(); loadList(); }
            else if (v === '_new') { t.value = P.page === 'detail' ? String(P.sid) : '_list'; openModal('sp-create', { name: '' }); }
            else if (v === '_join') { t.value = P.page === 'detail' ? String(P.sid) : '_list'; openModal('sp-join', { code: '' }); }
            else openSpace(v);
            return true;
        }
        if (t.dataset.sp === 'role') {
            H.api('PUT', `/space/${P.sid}/members/${encodeURIComponent(t.dataset.id)}`, { role: t.value }).then(() => { H.toast(T('sp_toast_saved')); return loadDetail(true); }).catch((e) => { if (!bad(e)) H.toast(errMsg(e)); loadDetail(true); });
            return true;
        }
        if (t.dataset.spfPart !== undefined && P.f && P.f.parts) { P.f.parts[t.dataset.spfPart] = t.checked; return true; }
        if (t.dataset.spfRadio !== undefined && P.f) { P.f[t.dataset.spfRadio] = t.value; return true; }
        if (t.dataset.spf !== undefined && P.f) { P.f[t.dataset.spf] = ['paidBy', 'newOwner', 'buyer'].includes(t.dataset.spf) ? Number(t.value) : t.value; return true; }
        return false;
    }
    return { visible, paused, reset, view, modal, entry, dataCard, click, submit, input, change, afterMe, open, icon: COIN, navState: () => ({ page: P.page, sub: P.sub }) }; // navState: para la barra de abajo del servicio (mi-svcnav.js)
};
})();
