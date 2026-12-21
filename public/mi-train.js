// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN (Daniel, 2026-12-21), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiTrain, y mi-app.js lo arma con lo que necesita
// (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endTrainRoutes.js (/api/public/mi/training/*).
//   · Un mosaico «Capacitación» en Servicios, SOLO si el servidor dice training.visible en /me (su prueba, su contrato, abierto para todas, o ya tiene planes que le asignaron). Apagado: ni se pinta (sin parpadeo).
//   · Dentro del servicio la barra de abajo es la del servicio: Umbral · Para mí · Que asigné (esta última solo si el servicio está abierto para ella).
//   · «Para mí»: las invitaciones que esperan su respuesta (Aceptar / Ahora no / Ahora no y no recibir más de esa persona) y sus planes: cada capacitación con «Abrir el material», «Empezar» y «Ya la terminé» (la marca ELLA, con fecha; sin calificación).
//   · «Que asigné»: los planes que armó, a quién se los dio y cómo van SOLO las personas que aceptaron. «Armar un plan»: nombre, capacitaciones (título, liga, fecha límite) y para quién (ella misma y/o personas con cuenta de Umbral, por su celular).
//     Si el celular no tiene cuenta se dice «esa persona aún no tiene Umbral» y no se guarda nada de ella. Nadie recibe SMS ni correo: el aviso le llega a su campana.
//   · «Mis datos de Capacitación»: descargar y borrar (con el PIN). Todo texto que viene del servidor se escapa con esc() antes de pintarse.
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        tr_title: 'Capacitación', tr_tile_sub: 'Planes para ti y para quien quieras', tr_navUmbral: 'Umbral', tr_navUmbralAria: 'Volver a Umbral, el menú inicial', tr_navMine: 'Para mí', tr_navAssigned: 'Que asigné',
        tr_recv_inv: 'Te dieron un plan de capacitación. Ábrelo para aceptarlo o no.', tr_recv_inv_n: 'Tienes {n} invitaciones a planes de capacitación. Ábrelas para aceptarlas o no.', tr_recv_plans: 'Tienes capacitaciones por hacer.', tr_recv_open: 'Abrir',
        tr_loading: 'Cargando…', tr_offline: 'Sin internet: se ve lo último que cargó. Armar planes y marcar avances necesita señal.', tr_retry: 'Reintentar',
        tr_inv_h: 'Te dieron un plan', tr_inv_from: '{who} te dio el plan «{plan}»', tr_inv_n1: '1 capacitación', tr_inv_n: '{n} capacitaciones', tr_accept: 'Aceptar', tr_decline: 'Ahora no', tr_block: 'Ahora no, y no recibir más planes de esta persona',
        tr_inv_note: 'Si aceptas, quien te lo dio verá solo cómo vas en este plan. Si no, solo sabrá que no lo aceptaste.',
        tr_mine_h: 'Mis capacitaciones', tr_mine_empty: 'Aún no tienes capacitaciones. Arma un plan para ti o espera a que alguien te dé uno.', tr_mine_empty_closed: 'Aún no tienes capacitaciones. Cuando alguien te dé un plan y lo aceptes, aparecerá aquí.',
        tr_plan_self: 'Plan tuyo', tr_plan_from: 'De {who}', tr_progress: '{done} de {total}', tr_progress_aria: 'Llevas {done} de {total} capacitaciones',
        tr_open_mat: 'Abrir el material', tr_start: 'Empezar', tr_finish: 'Ya la terminé', tr_undo: 'Quitar «terminada»', tr_due: 'Fecha límite: {d}', tr_late: 'Vencida', tr_st_pending: 'Por hacer', tr_st_started: 'En curso', tr_st_done: 'Terminada', tr_done_on: 'Terminada el {d}',
        tr_asg_h: 'Planes que asigné', tr_asg_empty: 'Aún no has armado ningún plan.', tr_new: 'Armar un plan', tr_closed_hint: 'Para armar planes necesitas el servicio Capacitación. Lo pruebas o lo contratas en Servicios.', tr_go_svc: 'Ir a Servicios',
        tr_p_items: '{n} capacitaciones', tr_p_items1: '1 capacitación', tr_p_people: 'Personas', tr_p_me: 'Para mí', tr_s_wait: 'Esperando respuesta', tr_s_declined: 'No aceptó', tr_s_prog: '{done} de {total}', tr_s_all: 'Terminó todo', tr_s_none: 'Aún sin avance',
        tr_add_people: 'Agregar personas', tr_rm_person: 'Quitar', tr_close_plan: 'Cerrar el plan', tr_edit_name: 'Cambiar nombre',
        tr_f_h_new: 'Armar un plan', tr_f_name: 'Nombre del plan', tr_f_name_ph: 'Ej. Seguridad en bodega', tr_f_note: 'Nota (opcional)', tr_f_items: 'Capacitaciones', tr_f_item_title: 'Título', tr_f_item_url: 'Liga del material (opcional)', tr_f_item_due: 'Fecha límite (opcional)',
        tr_f_add_item: '＋ Otra capacitación', tr_f_rm_item: 'Quitar esta capacitación', tr_f_who: 'Para quién', tr_f_self: 'Para mí', tr_f_phone: 'Celular de la persona', tr_f_alias: 'Cómo la llamas (opcional)', tr_f_add_person: '＋ Otra persona', tr_f_rm_person: 'Quitar esta persona',
        tr_f_who_hint: 'Solo personas que ya tienen Umbral. Les llega un aviso en la app y deciden si lo aceptan. No se manda ningún mensaje ni correo.', tr_f_save: 'Guardar el plan', tr_f_saving: 'Guardando…', tr_f_cancel: 'Cancelar', tr_f_name_edit: 'Cambiar el nombre', tr_f_send: 'Invitar',
        tr_res_h: 'Plan guardado', tr_res_h_people: 'Listo', tr_res_invited: '{who}: invitación enviada. Te avisamos en la campana cuando responda.', tr_res_self: 'Para ti: ya está en «Para mí».', tr_res_no_account: '{who}: aún no tiene Umbral. No se guardó nada de esa persona; cuando se haga su cuenta, vuelve a invitarla.',
        tr_res_declined: '{who}: no aceptó.', tr_res_busy: '{who}: ahora no se le pudo invitar; inténtalo más tarde.', tr_res_dup: '{who}: ya estaba en el plan.', tr_res_ok: 'Entendido',
        tr_who_tail: 'persona ••{t}', tr_close_ask: '¿Cerrar este plan? Deja de verse para todas las personas y no se puede deshacer.', tr_close_yes: 'Sí, cerrar el plan', tr_rm_ask: '¿Quitar a esta persona del plan?', tr_rm_yes: 'Sí, quitarla', tr_keep: 'No, dejarlo', tr_cancel: 'Cancelar',
        tr_data_title: 'Mis datos de Capacitación', tr_data_hint: 'Tus planes y lo que has avanzado son solo tuyos y de quienes aceptaron tu plan. Nadie de SGN ni de ningún negocio los lee.', tr_data_yo: 'Tienes datos de Capacitación guardados. Puedes descargarlos o borrarlos.', tr_dl: 'Descargar mis datos', tr_dl_done: 'Se descargó tu archivo.',
        tr_del_data: 'Borrar mis datos de Capacitación', tr_del_data_ask: 'Se borran tus planes, lo que recibiste y tu avance. Pide tu PIN y no se puede deshacer.', tr_del_data_btn: 'Borrar todo', tr_del_data_done: 'Se borraron tus datos de Capacitación.',
        tr_toast_accepted: 'Aceptaste el plan.', tr_toast_declined: 'Listo, no se aceptó.', tr_toast_blocked: 'Listo. Esa persona ya no te puede mandar planes.', tr_toast_closed: 'Plan cerrado.', tr_toast_removed: 'Persona quitada.', tr_toast_saved: 'Guardado.',
        ac_n_training: 'Capacitación', ac_n_training_h: 'Cuando alguien te da un plan, o acepta o termina el tuyo.',
        n_tr_invite: '{who} te dio el plan «{plan}». Ábrelo para aceptarlo o no.', n_tr_accepted: '{who} aceptó tu plan «{plan}».', n_tr_completed: '{who} terminó tu plan «{plan}».', n_tr_bell: 'Capacitación', n_tr_someone: 'Alguien',
        tr_e_NAME: 'Escribe un nombre para el plan (hasta 80 letras).', tr_e_NOTE: 'La nota es muy larga (hasta 300 letras).', tr_e_ITEMS: 'Agrega al menos una capacitación.', tr_e_TOO_MANY_ITEMS: 'Un plan puede tener hasta 30 capacitaciones.', tr_e_ITEM_TITLE: 'Cada capacitación necesita un título (hasta 80 letras).',
        tr_e_ITEM_URL: 'Una liga no es válida. Debe empezar con https://.', tr_e_ITEM_DUE: 'Una fecha límite no es válida.', tr_e_PEOPLE: 'Revisa las personas del plan.', tr_e_TOO_MANY_PEOPLE: 'Un plan puede tener hasta 20 personas.', tr_e_PHONE: 'Revisa el celular: debe tener 10 números.', tr_e_ALIAS: 'El nombre de la persona es muy largo (hasta 40 letras).',
        tr_e_NO_ONE: 'Elige para quién es el plan: para ti o para alguna persona.', tr_e_TOO_MANY_PLANS: 'Ya tienes muchos planes abiertos. Cierra alguno para armar otro.', tr_e_NOT_FOUND: 'Eso ya no existe o ya cambió. Se actualizó la pantalla.', tr_e_TRAIN_OFF: 'Capacitación no está disponible para ti por ahora.',
        tr_e_RATE_LIMIT: 'Hiciste muchas invitaciones en poco tiempo. Espera un rato e inténtalo otra vez.', tr_e_PIN: 'Escribe tu PIN (de 4 a 6 números).', tr_e_BAD_CREDENTIALS: 'El PIN no es correcto.', tr_e_LOCKED: 'Demasiados intentos. Espera unos minutos.', tr_e_NOTHING: 'No hay nada que guardar.',
    },
    en: {
        tr_title: 'Training', tr_tile_sub: 'Plans for you and for whoever you want', tr_navUmbral: 'Umbral', tr_navUmbralAria: 'Back to Umbral, the main menu', tr_navMine: 'For me', tr_navAssigned: 'I assigned',
        tr_recv_inv: 'You were given a training plan. Open it to accept it or not.', tr_recv_inv_n: 'You have {n} invitations to training plans. Open them to accept them or not.', tr_recv_plans: 'You have trainings to do.', tr_recv_open: 'Open',
        tr_loading: 'Loading…', tr_offline: 'No internet: you see the last thing loaded. Making plans and marking progress needs a signal.', tr_retry: 'Retry',
        tr_inv_h: 'You were given a plan', tr_inv_from: '{who} gave you the plan “{plan}”', tr_inv_n1: '1 training', tr_inv_n: '{n} trainings', tr_accept: 'Accept', tr_decline: 'Not now', tr_block: 'Not now, and no more plans from this person',
        tr_inv_note: 'If you accept, the person who gave it to you will only see how you are doing in this plan. If not, they will only know you did not accept it.',
        tr_mine_h: 'My trainings', tr_mine_empty: 'You have no trainings yet. Make a plan for yourself or wait for someone to give you one.', tr_mine_empty_closed: 'You have no trainings yet. When someone gives you a plan and you accept it, it will show up here.',
        tr_plan_self: 'Your own plan', tr_plan_from: 'From {who}', tr_progress: '{done} of {total}', tr_progress_aria: 'You have done {done} of {total} trainings',
        tr_open_mat: 'Open the material', tr_start: 'Start', tr_finish: 'I finished it', tr_undo: 'Remove “finished”', tr_due: 'Due: {d}', tr_late: 'Overdue', tr_st_pending: 'To do', tr_st_started: 'In progress', tr_st_done: 'Finished', tr_done_on: 'Finished on {d}',
        tr_asg_h: 'Plans I assigned', tr_asg_empty: 'You have not made any plan yet.', tr_new: 'Make a plan', tr_closed_hint: 'To make plans you need the Training service. You can try it or sign up in Services.', tr_go_svc: 'Go to Services',
        tr_p_items: '{n} trainings', tr_p_items1: '1 training', tr_p_people: 'People', tr_p_me: 'For me', tr_s_wait: 'Waiting for an answer', tr_s_declined: 'Did not accept', tr_s_prog: '{done} of {total}', tr_s_all: 'Finished everything', tr_s_none: 'No progress yet',
        tr_add_people: 'Add people', tr_rm_person: 'Remove', tr_close_plan: 'Close the plan', tr_edit_name: 'Change name',
        tr_f_h_new: 'Make a plan', tr_f_name: 'Plan name', tr_f_name_ph: 'E.g. Warehouse safety', tr_f_note: 'Note (optional)', tr_f_items: 'Trainings', tr_f_item_title: 'Title', tr_f_item_url: 'Material link (optional)', tr_f_item_due: 'Due date (optional)',
        tr_f_add_item: '＋ Another training', tr_f_rm_item: 'Remove this training', tr_f_who: 'For whom', tr_f_self: 'For me', tr_f_phone: 'Person’s mobile number', tr_f_alias: 'What you call them (optional)', tr_f_add_person: '＋ Another person', tr_f_rm_person: 'Remove this person',
        tr_f_who_hint: 'Only people who already have Umbral. They get a notice in the app and decide whether to accept. No text message or email is sent.', tr_f_save: 'Save the plan', tr_f_saving: 'Saving…', tr_f_cancel: 'Cancel', tr_f_name_edit: 'Change the name', tr_f_send: 'Invite',
        tr_res_h: 'Plan saved', tr_res_h_people: 'Done', tr_res_invited: '{who}: invitation sent. We will tell you in the bell when they answer.', tr_res_self: 'For you: it is now in “For me”.', tr_res_no_account: '{who}: does not have Umbral yet. Nothing about that person was saved; when they make their account, invite them again.',
        tr_res_declined: '{who}: did not accept.', tr_res_busy: '{who}: could not be invited right now; try again later.', tr_res_dup: '{who}: was already in the plan.', tr_res_ok: 'Got it',
        tr_who_tail: 'person ••{t}', tr_close_ask: 'Close this plan? It stops showing for everyone and cannot be undone.', tr_close_yes: 'Yes, close the plan', tr_rm_ask: 'Remove this person from the plan?', tr_rm_yes: 'Yes, remove them', tr_keep: 'No, keep it', tr_cancel: 'Cancel',
        tr_data_title: 'My Training data', tr_data_hint: 'Your plans and your progress are only yours and of those who accepted your plan. Nobody at SGN or at any business reads them.', tr_data_yo: 'You have Training data saved. You can download or delete it.', tr_dl: 'Download my data', tr_dl_done: 'Your file was downloaded.',
        tr_del_data: 'Delete my Training data', tr_del_data_ask: 'Your plans, what you received and your progress are deleted. It asks for your PIN and cannot be undone.', tr_del_data_btn: 'Delete everything', tr_del_data_done: 'Your Training data was deleted.',
        tr_toast_accepted: 'You accepted the plan.', tr_toast_declined: 'Done, it was not accepted.', tr_toast_blocked: 'Done. That person can no longer send you plans.', tr_toast_closed: 'Plan closed.', tr_toast_removed: 'Person removed.', tr_toast_saved: 'Saved.',
        ac_n_training: 'Training', ac_n_training_h: 'When someone gives you a plan, or accepts or finishes yours.',
        n_tr_invite: '{who} gave you the plan “{plan}”. Open it to accept it or not.', n_tr_accepted: '{who} accepted your plan “{plan}”.', n_tr_completed: '{who} finished your plan “{plan}”.', n_tr_bell: 'Training', n_tr_someone: 'Someone',
        tr_e_NAME: 'Write a name for the plan (up to 80 letters).', tr_e_NOTE: 'The note is too long (up to 300 letters).', tr_e_ITEMS: 'Add at least one training.', tr_e_TOO_MANY_ITEMS: 'A plan can have up to 30 trainings.', tr_e_ITEM_TITLE: 'Each training needs a title (up to 80 letters).',
        tr_e_ITEM_URL: 'A link is not valid. It must start with https://.', tr_e_ITEM_DUE: 'A due date is not valid.', tr_e_PEOPLE: 'Check the people in the plan.', tr_e_TOO_MANY_PEOPLE: 'A plan can have up to 20 people.', tr_e_PHONE: 'Check the mobile number: it must have 10 digits.', tr_e_ALIAS: 'The person’s name is too long (up to 40 letters).',
        tr_e_NO_ONE: 'Choose who the plan is for: you or someone else.', tr_e_TOO_MANY_PLANS: 'You already have many open plans. Close one to make another.', tr_e_NOT_FOUND: 'That no longer exists or has changed. The screen was refreshed.', tr_e_TRAIN_OFF: 'Training is not available for you right now.',
        tr_e_RATE_LIMIT: 'You sent many invitations in a short time. Wait a while and try again.', tr_e_PIN: 'Enter your PIN (4 to 6 digits).', tr_e_BAD_CREDENTIALS: 'The PIN is not correct.', tr_e_LOCKED: 'Too many attempts. Wait a few minutes.', tr_e_NOTHING: 'There is nothing to save.',
    },
};
// Modo ayuda: lo que dice cada botón y un ejemplo (mi-help.js los busca como m_<clave>)
const HELP = {
    es: {
        m_tr_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_tr_umbral_e: 'Sales de Capacitación y regresas a Inicio.', m_tr_tab: 'Cambia de pantalla dentro de Capacitación: lo que te tocó a ti o lo que tú asignaste.', m_tr_tab_e: 'Para pasar de tus capacitaciones a los planes que armaste.',
        m_tr_accept: 'Aceptas el plan que te dieron. A partir de ahí aparece en «Para mí» y quien te lo dio verá solo cómo vas.', m_tr_accept_e: 'Tu jefa te da «Seguridad en bodega» y lo aceptas para empezarlo.',
        m_tr_decline: 'No aceptas el plan por ahora. La otra persona solo sabrá que no lo aceptaste.', m_tr_decline_e: 'Ahora no tienes tiempo para ese plan.', m_tr_block: 'No aceptas el plan y esa persona ya no podrá mandarte más planes. Ella no sabrá que la bloqueaste.', m_tr_block_e: 'Alguien que no conoces te mandó un plan.',
        m_tr_start: 'Marca que ya empezaste esta capacitación: queda «En curso».', m_tr_start_e: 'Abres el video y tocas Empezar.', m_tr_finish: 'Marca esta capacitación como terminada, con la fecha de hoy. Solo tú la marcas; no hay calificación.', m_tr_finish_e: 'Terminaste el curso y lo marcas.',
        m_tr_undo: 'Quita la marca de «terminada» si te equivocaste. Vuelve a «En curso».', m_tr_undo_e: 'La marcaste sin querer.', m_tr_material: 'Abre la liga del material en otra pestaña (video, documento o página).', m_tr_material_e: 'Abres el video del curso.',
        m_tr_new: 'Abre la hoja para armar un plan: su nombre, sus capacitaciones y para quién es.', m_tr_new_e: 'Armas «Seguridad en bodega» con tres capacitaciones.', m_tr_additem: 'Agrega otra capacitación al plan (hasta 30).', m_tr_additem_e: 'Agregas «Uso del montacargas».',
        m_tr_rmitem: 'Quita esta capacitación del plan que estás armando.', m_tr_rmitem_e: 'Te sobró una.', m_tr_addperson: 'Agrega otra persona al plan por su celular (hasta 20). Debe tener cuenta de Umbral.', m_tr_addperson_e: 'Agregas a un compañero con su celular.',
        m_tr_rmperson: 'Quita esta persona de la hoja que estás llenando.', m_tr_rmperson_e: 'Pusiste un celular que no era.', m_tr_self: 'Marca si el plan también es para ti.', m_tr_self_e: 'Quieres hacerlo tú también.',
        m_tr_save: 'Guarda el plan y manda la invitación a cada persona. Nadie recibe mensajes de texto ni correos: el aviso llega a su campana en Umbral.', m_tr_save_e: 'Guardas el plan y le avisas a tres compañeros.', m_tr_cancel: 'Sales sin guardar.', m_tr_cancel_e: 'Te arrepentiste del plan.',
        m_tr_addpeople: 'Invita a más personas a un plan que ya armaste (por su celular).', m_tr_addpeople_e: 'Llegó alguien nuevo al equipo.', m_tr_rmassign: 'Quita a esta persona de tu plan. Deja de verse su avance.', m_tr_rmassign_e: 'Cambió de puesto.',
        m_tr_closeask: 'Cierra el plan para todas las personas. Pide confirmación y no se puede deshacer.', m_tr_closeask_e: 'El curso ya no aplica.', m_tr_close_do: 'Confirma y cierra el plan.', m_tr_close_do_e: 'Estás segura de cerrarlo.', m_tr_rm_do: 'Confirma y quita a la persona del plan.', m_tr_rm_do_e: 'Estás segura de quitarla.',
        m_tr_result_ok: 'Cierra el resumen de las invitaciones.', m_tr_result_ok_e: 'Ya leíste a quién le llegó.', m_tr_go_svc: 'Te lleva a Servicios para probar o contratar Capacitación.', m_tr_go_svc_e: 'Quieres armar planes para tu equipo.',
        m_tr_download: 'Descarga tus planes y tu avance en un archivo de texto.', m_tr_download_e: 'Para guardar una copia.', m_tr_datadel: 'Borra todos tus planes, lo que recibiste y tu avance. Pide tu PIN y no se puede deshacer.', m_tr_datadel_e: 'Empezar de cero.', m_tr_retry: 'Vuelve a pedir la información.', m_tr_retry_e: 'Se te fue la señal un momento.',
    },
    en: {
        m_tr_umbral: 'Goes back to Umbral, the main menu of the app.', m_tr_umbral_e: 'You leave Training and return to Home.', m_tr_tab: 'Switches screens inside Training: what is for you or what you assigned.', m_tr_tab_e: 'To go from your trainings to the plans you made.',
        m_tr_accept: 'You accept the plan you were given. From then on it shows in “For me” and the person who gave it to you will only see how you are doing.', m_tr_accept_e: 'Your manager gives you “Warehouse safety” and you accept it to start.',
        m_tr_decline: 'You do not accept the plan for now. The other person will only know you did not accept it.', m_tr_decline_e: 'You have no time for that plan right now.', m_tr_block: 'You do not accept the plan and that person can no longer send you plans. They will not know you blocked them.', m_tr_block_e: 'Someone you do not know sent you a plan.',
        m_tr_start: 'Marks that you already started this training: it becomes “In progress”.', m_tr_start_e: 'You open the video and tap Start.', m_tr_finish: 'Marks this training as finished, with today’s date. Only you mark it; there is no grade.', m_tr_finish_e: 'You finished the course and mark it.',
        m_tr_undo: 'Removes the “finished” mark if you made a mistake. It goes back to “In progress”.', m_tr_undo_e: 'You marked it by accident.', m_tr_material: 'Opens the material link in another tab (video, document or page).', m_tr_material_e: 'You open the course video.',
        m_tr_new: 'Opens the sheet to make a plan: its name, its trainings and who it is for.', m_tr_new_e: 'You make “Warehouse safety” with three trainings.', m_tr_additem: 'Adds another training to the plan (up to 30).', m_tr_additem_e: 'You add “Forklift use”.',
        m_tr_rmitem: 'Removes this training from the plan you are making.', m_tr_rmitem_e: 'You have one too many.', m_tr_addperson: 'Adds another person to the plan by mobile number (up to 20). They must have an Umbral account.', m_tr_addperson_e: 'You add a coworker with their number.',
        m_tr_rmperson: 'Removes this person from the sheet you are filling.', m_tr_rmperson_e: 'You typed the wrong number.', m_tr_self: 'Check it if the plan is also for you.', m_tr_self_e: 'You want to do it too.',
        m_tr_save: 'Saves the plan and sends the invitation to each person. Nobody gets text messages or emails: the notice arrives in their bell in Umbral.', m_tr_save_e: 'You save the plan and notify three coworkers.', m_tr_cancel: 'You leave without saving.', m_tr_cancel_e: 'You changed your mind about the plan.',
        m_tr_addpeople: 'Invites more people to a plan you already made (by mobile number).', m_tr_addpeople_e: 'Someone new joined the team.', m_tr_rmassign: 'Removes this person from your plan. Their progress stops showing.', m_tr_rmassign_e: 'They changed jobs.',
        m_tr_closeask: 'Closes the plan for everyone. It asks to confirm and cannot be undone.', m_tr_closeask_e: 'The course no longer applies.', m_tr_close_do: 'Confirms and closes the plan.', m_tr_close_do_e: 'You are sure you want to close it.', m_tr_rm_do: 'Confirms and removes the person from the plan.', m_tr_rm_do_e: 'You are sure you want to remove them.',
        m_tr_result_ok: 'Closes the summary of the invitations.', m_tr_result_ok_e: 'You already read who got it.', m_tr_go_svc: 'Takes you to Services to try or sign up for Training.', m_tr_go_svc_e: 'You want to make plans for your team.',
        m_tr_download: 'Downloads your plans and your progress in a text file.', m_tr_download_e: 'To keep a copy.', m_tr_datadel: 'Deletes all your plans, what you received and your progress. It asks for your PIN and cannot be undone.', m_tr_datadel_e: 'Start from zero.', m_tr_retry: 'Asks for the information again.', m_tr_retry_e: 'You lost the signal for a moment.',
    },
};

const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ICON = svg('<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11.5V16c0 1.2 2.2 2.5 5 2.5s5-1.3 5-2.5v-4.5"/><path d="M21 9v6"/>');
const ICON_MINE = svg('<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>');
const ICON_ASSIGNED = svg('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M17 8h4M19 6v4"/>');
const ICON_UMBRAL = svg('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M14.5 12h.01"/>');
const ICON_PLUS = svg('<path d="M12 5v14M5 12h14"/>');
const ICON_CHECK = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
const ICON_LINK = svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>');
const ICON_X = svg('<path d="M6 6l12 12M18 6 6 18"/>');
const MAX_ITEMS = 30; const MAX_PEOPLE = 20;

window.MiTrain = function MiTrain(H) {
    const { S, T, esc } = H;
    H.addTexts('es', TXT.es); H.addTexts('en', TXT.en); H.addTexts('es', HELP.es); H.addTexts('en', HELP.en);
    const pad2 = (v) => String(v).padStart(2, '0');
    const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
    const person = () => H.person();
    const phoneKey = () => String((person() && person().phone) || '').replace(/\D/g, '');
    const cKey = () => `trc.${phoneKey()}`;
    const me = () => (S.me && S.me.training) || null;
    const visible = () => !!(me() && me().visible);
    const canMake = () => !!(me() && me().open); // armar planes pide el servicio; recibir y hacer los que te asignaron, no
    const offline = () => navigator.onLine === false;
    const owns = (view) => view === 'training';
    const err = (e) => { const k = `tr_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e); };
    const C = { screen: 'mine', mine: null, plans: null, error: '', busy: false, form: null, result: null, seqM: 0, seqP: 0, offlineShown: false, markBusy: {} };
    const repaint = () => { if (S.view === 'training' && !S.modal) H.render(); };
    // Si el servidor dice que ya no está abierto, se pide /me otra vez; la sesión vencida la atiende la página
    function bad(e, quiet) {
        if (e && e.code === 'TRAIN_OFF') { H.reloadMe(); if (!quiet) H.toast(err(e)); C.plans = []; if (C.screen === 'assigned') C.screen = 'mine'; return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }
    const fmtDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return ''; const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); const o = { day: 'numeric', month: 'short' }; if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleDateString(H.locale(), o); };
    const fmtStamp = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short' }); }; // el servidor guarda UTC; aquí sale en la hora de la persona
    const who = (a) => (a.alias ? a.alias : T('tr_who_tail', { t: a.tail || '····' }));

    // ---- datos: lo último que se vio queda en este aparato para poder LEERLO sin señal ----
    function loadCache() { try { const c = JSON.parse(H.store.get(cKey(), '') || 'null'); if (c && typeof c === 'object') { if (c.mine && Array.isArray(c.mine.plans)) C.mine = c.mine; if (Array.isArray(c.plans)) C.plans = c.plans; } } catch { /* nada guardado */ } }
    function saveCache() { try { H.store.set(cKey(), JSON.stringify({ mine: C.mine, plans: C.plans })); } catch { /* sin espacio: no pasa nada */ } }
    async function loadMine() {
        const seq = ++C.seqM;
        try { const out = await H.api('GET', '/training/mine'); if (seq !== C.seqM) return; C.mine = out; C.error = ''; C.offlineShown = false; saveCache(); }
        catch (e) { if (seq !== C.seqM) return; if (bad(e, true)) { repaint(); return; } C.error = err(e); C.offlineShown = offline(); }
        repaint();
    }
    async function loadPlans() {
        if (!canMake()) { C.plans = []; return; }
        const seq = ++C.seqP;
        try { const out = await H.api('GET', '/training/plans'); if (seq !== C.seqP) return; C.plans = out.plans || []; C.error = ''; C.offlineShown = false; saveCache(); }
        catch (e) { if (seq !== C.seqP) return; if (bad(e, true)) { repaint(); return; } C.error = err(e); C.offlineShown = offline(); }
        repaint();
    }
    const reload = () => (C.screen === 'assigned' ? loadPlans() : loadMine());
    function open() { S.view = 'training'; S.modal = null; C.screen = 'mine'; C.form = null; C.error = ''; C.result = null; C.mine = null; C.plans = null; loadCache(); H.render(); window.scrollTo(0, 0); loadMine(); if (canMake()) loadPlans(); }
    const leave = () => { C.seqM += 1; C.seqP += 1; C.form = null; S.view = ''; S.modal = null; H.goUmbral(); };

    // ---- pantallas ----
    function banners() {
        let html = '';
        if (offline() || C.offlineShown) html += `<p class="mi-note" role="status">${esc(T('tr_offline'))}</p>`;
        if (C.error && !offline()) html += `<p class="mi-err" role="alert">${esc(C.error)}</p><button type="button" class="mi-btn small ghost" data-act="tr-retry">${esc(T('tr_retry'))}</button>`;
        return html;
    }
    function inviteCard(inv) {
        const n = inv.count || (inv.items || []).length;
        const items = (inv.items || []).map((i) => `<li>${esc(i.title)}${i.due ? ` <span class="mi-muted">· ${esc(T('tr_due', { d: fmtDay(i.due) }))}</span>` : ''}</li>`).join('');
        return `<section class="mi-card tr-inv" aria-label="${esc(T('tr_inv_h'))}"><h3>${esc(T('tr_inv_from', { who: inv.from || T('n_tr_someone'), plan: inv.plan }))}</h3><p class="mi-muted" style="margin:0">${esc(T(n === 1 ? 'tr_inv_n1' : 'tr_inv_n', { n }))}${inv.note ? ` · ${esc(inv.note)}` : ''}</p>
            ${items ? `<ul class="tr-ul">${items}</ul>` : ''}<p class="mi-muted tr-small">${esc(T('tr_inv_note'))}</p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="tr-decline" data-id="${inv.id}">${esc(T('tr_decline'))}</button><button type="button" class="mi-btn" data-act="tr-accept" data-id="${inv.id}">${esc(T('tr_accept'))}</button></div>
            <button type="button" class="mi-btn small ghost block" data-act="tr-block" data-id="${inv.id}">${esc(T('tr_block'))}</button></section>`;
    }
    function itemRow(it, today) {
        const late = it.due && it.due < today && it.status !== 'done';
        const st = it.status === 'done' ? 'done' : it.status === 'started' ? 'started' : 'pending';
        const busy = C.markBusy[it.id] ? ' disabled' : '';
        const act = st === 'done' ? `<button type="button" class="mi-btn small ghost" data-act="tr-undo" data-id="${it.id}"${busy}>${esc(T('tr_undo'))}</button>`
            : `${st === 'pending' ? `<button type="button" class="mi-btn small ghost" data-act="tr-start" data-id="${it.id}"${busy}>${esc(T('tr_start'))}</button>` : ''}<button type="button" class="mi-btn small" data-act="tr-finish" data-id="${it.id}"${busy}>${esc(T('tr_finish'))}</button>`;
        const link = it.url ? `<a class="mi-btn small ghost tr-mat" data-act="tr-material" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${ICON_LINK}<span>${esc(T('tr_open_mat'))}</span></a>` : '';
        return `<li class="tr-item tr-${st}"><div class="tr-item-h"><b>${esc(it.title)}</b><span class="tr-chip tr-chip-${st}">${st === 'done' ? ICON_CHECK : ''}${esc(T(`tr_st_${st}`))}</span></div>
            <div class="tr-meta">${it.due ? `<span class="tr-t${late ? ' late' : ''}">${esc(T('tr_due', { d: fmtDay(it.due) }))}${late ? ` · ${esc(T('tr_late'))}` : ''}</span>` : ''}${st === 'done' && it.doneAt ? `<span class="tr-t">${esc(T('tr_done_on', { d: fmtStamp(it.doneAt) }))}</span>` : ''}</div>
            <div class="tr-acts">${link}${act}</div></li>`;
    }
    function myPlan(p, today) {
        const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
        return `<section class="mi-card tr-plan"><div class="tr-plan-h"><h3>${esc(p.name)}</h3><span class="tr-chip">${esc(p.self ? T('tr_plan_self') : T('tr_plan_from', { who: p.from || T('n_tr_someone') }))}</span></div>
            ${p.note ? `<p class="mi-muted" style="margin:0">${esc(p.note)}</p>` : ''}
            <div class="tr-bar" role="img" aria-label="${esc(T('tr_progress_aria', { done: p.done, total: p.total }))}"><i style="width:${pct}%"></i></div><p class="tr-prog">${esc(T('tr_progress', { done: p.done, total: p.total }))}</p>
            <ul class="tr-items">${p.items.map((i) => itemRow(i, today)).join('')}</ul></section>`;
    }
    function mineView() {
        const d = C.mine; const today = todayStr();
        if (!d) return `<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`;
        const inv = d.invites || [];
        const plans = d.plans || [];
        return `${inv.length ? `<h2 class="tr-h">${esc(T('tr_inv_h'))}</h2>${inv.map(inviteCard).join('')}` : ''}<h2 class="tr-h">${esc(T('tr_mine_h'))}</h2>
            ${plans.length ? plans.map((p) => myPlan(p, today)).join('') : `<p class="mi-muted">${esc(T(canMake() ? 'tr_mine_empty' : 'tr_mine_empty_closed'))}</p>`}
            ${canMake() ? '' : `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('tr_closed_hint'))}</p><button type="button" class="mi-btn small" data-act="tr-go-svc">${esc(T('tr_go_svc'))}</button></section>`}`;
    }
    function personRow(a, planId) {
        const st = a.status === 'declined' ? T('tr_s_declined') : a.status === 'pending' ? T('tr_s_wait') : !a.total ? T('tr_s_none') : a.done >= a.total ? T('tr_s_all') : a.done || a.started ? T('tr_s_prog', { done: a.done, total: a.total }) : T('tr_s_none');
        const cls = a.status === 'declined' ? 'no' : a.status === 'pending' ? 'wait' : a.total && a.done >= a.total ? 'ok' : '';
        return `<li class="tr-person"><span class="tr-pn">${esc(a.self ? T('tr_p_me') : who(a))}</span><span class="tr-chip ${cls}">${esc(st)}</span>${a.self ? '' : `<button type="button" class="mi-icon-btn tr-x" data-act="tr-rmassign" data-id="${a.id}" aria-label="${esc(T('tr_rm_person'))}">${ICON_X}</button>`}</li>`;
    }
    function assignedPlan(p) {
        const hasSelf = p.assigns.some((a) => a.self);
        return `<section class="mi-card tr-plan"><div class="tr-plan-h"><h3>${esc(p.name)}</h3><span class="tr-chip">${esc(T(p.items.length === 1 ? 'tr_p_items1' : 'tr_p_items', { n: p.items.length }))}</span></div>
            ${p.note ? `<p class="mi-muted" style="margin:0">${esc(p.note)}</p>` : ''}
            <ul class="tr-ul">${p.items.map((i) => `<li>${esc(i.title)}${i.due ? ` <span class="mi-muted">· ${esc(fmtDay(i.due))}</span>` : ''}</li>`).join('')}</ul>
            <h4 class="tr-h4">${esc(T('tr_p_people'))}</h4><ul class="tr-people">${p.assigns.map((a) => personRow(a, p.id)).join('') || `<li class="mi-muted">—</li>`}</ul>
            <div class="row"><button type="button" class="mi-btn small ghost" data-act="tr-addpeople" data-id="${p.id}" data-self="${hasSelf ? '1' : '0'}">${esc(T('tr_add_people'))}</button><button type="button" class="mi-btn small danger" data-act="tr-closeask" data-id="${p.id}">${esc(T('tr_close_plan'))}</button></div></section>`;
    }
    function assignedView() {
        if (!canMake()) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('tr_closed_hint'))}</p><button type="button" class="mi-btn small" data-act="tr-go-svc">${esc(T('tr_go_svc'))}</button></section>`;
        if (!C.plans) return `<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`;
        return `<h2 class="tr-h">${esc(T('tr_asg_h'))}</h2>${C.plans.length ? C.plans.map(assignedPlan).join('') : `<p class="mi-muted">${esc(T('tr_asg_empty'))}</p>`}`;
    }
    function view() {
        const body = C.screen === 'assigned' ? assignedView() : mineView();
        const fab = canMake() ? `<button type="button" class="tr-fab" data-act="tr-new">${ICON_PLUS}<span>${esc(T('tr_new'))}</span></button>` : '';
        return `<main class="mi-main tr"><h1>${esc(T('tr_title'))}</h1><div id="mi-tr-banners">${banners()}</div>${body}${C.screen === 'mine' && me() && me().hasData ? dataCard(true) : ''}${fab}</main>`;
    }
    function nav() {
        const tab = (screen, label, icon) => `<button type="button" class="mi-tab" data-act="tr-tab" data-screen="${screen}"${C.screen === screen ? ' aria-current="page"' : ''}>${icon}<span>${esc(label)}</span></button>`;
        return `<nav class="mi-nav tr-nav" aria-label="${esc(T('tr_title'))}"><div class="mi-nav-in"><button type="button" class="mi-tab mi-umb tr-umbral" data-act="tr-umbral" aria-label="${esc(T('tr_navUmbralAria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('tr_navUmbral'))}</span></button>${tab('mine', T('tr_navMine'), ICON_MINE)}${canMake() ? tab('assigned', T('tr_navAssigned'), ICON_ASSIGNED) : ''}</div></nav>`;
    }
    const logo = `<span class="mi-svc-logo" style="--svc:#0E7490;--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;
    // Para quien recibió un plan SIN tener el servicio (no se lo ofrece la ficha de Servicios): una tarjeta arriba con la entrada. Con el servicio abierto no sale (ya tiene su ficha)
    function receiveCard() {
        const c = me(); if (!c || !c.visible || c.open) return '';
        const inv = Number(c.invites) || 0;
        const text = inv ? T(inv === 1 ? 'tr_recv_inv' : 'tr_recv_inv_n', { n: inv }) : T('tr_recv_plans');
        return `<section class="mi-card tr-recv"><h2>${esc(T('tr_title'))}</h2><p class="mi-muted" style="margin:0">${esc(text)}</p><button type="button" class="mi-btn" data-act="tr-open">${esc(T('tr_recv_open'))}</button></section>`;
    }
    // «Mis datos de Capacitación»: solo si tiene algo guardado (planes armados o recibidos), aunque el servicio no esté disponible. Descargar y borrar siempre funcionan mientras haya sesión
    function dataCard(inService) {
        const c = me(); if (!c || !c.hasData) return '';
        return `<section class="mi-card" id="mi-tr-mydata"><h2>${esc(T('tr_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(c.visible || inService ? T('tr_data_hint') : T('tr_data_yo'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="tr-download">${esc(T('tr_dl'))}</button><button type="button" class="mi-btn danger block" data-act="tr-data-ask">${esc(T('tr_del_data'))}</button></section>`;
    }

    // ---- el formulario de «Armar un plan» y de «Agregar personas» ----
    const blankItem = () => ({ title: '', url: '', due: '' });
    const blankPerson = () => ({ phone: '', alias: '' });
    function newForm(kind, planId, hasSelf) { return { kind, planId: planId || 0, name: '', note: '', items: [blankItem()], people: [blankPerson()], self: kind === 'plan', hasSelf: !!hasSelf, error: '', busy: false, focus: kind === 'plan' ? 'mi-tr-name' : '[data-trp="0"][data-trf="phone"]' }; }
    function peopleFields(f) {
        return f.people.map((p, i) => `<div class="tr-prow"><div class="mi-field"><label>${esc(T('tr_f_phone'))}<input type="tel" inputmode="tel" autocomplete="off" maxlength="20" data-trp="${i}" data-trf="phone" value="${esc(p.phone)}"></label></div>
            <div class="mi-field"><label>${esc(T('tr_f_alias'))}<input type="text" autocomplete="off" maxlength="40" data-trp="${i}" data-trf="alias" value="${esc(p.alias)}"></label></div>
            ${f.people.length > 1 ? `<button type="button" class="mi-icon-btn tr-x" data-act="tr-rmperson" data-i="${i}" aria-label="${esc(T('tr_f_rm_person'))}">${ICON_X}</button>` : ''}</div>`).join('');
    }
    function formModal() {
        const f = C.form; if (!f) return '';
        const isPlan = f.kind === 'plan';
        const items = isPlan ? `<div class="mi-field"><span class="mi-label">${esc(T('tr_f_items'))}</span></div>${f.items.map((it, i) => `<fieldset class="tr-iform"><div class="mi-field"><label>${esc(T('tr_f_item_title'))}<input type="text" autocomplete="off" maxlength="80" data-tri="${i}" data-trf="title" value="${esc(it.title)}"></label></div>
            <div class="mi-field"><label>${esc(T('tr_f_item_url'))}<input type="url" inputmode="url" autocomplete="off" maxlength="500" placeholder="https://" data-tri="${i}" data-trf="url" value="${esc(it.url)}"></label></div>
            <div class="mi-field"><label>${esc(T('tr_f_item_due'))}<input type="date" data-tri="${i}" data-trf="due" value="${esc(it.due)}"></label></div>
            ${f.items.length > 1 ? `<button type="button" class="mi-btn small ghost" data-act="tr-rmitem" data-i="${i}">${esc(T('tr_f_rm_item'))}</button>` : ''}</fieldset>`).join('')}${f.items.length < MAX_ITEMS ? `<button type="button" class="mi-btn small ghost" data-act="tr-additem">${esc(T('tr_f_add_item'))}</button>` : ''}` : '';
        const selfBox = !f.hasSelf ? `<label class="tr-check"><input type="checkbox" data-trself="1"${f.self ? ' checked' : ''}> <span>${esc(T('tr_f_self'))}</span></label>` : '';
        return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal tr-form" id="mi-tr-form" role="dialog" aria-modal="true" novalidate><h2>${esc(T(isPlan ? 'tr_f_h_new' : 'tr_add_people'))}</h2>
            ${isPlan ? `<div class="mi-field"><label for="mi-tr-name">${esc(T('tr_f_name'))}</label><input id="mi-tr-name" type="text" maxlength="80" autocomplete="off" placeholder="${esc(T('tr_f_name_ph'))}" value="${esc(f.name)}" required></div>
            <div class="mi-field"><label for="mi-tr-note">${esc(T('tr_f_note'))}</label><textarea id="mi-tr-note" rows="2" maxlength="300">${esc(f.note)}</textarea></div>` : ''}${items}
            <div class="mi-field"><span class="mi-label">${esc(T('tr_f_who'))}</span><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_f_who_hint'))}</p></div>${selfBox}${peopleFields(f)}${f.people.length < MAX_PEOPLE ? `<button type="button" class="mi-btn small ghost" data-act="tr-addperson">${esc(T('tr_f_add_person'))}</button>` : ''}
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="tr-cancel">${esc(T('tr_f_cancel'))}</button><button type="submit" class="mi-btn"${f.busy ? ' disabled' : ''}>${esc(f.busy ? T('tr_f_saving') : T(isPlan ? 'tr_f_save' : 'tr_f_send'))}</button></div></form></div>`;
    }
    function resultModal(m) {
        const lines = (m.results || []).map((r) => {
            const w = r.who === 'self' ? '' : r.alias || T('tr_who_tail', { t: r.phone || '····' });
            const key = r.outcome === 'self' ? 'tr_res_self' : r.outcome === 'invited' ? 'tr_res_invited' : r.outcome === 'no_account' ? 'tr_res_no_account' : r.outcome === 'declined' ? 'tr_res_declined' : r.outcome === 'busy' ? 'tr_res_busy' : 'tr_res_dup';
            return `<li class="${r.outcome === 'no_account' || r.outcome === 'declined' || r.outcome === 'busy' ? 'tr-warn' : ''}">${esc(T(key, { who: w }))}</li>`;
        }).join('');
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T(m.created ? 'tr_res_h' : 'tr_res_h_people'))}</h2><ul class="tr-ul">${lines}</ul><div class="row"><button type="button" class="mi-btn" data-act="tr-result-ok">${esc(T('tr_res_ok'))}</button></div></div></div>`;
    }
    function modal(m) {
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true">${inner}</div></div>`;
        const ask = (title, doAct, doLabel, cancelLabel) => shell(`<h2>${esc(title)}</h2><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(cancelLabel)}</button><button type="button" class="mi-btn danger" data-act="${doAct}">${esc(doLabel)}</button></div>`);
        if (m.type === 'tr-form') return formModal();
        if (m.type === 'tr-result') return resultModal(m);
        if (m.type === 'tr-close') return ask(T('tr_close_ask'), 'tr-close-do', T('tr_close_yes'), T('tr_keep'));
        if (m.type === 'tr-rm') return ask(T('tr_rm_ask'), 'tr-rm-do', T('tr_rm_yes'), T('tr_keep'));
        if (m.type === 'tr-data') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-tr-data-form" role="dialog" aria-modal="true"><h2>${esc(T('tr_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tr_del_data_ask'))}</p><div class="mi-field"><label for="mi-tr-data-pin">PIN</label><input id="mi-tr-data-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-tr-data-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tr_cancel'))}</button><button type="submit" class="mi-btn danger">${esc(T('tr_del_data_btn'))}</button></div></form></div>`;
        return '';
    }
    // Al abrir una ventana se pone el cursor donde se escribe
    function focus() {
        const m = S.modal; if (!m) return;
        let el = null;
        if (m.type === 'tr-form' && C.form && C.form.focus) { const sel = C.form.focus; C.form.focus = ''; el = sel.charAt(0) === '[' ? document.querySelector(sel) : document.getElementById(sel); }
        else if (m.type === 'tr-data') el = document.getElementById('mi-tr-data-pin');
        if (el && document.activeElement !== el) el.focus();
    }

    // ---- acciones ----
    function readForm(f) {
        const people = f.people.filter((p) => p.phone.trim() || p.alias.trim()).map((p) => ({ phone: p.phone.trim(), alias: p.alias.trim() }));
        return { people, self: !!f.self && !f.hasSelf };
    }
    async function saveForm() {
        const f = C.form; if (!f || f.busy) return;
        const r = readForm(f);
        if (!r.people.length && !r.self) { f.error = T('tr_e_NO_ONE'); H.render(); return; }
        f.busy = true; f.error = ''; H.render();
        try {
            let out; let created = false;
            if (f.kind === 'plan') { out = await H.api('POST', '/training/plans', { name: f.name, note: f.note, items: f.items.filter((i) => i.title.trim() || i.url.trim() || i.due).map((i) => ({ title: i.title, url: i.url, due: i.due })), people: r.people, self: r.self }); created = true; }
            else out = await H.api('POST', `/training/plans/${f.planId}/people`, { people: r.people, self: r.self });
            C.form = null; S.modal = { type: 'tr-result', results: out.results || [], created };
            H.render(); H.reloadMe(); loadPlans(); loadMine();
        } catch (e) {
            f.busy = false;
            if (bad(e, true)) { C.form = null; S.modal = null; H.render(); return; }
            f.error = err(e); H.render();
        }
    }
    async function answer(id, action) {
        try {
            await H.api('POST', `/training/invites/${id}/answer`, { action });
            H.toast(T(action === 'accept' ? 'tr_toast_accepted' : action === 'block' ? 'tr_toast_blocked' : 'tr_toast_declined'));
            H.reloadMe(); await loadMine();
        } catch (e) { if (!bad(e)) { /* aviso ya mostrado */ } if (e && e.code === 'NOT_FOUND') loadMine(); }
    }
    async function mark(id, action) {
        if (C.markBusy[id]) return; C.markBusy[id] = true; H.render();
        try { const out = await H.api('POST', `/training/items/${id}/${action}`); C.mine = { ...(C.mine || {}), invites: out.invites, plans: out.plans }; saveCache(); }
        catch (e) { bad(e); if (e && e.code === 'NOT_FOUND') loadMine(); }
        delete C.markBusy[id]; repaint();
    }
    async function download() {
        try {
            const res = await H.rawGet(`/training/export?lang=${H.lang()}`);
            if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
            const blob = await res.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = H.lang() === 'en' ? 'my-training.txt' : 'mi-capacitacion.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            H.toast(T('tr_dl_done'));
        } catch (e) { bad(e); }
    }
    async function submitData() {
        const errEl = document.getElementById('mi-tr-data-err'); errEl.hidden = true;
        try {
            await H.api('DELETE', '/training/data', { pin: document.getElementById('mi-tr-data-pin').value });
            S.modal = null; purgeLocal(); C.mine = null; C.plans = null;
            H.toast(T('tr_del_data_done')); H.reloadMe();
            if (S.view === 'training') { C.screen = 'mine'; H.render(); loadMine(); } else H.render();
        } catch (e) { if (bad(e, true)) return; errEl.textContent = err(e); errEl.hidden = false; }
    }
    async function click(act, el) {
        const id = Number(el.dataset.id) || 0; const i = Number(el.dataset.i);
        switch (act) {
            case 'tr-open': open(); break;
            case 'tr-umbral': leave(); break;
            case 'tr-tab': { const s = el.dataset.screen === 'assigned' ? 'assigned' : 'mine'; if (C.screen !== s) { C.screen = s; C.error = ''; H.render(); window.scrollTo(0, 0); } reload(); break; }
            case 'tr-retry': C.error = ''; H.render(); await reload(); break;
            case 'tr-go-svc': S.view = ''; S.modal = null; H.goUmbral(); break;
            case 'tr-accept': await answer(id, 'accept'); break;
            case 'tr-decline': await answer(id, 'decline'); break;
            case 'tr-block': await answer(id, 'block'); break;
            case 'tr-start': await mark(id, 'start'); break;
            case 'tr-finish': await mark(id, 'done'); break;
            case 'tr-undo': await mark(id, 'undo'); break;
            case 'tr-material': break; // es una liga: el navegador la abre en otra pestaña
            case 'tr-new': C.form = newForm('plan'); S.modal = { type: 'tr-form' }; H.render(); break;
            case 'tr-addpeople': C.form = newForm('people', id, el.dataset.self === '1'); S.modal = { type: 'tr-form' }; H.render(); break;
            case 'tr-additem': if (C.form && C.form.items.length < MAX_ITEMS) { C.form.items.push(blankItem()); C.form.focus = `[data-tri="${C.form.items.length - 1}"][data-trf="title"]`; H.render(); } break;
            case 'tr-rmitem': if (C.form && C.form.items.length > 1 && i >= 0) { C.form.items.splice(i, 1); H.render(); } break;
            case 'tr-addperson': if (C.form && C.form.people.length < MAX_PEOPLE) { C.form.people.push(blankPerson()); C.form.focus = `[data-trp="${C.form.people.length - 1}"][data-trf="phone"]`; H.render(); } break;
            case 'tr-rmperson': if (C.form && C.form.people.length > 1 && i >= 0) { C.form.people.splice(i, 1); H.render(); } break;
            case 'tr-cancel': C.form = null; S.modal = null; H.render(); break;
            case 'tr-result-ok': S.modal = null; H.render(); break;
            case 'tr-closeask': S.modal = { type: 'tr-close', id }; H.render(); break;
            case 'tr-close-do': { const m = S.modal; S.modal = null; try { await H.api('DELETE', `/training/plans/${m.id}`); H.toast(T('tr_toast_closed')); } catch (e) { bad(e); } H.render(); loadPlans(); H.reloadMe(); break; }
            case 'tr-rmassign': S.modal = { type: 'tr-rm', id }; H.render(); break;
            case 'tr-rm-do': { const m = S.modal; S.modal = null; try { await H.api('DELETE', `/training/assigns/${m.id}`); H.toast(T('tr_toast_removed')); } catch (e) { bad(e); } H.render(); loadPlans(); break; }
            case 'tr-download': await download(); break;
            case 'tr-data-ask': S.modal = { type: 'tr-data' }; H.render(); break;
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-tr-form') saveForm();
        else if (form.id === 'mi-tr-data-form') submitData();
    }
    // Al escribir se guarda en el borrador sin repintar la ventana (así no se pierde el cursor)
    function input(event) {
        const t = event.target; if (!t) return false;
        if (t.id === 'mi-tr-data-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        const f = C.form; if (!f) return false;
        if (t.id === 'mi-tr-name') { f.name = t.value; return true; }
        if (t.id === 'mi-tr-note') { f.note = t.value; return true; }
        const d = t.dataset || {};
        if (d.tri !== undefined && ['title', 'url', 'due'].includes(d.trf) && f.items[Number(d.tri)]) { f.items[Number(d.tri)][d.trf] = t.value; return true; }
        if (d.trp !== undefined && ['phone', 'alias'].includes(d.trf) && f.people[Number(d.trp)]) { f.people[Number(d.trp)][d.trf] = t.value; return true; }
        return false;
    }
    function change(event) {
        const t = event.target; if (!t) return false;
        if (t.dataset && t.dataset.trself && C.form) { C.form.self = !!t.checked; return true; }
        if (t.dataset && t.dataset.tri !== undefined && C.form) return input(event);
        return false;
    }
    window.addEventListener('online', () => { if (S.token && S.view === 'training') { C.offlineShown = false; reload(); } });
    function afterMe() { if (visible()) loadCache(); }
    function reset() { C.screen = 'mine'; C.mine = null; C.plans = null; C.error = ''; C.form = null; C.result = null; C.seqM += 1; C.seqP += 1; C.markBusy = {}; C.offlineShown = false; }
    // Al CERRAR la sesión a propósito, lo último visto en este aparato se borra con ella
    function purgeLocal(key) { const k = key || phoneKey(); if (k) H.store.del(`trc.${k}`); }
    // El texto de un aviso de la campana (mi-app.js lo pide): nunca más que el nombre del plan y de quien lo manda
    function noticeText(n) {
        const k = `n_tr_${n.kind}`; if (T(k) === k) return '';
        return T(k, { who: n.from || n.who || T('n_tr_someone'), plan: n.plan || '' });
    }
    return { visible, owns, logo, view, nav, modal, focus, click, submit, input, change, afterMe, reset, open, leave, purgeLocal, pendingCount: () => 0, receiveCard, dataCard: () => dataCard(false), icon: ICON, noticeText };
};
})();
