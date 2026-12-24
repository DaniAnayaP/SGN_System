// ---------------------------------------------------------------------------
// «Mi cartera de servicios» · CAPACITACIÓN (Daniel, 2026-12-21), dentro de la página /mi (App 2, «Umbral»). Este archivo NO hace nada al cargarse: solo define window.MiTrain, y mi-app.js lo arma con lo que necesita
// (su estado, sus textos, el acceso a la API y el pintado). Las rutas están en endTrainRoutes.js (/api/public/mi/training/*).
//   · Un mosaico «Capacitación» en Servicios, SOLO si el servidor dice training.visible en /me (su prueba, su contrato, abierto para todas, o ya tiene planes que le asignaron). Apagado: ni se pinta (sin parpadeo).
//   · Dentro del servicio la barra de abajo es la del servicio: Umbral · Para mí · Que asigné (esta última solo si el servicio está abierto para ella).
//   · «Para mí»: «Mi objetivo» (el plan que ella marca, o el más reciente), los tres números (Todas · Pendientes · Terminadas), el selector Todo · Personal · Laboral, «Mi avance» (dos anillos y, con «Ver todo», cinco gráficas)
//     y sus planes. Un plan se abre en secciones y actividades; cada actividad dice qué entregar y cómo se evalúa: una PRUEBA precargada (la califica el servidor sola) o la REVISIÓN de una persona (califica quien armó el plan).
//     Una actividad que depende de otra sale bloqueada («Depende de la 3») hasta que la otra quede aprobada. Cada persona entrega lo suyo y ve SOLO lo suyo.
//   · «Que asigné»: «Por calificar» (la entrega, una nota de 0 a 100, un comentario, «Calificar» o «Pedir corrección») y «Mis planes» con el avance y la nota de quienes ACEPTARON. «Armar un plan»: en 2 pasos
//     (el objetivo, su descripción, el tipo, la clase y quién participa · las secciones con sus actividades, responsables, dependencias, entrega y evaluación, y el armado de la prueba).
//     Si el celular no tiene cuenta se dice «esa persona aún no tiene Umbral» y no se guarda nada de ella. Nadie recibe SMS ni correo: el aviso le llega a su campana.
//   · ARCHIVOS (pieza 3): «Mi biblioteca» (carpetas Videos, Documentos, Imágenes y Otros, Personal/Laboral, buscador y «Usas X de Y»), el material de apoyo de cada actividad (lo ven solo quienes responden de ella), las entregas con archivo o video
//     (las ven solo la persona y quien califica) y los certificados de OTRAS instituciones («Sin verificar»). Los archivos suben directo al almacenamiento con una liga firmada; sin almacenamiento configurado sale «Próximamente». «De mi negocio» NO está en esta pieza.
//   · «Mis datos de Capacitación»: descargar y borrar (con el PIN). Todo texto que viene del servidor se escapa con esc() antes de pintarse. Las gráficas son SVG y CSS puros (sin librerías) con las variables de tema (claro y oscuro).
// ---------------------------------------------------------------------------
(function () {
'use strict';

const TXT = {
    es: {
        tr_title: 'Capacitación', tr_tile_sub: 'Tu objetivo, tus planes y tu avance', tr_navUmbral: 'Umbral', tr_navUmbralAria: 'Volver a Umbral, el menú inicial', tr_navMine: 'Para mí', tr_navAssigned: 'Que asigné',
        tr_recv_inv: 'Te dieron un plan de capacitación. Ábrelo para aceptarlo o no.', tr_recv_inv_n: 'Tienes {n} invitaciones a planes de capacitación. Ábrelas para aceptarlas o no.', tr_recv_plans: 'Tienes capacitaciones por hacer.', tr_recv_open: 'Abrir',
        tr_loading: 'Cargando…', tr_offline: 'Sin internet: se ve lo último que cargó. Armar planes, entregar y hacer pruebas necesita señal.', tr_retry: 'Reintentar', tr_back: 'Atrás', tr_back_aria: 'Volver a la pantalla anterior',
        tr_inv_h: 'Te dieron un plan', tr_inv_from: '{who} te dio el plan «{plan}»', tr_inv_n1: '1 actividad', tr_inv_n: '{n} actividades', tr_accept: 'Aceptar', tr_decline: 'Ahora no', tr_block: 'Ahora no, y no recibir más planes de esta persona',
        tr_inv_note: 'Si aceptas, quien te lo dio verá cómo vas y tus calificaciones en este plan. Si no, solo sabrá que no lo aceptaste.',
        tr_kpi_all: 'Todas', tr_kpi_pending: 'Pendientes', tr_kpi_done: 'Terminadas', tr_kpi_aria: 'Tus planes: filtra la lista',
        tr_goal_h: 'MI OBJETIVO', tr_goal_none: 'Aún no tienes un objetivo. Arma un plan o acepta uno y aquí verás tu avance.', tr_goal_line: '{done} de {total} actividades', tr_goal_grade: 'Calificación {g}', tr_goal_nograde: 'Aún sin calificación', tr_goal_open: 'Abrir mi objetivo', tr_goal_aria: 'Tu objetivo {name}: {pct} por ciento',
        tr_area_all: 'Todo', tr_area_personal: 'Personal', tr_area_work: 'Laboral', tr_area_aria: 'Crecimiento: personal o laboral',
        tr_adv_h: 'Mi avance', tr_adv_all: 'Ver todo', tr_ring_grade: 'Mi calificación', tr_ring_courses: 'Mis capacitaciones', tr_ring_of: 'de 100', tr_ring_plans: '{done} de {all}', tr_ring_nograde: 'sin nota',
        tr_plans_h: 'Mis planes', tr_plans_empty_f: 'No hay planes en esta lista.', tr_mine_empty: 'Aún no tienes planes. Arma uno para ti o espera a que alguien te dé uno.', tr_mine_empty_closed: 'Aún no tienes planes. Cuando alguien te dé un plan y lo aceptes, aparecerá aquí.',
        tr_pc_acts: '{done} de {total} actividades', tr_pc_grade: 'Calificación {g}', tr_pc_nograde: 'sin calificación', tr_pc_done: 'Terminado', tr_pc_progress: 'En curso', tr_pc_new: 'Por empezar', tr_plan_self: 'Plan tuyo', tr_plan_from: 'De {who}', tr_pc_noacts: 'Sin actividades tuyas',
        tr_kind_promotion: 'Promoción', tr_kind_induction: 'Inducción', tr_kind_certification: 'Certificación', tr_kind_development: 'Desarrollo', tr_kind_other: 'Otro', tr_mode_individual: 'Individual', tr_mode_pair: 'Pareja', tr_mode_team: 'Equipo', tr_mode_several: 'Varios',
        tr_av_title: 'Mi avance', tr_av_goal: 'Mi objetivo', tr_sec_n: 'Sección {n}', tr_sec_nt: 'Sección {n} · {t}', tr_av_vs: 'Mi calificación vs mis capacitaciones', tr_av_avg: 'calificación promedio', tr_av_avg_sub: 'en {n} de {m} planes (los demás aún no llevan calificación)', tr_av_lg_av: 'Avance', tr_av_lg_gr: 'Calificación', tr_av_lg_min: 'Mínimo para aprobar',
        tr_av_nograde: 'Sin calificación', tr_av_months: 'Terminadas por mes', tr_av_6m: 'últimos 6 meses', tr_av_area: 'Personal y laboral', tr_av_lg_done: 'Terminadas', tr_av_lg_pend: 'Pendientes', tr_av_next: 'Lo que viene', tr_av_next_none: 'No tienes fechas límite por ahora.',
        tr_av_in_days: 'en {n} días', tr_av_tomorrow: 'mañana', tr_av_today: 'hoy', tr_av_late: 'vencida hace {n} días', tr_av_late1: 'vencida desde ayer', tr_av_empty: 'Aún no hay nada que graficar. Cuando aceptes o armes un plan, aquí verás tu avance.', tr_av_goal_sections: 'Avance por sección',
        tr_pv_desc: 'DESCRIPCIÓN', tr_pv_others: 'Con {n} personas más', tr_pv_others1: 'Con 1 persona más', tr_pv_others_note: 'Cada persona entrega lo suyo y ve solo lo suyo.', tr_pv_main: 'Que sea mi objetivo', tr_pv_ismain: 'Es mi objetivo', tr_pv_unmain: 'Quitar como mi objetivo',
        tr_pv_grade: 'Calificación hasta hoy: {g}', tr_pv_due: 'Fecha límite: {d}', tr_pv_dep: 'Depende de la {n}', tr_pv_depsec: 'Depende de la sección {n}', tr_pv_other: 'De otra persona', tr_pv_noacts: 'No tienes actividades en este plan.', tr_pv_finished: 'Terminaste este plan.', tr_pv_sec_done: '{done} de {total}',
        tr_pv_ent: 'Entrega: {e}', tr_pv_eval: 'Evaluación: {e}', tr_ent_none: 'sin entrega', tr_ent_link: 'liga', tr_ent_text: 'texto', tr_ent_file: 'archivo', tr_ent_video: 'video', tr_ev_none: 'sin evaluación', tr_ev_test: 'prueba', tr_ev_review: 'revisión',
        tr_st_pending: 'Por hacer', tr_st_started: 'En curso', tr_st_submitted: 'En revisión', tr_st_returned: 'Por corregir', tr_st_done: 'Aprobada', tr_st_failed: 'No aprobada', tr_st_graded: 'Calificada · {g}', tr_st_locked: 'Bloqueada',
        tr_open_mat: 'Abrir el material', tr_start: 'Empezar', tr_finish: 'Ya la terminé', tr_undo: 'Quitar «terminada»', tr_due: 'Fecha límite: {d}', tr_late: 'Vencida', tr_done_on: 'Terminada el {d}',
        tr_ac_title: 'Actividad {n}', tr_ac_where: '{s} · Plan «{p}»', tr_ac_what: 'QUÉ HAY QUE HACER', tr_ac_material: 'MATERIAL', tr_ac_entrega: 'TU ENTREGA', tr_ac_eval: 'EVALUACIÓN', tr_ac_locked: 'Esta actividad se abre cuando termines la actividad {n}.', tr_ac_locked_sec: 'Esta actividad se abre cuando termines la sección {n}.',
        tr_ac_url: 'Pega la liga de tu entrega (https://…)', tr_ac_text: 'Escribe tu entrega', tr_ac_send: 'Entregar', tr_ac_sending: 'Entregando…', tr_ac_sent: 'Ya entregaste. Está en espera de calificación.', tr_ac_yours: 'Lo que entregaste', tr_ac_fix: 'Te pidieron corregir: {note}', tr_ac_fix0: 'Te pidieron corregir tu entrega. Corrígela y vuelve a entregar.',
        tr_ac_ev_none: 'Sin evaluación: al entregar queda aprobada.', tr_ac_ev_test: 'Prueba precargada · {n} preguntas', tr_ac_ev_min: 'Mínimo para aprobar: {n}', tr_ac_ev_tries: 'Intento {k} de {n}', tr_ac_ev_tries_used: 'Usaste {k} de {n} intentos', tr_ac_ev_review: 'Revisión de {who}: calificación de 0 a 100.', tr_ac_ev_review0: 'Revisión de una persona: calificación de 0 a 100.',
        tr_ac_do_test: 'Hacer la prueba', tr_ac_resume: 'Seguir con la prueba', tr_ac_graded: 'Tu calificación: {g} de 100', tr_ac_note: 'Comentario: {note}', tr_ac_passed: 'Aprobaste.', tr_ac_notpassed: 'No aprobaste.', tr_ac_noattempts: 'Ya no quedan intentos.', tr_ac_other: 'Esta actividad es de otra persona del plan.', tr_ac_no_ent: 'Esta actividad no pide entrega.',
        tr_t_q: 'Pregunta {i} de {n}', tr_t_try: 'Intento {k} de {n}', tr_t_next: 'Siguiente', tr_t_prev: 'Atrás', tr_t_finish: 'Terminar la prueba', tr_t_finishing: 'Calificando…', tr_t_leave: 'Salir (lo contestado se guarda)', tr_t_hint: 'Lo que contestas se califica solo al terminar.', tr_t_pick: 'Elige una respuesta para seguir.', tr_t_starting: 'Preparando la prueba…', tr_t_pick_aria: 'Opción {n}',
        tr_r_ok: '¡Aprobaste la prueba!', tr_r_retry: 'No aprobaste esta vez', tr_r_failed: 'La prueba quedó no aprobada', tr_r_grade: 'Calificación', tr_r_of: 'de 100', tr_r_hits: '{h} de {n} correctas', tr_r_min: 'Mínimo para aprobar: {n}', tr_r_try: 'Intento {k} de {n}', tr_r_left: 'Te quedan {n} intentos.', tr_r_left1: 'Te queda 1 intento.',
        tr_r_goal: 'Tu plan avanza', tr_r_before: 'Antes', tr_r_now: 'Ahora', tr_r_nochange: 'Si no apruebas, el avance no sube: repites la prueba o queda no aprobada, según lo que decidió quien armó el plan.', tr_r_next: 'Seguir con la actividad {n}', tr_r_back: 'Volver al plan', tr_r_again: 'Intentar otra vez',
        tr_asg_h: 'Planes que asigné', tr_asg_empty: 'Aún no has armado ningún plan.', tr_new: 'Armar un plan', tr_closed_hint: 'Para armar planes necesitas el servicio Capacitación. Lo pruebas o lo contratas en Servicios.', tr_go_svc: 'Ir a Servicios',
        tr_seg_grade: 'Por calificar · {n}', tr_seg_plans: 'Mis planes', tr_seg_aria: 'Lo que asigné: por calificar o mis planes', tr_gr_empty: 'No tienes entregas por calificar.', tr_gr_act: 'Actividad {n}: {t}', tr_gr_plan: 'Plan «{p}» · avance {a} %', tr_gr_theirs: 'Su entrega', tr_gr_open: 'Abrir la liga', tr_gr_nothing: 'Sin entrega escrita (la actividad se hizo en persona).',
        tr_gr_grade: 'Calificación (0 a 100)', tr_gr_note: 'Comentario (opcional)', tr_gr_pass: 'Aprueba (mínimo {n})', tr_gr_nopass: 'No aprueba (mínimo {n})', tr_gr_do: 'Calificar', tr_gr_fix: 'Pedir corrección', tr_gr_priv: 'Se guarda con tu nombre y la fecha. Ves solo lo que entregó quien aceptó tu plan.', tr_gr_saved: 'Calificada.', tr_gr_fixed: 'Se pidió la corrección.',
        tr_p_items: '{n} actividades', tr_p_items1: '1 actividad', tr_p_secs: '{n} secciones', tr_p_secs1: '1 sección', tr_p_people: 'Personas', tr_p_me: 'Para mí', tr_s_wait: 'Esperando respuesta', tr_s_declined: 'No aceptó', tr_s_prog: '{done} de {total}', tr_s_all: 'Terminó todo', tr_s_none: 'Aún sin avance', tr_s_grade: 'calificación {g}',
        tr_op_view: 'Ver el plan completo', tr_op_people_h: 'Avance de cada persona', tr_op_resp: 'Responsables: {n}', tr_op_resp_all: 'Responden todas las personas del plan', tr_op_q: '{n} preguntas', tr_op_min: 'mínimo {n}', tr_op_tries: '{n} intentos', tr_op_correct: 'Correcta', tr_op_see_q: 'Ver la prueba y sus respuestas',
        tr_add_people: 'Agregar personas', tr_rm_person: 'Quitar', tr_close_plan: 'Cerrar el plan',
        tr_f_h_new: 'Armar un plan', tr_f_paso: 'Paso {n} de 2', tr_f_goal: 'Objetivo', tr_f_goal_ph: 'Ej. Supervisor de Operaciones', tr_f_desc: 'Descripción (opcional)', tr_f_desc_ph: 'Ej. Ser el próximo supervisor de Cedis Monterrey', tr_f_mode: 'Tipo', tr_f_kind: 'Plan', tr_f_area: 'Crecimiento',
        tr_f_mode_hint: 'Individual: una persona. Pareja: dos. Equipo y Varios: hasta 20.', tr_f_who: 'Quién participa', tr_f_self: 'Yo', tr_f_phone: 'Celular de la persona', tr_f_alias: 'Cómo la llamas (opcional)', tr_f_add_person: '＋ Otra persona', tr_f_rm_person: 'Quitar esta persona',
        tr_f_who_hint: 'Solo personas que ya tienen Umbral. Les llega un aviso en la app y deciden si lo aceptan. No se manda ningún mensaje ni correo.', tr_f_next: 'Siguiente: secciones', tr_f_back: 'Atrás', tr_f_save: 'Guardar el plan', tr_f_saving: 'Guardando…', tr_f_cancel: 'Cancelar', tr_f_send: 'Invitar',
        tr_f_sec: 'Sección {n}', tr_f_sec_title: 'Nombre de la sección (opcional)', tr_f_sec_title_ph: 'Ej. Teoría', tr_f_dep: 'Depende de', tr_f_dep_none: 'Ninguna', tr_f_dep_sec: 'Sección {n}', tr_f_dep_act: 'Actividad {n}: {t}', tr_f_dep_hint: 'Una actividad (o sección) que depende de otra no se abre hasta que la otra quede aprobada.', tr_f_add_sec: '＋ Otra sección', tr_f_rm_sec: 'Quitar esta sección',
        tr_f_act: 'Actividad {n}', tr_f_act_title: 'Qué hay que hacer (título)', tr_f_act_title_ph: 'Ej. Leer el manual de operaciones', tr_f_act_descr: 'Instrucciones (opcional)', tr_f_act_url: 'Liga del material (opcional)', tr_f_act_due: 'Fecha límite (opcional)', tr_f_add_item: '＋ Otra actividad', tr_f_rm_item: 'Quitar esta actividad',
        tr_f_resp: 'Responsables', tr_f_resp_hint: 'Sin elegir: todas las personas del plan. Cada responsable entrega lo suyo.', tr_f_entrega: 'Entrega', tr_f_eval: 'Evaluación', tr_f_soon: 'Próximamente', tr_f_eval_none: 'Sin evaluación', tr_f_eval_test: 'Prueba precargada', tr_f_eval_review: 'Revisión de una persona', tr_f_eval_review_off: 'La revisión necesita a otra persona en el plan: agrégala en el paso 1.',
        tr_f_min: 'Mínimo para aprobar (0 a 100)', tr_f_attempts: 'Intentos (1 a 5)', tr_f_onfail: 'Si no aprueba', tr_f_onfail_retry: 'Repite la prueba', tr_f_onfail_fail: 'Queda no aprobada', tr_f_test_n: '{n} preguntas', tr_f_test_n1: '1 pregunta', tr_f_test_none: 'Aún sin preguntas', tr_f_test_edit: 'Editar la prueba', tr_f_test_make: 'Armar la prueba',
        tr_f_test_h: 'Armar la prueba', tr_f_test_for: 'Actividad {n}: {t}', tr_f_q: 'Pregunta {n} de {m}', tr_f_q_text: 'Pregunta', tr_f_q_opt: 'Opción {n}', tr_f_q_correct: 'Correcta', tr_f_q_add: '＋ Otra pregunta', tr_f_q_rm: 'Quitar esta pregunta', tr_f_opt_add: '＋ Otra opción', tr_f_opt_rm: 'Quitar esta opción', tr_f_test_note: 'Las respuestas correctas solo las ves tú. Se califica sola, de 0 a 100.', tr_f_test_save: 'Guardar la prueba',
        tr_res_h: 'Plan guardado', tr_res_h_people: 'Listo', tr_res_invited: '{who}: invitación enviada. Te avisamos en la campana cuando responda.', tr_res_self: 'Para ti: ya está en «Para mí».', tr_res_no_account: '{who}: aún no tiene Umbral. No se guardó nada de esa persona; cuando se haga su cuenta, vuelve a invitarla.',
        tr_res_declined: '{who}: no aceptó.', tr_res_busy: '{who}: ahora no se le pudo invitar; inténtalo más tarde.', tr_res_dup: '{who}: ya estaba en el plan.', tr_res_ok: 'Entendido',
        tr_who_tail: 'persona ••{t}', tr_close_ask: '¿Cerrar este plan? Deja de verse para todas las personas y no se puede deshacer.', tr_close_yes: 'Sí, cerrar el plan', tr_rm_ask: '¿Quitar a esta persona del plan?', tr_rm_yes: 'Sí, quitarla', tr_keep: 'No, dejarlo', tr_cancel: 'Cancelar',
        tr_leave_ask: '¿Salir sin guardar el plan? Lo que escribiste se pierde.', tr_leave_yes: 'Sí, salir', tr_leave_keep: 'Seguir armándolo',
        tr_biz_title: 'De mi negocio',
        tr_biz_card_none: 'Si tu negocio te asigna capacitaciones, también las puedes ver aquí. Pídele un código y vincúlalo.',
        tr_biz_card_short: 'Pídele un código a tu negocio',
        tr_biz_card_1: 'Tienes 1 negocio vinculado.',
        tr_biz_card_n: 'Tienes {n} negocios vinculados.',
        tr_biz_open: 'Abrir',
        tr_biz_empty_h: 'No tienes negocios vinculados',
        tr_biz_empty_p: 'En la Web o en la App de tu negocio, entra a Capacitación › Mis capacitaciones y toca «Generar código». Escríbelo aquí: dura 15 minutos y sirve una sola vez.',
        tr_biz_privacy: 'Tu negocio no ve tu biblioteca, tus planes ni tus certificados de Umbral.',
        tr_biz_link: 'Vincular con mi negocio',
        tr_biz_link_more: 'Vincular otro negocio',
        tr_biz_since: 'Vinculado desde el {d}',
        tr_biz_unlink: 'Desvincular',
        tr_biz_none_assigned: 'Tu negocio no te ha asignado capacitaciones.',
        tr_biz_off: 'Tu negocio no tiene abierta la Capacitación por ahora.',
        tr_biz_notperson: 'Tu cuenta del negocio no tiene ficha de personal, así que no hay capacitaciones que mostrar.',
        tr_biz_gone: 'Esta vinculación ya no funciona (la cuenta de tu negocio se dio de baja). Puedes quitarla.',
        tr_biz_readonly: 'Tu negocio no te deja marcar avances desde aquí. Puedes ver tus capacitaciones y abrir el material.',
        tr_biz_start: 'Empezar',
        tr_biz_finish: 'Ya la terminé',
        tr_biz_undo: 'Deshacer',
        tr_biz_mat: 'Abrir material',
        tr_biz_st_pend: 'Pendiente',
        tr_biz_st_curso: 'En curso',
        tr_biz_st_ok: 'Hecha',
        tr_biz_st_venc: 'Vencida',
        tr_biz_form_h: 'Vincular con mi negocio',
        tr_biz_form_p: 'Escribe el código que generaste en la Web o en la App de tu negocio (Capacitación › Mis capacitaciones).',
        tr_biz_code: 'Código',
        tr_biz_check: 'Revisar código',
        tr_biz_consent_h: 'Vas a vincularte con {biz}',
        tr_biz_consent_p: 'Tu negocio podrá ver tu avance en las capacitaciones que él te asignó. Tu biblioteca, tus planes y tus certificados de Umbral NO se comparten. Puedes desvincular cuando quieras.',
        tr_biz_consent_chk: 'Entiendo y acepto',
        tr_biz_do: 'Vincular',
        tr_biz_back: 'Cambiar código',
        tr_biz_unlink_ask: '¿Desvincular este negocio? Dejarás de ver aquí sus capacitaciones; tu negocio conserva las suyas. Podrás vincular de nuevo con otro código.',
        tr_biz_unlink_yes: 'Sí, desvincular',
        tr_biz_linked: 'Vinculado con {biz}',
        tr_biz_unlinked: 'Desvinculado',
        tr_biz_needs_signal: 'Para vincular o marcar avances necesitas señal.',
        tr_recv_biz: 'Tu negocio te dejó capacitaciones en Umbral.',
        tr_e_CODE_INVALID: 'Ese código no sirve: está mal escrito, ya venció o ya se usó. Pide uno nuevo en tu negocio.',
        tr_e_CONSENT_NEEDED: 'Para vincular tienes que aceptar el aviso.',
        tr_e_TOO_MANY_LINKS: 'Ya tienes el máximo de negocios vinculados. Desvincula alguno para agregar otro.',
        tr_e_ALREADY_LINKED_HERE: 'Ya estás vinculado con ese negocio. Desvincúlalo primero si quieres usar otra cuenta.',
        tr_e_LINK_GONE: 'Esa vinculación ya no funciona. Puedes quitarla.',
        tr_e_TRN_FORBIDDEN: 'Tu negocio no te permite hacer eso desde aquí.',
        tr_e_TRN_NOT_FOUND: 'Esa capacitación ya no está o ya cambió. Se actualizó la pantalla.',
        tr_e_TRN_NO_MATERIAL: 'Esta capacitación no tiene material.',
        tr_e_TRN_MATERIAL_UNKNOWN: 'Ese material ya no está disponible.',
        tr_e_TRN_MATERIAL_OFF: 'El material no está disponible por ahora. Inténtalo más tarde.',
        tr_data_title: 'Mis datos de Capacitación', tr_data_hint: 'Tus planes, tu avance y tus calificaciones son solo tuyos y de quien armó el plan. Nadie de SGN ni de ningún negocio los lee.', tr_data_yo: 'Tienes datos de Capacitación guardados. Puedes descargarlos o borrarlos.', tr_dl: 'Descargar mis datos', tr_dl_done: 'Se descargó tu archivo.',
        tr_del_data: 'Borrar mis datos de Capacitación', tr_del_data_ask: 'Se borran tus planes, lo que recibiste, tu avance, tus calificaciones y tus vinculaciones con negocios. Pide tu PIN y no se puede deshacer.', tr_del_data_btn: 'Borrar todo', tr_del_data_done: 'Se borraron tus datos de Capacitación.',
        tr_toast_accepted: 'Aceptaste el plan.', tr_toast_declined: 'Listo, no se aceptó.', tr_toast_blocked: 'Listo. Esa persona ya no te puede mandar planes.', tr_toast_closed: 'Plan cerrado.', tr_toast_removed: 'Persona quitada.', tr_toast_saved: 'Guardado.', tr_toast_sent: 'Entregado.', tr_toast_main: 'Ahora este es tu objetivo.', tr_toast_unmain: 'Ya no es tu objetivo marcado.',
        ac_n_training: 'Capacitación', ac_n_training_h: 'Cuando alguien te da un plan, o acepta, entrega o te califica.',
        n_tr_invite: '{who} te dio el plan «{plan}». Ábrelo para aceptarlo o no.', n_tr_accepted: '{who} aceptó tu plan «{plan}».', n_tr_completed: '{who} terminó tu plan «{plan}».', n_tr_submitted: '{who} entregó algo de tu plan «{plan}» para que lo califiques.', n_tr_graded: '{who} calificó tu entrega del plan «{plan}».', n_tr_returned: '{who} te pidió corregir tu entrega del plan «{plan}».', n_tr_bell: 'Capacitación', n_tr_someone: 'Alguien',
        tr_e_NAME: 'Escribe el objetivo del plan (hasta 80 letras).', tr_e_NOTE: 'La descripción es muy larga (hasta 600 letras).', tr_e_KIND: 'Elige la clase de plan.', tr_e_AREA: 'Elige si es personal o laboral.', tr_e_MODE: 'Elige el tipo de plan.', tr_e_MODE_LIMIT: 'Ese tipo de plan no admite tantas personas (individual: 1, pareja: 2).',
        tr_e_ITEMS: 'Agrega al menos una sección con una actividad.', tr_e_TOO_MANY_SECTIONS: 'Un plan puede tener hasta 10 secciones.', tr_e_SECTION_TITLE: 'El nombre de una sección es muy largo (hasta 60 letras).', tr_e_SECTION_DEP: 'Una sección solo puede depender de una anterior.', tr_e_SECTION_EMPTY: 'Cada sección necesita al menos una actividad.',
        tr_e_TOO_MANY_ITEMS: 'Un plan puede tener hasta 30 actividades.', tr_e_ITEM_TITLE: 'Cada actividad necesita un título (hasta 80 letras).', tr_e_ITEM_DESCR: 'Las instrucciones de una actividad son muy largas (hasta 600 letras).', tr_e_ITEM_URL: 'Una liga no es válida. Debe empezar con https://.', tr_e_ITEM_DUE: 'Una fecha límite no es válida.',
        tr_e_ITEM_ENTREGA: 'Revisa el tipo de entrega de una actividad.', tr_e_ITEM_EVAL: 'Revisa la evaluación de una actividad.', tr_e_ITEM_PASS: 'El mínimo para aprobar va de 0 a 100.', tr_e_ITEM_ATTEMPTS: 'Los intentos van de 1 a 5.', tr_e_ITEM_ONFAIL: 'Revisa qué pasa si no aprueba.',
        tr_e_ITEM_DEP: 'Una actividad solo puede depender de una anterior.', tr_e_ITEM_RESP: 'Revisa los responsables de una actividad.', tr_e_REVIEW_SELF: 'En una revisión, quien califica eres tú: no puedes ser también responsable de esa actividad.', tr_e_REVIEW_NEEDS_OTHER: 'Una revisión necesita a otra persona en el plan. En un plan solo para ti usa pruebas o actividades sin evaluación.',
        tr_e_TEST_QUESTIONS: 'Una prueba necesita al menos una pregunta.', tr_e_TOO_MANY_QUESTIONS: 'Una prueba puede tener hasta 30 preguntas.', tr_e_Q_TEXT: 'Cada pregunta necesita su texto (hasta 200 letras).', tr_e_Q_OPTIONS: 'Cada pregunta lleva de 2 a 5 opciones con texto (hasta 100 letras).', tr_e_Q_CORRECT: 'Marca la opción correcta de cada pregunta.',
        tr_e_PEOPLE: 'Revisa las personas del plan.', tr_e_TOO_MANY_PEOPLE: 'Un plan puede tener hasta 20 personas.', tr_e_PHONE: 'Revisa el celular: debe tener 10 números.', tr_e_ALIAS: 'El nombre de la persona es muy largo (hasta 40 letras).', tr_e_NO_ONE: 'Elige quién participa: tú o alguna persona.',
        tr_e_TOO_MANY_PLANS: 'Ya tienes muchos planes abiertos. Cierra alguno para armar otro.', tr_e_NOT_FOUND: 'Eso ya no existe o ya cambió. Se actualizó la pantalla.', tr_e_NOT_YOURS: 'Esa actividad es de otra persona del plan.', tr_e_TRAIN_OFF: 'Capacitación no está disponible para ti por ahora.', tr_e_ITEM_LOCKED: 'Esa actividad aún está bloqueada: falta terminar de la que depende.',
        tr_e_ALREADY: 'Eso ya se hizo.', tr_e_NO_ATTEMPTS: 'Ya no quedan intentos.', tr_e_CANNOT_UNDO: 'Una actividad aprobada con prueba o revisión no se puede quitar.', tr_e_NOT_SUBMITTED: 'Esa entrega ya no está esperando calificación.', tr_e_NEEDS_ENTREGA: 'Esa actividad pide una entrega: úsala para terminarla.', tr_e_USE_TEST: 'Esa actividad se termina con la prueba.', tr_e_NO_ENTREGA: 'Esa actividad no pide entrega.',
        tr_e_ENTREGA_URL: 'La liga de tu entrega no es válida. Debe empezar con https://.', tr_e_ENTREGA_TEXT: 'Escribe tu entrega (hasta 2000 letras).', tr_e_GRADE: 'La calificación va de 0 a 100.', tr_e_NOTE: 'El comentario es muy largo (hasta 500 letras).', tr_e_CHOICE: 'Esa opción no existe.', tr_e_NO_QUESTIONS: 'Esta prueba aún no tiene preguntas.', tr_e_NOT_TEST: 'Esa actividad no tiene prueba.',
        tr_e_ACTION: 'Esa respuesta no es válida.',
        tr_e_RATE_LIMIT: 'Hiciste muchas acciones en poco tiempo. Espera un rato e inténtalo otra vez.', tr_e_PIN: 'Escribe tu PIN (de 4 a 6 números).', tr_e_BAD_CREDENTIALS: 'El PIN no es correcto.', tr_e_LOCKED: 'Demasiados intentos. Espera unos minutos.', tr_e_NOTHING: 'No hay nada que guardar.',
        tr_navCerts: 'Certificados', tr_navCertsAria: 'Ir a tus certificados', tr_certs_title: 'Mis certificados', tr_certs_empty: 'Aún no tienes certificados. Cuando termines una sección que lleve certificado, podrás firmarlo con el dedo y aparecerá aquí.', tr_certs_empty_f: 'No hay certificados en este filtro.', tr_cl_issued: 'Emitido el {d}',
        tr_ready_h: 'Listos para firmar', tr_sig_h: 'Mi firma', tr_sig_none: 'Aún no guardas tu firma. La necesitas para dar certificados a otras personas.', tr_sig_have: 'Esta es tu firma guardada. Solo tú la ves aquí; va en los certificados de los planes que armes para otras personas.', tr_sig_draw: 'Dibujar mi firma', tr_sig_change: 'Cambiar mi firma', tr_sig_del: 'Borrar mi firma', tr_sig_img: 'Tu firma guardada',
        tr_sigdel_ask: '¿Borrar tu firma guardada? Los certificados que ya se emitieron no cambian.', tr_sigdel_yes: 'Sí, borrarla', tr_sigdel_done: 'Tu firma se borró.',
        tr_pad_aria: 'Recuadro para dibujar la firma con el dedo', tr_pad_hint: 'Dibuja tu firma con el dedo dentro del recuadro.', tr_pad_clear: 'Borrar y empezar de nuevo',
        tr_mysig_title: 'Mi firma', tr_mysig_hint: 'Tu firma se guarda en tu cuenta y solo tú la ves. Se copia a los certificados de los planes que armes para otras personas. Es un dibujo hecho en la pantalla, no una firma electrónica avanzada.', tr_mysig_cur: 'Tu firma actual', tr_mysig_save: 'Guardar mi firma', tr_mysig_saving: 'Guardando…', tr_mysig_saved: 'Tu firma se guardó.',
        tr_cc_issuer: 'Umbral · Capacitación', tr_cc_title: 'Certificado de capacitación', tr_cc_to: 'Se otorga a', tr_cc_done: 'por terminar la sección', tr_cc_of: 'del plan', tr_cc_grade: 'Calificación de la sección: {g} de 100', tr_cc_nograde: 'Sin calificación', tr_cc_trainer: 'Quien da la capacitación', tr_cc_person: 'Quien la tomó', tr_cc_only: 'Firma de quien tomó la capacitación', tr_cc_folio: 'Folio', tr_cc_scan: 'Escanea el QR para verificar', tr_cc_legal: 'Constancia sin valor oficial. [POR CONFIRMAR con el abogado]', tr_cc_qr: 'Código QR para verificar el certificado',
        tr_cert_pdf: 'Descargar PDF', tr_cert_share: 'Compartir', tr_cert_verify: 'Abrir la verificación', tr_cert_del: 'Borrar certificado', tr_cert_del_ask: '¿Borrar este certificado? Se borra de tu cuenta y su liga de verificación deja de funcionar. No se puede deshacer.', tr_cert_del_yes: 'Sí, borrarlo', tr_cert_deleted: 'El certificado se borró.', tr_cert_pdf_done: 'El PDF se descargó.', tr_cert_copied: 'La liga de verificación se copió.', tr_cert_copy_err: 'No se pudo compartir ni copiar la liga.', tr_cert_share_title: 'Certificado de capacitación', tr_cert_share_text: 'Mi certificado: {sec} · {plan}',
        tr_sn_title: 'Firmar certificado', tr_sn_done: '¡Terminaste la sección!', tr_sn_intro: 'Firma con el dedo para emitir tu certificado.', tr_sn_trainer_h: 'Firma de quien da la capacitación', tr_sn_trainer_nosig: 'Esta sección no trae la firma de quien da la capacitación; el certificado llevará solo su nombre.', tr_sn_self: 'Tú armaste este plan: el certificado lleva solo tu firma.', tr_sn_yours: 'Tu firma', tr_sn_legal: 'Tu firma es un dibujo en la pantalla: no es una firma electrónica avanzada. Se guarda con el certificado en tu cuenta. Quien verifique el certificado ve tu nombre, nunca tu firma. [POR CONFIRMAR con el abogado]', tr_sn_go: 'Firmar y emitir mi certificado', tr_sn_busy: 'Emitiendo…', tr_sn_issued: 'Tu certificado quedó emitido.',
        tr_pv_cert_pending: 'Con certificado al terminar la sección', tr_pv_cert_ready: '¡Terminaste la sección! Ya puedes firmar tu certificado.', tr_pv_cert_sign: 'Firmar mi certificado', tr_pv_cert_issued: 'Certificado emitido', tr_pv_cert_view: 'Ver certificado',
        tr_f_cert: 'Certificado de la sección', tr_f_cert_yes: 'Sí', tr_f_cert_no: 'No', tr_f_cert_hint: 'Al terminar la sección, cada persona firma con el dedo y recibe su certificado con tu firma y la suya.', tr_f_tsig_h: 'Tu firma para los certificados', tr_f_tsig_need: 'Para dar certificados a otras personas necesitas tu firma guardada. Dibújala una vez: irá en los certificados de este plan.', tr_f_tsig_have: 'Esta firma irá en los certificados de este plan.', tr_f_tsig_solo: 'Este plan es solo para ti: tu certificado llevará solo tu firma.',
        tr_op_cert: 'Certificado de la sección', tr_op_cert_nosig: 'Falta tu firma en este certificado.', tr_op_cert_who: 'Certificado emitido', tr_op_cert_wait: 'Aún no', tr_op_cert_on: 'Se activó el certificado de la sección.', tr_op_cert_off: 'Se quitó el certificado de la sección.',
        tr_e_SIGNATURE_NEEDED: 'Para dar certificados a otras personas, primero guarda tu firma.', tr_e_NOT_DONE: 'Aún no terminas todas las actividades de esa sección.', tr_e_SIG_FORMAT: 'No se pudo leer tu firma. Dibújala otra vez.', tr_e_SIG_SIZE: 'La firma quedó muy grande o muy chica. Dibújala otra vez.', tr_e_SIG_EMPTY: 'No se ve tu firma. Dibújala otra vez con el dedo.', tr_e_SECTION_CERT: 'No se pudo cambiar el certificado de la sección.',
        n_tr_sign: 'Ya puedes firmar tu certificado de «{section}» del plan «{plan}».',
        tr_navFiles: 'Biblioteca', tr_fl_title: 'Mi biblioteca', tr_fl_usage: 'Usas {used} de {quota}', tr_fl_limit: 'Cada archivo puede pesar hasta {max}.', tr_fl_upload: 'Subir archivo', tr_fl_uploading: 'Subiendo «{name}»…', tr_fl_uploaded: 'Archivo subido.', tr_fl_offline: 'Sin internet: subir y ver archivos necesita señal.',
        tr_fl_soon_h: 'Próximamente', tr_fl_soon: 'Subir archivos y videos estará disponible pronto. Por ahora usa una liga o un texto.', tr_fl_closed: 'Tu biblioteca es parte del servicio de Capacitación. Pruébalo o contrátalo en Servicios para guardar tus videos, documentos e imágenes.',
        tr_fl_empty: 'Aún no tienes archivos. Sube un video, un documento o una imagen para usarlos en tus planes y certificados.', tr_fl_empty_f: 'Ningún archivo coincide con lo que buscas.', tr_fl_search: 'Buscar por nombre', tr_fl_folders: 'Carpetas',
        tr_fld_all: 'Todo', tr_fld_videos: 'Videos', tr_fld_docs: 'Documentos', tr_fld_images: 'Imágenes', tr_fld_other: 'Otros',
        tr_fl_view: 'Ver', tr_fl_dl: 'Descargar', tr_fl_edit: 'Cambiar', tr_fl_del: 'Borrar', tr_fl_use_mat: 'Material de actividades: {n}', tr_fl_use_ent: 'Entregado', tr_fl_use_cert: 'Es un certificado',
        tr_fl_priv: 'Solo tú ves tu biblioteca. Quien arma un plan solo ve lo que tú entregas en sus actividades; nadie más.', tr_fl_edit_h: 'Cambiar archivo', tr_fl_name: 'Nombre', tr_fl_saved: 'Listo.', tr_fl_deleted: 'Archivo borrado.',
        tr_fl_del_ask: '¿Borrar «{name}»?', tr_fl_del_mat: 'También se quita del material de {n} actividad(es).', tr_fl_del_cert: 'También se quita de «Mis certificados».', tr_fl_del_ent: 'Está entregado en una actividad: si ya lo calificaron, la actividad se queda sin archivo; si espera calificación, todavía no se puede borrar.', tr_fl_del_yes: 'Sí, borrar',
        tr_fl_close: 'Cerrar', tr_fl_open_tab: 'Abrir en otra pestaña', tr_fl_nopreview: 'Este tipo de archivo no se ve aquí; descárgalo para abrirlo.', tr_fl_download: 'Descargar',
        tr_pick_h_ent: 'Elige un archivo de tu biblioteca', tr_pick_h_mat: 'Material de la actividad', tr_pick_h_ext: 'Elige el archivo del certificado', tr_pick_max: 'Hasta {n} archivos por actividad.', tr_pick_empty: 'No tienes archivos de este tipo en tu biblioteca.', tr_pick_empty_v: 'No tienes videos en tu biblioteca.', tr_pick_up: 'Subir uno nuevo', tr_pick_done: 'Listo',
        tr_ent_soon: 'Subir archivos todavía no está disponible. Avísale a quien armó el plan.', tr_ent_none_f: 'Aún no elegiste ningún archivo.', tr_ent_none_v: 'Aún no elegiste ningún video.', tr_ent_up_f: 'Subir archivo', tr_ent_up_v: 'Subir video', tr_ent_pick: 'Elegir de mi biblioteca', tr_ent_clear: 'Quitar el archivo elegido', tr_ent_hint: 'Hasta {max}. Solo lo ven quien califica y tú.', tr_ent_noeval: 'Con «Sin evaluación» nadie más verá el archivo: solo quien lo entrega. Elige «Revisión de una persona» si quieres verlo.',
        tr_f_material: 'Material de apoyo', tr_f_material_add: 'Agregar archivo', tr_f_material_hint: 'Lo ven solo las personas que responden de esta actividad.', tr_matf_rm_aria: 'Quitar {n}',
        tr_pick_h_plan: 'Material de todo el plan', tr_pick_max_plan: 'Hasta {n} archivos para todo el plan.', tr_f_planmat: 'Material de todo el plan', tr_f_planmat_add: 'Agregar archivo', tr_f_planmat_hint: 'Lo ven todas las personas del plan, desde cualquier actividad. Cada actividad puede tener además su propio material.',
        tr_pv_planmat: 'Material del plan', tr_pv_planmat_note: 'Es para todo el plan: lo puedes abrir desde cualquier actividad.', tr_op_planmat: 'Material de todo el plan',
        tr_fl_space: 'Mi espacio', tr_fl_of: 'de {quota}', tr_fl_ring_aria: 'Usas {used} de {quota}, {pct}.', tr_fl_nearly: 'Casi lleno', tr_fl_full: 'Lleno', tr_fl_none: 'Aún no subes nada.', tr_fl_row_aria: '{name}: {n} archivos, {size}', tr_fl_row_aria1: '{name}: {n} archivo, {size}', tr_fl_showing: 'Mostrando solo {f}', tr_fl_unfilter: 'Quitar filtro',
        tr_lk_use: 'Usar en…', tr_lk_h: '¿Con qué capacitación tiene que ver?', tr_lk_h2: 'Usar este archivo en…', tr_lk_sub: 'Marca todo un plan o solo algunas actividades. Solo lo verán las personas que participan en lo que marques.',
        tr_lk_whole: 'Todo el plan · {n} actividades', tr_lk_whole1: 'Todo el plan · 1 actividad', tr_lk_whole_note: 'Todas las actividades del plan lo verán.', tr_lk_pick: 'Elegir actividades', tr_lk_hide: 'Ocultar actividades',
        tr_lk_item_full: 'Ya tiene {n} archivos de material', tr_lk_plan_full: 'Ya tiene {n} archivos para todo el plan', tr_lk_closed: 'Plan cerrado', tr_lk_closed_why: 'Ya no se puede cambiar.', tr_lk_closed_tag: '(plan cerrado)',
        tr_lk_none: 'Aún no armas capacitaciones. Cuando armes un plan, aquí podrás ligarle tus archivos.', tr_lk_noload: 'No se pudieron cargar tus planes. Revisa tu señal y vuelve a intentar.',
        tr_lk_p1: '1 plan completo', tr_lk_pn: '{n} planes completos', tr_lk_a1: '1 actividad', tr_lk_an: '{n} actividades', tr_lk_sum: 'Elegiste: {x}', tr_lk_sum0: 'Por ahora no está ligado a ninguna capacitación.',
        tr_lk_save: 'Guardar', tr_lk_saving: 'Guardando…', tr_lk_later: 'Ahora no', tr_lk_saved: 'Listo: quedó guardado.',
        tr_lk_used1: 'Usado en 1 lugar', tr_lk_used: 'Usado en {n} lugares', tr_lk_u_plan: 'Todo el plan «{p}»', tr_lk_u_item: 'Actividad {n} «{t}» · Plan «{p}»', tr_fl_del_plan: 'También se quita del material de {n} plan(es) completo(s).',
        tr_e_LINK_CAP_ITEM: 'La actividad {n} «{t}» ya tiene {max} archivos de material. Quita uno o elige otra.', tr_e_LINK_CAP_PLAN: 'El plan «{p}» ya tiene {max} archivos para todo el plan. Quita uno o elige otro.', tr_e_LINK_CAP: 'Ahí ya no caben más archivos.', tr_e_LINK_CLOSED: 'Ese plan ya está cerrado: no se puede cambiar.', tr_e_LINK_BAD: 'Revisa lo que elegiste e inténtalo de nuevo.',
        tr_x_h: 'De otras instituciones', tr_x_hint: 'Son certificados que te dieron otras instituciones. Umbral no los verifica: se guardan como «Sin verificar».', tr_x_unverified: 'Sin verificar', tr_x_add: 'Agregar certificado de otra institución', tr_x_new_h: 'Nuevo certificado', tr_x_edit_h: 'Cambiar certificado',
        tr_x_name: 'Nombre del certificado', tr_x_inst: 'Institución', tr_x_date: 'Fecha en que te lo dieron', tr_x_until: 'Vigente hasta (opcional)', tr_x_file: 'Archivo del certificado', tr_x_nofile: 'Aún no elegiste el archivo.', tr_x_up: 'Subir archivo', tr_x_save: 'Guardar', tr_x_saving: 'Guardando…', tr_x_saved: 'Certificado guardado.', tr_x_deleted: 'Certificado quitado.',
        tr_x_issued: 'Fecha: {d}', tr_x_valid: 'Vigente hasta {d}', tr_x_expired: 'Venció el {d}', tr_x_view: 'Ver archivo', tr_x_del_ask: '¿Quitar este certificado de «Mis certificados»? El archivo se queda en tu biblioteca.', tr_x_del_yes: 'Sí, quitar',
        tr_e_FILE_TYPE: 'Ese tipo de archivo no se acepta. Usa PDF, imágenes (JPG, PNG, WebP, HEIC), Word, Excel, PowerPoint, video (MP4, MOV, WebM) o audio (MP3, M4A).', tr_e_FILE_TOO_BIG: 'El archivo pesa demasiado. El máximo es {mb} MB.', tr_e_FILE_EMPTY: 'El archivo está vacío.', tr_e_QUOTA: 'No cabe: ya usas {used} de {quota}. Borra algo de tu biblioteca.',
        tr_e_TOO_MANY_FILES: 'Ya llegaste al máximo de archivos. Borra alguno para subir más.', tr_e_FILES_OFF: 'Subir archivos todavía no está disponible.', tr_e_FILE_SIZE: 'El archivo no llegó completo. Intenta de nuevo.', tr_e_FILE_MISSING: 'No se pudo subir el archivo. Intenta de nuevo.', tr_e_UPLOAD_FAILED: 'No se pudo subir el archivo. Revisa tu señal e intenta de nuevo.',
        tr_e_FILE_NAME: 'Escribe un nombre.', tr_e_FILE_AREA: 'Elige Personal o Laboral.', tr_e_IN_USE: 'Ese archivo está entregado y espera su calificación; todavía no se puede borrar.', tr_e_MATERIAL_FILE: 'Revisa el material: solo se pueden adjuntar hasta 5 archivos tuyos y que ya estén subidos.',
        tr_e_ENTREGA_FILE: 'Elige el archivo de tu entrega.', tr_e_ENTREGA_FILE_KIND: 'Esa actividad pide otro tipo de archivo (documento o video).', tr_e_EXT_NAME: 'Escribe el nombre del certificado.', tr_e_EXT_INSTITUTION: 'Escribe la institución.', tr_e_EXT_DATE: 'Pon la fecha en que te lo dieron.',
        tr_e_EXT_VALID: 'La vigencia no puede ser antes de la fecha del certificado.', tr_e_EXT_FILE: 'Elige el archivo del certificado.', tr_e_TOO_MANY_EXT: 'Ya tienes el máximo de certificados de otras instituciones.',
    },
    en: {
        tr_title: 'Training', tr_tile_sub: 'Your goal, your plans and your progress', tr_navUmbral: 'Umbral', tr_navUmbralAria: 'Back to Umbral, the main menu', tr_navMine: 'For me', tr_navAssigned: 'I assigned',
        tr_recv_inv: 'You were given a training plan. Open it to accept it or not.', tr_recv_inv_n: 'You have {n} invitations to training plans. Open them to accept them or not.', tr_recv_plans: 'You have trainings to do.', tr_recv_open: 'Open',
        tr_loading: 'Loading…', tr_offline: 'No internet: you see the last thing loaded. Making plans, handing in work and taking tests needs a signal.', tr_retry: 'Retry', tr_back: 'Back', tr_back_aria: 'Go back to the previous screen',
        tr_inv_h: 'You were given a plan', tr_inv_from: '{who} gave you the plan “{plan}”', tr_inv_n1: '1 activity', tr_inv_n: '{n} activities', tr_accept: 'Accept', tr_decline: 'Not now', tr_block: 'Not now, and no more plans from this person',
        tr_inv_note: 'If you accept, the person who gave it to you will see how you are doing and your grades in this plan. If not, they will only know you did not accept it.',
        tr_kpi_all: 'All', tr_kpi_pending: 'Pending', tr_kpi_done: 'Finished', tr_kpi_aria: 'Your plans: filter the list',
        tr_goal_h: 'MY GOAL', tr_goal_none: 'You have no goal yet. Make a plan or accept one and your progress will show here.', tr_goal_line: '{done} of {total} activities', tr_goal_grade: 'Grade {g}', tr_goal_nograde: 'No grade yet', tr_goal_open: 'Open my goal', tr_goal_aria: 'Your goal {name}: {pct} percent',
        tr_area_all: 'All', tr_area_personal: 'Personal', tr_area_work: 'Work', tr_area_aria: 'Growth: personal or work',
        tr_adv_h: 'My progress', tr_adv_all: 'See all', tr_ring_grade: 'My grade', tr_ring_courses: 'My trainings', tr_ring_of: 'out of 100', tr_ring_plans: '{done} of {all}', tr_ring_nograde: 'no grade',
        tr_plans_h: 'My plans', tr_plans_empty_f: 'There are no plans in this list.', tr_mine_empty: 'You have no plans yet. Make one for yourself or wait for someone to give you one.', tr_mine_empty_closed: 'You have no plans yet. When someone gives you a plan and you accept it, it will show up here.',
        tr_pc_acts: '{done} of {total} activities', tr_pc_grade: 'Grade {g}', tr_pc_nograde: 'no grade', tr_pc_done: 'Finished', tr_pc_progress: 'In progress', tr_pc_new: 'Not started', tr_plan_self: 'Your own plan', tr_plan_from: 'From {who}', tr_pc_noacts: 'No activities of yours',
        tr_kind_promotion: 'Promotion', tr_kind_induction: 'Induction', tr_kind_certification: 'Certification', tr_kind_development: 'Development', tr_kind_other: 'Other', tr_mode_individual: 'Individual', tr_mode_pair: 'Pair', tr_mode_team: 'Team', tr_mode_several: 'Several',
        tr_av_title: 'My progress', tr_av_goal: 'My goal', tr_sec_n: 'Section {n}', tr_sec_nt: 'Section {n} · {t}', tr_av_vs: 'My grade vs my trainings', tr_av_avg: 'average grade', tr_av_avg_sub: 'in {n} of {m} plans (the others have no grade yet)', tr_av_lg_av: 'Progress', tr_av_lg_gr: 'Grade', tr_av_lg_min: 'Passing mark',
        tr_av_nograde: 'No grade', tr_av_months: 'Finished per month', tr_av_6m: 'last 6 months', tr_av_area: 'Personal and work', tr_av_lg_done: 'Finished', tr_av_lg_pend: 'Pending', tr_av_next: 'Coming up', tr_av_next_none: 'You have no due dates for now.',
        tr_av_in_days: 'in {n} days', tr_av_tomorrow: 'tomorrow', tr_av_today: 'today', tr_av_late: 'overdue by {n} days', tr_av_late1: 'overdue since yesterday', tr_av_empty: 'There is nothing to chart yet. When you accept or make a plan, your progress will show here.', tr_av_goal_sections: 'Progress by section',
        tr_pv_desc: 'DESCRIPTION', tr_pv_others: 'With {n} more people', tr_pv_others1: 'With 1 more person', tr_pv_others_note: 'Each person hands in their own work and sees only their own.', tr_pv_main: 'Make it my goal', tr_pv_ismain: 'It is my goal', tr_pv_unmain: 'Remove as my goal',
        tr_pv_grade: 'Grade so far: {g}', tr_pv_due: 'Due: {d}', tr_pv_dep: 'Depends on #{n}', tr_pv_depsec: 'Depends on section {n}', tr_pv_other: 'Someone else’s', tr_pv_noacts: 'You have no activities in this plan.', tr_pv_finished: 'You finished this plan.', tr_pv_sec_done: '{done} of {total}',
        tr_pv_ent: 'Hand-in: {e}', tr_pv_eval: 'Evaluation: {e}', tr_ent_none: 'no hand-in', tr_ent_link: 'link', tr_ent_text: 'text', tr_ent_file: 'file', tr_ent_video: 'video', tr_ev_none: 'no evaluation', tr_ev_test: 'test', tr_ev_review: 'review',
        tr_st_pending: 'To do', tr_st_started: 'In progress', tr_st_submitted: 'In review', tr_st_returned: 'To fix', tr_st_done: 'Approved', tr_st_failed: 'Not approved', tr_st_graded: 'Graded · {g}', tr_st_locked: 'Locked',
        tr_open_mat: 'Open the material', tr_start: 'Start', tr_finish: 'I finished it', tr_undo: 'Remove “finished”', tr_due: 'Due: {d}', tr_late: 'Overdue', tr_done_on: 'Finished on {d}',
        tr_ac_title: 'Activity {n}', tr_ac_where: '{s} · Plan “{p}”', tr_ac_what: 'WHAT TO DO', tr_ac_material: 'MATERIAL', tr_ac_entrega: 'YOUR HAND-IN', tr_ac_eval: 'EVALUATION', tr_ac_locked: 'This activity opens when you finish activity {n}.', tr_ac_locked_sec: 'This activity opens when you finish section {n}.',
        tr_ac_url: 'Paste the link of your hand-in (https://…)', tr_ac_text: 'Write your hand-in', tr_ac_send: 'Hand in', tr_ac_sending: 'Handing in…', tr_ac_sent: 'You already handed it in. It is waiting to be graded.', tr_ac_yours: 'What you handed in', tr_ac_fix: 'You were asked to fix it: {note}', tr_ac_fix0: 'You were asked to fix your hand-in. Fix it and hand it in again.',
        tr_ac_ev_none: 'No evaluation: when you hand it in, it is approved.', tr_ac_ev_test: 'Preloaded test · {n} questions', tr_ac_ev_min: 'Passing mark: {n}', tr_ac_ev_tries: 'Attempt {k} of {n}', tr_ac_ev_tries_used: 'You used {k} of {n} attempts', tr_ac_ev_review: 'Review by {who}: a grade from 0 to 100.', tr_ac_ev_review0: 'Review by a person: a grade from 0 to 100.',
        tr_ac_do_test: 'Take the test', tr_ac_resume: 'Continue the test', tr_ac_graded: 'Your grade: {g} out of 100', tr_ac_note: 'Comment: {note}', tr_ac_passed: 'You passed.', tr_ac_notpassed: 'You did not pass.', tr_ac_noattempts: 'No attempts left.', tr_ac_other: 'This activity belongs to someone else in the plan.', tr_ac_no_ent: 'This activity does not ask for a hand-in.',
        tr_t_q: 'Question {i} of {n}', tr_t_try: 'Attempt {k} of {n}', tr_t_next: 'Next', tr_t_prev: 'Back', tr_t_finish: 'Finish the test', tr_t_finishing: 'Grading…', tr_t_leave: 'Leave (what you answered is saved)', tr_t_hint: 'What you answer is graded automatically at the end.', tr_t_pick: 'Choose an answer to continue.', tr_t_starting: 'Getting the test ready…', tr_t_pick_aria: 'Option {n}',
        tr_r_ok: 'You passed the test!', tr_r_retry: 'You did not pass this time', tr_r_failed: 'The test ended as not approved', tr_r_grade: 'Grade', tr_r_of: 'out of 100', tr_r_hits: '{h} of {n} correct', tr_r_min: 'Passing mark: {n}', tr_r_try: 'Attempt {k} of {n}', tr_r_left: 'You have {n} attempts left.', tr_r_left1: 'You have 1 attempt left.',
        tr_r_goal: 'Your plan moves forward', tr_r_before: 'Before', tr_r_now: 'Now', tr_r_nochange: 'If you do not pass, progress does not go up: you repeat the test or it ends as not approved, as decided by whoever made the plan.', tr_r_next: 'Continue with activity {n}', tr_r_back: 'Back to the plan', tr_r_again: 'Try again',
        tr_asg_h: 'Plans I assigned', tr_asg_empty: 'You have not made any plan yet.', tr_new: 'Make a plan', tr_closed_hint: 'To make plans you need the Training service. You can try it or sign up in Services.', tr_go_svc: 'Go to Services',
        tr_seg_grade: 'To grade · {n}', tr_seg_plans: 'My plans', tr_seg_aria: 'What I assigned: to grade or my plans', tr_gr_empty: 'You have nothing to grade.', tr_gr_act: 'Activity {n}: {t}', tr_gr_plan: 'Plan “{p}” · progress {a} %', tr_gr_theirs: 'Their hand-in', tr_gr_open: 'Open the link', tr_gr_nothing: 'No written hand-in (the activity was done in person).',
        tr_gr_grade: 'Grade (0 to 100)', tr_gr_note: 'Comment (optional)', tr_gr_pass: 'Passes (mark {n})', tr_gr_nopass: 'Does not pass (mark {n})', tr_gr_do: 'Grade', tr_gr_fix: 'Ask for a fix', tr_gr_priv: 'It is saved with your name and the date. You only see what was handed in by people who accepted your plan.', tr_gr_saved: 'Graded.', tr_gr_fixed: 'The fix was requested.',
        tr_p_items: '{n} activities', tr_p_items1: '1 activity', tr_p_secs: '{n} sections', tr_p_secs1: '1 section', tr_p_people: 'People', tr_p_me: 'For me', tr_s_wait: 'Waiting for an answer', tr_s_declined: 'Did not accept', tr_s_prog: '{done} of {total}', tr_s_all: 'Finished everything', tr_s_none: 'No progress yet', tr_s_grade: 'grade {g}',
        tr_op_view: 'See the whole plan', tr_op_people_h: 'Progress of each person', tr_op_resp: 'In charge: {n}', tr_op_resp_all: 'Everyone in the plan does it', tr_op_q: '{n} questions', tr_op_min: 'mark {n}', tr_op_tries: '{n} attempts', tr_op_correct: 'Correct', tr_op_see_q: 'See the test and its answers',
        tr_add_people: 'Add people', tr_rm_person: 'Remove', tr_close_plan: 'Close the plan',
        tr_f_h_new: 'Make a plan', tr_f_paso: 'Step {n} of 2', tr_f_goal: 'Goal', tr_f_goal_ph: 'E.g. Operations Supervisor', tr_f_desc: 'Description (optional)', tr_f_desc_ph: 'E.g. Become the next supervisor at the Monterrey DC', tr_f_mode: 'Type', tr_f_kind: 'Plan', tr_f_area: 'Growth',
        tr_f_mode_hint: 'Individual: one person. Pair: two. Team and Several: up to 20.', tr_f_who: 'Who takes part', tr_f_self: 'Me', tr_f_phone: 'Person’s mobile number', tr_f_alias: 'What you call them (optional)', tr_f_add_person: '＋ Another person', tr_f_rm_person: 'Remove this person',
        tr_f_who_hint: 'Only people who already have Umbral. They get a notice in the app and decide whether to accept. No text message or email is sent.', tr_f_next: 'Next: sections', tr_f_back: 'Back', tr_f_save: 'Save the plan', tr_f_saving: 'Saving…', tr_f_cancel: 'Cancel', tr_f_send: 'Invite',
        tr_f_sec: 'Section {n}', tr_f_sec_title: 'Section name (optional)', tr_f_sec_title_ph: 'E.g. Theory', tr_f_dep: 'Depends on', tr_f_dep_none: 'None', tr_f_dep_sec: 'Section {n}', tr_f_dep_act: 'Activity {n}: {t}', tr_f_dep_hint: 'An activity (or section) that depends on another does not open until the other one is approved.', tr_f_add_sec: '＋ Another section', tr_f_rm_sec: 'Remove this section',
        tr_f_act: 'Activity {n}', tr_f_act_title: 'What to do (title)', tr_f_act_title_ph: 'E.g. Read the operations manual', tr_f_act_descr: 'Instructions (optional)', tr_f_act_url: 'Material link (optional)', tr_f_act_due: 'Due date (optional)', tr_f_add_item: '＋ Another activity', tr_f_rm_item: 'Remove this activity',
        tr_f_resp: 'In charge', tr_f_resp_hint: 'If you pick no one: everyone in the plan. Each person in charge hands in their own work.', tr_f_entrega: 'Hand-in', tr_f_eval: 'Evaluation', tr_f_soon: 'Coming soon', tr_f_eval_none: 'No evaluation', tr_f_eval_test: 'Preloaded test', tr_f_eval_review: 'Review by a person', tr_f_eval_review_off: 'A review needs another person in the plan: add them in step 1.',
        tr_f_min: 'Passing mark (0 to 100)', tr_f_attempts: 'Attempts (1 to 5)', tr_f_onfail: 'If they do not pass', tr_f_onfail_retry: 'They repeat the test', tr_f_onfail_fail: 'It ends as not approved', tr_f_test_n: '{n} questions', tr_f_test_n1: '1 question', tr_f_test_none: 'No questions yet', tr_f_test_edit: 'Edit the test', tr_f_test_make: 'Make the test',
        tr_f_test_h: 'Make the test', tr_f_test_for: 'Activity {n}: {t}', tr_f_q: 'Question {n} of {m}', tr_f_q_text: 'Question', tr_f_q_opt: 'Option {n}', tr_f_q_correct: 'Correct', tr_f_q_add: '＋ Another question', tr_f_q_rm: 'Remove this question', tr_f_opt_add: '＋ Another option', tr_f_opt_rm: 'Remove this option', tr_f_test_note: 'Only you can see the correct answers. It is graded automatically, from 0 to 100.', tr_f_test_save: 'Save the test',
        tr_res_h: 'Plan saved', tr_res_h_people: 'Done', tr_res_invited: '{who}: invitation sent. We will tell you in the bell when they answer.', tr_res_self: 'For you: it is now in “For me”.', tr_res_no_account: '{who}: does not have Umbral yet. Nothing about that person was saved; when they make their account, invite them again.',
        tr_res_declined: '{who}: did not accept.', tr_res_busy: '{who}: could not be invited right now; try again later.', tr_res_dup: '{who}: was already in the plan.', tr_res_ok: 'Got it',
        tr_who_tail: 'person ••{t}', tr_close_ask: 'Close this plan? It stops showing for everyone and cannot be undone.', tr_close_yes: 'Yes, close the plan', tr_rm_ask: 'Remove this person from the plan?', tr_rm_yes: 'Yes, remove them', tr_keep: 'No, keep it', tr_cancel: 'Cancel',
        tr_leave_ask: 'Leave without saving the plan? What you wrote is lost.', tr_leave_yes: 'Yes, leave', tr_leave_keep: 'Keep making it',
        tr_biz_title: 'From my business',
        tr_biz_card_none: 'If your business assigns you trainings, you can see them here too. Ask it for a code and link it.',
        tr_biz_card_short: 'Ask your business for a code',
        tr_biz_card_1: 'You have 1 linked business.',
        tr_biz_card_n: 'You have {n} linked businesses.',
        tr_biz_open: 'Open',
        tr_biz_empty_h: 'You have no linked businesses',
        tr_biz_empty_p: 'On your business\'s Web or App, go to Training › My trainings and tap “Generate code”. Type it here: it lasts 15 minutes and works only once.',
        tr_biz_privacy: 'Your business does not see your library, your plans or your Umbral certificates.',
        tr_biz_link: 'Link my business',
        tr_biz_link_more: 'Link another business',
        tr_biz_since: 'Linked since {d}',
        tr_biz_unlink: 'Unlink',
        tr_biz_none_assigned: 'Your business has not assigned you any trainings.',
        tr_biz_off: 'Your business does not have Training open for now.',
        tr_biz_notperson: 'Your business account has no staff record, so there are no trainings to show.',
        tr_biz_gone: 'This link no longer works (your business account was deactivated). You can remove it.',
        tr_biz_readonly: 'Your business does not let you mark progress from here. You can see your trainings and open the material.',
        tr_biz_start: 'Start',
        tr_biz_finish: 'I finished it',
        tr_biz_undo: 'Undo',
        tr_biz_mat: 'Open material',
        tr_biz_st_pend: 'Pending',
        tr_biz_st_curso: 'In progress',
        tr_biz_st_ok: 'Done',
        tr_biz_st_venc: 'Overdue',
        tr_biz_form_h: 'Link my business',
        tr_biz_form_p: 'Type the code you generated on your business\'s Web or App (Training › My trainings).',
        tr_biz_code: 'Code',
        tr_biz_check: 'Check code',
        tr_biz_consent_h: 'You are about to link with {biz}',
        tr_biz_consent_p: 'Your business will be able to see your progress in the trainings it assigned to you. Your library, your plans and your Umbral certificates are NOT shared. You can unlink whenever you want.',
        tr_biz_consent_chk: 'I understand and accept',
        tr_biz_do: 'Link',
        tr_biz_back: 'Change code',
        tr_biz_unlink_ask: 'Unlink this business? You will stop seeing its trainings here; your business keeps its own. You can link again with another code.',
        tr_biz_unlink_yes: 'Yes, unlink',
        tr_biz_linked: 'Linked with {biz}',
        tr_biz_unlinked: 'Unlinked',
        tr_biz_needs_signal: 'You need a signal to link or mark progress.',
        tr_recv_biz: 'Your business left you trainings in Umbral.',
        tr_e_CODE_INVALID: 'That code does not work: it is misspelled, expired or already used. Ask your business for a new one.',
        tr_e_CONSENT_NEEDED: 'To link you have to accept the notice.',
        tr_e_TOO_MANY_LINKS: 'You already have the maximum number of linked businesses. Unlink one to add another.',
        tr_e_ALREADY_LINKED_HERE: 'You are already linked with that business. Unlink it first if you want to use another account.',
        tr_e_LINK_GONE: 'That link no longer works. You can remove it.',
        tr_e_TRN_FORBIDDEN: 'Your business does not allow you to do that from here.',
        tr_e_TRN_NOT_FOUND: 'That training is gone or changed. The screen was refreshed.',
        tr_e_TRN_NO_MATERIAL: 'This training has no material.',
        tr_e_TRN_MATERIAL_UNKNOWN: 'That material is no longer available.',
        tr_e_TRN_MATERIAL_OFF: 'The material is not available right now. Try again later.',
        tr_data_title: 'My Training data', tr_data_hint: 'Your plans, your progress and your grades are only yours and of whoever made the plan. Nobody at SGN or at any business reads them.', tr_data_yo: 'You have Training data saved. You can download or delete it.', tr_dl: 'Download my data', tr_dl_done: 'Your file was downloaded.',
        tr_del_data: 'Delete my Training data', tr_del_data_ask: 'Your plans, what you received, your progress, your grades and your business links are deleted. It asks for your PIN and cannot be undone.', tr_del_data_btn: 'Delete everything', tr_del_data_done: 'Your Training data was deleted.',
        tr_toast_accepted: 'You accepted the plan.', tr_toast_declined: 'Done, it was not accepted.', tr_toast_blocked: 'Done. That person can no longer send you plans.', tr_toast_closed: 'Plan closed.', tr_toast_removed: 'Person removed.', tr_toast_saved: 'Saved.', tr_toast_sent: 'Handed in.', tr_toast_main: 'Now this is your goal.', tr_toast_unmain: 'It is no longer your marked goal.',
        ac_n_training: 'Training', ac_n_training_h: 'When someone gives you a plan, or accepts, hands in or grades you.',
        n_tr_invite: '{who} gave you the plan “{plan}”. Open it to accept it or not.', n_tr_accepted: '{who} accepted your plan “{plan}”.', n_tr_completed: '{who} finished your plan “{plan}”.', n_tr_submitted: '{who} handed in something from your plan “{plan}” for you to grade.', n_tr_graded: '{who} graded your hand-in of the plan “{plan}”.', n_tr_returned: '{who} asked you to fix your hand-in of the plan “{plan}”.', n_tr_bell: 'Training', n_tr_someone: 'Someone',
        tr_e_NAME: 'Write the goal of the plan (up to 80 letters).', tr_e_NOTE: 'The description is too long (up to 600 letters).', tr_e_KIND: 'Choose the kind of plan.', tr_e_AREA: 'Choose personal or work.', tr_e_MODE: 'Choose the type of plan.', tr_e_MODE_LIMIT: 'That type of plan does not allow that many people (individual: 1, pair: 2).',
        tr_e_ITEMS: 'Add at least one section with an activity.', tr_e_TOO_MANY_SECTIONS: 'A plan can have up to 10 sections.', tr_e_SECTION_TITLE: 'A section name is too long (up to 60 letters).', tr_e_SECTION_DEP: 'A section can only depend on an earlier one.', tr_e_SECTION_EMPTY: 'Each section needs at least one activity.',
        tr_e_TOO_MANY_ITEMS: 'A plan can have up to 30 activities.', tr_e_ITEM_TITLE: 'Each activity needs a title (up to 80 letters).', tr_e_ITEM_DESCR: 'The instructions of an activity are too long (up to 600 letters).', tr_e_ITEM_URL: 'A link is not valid. It must start with https://.', tr_e_ITEM_DUE: 'A due date is not valid.',
        tr_e_ITEM_ENTREGA: 'Check the hand-in type of an activity.', tr_e_ITEM_EVAL: 'Check the evaluation of an activity.', tr_e_ITEM_PASS: 'The passing mark goes from 0 to 100.', tr_e_ITEM_ATTEMPTS: 'Attempts go from 1 to 5.', tr_e_ITEM_ONFAIL: 'Check what happens if they do not pass.',
        tr_e_ITEM_DEP: 'An activity can only depend on an earlier one.', tr_e_ITEM_RESP: 'Check who is in charge of an activity.', tr_e_REVIEW_SELF: 'In a review you are the one who grades: you cannot also be in charge of that activity.', tr_e_REVIEW_NEEDS_OTHER: 'A review needs another person in the plan. In a plan only for you, use tests or activities without evaluation.',
        tr_e_TEST_QUESTIONS: 'A test needs at least one question.', tr_e_TOO_MANY_QUESTIONS: 'A test can have up to 30 questions.', tr_e_Q_TEXT: 'Each question needs its text (up to 200 letters).', tr_e_Q_OPTIONS: 'Each question has 2 to 5 options with text (up to 100 letters).', tr_e_Q_CORRECT: 'Mark the correct option of each question.',
        tr_e_PEOPLE: 'Check the people in the plan.', tr_e_TOO_MANY_PEOPLE: 'A plan can have up to 20 people.', tr_e_PHONE: 'Check the mobile number: it must have 10 digits.', tr_e_ALIAS: 'The person’s name is too long (up to 40 letters).', tr_e_NO_ONE: 'Choose who takes part: you or someone else.',
        tr_e_TOO_MANY_PLANS: 'You already have many open plans. Close one to make another.', tr_e_NOT_FOUND: 'That no longer exists or has changed. The screen was refreshed.', tr_e_NOT_YOURS: 'That activity belongs to someone else in the plan.', tr_e_TRAIN_OFF: 'Training is not available for you right now.', tr_e_ITEM_LOCKED: 'That activity is still locked: the one it depends on is not finished yet.',
        tr_e_ALREADY: 'That was already done.', tr_e_NO_ATTEMPTS: 'No attempts left.', tr_e_CANNOT_UNDO: 'An activity approved with a test or a review cannot be removed.', tr_e_NOT_SUBMITTED: 'That hand-in is no longer waiting for a grade.', tr_e_NEEDS_ENTREGA: 'That activity asks for a hand-in: use it to finish it.', tr_e_USE_TEST: 'That activity is finished with the test.', tr_e_NO_ENTREGA: 'That activity does not ask for a hand-in.',
        tr_e_ENTREGA_URL: 'The link of your hand-in is not valid. It must start with https://.', tr_e_ENTREGA_TEXT: 'Write your hand-in (up to 2000 letters).', tr_e_GRADE: 'The grade goes from 0 to 100.', tr_e_NOTE: 'The comment is too long (up to 500 letters).', tr_e_CHOICE: 'That option does not exist.', tr_e_NO_QUESTIONS: 'This test has no questions yet.', tr_e_NOT_TEST: 'That activity has no test.',
        tr_e_ACTION: 'That answer is not valid.',
        tr_e_RATE_LIMIT: 'You did many actions in a short time. Wait a while and try again.', tr_e_PIN: 'Enter your PIN (4 to 6 digits).', tr_e_BAD_CREDENTIALS: 'The PIN is not correct.', tr_e_LOCKED: 'Too many attempts. Wait a few minutes.', tr_e_NOTHING: 'There is nothing to save.',
        tr_navCerts: 'Certificates', tr_navCertsAria: 'Go to your certificates', tr_certs_title: 'My certificates', tr_certs_empty: 'You have no certificates yet. When you finish a section that has a certificate, you can sign it with your finger and it will show up here.', tr_certs_empty_f: 'There are no certificates in this filter.', tr_cl_issued: 'Issued on {d}',
        tr_ready_h: 'Ready to sign', tr_sig_h: 'My signature', tr_sig_none: 'You have not saved your signature yet. You need it to give certificates to other people.', tr_sig_have: 'This is your saved signature. Only you see it here; it goes on the certificates of the plans you make for other people.', tr_sig_draw: 'Draw my signature', tr_sig_change: 'Change my signature', tr_sig_del: 'Delete my signature', tr_sig_img: 'Your saved signature',
        tr_sigdel_ask: 'Delete your saved signature? Certificates already issued do not change.', tr_sigdel_yes: 'Yes, delete it', tr_sigdel_done: 'Your signature was deleted.',
        tr_pad_aria: 'Box to draw the signature with your finger', tr_pad_hint: 'Draw your signature with your finger inside the box.', tr_pad_clear: 'Erase and start over',
        tr_mysig_title: 'My signature', tr_mysig_hint: 'Your signature is saved in your account and only you see it. It is copied onto the certificates of the plans you make for other people. It is a drawing made on the screen, not an advanced electronic signature.', tr_mysig_cur: 'Your current signature', tr_mysig_save: 'Save my signature', tr_mysig_saving: 'Saving…', tr_mysig_saved: 'Your signature was saved.',
        tr_cc_issuer: 'Umbral · Training', tr_cc_title: 'Training certificate', tr_cc_to: 'Awarded to', tr_cc_done: 'for finishing the section', tr_cc_of: 'of the plan', tr_cc_grade: 'Section grade: {g} out of 100', tr_cc_nograde: 'No grade', tr_cc_trainer: 'Trainer', tr_cc_person: 'Trainee', tr_cc_only: 'Signature of the trainee', tr_cc_folio: 'Folio', tr_cc_scan: 'Scan the QR code to verify', tr_cc_legal: 'Statement with no official value. [TO BE CONFIRMED with the lawyer]', tr_cc_qr: 'QR code to verify the certificate',
        tr_cert_pdf: 'Download PDF', tr_cert_share: 'Share', tr_cert_verify: 'Open the verification', tr_cert_del: 'Delete certificate', tr_cert_del_ask: 'Delete this certificate? It is deleted from your account and its verification link stops working. This cannot be undone.', tr_cert_del_yes: 'Yes, delete it', tr_cert_deleted: 'The certificate was deleted.', tr_cert_pdf_done: 'The PDF was downloaded.', tr_cert_copied: 'The verification link was copied.', tr_cert_copy_err: 'The link could not be shared or copied.', tr_cert_share_title: 'Training certificate', tr_cert_share_text: 'My certificate: {sec} · {plan}',
        tr_sn_title: 'Sign certificate', tr_sn_done: 'You finished the section!', tr_sn_intro: 'Sign with your finger to issue your certificate.', tr_sn_trainer_h: 'Trainer signature', tr_sn_trainer_nosig: 'This section does not carry the trainer’s signature; the certificate will only have their name.', tr_sn_self: 'You made this plan yourself: the certificate carries only your signature.', tr_sn_yours: 'Your signature', tr_sn_legal: 'Your signature is a drawing on the screen: it is not an advanced electronic signature. It is saved with the certificate in your account. Whoever verifies the certificate sees your name, never your signature. [TO BE CONFIRMED with the lawyer]', tr_sn_go: 'Sign and issue my certificate', tr_sn_busy: 'Issuing…', tr_sn_issued: 'Your certificate was issued.',
        tr_pv_cert_pending: 'Has a certificate when you finish the section', tr_pv_cert_ready: 'You finished the section! You can now sign your certificate.', tr_pv_cert_sign: 'Sign my certificate', tr_pv_cert_issued: 'Certificate issued', tr_pv_cert_view: 'View certificate',
        tr_f_cert: 'Section certificate', tr_f_cert_yes: 'Yes', tr_f_cert_no: 'No', tr_f_cert_hint: 'When the section is finished, each person signs with their finger and gets a certificate with your signature and theirs.', tr_f_tsig_h: 'Your signature for the certificates', tr_f_tsig_need: 'To give certificates to other people you need your saved signature. Draw it once: it will go on the certificates of this plan.', tr_f_tsig_have: 'This signature will go on the certificates of this plan.', tr_f_tsig_solo: 'This plan is only for you: your certificate will carry only your signature.',
        tr_op_cert: 'Section certificate', tr_op_cert_nosig: 'Your signature is missing on this certificate.', tr_op_cert_who: 'Certificate issued', tr_op_cert_wait: 'Not yet', tr_op_cert_on: 'The section certificate was turned on.', tr_op_cert_off: 'The section certificate was turned off.',
        tr_e_SIGNATURE_NEEDED: 'To give certificates to other people, save your signature first.', tr_e_NOT_DONE: 'You have not finished all the activities of that section yet.', tr_e_SIG_FORMAT: 'Your signature could not be read. Draw it again.', tr_e_SIG_SIZE: 'The signature came out too big or too small. Draw it again.', tr_e_SIG_EMPTY: 'Your signature cannot be seen. Draw it again with your finger.', tr_e_SECTION_CERT: 'The section certificate could not be changed.',
        n_tr_sign: 'You can now sign your certificate for “{section}” of the plan “{plan}”.',
        tr_navFiles: 'Library', tr_fl_title: 'My library', tr_fl_usage: 'You use {used} of {quota}', tr_fl_limit: 'Each file can weigh up to {max}.', tr_fl_upload: 'Upload file', tr_fl_uploading: 'Uploading “{name}”…', tr_fl_uploaded: 'File uploaded.', tr_fl_offline: 'No internet: uploading and viewing files needs a signal.',
        tr_fl_soon_h: 'Coming soon', tr_fl_soon: 'Uploading files and videos will be available soon. For now use a link or a text.', tr_fl_closed: 'Your library is part of the Training service. Try it or sign up in Services to keep your videos, documents and images.',
        tr_fl_empty: 'You have no files yet. Upload a video, a document or an image to use them in your plans and certificates.', tr_fl_empty_f: 'No file matches what you are looking for.', tr_fl_search: 'Search by name', tr_fl_folders: 'Folders',
        tr_fld_all: 'All', tr_fld_videos: 'Videos', tr_fld_docs: 'Documents', tr_fld_images: 'Images', tr_fld_other: 'Other',
        tr_fl_view: 'View', tr_fl_dl: 'Download', tr_fl_edit: 'Change', tr_fl_del: 'Delete', tr_fl_use_mat: 'Activity material: {n}', tr_fl_use_ent: 'Handed in', tr_fl_use_cert: 'Is a certificate',
        tr_fl_priv: 'Only you see your library. Whoever makes a plan only sees what you hand in on its activities; no one else.', tr_fl_edit_h: 'Change file', tr_fl_name: 'Name', tr_fl_saved: 'Done.', tr_fl_deleted: 'File deleted.',
        tr_fl_del_ask: 'Delete “{name}”?', tr_fl_del_mat: 'It is also removed from the material of {n} activity(ies).', tr_fl_del_cert: 'It is also removed from “My certificates”.', tr_fl_del_ent: 'It is handed in on an activity: if it was already graded, the activity is left without a file; if it waits to be graded, it cannot be deleted yet.', tr_fl_del_yes: 'Yes, delete',
        tr_fl_close: 'Close', tr_fl_open_tab: 'Open in another tab', tr_fl_nopreview: 'This kind of file cannot be seen here; download it to open it.', tr_fl_download: 'Download',
        tr_pick_h_ent: 'Pick a file from your library', tr_pick_h_mat: 'Activity material', tr_pick_h_ext: 'Pick the certificate file', tr_pick_max: 'Up to {n} files per activity.', tr_pick_empty: 'You have no files of this kind in your library.', tr_pick_empty_v: 'You have no videos in your library.', tr_pick_up: 'Upload a new one', tr_pick_done: 'Done',
        tr_ent_soon: 'Uploading files is not available yet. Let whoever made the plan know.', tr_ent_none_f: 'You have not picked a file yet.', tr_ent_none_v: 'You have not picked a video yet.', tr_ent_up_f: 'Upload file', tr_ent_up_v: 'Upload video', tr_ent_pick: 'Pick from my library', tr_ent_clear: 'Remove the picked file', tr_ent_hint: 'Up to {max}. Only whoever grades and you can see it.', tr_ent_noeval: 'With “No evaluation” no one else will see the file: only the person who hands it in. Pick “Review by a person” if you want to see it.',
        tr_f_material: 'Supporting material', tr_f_material_add: 'Add file', tr_f_material_hint: 'Only the people in charge of this activity see it.', tr_matf_rm_aria: 'Remove {n}',
        tr_pick_h_plan: 'Material for the whole plan', tr_pick_max_plan: 'Up to {n} files for the whole plan.', tr_f_planmat: 'Material for the whole plan', tr_f_planmat_add: 'Add file', tr_f_planmat_hint: 'Everyone in the plan sees it, from any activity. Each activity can also have its own material.',
        tr_pv_planmat: 'Plan material', tr_pv_planmat_note: 'It is for the whole plan: you can open it from any activity.', tr_op_planmat: 'Material for the whole plan',
        tr_fl_space: 'My space', tr_fl_of: 'of {quota}', tr_fl_ring_aria: 'You use {used} of {quota}, {pct}.', tr_fl_nearly: 'Almost full', tr_fl_full: 'Full', tr_fl_none: 'You have not uploaded anything yet.', tr_fl_row_aria: '{name}: {n} files, {size}', tr_fl_row_aria1: '{name}: {n} file, {size}', tr_fl_showing: 'Showing only {f}', tr_fl_unfilter: 'Clear filter',
        tr_lk_use: 'Use in…', tr_lk_h: 'Which training is it for?', tr_lk_h2: 'Use this file in…', tr_lk_sub: 'Mark a whole plan or only some activities. Only the people taking part in what you mark will see it.',
        tr_lk_whole: 'Whole plan · {n} activities', tr_lk_whole1: 'Whole plan · 1 activity', tr_lk_whole_note: 'All the activities of the plan will see it.', tr_lk_pick: 'Pick activities', tr_lk_hide: 'Hide activities',
        tr_lk_item_full: 'Already has {n} material files', tr_lk_plan_full: 'Already has {n} files for the whole plan', tr_lk_closed: 'Closed plan', tr_lk_closed_why: 'It can no longer be changed.', tr_lk_closed_tag: '(closed plan)',
        tr_lk_none: 'You have not built any training yet. When you build a plan, you will be able to link your files to it here.', tr_lk_noload: 'Your plans could not be loaded. Check your signal and try again.',
        tr_lk_p1: '1 whole plan', tr_lk_pn: '{n} whole plans', tr_lk_a1: '1 activity', tr_lk_an: '{n} activities', tr_lk_sum: 'You picked: {x}', tr_lk_sum0: 'For now it is not linked to any training.',
        tr_lk_save: 'Save', tr_lk_saving: 'Saving…', tr_lk_later: 'Not now', tr_lk_saved: 'Done: saved.',
        tr_lk_used1: 'Used in 1 place', tr_lk_used: 'Used in {n} places', tr_lk_u_plan: 'Whole plan “{p}”', tr_lk_u_item: 'Activity {n} “{t}” · Plan “{p}”', tr_fl_del_plan: 'It is also removed from the material of {n} whole plan(s).',
        tr_e_LINK_CAP_ITEM: 'Activity {n} “{t}” already has {max} material files. Remove one or pick another.', tr_e_LINK_CAP_PLAN: 'Plan “{p}” already has {max} files for the whole plan. Remove one or pick another.', tr_e_LINK_CAP: 'No more files fit there.', tr_e_LINK_CLOSED: 'That plan is closed: it cannot be changed.', tr_e_LINK_BAD: 'Check what you picked and try again.',
        tr_x_h: 'From other institutions', tr_x_hint: 'These are certificates other institutions gave you. Umbral does not verify them: they are saved as “Unverified”.', tr_x_unverified: 'Unverified', tr_x_add: 'Add a certificate from another institution', tr_x_new_h: 'New certificate', tr_x_edit_h: 'Change certificate',
        tr_x_name: 'Certificate name', tr_x_inst: 'Institution', tr_x_date: 'Date you received it', tr_x_until: 'Valid until (optional)', tr_x_file: 'Certificate file', tr_x_nofile: 'You have not picked the file yet.', tr_x_up: 'Upload file', tr_x_save: 'Save', tr_x_saving: 'Saving…', tr_x_saved: 'Certificate saved.', tr_x_deleted: 'Certificate removed.',
        tr_x_issued: 'Date: {d}', tr_x_valid: 'Valid until {d}', tr_x_expired: 'Expired on {d}', tr_x_view: 'View file', tr_x_del_ask: 'Remove this certificate from “My certificates”? The file stays in your library.', tr_x_del_yes: 'Yes, remove',
        tr_e_FILE_TYPE: 'That kind of file is not accepted. Use PDF, images (JPG, PNG, WebP, HEIC), Word, Excel, PowerPoint, video (MP4, MOV, WebM) or audio (MP3, M4A).', tr_e_FILE_TOO_BIG: 'The file is too big. The maximum is {mb} MB.', tr_e_FILE_EMPTY: 'The file is empty.', tr_e_QUOTA: 'It does not fit: you already use {used} of {quota}. Delete something from your library.',
        tr_e_TOO_MANY_FILES: 'You reached the maximum number of files. Delete one to upload more.', tr_e_FILES_OFF: 'Uploading files is not available yet.', tr_e_FILE_SIZE: 'The file did not arrive complete. Try again.', tr_e_FILE_MISSING: 'The file could not be uploaded. Try again.', tr_e_UPLOAD_FAILED: 'The file could not be uploaded. Check your signal and try again.',
        tr_e_FILE_NAME: 'Write a name.', tr_e_FILE_AREA: 'Pick Personal or Work.', tr_e_IN_USE: 'That file is handed in and waits to be graded; it cannot be deleted yet.', tr_e_MATERIAL_FILE: 'Check the material: you can only attach up to 5 of your own files that are already uploaded.',
        tr_e_ENTREGA_FILE: 'Pick the file for your hand-in.', tr_e_ENTREGA_FILE_KIND: 'That activity asks for another kind of file (document or video).', tr_e_EXT_NAME: 'Write the certificate name.', tr_e_EXT_INSTITUTION: 'Write the institution.', tr_e_EXT_DATE: 'Put the date you received it.',
        tr_e_EXT_VALID: 'The validity cannot be before the certificate date.', tr_e_EXT_FILE: 'Pick the certificate file.', tr_e_TOO_MANY_EXT: 'You already have the maximum of certificates from other institutions.',
    },
};
// Modo ayuda: lo que dice cada botón y un ejemplo (mi-help.js los busca como m_<clave>)
const HELP = {
    es: {
        m_tr_biz_open: 'Abre «De mi negocio»: los negocios que vinculaste y las capacitaciones que te asignaron. Si tu negocio te asigna capacitaciones, también las puedes ver aquí: pídele un código y vincúlalo.',
        m_tr_biz_open_e: 'Para ver lo que te tocó en el trabajo sin salir de Umbral.',
        m_tr_biz_linkbtn: 'Te pide el código que generó tu negocio para vincular tu Umbral con tu cuenta de empleado.',
        m_tr_biz_linkbtn_e: 'Generas el código en la Web o en la App de tu negocio, lo escribes aquí y aceptas el aviso.',
        m_tr_biz_codeback: 'Regresa al paso anterior para escribir otro código.',
        m_tr_biz_codeback_e: 'Si te equivocaste de negocio.',
        m_tr_biz_unlink_ask: 'Pregunta si quieres desvincular este negocio de tu Umbral.',
        m_tr_biz_unlink_ask_e: 'Cambiaste de trabajo y ya no quieres ver sus capacitaciones aquí.',
        m_tr_biz_unlink_do: 'Quita la vinculación: dejas de ver aquí las capacitaciones de ese negocio. Tu negocio conserva las suyas.',
        m_tr_biz_unlink_do_e: 'Puedes vincular de nuevo cuando quieras con otro código.',
        m_tr_biz_start: 'Marca la capacitación como «En curso», igual que en la Web o en la App de tu negocio.',
        m_tr_biz_start_e: 'Empiezas el curso de montacargas.',
        m_tr_biz_done: 'Marca la capacitación como terminada. Tu negocio ve el avance.',
        m_tr_biz_done_e: 'Terminaste el curso.',
        m_tr_biz_undo: 'Quita la marca de terminada y la regresa a pendiente o en curso.',
        m_tr_biz_undo_e: 'La marcaste por error.',
        m_tr_biz_mat: 'Abre el material de la capacitación (una liga, un video o un archivo) en otra pestaña.',
        m_tr_biz_mat_e: 'El video de seguridad que dejó tu negocio.',
        m_tr_umbral: 'Vuelve a Umbral, el menú inicial de la app.', m_tr_umbral_e: 'Sales de Capacitación y regresas a Inicio.', m_tr_tab: 'Cambia de pantalla dentro de Capacitación: lo que te tocó a ti o lo que tú asignaste.', m_tr_tab_e: 'Para pasar de tus planes a lo que tienes por calificar.',
        m_tr_back: 'Regresa a la pantalla anterior de Capacitación.', m_tr_back_e: 'Sales de una actividad y vuelves a la lista del plan.',
        m_tr_filter: 'Filtra tus planes: todos, los pendientes o los terminados. Los números cuentan planes, no actividades.', m_tr_filter_e: 'Tocas «Pendientes» para ver solo lo que aún no terminas.',
        m_tr_area: 'Elige si ves tus planes de crecimiento personal, laboral o todos. Cambia la lista, los números y los anillos.', m_tr_area_e: 'Tocas «Laboral» para ver solo tus capacitaciones del trabajo.',
        m_tr_avance: 'Abre «Mi avance»: tu objetivo, tu calificación contra tus capacitaciones, lo que terminaste por mes y lo que viene.', m_tr_avance_e: 'Para ver cómo vas con tu objetivo.',
        m_tr_plan: 'Abre este plan: sus secciones y actividades, tu avance y tu calificación.', m_tr_plan_e: 'Abres «Supervisor de Operaciones» para ver qué te toca.',
        m_tr_act: 'Abre esta actividad: qué hay que hacer, su material, lo que debes entregar y cómo se evalúa.', m_tr_act_e: 'Abres «Leer el manual» para hacer su prueba.',
        m_tr_main: 'Marca este plan como tu objetivo: es el que aparece arriba, en tu inicio y en Umbral. Solo uno a la vez.', m_tr_main_e: 'Quieres ver siempre tu avance hacia «Supervisor de Operaciones».',
        m_tr_entregar: 'Manda lo que escribiste o pegaste como tu entrega. Si tiene revisión, queda en espera de que la califiquen; si no, queda aprobada.', m_tr_entregar_e: 'Pegas la liga de tu reporte y la entregas.',
        m_tr_test_start: 'Empieza la prueba: se contesta una pregunta a la vez y se califica sola al terminar. Si sales a la mitad, lo contestado se guarda.', m_tr_test_start_e: 'Haces la prueba del manual de operaciones.',
        m_tr_pick: 'Elige esta respuesta para la pregunta. Puedes cambiarla antes de seguir.', m_tr_pick_e: 'Tocas la opción que crees correcta.',
        m_tr_tnext: 'Guarda tu respuesta y sigue con la siguiente pregunta; en la última, termina y califica la prueba.', m_tr_tnext_e: 'Contestas la pregunta 3 y pasas a la 4.',
        m_tr_tprev: 'Vuelve a la pregunta anterior para cambiar tu respuesta.', m_tr_tprev_e: 'Te equivocaste en la pregunta 2.', m_tr_tleave: 'Sales de la prueba sin terminarla. Lo que contestaste se guarda y puedes seguir después.', m_tr_tleave_e: 'Te llaman y sigues más tarde.',
        m_tr_res_next: 'Abre la siguiente actividad de tu plan que ya puedes hacer.', m_tr_res_next_e: 'Terminas la prueba y sigues con la actividad 2.', m_tr_res_plan: 'Vuelve al plan para ver cómo quedó tu avance.', m_tr_res_plan_e: 'Quieres ver cuánto subió tu objetivo.', m_tr_res_again: 'Empieza otro intento de la prueba (si aún te quedan).', m_tr_res_again_e: 'Sacaste menos del mínimo y te queda un intento.',
        m_tr_accept: 'Aceptas el plan que te dieron. A partir de ahí aparece en «Para mí» y quien te lo dio verá cómo vas y tus calificaciones.', m_tr_accept_e: 'Tu jefa te da «Seguridad en bodega» y lo aceptas para empezarlo.',
        m_tr_decline: 'No aceptas el plan por ahora. La otra persona solo sabrá que no lo aceptaste.', m_tr_decline_e: 'Ahora no tienes tiempo para ese plan.', m_tr_block: 'No aceptas el plan y esa persona ya no podrá mandarte más planes. Ella no sabrá que la bloqueaste.', m_tr_block_e: 'Alguien que no conoces te mandó un plan.',
        m_tr_start: 'Marca que ya empezaste esta actividad: queda «En curso».', m_tr_start_e: 'Abres el video y tocas Empezar.', m_tr_finish: 'Marca esta actividad como terminada, con la fecha de hoy. Solo existe en actividades sin entrega ni prueba; si lleva revisión, queda en espera de calificación.', m_tr_finish_e: 'Terminaste el curso y lo marcas.',
        m_tr_undo: 'Quita la marca de «terminada» si te equivocaste. Vuelve a «En curso». No sirve en pruebas ni revisiones ya aprobadas.', m_tr_undo_e: 'La marcaste sin querer.', m_tr_material: 'Abre la liga del material en otra pestaña (video, documento o página).', m_tr_material_e: 'Abres el video del curso.',
        m_tr_new: 'Abre la hoja para armar un plan en 2 pasos: el objetivo y quién participa, y luego sus secciones y actividades.', m_tr_new_e: 'Armas «Supervisor de Operaciones» con dos secciones.', m_tr_fchip: 'Elige una de las opciones de este grupo (tipo, clase, crecimiento, entrega, evaluación…).', m_tr_fchip_e: 'Eliges «Promoción» como clase de plan.',
        m_tr_fresp: 'Elige quién responde de esta actividad. Sin elegir a nadie, responden todas las personas del plan, y cada una entrega lo suyo.', m_tr_fresp_e: 'La actividad 2 solo la hace Luis.',
        m_tr_step2: 'Pasa al paso 2: las secciones y sus actividades.', m_tr_step2_e: 'Ya escribiste el objetivo y sigues con las secciones.', m_tr_step1: 'Regresa al paso 1 sin perder lo que escribiste.', m_tr_step1_e: 'Quieres cambiar quién participa.',
        m_tr_addsec: 'Agrega otra sección al plan (hasta 10).', m_tr_addsec_e: 'Agregas «Práctica» después de «Teoría».', m_tr_rmsec: 'Quita esta sección con todas sus actividades del plan que armas.', m_tr_rmsec_e: 'Te sobró una sección.',
        m_tr_additem: 'Agrega otra actividad a esta sección (hasta 30 en todo el plan).', m_tr_additem_e: 'Agregas «Dirigir una junta de turno».', m_tr_rmitem: 'Quita esta actividad del plan que estás armando.', m_tr_rmitem_e: 'Te sobró una.',
        m_tr_edittest: 'Abre el armado de la prueba precargada: sus preguntas, opciones y la respuesta correcta de cada una.', m_tr_edittest_e: 'Escribes 12 preguntas del manual.', m_tr_savetest: 'Guarda la prueba y regresa a las actividades.', m_tr_savetest_e: 'Ya escribiste todas las preguntas.',
        m_tr_addq: 'Agrega otra pregunta a la prueba (hasta 30).', m_tr_addq_e: 'Agregas la pregunta 5.', m_tr_rmq: 'Quita esta pregunta de la prueba.', m_tr_rmq_e: 'Esa pregunta ya no aplica.', m_tr_addopt: 'Agrega otra opción a esta pregunta (hasta 5).', m_tr_addopt_e: 'Agregas una cuarta opción.', m_tr_rmopt: 'Quita esta opción (cada pregunta lleva al menos 2).', m_tr_rmopt_e: 'Sobra una opción.',
        m_tr_qcorrect: 'Marca esta opción como la correcta. Solo tú la ves; quien contesta nunca la recibe.', m_tr_qcorrect_e: 'La respuesta correcta es «El sello y el folio».',
        m_tr_addperson: 'Agrega otra persona al plan por su celular. Debe tener cuenta de Umbral.', m_tr_addperson_e: 'Agregas a un compañero con su celular.',
        m_tr_rmperson: 'Quita esta persona de la hoja que estás llenando.', m_tr_rmperson_e: 'Pusiste un celular que no era.', m_tr_cancel: 'Sales sin guardar.', m_tr_cancel_e: 'Te arrepentiste del plan.',
        m_tr_addpeople: 'Invita a más personas a un plan que ya armaste (por su celular).', m_tr_addpeople_e: 'Llegó alguien nuevo al equipo.', m_tr_rmassign: 'Quita a esta persona de tu plan. Deja de verse su avance.', m_tr_rmassign_e: 'Cambió de puesto.',
        m_tr_closeask: 'Cierra el plan para todas las personas. Pide confirmación y no se puede deshacer.', m_tr_closeask_e: 'El curso ya no aplica.', m_tr_close_do: 'Confirma y cierra el plan.', m_tr_close_do_e: 'Estás segura de cerrarlo.', m_tr_rm_do: 'Confirma y quita a la persona del plan.', m_tr_rm_do_e: 'Estás segura de quitarla.',
        m_tr_leave_do: 'Confirma que sales sin guardar el plan.', m_tr_leave_do_e: 'Ya no quieres armarlo.',
        m_tr_seg: 'Cambia entre lo que tienes por calificar y tus planes.', m_tr_seg_e: 'Pasas de «Por calificar» a «Mis planes».', m_tr_oplan: 'Abre el plan completo: sus secciones, actividades, pruebas y el avance de cada persona que aceptó.', m_tr_oplan_e: 'Ves cómo va cada persona de tu equipo.',
        m_tr_grade: 'Guarda la calificación (0 a 100) y tu comentario. Si llega al mínimo la actividad queda aprobada; si no, no aprobada. Quien entregó recibe un aviso.', m_tr_grade_e: 'Calificas con 88 y comentas «Buen resumen».',
        m_tr_fix: 'Regresa la entrega para que la persona la corrija y la vuelva a mandar, con tu comentario. No cuenta como calificada.', m_tr_fix_e: 'A la entrega le falta detallar los cierres.',
        m_tr_result_ok: 'Cierra el resumen de las invitaciones.', m_tr_result_ok_e: 'Ya leíste a quién le llegó.', m_tr_go_svc: 'Te lleva a Servicios para probar o contratar Capacitación.', m_tr_go_svc_e: 'Quieres armar planes para tu equipo.',
        m_tr_download: 'Descarga tus planes, tu avance y tus calificaciones en un archivo de texto.', m_tr_download_e: 'Para guardar una copia.', m_tr_datadel: 'Borra todos tus planes, lo que recibiste, tu avance y tus calificaciones. Pide tu PIN y no se puede deshacer.', m_tr_datadel_e: 'Empezar de cero.', m_tr_retry: 'Vuelve a pedir la información.', m_tr_retry_e: 'Se te fue la señal un momento.',
        m_tr_fsave: 'Guarda el plan completo y manda las invitaciones a las personas que agregaste (si tienen Umbral).', m_tr_fsave_e: 'Ya revisaste las secciones y actividades y lo guardas.', m_tr_cancel_form: 'Sales de armar el plan. Si ya escribiste algo, pregunta antes de perderlo.', m_tr_cancel_form_e: 'Ya no quieres armar este plan.',
        m_tr_mysig: 'Abre la pantalla donde dibujas tu firma con el dedo.', m_tr_mysig_e: 'Para dar certificados a otras personas dibujas tu firma una sola vez.',
        m_tr_sigdel_ask: 'Pregunta si quieres borrar tu firma guardada.', m_tr_sigdel_ask_e: 'Quieres cambiar de firma y empezar de cero.', m_tr_sigdel_do: 'Borra tu firma guardada. Los certificados que ya se emitieron no cambian.', m_tr_sigdel_do_e: 'Confirmas que quieres borrarla.',
        m_tr_sig_save: 'Guarda el dibujo como tu firma. Se copia a los certificados de los planes que armes para otras personas.', m_tr_sig_save_e: 'Terminas de dibujar y la guardas.',
        m_tr_pad_clear: 'Borra lo que dibujaste en el recuadro para empezar de nuevo.', m_tr_pad_clear_e: 'Te salió chueca la firma y quieres volver a intentarlo.',
        m_tr_sign_open: 'Abre la pantalla para firmar el certificado de una sección que ya terminaste.', m_tr_sign_open_e: 'Terminaste «Teoría» y quieres tu certificado.', m_tr_sign_do: 'Firma con lo que dibujaste y emite tu certificado de la sección. No se puede cambiar después.', m_tr_sign_do_e: 'Dibujas tu firma, tocas aquí y el certificado queda en «Certificados».',
        m_tr_cert_open: 'Abre un certificado completo, con sus dos firmas y el código QR.', m_tr_cert_open_e: 'Quieres enseñar tu certificado o descargarlo.', m_tr_cert_pdf: 'Descarga el certificado como un archivo PDF.', m_tr_cert_pdf_e: 'Para imprimirlo o mandarlo por correo.',
        m_tr_cert_share: 'Comparte el PDF del certificado o, si tu celular no puede, la liga para verificarlo.', m_tr_cert_share_e: 'Se lo mandas a tu jefe o a quien te lo pidió.', m_tr_cert_verify: 'Abre en otra pestaña la página pública que confirma que el certificado es válido. Ahí se ve tu nombre, nunca tu firma.', m_tr_cert_verify_e: 'Compruebas cómo lo verá quien escanee el QR.',
        m_tr_cert_del_ask: 'Pregunta si quieres borrar este certificado de tu cuenta.', m_tr_cert_del_ask_e: 'Ya no lo necesitas en tu lista.', m_tr_cert_del_do: 'Borra el certificado de tu cuenta; su liga de verificación deja de funcionar. No se puede deshacer.', m_tr_cert_del_do_e: 'Confirmas que quieres borrarlo.',
        m_tr_seccert: 'Activa o quita el certificado de esta sección. Quien termine la sección podrá firmar y recibir su certificado.', m_tr_seccert_e: 'Pones «Sí» en «Teoría» para que quien la termine reciba su certificado.',
        m_tr_files_up: 'Abre tu teléfono para elegir un archivo (PDF, imagen, Word, Excel, PowerPoint, video o audio) y lo guarda en tu biblioteca.', m_tr_files_up_e: 'Subes el manual de tu curso en PDF.',
        m_tr_ffolder: 'Toca un tipo para ver solo esos archivos: Videos, Documentos, Imágenes u Otros. Tócalo otra vez para ver todos. La barra compara cuánto pesa contra el tipo más pesado.', m_tr_ffolder_e: 'Tocas «Videos» para ver solo tus videos.',
        m_tr_farea: 'Filtra tu biblioteca por Personal o Laboral. «Todo» no filtra.', m_tr_farea_e: 'Solo quieres ver lo de tu trabajo.',
        m_tr_fview: 'Abre el archivo para verlo: un video o una imagen se ve aquí mismo; un PDF se abre en otra pestaña; lo demás se descarga.', m_tr_fview_e: 'Abres tu video de práctica para revisarlo.',
        m_tr_fdl: 'Descarga el archivo a tu teléfono con su nombre.', m_tr_fdl_e: 'Quieres guardar una copia en tu teléfono.',
        m_tr_fedit: 'Abre una ventana para cambiar el nombre del archivo y si es Personal o Laboral. El tipo del archivo no cambia.', m_tr_fedit_e: 'Le pones «Manual de recibo» a un archivo que se llamaba «scan001».',
        m_tr_fedit_area: 'Elige si el archivo es Personal o Laboral dentro de la ventana de cambio.', m_tr_fedit_area_e: 'Marcas «Laboral» un archivo del trabajo.',
        m_tr_fdel_ask: 'Pregunta si quieres borrar este archivo de tu biblioteca. Avisa si se usa como material, certificado o entrega.', m_tr_fdel_ask_e: 'Ya no necesitas un video viejo.',
        m_tr_fdel_do: 'Borra el archivo para siempre, también del almacenamiento. No se puede deshacer.', m_tr_fdel_do_e: 'Confirmas que quieres borrar el video.',
        m_tr_matopen: 'Abre un archivo de apoyo que dejó quien armó el plan: el manual, un video o una presentación.', m_tr_matopen_e: 'Abres el manual antes de hacer la actividad.',
        m_tr_ent_up: 'Abre tu teléfono para elegir el archivo o video de tu entrega y lo sube. Solo lo ven quien califica y tú.', m_tr_ent_up_e: 'Grabas tu práctica y la subes.',
        m_tr_ent_pick: 'Te deja elegir, entre lo que ya subiste a tu biblioteca, el archivo de tu entrega.', m_tr_ent_pick_e: 'Ya subiste tu video ayer y lo eliges aquí.',
        m_tr_ent_clear: 'Quita el archivo que elegiste para escoger otro. No lo borra de tu biblioteca.', m_tr_ent_clear_e: 'Te equivocaste de video.',
        m_tr_pick_file: 'Elige este archivo de tu biblioteca. En el material de una actividad puedes marcar varios.', m_tr_pick_file_e: 'Eliges el PDF del manual.',
        m_tr_pick_up: 'Sube un archivo nuevo desde tu teléfono y lo elige de una vez.', m_tr_pick_up_e: 'No tenías el video en tu biblioteca.',
        m_tr_pick_done: 'Agrega a la actividad los archivos que marcaste como material de apoyo.', m_tr_pick_done_e: 'Marcaste el manual y la presentación.',
        m_tr_matf_add: 'Abre tu biblioteca para adjuntar archivos de apoyo a esta actividad (hasta 5). Solo los ven quienes responden de ella.', m_tr_matf_add_e: 'Adjuntas el manual de recibo.',
        m_tr_matf_rm: 'Quita este archivo del material de la actividad. No lo borra de tu biblioteca.', m_tr_matf_rm_e: 'Ya no quieres que lo vean.',
        m_tr_flink: 'Elige en qué capacitación quieres usar este archivo: todo un plan o solo algunas actividades. Quienes participan en lo que marques podrán verlo.', m_tr_flink_e: 'Subes el manual y lo ligas al plan «Supervisor de Operaciones».',
        m_tr_fring: 'Es tu espacio: cuánto llevas guardado de lo que te cabe en total. El arco crece al subir archivos y cambia de color cuando se está llenando.', m_tr_fring_e: 'Ves «354 MB de 1 GB, 35 %».',
        m_tr_fwarn: 'Te avisa que tu espacio está casi lleno o ya lleno. Es solo un aviso: borra archivos que ya no uses para tener lugar.', m_tr_fwarn_e: 'Dice «Casi lleno» cuando pasas del 80 %.',
        m_tr_fclear: 'Quita el filtro y vuelve a mostrar todos tus archivos.', m_tr_fclear_e: 'Estabas viendo solo Videos y vuelves a ver todo.',
        m_tr_lk_plan: 'Marca o desmarca todo el plan: el archivo queda como material de todas sus actividades.', m_tr_lk_plan_e: 'Marcas «Supervisor de Operaciones» para que todos vean el manual.',
        m_tr_lk_item: 'Marca o desmarca una actividad: solo quienes responden de ella verán este archivo. Cada actividad admite hasta 5.', m_tr_lk_item_e: 'Marcas «Leer el manual» y nada más.',
        m_tr_lk_open: 'Muestra u oculta las actividades de este plan para elegir una por una.', m_tr_lk_open_e: 'Abres el plan para marcar solo su primera actividad.',
        m_tr_lk_save: 'Guarda lo que marcaste: lo desmarcado se quita de ahí y lo nuevo se agrega. Tus archivos nunca se borran.', m_tr_lk_save_e: 'Guardas el manual en dos actividades.',
        m_tr_planmat_add: 'Agrega un archivo de tu biblioteca como material de todo el plan, para que se vea desde cualquier actividad.', m_tr_planmat_add_e: 'Eliges el reglamento para todo el plan.',
        m_tr_planmat_rm: 'Quita este archivo del material de todo el plan. No lo borra de tu biblioteca.', m_tr_planmat_rm_e: 'Ya no quieres que lo vean en este plan.',
        m_tr_xnew: 'Abre la hoja para guardar un certificado que te dio otra institución, con su archivo. Queda «Sin verificar».', m_tr_xnew_e: 'Te dieron una constancia en un curso externo.',
        m_tr_xedit: 'Abre el certificado de otra institución para cambiar sus datos o su archivo.', m_tr_xedit_e: 'Corriges la fecha.',
        m_tr_xdel_ask: 'Pregunta si quieres quitar este certificado de «Mis certificados». El archivo se queda en tu biblioteca.', m_tr_xdel_ask_e: 'Ya venció y no lo quieres en la lista.',
        m_tr_xdel_do: 'Quita el certificado de otra institución de tu lista. No se puede deshacer.', m_tr_xdel_do_e: 'Confirmas que lo quieres quitar.',
        m_tr_xsave: 'Guarda el certificado de otra institución con su nombre, institución, fecha y archivo. Siempre queda «Sin verificar».', m_tr_xsave_e: 'Terminas de llenar los datos y lo guardas.',
        m_tr_xarea: 'Elige si el certificado es Personal o Laboral.', m_tr_xarea_e: 'Es un curso de tu trabajo.',
        m_tr_xup: 'Sube desde tu teléfono el archivo del certificado (PDF o foto) a tu biblioteca y lo deja elegido.', m_tr_xup_e: 'Fotografiaste tu diploma.',
        m_tr_xpick: 'Te deja elegir el archivo del certificado entre lo que ya tienes en tu biblioteca.', m_tr_xpick_e: 'Ya subiste el PDF del diploma.',
    },
    en: {
        m_tr_biz_open: 'Opens “From my business”: the businesses you linked and the trainings they assigned to you. If your business assigns you trainings, you can see them here too: ask it for a code and link it.',
        m_tr_biz_open_e: 'To see what you were given at work without leaving Umbral.',
        m_tr_biz_linkbtn: 'Asks for the code your business generated to link your Umbral with your employee account.',
        m_tr_biz_linkbtn_e: 'You generate the code on your business\'s Web or App, type it here and accept the notice.',
        m_tr_biz_codeback: 'Goes back to the previous step to type another code.',
        m_tr_biz_codeback_e: 'If you picked the wrong business.',
        m_tr_biz_unlink_ask: 'Asks if you want to unlink this business from your Umbral.',
        m_tr_biz_unlink_ask_e: 'You changed jobs and no longer want to see its trainings here.',
        m_tr_biz_unlink_do: 'Removes the link: you stop seeing that business\'s trainings here. Your business keeps its own.',
        m_tr_biz_unlink_do_e: 'You can link again whenever you want with another code.',
        m_tr_biz_start: 'Marks the training as “In progress”, just like on your business\'s Web or App.',
        m_tr_biz_start_e: 'You start the forklift course.',
        m_tr_biz_done: 'Marks the training as finished. Your business sees the progress.',
        m_tr_biz_done_e: 'You finished the course.',
        m_tr_biz_undo: 'Removes the finished mark and puts it back to pending or in progress.',
        m_tr_biz_undo_e: 'You marked it by mistake.',
        m_tr_biz_mat: 'Opens the training material (a link, a video or a file) in another tab.',
        m_tr_biz_mat_e: 'The safety video your business left.',
        m_tr_umbral: 'Goes back to Umbral, the main menu of the app.', m_tr_umbral_e: 'You leave Training and return to Home.', m_tr_tab: 'Switches screens inside Training: what is for you or what you assigned.', m_tr_tab_e: 'To go from your plans to what you have to grade.',
        m_tr_back: 'Goes back to the previous Training screen.', m_tr_back_e: 'You leave an activity and return to the plan list.',
        m_tr_filter: 'Filters your plans: all, pending or finished. The numbers count plans, not activities.', m_tr_filter_e: 'You tap “Pending” to see only what you have not finished.',
        m_tr_area: 'Choose whether you see your personal growth plans, work plans or all. It changes the list, the numbers and the rings.', m_tr_area_e: 'You tap “Work” to see only your job trainings.',
        m_tr_avance: 'Opens “My progress”: your goal, your grade against your trainings, what you finished per month and what is coming up.', m_tr_avance_e: 'To see how you are doing with your goal.',
        m_tr_plan: 'Opens this plan: its sections and activities, your progress and your grade.', m_tr_plan_e: 'You open “Operations Supervisor” to see what is yours.',
        m_tr_act: 'Opens this activity: what to do, its material, what you must hand in and how it is evaluated.', m_tr_act_e: 'You open “Read the manual” to take its test.',
        m_tr_main: 'Marks this plan as your goal: it is the one shown on top, in your home and in Umbral. Only one at a time.', m_tr_main_e: 'You always want to see your progress toward “Operations Supervisor”.',
        m_tr_entregar: 'Sends what you wrote or pasted as your hand-in. If it has a review, it waits to be graded; if not, it is approved.', m_tr_entregar_e: 'You paste the link of your report and hand it in.',
        m_tr_test_start: 'Starts the test: you answer one question at a time and it is graded automatically at the end. If you leave halfway, what you answered is saved.', m_tr_test_start_e: 'You take the operations manual test.',
        m_tr_pick: 'Chooses this answer for the question. You can change it before continuing.', m_tr_pick_e: 'You tap the option you think is right.',
        m_tr_tnext: 'Saves your answer and goes to the next question; on the last one, it finishes and grades the test.', m_tr_tnext_e: 'You answer question 3 and move to 4.',
        m_tr_tprev: 'Goes back to the previous question to change your answer.', m_tr_tprev_e: 'You got question 2 wrong.', m_tr_tleave: 'You leave the test without finishing. What you answered is saved and you can continue later.', m_tr_tleave_e: 'Someone calls you and you continue later.',
        m_tr_res_next: 'Opens the next activity of your plan that you can already do.', m_tr_res_next_e: 'You finish the test and continue with activity 2.', m_tr_res_plan: 'Goes back to the plan to see how your progress ended up.', m_tr_res_plan_e: 'You want to see how much your goal went up.', m_tr_res_again: 'Starts another attempt of the test (if you still have any).', m_tr_res_again_e: 'You scored under the mark and have one attempt left.',
        m_tr_accept: 'You accept the plan you were given. From then on it shows in “For me” and the person who gave it to you will see how you are doing and your grades.', m_tr_accept_e: 'Your manager gives you “Warehouse safety” and you accept it to start.',
        m_tr_decline: 'You do not accept the plan for now. The other person will only know you did not accept it.', m_tr_decline_e: 'You have no time for that plan right now.', m_tr_block: 'You do not accept the plan and that person can no longer send you plans. They will not know you blocked them.', m_tr_block_e: 'Someone you do not know sent you a plan.',
        m_tr_start: 'Marks that you already started this activity: it becomes “In progress”.', m_tr_start_e: 'You open the video and tap Start.', m_tr_finish: 'Marks this activity as finished, with today’s date. It only exists in activities with no hand-in and no test; with a review it waits to be graded.', m_tr_finish_e: 'You finished the course and mark it.',
        m_tr_undo: 'Removes the “finished” mark if you made a mistake. It goes back to “In progress”. It does not work on tests or reviews already approved.', m_tr_undo_e: 'You marked it by accident.', m_tr_material: 'Opens the material link in another tab (video, document or page).', m_tr_material_e: 'You open the course video.',
        m_tr_new: 'Opens the sheet to make a plan in 2 steps: the goal and who takes part, then its sections and activities.', m_tr_new_e: 'You make “Operations Supervisor” with two sections.', m_tr_fchip: 'Chooses one of the options in this group (type, plan, growth, hand-in, evaluation…).', m_tr_fchip_e: 'You choose “Promotion” as the kind of plan.',
        m_tr_fresp: 'Chooses who is in charge of this activity. If you pick no one, everyone in the plan does it, and each person hands in their own work.', m_tr_fresp_e: 'Activity 2 is only done by Luis.',
        m_tr_step2: 'Goes to step 2: the sections and their activities.', m_tr_step2_e: 'You wrote the goal and move on to the sections.', m_tr_step1: 'Goes back to step 1 without losing what you wrote.', m_tr_step1_e: 'You want to change who takes part.',
        m_tr_addsec: 'Adds another section to the plan (up to 10).', m_tr_addsec_e: 'You add “Practice” after “Theory”.', m_tr_rmsec: 'Removes this section with all its activities from the plan you are making.', m_tr_rmsec_e: 'You have one section too many.',
        m_tr_additem: 'Adds another activity to this section (up to 30 in the whole plan).', m_tr_additem_e: 'You add “Lead a shift meeting”.', m_tr_rmitem: 'Removes this activity from the plan you are making.', m_tr_rmitem_e: 'You have one too many.',
        m_tr_edittest: 'Opens the preloaded test builder: its questions, options and the correct answer of each.', m_tr_edittest_e: 'You write 12 questions from the manual.', m_tr_savetest: 'Saves the test and goes back to the activities.', m_tr_savetest_e: 'You wrote all the questions.',
        m_tr_addq: 'Adds another question to the test (up to 30).', m_tr_addq_e: 'You add question 5.', m_tr_rmq: 'Removes this question from the test.', m_tr_rmq_e: 'That question no longer applies.', m_tr_addopt: 'Adds another option to this question (up to 5).', m_tr_addopt_e: 'You add a fourth option.', m_tr_rmopt: 'Removes this option (each question needs at least 2).', m_tr_rmopt_e: 'One option too many.',
        m_tr_qcorrect: 'Marks this option as the correct one. Only you see it; whoever answers never receives it.', m_tr_qcorrect_e: 'The correct answer is “The seal and the folio”.',
        m_tr_addperson: 'Adds another person to the plan by mobile number. They must have an Umbral account.', m_tr_addperson_e: 'You add a coworker with their number.',
        m_tr_rmperson: 'Removes this person from the sheet you are filling.', m_tr_rmperson_e: 'You typed the wrong number.', m_tr_cancel: 'You leave without saving.', m_tr_cancel_e: 'You changed your mind about the plan.',
        m_tr_addpeople: 'Invites more people to a plan you already made (by mobile number).', m_tr_addpeople_e: 'Someone new joined the team.', m_tr_rmassign: 'Removes this person from your plan. Their progress stops showing.', m_tr_rmassign_e: 'They changed jobs.',
        m_tr_closeask: 'Closes the plan for everyone. It asks to confirm and cannot be undone.', m_tr_closeask_e: 'The course no longer applies.', m_tr_close_do: 'Confirms and closes the plan.', m_tr_close_do_e: 'You are sure you want to close it.', m_tr_rm_do: 'Confirms and removes the person from the plan.', m_tr_rm_do_e: 'You are sure you want to remove them.',
        m_tr_leave_do: 'Confirms that you leave without saving the plan.', m_tr_leave_do_e: 'You no longer want to make it.',
        m_tr_seg: 'Switches between what you have to grade and your plans.', m_tr_seg_e: 'You go from “To grade” to “My plans”.', m_tr_oplan: 'Opens the whole plan: its sections, activities, tests and the progress of each person who accepted.', m_tr_oplan_e: 'You see how each person on your team is doing.',
        m_tr_grade: 'Saves the grade (0 to 100) and your comment. If it reaches the mark the activity is approved; if not, not approved. The person who handed in gets a notice.', m_tr_grade_e: 'You grade 88 and comment “Good summary”.',
        m_tr_fix: 'Sends the hand-in back so the person fixes it and sends it again, with your comment. It does not count as graded.', m_tr_fix_e: 'The hand-in is missing the details of the closings.',
        m_tr_result_ok: 'Closes the summary of the invitations.', m_tr_result_ok_e: 'You already read who got it.', m_tr_go_svc: 'Takes you to Services to try or sign up for Training.', m_tr_go_svc_e: 'You want to make plans for your team.',
        m_tr_download: 'Downloads your plans, your progress and your grades in a text file.', m_tr_download_e: 'To keep a copy.', m_tr_datadel: 'Deletes all your plans, what you received, your progress and your grades. It asks for your PIN and cannot be undone.', m_tr_datadel_e: 'Start from zero.', m_tr_retry: 'Asks for the information again.', m_tr_retry_e: 'You lost the signal for a moment.',
        m_tr_fsave: 'Saves the whole plan and sends the invitations to the people you added (if they have Umbral).', m_tr_fsave_e: 'You checked the sections and activities and save it.', m_tr_cancel_form: 'You leave making the plan. If you already wrote something, it asks before you lose it.', m_tr_cancel_form_e: 'You no longer want to make this plan.',
        m_tr_mysig: 'Opens the screen where you draw your signature with your finger.', m_tr_mysig_e: 'To give certificates to other people you draw your signature just once.',
        m_tr_sigdel_ask: 'Asks if you want to delete your saved signature.', m_tr_sigdel_ask_e: 'You want to change your signature and start from zero.', m_tr_sigdel_do: 'Deletes your saved signature. Certificates already issued do not change.', m_tr_sigdel_do_e: 'You confirm you want to delete it.',
        m_tr_sig_save: 'Saves the drawing as your signature. It is copied onto the certificates of the plans you make for other people.', m_tr_sig_save_e: 'You finish drawing and save it.',
        m_tr_pad_clear: 'Erases what you drew in the box so you can start over.', m_tr_pad_clear_e: 'Your signature came out crooked and you want to try again.',
        m_tr_sign_open: 'Opens the screen to sign the certificate of a section you already finished.', m_tr_sign_open_e: 'You finished “Theory” and you want your certificate.', m_tr_sign_do: 'Signs with what you drew and issues your certificate for the section. It cannot be changed afterwards.', m_tr_sign_do_e: 'You draw your signature, tap here and the certificate is saved in “Certificates”.',
        m_tr_cert_open: 'Opens a whole certificate, with its two signatures and the QR code.', m_tr_cert_open_e: 'You want to show your certificate or download it.', m_tr_cert_pdf: 'Downloads the certificate as a PDF file.', m_tr_cert_pdf_e: 'To print it or send it by email.',
        m_tr_cert_share: 'Shares the certificate PDF or, if your phone cannot, the link to verify it.', m_tr_cert_share_e: 'You send it to your boss or whoever asked for it.', m_tr_cert_verify: 'Opens in another tab the public page that confirms the certificate is valid. It shows your name, never your signature.', m_tr_cert_verify_e: 'You check how it will look to whoever scans the QR code.',
        m_tr_cert_del_ask: 'Asks if you want to delete this certificate from your account.', m_tr_cert_del_ask_e: 'You no longer need it in your list.', m_tr_cert_del_do: 'Deletes the certificate from your account; its verification link stops working. It cannot be undone.', m_tr_cert_del_do_e: 'You confirm you want to delete it.',
        m_tr_seccert: 'Turns the certificate of this section on or off. Whoever finishes the section can sign and receive their certificate.', m_tr_seccert_e: 'You set “Yes” on “Theory” so whoever finishes it gets their certificate.',
        m_tr_files_up: 'Opens your phone to pick a file (PDF, image, Word, Excel, PowerPoint, video or audio) and saves it in your library.', m_tr_files_up_e: 'You upload your course manual as a PDF.',
        m_tr_ffolder: 'Tap a type to see only those files: Videos, Documents, Images or Other. Tap it again to see them all. The bar compares its weight against the heaviest type.', m_tr_ffolder_e: 'You tap “Videos” to see only your videos.',
        m_tr_farea: 'Filters your library by Personal or Work. “All” does not filter.', m_tr_farea_e: 'You only want to see what belongs to your job.',
        m_tr_fview: 'Opens the file to see it: a video or an image shows right here; a PDF opens in another tab; anything else is downloaded.', m_tr_fview_e: 'You open your practice video to review it.',
        m_tr_fdl: 'Downloads the file to your phone with its name.', m_tr_fdl_e: 'You want to keep a copy on your phone.',
        m_tr_fedit: 'Opens a window to change the file name and whether it is Personal or Work. The kind of file does not change.', m_tr_fedit_e: 'You name a file “Receiving manual” instead of “scan001”.',
        m_tr_fedit_area: 'Picks whether the file is Personal or Work inside the change window.', m_tr_fedit_area_e: 'You mark a work file as “Work”.',
        m_tr_fdel_ask: 'Asks if you want to delete this file from your library. It warns you if it is used as material, a certificate or a hand-in.', m_tr_fdel_ask_e: 'You no longer need an old video.',
        m_tr_fdel_do: 'Deletes the file for good, also from storage. It cannot be undone.', m_tr_fdel_do_e: 'You confirm you want to delete the video.',
        m_tr_matopen: 'Opens a supporting file left by whoever made the plan: the manual, a video or a presentation.', m_tr_matopen_e: 'You open the manual before doing the activity.',
        m_tr_ent_up: 'Opens your phone to pick the file or video for your hand-in and uploads it. Only whoever grades and you can see it.', m_tr_ent_up_e: 'You record your practice and upload it.',
        m_tr_ent_pick: 'Lets you pick, among what you already uploaded to your library, the file for your hand-in.', m_tr_ent_pick_e: 'You uploaded your video yesterday and pick it here.',
        m_tr_ent_clear: 'Removes the file you picked so you can choose another one. It does not delete it from your library.', m_tr_ent_clear_e: 'You picked the wrong video.',
        m_tr_pick_file: 'Picks this file from your library. For an activity material you can mark several.', m_tr_pick_file_e: 'You pick the manual PDF.',
        m_tr_pick_up: 'Uploads a new file from your phone and picks it right away.', m_tr_pick_up_e: 'You did not have the video in your library.',
        m_tr_pick_done: 'Adds to the activity the files you marked as supporting material.', m_tr_pick_done_e: 'You marked the manual and the presentation.',
        m_tr_matf_add: 'Opens your library to attach supporting files to this activity (up to 5). Only the people in charge of it see them.', m_tr_matf_add_e: 'You attach the receiving manual.',
        m_tr_matf_rm: 'Removes this file from the activity material. It does not delete it from your library.', m_tr_matf_rm_e: 'You no longer want them to see it.',
        m_tr_flink: 'Pick which training you want to use this file in: a whole plan or only some activities. People taking part in what you mark will be able to see it.', m_tr_flink_e: 'You upload the manual and link it to the “Operations Supervisor” plan.',
        m_tr_fring: 'This is your space: how much you have saved out of the total that fits. The arc grows as you upload files and changes color when it is filling up.', m_tr_fring_e: 'You see “354 MB of 1 GB, 35 %”.',
        m_tr_fwarn: 'Warns you that your space is almost full or already full. It is only a notice: delete files you no longer use to make room.', m_tr_fwarn_e: 'It says “Almost full” when you pass 80 %.',
        m_tr_fclear: 'Clears the filter and shows all your files again.', m_tr_fclear_e: 'You were seeing only Videos and you go back to everything.',
        m_tr_lk_plan: 'Marks or unmarks the whole plan: the file becomes material of all its activities.', m_tr_lk_plan_e: 'You mark “Operations Supervisor” so everyone sees the manual.',
        m_tr_lk_item: 'Marks or unmarks one activity: only the people in charge of it will see this file. Each activity takes up to 5.', m_tr_lk_item_e: 'You mark “Read the manual” and nothing else.',
        m_tr_lk_open: 'Shows or hides the activities of this plan so you can pick them one by one.', m_tr_lk_open_e: 'You open the plan to mark only its first activity.',
        m_tr_lk_save: 'Saves what you marked: what you unmarked is removed from there and what is new is added. Your files are never deleted.', m_tr_lk_save_e: 'You save the manual in two activities.',
        m_tr_planmat_add: 'Adds a file from your library as material for the whole plan, so it can be seen from any activity.', m_tr_planmat_add_e: 'You pick the rulebook for the whole plan.',
        m_tr_planmat_rm: 'Removes this file from the material of the whole plan. It does not delete it from your library.', m_tr_planmat_rm_e: 'You no longer want them to see it in this plan.',
        m_tr_xnew: 'Opens the sheet to save a certificate another institution gave you, with its file. It stays “Unverified”.', m_tr_xnew_e: 'You got a certificate in an outside course.',
        m_tr_xedit: 'Opens the certificate from another institution to change its data or file.', m_tr_xedit_e: 'You fix the date.',
        m_tr_xdel_ask: 'Asks if you want to remove this certificate from “My certificates”. The file stays in your library.', m_tr_xdel_ask_e: 'It expired and you do not want it in the list.',
        m_tr_xdel_do: 'Removes the certificate from another institution from your list. It cannot be undone.', m_tr_xdel_do_e: 'You confirm you want to remove it.',
        m_tr_xsave: 'Saves the certificate from another institution with its name, institution, date and file. It always stays “Unverified”.', m_tr_xsave_e: 'You finish filling in the data and save it.',
        m_tr_xarea: 'Picks whether the certificate is Personal or Work.', m_tr_xarea_e: 'It is a course for your job.',
        m_tr_xup: 'Uploads from your phone the certificate file (PDF or photo) to your library and leaves it picked.', m_tr_xup_e: 'You took a photo of your diploma.',
        m_tr_xpick: 'Lets you pick the certificate file among what you already have in your library.', m_tr_xpick_e: 'You already uploaded the diploma PDF.',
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
const ICON_TARGET = svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>');
const ICON_LOCK = svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
const ICON_PREV = svg('<path d="M15 6l-6 6 6 6"/>');
const ICON_NEXT = svg('<path d="M9 6l6 6-6 6"/>');
const ICON_CERT = svg('<circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.5 7 21l5-3 5 3-1.5-7.5"/>');
const ICON_PEN = svg('<path d="M4 20l4-1 11-11a2.1 2.1 0 0 0-3-3L5 16z"/><path d="M14 7l3 3"/>');
const ICON_FILE = svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>');
const ICON_BIZ = svg('<path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16"/><path d="M14 10h5a1 1 0 0 1 1 1v10"/><path d="M3 21h18"/><path d="M8 8h2M8 12h2M8 16h2"/>');
const ICON_FOLDER = svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>');
const ICON_VIDEO = svg('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>');
const ICON_IMAGE = svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m21 16-5-5-9 9"/>');
const ICON_AUDIO = svg('<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>');
const ICON_TRI = svg('<path d="M12 4 3 20h18z"/><path d="M12 10v4M12 17v.5"/>');
const ICON_FULLX = svg('<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>');
const ICON_UPLOAD = svg('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M5 20h14"/>');
const MAX_ITEMS = 30; const MAX_PEOPLE = 20; const MAX_SECTIONS = 10; const MAX_QUESTIONS = 30;
const KINDS = ['promotion', 'induction', 'certification', 'development', 'other'];
const MODES = ['individual', 'pair', 'team', 'several'];
const MODE_MAX = { individual: 1, pair: 2, team: 20, several: 20 };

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
    const err = (e) => {
        if (e && e.code === 'FILE_TOO_BIG') return T('tr_e_FILE_TOO_BIG', { mb: Math.max(1, Math.round((e.maxBytes || 0) / 1048576)) });
        if (e && e.code === 'QUOTA') return T('tr_e_QUOTA', { used: fmtSize(e.used), quota: fmtSize(e.quota) });
        if (e && e.code === 'LOCKED' && e.status === 409) return T('tr_e_ITEM_LOCKED'); // una actividad bloqueada (el «LOCKED» del PIN es otro: 429)
        if (e && e.code === 'LINK_CAP') {
            const lim = (C.fl && C.fl.limits) || {};
            const it = e.itemId ? ownItem(e.itemId) : null; const pl = e.planId ? (C.plans || []).find((x) => x.id === e.planId) : null;
            if (it) return T('tr_e_LINK_CAP_ITEM', { n: it.i.num, t: it.i.title, max: lim.maxMaterial || 5 });
            if (pl) return T('tr_e_LINK_CAP_PLAN', { p: pl.name, max: lim.maxPlanMaterial || 10 });
        }
        const k = `tr_e_${(e && e.code) || 'ERROR'}`; return T(k) !== k ? T(k) : H.errText(e);
    };
    const C = {
        screen: 'mine', stack: [], mine: null, plans: null, toGrade: [], error: '', busy: false, filter: 'all', area: 'all', planId: 0, itemId: 0, oplanId: 0, seg: 'grade',
        test: null, result: null, drafts: {}, grading: {}, form: null, result2: null, seqM: 0, seqP: 0, offlineShown: false, markBusy: {},
        certs: null, cert: null, certId: 0, secId: 0, sig: undefined, pad: null, sign: null, sigBusy: false, padError: '', pdfBusy: false,
        fl: null, flErr: '', fset: { seg: 'all', area: 'all', q: '' }, up: null, ext: null, xform: null,
        biz: null, bf: null, bizBusy: {}, seqB: 0, // «De mi negocio» (pieza 4): nada de esto se guarda en el aparato
    };
    // Gráficos de inicio (2026-12-22, mi-train-charts.js): un panel arriba de «Para mí» con las ACTIVIDADES (no los planes), lo que sigue con fecha y los certificados. Solo lecturas; si algo falla, la pantalla queda como siempre.
    const CH = typeof window.MiTrainCharts === 'function' ? window.MiTrainCharts(H, {
        today: () => todayStr(),
        goCerts: () => { C.stack = []; C.form = null; C.test = null; C.pad = null; C.sign = null; C.screen = 'certs'; C.error = ''; H.render(); window.scrollTo(0, 0); loadSig(); reload(); },
    }) : null;
    const repaint = () => { if (S.view === 'training' && !S.modal) H.render(); };
    // Si el servidor dice que ya no está abierto, se pide /me otra vez; la sesión vencida la atiende la página
    function bad(e, quiet) {
        if (e && e.code === 'TRAIN_OFF') { H.reloadMe(); if (!quiet) H.toast(err(e)); C.plans = []; C.toGrade = []; if (C.screen === 'assigned' || C.screen === 'oplan') { C.screen = 'mine'; C.stack = []; } return true; }
        if (e && (e.code === 'UNAUTHENTICATED' || e.code === 'MUST_CHANGE_PIN')) return H.fail(e, true);
        if (!quiet) H.toast(err(e));
        return false;
    }
    const fmtDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return ''; const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); const o = { day: 'numeric', month: 'short' }; if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleDateString(H.locale(), o); };
    const fmtStamp = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(H.locale(), { day: 'numeric', month: 'short' }); }; // el servidor guarda UTC; aquí sale en la hora de la persona
    const dayNum = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000 : NaN; };
    const daysTo = (iso) => dayNum(iso) - dayNum(todayStr());
    const whenTxt = (iso) => { const d = daysTo(iso); if (Number.isNaN(d)) return ''; if (d < 0) return d === -1 ? T('tr_av_late1') : T('tr_av_late', { n: -d }); if (d === 0) return T('tr_av_today'); if (d === 1) return T('tr_av_tomorrow'); return T('tr_av_in_days', { n: d }); };
    const monthShort = (ym) => { const m = /^(\d{4})-(\d{2})$/.exec(ym || ''); return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString(H.locale(), { month: 'short' }) : ''; };
    const who = (a) => (a.alias ? a.alias : T('tr_who_tail', { t: a.tail || '····' }));
    const kindLabel = (k) => (k ? T(`tr_kind_${k}`) : '');
    const modeLabel = (m) => T(`tr_mode_${MODES.includes(m) ? m : 'individual'}`);
    const areaLabel = (a) => T(a === 'personal' ? 'tr_area_personal' : 'tr_area_work');
    const secName = (s) => (s.title ? T('tr_sec_nt', { n: s.num, t: s.title }) : T('tr_sec_n', { n: s.num }));

    // ---- datos: lo último que se vio queda en este aparato para poder LEERLO sin señal ----
    function loadCache() { try { const c = JSON.parse(H.store.get(cKey(), '') || 'null'); if (c && typeof c === 'object') { if (c.mine && Array.isArray(c.mine.plans)) C.mine = c.mine; if (Array.isArray(c.plans)) { C.plans = c.plans; C.toGrade = Array.isArray(c.toGrade) ? c.toGrade : []; } } } catch { /* nada guardado */ } }
    function saveCache() { try { H.store.set(cKey(), JSON.stringify({ mine: C.mine, plans: C.plans, toGrade: C.toGrade })); } catch { /* sin espacio: no pasa nada */ } }
    const setMine = (out) => { C.mine = { invites: out.invites || [], plans: out.plans || [], summary: out.summary || null, summaryBy: out.summaryBy || {} }; saveCache(); };
    async function loadMine() {
        const seq = ++C.seqM;
        try { const out = await H.api('GET', '/training/mine'); if (seq !== C.seqM) return; setMine(out); C.error = ''; C.offlineShown = false; if (CH && C.screen === 'mine') CH.load().then(() => { if (seq === C.seqM) repaint(); }); }
        catch (e) { if (seq !== C.seqM) return; if (bad(e, true)) { repaint(); return; } C.error = err(e); C.offlineShown = offline(); }
        repaint();
    }
    async function loadPlans() {
        if (!canMake()) { C.plans = []; C.toGrade = []; return; }
        const seq = ++C.seqP;
        try { const out = await H.api('GET', '/training/plans'); if (seq !== C.seqP) return; C.plans = out.plans || []; C.toGrade = out.toGrade || []; C.error = ''; C.offlineShown = false; saveCache(); }
        catch (e) { if (seq !== C.seqP) return; if (bad(e, true)) { repaint(); return; } C.error = err(e); C.offlineShown = offline(); }
        repaint();
    }
    const isOwnerScreen = () => C.screen === 'assigned' || C.screen === 'oplan';
    const reload = () => (isOwnerScreen() ? loadPlans() : C.screen === 'biz' ? loadBiz() : C.screen === 'certs' ? loadCerts() : C.screen === 'files' ? loadFiles() : loadMine());
    function open() { if (CH) CH.reset(); S.view = 'training'; S.modal = null; C.screen = 'mine'; C.stack = []; C.form = null; C.error = ''; C.result = null; C.test = null; C.filter = 'all'; C.mine = null; C.plans = null; C.toGrade = []; C.certs = null; C.cert = null; C.sig = undefined; C.pad = null; C.sign = null; loadCache(); H.render(); window.scrollTo(0, 0); loadMine(); if (canMake()) loadPlans(); }
    const leave = () => { C.seqM += 1; C.seqP += 1; C.form = null; C.test = null; S.view = ''; S.modal = null; H.goUmbral(); };

    // ---- navegación dentro del servicio ----
    const here = () => ({ screen: C.screen, planId: C.planId, itemId: C.itemId, oplanId: C.oplanId, seg: C.seg, certId: C.certId, secId: C.secId });
    function go(screen, p) { C.stack.push(here()); C.pad = null; Object.assign(C, p || {}); C.screen = screen; C.error = ''; H.render(); window.scrollTo(0, 0); }
    function back() {
        if (C.screen === 'test') { C.test = null; }
        C.pad = null; C.sign = null;
        const t = C.stack.pop();
        if (t) Object.assign(C, t); else { C.screen = isOwnerScreen() ? 'assigned' : 'mine'; }
        C.error = ''; H.render(); window.scrollTo(0, 0);
        if (C.screen === 'mine' || C.screen === 'plan' || C.screen === 'act' || C.screen === 'avance') loadMine(); else if (C.screen === 'certs') loadCerts(); else if (C.screen === 'biz') loadBiz(); else if (isOwnerScreen()) loadPlans();
    }
    const allPlans = () => (C.mine && C.mine.plans) || [];
    const planById = (id) => allPlans().find((p) => p.id === id) || null;
    function findItem(id) {
        for (const p of allPlans()) for (const s of p.sections) for (const it of s.items) if (it.id === id) return { p, s, it };
        return null;
    }
    const oplanById = (id) => (C.plans || []).find((p) => p.id === id) || null;
    const areaPlans = () => allPlans().filter((p) => C.area === 'all' || p.area === C.area);
    const sumry = () => { const m = C.mine; if (!m) return null; return C.area === 'all' ? m.summary : (m.summaryBy && m.summaryBy[C.area]) || m.summary; };

    // ---- gráficas (SVG y CSS puros; los colores salen de las variables del tema) ----
    function donut(pct, big, small, color, cls) {
        const r = 38; const c = 2 * Math.PI * r; const p = Math.max(0, Math.min(100, Number(pct) || 0));
        return `<svg class="tr-dn${cls ? ` ${cls}` : ''}" viewBox="0 0 100 100" role="img" aria-label="${esc(`${big} ${small}`)}"><circle class="tr-dn-k" cx="50" cy="50" r="${r}" fill="none" stroke-width="12"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/><text class="tr-dn-b" x="50" y="${small ? 51 : 56}" text-anchor="middle" font-size="19" font-weight="800">${esc(big)}</text>${small ? `<text class="tr-dn-s" x="50" y="65" text-anchor="middle" font-size="8.5" font-weight="700">${esc(small)}</text>` : ''}</svg>`;
    }
    const bar = (pct, cls) => `<span class="tr-tr" aria-hidden="true"><i class="${cls || 'tr-av'}" style="width:${Math.max(0, Math.min(100, pct || 0))}%"></i></span>`;
    const gradeTxt = (g) => (g === null || g === undefined ? T('tr_pc_nograde') : T('tr_pc_grade', { g }));

    // ---- pantallas ----
    function banners() {
        let html = '';
        if (offline() || C.offlineShown) html += `<p class="mi-note" role="status">${esc(T('tr_offline'))}</p>`;
        if (C.error && !offline()) html += `<p class="mi-err" role="alert">${esc(C.error)}</p><button type="button" class="mi-btn small ghost" data-act="tr-retry">${esc(T('tr_retry'))}</button>`;
        return html;
    }
    const backBar = (title, right) => `<div class="tr-bk"><button type="button" class="mi-icon-btn tr-bkb" data-act="tr-back" aria-label="${esc(T('tr_back_aria'))}">${ICON_PREV}</button><h1>${esc(title)}</h1>${right || ''}</div>`;
    const tag = (txt, cls) => (txt ? `<span class="tr-tg${cls ? ` ${cls}` : ''}">${esc(txt)}</span>` : '');
    const chip = (txt, cls) => `<span class="tr-chip${cls ? ` ${cls}` : ''}">${esc(txt)}</span>`;
    function inviteCard(inv) {
        const n = inv.count || (inv.items || []).length;
        const items = (inv.items || []).map((i) => `<li>${esc(i.title)}${i.due ? ` <span class="mi-muted">· ${esc(T('tr_due', { d: fmtDay(i.due) }))}</span>` : ''}</li>`).join('');
        return `<section class="mi-card tr-inv" aria-label="${esc(T('tr_inv_h'))}"><h3>${esc(T('tr_inv_from', { who: inv.from || T('n_tr_someone'), plan: inv.plan }))}</h3><p class="mi-muted" style="margin:0">${esc(T(n === 1 ? 'tr_inv_n1' : 'tr_inv_n', { n }))}${inv.note ? ` · ${esc(inv.note)}` : ''}</p>
            ${items ? `<ul class="tr-ul">${items}</ul>` : ''}<p class="mi-muted tr-small">${esc(T('tr_inv_note'))}</p>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="tr-decline" data-id="${inv.id}">${esc(T('tr_decline'))}</button><button type="button" class="mi-btn" data-act="tr-accept" data-id="${inv.id}">${esc(T('tr_accept'))}</button></div>
            <button type="button" class="mi-btn small ghost block" data-act="tr-block" data-id="${inv.id}">${esc(T('tr_block'))}</button></section>`;
    }
    // Los tres números (cuentan PLANES); tocar uno filtra la lista
    function kpis(s, filterable) {
        const items = [['all', 'tr_kpi_all', s ? s.all : 0, ''], ['pending', 'tr_kpi_pending', s ? s.pending : 0, 'wn'], ['done', 'tr_kpi_done', s ? s.done : 0, 'ok']];
        return `<div class="tr-kp" role="group" aria-label="${esc(T('tr_kpi_aria'))}">${items.map(([k, key, n, c]) => (filterable
            ? `<button type="button" class="tr-kt ${c}${C.filter === k ? ' on' : ''}" data-act="tr-filter" data-f="${k}" aria-pressed="${C.filter === k}"><b>${n}</b><small>${esc(T(key))}</small></button>`
            : `<span class="tr-kt ${c}"><b>${n}</b><small>${esc(T(key))}</small></span>`)).join('')}</div>`;
    }
    function areaSeg() {
        return `<div class="tr-seg" role="group" aria-label="${esc(T('tr_area_aria'))}" style="--n:3">${[['all', 'tr_area_all'], ['personal', 'tr_area_personal'], ['work', 'tr_area_work']].map(([k, key]) => `<button type="button" data-act="tr-area" data-a="${k}" aria-pressed="${C.area === k}">${esc(T(key))}</button>`).join('')}</div>`;
    }
    function goalCard(s) {
        const g = s && s.goal;
        if (!g) return `<section class="mi-card tr-goal tr-goal-none"><small class="tr-eyebrow">${ICON_TARGET}<span>${esc(T('tr_goal_h'))}</span></small><p class="mi-muted" style="margin:0">${esc(T('tr_goal_none'))}</p></section>`;
        const line = `${T('tr_goal_line', { done: g.done, total: g.total })} · ${g.grade === null ? T('tr_goal_nograde') : T('tr_goal_grade', { g: g.grade })}`;
        return `<button type="button" class="mi-card tr-goal" data-act="tr-plan" data-id="${g.planId}" aria-label="${esc(T('tr_goal_aria', { name: g.name, pct: g.pct }))}">${donut(g.pct, `${g.pct} %`, `${g.done} / ${g.total}`, 'var(--tr-c)', 'tr-dn-sm')}<span class="tr-goal-t"><small class="tr-eyebrow">${ICON_TARGET}<span>${esc(T('tr_goal_h'))}</span></small><b>${esc(g.name)}</b><span class="tr-goal-l">${esc(line)}</span>${bar(g.pct)}</span></button>`;
    }
    function rings(s) {
        const hasG = s.avg !== null && s.avg !== undefined;
        const pctP = s.all ? Math.round((s.done / s.all) * 100) : 0;
        return `<div class="tr-rings"><div class="tr-ring">${donut(hasG ? s.avg : 0, hasG ? String(s.avg) : '—', hasG ? T('tr_ring_of') : T('tr_ring_nograde'), 'var(--mi-warn)', 'tr-dn-sm')}<small>${esc(T('tr_ring_grade'))}</small></div><span class="tr-vs" aria-hidden="true">vs</span><div class="tr-ring">${donut(pctP, `${pctP} %`, T('tr_ring_plans', { done: s.done, all: s.all }), 'var(--mi-ok)', 'tr-dn-sm')}<small>${esc(T('tr_ring_courses'))}</small></div></div>`;
    }
    function planCard(p) {
        const started = p.sections.some((s) => s.items.some((i) => i.mine && i.status !== 'pending'));
        const st = p.finished ? 'done' : started ? 'progress' : 'new';
        const from = p.self ? T('tr_plan_self') : T('tr_plan_from', { who: p.from || T('n_tr_someone') });
        const line = p.total ? `${T('tr_pc_acts', { done: p.done, total: p.total })} · ${gradeTxt(p.grade)}` : T('tr_pc_noacts');
        return `<button type="button" class="mi-card tr-pc" data-act="tr-plan" data-id="${p.id}"><span class="tr-pc-h"><b>${esc(p.name)}</b>${chip(T(`tr_pc_${st}`), `tr-chip-${st}`)}</span>
            <span class="tr-tgs">${tag(kindLabel(p.kind))}${tag(modeLabel(p.mode))}${tag(areaLabel(p.area), p.area === 'personal' ? 'tr-tg-p' : 'tr-tg-w')}${p.main && !p.finished ? tag(T('tr_goal_h').toLowerCase().replace(/^./, (c) => c.toUpperCase()), 'tr-tg-g') : ''}</span>
            <span class="tr-from">${esc(from)}</span>${bar(p.pct, p.finished ? 'tr-ok' : 'tr-av')}<span class="tr-pc-m">${esc(line)}</span></button>`;
    }
    function mineView() {
        if (!C.mine) return `<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`;
        const inv = C.mine.invites || [];
        const s = sumry() || { all: 0, pending: 0, done: 0, avg: null, goal: null };
        const list = areaPlans().filter((p) => C.filter === 'all' || (C.filter === 'done' ? p.finished : !p.finished)).sort((a, b) => Number(a.finished) - Number(b.finished));
        const hasAny = allPlans().length > 0;
        return `${inv.length ? `<h2 class="tr-h">${esc(T('tr_inv_h'))}</h2>${inv.map(inviteCard).join('')}` : ''}${readyCard()}${CH ? CH.view({ plans: areaPlans(), area: C.area, hasAny, canMake: canMake() }) : ''}
            ${hasAny || canMake() ? `${kpis(s, true)}${goalCard(s)}${areaSeg()}${hasAny ? `<section class="mi-card tr-adv" aria-label="${esc(T('tr_adv_h'))}"><div class="tr-adv-h"><b>${esc(T('tr_adv_h'))}</b><button type="button" class="tr-lk" data-act="tr-avance">${esc(T('tr_adv_all'))}${ICON_NEXT}</button></div>${rings(s)}</section>` : ''}` : ''}
            <h2 class="tr-h">${esc(T('tr_plans_h'))}</h2>
            ${list.length ? list.map(planCard).join('') : `<p class="mi-muted">${esc(hasAny ? T('tr_plans_empty_f') : T(canMake() ? 'tr_mine_empty' : 'tr_mine_empty_closed'))}</p>`}
            ${canMake() ? '' : `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('tr_closed_hint'))}</p><button type="button" class="mi-btn small" data-act="tr-go-svc">${esc(T('tr_go_svc'))}</button></section>`}
            ${bizCard()}`; // el orden de «Para mí» (Daniel, 2026-12-22): gráficos primero, luego los números y la lista de planes, y AL FINAL «De mi negocio»
    }

    // ---- «Mi avance»: cinco gráficas ----
    function avanceView() {
        if (!C.mine) return `<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`;
        const s = sumry() || { all: 0, pending: 0, done: 0, avg: null, goal: null, withGrade: 0, perPlan: [], byMonth: [], byArea: { work: { done: 0, pending: 0 }, personal: { done: 0, pending: 0 } }, upcoming: [] };
        const card = (title, body, extra) => `<section class="mi-card tr-chc"><div class="tr-chh"><b>${esc(title)}</b>${extra || ''}</div>${body}</section>`;
        const g = s.goal;
        const goalBody = g ? `<div class="tr-dnrow">${donut(g.pct, `${g.pct} %`, `${g.done} / ${g.total}`, 'var(--tr-c)')}<div class="tr-dnl"><b>${esc(g.name)}</b>${g.note ? `<span class="mi-muted">${esc(g.note)}</span>` : ''}<span>${esc(g.grade === null ? T('tr_goal_nograde') : T('tr_pv_grade', { g: g.grade }))}</span></div></div><h4 class="tr-h4">${esc(T('tr_av_goal_sections'))}</h4>${g.sections.map((x) => `<div class="tr-sgb"><span>${esc(secName(x))}</span>${bar(x.total ? Math.round((x.done / x.total) * 100) : 0, 'tr-ok')}<b>${esc(T('tr_pv_sec_done', { done: x.done, total: x.total }))}</b></div>`).join('')}` : `<p class="mi-muted" style="margin:0">${esc(T('tr_goal_none'))}</p>`;
        const hasG = s.avg !== null && s.avg !== undefined;
        const vsBody = `<div class="tr-gbig"><b>${hasG ? s.avg : '—'}</b><span>${esc(T('tr_av_avg'))}<br><small>${esc(T('tr_av_avg_sub', { n: s.withGrade || 0, m: s.all }))}</small></span></div>${(s.perPlan || []).map((x) => `<div class="tr-vsr"><span class="tr-vn">${esc(x.name)}</span><div class="tr-vb">${bar(x.pct, 'tr-av')}<em>${x.pct} %</em></div><div class="tr-vb">${x.grade === null ? `<small class="mi-muted">${esc(T('tr_av_nograde'))}</small>` : `<span class="tr-tr" aria-hidden="true"><i class="tr-gr" style="width:${x.grade}%"></i><s class="tr-min" style="left:${x.min}%"></s></span><em>${x.grade}</em>`}</div></div>`).join('')}<div class="tr-lg"><span><i class="tr-av"></i>${esc(T('tr_av_lg_av'))}</span><span><i class="tr-gr"></i>${esc(T('tr_av_lg_gr'))}</span><span><i class="tr-ln"></i>${esc(T('tr_av_lg_min'))}</span></div>`;
        // terminadas por mes: los últimos 6 meses
        const months = (s.byMonth || []); const mx = Math.max(1, ...months.map((m) => m.n));
        const monthBody = `<div class="tr-mbars" role="img" aria-label="${esc(T('tr_av_months'))}">${months.map((m) => `<div class="tr-mc"><b>${m.n || ''}</b><i class="${m.n ? '' : 'z'}" style="height:${m.n ? Math.max(6, Math.round((m.n / mx) * 54)) : 3}px"></i><small>${esc(monthShort(m.month))}</small></div>`).join('')}</div>`;
        // personal y laboral
        const tot = Math.max(1, ...['work', 'personal'].map((a) => (s.byArea[a].done + s.byArea[a].pending)));
        const areaBody = `${['work', 'personal'].map((a) => { const d = s.byArea[a]; const n = d.done + d.pending; return `<div class="tr-hb"><span>${esc(areaLabel(a))}</span><div class="tr-hw" style="width:${Math.round((n / tot) * 100)}%"><i class="ok" style="flex:${d.done}"></i><i class="wn" style="flex:${d.pending}"></i></div><b>${n}</b></div>`; }).join('')}<div class="tr-lg"><span><i class="tr-ok"></i>${esc(T('tr_av_lg_done'))}</span><span><i class="tr-wn"></i>${esc(T('tr_av_lg_pend'))}</span></div>`;
        const next = (s.upcoming || []);
        const nextBody = next.length ? `<div class="tr-tl">${next.map((u) => `<button type="button" class="tr-tp" data-act="tr-act" data-id="${u.itemId}"><i></i><b>${esc(fmtDay(u.due))}</b><span>${esc(T('tr_ac_title', { n: u.num }))} · ${esc(u.title)}<small>${esc(u.plan)} · ${esc(whenTxt(u.due))}</small></span></button>`).join('')}</div>` : `<p class="mi-muted" style="margin:0">${esc(T('tr_av_next_none'))}</p>`;
        return `${backBar(T('tr_av_title'))}${areaSeg()}${kpis(s, false)}${s.all ? `${card(T('tr_av_goal'), goalBody)}${card(T('tr_av_vs'), vsBody)}${card(T('tr_av_months'), monthBody, `<small>${esc(T('tr_av_6m'))}</small>`)}${card(T('tr_av_area'), areaBody)}${card(T('tr_av_next'), nextBody)}` : `<p class="mi-muted">${esc(T('tr_av_empty'))}</p>`}`;
    }

    // ---- un plan (lo que me toca a mí) ----
    const entLabel = (e) => T(`tr_ent_${['none', 'link', 'text', 'file', 'video'].includes(e) ? e : 'none'}`);
    const evLabel = (e) => T(`tr_ev_${['none', 'test', 'review'].includes(e) ? e : 'none'}`);
    function statusChip(it) {
        if (!it.mine) return chip(T('tr_pv_other'), 'tr-chip-other');
        if (it.locked) return chip(it.lock.type === 'section' ? T('tr_pv_depsec', { n: it.lock.num }) : T('tr_pv_dep', { n: it.lock.num }), 'tr-chip-lock');
        if (it.status === 'done') return chip(it.grade !== null ? T('tr_st_graded', { g: it.grade }) : T('tr_st_done'), 'tr-chip-done');
        if (it.status === 'failed') return chip(`${T('tr_st_failed')}${it.grade !== null ? ` · ${it.grade}` : ''}`, 'tr-chip-failed');
        return chip(T(`tr_st_${it.status}`), `tr-chip-${it.status}`);
    }
    function itemRow(it, today, planFrom) {
        const late = it.due && it.due < today && it.status !== 'done' && it.mine;
        const simple = it.mine && !it.locked && it.eval === 'none' && it.entrega === 'none'; // las de antes: «Empezar» y «Ya la terminé» aquí mismo
        const busy = C.markBusy[it.id] ? ' disabled' : '';
        const act = !simple ? '' : (it.status === 'done' ? `<button type="button" class="mi-btn small ghost" data-act="tr-undo" data-id="${it.id}"${busy}>${esc(T('tr_undo'))}</button>`
            : `${it.status === 'pending' ? `<button type="button" class="mi-btn small ghost" data-act="tr-start" data-id="${it.id}"${busy}>${esc(T('tr_start'))}</button>` : ''}<button type="button" class="mi-btn small" data-act="tr-finish" data-id="${it.id}"${busy}>${esc(T('tr_finish'))}</button>`);
        const link = simple && it.url ? `<a class="mi-btn small ghost tr-mat" data-act="tr-material" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${ICON_LINK}<span>${esc(T('tr_open_mat'))}</span></a>` : '';
        const meta = `${it.due ? `<span class="tr-t${late ? ' late' : ''}">${esc(T('tr_due', { d: fmtDay(it.due) }))}${late ? ` · ${esc(T('tr_late'))}` : ''}</span>` : ''}${it.status === 'done' && it.doneAt ? `<span class="tr-t">${esc(T('tr_done_on', { d: fmtStamp(it.doneAt) }))}</span>` : ''}`;
        const state = !it.mine ? 'other' : it.locked ? 'lock' : it.status;
        const inner = `<span class="tr-axn">${it.mine && it.status === 'done' ? ICON_CHECK : it.locked ? ICON_LOCK : it.num}</span><span class="tr-axt"><b>${esc(it.title)}</b><small>${esc(T('tr_pv_ent', { e: entLabel(it.entrega) }))} · ${esc(T('tr_pv_eval', { e: evLabel(it.eval) }))}</small>${meta ? `<span class="tr-meta">${meta}</span>` : ''}</span>${statusChip(it)}`;
        return `<li class="tr-ax tr-ax-${state}">${it.mine ? `<button type="button" class="tr-axm" data-act="tr-act" data-id="${it.id}">${inner}</button>` : `<div class="tr-axm">${inner}</div>`}${act || link ? `<div class="tr-acts">${link}${act}</div>` : ''}</li>`;
    }
    function planDetail() {
        const p = planById(C.planId);
        if (!p) return `${backBar(T('tr_title'))}<p class="mi-muted" role="status">${esc(C.mine ? T('tr_e_NOT_FOUND') : T('tr_loading'))}</p>`;
        const today = todayStr();
        const from = p.self ? T('tr_plan_self') : T('tr_plan_from', { who: p.from || T('n_tr_someone') });
        // «Cómo va este plan» (mi-train-charts.js) va ARRIBA de todo y ya trae el anillo del avance: si se dibuja, el anillo chiquito de esta tarjeta sobra
        const panel = CH ? CH.planView(p) : ''; const ringUp = !!panel && p.total > 0;
        const head = `<section class="mi-card tr-ph${ringUp ? ' tr-ph-nodn' : ''}">${ringUp ? '' : donut(p.pct, `${p.pct} %`, `${p.done} / ${p.total}`, 'var(--tr-c)', 'tr-dn-sm')}<div class="tr-ph-t">${p.note ? `<div class="tr-od"><small>${esc(T('tr_pv_desc'))}</small><span>${esc(p.note)}</span></div>` : ''}<span class="tr-tgs">${tag(kindLabel(p.kind))}${tag(modeLabel(p.mode))}${tag(areaLabel(p.area), p.area === 'personal' ? 'tr-tg-p' : 'tr-tg-w')}</span><span class="tr-from">${esc(from)}</span></div>
            <p class="mi-muted tr-small tr-ph-m">${esc(p.grade === null ? T('tr_goal_nograde') : T('tr_pv_grade', { g: p.grade }))}${p.nextDue ? ` · ${esc(T('tr_pv_due', { d: fmtDay(p.nextDue) }))}` : ''}</p>
            ${p.others > 0 ? `<p class="mi-muted tr-small tr-ph-m">${esc(T(p.others === 1 ? 'tr_pv_others1' : 'tr_pv_others', { n: p.others }))}. ${esc(T('tr_pv_others_note'))}</p>` : ''}
            ${p.finished ? `<p class="tr-okb">${ICON_CHECK}<span>${esc(T('tr_pv_finished'))}</span></p>` : `<button type="button" class="mi-btn small ${p.main ? '' : 'ghost'}" data-act="tr-main" data-id="${p.assignId}" data-on="${p.main ? '0' : '1'}">${ICON_TARGET}<span>${esc(T(p.main ? 'tr_pv_unmain' : 'tr_pv_main'))}</span></button>`}</section>`;
        const secs = p.sections.map((s) => `<section class="tr-sec"><div class="tr-sx${s.locked ? ' lock' : ''}"><b>${esc(secName(s))}</b><small>${esc(T('tr_pv_sec_done', { done: s.done, total: s.total }))}${s.locked ? ` · ${esc(T('tr_pv_depsec', { n: s.depNum }))}` : ''}</small></div>${certRow(s)}<ul class="tr-items">${s.items.map((i) => itemRow(i, today, p.from)).join('')}</ul></section>`).join('');
        const planMat = p.material && p.material.length ? `<section class="mi-card"><h2 class="tr-h">${esc(T('tr_pv_planmat'))}</h2><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_pv_planmat_note'))}</p><div class="tr-ownmat">${matButtons(p.material)}</div></section>` : '';
        return `${backBar(p.name, chip(p.finished ? T('tr_pc_done') : T('tr_pc_progress'), p.finished ? 'tr-chip-done' : 'tr-chip-started'))}${panel}${head}${planMat}${p.total || panel ? '' : `<p class="mi-muted">${esc(T('tr_pv_noacts'))}</p>`}${secs}`;
    }

    // ---- una actividad ----
    const draftOf = (id) => { if (!C.drafts[id]) C.drafts[id] = { url: '', text: '', file: null, busy: false }; return C.drafts[id]; };
    function actDetail() {
        const f = findItem(C.itemId);
        if (!f) return `${backBar(T('tr_title'))}<p class="mi-muted" role="status">${esc(C.mine ? T('tr_e_NOT_FOUND') : T('tr_loading'))}</p>`;
        const { p, s, it } = f; const d = draftOf(it.id);
        const lock = it.locked ? `<p class="tr-lockbox">${ICON_LOCK}<span>${esc(it.lock.type === 'section' ? T('tr_ac_locked_sec', { n: it.lock.num }) : T('tr_ac_locked', { n: it.lock.num }))}</span></p>` : '';
        const head = `<section class="mi-card tr-ah"><b class="tr-at">${esc(it.title)}</b><small class="mi-muted">${esc(T('tr_ac_where', { s: secName(s), p: p.name }))}</small>${it.descr ? `<div class="tr-od"><small>${esc(T('tr_ac_what'))}</small><span>${esc(it.descr)}</span></div>` : ''}${it.due ? `<small class="mi-muted">${esc(T('tr_due', { d: fmtDay(it.due) }))}</small>` : ''}</section>`;
        const planWide = it.mine && !it.locked && p.material && p.material.length ? `<h2 class="tr-h">${esc(T('tr_pv_planmat'))}</h2>${matButtons(p.material)}` : '';
        const material = planWide + ((it.url || (it.material && it.material.length)) ? `<h2 class="tr-h">${esc(T('tr_ac_material'))}</h2>${it.url ? `<a class="mi-btn ghost tr-mat" data-act="tr-material" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${ICON_LINK}<span>${esc(T('tr_open_mat'))}</span></a>` : ''}${matButtons(it.material || [])}` : '');
        let entrega = ''; let evalB = '';
        const open = it.mine && !it.locked;
        const noteLine = it.note ? `<p class="mi-muted tr-small">${esc(T('tr_ac_note', { note: it.note }))}</p>` : '';
        const yours = (it.entregaText || it.entregaUrl || it.entregaFile) ? `<div class="tr-od"><small>${esc(T('tr_ac_yours'))}</small>${it.entregaFile ? matButtons([it.entregaFile]).replace('tr-mat-open', 'tr-ent-view') : ''}${it.entregaText ? `<span>${esc(it.entregaText)}</span>` : ''}${it.entregaUrl ? `<a href="${esc(it.entregaUrl)}" target="_blank" rel="noopener noreferrer">${esc(it.entregaUrl)}</a>` : ''}</div>` : '';
        if (!it.mine) entrega = `<p class="mi-muted">${esc(T('tr_ac_other'))}</p>`;
        else if (it.eval === 'test') {
            const used = it.attemptsUsed || 0;
            let body;
            if (it.status === 'done') body = `<p class="tr-okb">${ICON_CHECK}<span>${esc(T('tr_ac_passed'))} ${esc(T('tr_ac_graded', { g: it.grade }))}</span></p>`;
            else if (it.status === 'failed') body = `<p class="tr-badb"><span>${esc(T('tr_ac_notpassed'))} ${esc(it.grade !== null ? T('tr_ac_graded', { g: it.grade }) : '')} ${esc(T('tr_ac_noattempts'))}</span></p>`;
            else body = `${used > 0 && it.grade !== null ? `<p class="mi-muted tr-small">${esc(T('tr_ac_graded', { g: it.grade }))} · ${esc(T('tr_ac_ev_tries_used', { k: used, n: it.attempts }))}</p>` : ''}${open ? `<button type="button" class="mi-btn block" data-act="tr-test-start" data-id="${it.id}"${C.busy ? ' disabled' : ''}>${esc(C.busy ? T('tr_t_starting') : T('tr_ac_do_test'))}</button>` : ''}`;
            evalB = `<h2 class="tr-h">${esc(T('tr_ac_eval'))}</h2><section class="mi-card tr-ev"><b>${esc(T('tr_ac_ev_test', { n: it.questions }))}</b><span class="mi-muted tr-small">${esc(T('tr_ac_ev_min', { n: it.passMin }))} · ${esc(T('tr_ac_ev_tries', { k: Math.min(used + 1, it.attempts), n: it.attempts }))}</span>${body}${noteLine}</section>`;
        } else {
            // sin prueba: la entrega (liga o texto) o «Ya la terminé»
            if (it.entrega === 'none') {
                if (it.eval === 'none') {
                    entrega = `<p class="mi-muted tr-small">${esc(T('tr_ac_no_ent'))}</p>${open ? (it.status === 'done' ? `<button type="button" class="mi-btn small ghost" data-act="tr-undo" data-id="${it.id}">${esc(T('tr_undo'))}</button>` : `<div class="tr-acts">${it.status === 'pending' ? `<button type="button" class="mi-btn small ghost" data-act="tr-start" data-id="${it.id}">${esc(T('tr_start'))}</button>` : ''}<button type="button" class="mi-btn small" data-act="tr-finish" data-id="${it.id}">${esc(T('tr_finish'))}</button></div>`) : ''}`;
                } else if (['pending', 'started', 'returned'].includes(it.status) && open) entrega = `${it.status === 'returned' ? `<p class="tr-warnb">${esc(it.note ? T('tr_ac_fix', { note: it.note }) : T('tr_ac_fix0'))}</p>` : ''}<button type="button" class="mi-btn block" data-act="tr-finish" data-id="${it.id}">${esc(T('tr_finish'))}</button>`;
            } else if (['pending', 'started', 'returned'].includes(it.status) && open) {
                entrega = `${it.status === 'returned' ? `<p class="tr-warnb">${esc(it.note ? T('tr_ac_fix', { note: it.note }) : T('tr_ac_fix0'))}</p>` : ''}${(it.entrega === 'file' || it.entrega === 'video') ? fileEntregaBlock(it, d) : `<div class="mi-field tr-in">${it.entrega === 'link' ? `<input type="url" inputmode="url" autocomplete="off" maxlength="500" placeholder="${esc(T('tr_ac_url'))}" aria-label="${esc(T('tr_ac_url'))}" data-trd="url" data-id="${it.id}" value="${esc(d.url)}">` : `<textarea rows="4" maxlength="2000" placeholder="${esc(T('tr_ac_text'))}" aria-label="${esc(T('tr_ac_text'))}" data-trd="text" data-id="${it.id}">${esc(d.text)}</textarea>`}</div>`}<button type="button" class="mi-btn block" data-act="tr-entregar" data-id="${it.id}"${d.busy ? ' disabled' : ''}>${esc(d.busy ? T('tr_ac_sending') : T('tr_ac_send'))}</button>`;
            }
            if (it.status === 'submitted') entrega = `<p class="tr-infob">${esc(T('tr_ac_sent'))}</p>${yours}`;
            else if (it.status === 'done' && (it.entregaText || it.entregaUrl || it.entregaFile)) entrega = yours;
            else if (it.status === 'failed') entrega = yours;
            if (!entrega && it.status === 'done') entrega = `<p class="tr-okb">${ICON_CHECK}<span>${esc(T('tr_ac_passed'))}</span></p>`;
            const ev = it.eval === 'review' ? `<b>${esc(p.from ? T('tr_ac_ev_review', { who: p.from }) : T('tr_ac_ev_review0'))}</b><span class="mi-muted tr-small">${esc(T('tr_ac_ev_min', { n: it.passMin }))}</span>${it.status === 'done' || it.status === 'failed' ? `<p class="${it.status === 'done' ? 'tr-okb' : 'tr-badb'}"><span>${esc(it.status === 'done' ? T('tr_ac_passed') : T('tr_ac_notpassed'))} ${esc(it.grade !== null ? T('tr_ac_graded', { g: it.grade }) : '')}</span></p>` : ''}${noteLine}` : `<b>${esc(T('tr_ac_ev_none'))}</b>`;
            evalB = it.eval === 'none' && it.entrega === 'none' ? '' : `<h2 class="tr-h">${esc(T('tr_ac_eval'))}</h2><section class="mi-card tr-ev">${ev}</section>`;
        }
        return `${backBar(T('tr_ac_title', { n: it.num }), statusChip(it))}${lock}${head}${material}${it.eval === 'test' ? '' : `<h2 class="tr-h">${esc(T('tr_ac_entrega'))}</h2><section class="mi-card tr-en">${entrega}</section>`}${evalB}`;
    }

    // ---- la prueba, una pregunta a la vez ----
    function testView() {
        const t = C.test;
        if (!t) return `<p class="mi-muted" role="status">${esc(T('tr_t_starting'))}</p>`;
        const q = t.questions[t.idx]; const n = t.questions.length; const sel = t.answers[q.id];
        const last = t.idx === n - 1;
        const opts = q.options.map((o, i) => `<button type="button" class="tr-op${sel === i ? ' sel' : ''}" data-act="tr-pick" data-i="${i}" role="radio" aria-checked="${sel === i}" aria-label="${esc(T('tr_t_pick_aria', { n: i + 1 }))}: ${esc(o)}"><i aria-hidden="true"></i><span>${esc(o)}</span></button>`).join('');
        return `${backBar(T('tr_ac_title', { n: t.num }), chip(T('tr_ev_test')))}<section class="mi-card tr-tq"><small>${esc(T('tr_t_q', { i: t.idx + 1, n }))} · ${esc(T('tr_t_try', { k: t.attempt, n: t.attempts }))}</small>${bar(Math.round(((t.idx + 1) / n) * 100))}<b class="tr-qt">${esc(q.text)}</b><div class="tr-ops" role="radiogroup" aria-label="${esc(q.text)}">${opts}</div></section>
            ${t.error ? `<p class="mi-err" role="alert">${esc(t.error)}</p>` : `<p class="mi-muted tr-small">${esc(sel === undefined ? T('tr_t_pick') : T('tr_t_hint'))}</p>`}
            <div class="row tr-trow">${t.idx > 0 ? `<button type="button" class="mi-btn ghost" data-act="tr-tprev">${esc(T('tr_t_prev'))}</button>` : ''}<button type="button" class="mi-btn" data-act="tr-tnext"${sel === undefined || t.busy ? ' disabled' : ''}>${esc(t.busy ? T('tr_t_finishing') : last ? T('tr_t_finish') : T('tr_t_next'))}</button></div>
            <button type="button" class="mi-btn small ghost block" data-act="tr-tleave">${esc(T('tr_t_leave'))}</button>`;
    }
    function resultView() {
        const r = C.result;
        if (!r) return `<p class="mi-muted">${esc(T('tr_loading'))}</p>`;
        const head = r.passed ? `<div class="tr-okb tr-okh">${ICON_CHECK}<span><b>${esc(T('tr_r_ok'))}</b><small>${esc(T('tr_ac_title', { n: r.num }))} · ${esc(r.title)}</small></span></div>`
            : `<div class="tr-badb tr-okh"><span><b>${esc(r.status === 'failed' ? T('tr_r_failed') : T('tr_r_retry'))}</b><small>${esc(T('tr_ac_title', { n: r.num }))} · ${esc(r.title)}</small></span></div>`;
        const left = r.attemptsLeft > 0 && !r.passed && r.status === 'started' ? `<p class="tr-small">${esc(T(r.attemptsLeft === 1 ? 'tr_r_left1' : 'tr_r_left', { n: r.attemptsLeft }))}</p>` : '';
        const pl = r.plan || {};
        return `${head}<section class="mi-card tr-res">${donut(r.grade, String(r.grade), T('tr_r_of'), r.passed ? 'var(--mi-ok)' : 'var(--mi-bad)')}<div class="tr-dnl"><span>${esc(T('tr_r_grade'))}: <b>${r.grade}</b> ${esc(T('tr_r_of'))}</span><span class="mi-muted">${esc(T('tr_r_hits', { h: r.hits, n: r.total }))}</span><span class="mi-muted">${esc(T('tr_r_min', { n: r.passMin }))}</span><span class="mi-muted">${esc(T('tr_r_try', { k: r.attempt, n: r.attempts }))}</span></div></section>${left}${resultReady(r)}
            <section class="mi-card tr-chc"><div class="tr-chh"><b>${esc(T('tr_r_goal'))}</b></div><div class="tr-sgb2"><span>${esc(T('tr_r_before'))}</span>${bar(pl.pctBefore || 0)}<b>${pl.pctBefore || 0} %</b></div><div class="tr-sgb2"><span>${esc(T('tr_r_now'))}</span>${bar(pl.pctAfter || 0)}<b>${pl.pctAfter || 0} %</b></div></section>
            ${r.passed ? '' : `<p class="mi-muted tr-small">${esc(T('tr_r_nochange'))}</p>`}
            ${r.next && r.passed ? `<button type="button" class="mi-btn block" data-act="tr-res-next" data-id="${r.next.id}">${esc(T('tr_r_next', { n: r.next.num }))}</button>` : ''}${r.status === 'started' ? `<button type="button" class="mi-btn block" data-act="tr-res-again" data-id="${r.itemId}">${esc(T('tr_r_again'))}</button>` : ''}<button type="button" class="mi-btn ${r.next && r.passed ? 'ghost ' : 'ghost '}block" data-act="tr-res-plan" data-id="${pl.id || 0}">${esc(T('tr_r_back'))}</button>`;
    }

    const secLabel = (sec) => (sec && sec.title ? sec.title : T('tr_sec_n', { n: (sec && sec.num) || 1 }));
    const fmtFull = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? '' : new Date(t).toLocaleDateString(H.locale(), { day: 'numeric', month: 'long', year: 'numeric' }); }; // el servidor guarda UTC; aquí sale en la hora de la persona
    const sigBox = (src, alt) => (src ? `<span class="tr-sigbox"><img src="${esc(src)}" alt="${esc(alt)}"></span>` : '');
    const newPad = () => ({ strokes: [], cur: null });
    const padPoints = () => (C.pad ? C.pad.strokes.reduce((n, st) => n + st.length, 0) : 0);
    const padReady = () => padPoints() >= 10; // un toquecito suelto no es una firma
    function syncPad() {
        const go2 = document.getElementById('tr-pad-go'); if (go2) go2.disabled = !padReady() || !!C.sigBusy || !!(C.sign && C.sign.busy);
        const clr = document.getElementById('tr-pad-clear'); if (clr) clr.disabled = padPoints() === 0;
    }
    function padBox() {
        return `<div class="tr-pad"><canvas id="tr-pad" width="600" height="200" role="img" aria-label="${esc(T('tr_pad_aria'))}"></canvas><span class="tr-pad-x" aria-hidden="true">✕</span></div>
            <p class="mi-muted tr-small" style="margin:0">${esc(T('tr_pad_hint'))}</p>
            <button type="button" class="mi-btn small ghost" id="tr-pad-clear" data-act="tr-pad-clear"${padPoints() ? '' : ' disabled'}>${esc(T('tr_pad_clear'))}</button>`;
    }
    function afterRender() {
        const cv = document.getElementById('tr-pad');
        if (!cv || !C.pad || cv.dataset.bound === '1') return;
        cv.dataset.bound = '1';
        const g = cv.getContext('2d'); if (!g) return;
        const pad = C.pad;
        g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#1b1b1b'; g.fillStyle = '#1b1b1b';
        const dot = (p) => { g.beginPath(); g.arc(p[0], p[1], 2.5, 0, Math.PI * 2); g.fill(); };
        const seg = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
        pad.strokes.forEach((st) => { if (st.length === 1) dot(st[0]); else for (let k = 1; k < st.length; k += 1) seg(st[k - 1], st[k]); });
        const pt = (e) => { const r = cv.getBoundingClientRect(); const w = r.width || cv.width; const h = r.height || cv.height; return [Math.max(0, Math.min(cv.width, ((e.clientX - r.left) * cv.width) / w)), Math.max(0, Math.min(cv.height, ((e.clientY - r.top) * cv.height) / h))]; };
        cv.addEventListener('pointerdown', (e) => {
            if (C.pad !== pad || (typeof e.button === 'number' && e.button > 0)) return;
            e.preventDefault();
            try { cv.setPointerCapture(e.pointerId); } catch { /* sin captura: sigue dibujando mientras el dedo esté dentro del recuadro */ }
            const p = pt(e); pad.cur = [p]; pad.strokes.push(pad.cur); dot(p);
        });
        cv.addEventListener('pointermove', (e) => {
            if (C.pad !== pad || !pad.cur) return;
            e.preventDefault();
            const p = pt(e); const last = pad.cur[pad.cur.length - 1];
            if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 1) return;
            pad.cur.push(p); seg(last, p);
        });
        const end = () => { if (C.pad !== pad || !pad.cur) return; pad.cur = null; syncPad(); };
        cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('lostpointercapture', end);
        syncPad();
    }
    async function loadSig() {
        try { const out = await H.api('GET', '/training/signature'); C.sig = out.signature || null; }
        catch (e) { if (bad(e, true)) { repaint(); return; } }
        repaint();
    }
    async function loadCerts() {
        loadExt();
        try { const out = await H.api('GET', '/training/certificates'); C.certs = out.certs || []; C.error = ''; C.offlineShown = false; }
        catch (e) { if (bad(e, true)) { repaint(); return; } C.error = err(e); C.offlineShown = offline(); }
        repaint();
    }
    async function loadCert(id) {
        try { const out = await H.api('GET', `/training/certificates/${id}`); if (C.certId === id) { C.cert = out.cert; C.error = ''; } }
        catch (e) { if (bad(e, true)) { repaint(); return; } C.error = err(e); }
        repaint();
    }
    function mysigView() {
        const cur = C.sig ? `<div class="tr-sigcur"><small>${esc(T('tr_mysig_cur'))}</small>${sigBox(C.sig, T('tr_sig_img'))}</div>` : '';
        return `${backBar(T('tr_mysig_title'))}<section class="mi-card tr-fs"><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_mysig_hint'))}</p>${cur}${padBox()}</section>
            ${C.padError ? `<p class="mi-err" role="alert">${esc(C.padError)}</p>` : ''}
            <button type="button" class="mi-btn block" id="tr-pad-go" data-act="tr-sig-save"${padReady() && !C.sigBusy ? '' : ' disabled'}>${esc(C.sigBusy ? T('tr_mysig_saving') : T('tr_mysig_save'))}</button>`;
    }
    async function saveSig() {
        if (C.sigBusy || !padReady()) return;
        const cv = document.getElementById('tr-pad'); if (!cv) return;
        const data = cv.toDataURL('image/png');
        C.sigBusy = true; C.padError = ''; H.render();
        try { const out = await H.api('PUT', '/training/signature', { signature: data }); C.sig = out.signature || null; C.sigBusy = false; H.toast(T('tr_mysig_saved')); back(); }
        catch (e) { C.sigBusy = false; if (bad(e, true)) return; C.padError = err(e); H.render(); }
    }
    async function openSign(secId) {
        C.sign = { secId, info: null, busy: false, error: '' }; C.padError = '';
        go('sign', { secId, pad: newPad() });
        try { const info = await H.api('GET', `/training/sections/${secId}/sign-info`); if (C.sign && C.sign.secId === secId) C.sign.info = info; }
        catch (e) {
            if (e && e.code === 'ALREADY' && e.certId) { C.sign = null; C.pad = null; C.cert = null; C.screen = 'cert'; C.certId = e.certId; H.render(); loadCert(e.certId); return; }
            C.sign = null; C.pad = null;
            if (!bad(e)) { back(); }
            return;
        }
        repaint();
    }
    function signView() {
        const sg = C.sign;
        if (!sg || !sg.info) return `${backBar(T('tr_sn_title'))}<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`;
        const i = sg.info; const tr = i.trainer;
        const trainer = tr ? `<section class="mi-card tr-fs"><span class="mi-label">${esc(T('tr_sn_trainer_h'))}</span>${tr.signature ? sigBox(tr.signature, T('tr_cc_trainer')) : `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_sn_trainer_nosig'))}</p>`}<b>${esc(tr.name)}</b><small class="mi-muted">${esc(T('tr_cc_trainer'))}</small></section>` : `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_sn_self'))}</p>`;
        return `${backBar(T('tr_sn_title'))}<div class="tr-okb tr-okh">${ICON_CHECK}<span><b>${esc(T('tr_sn_done'))}</b><small>${esc(secLabel(i.section))} · ${esc(i.plan.name)}</small></span></div>
            <p class="tr-small" style="margin:0">${esc(i.grade === null || i.grade === undefined ? T('tr_cc_nograde') : T('tr_cc_grade', { g: i.grade }))}</p>${trainer}
            <section class="mi-card tr-fs"><span class="mi-label">${esc(T('tr_sn_yours'))}</span><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_sn_intro'))}</p>${padBox()}</section>
            <p class="mi-muted tr-small" style="margin:0">${esc(T('tr_sn_legal'))}</p>
            ${sg.error ? `<p class="mi-err" role="alert">${esc(sg.error)}</p>` : ''}
            <button type="button" class="mi-btn block" id="tr-pad-go" data-act="tr-sign-do"${padReady() && !sg.busy ? '' : ' disabled'}>${esc(sg.busy ? T('tr_sn_busy') : T('tr_sn_go'))}</button>`;
    }
    async function doSign() {
        const sg = C.sign; if (!sg || sg.busy || !padReady()) return;
        const cv = document.getElementById('tr-pad'); if (!cv) return;
        const data = cv.toDataURL('image/png');
        sg.busy = true; sg.error = ''; H.render();
        try {
            const out = await H.api('POST', `/training/sections/${sg.secId}/sign`, { signature: data });
            setMine(out); H.reloadMe(); H.toast(T('tr_sn_issued'));
            C.sign = null; C.pad = null; C.cert = null; C.certs = null; C.screen = 'cert'; C.certId = out.cert.id; H.render(); window.scrollTo(0, 0); loadCert(out.cert.id);
        } catch (e) {
            sg.busy = false;
            if (e && e.code === 'ALREADY') { C.sign = null; C.pad = null; back(); loadMine(); return; }
            if (bad(e, true)) return;
            sg.error = err(e); H.render();
            if (e && ['NOT_FOUND', 'NOT_DONE'].includes(e.code)) loadMine();
        }
    }
    const qrOk = (svgStr) => typeof svgStr === 'string' && /^<svg [^<>]*><path fill="currentColor" d="[A-Za-z0-9 .\-]*"\/><\/svg>$/.test(svgStr);
    function certCard(c) {
        const sig = (src, name, role) => `<div class="tr-cc-s">${src ? `<span class="tr-cc-img"><img src="${esc(src)}" alt="${esc(`${role}: ${name}`)}"></span>` : '<span class="tr-cc-img none"></span>'}<b>${esc(name)}</b><small>${esc(role)}</small></div>`;
        const sigs = c.trainer ? `<div class="tr-cc-sigs">${sig(c.trainerSig, c.trainer, T('tr_cc_trainer'))}${sig(c.personSig, c.person, T('tr_cc_person'))}</div>` : `<div class="tr-cc-sigs one">${sig(c.personSig, c.person, T('tr_cc_only'))}</div>`;
        return `<article class="tr-cc" aria-label="${esc(T('tr_cc_title'))}"><small class="tr-cc-iss">${esc(T('tr_cc_issuer'))}</small><h2>${esc(T('tr_cc_title'))}</h2><span class="tr-cc-to">${esc(T('tr_cc_to'))}</span><b class="tr-cc-name">${esc(c.person)}</b>
            <span class="tr-cc-to">${esc(T('tr_cc_done'))}</span><b class="tr-cc-sec">«${esc(secLabel(c.section))}»</b><span class="tr-cc-to">${esc(T('tr_cc_of'))} «${esc(c.plan.name)}»</span>
            <span class="tr-cc-g">${esc(c.grade === null || c.grade === undefined ? T('tr_cc_nograde') : T('tr_cc_grade', { g: c.grade }))}</span><span class="tr-cc-d">${esc(fmtFull(c.issuedAt))}</span>${sigs}
            <div class="tr-cc-v">${qrOk(c.qr) ? `<span class="tr-cc-qr" role="img" aria-label="${esc(T('tr_cc_qr'))}">${c.qr}</span>` : ''}<span class="tr-cc-f"><small>${esc(T('tr_cc_folio'))}</small><b>${esc(c.folio)}</b><small>${esc(T('tr_cc_scan'))}</small></span></div>
            <p class="tr-cc-legal">${esc(T('tr_cc_legal'))}</p></article>`;
    }
    function certView() {
        const c = C.cert && C.cert.id === C.certId ? C.cert : null;
        if (!c) return `${backBar(T('tr_cc_title'))}${C.error ? '' : `<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`}`;
        return `${backBar(T('tr_cc_title'))}${certCard(c)}
            <div class="row"><button type="button" class="mi-btn" data-act="tr-cert-pdf">${esc(T('tr_cert_pdf'))}</button><button type="button" class="mi-btn ghost" data-act="tr-cert-share">${esc(T('tr_cert_share'))}</button></div>
            <a class="mi-btn small ghost block" data-act="tr-cert-verify" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${ICON_LINK}<span>${esc(T('tr_cert_verify'))}</span></a>
            <button type="button" class="mi-btn small danger block" data-act="tr-cert-del-ask">${esc(T('tr_cert_del'))}</button>`;
    }
    const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
    const pdfName = (c) => `${H.lang() === 'en' ? 'certificate' : 'certificado'}-${c.folio}.pdf`;
    async function fetchPdf(c) {
        const res = await H.rawGet(`/training/certificates/${c.id}/pdf?lang=${H.lang()}&tz=${encodeURIComponent(tzName())}`);
        if (!res.ok) { const data = await res.json().catch(() => ({})); throw { code: data.code || 'ERROR', status: res.status }; }
        return res.blob();
    }
    async function downloadPdf() {
        const c = C.cert; if (!c || C.pdfBusy) return; C.pdfBusy = true;
        try { const blob = await fetchPdf(c); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = pdfName(c); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); H.toast(T('tr_cert_pdf_done')); }
        catch (e) { bad(e); }
        C.pdfBusy = false;
    }
    async function shareCert() {
        const c = C.cert; if (!c || C.pdfBusy) return; C.pdfBusy = true;
        const title = T('tr_cert_share_title'); const text = T('tr_cert_share_text', { sec: secLabel(c.section), plan: c.plan.name });
        const aborted = (e) => !!(e && e.name === 'AbortError');
        try {
            if (navigator.share && navigator.canShare) {
                try { const blob = await fetchPdf(c); const file = new File([blob], pdfName(c), { type: 'application/pdf' }); if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title, text }); C.pdfBusy = false; return; } } catch (e) { if (aborted(e)) { C.pdfBusy = false; return; } }
            }
            if (navigator.share) { try { await navigator.share({ title, text, url: c.url }); C.pdfBusy = false; return; } catch (e) { if (aborted(e)) { C.pdfBusy = false; return; } } }
            await navigator.clipboard.writeText(c.url); H.toast(T('tr_cert_copied'));
        } catch { H.toast(T('tr_cert_copy_err')); }
        C.pdfBusy = false;
    }
    function certsView() {
        const sigCard = `<section class="mi-card tr-sigc" aria-label="${esc(T('tr_sig_h'))}"><div class="tr-chh"><b>${esc(T('tr_sig_h'))}</b></div>${C.sig === undefined ? `<p class="mi-muted tr-small" role="status" style="margin:0">${esc(T('tr_loading'))}</p>`
            : C.sig ? `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_sig_have'))}</p>${sigBox(C.sig, T('tr_sig_img'))}<div class="row"><button type="button" class="mi-btn small ghost" data-act="tr-mysig">${ICON_PEN}<span>${esc(T('tr_sig_change'))}</span></button><button type="button" class="mi-btn small danger" data-act="tr-sigdel-ask">${esc(T('tr_sig_del'))}</button></div>`
                : `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_sig_none'))}</p><button type="button" class="mi-btn small" data-act="tr-mysig">${ICON_PEN}<span>${esc(T('tr_sig_draw'))}</span></button>`}</section>`;
        if (!C.certs) return `${sigCard}<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`;
        const list = C.certs.filter((c) => C.area === 'all' || c.area === C.area);
        const items = list.map((c) => `<button type="button" class="mi-card tr-pc tr-ci" data-act="tr-cert-open" data-id="${c.id}"><span class="tr-pc-h"><b>${esc(secLabel(c.section))}</b>${chip(c.grade === null || c.grade === undefined ? T('tr_cc_nograde') : `${c.grade} / 100`, 'tr-chip-done')}</span>
            <span class="tr-from">${esc(c.plan.name)}</span><span class="tr-tgs">${tag(areaLabel(c.area), c.area === 'personal' ? 'tr-tg-p' : 'tr-tg-w')}</span><span class="tr-pc-m">${esc(T('tr_cl_issued', { d: fmtFull(c.issuedAt) }))} · ${esc(c.folio)}</span></button>`).join('');
        return `${sigCard}${areaSeg()}${items || (C.ext && C.ext.length ? '' : `<p class="mi-muted">${esc(C.certs.length ? T('tr_certs_empty_f') : T('tr_certs_empty'))}</p>`)}${extSection()}`;
    }
    function readyCard() {
        const rows = [];
        allPlans().forEach((p) => p.sections.forEach((s) => { if (s.certState === 'ready') rows.push([p, s]); }));
        if (!rows.length) return '';
        return `<section class="mi-card tr-ready" aria-label="${esc(T('tr_ready_h'))}"><h3>${ICON_PEN}<span>${esc(T('tr_ready_h'))}</span></h3>${rows.map(([p, s]) => `<div class="tr-cr ready"><span>${esc(secLabel(s))} · ${esc(p.name)}</span><button type="button" class="mi-btn small" data-act="tr-sign-open" data-id="${s.id}">${esc(T('tr_pv_cert_sign'))}</button></div>`).join('')}</section>`;
    }
    const certRow = (s) => {
        if (!s.cert) return '';
        if (s.certState === 'issued') return `<div class="tr-cr ok">${ICON_CHECK}<span>${esc(T('tr_pv_cert_issued'))}</span><button type="button" class="mi-btn small ghost" data-act="tr-cert-open" data-id="${s.certId}">${esc(T('tr_pv_cert_view'))}</button></div>`;
        if (s.certState === 'ready') return `<div class="tr-cr ready">${ICON_PEN}<span>${esc(T('tr_pv_cert_ready'))}</span><button type="button" class="mi-btn small" data-act="tr-sign-open" data-id="${s.id}">${esc(T('tr_pv_cert_sign'))}</button></div>`;
        return `<div class="tr-cr">${ICON_CERT}<span>${esc(T('tr_pv_cert_pending'))}</span></div>`;
    };
    function resultReady(r) {
        const f = findItem(r.itemId);
        return f && f.s && f.s.certState === 'ready' ? `<section class="mi-card tr-ready"><h3>${ICON_PEN}<span>${esc(T('tr_pv_cert_ready'))}</span></h3><button type="button" class="mi-btn block" data-act="tr-sign-open" data-id="${f.s.id}">${esc(T('tr_pv_cert_sign'))}</button></section>` : '';
    }
    function ownerCert(p, s) {
        const others = p.assigns.some((a) => !a.self && (a.status === 'accepted' || a.status === 'pending'));
        const chips = `<div class="tr-chips" role="group" aria-label="${esc(T('tr_op_cert'))}">${[['1', T('tr_f_cert_yes'), !!s.cert], ['0', T('tr_f_cert_no'), !s.cert]].map(([v, l, on]) => `<button type="button" class="tr-fc${on ? ' on' : ''}" data-act="tr-seccert" data-id="${s.id}" data-on="${v}" aria-pressed="${on}">${esc(l)}</button>`).join('')}</div>`;
        const warn = s.cert && others && !s.hasSig ? `<p class="mi-err tr-small" role="alert" style="margin:0">${esc(T('tr_op_cert_nosig'))}</p><button type="button" class="mi-btn small" data-act="tr-mysig">${ICON_PEN}<span>${esc(T('tr_sig_draw'))}</span></button>` : '';
        const people = s.cert ? p.assigns.filter((a) => a.status === 'accepted' && (a.items || []).some((x) => s.items.some((i) => i.id === x.itemId))) : [];
        const issued = people.length ? `<ul class="tr-cps" aria-label="${esc(T('tr_op_cert_who'))}">${people.map((a) => { const done = (a.certs || []).includes(s.id); return `<li class="${done ? 'ok' : ''}">${done ? ICON_CHECK : ''}<span>${esc(a.self ? T('tr_p_me') : who(a))}</span><small>${esc(done ? T('tr_op_cert_who') : T('tr_op_cert_wait'))}</small></li>`; }).join('')}</ul>` : '';
        return `<div class="tr-oc"><span class="mi-label">${esc(T('tr_op_cert'))}</span>${chips}${warn}${issued}</div>`;
    }
    async function setSecCert(secId, on) {
        const p = oplanById(C.oplanId); if (!p) return;
        try { const out = await H.api('PUT', `/training/plans/${p.id}/sections/${secId}`, { cert: !!on }); C.plans = out.plans || []; C.toGrade = out.toGrade || []; saveCache(); H.toast(T(on ? 'tr_op_cert_on' : 'tr_op_cert_off')); }
        catch (e) {
            if (e && e.code === 'SIGNATURE_NEEDED') { H.toast(err(e)); C.padError = ''; go('mysig', { pad: newPad() }); return; } // se pide la firma primero; al guardarla se regresa aquí
            bad(e); if (e && e.code === 'NOT_FOUND') loadPlans();
        }
        repaint();
    }
    const hasCertSec = (f) => f.sections.some((s) => s.cert);
    function tsigBlock(f) {
        if (!hasCertSec(f)) return '';
        if (!filledPeople(f).length) return `<section class="mi-card tr-fs"><b>${esc(T('tr_f_tsig_h'))}</b><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_f_tsig_solo'))}</p></section>`;
        const body = C.sig ? `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_f_tsig_have'))}</p>${sigBox(C.sig, T('tr_sig_img'))}<button type="button" class="mi-btn small ghost" data-act="tr-mysig">${ICON_PEN}<span>${esc(T('tr_sig_change'))}</span></button>`
            : `<p class="mi-muted tr-small" style="margin:0">${esc(C.sig === undefined ? T('tr_loading') : T('tr_f_tsig_need'))}</p>${C.sig === null ? `<button type="button" class="mi-btn small" data-act="tr-mysig">${ICON_PEN}<span>${esc(T('tr_sig_draw'))}</span></button>` : ''}`;
        return `<section class="mi-card tr-fs"><b>${esc(T('tr_f_tsig_h'))}</b>${body}</section>`;
    }

    // ---- «Que asigné» ----
    const gKey = (g) => `${g.assignId}:${g.itemId}`;
    function gradeCard(g) {
        const k = gKey(g); const d = C.grading[k] || (C.grading[k] = { grade: '', note: '', busy: false });
        const n = d.grade === '' ? NaN : Number(d.grade);
        const verdict = verdictHtml(n, g.passMin);
        return `<section class="mi-card tr-gc"><div class="tr-pc-h"><b>${esc(g.who)}</b>${chip(T('tr_st_submitted'), 'tr-chip-submitted')}</div><small class="mi-muted">${esc(T('tr_gr_plan', { p: g.plan, a: g.avance }))}</small>
            <b class="tr-gact">${esc(T('tr_gr_act', { n: g.num, t: g.title }))}</b>
            <div class="tr-od"><small>${esc(T('tr_gr_theirs'))}</small>${g.text ? `<span>${esc(g.text)}</span>` : ''}${g.url ? `<a class="mi-btn small ghost tr-mat" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${ICON_LINK}<span>${esc(T('tr_gr_open'))}</span></a>` : ''}${g.file ? matButtons([g.file]).replace('tr-mat-open', 'tr-gr-view') : ''}${!g.text && !g.url && !g.file ? `<span class="mi-muted">${esc(T('tr_gr_nothing'))}</span>` : ''}</div>
            <div class="mi-field tr-in"><label for="mi-tr-g-${g.assignId}-${g.itemId}">${esc(T('tr_gr_grade'))}</label><div class="tr-gin"><input id="mi-tr-g-${g.assignId}-${g.itemId}" type="number" inputmode="numeric" min="0" max="100" step="1" data-trg="grade" data-k="${k}" data-min="${g.passMin}" value="${esc(d.grade)}">${verdict}</div></div>
            <div class="mi-field tr-in"><label for="mi-tr-n-${g.assignId}-${g.itemId}">${esc(T('tr_gr_note'))}</label><textarea id="mi-tr-n-${g.assignId}-${g.itemId}" rows="2" maxlength="500" data-trg="note" data-k="${k}">${esc(d.note)}</textarea></div>
            <div class="row"><button type="button" class="mi-btn ghost" data-act="tr-fix" data-a="${g.assignId}" data-id="${g.itemId}"${d.busy ? ' disabled' : ''}>${esc(T('tr_gr_fix'))}</button><button type="button" class="mi-btn" data-act="tr-grade" data-a="${g.assignId}" data-id="${g.itemId}"${d.busy ? ' disabled' : ''}>${esc(T('tr_gr_do'))}</button></div><p class="mi-muted tr-small">${esc(T('tr_gr_priv'))}</p></section>`;
    }
    function personRow(a) {
        const st = a.status === 'declined' ? T('tr_s_declined') : a.status === 'pending' ? T('tr_s_wait') : !a.total ? T('tr_s_none') : a.done >= a.total ? T('tr_s_all') : a.done || a.started ? T('tr_s_prog', { done: a.done, total: a.total }) : T('tr_s_none');
        const cls = a.status === 'declined' ? 'no' : a.status === 'pending' ? 'wait' : a.total && a.done >= a.total ? 'ok' : '';
        const gr = a.status === 'accepted' && a.grade !== null && a.grade !== undefined ? ` · ${T('tr_s_grade', { g: a.grade })}` : '';
        return `<li class="tr-person"><span class="tr-pn">${esc(a.self ? T('tr_p_me') : who(a))}</span><span class="tr-chip ${cls}">${esc(st + gr)}</span>${a.self ? '' : `<button type="button" class="mi-icon-btn tr-x" data-act="tr-rmassign" data-id="${a.id}" aria-label="${esc(T('tr_rm_person'))}">${ICON_X}</button>`}</li>`;
    }
    function assignedPlan(p) {
        const hasSelf = p.assigns.some((a) => a.self);
        const nItems = p.items.length; const nSec = p.sections.length;
        return `<section class="mi-card tr-plan"><div class="tr-plan-h"><h3>${esc(p.name)}</h3>${chip(T(nItems === 1 ? 'tr_p_items1' : 'tr_p_items', { n: nItems }))}</div>
            <span class="tr-tgs">${tag(kindLabel(p.kind))}${tag(modeLabel(p.mode))}${tag(areaLabel(p.area), p.area === 'personal' ? 'tr-tg-p' : 'tr-tg-w')}${tag(T(nSec === 1 ? 'tr_p_secs1' : 'tr_p_secs', { n: nSec }))}</span>
            ${p.note ? `<p class="mi-muted" style="margin:0">${esc(p.note)}</p>` : ''}
            <h4 class="tr-h4">${esc(T('tr_p_people'))}</h4><ul class="tr-people">${p.assigns.map(personRow).join('') || '<li class="mi-muted">—</li>'}</ul>
            <button type="button" class="mi-btn small block" data-act="tr-oplan" data-id="${p.id}">${esc(T('tr_op_view'))}</button>
            <div class="row"><button type="button" class="mi-btn small ghost" data-act="tr-addpeople" data-id="${p.id}" data-self="${hasSelf ? '1' : '0'}">${esc(T('tr_add_people'))}</button><button type="button" class="mi-btn small danger" data-act="tr-closeask" data-id="${p.id}">${esc(T('tr_close_plan'))}</button></div></section>`;
    }
    function assignedView() {
        if (!canMake()) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('tr_closed_hint'))}</p><button type="button" class="mi-btn small" data-act="tr-go-svc">${esc(T('tr_go_svc'))}</button></section>`;
        if (!C.plans) return `<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`;
        const n = (C.toGrade || []).length;
        const seg = `<div class="tr-seg" role="group" aria-label="${esc(T('tr_seg_aria'))}" style="--n:2"><button type="button" data-act="tr-seg" data-s="grade" aria-pressed="${C.seg === 'grade'}">${esc(T('tr_seg_grade', { n }))}</button><button type="button" data-act="tr-seg" data-s="plans" aria-pressed="${C.seg === 'plans'}">${esc(T('tr_seg_plans'))}</button></div>`;
        if (C.seg === 'grade') return `${seg}${n ? C.toGrade.map(gradeCard).join('') : `<p class="mi-muted">${esc(T('tr_gr_empty'))}</p>`}`;
        return `${seg}<h2 class="tr-h">${esc(T('tr_asg_h'))}</h2>${C.plans.length ? C.plans.map(assignedPlan).join('') : `<p class="mi-muted">${esc(T('tr_asg_empty'))}</p>`}`;
    }
    // el plan completo, visto por quien lo armó: estructura, pruebas con su respuesta correcta y el avance de cada persona
    function oplanView() {
        const p = oplanById(C.oplanId);
        if (!p) return `${backBar(T('tr_title'))}<p class="mi-muted" role="status">${esc(C.plans ? T('tr_e_NOT_FOUND') : T('tr_loading'))}</p>`;
        const people = p.assigns.filter((a) => a.status === 'accepted');
        const prog = people.length ? `<section class="mi-card tr-chc"><div class="tr-chh"><b>${esc(T('tr_op_people_h'))}</b></div>${people.map((a) => `<div class="tr-sgb"><span>${esc(a.self ? T('tr_p_me') : who(a))}</span>${bar(a.pct || 0, 'tr-ok')}<b>${esc(T('tr_pv_sec_done', { done: a.done || 0, total: a.total || 0 }))}${a.grade !== null && a.grade !== undefined ? ` · ${a.grade}` : ''}</b></div>`).join('')}</section>` : '';
        const secs = p.sections.map((s) => `<section class="tr-sec"><div class="tr-sx"><b>${esc(secName(s))}</b><small>${s.depNum ? esc(T('tr_pv_depsec', { n: s.depNum })) : ''}</small></div>${ownerCert(p, s)}<ul class="tr-items">${s.items.map((i) => {
            const qs = i.questions && i.questions.length ? `<details class="tr-qd"><summary>${esc(T('tr_op_see_q'))} · ${esc(T('tr_op_q', { n: i.questions.length }))}</summary><ol>${i.questions.map((q) => `<li><b>${esc(q.text)}</b><ul>${q.options.map((o, oi) => `<li class="${oi === q.correct ? 'ok' : ''}">${esc(o)}${oi === q.correct ? ` <em>${esc(T('tr_op_correct'))}</em>` : ''}</li>`).join('')}</ul></li>`).join('')}</ol></details>` : '';
            return `<li class="tr-ax"><div class="tr-axm"><span class="tr-axn">${i.num}</span><span class="tr-axt"><b>${esc(i.title)}</b><small>${esc(T('tr_pv_ent', { e: entLabel(i.entrega) }))} · ${esc(T('tr_pv_eval', { e: evLabel(i.eval) }))}${i.eval !== 'none' ? ` · ${esc(T('tr_op_min', { n: i.passMin }))}` : ''}${i.eval === 'test' ? ` · ${esc(T('tr_op_tries', { n: i.attempts }))}` : ''}</small><span class="tr-meta">${i.depNum ? `<span class="tr-t">${esc(T('tr_pv_dep', { n: i.depNum }))}</span>` : ''}${i.due ? `<span class="tr-t">${esc(T('tr_due', { d: fmtDay(i.due) }))}</span>` : ''}<span class="tr-t">${esc(i.resp && i.resp.length ? T('tr_op_resp', { n: i.resp.length }) : T('tr_op_resp_all'))}</span></span></span></div>${qs}${ownerMaterial(i)}</li>`;
        }).join('')}</ul></section>`).join('');
        const ownPlanMat = p.material && p.material.length ? `<section class="mi-card"><h2 class="tr-h">${esc(T('tr_op_planmat'))}</h2><div class="tr-ownmat">${matButtons(p.material)}</div></section>` : '';
        return `${backBar(p.name)}<section class="mi-card"><span class="tr-tgs">${tag(kindLabel(p.kind))}${tag(modeLabel(p.mode))}${tag(areaLabel(p.area), p.area === 'personal' ? 'tr-tg-p' : 'tr-tg-w')}</span>${p.note ? `<div class="tr-od"><small>${esc(T('tr_pv_desc'))}</small><span>${esc(p.note)}</span></div>` : ''}<h4 class="tr-h4">${esc(T('tr_p_people'))}</h4><ul class="tr-people">${p.assigns.map(personRow).join('')}</ul></section>${prog}${ownPlanMat}${secs}`;
    }

    const verdictHtml = (n, min) => (Number.isInteger(n) && n >= 0 && n <= 100 ? (n >= min ? `<i class="tr-vd ok">${ICON_CHECK}${esc(T('tr_gr_pass', { n: min }))}</i>` : `<i class="tr-vd no">${esc(T('tr_gr_nopass', { n: min }))}</i>`) : '');
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

    // ---- armar un plan: 2 pasos (el objetivo y quién participa · las secciones con sus actividades) y el armado de una prueba ----
    let uidSeq = 0;
    const uid = () => { uidSeq += 1; return uidSeq; };
    const blankPerson = () => ({ uid: uid(), phone: '', alias: '' });
    const blankQ = () => ({ text: '', options: ['', ''], correct: -1 });
    const blankItem = () => ({ uid: uid(), title: '', descr: '', url: '', due: '', material: [], entrega: 'none', eval: 'none', passMin: '70', attempts: '2', onFail: 'retry', dep: 0, resp: [], questions: [] });
    const blankSec = () => ({ uid: uid(), title: '', dep: 0, cert: true, items: [blankItem()] });
    const newForm = () => ({ step: 1, name: '', note: '', mode: 'individual', pkind: '', area: 'work', self: true, people: [], sections: [blankSec()], material: [], ts: 0, ti: 0, error: '', busy: false });
    const filledPeople = (f) => f.people.filter((p) => p.phone.trim() || p.alias.trim());
    const partCount = (f) => (f.self ? 1 : 0) + filledPeople(f).length;
    const flatOf = (f) => { const out = []; f.sections.forEach((s, si) => s.items.forEach((it, ii) => out.push({ s, si, it, ii, num: out.length + 1 }))); return out; };
    const personName = (p) => p.alias.trim() || (p.phone.trim() ? `••${p.phone.replace(/\D/g, '').slice(-4)}` : T('tr_f_phone'));
    const dirty = (f) => !!(f.name.trim() || f.note.trim() || f.material.length || filledPeople(f).length || f.sections.length > 1 || f.sections.some((s) => s.title.trim() || s.items.length > 1 || s.items.some((i) => i.title.trim() || i.descr.trim() || i.url.trim() || i.questions.length)));
    function fchips(group, opts, cur, extra) {
        return `<div class="tr-chips" role="group">${opts.map(([v, l, off, why]) => (off
            ? `<span class="tr-fc off" aria-disabled="true">${esc(l)}<small>${esc(why || T('tr_f_soon'))}</small></span>`
            : `<button type="button" class="tr-fc${cur === v ? ' on' : ''}" data-act="tr-fchip" data-g="${group}" data-v="${v}"${extra || ''} aria-pressed="${cur === v}">${esc(l)}</button>`)).join('')}</div>`;
    }
    function formHead(f, title) {
        return `<div class="tr-bk"><button type="button" class="mi-icon-btn tr-bkb" data-act="tr-back" aria-label="${esc(T('tr_back_aria'))}">${ICON_PREV}</button><h1>${esc(title)}</h1>${chip(T('tr_f_paso', { n: f.step === 1 ? 1 : 2 }))}</div>`;
    }
    function peopleRows(f) {
        return f.people.map((p, i) => `<div class="tr-prow"><div class="mi-field"><label>${esc(T('tr_f_phone'))}<input type="tel" inputmode="tel" autocomplete="off" maxlength="20" data-trp="${i}" data-trf="phone" value="${esc(p.phone)}"></label></div>
            <div class="mi-field"><label>${esc(T('tr_f_alias'))}<input type="text" autocomplete="off" maxlength="40" data-trp="${i}" data-trf="alias" value="${esc(p.alias)}"></label></div>
            <button type="button" class="mi-icon-btn tr-x" data-act="tr-rmperson" data-i="${i}" aria-label="${esc(T('tr_f_rm_person'))}">${ICON_X}</button></div>`).join('');
    }
    function formStep1(f) {
        return `${formHead(f, T('tr_f_h_new'))}<section class="mi-card tr-fs">
            <div class="mi-field"><label for="mi-tr-name">${esc(T('tr_f_goal'))}</label><input id="mi-tr-name" type="text" maxlength="80" autocomplete="off" placeholder="${esc(T('tr_f_goal_ph'))}" value="${esc(f.name)}"></div>
            <div class="mi-field"><label for="mi-tr-note">${esc(T('tr_f_desc'))}</label><textarea id="mi-tr-note" rows="2" maxlength="600" placeholder="${esc(T('tr_f_desc_ph'))}">${esc(f.note)}</textarea></div>
            <div class="mi-field"><span class="mi-label">${esc(T('tr_f_mode'))}</span>${fchips('mode', MODES.map((m) => [m, modeLabel(m)]), f.mode)}<small class="mi-muted">${esc(T('tr_f_mode_hint'))}</small></div>
            <div class="mi-field"><span class="mi-label">${esc(T('tr_f_kind'))}</span>${fchips('pkind', KINDS.map((k) => [k, kindLabel(k)]), f.pkind)}</div>
            <div class="mi-field"><span class="mi-label">${esc(T('tr_f_area'))}</span>${fchips('area', [['work', T('tr_area_work')], ['personal', T('tr_area_personal')]], f.area)}</div></section>
            <section class="mi-card tr-fs"><span class="mi-label">${esc(T('tr_f_who'))}</span><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_f_who_hint'))}</p>
            <label class="tr-check"><input type="checkbox" data-trself="1"${f.self ? ' checked' : ''}> <span>${esc(T('tr_f_self'))}</span></label>${peopleRows(f)}${f.people.length < MAX_PEOPLE ? `<button type="button" class="mi-btn small ghost" data-act="tr-addperson">${esc(T('tr_f_add_person'))}</button>` : ''}</section>
            ${f.error ? `<p class="mi-err" role="alert" id="mi-tr-ferr">${esc(f.error)}</p>` : ''}
            <button type="button" class="mi-btn block" data-act="tr-step2">${esc(T('tr_f_next'))}</button><button type="button" class="mi-btn small ghost block" data-act="tr-cancel-form">${esc(T('tr_f_cancel'))}</button>`;
    }
    function itemCard(f, flat, e) {
        const { s, si, it, ii, num } = e;
        const earlier = flat.filter((x) => x.num < num);
        const people = filledPeople(f);
        const others = people.length > 0;
        const parts = [...(f.self && it.eval !== 'review' ? [['self', T('tr_f_self')]] : []), ...people.map((p) => [p.uid, personName(p)])];
        const respRow = partCount(f) > 1 ? `<div class="mi-field"><span class="mi-label">${esc(T('tr_f_resp'))}</span><div class="tr-chips" role="group">${parts.map(([v, l]) => `<button type="button" class="tr-fc${it.resp.includes(v) ? ' on' : ''}" data-act="tr-fresp" data-s="${si}" data-i="${ii}" data-v="${v}" aria-pressed="${it.resp.includes(v)}">${esc(l)}</button>`).join('')}</div><small class="mi-muted">${esc(T('tr_f_resp_hint'))}</small></div>` : '';
        const depRow = earlier.length ? `<div class="mi-field"><label>${esc(T('tr_f_dep'))}<select data-trf="dep" data-s="${si}" data-i="${ii}"><option value="0">${esc(T('tr_f_dep_none'))}</option>${earlier.map((x) => `<option value="${x.it.uid}"${it.dep === x.it.uid ? ' selected' : ''}>${esc(T('tr_f_dep_act', { n: x.num, t: x.it.title.trim() || '…' }))}</option>`).join('')}</select></label></div>` : '';
        const entRow = it.eval === 'test' ? '' : `<div class="mi-field"><span class="mi-label">${esc(T('tr_f_entrega'))}</span>${fchips('entrega', [['none', cap(T('tr_ent_none'))], ['link', cap(T('tr_ent_link'))], ['text', cap(T('tr_ent_text'))], ['file', cap(T('tr_ent_file')), !filesOn()], ['video', cap(T('tr_ent_video')), !filesOn()]], it.entrega, ` data-s="${si}" data-i="${ii}"`)}${(it.entrega === 'file' || it.entrega === 'video') && it.eval === 'none' ? `<small class="mi-muted">${esc(T('tr_ent_noeval'))}</small>` : ''}</div>`;
        const evRow = `<div class="mi-field"><span class="mi-label">${esc(T('tr_f_eval'))}</span>${fchips('eval', [['none', T('tr_f_eval_none')], ['test', T('tr_f_eval_test')], ['review', T('tr_f_eval_review'), !others, T('tr_f_eval_review_off')]], it.eval, ` data-s="${si}" data-i="${ii}"`)}</div>`;
        const nq = it.questions.length;
        const evCfg = it.eval === 'none' ? '' : `<div class="tr-two"><div class="mi-field"><label>${esc(T('tr_f_min'))}<input type="number" inputmode="numeric" min="0" max="100" step="1" data-trf="passMin" data-s="${si}" data-i="${ii}" value="${esc(it.passMin)}"></label></div>${it.eval === 'test' ? `<div class="mi-field"><label>${esc(T('tr_f_attempts'))}<input type="number" inputmode="numeric" min="1" max="5" step="1" data-trf="attempts" data-s="${si}" data-i="${ii}" value="${esc(it.attempts)}"></label></div>` : ''}</div>
            ${it.eval === 'test' ? `<div class="mi-field"><span class="mi-label">${esc(T('tr_f_onfail'))}</span>${fchips('onfail', [['retry', T('tr_f_onfail_retry')], ['fail', T('tr_f_onfail_fail')]], it.onFail, ` data-s="${si}" data-i="${ii}"`)}</div>
            <button type="button" class="mi-btn small ghost block" data-act="tr-edittest" data-s="${si}" data-i="${ii}">${nq ? ICON_CHECK : ICON_PLUS}<span>${esc(nq ? `${T('tr_f_test_edit')} · ${T(nq === 1 ? 'tr_f_test_n1' : 'tr_f_test_n', { n: nq })}` : `${T('tr_f_test_make')} · ${T('tr_f_test_none')}`)}</span></button>` : ''}`;
        return `<fieldset class="tr-iform"><legend>${esc(T('tr_f_act', { n: num }))}</legend>
            <div class="mi-field"><label>${esc(T('tr_f_act_title'))}<input type="text" autocomplete="off" maxlength="80" placeholder="${esc(T('tr_f_act_title_ph'))}" data-trf="title" data-s="${si}" data-i="${ii}" value="${esc(it.title)}"></label></div>
            <div class="mi-field"><label>${esc(T('tr_f_act_descr'))}<textarea rows="2" maxlength="600" data-trf="descr" data-s="${si}" data-i="${ii}">${esc(it.descr)}</textarea></label></div>
            <div class="tr-two"><div class="mi-field"><label>${esc(T('tr_f_act_url'))}<input type="url" inputmode="url" autocomplete="off" maxlength="500" placeholder="https://" data-trf="url" data-s="${si}" data-i="${ii}" value="${esc(it.url)}"></label></div><div class="mi-field"><label>${esc(T('tr_f_act_due'))}<input type="date" data-trf="due" data-s="${si}" data-i="${ii}" value="${esc(it.due)}"></label></div></div>
            ${respRow}${depRow}${materialRow(si, ii, it)}${entRow}${evRow}${evCfg}
            ${s.items.length > 1 ? `<button type="button" class="mi-btn small ghost" data-act="tr-rmitem" data-s="${si}" data-i="${ii}">${esc(T('tr_f_rm_item'))}</button>` : ''}</fieldset>`;
    }
    function formStep2(f) {
        const flat = flatOf(f);
        const secs = f.sections.map((s, si) => {
            const earlier = f.sections.slice(0, si);
            const depSel = earlier.length ? `<div class="mi-field"><label>${esc(T('tr_f_dep'))}<select data-trf="sdep" data-s="${si}"><option value="0">${esc(T('tr_f_dep_none'))}</option>${earlier.map((x, xi) => `<option value="${x.uid}"${s.dep === x.uid ? ' selected' : ''}>${esc(T('tr_f_dep_sec', { n: xi + 1 }))}</option>`).join('')}</select></label></div>` : '';
            return `<section class="mi-card tr-fsec"><div class="tr-chh"><b>${esc(T('tr_f_sec', { n: si + 1 }))}</b>${f.sections.length > 1 ? `<button type="button" class="mi-btn small ghost" data-act="tr-rmsec" data-s="${si}">${esc(T('tr_f_rm_sec'))}</button>` : ''}</div>
                <div class="mi-field"><label>${esc(T('tr_f_sec_title'))}<input type="text" autocomplete="off" maxlength="60" placeholder="${esc(T('tr_f_sec_title_ph'))}" data-trf="stitle" data-s="${si}" value="${esc(s.title)}"></label></div>${depSel}
                <div class="mi-field"><span class="mi-label">${esc(T('tr_f_cert'))}</span>${fchips('cert', [['yes', T('tr_f_cert_yes')], ['no', T('tr_f_cert_no')]], s.cert ? 'yes' : 'no', ` data-s="${si}"`)}<small class="mi-muted">${esc(T('tr_f_cert_hint'))}</small></div>
                ${flat.filter((x) => x.si === si).map((x) => itemCard(f, flat, x)).join('')}
                ${flat.length < MAX_ITEMS ? `<button type="button" class="mi-btn small ghost" data-act="tr-additem" data-s="${si}">${esc(T('tr_f_add_item'))}</button>` : ''}</section>`;
        }).join('');
        return `${formHead(f, f.name.trim() || T('tr_f_h_new'))}<p class="mi-muted tr-small">${esc(T('tr_f_dep_hint'))}</p>${tsigBlock(f)}${planMaterialRow(f)}${secs}
            ${f.sections.length < MAX_SECTIONS ? `<button type="button" class="mi-btn small ghost block" data-act="tr-addsec">${esc(T('tr_f_add_sec'))}</button>` : ''}
            ${f.error ? `<p class="mi-err" role="alert" id="mi-tr-ferr">${esc(f.error)}</p>` : ''}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="tr-step1">${esc(T('tr_f_back'))}</button><button type="button" class="mi-btn" data-act="tr-fsave"${f.busy ? ' disabled' : ''}>${esc(f.busy ? T('tr_f_saving') : T('tr_f_save'))}</button></div>`;
    }
    function testEditView(f) {
        const it = f.sections[f.ts] && f.sections[f.ts].items[f.ti];
        if (!it) return '';
        const e = flatOf(f).find((x) => x.it === it);
        const qs = it.questions;
        const cards = qs.map((q, qi) => `<section class="mi-card tr-qc"><div class="tr-chh"><b>${esc(T('tr_f_q', { n: qi + 1, m: qs.length }))}</b><button type="button" class="mi-btn small ghost" data-act="tr-rmq" data-q="${qi}">${esc(T('tr_f_q_rm'))}</button></div>
            <div class="mi-field"><label>${esc(T('tr_f_q_text'))}<textarea rows="2" maxlength="200" data-trq="${qi}" data-trf="qtext">${esc(q.text)}</textarea></label></div>
            ${q.options.map((o, oi) => `<div class="tr-orow"><button type="button" class="tr-radio${q.correct === oi ? ' on' : ''}" data-act="tr-qcorrect" data-q="${qi}" data-o="${oi}" role="radio" aria-checked="${q.correct === oi}" aria-label="${esc(`${T('tr_f_q_correct')}: ${T('tr_f_q_opt', { n: oi + 1 })}`)}"><i></i></button><input type="text" autocomplete="off" maxlength="100" placeholder="${esc(T('tr_f_q_opt', { n: oi + 1 }))}" aria-label="${esc(T('tr_f_q_opt', { n: oi + 1 }))}" data-trq="${qi}" data-tro="${oi}" data-trf="qopt" value="${esc(o)}">${q.options.length > 2 ? `<button type="button" class="mi-icon-btn tr-x" data-act="tr-rmopt" data-q="${qi}" data-o="${oi}" aria-label="${esc(T('tr_f_opt_rm'))}">${ICON_X}</button>` : ''}</div>`).join('')}
            ${q.options.length < 5 ? `<button type="button" class="mi-btn small ghost" data-act="tr-addopt" data-q="${qi}">${esc(T('tr_f_opt_add'))}</button>` : ''}</section>`).join('');
        return `<div class="tr-bk"><button type="button" class="mi-icon-btn tr-bkb" data-act="tr-back" aria-label="${esc(T('tr_back_aria'))}">${ICON_PREV}</button><h1>${esc(T('tr_f_test_h'))}</h1></div><p class="mi-muted tr-small">${esc(T('tr_f_test_for', { n: e ? e.num : 1, t: it.title.trim() || '…' }))}</p><p class="mi-muted tr-small">${esc(T('tr_f_test_note'))}</p>${cards}
            ${qs.length < MAX_QUESTIONS ? `<button type="button" class="mi-btn small ghost block" data-act="tr-addq">${esc(T('tr_f_q_add'))}</button>` : ''}
            ${f.error ? `<p class="mi-err" role="alert" id="mi-tr-ferr">${esc(f.error)}</p>` : ''}<button type="button" class="mi-btn block" data-act="tr-savetest">${esc(T('tr_f_test_save'))}</button>`;
    }
    const formView = () => { const f = C.form; if (!f) return ''; return f.step === 'test' ? testEditView(f) : f.step === 2 ? formStep2(f) : formStep1(f); };
    // El cuerpo que se manda al servidor; las referencias (dependencias y responsables) pasan de claves internas a números y celulares
    function payloadOf(f) {
        const rows = filledPeople(f);
        const flat = flatOf(f);
        const numOf = new Map(flat.map((x) => [x.it.uid, x.num]));
        const refOf = (tok) => (tok === 'self' ? 'self' : (rows.find((p) => p.uid === tok) || {}).phone);
        const secNum = new Map(f.sections.map((s, i) => [s.uid, i + 1]));
        const intOr = (v) => (String(v).trim() === '' ? undefined : Number(v));
        return {
            name: f.name, note: f.note, kind: f.pkind, area: f.area, mode: f.mode, self: !!f.self, material: (f.material || []).map((x) => x.id),
            people: rows.map((p) => ({ phone: p.phone.trim(), alias: p.alias.trim() })),
            sections: f.sections.map((s, si) => ({
                title: s.title, cert: !!s.cert, dep: secNum.get(s.dep) && secNum.get(s.dep) <= si ? secNum.get(s.dep) : 0,
                items: s.items.map((it, ii) => {
                    const me2 = flat.find((x) => x.si === si && x.ii === ii); const dn = numOf.get(it.dep) || 0;
                    return {
                        title: it.title, descr: it.descr, url: it.url, due: it.due, material: (it.material || []).map((x) => x.id), entrega: it.eval === 'test' ? 'none' : it.entrega, eval: it.eval,
                        passMin: intOr(it.passMin), attempts: intOr(it.attempts), onFail: it.onFail, dep: dn && dn < me2.num ? dn : 0,
                        resp: it.resp.map(refOf).filter(Boolean), questions: it.eval === 'test' ? it.questions.map((q) => ({ text: q.text, options: q.options, correct: q.correct })) : [],
                    };
                }),
            })),
        };
    }
    const STEP1_CODES = new Set(['NAME', 'NOTE', 'KIND', 'AREA', 'MODE', 'MODE_LIMIT', 'PEOPLE', 'TOO_MANY_PEOPLE', 'PHONE', 'ALIAS', 'NO_ONE']);
    const TEST_CODES = new Set(['TEST_QUESTIONS', 'TOO_MANY_QUESTIONS', 'Q_TEXT', 'Q_OPTIONS', 'Q_CORRECT']);
    function rerender(focusSel) {
        const y = window.scrollY; H.render(); window.scrollTo(0, y);
        if (focusSel) { const el = document.querySelector(focusSel); if (el) el.focus(); }
    }
    function showFormError() { H.render(); const el = document.getElementById('mi-tr-ferr'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }
    function closeForm() { C.form = null; const t = C.stack.pop(); if (t) Object.assign(C, t); else C.screen = 'mine'; C.error = ''; S.modal = null; H.render(); window.scrollTo(0, 0); }
    function onBack() {
        const f = C.form;
        if (C.screen === 'form' && f) {
            if (f.step === 'test') { f.step = 2; f.error = ''; rerender(); return; }
            if (f.step === 2) { f.step = 1; f.error = ''; rerender(); return; }
            if (dirty(f)) { S.modal = { type: 'tr-leave' }; H.render(); return; }
            closeForm(); return;
        }
        back();
    }
    function step2() {
        const f = C.form; if (!f) return;
        if (!f.name.trim()) { f.error = T('tr_e_NAME'); showFormError(); return; }
        if (partCount(f) === 0) { f.error = T('tr_e_NO_ONE'); showFormError(); return; }
        f.error = ''; f.step = 2; H.render(); window.scrollTo(0, 0);
    }
    function addPersonTo(f) {
        f.people.push(blankPerson());
        const n = partCount(f) + (f.people.length > filledPeople(f).length ? 1 : 0);
        if (n > MODE_MAX[f.mode]) f.mode = n === 2 ? 'pair' : 'team'; // el tipo sube solo si ya no cabe
        rerender(`[data-trp="${f.people.length - 1}"][data-trf="phone"]`);
    }
    async function saveForm() {
        const f = C.form; if (!f || f.busy) return;
        if (partCount(f) === 0) { f.error = T('tr_e_NO_ONE'); f.step = 1; showFormError(); return; }
        if (hasCertSec(f) && filledPeople(f).length && C.sig === null) { f.error = T('tr_e_SIGNATURE_NEEDED'); f.step = 2; showFormError(); return; } // con certificados y otras personas hace falta MI firma guardada
        f.busy = true; f.error = ''; H.render();
        try {
            const out = await H.api('POST', '/training/plans', payloadOf(f));
            closeForm(); S.modal = { type: 'tr-result', results: out.results || [], created: true };
            H.render(); H.reloadMe(); loadPlans(); loadMine();
        } catch (e) {
            f.busy = false;
            if (bad(e, true)) { closeForm(); return; }
            f.error = err(e);
            if (STEP1_CODES.has(e && e.code)) f.step = 1;
            else if (TEST_CODES.has(e && e.code)) f.step = 2;
            showFormError();
        }
    }
    function saveTest() {
        const f = C.form; if (!f) return;
        const it = f.sections[f.ts] && f.sections[f.ts].items[f.ti]; if (!it) return;
        const qs = it.questions;
        if (!qs.length) { f.error = T('tr_e_TEST_QUESTIONS'); showFormError(); return; }
        for (const q of qs) {
            if (!q.text.trim()) { f.error = T('tr_e_Q_TEXT'); showFormError(); return; }
            if (q.options.some((o) => !o.trim())) { f.error = T('tr_e_Q_OPTIONS'); showFormError(); return; }
            if (q.correct < 0 || q.correct >= q.options.length) { f.error = T('tr_e_Q_CORRECT'); showFormError(); return; }
        }
        f.error = ''; f.step = 2; H.render(); window.scrollTo(0, 0);
    }

    // ---- «Agregar personas» a un plan que ya armé (una ventana chica) ----
    const newPform = (planId, hasSelf) => ({ planId, hasSelf: !!hasSelf, self: false, people: [blankPerson()], error: '', busy: false, focus: '[data-pp="0"][data-trf="phone"]' });
    function pformModal() {
        const f = C.pform; if (!f) return '';
        const rows = f.people.map((p, i) => `<div class="tr-prow"><div class="mi-field"><label>${esc(T('tr_f_phone'))}<input type="tel" inputmode="tel" autocomplete="off" maxlength="20" data-pp="${i}" data-trf="phone" value="${esc(p.phone)}"></label></div>
            <div class="mi-field"><label>${esc(T('tr_f_alias'))}<input type="text" autocomplete="off" maxlength="40" data-pp="${i}" data-trf="alias" value="${esc(p.alias)}"></label></div>
            ${f.people.length > 1 ? `<button type="button" class="mi-icon-btn tr-x" data-act="tr-rmperson" data-pp="1" data-i="${i}" aria-label="${esc(T('tr_f_rm_person'))}">${ICON_X}</button>` : ''}</div>`).join('');
        return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal tr-form" id="mi-tr-pform" role="dialog" aria-modal="true" novalidate><h2>${esc(T('tr_add_people'))}</h2>
            <div class="mi-field"><span class="mi-label">${esc(T('tr_f_who'))}</span><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_f_who_hint'))}</p></div>
            ${!f.hasSelf ? `<label class="tr-check"><input type="checkbox" data-trpself="1"${f.self ? ' checked' : ''}> <span>${esc(T('tr_f_self'))}</span></label>` : ''}${rows}${f.people.length < MAX_PEOPLE ? `<button type="button" class="mi-btn small ghost" data-act="tr-addperson" data-pp="1">${esc(T('tr_f_add_person'))}</button>` : ''}
            ${f.error ? `<p class="mi-err" role="alert">${esc(f.error)}</p>` : ''}
            <div class="row"><button type="button" class="mi-btn ghost" data-act="tr-cancel">${esc(T('tr_f_cancel'))}</button><button type="submit" class="mi-btn"${f.busy ? ' disabled' : ''}>${esc(f.busy ? T('tr_f_saving') : T('tr_f_send'))}</button></div></form></div>`;
    }
    async function savePform() {
        const f = C.pform; if (!f || f.busy) return;
        const people = f.people.filter((p) => p.phone.trim() || p.alias.trim()).map((p) => ({ phone: p.phone.trim(), alias: p.alias.trim() }));
        const self = !!f.self && !f.hasSelf;
        if (!people.length && !self) { f.error = T('tr_e_NO_ONE'); H.render(); return; }
        f.busy = true; f.error = ''; H.render();
        try {
            const out = await H.api('POST', `/training/plans/${f.planId}/people`, { people, self });
            C.pform = null; S.modal = { type: 'tr-result', results: out.results || [], created: false };
            H.render(); H.reloadMe(); loadPlans(); loadMine();
        } catch (e) {
            f.busy = false;
            if (bad(e, true)) { C.pform = null; S.modal = null; H.render(); return; }
            f.error = err(e); H.render();
        }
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
        if (m.type === 'tr-pform') return pformModal();
        if (m.type === 'tr-biz-form') return bizFormModal();
        if (m.type === 'tr-biz-unlink') return ask(T('tr_biz_unlink_ask'), 'tr-biz-unlink-do', T('tr_biz_unlink_yes'), T('tr_keep'));
        if (m.type === 'tr-result') return resultModal(m);
        if (m.type === 'tr-close') return ask(T('tr_close_ask'), 'tr-close-do', T('tr_close_yes'), T('tr_keep'));
        if (m.type === 'tr-rm') return ask(T('tr_rm_ask'), 'tr-rm-do', T('tr_rm_yes'), T('tr_keep'));
        if (m.type === 'tr-sigdel') return ask(T('tr_sigdel_ask'), 'tr-sigdel-do', T('tr_sigdel_yes'), T('tr_keep'));
        if (m.type === 'tr-cdel') return ask(T('tr_cert_del_ask'), 'tr-cert-del-do', T('tr_cert_del_yes'), T('tr_keep'));
        if (m.type === 'tr-leave') return ask(T('tr_leave_ask'), 'tr-leave-do', T('tr_leave_yes'), T('tr_leave_keep'));
        if (m.type === 'tr-data') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-tr-data-form" role="dialog" aria-modal="true"><h2>${esc(T('tr_del_data'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tr_del_data_ask'))}</p><div class="mi-field"><label for="mi-tr-data-pin">PIN</label><input id="mi-tr-data-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" required></div><p class="mi-err" id="mi-tr-data-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tr_cancel'))}</button><button type="submit" class="mi-btn danger">${esc(T('tr_del_data_btn'))}</button></div></form></div>`;
        if (m.type === 'tr-fview') return viewerModal(m);
        if (m.type === 'tr-fpick') return pickModal(m);
        if (m.type === 'tr-link') return linkModal(m);
        if (m.type === 'tr-xdel') return ask(T('tr_x_del_ask'), 'tr-xdel-do', T('tr_x_del_yes'), T('tr_keep'));
        if (m.type === 'tr-fedit') return `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-tr-fedit-form" role="dialog" aria-modal="true"><h2>${esc(T('tr_fl_edit_h'))}</h2><div class="mi-field"><label for="mi-tr-fedit-name">${esc(T('tr_fl_name'))}</label><input id="mi-tr-fedit-name" type="text" maxlength="100" autocomplete="off" required value="${esc(m.name)}"></div><div class="mi-field"><span class="mi-label">${esc(T('tr_f_area'))}</span><div class="tr-chips" role="group">${[['work', T('tr_area_work')], ['personal', T('tr_area_personal')]].map(([v, l]) => `<button type="button" class="tr-fc${m.area === v ? ' on' : ''}" data-act="tr-fedit-area" data-v="${v}" aria-pressed="${m.area === v}">${esc(l)}</button>`).join('')}</div></div><p class="mi-err" id="mi-tr-fedit-err" role="alert" hidden></p><div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tr_cancel'))}</button><button type="submit" class="mi-btn">${esc(T('tr_x_save'))}</button></div></form></div>`;
        if (m.type === 'tr-fdel') {
            const u = m.file.uses || {};
            const warn = [u.material ? T('tr_fl_del_mat', { n: u.material }) : '', u.plan ? T('tr_fl_del_plan', { n: u.plan }) : '', u.cert ? T('tr_fl_del_cert') : '', u.entrega ? T('tr_fl_del_ent') : ''].filter(Boolean).map((x) => `<p class="mi-muted tr-small" style="margin:0">${esc(x)}</p>`).join('');
            return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal" role="dialog" aria-modal="true"><h2>${esc(T('tr_fl_del_ask', { name: fileLine(m.file) }))}</h2>${warn}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tr_keep'))}</button><button type="button" class="mi-btn danger" data-act="tr-fdel-do">${esc(T('tr_fl_del_yes'))}</button></div></div></div>`;
        }
        return '';
    }
    // Al abrir una ventana se pone el cursor donde se escribe
    function focus() {
        const m = S.modal; if (!m) return;
        let el = null;
        if (m.type === 'tr-pform' && C.pform && C.pform.focus) { const sel = C.pform.focus; C.pform.focus = ''; el = document.querySelector(sel); }
        else if (m.type === 'tr-data') el = document.getElementById('mi-tr-data-pin');
        else if (m.type === 'tr-biz-form' && C.bf) el = document.getElementById(C.bf.step === 2 ? 'mi-tr-biz-consent' : 'mi-tr-biz-code');
        if (el && document.activeElement !== el) el.focus();
    }

    // =================================================================================
    // ARCHIVOS (pieza 3): «Mi biblioteca», el material de las actividades, las entregas con archivo o video y los certificados de OTRAS instituciones.
    // Los archivos suben DIRECTO al almacenamiento con una liga firmada (nunca pasan por el servidor de SGN); el servidor revisa el tipo REAL al confirmar. Solo lo ve su dueña, quienes responden de la actividad (material) o quien califica (entrega).
    // =================================================================================
    const FOLDERS = ['videos', 'docs', 'images', 'other'];
    const FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.docx,.xlsx,.pptx,.mp4,.m4v,.mov,.webm,.mp3,.m4a';
    const VIDEO_ACCEPT = '.mp4,.m4v,.mov,.webm,video/mp4,video/quicktime,video/webm';
    const DOC_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.docx,.xlsx,.pptx,.mp3,.m4a';
    const CERT_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.docx';
    const fileExts = (accept) => accept.split(',').filter((x) => x.startsWith('.')).map((x) => x.slice(1));
    const filesOn = () => !!(C.fl && C.fl.limits && C.fl.limits.enabled);
    const fmtSize = (n) => { const b = Number(n) || 0; if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`; if (b < 1024 * 1024 * 1024) return `${(b / 1048576).toLocaleString(H.locale(), { maximumFractionDigits: 1 })} MB`; return `${(b / 1073741824).toLocaleString(H.locale(), { maximumFractionDigits: 2 })} GB`; };
    const folderLabel = (f) => T(`tr_fld_${FOLDERS.includes(f) ? f : 'other'}`);
    const folderIcon = (f) => ({ videos: ICON_VIDEO, docs: ICON_FILE, images: ICON_IMAGE, other: ICON_AUDIO }[f] || ICON_FILE);
    const fileLine = (f) => `${f.name}.${f.ext}`;
    const fbrief = (f) => ({ id: f.id, name: f.name, ext: f.ext, folder: f.folder, size: f.size, mime: f.mime, inline: !!f.inline });
    async function loadFiles() {
        try { const out = await H.api('GET', '/training/files'); C.fl = out; C.flErr = ''; }
        catch (e) { if (bad(e, true)) { repaint(); return; } C.flErr = err(e); }
        if (S.view === 'training' && (!S.modal || /^tr-fpick/.test(S.modal.type))) H.render();
    }
    async function loadExt() {
        try { const out = await H.api('GET', '/training/ext-certs'); C.ext = out.certs || []; }
        catch (e) { if (bad(e, true)) { repaint(); return; } }
        repaint();
    }
    // Sube UN archivo: pide la liga, lo manda directo al almacenamiento (con barra de avance) y lo confirma. Devuelve el archivo (ya revisado) o null.
    function putWithProgress(url, type, file, onPct) {
        return new Promise((resolve, reject) => {
            const x = new XMLHttpRequest();
            x.open('PUT', url); x.setRequestHeader('Content-Type', type);
            x.upload.onprogress = (ev) => { if (ev.lengthComputable) onPct(Math.round((ev.loaded / ev.total) * 100)); };
            x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject({ code: 'UPLOAD_FAILED' }));
            x.onerror = () => reject({ code: 'UPLOAD_FAILED' }); x.ontimeout = x.onerror; x.onabort = x.onerror;
            x.send(file);
        });
    }
    function paintUp() {
        const u = C.up; const bar = document.getElementById('mi-tr-up-bar'); if (!u || !bar) return;
        bar.style.width = `${u.pct}%`; const t = document.getElementById('mi-tr-up-pct'); if (t) t.textContent = `${u.pct}%`;
    }
    async function uploadFile(file, o) {
        if (C.up && C.up.busy) return null;
        if (offline()) { H.toast(T('tr_fl_offline')); return null; }
        const lim = (C.fl && C.fl.limits) || {};
        if (lim.maxMb && file.size > lim.maxMb * 1048576) { H.toast(err({ code: 'FILE_TOO_BIG', maxBytes: lim.maxMb * 1048576 })); return null; }
        C.up = { name: file.name, pct: 0, busy: true, itemId: o.itemId || 0 }; if (S.modal && /^tr-fpick/.test(S.modal.type)) H.render(); else repaint();
        let made = null;
        try {
            const req = await H.api('POST', '/training/files/upload-url', { name: file.name, size: file.size, area: o.area || 'work', purpose: o.purpose || 'lib', itemId: o.itemId || undefined });
            await putWithProgress(req.url, req.contentType, file, (pct) => { C.up.pct = pct; paintUp(); });
            C.up.pct = 100; paintUp();
            const done = await H.api('POST', `/training/files/${req.id}/confirm`, {});
            made = done.file ? { ...done.file } : null;
            H.toast(T('tr_fl_uploaded'));
        } catch (e) { bad(e); }
        C.up = null;
        await loadFiles();
        if (S.view === 'training' && !(S.modal && /^tr-fpick/.test(S.modal.type))) repaint();
        return made;
    }
    // La liga de lectura (5 min) y el visor: video, imagen y audio se ven dentro; un PDF se abre aparte; lo demás se descarga
    async function openFile(id, mode) {
        if (offline()) { H.toast(T('tr_fl_offline')); return; }
        try {
            const out = await H.api('GET', `/training/files/${id}/url${mode === 'download' ? '?mode=download' : ''}`);
            if (mode === 'download') { const a = document.createElement('a'); a.href = out.url; a.download = `${out.name}.${out.ext}`; a.rel = 'noopener noreferrer'; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove(); return; }
            S.modal = { type: 'tr-fview', file: { id, name: out.name, ext: out.ext, mime: out.mime, size: out.size, folder: out.folder }, url: out.url, inline: out.inline };
            H.render();
        } catch (e) { bad(e); }
    }
    function viewerModal(m) {
        const f = m.file; const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><div class="mi-modal tr-viewer" role="dialog" aria-modal="true"><h2>${esc(fileLine(f))}</h2><small class="mi-muted">${esc(folderLabel(f.folder))} · ${esc(fmtSize(f.size))}</small>${inner}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tr_fl_close'))}</button></div></div></div>`;
        const url = esc(m.url);
        if (m.inline && f.folder === 'images') return shell(`<img class="tr-vimg" src="${url}" alt="${esc(f.name)}">`);
        if (m.inline && f.folder === 'videos') return shell(`<video class="tr-vvid" src="${url}" controls playsinline preload="metadata"></video>`);
        if (m.inline && /^audio\//.test(f.mime)) return shell(`<audio class="tr-vaud" src="${url}" controls preload="metadata"></audio>`);
        if (m.inline) return shell(`<a class="mi-btn block" href="${url}" target="_blank" rel="noopener noreferrer">${ICON_LINK}<span>${esc(T('tr_fl_open_tab'))}</span></a>`);
        return shell(`<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_fl_nopreview'))}</p><a class="mi-btn block" href="${url}" target="_blank" rel="noopener noreferrer">${ICON_UPLOAD}<span>${esc(T('tr_fl_download'))}</span></a>`);
    }

    // ---- la pantalla «Mi biblioteca» ----
    const fl = () => C.fl || { files: [], usage: { used: 0, quota: 0, max: 0, count: 0 }, limits: {} };
    const visibleFiles = () => {
        const q = (C.fset.q || '').trim().toLowerCase();
        return fl().files.filter((f) => (C.fset.seg === 'all' || f.folder === C.fset.seg) && (C.fset.area === 'all' || f.area === C.fset.area) && (!q || fileLine(f).toLowerCase().includes(q)));
    };
    function fileUses(f) {
        const u = f.uses || {}; const out = [];
        if (u.entrega) out.push(T('tr_fl_use_ent'));
        if (u.cert) out.push(T('tr_fl_use_cert'));
        return out.map((x) => `<span class="tr-t">${esc(x)}</span>`).join('');
    }
    function fileCard(f) {
        return `<article class="mi-card tr-fcard"><div class="tr-fc-h"><span class="tr-fc-i" aria-hidden="true">${folderIcon(f.folder)}</span><span class="tr-fc-t"><b>${esc(fileLine(f))}</b><small class="mi-muted">${esc(fmtSize(f.size))} · ${esc(fmtStamp(f.createdAt))}</small></span>${tag(areaLabel(f.area), f.area === 'personal' ? 'tr-tg-p' : 'tr-tg-w')}</div>
            ${fileUses(f) ? `<span class="tr-meta">${fileUses(f)}</span>` : ''}${usedHtml(f)}
            <div class="tr-acts"><button type="button" class="mi-btn small" data-act="tr-fview" data-id="${f.id}">${esc(T('tr_fl_view'))}</button>${filesOn() && canMake() ? `<button type="button" class="mi-btn small ghost" data-act="tr-flink" data-id="${f.id}">${ICON_LINK}<span>${esc(T('tr_lk_use'))}</span></button>` : ''}<button type="button" class="mi-btn small ghost" data-act="tr-fdl" data-id="${f.id}">${esc(T('tr_fl_dl'))}</button><button type="button" class="mi-btn small ghost" data-act="tr-fedit" data-id="${f.id}">${esc(T('tr_fl_edit'))}</button><button type="button" class="mi-btn small danger" data-act="tr-fdel-ask" data-id="${f.id}">${esc(T('tr_fl_del'))}</button></div></article>`;
    }
    const fileListHtml = () => {
        const list = visibleFiles();
        if (!fl().files.length) return filesOn() ? `<p class="mi-muted">${esc(T('tr_fl_empty'))}</p>` : '';
        return list.length ? list.map(fileCard).join('') : `<p class="mi-muted">${esc(T('tr_fl_empty_f'))}</p>`;
    };
    const upBox = () => (C.up ? `<section class="mi-card tr-upbox" role="status" aria-live="polite"><b>${esc(T('tr_fl_uploading', { name: C.up.name }))}</b><span class="tr-tr" aria-hidden="true"><i class="tr-av" id="mi-tr-up-bar" style="width:${C.up.pct}%"></i></span><small class="mi-muted" id="mi-tr-up-pct">${C.up.pct}%</small></section>` : '');
    const fileInput = (kind, extra) => `<input type="file" id="mi-tr-file-${kind}" class="tr-fileinput" data-trfile="${kind}"${extra || ''} hidden>`;
    // ---- el bloque «Mi espacio» (forma A que eligió Daniel, 2026-12-21): un anillo de un color + un escalón por tipo + «Subir archivo» ancho, todo en una tarjeta ----
    const SPACE_WARN = 80; // desde este % se avisa «Casi lleno» (cifra sugerida; solo es un aviso, no cambia los topes del servidor)
    const sizeParts = (n) => { const t = n ? fmtSize(n) : '0 MB'; const k = t.lastIndexOf(' '); return [t.slice(0, k), t.slice(k + 1)]; };
    const fmtPct = (p) => (p > 0 && p < 0.1 ? `< ${(0.1).toLocaleString(H.locale())} %` : `${p.toLocaleString(H.locale(), { maximumFractionDigits: p < 10 ? 1 : 0 })} %`);
    const spaceState = (u) => { const pct = u.quota ? (u.used / u.quota) * 100 : 0; return { pct, st: pct >= 100 ? 'full' : pct >= SPACE_WARN ? 'warn' : 'ok' }; };
    function spaceRing(u) {
        const { pct, st } = spaceState(u);
        const arc = u.used > 0 ? Math.min(100, Math.max(1.5, pct)) : 0; // con algo guardado el arco se alcanza a ver aunque sea poquito
        const [num, unit] = sizeParts(u.used); const pctT = fmtPct(Math.min(100, pct));
        const aria = `${T('tr_fl_ring_aria', { used: fmtSize(u.used || 0), quota: fmtSize(u.quota), pct: pctT })}${st === 'warn' ? ` ${T('tr_fl_nearly')}.` : st === 'full' ? ` ${T('tr_fl_full')}.` : ''}`;
        return `<div class="tr-rg tr-rg-${st}" data-act="tr-fring" role="img" aria-label="${esc(u.used ? aria : T('tr_fl_none'))}"><svg viewBox="0 0 100 100" aria-hidden="true" fill="none"><circle class="tr-rg-k" cx="50" cy="50" r="42" stroke-width="10"/>${arc ? `<circle class="tr-rg-a" cx="50" cy="50" r="42" stroke-width="10" stroke-linecap="round" pathLength="100" stroke-dasharray="${arc.toFixed(2)} 100"/>` : ''}</svg><div class="tr-rg-ct" aria-hidden="true"><b>${esc(num)}<i>${esc(unit)}</i></b><small>${esc(T('tr_fl_of', { quota: fmtSize(u.quota) }))}</small><em>${esc(pctT)}</em></div></div>`;
    }
    // un escalón por tipo, SIEMPRE los cuatro y en el mismo orden; el largo es contra el tipo más pesado; tocarlo filtra la lista
    function spaceSteps(u, counts) {
        const bf = u.byFolder || {}; const bytesOf = (k) => (bf[k] && bf[k].bytes) || 0;
        const max = Math.max(0, ...FOLDERS.map(bytesOf));
        return `<div class="tr-stp" role="group" aria-label="${esc(T('tr_fl_folders'))}">${FOLDERS.map((k) => {
            const b = bytesOf(k); const n = counts[k] || 0; const w = b > 0 && max > 0 ? Math.max(4, Math.round((b / max) * 100)) : 0; const on = C.fset.seg === k;
            const size = b ? fmtSize(b) : '0 KB';
            return `<button type="button" class="tr-st${on ? ' on' : ''}${b ? '' : ' z'}" data-act="tr-ffolder" data-f="${k}" aria-pressed="${on}" aria-label="${esc(T(n === 1 ? 'tr_fl_row_aria1' : 'tr_fl_row_aria', { name: folderLabel(k), n, size }))}"><span class="tr-sr"><span class="tr-sn"><span class="tr-snt">${esc(folderLabel(k))}</span><small> · ${n}</small></span><b>${esc(size)}</b></span><span class="tr-bt" aria-hidden="true">${w ? `<u style="width:${w}%"></u>` : ''}</span></button>`;
        }).join('')}</div>`;
    }
    function spaceBlock(L) {
        const u = L.usage; const { st } = spaceState(u);
        const counts = {}; L.files.forEach((f) => { counts[f.folder] = (counts[f.folder] || 0) + 1; });
        const alert = st === 'ok' ? '' : `<span class="tr-fu-al ${st}" data-act="tr-fwarn" role="status">${st === 'full' ? ICON_FULLX : ICON_TRI}<span>${esc(T(st === 'full' ? 'tr_fl_full' : 'tr_fl_nearly'))}</span></span>`;
        const up = canMake() ? `<button type="button" class="mi-btn block tr-fu-up" data-act="tr-files-up"${C.up ? ' disabled' : ''}>${ICON_UPLOAD}<span>${esc(T('tr_fl_upload'))}</span></button>${fileInput('lib', ` accept="${FILE_ACCEPT}"`)}<small class="tr-fu-lim">${esc(T('tr_fl_limit', { max: fmtSize(u.max) }))}</small>` : '';
        return `<section class="mi-card tr-fusage" aria-label="${esc(T('tr_fl_space'))}"><div class="tr-fu-h"><small>${esc(T('tr_fl_space'))}</small>${alert}</div><div class="tr-fu-b">${spaceRing(u)}${spaceSteps(u, counts)}</div>${u.used ? '' : `<p class="mi-muted tr-small tr-fu-none">${esc(T('tr_fl_none'))}</p>`}${up}</section>`;
    }
    function filesView() {
        const L = fl(); const on = filesOn();
        if (!C.fl && !C.flErr) return `<p class="mi-muted" role="status">${esc(T('tr_loading'))}</p>`;
        if (!canMake() && !L.files.length) return `<section class="mi-card"><p class="mi-muted" style="margin:0">${esc(T('tr_fl_closed'))}</p><button type="button" class="mi-btn small" data-act="tr-go-svc">${esc(T('tr_go_svc'))}</button></section>`;
        const head = on ? spaceBlock(L)
            : `<section class="mi-card tr-fsoon"><b>${esc(T('tr_fl_soon_h'))}</b><p class="mi-muted" style="margin:0">${esc(T('tr_fl_soon'))}</p></section>`;
        const seg = `<div class="tr-seg" role="group" aria-label="${esc(T('tr_area_aria'))}" style="--n:3">${[['all', 'tr_area_all'], ['personal', 'tr_area_personal'], ['work', 'tr_area_work']].map(([a, k]) => `<button type="button" class="tr-sg${C.fset.area === a ? ' on' : ''}" data-act="tr-farea" data-a="${a}" aria-pressed="${C.fset.area === a}">${esc(T(k))}</button>`).join('')}</div>`;
        const sel = FOLDERS.includes(C.fset.seg) ? C.fset.seg : '';
        const filterLine = sel ? `<p class="tr-fl-filter" role="status">${esc(T('tr_fl_showing', { f: folderLabel(sel) }))} · <button type="button" class="tr-fl-clear" data-act="tr-fclear">${esc(T('tr_fl_unfilter'))}</button></p>` : '';
        return `${head}${upBox()}${C.flErr ? `<p class="mi-err" role="alert">${esc(C.flErr)}</p>` : ''}${L.files.length ? `${seg}<div class="mi-field tr-in"><input type="search" inputmode="search" autocomplete="off" maxlength="60" placeholder="${esc(T('tr_fl_search'))}" aria-label="${esc(T('tr_fl_search'))}" data-trs="q" value="${esc(C.fset.q)}"></div>` : ''}${filterLine}<div id="mi-tr-fl-list">${fileListHtml()}</div><p class="mi-muted tr-small">${esc(T('tr_fl_priv'))}</p>`;
    }
    async function editFileSave(form) {
        const m = S.modal; if (!m || m.type !== 'tr-fedit') return;
        const name = (document.getElementById('mi-tr-fedit-name') || {}).value || '';
        try { await H.api('PUT', `/training/files/${m.id}`, { name, area: m.area }); S.modal = null; H.toast(T('tr_fl_saved')); await loadFiles(); H.render(); }
        catch (e) { const el = document.getElementById('mi-tr-fedit-err'); if (bad(e, true)) return; if (el) { el.textContent = err(e); el.hidden = false; } }
    }
    async function deleteFile(id) {
        S.modal = null;
        try {
            const out = await H.api('DELETE', `/training/files/${id}`); C.fl = { ...C.fl, ...out };
            H.toast(T('tr_fl_deleted')); loadExt();
        } catch (e) { bad(e); }
        H.render();
    }

    // ---- el selector de archivos (entrega, material o certificado de otra institución) ----
    function pickAccept(p) { return p.mode === 'ext' ? CERT_ACCEPT : p.kind === 'video' ? VIDEO_ACCEPT : p.kind === 'file' ? DOC_ACCEPT : FILE_ACCEPT; }
    function pickList(p) {
        return fl().files.filter((f) => (p.mode === 'ext' ? fileExts(CERT_ACCEPT).includes(f.ext.toLowerCase()) : p.kind === 'video' ? f.folder === 'videos' : p.kind === 'file' ? f.folder !== 'videos' : true));
    }
    function pickModal(m) {
        const L = pickList(m); const sel = new Set(m.sel || []);
        const rows = L.length ? L.map((f) => `<button type="button" class="tr-prow2${sel.has(f.id) ? ' on' : ''}" data-act="tr-pick-file" data-id="${f.id}" aria-pressed="${sel.has(f.id)}"><span class="tr-fc-i" aria-hidden="true">${folderIcon(f.folder)}</span><span class="tr-fc-t"><b>${esc(fileLine(f))}</b><small class="mi-muted">${esc(fmtSize(f.size))} · ${esc(areaLabel(f.area))}</small></span>${sel.has(f.id) ? ICON_CHECK : ''}</button>`).join('') : `<p class="mi-muted tr-small" style="margin:0">${esc(C.fl ? T(m.kind === 'video' ? 'tr_pick_empty_v' : 'tr_pick_empty') : T('tr_loading'))}</p>`;
        const upBtn = filesOn() && canMake() ? `<button type="button" class="mi-btn small ghost" data-act="tr-pick-up"${C.up ? ' disabled' : ''}>${ICON_UPLOAD}<span>${esc(T('tr_pick_up'))}</span></button>${fileInput('pick', ` accept="${pickAccept(m)}"`)}` : '';
        const multi = m.mode === 'material' || m.mode === 'planmat';
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal tr-pickm" role="dialog" aria-modal="true"><h2>${esc(T(m.mode === 'planmat' ? 'tr_pick_h_plan' : m.mode === 'material' ? 'tr_pick_h_mat' : m.mode === 'ext' ? 'tr_pick_h_ext' : 'tr_pick_h_ent'))}</h2>${m.mode === 'material' ? `<small class="mi-muted">${esc(T('tr_pick_max', { n: (C.fl && C.fl.limits && C.fl.limits.maxMaterial) || 5 }))}</small>` : m.mode === 'planmat' ? `<small class="mi-muted">${esc(T('tr_pick_max_plan', { n: (C.fl && C.fl.limits && C.fl.limits.maxPlanMaterial) || 10 }))}</small>` : ''}<div class="tr-picklist">${rows}</div>${upBox()}${upBtn}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(multi ? T('tr_cancel') : T('tr_fl_close'))}</button>${multi ? `<button type="button" class="mi-btn" data-act="tr-pick-done">${esc(T('tr_pick_done'))}</button>` : ''}</div></div></div>`;
    }
    function openPicker(p) { S.modal = { type: 'tr-fpick', ...p }; H.render(); if (!C.fl) loadFiles(); }
    // lo que se eligió se anota donde se pidió: la entrega de una actividad, el material de una actividad que se está armando o el archivo de un certificado externo
    function applyPick(m, f) {
        if (m.mode === 'entrega') { draftOf(m.itemId).file = fbrief(f); }
        else if (m.mode === 'ext' && C.xform) C.xform.file = fbrief(f);
        else if (m.mode === 'material' && C.form) { const it = itemOf(C.form, m.s, m.i); if (it && !it.material.some((x) => x.id === f.id) && it.material.length < 5) it.material.push(fbrief(f)); }
        else if (m.mode === 'planmat' && C.form) { if (!C.form.material.some((x) => x.id === f.id) && C.form.material.length < planMax()) C.form.material.push(fbrief(f)); }
    }
    async function pickUpload(file, m) {
        const kind = fileExts(pickAccept(m));
        const ext = String(file.name.split('.').pop() || '').toLowerCase();
        if (!kind.includes(ext)) { H.toast(T(m.mode === 'entrega' ? 'tr_e_ENTREGA_FILE_KIND' : 'tr_e_FILE_TYPE')); return; }
        const made = await uploadFile(file, { purpose: m.mode === 'entrega' ? 'entrega' : m.mode === 'ext' ? 'cert' : 'material', itemId: m.itemId, area: m.mode === 'ext' ? (C.xform && C.xform.area) || 'work' : 'work' });
        if (made) {
            applyPick(m, made);
            if (m.mode === 'material' || m.mode === 'planmat') { m.sel = [...(m.sel || []), made.id]; H.render(); } else { S.modal = null; H.render(); }
        }
    }

    // ---- la actividad: el material (archivos) y la entrega con archivo o video ----
    const matButtons = (list) => list.map((f) => `<button type="button" class="mi-btn ghost tr-mat tr-matf" data-act="tr-mat-open" data-id="${f.id}"><span class="tr-fc-i" aria-hidden="true">${folderIcon(f.folder)}</span><span>${esc(fileLine(f))}</span><small class="mi-muted">${esc(fmtSize(f.size))}</small></button>`).join('');
    function fileEntregaBlock(it, d) {
        const kind = it.entrega === 'video' ? 'video' : 'file';
        const on = filesOn();
        if (C.fl === null && !C.flErr) loadFiles();
        if (!on && C.fl) return `<p class="tr-infob">${esc(T('tr_ent_soon'))}</p>`;
        const accept = kind === 'video' ? VIDEO_ACCEPT : DOC_ACCEPT;
        const chosen = d.file ? `<div class="tr-chosen"><span class="tr-fc-i" aria-hidden="true">${folderIcon(d.file.folder)}</span><span class="tr-fc-t"><b>${esc(fileLine(d.file))}</b><small class="mi-muted">${esc(fmtSize(d.file.size))}</small></span><button type="button" class="mi-icon-btn tr-x" data-act="tr-ent-clear" data-id="${it.id}" aria-label="${esc(T('tr_ent_clear'))}">${ICON_X}</button></div>` : `<p class="mi-muted tr-small" style="margin:0">${esc(T(kind === 'video' ? 'tr_ent_none_v' : 'tr_ent_none_f'))}</p>`;
        return `${chosen}${C.up && C.up.itemId === it.id ? upBox() : ''}<div class="tr-acts"><button type="button" class="mi-btn small ghost" data-act="tr-ent-up" data-id="${it.id}"${C.up ? ' disabled' : ''}>${ICON_UPLOAD}<span>${esc(T(kind === 'video' ? 'tr_ent_up_v' : 'tr_ent_up_f'))}</span></button><button type="button" class="mi-btn small ghost" data-act="tr-ent-pick" data-id="${it.id}">${ICON_FOLDER}<span>${esc(T('tr_ent_pick'))}</span></button></div>${fileInput('ent', ` accept="${accept}" data-id="${it.id}"`)}<small class="mi-muted">${esc(T('tr_ent_hint', { max: fmtSize(((C.fl && C.fl.limits && C.fl.limits.maxMb) || 100) * 1048576) }))}</small>`;
    }
    const entregaFileView = (it) => (it.entregaFile ? `<div class="tr-od"><small>${esc(T('tr_ac_yours'))}</small><button type="button" class="mi-btn ghost tr-mat tr-matf" data-act="tr-ent-view" data-id="${it.entregaFile.id}"><span class="tr-fc-i" aria-hidden="true">${folderIcon(it.entregaFile.folder)}</span><span>${esc(fileLine(it.entregaFile))}</span><small class="mi-muted">${esc(fmtSize(it.entregaFile.size))}</small></button></div>` : '');

    // ---- armar un plan: el material de cada actividad ----
    function materialRow(si, ii, it) {
        if (!filesOn()) return '';
        const chips = it.material.map((f) => `<span class="tr-fc on tr-matchip"><span>${esc(fileLine(f))}</span><button type="button" class="tr-chipx" data-act="tr-matf-rm" data-s="${si}" data-i="${ii}" data-id="${f.id}" aria-label="${esc(T('tr_matf_rm_aria', { n: fileLine(f) }))}">${ICON_X}</button></span>`).join('');
        return `<div class="mi-field"><span class="mi-label">${esc(T('tr_f_material'))}</span>${chips ? `<div class="tr-chips">${chips}</div>` : ''}${it.material.length < 5 ? `<button type="button" class="mi-btn small ghost" data-act="tr-matf-add" data-s="${si}" data-i="${ii}">${ICON_PLUS}<span>${esc(T('tr_f_material_add'))}</span></button>` : ''}<small class="mi-muted">${esc(T('tr_f_material_hint'))}</small></div>`;
    }
    const ownerMaterial = (i) => (i.material && i.material.length ? `<div class="tr-ownmat">${matButtons(i.material)}</div>` : '');

    // =================================================================================
    // BIBLIOTECA ↔ CAPACITACIONES (2026-12-21): un archivo de mi biblioteca se LIGA a mis planes (a todo el plan o a algunas actividades) desde dos lados:
    //   · la biblioteca: al subir algo («¿Con qué capacitación tiene que ver?») y en cada tarjeta («Usar en…»)
    //   · armar el plan: el material de cada actividad y, nuevo, el «Material de todo el plan»
    // Quien participa en el plan lo ve; nadie más. El servidor revisa que el archivo y el plan sean MÍOS y que el plan siga abierto (uno cerrado solo se muestra).
    // =================================================================================
    const planMax = () => (C.fl && C.fl.limits && C.fl.limits.maxPlanMaterial) || 10;
    const linkFile = (id) => fl().files.find((x) => x.id === id) || null;
    function ownItem(itemId) { for (const p of C.plans || []) for (const sc of p.sections) for (const i of sc.items) if (i.id === itemId) return { p, s: sc, i }; return null; }
    // «Usado en N»: la lista corta de dónde es material este archivo (se abre con un toque)
    function usedHtml(f) {
        const u = f.usedIn || []; if (!u.length) return '';
        const li = u.map((x) => `<li>${esc(x.kind === 'plan' ? T('tr_lk_u_plan', { p: x.plan }) : T('tr_lk_u_item', { n: x.num, t: x.title, p: x.plan }))}${x.closed ? ` <em>${esc(T('tr_lk_closed_tag'))}</em>` : ''}</li>`).join('');
        return `<details class="tr-used"><summary>${esc(T(u.length === 1 ? 'tr_lk_used1' : 'tr_lk_used', { n: u.length }))}</summary><ul>${li}</ul></details>`;
    }
    const lkIsOpen = (m, p, plans) => (m.openPl ? m.openPl.includes(p.id) : plans.length === 1 || p.sections.some((sc) => sc.items.some((i) => m.items.includes(i.id))));
    function linkModal(m) {
        const fo = linkFile(m.id); if (!fo) return '';
        const lim = (C.fl && C.fl.limits) || {}; const maxI = lim.maxMaterial || 5; const maxP = planMax();
        const plans = C.plans || []; const whole = new Set(m.plans); const sel = new Set(m.items);
        const box = (on, off) => `<i class="tr-box${on ? ' on' : ''}${off ? ' off' : ''}" aria-hidden="true">${on ? ICON_CHECK : ''}</i>`;
        const closed = [...new Map((fo.usedIn || []).filter((u) => u.closed).map((u) => [u.planId, u])).values()];
        const planBlock = (p) => {
            const isWhole = whole.has(p.id);
            const nAct = p.sections.reduce((n, sc) => n + sc.items.length, 0);
            const full = !isWhole && (p.material || []).filter((x) => x.id !== m.id).length >= maxP;
            const open = !isWhole && lkIsOpen(m, p, plans);
            const nSel = p.sections.reduce((n, sc) => n + sc.items.filter((i) => sel.has(i.id)).length, 0);
            const rows = open ? p.sections.map((sc) => `${p.sections.length > 1 ? `<small class="tr-lk-sec">${esc(secName(sc))}</small>` : ''}${sc.items.map((i) => {
                const on = sel.has(i.id); const fullI = !on && (i.material || []).filter((x) => x.id !== m.id).length >= maxI;
                return `<button type="button" class="tr-lkc tr-lki" data-act="tr-lk-item" data-id="${i.id}" role="checkbox" aria-checked="${on}"${fullI ? ' disabled' : ''}>${box(on, fullI)}<span><b>${esc(T('tr_ac_title', { n: i.num }))} · ${esc(i.title)}</b>${fullI ? `<small>${esc(T('tr_lk_item_full', { n: maxI }))}</small>` : ''}</span></button>`;
            }).join('')}`).join('') : '';
            return `<section class="tr-lkp"><button type="button" class="tr-lkc" data-act="tr-lk-plan" data-id="${p.id}" role="checkbox" aria-checked="${isWhole}"${full ? ' disabled' : ''}>${box(isWhole, full)}<span><b>${esc(p.name)}</b><small>${esc(full ? T('tr_lk_plan_full', { n: maxP }) : T(nAct === 1 ? 'tr_lk_whole1' : 'tr_lk_whole', { n: nAct }))}</small></span></button>
                ${isWhole ? `<p class="mi-muted tr-small tr-lk-note">${esc(T('tr_lk_whole_note'))}</p>` : `<button type="button" class="tr-lkmore" data-act="tr-lk-open" data-id="${p.id}" aria-expanded="${open}">${esc(open ? T('tr_lk_hide') : `${T('tr_lk_pick')}${nSel ? ` · ${nSel}` : ''}`)}</button>${open ? `<div class="tr-lkrows" role="group" aria-label="${esc(p.name)}">${rows}</div>` : ''}`}</section>`;
        };
        const lockBlock = (u) => `<section class="tr-lkp tr-lkp-lock"><span class="tr-lkl">${ICON_LOCK}<span><b>${esc(u.plan)}</b><small>${esc(T('tr_lk_closed'))} · ${esc(T('tr_lk_closed_why'))}</small></span></span></section>`;
        let body;
        if (C.plans === null) body = `<p class="mi-muted" role="status">${esc(C.error ? T('tr_lk_noload') : T('tr_loading'))}</p>`;
        else if (!plans.length && !closed.length) body = `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_lk_none'))}</p>`;
        else body = `<div class="tr-lklist">${plans.map(planBlock).join('')}${closed.map(lockBlock).join('')}</div>`;
        const nI = m.items.filter((id) => { const it = ownItem(id); return !it || !whole.has(it.p.id); }).length;
        const parts = []; if (whole.size) parts.push(T(whole.size === 1 ? 'tr_lk_p1' : 'tr_lk_pn', { n: whole.size })); if (nI) parts.push(T(nI === 1 ? 'tr_lk_a1' : 'tr_lk_an', { n: nI }));
        const sum = plans.length || closed.length ? `<p class="tr-lksum" role="status" aria-live="polite">${esc(parts.length ? T('tr_lk_sum', { x: parts.join(' · ') }) : T('tr_lk_sum0'))}</p>` : '';
        const canSave = C.plans !== null && (plans.length > 0);
        return `<div class="mi-modal-bg" role="presentation"><div class="mi-modal tr-pickm tr-lkm" role="dialog" aria-modal="true" aria-labelledby="mi-tr-lk-h"><h2 id="mi-tr-lk-h">${esc(m.fresh ? T('tr_lk_h') : T('tr_lk_h2'))}</h2><div class="tr-lkfile"><span class="tr-fc-i" aria-hidden="true">${folderIcon(fo.folder)}</span><span class="tr-fc-t"><b>${esc(fileLine(fo))}</b><small class="mi-muted">${esc(fmtSize(fo.size))}</small></span></div><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_lk_sub'))}</p>${body}${sum}${m.err ? `<p class="mi-err" role="alert">${esc(m.err)}</p>` : ''}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(m.fresh ? T('tr_lk_later') : T('tr_cancel'))}</button>${canSave ? `<button type="button" class="mi-btn" data-act="tr-lk-save"${m.busy ? ' disabled' : ''}>${esc(m.busy ? T('tr_lk_saving') : T('tr_lk_save'))}</button>` : ''}</div></div></div>`;
    }
    // repinta la hoja SIN perder dónde ibas (la lista de planes puede ser larga) ni el botón que tocaste
    function lkRender() {
        const box0 = document.querySelector('.tr-lkm'); const y = box0 ? box0.scrollTop : 0;
        const a = document.activeElement; const act = a && a.dataset ? a.dataset.act : ''; const aid = a && a.dataset ? a.dataset.id : '';
        H.render();
        const box1 = document.querySelector('.tr-lkm'); if (box1) box1.scrollTop = y;
        if (act) { const el = document.querySelector(`.tr-lkm [data-act="${act}"]${aid ? `[data-id="${aid}"]` : ''}`); if (el && !el.disabled) el.focus({ preventScroll: true }); }
    }
    const lkModal = () => (S.modal && S.modal.type === 'tr-link' ? S.modal : null);
    function linkTogglePlan(id) { const m = lkModal(); if (!m) return; const k = m.plans.indexOf(id); if (k >= 0) m.plans.splice(k, 1); else m.plans.push(id); m.err = ''; lkRender(); }
    function linkToggleItem(id) { const m = lkModal(); if (!m) return; const k = m.items.indexOf(id); if (k >= 0) m.items.splice(k, 1); else m.items.push(id); m.err = ''; lkRender(); }
    function linkToggleOpen(id) {
        const m = lkModal(); if (!m) return; const plans = C.plans || [];
        if (!m.openPl) m.openPl = plans.filter((p) => lkIsOpen(m, p, plans)).map((p) => p.id);
        const k = m.openPl.indexOf(id); if (k >= 0) m.openPl.splice(k, 1); else m.openPl.push(id); lkRender();
    }
    async function openLink(fileId, fresh) {
        const fo = linkFile(fileId); if (!fo) return;
        const m = { type: 'tr-link', id: fileId, fresh: !!fresh, items: [], plans: [], openPl: null, busy: false, err: '' };
        (fo.usedIn || []).forEach((u) => { if (u.closed) return; if (u.kind === 'plan') m.plans.push(u.planId); else m.items.push(u.itemId); });
        S.modal = m; H.render();
        await loadPlans(); // siempre se vuelven a pedir los planes: así los topes (5 por actividad, 10 por plan) están al día
        if (lkModal() === m) lkRender();
    }
    // Al subir un archivo nuevo a la biblioteca: si ya armó planes, se le pregunta con cuál tiene que ver (puede decir «Ahora no»)
    async function offerLink(made) {
        if (!made || !filesOn() || !canMake()) return;
        if (C.plans === null) await loadPlans();
        if (!(C.plans || []).length || S.view !== 'training' || S.modal) return;
        await openLink(made.id, true);
    }
    async function saveLink() {
        const m = lkModal(); if (!m || m.busy) return;
        if (offline()) { m.err = T('tr_fl_offline'); lkRender(); return; } // sin señal: lo elegido se queda en la hoja
        const whole = new Set(m.plans);
        const items = m.items.filter((id) => { const it = ownItem(id); return !it || !whole.has(it.p.id); }); // lo que ya cubre «todo el plan» no se repite
        m.busy = true; m.err = ''; lkRender();
        try {
            await H.api('PUT', `/training/files/${m.id}/links`, { items, plans: m.plans });
            S.modal = null; H.toast(T('tr_lk_saved')); await loadFiles(); loadPlans(); H.render();
        } catch (e) {
            m.busy = false;
            if (bad(e, true)) { S.modal = null; H.render(); return; }
            m.err = err(e); lkRender();
            if (e && (e.code === 'NOT_FOUND' || e.code === 'LINK_CAP' || e.code === 'LINK_CLOSED')) { await loadPlans(); if (lkModal() === m) lkRender(); }
        }
    }
    // armar el plan: el material de TODO el plan (lo ven todas las personas, desde cualquier actividad)
    function planMaterialRow(f) {
        if (!filesOn()) return '';
        const chips = f.material.map((x) => `<span class="tr-fc on tr-matchip"><span>${esc(fileLine(x))}</span><button type="button" class="tr-chipx" data-act="tr-planmat-rm" data-id="${x.id}" aria-label="${esc(T('tr_matf_rm_aria', { n: fileLine(x) }))}">${ICON_X}</button></span>`).join('');
        return `<section class="mi-card tr-fs"><span class="mi-label">${esc(T('tr_f_planmat'))}</span>${chips ? `<div class="tr-chips">${chips}</div>` : ''}${f.material.length < planMax() ? `<button type="button" class="mi-btn small ghost" data-act="tr-planmat-add">${ICON_PLUS}<span>${esc(T('tr_f_planmat_add'))}</span></button>` : ''}<small class="mi-muted">${esc(T('tr_f_planmat_hint'))}</small></section>`;
    }

    // ---- certificados de OTRAS instituciones ----
    const todayIso = () => todayStr();
    const extState = (c) => (c.validUntil ? (c.validUntil < todayIso() ? 'expired' : 'valid') : 'none');
    function extCard(c) {
        const st = extState(c);
        return `<article class="mi-card tr-xc"><div class="tr-fc-h"><span class="tr-fc-i" aria-hidden="true">${ICON_CERT}</span><span class="tr-fc-t"><b>${esc(c.name)}</b><small class="mi-muted">${esc(c.institution)}</small></span>${chip(T('tr_x_unverified'), 'tr-chip-unv')}</div>
            <span class="tr-meta"><span class="tr-t">${esc(T('tr_x_issued', { d: fmtFull(`${c.issuedOn}T12:00:00Z`) }))}</span>${st === 'none' ? '' : `<span class="tr-t ${st === 'expired' ? 'tr-t-bad' : ''}">${esc(T(st === 'expired' ? 'tr_x_expired' : 'tr_x_valid', { d: fmtFull(`${c.validUntil}T12:00:00Z`) }))}</span>`}${tag(areaLabel(c.area), c.area === 'personal' ? 'tr-tg-p' : 'tr-tg-w')}</span>
            <div class="tr-acts">${c.file ? `<button type="button" class="mi-btn small" data-act="tr-xview" data-id="${c.file.id}">${esc(T('tr_x_view'))}</button>` : ''}<button type="button" class="mi-btn small ghost" data-act="tr-xedit" data-id="${c.id}">${esc(T('tr_fl_edit'))}</button><button type="button" class="mi-btn small danger" data-act="tr-xdel-ask" data-id="${c.id}">${esc(T('tr_fl_del'))}</button></div></article>`;
    }
    function extSection() {
        if (C.ext === null) return '';
        const list = C.ext.filter((c) => C.area === 'all' || c.area === C.area);
        const add = filesOn() && canMake() ? `<button type="button" class="mi-btn small ghost block" data-act="tr-xnew">${ICON_PLUS}<span>${esc(T('tr_x_add'))}</span></button>` : '';
        if (!C.ext.length && !add) return '';
        return `<h2 class="tr-h">${esc(T('tr_x_h'))}</h2><p class="mi-muted tr-small" style="margin:0">${esc(T('tr_x_hint'))}</p>${list.length ? list.map(extCard).join('') : (C.ext.length ? `<p class="mi-muted">${esc(T('tr_certs_empty_f'))}</p>` : '')}${add}`;
    }
    const newXform = (c) => ({ id: c ? c.id : 0, name: c ? c.name : '', institution: c ? c.institution : '', issuedOn: c ? c.issuedOn : '', validUntil: c ? c.validUntil : '', area: c ? c.area : 'work', file: c && c.file ? fbrief(c.file) : null, busy: false, error: '' });
    function extFormView() {
        const x = C.xform; if (!x) return `${backBar(T('tr_title'))}<p class="mi-muted">${esc(T('tr_e_NOT_FOUND'))}</p>`;
        const chosen = x.file ? `<div class="tr-chosen"><span class="tr-fc-i" aria-hidden="true">${folderIcon(x.file.folder)}</span><span class="tr-fc-t"><b>${esc(fileLine(x.file))}</b><small class="mi-muted">${esc(fmtSize(x.file.size))}</small></span></div>` : `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_x_nofile'))}</p>`;
        return `${backBar(T(x.id ? 'tr_x_edit_h' : 'tr_x_new_h'), chip(T('tr_x_unverified'), 'tr-chip-unv'))}<section class="mi-card tr-fs">
            <p class="mi-muted tr-small" style="margin:0">${esc(T('tr_x_hint'))}</p>
            <div class="mi-field"><label for="mi-tr-x-name">${esc(T('tr_x_name'))}</label><input id="mi-tr-x-name" type="text" maxlength="80" autocomplete="off" data-trx="name" value="${esc(x.name)}"></div>
            <div class="mi-field"><label for="mi-tr-x-inst">${esc(T('tr_x_inst'))}</label><input id="mi-tr-x-inst" type="text" maxlength="80" autocomplete="off" data-trx="institution" value="${esc(x.institution)}"></div>
            <div class="tr-two"><div class="mi-field"><label for="mi-tr-x-date">${esc(T('tr_x_date'))}</label><input id="mi-tr-x-date" type="date" data-trx="issuedOn" value="${esc(x.issuedOn)}" max="${esc(todayIso())}"></div><div class="mi-field"><label for="mi-tr-x-valid">${esc(T('tr_x_until'))}</label><input id="mi-tr-x-valid" type="date" data-trx="validUntil" value="${esc(x.validUntil)}"></div></div>
            <div class="mi-field"><span class="mi-label">${esc(T('tr_f_area'))}</span><div class="tr-chips" role="group">${[['work', T('tr_area_work')], ['personal', T('tr_area_personal')]].map(([v, l]) => `<button type="button" class="tr-fc${x.area === v ? ' on' : ''}" data-act="tr-xarea" data-v="${v}" aria-pressed="${x.area === v}">${esc(l)}</button>`).join('')}</div></div>
            <div class="mi-field"><span class="mi-label">${esc(T('tr_x_file'))}</span>${chosen}${C.up ? upBox() : ''}<div class="tr-acts"><button type="button" class="mi-btn small ghost" data-act="tr-xup"${C.up ? ' disabled' : ''}>${ICON_UPLOAD}<span>${esc(T('tr_x_up'))}</span></button><button type="button" class="mi-btn small ghost" data-act="tr-xpick">${ICON_FOLDER}<span>${esc(T('tr_ent_pick'))}</span></button></div>${fileInput('xcert', ` accept="${CERT_ACCEPT}"`)}</div></section>
            ${x.error ? `<p class="mi-err" role="alert">${esc(x.error)}</p>` : ''}<button type="button" class="mi-btn block" data-act="tr-xsave"${x.busy ? ' disabled' : ''}>${esc(x.busy ? T('tr_x_saving') : T('tr_x_save'))}</button>`;
    }
    async function saveExt() {
        const x = C.xform; if (!x || x.busy) return;
        if (!x.file) { x.error = T('tr_e_EXT_FILE'); H.render(); return; }
        x.busy = true; x.error = ''; H.render();
        const body = { name: x.name.trim(), institution: x.institution.trim(), issuedOn: x.issuedOn, validUntil: x.validUntil || '', area: x.area, fileId: x.file.id };
        try { const out = await H.api(x.id ? 'PUT' : 'POST', x.id ? `/training/ext-certs/${x.id}` : '/training/ext-certs', body); C.ext = out.certs || []; C.xform = null; H.toast(T('tr_x_saved')); back(); await loadFiles(); }
        catch (e) { x.busy = false; if (!bad(e, true)) x.error = err(e); H.render(); }
    }

    // ---- la vista y la barra de abajo ----
    function dataCard(inService) {
        const c = me(); if (!c || !c.hasData) return '';
        return `<section class="mi-card" id="mi-tr-mydata"><h2>${esc(T('tr_data_title'))}</h2><p class="mi-muted" style="margin:0">${esc(c.visible || inService ? T('tr_data_hint') : T('tr_data_yo'))}</p>
            <button type="button" class="mi-btn ghost block" data-act="tr-download">${esc(T('tr_dl'))}</button><button type="button" class="mi-btn danger block" data-act="tr-data-ask">${esc(T('tr_del_data'))}</button></section>`;
    }
    // =================================================================================
    // «DE MI NEGOCIO» (Capacitación pieza 4): vincular mi Umbral con mi cuenta de empleado de un negocio con el código que genero en la Web o la App de ese negocio, y ver aquí lo que me asignó.
    // Lo que se ve y lo que se puede hacer lo decide el servidor con las mismas reglas de «Mis capacitaciones» del negocio (aquí solo se pinta). Nada de esto se guarda en el aparato: sin señal solo sale el aviso.
    // =================================================================================
    const bizLinks = () => (C.biz && C.biz.links) || [];
    const BIZ_CHIP = { pend: 'tr-chip-pending', curso: 'tr-chip-progress', ok: 'tr-chip-done', venc: 'tr-chip-failed' };
    const httpsUrl = (u) => (/^https:\/\//i.test(String(u || '')) ? String(u) : '');
    const bizQuery = () => `today=${todayStr()}&lang=${H.lang()}`;
    async function loadBiz() {
        const seq = ++C.seqB;
        try { const out = await H.api('GET', `/training/biz?${bizQuery()}`); if (seq !== C.seqB) return; C.biz = { links: out.links || [], max: out.max || 5 }; C.error = ''; C.offlineShown = false; }
        catch (e) { if (seq !== C.seqB) return; if (bad(e, true)) { repaint(); return; } C.error = err(e); C.offlineShown = offline(); }
        repaint();
    }
    function bizCard() { // el acceso de «Para mí» a «De mi negocio»: UNA fila pequeña y toda tocable (Daniel, 2026-12-22: «debe ser algo pequeño pero presente»); el texto largo queda para el lector de pantalla (aria-describedby) y para el Modo ayuda
        const n = C.biz ? bizLinks().length : Number(me() && me().bizLinks) || 0;
        const desc = n ? '' : T('tr_biz_card_none');
        return `<button type="button" class="mi-card tr-biz-card tr-biz-row" data-act="tr-biz"${desc ? ' aria-describedby="mi-tr-biz-d"' : ''}>${ICON_BIZ}<span class="tr-biz-t"><b>${esc(T('tr_biz_title'))}</b><small>${esc(n ? T(n === 1 ? 'tr_biz_card_1' : 'tr_biz_card_n', { n }) : T('tr_biz_card_short'))}</small></span><span class="tr-biz-go">${esc(T('tr_biz_open'))}${ICON_NEXT}</span></button>${desc ? `<span id="mi-tr-biz-d" class="mi-sr">${esc(desc)}</span>` : ''}`;
    }
    function bizItem(l, it) {
        const busy = !!C.bizBusy[`${l.id}-${it.id}`]; const st = BIZ_CHIP[it.status] ? it.status : 'pend';
        const btn = (act, label, allowed, cls) => `<button type="button" class="mi-btn small${cls ? ` ${cls}` : ''}" data-act="${act}" data-l="${l.id}" data-id="${it.id}"${busy || !allowed ? ' disabled' : ''}>${esc(label)}</button>`;
        const m = it.material || {}; const href = m.kind === 'link' || m.kind === 'video' ? httpsUrl(m.url) : '';
        const mat = href ? `<a class="mi-btn small ghost tr-mat" data-act="tr-biz-mat" data-l="${l.id}" data-id="${it.id}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${ICON_LINK}<span>${esc(T('tr_biz_mat'))}</span></a>`
            : m.kind === 'support' && !m.missing ? `<button type="button" class="mi-btn small ghost tr-mat" data-act="tr-biz-mat" data-l="${l.id}" data-id="${it.id}"${busy ? ' disabled' : ''}>${ICON_LINK}<span>${esc(T('tr_biz_mat'))}</span></button>` : '';
        const acts = it.status === 'ok' ? btn('tr-biz-undo', T('tr_biz_undo'), l.canFinish, 'ghost')
            : `${it.status === 'curso' ? '' : btn('tr-biz-start', T('tr_biz_start'), l.canStart, 'ghost')}${btn('tr-biz-done', T('tr_biz_finish'), l.canFinish, '')}`;
        return `<li class="tr-bz-it"><div class="tr-bz-h"><b>${esc(it.name)}</b>${chip(T(`tr_biz_st_${st}`), BIZ_CHIP[st])}</div>${it.description ? `<p class="mi-muted tr-small" style="margin:0">${esc(it.description)}</p>` : ''}${it.dueDate ? `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_due', { d: fmtDay(it.dueDate) }))}</p>` : ''}<div class="tr-bz-btns">${mat}${acts}</div></li>`;
    }
    function bizLinkCard(l) {
        const note = (key) => `<p class="mi-muted" style="margin:0">${esc(T(key))}</p>`;
        const items = l.items || [];
        const body = l.state === 'gone' ? note('tr_biz_gone') : l.state === 'off' ? note('tr_biz_off') : l.state === 'notperson' ? note('tr_biz_notperson') : !items.length ? note('tr_biz_none_assigned')
            : `${!l.canStart && !l.canFinish ? `<p class="mi-note" role="status">${esc(T('tr_biz_readonly'))}</p>` : ''}<ul class="tr-bz-ul">${items.map((it) => bizItem(l, it)).join('')}</ul>`;
        return `<section class="mi-card tr-bz" aria-label="${esc(l.business)}"><div><h2>${esc(l.business)}</h2><small class="mi-muted">${esc(T('tr_biz_since', { d: fmtStamp(l.linkedAt) }))}</small></div>${body}<button type="button" class="mi-btn small ghost" data-act="tr-biz-unlink-ask" data-id="${l.id}">${esc(T('tr_biz_unlink'))}</button></section>`;
    }
    function bizView() {
        const head = backBar(T('tr_biz_title'));
        if (!C.biz) return `${head}<p class="mi-muted" role="status">${esc(C.error || offline() ? T('tr_biz_needs_signal') : T('tr_loading'))}</p>`;
        const links = bizLinks(); const privacy = `<p class="mi-muted tr-small" style="margin:0">${esc(T('tr_biz_privacy'))}</p>`;
        if (!links.length) return `${head}<section class="mi-card"><h2>${esc(T('tr_biz_empty_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tr_biz_empty_p'))}</p>${privacy}<button type="button" class="mi-btn" data-act="tr-biz-link">${esc(T('tr_biz_link'))}</button></section>`;
        return `${head}${privacy}${links.map(bizLinkCard).join('')}${links.length < (C.biz.max || 5) ? `<button type="button" class="mi-btn ghost block" data-act="tr-biz-link">${esc(T('tr_biz_link_more'))}</button>` : ''}`;
    }
    function bizFormModal() {
        const f = C.bf; if (!f) return '';
        const shell = (inner) => `<div class="mi-modal-bg" role="presentation"><form class="mi-modal" id="mi-tr-biz-form" role="dialog" aria-modal="true">${inner}</form></div>`;
        const errP = `<p class="mi-err" role="alert"${f.error ? '' : ' hidden'}>${esc(f.error)}</p>`;
        if (f.step === 1) return shell(`<h2>${esc(T('tr_biz_form_h'))}</h2><p class="mi-muted" style="margin:0">${esc(T('tr_biz_form_p'))}</p><div class="mi-field"><label for="mi-tr-biz-code">${esc(T('tr_biz_code'))}</label><input id="mi-tr-biz-code" class="tr-bz-code" type="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="12" placeholder="ABCD-EFGH" value="${esc(f.code)}" required></div>${errP}<div class="row"><button type="button" class="mi-btn ghost" data-act="modal-close">${esc(T('tr_cancel'))}</button><button type="submit" class="mi-btn"${f.busy ? ' disabled' : ''}>${esc(T('tr_biz_check'))}</button></div>`);
        return shell(`<h2>${esc(T('tr_biz_consent_h', { biz: f.business }))}</h2><p class="mi-muted" style="margin:0">${esc(T('tr_biz_consent_p'))}</p><label class="tr-check tr-bz-chk"><input type="checkbox" id="mi-tr-biz-consent"${f.consent ? ' checked' : ''}> <span>${esc(T('tr_biz_consent_chk'))}</span></label>${errP}<div class="row"><button type="button" class="mi-btn ghost" data-act="tr-biz-code-back">${esc(T('tr_biz_back'))}</button><button type="submit" class="mi-btn"${f.busy || !f.consent ? ' disabled' : ''}>${esc(T('tr_biz_do'))}</button></div>`);
    }
    const setBiz = (out) => { C.biz = { links: out.links || [], max: out.max || 5 }; };
    const putLink = (link) => { if (C.biz && link) C.biz.links = C.biz.links.map((x) => (x.id === link.id ? link : x)); };
    async function bizSubmit() {
        const f = C.bf; if (!f || f.busy) return;
        if (offline()) { f.error = T('tr_biz_needs_signal'); H.render(); return; }
        const body = { today: todayStr(), lang: H.lang() };
        if (f.step === 1) {
            const inp = document.getElementById('mi-tr-biz-code'); if (inp) f.code = inp.value;
            if (!f.code.trim()) { f.error = T('tr_e_CODE_INVALID'); H.render(); return; }
            f.busy = true; f.error = ''; H.render();
            try { const out = await H.api('POST', '/training/biz/preview', { code: f.code.trim() }); f.business = out.business || ''; f.step = 2; f.consent = false; f.busy = false; H.render(); }
            catch (e) { f.busy = false; if (bad(e, true)) return; f.error = err(e); H.render(); }
            return;
        }
        if (!f.consent) { f.error = T('tr_e_CONSENT_NEEDED'); H.render(); return; }
        f.busy = true; f.error = ''; H.render();
        try {
            const out = await H.api('POST', '/training/biz/link', { ...body, code: f.code.trim(), consent: true });
            const name = f.business; setBiz(out); C.bf = null; S.modal = null; H.toast(T('tr_biz_linked', { biz: name })); H.reloadMe(); H.render();
        } catch (e) { f.busy = false; if (bad(e, true)) return; f.error = err(e); if (e && e.code === 'CODE_INVALID') f.step = 1; H.render(); }
    }
    async function bizMark(linkId, itemId, action) {
        const k = `${linkId}-${itemId}`; if (C.bizBusy[k]) return;
        if (offline()) { H.toast(T('tr_biz_needs_signal')); return; }
        C.bizBusy[k] = true; repaint();
        try { const out = await H.api('POST', `/training/biz/${linkId}/items/${itemId}/${action}`, { today: todayStr(), lang: H.lang() }); putLink(out.link); }
        catch (e) { bad(e); if (e && ['NOT_FOUND', 'TRN_NOT_FOUND', 'LINK_GONE', 'TRN_FORBIDDEN'].includes(e.code)) loadBiz(); }
        delete C.bizBusy[k]; repaint();
    }
    // Abrir el material: una liga o un video ya trae su dirección (la liga se abre sola); un archivo del negocio pide su dirección corta. En los dos casos el servidor lo marca «En curso» si la persona puede empezar
    async function bizMaterial(linkId, itemId, el) {
        if (offline()) { H.toast(T('tr_biz_needs_signal')); return; }
        const direct = el && el.tagName === 'A';
        try {
            const out = await H.api('POST', `/training/biz/${linkId}/items/${itemId}/material`, { today: todayStr(), lang: H.lang() });
            putLink(out.link);
            if (!direct && httpsUrl(out.url)) { const a = document.createElement('a'); a.href = out.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.appendChild(a); a.click(); a.remove(); }
        } catch (e) { bad(e, direct); if (e && ['NOT_FOUND', 'TRN_NOT_FOUND', 'LINK_GONE'].includes(e.code)) loadBiz(); }
        repaint();
    }
    async function bizUnlink() {
        const m = S.modal; S.modal = null;
        try { const out = await H.api('DELETE', `/training/biz/${m.id}?${bizQuery()}`); setBiz(out); H.toast(T('tr_biz_unlinked')); H.reloadMe(); }
        catch (e) { bad(e); if (e && e.code === 'NOT_FOUND') loadBiz(); }
        H.render();
    }
    const topScreen = () => C.screen === 'mine' || C.screen === 'assigned' || C.screen === 'certs' || C.screen === 'files';
    function view() {
        const body = { mine: mineView, avance: avanceView, plan: planDetail, act: actDetail, test: testView, result: resultView, assigned: assignedView, oplan: oplanView, form: formView, certs: certsView, cert: certView, sign: signView, mysig: mysigView, files: filesView, extform: extFormView, biz: bizView }[C.screen] || mineView;
        const fab = (C.screen === 'mine' || C.screen === 'assigned') && canMake() ? `<button type="button" class="tr-fab" data-act="tr-new">${ICON_PLUS}<span>${esc(T('tr_new'))}</span></button>` : '';
        // La barra de arriba ya dice «Capacitación» (Daniel, 2026-12-22: «quizá abajo no sea necesario»): si el título sería el mismo, queda solo para el lector de pantalla (mi-sr) y no ocupa lugar; «Certificados» y «Biblioteca» dicen otra cosa que la barra y se siguen viendo
        const h1Text = C.screen === 'certs' ? T('tr_certs_title') : C.screen === 'files' ? T('tr_fl_title') : T('tr_title');
        const h1Same = h1Text === T('tr_title');
        return `<main class="mi-main tr">${topScreen() ? `<h1${h1Same ? ' class="mi-sr"' : ''}>${esc(h1Text)}</h1>` : ''}<div id="mi-tr-banners">${banners()}</div>${(C.screen === 'mine' || C.screen === 'assigned') && window.MiReports ? window.MiReports.button('training') : ''}${body()}${C.screen === 'mine' && me() && me().hasData ? dataCard(true) : ''}${fab}</main>`;
    }
    function nav() {
        const cur = C.screen === 'files' ? 'files' : C.screen === 'certs' || C.screen === 'cert' || C.screen === 'extform' ? 'certs' : C.screen === 'assigned' || C.screen === 'oplan' || (C.screen === 'form' && C.formFrom === 'assigned') ? 'assigned' : 'mine';
        const tab = (screen, label, icon) => `<button type="button" class="mi-tab" data-act="tr-tab" data-screen="${screen}"${cur === screen ? ' aria-current="page"' : ''}>${icon}<span>${esc(label)}</span></button>`;
        return `<nav class="mi-nav tr-nav" aria-label="${esc(T('tr_title'))}"><div class="mi-nav-in n5"><button type="button" class="mi-tab mi-umb tr-umbral" data-act="tr-umbral" aria-label="${esc(T('tr_navUmbralAria'))}"><span class="mi-umb-c">${ICON_UMBRAL}</span><span>${esc(T('tr_navUmbral'))}</span></button>${tab('mine', T('tr_navMine'), ICON_MINE)}${canMake() ? tab('assigned', T('tr_navAssigned'), ICON_ASSIGNED) : ''}${tab('certs', T('tr_navCerts'), ICON_CERT)}${tab('files', T('tr_navFiles'), ICON_FOLDER)}</div></nav>`;
    }
    const logo = `<span class="mi-svc-logo" style="--svc:#0E7490;--svc-ink:#ffffff" aria-hidden="true">${ICON}</span>`;
    // Para quien recibió un plan SIN tener el servicio (no se lo ofrece la ficha de Servicios): una tarjeta arriba con la entrada. Con el servicio abierto no sale (ya tiene su ficha)
    function receiveCard() {
        const c = me(); if (!c || !c.visible || c.open) return '';
        const inv = Number(c.invites) || 0;
        const text = inv ? T(inv === 1 ? 'tr_recv_inv' : 'tr_recv_inv_n', { n: inv }) : !c.active && !c.plans && Number(c.bizLinks) > 0 ? T('tr_recv_biz') : T('tr_recv_plans');
        return `<section class="mi-card tr-recv"><h2>${esc(T('tr_title'))}</h2><p class="mi-muted" style="margin:0">${esc(text)}</p><button type="button" class="mi-btn" data-act="tr-open">${esc(T('tr_recv_open'))}</button></section>`;
    }

    // ---- acciones que hablan con el servidor ----
    async function answer(id, action) {
        try {
            await H.api('POST', `/training/invites/${id}/answer`, { action });
            H.toast(T(action === 'accept' ? 'tr_toast_accepted' : action === 'block' ? 'tr_toast_blocked' : 'tr_toast_declined'));
            H.reloadMe(); await loadMine();
        } catch (e) { bad(e); if (e && e.code === 'NOT_FOUND') loadMine(); }
    }
    async function mark(id, action) {
        if (C.markBusy[id]) return; C.markBusy[id] = true; repaint();
        try { const out = await H.api('POST', `/training/items/${id}/${action}`); setMine(out); H.reloadMe(); }
        catch (e) { bad(e); if (e && ['NOT_FOUND', 'ALREADY', 'LOCKED'].includes(e.code)) loadMine(); }
        delete C.markBusy[id]; repaint();
    }
    async function setMain(assignId, on) {
        try { const out = await H.api('POST', `/training/assigns/${assignId}/main`, { on }); setMine(out); H.toast(T(on ? 'tr_toast_main' : 'tr_toast_unmain')); H.reloadMe(); }
        catch (e) { bad(e); if (e && e.code === 'NOT_FOUND') loadMine(); }
        repaint();
    }
    async function entregar(id) {
        const f = findItem(id); if (!f) return; const d = draftOf(id); if (d.busy) return;
        const isFile = f.it.entrega === 'file' || f.it.entrega === 'video';
        if (isFile && !d.file) { H.toast(T('tr_e_ENTREGA_FILE')); return; }
        const body = f.it.entrega === 'link' ? { url: d.url.trim() } : isFile ? { fileId: d.file.id } : { text: d.text.trim() };
        d.busy = true; repaint();
        try { const out = await H.api('POST', `/training/items/${id}/submit`, body); setMine(out); delete C.drafts[id]; H.toast(T('tr_toast_sent')); H.reloadMe(); if (isFile) loadFiles(); }
        catch (e) { d.busy = false; bad(e); if (e && ['NOT_FOUND', 'ALREADY', 'LOCKED'].includes(e.code)) loadMine(); }
        repaint();
    }
    async function startTest(itemId, replace) {
        if (C.busy) return; C.busy = true; repaint();
        try {
            const out = await H.api('POST', `/training/items/${itemId}/test/start`);
            const first = out.questions.findIndex((q) => out.answers[q.id] === undefined);
            C.test = { itemId, attemptId: out.attemptId, num: out.num, title: out.title, questions: out.questions, answers: out.answers || {}, idx: first < 0 ? 0 : first, attempt: out.attempt, attempts: out.attempts, passMin: out.passMin, busy: false, error: '' };
            C.busy = false;
            if (replace) { C.screen = 'test'; H.render(); window.scrollTo(0, 0); } else go('test');
        } catch (e) { C.busy = false; bad(e); if (e && ['NOT_FOUND', 'ALREADY', 'NO_ATTEMPTS', 'LOCKED'].includes(e.code)) loadMine(); repaint(); }
    }
    function pick(i) {
        const t = C.test; if (!t || t.busy) return; const q = t.questions[t.idx]; if (!q || !(i >= 0 && i < q.options.length)) return;
        t.answers[q.id] = i; t.error = ''; H.render();
        H.api('POST', `/training/attempts/${t.attemptId}/answer`, { q: q.id, choice: i }).catch((e) => { if (C.test === t) { t.error = err(e); if (S.view === 'training' && !S.modal) H.render(); } });
    }
    async function finishTest() {
        const t = C.test; if (!t || t.busy) return; t.busy = true; t.error = ''; H.render();
        try {
            const out = await H.api('POST', `/training/attempts/${t.attemptId}/finish`, { answers: t.answers });
            setMine(out); C.result = out; C.test = null; C.screen = 'result'; H.reloadMe(); H.render(); window.scrollTo(0, 0);
        } catch (e) {
            t.busy = false;
            if (e && ['ALREADY', 'NOT_FOUND'].includes(e.code)) { C.test = null; H.toast(err(e)); back(); loadMine(); return; }
            if (bad(e, true)) { C.test = null; back(); return; }
            t.error = err(e); H.render();
        }
    }
    function tnext() {
        const t = C.test; if (!t) return; const q = t.questions[t.idx];
        if (!q || t.answers[q.id] === undefined) return;
        if (t.idx < t.questions.length - 1) { t.idx += 1; t.error = ''; H.render(); window.scrollTo(0, 0); } else finishTest();
    }
    async function doGrade(aid, iid, returnIt) {
        const k = `${aid}:${iid}`; const d = C.grading[k]; if (!d || d.busy) return;
        let path; let body;
        if (returnIt) { path = `/training/assigns/${aid}/items/${iid}/return`; body = { note: d.note }; }
        else {
            const n = String(d.grade).trim() === '' ? NaN : Number(d.grade);
            if (!Number.isInteger(n) || n < 0 || n > 100) { H.toast(T('tr_e_GRADE')); return; }
            path = `/training/assigns/${aid}/items/${iid}/grade`; body = { grade: n, note: d.note };
        }
        d.busy = true; repaint();
        try { const out = await H.api('POST', path, body); C.plans = out.plans || []; C.toGrade = out.toGrade || []; delete C.grading[k]; saveCache(); H.toast(T(returnIt ? 'tr_gr_fixed' : 'tr_gr_saved')); }
        catch (e) { d.busy = false; bad(e); if (e && ['NOT_SUBMITTED', 'NOT_FOUND'].includes(e.code)) loadPlans(); }
        repaint();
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
            S.modal = null; purgeLocal(); C.mine = null; C.plans = null; C.toGrade = []; C.fl = null; C.ext = null;
            H.toast(T('tr_del_data_done')); H.reloadMe();
            if (S.view === 'training') { C.screen = 'mine'; C.stack = []; H.render(); loadMine(); } else H.render();
        } catch (e) { if (bad(e, true)) return; errEl.textContent = err(e); errEl.hidden = false; }
    }
    const popTo = (set) => { while (C.stack.length && set.includes(C.stack[C.stack.length - 1].screen)) C.stack.pop(); };
    const itemOf = (f, s, i) => (f && f.sections[s] && f.sections[s].items[i]) || null;
    async function click(act, el) {
        if (CH && /^tr-ic-/.test(act)) { await CH.click(act, el); return; }
        const id = Number(el.dataset.id) || 0; const i = Number(el.dataset.i); const s = Number(el.dataset.s); const f = C.form;
        switch (act) {
            case 'tr-open': open(); break;
            case 'tr-umbral': leave(); break;
            case 'tr-tab': { const sc = ['assigned', 'certs', 'files'].includes(el.dataset.screen) ? el.dataset.screen : 'mine'; C.stack = []; C.form = null; C.test = null; C.pad = null; C.sign = null; C.screen = sc; C.error = ''; H.render(); window.scrollTo(0, 0); if (sc === 'certs') loadSig(); reload(); break; }
            case 'tr-back': onBack(); break;
            case 'tr-retry': C.error = ''; H.render(); await reload(); break;
            case 'tr-go-svc': S.view = ''; S.modal = null; H.goUmbral(); break;
            case 'tr-filter': C.filter = ['all', 'pending', 'done'].includes(el.dataset.f) ? el.dataset.f : 'all'; H.render(); break;
            case 'tr-area': C.area = ['all', 'personal', 'work'].includes(el.dataset.a) ? el.dataset.a : 'all'; H.render(); break;
            case 'tr-avance': go('avance'); loadMine(); break;
            case 'tr-plan': go('plan', { planId: id }); break;
            case 'tr-act': go('act', { itemId: id }); break;
            case 'tr-main': await setMain(id, el.dataset.on === '1'); break;
            case 'tr-accept': await answer(id, 'accept'); break;
            case 'tr-decline': await answer(id, 'decline'); break;
            case 'tr-block': await answer(id, 'block'); break;
            case 'tr-start': await mark(id, 'start'); break;
            case 'tr-finish': await mark(id, 'done'); break;
            case 'tr-undo': await mark(id, 'undo'); break;
            case 'tr-material': break; // es una liga: el navegador la abre en otra pestaña
            case 'tr-entregar': await entregar(id); break;
            case 'tr-test-start': await startTest(id, false); break;
            case 'tr-pick': pick(i); break;
            case 'tr-tnext': tnext(); break;
            case 'tr-tprev': if (C.test && C.test.idx > 0) { C.test.idx -= 1; C.test.error = ''; H.render(); window.scrollTo(0, 0); } break;
            case 'tr-tleave': C.test = null; back(); break;
            case 'tr-res-next': { const r = C.result; popTo(['act', 'plan', 'test', 'result']); C.planId = r && r.plan ? r.plan.id : C.planId; C.screen = 'plan'; go('act', { itemId: id }); break; }
            case 'tr-res-plan': popTo(['act', 'plan', 'test', 'result']); C.planId = id || C.planId; C.screen = 'plan'; C.result = null; H.render(); window.scrollTo(0, 0); break;
            case 'tr-res-again': C.result = null; await startTest(id, true); break;
            // lo que asigné
            case 'tr-seg': C.seg = el.dataset.s === 'plans' ? 'plans' : 'grade'; H.render(); break;
            case 'tr-oplan': go('oplan', { oplanId: id }); break;
            case 'tr-grade': await doGrade(Number(el.dataset.a), id, false); break;
            case 'tr-fix': await doGrade(Number(el.dataset.a), id, true); break;
            case 'tr-addpeople': C.pform = newPform(id, el.dataset.self === '1'); S.modal = { type: 'tr-pform' }; H.render(); break;
            case 'tr-closeask': S.modal = { type: 'tr-close', id }; H.render(); break;
            case 'tr-close-do': { const m = S.modal; S.modal = null; try { await H.api('DELETE', `/training/plans/${m.id}`); H.toast(T('tr_toast_closed')); if (C.screen === 'oplan') { C.stack = []; C.screen = 'assigned'; } } catch (e) { bad(e); } H.render(); loadPlans(); H.reloadMe(); break; }
            case 'tr-rmassign': S.modal = { type: 'tr-rm', id }; H.render(); break;
            case 'tr-rm-do': { const m = S.modal; S.modal = null; try { await H.api('DELETE', `/training/assigns/${m.id}`); H.toast(T('tr_toast_removed')); } catch (e) { bad(e); } H.render(); loadPlans(); break; }
            // armar un plan
            case 'tr-new': if (C.fl === null) loadFiles(); C.form = newForm(); C.formFrom = isOwnerScreen() ? 'assigned' : 'mine'; go('form'); rerender('#mi-tr-name'); if (C.sig === undefined) loadSig(); break;
            case 'tr-cancel-form': onBack(); break;
            case 'tr-leave-do': S.modal = null; closeForm(); break;
            case 'tr-step2': step2(); break;
            case 'tr-step1': if (f) { f.step = 1; f.error = ''; H.render(); window.scrollTo(0, 0); } break;
            case 'tr-fchip': {
                if (!f) break; const g = el.dataset.g; const v = el.dataset.v; const it = itemOf(f, s, i);
                if (g === 'cert' && f.sections[s] && (v === 'yes' || v === 'no')) f.sections[s].cert = v === 'yes';
                else if (g === 'mode' && MODES.includes(v)) f.mode = v;
                else if (g === 'pkind' && KINDS.includes(v)) f.pkind = f.pkind === v ? '' : v;
                else if (g === 'area' && (v === 'work' || v === 'personal')) f.area = v;
                else if (it && g === 'entrega' && ['none', 'link', 'text', ...(filesOn() ? ['file', 'video'] : [])].includes(v)) it.entrega = v;
                else if (it && g === 'eval' && ['none', 'test', 'review'].includes(v)) { it.eval = v; if (v === 'review') it.resp = it.resp.filter((r) => r !== 'self'); if (v === 'test') it.entrega = 'none'; }
                else if (it && g === 'onfail' && ['retry', 'fail'].includes(v)) it.onFail = v;
                rerender(); break;
            }
            case 'tr-fresp': { const it = itemOf(f, s, i); if (it) { const v = el.dataset.v === 'self' ? 'self' : Number(el.dataset.v); it.resp = it.resp.includes(v) ? it.resp.filter((r) => r !== v) : [...it.resp, v]; rerender(); } break; }
            case 'tr-addperson': if (el.dataset.pp) { const pf = C.pform; if (pf && pf.people.length < MAX_PEOPLE) { pf.people.push(blankPerson()); pf.focus = `[data-pp="${pf.people.length - 1}"][data-trf="phone"]`; H.render(); } } else if (f && f.people.length < MAX_PEOPLE) addPersonTo(f); break;
            case 'tr-rmperson':
                if (el.dataset.pp) { const pf = C.pform; if (pf && pf.people.length > 1 && i >= 0) { pf.people.splice(i, 1); H.render(); } }
                else if (f && i >= 0 && f.people[i]) { const gone = f.people[i].uid; f.people.splice(i, 1); f.sections.forEach((sc) => sc.items.forEach((it) => { it.resp = it.resp.filter((r) => r !== gone); })); rerender(); }
                break;
            case 'tr-addsec': if (f && f.sections.length < MAX_SECTIONS && flatOf(f).length < MAX_ITEMS) { f.sections.push(blankSec()); rerender(`[data-trf="stitle"][data-s="${f.sections.length - 1}"]`); } break;
            case 'tr-rmsec': if (f && f.sections.length > 1 && f.sections[s]) { const gone = f.sections[s].uid; f.sections.splice(s, 1); f.sections.forEach((sc) => { if (sc.dep === gone) sc.dep = 0; }); rerender(); } break;
            case 'tr-additem': if (f && f.sections[s] && flatOf(f).length < MAX_ITEMS) { f.sections[s].items.push(blankItem()); rerender(`[data-trf="title"][data-s="${s}"][data-i="${f.sections[s].items.length - 1}"]`); } break;
            case 'tr-rmitem': if (f && f.sections[s] && f.sections[s].items.length > 1 && f.sections[s].items[i]) { const gone = f.sections[s].items[i].uid; f.sections[s].items.splice(i, 1); f.sections.forEach((sc) => sc.items.forEach((it) => { if (it.dep === gone) it.dep = 0; })); rerender(); } break;
            case 'tr-edittest': { const it = itemOf(f, s, i); if (it) { f.ts = s; f.ti = i; if (!it.questions.length) it.questions.push(blankQ()); f.step = 'test'; f.error = ''; H.render(); window.scrollTo(0, 0); } break; }
            case 'tr-savetest': saveTest(); break;
            case 'tr-addq': { const it = itemOf(f, f && f.ts, f && f.ti); if (it && it.questions.length < MAX_QUESTIONS) { it.questions.push(blankQ()); rerender(`[data-trq="${it.questions.length - 1}"][data-trf="qtext"]`); } break; }
            case 'tr-rmq': { const it = itemOf(f, f && f.ts, f && f.ti); const q = Number(el.dataset.q); if (it && it.questions[q]) { it.questions.splice(q, 1); rerender(); } break; }
            case 'tr-addopt': { const it = itemOf(f, f && f.ts, f && f.ti); const q = it && it.questions[Number(el.dataset.q)]; if (q && q.options.length < 5) { q.options.push(''); rerender(`[data-trq="${el.dataset.q}"][data-tro="${q.options.length - 1}"]`); } break; }
            case 'tr-rmopt': { const it = itemOf(f, f && f.ts, f && f.ti); const q = it && it.questions[Number(el.dataset.q)]; const o = Number(el.dataset.o); if (q && q.options.length > 2 && o >= 0 && o < q.options.length) { q.options.splice(o, 1); if (q.correct === o) q.correct = -1; else if (q.correct > o) q.correct -= 1; rerender(); } break; }
            case 'tr-qcorrect': { const it = itemOf(f, f && f.ts, f && f.ti); const q = it && it.questions[Number(el.dataset.q)]; if (q) { q.correct = Number(el.dataset.o); rerender(); } break; }
            case 'tr-fsave': await saveForm(); break;
            case 'tr-cancel': C.pform = null; S.modal = null; H.render(); break;
            case 'tr-result-ok': S.modal = null; H.render(); break;
            // certificados y firma
            case 'tr-mysig': C.padError = ''; go('mysig', { pad: newPad() }); break;
            case 'tr-pad-clear': if (C.pad) { C.pad.strokes = []; C.pad.cur = null; const cv = document.getElementById('tr-pad'); const g2 = cv && cv.getContext('2d'); if (g2) g2.clearRect(0, 0, cv.width, cv.height); syncPad(); } break;
            case 'tr-sig-save': await saveSig(); break;
            case 'tr-sigdel-ask': S.modal = { type: 'tr-sigdel' }; H.render(); break;
            case 'tr-sigdel-do': { S.modal = null; try { await H.api('DELETE', '/training/signature'); C.sig = null; H.toast(T('tr_sigdel_done')); } catch (e) { bad(e); } H.render(); break; }
            case 'tr-sign-open': await openSign(id); break;
            case 'tr-sign-do': await doSign(); break;
            case 'tr-cert-open': C.cert = null; go('cert', { certId: id }); loadCert(id); break;
            case 'tr-cert-pdf': await downloadPdf(); break;
            case 'tr-cert-share': await shareCert(); break;
            case 'tr-cert-verify': break; // es una liga: el navegador la abre en otra pestaña
            case 'tr-cert-del-ask': S.modal = { type: 'tr-cdel' }; H.render(); break;
            case 'tr-cert-del-do': { S.modal = null; try { await H.api('DELETE', `/training/certificates/${C.certId}`); H.toast(T('tr_cert_deleted')); C.cert = null; C.certs = null; back(); H.reloadMe(); } catch (e) { bad(e); H.render(); } break; }
            case 'tr-seccert': await setSecCert(id, el.dataset.on === '1'); break;
            case 'tr-biz': go('biz'); loadBiz(); break;
            case 'tr-biz-link': C.bf = { code: '', step: 1, business: '', consent: false, busy: false, error: '' }; S.modal = { type: 'tr-biz-form' }; H.render(); break;
            case 'tr-biz-code-back': if (C.bf) { C.bf.step = 1; C.bf.consent = false; C.bf.error = ''; H.render(); } break;
            case 'tr-biz-unlink-ask': S.modal = { type: 'tr-biz-unlink', id }; H.render(); break;
            case 'tr-biz-unlink-do': await bizUnlink(); break;
            case 'tr-biz-start': await bizMark(Number(el.dataset.l), id, 'start'); break;
            case 'tr-biz-done': await bizMark(Number(el.dataset.l), id, 'done'); break;
            case 'tr-biz-undo': await bizMark(Number(el.dataset.l), id, 'undo'); break;
            case 'tr-biz-mat': await bizMaterial(Number(el.dataset.l), id, el); break;
            case 'tr-download': await download(); break;
            case 'tr-data-ask': S.modal = { type: 'tr-data' }; H.render(); break;
            // ---- archivos (pieza 3) ----
            case 'tr-files-up': { const inp = document.getElementById('mi-tr-file-lib'); if (inp) inp.click(); break; }
            case 'tr-flink': await openLink(id, false); break;
            case 'tr-lk-plan': linkTogglePlan(id); break;
            case 'tr-lk-item': linkToggleItem(id); break;
            case 'tr-lk-open': linkToggleOpen(id); break;
            case 'tr-lk-save': await saveLink(); break;
            case 'tr-planmat-add': if (f) openPicker({ mode: 'planmat', kind: 'any', sel: [] }); break;
            case 'tr-planmat-rm': if (f) { f.material = f.material.filter((x) => x.id !== id); rerender(); } break;
            case 'tr-ffolder': C.fset.seg = FOLDERS.includes(el.dataset.f) && C.fset.seg !== el.dataset.f ? el.dataset.f : 'all'; H.render(); break; // tocar el mismo tipo otra vez quita el filtro
            case 'tr-fclear': C.fset.seg = 'all'; H.render(); break;
            case 'tr-fring': case 'tr-fwarn': break; // el anillo y el aviso solo se explican en el Modo ayuda
            case 'tr-farea': C.fset.area = ['all', 'personal', 'work'].includes(el.dataset.a) ? el.dataset.a : 'all'; H.render(); break;
            case 'tr-fview': case 'tr-mat-open': case 'tr-ent-view': case 'tr-gr-view': case 'tr-xview': await openFile(id); break;
            case 'tr-fdl': await openFile(id, 'download'); break;
            case 'tr-fedit': { const fo = fl().files.find((x) => x.id === id); if (fo) { S.modal = { type: 'tr-fedit', id, name: fo.name, area: fo.area }; H.render(); } break; }
            case 'tr-fedit-area': if (S.modal && S.modal.type === 'tr-fedit') { const nm = document.getElementById('mi-tr-fedit-name'); if (nm) S.modal.name = nm.value; S.modal.area = el.dataset.v === 'personal' ? 'personal' : 'work'; H.render(); } break;
            case 'tr-fdel-ask': { const fo = fl().files.find((x) => x.id === id); if (fo) { S.modal = { type: 'tr-fdel', id, file: fo }; H.render(); } break; }
            case 'tr-fdel-do': { const m = S.modal; if (m && m.type === 'tr-fdel') await deleteFile(m.id); break; }
            case 'tr-ent-up': { const inp = document.getElementById('mi-tr-file-ent'); if (inp) { inp.dataset.id = String(id); inp.click(); } break; }
            case 'tr-ent-pick': { const fi = findItem(id); openPicker({ mode: 'entrega', kind: fi && fi.it.entrega === 'video' ? 'video' : 'file', itemId: id }); break; }
            case 'tr-ent-clear': draftOf(id).file = null; H.render(); break;
            case 'tr-pick-file': {
                const m = S.modal; const fo = fl().files.find((x) => x.id === id); if (!m || m.type !== 'tr-fpick' || !fo) break;
                if (m.mode === 'material' || m.mode === 'planmat') { m.sel = m.sel || []; const k = m.sel.indexOf(id); if (k >= 0) m.sel.splice(k, 1); else m.sel.push(id); H.render(); }
                else { applyPick(m, fo); S.modal = null; H.render(); }
                break;
            }
            case 'tr-pick-up': { const inp = document.getElementById('mi-tr-file-pick'); if (inp) inp.click(); break; }
            case 'tr-pick-done': { const m = S.modal; if (m && m.type === 'tr-fpick') { (m.sel || []).forEach((fid) => { const fo = fl().files.find((x) => x.id === fid); if (fo) applyPick(m, fo); }); S.modal = null; H.render(); } break; }
            case 'tr-matf-add': if (f) openPicker({ mode: 'material', kind: 'any', s, i, sel: [] }); break;
            case 'tr-matf-rm': { const it = itemOf(f, s, i); if (it) { it.material = it.material.filter((x) => x.id !== id); rerender(); } break; }
            case 'tr-xnew': C.xform = newXform(null); go('extform'); break;
            case 'tr-xedit': { const c = (C.ext || []).find((x) => x.id === id); if (c) { C.xform = newXform(c); go('extform'); } break; }
            case 'tr-xdel-ask': S.modal = { type: 'tr-xdel', id }; H.render(); break;
            case 'tr-xdel-do': { const m = S.modal; S.modal = null; try { const out = await H.api('DELETE', `/training/ext-certs/${m.id}`); C.ext = out.certs || []; H.toast(T('tr_x_deleted')); loadFiles(); } catch (e) { bad(e); } H.render(); break; }
            case 'tr-xarea': if (C.xform) { C.xform.area = el.dataset.v === 'personal' ? 'personal' : 'work'; H.render(); } break;
            case 'tr-xup': { const inp = document.getElementById('mi-tr-file-xcert'); if (inp) inp.click(); break; }
            case 'tr-xpick': openPicker({ mode: 'ext', kind: 'any' }); break;
            case 'tr-xsave': await saveExt(); break;
            default: break;
        }
    }
    function submit(form) {
        if (form.id === 'mi-tr-pform') savePform();
        else if (form.id === 'mi-tr-data-form') submitData();
        else if (form.id === 'mi-tr-biz-form') bizSubmit();
        else if (form.id === 'mi-tr-fedit-form') editFileSave(form);
    }
    // Al escribir se guarda en el borrador sin repintar (así no se pierde el cursor)
    function input(event) {
        const t = event.target; if (!t || !t.dataset) return false;
        const d = t.dataset;
        if (t.id === 'mi-tr-data-pin') { t.value = t.value.replace(/\D+/g, '').slice(0, 6); return true; }
        if (t.id === 'mi-tr-biz-code' && C.bf) { C.bf.code = t.value; return true; }
        if (d.trs === 'q') { C.fset.q = t.value; const box = document.getElementById('mi-tr-fl-list'); if (box) box.innerHTML = fileListHtml(); return true; }
        if (d.trx !== undefined && C.xform) { if (['name', 'institution', 'issuedOn', 'validUntil'].includes(d.trx)) C.xform[d.trx] = t.value; return true; }
        if (t.id === 'mi-tr-fedit-name' && S.modal && S.modal.type === 'tr-fedit') { S.modal.name = t.value; return true; }
        if (d.trd) { const dr = draftOf(Number(d.id)); if (d.trd === 'url') dr.url = t.value; else if (d.trd === 'text') dr.text = t.value; return true; }
        if (d.trg) {
            const g = C.grading[d.k]; if (!g) return true;
            if (d.trg === 'grade') { g.grade = t.value; const n = String(t.value).trim() === '' ? NaN : Number(t.value); t.parentElement.querySelectorAll('.tr-vd').forEach((x) => x.remove()); t.insertAdjacentHTML('afterend', verdictHtml(n, Number(d.min) || 70)); }
            else if (d.trg === 'note') g.note = t.value;
            return true;
        }
        if (d.pp !== undefined) { const pf = C.pform; const p = pf && pf.people[Number(d.pp)]; if (p && (d.trf === 'phone' || d.trf === 'alias')) p[d.trf] = t.value; return true; }
        const f = C.form; if (!f) return false;
        if (t.id === 'mi-tr-name') { f.name = t.value; return true; }
        if (t.id === 'mi-tr-note') { f.note = t.value; return true; }
        if (d.trp !== undefined) { const p = f.people[Number(d.trp)]; if (p && (d.trf === 'phone' || d.trf === 'alias')) p[d.trf] = t.value; return true; }
        if (d.trq !== undefined) {
            const it = itemOf(f, f.ts, f.ti); const q = it && it.questions[Number(d.trq)]; if (!q) return true;
            if (d.trf === 'qtext') q.text = t.value; else if (d.trf === 'qopt' && d.tro !== undefined && Number(d.tro) < q.options.length) q.options[Number(d.tro)] = t.value;
            return true;
        }
        if (d.trf === 'stitle') { const sc = f.sections[Number(d.s)]; if (sc) sc.title = t.value; return true; }
        if (d.s !== undefined && d.i !== undefined && ['title', 'descr', 'url', 'due', 'passMin', 'attempts'].includes(d.trf)) { const it = itemOf(f, Number(d.s), Number(d.i)); if (it) it[d.trf] = t.value; return true; }
        return false;
    }
    function change(event) {
        const t = event.target; if (!t || !t.dataset) return false;
        const d = t.dataset;
        if (t.id === 'mi-tr-biz-consent' && C.bf) { C.bf.consent = !!t.checked; const sb = t.form && t.form.querySelector('button[type=submit]'); if (sb) sb.disabled = !t.checked; return true; }
        if (d.trfile) {
            const file = t.files && t.files[0]; if (!file) return true;
            const ext = String(file.name.split('.').pop() || '').toLowerCase();
            if (d.trfile === 'lib') uploadFile(file, { purpose: 'lib', area: C.fset.area === 'personal' ? 'personal' : 'work' }).then((made) => offerLink(made));
            else if (d.trfile === 'ent') {
                const itemId = Number(d.id); const fi = findItem(itemId); const kind = fi && fi.it.entrega === 'video' ? 'video' : 'file';
                if (!fileExts(kind === 'video' ? VIDEO_ACCEPT : DOC_ACCEPT).includes(ext)) { H.toast(T('tr_e_ENTREGA_FILE_KIND')); return true; }
                uploadFile(file, { purpose: 'entrega', itemId }).then((made) => { if (made) { draftOf(itemId).file = fbrief(made); repaint(); } });
            } else if (d.trfile === 'pick') { if (S.modal && S.modal.type === 'tr-fpick') pickUpload(file, S.modal); }
            else if (d.trfile === 'xcert') {
                if (!fileExts(CERT_ACCEPT).includes(ext)) { H.toast(T('tr_e_FILE_TYPE')); return true; }
                uploadFile(file, { purpose: 'cert', area: (C.xform && C.xform.area) || 'work' }).then((made) => { if (made && C.xform) { C.xform.file = fbrief(made); H.render(); } });
            }
            return true;
        }
        if (d.trself && C.form) { C.form.self = !!t.checked; if (!t.checked) C.form.sections.forEach((sc) => sc.items.forEach((it) => { it.resp = it.resp.filter((r) => r !== 'self'); })); return true; }
        if (d.trpself && C.pform) { C.pform.self = !!t.checked; return true; }
        const f = C.form;
        if (f && d.trf === 'sdep') { const sc = f.sections[Number(d.s)]; if (sc) sc.dep = Number(t.value) || 0; return true; }
        if (f && d.trf === 'dep') { const it = itemOf(f, Number(d.s), Number(d.i)); if (it) it.dep = Number(t.value) || 0; return true; }
        if (f && d.s !== undefined && d.i !== undefined && d.trf === 'due') return input(event);
        return false;
    }
    window.addEventListener('online', () => { if (S.token && S.view === 'training' && !C.form && C.screen !== 'test') { C.offlineShown = false; reload(); } });
    function afterMe() { if (visible() && !C.mine) loadCache(); }
    function reset() { C.fl = null; C.flErr = ''; C.fset = { seg: 'all', area: 'all', q: '' }; C.up = null; C.ext = null; C.xform = null; C.certs = null; C.cert = null; C.sig = undefined; C.pad = null; C.sign = null; C.sigBusy = false; C.padError = ''; C.pdfBusy = false; C.screen = 'mine'; C.stack = []; C.mine = null; C.plans = null; C.toGrade = []; C.error = ''; C.form = null; C.pform = null; C.test = null; C.result = null; C.drafts = {}; C.grading = {}; C.seqM += 1; C.seqP += 1; C.markBusy = {}; C.offlineShown = false; C.biz = null; C.bf = null; C.bizBusy = {}; C.seqB += 1; }
    // Al CERRAR la sesión a propósito, lo último visto en este aparato se borra con ella
    function purgeLocal(key) { const k = key || phoneKey(); if (k) H.store.del(`trc.${k}`); }
    // El texto de un aviso de la campana (mi-app.js lo pide): nunca más que el nombre del plan y de quien lo manda
    function noticeText(n) {
        const k = `n_tr_${n.kind}`; if (T(k) === k) return '';
        return T(k, { who: n.from || n.who || T('n_tr_someone'), plan: n.plan || '', section: n.section || T('tr_sec_n', { n: n.num || 1 }) });
    }
    return { visible, owns, logo, view, nav, modal, focus, click, submit, input, change, afterMe, reset, open, leave, purgeLocal, pendingCount: () => 0, receiveCard, dataCard: () => dataCard(false), icon: ICON, noticeText, afterRender };
};
})();
